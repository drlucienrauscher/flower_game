// What flies up out of special pollen: butterflies, shedding the scales of their wings, and the seeds of a dandelion
// clock. All of it lies on whole art pixels; `put` fills them.
import { GOES, drawBloom } from './blooms'
import { CLOCK_GROWS, type Seed } from './garden'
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

/** Seconds it all takes, from the sprout to the last seed on the ground. */
export const CLOCK_SHOWS = CLOCK_GROWS + 1.5
const SEED = ['.w.w.w.', 'wwwwwww', '.wwwww.', '...g...', '...g...', '...b...', '...b...']
const SEED_INKS: Record<string, string> = { w: '#ffffff', c: '#dce9ea', b: '#8a5a30', g: '#d8e4d0' }
/** How far out the seeds sit on the clock, in art pixels. */
const ROUND = 6
/** A seed as it sits on the clock, as it comes loose, and as it hangs on the air. */
const TUFT = ['w.w', '.c.', '...']
const LOOSE = ['.w.w.', 'wwwww', '.www.', '..g..', '..b..']

/**
 * A dandelion shoots up, blooms yellow, turns to a head of fluff, and bursts: every seed leaves the head at once, from where it
 * sat on it, and sails to where it lands, given in art pixels from the flower. There it folds up, and is silver pollen.
 */
export function clock(pen: CanvasRenderingContext2D, x: number, y: number, t: number, seeds: Seed[], put: Put) {
  pen.globalAlpha = 1
  ;[x, y] = [Math.round(x), Math.round(y)]
  const draw = (rows: string[], a: number, b: number) => rows.forEach((row, j) => [...row].forEach((ch, i) => {
    if (!SEED_INKS[ch]) return
    pen.fillStyle = SEED_INKS[ch]
    put(Math.round(a) + i - (row.length >> 1), Math.round(b) + j - (rows.length >> 1), 1, 1)
  }))
  // Its stem stands bare a moment, once the seeds are gone.
  drawBloom(pen, 'dandelion', t, x, y, Math.max(0, (t - CLOCK_GROWS - 0.4) / GOES))
  const age = t - CLOCK_GROWS
  if (age < 0) return
  seeds.forEach((s, k) => {
    const u = age / s.at
    if (u >= 1) return
    // Off the head it shoots; then it hangs on the air, rocking, and settles.
    const [way, gone] = [Math.atan2(s.y, s.x), 1 - (1 - u) ** 2.4]
    // Those in the middle of the head land nearest, so that it opens out as one ball.
    const from = ROUND * (0.6 + 0.4 * Math.sqrt((k + 0.5) / seeds.length)) * (1 - gone)
    const a = x + Math.cos(way) * from + s.x * gone + Math.sin(age * 6 + k) * Math.min(1.5, age * 8, (1 - u) * 6)
    const b = y + Math.sin(way) * from + s.y * gone - Math.sin(Math.PI * u) * 8
    draw(age < 0.07 ? TUFT : age < 0.16 || u > 0.88 ? LOOSE : SEED, a, b)
  })
}
