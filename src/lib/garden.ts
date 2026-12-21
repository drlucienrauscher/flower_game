// The rules of the garden, with no drawing in them: flowers throw pollen into the air, gatherer bees and
// the player catch it, and what is caught from a flower swells its bud. Plain data and plain functions; chance
// is passed in as `rng`. Places are in patches: the garden is SIDE wide, (0, 0) its top left corner.
import { FAMILIES, SPECIES, familyOf, hasPower, species, speciesIn, type FamilyId, type SpeciesId } from './species'
import {
  BUD_POP, BURST, BURST_BITS, CELLS, DOUBLES, GIFT, FINDS, NUPTIAL_LASTS, NUPTIAL_LIFT, SWARM_LONG, COMES, pricePaid, queenAt, DRINK, FIRST_WILD, GOLD_TIMES, BUD_HUES, GUSTS,
  QUAKE_EVERY, RAIN_EVERY, RAIN_TIMES, RAIN_SECONDS, SUN_SHINE, SUN_EVERY, SUN_WIDE, TWISTER_EVERY, twistersAt, TWISTER_SECONDS, TWISTER_WIDE, LANDS,
  LINGER, PUFF_EVERY, REST, BUD_WAIT, HAND_REACH, REACH, RING_OUT, SPARKS, SPLIT, MOST_SPARKS, falloff, COLOURS, COLOUR_TIMES, colourShares,
  type Special, SPECIALS, SPECIAL_SHARE, SPECIAL_GAP, BLOOM_FAR, BLOOM_INTO, WAVE_LIFTS, WAVE_WIDE, COMET_FLIES, COMET_FADES, COMET_WIDE, COMET_MANY,
  SPARK_FAR, SPARK_JUMPS, SILVER_TIMES, LIGHTNING, SHIMMER_EVERY, SHIMMER_TIMES, SHIMMER_STEP, SHIMMER_HAND, SHIMMER_WAKE, SHIMMER_SECONDS, BEAT, ROUND, KNOCKS, capped, GUST_LEAST, WILD_LEAST, CROWD, HONEY_SPEED, beeReach, SWEEP_REACH,
  SHIMMER_CROSSES, SHIMMER_FADES, SOIL_TIMES, VISIT, BURST_SECONDS, POWER_EVERY, SWIFT, TRIP, WILD_EVERY, BUZZ_SECONDS, BUZZ_REACH, BUZZ_POWER, BUZZ_WINDOW, basketOf, budTimes, cell,
  isLearned, levelOf, waitsFor, wildTimes, type Cell, type Ranks, type SkillId, ALL_GREATS, BEE_TIMES, BEE_SKILL,
  FAMILY_STEP, KIND_TIMES, NATURE_TIMES, NIGHT_BY_DAY, NIGHT_EVERY, NIGHT_GLOW, PETRICHOR, WAGGLE, WILD_GARDEN, greatsOf, priceOf,
} from './skills'
import { suits, type Families } from './layout'
import { ask, callPlace, calls, weave, flyEmeralds, flyMasons, flyOrchids, newCaller, newEmerald, nightBees, nightFalls, type Call, type Caller, type CallerKind, type Emerald, type Night } from './callers'

import type { PollenId } from './pollen'

export type Rng = () => number

/** The garden at its largest. */
export const SIDE = 9
/** The hive's patch, in the middle; no flower grows on it. */
export const HIVE = 40
/** How far past the garden's edge things may drift before they are gone. */
export const MARGIN = 0.9
/** How far past the top edge pollen rises before it is gone. */
const TOP_MARGIN = 0.35
/** Most puffs in the air at once, so it stays clear to see: past it, new pollen joins a puff nearby. */
export const MOST_PUFFS = 120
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
  /** How bright it lit up then: a far, faint wake barely shows; above 1, lightning or an orchid's spark set off its power. */
  flash?: number
  /** Seconds until it next uses its power, if it has one: each flower keeps its own time. */
  clock?: number
  /** Pollen woken in it since its last puff, which goes into the next, and how many plain puffs that stands for. */
  store?: number
  stored?: number
}

/** Pollen a carpenter bee has dropped: where it is and goes, how old it is, when it sets out for the hive, and what it is worth as it is. */
export interface Drop {
  x: number
  y: number
  vx: number
  vy: number
  age: number
  lies: number
  worth: number
  left: boolean
}

export interface Puff {
  id: number
  kind: 'flower' | 'wild' | 'golden' | 'silver' | 'swift' | 'burst' | 'shimmer' | Special | 'bit'
  x: number
  y: number
  vx: number
  vy: number
  age: number
  sway: number
  worth: number
  /** Its colour, from 1, orange, to 4, blue, each worth more than the last; yellow without one. */
  hue?: number
  /** The number of the flower it came from, whose bud it swells. */
  by?: number
  /** How many plain puffs it stands for, in swelling the bud: a big puff swells it as much as all of them. */
  n?: number
  /** It glows in every colour: the garden shimmers, and it is worth more for it. */
  shines?: true
}

/** A sweep of spring, from spring pollen: where it set out, the way its middle goes, how far it has come and has to go, and how wide its cone opens, in degrees. */
export interface Wave {
  x: number
  y: number
  dx: number
  dy: number
  gone: number
  left: number
  wide: number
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
  /** Clicks she has buzzed on her flower, and the seconds of her buzz left once it began. */
  buzzed?: number
  buzzing?: number
}

/** A carpenter bee: it flies off into the meadow and comes back to hum about the garden, where every click on it shakes pollen loose. */
export interface Scout {
  x: number
  y: number
  /** New and on its way in, in the hive, on its way out, away beyond the meadow, on its way back, waiting until it may call, humming about the garden to be clicked, or letting go of its great hum. */
  doing: 'in' | 'home' | 'out' | 'away' | 'back' | 'wait' | 'call' | 'buzz'
  /** Seconds left of what it is doing. */
  t: number
  /** Where it leaves the garden. */
  tx: number
  ty: number
  left: boolean
  /** Which way it weaves while it is followed, and how it bends. */
  way?: number
  bend?: number
  /** Seconds its great hum has run, and the share of a full one it is. */
  circled?: number
  share?: number
  /** And the pollen in it. */
  gives?: number
}

/** The queen, once she has come: always out among the flowers. */
export interface Queen {
  /** How many seconds she has flown, where she is, the patch she set off last, the seconds before the start she came in from, and the seconds till she may set off another flower's power. */
  flight?: { t: number; x: number; y: number; left: boolean; over: number; from?: number; lit?: number }
  /** Just called home: she has still to come in. */
  comes?: boolean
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
  /** The codex has been opened once. */
  read?: boolean
  /** The kinds of pollen caught so far, by hand or by a bee: a family's own, or what the meadow sent. */
  pollens: PollenId[]
  ranks: Ranks
  /** What each cell cost when it was bought. */
  paid?: Record<string, number>
  /** Seconds since each family last used its power; and the columns the bells' tune has still to play, in order. */
  powers: Partial<Record<FamilyId, number>>
  chimes: number[]
  chimeIn?: number
  /** Flowers light is on its way to: each wakes when its seconds run out. */
  glints?: { at: number; t: number; times?: number; bright?: number; power?: boolean; chained?: boolean; knock?: boolean }[]
  /** The garden's beat: seconds to the next, the family whose turn was last, and the powers its sparks have set off since. */
  beat?: number
  beatOf?: FamilyId
  knocks?: number
  puffs: Puff[]
  /** A seed from the meadow, circling the hive until it is clicked: the first daisy's, then each new family's. */
  seed: { x: number; y: number; sway: number; species?: SpeciesId } | null
  /** Seconds until a bud may throw its seed at another flower again. */
  calm?: number
  bees: Bee[]
  pollinators: Pollinator[]
  scouts: Scout[]
  /** What they have dropped and nobody has caught yet. */
  drops?: Drop[]
  orchids: Caller[]
  masons: Caller[]
  emeralds: Emerald[]
  /** The bee that calls just now, the seconds of quiet before another may, and those until an emerald bee may make special pollen again. */
  call?: Call
  /** The flowers an orchid bee has numbered: in order, how many are clicked, and the seconds left for the next, of how many. */
  bouquet?: { kin: number[]; next: number; t: number; of: number }
  /** Which kind of bee called last: the others go first now. */
  called?: CallerKind
  quiet?: number
  gemGap?: number
  /** The night bees' game, while the garden shimmers; and the most ever caught in one. */
  night?: Night
  nightBest?: number
  queen?: Queen
  nextWild: number
  nextGust: number
  /** Rain and sun: a shower's seconds left, and the sunbeam's place as it crosses the garden. */
  weather?: Weather
  /** Seconds of shimmer left: flowers puff twice as fast, and their pollen shines. */
  shimmer: number
  /** The shimmer's light, running out on all sides: where it began, the seconds it has run, and the shining puffs caught by hand since. */
  ring?: { x: number; y: number; t: number; caught: number }
  /** Special pollen just caught, which goes off at the end of the step, by hand or by a bee; and the seconds until each kind may come again. */
  caught?: { puff: Puff; hand: boolean }[]
  gaps?: Partial<Record<Special, number>>
  /** Dandelions growing out of fertile pollen, how far their seeds will fly, and the seconds until they do. */
  clocks?: { x: number; y: number; far: number; left: number }[]
  /** Spring sweeping over the garden. */
  waves?: Wave[]
  /** Butterflies (once comets): where each is, its heading and how it bends, the seconds it still flies, and the puffs it has lifted. */
  comets?: { id: number; x: number; y: number; way: number; bend: number; left: number; hit: number[] }[]
  /** Seconds until the next shimmering puff. */
  nextShimmer?: number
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
  /** A seed leaps to a patch, in place of the flower that stood there, if any; or that flower holds its ground. */
  | { kind: 'sprout'; from: number; at: number; over?: SpeciesId }
  | { kind: 'held'; from: number; at: number }
  | { kind: 'found'; species: SpeciesId }
  | { kind: 'gust' }
  | { kind: 'quake' }
  /** Lightning strikes a flower. */
  | { kind: 'bolt'; at: number }
  | { kind: 'shimmer' }
  /** Lightning leaps from a spark, from puff to puff, each caught paying once more than the last. */
  | { kind: 'spark'; path: { x: number; y: number }[]; pollen: number }
  /** A dandelion clock bursts, splitting the puffs round it; spring sets out over the garden; a butterfly sets off. */
  | { kind: 'bloom'; x: number; y: number; far: number }
  | { kind: 'wave'; wave: Wave }
  | { kind: 'comet' }
  /** A puff turned into the next colour; 5 is gold. */
  | { kind: 'lift'; x: number; y: number; hue: number }
  /** A shimmering puff drifts in. */
  | { kind: 'glimmer' }
  /** The shimmer is over, and what still shone flew home, from these places. */
  | { kind: 'homeward'; from: { x: number; y: number }[]; pollen: number }
  /** The queen comes home. */
  | { kind: 'crowned' }
  /** A bee calls, its call is answered with a click, or it goes unheard. */
  | { kind: 'call'; by: CallerKind }
  | { kind: 'answered'; by: CallerKind; x: number; y: number; /** The flowers an orchid bee sets off. */ kin?: number[] }
  /** A click on the carpenter bee, the so-manieth; and her great hum at the end, with all the pollen she gave. */
  | { kind: 'chased'; x: number; y: number; hits: number }
  /** An orchid bee's bouquet: begun, a flower of it clicked in its turn, or over, all of it or not. */
  | { kind: 'bouquet'; kin: number[] }
  | { kind: 'picked'; at: number; k: number }
  | { kind: 'bunched'; kin: number[]; done: boolean }
  | { kind: 'buzz'; x: number; y: number; hits: number; pollen: number }
  | { kind: 'buzzed'; x: number; y: number; at: number; pollen: number; power: boolean }
  | { kind: 'unheard'; x: number; y: number }
  /** An emerald bee turns a puff into special pollen. */
  | { kind: 'gem'; x: number; y: number }
  /** A night bee is caught; and one gets away, after so many. */
  | { kind: 'caughtNight'; x: number; y: number; count: number; pollen: number }
  | { kind: 'dawn'; count: number; x?: number; y?: number }
  /**
   * A family's power: the flower that used it (or that light struck), and the flowers it woke. Light runs as beams,
   * each from (x0, y0) to (x1, y1) and setting off that far along the whole strike; a flower it wakes, so far along.
   */
  | { kind: 'power'; family: FamilyId; from: number; woke: number[]; delays?: number[]; reach?: number; chord?: number[]; times?: number[]; waters?: number[][]; paths?: { path: number[]; t0: number }[] }

export interface Weather {
  nextRain: number
  rain: number
  nextSun: number
  nextQuake?: number
  /** Where the sunbeam comes down on the garden, in patches, and the seconds it still shines there. */
  sun?: { x: number; y: number; t: number }
  /** Silver whirlwinds wandering over the garden, and the seconds until the next. */
  twisters?: Twister[]
  nextTwister?: number
  /** A showcase garden's weather comes round again after a few seconds, not minutes. */
  soon?: boolean
  /** A showcase of the lightning alone: it rains for good, and every bolt strikes this one patch, just for the eye. */
  strikes?: number
  /** A showcase of one orchid's spark: every few seconds it goes off from this patch, always the same way (by `seed`). */
  walk?: { from: number; seed: number; next: number }
  /** A showcase of the bells' song: the seconds of quiet left until it is sung once more. */
  song?: number
  /** A showcase of one special pollen: which, and the seconds until it is caught once more. */
  shows?: { kind: 'bloom' | 'wave' | 'comet'; next: number; /** One after the other, not the same each time. */ turns?: boolean }
  /** Seconds until the next bolt of lightning, while a thundery shower lasts; and those the ground is still wet for. */
  nextBolt?: number
  wet?: number
}
/** A silver whirlwind: where it is, which way it goes, and its seconds left. */
export interface Twister {
  x: number
  y: number
  vx: number
  vy: number
  t: number
}
export const newWeather = (): Weather => ({ nextRain: 45, rain: 0, nextSun: 25 })

export const sprout = (id: SpeciesId, grown = 0): Plant => ({ species: id, grown, fill: 0, waited: 0, since: 0 })

/** Bare ground round a hive: the first daisy seed blows in from the meadow. */
export function newGarden(): Garden {
  return {
    version: 5, fixes: ['forest-soil', 'calm-powers', 'lightning', 'bee-tree', 'bought-order', 'buzz'], pollen: 0, made: 0, plots: Array(SIDE * SIDE).fill(null), codex: [], unseen: [], pollens: [], ranks: {}, powers: {}, chimes: [], puffs: [], seed: null, bees: [], pollinators: [], scouts: [], orchids: [], masons: [], emeralds: [],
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

/** The families in the order they were found, kept with the codex they are read from. */
const ORDERS = new WeakMap<SpeciesId[], { n: number; order: FamilyId[] }>()
function familyOrder(s: Garden): FamilyId[] {
  const had = ORDERS.get(s.codex)
  if (had?.n === s.codex.length) return had.order
  const order = [...new Set(['daisy' as FamilyId, ...s.codex.map(familyOf)])]
  ORDERS.set(s.codex, { n: s.codex.length, order })
  return order
}
/** How many families were found before one: each gives more than the last. */
const orderOf = (s: Garden, f: FamilyId) => {
  const order = familyOrder(s)
  const k = order.indexOf(f)
  return k < 0 ? order.length : k
}
const kindNo = (id: SpeciesId) => speciesIn(familyOf(id)).findIndex((x) => x.id === id)
/** What a flower gives against the first daisy: its family's worth and its kind's; a family's finest as much as that of the strongest family. */
export const valueOf = (s: Garden, id: SpeciesId) => {
  const n = kindNo(id)
  return FAMILY_STEP ** (n === KIND_TIMES.length - 1 ? Math.max(orderOf(s, familyOf(id)), familyOrder(s).length - 1) : orderOf(s, familyOf(id))) * KIND_TIMES[n]
}
/** Seconds from sprout to bloom. */
export const growSeconds = (id: SpeciesId) => 3 * 1.05 ** species(id).index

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

/** All the soils together. */
export const soilTimes = (s: Garden) => SOIL_TIMES ** rank(s, 'soil')
/** Pollen a second from a flower of a kind. */
const plainRate = (s: Garden, id: SpeciesId) => (PUFF / PUFF_EVERY[rank(s, 'busy')]) * valueOf(s, id) * soilTimes(s) * (1 + DOUBLES[rank(s, 'full-bloom')])

/** Pollen a second from one flower: what it is, and the soil. */
export function rateOf(s: Garden, at: number): number {
  const p = s.plots[at]
  if (!p || p.grown < 1 || !rank(s, 'pollen')) return 0
  return plainRate(s, p.species)
}
export const gardenRate = (s: Garden) => s.plots.reduce((n, _, i) => n + rateOf(s, i), 0)

/** What a flower gives more just now, for a pollinator on it or near it. */
export const boostOf = (p: Plant) => (p.glow ?? 0) > 0 ? 1 + (p.lift ?? 0) : 1

// --- Buying ---

const familiesMet = (s: Garden) => new Set(s.codex.map(familyOf))
/** What a cell still waits for besides pollen. */
export const missingFor = (s: Garden, c: Cell) => waitsFor(s.ranks, familiesMet(s), c)
/** The cells within reach: not learned yet, and waiting for nothing but pollen. */
export function openCells(s: Garden): Cell[] {
  const met = familiesMet(s)
  return CELLS.filter((c) => !isLearned(s.ranks, c) && !waitsFor(s.ranks, met, c))
}
export const canLearn = (s: Garden, c: Cell) => !isLearned(s.ranks, c) && s.pollen >= priceOf(s.ranks, c) && !missingFor(s, c)

/** What a bought cell cost; for one from before that was noted, what its place in the game says. */
export const paidFor = (s: Garden, c: Cell) => s.paid?.[c.id] ?? pricePaid(s.ranks, c)
export function learn(s: Garden, id: string, news: News[] = []): boolean {
  const c = cell(id)
  if (!c || !canLearn(s, c)) return false
  const price = priceOf(s.ranks, c)
  s.pollen -= price
  ;(s.paid ??= {})[c.id] = price
  s.ranks[c.skill] = c.n
  // The queen comes home: the whole garden shimmers for her, and every flower uses its power.
  if (c.skill === 'queen') {
    news.push({ kind: 'crowned' })
    s.queen = { comes: true }
    beginShimmer(s, DOOR.x, DOOR.y, news)
    for (const f of FAMILIES) if (powerEvery(s, f.id)) usePower(s, f.id, Math.random, news)
  }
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

/** Pollen straight into the store, from a bee's catch. */
export const pay = (s: Garden, n: number) => earn(s, n)
function earn(s: Garden, n: number) {
  s.pollen += n
  s.made += n
}

// --- New flowers ---

/** How many patches off a bud can throw its seed, every way. */
export const SEED_FAR = 3
/** How many of the seeds of buds that open by themselves land anywhere, whatever suits the garden. */
const SEED_STRAYS = 0.12
/** Seconds between two seeds thrown at other flowers, so the garden changes calmly: buds opened in between give only their pollen. */
export const SEED_CALM = 2.5
/** How far grown a flower is that takes the place of another, so a garden full of change still gives pollen. */
const SEED_GROWN = 0.75
/**
 * How much better a patch has to suit a seed thrown by hand than the flower on it. Without it a player who opens every
 * bud swaps flowers for nothing, and earns less than an idle one.
 */
const SEED_WORTH = 0.8
/** How far from the hive's middle a seed from the meadow circles it, in patches. */
const SEED_ROUND = 1.2

/** The next kind in a flower's family, if it has one. */
export const nextKind = (id: SpeciesId): SpeciesId | undefined => {
  const all = speciesIn(familyOf(id))
  return all[all.findIndex((x) => x.id === id) + 1]?.id
}

/** The flower of a family whose seeds were bought but which isn't in the garden: its seed is due from the meadow. */
export function seedDue(s: Garden): SpeciesId | undefined {
  const f = FAMILIES.slice(1).find((f) => rank(s, `cross-${f.id as Exclude<FamilyId, 'daisy'>}`) && !s.plots.some((p) => p && familyOf(p.species) === f.id))
  return f && kindOf(s, f.id)
}
/** Puffs to catch from a flower for its next bud: more for finer flowers. */
export const budSize = (s: Garden, p: Plant) =>
  Math.max(2, Math.round(BUD * 1.13 ** (4 * orderOf(s, familyOf(p.species)) + kindNo(p.species)) * budTimes(rank(s, 'eager-buds'))))
/** Whether a flower's bud holds a kind not found yet. */
export const isNewBud = (s: Garden, p: Plant) => bringsNew(s, p)

/** Whether the ground is wet, and the buds drink. */
const soaked = (s: Garden) => rank(s, 'petrichor') > 0 && ((s.weather?.rain ?? 0) > 0 || (s.weather?.wet ?? 0) > 0)
/** Puffs caught from a flower swell its bud; once it is full, what it holds is settled. */
function swell(s: Garden, at: number, puffs: number) {
  const p = s.plots[at]
  if (!p || p.bud || !rank(s, 'buds')) return
  p.fill += puffs * (soaked(s) ? 2 : 1)
  if (p.fill < budSize(s, p)) return
  p.waited = 0
  p.bud = opensInto(s, p, familyOf(p.species))
}

/** Whether opening a flower's bud now would bring a kind not found yet. */
export const bringsNew = (s: Garden, p: Plant) => !!p.bud && !s.codex.includes(opensInto(s, p, familyOf(p.bud)))
/** What a flower's bud opens into: the next kind of its family, one at a time, as far as the upgrades have reached. A bud of another family (from older gardens) holds that one's first. */
function opensInto(s: Garden, p: Plant, f: FamilyId): SpeciesId {
  const all = speciesIn(f)
  const now = all.findIndex((x) => x.id === p.species)
  return all[now < 0 ? 0 : Math.max(now, Math.min(now + 1, rank(s, `kind-${f}`)))].id
}
/** The kind of a family the garden grows now: its first, or the one its upgrades have reached. */
export const kindOf = (s: Garden, f: FamilyId): SpeciesId => speciesIn(f)[Math.min(rank(s, `kind-${f}`), speciesIn(f).length - 1)].id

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

const familiesNow = (s: Garden): Families => s.plots.map((p) => (p ? familyOf(p.species) : undefined))
/** How many flowers of each family stand in the garden. */
function countOf(now: Families) {
  const many: Partial<Record<FamilyId, number>> = {}
  for (const f of now) if (f) many[f] = (many[f] ?? 0) + 1
  return many
}
/**
 * Where a bud's seed goes: onto the free patch within its throw that suits its family best, or a free one further off.
 * In a full garden it goes for a flower of another family, the one whose place it would fill best: the rarer a family
 * and the better the patch suits it, the surer it wins. The last flower of a family is never taken, nor one still
 * growing. A seed sent off by hand picks from all in reach and always wins; now and then one sent off by itself strays.
 */
function seatFor(s: Garden, from: number, id: SpeciesId, rng: Rng, hand: boolean): { at: number; wins: boolean } | undefined {
  const f = familyOf(id)
  const [r, c] = rowCol(from)
  const now = familiesNow(s)
  const near = s.plots.map((_, i) => i).filter((i) => i !== from && isOpen(s, i) && Math.abs(rowCol(i)[0] - r) <= SEED_FAR && Math.abs(rowCol(i)[1] - c) <= SEED_FAR)
  const best = (spots: number[], worth: (i: number) => number) => spots.map((i) => ({ i, n: worth(i) })).reduce((a, b) => (b.n > a.n ? b : a))
  const free = near.filter((i) => !s.plots[i])
  if (free.length) return { at: best(free, (i) => suits(now, f, i) + rng() * 0.3).i, wins: true }
  const far = freeNear(s, from, rng)
  if (far >= 0) return { at: far, wins: true }
  if ((s.calm ?? 0) > 0) return
  const many = countOf(now)
  const mine = Math.max(1, many[f] ?? 0)
  const rivals = near.filter((i) => now[i] !== f && many[now[i]!]! > 1 && s.plots[i]!.grown >= 1)
  if (!rivals.length) return
  const any = () => rivals[Math.floor(rng() * rivals.length)]
  if (!hand && rng() < SEED_STRAYS) {
    const at = any()
    return { at, wins: rng() < 1 / (1 + (mine / many[now[at]!]!) ** 3) }
  }
  const { i, n } = best(hand ? rivals : Array.from({ length: 8 }, any), (i) => suits(now, f, i) - suits(now, now[i]!, i) + 2 * Math.log(many[now[i]!]! / mine))
  // Where it would hardly help, it isn't thrown at all.
  if (n < (hand ? SEED_WORTH : 0)) return
  return { at: i, wins: hand || rng() < 1 / (1 + Math.exp(-3 * (n - 0.4))) }
}

/**
 * Plant a flower. In place of another it finds the ground made: it is nearly grown, and takes over the pollen dust on that one and
 * what was left of its wait for its power, if its own isn't shorter.
 */
function plant(s: Garden, id: SpeciesId, at: number, news: News[]) {
  const before = s.plots[at]
  const p = (s.plots[at] = sprout(id, before ? SEED_GROWN : 0))
  // Pollen dust left there by a pollinator or the queen works on.
  if (before?.glow) Object.assign(p, { glow: before.glow, lift: before.lift, liftBy: before.liftBy })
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
 * Open a flower's bud: the flower turns into the next kind of its family its upgrades have reached, found then if it is new; that
 * a seed of that kind leaps to a patch near by (see `seatFor`); and some pollen flies. Opened by hand, a seed always
 * takes root.
 */
export function openBud(s: Garden, at: number, news: News[] = [], rng: Rng = Math.random, hand = true): boolean {
  const p = s.plots[at]
  if (!p?.bud) return false
  const id = opensInto(s, p, familyOf(p.bud))
  const [r, c] = rowCol(at)
  const seat = seatFor(s, at, id, rng, hand)
  // A bud of the flower's own family turns it; one of another (from older gardens) needs a patch to be found on.
  const turns = familyOf(p.species) === familyOf(id)
  if (!seat?.wins && !turns && !s.codex.includes(id)) return false
  if (turns && p.species !== id) {
    found(s, id, news)
    p.species = id
  }
  if (seat) {
    const over = s.plots[seat.at]?.species
    if (over) s.calm = SEED_CALM
    if (seat.wins) plant(s, id, seat.at, news)
    news.push(seat.wins ? { kind: 'sprout', from: at, at: seat.at, ...(over && { over }) } : { kind: 'held', from: at, at: seat.at })
  }
  delete p.bud
  p.fill = p.waited = 0
  // As many puffs' worth as the bud holds, in a few big bits.
  const pops = BUD_POP[rank(s, 'bud-burst')]
  scatterBits(s, c + 0.5, r + 0.5, rateOf(s, at) * PUFF_EVERY[rank(s, 'busy')] * pops, Math.min(pops, POP_BITS), rng, BUD_HUES[rank(s, 'painted-buds')])
  news.push({ kind: 'pop', x: c + 0.5, y: r + 0.5 })
  return true
}

/**
 * Plant the seed circling the hive: the very first daisy beside it, a new family's first flower on the nearest free
 * patch, or in a full garden in place of the nearest flower of the family there is most of.
 */
export function plantFirst(s: Garden, news: News[] = [], rng: Rng = Math.random): boolean {
  if (!s.seed) return false
  let at = s.seed.species ? freeNear(s, HIVE, rng) : HIVE - 1
  if (at < 0) {
    const now = familiesNow(s)
    const many = countOf(now)
    const most = Math.max(...Object.values(many))
    if (most < 2) return false
    const spots = now.map((_, i) => i).filter((i) => now[i] && many[now[i]!] === most)
    const far = (i: number) => Math.hypot(rowCol(i)[0] - rowCol(HIVE)[0], rowCol(i)[1] - rowCol(HIVE)[1])
    at = spots.reduce((a, b) => (far(b) < far(a) ? b : a))
  }
  const over = s.plots[at]?.species
  plant(s, s.seed.species ?? SPECIES[0].id, at, news)
  if (s.seed.species) news.push({ kind: 'sprout', from: HIVE, at, ...(over && { over }) })
  s.seed = null
  return true
}

/** Put a puff in the air. When the air is full, its pollen joins one already there, so none is lost. */
function release(s: Garden, p: Omit<Puff, 'id' | 'age' | 'sway'>, rng: Rng) {
  const q = { ...p }
  if (rank(s, 'colours') && q.hue === undefined && (q.kind === 'flower' || q.kind === 'wild' || q.kind === 'bit')) {
    let roll = rng()
    const hue = 1 + colourShares(rank(s, 'colours'), rank(s, 'painted')).findIndex((share) => (roll -= share) < 0)
    if (hue) [q.hue, q.worth] = [hue, q.worth * COLOUR_TIMES[hue]]
  }
  if (q.kind !== 'bit') lightUp(s, q)
  // Special pollen always gets its place, or it would be lost in a full garden.
  if (s.puffs.length < MOST_PUFFS || q.kind === 'shimmer' || (SPECIALS as readonly string[]).includes(q.kind)) s.puffs.push({ ...q, id: ++s.lastId, age: 0, sway: rng() * 6 })
  else {
    // It joins the nearest plain puff, the youngest of any if none is plain, and swells its bud as much.
    let near = s.puffs[s.puffs.length - 1]
    let far = Infinity
    for (const p of s.puffs) {
      const d = Math.hypot(p.x - q.x, p.y - q.y)
      if (d < far && (p.kind === q.kind || p.kind === 'flower' || p.kind === 'bit')) [near, far] = [p, d]
    }
    near.worth += q.worth
    if (q.n && near.by === q.by) near.n = (near.n ?? 1) + q.n
  }
}
/** Patches the shimmer's light runs a second. */
export const RING_SPEED = 8
/** How much of a shimmering puff is there to see, from 0 to 1: it fades in, crosses the garden, and slowly fades away. */
export const shimmerShows = (p: Puff) => Math.max(0, Math.min(1, p.age, (SHIMMER_CROSSES - p.age) / SHIMMER_FADES))
/** How much of a butterfly is still there, from 1 to 0: all of it until its time is up, and then it flies up and away. */
export const cometBurns = (c: { left: number }) => Math.max(0, Math.min(1, 1 + c.left / COMET_FADES))
/** Whether the shimmer's ring has come as far as a place. */
export const ringPast = (s: Garden, x: number, y: number) => s.shimmer > 0 && !!s.ring && Math.hypot(x - s.ring.x, y - s.ring.y) <= s.ring.t * RING_SPEED
/** Behind the ring all pollen shines, and is worth more. */
function lightUp(s: Garden, p: Omit<Puff, 'id' | 'age' | 'sway'>) {
  if (p.shines || p.kind === 'shimmer' || !ringPast(s, p.x, p.y)) return
  p.shines = true
  p.worth *= SHIMMER_TIMES[rank(s, 'bright-shimmer')] * (1 + NIGHT_GLOW[rank(s, 'night-glow')] * (s.night?.count ?? 0))
}
/** How many times over the hand earns on shining pollen: more with each puff it has caught, up to SHIMMER_HAND. */
export const shimmerHand = (s: Garden) => Math.min(SHIMMER_HAND, 1 + SHIMMER_STEP * (s.ring?.caught ?? 0))
/** Caught, a shimmering puff sends its ring out; caught while the garden shimmers, it makes it last, and the count goes on. */
function beginShimmer(s: Garden, x: number, y: number, news: News[]) {
  if (s.shimmer <= 0) s.ring = { x, y, t: 0, caught: 0 }
  s.shimmer = SHIMMER_SECONDS[rank(s, 'long-shimmer')]
  nightFalls(s, s.shimmer)
  news.push({ kind: 'shimmer' })
}
/** The shimmer goes on: its ring rolls out, waking each flower it passes; at the end all that still shines flies home. */
function shimmers(s: Garden, dt: number, rng: Rng, news: News[]) {
  if (s.shimmer <= 0) {
    const every = SHIMMER_EVERY[rank(s, 'shimmer')] || (rank(s, 'night-bees') ? NIGHT_EVERY : 0)
    if (every && rank(s, 'pollen') && (s.nextShimmer = (s.nextShimmer ?? every * rng()) - dt) <= 0) {
      s.nextShimmer = s.weather?.soon ? SHIMMER_CROSSES + 3 : every
      blowIn(s, rng, wildWorth(s), false, 'shimmer')
      news.push({ kind: 'glimmer' })
    }
    return
  }
  if (s.ring) {
    const before = s.ring.t * RING_SPEED
    s.ring.t += dt
    const now = s.ring.t * RING_SPEED
    for (const p of s.puffs) if (p.kind !== 'bit') lightUp(s, p)
    for (let at = 0; at < s.plots.length; at++) {
      const [r, c] = rowCol(at)
      const far = Math.hypot(c + 0.5 - s.ring.x, r + 0.5 - s.ring.y)
      if (far > before && far <= now) wake(s, at, [], rng, SHIMMER_WAKE)
    }
  }
  nightBees(s, dt, rng, news)
  if (s.night || (s.shimmer = Math.max(0, s.shimmer - dt)) > 0) return
  delete s.ring
  const last = s.puffs.filter((p) => p.shines)
  if (!last.length) return
  s.puffs = s.puffs.filter((p) => !p.shines)
  const pollen = last.reduce((n, p) => n + worthOf(s, p), 0)
  earn(s, pollen)
  for (const p of last) taken(s, p, rng, news)
  news.push({ kind: 'homeward', from: last.map(({ x, y }) => ({ x, y })), pollen })
}
/** Pollen flying apart from a point, shared between bits. */
/**
 * Scatter pollen round a point in bits. Painted, they make a ring of the colours from `up` to the finest the garden knows,
 * a different one each; else each takes its colour as any puff does.
 */
export function scatterBits(s: Garden, x: number, y: number, pollen: number, many: number, rng: Rng, up = 0) {
  const known = rank(s, 'colours')
  const from = Math.min(up, known)
  const turn = Math.floor(rng() * many)
  for (let k = 0; k < many; k++) {
    const a = ((k + rng() * 0.6) / many) * Math.PI * 2
    let roll = rng()
    const hue = from
      ? from + ((k + turn) % (known - from + 1))
      : 1 + colourShares(known, rank(s, 'painted')).findIndex((share) => (roll -= share) < 0)
    release(s, { kind: 'bit', x, y, vx: Math.cos(a) * 1.9, vy: Math.sin(a) * 1.9, worth: (pollen / many) * COLOUR_TIMES[hue], hue }, rng)
  }
}

// --- The player's hand ---

/** Catch every puff near a point by hand. */
/** How far from the cursor pollen is caught, in patches. */
export const handReach = (s: Garden) => HAND_REACH[rank(s, 'reach')]
/** Whether pollen is caught where the cursor passes, without a click. */
export const brushes = (s: Garden) => rank(s, 'brush') > 0
export function sweep(s: Garden, x: number, y: number, rng: Rng = Math.random, news: News[] = []): { pollen: number; caught: Puff[]; dropped: Drop[] } {
  const reach = handReach(s)
  const dropped = catchDrops(s, x, y, reach)
  const extra = dropped.reduce((n, d) => n + d.worth, 0)
  const caught = s.puffs.filter((p) => Math.hypot(p.x - x, p.y - y) < reach)
  if (!caught.length) return { pollen: extra, caught, dropped }
  // Silver pollen: catch one, and every silver puff in the air comes with it.
  if (caught.some((p) => p.kind === 'silver')) caught.push(...s.puffs.filter((p) => p.kind === 'silver' && !caught.includes(p)))
  const ids = new Set(caught.map((p) => p.id))
  s.puffs = s.puffs.filter((p) => !ids.has(p.id))
  if (s.ring) s.ring.caught += caught.filter((p) => p.shines).length
  let pollen = caught.reduce((n, p) => n + byHand(s, p), 0)
  earn(s, pollen)
  for (const p of caught) taken(s, p, rng, news, true)
  pollen += goOff(s, rng, news)
  return { pollen: pollen + extra, caught, dropped }
}
/** What the hand gets for a puff. */
const byHand = (s: Garden, p: Puff) => worthOf(s, p) * (p.shines ? shimmerHand(s) : 1)
/** All special pollen caught since goes off, and what that sets off in turn. Returns the pollen it brought home. */
export function goOff(s: Garden, rng: Rng, news: News[]): number {
  let pollen = 0
  for (let next = s.caught?.shift(); next; next = s.caught?.shift()) {
    const { puff: p, hand } = next
    if (p.kind === 'spark') pollen += leap(s, p, hand, rng, news)
    else if (p.kind === 'bloom') blossom(s, p, news)
    else if (p.kind === 'wave') roll(s, p, rng, news)
    else if (p.kind === 'comet') setOut(s, p, rng, news)
  }
  return pollen
}
/** Seconds a dandelion takes, out of fertile pollen, to grow, bloom and turn to seed, before it is blown apart. */
export const CLOCK_GROWS = 0.75
/** Fertile pollen is caught: a dandelion shoots up there. */
function blossom(s: Garden, at: Puff, news: News[]) {
  const far = BLOOM_FAR[rank(s, 'wide-bloom')]
  ;(s.clocks ??= []).push({ x: at.x, y: at.y, far, left: CLOCK_GROWS })
  news.push({ kind: 'bloom', x: at.x, y: at.y, far })
}
/** Its seeds fly: every puff round it becomes several, each worth as much as it was. */
function scatterSeeds(s: Garden, at: { x: number; y: number; far: number }, rng: Rng) {
  const { far } = at
  const round = s.puffs.filter((p) => (p.kind === 'flower' || p.kind === 'wild' || p.kind === 'golden' || p.kind === 'silver') && Math.hypot(p.x - at.x, p.y - at.y) < far)
  for (const p of round) for (let k = 1; k < BLOOM_INTO; k++) {
    const a = rng() * Math.PI * 2
    const q: Puff = { ...p, id: ++s.lastId, age: 0.3, x: p.x + Math.cos(a) * 0.12, y: p.y + Math.sin(a) * 0.12, vx: p.vx + Math.cos(a) * 0.22, vy: p.vy + Math.sin(a) * 0.22, sway: rng() * 6 }
    delete q.by
    if (s.puffs.length < MOST_PUFFS) s.puffs.push(q)
    else p.worth += q.worth
  }
}
/** Patches spring spreads, and a butterfly flies, a second. */
export const WAVE_SPEED = 3.2
export const COMET_SPEED = 5
/** Where a place lies in spring's cone: how far out from where it set out, and how far aside, 1 at the cone's edge. */
export function inCone(w: Pick<Wave, 'x' | 'y' | 'dx' | 'dy' | 'wide'>, px: number, py: number): { out: number; side: number } {
  const [x, y] = [px - w.x, py - w.y]
  const on = x * w.dx + y * w.dy
  if (on < -0.2) return { out: 0, side: Infinity }
  return { out: Math.hypot(x, y), side: Math.abs(y * w.dx - x * w.dy) / (0.4 + Math.max(0, on) * Math.tan((w.wide * Math.PI) / 360)) }
}
/** Whether spring passes a place as it spreads this far on. */
function washes(w: Wave, far: number, px: number, py: number): boolean {
  const { out, side } = inCone(w, px, py)
  return side <= 1 && out >= w.gone && out < w.gone + far
}
/** Spring sets out from where its pollen was caught, over the middle of the garden, so it has far to go, and spreads in a cone on out of it. */
function roll(s: Garden, at: Puff, rng: Rng, news: News[]) {
  const a = Math.atan2(SIDE / 2 - at.y, SIDE / 2 - at.x) + (rng() - 0.5) * 0.7
  const [dx, dy] = [Math.cos(a), Math.sin(a)]
  // As far as the furthest corner ahead.
  const left = Math.max(...airEdges(s).flatMap((x) => airEdges(s).map((y) => ((x - at.x) * dx + (y - at.y) * dy > 0 ? Math.hypot(x - at.x, y - at.y) : 0)))) + 0.5
  const wave: Wave = { x: at.x, y: at.y, dx, dy, gone: 0, left, wide: WAVE_WIDE[rank(s, 'wide-wave')] }
  ;(s.waves ??= []).push(wave)
  news.push({ kind: 'wave', wave: { ...wave } })
}
function setOut(s: Garden, at: Puff, rng: Rng, news: News[]) {
  for (let k = 0; k < COMET_MANY[rank(s, 'long-comet')]; k++)
    (s.comets ??= []).push({ id: ++s.lastId, x: at.x, y: at.y, way: rng() * Math.PI * 2, bend: 0, left: COMET_FLIES[rank(s, 'long-comet')], hit: [] })
  news.push({ kind: 'comet' })
}
/** A puff turns into the next colour, as far as the garden knows colours, or whoever turns it; green is the last. */
export function lift(s: Garden, p: Puff, news: News[], most = rank(s, 'colours')) {
  if (p.kind !== 'flower' && p.kind !== 'wild') return
  const hue = p.hue ?? 0
  if (hue < most) {
    p.worth *= COLOUR_TIMES[hue + 1] / COLOUR_TIMES[hue]
    p.hue = hue + 1
  } else return
  news.push({ kind: 'lift', x: p.x, y: p.y, hue: hue + 1 })
}
/** Spring spreads and butterflies fly, each lifting the pollen it passes. */
function rollOn(s: Garden, dt: number, rng: Rng, news: News[]) {
  for (const c of s.clocks ?? []) if ((c.left -= dt) <= 0) scatterSeeds(s, c, rng)
  if (s.clocks?.length) s.clocks = s.clocks.filter((c) => c.left > 0)
  for (const w of s.waves ?? []) {
    const far = Math.min(w.left, WAVE_SPEED * dt)
    for (const p of s.puffs) if (washes(w, far, p.x, p.y)) for (let k = 0; k < WAVE_LIFTS[rank(s, 'wide-wave')]; k++) lift(s, p, news)
    ;[w.gone, w.left] = [w.gone + far, w.left - far]
  }
  if (s.waves?.length) s.waves = s.waves.filter((w) => w.left > 0)
  const [lo, hi] = airEdges(s)
  for (const c of s.comets ?? []) {
    c.left -= dt
    // It veers about as it likes; close to the edge it swings back in. Its time up, it slows and flies up and away.
    c.bend = Math.max(-4, Math.min(4, c.bend + (rng() - 0.5) * 60 * dt))
    const edge = Math.min(c.x - lo, hi - c.x, c.y - lo, hi - c.y)
    const home = Math.atan2(SIDE / 2 - c.y, SIDE / 2 - c.x) - c.way
    c.way += (edge < 1 ? Math.max(-7, Math.min(7, Math.atan2(Math.sin(home), Math.cos(home)) * 6)) : c.bend) * dt
    const speed = COMET_SPEED * (0.4 + 0.6 * cometBurns(c))
    c.x += Math.cos(c.way) * speed * dt
    c.y += Math.sin(c.way) * speed * dt
    if (c.left > 0) for (const p of s.puffs) if (Math.hypot(p.x - c.x, p.y - c.y) < COMET_WIDE && !c.hit.includes(p.id)) {
      c.hit.push(p.id)
      lift(s, p, news)
    }
  }
  if (s.comets?.length) s.comets = s.comets.filter((c) => c.left > -COMET_FADES)
}
/** A spark goes off: its lightning leaps to the nearest puff, and from there on, catching each for once more than the last. */
function leap(s: Garden, spark: Puff, hand: boolean, rng: Rng, news: News[]): number {
  const hit: Puff[] = []
  let at = spark
  while (hit.length < SPARK_JUMPS[rank(s, 'spark-chain')]) {
    let [next, near]: [Puff | null, number] = [null, SPARK_FAR]
    for (const p of s.puffs) {
      const far = Math.hypot(p.x - at.x, p.y - at.y)
      if (far < near && p.kind !== 'spark' && p.kind !== 'shimmer' && p.kind !== 'bit' && !hit.includes(p)) [next, near] = [p, far]
    }
    if (!next) break
    hit.push(next)
    at = next
  }
  if (!hit.length) return 0
  const gone = new Set(hit)
  s.puffs = s.puffs.filter((p) => !gone.has(p))
  const pollen = hit.reduce((n, p, k) => n + (hand ? byHand(s, p) : worthOf(s, p)) * (k + 2), 0)
  if (hand && s.ring) s.ring.caught += hit.filter((p) => p.shines).length
  earn(s, pollen)
  for (const p of hit) taken(s, p, rng, news, hand)
  news.push({ kind: 'spark', path: [spark, ...hit].map(({ x, y }) => ({ x, y })), pollen })
  return pollen
}

// --- Time ---

/** What else happens when a puff is caught, whoever caught it. */
function taken(s: Garden, p: Puff, rng: Rng, news: News[], hand = false) {
  if ((SPECIALS as readonly string[]).includes(p.kind)) (s.caught ??= []).push({ puff: p, hand })
  const kind = p.hue ? COLOURS[p.hue - 1] : p.kind === 'flower' || p.kind === 'wild' || p.kind === 'bit' ? 'yellow' : p.kind
  if (!s.pollens.includes(kind)) s.pollens.push(kind)
  if (p.by) swell(s, s.plots.findIndex((x) => x?.id === p.by), p.n ?? 1)
  if (p.kind === 'burst') {
    // It pops into bits, each worth as much as the puff was.
    const many = BURST_BITS[rank(s, 'big-bursts')]
    news.push({ kind: 'pop', x: p.x, y: p.y })
    scatterBits(s, p.x, p.y, p.worth * natureTimes(s) * many, many, rng)
  } else if (p.kind === 'shimmer') {
    beginShimmer(s, p.x, p.y, news)
  }
}

/** What a puff from the meadow is worth: it climbs with the garden. */
export function wildWorth(s: Garden): number {
  const blooms = s.plots.filter((p) => p && p.grown >= 1).length
  return Math.max(1, (gardenRate(s) / Math.sqrt(blooms || 1)) * 1.3 * wildTimes(rank(s, 'rich-meadow')))
}

/**
 * A puff blows in from the meadow; with the scents, some are swift and some burst. What a gust brings is
 * silver: the wind's own pollen, as gold is the sun's.
 */
function blowIn(s: Garden, rng: Rng, worth: number, gust: boolean, sure?: Puff['kind']) {
  let roll = rng()
  const hit = (chance: number) => (roll -= chance) < 0
  const kind: Puff['kind'] = sure ?? (gust ? 'silver'
    : hit(BURST[rank(s, 'burst-scent')]) ? 'burst'
      : hit(SWIFT[rank(s, 'swift-scent')]) ? 'swift' : 'wild')
  const fast = kind === 'swift' ? 3.2 : gust ? 1.6 : 1
  const [from, to] = airEdges(s)
  // A shimmering puff takes its time over the garden, from its left edge to its right, through the middle rows.
  if (kind === 'shimmer')
    return release(s, { kind, x: from + 0.5, y: SIDE / 2 + (rng() - 0.5) * (to - from) * 0.5, vx: (to - from - 1) / SHIMMER_CROSSES, vy: 0, worth }, rng)
  release(s, {
    kind, x: from - MARGIN - (gust ? rng() * 1.6 : 0), y: from + 0.2 + rng() * (airWidth(s) - 0.4), vx: (0.5 + rng() * 0.3) * fast * (airWidth(s) / 7), vy: (rng() - 0.5) * 0.12,
    worth: worth * (kind === 'silver' ? silverTimes(s) : kind === 'swift' ? 4 : 1),
  }, rng)
}
export const goldTimes = (s: Garden) => GOLD_TIMES[rank(s, 'pure-gold')]
export const silverTimes = (s: Garden) => SILVER_TIMES[rank(s, 'quicksilver')]

const INCOME_OVER = 45
/** What all pollen is worth more for every new kind of bee in the hive, in the hand as in their baskets. */
export const hiveTimes = (s: Garden) => BEE_TIMES ** greatsOf(s.ranks, 'bees')
/** What all pollen but the plain yellow is worth more for every great upgrade of nature. */
export const natureTimes = (s: Garden) => NATURE_TIMES ** greatsOf(s.ranks, 'wild')
/** What a puff is worth once caught. */
export const worthOf = (s: Garden, p: Puff) => p.worth * hiveTimes(s) * (p.hue || (p.kind !== 'flower' && p.kind !== 'bit') ? natureTimes(s) : 1)
/** How many families are in bloom makes special pollen more common, once the garden is a wild one. */
const wilder = (s: Garden) => 1 + WILD_GARDEN[rank(s, 'wild-garden')] * (rank(s, 'wild-garden') ? familiesIn(s) : 0)

/** Let `dt` seconds go by (a tenth or so at a time). */
export function step(s: Garden, dt: number, rng: Rng = Math.random, news: News[] = []) {
  s.time += dt
  const double = DOUBLES[rank(s, 'full-bloom')]
  // A fuller garden puffs less often, and bigger: the pollen it gives stays the same.
  const every = PUFF_EVERY[0] * Math.max(1, s.plots.filter((p) => p && p.grown >= 1).length / CROWD)
  /** A shimmer makes everything puff twice as fast. */
  const haste = s.shimmer > 0 ? 2 : 1
  const common = wilder(s)
  shimmers(s, dt, rng, news)
  if (s.calm) s.calm = Math.max(0, s.calm - dt)
  for (const x of SPECIALS) if (s.gaps?.[x]) s.gaps[x] = Math.max(0, s.gaps[x]! - dt)
  rollOn(s, dt, rng, news)
  keepHive(s, dt, rng, news)
  const rainy = weather(s, dt, rng, news)
  usePowers(s, dt, rng, news)
  quake(s, dt, rng, news)
  flyPollinators(s, dt, rng)
  flyScouts(s, dt, rng, news)
  rollDrops(s, dt, news)
  flyOrchids(s, dt, rng, news)
  flyMasons(s, dt, rng, news)
  flyEmeralds(s, dt, rng, news)
  calls(s, dt, rng, news)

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
    p.since += dt * haste * often
    if (p.since < every) return
    p.since -= every
    const [r, c] = rowCol(at)
    const worth = ((rateOf(s, at) * every * boost) / often / (1 + double)) * (rainy ? RAIN_TIMES[rank(s, 'rain')] : 1) + (p.store ?? 0) / (1 + double)
    // As many plain puffs as it stands for: a busy flower's, and the woken ones.
    const n = (every / PUFF_EVERY[rank(s, 'busy')] + (p.stored ?? 0)) / (1 + double)
    p.store = p.stored = 0
    if (boost > 1) note(s, p.liftBy ?? 'pollinators', rateOf(s, at) * every * (boost - 1) * hiveTimes(s))
    for (let twice = rng() < double ? 2 : 1; twice > 0; twice--) {
      const special = SPECIALS.find((x) => rank(s, x) && (s.gaps?.[x] ?? 0) <= 0 && rng() < SPECIAL_SHARE[x][rank(s, x)] * common * n)
      if (special) (s.gaps ??= {})[special] = SPECIAL_GAP[special][rank(s, special)] / common
      release(s, {
        kind: special ?? 'flower', x: c + 0.3 + rng() * 0.4, y: r + 0.3, vx: 0.08 + rng() * 0.2, vy: -0.14 + rng() * 0.22,
        worth, by: p.id, n,
      }, rng)
    }
  })

  if ((s.nextWild -= dt * (haste > 1 ? 3 : 1)) <= 0) {
    const [gap, more] = rank(s, 'pollen') ? capped(WILD_EVERY[rank(s, 'sweet-scent')], WILD_LEAST) : [FIRST_WILD, 1]
    s.nextWild = gap
    blowIn(s, rng, wildWorth(s) * more, false)
  }
  if (rank(s, 'gusts') && (s.nextGust -= dt) <= 0) {
    const [gap, more] = capped(GUSTS[rank(s, 'gusts')], GUST_LEAST)
    s.nextGust = gap
    const worth = wildWorth(s) * more
    for (let k = 0; k < 14 + 3 * rank(s, 'gusts'); k++) blowIn(s, rng, worth, true)
    news.push({ kind: 'gust' })
  }
  // A seed blows in from the meadow: the first daisy's over the bare garden, and each new family's once its seeds are bought.
  if (!s.seed && s.time > 2 && !s.plots.some(Boolean)) s.seed = { x: airEdges(s)[0] - 0.4, y: SIDE / 2 - 0.3, sway: rng() * 6 }
  const due = s.seed || !s.plots.some(Boolean) || s.weather?.song !== undefined ? undefined : seedDue(s)
  if (due) s.seed = { x: airEdges(s)[0] - 0.4, y: SIDE / 2 - 0.3, sway: rng() * 6, species: due }

  const [lo, hi] = airEdges(s)
  for (const p of s.puffs) {
    p.age += dt
    // Bits settle fast; the garden's own pollen slows as it drifts out past the right or bottom edge and hangs there
    // for the bees, while wild and swift pollen sail on through. Over the top it rises on, and is soon gone.
    const out = p.x > hi || p.y > hi
    const drag = p.kind === 'bit' ? 2.2 : out && p.kind !== 'wild' && p.kind !== 'swift' && p.kind !== 'shimmer' ? 1.6 : 0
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
    if (p.kind === 'shimmer') return p.age < SHIMMER_CROSSES
    const stays = p.age < life && p.x < hi + MARGIN && p.y > lo - TOP_MARGIN && p.y < hi + MARGIN
    if (!stays) lost += worthOf(s, p)
    return stays
  })
  s.lost += (lost / dt - s.lost) * Math.min(1, dt / INCOME_OVER)

  if (s.seed) {
    // It blows in, and then circles the hive.
    const [dx, dy] = [s.seed.x - SIDE / 2, s.seed.y - SIDE / 2]
    if (Math.hypot(dx, dy) > SEED_ROUND + 0.02) s.seed.x += 0.8 * dt
    else {
      const turn = Math.atan2(dy, dx) + 0.6 * dt
      ;[s.seed.x, s.seed.y] = [SIDE / 2 + Math.cos(turn) * SEED_ROUND, SIDE / 2 + Math.sin(turn) * SEED_ROUND]
    }
  }

  let home = flyBees(s, dt, rng, news)
  const flashed = goOff(s, rng, news)
  if (flashed) note(s, 'gatherers', flashed)
  home += flashed
  s.income += (home / dt - s.income) * Math.min(1, dt / INCOME_OVER)
  note(s, 'lost', lost)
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
export const CHIME_GAP = 0.6
/** Seconds a bell's sound takes from a flower to the next one up or down its column, and out to the next column. */
const SOUND_STEP = 0.07
const SOUND_OUT = 0.14
/** The flowers in bloom of a family, by patch. */
const bloomsOf = (s: Garden, f: FamilyId) => s.plots.flatMap((p, at) => (p && p.grown >= 1 && familyOf(p.species) === f ? [at] : []))
/** The flowers of a family in bloom that have its power. */
const poweredOf = (s: Garden, f: FamilyId) => bloomsOf(s, f).filter((at) => hasPower(s.plots[at]!.species))
/** A showcase garden, or a test, holds a family's power back by setting its time very far off. */
const held = (s: Garden, f: FamilyId) => (s.powers[f] ?? 0) < -1e6
/** How often a family's power once came round, by its finest kind in bloom (see POWER_EVERY); 0 for none. */
export function powerEvery(s: Garden, f: FamilyId): number {
  const times = bloomsOf(s, f).map((at) => POWER_EVERY[f][speciesIn(f).findIndex((x) => x.id === s.plots[at]!.species)]).filter(Boolean)
  return times.length ? Math.min(...times) : 0
}
/** The families whose powers take turns on the garden's beat. */
export const turnsOf = (s: Garden) => FAMILIES.filter((f) => powerEvery(s, f.id) && !held(s, f.id)).map((f) => f.id)
/** Seconds between two beats: a family comes round once in a turn of them, and never sooner than ROUND. */
export const beatGap = (s: Garden) => Math.max(BEAT, ROUND / Math.max(1, turnsOf(s).length))
/** How hard a family's power wakes the flowers: it comes round once a turn of the beat, and a finer kind is that much stronger. */
export function strengthOf(s: Garden, f: FamilyId): number {
  const every = powerEvery(s, f)
  return every ? (beatGap(s) * Math.max(1, turnsOf(s).length)) / every : 1
}
export const famAt = (s: Garden, at: number) => {
  const id = bloom(s, at)
  return id && familyOf(id)
}

/**
 * A power reaches a flower: it gives a burst of its pollen at once and lights up. Returns the pollen it set free.
 */
function wake(s: Garden, at: number, woke: number[], rng: Rng, times = 1, bright = 1): number {
  const p = s.plots[at]
  if (!p || p.grown < 1 || woke.includes(at)) return 0
  woke.push(at)
  light(p, bright)
  if (!times) return 0
  // A boosted flower's burst is boosted too.
  const worth = rateOf(s, at) * BURST_SECONDS * times * boostOf(p)
  if (boostOf(p) > 1) note(s, p.liftBy ?? 'pollinators', (worth * (boostOf(p) - 1) * hiveTimes(s)) / boostOf(p))
  // It lights up, and what it gives goes into its next puff: a woken garden fills the air no thicker than a calm one.
  p.store = (p.store ?? 0) + worth
  p.stored = (p.stored ?? 0) + WAKE_PUFFS
  return worth
}


/** A flower and the nearest of its family, so many in all. */
export function kinOf(s: Garden, at: number, many: number): number[] {
  const f = famAt(s, at)
  const [r, c] = rowCol(at)
  const far = (i: number) => Math.hypot(rowCol(i)[0] - r, rowCol(i)[1] - c)
  return f ? poweredOf(s, f).sort((a, b) => far(a) - far(b) || a - b).slice(0, many) : []
}

/** A flower lights up, unless it still shines brighter from before. */
function light(p: Plant, bright: number) {
  if (p.woke !== undefined && (p.flash ?? 1) * (1 - p.woke) > bright) return
  ;[p.woke, p.flash] = [0, bright]
}
/** Lightning or an orchid's spark sets off a flower's power: it lights up brightest of all. */
function setOff(s: Garden, at: number, rng: Rng, news: News[], chained = false) {
  const p = s.plots[at]
  if (!p) return
  light(p, 2)
  powerAt(s, at, rng, news, chained)
}

// --- The weather ---

/**
 * Showers come and go; a sunbeam comes down on a spot of the garden and turns all the
 * pollen in its light golden while it shines; silver whirlwinds wander across, turning the pollen they touch silver.
 */
function weather(s: Garden, dt: number, rng: Rng, news: News[]): boolean {
  const w = (s.weather ??= newWeather())
  if (w.walk && (w.walk.next -= dt) <= 0) {
    w.walk.next = 4
    // What the last round left lying about is cleared, so each starts the same.
    s.puffs = []
    let n = w.walk.seed
    wander(s, w.walk.from, () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646, news)
  }
  if (w.shows && (w.shows.next -= dt) <= 0) {
    w.shows.next = w.shows.turns ? 3 : 6
    const at = (x: number, y: number) => ({ x, y }) as Puff
    // Spring from the west, right across; the others from a patch above the hive.
    if (w.shows.kind === 'wave') roll(s, at(airEdges(s)[0] + 1.2, SIDE / 2), () => 0.5, news)
    else if (w.shows.kind === 'comet') setOut(s, at(SIDE / 2, SIDE / 2 - 1), rng, news)
    else blossom(s, at(SIDE / 2 + 0.5, SIDE / 2 - 1.5), news)
    if (w.shows.turns) w.shows.kind = w.shows.kind === 'bloom' ? 'wave' : w.shows.kind === 'wave' ? 'comet' : 'bloom'
  }
  if (w.strikes !== undefined) {
    w.rain = RAIN_SECONDS / 2
    if ((w.nextBolt = (w.nextBolt ?? 1) - dt) <= 0) {
      w.nextBolt = 2
      news.push({ kind: 'bolt', at: w.strikes })
    }
    return true
  }
  if (rank(s, 'rain')) {
    if (w.rain > 0) {
      if ((w.rain -= dt) <= 0) [w.rain, w.wet] = [0, PETRICHOR]
    } else if (((w.wet = Math.max(0, (w.wet ?? 0) - dt)), (w.nextRain -= dt)) <= 0) [w.nextRain, w.rain] = [w.soon ? 4 : RAIN_EVERY[rank(s, 'rain')], RAIN_SECONDS]
  }
  // Once learned, lightning strikes a flower now and then while it rains, and wakes it: one with a
  // power uses it, and any other gives a burst of its pollen.
  const bolts = LIGHTNING[rank(s, 'lightning')]
  if (bolts && w.rain > 0 && (w.nextBolt = (w.nextBolt ?? 1) - dt) <= 0) {
    w.nextBolt = (RAIN_SECONDS / bolts) * (0.5 + rng())
    const blooms = s.plots.flatMap((p, at) => (p && p.grown >= 1 ? [at] : []))
    if (blooms.length) {
      const at = blooms[Math.floor(rng() * blooms.length)]
      news.push({ kind: 'bolt', at })
      if (hasPower(s.plots[at]!.species)) setOff(s, at, rng, news)
      else wake(s, at, [], rng, 1, 2)
    }
  }
  if (w.rain <= 0) delete w.nextBolt
  if (typeof w.sun !== 'object') delete w.sun
  if (rank(s, 'sunbeam')) {
    if (w.sun) {
      const sun = w.sun
      for (const p of s.puffs) if (Math.hypot(p.x - sun.x, p.y - sun.y) < SUN_WIDE) turn(s, p, 'golden')
      if ((sun.t -= dt) <= 0) delete w.sun
    } else if ((w.nextSun -= dt) <= 0) {
      // It comes down on a flower, by chance.
      const blooms = s.plots.flatMap((p, at) => (p && p.grown >= 1 ? [at] : []))
      const at = blooms.length ? blooms[Math.floor(rng() * blooms.length)] : HIVE
      const [r, c] = rowCol(at)
      w.nextSun = w.soon ? 3 : SUN_EVERY[rank(s, 'sunbeam')]
      w.sun = { x: c + 0.5, y: r + 0.5, t: SUN_SHINE[rank(s, 'sunbeam')] }
    }
  }
  const twisters = twistersAt(rank(s, 'gusts'))
  if (twisters || w.twisters?.length) {
    const [lo, hi] = airEdges(s)
    w.twisters ??= []
    if (twisters && (w.nextTwister = (w.nextTwister ?? 20) - dt) <= 0) {
      w.nextTwister = w.soon ? 9 : TWISTER_EVERY
      // In from the west, a little apart if there are two, and on east across the garden, wandering as it goes.
      for (let k = 0; k < twisters; k++) {
        w.twisters.push({ x: lo - 0.6 - k * 1.5, y: lo + 0.8 + rng() * (hi - lo - 0.6), vx: (hi - lo + 2) / TWISTER_SECONDS, vy: (rng() - 0.5) * 0.5, t: TWISTER_SECONDS + k * 2 })
      }
    }
    for (const tw of w.twisters) {
      tw.t -= dt
      tw.vy += (rng() - 0.5) * 2 * dt
      if (tw.y < lo + 0.6 || tw.y > hi + 0.4) tw.vy = -Math.sign(tw.y - (lo + hi + 1) / 2) * Math.abs(tw.vy)
      tw.x += tw.vx * dt
      tw.y += tw.vy * dt
      for (const p of s.puffs) {
        const [dx, dy] = [p.x - tw.x, p.y - tw.y]
        const far = Math.hypot(dx, dy)
        if (far < TWISTER_WIDE) turn(s, p, 'silver')
        // The pollen round it is caught up in its spin.
        if (far < TWISTER_WIDE * 2 && far > 0.05) {
          p.x += (-dy / far) * 1.6 * dt
          p.y += (dx / far) * 1.6 * dt
        }
      }
    }
    w.twisters = w.twisters.filter((tw) => tw.t > 0 && tw.x < hi + 2)
  }
  return w.rain > 0
}
/** Sunlight turns a puff golden, a silver whirlwind silver, whatever its colour was; one already golden or silver, special or shimmering stays as it is. */
function turn(s: Garden, p: Puff, to: 'golden' | 'silver') {
  if (p.kind === 'golden' || p.kind === 'silver' || p.kind === 'shimmer' || (SPECIALS as readonly string[]).includes(p.kind)) return
  p.worth /= COLOUR_TIMES[p.hue ?? 0]
  delete p.hue
  p.kind = to
  p.worth *= to === 'golden' ? goldTimes(s) : silverTimes(s)
}
/** An earthquake: the ground shakes, and every flower uses its power at once. */
function quake(s: Garden, dt: number, rng: Rng, news: News[]) {
  const w = (s.weather ??= newWeather())
  if (!rank(s, 'quake') || (w.nextQuake = (w.nextQuake ?? 30) - dt) > 0) return
  w.nextQuake = QUAKE_EVERY[rank(s, 'quake')]
  news.push({ kind: 'quake' })
  for (const f of FAMILIES) if (powerEvery(s, f.id)) usePower(s, f.id, rng, news)
}

/** Patches a pulse runs a second: a ring or a ray goes one patch further each beat. */
export const BEAM_SPEED = 6

/** Patches a daisy's ring swells a second. */
export const SUN_SPEED = 2

/** The first open patch and the last on the garden's side, as row or column. */
const span = (s: Garden): [number, number] => [(SIDE - widthOf(s)) / 2, (SIDE + widthOf(s)) / 2 - 1]

/** The ways a family's pulse runs out from its flower, but the daisies', whose rings go every way: tulips' rays along the diagonals, irises' square. */
const RAYS: Partial<Record<FamilyId, [number, number][]>> = {
  tulip: [[-1, -1], [-1, 1], [1, -1], [1, 1]],
  iris: [[-1, 0], [1, 0], [0, -1], [0, 1]],
}
/** How far a family's power reaches, by its spread's cells: see REACH. */
export const spreadOf = (s: Garden, f: FamilyId) => REACH[f][rank(s, `spread-${f}` as SkillId)] ?? REACH[f][0]
/** Patches a rose's petals blow a second, and a lily's streams run. */
export const PETAL_SPEED = 2.6
export const STREAM_SPEED = 4
/** Wake the flowers a power gets to, each when it gets there and as hard as how far off it is allows. */
function reaching(s: Garden, hits: { at: number; k: number; t: number }[], f: FamilyId) {
  s.glints ??= []
  // An orchid's spark shows its own way: the flowers it passes only shimmer, and the one it sets off shines.
  // When each is reached is told in beats, a pulse's patch at a time, and how hard as the times its burst is.
  const woke: number[] = []
  const delays: number[] = []
  const times: number[] = []
  const strength = strengthOf(s, f)
  for (const h of hits) {
    if (!s.plots[h.at] || woke.includes(h.at)) continue
    woke.push(h.at)
    delays.push(h.t * BEAM_SPEED)
    times.push(falloff(f, h.k))
    s.glints.push({ at: h.at, t: h.t, times: falloff(f, h.k) * strength, bright: f === 'orchid' ? 0.25 : (falloff(f, h.k) / falloff(f, 1)) ** 2 })
  }
  return { woke, delays, times }
}
/**
 * A pulse goes out from a flower: a daisy's as a round ring, slowly, a tulip's and an iris's as rays, one patch further
 * each beat, up to its reach. Every flower it gets to wakes then, the nearest hardest.
 */
export function pulse(s: Garden, f: FamilyId, from: number, news: News[] = []) {
  const reach = spreadOf(s, f)
  const [r0, c0] = rowCol(from)
  const hits: { at: number; k: number; t: number }[] = []
  const reached = (r: number, c: number, k: number) => inside(r, c) && hits.push({ at: r * SIDE + c, k, t: k / BEAM_SPEED })
  const rays = RAYS[f]
  if (rays) for (let k = 1; k <= reach; k++) for (const [dr, dc] of rays) reached(r0 + dr * k, c0 + dc * k, k)
  else
    for (let dr = -reach; dr <= reach; dr++) for (let dc = -reach; dc <= reach; dc++) {
      const far = dr * dr + dc * dc
      const k = RING_OUT.findIndex((out) => far <= out) + 1
      // The ring gets to each when it has swelled as far as it stands.
      if (far && k && k <= reach && inside(r0 + dr, c0 + dc)) hits.push({ at: (r0 + dr) * SIDE + c0 + dc, k, t: Math.sqrt(far) / SUN_SPEED })
    }
  // The nearest first.
  hits.sort((a, b) => a.t - b.t)
  news.push({ kind: 'power', family: f, from, reach, ...reaching(s, hits, f) })
}
/** A rose's petals blow east along its row, and from the second patch on spread to the rows either side. */
function petals(s: Garden, from: number, news: News[]) {
  const reach = spreadOf(s, 'rose')
  const [r0, c0] = rowCol(from)
  const hits: { at: number; k: number; t: number }[] = []
  for (let k = 1; k <= reach; k++)
    for (const dr of k > 1 ? [0, -1, 1] : [0]) if (inside(r0 + dr, c0 + k)) hits.push({ at: (r0 + dr) * SIDE + c0 + k, k, t: k / PETAL_SPEED })
  news.push({ kind: 'power', family: 'rose', from, reach, ...reaching(s, hits, 'rose') })
}
/** The way water runs from one patch to another, a patch at a time, as straight as it can; the same way there as back. */
export function streamWay(from: number, to: number): number[] {
  const [a, b] = [Math.min(from, to), Math.max(from, to)]
  let [r, c] = rowCol(a)
  const [r1, c1] = rowCol(b)
  const [down, over] = [Math.abs(r1 - r), Math.abs(c1 - c)]
  const way = [a]
  for (let i = 0, j = 0; i + j < down + over; ) {
    if (j >= over || (i < down && (i + 0.5) * over < (j + 0.5) * down)) [i, r] = [i + 1, r + Math.sign(r1 - r)]
    else [j, c] = [j + 1, c + Math.sign(c1 - c)]
    way.push(r * SIDE + c)
  }
  return from === a ? way : way.reverse()
}
/** The lilies a lily's streams run to: the nearest in bloom, by the patches the water has to cross. */
export function streamsTo(s: Garden, from: number): number[] {
  const [r, c] = rowCol(from)
  const far = (at: number) => {
    const [y, x] = rowCol(at)
    // Of two as many patches off, the one closer as the crow flies.
    return Math.abs(y - r) + Math.abs(x - c) + Math.hypot(y - r, x - c) / 100
  }
  return bloomsOf(s, 'lily').filter((at) => at !== from).sort((a, b) => far(a) - far(b) || a - b).slice(0, spreadOf(s, 'lily'))
}
/** A lily's streams: water runs to the nearest lilies, waking every flower on its way; the lilies it runs to only light up. */
function streams(s: Garden, from: number, news: News[]) {
  const ends = streamsTo(s, from)
  if (!ends.length) return
  const waters = ends.map((to) => streamWay(from, to))
  const hits = waters.flatMap((way) => way.flatMap((at, k) => (k && !ends.includes(at) ? [{ at, k: 1, t: k / STREAM_SPEED }] : []))).sort((a, b) => a.t - b.t)
  const reached = reaching(s, hits, 'lily')
  for (const way of waters) s.glints!.push({ at: way.at(-1)!, t: (way.length - 1) / STREAM_SPEED, times: 0 })
  news.push({ kind: 'power', family: 'lily', from, waters, ...reached })
}

/** A family uses its power, once. Returns the pollen it set free. */
export function usePower(s: Garden, f: FamilyId, rng: Rng, news: News[]): number {
  if (f === 'bell') {
    // The bells' song: it plays the garden's columns with bells from east to west, a beat each. The bells of a column
    // ring one chord together, picked by the row of the lowest; so where the bells stand makes the song.
    const [lo, hi] = span(s)
    s.chimes = Array.from({ length: hi - lo + 1 }, (_, k) => hi - k).filter((c) => bloomsOf(s, 'bell').some((at) => at % SIDE === c))
    return 0
  }
  for (const at of poweredOf(s, f)) powerAt(s, at, rng, news)
  return 0
}

/**
 * One flower uses its family's power: a pulse, petals, streams, an orchid's sparks; a bell rings its column's chord.
 * An orchid's spark set off by another orchid's (`chained`) only wanders, and sets off no other orchid.
 */
export function powerAt(s: Garden, at: number, rng: Rng, news: News[], chained = false): number {
  const f = famAt(s, at)
  if (!f) return 0
  if (f === 'daisy' || f === 'tulip' || f === 'iris') pulse(s, f, at, news)
  else if (f === 'orchid') wander(s, at, rng, news, chained)
  else if (f === 'rose') petals(s, at, news)
  else if (f === 'lily') streams(s, at, news)
  else if (!s.chimes.includes(at % SIDE)) s.chimes.push(at % SIDE)
  return 0
}

/** How many patches an orchid's sparks wander, how many go off at once, and how likely one is to split at a step. */
export const walkOf = (s: Garden) => spreadOf(s, 'orchid')
export const sparksOf = (s: Garden) => SPARKS[rank(s, 'sparks-orchid')]
export const splitOf = (s: Garden) => SPLIT[rank(s, 'split-orchid')]
/**
 * An orchid's sparks: they go off each a different way, then wander a patch a beat, up, down, left or right by chance
 * (never straight back), waking every flower they pass. Now and then one splits in two. A spark that would step off
 * the garden stops at its edge; where each it sent off stops, the flower there uses its own power.
 */
export function wander(s: Garden, from: number, rng: Rng, news: News[] = [], chained = false) {
  const [lo, hi] = span(s)
  const WAYS: [number, number][] = [[-1, 0], [1, 0], [0, -1], [0, 1]]
  const firsts = [...WAYS].sort(() => rng() - 0.5).slice(0, sparksOf(s))
  type Spark = { r: number; c: number; way?: [number, number]; back?: [number, number]; left: number; path: number[]; t0: number; split?: boolean }
  const [r0, c0] = rowCol(from)
  const queue: Spark[] = firsts.map((way) => ({ r: r0, c: c0, way, left: walkOf(s), path: [from], t0: 0 }))
  const done: Spark[] = []
  let made = queue.length
  while (queue.length) {
    const sp = queue.shift()!
    while (sp.left > 0) {
      const way = sp.way ?? WAYS.filter(([dr, dc]) => !(sp.back && dr === sp.back[0] && dc === sp.back[1]))[Math.floor(rng() * 3)]
      sp.way = undefined
      const [r, c] = [sp.r + way[0], sp.c + way[1]]
      if (r < lo || r > hi || c < lo || c > hi) break
      ;[sp.r, sp.c, sp.back, sp.left] = [r, c, [-way[0], -way[1]], sp.left - 1]
      sp.path.push(r * SIDE + c)
      if (sp.left > 0 && made < MOST_SPARKS && rng() < splitOf(s)) {
        made++
        queue.push({ r, c, back: sp.back, left: sp.left, path: [r * SIDE + c], t0: sp.t0 + sp.path.length - 1, split: true })
      }
    }
    done.push(sp)
  }
  const hits = done.flatMap((sp) => sp.path.slice(1).map((at, k) => ({ at, k: 1, t: (sp.t0 + k + 1) / BEAM_SPEED })))
  const { woke, delays } = reaching(s, hits, 'orchid')
  // Where each spark it sent off stops, the flower there uses its power; a spark split off another only wakes.
  for (const sp of done) {
    if (sp.split) continue
    const end = sp.path.at(-1)!
    const there = famAt(s, end)
    if (end === from || sp.path.length < 2 || !there || !hasPower(s.plots[end]!.species) || (there === 'orchid' && chained)) continue
    s.glints!.push({ at: end, t: (sp.t0 + sp.path.length - 1) / BEAM_SPEED + 0.05, power: true, chained: there === 'orchid', knock: true })
  }
  news.push({ kind: 'power', family: 'orchid', from, woke, delays, paths: done.map((sp) => ({ path: sp.path, t0: sp.t0 })) })
}

/** Each family's power comes round in its time; the bells of a round ring one by one. */
function usePowers(s: Garden, dt: number, rng: Rng, news: News[]) {
  const w = s.weather
  if (!rank(s, 'pollen') && !w?.walk && w?.song === undefined) return
  if (w?.song !== undefined && !s.chimes.length && (w.song -= dt) <= 0) {
    w.song = 2.5
    usePower(s, 'bell', rng, news)
  }
  for (const f of FAMILIES) if (!powerEvery(s, f.id)) s.powers[f.id] = 0
  // The garden's beat: now and then one family's flowers all use their power together, the families in turn, and in
  // between the garden is calm. Finer kinds make a family's moment stronger, never more often.
  const turns = turnsOf(s)
  if (!turns.length) s.beat = beatGap(s)
  else if ((s.beat = (s.beat ?? beatGap(s)) - dt) <= 0) {
    s.beat += beatGap(s)
    s.beatOf = turns[(turns.indexOf(s.beatOf as FamilyId) + 1) % turns.length]
    s.knocks = 0
    usePower(s, s.beatOf, rng, news)
  }
  if (s.glints?.length) {
    for (const g of s.glints) g.t -= dt
    const due = s.glints.filter((g) => g.t <= 0)
    s.glints = s.glints.filter((g) => g.t > 0)
    for (const g of due) {
      // Only so many sparks a beat set off another flower's power; the rest make it shine.
      if (g.power && g.knock && (s.knocks = (s.knocks ?? 0) + 1) > KNOCKS) wake(s, g.at, [], rng, 1, 2)
      else if (g.power) setOff(s, g.at, rng, news, g.chained)
      else wake(s, g.at, [], rng, g.times ?? 1, g.bright ?? 1)
    }
  }
  s.chimeIn = (s.chimeIn ?? 0) - dt
  while (s.chimes.length && s.chimeIn <= 0) {
    s.chimeIn += CHIME_GAP
    const c = s.chimes.shift()!
    // The bells of the column ring their chord together and wake the flowers of the column, as hard again for every
    // bell; with an echo the chord rings on into the columns either side, softer further off.
    const bells = Array.from({ length: SIDE }, (_, r) => r * SIDE + c).filter((at) => famAt(s, at) === 'bell')
    // The sound runs from each bell up and down its column and then out to the sides, and wakes each flower as it gets there.
    const woke: number[] = []
    const delays: number[] = []
    const echo = spreadOf(s, 'bell')
    if (bells.length)
      for (let d = -echo; d <= echo; d++)
        for (let r = 0; r < SIDE; r++) {
          const at = r * SIDE + c + d
          if (!inside(r, c + d) || bells.includes(at) || !(s.plots[at]!?.grown >= 1)) continue
          const [far, soft] = [Math.min(...bells.map((b) => Math.abs(Math.floor(b / SIDE) - r))), falloff('bell', Math.abs(d) + 1)]
          const t = far * SOUND_STEP + Math.abs(d) * SOUND_OUT
          woke.push(at)
          delays.push(t)
          ;(s.glints ??= []).push({ at, t, times: bells.length * soft * strengthOf(s, 'bell'), bright: (soft / falloff('bell', 1)) ** 2 })
        }
    bells.forEach((at, k) => news.push({ kind: 'power', family: 'bell', from: at, woke: k ? [] : woke, ...(k ? {} : { delays, chord: bells.map((b) => Math.floor(b / SIDE)) }) }))
  }
  if (!s.chimes.length) s.chimeIn = Math.max(0, s.chimeIn)
  // No pollen in the way of the song.
  if (w?.song !== undefined) s.puffs = []
}

/** The hive's door, where bees leave from and come home to. */
export const DOOR = { x: SIDE / 2, y: SIDE / 2 + 0.15 }
/** Seconds at least between two flowers the queen sets off as she flies. */
const QUEEN_LIGHTS = 8
/** Plain puffs a woken flower once gave, which its bud swells by. */
const WAKE_PUFFS = 2
/** Bits a bud bursts into at most. */
const POP_BITS = 4

// --- The queen ---

/** How many bees of a kind the hive keeps: as many as the honeycomb has bought. */
export const beesOf = (s: Garden, role: 'gatherers' | 'pollinators' | 'scouts' | 'orchid-bees' | 'mason-bees' | 'emerald-bees') => rank(s, role)
/** Night bees gather by day: they are the last of the gatherers. */
export const nightHands = (s: Garden) => NIGHT_BY_DAY * rank(s, 'night-bees')
/** The kinds of bee in the hive besides honeybees. */
const otherBees = (s: Garden) => Object.values(BEE_SKILL).filter((id) => id !== 'gatherers' && rank(s, id)).length
/** How fast the honeybees fly. */
/** How far round a honeybee pollen leaps to her coat, in patches. */
export const honeyReach = (s: Garden) => beeReach(rank(s, 'wings')) + (rank(s, 'wide-sweep') ? SWEEP_REACH : 0) + WAGGLE * rank(s, 'waggle') * otherBees(s)
/** Patches a second pollen within her reach drifts to her. */
const LEAPS = 2.5
export const queenOf = (s: Garden): Queen | undefined => (rank(s, 'queen') ? (s.queen ??= {}) : undefined)

/** Where a new bee comes from: out of the meadow on the left. */
export const fromLeft = (s: Garden, rng: Rng) => ({ x: airEdges(s)[0] - 0.7, y: DOOR.y + (rng() - 0.5) * 2 })
/** While the honeycomb covers the garden, new bees wait so that they are seen coming, though not for ever. */
export const gate = { shut: false, waited: 0 }
const GATE_WAITS = 30
/** A list of bees grows, or shrinks, to as many as there should be. */
function fit<T>(bees: T[], many: number, make: () => T) {
  if (!gate.shut || gate.waited > GATE_WAITS) while (bees.length < many) bees.push(make())
  bees.splice(many)
}
/** The hive: every bee bought flies in from the left, and the queen, once she is home, flies on and on. */
function keepHive(s: Garden, dt: number, rng: Rng, news: News[]) {
  gate.waited = gate.shut ? gate.waited + dt : 0
  fit(s.bees, beesOf(s, 'gatherers') + nightHands(s), () => ({ ...fromLeft(s, rng), full: 0, load: 0, to: 0, rest: rng() * 1.5, left: false }))
  fit(s.pollinators, beesOf(s, 'pollinators'), () => ({ ...fromLeft(s, rng), at: -1, last: -1, sits: 0, rest: rng() * 1.5, left: false }))
  fit(s.scouts, beesOf(s, 'scouts'), (): Scout => ({ ...fromLeft(s, rng), doing: 'in', t: 0, tx: 0, ty: 0, left: false }))
  fit(s.orchids, beesOf(s, 'orchid-bees'), () => newCaller(s, rng))
  fit(s.masons, beesOf(s, 'mason-bees'), () => newCaller(s, rng))
  fit(s.emeralds, beesOf(s, 'emerald-bees'), () => newEmerald(s, rng))
  const q = queenOf(s)
  if (!q) return
  if (q.comes) {
    if (gate.shut && gate.waited <= GATE_WAITS) return
    delete q.comes
    q.flight = { t: -COMES, from: -COMES, x: -1, y: SIDE / 2, left: false, over: -1 }
  }
  q.flight ??= { t: 0, x: SIDE / 2, y: SIDE / 2, left: false, over: -1 }
  fly(s, q, dt, rng, news)
}

/**
 * A moment of the queen's flight: the flower she comes over uses its power and blooms richer, and the swarm behind her
 * catches the pollen it flies through, but for what only the hand can catch.
 */
function fly(s: Garden, q: Queen, dt: number, rng: Rng, news: News[]) {
  const f = q.flight!
  f.t += dt
  f.lit = Math.max(0, (f.lit ?? 0) - dt)
  const wide = widthOf(s)
  const at = queenAt(f.t, wide)
  const [x, y] = [SIDE / 2 + at.x, SIDE / 2 + at.y]
  if (Math.abs(x - f.x) > 0.001) f.left = x < f.x
  ;[f.x, f.y] = [x, y]
  const over = x < 0 ? -1 : Math.floor(y) * SIDE + Math.floor(x)
  if (over !== f.over) {
    f.over = over
    const p = s.plots[over]
    if (p && p.grown >= 1) {
      p.lift = Math.max((p.glow ?? 0) > 0 ? (p.lift ?? 0) : 0, NUPTIAL_LIFT)
      p.liftBy = 'queen'
      p.glow = Math.max(p.glow ?? 0, NUPTIAL_LASTS)
      // Now and then a flower she passes uses its power: no more often than the beat would have it.
      if (hasPower(p.species) && !f.lit) {
        f.lit = QUEEN_LIGHTS
        powerAt(s, over, rng, news)
      }
    }
  }
  // The swarm, as a string of points along the way she came.
  const trail: { x: number; y: number }[] = []
  for (let d = 0.2; d < Math.min(SWARM_LONG, f.t); d += 0.2) trail.push(queenAt(f.t - d, wide))
  const met = s.puffs.filter((p) => p.age > 0.8 && forBees(p) && trail.some((b) => Math.hypot(SIDE / 2 + b.x - p.x, SIDE / 2 + b.y - p.y) < 0.4))
  if (!met.length) return
  const ids = new Set(met.map((p) => p.id))
  s.puffs = s.puffs.filter((p) => !ids.has(p.id))
  const pollen = met.reduce((n, p) => n + worthOf(s, p), 0)
  earn(s, pollen)
  note(s, 'queen', pollen)
  for (const p of met) taken(s, p, rng, news)
}

/** A stretch of `go` patches towards a place; true once there. */
export function flyTo(b: { x: number; y: number; left: boolean }, x: number, y: number, go: number): boolean {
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
    raise(s, s.plots[b.at], DRINK[rank(s, 'deep-drink')] - 1, dt)
    // Once her buzz is over she flies on, however long she meant to sit.
    if (b.buzzing !== undefined && (b.buzzing -= dt) <= 0) b.sits = 0
    if (b.sits <= 0) {
      ;[b.last, b.at, b.sits, b.buzzed] = [b.at, -1, 0, 0]
      delete b.buzzing
    }
  })
}
/**
 * A click on a bumblebee as she sits: she buzzes, the way bumblebees shake pollen loose by trembling their wings. Her buzz
 * lasts BUZZ_WINDOW seconds, and every click in it wakes her flower, which gives some of its pollen at once; with the buzz
 * cells, every so many clicks it uses its power too. Then she flies on.
 */
export function buzz(s: Garden, x: number, y: number, rng: Rng = Math.random, news: News[] = []): boolean {
  const b = s.pollinators.find((o) => o.at >= 0 && o.sits > 0 && o.rest <= 0 && Math.hypot(o.x - x, o.y - y) < BUZZ_REACH)
  const p = b && s.plots[b.at]
  if (!b || !p || p.grown < 1) return false
  b.buzzing ??= BUZZ_WINDOW
  b.buzzed = (b.buzzed ?? 0) + 1
  const pollen = rateOf(s, b.at) * BUZZ_SECONDS * boostOf(p) * hiveTimes(s)
  earn(s, pollen)
  note(s, 'pollinators', pollen)
  light(p, 1)
  const every = BUZZ_POWER[Math.max(rank(s, 'buzz'), rank(s, 'deep-buzz'))]
  const power = !!every && b.buzzed % every === 0 && hasPower(p.species)
  if (power) setOff(s, b.at, rng, news)
  news.push({ kind: 'buzzed', x: b.x, y: b.y, at: b.at, pollen, power })
  return true
}
/** Boost a flower from now until its dust is gone; a stronger boost it already has stays. */
function raise(s: Garden, p: Plant | null, lift: number, dt: number) {
  if (!p || p.grown < 1 || ((p.glow ?? 0) > 0 && (p.lift ?? 0) > lift)) return
  p.lift = lift
  p.liftBy = 'pollinators'
  p.glow = dt * 1.5
}

/** How far from the hive's door a scout circles with its gift, across and up and down. */
const RING = { x: 1.05, y: 0.6 }
/** Where a circling scout is, `t` of the way round. */
export const ringAt = (t: number) => ({ x: DOOR.x + Math.cos(t) * RING.x, y: DOOR.y - 0.3 + Math.sin(t) * RING.y })

/** How fast a carpenter bee's great hum runs out over the garden, in patches a second, and how long it lasts. */
export const HUM_SPEED = 3.6
export const HUM_SECONDS = 3.4
function flyScouts(s: Garden, dt: number, rng: Rng, news: News[]) {
  const go = 1.5 * dt
  const [lo] = airEdges(s)
  for (const [k, b] of s.scouts.entries()) {
    if (b.doing === 'call') {
      weave(s, b, dt, rng)
      continue
    }
    if (b.doing === 'wait') {
      ask(s, 'carpenter', k, rng, news)
      continue
    }
    if (b.doing === 'buzz') {
      // The flowers the hum comes by let go of their pollen, all of them at a full one.
      const was = b.circled ?? 0
      b.circled = was + dt
      const blooms = s.plots.flatMap((p, at) => (p && p.grown >= 1 ? [at] : []))
      for (const at of blooms) {
        const [r, c] = rowCol(at)
        const far = Math.hypot(c + 0.5 - b.x, r + 0.4 - b.y) / HUM_SPEED
        const many = Math.max(0.2, Math.min(1, b.share ?? 1))
        if (far >= was && far < b.circled && rng() < many) drop(s, c + 0.5, r + 0.4, (b.gives ?? 0) / blooms.length / many, 1, rng)
      }
      if (b.circled >= HUM_SECONDS) [b.doing, b.t, b.circled, b.way] = ['in', 0, 0, undefined]
      continue
    }
    if (b.doing === 'in') {
      if (flyTo(b, DOOR.x, DOOR.y, go)) [b.doing, b.t] = ['home', 1 + rng() * 4]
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
      }
    } else {
      // Back, to its place by the hive (a dance or a shower from an older save is a way back too).
      if (b.doing !== 'back') [b.doing, b.t] = ['back', rng() * Math.PI * 2]
      const at = callPlace(b.t)
      if (flyTo(b, at.x, at.y, go)) b.doing = 'wait'
    }
  }
}
/** Seconds what a carpenter bee dropped lies there for the hand, before it sets out for the hive by itself; and before the hand can catch it. */
const DROP_LIES = 5
export const DROP_LANDS = 0.5
/**
 * Pollen a carpenter bee shakes loose, in so many clumps. It is kept apart from the rest: were it left to the gatherers,
 * it would raise the income it is measured by.
 */
export function drop(s: Garden, x: number, y: number, pollen: number, many: number, rng: Rng) {
  for (let k = 0; k < many; k++) {
    const a = ((k + rng()) / many) * Math.PI * 2
    const fast = many > 1 ? 1.2 + rng() * 1.8 : 0.6
    ;(s.drops ??= []).push({ x, y, vx: Math.cos(a) * fast, vy: Math.sin(a) * fast, age: 0, lies: DROP_LIES + rng() * 1.5, worth: pollen / many, left: false })
  }
}
/** Golden puffs she shakes loose as well. */
export function shakeGold(s: Garden, x: number, y: number, many: number, rng: Rng) {
  for (let k = 0; k < many; k++) {
    const a = rng() * Math.PI * 2
    release(s, { kind: 'golden', x, y, vx: Math.cos(a) * 0.5, vy: Math.sin(a) * 0.5, worth: wildWorth(s) * goldTimes(s) }, rng)
  }
}
/** Dropped pollen comes to rest, lies a while, and then streams home to the hive, faster and faster. */
function rollDrops(s: Garden, dt: number, news: News[]) {
  if (!s.drops?.length) return
  const [lo, hi] = airEdges(s)
  let home = 0
  s.drops = s.drops.filter((d) => {
    d.age += dt
    if (d.age > d.lies) {
      if (!flyTo(d, DOOR.x, DOOR.y, (1 + 6 * (d.age - d.lies)) * dt)) return true
      home += d.worth
      return false
    }
    const slows = Math.max(0, 1 - 3 * dt)
    ;[d.vx, d.vy] = [d.vx * slows, d.vy * slows]
    d.x = Math.max(lo + 0.1, Math.min(hi - 0.1, d.x + d.vx * dt))
    d.y = Math.max(lo + 0.1, Math.min(hi - 0.1, d.y + d.vy * dt))
    return true
  })
  if (!home) return
  note(s, 'scouts', home)
  pay(s, home)
  news.push({ kind: 'home', pollen: home })
}
/** The hand catches what was dropped near a point. */
function catchDrops(s: Garden, x: number, y: number, reach: number): Drop[] {
  const caught = s.drops?.filter((d) => d.age > DROP_LANDS && Math.hypot(d.x - x, d.y - y) < reach) ?? []
  if (!caught.length) return caught
  s.drops = s.drops!.filter((d) => !caught.includes(d))
  const pollen = caught.reduce((n, d) => n + d.worth, 0)
  note(s, 'scouts', pollen)
  pay(s, pollen)
  return caught
}
/** What a carpenter bee's full hum is worth: so many seconds of what the bees bring home. */
export const giftOf = (s: Garden) => Math.max(s.income, gardenRate(s) * hiveTimes(s)) * GIFT[rank(s, 'scout-dance')]
/** Whether the bees go after a puff: not while it is new, and a shimmering one is the hand's alone. */
const forBees = (p: Puff) => p.age >= 0.6 && p.kind !== 'shimmer'
/** The gatherers: out to the nearest puff nobody else is after, the best kinds first, and home when the basket is full. */
function flyBees(s: Garden, dt: number, rng: Rng, news: News[]): number {
  const speed = HONEY_SPEED
  const basket = basketOf(rank(s, 'baskets'))
  const reach = honeyReach(s)
  const [lo, hi] = airEdges(s)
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
        if (wanted.has(p.id) || gone.has(p.id) || !forBees(p) || p.x < lo - 0.3 || p.y < lo - MARGIN || p.x > hi + MARGIN || p.y > hi + MARGIN) continue
        const pull = (p.kind === 'flower' || p.kind === 'wild' || p.kind === 'bit' || p.kind === 'silver' || p.kind === 'swift' ? 1 : 4) / (0.6 + Math.hypot(p.x - b.x, p.y - b.y))
        if (pull > best) {
          best = pull
          goal = p
        }
      }
      if (goal) wanted.add(goal.id)
    }
    b.to = goal?.id ?? 0
    const take = (p: Puff) => {
      b.full++
      b.load += worthOf(s, p)
      gone.add(p.id)
      taken(s, p, rng, news)
    }
    // Pollen round her leaps to her coat as she flies, as much as her basket still holds.
    if (b.full < basket)
      for (const p of s.puffs) {
        if (b.full >= basket) break
        if (gone.has(p.id) || !forBees(p)) continue
        const far = Math.hypot(p.x - b.x, p.y - b.y)
        if (far > reach) continue
        if (far < 0.15) take(p)
        else {
          const k = Math.min(1, (LEAPS * dt) / far)
          p.x += (b.x - p.x) * k
          p.y += (b.y - p.y) * k
        }
      }
    if (goal && gone.has(goal.id)) {
      b.to = 0
      continue
    }
    if (goal) {
      if (!fly(b, goal.x, goal.y)) continue
      b.to = 0
      if (b.full < basket) take(goal)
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
  // What a carpenter bee dropped is home by then.
  const got = s.income * t + (s.drops ?? []).reduce((n, d) => n + d.worth, 0)
  earn(s, got)
  const all = gardenRate(s) * hiveTimes(s)
  const share = all ? Math.min(1, s.income / all) : 0
  s.plots.forEach((p, at) => {
    if (!p) return
    if (p.grown >= 1) swell(s, at, (share * t) / PUFF_EVERY[rank(s, 'busy')])
    p.grown = Math.min(1, p.grown + t / growSeconds(p.species))
  })
  s.puffs = []
  delete s.drops
  const q = queenOf(s)
  if (q) q.flight = undefined
  delete s.call
  delete s.bouquet
  delete s.night
  return got
}
