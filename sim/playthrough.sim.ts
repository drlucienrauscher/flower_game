// A bot that plays Bloomcraft with the real game rules, as fast as a diligent player could, and logs
// when each milestone happens and what it was waiting on. It knows the answer to every puzzle, so its
// times are a lower bound: real players also spend time working the riddles out.
//
// Run: npx vitest run -c sim/vitest.config.ts
// Settings via env: SIM_INTERVAL (seconds between the player's check-ins, default 30), SIM_RUNS.
import { it } from 'vitest'
import { writeFileSync } from 'node:fs'
import * as G from '../src/lib/game'
import { HIVE_PRICES, codexSeedPrice, formatDuration, formatNumber, growthNeeded } from '../src/lib/economy'
import { FEED_CHANCE, nextFeederRankCost } from '../src/lib/feeder'
import { SPECIES, familyOf, species, type FamilyId, type SpeciesId } from '../src/lib/species'
import type { SkillId } from '../src/lib/skills'

const INTERVAL = Number(process.env.SIM_INTERVAL ?? 30)
const RUNS = Number(process.env.SIM_RUNS ?? 5)
const FIRST_SEED = Number(process.env.SIM_SEED ?? 1)
const LIMIT = Number(process.env.SIM_DAYS ?? 120) * 24 * 3600

type Tag = 'coins' | 'growth' | 'bird' | 'bees' | 'other'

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

// Field layout (5x5, index = row * 5 + col). The hive moves to 2 facing down: its bee flies 7 then 12.
const HIVE = 2
const DONOR = 7
const RECEIVER = 12
const SOLO = 0 // a lone patch: 1 and 5 stay empty
const TARGET = 15 // sport target; its inducer stands on 20, and 10 and 16 stay empty
const INDUCER = 20
const NURSERY = 21 // orchids grow here, clinging to a daisy on 22
const HOST = 22
const UNLOCK_ORDER = [7, 2, 6, 8, 11, 13, 5, 0, 1, 15, 16, 20, 10, 21, 22, 17, 9, 19, 3, 4, 18, 23, 24]
const SKILL_ORDER: SkillId[] = ['deep-soak', 'busy-bees', 'haggler', 'haggler', 'haggler', 'deep-soak', 'deep-soak', 'quick-refill', 'quick-refill', 'quick-refill', 'busy-bees', 'busy-bees']

interface Milestone { name: string; at: number; coins: number; can: string; plots: number; borrowed: number; waits: Record<Tag, number> }

function play(seed: number) {
  const rng = mulberry32(seed)
  const s = G.newGame()
  let t = 0
  const milestones: Milestone[] = []
  const found = new Map<SpeciesId, number>()
  let waits: Record<Tag, number> = { coins: 0, growth: 0, bird: 0, bees: 0, other: 0 }
  let stepStart = 0
  /** Cells the current step controls: the farm keeps off them. */
  let reserved = new Set<number>()
  /** Growing flowers to water first. */
  const priority = new Set<number>()
  /** Never water these (it would change what they bloom as). */
  const noWater = new Set<number>()
  /** Coins the current step is saving for, so the chores don't spend them. */
  let saving = 0
  let birdFamily: FamilyId | null = null
  let skillIdx = 0
  let earned = 0
  let stranded = 0
  /** Patches the bot's layout needed beyond those discoveries had earned (it borrows them to go on). */
  let borrowed = 0
  /** Patches where a bird's seed was planted and has not bloomed yet. */
  const fromBirds = new Set<number>()

  const permanent = () => {
    const out = new Set<number>([HIVE])
    if (s.codex.some((x) => familyOf(x) === 'orchid') || birdFamily === 'lily') out.add(HOST).add(NURSERY)
    return out
  }
  const blocked = (i: number) => reserved.has(i) || permanent().has(i)
  const farmCells = () => s.plots.map((_, i) => i).filter((i) => s.unlocked[i] && !G.isTaken(s, i) && !blocked(i))

  function sell(i: number) {
    const before = s.coins
    if (G.sellFlower(s, i).ok) earned += s.coins - before
  }

  /** What a player does at every check-in, besides the step at hand. */
  function chores() {
    // Gardener skills.
    while (skillIdx < SKILL_ORDER.length && G.learnSkill(s, SKILL_ORDER[skillIdx]).ok) skillIdx++
    // Seeds birds left in the bag: plant them first, an orchid beside something to cling to.
    for (const seed of [...s.seeds]) {
      if (!seed.label.startsWith('Seed from')) continue
      const empty = farmCells().filter((i) => !s.plots[i])
      const orchid = familyOf(seed.species) === 'orchid'
      const held = (i: number) => G.orthogonalNeighbors(i).some((n) => G.isTaken(s, n) || (G.isMature(s.plots[n]) && familyOf(s.plots[n]!.species) !== 'orchid'))
      const free = (orchid ? empty.find(held) : undefined) ?? empty[0]
      if (free === undefined) break
      G.plant(s, seed.id, free)
      fromBirds.add(free)
      if (orchid && G.needsHost(s, free)) stranded++
    }
    // Farm: sell grown flowers, plant daisies (a coin a seed, from the codex). Daisies pay for
    // themselves, so the farm keeps going even while saving up.
    for (const i of farmCells()) {
      const f = s.plots[i]
      if (f && G.isMature(f)) {
        if (f.pod) { if (f.pod.left <= 0 && !G.bagFull(s)) { G.harvestPod(s, i); sellJunkSeeds() } }
        else sell(i)
      }
      // Keep a patch free for a bird's seed waiting in the bag.
      if (s.seeds.some((x) => x.label.startsWith('Seed from'))) continue
      if (!s.plots[i] && !G.bagFull(s) && s.coins >= codexSeedPrice('common-daisy') && G.buyCodexSeed(s, 'common-daisy').ok) G.plant(s, s.seeds.at(-1)!.id, i)
    }
    // The safeguard the store runs after every tick.
    G.findLostDaisy(s)
    // Water: the step's flowers first, else turn a farm daisy into a Gerbera.
    const can = G.ownedCan(s)
    if (can && s.can!.left <= 0) {
      const power = G.canPower(s, can)
      const growing = (i: number) => {
        const f = s.plots[i]
        return !!f && !G.isMature(f) && !noWater.has(i) && (f.boost?.power ?? 0) < power && !G.needsHost(s, i)
      }
      const first = [...priority].filter(growing).sort((a, b) => G.plotTimeToBloom(s, b) - G.plotTimeToBloom(s, a))[0]
      const farm = farmCells().find((i) => growing(i) && s.plots[i]!.species === 'common-daisy')
      const target = first ?? farm
      if (target !== undefined) G.water(s, target)
    }
    // Buy: cans, then plots, then feeder skills, keeping what the step is saving for.
    const spare = () => s.coins - saving
    const next = G.nextCan(s)
    if (next && spare() >= next.cost) G.buyCan(s, next.id)
    // Patches are earned by discoveries now: spare ones grow the farm.
    while (s.clears > 0) {
      const cell = UNLOCK_ORDER.find((i) => !s.unlocked[i] && G.canClear(s, i))
      if (cell === undefined || !G.unlockPlot(s, cell).ok) break
    }
    if (s.feeder && birdFamily) {
      for (const id of ['far-travellers', 'sweet-mix'] as const) {
        const cost = nextFeederRankCost(s.feeder.skills, id)
        if (cost !== null && spare() >= cost * 3) G.learnFeederSkill(s, id)
      }
    }
  }

  function sellJunkSeeds() {
    for (const seed of [...s.seeds]) if (!seed.label.startsWith('Seed from') && seed.label.includes(' × ')) G.sellSeed(s, seed.id)
  }

  /** Let one check-in interval pass. */
  function pass() {
    chores()
    const before = new Set(s.codex)
    // Real check-ins are never perfectly regular.
    const dt = INTERVAL + Math.floor(rng() * 7) - 3
    G.tick(s, dt, Infinity, rng)
    t += dt
    for (const id of s.codex) if (!before.has(id)) found.set(id, t)
  }

  function* waitFor(cond: () => boolean, tag: Tag): Generator<void, void> {
    while (!cond()) {
      if (t > LIMIT) throw new Error('time limit')
      waits[tag] += INTERVAL // (close enough: check-ins vary by a few seconds)
      yield
    }
  }

  function* coinsFor(amount: number): Generator<void, void> {
    saving = amount
    yield* waitFor(() => s.coins >= amount, 'coins')
    saving = 0
  }

  function* unlock(cells: number[]) {
    for (const c of cells) {
      while (!s.unlocked[c]) {
        const cell = UNLOCK_ORDER.find((i) => !s.unlocked[i] && G.canClear(s, i))!
        if (s.clears < 1) { s.clears++; borrowed++ } // the layout needs more room than has been earned
        G.unlockPlot(s, cell)
      }
    }
  }

  /** Empty a patch: sell a grown flower, dig up a growing one, harvest a seed head first. */
  function* clear(i: number): Generator<void, void> {
    for (;;) {
      const f = s.plots[i]
      if (!f) return
      if (f.pod) {
        yield* waitFor(() => !s.plots[i]?.pod || (s.plots[i]!.pod!.left <= 0 && !G.bagFull(s)), 'other')
        if (s.plots[i]?.pod) { G.harvestPod(s, i); sellJunkSeeds() }
        continue
      }
      if (G.isMature(f)) sell(i)
      else G.digUp(s, i)
    }
  }

  function* getSeed(id: SpeciesId): Generator<void, number> {
    // The garden's starting daisy seed first.
    const own = id === 'common-daisy' && s.seeds.find((x) => x.species === id && !x.label.startsWith('Seed from'))
    if (own) return own.id
    yield* waitFor(() => !G.bagFull(s), 'other')
    // A daisy seed can only be bought once the first daisy has bloomed into the codex.
    yield* waitFor(() => s.codex.includes(id), 'growth')
    yield* coinsFor(codexSeedPrice(id))
    G.buyCodexSeed(s, id)
    return s.seeds.at(-1)!.id
  }

  function* plantAt(i: number, id: SpeciesId) {
    yield* unlock([i])
    yield* clear(i)
    const seed = yield* getSeed(id)
    G.plant(s, seed, i)
  }

  function* grow(cells: number[], wantWatered = false) {
    // Never water a flower that has a "watered" sport (a Common Daisy would bloom as a Gerbera, a Moth
    // Orchid as a Vanilla Orchid) unless that is the point.
    const sportsWhenWatered = (c: number) => (species(s.plots[c]!.species).sports ?? []).some((x) => x.when.kind === 'watered')
    for (const c of cells) if (s.plots[c] && (wantWatered || !sportsWhenWatered(c))) priority.add(c)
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
    yield* waitFor(() => (ripe(RECEIVER) || ripe(DONOR)) && !G.bagFull(s), 'bees')
    G.harvestPod(s, ripe(RECEIVER) ? RECEIVER : DONOR)
    return s.seeds.at(-1)!
  }

  function* until(id: SpeciesId) {
    yield* waitFor(() => s.codex.includes(id), 'growth')
  }

  /** Cross with rich pollen: the donor stands in a bed of its family on the bee's first stop. */
  function* hybrid(donor: SpeciesId, receiver: SpeciesId, fillers: Record<number, SpeciesId>, result: SpeciesId, plantOn = SOLO) {
    reserved = new Set([DONOR, RECEIVER, 6, 8, 11, 13, 17, plantOn, ...(plantOn === SOLO ? [1, 5] : [])])
    for (const c of [6, 8, 11, 13, 17, ...(plantOn === SOLO ? [1, 5] : [])]) if (!(c in fillers)) yield* clear(c)
    for (const [c, id] of Object.entries(fillers)) yield* have(+c, id)
    yield* have(DONOR, donor)
    yield* have(RECEIVER, receiver)
    let seed: G.Seed
    do {
      seed = yield* pod()
      if (seed.species !== result) G.sellSeed(s, seed.id)
    } while (seed.species !== result)
    yield* clear(plantOn)
    G.plant(s, seed.id, plantOn)
    yield* grow([plantOn])
    yield* until(result)
  }

  /** A sport: plant `id` on the target beside a grown inducer. */
  function* besides(inducer: SpeciesId, id: SpeciesId, result: SpeciesId, water = false) {
    reserved = new Set([TARGET, INDUCER, 10, 16])
    yield* clear(10)
    yield* clear(16)
    yield* have(INDUCER, inducer)
    yield* plantAt(TARGET, id)
    if (!water) noWater.add(TARGET)
    yield* grow([TARGET])
    noWater.delete(TARGET)
    yield* until(result)
  }

  /** Bred-only sport: cross for a seed of `want` from these parents, then plant it alone. */
  function* bredAlone(donor: SpeciesId, receiver: SpeciesId, result: SpeciesId) {
    reserved = new Set([DONOR, RECEIVER, 6, 8, 11, 13, 17, SOLO, 1, 5])
    for (const c of [6, 8, 11, 13, 17, 1, 5]) yield* clear(c)
    // The receiver blooms first with nothing beside it, so a Common Daisy stays common (beside the
    // Oxeye donor it would bloom as an Oxeye too); the donor joins it once it has bloomed.
    yield* clear(DONOR)
    yield* have(RECEIVER, receiver)
    yield* have(DONOR, donor)
    for (;;) {
      const seed = yield* pod()
      if (seed.species !== receiver) { G.sellSeed(s, seed.id); continue }
      yield* clear(SOLO)
      G.plant(s, seed.id, SOLO)
      noWater.add(SOLO)
      yield* grow([SOLO])
      noWater.delete(SOLO)
      if (s.codex.includes(result)) return
    }
  }

  /** Feed a bird until these species are found: the best seeds of its family that are cheap enough. */
  function* bird(family: FamilyId, want: SpeciesId[]) {
    birdFamily = family
    reserved = new Set()
    while (!want.every((x) => s.codex.includes(x))) {
      if (s.feeder!.seeds.length === 0) {
        const options = s.codex.filter((x) => familyOf(x) === family)
        if (!options.length) throw new Error(`no ${family} to feed`)
        for (let k = 0; k < 3; k++) {
          const affordable = options.filter((x) => codexSeedPrice(x) <= Math.max(50, (s.coins - saving) * 0.1))
          const pick = (affordable.length ? affordable : options).sort((a, b) => FEED_CHANCE[species(b).tier] - FEED_CHANCE[species(a).tier] || codexSeedPrice(a) - codexSeedPrice(b))[0]
          const seed = yield* getSeed(pick)
          G.fillFeeder(s, seed)
        }
      }
      const found = () => want.every((x) => s.codex.includes(x))
      yield* waitFor(() => s.feeder!.seeds.length === 0 || found(), 'bird')
      // Let the bird's seed be planted and bloom before judging.
      yield* waitFor(() => {
        for (const i of fromBirds) if (!s.plots[i] || G.isMature(s.plots[i]) || G.needsHost(s, i)) fromBirds.delete(i)
        return found() || (!s.seeds.some((x) => x.label.startsWith('Seed from')) && fromBirds.size === 0)
      }, 'growth')
    }
    birdFamily = null
  }

  const steps: [string, () => Generator<void, void>][] = [
    ['Oxeye Daisy', function* () {
      reserved = new Set([6, 7, 8, RECEIVER])
      yield* unlock([DONOR, 6, 8])
      for (const c of [6, 8, DONOR, RECEIVER]) yield* plantAt(c, 'common-daisy')
      noWater.add(RECEIVER)
      yield* grow([RECEIVER])
      noWater.delete(RECEIVER)
      yield* until('oxeye-daisy')
    }],
    ['Gerbera', function* () {
      reserved = new Set()
      yield* until('gerbera')
    }],
    ['First hive bought', function* () {
      // A new garden has no hive: buy one, then move it to the breeding spot facing down.
      reserved = new Set([HIVE])
      yield* unlock([HIVE])
      yield* clear(HIVE)
      yield* coinsFor(HIVE_PRICES[0])
      G.buyHive(s)
      const at = s.hives[0].at
      if (at !== HIVE) { yield* clear(HIVE); G.moveHive(s, at, HIVE) }
      while (s.hives[0].facing !== 'down') G.turnHive(s, HIVE)
      reserved = new Set()
    }],
    ['Golden Marguerite', function* () {
      yield* unlock([5, SOLO, 1])
      yield* bredAlone('oxeye-daisy', 'common-daisy', 'golden-marguerite')
    }],
    ['Shasta Daisy', function* () {
      yield* move(SOLO, DONOR)
      yield* hybrid('golden-marguerite', 'oxeye-daisy', { 6: 'common-daisy', 8: 'common-daisy' }, 'shasta-daisy')
    }],
    ['Bird feeder', function* () {
      reserved = new Set()
      yield* coinsFor(100)
      G.buyFeeder(s)
    }],
    ['Red and Yellow Tulips (bird)', () => bird('daisy', ['red-tulip', 'yellow-tulip'])],
    ['Parrot Tulip', () => hybrid('yellow-tulip', 'red-tulip', { 6: 'yellow-tulip', 11: 'yellow-tulip' }, 'parrot-tulip')],
    ['Dog Rose (bird)', () => bird('tulip', ['dog-rose'])],
    ['Rembrandt Tulip', function* () {
      yield* unlock([15, 16, 20])
      yield* besides('dog-rose', 'red-tulip', 'rembrandt-tulip')
    }],
    ['Viceroy', function* () {
      // A Parrot Tulip on 15 blooms ringed by Rembrandts on its three neighbours, 10, 16 and 20.
      yield* unlock([10])
      reserved = new Set([TARGET, 10, 16, 20])
      for (const c of [10, 16, 20]) yield* have(c, 'rembrandt-tulip')
      yield* plantAt(TARGET, 'parrot-tulip')
      yield* grow([TARGET])
      yield* until('viceroy-tulip')
    }],
    ['Semper Augustus', function* () {
      reserved = new Set([DONOR, RECEIVER, 6, 8, 11, 13, 17, SOLO, 1, 5, TARGET])
      for (const c of [6, 11]) yield* have(c, 'red-tulip')
      yield* have(DONOR, 'rembrandt-tulip') // planted after the reds have bloomed, so they don't break
      yield* move(TARGET, RECEIVER) // the grown Viceroy
      yield* hybrid('rembrandt-tulip', 'viceroy-tulip', { 6: 'red-tulip', 11: 'red-tulip' }, 'semper-augustus')
    }],
    ['Red Rose', () => besides('dog-rose', 'dog-rose', 'red-rose')],
    ['White Rose', () => besides('common-daisy', 'dog-rose', 'white-rose')],
    ['Tudor Rose', () => hybrid('red-rose', 'white-rose', { 8: 'dog-rose' }, 'tudor-rose')],
    ['Black Baccara', () => hybrid('red-rose', 'red-rose', { 8: 'dog-rose' }, 'black-baccara')],
    ['Blue Rose', () => hybrid('tudor-rose', 'black-baccara', { 8: 'dog-rose' }, 'blue-rose')],
    ['Madonna and Tiger Lilies (bird)', () => bird('rose', ['madonna-lily', 'tiger-lily'])],
    ['Easter Lily', () => besides('white-rose', 'madonna-lily', 'easter-lily')],
    ['Stargazer Lily', () => bredAlone('madonna-lily', 'tiger-lily', 'stargazer-lily')],
    ['Regal Lily', function* () {
      yield* move(SOLO, DONOR)
      yield* hybrid('stargazer-lily', 'easter-lily', { 8: 'madonna-lily' }, 'regal-lily')
    }],
    ['Golden-rayed Lily', function* () {
      reserved = new Set([5, 6, 7, 11, 1, 0])
      for (const c of [5, 7, 11]) yield* have(c, 'madonna-lily')
      yield* plantAt(6, 'regal-lily')
      yield* grow([6])
      yield* until('golden-rayed-lily')
    }],
    ['Moth and Bee Orchids (bird)', function* () {
      yield* unlock([21, 22])
      yield* bird('lily', ['moth-orchid', 'bee-orchid'])
    }],
    ['Vanilla Orchid', function* () {
      reserved = new Set([NURSERY, HOST, 16, 20])
      yield* have(HOST, 'common-daisy')
      yield* plantAt(NURSERY, 'moth-orchid')
      yield* grow([NURSERY], true) // watered on purpose: that is the sport
      yield* until('vanilla-orchid')
    }],
    ["Lady's Slipper", () => besides('dog-rose', 'bee-orchid', 'ladys-slipper')],
    ["Darwin's Orchid", () => hybrid('vanilla-orchid', 'ladys-slipper', { 6: 'moth-orchid', 8: 'moth-orchid', 17: 'common-daisy' }, 'darwins-orchid', NURSERY)],
    ['Ghost Orchid', () => besides('black-baccara', 'darwins-orchid', 'ghost-orchid')],
  ]

  for (const [name, step] of steps) {
    waits = { coins: 0, growth: 0, bird: 0, bees: 0, other: 0 }
    stepStart = t
    const it = step()
    for (;;) {
      const r = it.next()
      if (r.done) break
      pass()
      if (t > LIMIT) break
    }
    reserved = new Set()
    milestones.push({ name, at: t, coins: s.coins, can: G.ownedCan(s)?.name ?? 'none', plots: G.unlockedCount(s), borrowed, waits })
    if (t > LIMIT) break
  }
  void stepStart
  if (process.env.SIM_DUMP) writeFileSync('sim/dump.json', JSON.stringify({ seeds: s.seeds, plots: s.plots.map((p, i) => p && { i, ...p }).filter(Boolean), hives: s.hives, feeder: s.feeder, codex: s.codex, coins: s.coins, reserved: [...reserved] }, null, 1))
  return { milestones, found, earned, s, stranded }
}

it('playthrough', () => {
  const runs = Array.from({ length: RUNS }, (_, k) => play(k + FIRST_SEED))
  const lines: string[] = [`Check-in every ${INTERVAL}s, ${RUNS} runs. Times are game time from a new garden (median run shown, min-max in brackets).`, '']
  const names = runs[0].milestones.map((m) => m.name)
  let prev = 0
  lines.push('| # | Milestone | Reached at | Step took | Waiting on (median run) | Coins then | Can, plots | Patches borrowed |')
  lines.push('|---|---|---|---|---|---|---|---|')
  names.forEach((name, k) => {
    const ats = runs.map((r) => r.milestones[k]?.at ?? NaN).sort((a, b) => a - b)
    const med = runs.map((r) => r.milestones[k]).filter(Boolean).sort((a, b) => a.at - b.at)[Math.floor(runs.length / 2)]
    if (!med) return
    const waits = Object.entries(med.waits).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([tag, v]) => `${tag} ${formatDuration(v)}`).join(', ')
    lines.push(`| ${k + 1} | ${name} | ${formatDuration(med.at)} (${formatDuration(ats[0])}–${formatDuration(ats.at(-1)!)}) | ${formatDuration(med.at - prev)} | ${waits} | ${formatNumber(med.coins)} | ${med.can}, ${med.plots} | ${med.borrowed} |`)
    prev = med.at
  })
  const last = runs[0].s
  lines.push('', 'Patches are earned: 3 to start, 1 to clear at once, 1 per discovery. "Patches borrowed" is how many more the bot\'s fixed layout had needed by then.')
  lines.push('', `Run 1 ended with can: ${last.can?.id}, plots: ${G.unlockedCount(last)}, codex ${last.codex.length}/${SPECIES.length}, coins earned selling: ${formatNumber(runs[0].earned)}`)
  lines.push(`Orchid seeds from birds planted with no host, per run: ${runs.map((r) => r.stranded).join(', ')}`)
  lines.push(`Growth needed (base seconds): ${['shasta-daisy', 'semper-augustus', 'black-baccara', 'blue-rose', 'golden-rayed-lily', 'ghost-orchid'].map((x) => `${x} ${formatDuration(growthNeeded(x as SpeciesId))}`).join(', ')}`)
  console.log(lines.join('\n'))
  writeFileSync(`sim/result-${INTERVAL}s.md`, lines.join('\n') + '\n')
}, 600_000)
