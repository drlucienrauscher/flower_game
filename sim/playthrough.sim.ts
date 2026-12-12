// A bot that plays Bloomcraft with the real game rules, as fast as a diligent player could, and logs
// when each milestone happens and what it was waiting on. It knows the answer to every puzzle, so its
// times are a lower bound: real players also spend time working the riddles out.
//
// Run: npx vitest run -c sim/vitest.config.ts
// Settings via env: SIM_INTERVAL (seconds between the player's check-ins, default 30), SIM_RUNS.
import { it } from 'vitest'
import { writeFileSync } from 'node:fs'
import * as G from '../src/lib/game'
import { flowerValue, formatDuration, formatNumber, growthNeeded } from '../src/lib/economy'
import { nextFeederRankCost, seedsPerVisit } from '../src/lib/feeder'
import { FAMILIES, SPECIES, familyOf, species, type FamilyId, type SpeciesId } from '../src/lib/species'
import { nextHiveRankCost, type HiveSkillId } from '../src/lib/hives'

const INTERVAL = Number(process.env.SIM_INTERVAL ?? 30)
const RUNS = Number(process.env.SIM_RUNS ?? 5)
const FIRST_SEED = Number(process.env.SIM_SEED ?? 1)
const LIMIT = Number(process.env.SIM_DAYS ?? 120) * 24 * 3600

type Tag = 'honey' | 'growth' | 'bird' | 'bees' | 'other'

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

// Field layout (5x5, index = row * 5 + col). The one hive stands on 12 for good, facing right.
//
//    0  1  2  3  4  5  6     The bot works the middle 5x5 (the outer ring stays overgrown).
//    7  8  9 10 11 12 13     Breeding spots, where bee 0 crosses a donor (first stop) with a receiver:
//   14 15 16 17 18 19 20     - early, the right path: donor 25, receiver 26 (plain crosses only: a daisy
//   21 22 23 [H] 25 26 27      row through 25 would need the hive's patch, and shapes never rotate);
//   28 29 30 31 32 33 34     - once the side paths are learned, the up path: donor 17, receiver 10, with
//   35 36 37 38 39 40 41       the donor's bed on 16 and 18 (a row), 11 (lily corner, tulip square) or 9 and 11
//   42 43 44 45 46 47 48       (orchid T).
interface Spot { donor: number; receiver: number; way: 'right' | 'up'; around: number[] }
const RIGHT: Spot = { donor: 25, receiver: 26, way: 'right', around: [18, 32, 19, 33] }
const UP: Spot = { donor: 17, receiver: 10, way: 'up', around: [9, 11, 16, 18] }
const SOLO = 40 // a lone patch: 33 and 39 stay empty (no bee path reaches it, so it is never tended)
const GROW = 31 // where slow hybrids grow: on the down path, so a bee tends them
const TARGET = 29 // sport target; its inducer stands on 36, and 22 and 30 stay empty
const INDUCER = 36
const NURSERY = 37 // orchids grow here, clinging to a daisy on 38
const HOST = 38
const UNLOCK_ORDER = [25, 26, 18, 32, 19, 33, 17, 23, 31, 16, 10, 11, 9, 40, 39, 15, 8, 22, 29, 30, 36, 37, 38, 12]
/** Hive skills the bot learns with spare honey, in order: more bees and paths over the farm first. */
/**
 * Hive skills the bot learns with spare honey, in order: more bees and paths over the farm first,
 * then Tending bees for the slow flowers. Tending waits for the Gerbera step (a tended lone Common
 * Daisy blooms as a Gerbera, which would spoil the Golden Marguerite's common receiver).
 */
const HIVE_SKILL_ORDER: HiveSkillId[] = ['more-bees', 'back-path', 'side-paths', 'tending', 'more-bees', 'tending', 'comb', 'more-bees', 'tending', 'bent-paths', 'quick-wings', 'tending', 'comb', 'bent-paths', 'quick-wings', 'tending', 'comb', 'quick-wings', 'comb', 'quick-ripening', 'quick-ripening']

interface Milestone { name: string; at: number; honey: number; tending: number; plots: number; borrowed: number; waits: Record<Tag, number> }

function play(seed: number) {
  const rng = mulberry32(seed)
  const s = G.newGame()
  let t = 0
  const milestones: Milestone[] = []
  const found = new Map<SpeciesId, number>()
  let waits: Record<Tag, number> = { honey: 0, growth: 0, bird: 0, bees: 0, other: 0 }
  /** What the bot is waiting on during the check-in under way. */
  let waitingOn: Tag = 'other'
  let stepStart = 0
  /** Cells the current step controls: the farm keeps off them. */
  let reserved = new Set<number>()
  /** Growing flowers the step waits on: spare bees fly paths over them so they are tended. */
  const priority = new Set<number>()
  /** True while the first bee is crossing the donor and receiver: no other bee may fly over the spot. */
  let crossing = false
  /** Coins the current step is saving for, so the chores don't spend them. */
  let saving = 0
  let birdFamily: FamilyId | null = null
  /** Where crosses happen now: the right path at first, the up path once the side paths are learned. */
  let spot: Spot = RIGHT
  const DONOR = () => spot.donor
  const RECEIVER = () => spot.receiver
  let hiveSkillIdx = 0
  let earned = 0
  let stranded = 0
  /** Patches the bot's layout needed beyond those discoveries had earned (it borrows them to go on). */
  let borrowed = 0
  /** Patches where a bird's seed was planted and has not bloomed yet. */
  const fromBirds = new Map<number, number>() // patch -> the flower's id

  const permanent = () => {
    const out = new Set<number>()
    if (s.codex.some((x) => familyOf(x) === 'orchid') || birdFamily === 'lily') out.add(HOST).add(NURSERY)
    return out
  }
  const blocked = (i: number) => reserved.has(i) || permanent().has(i)
  const farmCells = () => s.plots.map((_, i) => i).filter((i) => s.unlocked[i] && !G.isTaken(s, i) && !blocked(i))

  /** Pull up a flower (flowers are not sold). */
  function pullUp(i: number) {
    G.digUp(s, i)
  }

  /** What a player does at every check-in, besides the step at hand. */
  function chores() {
    // Seeds birds left in the bag: plant them first, an orchid beside something to cling to.
    for (const seed of [...s.seeds]) {
      if (!newFromBird(seed)) continue
      const empty = farmCells().filter((i) => !s.plots[i])
      const orchid = familyOf(seed.species) === 'orchid'
      const held = (i: number) => G.orthogonalNeighbors(i).some((n) => G.isTaken(s, n) || (G.isMature(s.plots[n]) && familyOf(s.plots[n]!.species) !== 'orchid'))
      let free = (orchid ? empty.find(held) : undefined) ?? empty[0]
      if (free === undefined) {
        // Farm flowers stay planted now: make room by pulling up a farm daisy.
        const daisies = farmCells().filter((i) => s.plots[i] && familyOf(s.plots[i]!.species) === 'daisy' && !fromBirds.has(i))
        free = (orchid ? daisies.find(held) : undefined) ?? daisies[0]
        if (free === undefined) break
        pullUp(free)
      }
      G.plant(s, seed.id, free)
      fromBirds.set(free, s.plots[free]?.id ?? -1)
      if (orchid && G.needsHost(s, free)) stranded++
    }
    // Farm: grown flowers stay and make honey when a bee visits; seed heads are harvested so they
    // bloom again; empty patches get a daisy (1 honey a seed, from the codex), even while saving.
    for (const i of farmCells()) {
      const f = s.plots[i]
      if (f && G.isMature(f)) {
        // Not while it holds up an orchid sprout: harvesting makes it a sprout too, and the orchid
        // would stop growing (in the game for a few seconds; in the bot's long ticks for good).
        const hostToOrchid = G.orthogonalNeighbors(i).some((n) => s.plots[n] && familyOf(s.plots[n]!.species) === 'orchid' && !G.isMature(s.plots[n]))
        if (f.pod && f.pod.left <= 0 && !G.bagFull(s) && !hostToOrchid) harvestJunk(i)
      }
      // Keep a patch free for a bird's seed waiting in the bag.
      if (s.seeds.some(newFromBird)) continue
      // A daisy seed the birds dropped, keeping two for the feeder.
      const daisies = s.seeds.filter((x) => x.species === 'common-daisy' && !held.has(x.id))
      if (!s.plots[i] && s.codex.includes('common-daisy') && daisies.length > 2) G.plant(s, daisies[0].id, i)
    }
    // Buy: hive skills, then feeder skills, keeping what the step is saving for.
    const spare = () => s.honey - saving
    // Hive skills: more bees and paths over the farm, paid from the jar.
    const h = s.hives[0]
    while (h && hiveSkillIdx < HIVE_SKILL_ORDER.length) {
      const id = HIVE_SKILL_ORDER[hiveSkillIdx]
      const cost = nextHiveRankCost(h.skills, id)
      if (cost === null) { hiveSkillIdx++; continue }
      if (id === 'tending' && !s.codex.includes('gerbera')) break
      if (spare() < cost * 2 || !G.learnHiveSkill(s, h.at, id).ok) break
      hiveSkillIdx++
    }
    // Only the first bee flies the breeding path. The others first tend the growing flowers the step
    // waits on (on paths that keep off the breeding spot while a cross is under way: a second bee there
    // would carry pollen between the donor's bed and the receiver), then work paths over the farm.
    if (h) {
      const paths = G.hivePaths(h)
      const breed = G.pathDirections(h).indexOf(spot.way)
      const spotCells = new Set([spot.donor, spot.receiver, ...spot.around])
      const clearOfSpot = (p: number[]) => !p.some((c) => spotCells.has(c))
      const growing = [...priority].filter((c) => s.plots[c] && !G.isMature(s.plots[c]) && !paths[breed]?.includes(c))
      const tend = growing.flatMap((c) => {
        const k = paths.map((p, k) => [p, k] as const).filter(([p, k]) => k !== breed && p.includes(c) && (!crossing || clearOfSpot(p))).sort((a, b) => a[0].indexOf(c) - b[0].indexOf(c))[0]?.[1]
        return k === undefined ? [] : [k]
      })
      const farm = paths.flatMap((p, k) => (k !== breed && p.length && clearOfSpot(p) ? [k] : []))
      const others = [...new Set([...tend, ...farm])]
      h.bees.forEach((b, k) => {
        const want = k === 0 ? breed : others.length ? others[(k - 1) % others.length] : breed
        if (b.path !== want) G.setBeePath(s, h.at, k, want)
      })
    }
    // Patches are earned by discoveries now: spare ones grow the farm.
    while (s.clears > 0) {
      const cell = UNLOCK_ORDER.find((i) => !s.unlocked[i] && G.canClear(s, i))
      if (cell === undefined || !G.unlockPlot(s, cell).ok) break
    }
    // Feeder skills, paid with the seed points birds earn: more seeds per visit first.
    if (s.feeder) {
      for (const id of ['bigger-table', 'bigger-bag', 'sweet-mix'] as const) {
        const cost = nextFeederRankCost(s.feeder.skills, id)
        if (cost !== null && s.feeder.points >= cost) G.learnFeederSkill(s, id)
      }
    }
  }

  /** Harvest a seed head the bot has no use for, and throw its seed away (and only that seed). */
  function harvestJunk(i: number) {
    const before = new Set(s.seeds.map((x) => x.id))
    if (!G.harvestPod(s, i).ok) return
    for (const seed of [...s.seeds]) if (!before.has(seed.id)) G.discardSeed(s, seed.id)
  }

  /** Let one check-in interval pass. */
  function pass() {
    chores()
    const before = new Set(s.codex)
    const honeyBefore = s.honey
    // Real check-ins are never perfectly regular.
    const dt = INTERVAL + Math.floor(rng() * 7) - 3
    // The game itself runs every frame; one-second steps are close enough (in one long step every
    // flower would grow the whole time before any bee could tend it).
    for (let done = 0; done < dt; done++) G.tick(s, Math.min(1, dt - done), Infinity, rng)
    t += dt
    waits[waitingOn] += dt
    for (const id of s.codex) if (!before.has(id)) found.set(id, t)
    earned += s.honey - honeyBefore
  }

  function* waitFor(cond: () => boolean, tag: Tag): Generator<void, void> {
    while (!cond()) {
      if (t > LIMIT) throw new Error('time limit')
      waitingOn = tag // pass() counts the check-in's real length against it
      yield
    }
  }

  function* honeyFor(amount: number): Generator<void, void> {
    saving = amount
    // While saving, farm on the step's empty patches too, or a layout that reserves every patch
    // would leave nowhere to make the honey.
    const keep = reserved
    const lent = [...keep].filter((i) => !s.plots[i] && !G.isTaken(s, i))
    reserved = new Set([...keep].filter((i) => !lent.includes(i)))
    yield* waitFor(() => s.honey >= amount, 'honey')
    reserved = keep
    saving = 0
    // Farm flowers stay where they are planted now (they are not sold), so give the step its patches back.
    for (const i of lent) yield* clear(i)
  }

  /** Clear these patches, and the fewest patches on the way to them. */
  function* unlock(cells: number[]) {
    for (const c of cells) {
      // Shortest way from the cleared land to c: clear it patch by patch.
      const back = new Map<number, number>()
      const queue = s.unlocked.flatMap((u, i) => (u ? [i] : []))
      const seen = new Set(queue)
      while (queue.length && !seen.has(c)) {
        const i = queue.shift()!
        for (const n of G.orthogonalNeighbors(i)) if (!seen.has(n)) { seen.add(n); back.set(n, i); queue.push(n) }
      }
      const route: number[] = []
      for (let i: number | undefined = c; i !== undefined && !s.unlocked[i]; i = back.get(i)) route.unshift(i)
      for (const cell of route) {
        if (s.clears < 1) { s.clears++; borrowed++ } // the layout needs more room than has been earned
        G.unlockPlot(s, cell)
      }
    }
    yield* []
  }

  /** Empty a patch: pull up its flower, harvesting a seed head first. */
  function* clear(i: number): Generator<void, void> {
    for (;;) {
      const f = s.plots[i]
      if (!f) return
      if (f.pod) {
        yield* waitFor(() => !s.plots[i]?.pod || s.plots[i]!.pod!.left <= 0, 'other')
        if (s.plots[i]?.pod) {
          // Its seed isn't wanted: harvest it to throw away, or with a bag full of seeds the bot
          // is keeping, pull the flower up seed head and all.
          if (G.bagFull(s)) discardOne()
          if (G.bagFull(s)) pullUp(i)
          else harvestJunk(i)
        }
        continue
      }
      pullUp(i)
    }
  }

  function* getSeed(id: SpeciesId): Generator<void, number> {
    if (id === 'common-daisy') {
      // One in the bag, else call the bird with the feeder empty.
      const free = () => s.seeds.find((x) => x.species === id && !held.has(x.id))
      if (free()) return free()!.id
      yield* callFor([], null)
      return free()!.id
    }
    const [seed] = yield* getSeeds(id, 1)
    return seed
  }

  /** Bag seeds the bot is collecting for a batch or a planting: never thrown away or fed. */
  const held = new Set<number>()
  /** A bird's seed of a flower not found yet: the chores plant it. */
  function newFromBird(x: G.Seed) {
    return x.label.startsWith('Seed from') && !s.codex.includes(x.species)
  }
  /** Throw away the cheapest seed the bot doesn't need, to make room. False if there is none. */
  function discardOne(): boolean {
    const spare = s.seeds.filter((x) => !held.has(x.id) && s.codex.includes(x.species)).sort((a, b) => flowerValue(a.species) - flowerValue(b.species))[0]
    if (!spare) return false
    G.discardSeed(s, spare.id)
    return true
  }

  /** The family before id's, for a starting seed brought from far away. */
  const familyBefore = (id: SpeciesId) => FAMILIES[FAMILIES.findIndex((f) => f.id === familyOf(id)) - 1]?.id
  /**
   * Seeds the bird turns into a seed of id: one tier below in the same family, or for a family's
   * starting seed any seed of the family before that isn't Common.
   */
  function stepsTo(x: SpeciesId, id: SpeciesId): boolean {
    if (familyOf(x) === familyOf(id)) return species(x).tier === species(id).tier - 1
    return species(id).tier === 1 && familyOf(x) === familyBefore(id) && species(x).tier >= 2
  }
  /** A spare seed in the bag to feed the bird for a seed of id: worth at least id, or one that steps to it. */
  function feedSeed(id: SpeciesId): number | null {
    const ok = (x: G.Seed) => !held.has(x.id) && x.species !== id && (flowerValue(x.species) >= flowerValue(id) || stepsTo(x.species, id))
    const spare = s.seeds.filter(ok).sort((a, b) => flowerValue(a.species) - flowerValue(b.species))
    return spare[0]?.id ?? null
  }
  /** The cheapest flower found whose seed the bird turns into a seed of id. */
  function below(id: SpeciesId): SpeciesId {
    const options = s.codex.filter((x) => stepsTo(x, id)).sort((a, b) => flowerValue(a) - flowerValue(b))
    if (!options.length) throw new Error(`nothing found steps up to ${id}`)
    return options[0]
  }

  /** Collect n seeds of a flower in the codex: from the bag, else from the bird. */
  function* getSeeds(id: SpeciesId, n: number): Generator<void, number[]> {
    yield* waitFor(() => s.codex.includes(id), 'growth')
    for (;;) {
      const have = s.seeds.filter((x) => x.species === id && !held.has(x.id)).map((x) => x.id).slice(0, n)
      if (have.length >= n) return have
      for (const i of have) held.add(i)
      if (id === 'common-daisy') yield* callFor([], null)
      else {
        // Feed a spare seed that brings it, else get one a tier below the same way first.
        const feed = feedSeed(id) ?? (yield* getSeeds(below(id), 1))[0]
        yield* callFor([feed], id)
      }
      for (const i of have) held.delete(i)
    }
  }

  /** Put this seed (or none) in the feeder, wait for the bird to rest, and call it. */
  function* callFor(feed: number[], wish: SpeciesId | null) {
    for (const i of feed) held.add(i)
    yield* waitFor(() => s.feeder.seeds.length === 0, 'bird')
    for (const i of feed) { G.fillFeeder(s, i); held.delete(i) }
    G.setFeederWish(s, wish)
    const per = seedsPerVisit(s.feeder.skills)
    yield* waitFor(() => {
      while (s.seeds.length + per > G.bagSize(s) && discardOne());
      return G.callBird(s).ok
    }, 'bird')
  }

  function* plantAt(i: number, id: SpeciesId) {
    // The seed first: getting it can take bird visits, and the farm would plant on a patch left empty.
    const seed = yield* getSeed(id)
    held.add(seed)
    yield* unlock([i])
    yield* clear(i)
    held.delete(seed)
    if (!G.plant(s, seed, i).ok) throw new Error(`could not plant ${id} on ${i}`)
  }

  function* grow(cells: number[]) {
    for (const c of cells) if (s.plots[c]) priority.add(c)
    yield* waitFor(() => cells.every((c) => G.isMature(s.plots[c])), 'growth')
    for (const c of cells) priority.delete(c)
  }

  /** Grow a flower of this species on a patch (planting it if it isn't there grown already). */
  function* have(i: number, id: SpeciesId) {
    const f = s.plots[i]
    if (f?.species === id && !f.pod) { yield* grow([i]); return }
    if (familyOf(id) === 'orchid' && i !== NURSERY && i !== TARGET) {
      // Orchids need a host while they grow: grow it in the nursery, then move it in.
      yield* have(HOST, 'common-daisy')
      yield* plantAt(NURSERY, id)
      yield* grow([NURSERY])
      yield* clear(i)
      G.moveFlower(s, NURSERY, i)
      return
    }
    // A slow flower for a patch no bee path reaches grows on the tended patch first, then moves in.
    const reached = (c: number) => s.hives.some((h) => G.hivePaths(h).some((p) => p.includes(c)))
    if (growthNeeded(id) >= 10 * 60 && !reached(i) && i !== GROW && !reserved.has(GROW)) {
      yield* plantAt(GROW, id) // (plantAt clears the patch first)
      yield* grow([GROW])
      yield* move(GROW, i)
      return
    }
    yield* plantAt(i, id)
    yield* grow([i])
  }

  function* move(from: number, to: number) {
    yield* clear(to)
    G.moveFlower(s, from, to)
  }

  /** Wait for the bee to cross the donor and receiver, then harvest the seed. Returns the seed. */
  function* pod(): Generator<void, G.Seed> {
    // The bee may carry pollen either way, so the seed head can form on the donor too.
    const ripe = (i: number) => !!s.plots[i]?.pod && s.plots[i]!.pod!.left <= 0
    crossing = true
    yield* waitFor(() => (ripe(RECEIVER()) || ripe(DONOR())) && (!G.bagFull(s) || discardOne()), 'bees')
    crossing = false
    G.harvestPod(s, ripe(RECEIVER()) ? RECEIVER() : DONOR())
    return s.seeds.at(-1)!
  }

  function* until(id: SpeciesId) {
    yield* waitFor(() => s.codex.includes(id), 'growth')
  }

  /** Learn a hive skill up to a rank, saving honey for each rank. */
  function* learn(id: HiveSkillId, rank: number) {
    const h = s.hives[0]
    while ((h.skills[id] ?? 0) < rank) {
      const cost = nextHiveRankCost(h.skills, id)!
      yield* honeyFor(cost)
      G.learnHiveSkill(s, h.at, id)
    }
  }

  /**
   * Move crossing to the up path: learn the back and side paths if need be. Bed hybrids need it: the
   * right path's first stop (13) has the hive beside it, so no daisy row or rose pair fits around it.
   */
  function* useUpPath() {
    if (spot === UP) return
    const h = s.hives[0]
    for (const id of ['back-path', 'side-paths'] as const) {
      const cost = nextHiveRankCost(h.skills, id)
      if (cost === null) continue
      yield* honeyFor(cost)
      G.learnHiveSkill(s, h.at, id)
    }
    spot = UP
    // The right spot's flowers stay as farm flowers.
  }

  /** Cross with rich pollen: the donor stands in a bed of its family on the bee's first stop. */
  function* hybrid(donor: SpeciesId, receiver: SpeciesId, fillers: Record<number, SpeciesId>, result: SpeciesId, plantOn = GROW) {
    yield* useUpPath()
    const lone = plantOn === SOLO ? [33, 39] : []
    reserved = new Set([DONOR(), RECEIVER(), ...spot.around, plantOn, ...lone])
    for (const c of [...spot.around, ...lone]) if (!(c in fillers)) yield* clear(c)
    for (const [c, id] of Object.entries(fillers)) yield* have(+c, id)
    yield* have(DONOR(), donor)
    yield* have(RECEIVER(), receiver)
    let seed: G.Seed
    do {
      seed = yield* pod()
      if (seed.species !== result) G.discardSeed(s, seed.id)
    } while (seed.species !== result)
    yield* unlock([plantOn])
    yield* clear(plantOn)
    G.plant(s, seed.id, plantOn)
    yield* grow([plantOn])
    yield* until(result)
  }

  /** A sport: plant `id` on the target beside a grown inducer. */
  function* besides(inducer: SpeciesId, id: SpeciesId, result: SpeciesId) {
    reserved = new Set([TARGET, INDUCER, 22, 30])
    yield* clear(22)
    yield* clear(30)
    yield* have(INDUCER, inducer)
    yield* plantAt(TARGET, id)
    yield* grow([TARGET])
    yield* until(result)
  }

  /** Bred-only sport: cross for a seed of `want` from these parents, then plant it alone. */
  function* bredAlone(donor: SpeciesId, receiver: SpeciesId, result: SpeciesId) {
    reserved = new Set([DONOR(), RECEIVER(), ...spot.around, SOLO, 33, 39])
    for (const c of [...spot.around, 33, 39]) yield* clear(c)
    // The receiver blooms first with nothing beside it, so a Common Daisy stays common (beside the
    // Oxeye donor it would bloom as an Oxeye too); the donor joins it once it has bloomed.
    yield* clear(DONOR())
    yield* have(RECEIVER(), receiver)
    yield* have(DONOR(), donor)
    for (;;) {
      const seed = yield* pod()
      if (seed.species !== receiver) { G.discardSeed(s, seed.id); continue }
      yield* clear(SOLO)
      G.plant(s, seed.id, SOLO)
      yield* grow([SOLO])
      if (s.codex.includes(result)) return
    }
  }

  /** Feed a bird until these species are found: the best seeds of its family that are cheap enough. */
  function* bird(family: FamilyId, want: SpeciesId[]) {
    birdFamily = family
    reserved = new Set()
    while (!want.every((x) => s.codex.includes(x))) {
      // A seed of the family that isn't Common: the cheapest such flower found.
      const options = s.codex.filter((x) => familyOf(x) === family && species(x).tier >= 2)
      if (!options.length) throw new Error(`no ${family} to feed`)
      const pick = options.sort((a, b) => flowerValue(a) - flowerValue(b))[0]
      const feed = yield* getSeeds(pick, 1)
      yield* callFor(feed, null)
      const found = () => want.every((x) => s.codex.includes(x))
      // Let the bird's seed be planted and bloom before judging.
      yield* waitFor(() => {
        for (const [i, id] of fromBirds) if (!s.plots[i] || s.plots[i]!.id !== id || G.isMature(s.plots[i]) || G.needsHost(s, i)) fromBirds.delete(i)
        return found() || (!s.seeds.some(newFromBird) && fromBirds.size === 0)
      }, 'growth')
    }
    birdFamily = null
  }

  const steps: [string, () => Generator<void, void>][] = [
    ['Oxeye Daisy', function* () {
      // The starting seed on 13, beside the hive; its bloom earns 14, where a second daisy blooms as an Oxeye.
      reserved = new Set([RIGHT.donor, RIGHT.receiver])
      yield* plantAt(RIGHT.donor, 'common-daisy')
      yield* grow([RIGHT.donor])
      yield* plantAt(RIGHT.receiver, 'common-daisy')
      yield* grow([RIGHT.receiver])
      yield* until('oxeye-daisy')
    }],
    ['Golden Marguerite', function* () {
      // A cross needs two stops: the first rank of Longer paths makes the path two patches long.
      const cost = nextHiveRankCost(s.hives[0].skills, 'longer-paths')
      if (cost !== null) {
        yield* honeyFor(cost)
        G.learnHiveSkill(s, s.hives[0].at, 'longer-paths')
      }
      yield* unlock([33, SOLO])
      yield* bredAlone('oxeye-daisy', 'common-daisy', 'golden-marguerite')
    }],
    ['Gerbera', function* () {
      // A Common Daisy tended by bees, with no daisy beside it, blooms as a Gerbera: learn Tending bees,
      // then grow a fresh daisy on the right path's second stop with the first stop left empty.
      yield* learn('tending', 1)
      reserved = new Set([RIGHT.donor, RIGHT.receiver, ...G.orthogonalNeighbors(RIGHT.receiver)])
      for (const c of G.orthogonalNeighbors(RIGHT.receiver)) if (s.plots[c] && familyOf(s.plots[c]!.species) === 'daisy') yield* clear(c)
      yield* clear(RIGHT.donor)
      while (!s.codex.includes('gerbera')) {
        yield* clear(RIGHT.receiver)
        yield* plantAt(RIGHT.receiver, 'common-daisy')
        yield* grow([RIGHT.receiver])
      }
    }],
    ['Shasta Daisy', function* () {
      yield* useUpPath()
      yield* unlock([UP.donor])
      yield* move(SOLO, UP.donor)
      yield* hybrid('golden-marguerite', 'oxeye-daisy', { 16: 'common-daisy', 18: 'common-daisy' }, 'shasta-daisy')
    }],
    ['Red and Yellow Tulips (bird)', () => bird('daisy', ['red-tulip', 'yellow-tulip'])],
    ['Parrot Tulip', () => hybrid('yellow-tulip', 'red-tulip', { 11: 'yellow-tulip', 18: 'yellow-tulip' }, 'parrot-tulip')],
    ['Dog Rose (bird)', () => bird('tulip', ['dog-rose'])],
    ['Rembrandt Tulip', function* () {
      yield* unlock([29, 30, 36])
      yield* besides('dog-rose', 'red-tulip', 'rembrandt-tulip')
    }],
    ['Viceroy', function* () {
      // A Parrot Tulip on 15 blooms ringed by Rembrandts on its three neighbours, 10, 16 and 20.
      yield* unlock([22])
      reserved = new Set([TARGET, 22, 30, 36])
      for (const c of [22, 30, 36]) yield* have(c, 'rembrandt-tulip')
      yield* plantAt(TARGET, 'parrot-tulip')
      yield* grow([TARGET])
      yield* until('viceroy-tulip')
    }],
    ['Semper Augustus', function* () {
      reserved = new Set([DONOR(), RECEIVER(), ...spot.around, SOLO, 33, 39, TARGET])
      for (const c of [11, 18]) yield* have(c, 'red-tulip')
      yield* have(DONOR(), 'rembrandt-tulip') // planted after the reds have bloomed, so they don't break
      yield* move(TARGET, RECEIVER()) // the grown Viceroy
      yield* hybrid('rembrandt-tulip', 'viceroy-tulip', { 11: 'red-tulip', 18: 'red-tulip' }, 'semper-augustus')
    }],
    ['Red Rose', () => besides('dog-rose', 'dog-rose', 'red-rose')],
    ['White Rose', () => besides('common-daisy', 'dog-rose', 'white-rose')],
    ['Tudor Rose', () => hybrid('red-rose', 'white-rose', { 18: 'dog-rose' }, 'tudor-rose')],
    ['Black Baccara', () => hybrid('red-rose', 'red-rose', { 18: 'dog-rose' }, 'black-baccara')],
    ['Blue Rose', () => hybrid('tudor-rose', 'black-baccara', { 18: 'dog-rose' }, 'blue-rose')],
    ['Madonna and Tiger Lilies (bird)', () => bird('rose', ['madonna-lily', 'tiger-lily'])],
    ['Easter Lily', () => besides('white-rose', 'madonna-lily', 'easter-lily')],
    ['Stargazer Lily', () => bredAlone('madonna-lily', 'tiger-lily', 'stargazer-lily')],
    ['Regal Lily', function* () {
      yield* move(SOLO, DONOR())
      yield* hybrid('stargazer-lily', 'easter-lily', { 11: 'madonna-lily' }, 'regal-lily')
    }],
    ['Golden-rayed Lily', function* () {
      reserved = new Set([15, 16, 17, 23, 9, 8])
      for (const c of [15, 17, 23]) yield* have(c, 'madonna-lily')
      yield* plantAt(16, 'regal-lily')
      yield* grow([16])
      yield* until('golden-rayed-lily')
    }],
    ['Moth and Bee Orchids (bird)', function* () {
      yield* unlock([37, 38])
      yield* bird('lily', ['moth-orchid', 'bee-orchid'])
    }],
    ['Vanilla Orchid', function* () {
      // A Moth Orchid tended by bees: the nursery is on the left path bending down, so it needs both
      // ranks of Bent paths.
      yield* learn('bent-paths', 2)
      reserved = new Set([NURSERY, HOST, 30, 36])
      yield* have(HOST, 'common-daisy')
      while (!s.codex.includes('vanilla-orchid')) {
        yield* clear(NURSERY)
        yield* plantAt(NURSERY, 'moth-orchid')
        yield* grow([NURSERY])
      }
    }],
    ["Lady's Slipper", () => besides('dog-rose', 'bee-orchid', 'ladys-slipper')],
    ["Darwin's Orchid", () => hybrid('vanilla-orchid', 'ladys-slipper', { 9: 'moth-orchid', 11: 'moth-orchid' }, 'darwins-orchid', NURSERY)],
    ['Ghost Orchid', () => besides('black-baccara', 'darwins-orchid', 'ghost-orchid')],
  ]

  for (const [name, step] of steps) {
    waits = { honey: 0, growth: 0, bird: 0, bees: 0, other: 0 }
    stepStart = t
    const it = step()
    for (;;) {
      const r = it.next()
      if (r.done) break
      pass()
      if (t > LIMIT) break
    }
    reserved = new Set()
    milestones.push({ name, at: t, honey: s.honey, tending: s.hives[0].skills.tending ?? 0, plots: G.unlockedCount(s), borrowed, waits })
    if (t > LIMIT) break
  }
  void stepStart
  if (process.env.SIM_DUMP) writeFileSync('sim/dump.json', JSON.stringify({ seeds: s.seeds, plots: s.plots.map((p, i) => p && { i, ...p }).filter(Boolean), hives: s.hives, feeder: s.feeder, codex: s.codex, honey: s.honey, reserved: [...reserved], unlocked: s.unlocked, clears: s.clears, saving, fromBirds: [...fromBirds.keys()], t }, null, 1))
  return { milestones, found, earned, s, stranded }
}

it('playthrough', () => {
  const runs = Array.from({ length: RUNS }, (_, k) => play(k + FIRST_SEED))
  const lines: string[] = [`Check-in every ${INTERVAL}s, ${RUNS} runs. Times are game time from a new garden (median run shown, min-max in brackets).`, '']
  const names = runs[0].milestones.map((m) => m.name)
  let prev = 0
  lines.push('| # | Milestone | Reached at | Step took | Waiting on (median run) | Honey then | Tending, plots | Patches borrowed |')
  lines.push('|---|---|---|---|---|---|---|---|')
  names.forEach((name, k) => {
    const ats = runs.map((r) => r.milestones[k]?.at ?? NaN).sort((a, b) => a - b)
    const med = runs.map((r) => r.milestones[k]).filter(Boolean).sort((a, b) => a.at - b.at)[Math.floor(runs.length / 2)]
    if (!med) return
    const waits = Object.entries(med.waits).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([tag, v]) => `${tag} ${formatDuration(v)}`).join(', ')
    lines.push(`| ${k + 1} | ${name} | ${formatDuration(med.at)} (${formatDuration(ats[0])}–${formatDuration(ats.at(-1)!)}) | ${formatDuration(med.at - prev)} | ${waits} | ${formatNumber(med.honey)} | ${med.tending}, ${med.plots} | ${med.borrowed} |`)
    prev = med.at
  })
  // Waiting over the whole game: every moment of the bot's game is a wait for something, since it
  // acts at once at each check-in; the tag says what held it up.
  const TAGS: Tag[] = ['growth', 'bird', 'bees', 'honey', 'other']
  const total = (r: (typeof runs)[number]) => r.milestones.at(-1)?.at ?? 0
  const sum = (r: (typeof runs)[number], tag: Tag) => r.milestones.reduce((a, m) => a + m.waits[tag], 0)
  const byTotal = [...runs].sort((a, b) => total(a) - total(b))
  const medRun = byTotal[Math.floor(runs.length / 2)]
  const T = total(medRun)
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
  lines.push('', 'growth: a flower growing or a sport/hybrid coming up; bird: the bird resting, or bag room for its seed; bees: a seed head forming and ripening; honey: saving up for a hive skill; other: a seed head ripening on a patch the bot needs to clear.')
  const last = runs[0].s
  lines.push('', 'Patches are earned: 3 to start, 1 to clear at once, 1 per discovery. "Patches borrowed" is how many more the bot\'s fixed layout had needed by then.')
  lines.push('', `Run 1 ended with Tending bees ${last.hives[0].skills.tending ?? 0}, plots: ${G.unlockedCount(last)}, codex ${last.codex.length}/${SPECIES.length}, honey made by bees: ${formatNumber(runs[0].earned)}`)
  lines.push(`Orchid seeds from birds planted with no host, per run: ${runs.map((r) => r.stranded).join(', ')}`)
  lines.push(`Growth needed (base seconds): ${['shasta-daisy', 'semper-augustus', 'black-baccara', 'blue-rose', 'golden-rayed-lily', 'ghost-orchid'].map((x) => `${x} ${formatDuration(growthNeeded(x as SpeciesId))}`).join(', ')}`)
  console.log(lines.join('\n'))
  writeFileSync(`sim/result-${INTERVAL}s.md`, lines.join('\n') + '\n')
}, 600_000)
