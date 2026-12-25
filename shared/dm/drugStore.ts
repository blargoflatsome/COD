// Saves the drug tracker: one for each campaign, with Undo.
import { act, emptyTracker, type DrugAction, type Person, type TrackerState } from './drugs'
import { createUndoStore, type Tracked, type TrackerRequest, type VersionedStorage } from './undoStore'

export interface TrackerView {
  rev: number
  state: TrackerState
  party: Person[]
  /** The last thing that happened, which Undo takes back. Null if there's nothing to undo. */
  last: string | null
}

interface Setup {
  storage: VersionedStorage
  /** The characters in a campaign. */
  party: (campaign: string) => Promise<Person[]>
  newId: () => string
}

/** Reads and changes the trackers in `storage`. */
export function createDrugTracker({ storage, party, newId }: Setup) {
  const store = createUndoStore<TrackerState, DrugAction>({ storage, prefix: 'drugs', empty: emptyTracker, pack: s => s, unpack: s => s })
  const show = ({ rev, state, history }: Tracked<TrackerState>, people: Person[]): TrackerView =>
    ({ rev, state, party: people, last: history.at(-1)?.said ?? null })

  return {
    view: async (campaign: string) => {
      const [saved, people] = await Promise.all([store.read(campaign), party(campaign)])
      return show(saved, people)
    },
    change: async (campaign: string, request: TrackerRequest<DrugAction>) => {
      const people = await party(campaign)
      return show(await store.change(campaign, request, (state, action) => act(state, action, people, newId)), people)
    },
  }
}
