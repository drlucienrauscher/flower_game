// Bringing old saves up to date. Each step takes a save from one version to the next and keeps
// everything it can; store.svelte.ts runs the ones a save needs, oldest first. Saves before
// version 26 had patches to clear, a bird feeder on the fence and hive skills bought with honey.
import { FIELD_CELLS, FIELD_SIDE, GROWTH_BASE, LEVEL_STEP, REMOVED_CANS, SEED_BAG_SIZE, SEED_SECONDS, growthNeeded } from './economy'
import { HIVE_SKILLS, REMOVED_HIVE_SKILLS, SPURTS, TENDING_CLUSTERS, hiveRank, hiveSkill, pathLength, skillPrice, type HiveSkillRanks } from './hives'
import { SPECIES, species, type SpeciesId } from './species'
import { CENTRE, HIVE_FACING, growthProgress, isTaken, newHive, resetBees, shapedPath, speciesName, type ShapedPath, type Bee, type Facing, type Flower, type GameState, type Hive, type Seed } from './game'

/** The chapters in the order they had before version 44. */
const OLD_CHAPTERS = ['daisy', 'tulip', 'rose', 'iris', 'lily', 'orchid']
/** A flower's level before version 44: its tier plus its family's place, those sharing a tier splitting the way to the next. */
const oldLevel = (id: SpeciesId) => {
  const x = species(id)
  const peers = SPECIES.filter((y) => y.family === x.family && y.tier === x.tier)
  return x.tier + OLD_CHAPTERS.indexOf(x.family) + peers.indexOf(x) / peers.length
}

/** A hive of versions 26 to 32: skill points (honeycombs) bought with pollen went into its tree. */
type PointedHive = Hive & { points: number }
/** Honeycombs in a tree of version 31 or 32: a rank took as many as its cell's ring (one at the middle). */
const honeycombsIn = (ranks: HiveSkillRanks) => HIVE_SKILLS.reduce((n, s) => n + hiveRank(ranks, s.id) * Math.max(1, s.ring), 0)
/** Pollen the next honeycomb cost in versions 31 and 32, when `bought` had been made. */
const honeycombPrice = (bought: number) => [10, 15][bought] ?? Math.round(40 * 1.6 ** (bought - 2))

/** A flower of a save before version 35: a pollinated one went to seed, a seed head that ripened. */
type OldFlower = Flower & { pod?: { species: SpeciesId; label: string; left: number; parents?: [SpeciesId, SpeciesId] } }

/** The bird feeder old saves had on the fence. */
export interface OldFeeder {
  seeds: Seed[]
  wait: number
  points: number
  wish?: string
  lastVisit?: { n: number; species: string; count?: number; next?: boolean }
  skills: Record<string, number | undefined>
}

/** A hive of an old save: skills bought with honey, no points, species or foraging. */
export interface OldHive {
  at: number
  facing: Facing
  skills: Record<string, number | undefined>
  bees: Bee[]
}

/** A save from before version 26. */
export type OldState = Omit<GameState, 'version' | 'hives'> & {
  version: number
  /** Which patches had been cleared for planting. */
  unlocked: boolean[]
  /** Patches discoveries had earned and not yet cleared. */
  clears: number
  feeder: OldFeeder
  hives: OldHive[]
  /** Grown flowers kept off the field. */
  storage: Flower[]
}

/** How many flowers the storage held, before version 27 took it away. */
const STORAGE_SIZE = 6

/** Where an old save's single hive went when hives became placeable. */
const STARTING_HIVE = 11

/** What each hive skill cost in honey, rank by rank, before skill points (version 25 and older). */
const OLD_HIVE_COSTS: Record<string, number[]> = {
  comb: [150, 600, 2_000, 6_000], 'longer-paths': [50, 3_000], 'back-path': [150], 'side-paths': [600],
  'bent-paths': [2_000, 6_000], 'more-bees': [150, 600, 2_000], 'quick-wings': [200, 750, 2_500],
  tending: [100, 600, 3_000, 18_000, 150_000], 'quick-ripening': [150, 600],
}

/**
 * Bring a save from before bees tended flowers (version 22 and older) up to date. Its paths reached
 * two patches, so its hive gets the first rank of Longer paths for free, keeping every path as it
 * was. Watering cans are gone: the strongest can it held is paid back, watered flowers lose their
 * boost but count as tended (so a watered daisy can still bloom as a Gerbera), and the gardener's
 * watering skills go (their points come back by themselves). Returns the honey paid back.
 */
export function toGrowingPaths(state: OldState): number {
  for (const h of state.hives) {
    if ((h.skills['longer-paths'] ?? 0) < 1) h.skills['longer-paths'] = 1
  }
  const old = state as { can?: { id: string } | null; cans?: Record<string, number> }
  const held = [...Object.keys(old.cans ?? {}), ...(old.can ? [old.can.id] : [])]
  const refund = Math.max(0, ...held.map((id) => REMOVED_CANS[id] ?? 0))
  delete old.can
  delete old.cans
  state.honey += refund
  for (const f of [...state.plots, ...state.storage]) {
    if (!f) continue
    const w = f as Flower & { boost?: unknown; watered?: boolean }
    if (w.watered && growthProgress(f) < 1) f.tended = true
    delete w.boost
    delete w.watered
  }
  const skills = (state as { skills?: Record<string, number> }).skills
  if (skills) {
    delete skills['deep-soak']
    delete skills['quick-refill']
  }
  return refund
}

/** Where a patch of the old 5x5 field lies on the 7x7 one: the same place, one ring further in. */
export const widerIndex = (i: number) => (Math.floor(i / 5) + 1) * FIELD_SIDE + (i % 5) + 1

/**
 * Bring a save from the 5x5 field (version 21 and older) to the 7x7 one: everything keeps its place,
 * with a new ring of overgrown patches around it. The hive's bees start their paths afresh.
 */
export function toWiderField(state: OldState) {
  if (state.plots.length !== 25) return
  const plots: (Flower | null)[] = Array.from({ length: FIELD_CELLS }, () => null)
  const unlocked = Array.from({ length: FIELD_CELLS }, () => false)
  state.plots.forEach((f, i) => { plots[widerIndex(i)] = f })
  state.unlocked.forEach((u, i) => { unlocked[widerIndex(i)] = u })
  state.plots = plots
  state.unlocked = unlocked
  for (const h of state.hives) {
    h.at = widerIndex(h.at)
    for (const b of (h as unknown as Hive).bees ?? []) if (Array.isArray(b.path)) b.path = b.path.map(widerIndex)
    resetBees(h as unknown as Hive)
  }
}

/**
 * Bring a version 20 save to the single fixed hive (version 21). Run after toWiderField(). The hive with the most skills stays
 * and moves to the centre; whatever stood on the centre moves to the patch it left (or, for a garden
 * with no hive yet, to the first empty cleared patch, else storage, else the first empty patch,
 * cleared for it). Every other hive is taken away and its price and skills are paid back into the jar.
 * Returns the honey paid back.
 */
export function toFixedHive(state: OldState): number {
  // Long reach (one rank, 2,000 honey) became Bent paths, which costs the same for its first rank.
  for (const h of state.hives) {
    const skills = h.skills
    if (skills['long-reach']) { h.skills['bent-paths'] = 1; delete skills['long-reach'] }
  }
  const ranks = (h: OldHive) => Object.values(h.skills).reduce<number>((n, r) => n + (r ?? 0), 0)
  const hives = [...state.hives].sort((a, b) => ranks(b) - ranks(a))
  const keep = hives[0] ?? (newHive(CENTRE, HIVE_FACING) as unknown as OldHive)
  let refund = 0
  // What the extra hives cost when they could be bought: 2,500, 25,000 and 250,000.
  const prices = [2_500, 25_000, 250_000]
  for (const [k, h] of hives.slice(1).entries()) {
    refund += prices[k] ?? 0
    for (const [id, costs] of Object.entries(OLD_HIVE_COSTS)) for (let r = 0; r < (h.skills[id] ?? 0); r++) refund += costs[r] ?? 0
  }
  const from = hives[0] ? keep.at : -1
  state.hives = [keep]
  const there = state.plots[CENTRE]
  state.plots[CENTRE] = null
  state.unlocked[CENTRE] = true
  keep.at = CENTRE
  if (there && from !== CENTRE) {
    let to = from >= 0 ? from : state.plots.findIndex((f, i) => f === null && state.unlocked[i] && i !== CENTRE)
    if (to < 0 && state.storage.length < STORAGE_SIZE) state.storage.push(there)
    else {
      if (to < 0) to = state.plots.findIndex((f, i) => f === null && i !== CENTRE)
      state.unlocked[to] = true
      state.plots[to] = there
    }
  }
  resetBees(keep as unknown as Hive)
  state.honey += refund
  return refund
}

/**
 * Where an old save's hive goes: the starting spot if it is free, else the first empty cleared
 * patch, else the first empty patch (cleared for it). Facing right unless that path leaves the field.
 */
export function placeHiveForOldSave(plots: (Flower | null)[], unlocked: boolean[]): { at: number; facing: Facing } {
  const at = plots[STARTING_HIVE] === null
    ? STARTING_HIVE
    : (plots.findIndex((f, i) => f === null && unlocked[i]) + 1 || plots.findIndex((f) => f === null) + 1) - 1
  unlocked[at] = true
  // Old saves still had the 5x5 field here (toWiderField() widens them afterwards).
  return { at, facing: at % 5 >= 3 ? 'left' : 'right' }
}


/**
 * Bring a version 19 save to the honey jar: its coins and every hive's own honey go into the jar,
 * and the Haggler skill (better sale prices) becomes Sweet shapes at the same rank.
 */
export function toHoneyJar(old: object): OldState {
  const { coins, ...rest } = old as { coins?: number; hives: { honey?: number }[]; skills: Record<string, number | undefined> }
  let honey = coins ?? 0
  for (const h of rest.hives) {
    honey += h.honey ?? 0
    delete h.honey
  }
  if (rest.skills.haggler) rest.skills['sweet-shapes'] = rest.skills.haggler
  delete rest.skills.haggler
  return { ...(rest as unknown as OldState), version: 20, honey }
}

/**
 * Tidy a loaded save after a hive skill was taken out of the game: the jar gets back the honey
 * paid for such skills, and seed heads lose the flags those skills set. Returns the honey refunded.
 */
export function refundRemovedHiveSkills(state: OldState): number {
  let refunded = 0
  for (const hive of state.hives) {
    const skills = hive.skills
    for (const [id, cost] of Object.entries(REMOVED_HIVE_SKILLS)) {
      if (!skills[id]) continue
      state.honey += cost
      refunded += cost
      delete skills[id]
    }
  }
  for (const f of state.plots as (OldFlower | null)[]) if (f?.pod) delete (f.pod as { gather?: boolean }).gather
  return refunded
}




/**
 * Tidies the feeder of older saves: ones from before feeder skills have no skill list, ones from
 * before it hung on the fence a patch, and ones from before the single bird a list of birds seen.
 */
export function giveFeederSkills(state: OldState) {
  delete (state as OldState & { birdsSeen?: unknown }).birdsSeen
  if (!state.feeder) return
  state.feeder.skills ??= {}
  state.feeder.points ??= 0
  delete (state.feeder as OldFeeder & { at?: number }).at
  if (state.feeder.lastVisit) delete (state.feeder.lastVisit as { bird?: string }).bird
}

/**
 * Bring a version 24 save to the called bird (version 25): the feeder holds one seed, so any others
 * in it go back to the bag (while it has room; the rest are lost), the timed daisy drops are gone, and
 * the bird can be called at once. Returns how many seeds went back to the bag.
 */
export function toCalledBird(state: OldState): number {
  const f = state.feeder
  delete (f as OldFeeder & { daisyWait?: number }).daisyWait
  f.wait = 0
  const extra = f.seeds.splice(1)
  const back = extra.slice(0, Math.max(0, SEED_BAG_SIZE + (f.skills['bigger-bag'] ?? 0) - state.seeds.length))
  state.seeds.push(...back)
  return back.length
}

/**
 * Bring a version 23 save to the garden that starts with its feeder (version 24). The shop and the
 * gardener's skill tree are gone: a garden that never bought the feeder gets one, the codex no
 * longer sells seeds (birds drop Common Daisy seeds instead), the feeder starts with no seed points,
 * Far travellers (bought with honey) is paid back, and the gardener's skills (bought with codex
 * points, so nothing is owed) are dropped. Returns the honey paid back.
 */
export function toSeedFeeder(state: OldState): number {
  const old = state as OldState & { skills?: unknown }
  delete old.skills
  if (!old.feeder) {
    old.feeder = { seeds: [], wait: 0, points: 0, skills: {} }
    return 0
  }
  const f = old.feeder
  f.points ??= 0
  let refund = 0
  const skills = f.skills
  for (const [id, costs] of Object.entries({ 'far-travellers': [300, 1_500, 7_500] })) {
    refund += costs.slice(0, skills[id] ?? 0).reduce((a, b) => a + b, 0)
    delete skills[id]
  }
  state.honey += refund
  return refund
}


/**
 * Bring a version 25 save to the hive-centred garden (version 26). Every patch is open, so the
 * clearing budget goes; the bird feeder goes too, and a seed left in it goes back to the bag. The
 * hive keeps every rank it had (one skill point each, bought for nothing), gets the feeder's Bigger
 * bag ranks. (It also got a Foraging node for every family found, until version 29 took foraging
 * away.) Its bees are honeybees. Returns the seeds put back in the bag.
 */
export function toHiveTree(old: OldState): number {
  const back = old.feeder?.seeds.length ?? 0
  if (back) old.seeds.push(...old.feeder.seeds)
  const bag = old.feeder?.skills?.['bigger-bag'] ?? 0
  const state = old as unknown as GameState & Partial<Pick<OldState, 'unlocked' | 'clears' | 'feeder'>>
  delete state.unlocked
  delete state.clears
  delete state.feeder
  state.hives = old.hives.map((h) => {
    const skills: HiveSkillRanks = {}
    for (const s of HIVE_SKILLS) {
      const r = Math.min(s.maxRank, h.skills[s.id] ?? 0)
      if (r) skills[s.id] = r
    }
    if (bag) (skills as Record<string, number>)['bigger-bag'] = Math.min(3, bag)
    const hive = newHive(h.at, h.facing)
    hive.skills = skills
    ;(hive as PointedHive).points = honeycombsIn(skills)
    hive.bees = h.bees
    resetBees(hive)
    return hive
  })
  ;(state as { version: number }).version = 26
  return back
}

/**
 * Version 26 kept up to six grown flowers in storage; version 27 has none (with every patch open,
 * the field itself is the place to keep a flower). Each stored flower goes back on the field, grown,
 * on an empty patch no bee flies over (farthest from the hive first), so the bees' work is unchanged.
 * Any that don't fit become seeds in the bag, even past its size, so nothing is lost. Returns what
 * went where.
 */
export function toNoStorage(state: GameState & { storage?: Flower[] }): { planted: number; seeds: number } {
  const stored = state.storage ?? []
  delete state.storage
  ;(state as { version: number }).version = 27
  const onPath = new Set(state.hives.flatMap((h) => oldHivePaths(h).flat()))
  const hive = state.hives[0]?.at ?? CENTRE
  const far = (i: number) => Math.abs((i % FIELD_SIDE) - (hive % FIELD_SIDE)) + Math.abs(Math.floor(i / FIELD_SIDE) - Math.floor(hive / FIELD_SIDE))
  const free = state.plots.map((_, i) => i).filter((i) => !state.plots[i] && !isTaken(state, i) && !onPath.has(i)).sort((a, b) => far(b) - far(a))
  let planted = 0
  let seeds = 0
  for (const f of stored) {
    const at = free.shift()
    if (at !== undefined) {
      state.plots[at] = f
      planted++
    } else {
      state.seeds.push({ id: f.id, species: f.species, label: `${speciesName(f.species)} seed (from storage)` })
      seeds++
    }
  }
  return { planted, seeds }
}

/**
 * Version 27 started every hive with a bee that foraged daisies; version 28 starts with neither
 * (you click drifting pollen until the first skill point buys a Worker bee, and the next Wild
 * sowing). An old hive learns both for free, with a point each, so it works as before and its next
 * point costs what it did. The wind starts blowing pollen.
 */
export function toPollen(state: GameState) {
  for (const hive of state.hives) {
    const skills = hive.skills as Record<string, number>
    for (const id of ['worker-bee', 'wild-sowing']) {
      if (skills[id]) continue
      skills[id] = 1
      ;(hive as PointedHive).points++
    }
  }
  state.puffs ??= []
  state.nextPuff ??= 1
  ;(state as { version: number }).version = 28
}

/** Foraging skills taken out in version 29, when seeds began to drift in by themselves. */
const FORAGING_SKILLS = ['wild-sowing', 'quick-foraging', 'tulip-fields', 'rose-hedges', 'lily-ponds', 'orchid-glades']

/**
 * Version 28 hives foraged wild seeds onto their bees' paths; version 29 has no foraging: seeds
 * drift in from the meadow, and new families come with discoveries. Honeycombs in the foraging
 * skills come back out, to put in again (the hive keeps them, so its next costs the same). Returns
 * how many came back.
 */
export function toDriftingSeeds(state: GameState): number {
  let back = 0
  for (const hive of state.hives) {
    const skills = hive.skills as Record<string, number>
    for (const id of FORAGING_SKILLS) {
      back += skills[id] ?? 0
      delete skills[id]
    }
    delete (hive as Hive & { forage?: unknown }).forage
  }
  state.nextSeed ??= SEED_SECONDS
  ;(state as { version: number }).version = 29
  return back
}

const OLD_STEP: Record<Facing, [number, number]> = { right: [0, 1], down: [1, 0], left: [0, -1], up: [-1, 0] }
const OLD_TURN: Record<Facing, Facing> = { right: 'down', down: 'left', left: 'up', up: 'right' }
const OLD_BACK: Record<Facing, Facing> = { right: 'left', down: 'up', left: 'right', up: 'down' }
/** The skills that gave a version 29 hive more paths: free directions took their place. */
const PATH_SKILLS = ['back-path', 'side-paths', 'bent-paths']

/**
 * The paths a hive had up to version 29, numbered as its bees chose them: straight out its facing,
 * then (with Back path) the back, (with Side paths) the two sides; then (with Bent paths) each of
 * those bending clockwise after one patch, then anticlockwise.
 */
function oldPathSpecs(hive: Hive): { way: Facing; bend: 0 | 1 | -1 }[] {
  const skills = hive.skills as Record<string, number>
  const ways: Facing[] = [hive.facing]
  if (skills['back-path']) ways.push(OLD_BACK[hive.facing])
  if (skills['side-paths']) ways.push(OLD_TURN[hive.facing], OLD_BACK[OLD_TURN[hive.facing]])
  const bends = skills['bent-paths'] ?? 0
  return [
    ...ways.map((way) => ({ way, bend: 0 as const })),
    ...(bends >= 1 ? ways.map((way) => ({ way, bend: 1 as const })) : []),
    ...(bends >= 2 ? ways.map((way) => ({ way, bend: -1 as const })) : []),
  ]
}

/** The patches of every path a hive had up to version 29. */
function oldHivePaths(hive: Hive): number[][] {
  return oldPathSpecs(hive).map((spec) => {
    let [r, c] = [Math.floor(hive.at / FIELD_SIDE), hive.at % FIELD_SIDE]
    const turned = spec.bend === 1 ? OLD_TURN[spec.way] : OLD_BACK[OLD_TURN[spec.way]]
    const n = pathLength(hive)
    const steps: Facing[] = spec.bend === 0 ? Array(n).fill(spec.way) : [spec.way, ...Array(n).fill(turned)]
    const path: number[] = []
    for (const step of steps) {
      const [dr, dc] = OLD_STEP[step]
      ;[r, c] = [r + dr, c + dc]
      if (r < 0 || c < 0 || r >= FIELD_SIDE || c >= FIELD_SIDE) break
      path.push(r * FIELD_SIDE + c)
    }
    return path
  })
}

/**
 * Version 29 hives had paths out of their facing, and skills for more ways (Back path, Side paths,
 * Bent paths). Now every bee picks its own way: each keeps flying straight the way it flew (a bent
 * path becomes the straight line it started along), and the honeycombs in those skills come back
 * to use again. Returns how many came back.
 */
export function toBeePaths(state: GameState): number {
  let back = 0
  for (const hive of state.hives) {
    const specs = oldPathSpecs(hive)
    for (const bee of hive.bees) {
      const n = bee.path as unknown
      if (typeof n === 'number') (bee as { path: unknown }).path = { shape: 'line', way: specs[n % specs.length].way } satisfies ShapedPath
    }
    const skills = hive.skills as Record<string, number>
    for (const id of PATH_SKILLS) {
      back += skills[id] ?? 0
      delete skills[id]
    }
  }
  ;(state as { version: number }).version = 30
  return back
}

/**
 * Version 30 had a tree of rows and branches, and a gentler ladder (3 times per flower level, 20
 * seconds for a daisy). Now the tree is a comb of six spokes, and the ladder 10 times per level: every
 * hive keeps its Worker bee and gets every other honeycomb back to place again, and each flower keeps
 * how far along it was (a grown flower stays grown). Returns the honeycombs that came back.
 */
export function toSpokedTree(state: GameState): number {
  let back = 0
  for (const hive of state.hives) {
    const ranks = hive.skills as Record<string, number>
    const kept = ranks['worker-bee'] ? 1 : 0
    back += Object.values(ranks).reduce((n, r) => n + (r ?? 0), 0) - kept
    hive.skills = kept ? { 'worker-bee': 1 } : {}
    resetBees(hive)
  }
  for (const f of state.plots) {
    if (!f) continue
    const was = 20 * 3 ** (Math.floor(oldLevel(f.species)) - 1)
    f.growth = Math.min(1, f.growth / was) * growthNeeded(f.species)
  }
  ;(state as { version: number }).version = 31
  return back
}

/**
 * Version 31 bought its bees' species with pollen; now each species is a cell of the tree, out on
 * the Wings spoke past More bees and Quick wings. A hive that had evolved gets those cells for free
 * (with the honeycombs they take), so its bees stay what they were. Returns the hives changed.
 */
export function toSpeciesCells(state: GameState): number {
  const ORDER = ['bumblebee', 'mason-bee', 'carpenter-bee', 'orchid-bee'] as const
  let changed = 0
  for (const hive of state.hives) {
    const old = hive as Hive & { species?: string }
    const k = ORDER.indexOf(old.species as (typeof ORDER)[number])
    delete old.species
    if (k < 0) continue
    const before = honeycombsIn(hive.skills)
    const skills = hive.skills
    skills['worker-bee'] ||= 1
    skills['more-bees'] ||= 1
    skills['quick-wings'] ||= 1
    for (const id of ORDER.slice(0, k + 1)) skills[id] = 1
    ;(hive as PointedHive).points += honeycombsIn(skills) - before
    resetBees(hive)
    changed++
  }
  ;(state as { version: number }).version = 32
  return changed
}

/**
 * Version 32 made pollen into honeycombs and put those into the tree. Now each skill is bought with
 * pollen straight away: hives keep every skill they learned, and honeycombs made but not yet put in
 * turn back into the pollen they cost. Returns the pollen given back.
 */
export function toPollenPrices(state: GameState): number {
  let back = 0
  for (const hive of state.hives) {
    const old = hive as Partial<PointedHive>
    const made = old.points ?? 0
    for (let k = Math.min(made, honeycombsIn(hive.skills)); k < made; k++) back += honeycombPrice(k)
    delete old.points
  }
  state.honey += back
  ;(state as { version: number }).version = 33
  return back
}

/**
 * Version 33 had Baskets of 4 ranks and Tending bees of 8. Now every cell has 1, 2, 3 or 6 ranks,
 * so its hexagon's sides split evenly: Baskets has 3 (1, 2, 4, then 8 flowers) and Tending bees 6,
 * with Master tending (2 ranks) after it on the Blooms spoke. Ranks past the new tops come back as
 * the pollen they cost. Returns the pollen given back.
 */
export function toEvenRanks(state: GameState): number {
  let back = 0
  for (const hive of state.hives) {
    const skills = hive.skills
    for (const id of ['baskets', 'tending'] as const) {
      const top = id === 'baskets' ? 3 : 8
      const had = skills[id] ?? 0
      for (let k = top; k < had; k++) back += skillPrice(hiveSkill(id), k)
      if (had > top) skills[id] = top
    }
  }
  state.honey += back
  ;(state as { version: number }).version = 34
  return back
}

/**
 * Before version 35 a pollinated flower went to seed: out of bloom until its seed head ripened and
 * was harvested, then it grew back. Now a pollinated flower stays in bloom and lets its seed drift
 * off. Each seed head becomes its seed, in the bag if there is room (else drifting off its flower),
 * and its flower is in bloom again; a flower growing back after its seed is grown. Returns how many
 * seed heads went into the bag.
 */
export function toSeedPuffs(state: GameState): number {
  let bagged = 0
  state.plots.forEach((plot, at) => {
    const f = plot as OldFlower | null
    if (!f) return
    if (f.pod) {
      const pod = f.pod
      const seed = { species: pod.species, label: pod.label, ...(pod.parents ? { parents: pod.parents } : {}) }
      if (state.seeds.length < SEED_BAG_SIZE) {
        state.seeds.push({ id: state.nextId++, ...seed })
        state.totalBred++
        bagged++
      } else {
        const [c, r] = [at % FIELD_SIDE, Math.floor(at / FIELD_SIDE)]
        state.puffs.push({ id: state.nextId++, at, age: 0, from: [c, r], to: [c + 1.5, r - 1], honey: 0, seed: seed.species, label: seed.label, ...(seed.parents ? { parents: seed.parents } : {}) })
      }
      delete f.pod
    }
    if (f.regrowing) {
      f.growth = growthNeeded(f.species)
      delete f.regrowing
    }
  })
  ;(state as { version: number }).version = 35
  return bagged
}

/** Skills on the Blooms spoke past Seeding. */
const PAST_SEEDING = ['tending', 'quick-fill', 'quick-ripening', 'master-tending'] as const

/**
 * Before version 36 every bee pollinated: now that takes Seeding, first on the Blooms spoke. A hive
 * that has learned anything on that spoke gets it free (its other cells need it). Returns how many
 * hives did.
 */
export function toSeedingCell(state: GameState): number {
  let given = 0
  for (const h of state.hives) {
    if (PAST_SEEDING.some((id) => (h.skills as Record<string, number>)[id]) && !h.skills.seeding) {
      h.skills.seeding = 1
      given++
    }
  }
  ;(state as { version: number }).version = 36
  return given
}

/** Version 37 beds are tetris shapes: nothing in a save changes, only which flowers count as a bed. */
export function toTetrisBeds(state: GameState) {
  ;(state as { version: number }).version = 37
}

/** Version 38 tulips break by spreading: nothing in a save changes, only the rules. */
export function toSpreadingBreaks(state: GameState) {
  ;(state as { version: number }).version = 38
}

/**
 * Meadow seeds became a cell of the comb: a save that already had seeds drifting in (it has found a
 * flower, or holds seeds or flowers) gets it free, so its seeds keep coming.
 */
export function withMeadowSeeds(state: GameState): GameState {
  const hive = state.hives[0]
  const played = state.codex.length > 0 || state.seeds.length > 0 || state.plots.some((f) => f)
  if (hive && played && !hive.skills['wild-seeds']) {
    hive.skills['wild-seeds'] = 1
    if (hive.cells && !hive.cells.includes('wild-seeds-1')) hive.cells = [...hive.cells, 'wild-seeds-1']
  }
  return state
}

/**
 * Version 38 had Yellow and Parrot Tulips. Now the Red Tulip is the only wild one and every other
 * tulip comes from the break, so they all became Red Tulips: on the field, in the bag, on the bees
 * and in the codex. Says whether the save had any.
 */
export function toBreakChapter(state: GameState): { state: GameState; had: boolean } {
  const old = JSON.stringify(state)
  const gone = /"(yellow|parrot)-tulip"/g
  const had = gone.test(old)
  const next = JSON.parse(old.replace(gone, '"red-tulip"').replace(/(Yellow|Parrot) Tulip/g, 'Red Tulip')) as GameState
  next.codex = [...new Set(next.codex)]
  ;(next as { version: number }).version = 39
  return { state: next, had }
}

/** Pollen paid for each cell of the skills taken out in version 40 (wasps and guards, Bitter scent, Quick seeding). */
const QUIET_REFUNDS: Record<string, number[]> = {
  'bitter-scent': [10_800, 64_800], 'thick-coat': [4_500, 27_000, 162_000],
  guards: [9_000, 54_000, 324_000, 1_944_000, 11_664_000], 'guard-sting': [27_000, 162_000, 972_000],
  'guard-armour': [27_000, 162_000, 972_000], 'guard-rest': [162_000, 972_000], 'quick-ripening': [900, 5_400],
}
/** A version 39 Baskets rank (holding 2, 4, 8) as the version 40 rank that holds as much (2, 4, 8). */
const BASKET_RANKS = [0, 1, 3, 6]

/**
 * Version 40 is a quieter garden. Wasps and guard bees are gone, with Bitter scent and Quick seeding:
 * their cells are paid back. You hold one seed at a time: others in the bag are planted on free
 * patches, or lost if there is no room. Baskets come in smaller steps, so a hive keeps what its
 * bees could carry. Beds take the Flower beds cell now: a hive that had found a bed gets it free.
 * Returns the pollen paid back and the seeds planted and lost.
 */
export function toQuietGarden(state: GameState): { refund: number; planted: number; lost: number } {
  let refund = 0
  const old = state as GameState & { wasps?: unknown; nextWasp?: unknown; bitterWasps?: unknown; waspsComing?: unknown }
  delete old.wasps
  delete old.nextWasp
  delete old.bitterWasps
  delete old.waspsComing
  for (const h of state.hives) {
    const skills = h.skills as Record<string, number>
    for (const [id, prices] of Object.entries(QUIET_REFUNDS)) {
      refund += prices.slice(0, skills[id] ?? 0).reduce((a, b) => a + b, 0)
      delete skills[id]
    }
    const gone = Object.keys(QUIET_REFUNDS)
    const basketsWas = skills.baskets ?? 0
    let cells = (h.cells ?? []).filter((id) => !gone.some((g) => id.startsWith(`${g}-`)))
    if (basketsWas) {
      skills.baskets = BASKET_RANKS[basketsWas] ?? basketsWas
      cells = [...cells.filter((id) => !id.startsWith('baskets-')), ...Array.from({ length: skills.baskets }, (_, k) => `baskets-${k + 1}`)]
    }
    if (h.cells) h.cells = cells
    delete (h as Hive & { guards?: unknown }).guards
    for (const b of h.bees) {
      delete (b as Bee & { wounds?: unknown }).wounds
      delete (b as Bee & { hiding?: unknown }).hiding
    }
    for (const g of h.gatherers ?? []) delete (g as { wounds?: unknown }).wounds
  }
  state.honey += refund
  let planted = 0
  let lost = 0
  for (const seed of state.seeds.slice(SEED_BAG_SIZE)) {
    const at = state.plots.findIndex((f, i) => f === null && !isTaken(state, i))
    if (at < 0) lost++
    else {
      state.plots[at] = { id: seed.id, species: seed.species, growth: 0, ...(seed.parents ? { parents: seed.parents } : {}) }
      planted++
    }
  }
  state.seeds = state.seeds.slice(0, SEED_BAG_SIZE)
  ;(state as { version: number }).version = 40
  return { refund, planted, lost }
}

/**
 * Version 40 to 41: bees fly paths the player draws patch by patch. Loops folds into Longer paths
 * (its cells sat right after Longer paths' second, and become its next ranks), and each bee's line
 * or loop becomes the same patches drawn, cut to as many as its path now takes.
 */
export function toDrawnPaths(state: GameState) {
  for (const h of state.hives) {
    const skills = h.skills as Record<string, number>
    const loops = skills.loops ?? 0
    const lines = pathLength(h) // before the merge: how far a line flew
    if (loops) {
      skills['longer-paths'] = (skills['longer-paths'] ?? 0) + loops
      if (h.cells) h.cells = h.cells.map((id) => (id.startsWith('loops-') ? `longer-paths-${2 + Number(id.slice(6))}` : id))
    }
    delete skills.loops
    const most = pathLength(h)
    for (const bee of h.bees) {
      const was = bee.path as unknown
      if (Array.isArray(was)) continue
      const p = was as ShapedPath
      const size = p.shape === 'line' ? Math.min(p.size ?? lines, lines) : Math.max(1, Math.min(p.size ?? loops, loops))
      bee.path = shapedPath(h.at, p.shape === 'loop' && !loops ? { shape: 'line', way: p.way } : p, size).slice(0, most)
      bee.stop = 0
    }
  }
  ;(state as { version: number }).version = 41
}

/**
 * Version 41 to 42: flowers sharing a rarity no longer share their stats, so the later ones (the
 * Painted Daisy after the Gerbera) need more growth. A flower that had all it needed before stays
 * grown.
 */
export function toSteppedFlowers(state: GameState) {
  for (const f of state.plots) {
    if (!f) continue
    const was = GROWTH_BASE * LEVEL_STEP ** (Math.floor(oldLevel(f.species)) - 1)
    if (f.growth >= was) f.growth = Math.max(f.growth, growthNeeded(f.species))
  }
  ;(state as { version: number }).version = 42
}

/** Growth spurts of versions 33 to 42, by rank: 8 of Tending bees, then 3 of Master tending. */
const OLD_SPURTS = [2, 12, 60, 360, 1800, 10_800, ...Array.from({ length: 5 }, (_, r) => 10_800 * LEVEL_STEP ** (r + 1))]

/**
 * Version 42 to 43: tending has a cell for every step up the flowers, in four clusters. A hive gets the
 * first cells of the new ones, up to the first at least as strong as what it had.
 */
export function toTendingClusters(state: GameState) {
  for (const h of state.hives) {
    const had = hiveRank(h.skills, 'tending') + hiveRank(h.skills, 'master-tending')
    let left = had ? SPURTS.findIndex((x) => x >= OLD_SPURTS[Math.min(had, OLD_SPURTS.length) - 1]) + 1 : 0
    for (const { id, steps } of TENDING_CLUSTERS) {
      delete h.skills[id]
      if (left > 0) h.skills[id] = Math.min(left, steps.length)
      left -= steps.length
      if (h.cells) h.cells = h.cells.filter((c) => c.replace(/-\d+$/, '') !== id)
    }
    // The comb lists every cell learned, the new ones too.
    if (h.cells) h.cells = [...h.cells, ...TENDING_CLUSTERS.flatMap(({ id }) => Array.from({ length: hiveRank(h.skills, id) }, (_, n) => `${id}-${n + 1}`))]
  }
  ;(state as { version: number }).version = 43
}

/**
 * Version 43 to 44: each chapter carries on where the last one ended, so flowers past the daisies make
 * far more pollen and need more growth. One that had all it needed before stays grown.
 */
export function toChapterLadder(state: GameState) {
  for (const f of state.plots) {
    if (f && f.growth >= GROWTH_BASE * LEVEL_STEP ** (oldLevel(f.species) - 1) * (1 - 1e-9)) f.growth = Math.max(f.growth, growthNeeded(f.species))
  }
  ;(state as { version: number }).version = 44
}

/** Roses no longer bite each other: what their battles left on flowers and on the ground goes. Safe on any save. */
export function withoutRoseBattles(state: GameState) {
  delete (state as { ground?: unknown }).ground
  for (const f of state.plots as unknown as (Record<string, unknown> | null)[])
    for (const k of ['petals', 'bite', 'opened', 'low', 'duel', 'siege', 'crown']) if (f && k in f) delete f[k]
}

/** Pollen paid for each cell of skills since taken out, at the prices they had last. */
const GONE_REFUNDS: Record<string, number[]> = {
  'far-scent': [32_400, 194_400],
  'strong-legs': [64_800, 388_800, 2_332_800],
  'flower-beds': [1e7],
  'rich-nectar': [2e9, 5e11],
  'shake-beds': [1e7, 1e7, 2e9],
}

/**
 * Far scent, Strong legs and the skills about beds (Flower beds, Rich pollen, Shaking beds: beds come
 * with a chapter now) are gone: a hive that had them gets its pollen back. Safe to run on any
 * save, as often as it is loaded. Returns the pollen paid back.
 */
export function withoutGoneSkills(state: GameState): number {
  let refund = 0
  for (const h of state.hives) {
    const skills = h.skills as Record<string, number>
    for (const [id, prices] of Object.entries(GONE_REFUNDS)) {
      refund += prices.slice(0, skills[id] ?? 0).reduce((a, b) => a + b, 0)
      delete skills[id]
      if (h.cells) h.cells = h.cells.filter((c) => !c.startsWith(`${id}-`))
    }
  }
  state.honey += refund
  return refund
}
