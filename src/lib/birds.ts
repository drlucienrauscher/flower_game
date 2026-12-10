// Birds come to the bird feeder. Which bird comes depends on the mix of seed families in the
// feeder (a seed's species stays hidden until it blooms, but its family is always known). The bird
// eats the seeds and leaves a seed of its own. This is how new families reach the garden, one step
// at a time: daisies feed the jay, who may bring a tulip; tulips feed the blackbird, who may bring a
// rose; roses feed the waxwing, who may bring a lily; lilies feed the parakeet, who may bring
// an orchid. The rarer the seeds fed, the likelier the next flower (feeder.ts); otherwise the bird
// leaves a common seed of what it ate. The rules that use these live in game.ts.

import type { FamilyId, SpeciesId } from './species'

export type BirdId = 'sparrow' | 'jay' | 'blackbird' | 'waxwing' | 'parakeet'

export interface Bird {
  id: BirdId
  name: string
  /** Seeds of each family the feeder must hold, exactly; null for the sparrow, who eats any other mix. */
  mix: Partial<Record<FamilyId, number>> | null
  /** The next flower it may bring, picked at random. */
  leaves: SpeciesId[]
  /**
   * What it leaves when it doesn't bring the next flower: a common seed of what it ate. Missing for
   * the sparrow, who always leaves its daisy.
   */
  otherwise?: SpeciesId[]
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
    id: 'jay', name: 'Jay', mix: { daisy: 3 }, leaves: ['red-tulip', 'yellow-tulip'], otherwise: ['common-daisy'],
    lore: 'A jay buries what it cannot eat, and forgets some of it: tulip bulbs dug up in far-off hills. The finer the daisies, the farther it flies for them.',
    clue: 'A flash of blue that hoards and hides\ncomes for eyes, and nothing besides.',
  },
  {
    id: 'blackbird', name: 'Blackbird', mix: { tulip: 3 }, leaves: ['dog-rose'], otherwise: ['red-tulip', 'yellow-tulip'],
    lore: 'Blackbirds feast on rose hips in the hedgerows and drop the seeds wherever they sing next.',
    clue: 'Three painted cups, and nothing more,\nwill call the hedgerow\'s singer to your door.',
  },
  {
    id: 'waxwing', name: 'Waxwing', mix: { rose: 3 }, leaves: ['madonna-lily', 'tiger-lily'], otherwise: ['dog-rose'],
    lore: 'Waxwings sweep in from the far north in hungry flocks some winters, strip the rose hips and move on.',
    clue: 'Three thorny hips, and in it flies:\na crested stranger from northern skies.',
  },
  {
    id: 'parakeet', name: 'Ring-necked Parakeet', mix: { lily: 3 }, leaves: ['moth-orchid', 'bee-orchid'], otherwise: ['madonna-lily', 'tiger-lily'],
    lore: 'Escaped from cages and hothouses, its flocks now screech over city parks, far from the tropics.',
    clue: 'Three pure trumpets bring, with a screech,\na green escapee from a tropical beach.',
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
