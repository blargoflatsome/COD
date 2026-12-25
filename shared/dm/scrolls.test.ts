import { expect, it } from 'vitest'
import { SCHOOLS, SCROLLS, spellsFor, type Spell } from './scrolls'
import spells from './spells.json'

it('has every SRD spell, each with a level and school the form offers', () => {
  expect(spells).toHaveLength(339)
  const all: Spell[] = spells
  const offered = SCROLLS.flatMap((_, level) => SCHOOLS.flatMap(school => spellsFor(all, level, school)))
  expect(offered).toHaveLength(339)
  expect(all.filter(s => !s.html || !s.classes.length || !s.components)).toEqual([])
})
