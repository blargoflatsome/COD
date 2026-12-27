import { beforeEach, describe, expect, it } from 'vitest'
import { fakeStorage } from '../../tests/fakeStorage'
import { testSheet } from '../../tests/testSheet'
import type { SavedCharacter } from '../characters/roster'
import { blankCharacter } from '../tavern/character'
import srdLoot from '../dm/srdLoot.json'
import { sheetChanges, type ActionInput } from './actions'
import { CRAFT_TOOLS, itemPlan, magicPlan, OTHER_ITEM } from './craft'
import { checksFor, pitPayout, whyNot, type ActionId } from './rules'
import { createDowntimes, type DowntimeInput } from './store'

// Everyone has 14 in everything (+2) and a proficiency bonus of +3
const mods = (...list: [type: string, subType: string, name?: string][]) => ({
  modifiers: { race: list.map(([type, subType, name]) => ({ type, subType, friendlySubtypeName: name ?? subType, ...(name && { entityTypeId: 2103445194 }) })) },
})
const rogue = mods(['proficiency', 'sleight-of-hand'], ['proficiency', 'performance'], ['proficiency', 'stealth'], ['proficiency', 'arcana'], ['proficiency', 'dice-set', 'Dice Set'], ['proficiency', 'cooks-utensils', 'Cook\'s Utensils'])
const wizard = {
  ...rogue,
  currencies: { gp: 10_000 },
  classes: [{ id: 1, level: 5, definition: { name: 'Wizard', spellCastingAbilityId: 4 } }],
  classSpells: [{ characterClassId: 1, spells: [{ definition: { name: 'Shield', level: 1 }, prepared: true }, { definition: { name: 'Web', level: 2 }, prepared: true }, { definition: { name: 'Sleep', level: 1 } }] }],
}
const saved = (id: string, campaign: string, more: object): SavedCharacter => ({
  character: blankCharacter(id, id), campaign, sheet: testSheet(1, id, more), sheetAt: null, changes: null, error: null, addedAt: '',
})

let party: SavedCharacter[]
let dt: ReturnType<typeof createDowntimes>
let storage: ReturnType<typeof fakeStorage>
let ids: number
/** What the site's dice show next. */
let next: number[]
beforeEach(() => {
  ids = 0
  next = []
  party = [saved('Ava', 'c01', wizard), saved('Ben', 'c01', {}), saved('Cy', 'c02', {})]
  storage = fakeStorage(new Map())
  dt = createDowntimes({
    storage,
    characters: async () => party,
    newId: () => `id${String(++ids).padStart(4, '0')}`,
    dice: () => next.shift() ?? 1,
    now: () => new Date(2026, 0, 1, 0, 0, ids).toISOString(),
  })
})

/** Opens a downtime and gives back Ava's side of it. */
async function start(input: DowntimeInput = {}) {
  const d = await dt.open({ title: 'Rest', place: 'Neverwinter', campaign: 'c01', days: 14, ...input })
  const [ava, ben] = d.players
  const link = [d.id, ava!.token] as const
  return {
    id: d.id, ava: ava!, ben: ben!,
    view: () => dt.view(...link),
    act: async (input: ActionInput) => {
      await dt.act(...link, input)
      return (await dt.view(...link)).entries[0]!
    },
    finish: async (entry: string, input: object) => {
      await dt.finish(...link, entry, input)
      return (await dt.view(...link)).entries.find(e => e.id === entry)!
    },
    answer: (entry: string, input: object) => dt.answer(d.id, 'Ava', entry, input),
    undo: (entry: string) => dt.undo(d.id, 'Ava', entry),
  }
}
const elvish = { action: 'language', pick: 'Elvish', how: '1 book', note: 'A primer' }

describe('links', () => {
  it('goes to the campaign\'s characters, and shows only their own', async () => {
    const { id, ava, ben, act } = await start()
    expect([ava.characterId, ben.characterId]).toEqual(['Ava', 'Ben'])
    await act({ action: 'relax' })
    const theirs = await dt.view(id, ben.token)
    expect(theirs).toMatchObject({ name: 'Ben', left: 14, entries: [] })
    expect(JSON.stringify(theirs)).not.toContain('Ava')
    await expect(dt.view(id, 'wrong')).rejects.toThrow('This link isn\'t valid')
  })

  it('a character\'s page lists their downtimes, newest first, with their own time left', async () => {
    const first = await start({ title: 'First' })
    await first.act({ action: 'relax' })
    await dt.edit(first.id, { open: false })
    await start({ title: 'Second' })
    await start({ title: 'Theirs', campaign: 'c02' })
    expect((await dt.listFor('Ava')).map(d => [d.title, d.open, d.left])).toEqual([['Second', true, 14], ['First', false, (await first.view()).left]])
    expect(await dt.tokenOf(first.id, 'Ava')).toBe(first.ava.token)
    expect(await dt.tokenOf(first.id, 'Cy')).toBe('')
  })
})

describe('time', () => {
  it('a week is 7 days, and nothing goes over', async () => {
    const { act, view } = await start({ days: 8 })
    await act({ action: 'busk' })
    expect((await view()).left).toBe(1)
    await expect(act({ action: 'busk' })).rejects.toThrow('That takes 1 week, and you have 1 day left.')
    await act({ action: 'relax' })
    await expect(act({ action: 'relax' })).rejects.toThrow('no time left')
  })

  it('two taps at once can\'t spend the same day', async () => {
    const { act, view } = await start({ days: 1 })
    await Promise.allSettled([act({ action: 'relax' }), act({ action: 'relax' })])
    expect((await view()).left).toBeGreaterThanOrEqual(0)
  })

  it('two taps can\'t overspend, even when the earlier one saves last', async () => {
    const { id, ava, view } = await start({ days: 1 })
    // The first tap gets its time stamp, then its save hangs until the second tap is finished
    const setItem = storage.setItem
    let release = () => {}
    const held = new Promise<void>((r) => { release = r })
    let first = true
    storage.setItem = async (key, value) => {
      if (first) {
        first = false
        await held
      }
      return setItem(key, value)
    }
    const slow = dt.act(id, ava.token, { action: 'relax' })
    while (first) await Promise.resolve()
    await dt.act(id, ava.token, { action: 'relax' })
    release()
    await expect(slow).rejects.toThrow('same moment')
    expect((await view()).entries).toHaveLength(1)
  })

  it('shortened by the DM below what\'s used, it shows none left and still takes a scene', async () => {
    const { id, act, answer, view } = await start()
    await act({ action: 'busk' })
    await dt.edit(id, { days: 4 })
    expect((await view()).left).toBe(0)
    await expect(act({ action: 'relax' })).rejects.toThrow('You have no time left.')
    const scene = await act({ action: 'scene', note: 'Silas' })
    await answer(scene.id, { days: 0 })
    expect((await view()).entries[0]!.status).toBe('done')
  })

  it('stops when the DM closes it', async () => {
    const { id, act } = await start()
    await dt.edit(id, { open: false })
    await expect(act({ action: 'relax' })).rejects.toThrow('over')
  })
})

describe('training', () => {
  it('carries over to the next downtime until it\'s finished', async () => {
    const one = await start()
    expect(await one.act({ ...elvish, days: 14 })).toMatchObject({ days: 14, result: '2 weeks of 4 weeks done.' })
    const two = await start({ days: 20 })
    const [project] = (await two.view()).projects
    expect(project).toMatchObject({ name: 'Train Elvish', done: 14, need: 28 })
    // Only takes the days it still needs
    expect(await two.act({ action: 'language', project: project!.id, days: 20 })).toMatchObject({ days: 14, result: 'Train Elvish: finished!' })
    expect(await two.view()).toMatchObject({ left: 6, projects: [] })
    await expect(two.act({ ...elvish, days: 1 })).rejects.toThrow('already finished')
  })

  it.each<[string, ActionInput, string]>([
    ['no trainer or book', { ...elvish, how: undefined }, 'teaching you'],
    ['one trainer isn\'t enough for a skill', { action: 'skill', pick: 'History', how: '1 trainer', note: 'x' }, 'teaching you'],
    ['a skill they have', { action: 'skill', pick: 'Stealth', how: '2 trainers', note: 'x' }, 'from the list'],
    ['a tool they have', { action: 'tool', pick: 'dice set', how: '1 trainer', note: 'x' }, 'already have'],
    ['expertise without proficiency', { action: 'expertise', pick: 'History', how: '2 trainers', note: 'x' }, 'from the list'],
  ])('turns down %s', async (_, input, message) => {
    const { act } = await start()
    await expect(act({ days: 1, ...input })).rejects.toThrow(message)
  })

  it('raising an attribute waits for the DM, then carries on without asking again', async () => {
    const { act, answer, view } = await start({ days: 56 })
    const ask = await act({ action: 'attribute', pick: 'Strength', note: 'Lifting', days: 50 })
    expect(ask.status).toBe('waiting')
    expect((await view()).left).toBe(6)
    await answer(ask.id, { answer: 'Fine' })
    expect(await act({ action: 'attribute', project: ask.project!.id, days: 6 })).toMatchObject({ status: 'done', result: 'Raise Strength: finished!' })
  })

  it('an attribute can be raised again, but only one time at once', async () => {
    const { act, answer } = await start({ days: 120 })
    const first = await act({ action: 'attribute', pick: 'Strength', note: 'Lifting', days: 56 })
    await answer(first.id, { answer: 'Fine' })
    const second = await act({ action: 'attribute', pick: 'Strength', note: 'Lifting more', days: 7 })
    await answer(second.id, { answer: 'Fine' })
    await expect(act({ action: 'attribute', pick: 'Strength', note: 'Even more', days: 7 })).rejects.toThrow('already started')
  })
})

describe('who qualifies', () => {
  const sheet = (more: object) => testSheet(1, 'x', more)
  it.each<[ActionId, object, boolean]>([
    ['busk', {}, true],
    ['hustle', {}, false],
    ['hustle', mods(['proficiency', 'performance']), false],
    ['hustle', mods(['proficiency', 'performance'], ['proficiency', 'sleight-of-hand']), true],
    ['pickpocket', mods(['proficiency', 'performance']), false],
    ['robbery', mods(['proficiency', 'stealth']), false],
    ['robbery', rogue, true],
    ['gamble', rogue, true],
    ['gamble', mods(['proficiency', 'cooks-utensils', 'Cook\'s Utensils']), false],
    ['copy', wizard, true],
    ['copy', {}, false],
    ['scroll', wizard, true],
    ['scroll', { ...wizard, modifiers: {} }, false],
  ])('%s %#', (action, more, ok) => expect(whyNot(action, sheet(more)) === '').toBe(ok))

  it('half proficiency isn\'t proficiency', () => {
    expect(whyNot('pickpocket', sheet(mods(['half-proficiency', 'ability-checks'])))).not.toBe('')
  })

  it('a sheet saved before Downtimes asks for a refresh', () => {
    const { tools: _, attacks: __, spells: ___, ...old } = sheet(wizard)
    for (const a of ['job', 'gamble', 'pit', 'copy', 'scroll'] as const) expect(whyNot(a, old)).toContain('refresh')
    expect(whyNot('pickpocket', old)).toBe('')
  })

  it('tools use their own ability and the proficiency bonus', () => {
    const wise = { ...rogue, stats: [10, 10, 10, 10, 18, 10].map((value, i) => ({ id: i + 1, value })) }
    expect(checksFor('job', sheet(wise)).filter(c => !(c.id in sheet({}).skills))).toEqual([{ id: 'Cook\'s Utensils', name: 'Cook\'s Utensils', bonus: 7 }, { id: 'Dice Set', name: 'Dice Set', bonus: 7 }])
  })
})

describe('payouts', () => {
  // Ava's skills and tools here are all +5
  it.each<[string, ActionInput, number]>([
    ['busking below 10', { action: 'busk', dice: [4] }, 0],
    ['busking 10', { action: 'busk', dice: [5] }, 0.5],
    ['busking 21', { action: 'busk', dice: [16] }, 10],
    ['a job below 10', { action: 'job', pick: 'Dice Set', note: 'Dealer', dice: [1] }, 1],
    ['a job 15', { action: 'job', pick: 'stealth', note: 'Scout', dice: [10] }, 10],
    ['hustling: the lower of the two counts', { action: 'hustle', dice: [20, 12] }, 10],
    ['pick pocket 20', { action: 'pickpocket', dice: [15] }, 30],
    ['gambling won', { action: 'gamble', pick: 'Dice Set', dc: 20, dice: [15] }, 200],
    ['gambling lost', { action: 'gamble', pick: 'Dice Set', dc: 20, dice: [14] }, -200],
  ])('%s', async (_, input, gp) => {
    const { act } = await start()
    expect((await act(input)).gp).toBe(gp)
  })

  it('pit fights multiply the final payout', () => {
    expect([pitPayout(3, 'basic'), pitPayout(1, 'medium'), pitPayout(3, 'advanced'), pitPayout(0, 'advanced')]).toEqual([200, 100, 600, 0])
  })
})

describe('doing it several times', () => {
  it('spends each day, with its own roll, gold and Strike', async () => {
    const { act, view, undo } = await start()
    // 1 + 5 fails; 15 + 5 is 30 gp
    const e = await act({ action: 'pickpocket', times: 14, dice: [1, 1, ...Array(12).fill(15)] })
    expect(e).toMatchObject({ title: 'Pick Pocket × 14', days: 14, gp: 360, rolls: [] })
    expect(e.tries!.map(t => [t.gp, t.strike])).toEqual([[0, true], [0, true], ...Array(12).fill([30, false])])
    expect(await view()).toMatchObject({ left: 0, strikes: [{ place: 'Neverwinter', count: 2 }] })
    await undo(e.id)
    expect(await view()).toMatchObject({ left: 14, strikes: [], entries: [] })
  })

  it('pairs up a crime\'s two rolls', async () => {
    const { act } = await start()
    const e = await act({ action: 'hustle', times: 3, dice: [20, 1, 12, 20, 20, 20] })
    expect(e.tries!.map(t => [t.gp, t.strike])).toEqual([[0, true], [10, false], [15, false]])
  })

  it.each<[string, ActionInput, object]>([
    ['busking takes a week each', { action: 'busk', times: 2, dice: [5, 16] }, { days: 14, gp: 10.5, strike: null }],
    ['a day job', { action: 'job', pick: 'stealth', note: 'Scout', times: 2, dice: [1, 10] }, { days: 14, gp: 11 }],
    ['gambling adds up wins and losses', { action: 'gamble', pick: 'Dice Set', dc: 20, times: 3, dice: [15, 14, 14] }, { days: 3, gp: -200, strike: null }],
    ['relaxing', { action: 'relax', times: 3 }, { days: 3, gain: 'Take 3 Long Rests and remove 3 additional Exhaustion' }],
    ['a robbery is always one', { action: 'robbery', note: 'The crown', times: 3 }, { days: 1, title: 'Robbery' }],
  ])('%s', async (_, input, entry) => {
    const { act } = await start()
    expect(await act(input)).toMatchObject(entry)
  })

  it.each<[unknown, string]>([
    [15, 'That takes 2 weeks, 1 day, and you have 2 weeks left.'], [1e12, 'you have 2 weeks left'],
    [0, '1 or more'], [-1, '1 or more'], [1.5, '1 or more'], ['', '1 or more'], ['x', '1 or more'],
  ])('turns down %j times', async (times, message) => {
    const { act, view } = await start()
    await expect(act({ action: 'pickpocket', times })).rejects.toThrow(message)
    expect((await view()).entries).toEqual([])
  })

  it('needs a die for every roll when they use their own', async () => {
    const { act } = await start()
    await expect(act({ action: 'hustle', times: 2, dice: [10, 10, 10] })).rejects.toThrow('from 1 to 20')
  })

  it('the DM takes its Strikes off one at a time', async () => {
    const { act, view } = await start()
    await act({ action: 'pickpocket', times: 2, dice: [1, 1] })
    await dt.removeStrike('Ava', 'Neverwinter')
    expect((await view()).strikes).toEqual([{ place: 'Neverwinter', count: 1 }])
    await dt.removeStrike('Ava', 'Neverwinter')
    expect((await view()).strikes).toEqual([])
  })
})

describe('dice', () => {
  it('rolls on the server unless they type their own', async () => {
    const { act } = await start()
    next = [13]
    expect((await act({ action: 'busk' })).rolls).toEqual([{ name: 'Performance', natural: 13, bonus: 5, total: 18, dc: null, byHand: false }])
    expect((await act({ action: 'busk', dice: [4] })).rolls[0]).toMatchObject({ natural: 4, total: 9, byHand: true })
  })
  it.each([[[21]], [[0]], [[1.5]], [['5']], [[]], [[5, 5]], ['5']])('turns down %j', async (dice) => {
    const { act, view } = await start()
    await expect(act({ action: 'busk', dice })).rejects.toThrow('from 1 to 20')
    expect((await view()).left).toBe(14)
  })
})

describe('pit fights', () => {
  it('keep the DC secret until the Insight check or the fight tells', async () => {
    const { act, finish, view } = await start()
    next = [5, 6] // Insight 7 fails, DC is 5 + 6
    const e = await act({ action: 'pit', pick: 'basic' })
    expect(e).toMatchObject({ status: 'fight', pit: { known: false, dc: 0 } })
    expect(JSON.stringify(await view())).not.toContain('11')
    const done = await finish(e.id, { pick: 'Unarmed Strike', dice: [6, 5, 20] })
    expect(done).toMatchObject({ pit: { dc: 11 }, gp: 100, status: 'done' })
    await expect(finish(e.id, { pick: 'Unarmed Strike', dice: [20, 20, 20] })).rejects.toThrow('already done')
  })
  it('show the DC on a good Insight check, and no hits is an Exhaustion', async () => {
    const { act, finish } = await start()
    next = [13, 2, 2, 2, 2] // Insight 15, DC 18
    const e = await act({ action: 'pit', pick: 'advanced' })
    expect(e.pit).toMatchObject({ known: true, dc: 18 })
    expect(await finish(e.id, { pick: 'Unarmed Strike', dice: [1, 1, 1] })).toMatchObject({ gp: 0, result: expect.stringContaining('1 Exhaustion') })
  })
})

describe('strikes', () => {
  const caught = { action: 'pickpocket', dice: [1] }
  it('add up by place across downtimes, until the DM removes them', async () => {
    await (await start()).act(caught)
    await (await start({ place: 'Waterdeep' })).act(caught)
    const here = await start({ place: 'neverwinter ' })
    await here.act(caught)
    expect((await here.view()).strikes).toEqual([{ place: 'Neverwinter', count: 2 }, { place: 'Waterdeep', count: 1 }])
    await dt.removeStrike('Ava', 'Neverwinter')
    expect((await here.view()).strikes.map(s => s.count)).toEqual([1, 1])
  })
  it.each([[[1, 20]], [[20, 1]], [[1, 1]]])('hustling fails if either roll does, as one strike: %j', async (dice) => {
    const { act, view } = await start()
    expect(await act({ action: 'hustle', dice })).toMatchObject({ gp: 0 })
    expect((await view()).strikes).toEqual([{ place: 'Neverwinter', count: 1 }])
  })
  it('gambling only counts where it\'s a crime', async () => {
    const lose = { action: 'gamble', pick: 'Dice Set', dc: 30, dice: [1] }
    const legal = await start()
    await legal.act(lose)
    expect((await legal.view()).strikes).toEqual([])
    const crime = await start({ gamblingIsCrime: true })
    await crime.act(lose)
    expect((await crime.view()).strikes).toEqual([{ place: 'Neverwinter', count: 1 }])
  })
})

describe('asking the DM', () => {
  it('a robbery rolls once the DM allows it', async () => {
    const { act, answer, finish } = await start()
    const e = await act({ action: 'robbery', note: 'The crown' })
    await expect(finish(e.id, { dice: [20, 20] })).rejects.toThrow()
    await answer(e.id, { answer: 'It\'s in the vault' })
    expect(await finish(e.id, { dice: [15, 18] })).toMatchObject({ answer: 'It\'s in the vault', result: 'You got away with an item worth 200 gp.', strike: null })
  })
  it('a robbery allowed after the downtime is closed can still be rolled, but a pit fight can\'t go on', async () => {
    const { id, act, answer, finish } = await start()
    const robbery = await act({ action: 'robbery', note: 'The crown' })
    const fight = await act({ action: 'pit', pick: 'basic' })
    await dt.edit(id, { open: false })
    await answer(robbery.id, { answer: 'It\'s in the vault' })
    expect(await finish(robbery.id, { dice: [15, 18] })).toMatchObject({ status: 'done', result: 'You got away with an item worth 200 gp.' })
    await expect(finish(fight.id, { back: true })).rejects.toThrow('This downtime is over.')
  })
  it('a no gives the time back', async () => {
    const { act, answer, view } = await start()
    const e = await act({ action: 'gather', note: 'Who?', days: 3 })
    expect((await view()).left).toBe(11)
    await answer(e.id, { refuse: true })
    expect((await view()).left).toBe(14)
  })
  it('a scene takes the time the DM sets, if there is that much', async () => {
    const { act, answer, view } = await start()
    const e = await act({ action: 'scene', note: 'Silas' })
    await expect(answer(e.id, { days: 15 })).rejects.toThrow('2 weeks left')
    await answer(e.id, { days: 2 })
    expect((await view()).left).toBe(12)
  })
})

it('lists what to change on the sheet: net gold, items and finished training', async () => {
  const { act, view } = await start({ days: 40 })
  await act({ action: 'busk', dice: [5] })
  await act({ action: 'gamble', pick: 'Dice Set', dc: 10, dice: [20] })
  await act({ ...elvish, days: 28 })
  await act({ action: 'scroll', pick: 'Web', days: 1 })
  expect(sheetChanges((await view()).entries)).toEqual(['Take off 79.5 gp', 'Add Elvish'])
})

describe('gold', () => {
  const purse = (currencies: object, sheetAt: string | null = null) => {
    party[0] = { ...saved('Ava', 'c01', { ...wizard, currencies }), sheetAt }
  }
  const fireball = { action: 'copy', from: 'spellbook', pick: 'Fireball', level: 3 } // 150 gp
  const bet = { action: 'gamble', pick: 'Dice Set', dc: 13, dice: [1, 1, 1], times: 3 } // 50 gp each

  it('counts every coin', async () => {
    purse({ cp: 5, sp: 2, ep: 1, gp: 3, pp: 4 })
    expect((await (await start()).view()).gold).toBe(43.75)
  })

  it.each<[string, ActionInput]>([['copying a spell', fireball], ['scribing a scroll', { action: 'scroll', pick: 'Web', days: 1 }]])('%s needs its whole cost', async (_, input) => {
    const { act, view } = await start()
    purse({ gp: 99, sp: 9 })
    await expect(act(input)).rejects.toThrow('and you have 99.9 gp')
    expect((await view()).entries).toEqual([])
    purse({ gp: 150 })
    await act(input)
  })

  it('counts Downtime gold until the sheet is refreshed, and never twice', async () => {
    const { act, view } = await start()
    purse({ gp: 140 })
    await act({ action: 'pickpocket', dice: [5] }) // 10 gp
    await act(fireball)
    expect((await view()).gold).toBe(0)
    await expect(act({ ...fireball, pick: 'Haste' })).rejects.toThrow('you have 0 gp')
    // They took it off their sheet, then it was refreshed
    purse({ gp: 0 }, new Date(2026, 5, 1).toISOString())
    expect((await view()).gold).toBe(0)
  })

  it('a pit fight pays when it\'s fought, not when it was sized up', async () => {
    const { act, finish, view } = await start()
    const e = await act({ action: 'pit', pick: 'basic' })
    purse({ gp: 5 }, e.at)
    ids++
    await finish(e.id, { pick: 'Unarmed Strike', dice: [20, 20, 20] })
    expect((await view()).gold).toBe(205)
  })

  it('two taps can\'t spend the same gold', async () => {
    const { act, view } = await start()
    purse({ gp: 150 })
    await Promise.allSettled([act(fireball), act({ ...fireball, pick: 'Haste' })])
    expect((await view()).gold).toBeGreaterThanOrEqual(0)
  })

  it('gambling warns first when losing every time costs more than they have', async () => {
    const { act, view } = await start()
    purse({ gp: 149 })
    await expect(act(bet)).rejects.toThrow('you will gain an enemy')
    expect((await view()).entries).toEqual([])
    expect((await act({ ...bet, debt: true })).result).toBe('You won 0 of 3 times. In total you lost 150 gp. You\'re 1 gp in debt.')
    await expect(act(fireball)).rejects.toThrow('you owe 1 gp')
  })
  it('gambling doesn\'t warn when they can cover every loss', async () => {
    const { act } = await start()
    purse({ gp: 150 })
    expect((await act(bet)).result).toBe('You won 0 of 3 times. In total you lost 150 gp.')
  })
})

describe('undo', () => {
  it('gives back time, gold, strikes and training', async () => {
    const { act, undo, view } = await start()
    for (const input of [{ action: 'pickpocket', dice: [1] }, { ...elvish, days: 3 }, { action: 'busk', dice: [20] }]) {
      const e = await act(input)
      await undo(e.id)
    }
    expect(await view()).toMatchObject({ left: 14, strikes: [], projects: [], entries: [] })
  })
  it('takes the latest days of a project first', async () => {
    const { act, undo } = await start()
    const first = await act({ ...elvish, days: 1 })
    const second = await act({ action: 'language', project: first.project!.id, days: 1 })
    await expect(undo(first.id)).rejects.toThrow('later days')
    await undo(second.id)
    await undo(first.id)
  })
})

describe('transcribing', () => {
  it('copying costs 2 hours and 50 gp a level, and hours share a day', async () => {
    const { act, view } = await start()
    expect(await act({ action: 'copy', from: 'spellbook', pick: 'Fireball', level: 3 })).toMatchObject({ hours: 6, gp: -150 })
    await act({ action: 'copy', from: 'spellbook', pick: 'Alarm', level: 1 })
    expect((await view()).left).toBe(13)
    await act({ action: 'copy', from: 'own', pick: 'shield' })
    expect((await view()).left).toBe(12)
    await expect(act({ action: 'copy', from: 'spellbook', pick: 'Polymorph', level: 4 })).rejects.toThrow('1 to 3')
    await expect(act({ action: 'copy', from: 'spellbook', pick: 'Shield', level: 1 })).rejects.toThrow('already in your spellbook')
  })
  it('one hour is "1 hour"', async () => {
    const { act } = await start({ days: 1 })
    await act({ action: 'relax' })
    await expect(act({ action: 'copy', from: 'own', pick: 'Shield' })).rejects.toThrow('That takes 1 hour, and')
  })
  it('copying from a scroll is an Arcana check, DC 10 + the level', async () => {
    const { act } = await start()
    const alarm = { action: 'copy', from: 'scroll', pick: 'Alarm', level: 1 }
    expect((await act({ ...alarm, dice: [6] })).result).toBe('Alarm is copied into your spellbook. The scroll is destroyed.')
    expect((await act({ ...alarm, dice: [5] })).result).toBe('You couldn\'t copy Alarm. The scroll is destroyed.')
  })
  it('scribing uses a prepared spell and carries over', async () => {
    const { act, view } = await start({ days: 2 })
    await expect(act({ action: 'scroll', pick: 'Sleep', days: 1 })).rejects.toThrow('Pick a spell')
    expect(await act({ action: 'scroll', pick: 'Web', days: 2 })).toMatchObject({ gp: -100, result: '2 days of 3 days done.' })
    expect((await view()).projects).toMatchObject([{ name: 'Scroll of Web', done: 2, need: 3 }])
  })
})

describe('crafting', () => {
  const smith = (gp = 1000, more: Parameters<typeof mods> = [['proficiency', 'arcana']]) => {
    party[0] = saved('Ava', 'c01', { ...mods(['proficiency', 'smiths-tools', 'Smith\'s Tools'], ['proficiency', 'herbalism-kit', 'Herbalism Kit'], ...more), currencies: { gp } })
  }
  const sword = { action: 'craft', pick: 'Smith\'s Tools', item: 'Longsword', days: 9 }
  const armor = { action: 'magic', pick: 'Smith\'s Tools', name: '+1 Plate', rarity: 'rare', price: 1500, days: 10 }

  it('every listed item costs what the SRD says', () => {
    const prices = new Map(srdLoot.map(i => [i.name, i.value]))
    const inGold = (value: string) => Number(value.split(' ')[0]!.replaceAll(',', '')) * { GP: 1, SP: 0.1, CP: 0.01 }[value.split(' ')[1] as 'GP']
    // Open5e has no Arcane Focus
    const wrong = CRAFT_TOOLS.flatMap(t => t.items).filter(i => !i.name.startsWith('Arcane Focus') && Math.abs(inGold(prices.get(i.name) ?? '0 GP') - i.price) > 0.001)
    expect(wrong).toEqual([])
  })

  it.each([
    ['Plate Armor', itemPlan(1500, false), { days: 150, gp: 750 }],
    ['a Heavy Crossbow', itemPlan(50, false), { days: 5, gp: 25 }],
    ['a Longsword, with part of a day', itemPlan(15, false), { days: 2, gp: 7.5 }],
    ['a Bucket, rounded down to a copper', itemPlan(0.05, false), { days: 1, gp: 0.02 }],
    ['a Heavy Crossbow with help', itemPlan(50, true), { days: 3, gp: 25 }],
    ['a rare item', magicPlan('rare', false, false), { days: 50, gp: 2000 }],
    ['a common potion', magicPlan('common', true, false), { days: 3, gp: 25 }],
    ['a rare potion with help', magicPlan('rare', true, true), { days: 13, gp: 1000 }],
  ])('takes the time and raw materials for %s', (_, plan, expected) => {
    expect(plan).toEqual(expected)
  })

  it('uses the raw materials they have, and buys the rest', async () => {
    smith()
    const { act, view } = await start()
    expect(await act({ ...sword, have: 5 })).toMatchObject({ days: 2, gp: -2.5, used: '5 gp of Blacksmith Raw Materials', result: 'Craft Longsword: finished!' })
    expect(sheetChanges((await view()).entries)).toEqual(['Take off 2.5 gp', 'Take off 5 gp of Blacksmith Raw Materials', 'Add Longsword'])
    // More than it takes: only what's needed is used
    expect(await act({ ...sword, have: 50 })).toMatchObject({ gp: 0, used: '7.5 gp of Blacksmith Raw Materials' })
  })

  it('carries on without paying again', async () => {
    smith()
    const { act, view } = await start()
    await act({ ...sword, item: 'Chain Mail', days: 3 })
    const [chain] = (await view()).projects
    expect(chain).toMatchObject({ done: 3, need: 8 })
    expect(await act({ action: 'craft', project: chain!.id, days: 5 })).toMatchObject({ gp: 0, gain: 'Add Chain Mail' })
  })

  it('needs raw materials: found, or gold to buy them', async () => {
    smith(0)
    const { act } = await start()
    await expect(act({ ...sword, have: 5 })).rejects.toThrow('That costs 2.5 gp')
    expect(await act({ ...sword, have: 7.5 })).toMatchObject({ status: 'done' })
  })

  it.each<[string, ActionInput]>([
    ['a magic item', armor],
    ['an item that isn\'t listed', { ...sword, item: OTHER_ITEM, name: 'Shield', price: 10 }],
  ])('%s waits for the DM, and a no gives back time, gold and materials', async (_, input) => {
    smith(5000)
    const { act, answer, view } = await start()
    const e = await act({ ...input, have: 1 })
    expect(e).toMatchObject({ status: 'waiting', gain: '' })
    expect((await view()).gold).toBeLessThan(5000)
    await answer(e.id, { refuse: true })
    expect(await view()).toMatchObject({ gold: 5000, left: 14, projects: [] })
    expect(sheetChanges((await view()).entries)).toEqual([])
  })

  it('a magic item also costs the normal item it\'s made from, and carries on once allowed', async () => {
    smith(5000)
    const { act, answer, view } = await start()
    const e = await act(armor)
    expect(e.gp).toBe(-3500)
    await answer(e.id, {})
    expect((await view()).projects).toMatchObject([{ name: 'Craft +1 Plate', done: 10, need: 50, waiting: false }])
  })

  it('brews several potions, a day and 25 gp each', async () => {
    smith()
    const { act } = await start()
    expect(await act({ action: 'brew', times: 3 })).toMatchObject({ days: 3, gp: -75, gain: 'Add 3 Potions of Healing' })
  })

  it.each<[string, ActionInput, string]>([
    ['a tool they aren\'t proficient with', { ...sword, pick: 'Cook\'s Utensils' }, 'Pick a tool'],
    ['an item the tool can\'t make', { ...sword, item: 'Rations' }, 'Pick what to make'],
    ['no price', { ...sword, item: OTHER_ITEM, name: 'Shield' }, 'what it costs'],
    ['less than nothing', { ...sword, have: -5 }, 'already have'],
    ['no rarity', { ...armor, rarity: 'toString' }, 'how rare'],
  ])('turns down %s', async (_, input, message) => {
    smith(5000)
    const { act } = await start()
    await expect(act(input)).rejects.toThrow(message)
  })

  it('needs the proficiencies', () => {
    smith(0, [])
    const sheet = party[0]!.sheet!
    expect(whyNot('magic', sheet)).toContain('Arcana')
    expect([whyNot('craft', sheet), whyNot('brew', sheet), whyNot('assist', sheet)]).toEqual(['', '', ''])
    const nobody = party[1]!.sheet!
    expect([whyNot('craft', nobody), whyNot('brew', nobody), whyNot('assist', nobody)].every(Boolean)).toBe(true)
  })
})

describe('the DM\'s list', () => {
  it('won\'t delete a downtime with actions in it', async () => {
    const { id, act, undo } = await start()
    const e = await act({ action: 'relax' })
    await expect(dt.remove(id)).rejects.toThrow('Close it')
    await undo(e.id)
    await dt.remove(id)
    expect(await dt.list()).toEqual([])
  })
  it('gives a link to someone who joins later, and keeps the old ones', async () => {
    const { id, ava } = await start()
    party.push(saved('Dee', 'c01', {}))
    await dt.edit(id, { days: 20 })
    const [d] = await dt.list()
    expect(d!.players.map(p => p.name)).toEqual(['Ava', 'Ben', 'Dee'])
    expect(d!.players[0]!.token).toBe(ava.token)
  })
})
