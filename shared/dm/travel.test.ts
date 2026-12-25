import { describe, expect, it } from 'vitest'
import { fakeVersionedStorage } from '../../tests/fakeStorage'
import { arrived, atThreshold, cohesionOf, emptyTravel, hopeOf, legSuccesses, outcomeOf, rested, routes, startingDc, travel, type Around, type TravelAction, type TravelState } from './travel'
import { createTravel } from './travelStore'

const PARTY = [{ id: 'ava', name: 'Ava', skills: null }, { id: 'ben', name: 'Ben', skills: null }]
const place = (name: string, tier = 1): TravelAction => ({ type: 'savePlace', place: { name, tier, kind: 'location', visited: [] } })
const shift = (passed: boolean): TravelAction => ({ type: 'shift', lead: 'ava', skill: 'survival', passed })
const check = (id: 'scout' | 'pace' | 'forage', passed: boolean): TravelAction => ({ type: 'check', check: id, passed })
const trace = (roll: number): TravelAction => ({ type: 'check', check: 'trace', roll })
const finish = (name = '', tier: number | null = null): TravelAction => ({ type: 'finish', date: '2026-01-01', place: name, tier, change: '' })
const camp = (step: Extract<TravelAction, { type: 'camp' }>['step']): TravelAction => ({ type: 'camp', step })
const cross = (name: string, tier: number | null = null): TravelAction => ({ type: 'cross', place: name, tier })
const [win, lose] = [shift(true), shift(false)]
const end: TravelAction = { type: 'endWalk' }

/** Places are p1 (Home, Tier 1), p2 (Away, Tier 1) and p3 (Deep, Tier 2). */
function start() {
  let ids = 0
  const around: Around = { party: PARTY, sent: {}, usedElsewhere: new Set(), newId: () => `p${++ids}` }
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
  it('allows several a Shift, but not the same one twice', () => {
    expect(walk(check('scout', true), check('pace', true), check('forage', false), trace(12)).checks).toHaveLength(4)
    expect(() => walk(check('forage', true), check('forage', true))).toThrow('once a Shift')
    expect(walk(check('forage', false), win, check('forage', true)).checks).toHaveLength(2)
  })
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

describe('calling off a walk', () => {
  it('goes back to the plan, saves no trip and costs nothing', () => {
    const off = play(out, lose, check('pace', true), { type: 'cancel' })
    expect([off.walk, off.trips, off.round, off.plan]).toEqual([null, [], 1, planned.plan])
  })
  it('needs a walk', () => expect(() => play(planned, { type: 'cancel' })).toThrow('Nobody is walking'))
})

describe('the end of a trip', () => {
  it('remembers who has been there, and starts the next trip from there', () => {
    const done = play(out, win, win, win, finish())
    expect([done.places[1]!.visited, done.plan.from, done.round, done.trips[0]!.end]).toEqual([['ava', 'ben'], 'p2', 2, 'p2'])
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

describe('a Threshold on the way', () => {
  const deep = play(planned, { type: 'plan', plan: { to: 'p3', records: true } }, { type: 'setOut' })
  const there = play(deep, check('scout', true), win, lose, win, win)

  it('is reached with 3 successes, and has to be named before they walk on', () => {
    expect([deep.walk!.plan.threshold, atThreshold(there.walk!), arrived(there.walk!)]).toEqual([true, true, false])
    for (const a of [win, end, finish()]) expect(() => play(there, a)).toThrow()
    expect(() => play(there, cross(' '))).toThrow('name')
    expect(() => play(there, cross('deep'))).toThrow('its own name')
    expect(() => play(deep, cross('Arch'))).toThrow('aren\'t at')
  })

  it('goes in Places, and everything else carries across', () => {
    const { walk, places, trips } = play(there, cross('Arch', 1))
    expect(places.at(-1)).toMatchObject({ name: 'Arch', tier: 1, kind: 'threshold', visited: ['ava', 'ben'] })
    expect(walk).toMatchObject({ dc: 13, cohesion: 2, exhaustion: 2, crossed: places.at(-1)!.id })
    expect([legSuccesses(walk!), trips]).toEqual([0, []])
    expect(() => play(there, cross('Arch'), check('scout', true))).toThrow('once a walk')
  })

  it('takes 3 more successes, then one entry in the log, and a failure on either leg shifts the arrival', () => {
    const over = play(there, cross('Arch'), win, win)
    expect(() => play(over, finish())).toThrow('isn\'t over')
    const done = play(over, win, finish())
    expect(done.trips).toMatchObject([{ outcome: 'shifted', end: 'p3', exhaustion: 2 }])
    expect([done.plan.from, done.round]).toEqual(['p3', 2])
    expect(() => play(done, { type: 'removePlace', place: done.trips[0]!.crossed! })).toThrow('part of a trip')
    const clean = play(deep, win, win, win, cross('Arch'), win, win)
    expect([play(clean, win), play(clean, lose, win), play(clean, end)].map(s => outcomeOf(s.walk!))).toEqual(['true', 'shifted', 'drift'])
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

  it('count each leg from 0, and only mention the Threshold once they reach it', async () => {
    const { t, act, token } = await table()
    await act({ type: 'plan', plan: { threshold: true } })
    await act({ type: 'setOut' })
    const seen = async (...actions: TravelAction[]) => {
      for (const a of actions) await act(a)
      const { stage, walk } = await t.playerView(token)
      return [stage, walk!.successes, walk!.crossed]
    }
    expect(await seen(win, win)).toEqual(['walking', 2, false])
    expect(await seen(win)).toEqual(['threshold', 3, false])
    expect(await seen(cross('Arch'), win)).toEqual(['walking', 1, true])
    expect(await seen(win, win)).toEqual(['arrived', 3, true])
  })

  it('stop working when the DM makes a new one', async () => {
    const { t, token } = await table()
    const fresh = (await t.newLink('c01', 'ava')).tokens.ava!
    await expect(t.playerView(token)).rejects.toThrow('valid')
    expect((await t.playerView(fresh)).name).toBe('Ava')
  })

  it('a removed trip leaves the log and the player\'s past, and Undo puts it back where it was', async () => {
    const { t, act, token } = await table()
    await t.sendHope(token, { hope: 'First' })
    for (const a of [{ type: 'setOut' }, win, win, win, finish()] as TravelAction[]) await act(a)
    await act({ type: 'plan', plan: { to: (await t.view('c01')).state.places[0]!.id } })
    for (const a of [{ type: 'setOut' }, win, win, win, finish()] as TravelAction[]) await act(a)
    const [first, second] = (await t.view('c01')).state.trips.map(x => x.id)
    expect((await act({ type: 'removeTrip', trip: first! })).state.trips.map(x => x.id)).toEqual([second])
    expect((await t.playerView(token)).past).toEqual([])
    await expect(act({ type: 'removeTrip', trip: first! })).rejects.toThrow('already removed')
    expect((await act({ type: 'undo' })).state.trips.map(x => x.id)).toEqual([first, second])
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

describe('the places every campaign shares', () => {
  const CAMPAIGNS: Record<string, typeof PARTY> = { c01: [PARTY[0]!], c02: [PARTY[1]!] }
  async function tables() {
    let ids = 0
    const storage = fakeVersionedStorage()
    const t = createTravel({ storage, party: async c => CAMPAIGNS[c]!, newId: () => `id${++ids}`, now: () => '' })
    const act = async (campaign: string, action: TravelAction | { type: 'undo' }) => (await t.change(campaign, { rev: (await t.view(campaign)).rev, action })).state
    const named = async (campaign: string, name: string) => (await t.view(campaign)).state.places.find(p => p.name === name)
    const visit = async (campaign: string, name: string, who: string[], tier = 1) => act(campaign, { type: 'savePlace', place: { id: (await named(campaign, name))!.id, name, tier, kind: 'location', visited: who } })
    return { storage, t, act, named, visit }
  }

  it('are typed once, and each campaign only changes its own visitors', async () => {
    const { act, named, visit } = await tables()
    await act('c01', place('Home'))
    await visit('c02', 'Home', ['ben'])
    await visit('c01', 'Home', ['ava'])
    expect((await named('c02', 'Home'))!.visited).toEqual(['ben', 'ava'])
  })

  it('Undo leaves what the other campaign did', async () => {
    const { act, named, visit } = await tables()
    await act('c01', place('Home'))
    await visit('c01', 'Home', ['ava'])
    await visit('c02', 'Home', ['ben'], 3)
    await act('c02', place('Away'))
    await act('c01', { type: 'undo' })
    expect(await named('c01', 'Home')).toMatchObject({ tier: 3, visited: ['ben'] })
    await act('c01', { type: 'undo' })
    expect([await named('c02', 'Home'), await named('c02', 'Away')]).toEqual([expect.anything(), expect.anything()])
  })

  it('can\'t be removed or undone while another campaign\'s trip needs them, and Undo brings back a removed one', async () => {
    const { act, named } = await tables()
    await act('c01', place('Home'))
    const { id } = (await named('c01', 'Home'))!
    await act('c02', { type: 'plan', plan: { to: id } })
    await expect(act('c01', { type: 'removePlace', place: id })).rejects.toThrow('another campaign')
    await act('c01', { type: 'undo' })
    expect(await named('c02', 'Home')).toBeDefined()
    await act('c02', { type: 'plan', plan: { to: '' } })
    await act('c01', { type: 'removePlace', place: id })
    expect(await named('c02', 'Home')).toBeUndefined()
    await act('c01', { type: 'undo' })
    expect((await named('c02', 'Home'))!.id).toBe(id)
  })

  it('take in each campaign\'s own places from before, and its trips still find them', async () => {
    const { storage, t } = await tables()
    const old = (ids: string[], who: string) => {
      let n = 0
      const around: Around = { party: PARTY, sent: {}, usedElsewhere: new Set(), newId: () => ids[n++] ?? `${who}${n}` }
      const go: TravelAction[] = [place('Home'), place('Away'), { type: 'plan', plan: { from: ids[0], to: ids[1], away: PARTY.map(p => p.id).filter(p => p !== who) } }, { type: 'setOut' }, ...[1, 2, 3].map(() => ({ ...win, lead: who }) as TravelAction), finish()]
      const done = go.reduce((s, a) => travel(s, a, around).state, emptyTravel())
      return { rev: 5, state: travel(done, { type: 'anchor', route: routes(done)[0]!.key, on: true }, around).state, history: [] }
    }
    await storage.write('travel:c01', old(['a1', 'a2'], 'ava'))
    await storage.write('travel:c02', old(['z2', 'z1'], 'ben'))
    await t.view('c01')
    const { rev, state } = await t.view('c02')
    expect(state.places.map(p => [p.id, p.visited])).toEqual([['a1', []], ['a2', ['ava', 'ben']]])
    expect([rev, state.plan.from, state.trips[0]!.end, state.trips[0]!.plan.from]).toEqual([6, 'a2', 'a2', 'a1'])
    expect(routes(state)).toMatchObject([{ anchored: true }])
    expect((await t.view('c02')).rev).toBe(6)
  })
})
