// The games on the tavern's homepage, drawn pixel by pixel: darts on the wall, dice and little
// Bronze Horde ships on the table, and an arm wrestle. Colours here are paint, like the sprites.
import { skinsFor, type Avatar } from '#shared/tavern/avatar'
import { sitsAt } from '#shared/tavern/looks'
import { drawCandle, drawWall, px, SAILS, type Patron } from './scene'
import { SPRITE } from './sprites'

type Ctx = CanvasRenderingContext2D
type Point = [x: number, y: number]

const INK = '#1d0f0e'
const BONE = '#fff6dc'

/** A filled circle in whole pixels. */
function disc(g: Ctx, colour: string, cx: number, cy: number, r: number) {
  for (let y = -r; y <= r; y++) {
    const half = Math.floor(Math.sqrt((r + 0.4) ** 2 - y * y))
    px(g, colour, cx - half, cy + y, half * 2 + 1, 1)
  }
}

/** A dartboard hanging at (cx, cy), with a player's three darts in it. */
export function drawDartboard(g: Ctx, cx: number, cy: number) {
  disc(g, INK, cx, cy, 16)
  disc(g, '#3a2417', cx, cy, 15)
  const ring = (r: number, light: string, dark: string) => {
    for (let y = -r; y <= r; y++) {
      for (let x = -r; x <= r; x++) {
        if (x * x + y * y > (r + 0.4) ** 2) continue
        const wedge = Math.floor((Math.atan2(y, x) / Math.PI + 1) * 10 + 0.5) % 2
        px(g, wedge ? light : dark, cx + x, cy + y)
      }
    }
  }
  ring(13, '#ab1e1e', '#2f8136')
  ring(11, '#e3cfa0', '#22282a')
  ring(7, '#ab1e1e', '#2f8136')
  ring(5, '#e3cfa0', '#22282a')
  disc(g, '#2f8136', cx, cy, 2)
  disc(g, '#cd2429', cx, cy, 1)
  for (const [x, y, flight] of [[1, -1, '#466ac9'], [-6, 4, '#466ac9'], [5, -8, '#466ac9']] as const) {
    px(g, '#d6e1d3', cx + x, cy + y)
    px(g, INK, cx + x + 1, cy + y + 1, 2, 1)
    px(g, INK, cx + x + 3, cy + y + 2, 2, 1)
    px(g, flight, cx + x + 4, cy + y + 1, 3, 3)
  }
}

/** A die lying at (x, y), showing `face`. */
function die(g: Ctx, x: number, y: number, face: number, body: string, pip: string) {
  px(g, INK, x - 1, y - 1, 11, 12)
  px(g, body, x, y, 9, 9)
  px(g, '#00000040', x, y + 8, 9, 2)
  const spots: Record<number, Point[]> = {
    3: [[1, 1], [4, 4], [7, 7]],
    5: [[1, 1], [7, 1], [4, 4], [1, 7], [7, 7]],
    6: [[1, 1], [7, 1], [1, 4], [7, 4], [1, 7], [7, 7]],
  }
  for (const [dx, dy] of spots[face] ?? []) px(g, pip, x + dx, y + dy)
}

/** A throw of three dice on the table at (x, y). */
export function drawDice(g: Ctx, x: number, y: number) {
  die(g, x, y + 3, 6, BONE, INK)
  die(g, x + 13, y, 5, '#ab1e1e', BONE)
  die(g, x + 24, y + 6, 3, BONE, INK)
}

/** A little wooden longship at (x, y), about the size of a tankard. */
function toyShip(g: Ctx, x: number, y: number, sail: string) {
  px(g, '#744b30', x + 7, y, 1, 11)
  px(g, INK, x + 2, y + 1, 11, 8)
  for (let i = 0; i < 3; i++) px(g, i % 2 ? '#e5d9b8' : sail, x + 3 + i * 3, y + 2, 3, 6)
  px(g, INK, x, y + 10, 16, 5)
  px(g, '#b78c41', x + 1, y + 11, 14, 2)
  px(g, '#744b30', x + 2, y + 13, 12, 1)
  px(g, INK, x + 14, y + 6, 3, 5)
  px(g, '#b78c41', x + 15, y + 7, 1, 4)
  px(g, INK, x - 1, y + 8, 3, 4)
  px(g, '#b78c41', x, y + 9, 1, 3)
}

/** Three Bronze Horde ships racing across a painted sea cloth. */
export function drawFleet(g: Ctx, x: number, y: number) {
  px(g, INK, x - 1, y + 5, 56, 21)
  px(g, '#16384a', x, y + 6, 54, 19)
  for (let i = 0; i < 9; i++) px(g, '#2f6178', x + 2 + (i * 23) % 46, y + 8 + (i * 5) % 16, 5, 1)
  px(g, '#c8a468', x + 49, y + 6, 5, 19)
  toyShip(g, x + 3, y - 2, SAILS[0]!)
  toyShip(g, x + 27, y, SAILS[1]!)
  toyShip(g, x + 14, y + 9, SAILS[2]!)
}

/** A bare arm, outlined, from one point to another. */
function limb(g: Ctx, colours: { edge: string, skin: string, light: string }, [x1, y1]: Point, [x2, y2]: Point) {
  const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1)
  const along = (paint: (x: number, y: number) => void) => {
    for (let i = 0; i <= steps; i++) paint(Math.round(x1 + (x2 - x1) * i / steps), Math.round(y1 + (y2 - y1) * i / steps))
  }
  along((x, y) => px(g, colours.edge, x - 3, y - 3, 7, 7))
  along((x, y) => px(g, colours.skin, x - 2, y - 2, 5, 5))
  along((x, y) => px(g, colours.light, x - 1, y - 2, 2, 2))
}

type Limb = Parameters<typeof limb>[1]

/** A character's bare skin, for drawing their arm. */
function skinOf({ species, skin }: Avatar): Limb {
  const ramp = skinsFor(species)[skin]!.ramp.split(' ').map(hex => `#${hex}`)
  return { edge: ramp[0]!, skin: ramp[3]!, light: ramp[4]! }
}

/** Two hands locked together around (x, y): the left one's fingers wrap over the right one's. */
function clasp(g: Ctx, [x, y]: Point, left: Limb, right: Limb) {
  px(g, INK, x - 4, y - 6, 9, 10)
  px(g, INK, x - 5, y - 5, 11, 8)
  px(g, left.skin, x - 4, y - 5, 5, 8)
  px(g, left.light, x - 4, y - 5, 3, 1)
  px(g, right.skin, x + 1, y - 5, 4, 8)
  px(g, right.light, x + 1, y - 5, 4, 1)
  // Fingers, with a gap between each
  for (const dy of [-3, -1, 1]) {
    px(g, left.skin, x, y + dy, 4, 1)
    px(g, left.edge, x + 1, y + dy + 1, 3, 1)
  }
  px(g, right.skin, x - 2, y - 5, 4, 2)
  px(g, right.edge, x - 2, y - 3, 3, 1)
}

/** How hard they push each other just now, in pixels. */
const strain = (time: number) => Math.sin(time / 9) * 3 + Math.sin(time / 23) * 2

/**
 * Two people sitting `apart` pixels from each other, arm wrestling across (cx, table). They push
 * back and forth, slowly.
 */
export function drawArmWrestle(g: Ctx, cx: number, table: number, apart: number, left: Avatar, right: Avatar, time: number) {
  const push = Math.round(strain(time))
  const hands: Point = [cx + push, table - 13 + Math.round(Math.abs(push) / 2)]
  for (const [who, side] of [[left, -1], [right, 1]] as const) {
    const elbow: Point = [cx + side * 12, table + 4]
    limb(g, skinOf(who), [cx + side * (apart / 2 - 9), table - 8], elbow)
    limb(g, skinOf(who), elbow, hands)
  }
  clasp(g, hands, skinOf(left), skinOf(right))
}

/** A plain wooden chair, side-on, its seat at (cx, seat). `back`: which way its back is, -1 for left. */
function drawChair(g: Ctx, cx: number, seat: number, floor: number, back: -1 | 1) {
  const post = cx + back * 10 - 1
  px(g, INK, post - 1, seat - 19, 5, floor - seat + 19)
  px(g, '#744b30', post, seat - 18, 3, floor - seat + 17)
  px(g, '#996b4a', post, seat - 18, 1, floor - seat + 17)
  px(g, INK, cx - 11, seat - 1, 22, 5)
  px(g, '#996b4a', cx - 10, seat, 20, 2)
  px(g, '#744b30', cx - 10, seat + 2, 20, 1)
  const leg = cx - back * 9 - 1
  px(g, INK, leg - 1, seat + 4, 4, floor - seat - 4)
  px(g, '#744b30', leg, seat + 4, 2, floor - seat - 5)
}

/** Boards to stand on, from `y` down. */
function drawFloor(g: Ctx, w: number, y: number, h: number) {
  px(g, '#4b2b13', 0, y, w, h)
  px(g, INK, 0, y, w, 1)
  px(g, '#5f3a20', 0, y + 1, w, 1)
  for (let r = 6; r < h; r += 6) {
    px(g, '#33211a', 0, y + r, w, 1)
    for (let x = (r * 17) % 40; x < w; x += 40) px(g, '#33211a', x, y + r - 5, 1, 5)
  }
}

/** A barrel standing on the floor at (cx, floor). Something to put a candle on. */
function drawBarrel(g: Ctx, cx: number, floor: number) {
  px(g, INK, cx - 9, floor - 24, 19, 24)
  px(g, INK, cx - 10, floor - 19, 21, 14)
  px(g, '#744b30', cx - 8, floor - 23, 17, 22)
  px(g, '#744b30', cx - 9, floor - 18, 19, 12)
  for (const x of [-6, -1, 4]) px(g, '#996b4a', cx + x, floor - 23, 3, 22)
  for (const y of [-19, -7]) px(g, '#4a5057', cx - 9, floor + y, 19, 2)
  px(g, '#8a5a35', cx - 8, floor - 23, 17, 2)
}

/** Half the small table's width, and how far each step of the arm is marked along its edge. */
const TABLE_HALF = 21
const NOTCH = 6

/**
 * The small table between two wrestlers sitting face to face, and their locked arms, elbows down on
 * it. `lean` tips the arms: 1 is the left one's pin, -1 the right one's. The edge of the table has a
 * stud for each notch, and the one the arms are at is lit. `chests`: where each one's shoulder is.
 */
function drawDuelTable(g: Ctx, cx: number, top: number, floor: number, chests: [Point, Point], left: Avatar, right: Avatar, time: number, lean: number, pin: number) {
  // Behind the arms: the leg, then the top seen a little from above
  px(g, INK, cx - 4, top + 8, 9, floor - top - 8)
  px(g, '#744b30', cx - 3, top + 8, 7, floor - top - 9)
  px(g, '#996b4a', cx - 3, top + 8, 2, floor - top - 9)
  px(g, INK, cx - 9, floor - 3, 19, 5)
  px(g, '#744b30', cx - 8, floor - 2, 17, 3)
  px(g, INK, cx - TABLE_HALF, top - 3, TABLE_HALF * 2 + 1, 13)
  px(g, '#a87246', cx - TABLE_HALF + 1, top - 2, TABLE_HALF * 2 - 1, 7)
  for (const [x, y, w] of [[-18, 0, 9], [4, -1, 11], [-6, 3, 12]] as const) px(g, '#8a5a35', cx + x, top + y, w, 1)
  px(g, '#c4935f', cx - TABLE_HALF + 1, top - 2, TABLE_HALF * 2 - 1, 1)
  px(g, '#744b30', cx - TABLE_HALF + 1, top + 5, TABLE_HALF * 2 - 1, 4)
  const at = Math.round(lean * pin)
  for (let n = -pin; n <= pin; n++) {
    px(g, INK, cx + n * NOTCH - 1, top + 5, 3, 3)
    px(g, n === at ? '#ffe360' : '#996b4a', cx + n * NOTCH, top + 6)
    if (n === at) px(g, '#ffc95a', cx + n * NOTCH - 1, top + 5, 3, 3)
  }

  // The further over the arms are, the less give there is
  const give = 1 - Math.abs(lean)
  const tip = lean * Math.PI * 0.5 + strain(time) * 0.03 * give
  const hands: Point = [cx + Math.round(Math.sin(tip) * 15), top - Math.round(Math.cos(tip) * 16)]
  const arms = [[left, -1, chests[0]], [right, 1, chests[1]]] as const
  for (const [who, side, shoulder] of arms) {
    const elbow: Point = [cx + side * 9, top + 1]
    limb(g, skinOf(who), shoulder, elbow)
    limb(g, skinOf(who), elbow, hands)
  }
  clasp(g, hands, skinOf(left), skinOf(right))
}

/** The arm wrestling scene's height, and the narrowest it can be, in sprite pixels. */
export const DUEL = { width: 108, height: 90 }
const FLOOR = 83
const TABLE_TOP = 63
/** Top of the seated sprites, and from the middle of the table to the middle of each wrestler. */
const SEATED_TOP = 23
const REACH = 24
// Where the seated sprite's own middle, seat and shoulder are
const BODY = { middle: 34, seat: 50, shoulder: 39 }

/** Two wrestlers face to face at a small table by the tavern wall, `w` pixels wide. */
export function drawDuel(g: Ctx, w: number, patrons: Patron[], pair: [Avatar, Avatar], time: number, lean: number, pin: number) {
  const middle = Math.round(w / 2)
  drawWall(g, w, DUEL.height, true)
  drawFloor(g, w, FLOOR - 10, DUEL.height - FLOOR + 10)
  // Only where there's room beside the chairs
  const barrel = Math.min(84, middle - 12)
  if (barrel >= 56) {
    for (const side of [-1, 1]) {
      drawBarrel(g, middle + side * barrel, FLOOR - 4)
      drawCandle(g, middle + side * barrel, FLOOR - 33, time + side * 9)
    }
  }
  const shoulders = patrons.map((p, i): Point => {
    const side = i ? 1 : -1
    // The one winning leans in and the other is pushed back
    const x = middle + side * REACH + Math.round(lean * 2)
    // Short folk sit a little lower and tall ones higher, but every elbow has to reach the table
    const y = SEATED_TOP + Math.round(sitsAt(pair[i]!.species) / 3)
    drawChair(g, middle + side * REACH, SEATED_TOP + BODY.seat, FLOOR, side)
    p.drawSeated(g, x - (i ? SPRITE - BODY.middle : BODY.middle), y, !!i)
    return [x, y + BODY.shoulder]
  }) as [Point, Point]
  drawDuelTable(g, middle, TABLE_TOP, FLOOR, shoulders, ...pair, time, lean, pin)
}
