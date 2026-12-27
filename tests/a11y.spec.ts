import { test, expect, type Browser, type Locator, type Page, type Route } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import type { PlayerHome } from '../shared/characters/links'
import type { SavedCharacter } from '../shared/characters/roster'
import type { DrugError } from '../shared/dm/drugs'
import { createDrugTracker } from '../shared/dm/drugStore'
import type { DmError } from '../shared/dm/error'
import { createLists } from '../shared/dm/lists'
import { createOwnLoot, createOwnProfiles } from '../shared/dm/ownLoot'
import { createOwnSpells } from '../shared/dm/ownSpells'
import { createTravel } from '../shared/dm/travelStore'
import { createDowntimes } from '../shared/downtime/store'
import { fakeStorage, fakeVersionedStorage } from './fakeStorage'
import { testSheet } from './testSheet'

// WCAG 2.2 Level AA (CLAUDE.md, Mentok rules/coding.md)
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

async function expectNoViolations(page: Page) {
  // Let client-only parts (Party Finder) finish drawing
  await page.waitForLoadState('networkidle')
  const { violations } = await new AxeBuilder({ page })
    .withTags(TAGS)
    .exclude('nuxt-devtools-frame') // dev-only, not on the live site
    .analyze()
  const report = violations.map(v => `${v.id} (${v.impact}): ${v.help}\n${v.nodes.slice(0, 5).map(n => `  ${n.target.join(' ')}`).join('\n')}`)
  expect(report, report.join('\n\n')).toEqual([])
}

for (const path of ['/', '/journal', '/despair', '/c/npc/silas', '/c/mechanics/combat', '/c/mechanics/downtimes', '/schedule', '/p', '/tavern', '/tavern/dm', '/dm/characters', '/dm/downtimes', '/tavern/credits', '/dm', '/dm/drugs', '/dm/fire', '/dm/arena', '/dm/travel', '/dm/lists', '/dm/loot', '/dm/scrolls', '/no-such-page']) {
  test(`page ${path} meets WCAG 2.2 AA`, async ({ page }) => {
    await page.goto(path)
    await expectNoViolations(page)
  })
}

test.describe('Party Finder event pages', () => {
  let ev: { id: string, hostKey: string }
  let playerToken: string

  test.beforeAll(async ({ request }) => {
    ev = await (await request.post('/api/schedule/events', { data: { title: 'Accessibility check', names: ['Alex'], hostName: 'DM' } })).json()
    const host = await (await request.get(`/api/schedule/host/${ev.id}/${ev.hostKey}`)).json()
    playerToken = host.people.find((p: { isHost: boolean }) => !p.isHost).token
  })
  test.afterAll(async ({ request }) => {
    await request.delete(`/api/schedule/host/${ev.id}/${ev.hostKey}`)
  })

  test('host page meets WCAG 2.2 AA', async ({ page }) => {
    await page.goto(`/schedule/host/${ev.id}/${ev.hostKey}`)
    await expect(page.getByRole('heading', { name: 'Your private host link' })).toBeVisible()
    await expectNoViolations(page)
  })

  test('player page meets WCAG 2.2 AA', async ({ page }) => {
    await page.goto(`/schedule/p/${ev.id}/${playerToken}`)
    await expect(page.getByRole('heading', { name: 'Hey Alex!' })).toBeVisible()
    await expectNoViolations(page)
  })

  test('a day tapped while saving still counts as unsaved, and nothing covers Save', async ({ page }) => {
    let finish = () => {}
    const held = new Promise<void>((resolve) => { finish = resolve })
    await page.route('**/api/schedule/p/**', async (r) => {
      if (r.request().method() === 'PUT') await held
      await r.continue()
    })
    await page.goto(`/schedule/p/${ev.id}/${playerToken}`)
    const days = page.getByRole('button', { name: /, not free$/ })
    await days.last().click()
    await expect(page.getByRole('button', { name: 'Back to top' })).toBeVisible()
    await page.getByRole('button', { name: 'Save' }).click()
    await days.last().click()
    finish()
    await expect(page.getByText('Your DM has been told', { exact: false }).first()).toBeVisible()
    await expect(page.getByText('Unsaved changes')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Save' })).toBeEnabled()
  })
})

// Signed in as the DM, with made-up characters: nothing saved is touched, and D&D Beyond isn't asked
test('Characters page refreshes, marks a failure and fits a small phone', async ({ page }) => {
  const long = 'https://example.com/a-very-long-link-with-no-spaces-in-it-at-all'
  const person = (id: number, name: string, campaign: string | null, more: Partial<SavedCharacter> = {}): SavedCharacter => ({
    character: { id: `axe-${id}`, name, avatar: { species: 'human', cls: 'bard', skin: 0, hair: 0 }, con: 2, str: 2, sleight: 2, deception: 2, performance: 2, insight: 2, passivePerception: 12, passiveInsight: 12, prof: 3, poisonAdvantage: true, poisonImmune: false },
    campaign,
    sheet: testSheet(id, name, { inventory: [{ quantity: 2, equipped: true, definition: { name: long } }], currencies: { gp: 5 } }),
    sheetAt: '2026-01-01T12:00:00.000Z',
    changes: null,
    error: null,
    addedAt: '2026-01-01T12:00:00.000Z',
    ...more,
  })
  const ava = person(1, 'Axe Ava', 'c01')
  const ben = person(2, long.slice(0, 40), 'c02')
  await page.route('**/api/tavern/characters', r => r.fulfill({ json: [ava, ben, person(3, 'Axe Cy', null, { sheet: null, sheetAt: null })] }))
  await page.route('**/api/tavern/characters/axe-1/refresh', r => r.fulfill({ json: { ...ava, changes: ['level 2 → 3', `gained ${long}`] } }))
  await page.route('**/api/tavern/characters/axe-2/refresh', r => r.fulfill({ json: { ...ben, error: 'Set it to Public.' } }))

  // Not a page visit: leaving that page while it loads can keep the network from ever counting as idle
  await page.request.get('/auth/dev')
  await page.goto('/dm/characters')
  await expect(page.getByRole('heading', { name: 'No campaign yet' })).toBeVisible()
  await page.getByRole('button', { name: 'Refresh everyone' }).click()
  await expect(page.getByText('level 2 → 3')).toBeVisible()
  await expect(page.getByText('Set it to Public.')).toBeVisible()
  await expect(page.getByRole('status').filter({ hasText: '1 updated. Not updated:' })).toBeVisible()

  // An empty link says so and takes the focus
  await page.getByRole('button', { name: 'Add from D&D Beyond' }).click()
  await expect(page.getByLabel('D&D Beyond character link')).toBeFocused()
  for (const s of await page.getByText('Full sheet').all()) await s.click()
  await expect(page.getByText('Unarmed Strike +5').first()).toBeVisible()
  await page.getByRole('button', { name: 'Edit Axe Cy' }).click()
  await expect(page.getByRole('group', { name: 'Edit Axe Cy' }).getByLabel('Name')).toBeFocused()
  await expectNoViolations(page)
  await page.setViewportSize({ width: 320, height: 640 })
  expect(await page.evaluate(() => [document.documentElement, ...document.querySelectorAll('main, article, details, form')].filter(e => e.scrollWidth > e.clientWidth).map(e => e.outerHTML.slice(0, 200)))).toEqual([])
})

test('A player types their code, and the device remembers it until the code is replaced', async ({ page }) => {
  const long = 'https://example.com/a-very-long-link-with-no-spaces-in-it-at-all'
  const home: PlayerHome = {
    name: long.slice(0, 40),
    travel: { stage: 'planning', destination: long.slice(0, 60), hope: '' },
    downtimes: [{ id: 'd2', title: long.slice(0, 60), place: long.slice(0, 60), open: true, days: 14, left: 9 }, { id: 'd1', title: 'First', place: 'Home', open: false, days: 7, left: 0 }],
  }
  let gone = false
  await page.route('**/api/p/AAAA-BBBB', r => gone ? r.fulfill({ status: 404, json: { statusMessage: 'Gone' } }) : r.fulfill({ json: home }))

  await page.goto('/p')
  await page.waitForLoadState('networkidle')
  const code = page.getByLabel('Your code')
  await code.fill('AAAA')
  await page.getByRole('button', { name: 'Open my page' }).click()
  await expect(code).toBeFocused()
  await expectNoViolations(page)
  await code.fill('aaaa bbbb')
  await page.getByRole('button', { name: 'Open my page' }).click()
  await expect(page.getByRole('heading', { level: 1, name: home.name })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open First' })).toHaveAttribute('href', '/downtime/d1/AAAA-BBBB')
  await expectNoViolations(page)
  const wide = () => page.evaluate(() => [document.documentElement, ...document.querySelectorAll('main, section, form, li')].filter(e => e.scrollWidth > e.clientWidth).map(e => e.outerHTML.slice(0, 200)))
  await page.setViewportSize({ width: 320, height: 640 })
  expect(await wide()).toEqual([])

  // Straight back to the page, unless they ask to pick
  await page.goto('/p')
  await expect(page).toHaveURL(/\/p\/AAAA-BBBB$/)
  await page.getByRole('link', { name: 'Use another character' }).click()
  await expect(page.getByRole('button', { name: /^Forget/ })).toBeVisible()
  expect(await wide()).toEqual([])
  await expectNoViolations(page)

  gone = true
  await page.goto('/p')
  await expect(page.getByRole('alert')).toHaveText('Gone')
  await page.goto('/p')
  await expect(code).toBeVisible()
  await expect(page).toHaveURL(/\/p$/)
})

// The real rules behind made-up routes: a player's link and the DM's page share one downtime in memory
test('Downtime pages: a player acts and asks, the DM answers and undoes, and both fit a small phone', async ({ page }) => {
  const long = 'https://example.com/a-very-long-link-with-no-spaces-in-it-at-all-to-see-if-it-wraps'
  const paragraph = `A long paragraph about what they are after. ${'It goes on and on. '.repeat(12)}`
  let ids = 0
  const ava: SavedCharacter = {
    character: { id: 'axe-ava', name: long.slice(0, 40), avatar: { species: 'human', cls: 'bard', skin: 0, hair: 0 }, con: 2, str: 2, sleight: 2, deception: 2, performance: 2, insight: 2, passivePerception: 12, passiveInsight: 12, prof: 3, poisonAdvantage: false, poisonImmune: false },
    campaign: 'c01', sheet: testSheet(1, 'Axe Ava', { modifiers: { race: [{ type: 'proficiency', subType: 'sleight-of-hand' }, { type: 'proficiency', subType: 'performance' }, { type: 'proficiency', subType: 'dice-set', friendlySubtypeName: 'Dice Set', entityTypeId: 2103445194 }, { type: 'proficiency', subType: 'arcana' }, { type: 'proficiency', subType: 'smiths-tools', friendlySubtypeName: 'Smith\'s Tools', entityTypeId: 2103445194 }] } }), sheetAt: '', changes: null, error: null, addedAt: '',
  }
  const dt = createDowntimes({ storage: fakeStorage(new Map()), characters: async () => [ava], newId: () => `axe${++ids}`, dice: () => 1, now: () => new Date(2026, 0, 1, 0, 0, ids).toISOString() })
  const d = await dt.open({ title: long.slice(0, 60), place: long.slice(0, 60), campaign: 'c01', days: 60 })
  const token = d.players[0]!.token
  await page.route(`**/api/downtime/${d.id}/${token}**`, async (r) => {
    const entry = new URL(r.request().url()).pathname.split('/')[5]
    if (r.request().method() === 'POST') {
      const body = r.request().postDataJSON()
      const failed = await (entry ? dt.finish(d.id, token, entry, body) : dt.act(d.id, token, body)).then(() => '', (e: Error) => e.message)
      if (failed) return r.fulfill({ status: 400, json: { statusMessage: failed } })
    }
    await r.fulfill({ json: await dt.view(d.id, token) })
  })
  await page.route(/\/api\/tavern\/downtimes/, async (r) => {
    const [id, character, entry] = new URL(r.request().url()).pathname.split('/').slice(4)
    if (r.request().method() === 'PUT') await dt.answer(id, character, entry, r.request().postDataJSON())
    if (r.request().method() === 'DELETE') await dt.undo(id, character, entry)
    await r.fulfill({ json: await dt.list() })
  })
  const fits = async () => {
    await page.setViewportSize({ width: 320, height: 640 })
    expect(await page.evaluate(() => [document.documentElement, ...document.querySelectorAll('main, article, details, form')].filter(e => e.scrollWidth > e.clientWidth).map(e => e.outerHTML.slice(0, 200)))).toEqual([])
  }
  await page.route('**/api/dm/links', r => r.fulfill({ json: { 'axe-ava': 'AAAA-AAAA' } }))
  const size = page.viewportSize()!
  const form = page.locator('form')

  await page.goto(`/downtime/${d.id}/${token}`)
  await page.getByRole('button', { name: 'Choose Gathering Information' }).click()
  await form.getByRole('button', { name: 'Send to the DM' }).click()
  await expect(form.getByRole('alert')).toBeVisible()
  await expectNoViolations(page)
  await form.getByRole('textbox').fill(`${paragraph} ${long}`)
  await form.getByLabel('Days to spend').fill('2')
  await form.getByRole('button', { name: 'Send to the DM' }).click()
  await expect(page.getByText('Waiting for the DM.')).toBeVisible()

  // Their own dice: one of the two rolls fails, so it's a Strike
  await page.getByRole('button', { name: 'Choose Hustling' }).click()
  await form.getByLabel('I\'ll roll my own').click()
  await form.getByLabel('Performance (+5)').fill('20')
  await form.getByLabel('Sleight of Hand (+5)').fill('1')
  await fits()
  await form.getByRole('button', { name: 'Do it' }).click()
  await expect(page.getByText('1 Strike.')).toBeVisible()

  // 14 days of picking pockets, with their own dice for each
  await page.getByRole('button', { name: 'Choose Pick Pocket' }).click()
  await form.getByLabel('How many times?').fill('14')
  await form.getByLabel('I\'ll roll my own').click()
  await expect(form.getByLabel(/d20$/)).toHaveCount(14)
  for (const box of await form.getByLabel(/d20$/).all()) await box.fill('15')
  await fits()
  await expectNoViolations(page)
  await form.getByRole('button', { name: 'Do it' }).click()
  await expect(page.getByRole('heading', { name: 'Pick Pocket × 14' })).toBeVisible()
  await expect(page.getByRole('article').first().getByRole('listitem')).toHaveCount(14)

  // Crafting says what it takes before they start, and raw materials they already have cover it
  await page.getByRole('button', { name: 'Choose Craft an Item' }).click()
  await form.getByRole('combobox', { name: 'What to make' }).click()
  await page.getByRole('option', { name: 'Longsword (15 gp)' }).click()
  await expect(form.getByText('Takes 2 days and 7.5 gp of Blacksmith Raw Materials.')).toBeVisible()
  await expect(form.getByLabel('Days to spend')).toHaveValue('2')
  await form.getByLabel('Blacksmith Raw Materials you already have').fill('7.5')
  await expect(page.locator('[aria-hidden=true] form')).toHaveCount(0)
  await fits()
  await expectNoViolations(page)
  await form.getByRole('button', { name: 'Do it' }).click()
  await expect(page.getByText('Craft Longsword: finished!')).toBeVisible()
  await page.getByRole('button', { name: 'Choose Craft a Magic Item' }).click()
  await form.getByLabel('Which magic item?').fill(long.slice(0, 60))
  await fits()
  await expectNoViolations(page)
  await form.getByRole('button', { name: 'Cancel' }).click()

  // With no gold, gambling warns about debt and still lets them
  await page.getByRole('button', { name: 'Choose Gambling' }).click()
  await form.getByRole('combobox', { name: 'Your DC' }).click()
  await page.getByRole('option', { name: /DC 30/ }).click()
  await expect(form.getByText('you will gain an enemy')).toBeVisible()
  // The list hides the rest of the page until it has finished closing
  await expect(page.locator('[aria-hidden=true] form')).toHaveCount(0)
  await fits()
  await expectNoViolations(page)
  await form.getByRole('button', { name: 'Gamble anyway' }).click()
  await expect(page.getByText(/in debt/)).toBeVisible()

  await page.getByRole('button', { name: 'Choose Pit Fight' }).click()
  await form.getByRole('combobox', { name: 'Challenge' }).click()
  await page.getByRole('option', { name: /Basic/ }).click()
  await form.getByRole('button', { name: 'Do it' }).click()
  await expect(page.getByText('You can\'t tell how hard this fight will be.')).toBeVisible()
  await fits()
  await page.setViewportSize(size)
  await expectNoViolations(page)
  // Typing their own dice updates the form once, not in an endless loop
  const loops: string[] = []
  page.on('pageerror', e => loops.push(e.message))
  await page.getByLabel('I\'ll roll my own').click()
  await page.getByLabel('Attack 1').fill('12')
  await expect(page.getByLabel('Attack 1')).toHaveValue('12')
  expect(loops).toEqual([])
  // Two dice are missing. The error shows on the fight, not in the open action form too
  await page.getByRole('button', { name: 'Choose Relax and Heal' }).click()
  await page.getByRole('button', { name: 'Fight', exact: true }).click()
  await expect(form.getByRole('alert')).toHaveCount(1)
  await page.getByRole('button', { name: 'Back out' }).click()
  await expect(page.getByText('You backed out of the fight.')).toBeVisible()

  await page.request.get('/auth/dev')
  await page.goto('/dm/downtimes')
  await page.locator('details > summary').click()
  await expectNoViolations(page)
  await fits()
  // The player's one link, as a QR code
  await page.getByRole('button', { name: /^Link for/ }).click()
  await page.getByRole('menuitem', { name: 'Show QR code' }).click()
  await expect(page.getByRole('dialog').getByRole('img', { name: /^QR code/ })).toBeVisible()
  await expect(page.getByRole('dialog').getByText('AAAA-AAAA')).toBeVisible()
  await expect(page.locator('[aria-hidden=true] main')).toHaveCount(0)
  await expectNoViolations(page)
  await fits()
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click()
  await page.getByLabel('What they find out').fill(long)
  await page.getByRole('button', { name: 'Send', exact: true }).click()
  await expect(page.getByText('Nobody is waiting on you.')).toBeVisible()
  page.on('dialog', x => x.accept())
  await page.getByRole('button', { name: /^Undo .* Hustling$/ }).click()
  await expect(page.getByText('1 Strike.')).toBeHidden()
})

test('DM Screen: the fire tracker starts fires, rolls a round, survives a reload and fits a small phone', async ({ page }) => {
  const long = 'https://example.com/a-very-long-link-with-no-spaces-in-it-at-all'.slice(0, 60)
  // Not a page visit: leaving that page while it loads can keep the network from ever counting as idle
  await page.request.get('/auth/dev')
  await page.goto('/dm')
  await page.getByRole('link', { name: 'Fire tracker' }).click()

  const size = page.getByLabel('Size in squares')
  await size.fill('0')
  await page.getByRole('button', { name: 'Start fire' }).click()
  await expect(size).toBeFocused()
  await expectNoViolations(page)
  await size.fill('4')
  await page.getByLabel('Name').fill(long)
  await page.getByRole('button', { name: 'Start fire' }).click()
  await page.getByRole('radio', { name: 'Oil on something that only scorches' }).click()
  await page.getByRole('button', { name: 'Start fire' }).click()
  await expect(page.getByRole('heading', { name: 'Fires (2)' })).toBeVisible()

  // Every die comes up 1: the first fire spreads by 1 square and the oil catches. A double tap is one round
  await page.evaluate(() => { Math.random = () => 0 })
  await page.getByRole('button', { name: 'Next round' }).dblclick()
  await expect(page.getByRole('spinbutton', { name: 'Squares', exact: true }).first()).toHaveValue('5')
  await expect(page.getByText('Oil, round 2 of 2.')).toBeVisible()
  await expectNoViolations(page)
  await page.setViewportSize({ width: 320, height: 640 })
  expect(await page.evaluate(() => [document.documentElement, ...document.querySelectorAll('main, section, form, li')].filter(e => e.scrollWidth > e.clientWidth).map(e => e.outerHTML.slice(0, 200)))).toEqual([])

  await page.reload()
  await page.getByRole('button', { name: `Put out ${long}` }).click()
  await expect(page.getByRole('heading', { name: 'Fires (1)' })).toBeFocused()
})

test('DM Screen: the arena tracker moves Favor, undoes, survives a reload and fits a small phone', async ({ page }) => {
  const long = 'https://example.com/a-very-long-link-with-no-spaces-in-it-at-all'.slice(0, 60)
  // Not a page visit: leaving that page while it loads can keep the network from ever counting as idle
  await page.request.get('/auth/dev')
  await page.goto('/dm')
  await page.getByRole('link', { name: 'Arena tracker' }).click()

  const name = page.getByLabel('Name')
  await page.getByRole('button', { name: 'Add fighter' }).click()
  await expect(name).toBeFocused()
  await expectNoViolations(page)
  await name.fill('Axe Ava')
  await page.getByRole('button', { name: 'Add fighter' }).click()
  await name.fill(long)
  await page.getByRole('button', { name: 'Add fighter' }).click()

  const ava = page.getByRole('region', { name: 'Axe Ava' })
  const ben = page.getByRole('region', { name: long })
  await ben.getByRole('button', { name: 'Critical hit', exact: true }).click()
  await expect(ben.getByText('Has Favor')).toBeVisible()
  // Earning Favor again changes nothing, so it isn't a step to undo
  await ben.getByRole('button', { name: 'Critical hit', exact: true }).click()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(ben.getByText('Has Favor')).toHaveCount(0)
  await ben.getByRole('button', { name: 'Critical hit', exact: true }).click()
  await ava.getByRole('button', { name: 'Dropped a foe' }).click()
  await expect(ben.getByText('Has Favor')).toHaveCount(0)
  // Scrolled, the sticky header can cover part of a button, which axe reads as a small target
  await page.evaluate(() => window.scrollTo(0, 0))
  await expectNoViolations(page)
  await page.setViewportSize({ width: 320, height: 640 })
  expect(await page.evaluate(() => [document.documentElement, ...document.querySelectorAll('main, section, form, li')].filter(e => e.scrollWidth > e.clientWidth).map(e => e.outerHTML.slice(0, 200)))).toEqual([])

  // The focus isn't lost with a button that goes away
  await ava.getByRole('group', { name: /Sway to Hostile/ }).getByRole('button', { name: 'Pass' }).click()
  await expect(ava.getByText('The crowd is Hostile')).toBeVisible()
  await ava.getByRole('button', { name: /Excite the crowd/ }).press('Enter')
  await expect(ava.getByText('The crowd is Friendly')).toBeVisible()
  await expect(ava.getByRole('heading', { name: 'Axe Ava' })).toBeFocused()

  await page.reload()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(ava.getByText('Has Favor')).toBeVisible()
  await page.getByRole('button', { name: 'Remove Axe Ava' }).click()
  await expect(page.getByRole('heading', { name: 'Fighters (1)' })).toBeFocused()
})

// The real rules behind a made-up route, so nothing saved is touched
test('DM Screen: the drug tracker doses, calls for saves, undoes and fits a small phone', async ({ page }) => {
  const long = 'https://example.com/a-very-long-link-with-no-spaces-in-it-at-all'
  let ids = 0
  const party = [{ id: 'axe-ava', name: 'Axe Ava' }, { id: 'axe-ben', name: long.slice(0, 40) }]
  const tracker = createDrugTracker({ storage: fakeVersionedStorage(), party: async () => [...party], newId: () => `axe${++ids}` })
  await page.route('**/api/dm/drugs/c01', async (r) => {
    try {
      await r.fulfill({ json: r.request().method() === 'POST' ? await tracker.change('c01', r.request().postDataJSON()) : await tracker.view('c01') })
    }
    catch (e) { await r.fulfill({ status: (e as DrugError).status ?? 500, json: { statusMessage: (e as Error).message } }) }
  })
  // Signing in comes back to the DM Screen, with or without a slash at the end
  for (const path of ['/dm', '/dm/']) {
    await page.context().clearCookies()
    await page.goto(path)
    await page.getByRole('link', { name: 'Dev sign-in' }).click()
    await expect(page.getByRole('link', { name: 'Drug tracker' })).toBeVisible()
  }
  await expectNoViolations(page)
  await page.getByRole('link', { name: 'Drug tracker' }).click()

  // Quick taps all count
  const give = page.getByRole('button', { name: 'Give Axe Ava Opioid Pain Killer' })
  await give.dblclick()
  await expect(page.getByText('Axe Ava: Constitution save, DC 7')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Call for: Constitution save, DC 7' })).toBeVisible()
  await page.getByRole('button', { name: 'Fail: Axe Ava, Overdose Check, Opioid Pain Killer' }).click()
  await expect(page.getByText('Making Death Saving Throws.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Call for (0)' })).toBeFocused()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByText('Making Death Saving Throws.')).toHaveCount(0)

  // The DM's own drug, with text that's hard to fit, and a long rest under way
  await page.getByRole('button', { name: 'Add a drug' }).click()
  await page.getByRole('button', { name: 'Save drug' }).click()
  await expect(page.getByRole('alert')).toHaveText('Give the drug a name.')
  await page.getByLabel('Name', { exact: true }).last().fill(long.slice(0, 40))
  await page.getByLabel('Lasts (minutes)').fill('30')
  await page.getByLabel('Effects', { exact: true }).fill(`${long}\n${'It goes on and on. '.repeat(12)}`)
  await expectNoViolations(page)
  await page.getByRole('button', { name: 'Save drug' }).click()
  await page.getByRole('button', { name: `Give Axe Ava ${long.slice(0, 40)}` }).click()
  await page.getByRole('button', { name: 'Long rest' }).click()
  await expect(page.getByText('Axe Ava: Wisdom save, DC 17')).toBeVisible()
  await page.getByText('Addictions (0)').first().click()
  await expectNoViolations(page)
  await page.setViewportSize({ width: 320, height: 640 })
  expect(await page.evaluate(() => [document.documentElement, ...document.querySelectorAll('main, section, details, form')].filter(e => e.scrollWidth > e.clientWidth).map(e => e.outerHTML.slice(0, 200)))).toEqual([])

  // Whoever had the last save leaves the campaign, and the rest can still finish
  party.shift()
  await page.reload()
  await page.getByRole('button', { name: 'Finish long rest' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Long rest finished.' })).toBeVisible()

  // A double tap is one long rest, whether or not the server answers between the taps
  const name = party[0]!.name
  for (const level of [1, 2, 3]) {
    await page.getByRole('button', { name: `Give ${name} a level of Exhaustion` }).click()
    await expect(page.getByText(`Exhaustion ${level}`, { exact: true })).toBeVisible()
  }
  const longRest = page.getByRole('button', { name: 'Long rest' })
  // Taps wait their turn, so once a minute has passed the taps before it are done
  const restedTo = async (level: number) => {
    await page.getByRole('button', { name: '+1 min', exact: true }).click()
    await expect(page.getByText('1 min passed.')).toBeVisible()
    expect((await tracker.view('c01')).state.people['axe-ben']!.exhaustion).toBe(level)
  }
  await longRest.click()
  await expect(page.getByText('Exhaustion 2', { exact: true })).toBeVisible()
  await longRest.dispatchEvent('click', { detail: 2 })
  await restedTo(2)
  await longRest.evaluate((b: HTMLElement) => {
    b.click()
    b.click()
  })
  await restedTo(1)

  // Errors show at the top with a drug's form open, and after that drug is gone
  await page.getByRole('button', { name: /^Edit / }).click()
  await page.getByRole('button', { name: 'Add NPC' }).click()
  await expect(page.getByRole('alert')).toHaveText('Give the NPC a name.')
  const { rev, state } = await tracker.view('c01')
  await tracker.change('c01', { rev, action: { type: 'removeDrug', drug: state.drugs[0]!.id } })
  await page.getByRole('button', { name: 'Save drug' }).click()
  await expect(page.getByRole('alert')).toContainText('another device')
  await expect(page.getByRole('button', { name: 'Save drug' })).toHaveCount(0)
})

// The real rules behind made-up routes: the DM's page and a player's link share one tracker in memory
test('DM Screen: a Shadow Walk takes a player\'s hope, crosses a Threshold and ends in a camp, and both pages fit a small phone', async ({ page, context }) => {
  const long = 'https://example.com/a-very-long-link-with-no-spaces-in-it-at-all'
  const paragraph = `${'It goes on and on. '.repeat(12)}${long}`
  let ids = 0
  const party = [{ id: 'axe-ava', name: 'Axe Ava', skills: { survival: 5 } }, { id: 'axe-ben', name: long.slice(0, 40), skills: null }]
  const t = createTravel({ storage: fakeVersionedStorage(), party: async () => party, newId: () => `axe${++ids}`, now: () => `${++ids}` })
  for (const name of ['Axe Home', long.slice(0, 60)]) await t.change('c01', { rev: (await t.view('c01')).rev, action: { type: 'savePlace', place: { name, tier: 1, kind: 'location', visited: [] } } })
  const token = (await t.view('c01').then(() => t.tokenOf('axe-ava')))
  const answer = async (r: Route, run: () => Promise<object>) => {
    try { await r.fulfill({ json: await run() }) }
    catch (e) { await r.fulfill({ status: (e as DmError).status ?? 500, json: { statusMessage: (e as Error).message } }) }
  }
  await context.route('**/api/dm/lists', r => r.fulfill({ json: [] }))
  await context.route('**/api/dm/links', r => r.fulfill({ json: { 'axe-ava': 'AAAA-AAAA', 'axe-ben': 'BBBB-BBBB' } }))
  await context.route('**/api/dm/travel/c01', r => answer(r, () => r.request().method() === 'POST' ? t.change('c01', r.request().postDataJSON()) : t.view('c01')))
  await context.route(`**/api/travel/${token}`, r => answer(r, () => r.request().method() === 'POST' ? t.sendHope(token, r.request().postDataJSON()) : t.playerView(token)))
  const size = page.viewportSize()!
  const fits = async (p: Page) => {
    await p.setViewportSize({ width: 320, height: 640 })
    expect(await p.evaluate(() => [document.documentElement, ...document.querySelectorAll('main, section, details, form, li')].filter(e => e.scrollWidth > e.clientWidth).map(e => e.outerHTML.slice(0, 200)))).toEqual([])
    await p.setViewportSize(size)
  }
  const check = async (p: Page) => {
    await p.evaluate(() => window.scrollTo(0, 0))
    await expectNoViolations(p)
    await fits(p)
  }

  const player = await context.newPage()
  await player.goto(`/travel/${token}`)
  await player.getByRole('textbox').fill(paragraph)
  await player.getByRole('button', { name: 'Send to the DM' }).click()
  await expect(player.getByText('Sent. You can change it')).toBeVisible()
  await check(player)

  await page.request.get('/auth/dev')
  await page.goto('/dm/travel')
  await expect(page.getByLabel('What Axe Ava hopes for')).toHaveValue(paragraph)
  await page.getByRole('combobox', { name: 'To', exact: true }).click()
  await page.getByRole('option', { name: long.slice(0, 60) }).click()
  await page.getByRole('checkbox', { name: /Detailed records/ }).click()
  await page.getByRole('checkbox', { name: 'It crosses a Threshold' }).click()
  await expect(page.getByText('DC 15, Cohesion +2')).toBeVisible()
  await expect(page.locator('[aria-hidden=true] main')).toHaveCount(0)
  await check(page)
  // Typed and then straight to Set out: the hope still gets saved first
  await page.getByLabel(`What ${long.slice(0, 40)} hopes for`).fill('Quiet')
  await page.getByRole('button', { name: 'Set out' }).click()
  await expect(page.getByRole('heading', { name: /^Shift 1, to/ })).toBeFocused()
  expect((await t.view('c01')).state.walk!.hopes['axe-ben']).toBe('Quiet')

  await page.getByRole('button', { name: 'Pass: Scout Ahead' }).click()
  await expect(page.locator('li', { hasText: 'Scout Ahead, passed. Once a walk.' })).toBeFocused()
  await expect(page.getByRole('button', { name: 'Pass: Forage / Hunt' })).toBeEnabled()
  await expect(page.getByRole('button', { name: 'Pass: Forage / Hunt' })).toHaveCSS('cursor', 'pointer')
  await expect(page.getByRole('button', { name: 'Success' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Success' })).toHaveCSS('cursor', 'not-allowed')
  await page.getByRole('combobox', { name: 'Who leads' }).click()
  await page.getByRole('option', { name: 'Axe Ava' }).click()
  // DC 13, less 2 Cohesion and 5 Survival
  await expect(page.getByText('They need 6 or more on the d20.')).toBeVisible()
  await page.getByRole('button', { name: 'Failure' }).click()
  await expect(page.getByRole('heading', { name: /^Shift 2, to/ })).toBeFocused()
  await page.getByLabel('What manifested').fill(paragraph)
  await page.getByLabel('A Haven\'s name').fill('Axe Inn')
  await page.getByRole('button', { name: 'Add Haven' }).click()
  await expect(page.getByText('Haven: Axe Inn')).toBeVisible()
  await expect(page.getByLabel('What manifested')).toHaveValue(paragraph)
  await expect(page.getByRole('button', { name: 'Pass: Scout Ahead' })).toHaveCount(0)
  await check(page)
  // Cancel goes back to planning, and Undo, always in the bar at the bottom, brings it back
  page.once('dialog', d => d.accept())
  await page.getByRole('button', { name: 'Cancel the walk' }).click()
  await expect(page.getByRole('heading', { name: 'Plan the walk' })).toBeFocused()
  await expect(page.getByRole('status').filter({ hasText: 'Canceled the walk' })).toBeInViewport()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByRole('heading', { name: /^Shift 2, to/ })).toBeFocused()

  // The player's page catches up by itself
  await expect(player.getByText('Shift 2. 0 of 3 successes.')).toBeVisible({ timeout: 30_000 })
  await expect(player.locator('s', { hasText: 'Scout Ahead' })).toBeVisible()
  await check(player)

  // Quick taps each count, and the new DC is read out
  const lower = page.getByRole('button', { name: 'Lower the DC' })
  await lower.dblclick()
  await expect(page.getByRole('status').filter({ hasText: 'The DC is now 11' })).toBeVisible()
  await page.getByRole('button', { name: 'Raise the DC' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'The DC is now 12' })).toBeVisible()

  // The Threshold: named halfway, then the same walk goes on
  await page.getByRole('combobox', { name: 'Who leads' }).click()
  await page.getByRole('option', { name: 'Axe Ava' }).click()
  for (const n of [3, 4]) {
    await page.getByRole('button', { name: 'Success' }).click()
    await expect(page.getByRole('heading', { name: new RegExp(`^Shift ${n}, to`) })).toBeFocused()
  }
  await page.getByRole('button', { name: 'Success' }).click()
  await expect(page.getByRole('heading', { name: 'At the Threshold' })).toBeFocused()
  await check(page)
  await expect(player.getByRole('heading', { name: 'You\'ve reached a Threshold' })).toBeVisible({ timeout: 30_000 })
  await check(player)
  await page.getByLabel('Name of the Threshold').fill(`${long.slice(0, 50)}-arch`)
  await page.getByRole('button', { name: 'Go through' }).click()
  await expect(page.getByRole('heading', { name: /^Shift 5, to/ })).toBeFocused()
  await expect(page.getByText('0 of 3', { exact: true })).toBeVisible()
  await check(page)
  await expect(player.getByText('Shift 5. 0 of 3 successes since the Threshold.')).toBeVisible({ timeout: 30_000 })

  await page.getByRole('button', { name: 'End the walk' }).click()
  await page.getByRole('button', { name: 'Failure' }).click()
  await page.getByRole('button', { name: 'Rest anyway' }).click()
  await page.getByRole('button', { name: 'Pass', exact: true }).click()
  await expect(page.getByText('Everyone gains 2 Exhaustion.')).toBeVisible()
  await check(page)
  await page.getByRole('button', { name: 'Save the trip' }).click()
  await expect(page.getByRole('heading', { name: 'Plan the walk' })).toBeFocused()

  await page.getByRole('tab', { name: 'Trip log' }).click()
  await page.locator('details > summary').first().click()
  await check(page)
  page.once('dialog', d => d.accept())
  await page.getByRole('button', { name: /^Remove from the log/ }).click()
  await expect(page.getByText('No trips yet.')).toBeVisible()
  expect((await t.view('c01')).state.trips).toEqual([])
  await page.getByRole('tab', { name: 'Places' }).click()
  await page.getByRole('button', { name: 'Edit Axe Inn' }).click()
  await check(page)
})

test('DM Screen: player characters fold out with their stats, link to D&D Beyond and fit a small phone', async ({ page }) => {
  const long = 'https://example.com/a-very-long-link-with-no-spaces-in-it-at-all'
  const mod = (type: string, subType: string, restriction = '') => ({ type, subType, restriction })
  const person = (id: number, name: string, sheet: SavedCharacter['sheet']): SavedCharacter => ({
    character: { id: `axe-${id}`, name, avatar: { species: 'human', cls: 'bard', skin: 0, hair: 0 }, con: 2, str: 2, sleight: 2, deception: 2, performance: 2, insight: 2, passivePerception: 12, passiveInsight: 12, prof: 3, poisonAdvantage: false, poisonImmune: false },
    campaign: 'c01', sheet, sheetAt: null, changes: null, error: null, addedAt: '2026-01-01T12:00:00.000Z',
  })
  const ava = testSheet(1, 'Axe Ava', { modifiers: { race: [mod('resistance', 'fire'), mod('resistance', 'cold', long), mod('advantage', 'saving-throws', 'against being Charmed'), mod('proficiency', 'wisdom-saving-throws')] } })
  await page.route('**/api/tavern/characters', r => r.fulfill({ json: [person(1, 'Axe Ava', ava), person(2, long.slice(0, 40), { ...testSheet(2, 'Axe Ben'), resistances: undefined }), person(3, 'Axe Cy', null)] }))
  const drugs = createDrugTracker({ storage: fakeVersionedStorage(), party: async () => [{ id: 'axe-1', name: 'Axe Ava' }], newId: () => 'axe' })
  await page.route('**/api/dm/drugs/c01', async r => r.fulfill({ json: r.request().method() === 'POST' ? await drugs.change('c01', r.request().postDataJSON()) : await drugs.view('c01') }))
  await page.request.get('/auth/dev')
  await page.goto('/dm')
  const link = page.getByRole('link', { name: /^Axe Ava/ })
  await expect(page.getByRole('heading', { name: 'Player characters' })).toBeVisible()
  await expect(link).toBeHidden()
  await page.getByText('3 characters').click()
  await expect(link).toHaveAttribute('href', 'https://www.dndbeyond.com/characters/1')
  await expect(link).toHaveAttribute('target', '_blank')
  await expect(link).toHaveCSS('cursor', 'pointer')
  await expect(page.getByText('Save +5')).toHaveCount(1)
  await expect(page.getByText('Perception 12, Investigation 12, Insight 12').first()).toBeVisible()
  await expect(page.getByText(`Cold (${long}), Fire`)).toBeVisible()
  await expect(page.getByText('Advantage on saves: against being Charmed')).toBeVisible()

  // Take a drug and pass time here, and the Drug tracker's saves come up
  await page.getByRole('combobox', { name: 'Drug for Axe Ava' }).click()
  await page.getByRole('option', { name: 'Cocaine' }).click()
  await page.getByRole('button', { name: 'Take: Axe Ava' }).click()
  await expect(page.getByText('Cocaine: 10 min left')).toBeVisible()
  await page.getByRole('button', { name: '+1 min', exact: true }).click()
  await expect(page.getByText('Cocaine: 9 min left')).toBeVisible()
  await page.getByRole('button', { name: '+10 min' }).click()
  await expect(page.getByRole('link', { name: '1 save to call for in the Drug tracker' })).toBeVisible()
  await expectNoViolations(page)
  await page.setViewportSize({ width: 320, height: 640 })
  expect(await page.evaluate(() => [document.documentElement, ...document.querySelectorAll('main, section, details, li, dl, dl > div')].filter(e => e.scrollWidth > e.clientWidth).map(e => e.outerHTML.slice(0, 200)))).toEqual([])
})

/** Answers a DM Screen tool's routes from memory, so nothing saved is touched. */
async function routeCollection(page: Page, name: string, items: ReturnType<typeof createLists> | ReturnType<typeof createOwnSpells> | ReturnType<typeof createOwnLoot> | ReturnType<typeof createOwnProfiles>) {
  await page.route(new RegExp(`/api/dm/${name}`), async (r) => {
    const method = r.request().method()
    const id = decodeURIComponent(r.request().url().split('/').pop()!)
    try {
      await r.fulfill({ json: method === 'POST' ? await items.add(r.request().postDataJSON()) : method === 'PUT' && id === 'order' ? await (items as ReturnType<typeof createLists>).order(r.request().postDataJSON().order) : method === 'PUT' ? await items.save(id, r.request().postDataJSON()) : method === 'DELETE' ? await items.remove(id) : await items.all() })
    }
    catch (e) { await r.fulfill({ status: (e as DmError).status ?? 500, json: { statusMessage: (e as Error).message } }) }
  })
}

test('DM Screen: a random list gets a button that pulls an item, and fits a small phone', async ({ page }) => {
  const long = 'https://example.com/a-very-long-link-with-no-spaces-in-it-at-all'
  let ids = 0
  await routeCollection(page, 'lists', createLists({ storage: fakeVersionedStorage(), newId: () => `axe${++ids}` }))
  await page.request.get('/auth/dev')
  await page.goto('/dm/lists')
  await page.getByRole('button', { name: 'Add a list' }).click()
  await page.getByRole('button', { name: 'Save list' }).click()
  await expect(page.getByRole('alert')).toHaveText('Give the list a name.')
  await expectNoViolations(page)
  await page.getByLabel('Name').fill('Axe loot')
  await page.getByLabel('Items').fill('Rope')
  await page.getByRole('button', { name: 'Save list' }).click()
  await expect(page.getByRole('heading', { name: 'Lists (1)' })).toBeFocused()
  await page.getByRole('button', { name: 'Edit Axe loot' }).click()
  await page.getByLabel('Name').fill(long.slice(0, 60))
  await page.getByLabel('Items').fill(`${long}\nRope`)
  await page.getByRole('button', { name: 'Save list' }).click()
  await expect(page.getByRole('heading', { name: 'Lists (1)' })).toBeFocused()

  await page.setViewportSize({ width: 320, height: 640 })
  const tooWide = () => page.evaluate(() => [document.documentElement, ...document.querySelectorAll('main, section, form, li, dialog')].filter(e => e.scrollWidth > e.clientWidth).map(e => e.outerHTML.slice(0, 200)))
  expect(await tooWide()).toEqual([])
  await page.goto('/dm')
  const pull = page.getByRole('button', { name: long.slice(0, 60) })
  await pull.click()
  // Next never pulls the item already showing, so with two items it swaps them
  // By name, as Nuxt DevTools can add a dialog of its own in dev
  const dialog = page.getByRole('dialog', { name: long.slice(0, 60) })
  const item = dialog.getByRole('status')
  const next = dialog.getByRole('button', { name: 'Next' })
  await expect(item).toHaveText(/./)
  const first = await item.textContent()
  await next.click()
  await expect(item).toHaveText(first === long ? 'Rope' : long)
  if (first === long) await next.click()
  await expect(item).toHaveText(long)
  await expectNoViolations(page)
  expect(await tooWide()).toEqual([])
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(pull).toBeFocused()

  await page.goto('/dm/lists')
  page.once('dialog', d => d.accept())
  await page.getByRole('button', { name: /^Delete / }).click()
  await expect(page.getByRole('heading', { name: 'Lists (0)' })).toBeFocused()
})

test('DM Screen: random lists are grouped and ordered, and the buttons match', async ({ page }) => {
  const long = 'https://example.com/a-very-long-link-with-no-spaces-in-it-at-all'.slice(0, 60)
  let ids = 0
  const lists = createLists({ storage: fakeVersionedStorage(), newId: () => `axe${++ids}` })
  for (const [name, group] of [['Wounds', 'Combat'], ['Taunts', 'Combat'], ['Gossip', long]]) await lists.add({ name, group, items: 'x' })
  await routeCollection(page, 'lists', lists)
  await page.request.get('/auth/dev')
  await page.goto('/dm/lists')

  // At either end the pressed button turns off, so the focus goes to the other one
  await page.getByRole('button', { name: 'Move Taunts up' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Move Taunts down' })).toBeFocused()
  await page.getByRole('button', { name: 'Move the Combat group down' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Move the Combat group up' })).toBeFocused()
  await expect(page.getByRole('heading', { level: 3 })).toHaveText(['No group', long, 'Combat'])
  await expect.poll(async () => (await lists.all()).map(l => l.name)).toEqual([long, 'Gossip', 'Combat', 'Taunts', 'Wounds'])
  await page.getByRole('button', { name: 'Edit Gossip' }).click()
  await expectNoViolations(page)
  await page.setViewportSize({ width: 320, height: 640 })
  const tooWide = () => page.evaluate(() => [document.documentElement, ...document.querySelectorAll('main, section, form, li')].filter(e => e.scrollWidth > e.clientWidth).map(e => e.outerHTML.slice(0, 200)))
  expect(await tooWide()).toEqual([])

  await page.goto('/dm')
  const section = page.getByRole('region', { name: 'Random lists' })
  await expect(section.getByRole('heading', { level: 3 })).toHaveText([long, 'Combat'])
  await expect(section.getByRole('button')).toHaveText(['Gossip', 'Taunts', 'Wounds'])
  await expectNoViolations(page)
  expect(await tooWide()).toEqual([])
})

test('DM Screen: groups are added on the page, and lists and groups are dragged into place', async ({ page }) => {
  let ids = 0
  const lists = createLists({ storage: fakeVersionedStorage(), newId: () => `axe${++ids}` })
  for (const [name, group] of [['Wounds', 'Combat'], ['Taunts', 'Combat'], ['Gossip', '']]) await lists.add({ name, group, items: 'x' })
  await routeCollection(page, 'lists', lists)
  await page.request.get('/auth/dev')
  await page.goto('/dm/lists')
  const saved = async () => (await lists.all()).map(l => l.name)

  const name = page.getByLabel('New group', { exact: true })
  await name.fill('combat')
  await name.press('Enter')
  await expect(page.getByText('You already have a group called Combat.')).toBeVisible()
  await name.fill('Town / inn')
  await name.press('Enter')
  await expect(page.getByRole('heading', { level: 3 })).toHaveText(['No group', 'Combat', 'Town / inn'])
  await expect(name).toBeFocused()
  await expect(name).toHaveValue('')
  await expectNoViolations(page)

  /** Drags the handle in one element onto the middle of another. */
  const drag = async (from: Locator, to: Locator) => {
    await page.evaluate(() => (document.activeElement as HTMLElement).blur())
    await from.scrollIntoViewIfNeeded()
    const [a, b] = [(await from.boundingBox())!, (await to.boundingBox())!]
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
    await page.mouse.down()
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 })
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + 2, { steps: 4 })
    await page.mouse.up()
  }
  const handle = (list: string) => page.getByRole('listitem').filter({ hasText: list }).locator('[data-drag-handle]')
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 1400 })
  await drag(handle('Wounds'), page.locator('[data-drag-list="Town / inn"]'))
  await expect.poll(saved).toEqual(['Gossip', 'Combat', 'Taunts', 'Town / inn', 'Wounds'])
  await expect(page.getByRole('listitem')).toContainText(['Gossip', 'Taunts', 'Wounds'])
  await drag(page.locator('[data-drag-id="Town / inn"] [data-drag-handle="group"]'), page.getByRole('heading', { name: 'Combat' }))
  await expect.poll(saved).toEqual(['Gossip', 'Town / inn', 'Wounds', 'Combat', 'Taunts'])
  await expect(page.getByRole('heading', { level: 3 })).toHaveText(['No group', 'Town / inn', 'Combat'])

  // The form's dropdown picks a group or makes one
  await page.getByRole('button', { name: 'Edit Taunts' }).click()
  await page.getByLabel('Group', { exact: true }).click()
  await page.getByRole('option', { name: 'Add a new group' }).click()
  const newGroup = page.getByLabel('New group name')
  await expect(newGroup).toBeFocused()
  await page.getByRole('button', { name: 'Save list' }).click()
  await expect(page.getByText('Give the group a name.')).toBeVisible()
  await expectNoViolations(page)
  await newGroup.fill('Villains')
  await page.getByRole('button', { name: 'Save list' }).click()
  await expect.poll(saved).toEqual(['Gossip', 'Town / inn', 'Wounds', 'Combat', 'Villains', 'Taunts'])
  await page.getByRole('button', { name: 'Delete the Combat group' }).click()
  await expect.poll(saved).toEqual(['Gossip', 'Town / inn', 'Wounds', 'Villains', 'Taunts'])
})

test('DM Screen: the Spell Scroll generator makes a scroll and fits a small phone', async ({ page }) => {
  await routeCollection(page, 'spells', createOwnSpells({ storage: fakeVersionedStorage(), newId: () => 'axe1' }))
  await page.request.get('/auth/dev')
  await page.goto('/dm/scrolls')
  const choose = async (label: string, option: string) => {
    await page.getByLabel(label, { exact: true }).click()
    await page.getByRole('option', { name: option, exact: true }).click()
  }
  const make = page.getByRole('button', { name: 'Make a scroll' })
  await choose('Spell level', 'Level 7')
  await choose('School of magic', 'Divination')
  await make.click()
  await expect(page.getByRole('alert')).toContainText('no level 7 Divination spells')

  // The DM's own spell fills the gap, with text that's hard to fit
  const long = 'https://example.com/a-very-long-link-with-no-spaces-in-it-at-all'
  await page.getByRole('button', { name: 'Add a spell' }).click()
  await page.getByRole('button', { name: 'Save spell' }).click()
  await expect(page.getByRole('alert').last()).toHaveText('Give the spell a name.')
  await page.getByLabel('Name').fill(long)
  await choose('Level', 'Level 7')
  await choose('School', 'Divination')
  await page.getByLabel('Classes').click()
  await page.getByRole('option', { name: 'Wizard' }).click()
  await page.keyboard.press('Escape')
  // The page is hidden from screen readers until it has closed
  await expect(page.getByRole('listbox')).toHaveCount(0)
  await page.getByLabel('Description').fill(`<b>${long}</b>\nSecond line`)
  await expectNoViolations(page)
  await page.getByRole('button', { name: 'Save spell' }).click()
  await expect(page.getByRole('heading', { name: 'Your own spells (1)' })).toBeFocused()
  const size = page.viewportSize()!
  await page.setViewportSize({ width: 320, height: 640 })
  await make.click()
  const mine = page.getByRole('dialog', { name: `Spell Scroll: ${long}` })
  await expect(mine).toContainText(`<b>${long}</b>`)
  await expect(mine).toContainText('Intelligence (Arcana) check, DC 17')
  await expect(mine).not.toContainText('Range')
  expect(await page.evaluate(() => [document.documentElement, ...document.querySelectorAll('main, form, li, dialog')].filter(e => e.scrollWidth > e.clientWidth).map(e => e.outerHTML.slice(0, 200)))).toEqual([])
  await expectNoViolations(page)
  await mine.getByRole('button', { name: 'Close' }).click()
  await page.setViewportSize(size)
  await page.getByRole('button', { name: /^Edit / }).click()
  await page.getByLabel('Name').fill('Axe Sight')
  await page.getByRole('button', { name: 'Save spell' }).click()
  page.once('dialog', d => d.accept())
  await page.getByRole('button', { name: 'Delete Axe Sight' }).click()
  await expect(page.getByRole('heading', { name: 'Your own spells (0)' })).toBeFocused()

  // The only level 9 Divination spell
  await choose('Spell level', 'Level 9')
  await make.click()
  const scroll = page.getByRole('dialog', { name: 'Spell Scroll: Foresight' })
  await expect(scroll.getByRole('heading', { level: 1 })).toBeFocused()
  await expect(scroll).toContainText('Legendary')
  await expect(scroll).toContainText('Intelligence (Arcana) check, DC 19')
  await expectNoViolations(page)
  await scroll.getByRole('button', { name: 'Close' }).click()
  await expect(make).toBeFocused()

  // Teleport has the widest table. Every die comes up the same: it's the last of the level 7 Conjurations
  await choose('Spell level', 'Level 7')
  await choose('School of magic', 'Conjuration')
  await page.setViewportSize({ width: 320, height: 640 })
  await page.evaluate(() => { crypto.getRandomValues = (a) => { (a as unknown as Uint32Array).fill(4); return a } })
  await make.click()
  await expect(page.getByRole('dialog', { name: 'Spell Scroll: Teleport' })).toBeVisible()
  expect(await page.evaluate(() => [document.documentElement, ...document.querySelectorAll('main, form, dialog')].filter(e => e.scrollWidth > e.clientWidth).map(e => e.outerHTML.slice(0, 200)))).toEqual([])
  await expectNoViolations(page)
})

test('DM Screen: the Loot generator rolls loot from a profile and the DM\'s own items, and fits a small phone', async ({ page }) => {
  const newId = () => 'axe1'
  await routeCollection(page, 'loot/items', createOwnLoot({ storage: fakeVersionedStorage(), newId }))
  await routeCollection(page, 'loot/profiles', createOwnProfiles({ storage: fakeVersionedStorage(), newId }))
  await page.request.get('/auth/dev')
  await page.goto('/dm/loot')
  const choose = async (label: string, option: string) => {
    await page.getByLabel(label, { exact: true }).click()
    await page.getByRole('option', { name: option, exact: true }).click()
    // The page is hidden from screen readers until it has closed
    await expect(page.getByRole('listbox')).toHaveCount(0)
  }
  const roll = page.getByRole('button', { name: 'Roll loot' }).first()
  // Nothing comes with it for a beast's pockets, so the page says so
  await choose('Whose loot is it?', 'Beast')
  await expect(page.getByRole('status').filter({ hasText: 'Pocket junk' })).toBeVisible()
  await choose('Whose loot is it?', 'Goblin')
  await expect(page.getByRole('checkbox', { name: 'Squalid' })).toBeChecked()
  await expect(page.getByLabel('Pocket junk')).toHaveText('Often')
  await roll.click()
  const loot = page.getByRole('dialog', { name: 'Loot' })
  await expect(loot.getByRole('listitem')).toHaveCount(4)
  await expect(loot).toContainText('Coins:')
  await expectNoViolations(page)
  await loot.getByRole('button', { name: 'Close' }).click()
  await expect(roll).toBeFocused()

  // Nothing fits until the DM adds something
  await choose('Whose loot is it?', 'Construct')
  await page.getByRole('button', { name: 'Flavor only' }).click()
  await roll.click()
  await expect(page.getByRole('alert')).toContainText('Nothing fits these filters')
  await expect(loot).toBeHidden()

  // The DM's own item, with text that's hard to fit
  const long = 'https://example.com/a-very-long-link-with-no-spaces-in-it-at-all'
  await page.getByRole('button', { name: 'Add an item' }).click()
  const form = page.getByRole('region', { name: 'New item' })
  await form.getByRole('button', { name: 'Save item' }).click()
  await expect(form.getByRole('alert')).toHaveText('Give the item a name.')
  await form.getByLabel('Name').fill(long)
  await form.getByLabel('Description').fill(`<b>${long}</b>`)
  await form.getByRole('checkbox', { name: 'Constructs' }).click()
  await form.getByRole('checkbox', { name: 'Cooking' }).click()
  await expectNoViolations(page)
  await form.getByRole('button', { name: 'Save item' }).click()
  await expect(page.getByRole('heading', { name: 'Your own items (1)' })).toBeFocused()

  // A profile only that item fits
  await choose('Whose loot is it?', 'Construct')
  await page.getByRole('button', { name: 'Flavor only' }).click()
  await page.getByRole('checkbox', { name: 'Cooking' }).click()
  await expect(page.getByText('1 item fits these filters')).toBeVisible()
  await page.getByRole('button', { name: 'Add a profile' }).click()
  await page.getByLabel('Name').fill('Kitchen golem')
  await page.getByRole('button', { name: 'Save profile' }).click()
  await expect(page.getByRole('heading', { name: 'Your own profiles (1)' })).toBeFocused()
  await choose('Whose loot is it?', 'Noble')
  await choose('Whose loot is it?', 'Kitchen golem')
  await page.setViewportSize({ width: 320, height: 640 })
  await roll.click()
  await expect(loot).toContainText(long)
  await loot.getByText('What it does').click()
  await expect(loot).toContainText(`<b>${long}</b>`)
  expect(await page.evaluate(() => [document.documentElement, ...document.querySelectorAll('main, form, fieldset, li, dialog')].filter(e => e.scrollWidth > e.clientWidth).map(e => e.outerHTML.slice(0, 200)))).toEqual([])
  await expectNoViolations(page)
})

// Needs the Worker running locally (`npm run dev` in workers/tavern) and dev sign-in, so CI skips it
test.describe('Tavern Games pages', () => {
  test.skip(!process.env.TAVERN_WORKER, 'Set TAVERN_WORKER=1 with the Worker running locally')

  test('setup, DM, shared screen and player game pages meet WCAG 2.2 AA', async ({ page, browser }) => {
    await page.goto('/auth/dev')
    // NPCs only, so the DM's saved party is left alone
    const { id } = await (await page.request.post('/api/tavern/setups')).json()
    await page.request.put(`/api/tavern/setups/${id}`, { data: { title: 'Axe check', drink: 'ale', characterIds: [], npcs: [{ name: 'Axe Npc' }], prompts: ['Sing.'] } })
    await page.goto(`/tavern/dm/${id}`)
    await expect(page.getByText('Axe Npc', { exact: true })).toBeVisible()
    await expectNoViolations(page)

    const res = await page.request.post('/api/tavern/games', { data: { setupId: id } })
    const game = await res.json()
    expect(res.status(), JSON.stringify(game)).toBe(201)
    await page.goto(`/tavern/${game.code}`)
    await expect(page.getByText(`Room ${game.code}`)).toBeVisible()
    await expectNoViolations(page)

    // The shared screen: opened from the code alone, in a browser with no DM sign-in
    const screen = await (await browser.newContext()).newPage()
    await screen.goto('/tavern')
    await screen.getByLabel('Room code').fill(game.code)
    await screen.getByRole('button', { name: 'Shared screen' }).click()
    await expect(screen.getByText(game.code, { exact: true })).toBeVisible()
    await expect(screen.getByRole('img', { name: 'QR code to join this game' })).toBeVisible()
    await expectNoViolations(screen)

    // A player's phone: a separate browser with no DM sign-in
    const phone = await (await browser.newContext()).newPage()
    await phone.goto(`/tavern/${game.code}`)
    await phone.getByRole('button', { name: 'Someone else' }).click()
    await phone.getByLabel('Name').fill('Axe Ava')
    await expectNoViolations(phone)
    await phone.getByRole('button', { name: 'Join', exact: true }).click()
    await expect(phone.getByText('Drunk Score 0')).toBeVisible()
    await expectNoViolations(phone)

    // A round in play, with the table on the shared screen and a cheat dialog open on the phone
    await page.getByRole('button', { name: 'Start the first round' }).click()
    await expect(phone.getByRole('button', { name: 'Drink the Ale' })).toBeVisible()
    await expect(screen.getByText('Round 1', { exact: true })).toBeVisible()
    await expectNoViolations(page)
    await expectNoViolations(screen)
    await expectNoViolations(phone)
    // Everything a player or the DM needs stays on screen: the page itself never scrolls
    for (const p of [page, phone])
      expect(await p.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0)
    // The bar is only on the shared screen
    await expect(page.locator('canvas')).toHaveCount(0)
    // By keyboard: Nuxt DevTools' button (dev only) sits over the tabs
    await phone.getByRole('tab', { name: 'Moves' }).press('Enter')
    await expectNoViolations(phone)
    await phone.getByRole('tab', { name: 'Cheats' }).press('Enter')
    await expectNoViolations(phone)
    await phone.getByRole('listitem').filter({ hasText: 'Spike a rival' }).getByRole('button').click()
    await expect(phone.getByRole('dialog', { name: 'Spike a rival\'s mug' })).toBeVisible()
    await expectNoViolations(phone)

    // The DM's other tabs, a bought round waiting for the NPC, then cheating for it
    await phone.getByRole('button', { name: 'Cancel' }).click()
    await phone.getByRole('tab', { name: 'Moves' }).press('Enter')
    await phone.getByRole('button', { name: /^Buy a round/ }).click()
    await phone.getByRole('checkbox', { name: 'Axe Npc' }).click()
    await phone.getByRole('button', { name: 'Buy it' }).click()
    await expect(page.getByRole('heading', { name: 'Axe Ava bought Axe Npc a round' })).toBeVisible()
    await page.getByRole('tab', { name: 'Log' }).press('Enter')
    await expectNoViolations(page)
    await page.getByRole('tab', { name: 'Game' }).press('Enter')
    await expectNoViolations(page)
    await page.getByRole('tab', { name: 'Scores' }).press('Enter')
    await page.getByRole('button', { name: 'Cheat as Axe Npc' }).click()
    await expect(page.getByRole('dialog', { name: 'Axe Npc cheats' })).toBeVisible()
    await expectNoViolations(page)

    await page.request.delete(`/api/tavern/games/${game.code}`)
    await page.request.delete(`/api/tavern/setups/${id}`)
  })

  test('Bronze Horde setup, DM, shared screen and player pages meet WCAG 2.2 AA', async ({ page, browser }) => {
    await page.goto('/auth/dev')
    const { id } = await (await page.request.post('/api/tavern/setups', { data: { game: 'bronze' } })).json()
    await page.request.put(`/api/tavern/setups/${id}`, { data: { game: 'bronze', title: 'Axe raid', stake: 10, characterIds: [], npcs: [{ id: 'npc-axe', name: 'Axe Npc' }], bankAt: { 'npc-axe': 12 } } })
    // The game the DM set up last is already picked, and picking another shows that game's setups
    await page.goto('/tavern/dm')
    await expect(page.getByRole('radio', { name: /^Bronze Horde/ })).toBeChecked()
    await expect(page.getByRole('button', { name: 'Start Axe raid' }).first()).toBeVisible()
    await expectNoViolations(page)
    await page.getByRole('radio', { name: /^Bronze Horde/ }).press('ArrowUp')
    await expect(page.getByRole('heading', { name: 'Drinking contest setups' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Start Axe raid' })).toHaveCount(0)
    await page.goto(`/tavern/dm/${id}`)
    await expect(page.getByLabel('Banks at')).toHaveValue('12')
    await expectNoViolations(page)
    const game = await (await page.request.post('/api/tavern/games', { data: { setupId: id } })).json()
    await page.goto(`/tavern/${game.code}`)

    const phone = await (await browser.newContext()).newPage()
    await phone.goto(`/tavern/${game.code}`)
    await phone.getByRole('button', { name: 'Someone else' }).click()
    await phone.getByLabel('Name').fill('Axe Ava')
    await expectNoViolations(phone)
    await phone.getByRole('button', { name: 'Join', exact: true }).click()
    await page.getByRole('button', { name: 'Start the raid' }).click()
    const screen = await (await browser.newContext()).newPage()
    await screen.goto(`/tavern/${game.code}/screen`)
    await expect(screen.getByText('Round 1', { exact: true })).toBeVisible()

    // A throw, a cheat window, and an item in the pot that everyone sees. One die can't bust.
    await phone.getByRole('button', { name: '1d6' }).click()
    await expect(phone.getByRole('button', { name: /^Bank/ })).toBeVisible()
    // The NPC throws along with her
    await expect(screen.getByText('Raiding: 1 throw').first()).toBeVisible()
    for (const p of [page, phone, screen]) await expectNoViolations(p)
    for (const p of [page, phone])
      expect(await p.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0)
    await phone.getByRole('tab', { name: 'Cheats' }).press('Enter')
    await phone.getByRole('button', { name: /^Turn a die/ }).click()
    await expect(phone.getByRole('dialog', { name: 'Turn a die' })).toBeVisible()
    await expectNoViolations(phone)
    await phone.getByRole('button', { name: 'Cancel' }).click()
    await phone.getByRole('tab', { name: 'Pot' }).press('Enter')
    await phone.getByLabel('Raise the pot').fill('My magic axe')
    await phone.getByRole('button', { name: 'Add to the pot' }).click()
    await expect(screen.getByText('My magic axe', { exact: true })).toBeVisible()
    await expectNoViolations(phone)
    // At 320 px nothing pushes the page sideways
    for (const p of [page, phone, screen]) {
      await p.setViewportSize({ width: 320, height: 640 })
      expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    }

    await page.getByRole('button', { name: 'Cheat as Axe Npc' }).click()
    await expect(page.getByRole('dialog', { name: 'Axe Npc cheats' })).toBeVisible()
    await expectNoViolations(page)
    await page.getByRole('button', { name: 'Cancel' }).click()

    // Banking lets the NPC finish, then the next round starts by itself
    await phone.getByRole('tab', { name: 'Raid' }).press('Enter')
    await phone.getByRole('button', { name: /^Bank/ }).click()
    await expect(screen.getByText('Round 2', { exact: true })).toBeVisible()
    await page.getByRole('tab', { name: 'Pot' }).press('Enter')
    await expectNoViolations(page)
    await page.getByRole('button', { name: 'Take My magic axe out of the pot' }).click()
    await expect(screen.getByText('My magic axe', { exact: true })).toHaveCount(0)
    await page.getByRole('tab', { name: 'Scores' }).press('Enter')
    await page.getByRole('button', { name: 'Edit Axe Npc' }).click()
    await expect(page.getByRole('dialog', { name: 'Edit Axe Npc' }).getByLabel('Banks at')).toHaveValue('12')
    await expectNoViolations(page)

    await page.request.delete(`/api/tavern/games/${game.code}`)
    await page.request.delete(`/api/tavern/setups/${id}`)
  })

  test('Threes Away setup, DM, shared screen and player pages meet WCAG 2.2 AA', async ({ page, browser }) => {
    await page.goto('/auth/dev')
    const { id } = await (await page.request.post('/api/tavern/setups', { data: { game: 'threes' } })).json()
    await page.request.put(`/api/tavern/setups/${id}`, { data: { game: 'threes', title: 'Axe dice', characterIds: [], npcs: [{ name: 'Axe Npc' }] } })
    await page.goto(`/tavern/dm/${id}`)
    await expect(page.getByText('Axe Npc', { exact: true })).toBeVisible()
    await expectNoViolations(page)
    const game = await (await page.request.post('/api/tavern/games', { data: { setupId: id } })).json()
    await page.goto(`/tavern/${game.code}`)

    const phone = await (await browser.newContext()).newPage()
    await phone.goto(`/tavern/${game.code}`)
    await phone.getByRole('button', { name: 'Someone else' }).click()
    await phone.getByLabel('Name').fill('Axe Ava')
    await phone.getByRole('button', { name: 'Join', exact: true }).click()
    const screen = await (await browser.newContext()).newPage()
    await screen.goto(`/tavern/${game.code}/screen`)

    // The DM types the stake. A bad one says so and takes the focus back
    await expect(page.getByText('1 player joined')).toBeVisible()
    await page.getByLabel('Stake').fill('-1')
    await page.getByRole('button', { name: 'Start the first round' }).click()
    await expect(page.getByLabel('Stake')).toBeFocused()
    await expectNoViolations(page)
    await page.getByLabel('Stake').fill('10')
    await page.getByRole('button', { name: 'Start the first round' }).click()
    await expect(screen.getByText('Round 1', { exact: true })).toBeVisible()
    await expect(screen.getByText('20 gold', { exact: true })).toBeVisible()

    // A throw, picking a die, and the cheat window. The NPC throws along
    await phone.getByRole('button', { name: 'Throw 5 dice' }).click()
    await phone.getByRole('button', { name: 'Keep', exact: true }).click()
    await expect(phone.getByRole('alert').getByText('Pick at least one die to keep.')).toBeVisible()
    await phone.getByRole('checkbox').first().check()
    for (const p of [page, phone, screen]) await expectNoViolations(p)
    for (const p of [page, phone])
      expect(await p.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0)
    await phone.getByRole('tab', { name: 'Cheats' }).press('Enter')
    await phone.getByRole('button', { name: /^Turn a die/ }).click()
    await expect(phone.getByRole('dialog', { name: 'Turn a die' })).toBeVisible()
    await expectNoViolations(phone)
    await phone.getByRole('button', { name: 'Cancel' }).click()
    await page.getByRole('button', { name: 'Cheat as Axe Npc' }).click()
    await expect(page.getByRole('dialog', { name: 'Axe Npc cheats' })).toBeVisible()
    await expectNoViolations(page)
    await page.getByRole('button', { name: 'Cancel' }).click()
    // At 320 px nothing pushes the page sideways, even with a long item in the pot
    await phone.getByRole('tab', { name: 'Pot' }).press('Enter')
    await phone.getByLabel('Raise the pot').fill('https://example.com/a-very-long-link-without-any-spaces-at-a')
    await phone.getByRole('button', { name: 'Add to the pot' }).click()
    await expect(screen.getByRole('list', { name: 'Added to the pot' })).toBeVisible()
    await phone.getByRole('tab', { name: 'Dice' }).press('Enter')
    for (const p of [page, phone, screen]) {
      await p.setViewportSize({ width: 320, height: 640 })
      expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    }

    // Keeping all five lets the NPC finish: someone wins, or it's a tie that goes to a vote
    for (const box of await phone.getByRole('checkbox').all()) await box.check()
    await phone.getByRole('button', { name: /^Keep and finish/ }).click()
    const next = page.getByRole('button', { name: 'Start the next round' })
    const closeVote = page.getByRole('button', { name: 'Close the vote now' })
    await expect(next.or(closeVote)).toBeVisible()
    for (const p of [page, phone, screen]) await expectNoViolations(p)

    await page.request.delete(`/api/tavern/games/${game.code}`)
    await page.request.delete(`/api/tavern/setups/${id}`)
  })

  test('Arm Wrestle setup, DM, shared screen and player pages meet WCAG 2.2 AA', async ({ page, browser }) => {
    await page.goto('/auth/dev')
    const { id } = await (await page.request.post('/api/tavern/setups', { data: { game: 'arm' } })).json()
    const npcs = [{ id: 'npc-axe', name: 'Axe Npc' }, { id: 'npc-two', name: 'https://example.com/a-very-long-name' }]
    await page.request.put(`/api/tavern/setups/${id}`, { data: { game: 'arm', title: 'Axe arms', characterIds: [], npcs, style: { 'npc-axe': 'defensive' }, wouldCheat: { 'npc-axe': true } } })
    await page.goto(`/tavern/dm/${id}`)
    await expect(page.getByRole('combobox', { name: 'Style' }).first()).toHaveText('Defensive')
    await expect(page.getByRole('checkbox', { name: 'Would cheat' }).first()).toBeChecked()
    await expectNoViolations(page)
    const game = await (await page.request.post('/api/tavern/games', { data: { setupId: id } })).json()
    await page.goto(`/tavern/${game.code}`)

    const phone = await (await browser.newContext()).newPage()
    await phone.goto(`/tavern/${game.code}`)
    await phone.getByRole('button', { name: 'Someone else' }).click()
    await phone.getByLabel('Name').fill('Axe Ava')
    // So strong that she wins every clash, whatever the dice do
    await phone.getByLabel('Str modifier').fill('20')
    await phone.getByRole('button', { name: 'Join', exact: true }).click()
    const screen = await (await browser.newContext()).newPage()
    await screen.goto(`/tavern/${game.code}/screen`)
    await expect(page.getByText('1 player joined')).toBeVisible()
    await expectNoViolations(screen)

    // Three wrestlers: Ava meets the first NPC, and the other has a free pass
    await page.getByRole('button', { name: 'Start the tournament' }).click()
    await expect(screen.getByText('Semi-final 1', { exact: true })).toBeVisible()
    await expect(screen.getByText('Free pass')).toBeVisible()
    await expect(phone.getByRole('button', { name: /^Push/ })).toBeVisible()
    for (const p of [page, phone, screen]) await expectNoViolations(p)
    for (const p of [page, phone])
      expect(await p.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0)

    // A cheat, then a move. Winning with Hold moves the arm 1 at most, so there's always another clash
    await phone.getByRole('tab', { name: 'Cheats' }).press('Enter')
    await phone.getByRole('button', { name: /^Trash talk/ }).click()
    await expect(phone.getByRole('dialog', { name: 'Trash talk' })).toBeVisible()
    await expectNoViolations(phone)
    await phone.getByRole('button', { name: /^Try it/ }).click()
    await expect(phone.getByText(/\(Performance: /)).toBeVisible()
    await phone.getByRole('button', { name: /^Hold/ }).click()
    await expect(phone.getByRole('region', { name: 'The last clash' })).toBeVisible()
    await expect(screen.locator('.slate').getByText(/^(A tie on|.+ wins the clash)/)).toBeVisible()
    for (const p of [page, phone, screen]) await expectNoViolations(p)
    // The log explains the clash, and fits a small phone even with a long name
    for (const p of [page, phone]) {
      const { width, height } = p.viewportSize()!
      await p.getByRole('tab', { name: 'Log' }).press('Enter')
      await expect(p.getByRole('list', { name: /^Game log/ })).toContainText('Clash 1')
      await expectNoViolations(p)
      await p.setViewportSize({ width: 320, height: 640 })
      expect(await p.evaluate(() => [document.documentElement, ...document.querySelectorAll('.tab-content')].every(e => e.scrollWidth <= e.clientWidth))).toBe(true)
      await p.setViewportSize({ width, height })
    }
    await phone.getByRole('tab', { name: 'Bracket' }).press('Enter')
    await page.getByRole('tab', { name: 'Bracket' }).press('Enter')
    // At 320 px nothing pushes the page sideways, even with a long name
    for (const p of [page, phone, screen]) {
      await expectNoViolations(p)
      await p.setViewportSize({ width: 320, height: 640 })
      expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    }

    // Skipping the NPC sends Ava through to the final
    await page.getByRole('tab', { name: 'Table' }).press('Enter')
    page.on('dialog', d => d.accept())
    await page.getByRole('button', { name: 'Edit Axe Npc' }).click()
    await expect(page.getByRole('dialog', { name: 'Edit Axe Npc' }).getByLabel('Str modifier')).toHaveValue('0')
    await expectNoViolations(page)
    await page.getByRole('button', { name: 'Cancel' }).click()
    await page.getByRole('button', { name: 'Skip Axe Npc' }).click()
    await page.getByRole('button', { name: 'Start the next match' }).click()
    await expect(screen.locator('.slate').getByText('Final', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Skip https://' }).click()
    await expect(phone.getByText('You win! You\'re the champion.')).toBeVisible()
    await expect(screen.getByText(/Axe Ava is the champion!/)).toBeVisible()
    for (const p of [page, phone, screen]) await expectNoViolations(p)

    await page.request.delete(`/api/tavern/games/${game.code}`)
    await page.request.delete(`/api/tavern/setups/${id}`)
  })

  /** A darts game with an NPC, joined by Ava, whose Dex gives her nudges to spare. */
  async function darts(page: Page, browser: Browser, game: 'x01' | 'grouping') {
    await page.goto('/auth/dev')
    const { id } = await (await page.request.post('/api/tavern/setups', { data: { game } })).json()
    const npcs = [{ id: 'npc-axe', name: 'https://example.com/a-very-long-name' }]
    await page.request.put(`/api/tavern/setups/${id}`, { data: { game, title: 'Axe darts', stake: 10, characterIds: [], npcs, wouldCheat: { 'npc-axe': true } } })
    await page.goto(`/tavern/dm/${id}`)
    await expect(page.getByLabel('Stake')).toHaveValue('10')
    await expect(page.getByRole('checkbox', { name: 'Would cheat' })).toBeChecked()
    await expectNoViolations(page)
    // It stays an honest game, so nothing gets in Ava's way
    await page.request.put(`/api/tavern/setups/${id}`, { data: { game, title: 'Axe darts', stake: 10, characterIds: [], npcs } })
    const { code } = await (await page.request.post('/api/tavern/games', { data: { setupId: id } })).json()
    await page.goto(`/tavern/${code}`)
    const phone = await (await browser.newContext()).newPage()
    await phone.goto(`/tavern/${code}`)
    await phone.getByRole('button', { name: 'Someone else' }).click()
    await phone.getByLabel('Name').fill('Axe Ava')
    await phone.getByLabel('Dex modifier').fill('20')
    await phone.getByRole('button', { name: 'Join', exact: true }).click()
    const screen = await (await browser.newContext()).newPage()
    await screen.goto(`/tavern/${code}/screen`)
    await expect(page.getByText('1 player joined')).toBeVisible()
    await page.getByRole('button', { name: 'Start the game' }).click()
    await expect(screen.getByText('20 gold', { exact: true })).toBeVisible()
    const pages = [page, phone, screen]
    return {
      phone,
      screen,
      check: async () => {
        for (const p of pages) await expectNoViolations(p)
        for (const p of [page, phone])
          expect(await p.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0)
      },
      // At 320 px nothing pushes the page sideways
      checkNarrow: async () => {
        for (const p of pages) {
          const size = p.viewportSize()!
          await p.setViewportSize({ width: 320, height: 640 })
          expect(await p.evaluate(() => [document.documentElement, ...document.querySelectorAll('.tab-content')].every(e => e.scrollWidth <= e.clientWidth))).toBe(true)
          await p.setViewportSize(size)
        }
      },
      checkCheat: async (name: string) => {
        await phone.getByRole('tab', { name: 'Cheats' }).press('Enter')
        await phone.getByRole('button', { name: new RegExp(`^${name}`) }).click()
        await expect(phone.getByRole('dialog', { name })).toBeVisible()
        await expectNoViolations(phone)
        await phone.getByRole('button', { name: 'Cancel' }).click()
        await phone.getByRole('tab', { name: 'Darts' }).press('Enter')
      },
      clear: async () => {
        await page.request.delete(`/api/tavern/games/${code}`)
        await page.request.delete(`/api/tavern/setups/${id}`)
      },
    }
  }

  test('301 setup, DM, shared screen and player pages meet WCAG 2.2 AA', async ({ page, browser }) => {
    const { phone, screen, check, checkNarrow, checkCheat, clear } = await darts(page, browser, 'x01')
    await phone.getByRole('button', { name: 'Throw dart 1 of 3' }).click()
    await expect(phone.getByRole('button', { name: /^Keep/ })).toBeVisible()
    await check()
    await checkNarrow()
    await checkCheat('Heckle')
    await checkCheat('Lean over the line')

    // With 1 left she needs a double or the bull, so she nudges the dart all the way in
    await page.getByRole('button', { name: 'Edit Axe Ava' }).click()
    await page.getByRole('dialog', { name: 'Edit Axe Ava' }).getByLabel('Left').fill('1')
    await expectNoViolations(page)
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(phone.getByText('1 left', { exact: true })).toBeVisible()
    const further = phone.getByRole('button', { name: /^In to/ })
    while (await further.count()) await further.click()
    await phone.getByRole('button', { name: 'Finish on bull and win!' }).click()
    await expect(phone.getByText('You win the pot: 20 gold.')).toBeVisible()
    await expect(screen.getByText('Axe Ava wins the pot: 20 gold.')).toBeVisible()
    await check()
    await clear()
  })

  test('Closest Grouping setup, DM, shared screen and player pages meet WCAG 2.2 AA', async ({ page, browser }) => {
    const { phone, screen, check, checkNarrow, checkCheat, clear } = await darts(page, browser, 'grouping')
    await phone.getByRole('button', { name: 'Throw your 3 darts' }).click()
    await expect(phone.getByText(/your group is/)).toBeVisible()
    await checkCheat('Lean over the line')
    await phone.getByRole('button', { name: 'Show my group' }).click()
    await expect(phone.getByLabel('Nudges to spend')).toBeVisible()
    await expect(screen.getByText(/^Picking nudges: Axe Ava$/)).toBeVisible()
    await check()
    await checkNarrow()
    await phone.getByRole('button', { name: /^Spend 0/ }).click()
    await expect(phone.getByText(/^Round 1: you/)).toBeVisible()
    await expect(screen.getByText('Round 2', { exact: true })).toBeVisible()
    await check()
    await checkNarrow()
    await clear()
  })
})
