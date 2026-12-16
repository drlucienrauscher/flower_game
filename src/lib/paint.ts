// Sprites for the field's canvas: each drawn once, then stamped as often as needed.
import { drawFlower, growthStage } from './flowerSprite'
import { GATHERER_SPRITES, ICONS } from './icons'
import type { PixelGrid } from './pixel'
import type { Puff } from './garden'
import type { FamilyId, SpeciesId } from './species'
import type { BeeId } from './upgrades'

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

export const flowerPaint = (id: SpeciesId, grown: number) => {
  const stage = growthStage(grown)
  return paint(`${id} ${stage}`, () => drawFlower(id, stage))
}
export const iconPaint = (name: string) => paint(`icon ${name}`, () => ICONS[name])
export const beePaint = (kind: BeeId, full: boolean) => paint(`bee ${kind} ${full}`, () => GATHERER_SPRITES[kind][full ? 'full' : 'empty'])

/** A family's pollen: its edge and its body. */
export const POLLEN: Record<FamilyId, [string, string]> = {
  daisy: ['#e0a826', '#ffe680'], tulip: ['#c83a3a', '#ff9a8a'], rose: ['#d05a98', '#ffc0e0'], lily: ['#d87820', '#ffc27a'],
  bell: ['#3a8ad0', '#a8dcff'], iris: ['#8050d0', '#d0b4ff'], orchid: ['#78a830', '#dcf5a0'],
}
const EDGE = '#e0a826'
const BODY = '#ffe680'

export function puffPaint(p: Puff): HTMLCanvasElement {
  if (p.kind === 'golden') return iconPaint('goldenPuff')
  if (p.kind === 'swift') return iconPaint('swiftPuff')
  if (p.kind === 'burst') return iconPaint('burstPuff')
  if (p.kind === 'bit') return iconPaint('puff')
  if (!p.from) return iconPaint('shimmerPuff')
  const [edge, body] = POLLEN[p.from]
  return paint(`puff ${p.from}`, () => ICONS.puff.map((row) => row.map((c) => (c === EDGE ? edge : c === BODY ? body : c))))
}
