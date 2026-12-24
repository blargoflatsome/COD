// Saves the drug tracker: one for each campaign, with the last few steps kept for Undo.
import { act, DrugError, emptyTracker, type DrugAction, type Person, type TrackerState } from './drugs'

const UNDO_STEPS = 20

interface Saved {
  /** Goes up with every change, so a device showing an older one can't act on it. */
  rev: number
  state: TrackerState
  /** What each step did, and how things were before it. Newest last. */
  history: { said: string, before: TrackerState }[]
}

export interface TrackerView {
  rev: number
  state: TrackerState
  party: Person[]
  /** The last thing that happened, which Undo takes back. Null if there's nothing to undo. */
  last: string | null
}

/** What the page sends: something to do, or 'undo', and the `rev` it was looking at. */
export interface TrackerRequest { rev?: unknown, action?: DrugAction | { type: 'undo' } }

/** Storage that can tell when something was saved since it was read. */
export interface VersionedStorage {
  /** What's saved, and a tag for that version of it. */
  read: (key: string) => Promise<{ value: unknown, tag?: string }>
  /** Saves it if nothing was saved since `tag` was read (no tag: if nothing's there). False if something was. */
  write: (key: string, value: object, tag?: string) => Promise<boolean>
}

interface Setup {
  storage: VersionedStorage
  /** The characters in a campaign. */
  party: (campaign: string) => Promise<Person[]>
  newId: () => string
}

const behind = () => new DrugError('This was changed on another device. You\'re up to date now, so try again.', 409)

/** Reads and changes the trackers in `storage`. */
export function createDrugTracker({ storage, party, newId }: Setup) {
  async function read(campaign: string) {
    if (!/^[\w-]{1,40}$/.test(campaign)) throw new DrugError('Pick a campaign.', 404)
    const [{ value, tag }, people] = await Promise.all([storage.read(`drugs:${campaign}`), party(campaign)])
    return { saved: value as Saved | null ?? { rev: 0, state: emptyTracker(), history: [] }, tag, people }
  }
  const show = ({ rev, state, history }: Saved, people: Person[]): TrackerView =>
    ({ rev, state, party: people, last: history.at(-1)?.said ?? null })

  async function view(campaign: string) {
    const { saved, people } = await read(campaign)
    return show(saved, people)
  }

  async function change(campaign: string, { rev, action }: TrackerRequest) {
    const { saved, tag, people } = await read(campaign)
    if (rev !== saved.rev) throw behind()
    if (!action || typeof action !== 'object') throw new DrugError('The tracker doesn\'t know that one.')
    let next: Saved
    if (action.type === 'undo') {
      const step = saved.history.at(-1)
      if (!step) throw new DrugError('There\'s nothing left to undo.')
      next = { rev: saved.rev + 1, state: step.before, history: saved.history.slice(0, -1) }
    }
    else {
      const { state, said } = act(saved.state, action, people, newId)
      next = { rev: saved.rev + 1, state, history: [...saved.history, { said, before: saved.state }].slice(-UNDO_STEPS) }
    }
    // Another device can save between the read and here
    if (!await storage.write(`drugs:${campaign}`, next, tag)) throw behind()
    return show(next, people)
  }

  return { view, change }
}
