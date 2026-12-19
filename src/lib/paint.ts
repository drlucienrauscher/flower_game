// Sprites for the field's canvas: each drawn once, then stamped as often as needed.
import { drawFlower, growthStage } from './flowerSprite'
import { BEE_SPRITES, GATHERER_SPRITES, ICONS } from './icons'
import { sprite, type PixelGrid } from './pixel'
import type { Puff } from './garden'
import type { FamilyId, SpeciesId } from './species'
import type { BeeId } from './skills'
import type { Season } from './seasons'

const DONE = new Map<string, HTMLCanvasElement>()

function paint(key: string, draw: () => PixelGrid): HTMLCanvasElement {
  let c = DONE.get(key)
  if (!c) {
    const grid = draw()
    c = document.createElement('canvas')
    c.width = grid[0].length
    c.height = grid.length
    const ctx = c.getContext('2d')!
    grid.forEach((row, y) => row.forEach((color, x) => {
      if (!color) return
      ctx.fillStyle = color
      ctx.fillRect(x, y, 1, 1)
    }))
    DONE.set(key, c)
  }
  return c
}

/** The order in which a sprite's pixels appear as it fades in: a 4x4 ordered dither. */
export const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const FADED = new WeakMap<HTMLCanvasElement, (HTMLCanvasElement | undefined)[]>()
/** A sprite with only a share (0 to 1) of its pixels: a pixel fade in or out. Null when none are left. */
export function faded(img: HTMLCanvasElement, share: number): HTMLCanvasElement | null {
  const n = Math.round(share * 16)
  if (n >= 16) return img
  if (n <= 0) return null
  let all = FADED.get(img)
  if (!all) FADED.set(img, (all = []))
  if (!all[n]) {
    const c = (all[n] = document.createElement('canvas'))
    ;[c.width, c.height] = [img.width, img.height]
    const ctx = c.getContext('2d')!
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (DITHER[(y & 3) * 4 + (x & 3)] < n) ctx.drawImage(img, x, y, 1, 1, x, y, 1, 1)
  }
  return all[n]!
}

const SHAPES = new WeakMap<HTMLCanvasElement, Record<string, HTMLCanvasElement>>()
/** A picture's shape, all in one colour, white unless another is given. */
export function whitened(img: HTMLCanvasElement, color = '#f4f8ff'): HTMLCanvasElement {
  let all = SHAPES.get(img)
  if (!all) SHAPES.set(img, (all = {}))
  let c = all[color]
  if (!c) {
    c = all[color] = document.createElement('canvas')
    ;[c.width, c.height] = [img.width, img.height]
    const ctx = c.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    ctx.globalCompositeOperation = 'source-in'
    ctx.fillStyle = color
    ctx.fillRect(0, 0, c.width, c.height)
  }
  return c
}

const SEASONS = new WeakMap<HTMLCanvasElement, HTMLCanvasElement[]>()
/** A flower as it looks in a season: its green turns with it, its petals keep their colours, and in winter snow lies on top. */
export function seasoned(img: HTMLCanvasElement, s: Season): HTMLCanvasElement {
  if (!s) return img
  let all = SEASONS.get(img)
  if (!all) SEASONS.set(img, (all = []))
  if (!all[s]) {
    const c = (all[s] = document.createElement('canvas'))
    ;[c.width, c.height] = [img.width, img.height]
    const ctx = c.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    const data = ctx.getImageData(0, 0, c.width, c.height)
    const d = data.data
    const row = c.width * 4
    const bare = (i: number) => i < 0 || !d[i + 3]
    for (let i = d.length - 4; i >= 0; i -= 4) {
      if (!d[i + 3]) continue
      const [r, g, b] = [d[i], d[i + 1], d[i + 2]]
      if (s === 3 && bare(i - row)) [d[i], d[i + 1], d[i + 2]] = [244, 250, 255]
      else if (g > r * 1.15 && g > b * 1.15) {
        const light = 0.45 + ((r + g + b) / 765) * 1.5
        ;[190, 200, 70, 214, 120, 40, 140, 172, 178].slice((s - 1) * 3, s * 3).forEach((v, k) => (d[i + k] = Math.min(255, v * light)))
      }
    }
    ctx.putImageData(data, 0, 0)
  }
  return all[s]
}

/**
 * A flower, upright or with its head blown one pixel over (`lean` 1). The head moves in one piece: the flower
 * parts at the barest row of its stem, and one with no bare stem stands still.
 */
export const flowerPaint = (id: SpeciesId, grown: number, lean = 0) => {
  const stage = growthStage(grown)
  return paint(`${id} ${stage} ${lean}`, () => (lean ? leaning(drawFlower(id, stage)) : drawFlower(id, stage)))
}
export function leaning(grid: PixelGrid): PixelGrid {
  const width = (y: number) => grid[y].filter(Boolean).length
  let part = -1
  // From the ground up, past the leaves: the first bare stretch of stem.
  for (let y = grid.length - 3; y > grid.length / 3 && part < 0; y--) if (width(y) && width(y) <= 3 && width(y - 1) >= width(y)) part = y
  return part < 0 ? grid : grid.map((row, y) => (y < part ? [null, ...row.slice(0, -1)] : row))
}
export const iconPaint = (name: string) => paint(`icon ${name}`, () => ICONS[name])
/** A flower's bud in the colours of what it holds: 0 a nub, 1 half grown, 2 full. */
export const budPaint = (family: FamilyId, stage: 0 | 1 | 2) =>
  paint(`bud ${family} ${stage}`, () => sprite(BUDS[stage], { k: '#2b1d14', g: '#3f8f34', G: '#7cc455', p: POLLEN[family][0], P: POLLEN[family][1], s: '#3f8f34' }))
const BUDS = [
  ['.....', '.kkk.', 'kGgk.', 'kggk.', '.ks..', '.s...'],
  ['..kk..', '.kPpk.', 'kPppgk', 'kGpggk', '.kggk.', '..ks..', '..s...'],
  ['...kk...', '..kPpk..', '.kPPppk.', 'kPPppppk', 'kPPppppk', 'kGPppgpk', 'kGGggggk', '.kggggk.', '..ksk...', '..s.....'],
]
export const gathererPaint = (kind: 'honeybee' | 'night-bee', full: boolean) => paint(`gatherer ${kind} ${full}`, () => GATHERER_SPRITES[kind][full ? 'full' : 'empty'])
export const beePaint = (kind: BeeId) => paint(`bee ${kind}`, () => BEE_SPRITES[kind])

/** A family's pollen: its edge and its body. */
export const POLLEN: Record<FamilyId, [string, string]> = {
  daisy: ['#e0a826', '#ffe680'], tulip: ['#c83a3a', '#ff9a8a'], rose: ['#d05a98', '#ffc0e0'], lily: ['#d87820', '#ffc27a'],
  bell: ['#3a8ad0', '#a8dcff'], iris: ['#8050d0', '#d0b4ff'], orchid: ['#b03888', '#ffb0e8'],
}

/** Plain pollen by colour, its edge and its body: yellow, orange, red, violet, blue. */
export const PUFF_HUES: [string, string][] = [['#e0a826', '#ffe680'], ['#c05a10', '#ff9a3c'], ['#a82238', '#ff6470'], ['#6a34b8', '#c08cff'], ['#1c62b8', '#6cc4ff']]
/** Small pollen in a colour, as the garden throws it, and the larger wild kind. */
export const puffGrid = (hue: number) => {
  const [e, b] = PUFF_HUES[hue]
  return sprite(['.bb..', 'bWbbe', 'bbbbe', '.eee.'], { b, e, W: '#fffbe0' })
}
const wildGrid = (hue: number) => {
  const [[e0, b0], [e, b]] = [PUFF_HUES[0], PUFF_HUES[hue]]
  return ICONS.puff.map((row) => row.map((c) => (c === e0 ? e : c === b0 ? b : c)))
}
export function puffPaint(p: Puff): HTMLCanvasElement {
  if (p.kind === 'golden') return iconPaint('goldenPuff')
  if (p.kind === 'silver') return iconPaint('silverPuff')
  if (p.kind === 'swift') return iconPaint('swiftPuff')
  if (p.kind === 'burst') return iconPaint('burstPuff')
  if (p.kind === 'shimmer') return iconPaint('shimmerPuff')
  if (p.kind === 'spark' || p.kind === 'bloom' || p.kind === 'wave' || p.kind === 'comet') return iconPaint(`${p.kind}Puff`)
  if (p.kind === 'wild') return p.hue ? paint(`wild puff ${p.hue}`, () => wildGrid(p.hue!)) : iconPaint('puff')
  // What comes from the garden is smaller than what the meadow sends.
  return paint(`small puff ${p.hue ?? 0}`, () => puffGrid(p.hue ?? 0))
}
