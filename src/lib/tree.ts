// The upgrades laid out as a tree: the hive at the top, its three paths branching out downwards. The same cells as the comb's,
// each growing from the same one; only their places differ. The great upgrades of a tier all stand on one row, and what grows
// from one comes in the rows below it. Worked out from the comb itself, so a change there shows here at once.
import { GREATS_AT, PLACES } from './prices'
import { CELLS, GREATS, skill, type Cell, type Section } from './skills'

/** From left to right. */
const PATHS: Section[] = ['flowers', 'wild', 'bees']
/** The great upgrades by tier: the first of every branch, the second, and so on. */
const BRANCHES = PATHS.flatMap((p) => GREATS[p])
export const TIERS = Array.from({ length: Math.max(...BRANCHES.map((b) => b.length)) }, (_, k) => BRANCHES.flatMap((b) => b.slice(k, k + 1)))
/** The row the first tier stands on (the hive is row 0), and how many rows on each next one comes. */
const FIRST_TIER = 6
const TIER_STEP = 7
export const tierRow = (tier: number) => FIRST_TIER + TIER_STEP * tier
/** How far through the game each tier is bought, on the whole. */
const TIER_AT = TIERS.map((_, k) => {
  const before = TIERS.slice(0, k).flat().length
  const at = GREATS_AT.slice(before, before + TIERS[k].length)
  return at.reduce((a, b) => a + b, 0) / at.length
})
/** Columns between two neighbours, and between two that lead on to great upgrades. */
const GAP = 1
const WIDE_GAP = 1.5

/** The row a cell that grows from no great upgrade belongs on by its price, so the dear ones stand as low as the tiers they are bought with. */
function rowByPrice(place: number): number {
  const k = TIER_AT.findIndex((at) => place < at)
  if (k === 0) return 0
  if (k < 0) return tierRow(TIERS.length - 1)
  return Math.round(tierRow(k - 1) + (TIER_STEP * (place - TIER_AT[k - 1])) / (TIER_AT[k] - TIER_AT[k - 1]))
}

/** A piece of the tree, its top at column 0: where its cells stand, and how far it reaches left and right on every row. */
interface Piece { cells: Map<string, number>; rows: Map<number, [number, number]>; leads: boolean }

const reach = (rows: Piece['rows'], row: number, x: number) => {
  const r = rows.get(row)
  rows.set(row, r ? [Math.min(r[0], x), Math.max(r[1], x)] : [x, x])
}

export interface Tree { places: Map<string, [column: number, row: number]>; columns: number; rows: number; hive: number }

export function layTree(cells: Cell[] = CELLS): Tree {
  const small = cells.filter((c) => c.skill !== 'queen')
  const kids = new Map<string, Cell[]>()
  for (const c of small) kids.set(c.from, [...(kids.get(c.from) ?? []), c])
  const rowOf = new Map<string, number>([['hive', 0]])
  const setRows = (id: string) => {
    for (const c of kids.get(id) ?? []) {
      const next = rowOf.get(id)! + 1
      const tier = c.great ? TIERS.findIndex((t) => t.includes(c.skill)) : -1
      rowOf.set(c.id, Math.max(next, tier >= 0 ? tierRow(tier) : c.under ? 0 : rowByPrice(PLACES[c.id] ?? 0)))
      setRows(c.id)
    }
  }
  setRows('hive')

  /** Everything that grows from a cell, side by side as close as it fits, the way on to the great upgrades in the middle. */
  function piece(id: string, great: boolean): Piece {
    const row = rowOf.get(id)!
    const parts = (kids.get(id) ?? []).map((c) => ({ c, p: piece(c.id, c.great) }))
    let order = parts
    if (id === 'hive') order = PATHS.map((s) => parts.find((x) => skill(x.c.skill).section === s)!).filter(Boolean)
    else {
      const [on, off] = [parts.filter((x) => x.p.leads), parts.filter((x) => !x.p.leads)]
      order = [...off.filter((_, k) => k % 2), ...on, ...off.filter((_, k) => !(k % 2))]
    }
    const rows: Piece['rows'] = new Map()
    const at: number[] = []
    let last: Piece | undefined
    for (const { c, p } of order) {
      // The way down to it takes up its column.
      for (let r = row + 1; r <= rowOf.get(c.id)!; r++) reach(p.rows, r, 0)
      const gap = id === 'hive' ? 2 * WIDE_GAP : last?.leads && p.leads ? WIDE_GAP : GAP
      let x = last ? -Infinity : 0
      for (const [r, [l]] of p.rows) if (rows.has(r)) x = Math.max(x, rows.get(r)![1] - l + gap)
      at.push(x)
      for (const [r, [l, h]] of p.rows) (reach(rows, r, x + l), reach(rows, r, x + h))
      last = p
    }
    // The top stands over the middle of the ways on, or of everything where there are none.
    const over = order.some((x) => x.p.leads) ? at.filter((_, k) => order[k].p.leads) : at
    const mid = over.length ? Math.round(over[0] + over.at(-1)!) / 2 : 0
    const out: Piece = { cells: new Map([[id, 0]]), rows: new Map(), leads: great || order.some((x) => x.p.leads) }
    for (const [r, [l, h]] of rows) out.rows.set(r, [l - mid, h - mid])
    if (order.length) reach(out.rows, row + 1, 0)
    reach(out.rows, row, 0)
    order.forEach(({ p }, k) => p.cells.forEach((x, cell) => out.cells.set(cell, x + at[k] - mid)))
    return out
  }

  const all = piece('hive', false)
  const left = Math.min(...[...all.rows.values()].map((r) => r[0]))
  const right = Math.max(...[...all.rows.values()].map((r) => r[1]))
  const lowest = Math.max(...rowOf.values())
  const places: Tree['places'] = new Map()
  for (const c of small) places.set(c.id, [all.cells.get(c.id)! - left, rowOf.get(c.id)!])
  // The queen comes last of all: under everything, in the hive's own column.
  const queen = cells.some((c) => c.skill === 'queen')
  if (queen) places.set('queen-1', [-left, lowest + 2])
  return { places, columns: right - left, rows: lowest + (queen ? 2 : 0), hive: -left }
}
