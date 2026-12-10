// Game rules as plain functions over a plain state object.
// The Svelte store wraps this; tests can use it directly.
import {
  WILD_SPECIES, bloomAs, breed as breedSpecies, familyOf, species, type Rng, type SpeciesId,
  type Surroundings,
} from './species'
import {
  BASE_GROWTH_RATE, BEE_LEG_SECONDS, BEE_PATH_LENGTH, CAN_REFILL_SECONDS, POD_RIPEN_SECONDS, DAISY_SPREAD_SECONDS, FIELD_CELLS, FIELD_SIDE,
  HIVES, SEED_BAG_SIZE, SEED_SELL_VALUE, SHOP_SEEDS, STARTING_COINS, STORAGE_SIZE, THORN_SLOWDOWN, WATERING_CANS, breedCost,
  discoveryBonus, flowerValue, formatDuration, formatNumber, growthNeeded, plotCost, pollenPerSecond,
  type CanId, type WateringCan,
} from './economy'
import { shapeMultipliers } from './shapes'
import {
  boostPowerMult, hybridMult, nextRankCost, pointsSpent, pollenMult, prerequisiteMet, refillMult,
  saleMult, skill, sportMult, type SkillId, type SkillRanks,
} from './skills'

export interface Seed {
  id: number
  /** What the seed grows into, unless it sports when it blooms. Hidden from the player until then. */
  species: SpeciesId
  label: string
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
  /**
   * Set once a bee has pollinated it: the flower has gone to seed. It makes no pollen and gives
   * the bee none; once ripe (left = 0) it is harvested into this seed, and the patch empties.
   */
  pod?: { species: SpeciesId; label: string; left: number }
}

/** Which way the hive faces: its bee's path runs that way from it. */
export type Facing = 'right' | 'down' | 'left' | 'up'

/** The hive's bee. */
export interface Bee {
  /** Which stop of the route (see beeRoute) it is flying to. */
  stop: number
  /** Seconds until it gets there. */
  left: number
  /** The species whose pollen it carries (from the last flower it touched), if any. */
  carry: SpeciesId | null
  /** The patch that pollen came from (a flower is never pollinated with its own pollen). */
  carryFrom?: number
}

export interface GameState {
  version: 14
  coins: number
  pollen: number
  seeds: Seed[]
  /** The field, row by row (FIELD_SIDE x FIELD_SIDE). */
  plots: (Flower | null)[]
  /** Grown flowers kept off the field (at most STORAGE_SIZE). They neither grow nor make pollen. */
  storage: Flower[]
  /** Which field cells have been cleared for planting. */
  unlocked: boolean[]
  /** Species that have bloomed at least once. */
  codex: SpeciesId[]
  nextId: number
  totalBred: number
  /** Watering cans owned, with seconds left until each is refilled (0 = ready). */
  cans: Partial<Record<CanId, number>>
  /** Skill ranks learned in the skill tree. */
  skills: SkillRanks
  /** Index into HIVES of the hive owned; it caps how much pollen the garden holds. */
  hive: number
  /** Field patch the hive stands on (nothing can be planted there), and the way it faces. */
  hiveAt: number
  hiveFacing: Facing
  bee: Bee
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

/** The middle row starts cleared; the hive stands at its left end, facing right. */
export const STARTING_CELLS = [11, 12, 13]
export const STARTING_HIVE = 10

export function newGame(): GameState {
  const starter = (id: number, s: SpeciesId): Seed => ({ id, species: s, label: `${species(s).name} seed` })
  return {
    version: 14,
    coins: STARTING_COINS,
    pollen: 0,
    // Every garden starts with a single daisy; the other families are bought in the shop.
    seeds: [starter(1, 'common-daisy')],
    plots: Array.from({ length: FIELD_CELLS }, () => null),
    storage: [],
    unlocked: Array.from({ length: FIELD_CELLS }, (_, i) => STARTING_CELLS.includes(i) || i === STARTING_HIVE),
    codex: [],
    nextId: 2,
    totalBred: 0,
    cans: {},
    skills: {},
    hive: 0,
    hiveAt: STARTING_HIVE,
    hiveFacing: 'right',
    bee: { stop: 0, left: BEE_LEG_SECONDS, carry: null },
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

/** Most pollen the garden can hold with its hive. */
export const pollenCapacity = (state: GameState) => HIVES[state.hive].capacity

export const hiveFull = (state: GameState) => state.pollen >= pollenCapacity(state)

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

/** A grown flower that hasn't gone to seed: it makes pollen and counts for shapes. */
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

/** Speed (before watering) at which the flower on this patch grows. */
export function plotGrowthRate(state: GameState, index: number): number {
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
 * Pollen multiplier of each patch from family shapes. `grown` says which patches count as producing;
 * by default, the ones with a fully grown flower.
 */
export function pollenMultipliers(state: GameState, grown: boolean[] = state.plots.map(inBloom)): number[] {
  const families = state.plots.map((f, i) => (f && grown[i] ? familyOf(f.species) : null))
  return shapeMultipliers(families, FIELD_SIDE)
}

/** Pollen per second of every patch right now, shape bonuses included (0 for growing or empty patches). */
export function plotPollenRates(state: GameState): number[] {
  const mult = pollenMultipliers(state)
  return state.plots.map((f, i) => (inBloom(f) ? pollenPerSecond(f.species) * pollenMult(state.skills) * mult[i] : 0))
}

export function totalPollenRate(state: GameState): number {
  return plotPollenRates(state).reduce((a, b) => a + b, 0)
}

/** What stands around a patch right now. */
function surroundings(state: GameState, index: number): Surroundings {
  const neighbors = orthogonalNeighbors(index)
    .map((n) => state.plots[n])
    .filter((f): f is Flower => f !== null)
    .map((f) => ({ species: f.species, grown: isMature(f) }))
  return { neighbors, watered: !!state.plots[index]?.watered }
}

/**
 * Advance time by dt seconds. Exact for watering and pollen over any dt (one frame or months
 * offline): growth is capped at maturity and only the remaining time produces pollen.
 * `maxProducing` caps how many of those seconds each flower earns pollen for (used for offline
 * catch-up), while growth always uses the full dt, so long-growing flowers progress in real time.
 * Shape bonuses can switch on partway through when a flower blooms, so the time is split at
 * every bloom and each stretch pays at the multipliers in force then. (Thorns are judged at the
 * start of the step, which is exact for frames and close enough for long catch-ups.)
 * Flowers that bloom may sport (see bloomAs), and grown daisies may spread.
 * Returns the species discovered during this step.
 */
export function tick(state: GameState, dt: number, maxProducing = Infinity, rng: Rng = Math.random): Discovery[] {
  const discoveries: Discovery[] = []
  // Watering cans refill in real time, offline included.
  for (const id of Object.keys(state.cans) as CanId[]) state.cans[id] = Math.max(0, state.cans[id]! - dt)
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
    flower.species = bloomAs(flower.species, surroundings(state, i), sportMult(state.skills), rng)
    flower.growth = growthNeeded(flower.species)
    delete flower.boost
    delete flower.watered
    const found = recordBloom(state, flower.species)
    if (found) discoveries.push(found)
  }
  const base = state.plots.map((f) => (f && !f.pod ? pollenPerSecond(f.species) * pollenMult(state.skills) : 0))
  const budget = state.plots.map(() => maxProducing)
  let made = 0
  const cuts = [...new Set([0, ...grownAt.filter((t) => t > 0 && t < dt), dt])].sort((a, b) => a - b)
  for (let k = 0; k + 1 < cuts.length; k++) {
    const [from, to] = [cuts[k], cuts[k + 1]]
    const grown = grownAt.map((t) => t <= from)
    const mult = pollenMultipliers(state, grown)
    grown.forEach((g, i) => {
      if (!g) return
      const seconds = Math.min(to - from, budget[i])
      budget[i] -= seconds
      made += base[i] * mult[i] * seconds
    })
  }
  // Pollen beyond the hive's capacity is lost. (A save holding more than that keeps it until spent.)
  if (state.pollen < pollenCapacity(state)) state.pollen = Math.min(pollenCapacity(state), state.pollen + made)
  spreadDaisies(state, dt, rng)
  for (const f of state.plots) if (f?.pod) f.pod.left = Math.max(0, f.pod.left - dt)
  flyBee(state, dt, rng)
  return discoveries
}

/** Each grown daisy may seed a Common Daisy into an empty cleared patch beside it (at most one per step). */
function spreadDaisies(state: GameState, dt: number, rng: Rng) {
  const chance = 1 - Math.exp(-dt / DAISY_SPREAD_SECONDS)
  state.plots.forEach((f, i) => {
    if (!inBloom(f) || familyOf(f.species) !== 'daisy') return
    if (rng() >= chance) return
    const spots = orthogonalNeighbors(i).filter((n) => state.unlocked[n] && state.plots[n] === null && n !== state.hiveAt)
    if (!spots.length) return
    const at = spots[Math.floor(rng() * spots.length)]
    state.plots[at] = { id: state.nextId++, species: 'common-daisy', growth: 0 }
  })
}

/** A flower just bloomed: add its species to the codex and pay the bonus if it is new. */
function recordBloom(state: GameState, id: SpeciesId): Discovery | null {
  if (state.codex.includes(id)) return null
  const bonus = discoveryBonus(id)
  state.codex.push(id)
  state.coins += bonus
  return { species: id, bonus }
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

/** Upgrade to the next hive, for coins. Hives are bought in order. */
export function buyHive(state: GameState): Outcome {
  const next = HIVES[state.hive + 1]
  if (!next) return fail('You already own the biggest hive.')
  if (state.coins < next.cost) return fail(`The ${next.name} costs ${formatNumber(next.cost)} coins.`)
  state.coins -= next.cost
  state.hive++
  return done(`Bought the ${next.name}: it holds ${formatNumber(next.capacity)} pollen.`)
}

/**
 * Water a growing flower: it grows the can's power times faster until it blooms, then the can
 * needs CAN_REFILL_SECONDS to refill. A stronger can can be used on top of a weaker watering.
 */
export function water(state: GameState, plotIndex: number, id: CanId): Outcome {
  const can = WATERING_CANS.find((c) => c.id === id)
  if (!can || !(id in state.cans)) return fail('You do not own that watering can.')
  if (state.cans[id]! > 0) return fail(`The ${can.name} is still refilling.`)
  const flower = state.plots[plotIndex]
  if (!flower || growthProgress(flower) >= 1) return fail('Only growing flowers need water.')
  const power = canPower(state, can)
  if (flower.boost && flower.boost.power >= power) {
    return fail(`This flower is already watered (×${formatNumber(flower.boost.power)}). Only a stronger can helps.`)
  }
  flower.boost = { power }
  flower.watered = true
  state.cans[id] = canRefill(state)
  return done(`Watered with the ${can.name}: growing ×${formatNumber(power)} until it blooms.`)
}

export function discoveryMessage(d: Discovery): string {
  return `New discovery: ${speciesName(d.species)}! +${formatNumber(d.bonus)} coins`
}

export function plant(state: GameState, seedId: number, plotIndex: number): Outcome {
  const seedIdx = state.seeds.findIndex((s) => s.id === seedId)
  if (seedIdx < 0) return fail('That seed is gone.')
  if (!state.unlocked[plotIndex]) return fail('Clear that patch of the field first.')
  if (plotIndex === state.hiveAt) return fail('The hive stands there.')
  if (state.plots[plotIndex] !== null) return fail('That plot is occupied.')
  const [seed] = state.seeds.splice(seedIdx, 1)
  state.plots[plotIndex] = { id: seed.id, species: seed.species, growth: 0 }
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
  if (to === state.hiveAt) return fail('The hive stands there. Move the hive instead.')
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

/** True when the seed bag can't take another seed. */
export function bagFull(state: GameState): boolean {
  return state.seeds.length >= SEED_BAG_SIZE
}

const BAG_FULL = `Your seed bag is full (${SEED_BAG_SIZE} seeds). Plant or sell a seed first.`

const STEP: Record<Facing, [number, number]> = { right: [0, 1], down: [1, 0], left: [0, -1], up: [-1, 0] }
const TURN: Record<Facing, Facing> = { right: 'down', down: 'left', left: 'up', up: 'right' }

/** The patches of the bee's path, nearest the hive first (shorter where the field ends). */
export function beePath(state: GameState): number[] {
  const [dr, dc] = STEP[state.hiveFacing]
  const [r, c] = [Math.floor(state.hiveAt / FIELD_SIDE), state.hiveAt % FIELD_SIDE]
  const path: number[] = []
  for (let k = 1; k <= BEE_PATH_LENGTH; k++) {
    const [rr, cc] = [r + dr * k, c + dc * k]
    if (rr < 0 || cc < 0 || rr >= FIELD_SIDE || cc >= FIELD_SIDE) break
    path.push(rr * FIELD_SIDE + cc)
  }
  return path
}

/** Where the bee flies, stop by stop: out along the path, back the same way, and home. */
export function beeRoute(state: GameState): number[] {
  const path = beePath(state)
  return [...path, ...path.slice(0, -1).reverse(), state.hiveAt]
}

/** The patch the bee is flying to right now. */
export function beeTarget(state: GameState): number {
  const route = beeRoute(state)
  return route[state.bee.stop % route.length]
}

/** Send the bee home empty-handed to start its route afresh (after the hive moves or turns). */
function resetBee(state: GameState) {
  state.bee = { stop: 0, left: BEE_LEG_SECONDS, carry: null }
}

/**
 * The bee arrives at a patch. At the hive it drops its pollen. At a flower in bloom: if it brings
 * pollen of the same family and the hive can pay the cross, it pollinates the flower, which goes
 * to seed and gives no pollen back; otherwise it takes this flower's pollen. A flower is never
 * pollinated with its own pollen (the bee passes it twice). Empty patches, sprouts and seed heads
 * change nothing. `later` is how much of the step is left, for ripening.
 */
function beeArrives(state: GameState, at: number, later: number, rng: Rng) {
  const bee = state.bee
  if (at === state.hiveAt) {
    bee.carry = null
    delete bee.carryFrom
    return
  }
  const f = state.plots[at]
  if (!inBloom(f)) return
  const ownPollen = bee.carryFrom === at
  if (bee.carry && !ownPollen && familyOf(bee.carry) === familyOf(f.species) && state.pollen >= breedCost(f.species, bee.carry)) {
    state.pollen -= breedCost(f.species, bee.carry)
    f.pod = {
      species: breedSpecies(f.species, bee.carry, { hybridMult: hybridMult(state.skills) }, rng),
      label: `${flowerName(f)} × ${speciesName(bee.carry)}`,
      left: Math.max(0, POD_RIPEN_SECONDS - later),
    }
    bee.carry = null
    delete bee.carryFrom
    return
  }
  bee.carry = f.species
  bee.carryFrom = at
}

/** Fly the bee along its route for dt seconds, stop by stop (so offline time counts too). */
function flyBee(state: GameState, dt: number, rng: Rng) {
  const route = beeRoute(state)
  const bee = state.bee
  let time = dt
  for (let legs = 0; legs < 100_000 && bee.left <= time; legs++) {
    time -= bee.left
    beeArrives(state, route[bee.stop % route.length], time, rng)
    bee.stop = (bee.stop + 1) % route.length
    bee.left = BEE_LEG_SECONDS
  }
  bee.left -= Math.min(bee.left, time)
}

/**
 * Where an old save's hive goes: the starting spot if it is free, else the first empty cleared
 * patch, else the first empty patch (cleared for it). Facing right unless that path leaves the field.
 */
export function placeHiveForOldSave(state: Omit<GameState, 'hiveAt' | 'hiveFacing' | 'bee'>): Pick<GameState, 'hiveAt' | 'hiveFacing' | 'bee'> {
  const empty = (i: number) => state.plots[i] === null
  const at = empty(STARTING_HIVE)
    ? STARTING_HIVE
    : (state.plots.findIndex((f, i) => f === null && state.unlocked[i]) + 1 || state.plots.findIndex((f) => f === null) + 1) - 1
  state.unlocked[at] = true
  const hiveFacing: Facing = at % FIELD_SIDE >= FIELD_SIDE - 2 ? 'left' : 'right'
  return { hiveAt: at, hiveFacing, bee: { stop: 0, left: BEE_LEG_SECONDS, carry: null } }
}

/** Move the hive to an empty cleared patch. */
export function moveHive(state: GameState, to: number): Outcome {
  if (to === state.hiveAt) return fail('The hive is already there.')
  if (!state.unlocked[to]) return fail('Clear that patch of the field first.')
  if (state.plots[to]) return fail('The hive needs an empty patch.')
  state.hiveAt = to
  resetBee(state)
  return done(`Moved the ${HIVES[state.hive].name}.`)
}

/** Turn the hive a quarter turn clockwise, so its bee flies another way. */
export function turnHive(state: GameState): Outcome {
  state.hiveFacing = TURN[state.hiveFacing]
  resetBee(state)
  return done(`The hive now faces ${state.hiveFacing}.`)
}

/** Harvest a ripe seed head: its seed goes into the bag and the patch empties. */
export function harvestPod(state: GameState, index: number): Outcome {
  const f = state.plots[index]
  if (!f?.pod) return fail('Nothing has gone to seed here.')
  if (f.pod.left > 0) return fail(`The seed head is still ripening (${formatDuration(f.pod.left)}).`)
  if (bagFull(state)) return fail(BAG_FULL)
  state.seeds.push({ id: state.nextId++, species: f.pod.species, label: f.pod.label })
  state.totalBred++
  state.plots[index] = null
  return done(`Harvested a seed: ${f.pod.label}.`)
}

/** True when the storage can't take another flower. */
export function storageFull(state: GameState): boolean {
  return state.storage.length >= STORAGE_SIZE
}

/** Lift a grown flower off the field into storage. It makes no pollen until it is planted again. */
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
  if (plotIndex === state.hiveAt) return fail('The hive stands there.')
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

/** Cleared patches for growing on (the hive's patch, which is always cleared, doesn't count). */
export function unlockedCount(state: GameState): number {
  return state.unlocked.filter(Boolean).length - 1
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
