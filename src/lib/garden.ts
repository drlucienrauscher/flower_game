// The rules of the garden, with no drawing in them: flowers throw pollen into the air, gatherer bees and
// the player catch it, and what is caught from a flower swells its bud. Plain data and plain functions; chance
// is passed in as `rng`. Places are in patches: the garden is SIDE wide, (0, 0) its top left corner.
import { FAMILIES, SPECIES, familyOf, species, speciesIn, type FamilyId, type SpeciesId } from './species'
import {
  BEES, BUD_POP, BURST, BURST_BITS, CELLS, CROSS, DANCE, DANCE_BUDS, DOUBLES, BROOD, EGG_EVERY, FINDS, JELLY, ROYAL, ROYAL_SCENT, DRINK, DUST, FIRST_WILD, GOLD_TIMES, GUSTS, LANDS, LINGER, PUFF_EVERY, PULL, PULL_REACH, REST, RUMBLE, RUMBLE_WORTH, SELF_OPEN,
  SHIMMER, SHARED, SHIMMER_SECONDS, SOIL_TIMES, VARIETY, VISIT, CHAIN, SWIFT, TRIP, WARMTH, WIDE_SWEEP, WILD_EVERY, basketOf, budTimes, cell, goldChance, growTimes, isLearned,
  levelOf, likeTimes, waitsFor, type Role, wildTimes, wingSpeed, type Cell, type Ranks, type SkillId,
} from './skills'

export type Rng = () => number

/** The garden at its largest. */
export const SIDE = 9
/** The hive's patch, in the middle; no flower grows on it. */
export const HIVE = 40
/** How far past the garden's edge things may drift before they are gone. */
export const MARGIN = 0.9
/** Most puffs in the air at once, so it stays smooth. */
export const MOST_PUFFS = 320
/** How far round the pointer the hand catches, in patches. */
const HAND_REACH = 0.5
/** Longest time away that still counts. */
export const MOST_AWAY = 8 * 3600
/** Puffs to catch from a common daisy for its first bud. */
const BUD = 6
/** Pollen in a puff of the plainest flower. */
const PUFF = 1

export interface Plant {
  /** Its own number, given with its first moment in the garden: the pollen it releases carries it. */
  id?: number
  species: SpeciesId
  /** 0 a fresh sprout, 1 in bloom. */
  grown: number
  /** Puffs caught from it towards its next bud. */
  fill: number
  /** What its bud will open as, once it has one, and how long the bud has waited. */
  bud?: SpeciesId
  waited: number
  /** Seconds since its last puff. */
  since: number
  /** How much more it gives for a pollinator's visit, and the seconds that still lasts. */
  lift?: number
  glow?: number
  /** How many of its next buds a scout's dance still counts for. */
  danced?: number
  /** How many buds its bud counts for on its family's chain: more than one once a scout danced for it. */
  counts?: number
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
  /** The number of the flower it came from, whose bud it swells. */
  by?: number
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
  royal?: boolean
}

/** A bee that sits on flowers so they give more. */
export interface Pollinator {
  x: number
  y: number
  /** The patch it flies to or sits on, or -1 on its way home; and the one it sat on last. */
  at: number
  last: number
  /** Seconds it still sits there, 0 in the air; and seconds left in the hive. */
  sits: number
  rest: number
  left: boolean
  royal?: boolean
}

/** A bee that flies off into the meadow and comes back to dance over a flower, so its next bud is more likely new. */
export interface Scout {
  x: number
  y: number
  /** In the hive, on its way out, away in the meadow, on its way back (to `at`, or home at -1), or dancing. */
  doing: 'home' | 'out' | 'away' | 'back' | 'dance'
  /** Seconds left of what it is doing. */
  t: number
  at: number
  /** Where it leaves the garden. */
  tx: number
  ty: number
  left: boolean
  /** Golden puffs it carries back. */
  gold: number
  royal?: boolean
}

/** The queen: what she raises, how far her next egg is, and the bees she has raised. */
export interface Queen {
  raise: Role
  egg: number
  hatched: Record<Role, number>
  royal: Record<Role, number>
}

export interface Garden {
  version: 5
  pollen: number
  /** All the pollen ever made. */
  made: number
  plots: (Plant | null)[]
  codex: SpeciesId[]
  /** Found, but its pop-up not shown yet. */
  unseen: SpeciesId[]
  ranks: Ranks
  /** Buds of each family opened since its chain last brought the next kind. */
  chains: Partial<Record<FamilyId, number>>
  puffs: Puff[]
  /** The one seed of the game: the first daisy's, hovering over the bare garden until it is clicked. */
  seed: { x: number; y: number; sway: number } | null
  bees: Bee[]
  pollinators: Pollinator[]
  scouts: Scout[]
  queen?: Queen
  nextWild: number
  nextGust: number
  nextRumble: number
  /** Seconds of shimmer left: everything puffs twice as fast. */
  shimmer: number
  /** What the bees bring home a second, over the last minute or so. */
  income: number
  /** The pollen a second that fades or drifts off before anyone catches it, over the last minute or so. */
  lost: number
  /** Seconds played, the last id given, and when it was saved (ms). */
  time: number
  lastId: number
  savedAt: number
}

/** What happened in a step or a click, for the field to show. */
export type News =
  | { kind: 'home'; pollen: number }
  | { kind: 'pop'; x: number; y: number }
  | { kind: 'sprout'; from: number; at: number }
  | { kind: 'found'; species: SpeciesId }
  | { kind: 'gust' }
  | { kind: 'rumble'; reach: number }
  | { kind: 'shimmer' }
  | { kind: 'hatch'; royal: boolean }

export const sprout = (id: SpeciesId, grown = 0): Plant => ({ species: id, grown, fill: 0, waited: 0, since: 0 })

/** Bare ground round a hive: the first daisy seed blows in from the meadow. */
export function newGarden(): Garden {
  return {
    version: 5, pollen: 0, made: 0, plots: Array(SIDE * SIDE).fill(null), codex: [], unseen: [], ranks: {}, chains: {}, puffs: [], seed: null, bees: [], pollinators: [], scouts: [],
    nextWild: 3, nextGust: 40, nextRumble: 30, shimmer: 0, income: 0, lost: 0, time: 0, lastId: 0, savedAt: 0,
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

/** The level a skill is at: each of its cells brings it further. */
export const rank = (s: Garden, id: SkillId) => levelOf(id, s.ranks[id] ?? 0)
export const widthOf = (s: Garden) => LANDS[rank(s, 'land')]
/** How many patches wide the air over the garden is: what the field shows. Its edges are `airEdges`. */
export const airWidth = (s: Garden) => [4, 6, 7, 9][rank(s, 'land')]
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

export const valueOf = (id: SpeciesId) => 1.55 ** species(id).index
/** Seconds from sprout to bloom. */
export const growSeconds = (id: SpeciesId) => 5 * 1.08 ** species(id).index

export interface Bonus {
  why: string
  times: number
}

/** The species in bloom on a patch, if any: sprouts don't count for anyone's bonus. */
const bloom = (s: Garden, at: number): SpeciesId | undefined => {
  const p = s.plots[at]
  return p && p.grown >= 1 ? p.species : undefined
}
export function kindsIn(s: Garden): number {
  const kinds = new Set<SpeciesId>()
  for (const p of s.plots) if (p && p.grown >= 1) kinds.add(p.species)
  return kinds.size
}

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
  const medley = VARIETY[rank(s, 'kinds')]
  if (medley > 1) {
    const n = kindsIn(s)
    if (n) out.push({ why: n === 1 ? 'Medley of 1 flower' : `Medley of ${n} flowers`, times: medley ** n })
  }
  const warm = warmthAt(s, at)
  if (warm) out.push({ why: 'Warm ground', times: 1 + warm })
  return out
}

/** All the soils together. */
export const soilTimes = (s: Garden) => SOIL_TIMES ** rank(s, 'soil')
/** Pollen a second from a plain flower of a kind, without a place it likes. */
const plainRate = (s: Garden, id: SpeciesId) => (PUFF / PUFF_EVERY[rank(s, 'busy')]) * valueOf(id) * soilTimes(s) * (1 + DOUBLES[rank(s, 'full-bloom')])

/** Pollen a second from one flower: what it is, the soil, and where it stands. */
export function rateOf(s: Garden, at: number): number {
  const p = s.plots[at]
  if (!p || p.grown < 1 || !rank(s, 'pollen')) return 0
  return bonuses(s, at).reduce((n, b) => n * b.times, plainRate(s, p.species))
}
export const gardenRate = (s: Garden) => s.plots.reduce((n, _, i) => n + rateOf(s, i), 0)

/** What a flower gives more just now, for a pollinator on it or near it. */
export const boostOf = (p: Plant) => (p.glow ?? 0) > 0 ? 1 + (p.lift ?? 0) : 1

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
/** The next kind in a flower's family, if it has one. */
export const nextKind = (id: SpeciesId): SpeciesId | undefined => {
  const all = speciesIn(familyOf(id))
  return all[all.findIndex((x) => x.id === id) + 1]?.id
}
/** The first flower of the family after a flower's own. */
const nextFamily = (id: SpeciesId): SpeciesId | undefined => {
  const f = FAMILIES[FAMILIES.findIndex((x) => x.id === familyOf(id)) + 1]
  return f && speciesIn(f.id)[0].id
}
const whereIs = (s: Garden, id: SpeciesId) => s.plots.findIndex((p) => p?.species === id)

/** What a flower's buds may open as besides its own kind, and how often: as the skills have it. */
/** A scout's dance makes them `times` as likely, all of them together never past certain. */
export function budsInto(s: Garden, id: SpeciesId, times = 1): { species: SpeciesId; chance: number }[] {
  const out: { species: SpeciesId; chance: number }[] = []
  const add = (to: SpeciesId | undefined, chance: number) => to && chance && out.push({ species: to, chance })
  const over = nextFamily(id)
  if (over) add(over, CROSS[rank(s, `cross-${familyOf(over) as Exclude<FamilyId, 'daisy'>}`)])
  const all = out.reduce((n, x) => n + x.chance, 0) * times
  for (const x of out) x.chance *= times / Math.max(1, all)
  return out
}
/** Puffs to catch from a flower for its next bud: more for finer flowers. */
export const budSize = (s: Garden, p: Plant) =>
  Math.max(2, Math.round(BUD * 1.13 ** species(p.species).index * budTimes(rank(s, 'eager-buds'))))
/** Whether a flower's bud holds a kind not found yet. */
export const isNewBud = (s: Garden, p: Plant) => !!p.bud && !s.codex.includes(p.bud)

/** Puffs caught from a flower swell its bud; once it is full, what it holds is settled. */
function swell(s: Garden, at: number, puffs: number, rng: Rng) {
  const p = s.plots[at]
  if (!p || p.bud || !rank(s, 'buds')) return
  p.fill += puffs
  if (p.fill < budSize(s, p)) return
  let roll = rng()
  p.waited = 0
  const times = p.danced ? DANCE[rank(s, 'scout-dance')] : 1
  if (p.danced) {
    p.counts = times
    p.danced--
  }
  // One bud of each new kind is enough.
  p.bud = budsInto(s, p.species, times).find((x) => (roll -= x.chance) < 0 && (s.codex.includes(x.species) || !s.plots.some((q) => q?.bud === x.species)))?.species ?? p.species
}

/** Every how many buds of a family open as the next kind of it; 0 while its chain isn't learned. */
export const chainOf = (s: Garden, f: FamilyId) => CHAIN[rank(s, `step-${f}`)]
/** What a flower's bud opens as if opened now because its chain is full; nothing if it opens as itself. */
export function breedsNext(s: Garden, p: Plant): SpeciesId | undefined {
  const [f, next] = [familyOf(p.species), nextKind(p.species)]
  const every = chainOf(s, f)
  if (p.bud !== p.species || !every || !next) return undefined
  return (s.chains[f] ?? 0) + (p.counts ?? 1) >= every ? next : undefined
}

/** The free patch nearest to another. */
function freeNear(s: Garden, at: number, rng: Rng): number {
  const [r, c] = rowCol(at)
  let [best, least] = [-1, Infinity]
  s.plots.forEach((p, i) => {
    if (p || !isOpen(s, i)) return
    const [y, x] = rowCol(i)
    const far = Math.hypot(y - r, x - c) + rng() * 0.3
    if (far < least) [best, least] = [i, far]
  })
  return best
}

function plant(s: Garden, id: SpeciesId, at: number, news: News[]) {
  s.plots[at] = sprout(id)
  if (s.codex.includes(id)) return
  s.codex.push(id)
  s.unseen.push(id)
  news.push({ kind: 'found', species: id })
}

/**
 * Open a flower's bud: what it holds springs up on the nearest free patch, and some pollen flies. With no patch
 * free a kind not found yet waits in its bud, and any other is all pollen.
 */
export function openBud(s: Garden, at: number, news: News[] = [], rng: Rng = Math.random): boolean {
  const p = s.plots[at]
  if (!p?.bud) return false
  const bred = breedsNext(s, p)
  const id = bred ?? p.bud
  const [r, c] = rowCol(at)
  const home = freeNear(s, at, rng)
  if (home < 0 && !s.codex.includes(id)) return false
  // A bud of a flower with a kind after it counts on its family's chain: every so many, one opens as that kind.
  const f = familyOf(p.species)
  if (p.bud === p.species && chainOf(s, f) && nextKind(p.species)) s.chains[f] = ((s.chains[f] ?? 0) + (p.counts ?? 1)) % chainOf(s, f)
  delete p.counts
  if (home >= 0) {
    plant(s, id, home, news)
    news.push({ kind: 'sprout', from: at, at: home })
  }
  delete p.bud
  p.fill = p.waited = 0
  const pops = BUD_POP[rank(s, 'bud-burst')]
  scatterBits(s, c + 0.5, r + 0.5, rateOf(s, at) * PUFF_EVERY[rank(s, 'busy')] * pops, pops, rng, familyOf(p.species))
  news.push({ kind: 'pop', x: c + 0.5, y: r + 0.5 })
  return true
}

/** Pull up a flower, its bud with it. It stays found, and can be planted again. */
export function pullUp(s: Garden, at: number): boolean {
  if (!s.plots[at]) return false
  s.plots[at] = null
  return true
}
/** Whether a flower was found but stands nowhere in the garden. */
export const isPulled = (s: Garden, id: SpeciesId) => s.codex.includes(id) && whereIs(s, id) < 0
/** Plant a flower again that was pulled up, as near to the hive as there is room; returns where. */
export function plantAgain(s: Garden, id: SpeciesId, rng: Rng = Math.random): number {
  const at = isPulled(s, id) ? freeNear(s, HIVE, rng) : -1
  if (at < 0) return -1
  s.plots[at] = sprout(id)
  s.seed = null
  return at
}

/** Plant the very first daisy from its seed, beside the hive. */
export function plantFirst(s: Garden, news: News[] = []): boolean {
  if (!s.seed) return false
  s.seed = null
  plant(s, SPECIES[0].id, HIVE - 1, news)
  return true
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

// --- The player's hand ---

/** Swap what stands on two patches; the second may be empty. */
export function move(s: Garden, a: number, b: number): boolean {
  if (a === b || !isOpen(s, a) || !isOpen(s, b) || !s.plots[a]) return false
  ;[s.plots[a], s.plots[b]] = [s.plots[b], s.plots[a]]
  return true
}

/** Catch every puff near a point by hand. */
export function sweep(s: Garden, x: number, y: number, rng: Rng = Math.random, news: News[] = []): { pollen: number; caught: Puff[] } {
  const caught = s.puffs.filter((p) => Math.hypot(p.x - x, p.y - y) < HAND_REACH)
  if (!caught.length) return { pollen: 0, caught }
  const ids = new Set(caught.map((p) => p.id))
  s.puffs = s.puffs.filter((p) => !ids.has(p.id))
  const pollen = caught.reduce((n, p) => n + p.worth, 0) * hiveTimes(s)
  earn(s, pollen)
  for (const p of caught) taken(s, p, rng, news)
  return { pollen, caught }
}

// --- Time ---

/** What else happens when a puff is caught, whoever caught it. */
function taken(s: Garden, p: Puff, rng: Rng, news: News[]) {
  if (p.by) swell(s, s.plots.findIndex((x) => x?.id === p.by), 1, rng)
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
  return Math.max(1, (gardenRate(s) / Math.sqrt(blooms || 1)) * 1.3 * wildTimes(rank(s, 'rich-meadow')))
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
    kind, x: from - MARGIN - (gust ? rng() * 1.6 : 0), y: from + 0.2 + rng() * (airWidth(s) - 0.4), vx: (0.5 + rng() * 0.3) * fast * (airWidth(s) / 7), vy: (rng() - 0.5) * 0.12,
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
  const every = PUFF_EVERY[rank(s, 'busy')]
  /** A shimmer makes everything puff twice as fast. */
  const haste = s.shimmer > 0 ? 2 : 1
  s.shimmer = Math.max(0, s.shimmer - dt)
  layEggs(s, dt, rng, news)
  flyPollinators(s, dt, rng)
  flyScouts(s, dt, rng)

  s.plots.forEach((p, at) => {
    if (!p) return
    p.id ??= ++s.lastId
    // A bud with a new flower always waits for the player.
    if (p.bud && (p.waited += dt) > SELF_OPEN[rank(s, 'self-open')] && !isNewBud(s, p) && !breedsNext(s, p)) openBud(s, at, news, rng)
    if (p.grown < 1) {
      p.grown = Math.min(1, p.grown + (dt / growSeconds(p.species)) * growTimes(rank(s, 'sprouts')))
      return
    }
    if (!rank(s, 'pollen')) return
    // A boosted flower puffs up to twice as often; what is more than that is in the puffs.
    const boost = boostOf(p)
    const often = Math.min(2, boost)
    p.glow = Math.max(0, (p.glow ?? 0) - dt)
    p.since += dt * haste * often
    if (p.since < every) return
    p.since -= every
    const [r, c] = rowCol(at)
    const worth = (rateOf(s, at) * every * boost) / often / (1 + double)
    for (let twice = rng() < double ? 2 : 1; twice > 0; twice--) {
      const golden = rng() < gold
      release(s, {
        kind: golden ? 'golden' : 'flower', x: c + 0.3 + rng() * 0.4, y: r + 0.3, vx: 0.08 + rng() * 0.2, vy: -0.32 + rng() * 0.42,
        worth: worth * (golden ? goldTimes(s) : 1), from: familyOf(p.species), by: p.id,
      }, rng)
    }
  })

  if ((s.nextWild -= dt * (haste > 1 ? 3 : 1)) <= 0) {
    s.nextWild = rank(s, 'pollen') ? WILD_EVERY[rank(s, 'sweet-scent')] : FIRST_WILD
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
          worth: (rateOf(s, at) * RUMBLE_WORTH[rank(s, 'rumble-worth')]) / 2, from: familyOf(p.species), by: p.id,
        }, rng)
      }
    })
    news.push({ kind: 'rumble', reach })
  }
  if (!s.seed && s.time > 2 && !s.plots.some(Boolean)) s.seed = { x: airEdges(s)[0] - 0.4, y: SIDE / 2 - 0.3, sway: rng() * 6 }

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
  let lost = 0
  s.puffs = s.puffs.filter((p) => {
    const stays = p.age < life && p.x < hi + MARGIN && p.y > lo - MARGIN && p.y < hi + MARGIN
    if (!stays) lost += p.worth
    return stays
  })
  s.lost += ((lost * hiveTimes(s)) / dt - s.lost) * Math.min(1, dt / INCOME_OVER)

  if (s.seed) {
    // It blows in, and then hovers beside the hive.
    s.seed.x += (s.seed.x < SIDE / 2 - 1.1 ? 0.6 : Math.sin(s.time * 0.5) * 0.06) * dt
    s.seed.y += Math.sin(s.time + s.seed.sway) * 0.1 * dt
  }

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

// --- The queen ---

/** Seconds between the queen's eggs: a tenth sooner for every kind in bloom. */
export const eggEvery = (s: Garden) => EGG_EVERY / (1 + 0.1 * kindsIn(s))
/** How many of her bees the hive holds, and how many she has raised. */
export const broodRoom = (s: Garden) => BROOD[rank(s, 'brood')]
export const hatchedAll = (s: Garden) => (s.queen ? Object.values(s.queen.hatched).reduce((a, b) => a + b, 0) : 0)
/** All the bees of a kind: those learned in the honeycomb and those the queen raised. */
export const beesOf = (s: Garden, role: Role) => rank(s, role) + (s.queen?.hatched[role] ?? 0)
/** Whether the next bee of a kind to join should be one of her royal ones. */
const royalDue = (s: Garden, role: Role, all: { royal?: boolean }[]) => all.filter((b) => b.royal).length < (s.queen?.royal[role] ?? 0)
/** How fast all bees fly: their wings and the queen's scent. */
/** How fast the gatherers fly: their wings, and the queen's scent. */
export const flySpeed = (s: Garden) => wingSpeed(rank(s, 'wings')) * ROYAL_SCENT[rank(s, 'royal-scent')]
const none = (): Record<Role, number> => ({ gatherers: 0, pollinators: 0, scouts: 0 })
export const queenOf = (s: Garden): Queen | undefined => (rank(s, 'queen') ? (s.queen ??= { raise: 'gatherers', egg: 0, hatched: none(), royal: none() }) : undefined)

/** She lays while there is room in the hive; each egg hatches into a bee of the kind she raises. */
function layEggs(s: Garden, dt: number, rng: Rng, news: News[]) {
  const q = queenOf(s)
  if (!q) return
  if (hatchedAll(s) >= broodRoom(s)) {
    q.egg = 0
    return
  }
  if ((q.egg += dt) < eggEvery(s)) return
  q.egg = 0
  news.push({ kind: 'hatch', royal: hatch(s, q, rng) })
}
function hatch(s: Garden, q: Queen, rng: Rng): boolean {
  q.hatched[q.raise]++
  const royal = rng() < JELLY[rank(s, 'royal-jelly')]
  if (royal) q.royal[q.raise]++
  return royal
}

/** A stretch of `go` patches towards a place; true once there. */
function flyTo(b: { x: number; y: number; left: boolean }, x: number, y: number, go: number): boolean {
  const far = Math.hypot(x - b.x, y - b.y)
  if (Math.abs(x - b.x) > 0.02) b.left = x < b.x
  const part = far <= go ? 1 : go / far
  b.x += (x - b.x) * part
  b.y += (y - b.y) * part
  return part === 1
}

/** How long a pollinator sits on a flower, and where: on top of its head, seen from the patch's corner. */
export const SITS = 10
/** How long a pollinator stays on each flower. */
export const sitsFor = (s: Garden) => VISIT[rank(s, 'long-visit')]
const PERCH = { x: 0.5, y: 0.07 }

/** The pollinators: from flower to flower, each where no other is, and home for a moment when there is no other. */
function flyPollinators(s: Garden, dt: number, rng: Rng) {
  while (s.pollinators.length < beesOf(s, 'pollinators')) s.pollinators.push({ ...DOOR, at: -1, last: -1, sits: 0, rest: rng() * 1.5, left: false, royal: royalDue(s, 'pollinators', s.pollinators) })
  // Pollinators take their time: no wings make them hurry from flower to flower.
  const go = 0.8 * dt
  const inBloom = (at: number) => (s.plots[at]?.grown ?? 0) >= 1
  s.pollinators.forEach((b) => {
    if (b.rest > 0) {
      b.rest -= dt
      return
    }
    if (b.at >= 0 && !inBloom(b.at)) [b.at, b.sits] = [-1, 0]
    if (b.at < 0) {
      let best = 0
      s.plots.forEach((p, at) => {
        if (!p || p.grown < 1 || at === b.last || s.pollinators.some((o) => o.at === at)) return
        const want = ((0.5 + rng()) * (boostOf(p) > 1 ? 0.3 : 1)) / (0.6 + Math.hypot(at % SIDE + PERCH.x - b.x, Math.floor(at / SIDE) + PERCH.y - b.y))
        if (want > best) [best, b.at] = [want, at]
      })
    }
    if (b.at < 0) {
      if (flyTo(b, DOOR.x, DOOR.y, go)) [b.last, b.rest] = [-1, 2]
      return
    }
    const [r, c] = rowCol(b.at)
    if (!flyTo(b, c + PERCH.x, r + PERCH.y, go)) return
    b.sits = (b.sits || sitsFor(s)) - dt
    const lift = (DRINK[rank(s, 'deep-drink')] - 1) * (b.royal ? ROYAL : 1)
    raise(s, s.plots[b.at], lift, dt)
    const share = SHARED[rank(s, 'shared-bloom')]
    if (share) for (const i of rank(s, 'shared-bloom') > 1 ? around(b.at) : beside(b.at)) raise(s, s.plots[i], lift * share, dt)
    if (b.sits <= 0) [b.last, b.at, b.sits] = [b.at, -1, 0]
  })
}
/** Boost a flower from now until its dust is gone; a stronger boost it already has stays. */
function raise(s: Garden, p: Plant | null, lift: number, dt: number) {
  if (!p || p.grown < 1 || ((p.glow ?? 0) > 0 && (p.lift ?? 0) > lift)) return
  p.lift = lift
  p.glow = DUST[rank(s, 'dust')] + dt * 1.5
}

/** How long a scout dances, and where: a little above the flower's head. */
export const DANCES = 4
const STAGE = { x: 0.5, y: -0.2 }
/** Whether a scout's dance would do something for a flower: in bloom, no bud yet, a new kind possible, and no dance on it. */
const worthDancing = (s: Garden, at: number) => {
  const p = s.plots[at]
  return !!p && p.grown >= 1 && !p.bud && !p.danced && (budsInto(s, p.species).length > 0 || (!!chainOf(s, familyOf(p.species)) && !!nextKind(p.species)))
}

/** The scouts: out into the meadow, back after a while, a dance over a flower, and home to rest. */
function flyScouts(s: Garden, dt: number, rng: Rng) {
  while (s.scouts.length < beesOf(s, 'scouts')) s.scouts.push({ ...DOOR, doing: 'home', t: 1 + rng() * 4, at: -1, tx: 0, ty: 0, left: false, gold: 0, royal: royalDue(s, 'scouts', s.scouts) })
  const go = 1.5 * ROYAL_SCENT[rank(s, 'royal-scent')] * dt
  const taken = (b: Scout, at: number) => s.scouts.some((o) => o !== b && o.at === at)
  for (const b of s.scouts) {
    b.t -= dt
    if (b.doing === 'home') {
      if (b.t > 0) continue
      // Off to the meadow, past the garden's edge on any side.
      const a = rng() * Math.PI * 2
      const far = airWidth(s) / 2 + 1.6
      ;[b.tx, b.ty, b.doing] = [DOOR.x + Math.cos(a) * far, DOOR.y + Math.sin(a) * far, 'out']
    } else if (b.doing === 'out') {
      if (flyTo(b, b.tx, b.ty, go)) [b.doing, b.t] = ['away', TRIP[rank(s, 'scout-trips')]]
    } else if (b.doing === 'away') {
      if (b.t > 0) continue
      const choices = s.plots.flatMap((_, at) => (worthDancing(s, at) && !taken(b, at) ? [at] : []))
      ;[b.doing, b.at, b.gold] = ['back', choices.length ? choices[Math.floor(rng() * choices.length)] : -1, FINDS[rank(s, 'scout-gold')]]
    } else if (b.doing === 'back') {
      if (b.at >= 0 && !worthDancing(s, b.at)) b.at = -1
      const [r, c] = b.at >= 0 ? rowCol(b.at) : [DOOR.y - STAGE.y, DOOR.x - STAGE.x]
      if (!flyTo(b, c + STAGE.x, r + STAGE.y, go)) continue
      if (b.at >= 0) [b.doing, b.t] = ['dance', DANCES]
      else [b.doing, b.t] = ['home', 2]
      bringGold(s, b, rng)
    } else if (b.t <= 0) {
      const p = s.plots[b.at]
      if (p && worthDancing(s, b.at)) p.danced = DANCE_BUDS[rank(s, 'long-dance')] * (b.royal ? ROYAL : 1)
      ;[b.doing, b.at] = ['back', -1]
    }
  }
}
/** What a scout found besides: golden pollen, scattered where it lands. */
function bringGold(s: Garden, b: Scout, rng: Rng) {
  const worth = wildWorth(s) * goldTimes(s)
  for (let k = 0; k < b.gold; k++) {
    const a = ((k + rng() * 0.5) / b.gold) * Math.PI * 2
    release(s, { kind: 'golden', x: b.x, y: b.y + 0.3, vx: Math.cos(a) * 0.5, vy: Math.sin(a) * 0.5, worth }, rng)
  }
  b.gold = 0
}

/** The gatherers: out to the nearest puff nobody else is after, the best kinds first, and home when the basket is full. */
function flyBees(s: Garden, dt: number, rng: Rng, news: News[]): number {
  while (s.bees.length < beesOf(s, 'gatherers')) s.bees.push({ ...DOOR, full: 0, load: 0, to: 0, rest: rng() * 1.5, left: false, royal: royalDue(s, 'gatherers', s.bees) })
  const speed = 1.7 * flySpeed(s)
  const basket = basketOf(rank(s, 'baskets'))
  const broom = WIDE_SWEEP[rank(s, 'wide-sweep')]
  const [lo, hi] = airEdges(s)
  const times = hiveTimes(s)
  const byId = new Map(s.puffs.map((p) => [p.id, p]))
  const wanted = new Set(s.bees.map((b) => b.to))
  const gone = new Set<number>()
  let home = 0
  const fly = (b: Bee, x: number, y: number) => flyTo(b, x, y, speed * dt)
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
        b.load += p.worth * times * (b.royal ? ROYAL : 1)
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

/** Time away: the bees went on bringing home what they did, and the buds went on swelling. */
export function beAway(s: Garden, seconds: number, rng: Rng = Math.random): number {
  const t = Math.min(MOST_AWAY, Math.max(0, seconds))
  const got = s.income * t
  earn(s, got)
  const all = gardenRate(s) * hiveTimes(s)
  const share = all ? Math.min(1, s.income / all) : 0
  s.plots.forEach((p, at) => {
    if (!p) return
    if (p.grown >= 1) swell(s, at, (share * t) / PUFF_EVERY[rank(s, 'busy')], rng)
    p.grown = Math.min(1, p.grown + t / growSeconds(p.species))
  })
  s.puffs = []
  // The queen went on laying.
  const q = queenOf(s)
  if (q) for (let eggs = Math.floor((q.egg + t) / eggEvery(s)); eggs > 0 && hatchedAll(s) < broodRoom(s); eggs--) hatch(s, q, rng)
  return got
}
