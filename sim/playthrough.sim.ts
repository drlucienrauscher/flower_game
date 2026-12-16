// Simulated players, to see how the garden paces: npx vitest run -c sim/vitest.config.ts
import { writeFileSync } from 'node:fs'
import { test } from 'vitest'
import {
  allFound, canLearn, catchSeed, dropSeed, gardenRate, isOpen, learn, move, newGarden, openCells, rank, sow, sowing, step, swapTimes, sweep, valueOf, type Garden,
} from '../src/lib/garden'
import { CELLS, SOILS, starTimes } from '../src/lib/skills'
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
  let tick = 0
  while (s.time < hours * 3600) {
    step(s, 0.1, rng)
    if (s.time > nextClick) {
      nextClick = s.time + click
      const near = s.puffs.filter((p) => p.x > 1 && p.x < 8 && p.y > 1 && p.y < 8).sort((a, b) => b.worth - a.worth)[0]
      if (near) hand += sweep(s, near.x, near.y, rng).pollen
    }
    if (s.time > nextSeed && s.seeds.length) {
      nextSeed = s.time + seed
      catchSeed(s, (s.seeds.find((x) => x.fresh) ?? s.seeds[0]).id)
      const patches = s.plots.map((_, i) => i).filter((i) => isOpen(s, i))
      const worth = (i: number) => valueOf(s.plots[i]!.species) * starTimes(rank(s, 'star-shine')) ** s.plots[i]!.stars
      const star = patches.filter((i) => sowing(s, i) === 'star')[0]
      const free = patches.filter((i) => !s.plots[i])[0]
      const worst = patches.filter((i) => s.plots[i]).sort((a, b) => worth(a) - worth(b))[0]
      const isNew = !s.codex.includes(s.hand!)
      if (!isNew && star !== undefined && (free === undefined || rng() < 0.4)) sow(s, star, [], rng)
      else if (free !== undefined) sow(s, free, [], rng)
      else if (isNew || valueOf(s.hand!) > worth(worst)) sow(s, worst, [], rng)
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
    if (tick++ % 10) continue
    const want = openCells(s).sort((a, b) => a.price - b.price)[0]
    if (want && canLearn(s, want)) {
      longest = Math.max(longest, s.time - lastBuy)
      lastBuy = s.time
      learn(s, want.id)
    }
    if (s.time >= (MARKS[mark] ?? Infinity) * 60) {
      out.push([
        `${MARKS[mark++]}m`, `found ${s.codex.length}`, `grow ${s.plots.filter(Boolean).length}`, `stars ${s.plots.reduce((n, p) => n + (p?.stars ?? 0), 0)}`,
        `bees ${rank(s, 'gatherers')}`, `soil ${SOILS.reduce((n, id) => n + rank(s, id), 0)}`, `cells ${Object.values(s.ranks).reduce((a, b) => a + b, 0)}/${CELLS.length}`,
        `open ${openCells(s).length}`, `land ${rank(s, 'land')}`, `air ${s.puffs.length}`, `grown ${formatNumber(gardenRate(s) * 60)}/m`,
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
