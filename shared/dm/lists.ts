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
  /** The group it's in, if any. */
  group?: string
}

export interface ListGroup {
  /** Empty for the lists in no group. */
  name: string
  lists: RandomList[]
}

/** Groups are the same whatever their capitals: "combat" joins "Combat". */
const groupKey = (name = '') => name.toLowerCase()

/** The lists by group, in their saved order. Lists in no group come first, so they never look like part of the group above. */
export function groupLists(lists: RandomList[]): ListGroup[] {
  const groups = new Map<string, ListGroup>([['', { name: '', lists: [] }]])
  for (const list of lists) {
    const key = groupKey(list.group)
    const group = groups.get(key)
    if (group) group.lists.push(list)
    else groups.set(key, { name: list.group ?? '', lists: [list] })
  }
  return [...groups.values()].filter(g => g.lists.length)
}

/** The same things with the one at `from` moved `by` places. */
function shift<T>(things: T[], from: number, by: number) {
  const next = [...things]
  next.splice(Math.max(0, from + by), 0, ...next.splice(from, 1))
  return next
}

/** All the lists, with one moved `by` places in its group. */
export const moveList = (lists: RandomList[], id: string, by: number) => groupLists(lists).flatMap((g) => {
  const from = g.lists.findIndex(l => l.id === id)
  return from < 0 ? g.lists : shift(g.lists, from, by)
})

/** All the lists, with a whole group moved `by` places. */
export function moveGroup(lists: RandomList[], name: string, by: number) {
  const groups = groupLists(lists)
  const from = groups.findIndex(g => g.name === name)
  return (from < 0 ? groups : shift(groups, from, by)).flatMap(g => g.lists)
}

/** Keeps each group's lists together. One that changed group goes last in its new one, so it can't move the group. */
function arrangeLists(lists: RandomList[], before: RandomList[]) {
  const old = new Map(before.map(l => [l.id, groupKey(l.group)]))
  const changed = (l: RandomList) => old.has(l.id) && old.get(l.id) !== groupKey(l.group)
  return groupLists([...lists.filter(l => !changed(l)), ...lists.filter(changed)]).flatMap(g => g.lists)
}

/** The name, group and items (one per line) from the form, tidied. Empty lines go. */
export function parseList({ name, items, group }: Record<string, unknown>): Omit<RandomList, keyof Saved> {
  const title = typeof name === 'string' ? name.trim() : ''
  if (!title) throw new DmError('Give the list a name.')
  if (title.length > LIST_NAME_MAX) throw new DmError(`Keep the name to ${LIST_NAME_MAX} characters.`)
  const groupName = typeof group === 'string' ? group.trim() : ''
  if (groupName.length > LIST_NAME_MAX) throw new DmError(`Keep the group to ${LIST_NAME_MAX} characters.`)
  const text = typeof items === 'string' ? items : ''
  if (text.length > LIST_TEXT_MAX) throw new DmError(`Keep the items to ${LIST_TEXT_MAX.toLocaleString('en')} characters in all.`)
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean)
  if (!lines.length) throw new DmError('Add at least one item.')
  return { name: title, items: lines, group: groupName || undefined }
}

/** Reads and changes the lists in `storage`. */
export const createLists = (setup: { storage: VersionedStorage, newId: () => string }) =>
  createCollection({ ...setup, key: 'lists:all', noun: 'list', parse: parseList, arrange: arrangeLists })
