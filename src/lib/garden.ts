// The rules of the garden, with no drawing in them: flowers throw pollen into the air, gatherer bees and
// the player catch it, and what is caught from a flower swells its bud. Plain data and plain functions; chance
// is passed in as `rng`. Places are in patches: the garden is SIDE wide, (0, 0) its top left corner.
import { FAMILIES, SPECIES, familyOf, hasPower, species, speciesIn, type FamilyId, type SpeciesId } from './species'
import {
  BEES, BUD_POP, BURST, BURST_BITS, CELLS, DOUBLES, GIFT, GIFT_SECONDS, FINDS,  NUPTIAL_LASTS, NUPTIAL_LIFT, NUPTIAL_REST,  ROYAL_REST,  WAVE, DRINK, DUST, FIRST_WILD, GOLD_TIMES, GUSTS, QUAKE_EVERY, RAIN_EVERY, RAIN_HASTE, RAIN_SECONDS, RAINBOW_SECONDS, SUN_CROSS, SUN_EVERY, SUN_WIDE, LANDS, LINGER, PUFF_EVERY, REST, BUD_WAIT, SUN_BUDS,
  HAND_REACH, SHIMMER, SHARED, SHIMMER_SECONDS, SOIL_TIMES, VARIETY, VISIT, BURST_SECONDS, PETAL_REACH, POWER_EVERY, SWIFT, TRIP, WIDE_SWEEP, WILD_EVERY, basketOf, budTimes, cell, goldChance, isLearned,
  levelOf, likeTimes, waitsFor, type Role, wildTimes, wingSpeed, type Cell, type Ranks, type SkillId,
} from './skills'

export type Rng = () => number

/** The garden at its largest. */
export const SIDE = 9
/** The hive's patch, in the middle; no flower grows on it. */
export const HIVE = 40
/** How far past the garden's edge things may drift before they are gone. */
export const MARGIN = 0.9
/** How far past the top edge pollen rises before it is gone. */
const TOP_MARGIN = 0.35
/** Most puffs in the air at once, so it stays smooth. */
export const MOST_PUFFS = 320
/** How far round the pointer the hand catches, in patches. */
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
  /** Who boosted it: a pollinator, or the queen on her nuptial flight. */
  liftBy?: 'pollinators' | 'queen'
  glow?: number
  /** Seconds since a power last woke it, for the field to show. */
  woke?: number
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
}

/** A bee that flies off into the meadow and comes back to circle the hive, showering the garden with pollen it found. */
export interface Scout {
  x: number
  y: number
  /** In the hive, on its way out, away beyond the meadow, on its way back, or circling the hive in a shower of pollen. */
  doing: 'home' | 'out' | 'away' | 'back' | 'circle'
  /** Seconds left of what it is doing; while circling, how far round it is. */
  t: number
  /** Where it leaves the garden. */
  tx: number
  ty: number
  left: boolean
  /** Golden puffs still in its shower. */
  gold: number
  /** Seconds it has circled the hive, showering. */
  circled?: number
}

/** The queen, once she has come: her flights. */
export interface Queen {
  /** Seconds until she can fly again, on each of her flights. */
  nuptialRest: number
  royalRest: number
  /** Her flight while she is out: which, seconds into it, and where she is. */
  flight?: { kind: 'nuptial' | 'royal'; t: number; x: number; y: number; left: boolean; waved: number }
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
  /** The kinds of pollen caught so far, by hand or by a bee: a family's own, or what the meadow sent. */
  pollens: (FamilyId | Exclude<Puff['kind'], 'flower' | 'bit'>)[]
  ranks: Ranks
  /** Seconds since each family last used its power; and the columns the bells' tune has still to play, in order. */
  powers: Partial<Record<FamilyId, number>>
  chimes: number[]
  chimeIn?: number
  /** Flowers light is on its way to: each wakes when its seconds run out. */
  glints?: { at: number; t: number }[]
  puffs: Puff[]
  /** A seed from the meadow, hovering by the hive until it is clicked: the first daisy's, then each new family's. */
  seed: { x: number; y: number; sway: number; species?: SpeciesId } | null
  /** Seeds from opened buds, drifting over the garden before they plant themselves. */
  drifts: Drift[]
  /** Free patches the player has kept for a family: its next bud's flower grows there. */
  wishes: Record<number, FamilyId>
  bees: Bee[]
  pollinators: Pollinator[]
  scouts: Scout[]
  queen?: Queen
  nextWild: number
  nextGust: number
  /** Rain and sun: a shower's seconds left and the rainbow's after it, and the sunbeam's place as it crosses the garden. */
  weather?: Weather
  /** Seconds of shimmer left: everything puffs twice as fast. */
  shimmer: number
  /** What the bees bring home a second, over the last minute or so. */
  income: number
  /** The pollen a second that fades or drifts off before anyone catches it, over the last minute or so. */
  lost: number
  /** Pollen brought home and lost in each of the last seconds, for the totals the player sees. */
  recent?: { at: number; sums: Partial<Record<Tally, number[]>> }
  /** Changes to old saves already made to this garden, by name. */
  fixes?: string[]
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
  | { kind: 'quake' }
  | { kind: 'shimmer' }
  | { kind: 'flight'; royal: boolean }
  /**
   * A family's power: the flower that used it (or that light struck), and the flowers it woke. Light runs as beams,
   * each from (x0, y0) to (x1, y1) and setting off that far along the whole strike; a flower it wakes, so far along.
   */
  | { kind: 'power'; family: FamilyId; from: number; woke: number[]; beams?: [number, number, number, number, number][]; delays?: number[] }

export interface Weather {
  nextRain: number
  rain: number
  rainbow: number
  nextSun: number
  nextQuake?: number
  /** Where the sunbeam is, across the garden in patches, while it shines. */
  sun?: number
}
export const newWeather = (): Weather => ({ nextRain: 45, rain: 0, rainbow: 0, nextSun: 25 })

export const sprout = (id: SpeciesId, grown = 0): Plant => ({ species: id, grown, fill: 0, waited: 0, since: 0 })

/** Bare ground round a hive: the first daisy seed blows in from the meadow. */
export function newGarden(): Garden {
  return {
    version: 5, fixes: ['forest-soil'], pollen: 0, made: 0, plots: Array(SIDE * SIDE).fill(null), codex: [], unseen: [], pollens: [], ranks: {}, powers: {}, chimes: [], puffs: [], seed: null, drifts: [], wishes: {}, bees: [], pollinators: [], scouts: [],
    nextWild: 3, nextGust: 40, weather: newWeather(), shimmer: 0, income: 0, lost: 0, time: 0, lastId: 0, savedAt: 0,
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


// --- What flowers give ---

export const valueOf = (id: SpeciesId) => 1.55 ** species(id).index
/** Seconds from sprout to bloom. */
export const growSeconds = (id: SpeciesId) => 3 * 1.05 ** species(id).index

export interface Bonus {
  why: string
  times: number
}

/** The species in bloom on a patch, if any: sprouts don't count for anyone's bonus. */
const bloom = (s: Garden, at: number): SpeciesId | undefined => {
  const p = s.plots[at]
  return p && p.grown >= 1 ? p.species : undefined
}
/** How many families are in bloom in the garden. */
export function familiesIn(s: Garden): number {
  const families = new Set<FamilyId>()
  for (const p of s.plots) if (p && p.grown >= 1) families.add(familyOf(p.species))
  return families.size
}

/** What a flower gets for where it stands. */
export function bonuses(s: Garden, at: number): Bonus[] {
  const me = s.plots[at]
  if (!me) return []
  const out: Bonus[] = []
  const add = (why: string, extra: number, id: SkillId) => out.push({ why, times: 1 + extra * likeTimes(rank(s, id)) })

  // Other families beside it: kinds of its own family don't count, as a family grows one kind in the end.
  const others = new Set(beside(at).map((i) => bloom(s, i)).filter((id) => id && familyOf(id) !== familyOf(me.species)).map((id) => familyOf(id!))).size
  if (others) add(others === 1 ? 'Another family beside it' : `${others} other families beside it`, 0.25 * others, 'mix')

  const medley = VARIETY[rank(s, 'kinds')]
  if (medley > 1) {
    const n = familiesIn(s)
    if (n) out.push({ why: n === 1 ? 'Medley of 1 family' : `Medley of ${n} families`, times: medley ** n })
  }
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

export function learn(s: Garden, id: string, news: News[] = []): boolean {
  const c = cell(id)
  if (!c || !canLearn(s, c)) return false
  s.pollen -= c.price
  s.ranks[c.skill] = c.n
  return true
}

/** Every flower of a family turns at once into the kind its upgrades have reached (for the showcase gardens). */
export function grow(s: Garden, f: FamilyId, news: News[] = []) {
  const id = kindOf(s, f)
  let any = false
  for (const p of s.plots) {
    if (!p || familyOf(p.species) !== f) continue
    any = true
    p.species = id
    if (p.bud) p.bud = id
  }
  if (any && !s.codex.includes(id)) {
    s.codex.push(id)
    s.unseen.push(id)
    news.push({ kind: 'found', species: id })
  }
}

function earn(s: Garden, n: number) {
  s.pollen += n
  s.made += n
}

// --- New flowers ---

/** The next kind in a flower's family, if it has one. */
export const nextKind = (id: SpeciesId): SpeciesId | undefined => {
  const all = speciesIn(familyOf(id))
  return all[all.findIndex((x) => x.id === id) + 1]?.id
}
const whereIs = (s: Garden, id: SpeciesId) => s.plots.findIndex((p) => p?.species === id)

/** The first flower of a family whose seeds were bought but which isn't found yet: its seed is due from the meadow. */
export function seedDue(s: Garden): SpeciesId | undefined {
  const f = FAMILIES.slice(1).find((f) => rank(s, `cross-${f.id as Exclude<FamilyId, 'daisy'>}`) && !speciesIn(f.id).some((x) => s.codex.includes(x.id)))
  return f && kindOf(s, f.id)
}
/** Puffs to catch from a flower for its next bud: more for finer flowers. */
export const budSize = (s: Garden, p: Plant) =>
  Math.max(2, Math.round(BUD * 1.13 ** species(p.species).index * budTimes(rank(s, 'eager-buds'))))
/** Whether a flower's bud holds a kind not found yet. */
export const isNewBud = (s: Garden, p: Plant) => bringsNew(s, p)

/** Puffs caught from a flower swell its bud; once it is full, what it holds is settled. */
function swell(s: Garden, at: number, puffs: number) {
  const p = s.plots[at]
  if (!p || p.bud || !rank(s, 'buds')) return
  p.fill += puffs
  if (p.fill < budSize(s, p)) return
  p.waited = 0
  p.bud = kindOf(s, familyOf(p.species))
}

/** Whether opening a flower's bud now would bring a kind not found yet. */
export const bringsNew = (s: Garden, p: Plant) => !!p.bud && !s.codex.includes(kindOf(s, familyOf(p.bud)))
/** The kind of a family the garden grows now: its first, or the one its upgrades have reached. */
export const kindOf = (s: Garden, f: FamilyId): SpeciesId => speciesIn(f)[Math.min(rank(s, `kind-${f}`), speciesIn(f).length - 1)].id

/** The family a free patch is kept for, if any. */
export const wishOf = (s: Garden, at: number): FamilyId | undefined => (s.plots[at] || !isOpen(s, at) ? undefined : s.wishes[at])
/** Whether free patches can be kept for a family yet: only once flowers bud. */
export const canWish = (s: Garden) => rank(s, 'buds') > 0
/** Keep a free patch for a family's next flower, or free it again. */
export function wish(s: Garden, at: number, family: FamilyId | null): boolean {
  if (s.plots[at] || !isOpen(s, at) || at === HIVE || (family && !canWish(s))) return false
  if (family) s.wishes[at] = family
  else delete s.wishes[at]
  return true
}
/** The nearest free patch kept for a family. */
function wishedNear(s: Garden, at: number, family: FamilyId): number {
  const [r, c] = rowCol(at)
  let [best, least] = [-1, Infinity]
  for (const k of Object.keys(s.wishes)) {
    const i = Number(k)
    if (wishOf(s, i) !== family) continue
    const [y, x] = rowCol(i)
    if (Math.hypot(y - r, x - c) < least) [best, least] = [i, Math.hypot(y - r, x - c)]
  }
  return best
}

/** The free patch nearest to another; a patch kept for a family is free only to that family. */
function freeNear(s: Garden, at: number, rng: Rng, family?: FamilyId): number {
  const [r, c] = rowCol(at)
  let [best, least] = [-1, Infinity]
  s.plots.forEach((p, i) => {
    if (p || !isOpen(s, i)) return
    const kept = wishOf(s, i)
    if (kept && kept !== family) return
    const [y, x] = rowCol(i)
    const far = Math.hypot(y - r, x - c) + rng() * 0.3
    if (far < least) [best, least] = [i, far]
  })
  return best
}

function plant(s: Garden, id: SpeciesId, at: number, news: News[]) {
  s.plots[at] = sprout(id)
  delete s.wishes[at]
  found(s, id, news)
}
/** A kind comes into the codex, if it isn't there yet. */
function found(s: Garden, id: SpeciesId, news: News[]) {
  if (s.codex.includes(id)) return
  s.codex.push(id)
  s.unseen.push(id)
  news.push({ kind: 'found', species: id })
}

/**
 * Open a flower's bud: the flower turns into the kind its family's upgrades have reached, found then if it is new; that
 * kind's seed flies up to drift a while before it plants itself, and some pollen flies. A bud that opened by itself
 * (`seeds` off) is all pollen.
 */
export function openBud(s: Garden, at: number, news: News[] = [], rng: Rng = Math.random, seeds = true): boolean {
  const p = s.plots[at]
  if (!p?.bud) return false
  const id = kindOf(s, familyOf(p.bud))
  const [r, c] = rowCol(at)
  const home = freeNear(s, at, rng, familyOf(id))
  // A bud of the flower's own family turns it; one of another (from older gardens) needs a patch to be found on.
  const turns = familyOf(p.species) === familyOf(id)
  if (home < 0 && !turns && !s.codex.includes(id)) return false
  if (turns && p.species !== id) {
    // Kinds passed over on the way are found too.
    const all = speciesIn(familyOf(id))
    for (const x of all.slice(all.findIndex((x) => x.id === p.species) + 1, all.findIndex((x) => x.id === id) + 1)) found(s, x.id, news)
    p.species = id
  }
  // Its seed flies up and drifts a while before it plants itself.
  // With no patch free it still flies: it can take a flower's place, or bursts into pollen when its time is up.
  const worth = rateOf(s, at) * PUFF_EVERY[rank(s, 'busy')] * 1.5
  // A patch kept for its family takes its flower straight away, however the bud opened.
  const kept = wishedNear(s, at, familyOf(id))
  if (kept >= 0) {
    plant(s, id, kept, news)
    news.push({ kind: 'sprout', from: at, at: kept })
  } else if (seeds) s.drifts.push({ id: ++s.lastId, species: id, x: c + 0.5, y: r + 0.3, vx: (rng() - 0.5) * 0.8, vy: -0.4 - rng() * 0.3, age: 0, sway: rng() * 6, worth })
  delete p.bud
  p.fill = p.waited = 0
  const pops = BUD_POP[rank(s, 'bud-burst')]
  scatterBits(s, c + 0.5, r + 0.5, rateOf(s, at) * PUFF_EVERY[rank(s, 'busy')] * pops, pops, rng, familyOf(p.species), SUN_BUDS[rank(s, 'self-open')])
  news.push({ kind: 'pop', x: c + 0.5, y: r + 0.5 })
  return true
}

/** A seed from an opened bud: it drifts a while over the garden, and can be carried anywhere, before it plants itself. */
export interface Drift {
  id: number
  species: SpeciesId
  x: number
  y: number
  vx: number
  vy: number
  /** Seconds it has drifted, and whether the player holds it: a held seed waits. */
  age: number
  sway: number
  held?: boolean
  /** The pollen it bursts into when clicked; a new family's seed from the meadow has none, and is planted instead. */
  worth?: number
  meadow?: boolean
}
/** How long a seed drifts before it plants itself. */
export const DRIFT_SECONDS = 5
/** The patch under a point of the garden. */
const patchAt = (x: number, y: number) => Math.max(0, Math.min(SIDE - 1, Math.floor(y))) * SIDE + Math.max(0, Math.min(SIDE - 1, Math.floor(x)))
/** The drifting seed at a point, if one is there. */
export const driftAt = (s: Garden, x: number, y: number): Drift | undefined =>
  s.drifts.filter((d) => Math.hypot(d.x - x, d.y - y) < 0.5).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]
/** Plant a seed where the player put it, on an empty patch, or in place of the flower there. */
export function sow(s: Garden, id: number, at: number, news: News[] = []): boolean {
  const d = s.drifts.find((x) => x.id === id)
  if (!d || !isOpen(s, at)) return false
  s.drifts = s.drifts.filter((x) => x !== d)
  plant(s, d.species, at, news)
  return true
}
/** Plant a seed on the free patch nearest to a place; returns where, or -1 with none free (it drifts on). */
export function sowNear(s: Garden, id: number, at: number, news: News[] = [], rng: Rng = Math.random): number {
  const d = s.drifts.find((x) => x.id === id)
  const home = d ? freeNear(s, at, rng, familyOf(d.species)) : -1
  if (home < 0 || !sow(s, id, home, news)) return -1
  return home
}
/** A seed clicked bursts into pollen: a little more than one of its flower's puffs. */
export function burstSeed(s: Garden, id: number, rng: Rng = Math.random): boolean {
  const d = s.drifts.find((x) => x.id === id)
  if (!d?.worth) return false
  s.drifts = s.drifts.filter((x) => x !== d)
  scatterBits(s, d.x, d.y, d.worth, 4, rng, familyOf(d.species))
  return true
}
/** Let a held seed go: it drifts on, and soon plants itself. */
export function letGo(s: Garden, id: number) {
  const d = s.drifts.find((x) => x.id === id)
  if (!d) return
  d.held = false
  d.age = Math.min(d.age, DRIFT_SECONDS - 2)
}
/** The seeds drift, gently slowing and swaying, inside the garden; those whose time is up plant themselves nearby. */
function drift(s: Garden, dt: number, rng: Rng, news: News[]) {
  const lo = (SIDE - widthOf(s)) / 2 + 0.3
  const hi = (SIDE + widthOf(s)) / 2 - 0.3
  for (const d of s.drifts) {
    if (d.held) continue
    d.age += dt
    d.vx *= 1 - 0.7 * dt
    d.vy *= 1 - 0.7 * dt
    d.x = Math.max(lo, Math.min(hi, d.x + (d.vx + Math.sin(s.time * 0.9 + d.sway) * 0.12) * dt))
    d.y = Math.max(lo, Math.min(hi, d.y + (d.vy + Math.sin(s.time * 1.3 + d.sway) * 0.1) * dt))
    if (d.age < DRIFT_SECONDS) continue
    const from = patchAt(d.x, d.y)
    const at = freeNear(s, from, rng, familyOf(d.species))
    if (at >= 0) {
      plant(s, d.species, at, news)
      news.push({ kind: 'sprout', from, at })
    } else news.push({ kind: 'pop', x: d.x, y: d.y })
  }
  s.drifts = s.drifts.filter((d) => d.held || d.age < DRIFT_SECONDS)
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

/** Plant the seed that blew in from the meadow: the very first daisy beside the hive, a new family's first flower as near it as there is room. */
export function plantFirst(s: Garden, news: News[] = [], rng: Rng = Math.random): boolean {
  if (!s.seed) return false
  const at = s.seed.species ? freeNear(s, HIVE, rng) : HIVE - 1
  if (at < 0) return false
  plant(s, s.seed.species ?? SPECIES[0].id, at, news)
  s.seed = null
  return true
}

/**
 * Take a new family's seed from the meadow in the hand: it becomes a drifting seed like a bud's, to be carried to any
 * patch. The very first, the daisy's, is planted by the hive with a click instead. Returns the seed's id, or 0.
 */
export function takeMeadowSeed(s: Garden, rng: Rng = Math.random): number {
  if (!s.seed?.species) return 0
  const d: Drift = { id: ++s.lastId, species: s.seed.species, x: s.seed.x, y: s.seed.y, vx: 0, vy: 0, age: 0, sway: rng() * 6, held: true, meadow: true }
  s.drifts.push(d)
  s.seed = null
  return d.id
}

/** Put a puff in the air. When the air is full, its pollen joins one already there, so none is lost. */
function release(s: Garden, p: Omit<Puff, 'id' | 'age' | 'sway'>, rng: Rng) {
  if (s.puffs.length < MOST_PUFFS) s.puffs.push({ ...p, id: ++s.lastId, age: 0, sway: rng() * 6 })
  else s.puffs[Math.floor(rng() * s.puffs.length)].worth += p.worth
}
/** Pollen flying apart from a point, shared between bits. */
/** Scatter pollen round a point in bits, so many of them (a share, rounded) golden. */
function scatterBits(s: Garden, x: number, y: number, pollen: number, many: number, rng: Rng, from?: FamilyId, golden = 0) {
  const gold = Math.round(many * golden)
  for (let k = 0; k < many; k++) {
    const a = ((k + rng() * 0.6) / many) * Math.PI * 2
    const [kind, worth] = k < gold ? (['golden', (pollen / many) * goldTimes(s)] as const) : (['bit', pollen / many] as const)
    release(s, { kind, x, y, vx: Math.cos(a) * 1.9, vy: Math.sin(a) * 1.9, worth, from }, rng)
  }
}

// --- The player's hand ---

/** Swap what stands on two patches; the second may be empty. */
export function move(s: Garden, a: number, b: number): boolean {
  if (a === b || !isOpen(s, a) || !isOpen(s, b) || !s.plots[a]) return false
  ;[s.plots[a], s.plots[b]] = [s.plots[b], s.plots[a]]
  if (s.plots[b]) delete s.wishes[b]
  return true
}

/** Catch every puff near a point by hand. */
/** How far from the cursor pollen is caught, in patches. */
export const handReach = (s: Garden) => HAND_REACH[rank(s, 'reach')]
/** Whether pollen is caught where the cursor passes, without a click. */
export const brushes = (s: Garden) => rank(s, 'brush') > 0
export function sweep(s: Garden, x: number, y: number, rng: Rng = Math.random, news: News[] = []): { pollen: number; caught: Puff[] } {
  const reach = handReach(s)
  const caught = s.puffs.filter((p) => Math.hypot(p.x - x, p.y - y) < reach)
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
  const kind = p.kind === 'flower' ? p.from : p.kind === 'bit' ? undefined : p.kind
  if (kind && !s.pollens.includes(kind)) s.pollens.push(kind)
  if (p.by) swell(s, s.plots.findIndex((x) => x?.id === p.by), 1)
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
  keepHive(s, dt, rng)
  const { rainy, rainbow } = weather(s, dt)
  usePowers(s, dt, rng, news)
  quake(s, dt, rng, news)
  flyPollinators(s, dt, rng)
  flyScouts(s, dt, rng)

  s.plots.forEach((p, at) => {
    if (!p) return
    p.id ??= ++s.lastId
    // A bud that brings a flower not found yet always waits for the player.
    if (p.bud && (p.waited += dt) > BUD_WAIT && rank(s, 'ripe-buds') && !bringsNew(s, p)) openBud(s, at, news, rng, false)
    if (p.grown < 1) {
      p.grown = Math.min(1, p.grown + dt / growSeconds(p.species))
      return
    }
    if (!rank(s, 'pollen')) return
    // A boosted flower puffs up to twice as often; what is more than that is in the puffs.
    const boost = boostOf(p)
    const often = Math.min(2, boost)
    p.glow = Math.max(0, (p.glow ?? 0) - dt)
    if (p.woke !== undefined && (p.woke += dt) > 2) delete p.woke
    p.since += dt * haste * often * (rainy ? RAIN_HASTE : 1)
    if (p.since < every) return
    p.since -= every
    const [r, c] = rowCol(at)
    const worth = (rateOf(s, at) * every * boost) / often / (1 + double)
    if (boost > 1) note(s, p.liftBy ?? 'pollinators', rateOf(s, at) * every * (boost - 1) * hiveTimes(s))
    for (let twice = rng() < double ? 2 : 1; twice > 0; twice--) {
      const golden = rainbow || rng() < gold
      release(s, {
        kind: golden ? 'golden' : 'flower', x: c + 0.3 + rng() * 0.4, y: r + 0.3, vx: 0.08 + rng() * 0.2, vy: -0.14 + rng() * 0.22,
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
  // A seed blows in from the meadow: the first daisy's over the bare garden, and each new family's once its seeds are bought.
  if (!s.seed && s.time > 2 && !s.plots.some(Boolean)) s.seed = { x: airEdges(s)[0] - 0.4, y: SIDE / 2 - 0.3, sway: rng() * 6 }
  const due = s.seed || !s.plots.some(Boolean) ? undefined : seedDue(s)
  if (due) s.seed = { x: airEdges(s)[0] - 0.4, y: SIDE / 2 - 0.3, sway: rng() * 6, species: due }

  const [lo, hi] = airEdges(s)
  for (const p of s.puffs) {
    p.age += dt
    // Bits settle fast; the garden's own pollen slows as it drifts out past the right or bottom edge and hangs there
    // for the bees, while wild and swift pollen sail on through. Over the top it rises on, and is soon gone.
    const out = p.x > hi || p.y > hi
    const drag = p.kind === 'bit' ? 2.2 : out && p.kind !== 'wild' && p.kind !== 'swift' ? 1.6 : 0
    if (drag) {
      p.vx *= 1 - drag * dt
      p.vy *= 1 - drag * dt
    }
    p.x += p.vx * dt
    p.y += (p.vy + Math.sin(s.time * 1.6 + p.sway) * 0.12) * dt
  }
  const life = LINGER[rank(s, 'linger')]
  let lost = 0
  s.puffs = s.puffs.filter((p) => {
    const stays = p.age < life && p.x < hi + MARGIN && p.y > lo - TOP_MARGIN && p.y < hi + MARGIN
    if (!stays) lost += p.worth
    return stays
  })
  s.lost += ((lost * hiveTimes(s)) / dt - s.lost) * Math.min(1, dt / INCOME_OVER)

  if (s.seed) {
    // It blows in, and then hovers beside the hive.
    s.seed.x += (s.seed.x < SIDE / 2 - 1.1 ? 0.6 : Math.sin(s.time * 0.5) * 0.06) * dt
    s.seed.y += Math.sin(s.time + s.seed.sway) * 0.1 * dt
  }

  drift(s, dt, rng, news)
  const home = flyBees(s, dt, rng, news)
  s.income += (home / dt - s.income) * Math.min(1, dt / INCOME_OVER)
  note(s, 'lost', lost * hiveTimes(s))
}

/** How many seconds back the totals the player sees reach. */
export const RECENT_SECONDS = 10
/** What the garden keeps count of, second by second: pollen brought home by gatherers, lost off the edge, added by pollinators' and the queen's boosts, and given by scouts. */
export type Tally = 'gatherers' | 'lost' | 'pollinators' | 'queen' | 'scouts'
/** Adds pollen to its tally for the second it falls in, clearing seconds that have passed out of reach. */
function note(s: Garden, what: Tally, pollen: number) {
  const now = Math.floor(s.time)
  if (!s.recent?.sums || now - s.recent.at >= RECENT_SECONDS) s.recent = { at: now, sums: {} }
  const w = s.recent
  for (; w.at < now; w.at++) for (const xs of Object.values(w.sums)) xs[(w.at + 1) % RECENT_SECONDS] = 0
  ;(w.sums[what] ??= Array(RECENT_SECONDS).fill(0))[now % RECENT_SECONDS] += pollen
}
/** Each tally as pollen a second over the last few seconds. */
export function recentRates(s: Garden): Record<Tally, number> {
  const out = { gatherers: 0, lost: 0, pollinators: 0, queen: 0, scouts: 0 }
  const w = s.recent
  if (!w?.sums) return out
  const now = Math.floor(s.time)
  // The second under way counts for as much of it as has passed.
  const span = Math.min(s.time, RECENT_SECONDS - 1 + (s.time % 1))
  if (span <= 0) return out
  // Each slot holds one second: the latest one tallied, or one before it; seconds since then held nothing.
  const secondOf = (i: number) => w.at - ((w.at - i + RECENT_SECONDS) % RECENT_SECONDS)
  for (const [k, xs] of Object.entries(w.sums) as [Tally, number[]][]) {
    out[k] = xs.reduce((n, x, i) => n + (secondOf(i) > now - RECENT_SECONDS ? x : 0), 0) / span
  }
  return out
}

// --- The flowers' powers ---

/** Seconds between two beats of the bells' tune: a column a beat. */
export const CHIME_GAP = 0.35
/** The flowers in bloom of a family, by patch. */
const bloomsOf = (s: Garden, f: FamilyId) => s.plots.flatMap((p, at) => (p && p.grown >= 1 && familyOf(p.species) === f ? [at] : []))
/** The flowers of a family in bloom that have its power. */
const poweredOf = (s: Garden, f: FamilyId) => bloomsOf(s, f).filter((at) => hasPower(s.plots[at]!.species))
/** How often a family's power comes round: as often as its finest kind in bloom brings it; 0 for never. */
export function powerEvery(s: Garden, f: FamilyId): number {
  const times = bloomsOf(s, f).map((at) => POWER_EVERY[f][speciesIn(f).findIndex((x) => x.id === s.plots[at]!.species)]).filter(Boolean)
  return times.length ? Math.min(...times) : 0
}
const famAt = (s: Garden, at: number) => {
  const id = bloom(s, at)
  return id && familyOf(id)
}

/**
 * A power reaches a flower: it gives a burst of its pollen at once and lights up. Returns the pollen it set free.
 */
function wake(s: Garden, at: number, woke: number[], rng: Rng, times = 1): number {
  const p = s.plots[at]
  if (!p || p.grown < 1 || woke.includes(at)) return 0
  woke.push(at)
  p.woke = 0
  // A boosted flower's burst is boosted too.
  const worth = rateOf(s, at) * BURST_SECONDS * times * boostOf(p)
  if (boostOf(p) > 1) note(s, p.liftBy ?? 'pollinators', (worth * (boostOf(p) - 1) * hiveTimes(s)) / boostOf(p))
  const [r, c] = rowCol(at)
  for (let k = 0; k < 2; k++) {
    release(s, {
      kind: 'flower', x: c + 0.25 + rng() * 0.5, y: r + 0.3, vx: (rng() - 0.5) * 0.6, vy: -0.2 + rng() * 0.25,
      worth: worth / 2, from: familyOf(p.species), by: p.id,
    }, rng)
  }
  return worth
}


// --- The weather ---

/** Showers come and go, each with a rainbow after it, and sunbeams sweep the garden, turning the pollen they touch golden. */
function weather(s: Garden, dt: number): { rainy: boolean; rainbow: boolean } {
  const w = (s.weather ??= newWeather())
  if (rank(s, 'rain')) {
    if (w.rain > 0) {
      if ((w.rain -= dt) <= 0) [w.rain, w.rainbow] = [0, RAINBOW_SECONDS[rank(s, 'rainbow')]]
    } else if ((w.nextRain -= dt) <= 0) [w.nextRain, w.rain] = [RAIN_EVERY[rank(s, 'rain')], RAIN_SECONDS]
  }
  const rainbow = w.rainbow > 0
  w.rainbow = Math.max(0, w.rainbow - dt)
  if (rank(s, 'sunbeam')) {
    const [lo, hi] = airEdges(s)
    if (w.sun !== undefined) {
      w.sun += ((hi - lo + 2 * MARGIN + 2 * SUN_WIDE) / SUN_CROSS) * dt
      for (const p of s.puffs) if (p.kind !== 'golden' && p.kind !== 'shimmer' && Math.abs(sunAt(w.sun, p.y) - p.x) < SUN_WIDE / 2) {
        p.kind = 'golden'
        p.worth *= goldTimes(s)
      }
      if (w.sun > hi + MARGIN + SUN_WIDE * 2) delete w.sun
    } else if ((w.nextSun -= dt) <= 0) [w.nextSun, w.sun] = [SUN_EVERY[rank(s, 'sunbeam')], lo - MARGIN - SUN_WIDE]
  }
  return { rainy: w.rain > 0, rainbow }
}
/** An earthquake: the ground shakes, and every flower uses its power at once. */
function quake(s: Garden, dt: number, rng: Rng, news: News[]) {
  const w = (s.weather ??= newWeather())
  if (!rank(s, 'quake') || (w.nextQuake = (w.nextQuake ?? 30) - dt) > 0) return
  w.nextQuake = QUAKE_EVERY[rank(s, 'quake')]
  news.push({ kind: 'quake' })
  for (const f of FAMILIES) if (powerEvery(s, f.id)) usePower(s, f.id, rng, news)
}
/** Where the slanting sunbeam crosses a row of the garden: further along at the top, as light comes down from the upper right. */
export const sunAt = (sun: number, y: number) => sun + (SIDE / 2 - y) * 0.35

/** Patches light runs a second, from flower to flower. */
export const BEAM_SPEED = 14

/** The way light comes into the garden for a family: irises' straight down from the top, tulips' slanting in from the north-east. */
const LIGHT_IN: Partial<Record<FamilyId, [number, number]>> = { iris: [1, 0], tulip: [1, -1] }
/** The first open patch and the last on the garden's side, as row or column. */
const span = (s: Garden): [number, number] => [(SIDE - widthOf(s)) / 2, (SIDE + widthOf(s)) / 2 - 1]

/**
 * Light comes into the garden from its side, down a line picked by chance among those with a flower of the family on
 * them, and wakes every flower until it meets the first of the family. From there it runs on to the others: from each
 * it reaches only to either side, square to the way it came, towards the nearest one there. Each is reached once. It
 * wakes every flower it crosses, in the order it gets to them.
 */
function strike(s: Garden, f: FamilyId, rng: Rng, news: News[]) {
  const firsts = poweredOf(s, f).filter((at) => entryOf(s, f, at).every((i) => famAt(s, i) !== f))
  if (firsts.length) lightFrom(s, f, firsts[Math.floor(rng() * firsts.length)], news)
}
/** The patches light crosses from the garden's side before it reaches a flower, nearest the side first. */
function entryOf(s: Garden, f: FamilyId, at: number): number[] {
  const [dr, dc] = LIGHT_IN[f]!
  const [lo, hi] = span(s)
  const out: number[] = []
  for (let [r, c] = rowCol(at), [y, x] = [r - dr, c - dc]; y >= lo && y <= hi && x >= lo && x <= hi; y -= dr, x -= dc) out.unshift(y * SIDE + x)
  return out
}
/** Light coming in to a flower of a family, the first it meets, and running on from there to the others. */
export function lightFrom(s: Garden, f: FamilyId, first: number, news: News[] = []) {
  const [dr, dc] = LIGHT_IN[f]!
  const entry = entryOf(s, f, first)
  const [r0, c0] = rowCol(entry[0] ?? first)
  const [r1, c1] = rowCol(first)
  const reached = new Set([first])
  const woke: number[] = []
  const delays: number[] = []
  entry.forEach((i, k) => {
    if (!s.plots[i]) return
    woke.push(i)
    delays.push(k + 0.5)
  })
  woke.push(first)
  delays.push(entry.length + 0.5)
  const beams: [number, number, number, number, number][] = [[c0 + 0.5 - dc * 0.5, r0 + 0.5 - dr * 0.5, c1 + 0.5, r1 + 0.5, 0]]
  const queue: { at: number; gone: number; ways: [number, number][] }[] = [{ at: first, gone: entry.length + 0.5, ways: [[dc, -dr], [-dc, dr]] }]
  while (queue.length) {
    const { at, gone, ways } = queue.shift()!
    const [r0, c0] = rowCol(at)
    for (const [dr, dc] of ways) {
      // The nearest of the family that way, with what lies between.
      const between: number[] = []
      let to = -1
      for (let [r, c] = [r0 + dr, c0 + dc]; inside(r, c); r += dr, c += dc) {
        if (famAt(s, r * SIDE + c) === f) {
          to = r * SIDE + c
          break
        }
        between.push(r * SIDE + c)
      }
      if (to < 0 || reached.has(to)) continue
      reached.add(to)
      const [r1, c1] = rowCol(to)
      beams.push([c0 + 0.5, r0 + 0.5, c1 + 0.5, r1 + 0.5, gone])
      between.forEach((i, k) => {
        if (!s.plots[i] || woke.includes(i)) return
        woke.push(i)
        delays.push(gone + k + 1)
      })
      woke.push(to)
      delays.push(gone + between.length + 1)
      queue.push({ at: to, gone: gone + between.length + 1, ways: [[dc, -dr], [-dc, dr]] })
    }
  }
  s.glints ??= []
  woke.forEach((at, k) => s.glints!.push({ at, t: delays[k] / BEAM_SPEED }))
  news.push({ kind: 'power', family: f, from: first, woke, beams, delays })
}

/** A family uses its power, once. Returns the pollen it set free. */
export function usePower(s: Garden, f: FamilyId, rng: Rng, news: News[]): number {
  let worth = 0
  const all = poweredOf(s, f)
  if (f === 'daisy' || f === 'rose' || f === 'lily') {
    for (const at of all) {
      const woke: number[] = []
      const [r, c] = rowCol(at)
      const reach =
        f === 'daisy' ? around(at)
        : f === 'rose' ? Array.from({ length: PETAL_REACH }, (_, k) => [r, c + 1 + k]).filter(([y, x]) => inside(y, x)).map(([y, x]) => y * SIDE + x)
        : look(at, [-2, -1, 0, 1, 2].flatMap((y) => [-2, -1, 0, 1, 2].map((x) => [y, x])).filter(([y, x]) => Math.max(Math.abs(y), Math.abs(x)) === 2))
      for (const i of reach) worth += wake(s, i, woke, rng)
      news.push({ kind: 'power', family: f, from: at, woke })
    }
  } else if (f === 'iris') {
    // Sunlight comes down from the top and runs straight along rows and columns from iris to iris.
    strike(s, f, rng, news)
  } else if (f === 'tulip') {
    // The same, slanting in from the north-east: from tulip to tulip along the diagonals.
    strike(s, f, rng, news)
  } else if (f === 'bell') {
    // The bells' tune: it plays the garden's columns from east to west, a beat each, like a music box. All the bells
    // of a column ring at once, each on the note of its row, high at the top; a column with none is a rest.
    const [lo, hi] = span(s)
    s.chimes = Array.from({ length: hi - lo + 1 }, (_, k) => hi - k)
  }
  return worth
}

/** Each family's power comes round in its time; the bells of a round ring one by one. */
function usePowers(s: Garden, dt: number, rng: Rng, news: News[]) {
  if (!rank(s, 'pollen')) return
  for (const f of FAMILIES) {
    const every = powerEvery(s, f.id)
    if (!every) {
      s.powers[f.id] = 0
      continue
    }
    // Light comes by chance, as often on the whole as the other powers come round; they keep time.
    if (f.id === 'iris' || f.id === 'tulip') {
      if ((s.powers[f.id] ?? 0) >= 0 && rng() < dt / every) usePower(s, f.id, rng, news)
    } else if ((s.powers[f.id] = (s.powers[f.id] ?? 0) + dt) >= every) {
      s.powers[f.id]! -= every
      usePower(s, f.id, rng, news)
    }
  }
  if (s.glints?.length) {
    for (const g of s.glints) g.t -= dt
    for (const g of s.glints.filter((g) => g.t <= 0)) wake(s, g.at, [], rng)
    s.glints = s.glints.filter((g) => g.t > 0)
  }
  s.chimeIn = (s.chimeIn ?? 0) - dt
  while (s.chimes.length && s.chimeIn <= 0) {
    s.chimeIn += CHIME_GAP
    const c = s.chimes.shift()!
    // The bells of the column ring together, and wake the flowers of the column, once for every bell: a chord gives more.
    const bells = Array.from({ length: SIDE }, (_, r) => r * SIDE + c).filter((at) => famAt(s, at) === 'bell')
    const woke: number[] = []
    if (bells.length) for (let r = 0; r < SIDE; r++) if (!bells.includes(r * SIDE + c)) wake(s, r * SIDE + c, woke, rng, bells.length)
    bells.forEach((at, k) => news.push({ kind: 'power', family: 'bell', from: at, woke: k ? [] : woke }))
  }
  if (!s.chimes.length) s.chimeIn = Math.max(0, s.chimeIn)
}

/** The hive's door, where bees leave from and come home to. */
export const DOOR = { x: SIDE / 2, y: SIDE / 2 + 0.15 }

// --- The queen ---

/** How many bees of a kind the hive keeps: as many as the honeycomb has bought. */
export const beesOf = (s: Garden, role: Role) => rank(s, role)
/** How fast the gatherers fly. */
export const flySpeed = (s: Garden) => wingSpeed(rank(s, 'wings'))
export const queenOf = (s: Garden): Queen | undefined => (rank(s, 'queen') ? (s.queen ??= { nuptialRest: 0, royalRest: 0 }) : undefined)
/** How far her nuptial flight has come: hers from the day she comes, then longer. */
export const nuptialOf = (s: Garden) => (rank(s, 'queen') ? 1 + rank(s, 'nuptial') : 0)

/** The hive: every bee bought flies out of the door, and the queen flies when she is sent. */
function keepHive(s: Garden, dt: number, rng: Rng) {
  while (s.bees.length < beesOf(s, 'gatherers')) s.bees.push({ ...DOOR, full: 0, load: 0, to: 0, rest: rng() * 1.5, left: false })
  while (s.pollinators.length < beesOf(s, 'pollinators')) s.pollinators.push({ ...DOOR, at: -1, last: -1, sits: 0, rest: rng() * 1.5, left: false })
  while (s.scouts.length < beesOf(s, 'scouts')) s.scouts.push({ ...DOOR, doing: 'home', t: 1 + rng() * 4, tx: 0, ty: 0, left: false, gold: 0 })
  // A garden from an older game may have more than were bought.
  s.bees.splice(beesOf(s, 'gatherers'))
  s.pollinators.splice(beesOf(s, 'pollinators'))
  s.scouts.splice(beesOf(s, 'scouts'))
  const q = queenOf(s)
  if (!q) return
  q.nuptialRest = Math.max(0, q.nuptialRest - dt)
  q.royalRest = Math.max(0, q.royalRest - dt)
  // The eternal queen is always out on her nuptial flight, between royal ones.
  if (!q.flight && rank(s, 'eternal')) q.flight = { kind: 'nuptial', t: 0, ...DOOR, left: false, waved: 0 }
  if (q.flight) fly(s, q, dt, rng)
}

/** How long each of the queen's flights takes, in seconds. */
export const FLIGHT_SECONDS = { nuptial: 14, royal: 18 }
/** Whether the queen can set off on a flight now. */
export const canFly = (s: Garden, kind: 'nuptial' | 'royal') => {
  const q = queenOf(s)
  if (!q) return false
  // The eternal queen breaks off her endless nuptial flight for a royal one.
  if (rank(s, 'eternal')) return kind === 'royal' && !!rank(s, 'royal-flight') && q.flight?.kind !== 'royal' && q.royalRest <= 0
  return !q.flight && (kind === 'nuptial' || !!rank(s, 'royal-flight')) && (kind === 'nuptial' ? q.nuptialRest : q.royalRest) <= 0
}
/** Send the queen on a flight. */
export function sendQueen(s: Garden, kind: 'nuptial' | 'royal', news: News[] = []): boolean {
  if (!canFly(s, kind)) return false
  const q = queenOf(s)!
  q.flight = { kind, t: 0, ...DOOR, left: false, waved: 0 }
  if (kind === 'nuptial') q.nuptialRest = NUPTIAL_REST[nuptialOf(s)]
  else q.royalRest = ROYAL_REST[rank(s, 'royal-flight')]
  news.push({ kind: 'flight', royal: kind === 'royal' })
  return true
}
/** Where the queen is, `t` seconds into a flight: a figure of eight over the garden through the hive's door, or off over the meadow and back across it. */
function flightAt(s: Garden, kind: 'nuptial' | 'royal', t: number): { x: number; y: number } {
  const [lo, hi] = airEdges(s)
  const mid = SIDE / 2
  if (kind === 'nuptial') {
    const w = (2 * Math.PI * t) / FLIGHT_SECONDS.nuptial
    const reach = widthOf(s) / 2 - 0.4
    return { x: DOOR.x + Math.sin(w) * reach, y: DOOR.y + Math.sin(2 * w) * reach * 0.55 }
  }
  const out = { x: lo - 1.5, y: mid - 1 }
  const back = { x: hi + 1.5, y: mid + 0.4 }
  const way = (a: { x: number; y: number }, b: { x: number; y: number }, f: number) => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f })
  if (t < 3) return way(DOOR, out, t / 3)
  if (t < 8) return out
  if (t < 15) {
    const f = (t - 8) / 7
    return { x: lo - 1.5 + (hi - lo + 3) * f, y: mid - 0.3 + Math.sin(f * Math.PI * 3) * 0.6 }
  }
  return way(back, DOOR, Math.min(1, (t - 15) / 3))
}
/** Whether the queen is out of sight on her royal flight. */
export const queenAway = (q: Queen) => q.flight?.kind === 'royal' && q.flight.t >= 3 && q.flight.t < 8
/** A moment of the queen's flight: the flowers she passes bloom richer, or the wave of pollen comes with her. */
function fly(s: Garden, q: Queen, dt: number, rng: Rng) {
  const f = q.flight!
  f.t += dt
  if (f.t >= FLIGHT_SECONDS[f.kind]) {
    // Her figure of eight ends at the door, where the eternal queen begins it again.
    if (f.kind === 'nuptial' && rank(s, 'eternal')) f.t -= FLIGHT_SECONDS.nuptial
    else {
      q.flight = undefined
      return
    }
  }
  const at = flightAt(s, f.kind, f.t)
  if (Math.abs(at.x - f.x) > 0.01) f.left = at.x < f.x
  ;[f.x, f.y] = [at.x, at.y]
  if (f.kind === 'nuptial') {
    const n = nuptialOf(s)
    s.plots.forEach((p, k) => {
      if (!p || p.grown < 1) return
      const [r, c] = rowCol(k)
      if (Math.hypot(c + 0.5 - f.x, r + 0.5 - f.y) > 0.75) return
      if ((p.glow ?? 0) > 0 && (p.lift ?? 0) > NUPTIAL_LIFT[n]) return
      p.lift = NUPTIAL_LIFT[n]
      p.liftBy = 'queen'
      p.glow = Math.max(p.glow ?? 0, NUPTIAL_LASTS[n])
    })
  } else if (f.t >= 8 && f.t < 15) {
    // The wave: puffs of pollen fall in her wake all across the garden as she comes back.
    const [lo, hi] = airEdges(s)
    const all = 100
    const worth = (gardenRate(s) * WAVE[rank(s, 'royal-flight')]) / all
    for (f.waved += (dt / 7) * all; f.waved >= 1; f.waved--) {
      release(s, { kind: 'wild', x: f.x, y: lo + 0.2 + rng() * (hi - lo - 0.4), vx: 0.25 + rng() * 0.2, vy: (rng() - 0.5) * 0.3, worth }, rng)
    }
  }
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

/** How long a pollinator stays on each flower. */
export const sitsFor = (s: Garden) => VISIT[rank(s, 'long-visit')]
const PERCH = { x: 0.5, y: 0.07 }

/** The pollinators: from flower to flower, each where no other is, and home for a moment when there is no other. */
function flyPollinators(s: Garden, dt: number, rng: Rng) {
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
    const lift = DRINK[rank(s, 'deep-drink')] - 1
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
  p.liftBy = 'pollinators'
  p.glow = DUST[rank(s, 'dust')] + dt * 1.5
}

/** How far from the hive's door a scout circles with its gift, across and up and down. */
const RING = { x: 1.05, y: 0.6 }
/** Where a circling scout is, `t` of the way round. */
export const ringAt = (t: number) => ({ x: DOOR.x + Math.cos(t) * RING.x, y: DOOR.y - 0.3 + Math.sin(t) * RING.y })

/** How long a homing scout circles with its gift before it carries it in. */
/** Seconds a scout circles the hive on its return, showering the garden with what it found. */
export const SHOWER_SECONDS = 8
/** Puffs of pollen a scout's shower falls in. */
const SHOWER_PUFFS = 28
function flyScouts(s: Garden, dt: number, rng: Rng) {
  const go = 1.5 * dt
  const [lo] = airEdges(s)
  for (const b of s.scouts) {
    if (b.doing === 'circle') {
      // Round the hive it showers the garden with its finds, a puff at a time, the golden ones among them.
      const was = b.circled ?? 0
      b.circled = was + dt
      const due = Math.min(SHOWER_PUFFS, Math.floor((b.circled / SHOWER_SECONDS) * SHOWER_PUFFS)) - Math.floor((was / SHOWER_SECONDS) * SHOWER_PUFFS)
      for (let k = 0; k < due; k++) shower(s, b, rng)
      if (b.circled >= SHOWER_SECONDS) {
        while (b.gold > 0) shower(s, b, rng)
        ;[b.doing, b.t, b.x, b.y, b.circled] = ['home', 2 + rng() * 2, DOOR.x, DOOR.y, 0]
        continue
      }
      b.t += dt * 1.3
      const at = ringAt(b.t)
      b.left = Math.sin(b.t) > 0
      ;[b.x, b.y] = [at.x, at.y]
      continue
    }
    b.t -= dt
    if (b.doing === 'home') {
      if (b.t > 0) continue
      // Off over the left edge, into the meadow.
      ;[b.tx, b.ty, b.doing] = [lo - 1.6, DOOR.y + (rng() - 0.5) * 2, 'out']
    } else if (b.doing === 'out') {
      if (flyTo(b, b.tx, b.ty, go)) [b.doing, b.t] = ['away', TRIP[rank(s, 'scout-trips')]]
    } else if (b.doing === 'away') {
      if (b.t <= 0) {
        ;[b.doing, b.t, b.circled] = ['back', rng() * Math.PI * 2, 0]
        b.gold = FINDS[rank(s, 'scout-gold')]
      }
    } else {
      // Back, to its place on the ring round the hive (a dance from an older save is a way back too).
      if (b.doing !== 'back') [b.doing, b.t] = ['back', rng() * Math.PI * 2]
      const at = ringAt(b.t)
      if (flyTo(b, at.x, at.y, go)) b.doing = 'circle'
    }
  }
}
/** One puff of a scout's shower, flung out over the garden: a share of its gift, or one of its golden finds. */
function shower(s: Garden, b: Scout, rng: Rng) {
  const a = rng() * Math.PI * 2
  const gold = b.gold > 0 && rng() < b.gold / SHOWER_PUFFS + 0.15
  // Bits settle where they land; golden puffs float on, so they leave gently.
  const fast = gold ? 0.3 + rng() * 0.4 : 1.2 + rng() * 2.4
  const worth = gold ? wildWorth(s) * goldTimes(s) : giftOf(s) / SHOWER_PUFFS
  if (gold) b.gold -= 1
  else note(s, 'scouts', worth)
  release(s, { kind: gold ? 'golden' : 'bit', x: b.x, y: b.y, vx: Math.cos(a) * fast, vy: Math.sin(a) * fast, worth }, rng)
}
/** What a scout's gift is worth: so many seconds of what the garden's flowers give. */
export const giftOf = (s: Garden) => gardenRate(s) * GIFT_SECONDS * GIFT[rank(s, 'scout-dance')]
/** The gatherers: out to the nearest puff nobody else is after, the best kinds first, and home when the basket is full. */
function flyBees(s: Garden, dt: number, rng: Rng, news: News[]): number {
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
        if (wanted.has(p.id) || gone.has(p.id) || p.age < 0.6 || p.x < lo - 0.3 || p.y < lo - MARGIN || p.x > hi + MARGIN || p.y > hi + MARGIN) continue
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
        note(s, 'gatherers', b.load)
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
export function beAway(s: Garden, seconds: number): number {
  const t = Math.min(MOST_AWAY, Math.max(0, seconds))
  const got = s.income * t
  earn(s, got)
  const all = gardenRate(s) * hiveTimes(s)
  const share = all ? Math.min(1, s.income / all) : 0
  s.plots.forEach((p, at) => {
    if (!p) return
    if (p.grown >= 1) swell(s, at, (share * t) / PUFF_EVERY[rank(s, 'busy')])
    p.grown = Math.min(1, p.grown + t / growSeconds(p.species))
  })
  s.puffs = []
  const q = queenOf(s)
  if (q) q.flight = undefined
  return got
}
