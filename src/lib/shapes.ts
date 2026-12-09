// Pollen shapes: every color has one fixed shape (never rotated). Grown flowers of that color
// standing in that shape on the field all produce extra pollen.
import { COLORS, COLOR_TIER, type Color } from './genetics'

/** A cell offset from the shape's top-left corner: [row, column]. */
export type Cell = readonly [number, number]

export interface Shape {
  id: string
  name: string
  cells: readonly Cell[]
}

const shape = (id: string, name: string, cells: Cell[]): Shape => ({ id, name, cells })

/** Tier-1 colors: two flowers side by side. */
export const DOMINOES: Shape[] = [
  shape('duo-h', 'Pair (across)', [[0, 0], [0, 1]]),
  shape('duo-v', 'Pair (down)', [[0, 0], [1, 0]]),
]

/** Tier-2 colors: three flowers. */
export const TROMINOES: Shape[] = [
  shape('tri-i-h', 'Row of three', [[0, 0], [0, 1], [0, 2]]),
  shape('tri-i-v', 'Column of three', [[0, 0], [1, 0], [2, 0]]),
  shape('tri-tl', 'Corner ┌', [[0, 0], [0, 1], [1, 0]]),
  shape('tri-tr', 'Corner ┐', [[0, 0], [0, 1], [1, 1]]),
  shape('tri-bl', 'Corner └', [[0, 0], [1, 0], [1, 1]]),
  shape('tri-br', 'Corner ┘', [[0, 1], [1, 0], [1, 1]]),
]

/** Tier 3 and up: the tetris shapes, each in every fixed orientation (19 in all). */
export const TETROMINOES: Shape[] = [
  shape('o', 'O block', [[0, 0], [0, 1], [1, 0], [1, 1]]),
  shape('t-down', 'T block', [[0, 0], [0, 1], [0, 2], [1, 1]]),
  shape('l', 'L block', [[0, 0], [1, 0], [2, 0], [2, 1]]),
  shape('s-h', 'S block', [[0, 1], [0, 2], [1, 0], [1, 1]]),
  shape('j', 'J block', [[0, 1], [1, 1], [2, 0], [2, 1]]),
  shape('i-h', 'I block (across)', [[0, 0], [0, 1], [0, 2], [0, 3]]),
  shape('z-h', 'Z block', [[0, 0], [0, 1], [1, 1], [1, 2]]),
  shape('t-up', 'T block (up)', [[0, 1], [1, 0], [1, 1], [1, 2]]),
  shape('l-90', 'L block (flat)', [[0, 0], [0, 1], [0, 2], [1, 0]]),
  shape('j-90', 'J block (flat)', [[0, 0], [1, 0], [1, 1], [1, 2]]),
  shape('s-v', 'S block (upright)', [[0, 0], [1, 0], [1, 1], [2, 1]]),
  shape('z-v', 'Z block (upright)', [[0, 1], [1, 0], [1, 1], [2, 0]]),
  shape('i-v', 'I block (down)', [[0, 0], [1, 0], [2, 0], [3, 0]]),
  shape('t-left', 'T block (left)', [[0, 1], [1, 0], [1, 1], [2, 1]]),
  shape('t-right', 'T block (right)', [[0, 0], [1, 0], [1, 1], [2, 0]]),
  shape('l-180', 'L block (upside down)', [[0, 0], [0, 1], [1, 1], [2, 1]]),
  shape('j-180', 'J block (upside down)', [[0, 0], [0, 1], [1, 0], [2, 0]]),
  shape('l-270', 'L block (flat, up)', [[0, 2], [1, 0], [1, 1], [1, 2]]),
  shape('j-270', 'J block (flat, down)', [[0, 0], [0, 1], [0, 2], [1, 2]]),
]

/** Pollen multiplier for flowers in a completed shape, by number of flowers in the shape. */
export const SHAPE_BONUS: Record<number, number> = { 2: 2, 3: 3, 4: 5 }

const TIER1_SHAPES: Partial<Record<Color, Shape>> = { red: DOMINOES[0], yellow: DOMINOES[1], blue: DOMINOES[0] }
const TIER2_SHAPES: Partial<Record<Color, Shape>> = { orange: TROMINOES[2], purple: TROMINOES[1], green: TROMINOES[5] }

/** Each color's shape. Tier 3 and up walk through the tetrominoes in color order. */
export const COLOR_SHAPE: Record<Color, Shape> = Object.fromEntries(
  COLORS.map((c) => {
    const tier = COLOR_TIER[c]
    if (tier === 1) return [c, TIER1_SHAPES[c] ?? DOMINOES[0]]
    if (tier === 2) return [c, TIER2_SHAPES[c] ?? TROMINOES[0]]
    const n = COLORS.filter((x) => COLOR_TIER[x] >= 3).indexOf(c)
    return [c, TETROMINOES[n % TETROMINOES.length]]
  }),
) as Record<Color, Shape>

export const shapeBonus = (c: Color) => SHAPE_BONUS[COLOR_SHAPE[c].cells.length]

/**
 * Pollen multiplier per patch. `colors` holds the color of each producing (grown) flower, or null.
 * A flower gets its color's bonus if it is part of at least one complete placement of that color's
 * shape; bonuses don't stack. Extra flowers of the same color around a shape don't break it.
 */
export function shapeMultipliers(colors: (Color | null)[], side: number): number[] {
  const mult = colors.map(() => 1)
  const present = new Set(colors.filter((c): c is Color => c !== null))
  for (const color of present) {
    const { cells } = COLOR_SHAPE[color]
    const bonus = shapeBonus(color)
    for (let r0 = 0; r0 < side; r0++) {
      for (let c0 = 0; c0 < side; c0++) {
        const at = cells.map(([r, c]) => [r0 + r, c0 + c] as const)
        if (!at.every(([r, c]) => r < side && c < side && colors[r * side + c] === color)) continue
        for (const [r, c] of at) mult[r * side + c] = bonus
      }
    }
  }
  return mult
}
