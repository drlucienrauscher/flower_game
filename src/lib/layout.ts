// How the garden lays itself out: where each family likes to stand, so that its power does the most.
import { SIDE } from './garden'
import type { FamilyId } from './species'

/** The family on each patch, by patch; nothing on a bare one. */
export type Families = (FamilyId | undefined)[]

/** How a bell likes a column with so many others in it: two or three ring a strong chord, a whole column wakes nobody. */
const CHORD = [-0.4, 0.5, 0.6, -0.6, -1.5]

/** How well a patch suits a family, given where the rest of it stands: below nothing where they crowd, above where its power finds room. */
export function suits(now: Families, f: FamilyId, at: number): number {
  const [r, c] = [Math.floor(at / SIDE), at % SIDE]
  const half = (SIDE - 1) / 2
  let [likes, column] = [0, 0]
  now.forEach((g, i) => {
    if (g !== f || i === at) return
    const [dr, dc] = [Math.abs(Math.floor(i / SIDE) - r), Math.abs((i % SIDE) - c)]
    const far = Math.hypot(dr, dc)
    if (f === 'bell') {
      if (!dc) column++
      else if (dc < 2) likes -= 0.15
      return
    }
    if (far < 1.5) likes -= 0.6
    // Rings and sparks overlap, rays run down the same line, petals blow along the same row, streams are too short.
    if ((f === 'daisy' || f === 'orchid') && far < 3) likes -= (3 - far) / 2
    if (f === 'tulip' && dr === dc && far < 4.5) likes -= 0.6
    if (f === 'iris' && (!dr || !dc) && far < 4.5) likes -= 0.6
    if (f === 'rose' && !dr && dc < 5) likes -= 0.8
    if (f === 'lily' && far < 3.2) likes -= (3.2 - far) / 2
  })
  const middle = 1 - Math.hypot(r - half, c - half) / (half * Math.SQRT2)
  if (f === 'bell') likes += CHORD[Math.min(column, CHORD.length - 1)]
  if (f === 'daisy' || f === 'orchid' || f === 'bell') likes += 0.8 * middle
  if (f === 'tulip') likes += 0.5 * middle
  // Petals blow east: the west gives them room.
  if (f === 'rose') likes += 0.8 * ((SIDE - 3 - c) / (SIDE - 3))
  return likes
}
