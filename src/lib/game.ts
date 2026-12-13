// Game rules as plain functions over a plain state object.
// The Svelte store wraps this; tests can use it directly.
import {
  FAMILIES, SPECIES, bloomAs, breed as breedSpecies, family, familyOf, isBroken, species, type FamilyId, type Rng, type SpeciesId,
  type Surroundings,
} from './species'
import {
  BASE_GROWTH_RATE, CATCH_REACH, MOST_PUFFS, SEED_BAG_SIZE, SEED_SECONDS, FIELD_CELLS, FIELD_SIDE, GOLDEN_CHANCE, GOLDEN_HONEY,
  BREAK_SECONDS, FILL_SECONDS, FILL_STEP, FIRST_SEED_SECONDS, flowerLevel, FIRST_SEEDS, NECTAR_SECONDS, NEW_FAMILY_CHANCE, NEW_FAMILY_MOST, NEW_FAMILY_STEP,
  PUFF_SECONDS, STARTING_HONEY, THORN_SLOWDOWN, WILD_PUFF_HONEY, WILD_PUFF_SECONDS,
  formatDuration, formatNumber, growthNeeded, honeyPerSecond,
} from './economy'
import { shapeMultipliers } from './shapes'
import {
  basketSize, beeCount, beeSpecies, cantLearn, cantLearnCell, cellPrice, cellsOf, combMult, hiveCell, ownedCells, buzzShare, fillSeconds, hiveRank, hiveSkill, knockShare, richMult, sweetMult,
  gathererSpeed, gathererCarry, gathererCount, gathererLift, puffLife, pullStrength, LOOP_MOST, legSeconds, pathLength, seedRest, tendingSeconds,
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
}

/**
 * A puff of pollen drifting across the field: wild pollen blown in from the meadow, or a flower's
 * that no bee came for. Click it (catchPuff), or let a gatherer bee or the hive's pull catch it,
 * and it becomes honey.
 * Positions are in patches: column, then row (a patch's centre is its column and row; -1 and
 * FIELD_SIDE are the meadow just outside the fence).
 */
export interface Puff {
  id: number
  from: [number, number]
  to: [number, number]
  /** Seconds it has drifted; it is gone at `life`. */
  age: number
  /** Seconds it drifts from `from` to `to` and is then gone (Linger makes it longer); missing = PUFF_SECONDS. */
  life?: number
  /** Cut short at this age, when too much pollen is drifting (MOST_PUFFS): it fades out early. */
  cut?: number
  /** How far the hive's pull has drawn it off its drift, in patches. */
  pull?: [number, number]
  honey: number
  /** A rare glinting puff of wild pollen, worth GOLDEN_HONEY. */
  golden?: boolean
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
  /** The species whose pollen it carries (from the last flower it touched), if any. */
  carry: SpeciesId | null
  /** The patch that pollen came from (a flower is never pollinated with its own pollen). */
  carryFrom?: number
  /** The pollen came from a flower in a bed (its family's shape): only rich pollen can make a hybrid. */
  rich?: boolean
  /** Pollen taken on this trip, brought home to the jar. */
  nectar?: number
  /** Flowers whose pollen it has taken this trip: it takes no more once its basket is full. */
  loads?: number
  /** Put to sleep by the player: it stays home and does nothing until woken. */
  asleep?: boolean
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
  version: 38
  /** The honey jar: every hive's bees fill it, and everything is bought with it. */
  honey: number
  seeds: Seed[]
  /** The field, row by row (FIELD_SIDE x FIELD_SIDE). */
  plots: (Flower | null)[]
  /** Species that have bloomed at least once. */
  codex: SpeciesId[]
  /** Families whose bed shape the player has found, by growing their flowers in it once. */
  beds?: FamilyId[]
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
    version: 38,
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
    nextSeed: 2,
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
  return BASE_GROWTH_RATE * (underThorns(state, index) ? 1 - THORN_SLOWDOWN : 1)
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
  const families = state.plots.map((f, i) => (f && grown[i] ? familyOf(f.species) : null))
  return shapeMultipliers(families, FIELD_SIDE)
}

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
  fillFlowers(state, dt, grownAt)
  thinPuffs(state)
  moveAir(state, dt)
  return discoveries
}

/** A grown tulip the break can reach: not broken already. */
const canBreak = (f: Flower | null): f is Flower => isMature(f) && familyOf(f.species) === 'tulip' && !isBroken(f.species)

/** Grown broken tulips right beside a patch. */
export const brokenBeside = (state: GameState, at: number) =>
  orthogonalNeighbors(at).filter((n) => {
    const f = state.plots[n]
    return isMature(f) && isBroken(f.species)
  }).length

/**
 * The break flows, over dt seconds, exactly: a grown tulip touching a broken one breaks
 * BREAK_SECONDS later (its countdown starts when the first broken one touches it, and stops if none
 * does any more), into a Rembrandt Tulip, and passes it on the same way. Anything but a grown tulip
 * stops it. A Parrot Tulip that three broken tulips touch when its break comes becomes a Viceroy
 * instead.
 */
function spreadBreaks(state: GameState, dt: number, discoveries: Discovery[]) {
  let left = dt
  for (;;) {
    state.plots.forEach((f, i) => {
      if (!f) return
      if (!canBreak(f) || !brokenBeside(state, i)) delete f.breaking
      else f.breaking ??= BREAK_SECONDS
    })
    const next = Math.min(...state.plots.map((f) => f?.breaking ?? Infinity))
    const step = Math.min(next, left)
    for (const f of state.plots) if (f?.breaking !== undefined) f.breaking -= step
    left -= step
    if (next > step || next === Infinity) return
    // Those due break together: each judged by the broken tulips touching it now.
    const due = state.plots.flatMap((f, i) => (f?.breaking !== undefined && f.breaking <= 1e-9 ? [i] : []))
    const into = due.map((i) => (state.plots[i]!.species === 'parrot-tulip' && brokenBeside(state, i) >= 3 ? 'viceroy-tulip' : 'rembrandt-tulip') as SpeciesId)
    due.forEach((i, k) => {
      const f = state.plots[i]!
      f.species = into[k]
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
  return { family: next.id, chance: Math.min(NEW_FAMILY_MOST, NEW_FAMILY_CHANCE + NEW_FAMILY_STEP * since) }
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
 * Seconds from one seed being gone to the next drifting in: quickly until you have two seeds and
 * flowers together (enough for a bee to pollinate one with the other's pollen), then rarely. Read
 * as each seed blows in, counting it.
 */
const seedWait = (state: GameState) => (seedsHad(state) < FIRST_SEEDS ? FIRST_SEED_SECONDS : SEED_SECONDS)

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
  bee.nectar = 0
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
 * and sprouts only once they bloom.
 */
export function beeHoneyPerMinute(state: GameState, hive: Hive, bee: Bee, nectar = plotNectar(state)): number {
  if (bee.asleep) return 0
  const route = beeRoute(hive, bee)
  const trip = route.length * legSeconds(hive)
  let perMinute = 0
  let perTrip = 0
  for (const at of new Set(route)) {
    if (at === hive.at || !nectar[at]) continue
    const fill = flowerFill(hive, state.plots[at]!.species)
    const every = trip / route.filter((x) => x === at).length
    const takes = trip / (every * Math.ceil(fill / every - 1e-9)) // times a trip it is emptied
    perTrip += takes
    perMinute += (pollenWorth(state, at, nectar) * takes * 60) / trip
  }
  // A basket holds only so many flowers' pollen a trip.
  return perMinute * Math.min(1, basketSize(hive) / Math.max(perTrip, 1e-9))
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
    return { path, stop: 0, left: legSeconds(hive), carry: null, nectar: 0, ...(old[k]?.asleep ? { asleep: true } : {}) }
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
  bee.nectar = 0
  dropPollen(bee)
  return done(`Bee ${k + 1} now flies ${path.shape === 'loop' ? 'a ' : ''}${pathName(hive, path)}.`)
}

/** Note the families whose bed stands complete on the field: their bed shape is found for good. */
export function findBeds(state: GameState) {
  inBed(state).forEach((bed, i) => {
    const f = state.plots[i]
    if (!bed || !f) return
    const fam = familyOf(f.species)
    if (!(state.beds ??= []).includes(fam)) state.beds.push(fam)
  })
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
 * - At its hive: the pollen of the trip goes into the jar (more with a richer comb), and it drops
 *   the pollen it carries.
 * - At a flower in bloom full of pollen it takes it (as much as its basket holds). With Seeding, a flower that gets pollen of its own
 *   family (not its own) is pollinated: it stays in bloom and lets a seed go, drifting off like pollen for you to
 *   catch (only rich pollen can make a hybrid; plain pollen gives a seed of the older parent). It
 *   then rests a while (seedRest) before it can seed again, and no seed comes while the bag is
 *   full. Either way the bee leaves the pollen there.
 *   Otherwise it carries the flower's pollen on, if the flower had any: rich from a bed, plain
 *   from anywhere else. A flower still filling has none to give.
 * Empty patches and sprouts change nothing.
 */
function beeArrives(state: GameState, hive: Hive, bee: Bee, at: number, later: number, rng: Rng, elapsed = 0) {
  if (at === hive.at) {
    if (bee.nectar) {
      const honey = bee.nectar * combMult(hive)
      state.honey += honey
      hive.made += honey
    }
    bee.nectar = 0
    bee.loads = 0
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
  } else if ((bee.loads ?? 0) < basketSize(hive)) {
    const worth = pollenWorth(state, at)
    bee.nectar = (bee.nectar ?? 0) + worth / combMult(hive)
    bee.loads = (bee.loads ?? 0) + 1
    delete f.sweet
    f.idle = -elapsed
    // Knock loose: some of it shaken free as a puff, on top.
    const knock = knockShare(hive)
    if (knock > 0) {
      const [c, r] = [at % FIELD_SIDE, Math.floor(at / FIELD_SIDE)]
      const a = rng() * 2 * Math.PI
      const life = puffLife(hive)
      state.puffs.push({
        id: state.nextId++, at, age: later, from: [c, r], to: [c + 2 * Math.cos(a), r + 2 * Math.sin(a)],
        honey: worth * knock, ...(life !== PUFF_SECONDS ? { life } : {}),
      })
    }
  }
  if (bee.carry && bee.carryFrom !== at && familyOf(bee.carry) === familyOf(f.species)) {
    // A broken tulip never sets seed (its pollen still can, on another).
    if (hiveRank(hive.skills, 'seeding') && !isBroken(f.species) && f.resting === undefined && !bagFull(state)) {
      const rich = !!bee.rich
      const [c, r] = [at % FIELD_SIDE, Math.floor(at / FIELD_SIDE)]
      const a = rng() * 2 * Math.PI
      state.puffs.push({
        id: state.nextId++, at, age: later, from: [c, r], to: [c + 2 * Math.cos(a), r + 2 * Math.sin(a)], honey: 0,
        seed: breedSpecies(f.species, bee.carry, { rich }, rng),
        label: `${flowerName(f)} × ${rich ? 'rich ' : ''}${speciesName(bee.carry)}`,
        parents: [f.species, bee.carry],
      })
      // Let go `later` seconds before the step ends (resting and puffs have already moved on for it).
      f.resting = Math.max(0, seedRest(hive) - later) || undefined
    }
    dropPollen(bee)
    return
  }
  // It only picks up pollen a flower has: none while it is filling.
  if (!ready || staining(bee, f.species)) return
  bee.carry = f.species
  bee.carryFrom = at
  // A bed's pollen only turns rich once the hive has learned Rich pollen.
  if (inBed(state)[at] && hiveRank(hive.skills, 'rich-nectar')) bee.rich = true
  else delete bee.rich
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

/** Seconds a flower's pollen takes to fill in this garden. */
export const gardenFill = (state: GameState, id: SpeciesId) => flowerFill(state.hives[0], id)

/** Seconds until a flower in bloom is full of pollen again (0 when it is full). */
export const pollenIn = (state: GameState, f: Flower) => Math.max(0, gardenFill(state, f.species) - (f.idle ?? 0))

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

/** Seconds a puff drifts from where it starts to where it ends. */
const lifeOf = (p: Puff) => p.life ?? PUFF_SECONDS
/** The age at which a puff is gone: the end of its drift, or sooner if it was cut short. */
const puffEnd = (p: Puff) => Math.min(lifeOf(p), p.cut ?? Infinity)

/** Where a puff is now, in patches (column, row): along its drift, plus where the hive drew it. */
export function puffSpot(p: Puff): [number, number] {
  const t = Math.min(1, p.age / lifeOf(p))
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
export const puffHoney = (_state: GameState, p: Puff) => (p.golden ? GOLDEN_HONEY : p.honey)

/** A puff becomes honey in the jar, made by the hive like its bees' (so it counts toward evolving). */
function takePuff(state: GameState, p: Puff): number {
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
  const golden = p.golden
  const honey = takePuff(state, p)
  return done(`${golden ? 'Golden pollen' : 'Caught pollen'}: +${formatNumber(honey)}.`)
}

/** The middle of a patch, in patches (column, row). */
const patchSpot = (at: number): [number, number] => [at % FIELD_SIDE, Math.floor(at / FIELD_SIDE)]

/** Pollen a gatherer or the hive's pull can catch: over the field, not a seed (seeds are yours). */
const catchable = (p: Puff) => !p.seed && puffInField(p)

/** Keep a hive's gatherer bees as many as it has learned: new ones start at home. */
function musterGatherers(hive: Hive): Gatherer[] {
  const want = gathererCount(hive)
  const list = (hive.gatherers ??= [])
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
  const gatherers = musterGatherers(hive)
  for (let n = 0; n < steps && (pull || gatherers.length); n++) {
    if (pull) {
      for (const p of [...state.puffs]) {
        if (!catchable(p)) continue
        const [x, y] = puffSpot(p)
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

/** Gatherer bees fly for h seconds: out to pollen, catch it, and home once full or out of work. */
function flyGatherers(state: GameState, hive: Hive, gatherers: Gatherer[], home: [number, number], h: number) {
  const carry = gathererCarry(hive)
  const lift = gathererLift(hive)
  const step = gathererSpeed(hive) * h
  for (const g of gatherers) {
    let target = g.target !== undefined ? state.puffs.find((p) => p.id === g.target) : undefined
    if (target && (!catchable(target) || puffWeight(target) > lift)) target = undefined
    if (!target && g.load.length < carry) {
      // The nearest pollen it can lift that no other gatherer is after.
      const taken = new Set(gatherers.filter((o) => o !== g).map((o) => o.target))
      let best = Infinity
      for (const p of state.puffs) {
        if (!catchable(p) || taken.has(p.id) || puffWeight(p) > lift) continue
        const [x, y] = puffSpot(p)
        const d = Math.hypot(x - g.x, y - g.y)
        if (d < best) [best, target] = [d, p]
      }
    }
    g.target = target?.id
    const [tx, ty] = target ? puffSpot(target) : home
    const d = Math.hypot(tx - g.x, ty - g.y)
    if (d > step) {
      g.x += ((tx - g.x) / d) * step
      g.y += ((ty - g.y) / d) * step
      continue
    }
    g.x = tx
    g.y = ty
    if (target) {
      g.load.push(puffHoney(state, target))
      state.puffs.splice(state.puffs.indexOf(target), 1)
      delete g.target
    } else if (g.load.length) {
      const honey = g.load.reduce((a, b) => a + b, 0)
      state.honey += honey
      hive.made += honey
      g.load = []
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
  state: GameState, dt: number, timer: 'nextPuff' | 'nextSeed', mine: (p: Puff) => boolean, wait: number | (() => number), life: number,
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
  const life = state.hives[0] ? puffLife(state.hives[0]) : PUFF_SECONDS
  stream(state, dt, 'nextPuff', (p) => p.at === undefined && !p.seed, WILD_PUFF_SECONDS, life, (age) => ({
    id: state.nextId++, ...blowIn(rng, age), honey: WILD_PUFF_HONEY, ...(life !== PUFF_SECONDS ? { life } : {}),
    ...(rng() < GOLDEN_CHANCE ? { golden: true } : {}),
  }))
  // No seeds blow in while the bag is full (one already drifting stays): the wait starts again
  // once there is room.
  if (!bagFull(state)) {
    // A seed missed while you had fewer than two: the next comes quickly again.
    if (seedsHad(state) < FIRST_SEEDS && Number.isFinite(state.nextSeed)) state.nextSeed = Math.min(state.nextSeed, FIRST_SEED_SECONDS)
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
function fillFlowers(state: GameState, dt: number, grownAt: number[]) {
  state.plots.forEach((f, i) => {
    if (!inBloom(f)) {
      delete state.plots[i]?.idle
      return
    }
    const fill = gardenFill(state, f.species)
    // A flower that bloomed partway through the step has only filled since then.
    const since = Number.isFinite(grownAt[i]) ? grownAt[i] : 0
    f.idle = Math.min(fill, (f.idle ?? 0) + dt - since)
  })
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
  const bees = state.hives.flatMap((hive) => hive.bees.filter((bee) => !bee.asleep).map((bee) => ({ hive, bee })))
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
    if (at === hive.at) bee.stop = 0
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

