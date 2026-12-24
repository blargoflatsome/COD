import { afterEach, describe, expect, it, vi } from 'vitest'
import { fromSheet } from '../tavern/fromSheet'
import { fetchSheet, readSheet, sheetId } from './sheet'

const mod = (type: string, subType: string, more: object = {}) => ({ type, subType, restriction: '', friendlySubtypeName: subType, ...more })

/** A level 5 character with 14 in everything (+2) and a proficiency bonus of +3. */
const raw = (more: object = {}) => ({
  id: 7,
  name: 'Test',
  stats: [1, 2, 3, 4, 5, 6].map(id => ({ id, value: 14 })),
  classes: [{ level: 5, isStartingClass: true, definition: { name: 'Bard' }, classFeatures: [{ definition: { id: 100, requiredLevel: 1 } }, { definition: { id: 101, requiredLevel: 6 } }] }],
  modifiers: {},
  ...more,
})
const withMods = (...race: object[]) => readSheet(raw({ modifiers: { race } }))
const withItem = (item: object, definition: object, ...grantedModifiers: object[]) =>
  readSheet(raw({ inventory: [{ ...item, definition: { name: 'Thing', grantedModifiers, ...definition } }] }))

describe('sheetId', () => {
  it.each([
    ['https://www.dndbeyond.com/characters/12345678', 12345678],
    ['dndbeyond.com/profile/Someone99/characters/12345678/', 12345678],
    [' https://www.dndbeyond.com/characters/12345678/aBc123 ', 12345678],
    ['12345678', 12345678],
    ['https://www.dndbeyond.com/campaigns/12345678', null],
    ['Bob', null],
    ['', null],
  ])('%s', (link, id) => expect(sheetId(link)).toBe(id))
})

describe('skills', () => {
  it.each([
    ['none', [], 2],
    ['proficient', [mod('proficiency', 'deception')], 5],
    ['expertise', [mod('proficiency', 'deception'), mod('expertise', 'deception')], 8],
    ['Jack of All Trades rounds down', [mod('half-proficiency', 'ability-checks')], 3],
    ['Remarkable Athlete rounds up', [mod('half-proficiency-round-up', 'charisma-ability-checks')], 4],
    ['a flat bonus to every check', [mod('bonus', 'ability-checks', { value: 1 })], 3],
    ['a bonus that only sometimes applies', [mod('bonus', 'deception', { value: 9, restriction: 'While in the dark' })], 2],
  ])('%s', (_, mods, total) => expect(withMods(...mods).skills.deception.bonus).toBe(total))

  it('uses changes made by hand on the sheet', () => {
    const { skills } = readSheet(raw({ characterValues: [
      { typeId: 26, valueId: '16', value: 4 }, { typeId: 24, valueId: '16', value: 2 },
      { typeId: 23, valueId: '4', value: 11 },
    ] }))
    expect(skills.deception.bonus).toBe(10)
    expect(skills['sleight-of-hand'].bonus).toBe(11)
  })

  it('adds 5 to a passive for advantage, and Observant-style bonuses', () => {
    const { skills } = withMods(mod('advantage', 'perception'), mod('bonus', 'passive-insight', { value: 5 }))
    expect([skills.perception.passive, skills.insight.passive]).toEqual([17, 17])
  })
})

describe('saves', () => {
  it.each([
    ['proficient', [mod('proficiency', 'constitution-saving-throws')], 5],
    ['Aura of Protection adds a modifier', [mod('bonus', 'saving-throws', { statId: 6 })], 4],
  ])('%s', (_, mods, total) => expect(withMods(...mods).abilities.constitution.save).toBe(total))
})

describe('ability scores', () => {
  const str = (more: object) => readSheet(raw(more)).abilities.strength.score
  it.each([
    ['increases stop at 20', { modifiers: { feat: [mod('bonus', 'strength-score', { value: 9 })] } }, 20],
    ['a raised maximum goes past 20', { modifiers: { feat: [mod('bonus', 'strength-score', { value: 9, restriction: 'Maximum of 24' })] } }, 23],
    ['bonuses typed on the sheet go past 20', { bonusStats: [{ id: 1, value: 8 }] }, 22],
    ['an override wins', { overrideStats: [{ id: 1, value: 9 }], bonusStats: [{ id: 1, value: 8 }] }, 9],
    ['a 2024 background replaces the species increase', {
      modifiers: { race: [mod('bonus', 'strength-score', { value: 2 })], feat: [mod('bonus', 'strength-score', { value: 1 })] },
      background: { definition: { grantedFeats: [{ name: 'Sage Ability Score Improvements' }] } },
    }, 15],
  ])('%s', (_, more, score) => expect(str(more)).toBe(score))
})

describe('what counts right now', () => {
  const belt = mod('set', 'strength-score', { value: 21 })
  it.each([
    ['worn and attuned', { equipped: true, isAttuned: true }, 21],
    ['worn but not attuned', { equipped: true, isAttuned: false }, 14],
    ['in the backpack', { equipped: false, isAttuned: false }, 14],
  ])('an item that is %s', (_, item, score) =>
    expect(withItem(item, { canEquip: true, canAttune: true }, belt).abilities.strength.score).toBe(score))

  it('leaves out class features from higher levels', () => {
    const { skills } = readSheet(raw({ modifiers: { class: [
      mod('proficiency', 'deception', { componentId: 100 }), mod('expertise', 'deception', { componentId: 101 }),
    ] } }))
    expect(skills.deception.proficiency).toBe(1)
  })

  it('leaves out what a second class doesn\'t give', () => {
    const fighter = { level: 1, isStartingClass: false, definition: { name: 'Fighter' }, classFeatures: [{ definition: { id: 200, requiredLevel: 1 } }] }
    const sheet = readSheet(raw({
      classes: [...raw().classes, fighter],
      modifiers: { class: [mod('proficiency', 'constitution-saving-throws', { componentId: 200, availableToMulticlass: false })] },
    }))
    expect(sheet.abilities.constitution.saveProficiency).toBe(0)
    expect(sheet.level).toBe(6)
  })
})

it('lists tools and languages, without skills, saves or unmade choices', () => {
  const sheet = readSheet(raw({
    modifiers: { race: [
      mod('proficiency', 'dice-set', { friendlySubtypeName: 'Dice Set' }), mod('proficiency', 'stealth'), mod('proficiency', 'wisdom-saving-throws'),
      mod('proficiency', 'choose-a-tool', { friendlySubtypeName: 'Choose a Tool' }), mod('language', 'elvish', { friendlySubtypeName: 'Elvish' }),
    ] },
    customProficiencies: [{ type: 2, name: 'Bagpipes', proficiencyLevel: 4 }, { type: 3, name: 'Whale' }],
  }))
  expect(sheet.proficiencies).toEqual([{ name: 'Bagpipes', expertise: true }, { name: 'Dice Set', expertise: false }])
  expect(sheet.languages).toEqual(['Elvish', 'Whale'])
})

it('says so when D&D Beyond changes the format', () => {
  expect(() => readSheet({ name: 'Test' })).toThrow('needs fixing')
})

describe('fetchSheet', () => {
  afterEach(() => vi.unstubAllGlobals())
  it.each([[403, 'Public'], [404, 'no character'], [500, '500']])('explains a %i', async (status, message) => {
    vi.stubGlobal('fetch', async () => new Response('{"data":{}}', { status }))
    await expect(fetchSheet(1)).rejects.toThrow(message)
  })
})

describe('fromSheet', () => {
  it.each([
    ['dwarf', [mod('advantage', 'saving-throws', { restriction: 'Against Poison' })], true, false],
    ['advantage on something else', [mod('advantage', 'saving-throws', { restriction: 'Against being charmed' })], false, false],
    ['immune', [mod('immunity', 'poisoned')], false, true],
  ])('poison: %s', (_, mods, poisonAdvantage, poisonImmune) =>
    expect(fromSheet(withMods(...mods), 'new')).toMatchObject({ poisonAdvantage, poisonImmune }))

  it('keeps a saved character\'s id, name and look', () => {
    const saved = fromSheet(withMods(), 'saved-id')!
    const again = fromSheet(withMods(mod('proficiency', 'deception')), 'new', { ...saved, name: 'Nickname' })!
    expect(again).toMatchObject({ id: 'saved-id', name: 'Nickname', avatar: saved.avatar, deception: 5 })
  })
})
