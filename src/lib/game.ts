// Game rules as plain functions over a plain state object.
// The Svelte store wraps this; tests can use it directly.
import {
  breed as breedGenomes, canonicalGenome, copyGenome, express, parsePhenotypeKey, phenotypeKey, phenotypeName,
  similarity, TRAIT_LADDERS, type Color, type Genome, type LadderGene, type Phenotype, type Rng,
} from './genetics'
import {
  BASE_GROWTH_RATE, breedCost, FIELD_CELLS, FIELD_SIDE, MUTATION_RATE, SEED_SELL_VALUE,
  SEED_BAG_SIZE, SHOP_SEEDS, STARTING_COINS, codexSeedCost, discoveryBonus, finishGrowthCost, flowerValue, formatNumber, growthNeeded, neighborBonus,
  plotCost, pollenPerSecond,
} from './economy'

export interface Seed {
  id: number
  genome: Genome
  label: string
}

export interface Flower {
  id: number
  genome: Genome
  /** Growth points so far; mature once it reaches growthNeeded. */
  growth: number
}

export interface GameState {
  version: 6
  coins: number
  pollen: number
  seeds: Seed[]
  /** The field, row by row (FIELD_SIDE x FIELD_SIDE). */
  plots: (Flower | null)[]
  /** Which field cells have been cleared for planting. */
  unlocked: boolean[]
  /** Phenotype keys that have bloomed at least once. */
  codex: string[]
  nextId: number
  totalBred: number
  savedAt: number
}

/** A flower type blooming for the first time. */
export interface Discovery {
  pheno: Phenotype
  bonus: number
}

/** Result of an action: a message for the player, and whether it succeeded. */
export interface Outcome {
  ok: boolean
  message: string
  /** Flower types the action made bloom for the first time. */
  discoveries?: Discovery[]
}

const fail = (message: string): Outcome => ({ ok: false, message })
const done = (message: string): Outcome => ({ ok: true, message })

/** The middle row starts cleared. */
export const STARTING_CELLS = [11, 12, 13]

export function newGame(): GameState {
  // Starter seeds are pure primaries (so a first cross can already fuse a secondary color) and
  // fully basic otherwise: five petals, small, plain. Every other trait has to be bred
  // (see TRAIT_LADDERS).
  const starter = (color: string, label: string, id: number): Seed => ({
    id,
    label,
    genome: { color: [color, color], petals: ['five', 'five'], size: ['small', 'small'], pattern: ['plain', 'plain'] },
  })
  return {
    version: 6,
    coins: STARTING_COINS,
    pollen: 0,
    seeds: [starter('red', 'Rosy seed', 1), starter('yellow', 'Sunny seed', 2), starter('blue', 'Azure seed', 3)],
    plots: Array.from({ length: FIELD_CELLS }, () => null),
    unlocked: Array.from({ length: FIELD_CELLS }, (_, i) => STARTING_CELLS.includes(i)),
    codex: [],
    nextId: 4,
    totalBred: 0,
    savedAt: Date.now(),
  }
}

export function flowerName(f: Flower | Genome): string {
  return phenotypeName(express('genome' in f ? f.genome : f))
}

export function growthProgress(f: Flower): number {
  return Math.min(1, f.growth / growthNeeded(express(f.genome)))
}

/** Indices of the up to 8 cells around a field cell. */
export function neighbors(index: number): number[] {
  const row = Math.floor(index / FIELD_SIDE)
  const col = index % FIELD_SIDE
  const out: number[] = []
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const r = row + dr
      const c = col + dc
      if ((dr || dc) && r >= 0 && r < FIELD_SIDE && c >= 0 && c < FIELD_SIDE) out.push(r * FIELD_SIDE + c)
    }
  }
  return out
}

export interface NeighborBoost {
  index: number
  similarity: number
  bonus: number
}

export interface GrowthRate {
  base: number
  boosts: NeighborBoost[]
  total: number
}

/** Growth points per second for the flower in a cell: base rate plus a boost from each similar neighbour. */
export function growthRate(state: GameState, index: number): GrowthRate {
  const flower = state.plots[index]
  const boosts: NeighborBoost[] = []
  if (flower) {
    for (const n of neighbors(index)) {
      const other = state.plots[n]
      if (!other) continue
      const sim = similarity(flower.genome, other.genome)
      const bonus = neighborBonus(sim)
      if (bonus > 0) boosts.push({ index: n, similarity: sim, bonus })
    }
  }
  const total = BASE_GROWTH_RATE + boosts.reduce((sum, b) => sum + b.bonus, 0)
  return { base: BASE_GROWTH_RATE, boosts, total }
}

export function isMature(f: Flower | null): f is Flower {
  return f !== null && growthProgress(f) >= 1
}

export function totalPollenRate(state: GameState): number {
  return state.plots.reduce((sum, f) => sum + (isMature(f) ? pollenPerSecond(express(f.genome)) : 0), 0)
}

/**
 * Advance time by dt seconds. Exact for any dt (one frame or months offline):
 * growth is capped at maturity and only the remaining time produces pollen.
 * `maxProducing` caps how many of those seconds earn pollen (used for offline catch-up),
 * while growth always uses the full dt, so long-growing flowers progress in real time.
 * Returns the flower types discovered during this step.
 */
export function tick(state: GameState, dt: number, maxProducing = Infinity): Discovery[] {
  const discoveries: Discovery[] = []
  // Rates depend only on which flowers stand where, so they hold for the whole step.
  const rates = state.plots.map((_, i) => growthRate(state, i).total)
  state.plots.forEach((flower, i) => {
    if (!flower) return
    const pheno = express(flower.genome)
    const total = growthNeeded(pheno)
    let producing = dt
    if (flower.growth < total) {
      const timeLeft = (total - flower.growth) / rates[i]
      if (dt < timeLeft) {
        flower.growth += dt * rates[i]
        return
      }
      flower.growth = total
      producing = dt - timeLeft
      const found = recordBloom(state, pheno)
      if (found) discoveries.push(found)
    }
    state.pollen += pollenPerSecond(pheno) * Math.min(producing, maxProducing)
  })
  return discoveries
}

/** A flower just bloomed: add its type to the codex and pay the bonus if it is new. */
function recordBloom(state: GameState, pheno: Phenotype): Discovery | null {
  const key = phenotypeKey(pheno)
  if (state.codex.includes(key)) return null
  const bonus = discoveryBonus(pheno)
  state.codex.push(key)
  state.coins += bonus
  return { pheno, bonus }
}

/** Pollen it would cost to finish growing this flower right now. */
export function finishCost(f: Flower): number {
  return finishGrowthCost(growthNeeded(express(f.genome)) - f.growth)
}

/** Spend pollen to make a growing flower bloom immediately. */
export function finishGrowth(state: GameState, plotIndex: number): Outcome {
  const flower = state.plots[plotIndex]
  if (!flower || growthProgress(flower) >= 1) return fail('Only growing flowers can be finished.')
  const cost = finishCost(flower)
  if (state.pollen < cost) return fail(`Finishing this flower needs ${formatNumber(cost)} pollen.`)
  state.pollen -= cost
  const pheno = express(flower.genome)
  flower.growth = growthNeeded(pheno)
  const found = recordBloom(state, pheno)
  return { ok: true, message: `${phenotypeName(pheno)} bloomed early.`, discoveries: found ? [found] : [] }
}

export function discoveryMessage(d: Discovery): string {
  return `New discovery: ${phenotypeName(d.pheno)}! +${formatNumber(d.bonus)} coins`
}

export function plant(state: GameState, seedId: number, plotIndex: number): Outcome {
  const seedIdx = state.seeds.findIndex((s) => s.id === seedId)
  if (seedIdx < 0) return fail('That seed is gone.')
  if (!state.unlocked[plotIndex]) return fail('Clear that patch of the field first.')
  if (state.plots[plotIndex] !== null) return fail('That plot is occupied.')
  const [seed] = state.seeds.splice(seedIdx, 1)
  state.plots[plotIndex] = { id: seed.id, genome: seed.genome, growth: 0 }
  return done(`Planted ${seed.label}.`)
}

/**
 * Replant a flower on another cleared patch, keeping its growth. If a flower already stands
 * there, the two swap places.
 */
export function moveFlower(state: GameState, from: number, to: number): Outcome {
  const flower = state.plots[from]
  if (!flower) return fail('There is no flower to move there.')
  if (from === to) return fail('Pick a different patch.')
  if (!state.unlocked[to]) return fail('Clear that patch of the field first.')
  const other = state.plots[to]
  state.plots[to] = flower
  state.plots[from] = other
  const name = isMature(flower) ? flowerName(flower) : 'Sprout'
  return done(other ? `Swapped ${name} with ${isMature(other) ? flowerName(other) : 'a sprout'}.` : `Replanted ${name}.`)
}

/** Growth rate the flower at `from` would have after moving (or swapping) to `to`. */
export function rateIfMoved(state: GameState, from: number, to: number): number {
  const plots = [...state.plots]
  ;[plots[from], plots[to]] = [plots[to], plots[from]]
  return growthRate({ ...state, plots }, to).total
}

export function sellFlower(state: GameState, plotIndex: number): Outcome {
  const flower = state.plots[plotIndex]
  if (!isMature(flower)) return fail('Only fully grown flowers can be sold.')
  const value = flowerValue(express(flower.genome))
  state.coins += value
  state.plots[plotIndex] = null
  return done(`Sold ${flowerName(flower)} for ${formatNumber(value)} coins.`)
}

/** True when the seed bag can't take another seed. */
export function bagFull(state: GameState): boolean {
  return state.seeds.length >= SEED_BAG_SIZE
}

const BAG_FULL = `Your seed bag is full (${SEED_BAG_SIZE} seeds). Plant or sell a seed first.`

export function breedFlowers(state: GameState, a: number, b: number, rng: Rng = Math.random): Outcome {
  const fa = state.plots[a]
  const fb = state.plots[b]
  if (a === b || !isMature(fa) || !isMature(fb)) return fail('Pick two different fully grown flowers.')
  if (bagFull(state)) return fail(BAG_FULL)
  const cost = breedCost(express(fa.genome), express(fb.genome))
  if (state.pollen < cost) return fail(`Breeding these needs ${formatNumber(cost)} pollen.`)
  state.pollen -= cost
  const seed: Seed = {
    id: state.nextId++,
    genome: breedGenomes(fa.genome, fb.genome, MUTATION_RATE, rng),
    label: `${flowerName(fa)} × ${flowerName(fb)}`,
  }
  state.seeds.push(seed)
  state.totalBred++
  return done(`Got a new seed: ${seed.label}.`)
}

/** Buy a seed of a type already in the codex. Its genes are a standard version, not the original's. */
export function buyCodexSeed(state: GameState, key: string): Outcome {
  if (!state.codex.includes(key)) return fail('You have not discovered that flower yet.')
  if (bagFull(state)) return fail(BAG_FULL)
  const pheno = parsePhenotypeKey(key)
  const cost = codexSeedCost(pheno)
  if (state.coins < cost) return fail(`That seed costs ${formatNumber(cost)} coins.`)
  state.coins -= cost
  const label = `${phenotypeName(pheno)} seed`
  state.seeds.push({ id: state.nextId++, genome: canonicalGenome(pheno), label })
  return done(`Bought a ${label}.`)
}

export function unlockedCount(state: GameState): number {
  return state.unlocked.filter(Boolean).length
}

/** Cost to clear the next field cell (grows with how many are already cleared). */
export function nextPlotCost(state: GameState): number {
  return plotCost(unlockedCount(state))
}

/** Indices of the up to 4 cells directly above, below, left and right of a field cell. */
export function orthogonalNeighbors(index: number): number[] {
  const row = Math.floor(index / FIELD_SIDE)
  const col = index % FIELD_SIDE
  const out: number[] = []
  if (row > 0) out.push(index - FIELD_SIDE)
  if (row < FIELD_SIDE - 1) out.push(index + FIELD_SIDE)
  if (col > 0) out.push(index - 1)
  if (col < FIELD_SIDE - 1) out.push(index + 1)
  return out
}

/** An overgrown patch can be cleared once a cleared patch sits directly beside it (not diagonally). */
export function canClear(state: GameState, index: number): boolean {
  return !state.unlocked[index] && orthogonalNeighbors(index).some((n) => state.unlocked[n])
}

export function unlockPlot(state: GameState, index: number): Outcome {
  if (index < 0 || index >= FIELD_CELLS) return fail('That is outside the field.')
  if (state.unlocked[index]) return fail('That patch is already cleared.')
  if (!canClear(state, index)) return fail('You can only clear a patch right next to one you already have.')
  const cost = nextPlotCost(state)
  if (state.coins < cost) return fail(`Clearing a patch costs ${formatNumber(cost)} coins.`)
  state.coins -= cost
  state.unlocked[index] = true
  return done('Cleared a new patch of the field.')
}

/** Buy a seed of a shop color: a pure color pair with basic traits (five petals, small, plain). */
export function buyShopSeed(state: GameState, color: Color): Outcome {
  const item = SHOP_SEEDS.find((s) => s.color === color)
  if (!item) return fail('The shop does not sell that flower.')
  if (bagFull(state)) return fail(BAG_FULL)
  if (state.coins < item.cost) return fail(`That seed costs ${formatNumber(item.cost)} coins.`)
  state.coins -= item.cost
  const pheno = { color, petals: 'five', size: 'small', pattern: 'plain' } as const
  const label = `${color[0].toUpperCase() + color.slice(1)} seed`
  state.seeds.push({ id: state.nextId++, genome: canonicalGenome(pheno), label })
  return done(item.cost ? `Bought a ${label}.` : `Took a free ${label}.`)
}

/** What a seed sells for: nothing if the shop gives the same seed away for free, otherwise SEED_SELL_VALUE. */
export function seedValue(seed: Seed): number {
  const free = SHOP_SEEDS.some(
    (item) => item.cost === 0 && sameGenome(seed.genome, canonicalGenome({ color: item.color, petals: 'five', size: 'small', pattern: 'plain' })),
  )
  return free ? 0 : SEED_SELL_VALUE
}

function sameGenome(a: Genome, b: Genome): boolean {
  const same = (x: readonly string[], y: readonly string[]) => [...x].sort().join() === [...y].sort().join()
  return same(a.color, b.color) && same(a.petals, b.petals) && same(a.size, b.size) && same(a.pattern, b.pattern)
}

/** Sell a seed, or throw it away if it is worth nothing (a copy of a free shop seed). */
export function sellSeed(state: GameState, seedId: number): Outcome {
  const idx = state.seeds.findIndex((s) => s.id === seedId)
  if (idx < 0) return fail('That seed is gone.')
  const value = seedValue(state.seeds[idx])
  state.seeds.splice(idx, 1)
  state.coins += value
  return done(value ? `Sold a seed for ${value} coin.` : 'Threw away a seed. The shop gives these away, so it is worth nothing.')
}

/** A version 2 save: plots were a plain list that grew one at a time. */
export interface SaveV2 extends Omit<GameState, 'version' | 'unlocked'> {
  version: 2
}

/** A version 3 save: size alleles were L / s (LL large, Ls medium, ss small). */
export interface SaveV3 extends Omit<GameState, 'version'> {
  version: 3
}

/** A version 4 save: petal alleles were F > e > d and pattern alleles P > x > z. */
export interface SaveV4 extends Omit<GameState, 'version'> {
  version: 4
}

/**
 * Old letter alleles become pure pairs of the trait they showed, so nothing changes look
 * (hidden carriers are lost). Genes already in the new format are left alone.
 */
function convertGenome(g: Genome, version: number): Genome {
  const out = copyGenome(g)
  const isNew = (gene: LadderGene) => g[gene].every((a) => TRAIT_LADDERS[gene].steps.includes(a))
  if (version <= 3 && !isNew('size')) {
    const large = g.size.filter((a) => a === 'L').length
    const size = (['small', 'medium', 'large'] as const)[large]
    out.size = [size, size]
  }
  if (version <= 4 && !isNew('petals')) {
    const petals = g.petals.includes('F') ? 'five' : g.petals.includes('e') ? 'eight' : 'double'
    out.petals = [petals, petals]
  }
  if (version <= 4 && !isNew('pattern')) {
    const pattern = g.pattern.includes('P') ? 'plain' : g.pattern.includes('x') ? 'spotted' : 'striped'
    out.pattern = [pattern, pattern]
  }
  return out
}

/** A version 5 save: the field was 3x3. */
export interface SaveV5 extends Omit<GameState, 'version'> {
  version: 5
}

/** The old 3x3 field (versions 3 to 5), and the order version 2 plots were placed on it. */
const OLD_SIDE = 3
const OLD_PLACEMENT = [3, 4, 5, 1, 7, 0, 2, 6, 8]

/** Where a cell of the old 3x3 field lands on the current field: centred. */
function fromOldField(i: number): number {
  const offset = (FIELD_SIDE - OLD_SIDE) / 2
  return (Math.floor(i / OLD_SIDE) + offset) * FIELD_SIDE + (i % OLD_SIDE) + offset
}

/**
 * Bring an older save up to the current version (6):
 * - version 2: plots were a list; they go onto the old 3x3 layout, middle row first, one cleared
 *   cell per old plot; flowers that don't fit (more than 9 plots) become seeds. Growth carries over
 *   unchanged (old seconds and growth points are the same scale).
 * - versions 3 and 4: letter alleles for size, petals and pattern become trait names
 *   (see convertGenome).
 * - versions 2 to 5: the 3x3 field moves to the centre of the 5x5 field, keeping every flower
 *   and cleared patch.
 */
export function migrateSave(old: SaveV2 | SaveV3 | SaveV4 | SaveV5): GameState {
  const seeds = old.seeds.map((s) => ({ ...s, genome: convertGenome(s.genome, old.version) }))
  const oldPlots = old.plots.map((f) => f && { ...f, genome: convertGenome(f.genome, old.version) })
  let nextId = old.nextId
  let small: (Flower | null)[]
  let smallUnlocked: boolean[]
  if (old.version === 2) {
    small = Array.from({ length: OLD_SIDE * OLD_SIDE }, () => null)
    smallUnlocked = small.map(() => false)
    const cells = Math.min(small.length, Math.max(STARTING_CELLS.length, oldPlots.length))
    for (let i = 0; i < cells; i++) smallUnlocked[OLD_PLACEMENT[i]] = true
    oldPlots.forEach((flower, i) => {
      if (i < cells) small[OLD_PLACEMENT[i]] = flower
      else if (flower) seeds.push({ id: nextId++, genome: flower.genome, label: `${flowerName(flower)} seed` })
    })
  } else {
    small = oldPlots
    smallUnlocked = old.unlocked
  }
  const plots: (Flower | null)[] = Array.from({ length: FIELD_CELLS }, () => null)
  const unlocked = Array.from({ length: FIELD_CELLS }, () => false)
  small.forEach((flower, i) => (plots[fromOldField(i)] = flower))
  smallUnlocked.forEach((u, i) => (unlocked[fromOldField(i)] = u))
  return { ...old, version: 6, seeds, plots, unlocked, nextId }
}
