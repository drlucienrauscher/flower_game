import { BUD_WAIT, PUFF_EVERY, RAIN_SECONDS, RAIN_TIMES, SUN_SHINE, TWISTER_SECONDS, BEAT, ROUND, BUZZ_POWER, BUZZ_SECONDS, BUZZ_WINDOW } from './skills'
import { describe, expect, test } from 'vitest'
import {
  HIVE, DOOR, gate, MOST_PUFFS, CHIME_GAP, HUM_SECONDS, hiveTimes, airEdges, recentRates, kindOf, pulse, wander, usePower, SIDE, giftOf, beAway, sitsFor, beesOf, boostOf, budSize, queenOf, gardenRate, isOpen, learn,
  rowCol, newGarden, nextKind, buzz, beatGap, strengthOf, openBud, openCells, paidFor, plantFirst, rateOf, sprout, step, shimmerHand, sweep, valueOf, cometBurns, CLOCK_GROWS, shimmerShows, type Garden, type News, type Puff, powerAt, streamWay, SEED_FAR,
} from './garden'
import { formatDuration, formatNumber, formatTimes } from './format'
import { FAMILIES, POWER_KIND, SPECIES, familyOf, hasPower, speciesIn, type FamilyId, type SpeciesId } from './species'
import { COLOUR_TIMES, SILVER_TIMES, SPECIALS, SPECIAL_GAP, GOLD_TIMES, colourShares, SPARK_JUMPS, SHIMMER_HAND, SHIMMER_STEP, SHIMMER_SECONDS, SHIMMER_CROSSES, SHIMMER_TIMES, BURST_SECONDS, POWER_EVERY, RING_WAKES, CELLS, CHASE_FULL, FINDS, KIN_HUSH, FAMILY_STEP, KIND_TIMES, BEE_TIMES, NATURE_TIMES, GIFT, GREATS, ALL_GREATS, LOOP, COMES, queenAt, MASON_LOAD, ORCHID_KIN, SELF_SHARE, PETRICHOR, priceOf, inSight, SKILLS, cell, cellBefore, cellFlower, levelOf, ranksFromShop, skill, waitsFor, familiesInOrder, greatClimb, keptRanks, withRoots, type SkillId } from './skills'
import { CELL_ICONS } from './skillIcons'
import { suits } from './layout'
import { rarityOf } from './rarity'
import { alive, bladesAt, land, lateAt, tend, wakeFor, wakeOf } from './wake'
import { answer, callerOf, catchNight, nightShows, type CallerKind } from './callers'

/** The same chances every time. */
function dice(seed = 1) {
  let z = seed * 7919
  return () => (z = (z * 16807) % 2147483647) / 2147483647
}
/** Patches are numbered here as in a garden 7 wide, in the middle of the largest one. */
const k = (at: number) => (Math.floor(at / 7) + 1) * SIDE + (at % 7) + 1
/** Where the first daisy stands. */
const HOME = HIVE - 1
/** A new garden with its first daisy in bloom. */
/** These bees bought (at least as many of each), and out of the hive at once. */
const ROLES = ['gatherers', 'pollinators', 'scouts'] as const
function withBees(s: Garden, wants: Partial<Record<(typeof ROLES)[number], number>>) {
  for (const r of ROLES) {
    let n = 0
    while ((wants[r] ?? 0) > levelOf(r, n)) n++
    if (n) s.ranks[r] = n
  }
  step(s, 0.01, dice())
  // They have flown in already.
  for (const b of [...s.bees, ...s.pollinators, ...s.scouts]) Object.assign(b, DOOR)
  for (const b of s.scouts) Object.assign(b, { doing: 'home', t: 1 })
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

describe('flowers', () => {
  test('every species is in one family, the families in order, each with one kind of every rarity, from common to legendary', () => {
    expect(new Set(SPECIES.map((s) => s.id)).size).toBe(SPECIES.length)
    expect([...new Set(SPECIES.map((s) => s.family))]).toEqual(FAMILIES.map((f) => f.id))
    for (const f of FAMILIES) {
      expect(speciesIn(f.id).map((s) => rarityOf(s.id).name)).toEqual(['Common', 'Rare', 'Epic', 'Legendary'])
    }
  })
  test('each kind is worth more than the one before, and each family more than the one found before it, whichever that was', () => {
    const s = newGarden()
    s.codex = ['common-daisy', speciesIn('orchid')[0].id, speciesIn('tulip')[0].id]
    const first = (f: FamilyId) => valueOf(s, speciesIn(f)[0].id)
    expect([first('daisy'), first('orchid'), first('tulip')]).toEqual([1, FAMILY_STEP, FAMILY_STEP ** 2])
    for (const f of FAMILIES) speciesIn(f.id).forEach((x, n, all) => n && expect(valueOf(s, x.id), x.id).toBeGreaterThan(valueOf(s, all[n - 1].id)))
    // The finest daisy gives as much as the finest of the strongest family.
    expect(valueOf(s, speciesIn('daisy').at(-1)!.id)).toBe(FAMILY_STEP ** 2 * KIND_TIMES[3])
    expect(valueOf(s, speciesIn('tulip').at(-1)!.id)).toBe(FAMILY_STEP ** 2 * KIND_TIMES[3])
  })
})

describe('the garden', () => {
  test('starts bare: one daisy seed blows in and waits, and it is the first find and the only seed', () => {
    const s = newGarden()
    run(s, 60)
    expect(s.plots.filter(Boolean)).toEqual([])
    // It circles the hive.
    expect(Math.hypot(s.seed!.x - SIDE / 2, s.seed!.y - SIDE / 2)).toBeCloseTo(1.2, 1)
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
    s.puffs = [{ ...puff(1, 1), by: (p.id ??= 1 + at) }]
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
      expect(s.plots.filter((p) => p?.species === 'common-daisy')).toHaveLength(n)
    }
    expect(s.unseen).toEqual([])
    s.puffs = []
    s.plots[HOME]!.bud = 'common-daisy'
    expect(openBud(s, HOME, [], dice())).toBe(true)
    expect(s.plots.filter(Boolean)).toHaveLength(8)
    expect(s.puffs.length).toBeGreaterThan(2)
  })
  test('a new kind springs up on a free patch by itself, and is found', () => {
    const s = budded({ 8: ['common-daisy', 'red-tulip'] })
    const news: News[] = []
    expect(openBud(s, k(8), news, dice())).toBe(true)
    const at = s.plots.findIndex((p) => p?.species === 'red-tulip')
    expect(isOpen(s, at)).toBe(true)
    expect(s.plots[k(8)]!.species).toBe('common-daisy')
    expect([s.codex, s.unseen]).toEqual([['common-daisy', 'red-tulip'], ['red-tulip']])
    expect(news.map((n) => n.kind)).toEqual(['found', 'sprout', 'pop'])
  })
  test('in a full garden a bud opened by hand always takes a flower of another family near by, never the last of one', () => {
    const s = begun()
    s.ranks.land = 3
    s.plots.forEach((_, i) => (s.plots[i] = isOpen(s, i) ? sprout('red-tulip', 1) : null))
    const [rose, lily] = [HIVE + 2, HIVE + 3]
    s.plots[rose] = sprout('dog-rose', 1)
    s.plots[lily] = sprout('madonna-lily', 1)
    for (let n = 2; n < 12; n++) {
      s.plots[rose]!.bud = 'dog-rose'
      s.calm = 0
      const news: News[] = []
      expect(openBud(s, rose, news, dice(n))).toBe(true)
      const to = news.find((x) => x.kind === 'sprout') as Extract<News, { kind: 'sprout' }>
      expect(to.over).toBe('red-tulip')
      expect(Math.max(Math.abs(rowCol(to.at)[0] - rowCol(rose)[0]), Math.abs(rowCol(to.at)[1] - rowCol(rose)[1]))).toBeLessThanOrEqual(SEED_FAR)
      expect(s.plots.filter((p) => p && familyOf(p.species) === 'rose')).toHaveLength(n)
      expect(s.plots[lily]?.species).toBe('madonna-lily')
      for (const p of s.plots) if (p) p.grown = 1
    }
    // The next has to wait a little: until then a bud gives only its pollen.
    s.plots[rose]!.bud = 'dog-rose'
    const news: News[] = []
    expect(openBud(s, rose, news, dice())).toBe(true)
    expect(news.map((x) => x.kind)).toEqual(['pop'])
  })
  test('left to itself a garden evens out its families and spreads each of them', () => {
    const s = begun()
    Object.assign(s.ranks, { land: 3, 'ripe-buds': 1 })
    s.codex = FAMILIES.map((f) => speciesIn(f.id)[0].id)
    const open = s.plots.map((_, i) => i).filter((i) => isOpen(s, i))
    // Each family in a block of its own, most of them small.
    open.forEach((i, n) => (s.plots[i] = sprout(speciesIn(FAMILIES[n < 50 ? 0 : 1 + ((n - 50) % 6)].id)[0].id, 1)))
    const rng = dice(3)
    for (let t = 0; t < 900; t += 0.5) {
      const p = s.plots[Math.floor(rng() * s.plots.length)]
      if (p && p.grown >= 1) p.bud = p.species
      step(s, 0.5, rng)
    }
    const many = FAMILIES.map((f) => s.plots.filter((p) => p && familyOf(p.species) === f.id).length)
    expect(many.reduce((a, b) => a + b)).toBe(80)
    expect(Math.min(...many)).toBeGreaterThanOrEqual(5)
    expect(Math.max(...many)).toBeLessThanOrEqual(22)
  })
  test('a flower can hold its ground against a seed thrown by a bud that opened by itself', () => {
    let [held, taken] = [0, 0]
    for (let n = 0; n < 200; n++) {
      const s = begun()
      s.ranks.land = 3
      s.plots.forEach((_, i) => (s.plots[i] = isOpen(s, i) ? sprout(i % 2 ? 'common-daisy' : 'red-tulip', 1) : null))
      const before = s.plots.map((p) => p?.species)
      s.plots[20]!.bud = 'red-tulip'
      const news: News[] = []
      openBud(s, 20, news, dice(n), false)
      const to = news.find((x) => x.kind === 'held')
      if (to?.kind === 'held') {
        held++
        expect(s.plots[to.at]?.species).toBe(before[to.at])
      } else if (news.some((x) => x.kind === 'sprout')) taken++
    }
    expect(held).toBeGreaterThan(0)
    expect(taken).toBeGreaterThan(0)
  })
  test('lilies and roses like to stand apart, bells two or three to a column', () => {
    const at = (r: number, c: number) => r * SIDE + c
    const now = (f: FamilyId, ...spots: number[]) => Array.from({ length: SIDE * SIDE }, (_, i) => (spots.includes(i) ? f : undefined))
    expect(suits(now('lily', at(2, 2)), 'lily', at(2, 6))).toBeGreaterThan(suits(now('lily', at(2, 2)), 'lily', at(2, 3)))
    expect(suits(now('rose', at(2, 1)), 'rose', at(5, 3))).toBeGreaterThan(suits(now('rose', at(2, 1)), 'rose', at(2, 3)))
    const bells = [0, 1, 2, 3, 4].map((n) => suits(now('bell', ...[0, 2, 4, 6].slice(0, n).map((r) => at(r, 2))), 'bell', at(8, 2)))
    expect(bells[2]).toBeGreaterThan(bells[0])
    expect(bells[2]).toBeGreaterThan(bells[4])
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
  test('a garden opened again has the same prices: the great upgrades keep the order they were bought in', () => {
    const s = begun()
    s.pollen = Infinity
    s.codex = SPECIES.map((x) => x.id)
    for (const id of ['cross-rose', 'gusts', 'cross-tulip', 'pollinators']) Object.assign(s.ranks, { [id]: 1 })
    const prices = (r: Garden['ranks']) => CELLS.map((c) => priceOf(r, c))
    const again = withRoots(keptRanks(JSON.parse(JSON.stringify(s.ranks))))
    expect(prices(again)).toEqual(prices(s.ranks))
    // Mixed up by an older version, the families go back to the order they were found in.
    const mixed = { 'cross-tulip': 1, 'cross-rose': 1, gusts: 2 }
    expect(Object.entries(familiesInOrder(mixed, ['daisy', 'rose', 'tulip']))).toEqual([['cross-rose', 1], ['cross-tulip', 1], ['gusts', 2]])
  })
  test('a bought cell remembers what was paid for it, however much the prices climb after', () => {
    const s = begun()
    s.codex = SPECIES.map((x) => x.id)
    s.pollen = Infinity
    const paid: Record<string, number> = {}
    for (let open = openCells(s); open.length; open = openCells(s)) {
      // What the card of a great upgrade says of the others comes true.
      const climb = greatClimb(s.ranks)
      const others = () => CELLS.filter((c) => c.great && !s.ranks[c.skill]).map((c) => priceOf(s.ranks, c))
      if (open[0].great) {
        expect(new Set(others())).toEqual(new Set([climb?.[0] ?? others()[0]]))
        const q = { ...s.ranks, [open[0].skill]: 1 }
        for (const c of CELLS) if (c.great && !q[c.skill]) expect(priceOf(q, c)).toBe(climb![1])
      }
      paid[open[0].id] = priceOf(s.ranks, open[0])
      learn(s, open[0].id)
    }
    expect(s.paid).toEqual(paid)
    // A garden from before prices were noted works them out: each great upgrade by its turn.
    delete s.paid
    for (const c of CELLS) if (c.great) expect(paidFor(s, c), c.id).toBe(paid[c.id])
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
    // Each bud turns its flower into the next kind only, though all are bought; the last stays what it is.
    for (const f of FAMILIES) {
      const p = s.plots[k(FAMILIES.indexOf(f))]!
      const kinds = speciesIn(f.id).map((x) => x.id)
      for (const next of [...kinds.slice(1), kinds.at(-1)!]) {
        p.bud = p.species
        const news: News[] = []
        openBud(s, k(FAMILIES.indexOf(f)), news, dice())
        expect(p.species).toBe(next)
        // Its seed is no further on than the flower itself.
        for (const n of news) if (n.kind === 'sprout') expect(s.plots[n.at]!.species).toBe(next)
      }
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
  test("on the garden's beat one family's flowers all use their power together, the families in turn", () => {
    const daisies = Array.from({ length: 4 }, (_, k): [number, number, SpeciesId] => [k * 2, 0, 'common-daisy'])
    const tulips = Array.from({ length: 3 }, (_, k): [number, number, SpeciesId] => [k * 2, 8, 'red-tulip'])
    const s = grand([...daisies, ...tulips])
    s.ranks.pollen = 1
    const moments = new Map<number, string[]>()
    for (let k = 0; k * 0.05 < 4 * BEAT * 1.5 + 0.1; k++) {
      const news: News[] = []
      step(s, 0.05, dice(), news)
      for (const n of news) if (n.kind === 'power') moments.set(k, [...(moments.get(k) ?? []), n.family])
    }
    const at = [...moments.keys()]
    // Two families: a beat every half of the round, each moment all of one family, and the two take turns.
    expect(beatGap(s)).toBe(ROUND / 2)
    expect([...moments.values()]).toEqual([['daisy', 'daisy', 'daisy', 'daisy'], ['tulip', 'tulip', 'tulip'], ['daisy', 'daisy', 'daisy', 'daisy']].concat(at.length > 3 ? [['tulip', 'tulip', 'tulip']] : []).slice(0, at.length))
    expect((at[1] - at[0]) * 0.05).toBeCloseTo(ROUND / 2, 1)
    // The rarer it comes, the harder it wakes: each comes once a round, against how often its kind once did.
    expect(strengthOf(s, 'daisy')).toBeCloseTo(ROUND / POWER_EVERY.daisy[POWER_KIND])
  })
  test('a woken flower lights up, and its next puff carries a burst of its pollen', () => {
    const s = grand([[2, 2, 'common-daisy'], [2, 3, 'common-daisy']])
    s.ranks.pollen = 1
    const news: News[] = []
    // The beat comes: both daisies go off, and each ring gets to the other half a second later.
    s.beat = 0.05
    s.puffs = []
    for (let t = 0; t < 0.65; t += 0.05) step(s, 0.05, dice(), news)
    expect(s.plots[at(2, 3)]!.woke).toBeDefined()
    s.plots[at(2, 3)]!.since = 1e3
    step(s, 0.05, dice(), news)
    const burst = s.puffs.filter((p) => p.by === s.plots[at(2, 3)]!.id).reduce((n, p) => n + p.worth, 0)
    expect(burst).toBeGreaterThanOrEqual(rateOf(s, at(2, 3)) * BURST_SECONDS * strengthOf(s, 'daisy'))
  })
  test("a daisy's round ring, a tulip's diagonals and an iris's rays go out, further with each cell of their spread", () => {
    const flowers: [number, number, SpeciesId][] = [[4, 4, 'common-daisy'], [3, 3, 'common-daisy'], [2, 6, 'common-daisy'], [1, 1, 'common-daisy'], [4, 7, 'common-daisy'], [4, 1, 'common-daisy'], [0, 4, 'common-daisy']]
    const woke = (f: FamilyId, spread: number) => {
      const s = grand(flowers)
      s.plots[at(4, 4)] = sprout(speciesIn(f)[POWER_KIND].id, 1)
      s.ranks[`spread-${f}` as SkillId] = spread
      const news: News[] = []
      pulse(s, f, at(4, 4), news)
      const n = news[0] as Extract<News, { kind: 'power' }>
      return n.woke.map((x, k) => [x, n.delays![k]])
    }
    // A round ring: eight flowers, then twenty, thirty-six and sixty.
    const ring = (spread: number) => {
      const s = grand(Array.from({ length: SIDE * SIDE }, (_, i): [number, number, SpeciesId] => [Math.floor(i / SIDE), i % SIDE, 'common-daisy']).filter(([r, c]) => r * SIDE + c !== HIVE))
      s.ranks['spread-daisy'] = spread
      const news: News[] = []
      pulse(s, 'daisy', at(4, 4), news)
      return (news[0] as Extract<News, { kind: 'power' }>).woke
    }
    expect([0, 1, 2, 3].map((n) => ring(n).length)).toEqual(RING_WAKES)
    expect(ring(0)).toContain(at(3, 3))
    expect([ring(1).includes(at(2, 3)), ring(1).includes(at(2, 2))]).toEqual([true, false])
    // It gets to the near ones first.
    const times = woke('daisy', 3).map(([, t]) => t)
    expect(times).toEqual([...times].sort((a, b) => a - b))
    // Tulips only along the diagonals, irises only straight; at the last cell, right across the garden.
    expect(woke('tulip', 2)).toEqual([[at(3, 3), 1], [at(2, 6), 2], [at(1, 1), 3]])
    expect(woke('iris', 2).sort()).toEqual([[at(4, 1), 3], [at(4, 7), 3]].sort())
    expect(woke('iris', 3).sort()).toEqual([[at(0, 4), 4], [at(4, 1), 3], [at(4, 7), 3]].sort())
    // The flowers wake as the pulse gets to them.
    const s = grand(flowers)
    s.ranks['spread-daisy'] = 3
    s.ranks.pollen = 1
    pulse(s, 'daisy', at(4, 4))
    run(s, 0.9)
    expect(s.plots[at(3, 3)]!.woke).toBeDefined()
    expect(s.plots[at(1, 1)]!.woke).toBeUndefined()
    run(s, 1.5)
    expect(s.plots[at(1, 1)]!.woke).toBeDefined()
  })
  test("an orchid's sparks wander off, waking the flowers they pass, and the flower where one stops uses its power", () => {
    const s = grand([[4, 4, 'flying-duck-orchid'], [2, 5, 'red-tulip'], [0, 5, 'common-daisy'], [1, 4, 'red-tulip']])
    s.ranks.pollen = 1
    Object.assign(s.powers, { daisy: -Infinity, tulip: -Infinity })
    // With chance always picking the first way it may go: off east, then up; never straight back.
    const news: News[] = []
    wander(s, at(4, 4), () => 0, news)
    const n = news[0] as Extract<News, { kind: 'power' }>
    expect(n.paths!.map((p) => p.path)).toEqual([[at(4, 4), at(4, 5), at(3, 5), at(2, 5), at(1, 5), at(0, 5)]])
    expect(n.woke).toEqual([at(2, 5), at(0, 5)])
    // It stops on a daisy, whose rings go out once the spark is there.
    const later: News[] = []
    for (let t = 0; t < 2.5; t += 0.05) step(s, 0.05, () => 0, later)
    expect(later.some((m) => m.kind === 'power' && m.family === 'daisy' && m.from === at(0, 5))).toBe(true)
    expect(s.plots[at(1, 4)]!.woke).toBeDefined()
    // A longer walk stops where the garden ends; more sparks go off each their own way, and split.
    s.ranks['spread-orchid'] = 3
    s.ranks['sparks-orchid'] = 2
    const more: News[] = []
    wander(s, at(4, 4), () => 0, more)
    const m = more[0] as Extract<News, { kind: 'power' }>
    expect(m.paths![0].path.at(-1)).toBe(at(0, 5))
    expect(new Set(m.paths!.map((p) => p.path[1])).size).toBe(4)
    s.ranks['split-orchid'] = 3
    const split: News[] = []
    wander(s, at(4, 4), dice(), split)
    expect((split[0] as Extract<News, { kind: 'power' }>).paths!.length).toBeGreaterThan(4)
  })
  test('rose petals blow east, waking three flowers', () => {
    const s = grand([[4, 1, 'dog-rose'], ...[2, 3, 4, 5].map((c): [number, number, SpeciesId] => [4, c, 'common-daisy'])])
    Object.assign(s.powers, { daisy: -Infinity })
    expect(woken(s, 'rose', POWER_EVERY.rose[POWER_KIND] + 0.2)).toEqual([[2, 3, 4].map((c) => at(4, c))])
  })
  test('a stream runs from a lily to the nearest other, waking what it crosses; more streams reach more lilies', () => {
    const ring = [[1, 1], [1, 5], [7, 1], [1, 8], [8, 8]] as const
    const garden = (spread: number) => {
      const s = grand([...ring.map(([r, c]): [number, number, SpeciesId] => [r, c, 'madonna-lily']), ...[[1, 2], [1, 3], [1, 4], [4, 1], [5, 2], [1, 7]].map(([r, c]): [number, number, SpeciesId] => [r, c, 'common-daisy'])])
      s.ranks['spread-lily'] = spread
      return s
    }
    const wakes = (spread: number) => {
      const news: News[] = []
      powerAt(garden(spread), at(1, 1), dice(), news)
      return news.flatMap((n) => (n.kind === 'power' ? n.woke : [])).sort((a, b) => a - b)
    }
    expect(wakes(0)).toEqual([at(1, 2), at(1, 3), at(1, 4)])
    expect(wakes(1)).toEqual([at(1, 2), at(1, 3), at(1, 4), at(4, 1)])
    // The third lies past the first: its stream runs on through it.
    expect(wakes(2)).toEqual([at(1, 2), at(1, 3), at(1, 4), at(1, 7), at(4, 1)])
  })
  test('a lily on its own, or beside another, wakes nothing', () => {
    const alone = grand([[2, 2, 'madonna-lily'], [2, 3, 'common-daisy']])
    const beside = grand([[2, 2, 'madonna-lily'], [2, 3, 'madonna-lily'], [2, 4, 'common-daisy']])
    for (const s of [alone, beside]) {
      const news: News[] = []
      powerAt(s, at(2, 2), dice(), news)
      expect(news.flatMap((n) => (n.kind === 'power' ? n.woke : []))).toEqual([])
    }
  })
  test('water runs the same way there as back, a patch at a time', () => {
    for (const [a, b] of [[at(0, 0), at(3, 7)], [at(6, 2), at(1, 4)], [at(5, 5), at(5, 0)]]) {
      const way = streamWay(a, b)
      expect(streamWay(b, a)).toEqual([...way].reverse())
      way.slice(1).forEach((x, k) => expect(Math.abs(Math.floor(x / SIDE) - Math.floor(way[k] / SIDE)) + Math.abs((x % SIDE) - (way[k] % SIDE))).toBe(1))
    }
  })
  test('the codex keeps every kind of pollen caught, by its colour or by what is special to it', () => {
    const s = grand([[2, 2, 'snowdrop']])
    s.puffs = [
      { id: 1, kind: 'flower', hue: 4, x: 2.5, y: 2.5, vx: 0, vy: 0, age: 1, sway: 0, worth: 1 },
      { id: 2, kind: 'swift', x: 2.5, y: 2.6, vx: 0, vy: 0, age: 1, sway: 0, worth: 1 },
      { id: 3, kind: 'bit', x: 2.5, y: 2.4, vx: 0, vy: 0, age: 1, sway: 0, worth: 1 },
    ]
    sweep(s, 2.5, 2.5)
    expect(s.pollens).toEqual(['blue', 'swift', 'yellow'])
  })
  test("the bells' song plays their columns from east to west, one chord a column, and wakes the column", () => {
    const s = grand([[1, 6, 'snowdrop'], [5, 6, 'snowdrop'], [3, 2, 'snowdrop'], [7, 6, 'common-daisy'], [0, 2, 'common-daisy'], [3, 4, 'common-daisy']])
    Object.assign(s.powers, { daisy: -Infinity })
    const rings: { at: number; woke: number[]; beat: number; chord?: number[] }[] = []
    for (let k = 0; k * 0.05 < beatGap(s) + 9 * CHIME_GAP + 0.2; k++) {
      const news: News[] = []
      step(s, 0.05, dice(), news)
      for (const n of news) if (n.kind === 'power' && n.family === 'bell') rings.push({ at: n.from, woke: n.woke, beat: k, chord: n.chord })
    }
    expect(rings.map((n) => n.at)).toEqual([at(1, 6), at(5, 6), at(3, 2)])
    expect(rings.map((n) => n.woke)).toEqual([[at(7, 6)], [], [at(0, 2)]])
    // A chord of the column's two bells, then, a beat on (columns with no bell are left out), the next.
    expect(rings.map((n) => n.chord)).toEqual([[1, 5], undefined, [3]])
    expect(rings[1].beat).toBe(rings[0].beat)
    expect((rings[2].beat - rings[0].beat) * 0.05).toBeCloseTo(CHIME_GAP, 1)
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
  test('a bumblebee keeps her flower boosted only while she sits on it; a click on her shakes its pollen out', () => {
    const s = planted({ 23: 'common-daisy', 22: 'red-tulip' })
    s.ranks.pollinators = 1
    const b: Garden['pollinators'][number] = { x: (k(23) % SIDE) + 0.5, y: Math.floor(k(23) / SIDE) + 0.07, at: k(23), last: -1, sits: 5, rest: 0, left: false }
    s.pollinators = [b]
    step(s, 0.1, dice())
    expect([23, 22].map((i) => boostOf(s.plots[k(i)]!))).toEqual([2, 1])
    // A click beside her misses; on her, she buzzes and the flower gives a second of its pollen, boost and all.
    expect(buzz(s, b.x + 1, b.y)).toBe(false)
    const before = s.pollen
    const news: News[] = []
    expect(buzz(s, b.x, b.y, dice(), news)).toBe(true)
    expect(s.pollen - before).toBeCloseTo(rateOf(s, k(23)) * BUZZ_SECONDS * 2 * hiveTimes(s))
    expect(news.map((n) => n.kind)).toEqual(['buzzed'])
    // With the buzz cells, every so many clicks the flower uses its power too.
    s.plots[k(23)] = { ...sprout(speciesIn('daisy')[POWER_KIND].id, 1), glow: 1, lift: 1 }
    s.ranks.buzz = 1
    const powers = () => {
      const got: News[] = []
      for (let n = 0; n < 10; n++) buzz(s, b.x, b.y, dice(), got)
      return got.filter((n) => n.kind === 'buzzed' && n.power).length
    }
    b.buzzed = 0
    expect(powers()).toBe(10 / BUZZ_POWER[1])
    s.ranks['deep-buzz'] = 2
    expect(powers()).toBe(10)
    // Her buzz lasts its seconds from the first click, however long she meant to sit; then she flies on, and the boost is gone.
    expect(b.sits).toBeGreaterThan(BUZZ_WINDOW)
    run(s, BUZZ_WINDOW + 0.2)
    expect([b.last, b.at === k(23)]).toEqual([k(23), false])
    expect(buzz(s, b.x, b.y)).toBe(false)
    s.pollinators[0].rest = 1e9
    run(s, 1)
    expect(boostOf(s.plots[k(23)]!)).toBe(1)
  })
  test("honeybees fly at one pace, and pollen within their reach leaps to them; pollinators stay longer with long visits", () => {
    const flown = (ranks: Garden['ranks'], beside = true) => {
      const s = withBees(begun(), { gatherers: 1 })
      Object.assign(s.ranks, ranks)
      s.nextWild = 1e9
      s.puffs = []
      const b = s.bees[0]
      Object.assign(b, { rest: 0, x: 2.6, y: 4, to: 900 })
      // One puff far off she flies to, one beside her path.
      s.puffs.push({ id: 900, kind: 'flower', x: 6.2, y: 4, vx: 0, vy: 0, worth: 1, age: 1, sway: 0 })
      if (beside) s.puffs.push({ id: 901, kind: 'flower', x: 3.1, y: 4.5, vx: 0, vy: 0, worth: 1, age: 1, sway: 0 })
      const from = { x: b.x, y: b.y }
      for (let n = 0; n < 5; n++) step(s, 0.1, dice())
      return { flew: Math.hypot(b.x - from.x, b.y - from.y), took: b.full }
    }
    expect(flown({ wings: 4 }, false).flew).toBeCloseTo(flown({}, false).flew)
    expect(flown({}).took).toBe(0)
    expect(flown({ wings: 4 }).took).toBe(1)
    const s = begun()
    expect(sitsFor(s)).toBe(10)
    s.ranks['long-visit'] = 2
    expect(sitsFor(s)).toBe(20)
  })
  /** Runs until a bee of this kind calls. */
  const untilCall = (s: Garden, kind: CallerKind, news: News[] = []) => {
    for (let n = 0; n < 3000 && s.call?.kind !== kind; n++) step(s, 0.1, dice(n + 1), news)
    expect(s.call?.kind).toBe(kind)
    return callerOf(s)!
  }
  test('carpenter bees fly off to the left, come home and hum about the garden; the more one is clicked, the more it gives', () => {
    const s = withBees(planted({ 23: 'common-daisy', 25: 'red-tulip' }), { scouts: 1 })
    s.nextWild = 1e9
    s.ranks['scout-gold'] = 1
    const b = s.scouts[0]
    for (let n = 0; n < 200 && b.doing !== 'out'; n++) step(s, 0.1, dice(n + 1))
    expect(b.tx).toBeLessThan(airEdges(s)[0])
    untilCall(s, 'carpenter')
    const from = { x: b.x, y: b.y }
    run(s, 1)
    expect(Math.hypot(b.x - from.x, b.y - from.y)).toBeGreaterThan(0.3)
    expect(giftOf(s)).toBeCloseTo(Math.max(s.income, gardenRate(s) * hiveTimes(s)) * GIFT[0])
    expect(answer(s, b.x + 2, b.y)).toBe(false)
    const news: News[] = []
    s.puffs = []
    for (let k = 1; k <= CHASE_FULL; k++) {
      expect(answer(s, b.x, b.y, dice(k), news)).toBe(true)
      // Too fast a click does not count, and one just beside her is still hers.
      if (k === 1) {
        answer(s, b.x, b.y, dice(k), news)
        expect(answer(s, b.x + 1, b.y, dice(k), news)).toBe(true)
        expect(s.call!.hits).toBe(1)
      }
      step(s, 0.2, dice(k), news)
    }
    expect(news.filter((n) => n.kind === 'chased')).toHaveLength(CHASE_FULL)
    // There is no end to the chase but losing her: she has sped up, and goes on until no click comes for a while.
    expect(b.doing).toBe('call')
    const at = { x: b.x, y: b.y }
    step(s, 0.2, dice(), news)
    expect(Math.hypot(b.x - at.x, b.y - at.y)).toBeGreaterThan(0.2 * 1.5 * 0.5)
    for (let n = 0; n < 30 && b.doing === 'call'; n++) step(s, 0.1, dice(n + 1), news)
    expect(b.doing).toBe('buzz')
    expect(b.share).toBe(1)
    const all = news.find((n) => n.kind === 'buzz')!.pollen
    expect(all).toBeGreaterThan(2 * giftOf(s))
    expect(s.puffs.filter((p) => p.kind === 'golden')).toHaveLength(FINDS[1])
    run(s, HUM_SECONDS + 0.2)
    expect(['in', 'home']).toContain(b.doing)
    // She has dropped it all over the garden: the hand catches some, and what is left goes home by itself.
    const one = s.drops![0]
    const had = s.pollen
    expect(sweep(s, one.x, one.y).dropped).toContain(one)
    expect(s.pollen).toBeGreaterThanOrEqual(had + one.worth)
    for (let n = 0; n < 120 && s.drops!.length; n++) step(s, 0.1, dice(n + 1), news)
    expect(s.drops).toHaveLength(0)
    expect(recentRates(s).scouts).toBeGreaterThan(0)
  })
  test('a short chase ends when its time is up, with a hum as great as the clicks it had', () => {
    const s = withBees(planted({ 23: 'common-daisy' }), { scouts: 1 })
    const b = untilCall(s, 'carpenter') as Garden['scouts'][number]
    const news: News[] = []
    for (let k = 0; k < 6; k++) {
      answer(s, b.x, b.y, dice(k + 1), news)
      step(s, 0.2, dice(k + 1), news)
    }
    for (let n = 0; n < 120 && b.doing === 'call'; n++) step(s, 0.1, dice(n + 1), news)
    expect(b.doing).toBe('buzz')
    expect(b.share).toBeCloseTo(6 / CHASE_FULL)
  })
  test('unclicked, a carpenter bee goes home, until it can hum by itself', () => {
    const s = withBees(planted({ 23: 'common-daisy' }), { scouts: 1 })
    const b = untilCall(s, 'carpenter')
    const news: News[] = []
    run(s, 11, dice(), news)
    expect(news.some((n) => n.kind === 'unheard')).toBe(true)
    expect(b.doing).not.toBe('buzz')
    s.ranks['scout-self'] = 1
    const again = untilCall(s, 'carpenter') as Garden['scouts'][number]
    for (let n = 0; n < 110 && again.doing === 'call'; n++) step(s, 0.1, dice(n + 1))
    expect(again.doing).toBe('buzz')
    expect(again.share).toBe(SELF_SHARE)
  })
  test('an orchid bee calls on a flower with a power; clicked, it numbers that flower and its nearest kin, to be clicked in order', () => {
    const s = planted({ 1: 'common-daisy', 8: speciesIn('tulip')[POWER_KIND].id, 11: speciesIn('tulip')[POWER_KIND].id, 40: speciesIn('tulip')[POWER_KIND].id })
    Object.assign(s.ranks, { 'kind-tulip': POWER_KIND, 'orchid-bees': 1 })
    s.powers.tulip = -1e9
    s.nextWild = 1e9
    const b = untilCall(s, 'orchid')
    expect(familyOf(s.plots[s.orchids[0].at]!.species)).toBe('tulip')
    const sits = s.orchids[0].at
    expect(answer(s, b.x, b.y)).toBe(true)
    const kin = s.bouquet!.kin
    expect(kin).toHaveLength(ORCHID_KIN[0])
    expect(kin[0]).toBe(sits)
    const head = (at: number) => [(at % 9) + 0.5, Math.floor(at / 9) + 0.4] as const
    const news: News[] = []
    // A click beside them is not for the bouquet; the flower whose turn it is uses its power.
    expect(answer(s, 0.1, 8.9, dice(), news)).toBe(false)
    expect(answer(s, ...head(kin[0]), dice(), news)).toBe(true)
    run(s, 0.2, dice(), news)
    expect(news.filter((n) => n.kind === 'power')).toHaveLength(1)
    expect(answer(s, ...head(kin[1]), dice(), news)).toBe(true)
    run(s, 0.2, dice(), news)
    expect(news.filter((n) => n.kind === 'power')).toHaveLength(2)
    expect(news.find((n) => n.kind === 'bunched')).toMatchObject({ done: true })
    expect(s.bouquet).toBeUndefined()
    // Out of order, or too slow, and it is over.
    const again = untilCall(s, 'orchid')
    answer(s, again.x, again.y)
    const next = s.bouquet!.kin
    expect(answer(s, ...head(next[1]), dice(), news)).toBe(true)
    expect(s.bouquet).toBeUndefined()
    expect(news.filter((n) => n.kind === 'bunched').at(-1)).toMatchObject({ done: false })
    const late = untilCall(s, 'orchid')
    answer(s, late.x, late.y)
    run(s, 3.5, dice(), news)
    expect(s.bouquet).toBeUndefined()
  })
  test('a mason bee brings special pollen the garden knows, and clicked sets off more than one', () => {
    const s = planted({ 1: 'common-daisy', 8: 'common-daisy' })
    Object.assign(s.ranks, { bloom: 1, 'mason-bees': 1 })
    s.nextWild = 1e9
    s.gaps = { bloom: 1e9 }
    const b = untilCall(s, 'mason')
    expect(s.masons[0].holds).toBe('bloom')
    const news: News[] = []
    expect(answer(s, b.x, b.y, dice(), news)).toBe(true)
    expect(news.filter((n) => n.kind === 'bloom')).toHaveLength(MASON_LOAD[0])
    expect(s.masons[0].doing).toBe('seek')
  })
  test('only one bee calls at a time, and none while the garden shimmers', () => {
    const s = planted({ 1: speciesIn('tulip')[POWER_KIND].id, 8: speciesIn('tulip')[POWER_KIND].id, 20: 'common-daisy' })
    Object.assign(s.ranks, { 'kind-tulip': POWER_KIND, bloom: 1, 'orchid-bees': 3, 'mason-bees': 2, scouts: 3, 'scout-trips': 2 })
    for (let n = 0; n < 3000; n++) {
      step(s, 0.1, dice(n + 1))
      const all = [...s.scouts, ...s.orchids, ...s.masons].filter((b) => b.doing === 'call')
      expect(all.length).toBe(s.call ? 1 : 0)
    }
    run(s, 12)
    delete s.call
    for (const b of [...s.scouts, ...s.orchids, ...s.masons]) if (b.doing === 'call') b.doing = 'wait'
    s.shimmer = 30
    for (let n = 0; n < 100; n++) {
      step(s, 0.1, dice(n + 1))
      expect(s.call).toBeUndefined()
    }
  })
  test('emerald bees turn the pollen under them into finer colours, one further than the garden knows', () => {
    const s = begun()
    s.ranks['emerald-bees'] = 1
    s.nextWild = 1e9
    run(s, 0.1)
    const b = s.emeralds[0]
    s.puffs = [puff(b.x, b.y), puff(b.x + 1.2, b.y)]
    step(s, 0.01, dice())
    expect(s.puffs.map((p) => p.hue ?? 0)).toEqual([1, 0])
    step(s, 0.01, dice())
    // Each puff only once by the same bee.
    expect(s.puffs[0].hue).toBe(1)
  })
  test('every new kind of bee, and every great upgrade of nature, makes pollen worth more', () => {
    const s = begun()
    const caught = (hue?: number) => {
      s.puffs = [{ ...puff(1, 1, 5, 'flower'), hue }]
      return sweep(s, 1, 1).pollen
    }
    expect(caught()).toBe(5)
    s.ranks.pollinators = 1
    expect(caught()).toBeCloseTo(5 * BEE_TIMES)
    s.ranks.rain = 1
    expect(caught()).toBeCloseTo(5 * BEE_TIMES)
    expect(caught(1)).toBeCloseTo(5 * BEE_TIMES * NATURE_TIMES)
  })
  test('buds drink after a shower', () => {
    const s = planted({ 23: 'common-daisy' })
    s.ranks.petrichor = 1
    const p = s.plots[k(23)]!
    const swell = () => {
      const before = p.fill
      s.puffs = [{ ...puff(1, 1, 1, 'flower'), by: (p.id ??= 7) }]
      sweep(s, 1, 1)
      return p.fill - before
    }
    const dry = swell()
    s.weather!.wet = PETRICHOR
    expect(swell()).toBe(2 * dry)
  })
  describe('the night bees', () => {
    const night = () => {
      const s = planted({ 23: 'common-daisy' })
      Object.assign(s.ranks, { 'night-bees': 1, shimmer: 1 })
      s.nextWild = 1e9
      s.nextShimmer = 1e9
      s.puffs = [puff(1, 1, 1, 'shimmer')]
      sweep(s, 1, 1)
      return s
    }
    const show = (s: Garden, news: News[] = []) => {
      for (let n = 0; n < 50 && !s.night?.bee; n++) step(s, 0.05, dice(n + 3), news)
      return s.night!.bee!
    }
    test('keep the shimmer going for as long as each is caught, every one worth more than the last', () => {
      const s = night()
      const news: News[] = []
      for (let n = 0; n < 12; n++) {
        const b = show(s, news)
        run(s, 0.4)
        expect(catchNight(s, b.x, b.y, news)).toBe(true)
        // Long after it would have ended by itself.
        run(s, 0.1)
      }
      expect(s.time).toBeGreaterThan(SHIMMER_SECONDS[0])
      expect(s.shimmer).toBeGreaterThan(0)
      const paid = news.flatMap((n) => (n.kind === 'caughtNight' ? [n.pollen] : []))
      expect(paid).toHaveLength(12)
      for (let n = 1; n < 12; n++) expect(paid[n]).toBeGreaterThan(paid[n - 1])
      const b = show(s, news)
      expect(catchNight(s, b.x + 2, b.y, news)).toBe(false)
      run(s, 0.2, dice(), news)
      expect(s.shimmer).toBe(0)
      expect(s.nightBest).toBe(12)
      expect(news.some((n) => n.kind === 'dawn' && n.count === 12)).toBe(true)
    })
    test('one that gets away takes nothing off the shimmer', () => {
      const s = night()
      run(s, SHIMMER_SECONDS[0] - 0.2)
      expect(s.shimmer).toBeGreaterThan(0)
      run(s, 1)
      expect(s.night).toBeUndefined()
      expect(s.shimmer).toBe(0)
    })
    test('show for less and less time, but never for too little to catch', () => {
      const s = night()
      for (let n = 1; n < 60; n++) expect(nightShows(s, n)).toBeLessThanOrEqual(nightShows(s, n - 1))
      expect(nightShows(s, 60)).toBeGreaterThan(0.5)
    })
    test('gather by day', () => {
      const s = begun()
      s.ranks.gatherers = 1
      s.ranks['night-bees'] = 1
      run(s, 0.1)
      expect(s.bees).toHaveLength(3)
    })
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
  test('new bees and the queen come in from the left, and wait while the honeycomb covers the garden', () => {
    const s = planted({ 23: 'common-daisy' })
    s.nextWild = 1e9
    Object.assign(s.ranks, { gatherers: 1, pollinators: 1, scouts: 1, 'orchid-bees': 1, 'mason-bees': 1, 'emerald-bees': 1 })
    const all = () => [...s.bees, ...s.pollinators, ...s.scouts, ...s.orchids, ...s.masons, ...s.emeralds]
    gate.shut = true
    run(s, 2)
    expect(all()).toHaveLength(0)
    gate.shut = false
    step(s, 0.01, dice())
    expect(all()).toHaveLength(6)
    for (const b of all()) expect(b.x).toBeLessThan(airEdges(s)[0])
    run(s, 8)
    for (const b of all()) expect(b.x).toBeGreaterThan(airEdges(s)[0])
    s.ranks.land = 3
    s.ranks.queen = 1
    s.queen = { comes: true }
    step(s, 0.01, dice())
    expect(s.queen.flight!.x).toBeLessThan(0)
    run(s, COMES)
    expect(Math.hypot(s.queen.flight!.x - SIDE / 2, s.queen.flight!.y - SIDE / 2)).toBeLessThan(0.3)
  })
  test('every bee bought comes to the garden', () => {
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
  test('the queen flies one infinity after another, lying and standing by turns, each from the hive and back to it without a corner', () => {
    const near = (t: number) => Math.hypot(queenAt(t, 9).x, queenAt(t, 9).y)
    for (const k of [0, 1, 2, 3]) expect(near(k * LOOP)).toBeCloseTo(0)
    const span = (k: number, way: 'x' | 'y') => Math.max(...Array.from({ length: 200 }, (_, n) => Math.abs(queenAt((k + n / 200) * LOOP, 9)[way])))
    expect(span(0, 'x')).toBeGreaterThan(1.9 * span(0, 'y'))
    expect(span(1, 'y')).toBeGreaterThan(1.9 * span(1, 'x'))
    const heads = (t: number) => Math.atan2(queenAt(t + 0.01, 9).y - queenAt(t, 9).y, queenAt(t + 0.01, 9).x - queenAt(t, 9).x)
    for (let t = 0; t < 4 * LOOP; t += 0.02) {
      const turn = Math.abs(heads(t + 0.02) - heads(t))
      expect(Math.min(turn, 2 * Math.PI - turn), `${t}`).toBeLessThan(0.08)
    }
  })
  test('the queen never lands: the flowers she comes over use their powers and bloom richer, and her swarm catches pollen', () => {
    const s = withBees(planted({ 30: speciesIn('tulip')[POWER_KIND].id, 50: speciesIn('tulip')[POWER_KIND].id, 48: 'common-daisy', 32: 'common-daisy' }), {})
    s.nextWild = 1e9
    s.powers.tulip = -1e9
    s.ranks.land = 3
    run(s, 5)
    expect(queenOf(s)).toBeUndefined()
    s.ranks.queen = 1
    const news: News[] = []
    const before = s.pollen
    run(s, 2 * LOOP, dice(), news)
    expect(queenOf(s)!.flight!.t).toBeCloseTo(2 * LOOP, 0)
    expect(news.some((n) => n.kind === 'power' && n.family === 'tulip')).toBe(true)
    expect(s.plots.filter((p) => p && boostOf(p) > 1).length).toBeGreaterThan(1)
    expect(s.pollen).toBeGreaterThan(before)
    // What only the hand can catch she leaves.
    const at = queenOf(s)!.flight!
    s.puffs = [puff(at.x, at.y, 1, 'shimmer')]
    run(s, 1)
    expect(s.puffs.some((p) => p.kind === 'shimmer')).toBe(true)
  })
  test('the grand garden is nine patches wide, the hive still in its middle', () => {
    const s = begun()
    s.ranks.land = 3
    expect(s.plots.filter((_, at) => isOpen(s, at))).toHaveLength(80)
    expect(isOpen(s, 0)).toBe(true)
    expect(isOpen(s, HIVE)).toBe(false)
  })
  test("a shower makes the flowers' pollen worth more", () => {
    const dry = planted({ 23: 'common-daisy' })
    const wet = planted({ 23: 'common-daisy' })
    for (const s of [dry, wet]) {
      s.nextWild = 1e9
      s.ranks.rain = 1
    }
    dry.weather!.nextRain = 1e9
    wet.weather!.nextRain = 0.05
    run(dry, 10)
    run(wet, 10)
    expect(wet.weather!.rain).toBeGreaterThan(0)
    const worth = (s: Garden) => s.puffs.reduce((n, p) => n + p.worth, 0)
    expect(worth(wet)).toBeCloseTo(worth(dry) * RAIN_TIMES[1])
    run(wet, RAIN_SECONDS - 9)
    expect(wet.weather!.rain).toBe(0)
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
  test('a sunbeam comes down on a flower and turns the pollen in its light golden, and none further off', () => {
    const s = planted({ 10: 'common-daisy' })
    s.nextWild = 1e9
    s.ranks.sunbeam = 1
    s.weather!.nextSun = 0.05
    const [r, c] = rowCol(k(10))
    const [lo, hi] = airEdges(s)
    const far = c + 0.5 > (lo + hi) / 2 ? lo + 0.3 : hi - 0.3
    s.puffs = [puff(c + 0.5, r + 1, 5), puff(far, r + 0.5, 5)]
    for (const p of s.puffs) [p.age, p.vx, p.vy] = [-10, 0, 0]
    run(s, 0.5)
    expect(s.weather!.sun).toMatchObject({ x: c + 0.5, y: r + 0.5 })
    expect(s.puffs.map((p) => p.kind)).toEqual(['golden', 'wild'])
    run(s, SUN_SHINE[1])
    expect(s.weather!.sun).toBeUndefined()
  })
  test('the wind brings silver pollen: every puff of a gust is silver, and none of the meadow pollen is golden', () => {
    const s = planted({ 10: 'common-daisy' })
    s.ranks.pollen = 1
    s.ranks.gusts = 1
    s.nextGust = 0.05
    s.nextWild = 1e9
    run(s, 0.2)
    expect(s.puffs.length).toBeGreaterThan(10)
    expect(s.puffs.every((p) => p.kind === 'silver')).toBe(true)
    s.puffs = []
    s.nextGust = 1e9
    s.nextWild = 0.05
    for (let k = 0; k < 40; k++) run(s, 0.1, dice(k))
    expect(s.puffs.filter((p) => !p.by).every((p) => p.kind !== 'golden')).toBe(true)
  })
  test('lightning is learned by itself: it strikes flowers while it rains, and each uses its power', () => {
    const s = begun()
    s.plots.fill(null)
    s.ranks.land = 3
    s.nextWild = 1e9
    s.ranks['kind-daisy'] = POWER_KIND
    for (const at of [k(10), k(30)]) s.plots[at] = sprout(speciesIn('daisy')[POWER_KIND].id, 1)
    s.ranks.pollen = 1
    Object.assign(s.ranks, { rain: 1, lightning: 2 })
    for (const f of FAMILIES) s.powers[f.id] = -1e12
    s.weather!.nextRain = 0.05
    const news: News[] = []
    run(s, RAIN_SECONDS, dice(), news)
    const bolts = news.filter((n) => n.kind === 'bolt')
    expect(bolts.length).toBeGreaterThan(0)
    expect(news.filter((n) => n.kind === 'power' && n.family === 'daisy').length).toBe(bolts.length)
  })
  test('silver whirlwinds come with the silver gales; catch one silver puff and every one comes to the hand', () => {
    const s = planted({})
    s.nextWild = 1e9
    s.nextGust = 1e9
    s.ranks.pollen = 1
    s.ranks.gusts = 2
    s.weather!.nextTwister = 0.05
    run(s, 0.2)
    const tw = s.weather!.twisters!
    expect(tw).toHaveLength(1)
    s.puffs = [puff(tw[0].x + 0.1, tw[0].y, 5), puff(tw[0].x + 0.2, tw[0].y, 5)]
    for (const p of s.puffs) [p.age, p.vx, p.vy] = [-10, 0, 0]
    run(s, 0.1)
    expect(s.puffs.map((p) => p.kind)).toEqual(['silver', 'silver'])
    s.puffs[1].x += 4
    expect(sweep(s, s.puffs[0].x, s.puffs[0].y).caught).toHaveLength(2)
    run(s, TWISTER_SECONDS + 2)
    expect(s.weather!.twisters).toHaveLength(0)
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
  const touching = (a: number[], b: number[]) => DIRS.some(([q, r]) => a[0] + q === b[0] && a[1] + r === b[1])

  test('every skill has its cells, each on a spot of its own', () => {
    expect(new Set(CELLS.map((c) => c.at.join())).size).toBe(CELLS.length)
    for (const s of SKILLS) {
      expect(CELLS.filter((c) => c.skill === s.id), s.id).toHaveLength(s.names.length)
      for (let n = 1; n <= s.names.length; n++) expect(s.effect(levelOf(s.id, n)), s.id).not.toMatch(/undefined|NaN/)
    }
    for (const c of CELLS) expect(c.from === 'hive' || cell(c.from), c.id).toBeTruthy()
  })
  test('the comb is one big hexagon without a gap, the queen in its middle, and every cell right beside the one it grows from', () => {
    expect(cell('queen-1')!.at).toEqual([0, 0])
    const far = (c: (typeof CELLS)[number]) => Math.max(Math.abs(c.at[0]), Math.abs(c.at[1]), Math.abs(c.at[0] + c.at[1]))
    expect(Math.max(...CELLS.map(far))).toBe(8)
    expect(CELLS).toHaveLength(1 + 3 * 8 * 9)
    for (const c of CELLS) if (c.skill !== 'queen') expect(touching(c.at, cell(c.from)?.at ?? [0, 0]), c.id).toBe(true)
  })
  test('each path is a third of the comb, and no path keeps another waiting', () => {
    for (const path of ['flowers', 'wild', 'bees'] as const) expect(CELLS.filter((c) => c.skill !== 'queen' && skill(c.skill).section === path)).toHaveLength(72)
    for (const c of CELLS) if (cell(c.from)) expect(skill(cell(c.from)!.skill).section, c.id).toBe(skill(c.skill).section)
  })
  test('the great upgrades all cost the same, more with every one bought; the queen waits for all of them', () => {
    const ranks: Garden['ranks'] = {}
    let last = 0
    for (const id of ALL_GREATS) {
      const prices = new Set(ALL_GREATS.filter((x) => !ranks[x]).map((x) => priceOf(ranks, cell(`${x}-1`)!)))
      expect(prices.size).toBe(1)
      expect([...prices][0]).toBeGreaterThan(last)
      last = [...prices][0]
      expect(waitsFor(ranks, families, cell('queen-1')!)).not.toBeNull()
      ranks[id] = 1
    }
    expect(waitsFor(ranks, families, cell('queen-1')!)).toBeNull()
  })
  test('of the great upgrades out of reach, only the next of each branch shows', () => {
    const seen = CELLS.filter((c) => c.great && inSight({}, c)).map((c) => c.skill)
    expect(seen.sort()).toEqual(Object.values(GREATS).flat().map((b) => b[0]).sort())
  })
  test('a path begun early is paid for early', () => {
    const late = withRoots({ 'kind-orchid': 1 })
    const first = { 'cross-orchid': 1, 'cross-tulip': 1 }
    const last = { 'cross-tulip': 1, 'cross-orchid': 1 }
    expect(late['cross-orchid']).toBe(1)
    expect(priceOf(first, cell('kind-orchid-1')!)).toBeLessThan(priceOf(last, cell('kind-orchid-1')!))
  })
  test('every price reads as exactly what it costs', () => {
    const UNITS = ['', 'K', 'M', 'B', 'T', 'Q', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'Ud', 'Dd']
    const ranks = Object.fromEntries(ALL_GREATS.map((id) => [id, 1]))
    for (const c of CELLS) {
      const price = priceOf(ranks, c)
      const [, n, unit] = formatNumber(price).match(/^([\d.]+)(\D*)$/)!
      expect(Math.abs((+n * 1000 ** UNITS.indexOf(unit)) / price - 1), `${c.id} costs ${price}, reads ${n}${unit}`).toBeLessThan(1e-9)
    }
  })
  test('no small cell sits behind a dearer one', () => {
    const ranks = Object.fromEntries(ALL_GREATS.map((id) => [id, 1]))
    for (const c of CELLS) {
      const before = cellBefore(c)
      if (before && !before.great && !c.great) expect(priceOf(ranks, c), c.id).toBeGreaterThanOrEqual(priceOf(ranks, before))
    }
  })
  test('cells are learned outward from the hive, each for its price', () => {
    const s = begun()
    s.pollen = 1e40
    // One idea at a time: pollen, then buds, then the bees, and then the meadow.
    const opens = () => openCells(s).map((c) => c.id)
    s.ranks = {}
    expect(opens()).toEqual(['pollen-1'])
    expect(learn(s, 'pollen-1')).toBe(true)
    expect(opens()).toEqual(['buds-1'])
    expect(learn(s, 'buds-1')).toBe(true)
    expect(opens()).toContain('gatherers-1')
    expect(opens()).not.toContain('sweet-scent-1')
    expect(learn(s, 'wings-1')).toBe(false)
    s.pollen = priceOf(s.ranks, cell('gatherers-1')!)
    expect(learn(s, 'gatherers-1')).toBe(true)
    expect(s.pollen).toBe(0)
    expect(learn(s, 'gatherers-1')).toBe(false)
    expect(opens()).toContain('sweet-scent-1')
    expect(opens()).toContain('baskets-1')
  })
  test('a cell never opens more than five others', () => {
    for (const c of CELLS) expect(CELLS.filter((x) => cellBefore(x)?.id === c.id).length, c.id).toBeLessThanOrEqual(5)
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
    expect(ranks).toMatchObject({ gatherers: 6, soil: 6, baskets: 4, gusts: 1, land: 2 })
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
      expect(s.puffs.length).toBe(4)
      return s.puffs.reduce((n, p) => n + p.worth, 0) / (rateOf(s, HOME) * PUFF_EVERY[0])
    }
    // A few big bits, as many puffs' worth as the bud holds.
    expect(open()).toBeCloseTo(4)
    s.ranks['bud-burst'] = 1
    expect(open()).toBeCloseTo(9)
  })
  test('ripe buds open by themselves, but never into a new flower, and painted buds burst in colours', () => {
    const s = s0()
    s.plots[HOME]!.bud = 'common-daisy'
    run(s, 100)
    expect(s.plots[HOME]!.bud).toBe('common-daisy')
    s.ranks['ripe-buds'] = 1
    const flowers = s.plots.filter(Boolean).length
    run(s, BUD_WAIT + 0.5)
    expect(s.plots[HOME]!.bud).toBeUndefined()
    expect(s.plots.filter(Boolean).length).toBeGreaterThan(flowers)
    expect(s.puffs.filter((p) => p.kind === 'golden')).toHaveLength(0)
    // A bud that would bring a kind not found yet waits.
    s.ranks['kind-daisy'] = 1
    s.plots[HOME]!.bud = 'common-daisy'
    run(s, 100)
    expect(s.plots[HOME]!.bud).toBe('common-daisy')
    s.ranks['kind-daisy'] = 0
    Object.assign(s.ranks, { 'painted-buds': 3, colours: 2 })
    s.puffs = []
    // A bud just filled, its wait still before it.
    Object.assign(s.plots[HOME]!, { bud: 'common-daisy', waited: 0 })
    run(s, BUD_WAIT + 0.2)
    // Three colours up, but no further than the colours the garden knows.
    const bits = s.puffs.filter((p) => p.kind === 'bit')
    expect(bits.length).toBeGreaterThan(0)
    expect(bits.map((p) => p.hue)).toEqual(bits.map(() => 2))
  })
  test('a shimmer: its ring lights up the pollen, which is worth more, and what is left at the end flies home', () => {
    const s = s0()
    s.ranks.busy = 6
    s.nextWild = 1e9
    s.puffs = [puff(3, 3, 1, 'shimmer'), { ...puff(6, 4, 10), id: 2 }]
    sweep(s, 3, 3)
    expect(s.shimmer).toBe(SHIMMER_SECONDS[0])
    run(s, 0.2)
    expect(s.puffs.find((p) => p.id === 2)!.shines).toBeUndefined()
    run(s, 0.4)
    const lit = s.puffs.find((p) => p.id === 2)!
    expect([lit.shines, lit.worth]).toEqual([true, 10 * SHIMMER_TIMES[0]])
    // It is lit up once only, however long the garden shimmers.
    run(s, 0.8)
    expect(s.puffs.find((p) => p.id === 2)!.worth).toBe(20)
    // The hand earns more with every shining puff it catches, up to the most.
    expect(shimmerHand(s)).toBe(1)
    const before = s.pollen
    sweep(s, lit.x, lit.y)
    expect(s.pollen - before).toBeGreaterThanOrEqual(20 * (1 + SHIMMER_STEP) * 0.999)
    s.ring!.caught = 1e6
    expect(shimmerHand(s)).toBe(SHIMMER_HAND)
    // Flowers puff on, shining; at the end it all comes home.
    for (const p of s.plots) if (p) p.since = 1e3
    run(s, 1)
    const shining = s.puffs.filter((p) => p.shines)
    expect(shining.length).toBeGreaterThan(0)
    const made = s.pollen
    const news: News[] = []
    run(s, 4, dice(), news)
    expect(news.some((n) => n.kind === 'homeward')).toBe(true)
    expect(s.pollen).toBeGreaterThan(made)
    expect([s.shimmer, s.ring, s.puffs.some((p) => p.shines)]).toEqual([0, undefined, false])
  })
  test('pollen is yellow until colours are learned; then some of it is worth more, yellow always among them, and silver and gold above all', () => {
    const shades = (colours: number, painted = 0) => {
      const s = s0()
      Object.assign(s.ranks, { colours, painted, busy: 6 })
      const all: Puff[] = []
      const rng = dice()
      for (let t = 0; t < 600; t++) {
        run(s, 1, rng)
        all.push(...s.puffs)
        s.puffs = []
      }
      return all.filter((p) => p.kind === 'flower')
    }
    expect(shades(0).every((p) => !p.hue)).toBe(true)
    expect(new Set(shades(1).map((p) => p.hue))).toEqual(new Set([undefined, 1]))
    const many = shades(5, 4)
    expect(new Set(many.map((p) => p.hue))).toEqual(new Set([undefined, 1, 2, 3, 4, 5]))
    expect(many.filter((p) => !p.hue).length / many.length).toBeGreaterThan(0.15)
    const plain = many.find((p) => !p.hue)!.worth
    for (const p of many) expect(p.worth).toBeCloseTo(plain * COLOUR_TIMES[p.hue ?? 0])
    // Even the rarest mix never adds up to more than all pollen.
    expect(colourShares(5, 4).reduce((a, b) => a + b)).toBeLessThanOrEqual(0.85)
    expect(Math.max(...COLOUR_TIMES)).toBeLessThan(Math.min(GOLD_TIMES[0], SILVER_TIMES[0]))
  })
  test('a spark in the hand leaps from puff to puff, each paying once more than the last; a bee sets it off too', () => {
    const s = s0()
    s.ranks.spark = 1
    const row = Array.from({ length: 9 }, (_, k) => ({ ...puff(2 + k * 0.7, 2), id: k + 1 }))
    row[0].kind = 'spark'
    s.puffs = [...row, { ...puff(1, 8), id: 99 }]
    const news: News[] = []
    const { pollen } = sweep(s, 1.7, 2, dice(), news)
    // The spark itself, and six leaps: 1 + 2 + … + 7.
    expect(SPARK_JUMPS[0]).toBe(6)
    // The spark is special pollen, the rest is wild: all worth more with a great upgrade of nature.
    expect(pollen).toBeCloseTo(28 * NATURE_TIMES)
    expect(s.pollen).toBeCloseTo(28 * NATURE_TIMES)
    expect(s.puffs.map((p) => p.id)).toEqual([8, 9, 99])
    expect((news.find((n) => n.kind === 'spark') as Extract<News, { kind: 'spark' }>).path).toHaveLength(7)
    // A bee's spark pays the same, and needs no hand.
    const b = s0()
    Object.assign(b.ranks, { spark: 1, gatherers: 3 })
    for (const p of b.plots) if (p) p.grown = 0
    b.puffs = [{ ...puff(4, 5), kind: 'spark', id: 7 }, { ...puff(4.6, 5), id: 8, age: -1e9 }, { ...puff(5.2, 5), id: 9, age: -1e9 }]
    const flashes: News[] = []
    run(b, 6, dice(), flashes)
    expect((flashes.find((n) => n.kind === 'spark') as Extract<News, { kind: 'spark' }>).pollen).toBeCloseTo(5 * NATURE_TIMES)
  })
  test('special pollen comes only once it is bought, never more often than its gap, and gold too only once learned', () => {
    const seen = (ranks: Garden['ranks']) => {
      const s = s0()
      Object.assign(s.ranks, { busy: 6, ...ranks })
      const kinds: Record<string, number> = {}
      const rng = dice()
      const ids = new Set<number>()
      for (let t = 0; t < 1200; t++) {
        run(s, 1, rng)
        for (const p of s.puffs) if (!ids.has(p.id)) (ids.add(p.id), (kinds[p.kind] = (kinds[p.kind] ?? 0) + 1))
        s.puffs = []
      }
      return kinds
    }
    expect(Object.keys(seen({}))).toEqual(['flower'])
    const all = seen({ spark: 2, bloom: 2, wave: 2, comet: 2 })
    expect(Object.keys(all).sort()).toEqual(['bloom', 'comet', 'flower', 'spark', 'wave'])
    for (const x of SPECIALS) expect(all[x], x).toBeLessThanOrEqual(1200 / SPECIAL_GAP[x][2] + 1)
  })
  test('fertile pollen grows a dandelion, and as its seeds fly the puffs round it split, each as rich as it was', () => {
    const s = s0()
    for (const p of s.plots) if (p) p.grown = 0
    s.ranks.bloom = 1
    s.puffs = [{ ...puff(3, 3), kind: 'bloom', id: 1 }, { ...puff(3.9, 3, 8), id: 2, hue: 4 }, { ...puff(6, 3, 5), id: 3 }]
    sweep(s, 2.9, 3)
    run(s, CLOCK_GROWS - 0.2)
    expect(s.puffs).toHaveLength(2)
    run(s, 0.4)
    expect(s.puffs.filter((p) => p.hue === 4).map((p) => p.worth)).toEqual([8, 8, 8])
    expect(s.puffs).toHaveLength(4)
  })
  test('spring turns all pollen in its way into the next colour, as far as the garden knows them; it can sweep wider, the last turning it twice', () => {
    const wash = (ranks: Garden['ranks']) => {
      const s = s0()
      for (const p of s.plots) if (p) p.grown = 0
      Object.assign(s.ranks, { wave: 1, colours: 4, land: 3, ...ranks })
      s.puffs = [{ ...puff(2, 4.5), kind: 'wave', id: 1 }, { ...puff(5, 4.5), id: 2 }, { ...puff(5.5, 4.5, 8), id: 3, hue: 4 }, { ...puff(5.5, 7.2), id: 4 }]
      sweep(s, 1.9, 4.5, () => 0.5)
      run(s, 5)
      return [2, 3, 4].map((id) => s.puffs.find((p) => p.id === id)!).map((p) => [p.kind, p.hue, p.worth])
    }
    // Blue is as far as four colours go; green, the last, never turns golden.
    expect(wash({})).toEqual([['wild', 1, 2], ['wild', 4, 8], ['wild', undefined, 1]])
    expect(wash({ colours: 5 })[1]).toEqual(['wild', 5, (8 * COLOUR_TIMES[5]) / COLOUR_TIMES[4]])
    expect(wash({ 'wide-wave': 1 })).toEqual([['wild', 1, 2], ['wild', 4, 8], ['wild', undefined, 1]])
    expect(wash({ 'wide-wave': 2 })).toEqual([['wild', 2, COLOUR_TIMES[2]], ['wild', 4, 8], ['wild', 2, COLOUR_TIMES[2]]])
  })
  test('a butterfly flies off as it likes, lifts each puff once, and leaves', () => {
    const s = s0()
    for (const p of s.plots) if (p) p.grown = 0
    Object.assign(s.ranks, { comet: 1, colours: 4, land: 3, linger: 2 })
    s.puffs = [{ ...puff(4.5, 4.5), kind: 'comet', id: 1 }, ...Array.from({ length: 81 }, (_, k) => ({ ...puff((k % 9) + 0.5, Math.floor(k / 9) + 0.95), id: 10 + k }))]
    sweep(s, 4.5, 4.4)
    expect(s.comets).toHaveLength(1)
    run(s, 2.5)
    const hues = s.puffs.map((p) => p.hue ?? 0)
    expect(hues.filter((h) => h === 1).length).toBeGreaterThan(8)
    expect(Math.max(...hues)).toBe(1)
    // Its time up, it burns out slowly, still within sight.
    run(s, 1.2)
    const [lo, hi] = airEdges(s)
    expect(cometBurns(s.comets![0])).toBeLessThan(1)
    expect(Math.min(s.comets![0].x - lo, hi - s.comets![0].x, s.comets![0].y - lo, hi - s.comets![0].y)).toBeGreaterThan(-0.5)
    run(s, 2)
    expect(s.comets).toHaveLength(0)
  })
  test('a shimmering puff comes in its time, and only the hand can catch it', () => {
    const s = s0()
    s.ranks.shimmer = 1
    s.nextShimmer = 0.1
    const news: News[] = []
    run(s, 0.3, dice(), news)
    expect(news.some((n) => n.kind === 'glimmer')).toBe(true)
    expect(s.puffs.filter((p) => p.kind === 'shimmer').length).toBe(1)
    expect(s.nextShimmer).toBeGreaterThan(80)
    s.ranks.gatherers = 3
    // It crosses from the left edge to the right one, fades away there, and is gone.
    const one = s.puffs.find((p) => p.kind === 'shimmer')!
    const [lo, hi] = airEdges(s)
    expect(one.x).toBeLessThan(lo + 1)
    run(s, SHIMMER_CROSSES / 2)
    expect([s.puffs.includes(one), shimmerShows(one)]).toEqual([true, 1])
    run(s, SHIMMER_CROSSES / 2 - 0.8)
    expect(one.x).toBeGreaterThan(hi - 1.5)
    expect(shimmerShows(one)).toBeLessThan(0.4)
    run(s, 1)
    expect(s.puffs.some((p) => p.kind === 'shimmer')).toBe(false)
    expect(s.shimmer).toBe(0)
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

describe('the cells', () => {
  test('every cell has a name and an icon of its own', () => {
    expect(new Set(CELLS.map((c) => c.name)).size).toBe(CELLS.length)
    const looks = CELLS.map((c) => (CELL_ICONS[c.id] ? JSON.stringify(CELL_ICONS[c.id]) : `flower ${cellFlower(c)}`))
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

describe('the land wakes', () => {
  const made = (n: number, ranks = {}) => Object.assign(newGarden(), { made: n, ranks })
  test('from dry earth, a little with every bit of pollen, and never all at once', () => {
    expect(wakeOf(made(0))).toBe(0)
    let last = 0
    for (let zeros = 0; zeros <= 19; zeros += 0.02) {
      const now = wakeOf(made(10 ** zeros))
      expect(now).toBeGreaterThanOrEqual(last)
      expect(now - last, `10^${zeros}`).toBeLessThan(0.012)
      last = now
    }
  })
  test('the second flower changes nothing yet', () => expect(alive(wakeOf(made(25)), lateAt(0, 0))).toBeLessThan(0.05))
  test('it follows the pollen alone: neither flowers nor a wider garden change it', () => {
    const few = made(1e6)
    const full = made(1e6, { land: 3 })
    full.plots = full.plots.map((_, at) => (at === HIVE ? null : sprout('common-daisy', 1)))
    expect(wakeOf(full)).toBe(wakeOf(few))
  })
  test('it is in full bloom only once the queen is home, and opens slowly then', () => {
    const before = wakeOf(made(1e30))
    const s = made(1e19, { queen: 1 })
    expect(before).toBeLessThan(1)
    expect(wakeOf(s)).toBe(before)
    s.queen = { flight: { t: 60, x: 0, y: 0, left: false, over: -1 } }
    expect(wakeOf(s)).toBe(1)
  })
  test('what shows catches up slowly, and a garden just opened shows as it is', () => {
    const s = made(1e3)
    land.wake = -1
    tend(s, 0.1)
    expect(land.wake).toBe(wakeOf(s))
    s.made = 1e15
    tend(s, 1)
    expect(land.wake).toBeLessThan(wakeOf(made(1e3)) + 0.02)
    // Started over, it dries out as slowly, and a flower's grass withers as it came.
    s.plots[HIVE - 1] = sprout('common-daisy', 1)
    for (let k = 0; k < 600; k++) tend(s, 0.1)
    expect(land.roots[HIVE - 1]).toBe(1)
    const awake = land.wake
    Object.assign(s, newGarden())
    tend(s, 1)
    expect(land.wake).toBeGreaterThan(awake - 0.05)
    expect(land.wake).toBeLessThan(awake)
    expect(land.roots[HIVE - 1]).toBeCloseTo(0.96)
    for (let k = 0; k < 500; k++) tend(s, 0.1)
    expect([land.wake, land.roots[HIVE - 1]]).toEqual([0, 0])
  })
  test("a flower's blades give way to the meadow's own grass", () => {
    expect(alive(wakeFor(0.5, 0.3), 0.3)).toBeCloseTo(0.5)
    const blades = bladesAt(HIVE - 1, -27, 0, 11)
    expect(blades).toHaveLength(30)
    for (const b of blades) expect(b.until).toBeLessThan(0.94)
  })
})
