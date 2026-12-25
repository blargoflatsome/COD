// Spells the DM adds to the Spell Scroll generator.
import { createCollection, type Saved } from './collection'
import type { VersionedStorage } from './undoStore'
import { DmError } from './error'
import { SCHOOLS, SCROLLS, type SpellFacts } from './scrolls'

/** The classes with a spell list. */
export const CLASSES = ['Artificer', 'Bard', 'Cleric', 'Druid', 'Paladin', 'Ranger', 'Sorcerer', 'Warlock', 'Wizard']
/** Every one-line field. */
export const SPELL_LINE_MAX = 100
export const SPELL_TEXT_MAX = 10_000

export interface OwnSpell extends SpellFacts, Saved {
  /** What it does, as typed. */
  text: string
}

function line(value: unknown) {
  const text = typeof value === 'string' ? value.trim() : ''
  if (text.length > SPELL_LINE_MAX) throw new DmError(`Keep each line to ${SPELL_LINE_MAX} characters.`)
  return text
}

/** The spell from the form, tidied. Only the name, level and school have to be there. */
export function parseSpell(input: Record<string, unknown>): Omit<OwnSpell, keyof Saved> {
  const name = line(input.name)
  if (!name) throw new DmError('Give the spell a name.')
  const { level, school, classes } = input
  if (typeof level !== 'number' || !(level in SCROLLS)) throw new DmError('Pick a spell level.')
  if (typeof school !== 'string' || !SCHOOLS.includes(school)) throw new DmError('Pick a school of magic.')
  const text = typeof input.text === 'string' ? input.text.trim() : ''
  if (text.length > SPELL_TEXT_MAX) throw new DmError(`Keep the description to ${SPELL_TEXT_MAX.toLocaleString('en')} characters.`)
  return {
    name,
    level,
    school,
    classes: Array.isArray(classes) ? CLASSES.filter(c => classes.includes(c)) : [],
    castingTime: line(input.castingTime),
    range: line(input.range),
    components: line(input.components),
    duration: line(input.duration),
    text,
  }
}

/** Reads and changes the DM's spells in `storage`. */
export const createOwnSpells = (setup: { storage: VersionedStorage, newId: () => string }) =>
  createCollection({ ...setup, key: 'scrolls:spells', noun: 'spell', parse: parseSpell })
