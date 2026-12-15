// Game rules as plain functions over a plain state object.
// The Svelte store wraps this; tests can use it directly.
import type { TuneRow } from './bells'
import { tunesWanted, type Stop,
  bedsFrom, isTudorSeed,
  FAMILIES, SPECIES, bloomAs, breed as breedSpecies, canBecome, family, familyOf, isBroken, species, type FamilyId, type Rng, type SpeciesId,
  type Surroundings,
} from './species'
import { DOOR_SECONDS,
  BASE_GROWTH_RATE, CATCH_REACH, MOST_PUFFS, SEED_BAG_SIZE, FIELD_CELLS, FIELD_SIDE, GOLDEN_CHANCE, GOLDEN_HONEY,
  BREAK_SECONDS, BIZARRE_ROAD, BURST_PIECES, BURST_SPREAD, SHIMMER_FILL, SHIMMER_FLOW, SHIMMER_MORE, SWIFT_SPEED, SWIFT_WORTH, FILL_SECONDS, fillTimes, FIRST_SEED_SECONDS, flowerLevel, NECTAR_SECONDS, NEW_FAMILY_CHANCE, 
  PUFF_SECONDS, PUFF_LIFE, MEADOW_SEED_LIFE, WIND_SECONDS, WIND_SHARE, STARTING_HONEY, THORN_SLOWDOWN, THORN_POLLEN, ROSES, ROSE_HOLD, FIGHT_STEP, WILD_PUFF_HONEY, WILD_PUFF_SECONDS, WILD_PUFFS_AT_ONCE,
  formatDuration, formatNumber, growthNeeded, honeyPerSecond,
} from './economy'
import { COLOURS, rays, turnsOf, type Colour, type Ray } from './light'
import { findBedsOn, shapeMultipliers, type Bed } from './shapes'
import {
  basketSize, beeCount, beeSpecies, cantLearn, cantLearnCell, cellPrice, cellsOf, combMult, hiveCell, ownedCells, buzzShare, fillSeconds, hiveRank, hiveSkill, knockChance, knockWorth, sweetMult,
  GATHERER_FULL, GATHERER_WAIT, dewSeconds, dewWorth, gathererSpeed, gathererRest, gathererCarry, gathererSweep, gustSeconds, GUST_PUFFS, GUST_LEAD, gathererCount, puffLife, rumbleSeconds, rumbleReach, rumbleWorth, seedBurst, SEED_BURST_PIECES, pullStrength, pullReach, warmthAt, spurtBoost, spurtSeconds, legSeconds, pathLength, seedRest, 
  burstChance, swiftChance, shimmerChance, shimmerSeconds, wildPuffSeconds, wildPuffsAtOnce, goldenChance, wildWorth, meadowSeeds, seedSeconds, seedMix, lastBloom,
  type HiveSkillId, type HiveSkillRanks,
} from './hives'

export interface Seed {
  id: number
  /** What the seed grows into, unless it sports when it blooms. Hidden from the player until then. */
  species: SpeciesId
  label: string
  /** The two species it was bred from (the pollinated flower, then the pollen's); missing for a pure seed. */
  parents?: [SpeciesId, SpeciesId]
}

export interface Flower {
  id: number
  species: SpeciesId
  /** Growth points so far; mature once it reaches growthNeeded. */
  growth: number
  /** A bee with Tending bees visited it while it grew (some sports need it). */
  tended?: boolean
  /** Seconds left of its growth spurt (Tending bees). Within a tick it can be below 0: that long over. */
  spurt?: number
  /** Seconds its dewdrop has been forming while it grows (Morning dew): once dewSeconds, it can be clicked. */
  dew?: number
  /**
   * Seconds since a bee last took its pollen, while in bloom (counted up to the fill time): it fills
   * for FILL_SECONDS, then it is full and waits for a bee, however long that takes.
   */
  idle?: number
  /** A bee came by while it filled (Sweet visits): its next pollen taken is worth sweetMult times. */
  sweet?: boolean
  /** An iris that bends or joins the sunbeam: how often it has been turned (see light.ts). */
  turn?: number
  /** Growing back after giving a seed (old saves only): it blooms as the same species again, without sporting. */
  regrowing?: boolean
  /** The two species its seed was bred from; missing for a pure seed (some sports need them). */
  parents?: [SpeciesId, SpeciesId]
  /** Seconds before a bee's pollen can make it seed again (seedRest), after it let a seed go. */
  resting?: number
  /** A grown tulip touching a broken one: seconds until it breaks too (see spreadBreaks). */
  breaking?: number
  /**
   * A broken tulip: the id of the tulip its break began at, and how many steps the break had come
   * from there, or from where this tulip was last moved to.
   * A Viceroy also keeps every start whose fire touched it as it broke (seen): a fire from any other
   * start breaks it again.
   */
  flame?: { from: number; road: number; seen?: number[] }
  /** A rose: petals it has left, once it lost any (missing = all of them). See fightRoses. */
  petals?: number
  /** A rose beside another in bloom: seconds until it bites. */
  bite?: number
  /** A rose in bloom: the lower, the longer it has been open. Of two that bite at once, the first open bites first. */
  opened?: number
  /** A Dog Rose that was down to its last petal. */
  low?: boolean
  /** A Red Rose that four Dog Roses ringed: the ids of those it still has to bring down. */
  duel?: number[]
  /** A Dog Rose ringed by the four other roses: seconds it still has to hold out. */
  siege?: number
  /** Grown from a Red × White seed on the ground where those two brought down a Dog Rose: it blooms as a Tudor Rose. */
  crown?: boolean
}

/**
 * A puff of pollen drifting across the field: wild pollen blown in from the meadow, or a flower's
 * that no bee came for. Click it (catchPuff), or let a gatherer bee or the hive's pull catch it,
 * and it becomes honey.
 * Positions are in patches: column, then row (a patch's centre is its column and row; -1 and
 * FIELD_SIDE are the meadow just outside the fence).
 */
/** The kinds of pollen besides plain: `bit` is a piece of a popped burst puff. */
export type PollenKind = 'burst' | 'bit' | 'swift' | 'shimmer'

export interface Puff {
  id: number
  from: [number, number]
  to: [number, number]
  /** Seconds it has drifted; it is gone at `life`. */
  age: number
  /** Seconds it lasts before it is gone (pollen: PUFF_LIFE, longer with Linger); a meadow seed: MEADOW_SEED_LIFE); missing = PUFF_SECONDS, for flowers' seeds. Its drift doesn't depend on it. */
  life?: number
  /** Blown in by a gust: it doesn't count toward how much wild pollen drifts at once. */
  gust?: true
  /** Cut short at this age, when too much pollen is drifting (MOST_PUFFS): it fades out early. */
  cut?: number
  /** How far the hive's pull has drawn it off its drift, in patches. */
  pull?: [number, number]
  honey: number
  /** A rare glinting puff of wild pollen, worth GOLDEN_HONEY. */
  golden?: boolean
  /**
   * What kind of pollen it is, if not plain: a burst puff (a click or a gatherer pops it into bits), swift pollen
   * (fast), shimmering pollen (catching it starts a shimmer).
   */
  kind?: PollenKind
  /** Seconds it takes to drift from `from` to `to`; missing = PUFF_SECONDS. */
  drift?: number
  /** The patch of the flower it came off; missing for wild pollen. */
  at?: number
  /**
   * Not pollen but a seed: blown in from the meadow (a family's Common flower), or let go by a flower
   * a bee pollinated (then `at` is its patch). Caught, it goes into the bag.
   */
  seed?: SpeciesId
  /** A pollinated flower's seed: what the bag calls it (this flower × the pollen's). */
  label?: string
  /** A pollinated flower's seed: the flower's species, then the pollen's. */
  parents?: [SpeciesId, SpeciesId]
}

/** Which way a hive faces: its first path runs that way from it. */
export type Facing = 'right' | 'down' | 'left' | 'up'

/**
 * A bee's path, drawn by the player: the patches it flies to, in order. The first is beside the
 * hive and each next one beside the one before, no patch twice, as many as the hive's paths take
 * (pathMax). If the last is beside the hive too, the bee flies straight home from it, round a loop;
 * else it flies back the way it came.
 */
export type BeePath = number[]

/** A straight line or a square loop out of a hive, as older saves (and the bot) describe a path. */
export interface ShapedPath {
  shape: 'line' | 'loop'
  way: Facing
  size?: number
  /** 1 clockwise, -1 anticlockwise. */
  turn?: 1 | -1
}

/** A bee of a hive. */
export interface Bee {
  /** The path it flies, chosen by the player (setBeePath). */
  path: BeePath
  /** Which stop of that path's route (see beeRoute) it is flying to. */
  stop: number
  /** Seconds until it gets there. */
  left: number
  /**
   * The pollen in its basket, oldest first: it takes every flower's pollen it meets and keeps the
   * newest its basket holds. What is in it at home goes into the jar.
   */
  bag?: Carried[]
  /**
   * The last flower's pollen on it, which it brings to the next flower of that family (whatever its
   * basket): left there, it may pollinate it.
   */
  dust?: Omit<Carried, 'worth'>
  /** Put to sleep by the player: it stays home and does nothing until woken. */
  asleep?: boolean
  brought?: Delivery[]
}

/** Pollen a bee or gatherer brought home, and when (GameState.clock): kept for RECENT_SECONDS (see recentPollen). */
export interface Delivery {
  at: number
  honey: number
}

/** One flower's pollen in a bee's basket. */
export interface Carried {
  species: SpeciesId
  /** The patch it came from (a flower is never pollinated with its own pollen). */
  from: number
  /** It came from a flower in a bed: from the chapter of beds on, only rich pollen can make a hybrid. */
  rich?: boolean
  /** What it makes in the jar, before the comb. */
  worth: number
}

/**
 * A gatherer bee: it flies straight to drifting pollen of any kind, catches it, and stays out until
 * its basket is nearly full (gathererCarry) or it finds no more; then it brings it home. Positions in patches, like puffs.
 */
export interface Gatherer {
  x: number
  y: number
  /** The pollen it carries (a list, from when puffs were counted; now one sum). */
  load: number[]
  /** The puff it is flying to. */
  target?: number
  /** It is on its way home to empty its basket: full, or holding too much for any pollen left out there. */
  homing?: boolean
  /** Seconds it has waited on this trip with no pollen to go after (GATHERER_WAIT at most). */
  waited?: number
  /** Seconds it still rests in the hive after bringing pollen home. */
  rest?: number
  brought?: Delivery[]
}

/** A hive on the field, with its own skill tree and bees. Its honey goes into the shared jar. */
export interface Hive {
  /** Field patch it stands on (nothing can be planted there). */
  at: number
  /** The way its first bee flies at first (later bees go round the other ways). */
  facing: Facing
  /** Ranks learned in its skill tree: how many cells of each skill it has. */
  skills: HiveSkillRanks
  /** Which cells of the comb it bought (ownedCells fills in any its ranks need from before the comb). */
  cells?: string[]
  /** Pollen its bees have brought home in all. (Its bees' species is a cell of its tree: beeSpecies.) */
  made: number
  bees: Bee[]
  /** Its gatherer bees (Gatherer bees); missing in older saves until it has some. */
  gatherers?: Gatherer[]
}

export interface GameState {
  version: 44
  /** The honey jar: every hive's bees fill it, and everything is bought with it. */
  honey: number
  seeds: Seed[]
  /** The field, row by row (FIELD_SIDE x FIELD_SIDE). */
  plots: (Flower | null)[]
  /** Species that have bloomed at least once. */
  codex: SpeciesId[]
  /** New flowers whose pop-up the player hasn't clicked away yet, oldest first. Saved, so none is ever missed. */
  unseen?: SpeciesId[]
  /** Seconds the garden has run, to tell how long ago pollen came home (missing: 0). */
  clock?: number
  /** Seconds left of a shimmer: more wild pollen, and flowers filling faster. */
  shimmer?: number
  /** Seconds to the next gust of wild pollen (Meadow gusts), counted once the hive has them. */
  nextGust?: number
  /** Seconds to the hive's next rumble (Rumbling hive), counted once it has one. */
  nextRumble?: number
  /** How many times the hive has rumbled: the field gives a little shake each time it goes up. */
  rumbles?: number
  /** Patches where a rose fell, until something is planted there: `crown` where a Red and a White Rose brought down a Dog Rose. */
  ground?: Record<number, 'fallen' | 'crown'>
  /** Families whose bed shape the player has found, by growing their flowers in it once. */
  beds?: FamilyId[]
  /** The beds standing on the field, kept so a flower stays in its bed until that bed breaks. */
  standing?: Bed[]
  nextId: number
  totalBred: number
  /** The hives on the field, in the order they were bought. */
  hives: Hive[]
  /** Pollen drifting across the field right now. */
  puffs: Puff[]
  /** Seconds until the next puff of wild pollen blows in. */
  nextPuff: number
  /** Seconds until the next seed drifts in from the meadow. */
  nextSeed: number
  /**
   * Paused by the player to plan: nothing grows, fills, drifts or flies (time away doesn't count
   * either), and drifting pollen is hidden. Flowers can still be moved and planted, bees' paths
   * changed and skills bought.
   */
  paused?: boolean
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
export function newGame(): GameState {
  return {
    version: 44,
    honey: STARTING_HONEY,
    // Every garden starts with an empty bag and the hive: the first seeds drift in from the meadow.
    seeds: [],
    plots: Array.from({ length: FIELD_CELLS }, () => null),
    codex: [],
    nextId: 1,
    totalBred: 0,
    hives: [newHive(CENTRE, HIVE_FACING)],
    puffs: [],
    nextPuff: 1,
    nextSeed: FIRST_SEED_SECONDS,
    savedAt: Date.now(),
  }
}

/** A hive of honeybees with no skills, so no bee yet. */
export function newHive(at: number, facing: Facing): Hive {
  const hive: Hive = { at, facing, skills: {}, made: 0, bees: [] }
  resetBees(hive)
  return hive
}

/** The hive standing on a patch, if any. */
export const hiveOn = (state: GameState, index: number): Hive | undefined => state.hives.find((h) => h.at === index)
export const isHive = (state: GameState, index: number) => state.hives.some((h) => h.at === index)
/** A hive stands on this patch, so nothing can be planted there. */
export const isTaken = (state: GameState, index: number) => isHive(state, index)
/** The first empty patch with nothing standing on it, or -1. */
export const firstFreePatch = (state: GameState) => state.plots.findIndex((f, i) => f === null && !isTaken(state, i))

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

/** A grown flower: it makes pollen and counts for shapes (pollinated or not). */
export function inBloom(f: Flower | null): f is Flower {
  return isMature(f)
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

/** True when a grown rose stands beside a non-rose on this patch: it grows slower and gives less pollen. */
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
  return BASE_GROWTH_RATE * (underThorns(state, index) ? 1 - THORN_SLOWDOWN : 1) * plotWarmth(state, index)
}

/**
 * How much faster a patch's flower grows and fills with pollen for the first hive's warmth (Warm
 * hive): 1 off the warm ground.
 */
export function plotWarmth(state: GameState, index: number): number {
  const hive = state.hives[0]
  if (!hive) return 1
  const d = Math.max(
    Math.abs(Math.floor(index / FIELD_SIDE) - Math.floor(hive.at / FIELD_SIDE)),
    Math.abs((index % FIELD_SIDE) - (hive.at % FIELD_SIDE)),
  )
  return warmthAt(hive, d)
}

/** Seconds until a flower blooms at the given base rate (bee visits not counted); 0 once grown. */
export function timeToBloom(f: Flower, rate = BASE_GROWTH_RATE): number {
  const need = (growthNeeded(f.species) - f.growth) / rate
  return need <= 0 ? 0 : need
}

/** Seconds until the flower on a patch blooms: with warmth, thorns, and the growth spurts its bees give it as they fly now. */
export function plotTimeToBloom(state: GameState, index: number): number {
  return state.plots[index] ? growthStats(state, index).bloom : 0
}

/**
 * How far short of grown a growth spurt stops: a share of the growth, as a late flower needs so much
 * that a small number taken off it would be lost in rounding.
 */
const almostGrown = (id: SpeciesId) => Math.max(1e-6, growthNeeded(id) * 1e-14)

/** Grow a flower for dt seconds at a base rate (it must not reach maturity). */
function grow(f: Flower, dt: number, rate: number) {
  f.growth += rate * dt
}

/**
 * Honey multiplier of each patch from family shapes. `grown` says which patches count as producing;
 * by default, the ones with a fully grown flower.
 */
export function honeyMultipliers(state: GameState, grown: boolean[] = state.plots.map(inBloom)): number[] {
  return shapeMultipliers(bedFamilies(state, grown), FIELD_SIDE, state.standing)
}

/** The family of each flower in bloom (which can stand in a bed), or null; all null until the chapter of beds (bedsOpen). */
const bedFamilies = (state: GameState, grown: boolean[] = state.plots.map(inBloom)) => {
  const beds = bedsOpen(state)
  return state.plots.map((f, i) => (beds && f && grown[i] ? familyOf(f.species) : null))
}

/** The beds on the field now: those that stood stay while whole, and new ones form from free flowers. */
export const bedsOn = (state: GameState): Bed[] => findBedsOn(bedFamilies(state), FIELD_SIDE, state.standing)

/** Honey one bee visit collects from every patch right now, shape bonuses included (0 unless in bloom). */
export function plotNectar(state: GameState): number[] {
  const mult = honeyMultipliers(state)
  return state.plots.map((f, i) => (inBloom(f) ? honeyPerSecond(f.species) * mult[i] * NECTAR_SECONDS * (underThorns(state, i) ? 1 - THORN_POLLEN : 1) : 0))
}

/** What stands around a patch right now. */
/** The sunlight on the field: every ray of it, through the flowers in bloom. */
export const sunlight = (state: GameState): Ray[] =>
  rays(state.plots.map((f, i) => (isHive(state, i) ? 'wall' : f && isMature(f) ? f : null)), FIELD_SIDE)

/**
 * The colours a bee takes on at each lit patch: those of the light passing through. A patch where a
 * flower changes the light's colour gives none, and neither does white light.
 */
export function dyeAt(state: GameState): Map<number, Colour[]> {
  const light = sunlight(state)
  const changed = new Set(light.filter((r) => r.out.length && r.outColours.join() !== r.colours.join()).map((r) => r.at))
  const out = new Map<number, Colour[]>()
  for (const r of light) {
    if (changed.has(r.at) || !r.colours.length) continue
    const here = [...(out.get(r.at) ?? []), ...r.colours]
    out.set(r.at, COLOURS.filter((c) => here.includes(c)))
  }
  return out
}

/**
 * The colours a bee wears as it arrives at each stop of its route (see beeRoute): those of the last
 * coloured light it flew through since it left home. It visits a flower before that patch's own
 * light colours it. Worked out from the garden as it stands, so nothing is remembered.
 */
export function beeColours(state: GameState, hive: Hive, bee: Bee, dye: Map<number, Colour[]>): Colour[][] {
  let worn: Colour[] = []
  return beeRoute(state, hive, bee).map((at) => {
    const arriving = worn
    worn = dye.get(at) ?? worn
    return arriving
  })
}

/** For each bee that flies over a patch, every set of colours it brings there as its path and the light are now. */
function beeColoursAt(state: GameState, index: number): Colour[][][] {
  const dye = dyeAt(state)
  return state.hives.flatMap((hive) => hive.bees.filter((bee) => !bee.asleep).map((bee) => {
    const route = beeRoute(state, hive, bee)
    return beeColours(state, hive, bee, dye).filter((_, k) => route[k] === index)
  })).filter((visits) => visits.length)
}

/** Turn an iris in bloom that bends or joins the light to its next way. True if it turned. */
export function turnIris(state: GameState, index: number): boolean {
  const f = state.plots[index]
  const ways = f && isMature(f) ? turnsOf(f.species) : 0
  if (!f || !ways) return false
  f.turn = ((f.turn ?? 0) + 1) % ways
  return true
}

function surroundings(state: GameState, index: number): Surroundings {
  const neighbors = orthogonalNeighbors(index)
    .map((n) => state.plots[n])
    .filter((f): f is Flower => f !== null)
    .map((f) => ({ species: f.species, grown: isMature(f) }))
  // Its sides clockwise from above; the fence counts as nothing.
  const [row, col] = [Math.floor(index / FIELD_SIDE), index % FIELD_SIDE]
  const side = (r: number, c: number) => {
    const f = r >= 0 && r < FIELD_SIDE && c >= 0 && c < FIELD_SIDE ? state.plots[r * FIELD_SIDE + c] : null
    return f ? { species: f.species, grown: isMature(f) } : null
  }
  const sides: Surroundings['sides'] = [side(row - 1, col), side(row, col + 1), side(row + 1, col), side(row, col - 1)]
  const look = (dr: number, dc: number) => {
    const [r, c] = [row + dr, col + dc]
    return r >= 0 && r < FIELD_SIDE && c >= 0 && c < FIELD_SIDE ? side(r, c) : undefined
  }
  const parents = state.plots[index]?.parents
  const light = () => sunlight(state).filter((r) => r.at === index)
  const bees = () => beeColoursAt(state, index)
  const flights = () => state.hives.flatMap((hive) => hive.bees.flatMap((bee, k) => bee.asleep ? [] : [{ bee, key: `${hive.at}-${k}` }])
    .map(({ bee, key }) => ({ key, home: hive.at, stops: beeFlight(state, hive, bee) }))).filter((x) => x.stops.some((y) => y.at === index))
  return { neighbors, sides, field: { row, col, size: FIELD_SIDE, look }, light, bees, flights, tended: !!state.plots[index]?.tended, ...(parents ? { parents } : {}) }
}

/** The tunes the seed growing on a patch waits for, filled by the bees' visits that `came` (see tunesWanted); undefined if it waits for none. */
export function tuneSlots(state: GameState, index: number, came: (bee: string, stop: number) => boolean): TuneRow[] | undefined {
  const f = state.plots[index]
  if (!f || f.regrowing || growthProgress(f) >= 1 || familyOf(f.species) !== 'bell' || !state.codex.includes(f.species)) return undefined
  return tunesWanted(f.species, surroundings(state, index), came)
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
  if (state.paused) return discoveries
  state.clock = (state.clock ?? 0) + dt
  const rates = state.plots.map((_, i) => plotGrowthRate(state, i))
  const boost = state.hives[0] ? spurtBoost(state.hives[0]) : 0
  // Grow everything; note when (seconds into dt) each flower is grown. Infinity = still growing.
  const grownAt = state.plots.map((flower, i) => {
    if (!flower) return Infinity
    if (flower.growth >= growthNeeded(flower.species)) return 0
    if (flower.spurt !== undefined) {
      spurtGrowth(flower, Math.min(flower.spurt, dt), boost * rates[i])
      flower.spurt -= dt
    }
    // As good as grown, it blooms now: a late flower's last bit of plain growing would be lost in rounding.
    const ready = rates[i] > 0 && growthNeeded(flower.species) - flower.growth <= 2 * almostGrown(flower.species)
    const timeLeft = ready ? Math.min(dt, timeToBloom(flower, rates[i])) : timeToBloom(flower, rates[i])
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
    // bird's Dog Rose can't turn white before you've had one, a tended Moth Orchid stays one).
    if (!flower.regrowing && state.codex.includes(flower.species)) flower.species = bloomAs(flower.species, surroundings(state, i))
    if (flower.crown) flower.species = 'tudor-rose'
    delete flower.crown
    flower.growth = growthNeeded(flower.species)
    delete flower.tended
    delete flower.spurt
    delete flower.dew
    delete flower.regrowing
    const found = recordBloom(state, flower.species)
    if (found) discoveries.push(found)
  }
  formDew(state, dt)
  spreadBreaks(state, dt, discoveries)
  fightRoses(state, dt, rng, discoveries)
  findBeds(state)
  for (const f of state.plots) {
    if (f?.resting === undefined) continue
    f.resting -= dt
    if (f.resting <= 0) delete f.resting
  }
  drift(state, dt, rng)
  const flying = Math.min(dt, maxProducing)
  flyBees(state, flying, rng)
  for (const f of state.plots) if (f?.spurt !== undefined && f.spurt <= 0) delete f.spurt
  fillFlowers(state, dt, grownAt, rng)
  rumble(state, dt, rng)
  thinPuffs(state)
  moveAir(state, dt)
  if (state.shimmer !== undefined) {
    state.shimmer -= dt
    if (state.shimmer <= 0) delete state.shimmer
  }
  return discoveries
}

/** A broken tulip's flame; one from before flames were kept began where it stands. */
const flameOf = (f: Flower) => f.flame ?? { from: f.id, road: 0 }

/** The grown broken tulips right beside a patch, with their flames. */
function flamesBeside(state: GameState, at: number) {
  return orthogonalNeighbors(at).flatMap((n) => {
    const f = state.plots[n]
    return isMature(f) && isBroken(f.species) ? [{ n, f, flame: flameOf(f) }] : []
  })
}

/** Grown broken tulips right beside a patch. */
export const brokenBeside = (state: GameState, at: number) => flamesBeside(state, at).length

/**
 * Whether the break is reaching the tulip on a patch: a grown unbroken tulip touching a broken one,
 * or a Viceroy touching a fire from a start that hadn't touched it when it broke (it breaks twice).
 */
function catching(state: GameState, at: number): boolean {
  const f = state.plots[at]
  if (!isMature(f) || familyOf(f.species) !== 'tulip') return false
  const by = flamesBeside(state, at)
  if (!isBroken(f.species)) return by.length > 0
  const seen = flameOf(f).seen ?? [flameOf(f).from]
  return f.species === 'viceroy-tulip' && by.some((x) => !seen.includes(x.flame.from))
}

/** The broken tulips whose fire is reaching the tulip on a patch, from left to right. */
export function firesReaching(state: GameState, at: number): SpeciesId[] {
  if (!catching(state, at)) return []
  const f = state.plots[at]!
  const seen = isBroken(f.species) ? flameOf(f).seen ?? [flameOf(f).from] : []
  return flamesBeside(state, at)
    .filter((x) => !seen.includes(x.flame.from))
    .sort((a, b) => (a.n % FIELD_SIDE) - (b.n % FIELD_SIDE) || a.n - b.n)
    .map((x) => x.f.species)
}

/**
 * What a tulip breaks into, judged by the broken tulips touching it when its break comes, and the
 * flame it carries on. A Viceroy breaks a second time, into Semper Augustus. Otherwise a gold flame
 * and a red one make a Viceroy, any two flames a Zomerschoon; else it takes the flame that reached
 * it: gold stays gold, and a red flame turns gold once it has come BIZARRE_ROAD steps from where it
 * began.
 */
export function breakInto(state: GameState, at: number): { species: SpeciesId; flame: { from: number; road: number; seen?: number[] } } {
  const by = flamesBeside(state, at)
  const first = by.reduce((x, y) => (y.flame.road < x.flame.road ? y : x))
  const flame = { from: first.flame.from, road: first.flame.road + 1 }
  const gold = (x: (typeof by)[number]) => x.f.species === 'bizarre-tulip'
  if (state.plots[at]!.species === 'viceroy-tulip') return { species: 'semper-augustus', flame }
  if (by.some(gold) && by.some((x) => !gold(x))) return { species: 'viceroy-tulip', flame: { ...flame, seen: [...new Set(by.map((x) => x.flame.from))] } }
  const species: SpeciesId =
    by.length >= 2 ? 'zomerschoon'
    : gold(first) || flame.road >= BIZARRE_ROAD ? 'bizarre-tulip'
    : 'rembrandt-tulip'
  return { species, flame }
}

/**
 * The break flows, over dt seconds, exactly: a grown tulip touching a broken one breaks
 * BREAK_SECONDS later (its countdown starts when the first broken one touches it, and stops if none
 * does any more; a Viceroy the same with a new fire, see catching), into what breakInto says, and passes it on the same way. Anything but a grown
 * tulip stops it. A tulip that broke as it bloomed (hemmed in) starts a break of its own.
 */
function spreadBreaks(state: GameState, dt: number, discoveries: Discovery[]) {
  let left = dt
  for (;;) {
    state.plots.forEach((f, i) => {
      if (!f) return
      if (isMature(f) && isBroken(f.species)) f.flame ??= { from: f.id, road: 0 }
      if (!catching(state, i)) delete f.breaking
      else f.breaking ??= BREAK_SECONDS
    })
    const next = Math.min(...state.plots.map((f) => f?.breaking ?? Infinity))
    const step = Math.min(next, left)
    for (const f of state.plots) if (f?.breaking !== undefined) f.breaking -= step
    left -= step
    if (next > step || next === Infinity) return
    // Those due break together: each judged by the broken tulips touching it now.
    const due = state.plots.flatMap((f, i) => (f?.breaking !== undefined && f.breaking <= 1e-9 ? [i] : []))
    const into = due.map((i) => breakInto(state, i))
    due.forEach((i, k) => {
      const f = state.plots[i]!
      f.species = into[k].species
      f.flame = into[k].flame
      f.growth = growthNeeded(f.species)
      delete f.breaking
      const found = recordBloom(state, f.species)
      if (found) discoveries.push(found)
    })
  }
}

/** A rose in bloom: it bites, and is bitten. */
const fights = (f: Flower | null): f is Flower => isMature(f) && !!ROSES[f.species]
/** The roses in bloom beside a rose in bloom, which it fights. */
export const foesOf = (state: GameState, at: number): number[] =>
  fights(state.plots[at]) ? orthogonalNeighbors(at).filter((n) => fights(state.plots[n])) : []
/** Petals a rose has in all, and left; 0 for other flowers. */
export const allPetals = (f: Flower) => ROSES[f.species]?.petals ?? 0
export const petalsLeft = (f: Flower) => f.petals ?? allPetals(f)

/** A bee's visit gives a wounded rose a petal back. */
function heal(f: Flower) {
  if (f.petals !== undefined && ++f.petals >= allPetals(f)) delete f.petals
}

/** A rose comes out of a fight as another, wounds and all unless `whole`. */
function turnRose(state: GameState, f: Flower, id: SpeciesId, whole: boolean, discoveries: Discovery[]) {
  f.species = id
  f.growth = growthNeeded(id)
  if (whole || (f.petals ?? Infinity) >= allPetals(f)) delete f.petals
  delete f.low
  delete f.duel
  delete f.siege
  delete f.bite
  const found = recordBloom(state, id)
  if (found) discoveries.push(found)
}

/** The four a Dog Rose has to hold out against to turn blue. */
const SIEGE: SpeciesId[] = ['red-rose', 'white-rose', 'tudor-rose', 'black-baccara']

/** What a rose's neighbours make of it now: whom it fights, and whether it is ringed. */
function rouse(state: GameState, at: number, discoveries: Discovery[]) {
  const f = state.plots[at]!
  f.opened ??= state.nextId++
  const foes = foesOf(state, at).map((n) => state.plots[n]!)
  // Healed from its last petal: white. (Not while ringed on all sides: it fights another fight there.)
  if (f.species === 'dog-rose' && f.low && f.petals === undefined && foes.length < 4) turnRose(state, f, 'white-rose', true, discoveries)
  if (!foes.length) delete f.bite
  else f.bite ??= ROSES[f.species]!.bite
  // A Red Rose ringed by four Dog Roses has to bring down those four: one that gets away ends it.
  if (f.duel?.some((id) => !foes.some((x) => x.id === id))) delete f.duel
  if (f.species === 'red-rose' && !f.duel && foes.length === 4 && foes.every((x) => x.species === 'dog-rose')) f.duel = foes.map((x) => x.id)
  if (f.species === 'dog-rose' && SIEGE.every((id) => foes.some((x) => x.species === id))) f.siege ??= ROSE_HOLD
  else delete f.siege
}

/** The rose on a patch loses its last petal to the one on `by`. */
function fall(state: GameState, at: number, by: number, rng: Rng, discoveries: Discovery[]) {
  const f = state.plots[at]!
  const winner = state.plots[by]!
  const worth = pollenWorth(state, at)
  // Between a Red and a White Rose, on two opposite sides.
  const [row, col] = [Math.floor(at / FIELD_SIDE), at % FIELD_SIDE]
  const on = (r: number, c: number) => (r >= 0 && c >= 0 && r < FIELD_SIDE && c < FIELD_SIDE && fights(state.plots[r * FIELD_SIDE + c]) ? state.plots[r * FIELD_SIDE + c]!.species : undefined)
  const between = [[on(row - 1, col), on(row + 1, col)], [on(row, col - 1), on(row, col + 1)]]
    .some((pair) => pair.includes('red-rose') && pair.includes('white-rose'))
  state.plots[at] = null
  state.ground = { ...state.ground, [at]: f.species === 'dog-rose' && between ? 'crown' : 'fallen' }
  if (worth > 0) scatter(state, patchSpot(at), worth / BURST_PIECES, BURST_PIECES, 0, f.id)
  if (winner.species === 'dog-rose') turnRose(state, winner, 'red-rose', false, discoveries)
  else if (winner.duel?.includes(f.id)) {
    winner.duel = winner.duel.filter((id) => id !== f.id)
    if (!winner.duel.length) turnRose(state, winner, 'black-baccara', true, discoveries)
  }
}

/**
 * Roses in bloom side by side fight, over dt seconds, exactly: each bites every so often (ROSES),
 * taking a petal off every rose beside it, and one with none left falls. What comes out of it:
 * - a Dog Rose that brings down another rose turns red;
 * - one healed by bees from its last petal to its first turns white;
 * - a Red Rose that brings down the four Dog Roses ringing it turns black;
 * - a Dog Rose ringed by one of each other rose, still standing after ROSE_HOLD seconds, turns blue.
 */
function fightRoses(state: GameState, dt: number, rng: Rng, discoveries: Discovery[]) {
  if (dt > FIGHT_STEP) return
  let left = dt
  for (;;) {
    const roses = state.plots.flatMap((f, i) => (fights(f) ? [i] : []))
    for (const i of roses) rouse(state, i, discoveries)
    const next = Math.min(...roses.map((i) => Math.min(state.plots[i]!.bite ?? Infinity, state.plots[i]!.siege ?? Infinity)))
    const step = Math.min(next, left)
    for (const i of roses) {
      const f = state.plots[i]!
      if (f.bite !== undefined) f.bite -= step
      if (f.siege !== undefined) f.siege -= step
    }
    left -= step
    if (next > step || next === Infinity) return
    for (const i of roses) if ((state.plots[i]!.siege ?? 1) <= 1e-9) turnRose(state, state.plots[i]!, 'blue-rose', true, discoveries)
    const biting = roses.filter((i) => (state.plots[i]!.bite ?? 1) <= 1e-9).sort((a, b) => state.plots[a]!.opened! - state.plots[b]!.opened!)
    for (const i of biting) {
      const f = state.plots[i]
      if (!f) continue // brought down by one that bit first
      delete f.bite
      for (const n of foesOf(state, i)) {
        const foe = state.plots[n]!
        foe.petals = petalsLeft(foe) - 1
        if (foe.petals <= 0) fall(state, n, i, rng, discoveries)
        else if (foe.petals === 1 && foe.species === 'dog-rose') foe.low = true
      }
    }
  }
}

/** A flower just bloomed: add its species to the codex if it is new. */
function recordBloom(state: GameState, id: SpeciesId): Discovery | null {
  if (state.codex.includes(id)) return null
  state.codex.push(id)
  state.unseen = [...(state.unseen ?? []), id]
  // Unknown seeds of it in the bag get their name now.
  for (const seed of state.seeds) if (!seed.parents && seed.species === id) seed.label = driftingSeedLabel(state, id)
  return { species: id }
}

/** The player clicked the oldest new flower's pop-up away. */
export function seeDiscovery(state: GameState) {
  state.unseen = state.unseen?.slice(1)
  if (!state.unseen?.length) delete state.unseen
}

/** A drifting seed is unknown until its flower has bloomed once; then it carries its name. */
export const driftingSeedLabel = (state: GameState, id: SpeciesId) => (state.codex.includes(id) ? `${speciesName(id)} seed` : 'Unknown seed')

/** Whether every flower of a family has been found: its chapter is finished. */
const chapterDone = (state: GameState, f: FamilyId) => SPECIES.every((x) => x.family !== f || state.codex.includes(x.id))

/** The chapter being played: the first with a flower still to find (the last one, once all are found). */
export const currentChapter = (state: GameState): FamilyId => (FAMILIES.find((f) => !chapterDone(state, f.id)) ?? FAMILIES[FAMILIES.length - 1]).id

/** Whether flowers form beds in their family's shape: from the chapter that brings them on (BED_CHAPTER). */
export const bedsOpen = (state: GameState) => bedsFrom(currentChapter(state))

/**
 * Families whose seeds drift in: daisies from the start, and every family whose Common flower has
 * bloomed. A chapter opens only when all before it are finished, whatever grows in the garden.
 */
export const seedFamilies = (state: GameState): FamilyId[] =>
  FAMILIES.slice(0, FAMILIES.findIndex((f) => f.id === currentChapter(state)) + 1).map((f) => f.id)
    .filter((f, k) => k === 0 || state.codex.some((x) => familyOf(x) === f && species(x).tier === 1))

/**
 * Share of drifting seeds that belong to the next family not yet found: none until every flower of
 * the chapters before it is found. Then its seed comes for certain, unless one is already drifting,
 * in your hand or growing: from then on only NEW_FAMILY_CHANCE, until it blooms.
 */
export function newFamilyChance(state: GameState): { family: FamilyId; chance: number } | null {
  const have = seedFamilies(state)
  const next = FAMILIES.find((f) => !have.includes(f.id))?.id
  if (!next) return null
  if (currentChapter(state) !== next) return { family: next, chance: 0 }
  const isNext = (x?: { seed?: SpeciesId; species?: SpeciesId } | null) => !!x && familyOf((x.seed ?? x.species)!) === next
  const here = state.puffs.some((p) => p.seed && isNext(p)) || state.seeds.some(isNext) || state.plots.some(isNext)
  return { family: next, chance: here ? NEW_FAMILY_CHANCE : 1 }
}

/**
 * Flowers Mixed seeds bring: in each family you have, those found past its Common ones, all but the
 * furthest (that one you still make yourself). Broken tulips set no seed.
 */
export const mixedSeeds = (state: GameState): SpeciesId[] =>
  seedFamilies(state).flatMap((f) =>
    SPECIES.filter((x) => x.family === f && state.codex.includes(x.id)).slice(0, -1)
      .filter((x) => x.tier > 1 && !isBroken(x.id)).map((x) => x.id))

/**
 * The seed the wind brings next: a Common flower of a family you have, with Mixed seeds sometimes
 * another you have found, or now and then a Common one of the next family.
 */
function driftingSeed(state: GameState, rng: Rng): SpeciesId {
  const next = newFamilyChance(state)
  const have = seedFamilies(state)
  const isNew = !!next && rng() < next.chance
  const mix = state.hives[0] ? seedMix(state.hives[0]) : 0
  const others = mix && !isNew ? mixedSeeds(state) : []
  const fam = isNew ? next.family : have[Math.floor(rng() * have.length) % have.length]
  const seeds = others.length && rng() < mix ? others : wildSeeds(fam)
  return seeds[Math.floor(rng() * seeds.length) % seeds.length]
}

/** The flowers to find next: in each family you have, the first not in the codex yet. */
export const nextFlowers = (state: GameState): SpeciesId[] =>
  seedFamilies(state).flatMap((f) => SPECIES.find((x) => x.family === f && !state.codex.includes(x.id))?.id ?? [])

/**
 * True for a drifting seed worth catching for a discovery, which glows: its flower is new, or grown
 * in the right place it can become one of the flowers to find next.
 */
export const seedUseful = (state: GameState, p: Puff): boolean =>
  !!p.seed && (!state.codex.includes(p.seed) || nextFlowers(state).some((to) => canBecome(p.seed!, p.parents, to)))

export function discoveryMessage(d: Discovery): string {
  return `New discovery: ${speciesName(d.species)}!`
}

/** Pollen for the next cell of one of a hive's skills: the first it could learn (else its first not had). */
export function nextPrice(hive: Hive, id: HiveSkillId): number {
  const have = ownedCells(hive)
  const free = cellsOf(id).filter((c) => !have.has(c.id))
  return cellPrice(free.find((c) => !cantLearnCell(hive, c.id)) ?? free[0] ?? cellsOf(id).at(-1)!)
}

/** Buy a cell of a hive's comb with pollen from the jar: one more rank of its skill. */
export function learnHiveCell(state: GameState, at: number, cellId: string): Outcome {
  const hive = hiveOn(state, at)
  if (!hive) return fail('There is no hive there.')
  const why = cantLearnCell(hive, cellId)
  if (why) return fail(why)
  const id = hiveCell(cellId)!.skill
  const s = hiveSkill(id)
  const price = cellPrice(hiveCell(cellId)!)
  if (state.honey < price) return fail(`${s.name} takes ${formatNumber(price)} pollen.`)
  state.honey -= price
  hive.cells = [...ownedCells(hive), cellId]
  hive.skills[id] = hiveRank(hive.skills, id) + 1
  // The meadow's first seed comes soon after the hive learns to draw it in.
  if (id === 'wild-seeds' && hive === state.hives[0]) state.nextSeed = FIRST_SEED_SECONDS
  // New paths and bees start afresh from the hive.
  if (s.spoke === 'lines' || beeCount(hive) !== hive.bees.length) resetBees(hive)
  return done(`The hive learned ${s.name}${s.maxRank > 1 ? ` (${hive.skills[id]} of ${s.maxRank})` : ''}.`)
}

/** Buy one more cell of a skill: the first of its cells (from the hive out) that can be learned. */
export function learnHiveSkill(state: GameState, at: number, id: HiveSkillId): Outcome {
  const hive = hiveOn(state, at)
  if (!hive) return fail('There is no hive there.')
  const why = cantLearn(hive, id)
  if (why) return fail(why)
  const cell = cellsOf(id).find((c) => !cantLearnCell(hive, c.id))!
  return learnHiveCell(state, at, cell.id)
}


/** Wild seeds of a family: its Common species, in the order SPECIES lists them. */
export const wildSeeds = (fam: FamilyId): SpeciesId[] => SPECIES.filter((x) => x.family === fam && x.tier === 1).map((x) => x.id)

/** Put bee k of a hive to sleep (it flies home and stays), or wake it. */
export function setBeeAsleep(state: GameState, at: number, k: number, asleep: boolean): Outcome {
  const hive = hiveOn(state, at)
  if (!hive) return fail('There is no hive there.')
  const bee = hive.bees[k]
  if (!bee) return fail('That hive has no such bee.')
  if (!!bee.asleep === asleep) return fail(`Bee ${k + 1} is already ${asleep ? 'asleep' : 'awake'}.`)
  bee.stop = 0
  bee.left = legSeconds(hive)
  dropPollen(bee)
  if (asleep) bee.asleep = true
  else delete bee.asleep
  return done(asleep ? `Bee ${k + 1} is asleep in the hive.` : `Bee ${k + 1} is awake and flies its path again.`)
}

export function plant(state: GameState, seedId: number, plotIndex: number): Outcome {
  const seedIdx = state.seeds.findIndex((s) => s.id === seedId)
  if (seedIdx < 0) return fail('That seed is gone.')
  if (isHive(state, plotIndex)) return fail('A hive stands there.')
  if (state.plots[plotIndex] !== null) return fail('That plot is occupied.')
  const [seed] = state.seeds.splice(seedIdx, 1)
  const crown = state.ground?.[plotIndex] === 'crown' && isTudorSeed(seed.parents)
  state.plots[plotIndex] = { id: seed.id, species: seed.species, growth: 0, ...(seed.parents ? { parents: seed.parents } : {}), ...(crown ? { crown } : {}) }
  if (state.ground) {
    const { [plotIndex]: _, ...rest } = state.ground
    if (Object.keys(rest).length) state.ground = rest
    else delete state.ground
  }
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
  if (isTaken(state, to)) return fail('The hive stands there.')
  const other = state.plots[to]
  state.plots[to] = flower
  state.plots[from] = other
  // A growth spurt belongs to the patch it was given on: moving ends it.
  delete flower.spurt
  if (other) delete other.spurt
  // A break's road is walked from tulip to tulip, not carried: a broken tulip moved starts its road
  // over. Whose fire it is stays, so moving one never makes a new fire.
  for (const f of [flower, other]) if (f?.flame) f.flame.road = 0
  const name = isMature(flower) ? flowerName(flower) : 'Sprout'
  return done(other ? `Swapped ${name} with ${isMature(other) ? flowerName(other) : 'a sprout'}.` : `Replanted ${name}.`)
}

/** Pollen a flower would burst into, pulled up now: some times its full pollen once the hive has Last bloom. */
export function pullWorth(state: GameState, at: number): number {
  const hive = state.hives[0]
  return hive ? pollenWorth(state, at) * lastBloom(hive) : 0
}

/**
 * A grown flower pulled up showers the flowers beside it (all round it at Make room's second rank)
 * with its pollen: those of its level or lower fill up, and it pollinates those of its family as a
 * bee would.
 */
function shower(state: GameState, hive: Hive, from: number, flower: Flower, rich: boolean, rng: Rng) {
  const rank = hiveRank(hive.skills, 'make-room')
  if (!rank) return
  const [row, col] = [Math.floor(from / FIELD_SIDE), from % FIELD_SIDE]
  const paths = onBeePaths(state)
  state.plots.forEach((f, i) => {
    const [dr, dc] = [Math.abs(Math.floor(i / FIELD_SIDE) - row), Math.abs((i % FIELD_SIDE) - col)]
    if (!inBloom(f) || Math.max(dr, dc) !== 1 || (rank === 1 && dr + dc > 1)) return
    if (flowerLevel(f.species) <= flowerLevel(flower.species)) f.idle = Math.max(f.idle ?? 0, plotFill(state, i, paths))
    pollinate(state, hive, f, i, { species: flower.species, from, ...(rich ? { rich: true } : {}) }, 0, rng)
  })
}

/**
 * Pull up a flower, grown or not, for good. With Last bloom a grown one bursts into puffs of pollen
 * as it goes, for you to catch; with Make room it showers its neighbours too.
 */
export function digUp(state: GameState, plotIndex: number, rng: Rng = Math.random): Outcome {
  const flower = state.plots[plotIndex]
  if (!flower) return fail('There is nothing growing there.')
  const worth = pullWorth(state, plotIndex) // (read while its bed still stands)
  const hive = state.hives[0] as Hive | undefined
  const rich = inBed(state)[plotIndex]
  const bloomed = inBloom(flower)
  state.plots[plotIndex] = null
  if (hive && bloomed) shower(state, hive, plotIndex, flower, rich, rng)
  if (worth > 0) scatter(state, patchSpot(plotIndex), worth / BURST_PIECES, BURST_PIECES, 0, flower.id)
  const grown = isMature(flower as Flower | null) // (no narrowing: it is a Flower either way)
  return done(`Pulled up the ${grown || flower.regrowing ? flowerName(flower) : `${family(familyOf(flower.species)).one.toLowerCase()} sprout`}.`)
}

/** True when the seed bag can't take another seed. */
export function bagFull(state: GameState): boolean {
  return state.seeds.length >= bagSize(state)
}

/** Spaces in the seed bag. */
export const bagSize = (_state: GameState) => SEED_BAG_SIZE



/** "a" or "an" before a name: an Oxeye Daisy seed, a Gerbera seed. */
export const aSeed = (name: string) => `${/^[AEIOU]/i.test(name) ? 'an' : 'a'} ${name} seed`

const STEP: Record<Facing, [number, number]> = { right: [0, 1], down: [1, 0], left: [0, -1], up: [-1, 0] }
const TURN: Record<Facing, Facing> = { right: 'down', down: 'left', left: 'up', up: 'right' }
const BACK: Record<Facing, Facing> = { right: 'left', down: 'up', left: 'right', up: 'down' }

/** The most patches a hive's bees' paths take. */
export const pathMax = (hive: Hive): number => pathLength(hive)

/** Whether two patches are side by side (not corner to corner). */
export function besidePatch(a: number, b: number): boolean {
  return Math.abs(Math.floor(a / FIELD_SIDE) - Math.floor(b / FIELD_SIDE)) + Math.abs((a % FIELD_SIDE) - (b % FIELD_SIDE)) === 1
}

/**
 * The doors open on the field: each patch of a pair of lilies to its twin's. Two lilies of a kind in
 * bloom are one place to a bee; of more, the two oldest.
 */
export function doorsOn(state: GameState): Map<number, number> {
  const kinds = new Map<SpeciesId, number[]>()
  state.plots.forEach((f, i) => {
    if (f && familyOf(f.species) === 'lily' && isMature(f)) kinds.set(f.species, [...(kinds.get(f.species) ?? []), i])
  })
  const out = new Map<number, number>()
  for (const at of kinds.values()) {
    if (at.length < 2) continue
    const [a, b] = at.sort((x, y) => state.plots[x]!.id - state.plots[y]!.id)
    out.set(a, b).set(b, a)
  }
  return out
}

/** The kind of bell in bloom on a patch, which rings as a bee flies over it, or undefined. */
export const bellAt = (state: GameState, at: number): SpeciesId | undefined => {
  const f = state.plots[at]
  return f && isMature(f) && familyOf(f.species) === 'bell' ? f.species : undefined
}

/**
 * The steps a bee's path takes as the garden stands: the patch it flies to, and the one it goes on
 * from, the twin's if that is a lily with a door (see doorsOn). As many as the hive's paths take;
 * where a door opening or closing has cut the path, the bee turns round.
 */
export function pathSteps(state: GameState, hive: Hive, p: BeePath): { at: number; out: number }[] {
  const doors = doorsOn(state)
  const used = new Set([hive.at])
  const steps: { at: number; out: number }[] = []
  let from = hive.at
  for (const at of p.slice(0, pathMax(hive))) {
    if (used.has(at) || !besidePatch(from, at)) break
    const out = doors.get(at) ?? at
    used.add(at).add(out)
    steps.push({ at, out })
    from = out
  }
  return steps
}

/** The patches a bee visits on its way out, in order, both ends of every door among them. */
export const pathCells = (state: GameState, hive: Hive, p: BeePath): number[] =>
  pathSteps(state, hive, p).flatMap(({ at, out }) => (at === out ? [at] : [at, out]))

/** Whether a path ends beside the hive, so the bee flies straight home round a loop. */
export function pathCloses(state: GameState, hive: Hive, p: BeePath): boolean {
  const cells = pathCells(state, hive, p)
  return cells.length > 1 && besidePatch(cells[cells.length - 1], hive.at)
}

/** A path's name, as the player sees it: "3 patches" or "4 patches, loop". */
export function pathName(state: GameState, hive: Hive, p: BeePath): string {
  const n = pathSteps(state, hive, p).length
  return `${n} patch${n === 1 ? '' : 'es'}${pathCloses(state, hive, p) ? ', loop' : ''}`
}

/** The patches the next step of a path being drawn may take: beside where its last comes out (or the hive), new, no hive. */
export function nextPathSteps(state: GameState, hive: Hive, draft: BeePath): number[] {
  const steps = pathSteps(state, hive, draft)
  if (draft.length >= pathMax(hive) || steps.length < draft.length) return []
  return orthogonalNeighbors(steps.length ? steps[steps.length - 1].out : hive.at)
    .filter((i) => !hiveOn(state, i) && !steps.some((x) => x.at === i || x.out === i))
}

/**
 * The patches of a line or loop out of a hive on `at`, `n` long (a line) or round a square of side
 * n + 1 (a loop), patches past the fence left out.
 */
export function shapedPath(at: number, p: ShapedPath, n: number): number[] {
  let [r, c] = [Math.floor(at / FIELD_SIDE), at % FIELD_SIDE]
  const inside = () => r >= 0 && c >= 0 && r < FIELD_SIDE && c < FIELD_SIDE
  const cells: number[] = []
  if (p.shape === 'line') {
    for (let k = 0; k < n; k++) {
      const [dr, dc] = STEP[p.way]
      ;[r, c] = [r + dr, c + dc]
      if (!inside()) break
      cells.push(r * FIELD_SIDE + c)
    }
    return cells
  }
  let way = p.way
  for (let side = 0; side < 4; side++) {
    for (let k = 0; k < n; k++) {
      const [dr, dc] = STEP[way]
      ;[r, c] = [r + dr, c + dc]
      if (inside()) cells.push(r * FIELD_SIDE + c)
    }
    way = p.turn === -1 ? BACK[TURN[way]] : TURN[way]
  }
  cells.pop() // the last step is back into the hive
  return cells
}

/** The patches of each of a hive's bees' paths, in bee order. */
export function hivePaths(state: GameState, hive: Hive): number[][] {
  return hive.bees.map((bee) => pathCells(state, hive, bee.path))
}

/** A bee's flight, stop by stop: out along its path, then straight home if it closes, else back the way it came. */
export function beeFlight(state: GameState, hive: Hive, bee: Bee): Stop[] {
  const out: Stop[] = pathSteps(state, hive, bee.path)
    .flatMap(({ at, out }) => [{ at, hop: false }, ...(at === out ? [] : [{ at: out, hop: true }])])
  const back = pathCloses(state, hive, bee.path) ? [] : out.slice(0, -1).map(({ at }, k) => ({ at, hop: out[k + 1].hop })).reverse()
  return [...out, ...back, { at: hive.at, hop: false }]
}

/** The patches of a bee's flight, in order (see beeFlight). */
export const beeRoute = (state: GameState, hive: Hive, bee: Bee): number[] => beeFlight(state, hive, bee).map((x) => x.at)

/** Seconds a bee takes to a stop of its flight: a leg, or next to nothing through a lily. */
const stopSeconds = (hive: Hive, stop: Stop) => (stop.hop ? Math.min(DOOR_SECONDS, legSeconds(hive)) : legSeconds(hive))

/** When a bee reaches each stop of a flight, in seconds from home; the last is the whole trip. */
function stopTimes(hive: Hive, flight: Stop[]): number[] {
  let t = 0
  return flight.map((x) => (t += stopSeconds(hive, x)))
}

/**
 * Pollen a bee brings home a minute with the garden as it stands: the pollen of every flower in
 * bloom on its route (see pollenWorth), as much as its basket holds. A flower's pollen fills (beeFill) before a bee
 * can take it, so a bee that comes back sooner waits for the next visit after it has filled. It is
 * an estimate for laying out the garden: it counts each bee as alone on its flowers (no Buzzing),
 * and sprouts only once they bloom. Its basket brings home the newest pollen it holds.
 */
export function beeHoneyPerMinute(state: GameState, hive: Hive, bee: Bee, nectar = plotNectar(state)): number {
  if (bee.asleep) return 0
  const flight = beeFlight(state, hive, bee)
  const route = flight.map((x) => x.at)
  const times = stopTimes(hive, flight)
  const trip = times[times.length - 1]
  // Fly some trips (the route ends at home): each flower full again since its last visit gives its
  // pollen, and the basket keeps the newest. After a few to settle, a trip brings home the average.
  const taken = new Map<number, number>()
  const fills = route.map((at) => (nectar[at] ? beeFill(state, hive, at) : 0))
  const worths = route.map((at) => (nectar[at] ? pollenWorth(state, at, nectar) : 0))
  // Long enough for the slowest flower to fill several times over.
  const slowest = Math.min(100, Math.ceil(Math.max(0, ...fills) / trip))
  const SETTLE = 4 + slowest
  const TRIPS = Math.max(24, 8 * slowest)
  let home = 0
  for (let t = 0; t < SETTLE + TRIPS; t++) {
    const bag: number[] = []
    route.forEach((at, k) => {
      if (at === hive.at || !nectar[at]) return
      const now = t * trip + times[k]
      const last = taken.get(at)
      if (last !== undefined && now - last < fills[k] - 1e-9) return
      taken.set(at, now)
      bag.push(worths[k])
      if (bag.length > basketSize(hive)) bag.shift()
    })
    if (t >= SETTLE) home += bag.reduce((sum, w) => sum + w, 0)
  }
  return (home / TRIPS) * 60 / trip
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
export function beeTarget(state: GameState, hive: Hive, bee: Bee): number {
  const route = beeRoute(state, hive, bee)
  return route[bee.stop % route.length]
}

/**
 * Send every bee home empty-handed to start afresh (after the hive changes). Each bee keeps the
 * path it was given; a new bee flies one patch out, the first the hive's way and the next ones
 * round the other ways in turn.
 */
export function resetBees(hive: Hive) {
  const old = hive.bees ?? []
  const nth = (k: number): Facing => (k === 0 ? hive.facing : TURN[nth(k - 1)])
  hive.bees = Array.from({ length: beeCount(hive) }, (_, k) => {
    const was = old[k]?.path as unknown
    // A line or loop from an older save is kept as it is for toDrawnPaths() to draw.
    const path = was && typeof was === 'object' ? (was as BeePath) : firstStep(hive, nth(k))
    return { path, stop: 0, left: legSeconds(hive), ...(old[k]?.asleep ? { asleep: true } : {}), ...(old[k]?.brought ? { brought: old[k].brought } : {}) }
  })
}

/** A one-patch path out of the hive the given way, or any way the fence leaves open. */
function firstStep(hive: Hive, way: Facing): BeePath {
  const [r, c] = [Math.floor(hive.at / FIELD_SIDE) + STEP[way][0], (hive.at % FIELD_SIDE) + STEP[way][1]]
  const inside = r >= 0 && c >= 0 && r < FIELD_SIDE && c < FIELD_SIDE
  return [inside ? r * FIELD_SIDE + c : orthogonalNeighbors(hive.at)[0]]
}

/**
 * Send bee k of the hive on `at` along a path the player drew (see BeePath): it flies home to
 * start it.
 */
export function setBeePath(state: GameState, at: number, k: number, cells: BeePath): Outcome {
  const hive = hiveOn(state, at)
  if (!hive) return fail('There is no hive there.')
  const bee = hive.bees[k]
  if (!bee) return fail('That hive has no such bee.')
  if (!cells.length) return fail('Pick at least one patch.')
  for (let n = 0; n < cells.length; n++)
    if (!nextPathSteps(state, hive, cells.slice(0, n)).includes(cells[n])) return fail('A path goes patch by patch, side by side, out from the hive.')
  if (bee.path.length === cells.length && bee.path.every((c, n) => c === cells[n])) return fail(`Bee ${k + 1} already flies that path.`)
  bee.path = [...cells]
  bee.stop = 0
  bee.left = legSeconds(hive)
  dropPollen(bee)
  return done(`Bee ${k + 1} now flies ${pathName(state, hive, bee.path)}.`)
}

/**
 * Forget beds found before their chapter (they used to form from the start). Safe on any save.
 */
export function forgetLostBeds(state: GameState) {
  if (bedsOpen(state)) return
  delete state.beds
  delete state.standing
}

/** Turn a garden into a brand new one, in place, with nothing left over from before. */
export function startOver(state: GameState) {
  for (const key of Object.keys(state)) delete (state as unknown as Record<string, unknown>)[key]
  Object.assign(state, newGame())
}

/**
 * Keep the beds standing on the field (so a flower stays in its bed until that bed breaks), and
 * note the families whose bed stands: their bed shape is found for good.
 */
export function findBeds(state: GameState) {
  const beds = bedsOn(state)
  const key = (list: readonly Bed[] = []) => list.map((b) => b.at.join(',')).join(' ')
  if (key(beds) !== key(state.standing)) {
    if (beds.length) state.standing = beds
    else delete state.standing
  }
  for (const b of beds) {
    state.beds ??= []
    if (!state.beds.includes(b.family)) state.beds.push(b.family)
  }
}

/** Which patches hold a flower in a bed: in bloom and part of its family's complete shape. */
export function inBed(state: GameState): boolean[] {
  return honeyMultipliers(state).map((m) => m > 1)
}

/** Drop whatever pollen a bee carries. */
function dropPollen(bee: Bee) {
  delete bee.bag
  delete bee.dust
}

/** Seconds back recentPollen() looks: what came home in them is pollen a minute. */
export const RECENT_SECONDS = 60

/** Note pollen a bee or gatherer just brought home, `later` seconds before the step ends. */
function noteDelivery(state: GameState, bee: Bee | Gatherer, honey: number, later: number) {
  const now = state.clock ?? 0
  if (honey <= 0 || later >= RECENT_SECONDS) return
  bee.brought = [...(bee.brought ?? []).filter((d) => d.at > now - RECENT_SECONDS), { at: now - later, honey }]
}

/** Pollen a bee or gatherer really brought home in the last minute. */
export const recentPollen = (state: GameState, bee: Bee | Gatherer): number =>
  (bee.brought ?? []).reduce((sum, d) => sum + (d.at > (state.clock ?? 0) - RECENT_SECONDS ? d.honey : 0), 0)

/** What the pollen in a bee's basket will make in the jar, or what a gatherer holds. */
export const carriedPollen = (hive: Hive, bee: Bee | Gatherer): number =>
  'load' in bee ? bee.load.reduce((a, b) => a + b, 0) : (bee.bag ?? []).reduce((sum, p) => sum + p.worth, 0) * combMult(hive)

/**
 * A bee arrives at a patch.
 * - At its hive: the pollen in its basket goes into the jar (more with a richer comb).
 * - At a flower in bloom, the last flower's pollen on the bee (dust), if of this one's family, is
 *   left here and may pollinate it (pollinate). Then, if the flower is full of pollen, the bee takes
 *   it: on itself for the next flower, and into its basket for the jar (keeping the newest its
 *   basket holds). Rich from a bed, plain from anywhere else.
 * Empty patches and sprouts change nothing.
 */
function beeArrives(state: GameState, hive: Hive, bee: Bee, at: number, later: number, rng: Rng, elapsed = 0) {
  if (at === hive.at) {
    const honey = carriedPollen(hive, bee)
    state.honey += honey
    hive.made += honey
    noteDelivery(state, bee, honey, later)
    dropPollen(bee)
    return
  }
  const f = state.plots[at]
  if (f && !isMature(f)) tend(state, hive, at, later)
  if (f && fights(f)) heal(f)
  if (!inBloom(f)) return
  // Its pollen can only be taken once it has filled (see pollenReady). Taken `elapsed` seconds into
  // the step: fillFlowers() adds the whole step afterwards.
  const fill = beeFill(state, hive, at)
  const ready = pollenReady(f, elapsed, fill)
  if (!ready) {
    if (sweetMult(hive) > 1) f.sweet = true
    // Buzzing: the visit cuts a share off the wait.
    const buzz = buzzShare(hive)
    if (buzz > 0) f.idle = (f.idle ?? 0) + (fill - (f.idle ?? 0) - elapsed) * buzz
  }
  // The last flower's pollen on it, of this flower's family, is left here and may pollinate it.
  if (bee.dust && familyOf(bee.dust.species) === familyOf(f.species) && bee.dust.from !== at) {
    pollinate(state, hive, f, at, bee.dust, later, rng)
    delete bee.dust
  }
  // It only takes pollen a flower has: none while it is filling.
  if (!ready) return
  const worth = pollenWorth(state, at)
  delete f.sweet
  f.idle = -elapsed
  // Knock loose: some of it shaken free as a puff, on top.
  if (rng() < knockChance(hive)) {
    loosen(state, at, worth * knockWorth(hive), later, rng)
  }
  const rich = inBed(state)[at]
  bee.dust = { species: f.species, from: at, ...(rich ? { rich: true } : {}) }
  // Into the basket: past what it holds, the oldest falls out.
  // (Through bee.bag each time, not a copy: in the page the game state is a reactive proxy.)
  bee.bag ??= []
  bee.bag.push({ species: f.species, from: at, worth: worth / combMult(hive), ...(rich ? { rich: true } : {}) })
  if (bee.bag.length > basketSize(hive)) bee.bag.shift()
}

/** A column or row kept over the field, so what drifts there never leaves it. */
const overField = (v: number) => Math.max(-0.4, Math.min(FIELD_SIDE - 0.6, v))

/** Some of a flower's pollen shaken loose: a puff drifting off from its patch, `age` seconds old. */
function loosen(state: GameState, at: number, honey: number, age: number, rng: Rng) {
  const [c, r] = [at % FIELD_SIDE, Math.floor(at / FIELD_SIDE)]
  const a = rng() * 2 * Math.PI
  const hive = state.hives[0] as Hive | undefined
  const life = hive ? puffLife(hive) : PUFF_LIFE
  const burst = hive && burstChance(hive) > 0 && rng() < burstChance(hive)
  state.puffs.push({
    id: state.nextId++, at, age, from: [c, r], to: [overField(c + 2 * Math.cos(a)), overField(r + 2 * Math.sin(a))], honey, life, ...(burst ? { kind: 'burst' as const } : {}),
  })
}

/**
 * A bee leaves a flower's pollen on another flower. With Seeding, pollen of the flower's own family
 * (not its own) makes it let a seed go, drifting off like pollen for you to catch: some hybrids
 * need rich pollen (needsRich). It then rests (seedRest) before it can seed again; a broken tulip never sets
 * seed (its pollen still can, on another).
 */
function pollinate(state: GameState, hive: Hive, f: Flower, at: number, p: Omit<Carried, 'worth'>, later: number, rng: Rng) {
  if (p.from === at || familyOf(p.species) !== familyOf(f.species)) return
  if (!hiveRank(hive.skills, 'seeding') || isBroken(f.species) || f.resting !== undefined) return
  const rich = !!p.rich
  const [c, r] = [at % FIELD_SIDE, Math.floor(at / FIELD_SIDE)]
  const a = rng() * 2 * Math.PI
  state.puffs.push({
    id: state.nextId++, at, age: later, from: [c, r], to: [overField(c + 2 * Math.cos(a)), overField(r + 2 * Math.sin(a))], honey: 0,
    seed: breedSpecies(f.species, p.species, { rich }, rng),
    label: `${flowerName(f)} × ${rich ? 'rich ' : ''}${speciesName(p.species)}`,
    parents: [f.species, p.species],
  })
  // Let go `later` seconds before the step ends (resting and puffs have already moved on for it).
  f.resting = Math.max(0, seedRest(hive, f.species) - later) || undefined
}

/**
 * What a flower's pollen is worth when taken now, in the jar: its nectar (its bed's bonus too), times
 * the bees' species and sweet pollen's worth (Sweet visits).
 */
export function pollenWorth(state: GameState, at: number, nectar = plotNectar(state)): number {
  const hive = state.hives[0]
  if (!hive) return nectar[at]
  const f = state.plots[at]
  return nectar[at] * combMult(hive) * (f?.sweet ? sweetMult(hive) : 1)
}

/**
 * A bee of a hive with Tending bees visits a growing flower, `later` seconds before the step ends: a
 * growth spurt starts, or starts afresh (spurts never add up). It counts as tended (a tended Moth
 * Orchid may bloom as a Vanilla Orchid).
 */
function tend(state: GameState, hive: Hive, at: number, later: number) {
  const f = state.plots[at]!
  const rate = spurtBoost(hive) * plotGrowthRate(state, at)
  if (rate <= 0) return
  // The part of the new spurt inside this step that no earlier spurt covered (ends count from the step's end).
  const was = f.spurt ?? -Infinity
  const end = spurtSeconds(hive) - later
  spurtGrowth(f, Math.min(end, 0) - Math.max(Math.min(was, 0), -later), rate)
  f.spurt = end
  f.tended = true
}

/**
 * What a growth spurt adds in some seconds, on top of plain growing (at the patch's own rate, so an
 * orchid with no host gets nothing). It stops just short of grown, so the flower blooms by plain
 * growing, sports and all.
 */
function spurtGrowth(f: Flower, seconds: number, rate: number) {
  if (seconds > 0) f.growth = Math.min(f.growth + seconds * rate, Math.max(f.growth, growthNeeded(f.species) - almostGrown(f.species)))
}

/** Dewdrops form on growing flowers (Morning dew), one each: it waits there until it is clicked. */
function formDew(state: GameState, dt: number) {
  const every = state.hives[0] ? dewSeconds(state.hives[0]) : Infinity
  if (every === Infinity) return
  state.plots.forEach((f, i) => {
    if (f && f.growth < growthNeeded(f.species) && (f.dew ?? 0) < every && plotGrowthRate(state, i) > 0) f.dew = Math.min(every, (f.dew ?? 0) + dt)
  })
}

/** Whether a dewdrop hangs on the flower growing on a patch, to click. */
export const dewReady = (state: GameState, at: number) => {
  const [f, hive] = [state.plots[at], state.hives[0]]
  return !!f && !!hive && f.growth < growthNeeded(f.species) && (f.dew ?? 0) >= dewSeconds(hive)
}

/** Click a dewdrop: the flower grows some seconds' worth at once, as fast as it grows there on average. */
export function takeDew(state: GameState, at: number): Outcome {
  if (state.paused) return fail('The garden is paused: press Play first.')
  if (!dewReady(state, at)) return fail('There is no dewdrop there.')
  const f = state.plots[at]!
  const seconds = dewWorth(state.hives[0])
  spurtGrowth(f, seconds, growthStats(state, at).average)
  f.dew = 0
  return done(`The dew helps it along: ${seconds} seconds of growth.`)
}

/**
 * Seconds a flower's pollen takes to fill: FILL_SECONDS at level 1, longer each level up
 * (fillTimes); the hive's Quick fill shortens it.
 */
export const flowerFill = (hive: Hive | undefined, id: SpeciesId) =>
  (hive ? fillSeconds(hive) : FILL_SECONDS) * fillTimes(id)

/** Seconds a flower's pollen takes to fill in this garden, on a bee's path (Quick fill counts there). */
export const gardenFill = (state: GameState, id: SpeciesId) => flowerFill(state.hives[0], id)

/** Patches some awake bee flies over: Quick fill only speeds flowers there. */
export const onBeePaths = (state: GameState) =>
  new Set(state.hives.flatMap((h) => h.bees.filter((b) => !b.asleep).flatMap((b) => beeRoute(state, h, b))))

/** Seconds the flower on a patch takes to fill: with the hive's Quick fill only on a bee's path. */
export const plotFill = (state: GameState, at: number, paths = onBeePaths(state)) =>
  flowerFill(paths.has(at) ? state.hives[0] : undefined, state.plots[at]!.species) / plotWarmth(state, at)

/** Seconds the flower on a patch of a bee's path takes to fill: the same as plotFill() there, warmth and all. */
const beeFill = (state: GameState, hive: Hive, at: number) => flowerFill(hive, state.plots[at]!.species) / plotWarmth(state, at)

/**
 * What a flower in bloom gives where it stands, next to what its kind gives on its own: pollen a bee
 * takes from it, seconds it takes to fill, and seconds between bees coming by, on average (Infinity
 * off every path).
 */
export function pollenStats(state: GameState, at: number) {
  const id = state.plots[at]!.species
  return {
    worth: pollenWorth(state, at), baseWorth: honeyPerSecond(id) * NECTAR_SECONDS,
    fill: plotFill(state, at), baseFill: flowerFill(undefined, id),
    every: beeVisits(state, at).every,
    warmth: plotWarmth(state, at),
    /** How many times as fast Quick fill fills it (1 off every bee's path). */
    quick: onBeePaths(state).has(at) && state.hives[0] ? FILL_SECONDS / fillSeconds(state.hives[0]) : 1,
  }
}

/**
 * How bees come by a patch as their paths stand: seconds between visits, on average (Infinity off
 * every path), and the share of the time a sprout there is in a growth spurt.
 */
function beeVisits(state: GameState, at: number) {
  let visits = 0 // a second
  let rest = 1 // share of the time no bee's spurt runs
  for (const hive of state.hives) {
    for (const bee of hive.bees) {
      if (bee.asleep) continue
      const flight = beeFlight(state, hive, bee)
      const times = stopTimes(hive, flight)
      const stops = flight.flatMap((x, k) => (x.at === at ? [times[k]] : []))
      if (!stops.length) continue
      const trip = times[times.length - 1]
      visits += stops.length / trip
      // Each visit's spurt runs its time, or until the next visit starts it afresh.
      const spurting = stops.reduce((sum, t, n) => sum + Math.min(spurtSeconds(hive), (stops[n + 1] ?? stops[0] + trip) - t), 0)
      rest *= 1 - spurting / trip
    }
  }
  return { every: 1 / visits, spurting: 1 - rest }
}

/**
 * How fast the flower growing on a patch grows, in growth points a second, and where that comes
 * from: on its own, the hive's warmth (on what thorns leave it), and bees' growth spurts, averaged
 * over the time between visits.
 */
export function growthStats(state: GameState, at: number) {
  const f = state.plots[at]!
  const hive = state.hives[0] as Hive | undefined
  const rate = plotGrowthRate(state, at)
  const warmth = plotWarmth(state, at)
  const boost = hive ? spurtBoost(hive) : 0
  const { every, spurting } = beeVisits(state, at)
  const bees = rate * boost * spurting
  return {
    own: BASE_GROWTH_RATE, warmth, fromWarmth: rate - rate / warmth, boost, bees, every,
    now: rate * (f.spurt !== undefined ? 1 + boost : 1),
    average: rate + bees,
    bloom: timeToBloom(f, rate + bees), bloomAlone: timeToBloom(f),
  }
}

/** Seconds until the flower on a patch, in bloom, is full of pollen again (0 when it is full). */
export const pollenIn = (state: GameState, at: number) => Math.max(0, plotFill(state, at) - (state.plots[at]!.idle ?? 0))

/**
 * True when a flower in bloom has pollen a bee can take, `elapsed` seconds into the current step:
 * it has filled since it bloomed or a bee last took it.
 */
export function pollenReady(f: Flower, elapsed = 0, fill = FILL_SECONDS): boolean {
  return (f.idle ?? 0) + elapsed >= fill
}

/** Seconds a flower's puff takes to fade in as it leaves the flower, and any puff to fade out. */
const PUFF_FADE = 0.8
/** Patches outside the fence over which a puff from the meadow fades in (and out as it leaves). */
const MEADOW_FADE = 1

/**
 * How far inside the fence a spot is, in patches: 0 on the fence (half a patch out from the edge
 * patches' centres), negative out in the meadow.
 */
function insideField([x, y]: [number, number]): number {
  const edge = FIELD_SIDE - 0.5
  return Math.min(x + 0.5, edge - x, y + 0.5, edge - y)
}

/**
 * How much of a puff shows, 0 to 1: puffs blow in from a patch outside the field and fade in as they
 * reach the fence (and out as they leave), a flower's fades in as it leaves the flower, and every
 * puff fades out just before it is gone.
 */
export function puffShown(p: Puff): number {
  const edge = 1 + insideField(puffSpot(p)) / MEADOW_FADE
  const start = p.at !== undefined ? p.age / PUFF_FADE : 1
  const end = (puffEnd(p) - p.age) / PUFF_FADE
  return Math.max(0, Math.min(1, edge, start, end))
}

/** A puff can be caught only once it is inside the fence. */
export const puffInField = (p: Puff) => insideField(puffSpot(p)) >= 0

/** Seconds a puff takes to drift from where it starts to where it ends: swift pollen is quicker. */
const driftOf = (p: Puff) => p.drift ?? PUFF_SECONDS
/** Seconds a puff lasts. */
const lifeOf = (p: Puff) => p.life ?? PUFF_SECONDS
/** The age at which a puff is gone: the end of its drift, or sooner if it was cut short. */
const puffEnd = (p: Puff) => Math.min(lifeOf(p), p.cut ?? Infinity)

/** Where a puff is now, in patches (column, row): along its drift, plus where the hive drew it. */
export function puffSpot(p: Puff): [number, number] {
  const t = Math.min(1, p.age / driftOf(p))
  const [dx, dy] = p.pull ?? [0, 0]
  return [p.from[0] + (p.to[0] - p.from[0]) * t + dx, p.from[1] + (p.to[1] - p.from[1]) * t + dy]
}

/**
 * How heavy a puff is: 1 for a level-one flower's pollen (and wild pollen), one more for every
 * LEVEL_STEP times it is worth, so about its flower's level. Heavy pollen comes slowly to the hive's
 * pull.
 */
export const puffWeight = (p: Puff) => Math.max(1, 1 + Math.floor(Math.log10(Math.max(1, p.honey) / 2) + 1e-9))

/** Honey a puff makes when caught. */
export const puffHoney = (_state: GameState, p: Puff) => (p.golden ? Math.max(GOLDEN_HONEY, p.honey) : p.honey)

/** A puff becomes honey in the jar, made by the hive like its bees' (so it counts toward evolving). */
function takePuff(state: GameState, p: Puff): number {
  caught(state, p)
  const honey = puffHoney(state, p)
  state.honey += honey
  const hive = state.hives[0]
  if (hive) hive.made += honey
  state.puffs.splice(state.puffs.indexOf(p), 1)
  return honey
}

/** Pause the garden to plan, or let it run again. */
export function setPaused(state: GameState, on: boolean): Outcome {
  if (!!state.paused === on) return fail(on ? 'The garden is already paused.' : 'The garden is already running.')
  if (on) state.paused = true
  else delete state.paused
  return done(on
    ? 'Paused: the garden stands still and drifting pollen is hidden. Move flowers, change paths and buy skills, then press Play.'
    : 'The garden runs again.')
}

/** Catch a drifting puff of pollen by clicking it: it goes into the hive as honey. */
export function catchPuff(state: GameState, id: number): Outcome {
  if (state.paused) return fail('The garden is paused: press Play to catch pollen again.')
  const p = state.puffs.find((x) => x.id === id)
  if (!p) return fail('That has blown away.')
  if (!puffInField(p)) return fail('It is still out in the meadow: catch it once it drifts over the field.')
  if (p.seed) {
    if (bagFull(state)) return fail('Plant the seed you hold first.')
    if (firstFreePatch(state) < 0) return fail('No room on the field to plant it.')
    const label = p.label ?? driftingSeedLabel(state, p.seed)
    state.seeds.push({ id: state.nextId++, species: p.seed, label, ...(p.parents ? { parents: p.parents } : {}) })
    if (p.parents) state.totalBred++
    state.puffs.splice(state.puffs.indexOf(p), 1)
    return done(`Caught ${aSeed(label.replace(/ seed$/, ''))} on the wind.`)
  }
  if (p.kind === 'burst') {
    popBurst(state, p)
    return done(`The burst puff pops into ${BURST_PIECES}: catch them!`)
  }
  const { golden, kind } = p
  const honey = takePuff(state, p)
  const what = golden ? 'Golden pollen' : kind === 'swift' ? 'Swift pollen' : kind === 'shimmer' ? 'Shimmering pollen: the meadow shimmers' : 'Caught pollen'
  return done(`${what}: +${formatNumber(honey)}.`)
}

/**
 * A burst puff, clicked or reached by a gatherer, pops: BURST_PIECES bits fly apart from where it
 * was, each worth what it was. A seed bursting (Bursting seeds) goes the same way, into its own pieces.
 */
function popBurst(state: GameState, p: Puff, honey = p.honey, pieces = BURST_PIECES, age = 0) {
  const from = puffSpot(p)
  state.puffs.splice(state.puffs.indexOf(p), 1)
  scatter(state, from, honey, pieces, age, p.id)
}

/** Bits of pollen fly apart from a spot, each worth `honey`, the first at angle `turn`. */
function scatter(state: GameState, [x, y]: [number, number], honey: number, pieces: number, age: number, turn: number) {
  const life = state.hives[0] ? puffLife(state.hives[0]) : PUFF_LIFE
  for (let k = 0; k < pieces; k++) {
    const a = (2 * Math.PI * k) / pieces + turn
    state.puffs.push({
      id: state.nextId++, from: [x, y], to: [overField(x + BURST_SPREAD * Math.cos(a)), overField(y + BURST_SPREAD * Math.sin(a))],
      age, drift: 1.2, life, honey, kind: 'bit',
    })
  }
}

/** Pollen caught, by you, a gatherer or the pull: shimmering pollen starts a shimmer. */
function caught(state: GameState, p: Puff) {
  const hive = state.hives[0]
  if (p.kind === 'shimmer' && hive) state.shimmer = (state.shimmer ?? 0) + shimmerSeconds(hive)
}

/** The middle of a patch, in patches (column, row). */
const patchSpot = (at: number): [number, number] => [at % FIELD_SIDE, Math.floor(at / FIELD_SIDE)]

/**
 * Pollen the hive's pull can draw in: over the field, not a seed (seeds are yours), and not a burst
 * puff (a click or a gatherer pops it; its bits the pull takes).
 */
const catchable = (p: Puff) => !p.seed && p.kind !== 'burst' && puffInField(p)
/** Pollen a gatherer flies to: any over the field but seeds. A burst puff it pops; a gust it leaves to you at first. */
const gatherable = (p: Puff) => !p.seed && puffInField(p) && !(p.gust && p.age < GUST_LEAD)

/** Whether a drifting puff is worth more than a gatherer bee of the hive can carry, so they leave it. */
export const tooHeavy = (state: GameState, p: Puff) =>
  gatherable(p) && !!state.hives[0] && puffHoney(state, p) > gathererCarry(state.hives[0]) * (1 + 1e-9)

/** Keep a hive's gatherer bees as many as it has learned: new ones start at home. */
function musterGatherers(hive: Hive): Gatherer[] {
  const want = gathererCount(hive)
  hive.gatherers ??= []
  const list = hive.gatherers // read back: in the page it is a reactive proxy
  const [x, y] = patchSpot(hive.at)
  while (list.length < want) list.push({ x, y, load: [] })
  if (list.length > want) list.length = want
  return list
}

/**
 * The air over the field, for dt seconds (in short steps, and only the last minute of a long
 * absence, as no pollen drifts longer): the hive pulls pollen in and takes what reaches it, and
 * its gatherer bees fly out for pollen and home with it.
 */
function moveAir(state: GameState, dt: number) {
  const hive = state.hives[0]
  if (!hive) return
  const span = Math.min(dt, 60)
  const steps = Math.ceil(span / 0.1)
  const h = span / steps
  const home = patchSpot(hive.at)
  const pull = pullStrength(hive)
  const reach = pullReach(hive) + 0.5 // to the far side of the last patch it reaches
  const gatherers = musterGatherers(hive)
  for (let n = 0; n < steps && (pull || gatherers.length); n++) {
    if (pull) {
      for (const p of [...state.puffs]) {
        if (!catchable(p)) continue
        const [x, y] = puffSpot(p)
        if (Math.max(Math.abs(home[0] - x), Math.abs(home[1] - y)) > reach) continue
        const d = Math.hypot(home[0] - x, home[1] - y)
        if (d <= CATCH_REACH) {
          takePuff(state, p)
          continue
        }
        // Harder close by: three times as hard at the hive as far away.
        const move = Math.min(d, ((pull / puffWeight(p)) * (1 + 2 / (1 + d))) * h)
        const was = p.pull ?? [0, 0]
        p.pull = [was[0] + ((home[0] - x) / d) * move, was[1] + ((home[1] - y) / d) * move]
      }
    }
    flyGatherers(state, hive, gatherers, home, h, (steps - n - 1) * h)
  }
}

/** How fast a puff drifts, in patches a second (column, row): still once its drift is over. */
const puffVelocity = (p: Puff): [number, number] =>
  p.age >= driftOf(p) ? [0, 0] : [(p.to[0] - p.from[0]) / driftOf(p), (p.to[1] - p.from[1]) / driftOf(p)]

/**
 * Where a bee at (x, y) flying `speed` patches a second can meet a drifting puff, and in how many
 * seconds: it heads for where the puff will be, not where it is.
 */
function intercept(p: Puff, x: number, y: number, speed: number): { at: [number, number]; t: number } {
  const [px, py] = puffSpot(p)
  const [vx, vy] = puffVelocity(p)
  let t = Math.hypot(px - x, py - y) / speed
  for (let k = 0; k < 4; k++) t = Math.hypot(px + vx * t - x, py + vy * t - y) / speed
  return { at: [px + vx * t, py + vy * t], t }
}

/**
 * Gatherer bees fly for h seconds, `later` seconds before the step ends: out to the richest pollen they can still carry, catch it, and home
 * once nearly full, once what drifts is too much to fit beside what they hold, or once they have waited
 * GATHERER_WAIT seconds with nothing to chase. Each heads for where its puff will be, and only chases puffs it can
 * reach before they are gone.
 */
function flyGatherers(state: GameState, hive: Hive, gatherers: Gatherer[], home: [number, number], h: number, later: number) {
  const carry = gathererCarry(hive)
  const speed = gathererSpeed(hive)
  const step = speed * h
  const sweep = gathererSweep(hive)
  for (const g of gatherers) {
    // Resting in the hive after a trip.
    if (g.rest !== undefined) {
      g.rest -= h
      if (g.rest > 1e-9) continue
      delete g.rest
    }
    const held = g.load.reduce((a, b) => a + b, 0)
    const room = carry - held
    const fits = (honey: number, space: number) => honey <= space + carry * 1e-9
    if (held >= carry * GATHERER_FULL) g.homing = true // full enough
    // The richest pollen it can still carry and reach in time, that no other gatherer is after. Looked
    // for anew all the time, so it turns to richer pollen as that appears (of equal worth it keeps to
    // the one it is after, or else takes the soonest reached).
    let target: Puff | undefined
    if (!g.homing) {
      const taken = new Set(gatherers.filter((o) => o !== g).map((o) => o.target))
      let best = { worth: -Infinity, t: Infinity }
      let tooMuch = false
      for (const p of state.puffs) {
        if (!gatherable(p) || taken.has(p.id)) continue
        const each = puffHoney(state, p) // (a burst puff pops into bits of this)
        // Too heavy to carry. But a burst puff it can always pop, for you and the hive's pull, when it has nothing better to do.
        const heavy = !fits(each, carry)
        if (heavy && p.kind !== 'burst') continue
        const { t } = intercept(p, g.x, g.y, speed)
        if (t >= puffEnd(p) - p.age) continue
        if (!heavy && !fits(each, room)) {
          tooMuch = true
          continue
        }
        const worth = heavy ? 0 : each * (p.kind === 'burst' ? BURST_PIECES : 1)
        const soon = p.id === g.target ? -1 : t
        if (worth > best.worth || (worth === best.worth && soon < best.t)) [best, target] = [{ worth, t: soon }, p]
      }
      // All there is would fit an empty basket, but not beside what it holds: home to empty it.
      if (!target && tooMuch) g.homing = true
    }
    g.target = target?.id
    if (target) {
      const [px, py] = puffSpot(target)
      // Close enough to catch this step: it is caught.
      if (Math.hypot(px - g.x, py - g.y) <= step) {
        g.x = px
        g.y = py
        delete g.target
        // A burst puff it pops (its bits are there for the taking); anything else goes in its basket.
        if (target.kind === 'burst') {
          popBurst(state, target)
          continue
        }
        let load = held + puffHoney(state, target)
        caught(state, target)
        state.puffs.splice(state.puffs.indexOf(target), 1)
        // Wide sweep: the pollen round it too, the richest first, as long as it fits.
        if (sweep > 0) {
          const near = state.puffs.filter((p) => gatherable(p) && p.kind !== 'burst' && Math.hypot(puffSpot(p)[0] - px, puffSpot(p)[1] - py) <= sweep)
          for (const p of near.sort((a, b) => puffHoney(state, b) - puffHoney(state, a))) {
            if (!fits(puffHoney(state, p), carry - load)) continue
            load += puffHoney(state, p)
            caught(state, p)
            state.puffs.splice(state.puffs.indexOf(p), 1)
          }
        }
        g.load = [load]
        continue
      }
    }
    // Carrying some but not full, with nothing to chase: it waits out on the field for more, a few
    // seconds in all a trip (crumbs caught in between don't start the wait afresh).
    if (!target && held > 0 && !g.homing) {
      g.waited = (g.waited ?? 0) + h
      if (g.waited < GATHERER_WAIT) continue
      g.homing = true
    }
    const [tx, ty] = target ? intercept(target, g.x, g.y, speed).at : home
    const d = Math.hypot(tx - g.x, ty - g.y)
    if (d > step) {
      g.x += ((tx - g.x) / d) * step
      g.y += ((ty - g.y) / d) * step
      continue
    }
    g.x = tx
    g.y = ty
    if (g.homing) {
      delete g.homing
      delete g.waited
      state.honey += held
      hive.made += held
      noteDelivery(state, g, held, later)
      g.load = []
      g.rest = gathererRest(hive)
    }
  }
}

/**
 * Too much pollen drifting (over MOST_PUFFS, not counting seeds or what is already fading): the
 * oldest fade out early.
 */
function thinPuffs(state: GameState) {
  const live = state.puffs.filter((p) => !p.seed && p.cut === undefined)
  for (let over = live.length - MOST_PUFFS; over > 0; over--) {
    const p = live.reduce((a, b) => (b.age / lifeOf(b) > a.age / lifeOf(a) ? b : a))
    p.cut = Math.min(lifeOf(p), p.age + PUFF_FADE)
    live.splice(live.indexOf(p), 1)
  }
}

/** What kind a wild puff is, by the hive's scents (rolled only for kinds it has): plain is undefined. */
function wildKind(hive: Hive | undefined, rng: Rng): PollenKind | undefined {
  if (!hive) return undefined
  const kinds: [PollenKind, number][] = [['shimmer', shimmerChance(hive)], ['swift', swiftChance(hive)], ['burst', burstChance(hive)]]
  for (const [kind, chance] of kinds) if (chance > 0 && rng() < chance) return kind
  return undefined
}

/**
 * A puff blown in from the meadow, from one side of the field to the other, age seconds ago, `speed`
 * times the wind's pace. It comes to rest on the far side's last patch: nothing drifts out again.
 */
function blowIn(rng: Rng, age: number, speed = 1, edge?: number): Pick<Puff, 'from' | 'to' | 'age' | 'drift'> {
  const side = FIELD_SIDE
  const along = () => rng() * (side - 1)
  // From a patch out in the meadow (where it fades in), on either side, to the last patch across.
  const [near, far] = [-1.5, side + 0.5]
  const [first, last] = [0, side - 1]
  const edges: [number, number][][] = [
    [[near, along()], [last, along()]], [[far, along()], [first, along()]],
    [[along(), near], [along(), last]], [[along(), far], [along(), first]],
  ]
  const [from, to] = edges[edge ?? Math.floor(rng() * 4) % 4]
  return { from, to, age, drift: (PUFF_SECONDS * (last - near)) / (far - near) / speed }
}

/** A puff of wild pollen blown in age seconds ago: golden, swift or another kind by the hive's scents. A gust's come fast, from one edge. */
function wildPuff(state: GameState, hive: Hive | undefined, age: number, rng: Rng, edge?: number): Puff {
  const golden = rng() < (hive ? goldenChance(hive) : GOLDEN_CHANCE)
  const kind = golden ? undefined : wildKind(hive, rng)
  const speed = kind === 'swift' ? SWIFT_SPEED : edge === undefined ? 1 : 1.2 + rng()
  return {
    id: state.nextId++, ...blowIn(rng, age, speed, edge),
    honey: (golden ? GOLDEN_HONEY : WILD_PUFF_HONEY) * (hive ? wildWorth(hive) : 1) * (kind === 'swift' ? SWIFT_WORTH : 1),
    life: hive ? puffLife(hive) : PUFF_LIFE, ...(golden ? { golden: true as const } : {}), ...(kind ? { kind } : {}),
  }
}

/**
 * The wind, for dt seconds: puffs drift on, each until its life is over. Wild pollen and seeds blow in
 * from the meadow, over the field.
 */
function drift(state: GameState, dt: number, rng: Rng) {
  const hive = state.hives[0] as Hive | undefined
  const life = hive ? puffLife(hive) : PUFF_LIFE
  // Wild pollen: a puff every gap seconds while fewer than most drift (both eased by the hive's Sweet
  // scent). Its timer runs only while there is room; long offline stretches only leave the last few
  // still drifting.
  // A shimmer: more blows in, more often.
  const shimmer = (state.shimmer ?? 0) > 0
  const gap = (hive ? wildPuffSeconds(hive) : WILD_PUFF_SECONDS) / (shimmer ? SHIMMER_FLOW : 1)
  const most = (hive ? wildPuffsAtOnce(hive) : WILD_PUFFS_AT_ONCE) + (shimmer ? SHIMMER_MORE : 0)
  let wild = state.puffs.filter((p) => p.at === undefined && !p.seed && !p.gust && p.kind !== 'bit' && p.age < puffEnd(p)).length
  if (wild < most) {
    state.nextPuff -= dt
    // Only the last few of a long stretch are still drifting at its end.
    const late = (most - wild - 1) * gap
    if (-state.nextPuff > late + gap) state.nextPuff = -(late + (-state.nextPuff % gap))
    while (state.nextPuff <= 0 && wild < most) {
      state.puffs.push(wildPuff(state, hive, -state.nextPuff - dt, rng))
      wild++
      state.nextPuff += gap
    }
  }
  // A gust: a flurry of wild pollen, all from one side of the field (of a long stretch, only the last).
  const gusts = hive ? gustSeconds(hive) : Infinity
  if (Number.isFinite(gusts)) {
    state.nextGust = Math.min(state.nextGust ?? gusts, gusts) - dt
    if (state.nextGust <= 0) {
      const since = -state.nextGust % gusts
      const edge = Math.floor(rng() * 4) % 4
      if (since < life) for (let k = 0; k < GUST_PUFFS; k++) state.puffs.push({ ...wildPuff(state, hive, since - dt, rng, edge), gust: true })
      state.nextGust = gusts - since
    }
  }
  // Seeds blow in once the hive has Meadow seeds (catching one takes an empty patch to plant it).
  if (hive && meadowSeeds(hive)) {
    const every = seedSeconds(hive)
    // (A garden from when seeds were rare waits no longer than this.)
    if (Number.isFinite(state.nextSeed)) state.nextSeed = Math.min(state.nextSeed, every)
    state.nextSeed -= dt
    // Of a long stretch away, only the last few are still drifting.
    if (state.nextSeed < -MEADOW_SEED_LIFE) state.nextSeed += Math.ceil((-MEADOW_SEED_LIFE - state.nextSeed) / every) * every
    while (state.nextSeed <= 0) {
      const age = -state.nextSeed
      if (age < MEADOW_SEED_LIFE) state.puffs.push({ id: state.nextId++, ...blowIn(rng, age - dt), honey: 0, life: MEADOW_SEED_LIFE, seed: driftingSeed(state, rng) })
      state.nextSeed += every
    }
  }
  for (const p of state.puffs) p.age += dt
  for (let i = state.puffs.length - 1; i >= 0; i--) {
    const p = state.puffs[i]
    if (p.age < puffEnd(p)) continue
    // A seed nobody caught in its time, the meadow's or a flower's, bursts into pollen with Bursting seeds.
    const share = hive && p.seed && puffInField(p) ? seedBurst(hive) : 0
    if (share > 0) popBurst(state, p, (seedWorth(p) * share) / SEED_BURST_PIECES, SEED_BURST_PIECES, p.age - puffEnd(p))
    else state.puffs.splice(i, 1)
  }
}

/**
 * What a drifting seed is worth, to burst into: the pollen a bee takes from its flowers (the two it
 * was bred from, on average; a meadow seed's own kind).
 */
export function seedWorth(p: Puff): number {
  const kinds = p.parents ?? (p.seed ? [p.seed] : [])
  return kinds.length ? kinds.reduce((sum, id) => sum + honeyPerSecond(id) * NECTAR_SECONDS, 0) / kinds.length : 0
}

/**
 * The hive rumbles every so often (Rumbling hive): full flowers near it let their pollen go,
 * drifting, worth a share of theirs (Deep rumble), and start filling again.
 */
function rumble(state: GameState, dt: number, rng: Rng) {
  const hive = state.hives[0]
  if (!hive || !Number.isFinite(rumbleSeconds(hive))) return
  state.nextRumble = (state.nextRumble ?? rumbleSeconds(hive)) - dt
  if (state.nextRumble > 0) return
  const later = Math.min(-state.nextRumble, PUFF_LIFE)
  state.nextRumble = rumbleSeconds(hive) - (-state.nextRumble % rumbleSeconds(hive))
  state.rumbles = (state.rumbles ?? 0) + 1
  const paths = onBeePaths(state)
  const nectar = plotNectar(state)
  const [hr, hc] = [Math.floor(hive.at / FIELD_SIDE), hive.at % FIELD_SIDE]
  state.plots.forEach((f, i) => {
    if (!inBloom(f) || (f.idle ?? 0) < plotFill(state, i, paths)) return
    const d = Math.max(Math.abs(Math.floor(i / FIELD_SIDE) - hr), Math.abs((i % FIELD_SIDE) - hc))
    if (d < 1 || d > rumbleReach(hive)) return
    loosen(state, i, pollenWorth(state, i, nectar) * rumbleWorth(hive), later, rng)
    delete f.sweet
    f.idle = 0
  })
}

/**
 * After the bees have flown dt seconds: flowers in bloom fill with pollen again (up to full, where
 * they wait for a bee). Nothing blows away by itself.
 */
function fillFlowers(state: GameState, dt: number, grownAt: number[], rng: Rng) {
  const paths = onBeePaths(state)
  const nectar = plotNectar(state)
  // A shimmer: flowers fill faster.
  const boost = (state.shimmer ?? 0) > 0 ? SHIMMER_FILL : 1
  state.plots.forEach((f, i) => {
    if (!inBloom(f)) {
      delete state.plots[i]?.idle
      return
    }
    const fill = plotFill(state, i, paths)
    // A flower that bloomed partway through the step has only filled since then. Full, it keeps
    // counting: left WIND_SECONDS with no bee, the wind loosens its pollen and it fills again.
    const since = Number.isFinite(grownAt[i]) ? grownAt[i] : 0
    f.idle = (f.idle ?? 0) + (dt - since) * boost
    if (f.idle >= fill + WIND_SECONDS) {
      const over = (f.idle - fill - WIND_SECONDS) % (fill + WIND_SECONDS)
      loosen(state, i, pollenWorth(state, i, nectar) * WIND_SHARE, over, rng)
      delete f.sweet
      f.idle = over
    }
  })
}

/**
 * Fly every bee of every hive for dt seconds, arrival by arrival in time order (so bees sharing
 * patches see each other's work, and offline time counts too). Each bee keeps flying the path the
 * player gave it (setBeePath()).
 */
function flyBees(state: GameState, dt: number, rng: Rng) {
  // Nothing blooms or moves while they fly, so every flight stays as it is.
  const bees = state.hives.flatMap((hive) => hive.bees.filter((bee) => !bee.asleep).map((bee) => ({ hive, bee, flight: beeFlight(state, hive, bee) })))
  let time = dt
  for (let n = 0; n < 1_000_000 && bees.length; n++) {
    const next = bees.reduce((a, b) => (b.bee.left < a.bee.left ? b : a))
    const wait = next.bee.left
    if (wait > time) break
    time -= wait
    for (const { bee } of bees) bee.left -= wait
    const { hive, bee, flight } = next
    const { at } = flight[bee.stop % flight.length]
    beeArrives(state, hive, bee, at, time, rng, dt - time)
    bee.stop = at === hive.at ? 0 : (bee.stop + 1) % flight.length
    bee.left = stopSeconds(hive, flight[bee.stop])
  }
  for (const { bee } of bees) bee.left = Math.max(0, bee.left - time)
}

/** Throw a seed away, for nothing. */
export function discardSeed(state: GameState, seedId: number): Outcome {
  const idx = state.seeds.findIndex((s) => s.id === seedId)
  if (idx < 0) return fail('That seed is gone.')
  state.seeds.splice(idx, 1)
  return done('Threw away a seed.')
}

