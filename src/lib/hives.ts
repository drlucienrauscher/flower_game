// The hive: everything in the garden grows through it. Honey from the jar buys skill points, each
// dearer than the last, and points go into the hive's skill tree (paths, bees, foraging, seeds).
// Its bees forage wild seeds onto the empty patches of their paths, and once the hive has made
// enough honey it can evolve into a new bee species with better base stats. The rules that use all
// this live in game.ts.

import { BEE_LEG_SECONDS, BEE_PATH_LENGTH, LEVEL_STEP, POD_RIPEN_SECONDS, SEED_BAG_SIZE } from './economy'
import type { FamilyId } from './species'

export type HiveSkillId =
  | 'longer-paths' | 'back-path' | 'side-paths' | 'bent-paths'
  | 'worker-bee' | 'tending' | 'more-bees' | 'quick-wings' | 'comb'
  | 'wild-sowing' | 'quick-foraging' | 'tulip-fields' | 'rose-hedges' | 'lily-ponds' | 'orchid-glades'
  | 'quick-ripening' | 'bigger-bag'

export type HiveBranchId = 'paths' | 'bees' | 'foraging' | 'seeds'

export interface HiveSkill {
  id: HiveSkillId
  branch: HiveBranchId
  /** The tree's row: it opens once ROW_POINTS points per row above it are spent in the tree. */
  row: number
  name: string
  /** What one rank does, for the tree. */
  effect: string
  maxRank: number
  /** Skill (and rank) that must be learned first. */
  requires?: { id: HiveSkillId; rank: number }
  /** A Foraging node that lets the bees bring this family's wild seeds. */
  family?: FamilyId
}

export type HiveSkillRanks = Partial<Record<HiveSkillId, number>>

export type BeeSpeciesId = 'honeybee' | 'bumblebee' | 'mason-bee' | 'carpenter-bee' | 'orchid-bee'

/** What a hive's rules need: its skill ranks and the species of its bees. */
export interface HiveStats {
  skills: HiveSkillRanks
  species?: BeeSpeciesId
}

/**
 * Seconds of growth one bee visit gives a growing flower, by rank of Tending bees (index 0 = rank 1):
 * LEVEL_STEP times more each rank, as each flower level needs LEVEL_STEP times the growth
 * (economy.ts). A flower visited every 6 seconds or so grows in about a minute when the hive's rank
 * is one below the flower's level; a rank short, three times as long.
 */
export const TENDING_SECONDS = Array.from({ length: 8 }, (_, r) => 6 * LEVEL_STEP ** r)
/** Extra honey from a hive's bees per rank of Bigger comb. */
export const COMB_BONUS = 0.25
/** A hive's name follows its comb. */
export const HIVE_NAMES = ['Straw skep', 'Wooden hive', 'Bee house', 'Apiary', 'Grand apiary']

/** Points spent in the tree that open each next row. */
export const ROW_POINTS = 3
/** Honey for the third skill point; every point bought makes the next POINT_STEP times dearer. */
export const POINT_BASE = 25
/** The first points are cheap, so the first minute of clicking pollen buys the first bee. */
export const FIRST_POINTS = [10, 13]
export const POINT_STEP = 1.3

/** Seconds between wild seeds the bees bring home, before Quick foraging. */
export const FORAGE_SECONDS = 20
/** Each rank of Quick foraging takes this share of FORAGE_SECONDS off. */
export const QUICK_FORAGING = 0.25

export const HIVE_BRANCHES: { id: HiveBranchId; name: string }[] = [
  { id: 'paths', name: 'Paths' },
  { id: 'bees', name: 'Bees' },
  { id: 'foraging', name: 'Foraging' },
  { id: 'seeds', name: 'Seeds' },
]

export const HIVE_SKILLS: HiveSkill[] = [
  {
    id: 'longer-paths', branch: 'paths', row: 0, name: 'Longer paths', maxRank: 2,
    effect: 'Every path reaches one patch further from the hive', requires: { id: 'worker-bee', rank: 1 },
  },
  {
    id: 'back-path', branch: 'paths', row: 1, name: 'Back path', maxRank: 1,
    effect: 'A second path out of the back of the hive',
  },
  {
    id: 'side-paths', branch: 'paths', row: 2, name: 'Side paths', maxRank: 1,
    effect: 'Paths out of both sides of the hive too', requires: { id: 'back-path', rank: 1 },
  },
  {
    id: 'bent-paths', branch: 'paths', row: 3, name: 'Bent paths', maxRank: 2,
    effect: 'Every path can also bend after one patch, into a corner: clockwise, then anticlockwise too',
    requires: { id: 'side-paths', rank: 1 },
  },
  {
    id: 'worker-bee', branch: 'bees', row: 0, name: 'Worker bee', maxRank: 1,
    effect: "The hive's first bee: it flies its path and back, takes the pollen of the flowers on it home, and catches the puffs of pollen drifting past",
  },
  {
    id: 'tending', branch: 'seeds', row: 0, name: 'Tending bees', maxRank: TENDING_SECONDS.length,
    effect: `Each bee visit to a growing flower gives it ${LEVEL_STEP} times the growth of the rank before (${TENDING_SECONDS[0]} seconds at rank 1): keep it a rank below your best flowers`,
    requires: { id: 'worker-bee', rank: 1 },
  },
  {
    id: 'more-bees', branch: 'bees', row: 1, name: 'More bees', maxRank: 3,
    effect: '+1 bee, which you can send down its own path', requires: { id: 'worker-bee', rank: 1 },
  },
  {
    id: 'quick-wings', branch: 'bees', row: 2, name: 'Quick wings', maxRank: 3,
    effect: 'Bees fly 20% faster',
  },
  {
    id: 'comb', branch: 'bees', row: 3, name: 'Pollen baskets', maxRank: 4,
    effect: `+${COMB_BONUS * 100}% pollen from the hive's bees`,
  },
  {
    id: 'wild-sowing', branch: 'foraging', row: 0, name: 'Wild sowing', maxRank: 1, family: 'daisy',
    effect: 'Bees bring home wild daisy seeds and sow them on the empty patches of their paths',
    requires: { id: 'worker-bee', rank: 1 },
  },
  {
    id: 'quick-foraging', branch: 'seeds', row: 3, name: 'Quick foraging', maxRank: 3,
    effect: `Bees bring a wild seed ${QUICK_FORAGING * 100}% sooner`,
  },
  {
    id: 'tulip-fields', branch: 'foraging', row: 1, name: 'Tulip fields', maxRank: 1, family: 'tulip',
    effect: 'Bees can forage wild Red and Yellow Tulip seeds', requires: { id: 'wild-sowing', rank: 1 },
  },
  {
    id: 'rose-hedges', branch: 'foraging', row: 2, name: 'Rose hedges', maxRank: 1, family: 'rose',
    effect: 'Bees can forage wild Dog Rose seeds', requires: { id: 'tulip-fields', rank: 1 },
  },
  {
    id: 'lily-ponds', branch: 'foraging', row: 3, name: 'Lily ponds', maxRank: 1, family: 'lily',
    effect: 'Bees can forage wild Madonna and Tiger Lily seeds', requires: { id: 'rose-hedges', rank: 1 },
  },
  {
    id: 'orchid-glades', branch: 'foraging', row: 4, name: 'Orchid glades', maxRank: 1, family: 'orchid',
    effect: 'Bees can forage wild Moth and Bee Orchid seeds', requires: { id: 'lily-ponds', rank: 1 },
  },
  {
    id: 'quick-ripening', branch: 'seeds', row: 1, name: 'Quick ripening', maxRank: 2,
    effect: 'Flowers the bees pollinate ripen 25% faster',
  },
  {
    id: 'bigger-bag', branch: 'seeds', row: 2, name: 'Bigger bag', maxRank: 3,
    effect: 'One more space in your seed bag',
  },
]

/**
 * The bee species a hive can evolve into, in order. A hive evolves to the next once its bees have
 * brought home `needs` honey in all (Hive.made); its skills stay. Each multiplies or adds to the
 * hive's skills: speed (flying), tending (Tending bees' growth), honey (honey brought home), bees
 * (extra bees) and reach (patches every path reaches further).
 */
export const BEE_SPECIES: {
  id: BeeSpeciesId; name: string; about: string; needs: number
  speed: number; tending: number; honey: number; bees: number; reach: number
}[] = [
  { id: 'honeybee', name: 'Honeybee', about: 'Where every garden starts.', needs: 0, speed: 1, tending: 1, honey: 1, bees: 0, reach: 0 },
  { id: 'bumblebee', name: 'Bumblebee', about: 'Big and fuzzy: tends growing flowers twice as hard.', needs: 2_000, speed: 1, tending: 2, honey: 1.25, bees: 0, reach: 0 },
  { id: 'mason-bee', name: 'Mason bee', about: 'Flies one patch further down every path.', needs: 30_000, speed: 1.1, tending: 2, honey: 1.5, bees: 0, reach: 1 },
  { id: 'carpenter-bee', name: 'Carpenter bee', about: 'A strong builder: one more bee and twice the pollen.', needs: 300_000, speed: 1.25, tending: 3, honey: 2, bees: 1, reach: 1 },
  { id: 'orchid-bee', name: 'Orchid bee', about: 'Shining and swift, at home among orchids.', needs: 3_000_000, speed: 1.5, tending: 4, honey: 3, bees: 1, reach: 1 },
]

export const beeSpecies = (h: HiveStats) => BEE_SPECIES.find((s) => s.id === h.species) ?? BEE_SPECIES[0]
/** The species a hive can evolve into next, or null at the last. */
export const nextBeeSpecies = (h: HiveStats) => BEE_SPECIES[BEE_SPECIES.indexOf(beeSpecies(h)) + 1] ?? null

export const hiveSkill = (id: HiveSkillId): HiveSkill => HIVE_SKILLS.find((s) => s.id === id)!
export const hiveRank = (ranks: HiveSkillRanks, id: HiveSkillId): number => ranks[id] ?? 0

/** Points spent in the tree: one per rank learned. */
export const pointsSpent = (ranks: HiveSkillRanks) => HIVE_SKILLS.reduce((n, s) => n + hiveRank(ranks, s.id), 0)
/** Honey for the next skill point, when `bought` points have been bought before. */
export const pointCost = (bought: number) =>
  FIRST_POINTS[bought] ?? Math.round(POINT_BASE * POINT_STEP ** (bought - FIRST_POINTS.length))
/** Points spent needed before a row of the tree opens. */
export const rowNeeds = (row: number) => row * ROW_POINTS
export const rowOpen = (ranks: HiveSkillRanks, row: number) => pointsSpent(ranks) >= rowNeeds(row)

export function hivePrerequisiteMet(ranks: HiveSkillRanks, id: HiveSkillId): boolean {
  const req = hiveSkill(id).requires
  return !req || hiveRank(ranks, req.id) >= req.rank
}

/** Why the next rank of a skill can't be learned with a free point, or null when it can. */
export function cantLearn(ranks: HiveSkillRanks, id: HiveSkillId): string | null {
  const s = hiveSkill(id)
  if (hiveRank(ranks, id) >= s.maxRank) return `${s.name} is already at its highest rank.`
  if (!rowOpen(ranks, s.row)) return `Put ${rowNeeds(s.row)} honeycombs into the tree to open this row.`
  if (!hivePrerequisiteMet(ranks, id)) return `Learn ${hiveSkill(s.requires!.id).name} first.`
  return null
}

/** Families whose wild seeds a hive's bees can forage, by Foraging node: daisies from Wild sowing on. */
export const forageFamilies = (ranks: HiveSkillRanks): FamilyId[] =>
  HIVE_SKILLS.filter((s) => s.family && hiveRank(ranks, s.id)).map((s) => s.family!)

// Effects. All take the hive (its ranks and species), so the rules stay plain functions.

/** Multiplier on the honey a hive's bees bring home. */
export const combMult = (h: HiveStats) => (1 + COMB_BONUS * hiveRank(h.skills, 'comb')) * beeSpecies(h).honey
export const hiveName = (h: HiveStats) => HIVE_NAMES[hiveRank(h.skills, 'comb')]
/** Bees of a hive: none until Worker bee, then one more per rank of More bees and from the species. */
export const beeCount = (h: HiveStats) =>
  hiveRank(h.skills, 'worker-bee') && hiveRank(h.skills, 'worker-bee') + hiveRank(h.skills, 'more-bees') + beeSpecies(h).bees
/**
 * Patches a straight path reaches: one at first, up to three (the edge, from the centre) with
 * Longer paths and the Mason bee's reach. A bent one goes one further.
 */
export const pathLength = (h: HiveStats) => BEE_PATH_LENGTH + hiveRank(h.skills, 'longer-paths') + beeSpecies(h).reach
/** Seconds of growth a visit from a hive's bees gives a growing flower. */
export const tendingSeconds = (h: HiveStats) => (TENDING_SECONDS[hiveRank(h.skills, 'tending') - 1] ?? 0) * beeSpecies(h).tending
/** Seconds a bee of a hive takes from one patch to the next. */
export const legSeconds = (h: HiveStats) => BEE_LEG_SECONDS / (1 + 0.2 * hiveRank(h.skills, 'quick-wings')) / beeSpecies(h).speed
/** Seconds a flower a hive's bees pollinate takes to ripen. */
export const ripenSeconds = (h: HiveStats) => POD_RIPEN_SECONDS * (1 - 0.25 * hiveRank(h.skills, 'quick-ripening'))
/** Seconds between the wild seeds a hive's bees bring home. */
export const forageSeconds = (h: HiveStats) => FORAGE_SECONDS * (1 - QUICK_FORAGING * hiveRank(h.skills, 'quick-foraging'))
/** Spaces in the seed bag. */
export const bagSizeOf = (h: HiveStats) => SEED_BAG_SIZE + hiveRank(h.skills, 'bigger-bag')

/**
 * Hive skills that were taken out of the game, with the honey they cost, refunded to old saves
 * (only for saves from before skill points; since then a removed skill gives its point back).
 */
export const REMOVED_HIVE_SKILLS: Record<string, number> = { gatherer: 150 }
