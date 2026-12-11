// Game rules as plain functions over a plain state object.
// The Svelte store wraps this; tests can use it directly.
import {
  bloomAs, breed as breedSpecies, family, familyOf, species, type Rng, type SpeciesId,
  type Surroundings,
} from './species'
import {
  BASE_GROWTH_RATE, CAN_REFILL_SECONDS, FIELD_CELLS, FIELD_SIDE,
  FEEDER_PRICE, NECTAR_SECONDS, SEED_BAG_SIZE, STARTING_HONEY, STORAGE_SIZE, THORN_SLOWDOWN, WATERING_CANS,
  codexSeedPrice, flowerValue, formatDuration, formatNumber, growthNeeded, honeyPerSecond,
  type CanId, type WateringCan,
} from './economy'
import { shapeMultipliers } from './shapes'
import { BIRD_ARRIVAL_SECONDS, FEEDER_SIZE, familyToBring, starters } from './birds'
import {
  birdArrivalSeconds, feederPrerequisiteMet, feederRank, feederSkill, nextFeederRankCost, nextFlowerChance,
  type FeederSkillId, type FeederSkillRanks,
} from './feeder'
import {
  HIVE_SKILLS, REMOVED_HIVE_SKILLS, beeCount, combMult, hiveName, hivePrerequisiteMet, hiveRank, hiveSkill, legSeconds, nextHiveRankCost,
  pathLength, ripenSeconds, type HiveSkillId, type HiveSkillRanks,
} from './hives'
import {
  boostPowerMult, nextRankCost, pointsSpent, honeyMult, prerequisiteMet, refillMult,
  shapeSkillMult, skill, type SkillId, type SkillRanks,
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

/** The bird feeder: bought in the shop, it hangs on the fence. Birds' seeds go into the bag. */
export interface Feeder {
  /** Seeds in it, from the bag (at most FEEDER_SIZE). */
  seeds: Seed[]
  /** Seconds until a bird comes, counting down while the feeder is full. */
  wait: number
  /**
   * The latest visit (n counts visits, so the UI can tell a new one; next when the bird brought the
   * next flower rather than a common seed of what it ate).
   */
  lastVisit?: { n: number; species: SpeciesId; next?: boolean }
  /** The feeder's own skill ranks, bought with honey (feeder.ts). */
  skills: FeederSkillRanks
}

/** A hive on the field, with its own skill tree and bees. Its honey goes into the shared jar. */
export interface Hive {
  /** Field patch it stands on (nothing can be planted there). */
  at: number
  facing: Facing
  skills: HiveSkillRanks
  bees: Bee[]
}

export interface GameState {
  version: 22
  /** The honey jar: every hive's bees fill it, and everything is bought with it. */
  honey: number
  /** Overgrown patches the player may still clear: one comes with every new species. */
  clears: number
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
  savedAt: number
}

/** A species blooming for the first time. */
export interface Discovery {
  species: SpeciesId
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

/**
 * The garden's one hive stands on the centre patch for the whole game: it can't be moved or turned,
 * and no other hive is ever added, so every layout is planned around it. Its bees and their paths are
 * what grow. The field is 7x7, so three patches lie between the hive and the fence on every side:
 * a two-patch path leaves one more before the fence.
 */
export const CENTRE = 24
/** Which way the hive's first path runs; the back and side paths open the other ways. */
export const HIVE_FACING: Facing = 'right'
/**
 * A new garden is the hive's patch and the one its bee flies to first, and one daisy seed. The
 * daisy's first bloom earns the next patch (every new species does).
 */
export const STARTING_CELLS = [CENTRE, CENTRE + 1]
/**
 * Patches a new garden may clear before its first discovery: none. The daisy's first bloom is a
 * discovery and earns the second patch, for a second daisy beside it (which blooms as an Oxeye).
 */
export const STARTING_CLEARS = 0
/** Where an old save's single hive went when hives became placeable. */
export const STARTING_HIVE = 11
export function newFeeder(): Feeder {
  return { seeds: [], wait: BIRD_ARRIVAL_SECONDS, skills: {} }
}

export function newGame(): GameState {
  const starter = (id: number, s: SpeciesId): Seed => ({ id, species: s, label: `${species(s).name} seed` })
  return {
    version: 22,
    honey: STARTING_HONEY,
    clears: STARTING_CLEARS,
    // Every garden starts with a single daisy; more come from the codex, other families from the bird.
    seeds: [starter(1, 'common-daisy')],
    plots: Array.from({ length: FIELD_CELLS }, () => null),
    storage: [],
    unlocked: Array.from({ length: FIELD_CELLS }, (_, i) => STARTING_CELLS.includes(i)),
    codex: [],
    nextId: 2,
    totalBred: 0,
    can: null,
    skills: {},
    hives: [newHive(CENTRE, HIVE_FACING)],
    feeder: null,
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
  const hive: Hive = { at, facing, skills: {}, bees: [] }
  resetBees(hive)
  return hive
}

/** The hive standing on a patch, if any. */
export const hiveOn = (state: GameState, index: number): Hive | undefined => state.hives.find((h) => h.at === index)
export const isHive = (state: GameState, index: number) => state.hives.some((h) => h.at === index)
/** A hive stands on this patch, so nothing can be planted there. */
export const isTaken = (state: GameState, index: number) => isHive(state, index)
/** The first empty cleared patch with nothing standing on it, or -1. */
export const firstFreePatch = (state: GameState) => state.plots.findIndex((f, i) => f === null && state.unlocked[i] && !isTaken(state, i))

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
 * something stands right beside them to cling to: a grown flower of another family, or a hive.
 * An orchid growing back after giving a seed is rooted already and needs none.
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
  const shaped = shapeSkillMult(state.skills)
  return state.plots.map((f, i) => (inBloom(f) ? honeyPerSecond(f.species) * honeyMult(state.skills) * mult[i] * (mult[i] > 1 ? shaped : 1) * NECTAR_SECONDS : 0))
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

/** A flower just bloomed: add its species to the codex, and earn a patch to clear, if it is new. */
function recordBloom(state: GameState, id: SpeciesId): Discovery | null {
  if (state.codex.includes(id)) return null
  state.codex.push(id)
  state.clears++
  return { species: id }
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
  if (state.honey < can.cost) return fail(`The ${can.name} costs ${formatNumber(can.cost)} honey.`)
  state.honey -= can.cost
  state.can = { id, left: 0 }
  return done(held ? `Traded your ${held.name} up for the ${can.name}.` : `Bought the ${can.name}.`)
}

/** Learn the next rank of one of a hive's skills, paid with honey from the jar. */
export function learnHiveSkill(state: GameState, at: number, id: HiveSkillId): Outcome {
  const hive = hiveOn(state, at)
  if (!hive) return fail('There is no hive there.')
  const s = hiveSkill(id)
  const cost = nextHiveRankCost(hive.skills, id)
  if (cost === null) return fail(`${s.name} is already at its highest rank.`)
  if (!hivePrerequisiteMet(hive.skills, id)) return fail(`Learn ${hiveSkill(s.requires!.id).name} first.`)
  if (state.honey < cost) return fail(`${s.name} costs ${formatNumber(cost)} honey.`)
  state.honey -= cost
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
  return `New discovery: ${speciesName(d.species)}! You can clear a new patch.`
}

export function plant(state: GameState, seedId: number, plotIndex: number): Outcome {
  const seedIdx = state.seeds.findIndex((s) => s.id === seedId)
  if (seedIdx < 0) return fail('That seed is gone.')
  if (!state.unlocked[plotIndex]) return fail('Clear that patch of the field first.')
  if (isHive(state, plotIndex)) return fail('A hive stands there.')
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
  if (isTaken(state, to)) return fail('The hive stands there.')
  const other = state.plots[to]
  state.plots[to] = flower
  state.plots[from] = other
  const name = isMature(flower) ? flowerName(flower) : 'Sprout'
  return done(other ? `Swapped ${name} with ${isMature(other) ? flowerName(other) : 'a sprout'}.` : `Replanted ${name}.`)
}

/**
 * Pull up a flower, grown or not (a seed head on it goes too). It is gone for good: flowers are not
 * sold, so nothing is paid back; its codex seed can be bought again.
 */
export function digUp(state: GameState, plotIndex: number): Outcome {
  const flower = state.plots[plotIndex]
  if (!flower) return fail('There is nothing growing there.')
  state.plots[plotIndex] = null
  const grown = isMature(flower as Flower | null) // (no narrowing: it is a Flower either way)
  return done(`Pulled up the ${grown || flower.regrowing ? flowerName(flower) : `${family(familyOf(flower.species)).one.toLowerCase()} sprout`}.`)
}

/** True when the seed bag can't take another seed. */
export function bagFull(state: GameState): boolean {
  return state.seeds.length >= SEED_BAG_SIZE
}

const BAG_FULL = `Your seed bag is full (${SEED_BAG_SIZE} seeds). Plant or throw away a seed first.`

export const feederFull = (state: GameState) => (state.feeder?.seeds.length ?? 0) >= FEEDER_SIZE

/** Buy the bird feeder. It hangs on the fence, so it takes no patch. */
export function buyFeeder(state: GameState): Outcome {
  if (state.feeder) return fail('You already have a bird feeder.')
  if (state.honey < FEEDER_PRICE) return fail(`The bird feeder costs ${formatNumber(FEEDER_PRICE)} honey.`)
  state.honey -= FEEDER_PRICE
  state.feeder = newFeeder()
  return done('Bought a bird feeder and hung it on the fence. Fill it with seeds and a bird will come and leave a seed in your bag.')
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

/**
 * Once the feeder is full, a bird comes after birdArrivalSeconds(). It eats the seeds; if they are
 * all of one family it may bring a starting seed of the next family, the rarer the seeds the likelier
 * (nextFlowerChance). Otherwise it leaves a starting seed of a family it ate. The seed goes into the
 * bag; while the bag is full the bird waits.
 */
function feedBirds(state: GameState, dt: number, rng: Rng) {
  const f = state.feeder
  if (!f || !feederFull(state)) return
  f.wait = Math.max(0, f.wait - dt)
  if (f.wait > 0 || bagFull(state)) return
  const eaten = f.seeds.map((x) => x.species)
  const target = familyToBring(eaten)
  const next = !!target && rng() < nextFlowerChance(eaten, f.skills)
  const pool = starters(next ? target! : familyOf(eaten[Math.floor(rng() * eaten.length) % eaten.length]))
  const leaves = pool[Math.floor(rng() * pool.length) % pool.length]
  f.seeds = []
  f.wait = birdArrivalSeconds(f.skills)
  state.seeds.push({ id: state.nextId++, species: leaves, label: 'Seed from a bird' })
  f.lastVisit = { n: (f.lastVisit?.n ?? 0) + 1, species: leaves, ...(next ? { next: true } : {}) }
}

/** What the latest bird did, for the log. */
export function birdMessage(state: GameState): string {
  const v = state.feeder?.lastVisit
  if (!v) return ''
  // The next flower stays a mystery until it blooms; a starting seed of what it ate can be named.
  const seed = v.next ? 'a seed from far away' : `a ${speciesName(v.species)} seed`
  return `A bird came to the feeder and left ${seed} in your bag.`
}

const STEP: Record<Facing, [number, number]> = { right: [0, 1], down: [1, 0], left: [0, -1], up: [-1, 0] }
const TURN: Record<Facing, Facing> = { right: 'down', down: 'left', left: 'up', up: 'right' }
const BACK: Record<Facing, Facing> = { right: 'left', down: 'up', left: 'right', up: 'down' }

/**
 * One of a hive's paths: straight out one way, or bent (Bent paths): one patch out, then a quarter
 * turn clockwise (bend 1) or anticlockwise (bend -1) and on for pathLength patches, into a corner of
 * the field that straight paths never reach.
 */
export interface PathSpec {
  way: Facing
  bend: 0 | 1 | -1
}

/** The straight ways a hive's paths run: its facing first, then the back, then the two sides. */
export function straightWays(hive: Hive): Facing[] {
  const ways: Facing[] = [hive.facing]
  if (hiveRank(hive.skills, 'back-path')) ways.push(BACK[hive.facing])
  if (hiveRank(hive.skills, 'side-paths')) ways.push(TURN[hive.facing], BACK[TURN[hive.facing]])
  return ways
}

/** Every path a hive's bees can fly: the straight ones, then each one bent clockwise, then anticlockwise. */
export function pathSpecs(hive: Hive): PathSpec[] {
  const ways = straightWays(hive)
  const bends = hiveRank(hive.skills, 'bent-paths')
  return [
    ...ways.map((way): PathSpec => ({ way, bend: 0 })),
    ...(bends >= 1 ? ways.map((way): PathSpec => ({ way, bend: 1 })) : []),
    ...(bends >= 2 ? ways.map((way): PathSpec => ({ way, bend: -1 })) : []),
  ]
}

/** A path's name, as the player sees it: "right" or "right, bending down". */
export function pathName(p: PathSpec): string {
  return p.bend === 0 ? p.way : `${p.way}, bending ${p.bend === 1 ? TURN[p.way] : BACK[TURN[p.way]]}`
}

/** The names of every path of a hive, in pathSpecs order. */
export function pathDirections(hive: Hive): string[] {
  return pathSpecs(hive).map(pathName)
}

/** The patches of one path from a hive, nearest first (shorter where the field ends). */
function pathFrom(hive: Hive, spec: PathSpec): number[] {
  let [r, c] = [Math.floor(hive.at / FIELD_SIDE), hive.at % FIELD_SIDE]
  const turned = spec.bend === 1 ? TURN[spec.way] : BACK[TURN[spec.way]]
  const steps: Facing[] = spec.bend === 0
    ? Array(pathLength(hive.skills)).fill(spec.way)
    : [spec.way, ...Array(pathLength(hive.skills)).fill(turned)]
  const path: number[] = []
  for (const step of steps) {
    const [dr, dc] = STEP[step]
    ;[r, c] = [r + dr, c + dc]
    if (r < 0 || c < 0 || r >= FIELD_SIDE || c >= FIELD_SIDE) break
    path.push(r * FIELD_SIDE + c)
  }
  return path
}

/** Every path of a hive, in pathSpecs order. */
export function hivePaths(hive: Hive): number[][] {
  return pathSpecs(hive).map((spec) => pathFrom(hive, spec))
}

/** Where a bee flies, stop by stop: out along its path, back the same way, and home. */
export function beeRoute(hive: Hive, bee: Bee): number[] {
  const paths = hivePaths(hive)
  const path = paths[bee.path % paths.length]
  return [...path, ...path.slice(0, -1).reverse(), hive.at]
}

/**
 * Honey a bee makes a minute with the garden as it stands: the nectar of every flower in bloom on
 * its route, times its hive's comb, over the time one round trip takes. It is an estimate for laying
 * out the garden: it counts every trip as coming home with pollen, so a bee whose last flower goes to
 * seed (a cross) makes less, and seed heads and sprouts count only once they bloom.
 */
export function beeHoneyPerMinute(state: GameState, hive: Hive, bee: Bee, nectar = plotNectar(state)): number {
  const route = beeRoute(hive, bee)
  const trip = route.reduce((sum, at) => (at === hive.at ? sum : sum + nectar[at]), 0)
  return (trip * combMult(hive.skills) * 60) / (route.length * legSeconds(hive.skills))
}

/** Honey a hive's bees make a minute as the garden stands (see beeHoneyPerMinute()). */
export function hiveHoneyPerMinute(state: GameState, hive: Hive, nectar = plotNectar(state)): number {
  return hive.bees.reduce((sum, bee) => sum + beeHoneyPerMinute(state, hive, bee, nectar), 0)
}

/** Honey the whole garden makes a minute as it stands. */
export function honeyPerMinute(state: GameState): number {
  const nectar = plotNectar(state)
  return state.hives.reduce((sum, hive) => sum + hiveHoneyPerMinute(state, hive, nectar), 0)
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
 * - At its hive: if it brings pollen home, the nectar of the trip becomes honey in the jar (more
 *   with a richer comb); without pollen the nectar is lost. Either way it drops its load.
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
    if (bee.carry && bee.nectar) state.honey += bee.nectar * combMult(hive.skills)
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

/** Where a patch of the old 5x5 field lies on the 7x7 one: the same place, one ring further in. */
export const widerIndex = (i: number) => (Math.floor(i / 5) + 1) * FIELD_SIDE + (i % 5) + 1

/**
 * Bring a save from the 5x5 field (version 21 and older) to the 7x7 one: everything keeps its place,
 * with a new ring of overgrown patches around it. The hive's bees start their paths afresh.
 */
export function toWiderField(state: GameState) {
  if (state.plots.length !== 25) return
  const plots: (Flower | null)[] = Array.from({ length: FIELD_CELLS }, () => null)
  const unlocked = Array.from({ length: FIELD_CELLS }, () => false)
  state.plots.forEach((f, i) => { plots[widerIndex(i)] = f })
  state.unlocked.forEach((u, i) => { unlocked[widerIndex(i)] = u })
  state.plots = plots
  state.unlocked = unlocked
  for (const h of state.hives) {
    h.at = widerIndex(h.at)
    resetBees(h)
  }
}

/**
 * Bring a version 20 save to the single fixed hive (version 21). Run after toWiderField(). The hive with the most skills stays
 * and moves to the centre; whatever stood on the centre moves to the patch it left (or, for a garden
 * with no hive yet, to the first empty cleared patch, else storage, else the first empty patch,
 * cleared for it). Every other hive is taken away and its price and skills are paid back into the jar.
 * Returns the honey paid back.
 */
export function toFixedHive(state: GameState): number {
  // Long reach (one rank, 2,000 honey) became Bent paths, which costs the same for its first rank.
  for (const h of state.hives) {
    const skills = h.skills as Record<string, number | undefined>
    if (skills['long-reach']) { h.skills['bent-paths'] = 1; delete skills['long-reach'] }
  }
  const ranks = (h: Hive) => Object.values(h.skills).reduce((n, r) => n + (r ?? 0), 0)
  const hives = [...state.hives].sort((a, b) => ranks(b) - ranks(a))
  const keep = hives[0] ?? newHive(CENTRE, HIVE_FACING)
  let refund = 0
  // What the extra hives cost when they could be bought: 2,500, 25,000 and 250,000.
  const prices = [2_500, 25_000, 250_000]
  for (const [k, h] of hives.slice(1).entries()) {
    refund += prices[k] ?? 0
    for (const s of HIVE_SKILLS) for (let r = 0; r < hiveRank(h.skills, s.id); r++) refund += s.cost[r] ?? 0
  }
  const from = hives[0] ? keep.at : -1
  state.hives = [keep]
  const there = state.plots[CENTRE]
  state.plots[CENTRE] = null
  state.unlocked[CENTRE] = true
  keep.at = CENTRE
  if (there && from !== CENTRE) {
    let to = from >= 0 ? from : state.plots.findIndex((f, i) => f === null && state.unlocked[i] && i !== CENTRE)
    if (to < 0 && state.storage.length < STORAGE_SIZE) state.storage.push(there)
    else {
      if (to < 0) to = state.plots.findIndex((f, i) => f === null && i !== CENTRE)
      state.unlocked[to] = true
      state.plots[to] = there
    }
  }
  resetBees(keep)
  state.honey += refund
  return refund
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
  // Old saves still had the 5x5 field here (toWiderField() widens them afterwards).
  return { at, facing: at % 5 >= 3 ? 'left' : 'right' }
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
  if (storageFull(state)) return fail(`Your storage is full (${STORAGE_SIZE} flowers). Plant or throw one away first.`)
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
  if (state.plots[plotIndex] !== null) return fail('That plot is occupied.')
  const [flower] = state.storage.splice(idx, 1)
  state.plots[plotIndex] = flower
  return done(`Planted ${flowerName(flower)} from storage.`)
}

/** Throw away a stored flower, for nothing. */
export function discardStored(state: GameState, flowerId: number): Outcome {
  const idx = state.storage.findIndex((f) => f.id === flowerId)
  if (idx < 0) return fail('That flower is no longer in storage.')
  const [flower] = state.storage.splice(idx, 1)
  return done(`Threw away ${flowerName(flower)} from storage.`)
}

/** Cleared patches, the hive's included. */
export function unlockedCount(state: GameState): number {
  return state.unlocked.filter(Boolean).length
}

/** An overgrown patch can be cleared once a cleared patch sits directly beside it (not diagonally). */
export function canClear(state: GameState, index: number): boolean {
  return !state.unlocked[index] && orthogonalNeighbors(index).some((n) => state.unlocked[n])
}

export function unlockPlot(state: GameState, index: number): Outcome {
  if (index < 0 || index >= FIELD_CELLS) return fail('That is outside the field.')
  if (state.unlocked[index]) return fail('That patch is already cleared.')
  if (!canClear(state, index)) return fail('You can only clear a patch right next to one you already have.')
  if (state.clears < 1) return fail('Discover a new flower to earn another patch.')
  state.clears--
  state.unlocked[index] = true
  return done('Cleared a new patch of the field.')
}

/** Why an empty cleared patch can't be let grow over, or null when it can. */
export function cantRegrow(state: GameState, index: number): string | null {
  if (!state.unlocked[index]) return 'That patch is already overgrown.'
  if (isTaken(state, index)) return 'The hive stands there for good.'
  if (state.plots[index]) return 'Only an empty patch can grow over.'
  // The hive's patch is always cleared; at least one more must stay to grow anything.
  if (unlockedCount(state) - state.hives.length <= 1) return 'You need to keep at least one patch beside the hive.'
  return null
}

/**
 * Let an empty cleared patch grow over, for free, and get it back to clear somewhere else: the
 * patches discoveries earn are a budget the player can rearrange, not fixed spots.
 */
export function regrowPlot(state: GameState, index: number): Outcome {
  if (index < 0 || index >= FIELD_CELLS) return fail('That is outside the field.')
  const why = cantRegrow(state, index)
  if (why) return fail(why)
  state.unlocked[index] = false
  state.clears++
  return done('Let a patch grow over. You can clear it again somewhere else.')
}

/**
 * Buy a seed of a species already in the codex with honey, so a line of flowers pulled up is never
 * lost for good. It costs CODEX_SEED_MULT times the flower's worth; except the Common Daisy, whose
 * seeds are free (DAISY_SEED_PRICE), the garden's endless supply.
 */
/**
 * What a codex seed costs this garden (see codexSeedPrice(); Common Daisy seeds are free).
 */
export function seedPrice(_state: GameState, id: SpeciesId): number {
  return codexSeedPrice(id)
}

export function buyCodexSeed(state: GameState, id: SpeciesId): Outcome {
  if (!state.codex.includes(id)) return fail('Discover that flower first.')
  if (bagFull(state)) return fail(BAG_FULL)
  const name = species(id).name
  const price = seedPrice(state, id)
  if (state.honey < price) return fail(`A ${name} seed costs ${formatNumber(price)} honey.`)
  state.honey -= price
  state.seeds.push({ id: state.nextId++, species: id, label: `${name} seed` })
  return done(`Bought a ${name} seed.`)
}

/**
 * The safeguard against a garden with nothing left: no seed in the bag, nothing on the field, in
 * storage or in the feeder, and no way to buy a daisy seed (the daisy isn't in the codex yet, or the
 * honey is short). Then the player finds a Common Daisy seed. Returns the log line, or null.
 */
export function findLostDaisy(state: GameState): string | null {
  const hasSomething = state.seeds.length > 0 || state.plots.some(Boolean) || state.storage.length > 0 ||
    (state.feeder?.seeds.length ?? 0) > 0
  if (hasSomething) return null
  if (state.codex.includes('common-daisy') && state.honey >= seedPrice(state, 'common-daisy')) return null
  state.seeds.push({ id: state.nextId++, species: 'common-daisy', label: 'Common Daisy seed' })
  return 'Your garden was empty, but you found a Common Daisy seed in the grass.'
}

/** Throw a seed away, for nothing. */
export function discardSeed(state: GameState, seedId: number): Outcome {
  const idx = state.seeds.findIndex((s) => s.id === seedId)
  if (idx < 0) return fail('That seed is gone.')
  state.seeds.splice(idx, 1)
  return done('Threw away a seed.')
}

/**
 * Bring a version 19 save to the honey jar: its coins and every hive's own honey go into the jar,
 * and the Haggler skill (better sale prices) becomes Sweet shapes at the same rank.
 */
export function toHoneyJar(old: object): GameState {
  const { coins, ...rest } = old as { coins?: number; hives: { honey?: number }[]; skills: Record<string, number | undefined> }
  let honey = coins ?? 0
  for (const h of rest.hives) {
    honey += h.honey ?? 0
    delete h.honey
  }
  if (rest.skills.haggler) rest.skills['sweet-shapes'] = rest.skills.haggler
  delete rest.skills.haggler
  return { ...(rest as unknown as GameState), version: 20 as unknown as GameState['version'], honey }
}

/**
 * Tidy a loaded save after a hive skill was taken out of the game: the jar gets back the honey
 * paid for such skills, and seed heads lose the flags those skills set. Returns the honey refunded.
 */
export function refundRemovedHiveSkills(state: GameState): number {
  let refunded = 0
  for (const hive of state.hives) {
    const skills = hive.skills as Record<string, number | undefined>
    for (const [id, cost] of Object.entries(REMOVED_HIVE_SKILLS)) {
      if (!skills[id]) continue
      state.honey += cost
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

/** Learn the next rank of one of the feeder's skills, paid with honey. */
export function learnFeederSkill(state: GameState, id: FeederSkillId): Outcome {
  const feeder = state.feeder
  if (!feeder) return fail('Buy a bird feeder in the shop first.')
  const s = feederSkill(id)
  const cost = nextFeederRankCost(feeder.skills, id)
  if (cost === null) return fail(`${s.name} is already at its highest rank.`)
  if (!feederPrerequisiteMet(feeder.skills, id)) return fail(`Learn ${feederSkill(s.requires!.id).name} first.`)
  if (state.honey < cost) return fail(`${s.name} costs ${formatNumber(cost)} honey.`)
  state.honey -= cost
  feeder.skills[id] = feederRank(feeder.skills, id) + 1
  // A quicker mix shortens the wait already under way, never lengthens it.
  if (id === 'sweet-mix') feeder.wait = Math.min(feeder.wait, birdArrivalSeconds(feeder.skills))
  return done(`Bird feeder: learned ${s.name}${s.maxRank > 1 ? ` (rank ${feeder.skills[id]})` : ''}.`)
}

/**
 * Tidies the feeder of older saves: ones from before feeder skills have no skill list, ones from
 * before it hung on the fence a patch, and ones from before the single bird a list of birds seen.
 */
export function giveFeederSkills(state: GameState) {
  delete (state as GameState & { birdsSeen?: unknown }).birdsSeen
  if (!state.feeder) return
  state.feeder.skills ??= {}
  delete (state.feeder as Feeder & { at?: number }).at
  if (state.feeder.lastVisit) delete (state.feeder.lastVisit as { bird?: string }).bird
}
