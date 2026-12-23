// Tavern Games: the DM's saved party, game setups and live rooms (Netlify Blobs, .data/tavern in dev).
// Only the DM reaches these, through requireAdmin. Live games themselves run on the Cloudflare Worker.
import type { H3Event } from 'h3'
import { cleanCharacter, type Character } from '#shared/tavern/character'
import { fillSetup, type TavernGame, type TavernSetup } from '#shared/tavern/setup'

const store = () => useStorage('tavern')

/** Stops with 401/403 unless the GitHub login is on the DM list (NUXT_TAVERN_ADMINS). */
export async function requireAdmin(event: H3Event) {
  const { user } = await requireUserSession(event)
  if (!isAdmin(event, user.login)) throw createError({ statusCode: 403, statusMessage: 'Only the DM can do that.' })
  return user
}

export function isAdmin(event: H3Event, login: string) {
  const admins = useRuntimeConfig(event).tavernAdmins.split(',').map(s => s.trim().toLowerCase()).filter(Boolean)
  return admins.includes(login.toLowerCase())
}

// A list that's missing, or half-written when two saves meet, reads as empty rather than failing
async function getList<T>(key: string): Promise<T[]> {
  const v = await store().getItem<T[]>(key)
  return Array.isArray(v) ? v : []
}

/** The saved party, cleaned so characters saved before looks existed get a starting look. */
export const getParty = async () => (await getList<Character>('party'))
  .map(c => cleanCharacter(c, c.id))
  .filter((c): c is Character => !!c)
export const saveParty = (party: Character[]) => store().setItem('party', party)

export async function getSetups() {
  const s = store()
  const list: TavernSetup[] = []
  for (const k of await s.getKeys('setup')) {
    const v = await s.getItem<TavernSetup>(k)
    if (v) list.push(fillSetup(v))
  }
  return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

/** The setup with this id, or a 404. */
export async function requireSetup(id: string | undefined) {
  const setup = id && /^[\w-]{6,40}$/.test(id) ? await store().getItem<TavernSetup>(`setup:${id}`) : null
  if (!setup) throw createError({ statusCode: 404, statusMessage: 'Game setup not found.' })
  return fillSetup(setup)
}
export const saveSetup = (s: TavernSetup) => store().setItem(`setup:${s.id}`, s)
export const deleteSetup = (id: string) => store().removeItem(`setup:${id}`)

interface StoredGame extends TavernGame { dmToken: string }
// Rooms close themselves an hour after the last action; a day is a safe upper bound for the list
const GAME_SHOWN_MS = 24 * 60 * 60 * 1000

/** Games started in the last day, newest first. Older ones are cleared out. */
export async function getGames() {
  const s = store()
  const games: StoredGame[] = []
  for (const k of await s.getKeys('game')) {
    const g = await s.getItem<StoredGame>(k)
    if (g && Date.now() - new Date(g.startedAt).getTime() < GAME_SHOWN_MS) games.push(g)
    else await s.removeItem(k)
  }
  return games.sort((a, b) => b.startedAt.localeCompare(a.startedAt))
}
// One key per game, so two games started at once can't overwrite each other
export const addGame = (g: StoredGame) => store().setItem(`game:${g.code}`, g)
/** Takes games off the DM's list (all of them with no code). The rooms still close on their own. */
export async function clearGames(code?: string) {
  const s = store()
  for (const k of await s.getKeys('game')) {
    if (!code || k.split(':').pop() === code) await s.removeItem(k)
  }
}
