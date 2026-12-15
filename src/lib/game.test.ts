import { fillTunes } from './bells'
import { describe, expect, it } from 'vitest'
import {
  FAMILIES, canBecome, HYBRIDS, SPECIES, WILD_SPECIES, bloomAs, breed, familyOf, findHybrid, species, speciesIn,
  type SpeciesId, type Surroundings,
  type FamilyId, BED_CHAPTER,
} from './species'
import { HEADS } from './flowerHeads'
import { beeColours, dyeAt, sunlight, turnIris } from './game'
import { beamsOf, type Colour } from './light'
import {
  bagFull, puffHoney, setBeePath, beeRoute, beeFlight, bellAt, tuneSlots, beeTarget, doorsOn, hivePaths, learnHiveSkill, learnHiveCell, newHive as makeHive, resetBees, pathCells, pathCloses, pathMax, pathName, nextPathSteps, shapedPath, type ShapedPath, CENTRE, inBloom, timeToBloom,
  discardSeed, orthogonalNeighbors, moveFlower, seeDiscovery, isMature, newGame, plant, hiveOn, isTaken,
  tick, plotNectar, honeyMultipliers, honeyPerMinute, hiveHoneyPerMinute,
  underThorns, needsHost, digUp, pullWorth, startOver, forgetLostBeds, plotTimeToBloom, bagSize,
  nextPrice, setBeeAsleep, setPaused, wildSeeds, seedFamilies, newFamilyChance, beeHoneyPerMinute,
  catchPuff, seedWorth, seedUseful, puffSpot, puffInField, puffShown, puffWeight, pollenReady, pollenWorth, flowerFill, pollenIn, pollenStats, growthStats, carriedPollen, recentPollen, RECENT_SECONDS, plotFill, plotWarmth, plotGrowthRate, inBed, bedsOn,
  type Bee, type Puff, type Flower, type GameState, type Hive, type Facing, dewReady, takeDew, mixedSeeds, tooHeavy, firesReaching, currentChapter, bedsOpen, petalsLeft } from './game'
import {
  placeHiveForOldSave, refundRemovedHiveSkills, toFixedHive, toGrowingPaths, toHiveTree, toHoneyJar, toNoStorage, toPollen, toDriftingSeeds, toBeePaths, toSpokedTree, toSpeciesCells, toPollenPrices, toEvenRanks, toSeedPuffs, toSeedingCell, toBreakChapter, toQuietGarden, toDrawnPaths, toSteppedFlowers, withoutGoneSkills, toWiderField, widerIndex,
  type OldState, toTendingClusters, toChapterLadder } from './legacy'
import {
  BEE_LEG_SECONDS, BIZARRE_ROAD, BREAK_SECONDS, FIELD_SIDE, MOST_PUFFS, NECTAR_SECONDS, SEED_REST_SECONDS, SEED_BAG_SIZE,
  GOLDEN_HONEY, MEADOW_SEED_LIFE, PUFF_SECONDS, PUFF_LIFE, WIND_SECONDS, WIND_SHARE, FILL_SECONDS, FILL_STEP, WILD_PUFF_HONEY, WILD_PUFF_SECONDS, WILD_PUFFS_AT_ONCE,
  FIRST_SEED_SECONDS, seedRestOf, SEED_SECONDS,
  THORN_SLOWDOWN, flowerValue, formatDuration, growthNeeded,
  honeyPerSecond, flowerLevel, LEVEL_STEP,
} from './economy'
import { FAMILY_SHAPE, SHAPE_BONUS } from './shapes'
import { BURST_SCENT, SWIFT_SCENT, shimmerSeconds, WARMTH, WARM_REACH, SPURTS_TO_BLOOM, TENDING_CLUSTERS, DEW_SECONDS, DEW_WORTH, spurtBoost, hiveRank, SEED_WIND, SEED_MIX, GATHERER_CARRY } from './hives'
import { THORN_POLLEN, BURST_PIECES, SWIFT_WORTH, SWIFT_SPEED, SHIMMER_SECONDS, SHIMMER_FILL, SHIMMER_MORE } from './economy'
import { LUSH_MEADOW, GUST_SECONDS, GUST_PUFFS, GUST_LEAD, BIG_BASKETS, WIDE_SWEEP, wildWorth, LAST_BLOOM, FIRST_GATHERER_PRICE, MEADOW_SEEDS_PRICE, SWEET_SCENT_PRICE, RICH_MEADOW, GOLDEN_SCENT, SWEET_SCENT, wildPuffSeconds, wildPuffsAtOnce } from './hives'
import {
  BASKETS, BEE_SPECIES, BUZZ, PULL, PULL_REACH, LINGER, pullStrength, puffLife, GATHERER_SPEED, GATHERER_REST, GATHERER_WAIT, GATHERER_FULL, QUICK_REST, gathererRest, gathererCarry, KNOCK_CHANCE, KNOCK_WORTH, beeSpecies, HIVE_SKILLS, PRICE_BASE, PRICE_RANK, PRICE_RING, QUICK_FILL, SPURTS, SPURT_LENGTHS, SPURT_SECONDS, WORKER_BEE_PRICE, SEEDING_PRICE, hiveSkill, combMult,
  skillPrice, skillNeeds, RUMBLE_WORTH, SEED_BURST, SEED_BURST_PIECES, cantLearn, cantLearnCell, cellsOf, hiveCell, HIVE_CELLS, ownedCells, touching, cellPrice, TIER_PRICES, knockWorth, cellEffect, LONGER_PATHS_PRICE, type HiveSkillId,
} from './hives'
import { RARITIES, rarityOf } from './rarity'
import { howFound } from './discovery'

/** Rolls high: every random pick (a plain-pollen seed's parent, a bird's seed and spot) takes the last option. */
const noLuck = () => 0.999
/** Rolls low: every random pick takes the first option. */
const luck = () => 0

/**
 * A hive with its first bee (Worker bee learned) and a basket of one, so each flower gets the
 * pollen of the one before it.
 */
function newHive(at: number, facing: Facing): Hive {
  const h = makeHive(at, facing)
  h.skills = { 'worker-bee': 1 }
  resetBees(h)
  return h
}

/**
 * Learn the next rank of a skill: the skills it needs are given, and the comb is grown out to its
 * next cell for free (the cells it grows from, with no rank of their skill: they do nothing), then
 * its pollen is paid (given for the test).
 */
function teach(s: GameState, at: number, id: HiveSkillId) {
  const h = hiveOn(s, at)
  if (h) {
    for (let b = skillNeeds(id); b; b = skillNeeds(b.id)) if (!h.skills[b.id]) h.skills[b.id] = 1
    const have = ownedCells(h)
    const goal = cellsOf(id).find((c) => !have.has(c.id))
    const path: string[] = []
    for (let c = goal?.from; c && c !== 'hive'; c = hiveCell(c)!.from) if (!have.has(c)) path.push(c)
    h.cells = [...have, ...path]
    s.honey += nextPrice(h, id)
  }
  return learnHiveSkill(s, at, id)
}

/**
 * A game with and the given flowers planted: cell -> species, or [species, grown?].
 * The hive is put in the top-left corner facing the fence, so its bee has no path and stays out of the way.
 * Every species is in the codex already (a species never seen blooms as itself first; see that test).
 */
function field(cells: Record<number, SpeciesId | [SpeciesId, boolean]>): GameState {
  const s = garden()
  s.codex = SPECIES.map((x) => x.id)
  s.hives = [newHive(0, 'up')]
  s.hives[0].bees[0].path = [] // it stays home, out of the way
  for (const [i, v] of Object.entries(cells)) {
    const [id, grown] = Array.isArray(v) ? v : [v, false]
    // A grown flower starts full of pollen, so a bee's first visit takes it.
    s.plots[+i] = { id: s.nextId++, species: id, growth: grown ? growthNeeded(id) : 0, ...(grown ? { idle: flowerFill(undefined, id) } : {}) }
  }
  return s
}

/** A field whose hive stands on patch 22 facing right, its paths two patches long: the bee flies to 23, then 24. */
function pathField(cells: Record<number, SpeciesId | [SpeciesId, boolean]>): GameState {
  const s = field(cells)
  s.hives = [twoPatchHive(22, 'right')]
  return s
}

/** A garden a little way in: a hive on 23, facing right (bee: 24, 25). */
function garden(): GameState {
  const s = newGame()
  s.nextPuff = Infinity // no wild pollen or seeds unless a test asks for them
  s.nextSeed = Infinity
  s.hives = [twoPatchHive(23, 'right')]
  s.nextId = 2
  return s
}

/** The seed a pollinated flower let go, drifting off its patch (species, label, parents), if any. */
function seedOff(s: GameState, at: number) {
  const p = s.puffs.find((x) => x.seed && x.at === at)
  return p && { species: p.seed, label: p.label, parents: p.parents }
}
/** Seeds let go by pollinated flowers, drifting now. */
const flowerSeeds = (s: GameState) => s.puffs.filter((p) => p.seed && p.at !== undefined)

/** A hive whose paths reach two patches (one rank of Longer paths), as most rules need for a cross. */
function twoPatchHive(at: number, facing: Facing): Hive {
  const h = newHive(at, facing)
  h.skills = { ...h.skills, 'longer-paths': 1, seeding: 1 }
  h.bees[0].path = shapedPath(at, { shape: 'line', way: facing }, 2)
  return h
}

/** A version 25 game (patches to clear, a feeder) as old-save steps take it: the hive on 23, patches 23 to 25 cleared. */
function oldGarden(): OldState {
  const s = oldGame()
  for (const i of [23, 24, 25]) s.unlocked[i] = true
  s.hives = [twoPatchHive(23, 'right') as unknown as OldState['hives'][number]]
  return s
}

/** A new version 25 game: the centre and its first patch cleared, an empty feeder. */
function oldGame(): OldState {
  const s = newGame() as unknown as OldState
  s.version = 25
  s.unlocked = Array.from({ length: FIELD_SIDE * FIELD_SIDE }, (_, i) => i === CENTRE || i === CENTRE + 1)
  s.clears = 0
  s.feeder = { seeds: [], wait: 0, points: 0, skills: {} }
  s.storage = []
  return s
}

/** Fill the bag with daisy seeds. */
function fillBag(s: GameState) {
  while (!bagFull(s)) s.seeds.push({ id: s.nextId++, species: 'common-daisy', label: 'Common Daisy seed' })
}

/** The first hive, and its first bee. */
const hive = (s: GameState): Hive => s.hives[0]
const bee = (s: GameState) => s.hives[0].bees[0]
/** The newest pollen in a bee's basket (with a basket of one, all it carries), or null. */
const carry = (b: Bee) => b.bag?.at(-1)?.species ?? null

/** Fly the bee one leg (to its next stop). */
const leg = (s: GameState, rng: () => number = noLuck) => tick(s, BEE_LEG_SECONDS, Infinity, rng)

const around = (neighbors: Surroundings['neighbors'], tended = false): Surroundings => ({ neighbors, tended })

describe('species data', () => {
  it('every family has a wild species to start from and a name for one member', () => {
    for (const f of FAMILIES) {
      expect(speciesIn(f.id).some((s) => WILD_SPECIES.includes(s.id))).toBe(true)
      expect(f.one.length).toBeGreaterThan(0)
    }
  })

  it('every species that is not wild can be reached by a sport or a hybrid, within its family', () => {
    const reachable = new Set<SpeciesId>(WILD_SPECIES)
    for (const s of SPECIES) for (const sport of s.sports ?? []) {
      expect(familyOf(sport.to)).toBe(s.family)
      reachable.add(sport.to)
    }
    for (const h of HYBRIDS) {
      expect(familyOf(h.result)).toBe(familyOf(h.a))
      reachable.add(h.result)
    }
    for (const id of ['zomerschoon', 'bizarre-tulip', 'viceroy-tulip', 'semper-augustus'] as const) reachable.add(id) // by the flowing break (breakInto)
    for (const id of ['red-rose', 'white-rose', 'tudor-rose', 'black-baccara', 'blue-rose'] as const) reachable.add(id) // by fighting (fightRoses)
    expect([...reachable].sort()).toEqual(SPECIES.map((s) => s.id).sort())
  })

  it('every species has lore and a clue, and names are unique', () => {
    for (const s of SPECIES) {
      expect(s.lore.length).toBeGreaterThan(0)
      expect(s.clue.length).toBeGreaterThan(0)
      expect(species(s.id)).toBe(s)
    }
    expect(new Set(SPECIES.map((s) => s.name)).size).toBe(SPECIES.length)
  })

  it('names tiers as rarities, with legendaries at the top and mythic kept free', () => {
    expect(rarityOf('common-daisy').name).toBe('Common')
    expect(rarityOf('red-rose').name).toBe('Rare')
    expect(rarityOf('tudor-rose').name).toBe('Super Rare')
    expect(rarityOf('shasta-daisy').name).toBe('Epic')
    expect(rarityOf('blue-rose').name).toBe('Legendary')
    expect(rarityOf('semper-augustus').name).toBe('Legendary')
    expect(RARITIES.map((r) => r.id)).toContain('mythic')
  })
})

describe('the codex', () => {
  it('opens on the chapter being played: the first with a flower still to find', () => {
    const s = newGame()
    const all = (f: FamilyId) => speciesIn(f).map((x) => x.id)
    s.codex = []
    expect(currentChapter(s)).toBe('daisy')
    s.codex = ['common-daisy']
    expect(currentChapter(s)).toBe('daisy')
    s.codex = all('daisy') // done: on to the next
    expect(currentChapter(s)).toBe('tulip')
    s.codex = ['common-daisy', 'red-tulip'] // a tulip found early opens nothing
    expect(currentChapter(s)).toBe('daisy')
    s.codex = SPECIES.map((x) => x.id)
    expect(currentChapter(s)).toBe('orchid')
  })
})

describe('the flowing break', () => {
  const at = (r: number, c: number) => r * FIELD_SIDE + c

  it('passes from a broken tulip to each grown tulip touching it, a step every BREAK_SECONDS, and anything else stops it', () => {
    const s = field({
      [at(5, 0)]: ['rembrandt-tulip', true], [at(5, 1)]: ['red-tulip', true], [at(5, 2)]: ['red-tulip', true],
      [at(5, 3)]: ['common-daisy', true], [at(5, 4)]: ['red-tulip', true], // the daisy is a wall
      [at(6, 1)]: 'red-tulip', // a sprout: it doesn't catch it while it grows
    })
    tick(s, BREAK_SECONDS - 1, Infinity, noLuck)
    expect(s.plots[at(5, 1)]!.species).toBe('red-tulip')
    expect(s.plots[at(5, 1)]!.breaking).toBeCloseTo(1)
    expect(s.plots[at(5, 2)]!.breaking).toBeUndefined() // nothing broken touches it yet
    tick(s, 1, Infinity, noLuck)
    expect(s.plots[at(5, 1)]!.species).toBe('rembrandt-tulip')
    expect(s.plots[at(5, 2)]!.breaking).toBeCloseTo(BREAK_SECONDS)
    tick(s, 10 * BREAK_SECONDS, Infinity, noLuck) // one long step: exact all the same
    expect(s.plots[at(5, 2)]!.species).toBe('rembrandt-tulip')
    expect(s.plots[at(5, 4)]!.species).toBe('red-tulip') // behind the daisy
    expect(s.plots[at(6, 1)]!.breaking).toBeUndefined()
    expect(isMature(s.plots[at(5, 2)])).toBe(true)
  })

  it('the fires reaching a tulip are those of the broken tulips beside it, left to right; none once they are gone', () => {
    const s = field({ 24: ['red-tulip', true], 23: ['rembrandt-tulip', true], 25: ['bizarre-tulip', true], 17: ['common-daisy', true] })
    expect(firesReaching(s, 24)).toEqual(['rembrandt-tulip', 'bizarre-tulip'])
    expect(firesReaching(s, 17)).toEqual([]) // only tulips break
    expect(firesReaching(s, 23)).toEqual([]) // broken already
    s.plots[23] = null
    expect(firesReaching(s, 24)).toEqual(['bizarre-tulip'])
    s.plots[25] = null
    expect(firesReaching(s, 24)).toEqual([])
  })

  it('a break that has come BIZARRE_ROAD steps turns gold, and stays gold', () => {
    const s = field({ [at(6, 0)]: ['rembrandt-tulip', true], ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((c) => [at(6, c), ['red-tulip', true]])) })
    tick(s, 6 * BREAK_SECONDS, Infinity, noLuck)
    expect([1, 2, 3, 4, 5, 6].map((c) => s.plots[at(6, c)]!.species)).toEqual([
      ...Array(BIZARRE_ROAD - 1).fill('rembrandt-tulip'), ...Array(7 - BIZARRE_ROAD).fill('bizarre-tulip'),
    ])
    expect(s.plots[at(6, 6)]!.flame).toEqual({ from: s.plots[at(6, 0)]!.id, road: 6 })
  })

  it('a broken tulip moved starts its road over, but its fire stays the same one; gold stays gold', () => {
    const s = field({ [at(6, 0)]: ['rembrandt-tulip', true], ...Object.fromEntries([1, 2, 3, 4].map((c) => [at(6, c), ['red-tulip', true]])) })
    const start = s.plots[at(6, 0)]!.id
    tick(s, 4 * BREAK_SECONDS, Infinity, noLuck)
    expect(s.plots[at(6, 4)]!.flame).toEqual({ from: start, road: 4 })
    // Carried beside a red tulip elsewhere, it is only one step from where it stands now.
    expect(moveFlower(s, at(6, 4), at(1, 4)).ok).toBe(true)
    expect(s.plots[at(1, 4)]!.flame).toEqual({ from: start, road: 0 })
    s.plots[at(1, 5)] = { id: s.nextId++, species: 'red-tulip', growth: growthNeeded('red-tulip') }
    tick(s, BREAK_SECONDS, Infinity, noLuck)
    expect(s.plots[at(1, 5)]).toMatchObject({ species: 'rembrandt-tulip', flame: { from: start, road: 1 } })
    // Swapping moves both.
    expect(moveFlower(s, at(6, 3), at(6, 2)).ok).toBe(true)
    expect([2, 3].map((c) => s.plots[at(6, c)]!.flame!.road)).toEqual([0, 0])
    // A Bizarre moved still passes gold on.
    s.plots[at(3, 0)] = { id: s.nextId++, species: 'bizarre-tulip', growth: growthNeeded('bizarre-tulip'), flame: { from: start, road: 5 } }
    expect(moveFlower(s, at(3, 0), at(3, 5)).ok).toBe(true)
    s.plots[at(3, 6)] = { id: s.nextId++, species: 'red-tulip', growth: growthNeeded('red-tulip') }
    tick(s, BREAK_SECONDS, Infinity, noLuck)
    expect(s.plots[at(3, 6)]!.species).toBe('bizarre-tulip')
  })

  it('two flames make a Zomerschoon, a gold and a red one a Viceroy', () => {
    const two = field({ 23: ['rembrandt-tulip', true], 17: ['rembrandt-tulip', true], 24: ['red-tulip', true] })
    tick(two, BREAK_SECONDS, Infinity, noLuck)
    expect(two.plots[24]!.species).toBe('zomerschoon')
    // Opposite sides, but two different breaks: only two flames.
    const apart = field({ 23: ['rembrandt-tulip', true], 25: ['rembrandt-tulip', true], 24: ['red-tulip', true] })
    tick(apart, BREAK_SECONDS, Infinity, noLuck)
    expect(apart.plots[24]!.species).toBe('zomerschoon')
    const mixed = field({ 23: ['bizarre-tulip', true], 17: ['rembrandt-tulip', true], 24: ['red-tulip', true] })
    mixed.codex = mixed.codex.filter((x) => x !== 'viceroy-tulip')
    // A first Viceroy is a discovery; it is Epic.
    expect(tick(mixed, BREAK_SECONDS, Infinity, noLuck)).toEqual([{ species: 'viceroy-tulip' }])
    expect(rarityOf('viceroy-tulip').name).toBe('Epic')
  })

  it('a Viceroy breaks twice, into Semper Augustus, when a fire from another start reaches it', () => {
    // A gold and a red flame make the Viceroy at 24; the fires that made it never break it again.
    const s = field({ 23: ['bizarre-tulip', true], 17: ['rembrandt-tulip', true], 24: ['red-tulip', true], 25: ['red-tulip', true], 26: ['red-tulip', true] })
    s.codex = s.codex.filter((x) => x !== 'semper-augustus')
    tick(s, 5 * BREAK_SECONDS, Infinity, noLuck)
    expect(s.plots[24]!.species).toBe('viceroy-tulip')
    expect(s.plots[25]!.species).toBe('rembrandt-tulip') // the Viceroy passes its fire on
    expect(s.plots[24]!.breaking).toBeUndefined()
    // A second fire, lit somewhere else, reaching it: it breaks again.
    s.plots[32] = { id: s.nextId++, species: 'rembrandt-tulip', growth: growthNeeded('rembrandt-tulip') }
    s.plots[31] = { id: s.nextId++, species: 'red-tulip', growth: growthNeeded('red-tulip') }
    expect(tick(s, 2 * BREAK_SECONDS, Infinity, noLuck)).toEqual([{ species: 'semper-augustus' }])
    expect(s.plots[24]!.species).toBe('semper-augustus')
    expect(rarityOf('semper-augustus').name).toBe('Legendary')
  })

  it('the first break: a tulip that blooms hemmed in by tulips on all four sides', () => {
    const tulip = { species: 'red-tulip' as const, grown: false }
    expect(bloomAs('red-tulip', around([tulip, tulip, tulip, tulip]))).toBe('rembrandt-tulip')
    expect(bloomAs('red-tulip', around([tulip, tulip, tulip]))).toBe('red-tulip')
    expect(bloomAs('red-tulip', around([{ species: 'dog-rose', grown: true }]))).toBe('red-tulip') // roses no longer break them
  })

  it('a broken tulip never sets seed', () => {
    const s = pathField({ 23: ['red-tulip', true], 24: ['rembrandt-tulip', true] })
    leg(s)
    leg(s) // red pollen to the Rembrandt
    expect(flowerSeeds(s)).toHaveLength(0)
  })
})

describe('hybrids', () => {
  const rich = { rich: true }
  const plain = { rich: false }

  it('a cross with rich pollen always gives the hybrid, in either order', () => {
    for (const roll of [0, 0.5, 0.999]) {
      expect(breed('ladys-slipper', 'vanilla-orchid', rich, () => roll)).toBe('darwins-orchid')
      expect(breed('vanilla-orchid', 'ladys-slipper', rich, () => roll)).toBe('darwins-orchid')
    }
    expect(findHybrid('rembrandt-tulip', 'red-tulip')).toBeUndefined()
  })

  it('roses have no hybrids: new ones come out of fights', () => {
    for (const a of speciesIn('rose')) for (const b of speciesIn('rose')) expect(findHybrid(a.id, b.id)).toBeUndefined()
    expect(HYBRIDS.filter((h) => breed(h.a, h.b, plain) !== h.result).map((h) => h.result)).toEqual(['darwins-orchid'])
  })

  it('otherwise the newer flower is recessive: the seed takes after the older parent, every time', () => {
    expect(breed('common-daisy', 'oxeye-daisy', plain)).toBe('common-daisy')
    expect(breed('oxeye-daisy', 'common-daisy', plain)).toBe('common-daisy')
    expect(breed('oxeye-daisy', 'oxeye-daisy', plain)).toBe('oxeye-daisy') // two of a kind breed true
    expect(breed('moth-orchid', 'bee-orchid', plain)).toBe('moth-orchid') // the same rarity: the pollinated flower's
    expect(breed('bee-orchid', 'moth-orchid', plain)).toBe('bee-orchid')
    expect(breed('common-daisy', 'dog-rose', rich, luck)).toBe('common-daisy') // no hybrid across families
  })
})

describe('sports', () => {
  const daisy = { species: 'common-daisy' as const, grown: false }

  it('daisies are a chain: each from a seed bred from two of the one before, by which sides are filled', () => {
      const two = (x: SpeciesId) => ({ parents: [x, x] as [SpeciesId, SpeciesId] })
      const n = (species: SpeciesId) => ({ species, grown: true })
      const ring = [daisy, daisy, daisy, daisy]
      // Oxeye: all four sides Common Daisies.
      expect(bloomAs('common-daisy', { ...around(ring), ...two('common-daisy') })).toBe('oxeye-daisy')
      expect(bloomAs('common-daisy', around(ring))).toBe('common-daisy') // a pure seed never does
      expect(bloomAs('common-daisy', { ...around([daisy, daisy, daisy]), ...two('common-daisy') })).toBe('common-daisy') // three sides are not enough
      expect(bloomAs('common-daisy', { ...around([daisy, daisy, daisy, n('oxeye-daisy')]), ...two('common-daisy') })).toBe('common-daisy') // Common Daisies only
      expect(bloomAs('common-daisy', around([], true))).toBe('common-daisy') // tending makes nothing of a daisy now
      expect(bloomAs('oxeye-daisy', { ...around([]), ...two('oxeye-daisy') })).toBe('oxeye-daisy') // the Golden needs a corner: see the field tests
      // Gerbera: between two Golden Marguerites on opposite sides, the other two open.
      const g = n('golden-marguerite')
      const sides = (up: typeof g | null, right: typeof g | null, down: typeof g | null, left: typeof g | null) => {
        const all = [up, right, down, left]
        return { ...around(all.filter((x) => x !== null)), sides: all as NonNullable<Surroundings['sides']>, ...two('golden-marguerite') }
      }
      expect(bloomAs('golden-marguerite', sides(null, g, null, g))).toBe('gerbera')
      expect(bloomAs('golden-marguerite', sides(g, null, g, null))).toBe('gerbera')
      expect(bloomAs('golden-marguerite', sides(g, g, null, null))).toBe('golden-marguerite') // a corner, not a line
      expect(bloomAs('golden-marguerite', sides(g, g, g, null))).toBe('golden-marguerite') // its other sides must be open
      expect(bloomAs('golden-marguerite', sides(n('common-daisy'), g, null, g))).toBe('golden-marguerite')
      // Painted: a palette, one of each daisy before it on its sides.
      const clan = [n('common-daisy'), n('oxeye-daisy'), n('golden-marguerite'), n('gerbera')]
      expect(bloomAs('gerbera', { ...around(clan), ...two('gerbera') })).toBe('painted-daisy')
      expect(bloomAs('gerbera', { ...around([...clan].reverse()), ...two('gerbera') })).toBe('painted-daisy') // in any order
      expect(bloomAs('gerbera', { ...around([n('common-daisy'), n('common-daisy'), n('golden-marguerite'), n('gerbera')]), ...two('gerbera') })).toBe('gerbera')
      expect(bloomAs('gerbera', { ...around(clan.slice(0, 3)), ...two('gerbera') })).toBe('gerbera')
      expect(bloomAs('gerbera', around(clan))).toBe('gerbera')
  })

  it('a seed remembers its parents from the flower it drifts off to the patch it is planted in', () => {
    const s = pathField({ 23: ['oxeye-daisy', true], 24: ['oxeye-daisy', true] })
    leg(s, luck)
    leg(s, luck)
    expect(seedOff(s, 24)).toMatchObject({ species: 'oxeye-daisy', parents: ['oxeye-daisy', 'oxeye-daisy'] })
    const bred = s.totalBred
    expect(catchPuff(s, flowerSeeds(s)[0].id).ok).toBe(true)
    expect(s.totalBred).toBe(bred + 1)
    const seed = s.seeds.at(-1)!
    expect(seed.parents).toEqual(['oxeye-daisy', 'oxeye-daisy'])
    expect(plant(s, seed.id, 48).ok).toBe(true)
    expect(s.plots[48]!.parents).toEqual(['oxeye-daisy', 'oxeye-daisy'])
    tick(s, growthNeeded('oxeye-daisy'), 0, luck) // it blooms alone in the corner
    expect(s.plots[48]!.species).toBe('golden-marguerite')
  })

  it('a species never seen blooms as itself first, so a flower is met before its varieties', () => {
    // A tended Moth Orchid, before it is in the codex.
    const s = field({ 17: 'moth-orchid', 18: ['common-daisy', true] })
    s.codex = ['common-daisy']
    s.plots[17]!.tended = true
    tick(s, growthNeeded('moth-orchid'), 0, luck)
    expect(s.plots[17]!.species).toBe('moth-orchid')
    // Once known, the next one sports as usual.
    const t = field({ 17: 'moth-orchid', 18: ['common-daisy', true] })
    t.codex = ['common-daisy', 'moth-orchid']
    t.plots[17]!.tended = true
    tick(t, growthNeeded('moth-orchid'), 0, luck)
    expect(t.plots[17]!.species).toBe('vanilla-orchid')
  })

  it('happen in the field when a flower blooms, judged by what stands around it then', () => {
    // A lone Oxeye bred from two Oxeyes turns golden (a pure one alone does not); a bred daisy ringed by
    // four Common Daisies becomes an Oxeye (they bloom first: they were planted before it).
    const s = field({ 0: 'oxeye-daisy', 40: 'oxeye-daisy', 17: ['common-daisy', true], 23: ['common-daisy', true], 25: ['common-daisy', true], 31: ['common-daisy', true], 24: 'common-daisy' })
    s.plots[0]!.parents = ['oxeye-daisy', 'oxeye-daisy']
    s.plots[24]!.parents = ['common-daisy', 'common-daisy']
    tick(s, growthNeeded('oxeye-daisy'), Infinity, luck) // long enough for both
    expect(s.plots[0]!.species).toBe('golden-marguerite') // alone in a corner
    expect(s.plots[40]!.species).toBe('oxeye-daisy') // alone, but not in a corner
    // Any other flower in that corner, even a sprout two patches off, and it stays an Oxeye.
    for (const [at, gold] of [[8, false], [2, false], [16, false], [3, true], [21, true]] as const) {
      const t = field({ 0: 'oxeye-daisy', [at]: 'shasta-daisy' })
      t.plots[0]!.parents = ['oxeye-daisy', 'oxeye-daisy']
      tick(t, growthNeeded('oxeye-daisy'), Infinity, luck)
      expect(t.plots[0]!.species, `${at}`).toBe(gold ? 'golden-marguerite' : 'oxeye-daisy')
    }
    expect(s.plots[24]!.species).toBe('oxeye-daisy')
    expect(s.plots[17]!.species).toBe('common-daisy') // the ring stays as it was
    expect(s.codex).toEqual(expect.arrayContaining(['golden-marguerite', 'oxeye-daisy', 'common-daisy']))
    // A Gerbera between two Golden Marguerites in a line.
    const g = field({ 23: ['golden-marguerite', true], 25: ['golden-marguerite', true], 24: 'golden-marguerite' })
    g.plots[24]!.parents = ['golden-marguerite', 'golden-marguerite']
    tick(g, 1000, Infinity, luck)
    expect(g.plots[24]!.species).toBe('gerbera')
  })

  describe('the big daisy shapes', () => {
    const at = (r: number, c: number) => r * FIELD_SIDE + c
    type Cells = Record<number, SpeciesId>
    /** Grown flowers in `cells`, and a seed bred from two of `seed` at `where`; what it blooms as. */
    const grow = (cells: Cells, where: number, seed: SpeciesId, bred = true) => {
      const s = field(Object.fromEntries(Object.entries(cells).map(([k, v]) => [k, [v, true]])) as Record<number, [SpeciesId, boolean]>)
      s.plots[where] = { id: 999, species: seed, growth: 0, ...(bred ? { parents: [seed, seed] as [SpeciesId, SpeciesId] } : {}) }
      tick(s, growthNeeded(seed), Infinity, luck)
      return s.plots[where]!.species
    }
    const D: SpeciesId = 'common-daisy'

    it('Blue Daisy: in the top row, on top of a column of daisies down to the bottom edge', () => {
      const column: Cells = { [at(1, 3)]: D, [at(2, 3)]: 'oxeye-daisy', [at(3, 3)]: D, [at(4, 3)]: 'gerbera', [at(5, 3)]: D, [at(6, 3)]: D }
      expect(grow(column, at(0, 3), 'painted-daisy')).toBe('blue-daisy')
      const gap = { ...column }
      delete gap[at(4, 3)]
      expect(grow(gap, at(0, 3), 'painted-daisy')).toBe('painted-daisy')
      expect(grow({ ...column, [at(4, 3)]: 'red-tulip' }, at(0, 3), 'painted-daisy')).toBe('painted-daisy') // daisies only
      expect(grow(column, at(0, 3), 'painted-daisy', false)).toBe('painted-daisy') // a bred seed only
    })

    it('Seaside Daisy: on the shore of a field edge that is all Blue Daisies', () => {
      const sea: Cells = Object.fromEntries(Array.from({ length: FIELD_SIDE }, (_, c) => [at(0, c), 'blue-daisy']))
      expect(grow(sea, at(1, 2), 'blue-daisy')).toBe('seaside-daisy')
      expect(grow(sea, at(2, 2), 'blue-daisy')).toBe('blue-daisy') // not on the shore
      expect(grow({ ...sea, [at(0, 6)]: D }, at(1, 2), 'blue-daisy')).toBe('blue-daisy') // the whole edge
      const west: Cells = Object.fromEntries(Array.from({ length: FIELD_SIDE }, (_, r) => [at(r, 6), 'blue-daisy']))
      expect(grow(west, at(4, 5), 'blue-daisy')).toBe('seaside-daisy') // any edge
    })

    it('Shasta Daisy: the peak of a mountain of Seaside Daisies, in the blue sky of two Blue Daisies', () => {
      const S = 'seaside-daisy'
      const mountain: Cells = {
        [at(2, 2)]: 'blue-daisy', [at(2, 4)]: 'blue-daisy',
        [at(3, 2)]: S, [at(3, 3)]: S, [at(3, 4)]: S,
        [at(4, 1)]: S, [at(4, 2)]: S, [at(4, 3)]: S, [at(4, 4)]: S, [at(4, 5)]: S,
      }
      expect(grow(mountain, at(2, 3), 'seaside-daisy')).toBe('shasta-daisy')
      expect(grow({ ...mountain, [at(3, 3)]: D }, at(2, 3), 'seaside-daisy')).toBe('seaside-daisy') // all of it Seaside
      expect(grow({ ...mountain, [at(4, 1)]: 'blue-daisy' }, at(2, 3), 'seaside-daisy')).toBe('seaside-daisy')
      expect(grow({ ...mountain, [at(2, 4)]: D }, at(2, 3), 'seaside-daisy')).toBe('seaside-daisy') // sky on both sides
      const bare = { ...mountain }
      delete bare[at(2, 2)]
      expect(grow(bare, at(2, 3), 'seaside-daisy')).toBe('seaside-daisy')
      const short = { ...mountain }
      delete short[at(4, 5)]
      expect(grow(short, at(2, 3), 'seaside-daisy')).toBe('seaside-daisy')
    })

    it('Crown Daisy: any Common Daisy ringed on all 8 patches by one of each daisy before it', () => {
      const court: Cells = {
        [at(2, 2)]: D, [at(2, 3)]: 'oxeye-daisy', [at(2, 4)]: 'golden-marguerite',
        [at(3, 2)]: 'gerbera', [at(3, 4)]: 'painted-daisy',
        [at(4, 2)]: 'blue-daisy', [at(4, 3)]: 'seaside-daisy', [at(4, 4)]: 'shasta-daisy',
      }
      expect(grow(court, at(3, 3), D, false)).toBe('crown-daisy') // even a meadow seed
      expect(grow({ ...court, [at(4, 4)]: D }, at(3, 3), D, false)).toBe(D) // one of each
      expect(rarityOf('crown-daisy').name).toBe('Legendary')
    })
  })

})


describe('game', () => {
  it('a new garden is its one hive in the centre, every patch open, an empty bag and no honey', () => {
    const s = newGame()
    expect(s.honey).toBe(0) // the bees make all of it
    expect(s.hives).toEqual([expect.objectContaining({ at: CENTRE, facing: 'right', made: 0 })])
    expect(CENTRE).toBe(24) // the middle of the 7x7 field: three patches to the edge on every side
    expect(hivePaths(s, s.hives[0])).toEqual([]) // no bee, no path
    expect(pathMax(s.hives[0])).toBe(1) // one patch out at first; Longer paths reach further
    expect(s.seeds).toEqual([])
    expect(s.hives[0].bees).toEqual([]) // no bee until Worker bee
    s.seeds.push({ id: 9, species: 'common-daisy', label: 'x' }, { id: 10, species: 'common-daisy', label: 'x' })
    expect(plant(s, 9, 0).ok).toBe(true) // any patch: nothing to clear
    expect(plant(s, 10, CENTRE).ok).toBe(false) // the hive stands there
  })

  it('old saves keep one hive, the one with most skills, moved to the centre; the rest are paid back', () => {
    const s = oldGarden() // a hive on 23
    s.hives[0].skills = {}
    s.unlocked.fill(true)
    s.plots[24] = { id: 60, species: 'dog-rose', growth: 0 }
    const second = newHive(36, 'up') as unknown as OldState['hives'][number]
    second.skills = { comb: 2, 'long-reach': 1 }
    s.hives.push(second, makeHive(12, 'down') as unknown as OldState['hives'][number])
    s.honey = 10
    const refund = toFixedHive(s)
    // The plain hive on 23 (the second bought: 2,500) and the one on 12 (25,000) go; the hive on 36 stays.
    expect(refund).toBe(2_500 + 25_000)
    expect(s.honey).toBe(10 + refund)
    expect(s.hives).toEqual([expect.objectContaining({ at: CENTRE, facing: 'up' })])
    expect(s.hives[0].skills).toEqual({ comb: 2, 'bent-paths': 1 }) // Long reach became Bent paths
    expect(s.plots[36]).toMatchObject({ species: 'dog-rose' }) // swapped onto the patch it left
    // A garden with no hive yet gets one; what stood on the centre goes to a free cleared patch.
    const t = oldGame()
    t.hives = []
    t.plots[24] = { id: 61, species: 'common-daisy', growth: 0 }
    expect(toFixedHive(t)).toBe(0)
    expect(t.hives).toEqual([expect.objectContaining({ at: CENTRE })])
    expect(t.plots[25]).toMatchObject({ species: 'common-daisy' })
    // With no free patch it goes into storage.
    const u = oldGame()
    u.hives = []
    u.plots[24] = { id: 62, species: 'common-daisy', growth: 0 }
    u.plots[25] = { id: 63, species: 'common-daisy', growth: 0 }
    toFixedHive(u)
    expect(u.storage.map((f) => f.id)).toEqual([62])
  })

  it('saves from the 5x5 field keep everything in place, with a new ring of patches around it', () => {
    const s = oldGame()
    s.plots = Array.from({ length: 25 }, () => null)
    s.unlocked = Array.from({ length: 25 }, (_, i) => i === 12 || i === 13 || i === 0)
    s.plots[13] = { id: 70, species: 'dog-rose', growth: 3 }
    s.plots[0] = { id: 71, species: 'red-tulip', growth: 1 }
    s.hives = [newHive(12, 'right') as unknown as OldState['hives'][number]]
    toWiderField(s)
    expect(s.plots).toHaveLength(49)
    expect(widerIndex(12)).toBe(CENTRE) // the old centre is the new centre
    expect(s.hives[0].at).toBe(CENTRE)
    expect(s.plots[25]).toMatchObject({ id: 70, growth: 3 }) // beside the hive, as before
    expect(s.plots[8]).toMatchObject({ id: 71 }) // the old corner, one ring in
    expect(s.unlocked.flatMap((u, i) => (u ? [i] : []))).toEqual([8, 24, 25])
    expect(hivePaths(s as unknown as GameState, s.hives[0] as unknown as Hive)).toEqual([[25]])
    toWiderField(s) // only once
    expect(s.plots).toHaveLength(49)
  })

  it('the meadow\'s seeds come at one steady rate, whatever you hold or grow', () => {
    for (const flowers of [0, 5]) {
      const s = newGame()
      hive(s).skills['wild-seeds'] = 1
      s.nextPuff = Infinity
      for (let i = 0; i < flowers; i++) s.plots[i] = { id: s.nextId++, species: 'common-daisy', growth: 0 }
      let came = 0
      const seen = new Set<number>()
      for (let t = 0; t < 10 * SEED_SECONDS; t++) {
        tick(s, 1, Infinity, noLuck)
        for (const p of s.puffs) if (p.seed && !p.parents && !seen.has(p.id)) { seen.add(p.id); came++ }
      }
      expect(came, `${flowers} flowers`).toBe(10)
    }
    // A long wait left over from when seeds were rare is cut to the new one.
    const s = newGame()
    hive(s).skills['wild-seeds'] = 1
    s.nextSeed = 600
    tick(s, 1, Infinity, noLuck)
    expect(s.nextSeed).toBeCloseTo(SEED_SECONDS - 1)
  })

  it('Seed wind: each cell brings meadow seeds more often, the same in one long step as in many short ones', () => {
    expect(SEED_WIND).toEqual([...new Set(SEED_WIND)].sort((a, b) => b - a))
    SEED_WIND.forEach((every, rank) => {
      const run = (steps: number) => {
        const s = newGame()
        Object.assign(hive(s).skills, { 'wild-seeds': 1, 'seed-wind': rank })
        s.nextPuff = Infinity
        s.nextSeed = 0
        const seen = new Set<number>()
        for (let n = 0; n < steps; n++) {
          tick(s, 120.5 / steps, Infinity, noLuck)
          for (const p of s.puffs) if (p.seed) seen.add(p.id)
        }
        return { came: seen.size, ages: s.puffs.filter((p) => p.seed).map((p) => Math.round(p.age * 10) / 10).sort((a, b) => a - b) }
      }
      expect(run(1205).came).toBe(Math.floor(120.5 / every) + 1)
      expect(run(1).ages).toEqual(run(1205).ages)
    })
  })

  it('Mixed seeds: found flowers drift in, all but the furthest of each family, and no broken tulips', () => {
    const s = newGame()
    expect(mixedSeeds(s)).toEqual([])
    s.codex = ['common-daisy', 'oxeye-daisy']
    expect(mixedSeeds(s)).toEqual([]) // the Oxeye is the furthest
    s.codex = ['common-daisy', 'oxeye-daisy', 'golden-marguerite', 'gerbera']
    expect(mixedSeeds(s)).toEqual(['oxeye-daisy', 'golden-marguerite'])
    s.codex = [...speciesIn('daisy'), ...speciesIn('tulip')].map((x) => x.id)
    s.codex.push('dog-rose', 'red-rose', 'white-rose')
    expect(mixedSeeds(s)).toEqual([...speciesIn('daisy').slice(1, -1).map((x) => x.id), 'red-rose'])
    s.codex = ['common-daisy', 'oxeye-daisy', 'golden-marguerite', 'gerbera']
    const share = (rank: number) => {
      Object.assign(hive(s).skills, { 'wild-seeds': 1, 'seed-mix': rank })
      s.nextPuff = Infinity
      let roll = 7
      const rng = () => (roll = (roll * 16807) % 2147483647) / 2147483647
      const kinds: SpeciesId[] = []
      for (let k = 0; k < 600; k++) {
        s.puffs = []
        s.nextSeed = 0
        tick(s, 0.1, Infinity, rng)
        kinds.push(s.puffs.find((p) => p.seed)!.seed!)
      }
      expect(new Set(kinds).has('gerbera')).toBe(false)
      return kinds.filter((x) => x !== 'common-daisy').length / kinds.length
    }
    SEED_MIX.forEach((want, rank) => expect(Math.abs(share(rank) - want)).toBeLessThan(0.07))
    // One of them grows into just that flower: only bred seeds sport.
    s.plots[0] = { id: 903, species: 'oxeye-daisy', growth: 0 }
    tick(s, growthNeeded('oxeye-daisy') + 1, Infinity, noLuck)
    expect(s.plots[0]!.species).toBe('oxeye-daisy')
  })

  it('a seed that can give a flower still to find is useful, the rest are not', () => {
    const s = newGame()
    const seed = (id: SpeciesId, parents?: [SpeciesId, SpeciesId]) =>
      seedUseful(s, { id: 1, from: [0, 0], to: [1, 1], age: 0, honey: 0, seed: id, ...(parents ? { parents } : {}) })
    expect(seed('common-daisy')).toBe(true) // not found yet
    s.codex = ['common-daisy']
    expect(seed('common-daisy')).toBe(false) // the meadow's can't become an Oxeye
    expect(seed('common-daisy', ['common-daisy', 'common-daisy'])).toBe(true)
    s.codex = ['common-daisy', 'oxeye-daisy']
    expect(seed('common-daisy', ['common-daisy', 'common-daisy'])).toBe(false)
    expect(seed('common-daisy', ['common-daisy', 'oxeye-daisy'])).toBe(false)
    expect(seed('oxeye-daisy', ['oxeye-daisy', 'oxeye-daisy'])).toBe(true)
    expect(seed('red-tulip')).toBe(true) // a new family
    expect(seedUseful(s, { id: 1, from: [0, 0], to: [1, 1], age: 0, honey: 1 })).toBe(false) // pollen
  })

  it('seeds drift in from the meadow: caught, an unknown seed grows into a Common Daisy and gets its name', () => {
    const s = newGame()
    s.nextPuff = Infinity
    // No seeds drift in until the hive has Meadow seeds; then the first comes soon.
    tick(s, 120, Infinity, noLuck)
    expect(s.puffs.some((p) => p.seed)).toBe(false)
    s.honey = SWEET_SCENT_PRICE + MEADOW_SEEDS_PRICE
    expect(learnHiveCell(s, hive(s).at, 'sweet-scent-1').ok).toBe(true) // wild pollen is its own branch
    expect(learnHiveCell(s, hive(s).at, 'wild-seeds-1').ok).toBe(true)
    expect(s.honey).toBe(0)
    expect(s.nextSeed).toBe(FIRST_SEED_SECONDS)
    tick(s, FIRST_SEED_SECONDS + 1, Infinity, noLuck)
    const drifting = s.puffs.filter((p) => p.seed)
    expect(drifting).toHaveLength(1)
    expect(drifting[0].seed).toBe('common-daisy') // only daisies at first
    drifting[0].age = PUFF_SECONDS / 2 // over the field
    expect(catchPuff(s, drifting[0].id).ok).toBe(true)
    expect(s.seeds).toEqual([expect.objectContaining({ species: 'common-daisy', label: 'Unknown seed' })])
    // The second comes SEED_SECONDS after the first came.
    tick(s, SEED_SECONDS - 1.5, Infinity, noLuck)
    expect(s.puffs.some((p) => p.seed)).toBe(false)
    tick(s, 1, Infinity, noLuck)
    const second = s.puffs.find((p) => p.seed)!
    tick(s, PUFF_SECONDS / 2, Infinity, noLuck)
    expect(s.puffs.filter((p) => p.seed)).toHaveLength(1) // no other while it drifts
    second.age = PUFF_SECONDS / 2
    // You hold one seed: plant it before catching the next.
    expect(catchPuff(s, second.id).ok).toBe(false)
    expect(plant(s, s.seeds[0].id, 23).ok).toBe(true)
    expect(catchPuff(s, second.id).ok).toBe(true)
    s.nextSeed = 1e9
    tick(s, 300, Infinity, noLuck)
    expect(s.codex).toEqual(['common-daisy'])
    expect(s.seeds[0].label).toBe('Common Daisy seed') // the one in hand, named now
    expect(plant(s, s.seeds[0].id, 25).ok).toBe(true)
    s.nextSeed = 0.5
    tick(s, 1, Infinity, noLuck)
    expect(s.nextSeed).toBeCloseTo(SEED_SECONDS - 0.5)
    const third = s.puffs.find((p) => p.seed)!
    // With no empty patch to plant it on, a seed can't be caught: it drifts past.
    for (let i = 0; i < s.plots.length; i++) if (!s.plots[i] && !isTaken(s, i)) s.plots[i] = { id: s.nextId++, species: 'common-daisy', growth: 0 }
    third.age = PUFF_SECONDS / 2
    expect(catchPuff(s, third.id).ok).toBe(false)
    // The meadow keeps sending them all the same.
    s.puffs = []
    s.nextSeed = 0
    tick(s, 1, Infinity, noLuck)
    expect(s.puffs.some((p) => p.seed)).toBe(true)
  })

  it('grows, discovers, makes honey, and flowers are pulled up rather than sold', () => {
    const s = garden()
    s.honey = 1000
    s.seeds.push({ id: 1, species: 'common-daisy', label: 'Common Daisy seed' })
    expect(plant(s, s.seeds[0].id, 23).ok).toBe(false) // the hive stands there
    expect(plant(s, s.seeds[0].id, 22).ok).toBe(true)
    s.seeds.push({ id: 90, species: 'red-tulip', label: 'Seed from a Jay' })
    expect(plant(s, s.seeds[0].id, 24).ok).toBe(true)
    s.seeds.push({ id: 91, species: 'dog-rose', label: 'Seed from a Blackbird' })
    expect(plant(s, s.seeds[0].id, 25).ok).toBe(true)
    const honeyBefore = s.honey
    const found = tick(s, growthNeeded('dog-rose') + 10, Infinity, noLuck)
    // In bloom order. The daisy stands alone, but grew from a pure seed, so it stays a Common Daisy.
    expect(found.map((d) => d.species)).toEqual(['common-daisy', 'red-tulip', 'dog-rose'])
    // Discoveries pay nothing: the honey is what the bee made visiting the daisy and tulip on its path.
    expect(s.honey).toBeGreaterThan(honeyBefore)

    tick(s, 10, Infinity, noLuck)
    expect(s.codex).toHaveLength(3) // no repeat discoveries

    expect(flowerSeeds(s)).toHaveLength(0) // daisy, tulip, rose: nothing the bee can cross

    expect(digUp(s, 25).ok).toBe(true) // flowers are pulled up, not sold
    expect(s.plots[25]).toBeNull()
  })

  it('the bee flies its path out, back the same way, and home; ending beside the hive, it flies straight in', () => {
    const s = garden()
    const h = hive(s)
    expect(h.at).toBe(23)
    expect(hivePaths(s, h)).toEqual([[24, 25]])
    expect(beeRoute(s, h, h.bees[0])).toEqual([24, 25, 24, 23])
    expect(pathCloses(s, h, h.bees[0].path)).toBe(false)
    // Right, up, left: beside the hive again (above it), so straight home, round a loop.
    h.skills['longer-paths'] = 2
    h.bees[0].path = [24, 17, 16]
    expect(beeRoute(s, h, h.bees[0])).toEqual([24, 17, 16, 23])
    expect(pathName(s, h, h.bees[0].path)).toBe('3 patches, loop')
    // A path longer than the hive's paths take is flown only as far as they reach.
    h.skills['longer-paths'] = 1
    expect(pathCells(s, h, h.bees[0].path)).toEqual([24, 17])
    expect(beeRoute(s, h, h.bees[0])).toEqual([24, 17, 24, 23])
  })

  it('carries the last flower\'s pollen: patch 2 is pollinated and lets a seed go, and both stay in bloom', () => {
    const s = pathField({ 23: ['red-rose', true], 24: ['white-rose', true] })
    const nectar = plotNectar(s)
    leg(s, luck)
    expect(carry(bee(s))).toBe('red-rose')
    leg(s, luck)
    // A cross of two roses makes no new one: the seed is the pollinated flower's kind.
    expect(seedOff(s, 24)).toEqual({ species: 'white-rose', label: 'White Rose × Red Rose', parents: ['white-rose', 'red-rose'] })
    expect(s.plots[24]!.resting).toBe(seedRestOf('white-rose'))
    expect(inBloom(s.plots[24])).toBe(true)
    expect(bee(s).dust?.species).toBe('white-rose') // it left the red there and took the white's
    expect(s.honey).toBe(0) // nectar only turns to honey at home
    leg(s, luck)
    // Back at the red, still filling: the white's pollen is left there all the same, and pollinates it.
    expect(seedOff(s, 23)).toMatchObject({ species: 'red-rose', label: 'Red Rose × White Rose' })
    expect(bee(s).dust).toBeUndefined() // nothing to take from a filling flower
    leg(s, luck)
    expect(s.honey).toBeCloseTo(nectar[24]) // home with what its basket of one holds: the white's
    // While both rest, no more seeds.
    s.puffs = []
    for (const i of [23, 24]) s.plots[i]!.resting = 1e9
    tick(s, 4 * BEE_LEG_SECONDS, Infinity, luck)
    expect(flowerSeeds(s)).toHaveLength(0)
    // A resting flower still gives pollen, which can make the other seed.
    delete s.plots[24]!.resting
    for (const i of [23, 24]) s.plots[i]!.idle = 1e9
    leg(s, luck)
    expect(bee(s).dust?.species).toBe('red-rose') // from the resting red
    leg(s, luck)
    expect(seedOff(s, 24)).toMatchObject({ label: 'White Rose × Red Rose' })
  })

  it('a flower in a bed gives rich pollen; pollinated, it stays in its bed', () => {
    // 24 and 25, with 30 and 31 below: a S bed of white roses.
    const bed: Record<number, [SpeciesId, boolean]> = { 24: ['white-rose', true], 25: ['white-rose', true], 30: ['white-rose', true], 31: ['white-rose', true] }
    const s = pathField(bed)
    leg(s, luck)
    leg(s, luck)
    expect(bee(s).bag).toEqual([expect.objectContaining({ species: 'white-rose', rich: true })])
    // Brought to a red rose, the seed says so.
    const r = pathField({ 23: ['red-rose', true] })
    bee(r).dust = { species: 'white-rose', from: 25, rich: true }
    leg(r, luck)
    expect(seedOff(r, 23)).toMatchObject({ species: 'red-rose', label: 'Red Rose × rich White Rose' })
    // A bed flower that gets pollen of its own family is pollinated like any other, and leaves its bed.
    const t = pathField({ 23: ['red-rose', true], ...bed })
    expect(honeyMultipliers(t)[25]).toBeGreaterThan(1)
    leg(t, luck)
    expect(bee(t).bag).toEqual([expect.objectContaining({ species: 'red-rose' })])
    expect(bee(t).bag![0].rich).toBeUndefined()
    leg(t, luck)
    expect(seedOff(t, 24)).toMatchObject({ species: 'white-rose', label: 'White Rose × Red Rose' })
    expect(carry(bee(t))).toBe('white-rose')
    expect(honeyMultipliers(t)[25]).toBeGreaterThan(1) // the bed stays whole
  })


  it('a flower of another family takes over the pollen without being pollinated', () => {
    const s = pathField({ 23: ['red-rose', true], 24: ['red-tulip', true] })
    leg(s)
    leg(s)
    expect(seedOff(s, 24)).toBeUndefined()
    expect(carry(bee(s))).toBe('red-tulip')
    s.plots[23]!.idle = flowerFill(hive(s), 'red-rose') // full again
    leg(s)
    expect(seedOff(s, 23)).toBeUndefined() // tulip pollen does nothing for a rose
    expect(carry(bee(s))).toBe('red-rose')
  })

  it('empty patches and sprouts change nothing, and crosses need no honey', () => {
    const s = pathField({ 23: ['dog-rose', true], 24: 'dog-rose' })
    tick(s, 4 * BEE_LEG_SECONDS, Infinity, noLuck) // the sprout grows meanwhile but isn't grown in time
    expect(flowerSeeds(s)).toHaveLength(0)
    const t = pathField({ 23: ['red-tulip', true], 24: ['red-tulip', true] })
    leg(t)
    leg(t)
    expect(seedOff(t, 24)).toBeDefined()
  })

  it('without Seeding a bee carries pollen on but no flower lets a seed go; Seeding is first on the Blooms spoke', () => {
    const s = pathField({ 23: ['oxeye-daisy', true], 24: ['oxeye-daisy', true] })
    delete hive(s).skills.seeding
    tick(s, 8 * BEE_LEG_SECONDS, Infinity, luck)
    expect(flowerSeeds(s)).toHaveLength(0)
    expect(hiveSkill('seeding')).toMatchObject({ spoke: 'blooms', ring: 1, maxRank: 1 })
    expect(skillPrice(hiveSkill('seeding'), 0)).toBe(SEEDING_PRICE)
    expect(cantLearn({ skills: { 'worker-bee': 1 } }, 'tending')).toBe('Learn the Seeding cell it grows from first.')
    expect(skillPrice(hiveSkill('tending'), 0)).toBe(PRICE_BASE) // priced as if Seeding weren't there
    s.honey = SEEDING_PRICE
    expect(learnHiveSkill(s, 22, 'seeding').ok).toBe(true)
    tick(s, 8 * BEE_LEG_SECONDS, Infinity, luck)
    expect(flowerSeeds(s).length).toBeGreaterThan(0)
  })

  it('version 35 hives that use the Blooms spoke get Seeding free; others learn it', () => {
    const s = garden()
    const t = garden()
    hive(s).skills = { 'worker-bee': 1, tending: 2 }
    hive(t).skills = { 'worker-bee': 1 }
    for (const x of [s, t]) (x as { version: number }).version = 35
    expect(toSeedingCell(s)).toBe(1)
    expect(toSeedingCell(t)).toBe(0)
    expect(hive(s).skills.seeding).toBe(1)
    expect(hive(t).skills.seeding).toBeUndefined()
    expect(s.version).toBe(36)
  })

  it('a pollinated flower stays in bloom, lets one seed go, and rests before seeding again', () => {
    const s = pathField({ 23: ['oxeye-daisy', true], 24: ['oxeye-daisy', true] })
    leg(s)
    leg(s)
    expect(inBloom(s.plots[24])).toBe(true)
    expect(plotNectar(s)[24]).toBeGreaterThan(0)
    expect(flowerSeeds(s)).toHaveLength(1)
    expect(seedOff(s, 24)).toMatchObject({ species: 'oxeye-daisy', label: 'Oxeye Daisy × Oxeye Daisy' })
    // While it rests, the bee still crosses it but no seed comes from it.
    tick(s, 2 * BEE_LEG_SECONDS, Infinity, noLuck)
    expect(flowerSeeds(s).filter((p) => p.at === 24)).toHaveLength(1)
    // Rested (and full again), it seeds again, even with a seed in hand (that only stops you catching it).
    tick(s, SEED_REST_SECONDS, Infinity, noLuck)
    for (let n = 0; n < 40 && s.plots[24]!.resting === undefined; n++) tick(s, 0.5, Infinity, noLuck)
    expect(s.plots[24]!.resting).toBeDefined()
    s.puffs = []
    delete s.plots[24]!.resting
    fillBag(s)
    tick(s, 8 * BEE_LEG_SECONDS, Infinity, noLuck)
    expect(flowerSeeds(s).length).toBeGreaterThan(0)
    // A flower growing back in an old save never sports, even ringed where a fresh bred daisy turns Oxeye.
    const crowd: Record<number, [SpeciesId, boolean]> = { 23: ['common-daisy', true], 25: ['common-daisy', true], 17: ['common-daisy', true], 31: ['common-daisy', true] }
    const fresh = field({ ...crowd, 24: 'common-daisy' })
    fresh.plots[24]!.parents = ['common-daisy', 'common-daisy']
    tick(fresh, 1000, 0, luck)
    expect(fresh.plots[24]!.species).toBe('oxeye-daisy')
    const t = field({ ...crowd })
    t.plots[24] = { id: 80, species: 'common-daisy', growth: 0, regrowing: true, parents: ['common-daisy', 'common-daisy'] }
    tick(t, 1000, 0, luck)
    expect(t.plots[24]!.species).toBe('common-daisy')
    expect(t.plots[24]!.regrowing).toBeUndefined()
  })

  it('the bee works through offline time, and its flowers stay in bloom', () => {
    const s = pathField({ 23: ['red-tulip', true], 24: ['red-tulip', true] })
    tick(s, 3600, Infinity, noLuck)
    expect(inBloom(s.plots[24])).toBe(true)
    expect(s.honey).toBeGreaterThan(0)
  })

  it('the hive takes its patch for good: nothing is planted or moved there', () => {
    const s = garden()
    s.hives = [newHive(CENTRE, 'right')]
    s.seeds = [{ id: 1, species: 'common-daisy', label: 'Common Daisy seed' }]
    expect(plant(s, s.seeds[0].id, CENTRE).ok).toBe(false)
    s.plots[25] = { id: 50, species: 'dog-rose', growth: 0 }
    expect(moveFlower(s, 25, CENTRE).ok).toBe(false)
  })

  it('old saves get their hive on a free patch (of the old 5x5 field, widened afterwards)', () => {
    const old = () => ({ plots: Array.from({ length: 25 }, (): Flower | null => null), unlocked: Array.from({ length: 25 }, (_, i) => i >= 11 && i <= 13) })
    const s = old()
    s.plots[11] = { id: 51, species: 'dog-rose', growth: 0 }
    expect(placeHiveForOldSave(s.plots, s.unlocked).at).toBe(12) // first empty cleared patch
    const t = old()
    expect(placeHiveForOldSave(t.plots, t.unlocked)).toEqual({ at: 11, facing: 'right' })
  })

  it('offline, bees only fly for the capped time', () => {
    const s = pathField({ 23: ['red-tulip', true] })
    tick(s, 1000, 4 * BEE_LEG_SECONDS, noLuck) // one round trip (23, 24, 23, home): 23 is emptied once, not yet refilled the second time
    expect(s.honey).toBeCloseTo(honeyPerSecond('red-tulip') * NECTAR_SECONDS)
  })
})

describe('family mechanics', () => {
  it('grown daisies stay put: they never seed the patches around them', () => {
    const s = field({ 24: ['oxeye-daisy', true] })
    tick(s, 3600, Infinity, luck)
    expect(s.plots.filter(Boolean)).toHaveLength(1)
  })

  it('thorns: other flowers beside a grown rose grow slower; roses and far flowers do not', () => {
    const s = field({ 24: 'red-tulip', 25: ['dog-rose', true], 26: 'dog-rose', 22: 'red-tulip' })
    expect(underThorns(s, 24)).toBe(true)
    expect(underThorns(s, 26)).toBe(false) // a rose
    expect(underThorns(s, 22)).toBe(false) // not beside it
    tick(s, 8, Infinity, noLuck)
    expect(s.plots[24]!.growth).toBeCloseTo(8 * (1 - THORN_SLOWDOWN))
    expect(s.plots[22]!.growth).toBeCloseTo(8)
    expect(plotTimeToBloom(s, 24)).toBeCloseTo((growthNeeded('red-tulip') - 8 * (1 - THORN_SLOWDOWN)) / (1 - THORN_SLOWDOWN))
    // A rose that is still growing has no thorns yet.
    const t = field({ 24: 'red-tulip', 25: 'dog-rose' })
    expect(underThorns(t, 24)).toBe(false)
  })

  it('epiphytes: an orchid only grows beside a grown flower of another family', () => {
    const s = field({ 24: 'moth-orchid', 25: ['bee-orchid', true], 22: 'moth-orchid', 15: ['madonna-lily', true] })
    expect(needsHost(s, 24)).toBe(true) // only another orchid beside it
    expect(needsHost(s, 22)).toBe(false) // the lily holds it up
    expect(plotTimeToBloom(s, 24)).toBe(Infinity)
    expect(formatDuration(Infinity)).toBe('waiting')
    tick(s, 30, Infinity, noLuck)
    expect(s.plots[24]!.growth).toBe(0)
    expect(s.plots[22]!.growth).toBeCloseTo(30)
    // A growing neighbour is no host yet; a grown orchid needs none.
    expect(needsHost(field({ 24: 'moth-orchid', 25: 'dog-rose' }), 24)).toBe(true)
    expect(needsHost(field({ 24: ['moth-orchid', true] }), 24)).toBe(false)
    // A hive holds an orchid up too (the feeder hangs on the fence, so it can't).
    const h = field({ 1: 'moth-orchid' }) // the hive stands on 0
    expect(needsHost(h, 1)).toBe(false)
    // An orchid growing back after giving a seed is rooted already.
    const r = field({ 24: ['moth-orchid', true] })
    r.plots[24] = { ...r.plots[24]!, growth: 0, regrowing: true }
    expect(needsHost(r, 24)).toBe(false)
    tick(r, 10, 0, luck)
    expect(r.plots[24]!.growth).toBeCloseTo(10)

  })
})

describe('honey', () => {
  it('comes only from bee visits: NECTAR_SECONDS of the flower\'s rate, shape bonus included', () => {
    const s = pathField({ 23: ['dog-rose', true], 37: ['red-tulip', true] }) // 37 is off the path
    expect(plotNectar(s)[23]).toBeCloseTo(honeyPerSecond('dog-rose') * NECTAR_SECONDS)
    tick(s, 4 * BEE_LEG_SECONDS, Infinity, noLuck) // 23, 24, 23 (still filling), home
    expect(s.honey).toBeCloseTo(plotNectar(s)[23])
    // An S bed of roses (23, 24 and 29, 30 below them): a visit to any pays five times, even if only some are on a path.
    const t = field({ 23: ['dog-rose', true], 24: ['dog-rose', true], 29: ['dog-rose', true], 30: ['dog-rose', true] })
    expect(plotNectar(t)[23]).toBeCloseTo(5 * honeyPerSecond('dog-rose') * NECTAR_SECONDS)
  })

  it('goes into one jar with no limit', () => {
    const s = pathField({ 23: ['dog-rose', true], 24: ['red-tulip', true] })
    tick(s, 1e4, Infinity, noLuck)
    expect(s.honey).toBeGreaterThan(1000) // no cap
  })

  it('a minute is estimated from the layout, and matches what the bees bring when nothing crosses', () => {
    const s = pathField({ 23: ['dog-rose', true], 24: ['red-tulip', true] })
    const rate = honeyPerMinute(s)
    expect(rate).toBeGreaterThan(0)
    expect(hiveHoneyPerMinute(s, hive(s))).toBeCloseTo(rate)
    tick(s, 60_000, Infinity, noLuck) // a thousand minutes: they fill slowly; the rose and tulip never cross
    expect(s.honey / 1000 / rate).toBeCloseTo(1, 1) // the last trip may not be home yet
    // Flowers off every path make nothing; a better bee raises the estimate like the pollen itself.
    expect(honeyPerMinute(pathField({ 37: ['dog-rose', true] }))).toBe(0)
    hive(s).skills.bumblebee = 1
    expect(honeyPerMinute(s)).toBeCloseTo(rate * BEE_SPECIES[1].honey)
  })
})

describe('hive skills', () => {
  it('pollen buys each skill rank, dearer further out and rank by rank; a cell needs the one before it', () => {
    const s = pathField({})
    const h = hive(s)
    h.skills = {}
    resetBees(h)
    expect(learnHiveSkill(s, 22, 'worker-bee').ok).toBe(false) // no pollen
    s.honey = WORKER_BEE_PRICE + 5
    expect(learnHiveSkill(s, 22, 'tending').ok).toBe(false) // every spoke grows from the hive's own cell
    expect(learnHiveSkill(s, 22, 'worker-bee').ok).toBe(true)
    expect(s.honey).toBe(5)
    expect(h.bees).toHaveLength(1)
    expect(learnHiveSkill(s, 22, 'longer-paths').ok).toBe(false) // 15 pollen
    expect(learnHiveSkill(s, 22, 'quick-wings').ok).toBe(false) // grows from More bees: not touching yet
    // Prices: a ring-1 cell's first rank is PRICE_BASE, each ring out PRICE_RING times more, each rank PRICE_RANK.
    expect(skillPrice(hiveSkill('longer-paths'), 0)).toBe(PRICE_BASE)
    expect(skillPrice(hiveSkill('longer-paths'), 1)).toBe(PRICE_BASE * PRICE_RANK)
    expect(skillPrice(hiveSkill('quick-wings'), 0)).toBe(PRICE_BASE * PRICE_RING)
    s.honey = 1e6
    expect(learnHiveSkill(s, 22, 'longer-paths').ok).toBe(true)
    expect(s.honey).toBe(1e6 - LONGER_PATHS_PRICE) // the first Longer paths is priced by hand, to come soon
    expect(learnHiveSkill(s, 22, 'quick-wings').ok).toBe(false) // grows from More bees, not had yet
    expect(learnHiveSkill(s, 22, 'more-bees').ok).toBe(true) // grows from the first Longer paths
    expect(learnHiveSkill(s, 22, 'longer-paths').ok).toBe(true)
    expect(learnHiveSkill(s, 22, 'quick-wings').ok).toBe(true)
    expect(learnHiveSkill(s, 22, 'baskets').ok).toBe(true)
    expect(learnHiveSkill(s, 22, 'quick-fill').ok).toBe(false) // Blooms: Tending first
    expect(learnHiveSkill(s, 24, 'tending').ok).toBe(false) // no hive there
    // The middle is the hive, no skill. Only the heads of the comb grow from it: the Worker bee, which
    // all a bee does needs, and Meadow seeds, Sweet scent (wild pollen) and Warm hive (the hive's own). None sits right
    // beside it: a line joins each.
    const heads = HIVE_CELLS.filter((c) => c.from === 'hive')
    expect(heads.map((c) => c.id).sort()).toEqual(['sweet-scent-1', 'warm-hive-1', 'wild-seeds-1', 'worker-bee-1'])
    for (const c of HIVE_CELLS) expect(touching(c.at, [0, 0]), c.id).toBe(false)
    // Every line runs along the comb: each stretch goes straight out through a cell's side, turning
    // only in the middle of a cell.
    const along = ([dq, dr]: number[]) => dq === 0 || dr === 0 || dq === -dr
    for (const c of HIVE_CELLS) {
      const pts = [c.from === 'hive' ? [0, 0] : hiveCell(c.from)!.at, ...(c.via ?? []), c.at]
      for (let k = 1; k < pts.length; k++) expect(along([pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]]), c.id).toBe(true)
    }
    expect(cantLearn({ skills: {} }, 'wild-seeds')).toBeNull()
    expect(cantLearn({ skills: {} }, 'sweet-scent')).toBeNull()
    expect(cantLearn({ skills: {} }, 'seed-burst')).toBe('Learn the Meadow seeds cell it grows from first.')
    expect(cantLearn({ skills: {} }, 'rumble')).toBe('Learn the Warm hive cell it grows from first.')
    expect(cantLearn({ skills: {} }, 'longer-paths')).toBe('Learn Worker bee first.')
    expect(cantLearn({ skills: {} }, 'gatherers')).toBe('Learn Worker bee first.')
    expect(cantLearn({ skills: {} }, 'linger')).toBe('Learn the Sweet scent cell it grows from first.') // drifting pollen: on the wild pollen branch
    // The hive's own skills (the pull, scent, warmth: no bee needed) keep to their side of the comb:
    // none of their cells touches anything a bee does, which all grows out of the Worker bee, and each
    // grows from a cell of its own side.
    const own = new Set(HIVE_SKILLS.filter((x) => ['pull', 'scent', 'warmth'].includes(x.spoke)).map((x) => x.id))
    for (const c of HIVE_CELLS.filter((x) => own.has(x.skill)))
      for (const o of HIVE_CELLS.filter((x) => !own.has(x.skill))) expect(touching(o.at, c.at), `${c.id} ${o.id}`).toBe(false)
    for (const c of HIVE_CELLS) if (c.from !== 'hive') expect(own.has(hiveCell(c.from)!.skill), c.id).toBe(own.has(c.skill))
    expect(cantLearnCell({ skills: {} }, 'warm-hive-1')).toBeNull()
    // No cell sits behind a dearer one: each costs at least what the cell it grows from does.
    for (const c of HIVE_CELLS) if (c.from !== 'hive') expect(cellPrice(hiveCell(c.from)!), c.id).toBeLessThanOrEqual(cellPrice(c))
    // Gatherer bees come early: the first grows from the Worker bee, for a few minutes' pollen.
    expect(hiveCell('gatherers-1')!.from).toBe('worker-bee-1')
  })

  it('the comb: one cell per rank, each bought once the cell it grows from is', () => {
    // One cell per rank, every cell on its own patch of comb, and every cell reached from the hive.
    for (const x of HIVE_SKILLS) expect(cellsOf(x.id)).toHaveLength(x.maxRank)
    const key = (c: { at: [number, number] }) => c.at.join(',')
    expect(new Set(HIVE_CELLS.map(key)).size).toBe(HIVE_CELLS.length)
    expect(HIVE_CELLS.some((c) => key(c) === '0,0')).toBe(false)
    for (const c of HIVE_CELLS) {
      let n = 0
      for (let at = c.from; at !== 'hive'; at = hiveCell(at)!.from) expect(++n, c.id).toBeLessThan(HIVE_CELLS.length)
    }
    // Groups: cells that touch are one idea (one skill, or the bee kinds, each from the one before);
    // every other cell stands apart, and a line joins a group to the cell it grows from.
    const group = (id: string) => (['bumblebee', 'mason-bee', 'carpenter-bee', 'orchid-bee'].includes(id) ? 'bee kinds' : id)
    for (const a of HIVE_CELLS)
      for (const b of HIVE_CELLS)
        if (a.id < b.id && touching(a.at, b.at)) expect(group(a.skill), `${a.id} ${b.id}`).toBe(group(b.skill))
    for (const c of HIVE_CELLS) if (c.from !== 'hive' && group(hiveCell(c.from)!.skill) === group(c.skill)) expect(touching(c.at, hiveCell(c.from)!.at), c.id).toBe(true)
    // A line between groups (corners and all) crosses only empty comb, and never the hive.
    const px = ([q, r]: [number, number]) => [q + r / 2, (r * Math.sqrt(3)) / 2]
    const hexOf = (x: number, y: number): string => {
      const r = y / (Math.sqrt(3) / 2), q = x - r / 2, t = -q - r
      let [rq, rr] = [Math.round(q), Math.round(r)]
      const rt = Math.round(t)
      const [dq, dr, dt] = [Math.abs(rq - q), Math.abs(rr - r), Math.abs(rt - t)]
      if (dq > dr && dq > dt) rq = -rr - rt
      else if (dr > dt) rr = -rq - rt
      return `${rq + 0},${rr + 0}`
    }
    for (const c of HIVE_CELLS) {
      const ends = [c.from === 'hive' ? '0,0' : key(hiveCell(c.from)!), key(c)]
      const pts = [c.from === 'hive' ? [0, 0] : px(hiveCell(c.from)!.at), ...(c.via ?? []).map(px), px(c.at)]
      for (let k = 1; k < pts.length; k++)
        for (let t = 1; t < 40; t++) {
          const h = hexOf(pts[k - 1][0] + ((pts[k][0] - pts[k - 1][0]) * t) / 40, pts[k - 1][1] + ((pts[k][1] - pts[k - 1][1]) * t) / 40)
          if (ends.includes(h)) continue
          expect(h === '0,0' || HIVE_CELLS.some((o) => key(o) === h), `${c.from} to ${c.id} crosses ${h}`).toBe(false)
        }
    }
    // Bumblebees grow from the first More bees, which grow from the first Longer paths.
    const s = field({})
    s.hives = [newHive(24, 'right')]
    s.honey = 1e9
    expect(learnHiveSkill(s, 24, 'bumblebee').ok).toBe(false)
    for (let k = 0; k < 2; k++) expect(learnHiveSkill(s, 24, 'longer-paths').ok).toBe(true)
    for (let k = 0; k < 3; k++) expect(learnHiveSkill(s, 24, 'more-bees').ok).toBe(true)
    expect(learnHiveSkill(s, 24, 'bumblebee').ok).toBe(true)
    expect(hive(s).skills['quick-wings']).toBeUndefined()
    // The species still evolve in order, wherever the comb reaches.
    expect(cantLearnCell(hive(s), 'carpenter-bee-1')).toBe('Learn Mason bees first.')
    for (let k = 0; k < 2; k++) expect(learnHiveSkill(s, 24, 'baskets').ok).toBe(true)
    // A cell is bought once; the price is the skill's next rank, whichever of its cells it is.
    const price = nextPrice(hive(s), 'quick-wings')
    const before = s.honey
    expect(learnHiveCell(s, 24, 'quick-wings-1').ok).toBe(true)
    expect(before - s.honey).toBe(price)
    expect(learnHiveCell(s, 24, 'quick-wings-1').ok).toBe(false)
    expect(learnHiveCell(s, 24, 'quick-wings-3').ok).toBe(false) // grows from the second, not had yet
    // Prices climb steeply ring by ring, and later skills weigh more: the last bee costs millions.
    expect(cellPrice(hiveCell('linger-1')!)).toBe(PRICE_BASE)
    expect(cellPrice(hiveCell('linger-2')!)).toBe(TIER_PRICES[1])
    expect(cellPrice(hiveCell('gatherers-1')!)).toBe(FIRST_GATHERER_PRICE)
    // Each cell tells only what it does: no list of the cells after it.
    for (const c of HIVE_CELLS) {
      const text = cellEffect(hiveSkill(c.skill), cellsOf(c.skill).indexOf(c) + 1)
      expect(text).not.toMatch(/undefined|NaN|, then /)
      // Only what it gives now: never the rank before ("not 1", "sooner", "more often").
      expect(text, c.id).not.toMatch(/, not |not just|sooner \(|seconds less|more often|times as much:/)
    }
    // The first minutes: Worker bee, Longer paths, a basket for two, then Seeding.
    expect([WORKER_BEE_PRICE, cellPrice(hiveCell('longer-paths-1')!), cellPrice(hiveCell('baskets-1')!), SEEDING_PRICE]).toEqual([10, 15, 20, 25])
    const reach = { skills: { 'worker-bee': 1, 'longer-paths': 1 } }
    expect(cantLearnCell(reach, 'baskets-1')).toBeNull() // next to Longer paths
    expect(cellPrice(hiveCell('orchid-bee-1')!)).toBeGreaterThan(1e6)
    expect(cellsOf('gatherers')).toHaveLength(10)
    // Ranks from before the comb fill a skill's innermost cells.
    expect([...ownedCells({ skills: { 'quick-wings': 2 } })]).toEqual(['quick-wings-1', 'quick-wings-2'])
  })

  it('a basket brings home the newest pollen it holds; crossing always takes the last flower\'s pollen to the next', () => {
    const s = field({ 25: ['common-daisy', true], 26: ['common-daisy', true] })
    s.hives = [newHive(24, 'right')]
    const h = hive(s)
    h.skills = { 'worker-bee': 1, 'longer-paths': 1, seeding: 1, baskets: 1 }
    expect(BASKETS[1]).toBe(2)
    resetBees(h)
    h.bees[0].path = [25, 26]
    tick(s, 2 * BEE_LEG_SECONDS, Infinity, noLuck) // 25, then 26
    expect(seedOff(s, 26)).toBeDefined() // a basket of two still crosses neighbours
    expect(bee(s).bag!.map((p) => p.from)).toEqual([25, 26])
    tick(s, 2 * BEE_LEG_SECONDS, Infinity, noLuck) // back past 25 (full again: a third) and home
    expect(s.honey).toBeCloseTo(2 * plotNectar(s)[25]) // only two fit
    expect(bee(s).bag).toBeUndefined()
  })

  it('a growing flower\'s stats: what its warmth and its bees add, and when it blooms, as it then does', () => {
    const s = pathField({ 23: ['shasta-daisy', false], 40: ['shasta-daisy', false] })
    expect(growthStats(s, 40)).toMatchObject({ own: 1, now: 1, average: 1, warmth: 1, fromWarmth: 0, bees: 0, every: Infinity })
    expect(growthStats(s, 23)).toMatchObject({ average: 1, bees: 0 }) // a bee, but no Tending
    Object.assign(hive(s).skills, { 'warm-hive': 1, tending: 2 })
    const g = growthStats(s, 23)
    expect(g.fromWarmth).toBeCloseTo(WARMTH[0])
    const trip = 2 * BEE_LEG_SECONDS
    expect(g.bees).toBeCloseTo((1 + WARMTH[0]) * SPURTS[1] * (SPURT_SECONDS / trip))
    expect(g.average).toBeCloseTo(g.own + g.fromWarmth + g.bees)
    expect(g.now).toBeCloseTo(1 + WARMTH[0])
    s.plots[23]!.spurt = 3
    expect(growthStats(s, 23).now).toBeCloseTo((1 + WARMTH[0]) * (1 + SPURTS[1]))
    delete s.plots[23]!.spurt
    // Longer spurts than the time between visits can't run twice at once.
    hive(s).skills['long-spurt'] = SPURT_LENGTHS.length - 1
    expect(growthStats(s, 23).bees).toBeCloseTo((1 + WARMTH[0]) * SPURTS[1])
    delete hive(s).skills['long-spurt']
    // Let it grow for a good while, on a longer path too: the average holds.
    for (const path of [[23], [23, 24, 25]]) {
      hive(s).skills['longer-paths'] = 5
      hive(s).bees[0].path = path
      resetBees(hive(s))
      s.plots[23]!.growth = 0
      const { average } = growthStats(s, 23)
      const span = 60 * 2 * path.length * BEE_LEG_SECONDS
      for (let t = 0; t < span; t += 0.5) tick(s, 0.5, Infinity, noLuck)
      expect(s.plots[23]!.growth / span / average).toBeCloseTo(1, 1)
      expect(plotTimeToBloom(s, 23)).toBeCloseTo((growthNeeded('shasta-daisy') - s.plots[23]!.growth) / average)
    }
  })

  it('a bee takes pollen as soon as the flower shows full, warmed by the hive or not', () => {
    const s = pathField({ 23: ['blue-daisy', true] }) // right beside the hive
    const h = hive(s)
    Object.assign(h.skills, { 'warm-hive': 1, warmer: 2, 'quick-fill': 1 })
    const fill = plotFill(s, 23)
    expect(fill).toBeLessThan(flowerFill(h, 'blue-daisy')) // the warmth
    s.plots[23]!.idle = fill - BEE_LEG_SECONDS + 0.01 // full just before the bee comes
    tick(s, BEE_LEG_SECONDS, Infinity, noLuck)
    expect(bee(s).bag).toHaveLength(1)
    // Left to itself, the bee empties it again and again: the wind never gets it, and the estimate agrees.
    s.honey = 0
    const minutes = 30
    for (let n = 0; n < minutes * 60; n++) tick(s, 1, Infinity, noLuck)
    expect(s.puffs.filter((p) => p.at === 23)).toEqual([])
    const trip = 2 * BEE_LEG_SECONDS
    const takes = (minutes * 60) / (Math.ceil(fill / trip) * trip)
    expect(s.honey / pollenWorth(s, 23) / takes).toBeCloseTo(1, 1)
    expect(honeyPerMinute(s) * minutes / s.honey).toBeCloseTo(1, 1)
  })

  it('each bee and gatherer tells what it carries and what it brought home in the last 60 seconds', () => {
    const s = pathField({ 23: ['common-daisy', true] })
    Object.assign(hive(s).skills, { gatherers: 1, bumblebee: 1 })
    s.nextPuff = s.nextSeed = Infinity
    s.puffs = [{ id: 900, from: [2, 2], to: [2, 2], age: 0, honey: 10, life: 600 }]
    tick(s, BEE_LEG_SECONDS, Infinity, noLuck)
    const worth = pollenWorth(s, 23)
    expect(carriedPollen(hive(s), bee(s))).toBeCloseTo(worth)
    const g = hive(s).gatherers![0]
    for (let t = 0; t < 30 && !(recentPollen(s, bee(s)) && recentPollen(s, g)); t += 0.1) tick(s, 0.1, Infinity, noLuck)
    expect(recentPollen(s, g)).toBeCloseTo(10)
    expect(carriedPollen(hive(s), g)).toBe(0)
    expect(recentPollen(s, bee(s))).toBeCloseTo(s.honey - 10) // the rest of the jar
    // Over the window it is what really came home: in one long step as in many short ones.
    for (const steps of [1, 1200]) {
      const t = pathField({ 23: ['common-daisy', true] })
      t.nextPuff = t.nextSeed = Infinity
      tick(t, 60, Infinity, noLuck)
      const had = t.honey
      for (let n = 0; n < steps; n++) tick(t, RECENT_SECONDS / steps, Infinity, noLuck)
      expect(Math.abs(recentPollen(t, bee(t)) - (t.honey - had))).toBeLessThanOrEqual(pollenWorth(t, 23) + 1e-6)
      expect(recentPollen(t, bee(t))).toBeGreaterThan(0)
      // Asleep, its last minute runs out.
      bee(t).asleep = true
      tick(t, RECENT_SECONDS + 1, Infinity, noLuck)
      expect(recentPollen(t, bee(t))).toBe(0)
    }
  })

  it('a flower\'s stats: its pollen and fill time here, next to its kind\'s own, and how often a bee comes', () => {
    const s = pathField({ 23: ['common-daisy', true], 40: ['common-daisy', true] })
    const own = pollenStats(s, 23)
    expect(own.worth).toBe(own.baseWorth)
    expect(own.fill).toBe(own.baseFill)
    expect(own.every).toBeCloseTo(2 * BEE_LEG_SECONDS) // out and home
    Object.assign(hive(s).skills, { 'quick-fill': 1, 'warm-hive': 1, bumblebee: 1 })
    const st = pollenStats(s, 23)
    expect(st.fill).toBeCloseTo((own.baseFill * QUICK_FILL) / (1 + WARMTH[0]))
    expect(st.worth).toBeCloseTo(own.baseWorth * 1.25)
    expect([st.baseFill, st.baseWorth]).toEqual([own.baseFill, own.baseWorth])
    expect(pollenStats(s, 40)).toMatchObject({ every: Infinity, fill: own.baseFill })
    hive(s).bees[0].asleep = true
    expect(pollenStats(s, 23).every).toBe(Infinity)
  })

  it('the hive warms the patches round it: flowers there grow and fill faster, half as much further out', () => {
    const s = pathField({ 23: ['red-tulip', true] })
    const h = hive(s)
    expect(plotWarmth(s, 23)).toBe(1)
    const fill = plotFill(s, 23)
    const rate = plotGrowthRate(s, 23)
    h.skills['warm-hive'] = 1
    expect(plotWarmth(s, 23)).toBe(1 + WARMTH[0])
    expect(plotWarmth(s, 30)).toBe(1 + WARMTH[0]) // a diagonal is next door too
    expect(plotWarmth(s, 22)).toBe(1) // the hive's own patch
    expect(plotFill(s, 23)).toBeCloseTo(fill / (1 + WARMTH[0]))
    expect(plotGrowthRate(s, 23)).toBeCloseTo(rate * (1 + WARMTH[0]))
    expect(plotWarmth(s, 24)).toBe(1) // two patches out: not yet
    h.skills['warm-reach'] = 1
    h.skills.warmer = 2
    expect(WARM_REACH[1]).toBe(2)
    expect(plotWarmth(s, 24)).toBe(1 + WARMTH[2] / 2)
    expect(plotWarmth(s, 23)).toBe(1 + WARMTH[2])
    expect(plotWarmth(s, 25)).toBe(1)
  })

  it('quick fill fills flowers sooner; sweet visits make pollen worth more', () => {
    const s = pathField({ 23: ['red-tulip', true] })
    const h = hive(s)
    teach(s, 22, 'quick-fill')
    expect(pollenReady({ id: 1, species: 'red-tulip', growth: 1e9, idle: FILL_SECONDS * QUICK_FILL }, 0, FILL_SECONDS * QUICK_FILL)).toBe(true)
    // Sweet visits: a visit while it fills makes its next pollen worth double.
    teach(s, 22, 'sweet-visits')
    const plain = plotNectar(s)[23] * combMult(h)
    s.plots[23]!.idle = 0
    tick(s, BEE_LEG_SECONDS, Infinity, noLuck) // the bee comes while it fills
    expect(s.plots[23]!.sweet).toBe(true)
    expect(pollenWorth(s, 23)).toBeCloseTo(2 * plain)
  })

  it('a flower is in one bed at most: a second bed sharing it stands only once the first breaks', () => {
    // Two daisy Ls sharing the patch at row 2, column 1: A down column 0, B down column 1.
    const at = (r: number, c: number) => r * FIELD_SIDE + c
    const A = [at(0, 0), at(1, 0), at(2, 0), at(2, 1)]
    const B = [at(0, 1), at(1, 1), at(2, 1), at(2, 2)]
    const s = field(Object.fromEntries([...A, ...B].map((i) => [i, ['common-daisy', true]])))
    tick(s, 0.1, Infinity, noLuck)
    expect(s.standing).toEqual([{ family: 'daisy', at: A }]) // found first; B shares a flower with it
    expect(B.filter((i) => inBed(s)[i])).toEqual([at(2, 1)])
    // B standing first keeps A out instead.
    s.standing = [{ family: 'daisy', at: B }]
    expect(bedsOn(s)).toEqual([{ family: 'daisy', at: B }])
    // Pull a flower from B: it breaks, and A forms.
    s.plots[at(0, 1)] = null
    tick(s, 0.1, Infinity, noLuck)
    expect(s.standing).toEqual([{ family: 'daisy', at: A }])
  })

  it('a bed shape is found the first time its flowers stand in it, and stays found', () => {
    const t = field({ 23: ['dog-rose', true], 24: ['dog-rose', true], 29: ['dog-rose', true], 30: ['dog-rose', true] })
    t.beds = []
    const lone = field({ 23: ['dog-rose', true] })
    tick(lone, 1, Infinity, noLuck)
    expect(lone.beds ?? []).toEqual([]) // one rose is no bed
    tick(t, 1, Infinity, noLuck)
    expect(t.beds).toEqual(['rose'])
    t.plots[23] = null
    tick(t, 1, Infinity, noLuck)
    expect(t.beds).toEqual(['rose'])
  })

  it('each bee flies the path drawn for it: patch by patch, side by side, out from the hive, as many as its paths take', () => {
    const s = field({ 25: ['dog-rose', true], 23: ['red-rose', true] })
    s.hives = [newHive(24, 'right')]
    const h = hive(s)
    h.skills = { 'worker-bee': 1, baskets: 3 }
    s.honey = 5000
    expect(hivePaths(s, h)).toEqual([[25]]) // a new bee flies one patch out, the hive's way
    expect(nextPathSteps(s, h, [])).toEqual([17, 31, 23, 25]) // the patches beside the hive
    expect(nextPathSteps(s, h, [23])).toEqual([]) // one patch at first
    expect(teach(s, 24, 'longer-paths').ok).toBe(true)
    expect(hivePaths(s, h)).toEqual([[25]]) // a drawn path stays as it was
    expect(nextPathSteps(s, h, [23])).toEqual([16, 30, 22]) // beside the last one, never the hive
    expect(setBeePath(s, 24, 0, [23, 22]).ok).toBe(true)
    expect(bee(s)).toMatchObject({ stop: 0 })
    expect(bee(s).bag).toBeUndefined()
    expect(beeRoute(s, h, bee(s))).toEqual([23, 22, 23, 24])
    expect(pathName(s, h, bee(s).path)).toBe('2 patches')
    expect(setBeePath(s, 24, 0, [23, 22]).ok).toBe(false) // already on it
    expect(setBeePath(s, 24, 0, [23, 22, 21]).ok).toBe(false) // more than its paths take
    expect(setBeePath(s, 24, 0, [22, 21]).ok).toBe(false) // not out from the hive
    expect(setBeePath(s, 24, 0, [23, 17]).ok).toBe(false) // corner to corner
    expect(setBeePath(s, 24, 0, [23, 23]).ok).toBe(false) // no patch twice
    expect(setBeePath(s, 24, 0, []).ok).toBe(false)
    expect(setBeePath(s, 24, 1, [17]).ok).toBe(false) // no second bee
    expect(setBeePath(s, 25, 0, [17]).ok).toBe(false) // no hive there
  })

  it('a loop takes pollen round one way only: the bee flies straight home from beside the hive', () => {
    const s = field({ 17: ['red-rose', true], 18: ['white-rose', true] })
    s.hives = [newHive(24, 'right')]
    const h = hive(s)
    h.skills.seeding = 1
    h.skills['longer-paths'] = 2
    // Up, right, down: beside the hive again, then straight in.
    expect(setBeePath(s, 24, 0, [17, 18, 25]).ok).toBe(true)
    expect(beeRoute(s, h, bee(s))).toEqual([17, 18, 25, 24])
    tick(s, 2 * BEE_LEG_SECONDS, Infinity, luck)
    expect(seedOff(s, 18)).toMatchObject({ parents: ['white-rose', 'red-rose'] })
    expect(seedOff(s, 17)).toBeUndefined()
  })

  it('one ladder: each level grows LEVEL_STEP times slower and makes LEVEL_STEP times the pollen; each Tending rank keeps pace', () => {
    expect(SPECIES.map((x) => flowerLevel(x.id)).sort((a, b) => a - b)[0]).toBe(1)
    expect(flowerLevel('common-daisy')).toBe(1)
    expect(flowerLevel('crown-daisy')).toBe(5)
    expect(flowerLevel('semper-augustus')).toBeCloseTo(7)
    expect(flowerLevel('ghost-orchid')).toBeCloseTo(16.32)
    // The tending clusters together have a rank per entry, each dearer than the last.
    expect(TENDING_CLUSTERS.reduce((n, c) => n + hiveSkill(c.id).maxRank, 0)).toBe(SPURTS.length)
    const prices = TENDING_CLUSTERS.flatMap((c) => c.steps.map(([, p]) => p))
    expect(prices).toEqual([...new Set(prices)].sort((a, b) => a - b))
    // Every flower is a step up from the one before it, a new chapter's first too: more pollen, also a
    // minute (it refills more slowly, but never as much as it gives more), and more growth.
    const all = FAMILIES.flatMap((f) => speciesIn(f.id))
    all.slice(1).forEach((x, k) => {
      expect(honeyPerSecond(x.id), x.id).toBeGreaterThan(2 * honeyPerSecond(all[k].id))
      expect(honeyPerSecond(x.id) / flowerFill(undefined, x.id), x.id).toBeGreaterThan(honeyPerSecond(all[k].id) / flowerFill(undefined, all[k].id))
      expect(growthNeeded(x.id), x.id).toBeGreaterThan(growthNeeded(all[k].id))
    })
    for (const x of SPECIES) {
      const L = flowerLevel(x.id)
      expect(growthNeeded(x.id)).toBeCloseTo(growthNeeded('common-daisy') * LEVEL_STEP ** (L - 1))
      expect(honeyPerSecond(x.id)).toBeCloseTo(honeyPerSecond('common-daisy') * LEVEL_STEP ** (L - 1))
      // Every daisy after the first and every tulip has a tending cell of its own, to bloom in a minute of
      // spurts; the chapters after have one for about every two flowers.
      const parts = SPURTS.map((t) => growthNeeded(x.id) / t / SPURTS_TO_BLOOM)
      if (['daisy', 'tulip'].includes(x.family) && L > 1) expect(parts.some((p) => Math.abs(p - 1) < 0.06), x.id).toBe(true)
      expect(parts.some((p) => p < 1.06), x.id).toBe(true)
    }
  })

  it('tending bees give a growing flower a growth spurt, at its own rate: visits never add up, and moving ends it', () => {
    const s = field({ 25: 'rembrandt-tulip', 26: 'rembrandt-tulip' })
    s.hives = [newHive(24, 'right')]
    s.honey = 1e5
    tick(s, BEE_LEG_SECONDS, Infinity, noLuck) // without the skill a visit changes nothing
    expect(s.plots[25]!.growth).toBeCloseTo(BEE_LEG_SECONDS)
    expect(s.plots[25]!.tended).toBeUndefined()
    expect(teach(s, 24, 'tending').ok).toBe(true)
    tick(s, 2 * BEE_LEG_SECONDS, Infinity, noLuck) // home, then out to 25 again
    expect(s.plots[25]!.growth).toBeCloseTo(3 * BEE_LEG_SECONDS) // the visit came just now
    expect(s.plots[25]!.spurt).toBeCloseTo(SPURT_SECONDS)
    expect(s.plots[25]!.tended).toBe(true)
    expect(s.plots[26]!.growth).toBeCloseTo(3 * BEE_LEG_SECONDS) // off the path
    teach(s, 24, 'tending') // each rank gives much more: what late flowers need
    tick(s, 2 * BEE_LEG_SECONDS, Infinity, noLuck) // 6 seconds: the spurt runs out before the next visit
    expect(s.plots[25]!.growth).toBeCloseTo(5 * BEE_LEG_SECONDS + SPURT_SECONDS * SPURTS[1])
    expect(SPURTS).toEqual([...SPURTS].sort((a, b) => a - b))
    // However often a bee comes, it is never more than one spurt running: every second counts once,
    // and the same in one long step as in many short ones.
    const grown = (steps: number, legs = 0) => {
      const t = field({ 25: 'shasta-daisy' })
      t.hives = [newHive(24, 'right')]
      t.hives[0].skills = { 'worker-bee': 1, tending: 1, 'quick-wings': legs }
      for (let n = 0; n < steps; n++) tick(t, 60 / steps, Infinity, noLuck)
      return t.plots[25]!.growth
    }
    expect(grown(1)).toBeCloseTo(grown(600), 1)
    expect(grown(1, 8)).toBeCloseTo(60 + (60 - BEE_LEG_SECONDS) * SPURTS[0], 1) // from the first visit on, one long spurt
    // Longer spurts: each cell makes them last longer, the same in one long step as in many.
    expect(SPURT_LENGTHS).toEqual([...new Set(SPURT_LENGTHS)].sort((a, b) => a - b))
    const long = (rank: number, steps: number) => {
      const t = field({ 25: 'shasta-daisy' })
      t.hives = [newHive(24, 'right')]
      t.hives[0].skills = { 'worker-bee': 1, tending: 1, 'long-spurt': rank }
      tick(t, BEE_LEG_SECONDS, Infinity, noLuck) // the visit comes
      t.hives[0].bees[0].asleep = true // and no other
      const left = t.plots[25]!.spurt
      for (let n = 0; n < steps; n++) tick(t, 60 / steps, Infinity, noLuck)
      expect(t.plots[25]!.spurt).toBeUndefined()
      return [left, t.plots[25]!.growth]
    }
    SPURT_LENGTHS.forEach((seconds, rank) => {
      for (const steps of [1, 600]) {
        const [left, growth] = long(rank, steps)
        expect(left).toBeCloseTo(seconds)
        expect(growth).toBeCloseTo(BEE_LEG_SECONDS + 60 + seconds * SPURTS[0], 1)
      }
    })
    // Moving a flower ends its spurt, and the other's if they swap.
    const m = field({ 25: 'shasta-daisy', 26: 'shasta-daisy' })
    m.plots[25]!.spurt = 4
    m.plots[26]!.spurt = 3
    expect(moveFlower(m, 25, 26).ok).toBe(true)
    expect([m.plots[25]!.spurt, m.plots[26]!.spurt]).toEqual([undefined, undefined])
    // Tending never finishes a flower by itself: it blooms in the next tick, sporting as usual.
    const d = field({ 25: 'common-daisy', 26: ['common-daisy', true] })
    d.hives = [newHive(24, 'right')]
    d.hives[0].skills = { tending: 3 }
    d.plots[25]!.growth = growthNeeded('common-daisy') - (BEE_LEG_SECONDS + 1) // a leg of growing, then the visit
    tick(d, BEE_LEG_SECONDS, Infinity, noLuck)
    expect(isMature(d.plots[25])).toBe(false)
    tick(d, 0.01, Infinity, noLuck)
    expect(d.plots[25]!.species).toBe('common-daisy') // blooms as usual
    // An orchid with no host gets nothing.
    const o = field({ 26: 'moth-orchid' })
    o.hives = [twoPatchHive(24, 'right')]
    o.hives[0].skills.tending = 3
    tick(o, 2 * BEE_LEG_SECONDS, Infinity, noLuck)
    expect(o.plots[26]!.growth).toBe(0)
  })

  it('old saves keep two-patch paths as a free rank of Longer paths, and get their can paid back', () => {
    type Old = OldState & { can?: { id: string; left: number } | null; cans?: Record<string, number> }
    const s = oldGarden() as Old
    s.hives[0].skills = { comb: 1 }
    s.can = { id: 'gold', left: 3 }
    s.honey = 5
    ;(s as Old & { skills: Record<string, number> }).skills = { 'deep-soak': 2, 'busy-bees': 1 }
    s.plots[24] = { id: 90, species: 'common-daisy', growth: 1, boost: { power: 5 }, watered: true } as GameState['plots'][number]
    expect(toGrowingPaths(s)).toBe(150_000)
    expect(s.hives[0].skills).toEqual({ comb: 1, 'longer-paths': 1 })
    expect(hivePaths(s as unknown as GameState, s.hives[0] as unknown as Hive)).toEqual([[24, 25]])
    expect(s.can).toBeUndefined()
    expect(s.honey).toBe(150_005)
    expect(s.plots[24]).toEqual({ id: 90, species: 'common-daisy', growth: 1, tended: true }) // a watered sprout still turns Gerbera
    expect((s as Old & { skills: Record<string, number> }).skills).toEqual({ 'busy-bees': 1 }) // the watering skills' points come back
    expect(toGrowingPaths(s)).toBe(0) // only once
    expect(s.hives[0].skills['longer-paths']).toBe(1)
    // Saves from before the one-can rule held several: the strongest is paid back.
    const t = oldGarden() as Old
    t.cans = { tin: 3, brass: 0, copper: 1 }
    expect(toGrowingPaths(t)).toBe(4_500)
    expect(t.cans).toBeUndefined()
  })

  it('more bees fly different paths at the same time', () => {
    const s = field({ 25: ['dog-rose', true], 23: ['red-tulip', true] })
    s.hives = [newHive(24, 'right')]
    const h = hive(s)
    s.honey = 10_000
    teach(s, 24, 'more-bees')
    s.honey = 0
    expect(h.bees.map((b) => b.path)).toEqual([[25], [31]]) // a new bee flies the next way round
    expect(setBeePath(s, 24, 1, [23]).ok).toBe(true)
    tick(s, BEE_LEG_SECONDS, Infinity, noLuck)
    expect(h.bees.map(carry)).toEqual(['dog-rose', 'red-tulip'])
    tick(s, 3 * BEE_LEG_SECONDS, Infinity, noLuck) // two trips each, home with pollen; the second finds the flower refilling
    expect(s.honey).toBeCloseTo(plotNectar(s)[25] + plotNectar(s)[23])
  })

  it('quick wings fly faster; every flower rests the same short while after seeding', () => {
    const s = pathField({ 23: ['red-tulip', true], 24: ['red-tulip', true] })
    const h = hive(s)
    h.skills = { 'worker-bee': 1, 'longer-paths': 1, 'more-bees': 1 }
    resetBees(h)
    h.bees[1].asleep = true // only the first bee in this test
    s.honey = 5000
    expect(teach(s, 22, 'quick-wings').ok).toBe(true)
    expect(bee(s).left).toBe(BEE_LEG_SECONDS) // the leg under way finishes as it was
    h.skills.seeding = 1
    leg(s)
    leg(s) // the first leg is the old length, the second a quicker one: the cross happened a little before
    expect(s.plots[24]!.resting).toBeCloseTo(seedRestOf('red-tulip') - (BEE_LEG_SECONDS - BEE_LEG_SECONDS / 1.25))
    expect(seedOff(s, 24)).toBeDefined()
  })

  it('old saves get back the honey paid for the removed Gatherer skill', () => {
    const s = pathField({ 24: ['red-tulip', true] }) as unknown as OldState
    const h = s.hives[0]
    s.honey = 10
    h.skills = { 'quick-ripening': 1, gatherer: 1 }
    ;(s.plots[24] as { pod?: unknown }).pod = { species: 'red-tulip', label: 'x', left: 0, gather: true }
    expect(refundRemovedHiveSkills(s)).toBe(150)
    expect(s.honey).toBe(160)
    expect(h.skills).toEqual({ 'quick-ripening': 1 })
    expect((s.plots[24] as { pod?: unknown }).pod).toEqual({ species: 'red-tulip', label: 'x', left: 0 })
    expect(refundRemovedHiveSkills(s)).toBe(0) // only once
  })
})

describe('hives', () => {
  it('every hive sends its own bees, and all their honey goes into the one jar', () => {
    const s = field({ 23: ['dog-rose', true], 25: ['red-tulip', true] })
    s.hives = [newHive(22, 'right'), newHive(26, 'left')]
    tick(s, 4 * BEE_LEG_SECONDS, Infinity, noLuck) // two round trips each; the second finds the flower refilling
    expect(s.honey).toBeCloseTo(plotNectar(s)[23] + plotNectar(s)[25])
  })
})

describe('numbers', () => {
  it('higher tiers take longer, pay more and make more honey, within each family', () => {
    for (const f of FAMILIES) {
      const list = speciesIn(f.id).sort((a, b) => a.tier - b.tier)
      for (let i = 1; i < list.length; i++) {
        if (list[i].tier === list[i - 1].tier) continue
        expect(growthNeeded(list[i].id)).toBeGreaterThan(growthNeeded(list[i - 1].id))
        expect(flowerValue(list[i].id)).toBeGreaterThan(flowerValue(list[i - 1].id))
        expect(honeyPerSecond(list[i].id)).toBeGreaterThan(honeyPerSecond(list[i - 1].id))
      }
    }
  })

  it('daisies are quick and cheap, roses slow and dear', () => {
    expect(growthNeeded('common-daisy')).toBeLessThan(growthNeeded('red-tulip'))
    expect(growthNeeded('red-tulip')).toBeLessThan(growthNeeded('dog-rose'))
    expect(flowerValue('common-daisy')).toBeLessThan(flowerValue('red-tulip'))
    expect(flowerValue('red-tulip')).toBeLessThan(flowerValue('dog-rose'))
  })

  it('formats long countdowns', () => {
    expect(formatDuration(9)).toBe('9s')
    expect(formatDuration(270)).toBe('4m 30s')
    expect(formatDuration(3600)).toBe('1h')
    expect(formatDuration(86400 + 7200)).toBe('1d 2h')
    const year = 365 * 86400
    expect(formatDuration(year - 3600)).toBe('364d 23h')
    expect(formatDuration(12 * year + 40 * 86400)).toBe('12y 40d')
    expect(formatDuration(100 * year)).toBe('1 century')
    expect(formatDuration(425 * year)).toBe('4.2 centuries')
    expect(formatDuration(999 * year)).toBe('9.9 centuries')
    expect(formatDuration(1000 * year)).toBe('1 millennium')
    expect(formatDuration(35_700 * year)).toBe('35 millennia')
    expect(formatDuration(2.4e6 * year)).toBe('2.40M years')
  })
})

describe('field', () => {
  it('every patch is open from the start: bees, not clearing, limit the space', () => {
    const s = newGame()
    s.seeds = [0, 6, 42, 48].map((i) => ({ id: 100 + i, species: 'common-daisy' as SpeciesId, label: 'x' }))
    for (const i of [0, 6, 42, 48]) expect(plant(s, 100 + i, i).ok).toBe(true) // the four corners
    expect(orthogonalNeighbors(24).sort((a, b) => a - b)).toEqual([17, 23, 25, 31])
  })
})

describe('digging up', () => {
  it('with Last bloom, a grown flower pulled up bursts into pollen to catch; a sprout gives none', () => {
    for (const rank of [1, 5]) {
      const s = field({ 24: 'red-rose', 25: ['gerbera', true] })
      s.hives = [newHive(CENTRE === 24 ? 0 : CENTRE, 'right')]
      hive(s).skills['wild-seeds'] = 1
      hive(s).skills['last-bloom'] = rank
      s.honey = 5
      s.puffs = [{ id: 900, from: [0, 0], to: [1, 1], age: 0, honey: 1 }] // another puff, left alone
      const full = pollenWorth(s, 25)
      expect(full).toBeGreaterThan(0)
      const worth = pullWorth(s, 25)
      expect(worth).toBeCloseTo(full * LAST_BLOOM[rank - 1])
      expect(pullWorth(s, 24)).toBe(0)
      expect(digUp(s, 24).ok).toBe(true)
      expect(s.puffs).toHaveLength(1)
      expect(digUp(s, 25).ok).toBe(true)
      expect(s.plots[25]).toBeNull()
      const bits = s.puffs.filter((p) => p.kind === 'bit')
      expect(bits).toHaveLength(BURST_PIECES)
      expect(bits.reduce((a, p) => a + p.honey, 0)).toBeCloseTo(worth)
      expect(s.puffs.some((p) => p.id === 900)).toBe(true)
      expect(s.honey).toBe(5) // it has to be caught
      expect(catchPuff(s, bits[0].id).ok).toBe(true)
      expect(s.honey).toBeCloseTo(5 + worth / BURST_PIECES)
    }
  })

  it('Make room: a flower pulled up fills its neighbours of its level or lower, and pollinates its family', () => {
    for (const rank of [0, 1, 2]) {
      // Round patch 25 (a Gerbera): beside it 18, 24, 26, 32; on its corners 17, 19, 31, 33.
      const s = field({ 25: ['gerbera', true], 26: ['common-daisy', true], 18: ['shasta-daisy', true], 32: ['dog-rose', true], 33: ['common-daisy', true] })
      s.hives = [newHive(0, 'right')]
      hive(s).skills = { 'worker-bee': 1, seeding: 1, ...(rank ? { 'make-room': rank } : {}) }
      for (const i of [18, 26, 32, 33]) s.plots[i]!.idle = 0
      s.puffs = []
      expect(digUp(s, 25, noLuck).ok).toBe(true)
      const full = (i: number) => s.plots[i]!.idle! >= plotFill(s, i)
      expect([26, 18, 32, 33].map(full), `rank ${rank}`).toEqual([rank > 0, false, false, rank > 1]) // the Shasta and the rose are above its level
      // Daisies let a seed go, crossed with it; the rose is another family, and above its level.
      const seeds = s.puffs.filter((p) => p.seed)
      expect(seeds.map((p) => p.at).sort()).toEqual([[], [18, 26], [18, 26, 33]][rank])
      for (const p of seeds) expect(p.parents).toContain('gerbera')
    }
    // Without Seeding they only fill, and a sprout showers nothing.
    const s = field({ 25: 'gerbera', 26: ['common-daisy', true] })
    s.hives = [newHive(0, 'right')]
    hive(s).skills['make-room'] = 1
    s.plots[26]!.idle = 0
    digUp(s, 25, noLuck)
    expect(s.plots[26]!.idle).toBe(0)
    s.plots[25] = { id: 99, species: 'gerbera', growth: 1e12 }
    digUp(s, 25, noLuck)
    expect(s.plots[26]!.idle).toBeGreaterThan(0)
    expect(s.puffs.some((p) => p.seed)).toBe(false)
  })

  it('starting over leaves nothing of the old garden, and beds found before their chapter are forgotten', () => {
    const s = newGame()
    s.beds = ['daisy']
    s.shimmer = 5
    s.rumbles = 3
    s.paused = true
    startOver(s)
    expect(Object.keys(s).sort()).toEqual(Object.keys(newGame()).sort())
    s.beds = ['daisy']
    forgetLostBeds(s)
    expect(s.beds).toBeUndefined()
    s.beds = ['daisy']
    s.codex = SPECIES.map((x) => x.id)
    forgetLostBeds(s)
    expect(s.beds).toEqual(['daisy'])
  })

  it('pulls up any flower for good, for nothing without Last bloom', () => {
    const s = field({ 24: 'red-rose', 25: ['dog-rose', true], 23: ['red-tulip', true] })
    s.honey = 5
    expect(digUp(s, 24)).toMatchObject({ ok: true, message: 'Pulled up the rose sprout.' })
    expect(s.plots[24]).toBeNull()
    expect(digUp(s, 24).ok).toBe(false) // nothing there
    expect(digUp(s, 23)).toMatchObject({ ok: true, message: 'Pulled up the Red Tulip.' }) // grown too
    expect(s.honey).toBe(5) // nothing paid back
    // A flower growing back after giving a seed can be pulled up too.
    s.plots[25] = { ...s.plots[25]!, growth: 0, regrowing: true }
    expect(digUp(s, 25)).toMatchObject({ ok: true, message: 'Pulled up the Dog Rose.' })
  })
})

describe('moving flowers', () => {
  it('replants onto an empty cleared patch keeping growth, or swaps', () => {
    const s = garden()
    s.plots[23] = { id: 1, species: 'dog-rose', growth: 4 }
    expect(moveFlower(s, 23, 25).ok).toBe(true)
    expect(s.plots[25]).toEqual({ id: 1, species: 'dog-rose', growth: 4 })
    s.plots[24] = { id: 2, species: 'red-tulip', growth: 7 }
    expect(moveFlower(s, 25, 24).ok).toBe(true)
    expect(s.plots[24]!.id).toBe(1)
    expect(s.plots[25]!.id).toBe(2)
    expect(moveFlower(s, 23, 25).ok).toBe(false) // nothing there
  })
})

describe('seeds', () => {
  it('a seed can be thrown away, for nothing', () => {
    const s = garden()
    const seed = { id: 1, species: 'common-daisy' as const, label: 'Common Daisy seed' }
    s.seeds = [seed]
    expect(discardSeed(s, seed.id).ok).toBe(true)
    expect(s.seeds.some((x) => x.id === seed.id)).toBe(false)
    expect(discardSeed(s, seed.id).ok).toBe(false)
  })
})

describe('new families', () => {
  it('the next family drifts in only once every flower of the chapter before is found', () => {
    const s = newGame()
    hive(s).skills['wild-seeds'] = 1
    s.nextPuff = Infinity
    expect(seedFamilies(s)).toEqual(['daisy'])
    expect(newFamilyChance(s)).toEqual({ family: 'tulip', chance: 0 })
    // All but one, the Epic and the Legendary too: still only daisies, however lucky.
    s.codex = SPECIES.filter((x) => x.family === 'daisy' && x.id !== 'gerbera').map((x) => x.id)
    expect(newFamilyChance(s)).toEqual({ family: 'tulip', chance: 0 })
    for (const roll of [luck, noLuck]) {
      s.puffs = []
      s.nextSeed = 0.5
      tick(s, 1, Infinity, roll)
      expect(s.puffs.at(-1)!.seed).toBe('common-daisy')
    }
    // Nor with a flower of it grown early: its chapter is not open yet.
    s.codex.push('red-tulip')
    expect(seedFamilies(s)).toEqual(['daisy'])
    expect(newFamilyChance(s)!.chance).toBe(0)
    // The whole chapter found: the next seed is a tulip for certain, until one is on its way to bloom.
    s.codex = SPECIES.filter((x) => x.family === 'daisy').map((x) => x.id)
    s.puffs = []
    expect(newFamilyChance(s)).toEqual({ family: 'tulip', chance: 1 })
    s.nextSeed = 0.5
    tick(s, 1, Infinity, noLuck)
    expect(s.puffs.at(-1)!.seed).toBe('red-tulip')
    expect(seedUseful(s, s.puffs.at(-1)!)).toBe(true)
    expect(newFamilyChance(s)!.chance).toBeLessThan(1) // one is drifting
    s.puffs = []
    expect(newFamilyChance(s)!.chance).toBe(1) // missed: the next is a tulip again
    s.seeds = [{ id: 901, species: 'red-tulip', label: 'Unknown seed' }]
    expect(newFamilyChance(s)!.chance).toBeLessThan(1)
    s.seeds = []
    s.plots[0] = { id: 902, species: 'red-tulip', growth: 0 }
    expect(newFamilyChance(s)!.chance).toBeLessThan(1)
    s.plots[0] = null
    // Once a tulip has bloomed, tulips drift in like daisies, and roses wait for the last tulip.
    s.codex.push('red-tulip')
    expect(seedFamilies(s)).toEqual(['daisy', 'tulip'])
    expect(newFamilyChance(s)).toEqual({ family: 'rose', chance: 0 })
    s.codex.push('rembrandt-tulip', 'zomerschoon', 'bizarre-tulip', 'viceroy-tulip') // the Epic doesn't open them
    expect(newFamilyChance(s)).toEqual({ family: 'rose', chance: 0 })
    s.codex.push('semper-augustus')
    expect(newFamilyChance(s)).toEqual({ family: 'rose', chance: 1 })
    for (const f of FAMILIES) expect(wildSeeds(f.id).every((x) => SPECIES.find((y) => y.id === x)!.tier === 1)).toBe(true)
  })
})

describe('bees', () => {
  it('a bee put to sleep stays home: no visits, no honey, no seeds sown, until woken', () => {
    const s = pathField({ 23: ['oxeye-daisy', true] })
    const h = hive(s)
    expect(setBeeAsleep(s, 22, 0, true).ok).toBe(true)
    expect(setBeeAsleep(s, 22, 0, true).ok).toBe(false)
    expect(beeHoneyPerMinute(s, h, bee(s))).toBe(0)
    tick(s, 200, Infinity, noLuck)
    expect(s.honey).toBe(0)
    expect(setBeeAsleep(s, 22, 0, false).ok).toBe(true)
    tick(s, 4 * BEE_LEG_SECONDS, Infinity, noLuck)
    expect(s.honey).toBeGreaterThan(0)
    expect(setBeeAsleep(s, 22, 5, true).ok).toBe(false) // no such bee
  })

  it('the hive\'s bees evolve into each next species as cells out on the Bees spoke', () => {
    const s = pathField({ 23: ['red-tulip', true] })
    const h = hive(s)
    expect(beeSpecies(h).id).toBe('honeybee')
    expect(learnHiveSkill(s, 22, 'bumblebee').ok).toBe(false) // More bees and Quick wings first
    expect(teach(s, 22, 'quick-wings').ok).toBe(true)
    const before = hiveHoneyPerMinute(s, h)
    expect(teach(s, 22, 'bumblebee').ok).toBe(true)
    expect(beeSpecies(h).id).toBe('bumblebee')
    expect(skillPrice(hiveSkill('bumblebee'), 0)).toBe(PRICE_BASE * PRICE_RING ** 2) // ring 3
    expect(hiveHoneyPerMinute(s, h)).toBeCloseTo(before * BEE_SPECIES[1].honey, 0)
    expect(learnHiveSkill(s, 22, 'carpenter-bee').ok).toBe(false) // Mason bees come first
    // Each species is at least as good as the last in every stat.
    for (let k = 1; k < BEE_SPECIES.length; k++) {
      const [a, b] = [BEE_SPECIES[k - 1], BEE_SPECIES[k]]
      expect(hiveSkill(b.id as HiveSkillId).ring).toBe(k + 3) // further out the spoke, dearer
      for (const stat of ['speed', 'tending', 'honey', 'bees', 'reach'] as const) expect(b[stat]).toBeGreaterThanOrEqual(a[stat])
    }
    // The Mason bee's paths take one patch more.
    const most = pathMax(h)
    h.skills['mason-bee'] = 1
    expect(pathMax(h)).toBe(most + 1)
  })

  it('the bag holds SEED_BAG_SIZE seeds, whatever the hive learns', () => {
    const s = garden()
    expect(bagSize(s)).toBe(SEED_BAG_SIZE)
    fillBag(s)
    expect(bagFull(s)).toBe(true)
  })
})

describe('honey shapes', () => {
  const at = (r: number, c: number) => r * FIELD_SIDE + c

  it('every family has a shape that fits the field', () => {
    for (const f of FAMILIES) {
      const cells = FAMILY_SHAPE[f.id].cells
      expect(SHAPE_BONUS[cells.length]).toBeGreaterThan(1)
      for (const [r, c] of cells) expect(r < 5 && c < 5).toBe(true)
    }
  })

  it('each family\'s bed is a tetris shape: daisies L, tulips T, roses S, irises O, lilies I, orchids J', () => {
    expect(Object.fromEntries(FAMILIES.map((f) => [f.id, FAMILY_SHAPE[f.id].id]))).toEqual({ daisy: 'l', tulip: 't-down', rose: 's-h', iris: 'o', lily: 'i-h', bell: 'z-h', orchid: 'j' })
    const s = field({
      // An L of daisies down the left edge.
      [at(0, 0)]: ['common-daisy', true], [at(1, 0)]: ['oxeye-daisy', true], [at(2, 0)]: ['gerbera', true], [at(2, 1)]: ['common-daisy', true],
      // A T of tulips at the top right.
      [at(0, 4)]: ['red-tulip', true], [at(0, 5)]: ['red-tulip', true], [at(0, 6)]: ['red-tulip', true], [at(1, 5)]: ['red-tulip', true],
      // An S of roses in the middle.
      [at(3, 3)]: ['dog-rose', true], [at(3, 4)]: ['red-rose', true], [at(4, 2)]: ['dog-rose', true], [at(4, 3)]: ['white-rose', true],
      // An I of lilies along the bottom.
      [at(6, 0)]: ['madonna-lily', true], [at(6, 1)]: ['tiger-lily', true], [at(6, 2)]: ['madonna-lily', true], [at(6, 3)]: ['easter-lily', true],
    })
    const m = honeyMultipliers(s)
    for (const [r, c] of [[0, 0], [1, 0], [2, 0], [2, 1], [0, 4], [0, 5], [0, 6], [1, 5], [3, 3], [3, 4], [4, 2], [4, 3], [6, 0], [6, 1], [6, 2], [6, 3]]) {
      expect(m[at(r, c)]).toBe(SHAPE_BONUS[4])
    }
    // Three of a row, or a square, is no bed now.
    const t = field({ [at(0, 0)]: ['common-daisy', true], [at(0, 1)]: ['common-daisy', true], [at(0, 2)]: ['common-daisy', true] })
    expect(honeyMultipliers(t)[at(0, 0)]).toBe(1)
    const u = field({ [at(2, 0)]: ['red-tulip', true], [at(2, 1)]: ['red-tulip', true], [at(3, 0)]: ['red-tulip', true], [at(3, 1)]: ['red-tulip', true] })
    expect(honeyMultipliers(u)[at(2, 0)]).toBe(1)
    // Nor is a shape turned round: an S lying the other way (a Z) gives nothing.
    const z = field({ [at(3, 2)]: ['dog-rose', true], [at(3, 3)]: ['dog-rose', true], [at(4, 3)]: ['dog-rose', true], [at(4, 4)]: ['dog-rose', true] })
    expect(honeyMultipliers(z)[at(3, 3)]).toBe(1)
  })

  it('needs the same family, all grown, in the exact orientation', () => {
    expect(honeyMultipliers(field({ 22: ['dog-rose', true], 23: ['red-tulip', true] }))[10]).toBe(1)
    expect(honeyMultipliers(field({ 22: ['dog-rose', true], 23: 'dog-rose' }))[10]).toBe(1)
    expect(honeyMultipliers(field({ 22: ['dog-rose', true], 29: ['dog-rose', true] }))[10]).toBe(1)
  })
})

describe('pollen', () => {
  it('wild pollen blows across the field; a click catches it as honey, and it fades if missed', () => {
    const s = newGame()
    s.nextSeed = Infinity
    s.nextPuff = 0.5
    tick(s, 1, Infinity, () => 0.04) // low rolls: in from the left, but not golden (that takes under 1/30)
    expect(s.puffs).toHaveLength(1)
    const p = s.puffs[0]
    expect(p.golden).toBeUndefined()
    expect([p.from[0], p.to[0], p.honey]).toEqual([-1.5, FIELD_SIDE - 1, WILD_PUFF_HONEY]) // from out in the meadow to the last patch across
    expect(p.age).toBeCloseTo(0.5)
    expect(puffSpot(p)[0]).toBeCloseTo(-1.5 + (FIELD_SIDE + 2) * (0.5 / PUFF_SECONDS))
    expect(s.nextPuff).toBeCloseTo(WILD_PUFF_SECONDS - 0.5) // the next comes WILD_PUFF_SECONDS after it
    // Out in the meadow it fades in and can't be caught yet; over the fence it can.
    expect(puffShown(p)).toBeGreaterThan(0)
    expect(puffShown(p)).toBeLessThan(1)
    expect(catchPuff(s, p.id).ok).toBe(false)
    tick(s, WILD_PUFF_SECONDS - 0.5, Infinity, () => 0.5)
    expect(s.puffs).toHaveLength(2) // more blow in meanwhile
    expect(puffShown(p)).toBe(1)
    expect(catchPuff(s, p.id).ok).toBe(true)
    expect(s.honey).toBe(WILD_PUFF_HONEY)
    expect(s.hives[0].made).toBe(WILD_PUFF_HONEY) // it counts toward evolving
    expect(catchPuff(s, p.id).ok).toBe(false) // already caught
    // Never more than WILD_PUFFS_AT_ONCE drifting: missed, they fade.
    let most = 0
    for (let k = 0; k < 400; k++) {
      tick(s, 0.1, Infinity, () => 0.5)
      most = Math.max(most, s.puffs.length)
    }
    expect(most).toBe(WILD_PUFFS_AT_ONCE)
    // Hours offline leave at most WILD_PUFFS_AT_ONCE drifting.
    tick(s, 3600, Infinity, () => 0.5)
    expect(s.puffs.length).toBeLessThanOrEqual(WILD_PUFFS_AT_ONCE)
    expect(s.puffs.every((x) => x.age < PUFF_SECONDS)).toBe(true)
  })

  it('a golden puff is worth GOLDEN_HONEY', () => {
    const s = pathField({ 23: ['red-tulip', true] })
    s.puffs = [{ id: 500, from: [0, 0], to: [1, 1], age: 0, honey: 1, golden: true }]
    expect(catchPuff(s, 500).ok).toBe(true)
    expect(s.honey).toBe(GOLDEN_HONEY)
  })

  it('a flower fills, then waits full for a bee; left long enough, the wind loosens its pollen', () => {
    const s = pathField({ 23: ['red-tulip', true], 10: ['red-tulip', true] })
    s.plots[10]!.idle = 0
    expect(pollenReady(s.plots[10]!)).toBe(false) // just emptied: filling
    tick(s, FILL_SECONDS - 1, Infinity, noLuck)
    expect(pollenReady(s.plots[10]!)).toBe(false)
    tick(s, 2, Infinity, noLuck)
    expect(pollenReady(s.plots[10]!)).toBe(true) // full, and waiting
    const worth = pollenWorth(s, 10)
    const full = plotFill(s, 10) // a tulip fills in twice a daisy's time
    s.plots[10]!.idle = full
    tick(s, WIND_SECONDS - 1, Infinity, noLuck)
    expect(pollenReady(s.plots[10]!, 0, full)).toBe(true) // still waiting
    expect(s.puffs.filter((p) => p.at === 10)).toHaveLength(0)
    tick(s, 2, Infinity, noLuck)
    const blown = s.puffs.filter((p) => p.at === 10)
    expect(blown).toHaveLength(1) // the wind took it: a puff for you to catch, worth less than a bee brings
    expect(blown[0].honey).toBeCloseTo(worth * WIND_SHARE)
    expect(pollenReady(s.plots[10]!, 0, full)).toBe(false) // filling again
    // A flower that has just bloomed fills first.
    const t = field({ 30: 'common-daisy' })
    tick(t, plotTimeToBloom(t, 30) + FILL_SECONDS / 2, 0, noLuck)
    expect(inBloom(t.plots[30])).toBe(true)
    expect(pollenReady(t.plots[30]!)).toBe(false)
  })

  it('Knock loose: as a bee takes a flower\'s pollen it may shake some loose as a puff, on top; Heavy knocks make it worth more', () => {
    const s = pathField({ 23: ['oxeye-daisy', true] })
    s.nextPuff = Infinity
    s.nextSeed = Infinity
    leg(s)
    expect(s.puffs).toHaveLength(0) // not without the skill
    const worth = pollenWorth(s, 23)
    s.plots[23]!.idle = FILL_SECONDS
    expect(learnHiveSkill(s, 22, 'sweet-visits').ok).toBe(false) // Knock loose comes first on the Pollen spoke
    expect(teach(s, 22, 'knock-loose').ok).toBe(true)
    for (let k = 0; k < 8; k++) leg(s, () => 0.9) // unlucky rolls knock nothing loose
    expect(s.puffs.filter((p) => p.at === 23)).toHaveLength(0)
    for (let k = 0; k < 8 && !s.puffs.some((p) => p.at === 23); k++) leg(s, () => KNOCK_CHANCE[1] / 2) // a lucky one does
    const off = s.puffs.filter((p) => p.at === 23)
    expect(off).toHaveLength(1)
    expect(off[0].honey).toBeCloseTo(worth * KNOCK_WORTH[0])
    // Heavy knocks make it worth more.
    expect(teach(s, 22, 'knock-worth').ok).toBe(true)
    expect(knockWorth(hive(s))).toBe(KNOCK_WORTH[1])
  })

  it('a bee only takes pollen that has filled: it empties a flower on the first visit after it is full', () => {
    const s = pathField({ 23: ['oxeye-daisy', true] })
    s.hives[0].skills = { 'worker-bee': 1 } // one patch: 23 and home, a visit every 2 legs
    resetBees(s.hives[0])
    const every = 2 * BEE_LEG_SECONDS
    const emptied = every * Math.ceil(flowerFill(hive(s), 'oxeye-daisy') / every) // seconds between takes
    expect(emptied).toBeGreaterThan(every) // it fills slower than the bee comes back
    tick(s, 20 * emptied, Infinity, noLuck)
    expect(s.honey / plotNectar(s)[23]).toBeCloseTo(20, -0.5)
    expect(beeHoneyPerMinute(s, s.hives[0], bee(s))).toBeCloseTo((plotNectar(s)[23] * 60) / emptied)
  })

  it('a flower fills more slowly the higher its level; Buzzing visits cut the wait; the panel shows it', () => {
    expect(flowerFill(undefined, 'common-daisy')).toBe(FILL_SECONDS)
    expect(flowerFill(undefined, 'oxeye-daisy')).toBe(FILL_SECONDS * FILL_STEP)
    expect(flowerFill(undefined, 'semper-augustus')).toBeLessThan(3 * flowerFill(undefined, 'crown-daisy'))
    const s = pathField({ 23: ['common-daisy', true] })
    s.plots[23]!.idle = 1
    expect(pollenIn(s, 23)).toBe(FILL_SECONDS - 1)
    hive(s).skills.buzzing = 2
    hive(s).bees[0].left = 0.001
    tick(s, 0.001, Infinity, noLuck) // the bee reaches 23 while it fills
    expect(pollenIn(s, 23)).toBeCloseTo((FILL_SECONDS - 1) * (1 - BUZZ[2]), 1)
    // Quick fill only speeds flowers some bee flies over.
    hive(s).skills['quick-fill'] = 1
    s.plots[40] = { id: 99, species: 'common-daisy', growth: 1e9, idle: 0 }
    expect(plotFill(s, 23)).toBeCloseTo(FILL_SECONDS * QUICK_FILL)
    expect(plotFill(s, 40)).toBe(FILL_SECONDS)
    expect(carry(bee(s))).toBeNull() // nothing to pick up while filling
  })

  it('paused, the garden stands still: nothing grows, fills, drifts or flies, and pollen can\'t be caught', () => {
    const s = pathField({ 23: ['red-tulip', true], 26: ['common-daisy', false] })
    s.puffs = [{ id: 500, from: [3, 3], to: [4, 3], age: 1, honey: 4 }]
    const before = JSON.stringify(s)
    expect(setPaused(s, true).ok).toBe(true)
    expect(setPaused(s, true).ok).toBe(false)
    tick(s, 600, Infinity, noLuck)
    expect(catchPuff(s, 500).ok).toBe(false)
    delete s.paused
    expect(JSON.stringify(s)).toBe(before) // not a thing changed
    s.paused = true
    expect(moveFlower(s, 26, 30).ok).toBe(true) // planning still works
    expect(setPaused(s, false).ok).toBe(true)
    expect(s.paused).toBeUndefined()
    tick(s, 1, Infinity, noLuck)
    expect(s.puffs[0].age).toBeCloseTo(2) // and on it goes
    expect(catchPuff(s, 500).ok).toBe(true)
  })

  it('bees flying their paths leave drifting pollen alone: catching it is for you and gatherers', () => {
    const s = pathField({})
    hive(s).bees[0].left = 0.01 // about to reach 23 (row 3, column 2)
    s.puffs = [{ id: 500, from: [2, 3.5], to: [2, 3.5], age: 0, honey: 4 }]
    tick(s, 0.02, Infinity, noLuck)
    expect(s.honey).toBe(0)
    expect(s.puffs).toHaveLength(1)
  })

  /** A field with no wind, and the hive's skills as given (on top of its bee). */
  const still = (skills: Partial<Record<HiveSkillId, number>>) => {
    const s = pathField({})
    Object.assign(hive(s).skills, skills)
    s.nextPuff = Infinity
    s.nextSeed = Infinity
    return s
  }
  const run = (s: GameState, seconds: number) => {
    for (let t = 0; t < seconds; t += 0.1) tick(s, 0.1, Infinity, noLuck)
  }

  it('a first gatherer outflies drifting pollen, even pollen blowing away from it; Gatherer wings make it faster', () => {
    // Wild pollen blowing across the field, away from the hive (on patch 22: column 1, row 3).
    const away = (): Puff => ({ id: 500, from: [1.5, 3], to: [FIELD_SIDE + 0.5, 3], age: 0, honey: 10 })
    const s = still({ gatherers: 1 })
    s.puffs = [away()]
    const drift = (FIELD_SIDE + 0.5 - 1.5) / PUFF_SECONDS
    expect(GATHERER_SPEED[0]).toBeGreaterThan(2 * drift)
    run(s, 3)
    expect(s.puffs).toHaveLength(0) // caught
    run(s, 3)
    expect(s.honey).toBe(10) // and brought home: full, it flies straight back
    // Faster with wings: caught sooner.
    const t = still({ gatherers: 1, 'gatherer-wings': 3 })
    t.puffs = [away()]
    run(t, 1)
    expect(t.puffs).toHaveLength(0)
    // It leaves alone pollen it could never reach before it is gone.
    const u = still({ gatherers: 1 })
    u.puffs = [{ ...away(), from: [6, 6], to: [6.2, 6], age: PUFF_SECONDS - 0.5 }]
    run(u, 0.3)
    expect(hive(u).gatherers![0].target).toBeUndefined()
  })

  it('pollen weighs about its flower\'s level', () => {
    const w = (honey: number) => puffWeight({ id: 1, from: [0, 0], to: [0, 0], age: 0, honey })
    expect([w(1), w(2), w(19), w(20), w(200), w(2000)]).toEqual([1, 1, 1, 2, 3, 4])
  })

  it('gatherer bees fly out for any pollen and bring it home once their basket is full, always at the same speed', () => {
    const s = still({ gatherers: 1 })
    s.puffs = [{ id: 500, from: [3, 1], to: [3, 1], age: 0, honey: 10, life: 60 }] // a basketful, two patches up and across
    run(s, 0.5)
    const g = hive(s).gatherers!
    expect(g).toHaveLength(1)
    expect(g[0].target).toBe(500)
    expect(g[0].y).toBeLessThan(3)
    run(s, 1.5)
    expect(s.puffs).toEqual([]) // caught: one fills its basket, so it goes home
    expect(s.honey).toBe(0)
    run(s, 2)
    expect(s.honey).toBe(10) // home with it
    expect(hive(s).gatherers![0].rest).toBeGreaterThan(GATHERER_REST - 2) // and resting in the hive
    expect(gathererRest(hive(s))).toBe(GATHERER_REST)
    expect(gathererRest({ skills: { 'gatherer-rest': 2 } })).toBe(GATHERER_REST - QUICK_REST[0] - QUICK_REST[1]) // each cell cuts its seconds
  })

  it('gatherers only fly to pollen they can still carry: the richest of it, as it stands at each moment', () => {
    const lying = (id: number, at: [number, number], honey: number): Puff =>
      ({ id, from: [...at], to: [...at], age: 0, honey, life: 600 })
    // Too much for its basket (10): it stays home.
    const s = still({ gatherers: 1 })
    s.puffs = [lying(501, [2, 3], 25), lying(502, [3, 3], 11)]
    run(s, 10)
    expect(hive(s).gatherers![0]).toMatchObject({ x: 1, y: 3, load: [] })
    expect(hive(s).gatherers![0].target).toBeUndefined()
    expect(s.puffs).toHaveLength(2)
    // The richest it can carry, past the one it can't; and it turns round when richer pollen appears.
    s.puffs.push(lying(503, [6, 0], 3))
    run(s, 0.3)
    expect(hive(s).gatherers![0].target).toBe(503)
    s.puffs.push(lying(504, [1, 6], 6))
    run(s, 0.1)
    expect(hive(s).gatherers![0].target).toBe(504)
    // Holding 6, it has room for 4: it passes by the 5 for the 3, then goes home to empty its basket for it.
    s.puffs.push(lying(505, [2, 6], 5))
    run(s, 2)
    expect(hive(s).gatherers![0]).toMatchObject({ load: [6], target: 503 })
    run(s, 5)
    expect(hive(s).gatherers![0]).toMatchObject({ load: [9], homing: true })
    run(s, 4)
    expect(s.honey).toBe(9)
    run(s, 6)
    expect(hive(s).gatherers![0].load).toEqual([5])
    expect(s.puffs.map((p) => p.id)).toEqual([501, 502])
    // A bigger basket takes the big one too.
    const t = still({ gatherers: 1, 'gatherer-baskets': 1 })
    t.puffs = [lying(501, [2, 3], 25)]
    run(t, 2)
    expect(hive(t).gatherers![0].load).toEqual([25])
  })

  it('gatherers fetch the pollen a bee knocks loose and the pollen of a pulled-up flower', () => {
    const tens = { gatherers: 1, 'gatherer-baskets': 1 } as const
    // Knocked loose as a bee takes a flower's pollen.
    const s = pathField({ 23: ['common-daisy', true] })
    Object.assign(hive(s).skills, tens, { 'knock-loose': 1 })
    s.nextPuff = s.nextSeed = Infinity
    for (let t = 0; t < 30 && !s.puffs.length; t += 0.1) tick(s, 0.1, Infinity, () => 0)
    const knocked = s.puffs[0]
    expect(knocked).toMatchObject({ at: 23 })
    hive(s).bees[0].asleep = true
    run(s, 4)
    expect(s.puffs.map((p) => p.id)).not.toContain(knocked.id)
    expect(hive(s).gatherers![0].load[0]).toBeGreaterThanOrEqual(puffHoney(s, knocked) - 1e-9)
    // Pulled up: all five bits.
    const u = still({ ...tens, 'last-bloom': 1 })
    u.plots[24] = { id: 1, species: 'common-daisy', growth: growthNeeded('common-daisy') }
    const worth = pullWorth(u, 24)
    expect(worth).toBeGreaterThan(0)
    digUp(u, 24, noLuck)
    expect(u.puffs).toHaveLength(BURST_PIECES)
    run(u, 8)
    expect(u.puffs).toEqual([])
    expect(hive(u).gatherers![0].load[0]).toBeCloseTo(worth)
  })

  it('a gatherer with room in its basket keeps catching until it is nearly full, and never waits long', () => {
    const s = still({ gatherers: 1 })
    expect(gathererCarry(hive(s))).toBe(10)
    s.puffs = [{ id: 600, from: [3, 1], to: [3, 1], age: 0, honey: 4, life: 600 }]
    run(s, 6)
    expect(s.honey).toBe(0)
    expect(hive(s).gatherers![0].load).toEqual([4])
    // With nothing more to catch it waits a little, then brings home what it has.
    run(s, GATHERER_WAIT + 3)
    expect(s.honey).toBe(4)
    run(s, GATHERER_REST)
    s.honey = 0
    s.puffs = [{ id: 603, from: [3, 1], to: [3, 1], age: 0, honey: 4, life: 600 }]
    run(s, 1.8)
    for (const [id, at] of [[601, [5, 5]], [602, [0, 0]]] as const) {
      s.puffs.push({ id, from: [...at], to: [...at], age: 0, honey: 4, life: 600 })
      run(s, 3.2)
    }
    run(s, 8)
    // The last puff didn't fit beside the two it held: it emptied its basket first.
    expect(s.honey).toBe(8)
    expect(s.puffs).toEqual([])
    run(s, 10)
    expect(s.honey).toBe(12)
    // Crumbs drifting by don't keep it out, nor does pollen too big for any basket; and nine tenths full is full.
    const lying = (id: number, at: [number, number], honey: number): Puff => ({ id, from: [...at], to: [...at], age: 0, honey, life: 600 })
    const t = still({ gatherers: 1, 'gatherer-baskets': 1 })
    t.puffs = [lying(700, [3, 3], 50), lying(701, [5, 5], 5000)]
    for (let k = 0; k < 8 && !t.honey; k++) {
      run(t, 3)
      t.puffs.push(lying(710 + k, [3, 2 + (k % 2)], 1))
    }
    expect(t.honey).toBeGreaterThanOrEqual(50)
    const u = still({ gatherers: 1, 'gatherer-baskets': 1 })
    u.puffs = [lying(700, [2, 3], 100 * GATHERER_FULL)]
    run(u, 1)
    expect(hive(u).gatherers![0].homing).toBe(true)
  })

  it('the hive pulls pollen in: its first cell only light pollen lying round the hive, in a puff\'s drift', () => {
    const s = still({ linger: 1, 'hive-pull': 1 })
    s.puffs = [
      // The hive is on patch 22: column 1, row 3.
      { id: 500, from: [2, 2], to: [2, 2], age: 0, honey: 4, life: PUFF_LIFE * LINGER[1] }, // weight 1, on the patch up and right of the hive
      { id: 501, from: [2, 4], to: [2, 4], age: 0, honey: 5000, life: PUFF_LIFE * LINGER[1] }, // weight 4: too heavy to come in time
      { id: 502, from: [1, 1], to: [1, 1], age: 0, honey: 4, life: PUFF_LIFE * LINGER[1] }, // two patches up: out of reach
      { id: 503, from: [1, 2], to: [1, 2], age: 0, honey: 0, seed: 'common-daisy' }, // seeds are yours
    ]
    run(s, PUFF_LIFE * LINGER[1] - 0.2)
    expect(s.honey).toBe(4) // only the light one beside the hive came in
    expect(puffSpot(s.puffs.find((p) => p.id === 502)!)).toEqual([1, 1]) // out of reach: not moved at all
    expect(puffSpot(s.puffs.find((p) => p.id === 503)!)).toEqual([1, 2])
    // Further reach takes it.
    const t = still({ linger: 1, 'hive-pull': 2 })
    t.puffs = [{ id: 502, from: [1, 1], to: [1, 1], age: 0, honey: 4, life: PUFF_LIFE * LINGER[1] }]
    run(t, PUFF_LIFE * LINGER[1] - 0.2)
    expect(t.puffs).toHaveLength(0)
    // Strong pull without Hive pull does nothing.
    expect(pullStrength({ skills: { 'pull-strength': 3 } })).toBe(0)
    expect(cellPrice(hiveCell('hive-pull-1')!)).toBeGreaterThan(10_000)
  })

  it('fully learned, the pull brings light pollen in from the field\'s edge, but the heaviest is always yours to catch', () => {
    const s = still({ linger: LINGER.length - 1, 'hive-pull': PULL_REACH.length - 1, 'pull-strength': PULL.length - 1 })
    const far = (id: number, honey: number): Puff => ({ id, from: [6, 6], to: [6, 6], age: 0, honey, life: puffLife(hive(s)) })
    s.puffs = [far(500, 500), far(501, 5000)] // weights 3 and 4, in the far corner
    expect(s.puffs.map(puffWeight)).toEqual([3, 4])
    run(s, puffLife(hive(s)) - 0.2)
    expect(s.honey).toBe(500)
    expect(s.puffs.map((p) => p.id)).toEqual([501]) // still drifting: catch it yourself
  })

  it('Linger keeps pollen drifting longer, and past MOST_PUFFS the oldest fade out early', () => {
    const s = still({ linger: 2 })
    s.nextPuff = 0.5
    tick(s, 1, Infinity, () => 0.5)
    expect(s.puffs[0].life).toBe(LINGER[2] * PUFF_LIFE)
    s.puffs = Array.from({ length: MOST_PUFFS + 10 }, (_, k) => ({ id: 1000 + k, from: [3, 3] as [number, number], to: [4, 3] as [number, number], age: 5 - k / 100, honey: 1 }))
    s.nextPuff = Infinity
    tick(s, 0.1, Infinity, noLuck)
    expect(s.puffs.filter((p) => p.cut !== undefined).map((p) => p.id)).toEqual(Array.from({ length: 10 }, (_, k) => 1000 + k))
    run(s, 1)
    expect(s.puffs).toHaveLength(MOST_PUFFS)
  })
})

describe('old saves', () => {
  /** Honeycombs an old hive had made (versions 26 to 32). */
  const pts = (h: Hive) => h as Hive & { points: number }
  /** Honeycombs an old hive had made but not put into its tree (a rank took its ring's worth). */
  const unspent = (h: Hive) => pts(h).points - HIVE_SKILLS.reduce((n, x) => n + (h.skills[x.id] ?? 0) * Math.max(1, x.ring), 0)

  it('version 27 hives keep their bee and foraging as Worker bee and Wild sowing, and the next point costs the same', () => {
    const s = garden()
    const h = s.hives[0]
    h.skills = { 'longer-paths': 1 }
    pts(h).points = 1
    ;(s as { version: number }).version = 27
    delete (s as Partial<GameState>).puffs
    toPollen(s)
    expect(s.version).toBe(28)
    expect(h.skills).toEqual({ 'longer-paths': 1, 'worker-bee': 1, 'wild-sowing': 1 } as never)
    expect(pts(h).points).toBe(3)
    expect(s.puffs).toEqual([])
    toPollen(s) // only once
    expect(pts(h).points).toBe(3)
  })

  it('version 31 hives keep their evolved bees, as free cells out on the Wings spoke', () => {
    const s = garden()
    const h = s.hives[0] as Hive & { species?: string }
    h.species = 'mason-bee'
    pts(h).points = 5
    const free = unspent(h)
    ;(s as { version: number }).version = 31
    expect(toSpeciesCells(s)).toBe(1)
    expect(s.version).toBe(32)
    expect(beeSpecies(h).id).toBe('mason-bee')
    expect(h.skills).toMatchObject({ 'more-bees': 1, 'quick-wings': 1, bumblebee: 1, 'mason-bee': 1 })
    expect(unspent(h)).toBe(free)
    expect('species' in h).toBe(false)
  })

  it('version 38 Yellow and Parrot Tulips become Red ones, everywhere, and leave the codex', () => {
    const s = garden()
    ;(s as { version: number }).version = 38
    s.codex = ['common-daisy', 'red-tulip', 'yellow-tulip', 'parrot-tulip'] as SpeciesId[]
    s.plots[30] = { id: 70, species: 'yellow-tulip' as SpeciesId, growth: 1 }
    s.seeds = [{ id: 71, species: 'parrot-tulip' as SpeciesId, label: 'Red Tulip × rich Yellow Tulip', parents: ['red-tulip', 'yellow-tulip'] as unknown as [SpeciesId, SpeciesId] }]
    const { state, had } = toBreakChapter(s)
    expect(had).toBe(true)
    expect(state.version).toBe(39)
    expect(state.codex).toEqual(['common-daisy', 'red-tulip'])
    expect(state.plots[30]!.species).toBe('red-tulip')
    expect(state.seeds[0]).toMatchObject({ species: 'red-tulip', label: 'Red Tulip × rich Red Tulip', parents: ['red-tulip', 'red-tulip'] })
    expect(toBreakChapter(garden()).had).toBe(false)
  })

  it('version 34 seed heads become seeds (in the bag, or drifting if it is full), and their flowers bloom again', () => {
    const s = garden()
    s.seeds = []
    s.plots[30] = { id: 70, species: 'red-tulip', growth: growthNeeded('red-tulip'), pod: { species: 'red-tulip', label: 'Red Tulip × Red Tulip', left: 3, parents: ['red-tulip', 'red-tulip'] } } as Flower
    s.plots[31] = { id: 71, species: 'common-daisy', growth: 1, regrowing: true }
    ;(s as { version: number }).version = 34
    expect(toSeedPuffs(s)).toBe(1)
    expect(s.version).toBe(35)
    expect(s.seeds).toEqual([expect.objectContaining({ species: 'red-tulip', parents: ['red-tulip', 'red-tulip'] })])
    expect('pod' in s.plots[30]!).toBe(false)
    expect(inBloom(s.plots[30])).toBe(true)
    expect(inBloom(s.plots[31])).toBe(true)
    // With the bag full, it drifts off its flower instead.
    const t = garden()
    fillBag(t)
    t.plots[30] = { id: 70, species: 'red-tulip', growth: growthNeeded('red-tulip'), pod: { species: 'red-tulip', label: 'x', left: 0 } } as Flower
    expect(toSeedPuffs(t)).toBe(0)
    expect(seedOff(t, 30)).toMatchObject({ species: 'red-tulip', label: 'x' })
  })

  it('version 33 cells get 1, 2, 3 or 6 ranks: ranks past the new tops come back as pollen', () => {
    const s = garden()
    const h = s.hives[0]
    ;(h.skills as Record<string, number>) = { 'worker-bee': 1, baskets: 4, tending: 8 }
    s.honey = 0
    ;(s as { version: number }).version = 33
    const back = skillPrice(hiveSkill('baskets'), 3)
    expect(toEvenRanks(s)).toBe(back)
    expect(s.version).toBe(34)
    expect(s.honey).toBe(back)
    expect(h.skills).toEqual({ 'worker-bee': 1, baskets: 3, tending: 8 }) // (Tending bees has 8 again)
  })

  it('version 32 loses honeycombs: hives keep their skills, and unused honeycombs turn back into pollen', () => {
    const s = garden()
    const h = s.hives[0]
    h.skills = { 'worker-bee': 1, 'longer-paths': 1 } // 2 honeycombs in
    pts(h).points = 4 // the 3rd and 4th made but not put in: 40 and 64 pollen
    s.honey = 7
    ;(s as { version: number }).version = 32
    expect(toPollenPrices(s)).toBe(104)
    expect(s.version).toBe(33)
    expect(s.honey).toBe(111)
    expect(h.skills).toEqual({ 'worker-bee': 1, 'longer-paths': 1 })
    expect('points' in h).toBe(false)
  })

  it('version 30 gets the six-spoked comb: the Worker bee stays, every other honeycomb comes back, and flowers keep their growth', () => {
    const s = garden()
    const h = s.hives[0]
    ;(h.skills as Record<string, number>) = { 'worker-bee': 1, 'longer-paths': 2, comb: 3, 'seed-winds': 1 }
    pts(h).points = 9
    s.plots[30] = { id: 70, species: 'red-tulip', growth: 60 } // grown at 20 x 3
    s.plots[31] = { id: 71, species: 'common-daisy', growth: 10 } // halfway at 20
    ;(s as { version: number }).version = 30
    expect(toSpokedTree(s)).toBe(6)
    expect(s.version).toBe(31)
    expect(h.skills).toEqual({ 'worker-bee': 1 })
    expect(unspent(h)).toBe(8)
    expect(isMature(s.plots[30])).toBe(true)
    expect(s.plots[31]!.growth).toBeCloseTo(growthNeeded('common-daisy') / 2)
  })

  it('version 29 bees keep flying straight the way they flew, and the path skills give their honeycombs back', () => {
    const s = garden()
    const h = s.hives[0]
    h.at = 24
    ;(h.skills as Record<string, number>)['back-path'] = 1
    ;(h.skills as Record<string, number>)['side-paths'] = 1
    ;(h.skills as Record<string, number>)['bent-paths'] = 1
    h.skills['more-bees'] = 1
    resetBees(h)
    ;(h.bees[0] as unknown as { path: number }).path = 1 // the back path: left
    ;(h.bees[1] as unknown as { path: number }).path = 6 // the down side, bent: flies straight down now
    ;(s as { version: number }).version = 29
    expect(toBeePaths(s)).toBe(3)
    expect(s.version).toBe(30)
    expect(h.bees.map((b) => b.path)).toEqual([{ shape: 'line', way: 'left' }, { shape: 'line', way: 'down' }])
    expect(h.skills).toEqual({ 'worker-bee': 1, 'longer-paths': 1, 'more-bees': 1, seeding: 1 }) // (the test hive's own Seeding)
  })

  it('version 28 loses foraging: its honeycombs come back out of the foraging skills, to use again', () => {
    const s = garden()
    const h = s.hives[0] as Hive & { forage?: unknown }
    ;(h.skills as Record<string, number>)['wild-sowing'] = 1
    ;(h.skills as Record<string, number>)['tulip-fields'] = 1
    pts(h).points = 2 + 2 // the Worker bee, Longer paths and the two foraging ranks (old saves had no Baskets)
    delete h.skills.baskets
    delete h.skills.seeding // old saves had no Seeding either
    h.forage = { family: 'daisy', left: 3, n: 2 }
    ;(s as { version: number }).version = 28
    delete (s as Partial<GameState>).nextSeed
    expect(toDriftingSeeds(s)).toBe(2)
    expect(s.version).toBe(29)
    expect(h.skills).toEqual({ 'worker-bee': 1, 'longer-paths': 1 })
    expect(unspent(h)).toBe(2)
    expect('forage' in h).toBe(false)
    expect(s.nextSeed).toBe(SEED_SECONDS)
  })

  it('version 26 loses its storage: stored flowers go back on empty patches off the bee paths, the rest to the bag', () => {
    const s = garden() as GameState & { storage?: Flower[] }
    ;(s as { version: number }).version = 26
    const rose: Flower = { id: 70, species: 'red-rose', growth: 1e6 }
    s.storage = [rose]
    expect(toNoStorage(s)).toEqual({ planted: 1, seeds: 0 })
    expect(s.version).toBe(27)
    expect('storage' in s).toBe(false)
    const at = s.plots.findIndex((f) => f?.id === 70)
    expect(hivePaths(s, s.hives[0]).flat()).not.toContain(at)
    expect([0, 6, 42, 48]).toContain(at) // a far corner
    // With no free patch, a stored flower becomes a seed, even past the bag's size.
    const t = garden() as GameState & { storage?: Flower[] }
    t.plots = t.plots.map((f, i) => f ?? (t.hives.some((h) => h.at === i) ? null : { id: 200 + i, species: 'common-daisy', growth: 0 }))
    fillBag(t)
    t.storage = [{ id: 71, species: 'white-rose', growth: 1e6 }]
    expect(toNoStorage(t)).toEqual({ planted: 0, seeds: 1 })
    expect(t.seeds.at(-1)).toMatchObject({ id: 71, species: 'white-rose' })
    expect(t.seeds.length).toBe(bagSize(t) + 1)
  })

  it('version 25 comes to the hive: every patch open, the feeder gone, skills kept as points, found families foraged', () => {
    const s = oldGarden()
    s.codex = ['common-daisy', 'red-tulip', 'dog-rose']
    s.hives[0].skills = { 'longer-paths': 1, tending: 3, comb: 2 }
    s.feeder = { seeds: [{ id: 77, species: 'oxeye-daisy', label: 'x' }], wait: 3, points: 40, skills: { 'bigger-bag': 2, 'sweet-mix': 1 } }
    expect(toHiveTree(s)).toBe(1)
    const t = s as unknown as GameState
    expect(t.version).toBe(26)
    expect('unlocked' in t || 'clears' in t || 'feeder' in t).toBe(false)
    expect(t.seeds.map((x) => x.id)).toContain(77)
    const h = t.hives[0]
    expect(h.skills).toMatchObject({ 'longer-paths': 1, tending: 3, 'bigger-bag': 2 }) // (version 31 takes them back for the comb)
    expect(h).toMatchObject({ made: 0 })
    expect(pathMax(h)).toBe(2)
  })

  it('pour their coins and every hive\'s honey into the jar, and Haggler becomes Sweet shapes', () => {
    const s = oldGarden() as unknown as Record<string, unknown>
    const old = { ...JSON.parse(JSON.stringify(s)), version: 19, coins: 120, skills: { haggler: 2, 'busy-bees': 1 } }
    delete old.honey
    old.hives[0].honey = 30
    const jar = toHoneyJar(old)
    expect(jar.version).toBe(20)
    expect(jar.honey).toBe(150)
    expect('coins' in jar).toBe(false)
    expect('honey' in jar.hives[0]).toBe(false)
    expect((jar as unknown as { skills: unknown }).skills).toEqual({ 'sweet-shapes': 2, 'busy-bees': 1 })
  })
})

describe('pacing', () => {
  it('Scent: more wild pollen, worth more and golden more often', () => {
    const s = newGame()
    const h = hive(s)
    expect(wildPuffSeconds(h)).toBe(WILD_PUFF_SECONDS)
    expect(wildPuffsAtOnce(h)).toBe(WILD_PUFFS_AT_ONCE)
    h.skills['sweet-scent'] = SWEET_SCENT.length
    expect(wildPuffSeconds(h)).toBeCloseTo(WILD_PUFF_SECONDS - SWEET_SCENT.reduce((a, b) => a + b))
    expect(wildPuffsAtOnce(h)).toBe(WILD_PUFFS_AT_ONCE + SWEET_SCENT.length)
    // More drift at once, and each is worth Rich meadow's times as much (Linger keeps them all drifting).
    h.skills['rich-meadow'] = 2
    h.skills.linger = 3
    s.nextPuff = 0
    tick(s, 30, Infinity, noLuck)
    const wild = s.puffs.filter((p) => !p.seed && p.at === undefined)
    expect(wild).toHaveLength(WILD_PUFFS_AT_ONCE + SWEET_SCENT.length)
    expect(wild.every((p) => p.honey === RICH_MEADOW[2])).toBe(true)
    // A golden one too: a roll under Golden scent's chance.
    h.skills['golden-scent'] = 2
    s.puffs = []
    s.nextPuff = 0
    tick(s, 0.1, Infinity, () => GOLDEN_SCENT[2] - 0.001)
    const golden = s.puffs.find((p) => p.golden)!
    expect(golden.honey).toBe(GOLDEN_HONEY * RICH_MEADOW[2])
    expect(puffHoney(s, golden)).toBe(GOLDEN_HONEY * RICH_MEADOW[2])
  })

  it('free pollen keeps up with the flowers: the meadow and the gatherers have cells all the way up', () => {
    const worth = (n: number, m = 0) => wildWorth({ skills: { 'rich-meadow': n, 'lush-meadow': m } })
    const climb = [...RICH_MEADOW.keys()].map((n) => worth(n)).concat(LUSH_MEADOW.map((_, m) => worth(RICH_MEADOW.length - 1, m + 1)))
    for (let i = 1; i < climb.length; i++) expect(climb[i]).toBeGreaterThan(climb[i - 1])
    const carry = (n: number, m = 0) => gathererCarry({ skills: { 'gatherer-baskets': n, 'big-baskets': m } })
    const holds = [...GATHERER_CARRY.keys()].map((n) => carry(n)).concat(BIG_BASKETS.map((_, m) => carry(GATHERER_CARRY.length - 1, m + 1)))
    for (let i = 1; i < holds.length; i++) expect(holds[i]).toBeGreaterThan(holds[i - 1])
    // Whatever the last cells up to a price make of wild pollen, golden too, the baskets of that price hold.
    const best = (skill: HiveSkillId, price: number) => cellsOf(skill).filter((c) => cellPrice(c) <= price).length
    for (const c of [...cellsOf('rich-meadow'), ...cellsOf('lush-meadow')]) {
      const p = cellPrice(c)
      expect(GOLDEN_HONEY * worth(best('rich-meadow', p), best('lush-meadow', p)), c.id).toBeLessThanOrEqual(carry(best('gatherer-baskets', p), best('big-baskets', p)))
    }
    // And the last of them cost as much as the dearest tending cells.
    for (const id of ['lush-meadow', 'big-baskets'] as const) expect(cellPrice(cellsOf(id).at(-1)!)).toBeGreaterThanOrEqual(1e19)
  })

  it('Meadow gusts: a flurry of wild pollen every so often, on top of what drifts, and only one after a long time away', () => {
    const s = newGame()
    const h = hive(s)
    s.nextPuff = s.nextSeed = Infinity
    tick(s, 200, Infinity, noLuck)
    expect(s.nextGust).toBeUndefined() // none without the cell
    h.skills.gusts = 1
    h.skills['rich-meadow'] = 2
    tick(s, GUST_SECONDS[0] - 1, Infinity, noLuck)
    expect(s.puffs).toHaveLength(0)
    tick(s, 2, Infinity, noLuck)
    expect(s.puffs).toHaveLength(GUST_PUFFS)
    expect(s.puffs.every((p) => p.gust && p.honey === RICH_MEADOW[2])).toBe(true)
    expect(new Set(s.puffs.map((p) => p.from.join(','))).size).toBeGreaterThanOrEqual(1)
    // The usual wild pollen blows in beside it.
    s.nextPuff = 0
    tick(s, 0.1, Infinity, noLuck)
    expect(s.puffs.filter((p) => !p.gust)).toHaveLength(1)
    tick(s, 36000, Infinity, noLuck)
    expect(s.puffs.filter((p) => p.gust).length).toBeLessThanOrEqual(GUST_PUFFS)
    expect(s.nextGust).toBeGreaterThan(0)
    // A quicker gust bought in between comes as soon as it would have.
    s.nextGust = 80
    h.skills.gusts = 5
    tick(s, 1, Infinity, noLuck)
    expect(s.nextGust).toBeCloseTo(GUST_SECONDS[4] - 1)
  })

  it('a gust is yours to chase first: gatherers leave it alone for a few seconds', () => {
    const s = newGame()
    s.nextPuff = s.nextSeed = Infinity
    Object.assign(hive(s).skills, { gusts: 1, gatherers: 7, 'gatherer-baskets': 3, 'gatherer-wings': 3 })
    s.nextGust = 0.05
    const left = () => s.puffs.filter((p) => p.gust).length
    for (let t = 0; t < GUST_LEAD - 0.2; t += 0.1) tick(s, 0.1, 0, noLuck)
    expect(left()).toBe(GUST_PUFFS)
    for (let t = 0; t < 2; t += 0.1) tick(s, 0.1, 0, noLuck)
    expect(left()).toBeLessThan(GUST_PUFFS / 2)
  })

  it('Wide sweep: a gatherer takes the pollen round its catch too, as much as it can carry', () => {
    const run = (sweep: number) => {
      const s = field({})
      s.hives = [newHive(24, 'right')]
      s.nextPuff = s.nextSeed = Infinity
      Object.assign(hive(s).skills, { gatherers: 1, 'wide-sweep': sweep })
      const at = (id: number, x: number, honey: number) => ({ id, from: [x, 1] as [number, number], to: [x, 1] as [number, number], age: 1, life: 600, honey })
      s.puffs = [at(1, 3, 4), at(2, 3 + WIDE_SWEEP[4] - 0.05, 3), at(3, 3 - WIDE_SWEEP[4] + 0.05, 5), at(4, 6, 1)]
      for (let t = 0; t < 10 && !hive(s).gatherers?.[0].load.length; t += 0.1) tick(s, 0.1, 0, noLuck)
      return { load: hive(s).gatherers![0].load[0], left: s.puffs.map((p) => p.id) }
    }
    expect(run(0).left).toHaveLength(3)
    // It catches the richest (5, at 2), and sweeps up the 4 beside it; the 3 lies out of reach.
    expect(run(4)).toEqual({ load: 9, left: [2, 4] })
  })

  it('the first things the jar buys are Meadow seeds and the Worker bee, both on the hive, then the first seed comes soon', () => {
    expect(SWEET_SCENT_PRICE + MEADOW_SEEDS_PRICE).toBeLessThanOrEqual(30)
    // With the comb hidden past what can be bought, both must show from the start: they touch the hive.
    for (const id of ['wild-seeds-1', 'worker-bee-1']) expect(cantLearnCell({ skills: {} }, id), id).toBeNull()
    expect(FIRST_SEED_SECONDS).toBeLessThanOrEqual(10)
  })

  it('every flower rests the same short while after seeding: ten seconds', () => {
    expect(seedRestOf('common-daisy')).toBe(SEED_REST_SECONDS)
    expect(SEED_REST_SECONDS).toBe(10)
    expect(seedRestOf('crown-daisy')).toBe(seedRestOf('common-daisy'))
  })

  it('every clue is a two-line poem', () => {
    for (const x of SPECIES) expect(x.clue.split('\n')).toHaveLength(2)
  })
})

describe('the battle of the roses', () => {
  const quick = (s: GameState, seconds: number, step = 0.25) => { const found: SpeciesId[] = []; for (let t = 0; t < seconds; t += step) found.push(...tick(s, step, Infinity, noLuck).map((d) => d.species)); return found }
  /** Bees on paths of three patches straight up from the hive on the centre patch, quick as with 4 Quick wings. */
  function send(s: GameState, bees: number, path: number[]) {
    const h = newHive(24, 'right')
    h.skills = { 'worker-bee': 1, 'more-bees': bees - 1, 'longer-paths': 2, 'quick-wings': 4 }
    resetBees(h)
    h.bees.forEach((b, k) => { b.path = [...path]; b.left = 0.1 + (k * path.length * 3) / bees })
    s.hives = [h]
  }
  const ring = (c: SpeciesId, [up, right, down, left]: SpeciesId[]) => field({ 10: [c, true], 3: [up, true], 11: [right, true], 17: [down, true], 9: [left, true] })

  it('roses in bloom side by side bite, the first open first; a Dog Rose that brings one down turns red', () => {
    const s = field({ 8: ['dog-rose', true], 9: ['dog-rose', true], 40: ['dog-rose', true], 10: 'dog-rose' })
    s.codex = s.codex.filter((x) => x !== 'red-rose')
    quick(s, 9.5)
    expect(petalsLeft(s.plots[8]!)).toBe(5)
    quick(s, 1)
    expect([8, 9, 40].map((i) => petalsLeft(s.plots[i]!))).toEqual([4, 4, 5]) // one alone has no one to fight
    expect(s.plots[10]!.petals).toBeUndefined() // nor has one still growing
    expect(quick(s, 40)).toEqual(['red-rose'])
    expect(s.plots[8]).toMatchObject({ species: 'red-rose', petals: 1 })
    expect(s.plots[9]).toBeNull()
    expect(s.ground).toEqual({ 9: 'fallen' })
    expect(s.puffs.some((p) => p.kind === 'bit')).toBe(true) // it bursts into pollen
  })

  it('other flowers are never bitten, but grow slower and give less beside a rose', () => {
    const s = field({ 8: ['dog-rose', true], 9: ['oxeye-daisy', true], 40: ['oxeye-daisy', true] })
    expect(plotNectar(s)[9]).toBeCloseTo(plotNectar(s)[40] * (1 - THORN_POLLEN))
    quick(s, 120, 1)
    expect(s.plots[9]).toMatchObject({ species: 'oxeye-daisy' })
    expect(s.plots[9]!.petals).toBeUndefined()
  })

  it('bees give a petal back each visit; a Dog Rose healed from its last petal turns white', () => {
    const s = field({ 10: ['dog-rose', true], 9: ['dog-rose', true] })
    s.plots[10]!.petals = 2
    quick(s, 10.5)
    expect(s.plots[10]).toMatchObject({ petals: 1, low: true })
    s.plots[9] = null // away from the thorns
    send(s, 1, [17, 10])
    quick(s, 10)
    expect(s.plots[10]!.species).toBe('dog-rose') // not whole yet
    quick(s, 30)
    expect(s.plots[10]!.species).toBe('white-rose')
    // One that was never so low only heals.
    const t = field({ 10: ['dog-rose', true] })
    t.plots[10]!.petals = 2
    send(t, 1, [17, 10])
    quick(t, 40)
    expect(t.plots[10]!.species).toBe('dog-rose')
    expect(t.plots[10]!.petals).toBeUndefined()
  })

  it('a Red × White seed grows into a Tudor Rose only where a Red and a White brought down a Dog Rose between them', () => {
    const s = field({ 9: ['red-rose', true], 10: ['dog-rose', true], 11: ['white-rose', true] })
    quick(s, 30)
    expect(s.plots[10]).toBeNull()
    expect(s.ground).toEqual({ 10: 'crown' })
    const seed = (id: number) => ({ id, species: 'white-rose' as const, label: 'x', parents: ['white-rose', 'red-rose'] as [SpeciesId, SpeciesId] })
    s.seeds = [seed(900), seed(901)]
    expect(plant(s, 900, 10).ok).toBe(true)
    expect(plant(s, 901, 40).ok).toBe(true)
    expect(s.ground).toBeUndefined()
    tick(s, growthNeeded('white-rose'), 0, noLuck)
    expect(s.plots[10]!.species).toBe('tudor-rose')
    expect(s.plots[40]!.species).toBe('white-rose')
    // Two Reds only leave fallen ground.
    const t = field({ 9: ['red-rose', true], 10: ['dog-rose', true], 11: ['red-rose', true] })
    quick(t, 30)
    expect(t.ground).toEqual({ 10: 'fallen' })
  })

  it('a Red Rose brings down the four Dog Roses ringing it only with its bees\' help, and turns black', () => {
    const dogs: SpeciesId[] = ['dog-rose', 'dog-rose', 'dog-rose', 'dog-rose']
    const alone = ring('red-rose', dogs)
    quick(alone, 60)
    expect(alone.plots[10]?.species).not.toBe('black-baccara')
    const s = ring('red-rose', dogs)
    send(s, 3, [17, 10])
    quick(s, 35)
    expect(s.plots[10]!.species).toBe('red-rose')
    expect([3, 9, 11].every((i) => !s.plots[i])).toBe(true) // the one the bees cross is healed too
    for (const b of hive(s).bees) b.path = [25]
    quick(s, 60)
    expect(s.plots[10]!.species).toBe('black-baccara')
    // One carried off ends it: the three left are not enough.
    const t = ring('red-rose', dogs)
    send(t, 3, [17, 10])
    quick(t, 1)
    expect(moveFlower(t, 3, 40).ok).toBe(true)
    quick(t, 35)
    for (const b of hive(t).bees) b.path = [25]
    quick(t, 60)
    expect(t.plots[10]!.species).toBe('red-rose')
  })

  it('a Dog Rose holds out among the four others, and turns blue, only with every bee crossing it twice', () => {
    const four: SpeciesId[] = ['red-rose', 'white-rose', 'black-baccara', 'tudor-rose']
    const straight = ring('dog-rose', four)
    send(straight, 5, [17, 10])
    quick(straight, 50)
    expect(straight.plots[10]?.species).not.toBe('blue-rose')
    const s = ring('dog-rose', four)
    s.codex = s.codex.filter((x) => x !== 'blue-rose')
    send(s, 5, [17, 10, 3])
    expect(quick(s, 50)).toContain('blue-rose')
    expect(s.plots[10]!.petals === undefined || s.plots[10]!.petals > 5).toBe(true)
  })

  it('roses keep the peace while you are away', () => {
    const s = field({ 8: ['red-rose', true], 9: ['dog-rose', true] })
    tick(s, 3600, Infinity, noLuck)
    expect(s.plots[9]!.petals).toBeUndefined()
  })

  it('seeds that can give the next rose glow', () => {
    expect(canBecome('dog-rose', undefined, 'red-rose')).toBe(true)
    expect(canBecome('white-rose', ['white-rose', 'red-rose'], 'tudor-rose')).toBe(true)
    expect(canBecome('white-rose', ['white-rose', 'white-rose'], 'tudor-rose')).toBe(false)
  })
})

describe('flower heads', () => {
  it('every flower but the daisies has a head of its own shape, every row as wide as the next and every letter a colour', () => {
    const ids = SPECIES.filter((x) => x.family !== 'daisy').map((x) => x.id)
    const shapes = ids.map((id) => {
      const { rows, colors } = HEADS[id]!
      expect(new Set(rows.map((r) => r.length)).size).toBe(1)
      for (const ch of rows.join('')) if (ch !== '.') expect(colors[ch]).toMatch(/^#[0-9a-f]{6}$/)
      return rows.map((r) => r.replace(/[^.]/g, 'x')).join('|')
    })
    expect(new Set(shapes).size).toBe(ids.length)
  })
})

describe('how a species is found', () => {
  it('every species has a plain-text way to find it, matching its sports, hybrids and wild seeds', () => {
    for (const s of SPECIES) expect(howFound(s.id).length).toBeGreaterThan(0)
    expect(howFound('oxeye-daisy')).toEqual([
      'Every Common Daisy, grown from a seed bred from two Common Daisies, that blooms with at least 4 Common Daisies right beside it.',
    ])
    expect(howFound('black-baccara')).toEqual([
      'A Red Rose ringed by four Dog Roses turns black once it has brought down all four.',
    ])
    expect(howFound('regal-lily')).toEqual(['Every Stargazer Lily, grown from a seed bred from two Stargazer Lilies, that blooms between four lilies of different kinds, with a bee coming to it out of each.'])
    expect(howFound('darwins-orchid')[0]).toMatch(/, with rich pollen from a bed\.$/)
    expect(howFound('dog-rose')).toEqual(['Its seeds start to drift in from the meadow once you have found every flower of the tulip family.'])
    expect(howFound('rembrandt-tulip')).toEqual([
      'Every Red Tulip that blooms with at least 4 tulips right beside it.',
      `The break spreads: a grown tulip touching a broken one breaks ${BREAK_SECONDS} seconds later, and passes it on.`,
    ])
    expect(howFound('viceroy-tulip')).toEqual(['A tulip that a Bizarre Tulip and a red-flamed tulip both touch when its break comes becomes a Viceroy.'])
    expect(howFound('semper-augustus')).toEqual(['A Viceroy breaks a second time, into Semper Augustus, when the fire of another break reaches it: one that began somewhere none of the fires that made it did.'])
  })
})

describe('pollen kinds', () => {
  /** A puff of some kind lying still beside the middle of the field, over it and lasting a while. */
  const lying = (id: number, kind: Puff['kind'], honey = 1, at: [number, number] = [3, 2]): Puff =>
    ({ id, from: [...at] as [number, number], to: [...at] as [number, number], age: 1, life: 60, honey, ...(kind ? { kind } : {}) })

  it('Bursting scent: a burst puff, from the meadow or off a flower, pops into bits at a click; only the bits are for the pull', () => {
    const s = newGame()
    const h = hive(s)
    expect(learnHiveCell(s, h.at, 'burst-scent-1').ok).toBe(false) // out past Rich meadow
    h.skills['burst-scent'] = 3
    s.nextPuff = 0
    tick(s, 0.1, Infinity, () => BURST_SCENT[3] / 2) // under its chance, over golden's
    expect(s.puffs[0].kind).toBe('burst')
    // The hive's whole pull leaves a burst puff alone; a click pops it.
    h.skills = { 'hive-pull': 3, 'pull-strength': 6 }
    s.nextPuff = Infinity
    s.puffs = [lying(1, 'burst', 2)]
    tick(s, 3, Infinity, noLuck)
    expect(s.puffs.map((p) => p.id)).toEqual([1])
    expect(catchPuff(s, 1).ok).toBe(true)
    expect(s.honey).toBe(0)
    expect(s.puffs).toHaveLength(BURST_PIECES)
    expect(s.puffs.every((p) => p.kind === 'bit' && p.honey === 2)).toBe(true)
    for (let k = 0; k < 60; k++) tick(s, 0.1, Infinity, noLuck)
    expect(s.honey).toBe(2 * BURST_PIECES) // bits the pull can take
  })

  it('Swift scent: swift pollen crosses three times as fast and is worth ten times as much', () => {
    const s = newGame()
    hive(s).skills['swift-scent'] = 3
    s.nextPuff = 0
    tick(s, 0.1, Infinity, () => SWIFT_SCENT[3] / 2)
    const p = s.puffs[0]
    expect(p.kind).toBe('swift')
    expect(p.honey).toBe(SWIFT_WORTH)
    expect(Math.hypot(p.to[0] - p.from[0], p.to[1] - p.from[1]) / p.drift!).toBeCloseTo((SWIFT_SPEED * (FIELD_SIDE + 2)) / PUFF_SECONDS, 0)
    p.age = p.drift! / 2
    const [x, y] = puffSpot(p)
    expect(x).toBeCloseTo((p.from[0] + p.to[0]) / 2)
    expect(y).toBeCloseTo((p.from[1] + p.to[1]) / 2)
  })

  it('Shimmering scent: caught, a shimmer brings more wild pollen and fills flowers faster for a while', () => {
    const s = field({ 25: ['common-daisy', true] })
    s.hives = [newHive(24, 'right')]
    s.nextPuff = Infinity
    s.puffs = [lying(1, 'shimmer')]
    expect(catchPuff(s, 1).ok).toBe(true)
    expect(s.shimmer).toBe(SHIMMER_SECONDS)
    expect(shimmerSeconds({ skills: { 'long-shimmer': 2 } })).toBe(SHIMMER_SECONDS + 10)
    s.plots[25]!.idle = 0
    tick(s, 1, Infinity, noLuck)
    expect(s.plots[25]!.idle).toBeCloseTo(SHIMMER_FILL)
    hive(s).skills.linger = 3 // so they all still drift
    s.nextPuff = 0
    tick(s, 8, Infinity, noLuck)
    expect(s.puffs.filter((p) => !p.seed)).toHaveLength(WILD_PUFFS_AT_ONCE + SHIMMER_MORE)
    tick(s, SHIMMER_SECONDS, Infinity, noLuck)
    expect(s.shimmer).toBeUndefined()
  })
})

describe('a quieter garden', () => {
  it('beds form only from the orchid chapter on', () => {
    const bed: Record<number, [SpeciesId, boolean]> = { 23: ['dog-rose', true], 24: ['dog-rose', true], 29: ['dog-rose', true], 30: ['dog-rose', true] }
    const s = field(bed)
    s.codex = SPECIES.filter((x) => !['iris', 'lily', 'bell', 'orchid'].includes(x.family)).map((x) => x.id) // the lilies to find
    expect(currentChapter(s)).toBe('lily')
    expect(bedsOpen(s)).toBe(false)
    expect(bedsOn(s)).toEqual([])
    expect(plotNectar(s)[23]).toBeCloseTo(honeyPerSecond('dog-rose') * NECTAR_SECONDS)
    s.codex.push(...speciesIn('lily').map((x) => x.id), ...speciesIn('bell').map((x) => x.id))
    expect(currentChapter(s)).toBe('iris')
    expect(bedsOn(s)).toEqual([])
    s.codex.push(...speciesIn('iris').map((x) => x.id))
    expect(currentChapter(s)).toBe(BED_CHAPTER)
    expect(bedsOn(s)).toHaveLength(1)
    expect(plotNectar(s)[23]).toBeCloseTo(5 * honeyPerSecond('dog-rose') * NECTAR_SECONDS)
  })

  it('a path bee never catches drifting pollen: only you, gatherers and the pull do', () => {
    const s = pathField({})
    s.nextPuff = Infinity
    // A puff lying still on the bee's path, lasting a long while.
    s.puffs = [{ id: 1, from: [1 + (22 % FIELD_SIDE), Math.floor(22 / FIELD_SIDE)], to: [1 + (22 % FIELD_SIDE), Math.floor(22 / FIELD_SIDE)], age: 1, life: 600, honey: 5 }]
    tick(s, 6 * BEE_LEG_SECONDS, Infinity, noLuck)
    expect(s.puffs.map((p) => p.id)).toEqual([1])
    expect(s.honey).toBe(0)
  })

  it('a gatherer goes for the richest pollen it can reach, not the nearest', () => {
    const s = field({})
    s.hives = [newHive(24, 'right')]
    hive(s).skills.gatherers = 1
    s.nextPuff = Infinity
    const still = (id: number, at: [number, number], honey: number): Puff => ({ id, from: [...at], to: [...at], age: 1, life: 600, honey })
    s.puffs = [still(1, [4, 3], 1), still(2, [3, 1], 9)]
    tick(s, 0.1, Infinity, noLuck)
    expect(hive(s).gatherers![0].target).toBe(2)
  })

  it('wild pollen comes about as fast as the first gatherer can fetch it', () => {
    const h = { skills: {} }
    // Out to a puff a couple of patches off, home again, and its rest.
    const trip = (2 * 2) / GATHERER_SPEED[0] + gathererRest(h)
    expect(trip).toBeGreaterThan(WILD_PUFF_SECONDS * 0.6)
    expect(trip).toBeLessThan(WILD_PUFF_SECONDS * 1.4)
  })

  it('old saves: wasps and their cells go and are paid back, extra seeds are planted, baskets keep their size', () => {
    const s = garden()
    const h = hive(s) as Hive & { guards?: unknown }
    ;(h.skills as Record<string, number>).guards = 2
    ;(h.skills as Record<string, number>)['thick-coat'] = 1
    h.skills.baskets = 3 // held 8
    h.cells = ['worker-bee-1', 'guards-1', 'guards-2', 'thick-coat-1', 'baskets-1', 'baskets-2', 'baskets-3']
    h.guards = [{ x: 0, y: 0 }]
    ;(s as unknown as { wasps: unknown[] }).wasps = []
    s.beds = ['daisy']
    s.seeds = [1, 2, 3].map((id) => ({ id: 100 + id, species: 'common-daisy' as const, label: 'Common Daisy seed' }))
    s.honey = 0
    ;(s as { version: number }).version = 39
    const out = toQuietGarden(s)
    expect(out).toEqual({ refund: 9_000 + 54_000 + 4_500, planted: 2, lost: 0 })
    expect(s.honey).toBe(out.refund)
    expect(s.version).toBe(40)
    expect(h.skills.baskets).toBe(6)
    expect(BASKETS[6]).toBe(8)
    expect(h.cells.some((id) => id.startsWith('guards') || id.startsWith('thick-coat'))).toBe(false)
    expect(h.guards).toBeUndefined()
    expect('wasps' in s).toBe(false)
    expect(s.seeds).toHaveLength(1)
  })

  it('old saves: lines and loops become drawn paths, and Loops becomes Longer paths', () => {
    const s = field({})
    s.hives = [newHive(24, 'right')]
    const h = hive(s)
    h.skills = { 'worker-bee': 1, 'longer-paths': 2, 'more-bees': 2, loops: 1 } as typeof h.skills
    h.cells = ['worker-bee-1', 'longer-paths-1', 'longer-paths-2', 'loops-1', 'more-bees-1', 'more-bees-2']
    resetBees(h)
    const old = (p: ShapedPath) => p as unknown as number[]
    h.bees[0].path = old({ shape: 'line', way: 'up' }) // as long as lines went: 3
    h.bees[1].path = old({ shape: 'loop', way: 'right', turn: -1 }) // round a 2x2 square
    h.bees[2].path = old({ shape: 'line', way: 'left', size: 1 })
    ;(s as { version: number }).version = 40
    toDrawnPaths(s)
    expect(s.version).toBe(41)
    expect(h.skills).toEqual({ 'worker-bee': 1, 'longer-paths': 3, 'more-bees': 2 })
    expect(h.cells).toEqual(['worker-bee-1', 'longer-paths-1', 'longer-paths-2', 'longer-paths-3', 'more-bees-1', 'more-bees-2'])
    expect(h.bees.map((b) => b.path)).toEqual([[17, 10, 3], [25, 18, 17], [23]])
    expect(pathCloses(s, h, h.bees[1].path)).toBe(true)
  })

  it('a new flower waits for its pop-up to be clicked away, also one that bloomed while the game was closed', () => {
    let s = field({ 0: 'common-daisy', 1: 'red-tulip' })
    s.codex = []
    s.plots[0]!.growth = s.plots[1]!.growth = 0
    tick(s, growthNeeded('red-tulip') * 2, 0, noLuck) // a long time away
    expect(s.unseen).toEqual(['common-daisy', 'red-tulip'])
    s = JSON.parse(JSON.stringify(s)) // closed without clicking: still there
    tick(s, 100, Infinity, noLuck)
    expect(s.unseen).toEqual(['common-daisy', 'red-tulip'])
    seeDiscovery(s)
    expect(s.unseen).toEqual(['red-tulip'])
    seeDiscovery(s)
    expect(s.unseen).toBeUndefined()
    s.plots[2] = { ...s.plots[0]!, id: 99, growth: 0 }
    tick(s, growthNeeded('common-daisy') * 2, 0, noLuck) // a known flower never pops up again
    expect(s.unseen).toBeUndefined()
  })

  it('old saves: grown flowers stay grown now that the later ones of a rarity need more growth', () => {
    const s = field({ 0: 'painted-daisy', 1: 'painted-daisy', 2: 'gerbera', 3: 'golden-marguerite' })
    s.plots[0]!.growth = 5400 // all a Super Rare daisy needed
    s.plots[1]!.growth = 5000
    s.plots[2]!.growth = 5400
    s.plots[3]!.growth = 180
    ;(s as { version: number }).version = 41
    toSteppedFlowers(s)
    expect(s.version).toBe(42)
    expect([0, 1, 2, 3].map((i) => isMature(s.plots[i]))).toEqual([true, false, true, true])
    expect(s.plots[1]!.growth).toBe(5000)
  })

  it('old saves: grown flowers stay grown on the ladder of chapters', () => {
    const s = field({ 0: 'red-tulip', 1: 'red-tulip', 2: 'ghost-orchid', 3: 'crown-daisy' })
    s.plots[0]!.growth = 180 // all a Red Tulip needed
    s.plots[1]!.growth = 100
    s.plots[2]!.growth = 6 * 30 ** 9
    s.plots[3]!.growth = 6 * 30 ** 4
    ;(s as { version: number }).version = 43
    toChapterLadder(s)
    expect(s.version).toBe(44)
    expect([0, 1, 2, 3].map((i) => isMature(s.plots[i]))).toEqual([true, false, true, true])
    expect(s.plots[1]!.growth).toBe(100)
  })

  it('old saves: tending moves to its clusters, never weaker, all its cells in a row', () => {
    const old = [2, 12, 60, 360, 1800, 10_800, 324_000, 9_720_000, 291.6e6, 8.748e9, 262.44e9]
    for (let had = 0; had <= old.length; had++) {
      const s = garden()
      const h = hive(s)
      h.skills = { 'worker-bee': 1, seeding: 1, ...(had ? { tending: Math.min(8, had) } : {}), ...(had > 8 ? { 'master-tending': had - 8 } : {}) }
      h.cells = ['worker-bee-1', 'seeding-1', ...Array.from({ length: Math.min(8, had) }, (_, n) => `tending-${n + 1}`), ...Array.from({ length: Math.max(0, had - 8) }, (_, n) => `master-tending-${n + 1}`)]
      ;(s as { version: number }).version = 42
      toTendingClusters(s)
      expect(s.version).toBe(43)
      expect(spurtBoost(h)).toBeGreaterThanOrEqual(had ? old[had - 1] : 0)
      const cells = TENDING_CLUSTERS.flatMap((c) => c.steps.map((_, n) => `${c.id}-${n + 1}`))
      const own = h.cells!.filter((c) => cells.includes(c))
      expect(own).toEqual(cells.slice(0, own.length))
      expect(h.cells).toEqual([...ownedCells(h)])
      for (const c of TENDING_CLUSTERS) expect(hiveRank(h.skills, c.id)).toBeLessThanOrEqual(c.steps.length)
    }
  })

  it('Morning dew: a drop forms on each growing flower, and a click gives it some seconds of its growth', () => {
    const s = field({ 0: 'shasta-daisy', 1: ['common-daisy', true], 25: 'shasta-daisy' })
    s.hives = [newHive(24, 'right')]
    tick(s, 100, Infinity, noLuck)
    expect(dewReady(s, 0)).toBe(false) // not without the skill
    hive(s).skills = { 'warm-hive': 1, dew: 1, 'worker-bee': 1, tending: 2 }
    resetBees(hive(s))
    tick(s, DEW_SECONDS[0] - 1, Infinity, noLuck)
    expect(dewReady(s, 0)).toBe(false)
    tick(s, 1, Infinity, noLuck)
    expect([0, 1, 25].map((i) => dewReady(s, i))).toEqual([true, false, true]) // none on a grown flower
    for (const at of [0, 25]) {
      const was = s.plots[at]!.growth
      const { average } = growthStats(s, at)
      expect(takeDew(s, at).ok).toBe(true)
      expect(s.plots[at]!.growth - was).toBeCloseTo(DEW_WORTH[0] * average)
      expect(takeDew(s, at).ok).toBe(false) // one drop at a time
    }
    hive(s).skills['heavy-dew'] = 3
    hive(s).skills.dew = DEW_SECONDS.length
    tick(s, 3600, Infinity, noLuck) // however long you are away, one waits
    expect(s.plots[0]!.dew).toBe(DEW_SECONDS.at(-1))
    // The last drop doesn't finish a flower by itself: it blooms in the next tick, and the dew is gone.
    s.plots[0]!.growth = growthNeeded('shasta-daisy') - 5
    expect(takeDew(s, 0).ok).toBe(true)
    expect(isMature(s.plots[0])).toBe(false)
    s.paused = true
    expect(takeDew(s, 25).ok).toBe(false)
    delete s.paused
    tick(s, 0.01, Infinity, noLuck)
    expect(isMature(s.plots[0])).toBe(true)
    expect(s.plots[0]!.dew).toBeUndefined()
  })

  it('old saves: Far scent and Strong legs are paid back once, and their cells go', () => {
    const s = garden()
    const h = hive(s)
    h.skills = { 'wild-seeds': 1, 'far-scent': 2, 'strong-legs': 1 } as typeof h.skills
    h.cells = ['wild-seeds-1', 'far-scent-1', 'far-scent-2', 'strong-legs-1']
    s.honey = 5
    expect(withoutGoneSkills(s)).toBe(32_400 + 194_400 + 64_800)
    expect(withoutGoneSkills(s)).toBe(0)
    expect(s.honey).toBe(5 + 32_400 + 194_400 + 64_800)
    expect(h.skills).toEqual({ 'wild-seeds': 1 })
    expect(h.cells).toEqual(['wild-seeds-1'])
  })

  it('gatherers fetch every type of pollen, wherever it comes from', () => {
    const base = (skills: Record<string, number> = {}) => {
      const s = field({ 17: ['oxeye-daisy', true], 10: ['oxeye-daisy', true] })
      s.hives = [newHive(24, 'right')]
      Object.assign(hive(s).skills, { gatherers: 2, 'gatherer-baskets': 3, 'gatherer-wings': 2, linger: 3, ...skills })
      s.nextPuff = s.nextSeed = Infinity
      s.puffs = []
      return s
    }
    const puff = (more: Partial<Puff>): Puff => ({ id: 800, from: [3, 5], to: [4, 5], age: 0, honey: 5, life: 30, ...more })
    /** All pollen drifting now is gathered: none is left to fade, and what it was worth is in the jar. */
    const gathered = (name: string, s: GameState) => {
      const pollen = s.puffs.filter((p) => !p.seed)
      expect(pollen.length, name).toBeGreaterThan(0)
      const worth = pollen.reduce((sum, p) => sum + puffHoney(s, p) * (p.kind === 'burst' ? BURST_PIECES : 1), 0)
      const before = s.honey
      for (let t = 0; t < 20 && s.puffs.some((p) => !p.seed); t += 0.1) tick(s, 0.1, 0, noLuck)
      expect(s.puffs.filter((p) => !p.seed), name).toEqual([])
      for (let t = 0; t < 10; t += 0.1) tick(s, 0.1, 0, noLuck) // and home with it
      expect(s.honey - before, name).toBeGreaterThanOrEqual(worth * (1 - 1e-6))
    }
    // Every kind blown in from the meadow.
    for (const more of [{}, { golden: true }, { kind: 'swift' }, { kind: 'shimmer' }, { kind: 'burst' }, { kind: 'bit' }] as Partial<Puff>[]) {
      const s = base()
      s.puffs = [puff(more)]
      gathered(JSON.stringify(more), s)
    }
    // A seed bursting, the meadow's and a flower's.
    for (const more of [{}, { parents: ['gerbera', 'oxeye-daisy'] }] as Partial<Puff>[]) {
      const s = base({ 'seed-burst': 2 })
      s.puffs = [puff({ honey: 0, seed: 'gerbera', life: 1, ...more })]
      for (let t = 0; t < 1.05; t += 0.1) tick(s, 0.1, 0, noLuck)
      expect(s.puffs.some((p) => p.seed)).toBe(false)
      gathered('seed burst', s)
    }
    // A flower pulled up, and the hive's rumble.
    const up = base({ 'last-bloom': 1 })
    up.plots[10]!.idle = flowerFill(hive(up), 'oxeye-daisy')
    expect(digUp(up, 10, noLuck).ok).toBe(true)
    gathered('last bloom', up)
    const shaken = base({ 'warm-hive': 1, rumble: 1 })
    shaken.plots[17]!.idle = 1e4
    shaken.nextRumble = 0.05
    tick(shaken, 0.1, 0, noLuck)
    gathered('rumble', shaken)
    // Too heavy to carry, they leave it; but a burst puff they pop, however heavy.
    const s = base()
    const heavy = 2 * gathererCarry(hive(s))
    s.puffs = [puff({ honey: heavy })]
    expect(tooHeavy(s, s.puffs[0])).toBe(true)
    for (let t = 0; t < 5; t += 0.1) tick(s, 0.1, 0, noLuck)
    expect(s.puffs).toHaveLength(1)
    s.puffs = [puff({ honey: heavy, kind: 'burst' })]
    for (let t = 0; t < 5; t += 0.1) tick(s, 0.1, 0, noLuck)
    expect(s.puffs.map((p) => p.kind)).toEqual(Array(BURST_PIECES).fill('bit'))
    // As each cell comes within reach its basket holds the pollen of a flower of that time.
    cellsOf('gatherer-baskets').forEach((c, n) => {
      const then = SPECIES.filter((x) => honeyPerSecond(x.id) * NECTAR_SECONDS * 50 <= cellPrice(c))
      for (const x of then) expect(GATHERER_CARRY[n + 1], `${c.id} ${x.id}`).toBeGreaterThanOrEqual(honeyPerSecond(x.id) * NECTAR_SECONDS)
    })
  })

  it('a gatherer pops a burst puff, then takes its bits', () => {
    const s = field({})
    s.hives = [newHive(24, 'right')]
    hive(s).skills.gatherers = 1
    s.plots[0] = null // (five bits of 2: just a basketful)
    s.nextPuff = Infinity
    s.puffs = [{ id: 700, from: [4, 1], to: [4, 1], age: 1, life: 600, honey: 2, kind: 'burst' }]
    tick(s, 0.1, Infinity, noLuck)
    expect(hive(s).gatherers![0].target).toBe(700)
    tick(s, 3, Infinity, noLuck)
    expect(s.puffs.some((p) => p.kind === 'burst')).toBe(false) // popped
    tick(s, 30, Infinity, noLuck)
    expect(s.puffs).toEqual([]) // and its bits gathered
    expect(s.honey).toBeGreaterThan(0)
  })

  it('the hive rumbles: full flowers near it let their pollen go, worth a share of theirs', () => {
    const s = field({ 17: ['common-daisy', true], 10: ['common-daisy', true] }) // 1 and 2 patches above the hive
    s.hives = [newHive(24, 'right')]
    hive(s).bees[0].path = []
    s.nextPuff = Infinity
    expect(s.nextRumble).toBeUndefined()
    tick(s, 1, Infinity, noLuck)
    expect(s.puffs).toEqual([]) // no Rumbling hive, no rumble
    hive(s).skills.rumble = 1
    tick(s, 1, Infinity, noLuck)
    expect(s.nextRumble).toBeCloseTo(300 - 1)
    s.nextRumble = 0.5
    s.plots[17]!.idle = s.plots[10]!.idle = flowerFill(undefined, 'common-daisy') + 1 // both full (not yet loosened by the wind)
    tick(s, 1, Infinity, noLuck)
    expect(s.rumbles).toBe(1)
    expect(s.puffs.map((p) => p.at)).toEqual([17]) // only the 8 patches round the hive
    expect(s.puffs[0].honey).toBeCloseTo(RUMBLE_WORTH[0] * plotNectar(s)[17])
    expect(s.plots[17]!.idle).toBeLessThan(1) // filling again
    expect(s.nextRumble).toBeCloseTo(300 - 0.5)
    // Rumble reach shakes further out; Deep rumble makes it worth more.
    hive(s).skills['rumble-reach'] = 1
    hive(s).skills['rumble-worth'] = 2
    hive(s).skills.rumble = 4 // every minute
    s.puffs = []
    s.nextRumble = 0.5
    s.plots[17]!.idle = s.plots[10]!.idle = flowerFill(undefined, 'common-daisy') + 1
    tick(s, 1, Infinity, noLuck)
    expect(s.puffs.map((p) => p.at).sort()).toEqual([10, 17])
    expect(s.puffs[0].honey).toBeCloseTo(RUMBLE_WORTH[2] * plotNectar(s)[17])
    expect(s.nextRumble).toBeCloseTo(60 - 0.5)
  })

  it('meadow seeds last a bit longer than pollen and fade, or burst, over the field', () => {
    expect(MEADOW_SEED_LIFE).toBeGreaterThan(PUFF_LIFE)
    for (const burst of [0, 1]) for (const roll of [0.04, 0.3, 0.6, 0.9]) { // in from every side
      const s = newGame()
      Object.assign(hive(s).skills, { 'wild-seeds': 1, linger: LINGER.length - 1, ...(burst ? { 'seed-burst': 1 } : {}) })
      s.nextPuff = Infinity
      s.nextSeed = 0
      tick(s, 0.1, Infinity, () => roll)
      const seed = s.puffs.find((p) => p.seed)!
      expect(seed.life).toBe(MEADOW_SEED_LIFE) // Linger is for pollen
      for (let t = 0; t < MEADOW_SEED_LIFE - 0.3; t += 0.1) tick(s, 0.1, Infinity, () => roll)
      expect(s.puffs).toContain(seed)
      expect(puffInField(seed)).toBe(true)
      for (let t = 0; t < 0.5; t += 0.1) tick(s, 0.1, Infinity, () => roll)
      expect(s.puffs.some((p) => p.seed)).toBe(false)
      expect(s.puffs).toHaveLength(burst ? SEED_BURST_PIECES : 0)
    }
  })

  it('nothing drifts out of the field: it all ends its life over it', () => {
    let roll = 5
    const rng = () => (roll = (roll * 16807) % 2147483647) / 2147483647 // the same rolls every run
    const s = field({ 0: ['common-daisy', true], 6: ['common-daisy', true], 42: ['common-daisy', true], 48: ['common-daisy', true] })
    s.hives = [newHive(24, 'right')]
    Object.assign(hive(s).skills, { 'wild-seeds': 1, linger: LINGER.length - 1, 'swift-scent': 3, 'sweet-scent': 3 })
    const been = new Set<number>()
    let seen = 0
    for (let t = 0; t < 600; t += 0.1) {
      tick(s, 0.1, Infinity, rng)
      for (const p of s.puffs) {
        if (puffInField(p)) been.add(p.id)
        else expect(been.has(p.id)).toBe(false) // only ever on its way in
      }
      seen = been.size
    }
    expect(seen).toBeGreaterThan(50)
  })

  it('a seed nobody catches in its time bursts into pollen, with Bursting seeds', () => {
    const seed = (): Puff => ({ id: 800, from: [3, 3], to: [3, 3], age: 0, life: 5, honey: 0, seed: 'oxeye-daisy', parents: ['oxeye-daisy', 'common-daisy'] })
    const s = field({})
    s.puffs = [seed()]
    tick(s, 20, Infinity, noLuck)
    expect(s.puffs).toEqual([]) // without it, the seed is simply gone
    hive(s).skills['seed-burst'] = 1
    s.puffs = [seed()]
    tick(s, 6, Infinity, noLuck)
    expect(s.puffs.some((p) => p.seed)).toBe(false)
    expect(s.puffs).toHaveLength(SEED_BURST_PIECES)
    const worth = (honeyPerSecond('oxeye-daisy') + honeyPerSecond('common-daisy')) / 2 * NECTAR_SECONDS
    expect(seedWorth(seed())).toBeCloseTo(worth) // what its two flowers' pollen is, on average
    for (const p of s.puffs) expect(p.honey).toBeCloseTo((worth * SEED_BURST[0]) / SEED_BURST_PIECES)
    expect(s.puffs.every((p) => p.kind === 'bit')).toBe(true)
  })
})

describe('the sunbeam of the irises', () => {
  type Board = { from: SpeciesId; to: SpeciesId; at: number; flowers: [number, SpeciesId, number?][]; bees?: number[][] }
  /** One garden that solves each iris. */
  const BOARDS: Board[] = [
    { from: 'madonna-lily', to: 'easter-lily', at: 0, flowers: [[1, 'madonna-lily'], [17, 'madonna-lily']], bees: [[17, 0]] },
    { from: 'easter-lily', to: 'tiger-lily', at: 22, flowers: [[21, 'easter-lily'], [27, 'easter-lily']], bees: [[25, 26, 27, 22, 23]] },
    { from: 'tiger-lily', to: 'stargazer-lily', at: 48, flowers: [[1, 'madonna-lily'], [17, 'madonna-lily'], [7, 'easter-lily'], [47, 'easter-lily']], bees: [[17, 0, 7, 48]] },
    { from: 'stargazer-lily', to: 'regal-lily', at: 8, flowers: [[1, 'madonna-lily'], [17, 'madonna-lily'], [9, 'easter-lily'], [25, 'easter-lily'], [15, 'tiger-lily'], [31, 'tiger-lily'], [7, 'stargazer-lily'], [23, 'stargazer-lily']], bees: [[17, 8], [25, 8], [31, 8], [23, 8]] },
    { from: 'regal-lily', to: 'golden-rayed-lily', at: 43, flowers: [[1, 'madonna-lily'], [17, 'madonna-lily'], [0, 'easter-lily'], [6, 'easter-lily'], [13, 'tiger-lily'], [47, 'tiger-lily'], [42, 'stargazer-lily'], [48, 'stargazer-lily']], bees: [[17, 0, 13, 48, 43]] },
    { from: 'snowdrop', to: 'harebell', at: 17, flowers: [[10, 'snowdrop']], bees: [[17, 10, 3]] },
    { from: 'harebell', to: 'bluebell', at: 2, flowers: [[9, 'snowdrop'], [3, 'harebell']], bees: [[23, 16, 9, 2, 3], [17, 10, 3, 2, 9]] },
    { from: 'bluebell', to: 'snakes-head', at: 17, flowers: [[10, 'snowdrop'], [9, 'bluebell']], bees: [[17, 10, 9], [17, 16, 9, 10]] },
    { from: 'snakes-head', to: 'foxglove', at: 8, flowers: [[15, 'snowdrop'], [16, 'harebell'], [9, 'bluebell']], bees: [[23, 22, 15, 16, 9, 8], [17, 10, 9, 16, 15, 8]] },
    { from: 'foxglove', to: 'crown-imperial', at: 10, flowers: [[18, 'snowdrop'], [16, 'harebell'], [17, 'bluebell'], [15, 'madonna-lily'], [19, 'madonna-lily']], bees: [[25, 18, 19, 16, 17, 10], [23, 16, 17, 18, 11, 10], [17, 18, 19, 16, 9, 10]] },
    { from: 'crown-imperial', to: 'canterbury-bells', at: 10, flowers: [[18, 'snowdrop'], [16, 'harebell'], [17, 'bluebell'], [15, 'madonna-lily'], [19, 'madonna-lily']], bees: [[25, 18, 19, 16, 17, 10], [25, 18, 17, 16, 9, 10], [23, 16, 15, 18, 17, 10], [23, 16, 17, 18, 11, 10], [17, 18, 19, 16, 9, 10], [17, 16, 15, 18, 11, 10]] },
    { from: 'yellow-flag', to: 'japanese-iris', at: 39, flowers: [[11, 'yellow-flag', 0]] },
    { from: 'japanese-iris', to: 'dutch-iris', at: 39, flowers: [[11, 'yellow-flag', 0], [25, 'blue-daisy']] },
    { from: 'dutch-iris', to: 'gladwyn-iris', at: 10, flowers: [[14, 'yellow-flag', 0], [19, 'red-tulip']], bees: [[17, 10]] },
    { from: 'gladwyn-iris', to: 'hungarian-iris', at: 10, flowers: [[14, 'yellow-flag', 0], [17, 'golden-marguerite'], [19, 'red-tulip']], bees: [[25, 18, 11, 10], [23, 16, 9, 10]] },
    { from: 'hungarian-iris', to: 'peacock-iris', at: 17, flowers: [[8, 'yellow-flag', 0], [9, 'blue-daisy'], [11, 'golden-marguerite'], [13, 'red-tulip']], bees: [[17, 18, 19, 12], [17, 10], [17, 16, 15]] },
    { from: 'peacock-iris', to: 'blue-flag', at: 11, flowers: [[8, 'yellow-flag', 0], [36, 'yellow-flag', 1], [39, 'yellow-flag', 0]] },
    { from: 'blue-flag', to: 'netted-iris', at: 31, flowers: [[25, 'yellow-flag', 0], [30, 'yellow-flag', 0], [33, 'yellow-flag', 1], [37, 'yellow-flag', 1], [39, 'blue-flag'], [40, 'yellow-flag', 0]] },
    { from: 'netted-iris', to: 'bearded-iris', at: 11, flowers: [[8, 'yellow-flag', 0], [12, 'red-tulip'], [36, 'yellow-flag', 1], [37, 'blue-daisy'], [39, 'yellow-flag', 0]] },
    { from: 'bearded-iris', to: 'copper-iris', at: 29, flowers: [[1, 'yellow-flag', 0], [2, 'bearded-iris', 3], [5, 'red-tulip'], [36, 'golden-marguerite'], [43, 'yellow-flag', 1], [44, 'yellow-flag', 0]] },
    { from: 'copper-iris', to: 'black-iris', at: 25, flowers: [[4, 'yellow-flag', 0], [5, 'red-tulip'], [16, 'yellow-flag', 0], [18, 'bearded-iris', 2], [19, 'yellow-flag', 1], [23, 'golden-marguerite'], [26, 'blue-daisy'], [37, 'yellow-flag', 1], [39, 'blue-flag'], [40, 'yellow-flag', 0]] },
    { from: 'black-iris', to: 'spanish-iris', at: 32, flowers: [[4, 'yellow-flag', 0], [5, 'blue-daisy'], [18, 'bearded-iris', 2], [19, 'yellow-flag', 1], [26, 'golden-marguerite'], [31, 'yellow-flag', 0], [33, 'yellow-flag', 0], [38, 'yellow-flag', 1], [39, 'yellow-flag', 0]] },
    { from: 'spanish-iris', to: 'siberian-iris', at: 39, flowers: [[0, 'blue-flag'], [2, 'blue-flag'], [4, 'bearded-iris', 3], [14, 'yellow-flag', 1], [15, 'blue-daisy'], [18, 'blue-flag'], [20, 'red-tulip'], [44, 'yellow-flag', 1], [46, 'yellow-flag', 0]] },
    { from: 'siberian-iris', to: 'florentine-iris', at: 37, flowers: [[14, 'yellow-flag', 0], [15, 'blue-flag'], [16, 'bearded-iris', 3], [20, 'golden-marguerite'], [21, 'blue-daisy'], [30, 'red-tulip'], [35, 'blue-flag'], [36, 'blue-flag'], [42, 'yellow-flag', 1], [44, 'yellow-flag', 0]] },
    { from: 'florentine-iris', to: 'mourning-iris', at: 1, flowers: [[0, 'yellow-flag', 0], [2, 'blue-flag'], [3, 'red-tulip'], [4, 'bearded-iris', 2], [5, 'blue-daisy'], [14, 'blue-flag'], [18, 'blue-flag'], [28, 'yellow-flag', 1], [30, 'blue-flag'], [31, 'golden-marguerite'], [32, 'yellow-flag', 0]] },
  ]
  function lay(flowers: Board['flowers'], bees: number[][] = []): GameState {
    const s = field(Object.fromEntries(flowers.map(([i, id]) => [i, [id, true] as [SpeciesId, boolean]])))
    s.hives[0].at = CENTRE
    for (const [i, , turn] of flowers) if (turn) s.plots[i]!.turn = turn
    if (bees.length) {
      const h = (s.hives = [newHive(CENTRE, 'right')])[0]
      h.skills = { 'worker-bee': 1, 'more-bees': Math.min(4, bees.length - 1), 'longer-paths': 5, ...(bees.length > 5 ? { 'carpenter-bee': 1 } : {}) }
      resetBees(h)
      bees.forEach((path, k) => (h.bees[k].path = path))
    }
    return s
  }
  /** Plant a seed bred from two of `from`, nearly grown, and let it bloom. */
  function bloom(s: GameState, at: number, from: SpeciesId, parents: [SpeciesId, SpeciesId] | null = [from, from]) {
    s.plots[at] = { id: s.nextId++, species: from, growth: growthNeeded(from) * (1 - 1e-12), ...(parents ? { parents } : {}) }
    tick(s, 1 + growthNeeded(from) * 1e-11, 1, noLuck)
    return s.plots[at]!.species
  }

  it('enters from the right, in the row of the Yellow Flag nearest the top right corner', () => {
    expect(sunlight(lay([[8, 'blue-flag']]))).toEqual([])
    const s = lay([[44, 'yellow-flag'], [12, 'yellow-flag']])
    expect(sunlight(s).some((r) => r.at === 13 && r.way === 3)).toBe(true)
    s.plots[12]!.growth = 0 // only in bloom
    expect(sunlight(s).some((r) => r.at === 48 && r.way === 3)).toBe(true)
    expect(sunlight(s).some((r) => r.at === 13)).toBe(false)
  })

  it('a Yellow Flag bends it, one way or the other; the hive stops it', () => {
    const s = lay([[3, 'yellow-flag']])
    expect(sunlight(s).map((r) => r.at).sort((a, b) => a - b)).toEqual([3, 4, 5, 6, 10, 17]) // down to the hive
    expect(turnIris(s, 3)).toBe(true)
    expect(sunlight(s).map((r) => r.at).sort((a, b) => a - b)).toEqual([3, 4, 5, 6]) // up, off the field
    expect(turnIris(s, 4)).toBe(false)
    s.plots[4] = { id: 99, species: 'blue-flag', growth: growthNeeded('blue-flag') }
    expect(turnIris(s, 4)).toBe(false)
  })

  it('a Blue Flag splits it to both sides, flowers colour it, and a Bearded Iris joins what reaches it', () => {
    const split = sunlight(lay([[19, 'blue-flag'], [16, 'yellow-flag']])).find((r) => r.at === 19)!
    expect(split.out).toEqual([0, 2])
    const s = lay([[19, 'red-tulip'], [18, 'blue-daisy'], [16, 'yellow-flag']])
    expect(sunlight(s).find((r) => r.at === 17)!.colours).toEqual(['blue']) // the last colour it went through
    const joined = lay([[9, 'yellow-flag'], [10, 'golden-marguerite'], [11, 'blue-flag'], [13, 'blue-daisy'], [37, 'bearded-iris'], [39, 'yellow-flag']])
    expect(sunlight(joined).some((r) => r.at === 37 && r.outColours.join() === 'yellow,blue')).toBe(true)
  })

  it('light along the same line is one beam, each colour once, and the same on both sides of a patch\'s edge', () => {
    for (const { flowers } of BOARDS) {
      const beams = beamsOf(sunlight(lay(flowers)))
      const on = new Map(beams.map((b) => [`${b.at}-${b.side}`, b.colours.join()]))
      expect(on.size).toBe(beams.length)
      for (const b of beams) {
        expect(new Set(b.colours).size).toBe(b.colours.length)
        const next = on.get(`${b.at + [-FIELD_SIDE, 1, FIELD_SIDE, -1][b.side]}-${(b.side + 2) % 4}`)
        const col = b.at % FIELD_SIDE
        const fence = (b.side === 1 && col === FIELD_SIDE - 1) || (b.side === 3 && col === 0)
        if (next !== undefined && !fence) expect(next).toBe(b.colours.join())
      }
    }
  })

  it('every iris blooms from a seed of two of the one before it, in its light', () => {
    for (const { from, to, at, flowers, bees = [] } of BOARDS) {
      expect(bloom(lay(flowers, bees), at, from), to).toBe(to)
      expect(bloom(lay(flowers, bees), at, from, null), to).toBe(from) // not from any other seed
      for (const [k] of bees.entries()) expect(bloom(lay(flowers, bees.filter((_, j) => j !== k)), at, from), `${to} without bee ${k + 1}`).toBe(from)
      for (const [k] of flowers.entries()) expect(bloom(lay(flowers.filter((_, j) => j !== k), bees), at, from), `${to} without ${flowers[k]}`).toBe(from)
    }
  })

  it('a growth spurt blooms even the latest flowers, sports and all', () => {
    for (const { from, to, at, flowers, bees } of BOARDS) {
      const s = lay(flowers, bees)
      if (!bees) s.hives = [newHive(CENTRE, 'right')]
      for (const c of TENDING_CLUSTERS) s.hives[0].skills[c.id] = c.steps.length
      s.plots[at] = { id: 99, species: from, growth: growthNeeded(from) * (1 - 1e-9), parents: [from, from], spurt: 5 }
      for (let k = 0; k < 120; k++) tick(s, 1 / 60, Infinity, noLuck)
      expect(s.plots[at]!.species, to).toBe(to)
      expect(s.codex).toContain(to)
    }
  })

  it('wants each beam as its riddle says: crossing, mixed, or from opposite sides', () => {
    const as = (id: SpeciesId, ...beams: [0 | 1 | 2 | 3, Colour[]][]) =>
      bloomAs(id, { neighbors: [], tended: false, parents: [id, id], light: () => beams.map(([way, colours]) => ({ way, colours })) })
    expect(as('peacock-iris', [3, []], [0, []])).toBe('blue-flag')
    expect(as('peacock-iris', [3, []], [1, []])).toBe('peacock-iris') // meeting, not crossing
    expect(as('peacock-iris', [3, []], [0, ['blue']])).toBe('peacock-iris')
    expect(as('blue-flag', [3, []], [1, []])).toBe('netted-iris')
    expect(as('blue-flag', [3, []], [0, []])).toBe('blue-flag')
    expect(as('netted-iris', [3, ['red']], [0, ['blue']])).toBe('bearded-iris')
    expect(as('netted-iris', [3, ['red']], [1, ['blue']])).toBe('netted-iris') // from opposite sides: no crossing
    expect(as('netted-iris', [0, ['red', 'blue']], [2, ['red', 'blue']])).toBe('netted-iris')
    expect(as('bearded-iris', [3, ['red', 'yellow']])).toBe('copper-iris')
    expect(as('bearded-iris', [3, ['red']], [1, ['yellow']])).toBe('bearded-iris') // two beams, not one
    expect(as('copper-iris', [3, ['red', 'yellow', 'blue']])).toBe('black-iris')
    expect(as('copper-iris', [3, ['red', 'blue']], [0, ['yellow']])).toBe('copper-iris') // all three, but not in one beam
    expect(as('black-iris', [0, ['yellow', 'blue']], [3, ['yellow', 'blue']])).toBe('spanish-iris')
    expect(as('black-iris', [0, ['yellow', 'blue']], [2, ['yellow', 'blue']])).toBe('black-iris') // from opposite sides
    expect(as('black-iris', [0, ['yellow']], [3, ['blue']])).toBe('black-iris') // one colour each
    expect(as('spanish-iris', [0, ['red', 'blue']], [2, ['red', 'blue']])).toBe('siberian-iris')
    expect(as('spanish-iris', [0, ['red']], [2, ['blue']])).toBe('spanish-iris')
  })

  it('two lilies of a kind are one place to a bee', () => {
    const s = lay([[17, 'madonna-lily'], [1, 'madonna-lily']], [[17, 10, 3]])
    const h = s.hives[0]
    const b = h.bees[0]
    expect(beeRoute(s, h, b)).toEqual([17, 1, 17, 24]) // the door cuts its old path: 10 is not beside where it comes out
    expect(nextPathSteps(s, h, [17]).sort((x, y) => x - y)).toEqual([0, 2, 8])
    expect(setBeePath(s, 24, 0, [17, 10]).ok).toBe(false)
    expect(setBeePath(s, 24, 0, [17, 0, 7]).ok).toBe(true)
    expect(beeFlight(s, h, b).map((x) => x.at)).toEqual([17, 1, 0, 7, 0, 1, 17, 24]) // and back through it
    expect(beeFlight(s, h, b).map((x) => x.hop)).toEqual([false, true, false, false, false, false, true, false])
    expect(pathName(s, h, b.path)).toBe('3 patches') // a door takes one step
    const seen: number[] = []
    for (let k = 0; k < 64; k++) {
      tick(s, 0.1, Infinity, noLuck)
      const at = beeTarget(s, h, b)
      if (seen.at(-1) !== at) seen.push(at)
    }
    expect(seen).toEqual([17, 1, 0]) // two legs, and hardly any time in between
    s.plots[1] = null
    expect(beeRoute(s, h, b)).toEqual([17, 24]) // no twin, no door
    // Of three, the two oldest; a growing one is no door.
    s.plots[40] = { id: 900, species: 'madonna-lily', growth: growthNeeded('madonna-lily') }
    s.plots[41] = { id: 901, species: 'madonna-lily', growth: growthNeeded('madonna-lily') }
    expect([...doorsOn(s)]).toEqual([[17, 40], [40, 17]])
    s.plots[40]!.growth = 1
    expect(doorsOn(s).get(17)).toBe(41)
    // Out on one side and home on the other: a loop.
    const r = lay([[21, 'easter-lily'], [27, 'easter-lily']], [[25, 26, 27, 22, 23]])
    expect(beeRoute(r, r.hives[0], r.hives[0].bees[0])).toEqual([25, 26, 27, 21, 22, 23, 24])
  })

  it('a growing bell hears the last three notes a bee has rung since home', () => {
    const board = (to: SpeciesId) => BOARDS.find((b) => b.to === to)!
    const { flowers, bees } = board('bluebell')
    // Notes from before are forgotten; one between spoils the tune.
    expect(bloom(lay([...flowers, [16, 'snowdrop']], bees), 2, 'harebell')).toBe('bluebell')
    expect(bloom(lay([[10, 'snowdrop'], [3, 'harebell']], [[17, 10, 3]]), 17, 'snowdrop')).toBe('snowdrop')
    // A growing bell does not ring.
    const s = lay([[10, 'snowdrop'], [3, 'harebell']], [[17, 10, 3]])
    s.plots[3]!.growth = 1
    expect(bellAt(s, 3)).toBeUndefined()
    expect(bloom(s, 17, 'snowdrop')).toBe('harebell')
    // Two snowdrops echo as well as one rung twice.
    expect(bloom(lay([[17, 'snowdrop'], [10, 'snowdrop']], [[17, 10, 3]]), 3, 'snowdrop')).toBe('harebell')
    expect(bloom(lay([[17, 'snowdrop'], [10, 'snowdrop'], [3, 'snowdrop']], [[17, 10, 3, 2]]), 2, 'snowdrop')).toBe('harebell')
    // Two bees with the same row are no chessboard, nor is one bee alone.
    const rows = board('snakes-head')
    expect(bloom(lay(rows.flowers, [rows.bees![0], rows.bees![0]]), 17, 'bluebell')).toBe('bluebell')
    expect(bloom(lay(rows.flowers, [rows.bees![1]]), 17, 'bluebell')).toBe('bluebell')
    // Without its door the round comes to nothing.
    const round = board('crown-imperial')
    expect(bloom(lay(round.flowers.filter(([i]) => i !== 15), round.bees), 10, 'foxglove')).toBe('foxglove')
  })

  it('the slots on a growing bell fill with the right notes as bees bring them', () => {
    const [a, b, c] = [{ at: 1, kind: 'snowdrop' }, { at: 2, kind: 'harebell' }, { at: 3, kind: 'bluebell' }] as const
    const [A, B, C] = [a.kind, b.kind, c.kind]
    const _ = undefined
    expect(fillTunes('echo', [])).toEqual([[_, _]])
    expect(fillTunes('echo', [[[a]]])).toEqual([[A, _]])
    expect(fillTunes('echo', [[[b, a]], [[c, a, a]]])).toEqual([[A, A]])
    expect(fillTunes('answer', [])).toEqual([[_, _], [_, _]])
    expect(fillTunes('answer', [[[a, b]]])).toEqual([[A, B], [_, _]])
    expect(fillTunes('answer', [[[a, b]], [[b]]])).toEqual([[A, B], [B, _]])
    // One bee can't play both, and another bell of the same kind is not the same bell.
    expect(fillTunes('answer', [[[a, b], [b, a]]])).toEqual([[A, B], [_, _]])
    expect(fillTunes('answer', [[[a, b]], [[b, { at: 9, kind: 'snowdrop' }]]])).toEqual([[A, B], [B, _]])
    // A round: the right notes from the first on; a wrong one fills nothing.
    expect(fillTunes('round', [[[a, b, c]], [[b, c, a]]])).toEqual([[A, B, C], [B, C, A], [_, _, _]])
    expect(fillTunes('round', [[[a, b, c]], [[b, c, a]], [[c, b, a]]])).toEqual([[A, B, C], [B, C, A], [C, _, _]])
    expect(fillTunes('changes', [])).toHaveLength(6)
    // A chessboard: two bells taking turns.
    expect(fillTunes('chequer', [[[a, b, a]]])).toEqual([[A, B, A], [_, _, _]])
    expect(fillTunes('chequer', [[[a, b, a]], [[b, a, b]]])).toEqual([[A, B, A], [B, A, B]])
    expect(fillTunes('chequer', [[[a, b, a]], [[b, a, c]]])).toEqual([[A, B, A], [B, A, _]])
    // On a patch: only a seed that can become the next bell has slots, and only visits made count.
    const s = lay([[10, 'snowdrop']], [[17, 10, 3]])
    const seed = { id: 900, species: 'snowdrop', growth: 0, parents: ['snowdrop', 'snowdrop'] } as Flower
    s.plots[17] = seed
    s.codex.push('snowdrop')
    expect(tuneSlots(s, 17, () => false)).toEqual([[_, _]])
    expect(tuneSlots(s, 17, () => true)).toEqual([[A, A]])
    delete seed.parents
    expect(tuneSlots(s, 17, () => true)).toBeUndefined()
  })

  it('no long path alone does what a lily wants', () => {
    const far = (p: number[]) => {
      const s = lay([], [p])
      s.hives[0].skills['longer-paths'] = 11
      return s
    }
    expect(bloom(far([17, 10, 3, 2, 1, 0]), 0, 'madonna-lily')).toBe('madonna-lily')
    expect(bloom(far([25, 26, 27, 20, 19, 18, 17]), 26, 'easter-lily')).toBe('easter-lily')
    expect(bloom(far([17, 10, 3, 2, 1, 0]), 0, 'tiger-lily')).toBe('tiger-lily')
    // Four kinds round it, but two bees share a side.
    const court = BOARDS.find((b) => b.to === 'regal-lily')!
    expect(bloom(lay(court.flowers, [[17, 8], [25, 8], [31, 8], [17, 8]]), 8, 'stargazer-lily')).toBe('stargazer-lily')
  })

  it('a bee takes the colour of the light it flies through, until other light or home', () => {
    const s = lay([[14, 'yellow-flag', 0], [17, 'golden-marguerite'], [19, 'red-tulip']], [[25, 18, 17, 16, 9]])
    const h = s.hives[0]
    const worn = () => beeColours(s, h, h.bees[0], dyeAt(s)).map((c) => c.join())
    // Out over red then yellow light, back over them the other way round, and clean again from home.
    expect(worn()).toEqual(['', '', 'red', 'red', 'yellow', 'yellow', 'yellow', 'yellow', 'red', 'red'])
    expect(dyeAt(s).get(17)).toBeUndefined() // the Golden Marguerite changes the light: no colour to take there
    expect(dyeAt(s).get(14)).toEqual(['yellow']) // a mirror only bends it
    s.plots[19] = null // only white light left, and the Golden Marguerite's yellow
    expect(worn()).toEqual(['', '', '', '', 'yellow', 'yellow', 'yellow', 'yellow', 'yellow', 'yellow'])
    s.plots[14] = null
    expect(worn().join('')).toBe('')
  })

  it('coloured bees: one bee for each colour, wearing no other, and awake', () => {
    const as = (...bees: Colour[][][]) => bloomAs('gladwyn-iris', { neighbors: [], tended: false, parents: ['gladwyn-iris', 'gladwyn-iris'], bees: () => bees })
    expect(as([['yellow']], [['red']])).toBe('hungarian-iris')
    expect(as([['red'], ['yellow']])).toBe('gladwyn-iris') // one bee, both colours
    expect(as([['red'], ['yellow']], [['red']])).toBe('hungarian-iris')
    expect(as([['red', 'yellow']], [['red', 'yellow']])).toBe('gladwyn-iris') // mixed
    const s = lay([[14, 'yellow-flag', 0], [19, 'red-tulip']], [[17, 10]])
    s.hives[0].bees[0].asleep = true
    expect(bloom(s, 10, 'dutch-iris')).toBe('dutch-iris')
  })

  it('light running into a Bearded Iris\'s arrow stops there', () => {
    const s = lay([[8, 'bearded-iris', 1], [9, 'yellow-flag', 0], [1, 'yellow-flag', 0]])
    expect(sunlight(s).find((r) => r.at === 8)?.out).toEqual([1]) // from above, out to the right
    s.plots[8]!.turn = 0
    expect(sunlight(s).find((r) => r.at === 8)?.out).toEqual([])
  })

  it('the sunlight coming in stays white to the first flower that changes it, whatever runs back against it', () => {
    // A Bearded Iris sends the light straight back through the Blue Daisy, out along its own row.
    const s = lay([[8, 'yellow-flag', 0], [12, 'blue-daisy'], [15, 'bearded-iris', 0]])
    const at = (i: number, side: number) => beamsOf(sunlight(s)).find((b) => b.at === i && b.side === side)?.colours
    expect([at(13, 1), at(13, 3), at(12, 1), at(12, 3)]).toEqual([[], [], [], ['blue']])
  })
})
