import { describe, expect, it } from 'vitest'
import { fakeVersionedStorage } from '../../tests/fakeStorage'
import { everything, fillIn, LOOT_TAGS, matching, missingTypes, noTags, PROFILES, rollLoot, TAG_KINDS, typesOf, type LootFilters, type LootItem } from './loot'
import { createOwnLoot, createOwnProfiles, LOOT_NAME_MAX, parseLoot, parseProfile } from './ownLoot'
import srd from './srdLoot.json'

const ALL = srd as LootItem[]
const item = (name: string, change: Partial<LootItem> = {}): LootItem => ({ name, type: 'gear', value: '', note: '', ...noTags(), ...change })
const filters = (change: Partial<LootFilters> = {}): LootFilters => ({ ...everything(), ...change })
const names = (items: LootItem[]) => items.map(i => i.name)

describe('the items that come with it', () => {
  it('have only tags we know, and an owner', () => {
    const wrong = ALL.filter(i => !i.owners.length || TAG_KINDS.some(k => i[k].some(t => !LOOT_TAGS[k].some(x => x.value === t))))
    expect(names(wrong)).toEqual([])
  })

  it('have no name twice', () => {
    expect(new Set(names(ALL)).size).toBe(ALL.length)
  })

  // The SRD has none of these, so they wait for the DM's own items
  const EMPTY = ['materials', 'valuables']
  // Its trinkets are for pockets, and these have none
  const NO_POCKETS = ['beast', 'construct']

  it.each(PROFILES.map(p => [p.name, p.filters] as const))('give %s something of every type the SRD has', (_, f) => {
    const missing = missingTypes(matching(ALL, f), f).map(t => t.value)
    const none = f.owners.some(o => NO_POCKETS.includes(o)) ? [...EMPTY, 'papers', 'keepsakes', 'junk'] : EMPTY
    expect(missing).toEqual(none.filter(t => t in f.types))
  })
})

describe('the filters', () => {
  const items = [
    item('rag', { wealth: ['squalid'], owners: ['people'] }),
    item('crown', { wealth: ['aristocratic'], owners: ['people'] }),
    item('hide', { owners: ['beast'] }),
    item('ingot', { type: 'materials', crafts: ['smithing'] }),
  ]

  it.each([
    ['nothing picked finds everything', {}, ['rag', 'crown', 'hide', 'ingot']],
    ['an item with no tag of a kind fits any', { wealth: ['aristocratic'] }, ['crown', 'hide', 'ingot']],
    ['one of several is enough', { wealth: ['aristocratic', 'squalid'], owners: ['people'] }, ['rag', 'crown', 'ingot']],
    ['a craft only finds what is tagged with it', { crafts: ['smithing'] }, ['ingot']],
    ['a type that is not there never comes up', { types: { materials: 1 } }, ['ingot']],
  ])('%s', (_, change, found) => {
    expect(names(matching(items, filters(change)))).toEqual(found)
  })

  it('leave mounts and vehicles out until asked', () => {
    expect(typesOf('all')).not.toHaveProperty('mounts')
    expect(Object.keys(typesOf('flavor'))).toEqual(['papers', 'keepsakes', 'junk'])
  })
})

describe('a roll', () => {
  it('never gives the same item twice, and stops when they run out', () => {
    const { finds } = rollLoot([item('a'), item('b'), item('c')], filters({ count: 5 }))
    expect(finds.map(f => f.name).toSorted()).toEqual(['a', 'b', 'c'])
  })

  it('picks the type first, by how often it should come up', () => {
    const items = [item('sword', { type: 'weapons' }), ...['a', 'b', 'c', 'd'].map(n => item(n))]
    // Weapons take 3 of the 4 sides, however many there are
    const first = (side: number) => rollLoot(items, filters({ types: { weapons: 3, gear: 1 }, count: 1 }), sides => Math.min(side, sides)).finds[0]!.name
    expect([1, 2, 3].map(first)).toEqual(['sword', 'sword', 'sword'])
    expect(first(4)).toBe('d')
  })

  it('swaps in something they should not have, by chance', () => {
    const items = [item('rag', { wealth: ['squalid'] }), item('ring', { type: 'valuables', wealth: ['aristocratic'] }), item('barrel', { wealth: ['aristocratic'] })]
    const roll = (odd: number, change: Partial<LootFilters> = {}) => rollLoot(items, filters({ wealth: ['squalid'], odd, ...change }), sides => Math.min(30, sides)).finds
    expect(roll(30)).toMatchObject([{ name: 'ring', odd: true }])
    expect(roll(29)).toMatchObject([{ name: 'rag', odd: false }])
    expect(roll(0)).toMatchObject([{ name: 'rag', odd: false }])
  })

  it('gives coins only when asked, to match the wealth', () => {
    expect(rollLoot([], filters()).coins).toBe('')
    expect(rollLoot([], filters({ coins: true, wealth: ['squalid'] }), () => 1).coins).toBe('2 SP')
    expect(rollLoot([], filters({ coins: true, wealth: ['aristocratic'] }), () => 1).coins).toBe('20 GP')
    expect(rollLoot([], filters({ coins: true, wealth: ['wretched'] })).coins).toBe('None')
  })
})

it.each([
  ['{2d6} nails', '6 nails'],
  ['{1d4x10} GP', '30 GP'],
  ['a {red / blue/green} hat', 'a green hat'],
  ['a {thing} and {1d0}', 'a {thing} and {1d0}'],
])('fills in %s', (text, filled) => {
  expect(fillIn(text, () => 3)).toBe(filled)
})

describe('the DM\'s own', () => {
  it('item is tidied, and only needs a name and type', () => {
    expect(parseLoot({ name: ' Lint ', type: 'junk', owners: ['undead', 'cat', 'people'] })).toEqual(item('Lint', { type: 'junk', owners: ['people', 'undead'] }))
  })

  it.each([
    [{ name: ' ' }, 'name'],
    [{ name: 'x'.repeat(LOOT_NAME_MAX + 1) }, 'name'],
    [{ type: 'soup' }, 'type'],
  ])('item is turned down when something is wrong (%#)', (change, about) => {
    expect(() => parseLoot({ name: 'Lint', type: 'junk', ...change })).toThrow(about)
  })

  it.each([
    [{ types: {} }, 'type'],
    [{ types: { junk: 2 } }, 'type'],
    [{ count: 0 }, 'items'],
    [{ odd: 101 }, 'chance'],
  ])('profile is turned down when something is wrong (%#)', (change, about) => {
    expect(() => parseProfile({ name: 'Rat king', filters: { ...everything(), ...change } })).toThrow(about)
  })

  it('items and profiles are saved apart', async () => {
    const setup = { storage: fakeVersionedStorage(), newId: () => 'x1' }
    const loot = createOwnLoot(setup)
    const profiles = createOwnProfiles(setup)
    await loot.add({ name: 'Lint', type: 'junk' })
    await profiles.add({ name: 'Rat king', filters: PROFILES[0]!.filters })
    expect(await loot.all()).toMatchObject([{ name: 'Lint' }])
    expect(await profiles.all()).toEqual([{ id: 'x1', rev: 1, name: 'Rat king', filters: PROFILES[0]!.filters }])
  })
})
