import { describe, expect, it } from 'vitest'
import type { Dice } from './dice'
import type { Actor } from './table'
import { applyThrees, joinThrees, startThrees, threesScore, type ThreesState } from './threes'
import { threesDmView, threesPlayerView, threesScreenView } from './threesViews'

// Fixed dice: returns the given rolls in order, whatever the die
function dice(...rolls: number[]): Dice {
  return () => {
    const r = rolls.shift()
    if (r === undefined) throw new Error('Ran out of fixed rolls')
    return r
  }
}

const tami = { name: 'Tami', sleight: 5, passivePerception: 12, prof: 2 }
const bram = { name: 'Bram', sleight: 0, passivePerception: 15, prof: 0 }
const DM: Actor = { role: 'dm' }
const P1: Actor = { role: 'player', seat: 's1' }
const P2: Actor = { role: 'player', seat: 's2' }

function play(s: ThreesState, actor: Actor, action: object, ...rolls: number[]) {
  const r = applyThrees(s, actor, action, dice(...rolls))
  if (r.error) throw new Error(r.error)
  return r.state!
}
const refused = (s: ThreesState, actor: Actor, action: object) => applyThrees(s, actor, action, dice()).error
const seat = (s: ThreesState, id: string) => s.seats.find(x => x.id === id)!

// Tami (s1) and Bram (s2) are playing round 1 for 10 gold each; optional NPC Ollie is s3
function game(npc?: object) {
  let s = startThrees({ characters: [tami, bram], npcs: npc ? [{ name: 'Ollie', passivePerception: 20, ...npc }] : [] })!
  s = joinThrees(s, { seat: 's1', character: tami }, 't1').state!
  s = joinThrees(s, { seat: 's2', character: bram }, 't2').state!
  return play(s, DM, { type: 'start-round', stake: 10 })
}

/** A whole turn in one throw. */
const finish = (s: ThreesState, actor: Actor, ...rolls: number[]) =>
  play(play(s, actor, { type: 'throw' }, ...rolls), actor, { type: 'keep', dice: [0, 1, 2, 3, 4] })
/** Tami and Bram tie on 5. */
const tied = (s = game()) => finish(finish(s, P1, 1, 1, 1, 1, 1), P2, 3, 3, 3, 3, 5)
const voteBoth = (s: ThreesState, a: string, b: string) => play(play(s, P1, { type: 'vote', choice: a }), P2, { type: 'vote', choice: b })

describe('a turn', () => {
  it.each([[[3, 3, 3, 3, 3], 0], [[1, 2, 3, 4, 6], 13], [[6, 6, 6, 6, 6], 30]])('scores %j as %i', (rolled, score) => {
    expect(threesScore(rolled)).toBe(score)
  })

  it('keeps at least one die a throw and rethrows only the rest', () => {
    let s = play(game(), P1, { type: 'throw' }, 3, 6, 6, 1, 6)
    expect(refused(s, P1, { type: 'throw' })).toBeTruthy()
    for (const bad of [[], [5], ['0'], undefined]) expect(refused(s, P1, { type: 'keep', dice: bad })).toBeTruthy()
    s = play(s, P1, { type: 'keep', dice: [0, 3] })
    s = play(s, P1, { type: 'throw' }, 2, 2, 3)
    s = play(s, P1, { type: 'keep', dice: [0, 1, 2] })
    expect(seat(s, 's1').turn).toMatchObject({ kept: [3, 1, 2, 2, 3], done: true })
    expect(refused(s, P1, { type: 'throw' })).toBeTruthy()
  })
})

describe('rounds and the pot', () => {
  it('gives the pot to the lowest score, then waits for the DM and a new stake', () => {
    let s = play(game(), P1, { type: 'pot', text: 'My axe' })
    s = finish(finish(s, P1, 3, 3, 3, 3, 4), P2, 1, 1, 1, 1, 1)
    expect(s.won).toEqual({ round: 1, seat: 's1', name: 'Tami', score: 4, took: '20 gold and My axe' })
    expect([s.phase, s.staked, s.pot]).toEqual(['between', 0, []])
    s = play(s, DM, { type: 'start-round', stake: 25 })
    expect([s.round, s.staked, seat(s, 's1').turn.done]).toEqual([2, 50, false])
  })

  it('leaves a skipped player\'s stake in', () => {
    let s = play(game(), DM, { type: 'skip', seat: 's1' })
    s = finish(s, P2, 6, 6, 6, 6, 6)
    expect(s.won).toMatchObject({ seat: 's2', took: '20 gold' })
  })

  it('carries the pot over when everyone is skipped', () => {
    const s = play(play(game(), DM, { type: 'skip', seat: 's1' }), DM, { type: 'skip', seat: 's2' })
    expect([s.phase, s.staked, s.won]).toEqual(['between', 20, null])
  })

  it('lets someone join mid-round for the stake, but not while a tie is settled', () => {
    let s = joinThrees(game(), { character: { name: 'Cass' } }, 't3').state!
    expect([s.staked, s.seats[2]!.turn.done]).toEqual([30, false])
    s = joinThrees(tied(), { character: { name: 'Cass' } }, 't3').state!
    expect([s.staked, s.seats[2]!.turn]).toMatchObject([20, { done: true, in: false }])
    // Cass sits the roll-off out, then plays the next round
    s = finish(finish(voteBoth(s, 'rolloff', 'rolloff'), P1, 3, 3, 3, 3, 3), P2, 1, 1, 1, 1, 1)
    expect(s.won?.seat).toBe('s1')
    s = play(s, DM, { type: 'start-round', stake: 10 })
    expect([s.staked, s.seats[2]!.turn.in]).toEqual([30, true])
  })
})

describe('ties', () => {
  it.each([
    ['carry', 'carry', 'between'],
    ['carry', 'rolloff', 'round'],
    ['rolloff', 'rolloff', 'round'],
  ])('votes of %s and %s leave the game in "%s"', (a, b, phase) => {
    const s = voteBoth(tied(), a, b)
    expect([s.phase, s.tie, s.staked, s.rolloff]).toEqual([phase, null, 20, phase === 'round'])
  })

  it('counts only the votes made when the DM closes it, and none is a roll-off', () => {
    expect(play(tied(), DM, { type: 'close-vote' }).rolloff).toBe(true)
    const s = play(tied(), P1, { type: 'vote', choice: 'carry' })
    expect(play(s, DM, { type: 'close-vote' }).phase).toBe('between')
  })

  it('adds the next stake to a carried pot', () => {
    const s = play(voteBoth(tied(), 'carry', 'carry'), DM, { type: 'start-round', stake: 5 })
    expect(s.staked).toBe(30)
  })

  it('rolls off between the tied players only, who can tie again', () => {
    // Ollie throws along and finishes on 9, out of the tie
    let s = play(game({}), P1, { type: 'throw' }, 1, 1, 1, 1, 1, 1, 1, 1, 3, 6)
    s = play(s, P1, { type: 'keep', dice: [0, 1, 2, 3, 4] })
    s = play(s, P2, { type: 'throw' }, 3, 3, 3, 3, 5)
    s = play(s, P2, { type: 'keep', dice: [0, 1, 2, 3, 4] }, 6)
    expect(Object.keys(s.tie!)).toEqual(['s1', 's2'])
    expect(refused(s, DM, { type: 'npc-vote', seat: 's3', choice: 'carry' })).toBeTruthy()
    s = voteBoth(s, 'rolloff', 'rolloff')
    expect(seat(s, 's3').turn).toMatchObject({ done: true, in: false })
    s = tied(s)
    expect(Object.keys(s.tie!)).toEqual(['s1', 's2'])
  })

  it('lets the DM vote for a tied NPC', () => {
    let s = play(game({}), DM, { type: 'skip', seat: 's2' })
    s = play(s, P1, { type: 'throw' }, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1)
    s = play(s, P1, { type: 'keep', dice: [0, 1, 2, 3, 4] })
    s = play(s, P1, { type: 'vote', choice: 'carry' })
    expect(play(s, DM, { type: 'npc-vote', seat: 's3', choice: 'carry' }).phase).toBe('between')
  })
})

describe('NPCs', () => {
  it('keep 3s and 1s, or their lowest die, at the players\' pace', () => {
    let s = play(game({}), P1, { type: 'throw' }, 6, 6, 6, 6, 6, 3, 1, 5, 4, 1)
    expect(seat(s, 's3').turn).toMatchObject({ kept: [], thrown: [3, 1, 5, 4, 1] })
    s = play(s, P1, { type: 'keep', dice: [0] })
    s = play(s, P1, { type: 'throw' }, 6, 6, 6, 6, 5, 4)
    expect(seat(s, 's3').turn).toMatchObject({ kept: [3, 1, 1], thrown: [5, 4], throws: 2 })
    s = play(s, DM, { type: 'skip', seat: 's1' })
    s = play(s, P2, { type: 'throw' }, 6, 6, 6, 6, 6)
    s = play(s, P2, { type: 'keep', dice: [0, 1, 2, 3, 4] }, 2)
    expect(seat(s, 's3').turn.kept).toEqual([3, 1, 1, 4, 2])
    expect(s.won).toMatchObject({ seat: 's3', score: 8 })
  })
})

describe('turning a die', () => {
  const thrown = (npc?: object) => play(game(npc), P1, { type: 'throw' }, 5, 6, 6, 6, 1, ...(npc ? [5, 6, 6, 6, 6] : []))

  it('moves a die on the table by up to the Proficiency Bonus, once a round', () => {
    expect(refused(game(), P1, { type: 'cheat', die: 0, to: 3 })).toBeTruthy()
    expect(refused(thrown(), P1, { type: 'cheat', die: 0, to: 2 })).toBeTruthy()
    let s = play(thrown(), P1, { type: 'cheat', die: 0, to: 3 }, 20)
    expect(seat(s, 's1').turn.thrown).toEqual([3, 6, 6, 6, 1])
    expect(refused(s, P1, { type: 'cheat', die: 1, to: 5 })).toBeTruthy()
    // Still used up in a roll-off, and fresh next round
    s = play(s, P1, { type: 'keep', dice: [0, 1, 2, 3, 4] })
    s = voteBoth(finish(s, P2, 6, 6, 6, 1, 3), 'rolloff', 'rolloff')
    s = play(s, P1, { type: 'throw' }, 5, 5, 5, 5, 5)
    expect(refused(s, P1, { type: 'cheat', die: 0, to: 3 })).toBeTruthy()
    s = play(s, DM, { type: 'skip', seat: 's1' })
    s = play(finish(s, P2, 1, 1, 1, 1, 1), DM, { type: 'start-round', stake: 0 })
    expect(seat(s, 's1').turn.cheated).toBe(false)
  })

  it('tells only those who beat the check, and the DM can do it for an NPC', () => {
    // 8 + 5 = 13: Bram (15) and Ollie (20) notice
    let s = play(thrown({}), P1, { type: 'cheat', die: 0, to: 4 }, 8)
    expect([seat(s, 's2').alerts.length, s.dmAlerts.length]).toEqual([1, 1])
    s = play(s, DM, { type: 'npc-cheat', seat: 's3', die: 0, to: 3 }, 20)
    expect(seat(s, 's3').turn.thrown[0]).toBe(3)
    expect(refused(s, DM, { type: 'npc-cheat', seat: 's1', die: 0, to: 3 })).toBeTruthy()
  })

  it('stays off everyone else\'s screens, with the dice and seat keys', () => {
    const s = play(thrown(), P1, { type: 'cheat', die: 0, to: 3 }, 20)
    for (const v of [threesScreenView(s), threesPlayerView(s, 's2')]) {
      // The exact list of what they hold, so nothing new reaches them by accident
      expect(Object.keys(v.board[0]!).sort()).toEqual(['avatar', 'done', 'id', 'in', 'left', 'name', 'npc', 'score', 'skipped'])
      expect(v.feed.some(f => /threw|keeps|turned|cheated/.test(f.text))).toBe(false)
      expect(JSON.stringify(v)).not.toContain('"t1"')
    }
    expect(threesDmView(s).seats[0]!.turn.thrown[0]).toBe(3)
    expect(JSON.stringify(threesDmView(s))).not.toContain('"t1"')
  })
})
