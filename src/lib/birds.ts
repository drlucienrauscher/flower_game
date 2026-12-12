// The bird that visits the feeder. Call it and it comes at once: it eats the seed in the feeder and
// leaves seeds of its own, what it leaves depending on what the seed is worth (feeder.ts); with the
// feeder empty it brings a Common Daisy seed, so daisies never run out. A seed of one family that
// isn't Common brings the starting seed of the next family (the order of FAMILIES). After each visit
// the bird rests a while before it can be called again. The flowers carry the flavour, so there is
// just the one bird.
import { FAMILIES, SPECIES, familyOf, type FamilyId, type SpeciesId } from './species'

/** Seeds the feeder holds: the seed the next bird eats. */
export const FEEDER_SIZE = 1
/** Seconds the bird rests after a visit before it can be called again. */
export const BIRD_REST_SECONDS = 20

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
  if (seeds.length === 0 || seeds.length < FEEDER_SIZE) return null
  const f = familyOf(seeds[0])
  return seeds.every((s) => familyOf(s) === f) ? nextFamily(f) : null
}
