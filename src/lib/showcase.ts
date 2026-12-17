// Gardens laid out to show one family's power each, opened with ?garden=<family> (daisy, tulip, rose, lily, bell,
// iris). Every other flower in them is a plain one whose own power never comes round.
import { SIDE, grow, newGarden, sprout, type Garden } from './garden'
import { FAMILIES, speciesIn, type FamilyId, type SpeciesId } from './species'
import type { Ranks } from './skills'
import { POLLEN_KINDS } from './pollen'

/** Where the shown family's flowers stand, as [row, column] in the 9 by 9 garden; the hive is at [4, 4]. */
const LAYOUTS: Record<FamilyId, [number, number][]> = {
  // Rings that overlap at the corners.
  daisy: [[1, 1], [1, 6], [3, 3], [6, 1], [6, 6], [7, 3]],
  // A diamond round the hive: wherever the light slants in, it runs all the way round.
  tulip: [[1, 4], [4, 7], [7, 4], [4, 1]],
  // A loop of six with three irises the light can come down to: from each it runs all the way round.
  iris: [[0, 1], [0, 4], [3, 4], [3, 7], [8, 7], [8, 1]],
  // Roses near the west edge, their petals blowing east over the garden.
  rose: [[0, 0], [2, 1], [4, 0], [6, 2], [8, 0]],
  // Lilies with room round them, their ripples meeting.
  lily: [[2, 2], [2, 6], [6, 2], [6, 6]],
  // A tune from east to west: a C major chord, a climb to the high C, down again, and the chord to end on.
  bell: [[8, 8], [6, 8], [4, 8], [6, 7], [4, 6], [1, 5], [2, 4], [3, 3], [4, 2], [8, 0], [6, 0], [4, 0], [1, 0]],
}

/** A showcase garden for a family's power, or none if `name` is no family. */
export function showcase(name: string): Garden | null {
  const shown = FAMILIES.find((f) => f.id === name)?.id
  if (!shown) return null
  const filler: FamilyId = shown === 'daisy' ? 'tulip' : 'daisy'
  const s = newGarden()
  // The grand garden, each family at its finest kind, so its power comes round often.
  const ranks: Ranks = { pollen: 1, buds: 1, land: 3 }
  for (const f of FAMILIES) ranks[`kind-${f.id}`] = speciesIn(f.id).length - 1
  s.ranks = ranks
  const finest = (f: FamilyId): SpeciesId => speciesIn(f).at(-1)!.id
  for (let at = 0; at < SIDE * SIDE; at++) if (at !== 40) s.plots[at] = sprout(finest(filler), 1)
  for (const [r, c] of LAYOUTS[shown]) s.plots[r * SIDE + c] = sprout(finest(shown), 1)
  for (const f of FAMILIES) grow(s, f.id)
  // Only the family shown uses its power. Very far off, not never: a save keeps numbers only.
  for (const f of FAMILIES) if (f.id !== shown) s.powers[f.id] = -1e12
  s.codex = [...new Set(s.plots.flatMap((p) => (p ? [p.species] : [])))]
  s.unseen = []
  s.pollens = POLLEN_KINDS.map((k) => k.id)
  s.nextWild = 1e9
  return s
}
