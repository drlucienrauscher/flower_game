// Simulated players, to see how the garden paces: npx vitest run -c sim/vitest.config.ts
import { writeFileSync } from 'node:fs'
import { test } from 'vitest'
import {
  allFound, canLearn, gardenRate, isNewBud, isOpen, learn, move, newGarden, openBud, openCells, plantFirst, rank, step, swapTimes, sweep, type Garden,
} from '../src/lib/garden'
import { CELLS, SOILS } from '../src/lib/skills'
import { formatNumber } from '../src/lib/format'

const MARKS = [1, 3, 5, 10, 20, 30, 45, 60, 90, 120, 180, 240, 300, 360, 480, 600]

/** A player who catches a puff every `click` seconds, opens a bud every `bud` seconds at best, and buys the cheapest upgrade. */
function play(number: number, hours: number, click: number, bud: number) {
  let z = number * 7919
  const rng = () => (z = (z * 16807) % 2147483647) / 2147483647
  const s: Garden = newGarden()
  const out: string[] = []
  const found: string[] = []
  let [nextClick, nextBud, nextTidy, lastBuy, longest, lastFound, gap, hand, mark] = [0, 0, 60, 0, 0, 0, 0, 0, 0]
  let done = false
  let [opened, full] = [0, 0]
  let tick = 0
  while (s.time < hours * 3600) {
    step(s, 0.1, rng)
    if (s.time > nextClick) {
      nextClick = s.time + click
      const near = s.puffs.filter((p) => p.x > 1 && p.x < 8 && p.y > 1 && p.y < 8).sort((a, b) => b.worth - a.worth)[0]
      if (near) hand += sweep(s, near.x, near.y, rng).pollen
    }
    if (s.seed && s.time > 8) {
      plantFirst(s)
      found.push('0')
    }
    const buds = s.plots.flatMap((p, i) => (p?.bud ? [i] : []))
    if (s.time > nextBud && buds.length) {
      nextBud = s.time + bud
      const fresh = buds.find((i) => isNewBud(s, s.plots[i]!))
      const had = s.codex.length
      if (fresh === undefined || !openBud(s, fresh, [], rng)) {
        if (fresh !== undefined) full += bud
        const own = buds.find((i) => !isNewBud(s, s.plots[i]!))
        if (own !== undefined && openBud(s, own, [], rng)) opened++
      } else opened++
      if (s.codex.length > had) {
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
        `${MARKS[mark++]}m`, `found ${s.codex.length}`, `kinds ${new Set(s.plots.flatMap((p) => p?.species ?? [])).size}`, `grow ${s.plots.filter(Boolean).length}`,
        `buds opened ${opened}`, `bees ${rank(s, 'gatherers')}`, `soil ${SOILS.reduce((n, id) => n + rank(s, id), 0)}`, `cells ${Object.values(s.ranks).reduce((a, b) => a + b, 0)}/${CELLS.length}`,
        `open ${openCells(s).length}`, `land ${rank(s, 'land')}`, `air ${s.puffs.length}`, `grown ${formatNumber(gardenRate(s) * 60)}/m`,
        `home ${formatNumber(s.income * 60)}/m`, `by hand ${Math.round((hand / s.made) * 100)}%`, `longest wait ${Math.round(longest)}s`, `full ${full}s`,
      ].join('  '))
      longest = 0
    }
    if (allFound(s) && !done) {
      done = true
      out.push(`ALL FOUND at ${(s.time / 60).toFixed(0)}m, longest gap ${Math.round(gap)}s`)
    }
  }
  return (`## Player ${number}: a catch every ${click}s, a bud every ${bud}s\n\n${out.map((x) => `- ${x}`).join('\n')}\n\nFound at minutes ${found.join(' ')}\n`)
}

test('playthrough', () => {
  writeFileSync('sim/result.md', '# Two simulated players\n\n' + play(1, 6, 1, 2) + play(2, 6, 5, 8))
})
