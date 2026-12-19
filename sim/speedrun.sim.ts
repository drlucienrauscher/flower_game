// A speedrunner: plays to the Eternal queen as fast as it can, within what a quick player can do by hand.
// RUNS=jobs.json OUT=out.json npx vitest run -c sim/vitest.config.ts sim/speedrun.sim.ts
// jobs.json holds [{ id, seed, route }]; a route says what it wants in which order, and which tricks it uses.
import { readFileSync, writeFileSync } from 'node:fs'
import { test } from 'vitest'
import type { Garden } from '../src/lib/garden'
const { canFly, canLearn, handReach, learn, newGarden, openBud, openCells, plantFirst, rank, sendQueen, step, sweep, brushes } = await import('../src/lib/garden')
const { CELLS, cell, cellBefore } = await import('../src/lib/skills')
const { familyOf } = await import('../src/lib/species')

interface Route {
  /** How many powers of ten dearer than the cheapest a cell may be and still be bought first, by cell. */
  want: Record<string, number>
  /** Once the rest of the way to the Eternal queen costs less than this many seconds of income, only that is bought. */
  rush: number
  /** A cell that costs less than this share of the pollen in hand is bought in passing. */
  snack: number
  clicks?: number
  noQueen?: boolean
  noShimmer?: boolean
  noBrush?: boolean
}

/** Every cell the Eternal queen waits for. */
const needed = new Set<string>()
const walk = (id: string) => {
  const c = cell(id)
  if (!c || needed.has(id)) return
  needed.add(id)
  const before = cellBefore(c)
  if (before) walk(before.id)
  c.joins.forEach((j) => walk(j.from))
}
walk('eternal-1')

/** Steps of a tenth of a second, as the bots play; coarser ones and an early end are for trying many routes. */
const [STEP, MOST] = [+(process.env.STEP ?? 0.1), +(process.env.MOST ?? 150) * 60]

function run(route: Route, seed: number) {
  let z = seed * 7919 + 1
  const rng = () => (z = (z * 16807) % 2147483647) / 2147483647
  const s: Garden = newGarden()
  const every = 1 / (route.clicks ?? 3)
  let [nextClick, nextLook, nextBuy, rushing, hand] = [0, 0, 0, 0, 0]
  const buys: [number, string, number][] = []
  const found: Record<string, number> = {}
  const made: number[] = []
  while (s.time < MOST && !rank(s, 'eternal')) {
    step(s, STEP, rng)
    if (s.time >= made.length) made.push(s.made)
    const rate = Math.max(0.1, (s.made - (made[Math.max(0, made.length - 21)] ?? 0)) / 20)
    if (every < 100 && s.time >= nextClick && s.puffs.length) {
      nextClick = s.time + (!route.noBrush && brushes(s) ? 0.125 : every)
      // Where the hand catches most: round one of the richest puffs; a shimmering one before all.
      const shimmer = s.puffs.find((p) => p.kind === 'shimmer')
      const rich = [...s.puffs].filter((p) => p.kind !== 'shimmer').sort((a, b) => b.worth - a.worth).slice(0, 10)
      const reach = handReach(s)
      const round = (p: { x: number; y: number }) => s.puffs.reduce((n, q) => n + (Math.hypot(q.x - p.x, q.y - p.y) < reach ? q.worth : 0), 0)
      const at = shimmer && !route.noShimmer ? shimmer : rich.map((p) => ({ p, n: round(p) })).sort((a, b) => b.n - a.n)[0]?.p
      if (at) hand += sweep(s, at.x, at.y, rng).pollen
    }
    if (s.time >= nextLook) {
      nextLook = s.time + 1
      if (s.seed) plantFirst(s, [], rng)
      for (const x of s.codex) found[familyOf(x)] ??= s.time
      s.plots.forEach((x, i) => x?.bud && openBud(s, i, [], rng))
      if (!route.noQueen) for (const f of ['royal', 'nuptial'] as const) if (canFly(s, f)) sendQueen(s, f)
    }
    if (s.time >= nextBuy) {
      nextBuy = s.time + 0.5
      const open = openCells(s)
      const rest = CELLS.filter((c) => needed.has(c.id) && (s.ranks[c.skill] ?? 0) < c.n).reduce((n, c) => n + c.price, 0)
      if (!rushing && rest - s.pollen < route.rush * rate) rushing = s.time
      const good = rushing ? open.filter((c) => needed.has(c.id)) : open
      const score = (c: (typeof CELLS)[number]) => Math.log10(c.price) - (route.want[c.id] ?? 0)
      const goal = good.sort((a, b) => score(a) - score(b))[0]
      const snack = goal && !canLearn(s, goal) ? open.filter((c) => c.price < s.pollen * route.snack).sort((a, b) => a.price - b.price)[0] : undefined
      const c = goal && canLearn(s, goal) ? goal : snack
      if (c && learn(s, c.id)) buys.push([Math.round(s.time), c.id, c.price])
    }
  }
  return { time: s.time, done: !!rank(s, 'eternal'), rushing, hand: hand / s.made, found, buys }
}

test.runIf(process.env.RUNS)('speedrun', () => {
  const jobs = JSON.parse(readFileSync(process.env.RUNS!, 'utf8')) as { id: string; seed: number; route: Route }[]
  writeFileSync(process.env.OUT!, JSON.stringify(jobs.map((j) => ({ id: j.id, seed: j.seed, ...run(j.route, j.seed) }))))
}, 3600e3)
test.runIf(process.env.NEEDED)('needed', () => writeFileSync('sim/out/needed.txt', [...needed].join(' ')))
