// Simulated players, to see how the garden paces: npx vitest run -c sim/vitest.config.ts
import { writeFileSync } from 'node:fs'
import { test } from 'vitest'
import {
  STAR_TIMES, allFound, buy, canBuy, catchSeed, dropSeed, gardenRate, inShop, isFull, isOpen, move, newGarden, priceOf, rank, sow, sowing, step, swapTimes,
  sweep, valueOf, type Garden,
} from '../src/lib/garden'
import { formatNumber } from '../src/lib/format'

const MARKS = [1, 3, 5, 10, 20, 30, 45, 60, 90, 120, 180, 240, 300, 360, 480, 600]

/** A player who catches a puff every `click` seconds, plants a seed every `seed` seconds at best, and buys the cheapest upgrade. */
function play(number: number, hours: number, click: number, seed: number) {
  let z = number * 7919
  const rng = () => (z = (z * 16807) % 2147483647) / 2147483647
  const s: Garden = newGarden()
  const out: string[] = []
  const found: string[] = []
  let [nextClick, nextSeed, nextTidy, lastBuy, longest, lastFound, gap, hand, mark] = [0, 0, 60, 0, 0, 0, 0, 0, 0]
  let done = false
  while (s.time < hours * 3600) {
    step(s, 0.1, rng)
    if (s.time > nextClick) {
      nextClick = s.time + click
      const near = s.puffs.filter((p) => p.x > 0 && p.x < 7 && p.y > 0 && p.y < 7).sort((a, b) => b.worth - a.worth)[0]
      if (near) hand += sweep(s, near.x, near.y, rng).pollen
    }
    if (s.time > nextSeed && s.seeds.length) {
      nextSeed = s.time + seed
      catchSeed(s, (s.seeds.find((x) => x.fresh) ?? s.seeds[0]).id)
      const patches = s.plots.map((_, i) => i).filter((i) => isOpen(s, i))
      const worth = (i: number) => valueOf(s.plots[i]!.species) * STAR_TIMES ** s.plots[i]!.stars
      const star = patches.filter((i) => sowing(s, i) === 'star')[0]
      const free = patches.filter((i) => !s.plots[i])[0]
      const worst = patches.filter((i) => s.plots[i]).sort((a, b) => worth(a) - worth(b))[0]
      const isNew = !s.codex.includes(s.hand!)
      if (!isNew && star !== undefined && (free === undefined || rng() < 0.4)) sow(s, star)
      else if (free !== undefined) sow(s, free)
      else if (isNew || valueOf(s.hand!) > worth(worst)) sow(s, worst)
      else dropSeed(s)
      if (isNew) {
        gap = Math.max(gap, s.time - lastFound)
        lastFound = s.time
        found.push((s.time / 60).toFixed(0))
      }
    }
    // Now and then it tries a few moves and keeps the good ones.
    if (s.time > nextTidy) {
      nextTidy = s.time + 60
      const patches = s.plots.map((_, i) => i).filter((i) => isOpen(s, i))
      for (let k = 0; k < 40; k++) {
        const [a, b] = [patches[Math.floor(rng() * patches.length)], patches[Math.floor(rng() * patches.length)]]
        if (s.plots[a] && swapTimes(s, a, b) > 1.005) move(s, a, b)
      }
    }
    const want = inShop(s).filter((u) => !isFull(s, u.id)).sort((a, b) => priceOf(s, a.id) - priceOf(s, b.id))[0]
    if (want && canBuy(s, want.id)) {
      longest = Math.max(longest, s.time - lastBuy)
      lastBuy = s.time
      buy(s, want.id)
    }
    if (s.time >= (MARKS[mark] ?? Infinity) * 60) {
      out.push([
        `${MARKS[mark++]}m`, `found ${s.codex.length}`, `grow ${s.plots.filter(Boolean).length}`, `stars ${s.plots.reduce((n, p) => n + (p?.stars ?? 0), 0)}`,
        `bees ${rank(s, 'bees')}`, `soil ${rank(s, 'soil')}`, `ranks ${Object.values(s.ranks).reduce((a, b) => a + b, 0)}`,
        `open ${inShop(s).filter((u) => !isFull(s, u.id)).length}`, `air ${s.puffs.length}`, `grown ${formatNumber(gardenRate(s) * 60)}/m`,
        `home ${formatNumber(s.income * 60)}/m`, `by hand ${Math.round((hand / s.made) * 100)}%`, `longest wait ${Math.round(longest)}s`,
      ].join('  '))
      longest = 0
    }
    if (allFound(s) && !done) {
      done = true
      out.push(`ALL FOUND at ${(s.time / 60).toFixed(0)}m, longest gap ${Math.round(gap)}s`)
    }
  }
  return (`## Player ${number}: a catch every ${click}s, a seed every ${seed}s\n\n${out.map((x) => `- ${x}`).join('\n')}\n\nFound at minutes ${found.join(' ')}\n`)
}

test('playthrough', () => {
  writeFileSync('sim/result.md', '# Two simulated players\n\n' + play(1, 8, 1, 4) + play(2, 8, 5, 12))
})
