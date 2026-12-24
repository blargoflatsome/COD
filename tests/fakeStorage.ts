import type { RosterStorage } from '../shared/characters/roster'

/** Nitro's storage, kept in a Map the test can look into. */
export const fakeStorage = (data: Map<string, unknown>): RosterStorage => ({
  getItem: async key => structuredClone(data.get(key) ?? null),
  setItem: async (key, value) => { data.set(key, structuredClone(value)) },
  removeItem: async (key) => { data.delete(key) },
  getKeys: async base => [...data.keys()].filter(k => k.startsWith(`${base}:`)),
})
