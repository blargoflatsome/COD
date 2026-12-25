// Writes shared/dm/spells.json, the spells the Spell Scroll generator picks from: every spell in the
// D&D 5.5 System Reference Document 5.2 (CC BY 4.0), read from Open5e. Run it again only if the SRD
// changes: node scripts/srd-spells.mjs
import { writeFile } from 'node:fs/promises'
import { micromark } from 'micromark'
import { gfmTable, gfmTableHtml } from 'micromark-extension-gfm-table'

const CASTING_TIMES = { 'action': 'Action', 'bonus-action': 'Bonus Action', 'reaction': 'Reaction', '1minute': '1 minute', '10minutes': '10 minutes', '1hour': '1 hour' }
const DURATIONS = { instantaneous: 'Instantaneous', special: 'Special' }

/** Some of Open5e's tables lost their line breaks: `Table: Name | a | b | |---|---| | 1 | 2 | text`. */
function mendTables(text) {
  if (!text.includes('Table: ')) return text
  const mended = text
    .replace(/\s*Table: ([^|]+?) \|/g, '\n\n**$1**\n\n|')
    .replace(/\|[ ]+(?=\|)/g, '|\n')
  const end = mended.lastIndexOf('|') + 1
  return `${mended.slice(0, end)}\n\n${mended.slice(end).trim()}`
}

// micromark escapes any HTML in the text, so what comes out is safe to show as is
const html = text => micromark(mendTables(text), { extensions: [gfmTable()], htmlExtensions: [gfmTableHtml()] })

function castingTime(s) {
  const time = CASTING_TIMES[s.casting_time]
  if (!time) throw new Error(`${s.name}: unknown casting time ${s.casting_time}`)
  return `${time}${s.reaction_condition ? `, ${s.reaction_condition}` : ''}${s.ritual ? ' or Ritual' : ''}`
}

function duration(s) {
  const time = DURATIONS[s.duration] ?? s.duration
  if (s.concentration) return `Concentration, up to ${time}`
  return time[0].toUpperCase() + time.slice(1)
}

const spells = []
for (let url = 'https://api.open5e.com/v2/spells/?document__key=srd-2024&limit=100'; url;) {
  const page = await (await fetch(url)).json()
  spells.push(...page.results)
  url = page.next
}

const out = spells.map(s => ({
  name: s.name,
  level: s.level,
  school: s.school.name,
  classes: s.classes.map(c => c.name),
  castingTime: castingTime(s),
  range: s.range_text,
  // No Material: a scroll doesn't need it
  components: [s.verbal && 'V', s.somatic && 'S'].filter(Boolean).join(', '),
  duration: duration(s),
  // A scroll casts at the spell's own level, so only a cantrip's growth with the reader's level matters
  html: html(s.level === 0 && s.higher_level ? `${s.desc}\n\n**Cantrip Upgrade.** ${s.higher_level}` : s.desc),
}))
await writeFile('shared/dm/spells.json', `[\n${out.map(s => `  ${JSON.stringify(s)}`).join(',\n')}\n]\n`)
console.log(`${out.length} spells`)
