import { describe, expect, it } from 'vitest'
import { dartPoints, wedgeFrom, wedgesApart } from './darts'
import { groupingPlayerView, groupingScreenView, x01PlayerView, x01ScreenView } from './dartsViews'
import { cryptoDice, type Dice } from './dice'
import { applyGame, joinGame, startGame, type GameState } from './games'
import { groupingNudges, groupSize, type GroupingState } from './grouping'
import type { Actor } from './table'
import { x01Nudges, type X01State } from './x01'

// Fixed dice: returns the given rolls in order, whatever the die
function dice(...rolls: number[]): Dice {
  return () => {
    const r = rolls.shift()
    if (r === undefined) throw new Error('Ran out of fixed rolls')
    return r
  }
}

const tami = { name: 'Tami', dex: 4, sleight: 5, performance: 3, passivePerception: 12, passiveInsight: 13, prof: 2 }
const bram = { name: 'Bram', dex: 0, passivePerception: 15, passiveInsight: 11, prof: 0 }
const DM: Actor = { role: 'dm' }
const P1: Actor = { role: 'player', seat: 's1' }
const P2: Actor = { role: 'player', seat: 's2' }

function play<S extends GameState>(s: S, actor: Actor, action: object, ...rolls: number[]) {
  const r = applyGame(s, actor, action, dice(...rolls))
  if (r.error !== undefined) throw new Error(r.error)
  return r.state as S
}
const refused = (s: GameState, actor: Actor, action: object) => applyGame(s, actor, action, dice()).error
const seat = <S extends X01State | GroupingState>(s: S, id: string) => s.seats.find(x => x.id === id)! as S['seats'][number]

/** Tami (s1) and Bram (s2) have joined, 10 gold each. */
function lobby<S extends GameState>(game: S['game'], npcs: object[] = []) {
  let s = startGame({ game, stake: 10, characters: [tami, bram], npcs })!
  s = joinGame(s, { seat: 's1', character: tami }, 't1').state!
  return joinGame(s, { seat: 's2', character: bram }, 't2').state! as S
}

describe('the board', () => {
  it.each([[20, 1, 40], [20, 2, 20], [20, 3, 60], [20, 4, 20], [20, 5, 25], [20, 6, 50]])('d20 %i and d6 %i score %i', (number, ring, points) => {
    expect(dartPoints({ number, ring })).toBe(points)
  })

  it('counts wedges the short way round', () => {
    expect([wedgesApart(20, 1), wedgesApart(20, 5), wedgesApart(20, 3), wedgesApart(5, 1)]).toEqual([1, 1, 10, 2])
    expect([wedgeFrom(20, -1), wedgeFrom(5, 1)]).toEqual([5, 20])
  })

  it.each([[[20, 20, 20], 0], [[5, 20, 1], 2], [[1, 1, 5], 2], [[20, 6, 3], 10], [[20, 15, 7], 12]])('%j is a group of %i', (numbers, size) => {
    expect(groupSize(numbers)).toBe(size)
  })

  it.each([[0, 3, 4], [1, 3, 5], [5, 5, 9], [-1, 2, 3], [-5, 0, 0]])('Dex %i starts with %i nudges in 301 and %i in Closest Grouping', (dex, x01, grouping) => {
    expect([x01Nudges(dex), groupingNudges(dex)]).toEqual([x01, grouping])
  })
})

describe('301', () => {
  // The 2 keeps the throwing order as it was
  const game = () => play(lobby<X01State>('x01'), DM, { type: 'start-round' }, 2)
  const dart = (s: X01State, actor: Actor, number: number, ring: number) =>
    play(play(s, actor, { type: 'throw' }, number, ring), actor, { type: 'keep', number, ring })
  const left = (s: X01State, id: string, n: number) => play(s, DM, { type: 'edit-seat', seat: id, left: n })

  it('counts down over three darts, then passes the turn', () => {
    let s = game()
    expect(refused(s, P2, { type: 'throw' })).toBeTruthy()
    s = dart(dart(dart(s, P1, 20, 3), P1, 1, 2), P1, 5, 6)
    expect(seat(s, 's1')).toMatchObject({ left: 301 - 60 - 1 - 50, nudges: 5 })
    expect(s.turn).toBe('s2')
  })

  it('charges a nudge for each wedge and each ring', () => {
    let s = play(game(), P1, { type: 'throw' }, 1, 2)
    expect(refused(s, P1, { type: 'throw' })).toBeTruthy()
    expect(refused(s, P1, { type: 'keep', number: 3, ring: 3 })).toBeTruthy()
    expect(refused(s, P1, { type: 'keep', number: 20, ring: 7 })).toBeTruthy()
    s = play(s, P1, { type: 'keep', number: 20, ring: 3 })
    expect(seat(s, 's1')).toMatchObject({ left: 241, nudges: 3 })
  })

  it.each([[20, 1], [3, 6]])('wins by reaching 0 or below on a double or the bull (%i, %i)', (number, ring) => {
    const s = dart(left(game(), 's1', 40), P1, number, ring)
    expect(s).toMatchObject({ phase: 'over', result: { winners: ['s1'] } })
  })

  it('busts back to the start of the turn when the last dart is not a double, and nudges stay spent', () => {
    let s = dart(left(game(), 's1', 50), P1, 10, 2)
    s = play(play(s, P1, { type: 'throw' }, 5, 3), P1, { type: 'keep', number: 20, ring: 3 })
    expect(seat(s, 's1')).toMatchObject({ left: 50, nudges: 4, bust: true })
    expect(s.turn).toBe('s2')
  })

  it('heckling stops the rival nudging their next dart only, once a game', () => {
    let s = play(game(), P2, { type: 'cheat', cheat: 'heckle', target: 's1' }, 13)
    expect(refused(s, P2, { type: 'cheat', cheat: 'heckle', target: 's1' })).toBeTruthy()
    s = play(s, P1, { type: 'throw' }, 5, 2)
    expect(refused(s, P1, { type: 'keep', number: 20, ring: 2 })).toBeTruthy()
    s = play(play(s, P1, { type: 'keep', number: 5, ring: 2 }), P1, { type: 'throw' }, 5, 2)
    expect(refused(s, P1, { type: 'keep', number: 20, ring: 2 })).toBeUndefined()
  })

  it('a heckle below their Passive Insight does nothing', () => {
    expect(seat(play(game(), P2, { type: 'cheat', cheat: 'heckle', target: 's1' }, 12), 's1').heckled).toBe(false)
  })

  it.each([[20, 5], [1, 4]])('leaning moves the dart by up to the Proficiency Bonus, and being caught costs a nudge (rolled %i)', (roll, nudges) => {
    let s = play(game(), P1, { type: 'throw' }, 18, 3)
    expect(refused(s, P1, { type: 'cheat', cheat: 'lean', number: 5 })).toBeTruthy()
    s = play(s, P1, { type: 'cheat', cheat: 'lean', number: 20 }, roll)
    expect(seat(s, 's1')).toMatchObject({ thrown: { number: 20, ring: 3 }, nudges })
  })

  it('keeps a dart secret until it is settled', () => {
    const s = play(game(), P1, { type: 'throw' }, 18, 3)
    for (const v of [x01ScreenView(s), x01PlayerView(s, 's2')]) expect(JSON.stringify(v)).not.toContain('"ring"')
    expect(x01PlayerView(s, 's1').you?.thrown).toEqual({ number: 18, ring: 3 })
  })

  it('gives everyone their own darts, whatever the throwing order and whoever joins late', () => {
    // The 1 has Bram throw first
    let s = play(lobby<X01State>('x01'), DM, { type: 'start-round' }, 1)
    const looks = () => x01ScreenView(s).board.map(b => [b.name, b.look])
    expect(looks()).toEqual([['Bram', 1], ['Tami', 0]])
    s = joinGame(s, { character: { name: 'Una' } }, 't3').state! as X01State
    expect(looks()).toEqual([['Bram', 1], ['Tami', 0], ['Una', 2]])
  })

  it('plays NPC turns by itself, and with only NPCs stops after each round', () => {
    const npcs = [{ name: 'Ollie', dex: 3, prof: 3, wouldCheat: true }, { name: 'Una', dex: 0, prof: 2 }]
    let s = startGame({ game: 'x01', characters: [], npcs })!
    for (let i = 1; s.phase !== 'over'; i++) {
      s = applyGame(s, DM, { type: 'start-round' }, cryptoDice).state!
      expect(s.round).toBe(i)
    }
    expect(s.result!.winners).toHaveLength(1)
  })
})

describe('Closest Grouping', () => {
  const game = (npcs: object[] = []) => play(lobby<GroupingState>('grouping', npcs), DM, { type: 'start-round' })
  const darts = (s: GroupingState, actor: Actor, ...rolls: number[]) => play(play(s, actor, { type: 'throw' }, ...rolls), actor, { type: 'ready' })
  /** Tami's group is 4 wedges, Bram's 2. */
  const thrown = (s = game()) => darts(darts(s, P1, 20, 1, 13), P2, 5, 20, 1)
  const spend = (s: GroupingState, a: number, b: number) => play(play(s, P1, { type: 'spend', nudges: a }), P2, { type: 'spend', nudges: b })

  it('gives the round to the tightest group after nudges, and keeps them spent', () => {
    const s = spend(thrown(), 3, 0)
    expect(s).toMatchObject({ round: 2, stage: 'throw' })
    expect(seat(s, 's1')).toMatchObject({ wins: 1, nudges: 5, last: { size: 1, spent: 3, won: true } })
    expect(seat(s, 's2')).toMatchObject({ wins: 0, nudges: 4 })
  })

  it('gives nobody a tied round', () => {
    const s = spend(thrown(), 2, 0)
    expect([seat(s, 's1').wins, seat(s, 's2').wins, s.round]).toEqual([0, 0, 2])
  })

  it('ends when someone wins 2 rounds', () => {
    const s = spend(thrown(spend(thrown(), 3, 0)), 3, 0)
    expect(s).toMatchObject({ phase: 'over', result: { winners: ['s1'] } })
  })

  it('never lets a group go below 0, or anyone spend more than they have', () => {
    expect(refused(thrown(), P2, { type: 'spend', nudges: 3 })).toBeTruthy()
    for (const bad of [-1, 1.5, '1', 5]) expect(refused(thrown(), P1, { type: 'spend', nudges: bad })).toBeTruthy()
  })

  it('a heckled rival spends nothing this round', () => {
    const s = play(thrown(), P1, { type: 'cheat', cheat: 'heckle', target: 's2' }, 20)
    expect(seat(s, 's2')).toMatchObject({ heckled: true, spend: 0 })
    expect(seat(play(s, P1, { type: 'spend', nudges: 0 }), 's2')).toMatchObject({ heckled: false, nudges: 4 })
  })

  it('leaning is only for darts that are not showing yet', () => {
    const lean = { type: 'cheat', cheat: 'lean', dart: 2, number: 18 }
    let s = play(game(), P1, { type: 'throw' }, 20, 1, 13)
    s = play(s, P1, lean, 1)
    expect(seat(s, 's1')).toMatchObject({ darts: [20, 1, 18], nudges: 7 })
    expect(refused(darts(game(), P1, 20, 1, 13), P1, lean)).toBeTruthy()
  })

  it('keeps darts secret until everyone has thrown, and spending until everyone has picked', () => {
    let s = darts(game(), P1, 20, 1, 13)
    expect(groupingScreenView(s).board[0]).toMatchObject({ darts: null, size: null })
    s = darts(s, P2, 5, 20, 1)
    expect(groupingScreenView(s).board[0]).toMatchObject({ darts: [20, 1, 13], size: 4 })
    s = play(s, P1, { type: 'spend', nudges: 3 })
    expect(groupingPlayerView(s, 's2').board[0]).toMatchObject({ waiting: false, nudges: 8, last: null })
    expect(JSON.stringify(groupingPlayerView(s, 's2').board)).not.toContain('spend')
  })

  it('goes on without someone the DM skips', () => {
    const s = play(darts(game(), P1, 20, 1, 13), DM, { type: 'skip', seat: 's2' })
    expect(seat(play(s, P1, { type: 'spend', nudges: 0 }), 's1').wins).toBe(1)
  })

  it('plays whole games between NPCs, a round at a time', () => {
    const npcs = [{ name: 'Ollie', dex: 3, prof: 3, wouldCheat: true }, { name: 'Una', dex: 0, prof: 2 }]
    let s = startGame({ game: 'grouping', characters: [], npcs })!
    for (let i = 1; s.phase !== 'over'; i++) {
      s = applyGame(s, DM, { type: 'start-round' }, cryptoDice).state!
      expect(s.round).toBe(i)
    }
    expect(s.result!.winners).toHaveLength(1)
  })
})
