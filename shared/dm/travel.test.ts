import { describe, expect, it } from 'vitest'
import { fakeVersionedStorage } from '../../tests/fakeStorage'
import { cohesionOf, emptyTravel, hopeOf, outcomeOf, rested, routes, startingDc, travel, type Around, type TravelAction, type TravelState } from './travel'
import { createTravel } from './travelStore'

const PARTY = [{ id: 'ava', name: 'Ava', skills: null }, { id: 'ben', name: 'Ben', skills: null }]
const place = (name: string, tier = 1): TravelAction => ({ type: 'savePlace', place: { name, tier, kind: 'location', visited: [] } })
const shift = (passed: boolean): TravelAction => ({ type: 'shift', lead: 'ava', skill: 'survival', passed })
const check = (id: 'scout' | 'pace' | 'forage', passed: boolean): TravelAction => ({ type: 'check', check: id, passed })
const trace = (roll: number): TravelAction => ({ type: 'check', check: 'trace', roll })
const finish = (name = '', tier: number | null = null): TravelAction => ({ type: 'finish', date: '2026-01-01', place: name, tier, change: '' })
const camp = (step: Extract<TravelAction, { type: 'camp' }>['step']): TravelAction => ({ type: 'camp', step })
const [win, lose] = [shift(true), shift(false)]
const end: TravelAction = { type: 'endWalk' }

/** Places are p1 (Home, Tier 1), p2 (Away, Tier 1) and p3 (Deep, Tier 2). */
function start() {
  let ids = 0
  const around: Around = { party: PARTY, sent: {}, newId: () => `p${++ids}` }
  return { around, play: (state: TravelState, ...actions: TravelAction[]) => actions.reduce((s, a) => travel(s, a, around).state, state) }
}
const { play } = start()
const planned = play(emptyTravel(), place('Home'), place('Away'), place('Deep', 2), { type: 'plan', plan: { from: 'p1', to: 'p2' } })
const out = play(planned, { type: 'setOut' })
const walk = (...actions: TravelAction[]) => play(out, ...actions).walk!

describe('Cohesion', () => {
  it.each([
    [{}, 0], [{ anchor: true, firsthand: true, records: true, vision: 'shared' }, 9], [{ vision: 'conflict' }, -2], [{ blind: true }, 0],
  ] as const)('%o adds %i', (more, sum) => expect(cohesionOf(planned, { ...planned.plan, ...more }, PARTY)).toBe(sum))

  it('counts a traveler who has been there, but not one who stays behind', () => {
    const been = { ...planned, places: planned.places.map(p => ({ ...p, visited: ['ben'] })) }
    expect([[], ['ben']].map(away => cohesionOf(been, { ...been.plan, away }, PARTY))).toEqual([2, 0])
  })
})

describe('a walk', () => {
  it.each([
    ['three successes', [win, win, win], 1, 'true'],
    ['a failed Shift', [lose, win, win, win], 2, 'shifted'],
    ['ending it early', [win, lose, end], 2, 'drift'],
  ] as const)('%s', (_, actions, exhaustion, outcome) => {
    const w = walk(...actions)
    expect([w.exhaustion, outcomeOf(w)]).toEqual([exhaustion, outcome])
  })
  it('stops at the third success', () => expect(() => walk(win, win, win, win)).toThrow('over'))
  it('can\'t finish before the third success', () => expect(() => walk(win, win, finish())).toThrow('isn\'t over'))
})

describe('Road Checks', () => {
  it('Scout Ahead lowers the DC by 2, only on a pass', () => expect([true, false].map(p => walk(check('scout', p)).dc)).toEqual([13, 15]))
  it('Manage Pace and Forage each take off a level, never below 0', () =>
    expect([walk(check('pace', true)), walk(check('pace', true), win, check('forage', true)), walk(check('forage', false))].map(w => w.exhaustion)).toEqual([0, 0, 1]))
  it('allows one a Shift', () => expect(() => walk(check('forage', true), check('pace', true))).toThrow('this Shift'))
  it.each(['scout', 'pace'] as const)('%s is once a walk, even failed', id => expect(() => walk(check(id, false), win, check(id, true))).toThrow('once a walk'))
  it('Leave no Trace keeps the latest roll, even if it\'s worse', () => expect(walk(trace(20), win, trace(8)).checks.at(-1)!.roll).toBe(8))
})

describe('making camp', () => {
  it.each([
    ['a safe place', [camp('found')], 1, true],
    ['looking again', [camp('nothing'), camp('again'), camp('found')], 2, true],
    ['a watch that holds', [camp('nothing'), camp('rest'), camp('quiet')], 1, true],
    ['nightmares', [camp('nothing'), camp('rest'), camp('disturbed'), camp('nightmare')], 2, false],
    ['not resting', [camp('nothing'), camp('dontRest')], 1, false],
  ] as const)('%s', (_, steps, exhaustion, sleep) => {
    const w = walk(end, ...steps)
    expect([w.camp, w.exhaustion, rested(w)]).toEqual(['over', exhaustion, sleep])
  })
  it('turns down a step out of order', () => expect(() => walk(end, camp('quiet'))).toThrow('moved on'))
})

describe('the end of a trip', () => {
  it('remembers who has been there, and starts the next trip from there', () => {
    const done = play(out, win, win, win, finish())
    expect([done.places[1]!.visited, done.plan.from, done.round, done.trips[0]!.end]).toEqual([['ava', 'ben'], 'p2', 2, 'p2'])
  })
  it('a trip to another Tier ends at a Threshold, and carries on with the same destination, stability and hopes', () => {
    const { play } = start()
    const base = play(emptyTravel(), place('Home'), place('Deep', 2), { type: 'plan', plan: { from: 'p1', to: 'p2', stability: 'wild' } }, { type: 'hope', person: 'ava', text: 'Light', seen: null })
    expect(base.plan.threshold).toBe(true)
    const crossed = play(base, { type: 'setOut' }, win, win, win, finish('Arch'))
    expect(crossed.places.at(-1)).toMatchObject({ name: 'Arch', kind: 'threshold' })
    expect(crossed.plan).toMatchObject({ from: crossed.places.at(-1)!.id, to: 'p2', stability: 'wild', threshold: false })
    expect([crossed.round, crossed.hopes.ava!.text]).toEqual([1, 'Light'])
  })
  it('an anchored route is DC 5 both ways, and drifting isn\'t a route', () => {
    const { play } = start()
    const go: TravelAction[] = [{ type: 'setOut' }, win, win, win, finish()]
    const there = play(emptyTravel(), place('Home'), place('Away'), { type: 'plan', plan: { from: 'p1', to: 'p2' } }, ...go)
    const drifted = play(there, { type: 'plan', plan: { to: 'p1' } }, { type: 'setOut' }, end, camp('found'), finish('Nowhere'))
    expect(routes(drifted)).toHaveLength(1)
    const anchored = play(there, { type: 'anchor', route: routes(there)[0]!.key, on: true }, { type: 'plan', plan: { to: 'p1' } })
    expect([startingDc(anchored, anchored.plan), startingDc(anchored, { ...anchored.plan, method: 'Ship' })]).toEqual([5, 15])
  })
})

describe('the players\' links', () => {
  async function table() {
    let ids = 0
    const t = createTravel({ storage: fakeVersionedStorage(), party: async () => PARTY, newId: () => `id${++ids}`, now: () => `t${++ids}` })
    const act = async (action: TravelAction | { type: 'undo' }) => t.change('c01', { rev: (await t.view('c01')).rev, action })
    await act(place('Home'))
    const v = await act(place('Away'))
    await act({ type: 'plan', plan: { from: v.state.places[0]!.id, to: v.state.places[1]!.id } })
    return { t, act, token: (await t.view('c01')).tokens.ava! }
  }

  it('fill in the hope, lock it on setting out, clear it after the trip and keep it in the past', async () => {
    const { t, act, token } = await table()
    await t.sendHope(token, { hope: 'A way home' })
    expect((await act({ type: 'setOut' })).state.walk!.hopes.ava).toBe('A way home')
    await expect(t.sendHope(token, { hope: 'Too late' })).rejects.toThrow('set out')
    for (const a of [win, win, win, finish()]) await act(a)
    expect(await t.playerView(token)).toMatchObject({ stage: 'planning', hope: '', past: [{ hope: 'A way home', destination: null }] })
    // Undo brings back the walk, and its hope
    expect((await act({ type: 'undo' })).state.trips).toEqual([])
    expect((await t.playerView(token)).hope).toBe('A way home')
  })

  it('never carry the DC, the Cohesion, a hidden destination or anyone else\'s hope', async () => {
    const { t, act, token } = await table()
    const other = (await t.view('c01')).tokens.ben!
    await t.sendHope(other, { hope: 'Ben\'s secret' })
    await act({ type: 'plan', plan: { records: true } })
    await act({ type: 'setOut' })
    const seen = JSON.stringify(await t.playerView(token))
    for (const secret of ['secret', 'Away', '"dc"', 'ohesion']) expect(seen).not.toContain(secret)
  })

  it('stop working when the DM makes a new one', async () => {
    const { t, token } = await table()
    const fresh = (await t.newLink('c01', 'ava')).tokens.ava!
    await expect(t.playerView(token)).rejects.toThrow('valid')
    expect((await t.playerView(fresh)).name).toBe('Ava')
  })

  it('a hope the DM typed stays until they take the player\'s newer one', async () => {
    const { t, act, token } = await table()
    await act({ type: 'hope', person: 'ava', text: 'From a text', seen: null })
    await t.sendHope(token, { hope: 'Newer' })
    const { state, sent } = await t.view('c01')
    expect(hopeOf(state, sent, 'ava')).toMatchObject({ text: 'From a text', clash: { text: 'Newer' } })
    expect((await act({ type: 'useSent', person: 'ava' })).state.hopes).toEqual({})
  })
})
