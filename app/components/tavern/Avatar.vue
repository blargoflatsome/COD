<template>
  <svg
    viewBox="0 0 100 120"
    class="tavern-avatar"
    :class="[`stage-${stage}`, { still }]"
    :style="{ '--tunic': `var(${TUNICS[tunic % TUNICS.length]})` }"
    aria-hidden="true"
    focusable="false"
  >
    <g class="figure">
      <!-- legs and body -->
      <rect x="38" y="88" width="9" height="26" rx="3" class="legs" />
      <rect x="53" y="88" width="9" height="26" rx="3" class="legs" />
      <path d="M30 92 Q30 56 50 56 Q70 56 70 92 Z" class="tunic" />
      <!-- arm and mug -->
      <path d="M66 66 Q78 70 76 80" class="arm" />
      <rect x="70" y="72" width="14" height="16" rx="2" class="mug" />
      <path d="M84 76 q6 0 6 5 q0 5 -6 5" class="mug-handle" />
      <ellipse cx="77" cy="72" rx="8" ry="3" class="foam" />
      <!-- head -->
      <circle cx="50" cy="36" r="19" class="face" />
      <g v-if="stage >= 2" class="eyes-heavy">
        <path d="M40 33 h7 M53 33 h7" />
      </g>
      <g v-else class="eyes">
        <circle cx="43" cy="33" r="2.5" />
        <circle cx="57" cy="33" r="2.5" />
      </g>
      <g v-if="stage >= 1" class="cheeks">
        <ellipse cx="38" cy="41" rx="4.5" ry="3" />
        <ellipse cx="62" cy="41" rx="4.5" ry="3" />
      </g>
      <ellipse v-if="stage >= 4" cx="50" cy="46" rx="5" ry="4" class="mouth-open" />
      <path v-else d="M43 45 q7 5 14 0" class="mouth" />
      <!-- vomit -->
      <path v-if="stage >= 4" d="M47 49 q-4 20 -14 34 q14 4 28 0 q-10 -14 -9 -34 Z" class="vomit" />
    </g>
    <g v-if="stage === 2 || stage === 3" class="burp">
      <ellipse cx="80" cy="16" rx="18" ry="10" />
      <text x="80" y="20" text-anchor="middle">burp</text>
    </g>
    <text v-if="stage === 5" x="70" y="40" class="zzz">z z z</text>
  </svg>
</template>

<script setup lang="ts">
// A generic tavern-goer whose look follows the drunk stages (Tavern Games spec "Drinking contest details").
// The stage's words are always shown beside it, so nothing relies on the picture alone.
withDefaults(defineProps<{ stage: number, tunic?: number, still?: boolean }>(), { tunic: 0, still: false })

const TUNICS = ['--color-slatePrimary-400', '--color-slateInfo-400', '--color-slateSuccess-400', '--color-slateSecondary-400', '--color-slateWarning-600', '--color-slateError-600']
</script>

<style scoped>
.tavern-avatar {
  overflow: visible;
}
.figure {
  transform-box: view-box;
  transform-origin: 50px 114px;
}
.legs { fill: var(--color-slateSecondary-700); }
.tunic { fill: var(--tunic); }
.arm {
  fill: none;
  stroke: var(--tunic);
  stroke-width: 7;
  stroke-linecap: round;
}
.mug { fill: var(--color-slateSecondary-400); }
.mug-handle {
  fill: none;
  stroke: var(--color-slateSecondary-400);
  stroke-width: 3;
}
.foam { fill: var(--color-gray-lighter); }
.face {
  fill: var(--color-slateSecondary-100);
  transition: fill 0.6s;
}
.eyes { fill: var(--color-black); }
.eyes-heavy path, .mouth {
  fill: none;
  stroke: var(--color-black);
  stroke-width: 2.5;
  stroke-linecap: round;
}
.mouth-open { fill: var(--color-black); }
.cheeks { fill: var(--color-slateError-400); opacity: 0.8; }
.stage-3 .face, .stage-4 .face, .stage-5 .face { fill: var(--color-slateSuccess-200); }
.vomit { fill: var(--color-slateSuccess-300); }
.burp ellipse {
  fill: var(--color-gray-lighter);
}
.burp text, .zzz {
  font: 700 11px sans-serif;
  fill: var(--color-black);
}
.zzz { fill: var(--color-gray-light); }
/* Passed out: lying on the floor */
.stage-5 .figure { rotate: -90deg; translate: 0 -8px; }

/* Swaying is opt-in, and the page has a pause button (WCAG 2.2.2) */
@media (prefers-reduced-motion: no-preference) {
  .tavern-avatar:not(.still).stage-2 .figure,
  .tavern-avatar:not(.still).stage-3 .figure {
    animation: sway 2.4s ease-in-out infinite;
  }
  .tavern-avatar:not(.still) .burp {
    animation: burp 4s ease-in-out infinite;
  }
}
@keyframes sway {
  0%, 100% { rotate: -5deg; }
  50% { rotate: 5deg; }
}
@keyframes burp {
  0%, 55%, 100% { opacity: 0; }
  65%, 90% { opacity: 1; }
}
</style>
