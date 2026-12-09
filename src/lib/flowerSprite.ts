// Procedurally draws pixel-art flowers from a phenotype.
// Heads are rosettes rasterized pixel by pixel, then outlined, shaded and patterned.
import type { Color, Phenotype } from './genetics'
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

const PETAL: Record<Color, Ramp> = {
  red: { outline: '#5a1020', shade: '#a8283a', base: '#e04a4a', light: '#ff8a7a', accent: '#6e1428' },
  yellow: { outline: '#6b4a10', shade: '#d09a20', base: '#f6d040', light: '#fff2a0', accent: '#a05a10' },
  blue: { outline: '#1a2a6a', shade: '#3050b0', base: '#4a7ae0', light: '#9ac0ff', accent: '#1a2a6a' },
  orange: { outline: '#6a2a10', shade: '#c05a20', base: '#f08a30', light: '#ffc070', accent: '#8a3010' },
  purple: { outline: '#3a1050', shade: '#7a3098', base: '#a858d0', light: '#d8a0f0', accent: '#4a1460' },
  green: { outline: '#14401a', shade: '#2e8a34', base: '#48b84a', light: '#9ae07a', accent: '#14501e' },
  coral: { outline: '#6a2028', shade: '#c8505a', base: '#ff7a70', light: '#ffbcaa', accent: '#8a2a30' },
  gold: { outline: '#4a2c04', shade: '#a06c10', base: '#d8a020', light: '#ffe68a', accent: '#6a4008' },
  lime: { outline: '#3a5a08', shade: '#88b820', base: '#bce444', light: '#eeffa8', accent: '#4a6a10' },
  teal: { outline: '#0a4a48', shade: '#20908a', base: '#30c0b0', light: '#90f0e0', accent: '#0a5a58' },
  indigo: { outline: '#140a50', shade: '#3a2a98', base: '#5848c8', light: '#9a90f0', accent: '#140a50' },
  magenta: { outline: '#5a0a40', shade: '#b02880', base: '#e848b0', light: '#ff9ad8', accent: '#6a0a48' },
  white: { outline: '#5a5068', shade: '#c4bccc', base: '#f4f0ea', light: '#ffffff', accent: '#8a6aa8' },
  black: { outline: '#000000', shade: '#121018', base: '#26222e', light: '#4e4a5e', accent: '#b8b0d0' },
  // Tier-3 tints (white + a primary or secondary).
  pink: { outline: '#6a2040', shade: '#e07aa0', base: '#ffa8c8', light: '#ffe0ec', accent: '#a03060' },
  butter: { outline: '#6a5a10', shade: '#e8d060', base: '#fff09a', light: '#fffce0', accent: '#a08a10' },
  sky: { outline: '#20406a', shade: '#78a8e0', base: '#a8d0ff', light: '#e6f2ff', accent: '#305a9a' },
  apricot: { outline: '#6a3a10', shade: '#f0a060', base: '#ffc890', light: '#fff0dc', accent: '#a05a20' },
  lilac: { outline: '#4a2a60', shade: '#c098e0', base: '#e0c4f8', light: '#f8f0ff', accent: '#7a4aa0' },
  sage: { outline: '#2a4a2a', shade: '#88b088', base: '#b4d8b0', light: '#eef8ea', accent: '#4a7a4a' },
  // Tier-3 shades (black + a primary or secondary); light accents so patterns show.
  maroon: { outline: '#1e0206', shade: '#4a0a14', base: '#701420', light: '#a03040', accent: '#ff9aa8' },
  ochre: { outline: '#2a1e02', shade: '#6a4e08', base: '#a07a14', light: '#d0a838', accent: '#fff0a0' },
  midnight: { outline: '#02061e', shade: '#0a1440', base: '#142464', light: '#2e4a98', accent: '#a0c0ff' },
  umber: { outline: '#1e0e02', shade: '#4a2408', base: '#703a14', light: '#a05e30', accent: '#ffc090' },
  aubergine: { outline: '#14021e', shade: '#300a48', base: '#4a146a', light: '#7a3aa0', accent: '#e0a8ff' },
  forest: { outline: '#021404', shade: '#0a3410', base: '#144e1c', light: '#2e7a36', accent: '#a0f0a8' },
  silver: { outline: '#3a4048', shade: '#8a94a0', base: '#c0c8d0', light: '#f4f8fc', accent: '#5a6470' },
  // Light shades (white + a tier-3 color).
  peach: { outline: '#6a3a28', shade: '#e09a78', base: '#ffc4a0', light: '#ffe8d8', accent: '#a05a3a' },
  cream: { outline: '#5a4a20', shade: '#d8c890', base: '#fff0c0', light: '#fffcec', accent: '#a08030' },
  mint: { outline: '#2a5a30', shade: '#90d0a0', base: '#c0f0c8', light: '#f0fff2', accent: '#4a8a50' },
  seafoam: { outline: '#1a5a58', shade: '#80d0c8', base: '#b8f0e8', light: '#eefffc', accent: '#2a8a80' },
  lavender: { outline: '#3a3070', shade: '#a8a0e0', base: '#cfc8ff', light: '#f2f0ff', accent: '#6058a8' },
  orchid: { outline: '#6a2058', shade: '#e090cc', base: '#ffbce8', light: '#fff0fa', accent: '#a8408a' },
  // Dark shades (black + a tier-3 color); light accents so spots and stripes still show.
  rust: { outline: '#2a0c06', shade: '#6a2410', base: '#a03a1c', light: '#d06a40', accent: '#ffb090' },
  bronze: { outline: '#2a1804', shade: '#5a3a10', base: '#8a5a20', light: '#c08a40', accent: '#ffd890' },
  olive: { outline: '#1a2004', shade: '#4a5410', base: '#6e7a1c', light: '#a0ac40', accent: '#e0f0a0' },
  spruce: { outline: '#021e1c', shade: '#0a4440', base: '#145e58', light: '#2e8a80', accent: '#90e0d0' },
  navy: { outline: '#02021e', shade: '#0c0c48', base: '#1a1a6e', light: '#3a3aa0', accent: '#a0a0f0' },
  plum: { outline: '#1e0216', shade: '#4a0a38', base: '#6e1452', light: '#a03a80', accent: '#f0a0d8' },
  // Rainbow petals each take a hue (RAINBOW_PETALS); this ramp is for the bud and spots.
  rainbow: { outline: '#3a2a50', shade: '#d8c8e8', base: '#f8f0ff', light: '#ffffff', accent: '#ffffff' },
}

const RAINBOW_PETALS: Ramp[] = [PETAL.red, PETAL.orange, PETAL.yellow, PETAL.green, PETAL.blue, PETAL.purple]
const BROWN_CENTER_COLORS: Color[] = ['yellow', 'orange', 'gold', 'lime', 'butter', 'apricot', 'cream']

/** A lighter version of a ramp, for the inner ring of double blooms. */
const innerRamp = (r: Ramp): Ramp => ({ ...r, base: r.light, light: '#ffffff', shade: r.base })

const GOLD_CENTER: Ramp = { outline: '#6a4010', shade: '#c07818', base: '#f0b030', light: '#ffe070', accent: '' }
const BROWN_CENTER: Ramp = { outline: '#2e1808', shade: '#5a3010', base: '#8a5020', light: '#c08040', accent: '' }
const STEM = { o: '#1e4a20', g: '#4caa3c', l: '#8ad860', s: '#2e7a2a' }

const HEAD_RADIUS = { small: 6.4, medium: 7.4, large: 8.6 }
const CENTER_RADIUS = { small: 1.8, medium: 2.1, large: 2.5 }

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
  /** Optional per-petal colors (rainbow); petal k uses petalRamp(k) instead of ramp. */
  petalRamp?: (k: number) => Ramp
}

/** Which petal (0..petals-1) an angle falls in. */
function petalIndex(theta: number, r: Rosette) {
  const k = Math.round((theta - UP - r.rotation) / ((2 * Math.PI) / r.petals))
  return ((k % r.petals) + r.petals) % r.petals
}

function rampAt(theta: number, r: Rosette): Ramp {
  return r.petalRamp ? r.petalRamp(petalIndex(theta, r)) : r.ramp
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
      const ramp = rampAt(theta, r)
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

function petalAngles(r: Rosette) {
  return Array.from({ length: r.petals }, (_, k) => UP + r.rotation + (2 * Math.PI * k) / r.petals)
}

function drawPattern(grid: PixelGrid, r: Rosette, pattern: Phenotype['pattern'], centerR: number) {
  if (pattern === 'plain') return
  petalAngles(r).forEach((phi, k) => {
    const accent = r.petalRamp ? r.petalRamp(k).outline : r.ramp.accent
    if (pattern === 'spotted') {
      const d = centerR + (r.radius - centerR) * 0.6
      setPixel(grid, Math.round(CX + Math.cos(phi) * d), Math.round(CY + Math.sin(phi) * d), accent)
    } else {
      for (let d = centerR + 1; d < r.radius - 1.2; d += 0.5) {
        setPixel(grid, Math.round(CX + Math.cos(phi) * d), Math.round(CY + Math.sin(phi) * d), accent)
      }
    }
  })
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

const cache = new Map<string, PixelGrid>()

export function drawFlower(p: Phenotype, stage: GrowthStage = 3): PixelGrid {
  const key = `${p.color}|${p.petals}|${p.size}|${p.pattern}|${stage}`
  const hit = cache.get(key)
  if (hit) return hit

  const grid = createGrid(SPRITE_W, SPRITE_H)
  const bottom = SPRITE_H - 1
  const ramp = PETAL[p.color]

  if (stage === 0) {
    drawStem(grid, bottom - 3, bottom)
    drawLeaves(grid, bottom - 2, 'tiny')
  } else if (stage === 1) {
    drawStem(grid, bottom - 8, bottom)
    drawLeaves(grid, bottom - 4, 'full')
  } else if (stage === 2) {
    drawStem(grid, CY + 4, bottom)
    drawLeaves(grid, bottom - 4, 'full')
    drawBud(grid, CY - 1, ramp)
  } else {
    const radius = HEAD_RADIUS[p.size]
    const centerR = CENTER_RADIUS[p.size]
    drawStem(grid, CY + Math.floor(radius) - 1, bottom)
    drawLeaves(grid, bottom - 4, 'full')

    // Rainbow spreads the six hues around the ring, whatever the petal count.
    const hues = (petals: number, shift: (r: Ramp) => Ramp = (r) => r) =>
      p.color === 'rainbow'
        ? (k: number) => shift(RAINBOW_PETALS.at(Math.floor((k * RAINBOW_PETALS.length) / petals))!)
        : undefined

    const rosettes: Rosette[] =
      p.petals === 'double'
        ? [
            { petals: 10, radius, notch: 0.35, roundness: 3, rotation: 0, ramp, petalRamp: hues(10) },
            {
              petals: 6,
              radius: radius * 0.66,
              notch: 0.45,
              roundness: 3,
              rotation: Math.PI / 6,
              ramp: innerRamp(ramp),
              petalRamp: hues(6, innerRamp),
            },
          ]
        : p.petals === 'eight'
          ? [{ petals: 8, radius, notch: 0.55, roundness: 3.5, rotation: 0, ramp, petalRamp: hues(8) }]
          : [{ petals: 5, radius, notch: 0.6, roundness: 5, rotation: 0, ramp, petalRamp: hues(5) }]

    for (const r of rosettes) {
      drawRosette(grid, r, centerR)
      drawPattern(grid, r, p.pattern, centerR)
    }
    drawCenter(grid, centerR, BROWN_CENTER_COLORS.includes(p.color) ? BROWN_CENTER : GOLD_CENTER)
  }

  cache.set(key, grid)
  return grid
}

/** Base and outline colors of a petal color, for swatches outside the sprites. */
export function petalSwatch(c: Color): { base: string; outline: string } {
  return { base: PETAL[c].base, outline: PETAL[c].outline }
}
