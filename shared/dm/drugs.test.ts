import { describe, expect, it } from 'vitest'
import { fakeVersionedStorage } from '../../tests/fakeStorage'
import { act, emptyTracker, exhaustionOf, HOUR, MINUTE, penalties, trackedIn, type DrugAction, type TrackerState } from './drugs'
import { createDrugTracker } from './drugStore'

const PARTY = [{ id: 'bob', name: 'Bob' }, { id: 'beef', name: 'Beef' }]
const dose = (drug: string): DrugAction => ({ type: 'dose', person: 'bob', drug })
const time = (seconds: number): DrugAction => ({ type: 'time', seconds })
const addicted = (drug: string, on = true): DrugAction => ({ type: 'addicted', person: 'bob', drug, on })
const tired: DrugAction = { type: 'exhaustion', person: 'bob', by: 1 }
const lessTired: DrugAction = { type: 'exhaustion', person: 'bob', by: -1 }
const rest: DrugAction = { type: 'rest' }

/** Plays steps in order. 'pass' and 'fail' answer the oldest save. */
function play(...steps: (DrugAction | 'pass' | 'fail')[]) {
  let state: TrackerState = emptyTracker()
  let ids = 0
  for (const s of steps) {
    const action: DrugAction = typeof s === 'string' ? { type: 'answer', check: state.checks[0]!.id, passed: s === 'pass' } : s
    state = act(state, action, PARTY, () => `id${++ids}`).state
  }
  const bob = trackedIn(state, 'bob')
  return { state, bob, level: exhaustionOf(bob), calls: state.checks.map(c => `${c.kind} ${c.save} ${c.dc}`) }
}

describe('saves to call for', () => {
  it.each<[string, DrugAction[], string[]]>([
    ['no Overdose Check on the first dose', [dose('opioid')], []],
    ['Overdose Check from the second dose: drug DC + doses today', [dose('opioid'), dose('opioid')], ['overdose Constitution 7']],
    ['cocaine has no Overdose Check', [dose('cocaine'), dose('cocaine')], []],
    ['nothing while it\'s still active', [dose('cocaine'), time(MINUTE)], []],
    ['cocaine wears off: DC 12 + doses today', [dose('cocaine'), dose('cocaine'), time(10 * MINUTE)], ['comedown Constitution 14']],
    ['another dose starts the clock again', [dose('cocaine'), time(MINUTE), dose('cocaine'), ...Array(9).fill(time(MINUTE))], []],
    ['a drug they\'re addicted to wears off: DC 15', [addicted('opioid'), dose('opioid'), time(HOUR)], ['withdrawal Constitution 15']],
    ['another dose avoids both of those', [addicted('cocaine'), dose('cocaine'), time(HOUR), dose('cocaine')], []],
    ['a long rest after one dose has no addiction save', [dose('opioid'), rest], []],
    ['a long rest after more than one: drug DC + doses today', [dose('cocaine'), dose('cocaine'), dose('cocaine'), rest], ['addiction Wisdom 18']],
    ['ticking an addiction by hand settles its save, and the rest carries on', [dose('cocaine'), dose('cocaine'), rest, addicted('cocaine')], ['comedown Constitution 14', 'withdrawal Constitution 15']],
    ['no addiction save if they already are', [addicted('opioid'), dose('opioid'), time(HOUR), dose('opioid'), rest], ['overdose Constitution 7']],
  ])('%s', (_, steps, calls) => expect(play(...steps).calls).toEqual(calls))
})

describe('Exhaustion', () => {
  it.each<[string, (DrugAction | 'pass' | 'fail')[], number]>([
    ['each addiction is a level', [addicted('cocaine'), addicted('opioid')], 2],
    ['only its own drug takes that level away', [addicted('cocaine'), addicted('opioid'), dose('opioid')], 1],
    ['it returns when the drug wears off', [addicted('opioid'), dose('opioid'), time(HOUR), 'pass'], 1],
    ['a failed withdrawal save is one more', [addicted('opioid'), dose('opioid'), time(HOUR), 'fail'], 2],
    ['After Effects are a level even on a pass', [dose('cocaine'), time(HOUR), 'pass'], 1],
    ['more cocaine takes the After Effects level away', [tired, dose('cocaine'), time(HOUR), 'fail', dose('cocaine')], 1],
    ['but no other level, if the DM already took that one off', [dose('cocaine'), time(HOUR), 'fail', lessTired, tired, dose('cocaine')], 1],
    ['more cocaine leaves the withdrawal level', [addicted('cocaine'), dose('cocaine'), time(HOUR), 'fail', 'fail', dose('cocaine')], 1],
    ['a long rest takes off one normal level, not the addiction\'s', [addicted('opioid'), tired, tired, rest], 2],
    ['a long rest does nothing for the dead', [...Array<DrugAction>(6).fill(tired), rest], 6],
    ['a drug wearing off overnight costs its level before the rest takes one off', [dose('cocaine'), rest, 'pass'], 0],
  ])('%s', (_, steps, level) => expect(play(...steps).level).toBe(level))

  it('taking the After Effects level off by hand leaves the Charisma disadvantage', () => {
    expect(play(dose('cocaine'), time(10 * MINUTE), 'fail', lessTired).bob.charisma).toEqual({ cocaine: 10 * MINUTE + HOUR })
  })

  it('takes 2 per level off d20 Tests and 5 ft off speed, and pain killers take 10 ft more', () => {
    const { state, bob } = play(tired, tired, dose('opioid'))
    expect(penalties(state, bob)).toEqual({ d20: 4, speed: 20 })
  })
})

describe('going down', () => {
  const five = Array<DrugAction>(5).fill(tired)
  it.each<[string, (DrugAction | 'pass' | 'fail')[], string | null]>([
    ['a failed Overdose Check', [dose('opioid'), dose('opioid'), 'fail'], 'dying'],
    ['a passed one', [dose('opioid'), dose('opioid'), 'pass'], null],
    ['a drug causes the 6th level', [...five, dose('cocaine'), time(HOUR), 'pass'], 'dying'],
    ['the addiction level coming back is the 6th', [addicted('opioid'), dose('opioid'), ...five, time(HOUR)], 'dying'],
    ['ordinary Exhaustion is the 6th', [...five, tired], 'dead'],
  ])('%s', (_, steps, down) => expect(play(...steps).bob.down).toBe(down))
})

describe('long rest', () => {
  it('waits for the addiction saves, then for what wears off overnight, then clears the doses', () => {
    const steps = [dose('cocaine'), dose('cocaine'), rest] as const
    expect(play(...steps).calls).toEqual(['addiction Wisdom 17'])
    // Newly addicted, so the last hit wearing off overnight brings withdrawal too
    const asleep = play(...steps, 'fail')
    expect(asleep.calls).toEqual(['comedown Constitution 14', 'withdrawal Constitution 15'])
    expect(() => act(asleep.state, dose('cocaine'), PARTY, () => 'x')).toThrow('long rest')
    const { state, bob, level } = play(...steps, 'fail', 'pass', 'pass')
    expect([state.rest, bob.doses, bob.active, level]).toEqual([null, {}, {}, 1])
  })

  it('can be finished once whoever had the last save has left the campaign', () => {
    const { state } = play(dose('cocaine'), dose('cocaine'), rest)
    expect(act(state, rest, PARTY.slice(1), () => 'x').state.rest).toBeNull()
    expect(() => act(state, rest, PARTY, () => 'x')).toThrow('long rest')
  })
})

describe('saving', () => {
  const tracker = () => createDrugTracker({ storage: fakeVersionedStorage(), party: async () => PARTY, newId: () => 'id' })

  it('undo puts everything back as it was', async () => {
    const t = tracker()
    const one = await t.change('c01', { rev: 0, action: dose('cocaine') })
    await t.change('c01', { rev: 1, action: time(HOUR) })
    const undone = await t.change('c01', { rev: 2, action: { type: 'undo' } })
    expect([undone.state, undone.last]).toEqual([one.state, one.last])
  })

  it('keeps one of two changes made at the same moment, and turns down the other', async () => {
    const t = tracker()
    const both = await Promise.allSettled([dose('cocaine'), tired].map(action => t.change('c01', { rev: 0, action })))
    expect(both.map(r => r.status).sort()).toEqual(['fulfilled', 'rejected'])
  })

  it('turns down a change from a device that\'s behind, and keeps campaigns apart', async () => {
    const t = tracker()
    await t.change('c01', { rev: 0, action: dose('cocaine') })
    await expect(t.change('c01', { rev: 0, action: dose('cocaine') })).rejects.toThrow('another device')
    expect((await t.view('c02')).state).toEqual(emptyTracker())
  })
})

describe('the DM\'s own drugs', () => {
  const drug = { name: 'Test', minutes: 30, addictionDc: 10, overdoseDc: '', effects: 'One\n\nTwo', sideEffects: '' } as const
  it('work like the others, and removing one clears it off everyone', () => {
    const { state, calls } = play({ type: 'saveDrug', drug }, dose('drug-id1'), dose('drug-id1'), addicted('drug-id1'), time(HOUR))
    expect(state.drugs[0]!.effects).toEqual(['One', 'Two'])
    expect(calls).toEqual(['withdrawal Constitution 15'])
    const gone = act(state, { type: 'removeDrug', drug: 'drug-id1' }, PARTY, () => 'x').state
    expect([gone.checks, exhaustionOf(trackedIn(gone, 'bob'))]).toEqual([[], 0])
  })
  it.each([{ name: ' ' }, { minutes: 0 }, { overdoseDc: 99 }, { name: 'cocaine' }])('turns down %o', bad =>
    expect(() => play({ type: 'saveDrug', drug: { ...drug, ...bad } as never })).toThrow())
})
