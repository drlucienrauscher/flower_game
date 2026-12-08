// Procedurally draws pixel-art flowers from a phenotype.
// Heads are rosettes rasterized pixel by pixel, then outlined, shaded and patterned.
import type { Color, Phenotype } from './genetics'
import { createGrid, mirror, setPixel, sprite, stamp, type PixelGrid } from './pixel'

export const SPRITE_W = 21
export const SPRITE_H = 26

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
  white: { outline: '#5a5068', shade: '#c4bccc', base: '#f4f0ea', light: '#ffffff', accent: '#8a6aa8' },
  orange: { outline: '#6a2a10', shade: '#c05a20', base: '#f08a30', light: '#ffc070', accent: '#8a3010' },
  purple: { outline: '#3a1050', shade: '#7a3098', base: '#a858d0', light: '#d8a0f0', accent: '#4a1460' },
  teal: { outline: '#0a4a48', shade: '#20908a', base: '#30c0b0', light: '#90f0e0', accent: '#0a5a58' },
  violet: { outline: '#2a1070', shade: '#5a30c8', base: '#7c4cf0', light: '#b8a0ff', accent: '#2a1070' },
  midnight: { outline: '#06051a', shade: '#1c1848', base: '#2c2868', light: '#5a58b0', accent: '#c0b8ff' },
}

const GOLD_CENTER: Ramp = { outline: '#6a4010', shade: '#c07818', base: '#f0b030', light: '#ffe070', accent: '' }
const BROWN_CENTER: Ramp = { outline: '#2e1808', shade: '#5a3010', base: '#8a5020', light: '#c08040', accent: '' }
const STEM = { o: '#1e4a20', g: '#4caa3c', l: '#8ad860', s: '#2e7a2a' }

const HEAD_RADIUS = { small: 5.2, medium: 6.4, large: 7.6 }
const CENTER_RADIUS = { small: 1.4, medium: 1.8, large: 2.2 }

const CX = 10
const CY = 9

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
      let color: string
      if (edgeOut) color = r.ramp.outline
      else if (petalPhase(theta, r) > 0.93 && d > centerR) color = r.ramp.shade // seams between petals
      else if (d < centerR + 1.4) color = r.ramp.shade // depth near the center
      else {
        // Light comes from the upper left.
        const facing = (dx + dy) / Math.max(d, 0.001)
        const outer = d / edgeRadius(theta, r)
        if (facing > 0.55 && outer > 0.55) color = r.ramp.shade
        else if (facing < -0.35 && outer > 0.45 && outer < 0.9) color = r.ramp.light
        else color = r.ramp.base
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
  for (const phi of petalAngles(r)) {
    if (pattern === 'spotted') {
      const d = centerR + (r.radius - centerR) * 0.6
      setPixel(grid, Math.round(CX + Math.cos(phi) * d), Math.round(CY + Math.sin(phi) * d), r.ramp.accent)
    } else {
      for (let d = centerR + 1; d < r.radius - 1.2; d += 0.5) {
        setPixel(grid, Math.round(CX + Math.cos(phi) * d), Math.round(CY + Math.sin(phi) * d), r.ramp.accent)
      }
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
  stamp(grid, mirror(LEAF), CX + 1, y - 4)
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
    drawStem(grid, bottom - 10, bottom)
    drawLeaves(grid, bottom - 6, 'full')
  } else if (stage === 2) {
    drawStem(grid, CY + 4, bottom)
    drawLeaves(grid, bottom - 8, 'full')
    drawBud(grid, CY - 1, ramp)
  } else {
    const radius = HEAD_RADIUS[p.size]
    const centerR = CENTER_RADIUS[p.size]
    drawStem(grid, CY + Math.floor(radius) - 1, bottom)
    drawLeaves(grid, bottom - 8, 'full')

    const rosettes: Rosette[] =
      p.petals === 'double'
        ? [
            { petals: 10, radius, notch: 0.35, roundness: 3, rotation: 0, ramp },
            {
              petals: 6,
              radius: radius * 0.66,
              notch: 0.45,
              roundness: 3,
              rotation: Math.PI / 6,
              ramp: { ...ramp, base: ramp.light, light: '#ffffff', shade: ramp.base },
            },
          ]
        : p.petals === 'eight'
          ? [{ petals: 8, radius, notch: 0.55, roundness: 3.5, rotation: 0, ramp }]
          : [{ petals: 5, radius, notch: 0.6, roundness: 5, rotation: 0, ramp }]

    for (const r of rosettes) {
      drawRosette(grid, r, centerR)
      drawPattern(grid, r, p.pattern, centerR)
    }
    drawCenter(grid, centerR, p.color === 'yellow' || p.color === 'orange' ? BROWN_CENTER : GOLD_CENTER)
  }

  cache.set(key, grid)
  return grid
}
