import { describe, expect, test } from 'vitest'
import {
  HIVE, MOST_PUFFS, MOST_STARS, SIDE, beAway, bonuses, catchSeed, digUp, dropSeed, gardenRate, isOpen, kindsIn, learn, luckNeeded,
  mirrorOf, move, newGarden, openCells, openFamilies, rateOf, seedsForStar, sow, sowing, sprout, step, swapTimes, sweep, valueOf, type Garden, type News, type Puff,
} from './garden'
import { formatDuration, formatNumber, formatTimes } from './format'
import { FAMILIES, SPECIES, speciesIn, type SpeciesId } from './species'
import { CELLS, SKILLS, cell, ranksFromShop, starTimes, waitsFor } from './skills'

/** The same chances every time. */
function dice(seed = 1) {
  let z = seed * 7919
  return () => (z = (z * 16807) % 2147483647) / 2147483647
}
/** Patches are numbered here as in a garden 7 wide, in the middle of the largest one. */
const k = (at: number) => (Math.floor(at / 7) + 1) * SIDE + (at % 7) + 1
/** Where the first daisy stands. */
const HOME = HIVE - 1
/** A garden 7 wide with these flowers in bloom. */
function planted(flowers: Record<number, SpeciesId>): Garden {
  const s = newGarden()
  s.plots.fill(null)
  s.ranks.land = 2
  for (const [at, id] of Object.entries(flowers)) s.plots[k(+at)] = sprout(id, 1)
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
  test('a flower by itself gets nothing extra', () => expect(bonuses(planted({ 0: 'common-daisy' }), k(0))).toEqual([]))
  test('another kind beside it, but not the same kind twice, nor a sprout', () => {
    const s = planted({ 8: 'common-daisy', 9: 'red-tulip', 7: 'red-tulip' })
    expect(times(s, k(8))).toBe(1.25)
    s.plots[k(7)] = sprout('dog-rose', 1)
    expect(times(s, k(8))).toBe(1.5)
    s.plots[k(7)]!.grown = 0.5
    expect(times(s, k(8))).toBe(1.25)
  })
  test('daisies count daisies all around, corners too', () => expect(times(planted({ 8: 'common-daisy', 0: 'common-daisy', 1: 'common-daisy' }), k(8))).toBe(1.5))
  test('tulips count their row until it breaks, and never past the edge', () => {
    const s = planted({ 5: 'red-tulip', 6: 'red-tulip', 7: 'red-tulip', 3: 'red-tulip' })
    expect(times(s, k(6))).toBeCloseTo(1.45)
    expect(times(s, k(7))).toBe(1)
  })
  test('roses like to be alone among roses', () => {
    expect(times(planted({ 8: 'dog-rose', 10: 'dog-rose' }), k(8))).toBe(3)
    expect(times(planted({ 8: 'dog-rose', 16: 'dog-rose' }), k(8))).toBe(1)
  })
  test('lilies look across the garden', () => {
    expect(mirrorOf(k(0))).toBe(k(6))
    expect(times(planted({ 0: 'madonna-lily', 6: 'tiger-lily' }), k(0))).toBe(3)
    expect(times(planted({ 0: 'madonna-lily', 5: 'tiger-lily' }), k(0))).toBe(1)
    expect(times(planted({ 3: 'madonna-lily' }), k(3))).toBe(1)
  })
  test('bells help the flowers beside them, not each other', () => {
    const s = planted({ 8: 'snowdrop', 9: 'common-daisy', 7: 'harebell' })
    expect(bonuses(s, k(9)).map((b) => b.times)).toEqual([1.25, 1.5])
    expect(times(s, k(8))).toBe(1.5)
  })
  test('irises count other families in their row and column once each', () => {
    expect(times(planted({ 0: 'yellow-flag', 5: 'common-daisy', 6: 'gerbera', 42: 'red-tulip', 30: 'dog-rose' }), k(0))).toBeCloseTo(1.8)
  })
  test('orchids count every kind in the garden', () => {
    const s = planted({ 0: 'moth-orchid', 10: 'common-daisy', 30: 'common-daisy', 40: 'red-tulip' })
    expect(kindsIn(s)).toBe(3)
    expect(times(s, k(0))).toBeCloseTo(1.36)
  })
  test('upgrades make a like count for more, stars and soil multiply on top', () => {
    const s = planted({ 8: 'dog-rose' })
    const plain = rateOf(s, k(8))
    s.ranks['like-rose'] = 2
    expect(times(s, k(8))).toBeCloseTo(1 + 2 * 1.8)
    s.ranks['like-rose'] = 0
    s.plots[k(8)]!.stars = 2
    expect(rateOf(s, k(8)) / plain).toBeCloseTo(starTimes(0) ** 2)
  })
  test('a move is told before it is made', () => {
    const s = planted({ 8: 'dog-rose', 9: 'dog-rose' })
    const before = gardenRate(s)
    const told = swapTimes(s, k(9), k(40))
    expect(gardenRate(s)).toBe(before)
    move(s, k(9), k(40))
    expect(gardenRate(s) / before).toBeCloseTo(told)
    expect(told).toBe(3)
  })
})

describe('the garden', () => {
  test('it opens from 3 to 5 to 7 to 9 patches wide, never on the hive', () => {
    const s = newGarden()
    const wide = () => s.plots.filter((_, i) => isOpen(s, i)).length
    expect(wide()).toBe(8)
    s.ranks.land = 1
    expect(wide()).toBe(24)
    s.ranks.land = 2
    expect(wide()).toBe(48)
    s.ranks.land = 3
    expect(wide()).toBe(80)
    expect(isOpen(s, HIVE)).toBe(false)
  })
  test('moving swaps two flowers, and only inside the garden', () => {
    const s = newGarden()
    expect(move(s, HOME, k(0))).toBe(false)
    expect(move(s, HOME, HIVE)).toBe(false)
    expect(move(s, HOME, k(17))).toBe(true)
    expect(s.plots[k(17)]?.species).toBe('common-daisy')
    expect(s.plots[HOME]).toBeNull()
  })
  test('the last flower cannot be dug up', () => {
    const s = newGarden()
    expect(digUp(s, HOME)).toBe(false)
    s.plots[k(17)] = sprout('common-daisy', 1)
    expect(digUp(s, HOME)).toBe(true)
  })
})

describe('seeds', () => {
  const hold = (s: Garden, id: SpeciesId) => (s.hand = id)
  test('one in hand at a time; on the same flower it becomes a star, each star taking one seed more', () => {
    const s = newGarden()
    const used: number[] = []
    for (let star = 1; star <= MOST_STARS; star++) {
      let n = 0
      while (s.plots[HOME]!.stars < star) {
        hold(s, 'common-daisy')
        expect(sow(s, HOME)).toBe(true)
        n++
      }
      used.push(n)
    }
    expect(used).toEqual([1, 2, 3, 4, 5])
    hold(s, 'common-daisy')
    expect(sowing(s, HOME)).toBeNull()
    s.seeds.push({ id: 7, species: 'common-daisy', fresh: false, x: 1, y: 1, age: 0, sway: 0 })
    expect(catchSeed(s, 7)).toBe(false)
  })
  test('a new flower goes into the codex when it is planted, once', () => {
    const s = newGarden()
    const news: News[] = []
    hold(s, 'oxeye-daisy')
    expect(sowing(s, HOME)).toBe('replace')
    sow(s, k(17), news)
    expect(s.codex).toEqual(['common-daisy', 'oxeye-daisy'])
    expect(news).toEqual([{ kind: 'found', species: 'oxeye-daisy' }])
    hold(s, 'oxeye-daisy')
    sow(s, k(16), news)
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
    expect(fresh[0].x).toBeGreaterThan(1)
    expect(fresh[0].x).toBeLessThan(8)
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
      sow(s, k(17))
      s.plots[k(17)]!.grown = 1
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
    s.ranks.gatherers = 2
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
    const s = planted(Object.fromEntries(Array.from({ length: 49 }, (_, i) => i).filter((i) => i !== 24).map((i) => [i, 'common-daisy'])))
    for (const p of s.plots) if (p) p.stars = 5
    s.ranks.gusts = 5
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

describe('the honeycomb', () => {
  const families = new Set(FAMILIES.map((f) => f.id))
  const heads = CELLS.filter((c) => c.from === 'hive')
  const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]
  const touching = (a: number[], b: number[]) => DIRS.some(([q, r]) => a[0] + q === b[0] && a[1] + r === b[1])

  test('every skill has its cells, each on a spot of its own', () => {
    expect(new Set(CELLS.map((c) => c.at.join())).size).toBe(CELLS.length)
    for (const s of SKILLS) {
      expect(CELLS.filter((c) => c.skill === s.id), s.id).toHaveLength(s.prices.length)
      for (let n = 1; n <= s.prices.length; n++) expect(s.effect(n), s.id).not.toMatch(/undefined|NaN/)
    }
    for (const c of CELLS) expect(c.from === 'hive' || cell(c.from), c.id).toBeTruthy()
  })
  test('one idea is one cluster: its cells touch in order, and touch no other skill nor the hive', () => {
    for (const c of CELLS) {
      if (c.n > 1) expect(touching(c.at, cell(c.from)!.at), c.id).toBe(true)
      expect(touching(c.at, [0, 0]), c.id).toBe(false)
      for (const o of CELLS) if (o.skill !== c.skill) expect(touching(c.at, o.at), `${c.id} ${o.id}`).toBe(false)
    }
  })
  test('lines run straight along the comb, over no cell', () => {
    const taken = new Set(CELLS.map((c) => c.at.join()))
    for (const c of CELLS.filter((x) => x.n === 1)) {
      const stops = [cell(c.from)?.at ?? [0, 0], ...c.via, c.at]
      const crossed: string[] = []
      for (let k = 1; k < stops.length; k++) {
        const [dq, dr] = [stops[k][0] - stops[k - 1][0], stops[k][1] - stops[k - 1][1]]
        expect(dq === 0 || dr === 0 || dq === -dr, c.id).toBe(true)
        const far = Math.max(Math.abs(dq), Math.abs(dr))
        for (let n = 1; n <= far; n++) crossed.push([stops[k - 1][0] + (dq / far) * n, stops[k - 1][1] + (dr / far) * n].join())
      }
      crossed.pop()
      for (const at of crossed) expect(taken.has(at), `${c.id} over ${at}`).toBe(false)
    }
  })
  test('no cell sits behind a dearer one', () => {
    for (const c of CELLS) if (c.from !== 'hive') expect(c.price, c.id).toBeGreaterThanOrEqual(cell(c.from)!.price)
  })
  test('cells are learned outward from the hive, each for its price', () => {
    const s = newGarden()
    s.pollen = 1e40
    expect(openCells(s).map((c) => c.id).sort()).toEqual(heads.map((c) => c.id).sort())
    expect(learn(s, 'wings-1')).toBe(false)
    s.pollen = cell('gatherers-1')!.price
    expect(learn(s, 'gatherers-1')).toBe(true)
    expect(s.pollen).toBe(0)
    expect(learn(s, 'gatherers-1')).toBe(false)
    expect(openCells(s).map((c) => c.id)).toContain('wings-1')
  })
  test('a family is upgraded only once it is found', () => {
    expect(waitsFor({ mix: 1 }, new Set(['tulip']), cell('like-daisy-1')!)).toBe('Daisies')
    expect(waitsFor({ mix: 1 }, families, cell('like-daisy-1')!)).toBeNull()
  })
  test('everything can be learned in the end', () => {
    const s = newGarden()
    s.codex = SPECIES.map((x) => x.id)
    s.pollen = Infinity
    for (let open = openCells(s); open.length; open = openCells(s)) for (const c of open) expect(learn(s, c.id)).toBe(true)
    for (const c of CELLS) expect(s.ranks[c.skill]).toBe(SKILLS.find((x) => x.id === c.skill)!.prices.length)
    run(s, 60)
    expect(s.pollen).toBe(Infinity)
  })
  test('a garden from the first shop keeps what it bought, each cell with those it grows from', () => {
    const ranks = ranksFromShop({ bees: 9, soil: 22, baskets: 10, gusts: 3, land: 2, 'like-rose': 4 })
    expect(ranks).toMatchObject({ gatherers: 9, soil: 8, 'dark-soil': 6, baskets: 8, 'big-baskets': 2, gusts: 3, land: 2, 'like-rose': 3, 'like-tulip': 1, 'swift-scent': 1 })
    for (const c of CELLS) if ((ranks[c.skill] ?? 0) >= c.n && c.from !== 'hive') expect(ranks[cell(c.from)!.skill], c.id).toBeGreaterThanOrEqual(cell(c.from)!.n)
    expect(ranksFromShop({})).toEqual({})
  })
})

describe('what the skills do', () => {
  const s0 = () => {
    const s = newGarden()
    s.nextWild = s.nextSeed = 1e9
    return s
  }
  test('warm ground: full round the hive, half further out, nothing past its reach', () => {
    const s = planted({ 16: 'common-daisy', 8: 'common-daisy' })
    s.ranks['warm-hive'] = 1
    expect(times(s, k(8))).toBe(1.25)
    s.ranks['warm-reach'] = 1
    s.ranks.warmer = 3
    expect([times(s, k(16)), times(s, k(8))]).toEqual([1.25 * 2, 1.25 * 1.5])
  })
  test('the hive draws pollen in by itself', () => {
    const s = s0()
    s.plots[HOME] = sprout('common-daisy')
    s.puffs = [puff(5.2, 4.6, 7), puff(1.2, 1.2, 7)]
    s.ranks['hive-pull'] = 1
    run(s, 4)
    expect(s.pollen).toBe(7)
    expect(s.puffs).toHaveLength(1)
  })
  test('a rumble shakes pollen from the flowers within its reach', () => {
    const s = planted({ 17: 'common-daisy', 0: 'common-daisy' })
    s.nextWild = s.nextSeed = 1e9
    s.ranks.rumble = 1
    s.nextRumble = 0
    step(s, 0.1, dice())
    expect(s.puffs.map((p) => p.worth).reduce((a, b) => a + b, 0)).toBeCloseTo(rateOf(s, k(17)) * 10)
  })
  test('a flower that goes gives its last bloom, dug up or planted over; a sprout gives none', () => {
    const s = planted({ 8: 'common-daisy', 9: 'common-daisy', 10: 'common-daisy' })
    s.ranks['last-bloom'] = 1
    const worth = rateOf(s, k(8)) * 20
    digUp(s, k(8), [], dice())
    expect(s.puffs.reduce((n, p) => n + p.worth, 0)).toBeCloseTo(worth)
    s.puffs = []
    s.hand = 'red-tulip'
    sow(s, k(9), [], dice())
    expect(s.puffs.length).toBeGreaterThan(0)
    s.puffs = []
    digUp(s, k(9), [], dice())
    expect(s.puffs).toEqual([])
  })
  test('a seed nobody catches bursts', () => {
    const s = s0()
    s.plots[HOME] = sprout('common-daisy')
    s.ranks['seed-burst'] = 2
    s.seeds = [{ id: 5, species: 'common-daisy', fresh: false, x: 3, y: 3, age: 25.95, sway: 0 }]
    step(s, 0.1, dice())
    expect(s.seeds).toEqual([])
    expect(s.puffs).toHaveLength(5)
  })
  test('quick catches grow into a spree, which ends with a pause', () => {
    const s = s0()
    s.ranks.spree = 1
    const got: number[] = []
    for (let n = 0; n < 8; n++) {
      s.time += 1
      s.puffs = [puff(1, 1, 10)]
      got.push(Math.round(sweep(s, 1, 1).pollen))
    }
    expect(got).toEqual([20, 22, 24, 25, 25, 25, 25, 25])
    s.time += 3
    s.puffs = [puff(1, 1, 10)]
    expect(sweep(s, 1, 1).pollen).toBe(20)
  })
  test('a shimmer makes flowers puff twice as fast for a while', () => {
    const s = s0()
    s.puffs = [puff(1, 1, 1, 'shimmer')]
    sweep(s, 1, 1)
    expect(s.shimmer).toBe(10)
    run(s, 10)
    const fast = s.puffs.length
    expect(fast).toBeGreaterThanOrEqual(7)
    run(s, 2)
    expect(s.shimmer).toBe(0)
  })
  test('star care saves seeds, but a star always takes one', () => {
    const s = newGarden()
    s.ranks['star-care'] = 3
    expect([0, 3, 4].map((stars) => seedsForStar(s, { ...sprout('common-daisy', 1), stars }))).toEqual([1, 1, 2])
  })
  test('pollen is never lost to a crowded air', () => {
    const s = planted({ 8: 'common-daisy' })
    s.nextWild = s.nextSeed = 1e9
    s.puffs = Array.from({ length: MOST_PUFFS }, (_, n) => ({ ...puff(4, 4, 1), id: 5000 + n }))
    s.plots[k(8)]!.since = 2.6
    step(s, 0.1, dice())
    expect(s.puffs).toHaveLength(MOST_PUFFS)
    expect(s.puffs.reduce((n, p) => n + p.worth, 0)).toBeGreaterThan(MOST_PUFFS)
  })
})

test('numbers', () => {
  expect([0, 999, 1000, 12345, 999600, 1.5e9].map(formatNumber)).toEqual(['0', '999', '1.00K', '12.3K', '1.00M', '1.50B'])
  expect([1, 1.25, 12.34].map(formatTimes)).toEqual(['1', '1.25', '12.3'])
  expect([5, 200, 7500].map(formatDuration)).toEqual(['5s', '3m 20s', '2h 5m'])
})
