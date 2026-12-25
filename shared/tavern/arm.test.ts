import { describe, expect, it } from 'vitest'
import { applyArm, joinArm, startArm, type ArmState, type Move } from './arm'
import { armDmView, armPlayerView, armScreenView } from './armViews'
import { hasFreePass, makeBracket, matchName, nextMatch, stillIn, winMatch } from './bracket'
import type { Dice } from './dice'
import { cleanSetup, fillSetup, type TavernSetup } from './setup'
import type { Actor } from './table'

// Fixed dice: returns the given rolls in order, whatever the die
function dice(...rolls: number[]): Dice {
  return () => {
    const r = rolls.shift()
    if (r === undefined) throw new Error('Ran out of fixed rolls')
    return r
  }
}
/** Repeatable random dice, for whole tournaments nobody steers. */
function seeded(seed: number): Dice {
  return (sides) => {
    seed = (seed * 48271) % 2147483647
    return seed % sides + 1
  }
}

const tami = { name: 'Tami', str: 0, sleight: 5, insight: 2, performance: 1, passivePerception: 12, passiveInsight: 13, prof: 2 }
const bram = { name: 'Bram', str: 0, deception: 3, passivePerception: 15, passiveInsight: 11, prof: 3 }
const DM: Actor = { role: 'dm' }
const P1: Actor = { role: 'player', seat: 's1' }
const P2: Actor = { role: 'player', seat: 's2' }

function play(s: ArmState, actor: Actor, action: object, ...rolls: number[]) {
  const left = [...rolls]
  const r = applyArm(s, actor, action, () => {
    if (!left.length) throw new Error('Ran out of fixed rolls')
    return left.shift()!
  })
  if (r.error) throw new Error(r.error)
  if (left.length) throw new Error(`Rolls left over: ${left}`)
  return r.state!
}
const now = (s: ArmState) => s.match!.clashes.length + 1
const refused = (s: ArmState, actor: Actor, action: object) => applyArm(s, actor, { clash: s.match && now(s), ...action }, dice()).error
const pick = (s: ArmState, actor: Actor, move: Move, ...rolls: number[]) => play(s, actor, { type: 'pick', move, clash: now(s) }, ...rolls)
const cheat = (s: ArmState, actor: Actor, id: string, ...rolls: number[]) => play(s, actor, { type: 'cheat', cheat: id, clash: now(s) }, ...rolls)
/** Tami picks, then Bram, then the dice: Tami's first, two each unless the moves match. */
const clash = (s: ArmState, a: Move, b: Move, ...rolls: number[]) => pick(pick(s, P1, a), P2, b, ...rolls)

/** Tami (s1) and Bram (s2) have joined; NPCs come after. */
function lobby(npcs: object[] = [], bramJoins = true) {
  let s = startArm({ characters: [tami, bram], npcs })!
  s = joinArm(s, { seat: 's1', character: tami }, 't1').state!
  return bramJoins ? joinArm(s, { seat: 's2', character: bram }, 't2').state! : s
}
const start = (s: ArmState, ...rolls: number[]) => play(s, DM, { type: 'start-match' }, ...rolls)
const match = () => start(lobby())
/** Tami against one NPC, Ollie. */
const versus = (npc: object, ...rolls: number[]) => start(lobby([{ name: 'Ollie', ...npc }], false), ...rolls)

describe('a clash', () => {
  // Rolls: Tami's then Bram's. With advantage the higher of two counts, with disadvantage the lower.
  it.each<[Move, Move, number[], number]>([
    ['push', 'push', [12, 8], 1],
    ['slam', 'slam', [12, 8], 3], // 2, and 1 more for Bram's lost Slam: a pin
    ['hold', 'hold', [12, 8], 0],
    ['push', 'hold', [3, 12, 8, 15], 1],
    ['hold', 'push', [12, 9, 3, 8], -1 + 1], // Hold rolls low (9) but still beats 3
    ['slam', 'push', [3, 12, 8, 15], 2],
    ['push', 'slam', [12, 15, 3, 8], 2], // Push wins against the odds: 1, and 1 for the lost Slam
    ['hold', 'slam', [3, 12, 8, 15], 1],
    ['slam', 'hold', [12, 15, 3, 8], 2],
  ])('%s against %s moves the arm by the winner\'s move', (a, b, rolls, arm) => {
    expect(clash(match(), a, b, ...rolls).match!.arm).toBe(arm)
  })

  it('rolls the counter with advantage and the other with disadvantage', () => {
    const [a, b] = clash(match(), 'hold', 'slam', 3, 12, 8, 15).match!.clashes[0]!.sides
    expect([a.roll.edge, a.total, b.roll.edge, b.total]).toEqual(['advantage', 12, 'disadvantage', 8])
  })

  it('adds the Strength modifier', () => {
    const s = play(match(), DM, { type: 'edit-seat', seat: 's2', numbers: { str: 5 } })
    expect(clash(s, 'push', 'push', 10, 6).match!.arm).toBe(-1)
  })

  it.each<[Move, number, number]>([['push', 9, 1], ['push', 10, 2], ['slam', 9, 2], ['slam', 10, 3], ['hold', 10, 0]])('%s winning by %i moves the arm %i', (move, by, arm) => {
    // Against its own kind Slam would add the loser's penalty, so it faces Push
    const s = move === 'slam' ? clash(match(), 'slam', 'push', 1 + by, 1, 1, 1) : clash(match(), move, move, 1 + by, 1)
    expect(s.match!.arm).toBe(arm)
  })

  it('moves nothing on a tie, but Grip still changes', () => {
    const s = clash(match(), 'slam', 'slam', 10, 10)
    expect([s.match!.arm, s.match!.clashes[0]!.winner, s.match!.clashes[0]!.grip]).toEqual([0, null, [2, 2]])
  })

  it('ignores the second tap of a double tap', () => {
    const s = pick(match(), P2, 'push')
    const after = pick(s, P1, 'slam', 10, 10, 10, 10)
    expect(play(after, P1, { type: 'pick', move: 'slam', clash: 1 }).match!.sides[0].pick).toBeNull()
  })

  it('locks a move in once it\'s picked', () => {
    expect(refused(pick(match(), P1, 'push'), P1, { type: 'pick', move: 'slam' })).toBeTruthy()
  })
})

describe('Grip', () => {
  it('spends 1 on a Slam and gives 1 back on a Hold, win or lose, up to 3', () => {
    let s = clash(match(), 'slam', 'hold', 5, 5, 5, 5)
    expect(s.match!.clashes.at(-1)!.grip).toEqual([2, 3])
    s = clash(s, 'hold', 'hold', 9, 5)
    expect(s.match!.clashes.at(-1)!.grip).toEqual([3, 3])
  })

  it('allows no Slam at 0', () => {
    let s = match()
    for (let i = 0; i < 3; i++) s = clash(s, 'slam', 'hold', 5, 5, 5, 5)
    expect(refused(s, P1, { type: 'pick', move: 'slam' })).toBeTruthy()
    s = clash(s, 'hold', 'hold', 5, 5)
    expect(pick(s, P1, 'slam').match!.sides[0].pick).toBe('slam')
  })
})

describe('a pin', () => {
  it('wins at 3 notches', () => {
    let s = clash(match(), 'push', 'push', 12, 1)
    expect(s.phase).toBe('round')
    s = clash(s, 'push', 'push', 12, 8)
    expect([s.match!.arm, s.match!.winner, s.phase]).toEqual([3, 0, 'between'])
  })

  it('works the other way too', () => {
    const s = clash(match(), 'push', 'slam', 1, 1, 15, 15)
    expect([s.match!.arm, s.match!.winner]).toEqual([-3, 1])
  })
})

describe('cheats', () => {
  it('allows one a clash, each once a match, and only before picking', () => {
    let s = cheat(match(), P1, 'trash', 1)
    expect(refused(s, P1, { type: 'cheat', cheat: 'elbow' })).toBeTruthy()
    s = clash(s, 'push', 'push', 5, 5)
    expect(refused(s, P1, { type: 'cheat', cheat: 'trash' })).toBeTruthy()
    expect(refused(pick(s, P1, 'push'), P1, { type: 'cheat', cheat: 'elbow' })).toBeTruthy()
    expect(cheat(s, P1, 'elbow', 20).match!.sides[0].used).toEqual(['trash', 'elbow'])
  })

  it('reads a move the rival has already ruled out', () => {
    // Insight 12 + 2 beats Deception 10 + 3. Bram pushed; the second of Slam and Hold is Hold
    const s = cheat(pick(match(), P2, 'push'), P1, 'read', 12, 10, 2)
    expect(s.match!.sides[0].read).toBe('hold')
  })

  it('shows the answer once the rival picks, if they hadn\'t yet', () => {
    let s = cheat(match(), P1, 'read', 12, 10)
    expect(s.match!.sides[0].read).toBe('waiting')
    s = pick(s, P2, 'push', 1)
    expect(s.match!.sides[0].read).toBe('slam')
  })

  it('reads nothing on a failed or tied check', () => {
    expect(cheat(match(), P1, 'read', 11, 10).match!.sides[0].read).toBeNull()
  })

  it.each([[10, true], [9, false]])('trash talk rolling %i stops the rival holding next clash: %s', (roll, works) => {
    // Performance +1 against Passive Insight 11
    let s = cheat(match(), P1, 'trash', roll)
    expect(refused(s, P2, { type: 'pick', move: 'slam' })).toBeFalsy()
    expect(pick(s, P2, 'hold').match!.sides[1].pick).toBe('hold')
    s = clash(s, 'push', 'push', 5, 5)
    expect(!!refused(s, P2, { type: 'pick', move: 'hold' })).toBe(works)
    s = clash(s, 'push', 'push', 5, 5)
    expect(refused(s, P2, { type: 'pick', move: 'hold' })).toBeFalsy()
  })

  it('adds the Proficiency Bonus for an elbow nobody sees', () => {
    // Sleight of Hand +5 against Bram's Passive Perception 15
    const s = clash(cheat(match(), P1, 'elbow', 10), 'push', 'push', 8, 9)
    expect([s.match!.arm, s.match!.clashes[0]!.sides[0].total]).toEqual([1, 10])
  })

  it('moves the arm 1 against a caught elbow, whoever at the table saw it', () => {
    const table = [{ name: 'Ollie', passivePerception: 20 }]
    const s = clash(cheat(start(lobby(table)), P1, 'elbow', 14), 'push', 'push', 8, 9)
    expect([s.match!.arm, s.match!.clashes[0]!.sides[0].caughtBy]).toEqual([0, ['Ollie']])
    // On a tie the penalty is all that moves
    expect(clash(cheat(match(), P1, 'elbow', 1), 'push', 'push', 8, 10).match!.arm).toBe(-1)
  })

  it('needs a Proficiency Bonus for the elbow', () => {
    const s = play(match(), DM, { type: 'edit-seat', seat: 's1', numbers: { prof: 0 } })
    expect(refused(s, P1, { type: 'cheat', cheat: 'elbow' })).toBeTruthy()
  })
})

describe('NPCs', () => {
  // One roll out of the style's weights: Push first, then Slam, then Hold
  it.each([
    ['aggressive', 5, 'push'], ['aggressive', 9, 'slam'], ['aggressive', 10, 'hold'],
    ['defensive', 3, 'push'], ['defensive', 4, 'slam'], ['defensive', 10, 'hold'],
    ['mixed', 1, 'push'], ['mixed', 2, 'slam'], ['mixed', 3, 'hold'],
  ])('%s rolling %i picks %s', (style, roll, move) => {
    expect(versus({ style }, roll).match!.sides[1].pick).toBe(move)
  })

  it('pushes when Defensive and the rival is out of Grip', () => {
    let s = versus({ style: 'defensive' }, 10)
    // Tami slams three times into a Hold; each time Ollie picks again
    for (const next of [10, 10, 8]) s = pick(s, P1, 'slam', 5, 5, 5, 5, next)
    expect([s.match!.sides[0].grip, s.match!.sides[1].pick]).toEqual([0, 'push'])
  })

  it('cheats only if the DM said they would', () => {
    // An honest NPC only rolls for their move, or the fixed dice would run out
    expect(versus({ prof: 2 }, 1).match!.sides[1].used).toEqual([])
    // Cheats this clash (1 in 3), the third cheat, Sleight of Hand 20, then Push
    expect(versus({ prof: 2, wouldCheat: true }, 1, 3, 20, 1).match!.sides[1].used).toEqual(['elbow'])
    expect(versus({ prof: 2, wouldCheat: true }, 2, 1).match!.sides[1].used).toEqual([])
  })

  it('waits to see what a read shows, then picks the safe move', () => {
    let s = versus({ insight: 5, wouldCheat: true }, 1, 1, 20, 1)
    expect(s.match!.sides[1]).toMatchObject({ read: 'waiting', pick: null })
    // Tami holds; Ollie learns she won't Push, so holds. Then 10 against 10, and Ollie's next clash
    s = pick(s, P1, 'hold', 1, 10, 10, 2, 1)
    expect(s.match!.clashes[0]!.sides[1].move).toBe('hold')
  })

  it('doesn\'t wait for a player who is reading them too', () => {
    const s = versus({ insight: 5, wouldCheat: true }, 1, 1, 20, 1)
    // Tami's read works, so Ollie picks (Push), which answers it
    const read = cheat(s, P1, 'read', 20, 1, 1, 1)
    expect(read.match!.sides[1].pick).toBe('push')
    expect(read.match!.sides[0].read).toBe('slam')
  })

  it.each([['aggressive', 'defensive'], ['defensive', 'defensive'], ['mixed', 'aggressive']])('play %s against %s out by themselves', (one, two) => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = startArm({ npcs: [{ name: 'Ollie', style: one, wouldCheat: true, prof: 2 }, { name: 'Pip', style: two, wouldCheat: true, prof: 2 }] })!
      const done = applyArm(s, DM, { type: 'start-match' }, seeded(seed)).state!
      expect(done.phase).toBe('between')
      expect(done.match!.clashes.length).toBeLessThan(100)
    }
  })
})

describe('the bracket', () => {
  it.each([[2, 1, 0], [3, 2, 1], [5, 3, 3], [7, 3, 1], [8, 3, 0], [9, 4, 7]])('%i people play %i rounds with %i free passes', (n, rounds, passes) => {
    const ids = Array.from({ length: n }, (_, i) => `s${i + 1}`)
    const b = makeBracket(ids)
    expect([b.length, b[0]!.filter(m => hasFreePass(0, m)).length]).toEqual([rounds, passes])
    expect(b[0]!.flatMap(m => [m.a, m.b]).filter(Boolean)).toEqual(ids)
    // One loss each for everyone but the champion
    let played = 0
    for (let spot = nextMatch(b); spot; spot = nextMatch(b), played++) winMatch(b, spot, b[spot.level]![spot.index]!.b!)
    expect([played, b.at(-1)![0]!.winner]).toEqual([n - 1, ids.at(-1)])
  })

  it('names each match', () => {
    expect([[4, 0], [3, 1], [2, 1], [1, 0]].map(([left, index]) => matchName(5, { level: 5 - left!, index: index! })))
      .toEqual(['Round of 16, match 1', 'Quarter-final 2', 'Semi-final 2', 'Final'])
  })

  it('sends the winner on with full Grip, and knocks the loser out', () => {
    let s = start(lobby([{ name: 'Ollie' }]))
    s = clash(s, 'slam', 'slam', 12, 8)
    expect([s.phase, refused(s, P1, { type: 'pick', move: 'push' })]).toEqual(['between', 'It\'s not your match.'])
    s = start(s, 1)
    expect(s.match!.sides.map(w => [w.seat, w.grip])).toEqual([['s1', 3], ['s3', 3]])
    expect(refused(s, P2, { type: 'pick', move: 'push' })).toBeTruthy()
  })

  it('skips someone who has stepped away: the rival goes through', () => {
    const s = play(start(lobby([{ name: 'Ollie' }])), DM, { type: 'skip', seat: 's1' })
    expect([s.phase, s.match!.winner, s.bracket![1]![0]]).toEqual(['between', 1, { a: 's2', b: 's3', winner: null }])
    expect(refused(s, DM, { type: 'skip', seat: 's3' })).toBeTruthy()
  })

  it('counts someone in until they lose, free pass or not, and never someone watching', () => {
    const b = makeBracket(['a', 'b', 'c'])
    const left = () => ['a', 'b', 'c', 'watcher'].filter(id => stillIn(b, id))
    expect(left()).toEqual(['a', 'b', 'c'])
    winMatch(b, nextMatch(b)!, 'a')
    expect(left()).toEqual(['a', 'c'])
    winMatch(b, nextMatch(b)!, 'a')
    expect(left()).toEqual(['a'])
  })

  it('puts a late joiner opposite a free pass until the second round starts, then they watch', () => {
    const late = (s: ArmState) => joinArm(s, { character: { name: 'Zed' } }, 't9').state!
    let s = clash(start(lobby([{ name: 'Ollie' }])), 'slam', 'slam', 12, 8)
    const joined = late(s)
    expect(joined.bracket![0]![1]).toEqual({ a: 's3', b: joined.seats.at(-1)!.id, winner: null })
    expect(nextMatch(joined.bracket!)).toEqual({ level: 0, index: 1 })
    // Everyone has a rival now, so the next one watches
    expect(late(joined).bracket).toEqual(joined.bracket)
    s = start(s, 1)
    expect(late(s).bracket).toEqual(s.bracket)
  })
})

describe('two wrestlers', () => {
  // Slam against Slam: 2, and 1 more for the lost Slam, so one clash is a pin
  const pinned = (s = match()) => clash(s, 'slam', 'slam', 12, 8)

  it.each<[string, Actor]>([['either wrestler', P2], ['the DM', DM]])('go again from the start when %s asks, keeping count of wins', (_, actor) => {
    const s = play(pinned(cheat(match(), P1, 'trash', 1)), actor, { type: 'rematch' })
    expect(s).toMatchObject({ phase: 'round', round: 2, wins: { s1: 1 } })
    expect(s.match).toEqual({ ...match().match, sides: match().match!.sides })
    expect(pinned(s).wins).toEqual({ s1: 2 })
  })

  it('start one rematch when both ask at once', () => {
    const s = play(pinned(), P1, { type: 'rematch' })
    expect(play(s, P2, { type: 'rematch' })).toEqual(s)
  })

  it('rematch against an NPC, and NPC against NPC', () => {
    // Tami slams into Ollie's Slam and pins him; he picks again in the rematch
    const s = play(pick(versus({}, 2), P1, 'slam', 12, 8), P1, { type: 'rematch' }, 1)
    expect(s).toMatchObject({ phase: 'round', wins: { s1: 1 } })
    const npcs = applyArm(startArm({ npcs: [{ name: 'Ollie' }, { name: 'Pip' }] })!, DM, { type: 'start-match' }, seeded(1)).state!
    const again = applyArm(npcs, DM, { type: 'rematch' }, seeded(2)).state!
    expect([again.phase, again.round, Object.values(again.wins!).reduce((a, b) => a + b)]).toEqual(['between', 2, 2])
  })

  it('never see a bracket, only a rematch once someone has won', () => {
    const views = (s: ArmState) => [armScreenView(s), armPlayerView(s, 's1'), armDmView(s)]
    for (const [s, rematch] of [[lobby(), false], [match(), false], [pinned(), true]] as const)
      for (const v of views(s)) expect(v).toMatchObject({ bracket: null, tournament: false, rematch })
    for (const v of views(start(lobby([{ name: 'Ollie' }])))) expect(v).toMatchObject({ tournament: true, rematch: false, wins: null, bracket: { length: 2 } })
  })

  it('become a tournament for everyone once a third person joins, during the match or after', () => {
    const late = (s: ArmState) => joinArm(s, { character: { name: 'Zed' } }, 't9').state!
    expect(armScreenView(late(match())).tournament).toBe(false)
    for (const s of [late(pinned()), pinned(late(match()))]) {
      expect(armScreenView(s)).toMatchObject({ tournament: true, rematch: false })
      expect(refused(s, P1, { type: 'rematch' })).toBeTruthy()
      expect(start(s).bracket).toHaveLength(2)
    }
  })

  it('leave a rematch to the wrestlers, and never offer one in a tournament', () => {
    const s = pinned(start(lobby([{ name: 'Ollie' }])))
    expect(refused(s, P1, { type: 'rematch' })).toBeTruthy()
    expect(refused(match(), { role: 'player', seat: 's9' }, { type: 'rematch' })).toBeTruthy()
  })
})

describe('the log', () => {
  const strong = (s = match()) => play(s, DM, { type: 'edit-seat', seat: 's1', numbers: { str: 3 } })
  const told = (s: ArmState) => armDmView(s).log.findLast(l => l.text.startsWith('Clash'))!.text

  // Each kind of clash, by the parts that explain it
  it.each<[string, Move, Move, number[], string[]]>([
    ['a counter', 'push', 'hold', [14, 6, 11, 5], ['Push counters Hold: Tami has advantage, Bram has disadvantage.', 'Tami rolls 14 and 6, keeps 14, +3 Str = 17.', 'Bram rolls 11 and 5, keeps 5, +0 Str = 5.', 'toward Bram: 1 for the Push, 1 for winning by 10 or more.', 'Bram\'s Grip is already full.']],
    ['the same move', 'push', 'push', [5, 10], ['Same move, so both roll straight.', 'Bram wins the clash. The arm moves 1 toward Tami for the Push.', 'Bram is 1 of 3 notches ahead.']],
    ['a lost Slam', 'hold', 'slam', [10, 9, 12, 8], ['Hold counters Slam: Tami has advantage', 'The arm moves 1 toward Bram for Bram\'s lost Slam.', 'Bram\'s Slam costs 1 Grip: 2 left.']],
    ['a Hold that wins', 'hold', 'hold', [12, 8], ['Winning with Hold doesn\'t move the arm.', 'The arm is upright.']],
    ['a tie', 'push', 'push', [5, 8], ['A tie: nobody wins the clash']],
    ['a pin', 'slam', 'slam', [12, 8], ['The arm moves 3 toward Bram: 2 for the Slam, 1 for Bram\'s lost Slam.', 'That\'s a pin for Tami!']],
  ])('explains %s', (_, a, b, rolls, parts) => {
    const text = told(clash(strong(), a, b, ...rolls))
    for (const part of parts) expect(text).toContain(part)
  })

  it('says when Hold gives Grip back', () => {
    const s = clash(clash(match(), 'slam', 'hold', 5, 5, 5, 5), 'hold', 'hold', 5, 5)
    expect(told(s)).toContain('Tami gets 1 Grip back: 3 now.')
  })

  it('shows a caught elbow to everyone', () => {
    const s = clash(cheat(match(), P1, 'elbow', 1), 'push', 'push', 8, 10)
    const caught = 'Bram caught Tami lifting an elbow off the table'
    for (const { log } of [armDmView(s), armPlayerView(s, 's2')]) {
      expect(log.at(-1)!.text).toContain(`${caught}: the arm moves 1 toward Tami.`)
      expect(log.at(-1)!.cheats).toEqual([{ text: caught, caught: true }])
    }
  })

  it('gives the DM every die, each wrestler only their own, and everyone else none', () => {
    const s = clash(cheat(match(), P1, 'elbow', 20), 'push', 'push', 8, 9)
    const [mine, theirs] = ['Tami rolls 8, +0 Str, +2 elbow = 10.', 'Bram rolls 9, +0 Str = 9.']
    const seen = (log: { text: string }[]) => [mine, theirs].map(line => log.some(l => l.text.includes(line)))
    expect(seen(armDmView(s).log)).toEqual([true, true])
    expect(seen(armPlayerView(s, 's1').log)).toEqual([true, false])
    expect(seen(armPlayerView(s, 's2').log)).toEqual([false, true])
    expect(seen(armPlayerView(s, null).log)).toEqual([false, false])
    // Nothing sent to anyone else hints at an elbow nobody noticed, or at the dice behind it
    for (const v of [armPlayerView(s, 's2'), armPlayerView(s, null), armScreenView(s)]) {
      expect(JSON.stringify(v)).not.toContain('elbow')
      expect(JSON.stringify(v)).not.toContain('"own"')
      expect(JSON.stringify(v)).not.toContain('"cheats"')
    }
  })

  it('keeps a pick and a cheat out of the players\' logs until the clash', () => {
    const before = armPlayerView(match(), 's2').log
    expect(armPlayerView(pick(cheat(match(), P1, 'trash', 20), P1, 'slam'), 's2').log).toEqual(before)
  })
})

describe('what each phone sees', () => {
  it('keeps a pick, a cheat and what it did off every phone but the picker\'s and the DM\'s', () => {
    let s = cheat(lobbyOfThree(), P1, 'elbow', 1)
    const before = [armScreenView(s), armPlayerView(s, 's2'), armPlayerView(s, null)]
    // Another move or no cheat at all looks the same to everyone else
    const honest = lobbyOfThree()
    expect(before).toEqual([armScreenView(honest), armPlayerView(honest, 's2'), armPlayerView(honest, null)])
    s = pick(s, P1, 'slam')
    const others = (x: ArmState) => [armScreenView(x), armPlayerView(x, 's2'), armPlayerView(x, null)]
    expect(others(s)).toEqual(others(pick(cheat(lobbyOfThree(), P1, 'elbow', 1), P1, 'hold')))
    expect(armScreenView(s).match!.sides[0]!.picked).toBe(true)
    expect(armPlayerView(s, 's1').you!.wrestler!.pick).toBe('slam')
    expect(armDmView(s).seats[0]!.wrestler!.pick).toBe('slam')
    // They find out they were caught with everyone else
    expect(JSON.stringify(armPlayerView(s, 's1'))).not.toContain('caughtBy')
  })

  it('shows both moves once both have picked, but not the sums that give an elbow away', () => {
    const s = clash(cheat(match(), P1, 'elbow', 20), 'push', 'push', 8, 9)
    const [shown] = armScreenView(s).match!.clashes
    expect(shown!.sides).toEqual([{ move: 'push', total: 10, caughtBy: [] }, { move: 'push', total: 9, caughtBy: [] }])
    expect(armPlayerView(s, 's1').you!.last!.bonus).toBe(2)
  })

  // Three at the table, so a watcher is there too
  const lobbyOfThree = () => start(lobby([{ name: 'Ollie', passivePerception: 20 }]))
})

describe('setups', () => {
  it('fills in styles for setups saved before Arm Wrestle, and cleans what the form sends', () => {
    const old = { game: 'threes', npcs: [{ id: 'npc-1', name: 'Ollie' }], characterIds: [], prompts: [] } as unknown as TavernSetup
    expect(fillSetup(old)).toMatchObject({ style: {}, wouldCheat: {}, npcs: [{ str: 0, insight: 0 }] })
    const s = cleanSetup({ game: 'arm', npcs: old.npcs, style: { 'npc-1': 'sneaky' }, wouldCheat: { 'npc-1': true } }, 'x', [], () => 'new-id')
    expect([s.style, s.wouldCheat]).toEqual([{ 'npc-1': 'mixed' }, { 'npc-1': true }])
  })
})
