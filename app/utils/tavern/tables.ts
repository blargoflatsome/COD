// The games on the tavern's homepage, drawn pixel by pixel: darts on the wall, dice and little
// Bronze Horde ships on the table, and an arm wrestle. Colours here are paint, like the sprites.
import { skinsFor, type Avatar } from '#shared/tavern/avatar'
import { px, SAILS } from './scene'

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

/**
 * Two people sitting `apart` pixels from each other, arm wrestling across (cx, table). They push
 * back and forth, slowly. `lean` tips the arms: 1 is the left one's pin, -1 the right one's.
 */
export function drawArmWrestle(g: Ctx, cx: number, table: number, apart: number, left: Avatar, right: Avatar, time: number, lean = 0) {
  // The further over the arms are, the less give there is
  const give = 1 - Math.abs(lean)
  const push = Math.round((Math.sin(time / 9) * 3 + Math.sin(time / 23) * 2) * give)
  const tip = lean * Math.PI * 0.45
  const hands: Point = [cx + push + Math.round(Math.sin(tip) * 18), table + 5 - Math.round(Math.cos(tip) * 18) + Math.round(Math.abs(push) / 2)]
  for (const [who, side] of [[left, -1], [right, 1]] as const) {
    const ramp = skinsFor(who.species)[who.skin]!.ramp.split(' ').map(hex => `#${hex}`)
    const colours = { edge: ramp[0]!, skin: ramp[3]!, light: ramp[4]! }
    const shoulder: Point = [cx + side * (apart / 2 - 9), table - 8]
    const elbow: Point = [cx + side * 12, table + 4]
    limb(g, colours, shoulder, elbow)
    limb(g, colours, elbow, hands)
    // Their half of the grip
    px(g, colours.edge, hands[0] + (side < 0 ? -5 : 0), hands[1] - 5, 6, 9)
    px(g, colours.skin, hands[0] + (side < 0 ? -4 : 0), hands[1] - 4, 5, 7)
    for (const y of [-2, 0]) px(g, colours.edge, hands[0] + (side < 0 ? -3 : 1), hands[1] + y, 3, 1)
  }
}
