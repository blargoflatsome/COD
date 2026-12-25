// Saves a DM Screen tool's own things (random lists, spells), all together under one key.
import type { VersionedStorage } from './undoStore'
import { DmError } from './error'

/** What a saved thing has besides its own fields. */
export interface Saved {
  id: string
  /** Goes up with every change, so a device showing an older one can't save over it. */
  rev: number
}

interface Setup<T> {
  storage: VersionedStorage
  key: string
  newId: () => string
  /** What one is called, for the messages: "list". */
  noun: string
  /** Checks and tidies what the form sent. Throws a DmError if it can't be saved. */
  parse: (input: Record<string, unknown>) => T
  /** Puts them in the order they're saved in, given how they were before the change (the same ones if only their order changed). Without it, new ones go last. */
  arrange?: (items: (T & Saved)[], before: (T & Saved)[]) => (T & Saved)[]
}

/** How often to try again when another device saves at the same moment. */
const TRIES = 3

/** Reads and changes them. Every change answers with all of them. */
export function createCollection<T extends object>({ storage, key, newId, noun, parse, arrange = items => items }: Setup<T>) {
  type Item = T & Saved
  const read = async () => {
    const { value, tag } = await storage.read(key)
    const items = value as Item[] | null ?? []
    return { items: arrange(items, items), tag }
  }

  async function change(run: (items: Item[]) => Item[], ordering = false) {
    for (let i = 0; i < TRIES; i++) {
      const { items, tag } = await read()
      const changed = run(items)
      const next = arrange(changed, ordering ? changed : items)
      if (await storage.write(key, next, tag)) return next
    }
    throw new DmError('Another device was saving too. Try again.', 409)
  }

  return {
    all: async () => (await read()).items,

    add: async (input: Record<string, unknown>) => {
      const item: Item = { ...parse(input), id: newId(), rev: 1 }
      return change(items => [...items, item])
    },

    save: async (id: string, input: Record<string, unknown>) => {
      const parsed = parse(input)
      return change((items) => {
        const old = items.find(x => x.id === id)
        if (!old) throw new DmError(`That ${noun} was deleted.`, 404)
        if (old.rev !== input.rev) throw new DmError(`This ${noun} was changed on another device. Copy your changes, reload the page and try again.`, 409)
        return items.map(x => x === old ? { ...parsed, id, rev: old.rev + 1 } : x)
      })
    },

    /** Puts them in the order of these ids, changing each with `update`. Any that aren't in it, like one another device just added, go last. */
    order: async (ids: string[], update: (item: Item) => Item = item => item) => {
      const place = new Map(ids.map((id, i) => [id, i]))
      return change(items => items.map(update).toSorted((a, b) => (place.get(a.id) ?? ids.length) - (place.get(b.id) ?? ids.length)), true)
    },

    remove: (id: string) => change(items => items.filter(x => x.id !== id)),
  }
}
