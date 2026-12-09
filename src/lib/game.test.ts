import { describe, expect, it } from 'vitest'
import {
  FAMILIES, HYBRIDS, SPECIES, WILD_SPECIES, bloomAs, breed, familyOf, findHybrid, species, speciesIn,
  type SpeciesId, type Surroundings,
} from './species'
import {
  bagFull, breedFlowers, takeUnknownSeed, learnSkill, skillPoints, boostSeconds, canPower, canRefill, timeToBloom,
  saleValue, seedValue, sellSeed, buyCan, canClear, orthogonalNeighbors, moveFlower, isMature, newGame, water, plant,
  sellFlower, tick, unlockPlot, plotPollenRates, pollenMultipliers, totalPollenRate, sellStoredFlower, storageFull,
  storeFlower, unstoreFlower, underThorns, plotTimeToBloom, marketNow, hybridNeedsMet, buyHive, hiveFull, pollenCapacity,
  type GameState,
} from './game'
import {
  BOOST_SECONDS, BREED_POLLEN_COST, CAN_REFILL_SECONDS, DAISY_SPREAD_SECONDS, HIVES, MARKET_PEAK, SEED_BAG_SIZE,
  SEED_SELL_VALUE, STORAGE_SIZE, THORN_SLOWDOWN, WATERING_CANS, breedCost, flowerValue, formatDuration, growthNeeded,
  plotCost, pollenPerSecond, tulipMarket,
} from './economy'
import { FAMILY_SHAPE, SHAPE_BONUS } from './shapes'
import { RARITIES, rarityOf } from './rarity'

/** Never lucky: no sport, hybrid or daisy spread ever happens. */
const noLuck = () => 0.999
/** Always lucky. */
const luck = () => 0

/** A game with every patch cleared and the given flowers planted: cell -> species, or [species, grown?]. */
function field(cells: Record<number, SpeciesId | [SpeciesId, boolean]>): GameState {
  const s = newGame()
  s.unlocked.fill(true)
  for (const [i, v] of Object.entries(cells)) {
    const [id, grown] = Array.isArray(v) ? v : [v, false]
    s.plots[+i] = { id: s.nextId++, species: id, growth: grown ? growthNeeded(id) : 0 }
  }
  return s
}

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
  const ctx = { hybridMult: 1, met: [] }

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

  it('Semper Augustus needs the market at its peak', () => {
    expect(breed('rembrandt-tulip', 'red-tulip', ctx, luck)).not.toBe('semper-augustus')
    expect(breed('rembrandt-tulip', 'red-tulip', { hybridMult: 1, met: ['market-peak'] }, luck)).toBe('semper-augustus')
  })

  it('the skill multiplier raises the chance', () => {
    // Tudor is 25%: a roll of 0.28 misses at x1 and hits at x1.2.
    expect(breed('red-rose', 'white-rose', ctx, () => 0.28)).not.toBe('tudor-rose')
    expect(breed('red-rose', 'white-rose', { hybridMult: 1.2, met: [] }, () => 0.28)).toBe('tudor-rose')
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
    expect(s.seeds.map((x) => x.species)).toEqual(['common-daisy', 'red-tulip', 'dog-rose'])
    expect(plant(s, 1, 11).ok).toBe(true)
    expect(plant(s, 2, 12).ok).toBe(true)
    expect(plant(s, 3, 13).ok).toBe(true)
    expect(sellFlower(s, 11).ok).toBe(false) // not grown yet

    const coinsBefore = s.coins
    const found = tick(s, 1000, Infinity, noLuck)
    expect(found.map((d) => d.species)).toEqual(['common-daisy', 'red-tulip', 'dog-rose']) // in bloom order
    expect(found.every((d) => d.bonus > 0)).toBe(true)
    expect(s.coins).toBeGreaterThan(coinsBefore)
    expect(s.pollen).toBeGreaterThan(BREED_POLLEN_COST)

    tick(s, 10, Infinity, noLuck)
    expect(s.codex).toHaveLength(3) // no repeat discoveries

    const pollen = s.pollen
    expect(breedFlowers(s, 11, 12, noLuck).ok).toBe(true)
    expect(s.pollen).toBe(pollen - BREED_POLLEN_COST)
    expect(s.seeds.at(-1)!.label).toBe('Common Daisy × Red Tulip')

    expect(sellFlower(s, 13).ok).toBe(true)
    expect(s.plots[13]).toBeNull()
  })

  it('breeding a hybrid pair can give the hybrid seed', () => {
    const s = field({ 11: ['red-rose', true], 12: ['white-rose', true] })
    s.pollen = 1000
    expect(breedFlowers(s, 11, 12, luck).ok).toBe(true)
    expect(s.seeds.at(-1)!.species).toBe('tudor-rose')
    expect(s.pollen).toBe(1000 - breedCost('red-rose', 'white-rose'))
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

  it('the tulip market drifts between a crash and a peak and moves tulip prices only', () => {
    const samples = Array.from({ length: 2000 }, (_, i) => tulipMarket(i * 3))
    expect(tulipMarket(0)).toBe(1)
    expect(Math.min(...samples)).toBeGreaterThan(0.1)
    expect(Math.min(...samples)).toBeLessThan(0.5)
    expect(Math.max(...samples)).toBeGreaterThanOrEqual(MARKET_PEAK)
    expect(Math.max(...samples)).toBeLessThan(2)
    const s = newGame()
    tick(s, samples.findIndex((m) => m >= MARKET_PEAK) * 3, Infinity, noLuck)
    expect(marketNow(s)).toBeGreaterThanOrEqual(MARKET_PEAK)
    expect(hybridNeedsMet(s)).toEqual(['market-peak'])
    expect(saleValue(s, 'red-tulip')).toBe(Math.round(flowerValue('red-tulip') * marketNow(s)))
    expect(saleValue(s, 'dog-rose')).toBe(flowerValue('dog-rose'))
  })

  it('Semper Augustus can only be bred while the market is at its peak', () => {
    const s = field({ 11: ['rembrandt-tulip', true], 12: ['red-tulip', true] })
    s.pollen = 1e6
    expect(breedFlowers(s, 11, 12, luck).ok).toBe(true)
    expect(s.seeds.at(-1)!.species).not.toBe('semper-augustus')
    while (marketNow(s) < MARKET_PEAK) s.clock += 1
    expect(breedFlowers(s, 11, 12, luck).ok).toBe(true)
    expect(s.seeds.at(-1)!.species).toBe('semper-augustus')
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

  it('the starting skep holds any cross up to tier 3 parents; tier 4 parents need a bigger hive', () => {
    expect(HIVES[0].capacity).toBeGreaterThanOrEqual(breedCost('tudor-rose', 'tudor-rose'))
    const s = field({ 11: ['black-baccara', true], 12: ['tudor-rose', true] })
    s.pollen = HIVES[0].capacity
    const out = breedFlowers(s, 11, 12, noLuck)
    expect(out.ok).toBe(false)
    expect(out.message).toContain('bigger hive')
    s.coins = HIVES[1].cost
    buyHive(s)
    s.pollen = 300
    expect(breedFlowers(s, 11, 12, noLuck).ok).toBe(true)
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
    const s = field({ 11: ['red-rose', true], 12: ['dog-rose', true] })
    s.pollen = 29
    expect(breedFlowers(s, 11, 12).ok).toBe(false)
    expect(s.pollen).toBe(29)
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
    expect(s.unlocked.filter(Boolean).length).toBe(3)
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
    expect(canClear(s, 5)).toBe(false) // only diagonal to 11
    expect(unlockPlot(s, 5).ok).toBe(false)
    expect(unlockPlot(s, 10).ok).toBe(true)
    expect(canClear(s, 5)).toBe(true)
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

  it('speed a flower up for BOOST_SECONDS, then need CAN_REFILL_SECONDS to refill', () => {
    const s = newGame()
    s.cans = { tin: 0 }
    tulip(s)
    expect(water(s, 12, 'copper').ok).toBe(false)
    expect(water(s, 12, 'tin').ok).toBe(true)
    expect(s.plots[12]!.boost).toEqual({ power: 2, left: BOOST_SECONDS })
    expect(s.plots[12]!.watered).toBe(true)
    expect(s.cans.tin).toBe(CAN_REFILL_SECONDS)
    expect(water(s, 12, 'tin').ok).toBe(false)
    tick(s, 30, Infinity, noLuck)
    expect(s.cans.tin).toBe(0)
    expect(s.plots[12]!.growth).toBeCloseTo(60)
    tick(s, 90, Infinity, noLuck)
    expect(s.plots[12]!.growth).toBeCloseTo(180)
    expect(s.plots[12]!.boost).toBeUndefined()
  })

  it('bring the bloom forward exactly across a long step', () => {
    const s = newGame()
    s.cans = { gold: 0, tin: 0 }
    tulip(s)
    expect(water(s, 12, 'gold').ok).toBe(true)
    expect(timeToBloom(s.plots[12]!)).toBeCloseTo(6)
    expect(tick(s, 100, Infinity, noLuck).map((d) => d.species)).toEqual(['rembrandt-tulip'])
    expect(water(s, 12, 'tin').ok).toBe(false) // already grown
    const t = newGame()
    t.cans = { tin: 0 }
    tulip(t)
    water(t, 12, 'tin')
    expect(timeToBloom(t.plots[12]!)).toBeCloseTo(60 + 480)
  })

  it('keep a stronger boost that is still running', () => {
    const s = newGame()
    s.cans = { tin: 0, copper: 0, silver: 0 }
    s.plots[12] = { id: 99, species: 'blue-rose', growth: 0 }
    expect(water(s, 12, 'copper').ok).toBe(true)
    tick(s, 40, Infinity, noLuck)
    expect(water(s, 12, 'tin').ok).toBe(false)
    expect(s.plots[12]!.boost).toEqual({ power: 5, left: 20 })
    expect(water(s, 12, 'silver').ok).toBe(true)
    expect(s.plots[12]!.boost).toEqual({ power: 20, left: BOOST_SECONDS })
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
    while (s.seeds.length < SEED_BAG_SIZE) expect(takeUnknownSeed(s).ok).toBe(true)
    expect(bagFull(s)).toBe(true)
    expect(takeUnknownSeed(s).ok).toBe(false)
    s.plots[11] = { id: 90, species: 'dog-rose', growth: 1e9 }
    s.plots[12] = { id: 91, species: 'dog-rose', growth: 1e9 }
    s.pollen = 100
    expect(breedFlowers(s, 11, 12).ok).toBe(false)
    expect(s.pollen).toBe(100)
  })

  it('the free unknown seed is a hidden wild species, worth nothing; bred species sell for a coin', () => {
    const s = newGame()
    s.coins = 0
    const got = [0, 0.3, 0.6, 0.9].map((r) => {
      expect(takeUnknownSeed(s, () => r).ok).toBe(true)
      const seed = s.seeds.at(-1)!
      expect(seed.label).toBe('Unknown seed')
      expect(seedValue(seed)).toBe(0)
      return seed.species
    })
    expect(got).toEqual(WILD_SPECIES)
    expect(sellSeed(s, s.seeds.at(-1)!.id).ok).toBe(true)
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
    for (const id of ['deep-soak', 'deep-soak', 'long-soak', 'quick-refill', 'busy-bees', 'haggler', 'wild-genes', 'cross-pollination'] as const) {
      expect(learnSkill(s, id).ok).toBe(true)
    }
    expect(canPower(s, tin)).toBeCloseTo(tin.power * 1.5)
    expect(boostSeconds(s)).toBe(BOOST_SECONDS + 30)
    expect(canRefill(s)).toBeCloseTo(CAN_REFILL_SECONDS * 0.85)
    expect(totalPollenRate(s)).toBeCloseTo(pollen0 * 1.2)
    expect(saleValue(s, 'dog-rose')).toBe(Math.round(flowerValue('dog-rose') * 1.2))
    // Cross-pollination: Tudor's 25% becomes 30%.
    s.plots[10] = { id: 70, species: 'red-rose', growth: 1e9 }
    s.plots[11] = { id: 71, species: 'white-rose', growth: 1e9 }
    s.pollen = 1000
    expect(breedFlowers(s, 10, 11, () => 0.28).ok).toBe(true)
    expect(s.seeds.at(-1)!.species).toBe('tudor-rose')
  })
})
