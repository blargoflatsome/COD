// Items and profiles the DM adds to the Loot generator.
import { createCollection, type Saved } from './collection'
import { DmError } from './error'
import { COUNT_MAX, LOOT_TAGS, LOOT_TYPES, OFTEN, SOMETIMES, TAG_KINDS, type LootFilters, type LootItem, type LootTags, type LootType } from './loot'
import type { VersionedStorage } from './undoStore'

export const LOOT_NAME_MAX = 200
export const LOOT_VALUE_MAX = 40
export const LOOT_NOTE_MAX = 2000
export const PROFILE_NAME_MAX = 60

export type OwnLoot = LootItem & Saved
export interface OwnProfile extends Saved { name: string, filters: LootFilters }

function text(value: unknown, max: number, what: string) {
  const tidy = typeof value === 'string' ? value.trim() : ''
  if (tidy.length > max) throw new DmError(`Keep the ${what} to ${max.toLocaleString('en')} characters.`)
  return tidy
}

const record = (value: unknown) => (value && typeof value === 'object' ? value : {}) as Record<string, unknown>

/** The tags we know, in their usual order. */
const parseTags = (input: Record<string, unknown>) => Object.fromEntries(TAG_KINDS.map((kind) => {
  const tags = input[kind]
  return [kind, Array.isArray(tags) ? LOOT_TAGS[kind].map(t => t.value).filter(t => tags.includes(t)) : []]
})) as LootTags

/** The item from the form, tidied. Only the name and type have to be there. */
export function parseLoot(input: Record<string, unknown>): LootItem {
  const name = text(input.name, LOOT_NAME_MAX, 'name')
  if (!name) throw new DmError('Give the item a name.')
  const type = LOOT_TYPES.find(t => t.value === input.type)?.value
  if (!type) throw new DmError('Pick a type.')
  return { name, type, value: text(input.value, LOOT_VALUE_MAX, 'value'), note: text(input.note, LOOT_NOTE_MAX, 'description'), ...parseTags(input) }
}

const whole = (value: unknown, min: number, max: number) => typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max

/** A profile from the page: a name and the filters it was saved with. */
export function parseProfile(input: Record<string, unknown>): Omit<OwnProfile, keyof Saved> {
  const name = text(input.name, PROFILE_NAME_MAX, 'name')
  if (!name) throw new DmError('Give the profile a name.')
  const f = record(input.filters)
  const sent = record(f.types)
  const types: LootFilters['types'] = {}
  for (const { value } of LOOT_TYPES) {
    const often = sent[value]
    if (often === SOMETIMES || often === OFTEN) types[value as LootType] = often
  }
  if (!Object.keys(types).length) throw new DmError('Pick at least one type of item.')
  if (!whole(f.count, 1, COUNT_MAX)) throw new DmError(`Pick 1 to ${COUNT_MAX} items.`)
  if (!whole(f.odd, 0, 100)) throw new DmError('Pick a chance from 0 to 100%.')
  return { name, filters: { ...parseTags(f), types, count: f.count as number, odd: f.odd as number, coins: f.coins === true } }
}

interface Setup { storage: VersionedStorage, newId: () => string }

/** Reads and changes the DM's items in `storage`. */
export const createOwnLoot = (setup: Setup) => createCollection({ ...setup, key: 'loot:items', noun: 'item', parse: parseLoot })
/** Reads and changes the DM's profiles in `storage`. */
export const createOwnProfiles = (setup: Setup) => createCollection({ ...setup, key: 'loot:profiles', noun: 'profile', parse: parseProfile })
