<template>
  <div class="tavern-room">
    <header class="beam">
      <NuxtLink to="/tavern" class="beam-link">Tavern Games</NuxtLink>
      <NuxtLink to="/" class="beam-link">Leave the tavern</NuxtLink>
    </header>
    <UMain as="main" class="tavern-main">
      <slot />
    </UMain>
    <footer class="floor">
      <NuxtLink to="/tavern/credits">Art credits</NuxtLink>
      <span>Copyright © {{ new Date().getFullYear() }} Jordan Buermann</span>
    </footer>
  </div>
</template>

<script setup lang="ts">
// Tavern Games' own look (tavern.css). The class goes on <html> so menus and messages, which Nuxt
// UI draws at the end of the page, are themed too.
useHead({ htmlAttrs: { class: 'tavern' } })
</script>
