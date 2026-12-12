// What the bird brings, and the bird feeder's own skill tree, paid with seed points. Put a seed in the
// feeder and call the bird: it brings a seed one tier rarer of the same family, or any seed worth at
// most what it ate (a seed's worth is its flower's worth, so it counts both the tier within a family
// and how rare the family is). It only brings flowers already in the codex, except that a seed that
// isn't Common brings the next family's starting seed; with the feeder empty it brings a Common Daisy
// seed. Every seed eaten adds its worth to the
// feeder's seed points, which buy its skills. The rules that use these live in game.ts.

import { BIRD_REST_SECONDS, familyToBring, starters } from './birds'
import { SEED_BAG_SIZE, flowerValue } from './economy'
import { SPECIES, species, type FamilyId, type SpeciesId } from './species'

export type FeederSkillId = 'sweet-mix' | 'bigger-table' | 'bigger-bag'

export interface FeederSkill {
  id: FeederSkillId
  name: string
  /** What one rank does, for the tree. */
  effect: string
  maxRank: number
  /** Seed points for each rank: cost[0] buys rank 1, and so on. */
  cost: number[]
  /** Skill (and rank) of the feeder that must be learned first. */
  requires?: { id: FeederSkillId; rank: number }
}

export type FeederSkillRanks = Partial<Record<FeederSkillId, number>>

export const FEEDER_SKILLS: FeederSkill[] = [
  {
    id: 'sweet-mix', name: 'Sweet mix',
    effect: 'The bird can be called again 20% sooner', maxRank: 3, cost: [30, 150, 600],
  },
  {
    id: 'bigger-table', name: 'Bigger table',
    effect: 'The bird leaves one more seed', maxRank: 2, cost: [60, 400],
  },
  {
    id: 'bigger-bag', name: 'Bigger bag',
    effect: 'One more space in your seed bag', maxRank: 5, cost: [20, 60, 200, 600, 2_000],
  },
]

/** Feeder skills that were removed, with the honey each rank cost, to pay old saves back. */
export const REMOVED_FEEDER_SKILLS: Record<string, number[]> = { 'far-travellers': [300, 1_500, 7_500] }

export const feederSkill = (id: FeederSkillId): FeederSkill => FEEDER_SKILLS.find((s) => s.id === id)!
export const feederRank = (ranks: FeederSkillRanks, id: FeederSkillId): number => ranks[id] ?? 0

/** Seed points for the next rank of a skill, or null if it is maxed. */
export function nextFeederRankCost(ranks: FeederSkillRanks, id: FeederSkillId): number | null {
  const s = feederSkill(id)
  const r = feederRank(ranks, id)
  return r < s.maxRank ? s.cost[r] : null
}

export function feederPrerequisiteMet(ranks: FeederSkillRanks, id: FeederSkillId): boolean {
  const req = feederSkill(id).requires
  return !req || feederRank(ranks, req.id) >= req.rank
}

/** Seconds the bird rests after a visit, with skills. */
export const birdRestSeconds = (r: FeederSkillRanks) => BIRD_REST_SECONDS * (1 - 0.2 * feederRank(r, 'sweet-mix'))

/** Spaces in the seed bag, with the feeder's Bigger bag. */
export const bagSizeWith = (r: FeederSkillRanks) => SEED_BAG_SIZE + feederRank(r, 'bigger-bag')

/** Seeds the bird leaves per visit, with skills. */
export const seedsPerVisit = (r: FeederSkillRanks) => 1 + feederRank(r, 'bigger-table')

/** What a batch of seeds is worth to the bird: the sum of their flowers' worth. */
export const batchWorth = (seeds: SpeciesId[]) => seeds.reduce((sum, id) => sum + flowerValue(id), 0)

/**
 * The family a seed brings from far away: the next one, when the seed isn't Common (tier 1).
 */
export function farFamily(seeds: SpeciesId[]): FamilyId | null {
  const next = familyToBring(seeds)
  return next && seeds.every((id) => species(id).tier >= 2) ? next : null
}

/** Flowers one tier rarer than a seed, of the same family: what feeding it steps up to. */
export const stepUp = (id: SpeciesId): SpeciesId[] =>
  SPECIES.filter((s) => s.family === species(id).family && s.tier === species(id).tier + 1).map((s) => s.id)

/**
 * Every seed a batch can bring, dearest first: flowers in the codex one tier rarer than a seed eaten
 * (same family) or worth at most the batch, and the next family's starting seeds if the batch brings it.
 */
export function birdChoices(codex: SpeciesId[], seeds: SpeciesId[]): SpeciesId[] {
  const worth = batchWorth(seeds)
  const far = farFamily(seeds)
  const up = seeds.flatMap(stepUp)
  const out = SPECIES.filter((s) => (codex.includes(s.id) && (flowerValue(s.id) <= worth || up.includes(s.id))) || (far && starters(far).includes(s.id)))
  return out.map((s) => s.id).sort((a, b) => flowerValue(b) - flowerValue(a))
}

/**
 * The seed the bird brings for this batch. The one asked for if the batch can bring it; else a
 * starting seed of the next family not in the codex yet; else the dearest seed it can bring. With
 * the feeder empty, a Common Daisy seed.
 */
export function birdBrings(codex: SpeciesId[], seeds: SpeciesId[], wish?: SpeciesId | null): SpeciesId {
  if (seeds.length === 0) return 'common-daisy'
  const choices = birdChoices(codex, seeds)
  if (wish && choices.includes(wish)) return wish
  const far = farFamily(seeds)
  const fresh = far ? starters(far).find((id) => !codex.includes(id)) : undefined
  return fresh ?? choices[0] ?? seeds[0]
}
