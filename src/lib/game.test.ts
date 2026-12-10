import { describe, expect, it } from 'vitest'
import {
  FAMILIES, HYBRIDS, SPECIES, WILD_SPECIES, bloomAs, breed, familyOf, findHybrid, species, speciesIn,
  type SpeciesId, type Surroundings,
} from './species'
import {
  bagFull, buySeed, harvestPod, beePath, beeRoute, moveHive, turnHive, placeHiveForOldSave, inBloom, learnSkill, skillPoints, canPower, canRefill, timeToBloom,
  saleValue, seedValue, sellSeed, buyCan, canClear, orthogonalNeighbors, moveFlower, isMature, newGame, water, plant,
  sellFlower, tick, unlockPlot, plotPollenRates, pollenMultipliers, totalPollenRate, sellStoredFlower, storageFull,
  storeFlower, unstoreFlower, underThorns, plotTimeToBloom, buyHive, hiveFull, pollenCapacity,
  unlockedCount, type GameState,
} from './game'
import {
  BEE_LEG_SECONDS, BREED_POLLEN_COST, CAN_REFILL_SECONDS, POD_RIPEN_SECONDS, DAISY_SPREAD_SECONDS, HIVES, SEED_BAG_SIZE,
  SEED_SELL_VALUE, SHOP_SEEDS, STORAGE_SIZE, THORN_SLOWDOWN, WATERING_CANS, breedCost, flowerValue, formatDuration, growthNeeded,
  plotCost, pollenPerSecond,
} from './economy'
import { FAMILY_SHAPE, SHAPE_BONUS } from './shapes'
import { RARITIES, rarityOf } from './rarity'

/** Never lucky: no sport, hybrid or daisy spread ever happens. */
const noLuck = () => 0.999
/** Always lucky. */
const luck = () => 0

/**
 * A game with every patch cleared and the given flowers planted: cell -> species, or [species, grown?].
 * The hive is put in the top-left corner facing the fence, so its bee has no path and stays out of the way.
 */
function field(cells: Record<number, SpeciesId | [SpeciesId, boolean]>): GameState {
  const s = newGame()
  s.unlocked.fill(true)
  s.hiveAt = 0
  s.hiveFacing = 'up'
  for (const [i, v] of Object.entries(cells)) {
    const [id, grown] = Array.isArray(v) ? v : [v, false]
    s.plots[+i] = { id: s.nextId++, species: id, growth: grown ? growthNeeded(id) : 0 }
  }
  return s
}

/** A field whose hive stands on patch 10 facing right, so the bee's path is patch 11, then 12. */
function pathField(cells: Record<number, SpeciesId | [SpeciesId, boolean]>): GameState {
  const s = field(cells)
  s.hiveAt = 10
  s.hiveFacing = 'right'
  s.bee = { stop: 0, left: BEE_LEG_SECONDS, carry: null }
  return s
}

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

describe('hybrids', () => {
  const ctx = { hybridMult: 1 }

  it('a lucky cross gives the hybrid, in either order', () => {
    expect(breed('red-rose', 'white-rose', ctx, luck)).toBe('tudor-rose')
    expect(breed('white-rose', 'red-rose', ctx, luck)).toBe('tudor-rose')
    expect(findHybrid('red-rose', 'red-rose')?.result).toBe('black-baccara')
  })

  it('otherwise the seed is one of the parents', () => {
    expect(breed('red-rose', 'white-rose', ctx, () => 0.3)).toBe('red-rose') // misses 25%, then picks the first
    expect(breed('red-rose', 'white-rose', ctx, () => 0.7)).toBe('white-rose')
    expect(breed('common-daisy', 'dog-rose', ctx, luck)).toBe('common-daisy') // no hybrid across families
  })

  it('Semper Augustus is a rare cross of a broken tulip and a red one', () => {
    expect(breed('rembrandt-tulip', 'red-tulip', ctx, () => 0.04)).toBe('semper-augustus')
    expect(breed('rembrandt-tulip', 'red-tulip', ctx, () => 0.06)).toBe('rembrandt-tulip')
  })

  it('the skill multiplier raises the chance', () => {
    // Tudor is 25%: a roll of 0.28 misses at x1 and hits at x1.2.
    expect(breed('red-rose', 'white-rose', ctx, () => 0.28)).not.toBe('tudor-rose')
    expect(breed('red-rose', 'white-rose', { hybridMult: 1.2 }, () => 0.28)).toBe('tudor-rose')
  })
})

describe('sports', () => {
  const daisy = { species: 'common-daisy' as const, grown: false }

  it('daisies: watered gives Gerbera, a crowd gives Oxeye, being alone gives Golden Marguerite', () => {
    expect(bloomAs('common-daisy', around([], true), 1, luck)).toBe('gerbera') // watered is checked first
    expect(bloomAs('common-daisy', around([daisy, daisy, daisy]), 1, luck)).toBe('oxeye-daisy')
    expect(bloomAs('common-daisy', around([daisy, daisy]), 1, luck)).toBe('common-daisy') // two is no crowd
    expect(bloomAs('common-daisy', around([]), 1, luck)).toBe('golden-marguerite')
    expect(bloomAs('common-daisy', around([]), 1, noLuck)).toBe('common-daisy')
  })

  it('wild roses: beside a grown rose they turn red, beside a grown daisy white', () => {
    expect(bloomAs('dog-rose', around([{ species: 'dog-rose', grown: true }]), 1, luck)).toBe('red-rose')
    expect(bloomAs('dog-rose', around([{ species: 'dog-rose', grown: false }]), 1, luck)).toBe('dog-rose')
    expect(bloomAs('dog-rose', around([{ species: 'oxeye-daisy', grown: true }]), 1, luck)).toBe('white-rose')
  })

  it('tulips break by bad luck now and then, and easily beside a broken tulip', () => {
    const broken = around([{ species: 'rembrandt-tulip', grown: true }])
    expect(bloomAs('red-tulip', broken, 1, () => 0.3)).toBe('rembrandt-tulip')
    expect(bloomAs('red-tulip', around([]), 1, () => 0.3)).toBe('red-tulip')
    expect(bloomAs('yellow-tulip', around([]), 1, () => 0.03)).toBe('rembrandt-tulip')
  })

  it('happen in the field when a flower blooms, judged by what stands around it then', () => {
    // A lone daisy in the corner turns golden; the middle daisy of a plus sign becomes an oxeye.
    const s = field({ 0: 'common-daisy', 7: 'common-daisy', 11: 'common-daisy', 12: 'common-daisy', 13: 'common-daisy' })
    tick(s, 8, Infinity, luck)
    expect(s.plots[0]!.species).toBe('golden-marguerite')
    expect(s.plots[12]!.species).toBe('oxeye-daisy')
    expect(s.plots[7]!.species).toBe('common-daisy') // only one daisy beside it
    expect(s.codex).toEqual(expect.arrayContaining(['golden-marguerite', 'oxeye-daisy', 'common-daisy']))
    // A watered daisy becomes a Gerbera, fully grown, and forgets it was watered.
    const t = field({ 12: 'common-daisy' })
    t.cans = { tin: 0 }
    water(t, 12, 'tin')
    tick(t, 100, Infinity, luck)
    expect(t.plots[12]!.species).toBe('gerbera')
    expect(t.plots[12]!.watered).toBeUndefined()
    expect(isMature(t.plots[12])).toBe(true)
  })

  it('the Wild genes skill makes sports more likely', () => {
    // Oxeye is 35%: a roll of 0.4 misses at x1 and hits at x1.2.
    const crowd = around([daisy, daisy, daisy])
    expect(bloomAs('common-daisy', crowd, 1, () => 0.4)).toBe('common-daisy')
    expect(bloomAs('common-daisy', crowd, 1.2, () => 0.4)).toBe('oxeye-daisy')
  })
})

describe('game', () => {
  it('grows, discovers, produces pollen, breeds and sells', () => {
    const s = newGame()
    expect(s.seeds.map((x) => x.species)).toEqual(['common-daisy']) // every garden starts with one daisy
    s.coins = 1000
    expect(buySeed(s, 'red-tulip').ok).toBe(true)
    expect(buySeed(s, 'dog-rose').ok).toBe(true)
    expect(plant(s, s.seeds[0].id, 11).ok).toBe(false) // the hive stands there
    expect(unlockPlot(s, 10).ok).toBe(true)
    expect(plant(s, s.seeds[0].id, 10).ok).toBe(true)
    expect(plant(s, s.seeds[0].id, 12).ok).toBe(true)
    expect(plant(s, s.seeds[0].id, 13).ok).toBe(true)
    expect(sellFlower(s, 10).ok).toBe(false) // not grown yet

    const coinsBefore = s.coins
    const found = tick(s, 1000, Infinity, noLuck)
    expect(found.map((d) => d.species)).toEqual(['common-daisy', 'red-tulip', 'dog-rose']) // in bloom order
    expect(found.every((d) => d.bonus > 0)).toBe(true)
    expect(s.coins).toBeGreaterThan(coinsBefore)
    expect(s.pollen).toBeGreaterThan(BREED_POLLEN_COST)

    tick(s, 10, Infinity, noLuck)
    expect(s.codex).toHaveLength(3) // no repeat discoveries

    expect(s.plots.some((f) => f?.pod)).toBe(false) // daisy, tulip, rose: nothing the bee can cross

    expect(sellFlower(s, 13).ok).toBe(true)
    expect(s.plots[13]).toBeNull()
  })

  it('the bee flies the two patches the hive faces, back the same way, and home', () => {
    const s = newGame()
    expect(s.hiveAt).toBe(11) // on the left of the three starting patches
    expect(s.unlocked[s.hiveAt]).toBe(true)
    expect(beePath(s)).toEqual([12, 13])
    expect(beeRoute(s)).toEqual([12, 13, 12, 11])
    turnHive(s)
    expect(s.hiveFacing).toBe('down')
    expect(beePath(s)).toEqual([16, 21])
    turnHive(s)
    expect(beePath(s)).toEqual([10]) // cut short by the fence
    s.hiveAt = 10
    expect(beePath(s)).toEqual([]) // facing the fence
    expect(beeRoute(s)).toEqual([10])
    s.hiveAt = 13
    s.hiveFacing = 'right'
    expect(beePath(s)).toEqual([14]) // cut short by the fence, never wrapping to the next row
  })

  it('carries the last flower\'s pollen: patch 2 is pollinated and goes to seed, patch 1 stays in bloom', () => {
    const s = pathField({ 11: ['red-rose', true], 12: ['white-rose', true] })
    s.hive = 1
    s.pollen = 100
    const rate = totalPollenRate(s)
    leg(s, luck)
    expect(s.bee.carry).toBe('red-rose')
    leg(s, luck)
    expect(s.plots[12]!.pod).toEqual({ species: 'tudor-rose', label: 'White Rose × Red Rose', left: POD_RIPEN_SECONDS })
    expect(s.bee.carry).toBeNull() // a flower gone to seed gives no pollen
    expect(s.pollen).toBeCloseTo(100 + rate * 2 * BEE_LEG_SECONDS - breedCost('white-rose', 'red-rose'))
    leg(s, luck)
    expect(s.bee.carry).toBe('red-rose') // picks the red up again on the way back
    leg(s, luck)
    expect(s.bee.carry).toBeNull() // dropped at the hive
    expect(s.plots[11]!.pod).toBeUndefined()
    // Next rounds: the seed head is passed over, and the red rose never pollinates itself.
    tick(s, 8 * BEE_LEG_SECONDS, Infinity, luck)
    expect(s.plots[11]!.pod).toBeUndefined()
  })

  it('a flower of another family takes over the pollen without being pollinated', () => {
    const s = pathField({ 11: ['red-rose', true], 12: ['red-tulip', true] })
    s.pollen = 40
    leg(s)
    leg(s)
    expect(s.plots[12]!.pod).toBeUndefined()
    expect(s.bee.carry).toBe('red-tulip')
    leg(s)
    expect(s.plots[11]!.pod).toBeUndefined() // tulip pollen does nothing for a rose
    expect(s.bee.carry).toBe('red-rose')
  })

  it('empty patches and sprouts change nothing, and the bee needs the hive to pay for the cross', () => {
    const s = pathField({ 11: ['dog-rose', true], 12: 'dog-rose' })
    s.pollen = 40
    tick(s, 4 * BEE_LEG_SECONDS, 0, noLuck) // the sprout grows meanwhile but isn't grown in time
    expect(s.plots.some((f) => f?.pod)).toBe(false)
    const t = pathField({ 11: ['dog-rose', true], 12: ['dog-rose', true] })
    t.pollen = 0
    leg(t)
    t.pollen = 0
    leg(t)
    expect(t.plots[12]!.pod).toBeUndefined() // can't pay: it takes this flower's pollen instead
    expect(t.bee.carry).toBe('dog-rose')
  })

  it('a seed head makes no pollen, ripens, and is harvested into one seed, emptying the patch', () => {
    const s = pathField({ 11: ['dog-rose', true], 12: ['dog-rose', true] })
    s.pollen = 40
    leg(s)
    leg(s)
    const head = s.plots[12]!
    expect(inBloom(head)).toBe(false)
    expect(plotPollenRates(s)[12]).toBe(0)
    expect(sellFlower(s, 12).ok).toBe(false)
    expect(storeFlower(s, 12).ok).toBe(false)
    expect(harvestPod(s, 12).ok).toBe(false) // not ripe
    tick(s, POD_RIPEN_SECONDS, Infinity, noLuck)
    const bred = s.totalBred
    while (!bagFull(s)) buySeed(s, 'common-daisy')
    expect(harvestPod(s, 12).ok).toBe(false) // bag full: it waits
    s.seeds.pop()
    expect(harvestPod(s, 12).ok).toBe(true)
    expect(s.seeds.at(-1)).toMatchObject({ species: 'dog-rose', label: 'Dog Rose × Dog Rose' })
    expect(s.totalBred).toBe(bred + 1)
    expect(s.plots[12]).toBeNull()
  })

  it('the bee works through offline time, and pods made partway through ripen for the rest of it', () => {
    const s = pathField({ 11: ['dog-rose', true], 12: ['dog-rose', true] })
    s.pollen = 40
    tick(s, 3600, Infinity, noLuck)
    expect(s.plots[12]!.pod?.left).toBe(0)
    expect(s.plots[11]!.pod).toBeUndefined()
  })

  it('the hive takes a patch: nothing is planted there, and it can be moved and turned', () => {
    const s = newGame()
    s.unlocked.fill(true)
    expect(plant(s, s.seeds[0].id, s.hiveAt).ok).toBe(false)
    s.plots[12] = { id: 50, species: 'dog-rose', growth: 0 }
    expect(moveFlower(s, 12, s.hiveAt).ok).toBe(false)
    expect(moveHive(s, 12).ok).toBe(false) // occupied
    s.unlocked[3] = false
    expect(moveHive(s, 3).ok).toBe(false) // overgrown
    s.bee.carry = 'dog-rose'
    expect(moveHive(s, 7).ok).toBe(true)
    expect(s.hiveAt).toBe(7)
    expect(s.bee).toEqual({ stop: 0, left: BEE_LEG_SECONDS, carry: null }) // starts afresh
    expect(plant(s, s.seeds[0].id, 11).ok).toBe(true) // the old spot is free soil again
  })

  it('old saves get their hive on a free patch', () => {
    const s = newGame()
    s.plots[11] = { id: 51, species: 'dog-rose', growth: 0 }
    const placed = placeHiveForOldSave(s)
    expect(placed.hiveAt).toBe(12) // first empty cleared patch
    expect(placeHiveForOldSave(newGame()).hiveAt).toBe(11)
  })

  it('a huge time step only produces pollen after maturity, and offline pollen is capped', () => {
    const s = field({ 12: 'red-tulip' })
    tick(s, 15, Infinity, noLuck) // matures at exactly 15 growth
    expect(s.pollen).toBe(0)
    const t = field({ 12: 'red-tulip' })
    tick(t, 1015, 100, noLuck)
    expect(t.pollen).toBeCloseTo(pollenPerSecond('red-tulip') * 100)
  })

  it('stores grown flowers off the field, where they make no pollen, and plants or sells them later', () => {
    const s = field({ 11: 'dog-rose' })
    s.unlocked.fill(false)
    for (const i of [11, 12, 13]) s.unlocked[i] = true
    const id = s.plots[11]!.id
    expect(storeFlower(s, 11).ok).toBe(false) // still growing
    expect(storeFlower(s, 12).ok).toBe(false) // empty patch
    tick(s, 1e6, Infinity, noLuck)
    expect(storeFlower(s, 11).ok).toBe(true)
    expect(s.plots[11]).toBeNull()
    const pollen = s.pollen
    tick(s, 1e6, Infinity, noLuck)
    expect(s.pollen).toBe(pollen)
    expect(totalPollenRate(s)).toBe(0)
    expect(unstoreFlower(s, id, 0).ok).toBe(false) // overgrown
    s.plots[13] = { id: 99, species: 'red-tulip', growth: 0 }
    expect(unstoreFlower(s, id, 13).ok).toBe(false) // occupied
    expect(unstoreFlower(s, id, 12).ok).toBe(true)
    expect(isMature(s.plots[12])).toBe(true)
    expect(storeFlower(s, 12).ok).toBe(true)
    const coins = s.coins
    expect(sellStoredFlower(s, id).ok).toBe(true)
    expect(s.coins).toBe(coins + saleValue(s, 'dog-rose'))
    expect(sellStoredFlower(s, id).ok).toBe(false)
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
  it('grown daisies seed Common Daisies into empty cleared patches beside them', () => {
    const s = field({ 12: ['oxeye-daisy', true] })
    tick(s, 1, Infinity, luck)
    expect(s.plots[7]).toMatchObject({ species: 'common-daisy', growth: 0 }) // first free neighbour
    // Never onto overgrown patches, and roses don't spread.
    const t = field({ 12: ['oxeye-daisy', true], 13: ['dog-rose', true] })
    t.unlocked.fill(false)
    t.unlocked[12] = t.unlocked[13] = true
    tick(t, 1, Infinity, luck)
    expect(t.plots.filter(Boolean)).toHaveLength(2)
    // About once per DAISY_SPREAD_SECONDS: a roll just above the chance for one second does nothing.
    // Never onto the hive's patch: with the hive above it, the daisy seeds the patch below instead.
    const h = field({ 12: ['oxeye-daisy', true] })
    h.hiveAt = 7
    tick(h, 1, Infinity, luck)
    expect(h.plots[7]).toBeNull()
    expect(h.plots[17]).toMatchObject({ species: 'common-daisy' })
    const u = field({ 12: ['common-daisy', true] })
    tick(u, 1, Infinity, () => 1 - Math.exp(-1 / DAISY_SPREAD_SECONDS) + 1e-9)
    expect(u.plots.filter(Boolean)).toHaveLength(1)
  })

  it('thorns: other flowers beside a grown rose grow slower; roses and far flowers do not', () => {
    const s = field({ 12: 'red-tulip', 13: ['dog-rose', true], 14: 'dog-rose', 10: 'red-tulip' })
    expect(underThorns(s, 12)).toBe(true)
    expect(underThorns(s, 14)).toBe(false) // a rose
    expect(underThorns(s, 10)).toBe(false) // not beside it
    tick(s, 8, Infinity, noLuck)
    expect(s.plots[12]!.growth).toBeCloseTo(8 * (1 - THORN_SLOWDOWN))
    expect(s.plots[10]!.growth).toBeCloseTo(8)
    expect(plotTimeToBloom(s, 12)).toBeCloseTo((15 - 6) / (1 - THORN_SLOWDOWN))
    // A rose that is still growing has no thorns yet.
    const t = field({ 12: 'red-tulip', 13: 'dog-rose' })
    expect(underThorns(t, 12)).toBe(false)
  })
})

describe('hives', () => {
  it('cap the pollen the garden holds; pollen made while full is lost', () => {
    const s = field({ 10: ['dog-rose', true], 11: ['dog-rose', true] })
    expect(pollenCapacity(s)).toBe(HIVES[0].capacity)
    tick(s, 1e5, Infinity, noLuck)
    expect(s.pollen).toBe(HIVES[0].capacity)
    expect(hiveFull(s)).toBe(true)
    s.pollen -= 30
    tick(s, 1e5, Infinity, noLuck)
    expect(s.pollen).toBe(HIVES[0].capacity)
  })

  it('a save holding more than the cap keeps it, but gains nothing until it drops below', () => {
    const s = field({ 10: ['dog-rose', true] })
    s.pollen = 500
    tick(s, 100, Infinity, noLuck)
    expect(s.pollen).toBe(500)
  })

  it('are bought in order for coins and raise the cap', () => {
    const s = newGame()
    expect(buyHive(s).ok).toBe(false) // no coins
    s.coins = 100_000
    for (let i = 1; i < HIVES.length; i++) {
      expect(buyHive(s).ok).toBe(true)
      expect(pollenCapacity(s)).toBe(HIVES[i].capacity)
    }
    expect(buyHive(s).ok).toBe(false) // biggest already
    expect(s.coins).toBe(100_000 - HIVES.reduce((sum, h) => sum + h.cost, 0))
  })

  it('the starting skep holds crosses of parents up to tier 2; tier 3 parents need a bigger hive', () => {
    expect(HIVES[0].capacity).toBeGreaterThanOrEqual(breedCost('red-rose', 'white-rose'))
    expect(HIVES[1].capacity).toBeGreaterThanOrEqual(breedCost('black-baccara', 'tudor-rose'))
    const s = pathField({ 11: ['rembrandt-tulip', true], 12: ['red-tulip', true] })
    s.pollen = HIVES[0].capacity
    tick(s, 4 * BEE_LEG_SECONDS, Infinity, noLuck)
    expect(s.plots[12]!.pod).toBeUndefined() // 90 pollen never fits in the skep
    s.coins = HIVES[1].cost
    buyHive(s)
    s.pollen = 300
    tick(s, 4 * BEE_LEG_SECONDS, Infinity, noLuck)
    expect(s.plots[12]!.pod).toBeDefined()
  })
})

describe('numbers', () => {
  it('higher tiers take longer, pay more and make more pollen, within each family', () => {
    for (const f of FAMILIES) {
      const list = speciesIn(f.id).sort((a, b) => a.tier - b.tier)
      for (let i = 1; i < list.length; i++) {
        if (list[i].tier === list[i - 1].tier) continue
        expect(growthNeeded(list[i].id)).toBeGreaterThan(growthNeeded(list[i - 1].id))
        expect(flowerValue(list[i].id)).toBeGreaterThan(flowerValue(list[i - 1].id))
        expect(pollenPerSecond(list[i].id)).toBeGreaterThan(pollenPerSecond(list[i - 1].id))
      }
    }
  })

  it('daisies are quick and cheap, roses slow and dear', () => {
    expect(growthNeeded('common-daisy')).toBeLessThan(growthNeeded('red-tulip'))
    expect(growthNeeded('red-tulip')).toBeLessThan(growthNeeded('dog-rose'))
    expect(flowerValue('common-daisy')).toBeLessThan(flowerValue('red-tulip'))
    expect(flowerValue('red-tulip')).toBeLessThan(flowerValue('dog-rose'))
  })

  it('breeding costs x3 per tier of the higher parent and refuses when short', () => {
    expect(breedCost('common-daisy', 'red-tulip')).toBe(BREED_POLLEN_COST)
    expect(breedCost('common-daisy', 'red-rose')).toBe(BREED_POLLEN_COST * 3)
    expect(breedCost('blue-rose', 'common-daisy')).toBe(BREED_POLLEN_COST * 81)
    const s = pathField({ 11: ['red-rose', true], 12: ['dog-rose', true] })
    s.pollen = 29 - totalPollenRate(s) * 2 * BEE_LEG_SECONDS - 0.01
    leg(s)
    leg(s)
    expect(s.plots[12]!.pod).toBeUndefined()
  })

  it('formats long countdowns', () => {
    expect(formatDuration(9)).toBe('9s')
    expect(formatDuration(270)).toBe('4m 30s')
    expect(formatDuration(3600)).toBe('1h')
    expect(formatDuration(86400 + 7200)).toBe('1d 2h')
  })
})

describe('field', () => {
  it('planting needs a cleared patch; clearing costs coins and gets pricier', () => {
    const s = newGame()
    expect(s.unlocked.filter(Boolean).length).toBe(3) // the hive stands on one of them
    expect(unlockedCount(s)).toBe(3)
    expect(plant(s, 1, 0).ok).toBe(false)
    s.coins = 1000
    expect(unlockPlot(s, 6).ok).toBe(true)
    expect(s.coins).toBe(1000 - plotCost(3))
    expect(unlockPlot(s, 6).ok).toBe(false)
    expect(unlockPlot(s, 1).ok).toBe(true)
    expect(s.coins).toBe(1000 - plotCost(3) - plotCost(4))
    expect(plant(s, 1, 1).ok).toBe(true)
  })

  it('only patches directly beside a cleared one can be cleared', () => {
    const s = newGame()
    s.coins = 1_000_000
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

  it('are bought once each, for coins', () => {
    const s = newGame()
    expect(buyCan(s, 'tin').ok).toBe(false)
    s.coins = 1000
    expect(buyCan(s, 'tin').ok).toBe(true)
    expect(s.coins).toBe(1000 - WATERING_CANS[0].cost)
    expect(buyCan(s, 'tin').ok).toBe(false)
  })

  it('speed a flower up until it blooms, then need CAN_REFILL_SECONDS to refill', () => {
    const s = newGame()
    s.cans = { tin: 0 }
    tulip(s)
    expect(water(s, 12, 'copper').ok).toBe(false) // not owned
    expect(water(s, 12, 'tin').ok).toBe(true)
    expect(s.plots[12]!.boost).toEqual({ power: 2 })
    expect(s.plots[12]!.watered).toBe(true)
    expect(s.cans.tin).toBe(CAN_REFILL_SECONDS)
    expect(water(s, 12, 'tin').ok).toBe(false) // refilling
    tick(s, CAN_REFILL_SECONDS, Infinity, noLuck)
    expect(s.cans.tin).toBe(0)
    expect(s.plots[12]!.growth).toBeCloseTo(2 * CAN_REFILL_SECONDS)
    expect(water(s, 12, 'tin').ok).toBe(false) // already watered this strongly
    tick(s, 200, Infinity, noLuck)
    expect(s.plots[12]!.growth).toBeCloseTo(2 * (CAN_REFILL_SECONDS + 200)) // still boosted
    expect(timeToBloom(s.plots[12]!)).toBeCloseTo((600 - 2 * (CAN_REFILL_SECONDS + 200)) / 2)
  })

  it('bring the bloom forward exactly across a long step, and the boost ends with the bloom', () => {
    const s = newGame()
    s.cans = { gold: 0, tin: 0 }
    tulip(s)
    expect(water(s, 12, 'gold').ok).toBe(true)
    expect(timeToBloom(s.plots[12]!)).toBeCloseTo(6)
    expect(tick(s, 100, Infinity, noLuck).map((d) => d.species)).toEqual(['rembrandt-tulip'])
    expect(s.plots[12]!.boost).toBeUndefined()
    expect(water(s, 12, 'tin').ok).toBe(false) // already grown
  })

  it('a quick flower gets the whole benefit: a watered daisy blooms in half the time', () => {
    const s = field({ 12: 'common-daisy' })
    s.cans = { tin: 0 }
    water(s, 12, 'tin')
    expect(plotTimeToBloom(s, 12)).toBeCloseTo(growthNeeded('common-daisy') / 2)
  })

  it('a stronger can goes on top of a weaker watering, never the other way', () => {
    const s = newGame()
    s.cans = { tin: 0, copper: 0, silver: 0 }
    s.plots[12] = { id: 99, species: 'blue-rose', growth: 0 }
    expect(water(s, 12, 'copper').ok).toBe(true)
    expect(water(s, 12, 'tin').ok).toBe(false)
    expect(s.plots[12]!.boost).toEqual({ power: 5 })
    expect(water(s, 12, 'silver').ok).toBe(true)
    expect(s.plots[12]!.boost).toEqual({ power: 20 })
  })
})

describe('moving flowers', () => {
  it('replants onto an empty cleared patch keeping growth, or swaps', () => {
    const s = newGame()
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
    const s = newGame()
    while (s.seeds.length < SEED_BAG_SIZE) expect(buySeed(s, 'common-daisy').ok).toBe(true)
    expect(bagFull(s)).toBe(true)
    expect(buySeed(s, 'common-daisy').ok).toBe(false)
  })

  it('the shop sells the wild species for coins, daisies free; their seeds are worth nothing', () => {
    expect(SHOP_SEEDS.map((o) => o.species).sort()).toEqual([...WILD_SPECIES].sort())
    expect(SHOP_SEEDS.find((o) => o.species === 'common-daisy')!.cost).toBe(0)
    const s = newGame()
    s.coins = 0
    expect(buySeed(s, 'red-tulip').ok).toBe(false) // can't afford it
    expect(buySeed(s, 'red-rose').ok).toBe(false) // not sold
    expect(buySeed(s, 'common-daisy').ok).toBe(true)
    s.coins = 100
    expect(buySeed(s, 'dog-rose').ok).toBe(true)
    expect(s.coins).toBe(0)
    const seed = s.seeds.at(-1)!
    expect(seed).toMatchObject({ species: 'dog-rose', label: 'Dog Rose seed' })
    expect(seedValue(seed)).toBe(0)
    expect(sellSeed(s, seed.id).ok).toBe(true)
    expect(s.coins).toBe(0)
    expect(seedValue({ id: 1, label: '', species: 'red-rose' })).toBe(SEED_SELL_VALUE)
  })
})

describe('pollen shapes', () => {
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
    const m = pollenMultipliers(s)
    expect([m[at(0, 0)], m[at(0, 1)], m[at(0, 2)]]).toEqual([3, 3, 3])
    expect([m[at(2, 0)], m[at(2, 1)], m[at(3, 0)], m[at(3, 1)]]).toEqual([5, 5, 5, 5])
    expect([m[at(4, 3)], m[at(4, 4)]]).toEqual([2, 2])
    expect(plotPollenRates(s)[at(4, 4)]).toBeCloseTo(pollenPerSecond('red-rose') * 2)
  })

  it('needs the same family, all grown, in the exact orientation', () => {
    expect(pollenMultipliers(field({ 10: ['dog-rose', true], 11: ['red-tulip', true] }))[10]).toBe(1)
    expect(pollenMultipliers(field({ 10: ['dog-rose', true], 11: 'dog-rose' }))[10]).toBe(1)
    expect(pollenMultipliers(field({ 10: ['dog-rose', true], 15: ['dog-rose', true] }))[10]).toBe(1)
  })
})

describe('skill tree', () => {
  const points = (s: GameState, n: number) => s.codex.push(...SPECIES.slice(0, n).map((x) => x.id))

  it('earns one point per codex entry and spends them on ranks', () => {
    const s = newGame()
    expect(learnSkill(s, 'wild-genes').ok).toBe(false)
    points(s, 6)
    expect(learnSkill(s, 'wild-genes').ok).toBe(true)
    expect(learnSkill(s, 'wild-genes').ok).toBe(true)
    expect(learnSkill(s, 'wild-genes').ok).toBe(true)
    expect(learnSkill(s, 'wild-genes').ok).toBe(false) // maxed
    expect(skillPoints(s)).toBe(0)
  })

  it('refunds ranks of a skill that no longer exists (Long soak)', () => {
    const s = newGame()
    points(s, 6)
    s.skills = { 'long-soak': 3 } as GameState['skills']
    expect(skillPoints(s)).toBe(6)
  })

  it('needs the parent skill first', () => {
    const s = newGame()
    points(s, 10)
    expect(learnSkill(s, 'cross-pollination').ok).toBe(false)
    expect(learnSkill(s, 'wild-genes').ok).toBe(true)
    expect(learnSkill(s, 'cross-pollination').ok).toBe(true)
    expect(skillPoints(s)).toBe(8)
  })

  it('skills boost watering, refills, pollen, sale prices and hybrid chances', () => {
    const s = field({ 12: ['dog-rose', true] })
    points(s, 16)
    const tin = WATERING_CANS[0]
    const pollen0 = totalPollenRate(s)
    for (const id of ['deep-soak', 'deep-soak', 'quick-refill', 'busy-bees', 'haggler', 'wild-genes', 'cross-pollination'] as const) {
      expect(learnSkill(s, id).ok).toBe(true)
    }
    expect(canPower(s, tin)).toBeCloseTo(tin.power * 1.5)
    expect(canRefill(s)).toBeCloseTo(CAN_REFILL_SECONDS * 0.85)
    expect(totalPollenRate(s)).toBeCloseTo(pollen0 * 1.2)
    expect(saleValue(s, 'dog-rose')).toBe(Math.round(flowerValue('dog-rose') * 1.2))
    // Cross-pollination: Tudor's 25% becomes 30%.
    s.hiveAt = 10
    s.hiveFacing = 'right'
    s.plots[12] = null
    s.plots[11] = { id: 70, species: 'red-rose', growth: 1e9 }
    s.plots[12] = { id: 71, species: 'white-rose', growth: 1e9 }
    s.hive = 2
    s.pollen = 1000
    leg(s, () => 0.28)
    leg(s, () => 0.28)
    expect(s.plots[12]!.pod?.species).toBe('tudor-rose')
  })
})
