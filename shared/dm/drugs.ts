// The drug tracker's rules. Source: content/c/mechanics/drugs.md, with the gaps filled by README
// "Drug tracker". Players roll their own dice; this says what to roll and what each result does.

import { DmError } from './error'

export interface Drug {
  id: string
  name: string
  /** How long a dose lasts, in seconds of game time. */
  duration: number
  addictionDc: number | null
  overdoseDc: number | null
  /** The Constitution save when it wears off. Always costs a level of Exhaustion. */
  comedownDc: number | null
  effects: string[]
  sideEffects: string[]
  /** Feet of speed lost while it's active. */
  slow: number
}

export type CheckKind = 'overdose' | 'addiction' | 'comedown' | 'withdrawal'
/** A save the DM has to call for. */
export interface Check {
  id: string
  person: string
  kind: CheckKind
  drug: string
  save: 'Constitution' | 'Wisdom'
  dc: number
  /** The clock when it came up. */
  at: number
}

export interface Tracked {
  /** Doses since the last long rest, by drug. */
  doses: Record<string, number>
  /** When each active drug wears off, on the tracker's clock. */
  active: Record<string, number>
  addicted: string[]
  /** Normal levels. Levels from being addicted are counted by `exhaustionOf`. */
  exhaustion: number
  /** Drugs whose After Effects level is still there, for another dose to take away. */
  comedown: string[]
  /** When each drug's disadvantage on Charisma checks ends, on the tracker's clock. */
  charisma: Record<string, number>
  /** Making Death Saving Throws because of a drug, or dead from ordinary Exhaustion. */
  down: 'dying' | 'dead' | null
}

export interface TrackerState {
  /** Game time passed, in seconds. */
  clock: number
  people: Record<string, Tracked>
  npcs: { id: string, name: string }[]
  checks: Check[]
  /** A long rest in progress: first the addiction saves, then whatever wears off overnight. */
  rest: 'saves' | 'asleep' | null
  /** Drugs the DM added. They stay on the server, so players can't find them in the site's code. */
  drugs: Drug[]
}

export type DrugAction =
  | { type: 'dose', person: string, drug: string }
  | { type: 'time', seconds: number }
  | { type: 'answer', check: string, passed: boolean }
  | { type: 'rest' }
  | { type: 'exhaustion', person: string, by: number }
  | { type: 'addicted', person: string, drug: string, on: boolean }
  | { type: 'recover', person: string }
  | { type: 'addNpc', name: string }
  | { type: 'removeNpc', person: string }
  | { type: 'saveDrug', drug: DrugInput }
  | { type: 'removeDrug', drug: string }

/** A drug as typed in the form. No id makes a new one. */
export interface DrugInput {
  id?: string
  name: string
  minutes: number | ''
  addictionDc: number | ''
  overdoseDc: number | ''
  /** One per line. */
  effects: string
  sideEffects: string
}

export interface Person { id: string, name: string }

export class DrugError extends DmError {}

export const ROUND = 6
export const MINUTE = 60
export const HOUR = 60 * MINUTE
export const MAX_EXHAUSTION = 6
export const NAME_MAX = 40
export const EFFECTS_MAX = 600
const LONG_REST = 8 * HOUR
const WITHDRAWAL_DC = 15
const MAX_NPCS = 20
const MAX_DRUGS = 20

/** The drugs on the site's Drugs page. */
export const KNOWN_DRUGS: Drug[] = [
  {
    id: 'cocaine',
    name: 'Cocaine',
    duration: 10 * MINUTE,
    addictionDc: 15,
    overdoseDc: null,
    comedownDc: 12,
    effects: ['Advantage on Dexterity (Initiative) and Dexterity checks', 'Advantage on Perception and Investigation', 'Advantage on the first attack roll made each turn'],
    sideEffects: ['Disadvantage on Wisdom saving throws', 'Disadvantage on Insight checks', 'Can\'t benefit from short rests'],
    slow: 0,
  },
  {
    id: 'opioid',
    name: 'Opioid Pain Killer',
    duration: HOUR,
    addictionDc: 15,
    overdoseDc: 5,
    comedownDc: null,
    effects: ['8 Temporary HP, back to 8 with each dose, lost when it wears off', 'Advantage on Constitution saving throws to maintain concentration', 'Advantage on saves against being Frightened'],
    sideEffects: ['Disadvantage on Dexterity checks and saving throws, Perception checks and Initiative rolls', 'Speed is reduced by 10 ft'],
    slow: 10,
  },
]

export const emptyTracker = (): TrackerState => ({ clock: 0, people: {}, npcs: [], checks: [], rest: null, drugs: [] })
const sober = (): Tracked => ({ doses: {}, active: {}, addicted: [], exhaustion: 0, comedown: [], charisma: {}, down: null })

export const drugsIn = (state: TrackerState) => [...KNOWN_DRUGS, ...state.drugs]
export const trackedIn = (state: TrackerState, id: string) => state.people[id] ?? sober()
/** Saves still to make. Someone who has left the party keeps theirs, out of the way, in case they return. */
export const checksFor = (state: TrackerState, people: Person[]) => state.checks.filter(c => people.some(p => p.id === c.person))

/** A long rest with nobody left to roll: the last one who had to has left the campaign. */
export const restStuck = (state: TrackerState, people: Person[]) => !!state.rest && !checksFor(state, [...people, ...state.npcs]).length

/** Drugs they're addicted to and not on right now. Each is a level of Exhaustion. */
export const craving = (t: Tracked) => t.addicted.filter(d => !(d in t.active))
/** Every level of Exhaustion they have, from being addicted too. */
export const exhaustionOf = (t: Tracked) => Math.min(MAX_EXHAUSTION, t.exhaustion + craving(t).length)
/** What Exhaustion and drugs take off d20 Tests and speed. */
export const penalties = (state: TrackerState, t: Tracked) => ({
  d20: 2 * exhaustionOf(t),
  speed: 5 * exhaustionOf(t) + drugsIn(state).reduce((sum, d) => sum + (d.id in t.active ? d.slow : 0), 0),
})

/** "9 min 54 sec", for game time. */
export function gameTime(seconds: number) {
  const parts = [[Math.floor(seconds / HOUR), 'hr'], [Math.floor(seconds % HOUR / MINUTE), 'min'], [seconds % MINUTE, 'sec']] as const
  return parts.filter(([n]) => n).map(([n, unit]) => `${n} ${unit}`).join(' ') || '0 sec'
}

export const CHECK_NAMES: Record<CheckKind, string> = {
  overdose: 'Overdose Check',
  addiction: 'Addiction',
  comedown: 'After Effects',
  withdrawal: 'Withdrawal',
}

/** What passing and failing a save do, for the DM to read out. */
export const CHECK_RESULTS: Record<CheckKind, { pass: string, fail: string }> = {
  overdose: { pass: 'nothing happens', fail: 'Death Saving Throws' },
  addiction: { pass: 'nothing happens', fail: 'addicted' },
  comedown: { pass: '1 level of Exhaustion', fail: '1 level of Exhaustion and disadvantage on Charisma checks for 1 hour' },
  withdrawal: { pass: 'nothing more', fail: '1 more level of Exhaustion' },
}

/** Does one thing to a copy of the tracker. Also says what happened, in words. */
export function act(before: TrackerState, action: DrugAction, party: Person[], newId: () => string): { state: TrackerState, said: string } {
  const state = structuredClone(before)
  const everyone = () => [...party, ...state.npcs]

  function need(id: unknown) {
    const person = everyone().find(p => p.id === id)
    if (!person) throw new DrugError('They aren\'t in this party any more.', 404)
    return { name: person.name, t: state.people[person.id] ??= sober() }
  }
  function needDrug(id: unknown) {
    const drug = drugsIn(state).find(d => d.id === id)
    if (!drug) throw new DrugError('That drug isn\'t on the list any more.', 404)
    return drug
  }
  const awake = () => {
    if (state.rest) throw new DrugError('Finish the long rest first: answer the saves, or undo it.', 409)
  }
  const call = (person: string, kind: CheckKind, drug: string, dc: number, at = state.clock) =>
    state.checks.push({ id: newId(), person, kind, drug, dc, at, save: kind === 'addiction' ? 'Wisdom' : 'Constitution' })

  /** Makes a change, and puts them down if it's what took them to their 6th level of Exhaustion. */
  function change(t: Tracked, down: 'dying' | 'dead', run: () => void) {
    const was = exhaustionOf(t)
    run()
    t.exhaustion = Math.min(MAX_EXHAUSTION, Math.max(0, t.exhaustion))
    if (exhaustionOf(t) === MAX_EXHAUSTION && was < MAX_EXHAUSTION) t.down = down
  }

  /** Makes them addicted or not. Listing a drug twice would count it as two levels. */
  const setAddicted = (t: Tracked, drug: string, on: boolean) =>
    change(t, 'dying', () => { t.addicted = [...t.addicted.filter(d => d !== drug), ...(on ? [drug] : [])] })

  /** Moves the clock, and calls for the saves of everything that wears off on the way. */
  function pass(seconds: number) {
    state.clock += seconds
    for (const { id } of everyone()) {
      const t = state.people[id]
      if (!t) continue
      for (const [drugId, ends] of Object.entries(t.active).sort((a, b) => a[1] - b[1])) {
        if (ends > state.clock) continue
        change(t, 'dying', () => { Reflect.deleteProperty(t.active, drugId) })
        const drug = needDrug(drugId)
        if (drug.comedownDc !== null) call(id, 'comedown', drugId, drug.comedownDc + (t.doses[drugId] ?? 0), ends)
        if (t.addicted.includes(drugId)) call(id, 'withdrawal', drugId, WITHDRAWAL_DC, ends)
      }
    }
  }

  /** Carries a long rest on as far as it can go before someone has to roll. */
  function carryOnResting() {
    if (state.rest === 'saves' && !checksFor(state, everyone()).length) {
      state.rest = 'asleep'
      pass(LONG_REST)
    }
    if (state.rest === 'asleep' && !checksFor(state, everyone()).length) {
      state.rest = null
      for (const { id } of everyone()) {
        const t = state.people[id]
        if (!t) continue
        // Resting doesn't help the dead
        if (t.down !== 'dead') t.exhaustion = Math.max(0, t.exhaustion - 1)
        t.doses = {}
        t.comedown = []
        t.charisma = {}
      }
    }
  }

  function run(): string {
    switch (action.type) {
      case 'dose': {
        awake()
        const { name, t } = need(action.person)
        const drug = needDrug(action.drug)
        const doses = t.doses[drug.id] = (t.doses[drug.id] ?? 0) + 1
        change(t, 'dying', () => {
          t.active[drug.id] = state.clock + drug.duration
          // Another hit takes away what the last one left behind, and any save for it
          if (t.comedown.includes(drug.id)) t.exhaustion--
          t.comedown = t.comedown.filter(d => d !== drug.id)
          Reflect.deleteProperty(t.charisma, drug.id)
        })
        state.checks = state.checks.filter(c => !(c.person === action.person && c.drug === drug.id && (c.kind === 'comedown' || c.kind === 'withdrawal')))
        if (drug.overdoseDc !== null && doses > 1) call(action.person, 'overdose', drug.id, drug.overdoseDc + doses)
        return `${name} took ${drug.name}, dose ${doses} today`
      }
      case 'time': {
        awake()
        if (![ROUND, MINUTE, 10 * MINUTE, HOUR].includes(action.seconds)) throw new DrugError('Pick one of the times.')
        pass(action.seconds)
        return `${action.seconds === ROUND ? '1 round' : gameTime(action.seconds)} passed`
      }
      case 'answer': {
        const check = state.checks.find(c => c.id === action.check)
        if (!check) throw new DrugError('That save is already answered.', 404)
        const { name, t } = need(check.person)
        const passed = action.passed === true
        state.checks = state.checks.filter(c => c !== check)
        if (check.kind === 'overdose' && !passed) t.down = 'dying'
        if (check.kind === 'addiction' && !passed) setAddicted(t, check.drug, true)
        if (check.kind === 'withdrawal' && !passed) change(t, 'dying', () => { t.exhaustion++ })
        if (check.kind === 'comedown') {
          change(t, 'dying', () => { t.exhaustion++ })
          t.comedown.push(check.drug)
          if (!passed) t.charisma[check.drug] = check.at + HOUR
        }
        carryOnResting()
        return `${name} ${passed ? 'passed' : 'failed'} the ${needDrug(check.drug).name} save (${CHECK_NAMES[check.kind]})${before.rest && !state.rest ? '. Long rest finished' : ''}`
      }
      case 'rest': {
        // Whoever owed the last save has left the campaign, so nothing else would carry it on
        if (state.rest && !checksFor(state, everyone()).length) {
          carryOnResting()
          return state.rest ? 'Long rest carried on' : 'Long rest finished'
        }
        awake()
        state.rest = 'saves'
        for (const { id } of everyone()) {
          const t = state.people[id]
          for (const [drugId, doses] of Object.entries(t?.doses ?? {})) {
            const { addictionDc } = needDrug(drugId)
            if (addictionDc !== null && doses > 1 && !t!.addicted.includes(drugId)) call(id, 'addiction', drugId, addictionDc + doses)
          }
        }
        carryOnResting()
        return state.rest ? 'Long rest started' : 'Long rest finished'
      }
      case 'exhaustion': {
        const { name, t } = need(action.person)
        const by = action.by > 0 ? 1 : -1
        change(t, 'dead', () => { t.exhaustion += by })
        // Taken off by hand, so another dose mustn't take off a second one
        if (by < 0) t.comedown.pop()
        if (t.down === 'dead' && exhaustionOf(t) < MAX_EXHAUSTION) t.down = null
        return `${name} ${by > 0 ? 'gained' : 'lost'} a level of Exhaustion`
      }
      case 'addicted': {
        const { name, t } = need(action.person)
        const drug = needDrug(action.drug)
        const on = action.on === true
        setAddicted(t, drug.id, on)
        // Nothing left to save against
        const settled: CheckKind = on ? 'addiction' : 'withdrawal'
        state.checks = state.checks.filter(c => !(c.person === action.person && c.drug === drug.id && c.kind === settled))
        carryOnResting()
        return `${name} is ${on ? 'addicted to' : 'no longer addicted to'} ${drug.name}`
      }
      case 'recover': {
        const { name, t } = need(action.person)
        t.down = null
        return `${name} is back up`
      }
      case 'addNpc': {
        const name = clean(action.name, NAME_MAX)
        if (!name) throw new DrugError('Give the NPC a name.')
        if (state.npcs.length >= MAX_NPCS) throw new DrugError(`That's the most NPCs there's room for (${MAX_NPCS}).`)
        state.npcs.push({ id: `npc-${newId()}`, name })
        return `${name} added`
      }
      case 'removeNpc': {
        const npc = state.npcs.find(n => n.id === action.person)
        if (!npc) throw new DrugError('That NPC is already gone.', 404)
        state.npcs = state.npcs.filter(n => n !== npc)
        state.checks = state.checks.filter(c => c.person !== npc.id)
        Reflect.deleteProperty(state.people, npc.id)
        carryOnResting()
        return `${npc.name} removed`
      }
      case 'saveDrug': {
        const old = action.drug?.id ? state.drugs.find(d => d.id === action.drug.id) : undefined
        if (action.drug?.id && !old) throw new DrugError('That drug isn\'t on your list any more.', 404)
        const drug = cleanDrug(action.drug, old?.id ?? `drug-${newId()}`)
        if (drugsIn(state).some(d => d.id !== drug.id && d.name.toLowerCase() === drug.name.toLowerCase())) throw new DrugError(`${drug.name} is already on the list.`)
        if (old) state.drugs = state.drugs.map(d => d === old ? drug : d)
        else if (state.drugs.length >= MAX_DRUGS) throw new DrugError(`That's the most drugs there's room for (${MAX_DRUGS}).`)
        else state.drugs.push(drug)
        return `${drug.name} saved`
      }
      case 'removeDrug': {
        const drug = state.drugs.find(d => d.id === action.drug)
        if (!drug) throw new DrugError('That drug isn\'t on your list any more.', 404)
        state.drugs = state.drugs.filter(d => d !== drug)
        state.checks = state.checks.filter(c => c.drug !== drug.id)
        for (const t of Object.values(state.people)) {
          for (const byDrug of [t.doses, t.active, t.charisma]) Reflect.deleteProperty(byDrug, drug.id)
          t.comedown = t.comedown.filter(d => d !== drug.id)
          t.addicted = t.addicted.filter(d => d !== drug.id)
        }
        carryOnResting()
        return `${drug.name} removed`
      }
      default:
        throw new DrugError('The tracker doesn\'t know that one.')
    }
  }

  const said = run()
  return { state, said }
}

const clean = (v: unknown, max: number) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, max)
const lines = (v: unknown) => String(v ?? '').slice(0, EFFECTS_MAX).split('\n').map(l => l.trim()).filter(Boolean)

/** A drug from the form, or an error that says what to fix. */
function cleanDrug(input: DrugInput, id: string): Drug {
  const name = clean(input?.name, NAME_MAX)
  if (!name) throw new DrugError('Give the drug a name.')
  const minutes = Number(input.minutes)
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 7 * 24 * 60) throw new DrugError('Say how many minutes a dose lasts, from 1 to 10080 (a week).')
  const dc = (v: unknown, label: string) => {
    if (v === '' || v === null || v === undefined) return null
    const n = Number(v)
    if (!Number.isInteger(n) || n < 1 || n > 40) throw new DrugError(`The ${label} DC is a number from 1 to 40, or empty for none.`)
    return n
  }
  return {
    id,
    name,
    duration: minutes * MINUTE,
    addictionDc: dc(input.addictionDc, 'Addiction'),
    overdoseDc: dc(input.overdoseDc, 'Overdose'),
    comedownDc: null,
    effects: lines(input.effects),
    sideEffects: lines(input.sideEffects),
    slow: 0,
  }
}
