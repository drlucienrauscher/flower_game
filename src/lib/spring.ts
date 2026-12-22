// Heather pollen's sweep over the garden: a cone of purple heather that shoots up out of the grass, blooms and drops its
// bells, under a crest of them tossed up where it passes. All of it lies on whole art pixels.
import { inCone, type Wave } from './garden'

/** A sweep on the field: it outlives the wave it shows, till its last flowers are gone. */
export type Spring = Wave & { end: number; seed: number }
/** Seconds a sprig stands at most, and how many patches the sweep runs a second. */
const STANDS = 2.4
/** Art pixels between two sprigs, before each steps a little aside. */
const APART = 7
/** Bell and shade of each hue of heather, the commonest first; white heather, the lucky one, is rare. */
const COLORS: [string, string][] = [['#a860e0', '#7038b0'], ['#c878e8', '#8c48b8'], ['#e080d8', '#a84aa8'], ['#8a50d0', '#5a2c98'], ['#fbf0ff', '#c8a8e0']]
const WHITE = 4
/** A sprig sprouting, in bud, just open, and three in full bloom, bells all along their stems; g is green, p a bell, d its shade. */
const SHAPES = [
  ['.....', '.....', '.....', '..g..', '.gg..'],
  ['.....', '..d..', '..g..', '.dg..', '..gd.'],
  ['..p..', '..gp.', '.pg..', '..gd.', '.dg..', '..g..'],
  ['..p..', '.ppd.', '.pgp.', 'pdgpd', '.pgd.', '.dgp.', '..g..'],
  ['.p...', 'ppd.p', 'pgppd', 'dppgp', 'pgdpd', '.gdg.', '.ggg.'],
  ['...p.', '.p.pd', 'ppdgp', 'pgppd', 'dpdgp', '.gdg.', '..gg.'],
]
const drawn = new Map<number, HTMLCanvasElement>()
function picture(shape: number, color: number, white = false): HTMLCanvasElement {
  const key = shape * 100 + color * 2 + (white ? 1 : 0)
  let c = drawn.get(key)
  if (!c) {
    const rows = SHAPES[shape]
    drawn.set(key, (c = document.createElement('canvas')))
    ;[c.width, c.height] = [5, rows.length]
    const pen = c.getContext('2d')!
    const [p, d] = COLORS[color]
    const inks: Record<string, string> = white ? { g: '#e8ffd0', p: '#ffffff', d: '#ffffff' } : { g: '#2f7a3a', p, d }
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      if (!inks[ch]) return
      pen.fillStyle = inks[ch]
      pen.fillRect(x, y, 1, 1)
    }))
  }
  return c
}
const dice = (a: number, b: number, n: number) => {
  const x = Math.sin(a * 127.1 + b * 311.7 + n * 74.7) * 43758.5453
  return x - Math.floor(x)
}

/** How far the sweep's front lags behind in places, in patches: it runs out in tongues, by the way they go. */
const lag = (way: number, out: number) => Math.min(1, out / 2) * (0.22 * Math.sin(way * 9) + 0.12 * Math.sin(way * 23))
/** Seconds since the sweep passed a place, or less than nothing. */
export function passed(w: Spring, speed: number, x: number, y: number): number {
  const { out, side } = inCone(w, x, y)
  return side > 1 || out > w.end ? -1 : (w.gone - out - lag(Math.atan2(y - w.y, x - w.x), out)) / speed
}
/** Whether all of a sweep is over. */
export const over = (w: Spring, speed: number) => w.gone > w.end + (STANDS + 0.5) * speed

/**
 * The heather on the ground, under the garden's own. `pixel` gives the art pixel of a place in patches; a patch is
 * `patch` art pixels wide.
 */
export function meadow(pen: CanvasRenderingContext2D, w: Spring, speed: number, patch: number, pixel: (x: number, y: number) => [number, number]) {
  const step = APART / patch
  const back = (STANDS + 0.3) * speed
  // A box round all of the cone where flowers still stand.
  const half = 0.4 + w.gone * Math.tan((w.wide * Math.PI) / 360)
  const deep = back + w.gone * 0.3
  const [mx, my, reach] = [w.x + w.dx * (w.gone - deep / 2), w.y + w.dy * (w.gone - deep / 2), Math.hypot(half, deep / 2)]
  for (let j = Math.floor((my - reach) / step); j <= (my + reach) / step; j++)
    for (let i = Math.floor((mx - reach) / step); i <= (mx + reach) / step; i++) {
      const x = (i + 0.5 + (dice(i, j, 1) - 0.5) * 0.8) * step
      const y = (j + 0.5 + (dice(i, j, 2) - 0.5) * 0.8) * step
      const { out, side } = inCone(w, x, y)
      // Thick in the middle, and ever fewer out to the sides.
      if (side >= 1 || out > w.end || dice(i, j, 3) > 0.7 * (1 - side) ** 0.8) continue
      const age = (w.gone - out - lag(Math.atan2(y - w.y, x - w.x), out)) / speed
      const stands = STANDS * (0.5 + 0.5 * dice(i, j, 4))
      if (age < 0 || age > stands) continue
      // One hue grows in drifts, with others strewn in.
      const drift = Math.floor((Math.sin(x * 1.1 + w.seed) + Math.sin(y * 1.3 - w.seed * 2) + 2) * 0.99)
      const color = dice(i, j, 8) < 0.03 ? WHITE : dice(i, j, 5) < 0.65 ? drift : Math.floor(dice(i, j, 6) * WHITE)
      const left = stands - age
      const shape = age < 0.07 || left < 0.12 ? 0 : age < 0.14 ? 1 : age < 0.2 || left < 0.3 ? 2 : 3 + Math.floor(dice(i, j, 7) * 3)
      const img = picture(shape, color, age > 0.14 && age < 0.24)
      const [px, py] = pixel(x, y)
      pen.drawImage(img, px - 2, py - img.height)
    }
}

/** The crest above it: bells tossed up at the front, that tumble and drift down behind it. `put` fills art pixels. */
export function crest(pen: CanvasRenderingContext2D, w: Spring, speed: number, pixel: (x: number, y: number) => [number, number], put: (x: number, y: number, w: number, h: number) => void) {
  const open = (w.wide * Math.PI) / 360
  const middle = Math.atan2(w.dy, w.dx)
  const ROW = 0.11
  // Arc by arc outward, each petal tossed up when the front passes its place.
  for (let row = Math.max(0, Math.floor((w.gone - 1.5 * speed - 0.4) / ROW)); row * ROW <= Math.min(w.end, w.gone + 0.4); row++)
    for (let k = 0; k < (0.6 + 2 * row * ROW * open) * 0.9; k++) {
      const seed = row + w.seed
      // Two dice together fall near the middle most often.
      const way = middle + (dice(seed, k, 1) + dice(seed, k, 2) - 1) * open
      const out = row * ROW
      const age = (w.gone - out - lag(way, out)) / speed
      const lasts = 0.7 + 0.8 * dice(seed, k, 3)
      if (age < 0 || age > lasts) continue
      const u = age / lasts
      // It is carried on with the sweep at first, then hangs in the air and sinks.
      const far = out + (0.5 + 0.7 * dice(seed, k, 4)) * (1 - (1 - u) ** 3)
      const [x, y] = pixel(w.x + Math.cos(way) * far, w.y + Math.sin(way) * far)
      const up = (9 + 15 * dice(seed, k, 5)) * Math.sin(Math.PI * Math.sqrt(u))
      const sway = Math.sin(age * 9 + k) * 2.5 * u
      const [petal, shade] = COLORS[Math.floor(dice(seed, k, 7) * COLORS.length)]
      // It tumbles: flat, on edge, flat, upright.
      const turn = Math.floor(age * 11 + dice(seed, k, 8) * 4) % 4
      const [px, py] = [Math.round(x + sway), Math.round(y - 4 - up)]
      pen.globalAlpha = 1
      pen.fillStyle = age < 0.08 ? '#ffffff' : petal
      if (u > 0.8) put(px, py, 1, 1)
      else if (turn === 0) put(px, py, 2, 1)
      else if (turn === 2) put(px, py, 1, 2)
      else {
        put(px, py, 2, 2)
        pen.fillStyle = shade
        put(px + (turn === 1 ? 1 : 0), py + 1, 1, 1)
      }
    }
}
