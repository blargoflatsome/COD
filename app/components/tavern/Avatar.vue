<template>
  <svg
    viewBox="0 0 120 130"
    class="tavern-avatar"
    :class="[`stage-${stage}`, `cls-${avatar.cls}`, { still, drinking, [`react-${reaction}`]: reaction }]"
    :style="paint"
    aria-hidden="true"
    focusable="false"
  >
    <!-- Light from the candle on the table: a highlight up top, shadow below and to the side -->
    <defs>
      <radialGradient :id="`${uid}-round`" cx="0.38" cy="0.3" r="0.8">
        <stop offset="0" class="lit" />
        <stop offset="0.45" class="clear" />
        <stop offset="1" class="dim" />
      </radialGradient>
      <linearGradient :id="`${uid}-side`" x1="0" y1="0" x2="1" y2="0.35">
        <stop offset="0" class="lit-soft" />
        <stop offset="0.45" class="clear" />
        <stop offset="1" class="dim" />
      </linearGradient>
    </defs>
    <g class="body">
      <!-- Behind the body: halo, cape, hood, long hair, lute -->
      <ellipse v-if="avatar.species === 'aasimar'" cx="60" cy="22" rx="17" ry="4.5" class="halo" />
      <path v-if="avatar.cls === 'paladin'" d="M16 130 Q15 88 40 81 L80 81 Q105 88 104 130 Z" class="cape" />
      <template v-if="hood">
        <path d="M35 72 Q33 20 60 16 Q87 20 85 72 Z" class="hood" />
        <path d="M35 72 Q33 20 60 16 Q87 20 85 72 Z" :fill="side" class="shade" />
      </template>
      <path v-else-if="avatar.species === 'elf' && !hairless" d="M40 40 Q38 23 60 23 Q82 23 80 40 L85 78 L72 74 L74 46 L46 46 L48 74 L35 78 Z" class="hair" />
      <path v-if="avatar.cls === 'bard'" d="M30 130 L15 72" class="lute" />
      <rect v-if="avatar.cls === 'bard'" x="10" y="64" width="9" height="11" rx="2" class="lute-head" />

      <!-- Torso and clothes -->
      <rect x="53" y="58" width="14" height="26" class="skin" />
      <path d="M53 60 h14 v10 q-7 4 -14 0 Z" class="shadow" />
      <path d="M20 130 Q20 88 44 81 L76 81 Q100 88 100 130 Z" class="outfit" />
      <path d="M20 130 Q20 88 44 81 L76 81 Q100 88 100 130 Z" :fill="side" class="shade" />
      <g v-if="avatar.cls === 'barbarian'">
        <path d="M84 82 L42 130" class="strap" />
        <path d="M21 98 Q25 80 44 77 Q52 84 60 79 Q68 84 76 77 Q95 80 99 98 Q90 92 84 97 Q76 90 68 95 Q60 88 52 95 Q44 90 36 97 Q28 92 21 98 Z" class="fur" />
      </g>
      <g v-else-if="avatar.cls === 'bard'">
        <ellipse cx="60" cy="83" rx="15" ry="4" class="ruff" />
        <circle cx="60" cy="96" r="1.8" class="gold" />
        <circle cx="60" cy="106" r="1.8" class="gold" />
        <circle cx="60" cy="116" r="1.8" class="gold" />
      </g>
      <g v-else-if="avatar.cls === 'cleric'">
        <rect x="50" y="82" width="20" height="48" class="tabard" />
        <circle cx="60" cy="100" r="5" class="symbol" />
      </g>
      <g v-else-if="avatar.cls === 'druid'">
        <path d="M48 81 L60 96 L72 81" class="trim-line" />
        <ellipse cx="46" cy="92" rx="4" ry="2.2" transform="rotate(-30 46 92)" class="leaf" />
      </g>
      <g v-else-if="avatar.cls === 'fighter'">
        <path d="M24 96 H96 M22 104 H98 M21 112 H99 M20 120 H100" class="mail" />
        <ellipse cx="30" cy="90" rx="11" ry="7" class="plate" />
        <ellipse cx="90" cy="90" rx="11" ry="7" class="plate" />
        <ellipse cx="30" cy="90" rx="11" ry="7" :fill="round" class="shade" />
        <ellipse cx="90" cy="90" rx="11" ry="7" :fill="round" class="shade" />
        <rect x="20" y="122" width="80" height="5" class="belt" />
      </g>
      <g v-else-if="avatar.cls === 'monk'">
        <path d="M47 81 L60 104 L73 81 Z" class="skin" />
        <path d="M44 81 L64 130" class="trim-line" />
        <rect x="20" y="114" width="80" height="6" class="sash" />
      </g>
      <g v-else-if="avatar.cls === 'paladin'">
        <path d="M44 81 L60 92 L76 81" class="trim-line gold-line" />
        <circle cx="60" cy="104" r="6.5" class="emblem" />
        <ellipse cx="29" cy="90" rx="13" ry="8" class="plate" />
        <ellipse cx="91" cy="90" rx="13" ry="8" class="plate" />
        <ellipse cx="29" cy="90" rx="13" ry="8" :fill="round" class="shade" />
        <ellipse cx="91" cy="90" rx="13" ry="8" :fill="round" class="shade" />
      </g>
      <g v-else-if="avatar.cls === 'ranger'">
        <path d="M48 81 L60 100 L72 81 Z" class="tunic" />
        <path d="M82 84 L40 130" class="strap" />
      </g>
      <g v-else-if="avatar.cls === 'rogue'">
        <path d="M38 84 L80 130" class="strap" />
        <rect x="49" y="99" width="3" height="11" transform="rotate(-42 50 104)" class="blade" />
        <rect x="63" y="114" width="3" height="11" transform="rotate(-42 64 119)" class="blade" />
      </g>
      <g v-else-if="avatar.cls === 'sorcerer'">
        <path d="M42 81 L38 70 L50 80 M78 81 L82 70 L70 80" class="collar" />
        <path d="M24 100 l2 -5 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 Z" class="spark" />
        <path d="M92 112 l1.5 -4 l1.5 4 l4 1.5 l-4 1.5 l-1.5 4 l-1.5 -4 l-4 -1.5 Z" class="spark" />
      </g>
      <g v-else-if="avatar.cls === 'warlock'">
        <path d="M54 82 V130 M66 82 V130" class="trim-line warlock-trim" />
        <ellipse cx="60" cy="96" rx="6" ry="4" class="amulet" />
        <circle cx="60" cy="96" r="1.8" class="pupil" />
      </g>
      <g v-else-if="avatar.cls === 'wizard'">
        <path d="M32 104 l1.5 -4 l1.5 4 l4 1.5 l-4 1.5 l-1.5 4 l-1.5 -4 l-4 -1.5 Z" class="star" />
        <path d="M80 118 l1.5 -4 l1.5 4 l4 1.5 l-4 1.5 l-1.5 4 l-1.5 -4 l-4 -1.5 Z" class="star" />
        <path d="M60 96 l1.5 -4 l1.5 4 l4 1.5 l-4 1.5 l-1.5 4 l-1.5 -4 l-4 -1.5 Z" class="star" />
      </g>

      <!-- Resting arm -->
      <path d="M30 92 Q25 116 40 124" class="sleeve-ink" />
      <path d="M30 92 Q25 116 40 124" class="sleeve" />
      <circle cx="42" cy="124" r="5" class="skin" />
      <circle cx="42" cy="124" r="5" :fill="round" class="shade" />

      <!-- Head -->
      <g class="head" :transform="headScale">
        <!-- Ears sit behind the face -->
        <template v-if="!hood && avatar.species !== 'dragonborn'">
          <template v-if="avatar.species === 'elf'">
            <path d="M43 42 L25 28 L42 51 Z" class="skin" />
            <path d="M77 42 L95 28 L78 51 Z" class="skin" />
          </template>
          <template v-else-if="pointy">
            <path d="M43 42 L32 35 L42 51 Z" class="skin" />
            <path d="M77 42 L88 35 L78 51 Z" class="skin" />
          </template>
          <template v-else>
            <ellipse cx="41" cy="47" rx="3.5" ry="5" class="skin" />
            <ellipse cx="79" cy="47" rx="3.5" ry="5" class="skin" />
          </template>
        </template>

        <template v-if="avatar.species === 'dragonborn'">
          <path d="M47 28 Q38 16 33 7 Q45 13 53 25 Z" class="horn" />
          <path d="M73 28 Q82 16 87 7 Q75 13 67 25 Z" class="horn" />
          <path d="M41 44 L33 40 L41 52 Z M79 44 L87 40 L79 52 Z" class="skin frill" />
          <path d="M42 46 Q42 22 60 22 Q78 22 78 46 Q79 66 60 68 Q41 66 42 46 Z" class="skin face" />
          <path d="M42 46 Q42 22 60 22 Q78 22 78 46 Q79 66 60 68 Q41 66 42 46 Z" :fill="round" class="shade" />
          <ellipse cx="60" cy="57" rx="11" ry="8" class="muzzle" />
          <circle cx="56" cy="53.5" r="1.2" class="dark" />
          <circle cx="64" cy="53.5" r="1.2" class="dark" />
          <path d="M55 23 l2 -5 l2 5 M61 23 l2 -5 l2 5" class="skin ridge" />
        </template>
        <template v-else>
          <ellipse cx="60" cy="46" :rx="faceRx" ry="20" class="skin face" />
          <ellipse cx="60" cy="46" :rx="faceRx" ry="20" :fill="round" class="shade" />
        </template>

        <!-- Drunk-stage face: green tint from Poisoned on -->
        <ellipse v-if="stage >= 3" cx="60" cy="46" rx="19" ry="20" class="green" />
        <g v-if="stage >= 1 && avatar.species !== 'dragonborn'" class="cheeks">
          <ellipse cx="49" cy="52" rx="4" ry="2.6" />
          <ellipse cx="71" cy="52" rx="4" ry="2.6" />
        </g>
        <g v-if="closedEyes" class="lines">
          <path d="M50 44 q3 2 6 0 M64 44 q3 2 6 0" />
        </g>
        <!-- Heavy lids from Sways on: only the lower half of each eye shows -->
        <g v-else-if="stage >= 2" class="eyes">
          <path d="M49.8 43 h6.4 a3.2 3.4 0 0 1 -6.4 0 Z M63.8 43 h6.4 a3.2 3.4 0 0 1 -6.4 0 Z" class="sclera" />
          <circle cx="53.2" cy="44.6" r="1.7" class="iris" />
          <circle cx="67.2" cy="44.6" r="1.7" class="iris" />
          <path d="M49.4 43 h7.2 M63.4 43 h7.2" class="lid" />
        </g>
        <g v-else class="eyes">
          <ellipse cx="53" cy="43" rx="3.2" ry="3.6" class="sclera" />
          <ellipse cx="67" cy="43" rx="3.2" ry="3.6" class="sclera" />
          <circle cx="53.5" cy="43.6" r="2.1" class="iris" />
          <circle cx="67.5" cy="43.6" r="2.1" class="iris" />
          <circle cx="54.3" cy="42.5" r="0.8" class="glint" />
          <circle cx="68.3" cy="42.5" r="0.8" class="glint" />
        </g>
        <path v-if="avatar.species !== 'dragonborn'" :d="stage >= 2 ? 'M49 37.5 q4 1.5 8 1 M63 38.5 q4 0.5 8 -1' : 'M49 38 q4 -2.4 8 -0.6 M63 37.4 q4 -1.8 8 0.6'" class="brow" />
        <path v-if="!['gnome', 'dragonborn'].includes(avatar.species)" d="M60 46 q2.4 3.4 -0.6 4.6" class="nose-line" />
        <circle v-if="avatar.species === 'gnome'" cx="60" cy="50" r="4.5" class="skin nose" />
        <g v-if="avatar.species !== 'dragonborn'">
          <ellipse v-if="stage === 4 || drinking" cx="60" cy="57" rx="4" ry="3.2" class="dark" />
          <path v-else d="M54 55.5 q6 5.5 12 0 q-6 1.8 -12 0 Z" class="smile" />
        </g>
        <g v-if="avatar.species === 'orc'" class="tusk">
          <path d="M53.5 58 l1.6 -5.5 l1.6 5.5 Z" />
          <path d="M63.3 58 l1.6 -5.5 l1.6 5.5 Z" />
        </g>
        <g v-if="avatar.species === 'goliath'" class="markings">
          <path d="M47 34 l5 6 M73 34 l-5 6 M60 27 v7 M48 50 l-3 4 M72 50 l3 4" />
        </g>

        <!-- Hair and beards -->
        <template v-if="!hairless && !hood">
          <path v-if="avatar.species === 'dwarf'" d="M41 49 Q42 74 60 79 Q78 74 79 49 Q72 59 60 59 Q48 59 41 49 Z" class="hair" />
          <path v-if="avatar.species === 'dwarf'" d="M51 55 q9 -4 18 0 q-9 3 -18 0 Z" class="hair" />
          <path v-if="avatar.species === 'dwarf'" d="M51 63 q1 7 4 11 M60 64 v12 M69 63 q-1 7 -4 11" class="strands" />
          <g v-if="avatar.species === 'halfling'" class="hair">
            <circle cx="45" cy="33" r="6" /><circle cx="52" cy="28" r="6" /><circle cx="60" cy="26" r="6" />
            <circle cx="68" cy="28" r="6" /><circle cx="75" cy="33" r="6" />
          </g>
          <g v-else-if="avatar.species === 'gnome'" class="hair">
            <ellipse cx="41" cy="36" rx="5" ry="7" /><ellipse cx="79" cy="36" rx="5" ry="7" />
            <ellipse cx="60" cy="27" rx="9" ry="4" />
          </g>
          <rect v-else-if="avatar.species === 'orc'" x="55" y="20" width="10" height="16" rx="4" class="hair" />
          <template v-else-if="!headgear">
            <path d="M41 44 Q39 23 60 24 Q81 23 79 44 Q74 31 60 31 Q46 31 41 44 Z" class="hair" />
            <path d="M46 31 Q51 26.5 60 26.5" class="sheen" />
          </template>
        </template>

        <!-- Horns poke through hoods and hats -->
        <g v-if="avatar.species === 'tiefling'" class="horn">
          <path d="M48 30 Q36 21 39 9 Q44 18 53 26 Z" />
          <path d="M72 30 Q84 21 81 9 Q76 18 67 26 Z" />
        </g>

        <!-- Headgear -->
        <template v-if="hood">
          <path d="M39 48 Q38 20 60 19 Q82 20 81 48 Q77 30 60 29 Q43 30 39 48 Z" class="hood" />
          <path d="M39 48 Q38 20 60 19 Q82 20 81 48 Q77 30 60 29 Q43 30 39 48 Z" :fill="round" class="shade" />
        </template>
        <g v-if="avatar.cls === 'wizard'" class="hat">
          <path d="M44 32 L66 0 L77 32 Z" />
          <path d="M33 32 Q60 26 87 32 Q60 38 33 32 Z" />
          <path d="M63 20 l1.2 -3 l1.2 3 l3 1.2 l-3 1.2 l-1.2 3 l-1.2 -3 l-3 -1.2 Z" class="star" />
        </g>
        <g v-else-if="avatar.cls === 'bard'">
          <path d="M40 32 Q41 20 60 20 Q79 20 80 32 Z" class="cap" />
          <path d="M77 25 Q95 8 93 2 Q86 14 73 22 Z" class="feather" />
        </g>
        <g v-else-if="avatar.cls === 'druid'" class="leaf">
          <ellipse cx="44" cy="31" rx="4" ry="2" transform="rotate(-40 44 31)" />
          <ellipse cx="52" cy="27" rx="4" ry="2" transform="rotate(-20 52 27)" />
          <ellipse cx="60" cy="26" rx="4" ry="2" />
          <ellipse cx="68" cy="27" rx="4" ry="2" transform="rotate(20 68 27)" />
          <ellipse cx="76" cy="31" rx="4" ry="2" transform="rotate(40 76 31)" />
        </g>
      </g>

      <!-- Drinking arm: lifts the mug to the mouth -->
      <g class="arm">
        <path d="M88 89 Q93 106 78 108" class="sleeve-ink" />
        <path d="M88 89 Q93 106 78 108" class="sleeve" />
        <!-- A wooden tankard: staves, iron hoops and a head of foam -->
        <g class="mug">
          <path d="M75 101 q6 0 6 5 q0 5 -6 5" class="mug-handle" />
          <rect x="62" y="98" width="13" height="16" rx="1.5" class="mug-body" />
          <path d="M66.3 99 v15 M70.7 99 v15" class="stave" />
          <rect x="62" y="98" width="13" height="16" rx="1.5" :fill="side" class="shade" />
          <rect x="61.4" y="101.2" width="14.2" height="2.2" rx="0.6" class="hoop" />
          <rect x="61.4" y="109.6" width="14.2" height="2.2" rx="0.6" class="hoop" />
          <path d="M61.6 99.6 q-0.8 -3.8 3 -3.6 q1.6 -2.5 4.2 -1.1 q2.6 -1.6 4.4 0.8 q3.2 0.2 2.2 3.9 Z" class="foam" />
          <path d="M71.6 99.4 v2.6 a1.1 1.1 0 0 0 2.2 0 v-2.6 Z" class="foam drip" />
        </g>
        <circle cx="78" cy="107" r="5" class="skin" />
        <circle cx="78" cy="107" r="5" :fill="round" class="shade" />
      </g>

      <path v-if="stage === 4" d="M44 130 Q46 118 60 120 Q76 117 78 130 Z" class="vomit" />
    </g>

    <g v-if="reaction" class="bubble">
      <ellipse cx="96" cy="16" rx="22" ry="11" />
      <text x="96" y="20" text-anchor="middle">{{ reaction === 'pass' ? 'Ahh!' : 'Urk!' }}</text>
    </g>
    <g v-else-if="stage === 2 || stage === 3" class="bubble burp">
      <ellipse cx="96" cy="16" rx="20" ry="10" />
      <text x="96" y="20" text-anchor="middle">burp</text>
    </g>
    <text v-if="stage === 5" x="84" y="30" class="zzz">z z z</text>
  </svg>
</template>

<script setup lang="ts">
import { HAIR, HAIRLESS, skinsFor, type Avatar } from '#shared/tavern/avatar'

// A character seated at the tavern table (Tavern Games spec "Avatars"): their species and class,
// their drunk stage, and a drink when `sips` goes up. The words beside it always say the same
// thing, so nothing relies on the picture alone.
const props = withDefaults(defineProps<{
  avatar: Avatar
  stage: number
  /** Saves made so far; each rise plays a drink. */
  sips?: number
  /** Whether the latest save was kept down. */
  lastResult?: boolean | null
  still?: boolean
}>(), { sips: 0, lastResult: null, still: false })

const DRINK_MS = 1400
const REACT_MS = 1800

// Unique per avatar, since many share a page and gradient ids are page-wide
const uid = useId()
const round = `url(#${uid}-round)`
const side = `url(#${uid}-side)`
const faceRx = computed(() => props.avatar.species === 'dwarf' ? 21 : 19)
const hood = computed(() => ['ranger', 'rogue', 'warlock'].includes(props.avatar.cls))
const headgear = computed(() => ['wizard', 'bard'].includes(props.avatar.cls))
const hairless = computed(() => HAIRLESS.includes(props.avatar.species))
const pointy = computed(() => ['orc', 'tiefling', 'gnome'].includes(props.avatar.species))
// Smaller folk get a smaller head, scaled from the neck
const headScale = computed(() => ['halfling', 'gnome'].includes(props.avatar.species) ? 'translate(60 66) scale(0.88) translate(-60 -66)' : undefined)
const paint = computed(() => {
  const skins = skinsFor(props.avatar.species)
  return {
    '--skin': `var(${skins[props.avatar.skin]?.color ?? skins[0]!.color})`,
    '--hair': `var(${HAIR[props.avatar.hair]?.color ?? HAIR[0]!.color})`,
  }
})

// Plays one drink per new save, then a reaction. Reduced motion shows the same poses without
// the movement between them (the CSS below).
const drinking = ref(false)
const reaction = ref<'pass' | 'fail' | null>(null)
const closedEyes = computed(() => drinking.value || props.stage === 5)
let queued = 0
let running = false
let timer: ReturnType<typeof setTimeout> | undefined
const wait = (ms: number) => new Promise<void>((resolve) => {
  timer = setTimeout(resolve, ms)
})

watch(() => props.sips, (now, before) => {
  if (before === undefined || now <= before) return
  queued += now - before
  play()
})

async function play() {
  if (running) return
  running = true
  reaction.value = null
  while (queued > 0) {
    queued--
    drinking.value = true
    await wait(DRINK_MS)
    drinking.value = false
    await wait(150)
  }
  reaction.value = props.lastResult === null ? null : props.lastResult ? 'pass' : 'fail'
  await wait(REACT_MS)
  reaction.value = null
  running = false
}

onBeforeUnmount(() => clearTimeout(timer))
</script>

<style scoped>
.tavern-avatar {
  overflow: visible;
  --outfit: var(--color-slateSecondary-400);
  /* Outlines: a near-black tinted by the clothes, so lines sit with the colours */
  --ink: color-mix(in oklab, var(--color-black) 82%, var(--outfit));
  --brow: color-mix(in oklab, var(--hair) 80%, var(--color-black));
}
/* Clothes by class, from the site's theme colours */
.cls-barbarian { --outfit: var(--skin); }
.cls-bard { --outfit: var(--color-slatePrimary-400); }
.cls-cleric { --outfit: var(--color-gray-light); }
.cls-druid { --outfit: var(--color-slateSuccess-500); }
.cls-fighter { --outfit: var(--color-slateNeutral-600); }
.cls-monk { --outfit: var(--color-slateWarning-600); }
.cls-paladin { --outfit: var(--color-slateNeutral-300); }
.cls-ranger { --outfit: var(--color-slateSuccess-700); }
.cls-rogue { --outfit: var(--color-slateNeutral-800); }
.cls-sorcerer { --outfit: var(--color-slateError-700); }
.cls-warlock { --outfit: var(--color-slateNeutral-950); }
.cls-wizard { --outfit: var(--color-slateInfo-500); }

.body, .head, .arm, .mug {
  transform-box: view-box;
}
.body { transform-origin: 60px 130px; }
.head { transform-origin: 60px 66px; }
.arm { transform-origin: 88px 89px; }
.mug { transform-origin: 78px 107px; }

.skin { fill: var(--skin); }
/* Cartoon outlines round the big shapes */
.skin, .hair, .outfit, .hood, .cape, .plate, .horn, .hat path:not(.star), .cap, .feather,
.mug-body, .tabard, .fur, .ruff, .tusk, .lute-head, .foam, .hoop, .emblem, .amulet {
  stroke: var(--ink);
  stroke-width: 1.3;
  stroke-linejoin: round;
}
.shade { pointer-events: none; }
.lit { stop-color: var(--color-white); stop-opacity: 0.3; }
.lit-soft { stop-color: var(--color-white); stop-opacity: 0.12; }
.clear { stop-color: var(--color-white); stop-opacity: 0; }
.dim { stop-color: var(--color-black); stop-opacity: 0.4; }
.shadow { fill: var(--color-black); opacity: 0.28; }
.face { transition: fill 0.6s; }
.hair { fill: var(--hair); }
.outfit { fill: var(--outfit); }
.sleeve, .sleeve-ink {
  fill: none;
  stroke: var(--outfit);
  stroke-width: 9;
  stroke-linecap: round;
}
.sleeve-ink { stroke: var(--ink); stroke-width: 11.6; }
.cls-barbarian .sleeve, .cls-monk .sleeve { stroke: var(--skin); }
/* Black clothes get a lighter edge so they don't vanish on the dark page */
.cls-warlock, .cls-rogue { --ink: var(--color-slateNeutral-600); }
.dark, .pupil { fill: var(--color-black); }
.sclera { fill: var(--color-gray-lighter); stroke: var(--ink); stroke-width: 0.6; }
.iris { fill: var(--color-black); }
.glint { fill: var(--color-white); }
.lid {
  stroke: var(--ink);
  stroke-width: 1.6;
  stroke-linecap: round;
}
.brow {
  fill: none;
  stroke: var(--brow);
  stroke-width: 1.8;
  stroke-linecap: round;
}
.nose-line {
  fill: none;
  stroke: var(--ink);
  stroke-width: 1.1;
  stroke-linecap: round;
  opacity: 0.5;
}
.smile {
  fill: var(--color-slateSecondary-900);
  stroke: var(--color-black);
  stroke-width: 1;
  stroke-linejoin: round;
}
.sheen, .strands {
  fill: none;
  stroke: var(--color-white);
  stroke-width: 1.6;
  stroke-linecap: round;
  opacity: 0.3;
}
.strands { stroke: var(--color-black); stroke-width: 1; opacity: 0.3; }
.lines {
  fill: none;
  stroke: var(--color-black);
  stroke-width: 2.2;
  stroke-linecap: round;
}
.cheeks { fill: var(--color-slateError-400); opacity: 0.75; }
.green { fill: var(--color-slateSuccess-300); opacity: 0.45; }
.muzzle { fill: var(--color-white); opacity: 0.18; }
.frill { opacity: 0.85; }
.ridge { stroke: var(--ink); stroke-width: 0.8; }
.horn {
  fill: var(--color-slateNeutral-800);
  --ink: var(--color-slateNeutral-500);
}
.tusk { fill: var(--color-slateSecondary-50); }
.markings {
  fill: none;
  stroke: var(--color-slateNeutral-900);
  stroke-width: 1.6;
  stroke-linecap: round;
  opacity: 0.6;
}
.halo {
  fill: none;
  stroke: var(--color-slateWarning-300);
  stroke-width: 2.4;
}
.cape { fill: var(--color-slatePrimary-400); }
.hood { fill: var(--outfit); }
.cls-ranger .hood { fill: var(--color-slateSuccess-800); }
.lute {
  stroke: var(--color-slateSecondary-400);
  stroke-width: 5;
  stroke-linecap: round;
}
.lute-head { fill: var(--color-slateSecondary-600); }
.strap {
  stroke: var(--color-slateSecondary-700);
  stroke-width: 6;
}
.fur { fill: var(--color-slateSecondary-600); }
.ruff { fill: var(--color-gray-lighter); }
.gold, .symbol { fill: var(--color-slateWarning-400); }
.gold-line { stroke: var(--color-slateWarning-400) !important; }
.tabard { fill: var(--color-slateWarning-600); }
.symbol { fill: var(--color-gray-lighter); }
.trim-line {
  fill: none;
  stroke: var(--color-slateSecondary-700);
  stroke-width: 2;
}
.warlock-trim { stroke: var(--color-slateInfo-400); }
.leaf, .leaf ellipse { fill: var(--color-slateSuccess-300); }
.mail {
  stroke: var(--color-slateNeutral-800);
  stroke-width: 1.5;
  stroke-dasharray: 2 2;
}
.plate { fill: var(--color-slateNeutral-200); stroke: var(--color-slateNeutral-600); }
.belt, .sash { fill: var(--color-slateSecondary-700); }
.cls-monk .sash { fill: var(--color-slatePrimary-400); }
.emblem { fill: var(--color-slateWarning-400); }
.tunic { fill: var(--color-slateSecondary-600); }
.blade { fill: var(--color-slateNeutral-300); }
.collar {
  fill: none;
  stroke: var(--color-slateError-500);
  stroke-width: 2.5;
}
.spark, .star { fill: var(--color-slateWarning-300); }
.amulet { fill: var(--color-slateWarning-400); }
.hat path:not(.star) { fill: var(--color-slateInfo-600); }
.cap { fill: var(--color-slatePrimary-600); }
.feather { fill: var(--color-slateError-400); }
.mug-body { fill: var(--color-slateSecondary-400); }
.mug-handle {
  fill: none;
  stroke: var(--ink);
  stroke-width: 3.4;
  stroke-linecap: round;
}
.stave {
  stroke: var(--color-slateSecondary-600);
  stroke-width: 0.8;
}
.hoop { fill: var(--color-slateNeutral-500); stroke-width: 0.6; }
.foam { fill: var(--color-gray-lighter); stroke-width: 0.8; }
.vomit { fill: var(--color-slateSuccess-300); }
.bubble {
  transform-box: fill-box;
  transform-origin: center;
}
.bubble ellipse { fill: var(--color-gray-lighter); }
.bubble text, .zzz {
  font: 700 11px sans-serif;
  fill: var(--color-black);
}
.zzz { fill: var(--color-gray-light); }

/* Passed out: slumped onto the table */
.stage-5 .body { rotate: 8deg; translate: 0 10px; }
.stage-5 .head { rotate: 55deg; translate: 6px 22px; }

/* Mug at the mouth: the pose while drinking, held still when motion is reduced or paused */
.drinking .arm { rotate: 100deg; translate: -8px -16px; }
.drinking .mug { rotate: -150deg; }
.drinking .head { rotate: -10deg; }
/* The raised sleeve can't bend at the elbow, so only the hand and mug show at the mouth */
.drinking .arm :is(.sleeve, .sleeve-ink) { opacity: 0; }
.react-fail .face { fill: var(--color-slateSuccess-300); }

/* Movement is opt-in, and the table has a pause button (WCAG 2.2.2) */
@media (prefers-reduced-motion: no-preference) {
  .tavern-avatar:not(.still) .body {
    animation: breathe 4s ease-in-out infinite;
  }
  .tavern-avatar:not(.still).stage-2 .body,
  .tavern-avatar:not(.still).stage-3 .body {
    animation: sway 2.4s ease-in-out infinite;
  }
  .tavern-avatar:not(.still).stage-5 .body { animation: none; }
  .tavern-avatar:not(.still) .burp {
    animation: burp 4s ease-in-out infinite;
  }
  .tavern-avatar:not(.still).drinking .arm { animation: lift 1.4s ease-in-out both; }
  .tavern-avatar:not(.still).drinking .mug { animation: tip 1.4s ease-in-out both; }
  .tavern-avatar:not(.still).drinking .head { animation: gulp 1.4s ease-in-out both; }
  .tavern-avatar:not(.still).react-fail .head { animation: shudder 0.6s ease-in-out 2; }
  .tavern-avatar:not(.still).react-pass .bubble,
  .tavern-avatar:not(.still).react-fail .bubble { animation: pop 0.3s ease-out both; }
}
@keyframes breathe {
  0%, 100% { scale: 1 1; }
  50% { scale: 1 1.012; }
}
@keyframes sway {
  0%, 100% { rotate: -4deg; }
  50% { rotate: 4deg; }
}
@keyframes burp {
  0%, 55%, 100% { opacity: 0; }
  65%, 90% { opacity: 1; }
}
@keyframes lift {
  0%, 100% { rotate: 0deg; translate: 0 0; }
  30%, 75% { rotate: 100deg; translate: -8px -16px; }
}
@keyframes tip {
  0%, 100% { rotate: 0deg; }
  30% { rotate: -120deg; }
  75% { rotate: -160deg; }
}
@keyframes gulp {
  0%, 100% { rotate: 0deg; }
  35%, 75% { rotate: -10deg; }
}
@keyframes shudder {
  0%, 100% { translate: 0 0; }
  25% { translate: -2px 0; }
  75% { translate: 2px 0; }
}
@keyframes pop {
  from { scale: 0.6; opacity: 0; }
  to { scale: 1; opacity: 1; }
}
</style>
