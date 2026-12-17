// The hive's honeycomb: everything pollen buys. Each skill is a cluster of cells, each cell one rank of it,
// and each cell is bought once the cell it grows from is. The rules that use the numbers live in garden.ts.
import { formatTimes } from './format'
import { FAMILIES, species, speciesIn, type FamilyId } from './species'

/** A family's upgrades: each turns all its flowers into the next kind of it. */
export type KindId = `kind-${FamilyId}`
export type CrossId = `cross-${Exclude<FamilyId, 'daisy'>}`
export type SkillId =
  | 'pollen' | 'buds'
  | 'gatherers' | 'queen' | 'nuptial' | 'royal-flight' | 'eternal' | 'scout-home'
  | 'baskets' | 'wings' | 'wide-sweep' | 'rest' | 'species' | 'reach' | 'brush'
  | 'scouts' | 'scout-trips' | 'scout-dance' | 'long-dance' | 'scout-gold'
  | 'pollinators' | 'dust' | 'deep-drink' | 'shared-bloom' | 'long-visit'
  | 'sweet-scent' | 'linger' | 'rich-meadow' | 'golden-scent' | 'pure-gold' | 'swift-scent' | 'gusts' | 'rain' | 'rainbow' | 'sunbeam' | 'quake' | 'burst-scent' | 'big-bursts' | 'shimmer' | 'long-shimmer'
  | 'eager-buds' | 'bud-burst' | 'ripe-buds' | 'self-open' | KindId | CrossId
  | 'soil' | 'land' | 'busy' | 'full-bloom' | 'kinds' | 'mix'

/** The skills with an icon of their own; the others show a flower or a bee. */
export type PlainSkillId = Exclude<SkillId, KindId | CrossId | 'species'>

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
/** How far from the cursor a click catches pollen, in patches. */
/** How far a click catches pollen, in patches: a little at first, more with each of the hand's cells. */
export const HAND_REACH = [0.35, 0.5, 1, 1.5]
export const basketOf = (n: number) => (n <= 8 ? 5 + 2 * n : 21 + 4 * (n - 8))
export const REST = [1, 0.6, 0.3, 0.1]
/** How far round its catch a gatherer sweeps up more, in patches. */
/** How near another puff must be for a gatherer to sweep it up with the one it came for, in patches. */
export const WIDE_SWEEP = [0.5, 0.65, 0.8, 1, 1.3]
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
/** The queen's nuptial flight (hers from the day she comes, then longer): seconds she rests between flights, and how much more the flowers she passes over give, for how many seconds. */
export const NUPTIAL_REST = [Infinity, 120, 80, 50]
export const NUPTIAL_LIFT = [0, 1, 1, 2]
export const NUPTIAL_LASTS = [0, 20, 30, 30]
/** Her royal flight over the whole meadow: seconds she rests between, and how many seconds of the flowers' pollen the wave she brings back holds. */
export const ROYAL_REST = [Infinity, 300, 180]
export const WAVE = [0, 60, 150]
/** Seconds a scout is away; how many seconds of the flowers' pollen its gift is worth, and how much more; the seconds of shimmer its waggle dance brings; and the golden puffs with it. */
export const TRIP = [60, 45, 32, 22]
export const GIFT_SECONDS = 20
export const GIFT = [1, 1.5, 2, 3]
export const WAGGLE = [0, 3, 6]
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
export const GUSTS = [0, 90, 75, 60, 45, 30, 15]
/** Seconds between showers, by rank of rain. */
export const RAIN_EVERY = [0, 120, 90, 60]
/** How long a shower lasts, and how much more often the flowers puff in it. */
export const RAIN_SECONDS = 12
export const RAIN_HASTE = 1.5
/** How long the rainbow after a shower lasts, by rank. */
export const RAINBOW_SECONDS = [0, 6, 10]
/** Seconds between sunbeams, by rank. */
export const SUN_EVERY = [0, 60, 40, 25]
/** Seconds a sunbeam takes to cross the garden, and how many patches wide it is. */
export const SUN_CROSS = 4
export const SUN_WIDE = 1.4
/** Seconds between earthquakes, by rank: each wakes every flower's power at once. */
export const QUAKE_EVERY = [0, 150, 100, 60]
export const SHIMMER = [0, 1 / 90, 1 / 60, 1 / 40]
export const SHIMMER_SECONDS = [10, 15, 20]
/** How many puffs a bud takes, against none learned. */
export const budTimes = (n: number) => 0.9 ** n
/**
 * How often each family's flowers use their power, in seconds, by the kind of it the garden grows (its first, then
 * each upgrade). The first two kinds have none: a family's power comes with its third.
 */
export const POWER_EVERY: Record<FamilyId, number[]> = {
  daisy: [0, 0, 7, 5],
  tulip: [0, 0, 5.5, 4],
  rose: [0, 0, 7, 4.5],
  lily: [0, 0, 9, 6.5],
  bell: [0, 0, 10, 6],
  iris: [0, 0, 11, 6],
}
/** A flower a power reaches gives at once this many seconds of its pollen. */
export const BURST_SECONDS = 3
/** How far east a rose's petals blow, in patches. */
export const PETAL_REACH = 3
/** Puffs of its flower's pollen that fly when a bud opens. */
export const BUD_POP = [4, 6, 9, 12, 16, 20]
/** Seconds until a bud opens by itself. */
/** Seconds a full bud waits before it opens by itself. */
export const BUD_WAIT = 2
/** How many of the puffs a bud opens with are golden, with the sun on it. */
export const SUN_BUDS = [0, 0.25, 0.5, 1]
/** Every different flower in the garden multiplies all flowers by this: one more kind always beats one more of the best. */
export const VARIETY = [1, 1.25, 1.28, 1.3, 1.32, 1.35]
export const DOUBLES = [0, 0.1, 0.2, 0.3, 0.4, 0.5]
/** How much an upgraded like counts for, against a plain one. */
export const likeTimes = (n: number) => 1 + 0.4 * n

const percent = (x: number) => `${Math.round(x * 100)}%`
const wide = (n: number) => `${LANDS[n]} × ${LANDS[n]}`

// --- The skills ---

/** The four parts of the comb, each round one idea. */
export type Section = 'flowers' | 'bees' | 'wild'

export interface Skill {
  id: SkillId
  /** The name of each of its cells: every cell is an upgrade of its own. */
  names: string[]
  section: Section
  /** What it does at a level. */
  effect: (level: number) => string
  /** The price of each level, finest first; a cell costs that of the level halfway along what it brings. */
  prices: number[]
  /** Each cell's own price on the ladder, where the halfway rule would price one badly. */
  cellPrices?: number[]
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
/** The tulips come early: a second family soon makes the garden a different place. */
const TULIPS_FIRST = 400
/** The first two kinds of the families that come early: the second brings the family's power. */
const EARLY: Partial<Record<FamilyId, [number, number]>> = { daisy: [60, 3e3], tulip: [1800, 6e3] }
/** The soils, one long ladder of levels. */
const SOIL_PRICES = Array.from({ length: 40 }, (_, n) => round2(SOIL_FIRST * SOIL_STEP ** n))

export const SKILLS: Skill[] = [
  // --- Flowers ---
  { id: 'pollen', section: 'flowers', names: ['Pollen'], effect: () => `Every flower releases pollen, a puff each ${PUFF_EVERY[0]}s`, prices: [5] },
  { id: 'buds', section: 'flowers', names: ['Buds'], effect: () => 'Pollen caught from a flower swells its bud. A full bud, clicked, lets fly a seed that drifts a while, then takes root. It can be carried anywhere', prices: [8] },
  { id: 'ripe-buds', section: 'flowers', names: ['Ripe buds'], effect: () => 'A full bud opens by itself into pollen, without a seed, unless the flower in it is new', prices: [1500] },
  { id: 'eager-buds', section: 'flowers', names: ['Eager buds', 'Plump buds', 'Hungry buds'], levels: [2, 5, 9], effect: (n) => `Buds take ${percent(1 - budTimes(n))} less pollen`, prices: ladder(9, 60, 1e14) },
  { id: 'bud-burst', section: 'flowers', names: ['Popping buds', 'Bursting buds'], levels: [2, 5], effect: (n) => `A bud opens with ${BUD_POP[n]} puffs of pollen`, prices: ladder(5, 500, 1e14) },
  { id: 'self-open', section: 'flowers', names: ['Morning sun', 'Midday sun', 'Solstice sun'], effect: (n) => `A bud opens with ${SUN_BUDS[n] < 1 ? `${percent(SUN_BUDS[n])} of its puffs` : 'all its puffs'} golden`, prices: [3e3, 1.3e12, 1e16] },
  ...FAMILIES.map((f, k): Skill => {
    const kinds = speciesIn(f.id)
    return {
      id: `kind-${f.id}`, section: 'flowers', names: kinds.slice(1).map((x) => x.name), family: f.id,
      effect: (n) =>
        !POWER_EVERY[f.id][n] ? `A ${f.id} becomes a ${kinds[n].name} when its bud opens, giving ×${formatTimes(1.55 ** n)} pollen`
        : !POWER_EVERY[f.id][n - 1] ? `A ${f.id} becomes a ${kinds[n].name} when its bud opens, and gains its power, ${f.like}: ${f.likes.replace(/^Now and then (\w)/, (_, c: string) => c.toUpperCase())}. Every ${POWER_EVERY[f.id][n]}s`
        : `A ${f.id} becomes a ${kinds[n].name} when its bud opens, its power every ${POWER_EVERY[f.id][n]}s`,
      prices: ladder(kinds.length - 1, ROAD_FIRST[k] * (k ? 3 : 1.5), ROAD_FIRST[k] * 1e7),
      // The kind that brings the power waits until the garden has two more families in it; but the daisies' and the
      // tulips' come early, so there are powers to play with soon.
      cellPrices: [EARLY[f.id]?.[0] ?? ROAD_FIRST[k] * (k ? 3 : 1.5), EARLY[f.id]?.[1] ?? (ROAD_FIRST[k + 2] ?? ROAD_FIRST[k] * 200) * 3, ROAD_FIRST[k] * 1e7].map(round2),
    }
  }),
  ...FAMILIES.slice(1).map((f, k): Skill => ({
    id: `cross-${f.id as Exclude<FamilyId, 'daisy'>}`, section: 'flowers', names: [`${f.id[0].toUpperCase()}${f.id.slice(1)} seeds`],
    effect: () => `A ${species(speciesIn(f.id)[0].id).name} seed blows in from the meadow`, prices: ladder(3, k ? ROAD_FIRST[k + 1] : TULIPS_FIRST, ROAD_FIRST[k + 1] * 1e5),
  })),
  {
    id: 'soil', section: 'flowers', names: ['Rich soil', 'Dark soil', 'Forest soil', 'Deep soil', 'Volcanic soil', 'Ancient soil'], levels: [2, 8, 12, 16, 26, 40],
    effect: (n) => `All flowers give ×${formatTimes(SOIL_TIMES ** n)}`, prices: SOIL_PRICES,
    // Forest soil comes cheap, so Deep soil keeps the price it had before Forest soil split its leap.
    cellPrices: [SOIL_PRICES[0], SOIL_PRICES[4], SOIL_PRICES[9], SOIL_PRICES[11], SOIL_PRICES[20], SOIL_PRICES[32]],
  },
  { id: 'land', section: 'flowers', names: ['Larger garden', 'Wide garden', 'Grand garden'], effect: (n) => `The garden grows to ${wide(n)} patches`, prices: [round2(100), round2(2e5), 2e9] },
  { id: 'busy', section: 'flowers', names: ['Busy blooms', 'Restless blooms'], levels: [3, 6], effect: (n) => `A flower puffs pollen every ${PUFF_EVERY[n]}s`, prices: ladder(6, 500, 1e10) },
  { id: 'full-bloom', section: 'flowers', names: ['Double blooms', 'Lavish blooms'], levels: [2, 5], effect: (n) => `${percent(DOUBLES[n])} of puffs come double`, prices: ladder(5, 1e3, 1e15) },
  { id: 'kinds', section: 'flowers', names: ['Flower medley', 'Wild medley', 'Grand medley'], levels: [1, 3, 5], effect: (n) => `All flowers give ×${VARIETY[n]} for each family in bloom in the garden`, prices: ladder(5, 50, 1e16) },
  { id: 'mix', section: 'flowers', names: ['Mixed borders', 'Cottage garden', 'Wild tangle'], levels: [2, 5, 8], effect: (n) => `+${percent(0.25 * likeTimes(n))} for each other family beside a flower`, prices: ladder(8, 250, 1e15) },

  // --- The hand ---
  { id: 'reach', section: 'wild', names: ['Open hands', 'Wide hands', 'Sweeping hands'], effect: (n) => `A click catches all pollen within ${HAND_REACH[n]} patches`, prices: [180, 3e3, 1e5] },
  { id: 'brush', section: 'wild', names: ['Feather touch'], effect: () => 'Pollen is caught wherever the cursor passes, without a click', prices: [1e4] },

  // --- Bees ---
  {
    id: 'gatherers', section: 'bees', names: ['Gatherer bee', 'Gatherer duo', 'Gatherer trio', 'Gatherer band', 'Gatherer swarm', 'Gatherer cloud'], levels: [1, 2, 3, 6, 14, 24],
    effect: (n) => (n === 1 ? '1 bee gathers pollen' : `${n} bees gather pollen`), prices: ladder(24, 12, 1e15),
    // The gatherers carry the late game: more bees at what fewer once cost.
    cellPrices: [13, 150, 1500, 1.2e4, 3e6, 4.2e17],
  },
  {
    id: 'queen', section: 'bees', names: ['The queen'], prices: [3e7],
    effect: () => `A queen moves into the hive. Send her on a nuptial flight: flowers she passes give ×${1 + NUPTIAL_LIFT[1]} for ${NUPTIAL_LASTS[1]}s. She rests ${NUPTIAL_REST[1]}s`,
  },
  {
    id: 'nuptial', section: 'bees', names: ['Long flight', 'Summer flight'],
    effect: (n) => `Flowers the queen passes give ×${1 + NUPTIAL_LIFT[n + 1]} for ${NUPTIAL_LASTS[n + 1]}s. She rests ${NUPTIAL_REST[n + 1]}s`, prices: [2e9, 5e12],
  },
  {
    id: 'royal-flight', section: 'bees', names: ['Royal flight', 'Grand procession'],
    effect: (n) => `The queen flies over the whole meadow and brings back a wave of ${WAVE[n]}s of your flowers' pollen. She rests ${ROYAL_REST[n]}s`, prices: [3e8, 1e13],
  },
  {
    id: 'eternal', section: 'bees', names: ['Eternal queen'], prices: [1e32],
    effect: () => 'The queen never lands: her nuptial flight goes on forever',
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
    effect: (n) => `${n === 1 ? '1 bee flies' : `${n} bees fly`} from flower to flower. The one it sits on gives ×${DRINK[0]}`, prices: ladder(8, 1800, 1e15),
  },
  { id: 'long-visit', section: 'bees', names: ['Long visits', 'Lazy afternoons'], effect: (n) => `Pollinators stay ${VISIT[n]}s on each flower`, prices: ladder(2, 6e7, 5e11) },
  { id: 'dust', section: 'bees', names: ['Pollen dust'], levels: [3], effect: (n) => `A flower's boost lasts ${DUST[n]}s after its pollinator leaves`, prices: ladder(4, 900, 1e12) },
  { id: 'deep-drink', section: 'bees', names: ['Deep drink', 'Nectar feast'], levels: [2, 5], effect: (n) => `The flower a pollinator sits on gives ×${formatTimes(DRINK[n])}`, prices: ladder(5, 2.5e3, 1e15) },
  { id: 'shared-bloom', section: 'bees', names: ['Shared bloom', 'Shared garden'], levels: [1, 4], effect: (n) => `The ${n === 1 ? '4 flowers beside' : '8 flowers round'} a pollinator's get ${percent(SHARED[n])} of its boost`, prices: ladder(4, 1e4, 1e15) },
  {
    id: 'scouts', section: 'bees', names: ['Scout', 'Scout pair', 'Scout troop'], prices: ladder(3, 1e4, 1e9), family: 'tulip',
    effect: (n) => `${n === 1 ? '1 scout flies' : `${n} scouts fly`} far away and comes home with a gift of ${GIFT_SECONDS}s of your flowers' pollen`,
  },
  { id: 'scout-trips', section: 'bees', names: ['Quick trips'], levels: [3], effect: (n) => `Scouts come back after ${TRIP[n]}s`, prices: ladder(3, 3e4, 1e11) },
  { id: 'scout-dance', section: 'bees', names: ['Sweet gifts', 'Rich gifts'], levels: [1, 3], effect: (n) => `Gifts are worth ${GIFT_SECONDS * GIFT[n]}s of your flowers' pollen`, prices: ladder(3, 1e5, 1e13) },
  { id: 'long-dance', section: 'bees', names: ['Waggle dance'], levels: [2], effect: (n) => `A scout dances as you take her gift: flowers puff twice as fast for ${WAGGLE[n]}s`, prices: ladder(2, 3e5, 1e12) },
  { id: 'scout-home', section: 'bees', names: ['Homing scouts'], effect: () => `A scout home with its gift waits 5s for you, then carries it in`, prices: [1e16] },
  { id: 'scout-gold', section: 'bees', names: ['Golden finds'], levels: [3], effect: (n) => `Gifts come with ${FINDS[n]} puffs of golden pollen`, prices: ladder(3, 1e6, 1e14) },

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
  { id: 'gusts', section: 'wild', names: ['Meadow gusts', 'Summer storms', 'Whirlwinds'], levels: [2, 5, 6], effect: (n) => `A gust of wild pollen every ${GUSTS[n]}s`, prices: ladder(6, 4e3, 1e17) },
  {
    id: 'rain', section: 'wild', names: ['Summer rain', 'Warm showers', 'Rainy season'], levels: [1, 2, 3], prices: ladder(3, 2e5, 1e15),
    effect: (n) => `Every ${RAIN_EVERY[n]}s a ${RAIN_SECONDS}s shower: flowers puff ×${RAIN_HASTE} as often`,
  },
  { id: 'rainbow', section: 'wild', names: ['Rainbow', 'Double rainbow'], levels: [1, 2], effect: (n) => `After a shower, a rainbow: for ${RAINBOW_SECONDS[n]}s all flowers' pollen is golden`, prices: ladder(2, 1e9, 1e16) },
  { id: 'sunbeam', section: 'wild', names: ['Sunbeam', 'Sunbreak', 'Midsummer sun'], levels: [1, 2, 3], effect: (n) => `Every ${SUN_EVERY[n]}s a sunbeam sweeps the garden, turning the pollen it touches golden`, prices: ladder(3, 1e7, 1e16) },
  { id: 'quake', section: 'wild', names: ['Tremors', 'Earthquakes', 'Great quakes'], levels: [1, 2, 3], effect: (n) => `Every ${QUAKE_EVERY[n]}s the earth shakes, and every flower uses its power at once`, prices: ladder(3, 2e9, 1e16) },
  { id: 'burst-scent', section: 'wild', names: ['Bursting pollen'], levels: [2], effect: (n) => `${percent(BURST[n])} of wild pollen bursts into ${BURST_BITS[0]}`, prices: ladder(3, 300, 1e9) },
  { id: 'big-bursts', section: 'wild', names: ['Big bursts'], levels: [3], effect: (n) => `Bursting pollen bursts into ${BURST_BITS[n]}`, prices: ladder(3, 1e6, 1e14) },
  {
    id: 'shimmer', section: 'wild', names: ['Shimmering pollen'], levels: [2], prices: ladder(3, 3e4, 1e13),
    effect: (n) => `1 wild puff in ${Math.round(1 / SHIMMER[n])} shimmers: for ${SHIMMER_SECONDS[0]}s everything puffs twice as fast`,
  },
  { id: 'long-shimmer', section: 'wild', names: ['Long shimmer'], levels: [2], effect: (n) => `A shimmer lasts ${SHIMMER_SECONDS[n]}s`, prices: ladder(2, 1e9, 1e16) },

  // --- The hive ---
]

const BY_ID = new Map(SKILLS.map((s) => [s.id, s]))
export const skill = (id: SkillId): Skill => BY_ID.get(id)!
/** How many cells a skill has. */
export const cellsOf = (id: SkillId) => skill(id).names.length
/** The level a skill is at with n of its cells learned. */
export const levelOf = (id: SkillId, n: number) => (n ? (skill(id).levels?.[n - 1] ?? n) : 0)
/** A cell that leaps several levels costs what the one halfway along it would. */
/**
 * The ladders above are written as the ideas climb; the garden's growth can't keep up with them for long, so a
 * price on them is paced to what a player has by then: [power of ten on the ladder, power of ten paid], between
 * which it runs straight. Fitted with the playthrough bots (sim/).
 */
const PACE: [number, number][] = (globalThis as { __PACE?: [number, number][] }).__PACE ?? [
  [1, 1.03], [2, 2.28], [3, 2.99], [4, 3.75], [5, 5.49], [6, 6.29], [7, 6.65], [8, 7.16],
  [9, 7.93], [10, 9.17], [11, 10.01], [12, 10.56], [13, 10.79], [14, 11.11], [15, 11.33], [16, 11.44],
  [17, 11.84], [18, 12.22], [19, 12.6], [20, 12.97], [21, 13.33], [22, 13.7], [23, 14.08], [24, 14.46],
  [25, 14.83], [26, 15.2], [27, 15.6], [28, 15.97], [29, 16.34], [30, 16.72], [31, 17.09],
]
function paced(p: number) {
  const x = Math.log10(p)
  // Past either end, the nearest stretch runs on.
  const at = PACE.findIndex(([a]) => a >= x)
  const k = at < 0 ? PACE.length - 1 : Math.max(1, at)
  const [[a, b], [c, d]] = [PACE[k - 1], PACE[k]]
  const v = 10 ** (b + ((x - a) * (d - b)) / (c - a))
  // Whole pollen, and no more digits than are shown: the price read is the price paid.
  return v < 100 ? Math.max(1, Math.round(v)) : Number(v.toPrecision(2))
}
/** A cell's price on its ladder, before it is paced. */
export const ladderPrice = (id: SkillId, n: number) => skill(id).cellPrices?.[n - 1] ?? skill(id).prices[Math.floor((levelOf(id, n - 1) + 1 + levelOf(id, n)) / 2) - 1]
const priceOf = (id: SkillId, n: number) => paced(ladderPrice(id, n))
/** How many cells it takes to reach a level, at most. */
const cellsFor = (id: SkillId, level: number) => skill(id).names.filter((_, k) => levelOf(id, k + 1) <= level).length
/** The flower on a skill's cells: a family's own skills show their first flowers. */
export const cellFlower = (c: Cell) => {
  const [kind, f] = c.skill.split('-')
  const kinds = speciesIn(f as FamilyId)
  return kind === 'kind' ? kinds[c.n].id : kind === 'cross' ? kinds[0].id : undefined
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
  ['reach', 'hive', [[0, 2], [-1, 3], [0, 3]]],
  ['brush', 'reach-2', [[-2, 5]], [[-2, 4]]],
  ['buds', 'pollen-1', [[4, -2]]],
  ['kind-daisy', 'buds-1', [[9, -7], [10, -7], [9, -6]]],
  ['soil', 'buds-1', [[4, 0], [3, 1], [4, 1], [5, 1], [4, 2], [3, 2]]],
  ['gatherers', 'hive', [[-1, -1], [-1, -2], [-2, -1], [-2, -2], [-1, -3], [-2, -3]], [[0, -1]]],
  ['baskets', 'gatherers-2', [[2, -5], [2, -6], [1, -5], [1, -6], [0, -5]]],
  ['wings', 'baskets-1', [[0, -11], [-1, -10], [-1, -11], [-2, -10]], [[3, -6], [3, -7], [0, -7]]],
  ['rest', 'wings-1', [[0, -15]]],
  ['wide-sweep', 'rest-1', [[-2, -13]]],
  ['species', 'rest-1', [[3, -18], [2, -18], [3, -19], [2, -19]]],
  ['pollinators', 'gatherers-3', [[-5, -1], [-5, -2], [-6, -1], [-6, 0]]],
  ['deep-drink', 'pollinators-1', [[-4, -5], [-5, -4]], [[-4, -2]]],
  ['dust', 'deep-drink-1', [[-2, -7]]],
  ['shared-bloom', 'deep-drink-1', [[-4, -7], [-3, -8]]],
  ['long-visit', 'dust-1', [[-2, -5], [-1, -6]]],
  ['scouts', 'pollinators-1', [[-5, 2], [-4, 2], [-4, 1]]],
  ['scout-trips', 'scouts-1', [[-7, 2]]],
  ['scout-dance', 'scouts-1', [[-9, 2], [-8, 1]], [[-6, 3], [-9, 3]]],
  ['long-dance', 'scout-dance-1', [[-9, 0]]],
  ['scout-gold', 'long-dance-1', [[-7, -2]]],
  ['scout-home', 'scout-gold-1', [[-7, -4]]],
  ['queen', 'species-1', [[6, -21]]],
  ['nuptial', 'queen-1', [[9, -23], [10, -23]], [[8, -23]]],
  ['royal-flight', 'queen-1', [[6, -23], [5, -22]]],
  ['sweet-scent', 'hive', [[4, -4], [3, -4], [4, -5]]],
  ['eager-buds', 'kind-daisy-1', [[9, -10], [10, -10], [10, -11]]],
  ['kinds', 'soil-1', [[9, -4], [10, -4], [11, -4]], [[8, -4]]],
  ['rich-meadow', 'sweet-scent-1', [[5, -10], [4, -9], [4, -10], [3, -9]], [[5, -5]]],
  ['linger', 'rich-meadow-1', [[7, -12]]],
  ['land', 'kinds-1', [[12, -7], [12, -8], [13, -8]]],
  ['mix', 'land-1', [[14, -10], [14, -11], [15, -11]], [[13, -7], [14, -8]]],
  ['full-bloom', 'soil-1', [[6, -1], [7, -2]], [[5, 0]]],
  ['busy', 'full-bloom-1', [[8, -1], [9, -1]]],
  ['bud-burst', 'eager-buds-1', [[7, -10], [6, -9]]],
  ['ripe-buds', 'bud-burst-1', [[9, -12]]],
  ['self-open', 'bud-burst-1', [[7, -8], [8, -8], [7, -7]]],
  ['burst-scent', 'linger-1', [[3, -12]]],
  ['golden-scent', 'burst-scent-1', [[3, -14], [4, -15]]],
  ['big-bursts', 'burst-scent-1', [[1, -10]]],
  ['pure-gold', 'golden-scent-1', [[1, -14], [1, -13]]],
  ['swift-scent', 'golden-scent-1', [[3, -16]]],
  ['gusts', 'swift-scent-1', [[6, -16], [6, -17], [5, -17]]],
  ['shimmer', 'gusts-1', [[7, -19]], [[7, -17]]],
  ['rain', 'gusts-1', [[8, -16], [9, -16], [10, -16]]],
  ['rainbow', 'rain-1', [[8, -14], [9, -14]]],
  ['sunbeam', 'rain-1', [[8, -18], [9, -18], [10, -18]]],
  ['quake', 'rainbow-1', [[6, -14], [6, -13], [5, -13]]],
  ['long-shimmer', 'shimmer-1', [[9, -21]]],
  ['cross-tulip', 'kind-daisy-1', [[11, -9]]],
  ['kind-tulip', 'cross-tulip-1', [[14, -13], [15, -13], [15, -14]], [[14, -12]]],
  ['cross-rose', 'kind-tulip-1', [[12, -11]]],
  ['kind-rose', 'cross-rose-1', [[12, -13], [11, -13], [11, -14]]],
  ['cross-lily', 'kind-rose-1', [[15, -16]]],
  ['kind-lily', 'cross-lily-1', [[13, -16], [12, -16], [12, -17]]],
  ['cross-bell', 'kind-lily-1', [[15, -18]]],
  ['kind-bell', 'cross-bell-1', [[15, -20], [16, -20], [16, -21]]],
  ['cross-iris', 'kind-bell-1', [[15, -22]]],
  ['kind-iris', 'cross-iris-1', [[13, -22], [14, -23], [13, -23]]],
  ['eternal', 'nuptial-2', [[12, -24]], [[11, -24]]],
]

/** The cells the Eternal queen also waits for: the last of every other part of the comb, each joined to her by a line. */
const JOINS: Partial<Record<SkillId, { from: string; via: Hex[] }[]>> = {
  eternal: [
    { from: 'long-shimmer-1', via: [] },
    { from: 'kind-iris-3', via: [[13, -24]] },
  ],
}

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
  /** Other cells it waits for, each joined to it by a line of its own. */
  joins: { from: string; via: Hex[] }[]
}

export const CELLS: Cell[] = LAYOUT.flatMap(([id, from, spots, via]) =>
  spots.map((at, k): Cell => ({ id: `${id}-${k + 1}`, skill: id, name: skill(id).names[k], n: k + 1, at, price: priceOf(id, k + 1), from: k ? `${id}-${k}` : from, via: k ? [] : (via ?? []), joins: k ? [] : (JOINS[id] ?? []) })),
)
const CELL_BY_ID = new Map(CELLS.map((c) => [c.id, c]))
export const cell = (id: string): Cell | undefined => CELL_BY_ID.get(id)
export const cellEffect = (c: Cell) => skill(c.skill).effect(levelOf(c.skill, c.n))
export const isLearned = (ranks: Ranks, c: Cell) => (ranks[c.skill] ?? 0) >= c.n

/** The comb tells the game one idea at a time: each branch at the hive shows once this skill is begun. */
const AFTER: Partial<Record<SkillId, SkillId>> = { gatherers: 'buds', 'sweet-scent': 'gatherers' }
/** The cell that has to be learned before this one shows. */
export const cellBefore = (c: Cell): Cell | undefined => cell(c.from) ?? cell(`${AFTER[c.skill]}-1`)
/** What a cell still waits for, or null once only its pollen is missing. */
export function waitsFor(ranks: Ranks, families: Set<FamilyId>, c: Cell): string | null {
  const before = cellBefore(c)
  if (before && !isLearned(ranks, before)) return before.name
  const also = c.joins.map((j) => cell(j.from)!).find((x) => !isLearned(ranks, x))
  if (also) return also.name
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
