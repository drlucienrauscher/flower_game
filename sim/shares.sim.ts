// What the worker bees and the gatherers each bring home, stage by stage: a hive with every comb cell up
// to a price, a garden of the newest flowers it can tend, and nobody clicking.
// Run: npx vitest run -c sim/vitest.config.ts sim/shares.sim.ts
import { it } from 'vitest'
import { writeFileSync } from 'node:fs'
import { FIELD_CELLS, FIELD_SIDE, flowerLevel, formatNumber, honeyPerSecond, NECTAR_SECONDS, growthNeeded } from '../src/lib/economy'
import { HIVE_CELLS, TENDING_CLUSTERS, cellPrice, basketSize, beeCount, beeSpecies, gathererCarry, gathererCount, pathLength, wildWorth } from '../src/lib/hives'
import { SPECIES, type SpeciesId } from '../src/lib/species'
import { newGame, resetBees, tick, tooHeavy, type Bee, type GameState, type Gatherer } from '../src/lib/game'

const MINUTES = 10
const AT = 24
/** Round trips from the hive: rings of patches, each bee its own way, as long as a path may be. */
function loop(k: number, length: number): number[] {
  const way = [[0, -1], [1, 0], [0, 1], [-1, 0]][k % 4]
  const side = [-way[1], way[0]]
  const far = Math.min(3, Math.max(1, Math.ceil(length / 2) - (k >= 4 ? 1 : 0)))
  const spots: [number, number][] = []
  for (let n = 1; n <= far; n++) spots.push([way[0] * n, way[1] * n])
  for (let w = 1; spots.length < length && w <= 3; w++)
    for (let n = 0; n < far && spots.length < length; n++) {
      const d = w % 2 ? far - n : n + 1
      spots.push([way[0] * d + side[0] * w, way[1] * d + side[1] * w])
    }
  return spots.slice(0, length).filter(([x, y]) => Math.abs(x) <= 3 && Math.abs(y) <= 3).map(([x, y]) => AT + x + y * FIELD_SIDE)
}

function stage(budget: number) {
  const s: GameState = newGame()
  const h = s.hives[0]
  h.at = AT
  h.skills = {}
  for (const c of HIVE_CELLS) if (cellPrice(c) <= budget) h.skills[c.skill] = (h.skills[c.skill] ?? 0) + 1
  const level = Math.max(1, ...TENDING_CLUSTERS.flatMap((c) => c.steps).filter(([, p]) => p <= budget).map(([l]) => l))
  const known = SPECIES.filter((x) => flowerLevel(x.id) <= level + 1e-9).sort((a, b) => flowerLevel(b.id) - flowerLevel(a.id)).slice(0, 4)
  const set: (SpeciesId | null)[] = Array.from({ length: FIELD_CELLS }, (_, i) => (i === AT ? null : known[(i * 5 + Math.floor(i / 7)) % known.length].id))
  s.codex = SPECIES.filter((x) => flowerLevel(x.id) <= level + 1e-9).map((x) => x.id)
  resetBees(h)
  h.bees.forEach((b, k) => { b.path = loop(k, pathLength(h)) })
  // The bees' paths are planted; of the rest of the field, a third.
  const onPath = new Set(h.bees.flatMap((b) => b.path))
  set.forEach((_, i) => { if (!onPath.has(i) && i % 3) set[i] = null })
  set.forEach((id, i) => { s.plots[i] = id && { id: s.nextId++, species: id, growth: growthNeeded(id) } })
  let bees = 0
  let gathered = 0
  let drifting = 0
  let n = 0
  let pulled = 0
  let heavy = 0
  let seed = 7
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let t = 0; t < (MINUTES + 2) * 60; t += 0.5) {
    const before = s.honey
    const clock = s.clock ?? 0
    tick(s, 0.5, Infinity, rng)
    if (t >= 120) {
      const home = (list: (Bee | Gatherer)[]) => list.reduce((sum, b) => sum + (b.brought ?? []).reduce((x, d) => x + (d.at > clock ? d.honey : 0), 0), 0)
      const [b, g] = [home(h.bees), home(h.gatherers ?? [])]
      bees += b
      gathered += g
      pulled += s.honey - before - b - g
      for (const p of s.puffs) if (!p.seed) { drifting++; if (tooHeavy(s, p)) heavy++ }
      n++
    }
    set.forEach((id, i) => { const f = s.plots[i]; if (f && id) { f.species = id; delete f.petals; delete f.bite; delete f.breaking } })
  }
  const flower = honeyPerSecond(known[0].id) * NECTAR_SECONDS * beeSpecies(h).honey
  return [budget.toExponential(0), level.toFixed(2), `${beeCount(h)}x${pathLength(h)}/${basketSize(h)}`, gathererCount(h), formatNumber(flower), (wildWorth(h) / flower).toPrecision(2), (gathererCarry(h) / flower).toPrecision(2),
    formatNumber(bees / MINUTES), formatNumber(gathered / MINUTES), formatNumber(pulled / MINUTES), `${Math.round((100 * (gathered + pulled)) / (gathered + bees + pulled))}%`, (drifting / n).toFixed(0), `${Math.round((100 * heavy) / Math.max(1, drifting))}%`]
}

it('worker bees and gatherers', { timeout: 600000 }, () => {
  const rows = [1e2, 1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10, 1e11, 1e12, 1e14, 1e16, 1e18, 1e20].map(stage)
  const head = ['Cells up to', 'Flower level', 'Bees x path / basket', 'Gatherers', 'Best flower', 'Wild puff / flower', 'Basket / flower', 'Worker bees /min', 'Gatherers /min', 'Pull /min', 'Free share', 'Puffs', 'Too heavy']
  writeFileSync('sim/shares.md', [head, head.map(() => '---'), ...rows].map((r) => `| ${r.join(' | ')} |`).join('\n') + '\n')
})
