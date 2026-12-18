import { BUD_WAIT, RAIN_SECONDS, SUN_CROSS } from './skills'
import { describe, expect, test } from 'vitest'
import {
  HIVE, MOST_PUFFS, CHIME_GAP, SHOWER_SECONDS, airEdges, recentRates, kindOf, lightFrom, usePower, SIDE, giftOf, beAway, sitsFor, beesOf, bonuses, boostOf, budSize, queenOf, sendQueen, canFly, gardenRate, isOpen, isPulled, learn,
  DRIFT_SECONDS, burstSeed, sow, wish, move, newGarden, nextKind, openBud, plantAgain, pullUp, openCells, plantFirst, rateOf, sprout, step, swapTimes, sweep, valueOf, type Garden, type News, type Puff,
} from './garden'
import { formatDuration, formatNumber, formatTimes } from './format'
import { FAMILIES, POWER_KIND, SPECIES, familyOf, hasPower, speciesIn, type SpeciesId } from './species'
import { BURST_SECONDS, PETAL_REACH, POWER_EVERY, CELLS, FINDS, ROLES, type Role, GIFT_SECONDS, SKILLS, cell, cellBefore, cellFlower, levelOf, ranksFromShop, skill, waitsFor, withRoots } from './skills'
import { CELL_ICONS } from './skillIcons'

/** The same chances every time. */
function dice(seed = 1) {
  let z = seed * 7919
  return () => (z = (z * 16807) % 2147483647) / 2147483647
}
/** Patches are numbered here as in a garden 7 wide, in the middle of the largest one. */
const k = (at: number) => (Math.floor(at / 7) + 1) * SIDE + (at % 7) + 1
/** Where the first daisy stands. */
const HOME = HIVE - 1
/** The seeds drifting from opened buds, all planted now as their time runs out. */
function land(s: Garden, news: News[] = []) {
  for (const d of s.drifts) d.age = DRIFT_SECONDS
  step(s, 0.001, dice(), news)
}
/** A new garden with its first daisy in bloom. */
/** These bees bought (at least as many of each), and out of the hive at once. */
function withBees(s: Garden, wants: Partial<Record<Role, number>>) {
  for (const r of ROLES) {
    let n = 0
    while ((wants[r] ?? 0) > levelOf(r, n)) n++
    if (n) s.ranks[r] = n
  }
  step(s, 0.01, dice())
  return s
}
function begun(): Garden {
  const s = newGarden()
  s.plots[HOME] = sprout('common-daisy', 1)
  s.codex = ['common-daisy']
  s.ranks = { pollen: 1, buds: 1 }
  return s
}
/** A garden 7 wide with these flowers in bloom. */
function planted(flowers: Record<number, SpeciesId>): Garden {
  const s = begun()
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
  test('another family beside it, but not the same family twice, nor its own, nor a sprout', () => {
    const s = planted({ 8: 'common-daisy', 9: 'red-tulip', 7: 'bizarre-tulip' })
    expect(times(s, k(8))).toBe(1.25)
    s.plots[k(7)] = sprout('dog-rose', 1)
    expect(times(s, k(8))).toBe(1.5)
    s.plots[k(7)] = sprout('gerbera', 1)
    expect(times(s, k(8))).toBe(1.25)
    s.plots[k(7)] = sprout('dog-rose', 0.5)
    expect(times(s, k(8))).toBe(1.25)
  })
  test('a move is told before it is made', () => {
    const s = planted({ 8: 'dog-rose', 9: 'dog-rose' })
    const before = gardenRate(s)
    const told = swapTimes(s, k(9), k(40))
    expect(gardenRate(s)).toBe(before)
    move(s, k(9), k(40))
    expect(gardenRate(s) / before).toBeCloseTo(told)
  })
})

describe('the garden', () => {
  test('starts bare: one daisy seed blows in and waits, and it is the first find and the only seed', () => {
    const s = newGarden()
    run(s, 60)
    expect(s.plots.filter(Boolean)).toEqual([])
    expect(Math.abs(s.seed!.x - HIVE % SIDE)).toBeLessThan(1.5)
    expect(plantFirst(s)).toBe(true)
    expect(s.codex).toEqual(['common-daisy'])
    s.ranks.pollen = 1
    run(s, 30)
    expect(rateOf(s, HOME)).toBeGreaterThan(0)
    expect(s.seed).toBeNull()
  })
  test('it opens from 3 to 5 to 7 patches wide, never on the hive', () => {
    const s = begun()
    const wide = () => s.plots.filter((_, i) => isOpen(s, i)).length
    expect(wide()).toBe(8)
    s.ranks.land = 1
    expect(wide()).toBe(24)
    s.ranks.land = 2
    expect(wide()).toBe(48)
    expect(isOpen(s, HIVE)).toBe(false)
  })
  test('moving swaps two flowers, and only inside the garden', () => {
    const s = begun()
    expect(move(s, HOME, k(0))).toBe(false)
    expect(move(s, HOME, HIVE)).toBe(false)
    expect(move(s, HOME, k(17))).toBe(true)
    expect(s.plots[k(17)]?.species).toBe('common-daisy')
    expect(s.plots[HOME]).toBeNull()
  })
})

describe('buds', () => {
  /** A garden whose flowers' buds are full and hold these. */
  const budded = (flowers: Record<number, [SpeciesId, SpeciesId]>) => {
    const s = planted(Object.fromEntries(Object.entries(flowers).map(([at, [id]]) => [at, id])))
    for (const [at, [, bud]] of Object.entries(flowers)) s.plots[k(+at)]!.bud = bud
    return s
  }
  const catchFrom = (s: Garden, at: number, rng = dice()) => {
    const p = s.plots[at]!
    s.puffs = [{ ...puff(1, 1), from: 'daisy', by: (p.id ??= 1 + at) }]
    sweep(s, 1, 1, rng)
  }
  test('what is caught from a flower swells its bud, and wild pollen does not', () => {
    const s = begun()
    const p = s.plots[HOME]!
    for (let n = 1; n < budSize(s, p); n++) catchFrom(s, HOME)
    s.puffs = [puff(1, 1)]
    sweep(s, 1, 1)
    expect(p.bud).toBeUndefined()
    s.ranks.buds = 0
    catchFrom(s, HOME)
    expect(p.bud).toBeUndefined()
    s.ranks.buds = 1
    catchFrom(s, HOME)
    expect(p.bud).toBe('common-daisy')
  })
  test('each flower has a bud of its own, also among its kind', () => {
    const s = begun()
    s.plots[k(17)] = sprout('common-daisy', 1)
    for (let n = 0; n < 3; n++) catchFrom(s, k(17))
    expect([s.plots[HOME]!.fill, s.plots[k(17)]!.fill]).toEqual([0, 3])
  })
  test('bees swell buds too', () => {
    const s = withBees(begun(), { gatherers: 2 })
    run(s, 180)
    expect(s.plots[HOME]!.bud).toBe('common-daisy')
  })
  test('a bud opens into another flower of its kind, and is all pollen once the garden is full', () => {
    const s = begun()
    for (let n = 2; n <= 8; n++) {
      s.plots[HOME]!.bud = 'common-daisy'
      expect(openBud(s, HOME, [], dice())).toBe(true)
      // Its seed drifts a while, and then plants itself.
      expect(s.drifts).toHaveLength(1)
      land(s)
      expect(s.plots.filter((p) => p?.species === 'common-daisy')).toHaveLength(n)
    }
    expect(s.unseen).toEqual([])
    s.puffs = []
    s.plots[HOME]!.bud = 'common-daisy'
    expect(openBud(s, HOME, [], dice())).toBe(true)
    // Its seed flies all the same, to take a flower's place if it is carried; left alone it bursts.
    expect(s.drifts).toHaveLength(1)
    land(s)
    expect(s.drifts).toHaveLength(0)
    expect(s.plots.filter(Boolean)).toHaveLength(8)
    expect(s.puffs.length).toBeGreaterThan(2)
  })
  test('a new kind springs up on a free patch by itself, and is found', () => {
    const s = budded({ 8: ['common-daisy', 'red-tulip'] })
    const news: News[] = []
    expect(openBud(s, k(8), news, dice())).toBe(true)
    land(s, news)
    const at = s.plots.findIndex((p) => p?.species === 'red-tulip')
    expect(isOpen(s, at)).toBe(true)
    expect(s.plots[k(8)]!.species).toBe('common-daisy')
    expect([s.codex, s.unseen]).toEqual([['common-daisy', 'red-tulip'], ['red-tulip']])
    expect(news.map((n) => n.kind)).toEqual(['pop', 'found', 'sprout'])
  })
  test("a bud's seed clicked bursts into pollen; carried, it is planted where it is put", () => {
    const s = begun()
    s.puffs = []
    s.plots[HOME]!.bud = 'common-daisy'
    openBud(s, HOME, [], dice())
    const pollen = s.puffs.reduce((n, p) => n + p.worth, 0)
    expect(burstSeed(s, s.drifts[0].id, dice())).toBe(true)
    expect(s.drifts).toHaveLength(0)
    expect(s.puffs.reduce((n, p) => n + p.worth, 0)).toBeGreaterThan(pollen)
    s.plots[HOME]!.bud = 'common-daisy'
    openBud(s, HOME, [], dice())
    const free = s.plots.findIndex((p, i) => !p && isOpen(s, i))
    expect(sow(s, s.drifts[0].id, free)).toBe(true)
    expect(s.plots[free]?.species).toBe('common-daisy')
  })
  test("a free patch kept for a family takes its next bud's flower, however the bud opens, and other seeds pass it by", () => {
    const s = budded({ 8: ['common-daisy', 'common-daisy'], 10: ['red-tulip', 'red-tulip'] })
    const free = s.plots.map((p, i) => (!p && isOpen(s, i) ? i : -1)).filter((i) => i >= 0)
    const far = free.at(-1)!
    // Only once flowers bud.
    const buds = s.ranks.buds
    s.ranks.buds = 0
    expect(wish(s, far, 'daisy')).toBe(false)
    s.ranks.buds = buds || 1
    expect(wish(s, far, 'daisy')).toBe(true)
    expect(wish(s, HIVE, 'daisy')).toBe(false)
    // Another family's seed never lands there.
    for (const at of free.slice(0, -1)) s.plots[at] = sprout('red-tulip', 1)
    s.plots[k(10)]!.bud = 'red-tulip'
    openBud(s, k(10), [], dice())
    land(s)
    expect(s.plots[far]).toBeNull()
    // The daisy's bud, opening by itself, fills it at once.
    s.ranks['ripe-buds'] = 1
    run(s, BUD_WAIT + 0.5)
    expect(s.plots[far]?.species).toBe('common-daisy')
    expect(s.wishes[far]).toBeUndefined()
    expect(s.drifts).toHaveLength(0)
  })
  test('with no free patch a new flower waits in its bud until the garden grows', () => {
    const s = begun()
    s.plots.forEach((_, i) => (s.plots[i] = isOpen(s, i) ? sprout('common-daisy', 1) : null))
    s.plots[HOME]!.bud = 'red-tulip'
    expect(openBud(s, HOME)).toBe(false)
    s.ranks.land = 1
    expect(openBud(s, HOME)).toBe(true)
    land(s)
    expect(s.plots.filter((p) => p?.species === 'red-tulip')).toHaveLength(1)
  })
  test("a new family's seed blows in from the meadow once its seeds are bought, and is planted by the hive when clicked", () => {
    const s = begun()
    run(s, 5)
    expect(s.seed).toBeNull()
    s.ranks['cross-tulip'] = 1
    step(s, 0.1, dice())
    expect(s.seed?.species).toBe('red-tulip')
    expect(plantFirst(s, [], dice())).toBe(true)
    expect(s.codex).toContain('red-tulip')
    expect(s.plots.some((p) => p?.species === 'red-tulip')).toBe(true)
    run(s, 5)
    expect(s.seed).toBeNull()
    // Buds never bring a new family any more.
    s.plots[HOME]!.fill = 99
    catchFrom(s, HOME)
    expect(s.plots[HOME]!.bud).toBe('common-daisy')
  })
  test('a flower pulled up stays found, and can be planted again once', () => {
    const s = planted({ 8: 'common-daisy', 9: 'gerbera' })
    s.codex.push('gerbera')
    expect([pullUp(s, k(9)), pullUp(s, k(9))]).toEqual([true, false])
    expect(isPulled(s, 'gerbera')).toBe(true)
    const at = plantAgain(s, 'gerbera')
    expect([s.plots[at]?.species, s.plots[at]?.grown]).toEqual(['gerbera', 0])
    expect([plantAgain(s, 'gerbera'), plantAgain(s, 'blue-daisy')]).toEqual([-1, -1])
    expect(s.codex).toHaveLength(2)
  })
  test('flowers release no pollen until that is learned, and the meadow sends more meanwhile', () => {
    const s = begun()
    s.ranks = {}
    run(s, 60)
    expect(s.puffs.every((p) => !p.by)).toBe(true)
    expect(gardenRate(s)).toBe(0)
    expect(s.puffs.length).toBeGreaterThanOrEqual(2)
    s.ranks.pollen = 1
    run(s, 10)
    expect(s.puffs.some((p) => p.by)).toBe(true)
  })
  test('the last of a family has no next kind', () => {
    expect(nextKind('common-daisy')).toBe('gerbera')
    expect(nextKind('crown-daisy')).toBeUndefined()
  })
  test('every flower can be reached from the first daisy, each family upgraded kind by kind', () => {
    const s = begun()
    s.pollen = Infinity
    s.codex = SPECIES.filter((x) => x.tier === 1 || speciesIn(x.family)[0].id === x.id).map((x) => x.id)
    for (const f of FAMILIES) {
      s.plots[k(FAMILIES.indexOf(f))] = sprout(speciesIn(f.id)[0].id, 1)
      if (f.id !== 'daisy') s.ranks[`cross-${f.id}`] = 1
    }
    for (let open = openCells(s); open.length; open = openCells(s)) for (const c of open) learn(s, c.id)
    // Each flower turns into its family's finest kind when its bud opens, and every kind on the way is found.
    for (const f of FAMILIES) {
      s.plots[k(FAMILIES.indexOf(f))]!.bud = speciesIn(f.id)[0].id
      openBud(s, k(FAMILIES.indexOf(f)), [], dice())
      expect(s.plots[k(FAMILIES.indexOf(f))]!.species).toBe(speciesIn(f.id).at(-1)!.id)
    }
    expect(new Set(s.codex)).toEqual(new Set(SPECIES.map((x) => x.id)))
  })
  test('time away fills buds as far as the bees were catching', () => {
    const s = begun()
    beAway(s, 3600)
    expect(s.plots[HOME]!.bud).toBeUndefined()
    s.income = gardenRate(s)
    beAway(s, 3600)
    expect(s.plots[HOME]!.bud).toBe('common-daisy')
  })
})

describe("the flowers' powers", () => {
  /** The grand garden, 9 by 9, with these flowers in bloom at [row, column]. */
  const grand = (flowers: [number, number, SpeciesId][]) => {
    const s = begun()
    s.plots.fill(null)
    s.ranks.land = 3
    s.nextWild = 1e9
    // Every family grown to the kind that brings its power.
    for (const f of FAMILIES) s.ranks[`kind-${f.id}`] = POWER_KIND
    // Each flower a kind with its family's power.
    for (const [r, c, id] of flowers) s.plots[r * SIDE + c] = sprout(hasPower(id) ? id : speciesIn(familyOf(id))[POWER_KIND].id, 1)
    return s
  }
  const at = (r: number, c: number) => r * SIDE + c
  /** The flowers each use of a family's power woke, the first time round. */
  const woken = (s: Garden, family: string, seconds = 20) => {
    const news: News[] = []
    for (let t = 0; t < seconds && !news.some((n) => n.kind === 'power' && n.family === family); t += 0.1) step(s, 0.1, dice(), news)
    return news.flatMap((n) => (n.kind === 'power' && n.family === family ? [n.woke.slice().sort((a, b) => a - b)] : []))
  }

  test('a daisy now and then wakes the eight flowers round it', () => {
    const s = grand([[2, 2, 'common-daisy'], [1, 1, 'red-tulip'], [3, 3, 'dog-rose'], [2, 4, 'snowdrop']])
    // The tulip's and rose's own powers stay away.
    Object.assign(s.powers, { tulip: -Infinity, rose: -Infinity, bell: -Infinity })
    expect(woken(s, 'daisy', POWER_EVERY.daisy[POWER_KIND] + 0.2)).toEqual([[at(1, 1), at(3, 3)]])
  })
  test('a woken flower gives a burst of its pollen at once', () => {
    const s = grand([[2, 2, 'common-daisy'], [2, 3, 'common-daisy']])
    s.ranks.pollen = 1
    const news: News[] = []
    for (let t = 0; t < POWER_EVERY.daisy[POWER_KIND] - 0.05; t += 0.1) step(s, 0.1, dice(), news)
    s.puffs = []
    step(s, 0.1, dice(), news)
    const burst = s.puffs.filter((p) => p.by === s.plots[at(2, 3)]!.id).reduce((n, p) => n + p.worth, 0)
    expect(burst).toBeGreaterThanOrEqual(rateOf(s, at(2, 3)) * BURST_SECONDS)
  })
  test('light comes down from the top to an iris and runs from iris to iris, turning square at each', () => {
    const s = grand([
      ...([[1, 7], [1, 2], [5, 2], [5, 6]] as [number, number][]).map(([r, c]): [number, number, SpeciesId] => [r, c, 'yellow-flag']),
      [0, 7, 'common-daisy'], [1, 4, 'common-daisy'], [3, 2, 'common-daisy'], [5, 4, 'common-daisy'], [8, 7, 'common-daisy'],
    ])
    const news: News[] = []
    lightFrom(s, 'iris', at(1, 7), news)
    const n = news[0] as Extract<News, { kind: 'power' }>
    // Down to the first iris, west to the next, down, then east; never straight on through an iris.
    expect(n.woke).toEqual([at(0, 7), at(1, 7), at(1, 4), at(1, 2), at(3, 2), at(5, 2), at(5, 4), at(5, 6)])
    expect(n.delays).toEqual([0.5, 1.5, 4.5, 6.5, 8.5, 10.5, 12.5, 14.5])
    expect(n.beams![0]).toEqual([7.5, 0, 7.5, 1.5, 0])
    // Light only ever comes to an iris with none above it.
    const firsts = new Set<number>()
    for (let k = 0; k < 40; k++) {
      const m: News[] = []

      usePower(s, 'iris', Math.random, m)
      firsts.add((m[0] as Extract<News, { kind: 'power' }>).from)
    }
    expect([...firsts].sort()).toEqual([at(1, 2), at(1, 7), at(5, 6)].sort())
    // The flowers wake as the light gets to them.
    s.puffs = []
    run(s, 0.2)
    expect(s.plots[at(5, 6)]!.woke).toBeUndefined()
  })
  test('light slants in from the north-east to a tulip and runs from tulip to tulip', () => {
    const s = grand([[2, 4, 'red-tulip'], [4, 6, 'red-tulip'], [6, 4, 'red-tulip'], [1, 5, 'common-daisy'], [3, 5, 'common-daisy'], [5, 5, 'common-daisy']])
    const news: News[] = []
    lightFrom(s, 'tulip', at(2, 4), news)
    expect((news[0] as Extract<News, { kind: 'power' }>).woke).toEqual([at(1, 5), at(2, 4), at(3, 5), at(4, 6), at(5, 5), at(6, 4)])
  })
  test('rose petals blow east, waking three flowers', () => {
    const s = grand([[4, 1, 'dog-rose'], ...[2, 3, 4, 5].map((c): [number, number, SpeciesId] => [4, c, 'common-daisy'])])
    Object.assign(s.powers, { daisy: -Infinity })
    expect(woken(s, 'rose', POWER_EVERY.rose[POWER_KIND] + 0.2)).toEqual([Array.from({ length: PETAL_REACH }, (_, n) => at(4, 2 + n))])
  })
  test('a ripple from a lily wakes the flowers two patches away, not those beside it', () => {
    const s = grand([[2, 2, 'madonna-lily'], [2, 3, 'common-daisy'], [0, 0, 'common-daisy'], [4, 3, 'common-daisy'], [2, 5, 'common-daisy']])
    Object.assign(s.powers, { daisy: -Infinity })
    expect(woken(s, 'lily', POWER_EVERY.lily[POWER_KIND] + 0.2)).toEqual([[at(0, 0), at(4, 3)]])
  })
  test('the codex keeps every kind of pollen caught, by its family or from the meadow', () => {
    const s = grand([[2, 2, 'snowdrop']])
    s.puffs = [
      { id: 1, kind: 'flower', from: 'bell', x: 2.5, y: 2.5, vx: 0, vy: 0, age: 1, sway: 0, worth: 1 },
      { id: 2, kind: 'swift', x: 2.5, y: 2.6, vx: 0, vy: 0, age: 1, sway: 0, worth: 1 },
      { id: 3, kind: 'bit', x: 2.5, y: 2.4, vx: 0, vy: 0, age: 1, sway: 0, worth: 1 },
    ]
    sweep(s, 2.5, 2.5)
    expect(s.pollens).toEqual(['bell', 'swift'])
  })
  test("the bells' tune plays the columns from east to west; a column's bells ring together and wake the column", () => {
    const s = grand([[1, 6, 'snowdrop'], [5, 6, 'snowdrop'], [3, 2, 'snowdrop'], [7, 6, 'common-daisy'], [0, 2, 'common-daisy'], [3, 4, 'common-daisy']])
    Object.assign(s.powers, { daisy: -Infinity })
    const rings: { at: number; woke: number[]; beat: number }[] = []
    for (let k = 0; k * 0.05 < POWER_EVERY.bell[POWER_KIND] + 9 * CHIME_GAP + 0.2; k++) {
      const news: News[] = []
      step(s, 0.05, dice(), news)
      for (const n of news) if (n.kind === 'power' && n.family === 'bell') rings.push({ at: n.from, woke: n.woke, beat: k })
    }
    expect(rings.map((n) => n.at)).toEqual([at(1, 6), at(5, 6), at(3, 2)])
    expect(rings.map((n) => n.woke)).toEqual([[at(7, 6)], [], [at(0, 2)]])
    // A chord, then four beats on (a column a beat), the last note.
    expect(rings[1].beat).toBe(rings[0].beat)
    expect((rings[2].beat - rings[0].beat) * 0.05).toBeCloseTo(4 * CHIME_GAP, 1)
  })
  test('an upgrade turns a flower of its family into the next kind when its bud opens, and finds it', () => {
    const s = begun()
    s.plots.fill(null)
    s.ranks.land = 3
    s.nextWild = 1e9
    s.codex.push('red-tulip')
    for (const [r, c, id] of [[2, 2, 'common-daisy'], [3, 3, 'common-daisy'], [4, 4, 'red-tulip']] as const) s.plots[at(r, c)] = sprout(id, 1)
    s.pollen = 1e9
    const news: News[] = []
    expect(learn(s, 'kind-daisy-1', news)).toBe(true)
    expect(kindOf(s, 'daisy')).toBe('gerbera')
    // Nothing changes until a bud opens.
    expect([s.plots[at(2, 2)]!.species, s.plots[at(3, 3)]!.species, s.codex.includes('gerbera')]).toEqual(['common-daisy', 'common-daisy', false])
    s.plots[at(3, 3)]!.bud = 'common-daisy'
    expect(openBud(s, at(3, 3), news, dice())).toBe(true)
    expect([s.plots[at(2, 2)]!.species, s.plots[at(3, 3)]!.species, s.plots[at(4, 4)]!.species]).toEqual(['common-daisy', 'gerbera', 'red-tulip'])
    expect(s.codex).toContain('gerbera')
    expect(news).toContainEqual({ kind: 'found', species: 'gerbera' })
    // The first two kinds have no power; the third brings it, and the fourth uses it more often.
    expect([POWER_EVERY.daisy[0], POWER_EVERY.daisy[1]]).toEqual([0, 0])
    expect(POWER_EVERY.daisy[3]).toBeLessThan(POWER_EVERY.daisy[2])
  })
})

describe('pollen', () => {
  test('in a new garden every puff is worth 1', () => {
    const s = begun()
    const worths: number[] = []
    const rng = dice()
    for (let t = 0; t < 300; t += 0.1) {
      step(s, 0.1, rng)
      for (const p of s.puffs) if (p.kind !== 'golden') worths.push(p.worth)
    }
    expect(new Set(worths.map((x) => +x.toFixed(6)))).toEqual(new Set([1]))
    s.puffs = [puff(1, 1, 1)]
    expect(sweep(s, 1, 1).pollen).toBe(1)
  })
  test('the hand catches everything within reach, a puff for what it is worth', () => {
    const s = begun()
    s.puffs = [puff(1, 1, 5), puff(1.3, 1, 5), puff(3, 3, 5)]
    expect(sweep(s, 1, 1).pollen).toBe(10)
    expect(s.pollen).toBe(10)
    expect(s.puffs).toHaveLength(1)
  })
  test('a burst puff pops into eight', () => {
    const s = begun()
    s.puffs = [puff(1, 1, 5, 'burst')]
    const news: News[] = []
    sweep(s, 1, 1, dice(), news)
    expect(s.puffs.map((p) => p.worth)).toEqual(Array(8).fill(5))
    expect(news[0].kind).toBe('pop')
  })
  test('pollen lost off the garden counts for the last ten seconds, then drops out', () => {
    const s = begun()
    s.nextWild = 1e9
    s.puffs = [puff(20, 4, 600)]
    run(s, 0.2)
    expect(recentRates(s).lost).toBeGreaterThan(50)
    run(s, 8)
    expect(recentRates(s).lost).toBeGreaterThan(50)
    run(s, 3)
    expect(recentRates(s).lost).toBe(0)
  })
  test('gatherers bring pollen home by themselves; with none, nothing comes in', () => {
    const s = begun()
    run(s, 60)
    expect(s.pollen).toBe(0)
    withBees(s, { gatherers: 2 })
    run(s, 120)
    expect(s.pollen).toBeGreaterThan(5)
    expect(s.income).toBeGreaterThan(0)
  })
  test('a pollinator sits on a flower, which gives twice as much while it does', () => {
    const made = (pollinators: number) => {
      const s = withBees(planted({ 23: 'red-tulip', 25: 'red-tulip' }), { pollinators })
      // Only the pollinator here: the tulips' light stays away.
      s.powers.tulip = -Infinity
      s.nextWild = 1e9
      let worth = 0
      for (let t = 0; t < 600; t += 0.1) {
        step(s, 0.1, dice(Math.round(t * 10) + 1))
        for (const p of s.puffs) if (p.kind === 'flower') worth += p.worth
        s.puffs = []
      }
      return worth
    }
    const [none, one] = [made(0), made(1)]
    // One of the two is boosted most of the time, the rest is the way between them.
    expect(one / none).toBeGreaterThan(1.3)
    expect(one / none).toBeLessThan(1.55)
  })
  test('pollinators never share a flower, and go home when there is none', () => {
    const s = withBees(planted({ 23: 'red-tulip', 25: 'red-tulip', 9: 'red-tulip' }), { pollinators: 3 })
    for (let n = 0; n < 600; n++) {
      step(s, 0.1, dice(n + 1))
      const at = s.pollinators.map((b) => b.at).filter((x) => x >= 0)
      expect(new Set(at).size).toBe(at.length)
    }
    s.plots.fill(null)
    run(s, 20)
    for (const b of s.pollinators) expect(b.at).toBe(-1)
  })
  test('dust keeps the boost, and the flowers round it share it', () => {
    const s = planted({ 23: 'common-daisy', 22: 'red-tulip', 16: 'red-tulip', 15: 'red-tulip' })
    const visited = (ranks: Garden['ranks']) => {
      Object.assign(s.ranks, ranks)
      for (const p of s.plots) if (p) p.glow = 0
      s.pollinators = [{ x: (k(23) % SIDE) + 0.5, y: Math.floor(k(23) / SIDE) + 0.07, at: k(23), last: -1, sits: 0.05, rest: 0, left: false }]
      s.ranks.pollinators = 1
      step(s, 0.1, dice())
      s.pollinators[0].rest = 1e9
      step(s, 0.1, dice())
      step(s, 0.1, dice())
      return [23, 22, 16, 15].map((i) => boostOf(s.plots[k(i)]!))
    }
    expect(visited({})).toEqual([1, 1, 1, 1])
    expect(visited({ dust: 1 })).toEqual([2, 1, 1, 1])
    expect(visited({ 'shared-bloom': 1 })).toEqual([2, 1.5, 1.5, 1])
    expect(visited({ 'shared-bloom': 2 })).toEqual([2, 2, 2, 2])
    expect(visited({ 'deep-drink': 2 })).toEqual([5, 5, 5, 5])
    run(s, 20)
    expect(boostOf(s.plots[k(23)]!)).toBe(1)
  })
  test('wings speed up the gatherers only; pollinators stay longer on each flower with long visits', () => {
    const flown = (ranks: Garden['ranks']) => {
      const s = withBees(begun(), { pollinators: 1 })
      Object.assign(s.ranks, ranks)
      step(s, 0.1, dice())
      const b = s.pollinators[0]
      Object.assign(b, { rest: 0, x: 0, y: 0, at: -1 })
      const from = { x: b.x, y: b.y }
      step(s, 0.1, dice())
      return Math.hypot(b.x - from.x, b.y - from.y)
    }
    expect(flown({ wings: 4 })).toBeCloseTo(flown({}))
    const s = begun()
    expect(sitsFor(s)).toBe(10)
    s.ranks['long-visit'] = 2
    expect(sitsFor(s)).toBe(20)
  })
  test('scouts fly off to the left, and come home to circle the hive in a shower of pollen, the golden finds among it', () => {
    const s = withBees(planted({ 23: 'common-daisy', 25: 'red-tulip' }), { scouts: 1 })
    s.nextWild = 1e9
    s.ranks['scout-gold'] = 1
    const b = s.scouts[0]
    for (let n = 0; n < 200 && b.doing !== 'out'; n++) step(s, 0.1, dice(n + 1))
    expect(b.tx).toBeLessThan(airEdges(s)[0])
    for (let n = 0; n < 1500 && b.doing !== 'circle'; n++) step(s, 0.1, dice(n + 1))
    expect(b.doing).toBe('circle')
    s.puffs = []
    const gift = giftOf(s)
    expect(gift).toBeCloseTo(gardenRate(s) * GIFT_SECONDS)
    for (let n = 0; n < (SHOWER_SECONDS + 0.5) * 10; n++) step(s, 0.1, dice(n + 1))
    expect(b.doing).toBe('home')
    // No click: it all falls as pollen in the garden, for the hand and the bees.
    const shower = s.puffs.filter((p) => p.kind === 'bit' || p.kind === 'golden')
    expect(shower.filter((p) => p.kind === 'golden')).toHaveLength(FINDS[3])
    expect(shower.length).toBeGreaterThan(20)
    expect(recentRates(s).scouts).toBeGreaterThan(0)
  })
  test('a pollinator boosts its flower, and the garden counts what it adds', () => {
    const s = withBees(planted({ 23: 'common-daisy' }), { pollinators: 1 })
    s.nextWild = 1e9
    const p = s.plots[k(23)]!
    for (let n = 0; n < 600 && boostOf(p) === 1; n++) step(s, 0.1, dice(n + 1))
    expect(boostOf(p)).toBe(2)
    expect(p.liftBy).toBe('pollinators')
    run(s, 6)
    expect(recentRates(s).pollinators).toBeGreaterThan(0)
  })
  test('every bee bought flies out of the hive', () => {
    const s = planted({ 23: 'common-daisy' })
    s.nextWild = 1e9
    s.pollen = 1e9
    expect(learn(s, 'gatherers-1')).toBe(true)
    run(s, 0.1)
    expect(s.bees).toHaveLength(1)
    expect(learn(s, 'gatherers-2')).toBe(true)
    run(s, 0.1)
    expect(s.bees).toHaveLength(2)
    expect(beesOf(s, 'gatherers')).toBe(2)
  })
  test("the queen's nuptial flight boosts the flowers she passes; her royal flight brings a wave of pollen", () => {
    const s = withBees(planted({ 23: 'common-daisy', 24: 'common-daisy', 22: 'common-daisy' }), {})
    s.nextWild = 1e9
    expect(canFly(s, 'nuptial')).toBe(false)
    // Her nuptial flight is hers from the day she comes.
    s.ranks.queen = 1
    expect(canFly(s, 'royal')).toBe(false)
    expect(sendQueen(s, 'nuptial')).toBe(true)
    expect(canFly(s, 'nuptial')).toBe(false)
    run(s, 14)
    expect(queenOf(s)!.flight).toBeUndefined()
    expect(s.plots.filter((p) => p && boostOf(p) > 1).length).toBeGreaterThan(0)
    s.ranks['royal-flight'] = 1
    s.puffs = []
    expect(sendQueen(s, 'royal')).toBe(true)
    let most = 0
    for (let t = 0; t < 18; t += 0.1) {
      step(s, 0.1, dice())
      most = Math.max(most, s.puffs.filter((p) => p.kind === 'wild').length)
    }
    expect(most).toBeGreaterThan(50)
  })
  test('the Eternal queen never lands, and breaks off only for a royal flight', () => {
    const s = withBees(planted({ 23: 'common-daisy', 24: 'common-daisy' }), {})
    s.nextWild = 1e9
    Object.assign(s.ranks, { queen: 1, 'royal-flight': 1, eternal: 1 })
    run(s, 0.2)
    expect(queenOf(s)!.flight?.kind).toBe('nuptial')
    expect(canFly(s, 'nuptial')).toBe(false)
    run(s, 60)
    expect(queenOf(s)!.flight?.kind).toBe('nuptial')
    expect(sendQueen(s, 'royal')).toBe(true)
    expect(queenOf(s)!.flight?.kind).toBe('royal')
    run(s, 20)
    expect(queenOf(s)!.flight?.kind).toBe('nuptial')
  })
  test('the grand garden is nine patches wide, the hive still in its middle', () => {
    const s = begun()
    s.ranks.land = 3
    expect(s.plots.filter((_, at) => isOpen(s, at))).toHaveLength(80)
    expect(isOpen(s, 0)).toBe(true)
    expect(isOpen(s, HIVE)).toBe(false)
  })
  test('finer bees are worth double, in the hand too', () => {
    const s = begun()
    s.ranks.species = 1
    s.puffs = [puff(1, 1, 5)]
    expect(sweep(s, 1, 1).pollen).toBe(10)
  })
  test('a shower makes flowers puff more often, and the rainbow after it turns their pollen golden', () => {
    const dry = planted({ 23: 'common-daisy' })
    const wet = planted({ 23: 'common-daisy' })
    for (const s of [dry, wet]) {
      s.nextWild = 1e9
      s.ranks.rain = 1
      s.ranks.rainbow = 1
    }
    dry.weather!.nextRain = 1e9
    wet.weather!.nextRain = 0.05
    run(dry, 10)
    run(wet, 10)
    expect(wet.weather!.rain).toBeGreaterThan(0)
    expect(wet.puffs.length).toBeGreaterThan(dry.puffs.length)
    run(wet, RAIN_SECONDS - 9)
    expect(wet.weather!.rainbow).toBeGreaterThan(0)
    wet.puffs = []
    wet.weather!.rainbow = 10
    run(wet, 7)
    expect(wet.puffs.length).toBeGreaterThan(0)
    expect(wet.puffs.every((p) => p.kind === 'golden')).toBe(true)
  })
  test('an earthquake makes every flower use its power at once', () => {
    const s = planted({ 23: 'common-daisy', 9: 'common-daisy' })
    s.nextWild = 1e9
    s.powers.daisy = -1e9
    s.ranks.quake = 1
    s.ranks['kind-daisy'] = POWER_KIND
    for (const p of s.plots) if (p?.species === 'common-daisy') p.species = speciesIn('daisy')[POWER_KIND].id
    s.weather!.nextQuake = 0.05
    const news: News[] = []
    run(s, 0.3, dice(), news)
    expect(news.some((n) => n.kind === 'quake')).toBe(true)
    expect(news.filter((n) => n.kind === 'power')).toHaveLength(2)
  })
  test('a sunbeam sweeps the garden and turns the pollen it touches golden', () => {
    const s = planted({})
    s.nextWild = 1e9
    s.ranks.sunbeam = 1
    s.weather!.nextSun = 0.05
    s.puffs = [puff(2, 4, 5), puff(7, 6, 5)]
    for (const p of s.puffs) p.age = -10
    run(s, 1)
    expect(s.weather!.sun).toBeDefined()
    run(s, SUN_CROSS)
    expect(s.weather!.sun).toBeUndefined()
    expect(s.puffs.map((p) => p.kind)).toEqual(['golden', 'golden'])
  })
  test('gusts blow in a crowd, and the air never overflows', () => {
    const s = planted(Object.fromEntries(Array.from({ length: 49 }, (_, i) => i).filter((i) => i !== 24).map((i) => [i, 'common-daisy'])))
    s.ranks.gusts = 5
    const news: News[] = []
    run(s, 120, dice(), news)
    expect(news.some((n) => n.kind === 'gust')).toBe(true)
    expect(s.puffs.length).toBeGreaterThan(100)
    expect(s.puffs.length).toBeLessThan(MOST_PUFFS + 60)
  })
  test('time away brings what the bees were bringing, up to eight hours', () => {
    const s = begun()
    s.income = 2
    expect(beAway(s, 100)).toBe(200)
    expect(beAway(s, 1e9)).toBe(2 * 8 * 3600)
  })
})

describe('the honeycomb', () => {
  const families = new Set(FAMILIES.map((f) => f.id))
  const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]
  /** Every line on the comb: the cell it leads to, the cell it comes from, and its corners. */
  const LINES = CELLS.flatMap((c) => [[c, c.from, c.via] as const, ...c.joins.map((j) => [c, j.from, j.via] as const)]).filter(([c]) => c.n === 1)
  const touching = (a: number[], b: number[]) => DIRS.some(([q, r]) => a[0] + q === b[0] && a[1] + r === b[1])

  test('every skill has its cells, each on a spot of its own', () => {
    expect(new Set(CELLS.map((c) => c.at.join())).size).toBe(CELLS.length)
    for (const s of SKILLS) {
      expect(CELLS.filter((c) => c.skill === s.id), s.id).toHaveLength(s.names.length)
      for (let n = 1; n <= s.names.length; n++) expect(s.effect(levelOf(s.id, n)), s.id).not.toMatch(/undefined|NaN/)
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
    for (const [c, from, via] of LINES) {
      const stops = [cell(from)?.at ?? [0, 0], ...via, c.at]
      const crossed: string[] = []
      for (let k = 1; k < stops.length; k++) {
        const [dq, dr] = [stops[k][0] - stops[k - 1][0], stops[k][1] - stops[k - 1][1]]
        expect(dq === 0 || dr === 0 || dq === -dr, c.id).toBe(true)
        const far = Math.max(Math.abs(dq), Math.abs(dr))
        for (let n = 1; n <= far; n++) crossed.push([stops[k - 1][0] + (dq / far) * n, stops[k - 1][1] + (dr / far) * n].join())
      }
      crossed.pop()
      for (const at of crossed) expect(taken.has(at), `${c.id} from ${from} over ${at}`).toBe(false)
    }
  })
  test('lines bend gently, never round a sharp corner', () => {
    for (const [c, from, via] of LINES.filter((x) => x[2].length)) {
      const stops = [cell(from)?.at ?? [0, 0], ...via, c.at]
      const ways = stops.slice(1).map((b, k) => DIRS.findIndex(([q, r]) => q === Math.sign(b[0] - stops[k][0]) && r === Math.sign(b[1] - stops[k][1])))
      for (let k = 1; k < ways.length; k++) expect([1, 5], c.id).toContain(Math.abs(ways[k] - ways[k - 1]))
    }
  })
  test('the Eternal queen crowns the comb: the last of every part leads to her, and nothing sits above her', () => {
    const top = cell('eternal-1')!
    const ends = [top.from, ...top.joins.map((j) => j.from)].map((id) => cell(id)!)
    expect(new Set(ends.map((c) => skill(c.skill).section))).toEqual(new Set(['bees', 'wild', 'flowers']))
    for (const c of CELLS) expect(c.price, c.id).toBeLessThanOrEqual(top.price)
    for (const c of CELLS) if (c !== top) expect(c.at[1], c.id).toBeGreaterThan(top.at[1])
    // She waits for every one of them.
    const ranks = withRoots(Object.fromEntries(ends.map((c) => [c.skill, c.n])))
    expect(waitsFor(ranks, families, top)).toBeNull()
    for (const end of ends) expect(waitsFor({ ...ranks, [end.skill]: end.n - 1 }, families, top), end.id).toBe(end.name)
  })
  test('every price reads as exactly what it costs', () => {
    const UNITS = ['', 'K', 'M', 'B', 'T', 'Q', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'Ud', 'Dd']
    for (const c of CELLS) {
      const [, n, unit] = formatNumber(c.price).match(/^([\d.]+)(\D*)$/)!
      expect(Math.abs(+n * 1000 ** UNITS.indexOf(unit) / c.price - 1), `${c.id} costs ${c.price}, reads ${n}${unit}`).toBeLessThan(1e-9)
    }
  })
  test('no cell sits behind a dearer one', () => {
    for (const c of CELLS) if (cellBefore(c)) expect(c.price, c.id).toBeGreaterThanOrEqual(cellBefore(c)!.price)
  })
  test('cells are learned outward from the hive, each for its price', () => {
    const s = begun()
    s.pollen = 1e40
    // One idea at a time: pollen, then buds, and then a few more with each; the hand's first cell is there from the start.
    s.ranks = {}
    expect(openCells(s).map((c) => c.id).sort()).toEqual(['pollen-1', 'reach-1'])
    expect(learn(s, 'pollen-1')).toBe(true)
    expect(openCells(s).map((c) => c.id).sort()).toEqual(['buds-1', 'reach-1'])
    expect(learn(s, 'buds-1')).toBe(true)
    expect(openCells(s).map((c) => c.id).sort()).toEqual(['gatherers-1', 'kind-daisy-1', 'reach-1', 'soil-1'])
    expect(learn(s, 'wings-1')).toBe(false)
    s.pollen = cell('gatherers-1')!.price
    expect(learn(s, 'gatherers-1')).toBe(true)
    expect(s.pollen).toBe(0)
    expect(learn(s, 'gatherers-1')).toBe(false)
    // The meadow's scent waits for the first bee; baskets for the second.
    expect(openCells(s).map((c) => c.id)).toContain('sweet-scent-1')
    expect(openCells(s).map((c) => c.id)).not.toContain('baskets-1')
    s.pollen = 1e9
    expect(learn(s, 'gatherers-2')).toBe(true)
    expect(openCells(s).map((c) => c.id)).toContain('baskets-1')
  })
  test('a cell never opens more than three others', () => {
    for (const c of CELLS) expect(CELLS.filter((x) => cellBefore(x)?.id === c.id).length, c.id).toBeLessThanOrEqual(3)
  })
  test('a family is upgraded only once it is found', () => {
    expect(waitsFor({ 'cross-tulip': 1 }, new Set(['daisy']), cell('kind-tulip-1')!)).toBe('Tulips')
    expect(waitsFor({ 'cross-tulip': 1 }, families, cell('kind-tulip-1')!)).toBeNull()
  })
  test('everything can be learned in the end', () => {
    const s = begun()
    s.codex = SPECIES.map((x) => x.id)
    s.pollen = Infinity
    for (let open = openCells(s); open.length; open = openCells(s)) for (const c of open) expect(learn(s, c.id)).toBe(true)
    for (const c of CELLS) expect(s.ranks[c.skill]).toBe(SKILLS.find((x) => x.id === c.skill)!.names.length)
    run(s, 60)
    expect(s.pollen).toBe(Infinity)
  })
  test('a garden from the first shop keeps what it bought, each cell with those it grows from', () => {
    const ranks = ranksFromShop({ bees: 9, soil: 22, baskets: 10, gusts: 3, land: 2, 'like-rose': 4 })
    expect(ranks).toMatchObject({ gatherers: 4, soil: 3, baskets: 4, gusts: 1, land: 2, 'swift-scent': 1 })
    for (const c of CELLS) if ((ranks[c.skill] ?? 0) >= c.n && c.from !== 'hive') expect(ranks[cell(c.from)!.skill], c.id).toBeGreaterThanOrEqual(cell(c.from)!.n)
    expect(ranksFromShop({})).toEqual({})
  })
})

describe('what the skills do', () => {
  const s0 = () => {
    const s = begun()
    s.nextWild = 1e9
    return s
  }
  test('a bud opens with a little pollen, and more with bursting buds', () => {
    const s = s0()
    const open = () => {
      s.puffs = []
      s.plots[HOME] = { ...sprout('common-daisy', 1), bud: 'common-daisy' }
      openBud(s, HOME, [], dice())
      return s.puffs.length
    }
    expect(open()).toBe(4)
    s.ranks['bud-burst'] = 1
    expect(open()).toBe(9)
  })
  test('ripe buds open by themselves into pollen only, never into a new flower, and the sun gilds them', () => {
    const s = s0()
    s.plots[HOME]!.bud = 'common-daisy'
    run(s, 100)
    expect(s.plots[HOME]!.bud).toBe('common-daisy')
    s.ranks['ripe-buds'] = 1
    const flowers = s.plots.filter(Boolean).length
    run(s, BUD_WAIT + 0.5)
    expect(s.plots[HOME]!.bud).toBeUndefined()
    // Only a bud opened by hand lets a seed fly.
    expect(s.drifts).toHaveLength(0)
    run(s, 10)
    expect(s.plots.filter(Boolean)).toHaveLength(flowers)
    expect(s.puffs.filter((p) => p.kind === 'golden')).toHaveLength(0)
    // A bud that would bring a kind not found yet waits.
    s.ranks['kind-daisy'] = 1
    s.plots[HOME]!.bud = 'common-daisy'
    run(s, 100)
    expect(s.plots[HOME]!.bud).toBe('common-daisy')
    s.ranks['kind-daisy'] = 0
    s.ranks['self-open'] = 3
    s.puffs = []
    s.plots[HOME]!.bud = 'common-daisy'
    run(s, BUD_WAIT + 0.2)
    const bits = s.puffs.filter((p) => p.kind === 'golden' || p.kind === 'bit')
    expect(bits.length).toBeGreaterThan(0)
    expect(bits.every((p) => p.kind === 'golden')).toBe(true)
  })
  test('a shimmer makes flowers puff twice as fast for a while', () => {
    const s = s0()
    s.ranks.busy = 6
    s.puffs = [puff(1, 1, 1, 'shimmer')]
    sweep(s, 1, 1)
    expect(s.shimmer).toBe(10)
    run(s, 10)
    const fast = s.puffs.length
    expect(fast).toBeGreaterThanOrEqual(6)
    run(s, 2)
    expect(s.shimmer).toBe(0)
  })
  test('a medley: every family in bloom makes all flowers give more, another kind of one does not', () => {
    const s = planted({ 8: 'common-daisy', 40: 'red-tulip' })
    const plain = rateOf(s, k(8))
    s.ranks.kinds = 1
    expect(rateOf(s, k(8))).toBeCloseTo(plain * 1.25 ** 2)
    s.plots[k(30)] = sprout('bizarre-tulip', 1)
    expect(rateOf(s, k(8))).toBeCloseTo(plain * 1.25 ** 2)
    s.plots[k(30)] = sprout('dog-rose', 1)
    expect(rateOf(s, k(8))).toBeCloseTo(plain * 1.25 ** 3)
  })
  test('eager buds make smaller buds', () => {
    const s = begun()
    const before = budSize(s, sprout('crown-daisy', 1))
    s.ranks['eager-buds'] = 9
    expect(budSize(s, sprout('crown-daisy', 1))).toBeLessThan(before / 2)
  })
  test('pollen is never lost to a crowded air', () => {
    const s = planted({ 8: 'common-daisy' })
    s.nextWild = 1e9
    s.puffs = Array.from({ length: MOST_PUFFS }, (_, n) => ({ ...puff(4, 4, 1), id: 5000 + n }))
    s.plots[k(8)]!.since = 16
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

describe('the comb in four parts', () => {
  test('every cell has a name and an icon of its own', () => {
    expect(new Set(CELLS.map((c) => c.name)).size).toBe(CELLS.length)
    const looks = CELLS.map((c) => (CELL_ICONS[c.id] ? JSON.stringify(CELL_ICONS[c.id]) : c.skill === 'species' ? `bee ${c.n}` : `flower ${cellFlower(c)}`))
    expect(looks.every((x) => !x.includes('undefined'))).toBe(true)
    expect(new Set(looks).size).toBe(CELLS.length)
  })
  test('each part grows from the hive on its own', () => {
    for (const c of CELLS) {
      const before = cell(c.from)
      if (before) expect(skill(before.skill).section, c.id).toBe(skill(c.skill).section)
    }
  })
})
