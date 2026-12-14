// Game rules as plain functions over a plain state object.
// The Svelte store wraps this; tests can use it directly.
import {
  FAMILIES, SPECIES, bloomAs, breed as breedSpecies, family, familyOf, isBroken, species, type FamilyId, type Rng, type SpeciesId,
  type Surroundings,
} from './species'
import {
  BASE_GROWTH_RATE, CATCH_REACH, MOST_PUFFS, SEED_BAG_SIZE, SEED_SECONDS, FIELD_CELLS, FIELD_SIDE, GOLDEN_CHANCE, GOLDEN_HONEY,
  BREAK_SECONDS, BIZARRE_ROAD, BITTER_WORTH, BURST_PIECES, BURST_SPREAD, SHIMMER_FILL, SHIMMER_FLOW, SHIMMER_MORE, SWIFT_SPEED, SWIFT_WORTH, FILL_SECONDS, WASP_FIRST_SECONDS, WASP_WARN_SECONDS, WASP_SECONDS, WASP_LEAST_SECONDS, WASP_SPEED, WASP_STINGS, WASP_STAY, WASP_STING_SECONDS, STING_REACH, WASP_CELLS, MOST_WASPS, STUNG_SECONDS, FILL_STEP, FIRST_SEED_WAITS, flowerLevel, FIRST_SEEDS, NECTAR_SECONDS, NEW_FAMILY_CHANCE, NEW_FAMILY_MOST, NEW_FAMILY_STEP,
  PUFF_SECONDS, PUFF_LIFE, WIND_SECONDS, WIND_SHARE, STARTING_HONEY, THORN_SLOWDOWN, WILD_PUFF_HONEY, WILD_PUFF_SECONDS, WILD_PUFFS_AT_ONCE,
  formatDuration, formatNumber, growthNeeded, honeyPerSecond,
} from './economy'
import { findBedsOn, shapeMultipliers, type Bed } from './shapes'
import {
  basketSize, beeCount, beeSpecies, cantLearn, cantLearnCell, cellPrice, cellsOf, combMult, hiveCell, ownedCells, buzzShare, fillSeconds, hiveRank, hiveSkill, knockChance, knockWorth, shakeChance, richMult, sweetMult,
  gathererSpeed, gathererRest, gathererCarry, beeHealth, guardCount, guardAttack, guardHealth, guardRest, GUARD_SKILLS, GUARD_SPEED, gathererCount, gathererLift, puffLife, pullStrength, pullReach, warmthAt, LOOP_MOST, legSeconds, pathLength, seedRest, tendingSeconds,
  burstChance, swiftChance, shimmerChance, bitterChance, shimmerSeconds, wildPuffSeconds, wildPuffsAtOnce, goldenChance, wildWorth, meadowSeeds, meadowSeedSeconds, farFamily,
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
  /**
   * Seconds since a bee last took its pollen, while in bloom (counted up to the fill time): it fills
   * for FILL_SECONDS, then it is full and waits for a bee, however long that takes.
   */
  idle?: number
  /** A bee came by while it filled (Sweet visits): its next pollen taken is worth sweetMult times. */
  sweet?: boolean
  /** Growing back after giving a seed (old saves only): it blooms as the same species again, without sporting. */
  regrowing?: boolean
  /** The two species its seed was bred from; missing for a pure seed (some sports need them). */
  parents?: [SpeciesId, SpeciesId]
  /** Seconds before a bee's pollen can make it seed again (seedRest), after it let a seed go. */
  resting?: number
  /** A grown tulip touching a broken one: seconds until it breaks too (see spreadBreaks). */
  breaking?: number
  /**
   * A broken tulip: the id of the tulip its break began at, and how many steps the break had come.
   * A Viceroy also keeps every start whose fire touched it as it broke (seen): a fire from any other
   * start breaks it again.
   */
  flame?: { from: number; road: number; seen?: number[] }
}

/**
 * A puff of pollen drifting across the field: wild pollen blown in from the meadow, or a flower's
 * that no bee came for. Click it (catchPuff), or let a gatherer bee or the hive's pull catch it,
 * and it becomes honey.
 * Positions are in patches: column, then row (a patch's centre is its column and row; -1 and
 * FIELD_SIDE are the meadow just outside the fence).
 */
/** The kinds of pollen besides plain: `bit` is a piece of a popped burst puff. */
export type PollenKind = 'burst' | 'bit' | 'swift' | 'shimmer' | 'bitter'

export interface Puff {
  id: number
  from: [number, number]
  to: [number, number]
  /** Seconds it has drifted; it is gone at `life`. */
  age: number
  /** Seconds it lasts before it is gone (pollen: PUFF_LIFE, longer with Linger); missing = PUFF_SECONDS, for seeds. It drifts from `from` to `to` in PUFF_SECONDS either way. */
  life?: number
  /** Cut short at this age, when too much pollen is drifting (MOST_PUFFS): it fades out early. */
  cut?: number
  /** How far the hive's pull has drawn it off its drift, in patches. */
  pull?: [number, number]
  honey: number
  /** A rare glinting puff of wild pollen, worth GOLDEN_HONEY. */
  golden?: boolean
  /**
   * What kind of pollen it is, if not plain: a burst puff (a click pops it into bits), swift pollen
   * (fast), shimmering pollen (catching it starts a shimmer) or bitter pollen (it draws a wasp).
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
 * A bee's path: a straight line out of the hive and back the same way, or a loop out of the hive,
 * round a square and back in from the side. Both point any way the player likes; a loop also goes
 * round either way (turn 1 clockwise, -1 anticlockwise), which decides whose pollen reaches whom.
 * Size is the line's length or the loop's side in patches; missing, it is the longest the hive
 * has, and grows as the hive learns more.
 */
export interface BeePath {
  shape: 'line' | 'loop'
  way: Facing
  size?: number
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
  /** Wasp stings it has taken since it was last home. */
  wounds?: number
  /** Stung down by a wasp: seconds it still hides in the hive. */
  hiding?: number
}

/** One flower's pollen in a bee's basket. */
export interface Carried {
  species: SpeciesId
  /** The patch it came from (a flower is never pollinated with its own pollen). */
  from: number
  /** It came from a flower in a bed, once the hive learned Rich pollen: only rich pollen can make a hybrid. */
  rich?: boolean
  /** What it makes in the jar, before the comb. */
  worth: number
}

/**
 * A gatherer bee: it flies straight to drifting pollen, catches it, and brings it home once its
 * basket is full or there is nothing left it can lift. Positions in patches, like puffs.
 */
export interface Gatherer {
  x: number
  y: number
  /** What each puff it holds is worth. */
  load: number[]
  /** The puff it is flying to. */
  target?: number
  /** Seconds it still rests in the hive after bringing pollen home (or hides, stung down by a wasp). */
  rest?: number
  /** Wasp stings it has taken since it was last home. */
  wounds?: number
}

/**
 * A wasp over the field: it flies in from the edge, chases your bees and stings them, and leaves
 * after WASP_STINGS stings or WASP_STAY seconds. Positions in patches, like puffs.
 */
export interface Wasp {
  id: number
  x: number
  y: number
  /** Health left, and what it came with: a click takes 1, a guard bee its sting a second. */
  hp: number
  most: number
  /** Seconds over the field. */
  age: number
  /** Bees it has stung. */
  stings: number
  /** Seconds until it can sting again. */
  wait?: number
  /** The bee it is chasing: `b${k}` a path bee, `g${k}` a gatherer, of the first hive. */
  prey?: string
  /** On its way off the field, to this spot. */
  leaving?: [number, number]
  /** Flying leftward (its sprite turns). */
  left?: boolean
}

/** A guard bee: it waits in the hive and flies out at wasps. */
export interface Guard {
  x: number
  y: number
  /** The wasp it is flying at. */
  target?: number
  /** Wasp stings it has taken since it was last home. */
  wounds?: number
  /** Seconds it still rests in the hive, stung down. */
  rest?: number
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
  /** Its guard bees (Guard bees), missing until it has some. */
  guards?: Guard[]
}

export interface GameState {
  version: 39
  /** The honey jar: every hive's bees fill it, and everything is bought with it. */
  honey: number
  seeds: Seed[]
  /** The field, row by row (FIELD_SIDE x FIELD_SIDE). */
  plots: (Flower | null)[]
  /** Species that have bloomed at least once. */
  codex: SpeciesId[]
  /** Wasps over the field, and seconds until the next comes (missing until the first Worker bee). */
  wasps?: Wasp[]
  nextWasp?: number
  /** Wasps bitter pollen has called that have not come yet. */
  bitterWasps?: number
  /** Wasps on their way: where each will fly in, and seconds until it does (a warning shows there). */
  waspsComing?: { x: number; y: number; in: number }[]
  /** Seconds left of a shimmer: more wild pollen, and flowers filling faster. */
  shimmer?: number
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
    version: 39,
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
    nextSeed: FIRST_SEED_WAITS[0],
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

/** Seconds until the flower on a patch blooms, thorns included. */
export function plotTimeToBloom(state: GameState, index: number): number {
  const f = state.plots[index]
  return f ? timeToBloom(f, plotGrowthRate(state, index)) : 0
}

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

/** The family of each flower in bloom (which can stand in a bed), or null. */
const bedFamilies = (state: GameState, grown: boolean[] = state.plots.map(inBloom)) =>
  state.plots.map((f, i) => (f && grown[i] ? familyOf(f.species) : null))

/** The beds on the field now: those that stood stay while whole, and new ones form from free flowers. */
export const bedsOn = (state: GameState): Bed[] => findBedsOn(bedFamilies(state), FIELD_SIDE, state.standing)

/** Honey one bee visit collects from every patch right now, shape bonuses included (0 unless in bloom). */
export function plotNectar(state: GameState): number[] {
  const mult = honeyMultipliers(state)
  return state.plots.map((f, i) => (inBloom(f) ? honeyPerSecond(f.species) * mult[i] * NECTAR_SECONDS : 0))
}

/** What stands around a patch right now. */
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
  return { neighbors, sides, field: { row, col, size: FIELD_SIDE, look }, tended: !!state.plots[index]?.tended, ...(parents ? { parents } : {}) }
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
    // bird's Dog Rose can't turn white before you've had one, a tended Moth Orchid stays one).
    if (!flower.regrowing && state.codex.includes(flower.species)) flower.species = bloomAs(flower.species, surroundings(state, i))
    flower.growth = growthNeeded(flower.species)
    delete flower.tended
    delete flower.regrowing
    const found = recordBloom(state, flower.species)
    if (found) discoveries.push(found)
  }
  spreadBreaks(state, dt, discoveries)
  findBeds(state)
  for (const f of state.plots) {
    if (f?.resting === undefined) continue
    f.resting -= dt
    if (f.resting <= 0) delete f.resting
  }
  drift(state, dt, rng)
  const flying = Math.min(dt, maxProducing)
  flyBees(state, flying, rng)
  fillFlowers(state, dt, grownAt, rng)
  thinPuffs(state)
  moveAir(state, dt)
  wasps(state, dt, rng)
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

/** A flower just bloomed: add its species to the codex if it is new. */
function recordBloom(state: GameState, id: SpeciesId): Discovery | null {
  if (state.codex.includes(id)) return null
  state.codex.push(id)
  // Unknown seeds of it in the bag get their name now.
  for (const seed of state.seeds) if (!seed.parents && seed.species === id) seed.label = driftingSeedLabel(state, id)
  return { species: id }
}

/** A drifting seed is unknown until its flower has bloomed once; then it carries its name. */
export const driftingSeedLabel = (state: GameState, id: SpeciesId) => (state.codex.includes(id) ? `${speciesName(id)} seed` : 'Unknown seed')

/**
 * Families whose seeds drift in: daisies from the start, and every family whose Common flower has
 * bloomed.
 */
export const seedFamilies = (state: GameState): FamilyId[] =>
  FAMILIES.map((f) => f.id).filter((f, k) => k === 0 || state.codex.some((x) => familyOf(x) === f && species(x).tier === 1))

/**
 * Share of drifting seeds that belong to the next family not yet found: none until the family
 * before it has given its Epic flower; then NEW_FAMILY_CHANCE, and NEW_FAMILY_STEP more for every
 * flower discovered since, up to NEW_FAMILY_MOST.
 */
export function newFamilyChance(state: GameState): { family: FamilyId; chance: number } | null {
  const have = seedFamilies(state)
  const next = FAMILIES.find((f) => !have.includes(f.id))
  if (!next) return null
  const before = FAMILIES[FAMILIES.indexOf(next) - 1].id
  const kin = SPECIES.filter((x) => x.family === before && x.tier < 5)
  const epic = kin.reduce((a, b) => (b.tier >= a.tier ? b : a)).id // the last Epic: the Shasta, not the Seaside
  const at = state.codex.indexOf(epic)
  if (at < 0) return { family: next.id, chance: 0 }
  const since = state.codex.length - 1 - at
  const far = state.hives[0] ? farFamily(state.hives[0]) : 0
  return { family: next.id, chance: Math.min(NEW_FAMILY_MOST + far, NEW_FAMILY_CHANCE + NEW_FAMILY_STEP * since + far) }
}

/** The seed the wind brings next: a Common flower of a family you have, or now and then of the next. */
function driftingSeed(state: GameState, rng: Rng): SpeciesId {
  const next = newFamilyChance(state)
  const have = seedFamilies(state)
  const fam = next && rng() < next.chance ? next.family : have[Math.floor(rng() * have.length) % have.length]
  const seeds = wildSeeds(fam)
  return seeds[Math.floor(rng() * seeds.length) % seeds.length]
}

/** Seeds and flowers you have, counting a meadow seed drifting over the field now. */
const seedsHad = (state: GameState) =>
  state.seeds.length + state.plots.filter((f) => f).length + state.puffs.filter((p) => p.seed && p.at === undefined).length

/**
 * Seconds from one seed being gone to the next drifting in: the early waits (FIRST_SEED_WAITS) until
 * you have two seeds and flowers together (enough for a bee to pollinate one with the other's
 * pollen), then rarely. Read as each seed blows in, counting it.
 */
const seedWait = (state: GameState) =>
  FIRST_SEED_WAITS[seedsHad(state)] ?? (state.hives[0] ? meadowSeedSeconds(state.hives[0]) : SEED_SECONDS)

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
  if (id === 'wild-seeds' && hive === state.hives[0]) state.nextSeed = seedWait(state)
  // New paths and bees start afresh from the hive.
  if (s.spoke === 'lines' || s.spoke === 'loops' || beeCount(hive) !== hive.bees.length) resetBees(hive)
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
  if (isTaken(state, to)) return fail('The hive stands there.')
  const other = state.plots[to]
  state.plots[to] = flower
  state.plots[from] = other
  const name = isMature(flower) ? flowerName(flower) : 'Sprout'
  return done(other ? `Swapped ${name} with ${isMature(other) ? flowerName(other) : 'a sprout'}.` : `Replanted ${name}.`)
}

/**
 * Pull up a flower, grown or not. It is gone for good: flowers are not
 * sold, so nothing is paid back.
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
  return state.seeds.length >= bagSize(state)
}

/** Spaces in the seed bag. */
export const bagSize = (_state: GameState) => SEED_BAG_SIZE

const BAG_FULL = 'Your seed bag is full. Plant or throw away a seed first.'

/** "a" or "an" before a name: an Oxeye Daisy seed, a Gerbera seed. */
export const aSeed = (name: string) => `${/^[AEIOU]/i.test(name) ? 'an' : 'a'} ${name} seed`

const STEP: Record<Facing, [number, number]> = { right: [0, 1], down: [1, 0], left: [0, -1], up: [-1, 0] }
const TURN: Record<Facing, Facing> = { right: 'down', down: 'left', left: 'up', up: 'right' }
const BACK: Record<Facing, Facing> = { right: 'left', down: 'up', left: 'right', up: 'down' }

/** The longest a path of each shape can be for a hive: lines with Longer paths, loops with Loops. */
export function pathMax(hive: Hive, shape: BeePath['shape']): number {
  return shape === 'line' ? pathLength(hive) : Math.min(LOOP_MOST, hiveRank(hive.skills, 'loops'))
}

/** A path's size as flown: its own, or the longest the hive has. */
export const pathSize = (hive: Hive, p: BeePath) => Math.max(1, Math.min(p.size ?? Infinity, pathMax(hive, p.shape)))

/** Which way a loop turns after leaving the hive. */
const loopTurn = (p: BeePath): Facing => (p.turn === -1 ? BACK[TURN[p.way]] : TURN[p.way])

/** A path's name, as the player sees it: "right, 2 long" or "loop up, then right, round 1". */
export function pathName(hive: Hive, p: BeePath): string {
  const n = pathSize(hive, p)
  return p.shape === 'line' ? `${p.way}, ${n} long` : `loop ${p.way}, then ${loopTurn(p)}, ${n + 1}×${n + 1}`
}

/**
 * The patches a bee visits on a path from its hive, in order: a line out to its end (shorter where
 * the fence stops it); a loop out, across, back and along into the hive, round a square whose
 * corner is the hive (patches past the fence are skipped).
 */
export function pathCells(hive: Hive, p: BeePath): number[] {
  const n = pathSize(hive, p)
  let [r, c] = [Math.floor(hive.at / FIELD_SIDE), hive.at % FIELD_SIDE]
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
export function hivePaths(hive: Hive): number[][] {
  return hive.bees.map((bee) => pathCells(hive, bee.path))
}

/** Where a bee flies, stop by stop: a line out and back the same way, a loop once round; then home. */
export function beeRoute(hive: Hive, bee: Bee): number[] {
  const path = pathCells(hive, bee.path)
  return bee.path.shape === 'loop' ? [...path, hive.at] : [...path, ...path.slice(0, -1).reverse(), hive.at]
}

/**
 * Pollen a bee brings home a minute with the garden as it stands: the pollen of every flower in
 * bloom on its route (see pollenWorth), as much as its basket holds. A flower's pollen fills (flowerFill) before a bee
 * can take it, so a bee that comes back sooner waits for the next visit after it has filled. It is
 * an estimate for laying out the garden: it counts each bee as alone on its flowers (no Buzzing),
 * and sprouts only once they bloom. Its basket brings home the newest pollen it holds.
 */
export function beeHoneyPerMinute(state: GameState, hive: Hive, bee: Bee, nectar = plotNectar(state)): number {
  if (bee.asleep) return 0
  const route = beeRoute(hive, bee)
  const leg = legSeconds(hive)
  const trip = route.length * leg
  // Fly some trips (the route ends at home): each flower full again since its last visit gives its
  // pollen, and the basket keeps the newest. After a few to settle, a trip brings home the average.
  const taken = new Map<number, number>()
  const SETTLE = 4
  const TRIPS = 24
  let home = 0
  for (let t = 0; t < SETTLE + TRIPS; t++) {
    const bag: number[] = []
    route.forEach((at, k) => {
      if (at === hive.at || !nectar[at]) return
      const now = t * trip + (k + 1) * leg
      const last = taken.get(at)
      if (last !== undefined && now - last < flowerFill(hive, state.plots[at]!.species) - 1e-9) return
      taken.set(at, now)
      bag.push(pollenWorth(state, at, nectar))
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
export function beeTarget(hive: Hive, bee: Bee): number {
  const route = beeRoute(hive, bee)
  return route[bee.stop % route.length]
}

/**
 * Send every bee home empty-handed to start afresh (after the hive changes). Each bee keeps the
 * path it was given (a loop the hive no longer has becomes a line the same way); a new bee flies
 * straight out, the first the hive's way and the next ones round the other ways in turn.
 */
export function resetBees(hive: Hive) {
  const old = hive.bees ?? []
  const nth = (k: number): Facing => (k === 0 ? hive.facing : TURN[nth(k - 1)])
  hive.bees = Array.from({ length: beeCount(hive) }, (_, k) => {
    const was = typeof old[k]?.path === 'object' ? old[k].path : undefined // old saves numbered their paths
    const path: BeePath = !was ? { shape: 'line', way: nth(k) } : was.shape === 'loop' && !pathMax(hive, 'loop') ? { shape: 'line', way: was.way } : was
    return { path, stop: 0, left: legSeconds(hive), ...(old[k]?.asleep ? { asleep: true } : {}) }
  })
}

const samePath = (hive: Hive, a: BeePath, b: BeePath) =>
  a.shape === b.shape && a.way === b.way && pathSize(hive, a) === pathSize(hive, b) && (a.shape === 'line' || (a.turn ?? 1) === (b.turn ?? 1))

/**
 * Send bee k of the hive on `at` along a path: any way, as a line or (with Loops) a loop, any size
 * up to the longest the hive has. The longest is kept as "the longest", so it grows with the hive.
 * The bee flies home to start it.
 */
export function setBeePath(state: GameState, at: number, k: number, want: BeePath): Outcome {
  const hive = hiveOn(state, at)
  if (!hive) return fail('There is no hive there.')
  const bee = hive.bees[k]
  if (!bee) return fail('That hive has no such bee.')
  const most = pathMax(hive, want.shape)
  if (!most) return fail('Learn Loops in the hive\'s skills first.')
  if (want.size !== undefined && (want.size < 1 || want.size > most)) return fail(`That path is longer than your bees can fly yet.`)
  const path: BeePath = {
    shape: want.shape, way: want.way,
    ...(want.size !== undefined && want.size < most ? { size: want.size } : {}),
    ...(want.shape === 'loop' ? { turn: want.turn === -1 ? -1 : 1 } : {}),
  }
  if (samePath(hive, bee.path, path)) return fail(`Bee ${k + 1} already flies that path.`)
  bee.path = path
  bee.stop = 0
  bee.left = legSeconds(hive)
  dropPollen(bee)
  return done(`Bee ${k + 1} now flies ${path.shape === 'loop' ? 'a ' : ''}${pathName(hive, path)}.`)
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

/**
 * A bee arrives at a patch.
 * - At its hive: the pollen in its basket goes into the jar (more with a richer comb).
 * - At a flower in bloom, the last flower's pollen on the bee (dust), if of this one's family, is
 *   left here and may pollinate it (pollinate). Then, if the flower is full of pollen, the bee takes
 *   it: on itself for the next flower, and into its basket for the jar (keeping the newest its
 *   basket holds). Rich from a bed (with Rich pollen), plain from anywhere else.
 * Empty patches and sprouts change nothing.
 */
function beeArrives(state: GameState, hive: Hive, bee: Bee, at: number, later: number, rng: Rng, elapsed = 0) {
  if (at === hive.at) {
    const honey = (bee.bag ?? []).reduce((sum, p) => sum + p.worth, 0) * combMult(hive)
    state.honey += honey
    hive.made += honey
    dropPollen(bee)
    return
  }
  const f = state.plots[at]
  if (f && !isMature(f)) tend(state, hive, at)
  if (!inBloom(f)) return
  // Its pollen can only be taken once it has filled (see pollenReady). Taken `elapsed` seconds into
  // the step: fillFlowers() adds the whole step afterwards.
  const fill = flowerFill(hive, f.species)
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
  // Lily pollen stains: a bee carrying it keeps it past flowers of other families, and takes none of theirs.
  if (staining(bee, f.species)) return
  // It only takes pollen a flower has: none while it is filling.
  if (!ready) return
  const worth = pollenWorth(state, at)
  delete f.sweet
  f.idle = -elapsed
  // Knock loose: some of it shaken free as a puff, on top.
  if (rng() < knockChance(hive)) {
    loosen(state, at, worth * knockWorth(hive), later, rng)
    // Shaking beds: the rest of its bed lets its full pollen loose too, and fills again.
    const shake = shakeChance(hive)
    const bed = shake > 0 ? bedsOn(state).find((b) => b.at.includes(at)) : undefined
    for (const i of bed?.at ?? []) {
      const other = state.plots[i]!
      if (i === at || !pollenReady(other, elapsed, flowerFill(hive, other.species)) || rng() >= shake) continue
      loosen(state, i, pollenWorth(state, i) * knockWorth(hive), later, rng)
      delete other.sweet
      other.idle = -elapsed
    }
  }
  // A bed's pollen only turns rich once the hive has learned Rich pollen.
  const rich = inBed(state)[at] && hiveRank(hive.skills, 'rich-nectar') > 0
  bee.dust = { species: f.species, from: at, ...(rich ? { rich: true } : {}) }
  // Into the basket: past what it holds, the oldest falls out.
  // (Through bee.bag each time, not a copy: in the page the game state is a reactive proxy.)
  bee.bag ??= []
  bee.bag.push({ species: f.species, from: at, worth: worth / combMult(hive), ...(rich ? { rich: true } : {}) })
  if (bee.bag.length > basketSize(hive)) bee.bag.shift()
}

/** Some of a flower's pollen shaken loose: a puff drifting off from its patch, `age` seconds old. */
function loosen(state: GameState, at: number, honey: number, age: number, rng: Rng) {
  const [c, r] = [at % FIELD_SIDE, Math.floor(at / FIELD_SIDE)]
  const a = rng() * 2 * Math.PI
  const hive = state.hives[0] as Hive | undefined
  const life = hive ? puffLife(hive) : PUFF_LIFE
  const burst = hive && burstChance(hive) > 0 && rng() < burstChance(hive)
  state.puffs.push({
    id: state.nextId++, at, age, from: [c, r], to: [c + 2 * Math.cos(a), r + 2 * Math.sin(a)], honey, life, ...(burst ? { kind: 'burst' as const } : {}),
  })
}

/**
 * A bee leaves a flower's pollen on another flower. With Seeding, pollen of the flower's own family
 * (not its own) makes it let a seed go, drifting off like pollen for you to catch: only rich pollen
 * can make a hybrid. It then rests (seedRest) before it can seed again; no seed comes while the
 * seed bag is full, and a broken tulip never sets seed (its pollen still can, on another).
 */
function pollinate(state: GameState, hive: Hive, f: Flower, at: number, p: Omit<Carried, 'worth'>, later: number, rng: Rng) {
  if (p.from === at || familyOf(p.species) !== familyOf(f.species)) return
  if (!hiveRank(hive.skills, 'seeding') || isBroken(f.species) || f.resting !== undefined || bagFull(state)) return
  const rich = !!p.rich
  const [c, r] = [at % FIELD_SIDE, Math.floor(at / FIELD_SIDE)]
  const a = rng() * 2 * Math.PI
  state.puffs.push({
    id: state.nextId++, at, age: later, from: [c, r], to: [c + 2 * Math.cos(a), r + 2 * Math.sin(a)], honey: 0,
    seed: breedSpecies(f.species, p.species, { rich }, rng),
    label: `${flowerName(f)} × ${rich ? 'rich ' : ''}${speciesName(p.species)}`,
    parents: [f.species, p.species],
  })
  // Let go `later` seconds before the step ends (resting and puffs have already moved on for it).
  f.resting = Math.max(0, seedRest(hive, f.species) - later) || undefined
}

/**
 * What a flower's pollen is worth when taken now, in the jar: its nectar, times the bees' species,
 * sweet pollen's worth (Sweet visits) and rich pollen's (Rich pollen, in a bed).
 */
export function pollenWorth(state: GameState, at: number, nectar = plotNectar(state)): number {
  const hive = state.hives[0]
  if (!hive) return nectar[at]
  const f = state.plots[at]
  return nectar[at] * combMult(hive) * (f?.sweet ? sweetMult(hive) : 1) * (inBed(state)[at] ? richMult(hive) : 1) // 1 until Rich pollen
}

/**
 * A bee of a hive with Tending bees visits a growing flower: it grows by some seconds' worth, at
 * the patch's own rate (so an orchid with no host gets nothing, and thorns slow it too), and counts
 * as tended (a tended Moth Orchid may bloom as a Vanilla Orchid). It
 * stops just short of grown, so the flower blooms in the next tick like any other, sports and all.
 */
function tend(state: GameState, hive: Hive, at: number) {
  const f = state.plots[at]!
  const boost = tendingSeconds(hive) * plotGrowthRate(state, at)
  if (boost <= 0) return
  f.growth = Math.min(f.growth + boost, growthNeeded(f.species) - 1e-6)
  f.tended = true
}

/**
 * Seconds a flower's pollen takes to fill: FILL_SECONDS at level 1, FILL_STEP times longer each
 * level up; the hive's Quick fill shortens it.
 */
export const flowerFill = (hive: Hive | undefined, id: SpeciesId) =>
  (hive ? fillSeconds(hive) : FILL_SECONDS) * FILL_STEP ** (flowerLevel(id) - 1)

/** Seconds a flower's pollen takes to fill in this garden, on a bee's path (Quick fill counts there). */
export const gardenFill = (state: GameState, id: SpeciesId) => flowerFill(state.hives[0], id)

/** Patches some awake bee flies over: Quick fill only speeds flowers there. */
export const onBeePaths = (state: GameState) =>
  new Set(state.hives.flatMap((h) => h.bees.filter((b) => !b.asleep).flatMap((b) => beeRoute(h, b))))

/** Seconds the flower on a patch takes to fill: with the hive's Quick fill only on a bee's path. */
export const plotFill = (state: GameState, at: number, paths = onBeePaths(state)) =>
  flowerFill(paths.has(at) ? state.hives[0] : undefined, state.plots[at]!.species) / plotWarmth(state, at)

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
 * pull, and a gatherer needs Strong legs to lift it.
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
    if (bagFull(state)) return fail(BAG_FULL)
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
  const what = golden ? 'Golden pollen' : kind === 'swift' ? 'Swift pollen' : kind === 'bitter' ? 'Bitter pollen: a wasp is coming' : kind === 'shimmer' ? 'Shimmering pollen: the meadow shimmers' : 'Caught pollen'
  return done(`${what}: +${formatNumber(honey)}.`)
}

/** A burst puff, clicked, pops: BURST_PIECES bits fly apart from where it was, each worth what it was. */
function popBurst(state: GameState, p: Puff) {
  const [x, y] = puffSpot(p)
  const inside = (v: number) => Math.max(-0.4, Math.min(FIELD_SIDE - 0.6, v))
  const life = state.hives[0] ? puffLife(state.hives[0]) : PUFF_LIFE
  state.puffs.splice(state.puffs.indexOf(p), 1)
  for (let k = 0; k < BURST_PIECES; k++) {
    const a = (2 * Math.PI * k) / BURST_PIECES + p.id
    state.puffs.push({
      id: state.nextId++, from: [x, y], to: [inside(x + BURST_SPREAD * Math.cos(a)), inside(y + BURST_SPREAD * Math.sin(a))],
      age: 0, drift: 1.2, life, honey: p.honey, kind: 'bit',
    })
  }
}

/** Pollen caught, by you, a gatherer or the pull: shimmering pollen starts a shimmer, bitter calls a wasp. */
function caught(state: GameState, p: Puff) {
  const hive = state.hives[0]
  if (p.kind === 'shimmer' && hive) state.shimmer = (state.shimmer ?? 0) + shimmerSeconds(hive)
  if (p.kind === 'bitter') state.bitterWasps = (state.bitterWasps ?? 0) + 1
}

/** The middle of a patch, in patches (column, row). */
const patchSpot = (at: number): [number, number] => [at % FIELD_SIDE, Math.floor(at / FIELD_SIDE)]

/**
 * Pollen a gatherer or the hive's pull can catch: over the field, not a seed (seeds are yours), and
 * not a burst puff (only a click pops it; its bits they can take).
 */
const catchable = (p: Puff) => !p.seed && p.kind !== 'burst' && puffInField(p)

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
    flyGatherers(state, hive, gatherers, home, h)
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
 * Gatherer bees fly for h seconds: out to pollen, catch it, and home once full or out of work. Each
 * heads for where its puff will be, and only chases puffs it can reach before they are gone.
 */
function flyGatherers(state: GameState, hive: Hive, gatherers: Gatherer[], home: [number, number], h: number) {
  const carry = gathererCarry(hive)
  const lift = gathererLift(hive)
  const speed = gathererSpeed(hive)
  const step = speed * h
  const reachable = (p: Puff, g: Gatherer) => intercept(p, g.x, g.y, speed).t < puffEnd(p) - p.age
  for (const g of gatherers) {
    // Resting in the hive after a trip.
    if (g.rest !== undefined) {
      g.rest -= h
      if (g.rest > 1e-9) continue
      delete g.rest
    }
    // Full: straight home.
    if (g.load.length >= carry) delete g.target
    let target = g.target !== undefined ? state.puffs.find((p) => p.id === g.target) : undefined
    if (target && (!catchable(target) || puffWeight(target) > lift || !reachable(target, g))) target = undefined
    if (!target && g.load.length < carry) {
      // The pollen it can lift and reach soonest that no other gatherer is after.
      const taken = new Set(gatherers.filter((o) => o !== g).map((o) => o.target))
      let best = Infinity
      for (const p of state.puffs) {
        if (!catchable(p) || taken.has(p.id) || puffWeight(p) > lift) continue
        const { t } = intercept(p, g.x, g.y, speed)
        if (t < best && t < puffEnd(p) - p.age) [best, target] = [t, p]
      }
    }
    g.target = target?.id
    if (target) {
      const [px, py] = puffSpot(target)
      // Close enough to catch this step: it is caught.
      if (Math.hypot(px - g.x, py - g.y) <= step) {
        g.x = px
        g.y = py
        g.load.push(puffHoney(state, target))
        caught(state, target)
        state.puffs.splice(state.puffs.indexOf(target), 1)
        delete g.target
        continue
      }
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
    if (!target && g.load.length) {
      const honey = g.load.reduce((a, b) => a + b, 0)
      state.honey += honey
      hive.made += honey
      g.load = []
      g.rest = gathererRest(hive)
      delete g.wounds
    }
  }
}

// Wasps and guard bees.

/** How far the hive has grown, for the wasps: its cells of the comb, the guard cells aside. */
export function waspThreat(hive: Hive): number {
  return [...ownedCells(hive)].filter((id) => !GUARD_SKILLS.includes(hiveCell(id)!.skill)).length
}
/** A new wasp's health: 1 at first, twice as much for every WASP_CELLS cells the comb has grown. */
export const waspHealth = (hive: Hive) => 2 ** Math.floor(waspThreat(hive) / WASP_CELLS)
/** How many wasps can be over the field at once: one more for every 2 × WASP_CELLS cells. */
export const waspsAtOnce = (hive: Hive) => Math.min(MOST_WASPS, 1 + Math.floor(waspThreat(hive) / (2 * WASP_CELLS)))
/** Seconds between wasps: sooner the more the comb has grown. */
export const waspGap = (hive: Hive) => Math.max(WASP_LEAST_SECONDS, WASP_SECONDS - waspThreat(hive))

/** Where a path bee is now, in patches, or null when it is in the hive (asleep, hiding, or just home). */
export function beeSpot(hive: Hive, bee: Bee): [number, number] | null {
  if (bee.asleep || bee.hiding !== undefined) return null
  const route = beeRoute(hive, bee)
  const to = patchSpot(route[bee.stop % route.length])
  const from = patchSpot(route[(bee.stop - 1 + route.length) % route.length])
  const t = Math.min(1, Math.max(0, 1 - bee.left / legSeconds(hive)))
  const at: [number, number] = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]
  const home = patchSpot(hive.at)
  return Math.hypot(at[0] - home[0], at[1] - home[1]) < 0.3 ? null : at
}

/** Where a gatherer is, or null when it is in the hive. */
function gathererSpot(hive: Hive, g: Gatherer): [number, number] | null {
  const home = patchSpot(hive.at)
  return g.rest !== undefined || Math.hypot(g.x - home[0], g.y - home[1]) < 0.3 ? null : [g.x, g.y]
}

/** The bee a wasp key names, and where it is now (null if it is gone or in the hive). */
function preySpot(hive: Hive, key: string): [number, number] | null {
  const k = Number(key.slice(1))
  if (key[0] === 'b') return hive.bees[k] ? beeSpot(hive, hive.bees[k]) : null
  const g = hive.gatherers?.[k]
  return g ? gathererSpot(hive, g) : null
}

/** Pollen a bee drops when a wasp stings it down: a puff where it was, to catch. */
function spill(state: GameState, hive: Hive, at: [number, number], honey: number) {
  if (honey <= 0) return
  state.puffs.push({ id: state.nextId++, from: [...at], to: [...at], age: 0, honey, life: puffLife(hive) })
}

/** A wasp stings a bee: once stung as often as its health, it drops its pollen and hides in the hive. */
function sting(state: GameState, hive: Hive, key: string, at: [number, number]): boolean {
  const k = Number(key.slice(1))
  if (key[0] === 'b') {
    const bee = hive.bees[k]
    bee.wounds = (bee.wounds ?? 0) + 1
    if (bee.wounds < beeHealth(hive)) return false
    spill(state, hive, at, (bee.bag ?? []).reduce((a, c) => a + c.worth, 0) * combMult(hive))
    delete bee.bag
    delete bee.dust
    delete bee.wounds
    bee.hiding = STUNG_SECONDS
    bee.stop = 0
    bee.left = legSeconds(hive)
    return true
  }
  const g = hive.gatherers![k]
  g.wounds = (g.wounds ?? 0) + 1
  if (g.wounds < beeHealth(hive)) return false
  spill(state, hive, at, g.load.reduce((a, b) => a + b, 0))
  const [x, y] = patchSpot(hive.at)
  Object.assign(g, { x, y, load: [], rest: STUNG_SECONDS })
  delete g.target
  delete g.wounds
  return true
}

/** Fly from (x, y) towards (tx, ty) by step: the new spot, and whether it got there. */
function flyTo(x: number, y: number, tx: number, ty: number, step: number): [number, number, boolean] {
  const d = Math.hypot(tx - x, ty - y)
  if (d <= step) return [tx, ty, true]
  return [x + ((tx - x) / d) * step, y + ((ty - y) / d) * step, false]
}

/** Keep a hive's guard bees as many as it has learned: new ones start at home. */
function musterGuards(hive: Hive): Guard[] {
  hive.guards ??= []
  const list = hive.guards // read back: in the page it is a reactive proxy
  const [x, y] = patchSpot(hive.at)
  while (list.length < guardCount(hive)) list.push({ x, y })
  if (list.length > guardCount(hive)) list.length = guardCount(hive)
  return list
}

/**
 * Wasps for dt seconds: the next one comes in from the field's edge when its time is up; each
 * chases the nearest bee out on the field and stings it, fights back the guard bees on it, and
 * leaves after WASP_STINGS stings or WASP_STAY seconds. Guard bees fly at them. While the player is
 * away (a long dt) no wasps come, and those there have gone.
 */
function wasps(state: GameState, dt: number, rng: Rng) {
  const hive = state.hives[0]
  for (const h of state.hives)
    for (const bee of h.bees) {
      if (bee.hiding === undefined) continue
      bee.hiding -= dt
      if (bee.hiding <= 0) delete bee.hiding
    }
  if (!hive?.bees.length) return
  const guards = musterGuards(hive)
  const home = patchSpot(hive.at)
  state.wasps ??= []
  const list = state.wasps // read back: a reactive proxy in the page
  state.waspsComing ??= []
  const coming = state.waspsComing
  if (dt > 1) {
    list.length = 0
    coming.length = 0
    delete state.bitterWasps
    for (const g of guards) Object.assign(g, { x: home[0], y: home[1] }, { target: undefined, wounds: undefined, rest: undefined })
    return
  }
  // A wasp is sighted at a spot just off the field's edge; it flies in from there WASP_WARN_SECONDS on.
  const sight = () => {
    const side = FIELD_SIDE
    const along = rng() * (side - 1)
    const edges: [number, number][] = [[-1, along], [side, along], [along, -1], [along, side]]
    const [x, y] = edges[Math.floor(rng() * 4) % 4]
    coming.push({ x, y, in: WASP_WARN_SECONDS })
  }
  state.nextWasp ??= WASP_FIRST_SECONDS
  state.nextWasp -= dt
  if (state.nextWasp <= 0) {
    if (list.length + coming.length < waspsAtOnce(hive)) sight()
    state.nextWasp = waspGap(hive)
  }
  // Bitter pollen's wasps are sighted at once, however many are out.
  for (; (state.bitterWasps ?? 0) > 0; state.bitterWasps!--) sight()
  delete state.bitterWasps
  for (const c of [...coming]) {
    c.in -= dt
    if (c.in > 0) continue
    coming.splice(coming.indexOf(c), 1)
    const hp = waspHealth(hive)
    list.push({ id: state.nextId++, x: c.x, y: c.y, hp, most: hp, age: 0, stings: 0 })
  }
  const steps = Math.ceil(dt / 0.1)
  const h = dt / steps
  for (let n = 0; n < steps; n++) {
    flyGuards(hive, guards, list, home, h)
    for (const w of [...list]) waspStep(state, hive, guards, w, h)
  }
}

/** One wasp for h seconds. */
function waspStep(state: GameState, hive: Hive, guards: Guard[], w: Wasp, h: number) {
  const list = state.wasps!
  w.age += h
  w.wait = Math.max(0, (w.wait ?? 0) - h)
  if (!w.leaving && (w.stings >= WASP_STINGS || w.age >= WASP_STAY)) {
    // Off the field by the nearest edge.
    const side = FIELD_SIDE
    const out: [number, number][] = [[-1.5, w.y], [side + 0.5, w.y], [w.x, -1.5], [w.x, side + 0.5]]
    w.leaving = out.reduce((a, b) => (Math.hypot(b[0] - w.x, b[1] - w.y) < Math.hypot(a[0] - w.x, a[1] - w.y) ? b : a))
    delete w.prey
  }
  if (w.leaving) {
    const [x, y, there] = flyTo(w.x, w.y, ...w.leaving, WASP_SPEED * h)
    w.left = x < w.x
    Object.assign(w, { x, y })
    if (there) list.splice(list.indexOf(w), 1)
    return
  }
  // A guard bee on it: it stings that back.
  const guard = guards.find((g) => g.rest === undefined && g.target === w.id && Math.hypot(g.x - w.x, g.y - w.y) <= STING_REACH)
  if (guard) {
    if (!w.wait) {
      w.wait = WASP_STING_SECONDS
      guard.wounds = (guard.wounds ?? 0) + 1
      if (guard.wounds >= guardHealth(hive)) {
        const [x, y] = patchSpot(hive.at)
        Object.assign(guard, { x, y, rest: guardRest(hive) })
        delete guard.target
        delete guard.wounds
      }
    }
    return
  }
  // Its bee, or the nearest one out on the field.
  let at = w.prey ? preySpot(hive, w.prey) : null
  if (!at) {
    delete w.prey
    let best = Infinity
    const keys = [...hive.bees.map((_, k) => `b${k}`), ...(hive.gatherers ?? []).map((_, k) => `g${k}`)]
    for (const key of keys) {
      const p = preySpot(hive, key)
      const d = p ? Math.hypot(p[0] - w.x, p[1] - w.y) : Infinity
      if (d < best) [best, w.prey, at] = [d, key, p]
    }
  }
  // Nothing to chase: it hangs about over the middle of the field.
  const [tx, ty] = at ?? [(FIELD_SIDE - 1) / 2, (FIELD_SIDE - 1) / 2]
  if (at && Math.hypot(tx - w.x, ty - w.y) <= STING_REACH) {
    if (!w.wait) {
      w.wait = WASP_STING_SECONDS
      w.stings++
      if (sting(state, hive, w.prey!, at)) delete w.prey
    }
    return
  }
  const [x, y] = flyTo(w.x, w.y, tx, ty, WASP_SPEED * h)
  if (Math.abs(x - w.x) > 1e-3) w.left = x < w.x
  Object.assign(w, { x, y })
}

/** Guard bees for h seconds: out at the nearest wasp, stinging it, home when none is left. */
function flyGuards(hive: Hive, guards: Guard[], wasps: Wasp[], home: [number, number], h: number) {
  const attack = guardAttack(hive)
  for (const g of guards) {
    if (g.rest !== undefined) {
      g.rest -= h
      if (g.rest > 1e-9) continue
      delete g.rest
    }
    let w = g.target !== undefined ? wasps.find((x) => x.id === g.target && !x.leaving) : undefined
    if (!w) {
      let best = Infinity
      for (const x of wasps) {
        const d = Math.hypot(x.x - g.x, x.y - g.y)
        if (!x.leaving && d < best) [best, w] = [d, x]
      }
    }
    g.target = w?.id
    if (!w) {
      const [x, y, there] = flyTo(g.x, g.y, ...home, GUARD_SPEED * h)
      Object.assign(g, { x, y })
      if (there) delete g.wounds // home: its stings heal
      continue
    }
    if (Math.hypot(w.x - g.x, w.y - g.y) <= STING_REACH) {
      w.hp -= attack * h
      if (w.hp <= 0) {
        wasps.splice(wasps.indexOf(w), 1)
        delete g.target
      }
      continue
    }
    const [x, y] = flyTo(g.x, g.y, w.x, w.y, GUARD_SPEED * h)
    Object.assign(g, { x, y })
  }
}

/** Swat a wasp: each click takes 1 of its health, and at none it is dead. */
export function swatWasp(state: GameState, id: number): Outcome {
  if (state.paused) return fail('The garden is paused.')
  const list = state.wasps ?? []
  const w = list.find((x) => x.id === id)
  if (!w) return fail('That wasp is gone.')
  w.hp -= 1
  if (w.hp > 0) return done(`Swatted the wasp: ${Math.ceil(w.hp)} to go.`)
  list.splice(list.indexOf(w), 1)
  return done('Swatted the wasp away for good.')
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
  const kinds: [PollenKind, number][] = [['shimmer', shimmerChance(hive)], ['bitter', bitterChance(hive)], ['swift', swiftChance(hive)], ['burst', burstChance(hive)]]
  for (const [kind, chance] of kinds) if (chance > 0 && rng() < chance) return kind
  return undefined
}

/** A puff blown in from the meadow, from one side of the field to the other, age seconds ago. */
function blowIn(rng: Rng, age: number): Pick<Puff, 'from' | 'to' | 'age'> {
  const side = FIELD_SIDE
  const along = () => rng() * (side - 1)
  // From a patch out in the meadow (where it fades in) to a patch out on the far side.
  const [near, far] = [-1.5, side + 0.5]
  const edges: [number, number][][] = [
    [[near, along()], [far, along()]], [[far, along()], [near, along()]],
    [[along(), near], [along(), far]], [[along(), far], [along(), near]],
  ]
  const [from, to] = edges[Math.floor(rng() * 4) % 4]
  return { from, to, age }
}

/**
 * One stream of puffs from the meadow, one on the field at a time: its timer only runs while none
 * of its puffs is on the field, and once it runs out the next blows in and the timer starts again
 * at gap. Called before the puffs age by dt; whole cycles of offline time are skipped.
 */
function stream(
  state: GameState, dt: number, timer: 'nextSeed', mine: (p: Puff) => boolean, wait: number | (() => number), life: number,
  make: (age: number) => Puff,
) {
  const gap = typeof wait === 'number' ? wait : wait()
  const on = state.puffs.find(mine)
  const run = on ? Math.max(0, on.age + dt - puffEnd(on)) : dt
  state[timer] -= run
  if (state[timer] > 0) return
  const age = -state[timer] % (life + gap)
  if (age < life) {
    state.puffs.push(make(age - dt)) // aged by dt with the others below
    state[timer] = typeof wait === 'number' ? wait : wait()
  } else state[timer] = gap - (age - life)
}

/**
 * The wind, for dt seconds: puffs drift on and blow away after PUFF_SECONDS. Wild pollen and seeds
 * blow in from the meadow, one of each at a time, across the field from one side to the other.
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
  let wild = state.puffs.filter((p) => p.at === undefined && !p.seed && p.kind !== 'bit' && p.age < puffEnd(p)).length
  if (wild < most) {
    state.nextPuff -= dt
    // Only the last few of a long stretch are still drifting at its end.
    const late = (most - wild - 1) * gap
    if (-state.nextPuff > late + gap) state.nextPuff = -(late + (-state.nextPuff % gap))
    const worth = hive ? wildWorth(hive) : 1
    while (state.nextPuff <= 0 && wild < most) {
      const golden = rng() < (hive ? goldenChance(hive) : GOLDEN_CHANCE)
      const kind = golden ? undefined : wildKind(hive, rng)
      const times = kind === 'swift' ? SWIFT_WORTH : kind === 'bitter' ? BITTER_WORTH : 1
      state.puffs.push({
        id: state.nextId++, ...blowIn(rng, -state.nextPuff - dt), honey: (golden ? GOLDEN_HONEY : WILD_PUFF_HONEY) * worth * times,
        life, ...(golden ? { golden: true } : {}), ...(kind ? { kind } : {}), ...(kind === 'swift' ? { drift: PUFF_SECONDS / SWIFT_SPEED } : {}),
      })
      wild++
      state.nextPuff += gap
    }
  }
  // Seeds blow in only once the hive has Meadow seeds, and none while the bag is full (one already
  // drifting stays): the wait starts again once there is room.
  if (hive && meadowSeeds(hive) && !bagFull(state)) {
    // A seed missed while you had fewer than two: the next comes after the same early wait.
    if (seedsHad(state) < FIRST_SEEDS && Number.isFinite(state.nextSeed)) state.nextSeed = Math.min(state.nextSeed, seedWait(state))
    stream(state, dt, 'nextSeed', (p) => !!p.seed && p.at === undefined, () => seedWait(state), PUFF_SECONDS, (age) => ({
      id: state.nextId++, ...blowIn(rng, age), honey: 0, seed: driftingSeed(state, rng),
    }))
  }
  for (const p of state.puffs) p.age += dt
  for (let i = state.puffs.length - 1; i >= 0; i--) if (state.puffs[i].age >= puffEnd(state.puffs[i])) state.puffs.splice(i, 1)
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

/** Lily pollen stains: a bee carrying it keeps it past flowers of other families, taking none of theirs. */
const staining = (bee: Bee, next: SpeciesId) =>
  familyOf(next) !== 'lily' && !!bee.dust && familyOf(bee.dust.species) === 'lily'

/**
 * Fly every bee of every hive for dt seconds, arrival by arrival in time order (so bees sharing
 * patches see each other's work, and offline time counts too). Each bee keeps flying the path the
 * player gave it (setBeePath()).
 */
function flyBees(state: GameState, dt: number, rng: Rng) {
  const bees = state.hives.flatMap((hive) => hive.bees.filter((bee) => !bee.asleep && bee.hiding === undefined).map((bee) => ({ hive, bee })))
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
    beeArrives(state, hive, bee, at, time, rng, dt - time)
    bee.stop = (bee.stop + 1) % route.length
    if (at === hive.at) {
      bee.stop = 0
      delete bee.wounds // home: its stings heal
    }
    bee.left = legSeconds(hive)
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

