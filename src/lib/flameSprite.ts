// The fire of the break, creeping up a tulip: pixel-art flames in the colours of the broken tulips it comes from.
import { createGrid, setPixel, toDataUri, type PixelGrid } from './pixel'
import type { SpeciesId } from './species'

/** Size of a frame, in pixels of the flower sprites: as wide as a flower, with room for embers above it. */
export const FLAME_W = 23
export const FLAME_H = 30
/** Frames the flames flicker through, in a loop. */
export const FLAME_FRAMES = 8
/** Steps in which the flames climb as the break comes. */
export const FLAME_STEPS = 12

/** A fire's colours, from its edge to its heart. */
type Fire = [edge: string, body: string, bright: string, heart: string]

const RED: Fire = ['#8f1230', '#dc2f3c', '#ff7c3c', '#ffe394']
const FIRES: Partial<Record<SpeciesId, Fire>> = {
  'rembrandt-tulip': RED,
  zomerschoon: ['#b23468', '#f0658e', '#ffa9b4', '#fff3e2'],
  'bizarre-tulip': ['#a84c0a', '#ef8c1a', '#ffc934', '#fff6ae'],
  'viceroy-tulip': ['#4c1c7e', '#9a48d8', '#d391ff', '#fdeeff'],
  'semper-augustus': ['#7c0d2b', '#cc1c3c', '#ff8ba0', '#ffffff'],
}

interface Tongue {
  /** Its middle, its half width at the foot, and how tall it is next to the tallest. */
  x: number
  w: number
  tall: number
}
/** Behind the flower: tall flames that rise round it. Before it: low ones that lick its foot. */
const TONGUES: Record<'back' | 'front', Tongue[]> = {
  back: [
    { x: 3.5, w: 2.9, tall: 0.66 },
    { x: 9, w: 3.8, tall: 0.96 },
    { x: 15, w: 3.7, tall: 1 },
    { x: 19.5, w: 2.7, tall: 0.6 },
  ],
  front: [
    { x: 5.5, w: 3.2, tall: 1 },
    { x: 11.5, w: 2.8, tall: 0.6 },
    { x: 17, w: 3.2, tall: 0.88 },
  ],
}

/** One frame of the flames, `rise` (0 to 1) of the way up, in the colours of the fires, left to right. */
function drawFlames(layer: 'back' | 'front', fires: Fire[], rise: number, frame: number): PixelGrid {
  const grid = createGrid(FLAME_W, FLAME_H)
  const turn = (2 * Math.PI * frame) / FLAME_FRAMES
  const top = layer === 'back' ? 5 + 18 * rise : 3 + 7 * rise
  const colors = (x: number) => fires[Math.min(fires.length - 1, Math.floor((x / FLAME_W) * fires.length))]
  // Where each flame stands, and whose it is (the nearest one's).
  const of: (Fire | undefined)[][] = Array.from({ length: FLAME_H }, () => Array<Fire | undefined>(FLAME_W).fill(undefined))
  const near = of.map((row) => row.map(() => Infinity))
  TONGUES[layer].forEach((t, k) => {
    const tall = top * t.tall * (0.86 + 0.14 * Math.sin(turn * (1 + (k % 2)) + k * 2.1))
    for (let up = 0; up < tall; up++) {
      const part = up / tall
      const sway = Math.sin(turn - up * 0.45 + k * 1.7) * 1.6 * part
      // Round at the foot, narrowing to a tip.
      const half = t.w * (part < 0.3 ? 0.85 + 0.5 * part : 1.28 * (1 - part) ** 0.7)
      const y = FLAME_H - 1 - up
      for (let x = 0; x < FLAME_W; x++) {
        const off = Math.abs(x - t.x - sway)
        if (off > half || off >= near[y][x]) continue
        near[y][x] = off
        of[y][x] = colors(t.x)
      }
    }
  })
  // Coloured in layers from the edge to the heart: by how far it is to the open air above and beside.
  const depth = (x: number, y: number) => {
    for (let d = 1; d < 6; d++) {
      for (let dx = -d; dx <= d; dx++) if (!of[y - (d - Math.abs(dx))]?.[x + dx]) return d
    }
    return 6
  }
  of.forEach((row, y) =>
    row.forEach((fire, x) => {
      if (!fire) return
      const d = depth(x, y) + (FLAME_H - 1 - y < 2 ? 1 : 0) // hottest at the foot
      setPixel(grid, x, y, fire[d >= 4 ? 3 : d === 3 ? 2 : d === 2 ? 1 : 0])
    }),
  )
  // Embers float up from the tips and fade.
  if (layer === 'back') {
    const embers = 2 + Math.round(4 * rise)
    for (let k = 0; k < embers; k++) {
      const age = (frame / FLAME_FRAMES + k * 0.37) % 1
      const x = Math.round(((k * 7 + 3) % (FLAME_W - 4)) + 2 + Math.sin(age * 5 + k))
      const y = Math.round(FLAME_H - 1 - top * 0.55 - age * (6 + 6 * rise))
      if (age < 0.85 && y >= 0 && x >= 0 && x < FLAME_W && !grid[y][x]) setPixel(grid, x, y, colors(x)[age < 0.35 ? 3 : age < 0.65 ? 2 : 1])
    }
  }
  return grid
}

const strips = new Map<string, string>()

/** All frames side by side as a picture, `step` of FLAME_STEPS up, for the fires of these broken tulips (left to right). */
export function flameStrip(layer: 'back' | 'front', from: SpeciesId[], step: number): string {
  const key = `${layer} ${from.join()} ${step}`
  let uri = strips.get(key)
  if (!uri) {
    const fires = from.length ? from.map((id) => FIRES[id] ?? RED) : [RED]
    const frames = Array.from({ length: FLAME_FRAMES }, (_, n) => drawFlames(layer, fires, step / FLAME_STEPS, n))
    uri = toDataUri(frames[0].map((_, y) => frames.flatMap((f) => f[y])))
    strips.set(key, uri)
  }
  return uri
}

