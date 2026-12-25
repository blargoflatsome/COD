import type { Sheet } from '../dndbeyond/sheet'
import { cleanCharacter, type Character } from './character'

/** A tavern character with a D&D Beyond sheet's numbers. `saved` keeps its id, name and look. */
export function fromSheet(sheet: Sheet, newId: string, saved?: Character): Character | null {
  const { abilities, skills } = sheet
  return cleanCharacter({
    name: saved?.name ?? sheet.name,
    avatar: saved?.avatar,
    con: abilities.constitution.save,
    str: abilities.strength.modifier,
    dex: abilities.dexterity.modifier,
    sleight: skills['sleight-of-hand'].bonus,
    deception: skills.deception.bonus,
    performance: skills.performance.bonus,
    insight: skills.insight.bonus,
    passivePerception: skills.perception.passive,
    passiveInsight: skills.insight.passive,
    prof: sheet.proficiencyBonus,
    poisonAdvantage: sheet.advantages.some(a => ['saving-throws', 'constitution-saving-throws'].includes(a.on) && (!a.when || /poison/i.test(a.when))),
    poisonImmune: sheet.immunities.some(i => i === 'poison' || i === 'poisoned'),
  }, saved?.id ?? newId)
}
