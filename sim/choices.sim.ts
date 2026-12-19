// Are there choices on the comb? Plays the game with different ways of buying, and looks at what was open at every purchase.
// WAY=cheapest,random SEED=1 TRY=1 npx vitest run -c sim/vitest.config.ts sim/choices.sim.ts
// With TRY, at every few minutes it also tries out each open cell on a copy of the garden, to see what it earns for its price.
import { mkdirSync, writeFileSync } from 'node:fs'
import { test } from 'vitest'
import type { Garden } from '../src/lib/garden'
import type { Cell } from '../src/lib/skills'
import { canFly, canLearn, gardenRate, learn, newGarden, openBud, openCells, plantFirst, rank, sendQueen, step, sweep } from '../src/lib/garden'
import { CELLS, skill } from '../src/lib/skills'

type Way = (s: Garden, open: Cell[], roll: () => number) => Cell | undefined
const byPrice = (open: Cell[]) => [...open].sort((a, b) => a.price - b.price)
const within = (open: Cell[], times: number) => {
  const all = byPrice(open)
  return all.filter((c) => c.price <= all[0].price * times)
}
const lean = (section: string): Way => (_s, open) => {
  const near = within(open, 10)
  return near.find((c) => skill(c.skill).section === section) ?? near[0]
}
/** Saves for the next soil or bee species, the great multipliers, once it costs no more than so many times the cheapest. */
const multipliers = (times: number): Way => (_s, open) =>
  within(open, times).find((c) => c.skill === 'soil' || c.skill === 'species') ?? byPrice(open)[0]
const WAYS: Record<string, Way> = {
  soil5: multipliers(5),
  soil20: multipliers(20),
  soil100: multipliers(100),
  cheapest: (_s, open) => byPrice(open)[0],
  // Any cell up to ten times the cheapest, picked by chance, and it saves for it.
  random: (_s, open, roll) => within(open, 10)[Math.floor(roll() * within(open, 10).length)],
  // The dearest of those up to ten times the cheapest.
  dearest: (_s, open) => within(open, 10).at(-1),
  flowers: lean('flowers'),
  bees: lean('bees'),
  wild: lean('wild'),
}

const dice = (seed: number) => {
  let z = (seed * 7919 + 12345) % 2147483647
  return () => (z = (z * 16807) % 2147483647) / 2147483647
}
/** Plays on for some seconds, clicking every 4s and looking every 8s. */
function live(s: Garden, rng: () => number, seconds: number, clocks = { click: 0, look: 0 }) {
  const end = s.time + seconds
  while (s.time < end) {
    step(s, 0.1, rng)
    if (s.time >= clocks.click) {
      clocks.click = s.time + 4
      let best = s.puffs[0]
      for (const p of s.puffs) if (p.worth > best.worth) best = p
      if (best) sweep(s, best.x, best.y, rng)
    }
    if (s.time >= clocks.look) {
      clocks.look = s.time + 8
      if (s.seed) plantFirst(s, [], rng)
      s.plots.forEach((x, i) => x?.bud && openBud(s, i, [], rng))
      if (canFly(s, 'royal')) sendQueen(s, 'royal')
      if (canFly(s, 'nuptial')) sendQueen(s, 'nuptial')
    }
  }
}

const SECONDS = 120
const COPIES = 6
/** What each open cell adds to what is earned over the next two minutes, against buying nothing, for the price it has. */
function tryOut(s: Garden, open: Cell[]) {
  const earns = (c?: Cell) => {
    let sum = 0
    for (let k = 0; k < COPIES; k++) {
      const copy = structuredClone(s)
      if (c) {
        copy.pollen = Math.max(copy.pollen, c.price) * 2
        learn(copy, c.id)
      }
      const made = copy.made
      live(copy, dice(k + 50), SECONDS)
      sum += copy.made - made
    }
    return sum / COPIES / SECONDS
  }
  const plain = earns()
  return {
    plain,
    cells: open.map((c) => {
      const more = earns(c) / plain - 1
      return { id: c.id, name: c.name, price: c.price, saves: c.price / plain, more, payback: more > 0.01 ? c.price / plain / more : null }
    }),
  }
}

function play(way: Way, seed: number, tries: boolean) {
  const rng = dice(seed)
  const roll = dice(seed + 999)
  const s = newGarden()
  const clocks = { click: 0, look: 0 }
  const buys: object[] = []
  const tried: object[] = []
  let want: Cell | undefined
  let nextTry = 180
  let last = 0
  while (s.time < 4 * 3600) {
    live(s, rng, 0.5, clocks)
    for (let n = 0; n < 5; n++) {
      const open = openCells(s)
      if (!want || !open.some((c) => c.id === want!.id)) want = way(s, open, roll)
      // The cheapest is looked up afresh, as a new one may have opened; the others stay with what they chose.
      if (way === WAYS.cheapest) want = way(s, open, roll)
      if (!want || !canLearn(s, want)) break
      const prices = byPrice(open)
      buys.push({
        t: s.time, id: want.id, price: want.price, wait: s.time - last, place: prices.findIndex((c) => c.id === want!.id), open: open.length,
        near2: within(open, 2).length, near5: within(open, 5).length, pay: open.filter((c) => canLearn(s, c)).length,
        kinds: new Set(within(open, 5).map((c) => skill(c.skill).section)).size, next: prices[1] ? prices[1].price / prices[0].price : null, left: s.pollen / want.price,
      })
      last = s.time
      learn(s, want.id)
      want = undefined
    }
    if (rank(s, 'eternal')) break
    if (tries && s.time >= nextTry) {
      nextTry += 300
      const open = byPrice(openCells(s)).slice(0, 12)
      if (open.length) tried.push({ t: s.time, rate: gardenRate(s), ...tryOut(s, open) })
    }
  }
  return { total: s.time, done: !!rank(s, 'eternal'), cells: buys.length, of: CELLS.length, buys, tried }
}

for (const way of (process.env.WAY ?? 'cheapest').split(',')) for (const seed of (process.env.SEED ?? '1').split(',').map(Number))
  test(`${way} ${seed}`, () => {
    const began = performance.now()
    const r = play(WAYS[way], seed, !!process.env.TRY)
    mkdirSync('sim/out', { recursive: true })
    writeFileSync(`sim/out/choices-${way}-${seed}.json`, JSON.stringify(r))
    console.log(way, seed, Math.round(r.total / 60), 'min', r.done, r.cells, 'took', Math.round((performance.now() - began) / 1000), 's')
  })
