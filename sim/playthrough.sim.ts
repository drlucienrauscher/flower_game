// Simulated players, to see how the whole game paces, from the first seed to the Eternal queen.
// npx vitest run -c sim/vitest.config.ts            all players, one after another
// PLAYER=active npx vitest run -c sim/vitest.config.ts   one of them (run several at once to save time)
// Each writes sim/out/<player>.json; sim/summary.mjs gathers them into sim/result.md.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { test } from 'vitest'
import type { Garden } from '../src/lib/garden'
import type { Cell } from '../src/lib/skills'
// Price pacing to try, before the game loads: PACE=knee,k
// Price pacing to try, before the game loads: PACE=file.json holding [[ladder power of ten, paid power of ten], ...].
if (process.env.PACE) (globalThis as { __PACE?: object }).__PACE = JSON.parse(readFileSync(process.env.PACE, 'utf8'))
const { canFly, canLearn, gardenRate, pullUp, rateOf, learn, move, newGarden, openBud, openCells, plantFirst, rank, sendQueen, step, swapTimes, sweep, takeGift, isOpen } = await import('../src/lib/garden')
const { CELLS, skill, ladderPrice } = await import('../src/lib/skills')
const { SPECIES } = await import('../src/lib/species')

/** How a player plays: how often they click, which upgrades they reach for first, and how carefully they lay the garden out. */
interface Player {
  name: string
  about: string
  /** Seconds between catches by hand (Infinity: never). */
  click: number
  /** Seconds between looks at the garden: opening buds, planting seeds, taking gifts, sending the queen. */
  look: number
  /** Which open cell they want next, from those within reach. */
  pick: (s: Garden, open: Cell[]) => Cell | undefined
  /** Seconds between tidying the garden (Infinity: never). */
  tidy: number
}

const cheapest = (open: Cell[]) => [...open].sort((a, b) => a.price - b.price)[0]
/** The cheapest of a part of the comb if one is within 5x of the cheapest overall, else the cheapest. */
const leaning = (section: string) => (_s: Garden, open: Cell[]) => {
  const low = cheapest(open)
  const mine = cheapest(open.filter((c) => skill(c.skill).section === section))
  return mine && low && mine.price <= low.price * 5 ? mine : low
}
/** Waits for something dear instead of buying every trinket: skips cells far cheaper than the dearest within reach of its pollen soon. */
const saver = (s: Garden, open: Cell[]) => {
  const rate = Math.max(1, s.income + gardenRate(s) * 0.5)
  const soon = open.filter((c) => c.price <= s.pollen + rate * 90).sort((a, b) => b.price - a.price)
  return soon[0] ?? cheapest(open)
}

const PLAYERS: Player[] = [
  { name: 'active', about: 'clicks every second, looks every 2s, buys the cheapest', click: 1, look: 2, pick: (_s, o) => cheapest(o), tidy: 60 },
  { name: 'casual', about: 'clicks every 4s, looks every 8s, buys the cheapest', click: 4, look: 8, pick: (_s, o) => cheapest(o), tidy: 180 },
  { name: 'idle', about: 'clicks every 20s, looks every 30s, buys the cheapest, never tidies', click: 20, look: 30, pick: (_s, o) => cheapest(o), tidy: Infinity },
  { name: 'flowers', about: 'casual, but the flowers first', click: 4, look: 8, pick: leaning('flowers'), tidy: 180 },
  { name: 'bees', about: 'casual, but the bees first', click: 4, look: 8, pick: leaning('bees'), tidy: 180 },
  { name: 'wild', about: 'casual, but wild pollen first', click: 4, look: 8, pick: leaning('wild'), tidy: 180 },
  { name: 'saver', about: 'casual, saves for the dearest thing it can buy within 90s', click: 4, look: 8, pick: saver, tidy: 180 },
]

const fmt = (t: number) => `${Math.floor(t / 60)}m${String(Math.round(t % 60)).padStart(2, '0')}`

function play(p: Player, hours = 4) {
  let z = 12345
  const rng = () => (z = (z * 16807) % 2147483647) / 2147483647
  const s: Garden = newGarden()
  const dt = 0.1
  let [nextClick, nextLook, nextTidy, lastBuy] = [0, 0, p.tidy, 0]
  /** Each purchase: when, what, its price, and how long since the one before. */
  const buys: { t: number; id: string; price: number; wait: number }[] = []
  const found: { t: number; id: string }[] = []
  const marks: Record<string, number> = {}
  const mark = (what: string) => (marks[what] ??= s.time)
  let tick = 0
  /** Every five minutes: what the garden makes, what comes home, and what is lost. */
  const snaps: string[] = []
  let [nextSnap, hand, made0, hand0] = [0, 0, 0, 0]
  /** All pollen earned so far, every ten seconds. */
  const earned: number[] = []
  while (s.time < hours * 3600) {
    step(s, dt, rng)
    if (s.time >= nextClick) {
      nextClick = s.time + p.click
      // The richest puff in reach of the hand, as a player goes for the biggest.
      const best = [...s.puffs].sort((a, b) => b.worth - a.worth)[0]
      if (best) hand += sweep(s, best.x, best.y, rng).pollen
    }
    if (s.time >= nextLook) {
      nextLook = s.time + p.look
      if (s.seed && !plantFirst(s, [], rng)) {
        // No room for the new family: up comes the weakest flower of a kind that grows more than once.
        const count = (id: string) => s.plots.filter((x) => x?.species === id).length
        const spare = s.plots.map((x, i) => i).filter((i) => s.plots[i] && count(s.plots[i]!.species) > 1).sort((a, b) => rateOf(s, a) - rateOf(s, b))[0]
        if (spare !== undefined && pullUp(s, spare)) plantFirst(s, [], rng)
      }
      for (const b of s.scouts) if (b.doing === 'circle') takeGift(s, b.x, b.y, rng)
      s.plots.forEach((x, i) => x?.bud && openBud(s, i, [], rng))
      if (canFly(s, 'royal')) sendQueen(s, 'royal')
      if (canFly(s, 'nuptial')) sendQueen(s, 'nuptial')
    }
    if (s.time >= nextTidy) {
      nextTidy = s.time + p.tidy
      const patches = s.plots.map((_, i) => i).filter((i) => isOpen(s, i))
      for (let k = 0; k < 60; k++) {
        const [a, b] = [patches[Math.floor(rng() * patches.length)], patches[Math.floor(rng() * patches.length)]]
        if (s.plots[a] && swapTimes(s, a, b) > 1.005) move(s, a, b)
      }
    }
    if (s.time >= earned.length * 10) earned.push(s.made)
    if (s.time >= nextSnap) {
      const made = s.made - made0
      snaps.push(`${fmt(s.time)} flowers ${s.plots.filter(Boolean).length} kinds ${new Set(s.plots.flatMap((x) => (x ? [x.species] : []))).size} found ${s.codex.length} grown ${(gardenRate(s) * 60).toExponential(1)}/m bees ${(s.income * 60).toExponential(1)}/m lost ${(s.lost * 60).toExponential(1)}/m earned ${(made / 300 * 60).toExponential(1)}/m by hand ${Math.round((100 * (hand - hand0)) / Math.max(1, made))}% pollen ${s.pollen.toExponential(1)} gatherers ${rank(s, 'gatherers')} soil ${rank(s, 'soil')} land ${rank(s, 'land')}`)
      ;[nextSnap, made0, hand0] = [nextSnap + 300, s.made, hand]
    }
    for (const id of s.codex) if (!found.some((f) => f.id === id)) found.push({ t: s.time, id })
    if (tick++ % 5) continue
    // Buys as long as there is something it wants and can pay for.
    for (let n = 0; n < 5; n++) {
      const want = p.pick(s, openCells(s))
      if (!want || !canLearn(s, want)) break
      learn(s, want.id)
      buys.push({ t: s.time, id: want.id, price: want.price, wait: s.time - lastBuy })
      lastBuy = s.time
    }
    if (s.codex.length >= SPECIES.length) mark('all flowers')
    if (rank(s, 'queen')) mark('queen')
    if (rank(s, 'eternal')) {
      mark('eternal')
      break
    }
  }
  const waits = buys.map((b) => b.wait).sort((a, b) => a - b)
  const q = (f: number) => Math.round(waits[Math.min(waits.length - 1, Math.floor(f * waits.length))] ?? 0)
  const longest = [...buys].sort((a, b) => b.wait - a.wait).slice(0, 8)
  // Waits by stretch of the game: the longest in each quarter hour.
  const stretches: string[] = []
  for (let t0 = 0; t0 < s.time; t0 += 900) {
    const these = buys.filter((b) => b.t >= t0 && b.t < t0 + 900)
    stretches.push(`${fmt(t0)}–${fmt(t0 + 900)}: ${these.length} buys, longest wait ${Math.round(Math.max(0, ...these.map((b) => b.wait)))}s`)
  }
  return {
    player: p.name, about: p.about, finished: !!rank(s, 'eternal'), total: s.time, cells: buys.length, of: CELLS.length,
    marks, flowers: found.map((f) => `${fmt(f.t)} ${f.id}`),
    waits: { median: q(0.5), p90: q(0.9), longest: q(1), over60: waits.filter((w) => w > 60).length, over120: waits.filter((w) => w > 120).length, over300: waits.filter((w) => w > 300).length, waitingOver60: Math.round(waits.filter((w) => w > 60).reduce((a, b) => a + b, 0)) },
    longest: longest.map((b) => `${Math.round(b.wait)}s before ${b.id} (${b.price.toExponential(1)}) at ${fmt(b.t)}`),
    stretches,
    snaps,
    earned,
    ladder: CELLS.map((c) => [c.id, ladderPrice(c.skill, c.n), c.price]),
    buys: buys.map((b) => `${fmt(b.t)} ${b.id} ${b.price.toExponential(1)} +${Math.round(b.wait)}s`),
  }
}

const only = process.env.PLAYER
for (const p of PLAYERS.filter((x) => !only || only.split(',').includes(x.name))) {
  test(p.name, () => {
    const r = play(p, +(process.env.HOURS ?? 4))
    mkdirSync('sim/out', { recursive: true })
    writeFileSync(`sim/out/${p.name}${process.env.TAG ?? ""}.json`, JSON.stringify(r, null, 1))
  })
}
