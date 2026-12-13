// Honey shapes (beds): every family has one fixed shape (never rotated). Grown flowers of that
// family standing in that shape on the field (a bed) all make extra nectar, and their pollen is
// rich: only rich pollen can make a hybrid. Pollinating one leaves its bed whole.
import type { FamilyId } from './species'

/** A cell offset from the shape's top-left corner: [row, column]. */
export type Cell = readonly [number, number]

export interface Shape {
  id: string
  name: string
  cells: readonly Cell[]
}

const shape = (id: string, name: string, cells: Cell[]): Shape => ({ id, name, cells })

/** Two flowers side by side. */
export const DOMINOES: Shape[] = [
  shape('duo-h', 'Pair (across)', [[0, 0], [0, 1]]),
  shape('duo-v', 'Pair (down)', [[0, 0], [1, 0]]),
]

/** Three flowers. */
export const TROMINOES: Shape[] = [
  shape('tri-i-h', 'Row of three', [[0, 0], [0, 1], [0, 2]]),
  shape('tri-i-v', 'Column of three', [[0, 0], [1, 0], [2, 0]]),
  shape('tri-tl', 'Corner ┌', [[0, 0], [0, 1], [1, 0]]),
  shape('tri-tr', 'Corner ┐', [[0, 0], [0, 1], [1, 1]]),
  shape('tri-bl', 'Corner └', [[0, 0], [1, 0], [1, 1]]),
  shape('tri-br', 'Corner ┘', [[0, 1], [1, 0], [1, 1]]),
]

/** The tetris shapes, each in every fixed orientation (19 in all). */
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

/** Honey multiplier for flowers in a completed shape, by number of flowers in the shape. */
export const SHAPE_BONUS: Record<number, number> = { 2: 2, 3: 3, 4: 5 }

/**
 * Each family's bed is a tetris shape, never rotated, so fitting beds onto the bees' paths (and
 * several onto one path) takes planning: daisies an L, tulips a T, roses an S, lilies an I (four in
 * a row, longer than a straight path from the hive), orchids a J.
 */
const tetromino = (id: string) => TETROMINOES.find((t) => t.id === id)!
export const FAMILY_SHAPE: Record<FamilyId, Shape> = {
  daisy: tetromino('l'),
  tulip: tetromino('t-down'),
  rose: tetromino('s-h'),
  lily: tetromino('i-h'),
  orchid: tetromino('j'),
}

export const shapeBonus = (f: FamilyId) => SHAPE_BONUS[FAMILY_SHAPE[f].cells.length]

/**
 * Honey multiplier per patch. `families` holds the family of each producing (grown) flower, or null.
 * A flower gets its family's bonus if it is part of at least one complete placement of that family's
 * shape; bonuses don't stack. Extra flowers of the same family around a shape don't break it.
 */
export function shapeMultipliers(families: (FamilyId | null)[], side: number): number[] {
  const mult = families.map(() => 1)
  const present = new Set(families.filter((f): f is FamilyId => f !== null))
  for (const fam of present) {
    const { cells } = FAMILY_SHAPE[fam]
    const bonus = shapeBonus(fam)
    for (let r0 = 0; r0 < side; r0++) {
      for (let c0 = 0; c0 < side; c0++) {
        const at = cells.map(([r, c]) => [r0 + r, c0 + c] as const)
        if (!at.every(([r, c]) => r < side && c < side && families[r * side + c] === fam)) continue
        for (const [r, c] of at) mult[r * side + c] = bonus
      }
    }
  }
  return mult
}
