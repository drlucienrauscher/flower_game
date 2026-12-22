// The rules of the garden, with no drawing in them: flowers throw pollen into the air, gatherer bees and
// the player catch it, and what is caught from a flower swells its bud. Plain data and plain functions; chance
// is passed in as `rng`. Places are in patches: the garden is SIDE wide, (0, 0) its top left corner.
import { FAMILIES, SPECIES, familyOf, hasPower, species, speciesIn, type FamilyId, type SpeciesId } from './species'
import {
  BUD_POP, BURST, BURST_BITS, CELLS, DOUBLES, GIFT, FINDS, COMES, LOOP, SWARM_LONG, pricePaid, queenAt, DRINK, FIRST_WILD, GOLD_TIMES, BUD_HUES, GUST_PUFFS,
  RAIN_TIMES, RAIN_SECONDS, SUN_SHINE, SUN_WIDE, BEAMS, BEAM_AFTER, LANDS,
  LINGER, PUFF_EVERY, REST, BUD_WAIT, HAND_REACH, REACH, RING_OUT, SPARKS, SPLIT, MOST_SPARKS, falloff, COLOURS, COLOUR_TIMES, colourShares,
  type Special, SPECIALS, SPECIAL_SHARE, SPECIAL_GAP, BLOOM_FAR, BLOOM_SEEDS, WAVE_PUFFS, WAVE_WIDE, GILD_FAR, GILD_PUFFS, SKY_EVERY, FIRST_SKY, SNOW_STILL, MELT_WAKE, SNOWFLAKES, SNOW_LONGER, SNOW_COVERS, MELT_SECONDS,
  BUZZ_WINDOWS, BUZZ_WAKE,
  SPARK_FAR, SPARK_JUMPS, SCARLET_TIMES, SILVER_TIMES, EDDIES, EDDY_REACH, LIGHTNING, DARK_TIMES, SHIMMER_STEP, SHIMMER_HAND, SHIMMER_WAKE, SHIMMER_SECONDS, BEATS, BEAT_WORTH, RESTS, TURN, ROUND, KNOCKS, capped, GUST_LEAST, WILD_LEAST, CROWD, HONEY_SPEED, beeReach, SWEEP_REACH,
  EMERALD_POLISH, GEM_SHARE, SHIMMER_CROSSES, SHIMMER_FADES, SOIL_TIMES, VISIT, BURST_SECONDS, POWER_EVERY, SWIFT, WILD_EVERY, BUZZ_SECONDS, BUZZ_REST, BUZZ_REACH, BUZZ_POWER, basketOf, budTimes, cell,
  isLearned, levelOf, waitsFor, wildTimes, type Cell, type Ranks, type SkillId, ALL_GREATS, BEE_TIMES, BEE_SKILL,
  FAMILY_STEP, KIND_TIMES, NATURE_TIMES, NIGHT_GLOW, PETRICHOR, WAGGLE, WILD_GARDEN, greatsOf, priceOf,
} from './skills'
import { suits, type Families } from './layout'
import { ask, calls, over, playing, weave, roam, isIn, flyEmeralds, flyMasons, flyNight, flyOrchids, newCaller, newEmerald, nightBees, nightFalls, type Call, type Caller, type CallerKind, type Roamer, type Drag, type Emerald, type Night, type Circles } from './callers'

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
/** And so many more if they are silver or dark: the seeds of a dandelion all find a place, and all the night gives. */
const SILVER_ROOM = 70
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
  /** Seconds an emerald bee's charge still lasts, and how many colours finer it makes its pollen. */
  charged?: number
  charge?: number
  /** How much more it gives for a pollinator's visit, and the seconds that still lasts. */
  lift?: number
  /** Who boosted it: a pollinator, or the queen on her nuptial flight. */
  liftBy?: 'pollinators' | 'queen'
  glow?: number
  /** Seconds since a power last woke it, for the field to show. */
  woke?: number
  /** How bright it lit up then: a far, faint wake barely shows; above 1, lightning or an orchid's spark set off its power. */
  flash?: number
  /** When it last used its power on the garden's beat, by the garden's time. */
  went?: number
  /** Pollen woken in it since its last puff, which goes into the next, and how many plain puffs that stands for. */
  store?: number
  stored?: number
}

/** Pollen that lies in the garden, golden from a carpenter bee or dark from the night: where it is and goes, how old it is, when it glints, and what it is worth as it is. It lies there until the hand or a honeybee comes for it. */
export interface Drop {
  id?: number
  /** What the night left behind: the dark puff it was. */
  puff?: Puff
  x: number
  y: number
  vx: number
  vy: number
  age: number
  sway: number
  worth: number
}

export interface Puff {
  id: number
  kind: 'flower' | 'wild' | 'golden' | 'silver' | 'dark' | 'scarlet' | 'swift' | 'burst' | 'shimmer' | Special | 'bit' | 'flake'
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
  /** Thrown out of a snow crystal: it flies out fast and slows to a stop. */
  thrown?: true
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
  /** What the pollen in it is worth that lay in the garden: it counts for itself, not for what the bees bring in. */
  gold?: number
  dark?: number
  /** The puff it is after, or 0. */
  to: number
  /** Seconds left in the hive. */
  rest: number
  left: boolean
}

/** A bee that sits on flowers so they give more. */
export interface Pollinator {
  /** In the hive for the snow: seconds until she comes out once it melts. */
  home?: number
  x: number
  y: number
  /** The patch it flies to or sits on, or -1 on its way home; and the one it sat on last. */
  at: number
  last: number
  /** Seconds it still sits there, 0 in the air; and seconds left in the hive. */
  sits: number
  rest: number
  left: boolean
  /** It is her turn, and she sits there to be clicked. */
  doing?: 'call'
  /** Seconds after her buzz in which a click is still hers. */
  after?: number
}

/** A carpenter bee: it flies about the garden, and on its turn hums ahead of the cursor, where every click on it shakes pollen loose. */
export interface Scout {
  /** In the hive for the snow: seconds until she comes out once it melts. */
  home?: number
  x: number
  y: number
  /** About the garden, humming ahead of the cursor to be clicked, or letting go of its great hum. */
  doing: 'fly' | 'call' | 'buzz'
  left: boolean
  /** Which way it goes, and how that bends; the flower it makes for, the seconds it still sits on one, and those until it looks for the next. */
  way?: number
  bend?: number
  to?: number
  sits?: number
  calm?: number
  /** Seconds its great hum has run, and the share of a full one it is. */
  circled?: number
  share?: number
  /** And the pollen in it. */
  gives?: number
}

/** The queen, once she has come: always out among the flowers. */
export interface Queen {
  /** How many seconds she has flown, where she is, the patch she set off last, the seconds before the start she came in from, and the seconds till she may set off another flower's power; in the snow, when on her way she is home, and how much she hurries. */
  flight?: { t: number; x: number; y: number; left: boolean; over: number; from?: number; lit?: number; home?: number; haste?: number }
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
  /** How much louder than by themselves the bells of a column ring when it is the turn of one of them. */
  loud?: Record<number, number>
  chimeIn?: number
  /** Flowers light is on its way to: each wakes when its seconds run out. */
  glints?: { at: number; t: number; times?: number; bright?: number; power?: boolean; chained?: boolean; knock?: boolean }[]
  /** The garden's beat: seconds to the next, the family of the flower whose turn was last, and the powers its sparks have set off since. */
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
  /** The bee that calls just now. */
  call?: Call
  /** An orchid bee's song: which bee sings, the flowers it is on, its notes by their place among those, how many she has sung, how many are played after her, the seconds since the start, and those left for the next click. */
  song?: { k: number; kin: number[]; notes: number[]; heard: number; next: number; t: number; wait: number }
  /** How many notes the next one has. */
  songLong?: number
  /** The circles drawn round a mason bee, and an emerald bee's flight, while they are played. */
  circles?: Circles
  drag?: Drag
  /** The night bee, who comes by day now and then to be clicked. */
  nightBee?: Caller
  /** The column the bells' song rang last. */
  bellAt?: number
  /** The bees' common clock: seconds until the next bee's turn, the kind whose turn it is until she calls, and how near each is to her turn. */
  quiet?: number
  /** Seconds until all the last game set off has died away. */
  ending?: number
  due?: CallerKind
  turns?: Partial<Record<CallerKind, number>>
  /** The night bees' game, while the garden shimmers; and the most ever caught in one. */
  night?: Night
  nightBest?: number
  queen?: Queen
  nextWild: number
  nextGust: number
  /** Rain and sun: a shower's seconds left, and the sunbeam's place as it crosses the garden. */
  weather?: Weather
  /** Seconds of night left: flowers puff twice as fast, and their pollen is dark. */
  shimmer: number
  /** The shimmer's light, running out on all sides: where it began, the seconds it has run, and the shining puffs caught by hand since. */
  ring?: { x: number; y: number; t: number; caught: number }
  /** Special pollen just caught, which goes off at the end of the step, by hand or by a bee; and the seconds until each kind may come again. */
  caught?: Puff[]
  gaps?: Partial<Record<Special, number>>
  /** Dandelions growing out of their pollen, the seconds since it was caught, and the seeds that have yet to land. */
  clocks?: { t: number; seeds: Seed[] }[]
  /** Spring sweeping over the garden. */
  waves?: Wave[]
  /** Poppies and heather growing out of their pollen, whoever caught it, and the seconds until they are in bloom and go off. */
  sprouts?: { puff: Puff; left: number }[]
  /** Poppy petals leaping from flower to flower: the flowers in their turn, how many they have reached, and the seconds since they set out. */
  leaps?: { path: number[]; k: number; t: number }[]
  /** The sunflowers grown out of sunflower pollen. */
  sunflowers?: Sunflower[]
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
  /** A swirl of the wind turns a puff silver, or a seed lands and becomes one. */
  | { kind: 'silvered'; x: number; y: number }
  /** Snow settles over the garden, and melts. */
  | { kind: 'snow' }
  | { kind: 'melt' }
  | { kind: 'shattered'; x: number; y: number }
  /** Silver from a snow crystal gathers itself in. */
  | { kind: 'gathered'; spots: { x: number; y: number }[]; pollen: number }
  /** Lightning strikes a flower. */
  | { kind: 'bolt'; at: number }
  | { kind: 'shimmer' }
  /** Petals leap off a poppy from flower to flower, each giving red or scarlet pollen worth once more than the last. */
  | { kind: 'spark'; path: { x: number; y: number }[] }
  /** A dandelion shoots up, to burst into seeds; spring sets out over the garden; a butterfly sets off. */
  | { kind: 'bloom'; x: number; y: number; seeds: Seed[] }
  | { kind: 'wave'; wave: Wave }
  /** Poppy or heather pollen is caught, and its flower shoots up. */
  | { kind: 'shoots'; what: 'poppy' | 'heather'; x: number; y: number }
  /** Sunflower pollen is caught, and its gold reaches a flower. */
  | { kind: 'sunflower'; x: number; y: number }
  | { kind: 'shed'; at: number; what: Shed }
  /** A puff turned into the next colour; 5 is gold. */
  | { kind: 'lift'; x: number; y: number; hue: number }
  /** The shimmer is over, and what still shone flew home, from these places. */
  /** The queen comes home. */
  | { kind: 'crowned' }
  /** A bee calls, its call is answered with a click, or it goes unheard. */
  | { kind: 'call'; by: CallerKind }
  | { kind: 'answered'; by: CallerKind; x: number; y: number }
  /** A click on the carpenter bee, the so-manieth; and her great hum at the end, with all the pollen she gave. */
  | { kind: 'chased'; x: number; y: number; hits: number }
  /** An orchid bee's song: begun; a note she sings, one played after her, the k-th of her flowers; and the end, right or not, with the flower that was next. */
  | { kind: 'song'; kin: number[] }
  | { kind: 'note'; at: number; k: number }
  | { kind: 'played'; at: number; k: number }
  | { kind: 'sung'; kin: number[]; done: boolean; at: number }
  | { kind: 'buzz'; x: number; y: number; hits: number; pollen: number }
  | { kind: 'buzzed'; x: number; y: number; at: number; pollen: number; power: boolean }
  /** A circle drawn round a mason bee: the way it went, and the flowers that burst in it; and the end of it all, with how many there were. */
  | { kind: 'circle'; x: number; y: number; count: number; loop: { x: number; y: number }[]; at: number[] }
  | { kind: 'circled'; x: number; y: number; count: number }
  /** A bumblebee's buzz is over: all it gave. */
  | { kind: 'buzzedOut'; x: number; y: number; pollen: number }
  /** An emerald bee comes to one of her flowers, the k-th; and the end of her flight: all of them connected, or not. */
  | { kind: 'linked'; at: number; k: number }
  | { kind: 'charged'; goals: number[]; done: boolean }
  | { kind: 'unheard'; x: number; y: number }
  /** A flower an emerald bee has charged gives special pollen. */
  | { kind: 'gem'; x: number; y: number }
  /** A night bee is caught; and one gets away, after so many. */
  | { kind: 'caughtNight'; x: number; y: number; count: number; pollen: number; /** Right as its ring closed. */ perfect: boolean }
  | { kind: 'dawn'; count: number; x?: number; y?: number }
  /**
   * A family's power: the flower that used it (or that light struck), and the flowers it woke. Light runs as beams,
   * each from (x0, y0) to (x1, y1) and setting off that far along the whole strike; a flower it wakes, so far along.
   */
  | { kind: 'power'; family: FamilyId; from: number; woke: number[]; delays?: number[]; reach?: number; chord?: number[]; times?: number[]; waters?: number[][]; paths?: { path: number[]; t0: number }[] }

export interface Eddy { x: number; y: number; t: number; curls: Curl[]; /** The straight stretches before, between and after its loops. */ runs: number[]; bows: number[]; tilt: number; speed: number }
export interface Beam { x: number; y: number; t: number }
export interface Weather {
  /** From older saves, when each weather kept its own time. */
  nextRain?: number
  rain: number
  nextSun?: number
  /** Snow: seconds until it next falls; and while it lies, the seconds since it began and of stillness left, the pollen under it, the crystals still to come and when, and once it melts, the seconds it has been melting. */
  nextSnow?: number
  snow?: { since?: number; t: number; under: Puff[]; flakes: number; nextFlake: number; melt?: number }
  /** The seconds until the sky turns next, and which of its weathers it turned to last. */
  nextSky?: number
  sky?: number
  /** Once all four are learned the weathers came round in the order of the seasons: from older saves. */
  season?: number
  /** In a showcase, the one weather that comes, over and over; and for how many seconds snow lies, if longer. */
  only?: string
  snowLies?: number
  /** The swirls of the wind: the middle of each one's first loop, in patches, its seconds, below 0 while it is still to come, and its shape. */
  eddies?: Eddy[]
  /** Where the sunbeam comes down on the garden, in patches, and the seconds it still shines there; and more beams beside it, each a moment after the last. */
  sun?: Beam & { more?: Beam[] }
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
export const newWeather = (): Weather => ({ rain: 0 })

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
/** Pollen takes its colour, by chance, as far as the garden knows colours. */
function tint(s: Garden, q: Omit<Puff, 'id' | 'age' | 'sway'>, rng: Rng) {
  if (rank(s, 'colours') && q.hue === undefined && (q.kind === 'flower' || q.kind === 'wild' || q.kind === 'bit')) {
    let roll = rng()
    const hue = 1 + colourShares(rank(s, 'colours'), rank(s, 'painted')).findIndex((share) => (roll -= share) < 0)
    if (hue) [q.hue, q.worth] = [hue, q.worth * COLOUR_TIMES[hue]]
  }
}
function release(s: Garden, p: Omit<Puff, 'id' | 'age' | 'sway'>, rng: Rng) {
  const q = { ...p }
  tint(s, q, rng)
  // Special pollen always gets its place, or it would be lost in a full garden.
  if (s.puffs.length < MOST_PUFFS + (q.kind === 'silver' || q.kind === 'dark' ? SILVER_ROOM : 0) || q.kind === 'shimmer' || (SPECIALS as readonly string[]).includes(q.kind)) s.puffs.push({ ...q, id: ++s.lastId, age: 0, sway: rng() * 6 })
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
/** Whether the shimmer's ring has come as far as a place. */
export const ringPast = (s: Garden, x: number, y: number) => s.shimmer > 0 && !!s.ring && Math.hypot(x - s.ring.x, y - s.ring.y) <= s.ring.t * RING_SPEED
/** What dark pollen is worth: always more than gold, and with the moonlight the more for every night bee caught this night. */
export const darkTimes = (s: Garden) => goldTimes(s) * DARK_TIMES * (1 + NIGHT_GLOW[rank(s, 'night-glow')] * (s.night?.count ?? 0))
/** How many times over the hand earns on dark pollen: more with each puff it has caught, up to SHIMMER_HAND. */
export const shimmerHand = (s: Garden) => Math.min(SHIMMER_HAND, 1 + SHIMMER_STEP * (s.ring?.caught ?? 0))
/** Night falls from where the night bee was clicked: its light runs out from there, and the night bees' game begins. */
export function beginShimmer(s: Garden, x: number, y: number, news: News[]) {
  if (s.shimmer <= 0) s.ring = { x, y, t: 0, caught: 0 }
  s.shimmer = SHIMMER_SECONDS[0]
  nightFalls(s, s.shimmer)
  news.push({ kind: 'shimmer' })
}
/** The night goes on: its ring rolls out, waking each flower it passes; at the end all dark pollen still in the air settles in the garden. */
function shimmers(s: Garden, dt: number, rng: Rng, news: News[]) {
  if (s.shimmer <= 0) return
  if (s.ring) {
    const before = s.ring.t * RING_SPEED
    s.ring.t += dt
    const now = s.ring.t * RING_SPEED
    for (let at = 0; at < s.plots.length; at++) {
      const [r, c] = rowCol(at)
      const far = Math.hypot(c + 0.5 - s.ring.x, r + 0.5 - s.ring.y)
      if (far > before && far <= now) wake(s, at, [], rng, SHIMMER_WAKE)
    }
  }
  nightBees(s, dt, rng, news)
  if (s.night || (s.shimmer = Math.max(0, s.shimmer - dt)) > 0) return
  delete s.ring
  settle(s)
}
/** Dark pollen in the air sinks down where it is, and lies there for the hand. */
function settle(s: Garden) {
  for (const p of s.puffs) if (p.kind === 'dark') lay(s, { x: p.x, y: p.y, vx: p.vx, vy: 0.4, age: 1, sway: p.sway, worth: worthOf(s, p), puff: p })
  s.puffs = s.puffs.filter((p) => p.kind !== 'dark')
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

/** By night the hand is there for the night's game: of all pollen it catches only the dark. Snow crystals and shimmering puffs are no pollen yet. */
const inHand = (s: Garden, kind: Puff['kind']) => s.shimmer <= 0 || kind === 'dark' || kind === 'flake' || kind === 'shimmer'
/** Catch every puff near a point by hand. */
/** How far from the cursor pollen is caught, in patches. */
export const handReach = (s: Garden) => HAND_REACH[rank(s, 'reach')]
/** Whether pollen is caught where the cursor passes, without a click. */
export const brushes = (s: Garden) => rank(s, 'brush') > 0
export function sweep(s: Garden, x: number, y: number, rng: Rng = Math.random, news: News[] = []): { pollen: number; caught: Puff[]; dropped: Drop[] } {
  const reach = handReach(s)
  const dropped = catchDrops(s, x, y, reach, rng, news)
  const extra = dropped.reduce((n, d) => n + d.worth, 0)
  // Silver thrown from a crystal is not the hand's to catch: it gathers itself in.
  let caught = s.puffs.filter((p) => !p.thrown && inHand(s, p.kind) && Math.hypot(p.x - x, p.y - y) < reach)
  if (!caught.length) return { pollen: extra, caught, dropped }
  // A snow crystal clicked bursts into silver pollen, flying out along its arms; the last of them ends the snow.
  const crystals = caught.filter((p) => p.kind === 'flake')
  if (crystals.length) {
    const gone = new Set(crystals.map((p) => p.id))
    s.puffs = s.puffs.filter((p) => !gone.has(p.id))
    caught = caught.filter((p) => !gone.has(p.id))
    for (const c of crystals) {
      taken(s, c, rng, news, true)
      for (let k = 0; k < CRYSTAL_SILVER; k++) {
        const a = Math.PI / 2 + (k * 2 * Math.PI) / CRYSTAL_SILVER
        release(s, { kind: 'silver', x: c.x, y: c.y, vx: Math.cos(a) * 1.6, vy: -Math.sin(a) * 1.6, worth: c.worth, thrown: true }, rng)
      }
      news.push({ kind: 'shattered', x: c.x, y: c.y })
    }
    const sn = s.weather?.snow
    if (sn && sn.melt === undefined && !sn.flakes && !s.puffs.some((p) => p.kind === 'flake')) sn.t = 0
    if (!caught.length) return { pollen: extra, caught: crystals, dropped }
  }
  const ids = new Set(caught.map((p) => p.id))
  s.puffs = s.puffs.filter((p) => !ids.has(p.id))
  if (s.ring) s.ring.caught += caught.filter((p) => p.kind === 'dark').length
  const pollen = caught.reduce((n, p) => n + byHand(s, p), 0)
  earn(s, pollen)
  for (const p of caught) taken(s, p, rng, news, true)
  goOff(s, news)
  return { pollen: pollen + extra, caught, dropped }
}
/** What the hand gets for a puff. */
const byHand = (s: Garden, p: Puff) => worthOf(s, p) * (p.kind === 'dark' ? shimmerHand(s) : 1)
/** All special pollen caught since grows into its flower. */
export function goOff(s: Garden, news: News[]) {
  for (let next = s.caught?.shift(); next; next = s.caught?.shift()) {
    if (next.kind === 'spark' || next.kind === 'wave') grows(s, next, news)
    else if (next.kind === 'bloom') blossom(s, next, news)
    else if (next.kind === 'comet') setOut(s, next, news)
  }
}
/** Seconds a poppy and a heather take to grow and bloom, before the petals leap and the heather spreads. */
export const SPROUTS = 0.7
function grows(s: Garden, puff: Puff, news: News[]) {
  ;(s.sprouts ??= []).push({ puff, left: SPROUTS })
  news.push({ kind: 'shoots', what: puff.kind === 'wave' ? 'heather' : 'poppy', x: puff.x, y: puff.y })
}
/** The poppies and heather in bloom go off. */
function goesOff(s: Garden, dt: number, rng: Rng, news: News[]) {
  if (!s.sprouts?.length) return
  for (const g of s.sprouts) g.left -= dt
  const ripe = s.sprouts.filter((g) => g.left <= 0)
  s.sprouts = s.sprouts.filter((g) => g.left > 0)
  for (const { puff } of ripe) {
    if (puff.kind === 'wave') roll(s, puff, rng, news)
    else leap(s, puff, news)
  }
}
/** What special pollen shakes out of the flowers: red by a poppy, and scarlet by a silken one, violet by heather, gold by a sunflower. */
export type Shed = 'red' | 'scarlet' | 'violet' | 'golden'
/** A flower in bloom gives so many puffs of a colour at once, on top of its own pollen, each worth as much as one of its puffs of that colour, so many times over. */
function shed(s: Garden, at: number, what: Shed, many: number, times: number, rng: Rng, news: News[]) {
  const p = s.plots[at]
  if (!p || p.grown < 1 || !rank(s, 'pollen')) return
  const [r, c] = rowCol(at)
  const kind = what === 'golden' || what === 'scarlet' ? what : 'flower'
  const hue = what === 'golden' || what === 'scarlet' ? undefined : 1 + COLOURS.indexOf(what)
  const worth = rateOf(s, at) * puffEvery(s) * times * (hue ? COLOUR_TIMES[hue] : what === 'scarlet' ? scarletTimes(s) : goldTimes(s))
  for (let k = 0; k < many; k++) {
    const aside = many > 1 ? (k / (many - 1) - 0.5) * 0.5 : (rng() - 0.5) * 0.3
    release(s, { kind, hue, x: c + 0.5 + aside, y: r + 0.25 + rng() * 0.15, vx: 0.06 + aside * 0.4 + rng() * 0.1, vy: -0.12 + rng() * 0.16, worth, by: p.id, n: puffEvery(s) / PUFF_EVERY[rank(s, 'busy')] }, rng)
  }
  news.push({ kind: 'shed', at, what })
}
/** Seconds a dandelion takes, out of its pollen, to grow, bloom and turn to seed, before it bursts. */
export const CLOCK_GROWS = 0.75
/** A seed of a dandelion: where it lands, and how many seconds after the burst. */
export interface Seed { x: number; y: number; at: number }
/** Dandelion pollen is caught: a dandelion shoots up there. Its seeds will land all round, spread evenly the way a flower lays its own: a golden angle apart. */
function blossom(s: Garden, at: Puff, news: News[]) {
  const [lo, hi] = airEdges(s)
  // Those that would leave the garden turn back at its edge.
  const inside = (v: number) => Math.min(hi - 0.4, Math.max(lo + 0.4, v < lo + 0.4 ? 2 * lo + 0.8 - v : v > hi - 0.4 ? 2 * hi - 0.8 - v : v))
  const many = BLOOM_SEEDS[rank(s, 'wide-bloom')]
  const seeds = Array.from({ length: many }, (_, k): Seed => {
    const [way, part] = [at.x * 31 + at.y * 17 + k * 2.39996, (k * 0.61803 + 0.3) % 1]
    const far = BLOOM_FAR[rank(s, 'wide-bloom')] * Math.sqrt((k + 0.5) / many)
    return { x: inside(at.x + Math.cos(way) * far), y: inside(at.y + Math.sin(way) * far), at: 0.8 + 0.6 * part }
  })
  ;(s.clocks ??= []).push({ t: 0, seeds })
  news.push({ kind: 'bloom', x: at.x, y: at.y, seeds })
}
/** The seeds fly, and each turns into silver pollen where it lands, for the hand or the bees to catch. */
function seedsLand(s: Garden, dt: number, rng: Rng, news: News[]) {
  if (!s.clocks?.length) return
  for (const c of s.clocks) {
    c.t += dt
    c.seeds = c.seeds.filter(({ x, y, at }) => {
      if (c.t < CLOCK_GROWS + at) return true
      release(s, { kind: 'silver', x, y, vx: 0.04 + rng() * 0.08, vy: (rng() - 0.5) * 0.08, worth: wildWorth(s) * silverTimes(s) }, rng)
      news.push({ kind: 'silvered', x, y })
      return false
    })
  }
  s.clocks = s.clocks.filter((c) => c.seeds.length)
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
/** A sunflower standing in the garden, the seconds since its pollen was caught, and how far its gold runs, in patches. */
export interface Sunflower { x: number; y: number; t: number; far: number }
/** Seconds a sunflower takes to open, and the patches its gold runs a second from then on. */
export const SUN_OPENS = 0.6
export const SUN_RUNS = 3.5
/** Sunflower pollen is caught: a sunflower opens there. */
function setOut(s: Garden, at: Pick<Puff, 'x' | 'y'>, news: News[]) {
  ;(s.sunflowers ??= []).push({ x: at.x, y: at.y, t: 0, far: GILD_FAR[rank(s, 'long-comet')] })
  news.push({ kind: 'sunflower', x: at.x, y: at.y })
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
/** Heather spreads, and the flowers it passes give violet pollen; the seeds of dandelions land; poppy petals leap; and the gold of sunflowers shakes golden pollen out of the flowers round them. */
function rollOn(s: Garden, dt: number, rng: Rng, news: News[]) {
  seedsLand(s, dt, rng, news)
  for (const w of s.waves ?? []) {
    const far = Math.min(w.left, WAVE_SPEED * dt)
    s.plots.forEach((p, at) => {
      const [r, c] = rowCol(at)
      if (p && washes(w, far, c + 0.5, r + 0.5)) shed(s, at, 'violet', WAVE_PUFFS[rank(s, 'wide-wave')], 1, rng, news)
    })
    ;[w.gone, w.left] = [w.gone + far, w.left - far]
  }
  if (s.waves?.length) s.waves = s.waves.filter((w) => w.left > 0)
  for (const l of s.leaps ?? []) {
    l.t += dt
    for (; l.k < l.path.length && l.t >= (l.k + 1) * LEAP; l.k++) shed(s, l.path[l.k], rank(s, 'spark-chain') ? 'scarlet' : 'red', 1, l.k + 2, rng, news)
  }
  if (s.leaps?.length) s.leaps = s.leaps.filter((l) => l.k < l.path.length)
  // The gold runs out from a sunflower, and each flower it passes gives golden pollen.
  for (const sun of s.sunflowers ?? []) {
    const before = (sun.t - SUN_OPENS) * SUN_RUNS
    sun.t += dt
    const now = Math.min(sun.far, (sun.t - SUN_OPENS) * SUN_RUNS)
    s.plots.forEach((p, at) => {
      const [r, c] = rowCol(at)
      const out = Math.hypot(c + 0.5 - sun.x, r + 0.5 - sun.y)
      if (p && out <= now && (out > before || before < 0)) shed(s, at, 'golden', GILD_PUFFS[rank(s, 'long-comet')], 1, rng, news)
    })
  }
  if (s.sunflowers?.length) s.sunflowers = s.sunflowers.filter((sun) => sun.t < SUN_OPENS + sun.far / SUN_RUNS + 1.1)
}
/** Seconds poppy petals take from one flower to the next. */
export const LEAP = 0.09
/** A poppy's petals leap from flower to flower, the nearest they have been to least often, and shake red pollen out of each, or scarlet. */
function leap(s: Garden, poppy: Puff, news: News[]) {
  const path: number[] = []
  const been = new Map<number, number>()
  let [x, y] = [poppy.x, poppy.y]
  while (path.length < SPARK_JUMPS) {
    let [next, least] = [-1, Infinity]
    s.plots.forEach((p, at) => {
      if (!p || p.grown < 1 || at === path[path.length - 1]) return
      const [r, c] = rowCol(at)
      const far = Math.hypot(c + 0.5 - x, r + 0.5 - y)
      const score = (been.get(at) ?? 0) * 100 + far
      if (far < SPARK_FAR && score < least) [next, least] = [at, score]
    })
    if (next < 0) break
    path.push(next)
    been.set(next, (been.get(next) ?? 0) + 1)
    const [r, c] = rowCol(next)
    ;[x, y] = [c + 0.5, r + 0.5]
  }
  if (!path.length) return
  ;(s.leaps ??= []).push({ path, k: 0, t: 0 })
  news.push({ kind: 'spark', path: [{ x: poppy.x, y: poppy.y }, ...path.map((at) => ({ x: rowCol(at)[1] + 0.5, y: rowCol(at)[0] + 0.35 }))] })
}

// --- Time ---

/** What else happens when a puff is caught, whoever caught it. */
function taken(s: Garden, p: Puff, rng: Rng, news: News[], hand = false) {
  if ((SPECIALS as readonly string[]).includes(p.kind)) (s.caught ??= []).push(p)
  const kind = p.hue ? COLOURS[p.hue - 1] : p.kind === 'flower' || p.kind === 'wild' || p.kind === 'bit' ? 'yellow' : p.kind === 'flake' ? 'silver' : p.kind === 'shimmer' ? 'golden' : p.kind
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
  const [from] = airEdges(s)
  release(s, {
    kind, x: from - MARGIN - (gust ? rng() * 1.6 : 0), y: from + 0.2 + rng() * (airWidth(s) - 0.4), vx: (0.5 + rng() * 0.3) * fast * (airWidth(s) / 7), vy: (rng() - 0.5) * 0.12,
    worth: worth * (kind === 'silver' ? silverTimes(s) : kind === 'swift' ? 4 : 1),
  }, rng)
}
export const goldTimes = (s: Garden) => GOLD_TIMES[rank(s, 'pure-gold')]
export const scarletTimes = (s: Garden) => SCARLET_TIMES[rank(s, 'spark-chain')]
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

/** Seconds between two puffs of a flower: the more flowers there are, the longer, and the bigger the puffs. */
const puffEvery = (s: Garden) => PUFF_EVERY[0] * Math.max(1, s.plots.filter((p) => p && p.grown >= 1).length / CROWD)

/** Let `dt` seconds go by (a tenth or so at a time). */
export function step(s: Garden, dt: number, rng: Rng = Math.random, news: News[] = []) {
  s.time += dt
  const double = DOUBLES[rank(s, 'full-bloom')]
  // A fuller garden puffs less often, and bigger: the pollen it gives stays the same.
  const every = puffEvery(s)
  /** A shimmer makes everything puff twice as fast. */
  const haste = s.shimmer > 0 ? 2 : 1
  const common = wilder(s)
  shimmers(s, dt, rng, news)
  if (s.calm) s.calm = Math.max(0, s.calm - dt)
  for (const x of SPECIALS) if (s.gaps?.[x]) s.gaps[x] = Math.max(0, s.gaps[x]! - dt)
  rollOn(s, dt, rng, news)
  keepHive(s, dt, rng, news)
  const rainy = weather(s, dt, rng, news)
  // Under the snow all is still: no power goes off, no pollen drifts in.
  const snowy = snowedIn(s)
  if (!snowy) usePowers(s, dt, rng, news)
  flyPollinators(s, dt, rng, news)
  flyScouts(s, dt, rng, news)
  if (!snowy) rollDrops(s, dt)
  flyOrchids(s, dt, rng, news)
  flyMasons(s, dt, rng, news)
  flyEmeralds(s, dt, rng, news)
  flyNight(s, dt, rng, news)
  if (!snowy) calls(s, dt, rng, news)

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
    // Charged by an emerald bee, it gives finer pollen for a while.
    if (p.charged && (p.charged -= dt) <= 0) delete p.charged
    p.since += dt * haste * often
    if (p.since < every) return
    // A flower the melt has just freed puffs at once, and then at its own pace again.
    p.since = p.since > 2 * every ? 0 : p.since - every
    // Under the snow it keeps what it would have given, for the melt.
    if (snowy) {
      p.store = (p.store ?? 0) + (rateOf(s, at) * every * boost) / often
      p.stored = (p.stored ?? 0) + every / PUFF_EVERY[rank(s, 'busy')]
      return
    }
    const [r, c] = rowCol(at)
    const worth = ((rateOf(s, at) * every * boost) / often / (1 + double)) * (rainy ? RAIN_TIMES[rank(s, 'rain')] : 1) + (p.store ?? 0) / (1 + double)
    // As many plain puffs as it stands for: a busy flower's, and the woken ones.
    const n = (every / PUFF_EVERY[rank(s, 'busy')] + (p.stored ?? 0)) / (1 + double)
    p.store = p.stored = 0
    if (boost > 1) note(s, p.liftBy ?? 'pollinators', rateOf(s, at) * every * (boost - 1) * hiveTimes(s))
    for (let twice = rng() < double ? 2 : 1; twice > 0; twice--) {
      // Behind the night's ring a flower gives nothing but dark pollen.
      const dark = ringPast(s, c + 0.5, r + 0.5)
      const special = dark ? undefined : SPECIALS.find((x) => rank(s, x) && (s.gaps?.[x] ?? 0) <= 0 && rng() < SPECIAL_SHARE[x][rank(s, x)] * common * n)
      if (special) (s.gaps ??= {})[special] = SPECIAL_GAP[special][rank(s, special)] / common
      const puff: Omit<Puff, 'id' | 'age' | 'sway'> = { kind: dark ? 'dark' : special ?? 'flower', x: c + 0.3 + rng() * 0.4, y: r + 0.3, vx: 0.08 + rng() * 0.2, vy: -0.14 + rng() * 0.22, worth: dark ? worth * darkTimes(s) : worth, by: p.id, n }
      // A charged flower's pollen takes its colour as any does, and then so many finer, up to green; now and then it is special pollen.
      if (p.charged && !special && !dark) {
        const known = SPECIALS.filter((x) => rank(s, x))
        if (known.length && rng() < GEM_SHARE[rank(s, 'emerald-gems')]) {
          puff.kind = known[Math.floor(rng() * known.length)]
          news.push({ kind: 'gem', x: puff.x, y: puff.y })
        } else {
          tint(s, puff, rng)
          for (let k = 0; k < (p.charge ?? 1); k++) lift(s, puff as Puff, [], COLOURS.length)
        }
        puff.worth *= EMERALD_POLISH[rank(s, 'emerald-lift')]
      }
      release(s, puff, rng)
    }
  })

  if (!snowy && (s.nextWild -= dt * (haste > 1 ? 3 : 1)) <= 0) {
    const [gap, more] = rank(s, 'pollen') ? capped(WILD_EVERY[rank(s, 'sweet-scent')], WILD_LEAST) : [FIRST_WILD, 1]
    s.nextWild = gap
    blowIn(s, rng, wildWorth(s) * more, false)
  }
  // A seed blows in from the meadow: the first daisy's over the bare garden, and each new family's once its seeds are bought.
  if (!s.seed && s.time > 2 && !s.plots.some(Boolean)) s.seed = { x: airEdges(s)[0] - 0.4, y: SIDE / 2 - 0.3, sway: rng() * 6 }
  const due = s.seed || !s.plots.some(Boolean) || s.weather?.song !== undefined ? undefined : seedDue(s)
  if (due) s.seed = { x: airEdges(s)[0] - 0.4, y: SIDE / 2 - 0.3, sway: rng() * 6, species: due }

  // Silver thrown from a snow crystal hangs a moment where it flew, then gathers itself in.
  if (s.puffs.some((p) => p.thrown && p.age >= SILVER_HANGS)) {
    const spots: { x: number; y: number }[] = []
    let pollen = 0
    s.puffs = s.puffs.filter((p) => {
      if (!p.thrown || p.age < SILVER_HANGS) return true
      pollen += worthOf(s, p)
      taken(s, p, rng, news, true)
      spots.push({ x: p.x, y: p.y })
      return false
    })
    earn(s, pollen)
    news.push({ kind: 'gathered', spots, pollen })
  }
  const [lo, hi] = airEdges(s)
  for (const p of s.puffs) {
    p.age += dt
    // A snow crystal lies still on the snow: it does not bob like pollen in the air.
    if (p.kind === 'flake') continue
    // Bits settle fast; the garden's own pollen slows as it drifts out past the right or bottom edge and hangs there
    // for the bees, while wild and swift pollen sail on through. Over the top it rises on, and is soon gone.
    const out = p.x > hi || p.y > hi
    const drag = p.kind === 'bit' || p.thrown ? 2.2 : out && p.kind !== 'wild' && p.kind !== 'swift' && p.kind !== 'shimmer' ? 1.6 : 0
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
    // A snow crystal stays until it is clicked or the snow melts.
    if (p.kind === 'flake') return true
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
  goesOff(s, dt, rng, news)
  goOff(s, news)
  if (snowedIn(s)) freeze(s)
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
/** The families whose powers are about on the garden's beat. */
export const turnsOf = (s: Garden) => FAMILIES.filter((f) => powerEvery(s, f.id) && !held(s, f.id)).map((f) => f.id)
/** The flowers that take turns on the beat. */
const takeTurns = (s: Garden) => turnsOf(s).flatMap((f) => poweredOf(s, f))
/** Seconds between two beats, each one flower's: quicker with the lively garden, but no flower goes again before it has rested. */
export const beatGap = (s: Garden, many = takeTurns(s).length) => Math.max(BEATS[rank(s, 'lively')], RESTS / Math.max(1, many))
/** How hard a family's power wakes the flowers when something sets it off; a finer kind is that much stronger. */
export function strengthOf(s: Garden, f: FamilyId): number {
  const every = powerEvery(s, f)
  return every ? Math.max(TURN * turnsOf(s).length, ROUND) / every : 1
}
/** How many times harder on the beat: the more flowers take turns, the longer each has waited for its own. */
export const beatTimes = (s: Garden, many = takeTurns(s).length) => Math.max(BEAT_WORTH * many, RESTS) / Math.max(TURN * turnsOf(s).length, ROUND)
/** Whose turn it is: a flower of another family than the last, one that has waited long. */
function nextFlower(s: Garden, all: number[], rng: Rng): number {
  const others = all.filter((at) => famAt(s, at) !== s.beatOf)
  const most = 2 * all.length * beatGap(s, all.length)
  const waited = (at: number) => Math.min(most, s.time - (s.plots[at]!.went ?? -Infinity)) * (0.6 + 0.8 * rng())
  let [best, long] = [all[0], -1]
  for (const at of others.length ? others : all) {
    const w = waited(at)
    if (w > long) [best, long] = [at, w]
  }
  return best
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


/** A flower lights up, unless it still shines brighter from before. */
function light(p: Plant, bright: number) {
  if (p.woke !== undefined && (p.flash ?? 1) * (1 - p.woke) > bright) return
  ;[p.woke, p.flash] = [0, bright]
}
/** The beat, lightning or an orchid's spark sets off a flower's power: it lights up brightest of all. */
function setOff(s: Garden, at: number, rng: Rng, news: News[], chained = false, times = 1) {
  const p = s.plots[at]
  if (!p) return
  light(p, 2)
  powerAt(s, at, rng, news, chained, times)
}

// --- The weather ---

/**
 * Showers come and go; a sunbeam comes down on a spot of the garden and turns all the
 * pollen in its light golden while it shines.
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
    if (w.shows.kind === 'wave') grows(s, { ...at(airEdges(s)[0] + 1.2, SIDE / 2), kind: 'wave' }, news)
    else if (w.shows.kind === 'comet') setOut(s, at(SIDE / 2, SIDE / 2 - 1), news)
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
    } else w.wet = Math.max(0, (w.wet ?? 0) - dt)
  }
  turnSky(s, w, dt, rng, news)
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
      const shining = beamsOf(s)
      for (const p of s.puffs) if (shining.some((b) => Math.hypot(p.x - b.x, p.y - b.y) < SUN_WIDE)) turn(s, p, 'golden')
      const all = [w.sun, ...(w.sun.more ?? [])]
      for (const b of all) b.t -= dt
      if (all.every((b) => b.t <= 0)) delete w.sun
    }
  }
  if (w.eddies) curl(s, w, dt, rng, news)
  snowfall(s, w, dt, rng, news)
  return w.rain > 0
}
/** The sunbeams shining on the garden now, each with how brightly: it comes and goes softly. */
export function beamsOf(s: Garden): (Beam & { on: number })[] {
  const sun = s.weather?.sun
  const shine = SUN_SHINE[rank(s, 'sunbeam')]
  return sun ? [sun, ...(sun.more ?? [])].filter((b) => b.t > 0 && b.t <= shine).map((b) => ({ ...b, on: Math.min(1, b.t / 0.8, (shine - b.t) / 0.5) })) : []
}
/** Sunlight turns a puff golden, and a swirl of the wind silver, whatever its colour was; one already golden, silver or scarlet, special or shimmering stays as it is. */
const turns = (p: Puff) => !(p.kind === 'golden' || p.kind === 'scarlet' || p.kind === 'silver' || p.kind === 'dark' || p.kind === 'shimmer' || p.kind === 'flake' || (SPECIALS as readonly string[]).includes(p.kind))
function turn(s: Garden, p: Puff, to: 'golden' | 'silver') {
  if (!turns(p)) return
  p.worth /= COLOUR_TIMES[p.hue ?? 0]
  delete p.hue
  p.kind = to
  p.worth *= to === 'golden' ? goldTimes(s) : silverTimes(s)
}

// --- The sky ---

/** The weathers the sky turns to, in turn, as the seasons go: spring's wind, summer's sun, autumn's rain and winter's snow, each once it is learned. */
const SKIES = ['gusts', 'sunbeam', 'rain', 'snow'] as const
/** A gust: silver pollen blown in from the meadow, more of it the stronger the wind. */
function blowGust(s: Garden, rng: Rng, news: News[]) {
  const worth = wildWorth(s)
  for (let k = 0; k < GUST_PUFFS[rank(s, 'gusts')]; k++) blowIn(s, rng, worth, true)
  // With the eddies, swirls curl through the garden one after another, all of them while it blows, however many.
  const many = EDDIES[rank(s, 'eddies')]
  for (let k = 0; k < many; k++) (s.weather!.eddies ??= []).push(newEddy(rng, -0.7 - ((k + rng() * 0.6) / many) * 1.6))
  news.push({ kind: 'gust' })
}
/** A loop of a swirl: half its width and height, how far its top leans over, how far on it comes out, and which way it curls (1 up, -1 down). */
interface Curl { wide: number; tall: number; lean: number; on: number; up: number }
const curlLong = (c: Curl) => Math.PI * (c.wide + c.tall)
/** A swirl of the wind, no two alike: it runs on, curls round, and runs on again; now and then it curls twice. It sets out `t` seconds after it is made. */
function newEddy(rng: Rng, t: number): Eddy {
  const between = (a: number, b: number) => a + rng() * (b - a)
  const curl = (size: number): Curl => {
    // Flat and wide, tall and narrow, or anything between.
    const flat = between(0.62, 1.6)
    return { wide: size * Math.sqrt(flat), tall: size / Math.sqrt(flat), lean: between(-0.7, 0.7), on: size * between(0, 1.1), up: rng() < 0.5 ? 1 : -1 }
  }
  const curls = [curl(between(0.42, 0.68))]
  if (rng() < 0.3) curls.push(curl(between(0.27, 0.4)))
  const runs = [between(0.7, 2.1), ...curls.map((_, k) => (k < curls.length - 1 ? between(0.25, 0.7) : between(0.7, 2.1)))]
  return { x: 0, y: 0, t, curls, runs, bows: [between(-0.13, 0.13), between(-0.13, 0.13)], tilt: between(-0.26, 0.26), speed: between(3.3, 4.8) }
}
/** How long a swirl's way is, in patches. */
export const eddyWay = (e: Eddy) => e.runs.reduce((n, r) => n + r, 0) + e.curls.reduce((n, c) => n + curlLong(c), 0)
/** How long its trail is, in patches: long enough that the whole loop shows. */
export const EDDY_TRAIL = 5
export const eddyGone = (e: Eddy) => e.t * e.speed
/** Where a swirl is after so many patches of its way. */
export function eddyAt(e: Eddy, gone: number): [number, number] {
  let [x, y, left] = [-e.runs[0], 0, gone]
  for (let k = 0; k < e.runs.length; k++) {
    const run = Math.min(left, e.runs[k])
    x += run
    // Its ends come and go in a gentle bow, level where they meet a loop.
    if (k === 0) y = e.bows[0] * (e.runs[0] - run) ** 2
    else if (k === e.runs.length - 1) y = e.bows[1] * run ** 2
    left -= run
    const c = e.curls[k]
    if (left <= 0 || !c) break
    const share = Math.min(1, left / curlLong(c))
    const a = share * 2 * Math.PI
    x += Math.sin(a) * c.wide + (1 - Math.cos(a)) * c.tall * c.lean + share * c.on
    y = -c.up * (1 - Math.cos(a)) * c.tall
    left -= curlLong(c)
    if (left <= 0) break
  }
  // All of it a little askew, turned round the middle of its first loop, which lies at (x, y).
  y += e.curls[0].up * e.curls[0].tall
  const [cos, sin] = [Math.cos(e.tilt), Math.sin(e.tilt)]
  return [e.x + x * cos - y * sin, e.y + x * sin + y * cos]
}
/** How far within the garden's edge a swirl stays, in patches. */
const EDDY_RIM = 0.2
/** Moves a swirl so that all its way lies over the garden's patches; one too large for them is made smaller. */
function keepIn(s: Garden, e: Eddy) {
  const [lo, hi] = [(SIDE - widthOf(s)) / 2 + EDDY_RIM, (SIDE + widthOf(s)) / 2 - EDDY_RIM]
  for (let tries = 0; tries < 30; tries++) {
    const way = eddyWay(e)
    const spots = Array.from({ length: 81 }, (_, k) => eddyAt(e, (way * k) / 80))
    const [xs, ys] = [spots.map((p) => p[0]), spots.map((p) => p[1])]
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    if (right - left <= hi - lo && bottom - top <= hi - lo) {
      e.x += Math.max(0, lo - left) - Math.max(0, right - hi)
      e.y += Math.max(0, lo - top) - Math.max(0, bottom - hi)
      return
    }
    e.runs = e.runs.map((r) => r * 0.85)
    for (const c of e.curls) [c.wide, c.tall, c.on] = [c.wide * 0.95, c.tall * 0.95, c.on * 0.95]
  }
}
/** The swirls run their way, turning the pollen near them silver. Each sets out for where there is pollen to turn, clear of the others. */
function curl(s: Garden, w: Weather, dt: number, rng: Rng, news: News[]) {
  const [lo, hi] = airEdges(s)
  for (const e of w.eddies!) {
    const waits = e.t < 0
    if ((e.t += dt) < 0) continue
    if (waits) {
      const others = w.eddies!.filter((o) => o !== e && o.t >= 0)
      const loose = s.puffs.filter((p) => turns(p) && p.x > lo && p.x < hi && p.y > lo && p.y < hi)
      const clear = loose.filter((p) => others.every((o) => Math.hypot(o.x - p.x, o.y - p.y) > 1.4))
      const from = clear.length ? clear : loose
      const p = from.length ? from[Math.floor(rng() * from.length)] : { x: lo + rng() * (hi - lo), y: lo + rng() * (hi - lo) }
      ;[e.x, e.y] = [p.x, p.y]
      keepIn(s, e)
    }
    if (eddyGone(e) > eddyWay(e)) continue
    const [x, y] = eddyAt(e, eddyGone(e))
    for (const p of s.puffs) if (turns(p) && Math.hypot(p.x - x, p.y - y) < EDDY_REACH) {
      turn(s, p, 'silver')
      news.push({ kind: 'silvered', x: p.x, y: p.y })
    }
  }
  w.eddies = w.eddies!.filter((e) => eddyGone(e) < eddyWay(e) + EDDY_TRAIL)
  if (!w.eddies.length) delete w.eddies
}
/** The next weather learned from where the sky was, round the ring. */
function nextSkyOf(w: Weather, known: readonly (typeof SKIES)[number][]): number {
  let k = ((w.sky ?? -1) + 1) % SKIES.length
  while (!known.includes(SKIES[k])) k = (k + 1) % SKIES.length
  return k
}
/**
 * Every so often the sky turns, to the next of its weathers learned, one after another; never while one is still on.
 * How often is the sky's own: learning a weather makes it no more frequent, only stronger.
 */
function turnSky(s: Garden, w: Weather, dt: number, rng: Rng, news: News[]) {
  const known = SKIES.filter((id) => rank(s, id) && (!w.only || w.only === id))
  if (!known.length || w.rain > 0 || w.sun || w.snow) return
  if ((w.nextSky = (w.nextSky ?? FIRST_SKY) - dt) > 0) return
  // The snow waits for a bee's game to end, so she can fly home with all the others.
  const next = nextSkyOf(w, known)
  if (next === SKIES.indexOf('snow') && (s.call || playing(s) || s.scouts.some((b) => b.doing === 'buzz'))) return void (w.nextSky = 0)
  w.nextSky = w.soon ? (w.only === 'gusts' ? 12 : w.only === 'snow' ? 8 : 5) : SKY_EVERY[rank(s, 'skies')]
  w.sky = next
  const id = SKIES[next]
  if (id === 'gusts') blowGust(s, rng, news)
  else if (id === 'rain') {
    w.rain = RAIN_SECONDS
  } else if (id === 'sunbeam') {
    // It comes down on a flower, by chance; with more beams, each on another, as clear of the others as a few tries find.
    const blooms = s.plots.flatMap((p, at) => (p && p.grown >= 1 ? [at] : []))
    const beams: Beam[] = []
    for (let k = 0; k < BEAMS[rank(s, 'beams')]; k++) {
      let best: Beam | undefined
      let clear = 0
      for (let tries = 0; tries < (k ? 8 : 1); tries++) {
        const [r, c] = rowCol(blooms.length ? blooms[Math.floor(rng() * blooms.length)] : HIVE)
        const spot = { x: c + 0.5, y: r + 0.5, t: SUN_SHINE[rank(s, 'sunbeam')] + k * BEAM_AFTER }
        const far = Math.min(99, ...beams.map((b) => Math.hypot(b.x - spot.x, b.y - spot.y)))
        if (far > clear) [best, clear] = [spot, far]
      }
      if (best) beams.push(best)
    }
    const [first, ...more] = beams
    w.sun = more.length ? { ...first, more } : first
  } else letSnow(s, w, news)
}
/** Whether the garden lies still under the snow. */
export const snowedIn = (s: Garden) => !!s.weather?.snow && s.weather.snow.melt === undefined
/** Seconds the silver from a snow crystal hangs in the air before it gathers itself in. */
export const SILVER_HANGS = 0.75
/** Silver pollen a snow crystal bursts into, one along each arm. */
export const CRYSTAL_SILVER = 6
/** How far apart, in patches, the snow crystals lie at the least. */
const CRYSTALS_APART = 1.1
/** Snow falls: it lies from once the crystals come, for so long, and the pollen in the air goes under it. */
function letSnow(s: Garden, w: Weather, news: News[]) {
  w.snow = {
    since: 0, t: w.snowLies ?? SNOW_COVERS * CRYSTALS_COME + SNOW_STILL + SNOW_LONGER[rank(s, 'meltwater')],
    under: [], flakes: SNOWFLAKES[rank(s, 'snowflakes')], nextFlake: SNOW_COVERS * CRYSTALS_COME,
  }
  freeze(s)
  news.push({ kind: 'snow' })
}
/** How far from the middle of the hive pollen would still lie over it, in patches. */
const OVER_HIVE = 0.8
const overHive = (p: { x: number; y: number }) => Math.abs(p.x - SIDE / 2) < OVER_HIVE && Math.abs(p.y - SIDE / 2) < OVER_HIVE
/**
 * Pollen freezes where it is, and so does what is still set free while the snow lies: it stays under the snow until the melt.
 * No snow lies on the hive, so what is over it is gone. Only the crystals and the silver out of them are above the snow.
 */
function freeze(s: Garden) {
  const sn = s.weather!.snow!
  const above = (p: Puff) => p.kind === 'flake' || !!p.thrown
  sn.under = [...sn.under, ...s.puffs.filter((p) => !above(p))].filter((p) => !overHive(p))
  s.puffs = s.puffs.filter(above)
  s.drops = s.drops?.filter((d) => !overHive(d))
}
/** How far the snow has settled, as a share, when the crystals come down onto it. */
const CRYSTALS_COME = 0.7
/** Snow: it settles, and the garden lies still, its pollen kept under it; then it melts, and the flowers give all they stored, many times over. */
function snowfall(s: Garden, w: Weather, dt: number, rng: Rng, news: News[]) {
  const r = Math.max(1, rank(s, 'snow'))
  const sn = w.snow
  if (!sn) return
  if (sn.melt === undefined) {
    sn.t -= dt
    sn.since = (sn.since ?? SNOW_COVERS) + dt
    // With the snowflakes, once the snow has mostly come down, the crystals come down onto it, each clear of the others and of the hive.
    if (sn.flakes > 0 && (sn.nextFlake -= dt) <= 0) {
      const [lo, hi] = airEdges(s)
      const laid: { x: number; y: number }[] = []
      for (let tries = 0; sn.flakes > 0 && tries < 400; tries++) {
        const [x, y] = [lo + 0.6 + rng() * (hi - lo - 1.2), lo + 0.6 + rng() * (hi - lo - 1.2)]
        if (Math.abs(x - DOOR.x) < 1.2 && Math.abs(y - SIDE / 2) < 1.2) continue
        if (laid.some((p) => Math.hypot(p.x - x, p.y - y) < CRYSTALS_APART)) continue
        laid.push({ x, y })
        sn.flakes--
        release(s, { kind: 'flake', x, y, vx: 0, vy: 0, worth: wildWorth(s) * silverTimes(s) }, rng)
      }
      sn.flakes = 0
    }
    if (sn.t > 0) return
    // It melts: the pollen under the snow is back, the crystals nobody caught melt with it, and every flower wakes at once, hard,
    // giving what it stored under the snow and its wake together.
    sn.melt = 0
    s.puffs = [...sn.under, ...s.puffs.filter((p) => p.kind !== 'flake')]
    sn.under = []
    const woke: number[] = []
    s.plots.forEach((p, at) => {
      if (!p || p.grown < 1) return
      wake(s, at, woke, rng, MELT_WAKE[r])
      p.since = PUFF_EVERY[0] * 99
    })
    news.push({ kind: 'melt' })
    return
  }
  sn.melt += dt
  if (sn.melt >= MELT_SECONDS) delete w.snow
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
function reaching(s: Garden, hits: { at: number; k: number; t: number }[], f: FamilyId, harder = 1) {
  s.glints ??= []
  // An orchid's spark shows its own way: the flowers it passes only shimmer, and the one it sets off shines.
  // When each is reached is told in beats, a pulse's patch at a time, and how hard as the times its burst is.
  const woke: number[] = []
  const delays: number[] = []
  const times: number[] = []
  const strength = strengthOf(s, f) * harder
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
export function pulse(s: Garden, f: FamilyId, from: number, news: News[] = [], times = 1) {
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
  news.push({ kind: 'power', family: f, from, reach, ...reaching(s, hits, f, times) })
}
/** A rose's petals blow east along its row, and from the second patch on spread to the rows either side. */
function petals(s: Garden, from: number, news: News[], times = 1) {
  const reach = spreadOf(s, 'rose')
  const [r0, c0] = rowCol(from)
  const hits: { at: number; k: number; t: number }[] = []
  for (let k = 1; k <= reach; k++)
    for (const dr of k > 1 ? [0, -1, 1] : [0]) if (inside(r0 + dr, c0 + k)) hits.push({ at: (r0 + dr) * SIDE + c0 + k, k, t: k / PETAL_SPEED })
  news.push({ kind: 'power', family: 'rose', from, reach, ...reaching(s, hits, 'rose', times) })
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
function streams(s: Garden, from: number, news: News[], times = 1) {
  const ends = streamsTo(s, from)
  if (!ends.length) return
  const waters = ends.map((to) => streamWay(from, to))
  const hits = waters.flatMap((way) => way.flatMap((at, k) => (k && !ends.includes(at) ? [{ at, k: 1, t: k / STREAM_SPEED }] : []))).sort((a, b) => a.t - b.t)
  const reached = reaching(s, hits, 'lily', times)
  for (const way of waters) s.glints!.push({ at: way.at(-1)!, t: (way.length - 1) / STREAM_SPEED, times: 0 })
  news.push({ kind: 'power', family: 'lily', from, waters, ...reached })
}

/** All flowers of a family use their power at once, as the queen comes home. Returns the pollen it set free. */
export function usePower(s: Garden, f: FamilyId, rng: Rng, news: News[]): number {
  if (f === 'bell') {
    // The bells' song rings one column of bells at a time, from east to west, one more each time it comes round. The
    // bells of a column ring one chord together, picked by the row of the lowest; so where the bells stand makes the song.
    const [lo, hi] = span(s)
    const cols = Array.from({ length: hi - lo + 1 }, (_, k) => hi - k).filter((c) => bloomsOf(s, 'bell').some((at) => at % SIDE === c))
    if (!cols.length) return 0
    const next = cols.find((c) => c < (s.bellAt ?? SIDE)) ?? cols[0]
    s.bellAt = next
    s.chimes = [next]
    return 0
  }
  for (const at of poweredOf(s, f)) powerAt(s, at, rng, news)
  return 0
}

/**
 * One flower uses its family's power: a pulse, petals, streams, an orchid's sparks; a bell rings its column's chord.
 * An orchid's spark set off by another orchid's (`chained`) only wanders, and sets off no other orchid.
 */
export function powerAt(s: Garden, at: number, rng: Rng, news: News[], chained = false, times = 1): number {
  const f = famAt(s, at)
  if (!f) return 0
  if (f === 'daisy' || f === 'tulip' || f === 'iris') pulse(s, f, at, news, times)
  else if (f === 'orchid') wander(s, at, rng, news, chained, times)
  else if (f === 'rose') petals(s, at, news, times)
  else if (f === 'lily') streams(s, at, news, times)
  else {
    if (!s.chimes.includes(at % SIDE)) s.chimes.push(at % SIDE)
    // Each bell of the column has a turn of its own to ring them all.
    if (times !== 1) (s.loud ??= {})[at % SIDE] = times / bloomsOf(s, 'bell').filter((o) => o % SIDE === at % SIDE).length
  }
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
export function wander(s: Garden, from: number, rng: Rng, news: News[] = [], chained = false, times = 1) {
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
  const { woke, delays } = reaching(s, hits, 'orchid', times)
  news.push({ kind: 'power', family: 'orchid', from, woke, delays, paths: done.map((sp) => ({ path: sp.path, t0: sp.t0 })) })
}

/** The flowers use their powers one at a time, on the garden's beat. */
function usePowers(s: Garden, dt: number, rng: Rng, news: News[]) {
  const w = s.weather
  if (!rank(s, 'pollen') && !w?.walk && w?.song === undefined) return
  if (w?.song !== undefined && !s.chimes.length && (w.song -= dt) <= 0) {
    w.song = 2.5
    usePower(s, 'bell', rng, news)
  }
  for (const f of FAMILIES) if (!powerEvery(s, f.id)) s.powers[f.id] = 0
  // Every few seconds one flower uses its power, and then one of another family, so each can be seen by itself. The more
  // flowers there are, the harder each moment, never more often; only the lively garden quickens the beat.
  s.beat = (s.beat ?? BEATS[0]) - dt
  if (s.beat <= 0) {
    const all = takeTurns(s)
    const gap = beatGap(s, all.length)
    s.beat = Math.max(0, s.beat + gap)
    if (all.length) {
      const at = nextFlower(s, all, rng)
      s.plots[at]!.went = s.time
      s.beatOf = famAt(s, at)
      s.knocks = 0
      setOff(s, at, rng, news, false, beatTimes(s, all.length))
    } else s.beat = gap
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
    const loud = s.loud?.[c] ?? 1
    delete s.loud?.[c]
    if (bells.length)
      for (let d = -echo; d <= echo; d++)
        for (let r = 0; r < SIDE; r++) {
          const at = r * SIDE + c + d
          if (!inside(r, c + d) || bells.includes(at) || !(s.plots[at]!?.grown >= 1)) continue
          const [far, soft] = [Math.min(...bells.map((b) => Math.abs(Math.floor(b / SIDE) - r))), falloff('bell', Math.abs(d) + 1)]
          const t = far * SOUND_STEP + Math.abs(d) * SOUND_OUT
          woke.push(at)
          delays.push(t)
          ;(s.glints ??= []).push({ at, t, times: bells.length * soft * loud * strengthOf(s, 'bell'), bright: (soft / falloff('bell', 1)) ** 2 })
        }
    bells.forEach((at, k) => news.push({ kind: 'power', family: 'bell', from: at, woke: k ? [] : woke, ...(k ? {} : { delays, chord: bells.map((b) => Math.floor(b / SIDE)) }) }))
  }
  if (!s.chimes.length) s.chimeIn = Math.max(0, s.chimeIn)
  // No pollen in the way of the song.
  if (w?.song !== undefined) s.puffs = []
}

/** The hive's door, where bees leave from and come home to. */
export const DOOR = { x: SIDE / 2, y: SIDE / 2 + 0.15 }
/** Plain puffs a woken flower once gave, which its bud swells by. */
const WAKE_PUFFS = 2
/** Bits a bud bursts into at most. */
const POP_BITS = 4

// --- The queen ---

/** How many bees of a kind the hive keeps: as many as the honeycomb has bought. */
export const beesOf = (s: Garden, role: 'gatherers' | 'pollinators' | 'scouts' | 'orchid-bees' | 'mason-bees' | 'emerald-bees') => rank(s, role)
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
  fit(s.bees, beesOf(s, 'gatherers'), () => ({ ...fromLeft(s, rng), full: 0, load: 0, to: 0, rest: rng() * 1.5, left: false }))
  fit(s.pollinators, beesOf(s, 'pollinators'), () => ({ ...fromLeft(s, rng), at: -1, last: -1, sits: 0, rest: rng() * 1.5, left: false }))
  fit(s.scouts, beesOf(s, 'scouts'), (): Scout => ({ ...fromLeft(s, rng), doing: 'fly', left: false }))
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
  fly(s, q, dt)
}

/** How far behind the queen the last of her swarm flies, in seconds; and how long she and they may take to be home from the snow. */
const SWARM_TAIL = 0.5 + SWARM_LONG
const ALL_HOME = 2.6
/** Patches a second bees fly home from the snow; and the most seconds between the first and the last coming out at the melt. */
const HOMEWARD = 3
const COME_OUT = 1.6
/** The snow sends every bee home into the hive, and at the melt they come out again, one after another. True while that is what she does. */
export function winters(s: Garden, b: Roamer, dt: number, rng: Rng): boolean {
  if (snowedIn(s)) {
    if (b.home !== undefined) return true
    const [dx, dy] = [DOOR.x - b.x, DOOR.y - b.y]
    const far = Math.hypot(dx, dy)
    const part = Math.min(1, (HOMEWARD * dt) / (far || 1e-6))
    ;[b.x, b.y] = [b.x + dx * part, b.y + dy * part]
    if (far > 0.02) b.way = Math.atan2(dy, dx)
    if ('left' in b && Math.abs(dx) > 0.02) b.left = dx < 0
    if (part === 1) b.home = 0.1 + rng() * COME_OUT
    return true
  }
  if (b.home === undefined) return false
  if ((b.home -= dt) > 0) return true
  // Out she flies, whichever way she likes.
  delete b.home
  b.way = rng() * 2 * Math.PI
  return false
}
/** A moment of the queen's flight: on round her infinity, and nothing more. */
function fly(s: Garden, q: Queen, dt: number) {
  const f = q.flight!
  if (snowedIn(s)) {
    // Her way leads through the hive twice each time round: there she goes in, and her swarm after her.
    f.home ??= Math.max(0, (Math.floor(f.t / (LOOP / 2)) + 1) * (LOOP / 2))
    f.haste ??= Math.max(1, (f.home - f.t + SWARM_TAIL) / ALL_HOME)
    f.t = Math.min(f.home + SWARM_TAIL, f.t + dt * f.haste)
  } else {
    // At the melt she comes out again, and her swarm streams out of the hive behind her.
    if (f.home !== undefined && f.t >= f.home) f.t = f.from = f.home
    delete f.home
    delete f.haste
    f.t += dt
  }
  const at = queenAt(f.t, widthOf(s))
  const [x, y] = [SIDE / 2 + at.x, SIDE / 2 + at.y]
  if (Math.abs(x - f.x) > 0.001) f.left = x < f.x
  ;[f.x, f.y] = [x, y]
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
function flyPollinators(s: Garden, dt: number, rng: Rng, news: News[]) {
  // Pollinators take their time: no wings make them hurry from flower to flower.
  const go = 0.8 * dt
  const inBloom = (at: number) => (s.plots[at]?.grown ?? 0) >= 1
  s.pollinators.forEach((b, k) => {
    if (b.doing !== 'call' && winters(s, b, dt, rng)) return void ([b.at, b.sits] = [-1, 0])
    if (b.after) b.after = Math.max(0, b.after - dt)
    if (b.rest > 0) {
      b.rest -= dt
      return
    }
    if (b.at >= 0 && !inBloom(b.at)) {
      if (b.doing) over(s)
      ;[b.at, b.sits, b.doing] = [-1, 0, undefined]
    }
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
    // On her turn she makes haste, and then sits there until her game is over.
    if (!flyTo(b, c + PERCH.x, r + PERCH.y, s.due === 'bumblebee' ? 2 * go : go)) return
    if (s.due === 'bumblebee') ask(s, 'bumblebee', k, news)
    b.sits = b.doing ? Math.max(b.sits, dt) : (b.sits || sitsFor(s)) - dt
    raise(s, s.plots[b.at], DRINK[rank(s, 'deep-drink')] - 1, dt)
    if (b.sits <= 0) [b.last, b.at, b.sits] = [b.at, -1, 0]
  })
}
/** A click on the bumblebee that calls: she buzzes, the way bumblebees shake pollen loose by trembling their wings, for so many seconds; then she flies on. */
export function buzz(s: Garden, x: number, y: number, news: News[] = []): boolean {
  const c = s.call
  if (c?.kind !== 'bumblebee') return false
  // Once she buzzes the cursor swipes: a click meanwhile is part of that.
  if (c.swipe) return true
  const b = s.pollinators[c.k]
  if (!b || !s.plots[b.at] || Math.hypot(b.x - x, b.y - y) >= BUZZ_REACH) return false
  c.t = c.of = BUZZ_WINDOWS[rank(s, 'long-buzz')]
  c.swipe = { path: [{ x, y }], over: false }
  news.push({ kind: 'answered', by: 'bumblebee', x: b.x, y: b.y })
  return true
}
/** A swipe over the buzzing bumblebee: her flower gives some of its pollen at once, and with the buzz cells, every so many swipes it uses its power too. */
export function shake(s: Garden, rng: Rng, news: News[]) {
  const c = s.call!
  const b = s.pollinators[c.k]
  const p = s.plots[b.at]
  if (!p || (c.rest ?? 0) > 0) return
  c.hits = (c.hits ?? 0) + 1
  c.rest = BUZZ_REST
  // Humming, the flowers beside hers shake a little too.
  if (rank(s, 'buzz-wake')) for (const at of beside(b.at)) wake(s, at, [], rng, BUZZ_WAKE)
  const pollen = rateOf(s, b.at) * BUZZ_SECONDS * boostOf(p) * hiveTimes(s)
  c.given = (c.given ?? 0) + pollen
  earn(s, pollen)
  note(s, 'pollinators', pollen)
  light(p, 1)
  const every = BUZZ_POWER[Math.max(rank(s, 'buzz'), rank(s, 'deep-buzz'))]
  const power = !!every && c.hits % every === 0 && hasPower(p.species)
  if (power) setOff(s, b.at, rng, news)
  news.push({ kind: 'buzzed', x: b.x, y: b.y, at: b.at, pollen, power })
}
/** Boost a flower from now until its dust is gone; a stronger boost it already has stays. */
function raise(s: Garden, p: Plant | null, lift: number, dt: number) {
  if (!p || p.grown < 1 || ((p.glow ?? 0) > 0 && (p.lift ?? 0) > lift)) return
  p.lift = lift
  p.liftBy = 'pollinators'
  p.glow = dt * 1.5
}

/** Seconds a carpenter bee trembles in her last hum, and the most golden puffs she shakes loose with it. */
export const HUM_SECONDS = 0.7
const HUM_PUFFS = 24
function flyScouts(s: Garden, dt: number, rng: Rng, news: News[]) {
  for (const [k, b] of s.scouts.entries()) {
    if (b.doing === 'call') {
      weave(s, b, dt, rng)
      continue
    }
    if (b.doing === 'buzz') {
      // All she still carries flies off her at once, the more puffs the greater her hum.
      if (!b.circled && b.gives) drop(s, b.x, b.y, b.gives, Math.round(Math.min(HUM_PUFFS, 4 + 14 * (b.share ?? 1))), rng, 1.5)
      b.circled = (b.circled ?? 0) + dt
      if (b.circled >= HUM_SECONDS) [b.doing, b.circled] = ['fly', 0]
      continue
    }
    if (winters(s, b, dt, rng)) continue
    if (s.due === 'carpenter' && isIn(s, b)) ask(s, 'carpenter', k, news)
    else roam(s, b, dt, rng)
  }
}
/** The most puffs of either kind that lie about: what comes on top makes the nearest worth more. And seconds before the hand can catch one. */
const MOST_DROPS = 120
function lay(s: Garden, d: Drop) {
  d.id = ++s.lastId
  const all = (s.drops ??= [])
  const alike = all.filter((o) => !o.puff === !d.puff)
  if (alike.length < MOST_DROPS) all.push(d)
  else alike.reduce((near, o) => (Math.hypot(o.x - d.x, o.y - d.y) < Math.hypot(near.x - d.x, near.y - d.y) ? o : near)).worth += d.worth
}
export const DROP_LANDS = 0.5
/**
 * Golden pollen a carpenter bee shakes loose, in so many puffs. It is kept apart from the rest: were it left to the gatherers,
 * it would raise the income it is measured by.
 */
export function drop(s: Garden, x: number, y: number, pollen: number, many: number, rng: Rng, far = 1) {
  for (let k = 0; k < many; k++) {
    const a = ((k + rng()) / many) * Math.PI * 2
    const fast = (1.2 + rng() * 1.8) * far
    lay(s, { x, y, vx: Math.cos(a) * fast, vy: Math.sin(a) * fast, age: 0, sway: rng() * 6, worth: pollen / many })
  }
}
/** Golden puffs she shakes loose as well. */
export function shakeGold(s: Garden, x: number, y: number, many: number, rng: Rng, kind: 'golden' | 'silver' = 'golden') {
  for (let k = 0; k < many; k++) {
    const a = rng() * Math.PI * 2
    release(s, { kind, x, y, vx: Math.cos(a) * 0.5, vy: Math.sin(a) * 0.5, worth: wildWorth(s) * (kind === 'golden' ? goldTimes(s) : silverTimes(s)) }, rng)
  }
}
/** Dropped pollen flies out a little way and comes to rest. */
function rollDrops(s: Garden, dt: number) {
  const [lo, hi] = airEdges(s)
  const slows = Math.max(0, 1 - 3 * dt)
  for (const d of s.drops ?? []) {
    d.age += dt
    ;[d.vx, d.vy] = [d.vx * slows, d.vy * slows]
    d.x = Math.max(lo + 0.1, Math.min(hi - 0.1, d.x + d.vx * dt))
    d.y = Math.max(lo + 0.1, Math.min(hi - 0.1, d.y + d.vy * dt))
  }
}
/** The hand catches what lies near a point. */
function catchDrops(s: Garden, x: number, y: number, reach: number, rng: Rng, news: News[]): Drop[] {
  const caught = s.drops?.filter((d) => d.age > DROP_LANDS && inHand(s, d.puff?.kind ?? 'golden') && Math.hypot(d.x - x, d.y - y) < reach) ?? []
  if (!caught.length) return caught
  s.drops = s.drops!.filter((d) => !caught.includes(d))
  let gold = 0
  for (const d of caught) {
    if (!d.puff) {
      gold += d.worth
      continue
    }
    earn(s, d.worth)
    taken(s, d.puff, rng, news, true)
  }
  if (!gold) return caught
  foundGold(s)
  note(s, 'scouts', gold)
  pay(s, gold)
  return caught
}
/** What she drops is golden pollen like any other, so it goes into the codex. */
function foundGold(s: Garden) {
  if (!s.pollens.includes('golden')) s.pollens.push('golden')
}
/** What a carpenter bee's full hum is worth: so many seconds of what the bees bring home, and the more the richer gold is. */
export const giftOf = (s: Garden) => (Math.max(s.income, gardenRate(s) * hiveTimes(s)) * GIFT[rank(s, 'scout-dance')] * goldTimes(s)) / GOLD_TIMES[0]
/** Whether the bees go after a puff: not while it is new, and a shimmering one is the hand's alone. */
const forBees = (p: Puff) => p.age >= 0.6 && p.kind !== 'shimmer' && p.kind !== 'flake'
/** Seconds pollen lies in the garden before the honeybees come for it: the hand has it first. */
export const LIES = 3
/** The gatherers: out to the nearest puff nobody else is after, the best kinds first, and home when the basket is full. */
function flyBees(s: Garden, dt: number, rng: Rng, news: News[]): number {
  const basket = basketOf(rank(s, 'baskets'))
  const reach = honeyReach(s)
  const [lo, hi] = airEdges(s)
  // What has lain in the garden for a while is theirs too, but not while a carpenter bee is chased or by night.
  const lies = s.shimmer > 0 || s.call?.kind === 'carpenter' ? [] : (s.drops ?? []).filter((d) => d.age > LIES)
  for (const d of lies) d.id ??= ++s.lastId
  const all = [...s.puffs, ...lies] as (Puff | (Drop & { id: number; kind?: undefined }))[]
  const byId = new Map(all.map((p) => [p.id, p]))
  const wanted = new Set(s.bees.map((b) => b.to))
  const gone = new Set<number>()
  let home = 0
  const fly = (b: Bee, x: number, y: number) => flyTo(b, x, y, speed * dt)
  // In the cold of the snow they fly home and stay in.
  const cold = snowedIn(s)
  const speed = cold ? HOMEWARD : HONEY_SPEED
  for (const b of s.bees) {
    if (b.rest > 0) {
      // A bee in the hive in the snow stays in until it melts, never peeping out at the door.
      b.rest = cold ? Math.max(b.rest, 0.1) : b.rest - dt
      continue
    }
    let goal = b.to && !gone.has(b.to) && !cold ? byId.get(b.to) : undefined
    if (!goal && b.full < basket && !cold) {
      let best = 0
      for (const p of all) {
        if (wanted.has(p.id) || gone.has(p.id) || (p.kind && !forBees(p)) || p.x < lo - 0.3 || p.y < lo - MARGIN || p.x > hi + MARGIN || p.y > hi + MARGIN) continue
        const pull = (!p.kind || p.kind === 'flower' || p.kind === 'wild' || p.kind === 'bit' || p.kind === 'silver' || p.kind === 'swift' ? 1 : 4) / (0.6 + Math.hypot(p.x - b.x, p.y - b.y))
        if (pull > best) {
          best = pull
          goal = p
        }
      }
      if (goal) wanted.add(goal.id)
    }
    b.to = goal?.id ?? 0
    const take = (p: (typeof all)[number]) => {
      gone.add(p.id)
      // What lay in the garden clings to her coat and takes no room in the basket.
      if (!p.kind) {
        if (p.puff) {
          b.dark = (b.dark ?? 0) + p.worth
          taken(s, p.puff, rng, news)
        } else {
          b.gold = (b.gold ?? 0) + p.worth
          foundGold(s)
        }
        return
      }
      b.full++
      b.load += worthOf(s, p)
      taken(s, p, rng, news)
    }
    // Pollen round her leaps to her coat as she flies, as much as her basket still holds.
    if (!cold)
      for (const p of all) {
        if (p.kind && b.full >= basket) continue
        if (gone.has(p.id) || (p.kind && !forBees(p))) continue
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
      if (!goal.kind || b.full < basket) take(goal)
    } else if (fly(b, DOOR.x, DOOR.y)) {
      if (b.load) {
        home += b.load
        note(s, 'gatherers', b.load)
        earn(s, b.load)
        news.push({ kind: 'home', pollen: b.load })
      }
      const found = (b.gold ?? 0) + (b.dark ?? 0)
      if (found) {
        earn(s, found)
        if (b.gold) note(s, 'scouts', b.gold)
        news.push({ kind: 'home', pollen: found })
        delete b.gold
        delete b.dark
      }
      b.full = 0
      b.load = 0
      b.rest = cold ? 0.1 + rng() * COME_OUT : REST[rank(s, 'rest')]
    }
  }
  if (gone.size) {
    s.puffs = s.puffs.filter((p) => !gone.has(p.id))
    s.drops = s.drops?.filter((d) => !gone.has(d.id!))
  }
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
  settle(s)
  s.puffs = []
  const q = queenOf(s)
  if (q) q.flight = undefined
  delete s.call
  delete s.song
  delete s.night
  return got
}
