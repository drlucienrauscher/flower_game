// The seasons the queen draws. Each of her infinities brings the next one: it grows out of her path behind her, and as
// she comes home to the hive it runs out from there over the whole meadow. The map of them is shared by the meadow's
// ground and the garden's flowers; it is worked out from how long she has flown, so nothing of it is saved.
import { LOOP, queenAt } from './skills'

/** 0 spring, the garden as it always was, 1 summer, 2 autumn, 3 winter. */
export type Season = 0 | 1 | 2 | 3
/** The map's blocks are three art pixels wide: so many to a patch. */
export const BLOCKS = 9
/** Seconds a season takes from the hive to the far corners of the meadow. */
const RUNS = 2.6

let wide = 0
let high = 0
/** Where the map begins, in blocks from the hive. */
let left = 0
let top = 0
let map = new Uint8Array(0)
/** The flight it shows: how long she has flown, and how wide her garden is. */
let shown = -1
let spread = 0

const grain = (x: number, y: number) => {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return h - Math.floor(h)
}

/** The meadow tells how far it reaches, in blocks round the hive. */
export function seasonsReach(l: number, t: number, w: number, h: number) {
  if (l === left && t === top && w === wide && h === high) return
  ;[left, top, wide, high, shown] = [l, t, w, h, -1]
  map = new Uint8Array(w * h)
}
/** The season at a point, in patches from the hive. */
export function seasonAt(x: number, y: number): Season {
  if (shown < 0) return 0
  const [bx, by] = [Math.floor(x * BLOCKS) - left, Math.floor(y * BLOCKS) - top]
  return (bx < 0 || by < 0 || bx >= wide || by >= high ? 0 : map[by * wide + bx]) as Season
}
/** The whole map, for the ground to follow, or null while there is no queen. */
export const seasonMap = () => (shown < 0 ? null : map)

/** Everything near her takes the new season, the wider the longer she has been at it. */
function draw(t: number, size: number) {
  const k = Math.floor(t / LOOP)
  const now = (k + 1) % 4
  const q = queenAt(t, size)
  const reach = (0.45 + 0.55 * ((t % LOOP) / LOOP)) * BLOCKS
  const [cx, cy] = [q.x * BLOCKS - left, q.y * BLOCKS - top]
  for (let y = Math.max(0, Math.floor(cy - reach)); y <= Math.min(high - 1, cy + reach); y++)
    for (let x = Math.max(0, Math.floor(cx - reach)); x <= Math.min(wide - 1, cx + reach); x++)
      if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) + grain(x + left, y + top) * 3 < reach) map[y * wide + x] = now
}

/** Brings the map to where she is in her flight; undefined when there is no queen. */
export function turnSeasons(t: number | undefined, size: number) {
  if (t === undefined || !map.length) {
    shown = -1
    return
  }
  if (t === shown) return
  const k = Math.floor(t / LOOP)
  const u = t - k * LOOP
  if (shown < 0 || t < shown || t - shown > 1 || size !== spread) {
    // A garden just opened: all is as the figure before left it, and what she has flown of this one is drawn again.
    map.fill(k % 4)
    for (let s = k * LOOP; s < t; s += 0.1) draw(s, size)
  } else if (k && u < RUNS) {
    const [now, was] = [(k + 1) % 4, k % 4]
    const corner = Math.hypot(Math.max(-left, left + wide), Math.max(-top, top + high)) + 8
    const far = (u / RUNS) * corner
    for (let y = 0, i = 0; y < high; y++) for (let x = 0; x < wide; x++, i++) {
      if (map[i] === now || map[i] === was) continue
      if (Math.hypot(x + left, y + top) + grain(x + left, y + top) * 8 < far) map[i] = was
    }
  } else if (k && shown < k * LOOP + RUNS) {
    const now = (k + 1) % 4
    for (let i = 0; i < map.length; i++) if (map[i] !== now) map[i] = k % 4
  }
  draw(t, size)
  ;[shown, spread] = [t, size]
}

/** A colour of the ground in a season: greens by how light they are, a wild flower's petals faded by the cold. */
const RAMPS: Record<1 | 2 | 3, [number, number, number][]> = {
  1: [[96, 118, 38], [126, 146, 46], [150, 168, 54], [172, 186, 66], [204, 210, 92], [236, 232, 136]],
  2: [[118, 74, 32], [152, 100, 40], [178, 124, 48], [196, 142, 58], [220, 168, 72], [240, 196, 100]],
  3: [[150, 174, 196], [182, 204, 220], [206, 222, 234], [220, 233, 242], [238, 246, 250], [255, 255, 255]],
}
export function inSeason([r, g, b]: number[], s: Season): number[] {
  if (!s) return [r, g, b]
  if (g >= r && g > b * 1.15) {
    const at = Math.max(0, Math.min(4.999, ((r + g + b) / 3 - 72) / 22))
    const [k, f] = [Math.floor(at), at - Math.floor(at)]
    return [0, 1, 2].map((i) => Math.round(RAMPS[s][k][i] * (1 - f) + RAMPS[s][k + 1][i] * f))
  }
  if (s === 1) return [r, g, b]
  return s === 2 ? [Math.min(255, r + 10), Math.round(g * 0.86), Math.round(b * 0.66)] : [r, g, b].map((v) => Math.round(v * 0.45 + 240 * 0.55))
}
