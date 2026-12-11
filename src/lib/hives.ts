// The hive's skill tree, bought with honey from the jar: a richer comb, more paths, more bees and
// seed tricks. The garden has one hive, fixed on the centre patch, so these are how it grows. (The gardener's skill tree, bought with codex points, is in
// skills.ts.) The rules that use these live in game.ts.

import { BEE_LEG_SECONDS, BEE_PATH_LENGTH, POD_RIPEN_SECONDS } from './economy'

export type HiveSkillId =
  | 'comb'
  | 'back-path' | 'side-paths' | 'bent-paths'
  | 'more-bees' | 'quick-wings'
  | 'quick-ripening'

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

/** Extra honey from a hive's bees per rank of Bigger comb. */
export const COMB_BONUS = 0.25
/** A hive's name follows its comb. */
export const HIVE_NAMES = ['Straw skep', 'Wooden hive', 'Bee house', 'Apiary', 'Grand apiary']

export const HIVE_BRANCHES: { id: HiveBranchId; name: string }[] = [
  { id: 'comb', name: 'Comb' },
  { id: 'paths', name: 'Paths' },
  { id: 'bees', name: 'Bees' },
  { id: 'seeds', name: 'Seeds' },
]

/*
 * Costs are honey from the shared jar. These skills multiply a hive's honey, so they cost more than
 * the shop's early tools: five times what they cost when each hive spent only its own capped honey.
 */
export const HIVE_SKILLS: HiveSkill[] = [
  {
    id: 'comb', branch: 'comb', name: 'Bigger comb',
    effect: `+${COMB_BONUS * 100}% honey from this hive's bees`,
    maxRank: 4, cost: [150, 600, 2_000, 6_000],
  },
  {
    id: 'back-path', branch: 'paths', name: 'Back path',
    effect: 'A second path out of the back of the hive', maxRank: 1, cost: [150],
  },
  {
    id: 'side-paths', branch: 'paths', name: 'Side paths',
    effect: 'Paths out of both sides of the hive too', maxRank: 1, cost: [600],
    requires: { id: 'back-path', rank: 1 },
  },
  {
    id: 'bent-paths', branch: 'paths', name: 'Bent paths',
    effect: 'Every path can also bend after one patch, into a corner: clockwise, then anticlockwise too',
    maxRank: 2, cost: [2_000, 6_000],
    requires: { id: 'back-path', rank: 1 },
  },
  {
    id: 'more-bees', branch: 'bees', name: 'More bees',
    effect: '+1 bee, which you can send down its own path', maxRank: 3, cost: [150, 600, 2_000],
  },
  {
    id: 'quick-wings', branch: 'bees', name: 'Quick wings',
    effect: 'Bees fly 20% faster', maxRank: 3, cost: [200, 750, 2_500],
  },
  {
    id: 'quick-ripening', branch: 'seeds', name: 'Quick ripening',
    effect: 'Flowers this hive pollinates ripen 25% faster', maxRank: 2, cost: [150, 600],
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

/** Multiplier on the honey this hive's bees bring home. */
export const combMult = (r: HiveSkillRanks) => 1 + COMB_BONUS * hiveRank(r, 'comb')
export const hiveName = (r: HiveSkillRanks) => HIVE_NAMES[hiveRank(r, 'comb')]
export const beeCount = (r: HiveSkillRanks) => 1 + hiveRank(r, 'more-bees')
/** Patches a straight path reaches (from the centre, exactly to the fence); a bent one goes one further. */
export const pathLength = (_r: HiveSkillRanks) => BEE_PATH_LENGTH
/** Seconds a bee of this hive takes from one patch to the next. */
export const legSeconds = (r: HiveSkillRanks) => BEE_LEG_SECONDS / (1 + 0.2 * hiveRank(r, 'quick-wings'))
/** Seconds a flower this hive pollinates takes to ripen. */
export const ripenSeconds = (r: HiveSkillRanks) => POD_RIPEN_SECONDS * (1 - 0.25 * hiveRank(r, 'quick-ripening'))

/** Hive skills that were taken out of the game, with the honey they cost, refunded to old saves. */
export const REMOVED_HIVE_SKILLS: Record<string, number> = { gatherer: 150 }
