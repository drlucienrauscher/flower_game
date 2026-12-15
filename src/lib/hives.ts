// The hive: everything in the garden grows through it. Pollen buys the skills of the hive's tree,
// a honeycomb with the hive in the middle and spokes around it.
// Its bees take the pollen of the flowers on their paths home; its gatherer bees and its pull
// catch the pollen drifting over the field. The rules that use all this live in game.ts.

import { GROWTH_BASE,
  BEE_LEG_SECONDS, BEE_PATH_LENGTH, PATH_MOST, BURST_PIECES, FILL_SECONDS, SHIMMER_FILL, SHIMMER_FLOW, SHIMMER_MORE, SHIMMER_SECONDS, SWIFT_SPEED, SWIFT_WORTH, GOLDEN_CHANCE, GOLDEN_HONEY, LEVEL_STEP, PUFF_LIFE, SEED_SECONDS, WILD_PUFF_SECONDS,
  WILD_PUFFS_AT_ONCE, seedRestOf,
  formatNumber,
} from './economy'
import type { SpeciesId } from './species'

export type HiveSkillId =
  | 'worker-bee'
  | 'longer-paths'
  | 'more-bees' | 'quick-wings' | 'bumblebee' | 'mason-bee' | 'carpenter-bee' | 'orchid-bee'
  | 'baskets'
  | 'seeding' | 'tending' | 'long-spurt' | 'quick-fill' | 'nursing' | 'master-tending' | 'royal-tending' | 'golden-tending'
  | 'knock-loose' | 'knock-worth' | 'buzzing' | 'sweet-visits'
  | 'linger' | 'hive-pull' | 'pull-strength'
  | 'gatherers' | 'gatherer-wings' | 'gatherer-baskets' | 'gatherer-rest' | 'wide-sweep' | 'big-baskets'
  | 'sweet-scent' | 'wild-seeds' | 'rich-meadow' | 'lush-meadow' | 'gusts' | 'golden-scent'
  | 'burst-scent' | 'swift-scent' | 'shimmer-scent' | 'long-shimmer'
  | 'warm-hive' | 'warmer' | 'warm-reach' | 'dew' | 'heavy-dew'
  | 'rumble' | 'rumble-reach' | 'rumble-worth' | 'seed-wind' | 'seed-mix' | 'seed-burst' | 'last-bloom' | 'make-room'

/**
 * The spokes of the tree, out from the hive in the middle: one per side of the hex, and more
 * between them (diagonal spokes, which run out from the hex's corners).
 */
export type HiveSpokeId = 'lines' | 'wings' | 'baskets' | 'pollen' | 'blooms' | 'pull' | 'gatherers' | 'scent' | 'warmth'

export interface HiveSkill {
  id: HiveSkillId
  /** Its spoke. The hive's own cell in the middle is no skill. */
  spoke: HiveSpokeId
  /**
   * How far out along its spoke (1 = next to the hive). It needs the cell before it on the spoke
   * (the hive's, for ring 1), and costs more pollen the further out it is (skillPrice).
   */
  ring: number
  name: string
  /** What a cell of it does, for the tree: the nth cell (1 for the first), never the ones after. */
  effect: string | ((n: number) => string)
  /** How many cells of it the comb has (a test checks HIVE_CELLS agrees): each cell is one rank. */
  maxRank: number
}

export type HiveSkillRanks = Partial<Record<HiveSkillId, number>>

export type BeeSpeciesId = 'honeybee' | 'bumblebee' | 'mason-bee' | 'carpenter-bee' | 'orchid-bee'

/** What a hive's rules need: its skill ranks (its bees' species is a cell of the tree too). */
export interface HiveStats {
  skills: HiveSkillRanks
}

/** Seconds a growth spurt lasts at first: a bee's visit starts one, and another visit only starts it afresh. */
export const SPURT_SECONDS = 5
/** Seconds a growth spurt lasts, by cells of Longer spurts (index 0 = none). */
export const SPURT_LENGTHS = [SPURT_SECONDS, 8, 12, 16, 20, 25]
/**
 * The tending clusters, in order: each skill's cells carry on from the last one's. There is a cell for
 * every step up the flowers' ladder after the Common Daisy: its flower level (economy.ts), and its
 * price, a few minutes' pollen from the flowers before it, so a new flower never grows slowly for long.
 */
export const TENDING_CLUSTERS: { id: HiveSkillId; steps: [level: number, price: number][] }[] = [
  // Oxeye, Golden Marguerite, Gerbera, Painted and Blue Daisy.
  { id: 'tending', steps: [[2, 200], [2.5, 2e3], [3, 2.5e4], [3 + 1 / 3, 1.5e5], [3 + 2 / 3, 6e5]] },
  // Seaside, Shasta and Crown Daisy, then the Red Tulip.
  { id: 'nursing', steps: [[4, 3e6], [4.5, 1.2e7], [5, 8e7], [5 + 1 / 3, 2.5e8]] },
  // The other tulips, up to the Viceroy.
  { id: 'master-tending', steps: [[5 + 2 / 3, 8e8], [6, 2.5e9], [6 + 1 / 3, 7.5e9], [6 + 2 / 3, 2.5e10]] },
  // Semper Augustus; the Dog Rose and the White Rose, the two that grow from seed over and over (the other
  // roses come out of fights); the Blue Rose; then one for about every two flowers, until those chapters are worked out.
  { id: 'royal-tending', steps: [[7, 7e10], [7.25, 2.5e11], [7.75, 1.5e12], [8.5, 1.5e13], [9.25, 1.5e14]] },
  { id: 'golden-tending', steps: [[10.2, 3e15], [11.3, 1.3e17], [12.5, 7.5e18], [13.8, 6e20], [15, 3.6e22], [16.32, 3e24]] },
]
/** Seconds of growth spurts a flower takes to bloom with the tending cell meant for it, off the warm ground. */
export const SPURTS_TO_BLOOM = 60
/**
 * How much faster a flower grows in a growth spurt, by tending cells learned (index 0 = the first), all
 * clusters together: 2 is 200% faster. Rounded to two figures.
 */
export const SPURTS = TENDING_CLUSTERS.flatMap((c) => c.steps.map(([level]) => Number(((GROWTH_BASE * LEVEL_STEP ** (level - 1)) / SPURTS_TO_BLOOM).toPrecision(2))))
/** Tending cells in the clusters before one. */
const tendingBefore = (id: HiveSkillId) =>
  TENDING_CLUSTERS.slice(0, TENDING_CLUSTERS.findIndex((c) => c.id === id)).reduce((n, c) => n + c.steps.length, 0)
const tendingCells = (id: HiveSkillId) => TENDING_CLUSTERS.find((c) => c.id === id)!.steps.length

/** Seconds from one meadow seed to the next, by rank of Seed wind (index 0 = Meadow seeds alone). */
export const SEED_WIND = [SEED_SECONDS, 20, 13, 9, 6, 4]
/** Share of meadow seeds that are of a found flower past its family's first, by rank of Mixed seeds. */
export const SEED_MIX = [0, 0.3, 0.5, 0.7]

/** Seconds a dewdrop takes to form on a growing flower, by rank of Morning dew (index 0 = rank 1). */
export const DEW_SECONDS = [20, 15, 12, 10]
/** Seconds of its growth a flower gains from a dewdrop you click, by rank of Heavy dew. */
export const DEW_WORTH = [15, 20, 25, 30]
/** Flowers' pollen a bee can hold on one trip, by rank of Baskets: once full, it takes no more. */
export const BASKETS = [1, 2, 3, 4, 5, 6, 8, 10, 12]
/** Chance a bee knocks some pollen loose as it takes a flower's, by rank of Knock loose: a puff on top. */
export const KNOCK_CHANCE = [0, 0.25, 0.5, 0.75]
/** What a knocked-loose puff is worth, as a share of the flower's pollen, by rank of Heavy knocks. */
export const KNOCK_WORTH = [0.5, 0.75, 1]
/** Each rank of Quick fill makes a flower's pollen fill in this share of the time. */
export const QUICK_FILL = 0.6
/** Share of a filling flower's wait a bee's visit cuts, by rank of Buzzing. */
export const BUZZ = [0, 0.25, 0.5, 0.75]
/** Pollen for the Worker bee: the first minutes of clicking pollen buy it. */
export const WORKER_BEE_PRICE = 10
/** Pollen for Seeding, first on the Blooms spoke: a price of its own, like the Worker bee's. */
export const SEEDING_PRICE = 25
/** Cells with a price of their own, not counted toward how far out the cells past them are priced. */
const FIXED_PRICES: Partial<Record<HiveSkillId, number>> = { 'worker-bee': WORKER_BEE_PRICE, seeding: SEEDING_PRICE }
/**
 * Pollen for the first rank of a ring-1 cell; each ring out costs PRICE_RING times more, and each
 * rank of a cell PRICE_RANK times the rank before.
 */
export const PRICE_BASE = 25
export const PRICE_RING = 4
export const PRICE_RANK = 3

/**
 * The hive's warmth: how much faster flowers on warm patches grow and fill with pollen (0.25 = 25%
 * faster), by rank of Warmer (Warm hive gives the first). Patches past the first ring get half.
 */
export const WARMTH = [0.25, 0.5, 1, 2, 4]
/** How far the warmth reaches, in patches out from the hive (diagonals count as one), by rank of Warm reach. */
export const WARM_REACH = [1, 2, 3]
/** Seconds between the hive's rumbles, by rank of Rumbling hive (rank 1 first). */
export const RUMBLE_SECONDS = [300, 180, 120, 60]
/** How far out a rumble shakes flowers, in patches (diagonals count as one), by rank of Rumble reach. */
export const RUMBLE_REACH = [1, 2, 3, 4]
/** What pollen a rumble shakes loose is worth, as a share of the flower's, by rank of Deep rumble. */
export const RUMBLE_WORTH = [0.25, 0.5, 0.75, 1, 1.25]
/** What a seed nobody catches bursts into, as a share of its flowers' pollen, by rank of Bursting seeds (rank 1 first). */
export const SEED_BURST = [0.25, 0.5, 0.75, 1, 1.25]
/** Pieces a seed bursts into: its worth shared between them. */
export const SEED_BURST_PIECES = 3
/** Times its full pollen a grown flower bursts into when you pull it up, by rank of Last bloom (its first cell first). */
export const LAST_BLOOM = [1, 2, 3, 5, 10]

/** How long pollen drifts before it is gone, times PUFF_SECONDS, by rank of Linger. */
export const LINGER = [1, 1.5, 2, 3]
/**
 * How far the hive's pull reaches, in patches out from the hive (counting diagonals as one), by rank
 * of Hive pull: the 8 patches round it, then two patches out, then the whole field.
 */
export const PULL_REACH = [0, 1, 2, Infinity]
/**
 * How hard the hive pulls, by rank of Strong pull: how many patches a second it draws light pollen
 * (weight 1) from far off; pollen comes slower the heavier it is (divided by its weight), and three
 * times as fast close by. Tuned so heavy pollen far out is always yours to catch: fully learned, with
 * all of Linger, the pull brings weight 3 in from the far corner of the field but not weight 4 (the
 * heaviest a gatherer can lift); without Linger, only weight 1 from that far.
 */
export const PULL = [0.13, 0.17, 0.22, 0.28, 0.37, 0.49, 0.64]
/**
 * Scent: the hive's smell, drawing more in from the meadow. Each Sweet scent cell takes the seconds it
 * lists off the wait between puffs of wild pollen (WILD_PUFF_SECONDS), and lets one more drift at once.
 */
export const SWEET_SCENT = [1, 1, 0.5]
/** Chance a wild puff is golden, by rank of Golden scent. */
export const GOLDEN_SCENT = [GOLDEN_CHANCE, 1 / 15, 1 / 8]
/**
 * What a wild puff is worth (a golden one five times it), by rank of Rich meadow, then of Lush meadow
 * (rank 1 first): it climbs with the flowers, each cell priced like the worker bees' of its time, so
 * the meadow keeps mattering beside them (sim/shares.sim.ts measures it).
 */
export const RICH_MEADOW = [1, 20, 200, 4e3, 2.5e4, 6e5, 8e6]
export const LUSH_MEADOW = [6e7, 7e8, 1e10, 2e11, 5e13, 2e15, 1e18]
const RICH_MEADOW_PRICES = [2e3, 3e4, 5e5, 1e7, 1e8, 1e9]
const LUSH_MEADOW_PRICES = [1e10, 8e10, 5e12, 8e13, 5e15, 5e17, 3e19]
/** Seconds between gusts from the meadow, by rank of Meadow gusts (rank 1 first), and the puffs each blows in. */
export const GUST_SECONDS = [90, 60, 45, 30, 20]
export const GUST_PUFFS = 10
/** Seconds a gust's puffs are yours alone to chase, before the gatherers go after them (they blow in for the first one or two). */
export const GUST_LEAD = 4.5
const GUST_PRICES = [1e6, 5e7, 5e9, 1e12, 5e14]
/** Chance a puff (wild, or off a flower) is a burst puff, by rank of Bursting scent. */
export const BURST_SCENT = [0, 1 / 40, 1 / 20, 1 / 10]
/** Chance a wild puff is swift pollen, by rank of Swift scent. */
export const SWIFT_SCENT = [0, 1 / 60, 1 / 30, 1 / 15]
/** Chance a wild puff is shimmering pollen, by rank of Shimmering scent. */
export const SHIMMER_SCENT = [0, 1 / 200, 1 / 100, 1 / 50]
/** Seconds each Long shimmer cell adds to a shimmer. */
export const LONG_SHIMMER = [5, 5]
/**
 * Pollen a gatherer bee gathers before it flies home, by rank of Gatherer baskets: enough, when a cell
 * comes within reach, for all that your flowers let drift by then (it can't lift a puff worth more).
 */
export const GATHERER_CARRY = [10, 100, 1e3, 2e4, 5e5, 1e7, 1.5e9, 2e10, 1.5e11]
/** The same by rank of Big baskets (rank 1 first), which carries on from them. */
export const BIG_BASKETS = [1e13, 3e15, 5e16, 4e17, 8e19]
const BIG_BASKET_PRICES = [8e13, 2e15, 5e16, 1e18, 3e19]
/** How far round the pollen it catches a gatherer sweeps up more, in patches, by rank of Wide sweep. */
export const WIDE_SWEEP = [0, 0.4, 0.6, 0.8, 1]
const WIDE_SWEEP_PRICES = [3e5, 3e7, 2e10, 1e14]
/** Patches a second a gatherer bee flies, by rank of Gatherer wings: slow at first. */
export const GATHERER_SPEED = [1.75, 2.75, 4, 6]
/**
 * Seconds a gatherer rests in the hive after bringing pollen home; each Quick rest cell takes off
 * the seconds it lists (later gatherer kinds may need more rest, so the cells cut, they don't set).
 */
export const GATHERER_REST = 2
/** Seconds in all a gatherer waits on one trip for pollen to go after, before it brings home what it has. */
export const GATHERER_WAIT = 4
/** The share of its basket at which a gatherer counts as full: the last bit of room is hard to fill. */
export const GATHERER_FULL = 0.9
export const QUICK_REST = [0.5, 0.5, 0.5]
/** The shortest rest Quick rest can bring it to. */
export const LEAST_REST = 0.5

/**
 * The spokes, clockwise from the top, with the hex direction each runs (axial q, r). A diagonal
 * spoke runs out from a corner of the hive's hex, between two others.
 */
export const HIVE_SPOKES: { id: HiveSpokeId; name: string; dir: [number, number]; diagonal?: true }[] = [
  { id: 'pull', name: 'Pull', dir: [1, -2], diagonal: true },
  { id: 'lines', name: 'Lines', dir: [1, -1] },
  { id: 'wings', name: 'Bees', dir: [0, 1] },
  { id: 'gatherers', name: 'Gatherers', dir: [-1, 2], diagonal: true },
  { id: 'baskets', name: 'Baskets', dir: [-1, 1] },
  { id: 'pollen', name: 'Pollen', dir: [-1, 0] },
  { id: 'blooms', name: 'Blooms', dir: [0, -1] },
]

/** A species' name and about, looked up when the tree is built (BEE_SPECIES is defined below). */
const speciesNamed = (id: BeeSpeciesId) => BEE_SPECIES_NAMES[id]
const speciesAbout = (id: BeeSpeciesId) => BEE_SPECIES_ABOUT[id]
const BEE_SPECIES_NAMES: Record<BeeSpeciesId, string> = {
  honeybee: 'Honeybee', bumblebee: 'Bumblebee', 'mason-bee': 'Mason bee', 'carpenter-bee': 'Carpenter bee', 'orchid-bee': 'Orchid bee',
}
const BEE_SPECIES_ABOUT: Record<BeeSpeciesId, string> = {
  honeybee: 'Where every garden starts.',
  bumblebee: 'Big and fuzzy: its growth spurts are twice as strong, and it brings home 25% more pollen.',
  'mason-bee': 'One more patch on every path, a little faster, with 50% more pollen.',
  'carpenter-bee': 'A strong builder: one more bee, and twice the pollen.',
  'orchid-bee': 'Shining and swift, at home among orchids: three times the pollen.',
}

export const HIVE_SKILLS: HiveSkill[] = [
  {
    id: 'worker-bee', spoke: 'wings', ring: 1, name: 'Worker bee', maxRank: 1,
    effect: "The hive's first bee: it flies its path, takes the pollen of the flowers on it home, and carries one flower's pollen to the next. The spokes for its paths, baskets, blooms and pollen need it",
  },
  {
    id: 'longer-paths', spoke: 'lines', ring: 1, name: 'Longer paths', maxRank: PATH_MOST - BEE_PATH_LENGTH,
    effect: (n) => `A bee's path can take ${BEE_PATH_LENGTH + n} patches`,
  },
  {
    id: 'more-bees', spoke: 'wings', ring: 2, name: 'More bees', maxRank: 4,
    effect: '+1 bee, which you can send down its own path',
  },
  {
    id: 'quick-wings', spoke: 'wings', ring: 3, name: 'Quick wings', maxRank: 8,
    effect: (n) => `Bees fly ${25 * n}% faster`,
  },
  // The bees' species, out along the Bees spoke past Quick wings: each evolves the hive's bees.
  ...(['bumblebee', 'mason-bee', 'carpenter-bee', 'orchid-bee'] as const).map((id, k): HiveSkill => ({
    id, spoke: 'wings', ring: 4 + k, name: `${speciesNamed(id)}s`, maxRank: 1,
    effect: `Your bees evolve into ${speciesNamed(id)}s. ${speciesAbout(id)}`,
  })),
  {
    id: 'baskets', spoke: 'baskets', ring: 1, name: 'Baskets', maxRank: BASKETS.length - 1,
    effect: (n) => `A bee brings home the pollen of the last ${BASKETS[n]} flowers it took from. It still carries only the last flower's pollen on to the next`,
  },
  {
    id: 'seeding', spoke: 'blooms', ring: 1, name: 'Seeding', maxRank: 1,
    effect: 'A bee bringing a flower pollen of its own family pollinates it: the flower lets a seed drift off, for you to catch. Without it, bees carry pollen from flower to flower but nothing comes of it',
  },
  {
    id: 'tending', spoke: 'blooms', ring: 2, name: 'Tending bees', maxRank: tendingCells('tending'),
    effect: (n) => n === 1
      ? `A bee's visit gives a growing flower a ${SPURT_SECONDS}-second growth spurt: it grows ${spurtText(SPURTS[0])}`
      : `In a growth spurt a flower grows ${spurtText(SPURTS[n - 1])}`,
  },
  {
    id: 'long-spurt', spoke: 'blooms', ring: 3, name: 'Longer spurts', maxRank: SPURT_LENGTHS.length - 1,
    effect: (n) => `A growth spurt lasts ${SPURT_LENGTHS[n]} seconds`,
  },
  {
    id: 'quick-fill', spoke: 'blooms', ring: 3, name: 'Quick fill', maxRank: 2,
    effect: `Flowers on your bees' paths fill with pollen in ${QUICK_FILL * 100}% of the time, so bees can take it sooner`,
  },
  // The next clusters of tending: each carries on where the last one ends.
  ...([['nursing', 'Nursing bees'], ['master-tending', 'Master tending'], ['royal-tending', 'Royal tending'], ['golden-tending', 'Golden tending']] as const).map(([id, name], k): HiveSkill => ({
    id, spoke: 'blooms', ring: 4 + k, name, maxRank: tendingCells(id),
    effect: (n) => `In a growth spurt a flower grows ${spurtText(SPURTS[tendingBefore(id) + n - 1])}`,
  })),
  {
    id: 'knock-loose', spoke: 'pollen', ring: 1, name: 'Knock loose', maxRank: KNOCK_CHANCE.length - 1,
    effect: (n) => n === 1
      ? `As a bee takes a flower's pollen, ${KNOCK_CHANCE[1] * 100}% of the time it knocks some loose too: a puff worth ${KNOCK_WORTH[0] * 100}% of it, drifting off for you, your gatherers or the hive's pull to catch`
      : `Bees knock pollen loose ${KNOCK_CHANCE[n] * 100}% of the time`,
  },
  {
    id: 'knock-worth', spoke: 'pollen', ring: 2, name: 'Heavy knocks', maxRank: KNOCK_WORTH.length - 1,
    effect: (n) => `Pollen knocked loose is worth ${KNOCK_WORTH[n] * 100}% of the flower's pollen`,
  },
  {
    id: 'buzzing', spoke: 'pollen', ring: 2, name: 'Buzzing', maxRank: BUZZ.length - 1,
    effect: (n) => n === 1
      ? `A bee passing a flower that is still filling buzzes it: it cuts ${BUZZ[1] * 100}% off the time left until its pollen is full`
      : `A buzz cuts ${BUZZ[n] * 100}% off the time left`,
  },
  {
    id: 'sweet-visits', spoke: 'pollen', ring: 3, name: 'Sweet visits', maxRank: 2,
    effect: (n) => n === 1
      ? 'A bee that comes by while a flower is still filling makes its pollen sweet: the next pollen taken from it is worth double'
      : 'Sweet pollen is worth triple',
  },
  {
    id: 'linger', spoke: 'pull', ring: 1, name: 'Linger', maxRank: LINGER.length - 1,
    effect: (n) => `All drifting pollen lasts ${LINGER[n]} times as long before it is gone: ${Math.round(PUFF_LIFE * LINGER[n] * 10) / 10} seconds`,
  },
  {
    id: 'hive-pull', spoke: 'pull', ring: 4, name: 'Hive pull', maxRank: PULL_REACH.length - 1,
    effect: (n) => n === 1
      ? `The hive draws in drifting pollen on the 8 patches round it, and takes what reaches it: light pollen at ${PULL[0]} patches a second, three times as fast close by, heavy pollen slower by its weight`
      : PULL_REACH[n] === Infinity
        ? `The hive's pull reaches the whole field`
        : `The hive's pull reaches ${PULL_REACH[n]} patches out`,
  },
  {
    id: 'pull-strength', spoke: 'pull', ring: 5, name: 'Strong pull', maxRank: PULL.length - 1,
    effect: (n) => `The hive pulls light pollen at ${PULL[n]} patches a second. Heavy pollen comes slower by its weight`,
  },
  {
    id: 'gatherers', spoke: 'gatherers', ring: 1, name: 'Gatherer bees', maxRank: 10,
    effect: `+1 gatherer bee: it flies out to the richest drifting pollen it can carry, catches it, and brings it home once its basket is nearly full or it finds no more. Then it rests ${GATHERER_REST} seconds in the hive before it flies out again`,
  },
  {
    id: 'gatherer-wings', spoke: 'gatherers', ring: 2, name: 'Gatherer wings', maxRank: GATHERER_SPEED.length - 1,
    effect: (n) => `Gatherers fly ${GATHERER_SPEED[n]} patches a second`,
  },
  {
    id: 'gatherer-baskets', spoke: 'gatherers', ring: 3, name: 'Gatherer baskets', maxRank: GATHERER_CARRY.length - 1,
    effect: (n) => `A gatherer carries ${formatNumber(GATHERER_CARRY[n])} pollen a trip`,
  },
  {
    id: 'big-baskets', spoke: 'gatherers', ring: 5, name: 'Big baskets', maxRank: BIG_BASKETS.length,
    effect: (n) => `A gatherer carries ${formatNumber(BIG_BASKETS[n - 1])} pollen a trip`,
  },
  {
    id: 'wide-sweep', spoke: 'gatherers', ring: 3, name: 'Wide sweep', maxRank: WIDE_SWEEP.length - 1,
    effect: (n) => `A gatherer catching pollen sweeps up all it can still carry within ${WIDE_SWEEP[n]} patches of it`,
  },
  {
    id: 'gatherer-rest', spoke: 'gatherers', ring: 4, name: 'Quick rest', maxRank: QUICK_REST.length,
    effect: (n) => `Gatherers rest ${GATHERER_REST - QUICK_REST.slice(0, n).reduce((a, b) => a + b, 0)} seconds in the hive after bringing pollen home`,
  },
  {
    id: 'sweet-scent', spoke: 'scent', ring: 1, name: 'Sweet scent', maxRank: SWEET_SCENT.length,
    effect: (n) => {
      const every = WILD_PUFF_SECONDS - SWEET_SCENT.slice(0, n).reduce((a, b) => a + b, 0)
      return `Wild pollen blows in every ${round1(every)} second${round1(every) === 1 ? '' : 's'}, and ${WILD_PUFFS_AT_ONCE + n} puffs drift at once`
    },
  },
  {
    id: 'wild-seeds', spoke: 'scent', ring: 1, name: 'Meadow seeds', maxRank: 1,
    effect: () => `The meadow's seeds drift in over the field, one every ${formatGap(SEED_SECONDS)}`,
  },
  {
    id: 'rich-meadow', spoke: 'scent', ring: 2, name: 'Rich meadow', maxRank: RICH_MEADOW.length - 1,
    effect: (n) => `Wild pollen is worth ${formatNumber(RICH_MEADOW[n])} a puff, golden pollen ${formatNumber(RICH_MEADOW[n] * GOLDEN_HONEY)}`,
  },
  {
    id: 'lush-meadow', spoke: 'scent', ring: 3, name: 'Lush meadow', maxRank: LUSH_MEADOW.length,
    effect: (n) => `Wild pollen is worth ${formatNumber(LUSH_MEADOW[n - 1])} a puff, golden pollen ${formatNumber(LUSH_MEADOW[n - 1] * GOLDEN_HONEY)}`,
  },
  {
    id: 'gusts', spoke: 'scent', ring: 4, name: 'Meadow gusts', maxRank: GUST_SECONDS.length,
    effect: (n) => `Every ${formatGap(GUST_SECONDS[n - 1])} a gust blows ${GUST_PUFFS} puffs of wild pollen over the field`,
  },
  {
    id: 'golden-scent', spoke: 'scent', ring: 3, name: 'Golden scent', maxRank: GOLDEN_SCENT.length - 1,
    effect: (n) => `1 wild puff in ${Math.round(1 / GOLDEN_SCENT[n])} is golden`,
  },
  {
    id: 'burst-scent', spoke: 'scent', ring: 2, name: 'Bursting scent', maxRank: BURST_SCENT.length - 1,
    effect: (n) => n === 1
      ? `Now and then pollen comes as a burst puff, 1 in ${1 / BURST_SCENT[1]}, from the meadow or off a flower: click it (or a gatherer reaches it) and it pops into ${BURST_PIECES} small puffs, each worth what it was, for you, your gatherers and the hive's pull`
      : `1 puff in ${1 / BURST_SCENT[n]} comes as a burst puff`,
  },
  {
    id: 'swift-scent', spoke: 'scent', ring: 3, name: 'Swift scent', maxRank: SWIFT_SCENT.length - 1,
    effect: (n) => n === 1
      ? `Swift pollen streaks in from the meadow, 1 wild puff in ${1 / SWIFT_SCENT[1]}: ${SWIFT_SPEED} times as fast as other pollen, and worth ${SWIFT_WORTH} times as much`
      : `1 wild puff in ${1 / SWIFT_SCENT[n]} is swift`,
  },
  {
    id: 'shimmer-scent', spoke: 'scent', ring: 4, name: 'Shimmering scent', maxRank: SHIMMER_SCENT.length - 1,
    effect: (n) => n === 1
      ? `Shimmering pollen drifts in from the meadow, 1 wild puff in ${1 / SHIMMER_SCENT[1]}. Catch it, and for ${SHIMMER_SECONDS} seconds wild pollen blows in ${SHIMMER_FLOW} times as often, ${SHIMMER_MORE} more puffs drift at once, and flowers fill with pollen ${SHIMMER_FILL} times as fast`
      : `1 wild puff in ${1 / SHIMMER_SCENT[n]} shimmers`,
  },
  {
    id: 'long-shimmer', spoke: 'scent', ring: 5, name: 'Long shimmer', maxRank: LONG_SHIMMER.length,
    effect: (n) => {
      return `A shimmer lasts ${SHIMMER_SECONDS + LONG_SHIMMER.slice(0, n).reduce((a, b) => a + b, 0)} seconds`
    },
  },
  {
    id: 'warm-hive', spoke: 'warmth', ring: 1, name: 'Warm hive', maxRank: 1,
    effect: `The hive warms the 8 patches round it: flowers there grow and fill with pollen ${WARMTH[0] * 100}% faster`,
  },
  {
    id: 'warmer', spoke: 'warmth', ring: 2, name: 'Warmer', maxRank: WARMTH.length - 1,
    effect: (n) => `Flowers on warm patches grow and fill ${WARMTH[n] * 100}% faster`,
  },
  {
    id: 'warm-reach', spoke: 'warmth', ring: 3, name: 'Warm reach', maxRank: WARM_REACH.length - 1,
    effect: (n) => `The hive's warmth reaches ${WARM_REACH[n]} patches out. Past the first ring round the hive, patches get half of it`,
  },
  {
    id: 'dew', spoke: 'warmth', ring: 2, name: 'Morning dew', maxRank: DEW_SECONDS.length,
    effect: (n) => n === 1
      ? `Every ${DEW_SECONDS[0]} seconds a dewdrop forms on each growing flower. Click it, and the flower grows ${DEW_WORTH[0]} seconds' worth at once`
      : `A dewdrop forms on a growing flower every ${DEW_SECONDS[n - 1]} seconds`,
  },
  {
    id: 'heavy-dew', spoke: 'warmth', ring: 3, name: 'Heavy dew', maxRank: DEW_WORTH.length - 1,
    effect: (n) => `A dewdrop you click is worth ${DEW_WORTH[n]} seconds of the flower's growth`,
  },
  {
    id: 'rumble', spoke: 'warmth', ring: 2, name: 'Rumbling hive', maxRank: RUMBLE_SECONDS.length,
    effect: (n) => n === 1
      ? `Every ${RUMBLE_SECONDS[0] / 60} minutes the hive rumbles: full flowers on the 8 patches round it let their pollen go, drifting, worth ${RUMBLE_WORTH[0] * 100}% of theirs`
      : `The hive rumbles every ${formatGap(RUMBLE_SECONDS[n - 1])}`,
  },
  {
    id: 'rumble-reach', spoke: 'warmth', ring: 3, name: 'Rumble reach', maxRank: RUMBLE_REACH.length - 1,
    effect: (n) => `A rumble shakes flowers ${RUMBLE_REACH[n]} patches out`,
  },
  {
    id: 'rumble-worth', spoke: 'warmth', ring: 3, name: 'Deep rumble', maxRank: RUMBLE_WORTH.length - 1,
    effect: (n) => `Pollen a rumble shakes loose is worth ${RUMBLE_WORTH[n] * 100}% of the flower's`,
  },
  {
    id: 'seed-wind', spoke: 'scent', ring: 2, name: 'Seed wind', maxRank: SEED_WIND.length - 1,
    effect: (n) => `A seed drifts in from the meadow every ${formatGap(SEED_WIND[n])}`,
  },
  {
    id: 'seed-mix', spoke: 'scent', ring: 3, name: 'Mixed seeds', maxRank: SEED_MIX.length - 1,
    effect: (n) => n === 1
      ? `${SEED_MIX[1] * 100}% of the meadow's seeds are of other flowers you have found, all but the furthest in each family. Broken tulips set no seed`
      : `${SEED_MIX[n] * 100}% of the meadow's seeds are of other flowers you have found`,
  },
  {
    id: 'seed-burst', spoke: 'scent', ring: 2, name: 'Bursting seeds', maxRank: SEED_BURST.length,
    effect: (n) => n === 1
      ? `A seed you don't catch, from the meadow or a flower, bursts into ${SEED_BURST_PIECES} puffs of pollen as it fades, together worth ${SEED_BURST[0] * 100}% of its flowers' pollen`
      : `Burst seeds are worth ${SEED_BURST[n - 1] * 100}% of their flowers' pollen`,
  },
  {
    id: 'last-bloom', spoke: 'scent', ring: 2, name: 'Last bloom', maxRank: LAST_BLOOM.length,
    effect: (n) => n === 1
      ? `A grown flower you pull up bursts into ${BURST_PIECES} puffs of pollen, together worth as much as its full pollen`
      : `A flower you pull up bursts into ${LAST_BLOOM[n - 1]} times its full pollen`,
  },
  {
    id: 'make-room', spoke: 'scent', ring: 3, name: 'Make room', maxRank: 2,
    effect: (n) => n === 1
      ? 'A grown flower you pull up showers the flowers beside it with pollen: those of its level or lower fill up at once, and with Seeding it pollinates those of its family'
      : 'A pulled-up flower showers all 8 patches round it',
  },
]

/** Minutes, or a minute, or seconds: how often something comes round. */
function formatGap(sec: number) {
  return sec % 60 ? `${sec} seconds` : sec === 60 ? 'minute' : `${sec / 60} minutes`
}

/**
 * The comb: one cell per rank of each skill, on a hex grid round the hive at (0, 0), axial (q, r).
 * A cell can be bought once the cell it grows from is (cantLearnCell), so the layout, with its forks
 * and gaps, is what decides the order. Four cells grow from the hive, each the head of a part of the
 * comb: the Worker bee (all a bee does grows out of it), Meadow seeds (the scent), Linger (the pull)
 * and Warm hive. DIRS are the six directions, counter-clockwise from east (pointy-topped hexes: r
 * grows downward).
 */
export const DIRS: [number, number][] = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]
export interface HiveCell {
  /** `${skill}-${n}`, n counting the skill's cells from the hive outward. */
  id: string
  skill: HiveSkillId
  /** Axial position, the hive at (0, 0). */
  at: [number, number]
  /** How far along the game it is, for its price (cellPrice): 1 for the first cells. */
  tier: number
  /** The cell it grows from ('hive' for the hive): it can be learned once that one is. A line joins them across any gap. */
  from: string
  /** Where the line from that cell turns a corner on its way here (axial hexes), if it does. */
  via?: [number, number][]
}
/**
 * Each skill's cells, in order out from the hive, as [q, r, tier], the cell its first grows from
 * (each later one grows from the one before), and where the line to its first turns corners.
 * The comb is made of groups, one idea each: a little cluster of touching cells (all one skill, or
 * the bee kinds), set apart from every other group, with lines between groups. A group grows from the
 * first cell of another (rarely its last, for an idea taken further), so ideas don't hang off each
 * other's dearest cells. Heads by the hive each start a group of their own. The hive's own skills
 * (above: Meadow seeds, Wild pollen from Sweet scent, and the hive's own from Warm hive) never touch
 * what a bee does (below, all from the Worker bee). Every line runs along the
 * comb, centre to centre through the cells' sides, turning only in a cell's middle; nothing sits
 * right beside the hive. No cell sits behind a dearer one (the comb test checks all of this).
 */
const LAYOUT: [HiveSkillId, string, [number, number, number][], [number, number][]?][] = [
  ['wild-seeds', 'hive', [[-2, 0, 1]]],
  ['seed-wind', 'wild-seeds-1', [[-9, -4, 2], [-10, -4, 3], [-11, -4, 4], [-12, -3, 4], [-11, -3, 5]], [[-1, -1], [-1, -4]]],
  ['seed-mix', 'seed-wind-1', [[-12, -1, 3], [-11, -1, 4], [-11, 0, 5]]],
  ['seed-burst', 'wild-seeds-1', [[-2, -3, 2], [-3, -3, 3], [-4, -2, 4], [-5, -2, 5], [-4, -3, 6]]],
  ['last-bloom', 'wild-seeds-1', [[-5, 0, 2], [-6, 0, 3], [-7, 0, 4], [-7, -1, 5], [-8, -1, 6]]],
  ['make-room', 'last-bloom-1', [[-7, -3, 3], [-8, -3, 4]], [[-5, -1], [-6, -1], [-6, -3]]],
  ['sweet-scent', 'hive', [[0, -2, 1], [1, -3, 2], [2, -4, 3]]],
  ['linger', 'sweet-scent-1', [[0, -6, 1], [-1, -6, 2], [0, -7, 3]]],
  ['rich-meadow', 'sweet-scent-1', [[-5, -6, 2], [-4, -7, 3], [-5, -7, 3], [-6, -7, 4], [-6, -6, 5], [-7, -6, 5]], [[0, -5], [-5, -5]]],
  ['lush-meadow', 'rich-meadow-6', [[-10, -6, 5], [-11, -6, 6], [-12, -6, 6], [-13, -6, 7], [-12, -7, 7], [-11, -7, 7], [-10, -7, 7]]],
  ['gusts', 'swift-scent-1', [[-12, -9, 4], [-13, -9, 4], [-14, -9, 5], [-13, -10, 6], [-12, -10, 7]], [[-8, -8], [-12, -8]]],
  ['golden-scent', 'sweet-scent-1', [[-2, -9, 3], [-3, -9, 4]], [[0, -5], [-2, -5]]],
  ['swift-scent', 'golden-scent-1', [[-7, -9, 3], [-8, -9, 4], [-7, -10, 5]], [[-2, -10], [-6, -10]]],
  ['burst-scent', 'sweet-scent-1', [[3, -9, 3], [4, -9, 3], [4, -10, 4]], [[0, -5], [3, -8]]],
  ['shimmer-scent', 'burst-scent-1', [[2, -12, 4], [1, -12, 5], [2, -13, 6]], [[3, -12]]],
  ['long-shimmer', 'shimmer-scent-1', [[-2, -13, 6], [-3, -13, 7]], [[1, -11], [-2, -11]]],
  ['warm-hive', 'hive', [[2, -2, 1]]],
  ['warmer', 'warm-hive-1', [[6, -2, 2], [7, -2, 3], [8, -3, 4], [7, -3, 6]]],
  ['warm-reach', 'warm-hive-1', [[7, -5, 4], [8, -5, 6]], [[5, -2], [7, -4]]],
  ['dew', 'warm-hive-1', [[5, -3, 2], [4, -3, 3], [4, -4, 4], [5, -4, 5]], [[4, -2]]],
  ['heavy-dew', 'dew-1', [[8, -7, 3], [9, -7, 4], [10, -8, 5]], [[6, -4], [6, -5]]],
  ['hive-pull', 'warm-hive-1', [[5, -6, 4], [6, -7, 5], [5, -7, 6]], [[2, -3]]],
  ['pull-strength', 'hive-pull-1', [[8, -10, 5], [9, -10, 5], [10, -10, 6], [11, -11, 6], [10, -11, 7], [9, -11, 7]], [[6, -6], [8, -8]]],
  ['rumble', 'warm-hive-1', [[12, -5, 2], [13, -5, 3], [14, -6, 4], [13, -6, 5]], [[2, -1], [8, -1]]],
  ['rumble-reach', 'rumble-1', [[17, -5, 3], [18, -5, 4], [18, -6, 5]], [[12, -4], [16, -4]]],
  ['rumble-worth', 'rumble-1', [[15, -9, 3], [16, -9, 4], [16, -10, 5], [15, -10, 6]], [[12, -6]]],
  ['worker-bee', 'hive', [[0, 2, 1]]],
  ['longer-paths', 'worker-bee-1', [[-2, 5, 1], [-1, 5, 1], [0, 5, 2], [0, 6, 2], [-1, 6, 3], [-2, 6, 3], [-3, 7, 4], [-2, 7, 4], [-1, 7, 5], [-1, 8, 6], [-2, 8, 7]], [[0, 3]]],
  ['baskets', 'longer-paths-1', [[-5, 11, 1], [-4, 11, 2], [-3, 11, 2], [-3, 12, 3], [-4, 12, 3], [-5, 12, 4], [-6, 13, 4], [-5, 13, 5]], [[-5, 8]]],
  ['more-bees', 'longer-paths-1', [[-8, 10, 2], [-7, 10, 4], [-8, 11, 5], [-7, 11, 6]], [[-3, 5]]],
  ['quick-wings', 'more-bees-1', [[-13, 13, 2], [-14, 13, 3], [-15, 13, 3], [-16, 14, 4], [-15, 14, 4], [-14, 14, 5], [-14, 15, 5], [-15, 15, 6]], [[-11, 13]]],
  ['bumblebee', 'more-bees-1', [[-11, 15, 4]], [[-11, 13]]],
  ['mason-bee', 'bumblebee-1', [[-10, 15, 5]]],
  ['carpenter-bee', 'mason-bee-1', [[-10, 16, 6]]],
  ['orchid-bee', 'carpenter-bee-1', [[-11, 16, 7]]],
  ['gatherers', 'worker-bee-1', [[-5, 2, 1], [-5, 3, 2], [-4, 3, 3], [-4, 4, 3], [-5, 4, 3], [-6, 5, 4], [-5, 5, 4], [-5, 6, 5], [-6, 6, 5], [-7, 7, 6]]],
  ['gatherer-rest', 'gatherers-1', [[-9, 1, 2], [-10, 1, 3], [-11, 2, 4]], [[-5, 1]]],
  ['gatherer-wings', 'gatherers-1', [[-11, 4, 3], [-12, 4, 4], [-12, 5, 5]], [[-7, 4]]],
  ['gatherer-baskets', 'gatherers-1', [[-12, 7, 2], [-13, 7, 2], [-14, 7, 3], [-15, 8, 4], [-14, 8, 4], [-13, 8, 5], [-13, 9, 6], [-14, 9, 6]], [[-10, 7]]],
  ['wide-sweep', 'gatherer-wings-1', [[-16, 4, 3], [-17, 4, 4], [-17, 5, 6], [-16, 5, 7]], [[-11, 3], [-15, 3]]],
  ['big-baskets', 'gatherer-baskets-8', [[-19, 9, 7], [-20, 9, 7], [-21, 9, 7], [-21, 10, 7], [-20, 10, 7]]],
  ['seeding', 'worker-bee-1', [[3, 1, 1]], [[2, 2]]],
  ['tending', 'seeding-1', [[3, 4, 2], [4, 4, 2], [5, 4, 3], [5, 5, 3], [4, 5, 3]]],
  ['nursing', 'tending-5', [[4, 8, 4], [5, 8, 4], [5, 9, 4], [4, 9, 5]]],
  ['master-tending', 'nursing-4', [[4, 14, 5], [5, 14, 5], [5, 15, 6], [4, 15, 6]]],
  ['royal-tending', 'master-tending-4', [[1, 15, 6], [0, 15, 6], [-1, 15, 7], [-2, 16, 7], [-1, 16, 7]]],
  ['golden-tending', 'royal-tending-5', [[-4, 19, 7], [-3, 19, 7], [-3, 20, 7], [-4, 20, 7], [-5, 21, 7], [-4, 21, 7]]],
  ['long-spurt', 'tending-1', [[1, 12, 2], [2, 12, 3], [3, 12, 4], [3, 13, 5], [2, 13, 6]], [[3, 10]]],
  ['quick-fill', 'tending-1', [[-1, 10, 3], [0, 10, 4]], [[3, 6]]],
  ['knock-loose', 'seeding-1', [[7, 1, 1], [8, 1, 2], [8, 0, 3]]],
  ['knock-worth', 'knock-loose-1', [[12, 1, 4], [13, 1, 5]], [[7, 2], [11, 2]]],
  ['buzzing', 'knock-loose-1', [[12, -1, 3], [13, -1, 4], [13, -2, 4]], [[7, 2], [9, 2]]],
  ['sweet-visits', 'buzzing-1', [[16, -1, 5], [17, -1, 5]], [[12, 0], [15, 0]]],
]
export const HIVE_CELLS: HiveCell[] = LAYOUT.flatMap(([skill, first, spots, via]) =>
  spots.map(([q, r, tier], n): HiveCell => ({
    id: `${skill}-${n + 1}`, skill, at: [q, r], tier, from: n ? `${skill}-${n}` : first, ...(!n && via ? { via } : {}),
  })),
)
/** What the nth cell of a skill does (1 for its first). */
export const cellEffect = (s: HiveSkill, n: number) => (typeof s.effect === 'string' ? s.effect : s.effect(n))
/** How much faster a growth spurt makes a flower grow: in percent while that is short, then in times. */
export function spurtText(times: number) {
  return times < 20 ? `${(times * 100).toLocaleString('en-US')}% faster` : `${formatNumber(times + 1)} times as fast`
}

export const hiveCell = (id: string) => HIVE_CELLS.find((c) => c.id === id)
/** How many rings out from the hive a cell is (1 = touching it). */
export const cellRing = ({ at: [q, r] }: HiveCell) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r))
/**
 * Pollen for a cell: its tier's price (TIER_PRICES, tier 1 first), times its skill's weight
 * (PRICE_WEIGHT: skills that belong later in the game cost more wherever they sit). Each tier costs
 * 50 to 250 times the one before, so prices run from tens of pollen to about a quadrillion.
 */
export const TIER_PRICES = [25, 2e3, 1e5, 1e7, 2e9, 5e11, 1e14]
export const PRICE_WEIGHT: Partial<Record<HiveSkillId, number>> = {
  bumblebee: 10, 'mason-bee': 10, 'carpenter-bee': 10, 'orchid-bee': 10,
  'hive-pull': 10, 'pull-strength': 10,
  'swift-scent': 2, 'shimmer-scent': 3, 'long-shimmer': 3,
  gatherers: 2, 'gatherer-wings': 2, 'gatherer-rest': 2,
}
/**
 * Cells priced by hand for the first minutes: Longer paths soon after the Worker bee, then a basket
 * for two (cheaper than Seeding), so two flowers on a path bring home both their pollen.
 */
export const LONGER_PATHS_PRICE = 15
export const FIRST_BASKET_PRICE = 20
/** Pollen for Meadow seeds and the first Sweet scent cell behind it: among the first things the jar buys. */
export const SWEET_SCENT_PRICE = 10
export const MEADOW_SEEDS_PRICE = 10
/** Pollen for the first gatherer bee: soon after the Worker bee, so catching pollen by hand is soon helped. */
export const FIRST_GATHERER_PRICE = 30
/** More bees: the second bee comes cheap; the third, fourth and fifth are big goals. */
export const MORE_BEES_PRICES = [200, 1e6, 1e8, 1e10]
/** Pollen for each Gatherer baskets cell: the first comes early. */
const GATHERER_BASKET_PRICES = [200, 5e3, 1e5, 2e6, 5e7, 1e9, 5e10, 2e12]
/** Pollen for each Seed wind and Mixed seeds cell: seeds to pick from come within reach early. */
const SEED_WIND_PRICES = [500, 2e4, 1e6, 3e7, 1e9]
const SEED_MIX_PRICES = [5e4, 2e6, 1e8]
const CELL_PRICES: Record<string, number> = {
  ...Object.fromEntries(SEED_WIND_PRICES.map((p, n) => [`seed-wind-${n + 1}`, p])),
  ...Object.fromEntries(SEED_MIX_PRICES.map((p, n) => [`seed-mix-${n + 1}`, p])),
  ...Object.fromEntries(MORE_BEES_PRICES.map((p, k) => [`more-bees-${k + 1}`, p])),
  ...Object.fromEntries(([['rich-meadow', RICH_MEADOW_PRICES], ['lush-meadow', LUSH_MEADOW_PRICES], ['gusts', GUST_PRICES], ['wide-sweep', WIDE_SWEEP_PRICES], ['big-baskets', BIG_BASKET_PRICES]] as const).flatMap(([id, prices]) => prices.map((p, n) => [`${id}-${n + 1}`, p]))),
  ...Object.fromEntries(GATHERER_BASKET_PRICES.map((p, n) => [`gatherer-baskets-${n + 1}`, p])),
  ...Object.fromEntries(TENDING_CLUSTERS.flatMap((c) => c.steps.map(([, p], n) => [`${c.id}-${n + 1}`, p]))),
  'longer-paths-1': LONGER_PATHS_PRICE, 'baskets-1': FIRST_BASKET_PRICE, 'sweet-scent-1': SWEET_SCENT_PRICE, 'wild-seeds-1': MEADOW_SEEDS_PRICE,
  'gatherers-1': FIRST_GATHERER_PRICE,
}
export const cellPrice = (c: HiveCell) =>
  CELL_PRICES[c.id] ?? FIXED_PRICES[c.skill] ?? Math.round(TIER_PRICES[c.tier - 1] * (PRICE_WEIGHT[c.skill] ?? 1))
export const cellsOf = (skill: HiveSkillId) => HIVE_CELLS.filter((c) => c.skill === skill)
/** True when two hexes share a side. */
export const touching = ([q1, r1]: [number, number], [q2, r2]: [number, number]) =>
  DIRS.some(([dq, dr]) => q1 + dq === q2 && r1 + dr === r2)

/**
 * The cells a hive has: those it bought, and (for ranks from before the comb, or set by hand) the
 * innermost cells of each skill to make up its rank.
 */
export function ownedCells(h: HiveStats & { cells?: string[] }): Set<string> {
  const have = new Set((h.cells ?? []).filter((id) => hiveCell(id)))
  for (const s of HIVE_SKILLS) {
    const mine = cellsOf(s.id)
    let n = mine.filter((c) => have.has(c.id)).length
    for (const c of mine) {
      if (n >= hiveRank(h.skills, s.id)) break
      if (!have.has(c.id)) {
        have.add(c.id)
        n++
      }
    }
  }
  return have
}

/**
 * The bee species a hive's bees can evolve into, in order, each a cell of the tree on the Wings
 * spoke. Each multiplies or adds to the hive's skills: speed (flying), tending (Tending bees'
 * growth), honey (pollen brought home), bees (extra bees) and reach (patches every straight line
 * reaches further).
 */
export const BEE_SPECIES: {
  id: BeeSpeciesId; name: string; about: string
  speed: number; tending: number; honey: number; bees: number; reach: number
}[] = [
  { id: 'honeybee', name: BEE_SPECIES_NAMES['honeybee'], about: BEE_SPECIES_ABOUT['honeybee'], speed: 1, tending: 1, honey: 1, bees: 0, reach: 0 },
  { id: 'bumblebee', name: BEE_SPECIES_NAMES['bumblebee'], about: BEE_SPECIES_ABOUT['bumblebee'], speed: 1, tending: 2, honey: 1.25, bees: 0, reach: 0 },
  { id: 'mason-bee', name: BEE_SPECIES_NAMES['mason-bee'], about: BEE_SPECIES_ABOUT['mason-bee'], speed: 1.1, tending: 2, honey: 1.5, bees: 0, reach: 1 },
  { id: 'carpenter-bee', name: BEE_SPECIES_NAMES['carpenter-bee'], about: BEE_SPECIES_ABOUT['carpenter-bee'], speed: 1.25, tending: 3, honey: 2, bees: 1, reach: 1 },
  { id: 'orchid-bee', name: BEE_SPECIES_NAMES['orchid-bee'], about: BEE_SPECIES_ABOUT['orchid-bee'], speed: 1.5, tending: 4, honey: 3, bees: 1, reach: 1 },
]

/** A hive's bees' species: the furthest species cell learned on the Bees spoke, else Honeybees. */
export const beeSpecies = (h: HiveStats) =>
  [...BEE_SPECIES].reverse().find((s) => s.id !== 'honeybee' && (h.skills as Record<string, number>)[s.id]) ?? BEE_SPECIES[0]
/** The species a hive can evolve into next, or null at the last. */
export const nextBeeSpecies = (h: HiveStats) => BEE_SPECIES[BEE_SPECIES.indexOf(beeSpecies(h)) + 1] ?? null

export const hiveSkill = (id: HiveSkillId): HiveSkill => HIVE_SKILLS.find((s) => s.id === id)!
export const hiveRank = (ranks: HiveSkillRanks, id: HiveSkillId): number => ranks[id] ?? 0

/**
 * How far out a skill is priced as: its ring, not counting the cells before it on its spoke with a
 * price of their own (Worker bee, Seeding).
 */
const priceRing = (s: HiveSkill) =>
  s.ring - HIVE_SKILLS.filter((x) => x.spoke === s.spoke && x.ring < s.ring && FIXED_PRICES[x.id] !== undefined).length

/** Pollen for a skill's next rank before the comb, when it had `rank` (old saves' refunds use it). */
export const skillPrice = (s: HiveSkill, rank: number) =>
  FIXED_PRICES[s.id] ?? Math.round(PRICE_BASE * PRICE_RING ** (priceRing(s) - 1) * PRICE_RANK ** rank)

/** The spokes that need no Worker bee: the hive's own pull, scent and warmth. */
const WORKERLESS: HiveSpokeId[] = ['pull', 'scent', 'warmth']
/** The bee species, in the order they evolve: each needs the one before. */
const SPECIES_CELLS: HiveSkillId[] = ['bumblebee', 'mason-bee', 'carpenter-bee', 'orchid-bee']

/**
 * The skill a skill needs first, wherever its cells are: the Worker bee for all a bee does (the comb
 * grows them out of it anyway), and the species before for a bee species.
 */
export function skillNeeds(id: HiveSkillId): HiveSkill | null {
  const k = SPECIES_CELLS.indexOf(id)
  if (k > 0) return hiveSkill(SPECIES_CELLS[k - 1])
  const s = hiveSkill(id)
  return id === 'worker-bee' || WORKERLESS.includes(s.spoke) ? null : hiveSkill('worker-bee')
}

/** Why a cell of the comb can't be learned, pollen aside, or null when it can. */
export function cantLearnCell(h: HiveStats & { cells?: string[] }, id: string): string | null {
  const c = hiveCell(id)
  if (!c) return 'There is no such cell.'
  const have = ownedCells(h)
  if (have.has(id)) return 'Already learned.'
  const before = skillNeeds(c.skill)
  if (before && !hiveRank(h.skills, before.id)) return `Learn ${before.name} first.`
  if (c.from !== 'hive' && !have.has(c.from)) return `Learn the ${hiveSkill(hiveCell(c.from)!.skill).name} cell it grows from first.`
  return null
}

/** Why no more of a skill can be learned now, pollen aside, or null when a cell of it can. */
export function cantLearn(h: HiveStats & { cells?: string[] }, id: HiveSkillId): string | null {
  const s = hiveSkill(id)
  if (hiveRank(h.skills, id) >= s.maxRank) return `Every ${s.name} cell is learned.`
  const free = cellsOf(id).filter((c) => !ownedCells(h).has(c.id))
  return free.some((c) => !cantLearnCell(h, c.id)) ? null : cantLearnCell(h, free[0].id)
}

// Effects. All take the hive (its ranks and species), so the rules stay plain functions.

/** Multiplier on the pollen a hive's bees bring home: their species'. */
export const combMult = (h: HiveStats) => beeSpecies(h).honey
/** Flowers' pollen one bee can hold on a trip. */
export const basketSize = (h: HiveStats) => BASKETS[hiveRank(h.skills, 'baskets')]
/** Seconds a flower's pollen takes to fill. */
export const fillSeconds = (h: HiveStats) => FILL_SECONDS * QUICK_FILL ** hiveRank(h.skills, 'quick-fill')
/** Chance a bee knocks some of a flower's pollen loose as it takes it (0 without Knock loose). */
export const knockChance = (h: HiveStats) => KNOCK_CHANCE[hiveRank(h.skills, 'knock-loose')]
/** What a knocked-loose puff is worth, as a share of the flower's pollen. */
export const knockWorth = (h: HiveStats) => KNOCK_WORTH[hiveRank(h.skills, 'knock-worth')]
/** What sweet pollen (see Sweet visits) is worth, times plain: 1 without the skill. */
/** Share of a filling flower's wait a bee's visit cuts (0 without Buzzing). */
export const buzzShare = (h: HiveStats) => BUZZ[hiveRank(h.skills, 'buzzing')]
export const sweetMult = (h: HiveStats) => 1 + hiveRank(h.skills, 'sweet-visits')
/** Bees of a hive: none until Worker bee, then one more per rank of More bees and from the species. */
export const beeCount = (h: HiveStats) =>
  hiveRank(h.skills, 'worker-bee') && hiveRank(h.skills, 'worker-bee') + hiveRank(h.skills, 'more-bees') + beeSpecies(h).bees
/** Patches a bee's path takes: one at first, more with Longer paths and the Mason bee's reach. */
export const pathLength = (h: HiveStats) => BEE_PATH_LENGTH + hiveRank(h.skills, 'longer-paths') + beeSpecies(h).reach
/** How much faster a flower grows in a growth spurt a hive's bees give it (2 = 200% faster; 0 = none). */
export const spurtBoost = (h: HiveStats) =>
  (SPURTS[TENDING_CLUSTERS.reduce((n, c) => n + hiveRank(h.skills, c.id), 0) - 1] ?? 0) * beeSpecies(h).tending
/** Seconds a dewdrop takes to form on a growing flower (never, without Morning dew). */
export const dewSeconds = (h: HiveStats) => DEW_SECONDS[hiveRank(h.skills, 'dew') - 1] ?? Infinity
/** Seconds of its growth a flower gains from a dewdrop. */
export const dewWorth = (h: HiveStats) => DEW_WORTH[hiveRank(h.skills, 'heavy-dew')]
/** Seconds a growth spurt from a hive's bees lasts. */
export const spurtSeconds = (h: HiveStats) => SPURT_LENGTHS[hiveRank(h.skills, 'long-spurt')]
/** Seconds a bee of a hive takes from one patch to the next. */
export const legSeconds = (h: HiveStats) => BEE_LEG_SECONDS / (1 + 0.25 * hiveRank(h.skills, 'quick-wings')) / beeSpecies(h).speed
/** Seconds pollen drifts before it is gone. */
export const puffLife = (h: HiveStats) => PUFF_LIFE * LINGER[hiveRank(h.skills, 'linger')]
/** The hive's pull on the lightest pollen, in patches a second (0 without Hive pull). */
/** How hard the hive pulls (nothing until Hive pull is learned), and how far, in patches. */
export const pullStrength = (h: HiveStats) => (hiveRank(h.skills, 'hive-pull') ? PULL[hiveRank(h.skills, 'pull-strength')] : 0)
export const pullReach = (h: HiveStats) => PULL_REACH[hiveRank(h.skills, 'hive-pull')]
/**
 * How much faster a patch's flower grows and fills with pollen for the hive's warmth, `d` patches
 * from it (diagonals count as one): 1 off the warm ground.
 */
/** Seconds between the hive's rumbles (never, without Rumbling hive). */
export const rumbleSeconds = (h: HiveStats) => (hiveRank(h.skills, 'rumble') ? RUMBLE_SECONDS[hiveRank(h.skills, 'rumble') - 1] : Infinity)
/** How far out a rumble shakes flowers, in patches. */
export const rumbleReach = (h: HiveStats) => RUMBLE_REACH[hiveRank(h.skills, 'rumble-reach')]
/** What rumbled pollen is worth, as a share of the flower's. */
export const rumbleWorth = (h: HiveStats) => RUMBLE_WORTH[hiveRank(h.skills, 'rumble-worth')]
/** Times its full pollen a pulled-up flower bursts into: 0 without Last bloom. */
export const lastBloom = (h: HiveStats) => (hiveRank(h.skills, 'last-bloom') ? LAST_BLOOM[hiveRank(h.skills, 'last-bloom') - 1] : 0)
/** What a seed bursts into when nobody catches it, as a share of its flowers' pollen (0: it just goes). */
export const seedBurst = (h: HiveStats) => (hiveRank(h.skills, 'seed-burst') ? SEED_BURST[hiveRank(h.skills, 'seed-burst') - 1] : 0)
/** The warm ground round a hive, as it is drawn: how many patches out, and how sunny (0 to 1, by Warmer); null without Warm hive. */
export const warmGround = (h: HiveStats) =>
  hiveRank(h.skills, 'warm-hive')
    ? { reach: WARM_REACH[hiveRank(h.skills, 'warm-reach')], sun: 0.6 + (0.4 * hiveRank(h.skills, 'warmer')) / (WARMTH.length - 1) }
    : null
export function warmthAt(h: HiveStats, d: number): number {
  if (!hiveRank(h.skills, 'warm-hive') || d < 1 || d > WARM_REACH[hiveRank(h.skills, 'warm-reach')]) return 1
  return 1 + WARMTH[hiveRank(h.skills, 'warmer')] * (d === 1 ? 1 : 0.5)
}
/** Gatherer bees of a hive. */
export const gathererCount = (h: HiveStats) => hiveRank(h.skills, 'gatherers')
/** Pollen a gatherer holds before it flies home. */
export const gathererCarry = (h: HiveStats) => BIG_BASKETS[hiveRank(h.skills, 'big-baskets') - 1] ?? GATHERER_CARRY[hiveRank(h.skills, 'gatherer-baskets')]
/** Patches round its catch a gatherer sweeps up more pollen in (Wide sweep). */
export const gathererSweep = (h: HiveStats) => WIDE_SWEEP[hiveRank(h.skills, 'wide-sweep')]
/** Patches a second a hive's gatherer bees fly. */
const round1 = (x: number) => Math.round(x * 10) / 10
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
/** Seconds between puffs of wild pollen, with the hive's Sweet scent. */
export const wildPuffSeconds = (h: HiveStats) => round1(WILD_PUFF_SECONDS - sum(SWEET_SCENT.slice(0, hiveRank(h.skills, 'sweet-scent'))))
/** Puffs of wild pollen that drift at once, with the hive's Sweet scent. */
export const wildPuffsAtOnce = (h: HiveStats) => WILD_PUFFS_AT_ONCE + hiveRank(h.skills, 'sweet-scent')
/** Chance a wild puff is golden, with the hive's Golden scent. */
export const goldenChance = (h: HiveStats) => GOLDEN_SCENT[hiveRank(h.skills, 'golden-scent')]
/** Times as much pollen a wild puff is worth, with the hive's Rich meadow. */
export const wildWorth = (h: HiveStats) => LUSH_MEADOW[hiveRank(h.skills, 'lush-meadow') - 1] ?? RICH_MEADOW[hiveRank(h.skills, 'rich-meadow')]
/** Seconds from one gust of wild pollen to the next (Infinity without Meadow gusts). */
export const gustSeconds = (h: HiveStats) => GUST_SECONDS[hiveRank(h.skills, 'gusts') - 1] ?? Infinity
/** Chances a puff is of each kind, with the hive's scents (burst puffs come off flowers too). */
export const burstChance = (h: HiveStats) => BURST_SCENT[hiveRank(h.skills, 'burst-scent')]
export const swiftChance = (h: HiveStats) => SWIFT_SCENT[hiveRank(h.skills, 'swift-scent')]
export const shimmerChance = (h: HiveStats) => SHIMMER_SCENT[hiveRank(h.skills, 'shimmer-scent')]
/** Seconds a shimmer lasts, with the hive's Long shimmer. */
export const shimmerSeconds = (h: HiveStats) => SHIMMER_SECONDS + sum(LONG_SHIMMER.slice(0, hiveRank(h.skills, 'long-shimmer')))
/** Whether the meadow's seeds drift in: only once the hive has Meadow seeds. */
export const meadowSeeds = (h: HiveStats) => hiveRank(h.skills, 'wild-seeds') > 0
/** Seconds from one meadow seed to the next. */
export const seedSeconds = (h: HiveStats) => SEED_WIND[hiveRank(h.skills, 'seed-wind')]
/** Share of meadow seeds that are of a found flower past its family's first. */
export const seedMix = (h: HiveStats) => SEED_MIX[hiveRank(h.skills, 'seed-mix')]
export const gathererRest = (h: HiveStats) =>
  Math.max(LEAST_REST, GATHERER_REST - QUICK_REST.slice(0, hiveRank(h.skills, 'gatherer-rest')).reduce((a, b) => a + b, 0))
export const gathererSpeed = (h: HiveStats) => GATHERER_SPEED[hiveRank(h.skills, 'gatherer-wings')]
/** Seconds a flower rests after letting a seed go, before it can seed again. */
export const seedRest = (_h: HiveStats, id: SpeciesId) => seedRestOf(id)

/**
 * Hive skills that were taken out of the game, with the honey they cost, refunded to old saves
 * (only for saves from before skill points; since then a removed skill gives its point back).
 */
export const REMOVED_HIVE_SKILLS: Record<string, number> = { gatherer: 150 }
