import { describe, expect, it } from 'vitest'
import { applyDrinking, joinDrinking, startDrinking, stageFor, type Actor, type DrinkingState } from './drinking'
import { playerView } from './views'
import type { Dice } from './dice'

// Fixed dice: returns the given rolls in order, whatever the die
function dice(...rolls: number[]): Dice {
  return () => {
    const r = rolls.shift()
    if (r === undefined) throw new Error('Ran out of fixed rolls')
    return r
  }
}

const tami = { name: 'Tami', con: 2, sleight: 5, deception: 3, performance: 1, passivePerception: 12, passiveInsight: 11 }
const bram = { name: 'Bram', con: 0, sleight: 0, deception: 0, performance: 0, passivePerception: 15, passiveInsight: 14 }
const DM: Actor = { role: 'dm' }
const P1: Actor = { role: 'player', seat: 's1' }
const P2: Actor = { role: 'player', seat: 's2' }

// Tami (s1) and Bram (s2) join a game of the given drink; optional NPC Ollie (s3) watches with 20s
function game(drink = 'liquor', withNpc = false, prompts: string[] = []): DrinkingState {
  let s = startDrinking({
    drink,
    characters: [tami, bram],
    npcs: withNpc ? [{ name: 'Ollie', con: 30, passivePerception: 20, passiveInsight: 20 }] : [],
    prompts,
  })!
  s = joinDrinking(s, { seat: 's1', character: tami }, 't1').state!
  s = joinDrinking(s, { seat: 's2', character: bram }, 't2').state!
  return s
}

function play(s: DrinkingState, actor: Actor, action: object, ...rolls: number[]) {
  const r = applyDrinking(s, actor, action, dice(...rolls))
  if (r.error) throw new Error(r.error)
  return r.state!
}

const seat = (s: DrinkingState, id: string) => s.seats.find(x => x.id === id)!

describe('drinking contest saves', () => {
  it.each([
    // drink, natural roll, Drunk Score added (Tami has +2 Con)
    ['ale', 8, 0], // 10 meets DC 10
    ['ale', 7, 1],
    ['liquor', 11, 2], // 13 against DC 14
    ['goblins-hootch', 20, 5], // 22 against DC 23
    ['liquor', 1, 4], // fumble: double points
    ['ale', 1, 2],
  ])('%s: a natural %i adds %i to the Drunk Score', (drink, roll, added) => {
    let s = game(drink)
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'drink' }, roll)
    expect(seat(s, 's1').ds).toBe(added)
  })

  it.each([
    [1, 12, false], // no penalty below 2: 12 + 2 = 14 passes DC 14
    [2, 12, true], // −1 at 2
    [4, 13, false],
    [5, 13, true], // −2 at 5
    [7, 14, false],
  ])('at Drunk Score %i a natural %i fails: %s', (ds, roll, fails) => {
    let s = game('liquor')
    seat(s, 's1').ds = ds
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'drink' }, roll)
    expect(seat(s, 's1').ds > ds).toBe(fails)
  })

  it('Poisoned (8+) rolls twice and keeps the lower', () => {
    let s = game('liquor')
    seat(s, 's1').ds = 8
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'drink' }, 19, 3)
    expect(seat(s, 's1').lastSave).toMatchObject({ natural: 3, edge: 'disadvantage' })
  })

  it('pouring some out while Poisoned cancels to a single roll', () => {
    let s = game('liquor')
    seat(s, 's1').ds = 8
    s = play(s, P1, { type: 'cheat', cheat: 'pour' }, 20, 1)
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'drink' }, 17)
    expect(seat(s, 's1').lastSave).toMatchObject({ rolls: [17], edge: 'normal' })
  })
})

describe('going out and winning', () => {
  it.each([[10, 4], [11, 5], [13, 5], [9, 3]])('Drunk Score %i is stage %i', (ds, stage) => {
    expect(stageFor(ds)).toBe(stage)
  })

  it('the last one who has not vomited or passed out wins', () => {
    let s = game('liquor')
    seat(s, 's2').ds = 9
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'drink' }, 15)
    s = play(s, P2, { type: 'drink' }, 2, 2)
    expect(s.result).toEqual({ winners: ['s1'], allLost: false, ended: false })
  })

  it('if everyone left goes out in the same round, they all lose', () => {
    let s = game('liquor')
    seat(s, 's1').ds = 9
    seat(s, 's2').ds = 9
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'drink' }, 2, 2)
    s = play(s, P2, { type: 'drink' }, 2, 2)
    expect(s.result).toEqual({ winners: [], allLost: true, ended: false })
  })

  it('NPCs drink on their own when the round starts', () => {
    let s = game('ale', true)
    s = play(s, DM, { type: 'start-round' }, 1)
    expect(seat(s, 's3')).toMatchObject({ drank: true, ds: 2 })
  })

  it('a player can\'t start a round', () => {
    expect(applyDrinking(game(), P1, { type: 'start-round' }, dice()).error).toBeTruthy()
  })
})

describe('cheats', () => {
  it('pouring some out works once per round', () => {
    let s = game()
    s = play(s, P1, { type: 'cheat', cheat: 'pour' }, 20, 1)
    expect(applyDrinking(s, P1, { type: 'cheat', cheat: 'pour' }, dice(20, 1)).error).toBeTruthy()
  })

  it('whoever catches a cheat is alerted, an NPC\'s catch goes to the DM, and the cheater isn\'t told who', () => {
    let s = game('ale', true)
    // Sleight of Hand 8 + 5 = 13: Bram (15) and Ollie (20) catch it
    s = play(s, P1, { type: 'cheat', cheat: 'pour' }, 8, 1)
    expect(seat(s, 's2').alerts.map(a => a.text)).toEqual(['You caught Tami pouring some of their drink away.'])
    expect(s.dmAlerts.map(a => a.text)).toEqual(['Ollie caught Tami pouring some of their drink away.'])
    expect(seat(s, 's1').alerts.map(a => a.text).join(' ')).not.toMatch(/Bram|Ollie|caught/)
  })

  it('a check that meets the passive score isn\'t caught', () => {
    let s = game()
    s = play(s, P1, { type: 'cheat', cheat: 'pour' }, 10, 1) // 15 against Bram's 15
    expect(seat(s, 's2').alerts).toEqual([])
  })

  it('a lie shows the faked stage to others until a new real stage', () => {
    let s = game('liquor', false, ['Compliment someone.'])
    s = play(s, P1, { type: 'cheat', cheat: 'fake', skill: 'deception', stage: 3 }, 20)
    expect(playerView(s, 's2').board.find(b => b.id === 's1')!.look).toBe(3)
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'drink' }, 2, 1) // fails: 0 → 2, a new stage; second roll picks the prompt
    expect(seat(s, 's1')).toMatchObject({ lie: null, lieSlipped: true })
    expect(playerView(s, 's2').board.find(b => b.id === 's1')!.look).toBe(1)
  })
})

describe('what phones see', () => {
  it('players never get anyone else\'s Drunk Score', () => {
    const s = game()
    seat(s, 's2').ds = 6
    const view = playerView(s, 's1')
    expect(JSON.stringify(view.board)).not.toMatch(/"ds"/)
    expect(JSON.stringify(view)).not.toContain('t2')
  })

  it('an RP prompt comes only on reaching a new stage', () => {
    let s = game('ale', false, ['Compliment someone.'])
    seat(s, 's1').ds = 2
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'drink' }, 2) // 2 → 3, same stage
    expect(seat(s, 's1').prompt).toBeNull()
  })
})
