// Every flower in the game: seven families of four, each with one simple wish about where it stands (see
// `bonuses` in garden.ts). They are found in this order within a family, and each is worth more than the last.

export type FamilyId = 'daisy' | 'tulip' | 'rose' | 'lily' | 'bell' | 'iris' | 'orchid'
export type Tier = 1 | 2 | 3 | 4 | 5

export interface Family {
  id: FamilyId
  name: string
  /** Its power: a name, and one line on what it does. */
  like: string
  likes: string
}

export const FAMILIES: Family[] = [
  { id: 'daisy', name: 'Daisies', like: 'Sun rings', likes: 'Now and then sends out a ring of sunlight that wakes the 8 flowers round it' },
  { id: 'tulip', name: 'Tulips', like: 'Slanting light', likes: 'Now and then sends rays of light out along the four diagonals, waking the flowers they cross' },
  { id: 'rose', name: 'Roses', like: 'Petal wind', likes: 'Now and then its petals blow east, waking the 3 flowers they pass' },
  { id: 'lily', name: 'Lilies', like: 'Streams', likes: 'Now and then a stream runs to the nearest lily, waking the flowers on its way' },
  { id: 'bell', name: 'Bells', like: 'Chimes', likes: 'A song plays the columns with bells from east to west: each column rings one chord, set by its lowest bell, and wakes the column' },
  { id: 'iris', name: 'Irises', like: 'Sunbeams', likes: 'Now and then sends rays of light up, down, left and right, waking the flowers they cross' },
  { id: 'orchid', name: 'Orchids', like: 'Wandering', likes: 'Now and then a spark wanders off it, a patch at a time, waking the flowers it passes; the flower where it stops uses its power' },
]

const LIST = [
  { id: 'common-daisy', family: 'daisy', name: 'Common Daisy', tier: 1,
    lore: 'The "day\'s eye": it opens at dawn and closes at dusk.' },
  { id: 'gerbera', family: 'daisy', name: 'Gerbera', tier: 2,
    lore: 'Look closer: it is not one flower but hundreds, woven together into a single blazing sun.' },
  { id: 'blue-daisy', family: 'daisy', name: 'Blue Daisy', tier: 3,
    lore: 'True blue is among the rarest colours a flower can wear. This one wears it like a piece of the African sky.' },
  { id: 'crown-daisy', family: 'daisy', name: 'Crown Daisy', tier: 5,
    lore: '"The golden flower of crowns": that is what its old name means. Every spring it sets the hills of Greece ablaze with gold.' },
  { id: 'red-tulip', family: 'tulip', name: 'Red Tulip', tier: 1,
    lore: 'Persian legend says it sprang from the blood of Farhad, who died for love of Shirin.' },
  { id: 'bizarre-tulip', family: 'tulip', name: 'Bizarre Tulip', tier: 2,
    lore: 'Molten gold, streaked with dark fire. The Dutch called them "bizarden", and paid fortunes for them.' },
  { id: 'viceroy-tulip', family: 'tulip', name: 'Viceroy', tier: 4,
    lore: 'White silk, flamed with violet. In 1637 a single bulb cost more than a master craftsman earned in ten years.' },
  { id: 'semper-augustus', family: 'tulip', name: 'Semper Augustus', tier: 5,
    lore: '"Forever majestic": the most coveted tulip that ever bloomed. One bulb could buy a grand house on an Amsterdam canal, and today not one is left.' },
  { id: 'dog-rose', family: 'rose', name: 'Dog Rose', tier: 1,
    lore: 'One of them has climbed the wall of Hildesheim Cathedral for centuries. In 1945 bombs burned it to the ground, and from the ashes it grew and bloomed again.' },
  { id: 'red-rose', family: 'rose', name: 'Red Rose', tier: 2,
    lore: 'The Greeks told that all roses were white, until Aphrodite ran barefoot through the thorns to her dying love, and her blood turned them red for ever.' },
  { id: 'black-baccara', family: 'rose', name: 'Black Baccara', tier: 4,
    lore: 'No rose is truly black, but this one comes closest: petals like velvet, so deep a red that they swallow the light.' },
  { id: 'blue-rose', family: 'rose', name: 'Blue Rose', tier: 5,
    lore: 'No rose on Earth carries blue in its blood. For centuries poets sent their heroes to the ends of the world to find one, and none ever came back with it.' },
  { id: 'madonna-lily', family: 'lily', name: 'Madonna Lily', tier: 1,
    lore: 'Painted white on palace walls in Crete more than 3,500 years ago, and placed in the hands of angels ever since. A single stem can fill a whole summer night with its scent.' },
  { id: 'tiger-lily', family: 'lily', name: 'Tiger Lily', tier: 2,
    lore: 'Petals of burning orange, splashed with night and curled right back on themselves. It stands as tall as a person and strings shining black pearls along its stem, each one a new lily.' },
  { id: 'stargazer-lily', family: 'lily', name: 'Stargazer Lily', tier: 3,
    lore: 'Its ancestors hung their heads towards the ground. This one looked up: a crimson star edged in white, opening straight into the sky, with a scent that fills a house.' },
  { id: 'regal-lily', family: 'lily', name: 'Regal Lily', tier: 4,
    lore: 'Hidden in a single wild river gorge in China, where it turned whole cliffs into gardens of white and gold. A landslide crushed its finder\'s leg, and still the bulbs came home.' },
  { id: 'snowdrop', family: 'bell', name: 'Snowdrop', tier: 1,
    lore: 'It drives its leaves through frozen ground like spears, with an antifreeze of its own in its veins. Flattened by a night of ice, it lifts its white bell again in the morning sun.' },
  { id: 'bluebell', family: 'bell', name: 'Bluebell', tier: 2,
    lore: 'For a few weeks in spring, whole ancient forests turn into a violet-blue sea. Archers once used the glue from its bulbs to fix the feathers to their arrows.' },
  { id: 'foxglove', family: 'bell', name: 'Foxglove', tier: 3,
    lore: 'A spire of crimson bells taller than a person, each one freckled like a runway to guide the bees in. Its poison can stop a heart; in the right dose it has kept countless hearts beating.' },
  { id: 'crown-imperial', family: 'bell', name: 'Crown Imperial', tier: 5,
    lore: 'A ring of burning bells beneath a crown of leaves, carried from the mountains of Persia to the gardens of emperors. Inside every bell hang great shining tears of nectar.' },
  { id: 'yellow-flag', family: 'iris', name: 'Yellow Flag', tier: 1,
    lore: 'Gold sails along the water. They say King Clovis, trapped against a river by a greater army, saw yellow flags blooming far out from the bank, knew the water ran shallow there, and led his men across; the golden flower on the shields of France may be this one.' },
  { id: 'japanese-iris', family: 'iris', name: 'Japanese Iris', tier: 2,
    lore: 'Blooms as broad as a dinner plate, spread flat on the air like silk on still water. One samurai, Matsudaira Shōō, gave sixty years of his life to them and left behind hundreds of kinds the world had never seen.' },
  { id: 'peacock-iris', family: 'iris', name: 'Peacock Iris', tier: 3,
    lore: 'Every petal carries a peacock\'s eye, a blue that shifts to green as you move. It grows wild only at the very tip of Africa, on the last scraps of flowering veld below the mountains of the Cape.' },
  { id: 'spanish-iris', family: 'iris', name: 'Spanish Iris', tier: 5,
    lore: 'Blue as the strait and gold as the sand, it burns on the sun-scorched hills of Andalusia. Every Dutch iris in the world carries its blood: blooms by the million, born of one wild flower.' },
  { id: 'moth-orchid', family: 'orchid', name: 'Moth Orchid', tier: 1,
    lore: 'In 1825 a botanist on an island off Java saw a swarm of white moths resting in the trees, and wondered why they never flew. They were flowers.' },
  { id: 'bee-orchid', family: 'orchid', name: 'Bee Orchid', tier: 2,
    lore: 'It wears the velvet, the wings and the very scent of a female bee. Males fall for it so hard that they fly off dusted in its pollen, straight to the next one.' },
  { id: 'flying-duck-orchid', family: 'orchid', name: 'Flying Duck Orchid', tier: 4,
    lore: 'A duck in full flight, no longer than a fingertip. When a male sawfly lands on it, the head snaps down and holds him fast, until he wears its pollen.' },
  { id: 'ghost-orchid', family: 'orchid', name: 'Ghost Orchid', tier: 5,
    lore: 'No leaves, hardly a stem: only a white shape dancing in the dark of Florida\'s swamps. Men have waded past alligators and stood before judges to hold one.' },
] as const satisfies readonly { id: string; family: FamilyId; name: string; tier: Tier; lore: string }[]

export type SpeciesId = (typeof LIST)[number]['id']

export interface Species {
  id: SpeciesId
  family: FamilyId
  name: string
  tier: Tier
  lore: string
}

export const SPECIES: readonly Species[] = LIST

const BY_ID = new Map(SPECIES.map((s, i) => [s.id, { ...s, index: i }]))
export const species = (id: SpeciesId) => BY_ID.get(id)!
export const familyOf = (id: SpeciesId): FamilyId => species(id).family
export const family = (id: FamilyId): Family => FAMILIES.find((f) => f.id === id)!
export const speciesIn = (f: FamilyId): Species[] => SPECIES.filter((s) => s.family === f)

/** Which kind of its family brings the family's power: the third. The first two have none. */
export const POWER_KIND = 2
export const hasPower = (id: SpeciesId) => speciesIn(familyOf(id)).findIndex((x) => x.id === id) >= POWER_KIND
