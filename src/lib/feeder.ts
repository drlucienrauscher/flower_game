// How likely the bird is to bring the next flower family, and the bird feeder's own skill tree,
// bought with honey. Every seed in a full feeder adds to the chance by its rarity, so feeding it
// rarer daisies makes a tulip likelier. The rules that use these live in game.ts.

import { BIRD_ARRIVAL_SECONDS, familyToBring } from './birds'
import { species, type SpeciesId, type Tier } from './species'

export type FeederSkillId = 'sweet-mix' | 'far-travellers'

export interface FeederSkill {
  id: FeederSkillId
  name: string
  /** What one rank does, for the tree. */
  effect: string
  maxRank: number
  /** Honey for each rank: cost[0] buys rank 1, and so on. */
  cost: number[]
  /** Skill (and rank) of the feeder that must be learned first. */
  requires?: { id: FeederSkillId; rank: number }
}

export type FeederSkillRanks = Partial<Record<FeederSkillId, number>>

/**
 * What each seed in the feeder adds to the chance that the bird brings the next flower, by its
 * species' tier (Common to Legendary). Three Common seeds give 15%, three Rare ones 45%, three
 * Super Rare ones 75%. A single Epic or Legendary seed makes it certain: reaching a family's epic
 * flower opens the next family, and its legendary is left as a hard extra.
 */
export const FEED_CHANCE: Record<Tier, number> = { 1: 0.05, 2: 0.15, 3: 0.25, 4: 1, 5: 1 }

export const FEEDER_SKILLS: FeederSkill[] = [
  {
    id: 'sweet-mix', name: 'Sweet mix',
    effect: 'Birds come 20% sooner', maxRank: 3, cost: [200, 1_000, 5_000],
  },
  {
    id: 'far-travellers', name: 'Far travellers',
    effect: 'Birds are 25% more likely to bring the next flower', maxRank: 3, cost: [300, 1_500, 7_500],
  },
]

export const feederSkill = (id: FeederSkillId): FeederSkill => FEEDER_SKILLS.find((s) => s.id === id)!
export const feederRank = (ranks: FeederSkillRanks, id: FeederSkillId): number => ranks[id] ?? 0

/** Honey for the next rank of a skill, or null if it is maxed. */
export function nextFeederRankCost(ranks: FeederSkillRanks, id: FeederSkillId): number | null {
  const s = feederSkill(id)
  const r = feederRank(ranks, id)
  return r < s.maxRank ? s.cost[r] : null
}

export function feederPrerequisiteMet(ranks: FeederSkillRanks, id: FeederSkillId): boolean {
  const req = feederSkill(id).requires
  return !req || feederRank(ranks, req.id) >= req.rank
}

/** Seconds from a full feeder to a bird's visit, with skills. */
export const birdArrivalSeconds = (r: FeederSkillRanks) => BIRD_ARRIVAL_SECONDS * (1 - 0.2 * feederRank(r, 'sweet-mix'))

/**
 * Chance that the bird brings the next flower family when it eats these seeds, with skills. Zero
 * unless the seeds are all of one family that has a next family (familyToBring).
 */
export function nextFlowerChance(seeds: SpeciesId[], r: FeederSkillRanks): number {
  if (!familyToBring(seeds)) return 0
  const fed = seeds.reduce((sum, id) => sum + FEED_CHANCE[species(id).tier], 0)
  return Math.min(1, fed * (1 + 0.25 * feederRank(r, 'far-travellers')))
}
