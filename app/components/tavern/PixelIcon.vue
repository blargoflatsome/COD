<template>
  <svg viewBox="0 0 12 12" class="icon" shape-rendering="crispEdges" aria-hidden="true" focusable="false">
    <rect v-for="p in pixels" :key="p.key" :x="p.x" :y="p.y" width="1.02" height="1.02" :class="p.paint" />
  </svg>
</template>

<script setup lang="ts">
// Little pictures in the same pixel style as the characters, for moves and buttons.
// One letter per pixel: b brass, d dark, f foam or paper, r red, w wood.
const ART = {
  mug: ['............', '..ffffff....', '.ffffffff...', '.wfwwwwfw...', '.wwdwwdwwdd.', '.wwdwwdww.d.', '.wwdwwdww.d.', '.wwdwwdwwdd.', '.bbbbbbbb...', '.wwdwwdww...', '.wwwwwwww...', '............'],
  chug: ['.ff......ff.', 'ffff....ffff', 'wwww....wwww', 'wdww.bb.wwdw', 'wdww.bb.wwdw', 'bbbbbbbbbbbb', 'wdww.bb.wwdw', 'wdww.bb.wwdw', 'wwww....wwww', '............', '...rrrrrr...', '............'],
  toast: ['...b....b...', '....b..b....', '............', '.bbbb..bbbb.', '.brrb..brrb.', '.brrb..brrb.', '..bb....bb..', '..bb....bb..', '..bb....bb..', '..bb....bb..', '.bbbb..bbbb.', '............'],
  coins: ['............', '.....bbbb...', '....bffbbb..', '....bbbbbb..', '.....dddd...', '.bbbb.bbbb..', 'bffbbbffbbb.', 'bbbbbbbbbbb.', '.dddd.dddd..', '.bbbb.bbbb..', '.dddd.dddd..', '............'],
  vote: ['............', '.ffffffffff.', '.fddddddddf.', '.ffffffffff.', '.fddddffrrf.', '.ffffffrrff.', '.frrffrrfff.', '.ffrrrrffff.', '.fffrrfffff.', '.ffffffffff.', '..f.ff.ff.f.', '............'],
  dice: ['............', '.ffffffff...', '.fddffddf...', '.fddffddf...', '.ffffffff...', '.fddffddfrrr', '.fddffddfrfr', '.ffffffffrrr', '....rrrrrrrr', '....rfrrrrfr', '....rrrrrrrr', '............'],
  ship: ['.....w......', '..rrrwfff...', '..rrrwfff...', '..rrrwfff...', '..rrrwfff..w', '..rrrwfff.ww', '.....w.....w', 'w....w....ww', 'wwwwwwwwwwww', '.wbwwbwwbww.', '..wwwwwwww..', '............'],
  arm: ['............', '....ffff....', '...ffffff...', '...fdfdff...', '...ffffff...', '..www..rrr..', '..www..rrr..', '.www....rrr.', '.www....rrr.', 'www......rrr', 'bbbbbbbbbbbb', '............'],
  dart: ['.........rr.', '........rrr.', '.......rrrrr', '.......drrrr', '......d.rr..', '.....b......', '....bb......', '...bb.......', '..f.........', '.f..........', 'f...........', '............'],
  target: ['...dddddd...', '..dffrrffd..', '.dfddddddfd.', 'dfdffffffdfd', 'dfdfrrrrfdfd', 'drdfrbbrfdrd', 'drdfrbbrfdrd', 'dfdfrrrrfdfd', 'dfdffffffdfd', '.dfddddddfd.', '..dffrrffd..', '...dddddd...'],
  cheat: ['..........ff', '.........fff', '........fff.', '.......fff..', '......fff...', '.b...fff....', '..b.fff.....', '...bff......', '...bb.......', '..ww.b......', '.ww...b.....', 'rr..........'],
}
const props = defineProps<{ name: keyof typeof ART }>()
const PAINT: Record<string, string> = { b: 'brass', d: 'dark', f: 'foam', r: 'red', w: 'wood' }
const pixels = computed(() => ART[props.name].flatMap((row, y) =>
  [...row].flatMap((c, x) => PAINT[c] ? [{ key: `${x}-${y}`, x, y, paint: PAINT[c] }] : [])))
</script>

<style scoped>
.icon { display: block; width: 2.25rem; height: 2.25rem; flex-shrink: 0; }
.brass { fill: var(--ui-secondary); }
.dark { fill: var(--tavern-night); }
.foam { fill: var(--tavern-parchment-light); }
.red { fill: var(--tavern-red); }
.wood { fill: var(--tavern-wood-light); }
</style>
