// Tavern Games: the live connection from a phone to its game room on the Cloudflare Worker.
import type { Character } from '#shared/tavern/character'
import type { Phase } from '#shared/tavern/drinking'
import type { TavernView } from '#shared/tavern/views'

export type RoomStatus = 'connecting' | 'open' | 'reconnecting' | 'gone'

const PING_MS = 30_000
const PONG_WAIT_MS = 4000

/** Room codes are 4 letters, with no I or O (the Worker makes them). */
export const isRoomCode = (code: string) => /^[A-HJ-NP-Z]{4}$/.test(code)

/** Joins room `code` and keeps the connection alive, including after the phone sleeps. */
export function useTavernRoom(code: string) {
  const config = useRuntimeConfig()
  const view = shallowRef<TavernView | null>(null)
  const status = ref<RoomStatus>('connecting')
  const error = ref('')
  // The player's seat, kept on this device so a reload or a closed tab rejoins the same seat
  const seatKey = `tavern_seat_${code}`
  let token = ''
  let screen = false
  let ws: WebSocket | null = null
  let retries = 0
  let lastPong = 0
  let stopped = false
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let pingTimer: ReturnType<typeof setInterval> | undefined

  function connect() {
    clearTimeout(retryTimer)
    if (stopped || status.value === 'gone') return
    const url = new URL(`/rooms/${code}/ws`, config.public.tavernUrl)
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
    const socket = new WebSocket(url)
    ws = socket
    socket.onopen = () => {
      retries = 0
      lastPong = Date.now()
      status.value = 'open'
      socket.send(JSON.stringify(screen ? { type: 'hello', screen } : { type: 'hello', token }))
    }
    socket.onmessage = (e) => {
      if (e.data === 'pong') {
        lastPong = Date.now()
        return
      }
      const m = JSON.parse(e.data)
      if (m.type === 'state') {
        view.value = m.view
        error.value = ''
      }
      else if (m.type === 'joined') {
        token = m.token
        local.set(seatKey, token)
      }
      else if (m.type === 'error') error.value = m.message
      else if (m.type === 'gone') {
        status.value = 'gone'
        local.set(seatKey, '')
      }
    }
    socket.onclose = () => {
      if (ws !== socket) return
      ws = null
      if (stopped || status.value === 'gone') return
      status.value = 'reconnecting'
      retryTimer = setTimeout(connect, Math.min(10_000, 1000 * 2 ** retries++))
    }
  }

  // A phone that slept may hold a socket that looks open but is dead: ping it, and start
  // over if no answer comes back
  function checkAlive() {
    if (document.visibilityState !== 'visible' || stopped) return
    if (!ws || ws.readyState > WebSocket.OPEN) return connect()
    if (ws.readyState !== WebSocket.OPEN) return
    const sent = Date.now()
    ws.send('ping')
    setTimeout(() => {
      if (lastPong < sent && ws) {
        const dead = ws
        ws = null
        dead.close()
        status.value = 'reconnecting'
        connect()
      }
    }, PONG_WAIT_MS)
  }

  /** Connects as the DM (their token) or as this device's player seat, if it has one. */
  function start(dmToken = '') {
    token = dmToken || local.get(seatKey, '')
    open()
  }

  /** Connects as the shared screen, which only watches. */
  function watchRoom() {
    screen = true
    open()
  }

  function open() {
    connect()
    pingTimer = setInterval(checkAlive, PING_MS)
    document.addEventListener('visibilitychange', checkAlive)
    window.addEventListener('online', checkAlive)
  }

  function send(msg: object) {
    if (ws?.readyState !== WebSocket.OPEN) {
      error.value = 'Reconnecting. Try again in a moment.'
      return
    }
    error.value = ''
    ws.send(JSON.stringify(msg))
  }

  onBeforeUnmount(() => {
    stopped = true
    clearTimeout(retryTimer)
    clearInterval(pingTimer)
    document.removeEventListener('visibilitychange', checkAlive)
    window.removeEventListener('online', checkAlive)
    ws?.close()
  })

  return {
    view,
    status,
    error,
    start,
    watchRoom,
    act: (action: object) => send({ type: 'act', action }),
    join: (seat: string | undefined, character: Partial<Character>) => send({ type: 'join', seat, character }),
  }
}

/** "Liquor (DC 14, 2 points a failed save)" */
export function drinkLabel(d: { name: string, dc: number, points: number }) {
  return `${d.name} (DC ${d.dc}, ${d.points} point${d.points === 1 ? '' : 's'} a failed save)`
}

/** Where the game is: "Round 2", "Round 2 done" */
export function tavernRoundText(v: { phase: Phase, round: number }) {
  if (v.phase === 'lobby') return 'Waiting to start'
  if (v.phase === 'over') return 'Game over'
  return v.phase === 'round' ? `Round ${v.round}` : `Round ${v.round} done`
}

/** The table's Pause animations setting, shared by the table and the dice and kept on this device (WCAG 2.2.2). Starts paused if the device asks for less motion. */
export function useTavernStill() {
  const still = useState('tavern_still', () => false)
  onMounted(() => {
    still.value = local.get('tavern_still', window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  })
  function toggleStill() {
    still.value = !still.value
    local.set('tavern_still', still.value)
  }
  return { still, toggleStill }
}
