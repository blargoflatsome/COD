import { describe, expect, it } from 'vitest'
import { fakeVersionedStorage } from '../../tests/fakeStorage'
import { createLists, groupLists, LIST_NAME_MAX, LIST_TEXT_MAX, moveGroup, moveList, parseList } from './lists'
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
  const shown = (all: Parameters<typeof groupLists>[0]) => groupLists(all).map(g => `${g.name}: ${g.lists.map(l => l.name).join(' ')}`)

  it('keep their lists together whatever the capitals, after the lists in no group', async () => {
    expect(shown(await (await setupGroups()).all())).toEqual([': loose', 'A: a1 a2', 'B: b1'])
  })

  it('stay in place when a list changes group, and it goes last in the new one', async () => {
    const lists = await setupGroups()
    expect(shown(await lists.save('l1', { rev: 1, name: 'a1', group: 'B', items: 'x' }))).toEqual([': loose', 'a: a2', 'B: b1 a1'])
  })

  it('and their lists move, and the order is saved', async () => {
    const lists = await setupGroups()
    const moved = moveGroup(moveList(await lists.all(), 'l3', -1), 'B', -1)
    await lists.order(moved.map(l => l.id))
    expect(shown(await lists.all())).toEqual([': loose', 'B: b1', 'a: a2 a1'])
  })

  it('keep a list another device added while they were being ordered', async () => {
    const lists = await setupGroups()
    expect(shown(await lists.order(['l2', 'l1', 'gone']))).toEqual([': loose', 'B: b1', 'A: a1 a2'])
    await expect(lists.order(undefined)).rejects.toMatchObject({ status: 400 })
  })
})

it('pulls the item the die lands on, first to last', () => {
  expect(pick(['a', 'b', 'c'], () => 1)).toBe('a')
  expect(pick(['a', 'b', 'c'], sides => sides)).toBe('c')
  expect(pick([])).toBeUndefined()
})
