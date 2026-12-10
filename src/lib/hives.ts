// Every hive has its own skill tree, bought with that hive's own honey: a bigger comb, more
// paths, more bees and seed tricks. (The gardener's skill tree, bought with codex points, is in
// skills.ts.) The rules that use these live in game.ts.

import { BEE_LEG_SECONDS, BEE_PATH_LENGTH, POD_RIPEN_SECONDS } from './economy'

export type HiveSkillId =
  | 'comb'
  | 'back-path' | 'side-paths' | 'long-reach'
  | 'more-bees' | 'quick-wings'
  | 'quick-ripening' | 'gatherer'

export type HiveBranchId = 'comb' | 'paths' | 'bees' | 'seeds'

export interface HiveSkill {
  id: HiveSkillId
  branch: HiveBranchId
  name: string
  /** What one rank does, for the tree. */
  effect: string
  maxRank: number
  /** Honey for each rank: cost[0] buys rank 1, and so on. */
  cost: number[]
  /** Skill (and rank) of the same hive that must be learned first. */
  requires?: { id: HiveSkillId; rank: number }
}

export type HiveSkillRanks = Partial<Record<HiveSkillId, number>>

/** Most honey a hive holds, by its rank of Bigger comb. */
export const HIVE_CAPACITY = [40, 150, 500, 1_500, 5_000]
/** A hive's name follows its comb. */
export const HIVE_NAMES = ['Straw skep', 'Wooden hive', 'Bee house', 'Apiary', 'Grand apiary']

export const HIVE_BRANCHES: { id: HiveBranchId; name: string }[] = [
  { id: 'comb', name: 'Comb' },
  { id: 'paths', name: 'Paths' },
  { id: 'bees', name: 'Bees' },
  { id: 'seeds', name: 'Seeds' },
]

/*
 * Every cost is less than what the hive holds by then, so a hive fills up and spends. Long reach
 * (400) needs a hive that holds 500, so it waits for the second comb.
 */
export const HIVE_SKILLS: HiveSkill[] = [
  {
    id: 'comb', branch: 'comb', name: 'Bigger comb',
    effect: `Holds more honey: ${HIVE_CAPACITY.map((c) => c.toLocaleString('en-US')).join(' → ')}`,
    maxRank: 4, cost: [30, 120, 400, 1_200],
  },
  {
    id: 'back-path', branch: 'paths', name: 'Back path',
    effect: 'A second path out of the back of the hive', maxRank: 1, cost: [30],
  },
  {
    id: 'side-paths', branch: 'paths', name: 'Side paths',
    effect: 'Paths out of both sides of the hive too', maxRank: 1, cost: [120],
    requires: { id: 'back-path', rank: 1 },
  },
  {
    id: 'long-reach', branch: 'paths', name: 'Long reach',
    effect: `Every path reaches ${BEE_PATH_LENGTH + 1} patches`, maxRank: 1, cost: [400],
    requires: { id: 'back-path', rank: 1 },
  },
  {
    id: 'more-bees', branch: 'bees', name: 'More bees',
    effect: '+1 bee: bees fly different paths at the same time', maxRank: 3, cost: [30, 120, 400],
  },
  {
    id: 'quick-wings', branch: 'bees', name: 'Quick wings',
    effect: 'Bees fly 20% faster', maxRank: 3, cost: [40, 150, 500],
  },
  {
    id: 'quick-ripening', branch: 'seeds', name: 'Quick ripening',
    effect: 'Flowers this hive pollinates ripen 25% faster', maxRank: 2, cost: [30, 120],
  },
  {
    id: 'gatherer', branch: 'seeds', name: 'Gatherer',
    effect: "Ripe seeds from this hive's crosses go straight into the bag", maxRank: 1, cost: [150],
    requires: { id: 'quick-ripening', rank: 1 },
  },
]

export const hiveSkill = (id: HiveSkillId): HiveSkill => HIVE_SKILLS.find((s) => s.id === id)!
export const hiveRank = (ranks: HiveSkillRanks, id: HiveSkillId): number => ranks[id] ?? 0

/** Honey for the next rank of a skill, or null if it is maxed. */
export function nextHiveRankCost(ranks: HiveSkillRanks, id: HiveSkillId): number | null {
  const s = hiveSkill(id)
  const r = hiveRank(ranks, id)
  return r < s.maxRank ? s.cost[r] : null
}

export function hivePrerequisiteMet(ranks: HiveSkillRanks, id: HiveSkillId): boolean {
  const req = hiveSkill(id).requires
  return !req || hiveRank(ranks, req.id) >= req.rank
}

// Effects. All take the hive's ranks, so the rules stay plain functions.

export const hiveCapacity = (r: HiveSkillRanks) => HIVE_CAPACITY[hiveRank(r, 'comb')]
export const hiveName = (r: HiveSkillRanks) => HIVE_NAMES[hiveRank(r, 'comb')]
export const beeCount = (r: HiveSkillRanks) => 1 + hiveRank(r, 'more-bees')
export const pathLength = (r: HiveSkillRanks) => BEE_PATH_LENGTH + hiveRank(r, 'long-reach')
/** Seconds a bee of this hive takes from one patch to the next. */
export const legSeconds = (r: HiveSkillRanks) => BEE_LEG_SECONDS / (1 + 0.2 * hiveRank(r, 'quick-wings'))
/** Seconds a flower this hive pollinates takes to ripen. */
export const ripenSeconds = (r: HiveSkillRanks) => POD_RIPEN_SECONDS * (1 - 0.25 * hiveRank(r, 'quick-ripening'))
