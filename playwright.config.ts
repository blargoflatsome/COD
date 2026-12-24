import { defineConfig, devices } from '@playwright/test'

// Accessibility check (WCAG 2.2 AA) of the main pages: `npm run check:a11y`.
// Runs against the dev server, since Party Finder's storage only works on Netlify in a production build.
export default defineConfig({
  testDir: 'tests',
  timeout: 90_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: 'http://localhost:3000' },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
    // Lets the DM pages be tested signed in (/auth/dev). Locally .env has it.
    env: process.env.CI ? { NUXT_TAVERN_ADMINS: 'axe' } : {},
  },
})
