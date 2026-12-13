// The hive: everything in the garden grows through it. Pollen buys the skills of the hive's tree,
// a honeycomb with the hive in the middle and spokes around it.
// Its bees take the pollen of the flowers on their paths home; its gatherer bees and its pull
// catch the pollen drifting over the field. The rules that use all this live in game.ts.

import { BEE_LEG_SECONDS, BEE_PATH_LENGTH, FILL_SECONDS, LEVEL_STEP, PUFF_SECONDS, SEED_REST_SECONDS } from './economy'

export type HiveSkillId =
  | 'worker-bee'
  | 'longer-paths' | 'loops'
  | 'more-bees' | 'quick-wings' | 'bumblebee' | 'mason-bee' | 'carpenter-bee' | 'orchid-bee'
  | 'baskets'
  | 'seeding' | 'tending' | 'quick-fill' | 'quick-ripening' | 'master-tending'
  | 'knock-loose' | 'buzzing' | 'sweet-visits' | 'rich-nectar'
  | 'linger' | 'hive-pull'
  | 'gatherers' | 'gatherer-wings' | 'gatherer-baskets' | 'strong-legs'

/**
 * The spokes of the tree, out from the hive in the middle: one per side of the hex, and more
 * between them (diagonal spokes, which run out from the hex's corners).
 */
export type HiveSpokeId = 'lines' | 'loops' | 'wings' | 'baskets' | 'pollen' | 'blooms' | 'pull' | 'gatherers'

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
  /** What one rank does, for the tree. */
  effect: string
  /** 1, 2, 3 or 6 (a test checks): the hexagon's six sides split evenly, one stretch lighting up per rank. */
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
export const TENDING_SECONDS = Array.from({ length: 8 }, (_, r) => 25 * LEVEL_STEP ** r)
/** Flowers' pollen a bee can hold on one trip, by rank of Baskets: once full, it takes no more. */
export const BASKETS = [1, 2, 4, 8]
/** Ranks of Tending bees; Master tending carries on from there, for the last flower levels. */
export const TENDING_RANKS = 6
/** Share of a flower's pollen a bee knocks loose as it takes it, by rank of Knock loose: a puff on top. */
export const KNOCK = [0, 0.25, 0.5, 1]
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

/** How long pollen drifts before it is gone, times PUFF_SECONDS, by rank of Linger. */
export const LINGER = [1, 1.5, 2, 3]
/**
 * The hive's pull on drifting pollen, by rank of Hive pull: patches a second it draws in the
 * lightest puff (weight 1); a puff of weight w comes w times slower. It pulls harder close by.
 */
export const PULL = [0, 0.3, 0.6, 1.2]
/** Puffs a gatherer bee holds before it flies home, by rank of Gatherer baskets. */
export const GATHERER_CARRY = [1, 2, 3, 5]
/** The heaviest puff a gatherer bee can lift, by rank of Strong legs. */
export const GATHERER_LIFT = [1, 2, 3, 4]
/** Patches a second a gatherer bee flies, by rank of Gatherer wings: slow at first. */
export const GATHERER_SPEED = [0.5, 0.8, 1.2, 1.8]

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
    effect: 'A bee can fly a loop: out of the hive, round a square and back in, either way round. Rank 1 goes round 3 patches, rank 2 round 7, rank 3 round 11, out to the fence',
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
    effect: `A bee holds the pollen of more flowers on one trip: ${BASKETS.slice(1).join(', then ')} (it starts with ${BASKETS[0]}). A full bee flies on and still carries pollen to the next flower, but takes no more home`,
  },
  {
    id: 'seeding', spoke: 'blooms', ring: 1, name: 'Seeding', maxRank: 1,
    effect: 'A bee bringing a flower pollen of its own family pollinates it: the flower lets a seed drift off, for you to catch. Without it, bees carry pollen from flower to flower but nothing comes of it',
  },
  {
    id: 'tending', spoke: 'blooms', ring: 2, name: 'Tending bees', maxRank: TENDING_RANKS,
    effect: `Each bee visit to a growing flower gives it ${LEVEL_STEP} times the growth of the rank before (${TENDING_SECONDS[0]} seconds at rank 1): keep it a rank below your best flowers`,
  },
  {
    id: 'quick-fill', spoke: 'blooms', ring: 3, name: 'Quick fill', maxRank: 2,
    effect: `Flowers fill with pollen in ${QUICK_FILL * 100}% of the time, so bees can take it sooner`,
  },
  {
    id: 'quick-ripening', spoke: 'blooms', ring: 4, name: 'Quick seeding', maxRank: 2,
    effect: `A flower that let a seed go can seed again sooner: after ${SEED_REST_SECONDS * 0.75} seconds instead of ${SEED_REST_SECONDS} (${SEED_REST_SECONDS * 0.5} at rank 2)`,
  },
  {
    id: 'master-tending', spoke: 'blooms', ring: 5, name: 'Master tending', maxRank: 2,
    effect: `Tending bees go on past their sixth rank: each rank gives a visit ${LEVEL_STEP} times the growth again, for the rarest flowers. Needs every rank of Tending bees`,
  },
  {
    id: 'knock-loose', spoke: 'pollen', ring: 1, name: 'Knock loose', maxRank: KNOCK.length - 1,
    effect: `As a bee takes a flower's pollen it knocks some loose, on top: a puff worth ${KNOCK.slice(1).map((k) => `${k * 100}%`).join(', then ')} of it, drifting off for you, your gatherers or the hive's pull to catch`,
  },
  {
    id: 'buzzing', spoke: 'pollen', ring: 2, name: 'Buzzing', maxRank: BUZZ.length - 1,
    effect: `A bee passing a flower that is still filling buzzes it: it cuts ${BUZZ.slice(1).map((b) => `${b * 100}%`).join(', then ')} off the time left until its pollen is full again`,
  },
  {
    id: 'sweet-visits', spoke: 'pollen', ring: 3, name: 'Sweet visits', maxRank: 2,
    effect: "A bee that comes by while a flower is still filling makes its pollen sweet: the next pollen taken from it is worth double (triple at rank 2)",
  },
  {
    id: 'rich-nectar', spoke: 'pollen', ring: 4, name: 'Rich nectar', maxRank: 2,
    effect: 'Pollen taken from a flower in a bed (rich pollen) is worth double (triple at rank 2)',
  },
  {
    id: 'linger', spoke: 'pull', ring: 1, name: 'Linger', maxRank: LINGER.length - 1,
    effect: `Drifting pollen drifts slower and stays ${LINGER.slice(1).map((x) => `${x}`).join(', then ')} times as long before it is gone`,
  },
  {
    id: 'hive-pull', spoke: 'pull', ring: 2, name: 'Hive pull', maxRank: PULL.length - 1,
    effect: 'The hive draws drifting pollen in, harder the closer it gets, and takes what reaches it. Light pollen comes quickly; heavy pollen (worth more) barely moves. Each rank pulls twice as hard',
  },
  {
    id: 'gatherers', spoke: 'gatherers', ring: 1, name: 'Gatherer bees', maxRank: 3,
    effect: '+1 gatherer bee: it flies out to the nearest drifting pollen it can lift, catches it, and brings it home once its basket is full or nothing is left',
  },
  {
    id: 'gatherer-wings', spoke: 'gatherers', ring: 2, name: 'Gatherer wings', maxRank: GATHERER_SPEED.length - 1,
    effect: `Gatherers fly faster: ${GATHERER_SPEED.slice(1).join(', then ')} patches a second (they start at ${GATHERER_SPEED[0]})`,
  },
  {
    id: 'gatherer-baskets', spoke: 'gatherers', ring: 3, name: 'Gatherer baskets', maxRank: GATHERER_CARRY.length - 1,
    effect: `A gatherer holds more puffs a trip: ${GATHERER_CARRY.slice(1).join(', then ')} (it starts with ${GATHERER_CARRY[0]})`,
  },
  {
    id: 'strong-legs', spoke: 'gatherers', ring: 4, name: 'Strong legs', maxRank: GATHERER_LIFT.length - 1,
    effect: `Gatherers lift heavier pollen: weight ${GATHERER_LIFT.slice(1).join(', then ')} (they start at ${GATHERER_LIFT[0]}). Pollen weighs more the more it is worth: rarer flowers' is heavier`,
  },
]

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

/** Pollen for a skill's next rank, when it has `rank` already. */
export const skillPrice = (s: HiveSkill, rank: number) =>
  FIXED_PRICES[s.id] ?? Math.round(PRICE_BASE * PRICE_RING ** (priceRing(s) - 1) * PRICE_RANK ** rank)

/** The cell a skill grows from on its spoke, or null for one next to the hive. */
export function skillBefore(id: HiveSkillId): HiveSkill | null {
  const s = hiveSkill(id)
  return HIVE_SKILLS.find((x) => x.spoke === s.spoke && x.ring === s.ring - 1) ?? null
}

/** Spokes that grow straight from the hive, with no Worker bee: their bees and pull are their own. */
const WORKERLESS: HiveSpokeId[] = ['wings', 'pull', 'gatherers']

/** The cell a skill needs first: the one before it on its spoke, or the Worker bee next to the hive. */
export function skillNeeds(id: HiveSkillId): HiveSkill | null {
  const s = hiveSkill(id)
  return skillBefore(id) ?? (WORKERLESS.includes(s.spoke) ? null : hiveSkill('worker-bee'))
}

/** Why the next rank of a skill can't be learned, pollen aside, or null when it can. */
export function cantLearn(ranks: HiveSkillRanks, id: HiveSkillId): string | null {
  const s = hiveSkill(id)
  if (hiveRank(ranks, id) >= s.maxRank) return `${s.name} is already at its highest rank.`
  const before = skillNeeds(id)
  if (before && !hiveRank(ranks, before.id)) return `Learn ${before.name} first.`
  if (id === 'master-tending' && hiveRank(ranks, 'tending') < TENDING_RANKS) return 'Learn every rank of Tending bees first.'
  return null
}

// Effects. All take the hive (its ranks and species), so the rules stay plain functions.

/** Multiplier on the pollen a hive's bees bring home: their species'. */
export const combMult = (h: HiveStats) => beeSpecies(h).honey
/** Flowers' pollen one bee can hold on a trip. */
export const basketSize = (h: HiveStats) => BASKETS[hiveRank(h.skills, 'baskets')]
/** Seconds a flower's pollen takes to fill. */
export const fillSeconds = (h: HiveStats) => FILL_SECONDS * QUICK_FILL ** hiveRank(h.skills, 'quick-fill')
/** Share of a flower's pollen a bee knocks loose as it takes it (0 without Knock loose). */
export const knockShare = (h: HiveStats) => KNOCK[hiveRank(h.skills, 'knock-loose')]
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
export const puffLife = (h: HiveStats) => PUFF_SECONDS * LINGER[hiveRank(h.skills, 'linger')]
/** The hive's pull on the lightest pollen, in patches a second (0 without Hive pull). */
export const pullStrength = (h: HiveStats) => PULL[hiveRank(h.skills, 'hive-pull')]
/** Gatherer bees of a hive. */
export const gathererCount = (h: HiveStats) => hiveRank(h.skills, 'gatherers')
/** Puffs a gatherer holds a trip. */
export const gathererCarry = (h: HiveStats) => GATHERER_CARRY[hiveRank(h.skills, 'gatherer-baskets')]
/** The heaviest puff a gatherer can lift. */
export const gathererLift = (h: HiveStats) => GATHERER_LIFT[hiveRank(h.skills, 'strong-legs')]
/** Patches a second a hive's gatherer bees fly. */
export const gathererSpeed = (h: HiveStats) => GATHERER_SPEED[hiveRank(h.skills, 'gatherer-wings')]
/** Seconds a flower rests after letting a seed go, before it can seed again. */
export const seedRest = (h: HiveStats) => SEED_REST_SECONDS * (1 - 0.25 * hiveRank(h.skills, 'quick-ripening'))

/**
 * Hive skills that were taken out of the game, with the honey they cost, refunded to old saves
 * (only for saves from before skill points; since then a removed skill gives its point back).
 */
export const REMOVED_HIVE_SKILLS: Record<string, number> = { gatherer: 150 }
