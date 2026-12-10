// Game rules as plain functions over a plain state object.
// The Svelte store wraps this; tests can use it directly.
import {
  WILD_SPECIES, bloomAs, breed as breedSpecies, family, familyOf, species, type Rng, type SpeciesId,
  type Surroundings,
} from './species'
import {
  BASE_GROWTH_RATE, CAN_REFILL_SECONDS, FIELD_CELLS, FIELD_SIDE,
  FEEDER_PRICE, HIVE_PRICES, NECTAR_SECONDS, SEED_BAG_SIZE, SEED_SELL_VALUE, SHOP_SEEDS, STARTING_COINS, STORAGE_SIZE, THORN_SLOWDOWN, WATERING_CANS,
  codexSeedPrice, discoveryBonus, flowerValue, formatDuration, formatNumber, growthNeeded, plotCost, honeyPerSecond,
  type CanId, type WateringCan,
} from './economy'
import { shapeMultipliers } from './shapes'
import { BIRD_ARRIVAL_SECONDS, FEEDER_SIZE, bird, birdFor, type BirdId } from './birds'
import {
  birdArrivalSeconds, feederPrerequisiteMet, feederRank, feederSkill, nextFeederRankCost, nextFlowerChance,
  type FeederSkillId, type FeederSkillRanks,
} from './feeder'
import {
  REMOVED_HIVE_SKILLS, beeCount, hiveCapacity, hiveName, hivePrerequisiteMet, hiveRank, hiveSkill, legSeconds, nextHiveRankCost,
  pathLength, ripenSeconds, type HiveSkillId, type HiveSkillRanks,
} from './hives'
import {
  boostPowerMult, nextRankCost, pointsSpent, honeyMult, prerequisiteMet, refillMult,
  saleMult, skill, type SkillId, type SkillRanks,
} from './skills'

export interface Seed {
  id: number
  /** What the seed grows into, unless it sports when it blooms. Hidden from the player until then. */
  species: SpeciesId
  label: string
  /** The two species it was bred from (the seed head's flower, then the pollen's); missing for a pure seed. */
  parents?: [SpeciesId, SpeciesId]
}

export interface Flower {
  id: number
  species: SpeciesId
  /** Growth points so far; mature once it reaches growthNeeded. */
  growth: number
  /** From a watering: the flower grows `power` times faster until it blooms. */
  boost?: { power: number }
  /** Watered at least once while growing (some sports need it). */
  watered?: boolean
  /** Growing back after giving a seed: it blooms as the same species again, without sporting. */
  regrowing?: boolean
  /** The two species its seed was bred from; missing for a pure seed (some sports need them). */
  parents?: [SpeciesId, SpeciesId]
  /**
   * Set once a bee has pollinated it: the flower has gone to seed. It makes no honey and gives
   * the bee no pollen; once ripe (left = 0) it is harvested into this seed, and the flower grows back.
   */
  pod?: {
    species: SpeciesId
    label: string
    left: number
    /** This flower's species, then the pollen's. */
    parents?: [SpeciesId, SpeciesId]
  }
}

/** Which way a hive faces: its first path runs that way from it. */
export type Facing = 'right' | 'down' | 'left' | 'up'

/** A bee of a hive. */
export interface Bee {
  /** Which of its hive's paths (see hivePaths) it is flying. */
  path: number
  /** Which stop of that path's route (see beeRoute) it is flying to. */
  stop: number
  /** Seconds until it gets there. */
  left: number
  /** The species whose pollen it carries (from the last flower it touched), if any. */
  carry: SpeciesId | null
  /** The patch that pollen came from (a flower is never pollinated with its own pollen). */
  carryFrom?: number
  /** The pollen came from a flower in a bed (its family's shape): only rich pollen can make a hybrid. */
  rich?: boolean
  /** Nectar gathered on this trip; it becomes honey only if the bee gets home carrying pollen. */
  nectar?: number
}

/** The bird feeder: bought in the shop and placed on a field patch, like a hive. */
export interface Feeder {
  /** Patch it stands on (nothing can be planted there). Birds drop their seed beside it. */
  at: number
  /** Seeds in it, from the bag (at most FEEDER_SIZE). */
  seeds: Seed[]
  /** Seconds until a bird comes, counting down while the feeder is full. */
  wait: number
  /**
   * The latest visit (n counts visits, so the UI can tell a new one; next when the bird brought the
   * next flower rather than a common seed of what it ate).
   */
  lastVisit?: { n: number; bird: BirdId; species: SpeciesId; where: 'soil' | 'bag' | 'lost'; next?: boolean }
  /** The feeder's own skill ranks, bought with coins (feeder.ts). */
  skills: FeederSkillRanks
}

/** A hive on the field, with its own honey, skill tree and bees. */
export interface Hive {
  /** Field patch it stands on (nothing can be planted there). */
  at: number
  facing: Facing
  /** Honey its bees have brought home, spent on its own skills. */
  honey: number
  skills: HiveSkillRanks
  bees: Bee[]
}

export interface GameState {
  version: 18
  coins: number
  seeds: Seed[]
  /** The field, row by row (FIELD_SIDE x FIELD_SIDE). */
  plots: (Flower | null)[]
  /** Grown flowers kept off the field (at most STORAGE_SIZE). They neither grow nor make honey. */
  storage: Flower[]
  /** Which field cells have been cleared for planting. */
  unlocked: boolean[]
  /** Species that have bloomed at least once. */
  codex: SpeciesId[]
  nextId: number
  totalBred: number
  /** The one watering can owned, if any, with seconds left until it is refilled (0 = ready). */
  can: { id: CanId; left: number } | null
  /** Skill ranks learned in the skill tree. */
  skills: SkillRanks
  /** The hives on the field, in the order they were bought. */
  hives: Hive[]
  /** The bird feeder, once bought. */
  feeder: Feeder | null
  /** Birds that have visited the feeder at least once. */
  birdsSeen: BirdId[]
  savedAt: number
}

/** A species blooming for the first time. */
export interface Discovery {
  species: SpeciesId
  bonus: number
}

/** Result of an action: a message for the player, and whether it succeeded. */
export interface Outcome {
  ok: boolean
  message: string
  /** Species the action made bloom for the first time. */
  discoveries?: Discovery[]
}

const fail = (message: string): Outcome => ({ ok: false, message })
const done = (message: string): Outcome => ({ ok: true, message })

/** The middle row starts cleared; the first hive stands second from the left, facing right. */
export const STARTING_CELLS = [10, 11, 12, 13, 14]
export const STARTING_HIVE = 11
export function newFeeder(at: number): Feeder {
  return { at, seeds: [], wait: BIRD_ARRIVAL_SECONDS, skills: {} }
}

export function newGame(): GameState {
  const starter = (id: number, s: SpeciesId): Seed => ({ id, species: s, label: `${species(s).name} seed` })
  return {
    version: 18,
    coins: STARTING_COINS,
    // Every garden starts with a single daisy; the other families are bought in the shop.
    seeds: [starter(1, 'common-daisy')],
    plots: Array.from({ length: FIELD_CELLS }, () => null),
    storage: [],
    unlocked: Array.from({ length: FIELD_CELLS }, (_, i) => STARTING_CELLS.includes(i)),
    codex: [],
    nextId: 2,
    totalBred: 0,
    can: null,
    skills: {},
    hives: [newHive(STARTING_HIVE, 'right')],
    feeder: null,
    birdsSeen: [],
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
/** Seconds a can takes to refill, with skills (the same for every can). */
export const canRefill = (state: GameState) => CAN_REFILL_SECONDS * refillMult(state.skills)
/** The can the player owns, if any. */
export const ownedCan = (state: GameState): WateringCan | null => WATERING_CANS.find((c) => c.id === state.can?.id) ?? null
/** The can the shop sells next: the first one stronger than the one owned (null once the best is owned). */
export function nextCan(state: GameState): WateringCan | null {
  return WATERING_CANS[WATERING_CANS.findIndex((c) => c.id === state.can?.id) + 1] ?? null
}

export function newHive(at: number, facing: Facing): Hive {
  const hive: Hive = { at, facing, honey: 0, skills: {}, bees: [] }
  resetBees(hive)
  return hive
}

/** The hive standing on a patch, if any. */
export const hiveOn = (state: GameState, index: number): Hive | undefined => state.hives.find((h) => h.at === index)
export const isHive = (state: GameState, index: number) => state.hives.some((h) => h.at === index)
export const isFeeder = (state: GameState, index: number) => state.feeder?.at === index
/** A hive or the feeder stands on this patch, so nothing can be planted there. */
export const isTaken = (state: GameState, index: number) => isHive(state, index) || isFeeder(state, index)
/** The first empty cleared patch with nothing standing on it, or -1. */
export const firstFreePatch = (state: GameState) => state.plots.findIndex((f, i) => f === null && state.unlocked[i] && !isTaken(state, i))
/** Most honey a hive holds. */
export const honeyCapacity = (hive: Hive) => hiveCapacity(hive.skills)
export const hiveFull = (hive: Hive) => hive.honey >= honeyCapacity(hive)
export const totalHoney = (state: GameState) => state.hives.reduce((sum, h) => sum + h.honey, 0)
export const totalCapacity = (state: GameState) => state.hives.reduce((sum, h) => sum + honeyCapacity(h), 0)

/** Coins a grown flower sells for, with skills. */
export function saleValue(state: GameState, id: SpeciesId): number {
  return Math.round(flowerValue(id) * saleMult(state.skills))
}

export const speciesName = (id: SpeciesId) => species(id).name

export function flowerName(f: Flower): string {
  return speciesName(f.species)
}

export function growthProgress(f: Flower): number {
  return Math.min(1, f.growth / growthNeeded(f.species))
}

export function isMature(f: Flower | null): f is Flower {
  return f !== null && growthProgress(f) >= 1
}

/** A grown flower that hasn't gone to seed: it makes honey and counts for shapes. */
export function inBloom(f: Flower | null): f is Flower {
  return isMature(f) && !f.pod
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

/** True when a grown rose stands beside a non-rose on this patch, slowing it down. */
export function underThorns(state: GameState, index: number): boolean {
  const f = state.plots[index]
  if (!f || familyOf(f.species) === 'rose') return false
  return orthogonalNeighbors(index).some((n) => {
    const g = state.plots[n]
    return isMature(g) && familyOf(g.species) === 'rose'
  })
}

/**
 * True when an orchid sprout on this patch has no host: orchids are epiphytes and only grow while
 * something stands right beside them to cling to: a grown flower of another family, a hive or the
 * bird feeder. An orchid growing back after giving a seed is rooted already and needs none.
 */
export function needsHost(state: GameState, index: number): boolean {
  const f = state.plots[index]
  if (!f || familyOf(f.species) !== 'orchid' || f.regrowing || isMature(f)) return false
  return !orthogonalNeighbors(index).some((n) => {
    if (isTaken(state, n)) return true
    const g = state.plots[n]
    return isMature(g) && familyOf(g.species) !== 'orchid'
  })
}

/** Speed (before watering) at which the flower on this patch grows. */
export function plotGrowthRate(state: GameState, index: number): number {
  if (needsHost(state, index)) return 0
  return BASE_GROWTH_RATE * (underThorns(state, index) ? 1 - THORN_SLOWDOWN : 1)
}

/** Seconds until a flower blooms at the given base rate, counting the rest of its watering boost; 0 once grown. */
export function timeToBloom(f: Flower, rate = BASE_GROWTH_RATE): number {
  const need = (growthNeeded(f.species) - f.growth) / rate
  return need <= 0 ? 0 : need / (f.boost?.power ?? 1)
}

/** Seconds until the flower on a patch blooms, thorns included. */
export function plotTimeToBloom(state: GameState, index: number): number {
  const f = state.plots[index]
  return f ? timeToBloom(f, plotGrowthRate(state, index)) : 0
}

/** Grow a flower for dt seconds at a base rate (it must not reach maturity), using up its boost. */
function grow(f: Flower, dt: number, rate: number) {
  f.growth += rate * (f.boost?.power ?? 1) * dt
}

/**
 * Honey multiplier of each patch from family shapes. `grown` says which patches count as producing;
 * by default, the ones with a fully grown flower.
 */
export function honeyMultipliers(state: GameState, grown: boolean[] = state.plots.map(inBloom)): number[] {
  const families = state.plots.map((f, i) => (f && grown[i] ? familyOf(f.species) : null))
  return shapeMultipliers(families, FIELD_SIDE)
}

/** Honey one bee visit collects from every patch right now, shape bonuses included (0 unless in bloom). */
export function plotNectar(state: GameState): number[] {
  const mult = honeyMultipliers(state)
  return state.plots.map((f, i) => (inBloom(f) ? honeyPerSecond(f.species) * honeyMult(state.skills) * mult[i] * NECTAR_SECONDS : 0))
}

/** What stands around a patch right now. */
function surroundings(state: GameState, index: number): Surroundings {
  const neighbors = orthogonalNeighbors(index)
    .map((n) => state.plots[n])
    .filter((f): f is Flower => f !== null)
    .map((f) => ({ species: f.species, grown: isMature(f) }))
  const parents = state.plots[index]?.parents
  return { neighbors, watered: !!state.plots[index]?.watered, ...(parents ? { parents } : {}) }
}

/**
 * Advance time by dt seconds, exactly over any dt (one frame or months offline): growth is capped
 * at maturity. `maxProducing` caps how many of those seconds the bees fly (used for offline
 * catch-up), while growth always uses the full dt, so long-growing flowers progress in real time.
 * (Thorns are judged at the start of the step, which is exact for frames and close enough for
 * long catch-ups.)
 * Flowers that bloom sport when their condition holds (see bloomAs).
 * Returns the species discovered during this step.
 */
export function tick(state: GameState, dt: number, maxProducing = Infinity, rng: Rng = Math.random): Discovery[] {
  const discoveries: Discovery[] = []
  // The watering can refills in real time, offline included.
  if (state.can) state.can.left = Math.max(0, state.can.left - dt)
  const rates = state.plots.map((_, i) => plotGrowthRate(state, i))
  // Grow everything; note when (seconds into dt) each flower is grown. Infinity = still growing.
  const grownAt = state.plots.map((flower, i) => {
    if (!flower) return Infinity
    if (flower.growth >= growthNeeded(flower.species)) return 0
    const timeLeft = timeToBloom(flower, rates[i])
    if (dt < timeLeft) {
      grow(flower, dt, rates[i])
      return Infinity
    }
    return timeLeft
  })
  // Bloom in order, so a flower that sports sees the neighbours that bloomed before it.
  const blooming = grownAt.map((t, i) => [t, i] as const).filter(([t]) => t > 0 && t !== Infinity)
  blooming.sort((a, b) => a[0] - b[0])
  for (const [, i] of blooming) {
    const flower = state.plots[i]!
    // A flower growing back after giving a seed is the same plant: it never sports. And a flower
    // you have never seen blooms as itself, so you always meet a flower before its varieties (a
    // bird's Dog Rose can't turn white before you've had one, a watered Moth Orchid stays one).
    if (!flower.regrowing && state.codex.includes(flower.species)) flower.species = bloomAs(flower.species, surroundings(state, i))
    flower.growth = growthNeeded(flower.species)
    delete flower.boost
    delete flower.watered
    delete flower.regrowing
    const found = recordBloom(state, flower.species)
    if (found) discoveries.push(found)
  }
  for (const f of state.plots) if (f?.pod) f.pod.left = Math.max(0, f.pod.left - dt)
  flyBees(state, Math.min(dt, maxProducing), rng)
  feedBirds(state, dt, rng)
  return discoveries
}

/** A flower just bloomed: add its species to the codex and pay the bonus if it is new. */
function recordBloom(state: GameState, id: SpeciesId): Discovery | null {
  if (state.codex.includes(id)) return null
  const bonus = discoveryBonus(id)
  state.codex.push(id)
  state.coins += bonus
  return { species: id, bonus }
}

/**
 * Buy a watering can. It replaces the can you have, so only a stronger one can be bought; it comes
 * filled.
 */
export function buyCan(state: GameState, id: CanId): Outcome {
  const at = WATERING_CANS.findIndex((c) => c.id === id)
  if (at < 0) return fail('The shop does not sell that.')
  const can = WATERING_CANS[at]
  const held = ownedCan(state)
  if (held && WATERING_CANS.indexOf(held) >= at) {
    return fail(held.id === id ? `You already have the ${can.name}.` : `Your ${held.name} is already stronger.`)
  }
  if (state.coins < can.cost) return fail(`The ${can.name} costs ${formatNumber(can.cost)} coins.`)
  state.coins -= can.cost
  state.can = { id, left: 0 }
  return done(held ? `Traded your ${held.name} up for the ${can.name}.` : `Bought the ${can.name}.`)
}

/** Coins for the next hive, or null if the garden has them all. */
export function nextHivePrice(state: GameState): number | null {
  return HIVE_PRICES[state.hives.length] ?? null
}

/** Buy another hive for coins. It goes on the first empty cleared patch; move it from there. */
export function buyHive(state: GameState): Outcome {
  const price = nextHivePrice(state)
  if (price === null) return fail(`You already have ${HIVE_PRICES.length} hives.`)
  if (state.coins < price) return fail(`Another hive costs ${formatNumber(price)} coins.`)
  const at = firstFreePatch(state)
  if (at < 0) return fail('A new hive needs an empty cleared patch.')
  state.coins -= price
  state.hives.push(newHive(at, at % FIELD_SIDE >= FIELD_SIDE - 2 ? 'left' : 'right'))
  return done('Bought a new hive. Select it to move it, turn it, and spend its honey on its own skills.')
}

/** Learn the next rank of one of a hive's skills, paid with that hive's honey. */
export function learnHiveSkill(state: GameState, at: number, id: HiveSkillId): Outcome {
  const hive = hiveOn(state, at)
  if (!hive) return fail('There is no hive there.')
  const s = hiveSkill(id)
  const cost = nextHiveRankCost(hive.skills, id)
  if (cost === null) return fail(`${s.name} is already at its highest rank.`)
  if (!hivePrerequisiteMet(hive.skills, id)) return fail(`Learn ${hiveSkill(s.requires!.id).name} first.`)
  if (hive.honey < cost) return fail(`${s.name} needs ${formatNumber(cost)} honey in this hive.`)
  hive.honey -= cost
  hive.skills[id] = hiveRank(hive.skills, id) + 1
  // New paths and bees start afresh from the hive.
  if (s.branch === 'paths' || id === 'more-bees') resetBees(hive)
  return done(`${hiveName(hive.skills)}: learned ${s.name}${s.maxRank > 1 ? ` (rank ${hive.skills[id]})` : ''}.`)
}

/** Water a growing flower with your can: it grows faster until it blooms, and the can refills. */
export function water(state: GameState, plotIndex: number): Outcome {
  const can = ownedCan(state)
  if (!can || !state.can) return fail('Buy a watering can in the shop first.')
  if (state.can.left > 0) return fail(`The ${can.name} is still refilling.`)
  const flower = state.plots[plotIndex]
  if (!flower || growthProgress(flower) >= 1) return fail('Only growing flowers need water.')
  const power = canPower(state, can)
  if (flower.boost && flower.boost.power >= power) {
    return fail(`This flower is already watered (×${formatNumber(flower.boost.power)}). Only a stronger can helps.`)
  }
  flower.boost = { power }
  flower.watered = true
  state.can.left = canRefill(state)
  return done(`Watered with the ${can.name}: growing ×${formatNumber(power)} until it blooms.`)
}

export function discoveryMessage(d: Discovery): string {
  return `New discovery: ${speciesName(d.species)}! +${formatNumber(d.bonus)} coins`
}

export function plant(state: GameState, seedId: number, plotIndex: number): Outcome {
  const seedIdx = state.seeds.findIndex((s) => s.id === seedId)
  if (seedIdx < 0) return fail('That seed is gone.')
  if (!state.unlocked[plotIndex]) return fail('Clear that patch of the field first.')
  if (isHive(state, plotIndex)) return fail('A hive stands there.')
  if (isFeeder(state, plotIndex)) return fail('The bird feeder stands there.')
  if (state.plots[plotIndex] !== null) return fail('That plot is occupied.')
  const [seed] = state.seeds.splice(seedIdx, 1)
  state.plots[plotIndex] = { id: seed.id, species: seed.species, growth: 0, ...(seed.parents ? { parents: seed.parents } : {}) }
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
  if (isTaken(state, to)) return fail(`${isHive(state, to) ? 'A hive' : 'The bird feeder'} stands there. Move it instead.`)
  const other = state.plots[to]
  state.plots[to] = flower
  state.plots[from] = other
  const name = isMature(flower) ? flowerName(flower) : 'Sprout'
  return done(other ? `Swapped ${name} with ${isMature(other) ? flowerName(other) : 'a sprout'}.` : `Replanted ${name}.`)
}

export function sellFlower(state: GameState, plotIndex: number): Outcome {
  const flower = state.plots[plotIndex]
  if (!isMature(flower)) return fail('Only fully grown flowers can be sold.')
  if (flower.pod) return fail('It has gone to seed. Harvest the seed instead.')
  const value = saleValue(state, flower.species)
  state.coins += value
  state.plots[plotIndex] = null
  return done(`Sold ${flowerName(flower)} for ${formatNumber(value)} coins.`)
}

/**
 * Dig up a flower that is still growing (a sprout, or a flower growing back after giving a seed).
 * It is gone for good: nothing is paid back.
 */
export function digUp(state: GameState, plotIndex: number): Outcome {
  const flower = state.plots[plotIndex]
  if (!flower) return fail('There is nothing growing there.')
  if (isMature(flower as Flower | null)) return fail('It is fully grown: sell or store it instead.') // (no narrowing: it is a Flower either way)
  state.plots[plotIndex] = null
  return done(`Dug up the ${flower.regrowing ? flowerName(flower) : `${family(familyOf(flower.species)).one.toLowerCase()} sprout`}.`)
}

/** True when the seed bag can't take another seed. */
export function bagFull(state: GameState): boolean {
  return state.seeds.length >= SEED_BAG_SIZE
}

const BAG_FULL = `Your seed bag is full (${SEED_BAG_SIZE} seeds). Plant or sell a seed first.`

export const feederFull = (state: GameState) => (state.feeder?.seeds.length ?? 0) >= FEEDER_SIZE

/** Buy the bird feeder. It goes on the first empty cleared patch; move it from there. */
export function buyFeeder(state: GameState): Outcome {
  if (state.feeder) return fail('You already have a bird feeder.')
  if (state.coins < FEEDER_PRICE) return fail(`The bird feeder costs ${formatNumber(FEEDER_PRICE)} coins.`)
  const at = firstFreePatch(state)
  if (at < 0) return fail('The bird feeder needs an empty cleared patch.')
  state.coins -= FEEDER_PRICE
  state.feeder = newFeeder(at)
  return done('Bought a bird feeder. Fill it with seeds and a bird will come; it drops a seed into empty soil beside the feeder.')
}

/** Put a seed from the bag into the feeder. Once full, a bird comes in birdArrivalSeconds(). */
export function fillFeeder(state: GameState, seedId: number): Outcome {
  const feeder = state.feeder
  if (!feeder) return fail('Buy a bird feeder in the shop first.')
  const i = state.seeds.findIndex((x) => x.id === seedId)
  if (i < 0) return fail('That seed is not in your bag.')
  if (feederFull(state)) return fail(`The feeder holds ${FEEDER_SIZE} seeds. Wait for a bird, or take one out.`)
  const [seed] = state.seeds.splice(i, 1)
  feeder.seeds.push(seed)
  if (feederFull(state)) {
    feeder.wait = birdArrivalSeconds(feeder.skills)
    return done('The feeder is full. A bird will come soon.')
  }
  return done(`Put ${seed.label} in the feeder.`)
}

/** Take a seed back out of the feeder into the bag. */
export function takeFromFeeder(state: GameState, seedId: number): Outcome {
  const feeder = state.feeder
  const i = feeder ? feeder.seeds.findIndex((x) => x.id === seedId) : -1
  if (!feeder || i < 0) return fail('That seed is not in the feeder.')
  if (bagFull(state)) return fail(BAG_FULL)
  state.seeds.push(...feeder.seeds.splice(i, 1))
  feeder.wait = birdArrivalSeconds(feeder.skills)
  return done('Took the seed back.')
}

/** Move the feeder to an empty cleared patch. */
export function moveFeeder(state: GameState, to: number): Outcome {
  const feeder = state.feeder
  if (!feeder) return fail('You have no bird feeder.')
  if (to === feeder.at) return fail('The feeder is already there.')
  if (!state.unlocked[to]) return fail('Clear that patch of the field first.')
  if (state.plots[to] || isTaken(state, to)) return fail('The feeder needs an empty patch.')
  feeder.at = to
  return done('Moved the bird feeder.')
}

/** Empty cleared patches beside the feeder, where a bird's seed can land. */
export function feederSpots(state: GameState): number[] {
  const feeder = state.feeder
  if (!feeder) return []
  return orthogonalNeighbors(feeder.at).filter((n) => state.unlocked[n] && state.plots[n] === null && !isTaken(state, n))
}

/**
 * Once the feeder is full, a bird comes after birdArrivalSeconds(). Which one depends on the mix of
 * seed families (birdFor). It eats the seeds and may bring the next flower family; the rarer the
 * seeds, the likelier (nextFlowerChance). Otherwise it leaves a common seed of what it ate. The seed
 * lands as a sprout in an empty cleared patch beside the feeder (picked at random), otherwise in the bag (lost if the bag is full).
 */
function feedBirds(state: GameState, dt: number, rng: Rng) {
  const f = state.feeder
  if (!f || !feederFull(state)) return
  f.wait -= dt
  if (f.wait > 0) return
  const visitor = birdFor(f.seeds.map((x) => familyOf(x.species)))
  const next = rng() < nextFlowerChance(visitor, f.seeds.map((x) => x.species), f.skills)
  const pool = next || !visitor.otherwise ? visitor.leaves : visitor.otherwise
  const leaves = pool[Math.floor(rng() * pool.length) % pool.length]
  f.seeds = []
  f.wait = birdArrivalSeconds(f.skills)
  if (!state.birdsSeen.includes(visitor.id)) state.birdsSeen.push(visitor.id)
  let where: 'soil' | 'bag' | 'lost' = 'lost'
  const spots = feederSpots(state)
  if (spots.length) {
    state.plots[spots[Math.floor(rng() * spots.length) % spots.length]] = { id: state.nextId++, species: leaves, growth: 0 }
    where = 'soil'
  } else if (!bagFull(state)) {
    state.seeds.push({ id: state.nextId++, species: leaves, label: `Seed from a ${visitor.name}` })
    where = 'bag'
  }
  f.lastVisit = { n: (f.lastVisit?.n ?? 0) + 1, bird: visitor.id, species: leaves, where, ...(next && visitor.otherwise ? { next: true } : {}) }
}

/** What the latest bird did, for the log. */
export function birdMessage(state: GameState): string {
  const v = state.feeder?.lastVisit
  if (!v) return ''
  const b = bird(v.bird)
  // The next flower stays a mystery until it blooms; a common seed of what it ate can be named.
  const seed = v.next ? 'a seed from far away' : `${b.otherwise ? 'only ' : ''}a ${speciesName(v.species)} seed`
  if (v.where === 'soil') return `A ${b.name} came to the feeder and dropped ${seed} into the soil beside it. Something is sprouting.`
  const tip = 'Keep a cleared patch beside the feeder empty so seeds land there.'
  return v.where === 'bag'
    ? `A ${b.name} came to the feeder. It left ${seed}, which went into your bag. ${tip}`
    : `A ${b.name} came to the feeder, but ${seed} it left was lost: your bag was full. ${tip}`
}

const STEP: Record<Facing, [number, number]> = { right: [0, 1], down: [1, 0], left: [0, -1], up: [-1, 0] }
const TURN: Record<Facing, Facing> = { right: 'down', down: 'left', left: 'up', up: 'right' }
const BACK: Record<Facing, Facing> = { right: 'left', down: 'up', left: 'right', up: 'down' }

/** The ways a hive's paths run: its facing first, then the back, then the two sides. */
export function pathDirections(hive: Hive): Facing[] {
  const ways: Facing[] = [hive.facing]
  if (hiveRank(hive.skills, 'back-path')) ways.push(BACK[hive.facing])
  if (hiveRank(hive.skills, 'side-paths')) ways.push(TURN[hive.facing], BACK[TURN[hive.facing]])
  return ways
}

/** The patches of one path from a hive, nearest first (shorter where the field ends). */
function pathFrom(hive: Hive, way: Facing): number[] {
  const [dr, dc] = STEP[way]
  const [r, c] = [Math.floor(hive.at / FIELD_SIDE), hive.at % FIELD_SIDE]
  const path: number[] = []
  for (let k = 1; k <= pathLength(hive.skills); k++) {
    const [rr, cc] = [r + dr * k, c + dc * k]
    if (rr < 0 || cc < 0 || rr >= FIELD_SIDE || cc >= FIELD_SIDE) break
    path.push(rr * FIELD_SIDE + cc)
  }
  return path
}

/** Every path of a hive, in pathDirections order. */
export function hivePaths(hive: Hive): number[][] {
  return pathDirections(hive).map((way) => pathFrom(hive, way))
}

/** Where a bee flies, stop by stop: out along its path, back the same way, and home. */
export function beeRoute(hive: Hive, bee: Bee): number[] {
  const paths = hivePaths(hive)
  const path = paths[bee.path % paths.length]
  return [...path, ...path.slice(0, -1).reverse(), hive.at]
}

/** The patch a bee is flying to right now. */
export function beeTarget(hive: Hive, bee: Bee): number {
  const route = beeRoute(hive, bee)
  return route[bee.stop % route.length]
}

/**
 * Send every bee home empty-handed to start afresh (after the hive changes). Each bee keeps the
 * path it was given; a new bee takes the next path in order.
 */
function resetBees(hive: Hive) {
  const ways = pathDirections(hive).length
  const old = hive.bees ?? []
  hive.bees = Array.from({ length: beeCount(hive.skills) }, (_, k) => ({
    path: (old[k]?.path ?? k) % ways, stop: 0, left: legSeconds(hive.skills), carry: null, nectar: 0,
  }))
}

/** Send bee k of the hive on `at` along one of the hive's paths (pathDirections order). It flies home to start it. */
export function setBeePath(state: GameState, at: number, k: number, path: number): Outcome {
  const hive = hiveOn(state, at)
  if (!hive) return fail('There is no hive there.')
  const bee = hive.bees[k]
  if (!bee) return fail('That hive has no such bee.')
  const ways = pathDirections(hive)
  if (path < 0 || path >= ways.length) return fail('The hive has not unlocked that path.')
  if (bee.path === path) return fail(`Bee ${k + 1} already flies the ${ways[path]} path.`)
  bee.path = path
  bee.stop = 0
  bee.left = legSeconds(hive.skills)
  bee.nectar = 0
  dropPollen(bee)
  return done(`Bee ${k + 1} now flies the ${ways[path]} path.`)
}

/** Which patches hold a flower in a bed: in bloom and part of its family's complete shape. */
export function inBed(state: GameState): boolean[] {
  return honeyMultipliers(state).map((m) => m > 1)
}

/** Drop whatever pollen a bee carries. */
function dropPollen(bee: Bee) {
  bee.carry = null
  delete bee.carryFrom
  delete bee.rich
}

/**
 * A bee arrives at a patch.
 * - At its hive: if it brings pollen home, the nectar of the trip becomes honey (up to what the
 *   hive holds); without pollen the nectar is lost. Either way it drops its load.
 * - At a flower in bloom it gathers nectar. A flower that gets pollen of its own family (not its
 *   own) is pollinated and goes to seed; only rich pollen can make a hybrid, plain pollen gives a
 *   seed of one of the parents. That holds for a flower in a bed (its family's shape) too: going to
 *   seed takes it out of bloom, so its bed is broken until the seed is harvested and it regrows.
 *   Otherwise the bee takes the flower's pollen: rich from a bed, plain from anywhere else.
 * Empty patches, sprouts and seed heads change nothing. `later` is how much of the step is left,
 * for ripening.
 */
function beeArrives(state: GameState, hive: Hive, bee: Bee, at: number, later: number, rng: Rng) {
  if (at === hive.at) {
    if (bee.carry && bee.nectar) hive.honey = Math.max(hive.honey, Math.min(honeyCapacity(hive), hive.honey + bee.nectar))
    bee.nectar = 0
    dropPollen(bee)
    return
  }
  const f = state.plots[at]
  if (!inBloom(f)) return
  bee.nectar = (bee.nectar ?? 0) + plotNectar(state)[at]
  if (bee.carry && bee.carryFrom !== at && familyOf(bee.carry) === familyOf(f.species)) {
    const rich = !!bee.rich
    f.pod = {
      species: breedSpecies(f.species, bee.carry, { rich: !!rich }, rng),
      label: `${flowerName(f)} × ${rich ? 'rich ' : ''}${speciesName(bee.carry)}`,
      parents: [f.species, bee.carry],
      left: Math.max(0, ripenSeconds(hive.skills) - later),
    }
    dropPollen(bee)
    return
  }
  if (staining(bee, f.species)) return
  bee.carry = f.species
  bee.carryFrom = at
  if (inBed(state)[at]) bee.rich = true
  else delete bee.rich
}

/** Lily pollen stains: a bee carrying it keeps it past flowers of other families. */
const staining = (bee: Bee, next: SpeciesId) =>
  !!bee.carry && familyOf(bee.carry) === 'lily' && familyOf(next) !== 'lily'

/**
 * Fly every bee of every hive for dt seconds, arrival by arrival in time order (so bees sharing
 * patches see each other's work, and offline time counts too). Each bee keeps flying the path the
 * player gave it (setBeePath()).
 */
function flyBees(state: GameState, dt: number, rng: Rng) {
  const bees = state.hives.flatMap((hive) => hive.bees.map((bee) => ({ hive, bee })))
  let time = dt
  for (let n = 0; n < 1_000_000 && bees.length; n++) {
    const next = bees.reduce((a, b) => (b.bee.left < a.bee.left ? b : a))
    const wait = next.bee.left
    if (wait > time) break
    time -= wait
    for (const { bee } of bees) bee.left -= wait
    const { hive, bee } = next
    const route = beeRoute(hive, bee)
    const at = route[bee.stop % route.length]
    beeArrives(state, hive, bee, at, time, rng)
    bee.stop = (bee.stop + 1) % route.length
    if (at === hive.at) bee.stop = 0
    bee.left = legSeconds(hive.skills)
  }
  for (const { bee } of bees) bee.left = Math.max(0, bee.left - time)
}

/**
 * Where an old save's hive goes: the starting spot if it is free, else the first empty cleared
 * patch, else the first empty patch (cleared for it). Facing right unless that path leaves the field.
 */
export function placeHiveForOldSave(plots: (Flower | null)[], unlocked: boolean[]): { at: number; facing: Facing } {
  const at = plots[STARTING_HIVE] === null
    ? STARTING_HIVE
    : (plots.findIndex((f, i) => f === null && unlocked[i]) + 1 || plots.findIndex((f) => f === null) + 1) - 1
  unlocked[at] = true
  return { at, facing: at % FIELD_SIDE >= FIELD_SIDE - 2 ? 'left' : 'right' }
}

/** Move a hive to an empty cleared patch. */
export function moveHive(state: GameState, from: number, to: number): Outcome {
  const hive = hiveOn(state, from)
  if (!hive) return fail('There is no hive there.')
  if (to === from) return fail('The hive is already there.')
  if (!state.unlocked[to]) return fail('Clear that patch of the field first.')
  if (state.plots[to] || isTaken(state, to)) return fail('The hive needs an empty patch.')
  hive.at = to
  resetBees(hive)
  return done(`Moved the ${hiveName(hive.skills)}.`)
}

/** Turn a hive a quarter turn clockwise, so its paths run other ways. */
export function turnHive(state: GameState, at: number): Outcome {
  const hive = hiveOn(state, at)
  if (!hive) return fail('There is no hive there.')
  hive.facing = TURN[hive.facing]
  resetBees(hive)
  return done(`The ${hiveName(hive.skills)} now faces ${hive.facing}.`)
}

/**
 * Harvest a ripe seed head: its seed goes into the bag, and the flower starts growing back from
 * the ground as the same species (watering speeds it up). So a cross adds a flower: the mother
 * blooms again, and the seed grows into another.
 */
export function harvestPod(state: GameState, index: number): Outcome {
  const f = state.plots[index]
  if (!f?.pod) return fail('Nothing has gone to seed here.')
  if (f.pod.left > 0) return fail(`The seed head is still ripening (${formatDuration(f.pod.left)}).`)
  if (bagFull(state)) return fail(BAG_FULL)
  const pod = f.pod
  state.seeds.push({ id: state.nextId++, species: pod.species, label: pod.label, ...(pod.parents ? { parents: pod.parents } : {}) })
  state.totalBred++
  delete f.pod
  f.growth = 0
  f.regrowing = true
  return done(`Harvested a seed: ${pod.label}. The ${speciesName(f.species)} grows back.`)
}

/** True when the storage can't take another flower. */
export function storageFull(state: GameState): boolean {
  return state.storage.length >= STORAGE_SIZE
}

/** Lift a grown flower off the field into storage. It makes no honey until it is planted again. */
export function storeFlower(state: GameState, plotIndex: number): Outcome {
  const flower = state.plots[plotIndex]
  if (!isMature(flower)) return fail('Only fully grown flowers can be stored.')
  if (flower.pod) return fail('It has gone to seed. Harvest the seed instead.')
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
  if (isHive(state, plotIndex)) return fail('A hive stands there.')
  if (isFeeder(state, plotIndex)) return fail('The bird feeder stands there.')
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
  const value = saleValue(state, flower.species)
  state.coins += value
  return done(`Sold ${flowerName(flower)} for ${formatNumber(value)} coins.`)
}

/** Cleared patches, the hive's included. */
export function unlockedCount(state: GameState): number {
  return state.unlocked.filter(Boolean).length
}

/** Cost to clear the next field cell (grows with how many are already cleared). */
export function nextPlotCost(state: GameState): number {
  return plotCost(unlockedCount(state))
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

/** Buy a seed from the shop (SHOP_SEEDS); the Common Daisy is free, so a garden never runs out. */
export function buySeed(state: GameState, id: SpeciesId): Outcome {
  const offer = SHOP_SEEDS.find((o) => o.species === id)
  if (!offer) return fail('The shop does not sell that seed.')
  if (bagFull(state)) return fail(BAG_FULL)
  const name = species(id).name
  if (state.coins < offer.cost) return fail(`A ${name} seed costs ${formatNumber(offer.cost)} coins.`)
  state.coins -= offer.cost
  state.seeds.push({ id: state.nextId++, species: id, label: `${name} seed` })
  return done(offer.cost ? `Bought a ${name} seed.` : `Took a free ${name} seed.`)
}

/**
 * Buy a seed of a species already in the codex, so a line of flowers sold off is never lost for
 * good. It costs CODEX_SEED_MULT times what the grown flower sells for, so it never pays to sell
 * the flower and buy the seed back.
 */
export function buyCodexSeed(state: GameState, id: SpeciesId): Outcome {
  if (!state.codex.includes(id)) return fail('Discover that flower first.')
  if (bagFull(state)) return fail(BAG_FULL)
  const name = species(id).name
  const price = codexSeedPrice(id)
  if (state.coins < price) return fail(`A ${name} seed costs ${formatNumber(price)} coins.`)
  state.coins -= price
  state.seeds.push({ id: state.nextId++, species: id, label: `${name} seed` })
  return done(`Bought a ${name} seed.`)
}

/** What a seed sells for: nothing if it is of a wild species (the shop's seeds), otherwise SEED_SELL_VALUE. */
export function seedValue(seed: Seed): number {
  return WILD_SPECIES.includes(seed.species) ? 0 : SEED_SELL_VALUE
}

/** Sell a seed, or throw it away if it is worth nothing (a wild seed). */
export function sellSeed(state: GameState, seedId: number): Outcome {
  const idx = state.seeds.findIndex((s) => s.id === seedId)
  if (idx < 0) return fail('That seed is gone.')
  const value = seedValue(state.seeds[idx])
  state.seeds.splice(idx, 1)
  state.coins += value
  return done(value ? `Sold a seed for ${value} coin.` : 'Threw away a seed. The shop gives these away, so it is worth nothing.')
}

/**
 * Tidy a loaded save after a hive skill was taken out of the game: each hive gets back the honey it
 * paid for such skills, and seed heads lose the flags those skills set. Returns the honey refunded.
 */
export function refundRemovedHiveSkills(state: GameState): number {
  let refunded = 0
  for (const hive of state.hives) {
    const skills = hive.skills as Record<string, number | undefined>
    for (const [id, cost] of Object.entries(REMOVED_HIVE_SKILLS)) {
      if (!skills[id]) continue
      hive.honey += cost
      refunded += cost
      delete skills[id]
    }
  }
  for (const f of state.plots) if (f?.pod) delete (f.pod as { gather?: boolean }).gather
  return refunded
}

/**
 * Saves from before the one-can rule kept every can bought, each with its own refill timer. Keep
 * only the strongest, ready to use. Returns its name, or null if the save needed no change.
 */
export function keepStrongestCan(state: GameState): string | null {
  const old = (state as { cans?: Partial<Record<CanId, number>> }).cans
  if (!old) {
    state.can ??= null
    return null
  }
  delete (state as { cans?: unknown }).cans
  const best = WATERING_CANS.filter((c) => c.id in old).at(-1)
  state.can = best ? { id: best.id, left: 0 } : null
  return best && Object.keys(old).length > 1 ? best.name : null
}

/** Learn the next rank of one of the feeder's skills, paid with coins. */
export function learnFeederSkill(state: GameState, id: FeederSkillId): Outcome {
  const feeder = state.feeder
  if (!feeder) return fail('Buy a bird feeder in the shop first.')
  const s = feederSkill(id)
  const cost = nextFeederRankCost(feeder.skills, id)
  if (cost === null) return fail(`${s.name} is already at its highest rank.`)
  if (!feederPrerequisiteMet(feeder.skills, id)) return fail(`Learn ${feederSkill(s.requires!.id).name} first.`)
  if (state.coins < cost) return fail(`${s.name} costs ${formatNumber(cost)} coins.`)
  state.coins -= cost
  feeder.skills[id] = feederRank(feeder.skills, id) + 1
  // A quicker mix shortens the wait already under way, never lengthens it.
  if (id === 'sweet-mix') feeder.wait = Math.min(feeder.wait, birdArrivalSeconds(feeder.skills))
  return done(`Bird feeder: learned ${s.name}${s.maxRank > 1 ? ` (rank ${feeder.skills[id]})` : ''}.`)
}

/** Saves from before feeder skills have a feeder without a skill list. */
export function giveFeederSkills(state: GameState) {
  if (state.feeder) state.feeder.skills ??= {}
}
