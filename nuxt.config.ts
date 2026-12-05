import tailwind from '@tailwindcss/vite'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  // Production builds use their own folder and content database, so `npm run build` never touches what a running dev server uses
  $production: {
    buildDir: '.nuxt-build',
    content: { _localDatabase: { type: 'sqlite', filename: '.data/content/build.sqlite' } },
  },
    modules: [
    '@nuxt/content',
    '@nuxt/eslint',
    '@nuxt/image',
    '@nuxt/ui',
    '@nuxt/scripts'
  ],
  css: ['@/assets/css/main.css'],
  vite: {
    plugins: [
      tailwind()
    ],
  },
  typescript: {
    typeCheck: true,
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
      partyfinder: { driver: 'netlify-blobs', name: 'party-finder', consistency: 'strong' },
    },
    devStorage: {
      partyfinder: { driver: 'fs', base: './.data/partyfinder' },
    },
  },
  routeRules: {
    // The journal moved from a single markdown page to /journal
    '/c/lore/journal': { redirect: '/journal' },
  },
  app: {
    head: {
      htmlAttrs: {
        lang: 'en',
      },
    },
  },

})