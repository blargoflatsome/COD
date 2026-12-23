<template>
  <div class="mx-auto max-w-3xl">
    <h1 class="tavern-sign">Art credits</h1>
    <TavernPanel kind="parchment">
      <p class="!mt-0">
        The people in the tavern are pixel art from the Liberated Pixel Cup (LPC), put together with the
        <a :href="GENERATOR">Universal LPC Spritesheet Character Generator</a>. We cut out the frames we use, joined them into one picture, changed colours, and added the tankards, blushes and mess. The room itself is our own.
      </p>
      <h2 class="!mt-6 text-lg">Artists</h2>
      <p>{{ artists.join(', ') }}</p>

      <h2 class="!mt-6 text-lg">Licences</h2>
      <ul class="list-disc pl-5">
        <li v-for="l in licences" :key="l.name"><a :href="l.url">{{ l.name }}</a></li>
      </ul>

      <h2 class="!mt-6 text-lg">Every piece</h2>
      <details v-for="l in atlas" :key="l.name" class="piece">
        <summary>{{ pieceName(l.name) }}</summary>
        <p class="!mt-0">{{ l.authors.join(', ') }}. Licence: {{ l.licence }}. Original file: <code>{{ l.path }}</code></p>
        <ul class="list-disc pl-5">
          <li v-for="u in l.urls" :key="u"><a :href="u">{{ u }}</a></li>
        </ul>
      </details>
    </TavernPanel>
  </div>
</template>

<script setup lang="ts">
import atlas from '#shared/tavern/lpc.json'

// Who drew the tavern's pixel art, as its licences ask (Tavern Games spec "Avatar art").
// The list is written by scripts/lpc-atlas.mjs along with the sprites, so it can't fall behind.
definePageMeta({ navigation: false, layout: 'tavern' })
useSeoMeta({ title: 'Tavern art credits', robots: 'noindex, nofollow' })

const GENERATOR = 'https://github.com/liberatedpixelcup/Universal-LPC-Spritesheet-Character-Generator'
const LICENCE_URLS: Record<string, string> = {
  'CC0': 'https://creativecommons.org/publicdomain/zero/1.0/',
  'CC-BY 3.0': 'https://creativecommons.org/licenses/by/3.0/',
  'CC-BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
  'OGA-BY 3.0': 'https://static.opengameart.org/OGA-BY-3.0.txt',
  'OGA-BY 4.0': 'https://static.opengameart.org/OGA-BY-4.0.txt',
}
const artists = [...new Set(atlas.flatMap(l => l.authors))].sort((a, b) => a.localeCompare(b))
// "3.0+" means that version or any later one
const licences = [...new Set(atlas.map(l => l.licence.replace('+', '')))].sort().map(name => ({ name, url: LICENCE_URLS[name] }))
const pieceName = (name: string) => name.charAt(0).toUpperCase() + name.slice(1).replaceAll('-', ' ')
</script>

<style scoped>
.piece { border-top: 2px solid var(--tavern-ink-soft); overflow-wrap: anywhere; }
.piece summary { min-height: 2.75rem; padding-block: 0.6rem; cursor: pointer; font-weight: 700; }
</style>
