// Blooms are named species grouped in families. Each family carries a theme from real flower lore,
// and the theme sets how the family plays. New species come two ways:
// - hybrids: crossing two particular species may give a third (HYBRIDS);
// - sports: a growing flower may turn into a variety when it blooms, depending on what happened
//   around it while it grew (each species' `sports`).
// Everything here is plain data and pure functions; randomness is injected.

export type Rng = () => number

export type FamilyId = 'daisy' | 'tulip' | 'rose'

export interface Family {
  id: FamilyId
  name: string
  /** One member, for labels like "Daisy sprout". */
  one: string
  /** The idea the family stands for. */
  theme: string
  /** What makes the family play differently, for players. */
  mechanic: string
}

export const FAMILIES: Family[] = [
  {
    id: 'daisy',
    name: 'Daisies',
    one: 'Daisy',
    theme: 'Beginnings',
    mechanic: 'Cheap and quick. A grown daisy now and then seeds a Common Daisy into an empty patch beside it.',
  },
  {
    id: 'tulip',
    name: 'Tulips',
    one: 'Tulip',
    theme: 'Greed',
    mechanic: 'Tulip prices follow the tulip market, which rises and crashes. Sell at the top.',
  },
  {
    id: 'rose',
    name: 'Roses',
    one: 'Rose',
    theme: 'Love and thorns',
    mechanic: 'Valuable but slow. Thorns: other flowers growing beside a grown rose grow 25% slower.',
  },
]

export type SpeciesId =
  | 'common-daisy' | 'oxeye-daisy' | 'golden-marguerite' | 'gerbera' | 'shasta-daisy'
  | 'red-tulip' | 'yellow-tulip' | 'parrot-tulip' | 'rembrandt-tulip' | 'semper-augustus'
  | 'dog-rose' | 'red-rose' | 'white-rose' | 'tudor-rose' | 'black-baccara' | 'blue-rose'

export type Tier = 1 | 2 | 3 | 4 | 5

/** What must be true around a growing flower, at the moment it blooms, for a sport to happen. */
export type Condition =
  /** At least `min` flowers of `family` (growing or grown) right beside it. */
  | { kind: 'crowd'; family: FamilyId; min: number }
  /** No flower at all right beside it. */
  | { kind: 'alone' }
  /** It was watered at least once while growing. */
  | { kind: 'watered' }
  /** A grown flower of one of these families or species stands right beside it. */
  | { kind: 'beside'; families?: FamilyId[]; species?: SpeciesId[] }
  /** Pure luck. */
  | { kind: 'luck' }

export interface Sport {
  to: SpeciesId
  when: Condition
  /** Chance it happens when the condition holds (before skills). */
  chance: number
}

export interface Species {
  id: SpeciesId
  family: FamilyId
  name: string
  tier: Tier
  /** One line of lore for the codex. */
  lore: string
  /** A nudge shown in the codex before the species is found. */
  clue: string
  /** Checked in order when the flower blooms; the first that happens wins. */
  sports?: Sport[]
}

export const SPECIES: Species[] = [
  // Daisies: beginnings.
  {
    id: 'common-daisy', family: 'daisy', name: 'Common Daisy', tier: 1,
    lore: 'The "day\'s eye": it opens at dawn and closes at dusk.',
    clue: 'Grows wild.',
    sports: [
      { to: 'gerbera', when: { kind: 'watered' }, chance: 0.25 },
      { to: 'oxeye-daisy', when: { kind: 'crowd', family: 'daisy', min: 3 }, chance: 0.35 },
      { to: 'golden-marguerite', when: { kind: 'alone' }, chance: 0.35 },
    ],
  },
  {
    id: 'oxeye-daisy', family: 'daisy', name: 'Oxeye Daisy', tier: 2,
    lore: 'A meadow weed that crowds out everything else.',
    clue: 'Daisies that grow up in a crowd.',
  },
  {
    id: 'golden-marguerite', family: 'daisy', name: 'Golden Marguerite', tier: 2,
    lore: 'A loner of dry, sunny slopes.',
    clue: 'A daisy that grows up all alone.',
  },
  {
    id: 'gerbera', family: 'daisy', name: 'Gerbera', tier: 3,
    lore: 'The pampered daisy of flower shops.',
    clue: 'A daisy that was looked after while it grew.',
  },
  {
    id: 'shasta-daisy', family: 'daisy', name: 'Shasta Daisy', tier: 4,
    lore: 'Luther Burbank spent years crossing wild daisies to breed it.',
    clue: 'Cross the crowded daisy with the lonely one.',
  },
  // Tulips: greed.
  {
    id: 'red-tulip', family: 'tulip', name: 'Red Tulip', tier: 1,
    lore: 'A declaration of love, and the first bulb of every speculator.',
    clue: 'Grows wild.',
    sports: [
      { to: 'rembrandt-tulip', when: { kind: 'beside', species: ['rembrandt-tulip', 'semper-augustus'] }, chance: 0.5 },
      { to: 'rembrandt-tulip', when: { kind: 'luck' }, chance: 0.04 },
    ],
  },
  {
    id: 'yellow-tulip', family: 'tulip', name: 'Yellow Tulip', tier: 1,
    lore: 'Sunshine in a cup.',
    clue: 'Grows wild.',
    sports: [
      { to: 'rembrandt-tulip', when: { kind: 'beside', species: ['rembrandt-tulip', 'semper-augustus'] }, chance: 0.5 },
      { to: 'rembrandt-tulip', when: { kind: 'luck' }, chance: 0.04 },
    ],
  },
  {
    id: 'parrot-tulip', family: 'tulip', name: 'Parrot Tulip', tier: 2,
    lore: 'Frilled and flamed like a parrot\'s feathers.',
    clue: 'Cross the two wild tulips.',
    sports: [
      { to: 'rembrandt-tulip', when: { kind: 'beside', species: ['rembrandt-tulip', 'semper-augustus'] }, chance: 0.5 },
      { to: 'rembrandt-tulip', when: { kind: 'luck' }, chance: 0.04 },
    ],
  },
  {
    id: 'rembrandt-tulip', family: 'tulip', name: 'Rembrandt Tulip', tier: 3,
    lore: 'Its flames came from a virus, and the virus spreads.',
    clue: 'Now and then a tulip "breaks". Once one has, its neighbours catch it.',
  },
  {
    id: 'semper-augustus', family: 'tulip', name: 'Semper Augustus', tier: 5,
    lore: 'In 1637 one bulb was worth a canal house in Amsterdam.',
    clue: 'A broken tulip crossed with a red one, bred while the market is at its peak.',
  },
  // Roses: love and thorns.
  {
    id: 'dog-rose', family: 'rose', name: 'Dog Rose', tier: 1,
    lore: 'The wild rose of hedgerows, simple and thorny.',
    clue: 'Grows wild.',
    sports: [
      { to: 'red-rose', when: { kind: 'beside', families: ['rose'] }, chance: 0.35 },
      { to: 'white-rose', when: { kind: 'beside', families: ['daisy'] }, chance: 0.35 },
    ],
  },
  {
    id: 'red-rose', family: 'rose', name: 'Red Rose', tier: 2,
    lore: 'Love. And the emblem of the House of Lancaster.',
    clue: 'A wild rose that grows up beside another rose.',
  },
  {
    id: 'white-rose', family: 'rose', name: 'White Rose', tier: 2,
    lore: 'Innocence. And the emblem of the House of York.',
    clue: 'A wild rose that grows up beside an innocent daisy.',
  },
  {
    id: 'tudor-rose', family: 'rose', name: 'Tudor Rose', tier: 3,
    lore: 'Lancaster and York joined: the end of the Wars of the Roses.',
    clue: 'Unite the red and the white.',
  },
  {
    id: 'black-baccara', family: 'rose', name: 'Black Baccara', tier: 4,
    lore: 'A red so deep it looks black.',
    clue: 'Keep deepening the red.',
  },
  {
    id: 'blue-rose', family: 'rose', name: 'Blue Rose', tier: 5,
    lore: 'Roses cannot make blue. It stands for the impossible.',
    clue: 'The impossible. Some say it takes the darkest rose and the united one.',
  },
]

const BY_ID = new Map(SPECIES.map((s) => [s.id, s]))

export const species = (id: SpeciesId): Species => BY_ID.get(id)!
export const family = (id: FamilyId): Family => FAMILIES.find((f) => f.id === id)!
export const familyOf = (id: SpeciesId): FamilyId => species(id).family
export const speciesIn = (f: FamilyId): Species[] => SPECIES.filter((s) => s.family === f)

/** Species that grow wild: the starting seeds and the free unknown seed are these. */
export const WILD_SPECIES: SpeciesId[] = ['common-daisy', 'red-tulip', 'yellow-tulip', 'dog-rose']

/** Something a hybrid needs beyond its two parents. */
export type HybridNeed = 'market-peak'

export interface Hybrid {
  a: SpeciesId
  b: SpeciesId
  result: SpeciesId
  /** Chance the cross gives the hybrid (before skills). */
  chance: number
  needs?: HybridNeed
}

/** Crosses that may give a new species. Order of a/b does not matter; a may equal b. */
export const HYBRIDS: Hybrid[] = [
  { a: 'oxeye-daisy', b: 'golden-marguerite', result: 'shasta-daisy', chance: 0.25 },
  { a: 'red-tulip', b: 'yellow-tulip', result: 'parrot-tulip', chance: 0.4 },
  { a: 'rembrandt-tulip', b: 'red-tulip', result: 'semper-augustus', chance: 0.1, needs: 'market-peak' },
  { a: 'red-rose', b: 'white-rose', result: 'tudor-rose', chance: 0.25 },
  { a: 'red-rose', b: 'red-rose', result: 'black-baccara', chance: 0.15 },
  { a: 'tudor-rose', b: 'black-baccara', result: 'blue-rose', chance: 0.04 },
]

export function findHybrid(x: SpeciesId, y: SpeciesId): Hybrid | undefined {
  return HYBRIDS.find((h) => (h.a === x && h.b === y) || (h.a === y && h.b === x))
}

/** What breeding needs to know about the world beyond the parents. */
export interface BreedContext {
  /** Multiplies every hybrid chance (skills). */
  hybridMult: number
  /** Hybrid needs that are met right now. */
  met: HybridNeed[]
}

/**
 * The species of a seed from two parents: their hybrid if they have one, the conditions are met
 * and the roll succeeds; otherwise one of the parents' species at random.
 */
export function breed(a: SpeciesId, b: SpeciesId, ctx: BreedContext, rng: Rng = Math.random): SpeciesId {
  const h = findHybrid(a, b)
  if (h && (!h.needs || ctx.met.includes(h.needs)) && rng() < Math.min(1, h.chance * ctx.hybridMult)) return h.result
  return rng() < 0.5 ? a : b
}

/** What stands around a flower when it blooms. */
export interface Surroundings {
  /** Flowers right beside it (growing or grown). */
  neighbors: { species: SpeciesId; grown: boolean }[]
  watered: boolean
}

export function conditionHolds(c: Condition, s: Surroundings): boolean {
  switch (c.kind) {
    case 'crowd':
      return s.neighbors.filter((n) => familyOf(n.species) === c.family).length >= c.min
    case 'alone':
      return s.neighbors.length === 0
    case 'watered':
      return s.watered
    case 'beside':
      return s.neighbors.some(
        (n) => n.grown && (c.families?.includes(familyOf(n.species)) || c.species?.includes(n.species)),
      )
    case 'luck':
      return true
  }
}

/** The species a flower blooms as: the first of its sports whose condition holds and roll succeeds. */
export function bloomAs(id: SpeciesId, s: Surroundings, sportMult: number, rng: Rng = Math.random): SpeciesId {
  for (const sport of species(id).sports ?? []) {
    if (conditionHolds(sport.when, s) && rng() < Math.min(1, sport.chance * sportMult)) return sport.to
  }
  return id
}
