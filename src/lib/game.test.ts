import { describe, expect, it } from 'vitest'
import {
  FAMILIES, HYBRIDS, SPECIES, WILD_SPECIES, bloomAs, breed, familyOf, findHybrid, species, speciesIn,
  type SpeciesId, type Surroundings,
} from './species'
import {
  bagFull, harvestPod, setBeePath, refundRemovedHiveSkills, learnFeederSkill, giveFeederSkills, beeRoute, hivePaths, learnHiveSkill, newHive, placeHiveForOldSave, toFixedHive, toWiderField, toGrowingPaths, widerIndex, pathDirections, CENTRE, inBloom, timeToBloom,
  discardSeed, canClear, orthogonalNeighbors, moveFlower, isMature, newGame, plant,
  tick, unlockPlot, regrowPlot, cantRegrow, plotNectar, honeyMultipliers, discardStored, storageFull, toHoneyJar, honeyPerMinute, hiveHoneyPerMinute,
  storeFlower, unstoreFlower, underThorns, needsHost, digUp, plotTimeToBloom,
  unlockedCount, fillFeeder, takeFromFeeder, feederFull, newFeeder, birdMessage, setFeederWish, feederPreview, toSeedFeeder, toCalledBird, callBird, bagSize, type Flower, type GameState, type Hive,
  type Facing,
} from './game'
import {
  BEE_LEG_SECONDS, FIELD_SIDE, NECTAR_SECONDS, POD_RIPEN_SECONDS, SEED_BAG_SIZE,
  STORAGE_SIZE, THORN_SLOWDOWN, flowerValue, formatDuration, growthNeeded,
  honeyPerSecond,
} from './economy'
import { FAMILY_SHAPE, SHAPE_BONUS } from './shapes'
import { COMB_BONUS, HIVE_SKILLS, TENDING_SECONDS } from './hives'
import { BIRD_REST_SECONDS, FEEDER_SIZE, familyToBring, starters } from './birds'
import { birdRestSeconds, farFamily, seedsPerVisit, stepUp } from './feeder'
import { RARITIES, rarityOf } from './rarity'
import { howFound } from './discovery'

/** Rolls high: every random pick (a plain-pollen seed's parent, a bird's seed and spot) takes the last option. */
const noLuck = () => 0.999
/** Rolls low: every random pick takes the first option. */
const luck = () => 0

/**
 * A game with every patch cleared and the given flowers planted: cell -> species, or [species, grown?].
 * The hive is put in the top-left corner facing the fence, so its bee has no path and stays out of the way.
 * Every species is in the codex already (a species never seen blooms as itself first; see that test).
 */
function field(cells: Record<number, SpeciesId | [SpeciesId, boolean]>): GameState {
  const s = garden()
  s.codex = SPECIES.map((x) => x.id)
  s.unlocked.fill(true)
  s.hives = [newHive(0, 'up')]
  for (const [i, v] of Object.entries(cells)) {
    const [id, grown] = Array.isArray(v) ? v : [v, false]
    s.plots[+i] = { id: s.nextId++, species: id, growth: grown ? growthNeeded(id) : 0 }
  }
  return s
}

/** A field whose hive stands on patch 22 facing right, its paths two patches long: the bee flies to 23, then 24. */
function pathField(cells: Record<number, SpeciesId | [SpeciesId, boolean]>): GameState {
  const s = field(cells)
  s.hives = [twoPatchHive(22, 'right')]
  return s
}

/** A garden a little way in: patches 23 to 25 cleared and a hive on 23, facing right (bee: 24, 25). */
function garden(): GameState {
  const s = newGame()
  for (const i of [23, 24, 25]) s.unlocked[i] = true
  s.clears = 1
  s.hives = [twoPatchHive(23, 'right')]
  s.seeds = [{ id: 1, species: 'common-daisy', label: 'Common Daisy seed' }] // one called from the bird
  s.nextId = 2
  return s
}

/** A hive whose paths reach two patches (one rank of Longer paths), as most rules need for a cross. */
function twoPatchHive(at: number, facing: Facing): Hive {
  const h = newHive(at, facing)
  h.skills = { 'longer-paths': 1 }
  h.bees = newHive(at, facing).bees
  return h
}

/** Fill the bag with daisy seeds. */
function fillBag(s: GameState) {
  while (!bagFull(s)) s.seeds.push({ id: s.nextId++, species: 'common-daisy', label: 'Common Daisy seed' })
}

/** The first hive, and its first bee. */
const hive = (s: GameState): Hive => s.hives[0]
const bee = (s: GameState) => s.hives[0].bees[0]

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

describe('the Viceroy', () => {
  const rem = { species: 'rembrandt-tulip' as const, grown: true }
  it('is Epic, so one of its seeds makes the roses certain', () => {
    expect(rarityOf('viceroy-tulip').name).toBe('Epic')
  })
  it('a Parrot Tulip ringed by three Rembrandts becomes a Viceroy, with two it only breaks', () => {
    expect(bloomAs('parrot-tulip', { neighbors: [rem, rem, rem], tended: false })).toBe('viceroy-tulip')
    expect(bloomAs('parrot-tulip', { neighbors: [rem, { ...rem, grown: false }, rem], tended: false })).toBe('viceroy-tulip')
    expect(bloomAs('parrot-tulip', { neighbors: [rem, rem], tended: false })).toBe('rembrandt-tulip')
  })
  it('the codex says how it is found', () => {
    expect(howFound('viceroy-tulip')).toEqual(['Every Parrot Tulip that blooms with at least 3 Rembrandt Tulips right beside it.'])
  })
})

describe('hybrids', () => {
  const rich = { rich: true }
  const plain = { rich: false }

  it('a cross with rich pollen always gives the hybrid, in either order', () => {
    for (const roll of [0, 0.5, 0.999]) {
      expect(breed('red-rose', 'white-rose', rich, () => roll)).toBe('tudor-rose')
      expect(breed('white-rose', 'red-rose', rich, () => roll)).toBe('tudor-rose')
      expect(breed('rembrandt-tulip', 'viceroy-tulip', rich, () => roll)).toBe('semper-augustus')
    }
    expect(findHybrid('rembrandt-tulip', 'red-tulip')).toBeUndefined()
    expect(findHybrid('red-rose', 'red-rose')?.result).toBe('black-baccara')
  })

  it('otherwise the seed is one of the parents', () => {
    expect(breed('red-rose', 'white-rose', plain, () => 0.3)).toBe('red-rose') // plain pollen: picks the first
    expect(breed('red-rose', 'white-rose', plain, () => 0.7)).toBe('white-rose')
    expect(breed('common-daisy', 'dog-rose', rich, luck)).toBe('common-daisy') // no hybrid across families
  })
})

describe('sports', () => {
  const daisy = { species: 'common-daisy' as const, grown: false }

  it('daisies: a daisy beside gives Oxeye; alone, one bred from an Oxeye gives Golden Marguerite; else tended gives Gerbera', () => {
      expect(bloomAs('common-daisy', around([daisy], true))).toBe('oxeye-daisy') // tended is checked last
      expect(bloomAs('common-daisy', around([], true))).toBe('gerbera')
      expect(bloomAs('common-daisy', { ...around([], true), parents: ['oxeye-daisy', 'common-daisy'] })).toBe('golden-marguerite')
      expect(bloomAs('common-daisy', around([daisy]))).toBe('oxeye-daisy') // one sister beside is enough
      expect(bloomAs('common-daisy', around([daisy, daisy, daisy]))).toBe('oxeye-daisy')
      expect(bloomAs('common-daisy', around([{ species: 'red-tulip', grown: true }]))).toBe('common-daisy') // not a daisy
      expect(bloomAs('common-daisy', around([]))).toBe('common-daisy') // a pure seed never turns golden
      expect(bloomAs('common-daisy', { ...around([]), parents: ['oxeye-daisy', 'common-daisy'] })).toBe('golden-marguerite')
      expect(bloomAs('common-daisy', { ...around([]), parents: ['common-daisy', 'oxeye-daisy'] })).toBe('golden-marguerite')
      expect(bloomAs('common-daisy', { ...around([]), parents: ['common-daisy', 'common-daisy'] })).toBe('common-daisy') // wrong parents
      expect(bloomAs('tiger-lily', around([]))).toBe('tiger-lily') // the same for the Stargazer
      expect(bloomAs('tiger-lily', { ...around([]), parents: ['tiger-lily', 'madonna-lily'] })).toBe('stargazer-lily')
  })

  it('a seed remembers its parents from the seed head to the patch it is planted in', () => {
    const s = pathField({ 23: ['oxeye-daisy', true], 24: ['common-daisy', true] })
    leg(s, luck)
    leg(s, luck)
    expect(s.plots[24]!.pod).toMatchObject({ species: 'common-daisy', parents: ['common-daisy', 'oxeye-daisy'] })
    s.plots[24]!.pod!.left = 0
    expect(harvestPod(s, 24).ok).toBe(true)
    const seed = s.seeds.at(-1)!
    expect(seed.parents).toEqual(['common-daisy', 'oxeye-daisy'])
    expect(plant(s, seed.id, 40).ok).toBe(true)
    expect(s.plots[40]!.parents).toEqual(['common-daisy', 'oxeye-daisy'])
    tick(s, 10, 0, luck) // it blooms alone in the corner
    expect(s.plots[40]!.species).toBe('golden-marguerite')
  })

  it('wild roses: beside a grown rose they turn red, beside a grown daisy white', () => {
    expect(bloomAs('dog-rose', around([{ species: 'dog-rose', grown: true }]))).toBe('red-rose')
    expect(bloomAs('dog-rose', around([{ species: 'dog-rose', grown: false }]))).toBe('dog-rose')
    expect(bloomAs('dog-rose', around([{ species: 'oxeye-daisy', grown: true }]))).toBe('white-rose')
  })

  it('tulips break beside a grown rose (its aphids carry the virus) or a grown broken tulip, every time', () => {
    expect(bloomAs('red-tulip', around([{ species: 'dog-rose', grown: true }]))).toBe('rembrandt-tulip')
    expect(bloomAs('yellow-tulip', around([{ species: 'red-rose', grown: true }]))).toBe('rembrandt-tulip')
    expect(bloomAs('parrot-tulip', around([{ species: 'rembrandt-tulip', grown: true }]))).toBe('rembrandt-tulip')
    expect(bloomAs('red-tulip', around([{ species: 'dog-rose', grown: false }]))).toBe('red-tulip') // a growing rose has no aphids yet
    expect(bloomAs('red-tulip', around([]))).toBe('red-tulip') // never by itself
  })


  it('a species never seen blooms as itself first, so a flower is met before its varieties', () => {
    // A Dog Rose beside a grown daisy, and a tended Moth Orchid, before either is in the codex.
    const s = field({ 24: 'dog-rose', 25: ['common-daisy', true], 17: 'moth-orchid', 18: ['common-daisy', true] })
    s.codex = ['common-daisy']
    s.plots[17]!.tended = true
    tick(s, 100, 0, luck)
    expect(s.plots[24]!.species).toBe('dog-rose')
    expect(s.plots[17]!.species).toBe('moth-orchid')
    // Once known, the next one sports as usual.
    const t = field({ 24: 'dog-rose', 25: ['common-daisy', true] })
    t.codex = ['common-daisy', 'dog-rose']
    tick(t, 100, 0, luck)
    expect(t.plots[24]!.species).toBe('white-rose')
  })

  it('happen in the field when a flower blooms, judged by what stands around it then', () => {
    // A lone daisy bred from an oxeye turns golden (a pure one alone does not); daisies beside a daisy
    // become oxeyes.
    const s = field({ 8: 'common-daisy', 40: 'common-daisy', 17: 'common-daisy', 23: 'common-daisy', 24: 'common-daisy', 25: 'common-daisy' })
    s.plots[8]!.parents = ['oxeye-daisy', 'common-daisy']
    tick(s, 8, Infinity, luck)
    expect(s.plots[8]!.species).toBe('golden-marguerite')
    expect(s.plots[40]!.species).toBe('common-daisy')
    expect(s.plots[24]!.species).toBe('oxeye-daisy')
    expect(s.plots[17]!.species).toBe('oxeye-daisy') // one daisy beside it is enough
    expect(s.codex).toEqual(expect.arrayContaining(['golden-marguerite', 'oxeye-daisy', 'common-daisy']))
    // A daisy tended by bees becomes a Gerbera, fully grown, and forgets it was tended.
    const t = field({ 24: 'common-daisy' })
    t.plots[24]!.tended = true
    tick(t, 100, Infinity, luck)
    expect(t.plots[24]!.species).toBe('gerbera')
    expect(t.plots[24]!.tended).toBeUndefined()
    expect(isMature(t.plots[24])).toBe(true)
    // But tending never stops an Oxeye or a Golden Marguerite: those are checked first.
    const u = field({ 24: 'common-daisy', 25: 'common-daisy', 8: 'common-daisy' })
    u.plots[24]!.tended = true
    u.plots[8]!.tended = true
    u.plots[8]!.parents = ['oxeye-daisy', 'common-daisy']
    tick(u, 100, Infinity, luck)
    expect(u.plots[24]!.species).toBe('oxeye-daisy')
    expect(u.plots[8]!.species).toBe('golden-marguerite')
  })

})


describe('game', () => {
  it('a new garden is its one hive in the centre, the patch its bee flies to, the feeder, an empty bag and no honey', () => {
    const s = newGame()
    expect(s.honey).toBe(0) // the bees make all of it
    expect(s.hives).toEqual([expect.objectContaining({ at: CENTRE, facing: 'right' })])
    expect(CENTRE).toBe(24) // the middle of the 7x7 field: three patches to the fence on every side
    expect(s.unlocked.flatMap((u, i) => (u ? [i] : []))).toEqual([24, 25])
    expect(hivePaths(s.hives[0])).toEqual([[25]]) // one patch out at first; Longer paths reach further
    expect(s.seeds).toEqual([])
    expect(s.feeder).toEqual(newFeeder()) // the bird can be called at once
    expect(callBird(s).ok).toBe(true)
    expect(s.seeds).toEqual([{ id: 1, species: 'common-daisy', label: 'Common Daisy seed' }])
    expect(s.clears).toBe(0) // the daisy's first bloom earns the next one
    expect(plant(s, s.seeds[0].id, CENTRE).ok).toBe(false) // the hive stands there
  })

  it('old saves keep one hive, the one with most skills, moved to the centre; the rest are paid back', () => {
    const s = garden() // a hive on 23
    s.hives[0].skills = {}
    s.unlocked.fill(true)
    s.plots[24] = { id: 60, species: 'dog-rose', growth: 0 }
    const second = newHive(36, 'up')
    second.skills = { comb: 2, 'long-reach': 1 } as Hive['skills']
    s.hives.push(second, newHive(12, 'down'))
    s.honey = 10
    const refund = toFixedHive(s)
    // The plain hive on 23 (the second bought: 2,500) and the one on 12 (25,000) go; the hive on 36 stays.
    expect(refund).toBe(2_500 + 25_000)
    expect(s.honey).toBe(10 + refund)
    expect(s.hives).toEqual([expect.objectContaining({ at: CENTRE, facing: 'up' })])
    expect(s.hives[0].skills).toEqual({ comb: 2, 'bent-paths': 1 }) // Long reach became Bent paths
    expect(s.plots[36]).toMatchObject({ species: 'dog-rose' }) // swapped onto the patch it left
    // A garden with no hive yet gets one; what stood on the centre goes to a free cleared patch.
    const t = newGame()
    t.hives = []
    t.plots[24] = { id: 61, species: 'common-daisy', growth: 0 }
    expect(toFixedHive(t)).toBe(0)
    expect(t.hives).toEqual([expect.objectContaining({ at: CENTRE })])
    expect(t.plots[25]).toMatchObject({ species: 'common-daisy' })
    // With no free patch it goes into storage.
    const u = newGame()
    u.hives = []
    u.plots[24] = { id: 62, species: 'common-daisy', growth: 0 }
    u.plots[25] = { id: 63, species: 'common-daisy', growth: 0 }
    toFixedHive(u)
    expect(u.storage.map((f) => f.id)).toEqual([62])
  })

  it('saves from the 5x5 field keep everything in place, with a new ring of patches around it', () => {
    const s = newGame()
    s.plots = Array.from({ length: 25 }, () => null)
    s.unlocked = Array.from({ length: 25 }, (_, i) => i === 12 || i === 13 || i === 0)
    s.plots[13] = { id: 70, species: 'dog-rose', growth: 3 }
    s.plots[0] = { id: 71, species: 'red-tulip', growth: 1 }
    s.hives = [newHive(12, 'right')]
    toWiderField(s)
    expect(s.plots).toHaveLength(49)
    expect(widerIndex(12)).toBe(CENTRE) // the old centre is the new centre
    expect(s.hives[0].at).toBe(CENTRE)
    expect(s.plots[25]).toMatchObject({ id: 70, growth: 3 }) // beside the hive, as before
    expect(s.plots[8]).toMatchObject({ id: 71 }) // the old corner, one ring in
    expect(s.unlocked.flatMap((u, i) => (u ? [i] : []))).toEqual([8, 24, 25])
    expect(hivePaths(s.hives[0])).toEqual([[25]])
    toWiderField(s) // only once
    expect(s.plots).toHaveLength(49)
  })

  it('the first daisy earns the second patch, and a daisy planted beside it blooms as an Oxeye', () => {
    const s = newGame()
    callBird(s)
    expect(plant(s, s.seeds[0].id, 25).ok).toBe(true)
    tick(s, 100, Infinity, noLuck)
    expect(s.codex).toEqual(['common-daisy'])
    expect(s.clears).toBe(1)
    expect(unlockPlot(s, 26).ok).toBe(true)
    expect(callBird(s).ok).toBe(true) // rested long ago
    expect(plant(s, s.seeds[0].id, 26).ok).toBe(true)
    tick(s, 100, Infinity, noLuck)
    expect(s.plots[26]!.species).toBe('oxeye-daisy')
    expect(s.codex).toEqual(['common-daisy', 'oxeye-daisy'])
    expect(s.clears).toBe(1) // room for the next riddle
  })

  it('grows, discovers, makes honey, and flowers are pulled up rather than sold', () => {
    const s = garden()
    expect(s.seeds.map((x) => x.species)).toEqual(['common-daisy'])
    s.honey = 1000
    s.seeds.push({ id: 90, species: 'red-tulip', label: 'Seed from a Jay' }, { id: 91, species: 'dog-rose', label: 'Seed from a Blackbird' })
    expect(plant(s, s.seeds[0].id, 23).ok).toBe(false) // the hive stands there
    expect(unlockPlot(s, 22).ok).toBe(true) // the one patch a new garden may clear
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

    expect(s.plots.some((f) => f?.pod)).toBe(false) // daisy, tulip, rose: nothing the bee can cross

    expect(digUp(s, 25).ok).toBe(true) // flowers are pulled up, not sold
    expect(s.plots[25]).toBeNull()
  })

  it('the bee flies the two patches the hive faces, back the same way, and home', () => {
    const s = garden()
    const h = hive(s)
    expect(h.at).toBe(23) // on the left of the three garden patches
    expect(s.unlocked[h.at]).toBe(true)
    expect(hivePaths(h)).toEqual([[24, 25]])
    expect(beeRoute(h, h.bees[0])).toEqual([24, 25, 24, 23])
    h.facing = 'down' // (the rules work for a hive anywhere; the game's one hive stays in the centre)
    expect(hivePaths(h)).toEqual([[30, 37]])
    h.at = 22
    h.facing = 'left'
    expect(hivePaths(h)).toEqual([[21]]) // cut short by the fence
    h.at = 21
    expect(hivePaths(h)).toEqual([[]]) // facing the fence
    expect(beeRoute(h, h.bees[0])).toEqual([21])
    h.at = 26
    h.facing = 'right'
    expect(hivePaths(h)).toEqual([[27]]) // cut short by the fence, never wrapping to the next row
  })

  it('carries the last flower\'s pollen: patch 2 is pollinated and goes to seed, patch 1 stays in bloom', () => {
    const s = pathField({ 23: ['red-tulip', true], 24: ['yellow-tulip', true] })
    const nectar = plotNectar(s)
    leg(s, luck)
    expect(bee(s).carry).toBe('red-tulip')
    leg(s, luck)
    // Plain pollen never makes a hybrid, however lucky: the seed is one of the parents.
    expect(s.plots[24]!.pod).toEqual({ species: 'yellow-tulip', label: 'Yellow Tulip × Red Tulip', left: POD_RIPEN_SECONDS, parents: ['yellow-tulip', 'red-tulip'] })
    expect(bee(s).carry).toBeNull() // a flower gone to seed gives no pollen
    expect(s.honey).toBe(0) // nectar only turns to honey at home
    leg(s, luck)
    expect(bee(s).carry).toBe('red-tulip') // picks the red up again on the way back
    leg(s, luck)
    expect(bee(s).carry).toBeNull() // dropped at the hive
    expect(s.honey).toBeCloseTo(2 * nectar[23] + nectar[24]) // home with pollen: the whole trip's nectar
    expect(s.plots[23]!.pod).toBeUndefined()
    // Next rounds: the seed head is passed over, and the red rose never pollinates itself.
    tick(s, 8 * BEE_LEG_SECONDS, Infinity, luck)
    expect(s.plots[23]!.pod).toBeUndefined()
  })

  it('a flower in a bed gives rich pollen, which makes a hybrid; pollinating it breaks the bed', () => {
    // 24, 25, 31, 32: a square bed of yellow tulips.
    const bed: Record<number, [SpeciesId, boolean]> = { 24: ['yellow-tulip', true], 25: ['yellow-tulip', true], 31: ['yellow-tulip', true], 32: ['yellow-tulip', true] }
    const s = pathField(bed)
    leg(s, luck)
    leg(s, luck)
    expect(bee(s)).toMatchObject({ carry: 'yellow-tulip', rich: true })
    // Rich pollen brought to a red tulip makes a Parrot Tulip.
    const r = pathField({ 23: ['red-tulip', true] })
    Object.assign(bee(r), { carry: 'yellow-tulip', carryFrom: 25, rich: true })
    leg(r, luck)
    expect(r.plots[23]!.pod).toMatchObject({ species: 'parrot-tulip', label: 'Red Tulip × rich Yellow Tulip' })
    // A bed flower that gets pollen of its own family is pollinated like any other, and leaves its bed.
    const t = pathField({ 23: ['red-tulip', true], ...bed })
    expect(honeyMultipliers(t)[25]).toBeGreaterThan(1)
    leg(t, luck)
    expect(bee(t)).toMatchObject({ carry: 'red-tulip' })
    expect(bee(t).rich).toBeUndefined()
    leg(t, luck)
    expect(t.plots[24]!.pod).toMatchObject({ species: 'yellow-tulip', label: 'Yellow Tulip × Red Tulip' })
    expect(bee(t).carry).toBeNull()
    expect(honeyMultipliers(t)[25]).toBe(1) // the bed is broken until 24 is harvested and blooms again
    // The same cross with plain pollen (no bed) gives no hybrid.
    const u = pathField({ 23: ['red-tulip', true], 24: ['yellow-tulip', true] })
    for (let k = 0; k < 3; k++) leg(u, luck)
    expect(u.plots[24]!.pod?.species).toBe('yellow-tulip')
  })


  it('a flower of another family takes over the pollen without being pollinated', () => {
    const s = pathField({ 23: ['red-rose', true], 24: ['red-tulip', true] })
    leg(s)
    leg(s)
    expect(s.plots[24]!.pod).toBeUndefined()
    expect(bee(s).carry).toBe('red-tulip')
    leg(s)
    expect(s.plots[23]!.pod).toBeUndefined() // tulip pollen does nothing for a rose
    expect(bee(s).carry).toBe('red-rose')
  })

  it('empty patches and sprouts change nothing, and crosses need no honey', () => {
    const s = pathField({ 23: ['dog-rose', true], 24: 'dog-rose' })
    tick(s, 4 * BEE_LEG_SECONDS, Infinity, noLuck) // the sprout grows meanwhile but isn't grown in time
    expect(s.plots.some((f) => f?.pod)).toBe(false)
    const t = pathField({ 23: ['red-tulip', true], 24: ['red-tulip', true] })
    leg(t)
    leg(t)
    expect(t.plots[24]!.pod).toBeDefined()
  })

  it('a seed head makes no honey, ripens, and gives one seed; then the flower grows back as itself', () => {
    const s = pathField({ 23: ['red-tulip', true], 24: ['red-tulip', true] })
    leg(s)
    leg(s)
    const head = s.plots[24]!
    expect(inBloom(head)).toBe(false)
    expect(plotNectar(s)[12]).toBe(0)
    expect(storeFlower(s, 24).ok).toBe(false)
    expect(harvestPod(s, 24).ok).toBe(false) // not ripe
    tick(s, POD_RIPEN_SECONDS, Infinity, noLuck)
    const bred = s.totalBred
    fillBag(s)
    expect(harvestPod(s, 24).ok).toBe(false) // bag full: it waits
    s.seeds.pop()
    expect(harvestPod(s, 24).ok).toBe(true)
    expect(s.seeds.at(-1)).toMatchObject({ species: 'red-tulip', label: 'Red Tulip × Red Tulip' })
    expect(s.totalBred).toBe(bred + 1)
    expect(s.plots[24]).toMatchObject({ species: 'red-tulip', growth: 0, regrowing: true })
    expect(s.plots[24]!.pod).toBeUndefined()
    // It never sports while growing back, even in a crowd where a fresh daisy turns Oxeye.
    const crowd: Record<number, [SpeciesId, boolean]> = { 23: ['oxeye-daisy', true], 25: ['oxeye-daisy', true], 17: ['oxeye-daisy', true] }
    const fresh = field({ ...crowd, 24: 'common-daisy' })
    tick(fresh, 1000, 0, luck)
    expect(fresh.plots[24]!.species).toBe('oxeye-daisy')
    const t = field({ ...crowd })
    t.plots[24] = { id: 80, species: 'common-daisy', growth: 0, regrowing: true }
    tick(t, 1000, 0, luck)
    expect(t.plots[24]!.species).toBe('common-daisy')
    expect(t.plots[24]!.regrowing).toBeUndefined()
  })

  it('the bee works through offline time, and pods made partway through ripen for the rest of it', () => {
    const s = pathField({ 23: ['red-tulip', true], 24: ['red-tulip', true] })
    tick(s, 3600, Infinity, noLuck)
    expect(s.plots[24]!.pod?.left).toBe(0)
    expect(s.plots[23]!.pod).toBeUndefined()
  })

  it('the hive takes its patch for good: nothing is planted or moved there, and it never grows over', () => {
    const s = newGame()
    callBird(s)
    s.unlocked.fill(true)
    expect(plant(s, s.seeds[0].id, CENTRE).ok).toBe(false)
    s.plots[25] = { id: 50, species: 'dog-rose', growth: 0 }
    expect(moveFlower(s, 13, CENTRE).ok).toBe(false)
    expect(regrowPlot(s, CENTRE).ok).toBe(false)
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
    tick(s, 1000, 4 * BEE_LEG_SECONDS, noLuck) // one round trip (11, 12, 11, home): patch 1 is visited twice
    expect(s.honey).toBeCloseTo(2 * honeyPerSecond('red-tulip') * NECTAR_SECONDS)
  })

  it('stores grown flowers off the field, where they make no honey, and plants or sells them later', () => {
    const s = field({ 23: 'dog-rose' })
    s.unlocked.fill(false)
    for (const i of [23, 24, 25]) s.unlocked[i] = true
    const id = s.plots[23]!.id
    expect(storeFlower(s, 23).ok).toBe(false) // still growing
    expect(storeFlower(s, 24).ok).toBe(false) // empty patch
    tick(s, 1e6, Infinity, noLuck)
    expect(storeFlower(s, 23).ok).toBe(true)
    expect(s.plots[23]).toBeNull()
    expect(plotNectar(s).every((n) => n === 0)).toBe(true)
    expect(unstoreFlower(s, id, 0).ok).toBe(false) // overgrown
    s.plots[25] = { id: 99, species: 'red-tulip', growth: 0 }
    expect(unstoreFlower(s, id, 25).ok).toBe(false) // occupied
    expect(unstoreFlower(s, id, 24).ok).toBe(true)
    expect(isMature(s.plots[24])).toBe(true)
    expect(storeFlower(s, 24).ok).toBe(true)
    const honey = s.honey
    expect(discardStored(s, id).ok).toBe(true) // thrown away, for nothing
    expect(s.honey).toBe(honey)
    expect(s.storage).toHaveLength(0)
    expect(discardStored(s, id).ok).toBe(false)
  })

  it('the storage holds at most STORAGE_SIZE flowers', () => {
    const cells: Record<number, [SpeciesId, boolean]> = {}
    for (let i = 0; i <= STORAGE_SIZE; i++) cells[i] = ['dog-rose', true]
    const s = field(cells)
    for (let i = 0; i < STORAGE_SIZE; i++) expect(storeFlower(s, i).ok).toBe(true)
    expect(storageFull(s)).toBe(true)
    expect(storeFlower(s, STORAGE_SIZE).ok).toBe(false)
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
    expect(plotTimeToBloom(s, 24)).toBeCloseTo((10 - 6) / (1 - THORN_SLOWDOWN))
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
    expect(bee(s).carry).toBe('madonna-lily')
    leg(s)
    expect(bee(s).carry).toBe('madonna-lily') // the rose did not replace it
    const t = pathField({ 23: ['red-tulip', true], 24: ['dog-rose', true] })
    leg(t)
    leg(t)
    expect(bee(t).carry).toBe('dog-rose') // other pollen is replaced as usual
  })

})

describe('honey', () => {
  it('comes only from bee visits: NECTAR_SECONDS of the flower\'s rate, shape bonus included', () => {
    const s = pathField({ 23: ['dog-rose', true], 37: ['red-tulip', true] }) // 37 is off the path
    expect(plotNectar(s)[23]).toBeCloseTo(honeyPerSecond('dog-rose') * NECTAR_SECONDS)
    tick(s, 4 * BEE_LEG_SECONDS, Infinity, noLuck) // 23, 24, 23, home
    expect(s.honey).toBeCloseTo(2 * plotNectar(s)[23])
    // A rose pair beside each other: a visit to either pays double, even if only one is on a path.
    const t = field({ 23: ['dog-rose', true], 24: ['dog-rose', true] })
    expect(plotNectar(t)[23]).toBeCloseTo(2 * honeyPerSecond('dog-rose') * NECTAR_SECONDS)
  })

  it('goes into one jar with no limit; a richer comb adds to what its bees bring', () => {
    const s = pathField({ 23: ['dog-rose', true], 24: ['red-tulip', true] })
    tick(s, 1e4, Infinity, noLuck)
    const plain = s.honey
    expect(plain).toBeGreaterThan(1000) // no cap
    const t = pathField({ 23: ['dog-rose', true], 24: ['red-tulip', true] })
    hive(t).skills.comb = 2
    tick(t, 1e4, Infinity, noLuck)
    expect(t.honey).toBeCloseTo(plain * (1 + 2 * COMB_BONUS))
    expect(HIVE_SKILLS.every((x) => x.cost.every((c) => c > 0))).toBe(true)
  })

  it('a minute is estimated from the layout, and matches what the bees bring when nothing crosses', () => {
    const s = pathField({ 23: ['dog-rose', true], 24: ['red-tulip', true] })
    const rate = honeyPerMinute(s)
    expect(rate).toBeGreaterThan(0)
    expect(hiveHoneyPerMinute(s, hive(s))).toBeCloseTo(rate)
    tick(s, 600, Infinity, noLuck) // ten minutes; the rose and tulip never cross
    expect(s.honey / 10).toBeCloseTo(rate, 0)
    // Flowers off every path make nothing; a richer comb raises the estimate like the honey itself.
    expect(honeyPerMinute(pathField({ 37: ['dog-rose', true] }))).toBe(0)
    hive(s).skills.comb = 1
    expect(honeyPerMinute(s)).toBeCloseTo(rate * (1 + COMB_BONUS))
  })
})

describe('hive skills', () => {
  it('are paid with honey from the jar, in order, and need their parent skill', () => {
    const s = pathField({})
    expect(learnHiveSkill(s, 22, 'comb').ok).toBe(false) // no honey
    const comb = HIVE_SKILLS.find((x) => x.id === 'comb')!.cost[0]
    s.honey = comb + 10
    expect(learnHiveSkill(s, 22, 'side-paths').ok).toBe(false) // needs the back path
    expect(learnHiveSkill(s, 22, 'comb').ok).toBe(true)
    expect(s.honey).toBe(10)
    expect(hive(s).skills.comb).toBe(1)
    expect(learnHiveSkill(s, 24, 'comb').ok).toBe(false) // no hive there
  })

  it('more paths: back, then sides, then bent into the corners; each bee keeps the path it is given', () => {
    const s = field({ 25: ['dog-rose', true], 23: ['red-rose', true] })
    s.hives = [newHive(24, 'right')]
    const h = hive(s)
    h.skills = { comb: 4 }
    s.honey = 5000
    expect(hivePaths(h)).toEqual([[25]]) // one patch at first
    expect(learnHiveSkill(s, 24, 'longer-paths').ok).toBe(true)
    expect(hivePaths(h)).toEqual([[25, 26]])
    expect(learnHiveSkill(s, 24, 'back-path').ok).toBe(true)
    expect(hivePaths(h)).toEqual([[25, 26], [23, 22]])
    tick(s, 4 * BEE_LEG_SECONDS, Infinity, noLuck) // the right path and home
    expect(bee(s).path).toBe(0) // and the right path again: bees no longer take turns
    expect(setBeePath(s, 24, 0, 1).ok).toBe(true) // sent along the back path instead
    expect(bee(s)).toMatchObject({ path: 1, stop: 0, carry: null, nectar: 0 })
    expect(beeRoute(h, bee(s))).toEqual([23, 22, 23, 24])
    expect(setBeePath(s, 24, 0, 1).ok).toBe(false) // already on it
    expect(setBeePath(s, 24, 0, 2).ok).toBe(false) // not unlocked yet
    expect(setBeePath(s, 24, 1, 0).ok).toBe(false) // no second bee
    expect(setBeePath(s, 25, 0, 0).ok).toBe(false) // no hive there
    expect(learnHiveSkill(s, 24, 'side-paths').ok).toBe(true)
    expect(hivePaths(h)).toEqual([[25, 26], [23, 22], [31, 38], [17, 10]])
    expect(bee(s).path).toBe(1) // learning a path keeps the bee on its chosen one
    // Bent paths: each path can also turn after one patch, into a corner; clockwise first.
    s.honey = 1e5
    expect(learnHiveSkill(s, 24, 'bent-paths').ok).toBe(true)
    expect(hivePaths(h).slice(4)).toEqual([[25, 32, 39], [23, 16, 9], [31, 30, 29], [17, 18, 19]])
    expect(pathDirections(h)[4]).toBe('right, bending down')
    expect(learnHiveSkill(s, 24, 'bent-paths').ok).toBe(true) // then anticlockwise too
    expect(hivePaths(h).slice(8)).toEqual([[25, 18, 11], [23, 30, 37], [31, 32, 33], [17, 16, 15]])
    expect(pathDirections(h)).toHaveLength(12)
    expect(setBeePath(s, 24, 0, 4).ok).toBe(true)
    expect(beeRoute(h, bee(s))).toEqual([25, 32, 39, 32, 25, 24])
    // The second rank of Longer paths reaches the fence from the centre (the bent ones stop there too).
    expect(learnHiveSkill(s, 24, 'longer-paths').ok).toBe(true)
    expect(hivePaths(h).slice(0, 5)).toEqual([[25, 26, 27], [23, 22, 21], [31, 38, 45], [17, 10, 3], [25, 32, 39, 46]])
  })

  it('tending bees give a growing flower a few seconds of growth each visit, at its own rate', () => {
    const s = field({ 25: 'rembrandt-tulip', 26: 'rembrandt-tulip' })
    s.hives = [newHive(24, 'right')]
    s.honey = 1e5
    tick(s, BEE_LEG_SECONDS, Infinity, noLuck) // without the skill a visit changes nothing
    expect(s.plots[25]!.growth).toBeCloseTo(BEE_LEG_SECONDS)
    expect(s.plots[25]!.tended).toBeUndefined()
    expect(learnHiveSkill(s, 24, 'tending').ok).toBe(true)
    tick(s, 2 * BEE_LEG_SECONDS, Infinity, noLuck) // home, then out to 25 again
    expect(s.plots[25]!.growth).toBeCloseTo(3 * BEE_LEG_SECONDS + TENDING_SECONDS[0])
    expect(s.plots[25]!.tended).toBe(true)
    expect(s.plots[26]!.growth).toBeCloseTo(3 * BEE_LEG_SECONDS) // off the path
    learnHiveSkill(s, 24, 'tending') // each rank gives much more: what late flowers need
    tick(s, 2 * BEE_LEG_SECONDS, Infinity, noLuck)
    expect(s.plots[25]!.growth).toBeCloseTo(5 * BEE_LEG_SECONDS + TENDING_SECONDS[0] + TENDING_SECONDS[1])
    expect(TENDING_SECONDS).toEqual([...TENDING_SECONDS].sort((a, b) => a - b))
    // Tending never finishes a flower by itself: it blooms in the next tick, sporting as usual.
    const d = field({ 25: 'common-daisy', 26: ['common-daisy', true] })
    d.hives = [newHive(24, 'right')]
    d.hives[0].skills = { tending: 3 }
    d.plots[25]!.growth = growthNeeded('common-daisy') - 3 // 2 seconds of growing, then the visit
    tick(d, BEE_LEG_SECONDS, Infinity, noLuck)
    expect(isMature(d.plots[25])).toBe(false)
    tick(d, 0.01, Infinity, noLuck)
    expect(d.plots[25]!.species).toBe('oxeye-daisy') // a daisy beside a daisy
    // An orchid with no host gets nothing.
    const o = field({ 26: 'moth-orchid' })
    o.hives = [twoPatchHive(24, 'right')]
    o.hives[0].skills.tending = 3
    tick(o, 2 * BEE_LEG_SECONDS, Infinity, noLuck)
    expect(o.plots[26]!.growth).toBe(0)
  })

  it('old saves keep two-patch paths as a free rank of Longer paths, and get their can paid back', () => {
    type Old = GameState & { can?: { id: string; left: number } | null; cans?: Record<string, number> }
    const s = garden() as Old
    s.hives[0].skills = { comb: 1 }
    s.can = { id: 'gold', left: 3 }
    s.honey = 5
    ;(s as Old & { skills: Record<string, number> }).skills = { 'deep-soak': 2, 'busy-bees': 1 }
    s.plots[24] = { id: 90, species: 'common-daisy', growth: 1, boost: { power: 5 }, watered: true } as GameState['plots'][number]
    expect(toGrowingPaths(s)).toBe(150_000)
    expect(s.hives[0].skills).toEqual({ comb: 1, 'longer-paths': 1 })
    expect(hivePaths(s.hives[0])).toEqual([[24, 25]])
    expect(s.can).toBeUndefined()
    expect(s.honey).toBe(150_005)
    expect(s.plots[24]).toEqual({ id: 90, species: 'common-daisy', growth: 1, tended: true }) // a watered sprout still turns Gerbera
    expect((s as Old & { skills: Record<string, number> }).skills).toEqual({ 'busy-bees': 1 }) // the watering skills' points come back
    expect(toGrowingPaths(s)).toBe(0) // only once
    expect(s.hives[0].skills['longer-paths']).toBe(1)
    // Saves from before the one-can rule held several: the strongest is paid back.
    const t = garden() as Old
    t.cans = { tin: 3, brass: 0, copper: 1 }
    expect(toGrowingPaths(t)).toBe(4_500)
    expect(t.cans).toBeUndefined()
  })

  it('more bees fly different paths at the same time', () => {
    const s = field({ 25: ['dog-rose', true], 23: ['red-tulip', true] })
    s.hives = [newHive(24, 'right')]
    const h = hive(s)
    s.honey = 10_000
    learnHiveSkill(s, 24, 'back-path')
    learnHiveSkill(s, 24, 'more-bees')
    s.honey = 0
    expect(h.bees.map((b) => b.path)).toEqual([0, 1])
    tick(s, BEE_LEG_SECONDS, Infinity, noLuck)
    expect(h.bees.map((b) => b.carry)).toEqual(['dog-rose', 'red-tulip'])
    tick(s, 3 * BEE_LEG_SECONDS, Infinity, noLuck) // both trips end at home, with pollen
    expect(s.honey).toBeCloseTo(2 * plotNectar(s)[25] + 2 * plotNectar(s)[23])
  })

  it('quick wings fly faster and quick ripening speeds up seeds; ripe seeds wait to be harvested', () => {
    const s = pathField({ 23: ['red-tulip', true], 24: ['red-tulip', true] })
    const h = hive(s)
    h.skills = { comb: 4, 'longer-paths': 1 }
    s.honey = 5000
    expect(learnHiveSkill(s, 22, 'quick-wings').ok).toBe(true)
    expect(bee(s).left).toBe(BEE_LEG_SECONDS) // the leg under way finishes as it was
    learnHiveSkill(s, 22, 'quick-ripening')
    leg(s)
    leg(s) // the first leg is the old length, the second a quicker one: the cross happened a little before
    expect(s.plots[24]!.pod?.left).toBeCloseTo(POD_RIPEN_SECONDS * 0.75 - (BEE_LEG_SECONDS - BEE_LEG_SECONDS / 1.2))
    const bag = s.seeds.length
    tick(s, POD_RIPEN_SECONDS, Infinity, noLuck)
    expect(s.plots[24]!.pod?.left).toBe(0) // ripe, but it stays on the field until harvested
    expect(s.seeds).toHaveLength(bag)
  })

  it('old saves get back the honey paid for the removed Gatherer skill', () => {
    const s = pathField({ 24: ['red-tulip', true] })
    const h = hive(s)
    s.honey = 10
    h.skills = { 'quick-ripening': 1, gatherer: 1 } as Hive['skills']
    s.plots[24]!.pod = { species: 'red-tulip', label: 'x', left: 0, gather: true } as NonNullable<Flower['pod']>
    expect(refundRemovedHiveSkills(s)).toBe(150)
    expect(s.honey).toBe(160)
    expect(h.skills).toEqual({ 'quick-ripening': 1 })
    expect(s.plots[24]!.pod).toEqual({ species: 'red-tulip', label: 'x', left: 0 })
    expect(refundRemovedHiveSkills(s)).toBe(0) // only once
  })
})

describe('hives', () => {
  it('every hive sends its own bees, and all their honey goes into the one jar', () => {
    const s = field({ 23: ['dog-rose', true], 25: ['red-tulip', true] })
    s.hives = [newHive(22, 'right'), newHive(26, 'left')]
    tick(s, 4 * BEE_LEG_SECONDS, Infinity, noLuck) // one round trip each, home with pollen
    expect(s.honey).toBeCloseTo(2 * plotNectar(s)[23] + 2 * plotNectar(s)[25])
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
  it('planting needs a cleared patch; every discovery earns one patch to clear, for free', () => {
    const s = garden()
    expect(unlockedCount(s)).toBe(3) // the hive stands on one of them
    expect(s.clears).toBe(1) // one to choose straight away
    expect(plant(s, 1, 8).ok).toBe(false)
    s.honey = 0
    expect(unlockPlot(s, 17).ok).toBe(true) // costs nothing
    expect(s.clears).toBe(0)
    expect(unlockPlot(s, 16).ok).toBe(false) // none left
    plant(s, 1, 17)
    const found = tick(s, 100, Infinity, noLuck) // the Common Daisy blooms: a discovery
    expect(found.map((d) => d.species)).toEqual(['common-daisy'])
    expect(s.clears).toBe(1)
    expect(unlockPlot(s, 16).ok).toBe(true)
    tick(s, 100, Infinity, noLuck)
    expect(s.clears).toBe(0) // no repeat discoveries, no more patches
  })

  it('an empty patch can grow over for free, giving back a patch to clear elsewhere', () => {
    const s = garden() // 11 (hive), 12, 13 cleared; one to clear
    s.honey = 0
    expect(regrowPlot(s, 25).ok).toBe(true)
    expect(s.unlocked[25]).toBe(false)
    expect(s.clears).toBe(2)
    expect(s.honey).toBe(0) // free
    expect(regrowPlot(s, 23).ok).toBe(false) // the hive stands there
    plant(s, s.seeds[0].id, 24)
    expect(regrowPlot(s, 24).ok).toBe(false) // a flower grows there
    expect(regrowPlot(s, 25).ok).toBe(false) // already overgrown
    expect(unlockPlot(s, 17).ok).toBe(true) // cleared again somewhere else
    expect(s.clears).toBe(1)
  })

  it('the last patch never grows over', () => {
    const s = newGame()
    expect(regrowPlot(s, 25).ok).toBe(false)
    expect(cantRegrow(s, 25)).toMatch(/at least one/)
    expect(cantRegrow(s, CENTRE)).toMatch(/hive/)
  })

  it('only patches directly beside a cleared one can be cleared', () => {
    const s = garden()
    s.clears = 10
    expect(orthogonalNeighbors(24).sort((a, b) => a - b)).toEqual([17, 23, 25, 31])
    expect(canClear(s, 17)).toBe(true)
    expect(canClear(s, 8)).toBe(false)
    expect(canClear(s, 24)).toBe(false)
    expect(canClear(s, 9)).toBe(false) // only diagonal to 7, once that's cleared
    expect(unlockPlot(s, 17).ok).toBe(true)
    expect(canClear(s, 9)).toBe(false)
    expect(unlockPlot(s, 10).ok).toBe(true)
    expect(canClear(s, 9)).toBe(true)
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
    expect(moveFlower(s, 24, 8).ok).toBe(false) // overgrown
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

describe('bird feeder', () => {
  const seed = (id: number, species: SpeciesId) => ({ id, species, label: `${species} seed` })
  /** A garden with the feeder on the fence and these seeds in the bag. */
  function withSeeds(...species: SpeciesId[]): GameState {
    const s = garden()
    s.seeds = species.map((x, i) => seed(100 + i, x))
    return s
  }
  /** The same garden, with these flowers in the codex. */
  function found(s: GameState, ...ids: SpeciesId[]) {
    s.codex.push(...ids)
    return s
  }
  /** Feed the bird the first seed in the bag and call it. */
  function feedAndCall(s: GameState) {
    expect(fillFeeder(s, s.seeds[0].id).ok).toBe(true)
    return callBird(s)
  }

  it('hangs on the fence from the start, taking no patch', () => {
    const s = newGame()
    expect(s.feeder).not.toHaveProperty('at')
    // A feeder from a save where it stood on a patch is hung on the fence.
    const old = withSeeds()
    ;(old.feeder as unknown as { at: number }).at = 13
    giveFeederSkills(old)
    expect(old.feeder).not.toHaveProperty('at')
  })

  it('a seed of one family may bring the next family, in the order of the families', () => {
    expect(FEEDER_SIZE).toBe(1)
    expect(familyToBring(['gerbera'])).toBe('tulip')
    expect(familyToBring(['red-tulip'])).toBe('rose')
    expect(familyToBring(['dog-rose'])).toBe('lily')
    expect(familyToBring(['tiger-lily'])).toBe('orchid')
    expect(familyToBring(['moth-orchid'])).toBeNull() // the last family
    expect(familyToBring([])).toBeNull() // empty
    expect(starters('tulip')).toEqual(['red-tulip', 'yellow-tulip'])
    expect(starters('rose')).toEqual(['dog-rose'])
    for (const f of FAMILIES) for (const x of starters(f.id)) expect(species(x).tier).toBe(1)
  })

  it('holds one seed from the bag, which can be taken back', () => {
    const s = withSeeds('common-daisy', 'oxeye-daisy')
    expect(fillFeeder(s, 100).ok).toBe(true)
    expect(feederFull(s)).toBe(true)
    expect(s.seeds).toHaveLength(1)
    expect(fillFeeder(s, 101).ok).toBe(false) // one at a time
    expect(takeFromFeeder(s, 100).ok).toBe(true)
    expect(s.seeds).toHaveLength(2)
    expect(fillFeeder(s, 999).ok).toBe(false) // not in the bag
    tick(s, 1000, Infinity, luck)
    expect(s.feeder.lastVisit).toBeUndefined() // the bird only comes when called
  })

  it('called with the feeder empty, the bird brings a Common Daisy seed, then rests', () => {
    const s = withSeeds()
    expect(feederPreview(s)).toMatchObject({ brings: 'common-daisy', worth: 0 })
    const out = callBird(s)
    expect(out).toMatchObject({ ok: true, message: 'A bird came to the feeder and left a Common Daisy seed in your bag.' })
    expect(s.seeds).toEqual([expect.objectContaining({ species: 'common-daisy', label: 'Common Daisy seed' })])
    expect(s.feeder.points).toBe(0)
    expect(s.feeder.wait).toBe(BIRD_REST_SECONDS)
    expect(callBird(s).ok).toBe(false) // resting
    tick(s, BIRD_REST_SECONDS - 1, Infinity, luck)
    expect(callBird(s).ok).toBe(false)
    tick(s, 1, Infinity, luck)
    expect(callBird(s).ok).toBe(true)
    expect(s.seeds).toHaveLength(2)
    // No room in the bag: the call fails and the bird stays rested.
    const t = withSeeds()
    fillBag(t)
    expect(callBird(t).ok).toBe(false)
    expect(t.feeder.wait).toBe(0)
  })

  it('eats the seed, earns seed points and leaves a seed of a flower found worth up to it', () => {
    const s = found(withSeeds('gerbera'), 'common-daisy', 'oxeye-daisy', 'golden-marguerite', 'gerbera', 'shasta-daisy', 'red-tulip', 'yellow-tulip')
    expect(fillFeeder(s, 100).ok).toBe(true)
    expect(feederPreview(s).brings).toBe('shasta-daisy') // one tier rarer, the dearest it can
    takeFromFeeder(s, 100)
    setFeederWish(s, 'oxeye-daisy')
    expect(fillFeeder(s, 100).ok).toBe(true)
    expect(feederPreview(s)).toMatchObject({ brings: 'oxeye-daisy', worth: 15 })
    expect(callBird(s).ok).toBe(true)
    expect(s.feeder.seeds).toEqual([])
    expect(s.plots.filter(Boolean)).toEqual([]) // nothing lands on the field
    expect(s.seeds).toEqual([expect.objectContaining({ species: 'oxeye-daisy', label: 'Seed from a bird' })])
    expect(s.feeder.points).toBe(15)
    expect(s.feeder.lastVisit).toEqual({ n: 1, species: 'oxeye-daisy' })
    expect(birdMessage(s)).toBe('A bird came to the feeder and left an Oxeye Daisy seed in your bag.')
    // Asked for something too dear: the best it can.
    const t = found(withSeeds('common-daisy'), 'common-daisy', 'oxeye-daisy', 'shasta-daisy')
    setFeederWish(t, 'shasta-daisy')
    fillFeeder(t, 100)
    expect(feederPreview(t).brings).toBe('oxeye-daisy')
    expect(setFeederWish(t, null).ok).toBe(true)
    expect(t.feeder.wish).toBeUndefined()
    expect(setFeederWish(t, 'red-rose').ok).toBe(false) // not found
  })

  it('brings flowers in the codex one tier rarer of the same family, or any worth up to the seed', () => {
    expect(stepUp('common-daisy')).toEqual(['oxeye-daisy', 'golden-marguerite'])
    expect(stepUp('oxeye-daisy')).toEqual(['gerbera'])
    expect(stepUp('ghost-orchid')).toEqual([])
    // A Common Daisy steps up to the Oxeye Daisy, once found; not before.
    const s = found(withSeeds('common-daisy', 'common-daisy'), 'common-daisy', 'oxeye-daisy')
    feedAndCall(s)
    expect(s.seeds.at(-1)).toMatchObject({ species: 'oxeye-daisy', label: 'Seed from a bird' })
    const n = found(withSeeds('common-daisy'), 'common-daisy')
    feedAndCall(n)
    expect(n.seeds).toEqual([expect.objectContaining({ species: 'common-daisy' })])
    // Two tiers up is too far: an Oxeye doesn't bring a Shasta Daisy.
    const u = found(withSeeds('oxeye-daisy'), 'common-daisy', 'oxeye-daisy', 'gerbera', 'shasta-daisy', 'red-tulip', 'yellow-tulip')
    fillFeeder(u, 100)
    expect(feederPreview(u).choices).not.toContain('shasta-daisy')
    expect(feederPreview(u).choices).toContain('gerbera')
    // A Red Tulip (7.5) steps up to the Parrot Tulip, and is worth the Oxeye Daisy (6) but not the Dog Rose (10).
    const t = found(withSeeds('red-tulip'), 'common-daisy', 'oxeye-daisy', 'red-tulip', 'yellow-tulip', 'parrot-tulip', 'dog-rose')
    expect(feederPreview(t).choices).toEqual([])
    fillFeeder(t, 100)
    expect(feederPreview(t).choices).toEqual(['parrot-tulip', 'red-tulip', 'yellow-tulip', 'oxeye-daisy', 'common-daisy'])
  })

  it('a seed that isn\'t Common brings the next family', () => {
    expect(farFamily(['oxeye-daisy'])).toBe('tulip')
    expect(farFamily(['parrot-tulip'])).toBe('rose')
    expect(farFamily(['common-daisy'])).toBeNull() // Common
    expect(farFamily(['ghost-orchid'])).toBeNull() // the last family
    // The first starting seed not found yet, then the next, then the dearest seed found.
    const s = found(withSeeds('oxeye-daisy'), 'common-daisy', 'oxeye-daisy')
    fillFeeder(s, 100)
    expect(feederPreview(s).brings).toBe('red-tulip')
    callBird(s)
    expect(s.seeds).toEqual([expect.objectContaining({ species: 'red-tulip', label: 'Seed from a bird' })])
    expect(s.feeder.lastVisit).toEqual({ n: 1, species: 'red-tulip', next: true })
    expect(birdMessage(s)).toBe('A bird came to the feeder and left a seed from far away in your bag.')
    const again = (...ids: SpeciesId[]) => {
      const t = found(withSeeds('oxeye-daisy'), ...ids)
      fillFeeder(t, 100)
      return feederPreview(t).brings
    }
    expect(again('common-daisy', 'oxeye-daisy', 'red-tulip')).toBe('yellow-tulip')
    expect(again('common-daisy', 'oxeye-daisy', 'red-tulip', 'yellow-tulip')).toBe('red-tulip') // the dearest it can
    expect(again('common-daisy', 'oxeye-daisy', 'gerbera', 'red-tulip', 'yellow-tulip')).toBe('gerbera') // one tier up
  })

  it('tidies the birds of older saves', () => {
    const old = withSeeds()
    ;(old as unknown as { birdsSeen: string[] }).birdsSeen = ['jay']
    old.feeder.lastVisit = { n: 2, bird: 'jay', species: 'red-tulip' } as { n: number; species: SpeciesId }
    giveFeederSkills(old)
    expect(old).not.toHaveProperty('birdsSeen')
    expect(old.feeder.lastVisit).toEqual({ n: 2, species: 'red-tulip' })
  })

  it('feeder skills are bought with seed points: the bird rests less and leaves more seeds', () => {
    const s = withSeeds()
    expect(birdRestSeconds({})).toBe(BIRD_REST_SECONDS)
    expect(learnFeederSkill(s, 'sweet-mix').ok).toBe(false) // no points
    s.honey = 1_000_000
    expect(learnFeederSkill(s, 'sweet-mix').ok).toBe(false) // honey doesn't pay
    s.feeder.points = 10_000
    s.feeder.wait = BIRD_REST_SECONDS
    expect(learnFeederSkill(s, 'sweet-mix').ok).toBe(true)
    expect(s.feeder.points).toBe(10_000 - 30)
    expect(s.feeder.wait).toBeCloseTo(BIRD_REST_SECONDS * 0.8) // the rest under way gets shorter too
    for (let i = 0; i < 2; i++) learnFeederSkill(s, 'sweet-mix')
    expect(learnFeederSkill(s, 'sweet-mix').ok).toBe(false) // maxed
    expect(birdRestSeconds(s.feeder.skills)).toBeCloseTo(BIRD_REST_SECONDS * 0.4)
    // A bigger table: two seeds of the same kind, once the bag has room for both.
    expect(learnFeederSkill(s, 'bigger-table').ok).toBe(true)
    expect(seedsPerVisit(s.feeder.skills)).toBe(2)
    s.feeder.wait = 0
    s.codex.push('common-daisy', 'oxeye-daisy')
    s.seeds = [seed(100, 'oxeye-daisy')]
    s.feeder.wish = 'oxeye-daisy'
    feedAndCall(s)
    expect(s.seeds).toEqual([expect.objectContaining({ species: 'oxeye-daisy' }), expect.objectContaining({ species: 'oxeye-daisy' })])
    expect(birdMessage(s)).toBe('A bird came to the feeder and left 2 Oxeye Daisy seeds in your bag.')
    // Old saves get an empty skill list and no points.
    const old = withSeeds()
    delete (old.feeder as { skills?: unknown }).skills
    delete (old.feeder as { points?: unknown }).points
    giveFeederSkills(old)
    expect(old.feeder.skills).toEqual({})
    expect(old.feeder.points).toBe(0)
  })

  it('Bigger bag gives the seed bag one more space a rank', () => {
    const s = withSeeds()
    expect(bagSize(s)).toBe(SEED_BAG_SIZE)
    fillBag(s)
    expect(callBird(s).ok).toBe(false) // no room
    s.feeder.points = 10_000
    expect(learnFeederSkill(s, 'bigger-bag').ok).toBe(true)
    expect(s.feeder.points).toBe(10_000 - 20)
    expect(bagSize(s)).toBe(SEED_BAG_SIZE + 1)
    expect(bagFull(s)).toBe(false)
    expect(callBird(s).ok).toBe(true)
    expect(s.seeds).toHaveLength(SEED_BAG_SIZE + 1)
    for (let i = 0; i < 4; i++) expect(learnFeederSkill(s, 'bigger-bag').ok).toBe(true)
    expect(learnFeederSkill(s, 'bigger-bag').ok).toBe(false) // maxed
    expect(bagSize(s)).toBe(SEED_BAG_SIZE + 5)
  })

  it('version 23 saves lose Far travellers and get its honey back', () => {
    const s = withSeeds()
    ;(s.feeder.skills as Record<string, number>)['far-travellers'] = 2
    s.feeder.skills['sweet-mix'] = 1
    delete (s.feeder as { points?: unknown }).points
    s.honey = 5
    expect(toSeedFeeder(s)).toBe(1_800)
    expect(s.honey).toBe(1_805)
    expect(s.feeder.skills).toEqual({ 'sweet-mix': 1 })
    expect(s.feeder.points).toBe(0)
    // A garden that never bought the feeder gets one; the gardener's skills go (bought with points: nothing owed).
    const g = garden() as GameState & { skills?: unknown }
    ;(g as unknown as { feeder: null }).feeder = null
    g.skills = { 'busy-bees': 2 }
    expect(toSeedFeeder(g)).toBe(0)
    expect(g.feeder).toEqual(newFeeder())
    expect(g).not.toHaveProperty('skills')
  })

  it('version 24 saves keep one seed in the feeder and get the rest back in the bag', () => {
    const s = withSeeds('common-daisy', 'common-daisy', 'common-daisy')
    s.feeder.seeds = [seed(200, 'gerbera'), seed(201, 'oxeye-daisy'), seed(202, 'red-tulip')]
    s.feeder.wait = 45
    ;(s.feeder as unknown as { daisyWait: number }).daisyWait = 3
    expect(toCalledBird(s)).toBe(2)
    expect(s.feeder.seeds.map((x) => x.id)).toEqual([200])
    expect(s.seeds.map((x) => x.id)).toEqual([100, 101, 102, 201, 202])
    expect(s.feeder.wait).toBe(0)
    expect(s.feeder).not.toHaveProperty('daisyWait')
    // A full bag: the rest are lost.
    const t = withSeeds()
    fillBag(t)
    t.feeder.seeds = [seed(200, 'gerbera'), seed(201, 'oxeye-daisy')]
    expect(toCalledBird(t)).toBe(0)
    expect(t.feeder.seeds).toHaveLength(1)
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

  it('three daisies in a row, a square of tulips and a pair of roses each get their bonus', () => {
    const s = field({
      [at(0, 0)]: ['common-daisy', true], [at(0, 1)]: ['oxeye-daisy', true], [at(0, 2)]: ['gerbera', true],
      [at(2, 0)]: ['red-tulip', true], [at(2, 1)]: ['yellow-tulip', true], [at(3, 0)]: ['red-tulip', true], [at(3, 1)]: ['parrot-tulip', true],
      [at(4, 3)]: ['dog-rose', true], [at(4, 4)]: ['red-rose', true],
    })
    const m = honeyMultipliers(s)
    expect([m[at(0, 0)], m[at(0, 1)], m[at(0, 2)]]).toEqual([3, 3, 3])
    expect([m[at(2, 0)], m[at(2, 1)], m[at(3, 0)], m[at(3, 1)]]).toEqual([5, 5, 5, 5])
    expect([m[at(4, 3)], m[at(4, 4)]]).toEqual([2, 2])
    expect(plotNectar(s)[at(4, 4)]).toBeCloseTo(honeyPerSecond('red-rose') * NECTAR_SECONDS * 2)
  })

  it('needs the same family, all grown, in the exact orientation', () => {
    expect(honeyMultipliers(field({ 22: ['dog-rose', true], 23: ['red-tulip', true] }))[10]).toBe(1)
    expect(honeyMultipliers(field({ 22: ['dog-rose', true], 23: 'dog-rose' }))[10]).toBe(1)
    expect(honeyMultipliers(field({ 22: ['dog-rose', true], 29: ['dog-rose', true] }))[10]).toBe(1)
  })
})

describe('old saves', () => {
  it('pour their coins and every hive\'s honey into the jar, and Haggler becomes Sweet shapes', () => {
    const s = garden() as unknown as Record<string, unknown>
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
  it('the bird rests a while between calls', () => {
    expect(BIRD_REST_SECONDS).toBeGreaterThanOrEqual(10)
  })

  it('every clue is a two-line poem', () => {
    for (const x of SPECIES) expect(x.clue.split('\n')).toHaveLength(2)
  })
})

describe('how a species is found', () => {
  it('every species has a plain-text way to find it, matching its sports, hybrids and the bird', () => {
    for (const s of SPECIES) expect(howFound(s.id).length).toBeGreaterThan(0)
    expect(howFound('oxeye-daisy')).toEqual([
      'Every Common Daisy that blooms with a daisy right beside it.',
    ])
    expect(howFound('black-baccara')).toEqual([
      'Cross two Red Roses, with rich pollen from a bed.',
    ])
    expect(howFound('dog-rose')).toEqual(["Left by the bird when it eats a tulip seed that isn't Common."])
    expect(howFound('rembrandt-tulip')).toEqual([
      'Every Red Tulip, Yellow Tulip or Parrot Tulip that blooms beside a grown Rembrandt Tulip or Semper Augustus.',
      'Every Red Tulip, Yellow Tulip or Parrot Tulip that blooms beside a grown rose.',
    ])
  })
})
