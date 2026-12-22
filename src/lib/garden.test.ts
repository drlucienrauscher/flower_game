import { GILD_PUFFS, BLOOM_SEEDS, HAND_REACH, BUD_WAIT, PUFF_EVERY, RAIN_SECONDS, RAIN_TIMES, SUN_SHINE, BEATS, RESTS, ROUND, BUZZ_POWER, BUZZ_SECONDS, BUZZ_WINDOW, DRAG_SECONDS, CIRCLE_BURSTS, CIRCLE_MORE, CIRCLE_SECONDS, SNOWFLAKES } from './skills'
import { describe, expect, test } from 'vitest'
import { beamsOf,
  HIVE, DOOR, gate, MOST_PUFFS, CHIME_GAP, HUM_SECONDS, hiveTimes, airEdges, recentRates, kindOf, pulse, wander, usePower, SIDE, giftOf, beAway, sitsFor, beesOf, boostOf, budSize, queenOf, gardenRate, isOpen, learn,
  rowCol, newGarden, nextKind, buzz, beatGap, beatTimes, eddyAt, eddyWay, widthOf, snowedIn, strengthOf, openBud, openCells, paidFor, plantFirst, rateOf, sprout, step, shimmerHand, darkTimes, sweep, valueOf, CLOCK_GROWS, SPROUTS, type Garden, type News, type Puff, powerAt, streamWay, SEED_FAR,
} from './garden'
import { formatDuration, formatNumber, formatTimes } from './format'
import { FAMILIES, POWER_KIND, SPECIES, familyOf, hasPower, speciesIn, type FamilyId, type SpeciesId } from './species'
import { TIERS, layTree, tierRow } from './tree'
import { COLOUR_TIMES, SILVER_TIMES, SPECIALS, SPECIAL_GAP, GOLD_TIMES, colourShares, SPARK_JUMPS, SCARLET_TIMES, SHIMMER_HAND, SHIMMER_STEP, SHIMMER_SECONDS, SHIMMER_CROSSES, DARK_TIMES, BURST_SECONDS, POWER_EVERY, RING_WAKES, CELLS, CHASE_FULL, FINDS, BEE_CLOCK, BEE_TURNS, GAME_ENDS, FAMILY_STEP, KIND_TIMES, BEE_TIMES, NATURE_TIMES, GIFT, GREATS, ALL_GREATS, LOOP, COMES, queenAt, CHAIN, EMERALD_POLISH, SONG_ENDS, SONG_FLOWERS, SONG_LEAST, SONG_STARTS, SONG_WAITS, NIGHT_PERFECT, PETRICHOR, priceOf, inSight, SKILLS, cell, cellBefore, cellFlower, levelOf, ranksFromShop, skill, waitsFor, familiesInOrder, greatClimb, keptRanks, withRoots, TRYING, type SkillId } from './skills'
import { CELL_ICONS } from './skillIcons'
import { showcase } from './showcase'
import { suits } from './layout'
import { rarityOf } from './rarity'
import { alive, bladesAt, land, lateAt, tend, wakeFor, wakeOf } from './wake'
import { answer, bring, callerOf, catchNight, swipeTo, dragTo, drawTo, nightShows, songStep, type CallerKind } from './callers'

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
  test("on the garden's beat one flower at a time uses its power, each time of another family, and all of them get their turn; the lively garden quickens it", () => {
    const flowers = (many: number, id: SpeciesId, c: number) => Array.from({ length: many }, (_, k): [number, number, SpeciesId] => [k, c, id])
    const s = grand([...flowers(8, 'common-daisy', 0), ...flowers(8, 'red-tulip', 8)])
    s.ranks.pollen = 1
    const moments = (seconds: number) => {
      const out: { t: number; from: number; family: string }[] = []
      const rng = dice()
      for (let k = 0; k * 0.05 < seconds; k++) {
        const news: News[] = []
        step(s, 0.05, rng, news)
        for (const n of news) if (n.kind === 'power') out.push({ t: k * 0.05, from: n.from, family: n.family })
      }
      return out
    }
    for (const [rank, gap] of BEATS.entries()) {
      s.ranks.lively = rank
      s.beat = gap
      expect(beatGap(s)).toBe(gap)
      const all = moments(gap * 48 + 0.2)
      expect(all).toHaveLength(48)
      for (const [k, m] of all.entries()) if (k) {
        expect(m.t - all[k - 1].t).toBeGreaterThan(gap - 0.11)
        expect(m.family).not.toBe(all[k - 1].family)
      }
      expect(new Set(all.map((m) => m.from)).size).toBe(16)
    }
    // What one gives does not hang on how fast the beat is, so a faster one gives more; and with few flowers each still rests.
    expect(beatTimes(s) * strengthOf(s, 'daisy')).toBeCloseTo((3.5 * 16) / POWER_EVERY.daisy[POWER_KIND])
    const few = grand([[2, 2, 'common-daisy'], [2, 4, 'common-daisy']])
    few.ranks.lively = 3
    expect(beatGap(few)).toBe(RESTS / 2)
  })
  test('a woken flower lights up, and its next puff carries a burst of its pollen', () => {
    const s = grand([[2, 2, 'common-daisy'], [2, 3, 'common-daisy']])
    s.ranks.pollen = 1
    const news: News[] = []
    // The beat comes: one daisy goes off, and its ring gets to the other half a second later.
    s.plots[at(2, 3)]!.went = s.time
    s.beat = 0.05
    s.puffs = []
    for (let t = 0; t < 0.65; t += 0.05) step(s, 0.05, dice(), news)
    expect(s.plots[at(2, 3)]!.woke).toBeDefined()
    s.plots[at(2, 3)]!.since = 1e3
    step(s, 0.05, dice(), news)
    const burst = s.puffs.filter((p) => p.by === s.plots[at(2, 3)]!.id).reduce((n, p) => n + p.worth, 0)
    expect(burst).toBeGreaterThanOrEqual(rateOf(s, at(2, 3)) * BURST_SECONDS * strengthOf(s, 'daisy') * beatTimes(s) * 0.999)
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
  test("an orchid's sparks wander off, waking the flowers they pass, and set off no power where they stop", () => {
    const s = grand([[4, 4, 'flying-duck-orchid'], [2, 5, 'red-tulip'], [0, 5, 'common-daisy'], [1, 4, 'red-tulip']])
    s.ranks.pollen = 1
    Object.assign(s.powers, { daisy: -Infinity, tulip: -Infinity })
    // With chance always picking the first way it may go: off east, then up; never straight back.
    const news: News[] = []
    wander(s, at(4, 4), () => 0, news)
    const n = news[0] as Extract<News, { kind: 'power' }>
    expect(n.paths!.map((p) => p.path)).toEqual([[at(4, 4), at(4, 5), at(3, 5), at(2, 5), at(1, 5), at(0, 5)]])
    expect(n.woke).toEqual([at(2, 5), at(0, 5)])
    // It stops on a daisy, which only wakes.
    const later: News[] = []
    for (let t = 0; t < 2.5; t += 0.05) step(s, 0.05, () => 0, later)
    expect(later.some((m) => m.kind === 'power' && m.family === 'daisy')).toBe(false)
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
  test("the bells' song rings one column at a time, from east to west, one chord a column, and wakes the column", () => {
    const s = grand([[1, 6, 'snowdrop'], [5, 6, 'snowdrop'], [3, 2, 'snowdrop'], [7, 6, 'common-daisy'], [0, 2, 'common-daisy'], [3, 4, 'common-daisy']])
    Object.assign(s.powers, { daisy: -Infinity })
    const rings: { at: number; woke: number[]; beat: number; chord?: number[] }[] = []
    // Only the song is heard, not the bells' own turns.
    s.beat = 1e9
    usePower(s, 'bell', dice(), [])
    for (let k = 0; k * 0.05 < beatGap(s) + 9 * CHIME_GAP + 0.2; k++) {
      const news: News[] = []
      step(s, 0.05, dice(), news)
      for (const n of news) if (n.kind === 'power' && n.family === 'bell') rings.push({ at: n.from, woke: n.woke, beat: k, chord: n.chord })
    }
    expect(rings.map((n) => n.at)).toEqual([at(1, 6), at(5, 6)])
    expect(rings.map((n) => n.woke)).toEqual([[at(7, 6)], []])
    // A chord of the column's two bells; the next time the song comes, the next column west with bells.
    expect(rings.map((n) => n.chord)).toEqual([[1, 5], undefined])
    const next: number[] = []
    usePower(s, 'bell', dice(), [])
    for (let k = 0; k < 4000 && !next.length; k++) {
      const news: News[] = []
      step(s, 0.05, dice(k + 2), news)
      for (const n of news) if (n.kind === 'power' && n.family === 'bell') next.push(n.from)
    }
    expect(next).toEqual([at(3, 2)])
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
  test('a bumblebee keeps her flower boosted only while she sits on it; clicked on her turn, she buzzes, and every swipe over her shakes pollen loose', () => {
    const s = planted({ 23: 'common-daisy', 22: 'red-tulip' })
    s.ranks.pollinators = 1
    const b: Garden['pollinators'][number] = { x: (k(23) % SIDE) + 0.5, y: Math.floor(k(23) / SIDE) + 0.07, at: k(23), last: -1, sits: 5, rest: 0, left: false }
    s.pollinators = [b]
    step(s, 0.1, dice())
    expect([23, 22].map((i) => boostOf(s.plots[k(i)]!))).toEqual([2, 1])
    // While it is not her turn, a click does nothing.
    expect(buzz(s, b.x, b.y)).toBe(false)
    bring(s, 'bumblebee')
    step(s, 0.1, dice())
    expect(s.call?.kind).toBe('bumblebee')
    expect(answer(s, b.x + 1, b.y)).toBe(false)
    const news: News[] = []
    expect(answer(s, b.x, b.y, dice(), news)).toBe(true)
    expect(news.map((n) => n.kind)).toEqual(['answered'])
    // To one side of her, or round her, is no swipe; nor is coming back the way it went.
    const nothing = s.pollen
    for (const [dx, dy] of [[-1, 0], [0, -1], [1, 0], [0, 1], [-1, 0], [0, 0], [-1, 0]]) swipeTo(s, b.x + dx, b.y + dy, dice(), news)
    expect(s.pollen).toBe(nothing)
    news.length = 0
    let side = -1
    const click = () => {
      const before = s.pollen
      side = -side
      swipeTo(s, b.x + side, b.y, dice(), news)
      const got = s.pollen - before
      s.call!.rest = 0
      return got
    }
    expect(click()).toBeCloseTo(rateOf(s, k(23)) * BUZZ_SECONDS * 2 * hiveTimes(s))
    expect(news.map((n) => n.kind)).toEqual(['buzzed'])
    // With the buzz cells, every so many swipes the flower uses its power too.
    s.plots[k(23)] = { ...sprout(speciesIn('daisy')[POWER_KIND].id, 1), glow: 1, lift: 1 }
    s.ranks.buzz = 1
    const powers = () => {
      news.length = 0
      for (let n = 0; n < 60; n++) click()
      return news.filter((n) => n.kind === 'buzzed' && n.power).length
    }
    s.call!.hits = 60
    expect(powers()).toBe(60 / BUZZ_POWER[1])
    s.ranks['deep-buzz'] = 2
    expect(powers()).toBe(60 / BUZZ_POWER[3])
    // Her buzz lasts its seconds from the click, then she flies on, and the clock begins anew.
    run(s, BUZZ_WINDOW - 0.3)
    expect(b.at).toBe(k(23))
    run(s, 0.6)
    expect([b.last, b.at === k(23), s.call]).toEqual([k(23), false, undefined])
    expect(s.quiet).toBeGreaterThan(BEE_CLOCK[0] - 1)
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
    for (let n = 0; n < 3000 && s.call; n++) step(s, 0.1, dice(n + 1), news)
    bring(s, kind)
    for (let n = 0; n < 200 && s.call?.kind !== kind; n++) step(s, 0.1, dice(n + 1), news)
    expect(s.call?.kind).toBe(kind)
    return callerOf(s)!
  }
  test('carpenter bees fly about the garden, sit down on a flower now and then, and hum ahead of the hand on their turn; the more one is clicked, the more it gives', () => {
    const s = withBees(planted({ 23: 'common-daisy', 25: 'red-tulip' }), { scouts: 1 })
    s.nextWild = 1e9
    s.ranks['scout-gold'] = 1
    const b = s.scouts[0]
    const rng = dice()
    let sat = 0
    for (let n = 0; n < 1200; n++) {
      step(s, 0.1, rng)
      s.quiet = 9
      if ((b.sits ?? 0) > 0) sat++
      if (n < 60) continue
      expect(Math.min(b.x, b.y)).toBeGreaterThan(airEdges(s)[0] - 0.5)
      expect(Math.max(b.x, b.y)).toBeLessThan(airEdges(s)[1] + 0.5)
    }
    expect(sat).toBeGreaterThan(10)
    expect(sat).toBeLessThan(900)
    untilCall(s, 'carpenter')
    const from = { x: b.x, y: b.y }
    run(s, 1)
    expect(Math.hypot(b.x - from.x, b.y - from.y)).toBeGreaterThan(0.3)
    expect(giftOf(s)).toBeCloseTo(Math.max(s.income, gardenRate(s) * hiveTimes(s)) * GIFT[0])
    const gift = giftOf(s)
    s.ranks['pure-gold'] = 2
    expect(giftOf(s) / gift).toBeCloseTo(GOLD_TIMES[4] / GOLD_TIMES[0])
    delete s.ranks['pure-gold']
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
    // There is no end to the chase but losing her: she is far faster, and goes on until no click comes for a while.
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
    // The last of it flew off her there, not out of the flowers.
    expect(s.drops!.length).toBeGreaterThan(10)
    expect(b.doing).toBe('fly')
    // It is golden pollen, for the codex too: the hand catches some, and what is left lies there, even while the player is away.
    const one = s.drops![0]
    const had = s.pollen
    expect(sweep(s, one.x, one.y).dropped).toContain(one)
    expect(s.pollen).toBeGreaterThanOrEqual(had + one.worth)
    expect(s.pollens).toContain('golden')
    expect(recentRates(s).scouts).toBeGreaterThan(0)
    const left = s.drops!.length
    run(s, 30)
    beAway(s, 60)
    expect(s.drops).toHaveLength(left)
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
  test('unclicked, a carpenter bee goes home', () => {
    const s = withBees(planted({ 23: 'common-daisy' }), { scouts: 1 })
    const b = untilCall(s, 'carpenter')
    const news: News[] = []
    run(s, 11, dice(), news)
    expect(news.some((n) => n.kind === 'unheard')).toBe(true)
    expect(b.doing).not.toBe('buzz')
  })
  test('an orchid bee sings a song on a few flowers, to be played after her: right, the next is a note longer; wrong or too late, a note shorter', () => {
    const tulip = speciesIn('tulip')[POWER_KIND].id
    const s = planted({ 1: 'common-daisy', 8: tulip, 11: tulip, 40: tulip, 48: 'common-daisy' })
    Object.assign(s.ranks, { 'kind-tulip': POWER_KIND, 'orchid-bees': 1 })
    s.powers.tulip = -1e9
    s.nextWild = 1e9
    const head = (at: number) => [(at % 9) + 0.5, Math.floor(at / 9) + 0.4] as const
    const news: News[] = []
    const begin = () => {
      const b = untilCall(s, 'orchid')
      expect(answer(s, b.x, b.y, dice(), news)).toBe(true)
      return s.song!
    }
    const hear = () => { while (s.song!.heard < s.song!.notes.length) step(s, 0.05, dice(), news) }
    const next = (off = 0) => head(s.song!.kin[(s.song!.notes[s.song!.next] + off) % s.song!.kin.length])
    let q = begin()
    // Every flower that is part of it has a note.
    expect(new Set(q.notes).size).toBe(q.kin.length)
    expect(q.kin.length).toBeLessThanOrEqual(SONG_FLOWERS)
    expect(q.notes).toHaveLength(SONG_STARTS)
    q.notes.forEach((n, k) => expect(n).not.toBe(q.notes[k - 1]))
    // While she sings, a click on her flowers does nothing; beside them it is not for the song.
    expect(answer(s, ...next(1), dice(), news)).toBe(true)
    expect(answer(s, 0.1, 8.9, dice(), news)).toBe(false)
    expect(s.song).toBeDefined()
    hear()
    expect(news.flatMap((n) => (n.kind === 'note' ? [n.k] : []))).toEqual(q.notes)
    for (let k = 0; k < SONG_STARTS; k++) expect(answer(s, ...next(), dice(), news)).toBe(true)
    expect(s.song).toBeUndefined()
    expect(news.find((n) => n.kind === 'sung')).toMatchObject({ done: true })
    run(s, 0.1, dice(), news)
    expect(s.plots[q.kin[q.notes[0]]]!.store ?? 0).toBeGreaterThan(0)
    expect(news.filter((n) => n.kind === 'power')).toHaveLength(0)
    // The clock stands until all of that has died away, and only then counts.
    run(s, GAME_ENDS - 0.4)
    expect(s.quiet).toBe(BEE_CLOCK[0])
    run(s, 1)
    expect(s.quiet).toBeLessThan(BEE_CLOCK[0])
    // A note longer now; a wrong one ends it, and the next is shorter again.
    q = begin()
    expect(q.notes).toHaveLength(SONG_STARTS + 1)
    hear()
    expect(answer(s, ...next(1), dice(), news)).toBe(true)
    expect(s.song).toBeUndefined()
    expect(news.filter((n) => n.kind === 'sung').at(-1)).toMatchObject({ done: false })
    // So does waiting too long; but it never gets shorter than the least.
    for (const long of [SONG_STARTS, SONG_LEAST, SONG_LEAST]) {
      expect(begin().notes).toHaveLength(long)
      hear()
      run(s, SONG_WAITS + SONG_ENDS + 0.1, dice(), news)
      expect(s.song).toBeUndefined()
    }
    // Every song lasts as long: twice the notes, twice as fast.
    expect(songStep(8) * 8).toBeCloseTo(songStep(4) * 4)
    // In a full garden her flowers lie far apart, all over it.
    const full = planted(Object.fromEntries(Array.from({ length: 49 }, (_, n) => [n, 'common-daisy'])))
    full.ranks['orchid-bees'] = 1
    const she = untilCall(full, 'orchid')
    full.songLong = 40
    answer(full, she.x, she.y)
    const far = full.song!.kin.flatMap((a, i) => full.song!.kin.slice(i + 1).map((b) => Math.hypot((a % 9) - (b % 9), Math.floor(a / 9) - Math.floor(b / 9))))
    expect(far).toHaveLength(6)
    expect(Math.min(...far)).toBeGreaterThanOrEqual(2)
    // With the heady perfume each note uses its flower's power.
    s.ranks['orchid-power'] = 1
    q = begin()
    for (const at of q.kin) s.plots[at]!.species = tulip
    hear()
    answer(s, ...next(), dice(), news)
    run(s, 0.2, dice(), news)
    expect(news.some((n) => n.kind === 'power')).toBe(true)
  })
  test('circles are drawn round a mason bee: each bursts the flowers inside it, every one more than the last, until her time is up', () => {
    const s = planted(Object.fromEntries(Array.from({ length: 49 }, (_, n) => [n, 'common-daisy'])))
    s.ranks['mason-bees'] = 1
    s.nextWild = 1e9
    const b = untilCall(s, 'mason')
    const mine = s.masons[0].at
    expect(answer(s, b.x, b.y, dice())).toBe(true)
    const news: News[] = []
    const round = (r: number, from: number, to: number) => {
      for (let a = from; Math.abs(a - from) <= Math.abs(to - from) + 1e-9; a += Math.sign(to - from) * 0.25) drawTo(s, b.x + Math.cos(a) * r, b.y + Math.sin(a) * r, news)
    }
    // Back and forth is no circle, nor is a wiggle on top of her.
    round(0.8, 0, 4)
    round(0.8, 4, 0)
    round(0.1, 0, 20)
    expect(s.circles!.count).toBe(0)
    round(0.5, 0, 6.5)
    round(1.7, 6.5, 13)
    const done = news.filter((n) => n.kind === 'circle')
    expect(done.map((n) => n.count)).toEqual([1, 2])
    expect(done[0].at).toEqual([mine])
    expect(done[1].at.length).toBeGreaterThan(3)
    const times = s.glints!.filter((g) => g.at === mine).map((g) => g.times)
    expect(times).toEqual([CIRCLE_BURSTS[0], CIRCLE_BURSTS[0] * (1 + CIRCLE_MORE)])
    // The other way round counts as well.
    s.circles!.turned = 0
    round(0.8, 0, -7)
    expect(s.circles!.count).toBe(3)
    expect([s.masons[0].x, s.masons[0].y]).toEqual([b.x, b.y])
    run(s, CIRCLE_SECONDS[0] + 0.2, dice(), news)
    expect(s.circles).toBeUndefined()
    expect(news.find((n) => n.kind === 'circled')).toMatchObject({ count: 3 })
  })
  test('an emerald bee led to her flower charges it, and not those she flew over: its pollen comes finer', () => {
    const s = planted({ 0: 'common-daisy', 1: 'common-daisy', 2: 'common-daisy', 3: 'common-daisy', 4: 'common-daisy' })
    Object.assign(s.ranks, { 'emerald-bees': 1, colours: 1 })
    s.nextWild = 1e9
    const b = untilCall(s, 'emerald') as { x: number; y: number; goals?: number[] }
    const to = b.goals![0]
    expect(to).toBeGreaterThanOrEqual(0)
    expect(answer(s, b.x, b.y)).toBe(true)
    expect(s.drag).toBeDefined()
    const [r, c] = rowCol(to)
    const news: News[] = []
    for (let n = 0; n <= 10; n++) dragTo(s, b.x + ((c + 0.5 - b.x) * n) / 10, b.y + ((r + 0.4 - b.y) * n) / 10, news)
    expect(news.some((n) => n.kind === 'charged' && n.done)).toBe(true)
    expect(s.plots.flatMap((p, at) => (p?.charged ? [at] : []))).toEqual([to])
    s.plots[to]!.since = 99
    s.puffs = []
    step(s, 0.1, dice())
    expect(s.puffs.filter((p) => p.by === s.plots[to]!.id).every((p) => (p.hue ?? 0) >= 1)).toBe(true)
  })
  test('an emerald bee once clicked has only so long to be led to her flower, then she slips away', () => {
    const s = planted({ 0: 'common-daisy', 4: 'common-daisy', 24: 'common-daisy' })
    Object.assign(s.ranks, { 'emerald-bees': 1 })
    s.nextWild = 1e9
    const b = untilCall(s, 'emerald')
    // Her time does not run before the click.
    run(s, 2)
    expect(s.drag).toBeUndefined()
    const news: News[] = []
    expect(answer(s, b.x, b.y, dice(), news)).toBe(true)
    expect(s.drag!.t).toBe(DRAG_SECONDS[0])
    // Clicked again meanwhile, nothing changes.
    expect(answer(s, b.x, b.y, dice(), news)).toBe(true)
    run(s, DRAG_SECONDS[0] + 0.1, dice(), news)
    expect(s.drag).toBeUndefined()
    expect(news.some((n) => n.kind === 'charged' && !n.done)).toBe(true)
    expect(s.plots.some((p) => p?.charged)).toBe(false)
  })
  test('with the green thread an emerald bee has several flowers to be brought to, in their order, all within the same time', () => {
    const s = planted(Object.fromEntries(Array.from({ length: 49 }, (_, n) => [n, 'common-daisy'])))
    Object.assign(s.ranks, { 'emerald-bees': 1, 'emerald-chain': 1 })
    s.nextWild = 1e9
    const news: News[] = []
    const begin = () => {
      const b = untilCall(s, 'emerald')
      answer(s, b.x, b.y)
      return s.drag!
    }
    const go = (at: number) => dragTo(s, (at % 9) + 0.5, Math.floor(at / 9) + 0.4, news)
    let d = begin()
    expect(d.goals).toHaveLength(CHAIN[1])
    // The last one does not count before its turn.
    go(d.goals[2])
    expect(d.got).not.toContain(d.goals[2])
    for (const at of d.goals) go(at)
    expect(d.got).toEqual(d.goals)
    expect(s.drag).toBeUndefined()
    expect(news.filter((n) => n.kind === 'linked')).toHaveLength(CHAIN[1])
    expect(news.find((n) => n.kind === 'charged')).toMatchObject({ done: true })
    // Only they are charged, none she passed on the way.
    expect(s.plots.flatMap((p, at) => (p?.charged ? [at] : [])).sort()).toEqual([...d.goals].sort())
    // Too slow: those she has been to keep their charge, the rest of her flight is lost.
    for (const p of s.plots) if (p) delete p.charged
    s.ranks['emerald-chain'] = 2
    d = begin()
    expect(d.goals).toHaveLength(CHAIN[2])
    go(d.goals[0])
    const got = [...d.got]
    run(s, DRAG_SECONDS[2] + 0.1, dice(), news)
    expect(s.drag).toBeUndefined()
    expect(news.filter((n) => n.kind === 'charged').at(-1)).toMatchObject({ done: false })
    expect(s.plots.flatMap((p, at) => (p?.charged ? [at] : [])).sort()).toEqual(got.sort())
  })
  test('honeybees fetch the gold and the dark pollen that has lain a while, and it does not count as what they bring in', () => {
    const s = withBees(begun(), { gatherers: 1 })
    s.nextWild = 1e9
    s.puffs = []
    const lies = { vx: 0, vy: 0, age: 0, sway: 0 }
    s.drops = [{ ...lies, x: 3, y: 4, worth: 100 }, { ...lies, x: 5, y: 4, worth: 50, puff: puff(5, 4, 1, 'dark') }]
    for (const p of s.plots) if (p) p.grown = 0
    run(s, 1)
    expect(s.drops).toHaveLength(2)
    const had = s.pollen
    run(s, 40)
    expect(s.drops).toHaveLength(0)
    // All of it, and the little a bud gave meanwhile.
    expect(s.pollen).toBeGreaterThanOrEqual(had + 150)
    expect(s.pollen).toBeLessThan(had + 170)
    expect(s.income).toBeLessThan(1)
    expect(s.pollens).toEqual(expect.arrayContaining(['golden', 'dark']))
  })
  test('the night bee flies about by day and is no honeybee; clicked on her turn, night falls', () => {
    const s = planted({ 0: 'common-daisy' })
    Object.assign(s.ranks, { 'night-bees': 1 })
    s.nextWild = 1e9
    run(s, 5)
    expect(s.bees).toHaveLength(0)
    expect(s.nightBee!.doing).toBe('seek')
    const b = untilCall(s, 'night')
    expect(answer(s, b.x, b.y)).toBe(true)
    expect(s.shimmer).toBeGreaterThan(0)
    expect(s.night).toBeDefined()
  })
  test('only one bee calls at a time, and none while the garden shimmers', () => {
    const s = planted({ 1: speciesIn('tulip')[POWER_KIND].id, 8: speciesIn('tulip')[POWER_KIND].id, 20: 'common-daisy' })
    Object.assign(s.ranks, { 'kind-tulip': POWER_KIND, bloom: 1, 'orchid-bees': 3, 'mason-bees': 2, scouts: 3, 'bee-clock': 2 })
    for (let n = 0; n < 3000; n++) {
      step(s, 0.1, dice(n + 1))
      const all = [...s.scouts, ...s.orchids, ...s.masons].filter((b) => b.doing === 'call')
      expect(all.length).toBe(s.call ? 1 : 0)
    }
    run(s, 12)
    delete s.call
    for (const b of s.scouts) if (b.doing === 'call') b.doing = 'fly'
    for (const b of [...s.orchids, ...s.masons]) b.doing = 'seek'
    s.shimmer = 30
    for (let n = 0; n < 100; n++) {
      step(s, 0.1, dice(n + 1))
      expect(s.call).toBeUndefined()
    }
  })
  test('one clock counts for all bees: the rarer the bee, the seldomer it is her turn, and it stands still while a game is played', () => {
    const s = planted(Object.fromEntries([0, 3, 6, 21, 27, 42, 45, 48].map((n) => [n, 'common-daisy'])))
    Object.assign(s.ranks, { 'bee-clock': 2, pollinators: 1, scouts: 1, 'orchid-bees': 1, 'mason-bees': 1, 'emerald-bees': 1, 'night-bees': 1 })
    s.nextWild = 1e9
    const came: Partial<Record<CallerKind, number>> = {}
    const gaps: number[] = []
    let [was, ended]: [Garden['call'], number] = [undefined, 0]
    for (let n = 0; n < 9000; n++) {
      step(s, 0.1, dice(n + 1))
      // Nobody comes, and she does not wait long.
      if (s.call) s.call.t = Math.min(s.call.t, 0.3)
      if (s.call && s.call !== was) {
        came[s.call.kind] = (came[s.call.kind] ?? 0) + 1
        if (ended) gaps.push(s.time - ended)
      }
      if (was && !s.call) ended = s.time
      was = s.call
    }
    expect(Math.min(...gaps)).toBeGreaterThan(BEE_CLOCK[2] - 0.2)
    const all = Object.values(BEE_TURNS).reduce((a, b) => a + b, 0)
    const calls = Object.values(came).reduce((a, b) => a + b, 0)
    for (const kind of Object.keys(BEE_TURNS) as CallerKind[]) expect(came[kind]! / calls, kind).toBeCloseTo(BEE_TURNS[kind] / all, 1)
  })
  test('a flower an emerald bee has charged gives finer pollen, worth more when polished, and now and then special pollen; what she only passes stays as it was', () => {
    const s = planted({ 23: 'common-daisy' })
    s.ranks['emerald-bees'] = 1
    s.nextWild = 1e9
    run(s, 0.1)
    s.puffs = [puff(s.emeralds[0].x, s.emeralds[0].y)]
    step(s, 0.01, dice())
    expect(s.puffs[0].hue ?? 0).toBe(0)
    const p = s.plots.find((x) => x)!
    const gives = (seed?: number) => {
      ;[s.puffs, p.since, p.charged] = [[], 99, 20]
      step(s, 0.01, dice(seed))
      return s.puffs[0]
    }
    const plain = gives()
    expect(plain.hue).toBe(1)
    s.ranks['emerald-lift'] = 2
    expect(gives().worth).toBeCloseTo(plain.worth * EMERALD_POLISH[2])
    Object.assign(s.ranks, { 'emerald-gems': 3, spark: 1 })
    s.gaps = { spark: 1e9 }
    const kinds = Array.from({ length: 120 }, (_, n) => gives(n + 1).kind)
    expect(kinds).toContain('spark')
    expect(kinds).toContain('flower')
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
      Object.assign(s.ranks, { 'night-bees': 1 })
      s.nextWild = 1e9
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
        // Long before its ring closes, a click does nothing.
        if (!n) {
          expect(catchNight(s, b.x, b.y, news)).toBe(true)
          expect(s.night!.count).toBe(0)
        }
        while (b.age < b.closes - 0.02) step(s, 0.02, dice(), news)
        expect(catchNight(s, b.x, b.y, news)).toBe(true)
        expect(s.night!.count).toBe(n + 1)
        // Long after it would have ended by itself.
        run(s, 0.1)
      }
      expect(s.time).toBeGreaterThan(SHIMMER_SECONDS[0])
      expect(s.shimmer).toBeGreaterThan(0)
      const paid = news.flatMap((n) => (n.kind === 'caughtNight' ? [n.pollen] : []))
      expect(paid).toHaveLength(12)
      // All right on the moment: twice as much as a little early.
      expect(news.every((n) => n.kind !== 'caughtNight' || n.perfect)).toBe(true)
      const early = show(s, news)
      while (early.age < early.closes - NIGHT_PERFECT - 0.1) step(s, 0.02, dice(), news)
      catchNight(s, early.x, early.y, news)
      expect(news.filter((n) => n.kind === 'caughtNight').at(-1)).toMatchObject({ perfect: false })
      for (let n = 1; n < 12; n++) expect(paid[n]).toBeGreaterThan(paid[n - 1])
      const b = show(s, news)
      // A click meant for dark pollen does not end the night; one at nothing does.
      s.puffs = [puff(b.x + 2, b.y, 1, 'dark')]
      expect(catchNight(s, b.x + 2, b.y, news)).toBe(false)
      expect(s.night).toBeDefined()
      s.puffs = []
      expect(catchNight(s, b.x + 2, b.y, news)).toBe(false)
      run(s, 0.2, dice(), news)
      expect(s.shimmer).toBe(0)
      expect(s.nightBest).toBe(13)
      expect(news.some((n) => n.kind === 'dawn' && n.count === 13)).toBe(true)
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
      expect(nightShows(s, 60)).toBeGreaterThanOrEqual(0.4)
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
  test('the queen flies one lying infinity after another, each from the hive and back to it without a corner', () => {
    const near = (t: number) => Math.hypot(queenAt(t, 9).x, queenAt(t, 9).y)
    for (const k of [0, 1, 2, 3]) expect(near(k * LOOP)).toBeCloseTo(0)
    const span = (k: number, way: 'x' | 'y') => Math.max(...Array.from({ length: 200 }, (_, n) => Math.abs(queenAt((k + n / 200) * LOOP, 9)[way])))
    expect(span(0, 'x')).toBeGreaterThan(1.9 * span(0, 'y'))
    expect(span(1, 'x')).toBeGreaterThan(1.9 * span(1, 'y'))
    const heads = (t: number) => Math.atan2(queenAt(t + 0.01, 9).y - queenAt(t, 9).y, queenAt(t + 0.01, 9).x - queenAt(t, 9).x)
    for (let t = 0; t < 4 * LOOP; t += 0.02) {
      const turn = Math.abs(heads(t + 0.02) - heads(t))
      expect(Math.min(turn, 2 * Math.PI - turn), `${t}`).toBeLessThan(0.08)
    }
  })
  test('the queen only flies: no flower she passes is set off or made richer, and her swarm catches nothing', () => {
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
    expect(s.plots.filter((p) => p && boostOf(p) > 1).length).toBe(0)
    const at = queenOf(s)!.flight!
    s.puffs = [puff(at.x, at.y, 1)]
    step(s, 0.1, dice())
    expect(s.puffs).toHaveLength(1)
    void before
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
    dry.weather!.nextSky = 1e9
    wet.weather!.nextSky = 0.05
    run(dry, 10)
    run(wet, 10)
    expect(wet.weather!.rain).toBeGreaterThan(0)
    const worth = (s: Garden) => s.puffs.reduce((n, p) => n + p.worth, 0)
    expect(worth(wet)).toBeCloseTo(worth(dry) * RAIN_TIMES[1])
    run(wet, RAIN_SECONDS - 9)
    expect(wet.weather!.rain).toBe(0)
  })
  test('snow covers everything, keeps the pollen under it, brings up crystals to click, and melts with all the flowers stored at once', () => {
    const s = planted({ 0: 'common-daisy', 3: 'common-daisy' })
    s.nextWild = 1e9
    Object.assign(s.ranks, { snow: 1, snowflakes: 1 })
    s.puffs = [puff(3, 3, 5)]
    s.weather!.nextSky = 0.05
    const news: News[] = []
    run(s, 0.3, dice(), news)
    expect(news.some((n) => n.kind === 'snow')).toBe(true)
    expect(s.puffs).toHaveLength(0)
    for (const p of s.plots) if (p) p.since = 99
    run(s, 2, dice(), news)
    expect(s.puffs).toHaveLength(0)
    expect(s.plots[k(0)]!.store ?? 0).toBeGreaterThan(0)
    // Once it covers everything, crystals come up on it, still, and each one clicked is silver pollen.
    run(s, 1.5, dice(), news)
    const crystal = s.puffs.find((p) => p.kind === 'flake')!
    expect([crystal.vx, crystal.vy]).toEqual([0, 0])
    sweep(s, crystal.x, crystal.y)
    expect(s.pollens).toContain('silver')
    run(s, 10, dice(), news)
    expect(news.some((n) => n.kind === 'melt')).toBe(true)
    expect(s.puffs.some((p) => p.kind === 'flake')).toBe(false)
    expect(s.puffs.some((p) => p.worth === 5)).toBe(true)
    expect(s.puffs.filter((p) => p.kind === 'flower').length).toBeGreaterThan(1)
  })
  test('under the snow all pollen is frozen where it is, also what is set free meanwhile, and none is left over the hive', () => {
    const s = planted({ 0: 'common-daisy' })
    s.nextWild = 1e9
    s.ranks.snow = 1
    const mid = SIDE / 2
    const lies = { vx: 1, vy: 0, age: 1, sway: 0, worth: 1 }
    s.puffs = [puff(3, 3, 5), puff(mid + 0.3, mid - 0.4, 5)]
    s.drops = [{ ...lies, x: 2, y: 2 }, { ...lies, x: mid, y: mid }]
    s.weather!.nextSky = 0.05
    run(s, 0.3)
    expect(s.weather!.snow!.under).toHaveLength(1)
    const { x, y } = s.weather!.snow!.under[0]
    const gold = s.drops!.map((d) => d.x)
    expect(gold).toHaveLength(1)
    s.puffs.push({ ...puff(6, 2, 7), vx: 1 }, { ...puff(mid, mid, 7), vx: 1 })
    run(s, 2)
    const under = s.weather!.snow!.under
    expect(s.puffs).toHaveLength(0)
    expect(under.map((p) => p.worth).sort()).toEqual([5, 7])
    expect([under[0].x, under[0].y]).toEqual([x, y])
    expect(under[1].x).toBeLessThan(6.2)
    expect(s.drops!.map((d) => d.x)).toEqual(gold)
  })
  test('as the snow comes every bee flies home into the hive, the queen too, and at the melt they all come out again', () => {
    const s = showcase('winter')!
    const rng = dice()
    run(s, 0.5, rng)
    s.weather!.nextSky = 6
    run(s, 5.9, rng)
    expect(snowedIn(s)).toBe(false)
    run(s, 0.3, rng)
    expect(snowedIn(s)).toBe(true)
    run(s, 3.5, rng)
    const others = () => [...s.pollinators, ...s.scouts, ...s.orchids, ...s.masons, ...s.emeralds, s.nightBee!]
    expect(snowedIn(s)).toBe(true)
    expect(others().map((b) => b.home !== undefined)).toEqual(Array(6).fill(true))
    expect(s.bees.every((b) => b.rest > 0)).toBe(true)
    const q = s.queen!.flight!
    expect(q.t).toBeGreaterThanOrEqual(q.home!)
    for (let k = 0; k < 400 && snowedIn(s); k++) step(s, 0.05, rng)
    run(s, 2.2, rng)
    expect(others().some((b) => b.home !== undefined)).toBe(false)
    expect(s.bees.some((b) => Math.hypot(b.x - DOOR.x, b.y - DOOR.y) > 0.5)).toBe(true)
    expect(q.home).toBeUndefined()
    expect(q.t - q.from!).toBeGreaterThan(1.5)
  })
  test('the snow waits until the game of a bee is over', () => {
    const s = showcase('winter')!
    step(s, 0.05, dice())
    s.call = { kind: 'orchid', k: 0, t: 3, of: 3, on: 0 }
    Object.assign(s.orchids[0], { doing: 'call', at: 0 })
    s.weather!.nextSky = 0.1
    run(s, 1)
    expect(snowedIn(s)).toBe(false)
    run(s, 3)
    expect(snowedIn(s)).toBe(true)
  })
  test('a snow crystal clicked bursts into six silver pollen, and the last one ends the snow', () => {
    const s = planted({ 0: 'common-daisy' })
    s.nextWild = 1e9
    Object.assign(s.ranks, { snow: 1, snowflakes: 1 })
    s.weather!.nextSky = 0.05
    run(s, 4)
    const crystals = s.puffs.filter((p) => p.kind === 'flake')
    expect(crystals.length).toBe(SNOWFLAKES[1])
    sweep(s, crystals[0].x, crystals[0].y)
    expect(s.puffs.filter((p) => p.kind === 'silver')).toHaveLength(6)
    // The hand cannot take it; it gathers itself in a moment later.
    sweep(s, crystals[0].x, crystals[0].y)
    expect(s.puffs.filter((p) => p.kind === 'silver')).toHaveLength(6)
    const before = s.pollen
    run(s, 1.5)
    expect(s.puffs.filter((p) => p.kind === 'silver')).toHaveLength(0)
    expect(s.pollen).toBeGreaterThan(before)
    for (const c of crystals.slice(1)) sweep(s, c.x, c.y)
    step(s, 0.1, dice())
    expect(s.weather!.snow?.melt).toBeDefined()
  })
  test('plain snow is short and brings no crystals, and every flower wakes as it melts', () => {
    const s = planted({ 0: 'common-daisy', 3: 'common-daisy' })
    s.nextWild = 1e9
    s.ranks.snow = 1
    s.weather!.nextSky = 0.05
    const news: News[] = []
    run(s, 5, dice(), news)
    expect(s.puffs.some((p) => p.kind === 'flake')).toBe(false)
    run(s, 2, dice(), news)
    expect(news.some((n) => n.kind === 'melt')).toBe(true)
    // Each flower's wake comes out as one rich puff.
    const rich = s.puffs.filter((p) => p.kind === 'flower').map((p) => p.worth)
    expect(rich.length).toBeGreaterThan(1)
    expect(Math.max(...rich)).toBeGreaterThan(rateOf(s, k(0)) * 5)
  })
  test('the sky turns to wind, sun, rain and snow in turn, as often as the changing skies say, whatever else is learned', () => {
    const turns = (ranks: Garden['ranks']) => {
      const s = planted({ 0: 'common-daisy' })
      s.nextWild = 1e9
      Object.assign(s.ranks, ranks)
      const order: string[] = []
      let was = { gust: false, sun: false, rain: false, snow: false }
      for (let n = 0; n < 6000; n++) {
        const news: News[] = []
        step(s, 0.1, dice(n + 1), news)
        const w = s.weather!
        const now = { gust: news.some((x) => x.kind === 'gust'), sun: !!w.sun, rain: w.rain > 0, snow: !!w.snow }
        for (const key of ['gust', 'sun', 'rain', 'snow'] as const) if (now[key] && !was[key]) order.push(key)
        was = { ...now, gust: false }
      }
      return order
    }
    const order = turns({ gusts: 1, sunbeam: 1, rain: 1, snow: 1 })
    expect(order.length).toBeGreaterThan(6)
    order.forEach((x, n) => expect(x).toBe(['gust', 'sun', 'rain', 'snow'][n % 4]))
    // More ranks of a weather make it no more frequent; the changing skies do.
    expect(turns({ gusts: 3, eddies: 3, sunbeam: 3, rain: 3, snow: 3 })).toHaveLength(order.length)
    expect(turns({ gusts: 1, sunbeam: 1, rain: 1, snow: 1, skies: 3 }).length).toBeGreaterThan(order.length)
  })
  test('a sunbeam comes down on a flower and turns the pollen in its light golden, and none further off', () => {
    const s = planted({ 10: 'common-daisy' })
    s.nextWild = 1e9
    s.ranks.sunbeam = 1
    s.weather!.nextSky = 0.05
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
    s.weather!.nextSky = 0.05
    s.nextWild = 1e9
    run(s, 0.2)
    expect(s.puffs.length).toBeGreaterThan(10)
    expect(s.puffs.every((p) => p.kind === 'silver')).toBe(true)
    s.puffs = []
    s.weather!.nextSky = 1e9
    s.nextWild = 0.05
    for (let k = 0; k < 40; k++) run(s, 0.1, dice(k))
    expect(s.puffs.filter((p) => !p.by).every((p) => p.kind !== 'golden')).toBe(true)
  })
  test('with more beams several come down, each on a flower of its own, one after another, and all go again', () => {
    const s = planted({ 0: 'common-daisy', 6: 'common-daisy', 42: 'common-daisy', 48: 'common-daisy', 10: 'common-daisy' })
    s.nextWild = 1e9
    Object.assign(s.ranks, { sunbeam: 1, beams: 2 })
    s.weather!.nextSky = 0.05
    run(s, 0.3)
    expect(beamsOf(s)).toHaveLength(1)
    run(s, 1.5)
    const beams = beamsOf(s)
    expect(beams).toHaveLength(3)
    expect(new Set(beams.map((b) => `${b.x} ${b.y}`)).size).toBe(3)
    const p = puff(beams[2].x, beams[2].y, 5)
    ;[p.age, p.vx, p.vy] = [-10, 0, 0]
    s.puffs = [p]
    run(s, 0.1)
    expect(p.kind).toBe('golden')
    run(s, SUN_SHINE[1])
    expect(s.weather!.sun).toBeUndefined()
  })
  test('silver pollen is caught puff by puff: one caught leaves the others in the air', () => {
    const s = planted({ 10: 'common-daisy' })
    s.puffs = [puff(1, 1, 5), puff(6, 6, 5)]
    for (const p of s.puffs) p.kind = 'silver'
    expect(sweep(s, 1, 1).caught).toHaveLength(1)
    expect(s.puffs).toHaveLength(1)
  })
  test('every swirl of the wind stays over the garden all its way, in the smallest and in the largest', () => {
    for (const land of [0, 1, 2, 3]) {
      const s = begun()
      Object.assign(s.ranks, { land, gusts: 3, eddies: 3 })
      s.nextWild = 1e9
      s.weather!.only = 'gusts'
      const [lo, hi] = [(SIDE - widthOf(s)) / 2, (SIDE + widthOf(s)) / 2]
      const rng = dice(land + 1)
      let seen = 0
      for (let gusts = 0; gusts < 6; gusts++) {
        s.weather!.nextSky = 0.05
        for (let t = 0; t < 8; t += 0.1) {
          step(s, 0.1, rng)
          for (const e of s.weather!.eddies ?? []) if (e.t >= 0) for (let k = 0; k <= 50; k++) {
            seen++
            for (const v of eddyAt(e, (eddyWay(e) * k) / 50)) expect(v >= lo && v <= hi).toBe(true)
          }
        }
      }
      expect(seen).toBeGreaterThan(0)
    }
  })
  test('swirls of the wind turn the pollen they pass silver, and none without them', () => {
    const blown = (eddies: number) => {
      const s = planted({ 10: 'common-daisy' })
      s.nextWild = 1e9
      Object.assign(s.ranks, { gusts: 1, eddies })
      s.weather!.nextSky = 0.05
      const [r, c] = rowCol(k(10))
      s.puffs = [puff(c + 0.5, r + 0.5, 5), puff(c + 0.7, r + 0.5, 5)]
      for (const p of s.puffs) [p.age, p.vx, p.vy] = [-10, 0, 0]
      const ids = s.puffs.map((p) => p.id)
      const news: News[] = []
      run(s, 6, dice(), news)
      expect(s.weather!.eddies).toBeUndefined()
      return [s.puffs.filter((p) => ids.includes(p.id)).map((p) => p.kind), news.filter((n) => n.kind === 'silvered').length]
    }
    expect(blown(0)).toEqual([['wild', 'wild'], 0])
    expect(blown(1)).toEqual([['silver', 'silver'], 2])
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
    s.weather!.nextSky = 0.05
    const news: News[] = []
    run(s, RAIN_SECONDS, dice(), news)
    const bolts = news.filter((n) => n.kind === 'bolt')
    expect(bolts.length).toBeGreaterThan(0)
    expect(news.filter((n) => n.kind === 'power' && n.family === 'daisy').length).toBe(bolts.length)
  })
  test('gusts blow in a crowd, and the air never overflows', () => {
    const s = planted(Object.fromEntries(Array.from({ length: 49 }, (_, i) => i).filter((i) => i !== 24).map((i) => [i, 'common-daisy'])))
    Object.assign(s.ranks, { gusts: 3, skies: 3 })
    const news: News[] = []
    run(s, 120, dice(), news)
    expect(news.some((n) => n.kind === 'gust')).toBe(true)
    expect(s.puffs.length).toBeGreaterThan(60)
    expect(s.puffs.length).toBeLessThan(MOST_PUFFS + 60)
  })
  test('time away brings what the bees were bringing, up to eight hours', () => {
    const s = begun()
    s.income = 2
    expect(beAway(s, 100)).toBe(200)
    expect(beAway(s, 1e9)).toBe(2 * 8 * 3600)
  })
})

describe('the tree of upgrades', () => {
  const { places, columns } = layTree()
  test('every cell has a place of its own, below the one it grows from', () => {
    expect(places.size).toBe(CELLS.length)
    const all = [...places.values()]
    for (const [k, [x, y]] of all.entries()) for (const [x2, y2] of all.slice(k + 1)) expect(y !== y2 || Math.abs(x - x2) >= 1).toBe(true)
    for (const [x] of all) expect(x >= 0 && x <= columns).toBe(true)
    for (const c of CELLS) if (cell(c.from)) expect(places.get(c.id)![1], c.id).toBeGreaterThan(places.get(c.from)![1])
  })
  test('the great upgrades of a tier stand on one row', () => {
    TIERS.forEach((tier, k) => { for (const id of tier) expect(places.get(`${id}-1`)![1], id).toBe(tierRow(k)) })
    expect(TIERS.flat()).toHaveLength(ALL_GREATS.length)
  })
})

describe('the honeycomb', () => {
  const families = new Set(FAMILIES.map((f) => f.id))
  const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]
  /** Places on the comb no upgrade has for now. */
  const FREE = 6
  const touching = (a: number[], b: number[]) => DIRS.some(([q, r]) => a[0] + q === b[0] && a[1] + r === b[1])

  test('every skill has its cells, each on a spot of its own', () => {
    expect(new Set(CELLS.map((c) => c.at.join())).size).toBe(CELLS.length)
    for (const s of SKILLS) {
      expect(CELLS.filter((c) => c.skill === s.id), s.id).toHaveLength(s.names.length)
      for (let n = 1; n <= s.names.length; n++) expect(s.effect(levelOf(s.id, n)), s.id).not.toMatch(/undefined|NaN/)
    }
    for (const c of CELLS) expect(c.from === 'hive' || cell(c.from), c.id).toBeTruthy()
  })
  test('the comb is one big hexagon, the queen in its middle, and every cell right beside the one it grows from', () => {
    expect(cell('queen-1')!.at).toEqual([0, 0])
    const far = (c: (typeof CELLS)[number]) => Math.max(Math.abs(c.at[0]), Math.abs(c.at[1]), Math.abs(c.at[0] + c.at[1]))
    // While upgrades are being tried, some cells stand off its edge, and the bees leave a few places on it free.
    expect(CELLS.filter((c) => !TRYING.includes(c.skill))).toHaveLength(1 + 3 * 8 * 9 - FREE)
    expect(CELLS.filter((c) => far(c) <= 8)).toHaveLength(1 + 3 * 8 * 9 - FREE)
    expect(new Set(CELLS.map((c) => c.at.join())).size).toBe(CELLS.length)
    for (const c of CELLS) if (c.skill !== 'queen') expect(touching(c.at, cell(c.from)?.at ?? [0, 0]), c.id).toBe(true)
  })
  test('each path is a third of the comb, and no path keeps another waiting', () => {
    for (const path of ['flowers', 'wild', 'bees'] as const) expect(CELLS.filter((c) => c.skill !== 'queen' && !TRYING.includes(c.skill) && skill(c.skill).section === path)).toHaveLength(72 - (path === 'bees' ? FREE : 0))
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
    expect(ranks).toMatchObject({ gatherers: 6, soil: 6, baskets: 4, gusts: 3, land: 2 })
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
  test('at night flowers give dark pollen, worth more than gold, and what is left of it at dawn lies there for the hand', () => {
    const s = s0()
    s.ranks.busy = 6
    s.nextWild = 1e9
    s.puffs = [puff(3, 3, 1, 'shimmer'), { ...puff(6, 4, 10), id: 2 }]
    sweep(s, 3, 3)
    expect(s.shimmer).toBe(SHIMMER_SECONDS[0])
    run(s, 1)
    // What was in the air stays as it is; what the flowers give now is dark.
    expect(s.puffs.find((p) => p.id === 2)).toMatchObject({ kind: 'wild', worth: 10 })
    for (const p of s.plots) if (p) p.since = 1e3
    s.puffs = []
    run(s, 0.1)
    expect(s.puffs.length).toBeGreaterThan(0)
    expect(s.puffs.every((p) => p.kind === 'dark' && !p.hue)).toBe(true)
    s.ranks['pure-gold'] = 2
    expect(darkTimes(s)).toBe(GOLD_TIMES[4] * DARK_TIMES)
    // The hand earns more with every dark puff it catches, up to the most.
    expect(shimmerHand(s)).toBe(1)
    const { x, y } = s.puffs[0]
    sweep(s, x, y)
    expect(shimmerHand(s)).toBeGreaterThanOrEqual(1 + SHIMMER_STEP)
    // All other pollen waits for the day.
    s.puffs.push({ ...puff(3, 3, 1, 'golden'), id: 1e6 })
    s.drops = [{ x: 3, y: 3, vx: 0, vy: 0, age: 1, sway: 0, worth: 1 }]
    expect(sweep(s, 3, 3).dropped).toEqual([])
    expect(s.puffs.some((p) => p.id === 1e6)).toBe(true)
    s.drops = []
    s.ring!.caught = 1e6
    expect(shimmerHand(s)).toBe(SHIMMER_HAND)
    for (const p of s.plots) if (p) p.since = 1e3
    run(s, 0.3)
    const made = s.pollen
    s.bees = []
    run(s, 4)
    expect(s.pollen).toBe(made)
    const lying = s.drops!.filter((d) => d.puff)
    expect(lying.length).toBeGreaterThan(0)
    run(s, 60)
    expect(s.drops).toHaveLength(lying.length)
    const one = lying[0]
    expect(sweep(s, one.x, one.y).dropped).toContain(one)
    expect(s.pollen).toBeGreaterThanOrEqual(made + one.worth)
    expect(s.pollens).toContain('dark')
    expect([s.shimmer, s.ring, s.puffs.some((p) => p.kind === 'dark')]).toEqual([0, undefined, false])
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
  test('poppy petals leap from flower to flower, each giving red pollen at once, worth once more than the last; a bee sets them off too', () => {
    const daisies = (n: number) => planted(Object.fromEntries(Array.from({ length: n }, (_, k) => [k, 'common-daisy'])))
    const leaps = (s: Garden, seconds = SPROUTS + 1) => {
      s.nextWild = 1e9
      s.ranks.spark = 1
      for (const p of s.plots) if (p) p.since = -1e9
      const at = s.plots.findIndex(Boolean)
      s.puffs = [{ ...puff((at % SIDE) + 0.5, Math.floor(at / SIDE) + 0.5), kind: 'spark', id: 1 }]
      const news: News[] = []
      sweep(s, s.puffs[0].x, s.puffs[0].y, dice(), news)
      // The poppy grows first, and nothing leaps before it is in bloom.
      run(s, SPROUTS - 0.2, dice(), news)
      expect(news.map((n) => n.kind)).toEqual(['shoots'])
      run(s, seconds, dice(), news)
      return { news, red: s.puffs.filter((p) => p.hue === 2) }
    }
    const s = daisies(7)
    const { news, red } = leaps(s)
    expect(red).toHaveLength(SPARK_JUMPS)
    // Six leaps, to six flowers, though the hand has swept the air empty.
    expect(new Set(red.map((p) => p.by)).size).toBe(6)
    const worth = red.map((p) => p.worth).sort((a, b) => a - b)
    worth.forEach((w, k) => expect(w / worth[0]).toBeCloseTo((k + 2) / 2))
    expect(news.filter((n) => n.kind === 'shed')).toHaveLength(6)
    // Silken petals leap no further, but shake scarlet pollen loose, which neither sun nor wind turns into another kind.
    for (const n of [1, 2]) {
      const silk = daisies(7)
      silk.ranks['spark-chain'] = n
      leaps(silk)
      const scarlet = silk.puffs.filter((p) => p.kind === 'scarlet')
      expect(scarlet).toHaveLength(SPARK_JUMPS)
      expect(Math.min(...scarlet.map((p) => p.worth)) / worth[0]).toBeCloseTo(SCARLET_TIMES[n] / COLOUR_TIMES[2])
      sweep(silk, scarlet[0].x, scarlet[0].y)
      expect(silk.pollens).toContain('scarlet')
    }
    // With two flowers the petals leap to and fro; with one they reach it once.
    expect(leaps(daisies(2)).red).toHaveLength(6)
    expect(leaps(daisies(1)).red).toHaveLength(1)
    // A bee's poppy leaps as well.
    const b = planted({ 30: 'common-daisy', 31: 'common-daisy', 32: 'common-daisy' })
    Object.assign(b.ranks, { spark: 1, gatherers: 3 })
    for (const p of b.plots) if (p) p.since = -1e9
    b.puffs = [{ ...puff(4, 5), kind: 'spark', id: 7 }]
    const flashes: News[] = []
    run(b, 6, dice(), flashes)
    expect(flashes.filter((n) => n.kind === 'shed').length).toBeGreaterThan(0)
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
  test('dandelion pollen grows a dandelion, whose seeds turn into silver pollen where they land, even in a full garden', () => {
    const burst = (ranks: Garden['ranks'], x = 4.5, y = 4.5) => {
      const s = s0()
      for (const p of s.plots) if (p) p.grown = 0
      Object.assign(s.ranks, { bloom: 1, land: 3, ...ranks })
      s.puffs = [{ ...puff(x, y), kind: 'bloom', id: 1 }]
      sweep(s, x, y)
      run(s, CLOCK_GROWS + 0.5)
      expect(s.puffs).toHaveLength(0)
      run(s, 1.1)
      expect(s.clocks).toHaveLength(0)
      expect(s.puffs.every((p) => p.kind === 'silver')).toBe(true)
      return s
    }
    const s = burst({})
    expect(s.puffs).toHaveLength(BLOOM_SEEDS[0])
    // Most of them lie beyond the reach of the click that caught it.
    expect(s.puffs.filter((p) => Math.hypot(p.x - 4.5, p.y - 4.5) > HAND_REACH[0]).length).toBeGreaterThan(BLOOM_SEEDS[0] * 0.8)
    const full = s0()
    for (const p of full.plots) if (p) p.grown = 0
    Object.assign(full.ranks, { bloom: 1, land: 3 })
    full.puffs = [{ ...puff(4.5, 4.5), kind: 'bloom', id: 1 }, ...Array.from({ length: MOST_PUFFS }, (_, n) => ({ ...puff(1, 8), id: 100 + n }))]
    sweep(full, 4.5, 4.5)
    run(full, CLOCK_GROWS + 1.6)
    expect(full.puffs.filter((p) => p.kind === 'silver')).toHaveLength(BLOOM_SEEDS[0])
    expect(burst({ 'wide-bloom': 2 }).puffs).toHaveLength(BLOOM_SEEDS[2])
    // At the edge the seeds turn back into the garden.
    const [lo, hi] = airEdges(s)
    for (const p of burst({}, lo + 0.2, hi - 0.2).puffs) for (const v of [p.x, p.y]) expect(v > lo && v < hi).toBe(true)
  })
  test('heather shakes violet pollen out of the flowers it passes, ever wider, at the last two puffs each', () => {
    const wash = (n: number) => {
      const s = s0()
      s.nextWild = 1e9
      Object.assign(s.ranks, { pollen: 1, land: 3, wave: 1, 'wide-wave': n })
      s.plots = s.plots.map((_, at) => (isOpen(s, at) ? { ...sprout('common-daisy', 1), since: -1e9, id: 100 + at } : null))
      s.puffs = [{ ...puff(0.7, 4.5), kind: 'wave', id: 1 }]
      sweep(s, 0.7, 4.5, () => 0.5)
      run(s, 5, () => 0.5)
      const from = s.puffs.filter((p) => p.hue === 3)
      return { puffs: from.length, flowers: new Set(from.map((p) => p.by)).size }
    }
    const [first, second, last] = [wash(0), wash(1), wash(2)]
    expect(first.flowers).toBeGreaterThan(5)
    expect(first.puffs).toBe(first.flowers)
    expect(second.flowers).toBeGreaterThan(first.flowers)
    expect(last.flowers).toBeGreaterThan(second.flowers)
    expect(last.puffs).toBe(2 * last.flowers)
  })
  test('sunflower pollen shakes golden pollen out of the flowers near it at once, and leaves the rest alone', () => {
    const s = planted({ 0: 'common-daisy', 1: 'common-daisy', 48: 'common-daisy' })
    s.nextWild = 1e9
    s.ranks.comet = 1
    for (const p of s.plots) if (p) p.since = -1e9
    const near = s.plots.flatMap((p, at) => (p ? [at] : []))
    const [r, c] = [Math.floor(near[0] / SIDE), near[0] % SIDE]
    s.puffs = [{ ...puff(c + 0.5, r + 0.5), kind: 'comet', id: 1 }]
    sweep(s, c + 0.5, r + 0.5, dice())
    expect(s.sunflowers).toHaveLength(1)
    run(s, 1.2)
    expect(s.puffs.every((p) => p.kind === 'golden')).toBe(true)
    expect(near.map((at) => s.puffs.filter((p) => p.by === s.plots[at]!.id).length)).toEqual([GILD_PUFFS[0], GILD_PUFFS[0], 0])
    run(s, 3)
    expect(s.sunflowers).toHaveLength(0)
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
