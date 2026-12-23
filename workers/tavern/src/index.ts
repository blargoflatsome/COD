// Tavern Games live rooms on Cloudflare (Tavern Games spec "Cloudflare setup").
// The Worker sends each 4-letter room code to its own Durable Object, which holds that game
// and keeps a WebSocket open to every phone in it.
import { DurableObject } from 'cloudflare:workers'
import { cryptoDice } from '../../../shared/tavern/dice'
import { applyDrinking, joinDrinking, startDrinking, type DrinkingState } from '../../../shared/tavern/drinking'
import { dmView, playerView, screenView } from '../../../shared/tavern/views'

interface Env {
  ROOMS: DurableObjectNamespace<GameRoom>
  ROOM_CREATE_SECRET: string
  ALLOWED_ORIGINS: string
}

// No I or O, so codes can't be misread as 1 or 0
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
const CODE = /^[A-HJ-NP-Z]{4}$/
const IDLE_MS = 60 * 60 * 1000
const MAX_MESSAGE = 4000

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), b => LETTERS[b % LETTERS.length]).join('')
const newToken = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), b => b.toString(16).padStart(2, '0')).join('')

function sameSecret(a: string, b: string) {
  const enc = new TextEncoder()
  const x = enc.encode(a)
  const y = enc.encode(b)
  return x.byteLength === y.byteLength && crypto.subtle.timingSafeEqual(x, y)
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url)

    // Only the COD site (after the DM's GitHub login) knows the secret, so only it can open rooms
    if (req.method === 'POST' && url.pathname === '/rooms') {
      if (!env.ROOM_CREATE_SECRET || !sameSecret(req.headers.get('x-tavern-secret') ?? '', env.ROOM_CREATE_SECRET))
        return json({ error: 'Not allowed.' }, 401)
      const setup = await req.json().catch(() => null)
      for (let i = 0; i < 10; i++) {
        const code = newCode()
        const made = await env.ROOMS.get(env.ROOMS.idFromName(code)).create(setup)
        if ('error' in made) return json(made, 400)
        if (made.dmToken) return json({ code, dmToken: made.dmToken }, 201)
      }
      return json({ error: 'No free room codes. Try again.' }, 503)
    }

    const m = url.pathname.match(/^\/rooms\/([A-Z]{4})\/ws$/)
    if (m && CODE.test(m[1]!)) {
      if (req.headers.get('Upgrade') !== 'websocket') return json({ error: 'Expected a WebSocket.' }, 426)
      const allowed = env.ALLOWED_ORIGINS.split(',').map(s => s.trim())
      if (!allowed.includes(req.headers.get('Origin') ?? '')) return json({ error: 'Not allowed.' }, 403)
      return env.ROOMS.get(env.ROOMS.idFromName(m[1]!)).fetch(req)
    }
    return json({ error: 'Not found.' }, 404)
  },
} satisfies ExportedHandler<Env>

interface Attachment {
  token: string | null
  /** The shared screen: it only watches, and is only ever sent the public view. */
  screen?: boolean
}

export class GameRoom extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    // Phones ping every so often; answered without waking the room
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
  }

  /** Opens this room with the DM's setup. No token back if the code is already in use. */
  async create(setup: unknown): Promise<{ dmToken?: string } | { error: string }> {
    if (await this.ctx.storage.get('state')) return {}
    const state = startDrinking(setup)
    if (!state) return { error: 'Add at least one character to the game.' }
    const dmToken = newToken()
    await this.ctx.storage.put({ state, dmToken })
    await this.ctx.storage.setAlarm(Date.now() + IDLE_MS)
    return { dmToken }
  }

  // A phone connects. acceptWebSocket (not ws.accept) lets the room sleep while nobody acts.
  // The phone then sends { type: 'hello', token } so tokens never sit in a URL. The shared screen
  // sends { type: 'hello', screen: true } instead.
  async fetch(): Promise<Response> {
    const pair = new WebSocketPair()
    const ws = pair[1]
    this.ctx.acceptWebSocket(ws)
    ws.serializeAttachment({ token: null } satisfies Attachment)
    if (!(await this.ctx.storage.get('state'))) {
      ws.send(JSON.stringify({ type: 'gone' }))
      ws.close(1000, 'No such room')
    }
    return new Response(null, { status: 101, webSocket: pair[0] })
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (typeof raw !== 'string' || raw.length > MAX_MESSAGE) return
    let msg: Record<string, unknown>
    try {
      msg = JSON.parse(raw)
    }
    catch {
      return
    }
    const state = await this.ctx.storage.get<DrinkingState>('state')
    if (!state) {
      ws.send(JSON.stringify({ type: 'gone' }))
      return
    }
    const dmToken = await this.ctx.storage.get<string>('dmToken')
    const attachment = ws.deserializeAttachment() as Attachment
    const error = (message: string) => ws.send(JSON.stringify({ type: 'error', message }))

    if (msg.type === 'hello' && msg.screen === true) {
      ws.serializeAttachment({ token: null, screen: true } satisfies Attachment)
      this.sendView(ws, state, dmToken)
      return
    }
    if (attachment.screen) return error('The shared screen only watches.')

    if (msg.type === 'hello') {
      const token = typeof msg.token === 'string' ? msg.token : ''
      const known = token && (token === dmToken || state.seats.some(s => s.token === token))
      ws.serializeAttachment({ token: known ? token : null } satisfies Attachment)
      this.sendView(ws, state, dmToken)
      if (token && !known) error('That seat isn\'t in this game anymore. Join again.')
      return
    }

    if (msg.type === 'join') {
      if (attachment.token) return error('You\'ve already joined.')
      const token = newToken()
      const r = joinDrinking(state, msg, token)
      if (r.error) return error(r.error)
      ws.serializeAttachment({ token } satisfies Attachment)
      ws.send(JSON.stringify({ type: 'joined', token }))
      return this.save(r.state!, dmToken)
    }

    if (!attachment.token) return error('Join the game first.')
    const seat = state.seats.find(s => s.token === attachment.token)
    const actor = attachment.token === dmToken ? { role: 'dm' as const } : seat ? { role: 'player' as const, seat: seat.id } : null
    if (!actor) return error('You\'re not in this game.')
    const r = applyDrinking(state, actor, msg.action, cryptoDice)
    if (r.error) return error(r.error)
    await this.save(r.state!, dmToken)
  }

  // Saves, then sends every phone its own view. A board is a few kilobytes, so the whole
  // view each time is simpler than changes, and a missed message is fixed by the next one.
  private async save(state: DrinkingState, dmToken: string | undefined) {
    await this.ctx.storage.put('state', state)
    await this.ctx.storage.setAlarm(Date.now() + IDLE_MS)
    for (const ws of this.ctx.getWebSockets()) this.sendView(ws, state, dmToken)
  }

  private sendView(ws: WebSocket, state: DrinkingState, dmToken: string | undefined) {
    const { token, screen } = ws.deserializeAttachment() as Attachment
    const seat = token ? state.seats.find(s => s.token === token) : undefined
    const view = screen ? screenView(state) : token && token === dmToken ? dmView(state) : playerView(state, seat?.id ?? null)
    try {
      ws.send(JSON.stringify({ type: 'state', view }))
    }
    catch {
      // That phone has gone; Cloudflare drops the socket
    }
  }

  async webSocketClose(ws: WebSocket, code: number) {
    try {
      ws.close(code === 1005 ? 1000 : code, 'Bye')
    }
    catch {
      // already closed
    }
  }

  // An hour after the last action the room shuts and nothing is kept (spec "How a game night works")
  async alarm() {
    for (const ws of this.ctx.getWebSockets()) {
      try {
        ws.send(JSON.stringify({ type: 'gone' }))
        ws.close(1000, 'Room closed')
      }
      catch {
        // already closed
      }
    }
    await this.ctx.storage.deleteAll()
  }
}
