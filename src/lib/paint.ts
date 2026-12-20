// Sprites for the field's canvas: each drawn once, then stamped as often as needed.
import { drawFlower, growthStage } from './flowerSprite'
import { BEE_SPRITES, GATHERER_SPRITES, ICONS } from './icons'
import { sprite, type PixelGrid } from './pixel'
import type { Puff } from './garden'
import type { FamilyId, SpeciesId } from './species'
import type { BeeId } from './skills'
import type { Season } from './seasons'
import type { Blade } from './wake'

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

/** In how many steps a flower wilts. */
export const WILTS = 20
const WILTED = new Map<string, HTMLCanvasElement>()
/** A flower so many steps into wilting: it dries to straw and brown, and its stem bends over until the head hangs. The middle of the picture is the flower's own. */
export function wiltPaint(id: SpeciesId, step: number): HTMLCanvasElement {
  const key = `${id} ${step}`
  let c = WILTED.get(key)
  if (c) return c
  const img = flowerPaint(id, 1)
  const [w, h] = [img.width, img.height]
  const from = img.getContext('2d')!.getImageData(0, 0, w, h).data
  const solid = (x: number, y: number) => from[(y * w + x) * 4 + 3] > 0
  const PAD = 16
  c = document.createElement('canvas')
  ;[c.width, c.height] = [w + 2 * PAD, h + 2 * PAD]
  const ctx = c.getContext('2d')!
  const to = ctx.createImageData(c.width, c.height)
  const gone = step / WILTS
  const across = Array.from({ length: w }, (_, x) => x)
  let [top, foot] = [0, h - 1]
  while (top < foot && !across.some((x) => solid(x, top))) top++
  while (foot > top && !across.some((x) => solid(x, foot))) foot--
  const stem = across.filter((x) => solid(x, foot))
  const cx = stem.reduce((a, b) => a + b, 0) / stem.length
  const tall = Math.max(1, foot - top)
  // The stem bends just under the head, which hangs from it in one piece.
  const bare = neckOf(drawFlower(id, growthStage(1)))
  const neck = Math.max(5, bare < 0 ? tall * 0.45 : foot - bare + 1)
  const dry = 0.94 * Math.min(1, gone * 1.25)
  // Row by row up the bending stem, each in thirds, so that no gap opens on the outer side of the bend.
  let [sx, sy] = [cx, foot]
  for (let k = 0; k <= tall * 3 + 1; k++) {
    const up = k / 3
    const angle = 1.3 * gone ** 1.2 * Math.min(1, Math.max(0, up - neck * 0.35) / (neck * 0.65)) ** 1.5
    const y = Math.max(top, Math.round(foot - up))
    for (let i = 0; i < w * 3; i++) {
      const x = Math.floor(i / 3)
      if (!solid(x, y)) continue
      const p = (y * w + x) * 4
      const off = ((i - 1) / 3 - cx) * (1 - 0.22 * gone)
      const [tx, ty] = [Math.round(sx + off * Math.cos(angle)) + PAD, Math.round(sy + off * Math.sin(angle)) + PAD]
      if (tx < 0 || ty < 0 || tx >= c.width || ty > foot + PAD) continue
      const q = (ty * c.width + tx) * 4
      const light = from[p] * 0.3 + from[p + 1] * 0.59 + from[p + 2] * 0.11
      ;[light * 0.76 + 28, light * 0.62 + 20, light * 0.42 + 12].forEach((v, n) => (to.data[q + n] = from[p + n] + (v - from[p + n]) * dry))
      to.data[q + 3] = 255
    }
    const long = (1 - 0.2 * gone) / 3
    sx += Math.sin(angle) * long
    sy -= Math.cos(angle) * long
  }
  ctx.putImageData(to, 0, 0)
  WILTED.set(key, c)
  return c
}
const PETALS = new Map<SpeciesId, string[]>()
/** The colours of a flower's head, for the petals it drops. */
export function petalsOf(id: SpeciesId): string[] {
  let all = PETALS.get(id)
  if (!all) {
    const count = new Map<string, number>()
    const grid = drawFlower(id, growthStage(1))
    const first = grid.findIndex((row) => row.some(Boolean))
    for (const c of grid.slice(first, first + 12).flat()) {
      if (!c) continue
      const [r, g, b] = [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16))
      if (r + g + b > 260 && !(g > r && g > b)) count.set(c, (count.get(c) ?? 0) + 1)
    }
    PETALS.set(id, (all = [...count].sort((a, b) => b[1] - a[1]).slice(0, 3).map((x) => x[0])))
    if (!all.length) all.push('#fff6dc')
  }
  return all
}

const WORN: HTMLCanvasElement[] = []
/** The hive, grey-brown and weathered (0) until its gold has come back (1). */
export function hivePaint(gold: number): HTMLCanvasElement {
  const n = Math.round(Math.max(0, Math.min(1, gold)) * 32)
  const img = iconPaint('hive')
  if (n === 32) return img
  if (!WORN[n]) {
    const c = (WORN[n] = document.createElement('canvas'))
    ;[c.width, c.height] = [img.width, img.height]
    const ctx = c.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    const data = ctx.getImageData(0, 0, c.width, c.height)
    const d = data.data
    for (let i = 0; i < d.length; i += 4) {
      const grey = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) * 0.78
      ;[1.12, 0.97, 0.74].forEach((v, k) => (d[i + k] += (grey * v - d[i + k]) * (1 - n / 32)))
    }
    ctx.putImageData(data, 0, 0)
  }
  return WORN[n]
}

const FEET = new WeakMap<HTMLCanvasElement, number>()
/** The lowest row of a flower's stem, counted from the middle of its patch. */
export function footOf(img: HTMLCanvasElement): number {
  let foot = FEET.get(img)
  if (foot === undefined) {
    const d = img.getContext('2d')!.getImageData(0, 0, img.width, img.height).data
    let i = d.length - 1
    while (i > 0 && !d[i]) i -= 4
    FEET.set(img, (foot = Math.round(-1 - img.height / 2) + Math.floor(i / 4 / img.width)))
  }
  return foot
}

/** Blades of grass from foot to tip: fresh, thin and dry. */
const BLADES = [['#356b2e', '#4f8f3c', '#86bf5c'], ['#4c6a34', '#6c8a44', '#a0b463'], ['#6b6238', '#8d8049', '#b8a468']]
/** Grass round a patch's middle, which is the picture's. */
export function grassPaint(blades: Blade[]): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = c.height = 40
  const ctx = c.getContext('2d')!
  for (const { x, y, h, fresh } of [...blades].sort((a, b) => a.y - b.y)) for (let j = 0; j < h; j++) {
    ctx.fillStyle = BLADES[fresh][j === h - 1 ? 2 : j ? 1 : 0]
    ctx.fillRect(20 + x, 20 + y - j, 1, 1)
  }
  return c
}

/**
 * A flower, upright or with its head blown one pixel over (`lean` 1). The head moves in one piece: the flower
 * parts at the barest row of its stem, and one with no bare stem stands still.
 */
export const flowerPaint = (id: SpeciesId, grown: number, lean = 0) => {
  const stage = growthStage(grown)
  return paint(`${id} ${stage} ${lean}`, () => (lean ? leaning(drawFlower(id, stage)) : drawFlower(id, stage)))
}
/** The barest row of a flower's stem under its head; -1 when it has no bare stem. */
function neckOf(grid: PixelGrid): number {
  const width = (y: number) => grid[y].filter(Boolean).length
  let part = -1
  // From the ground up, past the leaves: the first bare stretch of stem.
  for (let y = grid.length - 3; y > grid.length / 3 && part < 0; y--) if (width(y) && width(y) <= 3 && width(y - 1) >= width(y)) part = y
  return part
}
export function leaning(grid: PixelGrid): PixelGrid {
  const part = neckOf(grid)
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
