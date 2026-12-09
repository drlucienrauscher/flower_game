// Game rules as plain functions over a plain state object.
// The Svelte store wraps this; tests can use it directly.
import {
  breed as breedGenomes, canonicalGenome, copyGenome, express, phenotypeKey, phenotypeName,
  TRAIT_LADDERS, type Color, type Genome, type LadderGene, type Phenotype, type Rng,
} from './genetics'
import {
  BASE_GROWTH_RATE, BOOST_SECONDS, CAN_REFILL_SECONDS, breedCost, FIELD_CELLS, FIELD_SIDE, MUTATION_RATE, SEED_SELL_VALUE, formatDuration,
  SEED_BAG_SIZE, STARTING_COINS, STORAGE_SIZE, UNKNOWN_SEED_COLORS, discoveryBonus, flowerValue, formatNumber, growthNeeded, WATERING_CANS, type CanId,
  type WateringCan, plotCost, pollenPerSecond,
} from './economy'
import { shapeMultipliers } from './shapes'
import {
  boostPowerMult, boostSecondsBonus, mutationBonus, mutationColors, nextRankCost, pointsSpent, pollenMult, prerequisiteMet,
  refillMult, saleMult, skill, type SkillId, type SkillRanks,
} from './skills'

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
  /** From a watering: the flower grows `power` times faster for `left` more seconds. */
  boost?: { power: number; left: number }
}

export interface GameState {
  version: 9
  coins: number
  pollen: number
  seeds: Seed[]
  /** The field, row by row (FIELD_SIDE x FIELD_SIDE). */
  plots: (Flower | null)[]
  /** Grown flowers kept off the field (at most STORAGE_SIZE). They neither grow nor make pollen. */
  storage: Flower[]
  /** Which field cells have been cleared for planting. */
  unlocked: boolean[]
  /** Phenotype keys that have bloomed at least once. */
  codex: string[]
  nextId: number
  totalBred: number
  /** Watering cans owned, with seconds left until each is refilled (0 = ready). */
  cans: Partial<Record<CanId, number>>
  /** Skill ranks learned in the skill tree. */
  skills: SkillRanks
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
    version: 9,
    coins: STARTING_COINS,
    pollen: 0,
    seeds: [starter('red', 'Rosy seed', 1), starter('yellow', 'Sunny seed', 2), starter('blue', 'Azure seed', 3)],
    plots: Array.from({ length: FIELD_CELLS }, () => null),
    storage: [],
    unlocked: Array.from({ length: FIELD_CELLS }, (_, i) => STARTING_CELLS.includes(i)),
    codex: [],
    nextId: 4,
    totalBred: 0,
    cans: {},
    skills: {},
    savedAt: Date.now(),
  }
}

/** Skill points: one per codex entry, minus what has been spent. */
export function skillPoints(state: GameState): number {
  return state.codex.length - pointsSpent(state.skills)
}

/** Learn the next rank of a skill. */
export function learnSkill(state: GameState, id: SkillId): Outcome {
  const s = skill(id)
  const cost = nextRankCost(state.skills, id)
  if (cost === null) return fail(`${s.name} is already at its highest rank.`)
  if (!prerequisiteMet(state.skills, id)) return fail(`Learn ${skill(s.requires!.id).name} first.`)
  if (skillPoints(state) < cost) return fail(`${s.name} needs ${cost} skill point${cost === 1 ? '' : 's'}. Discover new flowers to earn more.`)
  state.skills[id] = (state.skills[id] ?? 0) + 1
  return done(`Learned ${s.name}${s.maxRank > 1 ? ` (rank ${state.skills[id]})` : ''}.`)
}

/** How many times faster this can makes a flower grow, with skills. */
export const canPower = (state: GameState, can: WateringCan) => can.power * boostPowerMult(state.skills)
/** Seconds one watering lasts, with skills (the same for every can). */
export const boostSeconds = (state: GameState) => BOOST_SECONDS + boostSecondsBonus(state.skills)
/** Seconds a can takes to refill, with skills (the same for every can). */
export const canRefill = (state: GameState) => CAN_REFILL_SECONDS * refillMult(state.skills)
/** Coins a grown flower sells for, with skills. */
export const saleValue = (state: GameState, p: Phenotype) => Math.round(flowerValue(p) * saleMult(state.skills))

export function flowerName(f: Flower | Genome): string {
  return phenotypeName(express('genome' in f ? f.genome : f))
}

export function growthProgress(f: Flower): number {
  return Math.min(1, f.growth / growthNeeded(express(f.genome)))
}

export function isMature(f: Flower | null): f is Flower {
  return f !== null && growthProgress(f) >= 1
}

/** Seconds until a flower blooms, counting the rest of its watering boost; 0 once grown. */
export function timeToBloom(f: Flower): number {
  const need = (growthNeeded(express(f.genome)) - f.growth) / BASE_GROWTH_RATE
  if (need <= 0) return 0
  const b = f.boost
  if (!b || b.left <= 0) return need
  return need <= b.power * b.left ? need / b.power : b.left + (need - b.power * b.left)
}

/** Grow a flower for dt seconds (it must not reach maturity), using up its boost. */
function grow(f: Flower, dt: number) {
  const b = f.boost
  const boosted = b ? Math.min(dt, b.left) : 0
  f.growth += BASE_GROWTH_RATE * ((b ? b.power : 1) * boosted + (dt - boosted))
  if (b) {
    b.left -= boosted
    if (b.left <= 0) delete f.boost
  }
}

/**
 * Pollen multiplier of each patch from color shapes. `grown` says which patches count as producing;
 * by default, the ones with a fully grown flower.
 */
export function pollenMultipliers(state: GameState, grown: boolean[] = state.plots.map(isMature)): number[] {
  const colors = state.plots.map((f, i) => (f && grown[i] ? express(f.genome).color : null))
  return shapeMultipliers(colors, FIELD_SIDE)
}

/** Pollen per second of every patch right now, shape bonuses included (0 for growing or empty patches). */
export function plotPollenRates(state: GameState): number[] {
  const mult = pollenMultipliers(state)
  return state.plots.map((f, i) => (isMature(f) ? pollenPerSecond(express(f.genome)) * pollenMult(state.skills) * mult[i] : 0))
}

export function totalPollenRate(state: GameState): number {
  return plotPollenRates(state).reduce((a, b) => a + b, 0)
}

/**
 * Advance time by dt seconds. Exact for any dt (one frame or months offline):
 * growth is capped at maturity and only the remaining time produces pollen.
 * `maxProducing` caps how many of those seconds each flower earns pollen for (used for offline
 * catch-up), while growth always uses the full dt, so long-growing flowers progress in real time.
 * Shape bonuses can switch on partway through when a flower blooms, so the time is split at
 * every bloom and each stretch pays at the multipliers in force then.
 * Returns the flower types discovered during this step.
 */
export function tick(state: GameState, dt: number, maxProducing = Infinity): Discovery[] {
  const discoveries: Discovery[] = []
  // Watering cans refill in real time, offline included.
  for (const id of Object.keys(state.cans) as CanId[]) state.cans[id] = Math.max(0, state.cans[id]! - dt)
  // Grow everything; note when (seconds into dt) each flower is grown. Infinity = still growing.
  const grownAt = state.plots.map((flower) => {
    if (!flower) return Infinity
    const pheno = express(flower.genome)
    const total = growthNeeded(pheno)
    if (flower.growth >= total) return 0
    const timeLeft = timeToBloom(flower)
    if (dt < timeLeft) {
      grow(flower, dt)
      return Infinity
    }
    flower.growth = total
    delete flower.boost
    const found = recordBloom(state, pheno)
    if (found) discoveries.push(found)
    return timeLeft
  })
  const base = state.plots.map((f) => (f ? pollenPerSecond(express(f.genome)) * pollenMult(state.skills) : 0))
  const budget = state.plots.map(() => maxProducing)
  const cuts = [...new Set([0, ...grownAt.filter((t) => t > 0 && t < dt), dt])].sort((a, b) => a - b)
  for (let k = 0; k + 1 < cuts.length; k++) {
    const [from, to] = [cuts[k], cuts[k + 1]]
    const grown = grownAt.map((t) => t <= from)
    const mult = pollenMultipliers(state, grown)
    grown.forEach((g, i) => {
      if (!g) return
      const seconds = Math.min(to - from, budget[i])
      budget[i] -= seconds
      state.pollen += base[i] * mult[i] * seconds
    })
  }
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

/** Buy a watering can. Each tier is bought once and comes filled. */
export function buyCan(state: GameState, id: CanId): Outcome {
  const can = WATERING_CANS.find((c) => c.id === id)
  if (!can) return fail('The shop does not sell that.')
  if (id in state.cans) return fail(`You already own the ${can.name}.`)
  if (state.coins < can.cost) return fail(`The ${can.name} costs ${formatNumber(can.cost)} coins.`)
  state.coins -= can.cost
  state.cans[id] = 0
  return done(`Bought the ${can.name}.`)
}

/**
 * Water a growing flower: it grows the can's power times faster for boostSeconds, then the can
 * needs time to refill. Watering again restarts the boost at the new can's power, but never
 * swaps a stronger boost that is still running for a weaker one.
 */
export function water(state: GameState, plotIndex: number, id: CanId): Outcome {
  const can = WATERING_CANS.find((c) => c.id === id)
  if (!can || !(id in state.cans)) return fail('You do not own that watering can.')
  if (state.cans[id]! > 0) return fail(`The ${can.name} is still refilling.`)
  const flower = state.plots[plotIndex]
  if (!flower || growthProgress(flower) >= 1) return fail('Only growing flowers need water.')
  const power = canPower(state, can)
  if (flower.boost && flower.boost.left > 0 && flower.boost.power > power) {
    return fail(`A stronger watering (×${formatNumber(flower.boost.power)}) is still working on this flower.`)
  }
  flower.boost = { power, left: boostSeconds(state) }
  state.cans[id] = canRefill(state)
  return done(`Watered with the ${can.name}: growing ×${formatNumber(power)} for ${formatDuration(boostSeconds(state))}.`)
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

export function sellFlower(state: GameState, plotIndex: number): Outcome {
  const flower = state.plots[plotIndex]
  if (!isMature(flower)) return fail('Only fully grown flowers can be sold.')
  const value = saleValue(state, express(flower.genome))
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
    genome: breedGenomes(fa.genome, fb.genome, MUTATION_RATE + mutationBonus(state.skills), rng, mutationColors(state.skills)),
    label: `${flowerName(fa)} × ${flowerName(fb)}`,
  }
  state.seeds.push(seed)
  state.totalBred++
  return done(`Got a new seed: ${seed.label}.`)
}

/** True when the storage can't take another flower. */
export function storageFull(state: GameState): boolean {
  return state.storage.length >= STORAGE_SIZE
}

/**
 * Lift a grown flower off the field into storage. It keeps its genes (hidden ones included) but
 * makes no pollen until it is planted again.
 */
export function storeFlower(state: GameState, plotIndex: number): Outcome {
  const flower = state.plots[plotIndex]
  if (!isMature(flower)) return fail('Only fully grown flowers can be stored.')
  if (storageFull(state)) return fail(`Your storage is full (${STORAGE_SIZE} flowers). Plant or sell one first.`)
  state.storage.push(flower)
  state.plots[plotIndex] = null
  return done(`Stored ${flowerName(flower)}.`)
}

/** Plant a stored flower back on an empty cleared patch, fully grown. */
export function unstoreFlower(state: GameState, flowerId: number, plotIndex: number): Outcome {
  const idx = state.storage.findIndex((f) => f.id === flowerId)
  if (idx < 0) return fail('That flower is no longer in storage.')
  if (!state.unlocked[plotIndex]) return fail('Clear that patch of the field first.')
  if (state.plots[plotIndex] !== null) return fail('That plot is occupied.')
  const [flower] = state.storage.splice(idx, 1)
  state.plots[plotIndex] = flower
  return done(`Planted ${flowerName(flower)} from storage.`)
}

/** Sell a stored flower for the same price as on the field. */
export function sellStoredFlower(state: GameState, flowerId: number): Outcome {
  const idx = state.storage.findIndex((f) => f.id === flowerId)
  if (idx < 0) return fail('That flower is no longer in storage.')
  const [flower] = state.storage.splice(idx, 1)
  const value = saleValue(state, express(flower.genome))
  state.coins += value
  return done(`Sold ${flowerName(flower)} for ${formatNumber(value)} coins.`)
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

/** Take a free unknown seed: a pure red, yellow or blue with basic traits; which one shows when it blooms. */
export function takeUnknownSeed(state: GameState, rng: Rng = Math.random): Outcome {
  if (bagFull(state)) return fail(BAG_FULL)
  const color = UNKNOWN_SEED_COLORS[Math.floor(rng() * UNKNOWN_SEED_COLORS.length)]
  const genome = canonicalGenome({ color, petals: 'five', size: 'small', pattern: 'plain' })
  state.seeds.push({ id: state.nextId++, genome, label: 'Unknown seed' })
  return done('Took an unknown seed.')
}

/** What a seed sells for: nothing if it could have come free as an unknown seed, otherwise SEED_SELL_VALUE. */
export function seedValue(seed: Seed): number {
  const free = UNKNOWN_SEED_COLORS.some((color) =>
    sameGenome(seed.genome, canonicalGenome({ color, petals: 'five', size: 'small', pattern: 'plain' })),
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
export interface SaveV2 extends Omit<SaveV6, 'version' | 'unlocked'> {
  version: 2
}

/** A version 3 save: size alleles were L / s (LL large, Ls medium, ss small). */
export interface SaveV3 extends Omit<SaveV6, 'version'> {
  version: 3
}

/** A version 4 save: petal alleles were F > e > d and pattern alleles P > x > z. */
export interface SaveV4 extends Omit<SaveV6, 'version'> {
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

/** A version 8 save: no storage yet (and seeds could still be bought from the codex). */
export interface SaveV8 extends Omit<GameState, 'version' | 'storage'> {
  version: 8
}

/** A version 7 save: no skill tree yet. */
export interface SaveV7 extends Omit<SaveV8, 'version' | 'skills'> {
  version: 7
}

/** A version 6 save: no watering cans yet. */
export interface SaveV6 extends Omit<SaveV7, 'version' | 'cans'> {
  version: 6
}

/** A version 5 save: the field was 3x3. */
export interface SaveV5 extends Omit<SaveV6, 'version'> {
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
 * Bring an older save up to the current version (9):
 * - version 2: plots were a list; they go onto the old 3x3 layout, middle row first, one cleared
 *   cell per old plot; flowers that don't fit (more than 9 plots) become seeds. Growth carries over
 *   unchanged (old seconds and growth points are the same scale).
 * - versions 3 and 4: letter alleles for size, petals and pattern become trait names
 *   (see convertGenome).
 * - versions 2 to 5: the 3x3 field moves to the centre of the 5x5 field, keeping every flower
 *   and cleared patch.
 * - versions 2 to 6: no watering cans are owned yet.
 * - versions 2 to 7: no skills are learned yet (skill points come from the codex, so they are
 *   there already).
 * - versions 2 to 8: the storage starts empty.
 */
export function migrateSave(old: SaveV2 | SaveV3 | SaveV4 | SaveV5 | SaveV6 | SaveV7 | SaveV8): GameState {
  if (old.version === 8) return { ...old, version: 9, storage: [] }
  if (old.version === 7) return { ...old, version: 9, skills: {}, storage: [] }
  if (old.version === 6) return { ...old, version: 9, cans: {}, skills: {}, storage: [] }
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
  return { ...old, version: 9, seeds, plots, unlocked, nextId, cans: {}, skills: {}, storage: [] }
}
