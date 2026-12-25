// Each character's short code for /p/<code>, their one private page for travel and downtimes.
// Kept apart from the travel and downtime links from before codes, which still work.
import { DmError } from '../dm/error'
import type { PlayerTravel } from '../dm/travelStore'
import type { VersionedStorage } from '../dm/undoStore'

/** A character's page: their travels, and every downtime they're in, newest first. */
export interface PlayerHome {
  name: string
  /** Null while they aren't in a campaign. */
  travel: Pick<PlayerTravel, 'stage' | 'destination' | 'hope'> | null
  downtimes: DowntimeSummary[]
}
export interface DowntimeSummary { id: string, title: string, place: string, open: boolean, days: number, left: number }

/** No 0 or O, and no 1, I or L: they look alike when read off a screen. */
export const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const CODE = new RegExp(`^([${CODE_LETTERS}]{4})[-\\s]?([${CODE_LETTERS}]{4})$`)
const KEY = 'player-links'
const TRIES = 3

/** A typed code as it's saved, like K7MQ-R4TX, or '' if it isn't one. Takes a whole pasted link too. */
export function cleanCode(text: unknown): string {
  const [, a, b] = CODE.exec(String(text ?? '').trim().replace(/^.*\//, '').toUpperCase()) ?? []
  return a && b ? `${a}-${b}` : ''
}

interface Setup {
  storage: VersionedStorage
  /** A random code. It's asked again if someone already has that one. */
  newCode: () => string
}

/** Reads and changes the codes, saved by character id. */
export function createPlayerLinks({ storage, newCode }: Setup) {
  type Codes = Record<string, string>

  /** Gives a new code to each character `pick` names, and saves. */
  async function give(pick: (old: Codes) => string[]): Promise<Codes> {
    for (let i = 0; i < TRIES; i++) {
      const { value, tag } = await storage.read(KEY)
      const old = value as Codes | null ?? {}
      const ids = pick(old)
      if (!ids.length) return old
      const codes = { ...old }
      const taken = new Set(Object.values(old))
      for (const id of ids) {
        let code = newCode()
        while (taken.has(code)) code = newCode()
        taken.add(code)
        codes[id] = code
      }
      if (await storage.write(KEY, codes, tag)) return codes
    }
    throw new DmError('Someone else was saving too. Try again.', 409)
  }

  /** Everyone's code. Makes the missing ones. */
  async function codesFor(ids: string[]): Promise<Codes> {
    const codes = await give(old => ids.filter(id => !old[id]))
    return Object.fromEntries(ids.map(id => [id, codes[id]!]))
  }
  /** A new code for one character. The old one stops working. */
  const renew = (id: string) => give(() => [id])

  /** Whose code it is, or '' if it's nobody's. */
  async function characterOf(text: unknown): Promise<string> {
    const code = cleanCode(text)
    if (!code) return ''
    const codes = (await storage.read(KEY)).value as Codes | null ?? {}
    return Object.keys(codes).find(id => codes[id] === code) ?? ''
  }

  return { codesFor, renew, characterOf }
}
