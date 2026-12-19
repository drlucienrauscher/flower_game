// What flies up out of special pollen: butterflies, shedding the scales of their wings, and the seeds of a dandelion
// clock. All of it lies on whole art pixels; `put` fills them.
import { CLOCK_GROWS } from './garden'
import { faded } from './paint'

type Put = (x: number, y: number, w: number, h: number) => void

/** The left wings of a butterfly open, half shut and shut; the right ones mirror them round its body. */
const WINGS = [
  ['.kkk..', 'koook.', 'kowook', 'kyoooo', '.kyooo', '..kkoo', '.koooo', '.kwyok', '..kkk.'],
  ['.k.', 'kok', 'kwo', 'kyo', '.oo', '.ko', 'koo', 'kwk', '.k.'],
  ['.', 'k', 'o', 'o', 'y', 'o', 'o', 'k', '.'],
]
/** A monarch and a blue morpho: wing, the lighter part of it, and the scales they shed. */
const KINDS = [
  { o: '#ff8a1e', y: '#ffc040', scales: ['#ffd860', '#ff9a30', '#fff6d0'] },
  { o: '#3a9aff', y: '#8ad4ff', scales: ['#9adcff', '#5aa8ff', '#f0faff'] },
]
const drawn = new Map<number, HTMLCanvasElement>()
function picture(kind: number, wings: number): HTMLCanvasElement {
  const key = kind * 10 + wings
  let c = drawn.get(key)
  if (!c) {
    const rows = WINGS[wings]
    const side = rows[0].length
    drawn.set(key, (c = document.createElement('canvas')))
    ;[c.width, c.height] = [side * 2 + 1, rows.length + 1]
    const pen = c.getContext('2d')!
    const inks: Record<string, string> = { k: '#2a1a20', w: '#ffffff', o: KINDS[kind].o, y: KINDS[kind].y }
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (!inks[ch]) return
      pen.fillStyle = inks[ch]
      pen.fillRect(x, y + 1, 1, 1)
      pen.fillRect(side * 2 - x, y + 1, 1, 1)
    }))
    pen.fillStyle = '#2a1a20'
    pen.fillRect(side, 2, 1, 7)
    pen.fillRect(side - 1, 0, 1, 1)
    pen.fillRect(side + 1, 0, 1, 1)
  }
  return c
}

/** A scale off a butterfly's wing: where it came loose, in patches, and the seconds since. */
export interface Scale { x: number; y: number; t: number; color: string; dice: number }
/** Seconds a scale glitters, and how many a butterfly sheds in one. */
const GLITTERS = 1.1
const SHEDS = 45
export function shed(scales: Scale[], x: number, y: number, kind: number, dt: number) {
  for (let many = SHEDS * dt + Math.random(); many >= 1; many--)
    scales.push({ x: x + (Math.random() - 0.5) * 0.4, y: y + (Math.random() - 0.5) * 0.3, t: 0, color: KINDS[kind].scales[Math.floor(Math.random() * 3)], dice: Math.random() })
}
/** Draws the scales, sinking and swaying, and gives back those that still glitter. */
export function glitter(pen: CanvasRenderingContext2D, scales: Scale[], dt: number, pixel: (x: number, y: number) => [number, number], put: Put): Scale[] {
  pen.globalAlpha = 1
  for (const s of scales) {
    s.t += dt
    const age = s.t / (GLITTERS * (0.5 + 0.5 * s.dice))
    if (age >= 1) continue
    const [a, b] = pixel(s.x, s.y)
    const [x, y] = [Math.round(a + Math.sin(s.t * 6 + s.dice * 9) * 2), Math.round(b + s.t * 9)]
    pen.fillStyle = s.color
    put(x, y, 1, 1)
    // Each flashes once, as it turns to the light.
    if (Math.abs(age - 0.15 - s.dice * 0.4) < 0.14) {
      put(x - 1, y, 3, 1)
      put(x, y - 1, 1, 3)
    }
  }
  return scales.filter((s) => s.t < GLITTERS)
}
/** A butterfly, its wings beating, over its shadow; `there` from 1 to 0 as it flies up and away at the end. */
export function butterfly(pen: CanvasRenderingContext2D, x: number, y: number, kind: number, t: number, there: number, put: Put) {
  const beat = Math.floor(t * 20) % 4
  const img = faded(picture(kind, [0, 1, 2, 1][beat]), there)
  if (!img) return
  const up = [0, 1, 2, 1][beat] + Math.round((1 - there) * 14)
  pen.globalAlpha = 0.3 * there
  pen.fillStyle = '#12301a'
  put(x - 3, y + 9, 7, 1)
  put(x - 2, y + 10, 5, 1)
  pen.globalAlpha = 1
  pen.drawImage(img, Math.round(x) - (img.width >> 1), Math.round(y) - 5 - up)
}

/** Seconds it all takes, from the sprout to the last seed. */
export const CLOCK_SHOWS = CLOCK_GROWS + 1.8
const SEED = ['.w.w.w.', 'wwwwwww', '.wwwww.', '...g...', '...g...', '...b...', '...b...']
const BUD = ['..g..', '.gyg.', '.gGg.', '.gGg.', '..g..']
const FLOWER = ['...y.y.y...', '.y.YyYyY.y.', '..yYYYYYy..', 'yYYYoYoYYYy', '..yYoooYy..', '.yYyYYYyYy.', '...yGgGy...', '....ggg....']
const LEAVES = ['g.........g', 'gG.g...g.Gg', '.gGGg.gGGg.', '...gGgGg...']
const INKS: Record<string, string> = { w: '#ffffff', b: '#8a5a30', y: '#ffc81e', Y: '#ffe45a', o: '#f09a10', G: '#5cb848', g: '#2f7d32' }
const SEED_INKS: Record<string, string> = { ...INKS, g: '#d8e4d0' }
/** How far out the tufts of the clock sit, in art pixels, and how far below its head the ground is. */
const [ROUND, TALL] = [8, 17]

/**
 * A dandelion shoots up, blooms yellow, turns to a head of fluff, and is blown apart: its seeds sail out as far as `reach`
 * art pixels, all round.
 */
export function clock(pen: CanvasRenderingContext2D, x: number, y: number, t: number, reach: number, seed: number, put: Put) {
  pen.globalAlpha = 1
  ;[x, y] = [Math.round(x), Math.round(y)]
  const dot = (a: number, b: number, color: string) => {
    pen.fillStyle = color
    put(Math.round(a), Math.round(b), 1, 1)
  }
  const draw = (rows: string[], a: number, b: number, inks: Record<string, string> = INKS) =>
    rows.forEach((row, j) => [...row].forEach((ch, i) => inks[ch] && dot(a + i - (row.length >> 1), b + j, inks[ch])))
  /** A seed still on the head: its stalk and its tuft, in the light above and in the shade below. */
  const tuft = (way: number, out: number, hx: number) => {
    const [cos, sin] = [Math.cos(way), Math.sin(way)]
    for (let r = 2; r < out - 1; r += 2) dot(hx + cos * r, y + sin * r, '#c4d6cc')
    const [a, b] = [Math.round(hx + cos * out), Math.round(y + sin * out)]
    const [bright, soft] = sin > 0.45 ? ['#dfe9f2', '#b4c6d4'] : ['#ffffff', '#dce8f0']
    // Its hairs spread across the stalk.
    const flat = Math.abs(cos) > Math.abs(sin)
    for (const k of [-1, 1]) dot(a + (flat ? 0 : k), b + (flat ? k : 0), soft)
    dot(a, b, bright)
    dot(a + Math.round(cos), b + Math.round(sin), bright)
  }

  // It springs up a little too high and settles; once bare, it sinks back into the grass.
  const gone = Math.max(0, (t - CLOCK_GROWS - 0.35) / 0.25)
  const tall = t < 0.2 ? TALL * Math.sin((t / 0.2) * 1.9) / Math.sin(1.9) : TALL * (1 - gone)
  if (tall > 1) {
    // The head leans into the wind, and is bent back by the gust that takes the seeds.
    const lean = t < 0.5 ? 0 : t < CLOCK_GROWS ? -1 : t < CLOCK_GROWS + 0.2 ? 2 : 0
    const head = y + TALL - tall
    for (let k = 0; k <= tall; k++) {
      const bend = lean * (1 - k / tall) ** 2
      dot(x + bend, head + k, '#4c9c3c')
      dot(x + bend + 1, head + k, '#2f7d32')
    }
    draw(LEAVES, x, y + TALL - 2)
    const hx = x + lean
    if (t < 0.2) draw(BUD, hx, head - 3)
    else if (t < 0.42) draw(FLOWER, hx, head - 5)
    else if (t < CLOCK_GROWS) {
      // Fluff pushes out of the closing flower, and opens to a round head, with the sky showing through it.
      const open = Math.min(1, (t - 0.42) / 0.12)
      for (let k = 0; k < 9; k++) tuft(((k + 0.5) / 9) * 2 * Math.PI, 2 + 3 * open, hx)
      if (open > 0.4) for (let k = 0; k < 15; k++) tuft((k / 15) * 2 * Math.PI, 3 + (ROUND - 3) * open, hx)
    }
    if (t >= 0.42) {
      pen.fillStyle = '#7a5228'
      put(hx - 1, head - 1, 3, 3)
      dot(hx, head - 1, '#b88a4a')
    }
  }
  if (t < CLOCK_GROWS) return

  const many = Math.round(14 + (reach * reach) / 90)
  for (let k = 0; k < many; k++) {
    const dice = (n: number) => (((Math.sin(k * 12.9898 + n * 78.233 + seed) * 43758.5453) % 1) + 1) % 1
    // Each lands in a place of its own, spread evenly the way a flower lays its seeds: a golden angle apart.
    const [way, far] = [k * 2.39996, reach * Math.sqrt((k + 0.5) / many)]
    // The wind comes from the left, and takes the seeds on that side first.
    const age = t - CLOCK_GROWS - (Math.cos(way) + 1) * 0.06 - dice(1) * 0.05
    if (age < 0) {
      if (k < 24) tuft(way, ROUND, x)
      continue
    }
    const u = 1 - (1 - Math.min(1, age / 0.8)) ** 3
    const left = 0.9 + 0.7 * dice(2) - age
    if (left < 0) continue
    // Off the head it goes; then it hangs on the air, rocking, and a breath of wind takes it.
    const out = ROUND + (far - ROUND) * u
    const sx = Math.round(x + Math.cos(way) * out + age * age * 5 + Math.sin(age * 5 + k) * 1.5)
    const sy = Math.round(y + Math.sin(way) * out - Math.sin(Math.PI * Math.min(1, age / 1.1)) * 7 + age * 3)
    if (left < 0.15) {
      dot(sx, sy, '#ffffff')
      continue
    }
    const small = age < 0.06 || left < 0.35
    SEED.forEach((row, j) => [...row].forEach((ch, i) => {
      if (SEED_INKS[ch] && !(small && (j === 0 || j === 6 || i < 2 || i > 4))) dot(sx + i - 3, sy + j - 3, SEED_INKS[ch])
    }))
  }
}
