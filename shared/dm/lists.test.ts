import { describe, expect, it } from 'vitest'
import { fakeVersionedStorage } from '../../tests/fakeStorage'
import { createLists, groupId, groupLists, LIST_NAME_MAX, LIST_TEXT_MAX, parseList, placeGroup, placeList, type ListEntry } from './lists'
import { pick } from './random'

const setup = (storage = fakeVersionedStorage()) => {
  let ids = 0
  return createLists({ storage, newId: () => `l${++ids}` })
}

describe('what the form sends', () => {
  it('is tidied, and empty lines go', () => {
    expect(parseList({ name: ' Loot ', items: 'Rope\r\n\n  Lamp \nRope' })).toEqual({ name: 'Loot', items: ['Rope', 'Lamp', 'Rope'] })
  })

  it.each([
    [{ name: ' ', items: 'Rope' }, 'name'],
    [{ name: 5, items: 'Rope' }, 'name'],
    [{ name: 'x'.repeat(LIST_NAME_MAX + 1), items: 'Rope' }, 'name'],
    [{ name: 'Loot', items: 'Rope', group: 'x'.repeat(LIST_NAME_MAX + 1) }, 'group'],
    [{ kind: 'group', name: ' ' }, 'group'],
    [{ name: 'Loot', items: ' \n ' }, 'item'],
    [{ name: 'Loot' }, 'item'],
    [{ name: 'Loot', items: 'x'.repeat(LIST_TEXT_MAX + 1) }, 'items'],
  ] as [Record<string, unknown>, string][])('is turned down when something is missing or too long (%#)', (input, about) => {
    expect(() => parseList(input)).toThrow(about)
  })
})

describe('saved lists', () => {
  it('are added, changed and deleted', async () => {
    const lists = setup()
    expect(await lists.all()).toEqual([])
    await lists.add({ name: 'Loot', items: 'Rope' })
    await lists.add({ name: 'Names', items: 'Ann\nBob' })
    await lists.save('l1', { rev: 1, name: 'Junk', items: 'Lamp' })
    expect(await lists.all()).toEqual([{ id: 'l1', rev: 2, name: 'Junk', items: ['Lamp'] }, { id: 'l2', rev: 1, name: 'Names', items: ['Ann', 'Bob'] }])
    expect(await lists.remove('l1')).toHaveLength(1)
  })

  it('can\'t be saved over from an older copy, or once deleted', async () => {
    const lists = setup()
    await lists.add({ name: 'Loot', items: 'Rope' })
    await lists.save('l1', { rev: 1, name: 'Loot', items: 'Lamp' })
    await expect(lists.save('l1', { rev: 1, name: 'Loot', items: 'Old' })).rejects.toMatchObject({ status: 409 })
    await lists.remove('l1')
    await expect(lists.save('l1', { rev: 2, name: 'Loot', items: 'Old' })).rejects.toMatchObject({ status: 404 })
  })

  it('keep both when two devices add one at the same moment', async () => {
    const lists = setup()
    await Promise.all([lists.add({ name: 'A', items: 'a' }), lists.add({ name: 'B', items: 'b' })])
    expect((await lists.all()).map(l => l.name).sort()).toEqual(['A', 'B'])
  })
})

describe('groups', () => {
  const setupGroups = async () => {
    const lists = setup()
    for (const [name, group] of [['a1', 'A'], ['b1', 'B'], ['a2', 'a'], ['loose', '']]) await lists.add({ name, group, items: 'x' })
    return lists
  }
  const shown = (all: ListEntry[]) => groupLists(all).map(g => `${g.name}: ${g.lists.map(l => l.name).join(' ')}`)

  it('keep their lists together whatever the capitals, after the lists in no group', async () => {
    expect(shown(await (await setupGroups()).all())).toEqual([': loose', 'A: a1 a2', 'B: b1'])
  })

  it('stay in place when a list changes group, and it goes last in the new one', async () => {
    const lists = await setupGroups()
    expect(shown(await lists.save('l1', { rev: 1, name: 'a1', group: 'B', items: 'x' }))).toEqual([': loose', 'A: a2', 'B: b1 a1'])
  })

  it('and their lists move, and the order is saved', async () => {
    const lists = await setupGroups()
    await lists.order(placeGroup(placeList(await lists.all(), 'l3', 'A', 0), 'B', 0))
    expect(shown(await lists.all())).toEqual([': loose', 'B: b1', 'A: a2 a1'])
  })

  it('take a list dropped at any place in them, and a form opened before that can\'t undo it', async () => {
    const lists = await setupGroups()
    await lists.order(placeList(await lists.all(), 'l2', 'A', 1))
    expect(shown(await lists.all())).toEqual([': loose', 'A: a1 b1 a2', 'B: '])
    await expect(lists.save('l2', { rev: 1, name: 'b1', group: 'B', items: 'x' })).rejects.toMatchObject({ status: 409 })
    expect(shown(await lists.order(placeList(await lists.all(), 'l2', '', 0)))).toEqual([': b1 loose', 'A: a1 a2', 'B: '])
  })

  it('are added empty, never twice, and only deleted once empty', async () => {
    const lists = await setupGroups()
    await lists.add({ kind: 'group', name: ' New ' })
    expect(shown(await lists.add({ kind: 'group', name: 'NEW' }))).toEqual([': loose', 'A: a1 a2', 'B: b1', 'New: '])
    expect(shown(await lists.remove(groupId('b')))).toContain('B: b1')
    expect(shown(await lists.remove(groupId('new')))).toEqual([': loose', 'A: a1 a2', 'B: b1'])
  })

  it('saved before groups had their own entry keep their place', async () => {
    const storage = fakeVersionedStorage()
    await storage.write('lists:all', [{ id: 'l1', rev: 1, name: 'b1', group: 'B', items: ['x'] }, { id: 'l2', rev: 1, name: 'a1', group: 'A', items: ['x'] }], undefined)
    const lists = setup(storage)
    expect(shown(await lists.order(placeList(await lists.all(), 'l1', '', 0)))).toEqual([': b1', 'B: ', 'A: a1'])
  })

  it('keep a list another device added while they were being ordered', async () => {
    const lists = await setupGroups()
    expect(shown(await lists.order([{ id: groupId('B') }, { id: 'l2', group: 'B' }, { id: 'l1', group: 'A' }, { id: 'gone' }]))).toEqual([': loose', 'B: b1', 'A: a1 a2'])
    await expect(lists.order(undefined)).rejects.toMatchObject({ status: 400 })
  })
})

it('pulls the item the die lands on, first to last', () => {
  expect(pick(['a', 'b', 'c'], () => 1)).toBe('a')
  expect(pick(['a', 'b', 'c'], sides => sides)).toBe('c')
  expect(pick([])).toBeUndefined()
})
