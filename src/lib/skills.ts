// The hive's honeycomb: everything pollen buys. Each skill is a cluster of cells, each cell one rank of it,
// and each cell is bought once the cell it grows from is. The rules that use the numbers live in garden.ts.
import { formatTimes } from './format'
import { FAMILIES, speciesIn, type FamilyId } from './species'

export type LikeId = `like-${FamilyId}`
export type SkillId =
  | 'gatherers' | 'baskets' | 'big-baskets' | 'wings' | 'wide-sweep' | 'rest' | 'species'
  | 'sweet-scent' | 'linger' | 'rich-meadow' | 'lush-meadow' | 'golden-scent' | 'pure-gold' | 'swift-scent' | 'gusts' | 'burst-scent' | 'big-bursts' | 'shimmer' | 'long-shimmer'
  | 'seed-wind' | 'seed-burst' | 'last-bloom' | 'keen-wind' | 'twin-seeds'
  | 'warm-hive' | 'warmer' | 'warm-reach' | 'hive-pull' | 'pull-strength' | 'rumble' | 'rumble-worth' | 'rumble-reach'
  | 'net' | 'strong-hands' | 'spree'
  | 'soil' | 'dark-soil' | 'deep-soil' | 'fire-soil' | 'old-soil' | 'land' | 'sprouts' | 'full-bloom' | 'star-shine' | 'star-care' | 'mix' | LikeId

export type Ranks = Partial<Record<SkillId, number>>

/** The hive's bees, one kind after another: each makes all pollen worth twice what the last one did. */
export const BEES = ['honeybee', 'bumblebee', 'mason-bee', 'carpenter-bee', 'orchid-bee'] as const
export type BeeId = (typeof BEES)[number]
export const BEE_NAMES: Record<BeeId, string> = {
  honeybee: 'Honeybees', bumblebee: 'Bumblebees', 'mason-bee': 'Mason bees', 'carpenter-bee': 'Carpenter bees', 'orchid-bee': 'Orchid bees',
}

// --- What the ranks do (index 0: none learned) ---

/** Widths of the garden, in patches. */
export const LANDS = [3, 5, 7, 9] as const
export const SOILS = ['soil', 'dark-soil', 'deep-soil', 'fire-soil', 'old-soil'] as const
/** Every cell of soil makes all flowers give this much more. */
export const SOIL_TIMES = 1.6
export const wingSpeed = (n: number) => 1.18 ** n
export const basketOf = (small: number, big: number) => 2 + small + 3 * big
export const REST = [2, 1.5, 1, 0.5]
/** How far round its catch a gatherer sweeps up more, in patches. */
export const WIDE_SWEEP = [0, 0.3, 0.45, 0.6, 0.8]
export const wildEvery = (n: number) => 2.6 / (1 + 0.25 * n)
export const LINGER = [13, 16, 20, 25]
export const wildTimes = (rich: number, lush: number) => (1 + 0.35 * rich) * 1.3 ** lush
export const goldChance = (n: number) => 0.03 + 0.02 * n
export const GOLD_TIMES = [10, 15, 20, 30, 50]
export const SWIFT = [0, 0.07, 0.11, 0.15]
export const BURST = [0, 0.05, 0.08, 0.12]
export const BURST_BITS = [8, 10, 12, 16]
export const GUSTS = [0, 90, 75, 60, 45, 30]
export const SHIMMER = [0, 1 / 90, 1 / 60, 1 / 40]
export const SHIMMER_SECONDS = [10, 15, 20]
export const seedEvery = (n: number) => 11 * 0.89 ** n
/** Seconds of its flower's pollen in a seed nobody catches. */
export const SEED_BURST = [0, 10, 20, 35, 60, 90]
/** Seconds of its pollen a flower gives back when it goes. */
export const LAST_BLOOM = [0, 20, 40, 60, 90, 120]
export const keenWind = (n: number) => 1 + 0.2 * n
export const TWINS = [0, 0.15, 0.3, 0.5]
/** How much more flowers on warm patches give: Warm hive alone, then Warmer. Past the first ring, half. */
export const WARMTH = [0.25, 0.5, 0.75, 1, 1.5]
export const PULL_REACH = [0, 1.6, 2.6, 99]
export const PULL = [0.2, 0.3, 0.4, 0.55, 0.75, 1, 1.4]
export const RUMBLE = [0, 90, 60, 45, 30]
/** Seconds of its pollen a rumble shakes from a flower. */
export const RUMBLE_WORTH = [10, 15, 20, 30, 45]
export const netReach = (n: number) => 0.5 + 0.16 * n
export const HAND = [2, 2.4, 2.8, 3.2, 3.6, 4, 4.5]
/** Each catch soon after the last is worth a tenth more, up to this. */
export const SPREE = [0, 0.25, 0.5, 0.75, 1]
export const growTimes = (n: number) => 1.5 ** n
export const DOUBLES = [0, 0.1, 0.2, 0.3, 0.4, 0.5]
export const starTimes = (n: number) => 1.6 + 0.05 * n
/** How much an upgraded like counts for, against a plain one. */
export const likeTimes = (n: number) => 1 + 0.4 * n

const percent = (x: number) => `${Math.round(x * 100)}%`
const wide = (n: number) => `${LANDS[n]} × ${LANDS[n]}`

// --- The skills ---

export interface Skill {
  id: SkillId
  name: string
  /** What its nth cell does. */
  effect: (n: number) => string
  /** The price of each cell. */
  prices: number[]
  /** Locked until a flower of this family is found. */
  family?: FamilyId
}

/** How much steeper prices climb the further out they are (the cells in the first minutes hardly change). */
const STEEP = 0.018
const round2 = (x: number) => Number((x ** (1 + STEEP * Math.log10(x))).toPrecision(2))
/** Prices of a cluster's cells, from its first to its last in even steps. */
const ladder = (cells: number, first: number, last: number) =>
  Array.from({ length: cells }, (_, k) => round2(first * (last / first) ** (cells > 1 ? k / (cells - 1) : 0)))
/** All the soils are one long ladder. */
const SOIL_FIRST = 40
const SOIL_STEP = 3

const likes = (id: string) => (n: number) => `${id} count ×${formatTimes(likeTimes(n))}`

export const SKILLS: Skill[] = [
  { id: 'gatherers', name: 'Gatherer bees', effect: (n) => (n === 1 ? '1 bee gathers pollen' : `${n} bees gather pollen`), prices: ladder(14, 12, 1e15) },
  { id: 'baskets', name: 'Baskets', effect: (n) => `${basketOf(n, 0)} puffs a trip`, prices: ladder(8, 60, 1e9) },
  { id: 'big-baskets', name: 'Big baskets', effect: (n) => `${basketOf(8, n)} puffs a trip`, prices: ladder(5, 8e9, 1e17) },
  { id: 'wings', name: 'Quick wings', effect: (n) => `Bees fly ×${formatTimes(wingSpeed(n))} as fast`, prices: ladder(8, 90, 1e12) },
  { id: 'wide-sweep', name: 'Wide sweep', effect: (n) => `Bees sweep up all pollen within ${WIDE_SWEEP[n]} patches`, prices: ladder(4, 5e3, 1e14) },
  { id: 'rest', name: 'Quick rest', effect: (n) => `Bees rest ${REST[n]}s between trips`, prices: ladder(3, 200, 1e8) },
  { id: 'species', name: 'New bees', effect: (n) => `${BEE_NAMES[BEES[n]]}: all pollen ×${2 ** n}`, prices: ladder(4, 2e4, 1e15) },

  { id: 'sweet-scent', name: 'Sweet scent', effect: (n) => `Wild pollen every ${wildEvery(n).toFixed(1)}s`, prices: ladder(5, 30, 1e8) },
  { id: 'linger', name: 'Linger', effect: (n) => `Pollen drifts for ${LINGER[n]}s`, prices: ladder(3, 150, 1e7) },
  { id: 'rich-meadow', name: 'Rich meadow', effect: (n) => `Wild pollen is worth ×${formatTimes(wildTimes(n, 0))}`, prices: ladder(6, 60, 1e8) },
  { id: 'lush-meadow', name: 'Lush meadow', effect: (n) => `Wild pollen is worth ×${formatTimes(wildTimes(6, n))}`, prices: ladder(7, 1e9, 1e19) },
  { id: 'golden-scent', name: 'Golden pollen', effect: (n) => `${percent(goldChance(n))} of all pollen is golden`, prices: ladder(5, 300, 1e12) },
  { id: 'pure-gold', name: 'Pure gold', effect: (n) => `Golden pollen is worth ×${GOLD_TIMES[n]}`, prices: ladder(4, 1e5, 1e16) },
  { id: 'swift-scent', name: 'Swift pollen', effect: (n) => `${percent(SWIFT[n])} of wild pollen is swift, worth ×4`, prices: ladder(3, 1e3, 1e9) },
  { id: 'gusts', name: 'Meadow gusts', effect: (n) => `A gust of wild pollen every ${GUSTS[n]}s`, prices: ladder(5, 4e3, 1e15) },
  { id: 'burst-scent', name: 'Bursting pollen', effect: (n) => `${percent(BURST[n])} of wild pollen bursts into ${BURST_BITS[0]}`, prices: ladder(3, 800, 1e9) },
  { id: 'big-bursts', name: 'Big bursts', effect: (n) => `Bursting pollen bursts into ${BURST_BITS[n]}`, prices: ladder(3, 1e5, 1e14) },
  {
    id: 'shimmer', name: 'Shimmering pollen', prices: ladder(3, 3e4, 1e13),
    effect: (n) => (n === 1 ? `1 wild puff in ${Math.round(1 / SHIMMER[n])} shimmers: for ${SHIMMER_SECONDS[0]}s everything puffs twice as fast` : `1 wild puff in ${Math.round(1 / SHIMMER[n])} shimmers`),
  },
  { id: 'long-shimmer', name: 'Long shimmer', effect: (n) => `A shimmer lasts ${SHIMMER_SECONDS[n]}s`, prices: ladder(2, 1e9, 1e16) },

  { id: 'seed-wind', name: 'Seed wind', effect: (n) => `A seed every ${seedEvery(n).toFixed(1)}s`, prices: ladder(9, 80, 1e14) },
  { id: 'seed-burst', name: 'Bursting seeds', effect: (n) => `A seed you don't catch bursts into ${SEED_BURST[n]}s of its flower's pollen`, prices: ladder(5, 500, 1e14) },
  { id: 'last-bloom', name: 'Last bloom', effect: (n) => `A flower that makes room gives ${LAST_BLOOM[n]}s of its pollen at once`, prices: ladder(5, 3e3, 1e15) },
  { id: 'keen-wind', name: 'Keen wind', effect: (n) => `New flowers come ×${formatTimes(keenWind(n))} as fast`, prices: ladder(6, 400, 1e17) },
  { id: 'twin-seeds', name: 'Twin seeds', effect: (n) => `${percent(TWINS[n])} of seeds come in pairs`, prices: ladder(3, 1e5, 1e16) },

  { id: 'warm-hive', name: 'Warm hive', effect: () => `Flowers on the 8 patches round the hive give +${percent(WARMTH[0])}`, prices: [100] },
  { id: 'warmer', name: 'Warmer', effect: (n) => `Warm flowers give +${percent(WARMTH[n])}`, prices: ladder(4, 1500, 1e15) },
  { id: 'warm-reach', name: 'Warm reach', effect: (n) => `The warmth reaches ${n + 1} patches out, at half past the first`, prices: ladder(3, 2e4, 1e14) },
  { id: 'hive-pull', name: 'Hive pull', effect: (n) => (n < 3 ? `The hive draws in pollen from ${Math.floor(PULL_REACH[n])} ${n === 1 ? 'patch' : 'patches'} out` : 'The hive draws in pollen from the whole garden'), prices: ladder(3, 2e3, 1e11) },
  { id: 'pull-strength', name: 'Strong pull', effect: (n) => `The hive pulls ×${formatTimes(PULL[n] / PULL[0])} as hard`, prices: ladder(6, 1e4, 1e17) },
  { id: 'rumble', name: 'Rumbling hive', effect: (n) => `Every ${RUMBLE[n]}s the hive rumbles and shakes pollen from the flowers round it`, prices: ladder(4, 1e3, 1e13) },
  { id: 'rumble-worth', name: 'Deep rumble', effect: (n) => `A rumble shakes ${RUMBLE_WORTH[n]}s of pollen from a flower`, prices: ladder(4, 2e4, 1e16) },
  { id: 'rumble-reach', name: 'Rumble reach', effect: (n) => `A rumble reaches ${n + 1} patches out`, prices: ladder(3, 5e3, 1e12) },

  { id: 'net', name: 'Wide hands', effect: (n) => `You catch pollen ×${formatTimes(netReach(n) / netReach(0))} as far round`, prices: ladder(5, 70, 1e13) },
  { id: 'strong-hands', name: 'Strong hands', effect: (n) => `Pollen you catch is worth ×${HAND[n]}`, prices: ladder(6, 400, 1e17) },
  { id: 'spree', name: 'Pollen spree', effect: (n) => `Each quick catch is worth 10% more than the last, up to +${percent(SPREE[n])}`, prices: ladder(4, 3e3, 1e14) },

  ...SOILS.map((id, k): Skill => ({
    id, name: ['Rich soil', 'Dark soil', 'Deep soil', 'Volcanic soil', 'Ancient soil'][k],
    effect: (n) => `All flowers give ×${formatTimes(SOIL_TIMES ** (8 * k + n))}`,
    prices: Array.from({ length: 8 }, (_, n) => round2(SOIL_FIRST * SOIL_STEP ** (8 * k + n))),
  })),
  { id: 'land', name: 'Larger garden', effect: (n) => `The garden grows to ${wide(n)} patches`, prices: [200, 8e4, 1e11].map(round2) },
  { id: 'sprouts', name: 'Quick sprouts', effect: (n) => `Seeds grow ×${formatTimes(growTimes(n))} as fast`, prices: ladder(4, 100, 1e10) },
  { id: 'full-bloom', name: 'Double blooms', effect: (n) => `${percent(DOUBLES[n])} of puffs come double`, prices: ladder(5, 1e3, 1e15) },
  { id: 'star-shine', name: 'Star shine', effect: (n) => `Each star makes a flower give ×${formatTimes(starTimes(n))}`, prices: ladder(5, 1e5, 1e18) },
  { id: 'star-care', name: 'Star care', effect: (n) => `Stars take ${n} ${n === 1 ? 'seed' : 'seeds'} fewer, at least 1`, prices: ladder(3, 1e7, 1e16) },
  { id: 'mix', name: 'Mixed borders', effect: (n) => `+${percent(0.25 * likeTimes(n))} for each other kind beside a flower`, prices: ladder(8, 250, 1e15) },
  ...FAMILIES.map((f, k): Skill => ({
    id: `like-${f.id}`, name: f.like, effect: likes(f.like), prices: ladder(6, 300 * 30 ** k, 300 * 30 ** k * 1e8), family: f.id,
  })),
]

const BY_ID = new Map(SKILLS.map((s) => [s.id, s]))
export const skill = (id: SkillId): Skill => BY_ID.get(id)!
export const skillIcon = (s: Skill) => s.family && speciesIn(s.family)[0].id

// --- The comb ---

/**
 * Where the cells are: each skill, the cell its first grows from, its cells in order as axial hexes round the
 * hive at (0, 0), and where the line to its first cell turns. One idea is one cluster of touching cells;
 * clusters never touch, and a line runs along the comb from the first cell of another (or from its last, for
 * an idea taken further). No cell sits behind a dearer one. The tests check all of this.
 */
type Hex = [number, number]
const LAYOUT: [SkillId, string, Hex[], Hex[]?][] = [
  ['gatherers', 'hive', [[-3, 3], [-4, 3], [-5, 3], [-5, 4], [-4, 4], [-3, 4], [-4, 5], [-5, 5], [-6, 5], [-6, 6], [-5, 6], [-4, 6], [-5, 7], [-6, 7]]],
  ['sweet-scent', 'hive', [[0, -3], [0, -4], [0, -5], [1, -5], [1, -4]]],
  ['soil', 'hive', [[0, 3], [0, 4], [0, 5], [0, 6], [1, 5], [1, 4], [1, 3], [1, 2]]],
  ['seed-wind', 'hive', [[-3, 0], [-3, -1], [-3, -2], [-4, -1], [-4, 0], [-4, 1], [-5, 1], [-5, 0], [-5, -1]]],
  ['warm-hive', 'hive', [[3, -3]]],
  ['net', 'hive', [[3, 0], [4, 0], [5, 0], [4, 1], [3, 1]]],
  ['linger', 'sweet-scent-1', [[2, -7], [3, -7], [3, -8]], [[2, -3]]],
  ['sprouts', 'soil-1', [[-2, 6], [-2, 7], [-2, 8], [-3, 8]], [[-2, 5]]],
  ['species', 'gatherers-1', [[-6, 9], [-7, 10], [-8, 11], [-8, 10]], [[-1, 3], [-3, 5], [-3, 6]]],
  ['rest', 'gatherers-1', [[-7, 2], [-8, 3], [-7, 3]], [[-3, 2]]],
  ['keen-wind', 'seed-wind-1', [[-7, 0], [-8, 1], [-9, 2], [-9, 1], [-8, 0], [-7, -1]], [[-2, -1], [-2, -3], [-4, -3]]],
  ['warmer', 'warm-hive-1', [[6, -3], [7, -4], [8, -5], [7, -5]]],
  ['hive-pull', 'warm-hive-1', [[7, -7], [8, -7], [8, -8]]],
  ['land', 'soil-1', [[-4, 11], [-5, 11], [-5, 12]], [[-1, 4], [-1, 8]]],
  ['seed-burst', 'seed-wind-1', [[-7, -3], [-8, -3], [-9, -3], [-9, -2], [-8, -2]], [[-2, -1], [-2, -3]]],
  ['golden-scent', 'sweet-scent-1', [[-1, -7], [0, -8], [1, -9], [1, -8], [0, -7]], [[-1, -3]]],
  ['rumble', 'warm-hive-1', [[4, -6], [5, -7], [6, -8], [5, -8]], [[3, -5]]],
  ['dark-soil', 'soil-8', [[2, 7], [1, 8], [0, 9], [-1, 10], [0, 10], [1, 9], [2, 8], [3, 7]], [[2, 2]]],
  ['strong-hands', 'net-1', [[7, -1], [7, -2], [8, -2], [8, -1], [9, -2], [9, -3]], [[4, -1]]],
  ['baskets', 'gatherers-1', [[-8, 5], [-9, 5], [-10, 5], [-11, 5], [-11, 6], [-10, 6], [-9, 6], [-8, 6]], [[-3, 2], [-5, 2]]],
  ['burst-scent', 'sweet-scent-1', [[4, -10], [4, -11], [3, -10]], [[-1, -3], [-1, -5]]],
  ['rich-meadow', 'sweet-scent-1', [[-3, -4], [-2, -5], [-3, -5], [-4, -4], [-4, -5], [-3, -6]], [[-1, -3], [-1, -4]]],
  ['wings', 'gatherers-1', [[-10, 9], [-10, 10], [-11, 10], [-11, 9], [-12, 10], [-12, 11], [-13, 11], [-13, 10]], [[-3, 2], [-5, 2], [-7, 4], [-7, 6]]],
  ['full-bloom', 'soil-1', [[3, 11], [4, 10], [5, 9], [4, 9], [3, 10]], [[-1, 4], [-1, 9], [-3, 11]]],
  ['mix', 'soil-1', [[5, 6], [5, 5], [6, 5], [6, 6], [7, 5], [7, 4], [8, 4], [8, 5]], [[-1, 4], [-1, 9], [-3, 11], [0, 11]]],
  ['spree', 'net-1', [[6, 1], [7, 1], [8, 1], [7, 2]], [[4, -1], [6, -1]]],
  ['big-bursts', 'burst-scent-1', [[6, -13], [6, -14], [5, -13]], [[6, -12]]],
  ['twin-seeds', 'keen-wind-1', [[-12, 3], [-12, 2], [-11, 2]], [[-7, 1], [-9, 3]]],
  ['star-shine', 'full-bloom-1', [[6, 11], [6, 12], [6, 13], [5, 13], [5, 12]]],
  ['rumble-worth', 'rumble-1', [[9, -10], [9, -11], [9, -12], [10, -12]], [[5, -6]]],
  ['lush-meadow', 'rich-meadow-6', [[-6, -6], [-7, -6], [-6, -7], [-5, -7], [-5, -8], [-6, -8], [-5, -9]]],
  ['pull-strength', 'hive-pull-1', [[10, -8], [11, -9], [12, -10], [12, -9], [11, -8], [10, -7]], [[7, -6], [8, -6]]],
  ['last-bloom', 'seed-burst-1', [[-10, -4], [-11, -4], [-12, -4], [-12, -3], [-11, -3]], [[-7, -4]]],
  ['big-baskets', 'baskets-8', [[-13, 7], [-14, 7], [-15, 7], [-15, 8], [-14, 8]], [[-9, 7]]],
  ['warm-reach', 'warmer-1', [[10, -5], [11, -6], [11, -5]], [[8, -3]]],
  ['rumble-reach', 'rumble-1', [[6, -10], [7, -11], [6, -11]], [[4, -8]]],
  ['shimmer', 'burst-scent-1', [[3, -12], [2, -12], [3, -13]], [[6, -12]]],
  ['deep-soil', 'dark-soil-8', [[10, 3], [10, 4], [10, 5], [10, 6], [11, 5], [11, 4], [11, 3], [11, 2]], [[3, 6], [6, 3]]],
  ['like-daisy', 'mix-1', [[11, 7], [12, 6], [12, 7], [11, 8], [12, 8], [13, 7]], [[5, 7]]],
  ['wide-sweep', 'wings-1', [[-11, 12], [-12, 13], [-13, 14], [-13, 13]], [[-8, 9]]],
  ['swift-scent', 'golden-scent-1', [[-1, -10], [-2, -10], [-2, -9]]],
  ['pure-gold', 'golden-scent-1', [[0, -12], [0, -13], [0, -14], [1, -14]], [[-1, -9], [0, -10]]],
  ['gusts', 'swift-scent-1', [[-4, -11], [-5, -11], [-6, -11], [-5, -12], [-4, -12]], [[-1, -11]]],
  ['fire-soil', 'deep-soil-8', [[11, -1], [12, -1], [13, -1], [13, -2], [12, -2], [11, -2], [12, -3], [13, -3]]],
  ['star-care', 'star-shine-1', [[9, 11], [8, 12], [9, 12]]],
  ['like-tulip', 'like-daisy-1', [[13, 9], [14, 9], [13, 10], [12, 10], [12, 11], [13, 11]], [[9, 9]]],
  ['long-shimmer', 'shimmer-1', [[4, -15], [4, -16]], [[4, -13]]],
  ['like-rose', 'like-tulip-1', [[16, 6], [17, 5], [16, 5], [15, 6], [15, 5], [16, 4]]],
  ['old-soil', 'fire-soil-8', [[14, 0], [15, 0], [16, 0], [15, 1], [14, 1], [13, 1], [13, 2], [14, 2]], [[14, -3]]],
  ['like-lily', 'like-rose-1', [[16, 11], [15, 11], [15, 12], [16, 12], [15, 13], [14, 13]]],
  ['like-bell', 'like-lily-1', [[19, 11], [20, 11], [19, 12], [18, 12], [18, 13], [19, 13]]],
  ['like-iris', 'like-bell-1', [[19, 8], [18, 8], [17, 8], [18, 7], [19, 7], [20, 7]]],
  ['like-orchid', 'like-iris-1', [[18, 15], [18, 16], [17, 16], [17, 15], [16, 16], [16, 17]], [[21, 8], [21, 12]]],
]

export interface Cell {
  id: string
  skill: SkillId
  /** Which rank of the skill it is, from 1. */
  n: number
  at: Hex
  price: number
  /** The cell it grows from, or 'hive'. */
  from: string
  via: Hex[]
}

export const CELLS: Cell[] = LAYOUT.flatMap(([id, from, spots, via]) =>
  spots.map((at, k): Cell => ({ id: `${id}-${k + 1}`, skill: id, n: k + 1, at, price: skill(id).prices[k], from: k ? `${id}-${k}` : from, via: k ? [] : (via ?? []) })),
)
const CELL_BY_ID = new Map(CELLS.map((c) => [c.id, c]))
export const cell = (id: string): Cell | undefined => CELL_BY_ID.get(id)
export const cellEffect = (c: Cell) => skill(c.skill).effect(c.n)
export const isLearned = (ranks: Ranks, c: Cell) => (ranks[c.skill] ?? 0) >= c.n

/** What a cell still waits for, or null once only its pollen is missing. */
export function waitsFor(ranks: Ranks, families: Set<FamilyId>, c: Cell): string | null {
  const from = cell(c.from)
  if (from && !isLearned(ranks, from)) return skill(from.skill).name
  const f = skill(c.skill).family
  return f && !families.has(f) ? FAMILIES.find((x) => x.id === f)!.name : null
}

/** Ranks as they were in the first garden's shop, turned into cells worth about as much. */
export function ranksFromShop(old: Record<string, number>): Ranks {
  const had = (id: string) => old[id] ?? 0
  const out: Ranks = {}
  const give = (id: SkillId, n: number) => {
    const most = skill(id).prices.length
    const got = Math.min(most, Math.max(0, Math.round(n)))
    if (got) out[id] = Math.max(out[id] ?? 0, got)
    return Math.max(0, Math.round(n) - most)
  }
  give('gatherers', had('bees'))
  give('big-baskets', give('baskets', had('baskets')))
  give('wings', had('wings'))
  give('species', had('species'))
  give('land', had('land'))
  give('seed-wind', had('seeds'))
  give('lush-meadow', give('rich-meadow', had('breeze')))
  give('sweet-scent', Math.ceil(had('breeze') / 3))
  give('swift-scent', had('breeze') >= 1 ? 1 : 0)
  give('burst-scent', had('breeze') >= 2 ? 1 : 0)
  give('gusts', had('gusts'))
  give('pure-gold', give('golden-scent', had('gold')))
  give('net', had('net'))
  give('mix', had('mix') * 0.625)
  for (const f of FAMILIES) give(`like-${f.id}`, had(`like-${f.id}`) * 0.625)
  let soil = Math.round((had('soil') * Math.log(1.35)) / Math.log(SOIL_TIMES))
  for (const id of SOILS) soil = give(id, soil)
  // A cell comes with every cell it grows from.
  for (const c of CELLS) {
    if ((out[c.skill] ?? 0) < c.n) continue
    for (let up = cell(c.from); up; up = cell(up.from)) out[up.skill] = Math.max(out[up.skill] ?? 0, up.n)
  }
  return out
}
