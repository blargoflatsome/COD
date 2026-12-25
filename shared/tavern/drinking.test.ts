import { describe, expect, it } from 'vitest'
import { applyDrinking, joinDrinking, startDrinking, stageFor, type DrinkingState } from './drinking'
import type { Actor } from './table'
import { playerView, screenView } from './views'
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

  it('NPCs drink on their own once every player has', () => {
    let s = game('ale', true)
    s = play(s, DM, { type: 'start-round' })
    expect(seat(s, 's3').drank).toBe(false)
    s = play(s, P1, { type: 'drink' }, 20)
    expect(seat(s, 's3').drank).toBe(false)
    s = play(s, P2, { type: 'drink' }, 20, 1)
    expect(seat(s, 's3')).toMatchObject({ drank: true, ds: 2 })
    expect(s.phase).toBe('between')
  })

  it('NPCs drink before a player whose toast went well', () => {
    let s = game('ale', true)
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'toast' }, 20)
    s = play(s, P2, { type: 'drink' }, 20, 20)
    expect(seat(s, 's3').drank).toBe(true)
    expect(s.phase).toBe('round')
    s = play(s, P1, { type: 'drink' }, 20)
    expect(s.phase).toBe('between')
  })

  it('NPCs drink straight away when the DM skips the last player', () => {
    let s = game('ale', true)
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'drink' }, 20)
    s = play(s, DM, { type: 'skip', seat: 's2' }, 20)
    expect(seat(s, 's3').drank).toBe(true)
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

  it.each([[8, true], [20, false]])('marks in the DM\'s log whether anyone noticed (rolled %i)', (roll, caught) => {
    const line = play(game('ale', true), P1, { type: 'cheat', cheat: 'pour' }, roll, 1).log.at(-1)!
    expect(line.cheats).toEqual([{ text: expect.any(String), caught }])
    expect(line.text).toContain(line.cheats![0]!.text)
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

  it('the shared screen gets only what the whole table can see', () => {
    let s = game('liquor', true)
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'drink' }, 2, 12)
    Object.assign(seat(s, 's1'), { ds: 5, lie: 0, prompt: 'SECRET prompt', mug: { spiked: true, watered: false }, alerts: [{ id: 901, text: 'SECRET alert' }] })
    s.dmAlerts.push({ id: 902, text: 'SECRET DM alert' })
    s.log.push({ id: 903, round: 1, text: 'SECRET log' })
    s.vote = { by: 's1', drink: 'ale', votes: { s1: true } }

    const view = screenView(s)
    // The exact list of what it holds, so nothing new reaches it by accident
    expect(Object.keys(view).sort()).toEqual(['board', 'drink', 'feed', 'game', 'kind', 'lastVote', 'phase', 'result', 'round', 'title', 'vote'])
    expect(Object.keys(view.board[0]!).sort()).toEqual(['avatar', 'distracted', 'drank', 'id', 'look', 'name', 'npc', 'offers', 'order', 'out', 'passedOut', 'results', 'sips', 'skipped'])
    expect(view.board[0]!.look).toBe(0)
    expect(view.vote).toEqual({ by: 's1', drink: 'ale', voted: ['s1'], voters: ['s1', 's2', 's3'] })
    expect(JSON.stringify(view)).not.toMatch(/SECRET|"(ds|lie|mug|token|character)"/)
  })

  it('an RP prompt comes only on reaching a new stage', () => {
    let s = game('ale', false, ['Compliment someone.'])
    seat(s, 's1').ds = 2
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'drink' }, 2) // 2 → 3, same stage
    expect(seat(s, 's1').prompt).toBeNull()
  })
})

const P3: Actor = { role: 'player', seat: 's3' }
const cara = { name: 'Cara', con: 0, sleight: 0, deception: 0, performance: 0, passivePerception: 10, passiveInsight: 10 }

// Tami (s1), Bram (s2) and Cara (s3), all joined
function three(drink = 'liquor'): DrinkingState {
  let s = startDrinking({ drink, characters: [tami, bram, cara] })!
  s = joinDrinking(s, { seat: 's1', character: tami }, 't1').state!
  s = joinDrinking(s, { seat: 's2', character: bram }, 't2').state!
  s = joinDrinking(s, { seat: 's3', character: cara }, 't3').state!
  return s
}

describe('chug it', () => {
  it('two saves at once, once a game; both kept down shakes everyone else and drops your penalties', () => {
    let s = three()
    seat(s, 's1').ds = 5
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'drink', chug: true }, 20, 20)
    expect(seat(s, 's1')).toMatchObject({ sips: 2, results: [true, true], chugged: true, ignorePenaltyNext: true })
    expect(seat(s, 's2').disadvantageNext).toBe(true)
    expect(seat(s, 's3').disadvantageNext).toBe(true)
    s = play(s, P2, { type: 'drink' }, 2, 20) // disadvantage keeps the 2
    expect(seat(s, 's2').lastSave).toMatchObject({ edge: 'disadvantage', natural: 2 })
    s = play(s, P3, { type: 'drink' }, 2, 20)
    s = play(s, DM, { type: 'start-round' })
    expect(applyDrinking(s, P1, { type: 'drink', chug: true }, dice(20, 20)).error).toMatch(/once a game/)
    s = play(s, P1, { type: 'drink' }, 10) // 10 + 2, no −2 penalty: 12
    expect(seat(s, 's1').lastSave).toMatchObject({ penalty: 0, total: 12 })
  })

  it('a chug stops after the first save if it knocks you out', () => {
    let s = three()
    seat(s, 's1').ds = 9
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'drink', chug: true }, 2, 2) // Poisoned: two dice
    expect(seat(s, 's1').sips).toBe(1)
  })
})

describe('buying a round', () => {
  it('a refused round changes nothing', () => {
    let s = three()
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'buy', targets: ['s2', 's3'] })
    expect(applyDrinking(s, P1, { type: 'buy', targets: ['s2'] }, dice()).error).toMatch(/already bought/)
    s = play(s, P2, { type: 'answer', from: 's1', accept: false })
    expect(seat(s, 's2')).toMatchObject({ offers: [], sips: 0, chugged: false })
  })

  it('accepting is a free chug; failing it gives the buyer advantage', () => {
    let s = three()
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'buy', targets: ['s2'] })
    s = play(s, P2, { type: 'answer', from: 's1', accept: true }, 20, 2)
    expect(seat(s, 's2')).toMatchObject({ sips: 2, chugged: false, drank: true })
    expect(seat(s, 's1').advantageNext).toBe(true)
  })

  it('the round waits for answers', () => {
    let s = three()
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'buy', targets: ['s3'] })
    s = play(s, P1, { type: 'drink' }, 20)
    s = play(s, P2, { type: 'drink' }, 20)
    s = play(s, P3, { type: 'drink' }, 20)
    expect(s.phase).toBe('round')
    s = play(s, P3, { type: 'answer', from: 's1', accept: false })
    expect(s.phase).toBe('between')
  })

  it('the DM answers for NPCs', () => {
    let s = game('ale', true)
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'buy', targets: ['s3'] })
    expect(s.dmAlerts.at(-1)!.text).toMatch(/Ollie a round/)
    s = play(s, DM, { type: 'npc-answer', seat: 's3', from: 's1', accept: true }, 20, 20)
    expect(seat(s, 's3').sips).toBe(2)
  })
})

describe('toasts', () => {
  it('a good toast drinks last; a bad one drinks first', () => {
    let s = three()
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'toast' }, 11) // 11 + 1 = 12: good
    expect(applyDrinking(s, P1, { type: 'drink' }, dice(20)).error).toMatch(/last/)
    s = play(s, P2, { type: 'toast' }, 2) // bad
    expect(applyDrinking(s, P3, { type: 'drink' }, dice(20)).error).toMatch(/Bram drinks first/)
    s = play(s, P2, { type: 'drink' }, 20)
    s = play(s, P3, { type: 'drink' }, 20)
    s = play(s, P1, { type: 'drink' }, 20)
    expect(s.phase).toBe('between')
    s = play(s, DM, { type: 'start-round' })
    expect(applyDrinking(s, P1, { type: 'toast' }, dice(20)).error).toMatch(/once a game/)
  })
})

describe('drink votes', () => {
  it('majority wins between rounds; a tie changes nothing', () => {
    let s = three('ale')
    s = play(s, DM, { type: 'start-round' })
    expect(applyDrinking(s, P1, { type: 'call-vote', drink: 'moonshine' }, dice()).error).toMatch(/between rounds/)
    s = play(s, P1, { type: 'drink' }, 20)
    s = play(s, P2, { type: 'drink' }, 20)
    s = play(s, P3, { type: 'drink' }, 20)
    s = play(s, P1, { type: 'call-vote', drink: 'moonshine' })
    expect(applyDrinking(s, DM, { type: 'start-round' }, dice()).error).toMatch(/vote/)
    s = play(s, P2, { type: 'vote', yes: true })
    s = play(s, P3, { type: 'vote', yes: false })
    expect(s).toMatchObject({ drink: 'moonshine', vote: null, lastVote: { yes: 2, no: 1, passed: true } })
    s = play(s, P2, { type: 'call-vote', drink: 'ale' })
    s = play(s, P1, { type: 'vote', yes: false })
    s = play(s, DM, { type: 'close-vote' })
    expect(s).toMatchObject({ drink: 'moonshine', lastVote: { yes: 1, no: 1, passed: false } })
  })

  it('players who vomited still vote; passed out ones can do nothing', () => {
    let s = three('ale')
    seat(s, 's2').ds = 10
    seat(s, 's3').ds = 11
    s.phase = 'between'
    s = play(s, P2, { type: 'call-vote', drink: 'liquor' })
    expect(applyDrinking(s, P3, { type: 'vote', yes: true }, dice()).error).toMatch(/passed out/)
    s = play(s, P1, { type: 'vote', yes: true })
    expect(s.drink).toBe('liquor')
  })
})

describe('new cheats', () => {
  it('a spiked mug gives disadvantage, and swapping passes it on', () => {
    let s = three()
    s = play(s, P1, { type: 'cheat', cheat: 'spike', target: 's2' }, 20)
    expect(seat(s, 's2').mug.spiked).toBe(true)
    s = play(s, P2, { type: 'cheat', cheat: 'swap', target: 's3' }, 1) // caught, but works anyway
    expect(seat(s, 's3').mug.spiked).toBe(true)
    expect(seat(s, 's2').mug.spiked).toBe(false)
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P3, { type: 'drink' }, 18, 4)
    expect(seat(s, 's3').lastSave).toMatchObject({ edge: 'disadvantage', natural: 4 })
  })

  it('a watered mug drinks one step weaker', () => {
    let s = three('moonshine')
    s = play(s, P1, { type: 'cheat', cheat: 'water' }, 20)
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'drink' }, 12) // 14 fails Moonshine's 17 but meets Liquor's 14
    expect(seat(s, 's1').lastSave).toMatchObject({ drink: 'liquor', passed: true })
    expect(applyDrinking(three('ale'), P1, { type: 'cheat', cheat: 'water' }, dice(20)).error).toMatch(/Ale/)
  })

  it('a distraction works only if nobody sees through it', () => {
    let s = three()
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P3, { type: 'cheat', cheat: 'distract', target: 's1' }, 5) // 5 against Insight 11 and 14
    expect(seat(s, 's1').drank).toBe(false)
    expect(seat(s, 's3').alerts.at(-1)!.text).toMatch(/saw through/)
    s = play(s, P1, { type: 'cheat', cheat: 'distract', target: 's2' }, 20) // 21 beats Cara's 10
    expect(seat(s, 's2')).toMatchObject({ drank: true, distracted: true, sips: 0 })
  })

  it('after vomiting, only social moves are left', () => {
    let s = three()
    seat(s, 's1').ds = 10
    s = play(s, DM, { type: 'start-round' })
    expect(applyDrinking(s, P1, { type: 'cheat', cheat: 'pour' }, dice(20, 1)).error).toMatch(/social/)
    expect(applyDrinking(s, P1, { type: 'toast' }, dice(20)).error).toBeTruthy()
    s = play(s, P1, { type: 'buy', targets: ['s2'] })
    s = play(s, P1, { type: 'cheat', cheat: 'distract', target: 's3' }, 20)
    expect(seat(s, 's3').distracted).toBe(true)
  })
})

describe('looks', () => {
  it('a player\'s look comes with them, and party members remember who they are', () => {
    let s = startDrinking({ characters: [{ id: 'p-tami', ...tami }, bram] })!
    s = joinDrinking(s, { seat: 's1', character: { ...tami, avatar: { species: 'dragonborn', cls: 'sorcerer', skin: 2, hair: 0 } } }, 't1').state!
    expect(seat(s, 's1')).toMatchObject({ partyId: 'p-tami', character: { avatar: { species: 'dragonborn', cls: 'sorcerer', skin: 2 } } })
  })
})

describe('poison traits', () => {
  it('advantage against poison rolls every drink save with advantage; immunity never rolls', () => {
    let s = startDrinking({ drink: 'goblins-hootch', characters: [{ ...tami, poisonAdvantage: true }, { ...bram, poisonImmune: true }] })!
    s = joinDrinking(s, { seat: 's1', character: { ...tami, poisonAdvantage: true } }, 't1').state!
    s = joinDrinking(s, { seat: 's2', character: { ...bram, poisonImmune: true } }, 't2').state!
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'drink' }, 3, 18)
    expect(seat(s, 's1').lastSave).toMatchObject({ edge: 'advantage', natural: 18 })
    s = play(s, P2, { type: 'drink' })
    expect(seat(s, 's2')).toMatchObject({ ds: 0, results: [true] })
  })
})

describe('chug it feedback', () => {
  it('keeps both saves and whether both stayed down', () => {
    let s = game('ale')
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'drink', chug: true }, 15, 3)
    const c = seat(s, 's1').lastChug!
    expect(c.saves.map(x => x.natural)).toEqual([15, 3])
    expect(c.keptBoth).toBe(false)
    s = play(s, P2, { type: 'drink' }, 20)
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'drink' }, 20)
    expect(seat(s, 's1').lastChug).toBeNull()
  })
})

describe('the DM edits a character', () => {
  it('sets numbers, Drunk Score and the next save, without a prompt', () => {
    let s = game('ale', false, ['Sing'])
    s = play(s, DM, { type: 'edit-seat', seat: 's1', ds: 6, numbers: { con: 5, sleight: 99 }, next: 'advantage' })
    const t = seat(s, 's1')
    expect(t).toMatchObject({ ds: 6, advantageNext: true, disadvantageNext: false, prompt: null })
    expect(t.character).toMatchObject({ name: 'Tami', con: 5, sleight: 20, deception: 3 })
  })

  it('a Drunk Score of 10 puts them out and can end the game', () => {
    let s = game('ale')
    s = play(s, DM, { type: 'start-round' })
    s = play(s, P1, { type: 'drink' }, 20)
    s = play(s, DM, { type: 'edit-seat', seat: 's2', ds: 10 })
    expect(s.result).toEqual({ winners: ['s1'], allLost: false, ended: false })
  })

  it('players can\'t edit', () => {
    expect(applyDrinking(game(), P1, { type: 'edit-seat', seat: 's1', ds: 0 }, dice()).error).toBeTruthy()
  })
})

describe('the DM cheats for an NPC', () => {
  it('the cheat works, its result goes to the DM, and players who catch it are told', () => {
    let s = game('ale', true)
    s = play(s, DM, { type: 'npc-cheat', seat: 's3', cheat: 'spike', target: 's1' }, 1) // 1 + 0: both catch it
    expect(seat(s, 's1').mug.spiked).toBe(true)
    expect(s.dmAlerts.map(a => a.text)).toEqual(['Ollie: You spike Tami\'s mug. Disadvantage on their next Con save. (Sleight of Hand: 1)'])
    expect(seat(s, 's2').alerts.map(a => a.text)).toEqual(['You caught Ollie spiking Tami\'s mug.'])
    expect(applyDrinking(s, DM, { type: 'npc-cheat', seat: 's3', cheat: 'spike', target: 's2' }, dice(20)).error).toMatch(/once/)
  })

  it('an NPC can fake a stage and drop the lie', () => {
    let s = game('ale', true)
    s = play(s, DM, { type: 'npc-cheat', seat: 's3', cheat: 'fake', skill: 'deception', stage: 2 }, 20)
    expect(playerView(s, 's1').board.find(b => b.id === 's3')!.look).toBe(2)
    s = play(s, DM, { type: 'npc-drop-lie', seat: 's3' })
    expect(seat(s, 's3').lie).toBeNull()
  })

  it('only for NPCs, and players can\'t do it', () => {
    let s = game('ale', true)
    expect(applyDrinking(s, DM, { type: 'npc-cheat', seat: 's1', cheat: 'pour' }, dice(20, 1)).error).toMatch(/NPC/)
    expect(applyDrinking(s, P1, { type: 'npc-cheat', seat: 's3', cheat: 'pour' }, dice(20, 1)).error).toBeTruthy()
    s = play(s, DM, { type: 'end' })
    expect(applyDrinking(s, DM, { type: 'npc-cheat', seat: 's3', cheat: 'pour' }, dice(20, 1)).error).toMatch(/over/)
  })
})
