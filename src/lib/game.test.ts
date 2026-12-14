import { describe, expect, it } from 'vitest'
import {
  FAMILIES, HYBRIDS, PLACEHOLDER_FAMILIES, SPECIES, WILD_SPECIES, bloomAs, breed, familyOf, findHybrid, species, speciesIn,
  type SpeciesId, type Surroundings,
} from './species'
import {
  bagFull, puffHoney, setBeePath, beeRoute, hivePaths, learnHiveSkill, learnHiveCell, newHive as makeHive, resetBees, pathCells, pathMax, pathName, CENTRE, inBloom, timeToBloom,
  discardSeed, orthogonalNeighbors, moveFlower, isMature, newGame, plant, hiveOn,
  tick, plotNectar, honeyMultipliers, honeyPerMinute, hiveHoneyPerMinute,
  underThorns, needsHost, digUp, plotTimeToBloom, bagSize,
  nextPrice, setBeeAsleep, setPaused, wildSeeds, seedFamilies, newFamilyChance, beeHoneyPerMinute,
  catchPuff, puffSpot, puffShown, puffWeight, pollenReady, pollenWorth, flowerFill, pollenIn, plotFill, plotWarmth, plotGrowthRate, inBed, bedsOn,
  type Bee, type Puff, type Flower, type GameState, type Hive, type Facing,
} from './game'
import {
  placeHiveForOldSave, refundRemovedHiveSkills, toFixedHive, toGrowingPaths, toHiveTree, toHoneyJar, toNoStorage, toPollen, toDriftingSeeds, toBeePaths, toSpokedTree, toSpeciesCells, toPollenPrices, toEvenRanks, toSeedPuffs, toSeedingCell, toBreakChapter, toWiderField, widerIndex,
  type OldState,
} from './legacy'
import {
  BEE_LEG_SECONDS, BIZARRE_ROAD, BREAK_SECONDS, FIELD_SIDE, MOST_PUFFS, NECTAR_SECONDS, SEED_REST_SECONDS, SEED_BAG_SIZE,
  GOLDEN_HONEY, PUFF_SECONDS, PUFF_LIFE, WIND_SECONDS, WIND_SHARE, FILL_SECONDS, FILL_STEP, WILD_PUFF_HONEY, WILD_PUFF_SECONDS, WILD_PUFFS_AT_ONCE,
  FIRST_SEED_WAITS, seedRestOf, SEED_SECONDS, NEW_FAMILY_CHANCE, NEW_FAMILY_STEP,
  THORN_SLOWDOWN, flowerValue, formatDuration, growthNeeded,
  honeyPerSecond, flowerLevel, LEVEL_STEP,
} from './economy'
import { FAMILY_SHAPE, SHAPE_BONUS } from './shapes'
import { beeSpot, swatWasp, waspHealth, waspThreat, type Wasp } from './game'
import { STUNG_SECONDS, WASP_CELLS, WASP_FIRST_SECONDS, WASP_STINGS, WASP_WARN_SECONDS } from './economy'
import { BURST_SCENT, SWIFT_SCENT, shimmerSeconds, WARMTH, WARM_REACH } from './hives'
import { BURST_PIECES, SWIFT_WORTH, SWIFT_SPEED, SHIMMER_SECONDS, SHIMMER_FILL, SHIMMER_MORE, BITTER_WORTH } from './economy'
import { BEE_HEALTH, GUARD_HEALTH, guardRest, MEADOW_SEEDS_PRICE, SWEET_SCENT_PRICE, FAR_SCENT_FAMILY, RICH_MEADOW, GOLDEN_SCENT, SWEET_SCENT, FAR_SCENT, wildPuffSeconds, wildPuffsAtOnce, meadowSeedSeconds } from './hives'
import {
  BASKETS, BEE_SPECIES, BUZZ, PULL, PULL_REACH, LINGER, pullStrength, puffLife, GATHERER_SPEED, GATHERER_REST, QUICK_REST, gathererRest, KNOCK_CHANCE, KNOCK_WORTH, beeSpecies, HIVE_SKILLS, PRICE_BASE, PRICE_RANK, PRICE_RING, QUICK_FILL, TENDING_SECONDS, WORKER_BEE_PRICE, SEEDING_PRICE, hiveSkill, combMult,
  skillPrice, skillNeeds, cantLearn, cantLearnCell, cellsOf, hiveCell, HIVE_CELLS, ownedCells, touching, cellPrice, PRICE_STEP, knockWorth, cellEffect, LONGER_PATHS_PRICE, type HiveSkillId,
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
 * nearest cell for free (cells on the way, with no rank of their skill: they do nothing), then its
 * pollen is paid (given for the test).
 */
function teach(s: GameState, at: number, id: HiveSkillId) {
  const h = hiveOn(s, at)
  if (h) {
    for (let b = skillNeeds(id); b; b = skillNeeds(b.id)) if (!h.skills[b.id]) h.skills[b.id] = 1
    // Grow the comb (breadth first, from the hive) to the nearest cell of the skill not yet had.
    const have = ownedCells(h)
    const from = new Map<string, string | null>()
    const queue = HIVE_CELLS.filter((c) => touching(c.at, [0, 0]) || HIVE_CELLS.some((o) => have.has(o.id) && touching(o.at, c.at)))
    for (const c of queue) from.set(c.id, null)
    let goal: string | undefined
    while (queue.length && !goal) {
      const c = queue.shift()!
      if (c.skill === id && !have.has(c.id)) goal = c.id
      else if (have.has(c.id) || c.skill !== id)
        for (const n of HIVE_CELLS) if (!from.has(n.id) && touching(c.at, n.at)) { from.set(n.id, c.id); queue.push(n) }
    }
    const path: string[] = []
    for (let c = goal && from.get(goal); c; c = from.get(c)) if (!have.has(c)) path.push(c)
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

/** A garden a little way in: a hive on 23, facing right (bee: 24, 25), and a daisy seed in the bag. */
function garden(): GameState {
  const s = newGame()
  s.nextPuff = Infinity // no wild pollen or seeds unless a test asks for them
  s.nextSeed = Infinity
  s.hives = [twoPatchHive(23, 'right')]
  s.seeds = [{ id: 1, species: 'common-daisy', label: 'Common Daisy seed' }]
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
    // A placeholder chapter (irises) has its flowers named, but no way to them yet.
    expect([...reachable].sort()).toEqual(SPECIES.filter((s) => !PLACEHOLDER_FAMILIES.includes(s.family) || WILD_SPECIES.includes(s.id)).map((s) => s.id).sort())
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

  it('a break that has come BIZARRE_ROAD steps turns gold, and stays gold', () => {
    const s = field({ [at(6, 0)]: ['rembrandt-tulip', true], ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((c) => [at(6, c), ['red-tulip', true]])) })
    tick(s, 6 * BREAK_SECONDS, Infinity, noLuck)
    expect([1, 2, 3, 4, 5, 6].map((c) => s.plots[at(6, c)]!.species)).toEqual([
      ...Array(BIZARRE_ROAD - 1).fill('rembrandt-tulip'), ...Array(7 - BIZARRE_ROAD).fill('bizarre-tulip'),
    ])
    expect(s.plots[at(6, 6)]!.flame).toEqual({ from: s.plots[at(6, 0)]!.id, road: 6 })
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
    // A first Viceroy is a discovery; it is Epic, so its seeds open the roses.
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
      expect(breed('red-rose', 'white-rose', rich, () => roll)).toBe('tudor-rose')
      expect(breed('white-rose', 'red-rose', rich, () => roll)).toBe('tudor-rose')
    }
    expect(findHybrid('rembrandt-tulip', 'red-tulip')).toBeUndefined()
    expect(findHybrid('red-rose', 'red-rose')?.result).toBe('black-baccara')
  })

  it('otherwise the newer flower is recessive: the seed takes after the older parent, every time', () => {
    expect(breed('common-daisy', 'oxeye-daisy', plain)).toBe('common-daisy')
    expect(breed('oxeye-daisy', 'common-daisy', plain)).toBe('common-daisy')
    expect(breed('oxeye-daisy', 'oxeye-daisy', plain)).toBe('oxeye-daisy') // two of a kind breed true
    expect(breed('red-rose', 'white-rose', plain)).toBe('red-rose') // the same rarity: the pollinated flower's
    expect(breed('white-rose', 'red-rose', plain)).toBe('white-rose')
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
      expect(bloomAs('tiger-lily', around([]))).toBe('tiger-lily') // bred sports elsewhere too: the Stargazer
      expect(bloomAs('tiger-lily', { ...around([]), parents: ['tiger-lily', 'madonna-lily'] })).toBe('stargazer-lily')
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

  it('wild roses: beside a grown rose they turn red, beside a grown daisy white', () => {
    expect(bloomAs('dog-rose', around([{ species: 'dog-rose', grown: true }]))).toBe('red-rose')
    expect(bloomAs('dog-rose', around([{ species: 'dog-rose', grown: false }]))).toBe('dog-rose')
    expect(bloomAs('dog-rose', around([{ species: 'oxeye-daisy', grown: true }]))).toBe('white-rose')
  })



  it('a species never seen blooms as itself first, so a flower is met before its varieties', () => {
    // A Dog Rose beside a grown daisy, and a tended Moth Orchid, before either is in the codex.
    const s = field({ 24: 'dog-rose', 25: ['common-daisy', true], 17: 'moth-orchid', 18: ['common-daisy', true] })
    s.codex = ['common-daisy']
    s.plots[17]!.tended = true
    tick(s, growthNeeded('moth-orchid'), 0, luck)
    expect(s.plots[24]!.species).toBe('dog-rose')
    expect(s.plots[17]!.species).toBe('moth-orchid')
    // Once known, the next one sports as usual.
    const t = field({ 24: 'dog-rose', 25: ['common-daisy', true] })
    t.codex = ['common-daisy', 'dog-rose']
    tick(t, growthNeeded('dog-rose'), 0, luck)
    expect(t.plots[24]!.species).toBe('white-rose')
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

    it('Shasta Daisy: the peak of a mountain, white daisies just below it', () => {
      const mountain: Cells = {
        [at(3, 2)]: D, [at(3, 3)]: 'oxeye-daisy', [at(3, 4)]: D,
        [at(4, 1)]: 'gerbera', [at(4, 2)]: 'golden-marguerite', [at(4, 3)]: D, [at(4, 4)]: 'blue-daisy', [at(4, 5)]: D,
      }
      expect(grow(mountain, at(2, 3), 'seaside-daisy')).toBe('shasta-daisy')
      expect(grow({ ...mountain, [at(3, 3)]: 'golden-marguerite' }, at(2, 3), 'seaside-daisy')).toBe('seaside-daisy') // the snow is white
      expect(grow({ ...mountain, [at(2, 4)]: D }, at(2, 3), 'seaside-daisy')).toBe('seaside-daisy') // nothing beside the peak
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
    expect(hivePaths(s.hives[0])).toEqual([]) // no bee, no path
    expect(pathMax(s.hives[0], 'line')).toBe(1) // one patch out at first; Longer paths reach further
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
    expect(hivePaths(s.hives[0] as unknown as Hive)).toEqual([[25]])
    toWiderField(s) // only once
    expect(s.plots).toHaveLength(49)
  })

  it('the meadow\'s seeds come early until you have two seeds and flowers together, then rarely', () => {
    const s = newGame()
    hive(s).skills['wild-seeds'] = 1
    s.nextPuff = Infinity
    s.nextSeed = 0
    tick(s, 0.1, Infinity, noLuck)
    const first = s.puffs.find((p) => p.seed)!
    first.age = PUFF_SECONDS / 2
    expect(catchPuff(s, first.id).ok).toBe(true)
    expect(plant(s, s.seeds[0].id, 25).ok).toBe(true) // one flower, no seeds: still quick
    tick(s, 0.1, Infinity, noLuck)
    expect(s.nextSeed).toBeCloseTo(FIRST_SEED_WAITS[1] - 0.1)
    s.nextSeed = 0
    tick(s, 0.1, Infinity, noLuck)
    const second = s.puffs.find((p) => p.seed)!
    second.age = PUFF_SECONDS / 2
    expect(catchPuff(s, second.id).ok).toBe(true) // a flower and a seed: two
    tick(s, 0.1, Infinity, noLuck)
    expect(s.nextSeed).toBeCloseTo(SEED_SECONDS - 0.1)
    expect(SEED_SECONDS).toBeGreaterThanOrEqual(10 * FIRST_SEED_WAITS[1])
  })

  it('seeds drift in from the meadow: caught, an unknown seed grows into a Common Daisy and gets its name', () => {
    const s = newGame()
    s.nextPuff = Infinity
    // No seeds drift in until the hive has Meadow seeds; then the first comes soon.
    tick(s, 120, Infinity, noLuck)
    expect(s.puffs.some((p) => p.seed)).toBe(false)
    s.honey = SWEET_SCENT_PRICE
    expect(learnHiveCell(s, hive(s).at, 'sweet-scent-1').ok).toBe(false) // it grows from Meadow seeds
    s.honey = SWEET_SCENT_PRICE + MEADOW_SEEDS_PRICE
    expect(learnHiveCell(s, hive(s).at, 'wild-seeds-1').ok).toBe(true)
    expect(learnHiveCell(s, hive(s).at, 'sweet-scent-1').ok).toBe(true)
    expect(s.honey).toBe(0)
    expect(s.nextSeed).toBe(FIRST_SEED_WAITS[0])
    tick(s, FIRST_SEED_WAITS[0] + 1, Infinity, noLuck)
    const drifting = s.puffs.filter((p) => p.seed)
    expect(drifting).toHaveLength(1)
    expect(drifting[0].seed).toBe('common-daisy') // only daisies at first
    drifting[0].age = PUFF_SECONDS / 2 // over the field
    expect(catchPuff(s, drifting[0].id).ok).toBe(true)
    expect(s.seeds).toEqual([expect.objectContaining({ species: 'common-daisy', label: 'Unknown seed' })])
    // One at a time: the second comes FIRST_SEED_WAITS[1] after the first is gone.
    tick(s, FIRST_SEED_WAITS[1] - 0.5, Infinity, noLuck)
    expect(s.puffs.some((p) => p.seed)).toBe(false)
    tick(s, 1, Infinity, noLuck)
    const second = s.puffs.find((p) => p.seed)!
    tick(s, PUFF_SECONDS / 2, Infinity, noLuck)
    expect(s.puffs.filter((p) => p.seed)).toHaveLength(1) // no other while it drifts
    second.age = PUFF_SECONDS / 2
    expect(catchPuff(s, second.id).ok).toBe(true)
    expect(plant(s, s.seeds[0].id, 25).ok).toBe(true)
    s.nextSeed = 1e9
    tick(s, 300, Infinity, noLuck)
    expect(s.codex).toEqual(['common-daisy'])
    expect(s.seeds[0].label).toBe('Common Daisy seed') // the one still in the bag, named now
    s.nextSeed = 0.5
    tick(s, 1, Infinity, noLuck)
    expect(s.nextSeed).toBeCloseTo(SEED_SECONDS) // rare once there are two (a seed and a flower), counted once this one is gone
    const third = s.puffs.find((p) => p.seed)!
    fillBag(s)
    third.age = PUFF_SECONDS / 2
    expect(catchPuff(s, third.id).ok).toBe(false) // no room: it drifts past
    // And with the bag full, no more blow in.
    s.nextSeed = 0
    tick(s, 2 * SEED_SECONDS, Infinity, noLuck)
    expect(s.puffs.some((p) => p.seed)).toBe(false)
    expect(s.nextSeed).toBe(0)
    s.seeds.pop()
    tick(s, 1, Infinity, noLuck)
    expect(s.puffs.some((p) => p.seed)).toBe(true) // room again: the next comes
  })

  it('grows, discovers, makes honey, and flowers are pulled up rather than sold', () => {
    const s = garden()
    expect(s.seeds.map((x) => x.species)).toEqual(['common-daisy'])
    s.honey = 1000
    s.seeds.push({ id: 90, species: 'red-tulip', label: 'Seed from a Jay' }, { id: 91, species: 'dog-rose', label: 'Seed from a Blackbird' })
    expect(plant(s, s.seeds[0].id, 23).ok).toBe(false) // the hive stands there
    expect(plant(s, s.seeds[0].id, 22).ok).toBe(true)
    expect(plant(s, s.seeds[0].id, 24).ok).toBe(true)
    expect(plant(s, s.seeds[0].id, 25).ok).toBe(true)
    const honeyBefore = s.honey
    const found = tick(s, 1000, Infinity, noLuck)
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

  it('the bee flies the two patches the hive faces, back the same way, and home', () => {
    const s = garden()
    const h = hive(s)
    expect(h.at).toBe(23)
    expect(hivePaths(h)).toEqual([[24, 25]])
    expect(beeRoute(h, h.bees[0])).toEqual([24, 25, 24, 23])
    h.bees[0].path.way = 'down' // (the rules work for a hive anywhere; the game's one hive stays in the centre)
    expect(hivePaths(h)).toEqual([[30, 37]])
    h.at = 22
    h.bees[0].path.way = 'left'
    expect(hivePaths(h)).toEqual([[21]]) // cut short by the fence
    h.at = 21
    expect(hivePaths(h)).toEqual([[]]) // facing the fence
    expect(beeRoute(h, h.bees[0])).toEqual([21])
    h.at = 26
    h.bees[0].path.way = 'right'
    expect(hivePaths(h)).toEqual([[27]]) // cut short by the fence, never wrapping to the next row
  })

  it('carries the last flower\'s pollen: patch 2 is pollinated and lets a seed go, and both stay in bloom', () => {
    const s = pathField({ 23: ['red-rose', true], 24: ['white-rose', true] })
    const nectar = plotNectar(s)
    leg(s, luck)
    expect(carry(bee(s))).toBe('red-rose')
    leg(s, luck)
    // Plain pollen never makes a hybrid, however lucky: the seed is one of the parents.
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

  it('once the hive learns Rich pollen, a flower in a bed gives rich pollen, which makes a hybrid; pollinated, it stays in its bed', () => {
    // 24 and 25, with 30 and 31 below: a S bed of white roses.
    const bed: Record<number, [SpeciesId, boolean]> = { 24: ['white-rose', true], 25: ['white-rose', true], 30: ['white-rose', true], 31: ['white-rose', true] }
    // Without Rich pollen a bed only shines: its pollen stays plain.
    const plainBed = pathField(bed)
    leg(plainBed, luck)
    leg(plainBed, luck)
    expect(carry(bee(plainBed))).toBe('white-rose')
    expect(bee(plainBed).bag![0].rich).toBeUndefined()
    const s = pathField(bed)
    s.hives[0].skills['rich-nectar'] = 1
    leg(s, luck)
    leg(s, luck)
    expect(bee(s).bag).toEqual([expect.objectContaining({ species: 'white-rose', rich: true })])
    // Rich pollen brought to a red rose makes a Tudor Rose.
    const r = pathField({ 23: ['red-rose', true] })
    bee(r).dust = { species: 'white-rose', from: 25, rich: true }
    leg(r, luck)
    expect(seedOff(r, 23)).toMatchObject({ species: 'tudor-rose', label: 'Red Rose × rich White Rose' })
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
    // The same cross with plain pollen (no bed) gives no hybrid.
    const u = pathField({ 23: ['red-rose', true], 24: ['white-rose', true] })
    for (let k = 0; k < 3; k++) leg(u, luck)
    expect(seedOff(u, 24)?.species).toBe('white-rose')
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
    const s = pathField({ 23: ['red-tulip', true], 24: ['red-tulip', true] })
    delete hive(s).skills.seeding
    tick(s, 8 * BEE_LEG_SECONDS, Infinity, luck)
    expect(flowerSeeds(s)).toHaveLength(0)
    expect(hiveSkill('seeding')).toMatchObject({ spoke: 'blooms', ring: 1, maxRank: 1 })
    expect(skillPrice(hiveSkill('seeding'), 0)).toBe(SEEDING_PRICE)
    expect(cantLearn({ skills: { 'worker-bee': 1 } }, 'tending')).toBe('Grow the comb out to it first: it must touch the hive or a cell you have.')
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

  it('a pollinated flower stays in bloom, lets one seed go, rests before seeding again, and lets none go while the bag is full', () => {
    const s = pathField({ 23: ['red-tulip', true], 24: ['red-tulip', true] })
    leg(s)
    leg(s)
    expect(inBloom(s.plots[24])).toBe(true)
    expect(plotNectar(s)[24]).toBeGreaterThan(0)
    expect(flowerSeeds(s)).toHaveLength(1)
    expect(seedOff(s, 24)).toMatchObject({ species: 'red-tulip', label: 'Red Tulip × Red Tulip' })
    // While it rests, the bee still crosses it but no seed comes from it.
    tick(s, 2 * BEE_LEG_SECONDS, Infinity, noLuck)
    expect(flowerSeeds(s).filter((p) => p.at === 24)).toHaveLength(1)
    // Rested, it seeds again; with the bag full it doesn't, and doesn't rest either.
    tick(s, SEED_REST_SECONDS, Infinity, noLuck)
    expect(s.plots[24]!.resting).toBeDefined()
    s.puffs = []
    delete s.plots[24]!.resting
    fillBag(s)
    tick(s, 8 * BEE_LEG_SECONDS, Infinity, noLuck)
    expect(flowerSeeds(s)).toHaveLength(0)
    expect(s.plots[24]!.resting).toBeUndefined()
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
    expect(plotTimeToBloom(s, 24)).toBeCloseTo((growthNeeded('red-tulip') - 6) / (1 - THORN_SLOWDOWN))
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

  it('staining pollen: a bee keeps lily pollen past flowers of other families', () => {
    const s = pathField({ 23: ['madonna-lily', true], 24: ['dog-rose', true] })
    leg(s)
    expect(carry(bee(s))).toBe('madonna-lily')
    leg(s)
    expect(carry(bee(s))).toBe('madonna-lily') // the rose did not replace it
    const t = pathField({ 23: ['red-tulip', true], 24: ['dog-rose', true] })
    leg(t)
    leg(t)
    expect(carry(bee(t))).toBe('dog-rose') // other pollen is replaced as usual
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
    tick(s, 600, Infinity, noLuck) // ten minutes; the rose and tulip never cross
    expect(s.honey / 10).toBeCloseTo(rate, -1) // the last trip may not be home yet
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
    s.honey = 5000
    expect(learnHiveSkill(s, 22, 'longer-paths').ok).toBe(true)
    expect(s.honey).toBe(5000 - LONGER_PATHS_PRICE) // the first Longer paths is priced by hand, to come soon
    expect(learnHiveSkill(s, 22, 'quick-wings').ok).toBe(false)
    expect(learnHiveSkill(s, 22, 'more-bees').ok).toBe(true)
    expect(learnHiveSkill(s, 22, 'quick-wings').ok).toBe(true)
    expect(learnHiveSkill(s, 22, 'baskets').ok).toBe(true)
    expect(learnHiveSkill(s, 22, 'quick-ripening').ok).toBe(false) // Blooms: Tending and Quick fill first
    expect(learnHiveSkill(s, 22, 'longer-paths').ok).toBe(true)
    expect(learnHiveSkill(s, 22, 'longer-paths').ok).toBe(false) // at its highest rank
    expect(learnHiveSkill(s, 24, 'tending').ok).toBe(false) // no hive there
    // The middle is the hive, no skill. Only the heads of the comb touch it: the Worker bee, which all
    // a bee does needs, and Linger, Meadow seeds and Warm hive, the hive's own, which need none.
    expect(HIVE_CELLS.filter((c) => touching(c.at, [0, 0])).map((c) => c.id).sort()).toEqual(['linger-1', 'warm-hive-1', 'wild-seeds-1', 'worker-bee-1'])
    expect(cantLearn({ skills: {} }, 'wild-seeds')).toBeNull()
    expect(cantLearn({ skills: {} }, 'sweet-scent')).toBe('Grow the comb out to it first: it must touch the hive or a cell you have.')
    expect(cantLearn({ skills: {} }, 'longer-paths')).toBe('Learn Worker bee first.')
    expect(cantLearn({ skills: {} }, 'gatherers')).toBe('Learn Worker bee first.')
    expect(cantLearn({ skills: {} }, 'linger')).toBeNull()
    // The hive's own skills (the pull, scent, warmth: no bee needed) keep to their side of the comb:
    // none of their cells touches anything a bee does, which all grows out of the Worker bee.
    const own = new Set(HIVE_SKILLS.filter((x) => ['pull', 'scent', 'warmth'].includes(x.spoke)).map((x) => x.id))
    for (const c of HIVE_CELLS.filter((x) => own.has(x.skill)))
      for (const o of HIVE_CELLS.filter((x) => !own.has(x.skill))) expect(touching(o.at, c.at), `${c.id} ${o.id}`).toBe(false)
    expect(cantLearnCell({ skills: {} }, 'warm-hive-1')).toBeNull()
    // No cell sits behind a dearer one: some way out from the hive to every cell passes only cells that
    // cost no more than it does.
    const worst = new Map<string, number>()
    for (const c of HIVE_CELLS) if (touching(c.at, [0, 0])) worst.set(c.id, 0)
    for (let changed = true; changed; ) {
      changed = false
      for (const c of HIVE_CELLS)
        for (const o of HIVE_CELLS) {
          if (!worst.has(o.id) || !touching(o.at, c.at)) continue
          const w = Math.max(worst.get(o.id)!, cellPrice(o))
          if (w < (worst.get(c.id) ?? Infinity)) {
            worst.set(c.id, w)
            changed = true
          }
        }
    }
    for (const c of HIVE_CELLS) expect(worst.get(c.id), c.id).toBeLessThanOrEqual(cellPrice(c))
  })

  it('the comb: one cell per rank, each bought once it touches the hive or a cell the hive has', () => {
    // One cell per rank, every cell on its own patch of comb, and every cell reachable from the hive.
    for (const x of HIVE_SKILLS) expect(cellsOf(x.id)).toHaveLength(x.maxRank)
    const key = (c: { at: [number, number] }) => c.at.join(',')
    expect(new Set(HIVE_CELLS.map(key)).size).toBe(HIVE_CELLS.length)
    expect(HIVE_CELLS.some((c) => key(c) === '0,0')).toBe(false)
    const reached = new Set<string>()
    for (let grew = true; grew; ) {
      grew = false
      for (const c of HIVE_CELLS)
        if (!reached.has(c.id) && (touching(c.at, [0, 0]) || HIVE_CELLS.some((o) => reached.has(o.id) && touching(o.at, c.at)))) {
          reached.add(c.id)
          grew = true
        }
    }
    expect(reached.size).toBe(HIVE_CELLS.length)
    // Bumblebees sit just past the last More bees.
    const s = field({})
    s.hives = [newHive(24, 'right')]
    s.honey = 1e9
    expect(learnHiveSkill(s, 24, 'bumblebee').ok).toBe(false) // the hive has its Worker bee: not touching yet
    for (let k = 0; k < 3; k++) expect(learnHiveSkill(s, 24, 'more-bees').ok).toBe(true)
    expect(learnHiveSkill(s, 24, 'bumblebee').ok).toBe(true)
    expect(hive(s).skills['quick-wings']).toBeUndefined()
    // The species still evolve in order, wherever the comb reaches.
    expect(cantLearnCell(hive(s), 'carpenter-bee-1')).toBe('Learn Mason bees first.')
    expect(learnHiveSkill(s, 24, 'longer-paths').ok).toBe(true)
    for (let k = 0; k < 2; k++) expect(learnHiveSkill(s, 24, 'baskets').ok).toBe(true)
    // A cell is bought once; the price is the skill's next rank, whichever of its cells it is.
    const price = nextPrice(hive(s), 'quick-wings')
    const before = s.honey
    expect(learnHiveCell(s, 24, 'quick-wings-1').ok).toBe(true)
    expect(before - s.honey).toBe(price)
    expect(learnHiveCell(s, 24, 'quick-wings-1').ok).toBe(false)
    expect(learnHiveCell(s, 24, 'quick-wings-3').ok).toBe(false) // not touching yet
    // Prices climb steeply ring by ring, and later skills weigh more: the last bee costs millions.
    expect(cellPrice(hiveCell('linger-1')!)).toBe(PRICE_BASE)
    expect(cellPrice(hiveCell('linger-2')!)).toBe(PRICE_BASE * PRICE_STEP)
    expect(cellPrice(hiveCell('gatherers-1')!)).toBe(PRICE_BASE * 40)
    // Each cell tells only what it does: no list of the cells after it.
    for (const c of HIVE_CELLS) {
      const text = cellEffect(hiveSkill(c.skill), cellsOf(c.skill).indexOf(c) + 1)
      expect(text).not.toMatch(/undefined|NaN|, then /)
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
    tick(s, 2 * BEE_LEG_SECONDS, Infinity, noLuck) // 25, then 26
    expect(seedOff(s, 26)).toBeDefined() // a basket of two still crosses neighbours
    expect(bee(s).bag!.map((p) => p.from)).toEqual([25, 26])
    tick(s, 2 * BEE_LEG_SECONDS, Infinity, noLuck) // back past 25 (full again: a third) and home
    expect(s.honey).toBeCloseTo(2 * plotNectar(s)[25]) // only two fit
    expect(bee(s).bag).toBeUndefined()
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

  it('quick fill fills flowers sooner; sweet visits and rich nectar make pollen worth more', () => {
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
    // Rich nectar: pollen from a flower in a bed is worth double.
    delete s.plots[23]!.sweet
    teach(s, 22, 'rich-nectar')
    const t = field({ 23: ['dog-rose', true], 24: ['dog-rose', true], 29: ['dog-rose', true], 30: ['dog-rose', true] })
    t.hives = [newHive(22, 'right')]
    hive(t).skills = { ...h.skills }
    expect(inBed(t)[23]).toBe(true)
    expect(pollenWorth(t, 23)).toBeCloseTo(2 * plotNectar(t)[23] * combMult(hive(t)))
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

  it('each bee flies a line any way it is pointed, any length the hive has; the longest grows with Longer paths', () => {
    const s = field({ 25: ['dog-rose', true], 23: ['red-rose', true] })
    s.hives = [newHive(24, 'right')]
    const h = hive(s)
    h.skills = { 'worker-bee': 1, baskets: 3 }
    s.honey = 5000
    expect(hivePaths(h)).toEqual([[25]]) // one patch at first
    expect(teach(s, 24, 'longer-paths').ok).toBe(true)
    expect(hivePaths(h)).toEqual([[25, 26]])
    expect(setBeePath(s, 24, 0, { shape: 'line', way: 'left' }).ok).toBe(true) // turned for free
    expect(bee(s)).toMatchObject({ stop: 0 })
    expect(bee(s).bag).toBeUndefined()
    expect(beeRoute(h, bee(s))).toEqual([23, 22, 23, 24])
    expect(pathName(h, bee(s).path)).toBe('left, 2 long')
    expect(setBeePath(s, 24, 0, { shape: 'line', way: 'left' }).ok).toBe(false) // already on it
    expect(setBeePath(s, 24, 0, { shape: 'line', way: 'left', size: 3 }).ok).toBe(false) // further than it can fly
    expect(setBeePath(s, 24, 0, { shape: 'loop', way: 'up' }).ok).toBe(false) // no Loops yet
    expect(setBeePath(s, 24, 1, { shape: 'line', way: 'up' }).ok).toBe(false) // no second bee
    expect(setBeePath(s, 25, 0, { shape: 'line', way: 'up' }).ok).toBe(false) // no hive there
    // A short line stays short; the longest grows when the hive learns more.
    expect(setBeePath(s, 24, 0, { shape: 'line', way: 'up', size: 1 }).ok).toBe(true)
    expect(hivePaths(h)).toEqual([[17]])
    expect(setBeePath(s, 24, 0, { shape: 'line', way: 'down', size: 2 }).ok).toBe(true)
    expect(bee(s).path.size).toBeUndefined() // the longest
    expect(teach(s, 24, 'longer-paths').ok).toBe(true)
    expect(hivePaths(h)).toEqual([[31, 38, 45]]) // out to the fence, and the bee kept its way
  })

  it('loops go round a square from the hive and in again, either way round, and only one way for pollen', () => {
    const s = field({ 17: ['red-rose', true], 18: ['white-rose', true] })
    s.hives = [newHive(24, 'right')]
    const h = hive(s)
    h.skills.seeding = 1
    s.honey = 1e6
    expect(teach(s, 24, 'loops').ok).toBe(true)
    // Up, then right (clockwise), down, and back in from the right.
    expect(setBeePath(s, 24, 0, { shape: 'loop', way: 'up' }).ok).toBe(true)
    expect(beeRoute(h, bee(s))).toEqual([17, 18, 25, 24])
    expect(pathName(h, bee(s).path)).toBe('loop up, then right, 2×2')
    expect(setBeePath(s, 24, 0, { shape: 'loop', way: 'up', turn: -1 }).ok).toBe(true) // anticlockwise
    expect(beeRoute(h, bee(s))).toEqual([17, 16, 23, 24])
    expect(setBeePath(s, 24, 0, { shape: 'loop', way: 'right', turn: -1 }).ok).toBe(true)
    expect(beeRoute(h, bee(s))).toEqual([25, 18, 17, 24]) // the clockwise loop up, the other way round
    // Wider loops: 7 patches round a 3x3 square, then 11 round a 4x4, out to the fence.
    teach(s, 24, 'loops')
    expect(pathCells(h, bee(s).path)).toHaveLength(7)
    teach(s, 24, 'loops')
    expect(pathCells(h, bee(s).path)).toEqual([25, 26, 27, 20, 13, 6, 5, 4, 3, 10, 17])
    expect(setBeePath(s, 24, 0, { shape: 'loop', way: 'right', turn: -1, size: 1 }).ok).toBe(true) // the small one still
    expect(pathCells(h, bee(s).path)).toEqual([25, 18, 17])
    // Pollen goes round with the bee: clockwise from 17, the white (18) gets the red's pollen.
    expect(setBeePath(s, 24, 0, { shape: 'loop', way: 'up', size: 1 }).ok).toBe(true)
    tick(s, 2 * BEE_LEG_SECONDS, Infinity, luck)
    expect(seedOff(s, 18)).toMatchObject({ parents: ['white-rose', 'red-rose'] })
    expect(seedOff(s, 17)).toBeUndefined()
    // Taking Loops back turns a looping bee into a line the same way.
    h.skills = { 'worker-bee': 1 }
    resetBees(h)
    expect(bee(s).path).toEqual({ shape: 'line', way: 'up' })
  })

  it('one ladder: each level grows LEVEL_STEP times slower and makes LEVEL_STEP times the pollen; each Tending rank keeps pace', () => {
    expect(SPECIES.map((x) => flowerLevel(x.id)).sort((a, b) => a - b)[0]).toBe(1)
    expect(flowerLevel('common-daisy')).toBe(1)
    expect(flowerLevel('red-tulip')).toBe(2)
    expect(flowerLevel('ghost-orchid')).toBe(10)
    expect(Math.max(...SPECIES.map((x) => flowerLevel(x.id)))).toBe(TENDING_SECONDS.length + 1)
    // Tending bees and Master tending together have a rank per entry.
    expect(hiveSkill('tending').maxRank + hiveSkill('master-tending').maxRank).toBe(TENDING_SECONDS.length)
    for (const x of SPECIES) {
      const L = flowerLevel(x.id)
      expect(growthNeeded(x.id)).toBeCloseTo(growthNeeded('common-daisy') * LEVEL_STEP ** (L - 1))
      expect(honeyPerSecond(x.id)).toBeCloseTo(honeyPerSecond('common-daisy') * LEVEL_STEP ** (L - 1))
      // With Tending one rank below its level, every flower needs the same number of visits.
      if (L > 1) expect(growthNeeded(x.id) / TENDING_SECONDS[L - 2]).toBeCloseTo(growthNeeded('common-daisy') * LEVEL_STEP / TENDING_SECONDS[0])
    }
  })

  it('tending bees give a growing flower a few seconds of growth each visit, at its own rate', () => {
    const s = field({ 25: 'rembrandt-tulip', 26: 'rembrandt-tulip' })
    s.hives = [newHive(24, 'right')]
    s.honey = 1e5
    tick(s, BEE_LEG_SECONDS, Infinity, noLuck) // without the skill a visit changes nothing
    expect(s.plots[25]!.growth).toBeCloseTo(BEE_LEG_SECONDS)
    expect(s.plots[25]!.tended).toBeUndefined()
    expect(teach(s, 24, 'tending').ok).toBe(true)
    tick(s, 2 * BEE_LEG_SECONDS, Infinity, noLuck) // home, then out to 25 again
    expect(s.plots[25]!.growth).toBeCloseTo(3 * BEE_LEG_SECONDS + TENDING_SECONDS[0])
    expect(s.plots[25]!.tended).toBe(true)
    expect(s.plots[26]!.growth).toBeCloseTo(3 * BEE_LEG_SECONDS) // off the path
    teach(s, 24, 'tending') // each rank gives much more: what late flowers need
    tick(s, 2 * BEE_LEG_SECONDS, Infinity, noLuck)
    expect(s.plots[25]!.growth).toBeCloseTo(5 * BEE_LEG_SECONDS + TENDING_SECONDS[0] + TENDING_SECONDS[1])
    expect(TENDING_SECONDS).toEqual([...TENDING_SECONDS].sort((a, b) => a - b))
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
    expect(hivePaths(s.hives[0] as unknown as Hive)).toEqual([[24, 25]])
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
    expect(h.bees.map((b) => b.path.way)).toEqual(['right', 'down']) // a new bee flies the next way round
    expect(setBeePath(s, 24, 1, { shape: 'line', way: 'left' }).ok).toBe(true)
    tick(s, BEE_LEG_SECONDS, Infinity, noLuck)
    expect(h.bees.map(carry)).toEqual(['dog-rose', 'red-tulip'])
    tick(s, 3 * BEE_LEG_SECONDS, Infinity, noLuck) // two trips each, home with pollen; the second finds the flower refilling
    expect(s.honey).toBeCloseTo(plotNectar(s)[25] + plotNectar(s)[23])
  })

  it('quick wings fly faster, and Quick seeding lets a flower seed again sooner', () => {
    const s = pathField({ 23: ['red-tulip', true], 24: ['red-tulip', true] })
    const h = hive(s)
    h.skills = { 'worker-bee': 1, 'longer-paths': 1, 'more-bees': 1 }
    resetBees(h)
    h.bees[1].asleep = true // only the first bee in this test
    s.honey = 5000
    expect(teach(s, 22, 'quick-wings').ok).toBe(true)
    expect(bee(s).left).toBe(BEE_LEG_SECONDS) // the leg under way finishes as it was
    h.skills.seeding = 1 // as Seeding was needed for Quick seeding before the comb
    teach(s, 22, 'quick-ripening')
    leg(s)
    leg(s) // the first leg is the old length, the second a quicker one: the cross happened a little before
    expect(s.plots[24]!.resting).toBeCloseTo(seedRestOf('red-tulip') * 0.75 - (BEE_LEG_SECONDS - BEE_LEG_SECONDS / 1.25))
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
  it('pulls up any flower for good, for nothing', () => {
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
    const seed = s.seeds[0]
    expect(discardSeed(s, seed.id).ok).toBe(true)
    expect(s.seeds.some((x) => x.id === seed.id)).toBe(false)
    expect(discardSeed(s, seed.id).ok).toBe(false)
  })
})

describe('new families', () => {
  it('the next family drifts in once the family before has given its Epic flower, more often with every find', () => {
    const s = newGame()
    expect(seedFamilies(s)).toEqual(['daisy'])
    expect(newFamilyChance(s)).toEqual({ family: 'tulip', chance: 0 })
    s.codex = ['common-daisy', 'oxeye-daisy', 'shasta-daisy']
    expect(newFamilyChance(s)!.chance).toBeCloseTo(NEW_FAMILY_CHANCE)
    s.codex.push('gerbera', 'golden-marguerite')
    expect(newFamilyChance(s)!.chance).toBeCloseTo(NEW_FAMILY_CHANCE + 2 * NEW_FAMILY_STEP)
    hive(s).skills['far-scent'] = 1 // Far scent makes the next family likelier
    expect(newFamilyChance(s)!.chance).toBeCloseTo(NEW_FAMILY_CHANCE + 2 * NEW_FAMILY_STEP + FAR_SCENT_FAMILY)
    hive(s).skills['wild-seeds'] = 1
    // A low roll brings a tulip (a Common one), a high roll a daisy.
    s.nextPuff = Infinity
    s.nextSeed = 0.5
    tick(s, 1, Infinity, luck)
    expect(s.puffs.at(-1)!.seed).toBe('red-tulip')
    s.puffs = [] // caught: the next can come
    s.nextSeed = 0.5
    tick(s, 1, Infinity, noLuck)
    expect(s.puffs.at(-1)!.seed).toBe('common-daisy')
    // Once a tulip has bloomed, tulips drift in like daisies, and roses wait for the tulips' Epic.
    s.codex.push('red-tulip')
    expect(seedFamilies(s)).toEqual(['daisy', 'tulip'])
    expect(newFamilyChance(s)).toEqual({ family: 'rose', chance: 0 })
    for (const f of FAMILIES) expect(wildSeeds(f.id).every((x) => SPECIES.find((y) => y.id === x)!.tier === 1)).toBe(true)
  })
})

describe('bees', () => {
  it('a bee put to sleep stays home: no visits, no honey, no seeds sown, until woken', () => {
    const s = pathField({ 23: ['red-tulip', true] })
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
    // The Mason bee reaches one patch further down every straight line.
    h.skills['mason-bee'] = 1
    expect(hivePaths(h)[0]).toEqual([23, 24, 25])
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
    expect(Object.fromEntries(FAMILIES.map((f) => [f.id, FAMILY_SHAPE[f.id].id]))).toEqual({ daisy: 'l', tulip: 't-down', rose: 's-h', iris: 'o', lily: 'i-h', orchid: 'j' })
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
  it('wild pollen blows across the field; a click catches it as honey, and it blows away if missed', () => {
    const s = newGame()
    s.nextSeed = Infinity
    s.nextPuff = 0.5
    tick(s, 1, Infinity, () => 0.04) // low rolls: in from the left, but not golden (that takes under 1/30)
    expect(s.puffs).toHaveLength(1)
    const p = s.puffs[0]
    expect(p.golden).toBeUndefined()
    expect([p.from[0], p.to[0], p.honey]).toEqual([-1.5, FIELD_SIDE + 0.5, WILD_PUFF_HONEY]) // a patch out in the meadow
    expect(p.age).toBeCloseTo(0.5)
    expect(puffSpot(p)[0]).toBeCloseTo(-1.5 + (FIELD_SIDE + 2) * (0.5 / PUFF_SECONDS))
    expect(s.nextPuff).toBeCloseTo(WILD_PUFF_SECONDS - 0.5) // the next comes WILD_PUFF_SECONDS after it
    // Out in the meadow it fades in and can't be caught yet; over the fence it can.
    expect(puffShown(p)).toBeGreaterThan(0)
    expect(puffShown(p)).toBeLessThan(1)
    expect(catchPuff(s, p.id).ok).toBe(false)
    tick(s, 2, Infinity, () => 0.5)
    expect(s.puffs).toHaveLength(2) // more blow in meanwhile
    expect(puffShown(p)).toBe(1)
    expect(catchPuff(s, p.id).ok).toBe(true)
    expect(s.honey).toBe(WILD_PUFF_HONEY)
    expect(s.hives[0].made).toBe(WILD_PUFF_HONEY) // it counts toward evolving
    expect(catchPuff(s, p.id).ok).toBe(false) // already caught
    // Never more than WILD_PUFFS_AT_ONCE drifting: missed, they blow away after PUFF_SECONDS.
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
    const s = pathField({ 23: ['red-tulip', true] })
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
    // Shaking beds: a knock on a flower in a bed shakes all its full flowers' pollen loose.
    const b = pathField({ 23: ['common-daisy', true], 30: ['common-daisy', true], 37: ['common-daisy', true], 38: ['common-daisy', true] })
    b.nextPuff = Infinity
    hive(b).skills = { ...hive(b).skills, 'knock-loose': 1, 'shake-beds': 1 }
    expect(inBed(b)[23]).toBe(true)
    leg(b, () => 0) // to 23, lucky
    expect(b.puffs.map((p) => p.at).sort()).toEqual([23, 30, 37, 38])
    expect(pollenReady(b.plots[37]!, 0, plotFill(b, 37))).toBe(false) // shaken empty
    // Heavy knocks make it worth more.
    expect(teach(s, 22, 'knock-worth').ok).toBe(true)
    expect(knockWorth(hive(s))).toBe(KNOCK_WORTH[1])
  })

  it('a bee only takes pollen that has filled: it empties a flower on the first visit after it is full', () => {
    const s = pathField({ 23: ['red-tulip', true] })
    s.hives[0].skills = { 'worker-bee': 1 } // one patch: 23 and home, a visit every 2 legs
    resetBees(s.hives[0])
    const every = 2 * BEE_LEG_SECONDS
    const emptied = every * Math.ceil(flowerFill(hive(s), 'red-tulip') / every) // seconds between takes
    expect(emptied).toBeGreaterThan(every) // it fills slower than the bee comes back
    tick(s, 20 * emptied, Infinity, noLuck)
    expect(s.honey / plotNectar(s)[23]).toBeCloseTo(20, -0.5)
    expect(beeHoneyPerMinute(s, s.hives[0], bee(s))).toBeCloseTo((plotNectar(s)[23] * 60) / emptied)
  })

  it('a flower fills more slowly the higher its level; Buzzing visits cut the wait; the panel shows it', () => {
    expect(flowerFill(undefined, 'common-daisy')).toBe(FILL_SECONDS)
    expect(flowerFill(undefined, 'red-tulip')).toBe(FILL_SECONDS * FILL_STEP)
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
    const away = (): Puff => ({ id: 500, from: [1.5, 3], to: [FIELD_SIDE + 0.5, 3], age: 0, honey: 1 })
    const s = still({ gatherers: 1 })
    s.puffs = [away()]
    const drift = (FIELD_SIDE + 0.5 - 1.5) / PUFF_SECONDS
    expect(GATHERER_SPEED[0]).toBeGreaterThan(2 * drift)
    run(s, 3)
    expect(s.puffs).toHaveLength(0) // caught
    run(s, 3)
    expect(s.honey).toBe(1) // and brought home: full, it flies straight back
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

  it('gatherer bees fly out for pollen they can lift and bring it home once their basket is full', () => {
    const s = still({ gatherers: 1 })
    s.puffs = [
      { id: 500, from: [3, 1], to: [3, 1], age: 0, honey: 4, life: 60 }, // light, two patches up and across
      { id: 501, from: [5, 3], to: [5, 3], age: 0, honey: 50, life: 60 }, // weight 2: too heavy
    ]
    run(s, 0.5)
    const g = hive(s).gatherers!
    expect(g).toHaveLength(1)
    expect(g[0].target).toBe(500)
    expect(g[0].y).toBeLessThan(3)
    run(s, 1.5)
    expect(s.puffs.map((p) => p.id)).toEqual([501]) // caught: one fills its basket, so it goes home
    expect(s.honey).toBe(0)
    run(s, 2)
    expect(s.honey).toBe(4) // home with it
    expect(hive(s).gatherers![0].rest).toBeGreaterThan(GATHERER_REST - 2) // and resting in the hive
    expect(gathererRest(hive(s))).toBe(GATHERER_REST)
    expect(gathererRest({ skills: { 'gatherer-rest': 2 } })).toBe(GATHERER_REST - QUICK_REST[0] - QUICK_REST[1]) // each cell cuts its seconds
    run(s, 5)
    expect(s.puffs.map((p) => p.id)).toEqual([501]) // it can't lift the heavy one
    expect(learnHiveSkill(s, 22, 'strong-legs').ok).toBe(false) // Gatherer baskets first
    hive(s).skills['gatherer-baskets'] = 1
    hive(s).skills['strong-legs'] = 1
    run(s, 8)
    expect(s.puffs).toHaveLength(0)
    expect(s.honey).toBe(54) // nothing more to catch: it brings home what it has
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
    const back = skillPrice(hiveSkill('baskets'), 3) + skillPrice(hiveSkill('tending'), 6) + skillPrice(hiveSkill('tending'), 7)
    expect(toEvenRanks(s)).toBe(back)
    expect(s.version).toBe(34)
    expect(s.honey).toBe(back)
    expect(h.skills).toEqual({ 'worker-bee': 1, baskets: 3, tending: 6 })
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
    expect(hivePaths(s.hives[0]).flat()).not.toContain(at)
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
    expect(pathMax(h, 'line')).toBe(2)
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
  it('Scent: more wild pollen, worth more and golden more often; Far scent brings seeds sooner', () => {
    const s = newGame()
    const h = hive(s)
    expect(wildPuffSeconds(h)).toBe(WILD_PUFF_SECONDS)
    expect(wildPuffsAtOnce(h)).toBe(WILD_PUFFS_AT_ONCE)
    h.skills['sweet-scent'] = SWEET_SCENT.length
    expect(wildPuffSeconds(h)).toBeCloseTo(WILD_PUFF_SECONDS - SWEET_SCENT.reduce((a, b) => a + b))
    expect(wildPuffsAtOnce(h)).toBe(WILD_PUFFS_AT_ONCE + SWEET_SCENT.length)
    // More drift at once, and each is worth Rich meadow's times as much.
    h.skills['rich-meadow'] = 2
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
    // Far scent cuts the wait between the meadow's seeds.
    h.skills['far-scent'] = 2
    expect(meadowSeedSeconds(h)).toBe(SEED_SECONDS - FAR_SCENT[0] - FAR_SCENT[1])
  })

  it('the first things the jar buys are Meadow seeds and the Worker bee, both on the hive, then the first seed comes soon', () => {
    expect(SWEET_SCENT_PRICE + MEADOW_SEEDS_PRICE).toBeLessThanOrEqual(30)
    // With the comb hidden past what can be bought, both must show from the start: they touch the hive.
    for (const id of ['wild-seeds-1', 'worker-bee-1']) expect(cantLearnCell({ skills: {} }, id), id).toBeNull()
    expect(FIRST_SEED_WAITS[0]).toBeLessThanOrEqual(10)
    expect(FIRST_SEED_WAITS[1]).toBeGreaterThanOrEqual(FIRST_SEED_WAITS[0])
  })

  it('a flower rests longer after seeding the higher its tier: half a minute for a Common Daisy', () => {
    expect(seedRestOf('common-daisy')).toBe(SEED_REST_SECONDS)
    expect(SEED_REST_SECONDS).toBe(30)
    expect(seedRestOf('crown-daisy')).toBeGreaterThan(seedRestOf('shasta-daisy'))
  })

  it('every clue is a two-line poem', () => {
    for (const x of SPECIES) expect(x.clue.split('\n')).toHaveLength(2)
  })
})

describe('how a species is found', () => {
  it('every species has a plain-text way to find it, matching its sports, hybrids and wild seeds', () => {
    for (const s of SPECIES) expect(howFound(s.id).length).toBeGreaterThan(0)
    expect(howFound('oxeye-daisy')).toEqual([
      'Every Common Daisy, grown from a seed bred from two Common Daisies, that blooms with at least 4 Common Daisies right beside it.',
    ])
    expect(howFound('black-baccara')).toEqual([
      'Cross two Red Roses, with rich pollen from a bed.',
    ])
    expect(howFound('dog-rose')).toEqual(['Its seeds start to drift in from the meadow once you have found the Epic flower of the tulip family, and more often the more flowers you find.'])
    expect(howFound('rembrandt-tulip')).toEqual([
      'Every Red Tulip that blooms with at least 4 tulips right beside it.',
      `The break spreads: a grown tulip touching a broken one breaks ${BREAK_SECONDS} seconds later, and passes it on.`,
    ])
    expect(howFound('viceroy-tulip')).toEqual(['A tulip that a Bizarre Tulip and a red-flamed tulip both touch when its break comes becomes a Viceroy.'])
    expect(howFound('semper-augustus')).toEqual(['A Viceroy breaks a second time, into Semper Augustus, when the fire of another break reaches it: one that began somewhere none of the fires that made it did.'])
  })
})

describe('wasps', () => {
  /** A hive with its Worker bee on a two-patch path, no drifting pollen or seeds. */
  const calm = () => {
    const s = pathField({})
    s.nextPuff = Infinity
    s.nextSeed = Infinity
    return s
  }
  const run = (s: GameState, seconds: number) => {
    for (let t = 0; t < seconds - 1e-9; t += 0.1) tick(s, 0.1, Infinity, noLuck)
  }
  /** Run until the hive's first bee is out over the field. */
  const out = (s: GameState) => {
    for (let n = 0; n < 100 && !beeSpot(s.hives[0], s.hives[0].bees[0]); n++) tick(s, 0.1, Infinity, noLuck)
    return beeSpot(s.hives[0], s.hives[0].bees[0])!
  }
  const wasp = (x: number, y: number, hp = 1): Wasp => ({ id: 900, x, y, hp, most: hp, age: 0, stings: 0 })

  it('the first wasp comes after the first Worker bee, with 1 health: one click swats it', () => {
    const s = calm()
    s.hives[0].bees = []
    s.hives[0].skills = {}
    run(s, 60)
    expect(s.wasps ?? []).toHaveLength(0) // no Worker bee, no wasps
    const t = calm()
    run(t, WASP_FIRST_SECONDS - 0.5)
    expect(t.waspsComing ?? []).toHaveLength(0)
    run(t, 1)
    // First a warning where it will fly in, at the field's edge; the wasp itself a few seconds on.
    expect(t.waspsComing).toHaveLength(1)
    expect(t.wasps).toHaveLength(0)
    const from = { ...t.waspsComing![0] }
    run(t, WASP_WARN_SECONDS)
    expect(t.waspsComing).toHaveLength(0)
    expect(t.wasps).toHaveLength(1)
    expect(Math.hypot(t.wasps![0].x - from.x, t.wasps![0].y - from.y)).toBeLessThan(WASP_WARN_SECONDS * 0.6)
    const w = t.wasps![0]
    expect(w.hp).toBe(1)
    expect(swatWasp(t, w.id).ok).toBe(true)
    expect(t.wasps).toHaveLength(0)
  })

  it('a stung bee drops its pollen where it is and hides in the hive for a minute', () => {
    const s = calm()
    s.nextWasp = Infinity
    const h = s.hives[0]
    const bee = h.bees[0]
    const at = out(s)
    bee.bag = [{ species: 'common-daisy', from: 23, worth: 5 }]
    s.wasps = [wasp(...at)]
    run(s, 0.2)
    expect(bee.hiding).toBeGreaterThan(STUNG_SECONDS - 1)
    expect(beeSpot(h, bee)).toBeNull()
    expect(s.puffs.map((p) => p.honey)).toEqual([5]) // its pollen, to catch
    expect(s.wasps![0].stings).toBe(1)
    run(s, STUNG_SECONDS)
    expect(bee.hiding).toBeUndefined() // out again
    // A wasp leaves after its stings, and while you are away there are none.
    s.wasps = [{ ...wasp(3, 3), stings: WASP_STINGS }]
    run(s, 10)
    expect(s.wasps).toHaveLength(0)
    s.wasps = [wasp(3, 3)]
    tick(s, 60, Infinity, noLuck)
    expect(s.wasps).toHaveLength(0)
  })

  it('Thick coat lets a bee take more stings; it heals once home', () => {
    const s = calm()
    s.nextWasp = Infinity
    const h = s.hives[0]
    h.skills['thick-coat'] = 1
    expect(BEE_HEALTH[1]).toBe(2)
    s.wasps = [wasp(...out(s))]
    run(s, 0.2)
    expect(h.bees[0].hiding).toBeUndefined()
    expect(h.bees[0].wounds).toBe(1)
    s.wasps = []
    run(s, 15) // its route ends at the hive
    expect(h.bees[0].wounds).toBeUndefined()
  })

  it('wasps grow stronger as the comb grows (guard cells aside), and guard bees fight them', () => {
    const s = calm()
    s.nextWasp = Infinity
    const h = s.hives[0]
    expect(waspHealth(h)).toBe(1)
    h.skills = { 'worker-bee': 1, tending: 6, 'longer-paths': 1 }
    expect(waspThreat(h)).toBe(WASP_CELLS)
    expect(waspHealth(h)).toBe(2)
    h.skills['thick-coat'] = 3
    h.skills.guards = 2
    expect(waspThreat(h)).toBe(WASP_CELLS) // guard cells don't count
    // Two guards fly out and sting a wasp to death.
    s.wasps = [wasp(5, 5, 6)]
    run(s, 10)
    expect(s.wasps).toHaveLength(0)
    expect(h.guards).toHaveLength(2)
    // A guard stung as often as its health rests in the hive.
    s.wasps = [wasp(5, 5, 1000)]
    h.guards = [{ x: 1, y: 3 }] // one, fresh at home
    h.skills.guards = 1
    let rested = false
    for (let t = 0; t < 4 + GUARD_HEALTH[0] * 1.5 + 1 && !rested; t += 0.1) {
      tick(s, 0.1, Infinity, noLuck)
      rested = h.guards![0].rest !== undefined
    }
    expect(rested).toBe(true)
    expect(h.guards![0].rest).toBeGreaterThan(guardRest(h) - 1)
    expect(s.wasps![0].hp).toBeLessThan(1000) // stung all the while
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
    p.age = PUFF_SECONDS / SWIFT_SPEED / 2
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
    s.nextPuff = 0
    tick(s, 5, Infinity, noLuck)
    expect(s.puffs.filter((p) => !p.seed)).toHaveLength(WILD_PUFFS_AT_ONCE + SHIMMER_MORE)
    tick(s, SHIMMER_SECONDS, Infinity, noLuck)
    expect(s.shimmer).toBeUndefined()
  })

  it('Bitter scent: bitter pollen is worth a lot, and catching it draws a wasp at once', () => {
    expect(cantLearn({ skills: {} }, 'bitter-scent')).toBe('Learn Worker bee first.')
    const s = pathField({})
    s.nextPuff = Infinity
    s.nextWasp = 1e9
    s.puffs = [lying(1, 'bitter', BITTER_WORTH)]
    expect(catchPuff(s, 1).ok).toBe(true)
    expect(s.honey).toBe(BITTER_WORTH)
    tick(s, 0.1, Infinity, noLuck)
    expect(s.waspsComing).toHaveLength(1) // a warning first
    for (let t = 0; t < WASP_WARN_SECONDS; t += 0.5) tick(s, 0.5, Infinity, noLuck)
    expect(s.wasps).toHaveLength(1)
  })
})
