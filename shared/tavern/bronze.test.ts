import { describe, expect, it } from 'vitest'
import { applyBronze, joinBronze, startBronze, type BronzeState } from './bronze'
import { bronzeDmView, bronzePlayerView, bronzeScreenView } from './bronzeViews'
import type { Dice } from './dice'
import type { Actor } from './table'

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

function play(s: BronzeState, actor: Actor, action: object, ...rolls: number[]) {
  const r = applyBronze(s, actor, action, dice(...rolls))
  if (r.error) throw new Error(r.error)
  return r.state!
}
const refused = (s: BronzeState, actor: Actor, action: object) => applyBronze(s, actor, action, dice()).error
const seat = (s: BronzeState, id: string) => s.seats.find(x => x.id === id)!

// Tami (s1) and Bram (s2) are raiding round 1 with these scores; optional NPC Ollie is s3
function game({ scores = [0, 0], npc }: { scores?: number[], npc?: object } = {}) {
  let s = startBronze({ stake: 10, characters: [tami, bram], npcs: npc ? [{ name: 'Ollie', passivePerception: 20, ...npc }] : [] })!
  s = joinBronze(s, { seat: 's1', character: tami }, 't1').state!
  s = joinBronze(s, { seat: 's2', character: bram }, 't2').state!
  scores.forEach((score, i) => {
    s = play(s, DM, { type: 'edit-seat', seat: `s${i + 1}`, score })
  })
  return play(s, DM, { type: 'start-round' })
}

describe('an outing', () => {
  it('adds throws of 1 to 3 dice together until banked', () => {
    let s = play(game(), P1, { type: 'throw', dice: 2 }, 4, 5)
    s = play(s, P1, { type: 'throw', dice: 1 }, 6)
    s = play(s, P1, { type: 'bank' })
    expect(seat(s, 's1').score).toBe(15)
    expect(refused(s, P1, { type: 'throw', dice: 1 })).toBeTruthy()
  })

  it('can\'t be banked before a throw, or thrown with 4 dice', () => {
    expect(refused(game(), P1, { type: 'bank' })).toBeTruthy()
    expect(refused(game(), P1, { type: 'throw', dice: 4 })).toBeTruthy()
  })

  it.each([
    // score, throws, new score
    [0, [[6, 6, 5], [2]], 0], // over 18
    [0, [[6, 6, 5], [1]], 18], // exactly 18 banks itself
    [95, [[3], [3]], 95], // past 100
    [99, [[1]], 100],
    [0, [[6, 6, 6]], 28], // three sixes
    [72, [[6, 6, 6]], 100],
    [80, [[6, 6, 6]], 98], // the bonus would go past 100
    [0, [[6, 6], [6]], 18], // three sixes, but not in one throw
  ])('from %i, throwing %j makes the score %i', (score, throws, after) => {
    let s = game({ scores: [score, 0] })
    for (const t of throws) s = play(s, P1, { type: 'throw', dice: t.length }, ...t)
    if (seat(s, 's1').raid.bust) s = play(s, P1, { type: 'accept-bust' })
    expect(seat(s, 's1').score).toBe(after)
    expect(seat(s, 's1').raid.done).toBe(true)
  })
})

describe('rounds', () => {
  it('starts the next round once everyone is done', () => {
    let s = play(game(), P1, { type: 'throw', dice: 1 }, 4)
    s = play(s, P1, { type: 'bank' })
    expect(s.round).toBe(1)
    s = play(s, DM, { type: 'skip', seat: 's2' })
    expect(s.round).toBe(2)
    expect(seat(s, 's1').raid.done).toBe(false)
  })

  it('lets everyone finish the round, so two at 100 both win', () => {
    let s = play(game({ scores: [99, 98] }), P1, { type: 'throw', dice: 1 }, 1)
    expect(s.phase).toBe('round')
    s = play(s, P2, { type: 'throw', dice: 1 }, 2)
    expect(s.result).toEqual({ winners: ['s1', 's2'], ended: false })
  })
})

describe('NPCs', () => {
  it.each([
    // banks at, rolls, score
    [14, [5, 5, 4], 14],
    [15, [5, 5, 4, 3], 17],
    [3, [1, 1, 1], 3],
  ])('banking at %i, throwing %j scores %i', (bankAt, rolls, score) => {
    let s = play(game({ npc: { bankAt } }), DM, { type: 'skip', seat: 's1' })
    s = play(s, DM, { type: 'skip', seat: 's2' }, ...rolls)
    expect(seat(s, 's3').score).toBe(score)
  })

  it('throws along with the players, one throw at a time', () => {
    let s = play(game({ npc: {} }), P1, { type: 'throw', dice: 1 }, 2, 3, 3, 3)
    expect(seat(s, 's3').raid).toMatchObject({ total: 9, throws: 1, done: false })
    // Bram catching up to one throw doesn't move Ollie on
    s = play(s, P2, { type: 'throw', dice: 1 }, 2)
    expect(seat(s, 's3').raid.throws).toBe(1)
    s = play(s, P1, { type: 'throw', dice: 1 }, 2, 4)
    expect(seat(s, 's3').raid.total).toBe(13)
  })

  it('waits for the DM on a bust, who can take the 0 or cheat', () => {
    let s = play(game({ npc: { bankAt: 15, prof: 3 } }), DM, { type: 'skip', seat: 's1' })
    s = play(s, DM, { type: 'skip', seat: 's2' }, 5, 5, 4, 5)
    expect(s.round).toBe(1)
    expect(seat(s, 's3').raid).toMatchObject({ total: 19, bust: true })
    const zero = play(s, DM, { type: 'npc-accept-bust', seat: 's3' })
    expect([seat(zero, 's3').score, zero.round]).toEqual([0, 2])
    // 10 against Tami's 12 and Bram's 15: both notice. Turned to a 3 makes 17, which banks
    const saved = play(s, DM, { type: 'npc-cheat', seat: 's3', cheat: 'nudge', die: 0, to: 3 }, 10)
    expect([seat(saved, 's3').score, saved.round]).toEqual([17, 2])
    expect(seat(saved, 's1').alerts).toHaveLength(1)
    expect(refused(s, DM, { type: 'npc-cheat', seat: 's1', cheat: 'reroll' })).toBeTruthy()
  })

  it('keeps the best throw that fits when a cheat gives a choice', () => {
    let s = play(game({ npc: {} }), DM, { type: 'npc-cheat', seat: 's3', cheat: 'advantage' }, 20)
    s = play(s, P1, { type: 'throw', dice: 1 }, 2, 1, 1, 1, 4, 4, 4)
    expect(seat(s, 's3').raid.total).toBe(12)
  })

  it('banks at the DM\'s new number mid-game', () => {
    let s = play(game({ npc: {} }), DM, { type: 'edit-seat', seat: 's3', bankAt: 6 })
    s = play(s, DM, { type: 'skip', seat: 's1' })
    s = play(s, DM, { type: 'skip', seat: 's2' }, 2, 2, 2)
    expect(seat(s, 's3').score).toBe(6)
  })

  it('goes for exactly 100 when that\'s below the number it banks at', () => {
    let s = play(game({ npc: {} }), DM, { type: 'edit-seat', seat: 's3', score: 95 })
    s = play(s, DM, { type: 'skip', seat: 's1' })
    s = play(s, DM, { type: 'skip', seat: 's2' }, 3, 2)
    expect(s.result?.winners).toEqual(['s3'])
  })

  it('stops after each round when no player is in', () => {
    let s = startBronze({ npcs: [{ name: 'A' }, { name: 'B' }] })!
    s = play(s, DM, { type: 'start-round' }, 6, 6, 5, 6, 6, 5)
    expect(s.phase).toBe('between')
  })
})

describe('cheats', () => {
  const bust = () => play(play(game(), P1, { type: 'throw', dice: 3 }, 5, 5, 5), P1, { type: 'throw', dice: 1 }, 4)

  it('advantage throws twice and the player keeps either', () => {
    let s = play(game(), P1, { type: 'cheat', cheat: 'advantage' }, 20)
    s = play(s, P1, { type: 'throw', dice: 2 }, 1, 1, 6, 5)
    expect(refused(s, P1, { type: 'bank' })).toBeTruthy()
    s = play(s, P1, { type: 'pick', index: 1 })
    expect(seat(s, 's1').raid.total).toBe(11)
  })

  it('an extra die joins the next throw only, and the player drops one', () => {
    let s = play(game(), P1, { type: 'cheat', cheat: 'extra' }, 20)
    s = play(s, P1, { type: 'throw', dice: 2 }, 2, 5, 5)
    expect(seat(s, 's1').raid.choice).toEqual([[5, 5], [2, 5]])
    s = play(s, P1, { type: 'pick', index: 1 })
    s = play(s, P1, { type: 'throw', dice: 1 }, 1)
    expect(seat(s, 's1').raid.total).toBe(8)
  })

  it('a reroll replaces the last throw and can save a bust', () => {
    const s = play(bust(), P1, { type: 'cheat', cheat: 'reroll' }, 20, 2)
    expect(seat(s, 's1').raid).toMatchObject({ total: 17, bust: false, done: false, throws: 2 })
  })

  it('a reroll that busts again ends the outing', () => {
    const s = play(bust(), P1, { type: 'cheat', cheat: 'reroll' }, 20, 6)
    expect(seat(s, 's1')).toMatchObject({ score: 0, last: { how: 'bust' } })
  })

  it('turning a die moves it by up to the Proficiency Bonus', () => {
    expect(refused(bust(), P1, { type: 'cheat', cheat: 'nudge', die: 0, to: 1 })).toBeTruthy()
    const s = play(bust(), P1, { type: 'cheat', cheat: 'nudge', die: 0, to: 2 }, 20)
    expect(seat(s, 's1').raid).toMatchObject({ total: 17, bust: false })
  })

  it('a die turned to a third six earns no bonus', () => {
    let s = play(game(), P1, { type: 'throw', dice: 3 }, 6, 6, 5)
    s = play(s, P1, { type: 'cheat', cheat: 'nudge', die: 2, to: 6 }, 20)
    expect(seat(s, 's1').score).toBe(18)
  })

  it('works once an outing, and tells only those who beat the check', () => {
    // 8 + 5 = 13: Bram (15) and Ollie (20) notice
    const s = play(game({ npc: {} }), P1, { type: 'cheat', cheat: 'advantage' }, 8)
    expect(seat(s, 's2').alerts).toHaveLength(1)
    expect(s.dmAlerts).toHaveLength(1)
    expect(seat(s, 's1').raid.next).toBe('advantage')
    expect(refused(s, P1, { type: 'cheat', cheat: 'extra' })).toBeTruthy()
    const quiet = play(game(), P1, { type: 'cheat', cheat: 'advantage' }, 10)
    expect(seat(quiet, 's2').alerts).toHaveLength(0)
  })

  it('keeps outings, cheats and seat keys off everyone else\'s screens', () => {
    const s = bust()
    for (const v of [bronzeScreenView(s), bronzePlayerView(s, 's2')]) {
      // The exact list of what they hold, so nothing new reaches them by accident
      expect(Object.keys(v.board[0]!).sort()).toEqual(['avatar', 'done', 'id', 'last', 'name', 'npc', 'score', 'throws'])
      expect(v.feed.some(f => f.text.includes('threw'))).toBe(false)
      expect(JSON.stringify(v)).not.toContain('"t1"')
    }
    expect(bronzeDmView(s).seats[0]!.raid.bust).toBe(true)
    expect(JSON.stringify(bronzeDmView(s))).not.toContain('"t1"')
  })
})

describe('the pot', () => {
  it('takes gold or an item from players, and the DM can take it out', () => {
    let s = play(game(), P1, { type: 'pot', gold: 50 })
    s = play(s, P2, { type: 'pot', text: '  My magic   axe ' })
    expect(s.pot.map(p => [p.by, p.gold, p.text])).toEqual([['s1', 50, ''], ['s2', 0, 'My magic axe']])
    expect(refused(s, P1, { type: 'pot', text: ' ' })).toBeTruthy()
    s = play(s, DM, { type: 'remove-pot', entry: s.pot[0]!.id })
    expect(s.pot).toHaveLength(1)
  })
})
