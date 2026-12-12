// A bot that plays Bloomcraft with the real game rules, as fast as a diligent player could, and logs
// when each milestone happens and what it was waiting on. It knows the answer to every puzzle, so its
// times are a lower bound: real players also spend time working the riddles out.
//
// Run: npx vitest run -c sim/vitest.config.ts
// Settings via env: SIM_INTERVAL (seconds between the player's check-ins, default 30), SIM_RUNS.
import { it } from 'vitest'
import { appendFileSync, writeFileSync } from 'node:fs'
import * as G from '../src/lib/game'
import { flowerValue, formatDuration, formatNumber, growthNeeded } from '../src/lib/economy'
import { SPECIES, familyOf, species, type FamilyId, type SpeciesId } from '../src/lib/species'
import { HIVE_SKILLS, beeSpecies, cantLearn, forageFamilies, hiveSkill, pointCost, pointsSpent, type HiveSkillId } from '../src/lib/hives'

const INTERVAL = Number(process.env.SIM_INTERVAL ?? 30)
const RUNS = Number(process.env.SIM_RUNS ?? 5)
const FIRST_SEED = Number(process.env.SIM_SEED ?? 1)
const LIMIT = Number(process.env.SIM_DAYS ?? 120) * 24 * 3600

type Tag = 'honey' | 'growth' | 'forage' | 'bees' | 'other'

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

// Field layout (7x7, index = row * 7 + col). The one hive stands on 24 for good, facing right.
//
//    0  1  2  3  4  5  6     Every patch is open. Breeding spots, where bee 0 crosses a donor (first
//    7  8  9 10 11 12 13     stop) with a receiver:
//   14 15 16 17 18 19 20     - early, the right path: donor 25, receiver 26;
//   21 22 23 [H] 25 26 27    - once the side paths are learned, the up path: donor 17, receiver 10, with
//   28 29 30 31 32 33 34       the donor's bed on 16 and 18 (a row), 11 (lily corner, tulip square) or 9
//   35 36 37 38 39 40 41       and 11 (orchid T).
//   42 43 44 45 46 47 48     Once crosses move up, the right path is the copy bench: a flower on 26
//                            pollinated from 25 gives seeds to grow more of it (27 stays empty).
interface Spot { donor: number; receiver: number; way: 'right' | 'up'; around: number[] }
const RIGHT: Spot = { donor: 25, receiver: 26, way: 'right', around: [18, 32, 19, 33] }
const UP: Spot = { donor: 17, receiver: 10, way: 'up', around: [9, 11, 16, 18] }
const BENCH = [25, 26, 27]
const SOLO = 40 // a lone patch, its neighbours kept empty
const GROW = 31 // where slow hybrids grow: on the down path, so a bee tends them
const TARGET = 29 // sport target; its inducer stands on 36, its other neighbours stay empty
const INDUCER = 36
const NURSERY = 37 // orchids grow here, clinging to a daisy on 38
const HOST = 38

/** The Foraging node that unlocks each family's wild seeds. */
const FORAGE_NODE: Partial<Record<FamilyId, HiveSkillId>> = Object.fromEntries(HIVE_SKILLS.filter((x) => x.family).map((x) => [x.family, x.id]))

/**
 * Skills the bot spends points on, beyond what a step needs, in order: more bees and quicker
 * foraging first, then wings and comb. Tending bees alternates with these once the Gerbera is found
 * (a tended lone Common Daisy blooms as a Gerbera, which would spoil the Golden Marguerite's common
 * receiver).
 */
const GENERAL: HiveSkillId[] = ['quick-foraging', 'more-bees', 'quick-foraging', 'more-bees', 'bent-paths', 'quick-wings', 'bent-paths', 'comb', 'more-bees', 'quick-wings', 'comb', 'quick-foraging', 'quick-wings', 'comb', 'quick-ripening', 'comb', 'quick-ripening', 'bigger-bag', 'bigger-bag', 'bigger-bag']

interface Milestone { name: string; at: number; honey: number; tending: number; points: number; bees: string; waits: Record<Tag, number> }

function play(seed: number) {
  const rng = mulberry32(seed)
  const s = G.newGame()
  const h = s.hives[0]
  let t = 0
  const milestones: Milestone[] = []
  let waits: Record<Tag, number> = { honey: 0, growth: 0, forage: 0, bees: 0, other: 0 }
  /** What the bot is waiting on during the check-in under way. */
  let waitingOn: Tag = 'other'
  /** Cells the current step controls: the farm keeps off them, and wild sprouts sown there are moved. */
  let reserved = new Set<number>()
  /** Flowers the current step put where they stand: nothing else moves them. */
  let placed = new Set<number>()
  /** Growing flowers the step waits on: spare bees fly paths over them so they are tended. */
  const priority = new Set<number>()
  /** True while the first bee is crossing the donor and receiver: no other bee may fly over the spot. */
  let crossing = false
  /** True while the step's sport would be spoiled by a sprout beside it: no foraging just for honey. */
  let quiet = false
  /** True while a cross is set up on the breeding spot. */
  let crossSet = false
  /** True while bee 0 flies the copy bench. */
  let benching = false
  /** The family whose wild seeds the bot is waiting for. */
  let fetching: FamilyId | null = null
  /** A wild seed the bot is watching for, and where it goes. */
  let catching: { id: SpeciesId; at: number } | null = null
  /** Species the step waits for a seed of: the chores keep these from farm seed heads. */
  const wanted = new Set<SpeciesId>()
  /** Honey the current step is saving for, so the chores don't spend it. */
  let saving = 0
  /** Where crosses happen now: the right path at first, the up path once the side paths are learned. */
  let spot: Spot = RIGHT
  const DONOR = () => spot.donor
  const RECEIVER = () => spot.receiver
  let earned = 0
  let copies = 0
  let dug = 0

  const permanent = () => {
    const out = new Set<number>()
    if (s.codex.some((x) => familyOf(x) === 'orchid') || forageFamilies(h.skills).includes('orchid')) out.add(HOST).add(NURSERY)
    return out
  }
  const benchCells = () => (benching ? BENCH : [])
  const blocked = (i: number) => reserved.has(i) || permanent().has(i) || benchCells().includes(i)
  const awakePaths = () => {
    const paths = G.hivePaths(h)
    return h.bees.filter((b) => !b.asleep).map((b) => paths[b.path % paths.length])
  }
  const onPath = (i: number) => G.hivePaths(h).some((p) => p.includes(i))

  /** Bag seeds the bot is keeping for a step: never thrown away. */
  const held = new Set<number>()

  /** Throw away the cheapest seed the bot doesn't need, to make room. False if there is none. */
  function discardOne(): boolean {
    const spare = s.seeds.filter((x) => !held.has(x.id) && s.codex.includes(x.species)).sort((a, b) => flowerValue(a.species) - flowerValue(b.species))[0]
    if (!spare) return false
    G.discardSeed(s, spare.id)
    return true
  }

  /** Harvest a seed head the bot has no use for, and throw its seed away (and only that seed). */
  function harvestJunk(i: number) {
    const before = new Set(s.seeds.map((x) => x.id))
    if (!G.harvestPod(s, i).ok) return
    for (const seed of [...s.seeds]) if (!before.has(seed.id)) G.discardSeed(s, seed.id)
  }

  /** Rare flowers pulled up, for debugging. */
  const lost: string[] = []
  function pull(i: number) {
    const f = s.plots[i]
    if (f && species(f.species).tier > 1) lost.push(`${f.species}@${i} in ${stepName} t=${t}`)
    G.digUp(s, i)
  }

  /** Cells next to what the step controls: a sprout moved there could spoil a sport. */
  const nearStep = (i: number) => G.orthogonalNeighbors(i).some((n) => blocked(n))
  /** An empty patch to move a flower out of the way to: off the bee paths if it can be, away from the step. */
  function parking(orchid: boolean): number | undefined {
    const free = s.plots.map((_, i) => i).filter((i) => !s.plots[i] && !G.isTaken(s, i) && !blocked(i) && !nearStep(i))
    const hosted = (i: number) => G.orthogonalNeighbors(i).some((n) => G.isTaken(s, n) || (G.isMature(s.plots[n]) && familyOf(s.plots[n]!.species) !== 'orchid'))
    const ok = orchid ? free.filter(hosted) : free
    return ok.find((i) => !onPath(i)) ?? ok[0]
  }
  /** Move the flower on i out of the way, or pull it up if there is nowhere to put it. */
  function relocate(i: number) {
    const f = s.plots[i]
    if (!f) return
    const orchid = familyOf(f.species) === 'orchid' && !G.isMature(f)
    let to = parking(orchid)
    const many = (id: SpeciesId) => s.plots.filter((g) => g?.species === id).length > 1
    if (to === undefined && (species(f.species).tier > 1 || !many(f.species))) {
      // A full field: pull up a common flower or a spare copy the step doesn't use, and park it there.
      const spareOnes = s.plots.map((_, j) => j)
        .filter((j) => j !== i && s.plots[j] && (species(s.plots[j]!.species).tier === 1 || many(s.plots[j]!.species)) && !blocked(j) && !nearStep(j) && !placed.has(s.plots[j]!.id))
        .sort((a, b) => flowerValue(s.plots[a]!.species) - flowerValue(s.plots[b]!.species))
      if (spareOnes.length) { pull(spareOnes[0]); to = parking(orchid) }
    }
    if (to !== undefined) G.moveFlower(s, i, to)
    else { pull(i); dug++ }
  }

  /** What a player does at every check-in, besides the step at hand. */
  function chores() {
    // A longer breeding path (Mason bees reach further) gets its new patches kept empty too.
    if (crossSet) for (const c of beyond()) { reserved.add(c); if (s.plots[c] && !placed.has(s.plots[c]!.id)) relocate(c) }
    // Wild sprouts the bees sowed on the step's patches, and orchids with nothing to cling to, move.
    for (const c of [...reserved, ...benchCells()]) {
      const f = s.plots[c]
      if (f && ((!G.isMature(f) && !f.regrowing) || benchCells().includes(c)) && !placed.has(f.id)) relocate(c)
    }
    for (let c = 0; c < s.plots.length; c++) if (G.needsHost(s, c) && !placed.has(s.plots[c]!.id)) relocate(c)
    // Farm: grown flowers make honey when a bee visits; seed heads are harvested so they bloom again.
    for (let i = 0; i < s.plots.length; i++) {
      const f = s.plots[i]
      if (blocked(i) || !f?.pod || f.pod.left > 0 || G.bagFull(s)) continue
      // Not while it holds up an orchid sprout: harvesting makes it a sprout too, and the orchid
      // would stop growing.
      if (G.orthogonalNeighbors(i).some((n) => s.plots[n] && familyOf(s.plots[n]!.species) === 'orchid' && !G.isMature(s.plots[n]))) continue
      if (wanted.has(f.pod.species)) {
        if (s.seeds.some((x) => x.species === f.pod!.species) || (G.bagFull(s) && !discardOne())) continue
        G.harvestPod(s, i)
        held.add(s.seeds.at(-1)!.id)
      } else harvestJunk(i)
    }
    // Foraging: the family the step waits for, else the best one for honey, unless a sport is near.
    const families = forageFamilies(h.skills)
    const want = fetching ?? (quiet ? null : (families.at(-1) ?? null))
    if (h.forage.family !== want) G.setForage(s, h.at, want)
    if (fetching) {
      // Bees only sow on empty patches of their paths: make room if every one is taken.
      const cells = [...new Set(awakePaths().flat())]
      if (!cells.some((c) => !s.plots[c] && !G.isTaken(s, c))) {
        const victim = cells
          .filter((c) => G.isMature(s.plots[c]) && !blocked(c) && !placed.has(s.plots[c]!.id))
          .sort((a, b) => Number(familyOf(s.plots[a]!.species) === fetching) - Number(familyOf(s.plots[b]!.species) === fetching) || flowerValue(s.plots[a]!.species) - flowerValue(s.plots[b]!.species))[0]
        if (victim !== undefined) {
          if (species(s.plots[victim]!.species).tier > 1) relocate(victim)
          else pull(victim)
        }
      }
    }
    // Skill points with spare honey, each spent at once; and the hive evolves as soon as it can.
    while (s.honey - saving >= 2 * pointCost(h.points) && G.buyHivePoint(s, h.at).ok);
    while (G.freePoints(h) > 0) {
      const id = nextSkill()
      if (!id || !G.learnHiveSkill(s, h.at, id).ok) break
    }
    G.evolveHive(s, h.at)
    // Bee 0 flies the copy bench while it is in use, else the breeding path. The others first tend
    // the growing flowers the step waits on (on paths that keep off the breeding spot while a cross
    // is under way: a second bee there would carry pollen between the donor's bed and the receiver),
    // then work paths over the farm.
    const paths = G.hivePaths(h)
    const dirs = G.pathDirections(h)
    const breed = dirs.indexOf(spot.way)
    const first = benching ? dirs.indexOf('right') : breed
    const keepOff = new Set([...(crossing ? [spot.donor, spot.receiver, ...spot.around] : []), ...benchCells()])
    const clear = (p: number[]) => !p.some((c) => keepOff.has(c))
    const growing = [...priority].filter((c) => s.plots[c] && !G.isMature(s.plots[c]) && !paths[first]?.includes(c))
    const tend = growing.flatMap((c) => {
      const k = paths.map((p, k) => [p, k] as const).filter(([p, k]) => k !== first && k !== breed && p.includes(c) && clear(p)).sort((a, b) => a[0].indexOf(c) - b[0].indexOf(c))[0]?.[1]
      return k === undefined ? [] : [k]
    })
    const farm = paths.flatMap((p, k) => (k !== first && k !== breed && p.length && clear(p) ? [k] : []))
    const others = [...new Set([...tend, ...farm])]
    h.bees.forEach((b, k) => {
      const want = k === 0 ? first : others.length ? others[(k - 1) % others.length] : first
      if (b.path !== want) G.setBeePath(s, h.at, k, want)
    })
  }

  /** The next skill to spend a point on: Tending bees every other point once the Gerbera is found. */
  function nextSkill(): HiveSkillId | null {
    const tending = h.skills.tending ?? 0
    if (s.codex.includes('gerbera') && !cantLearn(h.skills, 'tending') && tending <= pointsSpent(h.skills) - tending) return 'tending'
    const seen: Partial<Record<HiveSkillId, number>> = {}
    for (const id of GENERAL) {
      seen[id] = (seen[id] ?? 0) + 1
      if ((h.skills[id] ?? 0) < seen[id]! && !cantLearn(h.skills, id)) return id
    }
    if (s.codex.includes('gerbera') && !cantLearn(h.skills, 'tending')) return 'tending'
    return null
  }

  /** Let one check-in interval pass. */
  function pass() {
    chores()
    const honeyBefore = s.honey
    // Real check-ins are never perfectly regular.
    const dt = INTERVAL + Math.floor(rng() * 7) - 3
    // The game itself runs every frame; one-second steps are close enough (in one long step every
    // flower would grow the whole time before any bee could tend it).
    for (let done = 0; done < dt; done++) {
      G.tick(s, Math.min(1, dt - done), Infinity, rng)
      // The opening is played with the page in view: until Wild sowing, the player clicks every puff
      // of pollen (a puff drifts for 8 seconds, so one look a second catches them all). After that
      // the bot clicks nothing, so its times are those of a player who never catches pollen.
      if (!h.skills['wild-sowing']) for (const p of [...s.puffs]) G.catchPuff(s, p.id)
      // A player waiting for a wild seed watches for it, and moves it the moment it lands.
      if (catching && !s.plots[catching.at]) {
        const j = spare(catching.id, catching.at, true)
        if (j !== undefined) { moveTo(j, catching.at); catching = null }
      }
    }
    t += dt
    waits[waitingOn] += dt
    if (process.env.SIM_TRACE && Math.floor(t / 600) !== Math.floor((t - dt) / 600)) appendFileSync("sim/trace.txt", `t=${t} step=${stepName} wait=${waitingOn} ms=${Date.now() - started}\n`)
    earned += s.honey - honeyBefore
  }

  let spins = 0
  let stepName = ''
  const started = Date.now()
  function* waitFor(cond: () => boolean, tag: Tag): Generator<void, void> {
    if (++spins > 200_000) throw new Error(`stuck without time passing (waiting on ${tag})`)
    while (!cond()) {
      spins = 0
      if (t > LIMIT) throw new Error('time limit')
      waitingOn = tag // pass() counts the check-in's real length against it
      yield
    }
  }

  function* honeyFor(amount: number): Generator<void, void> {
    saving = amount
    yield* waitFor(() => s.honey >= amount, 'honey')
    saving = 0
  }

  /** Learn a hive skill up to a rank: buy points with honey, open its row with other skills, learn what it needs first. */
  function* learn(id: HiveSkillId, rank = 1): Generator<void, void> {
    while ((h.skills[id] ?? 0) < rank) {
      if (G.freePoints(h) < 1) {
        yield* honeyFor(pointCost(h.points))
        G.buyHivePoint(s, h.at)
        continue
      }
      if (!cantLearn(h.skills, id)) { G.learnHiveSkill(s, h.at, id); continue }
      const req = hiveSkill(id).requires
      if (req && (h.skills[req.id] ?? 0) < req.rank) { yield* learn(req.id, req.rank); continue }
      const filler = nextSkill()
      if (!filler || filler === id) throw new Error(`can't open the row for ${id}`)
      G.learnHiveSkill(s, h.at, filler)
    }
  }

  /** Empty a patch: move a rare flower out of the way, pull up a common one. */
  function* clear(i: number): Generator<void, void> {
    const f = s.plots[i]
    if (!f) return
    if (species(f.species).tier > 1) relocate(i)
    else pull(i)
    yield* []
  }

  /** Put a flower on a patch, as part of the step. */
  function moveTo(from: number, to: number) {
    G.moveFlower(s, from, to)
    placed.add(s.plots[to]!.id)
  }
  function plantSeed(seedId: number, i: number) {
    if (!G.plant(s, seedId, i).ok) throw new Error(`could not plant on ${i}`)
    held.delete(seedId)
    placed.add(s.plots[i]!.id)
  }

  /**
   * A flower of this species the step may take, other than the one on `not`: grown (and in bloom, if
   * any is) or, when fresh, a sprout that hasn't bloomed yet (so it blooms, and maybe sports, where it
   * goes). Flowers the step has placed, and the host and nursery, stay where they are.
   */
  function spare(id: SpeciesId, not: number, fresh: boolean | 'any'): number | undefined {
    const out: number[] = []
    for (let j = 0; j < s.plots.length; j++) {
      const f = s.plots[j]
      if (j === not || f?.species !== id || placed.has(f.id) || j === HOST || benchCells().includes(j)) continue
      if (fresh === 'any' || (fresh ? !G.isMature(f) && !f.regrowing : G.isMature(f))) out.push(j)
    }
    const growth = (j: number) => s.plots[j]!.growth / growthNeeded(id)
    return out.sort((a, b) => Number(!!s.plots[a]!.pod) - Number(!!s.plots[b]!.pod) || growth(b) - growth(a))[0]
  }

  /** Wait for a seed head on this patch to ripen and throw its seed away, so the flower blooms again. */
  function* unpod(i: number): Generator<void, void> {
    if (!s.plots[i]?.pod) return
    yield* waitFor(() => !s.plots[i]?.pod || (s.plots[i]!.pod!.left <= 0 && (!G.bagFull(s) || discardOne())), 'bees')
    if (s.plots[i]?.pod) harvestJunk(i)
  }

  /**
   * Put a young flower of this species on a patch: a spare sprout, a seed from the bag, a wild seed
   * the bees bring (for a family's Common flowers), or a seed bred on the copy bench.
   */
  function* put(i: number, id: SpeciesId, fresh: boolean): Generator<void, void> {
    for (let n = 0; ; n++) {
      if (n > 1000) throw new Error(`can't put ${id} on ${i}`)
      const f = s.plots[i]
      const young = (g: G.Flower | null) => g?.species === id && !G.isMature(g) && !g.regrowing
      if (young(f)) { placed.add(f!.id); return }
      if (f) yield* clear(i)
      const j = spare(id, i, true)
      if (j !== undefined) {
        yield* clear(i)
        moveTo(j, i)
        return
      }
      const seed = s.seeds.find((x) => x.species === id)
      if (seed) {
        yield* clear(i)
        plantSeed(seed.id, i)
        return
      }
      if (species(id).tier === 1) {
        // Wild: let the bees bring one and move it here before it blooms, or keep a seed of it from a
        // seed head on the farm (with Tending bees a wild sprout may bloom before the next check-in).
        const fam = familyOf(id)
        const node = FORAGE_NODE[fam]
        if (node) yield* learn(node)
        const before = fetching
        fetching = fam
        wanted.add(id)
        catching = { id, at: i }
        yield* waitFor(() => spare(id, i, true) !== undefined || young(s.plots[i]) || s.seeds.some((x) => x.species === id), 'forage')
        wanted.delete(id)
        catching = null
        fetching = before
        continue
      }
      void fresh
      yield* copy(id, 1)
    }
  }

  function* grow(cells: number[]) {
    for (const c of cells) if (s.plots[c]) priority.add(c)
    yield* waitFor(() => cells.every((c) => G.isMature(s.plots[c])), 'growth')
    for (const c of cells) priority.delete(c)
  }

  /** Grow a flower of this species on a patch; fresh: one that blooms there, for a sport. */
  function* have(i: number, id: SpeciesId, fresh = false): Generator<void, void> {
    const f = s.plots[i]
    if (f?.species === id && !f.pod && (!fresh || (!G.isMature(f) && !f.regrowing))) {
      placed.add(f.id)
      yield* grow([i])
      return
    }
    if (!fresh) {
      const j = spare(id, i, false) ?? spare(id, i, 'any')
      if (j !== undefined) {
        yield* clear(i)
        moveTo(j, i)
        yield* unpod(i)
        yield* grow([i])
        return
      }
    }
    if (familyOf(id) === 'orchid' && i !== NURSERY && i !== TARGET && !fresh) {
      // Orchids need a host while they grow: grow it in the nursery, then move it in.
      yield* host()
      yield* have(NURSERY, id)
      yield* clear(i)
      moveTo(NURSERY, i)
      return
    }
    // A slow flower for a patch no bee path reaches grows on the tended patch first, then moves in.
    if (!fresh && growthNeeded(id) >= 10 * 60 && !onPath(i) && i !== GROW && !reserved.has(GROW)) {
      yield* have(GROW, id)
      yield* clear(i)
      moveTo(GROW, i)
      return
    }
    yield* put(i, id, fresh)
    yield* grow([i])
  }

  /** A grown flower on the host patch for orchids to cling to: any but an orchid will do. */
  function* host(): Generator<void, void> {
    const f = s.plots[HOST]
    if (G.isMature(f) && familyOf(f.species) !== 'orchid') { placed.add(f.id); return }
    yield* have(HOST, 'common-daisy')
  }

  function* move(from: number, to: number) {
    yield* clear(to)
    moveTo(from, to)
  }

  /**
   * Breed seeds of a flower the bot already has: on the copy bench (the right path), a flower of it on
   * 26 gets pollen from 25 (another of it, else a Common flower of its family) and gives a seed of one
   * of the two. Seeds of it go in the bag, kept.
   */
  function* copy(id: SpeciesId, n: number): Generator<void, void> {
    if (spot === RIGHT) throw new Error(`the bench is the breeding spot still: can't copy ${id}`)
    const keep = () => s.seeds.filter((x) => x.species === id).length
    const target = keep() + n
    benching = true
    for (const c of BENCH) {
      const f = s.plots[c]
      if (f && !(c === 26 && f.species === id)) yield* clear(c)
    }
    if (s.plots[26]?.species !== id) {
      const j = spare(id, 26, false) ?? spare(id, 26, 'any')
      if (j === undefined) throw new Error(`no ${id} to copy`)
      moveTo(j, 26)
    }
    placed.add(s.plots[26]!.id)
    // The donor: another of it, else the cheapest grown flower of its family that can be spared.
    const kin = s.plots.map((_, j) => j).filter((j) => j !== 26 && G.isMature(s.plots[j]) && familyOf(s.plots[j]!.species) === familyOf(id) && !placed.has(s.plots[j]!.id) && !permanent().has(j))
      .sort((a, b) => Number(s.plots[b]!.species === id) - Number(s.plots[a]!.species === id) || Number(!!s.plots[a]!.pod) - Number(!!s.plots[b]!.pod) || flowerValue(s.plots[a]!.species) - flowerValue(s.plots[b]!.species))
    if (kin.length) { if (kin[0] !== 25) moveTo(kin[0], 25); else placed.add(s.plots[25]!.id); yield* unpod(25) }
    else yield* have(25, G.wildSeeds(familyOf(id))[0])
    yield* unpod(26)
    yield* grow([25, 26])
    const ripe = (c: number) => !!s.plots[c]?.pod && s.plots[c]!.pod!.left <= 0
    while (keep() < target) {
      yield* waitFor(() => (ripe(26) || ripe(25)) && (!G.bagFull(s) || discardOne()), 'bees')
      const c = ripe(26) ? 26 : 25
      G.harvestPod(s, c)
      const seed = s.seeds.at(-1)!
      if (seed.species === id) { held.add(seed.id); copies++ } else G.discardSeed(s, seed.id)
    }
    benching = false
  }

  /** Have at least n flowers or seeds of this species (not counting what the step placed). */
  function* stock(id: SpeciesId, n: number) {
    const count = () => s.plots.filter((f, j) => f?.species === id && !placed.has(f.id) && !permanent().has(j)).length + s.seeds.filter((x) => x.species === id).length
    if (count() < n) yield* copy(id, n - count())
  }

  /** Wait for the bee to cross the donor and receiver, then harvest the seed. Returns the seed. */
  function* pod(): Generator<void, G.Seed> {
    // The bee may carry pollen either way, so the seed head can form on the donor too.
    const ripe = (i: number) => !!s.plots[i]?.pod && s.plots[i]!.pod!.left <= 0
    crossing = true
    yield* waitFor(() => {
      // A bed flower that went to seed breaks the bed (no rich pollen): harvest it so it blooms again.
      for (const c of reserved) {
        if (c !== RECEIVER() && c !== DONOR() && ripe(c) && (!G.bagFull(s) || discardOne())) harvestJunk(c)
      }
      return (ripe(RECEIVER()) || ripe(DONOR())) && (!G.bagFull(s) || discardOne())
    }, 'bees')
    crossing = false
    G.harvestPod(s, ripe(RECEIVER()) ? RECEIVER() : DONOR())
    return s.seeds.at(-1)!
  }

  function* until(id: SpeciesId) {
    yield* waitFor(() => s.codex.includes(id), 'growth')
  }

  /** The patches of the breeding path past the receiver: kept empty, or their pollen reaches the donor. */
  const beyond = () => {
    const p = G.hivePaths(h)[G.pathDirections(h).indexOf(spot.way)] ?? []
    return p.slice(p.indexOf(spot.receiver) + 1)
  }

  /**
   * Move crossing to the up path: learn the back and side paths if need be. Bed hybrids need it: the
   * right path's first stop has the hive beside it, so no daisy row or rose pair fits around it.
   */
  function* useUpPath() {
    if (spot === UP) return
    yield* learn('side-paths')
    spot = UP
    // The right spot's flowers stay as farm flowers, and the right path becomes the copy bench.
  }

  /** Cross with rich pollen: the donor stands in a bed of its family on the bee's first stop. */
  function* hybrid(donor: SpeciesId, receiver: SpeciesId, fillers: Record<number, SpeciesId>, result: SpeciesId, plantOn = GROW) {
    if (s.codex.includes(result)) return
    yield* useUpPath()
    reserved = new Set([DONOR(), RECEIVER(), ...spot.around, plantOn, ...beyond()])
    crossSet = true
    for (const c of [...spot.around, ...beyond()]) if (!(c in fillers)) yield* clear(c)
    // A bed counts flowers of the family, whatever their species: a grown one of the family will do.
    for (const [c, id] of Object.entries(fillers)) {
      const f = s.plots[+c]
      if (f && familyOf(f.species) === familyOf(id) && !f.pod) { placed.add(f.id); yield* grow([+c]); continue }
      const kin = s.plots.map((_, j) => j).filter((j) => G.isMature(s.plots[j]) && !s.plots[j]!.pod && familyOf(s.plots[j]!.species) === familyOf(id) && s.plots[j]!.species !== donor && s.plots[j]!.species !== receiver && !placed.has(s.plots[j]!.id) && !permanent().has(j) && !benchCells().includes(j) && j !== DONOR() && j !== RECEIVER())
      if (kin.length) {
        yield* clear(+c)
        const needed = (j: number) => Number(s.plots[j]!.species === donor || s.plots[j]!.species === receiver)
        moveTo(kin.sort((a, b) => needed(a) - needed(b) || flowerValue(s.plots[a]!.species) - flowerValue(s.plots[b]!.species))[0], +c)
      } else yield* have(+c, id)
    }
    yield* have(DONOR(), donor)
    yield* have(RECEIVER(), receiver)
    let seed: G.Seed
    do {
      seed = yield* pod()
      if (seed.species !== result) G.discardSeed(s, seed.id)
    } while (seed.species !== result)
    held.add(seed.id)
    yield* clear(plantOn)
    plantSeed(seed.id, plantOn)
    yield* grow([plantOn])
    yield* until(result)
  }

  /** A sport: grow `id` fresh on the target beside a grown inducer, its other neighbours empty. */
  function* besides(inducer: SpeciesId, id: SpeciesId, result: SpeciesId) {
    if (s.codex.includes(result)) return
    const ring = G.orthogonalNeighbors(TARGET).filter((c) => c !== INDUCER)
    reserved = new Set([TARGET, INDUCER, ...ring])
    quiet = true
    for (const c of ring) yield* clear(c)
    yield* have(INDUCER, inducer)
    while (!s.codex.includes(result)) {
      yield* have(TARGET, id, true)
      if (!s.codex.includes(result)) yield* clear(TARGET)
    }
  }

  /** Bred-only sport: cross for a seed of the receiver from these parents, then plant it alone. */
  function* bredAlone(donor: SpeciesId, receiver: SpeciesId, result: SpeciesId) {
    if (s.codex.includes(result)) return
    const lone = G.orthogonalNeighbors(SOLO)
    reserved = new Set([DONOR(), RECEIVER(), ...spot.around, SOLO, ...lone, ...beyond()])
    crossSet = true
    quiet = true
    for (const c of [...spot.around, ...lone, ...beyond()]) yield* clear(c)
    // The receiver blooms first with nothing beside it, so a Common Daisy stays common (beside the
    // Oxeye donor it would bloom as an Oxeye too); the donor joins it once it has bloomed.
    if (s.plots[RECEIVER()]?.species !== receiver) yield* clear(DONOR())
    yield* have(RECEIVER(), receiver)
    yield* have(DONOR(), donor)
    for (;;) {
      const seed = yield* pod()
      if (seed.species !== receiver) { G.discardSeed(s, seed.id); continue }
      held.add(seed.id)
      yield* clear(SOLO)
      plantSeed(seed.id, SOLO)
      yield* grow([SOLO])
      if (s.codex.includes(result)) return
    }
  }

  /** Learn a family's Foraging node and let the bees sow its wild seeds until these are found. */
  function* forageFor(fam: FamilyId, want: SpeciesId[]) {
    yield* learn(FORAGE_NODE[fam]!)
    if (fam === 'orchid') yield* host()
    fetching = fam
    yield* waitFor(() => want.every((x) => s.codex.includes(x)), 'forage')
    fetching = null
  }

  const steps: [string, SpeciesId[], () => Generator<void, void>][] = [
    ['Oxeye Daisy', ['oxeye-daisy'], function* () {
      // A new hive has no bee: clicked pollen buys Worker bee, then Wild sowing.
      yield* learn('worker-bee')
      yield* learn('wild-sowing')
      h.forage.family = 'daisy'
      // The first wild daisy lands on 25, beside the hive; grown, it moves to 26, and the next daisy
      // sown on 25 blooms beside it as an Oxeye.
      reserved = new Set([25, 26])
      fetching = 'daisy'
      yield* waitFor(() => !!s.plots[25], 'forage')
      placed.add(s.plots[25]!.id)
      yield* grow([25])
      moveTo(25, 26)
      yield* waitFor(() => !!s.plots[25], 'forage')
      placed.add(s.plots[25]!.id)
      fetching = null
      yield* grow([25])
      yield* until('oxeye-daisy')
    }],
    ['Golden Marguerite', ['golden-marguerite'], function* () {
      // A cross needs two stops: the first rank of Longer paths makes the path two patches long.
      yield* learn('longer-paths')
      yield* bredAlone('oxeye-daisy', 'common-daisy', 'golden-marguerite')
    }],
    ['Gerbera', ['gerbera'], function* () {
      // A Common Daisy tended by bees, with nothing beside it, blooms as a Gerbera: learn Tending bees,
      // then grow a fresh daisy on the right path's second stop with its neighbours empty.
      yield* learn('tending')
      const ring = G.orthogonalNeighbors(RIGHT.receiver)
      reserved = new Set([RIGHT.receiver, ...ring])
      quiet = true
      for (const c of ring) yield* clear(c)
      while (!s.codex.includes('gerbera')) {
        yield* clear(RIGHT.receiver)
        yield* have(RIGHT.receiver, 'common-daisy', true)
      }
    }],
    ['Shasta Daisy', ['shasta-daisy'], function* () {
      yield* useUpPath()
      if (s.plots[SOLO]?.species === 'golden-marguerite') yield* move(SOLO, UP.donor)
      yield* hybrid('golden-marguerite', 'oxeye-daisy', { 16: 'common-daisy', 18: 'common-daisy' }, 'shasta-daisy')
    }],
    ['Red and Yellow Tulips (foraged)', ['red-tulip', 'yellow-tulip'], () => forageFor('tulip', ['red-tulip', 'yellow-tulip'])],
    ['Parrot Tulip', ['parrot-tulip'], () => hybrid('yellow-tulip', 'red-tulip', { 11: 'yellow-tulip', 18: 'yellow-tulip' }, 'parrot-tulip')],
    ['Dog Rose (foraged)', ['dog-rose'], () => forageFor('rose', ['dog-rose'])],
    ['Rembrandt Tulip', ['rembrandt-tulip'], () => besides('dog-rose', 'red-tulip', 'rembrandt-tulip')],
    ['Viceroy', ['viceroy-tulip'], function* () {
      // A Parrot Tulip blooms on the target ringed by Rembrandts on 22, 30 and 36 (28 stays empty).
      if (s.codex.includes('viceroy-tulip')) return
      yield* stock('rembrandt-tulip', 3)
      reserved = new Set([TARGET, 22, 28, 30, 36])
      yield* clear(28)
      for (const c of [22, 30, 36]) yield* have(c, 'rembrandt-tulip')
      while (!s.codex.includes('viceroy-tulip')) {
        yield* have(TARGET, 'parrot-tulip', true)
        if (!s.codex.includes('viceroy-tulip')) yield* clear(TARGET)
      }
    }],
    ['Semper Augustus', ['semper-augustus'], function* () {
      if (s.codex.includes('semper-augustus')) return
      reserved = new Set([DONOR(), RECEIVER(), ...spot.around, TARGET])
      for (const c of [11, 18]) yield* have(c, 'red-tulip')
      yield* have(DONOR(), 'rembrandt-tulip') // planted after the reds have bloomed, so they don't break
      yield* have(RECEIVER(), 'viceroy-tulip')
      yield* hybrid('rembrandt-tulip', 'viceroy-tulip', { 11: 'red-tulip', 18: 'red-tulip' }, 'semper-augustus')
    }],
    ['Red Rose', ['red-rose'], () => besides('dog-rose', 'dog-rose', 'red-rose')],
    ['White Rose', ['white-rose'], () => besides('common-daisy', 'dog-rose', 'white-rose')],
    ['Tudor Rose', ['tudor-rose'], () => hybrid('red-rose', 'white-rose', { 18: 'dog-rose' }, 'tudor-rose')],
    ['Black Baccara', ['black-baccara'], function* () {
      if (s.codex.includes('black-baccara')) return
      yield* stock('red-rose', 2)
      yield* hybrid('red-rose', 'red-rose', { 18: 'dog-rose' }, 'black-baccara')
    }],
    ['Blue Rose', ['blue-rose'], () => hybrid('tudor-rose', 'black-baccara', { 18: 'dog-rose' }, 'blue-rose')],
    ['Madonna and Tiger Lilies (foraged)', ['madonna-lily', 'tiger-lily'], () => forageFor('lily', ['madonna-lily', 'tiger-lily'])],
    ['Easter Lily', ['easter-lily'], () => besides('white-rose', 'madonna-lily', 'easter-lily')],
    ['Stargazer Lily', ['stargazer-lily'], () => bredAlone('madonna-lily', 'tiger-lily', 'stargazer-lily')],
    ['Regal Lily', ['regal-lily'], () => hybrid('stargazer-lily', 'easter-lily', { 11: 'madonna-lily' }, 'regal-lily')],
    ['Golden-rayed Lily', ['golden-rayed-lily'], function* () {
      if (s.codex.includes('golden-rayed-lily')) return
      reserved = new Set([15, 16, 17, 23, 9, 8])
      for (const c of [15, 17, 23]) yield* have(c, 'madonna-lily')
      while (!s.codex.includes('golden-rayed-lily')) {
        yield* have(16, 'regal-lily', true)
        if (!s.codex.includes('golden-rayed-lily')) yield* clear(16)
      }
    }],
    ['Moth and Bee Orchids (foraged)', ['moth-orchid', 'bee-orchid'], () => forageFor('orchid', ['moth-orchid', 'bee-orchid'])],
    ['Vanilla Orchid', ['vanilla-orchid'], function* () {
      // A Moth Orchid tended by bees: the nursery is on the left path bending down, so it needs both
      // ranks of Bent paths.
      yield* learn('bent-paths', 2)
      reserved = new Set([NURSERY, HOST, 30, 36, 44])
      quiet = true
      yield* host()
      for (const c of [30, 36, 44]) yield* clear(c)
      while (!s.codex.includes('vanilla-orchid')) {
        yield* clear(NURSERY)
        yield* have(NURSERY, 'moth-orchid', true)
      }
    }],
    ["Lady's Slipper", ['ladys-slipper'], () => besides('dog-rose', 'bee-orchid', 'ladys-slipper')],
    ["Darwin's Orchid", ['darwins-orchid'], () => hybrid('vanilla-orchid', 'ladys-slipper', { 9: 'moth-orchid', 11: 'moth-orchid' }, 'darwins-orchid', NURSERY)],
    ['Ghost Orchid', ['ghost-orchid'], () => besides('black-baccara', 'darwins-orchid', 'ghost-orchid')],
  ]

  let failed: string | null = null
  for (const [name, goals, step] of steps) {
    stepName = name
    const reached = () => goals.every((x) => s.codex.includes(x))
    waits = { honey: 0, growth: 0, forage: 0, bees: 0, other: 0 }
    placed = new Set()
    wanted.clear()
    catching = null
    quiet = false
    crossSet = false
    fetching = null
    benching = false
    crossing = false
    priority.clear()
    saving = 0
    const it = step()
    try {
      // A step ends once its flowers are found, however they came (a sport on the farm, say).
      while (!reached()) {
        const r = it.next()
        if (r.done) break
        pass()
        if (t > LIMIT) break
      }
    } catch (e) {
      failed = `${name}: ${(e as Error).message}`; if (process.env.SIM_STACK) console.log((e as Error).stack)
    }
    if (!failed && t > LIMIT) failed = `${name}: time limit`
    if (failed) break
    reserved = new Set()
    milestones.push({ name, at: t, honey: s.honey, tending: h.skills.tending ?? 0, points: h.points, bees: beeSpecies(h).name, waits })
  }
  if (process.env.SIM_DUMP) writeFileSync('sim/dump.json', JSON.stringify({ failed, seeds: s.seeds, plots: s.plots.map((p, i) => p && { i, ...p }).filter(Boolean), hive: h, codex: s.codex, honey: s.honey, reserved: [...reserved], placed: [...placed], saving, t, lost, benching, waitingOn, fetching, wanted: [...wanted], milestones: milestones.map((m) => [m.name, m.at]) }, null, 1))
  return { milestones, earned, s, copies, dug, failed }
}

it('playthrough', () => {
  const runs = Array.from({ length: RUNS }, (_, k) => play(k + FIRST_SEED))
  const lines: string[] = [`Check-in every ${INTERVAL}s, ${RUNS} runs. Times are game time from a new garden (median run shown, min-max in brackets).`, '']
  for (const [k, r] of runs.entries()) if (r.failed) lines.push(`Run ${k + 1} stopped at ${r.failed}`)
  const names = runs.reduce((a, r) => (r.milestones.length > a.length ? r.milestones : a), runs[0].milestones).map((m) => m.name)
  let prev = 0
  lines.push('| # | Milestone | Reached at | Step took | Waiting on (median run) | Honey then | Tending, points, bees |')
  lines.push('|---|---|---|---|---|---|---|')
  names.forEach((name, k) => {
    const done = runs.map((r) => r.milestones[k]).filter(Boolean)
    const ats = done.map((m) => m.at).sort((a, b) => a - b)
    const med = [...done].sort((a, b) => a.at - b.at)[Math.floor(done.length / 2)]
    if (!med) return
    const waits = Object.entries(med.waits).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([tag, v]) => `${tag} ${formatDuration(v)}`).join(', ')
    lines.push(`| ${k + 1} | ${name} | ${formatDuration(med.at)} (${formatDuration(ats[0])}–${formatDuration(ats.at(-1)!)}) | ${formatDuration(med.at - prev)} | ${waits} | ${formatNumber(med.honey)} | ${med.tending}, ${med.points}, ${med.bees} |`)
    prev = med.at
  })
  // Waiting over the whole game: every moment of the bot's game is a wait for something, since it
  // acts at once at each check-in; the tag says what held it up.
  const TAGS: Tag[] = ['growth', 'forage', 'bees', 'honey', 'other']
  const total = (r: (typeof runs)[number]) => r.milestones.at(-1)?.at ?? 0
  const sum = (r: (typeof runs)[number], tag: Tag) => r.milestones.reduce((a, m) => a + m.waits[tag], 0)
  const byTotal = [...runs].sort((a, b) => total(a) - total(b))
  const medRun = byTotal[Math.floor(runs.length / 2)]
  const T = total(medRun) || 1
  lines.push('', '## Time spent waiting', '')
  lines.push(`The bot acts the moment it can at each check-in, so all ${formatDuration(T)} of the median run is waiting. What held it up, over the whole game:`, '')
  lines.push('| Waiting on | Median run | Share | Range over runs |')
  lines.push('|---|---|---|---|')
  for (const tag of TAGS) {
    const all = runs.map((r) => sum(r, tag)).sort((a, b) => a - b)
    lines.push(`| ${tag} | ${formatDuration(sum(medRun, tag))} | ${Math.round((100 * sum(medRun, tag)) / T)}% | ${formatDuration(all[0])}–${formatDuration(all.at(-1)!)} |`)
  }
  const longest = medRun.milestones
    .flatMap((m) => TAGS.map((tag) => ({ name: m.name, tag, v: m.waits[tag] })))
    .sort((a, b) => b.v - a.v)
    .slice(0, 6)
  lines.push('', `Longest single waits (median run): ${longest.map((x) => `${x.name} on ${x.tag} ${formatDuration(x.v)}`).join('; ')}.`)
  lines.push('', 'growth: a flower growing or a sport/hybrid coming up; forage: bees bringing a wild seed; bees: a seed head forming and ripening (crosses and copies); honey: saving up for a skill point; other: anything else.')
  const last = runs[0].s
  lines.push('', `Run 1 ended with ${beeSpecies(last.hives[0]).name}s, ${last.hives[0].points} points (Tending ${last.hives[0].skills.tending ?? 0}), codex ${last.codex.length}/${SPECIES.length}, honey made by bees: ${formatNumber(runs[0].earned)}`)
  lines.push(`Seeds bred on the copy bench, per run: ${runs.map((r) => r.copies).join(', ')}. Rare flowers pulled up for want of room: ${runs.map((r) => r.dug).join(', ')}.`)
  lines.push(`Growth needed (base seconds): ${['shasta-daisy', 'semper-augustus', 'black-baccara', 'blue-rose', 'golden-rayed-lily', 'ghost-orchid'].map((x) => `${x} ${formatDuration(growthNeeded(x as SpeciesId))}`).join(', ')}`)
  console.log(lines.join('\n'))
  writeFileSync(`sim/result-${INTERVAL}s.md`, lines.join('\n') + '\n')
}, 600_000)
