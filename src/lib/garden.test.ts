import { describe, expect, test } from 'vitest'
import {
  HIVE, MOST_PUFFS, MOST_STARS, STAR_TIMES, beAway, bonuses, buy, canBuy, catchSeed, digUp, dropSeed, gardenRate, inShop, isOpen, kindsIn, luckNeeded,
  mirrorOf, move, newGarden, openFamilies, priceOf, rateOf, sow, sowing, sprout, step, swapTimes, sweep, valueOf, type Garden, type News, type Puff,
} from './garden'
import { formatDuration, formatNumber, formatTimes } from './format'
import { FAMILIES, SPECIES, speciesIn, type SpeciesId } from './species'
import { UPGRADES } from './upgrades'

/** The same chances every time. */
function dice(seed = 1) {
  let z = seed * 7919
  return () => (z = (z * 16807) % 2147483647) / 2147483647
}
/** A whole 7x7 garden with these flowers in bloom. */
function planted(flowers: Record<number, SpeciesId>): Garden {
  const s = newGarden()
  s.plots.fill(null)
  s.ranks.land = 2
  for (const [at, id] of Object.entries(flowers)) s.plots[+at] = sprout(id, 1)
  return s
}
const puff = (x: number, y: number, worth = 1, kind: Puff['kind'] = 'wild'): Puff => ({ id: 1000 + Math.round(x * 100 + y * 10000), kind, x, y, vx: 0, vy: 0, age: 1, sway: 0, worth })
const run = (s: Garden, seconds: number, rng = dice(), news: News[] = []) => {
  for (let t = 0; t < seconds; t += 0.1) step(s, 0.1, rng, news)
}
const times = (s: Garden, at: number) => bonuses(s, at).reduce((n, b) => n * b.times, 1)

describe('flowers', () => {
  test('every species is in one family, the families in order, each starting at tier 1 and never falling', () => {
    expect(new Set(SPECIES.map((s) => s.id)).size).toBe(SPECIES.length)
    expect([...new Set(SPECIES.map((s) => s.family))]).toEqual(FAMILIES.map((f) => f.id))
    for (const f of FAMILIES) {
      const tiers = speciesIn(f.id).map((s) => s.tier)
      expect(tiers[0]).toBe(1)
      expect(tiers).toEqual([...tiers].sort((a, b) => a - b))
    }
  })
  test('each is worth more than the one before', () => {
    for (let i = 1; i < SPECIES.length; i++) expect(valueOf(SPECIES[i].id)).toBeGreaterThan(valueOf(SPECIES[i - 1].id))
  })
})

describe('where flowers like to stand', () => {
  test('a flower by itself gets nothing extra', () => expect(bonuses(planted({ 0: 'common-daisy' }), 0)).toEqual([]))
  test('another kind beside it, but not the same kind twice, nor a sprout', () => {
    const s = planted({ 8: 'common-daisy', 9: 'red-tulip', 7: 'red-tulip' })
    expect(times(s, 8)).toBe(1.25)
    s.plots[7] = sprout('dog-rose', 1)
    expect(times(s, 8)).toBe(1.5)
    s.plots[7]!.grown = 0.5
    expect(times(s, 8)).toBe(1.25)
  })
  test('daisies count daisies all around, corners too', () => expect(times(planted({ 8: 'common-daisy', 0: 'common-daisy', 1: 'common-daisy' }), 8)).toBe(1.5))
  test('tulips count their row until it breaks, and never past the edge', () => {
    const s = planted({ 5: 'red-tulip', 6: 'red-tulip', 7: 'red-tulip', 3: 'red-tulip' })
    expect(times(s, 6)).toBeCloseTo(1.45)
    expect(times(s, 7)).toBe(1)
  })
  test('roses like to be alone among roses', () => {
    expect(times(planted({ 8: 'dog-rose', 10: 'dog-rose' }), 8)).toBe(3)
    expect(times(planted({ 8: 'dog-rose', 16: 'dog-rose' }), 8)).toBe(1)
  })
  test('lilies look across the garden', () => {
    expect(mirrorOf(0)).toBe(6)
    expect(times(planted({ 0: 'madonna-lily', 6: 'tiger-lily' }), 0)).toBe(3)
    expect(times(planted({ 0: 'madonna-lily', 5: 'tiger-lily' }), 0)).toBe(1)
    expect(times(planted({ 3: 'madonna-lily' }), 3)).toBe(1)
  })
  test('bells help the flowers beside them, not each other', () => {
    const s = planted({ 8: 'snowdrop', 9: 'common-daisy', 7: 'harebell' })
    expect(bonuses(s, 9).map((b) => b.times)).toEqual([1.25, 1.5])
    expect(times(s, 8)).toBe(1.5)
  })
  test('irises count other families in their row and column once each', () => {
    expect(times(planted({ 0: 'yellow-flag', 5: 'common-daisy', 6: 'gerbera', 42: 'red-tulip', 30: 'dog-rose' }), 0)).toBeCloseTo(1.8)
  })
  test('orchids count every kind in the garden', () => {
    const s = planted({ 0: 'moth-orchid', 10: 'common-daisy', 30: 'common-daisy', 40: 'red-tulip' })
    expect(kindsIn(s)).toBe(3)
    expect(times(s, 0)).toBeCloseTo(1.36)
  })
  test('upgrades make a like count for more, stars and soil multiply on top', () => {
    const s = planted({ 8: 'dog-rose' })
    const plain = rateOf(s, 8)
    s.ranks['like-rose'] = 2
    expect(times(s, 8)).toBe(4)
    s.ranks['like-rose'] = 0
    s.plots[8]!.stars = 2
    expect(rateOf(s, 8) / plain).toBeCloseTo(STAR_TIMES ** 2)
  })
  test('a move is told before it is made', () => {
    const s = planted({ 8: 'dog-rose', 9: 'dog-rose' })
    const before = gardenRate(s)
    const told = swapTimes(s, 9, 40)
    expect(gardenRate(s)).toBe(before)
    move(s, 9, 40)
    expect(gardenRate(s) / before).toBeCloseTo(told)
    expect(told).toBe(3)
  })
})

describe('the garden', () => {
  test('it opens from 3 to 5 to 7 patches wide, never on the hive', () => {
    const s = newGarden()
    const wide = () => s.plots.filter((_, i) => isOpen(s, i)).length
    expect(wide()).toBe(8)
    s.ranks.land = 1
    expect(wide()).toBe(24)
    s.ranks.land = 2
    expect(wide()).toBe(48)
    expect(isOpen(s, HIVE)).toBe(false)
  })
  test('moving swaps two flowers, and only inside the garden', () => {
    const s = newGarden()
    expect(move(s, 23, 0)).toBe(false)
    expect(move(s, 23, HIVE)).toBe(false)
    expect(move(s, 23, 17)).toBe(true)
    expect(s.plots[17]?.species).toBe('common-daisy')
    expect(s.plots[23]).toBeNull()
  })
  test('the last flower cannot be dug up', () => {
    const s = newGarden()
    expect(digUp(s, 23)).toBe(false)
    s.plots[17] = sprout('common-daisy', 1)
    expect(digUp(s, 23)).toBe(true)
  })
})

describe('seeds', () => {
  const hold = (s: Garden, id: SpeciesId) => (s.hand = id)
  test('one in hand at a time; on the same flower it becomes a star, each star taking one seed more', () => {
    const s = newGarden()
    const used: number[] = []
    for (let star = 1; star <= MOST_STARS; star++) {
      let n = 0
      while (s.plots[23]!.stars < star) {
        hold(s, 'common-daisy')
        expect(sow(s, 23)).toBe(true)
        n++
      }
      used.push(n)
    }
    expect(used).toEqual([1, 2, 3, 4, 5])
    hold(s, 'common-daisy')
    expect(sowing(s, 23)).toBeNull()
    s.seeds.push({ id: 7, species: 'common-daisy', fresh: false, x: 1, y: 1, age: 0, sway: 0 })
    expect(catchSeed(s, 7)).toBe(false)
  })
  test('a new flower goes into the codex when it is planted, once', () => {
    const s = newGarden()
    const news: News[] = []
    hold(s, 'oxeye-daisy')
    expect(sowing(s, 23)).toBe('replace')
    sow(s, 17, news)
    expect(s.codex).toEqual(['common-daisy', 'oxeye-daisy'])
    expect(news).toEqual([{ kind: 'found', species: 'oxeye-daisy' }])
    hold(s, 'oxeye-daisy')
    sow(s, 16, news)
    expect(s.unseen).toEqual(['oxeye-daisy'])
  })
  test('a new seed let go of drifts on; an old one is gone', () => {
    const s = newGarden()
    hold(s, 'oxeye-daisy')
    dropSeed(s)
    expect(s.seeds.map((x) => [x.species, x.fresh])).toEqual([['oxeye-daisy', true]])
    hold(s, 'common-daisy')
    dropSeed(s)
    expect(s.seeds).toHaveLength(1)
  })
  test('the next family opens once half of the last one is found', () => {
    const s = newGarden()
    s.codex = speciesIn('daisy').slice(0, 4).map((x) => x.id)
    expect(openFamilies(s)).toEqual(['daisy'])
    s.codex = speciesIn('daisy').slice(0, 5).map((x) => x.id)
    expect(openFamilies(s)).toEqual(['daisy', 'tulip'])
  })
  test('a new flower waits until it is caught, and only one at a time', () => {
    const s = newGarden()
    run(s, 900)
    const fresh = s.seeds.filter((x) => x.fresh)
    expect(fresh).toHaveLength(1)
    expect(fresh[0].x).toBeGreaterThan(0)
    expect(fresh[0].x).toBeLessThan(7)
    expect(s.luck).toBeLessThanOrEqual(luckNeeded(s))
  })
  test('every flower can be found, and each new seed is one not found before', () => {
    const s = newGarden()
    const rng = dice(3)
    while (s.codex.length < SPECIES.length) {
      s.luck = 1e9
      s.nextSeed = 0
      step(s, 0.1, rng)
      const seed = s.seeds.find((x) => x.fresh)!
      expect(s.codex).not.toContain(seed.species)
      catchSeed(s, seed.id)
      sow(s, 17)
      s.plots[17]!.grown = 1
    }
    s.nextSeed = 0
    step(s, 0.1, rng)
    expect(s.seeds.some((x) => x.fresh)).toBe(false)
  })
  test('two kinds side by side bring new flowers sooner', () => {
    const luck = (b: SpeciesId) => {
      const s = planted({ 8: 'common-daisy', 9: b })
      s.codex = SPECIES.slice(0, 40).map((x) => x.id)
      run(s, 120)
      return s.luck
    }
    expect(luck('oxeye-daisy')).toBe(2 * luck('common-daisy'))
  })
})

describe('pollen', () => {
  test('the hand gets double, and everything within reach', () => {
    const s = newGarden()
    s.puffs = [puff(1, 1, 5), puff(1.3, 1, 5), puff(3, 3, 5)]
    expect(sweep(s, 1, 1).pollen).toBe(20)
    expect(s.pollen).toBe(20)
    expect(s.puffs).toHaveLength(1)
  })
  test('a burst puff pops into eight', () => {
    const s = newGarden()
    s.puffs = [puff(1, 1, 5, 'burst')]
    const news: News[] = []
    sweep(s, 1, 1, dice(), news)
    expect(s.puffs.map((p) => p.worth)).toEqual(Array(8).fill(5))
    expect(news[0].kind).toBe('pop')
  })
  test('gatherers bring pollen home by themselves; with none, nothing comes in', () => {
    const s = newGarden()
    run(s, 60)
    expect(s.pollen).toBe(0)
    s.ranks.bees = 2
    run(s, 60)
    expect(s.pollen).toBeGreaterThan(10)
    expect(s.income).toBeGreaterThan(0)
  })
  test('finer bees are worth double, in the hand too', () => {
    const s = newGarden()
    s.ranks.species = 1
    s.puffs = [puff(1, 1, 5)]
    expect(sweep(s, 1, 1).pollen).toBe(20)
  })
  test('gusts blow in a crowd, and the air never overflows', () => {
    const s = planted(Object.fromEntries(Array.from({ length: 49 }, (_, i) => i).filter((i) => i !== HIVE).map((i) => [i, 'common-daisy'])))
    for (const p of s.plots) if (p) p.stars = 5
    s.ranks.gusts = 8
    const news: News[] = []
    run(s, 120, dice(), news)
    expect(news.some((n) => n.kind === 'gust')).toBe(true)
    expect(s.puffs.length).toBeGreaterThan(150)
    expect(s.puffs.length).toBeLessThan(MOST_PUFFS + 60)
  })
  test('time away brings what the bees were bringing, up to eight hours', () => {
    const s = newGarden()
    s.income = 2
    expect(beAway(s, 100)).toBe(200)
    expect(beAway(s, 1e9)).toBe(2 * 8 * 3600)
    expect(s.luck).toBe(luckNeeded(s))
  })
})

describe('the shop', () => {
  test('a family is upgraded only once it is found', () => {
    const s = newGarden()
    s.pollen = 1e30
    expect(inShop(s).map((u) => u.id)).toContain('like-daisy')
    expect(canBuy(s, 'like-tulip')).toBe(false)
    s.codex.push('red-tulip')
    expect(canBuy(s, 'like-tulip')).toBe(true)
  })
  test('buying pays the price, the next costs more, and every upgrade ends', () => {
    const s = newGarden()
    s.codex = SPECIES.map((x) => x.id)
    for (const u of UPGRADES) {
      const price = priceOf(s, u.id)
      s.pollen = price
      expect(buy(s, u.id)).toBe(true)
      expect(s.pollen).toBe(0)
      expect(priceOf(s, u.id)).toBeGreaterThan(price)
      s.ranks[u.id] = u.ranks
      s.pollen = Infinity
      expect(buy(s, u.id)).toBe(false)
      for (let n = 0; n <= u.ranks; n++) expect(u.now(n)).not.toMatch(/undefined|NaN/)
    }
  })
})

test('numbers', () => {
  expect([0, 999, 1000, 12345, 999600, 1.5e9].map(formatNumber)).toEqual(['0', '999', '1.00K', '12.3K', '1.00M', '1.50B'])
  expect([1, 1.25, 12.34].map(formatTimes)).toEqual(['1', '1.25', '12.3'])
  expect([5, 200, 7500].map(formatDuration)).toEqual(['5s', '3m 20s', '2h 5m'])
})
