import { describe, expect, it } from 'vitest'
import { fakeVersionedStorage } from '../../tests/fakeStorage'
import { createOwnSpells, parseSpell, SPELL_LINE_MAX, SPELL_TEXT_MAX } from './ownSpells'

const spell = { name: ' Axe Bolt ', level: 3, school: 'Enchantment' }

describe('a spell from the form', () => {
  it('is tidied, and only needs a name, level and school', () => {
    expect(parseSpell({ ...spell, classes: ['Wizard', 'Barista', 'Bard'], range: ' 60 feet ' })).toEqual({
      name: 'Axe Bolt', level: 3, school: 'Enchantment', classes: ['Bard', 'Wizard'], castingTime: '', range: '60 feet', components: '', duration: '', text: '',
    })
  })

  it.each([
    [{ name: ' ' }, 'name'],
    [{ level: 10 }, 'level'],
    [{ level: 1.5 }, 'level'],
    [{ level: '3' }, 'level'],
    [{ school: 'Cooking' }, 'school'],
    [{ range: 'x'.repeat(SPELL_LINE_MAX + 1) }, 'line'],
    [{ text: 'x'.repeat(SPELL_TEXT_MAX + 1) }, 'description'],
  ])('is turned down when something is wrong (%#)', (change, about) => {
    expect(() => parseSpell({ ...spell, ...change })).toThrow(about)
  })
})

it('is saved, changed and deleted', async () => {
  const spells = createOwnSpells({ storage: fakeVersionedStorage(), newId: () => 's1' })
  await spells.add(spell)
  expect(await spells.save('s1', { ...spell, rev: 1, level: 0 })).toMatchObject([{ id: 's1', rev: 2, name: 'Axe Bolt', level: 0 }])
  await expect(spells.save('s1', { ...spell, rev: 1 })).rejects.toMatchObject({ status: 409 })
  expect(await spells.remove('s1')).toEqual([])
})
