// The rules of the garden, with no drawing in them: flowers throw pollen into the air, gatherer bees and
// the player catch it, and seeds drift up for the player to plant. Plain data and plain functions; chance
// is passed in as `rng`. Places are in patches: the garden is SIDE wide, (0, 0) its top left corner.
import { FAMILIES, SPECIES, familyOf, species, speciesIn, type FamilyId, type SpeciesId } from './species'
import {
  BEES, BURST, BURST_BITS, CELLS, DOUBLES, GOLD_TIMES, GUSTS, HAND, LANDS, LAST_BLOOM, LINGER, PULL, PULL_REACH, REST, RUMBLE, RUMBLE_WORTH, SEED_BURST,
  SHIMMER, SHIMMER_SECONDS, SOILS, SOIL_TIMES, SPREE, SWIFT, TWINS, WARMTH, WIDE_SWEEP, basketOf, cell, goldChance, growTimes, isLearned, keenWind,
  likeTimes, netReach, seedEvery, starTimes, waitsFor, wildEvery, wildTimes, wingSpeed, type Cell, type Ranks, type SkillId,
} from './skills'

export type Rng = () => number

/** The garden at its largest. */
export const SIDE = 9
/** The hive's patch, in the middle; no flower grows on it. */
export const HIVE = 40
export const MOST_STARS = 5
/** How far past the garden's edge things may drift before they are gone. */
export const MARGIN = 0.9
/** Seconds between two puffs of a flower. */
export const PUFF_EVERY = 2.6
/** Most puffs in the air at once, so it stays smooth. */
export const MOST_PUFFS = 320
/** Catches this many seconds apart or closer are one spree. */
export const SPREE_GAP = 1.6
/** Longest time away that still counts. */
export const MOST_AWAY = 8 * 3600
const MOST_SEEDS = 6
const SEED_LIFE = 26
/** Pollen a second from the plainest flower. */
const BASE = 0.35

export interface Plant {
  species: SpeciesId
  /** 0 a fresh seed, 1 in bloom. */
  grown: number
  stars: number
  /** Seeds given towards the next star. */
  fed: number
  /** Seconds since its last puff. */
  since: number
}

export interface Puff {
  id: number
  kind: 'flower' | 'wild' | 'golden' | 'swift' | 'burst' | 'shimmer' | 'bit'
  x: number
  y: number
  vx: number
  vy: number
  age: number
  sway: number
  worth: number
  /** The family of the flower it came from; none when it blew in from the meadow. */
  from?: FamilyId
}

export interface Seed {
  id: number
  species: SpeciesId
  /** A flower not in the codex yet: it glows, and waits until it is caught. */
  fresh: boolean
  x: number
  y: number
  age: number
  sway: number
}

export interface Bee {
  x: number
  y: number
  /** Puffs in its basket, and what they are worth. */
  full: number
  load: number
  /** The puff it is after, or 0. */
  to: number
  /** Seconds left in the hive. */
  rest: number
  left: boolean
}

export interface Garden {
  version: 2
  pollen: number
  /** All the pollen ever made. */
  made: number
  plots: (Plant | null)[]
  codex: SpeciesId[]
  /** Found, but its pop-up not shown yet. */
  unseen: SpeciesId[]
  ranks: Ranks
  puffs: Puff[]
  seeds: Seed[]
  bees: Bee[]
  /** The seed in the player's hand. */
  hand: SpeciesId | null
  /** How far the wind has got with the next new flower, up to `luckNeeded`. */
  luck: number
  nextSeed: number
  nextWild: number
  nextGust: number
  nextRumble: number
  /** Seconds of shimmer left: everything puffs twice as fast. */
  shimmer: number
  /** Catches by hand in quick succession, and when the last was. */
  spree: number
  lastCatch: number
  /** What the bees bring home a second, over the last minute or so. */
  income: number
  /** Seconds played, the last id given, and when it was saved (ms). */
  time: number
  lastId: number
  savedAt: number
}

/** What happened in a step or a click, for the field to show. */
export type News =
  | { kind: 'home'; pollen: number }
  | { kind: 'pop'; x: number; y: number }
  | { kind: 'star'; at: number }
  | { kind: 'fed'; at: number }
  | { kind: 'found'; species: SpeciesId }
  | { kind: 'gust' }
  | { kind: 'rumble'; reach: number }
  | { kind: 'shimmer' }

export const sprout = (id: SpeciesId, grown = 0): Plant => ({ species: id, grown, stars: 0, fed: 0, since: 0 })

export function newGarden(): Garden {
  const plots: (Plant | null)[] = Array(SIDE * SIDE).fill(null)
  plots[HIVE - 1] = sprout('common-daisy', 1)
  return {
    version: 2, pollen: 0, made: 0, plots, codex: ['common-daisy'], unseen: [], ranks: {}, puffs: [], seeds: [], bees: [], hand: null,
    luck: 0, nextSeed: 6, nextWild: 1, nextGust: 40, nextRumble: 30, shimmer: 0, spree: 0, lastCatch: -9, income: 0, time: 0, lastId: 0, savedAt: 0,
  }
}

// --- Places ---

export const rowCol = (at: number): [number, number] => [Math.floor(at / SIDE), at % SIDE]
const inside = (r: number, c: number) => r >= 0 && c >= 0 && r < SIDE && c < SIDE
const look = (at: number, steps: number[][]) => {
  const [r, c] = rowCol(at)
  return steps.filter(([dr, dc]) => inside(r + dr, c + dc)).map(([dr, dc]) => (r + dr) * SIDE + c + dc)
}
/** The patches right beside one, and all those around it with the corners. */
export const beside = (at: number) => look(at, [[-1, 0], [0, 1], [1, 0], [0, -1]])
export const around = (at: number) => look(at, [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]])
/** The same patch across the garden, left for right. */
export const mirrorOf = (at: number) => {
  const [r, c] = rowCol(at)
  return r * SIDE + SIDE - 1 - c
}

/** Patches out from the hive, corners counting as one. */
export const ringOf = (at: number) => {
  const [r, c] = rowCol(at)
  return Math.max(Math.abs(r - (SIDE - 1) / 2), Math.abs(c - (SIDE - 1) / 2))
}

export const rank = (s: Garden, id: SkillId) => s.ranks[id] ?? 0
export const widthOf = (s: Garden) => LANDS[rank(s, 'land')]
/** How many patches wide the air over the garden is: what the field shows. Its edges are `airEdges`. */
export const airWidth = (s: Garden) => Math.max(7, widthOf(s))
export const airEdges = (s: Garden): [number, number] => [(SIDE - airWidth(s)) / 2, (SIDE + airWidth(s)) / 2]

/** Whether a patch is part of the garden yet. */
export const isOpen = (s: Garden, at: number): boolean => at >= 0 && at !== HIVE && ringOf(at) <= (widthOf(s) - 1) / 2

/** How much more a flower gives for the hive's warmth: full right round the hive, half further out. */
export function warmthAt(s: Garden, at: number): number {
  const ring = ringOf(at)
  if (!rank(s, 'warm-hive') || ring > 1 + rank(s, 'warm-reach')) return 0
  return WARMTH[rank(s, 'warmer')] * (ring > 1 ? 0.5 : 1)
}

// --- What flowers give ---

export const valueOf = (id: SpeciesId) => 1.25 ** species(id).index
/** Seconds from seed to bloom. */
export const growSeconds = (id: SpeciesId) => 5 * 1.04 ** species(id).index

export interface Bonus {
  why: string
  times: number
}

/** The species in bloom on a patch, if any: sprouts don't count for anyone's bonus. */
const bloom = (s: Garden, at: number): SpeciesId | undefined => {
  const p = s.plots[at]
  return p && p.grown >= 1 ? p.species : undefined
}
export const kindsIn = (s: Garden) => new Set(s.plots.flatMap((_, i) => bloom(s, i) ?? [])).size

/** What a flower gets for where it stands. */
export function bonuses(s: Garden, at: number): Bonus[] {
  const me = s.plots[at]
  if (!me) return []
  const fam = familyOf(me.species)
  const [r, c] = rowCol(at)
  const famAt = (i: number) => {
    const id = bloom(s, i)
    return id && familyOf(id)
  }
  const out: Bonus[] = []
  const add = (why: string, extra: number, id: SkillId) => out.push({ why, times: 1 + extra * likeTimes(rank(s, id)) })

  const kinds = new Set(beside(at).map((i) => bloom(s, i)).filter((id) => id && id !== me.species)).size
  if (kinds) add(kinds === 1 ? 'Another kind beside it' : `${kinds} other kinds beside it`, 0.25 * kinds, 'mix')
  const bells = fam === 'bell' ? 0 : beside(at).filter((i) => famAt(i) === 'bell').length
  if (bells) add(bells === 1 ? 'A bell beside it' : `${bells} bells beside it`, 0.5 * bells, 'like-bell')

  if (fam === 'daisy') {
    const n = around(at).filter((i) => famAt(i) === 'daisy').length
    if (n) add(`${n} ${n === 1 ? 'daisy' : 'daisies'} around it`, 0.25 * n, 'like-daisy')
  } else if (fam === 'tulip') {
    let n = 0
    for (const d of [-1, 1]) for (let x = c + d; inside(r, x) && famAt(r * SIDE + x) === 'tulip'; x += d) n++
    if (n) add(`A row of ${n + 1} tulips`, 0.45 * n, 'like-tulip')
  } else if (fam === 'rose') {
    if (!around(at).some((i) => famAt(i) === 'rose')) add('A rose on its own', 2, 'like-rose')
  } else if (fam === 'lily') {
    if (mirrorOf(at) !== at && famAt(mirrorOf(at)) === 'lily') add('Its mirror lily', 2, 'like-lily')
  } else if (fam === 'iris') {
    const seen = new Set<FamilyId>()
    for (let x = 0; x < SIDE; x++) {
      for (const i of [r * SIDE + x, x * SIDE + c]) {
        const f = famAt(i)
        if (f && f !== 'iris') seen.add(f)
      }
    }
    if (seen.size) add(seen.size === 1 ? 'Another family in its lines' : `${seen.size} families in its lines`, 0.4 * seen.size, 'like-iris')
  } else if (fam === 'orchid') {
    const n = kindsIn(s)
    if (n > 1) add(`${n} kinds in the garden`, 0.12 * n, 'like-orchid')
  }
  const warm = warmthAt(s, at)
  if (warm) out.push({ why: 'Warm ground', times: 1 + warm })
  return out
}

/** All the soils together. */
export const soilTimes = (s: Garden) => SOIL_TIMES ** SOILS.reduce((n, id) => n + rank(s, id), 0)
/** Pollen a second from a plain flower of a kind, without stars or a place it likes. */
const plainRate = (s: Garden, id: SpeciesId) => BASE * valueOf(id) * soilTimes(s) * (1 + DOUBLES[rank(s, 'full-bloom')])

/** Pollen a second from one flower: what it is, its stars, the soil, and where it stands. */
export function rateOf(s: Garden, at: number): number {
  const p = s.plots[at]
  if (!p || p.grown < 1) return 0
  return bonuses(s, at).reduce((n, b) => n * b.times, plainRate(s, p.species) * starTimes(rank(s, 'star-shine')) ** p.stars)
}
export const gardenRate = (s: Garden) => s.plots.reduce((n, _, i) => n + rateOf(s, i), 0)

/** What the garden would give with two patches' flowers swapped, against now. */
export function swapTimes(s: Garden, a: number, b: number): number {
  const now = gardenRate(s)
  const plots = [...s.plots]
  ;[plots[a], plots[b]] = [plots[b], plots[a]]
  return now ? gardenRate({ ...s, plots }) / now : 1
}

// --- Buying ---

const familiesMet = (s: Garden) => new Set(s.codex.map(familyOf))
/** What a cell still waits for besides pollen. */
export const missingFor = (s: Garden, c: Cell) => waitsFor(s.ranks, familiesMet(s), c)
/** The cells within reach: not learned yet, and waiting for nothing but pollen. */
export function openCells(s: Garden): Cell[] {
  const met = familiesMet(s)
  return CELLS.filter((c) => !isLearned(s.ranks, c) && !waitsFor(s.ranks, met, c))
}
export const canLearn = (s: Garden, c: Cell) => !isLearned(s.ranks, c) && s.pollen >= c.price && !missingFor(s, c)

export function learn(s: Garden, id: string): boolean {
  const c = cell(id)
  if (!c || !canLearn(s, c)) return false
  s.pollen -= c.price
  s.ranks[c.skill] = c.n
  return true
}

function earn(s: Garden, n: number) {
  s.pollen += n
  s.made += n
}

// --- New flowers ---

export const allFound = (s: Garden) => s.codex.length >= SPECIES.length
/** How much luck the next new flower takes: the first few come quickly, the last take some waiting. */
export const luckNeeded = (s: Garden) => {
  const n = s.codex.length - 1
  return 1.5 + 0.9 * n + 0.07 * n ** 2 + 0.003 * n ** 3
}

const nextIn = (s: Garden, f: FamilyId): SpeciesId | undefined => speciesIn(f).find((x) => !s.codex.includes(x.id))?.id
const started = (s: Garden, f: FamilyId) => s.codex.some((id) => familyOf(id) === f)

/** The families a new flower can come from: those begun, and the next one once half of the last is found. */
export function openFamilies(s: Garden): FamilyId[] {
  const begun = FAMILIES.filter((f) => started(s, f.id)).map((f) => f.id)
  const last = begun[begun.length - 1]
  const next = FAMILIES[begun.length]
  const have = speciesIn(last).filter((x) => s.codex.includes(x.id)).length
  if (next && have >= speciesIn(last).length / 2) begun.push(next.id)
  return begun.filter((f) => nextIn(s, f))
}

/** The new flower the wind brings: the next of a parent's family, or now and then of a family not met yet. */
function freshSpecies(s: Garden, parents: SpeciesId[], rng: Rng): SpeciesId | undefined {
  const open = openFamilies(s)
  const unmet = open.find((f) => !started(s, f))
  if (unmet && rng() < 0.4) return nextIn(s, unmet)
  const own = parents.map(familyOf).filter((f) => open.includes(f))
  const f = own.length ? own[Math.floor(rng() * own.length)] : open[0]
  return f && nextIn(s, f)
}

/** Put a puff in the air. When the air is full, its pollen joins one already there, so none is lost. */
function release(s: Garden, p: Omit<Puff, 'id' | 'age' | 'sway'>, rng: Rng) {
  if (s.puffs.length < MOST_PUFFS) s.puffs.push({ ...p, id: ++s.lastId, age: 0, sway: rng() * 6 })
  else s.puffs[Math.floor(rng() * s.puffs.length)].worth += p.worth
}
/** Pollen flying apart from a point, shared between bits. */
function scatterBits(s: Garden, x: number, y: number, pollen: number, many: number, rng: Rng, from?: FamilyId) {
  for (let k = 0; k < many; k++) {
    const a = ((k + rng() * 0.6) / many) * Math.PI * 2
    release(s, { kind: 'bit', x, y, vx: Math.cos(a) * 1.9, vy: Math.sin(a) * 1.9, worth: pollen / many, from }, rng)
  }
}

/** A seed drifts up from a flower in bloom and one beside it: two different kinds bring new flowers twice as fast. */
function letSeedGo(s: Garden, rng: Rng) {
  const blooms = s.plots.flatMap((_, i) => (bloom(s, i) ? [i] : []))
  if (!blooms.length) return
  const at = blooms[Math.floor(rng() * blooms.length)]
  const mates = beside(at).filter((i) => bloom(s, i))
  const a = bloom(s, at)!
  const b = mates.length ? bloom(s, mates[Math.floor(rng() * mates.length)])! : a
  const [r, c] = rowCol(at)
  const sway = rng() * 6
  if (!allFound(s)) {
    s.luck = Math.min(luckNeeded(s), s.luck + (a === b ? 1 : 2) * keenWind(rank(s, 'keen-wind')))
    const waiting = s.seeds.some((x) => x.fresh) || (s.hand && !s.codex.includes(s.hand))
    const id = s.luck >= luckNeeded(s) && !waiting ? freshSpecies(s, [a, b], rng) : undefined
    if (id) {
      s.luck = 0
      s.seeds.push({ id: ++s.lastId, species: id, fresh: true, x: airEdges(s)[0] - 0.6, y: airEdges(s)[0] + 1 + rng() * (airWidth(s) - 2), age: 0, sway })
      return
    }
  }
  const many = rng() < TWINS[rank(s, 'twin-seeds')] ? 2 : 1
  for (let k = 0; k < many && s.seeds.length < MOST_SEEDS; k++) {
    s.seeds.push({ id: ++s.lastId, species: rng() < 0.5 ? a : b, fresh: false, x: c + 0.5 + k * 0.4, y: r + 0.4 - k * 0.25, age: 0, sway: sway + k })
  }
}

// --- The player's hand ---

/** Take a drifting seed in hand. One at a time. */
export function catchSeed(s: Garden, id: number): boolean {
  const i = s.seeds.findIndex((x) => x.id === id)
  if (s.hand || i < 0) return false
  s.hand = s.seeds.splice(i, 1)[0].species
  return true
}

/** Let go of the seed in hand. A new flower's seed is never lost: it drifts on. */
export function dropSeed(s: Garden) {
  if (s.hand && !s.codex.includes(s.hand)) s.seeds.push({ id: ++s.lastId, species: s.hand, fresh: true, x: airEdges(s)[0] + 0.5, y: airEdges(s)[0] + 1, age: 0, sway: 0 })
  s.hand = null
}

/** What the seed in hand would do on a patch. */
export function sowing(s: Garden, at: number): 'plant' | 'star' | 'replace' | null {
  if (!s.hand || !isOpen(s, at)) return null
  const p = s.plots[at]
  if (!p) return 'plant'
  if (p.species !== s.hand) return 'replace'
  return p.grown >= 1 && p.stars < MOST_STARS ? 'star' : null
}

/** Seeds of its own kind a flower takes for its next star. */
export const seedsForStar = (s: Garden, p: Plant) => Math.max(1, p.stars + 1 - rank(s, 'star-care'))

/** A grown flower that goes gives back some of its pollen, with Last bloom. */
function lastBloom(s: Garden, at: number, rng: Rng, news: News[]) {
  const seconds = LAST_BLOOM[rank(s, 'last-bloom')]
  const pollen = rateOf(s, at) * seconds
  if (!pollen) return
  const [r, c] = rowCol(at)
  scatterBits(s, c + 0.5, r + 0.5, pollen, 10, rng, familyOf(s.plots[at]!.species))
  news.push({ kind: 'pop', x: c + 0.5, y: r + 0.5 })
}

export function sow(s: Garden, at: number, news: News[] = [], rng: Rng = Math.random): boolean {
  const what = sowing(s, at)
  if (!what) return false
  const id = s.hand!
  s.hand = null
  const p = s.plots[at]
  if (what === 'star' && p) {
    if (++p.fed >= seedsForStar(s, p)) {
      p.stars++
      p.fed = 0
      news.push({ kind: 'star', at })
    } else news.push({ kind: 'fed', at })
    return true
  }
  lastBloom(s, at, rng, news)
  s.plots[at] = sprout(id)
  if (!s.codex.includes(id)) {
    s.codex.push(id)
    s.unseen.push(id)
    news.push({ kind: 'found', species: id })
  }
  return true
}

/** Swap what stands on two patches; the second may be empty. */
export function move(s: Garden, a: number, b: number): boolean {
  if (a === b || !isOpen(s, a) || !isOpen(s, b) || !s.plots[a]) return false
  ;[s.plots[a], s.plots[b]] = [s.plots[b], s.plots[a]]
  return true
}

/** Dig a flower up for good. The last one stays, so a garden never runs out of seeds. */
export function digUp(s: Garden, at: number, news: News[] = [], rng: Rng = Math.random): boolean {
  if (!s.plots[at] || s.plots.filter(Boolean).length < 2) return false
  lastBloom(s, at, rng, news)
  s.plots[at] = null
  return true
}

/** Catch every puff near a point by hand. */
export function sweep(s: Garden, x: number, y: number, rng: Rng = Math.random, news: News[] = []): { pollen: number; caught: Puff[] } {
  const reach = netReach(rank(s, 'net'))
  const caught = s.puffs.filter((p) => Math.hypot(p.x - x, p.y - y) < reach)
  if (!caught.length) return { pollen: 0, caught }
  const ids = new Set(caught.map((p) => p.id))
  s.puffs = s.puffs.filter((p) => !ids.has(p.id))
  s.spree = s.time - s.lastCatch < SPREE_GAP ? s.spree + 1 : 0
  s.lastCatch = s.time
  const pollen = caught.reduce((n, p) => n + p.worth, 0) * HAND[rank(s, 'strong-hands')] * spreeTimes(s) * hiveTimes(s)
  earn(s, pollen)
  for (const p of caught) taken(s, p, rng, news)
  return { pollen, caught }
}
/** What a catch is worth in the spree it is part of. */
export const spreeTimes = (s: Garden) => 1 + Math.min(0.1 * s.spree, SPREE[rank(s, 'spree')])

// --- Time ---

/** What else happens when a puff is caught, whoever caught it. */
function taken(s: Garden, p: Puff, rng: Rng, news: News[]) {
  if (p.kind === 'burst') {
    // It pops into bits, each worth as much as the puff was.
    const many = BURST_BITS[rank(s, 'big-bursts')]
    news.push({ kind: 'pop', x: p.x, y: p.y })
    scatterBits(s, p.x, p.y, p.worth * many, many, rng)
  } else if (p.kind === 'shimmer') {
    s.shimmer = SHIMMER_SECONDS[rank(s, 'long-shimmer')]
    news.push({ kind: 'shimmer' })
  }
}

/** What a puff from the meadow is worth: it climbs with the garden. */
export function wildWorth(s: Garden): number {
  const blooms = s.plots.filter((p) => p && p.grown >= 1).length
  return Math.max(1, (gardenRate(s) / Math.sqrt(blooms || 1)) * 1.3 * wildTimes(rank(s, 'rich-meadow'), rank(s, 'lush-meadow')))
}

/** A puff blows in from the meadow; with the scents, some are swift, some burst and a few shimmer. */
function blowIn(s: Garden, rng: Rng, worth: number, gust: boolean) {
  let roll = rng()
  const hit = (chance: number) => (roll -= chance) < 0
  const kind: Puff['kind'] = hit(goldChance(rank(s, 'golden-scent'))) ? 'golden'
    : hit(SHIMMER[rank(s, 'shimmer')]) ? 'shimmer'
      : hit(BURST[rank(s, 'burst-scent')]) ? 'burst'
        : hit(SWIFT[rank(s, 'swift-scent')]) ? 'swift' : 'wild'
  const fast = kind === 'swift' ? 3.2 : gust ? 1.6 : 1
  const [from] = airEdges(s)
  release(s, {
    kind, x: from - MARGIN - (gust ? rng() * 1.6 : 0), y: from + 0.2 + rng() * (airWidth(s) - 0.4), vx: (0.5 + rng() * 0.3) * fast, vy: (rng() - 0.5) * 0.12,
    worth: worth * (kind === 'golden' ? goldTimes(s) : kind === 'swift' ? 4 : 1),
  }, rng)
}
export const goldTimes = (s: Garden) => GOLD_TIMES[rank(s, 'pure-gold')]

const INCOME_OVER = 45
/** What every puff is worth more with finer bees, in the hand as in their baskets. */
export const hiveTimes = (s: Garden) => 2 ** rank(s, 'species')
export const beeKind = (s: Garden) => BEES[rank(s, 'species')]

/** Let `dt` seconds go by (a tenth or so at a time). */
export function step(s: Garden, dt: number, rng: Rng = Math.random, news: News[] = []) {
  s.time += dt
  const gold = goldChance(rank(s, 'golden-scent'))
  const double = DOUBLES[rank(s, 'full-bloom')]
  /** A shimmer makes everything puff twice as fast. */
  const haste = s.shimmer > 0 ? 2 : 1
  s.shimmer = Math.max(0, s.shimmer - dt)

  s.plots.forEach((p, at) => {
    if (!p) return
    if (p.grown < 1) {
      p.grown = Math.min(1, p.grown + (dt / growSeconds(p.species)) * growTimes(rank(s, 'sprouts')))
      return
    }
    p.since += dt * haste
    if (p.since < PUFF_EVERY) return
    p.since -= PUFF_EVERY
    // The more stars, the more puffs at once, so a fine garden fills the air; in a crowded one they come in one.
    const [r, c] = rowCol(at)
    const many = s.puffs.length > MOST_PUFFS * 0.6 ? 1 : 1 + Math.floor(p.stars / 2)
    const worth = (rateOf(s, at) * PUFF_EVERY) / many / (1 + double)
    for (let k = 0; k < many; k++) {
      for (let twice = rng() < double ? 2 : 1; twice > 0; twice--) {
        const golden = rng() < gold
        release(s, {
          kind: golden ? 'golden' : 'flower', x: c + 0.3 + rng() * 0.4, y: r + 0.3, vx: 0.08 + rng() * 0.2, vy: -0.32 + rng() * 0.42,
          worth: worth * (golden ? goldTimes(s) : 1), from: familyOf(p.species),
        }, rng)
      }
    }
  })

  if ((s.nextWild -= dt * (haste > 1 ? 3 : 1)) <= 0) {
    s.nextWild = wildEvery(rank(s, 'sweet-scent'))
    blowIn(s, rng, wildWorth(s), false)
  }
  if (rank(s, 'gusts') && (s.nextGust -= dt) <= 0) {
    s.nextGust = GUSTS[rank(s, 'gusts')]
    const worth = wildWorth(s)
    for (let k = 0; k < 14 + 3 * rank(s, 'gusts'); k++) blowIn(s, rng, worth, true)
    news.push({ kind: 'gust' })
  }
  if (rank(s, 'rumble') && (s.nextRumble -= dt) <= 0) {
    s.nextRumble = RUMBLE[rank(s, 'rumble')]
    const reach = 1 + rank(s, 'rumble-reach')
    s.plots.forEach((p, at) => {
      if (!p || p.grown < 1 || ringOf(at) > reach) return
      const [r, c] = rowCol(at)
      for (let k = 0; k < 2; k++) {
        release(s, {
          kind: 'flower', x: c + 0.2 + rng() * 0.6, y: r + 0.3, vx: (rng() - 0.5) * 0.5, vy: -0.5 + rng() * 0.4,
          worth: (rateOf(s, at) * RUMBLE_WORTH[rank(s, 'rumble-worth')]) / 2, from: familyOf(p.species),
        }, rng)
      }
    })
    news.push({ kind: 'rumble', reach })
  }
  if ((s.nextSeed -= dt) <= 0) {
    s.nextSeed = seedEvery(rank(s, 'seed-wind'))
    letSeedGo(s, rng)
  }

  const [lo, hi] = airEdges(s)
  const pulled = pullIn(s, dt, rng, news)
  for (const p of s.puffs) {
    p.age += dt
    if (p.kind === 'bit') {
      p.vx *= 1 - 2.2 * dt
      p.vy *= 1 - 2.2 * dt
    }
    p.x += p.vx * dt
    p.y += (p.vy + Math.sin(s.time * 1.6 + p.sway) * 0.12) * dt
  }
  const life = LINGER[rank(s, 'linger')]
  s.puffs = s.puffs.filter((p) => p.age < life && p.x < hi + MARGIN && p.y > lo - MARGIN && p.y < hi + MARGIN)

  for (const x of s.seeds) {
    x.age += dt
    // A new flower's seed blows in and then hovers over the garden until it is caught.
    if (x.fresh) x.x += (x.x < lo + 1.5 ? 0.45 : Math.sin(s.time * 0.3 + x.sway) * 0.15) * dt
    else x.x += 0.07 * dt
    x.y = Math.max(lo + 0.4, Math.min(hi - 0.4, x.y + Math.sin(s.time + x.sway) * 0.12 * dt))
  }
  const burst = SEED_BURST[rank(s, 'seed-burst')]
  for (const x of s.seeds) {
    if (x.fresh || x.age < SEED_LIFE || !burst) continue
    scatterBits(s, x.x, x.y, plainRate(s, x.species) * burst, 5, rng, familyOf(x.species))
    news.push({ kind: 'pop', x: x.x, y: x.y })
  }
  s.seeds = s.seeds.filter((x) => x.fresh || x.age < SEED_LIFE)

  const home = flyBees(s, dt, rng, news) + pulled
  s.income += (home / dt - s.income) * Math.min(1, dt / INCOME_OVER)
}

/** The hive's door, where bees leave from and come home to. */
export const DOOR = { x: SIDE / 2, y: SIDE / 2 + 0.15 }

/** The hive's pull: pollen within its reach drifts to the door, and is in. */
function pullIn(s: Garden, dt: number, rng: Rng, news: News[]): number {
  const reach = PULL_REACH[rank(s, 'hive-pull')]
  if (!reach) return 0
  const speed = PULL[rank(s, 'pull-strength')]
  const inside = new Set<Puff>()
  let home = 0
  for (const p of s.puffs) {
    const far = Math.hypot(DOOR.x - p.x, DOOR.y - p.y)
    if (far > reach || p.age < 0.6) continue
    // Close by it pulls up to three times as hard.
    const go = speed * (1 + 2 / (1 + far * far)) * dt
    if (far < 0.3 + go) {
      inside.add(p)
      home += p.worth * hiveTimes(s)
    } else {
      p.x += ((DOOR.x - p.x) / far) * go
      p.y += ((DOOR.y - p.y) / far) * go
    }
  }
  if (!inside.size) return 0
  s.puffs = s.puffs.filter((p) => !inside.has(p))
  for (const p of inside) taken(s, p, rng, news)
  earn(s, home)
  news.push({ kind: 'home', pollen: home })
  return home
}

/** The gatherers: out to the nearest puff nobody else is after, the best kinds first, and home when the basket is full. */
function flyBees(s: Garden, dt: number, rng: Rng, news: News[]): number {
  while (s.bees.length < rank(s, 'gatherers')) s.bees.push({ ...DOOR, full: 0, load: 0, to: 0, rest: rng() * 1.5, left: false })
  const speed = 1.7 * wingSpeed(rank(s, 'wings'))
  const basket = basketOf(rank(s, 'baskets'), rank(s, 'big-baskets'))
  const broom = WIDE_SWEEP[rank(s, 'wide-sweep')]
  const [lo, hi] = airEdges(s)
  const times = hiveTimes(s)
  const byId = new Map(s.puffs.map((p) => [p.id, p]))
  const wanted = new Set(s.bees.map((b) => b.to))
  const gone = new Set<number>()
  let home = 0
  const fly = (b: Bee, x: number, y: number) => {
    const far = Math.hypot(x - b.x, y - b.y)
    const go = speed * dt
    if (Math.abs(x - b.x) > 0.02) b.left = x < b.x
    const part = far <= go ? 1 : go / far
    b.x += (x - b.x) * part
    b.y += (y - b.y) * part
    return part === 1
  }
  for (const b of s.bees) {
    if (b.rest > 0) {
      b.rest -= dt
      continue
    }
    let goal = b.to && !gone.has(b.to) ? byId.get(b.to) : undefined
    if (!goal && b.full < basket) {
      let best = 0
      for (const p of s.puffs) {
        if (wanted.has(p.id) || gone.has(p.id) || p.age < 0.6 || p.x < lo - 0.3 || p.y < lo - 0.3 || p.x > hi + 0.3 || p.y > hi + 0.3) continue
        const pull = (p.kind === 'golden' || p.kind === 'burst' || p.kind === 'shimmer' ? 4 : 1) / (0.6 + Math.hypot(p.x - b.x, p.y - b.y))
        if (pull > best) {
          best = pull
          goal = p
        }
      }
      if (goal) wanted.add(goal.id)
    }
    b.to = goal?.id ?? 0
    if (goal) {
      if (!fly(b, goal.x, goal.y)) continue
      b.to = 0
      const near = broom ? s.puffs.filter((p) => p !== goal && !gone.has(p.id) && p.age > 0.6 && Math.hypot(p.x - goal.x, p.y - goal.y) < broom) : []
      for (const p of [goal, ...near.slice(0, basket - b.full - 1)]) {
        b.full++
        b.load += p.worth * times
        gone.add(p.id)
        taken(s, p, rng, news)
      }
    } else if (fly(b, DOOR.x, DOOR.y)) {
      if (b.load) {
        home += b.load
        earn(s, b.load)
        news.push({ kind: 'home', pollen: b.load })
      }
      b.full = 0
      b.load = 0
      b.rest = REST[rank(s, 'rest')]
    }
  }
  if (gone.size) s.puffs = s.puffs.filter((p) => !gone.has(p.id))
  return home
}

/** Time away: the bees went on bringing home what they did, and the wind went on looking for the next new flower. */
export function beAway(s: Garden, seconds: number): number {
  const t = Math.min(MOST_AWAY, Math.max(0, seconds))
  const got = s.income * t
  earn(s, got)
  for (const p of s.plots) if (p) p.grown = Math.min(1, p.grown + t / growSeconds(p.species))
  if (!allFound(s)) s.luck = Math.min(luckNeeded(s), s.luck + (t / seedEvery(rank(s, 'seed-wind'))) * keenWind(rank(s, 'keen-wind')))
  s.puffs = []
  return got
}
