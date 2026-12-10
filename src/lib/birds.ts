// Birds come to the bird feeder. Which bird comes depends on the mix of seed families in
// the feeder (a seed's species stays hidden until it blooms, but its family is always known). The
// bird eats the seeds and leaves a seed of its own, brought from somewhere else. This is how new
// families reach the garden: daisies feed the jay, the jay's tulips let you feed the blackbird,
// and the blackbird brings roses. The rules that use these live in game.ts.

import type { FamilyId, SpeciesId } from './species'

export type BirdId = 'sparrow' | 'jay' | 'blackbird'

export interface Bird {
  id: BirdId
  name: string
  /** Seeds of each family the feeder must hold, exactly; null for the sparrow, who eats any other mix. */
  mix: Partial<Record<FamilyId, number>> | null
  /** What it may leave, picked at random. */
  leaves: SpeciesId[]
  lore: string
  /** A two-line riddle shown in the codex until it has visited. */
  clue: string
}

/** Seeds the feeder holds; a bird comes once it is full. */
export const FEEDER_SIZE = 3
/** Seconds from a full feeder to a bird's visit. */
export const BIRD_ARRIVAL_SECONDS = 3 * 60

export const BIRDS: Bird[] = [
  {
    id: 'sparrow', name: 'House Sparrow', mix: null, leaves: ['common-daisy'],
    lore: 'Eats whatever is going and always leaves a daisy seed behind.',
    clue: 'It never minds what fills the tray;\nit takes the crumbs and goes its way.',
  },
  {
    id: 'jay', name: 'Jay', mix: { daisy: 3 }, leaves: ['red-tulip', 'yellow-tulip'],
    lore: 'A jay buries what it cannot eat, and forgets some of it: tulip bulbs dug up in far-off hills.',
    clue: 'A flash of blue that hoards and hides\ncomes for eyes, and nothing besides.',
  },
  {
    id: 'blackbird', name: 'Blackbird', mix: { daisy: 2, tulip: 1 }, leaves: ['dog-rose'],
    lore: 'Blackbirds feast on rose hips in the hedgerows and drop the seeds wherever they sing next.',
    clue: 'Two little eyes and a single cup\nwill call the hedgerow\'s singer up.',
  },
]

export const bird = (id: BirdId): Bird => BIRDS.find((b) => b.id === id)!

/** The bird a full feeder brings: the one whose mix matches exactly, else the sparrow. */
export function birdFor(families: FamilyId[]): Bird {
  const count = (f: FamilyId) => families.filter((x) => x === f).length
  const match = BIRDS.find(
    (b) => b.mix && Object.values(b.mix).reduce((a, n) => a + (n ?? 0), 0) === families.length &&
      (Object.entries(b.mix) as [FamilyId, number][]).every(([f, n]) => count(f) === n),
  )
  return match ?? bird('sparrow')
}
