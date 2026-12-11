import { describe, expect, it } from 'vitest'
import {
  FAMILIES, HYBRIDS, SPECIES, WILD_SPECIES, bloomAs, breed, familyOf, findHybrid, species, speciesIn,
  type SpeciesId, type Surroundings,
} from './species'
import {
  bagFull, buyCodexSeed, findLostDaisy, harvestPod, setBeePath, refundRemovedHiveSkills, ownedCan, nextCan, keepStrongestCan, learnFeederSkill, giveFeederSkills, beeRoute, hivePaths, learnHiveSkill, newHive, placeHiveForOldSave, toFixedHive, pathDirections, CENTRE, inBloom, learnSkill, skillPoints, canPower, canRefill, timeToBloom,
  discardSeed, buyCan, canClear, orthogonalNeighbors, moveFlower, isMature, newGame, water, plant,
  tick, unlockPlot, regrowPlot, cantRegrow, plotNectar, honeyMultipliers, discardStored, storageFull, toHoneyJar, seedPrice, honeyPerMinute, hiveHoneyPerMinute,
  storeFlower, unstoreFlower, underThorns, needsHost, digUp, plotTimeToBloom,
  unlockedCount, fillFeeder, takeFromFeeder, feederFull, buyFeeder, newFeeder, birdMessage, type Flower, type GameState, type Hive,
} from './game'
import {
  BEE_LEG_SECONDS, CAN_REFILL_SECONDS, NECTAR_SECONDS, POD_RIPEN_SECONDS, SEED_BAG_SIZE,
  DAISY_SEED_PRICE, STORAGE_SIZE, THORN_SLOWDOWN, WATERING_CANS, flowerValue, formatDuration, growthNeeded,
  honeyPerSecond, CODEX_SEED_MULT, codexSeedPrice,
} from './economy'
import { FAMILY_SHAPE, SHAPE_BONUS } from './shapes'
import { COMB_BONUS, HIVE_SKILLS } from './hives'
import { BIRD_ARRIVAL_SECONDS, FEEDER_SIZE, familyToBring, starters } from './birds'
import { birdArrivalSeconds, nextFlowerChance } from './feeder'
import { FEEDER_PRICE } from './economy'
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

/** A field whose hive stands on patch 10 facing right, so the bee's path is patch 11, then 12. */
function pathField(cells: Record<number, SpeciesId | [SpeciesId, boolean]>): GameState {
  const s = field(cells)
  s.hives = [newHive(10, 'right')]
  return s
}

/** A garden a little way in: the three middle patches cleared and a hive on 11, facing right. */
function garden(): GameState {
  const s = newGame()
  for (const i of [11, 12, 13]) s.unlocked[i] = true
  s.clears = 1
  s.hives = [newHive(11, 'right')]
  return s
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

const around = (neighbors: Surroundings['neighbors'], watered = false): Surroundings => ({ neighbors, watered })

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
    expect(bloomAs('parrot-tulip', { neighbors: [rem, rem, rem], watered: false })).toBe('viceroy-tulip')
    expect(bloomAs('parrot-tulip', { neighbors: [rem, { ...rem, grown: false }, rem], watered: false })).toBe('viceroy-tulip')
    expect(bloomAs('parrot-tulip', { neighbors: [rem, rem], watered: false })).toBe('rembrandt-tulip')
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

  it('daisies: watered gives Gerbera, a daisy beside gives Oxeye; alone, one bred from an Oxeye gives Golden Marguerite', () => {
      expect(bloomAs('common-daisy', around([daisy], true))).toBe('gerbera') // watered is checked first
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
    const s = pathField({ 11: ['oxeye-daisy', true], 12: ['common-daisy', true] })
    leg(s, luck)
    leg(s, luck)
    expect(s.plots[12]!.pod).toMatchObject({ species: 'common-daisy', parents: ['common-daisy', 'oxeye-daisy'] })
    s.plots[12]!.pod!.left = 0
    expect(harvestPod(s, 12).ok).toBe(true)
    const seed = s.seeds.at(-1)!
    expect(seed.parents).toEqual(['common-daisy', 'oxeye-daisy'])
    expect(plant(s, seed.id, 24).ok).toBe(true)
    expect(s.plots[24]!.parents).toEqual(['common-daisy', 'oxeye-daisy'])
    tick(s, 10, 0, luck) // it blooms alone in the corner
    expect(s.plots[24]!.species).toBe('golden-marguerite')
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
    // A Dog Rose beside a grown daisy, and a watered Moth Orchid, before either is in the codex.
    const s = field({ 12: 'dog-rose', 13: ['common-daisy', true], 7: 'moth-orchid', 8: ['common-daisy', true] })
    s.codex = ['common-daisy']
    s.plots[7]!.watered = true
    tick(s, 100, 0, luck)
    expect(s.plots[12]!.species).toBe('dog-rose')
    expect(s.plots[7]!.species).toBe('moth-orchid')
    // Once known, the next one sports as usual.
    const t = field({ 12: 'dog-rose', 13: ['common-daisy', true] })
    t.codex = ['common-daisy', 'dog-rose']
    tick(t, 100, 0, luck)
    expect(t.plots[12]!.species).toBe('white-rose')
  })

  it('happen in the field when a flower blooms, judged by what stands around it then', () => {
    // A lone daisy bred from an oxeye turns golden (a pure one alone does not); daisies beside a daisy
    // become oxeyes.
    const s = field({ 0: 'common-daisy', 24: 'common-daisy', 7: 'common-daisy', 11: 'common-daisy', 12: 'common-daisy', 13: 'common-daisy' })
    s.plots[0]!.parents = ['oxeye-daisy', 'common-daisy']
    tick(s, 8, Infinity, luck)
    expect(s.plots[0]!.species).toBe('golden-marguerite')
    expect(s.plots[24]!.species).toBe('common-daisy')
    expect(s.plots[12]!.species).toBe('oxeye-daisy')
    expect(s.plots[7]!.species).toBe('oxeye-daisy') // one daisy beside it is enough
    expect(s.codex).toEqual(expect.arrayContaining(['golden-marguerite', 'oxeye-daisy', 'common-daisy']))
    // A watered daisy becomes a Gerbera, fully grown, and forgets it was watered.
    const t = field({ 12: 'common-daisy' })
    t.can = { id: 'tin', left: 0 }
    water(t, 12)
    tick(t, 100, Infinity, luck)
    expect(t.plots[12]!.species).toBe('gerbera')
    expect(t.plots[12]!.watered).toBeUndefined()
    expect(isMature(t.plots[12])).toBe(true)
  })

})


describe('game', () => {
  it('a new garden is its one hive in the centre, the patch its bee flies to, one daisy seed and no honey', () => {
    const s = newGame()
    expect(s.honey).toBe(0) // the bees make all of it
    expect(s.hives).toEqual([expect.objectContaining({ at: CENTRE, facing: 'right' })])
    expect(CENTRE).toBe(12)
    expect(s.unlocked.flatMap((u, i) => (u ? [i] : []))).toEqual([12, 13])
    expect(hivePaths(s.hives[0])).toEqual([[13, 14]]) // from the centre a path reaches the fence
    expect(s.seeds.map((x) => x.species)).toEqual(['common-daisy'])
    expect(s.clears).toBe(0) // the daisy's first bloom earns the next one
    expect(plant(s, s.seeds[0].id, CENTRE).ok).toBe(false) // the hive stands there
  })

  it('old saves keep one hive, the one with most skills, moved to the centre; the rest are paid back', () => {
    const s = garden() // a hive on 11
    s.unlocked.fill(true)
    s.plots[12] = { id: 60, species: 'dog-rose', growth: 0 }
    const second = newHive(20, 'up')
    second.skills = { comb: 2, 'long-reach': 1 } as Hive['skills']
    s.hives.push(second, newHive(4, 'down'))
    s.honey = 10
    const refund = toFixedHive(s)
    // The plain hive on 11 (the second bought: 2,500) and the one on 4 (25,000) go; the hive on 20 stays.
    expect(refund).toBe(2_500 + 25_000)
    expect(s.honey).toBe(10 + refund)
    expect(s.hives).toEqual([expect.objectContaining({ at: CENTRE, facing: 'up' })])
    expect(s.hives[0].skills).toEqual({ comb: 2, 'bent-paths': 1 }) // Long reach became Bent paths
    expect(s.plots[20]).toMatchObject({ species: 'dog-rose' }) // swapped onto the patch it left
    expect(s.version).toBe(21)
    // A garden with no hive yet gets one; what stood on the centre goes to a free cleared patch.
    const t = newGame()
    t.hives = []
    t.plots[12] = { id: 61, species: 'common-daisy', growth: 0 }
    expect(toFixedHive(t)).toBe(0)
    expect(t.hives).toEqual([expect.objectContaining({ at: CENTRE })])
    expect(t.plots[13]).toMatchObject({ species: 'common-daisy' })
    // With no free patch it goes into storage.
    const u = newGame()
    u.hives = []
    u.plots[12] = { id: 62, species: 'common-daisy', growth: 0 }
    u.plots[13] = { id: 63, species: 'common-daisy', growth: 0 }
    toFixedHive(u)
    expect(u.storage.map((f) => f.id)).toEqual([62])
  })

  it('the first daisy earns the second patch, and a daisy planted beside it blooms as an Oxeye', () => {
    const s = newGame()
    expect(plant(s, s.seeds[0].id, 13).ok).toBe(true)
    tick(s, 100, Infinity, noLuck)
    expect(s.codex).toEqual(['common-daisy'])
    expect(s.clears).toBe(1)
    expect(unlockPlot(s, 14).ok).toBe(true)
    expect(buyCodexSeed(s, 'common-daisy').ok).toBe(true) // daisy seeds are free
    expect(plant(s, s.seeds[0].id, 14).ok).toBe(true)
    tick(s, 100, Infinity, noLuck)
    expect(s.plots[14]!.species).toBe('oxeye-daisy')
    expect(s.codex).toEqual(['common-daisy', 'oxeye-daisy'])
    expect(s.clears).toBe(1) // room for the next riddle
  })

  it('grows, discovers, makes honey, and flowers are pulled up rather than sold', () => {
    const s = garden()
    expect(s.seeds.map((x) => x.species)).toEqual(['common-daisy']) // every garden starts with one daisy
    s.honey = 1000
    s.seeds.push({ id: 90, species: 'red-tulip', label: 'Seed from a Jay' }, { id: 91, species: 'dog-rose', label: 'Seed from a Blackbird' })
    expect(plant(s, s.seeds[0].id, 11).ok).toBe(false) // the hive stands there
    expect(unlockPlot(s, 10).ok).toBe(true) // the one patch a new garden may clear
    expect(plant(s, s.seeds[0].id, 10).ok).toBe(true)
    expect(plant(s, s.seeds[0].id, 12).ok).toBe(true)
    expect(plant(s, s.seeds[0].id, 13).ok).toBe(true)
    const honeyBefore = s.honey
    const found = tick(s, 1000, Infinity, noLuck)
    // In bloom order. The daisy stands alone, but grew from a pure seed, so it stays a Common Daisy.
    expect(found.map((d) => d.species)).toEqual(['common-daisy', 'red-tulip', 'dog-rose'])
    // Discoveries pay nothing: the honey is what the bee made visiting the daisy and tulip on its path.
    expect(s.honey).toBeGreaterThan(honeyBefore)

    tick(s, 10, Infinity, noLuck)
    expect(s.codex).toHaveLength(3) // no repeat discoveries

    expect(s.plots.some((f) => f?.pod)).toBe(false) // daisy, tulip, rose: nothing the bee can cross

    expect(digUp(s, 13).ok).toBe(true) // flowers are pulled up, not sold
    expect(s.plots[13]).toBeNull()
  })

  it('the bee flies the two patches the hive faces, back the same way, and home', () => {
    const s = garden()
    const h = hive(s)
    expect(h.at).toBe(11) // on the left of the three starting patches
    expect(s.unlocked[h.at]).toBe(true)
    expect(hivePaths(h)).toEqual([[12, 13]])
    expect(beeRoute(h, h.bees[0])).toEqual([12, 13, 12, 11])
    h.facing = 'down' // (the rules work for a hive anywhere; the game's one hive stays in the centre)
    expect(hivePaths(h)).toEqual([[16, 21]])
    h.facing = 'left'
    expect(hivePaths(h)).toEqual([[10]]) // cut short by the fence
    h.at = 10
    expect(hivePaths(h)).toEqual([[]]) // facing the fence
    expect(beeRoute(h, h.bees[0])).toEqual([10])
    h.at = 13
    h.facing = 'right'
    expect(hivePaths(h)).toEqual([[14]]) // cut short by the fence, never wrapping to the next row
  })

  it('carries the last flower\'s pollen: patch 2 is pollinated and goes to seed, patch 1 stays in bloom', () => {
    const s = pathField({ 11: ['red-tulip', true], 12: ['yellow-tulip', true] })
    const nectar = plotNectar(s)
    leg(s, luck)
    expect(bee(s).carry).toBe('red-tulip')
    leg(s, luck)
    // Plain pollen never makes a hybrid, however lucky: the seed is one of the parents.
    expect(s.plots[12]!.pod).toEqual({ species: 'yellow-tulip', label: 'Yellow Tulip × Red Tulip', left: POD_RIPEN_SECONDS, parents: ['yellow-tulip', 'red-tulip'] })
    expect(bee(s).carry).toBeNull() // a flower gone to seed gives no pollen
    expect(s.honey).toBe(0) // nectar only turns to honey at home
    leg(s, luck)
    expect(bee(s).carry).toBe('red-tulip') // picks the red up again on the way back
    leg(s, luck)
    expect(bee(s).carry).toBeNull() // dropped at the hive
    expect(s.honey).toBeCloseTo(2 * nectar[11] + nectar[12]) // home with pollen: the whole trip's nectar
    expect(s.plots[11]!.pod).toBeUndefined()
    // Next rounds: the seed head is passed over, and the red rose never pollinates itself.
    tick(s, 8 * BEE_LEG_SECONDS, Infinity, luck)
    expect(s.plots[11]!.pod).toBeUndefined()
  })

  it('a flower in a bed gives rich pollen, which makes a hybrid; pollinating it breaks the bed', () => {
    // 12, 13, 17, 18: a square bed of yellow tulips.
    const bed: Record<number, [SpeciesId, boolean]> = { 12: ['yellow-tulip', true], 13: ['yellow-tulip', true], 17: ['yellow-tulip', true], 18: ['yellow-tulip', true] }
    const s = pathField(bed)
    leg(s, luck)
    leg(s, luck)
    expect(bee(s)).toMatchObject({ carry: 'yellow-tulip', rich: true })
    // Rich pollen brought to a red tulip makes a Parrot Tulip.
    const r = pathField({ 11: ['red-tulip', true] })
    Object.assign(bee(r), { carry: 'yellow-tulip', carryFrom: 13, rich: true })
    leg(r, luck)
    expect(r.plots[11]!.pod).toMatchObject({ species: 'parrot-tulip', label: 'Red Tulip × rich Yellow Tulip' })
    // A bed flower that gets pollen of its own family is pollinated like any other, and leaves its bed.
    const t = pathField({ 11: ['red-tulip', true], ...bed })
    expect(honeyMultipliers(t)[13]).toBeGreaterThan(1)
    leg(t, luck)
    expect(bee(t)).toMatchObject({ carry: 'red-tulip' })
    expect(bee(t).rich).toBeUndefined()
    leg(t, luck)
    expect(t.plots[12]!.pod).toMatchObject({ species: 'yellow-tulip', label: 'Yellow Tulip × Red Tulip' })
    expect(bee(t).carry).toBeNull()
    expect(honeyMultipliers(t)[13]).toBe(1) // the bed is broken until 12 is harvested and blooms again
    // The same cross with plain pollen (no bed) gives no hybrid.
    const u = pathField({ 11: ['red-tulip', true], 12: ['yellow-tulip', true] })
    for (let k = 0; k < 3; k++) leg(u, luck)
    expect(u.plots[12]!.pod?.species).toBe('yellow-tulip')
  })


  it('a flower of another family takes over the pollen without being pollinated', () => {
    const s = pathField({ 11: ['red-rose', true], 12: ['red-tulip', true] })
    leg(s)
    leg(s)
    expect(s.plots[12]!.pod).toBeUndefined()
    expect(bee(s).carry).toBe('red-tulip')
    leg(s)
    expect(s.plots[11]!.pod).toBeUndefined() // tulip pollen does nothing for a rose
    expect(bee(s).carry).toBe('red-rose')
  })

  it('empty patches and sprouts change nothing, and crosses need no honey', () => {
    const s = pathField({ 11: ['dog-rose', true], 12: 'dog-rose' })
    tick(s, 4 * BEE_LEG_SECONDS, Infinity, noLuck) // the sprout grows meanwhile but isn't grown in time
    expect(s.plots.some((f) => f?.pod)).toBe(false)
    const t = pathField({ 11: ['red-tulip', true], 12: ['red-tulip', true] })
    leg(t)
    leg(t)
    expect(t.plots[12]!.pod).toBeDefined()
  })

  it('a seed head makes no honey, ripens, and gives one seed; then the flower grows back as itself', () => {
    const s = pathField({ 11: ['red-tulip', true], 12: ['red-tulip', true] })
    leg(s)
    leg(s)
    const head = s.plots[12]!
    expect(inBloom(head)).toBe(false)
    expect(plotNectar(s)[12]).toBe(0)
    expect(storeFlower(s, 12).ok).toBe(false)
    expect(harvestPod(s, 12).ok).toBe(false) // not ripe
    tick(s, POD_RIPEN_SECONDS, Infinity, noLuck)
    const bred = s.totalBred
    fillBag(s)
    expect(harvestPod(s, 12).ok).toBe(false) // bag full: it waits
    s.seeds.pop()
    expect(harvestPod(s, 12).ok).toBe(true)
    expect(s.seeds.at(-1)).toMatchObject({ species: 'red-tulip', label: 'Red Tulip × Red Tulip' })
    expect(s.totalBred).toBe(bred + 1)
    expect(s.plots[12]).toMatchObject({ species: 'red-tulip', growth: 0, regrowing: true })
    expect(s.plots[12]!.pod).toBeUndefined()
    // It never sports while growing back, even in a crowd where a fresh daisy turns Oxeye.
    const crowd: Record<number, [SpeciesId, boolean]> = { 11: ['oxeye-daisy', true], 13: ['oxeye-daisy', true], 7: ['oxeye-daisy', true] }
    const fresh = field({ ...crowd, 12: 'common-daisy' })
    tick(fresh, 1000, 0, luck)
    expect(fresh.plots[12]!.species).toBe('oxeye-daisy')
    const t = field({ ...crowd })
    t.plots[12] = { id: 80, species: 'common-daisy', growth: 0, regrowing: true }
    tick(t, 1000, 0, luck)
    expect(t.plots[12]!.species).toBe('common-daisy')
    expect(t.plots[12]!.regrowing).toBeUndefined()
  })

  it('the bee works through offline time, and pods made partway through ripen for the rest of it', () => {
    const s = pathField({ 11: ['red-tulip', true], 12: ['red-tulip', true] })
    tick(s, 3600, Infinity, noLuck)
    expect(s.plots[12]!.pod?.left).toBe(0)
    expect(s.plots[11]!.pod).toBeUndefined()
  })

  it('the hive takes its patch for good: nothing is planted or moved there, and it never grows over', () => {
    const s = newGame()
    s.unlocked.fill(true)
    expect(plant(s, s.seeds[0].id, CENTRE).ok).toBe(false)
    s.plots[13] = { id: 50, species: 'dog-rose', growth: 0 }
    expect(moveFlower(s, 13, CENTRE).ok).toBe(false)
    expect(regrowPlot(s, CENTRE).ok).toBe(false)
  })

  it('old saves get their hive on a free patch', () => {
    const s = garden()
    s.plots[11] = { id: 51, species: 'dog-rose', growth: 0 }
    expect(placeHiveForOldSave(s.plots, s.unlocked).at).toBe(12) // first empty cleared patch
    const t = garden()
    expect(placeHiveForOldSave(t.plots, t.unlocked)).toEqual({ at: 11, facing: 'right' })
  })

  it('offline, bees only fly for the capped time', () => {
    const s = pathField({ 11: ['red-tulip', true] })
    tick(s, 1000, 4 * BEE_LEG_SECONDS, noLuck) // one round trip (11, 12, 11, home): patch 1 is visited twice
    expect(s.honey).toBeCloseTo(2 * honeyPerSecond('red-tulip') * NECTAR_SECONDS)
  })

  it('stores grown flowers off the field, where they make no honey, and plants or sells them later', () => {
    const s = field({ 11: 'dog-rose' })
    s.unlocked.fill(false)
    for (const i of [11, 12, 13]) s.unlocked[i] = true
    const id = s.plots[11]!.id
    expect(storeFlower(s, 11).ok).toBe(false) // still growing
    expect(storeFlower(s, 12).ok).toBe(false) // empty patch
    tick(s, 1e6, Infinity, noLuck)
    expect(storeFlower(s, 11).ok).toBe(true)
    expect(s.plots[11]).toBeNull()
    expect(plotNectar(s).every((n) => n === 0)).toBe(true)
    expect(unstoreFlower(s, id, 0).ok).toBe(false) // overgrown
    s.plots[13] = { id: 99, species: 'red-tulip', growth: 0 }
    expect(unstoreFlower(s, id, 13).ok).toBe(false) // occupied
    expect(unstoreFlower(s, id, 12).ok).toBe(true)
    expect(isMature(s.plots[12])).toBe(true)
    expect(storeFlower(s, 12).ok).toBe(true)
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
    const s = field({ 12: ['oxeye-daisy', true] })
    tick(s, 3600, Infinity, luck)
    expect(s.plots.filter(Boolean)).toHaveLength(1)
  })

  it('thorns: other flowers beside a grown rose grow slower; roses and far flowers do not', () => {
    const s = field({ 12: 'red-tulip', 13: ['dog-rose', true], 14: 'dog-rose', 10: 'red-tulip' })
    expect(underThorns(s, 12)).toBe(true)
    expect(underThorns(s, 14)).toBe(false) // a rose
    expect(underThorns(s, 10)).toBe(false) // not beside it
    tick(s, 8, Infinity, noLuck)
    expect(s.plots[12]!.growth).toBeCloseTo(8 * (1 - THORN_SLOWDOWN))
    expect(s.plots[10]!.growth).toBeCloseTo(8)
    expect(plotTimeToBloom(s, 12)).toBeCloseTo((10 - 6) / (1 - THORN_SLOWDOWN))
    // A rose that is still growing has no thorns yet.
    const t = field({ 12: 'red-tulip', 13: 'dog-rose' })
    expect(underThorns(t, 12)).toBe(false)
  })

  it('epiphytes: an orchid only grows beside a grown flower of another family', () => {
    const s = field({ 12: 'moth-orchid', 13: ['bee-orchid', true], 10: 'moth-orchid', 5: ['madonna-lily', true] })
    expect(needsHost(s, 12)).toBe(true) // only another orchid beside it
    expect(needsHost(s, 10)).toBe(false) // the lily holds it up
    expect(plotTimeToBloom(s, 12)).toBe(Infinity)
    expect(formatDuration(Infinity)).toBe('waiting')
    tick(s, 30, Infinity, noLuck)
    expect(s.plots[12]!.growth).toBe(0)
    expect(s.plots[10]!.growth).toBeCloseTo(30)
    // A growing neighbour is no host yet; a grown orchid needs none.
    expect(needsHost(field({ 12: 'moth-orchid', 13: 'dog-rose' }), 12)).toBe(true)
    expect(needsHost(field({ 12: ['moth-orchid', true] }), 12)).toBe(false)
    // A hive holds an orchid up too (the feeder hangs on the fence, so it can't).
    const h = field({ 1: 'moth-orchid' }) // the hive stands on 0
    expect(needsHost(h, 1)).toBe(false)
    // An orchid growing back after giving a seed is rooted already.
    const r = field({ 12: ['moth-orchid', true] })
    r.plots[12] = { ...r.plots[12]!, growth: 0, regrowing: true }
    expect(needsHost(r, 12)).toBe(false)
    tick(r, 10, 0, luck)
    expect(r.plots[12]!.growth).toBeCloseTo(10)

  })

  it('staining pollen: a bee keeps lily pollen past flowers of other families', () => {
    const s = pathField({ 11: ['madonna-lily', true], 12: ['dog-rose', true] })
    leg(s)
    expect(bee(s).carry).toBe('madonna-lily')
    leg(s)
    expect(bee(s).carry).toBe('madonna-lily') // the rose did not replace it
    const t = pathField({ 11: ['red-tulip', true], 12: ['dog-rose', true] })
    leg(t)
    leg(t)
    expect(bee(t).carry).toBe('dog-rose') // other pollen is replaced as usual
  })

})

describe('honey', () => {
  it('comes only from bee visits: NECTAR_SECONDS of the flower\'s rate, shape bonus included', () => {
    const s = pathField({ 11: ['dog-rose', true], 21: ['red-tulip', true] }) // 21 is off the path
    expect(plotNectar(s)[11]).toBeCloseTo(honeyPerSecond('dog-rose') * NECTAR_SECONDS)
    tick(s, 4 * BEE_LEG_SECONDS, Infinity, noLuck) // 11, 12, 11, home
    expect(s.honey).toBeCloseTo(2 * plotNectar(s)[11])
    // A rose pair beside each other: a visit to either pays double, even if only one is on a path.
    const t = field({ 11: ['dog-rose', true], 12: ['dog-rose', true] })
    expect(plotNectar(t)[11]).toBeCloseTo(2 * honeyPerSecond('dog-rose') * NECTAR_SECONDS)
  })

  it('goes into one jar with no limit; a richer comb adds to what its bees bring', () => {
    const s = pathField({ 11: ['dog-rose', true], 12: ['red-tulip', true] })
    tick(s, 1e4, Infinity, noLuck)
    const plain = s.honey
    expect(plain).toBeGreaterThan(1000) // no cap
    const t = pathField({ 11: ['dog-rose', true], 12: ['red-tulip', true] })
    hive(t).skills.comb = 2
    tick(t, 1e4, Infinity, noLuck)
    expect(t.honey).toBeCloseTo(plain * (1 + 2 * COMB_BONUS))
    expect(HIVE_SKILLS.every((x) => x.cost.every((c) => c > 0))).toBe(true)
  })

  it('a minute is estimated from the layout, and matches what the bees bring when nothing crosses', () => {
    const s = pathField({ 11: ['dog-rose', true], 12: ['red-tulip', true] })
    const rate = honeyPerMinute(s)
    expect(rate).toBeGreaterThan(0)
    expect(hiveHoneyPerMinute(s, hive(s))).toBeCloseTo(rate)
    tick(s, 600, Infinity, noLuck) // ten minutes; the rose and tulip never cross
    expect(s.honey / 10).toBeCloseTo(rate, 0)
    // Flowers off every path make nothing; a richer comb raises the estimate like the honey itself.
    expect(honeyPerMinute(pathField({ 21: ['dog-rose', true] }))).toBe(0)
    hive(s).skills.comb = 1
    expect(honeyPerMinute(s)).toBeCloseTo(rate * (1 + COMB_BONUS))
  })
})

describe('hive skills', () => {
  it('are paid with honey from the jar, in order, and need their parent skill', () => {
    const s = pathField({})
    expect(learnHiveSkill(s, 10, 'comb').ok).toBe(false) // no honey
    const comb = HIVE_SKILLS.find((x) => x.id === 'comb')!.cost[0]
    s.honey = comb + 10
    expect(learnHiveSkill(s, 10, 'side-paths').ok).toBe(false) // needs the back path
    expect(learnHiveSkill(s, 10, 'comb').ok).toBe(true)
    expect(s.honey).toBe(10)
    expect(hive(s).skills.comb).toBe(1)
    expect(learnHiveSkill(s, 12, 'comb').ok).toBe(false) // no hive there
  })

  it('more paths: back, then sides, then bent into the corners; each bee keeps the path it is given', () => {
    const s = field({ 13: ['dog-rose', true], 11: ['red-rose', true] })
    s.hives = [newHive(12, 'right')]
    const h = hive(s)
    h.skills = { comb: 4 }
    s.honey = 5000
    expect(learnHiveSkill(s, 12, 'back-path').ok).toBe(true)
    expect(hivePaths(h)).toEqual([[13, 14], [11, 10]])
    tick(s, 4 * BEE_LEG_SECONDS, Infinity, noLuck) // the right path and home
    expect(bee(s).path).toBe(0) // and the right path again: bees no longer take turns
    expect(setBeePath(s, 12, 0, 1).ok).toBe(true) // sent along the back path instead
    expect(bee(s)).toMatchObject({ path: 1, stop: 0, carry: null, nectar: 0 })
    expect(beeRoute(h, bee(s))).toEqual([11, 10, 11, 12])
    expect(setBeePath(s, 12, 0, 1).ok).toBe(false) // already on it
    expect(setBeePath(s, 12, 0, 2).ok).toBe(false) // not unlocked yet
    expect(setBeePath(s, 12, 1, 0).ok).toBe(false) // no second bee
    expect(setBeePath(s, 13, 0, 0).ok).toBe(false) // no hive there
    expect(learnHiveSkill(s, 12, 'side-paths').ok).toBe(true)
    expect(hivePaths(h)).toEqual([[13, 14], [11, 10], [17, 22], [7, 2]])
    expect(bee(s).path).toBe(1) // learning a path keeps the bee on its chosen one
    // Bent paths: each path can also turn after one patch, into a corner; clockwise first.
    s.honey = 1e5
    expect(learnHiveSkill(s, 12, 'bent-paths').ok).toBe(true)
    expect(hivePaths(h).slice(4)).toEqual([[13, 18, 23], [11, 6, 1], [17, 16, 15], [7, 8, 9]])
    expect(pathDirections(h)[4]).toBe('right, bending down')
    expect(learnHiveSkill(s, 12, 'bent-paths').ok).toBe(true) // then anticlockwise too
    expect(hivePaths(h).slice(8)).toEqual([[13, 8, 3], [11, 16, 21], [17, 18, 19], [7, 6, 5]])
    expect(pathDirections(h)).toHaveLength(12)
    expect(setBeePath(s, 12, 0, 4).ok).toBe(true)
    expect(beeRoute(h, bee(s))).toEqual([13, 18, 23, 18, 13, 12])
  })

  it('more bees fly different paths at the same time', () => {
    const s = field({ 13: ['dog-rose', true], 11: ['red-tulip', true] })
    s.hives = [newHive(12, 'right')]
    const h = hive(s)
    s.honey = 10_000
    learnHiveSkill(s, 12, 'back-path')
    learnHiveSkill(s, 12, 'more-bees')
    s.honey = 0
    expect(h.bees.map((b) => b.path)).toEqual([0, 1])
    tick(s, BEE_LEG_SECONDS, Infinity, noLuck)
    expect(h.bees.map((b) => b.carry)).toEqual(['dog-rose', 'red-tulip'])
    tick(s, 3 * BEE_LEG_SECONDS, Infinity, noLuck) // both trips end at home, with pollen
    expect(s.honey).toBeCloseTo(2 * plotNectar(s)[13] + 2 * plotNectar(s)[11])
  })

  it('quick wings fly faster and quick ripening speeds up seeds; ripe seeds wait to be harvested', () => {
    const s = pathField({ 11: ['red-tulip', true], 12: ['red-tulip', true] })
    const h = hive(s)
    h.skills = { comb: 4 }
    s.honey = 5000
    expect(learnHiveSkill(s, 10, 'quick-wings').ok).toBe(true)
    expect(bee(s).left).toBe(BEE_LEG_SECONDS) // the leg under way finishes as it was
    learnHiveSkill(s, 10, 'quick-ripening')
    leg(s)
    leg(s) // the first leg is the old length, the second a quicker one: the cross happened a little before
    expect(s.plots[12]!.pod?.left).toBeCloseTo(POD_RIPEN_SECONDS * 0.75 - (BEE_LEG_SECONDS - BEE_LEG_SECONDS / 1.2))
    const bag = s.seeds.length
    tick(s, POD_RIPEN_SECONDS, Infinity, noLuck)
    expect(s.plots[12]!.pod?.left).toBe(0) // ripe, but it stays on the field until harvested
    expect(s.seeds).toHaveLength(bag)
  })

  it('old saves get back the honey paid for the removed Gatherer skill', () => {
    const s = pathField({ 12: ['red-tulip', true] })
    const h = hive(s)
    s.honey = 10
    h.skills = { 'quick-ripening': 1, gatherer: 1 } as Hive['skills']
    s.plots[12]!.pod = { species: 'red-tulip', label: 'x', left: 0, gather: true } as NonNullable<Flower['pod']>
    expect(refundRemovedHiveSkills(s)).toBe(150)
    expect(s.honey).toBe(160)
    expect(h.skills).toEqual({ 'quick-ripening': 1 })
    expect(s.plots[12]!.pod).toEqual({ species: 'red-tulip', label: 'x', left: 0 })
    expect(refundRemovedHiveSkills(s)).toBe(0) // only once
  })
})

describe('hives', () => {
  it('every hive sends its own bees, and all their honey goes into the one jar', () => {
    const s = field({ 11: ['dog-rose', true], 13: ['red-tulip', true] })
    s.hives = [newHive(10, 'right'), newHive(14, 'left')]
    tick(s, 4 * BEE_LEG_SECONDS, Infinity, noLuck) // one round trip each, home with pollen
    expect(s.honey).toBeCloseTo(2 * plotNectar(s)[11] + 2 * plotNectar(s)[13])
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
    expect(plant(s, 1, 0).ok).toBe(false)
    s.honey = 0
    expect(unlockPlot(s, 7).ok).toBe(true) // costs nothing
    expect(s.clears).toBe(0)
    expect(unlockPlot(s, 6).ok).toBe(false) // none left
    plant(s, 1, 7)
    const found = tick(s, 100, Infinity, noLuck) // the Common Daisy blooms: a discovery
    expect(found.map((d) => d.species)).toEqual(['common-daisy'])
    expect(s.clears).toBe(1)
    expect(unlockPlot(s, 6).ok).toBe(true)
    tick(s, 100, Infinity, noLuck)
    expect(s.clears).toBe(0) // no repeat discoveries, no more patches
  })

  it('an empty patch can grow over for free, giving back a patch to clear elsewhere', () => {
    const s = garden() // 11 (hive), 12, 13 cleared; one to clear
    s.honey = 0
    expect(regrowPlot(s, 13).ok).toBe(true)
    expect(s.unlocked[13]).toBe(false)
    expect(s.clears).toBe(2)
    expect(s.honey).toBe(0) // free
    expect(regrowPlot(s, 11).ok).toBe(false) // the hive stands there
    plant(s, s.seeds[0].id, 12)
    expect(regrowPlot(s, 12).ok).toBe(false) // a flower grows there
    expect(regrowPlot(s, 13).ok).toBe(false) // already overgrown
    expect(unlockPlot(s, 7).ok).toBe(true) // cleared again somewhere else
    expect(s.clears).toBe(1)
  })

  it('the last patch never grows over', () => {
    const s = newGame()
    expect(regrowPlot(s, 13).ok).toBe(false)
    expect(cantRegrow(s, 13)).toMatch(/at least one/)
    expect(cantRegrow(s, CENTRE)).toMatch(/hive/)
  })

  it('only patches directly beside a cleared one can be cleared', () => {
    const s = garden()
    s.clears = 10
    expect(orthogonalNeighbors(12).sort((a, b) => a - b)).toEqual([7, 11, 13, 17])
    expect(canClear(s, 7)).toBe(true)
    expect(canClear(s, 0)).toBe(false)
    expect(canClear(s, 12)).toBe(false)
    expect(canClear(s, 1)).toBe(false) // only diagonal to 7, once that's cleared
    expect(unlockPlot(s, 7).ok).toBe(true)
    expect(canClear(s, 1)).toBe(false)
    expect(unlockPlot(s, 2).ok).toBe(true)
    expect(canClear(s, 1)).toBe(true)
  })
})

describe('watering cans', () => {
  // Rembrandt tulips need 600 growth.
  const tulip = (s: GameState) => (s.plots[12] = { id: 99, species: 'rembrandt-tulip', growth: 0 })

  it('you carry one can; a stronger one replaces it, and only stronger ones are sold', () => {
    const s = garden()
    expect(ownedCan(s)).toBeNull()
    expect(nextCan(s)?.id).toBe('tin')
    s.honey = 0
    expect(buyCan(s, 'tin').ok).toBe(false)
    s.honey = 1_000_000
    expect(buyCan(s, 'tin').ok).toBe(true)
    expect(s.honey).toBe(1_000_000 - WATERING_CANS[0].cost)
    expect(s.can).toEqual({ id: 'tin', left: 0 })
    expect(buyCan(s, 'tin').ok).toBe(false) // already in hand
    expect(nextCan(s)?.id).toBe('copper')
    s.can!.left = 5
    expect(buyCan(s, 'silver').ok).toBe(true) // skipping ahead is fine; it comes filled
    expect(s.can).toEqual({ id: 'silver', left: 0 })
    expect(buyCan(s, 'copper').ok).toBe(false) // weaker than the silver one
    expect(nextCan(s)?.id).toBe('gold')
    s.can = { id: 'cloud', left: 0 }
    expect(nextCan(s)).toBeNull()
    // Every upgrade is stronger and dearer than the one before.
    for (let i = 1; i < WATERING_CANS.length; i++) {
      expect(WATERING_CANS[i].power).toBeGreaterThan(WATERING_CANS[i - 1].power)
      expect(WATERING_CANS[i].cost).toBeGreaterThan(WATERING_CANS[i - 1].cost)
    }
  })

  it('old saves with several cans keep only the strongest, ready to use', () => {
    const s = garden() as GameState & { cans?: Record<string, number> }
    delete (s as { can?: unknown }).can
    s.cans = { tin: 3, gold: 7, copper: 0 }
    expect(keepStrongestCan(s)).toBe('Gold can')
    expect(s.can).toEqual({ id: 'gold', left: 0 })
    expect(s.cans).toBeUndefined()
    expect(keepStrongestCan(s)).toBeNull() // only once
    const t = garden() as GameState & { cans?: Record<string, number> }
    t.cans = {}
    expect(keepStrongestCan(t)).toBeNull()
    expect(t.can).toBeNull()
  })

  it('speed a flower up until it blooms, then need CAN_REFILL_SECONDS to refill', () => {
    const s = garden()
    tulip(s)
    expect(water(s, 12).ok).toBe(false) // no can yet
    s.can = { id: 'tin', left: 0 }
    expect(water(s, 12).ok).toBe(true)
    expect(s.plots[12]!.boost).toEqual({ power: 2 })
    expect(s.plots[12]!.watered).toBe(true)
    expect(s.can!.left).toBe(CAN_REFILL_SECONDS)
    expect(water(s, 12).ok).toBe(false) // refilling
    tick(s, CAN_REFILL_SECONDS, Infinity, noLuck)
    expect(s.can!.left).toBe(0)
    expect(s.plots[12]!.growth).toBeCloseTo(2 * CAN_REFILL_SECONDS)
    expect(water(s, 12).ok).toBe(false) // already watered this strongly
    tick(s, 200, Infinity, noLuck)
    expect(s.plots[12]!.growth).toBeCloseTo(2 * (CAN_REFILL_SECONDS + 200)) // still boosted
    expect(timeToBloom(s.plots[12]!)).toBeCloseTo((600 - 2 * (CAN_REFILL_SECONDS + 200)) / 2)
  })

  it('bring the bloom forward exactly across a long step, and the boost ends with the bloom', () => {
    const s = garden()
    s.can = { id: 'gold', left: 0 }
    tulip(s)
    expect(water(s, 12).ok).toBe(true)
    expect(timeToBloom(s.plots[12]!)).toBeCloseTo(6)
    expect(tick(s, 100, Infinity, noLuck).map((d) => d.species)).toEqual(['rembrandt-tulip'])
    expect(s.plots[12]!.boost).toBeUndefined()
    s.can.left = 0
    expect(water(s, 12).ok).toBe(false) // already grown
  })

  it('a quick flower gets the whole benefit: a watered daisy blooms in half the time', () => {
    const s = field({ 12: 'common-daisy' })
    s.can = { id: 'tin', left: 0 }
    water(s, 12)
    expect(plotTimeToBloom(s, 12)).toBeCloseTo(growthNeeded('common-daisy') / 2)
  })

  it('an upgraded can goes on top of a weaker watering, never the other way', () => {
    const s = garden()
    s.can = { id: 'copper', left: 0 }
    s.plots[12] = { id: 99, species: 'blue-rose', growth: 0 }
    expect(water(s, 12).ok).toBe(true)
    expect(s.plots[12]!.boost).toEqual({ power: 5 })
    s.honey = 1_000_000
    buyCan(s, 'silver') // a new can comes filled
    expect(water(s, 12).ok).toBe(true)
    expect(s.plots[12]!.boost).toEqual({ power: 20 })
    s.plots[12]!.boost = { power: 100 }
    s.can!.left = 0
    expect(water(s, 12).ok).toBe(false) // already watered more strongly
  })
})

describe('digging up', () => {
  it('pulls up any flower for good, for nothing', () => {
    const s = field({ 12: 'red-rose', 13: ['dog-rose', true], 11: ['red-tulip', true] })
    s.honey = 5
    expect(digUp(s, 12)).toMatchObject({ ok: true, message: 'Pulled up the rose sprout.' })
    expect(s.plots[12]).toBeNull()
    expect(digUp(s, 12).ok).toBe(false) // nothing there
    expect(digUp(s, 11)).toMatchObject({ ok: true, message: 'Pulled up the Red Tulip.' }) // grown too
    expect(s.honey).toBe(5) // nothing paid back
    // A flower growing back after giving a seed can be pulled up too.
    s.plots[13] = { ...s.plots[13]!, growth: 0, regrowing: true }
    expect(digUp(s, 13)).toMatchObject({ ok: true, message: 'Pulled up the Dog Rose.' })
  })
})

describe('moving flowers', () => {
  it('replants onto an empty cleared patch keeping growth, or swaps', () => {
    const s = garden()
    s.plots[11] = { id: 1, species: 'dog-rose', growth: 4 }
    expect(moveFlower(s, 11, 13).ok).toBe(true)
    expect(s.plots[13]).toEqual({ id: 1, species: 'dog-rose', growth: 4 })
    s.plots[12] = { id: 2, species: 'red-tulip', growth: 7 }
    expect(moveFlower(s, 13, 12).ok).toBe(true)
    expect(s.plots[12]!.id).toBe(1)
    expect(s.plots[13]!.id).toBe(2)
    expect(moveFlower(s, 12, 0).ok).toBe(false) // overgrown
    expect(moveFlower(s, 11, 13).ok).toBe(false) // nothing there
  })
})

describe('seeds', () => {
  it('the seed bag holds at most SEED_BAG_SIZE seeds', () => {
    const s = garden()
    s.codex.push('common-daisy')
    s.honey = 100
    while (s.seeds.length < SEED_BAG_SIZE) expect(buyCodexSeed(s, 'common-daisy').ok).toBe(true)
    expect(bagFull(s)).toBe(true)
    expect(buyCodexSeed(s, 'common-daisy').ok).toBe(false)
  })

  it('daisy seeds are free in the codex; other codex seeds cost CODEX_SEED_MULT times their worth', () => {
    const s = garden()
    s.honey = 1000
    expect(buyCodexSeed(s, 'common-daisy').ok).toBe(false) // not found yet
    s.codex.push('common-daisy', 'red-tulip')
    expect(codexSeedPrice('common-daisy')).toBe(DAISY_SEED_PRICE)
    expect(DAISY_SEED_PRICE).toBe(0) // an empty jar with nothing in bloom must never be stuck
    expect(seedPrice(s, 'common-daisy')).toBe(0)
    expect(codexSeedPrice('red-tulip')).toBe(Math.round(flowerValue('red-tulip') * CODEX_SEED_MULT))
    expect(buyCodexSeed(s, 'common-daisy').ok).toBe(true)
    expect(s.honey).toBe(1000 - DAISY_SEED_PRICE)
    const seed = s.seeds.at(-1)!
    expect(seed).toMatchObject({ species: 'common-daisy', label: 'Common Daisy seed' })
    expect(discardSeed(s, seed.id).ok).toBe(true) // thrown away, for nothing
    expect(s.honey).toBe(1000 - DAISY_SEED_PRICE)
    expect(s.seeds.some((x) => x.id === seed.id)).toBe(false)
  })
})

describe('bird feeder', () => {
  const seed = (id: number, species: SpeciesId) => ({ id, species, label: `${species} seed` })
  /** A garden with the feeder on the fence and these seeds in the bag. */
  function withSeeds(...species: SpeciesId[]): GameState {
    const s = garden()
    s.feeder = newFeeder()
    s.seeds = species.map((x, i) => seed(100 + i, x))
    return s
  }
  const fill = (s: GameState) => [...s.seeds].forEach((x) => fillFeeder(s, x.id))

  it('is bought once and hangs on the fence, taking no patch', () => {
    const s = garden()
    s.honey = FEEDER_PRICE - 1
    expect(buyFeeder(s).ok).toBe(false)
    s.honey = FEEDER_PRICE
    for (let i = 0; i < 25; i++) s.unlocked[i] = false // no free patch needed
    expect(buyFeeder(s).ok).toBe(true)
    expect(s.honey).toBe(0)
    expect(s.feeder).not.toHaveProperty('at')
    s.honey = 1000
    expect(buyFeeder(s).ok).toBe(false) // only one
    expect(fillFeeder(garden(), 1).ok).toBe(false) // no feeder yet
    // A feeder from a save where it stood on a patch is hung on the fence.
    const old = withSeeds()
    ;(old.feeder as unknown as { at: number }).at = 13
    giveFeederSkills(old)
    expect(old.feeder).not.toHaveProperty('at')
  })

  it('three seeds of one family may bring the next family, in the order of the families', () => {
    expect(familyToBring(['common-daisy', 'oxeye-daisy', 'gerbera'])).toBe('tulip')
    expect(familyToBring(['red-tulip', 'parrot-tulip', 'red-tulip'])).toBe('rose')
    expect(familyToBring(['dog-rose', 'dog-rose', 'dog-rose'])).toBe('lily')
    expect(familyToBring(['tiger-lily', 'tiger-lily', 'tiger-lily'])).toBe('orchid')
    expect(familyToBring(['moth-orchid', 'moth-orchid', 'moth-orchid'])).toBeNull() // the last family
    expect(familyToBring(['red-tulip', 'common-daisy', 'common-daisy'])).toBeNull() // mixed
    expect(familyToBring(['common-daisy', 'common-daisy'])).toBeNull() // not full
    expect(starters('tulip')).toEqual(['red-tulip', 'yellow-tulip'])
    expect(starters('rose')).toEqual(['dog-rose'])
    for (const f of FAMILIES) for (const x of starters(f.id)) expect(species(x).tier).toBe(1)
  })

  it('holds FEEDER_SIZE seeds from the bag, which can be taken back', () => {
    const s = withSeeds('common-daisy', 'oxeye-daisy', 'common-daisy', 'common-daisy')
    expect(fillFeeder(s, 100).ok).toBe(true)
    expect(s.seeds).toHaveLength(3)
    expect(takeFromFeeder(s, 100).ok).toBe(true)
    expect(s.seeds).toHaveLength(4)
    for (const id of [100, 101, 102]) expect(fillFeeder(s, id).ok).toBe(true)
    expect(feederFull(s)).toBe(true)
    expect(fillFeeder(s, 103).ok).toBe(false)
    expect(fillFeeder(s, 999).ok).toBe(false) // not in the bag
  })

  it('a full feeder brings a bird that eats the seeds and leaves its own in the bag', () => {
    const s = withSeeds('common-daisy', 'oxeye-daisy', 'golden-marguerite')
    fill(s)
    tick(s, BIRD_ARRIVAL_SECONDS - 1, Infinity, luck)
    expect(s.seeds).toEqual([])
    tick(s, 1, Infinity, luck)
    expect(s.feeder?.seeds).toEqual([])
    expect(s.plots.filter(Boolean)).toEqual([]) // nothing lands on the field
    expect(s.seeds).toEqual([expect.objectContaining({ species: expect.stringMatching(/-tulip$/), label: 'Seed from a bird' })]) // a tulip this time
    expect(s.feeder?.lastVisit).toEqual({ n: 1, species: expect.stringMatching(/-tulip$/), next: true })
    expect(birdMessage(s)).toBe('A bird came to the feeder and left a seed from far away in your bag.')
  })

  it('a garden left with nothing, and no way to buy a daisy seed, finds one', () => {
    const s = newGame()
    expect(findLostDaisy(s)).toBeNull() // it has its seed
    s.seeds = []
    expect(findLostDaisy(s)).toContain('found a Common Daisy seed')
    expect(s.seeds).toEqual([expect.objectContaining({ species: 'common-daisy' })])
    // Once the daisy is found its seeds are free in the codex, with or without honey: no gift.
    s.seeds = []
    s.codex.push('common-daisy')
    s.honey = 0
    expect(findLostDaisy(s)).toBeNull()
    s.hives.push(newHive(12, 'right'))
    expect(findLostDaisy(s)).toBeNull()
  })

  it('while the bag is full the bird waits, and comes once there is room', () => {
    const s = withSeeds('red-tulip', 'yellow-tulip', 'red-tulip')
    fill(s)
    fillBag(s)
    tick(s, BIRD_ARRIVAL_SECONDS * 3, Infinity, luck)
    expect(feederFull(s)).toBe(true) // still waiting
    expect(s.feeder?.lastVisit).toBeUndefined()
    discardSeed(s, s.seeds[0].id)
    tick(s, 1, Infinity, luck)
    expect(s.seeds.at(-1)).toMatchObject({ species: 'dog-rose', label: 'Seed from a bird' })
  })

  it('mixed seeds, or seeds of the last family, bring only a starting seed of what it ate', () => {
    const s = withSeeds('gerbera', 'shasta-daisy', 'red-tulip')
    fill(s)
    tick(s, BIRD_ARRIVAL_SECONDS, Infinity, () => 0.99) // the last seed eaten: a tulip
    expect(s.seeds).toEqual([expect.objectContaining({ species: 'yellow-tulip' })])
    expect(s.feeder?.lastVisit?.next).toBeUndefined()
    const o = withSeeds('ghost-orchid', 'ghost-orchid', 'ghost-orchid')
    fill(o)
    tick(o, BIRD_ARRIVAL_SECONDS, Infinity, luck)
    expect(o.seeds).toEqual([expect.objectContaining({ species: 'moth-orchid' })])
  })

  it('tidies the birds of older saves', () => {
    const old = withSeeds()
    ;(old as unknown as { birdsSeen: string[] }).birdsSeen = ['jay']
    old.feeder!.lastVisit = { n: 2, bird: 'jay', species: 'red-tulip' } as { n: number; species: SpeciesId }
    giveFeederSkills(old)
    expect(old).not.toHaveProperty('birdsSeen')
    expect(old.feeder?.lastVisit).toEqual({ n: 2, species: 'red-tulip' })
  })

  it('the rarer the seeds fed, the likelier the bird brings the next flower; otherwise a starting seed of what it ate', () => {
    expect(nextFlowerChance(['common-daisy', 'common-daisy', 'common-daisy'], {})).toBeCloseTo(0.15)
    expect(nextFlowerChance(['oxeye-daisy', 'golden-marguerite', 'gerbera'], {})).toBeCloseTo(0.55)
    expect(nextFlowerChance(['gerbera', 'gerbera', 'gerbera'], {})).toBeCloseTo(0.75)
    // One seed of a family's Epic flower (or Legendary) makes it certain.
    expect(nextFlowerChance(['shasta-daisy', 'common-daisy', 'common-daisy'], {})).toBe(1)
    expect(nextFlowerChance(['viceroy-tulip', 'red-tulip', 'red-tulip'], {})).toBe(1)
    expect(nextFlowerChance(['black-baccara', 'dog-rose', 'dog-rose'], {})).toBe(1)
    expect(nextFlowerChance(['blue-rose', 'dog-rose', 'dog-rose'], {})).toBe(1)
    expect(nextFlowerChance(['shasta-daisy', 'shasta-daisy', 'red-tulip'], {})).toBe(0) // mixed
    // Three Common Daisies: 15%. A roll of 0.2 misses, so the bird leaves a Common Daisy.
    const s = withSeeds('common-daisy', 'common-daisy', 'common-daisy')
    fill(s)
    tick(s, BIRD_ARRIVAL_SECONDS, Infinity, () => 0.2)
    expect(s.seeds).toEqual([expect.objectContaining({ species: 'common-daisy', label: 'Seed from a bird' })])
    expect(s.feeder?.lastVisit).toEqual({ n: 1, species: 'common-daisy' })
    expect(birdMessage(s)).toBe('A bird came to the feeder and left a Common Daisy seed in your bag.')
    // Three rarer daisies: 55%. The same roll now brings a tulip.
    const t = withSeeds('oxeye-daisy', 'golden-marguerite', 'gerbera')
    fill(t)
    tick(t, BIRD_ARRIVAL_SECONDS, Infinity, () => 0.2)
    expect(t.seeds).toEqual([expect.objectContaining({ species: expect.stringMatching(/-tulip$/) })])
    expect(t.feeder?.lastVisit?.next).toBe(true)
  })


  it('feeder skills, bought with coins, raise the next-flower chance and bring birds sooner', () => {
    const s = withSeeds()
    const daisies: SpeciesId[] = ['common-daisy', 'common-daisy', 'common-daisy']
    expect(birdArrivalSeconds({})).toBe(BIRD_ARRIVAL_SECONDS)
    s.honey = 0
    expect(learnFeederSkill(s, 'far-travellers').ok).toBe(false) // no coins
    s.honey = 1_000_000
    expect(learnFeederSkill(s, 'far-travellers').ok).toBe(true)
    expect(s.honey).toBe(1_000_000 - 300)
    expect(nextFlowerChance(daisies, s.feeder!.skills)).toBeCloseTo(0.15 * 1.25)
    s.feeder!.wait = BIRD_ARRIVAL_SECONDS
    expect(learnFeederSkill(s, 'sweet-mix').ok).toBe(true)
    expect(s.feeder!.wait).toBeCloseTo(BIRD_ARRIVAL_SECONDS * 0.8) // the wait under way gets shorter too
    for (let i = 0; i < 2; i++) learnFeederSkill(s, 'sweet-mix')
    expect(learnFeederSkill(s, 'sweet-mix').ok).toBe(false) // maxed
    expect(birdArrivalSeconds(s.feeder!.skills)).toBeCloseTo(BIRD_ARRIVAL_SECONDS * 0.4)
    expect(learnFeederSkill(garden(), 'sweet-mix').ok).toBe(false) // no feeder
    // Old saves get an empty skill list.
    const old = withSeeds()
    delete (old.feeder as { skills?: unknown }).skills
    giveFeederSkills(old)
    expect(old.feeder!.skills).toEqual({})
  })
})

describe('honey shapes', () => {
  const at = (r: number, c: number) => r * 5 + c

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
    expect(honeyMultipliers(field({ 10: ['dog-rose', true], 11: ['red-tulip', true] }))[10]).toBe(1)
    expect(honeyMultipliers(field({ 10: ['dog-rose', true], 11: 'dog-rose' }))[10]).toBe(1)
    expect(honeyMultipliers(field({ 10: ['dog-rose', true], 15: ['dog-rose', true] }))[10]).toBe(1)
  })
})

describe('skill tree', () => {
  const points = (s: GameState, n: number) => s.codex.push(...SPECIES.slice(0, n).map((x) => x.id))

  it('earns one point per codex entry and spends them on ranks', () => {
    const s = garden()
    expect(learnSkill(s, 'busy-bees').ok).toBe(false)
    points(s, 6)
    expect(learnSkill(s, 'busy-bees').ok).toBe(true)
    expect(learnSkill(s, 'busy-bees').ok).toBe(true)
    expect(learnSkill(s, 'busy-bees').ok).toBe(true)
    expect(learnSkill(s, 'busy-bees').ok).toBe(false) // maxed
    expect(skillPoints(s)).toBe(0)
  })

  it('refunds ranks of a skill that no longer exists (Long soak)', () => {
    const s = garden()
    points(s, 6)
    s.skills = { 'long-soak': 3 } as GameState['skills']
    expect(skillPoints(s)).toBe(6)
  })

  it('needs the parent skill first', () => {
    const s = garden()
    points(s, 10)
    expect(learnSkill(s, 'quick-refill').ok).toBe(false)
    expect(learnSkill(s, 'deep-soak').ok).toBe(true)
    expect(learnSkill(s, 'quick-refill').ok).toBe(true)
    expect(skillPoints(s)).toBe(8)
  })

  it('skills boost watering, refills, honey and shape honey', () => {
    const s = field({ 12: ['dog-rose', true], 13: ['dog-rose', true], 20: ['red-tulip', true] })
    points(s, 16)
    const tin = WATERING_CANS[0]
    const nectar0 = plotNectar(s)[12] // a rose couple: in its shape
    const lone0 = plotNectar(s)[20] // a lone tulip: not
    for (const id of ['deep-soak', 'deep-soak', 'quick-refill', 'busy-bees', 'sweet-shapes'] as const) {
      expect(learnSkill(s, id).ok).toBe(true)
    }
    expect(canPower(s, tin)).toBeCloseTo(tin.power * 1.5)
    expect(canRefill(s)).toBeCloseTo(CAN_REFILL_SECONDS * 0.85)
    expect(plotNectar(s)[20]).toBeCloseTo(lone0 * 1.2) // busy bees
    expect(plotNectar(s)[12]).toBeCloseTo(nectar0 * 1.2 * 1.2) // and sweet shapes
  })
})

describe('codex seeds', () => {
  it('buys a seed of a discovered species for CODEX_SEED_MULT times its worth', () => {
    const s = garden()
    s.seeds = []
    s.honey = 1e6
    expect(buyCodexSeed(s, 'red-rose').ok).toBe(false) // not discovered
    s.codex.push('red-rose')
    const price = codexSeedPrice('red-rose')
    expect(price).toBe(Math.round(flowerValue('red-rose') * CODEX_SEED_MULT))
    expect(buyCodexSeed(s, 'red-rose').ok).toBe(true)
    expect(s.honey).toBe(1e6 - price)
    expect(s.seeds.at(-1)).toMatchObject({ species: 'red-rose', label: 'Red Rose seed' })
    while (!bagFull(s)) s.seeds.push({ id: s.nextId++, species: 'common-daisy', label: 'x' })
    expect(buyCodexSeed(s, 'red-rose').ok).toBe(false) // bag full
    s.seeds = []
    s.honey = price - 1
    expect(buyCodexSeed(s, 'red-rose').ok).toBe(false) // too poor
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
    expect(jar.skills).toEqual({ 'sweet-shapes': 2, 'busy-bees': 1 })
  })
})

describe('pacing', () => {
  it('birds take minutes', () => {
    expect(BIRD_ARRIVAL_SECONDS).toBeGreaterThanOrEqual(60)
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
    expect(howFound('dog-rose')).toEqual(['Sometimes left by the bird when the feeder holds 3 tulip seeds: the rarer the seeds, the likelier.'])
    expect(howFound('rembrandt-tulip')).toEqual([
      'Every Red Tulip, Yellow Tulip or Parrot Tulip that blooms beside a grown Rembrandt Tulip or Semper Augustus.',
      'Every Red Tulip, Yellow Tulip or Parrot Tulip that blooms beside a grown rose.',
    ])
  })
})
