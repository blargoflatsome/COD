// Saves a DM Screen tracker: one for each campaign, with the last few steps kept for Undo.
import { DmError } from './error'

const UNDO_STEPS = 20

export interface Tracked<S, B = S> {
  /** Goes up with every change, so a device showing an older one can't act on it. */
  rev: number
  state: S
  /** What each step did, and how things were before it. Newest last. */
  history: { said: string, before: B }[]
}

/** Storage that can tell when something was saved since it was read. */
export interface VersionedStorage {
  /** What's saved, and a tag for that version of it. */
  read: (key: string) => Promise<{ value: unknown, tag?: string }>
  /** Saves it if nothing was saved since `tag` was read (no tag: if nothing's there). False if something was. */
  write: (key: string, value: object, tag?: string) => Promise<boolean>
}

/** What a page sends: something to do, or 'undo', and the `rev` it was looking at. */
export interface TrackerRequest<A> { rev?: unknown, action?: A | { type: 'undo' } }

interface Setup<S, B> {
  storage: VersionedStorage
  /** What its keys start with. */
  prefix: string
  empty: () => S
  /** How a step is kept for Undo, and put back. For a state too big to keep whole 20 times. */
  pack: (state: S) => B
  unpack: (before: B, now: S) => S
}

/** Saves what a step changed outside the tracker, just before the tracker. Answers with how to take it back if the tracker can't be saved. */
type Alongside<S> = (now: S, next: S, undone: boolean) => Promise<() => Promise<unknown>>

const behind = () => new DmError('This was changed on another device. You\'re up to date now, so try again.', 409)

/** Reads and changes the trackers in `storage`. */
export function createUndoStore<S, A extends { type: string }, B = S>({ storage, prefix, empty, pack, unpack }: Setup<S, B>) {
  async function read(campaign: string) {
    if (!/^[\w-]{1,40}$/.test(campaign)) throw new DmError('Pick a campaign.', 404)
    const { value, tag } = await storage.read(`${prefix}:${campaign}`)
    return { saved: value as Tracked<S, B> | null ?? { rev: 0, state: empty(), history: [] }, tag }
  }

  return {
    read: async (campaign: string) => (await read(campaign)).saved,

    change: async (campaign: string, { rev, action }: TrackerRequest<A>, run: (state: S, action: A) => { state: S, said: string }, alongside?: Alongside<S>) => {
      const { saved, tag } = await read(campaign)
      if (rev !== saved.rev) throw behind()
      if (!action || typeof action !== 'object') throw new DmError('The tracker doesn\'t know that one.')
      let next: Tracked<S, B>
      if (action.type === 'undo') {
        const step = saved.history.at(-1)
        if (!step) throw new DmError('There\'s nothing left to undo.')
        next = { rev: saved.rev + 1, state: unpack(step.before, saved.state), history: saved.history.slice(0, -1) }
      }
      else {
        const { state, said } = run(saved.state, action as A)
        next = { rev: saved.rev + 1, state, history: [...saved.history, { said, before: pack(saved.state) }].slice(-UNDO_STEPS) }
      }
      // Another device can save between the read and here
      const takeBack = await alongside?.(saved.state, next.state, action.type === 'undo')
      if (!await storage.write(`${prefix}:${campaign}`, next, tag)) {
        await takeBack?.()
        throw behind()
      }
      return next
    },
  }
}
