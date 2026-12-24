import type { RosterStorage } from '../shared/characters/roster'
import type { VersionedStorage } from '../shared/dm/drugStore'

/** Nitro's storage, kept in a Map the test can look into. */
export const fakeStorage = (data: Map<string, unknown>): RosterStorage => ({
  getItem: async key => structuredClone(data.get(key) ?? null),
  setItem: async (key, value) => { data.set(key, structuredClone(value)) },
  removeItem: async (key) => { data.delete(key) },
  getKeys: async base => [...data.keys()].filter(k => k.startsWith(`${base}:`)),
})

/** Storage that turns down a save if something was saved since the read. */
export function fakeVersionedStorage(): VersionedStorage {
  const data = new Map<string, { value: unknown, tag: string }>()
  let saves = 0
  return {
    read: async key => structuredClone(data.get(key) ?? { value: null }),
    write: async (key, value, tag) => {
      if (data.get(key)?.tag !== tag) return false
      data.set(key, { value: structuredClone(value), tag: `v${++saves}` })
      return true
    },
  }
}
