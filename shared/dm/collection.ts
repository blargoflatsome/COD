// Saves a DM Screen tool's own things (random lists, spells), all together under one key.
import type { VersionedStorage } from './drugStore'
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
}

/** How often to try again when another device saves at the same moment. */
const TRIES = 3

/** Reads and changes them. Every change answers with all of them. */
export function createCollection<T extends object>({ storage, key, newId, noun, parse }: Setup<T>) {
  type Item = T & Saved
  const read = async () => {
    const { value, tag } = await storage.read(key)
    return { items: value as Item[] | null ?? [], tag }
  }

  async function change(run: (items: Item[]) => Item[]) {
    for (let i = 0; i < TRIES; i++) {
      const { items, tag } = await read()
      const next = run(items)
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

    remove: (id: string) => change(items => items.filter(x => x.id !== id)),
  }
}
