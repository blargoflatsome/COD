// The DM's random lists: named lists of things to pull one of at the table.
import { createCollection, type Saved } from './collection'
import type { VersionedStorage } from './drugStore'
import { DmError } from './error'

export const LIST_NAME_MAX = 60
/** All of a list's items together, one per line. */
export const LIST_TEXT_MAX = 20_000

export interface RandomList extends Saved {
  name: string
  items: string[]
}

/** The name and items (one per line) from the form, tidied. Empty lines go. */
export function parseList({ name, items }: Record<string, unknown>): Pick<RandomList, 'name' | 'items'> {
  const title = typeof name === 'string' ? name.trim() : ''
  if (!title) throw new DmError('Give the list a name.')
  if (title.length > LIST_NAME_MAX) throw new DmError(`Keep the name to ${LIST_NAME_MAX} characters.`)
  const text = typeof items === 'string' ? items : ''
  if (text.length > LIST_TEXT_MAX) throw new DmError(`Keep the items to ${LIST_TEXT_MAX.toLocaleString('en')} characters in all.`)
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean)
  if (!lines.length) throw new DmError('Add at least one item.')
  return { name: title, items: lines }
}

/** Reads and changes the lists in `storage`. */
export const createLists = (setup: { storage: VersionedStorage, newId: () => string }) =>
  createCollection({ ...setup, key: 'lists:all', noun: 'list', parse: parseList })
