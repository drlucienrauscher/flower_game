// How the land wakes. The game begins on dried-out earth round a worn hive, and the more pollen the garden has ever made, the
// more of it comes alive: first by the hive, then in patches outwards, every spot in its own time. It follows nothing but
// the pollen, so it never jumps with a purchase or a wider garden; the last of it waits for the queen. Nothing of it is saved.
import { queenOf, type Garden } from './garden'

/** A stable pseudo-random number in [0, 1) for a point and a channel: the same meadow every time. */
export function hash(x: number, y: number, k = 0): number {
  let h = (x * 374761393 + y * 668265263 + k * 2246822519) | 0
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}
/** Smooth value noise: random values on a grid of this size, blended between. */
export function noise(x: number, y: number, size: number, k: number): number {
  const [gx, gy] = [Math.floor(x / size), Math.floor(y / size)]
  const [fx, fy] = [x / size - gx, y / size - gy]
  const s = (t: number) => t * t * (3 - 2 * t)
  const [a, b, c, d] = [hash(gx, gy, k), hash(gx + 1, gy, k), hash(gx, gy + 1, k), hash(gx + 1, gy + 1, k)]
  return a + (b - a) * s(fx) + (c - a) * s(fy) + (a - b - c + d) * s(fx) * s(fy)
}
/** From 0 at a to 1 at b, softly. */
export function ease(v: number, a: number, b: number) {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
/** Between the points of a curve. */
function along(curve: [number, number][], x: number) {
  const k = curve.findIndex((p) => p[0] >= x)
  if (k <= 0) return curve.at(k)![1]
  const [[a, u], [b, v]] = [curve[k - 1], curve[k]]
  return u + ((v - u) * (x - a)) / (b - a)
}

/** How far through the game a garden is, by the zeros of all the pollen it ever made: as simulated players got there. */
const JOURNEY: [number, number][] = [[0, 0], [1.5, 0.01], [2.3, 0.04], [3.4, 0.09], [5.4, 0.15], [8, 0.27], [10.2, 0.38], [12, 0.52], [14, 0.68], [16, 0.82], [19, 1]]
/** How awake the land is, so that it changes about as much in every minute: the middle of the way, where every spot would turn at once, goes slowest. */
const PACE: [number, number][] = [0, 0.4, 4.3, 20.8, 53.4, 94.1, 132.8, 172.3, 210.3, 253.7, 278.5, 288.6].map((sum, k) => [sum / 288.6, k / 11])
/** Without the queen the meadow is never in full bloom; once she is home it opens over this many seconds. */
const BEFORE_QUEEN = 0.94
const QUEEN_OPENS = 30

/** How awake a garden's land is, 0 dried out to 1 in full bloom. */
export function wakeOf(s: Garden): number {
  if (queenOf(s)) return BEFORE_QUEEN + (1 - BEFORE_QUEEN) * Math.min(1, Math.max(0, s.queen?.flight?.t ?? 0) / QUEEN_OPENS)
  const way = along(JOURNEY, Math.min(19, Math.log10(Math.max(1, s.made))))
  return Math.min(BEFORE_QUEEN, 2.2 * way, along(PACE, way ** 1.25))
}

/** How late a spot wakes, 0 to 1, by its art pixels from the hive. */
export function lateAt(x: number, y: number): number {
  const far = Math.min(1, Math.hypot(x, y) / 230)
  return 0.68 * far + (0.08 + 0.24 * Math.min(1, far * 4)) * (0.65 * noise(x, y, 38, 7) + 0.35 * noise(x, y, 11, 8))
}
/** How alive a spot is, 0 to 1, when the land is so far awake. */
export const alive = (wake: number, late: number) => Math.max(0, Math.min(1, wake * 1.75 - 0.75 * late)) ** 0.85
/** And how far awake the land is when a spot becomes so alive. */
export const wakeFor = (life: number, late: number) => (life ** (1 / 0.85) + 0.75 * late) / 1.75

/** What shows just now: how far the land is awake, and how far each flower's own grass has come up round its foot. */
export const land = { wake: -1, roots: new Float32Array(0) }
/** A whole waking takes at least this many seconds, however fast the pollen comes (after time away, say); a flower's grass takes these, coming and
 * going. Started over, the land dries out again in so many. */
const WAKES = 90
const DRIES = 40
const ROOTS = 25

/** Brings what shows closer to what is, by so many seconds. A garden just opened shows as it is. */
export function tend(s: Garden, dt: number) {
  const want = wakeOf(s)
  const fresh = land.wake < 0
  if (fresh) land.roots = Float32Array.from(s.plots, (p) => (p ? 1 : 0))
  land.wake = fresh ? want : want > land.wake ? Math.min(want, land.wake + dt / WAKES) : Math.max(want, land.wake - dt / DRIES)
  s.plots.forEach((p, at) => (land.roots[at] = Math.max(0, Math.min(1, land.roots[at] + (p ? dt : -dt) / ROOTS))))
}

/** A blade of the grass a flower brings along: where it stands from the middle of its patch, its height, and how fresh it is, 0 green to 2 dry. */
export interface Blade { x: number; y: number; h: number; fresh: 0 | 1 | 2; /** The land's waking at which the meadow's own grass takes its place. */ until: number }
/** The grass round a flower's foot: green by the stem, thin and dry further out. `x` and `y`: the patch's middle from the hive, in art pixels; `foot`: the stem's lowest row. */
export function bladesAt(at: number, x: number, y: number, foot: number): Blade[] {
  return Array.from({ length: 30 }, (_, k) => {
    const [way, far] = [hash(at, k, 81) * Math.PI * 2, hash(at, k, 82) ** 0.8]
    const [bx, by] = [Math.round(Math.cos(way) * far * 12), foot + Math.round(Math.sin(way) * far * 4.4)]
    const dry = far + (hash(at, k, 83) - 0.5) * 0.3
    const fresh = dry < 0.5 ? 0 : dry < 0.8 ? 1 : 2
    const h = dry > 0.85 ? 2 : 2 + Math.floor(hash(at, k, 84) * (4.2 - far * 2.4))
    return { x: bx, y: by, h, fresh, until: wakeFor([0.66, 0.5, 0.3][fresh], lateAt(x + bx, y + by)) }
  })
}
