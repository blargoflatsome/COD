// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt({
  files: ['**/*.vue'],
  rules: {
    // Use the theme's colours (text-muted, bg-elevated, border-default…) or the site's
    // --color-gray-* tokens, not Tailwind's numbered greys, which are blue-tinted.
    'vue/no-restricted-class': ['error', '/^(?:[a-z-]+:)*(?:bg|text|border|ring|divide|outline|from|via|to|fill|stroke|placeholder)-(?:gray|slate|zinc)-[0-9]+(?:/[0-9]+)?$/'],
  },
})
