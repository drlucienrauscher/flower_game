// The hive's honeycomb: everything pollen buys. Each skill is a cluster of cells, each cell one rank of it,
// and each cell is bought once the cell it grows from is. The rules that use the numbers live in garden.ts.
import { formatTimes } from './format'
import { FAMILIES, species, speciesIn, type FamilyId } from './species'

export type LikeId = `like-${FamilyId}`
/** The chance that a family's buds open as its next kind, and that the buds of the family before open as its first. */
export type StepId = `step-${FamilyId}`
export type CrossId = `cross-${Exclude<FamilyId, 'daisy'>}`
export type SkillId =
  | 'pollen' | 'buds'
  | 'gatherers' | 'baskets' | 'big-baskets' | 'wings' | 'wide-sweep' | 'rest' | 'species'
  | 'queen' | 'brood' | 'royal-scent' | 'royal-jelly'
  | 'scouts' | 'scout-trips' | 'scout-dance' | 'long-dance' | 'scout-gold'
  | 'pollinators' | 'dust' | 'deep-drink' | 'shared-bloom' | 'favourites'
  | 'sweet-scent' | 'linger' | 'rich-meadow' | 'lush-meadow' | 'golden-scent' | 'pure-gold' | 'swift-scent' | 'gusts' | 'burst-scent' | 'big-bursts' | 'shimmer' | 'long-shimmer'
  | 'eager-buds' | 'bud-burst' | 'self-open' | StepId | CrossId
  | 'warm-hive' | 'warmer' | 'warm-reach' | 'hive-pull' | 'pull-strength' | 'rumble' | 'rumble-worth' | 'rumble-reach'
  | 'soil' | 'dark-soil' | 'deep-soil' | 'fire-soil' | 'old-soil' | 'land' | 'grand-garden' | 'sprouts' | 'busy' | 'full-bloom' | 'kinds' | 'mix' | LikeId

/** The skills with an icon of their own; the others show a flower or a bee. */
export type PlainSkillId = Exclude<SkillId, LikeId | StepId | CrossId | 'species'>

export type Ranks = Partial<Record<SkillId, number>>

/** The hive's bees, one kind after another: each makes all pollen worth twice what the last one did. */
export const BEES = ['honeybee', 'bumblebee', 'mason-bee', 'carpenter-bee', 'orchid-bee'] as const
export type BeeId = (typeof BEES)[number]
export const BEE_NAMES: Record<BeeId, string> = {
  honeybee: 'Honeybees', bumblebee: 'Bumblebees', 'mason-bee': 'Mason bees', 'carpenter-bee': 'Carpenter bees', 'orchid-bee': 'Orchid bees',
}

/** The kinds the pollinators are, one after another as they join, and the families each loves. */
export const POLLINATORS: BeeId[] = ['honeybee', 'bumblebee', 'mason-bee', 'carpenter-bee', 'orchid-bee', 'honeybee', 'bumblebee', 'mason-bee']
/** The kind of the nth pollinator: the kinds come round again. */
export const pollinatorKind = (n: number) => POLLINATORS[n % POLLINATORS.length]
export const LOVES: Record<BeeId, FamilyId[]> = {
  honeybee: ['daisy'], bumblebee: ['tulip', 'bell'], 'mason-bee': ['rose'], 'carpenter-bee': ['lily', 'iris'], 'orchid-bee': ['orchid'],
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
/** What a flower gives while a pollinator sits on it, and the seconds that lasts once the bee is gone. */
export const DRINK = [2, 2.5, 3, 3.5, 4, 5]
export const DUST = [0, 4, 8, 14, 20]
/** The share of a bee's boost that the flowers round it get: those right beside it at first, then all eight. */
export const SHARED = [0, 0.5, 0.5, 0.75, 1]
/** How much more a bee's boost counts on a flower it loves. */
export const LOVED = [1, 1.5, 2, 2.5, 3]
/** The bees the queen can raise. */
export const ROLES = ['gatherers', 'pollinators', 'scouts'] as const
export type Role = (typeof ROLES)[number]
/** Seconds between the queen's eggs with no flower in bloom (each kind in bloom makes it a tenth sooner), how many of her bees the hive holds, how fast all bees fly, and how many eggs are royal. */
export const EGG_EVERY = 120
export const BROOD = [5, 8, 12, 16, 24]
export const ROYAL_SCENT = [1, 1.15, 1.3, 1.5, 1.75]
export const JELLY = [0, 0.1, 0.2, 0.35]
/** A royal bee is worth this many of its kind. */
export const ROYAL = 3
/** Seconds a scout is away in the meadow; how much its dance raises the chance of a new kind; for how many buds; and the golden puffs it brings back. */
export const TRIP = [60, 45, 32, 22]
export const DANCE = [2, 2.5, 3, 4]
export const DANCE_BUDS = [1, 2, 3]
export const FINDS = [0, 2, 4, 7]
/** Seconds between two puffs of wild pollen (more often while there is no other), and of a flower. */
export const FIRST_WILD = 6
export const WILD_EVERY = [12, 8, 5.5, 4, 2.6, 1.6]
export const PUFF_EVERY = [6, 5.3, 4.7, 4.1, 3.6, 3.2, 2.8]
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
/** How many puffs a bud takes, against none learned. */
export const budTimes = (n: number) => 0.9 ** n
/** How many of a family's buds open as the next kind of it: none before it is learned. */
export const STEP = [0, 0.1, 0.2, 0.3, 0.4, 0.5]
/** How many buds of one family open as the first flower of the family after. */
export const CROSS = [0, 0.08, 0.13, 0.2]
/** Puffs of its flower's pollen that fly when a bud opens. */
export const BUD_POP = [4, 6, 9, 12, 16, 20]
/** Seconds until a bud opens by itself. */
export const SELF_OPEN = [Infinity, 60, 40, 25, 12, 4]
/** How much more flowers on warm patches give: Warm hive alone, then Warmer. Past the first ring, half. */
export const WARMTH = [0.25, 0.5, 0.75, 1, 1.5]
export const PULL_REACH = [0, 1.6, 2.6, 99]
export const PULL = [0.2, 0.3, 0.4, 0.55, 0.75, 1, 1.4]
export const RUMBLE = [0, 90, 60, 45, 30]
/** Seconds of its pollen a rumble shakes from a flower. */
export const RUMBLE_WORTH = [10, 15, 20, 30, 45]
export const growTimes = (n: number) => 1.5 ** n
/** Every different flower in the garden multiplies all flowers by this: one more kind always beats one more of the best. */
export const VARIETY = [1, 1.25, 1.28, 1.3, 1.32, 1.35]
export const DOUBLES = [0, 0.1, 0.2, 0.3, 0.4, 0.5]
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
const STEEP = 0.042
const round2 = (x: number) => Number((x ** (1 + STEEP * Math.log10(x))).toPrecision(2))
/** Prices of a cluster's cells, from its first to its last in even steps. */
const ladder = (cells: number, first: number, last: number) =>
  Array.from({ length: cells }, (_, k) => round2(first * (last / first) ** (cells > 1 ? k / (cells - 1) : 0)))
/** All the soils are one long ladder. */
const SOIL_FIRST = 40
const SOIL_STEP = 3

/** The first price of each family's road: its first flower from the buds of the one before. */
const ROAD_FIRST = [40, 5e3, 6e5, 4e7, 2e9, 3e10, 5e11]
const STEP_NAMES: Record<FamilyId, string> = {
  daisy: 'Daisy chain', tulip: 'Tulip fever', rose: 'Rose breeding', lily: 'Lily breeding', bell: 'Bell ringing', iris: 'Iris breeding', orchid: 'Orchid hunting',
}

const likes = (id: string) => (n: number) => `${id} count ×${formatTimes(likeTimes(n))}`

export const SKILLS: Skill[] = [
  { id: 'pollen', name: 'Pollen', effect: () => `Every flower releases pollen, a puff each ${PUFF_EVERY[0]}s`, prices: [5] },
  { id: 'buds', name: 'Buds', effect: () => 'Pollen caught from a flower swells its bud. A full bud opens into another flower', prices: [8] },
  { id: 'gatherers', name: 'Gatherer bees', effect: (n) => (n === 1 ? '1 bee gathers pollen' : `${n} bees gather pollen`), prices: ladder(14, 12, 1e15) },
  { id: 'baskets', name: 'Baskets', effect: (n) => `${basketOf(n, 0)} puffs a trip`, prices: ladder(8, 160, 1e9) },
  { id: 'big-baskets', name: 'Big baskets', effect: (n) => `${basketOf(8, n)} puffs a trip`, prices: ladder(5, 8e9, 1e17) },
  { id: 'wings', name: 'Quick wings', effect: (n) => `Bees fly ×${formatTimes(wingSpeed(n))} as fast`, prices: ladder(8, 250, 1e12) },
  { id: 'wide-sweep', name: 'Wide sweep', effect: (n) => `Bees sweep up all pollen within ${WIDE_SWEEP[n]} patches`, prices: ladder(4, 5e3, 1e14) },
  { id: 'rest', name: 'Quick rest', effect: (n) => `Bees rest ${REST[n]}s between trips`, prices: ladder(3, 500, 1e8) },
  { id: 'species', name: 'New bees', effect: (n) => `${BEE_NAMES[BEES[n]]}: all pollen ×${2 ** n}`, prices: ladder(4, 2e4, 1e15) },

  { id: 'queen', name: 'The queen', effect: () => `She lays an egg every ${EGG_EVERY}s, sooner for every kind in bloom. Up to ${BROOD[0]} bees hatch`, prices: [3e7] },
  { id: 'brood', name: 'Larger brood', effect: (n) => `Up to ${BROOD[n]} of her bees`, prices: ladder(4, 1e8, 1e16) },
  { id: 'royal-scent', name: 'Royal scent', effect: (n) => `All bees fly ×${formatTimes(ROYAL_SCENT[n])} as fast`, prices: ladder(4, 3e8, 1e17) },
  { id: 'royal-jelly', name: 'Royal jelly', effect: (n) => `${percent(JELLY[n])} of her eggs hatch a royal bee, worth ${ROYAL} of its kind`, prices: ladder(3, 1e9, 1e17) },
  {
    id: 'scouts', name: 'Scouts', prices: ladder(3, 1e4, 1e9), family: 'tulip',
    effect: (n) => `${n === 1 ? '1 scout flies' : `${n} scouts fly`} into the meadow and dances over a flower: its next bud is ×${DANCE[0]} as likely to be new`,
  },
  { id: 'scout-trips', name: 'Quick trips', effect: (n) => `Scouts come back after ${TRIP[n]}s`, prices: ladder(3, 3e4, 1e11) },
  { id: 'scout-dance', name: 'Strong dance', effect: (n) => `A dance makes a new kind ×${formatTimes(DANCE[n])} as likely`, prices: ladder(3, 1e5, 1e13) },
  { id: 'long-dance', name: 'Long dance', effect: (n) => `A dance counts for the next ${DANCE_BUDS[n]} buds`, prices: ladder(2, 3e5, 1e12) },
  { id: 'scout-gold', name: 'Golden finds', effect: (n) => `Scouts bring back ${FINDS[n]} puffs of golden pollen`, prices: ladder(3, 1e6, 1e14) },
  { id: 'pollinators', name: 'Pollinators', effect: (n) => `${n === 1 ? '1 bee flies' : `${n} bees fly`} from flower to flower. The one it sits on gives ×${DRINK[0]}`, prices: ladder(8, 300, 1e15) },
  { id: 'dust', name: 'Pollen dust', effect: (n) => `A flower's boost lasts ${DUST[n]}s after its pollinator leaves`, prices: ladder(4, 900, 1e12) },
  { id: 'deep-drink', name: 'Deep drink', effect: (n) => `The flower a pollinator sits on gives ×${formatTimes(DRINK[n])}`, prices: ladder(5, 2.5e3, 1e15) },
  { id: 'shared-bloom', name: 'Shared bloom', effect: (n) => `The ${n === 1 ? '4 flowers beside' : '8 flowers round'} a pollinator's get ${percent(SHARED[n])} of its boost`, prices: ladder(4, 1e4, 1e15) },
  {
    id: 'favourites', name: 'Favourite flowers', prices: ladder(4, 5e4, 1e16),
    effect: (n) => `Pollinators boost what they love ×${formatTimes(LOVED[n])} as much${n === 1 ? `: ${BEES.map((b) => `${BEE_NAMES[b].toLowerCase()} ${LOVES[b].map((f) => FAMILIES.find((x) => x.id === f)!.name.toLowerCase()).join(' and ')}`).join(', ')}` : ''}`,
  },

  { id: 'sweet-scent', name: 'Sweet scent', effect: (n) => `Wild pollen every ${WILD_EVERY[n]}s`, prices: ladder(5, 50, 1e8) },
  { id: 'linger', name: 'Linger', effect: (n) => `Pollen drifts for ${LINGER[n]}s`, prices: ladder(3, 150, 1e7) },
  { id: 'rich-meadow', name: 'Rich meadow', effect: (n) => `Wild pollen is worth ×${formatTimes(wildTimes(n, 0))}`, prices: ladder(6, 80, 1e8) },
  { id: 'lush-meadow', name: 'Lush meadow', effect: (n) => `Wild pollen is worth ×${formatTimes(wildTimes(6, n))}`, prices: ladder(7, 1e9, 1e19) },
  { id: 'golden-scent', name: 'Golden pollen', effect: (n) => `${percent(goldChance(n))} of all pollen is golden`, prices: ladder(5, 800, 1e12) },
  { id: 'pure-gold', name: 'Pure gold', effect: (n) => `Golden pollen is worth ×${GOLD_TIMES[n]}`, prices: ladder(4, 3e5, 1e16) },
  { id: 'swift-scent', name: 'Swift pollen', effect: (n) => `${percent(SWIFT[n])} of wild pollen is swift, worth ×4`, prices: ladder(3, 1.5e3, 1e9) },
  { id: 'gusts', name: 'Meadow gusts', effect: (n) => `A gust of wild pollen every ${GUSTS[n]}s`, prices: ladder(5, 4e3, 1e15) },
  { id: 'burst-scent', name: 'Bursting pollen', effect: (n) => `${percent(BURST[n])} of wild pollen bursts into ${BURST_BITS[0]}`, prices: ladder(3, 300, 1e9) },
  { id: 'big-bursts', name: 'Big bursts', effect: (n) => `Bursting pollen bursts into ${BURST_BITS[n]}`, prices: ladder(3, 1e6, 1e14) },
  {
    id: 'shimmer', name: 'Shimmering pollen', prices: ladder(3, 3e4, 1e13),
    effect: (n) => (n === 1 ? `1 wild puff in ${Math.round(1 / SHIMMER[n])} shimmers: for ${SHIMMER_SECONDS[0]}s everything puffs twice as fast` : `1 wild puff in ${Math.round(1 / SHIMMER[n])} shimmers`),
  },
  { id: 'long-shimmer', name: 'Long shimmer', effect: (n) => `A shimmer lasts ${SHIMMER_SECONDS[n]}s`, prices: ladder(2, 1e9, 1e16) },

  { id: 'eager-buds', name: 'Eager buds', effect: (n) => `Buds take ${percent(1 - budTimes(n))} less pollen`, prices: ladder(9, 60, 1e14) },
  { id: 'bud-burst', name: 'Bursting buds', effect: (n) => `A bud opens with ${BUD_POP[n]} puffs of pollen`, prices: ladder(5, 500, 1e14) },
  { id: 'self-open', name: 'Morning sun', effect: (n) => `Buds open by themselves after ${SELF_OPEN[n]}s, but a new flower's waits for you`, prices: ladder(5, 3e3, 1e15) },
  ...FAMILIES.map((f, k): Skill => ({
    id: `step-${f.id}`, name: STEP_NAMES[f.id], effect: (n) => `${percent(STEP[n])} of ${f.id} buds open as the next kind of ${f.id}`,
    prices: ladder(5, ROAD_FIRST[k] * (k ? 2 : 1), k ? ROAD_FIRST[k] * 1e7 : 1e9), family: f.id,
  })),
  ...FAMILIES.slice(1).map((f, k): Skill => ({
    id: `cross-${f.id as Exclude<FamilyId, 'daisy'>}`, name: `${f.name} from ${FAMILIES[k].name.toLowerCase()}`,
    effect: (n) => `${percent(CROSS[n])} of ${FAMILIES[k].id} buds open as a ${species(speciesIn(f.id)[0].id).name}`, prices: ladder(3, ROAD_FIRST[k + 1], ROAD_FIRST[k + 1] * 1e5),
  })),

  { id: 'warm-hive', name: 'Warm hive', effect: () => `Flowers on the 8 patches round the hive give +${percent(WARMTH[0])}`, prices: [500] },
  { id: 'warmer', name: 'Warmer', effect: (n) => `Warm flowers give +${percent(WARMTH[n])}`, prices: ladder(4, 1500, 1e15) },
  { id: 'warm-reach', name: 'Warm reach', effect: (n) => `The warmth reaches ${n + 1} patches out, at half past the first`, prices: ladder(3, 2e4, 1e14) },
  { id: 'hive-pull', name: 'Hive pull', effect: (n) => (n < 3 ? `The hive draws in pollen from ${Math.floor(PULL_REACH[n])} ${n === 1 ? 'patch' : 'patches'} out` : 'The hive draws in pollen from the whole garden'), prices: ladder(3, 2e3, 1e11) },
  { id: 'pull-strength', name: 'Strong pull', effect: (n) => `The hive pulls ×${formatTimes(PULL[n] / PULL[0])} as hard`, prices: ladder(6, 1e4, 1e17) },
  { id: 'rumble', name: 'Rumbling hive', effect: (n) => `Every ${RUMBLE[n]}s the hive rumbles and shakes pollen from the flowers round it`, prices: ladder(4, 1e3, 1e13) },
  { id: 'rumble-worth', name: 'Deep rumble', effect: (n) => `A rumble shakes ${RUMBLE_WORTH[n]}s of pollen from a flower`, prices: ladder(4, 2e4, 1e16) },
  { id: 'rumble-reach', name: 'Rumble reach', effect: (n) => `A rumble reaches ${n + 1} patches out`, prices: ladder(3, 5e3, 1e12) },

  ...SOILS.map((id, k): Skill => ({
    id, name: ['Rich soil', 'Dark soil', 'Deep soil', 'Volcanic soil', 'Ancient soil'][k],
    effect: (n) => `All flowers give ×${formatTimes(SOIL_TIMES ** (8 * k + n))}`,
    prices: Array.from({ length: 8 }, (_, n) => round2(SOIL_FIRST * SOIL_STEP ** (8 * k + n))),
  })),
  { id: 'land', name: 'Larger garden', effect: (n) => `The garden grows to ${wide(n)} patches`, prices: [200, 2e5].map(round2) },
  { id: 'grand-garden', name: 'Grand garden', effect: () => `The garden grows to ${wide(3)} patches`, prices: [2e9] },
  { id: 'sprouts', name: 'Quick sprouts', effect: (n) => `New flowers grow ×${formatTimes(growTimes(n))} as fast`, prices: ladder(4, 450, 1e10) },
  { id: 'busy', name: 'Busy blooms', effect: (n) => `A flower puffs pollen every ${PUFF_EVERY[n]}s`, prices: ladder(6, 500, 1e10) },
  { id: 'full-bloom', name: 'Double blooms', effect: (n) => `${percent(DOUBLES[n])} of puffs come double`, prices: ladder(5, 1e3, 1e15) },
  { id: 'kinds', name: 'Flower medley', effect: (n) => `All flowers give ×${VARIETY[n]} for each different flower in the garden`, prices: ladder(5, 50, 1e16) },
  { id: 'mix', name: 'Mixed borders', effect: (n) => `+${percent(0.25 * likeTimes(n))} for each other kind beside a flower`, prices: ladder(8, 250, 1e15) },
  ...FAMILIES.map((f, k): Skill => ({
    id: `like-${f.id}`, name: f.like, effect: likes(f.like), prices: ladder(6, 300 * 30 ** k, 300 * 30 ** k * 1e8), family: f.id,
  })),
]

const BY_ID = new Map(SKILLS.map((s) => [s.id, s]))
export const skill = (id: SkillId): Skill => BY_ID.get(id)!
/** The flower on a skill's cells: a family's own skills show their first flowers. */
export const skillFlower = (s: Skill) => {
  const [kind, f] = s.id.split('-')
  return kind === 'step' ? speciesIn(f as FamilyId)[1].id : kind === 'like' || kind === 'cross' ? speciesIn(f as FamilyId)[0]?.id : undefined
}

// --- The comb ---

/**
 * Where the cells are: each skill, the cell its first grows from, its cells in order as axial hexes round the
 * hive at (0, 0), and where the line to its first cell turns. One idea is one cluster of touching cells;
 * clusters never touch, and a line runs along the comb from an early cell of another (or from its last, for
 * an idea taken further), and only ever bends gently. No cell sits behind a dearer one, and none opens more
 * than three others: ideas come in chains, a few at a time. The tests check all of this.
 */
type Hex = [number, number]
const LAYOUT: [SkillId, string, Hex[], Hex[]?][] = [
  ['pollen', 'hive', [[-3, 0]]],
  ['buds', 'pollen-1', [[-5, 0]]],
  ['gatherers', 'hive', [[-2, 2], [-3, 3], [-4, 4], [-3, 4], [-2, 3], [-1, 2], [-1, 3], [-2, 4], [-3, 5], [-2, 5], [-1, 4], [0, 3], [0, 4], [-1, 5]]],
  ['warm-hive', 'hive', [[2, -2]]],
  ['sweet-scent', 'hive', [[0, -2], [1, -3], [2, -4], [1, -4], [0, -3]]],
  ['soil', 'hive', [[3, 2], [4, 2], [5, 2], [6, 2], [5, 3], [4, 3], [3, 3], [2, 3]], [[0, 2]]],
  ['eager-buds', 'step-daisy-1', [[-7, -3], [-7, -4], [-8, -3], [-8, -4], [-7, -5], [-7, -6], [-8, -5], [-8, -6], [-7, -7]], [[-6, -1], [-6, -3]]],
  ['dark-soil', 'soil-8', [[2, 5], [3, 5], [4, 5], [5, 5], [4, 6], [3, 6], [2, 6], [1, 6]]],
  ['baskets', 'gatherers-2', [[-5, 3], [-6, 3], [-7, 3], [-8, 3], [-7, 2], [-6, 2], [-5, 2], [-4, 2]]],
  ['wings', 'baskets-1', [[-7, 5], [-8, 6], [-9, 7], [-10, 8], [-9, 8], [-8, 7], [-7, 6], [-6, 5]]],
  ['rich-meadow', 'sweet-scent-1', [[-3, -2], [-2, -3], [-3, -3], [-4, -2], [-4, -3], [-3, -4]]],
  ['linger', 'rich-meadow-1', [[-5, -4], [-4, -5], [-5, -5]], [[-4, -1], [-5, -1]]],
  ['land', 'kinds-1', [[6, 0], [7, 0]], [[2, 1], [5, 1]]],
  ['burst-scent', 'linger-1', [[-3, -7], [-2, -8], [-3, -8]], [[-4, -4], [-3, -5]]],
  ['hive-pull', 'rumble-1', [[6, -6], [7, -7], [6, -7]]],
  ['sprouts', 'soil-3', [[8, 1], [9, 0], [10, -1], [9, -1]], [[6, 1]]],
  ['step-daisy', 'buds-1', [[-7, 0], [-8, 0], [-9, 0], [-8, -1], [-7, -1]]],
  ['rumble', 'warm-hive-1', [[4, -4], [5, -4], [6, -4], [5, -3]]],
  ['full-bloom', 'busy-1', [[6, 6], [6, 7], [6, 8], [7, 7], [7, 6]], [[6, 5]]],
  ['kinds', 'hive', [[2, 0], [3, 0], [4, 0], [4, -1], [3, -1]]],
  ['golden-scent', 'burst-scent-1', [[2, -11], [2, -12], [2, -13], [3, -13], [3, -12]], [[-2, -7]]],
  ['rest', 'wings-1', [[-9, 5], [-10, 6], [-10, 5]]],
  ['busy', 'sprouts-1', [[8, 3], [9, 2], [9, 3], [8, 4], [9, 4], [10, 3]]],
  ['bud-burst', 'eager-buds-1', [[-10, -2], [-11, -2], [-10, -3], [-11, -3], [-12, -3]], [[-8, -2]]],
  ['warmer', 'warm-hive-1', [[6, -2], [7, -3], [8, -4], [8, -3]]],
  ['species', 'wide-sweep-1', [[-12, 11], [-12, 12], [-12, 13], [-13, 13]]],
  ['mix', 'land-1', [[10, -4], [11, -4], [11, -3], [12, -4], [12, -5], [11, -5], [10, -5], [11, -6]]],
  ['like-daisy', 'mix-1', [[12, -2], [13, -3], [13, -2], [14, -3], [14, -2], [13, -1]], [[10, -2]]],
  ['rumble-worth', 'rumble-reach-1', [[7, -9], [7, -10], [7, -11], [8, -11]]],
  ['warm-reach', 'warmer-1', [[9, -6], [10, -7], [9, -7]], [[6, -3]]],
  ['big-bursts', 'burst-scent-2', [[0, -10], [-1, -10], [0, -11]]],
  ['self-open', 'bud-burst-1', [[-9, -7], [-10, -6], [-11, -5], [-11, -6], [-10, -7]], [[-9, -3]]],
  ['pull-strength', 'hive-pull-1', [[10, -9], [11, -10], [10, -10], [9, -9], [9, -10], [10, -11]], [[7, -6]]],
  ['lush-meadow', 'rich-meadow-6', [[-1, -6], [0, -7], [1, -8], [2, -9], [1, -9], [0, -8], [-1, -7]]],
  ['big-baskets', 'baskets-8', [[-9, 2], [-10, 2], [-11, 2], [-11, 3], [-10, 3]], [[-4, 1], [-8, 1]]],
  ['pure-gold', 'golden-scent-2', [[-1, -12], [-2, -12], [-3, -12], [-3, -11]]],
  ['swift-scent', 'golden-scent-1', [[4, -11], [5, -11], [5, -12]]],
  ['wide-sweep', 'rest-1', [[-12, 9], [-13, 9], [-14, 9], [-13, 8]], [[-9, 6]]],
  ['rumble-reach', 'rumble-1', [[4, -6], [3, -6], [4, -7]]],
  ['shimmer', 'gusts-1', [[6, -15], [7, -15], [6, -14]]],
  ['cross-tulip', 'step-daisy-2', [[-12, 1], [-12, 0], [-11, 0]], [[-9, 1]]],
  ['deep-soil', 'dark-soil-8', [[-1, 8], [-2, 9], [-1, 9], [0, 8], [0, 9], [-1, 10], [0, 10], [1, 9]]],
  ['gusts', 'swift-scent-1', [[4, -15], [5, -16], [6, -17], [5, -17], [4, -16]]],
  ['step-tulip', 'cross-tulip-1', [[-14, 1], [-15, 2], [-16, 3], [-15, 3], [-14, 2]]],
  ['like-tulip', 'like-daisy-1', [[12, 1], [12, 2], [13, 1], [13, 2], [14, 1], [14, 0]]],
  ['long-shimmer', 'shimmer-1', [[8, -17], [9, -17]]],
  ['cross-rose', 'step-tulip-1', [[-14, -1], [-15, 0], [-15, -1]]],
  ['fire-soil', 'deep-soil-8', [[1, 11], [2, 10], [3, 9], [3, 10], [2, 11], [1, 12], [2, 12], [3, 11]]],
  ['old-soil', 'fire-soil-8', [[3, 13], [4, 12], [5, 11], [6, 10], [6, 11], [5, 12], [4, 13], [3, 14]]],
  ['cross-lily', 'step-rose-1', [[-17, 0], [-18, 0], [-18, 1]]],
  ['step-rose', 'cross-rose-1', [[-14, -3], [-14, -4], [-14, -5], [-13, -5], [-13, -4]]],
  ['like-rose', 'like-tulip-1', [[11, 4], [10, 5], [11, 5], [10, 6], [11, 6], [12, 5]], [[11, 2]]],
  ['cross-bell', 'step-lily-1', [[-20, 1], [-20, 0], [-21, 1]]],
  ['like-lily', 'like-rose-1', [[14, 4], [14, 5], [15, 5], [15, 4], [15, 3], [14, 3]]],
  ['step-lily', 'cross-lily-1', [[-17, -2], [-16, -3], [-17, -3], [-18, -3], [-18, -2]]],
  ['cross-iris', 'step-bell-1', [[-22, 3], [-23, 3], [-23, 4]]],
  ['like-bell', 'like-lily-1', [[10, 8], [10, 9], [9, 10], [8, 11], [8, 10], [9, 9]]],
  ['step-bell', 'cross-bell-1', [[-20, 3], [-20, 4], [-20, 5], [-21, 5], [-21, 4]]],
  ['cross-orchid', 'step-iris-1', [[-24, 2], [-25, 3], [-25, 2]]],
  ['step-iris', 'cross-iris-1', [[-22, 0], [-22, -1], [-22, -2], [-23, -1], [-23, 0]]],
  ['like-iris', 'like-bell-1', [[12, 8], [13, 7], [14, 7], [15, 7], [14, 8], [13, 8]]],
  ['like-orchid', 'like-iris-1', [[12, 10], [12, 11], [11, 11], [11, 12], [10, 12], [10, 11]]],
  ['scouts', 'cross-tulip-1', [[-13, 3], [-14, 4], [-13, 4]], [[-13, 2]]],
  ['scout-trips', 'scouts-1', [[-16, 5], [-17, 5], [-18, 5]], [[-14, 3]]],
  ['scout-dance', 'scout-trips-1', [[-16, 7], [-15, 7], [-16, 8]]],
  ['long-dance', 'scout-dance-1', [[-18, 7], [-19, 8]]],
  ['scout-gold', 'long-dance-1', [[-18, 9], [-18, 10], [-19, 10]]],
  ['queen', 'like-daisy-2', [[15, -5]]],
  ['brood', 'queen-1', [[17, -5], [17, -6], [18, -6], [18, -5]]],
  ['royal-scent', 'queen-1', [[15, -7], [16, -8], [17, -9], [16, -9]]],
  ['royal-jelly', 'brood-1', [[17, -3], [17, -2], [16, -2]]],
  ['grand-garden', 'queen-1', [[18, -8]]],
  ['step-orchid', 'cross-orchid-1', [[-24, 6], [-25, 7], [-26, 8], [-25, 8], [-24, 7]]],
  ['pollinators', 'baskets-1', [[-5, 7], [-4, 7], [-3, 7], [-2, 7], [-3, 8], [-4, 8], [-5, 8], [-6, 8]]],
  ['dust', 'pollinators-1', [[-8, 9], [-8, 10], [-9, 10], [-9, 11]], [[-6, 7]]],
  ['deep-drink', 'dust-1', [[-6, 10], [-7, 11], [-8, 12], [-7, 12], [-6, 11]], [[-6, 9]]],
  ['shared-bloom', 'deep-drink-1', [[-4, 11], [-4, 12], [-5, 12], [-5, 13]], [[-4, 10]]],
  ['favourites', 'shared-bloom-1', [[-2, 12], [-1, 12], [-2, 13], [-3, 13]], [[-2, 11]]],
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

/** The comb tells the game one idea at a time: each branch at the hive shows once this skill is begun. */
const AFTER: Partial<Record<SkillId, SkillId>> = { gatherers: 'buds', soil: 'buds', 'sweet-scent': 'gatherers', kinds: 'step-daisy', 'warm-hive': 'mix' }
/** Cells that also wait for another skill, besides the one they grow from. */
const ALSO: Partial<Record<SkillId, SkillId>> = { queen: 'land' }
/** The cell that has to be learned before this one shows. */
export const cellBefore = (c: Cell): Cell | undefined => cell(c.from) ?? cell(`${AFTER[c.skill]}-1`)
/** What a cell still waits for, or null once only its pollen is missing. */
export function waitsFor(ranks: Ranks, families: Set<FamilyId>, c: Cell): string | null {
  const before = cellBefore(c)
  if (before && !isLearned(ranks, before)) return skill(before.skill).name
  const also = ALSO[c.skill]
  if (also && (ranks[also] ?? 0) < skill(also).prices.length) return skill(also).name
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
  give('eager-buds', had('seeds'))
  give('lush-meadow', give('rich-meadow', had('breeze')))
  give('sweet-scent', Math.ceil(had('breeze') / 3))
  give('swift-scent', had('breeze') >= 1 ? 1 : 0)
  give('burst-scent', had('breeze') >= 2 ? 1 : 0)
  give('gusts', had('gusts'))
  give('pure-gold', give('golden-scent', had('gold')))
  give('mix', had('mix') * 0.625)
  for (const f of FAMILIES) give(`like-${f.id}`, had(`like-${f.id}`) * 0.625)
  let soil = Math.round((had('soil') * Math.log(1.35)) / Math.log(SOIL_TIMES))
  for (const id of SOILS) soil = give(id, soil)
  return withRoots(out)
}

/** The same ranks, each cell with every cell that comes before it. */
export function withRoots(ranks: Ranks): Ranks {
  const out = { ...ranks }
  for (const c of CELLS) {
    if ((out[c.skill] ?? 0) < c.n) continue
    for (let up = cellBefore(c); up; up = cellBefore(up)) out[up.skill] = Math.max(out[up.skill] ?? 0, up.n)
  }
  return out
}
