// Draws pixel-art flowers. Every family has its own silhouette; every species has its own look on top:
// colors, size and details. All but the daisies have a head of their own, drawn by hand (flowerHeads.ts).
import { HEADS } from './flowerHeads'
import type { FamilyId, SpeciesId } from './species'
import { createGrid, mirror, setPixel, sprite, stamp, type PixelGrid } from './pixel'

export const SPRITE_W = 23
export const SPRITE_H = 24

interface Ramp {
  outline: string
  shade: string
  base: string
  light: string
  accent: string
}

const WHITE: Ramp = { outline: '#5a5068', shade: '#c4bccc', base: '#f4f0ea', light: '#ffffff', accent: '#8a6aa8' }
const YELLOW: Ramp = { outline: '#6b4a10', shade: '#d09a20', base: '#f6d040', light: '#fff2a0', accent: '#a05a10' }
const RED: Ramp = { outline: '#5a1020', shade: '#a8283a', base: '#e04a4a', light: '#ff8a7a', accent: '#6e1428' }
const PINK: Ramp = { outline: '#6a2040', shade: '#e07aa0', base: '#ffa8c8', light: '#ffe0ec', accent: '#a03060' }
const GERBERA: Ramp = { outline: '#6a1030', shade: '#c8305a', base: '#f8507a', light: '#ff9ab4', accent: '#6a1030' }
const BLACK_RED: Ramp = { outline: '#14020a', shade: '#3a0612', base: '#5e0c1e', light: '#8e2032', accent: '#14020a' }
const BLUE: Ramp = { outline: '#1a2a6a', shade: '#3050b0', base: '#4a7ae0', light: '#9ac0ff', accent: '#1a2a6a' }
const CREAM: Ramp = { outline: '#5a4a30', shade: '#e0d0b0', base: '#fff4e0', light: '#ffffff', accent: '#a08030' }
const ORANGE: Ramp = { outline: '#5a2408', shade: '#c85a10', base: '#f08a20', light: '#ffc060', accent: '#3a1408' }
const STAR_PINK: Ramp = { outline: '#5a1030', shade: '#c03a6a', base: '#f06a98', light: '#ffc0d8', accent: '#8a1038' }
const REGAL: Ramp = { outline: '#4a2a50', shade: '#a880b0', base: '#f6f0f4', light: '#ffffff', accent: '#7a3a80' }
const LILAC: Ramp = { outline: '#4a2050', shade: '#b07ac0', base: '#e8b8f0', light: '#fff0ff', accent: '#6a2a70' }
const MOTH: Ramp = { outline: '#5a4a68', shade: '#d4c8dc', base: '#faf6fc', light: '#ffffff', accent: '#a03070' }
const GREEN_GOLD: Ramp = { outline: '#4a4a10', shade: '#a8a030', base: '#e0d860', light: '#fff8b0', accent: '#6a5a10' }
const GHOST: Ramp = { outline: '#6a7a80', shade: '#d8e4e8', base: '#f8fcfc', light: '#ffffff', accent: '#9ab0b8' }

const IRIS_BLUE: Ramp = { outline: '#2a2060', shade: '#5a50b0', base: '#8a80e0', light: '#c8c0ff', accent: '' }
const IRIS_BLACK: Ramp = { outline: '#0a0412', shade: '#1e0c30', base: '#341650', light: '#5a3480', accent: '' }
const PAINTED: Ramp = { outline: '#7a1858', shade: '#e858a8', base: '#ff8ac8', light: '#ffe0f0', accent: '#9a1868' }
const SEASIDE: Ramp = { outline: '#4a3a70', shade: '#a090d0', base: '#cfc0f4', light: '#f4f0ff', accent: '#6a5aa0' }
const CROWN: Ramp = { outline: '#7a5a10', shade: '#f0c030', base: '#ffe870', light: '#ffffff', accent: '#c08010' }

const GOLD_CENTER: Ramp = { outline: '#6a4010', shade: '#c07818', base: '#f0b030', light: '#ffe070', accent: '' }
const AMBER_CENTER: Ramp = { outline: '#5a3008', shade: '#a05a10', base: '#d88a20', light: '#ffc050', accent: '' }
const BROWN_CENTER: Ramp = { outline: '#2e1808', shade: '#5a3010', base: '#8a5020', light: '#c08040', accent: '' }
const STEM = { o: '#1e4a20', g: '#4caa3c', l: '#8ad860', s: '#2e7a2a' }
const THORN = '#6e2a18'

/** How a species looks. Daisies are rosettes; the others are drawn by hand (their ramp colours the bud). */
type Look =
  | { head: 'daisy'; ramp: Ramp; center: Ramp; radius: number; centerR: number; petals: number; double?: boolean }
  | { head: 'tulip' | 'rose' | 'iris' | 'lily' | 'bell' | 'orchid'; ramp: Ramp }

const LOOKS: Record<SpeciesId, Look> = {
  'common-daisy': { head: 'daisy', ramp: WHITE, center: GOLD_CENTER, radius: 6.6, centerR: 2, petals: 9 },
  'oxeye-daisy': { head: 'daisy', ramp: WHITE, center: AMBER_CENTER, radius: 7.8, centerR: 2.6, petals: 10 },
  'golden-marguerite': { head: 'daisy', ramp: YELLOW, center: AMBER_CENTER, radius: 7, centerR: 2.2, petals: 9 },
  gerbera: { head: 'daisy', ramp: GERBERA, center: BROWN_CENTER, radius: 8, centerR: 2.4, petals: 10, double: true },
  'painted-daisy': { head: 'daisy', ramp: PAINTED, center: GOLD_CENTER, radius: 7.8, centerR: 2.2, petals: 12 },
  'blue-daisy': { head: 'daisy', ramp: BLUE, center: GOLD_CENTER, radius: 7.4, centerR: 2.2, petals: 11 },
  'seaside-daisy': { head: 'daisy', ramp: SEASIDE, center: GOLD_CENTER, radius: 7.6, centerR: 2.4, petals: 16 },
  'crown-daisy': { head: 'daisy', ramp: CROWN, center: GOLD_CENTER, radius: 9.4, centerR: 2.6, petals: 13 },
  'shasta-daisy': { head: 'daisy', ramp: WHITE, center: GOLD_CENTER, radius: 9, centerR: 2.6, petals: 11, double: true },
  'red-tulip': { head: 'tulip', ramp: RED },
  'rembrandt-tulip': { head: 'tulip', ramp: CREAM },
  zomerschoon: { head: 'tulip', ramp: WHITE },
  'bizarre-tulip': { head: 'tulip', ramp: YELLOW },
  'viceroy-tulip': { head: 'tulip', ramp: WHITE },
  'semper-augustus': { head: 'tulip', ramp: WHITE },
  'dog-rose': { head: 'rose', ramp: PINK },
  'red-rose': { head: 'rose', ramp: RED },
  'white-rose': { head: 'rose', ramp: WHITE },
  'tudor-rose': { head: 'rose', ramp: RED },
  'black-baccara': { head: 'rose', ramp: BLACK_RED },
  'blue-rose': { head: 'rose', ramp: BLUE },
  'yellow-flag': { head: 'iris', ramp: YELLOW },
  'blue-flag': { head: 'iris', ramp: IRIS_BLUE },
  'bearded-iris': { head: 'iris', ramp: LILAC },
  'dutch-iris': { head: 'iris', ramp: BLUE },
  'japanese-iris': { head: 'iris', ramp: LILAC },
  'black-iris': { head: 'iris', ramp: IRIS_BLACK },
  'florentine-iris': { head: 'iris', ramp: WHITE },
  'netted-iris': { head: 'iris', ramp: IRIS_BLUE },
  'copper-iris': { head: 'iris', ramp: ORANGE },
  'siberian-iris': { head: 'iris', ramp: BLUE },
  'spanish-iris': { head: 'iris', ramp: BLUE },
  'gladwyn-iris': { head: 'iris', ramp: LILAC },
  'hungarian-iris': { head: 'iris', ramp: YELLOW },
  'peacock-iris': { head: 'iris', ramp: WHITE },
  'mourning-iris': { head: 'iris', ramp: GHOST },
  snowdrop: { head: 'bell', ramp: GHOST },
  harebell: { head: 'bell', ramp: RED },
  bluebell: { head: 'bell', ramp: BLUE },
  'snakes-head': { head: 'bell', ramp: LILAC },
  foxglove: { head: 'bell', ramp: PAINTED },
  'crown-imperial': { head: 'bell', ramp: ORANGE },
  'canterbury-bells': { head: 'bell', ramp: IRIS_BLUE },
  'madonna-lily': { head: 'lily', ramp: WHITE },
  'tiger-lily': { head: 'lily', ramp: ORANGE },
  'stargazer-lily': { head: 'lily', ramp: STAR_PINK },
  'easter-lily': { head: 'lily', ramp: CREAM },
  'regal-lily': { head: 'lily', ramp: REGAL },
  'golden-rayed-lily': { head: 'lily', ramp: WHITE },
  'moth-orchid': { head: 'orchid', ramp: MOTH },
  'bee-orchid': { head: 'orchid', ramp: PINK },
  'ladys-slipper': { head: 'orchid', ramp: { ...BLACK_RED, base: '#7a2a30', light: '#a84a40' } },
  'vanilla-orchid': { head: 'orchid', ramp: GREEN_GOLD },
  'monkey-orchid': { head: 'orchid', ramp: { ...BLACK_RED, base: '#8a3c30', light: '#b05040' } },
  'tiger-orchid': { head: 'orchid', ramp: YELLOW },
  'dove-orchid': { head: 'orchid', ramp: WHITE },
  'flying-duck-orchid': { head: 'orchid', ramp: PAINTED },
  'blue-vanda': { head: 'orchid', ramp: BLUE },
  'black-orchid': { head: 'orchid', ramp: GREEN_GOLD },
  'gold-of-kinabalu': { head: 'orchid', ramp: YELLOW },
  'darwins-orchid': { head: 'orchid', ramp: WHITE },
  'ghost-orchid': { head: 'orchid', ramp: GHOST },
}

/** A lighter version of a ramp, for the inner ring of double blooms. */
const innerRamp = (r: Ramp): Ramp => ({ ...r, base: r.light, light: '#ffffff', shade: r.base })

const CX = 11
const CY = 10

interface Rosette {
  petals: number
  radius: number
  /** Depth of the notches between petals: 0 = circle, 1 = petals meet at the center. */
  /** Higher = broader, rounder petals with narrower notches. */
  roundness: number
  notch: number
  rotation: number
  ramp: Ramp
}

const UP = -Math.PI / 2

/** 0 at petal tips' midline, 1 between petals. */
function petalPhase(theta: number, r: Rosette) {
  return Math.abs(Math.sin((r.petals * (theta - UP - r.rotation)) / 2))
}

function edgeRadius(theta: number, r: Rosette) {
  const between = petalPhase(theta, r)
  return r.radius * (1 - r.notch * Math.pow(between, r.roundness))
}

function drawRosette(grid: PixelGrid, r: Rosette, centerR: number) {
  const size = Math.ceil(r.radius) + 1
  const inside = (x: number, y: number) => {
    const dx = x - CX
    const dy = y - CY
    const d = Math.hypot(dx, dy)
    return d <= edgeRadius(Math.atan2(dy, dx), r) + 0.25
  }
  for (let y = CY - size; y <= CY + size; y++) {
    for (let x = CX - size; x <= CX + size; x++) {
      if (!inside(x, y)) continue
      const dx = x - CX
      const dy = y - CY
      const d = Math.hypot(dx, dy)
      const theta = Math.atan2(dy, dx)
      const edgeOut = !inside(x + 1, y) || !inside(x - 1, y) || !inside(x, y + 1) || !inside(x, y - 1)
      const ramp = r.ramp
      let color: string
      if (edgeOut) color = ramp.outline
      else if (petalPhase(theta, r) > 0.93 && d > centerR) color = ramp.shade // seams between petals
      else if (d < centerR + 1.4) color = ramp.shade // depth near the center
      else {
        // Light comes from the upper left.
        const facing = (dx + dy) / Math.max(d, 0.001)
        const outer = d / edgeRadius(theta, r)
        if (facing > 0.55 && outer > 0.55) color = ramp.shade
        else if (facing < -0.35 && outer > 0.45 && outer < 0.9) color = ramp.light
        else color = ramp.base
      }
      setPixel(grid, x, y, color)
    }
  }
}

function drawCenter(grid: PixelGrid, radius: number, ramp: Ramp) {
  const size = Math.ceil(radius) + 1
  for (let y = CY - size; y <= CY + size; y++) {
    for (let x = CX - size; x <= CX + size; x++) {
      const dx = x - CX
      const dy = y - CY
      const d = Math.hypot(dx, dy)
      if (d > radius + 0.5) continue
      let color = d > radius - 0.5 ? ramp.outline : dx + dy > 0.5 ? ramp.shade : ramp.base
      if (dx === -1 && dy === -1 && radius > 1.5) color = ramp.light
      if (dx === 0 && dy === 0 && radius <= 1.5) color = ramp.base
      setPixel(grid, x, y, color)
    }
  }
}

function drawStem(grid: PixelGrid, top: number, bottom: number) {
  for (let y = top; y <= bottom; y++) {
    setPixel(grid, CX - 1, y, STEM.o)
    setPixel(grid, CX, y, STEM.g)
    setPixel(grid, CX + 1, y, STEM.o)
  }
}

const LEAF = sprite([
  '.oooo..',
  'ollggo.',
  'olgggso',
  '.ogssgo',
  '..oooo.',
], STEM)

function drawLeaves(grid: PixelGrid, y: number, scale: 'tiny' | 'full') {
  if (scale === 'tiny') {
    setPixel(grid, CX - 2, y, STEM.g)
    setPixel(grid, CX - 3, y - 1, STEM.l)
    setPixel(grid, CX + 2, y - 1, STEM.g)
    setPixel(grid, CX + 3, y - 2, STEM.l)
    return
  }
  stamp(grid, LEAF, CX - 7, y)
  stamp(grid, mirror(LEAF), CX + 1, y - 1)
}

function drawBud(grid: PixelGrid, top: number, ramp: Ramp) {
  const bud = sprite([
    '..ooo..',
    '.olbbo.',
    '.olbso.',
    'oglbsgo',
    '.oggso.',
    '..ooo..',
  ], { o: ramp.outline, l: ramp.light, b: ramp.base, s: ramp.shade, g: STEM.g })
  stamp(grid, bud, CX - 3, top)
}

export type GrowthStage = 0 | 1 | 2 | 3

export function growthStage(progress: number): GrowthStage {
  if (progress >= 1) return 3
  if (progress >= 0.6) return 2
  if (progress >= 0.25) return 1
  return 0
}

/** A flower's own head: on its own row, or with its foot on row `foot` (lower if it is too tall). */
function drawHead(grid: PixelGrid, id: SpeciesId, foot: number) {
  const { top, rows, colors } = HEADS[id]!
  stamp(grid, sprite(rows, colors), CX - Math.floor(rows[0].length / 2), top ?? Math.max(0, foot - rows.length + 1))
}

const BLADE = sprite([
  '...o',
  '..oo',
  '.olo',
  '.ogo',
  'olgo',
  'ogso',
  'oso.',
], STEM)

function drawThorns(grid: PixelGrid, top: number, bottom: number) {
  for (let y = top + 1; y < bottom; y += 3) setPixel(grid, (y % 2 ? CX - 2 : CX + 2), y, THORN)
}

const cache = new Map<string, PixelGrid>()

export function drawFlower(id: SpeciesId, stage: GrowthStage = 3): PixelGrid {
  const key = `${id}|${stage}`
  const hit = cache.get(key)
  if (hit) return hit

  const grid = createGrid(SPRITE_W, SPRITE_H)
  const bottom = SPRITE_H - 1
  const look = LOOKS[id]
  const leaves = (y: number) => {
    if (id === 'ghost-orchid') drawLeaves(grid, bottom - 1, 'tiny') // it has no leaves to speak of
    else if (['tulip', 'iris', 'bell'].includes(look.head)) {
      stamp(grid, BLADE, CX - 5, y - 2)
      stamp(grid, mirror(BLADE), CX + 2, y - 3)
    } else drawLeaves(grid, y, 'full')
  }

  if (stage === 0) {
    drawStem(grid, bottom - 3, bottom)
    drawLeaves(grid, bottom - 2, 'tiny')
  } else if (stage === 1) {
    drawStem(grid, bottom - 8, bottom)
    leaves(bottom - 4)
  } else if (stage === 2) {
    drawStem(grid, CY + 4, bottom)
    leaves(bottom - 4)
    drawBud(grid, CY - 1, look.ramp)
  } else {
    const stemTop = 'radius' in look ? CY + Math.floor(look.radius) - 1 : look.head === 'rose' ? CY + 5 : look.head === 'tulip' ? CY + 4 : CY - 1 // (seen between hanging petals)
    drawStem(grid, stemTop, bottom)
    if (look.head === 'rose') drawThorns(grid, stemTop, bottom)
    leaves(bottom - 4)
    if (look.head === 'daisy') {
      const rays = { petals: look.petals, radius: look.radius, notch: 0.5, roundness: 3, rotation: 0, ramp: look.ramp }
      drawRosette(grid, rays, look.centerR)
      if (look.double) {
        const inner = { ...rays, petals: Math.round(look.petals * 0.7), radius: look.radius * 0.68, rotation: Math.PI / look.petals, ramp: innerRamp(look.ramp) }
        drawRosette(grid, inner, look.centerR)
      }
      drawCenter(grid, look.centerR, look.center)
    } else {
      drawHead(grid, id, stemTop)
    }
  }

  cache.set(key, grid)
  return grid
}

/** Base and outline colors of a species' petals, for swatches outside the sprites. */
export function speciesSwatch(id: SpeciesId): { base: string; outline: string } {
  const r = LOOKS[id].ramp
  return { base: r.base, outline: r.outline }
}

/** A representative swatch for each family (its wild species). */
const FAMILY_SWATCH: Record<FamilyId, SpeciesId> = {
  daisy: 'golden-marguerite', tulip: 'red-tulip', rose: 'dog-rose', iris: 'blue-flag', lily: 'tiger-lily', bell: 'bluebell', orchid: 'moth-orchid',
}
export const familySwatch = (f: FamilyId) => speciesSwatch(FAMILY_SWATCH[f])

/** The colour of each family's rich pollen on a bee, all easy to tell apart. */
export const RICH_HUES: Record<FamilyId, string> = {
  daisy: '#fff27a', tulip: '#f03a3a', rose: '#ff9ad0', lily: '#ff9a2b', bell: '#3fb8ff', iris: '#8a4cf0', orchid: '#b8f060',
}
