// The DM's random lists: named lists of things to pull one of at the table.
import { createCollection, type Saved } from './collection'
import type { VersionedStorage } from './undoStore'
import { DmError } from './error'

export const LIST_NAME_MAX = 60
/** All of a list's items together, one per line. */
export const LIST_TEXT_MAX = 20_000

export interface RandomList extends Saved {
  kind?: undefined
  name: string
  items: string[]
  /** The group it's in, if any. */
  group?: string
}

/** A group's own entry, saved among the lists. It keeps the group's name and place, even with no lists in it. */
export interface GroupEntry extends Saved {
  kind: 'group'
  name: string
}

/** What's saved: each group's entry, followed by its lists. */
export type ListEntry = RandomList | GroupEntry

export interface ListGroup {
  /** Empty for the lists in no group. */
  name: string
  lists: RandomList[]
}

/** Groups are the same whatever their capitals: "combat" joins "Combat". */
const groupKey = (name = '') => name.toLowerCase()
export const sameGroup = (a?: string, b?: string) => groupKey(a) === groupKey(b)
/** The id of a group's entry. It comes from the name, so the same group can't be saved twice. */
export const groupId = (name: string) => `group:${groupKey(name)}`

/** Every group and its lists, in their saved order. The lists in no group are always first, so they never look like part of the group above. */
export function groupLists(entries: ListEntry[]): ListGroup[] {
  const groups = new Map<string, ListGroup>([['', { name: '', lists: [] }]])
  for (const entry of entries) {
    const name = (entry.kind ? entry.name : entry.group) ?? ''
    const group = groups.get(groupKey(name)) ?? { name, lists: [] }
    groups.set(groupKey(name), group)
    if (!entry.kind) group.lists.push(entry)
  }
  return [...groups.values()]
}

const toEntries = (groups: ListGroup[]): ListEntry[] => groups.flatMap(({ name, lists }) =>
  name ? [{ kind: 'group', id: groupId(name), rev: 1, name }, ...lists] : lists)

/** Everything, with one list put at `index` in a group ('' for no group). */
export function placeList(entries: ListEntry[], id: string, group: string, index: number) {
  const list = entries.find((e): e is RandomList => e.id === id && !e.kind)
  if (!list) return entries
  return toEntries(groupLists(entries).map(({ name, lists }) => {
    const next = lists.filter(l => l !== list)
    if (sameGroup(name, group)) next.splice(index, 0, { ...list, group: name || undefined })
    return { name, lists: next }
  }))
}

/** Everything, with a whole group put at `index` among the groups. */
export function placeGroup(entries: ListEntry[], name: string, index: number) {
  const [loose, ...groups] = groupLists(entries)
  const group = groups.find(g => sameGroup(g.name, name))
  if (!group) return entries
  const next = groups.filter(g => g !== group)
  next.splice(index, 0, group)
  return toEntries([loose!, ...next])
}

/** Keeps each group's entry and lists together. A list that changed group goes last in its new one. */
function arrangeLists(entries: ListEntry[], before: ListEntry[]) {
  const groupOf = (e: ListEntry) => e.kind ? '' : groupKey(e.group)
  const old = new Map(before.map(e => [e.id, groupOf(e)]))
  const changed = (e: ListEntry) => old.has(e.id) && old.get(e.id) !== groupOf(e)
  return toEntries(groupLists([...entries.filter(e => !changed(e)), ...entries.filter(changed)]))
}

function parseGroup(name: unknown) {
  const group = typeof name === 'string' ? name.trim() : ''
  if (group.length > LIST_NAME_MAX) throw new DmError(`Keep the group to ${LIST_NAME_MAX} characters.`)
  return group
}

/** What the forms send, tidied: a new group's name, or a list's name, group and items (one per line). Empty lines go. */
export function parseList({ kind, name, items, group }: Record<string, unknown>): Omit<RandomList, keyof Saved> | Omit<GroupEntry, keyof Saved> {
  if (kind === 'group') {
    const title = parseGroup(name)
    if (!title) throw new DmError('Give the group a name.')
    return { kind, name: title }
  }
  const title = typeof name === 'string' ? name.trim() : ''
  if (!title) throw new DmError('Give the list a name.')
  if (title.length > LIST_NAME_MAX) throw new DmError(`Keep the name to ${LIST_NAME_MAX} characters.`)
  const groupName = parseGroup(group)
  const text = typeof items === 'string' ? items : ''
  if (text.length > LIST_TEXT_MAX) throw new DmError(`Keep the items to ${LIST_TEXT_MAX.toLocaleString('en')} characters in all.`)
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean)
  if (!lines.length) throw new DmError('Add at least one item.')
  return { name: title, items: lines, group: groupName || undefined }
}

/** Reads and changes the lists and their groups in `storage`. */
export function createLists(setup: { storage: VersionedStorage, newId: () => string }) {
  const saved = createCollection<Omit<RandomList, keyof Saved> | Omit<GroupEntry, keyof Saved>>({ ...setup, key: 'lists:all', noun: 'list', parse: parseList, arrange: arrangeLists })
  return {
    ...saved,
    /** Saves a new order: every entry's id and, for a list, the group it's in now. */
    order: async (order: unknown) => {
      if (!Array.isArray(order)) throw new DmError('Send the new order.')
      const groups = new Map(order.map(e => [String(e?.id), parseGroup(e?.group)]))
      return saved.order([...groups.keys()], (e) => {
        const group = groups.get(e.id)
        return e.kind || group === undefined || sameGroup(e.group, group) ? e : { ...e, group: group || undefined, rev: e.rev + 1 }
      })
    },
  }
}
