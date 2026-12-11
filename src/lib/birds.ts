// The bird that visits the feeder. Fill the feeder with seeds and a bird comes, eats them and leaves
// a seed of its own. Three seeds of one family may bring the starting seed of the next family (the
// order of FAMILIES); the rarer the seeds, the likelier (feeder.ts). Otherwise it leaves a starting
// seed of a family it ate. The flowers carry the flavour, so there is just the one bird.
import { FAMILIES, SPECIES, familyOf, type FamilyId, type SpeciesId } from './species'

/** Seeds the feeder holds; a bird comes once it is full. */
export const FEEDER_SIZE = 3
/** Seconds from a full feeder to a bird's visit. */
export const BIRD_ARRIVAL_SECONDS = 3 * 60

/** A family's starting seeds: its Common species. */
export const starters = (f: FamilyId): SpeciesId[] => SPECIES.filter((s) => s.family === f && s.tier === 1).map((s) => s.id)

/** The family after this one, or null for the last. */
export function nextFamily(f: FamilyId): FamilyId | null {
  return FAMILIES[FAMILIES.findIndex((x) => x.id === f) + 1]?.id ?? null
}

/**
 * The family a full feeder may bring: the next one after its seeds' family, when every seed is of
 * the same family and that family is not the last. Null otherwise.
 */
export function familyToBring(seeds: SpeciesId[]): FamilyId | null {
  if (seeds.length < FEEDER_SIZE) return null
  const f = familyOf(seeds[0])
  return seeds.every((s) => familyOf(s) === f) ? nextFamily(f) : null
}
