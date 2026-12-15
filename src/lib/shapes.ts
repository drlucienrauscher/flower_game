// Honey shapes (beds): every family has one fixed shape (never rotated). Grown flowers of that
// family standing in that shape on the field (a bed) all make extra nectar, and their pollen is
// rich. They come with a chapter of their own (BED_CHAPTER). Pollinating one leaves its bed whole. A flower is in
// one bed at most.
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
 * several onto one path) takes planning: daisies an L, tulips a T, roses an S, irises an O (a clump),
 * lilies an I (four in a row, longer than a straight path from the hive), bells a Z, orchids a J.
 */
const tetromino = (id: string) => TETROMINOES.find((t) => t.id === id)!
export const FAMILY_SHAPE: Record<FamilyId, Shape> = {
  daisy: tetromino('l'),
  tulip: tetromino('t-down'),
  rose: tetromino('s-h'),
  bell: tetromino('z-h'),
  iris: tetromino('o'),
  lily: tetromino('i-h'),
  orchid: tetromino('j'),
}

export const shapeBonus = (f: FamilyId) => SHAPE_BONUS[FAMILY_SHAPE[f].cells.length]

/** A bed standing on the field: its family and its patches (each patch in one bed at most). */
export interface Bed {
  family: FamilyId
  at: number[]
}

/**
 * The beds on the field. `families` holds the family of each producing (grown) flower, or null.
 * Beds that stood before (`standing`) stay while all their flowers do; then new ones are found
 * among the flowers in no bed, row by row from the top left. A flower is in one bed at most: a
 * second bed using it only stands once the first is broken.
 */
export function findBedsOn(families: (FamilyId | null)[], side: number, standing: readonly Bed[] = []): Bed[] {
  const beds = standing.filter((b) => b.at.every((i) => families[i] === b.family))
  const used = new Set(beds.flatMap((b) => b.at))
  for (let r0 = 0; r0 < side; r0++) {
    for (let c0 = 0; c0 < side; c0++) {
      const fam = families[r0 * side + c0]
      if (!fam) continue
      // Any placement of the family's shape covering free flowers, starting from its own top-left cell.
      for (const [dr, dc] of FAMILY_SHAPE[fam].cells) {
        const at = FAMILY_SHAPE[fam].cells.map(([r, c]) => [r0 - dr + r, c0 - dc + c] as const)
        if (!at.every(([r, c]) => r >= 0 && c >= 0 && r < side && c < side && families[r * side + c] === fam && !used.has(r * side + c))) continue
        const cells = at.map(([r, c]) => r * side + c).sort((a, b) => a - b)
        if (cells[0] !== r0 * side + c0) continue // found from its first patch only, so the scan is in order
        beds.push({ family: fam, at: cells })
        for (const i of cells) used.add(i)
        break
      }
    }
  }
  return beds
}

/** Honey multiplier per patch: its family's bonus in a bed, 1 elsewhere. */
export function shapeMultipliers(families: (FamilyId | null)[], side: number, standing: readonly Bed[] = []): number[] {
  const mult = families.map(() => 1)
  for (const b of findBedsOn(families, side, standing)) for (const i of b.at) mult[i] = shapeBonus(b.family)
  return mult
}
