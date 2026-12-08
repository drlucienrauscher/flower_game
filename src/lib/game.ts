// Game rules as plain functions over a plain state object.
// The Svelte store wraps this; tests can use it directly.
import {
  breed as breedGenomes, canonicalGenome, copyGenome, express, parsePhenotypeKey, phenotypeKey, phenotypeName,
  randomWildGenome, type Genome, type Phenotype, type Rng,
} from './genetics'
import {
  BREED_POLLEN_COST, CUTTING_POLLEN_COST, MUTATION_RATE, SEED_SELL_VALUE, STARTING_COINS, STARTING_PLOTS, WILD_SEED_COST,
  codexSeedCost, discoveryBonus, flowerValue, formatNumber, growSeconds, plotCost, pollenPerSecond,
} from './economy'

export interface Seed {
  id: number
  genome: Genome
  label: string
}

export interface Flower {
  id: number
  genome: Genome
  /** Seconds of growth so far; mature once it reaches growSeconds. */
  growth: number
}

export interface GameState {
  version: 2
  coins: number
  pollen: number
  seeds: Seed[]
  plots: (Flower | null)[]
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
}

const fail = (message: string): Outcome => ({ ok: false, message })
const done = (message: string): Outcome => ({ ok: true, message })

export function newGame(): GameState {
  // Starter seeds are pure primaries (so a first cross can already fuse a secondary color)
  // and hidden carriers of star petals, size and spots, so early crosses reveal surprises.
  const starter = (color: string, label: string, id: number): Seed => ({
    id,
    label,
    genome: { color: [color, color], petals: ['F', 'e'], size: ['L', 's'], pattern: ['P', 'x'] },
  })
  return {
    version: 2,
    coins: STARTING_COINS,
    pollen: 0,
    seeds: [starter('red', 'Rosy seed', 1), starter('yellow', 'Sunny seed', 2), starter('blue', 'Azure seed', 3)],
    plots: Array.from({ length: STARTING_PLOTS }, () => null),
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
  return Math.min(1, f.growth / growSeconds(express(f.genome)))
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
  for (const flower of state.plots) {
    if (!flower) continue
    const pheno = express(flower.genome)
    const total = growSeconds(pheno)
    let producing = dt
    if (flower.growth < total) {
      const remaining = total - flower.growth
      if (dt < remaining) {
        flower.growth += dt
        continue
      }
      flower.growth = total
      producing = dt - remaining
      const key = phenotypeKey(pheno)
      if (!state.codex.includes(key)) {
        const bonus = discoveryBonus(pheno)
        state.codex.push(key)
        state.coins += bonus
        discoveries.push({ pheno, bonus })
      }
    }
    state.pollen += pollenPerSecond(pheno) * Math.min(producing, maxProducing)
  }
  return discoveries
}

export function discoveryMessage(d: Discovery): string {
  return `New discovery: ${phenotypeName(d.pheno)}! +${formatNumber(d.bonus)} coins`
}

export function plant(state: GameState, seedId: number, plotIndex: number): Outcome {
  const seedIdx = state.seeds.findIndex((s) => s.id === seedId)
  if (seedIdx < 0) return fail('That seed is gone.')
  if (state.plots[plotIndex] !== null) return fail('That plot is occupied.')
  const [seed] = state.seeds.splice(seedIdx, 1)
  state.plots[plotIndex] = { id: seed.id, genome: seed.genome, growth: 0 }
  return done(`Planted ${seed.label}.`)
}

export function sellFlower(state: GameState, plotIndex: number): Outcome {
  const flower = state.plots[plotIndex]
  if (!isMature(flower)) return fail('Only fully grown flowers can be sold.')
  const value = flowerValue(express(flower.genome))
  state.coins += value
  state.plots[plotIndex] = null
  return done(`Sold ${flowerName(flower)} for ${formatNumber(value)} coins.`)
}

export function breedFlowers(state: GameState, a: number, b: number, rng: Rng = Math.random): Outcome {
  const fa = state.plots[a]
  const fb = state.plots[b]
  if (a === b || !isMature(fa) || !isMature(fb)) return fail('Pick two different fully grown flowers.')
  if (state.pollen < BREED_POLLEN_COST) return fail(`Breeding needs ${BREED_POLLEN_COST} pollen.`)
  state.pollen -= BREED_POLLEN_COST
  const seed: Seed = {
    id: state.nextId++,
    genome: breedGenomes(fa.genome, fb.genome, MUTATION_RATE, rng),
    label: `${flowerName(fa)} × ${flowerName(fb)}`,
  }
  state.seeds.push(seed)
  state.totalBred++
  return done(`Got a new seed: ${seed.label}.`)
}

/** Clone a grown flower into a seed with exactly the same genes. */
export function takeCutting(state: GameState, plotIndex: number): Outcome {
  const flower = state.plots[plotIndex]
  if (!isMature(flower)) return fail('Only fully grown flowers can give cuttings.')
  if (state.pollen < CUTTING_POLLEN_COST) return fail(`A cutting needs ${CUTTING_POLLEN_COST} pollen.`)
  state.pollen -= CUTTING_POLLEN_COST
  const label = `${flowerName(flower)} cutting`
  state.seeds.push({ id: state.nextId++, genome: copyGenome(flower.genome), label })
  return done(`Took a ${label}.`)
}

/** Buy a seed of a type already in the codex. Its genes are a standard version, not the original's. */
export function buyCodexSeed(state: GameState, key: string): Outcome {
  if (!state.codex.includes(key)) return fail('You have not discovered that flower yet.')
  const pheno = parsePhenotypeKey(key)
  const cost = codexSeedCost(pheno)
  if (state.coins < cost) return fail(`That seed costs ${formatNumber(cost)} coins.`)
  state.coins -= cost
  const label = `${phenotypeName(pheno)} seed`
  state.seeds.push({ id: state.nextId++, genome: canonicalGenome(pheno), label })
  return done(`Bought a ${label}.`)
}

export function buyPlot(state: GameState): Outcome {
  const cost = plotCost(state.plots.length)
  if (state.coins < cost) return fail(`A new plot costs ${formatNumber(cost)} coins.`)
  state.coins -= cost
  state.plots.push(null)
  return done('Bought a new garden plot.')
}

export function buyWildSeed(state: GameState, rng: Rng = Math.random): Outcome {
  if (state.coins < WILD_SEED_COST) return fail(`A wild seed costs ${WILD_SEED_COST} coins.`)
  state.coins -= WILD_SEED_COST
  state.seeds.push({ id: state.nextId++, genome: randomWildGenome(rng), label: 'Wild seed' })
  return done('Bought a wild seed.')
}

export function sellSeed(state: GameState, seedId: number): Outcome {
  const idx = state.seeds.findIndex((s) => s.id === seedId)
  if (idx < 0) return fail('That seed is gone.')
  state.seeds.splice(idx, 1)
  state.coins += SEED_SELL_VALUE
  return done(`Sold a seed for ${SEED_SELL_VALUE} coin.`)
}
