// The skill tree: meta progression bought with skill points. Every bloom in the codex is worth
// one point, so points can't be farmed; they only come from discovering new flowers.
import type { Color } from './genetics'

export type SkillId =
  | 'wild-genes' | 'white-mutation' | 'black-mutation'
  | 'deep-soak' | 'long-soak' | 'quick-refill'
  | 'busy-bees' | 'haggler'

export type BranchId = 'genetics' | 'watering' | 'garden'

export interface Skill {
  id: SkillId
  branch: BranchId
  name: string
  /** What one rank does, for the tree. */
  effect: string
  maxRank: number
  /** Points for each rank: cost[0] buys rank 1, and so on. */
  cost: number[]
  /** Skill (and rank) that must be learned first. */
  requires?: { id: SkillId; rank: number }
}

export const BRANCHES: { id: BranchId; name: string }[] = [
  { id: 'genetics', name: 'Genetics' },
  { id: 'watering', name: 'Watering' },
  { id: 'garden', name: 'Garden' },
]

export const SKILLS: Skill[] = [
  {
    id: 'wild-genes', branch: 'genetics', name: 'Wild genes',
    effect: '+1% chance per gene copy to mutate when breeding', maxRank: 3, cost: [1, 2, 3],
  },
  {
    id: 'white-mutation', branch: 'genetics', name: 'Pale bloom',
    effect: 'Color mutations can turn white', maxRank: 1, cost: [3],
    requires: { id: 'wild-genes', rank: 1 },
  },
  {
    id: 'black-mutation', branch: 'genetics', name: 'Dark bloom',
    effect: 'Color mutations can turn black', maxRank: 1, cost: [3],
    requires: { id: 'wild-genes', rank: 1 },
  },
  {
    id: 'deep-soak', branch: 'watering', name: 'Deep soak',
    effect: 'Watered flowers grow 25% faster still', maxRank: 3, cost: [1, 2, 3],
  },
  {
    id: 'long-soak', branch: 'watering', name: 'Long soak',
    effect: 'Each watering lasts 30s longer', maxRank: 3, cost: [1, 2, 3],
    requires: { id: 'deep-soak', rank: 1 },
  },
  {
    id: 'quick-refill', branch: 'watering', name: 'Quick refill',
    effect: '-15% watering can refill time', maxRank: 3, cost: [1, 2, 3],
    requires: { id: 'deep-soak', rank: 1 },
  },
  {
    id: 'busy-bees', branch: 'garden', name: 'Busy bees',
    effect: '+20% pollen from every flower', maxRank: 3, cost: [1, 2, 3],
  },
  {
    id: 'haggler', branch: 'garden', name: 'Haggler',
    effect: '+20% coins when selling flowers', maxRank: 3, cost: [1, 2, 3],
    requires: { id: 'busy-bees', rank: 1 },
  },
]

export type SkillRanks = Partial<Record<SkillId, number>>

export const skill = (id: SkillId): Skill => SKILLS.find((s) => s.id === id)!
export const rankOf = (ranks: SkillRanks, id: SkillId): number => ranks[id] ?? 0

/** Points spent on the ranks learned so far. */
export function pointsSpent(ranks: SkillRanks): number {
  return SKILLS.reduce((sum, s) => sum + s.cost.slice(0, rankOf(ranks, s.id)).reduce((a, b) => a + b, 0), 0)
}

/** Points to buy the next rank of a skill, or null if it is maxed. */
export function nextRankCost(ranks: SkillRanks, id: SkillId): number | null {
  const s = skill(id)
  const r = rankOf(ranks, id)
  return r < s.maxRank ? s.cost[r] : null
}

export function prerequisiteMet(ranks: SkillRanks, id: SkillId): boolean {
  const req = skill(id).requires
  return !req || rankOf(ranks, req.id) >= req.rank
}

// Effects. All take the learned ranks, so the rules stay plain functions.

export const mutationBonus = (r: SkillRanks) => 0.01 * rankOf(r, 'wild-genes')
/** Extra colors a mutated color allele can become. */
export function mutationColors(r: SkillRanks): Color[] {
  const extra: Color[] = []
  if (rankOf(r, 'white-mutation')) extra.push('white')
  if (rankOf(r, 'black-mutation')) extra.push('black')
  return extra
}
/** Multiplies every can's power. */
export const boostPowerMult = (r: SkillRanks) => 1 + 0.25 * rankOf(r, 'deep-soak')
/** Seconds added to every watering's boost. */
export const boostSecondsBonus = (r: SkillRanks) => 30 * rankOf(r, 'long-soak')
export const refillMult = (r: SkillRanks) => 1 - 0.15 * rankOf(r, 'quick-refill')
export const pollenMult = (r: SkillRanks) => 1 + 0.2 * rankOf(r, 'busy-bees')
export const saleMult = (r: SkillRanks) => 1 + 0.2 * rankOf(r, 'haggler')
