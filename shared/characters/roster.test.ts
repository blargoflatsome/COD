import { beforeEach, describe, expect, it } from 'vitest'
import { fakeStorage } from '../../tests/fakeStorage'
import { testSheet } from '../../tests/testSheet'
import { SheetError, type Sheet } from '../dndbeyond/sheet'
import { blankCharacter } from '../tavern/character'
import { cleanSetup, newSetup } from '../tavern/setup'
import { bestSkills, createRoster } from './roster'

const LINK = 'https://www.dndbeyond.com/characters/7'
const fighter = (level: number) => ({ level, definition: { name: 'Fighter' } })
const conSave = { race: [{ type: 'proficiency', subType: 'constitution-saving-throws' }] }

let data: Map<string, unknown>
let sheets: Record<number, Sheet | SheetError>
/** Runs while D&D Beyond is "answering". */
let meanwhile: () => Promise<unknown>
let roster: ReturnType<typeof createRoster>

beforeEach(() => {
  data = new Map()
  sheets = { 7: testSheet(7, 'Bob'), 8: testSheet(8, 'Tami') }
  meanwhile = async () => {}
  roster = createRoster(fakeStorage(data), async (id) => {
    await meanwhile()
    const sheet = sheets[id]
    if (!sheet || sheet instanceof SheetError) throw sheet ?? new SheetError('No character', 404)
    return sheet
  })
})

it('finds the skills a character has +4 or more in and beats everyone else at, best first', async () => {
  const skilled = (...skills: [string, string][]) => ({ modifiers: { race: skills.map(([type, subType]) => ({ type, subType })) } })
  sheets[7] = testSheet(7, 'Bob', skilled(['proficiency', 'stealth'], ['half-proficiency', 'nature'], ['proficiency', 'arcana'], ['expertise', 'arcana'], ['proficiency', 'history']))
  sheets[8] = testSheet(8, 'Tami', skilled(['proficiency', 'history']))
  const bob = await roster.add('bob', { link: LINK })
  const tami = await roster.add('tami', { link: LINK.replace('7', '8') })
  expect(bob.sheet!.skills.nature.bonus).toBe(3)
  expect(bestSkills(bob, [bob, tami])!.map(b => b.skill)).toEqual(['arcana', 'stealth'])
  expect(bestSkills(tami, [bob, tami])).toEqual([])
  expect(bestSkills(bob, [bob, { ...tami, sheet: null }])).toBeNull()
})

describe('what a refresh changed', () => {
  const start = { modifiers: conSave, inventory: [{ quantity: 1, definition: { name: 'Rope' } }, { quantity: 1, definition: { name: 'Torch' } }], currencies: { gp: 5 } }
  it.each<[string, object, string[]]>([
    ['nothing', start, []],
    ['a level that raises proficiency', { ...start, classes: [{ level: 9, definition: { name: 'Bard' } }] }, ['level 5 → 9', 'Con save +5 → +6', 'Proficiency Bonus +3 → +4']],
    ['a second class', { ...start, classes: [{ level: 5, definition: { name: 'Bard' } }, fighter(1)] }, ['level 5 → 6', 'class Bard → Bard, Fighter']],
    ['coins and items', { ...start, currencies: { gp: 12 }, inventory: [{ quantity: 2, definition: { name: 'Rope' } }, { quantity: 1, definition: { name: 'Shield' } }] }, ['gp 5 → 12', 'Rope ×1 → ×2', 'lost Torch', 'gained Shield']],
    ['a skill and a language', { ...start, modifiers: { race: [...conSave.race, { type: 'proficiency', subType: 'stealth' }, { type: 'language', subType: 'elvish', friendlySubtypeName: 'Elvish' }] } }, ['Stealth +2 → +5', 'gained Elvish']],
  ])('%s', async (_, next, changes) => {
    sheets[7] = testSheet(7, 'Bob', start)
    await roster.add('bob', { link: LINK })
    sheets[7] = testSheet(7, 'Bob', next)
    expect((await roster.refresh('bob')).changes).toEqual(changes)
  })

  it('overwrites numbers changed by hand, and says so', async () => {
    await roster.add('bob', { link: LINK })
    await roster.edit('bob', { character: { con: 9 } })
    const bob = await roster.refresh('bob')
    expect(bob.changes).toEqual(['Con save +9 → +2'])
    expect(bob.character.con).toBe(2)
  })
})

describe('refreshing', () => {
  it('keeps the id, name and look', async () => {
    const { character } = await roster.add('bob', { link: LINK, campaign: 'c02' })
    const avatar = { ...character.avatar, species: 'dwarf', skin: 1 }
    await roster.edit('bob', { character: { name: 'Bobby', avatar } })
    sheets[7] = testSheet(7, 'Robert')
    expect(await roster.refresh('bob')).toMatchObject({ campaign: 'c02', character: { id: 'bob', name: 'Bobby', avatar } })
  })

  it('keeps the old numbers and gives the reason when a sheet fails, then clears it', async () => {
    const before = await roster.add('bob', { link: LINK })
    sheets[7] = new SheetError('Private', 403)
    expect(await roster.refresh('bob')).toEqual({ ...before, error: 'Private' })
    expect(await roster.list()).toEqual([{ ...before, error: 'Private' }])
    sheets[7] = before.sheet!
    expect((await roster.refresh('bob')).error).toBeNull()
  })

  it('loses nothing saved while D&D Beyond is answering', async () => {
    const { character } = await roster.add('bob', { link: LINK })
    const look = { ...character.avatar, species: 'dwarf', skin: 1 }
    meanwhile = async () => {
      await roster.saveLooks({ bob: look })
      await roster.edit('bob', { campaign: 'c01' })
    }
    await roster.refresh('bob')
    expect((await roster.list())[0]).toMatchObject({ campaign: 'c01', character: { avatar: look } })
  })

  it('doesn\'t bring back a character removed while D&D Beyond is answering', async () => {
    await roster.add('bob', { link: LINK })
    meanwhile = () => roster.remove('bob')
    await expect(roster.refresh('bob')).rejects.toThrow()
    expect(await roster.list()).toEqual([])
  })
})

describe('links', () => {
  it('one sheet can\'t belong to two characters', async () => {
    await roster.add('bob', { link: LINK })
    await roster.add('tami', { character: { name: 'Tami' } })
    await expect(roster.add('new', { link: LINK })).rejects.toThrow('Bob already has that sheet.')
    await expect(roster.edit('tami', { link: LINK })).rejects.toThrow('Bob already has that sheet.')
  })

  it('saves nothing when a new character\'s sheet can\'t be read', async () => {
    sheets[7] = new SheetError('Private', 403)
    await expect(roster.add('bob', { link: LINK })).rejects.toThrow('Private')
    expect(await roster.list()).toEqual([])
  })

  it('taking the link off keeps the numbers', async () => {
    const { character } = await roster.add('bob', { link: LINK })
    expect(await roster.edit('bob', { link: '' })).toMatchObject({ character, sheet: null, changes: null })
  })
})

describe('a party saved before this list', () => {
  const party = ['Tami', 'Beef', 'Brick'].map((name, i) => ({ ...blankCharacter(`old-${9 - i}`, name), con: i }))
  beforeEach(() => { data.set('party', party) })

  it('keeps every character, id, look and the order', async () => {
    const all = await roster.list()
    expect(all.map(c => c.character)).toEqual(party)
    expect(all.every(c => c.campaign === null && c.sheet === null)).toBe(true)
  })

  it('keeps setups working', async () => {
    const setup = newSetup('setup', party, 'drinking')
    const now = (await roster.list()).map(c => c.character)
    expect(cleanSetup(setup, 'setup', now, () => 'x').characterIds).toEqual(setup.characterIds)
  })

  it('takes a link and a campaign without losing the id', async () => {
    const saved = await roster.edit('old-9', { link: 'dndbeyond.com/characters/8', campaign: 'c01' })
    expect(saved).toMatchObject({ campaign: 'c01', sheet: { id: 8 }, character: { id: 'old-9', con: 2, avatar: party[0]!.avatar } })
  })

  it('is copied once: a removed character stays removed', async () => {
    await roster.list()
    await roster.remove('old-8')
    expect((await roster.list()).map(c => c.character.name)).toEqual(['Tami', 'Brick'])
  })

  it('finishes a copy that stopped halfway without undoing newer changes', async () => {
    await roster.list()
    await roster.edit('old-9', { campaign: 'c01' })
    data.delete('party-moved')
    data.delete('character:old-7')
    expect((await roster.list()).map(c => [c.character.name, c.campaign])).toEqual([['Tami', 'c01'], ['Beef', null], ['Brick', null]])
  })
})
