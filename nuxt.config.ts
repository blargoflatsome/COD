import { execSync } from 'node:child_process'
import tailwind from '@tailwindcss/vite'

// `nuxt build` / `nuxt generate` use their own folder and content database, so a build never
// touches what a running dev server uses. (`nuxt prepare` and typecheck still use .nuxt.)
// (Node's types aren't loaded for this file, hence the cast.)
const argv = (globalThis as { process?: { argv: string[] } }).process?.argv ?? []
const isBuild = argv.some(arg => arg === 'build' || arg === 'generate')

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  ...(isBuild && { buildDir: '.nuxt-build' }),
  // Nuxt watches every folder here. The worktrees in .claude have their own node_modules, and
  // watching those took dev over 5 GB of memory.
  ignore: ['.claude'],
    modules: [
    '@nuxt/content',
    '@nuxt/eslint',
    '@nuxt/image',
    '@nuxt/ui',
    '@nuxt/scripts',
    'nuxt-auth-utils',
  ],
  // Tavern Games. Set by NUXT_* env vars: .env locally, Netlify live (see README).
  runtimeConfig: {
    tavernCreateSecret: '',
    // GitHub usernames that count as DM, comma-separated
    tavernAdmins: '',
    public: {
      tavernUrl: 'http://localhost:8787',
    },
  },
  css: ['@/assets/css/main.css'],
  vite: {
    plugins: [
      tailwind()
    ],
  },
  typescript: {
    // Builds run their own check (hooks, below). Not in dev: the checkers run inside the dev server and took
    // it to 6-8 GB of memory after edits and restarts. The editor, `npm run typecheck`, builds and GitHub's
    // check still show type errors.
    typeCheck: false,
  },
  hooks: {
    // Type-check a build against the types it just wrote. Nuxt's own check (typeCheck: 'build') follows
    // tsconfig.json to .nuxt, which a build doesn't refresh: it can be out of date or hold dev-only types.
    'build:done': () => {
      if (isBuild) execSync('npx vue-tsc -b tsconfig.build.json', { stdio: 'inherit' })
    },
  },
  ui: {
    // The site is always dark: no light mode or colour-mode switching
    colorMode: false,
		theme: {
			colors: [
				'primary',
				'secondary',
				'success',
				'info',
				'warning',
				'error',
				'neutral',
			],
		},
	},
  content: {
    ...(isBuild && { _localDatabase: { type: 'sqlite' as const, filename: '.data/content/build.sqlite' } }),
    renderer: {
      anchorLinks: {
        h1: false,
        h2:  false,
        h3:  false,
        h4:  false,
        h5:  false,
        h6:  false,
      }
    }
  },
  nitro: {
    // Party Finder (scheduler) data. On Netlify it lives in Netlify Blobs;
    // in `npm run dev` it's kept in .data/partyfinder (gitignored).
    storage: {
      partyfinder: { driver: '~~/server/drivers/freshNetlifyBlobs', name: 'party-finder', consistency: 'strong' },
      // Tavern Games: the party's characters, game setups and live room codes
      tavern: { driver: '~~/server/drivers/freshNetlifyBlobs', name: 'tavern', consistency: 'strong' },
      // DM Screen: what its tools keep
      dmscreen: { driver: '~~/server/drivers/freshNetlifyBlobs', name: 'dm-screen', consistency: 'strong' },
    },
    devStorage: {
      partyfinder: { driver: 'fs', base: './.data/partyfinder' },
      tavern: { driver: 'fs', base: './.data/tavern' },
      dmscreen: { driver: 'fs', base: './.data/dmscreen' },
      // Nitro's own, plus `ignore`. Every build replaces .nuxt/dev, and Node on Windows reports a deleted
      // folder it's watching forever: 1.5 CPU cores and gigabytes of memory (nodejs/node#61398).
      build: { driver: 'fs', base: './.nuxt', ignore: ['**/node_modules/**', '**/.git/**', '**/.nuxt/dev'] },
    },
  },
  routeRules: {
    // The journal moved from a single markdown page to /journal
    '/c/lore/journal': { redirect: '/journal' },
    // The DM's pages moved out of the Tavern to the DM Screen
    '/tavern/dm/characters': { redirect: '/dm/characters' },
    '/tavern/dm/downtimes': { redirect: '/dm/downtimes' },
  },
  app: {
    head: {
      htmlAttrs: {
        lang: 'en',
      },
    },
  },

})