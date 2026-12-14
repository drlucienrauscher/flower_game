// The hive: everything in the garden grows through it. Pollen buys the skills of the hive's tree,
// a honeycomb with the hive in the middle and spokes around it.
// Its bees take the pollen of the flowers on their paths home; its gatherer bees and its pull
// catch the pollen drifting over the field. The rules that use all this live in game.ts.

import {
  BEE_LEG_SECONDS, BEE_PATH_LENGTH, BITTER_WORTH, BURST_PIECES, FILL_SECONDS, SHIMMER_FILL, SHIMMER_FLOW, SHIMMER_MORE, SHIMMER_SECONDS, SWIFT_SPEED, SWIFT_WORTH, GOLDEN_CHANCE, LEVEL_STEP, NEW_FAMILY_STEP, PUFF_LIFE, SEED_SECONDS, WILD_PUFF_SECONDS,
  WILD_PUFFS_AT_ONCE, seedRestOf,
} from './economy'
import type { SpeciesId } from './species'

export type HiveSkillId =
  | 'worker-bee'
  | 'longer-paths' | 'loops'
  | 'more-bees' | 'quick-wings' | 'bumblebee' | 'mason-bee' | 'carpenter-bee' | 'orchid-bee'
  | 'baskets'
  | 'seeding' | 'tending' | 'quick-fill' | 'quick-ripening' | 'master-tending'
  | 'knock-loose' | 'knock-worth' | 'shake-beds' | 'buzzing' | 'sweet-visits' | 'rich-nectar'
  | 'linger' | 'hive-pull' | 'pull-strength'
  | 'gatherers' | 'gatherer-wings' | 'gatherer-baskets' | 'strong-legs' | 'gatherer-rest'
  | 'guards' | 'guard-sting' | 'guard-armour' | 'guard-rest' | 'thick-coat'
  | 'sweet-scent' | 'wild-seeds' | 'rich-meadow' | 'golden-scent' | 'far-scent'
  | 'burst-scent' | 'swift-scent' | 'shimmer-scent' | 'long-shimmer' | 'bitter-scent'
  | 'warm-hive' | 'warmer' | 'warm-reach'

/**
 * The spokes of the tree, out from the hive in the middle: one per side of the hex, and more
 * between them (diagonal spokes, which run out from the hex's corners).
 */
export type HiveSpokeId = 'lines' | 'loops' | 'wings' | 'baskets' | 'pollen' | 'blooms' | 'pull' | 'gatherers' | 'scent' | 'warmth'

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

/**
 * Seconds of growth one bee visit gives a growing flower, by rank of Tending bees (index 0 = rank 1):
 * LEVEL_STEP times more each rank, as each flower level needs LEVEL_STEP times the growth
 * (economy.ts). A flower a bee visits every 4 seconds or so grows in about 8 seconds when the hive's
 * rank is one below the flower's level; a rank short, about LEVEL_STEP times as long.
 */
export const TENDING_SECONDS = Array.from({ length: 9 }, (_, r) => 25 * LEVEL_STEP ** r)
/** Flowers' pollen a bee can hold on one trip, by rank of Baskets: once full, it takes no more. */
export const BASKETS = [1, 2, 4, 8]
/** Ranks of Tending bees; Master tending carries on from there, for the last flower levels. */
export const TENDING_RANKS = 6
/** Chance a bee knocks some pollen loose as it takes a flower's, by rank of Knock loose: a puff on top. */
export const KNOCK_CHANCE = [0, 0.25, 0.5, 0.75]
/** Chance each other full flower in a bed lets its pollen loose when one of them is knocked, by rank of Shaking beds. */
export const SHAKE_CHANCE = [0, 0.5, 0.75, 1]
/** What a knocked-loose puff is worth, as a share of the flower's pollen, by rank of Heavy knocks. */
export const KNOCK_WORTH = [0.5, 1, 2]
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

/** Ranks of Loops: the widest loop goes round a 4x4 square, from the centre out to the fence. */
export const LOOP_MOST = 3

/**
 * The hive's warmth: how much faster flowers on warm patches grow and fill with pollen (0.25 = 25%
 * faster), by rank of Warmer (Warm hive gives the first). Patches past the first ring get half.
 */
export const WARMTH = [0.25, 0.5, 1, 2, 4]
/** How far the warmth reaches, in patches out from the hive (diagonals count as one), by rank of Warm reach. */
export const WARM_REACH = [1, 2, 3]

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
export const SWEET_SCENT = [0.5, 0.5, 0.3]
/** Chance a wild puff is golden, by rank of Golden scent. */
export const GOLDEN_SCENT = [GOLDEN_CHANCE, 1 / 15, 1 / 8]
/** Times as much pollen a wild puff (golden too) is worth, by rank of Rich meadow. */
export const RICH_MEADOW = [1, 3, 9, 27, 81]
/**
 * Seconds each Far scent cell takes off the wait for the meadow's next seed (SEED_SECONDS), and how
 * much likelier each makes a seed of a family not yet found.
 */
export const FAR_SCENT = [180, 120]
export const FAR_SCENT_FAMILY = NEW_FAMILY_STEP
/** Chance a puff (wild, or off a flower) is a burst puff, by rank of Bursting scent. */
export const BURST_SCENT = [0, 1 / 40, 1 / 20, 1 / 10]
/** Chance a wild puff is swift pollen, by rank of Swift scent. */
export const SWIFT_SCENT = [0, 1 / 60, 1 / 30, 1 / 15]
/** Chance a wild puff is shimmering pollen, by rank of Shimmering scent. */
export const SHIMMER_SCENT = [0, 1 / 200, 1 / 100, 1 / 50]
/** Seconds each Long shimmer cell adds to a shimmer. */
export const LONG_SHIMMER = [5, 5]
/** Chance a wild puff is bitter pollen, by rank of Bitter scent. */
export const BITTER_SCENT = [0, 1 / 50, 1 / 25]
/** Wasp stings a path bee or gatherer takes before it flees home, by rank of Thick coat. */
export const BEE_HEALTH = [1, 2, 3, 5]
/** Damage a guard bee's sting does to a wasp a second, by rank of Guard stings. */
export const GUARD_ATTACK = [1, 2, 4, 8]
/** Wasp stings a guard bee takes before it goes home to rest, by rank of Guard armour. */
export const GUARD_HEALTH = [3, 6, 12, 24]
/** Seconds a guard bee rests in the hive once a wasp has stung it down; Guard rest cells cut it. */
export const GUARD_REST = 12
export const GUARD_QUICK_REST = [4, 4]
/** How fast guard bees fly, in patches a second: faster than wasps. */
export const GUARD_SPEED = 3
/** Puffs a gatherer bee holds before it flies home, by rank of Gatherer baskets. */
export const GATHERER_CARRY = [1, 2, 3, 5]
/** The heaviest puff a gatherer bee can lift, by rank of Strong legs. */
export const GATHERER_LIFT = [1, 2, 3, 4]
/** Patches a second a gatherer bee flies, by rank of Gatherer wings: slow at first. */
export const GATHERER_SPEED = [1.75, 2.75, 4, 6]
/**
 * Seconds a gatherer rests in the hive after bringing pollen home; each Quick rest cell takes off
 * the seconds it lists (later gatherer kinds may need more rest, so the cells cut, they don't set).
 */
export const GATHERER_REST = 8
export const QUICK_REST = [3, 2, 1.5]
/** The shortest rest Quick rest can bring it to. */
export const LEAST_REST = 0.5

/**
 * The spokes, clockwise from the top, with the hex direction each runs (axial q, r). A diagonal
 * spoke runs out from a corner of the hive's hex, between two others.
 */
export const HIVE_SPOKES: { id: HiveSpokeId; name: string; dir: [number, number]; diagonal?: true }[] = [
  { id: 'pull', name: 'Pull', dir: [1, -2], diagonal: true },
  { id: 'lines', name: 'Lines', dir: [1, -1] },
  { id: 'loops', name: 'Loops', dir: [1, 0] },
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
  bumblebee: 'Big and fuzzy: tends growing flowers twice as hard, and brings home 25% more pollen.',
  'mason-bee': 'Flies one patch further down every straight line, a little faster, with 50% more pollen.',
  'carpenter-bee': 'A strong builder: one more bee, and twice the pollen.',
  'orchid-bee': 'Shining and swift, at home among orchids: three times the pollen.',
}

export const HIVE_SKILLS: HiveSkill[] = [
  {
    id: 'worker-bee', spoke: 'wings', ring: 1, name: 'Worker bee', maxRank: 1,
    effect: "The hive's first bee: it flies its path, takes the pollen of the flowers on it home, and carries one flower's pollen to the next. The spokes for its paths, baskets, blooms and pollen need it",
  },
  {
    id: 'longer-paths', spoke: 'lines', ring: 1, name: 'Longer paths', maxRank: 2,
    effect: 'A bee flying a straight line can go one patch further out from the hive (and back)',
  },
  {
    id: 'loops', spoke: 'loops', ring: 1, name: 'Loops', maxRank: LOOP_MOST,
    effect: (n) => n === 1
      ? 'A bee can fly a loop: out of the hive, round a square of 3 patches and back in, either way round'
      : `Loops reach further out: round ${4 * n - 1} patches${n === LOOP_MOST ? ', out to the fence' : ''}`,
  },
  {
    id: 'more-bees', spoke: 'wings', ring: 2, name: 'More bees', maxRank: 3,
    effect: '+1 bee, which you can send down its own path',
  },
  {
    id: 'quick-wings', spoke: 'wings', ring: 3, name: 'Quick wings', maxRank: 3,
    effect: 'Bees fly 25% faster',
  },
  // The bees' species, out along the Bees spoke past Quick wings: each evolves the hive's bees.
  ...(['bumblebee', 'mason-bee', 'carpenter-bee', 'orchid-bee'] as const).map((id, k): HiveSkill => ({
    id, spoke: 'wings', ring: 4 + k, name: `${speciesNamed(id)}s`, maxRank: 1,
    effect: `Your bees evolve into ${speciesNamed(id)}s. ${speciesAbout(id)}`,
  })),
  {
    id: 'baskets', spoke: 'baskets', ring: 1, name: 'Baskets', maxRank: 3,
    effect: (n) => `A bee brings home the pollen of the last ${BASKETS[n]} flowers it took from, not ${BASKETS[n - 1]}. It still carries only the last flower's pollen on to the next`,
  },
  {
    id: 'seeding', spoke: 'blooms', ring: 1, name: 'Seeding', maxRank: 1,
    effect: 'A bee bringing a flower pollen of its own family pollinates it: the flower lets a seed drift off, for you to catch. Without it, bees carry pollen from flower to flower but nothing comes of it',
  },
  {
    id: 'tending', spoke: 'blooms', ring: 2, name: 'Tending bees', maxRank: TENDING_RANKS,
    effect: (n) => n === 1
      ? `Each bee visit to a growing flower gives it ${TENDING_SECONDS[0]} seconds of growth`
      : `A bee visit gives a growing flower ${LEVEL_STEP} times the growth: ${formatGrowth(TENDING_SECONDS[n - 1])}. Best for flowers of level ${n + 1}`,
  },
  {
    id: 'quick-fill', spoke: 'blooms', ring: 3, name: 'Quick fill', maxRank: 2,
    effect: `Flowers on your bees' paths fill with pollen in ${QUICK_FILL * 100}% of the time, so bees can take it sooner`,
  },
  {
    id: 'quick-ripening', spoke: 'blooms', ring: 4, name: 'Quick seeding', maxRank: 2,
    effect: (n) => n === 1 ? 'A flower that let a seed go can seed again sooner: in 75% of its rest' : 'A flower that let a seed go can seed again in half its rest',
  },
  {
    id: 'master-tending', spoke: 'blooms', ring: 5, name: 'Master tending', maxRank: 3,
    effect: `Tending bees go on past their sixth cell: a visit gives ${LEVEL_STEP} times the growth again, for the rarest flowers. Needs all six Tending bees cells`,
  },
  {
    id: 'knock-loose', spoke: 'pollen', ring: 1, name: 'Knock loose', maxRank: KNOCK_CHANCE.length - 1,
    effect: (n) => n === 1
      ? `As a bee takes a flower's pollen, ${KNOCK_CHANCE[1] * 100}% of the time it knocks some loose too: a puff worth ${KNOCK_WORTH[0] * 100}% of it, drifting off for you, your gatherers or the hive's pull to catch`
      : `Bees knock pollen loose ${KNOCK_CHANCE[n] * 100}% of the time`,
  },
  {
    id: 'shake-beds', spoke: 'pollen', ring: 2, name: 'Shaking beds', maxRank: SHAKE_CHANCE.length - 1,
    effect: (n) => n === 1
      ? `When a bee knocks pollen loose from a flower in a bed, the bed shakes: each other full flower in it has a ${SHAKE_CHANCE[1] * 100}% chance to let its pollen loose too, as a puff worth as much as a knocked-loose one (${KNOCK_WORTH[0] * 100}% of its pollen until Heavy knocks), and it fills again`
      : `Each other full flower in a shaken bed lets its pollen loose ${SHAKE_CHANCE[n] * 100}% of the time, not ${SHAKE_CHANCE[n - 1] * 100}%`,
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
    id: 'rich-nectar', spoke: 'blooms', ring: 4, name: 'Rich pollen', maxRank: 2,
    effect: (n) => n === 1
      ? 'Pollen taken from a flower in a bed turns rich: carried to a flower of its family, it can make a hybrid seed. Rich pollen is worth double'
      : 'Rich pollen is worth triple',
  },
  {
    id: 'linger', spoke: 'pull', ring: 1, name: 'Linger', maxRank: LINGER.length - 1,
    effect: (n) => `All drifting pollen lasts ${LINGER[n]} times as long before it is gone: ${Math.round(PUFF_LIFE * LINGER[n] * 10) / 10} seconds, not ${Math.round(PUFF_LIFE * LINGER[n - 1] * 10) / 10}`,
  },
  {
    id: 'hive-pull', spoke: 'pull', ring: 4, name: 'Hive pull', maxRank: PULL_REACH.length - 1,
    effect: (n) => n === 1
      ? `The hive draws in drifting pollen on the 8 patches round it, and takes what reaches it: light pollen at ${PULL[0]} patches a second, three times as fast close by, heavy pollen slower by its weight`
      : PULL_REACH[n] === Infinity
        ? `The hive's pull reaches the whole field, not just ${PULL_REACH[n - 1]} patches out`
        : `The hive's pull reaches ${PULL_REACH[n]} patches out, not ${PULL_REACH[n - 1]}`,
  },
  {
    id: 'pull-strength', spoke: 'pull', ring: 5, name: 'Strong pull', maxRank: PULL.length - 1,
    effect: (n) => `The hive pulls ${Math.round((PULL[n] / PULL[n - 1] - 1) * 100)}% harder: light pollen at ${PULL[n]} patches a second, not ${PULL[n - 1]}. Heavy pollen comes slower by its weight`,
  },
  {
    id: 'gatherers', spoke: 'gatherers', ring: 1, name: 'Gatherer bees', maxRank: 10,
    effect: `+1 gatherer bee: it flies out to the drifting pollen it can reach soonest, catches it, and brings it home once its basket is full or nothing is left. Then it rests ${GATHERER_REST} seconds in the hive before it flies out again`,
  },
  {
    id: 'gatherer-wings', spoke: 'gatherers', ring: 2, name: 'Gatherer wings', maxRank: GATHERER_SPEED.length - 1,
    effect: (n) => `Gatherers fly faster: ${GATHERER_SPEED[n]} patches a second, not ${GATHERER_SPEED[n - 1]}`,
  },
  {
    id: 'gatherer-baskets', spoke: 'gatherers', ring: 3, name: 'Gatherer baskets', maxRank: GATHERER_CARRY.length - 1,
    effect: (n) => `A gatherer holds ${GATHERER_CARRY[n]} puffs a trip, not ${GATHERER_CARRY[n - 1]}`,
  },
  {
    id: 'strong-legs', spoke: 'gatherers', ring: 4, name: 'Strong legs', maxRank: GATHERER_LIFT.length - 1,
    effect: (n) => `Gatherers lift heavier pollen: up to weight ${GATHERER_LIFT[n]}, not ${GATHERER_LIFT[n - 1]}. Pollen weighs more the more it is worth: rarer flowers' is heavier`,
  },
  {
    id: 'guards', spoke: 'wings', ring: 3, name: 'Guard bees', maxRank: 5,
    effect: `+1 guard bee: it waits in the hive and flies out at wasps, stinging ${GUARD_ATTACK[0]} a second. A wasp stings it back; after ${GUARD_HEALTH[0]} stings it goes home and rests ${GUARD_REST} seconds`,
  },
  {
    id: 'guard-sting', spoke: 'wings', ring: 4, name: 'Guard stings', maxRank: GUARD_ATTACK.length - 1,
    effect: (n) => `Guard bees sting wasps ${GUARD_ATTACK[n]} a second, not ${GUARD_ATTACK[n - 1]}`,
  },
  {
    id: 'guard-armour', spoke: 'wings', ring: 4, name: 'Guard armour', maxRank: GUARD_HEALTH.length - 1,
    effect: (n) => `Guard bees take ${GUARD_HEALTH[n]} wasp stings before they go home to rest, not ${GUARD_HEALTH[n - 1]}`,
  },
  {
    id: 'guard-rest', spoke: 'wings', ring: 5, name: 'Guard rest', maxRank: GUARD_QUICK_REST.length,
    effect: (n) => `Guard bees rest ${GUARD_QUICK_REST[n - 1]} seconds less in the hive after a wasp stings them down`,
  },
  {
    id: 'thick-coat', spoke: 'wings', ring: 3, name: 'Thick coat', maxRank: BEE_HEALTH.length - 1,
    effect: (n) => `Your bees and gatherers take ${BEE_HEALTH[n]} wasp stings before they flee home, not ${BEE_HEALTH[n - 1]}`,
  },
  {
    id: 'gatherer-rest', spoke: 'gatherers', ring: 4, name: 'Quick rest', maxRank: QUICK_REST.length,
    effect: (n) => `Gatherers rest ${QUICK_REST[n - 1]} seconds less in the hive after bringing pollen home`,
  },
  {
    id: 'sweet-scent', spoke: 'scent', ring: 1, name: 'Sweet scent', maxRank: SWEET_SCENT.length,
    effect: (n) => {
      const was = WILD_PUFF_SECONDS - SWEET_SCENT.slice(0, n - 1).reduce((a, b) => a + b, 0)
      const secs = (x: number) => `${round1(x)} second${round1(x) === 1 ? '' : 's'}`
      return `Wild pollen blows in ${secs(SWEET_SCENT[n - 1])} sooner (every ${secs(was - SWEET_SCENT[n - 1])}, not ${secs(was)}), and ${WILD_PUFFS_AT_ONCE + n} puffs drift at once, not ${WILD_PUFFS_AT_ONCE + n - 1}`
    },
  },
  {
    id: 'wild-seeds', spoke: 'scent', ring: 1, name: 'Meadow seeds', maxRank: 1,
    effect: () => `The meadow's seeds drift in over the field: the first two come soon. Once you have two seeds or flowers, one comes every ${SEED_SECONDS / 60} minutes`,
  },
  {
    id: 'rich-meadow', spoke: 'scent', ring: 2, name: 'Rich meadow', maxRank: RICH_MEADOW.length - 1,
    effect: (n) => `Wild pollen is worth ${RICH_MEADOW[n] / RICH_MEADOW[n - 1]} times as much: ${RICH_MEADOW[n]} a puff, not ${RICH_MEADOW[n - 1]} (golden too)`,
  },
  {
    id: 'golden-scent', spoke: 'scent', ring: 3, name: 'Golden scent', maxRank: GOLDEN_SCENT.length - 1,
    effect: (n) => `Golden pollen comes more often: 1 wild puff in ${Math.round(1 / GOLDEN_SCENT[n])} is golden, not 1 in ${Math.round(1 / GOLDEN_SCENT[n - 1])}`,
  },
  {
    id: 'burst-scent', spoke: 'scent', ring: 2, name: 'Bursting scent', maxRank: BURST_SCENT.length - 1,
    effect: (n) => n === 1
      ? `Now and then pollen comes as a burst puff, 1 in ${1 / BURST_SCENT[1]}, from the meadow or off a flower: click it and it pops into ${BURST_PIECES} small puffs, each worth what it was, for you, your gatherers and the hive's pull. Only a click pops it`
      : `Burst puffs come more often: 1 puff in ${1 / BURST_SCENT[n]}, not 1 in ${1 / BURST_SCENT[n - 1]}`,
  },
  {
    id: 'swift-scent', spoke: 'scent', ring: 3, name: 'Swift scent', maxRank: SWIFT_SCENT.length - 1,
    effect: (n) => n === 1
      ? `Swift pollen streaks in from the meadow, 1 wild puff in ${1 / SWIFT_SCENT[1]}: ${SWIFT_SPEED} times as fast as other pollen, and worth ${SWIFT_WORTH} times as much`
      : `Swift pollen comes more often: 1 wild puff in ${1 / SWIFT_SCENT[n]}, not 1 in ${1 / SWIFT_SCENT[n - 1]}`,
  },
  {
    id: 'shimmer-scent', spoke: 'scent', ring: 4, name: 'Shimmering scent', maxRank: SHIMMER_SCENT.length - 1,
    effect: (n) => n === 1
      ? `Shimmering pollen drifts in from the meadow, 1 wild puff in ${1 / SHIMMER_SCENT[1]}. Catch it, and for ${SHIMMER_SECONDS} seconds wild pollen blows in ${SHIMMER_FLOW} times as often, ${SHIMMER_MORE} more puffs drift at once, and flowers fill with pollen ${SHIMMER_FILL} times as fast`
      : `Shimmering pollen comes more often: 1 wild puff in ${1 / SHIMMER_SCENT[n]}, not 1 in ${1 / SHIMMER_SCENT[n - 1]}`,
  },
  {
    id: 'long-shimmer', spoke: 'scent', ring: 5, name: 'Long shimmer', maxRank: LONG_SHIMMER.length,
    effect: (n) => {
      const was = SHIMMER_SECONDS + LONG_SHIMMER.slice(0, n - 1).reduce((a, b) => a + b, 0)
      return `A shimmer lasts ${LONG_SHIMMER[n - 1]} seconds longer: ${was + LONG_SHIMMER[n - 1]} seconds, not ${was}`
    },
  },
  {
    id: 'bitter-scent', spoke: 'scent', ring: 3, name: 'Bitter scent', maxRank: BITTER_SCENT.length - 1,
    effect: (n) => n === 1
      ? `Bitter pollen drifts in from the meadow, 1 wild puff in ${1 / BITTER_SCENT[1]}: dark, heavy and worth ${BITTER_WORTH} times as much, but catching it draws a wasp to the field. Needs the Worker bee`
      : `Bitter pollen comes more often: 1 wild puff in ${1 / BITTER_SCENT[n]}, not 1 in ${1 / BITTER_SCENT[n - 1]}`,
  },
  {
    id: 'far-scent', spoke: 'scent', ring: 5, name: 'Far scent', maxRank: FAR_SCENT.length,
    effect: (n) => {
      const was = SEED_SECONDS - FAR_SCENT.slice(0, n - 1).reduce((a, b) => a + b, 0)
      return `The meadow's seeds come ${FAR_SCENT[n - 1] / 60} minutes sooner (every ${(was - FAR_SCENT[n - 1]) / 60} minutes, not ${was / 60}), and one is ${FAR_SCENT_FAMILY * 100}% likelier to be of a family you haven't found`
    },
  },
  {
    id: 'warm-hive', spoke: 'warmth', ring: 1, name: 'Warm hive', maxRank: 1,
    effect: `The hive warms the 8 patches round it: flowers there grow and fill with pollen ${WARMTH[0] * 100}% faster`,
  },
  {
    id: 'warmer', spoke: 'warmth', ring: 2, name: 'Warmer', maxRank: WARMTH.length - 1,
    effect: (n) => `Flowers on warm patches grow and fill ${WARMTH[n] * 100}% faster, not ${WARMTH[n - 1] * 100}%`,
  },
  {
    id: 'warm-reach', spoke: 'warmth', ring: 3, name: 'Warm reach', maxRank: WARM_REACH.length - 1,
    effect: (n) => `The hive's warmth reaches ${WARM_REACH[n]} patches out, not ${WARM_REACH[n - 1]}. Past the first ring round the hive, patches get half of it`,
  },
]

/**
 * The comb: one cell per rank of each skill, on a hex grid round the hive at (0, 0), axial (q, r).
 * A cell can be bought once it touches the hive or a cell the hive has (cantLearnCell), so the
 * layout, with its forks and gaps, is what decides the order. Only a few cells touch the hive, each
 * the head of a part of the comb: the Worker bee (all a bee does grows out of it), Linger (the
 * drifting pollen) and Sweet scent (what the meadow sends). DIRS are the six directions, counter-clockwise from east (pointy-topped hexes: r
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
}
/** Each skill's cells, in order out from the hive, as [q, r, tier]. */
const LAYOUT: [HiveSkillId, [number, number, number][]][] = [
  // Every path runs out from the hive in a straight line of its cheapest cells, then branches. No cell
  // sits behind a dearer one: each family leaves its path where nothing on the way costs more than its
  // own first cell (the comb test checks it).
  // The pull, straight out up-left: Linger, Hive pull, Strong pull, Hive pull; more Strong pull up-right.
  ['linger', [[0, -1, 1], [0, -2, 2], [0, -3, 3]]],
  ['hive-pull', [[0, -4, 4], [0, -7, 6], [0, -8, 8]]],
  ['pull-strength', [[0, -5, 5], [0, -6, 5], [1, -8, 6], [2, -9, 6], [3, -10, 7], [4, -11, 7]]],
  // Warmth, from the hive's top-right side: Warm hive, Warmer straight on out, Warm reach a side line.
  ['warm-hive', [[1, -1, 2]]],
  ['warmer', [[2, -2, 3], [3, -3, 4], [4, -4, 6], [5, -5, 7]]],
  ['warm-reach', [[2, -3, 4], [2, -4, 6]]],
  // Scent, straight out west: Meadow seeds on the hive (beside the Worker bee, the first two things to
  // buy), then Sweet scent, Golden scent, Far scent. Rich meadow up-left off Meadow seeds; Bursting
  // scent off the second Sweet scent, Bitter scent on along it, Swift scent west of it, Shimmering and
  // Long shimmer off that.
  ['wild-seeds', [[-1, 0, 1]]],
  ['sweet-scent', [[-2, 0, 1], [-3, 0, 2], [-4, 0, 3]]],
  ['golden-scent', [[-5, 0, 3], [-6, 0, 4]]],
  ['far-scent', [[-7, 0, 5], [-8, 0, 6]]],
  ['rich-meadow', [[-1, -1, 2], [-1, -2, 3], [-1, -3, 4], [-1, -4, 5]]],
  ['burst-scent', [[-3, -1, 2], [-3, -2, 3], [-3, -3, 4]]],
  ['bitter-scent', [[-3, -4, 4], [-3, -5, 5]]],
  ['swift-scent', [[-4, -2, 3], [-5, -2, 4], [-6, -2, 5]]],
  ['shimmer-scent', [[-5, -3, 4], [-5, -4, 5], [-5, -5, 6]]],
  ['long-shimmer', [[-5, -6, 6], [-5, -7, 7]]],
  // The Worker bee, down-right of the hive: everything a bee does grows out of it.
  ['worker-bee', [[0, 1, 1]]],
  // Blooms straight out east: Seeding, Tending, Master tending. Quick fill then Quick ripening, and Rich
  // pollen, down-right off Tending.
  ['seeding', [[1, 1, 1]]],
  ['tending', [[2, 1, 2], [3, 1, 3], [4, 1, 4], [5, 1, 4], [6, 1, 5], [7, 1, 5]]],
  ['master-tending', [[8, 1, 6], [9, 1, 6], [10, 1, 7]]],
  ['quick-fill', [[2, 2, 2], [2, 3, 3]]],
  ['quick-ripening', [[2, 4, 3], [2, 5, 4]]],
  ['rich-nectar', [[4, 2, 5], [4, 3, 6]]],
  // Pollen at the flowers, straight up-right off Seeding: Knock loose, Heavy knocks, Sweet visits.
  // Shaking beds east off the second Knock loose, Buzzing up-right off that.
  ['knock-loose', [[2, 0, 1], [3, -1, 2], [4, -2, 3]]],
  ['knock-worth', [[5, -3, 4], [6, -4, 5]]],
  ['sweet-visits', [[7, -5, 5], [8, -6, 5]]],
  ['shake-beds', [[4, -1, 2], [5, -1, 3], [6, -1, 4]]],
  ['buzzing', [[6, -2, 3], [7, -3, 4], [8, -4, 4]]],
  // Trips straight down-right: Longer paths, then Loops. Baskets down-left off the first Longer paths;
  // the gatherers down-right off the second basket, their upgrades in lines off them.
  ['longer-paths', [[0, 2, 1], [0, 3, 2]]],
  ['loops', [[0, 4, 3], [0, 5, 4], [0, 6, 5]]],
  ['baskets', [[-1, 3, 2], [-2, 4, 3], [-3, 5, 4]]],
  ['gatherers', [[-2, 5, 1], [-2, 6, 2], [-2, 7, 3], [-2, 8, 4], [-2, 9, 5], [-1, 9, 5], [0, 9, 6], [1, 9, 6], [2, 9, 7], [3, 9, 7]]],
  ['gatherer-wings', [[-3, 6, 2], [-4, 7, 3], [-5, 8, 4]]],
  ['gatherer-rest', [[-1, 5, 4], [-1, 6, 6], [-1, 7, 7]]],
  ['gatherer-baskets', [[-3, 7, 3], [-4, 8, 4], [-5, 9, 5]]],
  ['strong-legs', [[-6, 10, 5], [-7, 11, 6], [-8, 12, 7]]],
  // Bees straight down-left from the Worker bee: More bees, then the species on out. Quick wings and
  // Thick coat west of More bees; the guards west of the Bumblebees, their upgrades below them.
  ['more-bees', [[-1, 2, 2], [-2, 3, 3], [-3, 4, 4]]],
  ['bumblebee', [[-4, 5, 3]]],
  ['mason-bee', [[-5, 6, 4]]],
  ['carpenter-bee', [[-6, 7, 5]]],
  ['orchid-bee', [[-7, 8, 6]]],
  ['quick-wings', [[-2, 2, 2], [-3, 2, 3], [-4, 2, 4]]],
  ['thick-coat', [[-3, 3, 3], [-4, 3, 4], [-5, 3, 5]]],
  ['guards', [[-5, 5, 3], [-6, 5, 4], [-7, 5, 5], [-8, 5, 6], [-9, 5, 7]]],
  ['guard-sting', [[-6, 6, 4], [-7, 7, 5], [-8, 8, 6]]],
  ['guard-armour', [[-7, 6, 4], [-8, 6, 5], [-9, 6, 6]]],
  ['guard-rest', [[-8, 7, 5], [-9, 7, 6]]],
]
export const HIVE_CELLS: HiveCell[] = LAYOUT.flatMap(([skill, spots]) =>
  spots.map(([q, r, tier], n): HiveCell => ({ id: `${skill}-${n + 1}`, skill, at: [q, r], tier })),
)
/** What the nth cell of a skill does (1 for its first). */
export const cellEffect = (s: HiveSkill, n: number) => (typeof s.effect === 'string' ? s.effect : s.effect(n))
/** Seconds of growth, briefly: minutes or hours past a minute. */
const formatGrowth = (sec: number) => (sec < 60 ? `${sec} seconds` : sec < 3600 ? `${Math.round(sec / 60)} minutes` : `${Math.round(sec / 3600)} hours`)

export const hiveCell = (id: string) => HIVE_CELLS.find((c) => c.id === id)
/** How many rings out from the hive a cell is (1 = touching it). */
export const cellRing = ({ at: [q, r] }: HiveCell) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r))
/**
 * Pollen for a cell: PRICE_BASE, times PRICE_STEP for every tier past the first, times its skill's
 * weight (PRICE_WEIGHT: skills that belong later in the game cost more wherever they sit). Tiers run
 * to 8, so prices run from tens of pollen to tens of millions.
 */
export const PRICE_STEP = 6
export const PRICE_WEIGHT: Partial<Record<HiveSkillId, number>> = {
  bumblebee: 10, 'mason-bee': 10, 'carpenter-bee': 10, 'orchid-bee': 10,
  'hive-pull': 10, 'pull-strength': 10,
  'rich-meadow': 2, 'swift-scent': 2, 'bitter-scent': 2, 'shimmer-scent': 3, 'long-shimmer': 3,
  guards: 10, 'guard-sting': 5, 'guard-armour': 5, 'guard-rest': 5, 'thick-coat': 5,
  gatherers: 40, 'gatherer-wings': 20, 'gatherer-baskets': 20, 'strong-legs': 20,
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
const CELL_PRICES: Record<string, number> = {
  'longer-paths-1': LONGER_PATHS_PRICE, 'baskets-1': FIRST_BASKET_PRICE, 'sweet-scent-1': SWEET_SCENT_PRICE, 'wild-seeds-1': MEADOW_SEEDS_PRICE,
}
export const cellPrice = (c: HiveCell) =>
  CELL_PRICES[c.id] ?? FIXED_PRICES[c.skill] ?? Math.round(PRICE_BASE * PRICE_STEP ** (c.tier - 1) * (PRICE_WEIGHT[c.skill] ?? 1))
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
  // Bitter pollen draws wasps, which only come for a hive's bees.
  if (id === 'bitter-scent') return hiveSkill('worker-bee')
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
  if (c.skill === 'master-tending' && hiveRank(h.skills, 'tending') < TENDING_RANKS) return 'Learn all six Tending bees cells first.'
  const reached = touching(c.at, [0, 0]) || HIVE_CELLS.some((o) => have.has(o.id) && touching(o.at, c.at))
  if (!reached) return 'Grow the comb out to it first: it must touch the hive or a cell you have.'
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
export const shakeChance = (h: HiveStats) => SHAKE_CHANCE[hiveRank(h.skills, 'shake-beds')]
export const knockWorth = (h: HiveStats) => KNOCK_WORTH[hiveRank(h.skills, 'knock-worth')]
/** What sweet pollen (see Sweet visits) is worth, times plain: 1 without the skill. */
/** Share of a filling flower's wait a bee's visit cuts (0 without Buzzing). */
export const buzzShare = (h: HiveStats) => BUZZ[hiveRank(h.skills, 'buzzing')]
export const sweetMult = (h: HiveStats) => 1 + hiveRank(h.skills, 'sweet-visits')
/** What rich pollen (from a bed) is worth, times plain. */
export const richMult = (h: HiveStats) => 1 + hiveRank(h.skills, 'rich-nectar')
/** Bees of a hive: none until Worker bee, then one more per rank of More bees and from the species. */
export const beeCount = (h: HiveStats) =>
  hiveRank(h.skills, 'worker-bee') && hiveRank(h.skills, 'worker-bee') + hiveRank(h.skills, 'more-bees') + beeSpecies(h).bees
/**
 * Patches a straight line reaches: one at first, up to three (the edge, from the centre) with
 * Longer paths and the Mason bee's reach.
 */
export const pathLength = (h: HiveStats) => BEE_PATH_LENGTH + hiveRank(h.skills, 'longer-paths') + beeSpecies(h).reach
/** Seconds of growth a visit from a hive's bees gives a growing flower. */
export const tendingSeconds = (h: HiveStats) =>
  (TENDING_SECONDS[hiveRank(h.skills, 'tending') + hiveRank(h.skills, 'master-tending') - 1] ?? 0) * beeSpecies(h).tending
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
export function warmthAt(h: HiveStats, d: number): number {
  if (!hiveRank(h.skills, 'warm-hive') || d < 1 || d > WARM_REACH[hiveRank(h.skills, 'warm-reach')]) return 1
  return 1 + WARMTH[hiveRank(h.skills, 'warmer')] * (d === 1 ? 1 : 0.5)
}
/** Gatherer bees of a hive. */
export const gathererCount = (h: HiveStats) => hiveRank(h.skills, 'gatherers')
/** Puffs a gatherer holds a trip. */
export const gathererCarry = (h: HiveStats) => GATHERER_CARRY[hiveRank(h.skills, 'gatherer-baskets')]
/** The heaviest puff a gatherer can lift. */
export const gathererLift = (h: HiveStats) => GATHERER_LIFT[hiveRank(h.skills, 'strong-legs')]
/** Patches a second a hive's gatherer bees fly. */
/** Wasp stings one of a hive's path bees or gatherers takes before it flees home. */
export const beeHealth = (h: HiveStats) => BEE_HEALTH[hiveRank(h.skills, 'thick-coat')]
export const guardCount = (h: HiveStats) => hiveRank(h.skills, 'guards')
export const guardAttack = (h: HiveStats) => GUARD_ATTACK[hiveRank(h.skills, 'guard-sting')]
export const guardHealth = (h: HiveStats) => GUARD_HEALTH[hiveRank(h.skills, 'guard-armour')]
export const guardRest = (h: HiveStats) =>
  GUARD_REST - GUARD_QUICK_REST.slice(0, hiveRank(h.skills, 'guard-rest')).reduce((a, b) => a + b, 0)
/** The guard cells: learning them doesn't make the wasps stronger. */
export const GUARD_SKILLS: HiveSkillId[] = ['guards', 'guard-sting', 'guard-armour', 'guard-rest', 'thick-coat']
const round1 = (x: number) => Math.round(x * 10) / 10
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
/** Seconds between puffs of wild pollen, with the hive's Sweet scent. */
export const wildPuffSeconds = (h: HiveStats) => round1(WILD_PUFF_SECONDS - sum(SWEET_SCENT.slice(0, hiveRank(h.skills, 'sweet-scent'))))
/** Puffs of wild pollen that drift at once, with the hive's Sweet scent. */
export const wildPuffsAtOnce = (h: HiveStats) => WILD_PUFFS_AT_ONCE + hiveRank(h.skills, 'sweet-scent')
/** Chance a wild puff is golden, with the hive's Golden scent. */
export const goldenChance = (h: HiveStats) => GOLDEN_SCENT[hiveRank(h.skills, 'golden-scent')]
/** Times as much pollen a wild puff is worth, with the hive's Rich meadow. */
export const wildWorth = (h: HiveStats) => RICH_MEADOW[hiveRank(h.skills, 'rich-meadow')]
/** Chances a puff is of each kind, with the hive's scents (burst puffs come off flowers too). */
export const burstChance = (h: HiveStats) => BURST_SCENT[hiveRank(h.skills, 'burst-scent')]
export const swiftChance = (h: HiveStats) => SWIFT_SCENT[hiveRank(h.skills, 'swift-scent')]
export const shimmerChance = (h: HiveStats) => SHIMMER_SCENT[hiveRank(h.skills, 'shimmer-scent')]
export const bitterChance = (h: HiveStats) => BITTER_SCENT[hiveRank(h.skills, 'bitter-scent')]
/** Seconds a shimmer lasts, with the hive's Long shimmer. */
export const shimmerSeconds = (h: HiveStats) => SHIMMER_SECONDS + sum(LONG_SHIMMER.slice(0, hiveRank(h.skills, 'long-shimmer')))
/** Whether the meadow's seeds drift in: only once the hive has Meadow seeds. */
export const meadowSeeds = (h: HiveStats) => hiveRank(h.skills, 'wild-seeds') > 0
/** Seconds between the meadow's seeds once you have two, with the hive's Far scent. */
export const meadowSeedSeconds = (h: HiveStats) => SEED_SECONDS - sum(FAR_SCENT.slice(0, hiveRank(h.skills, 'far-scent')))
/** How much likelier a meadow seed is of the next family, with the hive's Far scent. */
export const farFamily = (h: HiveStats) => FAR_SCENT_FAMILY * hiveRank(h.skills, 'far-scent')
export const gathererRest = (h: HiveStats) =>
  Math.max(LEAST_REST, GATHERER_REST - QUICK_REST.slice(0, hiveRank(h.skills, 'gatherer-rest')).reduce((a, b) => a + b, 0))
export const gathererSpeed = (h: HiveStats) => GATHERER_SPEED[hiveRank(h.skills, 'gatherer-wings')]
/** Seconds a flower rests after letting a seed go, before it can seed again. */
export const seedRest = (h: HiveStats, id: SpeciesId) => seedRestOf(id) * (1 - 0.25 * hiveRank(h.skills, 'quick-ripening'))

/**
 * Hive skills that were taken out of the game, with the honey they cost, refunded to old saves
 * (only for saves from before skill points; since then a removed skill gives its point back).
 */
export const REMOVED_HIVE_SKILLS: Record<string, number> = { gatherer: 150 }
