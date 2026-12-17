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
  | 'gatherers' | 'baskets' | 'wings' | 'wide-sweep' | 'rest' | 'species'
  | 'queen' | 'brood' | 'royal-scent' | 'royal-jelly'
  | 'scouts' | 'scout-trips' | 'scout-dance' | 'long-dance' | 'scout-gold'
  | 'pollinators' | 'dust' | 'deep-drink' | 'shared-bloom' | 'long-visit'
  | 'sweet-scent' | 'linger' | 'rich-meadow' | 'golden-scent' | 'pure-gold' | 'swift-scent' | 'gusts' | 'burst-scent' | 'big-bursts' | 'shimmer' | 'long-shimmer'
  | 'eager-buds' | 'bud-burst' | 'self-open' | StepId | CrossId
  | 'warm-hive' | 'warmer' | 'warm-reach' | 'hive-pull' | 'pull-strength' | 'rumble' | 'rumble-worth' | 'rumble-reach'
  | 'soil' | 'land' | 'sprouts' | 'busy' | 'full-bloom' | 'kinds' | 'mix' | LikeId

/** The skills with an icon of their own; the others show a flower or a bee. */
export type PlainSkillId = Exclude<SkillId, LikeId | StepId | CrossId | 'species'>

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
/** Every level of soil makes all flowers give this much more. */
export const SOIL_TIMES = 1.6
export const wingSpeed = (n: number) => 1.18 ** n
export const basketOf = (n: number) => (n <= 8 ? 2 + n : 10 + 3 * (n - 8))
export const REST = [2, 1.5, 1, 0.5]
/** How far round its catch a gatherer sweeps up more, in patches. */
export const WIDE_SWEEP = [0, 0.3, 0.45, 0.6, 0.8]
/** What a flower gives while a pollinator sits on it, and the seconds that lasts once the bee is gone. */
export const DRINK = [2, 2.5, 3, 3.5, 4, 5]
export const DUST = [0, 4, 8, 14, 20]
/** How many seconds a pollinator stays on each flower. */
export const VISIT = [10, 15, 20]
/** The share of a bee's boost that the flowers round it get: those right beside it at first, then all eight. */
export const SHARED = [0, 0.5, 0.5, 0.75, 1]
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
export const DANCE = [2, 3, 3, 4]
export const DANCE_BUDS = [1, 2, 3]
export const FINDS = [0, 2, 4, 7]
/** Seconds between two puffs of wild pollen (more often while there is no other), and of a flower. */
export const FIRST_WILD = 6
export const WILD_EVERY = [12, 8, 5.5, 4, 2.6, 1.6]
export const PUFF_EVERY = [6, 5.3, 4.7, 4.1, 3.6, 3.2, 2.8]
export const LINGER = [13, 16, 20, 25]
export const wildTimes = (n: number) => (1 + 0.35 * Math.min(n, 6)) * 1.3 ** Math.max(0, n - 6)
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
/** Every how many buds of a family open as the next kind of it, by rank (none at 0). */
export const CHAIN = [0, 10, 9, 7, 5, 4]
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

/** The four parts of the comb, each round one idea. */
export type Section = 'flowers' | 'bees' | 'wild' | 'hive'

export interface Skill {
  id: SkillId
  /** The name of each of its cells: every cell is an upgrade of its own. */
  names: string[]
  section: Section
  /** What it does at a level. */
  effect: (level: number) => string
  /** The price of each level, finest first; a cell costs that of the level halfway along what it brings. */
  prices: number[]
  /** The level each cell brings it to (1, 2, 3… when left out). */
  levels?: number[]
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
const STEP_NAMES: Record<FamilyId, [string, string]> = {
  daisy: ['Daisy chain', 'Daisy crown'], tulip: ['Tulip fever', 'Tulip mania'], rose: ['Rose breeding', 'Old roses'],
  lily: ['Lily breeding', 'Lily pond'], bell: ['Bell ringing', 'Full peal'], iris: ['Iris breeding', 'Rainbow irises'], orchid: ['Orchid hunting', 'Orchid fever'],
}

const likes = (id: string) => (n: number) => `${id} count ×${formatTimes(likeTimes(n))}`
/** The soils, one long ladder of levels. */
const SOIL_PRICES = Array.from({ length: 40 }, (_, n) => round2(SOIL_FIRST * SOIL_STEP ** n))

export const SKILLS: Skill[] = [
  // --- Flowers ---
  { id: 'pollen', section: 'flowers', names: ['Pollen'], effect: () => `Every flower releases pollen, a puff each ${PUFF_EVERY[0]}s`, prices: [5] },
  { id: 'buds', section: 'flowers', names: ['Buds'], effect: () => 'Pollen caught from a flower swells its bud. A full bud opens into another flower', prices: [8] },
  { id: 'eager-buds', section: 'flowers', names: ['Eager buds', 'Plump buds', 'Hungry buds'], levels: [2, 5, 9], effect: (n) => `Buds take ${percent(1 - budTimes(n))} less pollen`, prices: ladder(9, 60, 1e14) },
  { id: 'bud-burst', section: 'flowers', names: ['Popping buds', 'Bursting buds'], levels: [2, 5], effect: (n) => `A bud opens with ${BUD_POP[n]} puffs of pollen`, prices: ladder(5, 500, 1e14) },
  { id: 'self-open', section: 'flowers', names: ['Morning sun', 'Midday sun'], levels: [2, 5], effect: (n) => `Buds open by themselves after ${SELF_OPEN[n]}s, but one that brings another kind waits for you`, prices: ladder(5, 3e3, 1e15) },
  ...FAMILIES.map((f, k): Skill => ({
    id: `step-${f.id}`, section: 'flowers', names: STEP_NAMES[f.id], levels: [1, 4], family: f.id,
    effect: (n) => `Every ${CHAIN[n]}th ${f.id} bud opens as the next kind of ${f.id}`,
    prices: ladder(5, ROAD_FIRST[k] * (k ? 2 : 1), k ? ROAD_FIRST[k] * 1e7 : 1e9),
  })),
  ...FAMILIES.slice(1).map((f, k): Skill => ({
    id: `cross-${f.id as Exclude<FamilyId, 'daisy'>}`, section: 'flowers', names: [`${f.name} from ${FAMILIES[k].name.toLowerCase()}`],
    effect: (n) => `${percent(CROSS[n])} of ${FAMILIES[k].id} buds open as a ${species(speciesIn(f.id)[0].id).name}`, prices: ladder(3, ROAD_FIRST[k + 1], ROAD_FIRST[k + 1] * 1e5),
  })),
  {
    id: 'soil', section: 'flowers', names: ['Rich soil', 'Dark soil', 'Deep soil', 'Volcanic soil', 'Ancient soil'], levels: [2, 8, 16, 26, 40],
    effect: (n) => `All flowers give ×${formatTimes(SOIL_TIMES ** n)}`, prices: SOIL_PRICES,
  },
  { id: 'land', section: 'flowers', names: ['Larger garden', 'Wide garden', 'Grand garden'], effect: (n) => `The garden grows to ${wide(n)} patches`, prices: [round2(200), round2(2e5), 2e9] },
  { id: 'sprouts', section: 'flowers', names: ['Quick sprouts', 'Spring sprouts'], levels: [2, 4], effect: (n) => `New flowers grow ×${formatTimes(growTimes(n))} as fast`, prices: ladder(4, 450, 1e10) },
  { id: 'busy', section: 'flowers', names: ['Busy blooms', 'Restless blooms'], levels: [3, 6], effect: (n) => `A flower puffs pollen every ${PUFF_EVERY[n]}s`, prices: ladder(6, 500, 1e10) },
  { id: 'full-bloom', section: 'flowers', names: ['Double blooms', 'Lavish blooms'], levels: [2, 5], effect: (n) => `${percent(DOUBLES[n])} of puffs come double`, prices: ladder(5, 1e3, 1e15) },
  { id: 'kinds', section: 'flowers', names: ['Flower medley', 'Wild medley', 'Grand medley'], levels: [1, 3, 5], effect: (n) => `All flowers give ×${VARIETY[n]} for each different flower in the garden`, prices: ladder(5, 50, 1e16) },
  { id: 'mix', section: 'flowers', names: ['Mixed borders', 'Cottage garden', 'Wild tangle'], levels: [2, 5, 8], effect: (n) => `+${percent(0.25 * likeTimes(n))} for each other kind beside a flower`, prices: ladder(8, 250, 1e15) },
  ...FAMILIES.map((f, k): Skill => ({
    id: `like-${f.id}`, section: 'flowers', names: [f.like], levels: [3], effect: likes(f.like), prices: ladder(6, 300 * 30 ** k, 300 * 30 ** k * 1e8), family: f.id,
  })),

  // --- Bees ---
  {
    id: 'gatherers', section: 'bees', names: ['Gatherer bee', 'Gatherer duo', 'Gatherer trio', 'Gatherer band', 'Gatherer swarm', 'Gatherer cloud'], levels: [1, 2, 3, 5, 8, 14],
    effect: (n) => (n === 1 ? '1 bee gathers pollen' : `${n} bees gather pollen`), prices: ladder(14, 12, 1e15),
  },
  {
    id: 'baskets', section: 'bees', names: ['Pollen baskets', 'Woven baskets', 'Deep baskets', 'Wax baskets', 'Golden baskets'], levels: [2, 4, 8, 10, 13],
    effect: (n) => `${basketOf(n)} puffs a trip`, prices: [...ladder(8, 160, 1e9), ...ladder(5, 8e9, 1e17)],
  },
  { id: 'wings', section: 'bees', names: ['Quick wings', 'Strong wings', 'Swift wings', 'Storm wings'], levels: [2, 4, 6, 8], effect: (n) => `Gatherers fly ×${formatTimes(wingSpeed(n))} as fast`, prices: ladder(8, 250, 1e12) },
  { id: 'rest', section: 'bees', names: ['Quick rest'], levels: [2], effect: (n) => `Bees rest ${REST[n]}s between trips`, prices: ladder(3, 500, 1e8) },
  { id: 'wide-sweep', section: 'bees', names: ['Wide sweep'], levels: [3], effect: (n) => `Bees sweep up all pollen within ${WIDE_SWEEP[n]} patches`, prices: ladder(4, 5e3, 1e14) },
  { id: 'species', section: 'bees', names: BEES.slice(1).map((b) => BEE_NAMES[b]), effect: (n) => `All your bees become ${BEE_NAMES[BEES[n]].toLowerCase()}: all pollen ×${2 ** n}`, prices: ladder(4, 2e4, 1e15) },
  {
    id: 'pollinators', section: 'bees', names: ['Pollinator', 'Pollinator duo', 'Pollinator band', 'Pollinator swarm'], levels: [1, 2, 4, 8],
    effect: (n) => `${n === 1 ? '1 bee flies' : `${n} bees fly`} from flower to flower. The one it sits on gives ×${DRINK[0]}`, prices: ladder(8, 300, 1e15),
  },
  { id: 'long-visit', section: 'bees', names: ['Long visits', 'Lazy afternoons'], effect: (n) => `Pollinators stay ${VISIT[n]}s on each flower`, prices: ladder(2, 6e7, 5e11) },
  { id: 'dust', section: 'bees', names: ['Pollen dust'], levels: [3], effect: (n) => `A flower's boost lasts ${DUST[n]}s after its pollinator leaves`, prices: ladder(4, 900, 1e12) },
  { id: 'deep-drink', section: 'bees', names: ['Deep drink', 'Nectar feast'], levels: [2, 5], effect: (n) => `The flower a pollinator sits on gives ×${formatTimes(DRINK[n])}`, prices: ladder(5, 2.5e3, 1e15) },
  { id: 'shared-bloom', section: 'bees', names: ['Shared bloom', 'Shared garden'], levels: [1, 4], effect: (n) => `The ${n === 1 ? '4 flowers beside' : '8 flowers round'} a pollinator's get ${percent(SHARED[n])} of its boost`, prices: ladder(4, 1e4, 1e15) },
  {
    id: 'scouts', section: 'bees', names: ['Scout', 'Scout pair', 'Scout troop'], prices: ladder(3, 1e4, 1e9), family: 'tulip',
    effect: (n) => `${n === 1 ? '1 scout flies' : `${n} scouts fly`} into the meadow and dances over a flower: its next bud counts ×${DANCE[0]} on its chain`,
  },
  { id: 'scout-trips', section: 'bees', names: ['Quick trips'], levels: [3], effect: (n) => `Scouts come back after ${TRIP[n]}s`, prices: ladder(3, 3e4, 1e11) },
  { id: 'scout-dance', section: 'bees', names: ['Waggle dance', 'Wild dance'], levels: [1, 3], effect: (n) => `A danced bud counts ×${DANCE[n]} on its chain, and a new family is ×${DANCE[n]} as likely`, prices: ladder(3, 1e5, 1e13) },
  { id: 'long-dance', section: 'bees', names: ['Long dance'], levels: [2], effect: (n) => `A dance counts for the next ${DANCE_BUDS[n]} buds`, prices: ladder(2, 3e5, 1e12) },
  { id: 'scout-gold', section: 'bees', names: ['Golden finds'], levels: [3], effect: (n) => `Scouts bring back ${FINDS[n]} puffs of golden pollen`, prices: ladder(3, 1e6, 1e14) },
  { id: 'queen', section: 'bees', names: ['The queen'], effect: () => `She lays an egg every ${EGG_EVERY}s, sooner for every kind in bloom. Up to ${BROOD[0]} bees hatch`, prices: [3e7] },
  { id: 'brood', section: 'bees', names: ['Larger brood', 'Great brood'], levels: [2, 4], effect: (n) => `Up to ${BROOD[n]} of her bees`, prices: ladder(4, 1e8, 1e16) },
  { id: 'royal-scent', section: 'bees', names: ['Royal scent'], levels: [4], effect: (n) => `Gatherers and scouts fly ×${formatTimes(ROYAL_SCENT[n])} as fast`, prices: ladder(4, 3e8, 1e17) },
  { id: 'royal-jelly', section: 'bees', names: ['Royal jelly'], levels: [3], effect: (n) => `${percent(JELLY[n])} of her eggs hatch a royal bee, worth ${ROYAL} of its kind`, prices: ladder(3, 1e9, 1e17) },

  // --- Wild pollen ---
  { id: 'sweet-scent', section: 'wild', names: ['Sweet scent', 'Honey scent', 'Heady scent'], levels: [1, 3, 5], effect: (n) => `Wild pollen every ${WILD_EVERY[n]}s`, prices: ladder(5, 50, 1e8) },
  { id: 'linger', section: 'wild', names: ['Linger'], levels: [2], effect: (n) => `Pollen drifts for ${LINGER[n]}s`, prices: ladder(3, 150, 1e7) },
  {
    id: 'rich-meadow', section: 'wild', names: ['Rich meadow', 'Lush meadow', 'Blooming meadow', 'Ancient meadow'], levels: [2, 5, 9, 13],
    effect: (n) => `Wild pollen is worth ×${formatTimes(wildTimes(n))}`, prices: [...ladder(6, 80, 1e8), ...ladder(7, 1e9, 1e19)],
  },
  { id: 'golden-scent', section: 'wild', names: ['Golden pollen', 'Gilded pollen'], levels: [1, 4], effect: (n) => `${percent(goldChance(n))} of all pollen is golden`, prices: ladder(5, 800, 1e12) },
  { id: 'pure-gold', section: 'wild', names: ['Pure gold', 'Sun gold'], levels: [2, 4], effect: (n) => `Golden pollen is worth ×${GOLD_TIMES[n]}`, prices: ladder(4, 3e5, 1e16) },
  { id: 'swift-scent', section: 'wild', names: ['Swift pollen'], levels: [2], effect: (n) => `${percent(SWIFT[n])} of wild pollen is swift, worth ×4`, prices: ladder(3, 1.5e3, 1e9) },
  { id: 'gusts', section: 'wild', names: ['Meadow gusts', 'Summer storms'], levels: [2, 5], effect: (n) => `A gust of wild pollen every ${GUSTS[n]}s`, prices: ladder(5, 4e3, 1e15) },
  { id: 'burst-scent', section: 'wild', names: ['Bursting pollen'], levels: [2], effect: (n) => `${percent(BURST[n])} of wild pollen bursts into ${BURST_BITS[0]}`, prices: ladder(3, 300, 1e9) },
  { id: 'big-bursts', section: 'wild', names: ['Big bursts'], levels: [3], effect: (n) => `Bursting pollen bursts into ${BURST_BITS[n]}`, prices: ladder(3, 1e6, 1e14) },
  {
    id: 'shimmer', section: 'wild', names: ['Shimmering pollen'], levels: [2], prices: ladder(3, 3e4, 1e13),
    effect: (n) => `1 wild puff in ${Math.round(1 / SHIMMER[n])} shimmers: for ${SHIMMER_SECONDS[0]}s everything puffs twice as fast`,
  },
  { id: 'long-shimmer', section: 'wild', names: ['Long shimmer'], levels: [2], effect: (n) => `A shimmer lasts ${SHIMMER_SECONDS[n]}s`, prices: ladder(2, 1e9, 1e16) },

  // --- The hive ---
  { id: 'warm-hive', section: 'hive', names: ['Warm hive'], effect: () => `Flowers on the 8 patches round the hive give +${percent(WARMTH[0])}`, prices: [500] },
  { id: 'warmer', section: 'hive', names: ['Warmer hive', 'Glowing hive'], levels: [2, 4], effect: (n) => `Warm flowers give +${percent(WARMTH[n])}`, prices: ladder(4, 1500, 1e15) },
  { id: 'warm-reach', section: 'hive', names: ['Warm reach', 'Wide warmth'], levels: [1, 3], effect: (n) => `The warmth reaches ${n + 1} patches out, at half past the first`, prices: ladder(3, 2e4, 1e14) },
  { id: 'hive-pull', section: 'hive', names: ['Hive pull', 'Great pull'], levels: [1, 3], effect: (n) => (n < 3 ? `The hive draws in pollen from ${Math.floor(PULL_REACH[n])} ${n === 1 ? 'patch' : 'patches'} out` : 'The hive draws in pollen from the whole garden'), prices: ladder(3, 2e3, 1e11) },
  { id: 'pull-strength', section: 'hive', names: ['Strong pull', 'Mighty pull'], levels: [3, 6], effect: (n) => `The hive pulls ×${formatTimes(PULL[n] / PULL[0])} as hard`, prices: ladder(6, 1e4, 1e17) },
  { id: 'rumble', section: 'hive', names: ['Rumbling hive', 'Thundering hive'], levels: [1, 4], effect: (n) => `Every ${RUMBLE[n]}s the hive rumbles and shakes pollen from the flowers round it`, prices: ladder(4, 1e3, 1e13) },
  { id: 'rumble-worth', section: 'hive', names: ['Deep rumble'], levels: [4], effect: (n) => `A rumble shakes ${RUMBLE_WORTH[n]}s of pollen from a flower`, prices: ladder(4, 2e4, 1e16) },
  { id: 'rumble-reach', section: 'hive', names: ['Rumble reach'], levels: [2], effect: (n) => `A rumble reaches ${n + 1} patches out`, prices: ladder(3, 5e3, 1e12) },
]

const BY_ID = new Map(SKILLS.map((s) => [s.id, s]))
export const skill = (id: SkillId): Skill => BY_ID.get(id)!
/** How many cells a skill has. */
export const cellsOf = (id: SkillId) => skill(id).names.length
/** The level a skill is at with n of its cells learned. */
export const levelOf = (id: SkillId, n: number) => (n ? (skill(id).levels?.[n - 1] ?? n) : 0)
/** A cell that leaps several levels costs what the one halfway along it would. */
const priceOf = (id: SkillId, n: number) => skill(id).prices[Math.floor((levelOf(id, n - 1) + 1 + levelOf(id, n)) / 2) - 1]
/** How many cells it takes to reach a level, at most. */
const cellsFor = (id: SkillId, level: number) => skill(id).names.filter((_, k) => levelOf(id, k + 1) <= level).length
/** The flower on a skill's cells: a family's own skills show their first flowers. */
export const cellFlower = (c: Cell) => {
  const [kind, f] = c.skill.split('-')
  const kinds = speciesIn(f as FamilyId)
  return kind === 'step' ? kinds[c.n].id : kind === 'cross' ? kinds[0].id : kind === 'like' ? kinds[kinds.length - 1].id : undefined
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
  ['pollen', 'hive', [[2, 0]]],
  ['buds', 'pollen-1', [[2, 2]]],
  ['step-daisy', 'buds-1', [[4, 0], [5, 0]]],
  ['soil', 'buds-1', [[0, 2], [-1, 3], [-2, 4], [-2, 3], [-1, 2]]],
  ['gatherers', 'hive', [[-2, 0], [-3, 1], [-4, 2], [-4, 3], [-3, 2], [-2, 1]]],
  ['sweet-scent', 'hive', [[0, -2], [1, -2], [2, -2]]],
  ['eager-buds', 'step-daisy-1', [[4, 2], [4, 3], [4, 4]]],
  ['kinds', 'soil-1', [[0, 4], [0, 5], [0, 6]]],
  ['rich-meadow', 'sweet-scent-1', [[-2, -2], [-3, -2], [-4, -1], [-3, -1]]],
  ['baskets', 'gatherers-2', [[-5, 1], [-6, 1], [-7, 1], [-7, 2], [-6, 2]]],
  ['linger', 'rich-meadow-1', [[-2, -4]]],
  ['land', 'kinds-1', [[2, 4], [2, 5], [2, 6]]],
  ['wings', 'baskets-1', [[-5, -2], [-6, -2], [-6, -3], [-5, -3]]],
  ['pollinators', 'baskets-1', [[-5, 5], [-5, 6], [-6, 7], [-6, 6]]],
  ['mix', 'land-1', [[3, 7], [3, 8], [3, 9]], [[3, 4]]],
  ['warm-hive', 'hive', [[4, -3]], [[1, -1], [2, -1]]],
  ['sprouts', 'soil-1', [[-3, 6], [-4, 7]], [[0, 1], [-1, 1], [-3, 3]]],
  ['busy', 'sprouts-1', [[-3, 8], [-2, 7]]],
  ['full-bloom', 'sprouts-1', [[-1, 8], [0, 8]], [[-1, 6]]],
  ['bud-burst', 'eager-buds-1', [[6, 2], [7, 2]]],
  ['self-open', 'bud-burst-1', [[6, 4], [7, 4]]],
  ['burst-scent', 'linger-1', [[0, -4]]],
  ['golden-scent', 'burst-scent-1', [[0, -6], [1, -6]]],
  ['big-bursts', 'burst-scent-1', [[2, -4]]],
  ['pure-gold', 'golden-scent-1', [[-2, -6], [-3, -5]]],
  ['swift-scent', 'golden-scent-1', [[0, -8]]],
  ['gusts', 'swift-scent-1', [[-2, -8], [-3, -7]]],
  ['shimmer', 'gusts-1', [[0, -10]]],
  ['long-shimmer', 'shimmer-1', [[-2, -10]]],
  ['warmer', 'warm-hive-1', [[4, -5], [5, -5]]],
  ['rumble', 'warm-hive-1', [[6, -3], [7, -4]]],
  ['warm-reach', 'warmer-1', [[6, -7], [5, -7]]],
  ['hive-pull', 'rumble-1', [[8, -3], [8, -2]]],
  ['rumble-reach', 'rumble-1', [[7, -6]], [[6, -5]]],
  ['rumble-worth', 'rumble-reach-1', [[9, -8]]],
  ['pull-strength', 'hive-pull-1', [[10, -5], [10, -4]]],
  ['rest', 'wings-1', [[-9, 2]]],
  ['wide-sweep', 'rest-1', [[-9, 4]]],
  ['species', 'rest-1', [[-11, 4], [-11, 3], [-12, 3], [-12, 4]]],
  ['deep-drink', 'pollinators-1', [[-7, 5], [-7, 4]]],
  ['dust', 'deep-drink-1', [[-9, 7]]],
  ['long-visit', 'dust-1', [[-11, 9], [-12, 10]]],
  ['scouts', 'pollinators-1', [[-7, 9], [-8, 10], [-9, 11]], [[-4, 5], [-4, 6]]],
  ['shared-bloom', 'deep-drink-1', [[-8, 8], [-9, 9]], [[-7, 7]]],
  ['scout-trips', 'scouts-1', [[-5, 9]]],
  ['scout-dance', 'scouts-1', [[-7, 11], [-8, 12]]],
  ['long-dance', 'scout-dance-1', [[-5, 11]]],
  ['scout-gold', 'long-dance-1', [[-7, 13]]],
  ['queen', 'species-1', [[-11, 6]]],
  ['brood', 'queen-1', [[-13, 6], [-14, 6]]],
  ['royal-scent', 'queen-1', [[-13, 8]]],
  ['royal-jelly', 'brood-1', [[-15, 8]]],
  ['like-daisy', 'mix-1', [[5, 7]]],
  ['cross-tulip', 'step-daisy-1', [[9, -1]], [[5, -1]]],
  ['step-tulip', 'cross-tulip-1', [[9, 1], [10, 1]]],
  ['cross-rose', 'step-tulip-1', [[11, -1]]],
  ['step-rose', 'cross-rose-1', [[11, -3], [12, -4]]],
  ['cross-lily', 'step-rose-1', [[13, -3]]],
  ['step-lily', 'cross-lily-1', [[13, -1], [14, -1]]],
  ['cross-bell', 'step-lily-1', [[15, -3]]],
  ['step-bell', 'cross-bell-1', [[15, -5], [15, -6]]],
  ['cross-iris', 'step-bell-1', [[17, -5]]],
  ['step-iris', 'cross-iris-1', [[17, -7], [17, -8]]],
  ['cross-orchid', 'step-iris-1', [[19, -7]]],
  ['step-orchid', 'cross-orchid-1', [[19, -5], [19, -4]]],
  ['like-tulip', 'like-daisy-1', [[7, 7]]],
  ['like-rose', 'like-tulip-1', [[5, 9]]],
  ['like-lily', 'like-rose-1', [[7, 9]]],
  ['like-bell', 'like-lily-1', [[9, 7]]],
  ['like-iris', 'like-bell-1', [[9, 5]]],
  ['like-orchid', 'like-iris-1', [[9, 3]]],
]

export interface Cell {
  id: string
  skill: SkillId
  name: string
  /** Which cell of the skill it is, from 1. */
  n: number
  at: Hex
  price: number
  /** The cell it grows from, or 'hive'. */
  from: string
  via: Hex[]
}

export const CELLS: Cell[] = LAYOUT.flatMap(([id, from, spots, via]) =>
  spots.map((at, k): Cell => ({ id: `${id}-${k + 1}`, skill: id, name: skill(id).names[k], n: k + 1, at, price: priceOf(id, k + 1), from: k ? `${id}-${k}` : from, via: k ? [] : (via ?? []) })),
)
const CELL_BY_ID = new Map(CELLS.map((c) => [c.id, c]))
export const cell = (id: string): Cell | undefined => CELL_BY_ID.get(id)
export const cellEffect = (c: Cell) => skill(c.skill).effect(levelOf(c.skill, c.n))
export const isLearned = (ranks: Ranks, c: Cell) => (ranks[c.skill] ?? 0) >= c.n

/** The comb tells the game one idea at a time: each branch at the hive shows once this skill is begun. */
const AFTER: Partial<Record<SkillId, SkillId>> = { gatherers: 'buds', 'sweet-scent': 'gatherers', 'warm-hive': 'mix' }
/** Cells that also wait for another skill, besides the one they grow from. */
const ALSO: Partial<Record<SkillId, string>> = { queen: 'land-2' }
/** The cell that has to be learned before this one shows. */
export const cellBefore = (c: Cell): Cell | undefined => cell(c.from) ?? cell(`${AFTER[c.skill]}-1`)
/** What a cell still waits for, or null once only its pollen is missing. */
export function waitsFor(ranks: Ranks, families: Set<FamilyId>, c: Cell): string | null {
  const before = cellBefore(c)
  if (before && !isLearned(ranks, before)) return before.name
  const also = cell(ALSO[c.skill] ?? '')
  if (also && !isLearned(ranks, also)) return also.name
  const f = skill(c.skill).family
  return f && !families.has(f) ? FAMILIES.find((x) => x.id === f)!.name : null
}

/** Ranks as they were in the first garden's shop, turned into cells worth about as much. */
export function ranksFromShop(old: Record<string, number>): Ranks {
  const had = (id: string) => old[id] ?? 0
  const out: Ranks = {}
  /** Gives a skill the cells that reach a level; what is left over, past its last level, goes on to the next. */
  const give = (id: SkillId, level: number) => {
    const most = skill(id).levels?.at(-1) ?? cellsOf(id)
    const n = cellsFor(id, Math.max(0, Math.round(level)))
    if (n) out[id] = Math.max(out[id] ?? 0, n)
    return Math.max(0, Math.round(level) - most)
  }
  give('gatherers', had('bees'))
  give('baskets', had('baskets'))
  give('wings', had('wings'))
  give('species', had('species'))
  give('land', had('land'))
  give('eager-buds', had('seeds'))
  give('rich-meadow', had('breeze'))
  give('sweet-scent', Math.ceil(had('breeze') / 3))
  give('swift-scent', had('breeze') >= 2 ? 2 : 0)
  give('burst-scent', had('breeze') >= 2 ? 2 : 0)
  give('gusts', had('gusts'))
  give('pure-gold', give('golden-scent', had('gold')))
  give('mix', had('mix') * 0.625)
  for (const f of FAMILIES) give(`like-${f.id}`, had(`like-${f.id}`) * 0.625)
  give('soil', (had('soil') * Math.log(1.35)) / Math.log(SOIL_TIMES))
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
