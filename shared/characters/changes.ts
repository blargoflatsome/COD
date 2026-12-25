// What a refresh from D&D Beyond changed, as short lines the DM reads: "Con save +4 → +5".
import type { Ability, Sheet, SheetSkill } from '../dndbeyond/sheet'
import { CHARACTER_FIELDS, CHARACTER_FLAGS, type Character } from '../tavern/character'

/** "+3", "-1", "+0" */
export const signed = (n: number) => n < 0 ? String(n) : `+${n}`

/** "sleight-of-hand" → "Sleight of Hand" */
export const sheetWord = (slug: string) => slug.split('-').map(w => w === 'of' ? w : w[0]!.toUpperCase() + w.slice(1)).join(' ')

/** "Barbarian (Berserker) 3, Fighter 1" */
export const classText = (sheet: Sheet) => sheet.classes.map(c => `${className(c)} ${c.level}`).join(', ')
const className = (c: Sheet['classes'][number]) => c.subclass ? `${c.name} (${c.subclass})` : c.name

/** Ability, save and skill names that the tavern numbers already cover. */
const IN_TAVERN = new Set<string>(['sleight-of-hand', 'deception', 'performance', 'insight'] satisfies SheetSkill[])

interface Numbers { character: Character, sheet: Sheet | null }

/** Every difference between a saved character and the same one after a refresh. */
export function changesBetween(before: Numbers, after: Numbers): string[] {
  const out: string[] = []
  const arrow = (label: string, from: string | number, to: string | number) => {
    if (from !== to) out.push(`${label} ${from} → ${to}`.trim())
  }
  const was = before.sheet
  const now = after.sheet
  if (was && now) {
    arrow('level', was.level, now.level)
    arrow('class', was.classes.map(className).join(', '), now.classes.map(className).join(', '))
    // One class's level is the character's level, already listed
    if (was.classes.length > 1 && now.classes.length > 1) {
      for (const c of now.classes) arrow(`${c.name} level`, was.classes.find(w => w.name === c.name)?.level ?? 0, c.level)
    }
    arrow('species', was.species || 'none', now.species || 'none')
  }

  // From the saved character, not the old sheet, so numbers the DM changed by hand show up too
  for (const { key, label } of CHARACTER_FIELDS) {
    const show = key.startsWith('passive') ? String : signed
    arrow(label, show(before.character[key]), show(after.character[key]))
  }
  for (const { key, label } of CHARACTER_FLAGS)
    arrow(`${label}:`, before.character[key] ? 'yes' : 'no', after.character[key] ? 'yes' : 'no')
  if (!was || !now) return out

  for (const [a, next] of Object.entries(now.abilities) as [Ability, Sheet['abilities'][Ability]][]) {
    arrow(sheetWord(a), was.abilities[a].score, next.score)
    if (a !== 'constitution') arrow(`${sheetWord(a)} save`, signed(was.abilities[a].save), signed(next.save))
  }
  for (const [s, next] of Object.entries(now.skills) as [SheetSkill, Sheet['skills'][SheetSkill]][]) {
    if (!IN_TAVERN.has(s)) arrow(sheetWord(s), signed(was.skills[s].bonus), signed(next.bonus))
  }
  const named = (sheet: Sheet) => sheet.proficiencies.map(p => p.expertise ? `${p.name} (expertise)` : p.name)
  gainedAndLost(named(was), named(now), out)
  gainedAndLost(was.languages, now.languages, out)
  gainedAndLost(was.immunities.map(i => `${i} immunity`), now.immunities.map(i => `${i} immunity`), out)
  // Not on sheets saved before they were read, so there's nothing to compare
  if (was.resistances && now.resistances) {
    const words = (sheet: Sheet) => sheet.resistances!.map(r => `${r.to} resistance${r.when ? ` (${r.when})` : ''}`)
    gainedAndLost(words(was), words(now), out)
  }
  for (const c of ['pp', 'gp', 'ep', 'sp', 'cp'] as const) arrow(c, was.coins[c], now.coins[c])

  const [had, has] = [countItems(was), countItems(now)]
  for (const name of new Set([...had.keys(), ...has.keys()])) {
    const [from, to] = [had.get(name) ?? 0, has.get(name) ?? 0]
    if (from && to) arrow(name, `×${from}`, `×${to}`)
    else out.push(`${to ? 'gained' : 'lost'} ${name}${(to || from) > 1 ? ` ×${to || from}` : ''}`)
  }
  return out
}

function gainedAndLost(was: string[], now: string[], out: string[]) {
  out.push(...now.filter(x => !was.includes(x)).map(x => `gained ${x}`), ...was.filter(x => !now.includes(x)).map(x => `lost ${x}`))
}

/** The same item can be on a sheet twice, so add them up by name. Empty stacks don't count. */
function countItems(sheet: Sheet) {
  const count = new Map<string, number>()
  for (const i of sheet.items) {
    if (i.quantity > 0) count.set(i.name, (count.get(i.name) ?? 0) + i.quantity)
  }
  return count
}
