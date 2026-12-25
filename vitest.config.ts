import { defineConfig } from 'vitest/config'

// Unit tests for plain TS rules (shared/). Page checks are Playwright, in tests/.
export default defineConfig({
  test: {
    include: ['shared/**/*.test.ts', 'server/**/*.test.ts'],
  },
})
