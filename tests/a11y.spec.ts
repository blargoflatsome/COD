import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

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

for (const path of ['/', '/journal', '/despair', '/c/npc/silas', '/schedule']) {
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
})
