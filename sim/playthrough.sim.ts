// A bot that plays Humblebee with the real game rules, as fast as a diligent player could, and logs
// when each milestone happens and what it was waiting on. It knows the answer to every riddle, so its
// times are a lower bound: real players also spend time working the riddles out.
//
// For now it plays the daisy chapter, Common Daisy to Crown Daisy, to check that the chain can be
// played through and how long it takes.
//
// Run: npx vitest run -c sim/vitest.config.ts
// Settings via env: SIM_INTERVAL (seconds between the player's check-ins, default 30), SIM_RUNS,
// SIM_SEED (first run's seed), SIM_DAYS (time limit), SIM_DUMP (write sim/dump.json at the end).
import { it } from 'vitest'
import { appendFileSync, writeFileSync } from 'node:fs'
import * as G from '../src/lib/game'
import { formatDuration, formatNumber, growthNeeded } from '../src/lib/economy'
import { familyOf, species, type SpeciesId } from '../src/lib/species'
import { cantLearn, hiveRank, type HiveSkillId } from '../src/lib/hives'

const INTERVAL = Number(process.env.SIM_INTERVAL ?? 30)
const RUNS = Number(process.env.SIM_RUNS ?? 5)
const FIRST_SEED = Number(process.env.SIM_SEED ?? 1)
const LIMIT = Number(process.env.SIM_DAYS ?? 30) * 24 * 3600

type Tag = 'pollen' | 'growth' | 'seeds' | 'meadow' | 'other'

/** Seeded RNG, so runs can be repeated. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Field layout (7x7, index = row * 7 + col). The one hive stands on 24.
//
//    0  1  2  3  4  5  6     BENCH: the one bee flies right over 25 and 26. Two grown flowers of a
//    7  8  9 10 11 12 13     species there pollinate each other, and their seeds (bred from two of
//   14 15 16 17 18 19 20     it) drift off to be caught.
//   21 22 23 [H] 25 26 27    Each riddle has a spot of its own (see the steps); PARK holds grown
//   28 29 30 31 32 33 34     flowers not in use and grows spare copies, away from every spot.
//   35 36 37 38 39 40 41
//   42 43 44 45 46 47 48
const HIVE = 24
const BENCH = [25, 26]
const BENCH_PATH: G.BeePath = G.shapedPath(HIVE, { shape: 'line', way: 'right' }, 2)
const PARK = [11, 12, 13, 18, 19, 20, 27, 33, 34, 4, 5, 41]
const RING = 9 // Oxeye, Painted Daisy and Crown Daisy grow here, their rings round it
const CORNER = 0 // Golden Marguerite: alone in the corner
/** The rest of that corner, out to two patches away: all empty. */
const NOOK = [1, 2, 7, 8, 9, 14, 15, 16]
const BETWEEN = 37 // Gerbera: Goldens on 36 and 38, 30 and 44 empty
const SKY = 0 // Blue Daisy: in the top row, a column of daisies below it down to the bottom edge
const COLUMN = [7, 14, 21, 28, 35, 42]
const SHORE = 40 // Seaside Daisy: beside the bottom edge, all Blue Daisies
const EDGE = [42, 43, 44, 45, 46, 47, 48]
const PEAK = 31 // Shasta Daisy: Seaside Daisies on 37-39 and 43-47, Blue Daisies on 30 and 32
const SNOW = [37, 38, 39]
const SLOPE = [43, 44, 45, 46, 47]

/** Skills the bot buys with pollen, in this order, as soon as each is affordable. */
const WISHLIST: HiveSkillId[] = process.env.SIM_TEND === '0' ? [
  'wild-seeds', 'sweet-scent', 'worker-bee', 'longer-paths', 'seeding', 'gatherers', 'warm-hive', 'sweet-scent', 'linger',
  'tending', 'quick-fill', 'tending', 'warmer', 'tending', 'sweet-scent', 'linger',
  'warm-reach', 'warmer', 'tending', 'tending', 'nursing', 'linger', 'warmer', 'warm-reach', 'warmer',
] : [
  // Bees to tend the riddles' flowers, and paths long enough to reach them.
  'wild-seeds', 'sweet-scent', 'worker-bee', 'longer-paths', 'seeding', 'gatherers', 'tending', 'longer-paths', 'more-bees',
  'warm-hive', 'dew', 'tending', 'tending', 'longer-paths', 'sweet-scent', 'linger', 'long-spurt', 'quick-fill', 'quick-wings', 'longer-paths',
  'tending', 'long-spurt', 'longer-paths', 'tending', 'warmer', 'dew', 'heavy-dew', 'more-bees', 'nursing', 'sweet-scent', 'linger', 'long-spurt',
  'nursing', 'warm-reach', 'warmer', 'nursing', 'nursing', 'linger', 'warmer', 'warm-reach', 'warmer',
]

interface Milestone { name: string; at: number; pollen: number; skills: number; waits: Record<Tag, number> }

function play(seed: number) {
  const rng = mulberry32(seed)
  const s = G.newGame()
  const h = s.hives[0]
  let t = 0
  const milestones: Milestone[] = []
  let waits: Record<Tag, number> = { pollen: 0, growth: 0, seeds: 0, meadow: 0, other: 0 }
  let waitingOn: Tag = 'other'
  let caught = 0
  /** Seeds the current step is collecting: kept when the bag is full, others thrown away. */
  let wanted: (x: G.Seed) => boolean = () => false
  /** Flowers lost to make room, for the report. */
  let pulled = 0

  const at = (i: number) => s.plots[i]
  const grown = (i: number, id?: SpeciesId) => G.isMature(at(i)) && (!id || at(i)!.species === id)
  const isDaisy = (i: number) => !!at(i) && familyOf(at(i)!.species) === 'daisy'
  const bred = (x: G.Seed, id: SpeciesId) => x.species === id && x.parents?.[0] === id && x.parents?.[1] === id

  /** Spend pollen on the next skill of the wishlist, if it can be bought. */
  function buy() {
    const counts: Partial<Record<HiveSkillId, number>> = {}
    for (const id of WISHLIST) {
      counts[id] = (counts[id] ?? 0) + 1
      if (hiveRank(h.skills, id) >= counts[id]!) continue
      if (cantLearn(h, id)) continue
      if (s.honey < G.nextPrice(h, id)) return
      G.learnHiveSkill(s, HIVE, id)
      return
    }
  }

  /** One second of play: the game runs, and the player catches everything that drifts over the field. */
  function second() {
    // You hold one seed at a time: throw away one the step doesn't want, so the next can be caught.
    const junk = () => { for (const x of s.seeds.filter((x) => !wanted(x))) G.discardSeed(s, x.id) }
    junk()
    G.tick(s, 1, Infinity, rng)
    for (const p of [...s.puffs]) {
      if (!G.puffInField(p)) continue
      if (G.catchPuff(s, p.id).ok && p.seed) { caught++; junk() }
    }
    // Dew is clicked every few seconds, not the moment it forms.
    if (process.env.SIM_DEW !== '0' && t % 5 === 0) s.plots.forEach((_, i) => { if (G.dewReady(s, i)) G.takeDew(s, i) })
    buy()
    t++
    waits[waitingOn]++
  }

  /** Every path a bee of the hive could be drawn now: each bend of each length, patch by patch. */
  function allPaths(): G.BeePath[] {
    const out: G.BeePath[] = []
    const grow = (p: number[]) => {
      if (p.length) out.push(p)
      for (const c of G.nextPathSteps(s, h, p)) grow([...p, c])
    }
    grow([])
    return out
  }

  /**
   * Bee 0 flies the bench. Every other bee flies the path over the most growing flowers (never over
   * the bench, where it would carry other pollen to it), each to different flowers if it can.
   */
  function tendBees() {
    if (process.env.SIM_TEND === '0') return
    const growing = new Set(s.plots.flatMap((f, i) => (f && !G.isMature(f) ? [i] : [])))
    const paths = allPaths().map((p) => ({ p, cells: G.pathCells(s, h, p) })).filter((x) => !x.cells.some((c) => BENCH.includes(c)))
    for (let k = 1; k < h.bees.length; k++) {
      const best = paths.map((x) => ({ ...x, n: x.cells.filter((c) => growing.has(c)).length })).sort((a, b) => b.n - a.n || a.cells.length - b.cells.length)[0]
      if (!best || best.n === 0) continue
      for (const c of best.cells) growing.delete(c)
      if (JSON.stringify(h.bees[k].path) !== JSON.stringify(best.p)) G.setBeePath(s, HIVE, k, best.p)
    }
    if (h.bees[0] && hiveRank(h.skills, 'longer-paths') && JSON.stringify(h.bees[0].path) !== JSON.stringify(BENCH_PATH)) G.setBeePath(s, HIVE, 0, BENCH_PATH)
  }

  /** Let the player's next check-in come: the bot moves flowers and plants seeds only at check-ins. */
  function checkIn() {
    tendBees()
    const dt = INTERVAL + Math.floor(rng() * 7) - 3
    for (let k = 0; k < dt; k++) second()
    if (process.env.SIM_TRACE && t < Number(process.env.SIM_TRACE)) appendFileSync('sim/trace.txt', `t=${t} wait=${waitingOn} pollen=${Math.floor(s.honey)} plots=${s.plots.map((f, i) => (f ? `${i}:${f.species.split('-')[0]}${G.isMature(f) ? '' : '*'}` : '')).filter(Boolean).join(' ')} seeds=${s.seeds.map((x) => x.species.split('-')[0] + (x.parents ? '+' : '')).join(',')} bee=${JSON.stringify(h.bees[0]?.path ?? null)}\n`)
  }

  let spins = 0
  function* waitFor(cond: () => boolean, tag: Tag): Generator<void, void> {
    if (++spins > 100_000) throw new Error(`stuck without time passing (waiting on ${tag})`)
    while (!cond()) {
      spins = 0
      if (t > LIMIT) throw new Error('time limit')
      waitingOn = tag
      yield
    }
  }

  const note = (what: string) => { if (process.env.SIM_TRACE && t < Number(process.env.SIM_TRACE)) appendFileSync('sim/trace.txt', `  t=${t} ${what}\n`) }
  /** Patches the current riddle has set up: spare flowers are never taken from them. */
  let locked = new Set<number>()

  /**
   * Make a patch empty. A grown flower goes to the park; if the park is full, the cheapest flower there
   * (or this one, if it is cheaper still) is pulled up. A sprout is pulled up.
   */
  function clear(i: number) {
    const f = at(i)
    if (!f) return
    if (!G.isMature(f)) { G.digUp(s, i); pulled++; return }
    let free = PARK.find((p) => !at(p))
    if (free === undefined && s.plots.filter((x) => x?.species === f.species && G.isMature(x)).length <= 2)
      free = s.plots.findIndex((x, p) => !x && p !== HIVE && !locked.has(p) && !BENCH.includes(p))
    if (free === -1) free = undefined
    if (free === undefined) {
      const spare = (p: number) => s.plots.filter((x) => x?.species === at(p)!.species && G.isMature(x)).length > 2 // never the last two of its kind: it takes two to breed
      const cheapest = PARK.filter((p) => !locked.has(p) && spare(p)).sort((x, y) => species(at(x)!.species).tier - species(at(y)!.species).tier)[0]
      if (cheapest !== undefined && (species(at(cheapest)!.species).tier <= species(f.species).tier || s.plots.filter((x) => x?.species === f.species).length <= 2)) { G.digUp(s, cheapest); pulled++; free = cheapest }
    }
    if (free !== undefined) G.moveFlower(s, i, free)
    else { G.digUp(s, i); pulled++ }
  }

  /** A grown flower somewhere spare (the park first), not on the bench or a set-up patch. */
  function find(ok: (i: number) => boolean, not: number[] = []): number | undefined {
    const all = s.plots.map((_, i) => i).filter((i) => G.isMature(at(i)) && ok(i) && !BENCH.includes(i) && !locked.has(i) && !not.includes(i))
    return all.find((i) => PARK.includes(i)) ?? all[0]
  }

  /** Learn skills until a condition holds (the wishlist buys them as pollen comes in). */
  function* skill(id: HiveSkillId, rank = 1) {
    yield* waitFor(() => hiveRank(h.skills, id) >= rank, 'pollen')
  }

  /**
   * Breed seeds of a species: two grown ones on the bench pollinate each other, and the bot catches the
   * seeds that drift off. Waits until the bag holds n seeds bred from two of it. If there aren't two
   * spare, it borrows them from a set-up patch (the riddle sets that patch up again after).
   */
  function* seedsOf(id: SpeciesId, n: number): Generator<void, void> {
    const have = () => s.seeds.filter((x) => bred(x, id)).length
    wanted = (x) => bred(x, id)
    while (have() < n) {
      for (const b of BENCH) {
        if (grown(b, id)) continue
        const j = find((i) => at(i)!.species === id) ?? s.plots.map((_, i) => i).find((i) => grown(i, id) && !BENCH.includes(i))
        if (j !== undefined) { clear(b); G.moveFlower(s, j, b); continue }
        // None grown: grow one in the park from a seed of it, or wait for one growing.
        const seedOf = s.seeds.find((x) => x.species === id)
        const spot = PARK.find((p) => !at(p))
        if (seedOf && spot !== undefined) G.plant(s, seedOf.id, spot)
        else if (!s.plots.some((f) => f?.species === id && !G.isMature(f))) throw new Error(`no ${id} to breed from`)
      }
      const ready = () => BENCH.every((b) => grown(b, id))
      if (!ready()) { yield* waitFor(() => !!find((i) => at(i)!.species === id), 'growth'); continue }
      yield* waitFor(() => have() >= n || !ready(), 'seeds')
    }
  }

  /** What a set-up patch needs: a species, or any daisy. */
  type Need = SpeciesId | 'daisy'
  const fits = (i: number, need: Need) => !!at(i) && (need === 'daisy' ? isDaisy(i) : at(i)!.species === need)

  /**
   * Set up patches: move spare grown flowers in, or plant seeds bred for them, then wait for them all
   * to grow. Anything that bloomed as something else is moved away and tried again.
   */
  function* satisfy(needs: [number, Need][]): Generator<void, void> {
    for (;;) {
      for (const [c, need] of needs) {
        if (fits(c, need)) continue
        const j = find((i) => fits(i, need))
        if (j !== undefined) { clear(c); G.moveFlower(s, j, c); continue }
        const id = need === 'daisy' ? 'common-daisy' : need
        if (!s.seeds.some((x) => x.species === id)) yield* seedsOf(id, 1)
        clear(c)
        note(`plant ${id} on ${c}: ${G.plant(s, s.seeds.find((x) => x.species === id)!.id, c).message}`)
      }
      // (Breeding may borrow a set-up flower meanwhile: then the patch is filled again.)
      yield* waitFor(() => needs.every(([c]) => G.isMature(at(c))) || needs.some(([c]) => !at(c)), 'growth')
      if (needs.every(([c, need]) => fits(c, need))) return
      for (const [c, need] of needs) if (!fits(c, need)) clear(c)
    }
  }

  /**
   * A riddle: a seed bred from two of `parent`, planted on the target with the patches round it set
   * up and the `empty` ones cleared. Repeats until `want` grown flowers of `result` stand on the field.
   */
  function* sport(target: number, parent: SpeciesId, result: SpeciesId, needs: [number, Need][], empty: number[] = [], want = 1) {
    const count = () => s.plots.filter((f) => f?.species === result && G.isMature(f)).length
    while (count() < want) {
      locked = new Set([target, ...empty, ...needs.map(([c]) => c)])
      clear(target)
      for (const c of empty) clear(c)
      yield* satisfy(needs)
      yield* seedsOf(parent, 1)
      // Breeding may have borrowed from the set-up patches: set them up again if so.
      if (!needs.every(([c, need]) => grown(c) && fits(c, need))) continue
      for (const c of empty) clear(c)
      clear(target)
      G.plant(s, s.seeds.find((x) => bred(x, parent))!.id, target)
      yield* waitFor(() => G.isMature(at(target)), 'growth')
    }
    locked = new Set()
  }

  const ring = (c: number): [number, Need][] => G.orthogonalNeighbors(c).map((n) => [n, 'common-daisy'])
  const [UP, DOWN, LEFT, RIGHT] = G.orthogonalNeighbors(RING)
  const palette: [number, Need][] = [[UP, 'common-daisy'], [LEFT, 'oxeye-daisy'], [RIGHT, 'golden-marguerite'], [DOWN, 'gerbera']]
  const flanks: [number, Need][] = [[BETWEEN - 1, 'golden-marguerite'], [BETWEEN + 1, 'golden-marguerite']]
  const column: [number, Need][] = COLUMN.map((c) => [c, 'daisy'])
  const edge: [number, Need][] = EDGE.map((c) => [c, 'blue-daisy'])
  const peak: [number, Need][] = [...[...SNOW, ...SLOPE].map((c): [number, Need] => [c, 'seaside-daisy']), [PEAK - 1, 'blue-daisy'], [PEAK + 1, 'blue-daisy']]
  const kin: SpeciesId[] = ['common-daisy', 'oxeye-daisy', 'golden-marguerite', 'gerbera', 'painted-daisy', 'blue-daisy', 'seaside-daisy', 'shasta-daisy']
  const crown: [number, Need][] = [RING - 8, RING - 7, RING - 6, RING - 1, RING + 1, RING + 6, RING + 7, RING + 8].map((c, k) => [c, kin[k]])

  const steps: [string, SpeciesId, () => Generator<void, void>][] = [
    ['Common Daisy', 'common-daisy', function* () {
      // Pollen caught from the meadow buys Sweet scent, then Meadow seeds: the first two seeds come soon.
      yield* skill('wild-seeds')
      wanted = (x) => x.species === 'common-daisy'
      yield* waitFor(() => s.seeds.length > 0, 'meadow')
      G.plant(s, s.seeds[0].id, BENCH[0])
      yield* waitFor(() => s.seeds.length > 0, 'meadow')
      G.plant(s, s.seeds[0].id, BENCH[1])
      yield* waitFor(() => G.isMature(at(BENCH[0])), 'growth')
    }],
    ['Oxeye Daisy', 'oxeye-daisy', function* () {
      // The bee pollinates the bench, and Seeding lets the seeds go.
      yield* skill('worker-bee')
      yield* skill('longer-paths')
      yield* skill('seeding')
      G.setBeePath(s, HIVE, 0, BENCH_PATH)
      // Both bench patches get a Common Daisy (the first step ends as soon as one blooms).
      yield* satisfy(BENCH.map((b): [number, Need] => [b, 'common-daisy']))
      // A child of two Commons, hemmed in by four.
      yield* sport(RING, 'common-daisy', 'oxeye-daisy', ring(RING))
    }],
    ['Golden Marguerite', 'golden-marguerite', function* () {
      yield* sport(RING, 'common-daisy', 'oxeye-daisy', ring(RING), [], 2) // two Oxeyes, to breed
      // A child of two Oxeyes, alone in a corner.
      yield* sport(CORNER, 'oxeye-daisy', 'golden-marguerite', [], NOOK)
    }],
    ['Gerbera', 'gerbera', function* () {
      yield* sport(CORNER, 'oxeye-daisy', 'golden-marguerite', [], NOOK, 2)
      // A child of two Goldens, between two Goldens, its other sides open.
      yield* sport(BETWEEN, 'golden-marguerite', 'gerbera', flanks, [BETWEEN - 7, BETWEEN + 7])
    }],
    ['Painted Daisy', 'painted-daisy', function* () {
      // Three Gerberas: two to breed, one for the palette.
      yield* sport(BETWEEN, 'golden-marguerite', 'gerbera', flanks, [BETWEEN - 7, BETWEEN + 7], 3)
      // A child of two Gerberas, one of each daisy before it on its sides.
      yield* sport(RING, 'gerbera', 'painted-daisy', palette)
    }],
    ['Blue Daisy', 'blue-daisy', function* () {
      yield* sport(RING, 'gerbera', 'painted-daisy', palette, [], 2)
      // A child of two Painted Daisies, on top of a column of daisies from the bottom edge.
      yield* sport(SKY, 'painted-daisy', 'blue-daisy', column)
    }],
    ['Seaside Daisy', 'seaside-daisy', function* () {
      yield* sport(SKY, 'painted-daisy', 'blue-daisy', column, [], 2)
      // A child of two Blue Daisies, beside a field edge that is all Blue Daisies.
      yield* sport(SHORE, 'blue-daisy', 'seaside-daisy', edge)
    }],
    ['Shasta Daisy', 'shasta-daisy', function* () {
      yield* sport(SHORE, 'blue-daisy', 'seaside-daisy', edge, [], 2)
      // A child of two Seaside Daisies on the peak of a mountain of Seaside Daisies.
      yield* sport(PEAK, 'seaside-daisy', 'shasta-daisy', peak)
    }],
    ['Crown Daisy', 'crown-daisy', function* () {
      // A Common Daisy with one of each other daisy on the 8 patches round it.
      yield* sport(RING, 'common-daisy', 'crown-daisy', crown)
    }],
  ]

  let failed: string | null = null
  for (const [name, goal, step] of steps) {
    waits = { pollen: 0, growth: 0, seeds: 0, meadow: 0, other: 0 }
    const it = step()
    try {
      while (!s.codex.includes(goal)) {
        const r = it.next()
        if (r.done) break
        checkIn()
        if (t > LIMIT) break
      }
      if (!s.codex.includes(goal)) throw new Error(`the step ended without finding it (it bloomed as ${s.plots.map((f) => f?.species).filter(Boolean).join(', ')})`)
    } catch (e) {
      failed = `${name}: ${(e as Error).message}`
      if (process.env.SIM_STACK) console.log((e as Error).stack)
    }
    if (failed) break
    milestones.push({ name, at: t, pollen: s.honey, skills: Object.values(h.skills).reduce((a, b) => a + (b ?? 0), 0), waits })
  }
  if (process.env.SIM_DUMP) writeFileSync('sim/dump.json', JSON.stringify({ failed, t, seeds: s.seeds, plots: s.plots.map((p, i) => p && { i, ...p }).filter(Boolean), hive: h, codex: s.codex, honey: s.honey, milestones: milestones.map((m) => [m.name, m.at]) }, null, 1))
  return { milestones, s, caught, pulled, failed }
}

it('playthrough', () => {
  const runs = Array.from({ length: RUNS }, (_, k) => play(k + FIRST_SEED))
  const lines: string[] = [`The daisy chapter. Check-in every ${INTERVAL}s (pollen and seeds caught every second), ${RUNS} runs. Times are game time from a new garden (median run shown, min-max in brackets).`, '']
  for (const [k, r] of runs.entries()) if (r.failed) lines.push(`Run ${k + 1} stopped at ${r.failed}`)
  const names = runs.reduce((a, r) => (r.milestones.length > a.length ? r.milestones : a), runs[0].milestones).map((m) => m.name)
  let prev = 0
  lines.push('| # | Milestone | Reached at | Step took | Waiting on (median run) | Pollen then | Skill ranks |')
  lines.push('|---|---|---|---|---|---|---|')
  names.forEach((name, k) => {
    const done = runs.map((r) => r.milestones[k]).filter(Boolean)
    const ats = done.map((m) => m.at).sort((a, b) => a - b)
    const med = [...done].sort((a, b) => a.at - b.at)[Math.floor(done.length / 2)]
    if (!med) return
    const waits = Object.entries(med.waits).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([tag, v]) => `${tag} ${formatDuration(v)}`).join(', ')
    lines.push(`| ${k + 1} | ${name} | ${formatDuration(med.at)} (${formatDuration(ats[0])}–${formatDuration(ats.at(-1)!)}) | ${formatDuration(med.at - prev)} | ${waits} | ${formatNumber(med.pollen)} | ${med.skills} |`)
    prev = med.at
  })
  lines.push('', 'pollen: saving for a skill; growth: a flower growing; seeds: the bench breeding a seed; meadow: a wild seed drifting in.')
  lines.push('', `Seeds caught, per run: ${runs.map((r) => r.caught).join(', ')}. Flowers pulled up for want of room or as sprouts in the way: ${runs.map((r) => r.pulled).join(', ')}.`)
  lines.push(`Growth needed (base seconds): ${(['common-daisy', 'oxeye-daisy', 'gerbera', 'blue-daisy', 'shasta-daisy', 'crown-daisy'] as SpeciesId[]).map((x) => `${x} ${formatDuration(growthNeeded(x))}`).join(', ')}`)
  console.log(lines.join('\n'))
  writeFileSync(`sim/result-${INTERVAL}s.md`, lines.join('\n') + '\n')
}, 600_000)
