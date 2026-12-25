import { describe, expect, it } from 'vitest'
import { fakeVersionedStorage } from '../../tests/fakeStorage'
import { createLists, LIST_NAME_MAX, LIST_TEXT_MAX, parseList } from './lists'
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

it('pulls the item the die lands on, first to last', () => {
  expect(pick(['a', 'b', 'c'], () => 1)).toBe('a')
  expect(pick(['a', 'b', 'c'], sides => sides)).toBe('c')
  expect(pick([])).toBeUndefined()
})
