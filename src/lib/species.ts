// Blooms are named species grouped in families. Each family carries a theme from real flower lore,
// and the theme sets how the family plays. New species come two ways:
// - hybrids: crossing two particular species gives a third, always (HYBRIDS); from the lilies on, only with
//   rich pollen, from a flower in a bed;
// - sports: a growing flower turns into a variety when it blooms, always, if the right thing happened
//   around it while it grew (each species' `sports`). A species not yet in the codex always blooms as
//   itself first, so a flower is always met before its varieties. Some sports also need the seed to
//   have been bred from particular parents, so a pure seed can never take them.
// Everything here is plain data and pure functions; randomness is injected.

import { thornTale, woundsAlong, type ThornTale } from './thorns'
import { fillTunes, NOTES_KEPT, type TuneKind, type TuneRow } from './bells'
import type { Colour, LightOn } from './light'

export type Rng = () => number

export type FamilyId = 'daisy' | 'tulip' | 'rose' | 'lily' | 'bell' | 'iris' | 'orchid'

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
    mechanic: 'Where they grow decides what they become: what stands around them, and where on the field.',
  },
  {
    id: 'tulip',
    name: 'Tulips',
    one: 'Tulip',
    theme: 'Greed',
    mechanic: 'Broken tulips: the break flows. Every 30 seconds it passes from a broken tulip to the grown tulips touching it; other flowers and empty patches stop it. Where it starts, how far it travels and where its flames meet decide what the tulips break into. Broken tulips are worth more, but never set seed.',
  },
  {
    id: 'rose',
    name: 'Roses',
    one: 'Rose',
    theme: 'Love and thorns',
    mechanic: 'Roses in bloom fight: each bites the roses beside it, a petal at a time, until one falls. Other flowers beside a rose grow slower and give less pollen.',
  },
  {
    id: 'lily',
    name: 'Lilies',
    one: 'Lily',
    theme: 'Doors',
    mechanic: 'Two lilies of the same kind are one place: a bee that flies into one comes out of the other. Of more than two in bloom, the two oldest are the door.',
  },
  {
    id: 'bell',
    name: 'Bells',
    one: 'Bell',
    theme: 'Music',
    mechanic: 'A bee rings every bell in bloom it flies over, each kind with a note of its own. A bee remembers the last three notes since it left the hive, and a growing bell hears them in order.',
  },
  {
    id: 'iris',
    name: 'Irises',
    one: 'Iris',
    theme: 'Light',
    mechanic: 'A sunbeam falls in from the right, in the row of the Yellow Flag nearest the top right corner. Yellow Flags in bloom bend it, and can be turned.',
  },
  {
    id: 'orchid',
    name: 'Orchids',
    one: 'Orchid',
    theme: 'Obsession',
    mechanic: 'Epiphytes: an orchid sprout only grows while something stands right beside it to cling to: a grown flower of another family or a hive.',
  },
]

export type SpeciesId =
  | 'common-daisy' | 'oxeye-daisy' | 'golden-marguerite' | 'gerbera' | 'painted-daisy' | 'blue-daisy'
  | 'seaside-daisy' | 'shasta-daisy' | 'crown-daisy'
  | 'red-tulip' | 'rembrandt-tulip' | 'zomerschoon' | 'bizarre-tulip' | 'viceroy-tulip' | 'semper-augustus'
  | 'dog-rose' | 'red-rose' | 'white-rose' | 'tudor-rose' | 'black-baccara' | 'blue-rose'
  | 'yellow-flag' | 'blue-flag' | 'bearded-iris' | 'dutch-iris' | 'japanese-iris' | 'black-iris' | 'florentine-iris'
  | 'netted-iris' | 'copper-iris' | 'siberian-iris' | 'mourning-iris' | 'spanish-iris'
  | 'gladwyn-iris' | 'hungarian-iris' | 'peacock-iris'
  | 'snowdrop' | 'harebell' | 'bluebell' | 'snakes-head' | 'foxglove' | 'crown-imperial' | 'canterbury-bells'
  | 'madonna-lily' | 'tiger-lily' | 'stargazer-lily' | 'easter-lily' | 'regal-lily' | 'golden-rayed-lily'
  | 'moth-orchid' | 'bee-orchid' | 'ladys-slipper' | 'vanilla-orchid' | 'darwins-orchid' | 'ghost-orchid'

export type Tier = 1 | 2 | 3 | 4 | 5

/** What must be true around a growing flower, at the moment it blooms, for a sport to happen. */
export type Condition =
  /** At least `min` flowers of `family`, or of these species, (growing or grown) right beside it. */
  | { kind: 'crowd'; family?: FamilyId; species?: SpeciesId[]; min: number }
  /** No flower at all right beside it. */
  | { kind: 'alone' }
  /** A bee with Tending bees visited it at least once while it grew. */
  | { kind: 'tended' }
  /** A grown flower of one of these families or species stands right beside it. */
  | { kind: 'beside'; families?: FamilyId[]; species?: SpeciesId[] }
  /** This species on two opposite sides (above and below, or left and right), nothing on the other two. */
  | { kind: 'between'; species: SpeciesId }
  /** One flower of each of these species right beside it, in any order, and nothing else. */
  | { kind: 'ring'; species: SpeciesId[] }
  /** In a corner of the field, with no other flower in that corner: the 3x3 patches there are empty. */
  | { kind: 'corner' }
  /** In the top row, on top of a column of this family's flowers reaching down to the bottom edge. */
  | { kind: 'sky'; family: FamilyId }
  /** Next to an edge of the field that is this species along its whole length. */
  | { kind: 'shore'; species: SpeciesId }
  /** The peak of a mountain of `species`: 3 on the patches below it, 5 below those, and the sky, a `sky` flower, on either side. */
  | { kind: 'mountain'; species: SpeciesId; sky: SpeciesId }
  /** One of each of these species on the 8 patches around it, corners too, in any order. */
  | { kind: 'surrounded'; species: SpeciesId[] }
  /** Any light falls on it. */
  | { kind: 'light' }
  /** One beam falls on it with all of these colours in it: colours spread over several beams do not count. */
  | { kind: 'beam'; colours: Colour[] }
  /**
   * Two beams cross on it, at right angles: one has all of the first colours and the other all of the
   * second. No colours means white. Beams meeting from opposite sides do not cross: that is `facing`.
   */
  | { kind: 'cross'; beams: [Colour[], Colour[]] }
  /** Beams meet on it from two opposite sides, each with all of these colours. No colours means white. */
  | { kind: 'facing'; colours: Colour[] }
  /** For each of these colours, a bee of its own visits it wearing that colour and no other (see beeColours). */
  | { kind: 'bees'; colours: Colour[] }
  /**
   * How bees fly to it through lilies, each in a single flight from home and back:
   * door: straight out of a lily; straight: without ever turning; corners: it stands in a corner and
   * the same bee visits the opposite one; court: four bees from its four sides, each out of a lily of
   * another kind; tour: after visiting all four corners.
   */
  | { kind: 'flight'; how: 'door' | 'straight' | 'corners' | 'court' | 'tour' }
  /**
   * The tunes bees bring it: all the bells each carries as it arrives, in order (a bee remembers its last three). echo: one note
   * twice; the others are of the same two or three bells of different kinds, each tune brought by a
   * bee of its own (see TUNES).
   */
  | { kind: 'tune'; how: TuneKind }
  /** How a bee fares among the roses' thorns on its way to it (see thornTale). */
  | { kind: 'thorns'; how: ThornTale }

export interface Sport {
  to: SpeciesId
  when: Condition
  /**
   * Only a flower grown from a seed bred from these two species (in either order) can sport this
   * way; a pure seed (from a bird) never does.
   */
  bred?: [SpeciesId, SpeciesId]
}

export interface Species {
  id: SpeciesId
  family: FamilyId
  name: string
  tier: Tier
  /** One line of lore for the codex. */
  lore: string
  /** A two-line riddle shown in the codex before the species is found. */
  clue: string
  /** Checked in order when the flower blooms; the first that happens wins. */
  sports?: Sport[]
}

export const SPECIES: Species[] = [
  // Daisies: beginnings.
  {
    id: 'common-daisy', family: 'daisy', name: 'Common Daisy', tier: 1,
    lore: 'The "day\'s eye": it opens at dawn and closes at dusk.',
    clue: 'No coin is asked to bring it home:\nthe humblest eye, the meadow\'s own.',
    // Daisies are a chain, each from two of the one before, each about which sides are filled.
    sports: [
      // All four sides: a seed bred from two Common Daisies, ringed by Common Daisies.
      { to: 'oxeye-daisy', when: { kind: 'crowd', species: ['common-daisy'], min: 4 }, bred: ['common-daisy', 'common-daisy'] },
      // The knighting: any Common Daisy, ringed on all 8 patches by one of each daisy before the crown.
      {
        to: 'crown-daisy',
        when: { kind: 'surrounded', species: ['common-daisy', 'oxeye-daisy', 'golden-marguerite', 'gerbera', 'painted-daisy', 'blue-daisy', 'seaside-daisy', 'shasta-daisy'] },
      },
    ],
  },
  {
    id: 'oxeye-daisy', family: 'daisy', name: 'Oxeye Daisy', tier: 2,
    lore: 'A single plant can cast 26,000 seeds, enough to turn a whole meadow as white as snow.',
    clue: 'A child of two sisters, hemmed in by four:\nthe little eye opens wider than before.',
    // A loner: a seed bred from two Oxeyes, in a corner of the field with no other flower within two patches.
    sports: [{ to: 'golden-marguerite', when: { kind: 'corner' }, bred: ['oxeye-daisy', 'oxeye-daisy'] }],
  },
  {
    id: 'golden-marguerite', family: 'daisy', name: 'Golden Marguerite', tier: 2,
    lore: 'Its gold is real enough to keep: for centuries dyers drew it from the petals to colour the carpets of Anatolia.',
    clue: 'In the garden\'s far nook, none near nor next to near,\nthe loner drinks the sun till its gold shines clear.',
    // Which sides: a seed bred from two Golden Marguerites, between two of them, the other sides open.
    sports: [{ to: 'gerbera', when: { kind: 'between', species: 'golden-marguerite' }, bred: ['golden-marguerite', 'golden-marguerite'] }],
  },
  {
    id: 'gerbera', family: 'daisy', name: 'Gerbera', tier: 3,
    lore: 'Look closer: it is not one flower but hundreds, woven together into a single blazing sun.',
    clue: 'Two suns at its shoulders, and nothing more:\nthe pampered bloom the flower shops adore.',
    // A palette: a seed bred from two Gerberas, with a different earlier daisy on each of its sides.
    sports: [{ to: 'painted-daisy', when: { kind: 'ring', species: ['common-daisy', 'oxeye-daisy', 'golden-marguerite', 'gerbera'] }, bred: ['gerbera', 'gerbera'] }],
  },
  {
    id: 'painted-daisy', family: 'daisy', name: 'Painted Daisy', tier: 3,
    lore: 'Wild on the high slopes of the Caucasus, it burns crimson, rose and white round a heart of gold.',
    clue: 'Every colour of its kin, one on each side:\nwith the palette laid round it, the painter\'s flower opens wide.',
    // Reaching for the sky: a seed bred from two Painted Daisies, atop a column of daisies from the bottom edge.
    sports: [{ to: 'blue-daisy', when: { kind: 'sky', family: 'daisy' }, bred: ['painted-daisy', 'painted-daisy'] }],
  },
  {
    id: 'blue-daisy', family: 'daisy', name: 'Blue Daisy', tier: 3,
    lore: 'True blue is among the rarest colours a flower can wear. This one wears it like a piece of the African sky.',
    clue: 'Raised on its kin from the dirt to the sky,\nit sits at the top and drinks the blue going by.',
    // The sea: a seed bred from two Blue Daisies, on the shore of a field edge that is all Blue Daisies.
    sports: [{ to: 'seaside-daisy', when: { kind: 'shore', species: 'blue-daisy' }, bred: ['blue-daisy', 'blue-daisy'] }],
  },
  {
    id: 'seaside-daisy', family: 'daisy', name: 'Seaside Daisy', tier: 4,
    lore: 'Where the Pacific breaks against the cliffs of California, it holds on to bare rock and blooms in the teeth of the wind.',
    clue: 'Where one whole edge of the field runs blue as the sea,\non the shore, in the salt wind, it grows wild and free.',
    // A mountain: a seed bred from two Seaside Daisies, at the peak of a mountain of Seaside Daisies, with the blue sky
    // (a Blue Daisy) on either side.
    sports: [{ to: 'shasta-daisy', when: { kind: 'mountain', species: 'seaside-daisy', sky: 'blue-daisy' }, bred: ['seaside-daisy', 'seaside-daisy'] }],
  },
  {
    id: 'shasta-daisy', family: 'daisy', name: 'Shasta Daisy', tier: 4,
    lore: 'Seventeen years in the making, and named for a sleeping volcano: its petals are as white as the snow on Mount Shasta.',
    clue: 'Bred of the shore, it climbs a mountain of its parents\' kind,\nand with blue sky on either side leaves the salt wind behind.',
  },
  {
    id: 'crown-daisy', family: 'daisy', name: 'Crown Daisy', tier: 5,
    lore: '"The golden flower of crowns": that is what its old name means. Every spring it sets the hills of Greece ablaze with gold.',
    clue: 'When all eight of its line kneel round the humblest one,\nthe commoner rises, crowned in the sun.',
  },
  // Tulips: greed. Every tulip after the first comes from the break: how it starts, travels and meets.
  {
    id: 'red-tulip', family: 'tulip', name: 'Red Tulip', tier: 1,
    lore: 'Persian legend says it sprang from the blood of Farhad, who died for love of Shirin.',
    clue: 'Never sown in this garden\'s soil:\na forgetful thief brings it, not your toil.',
    // Greed: a tulip that blooms hemmed in by tulips on every side breaks (the first break).
    sports: [{ to: 'rembrandt-tulip', when: { kind: 'crowd', family: 'tulip', min: 4 } }],
  },
  {
    id: 'rembrandt-tulip', family: 'tulip', name: 'Rembrandt Tulip', tier: 2,
    lore: 'Crimson flames on cream silk. No two ever broke alike, and for three hundred years nobody knew why.',
    clue: 'Hemmed in by its kin on every side,\nthe greedy cup breaks, and its flames spread wide.',
  },
  // The rest only ever come from the flowing break (game.ts, spreadBreaks).
  {
    id: 'zomerschoon', family: 'tulip', name: 'Zomerschoon', tier: 2,
    lore: '"Summer beauty": rose flames on white. Grown since 1620, and a few bulbs of it still flower today.',
    clue: 'Where two roads of flame come to one cup,\nthe summer-fair one is what they light up.',
  },
  {
    id: 'bizarre-tulip', family: 'tulip', name: 'Bizarre Tulip', tier: 3,
    lore: 'Molten gold, streaked with dark fire. The Dutch called them "bizarden", and paid fortunes for them.',
    clue: 'The flame that wandered long through the bed\nsettles strange and golden, streaked with red.',
  },
  {
    id: 'viceroy-tulip', family: 'tulip', name: 'Viceroy', tier: 4,
    lore: 'White silk, flamed with violet. In 1637 a single bulb cost more than a master craftsman earned in ten years.',
    clue: 'Red fire and gold fire on one cup laid:\na viceroy\'s price for the violet they made.',
  },
  {
    id: 'semper-augustus', family: 'tulip', name: 'Semper Augustus', tier: 5,
    lore: '"Forever majestic": the most coveted tulip that ever bloomed. One bulb could buy a grand house on an Amsterdam canal, and today not one is left.',
    clue: 'Once broken, it fetched a viceroy\'s price;\nthen a stranger\'s fire came, and it burned twice.',
  },
  // Roses: love and thorns. Every rose after the first comes out of a fight (game.ts, fightRoses).
  {
    id: 'dog-rose', family: 'rose', name: 'Dog Rose', tier: 1,
    lore: 'One of them has climbed the wall of Hildesheim Cathedral for centuries. In 1945 bombs burned it to the ground, and from the ashes it grew and bloomed again.',
    clue: 'It waits for the last of the fires to burn low:\nthe hedgerow\'s wild child, with its thorns in a row.',
    sports: [{ to: 'red-rose', when: { kind: 'thorns', how: 'blood' }, bred: ['dog-rose', 'dog-rose'] }],
  },
  {
    id: 'red-rose', family: 'rose', name: 'Red Rose', tier: 2,
    lore: 'The Greeks told that all roses were white, until Aphrodite ran barefoot through the thorns to her dying love, and her blood turned them red for ever.',
    clue: 'All roses were pale, till on one summer\'s day\na drop of red blood fell from wings on their way.',
    sports: [{ to: 'white-rose', when: { kind: 'thorns', how: 'pale' }, bred: ['red-rose', 'red-rose'] }, { to: 'tudor-rose', when: { kind: 'thorns', how: 'mended' }, bred: ['red-rose', 'white-rose'] }],
  },
  {
    id: 'white-rose', family: 'rose', name: 'White Rose', tier: 2,
    lore: 'The white rose of York: under it a king won his crown in a snowstorm, in the bloodiest battle England ever saw.',
    clue: 'She saw her fly out without scratch, without pain,\nand wept when, half dead, she came past her again.',
    sports: [{ to: 'tudor-rose', when: { kind: 'thorns', how: 'mended' }, bred: ['red-rose', 'white-rose'] }],
  },
  {
    id: 'tudor-rose', family: 'rose', name: 'Tudor Rose', tier: 3,
    lore: 'Thirty years of war between two roses ended in one wedding, and the red and the white were laid together into a single flower: the crown\'s own, to this day.',
    clue: 'The red house drew blood and the white made it well:\nnot a scratch was left over, no story to tell.',
    sports: [{ to: 'black-baccara', when: { kind: 'thorns', how: 'bled' }, bred: ['tudor-rose', 'tudor-rose'] }],
  },
  {
    id: 'black-baccara', family: 'rose', name: 'Black Baccara', tier: 4,
    lore: 'No rose is truly black, but this one comes closest: petals like velvet, so deep a red that they swallow the light.',
    clue: 'More blood than one body could hold has been shed,\nyet on beat the wings that by rights should be dead.',
    sports: [{ to: 'blue-rose', when: { kind: 'thorns', how: 'all' }, bred: ['black-baccara', 'black-baccara'] }],
  },
  {
    id: 'blue-rose', family: 'rose', name: 'Blue Rose', tier: 5,
    lore: 'No rose on Earth carries blue in its blood. For centuries poets sent their heroes to the ends of the world to find one, and none ever came back with it.',
    clue: 'Past every last rose to the end of the earth,\nand back without wound: that is what it is worth.',
  },
  // Lilies: doors. Two of a kind are one place to a bee (game.ts, doorsOn). Each blooms from a seed of
  // two of the lily before it, by how bees fly to it.
  {
    id: 'madonna-lily', family: 'lily', name: 'Madonna Lily', tier: 1,
    lore: 'Painted white on palace walls in Crete more than 3,500 years ago, and placed in the hands of angels ever since. A single stem can fill a whole summer night with its scent.',
    clue: 'A trumpet of white where the meadow winds blow,\nand deep in her throat waits a place bees can go.',
    sports: [{ to: 'easter-lily', when: { kind: 'flight', how: 'door' }, bred: ['madonna-lily', 'madonna-lily'] }],
  },
  {
    id: 'easter-lily', family: 'lily', name: 'Easter Lily', tier: 2,
    lore: 'A pure white trumpet as long as a hand, wild on the sea cliffs of Japan\'s southern islands. In spring whole headlands turn white above the blue ocean.',
    clue: 'Her guest comes straight out of a trumpet\'s white throat,\ngold on her forehead and gold on her coat.',
    sports: [{ to: 'tiger-lily', when: { kind: 'flight', how: 'straight' }, bred: ['easter-lily', 'easter-lily'] }],
  },
  {
    id: 'tiger-lily', family: 'lily', name: 'Tiger Lily', tier: 2,
    lore: 'Petals of burning orange, splashed with night and curled right back on themselves. It stands as tall as a person and strings shining black pearls along its stem, each one a new lily.',
    clue: 'He loves but the guest who will never once bend:\nshe flies from her home, and she\'s home at the end.',
    sports: [{ to: 'stargazer-lily', when: { kind: 'flight', how: 'corners' }, bred: ['tiger-lily', 'tiger-lily'] }],
  },
  {
    id: 'stargazer-lily', family: 'lily', name: 'Stargazer Lily', tier: 3,
    lore: 'Its ancestors hung their heads towards the ground. This one looked up: a crimson star edged in white, opening straight into the sky, with a scent that fills a house.',
    clue: 'One corner holds her; the farthest by far\nsends her its guest, like the light of a star.',
    sports: [{ to: 'regal-lily', when: { kind: 'flight', how: 'court' }, bred: ['stargazer-lily', 'stargazer-lily'] }],
  },
  {
    id: 'regal-lily', family: 'lily', name: 'Regal Lily', tier: 3,
    lore: 'Hidden in a single wild river gorge in China, where it turned whole cliffs into gardens of white and gold. A landslide crushed its finder\'s leg, and still the bulbs came home.',
    clue: 'Four guests from four sides come to bow at his throne,\neach through a trumpet that\'s hers all alone.',
    sports: [{ to: 'golden-rayed-lily', when: { kind: 'flight', how: 'tour' }, bred: ['regal-lily', 'regal-lily'] }],
  },
  {
    id: 'golden-rayed-lily', family: 'lily', name: 'Golden-rayed Lily', tier: 4,
    lore: 'The Queen of Lilies: white blooms as wide as a dinner plate, every petal split by a ray of gold. It grows wild on the slopes of Japan\'s volcanoes, where the ground itself was once fire.',
    clue: 'One guest, in one flight, all four corners has seen\nbefore she bows low to the gold-rayed queen.',
  },
  // Bells: music. A bee rings every bell in bloom it flies over. Each blooms from a seed of two of the
  // bell before it, by the tunes bees bring it.
  {
    id: 'snowdrop', family: 'bell', name: 'Snowdrop', tier: 1,
    lore: 'It drives its leaves through frozen ground like spears, with an antifreeze of its own in its veins. Flattened by a night of ice, it lifts its white bell again in the morning sun.',
    clue: 'White through the snow where the year has begun,\nshe shivers one note to the pale winter sun.',
    sports: [{ to: 'harebell', when: { kind: 'tune', how: 'echo' }, bred: ['snowdrop', 'snowdrop'] }],
  },
  {
    id: 'harebell', family: 'bell', name: 'Harebell', tier: 2,
    lore: 'A stem as fine as thread that no gale can break. It nods on bare mountain tops and Arctic shores, and old tales say that witches turned into hares among its bells.',
    clue: 'The wind on the heath plays one note in her ear;\nshe opens to catch its echo come near.',
    sports: [{ to: 'bluebell', when: { kind: 'tune', how: 'answer' }, bred: ['harebell', 'harebell'] }],
  },
  {
    id: 'bluebell', family: 'bell', name: 'Bluebell', tier: 2,
    lore: 'For a few weeks in spring, whole ancient forests turn into a violet-blue sea. Archers once used the glue from its bulbs to fix the feathers to their arrows.',
    clue: 'One guest sings a question, and one the reply:\nthe same two small words, turned about, going by.',
    sports: [{ to: 'snakes-head', when: { kind: 'tune', how: 'chequer' }, bred: ['bluebell', 'bluebell'] }],
  },
  {
    id: 'snakes-head', family: 'bell', name: 'Snake\'s Head', tier: 3,
    lore: 'A hanging bell chequered in purple like a chessboard, a pattern hardly another flower on Earth has ever worn. In old river meadows, hundreds of thousands open at once.',
    clue: 'Light, dark and light runs one row of his gown;\ndark, light and dark goes the next one down.',
    sports: [{ to: 'foxglove', when: { kind: 'tune', how: 'mirror' }, bred: ['snakes-head', 'snakes-head'] }],
  },
  {
    id: 'foxglove', family: 'bell', name: 'Foxglove', tier: 3,
    lore: 'A spire of crimson bells taller than a person, each one freckled like a runway to guide the bees in. Its poison can stop a heart; in the right dose it has kept countless hearts beating.',
    clue: 'One sings up the stair, and one sings down:\nthree bells, and they meet at the hem of her gown.',
    sports: [{ to: 'crown-imperial', when: { kind: 'tune', how: 'round' }, bred: ['foxglove', 'foxglove'] }],
  },
  {
    id: 'crown-imperial', family: 'bell', name: 'Crown Imperial', tier: 4,
    lore: 'A ring of burning bells beneath a crown of leaves, carried from the mountains of Persia to the gardens of emperors. Inside every bell hang great shining tears of nectar.',
    clue: 'One song and three guests: as each comes to her turn,\nthe next takes it up, and the round will return.',
    sports: [{ to: 'canterbury-bells', when: { kind: 'tune', how: 'changes' }, bred: ['crown-imperial', 'crown-imperial'] }],
  },
  {
    id: 'canterbury-bells', family: 'bell', name: 'Canterbury Bells', tier: 5,
    lore: 'A tower of great violet cups, named for the bells on the horses of pilgrims riding to Canterbury. When evening comes, small wild bees climb in and sleep inside them.',
    clue: 'Three bells in the tower, six guests on the wing,\nand each brings a change that the others don\'t sing.',
  },
  // Irises: light. Each blooms from a seed of two of the iris before it, in the right light (light.ts).
  {
    id: 'yellow-flag', family: 'iris', name: 'Yellow Flag', tier: 1,
    lore: 'Gold sails along the water. They say King Clovis, trapped against a river by a greater army, saw yellow flags blooming far out from the bank, knew the water ran shallow there, and led his men across; the golden flower on the shields of France may be this one.',
    clue: 'On the bright edge of the river she raises a sail,\nand the sun itself leans to follow her trail.',
    sports: [{ to: 'japanese-iris', when: { kind: 'light' }, bred: ['yellow-flag', 'yellow-flag'] }],
  },
  {
    id: 'japanese-iris', family: 'iris', name: 'Japanese Iris', tier: 2,
    lore: 'Blooms as broad as a dinner plate, spread flat on the air like silk on still water. One samurai, Matsudaira Shōō, gave sixty years of his life to them and left behind hundreds of kinds the world had never seen.',
    clue: 'Still water, wide petals, a pale early ray:\nshe opens the moment it comes her way.',
    sports: [{ to: 'dutch-iris', when: { kind: 'beam', colours: ['blue'] }, bred: ['japanese-iris', 'japanese-iris'] }],
  },
  {
    id: 'dutch-iris', family: 'iris', name: 'Dutch Iris', tier: 2,
    lore: 'Deep sapphire, with a single flame of gold on every petal. Its wild forebears set the hills of Spain and North Africa alight, until growers in Holland braided them into one flower.',
    clue: 'She slept in the lowlands till morning came through\nlike the light in a window of sapphire blue.',
    sports: [{ to: 'gladwyn-iris', when: { kind: 'bees', colours: ['red'] }, bred: ['dutch-iris', 'dutch-iris'] }],
  },
  {
    id: 'gladwyn-iris', family: 'iris', name: 'Gladwyn Iris', tier: 2,
    lore: 'When winter has emptied the woods, its pods split open and pour out seeds of blazing scarlet. They glow through frost and snow for months, like embers in a dead fire.',
    clue: 'A guest with an ember still caught in her fur\ncomes in from the glow, and he wakens for her.',
    sports: [{ to: 'hungarian-iris', when: { kind: 'bees', colours: ['red', 'yellow'] }, bred: ['gladwyn-iris', 'gladwyn-iris'] }],
  },
  {
    id: 'hungarian-iris', family: 'iris', name: 'Hungarian Iris', tier: 2,
    lore: 'Golden sails over wine-dark veins, blazing on the steppe since before there were gardens. Almost every bronze, copper and crimson iris ever bred carries its fire.',
    clue: 'One guest brings her ember, another brings gold:\nshe blooms on the plain when both tales have been told.',
    sports: [{ to: 'peacock-iris', when: { kind: 'bees', colours: ['red', 'yellow', 'blue'] }, bred: ['hungarian-iris', 'hungarian-iris'] }],
  },
  {
    id: 'peacock-iris', family: 'iris', name: 'Peacock Iris', tier: 3,
    lore: 'Every petal carries a peacock\'s eye, a blue that shifts to green as you move. It grows wild only at the very tip of Africa, on the last scraps of flowering veld below the mountains of the Cape.',
    clue: 'Three guests come in ember, in gold and in sea:\nhe paints his great eye from the robes of all three.',
    sports: [{ to: 'blue-flag', when: { kind: 'cross', beams: [[], []] }, bred: ['peacock-iris', 'peacock-iris'] }],
  },
  {
    id: 'blue-flag', family: 'iris', name: 'Blue Flag', tier: 3,
    lore: 'Rivers of violet run down its petals to a shore of gold. It carries the name of Iris, goddess of the rainbow, who ran between heaven and earth along an arch of colours.',
    clue: 'Two roads of white morning run over the fen:\nshe stands where they meet and go parting again.',
    sports: [{ to: 'netted-iris', when: { kind: 'facing', colours: [] }, bred: ['blue-flag', 'blue-flag'] }],
  },
  {
    id: 'netted-iris', family: 'iris', name: 'Netted Iris', tier: 3,
    lore: 'It breaks through the snow of the Caucasus while winter still reigns, a violet flame with a streak of gold. Its bulb sleeps wrapped in a net as fine as lace.',
    clue: 'Light from the heavens and light from the snow:\nshe wakes in between them, in one double glow.',
    sports: [{ to: 'bearded-iris', when: { kind: 'cross', beams: [['red'], ['blue']] }, bred: ['netted-iris', 'netted-iris'] }],
  },
  {
    id: 'bearded-iris', family: 'iris', name: 'Bearded Iris', tier: 3,
    lore: 'A runway of soft gold fire leads the bees down into its heart. Tens of thousands of kinds have been raised, in almost every colour of the rainbow but one: in all these centuries nobody has ever seen a truly red iris.',
    clue: 'The road of the ember cuts the road of the sea,\nand an old king keeps watch where the crossroads must be.',
    sports: [{ to: 'copper-iris', when: { kind: 'beam', colours: ['red', 'yellow'] }, bred: ['bearded-iris', 'bearded-iris'] }],
  },
  {
    id: 'copper-iris', family: 'iris', name: 'Copper Iris', tier: 3,
    lore: 'A flame in the swamps of the Mississippi, the colour of a new penny. Hummingbirds hang before it like jewels in the air, and Audubon painted it glowing beneath his warblers.',
    clue: 'Ember and honey, poured into one stream:\nhe drinks a whole sunset out of one gleam.',
    sports: [{ to: 'black-iris', when: { kind: 'beam', colours: ['red', 'yellow', 'blue'] }, bred: ['copper-iris', 'copper-iris'] }],
  },
  {
    id: 'black-iris', family: 'iris', name: 'Black Iris', tier: 4,
    lore: 'Petals like a night without stars, blooming at the edge of the desert. Wild bees sleep inside them; at sunrise the dark petals drink in the heat, and the bees wake warm and fly before all others. It is the flower of Jordan.',
    clue: 'Ruby and honey and sea in one ray:\nhe drinks the whole rainbow and gives none away.',
    sports: [{ to: 'spanish-iris', when: { kind: 'cross', beams: [['yellow', 'blue'], ['yellow', 'blue']] }, bred: ['black-iris', 'black-iris'] }],
  },
  {
    id: 'spanish-iris', family: 'iris', name: 'Spanish Iris', tier: 4,
    lore: 'Blue as the strait and gold as the sand, it burns on the sun-scorched hills of Andalusia. Every Dutch iris in the world carries its blood: blooms by the million, born of one wild flower.',
    clue: 'Two rivers run over her, each gold and blue:\nshe stands at the ford where the one cuts right through.',
    sports: [{ to: 'siberian-iris', when: { kind: 'facing', colours: ['red', 'blue'] }, bred: ['spanish-iris', 'spanish-iris'] }],
  },
  {
    id: 'siberian-iris', family: 'iris', name: 'Siberian Iris', tier: 4,
    lore: 'It shrugs off winters of forty below and rises each spring in a thicket of green swords, every one crowned with a violet butterfly. A clump of it can outlive the hand that planted it.',
    clue: 'Dusk in the east of her, dusk in the west:\nthe ember and sea turn to violet at her breast.',
    sports: [{ to: 'florentine-iris', when: { kind: 'cross', beams: [['red', 'yellow', 'blue'], ['red', 'yellow', 'blue']] }, bred: ['siberian-iris', 'siberian-iris'] }],
  },
  {
    id: 'florentine-iris', family: 'iris', name: 'Florentine Iris', tier: 5,
    lore: 'White as marble at dawn, it flew on the banners of Florence. Its root lies in the dark for years until it smells of violets: one of the most precious scents on earth, and the treasure of perfumers since the Medici.',
    clue: 'From all the four winds every colour comes home,\nand where they all cross she stands white as the foam.',
    sports: [{ to: 'mourning-iris', when: { kind: 'facing', colours: ['red', 'yellow', 'blue'] }, bred: ['florentine-iris', 'florentine-iris'] }],
  },
  {
    id: 'mourning-iris', family: 'iris', name: 'Mourning Iris', tier: 5,
    lore: 'Huge and silver, veined with black like a letter written in the dark. It came from Constantinople to Vienna in 1573, and in all the centuries since, nobody has surely found it growing wild.',
    clue: 'A rainbow comes riding from each end of the sky:\nin the place where they meet, she lets both of them by.',
  },
  // Orchids: obsession.
  {
    id: 'moth-orchid', family: 'orchid', name: 'Moth Orchid', tier: 1,
    lore: 'Its petals were once mistaken for moths in flight.',
    clue: 'A green escapee screeching in the park\nbrings it for lilies, before the dark.',
    sports: [{ to: 'vanilla-orchid', when: { kind: 'tended' } }],
  },
  {
    id: 'bee-orchid', family: 'orchid', name: 'Bee Orchid', tier: 1,
    lore: 'Its lip is dressed up as a bee, to fool real bees into visiting.',
    clue: 'A flower in costume, furry and brown:\nthe green escapee brings it to town.',
    sports: [{ to: 'ladys-slipper', when: { kind: 'beside', families: ['rose'] } }],
  },
  {
    id: 'ladys-slipper', family: 'orchid', name: 'Lady\'s Slipper', tier: 2,
    lore: 'So rare in Britain that its last wild plant was guarded day and night.',
    clue: 'Fleeing the thorns, a lady fair\nleft her slipper growing there.',
  },
  {
    id: 'vanilla-orchid', family: 'orchid', name: 'Vanilla Orchid', tier: 2,
    lore: 'In 1841 Edmond Albius, a twelve-year-old enslaved boy on Réunion, found how to pollinate it by hand.',
    clue: 'Nursed by the bees while it grows, the moth in the end\nsmells of the sweets that children spend.',
  },
  {
    id: 'darwins-orchid', family: 'orchid', name: 'Darwin\'s Orchid', tier: 3,
    lore: 'Its nectar sits a foot deep. Darwin foretold a moth with a tongue that long; it was found in 1903.',
    clue: 'The slipper and the sweet one, richly wed:\na tongue a foot long, a scientist said.',
    sports: [{ to: 'ghost-orchid', when: { kind: 'beside', species: ['black-baccara'] } }],
  },
  {
    id: 'ghost-orchid', family: 'orchid', name: 'Ghost Orchid', tier: 5,
    lore: 'Leafless, it seems to float in the dark of Florida\'s swamps. Collectors have gone to jail for it.',
    clue: 'Where the night-black rose keeps guard till dawn,\nDarwin\'s star turns pale, its leaves all gone.',
  },
]

const BY_ID = new Map(SPECIES.map((s) => [s.id, s]))

export const species = (id: SpeciesId): Species => BY_ID.get(id)!

export const family = (id: FamilyId): Family => FAMILIES.find((f) => f.id === id)!
export const familyOf = (id: SpeciesId): FamilyId => species(id).family
export const speciesIn = (f: FamilyId): Species[] => SPECIES.filter((s) => s.family === f)

/** Species that grow wild: the starting daisy is one. */
export const WILD_SPECIES: SpeciesId[] = [
  'common-daisy', 'red-tulip', 'dog-rose', 'madonna-lily', 'snowdrop', 'yellow-flag', 'moth-orchid', 'bee-orchid',
]

export interface Hybrid {
  a: SpeciesId
  b: SpeciesId
  result: SpeciesId
}

/** The chapter that brings flower beds: none form before it, and from it on hybrids need a bed's rich pollen. */
export const BED_CHAPTER: FamilyId = 'orchid'
const chapterOf = (f: FamilyId) => FAMILIES.findIndex((x) => x.id === f)
/** Whether beds form while this chapter is played. */
export const bedsFrom = (f: FamilyId) => chapterOf(f) >= chapterOf(BED_CHAPTER)
/** Whether a cross only gives its hybrid with rich pollen, from a bed. */
export const needsRich = (h: Hybrid) => bedsFrom(familyOf(h.result))

/** Crosses that give a new species, always (from BED_CHAPTER on only when the pollen is rich). Order of a/b does not matter; a may equal b. */
export const HYBRIDS: Hybrid[] = [
  { a: 'ladys-slipper', b: 'vanilla-orchid', result: 'darwins-orchid' },
]

export function findHybrid(x: SpeciesId, y: SpeciesId): Hybrid | undefined {
  return HYBRIDS.find((h) => (h.a === x && h.b === y) || (h.a === y && h.b === x))
}

/** Broken tulips: flamed by the break, which they pass on. They never set seed. */
export const BROKEN: SpeciesId[] = ['rembrandt-tulip', 'zomerschoon', 'bizarre-tulip', 'viceroy-tulip', 'semper-augustus']
export const isBroken = (id: SpeciesId) => BROKEN.includes(id)

/** What breeding needs to know about the world beyond the parents. */
export interface BreedContext {
  /** The pollen came from a flower in a bed: from BED_CHAPTER on only rich pollen makes a hybrid. */
  rich: boolean
}

/**
 * The species of a seed from two parents (`a` the flower pollinated, `b` the pollen's): their hybrid,
 * always, if they have one and the pollen is rich where it has to be (needsRich). Otherwise the newer flower's traits are
 * recessive: two of a kind give that kind, two different ones the older (lower tier) of the two,
 * and at the same tier the pollinated flower's. Nothing is left to chance.
 */
export function breed(a: SpeciesId, b: SpeciesId, ctx: BreedContext, _rng?: Rng): SpeciesId {
  const h = findHybrid(a, b)
  if (h && (ctx.rich || !needsRich(h))) return h.result
  return species(b).tier < species(a).tier ? b : a
}

/** A flower beside another (growing or grown). */
export interface Neighbor {
  species: SpeciesId
  grown: boolean
}

/**
 * A stop of a bee's flight; `hop` when the bee came there from the last one through a lily (see
 * doorsOn), `legs` when it flew there straight from further off (a bee out of hearts, home).
 */
export interface Stop {
  at: number
  hop: boolean
  legs?: number
}

/** What stands around a flower when it blooms. */
export interface Surroundings {
  /** Flowers right beside it (growing or grown). */
  neighbors: Neighbor[]
  /** Its four sides, clockwise from above: the flower there, or null (nothing, or the fence). */
  sides?: [Neighbor | null, Neighbor | null, Neighbor | null, Neighbor | null]
  /** Where it stands, and a look at any patch relative to it: a flower, null if empty, undefined past the fence. */
  field?: { row: number; col: number; size: number; look: (dr: number, dc: number) => Neighbor | null | undefined }
  /** A bee with Tending bees visited it while it grew. */
  tended: boolean
  /** The beams of light falling on it. */
  light?: () => LightOn[]
  /** For each bee that visits it, the colours it wears at every visit of a trip. */
  bees?: () => Colour[][][]
  /** The whole flight of each bee that visits it, from `home` back to it. */
  flights?: () => { key: string; home: number; stops: Stop[] }[]
  /** The two species its seed was bred from; missing for a pure seed. */
  parents?: [SpeciesId, SpeciesId]
}

/** Whether a beam has all of these colours in it; for none, whether it is white. */
const hasColours = (b: LightOn, want: Colour[]) => (want.length ? want.every((x) => b.colours.includes(x)) : !b.colours.length)

/** Whether each of these wants finds one of `all` to itself. */
const eachItsOwn = <W, T>(wants: W[], all: T[], fits: (w: W, t: T) => boolean): boolean =>
  !wants.length || all.some((t, k) => fits(wants[0], t) && eachItsOwn(wants.slice(1), all.filter((_, j) => j !== k), fits))

/** Which stops of a flight are visits to a patch, with one before them. */
const visitsTo = (at: number, stops: Stop[]) => stops.flatMap((x, k) => (x.at === at && k > 0 ? [k] : []))

/**
 * The tunes a growing bell waits for, as slots to fill: for each tune its notes, with the bells the
 * bees have brought it so far. `came` tells whether a bee's visit counts yet (by the bee's key and
 * the stop's number); all do when it blooms.
 */
export function tuneRows(how: TuneKind, s: Surroundings, came: (bee: string, stop: number) => boolean = () => true): TuneRow[] {
  const f = s.field
  const bell = (at: number) => {
    const x = f?.look(Math.floor(at / f.size) - f.row, (at % f.size) - f.col)
    return x?.grown && familyOf(x.species) === 'bell' ? x.species : undefined
  }
  const songs = !f ? [] : (s.flights?.() ?? []).map(({ key, stops }) =>
    visitsTo(f.row * f.size + f.col, stops).filter((k) => came(key, k))
      .map((k) => stops.slice(0, k).flatMap(({ at }) => { const kind = bell(at); return kind ? [{ at, kind }] : [] }).slice(-NOTES_KEPT)))
  return fillTunes(how, songs)
}

/** The tunes a seed growing here waits for before it can bloom as something else (see tuneRows), if it does. */
export function tunesWanted(id: SpeciesId, s: Surroundings, came: (bee: string, stop: number) => boolean): TuneRow[] | undefined {
  for (const sport of species(id).sports ?? []) if (sport.when.kind === 'tune' && bredFrom(sport, s)) return tuneRows(sport.when.how, s, came)
}

export function conditionHolds(c: Condition, s: Surroundings): boolean {
  switch (c.kind) {
    case 'crowd':
      return s.neighbors.filter((n) => familyOf(n.species) === c.family || c.species?.includes(n.species)).length >= c.min
    case 'alone':
      return s.neighbors.length === 0
    case 'tended':
      return s.tended
    case 'beside':
      return s.neighbors.some(
        (n) => n.grown && (c.families?.includes(familyOf(n.species)) || c.species?.includes(n.species)),
      )
    case 'between': {
      // Two opposite sides hold it, the other two are empty.
      const sides = s.sides
      if (!sides) return false
      const is = (k: number) => sides[k]?.species === c.species
      return (is(0) && is(2) && !sides[1] && !sides[3]) || (is(1) && is(3) && !sides[0] && !sides[2])
    }
    case 'corner': {
      const f = s.field
      if (!f) return false
      const edge = (x: number) => x === 0 || x === f.size - 1
      if (!edge(f.row) || !edge(f.col)) return false
      const [down, right] = [f.row ? -1 : 1, f.col ? -1 : 1]
      for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) if ((r || k) && f.look(r * down, k * right)) return false
      return true
    }
    case 'sky': {
      const f = s.field
      if (!f || f.row !== 0) return false
      for (let r = 1; r < f.size; r++) {
        const n = f.look(r, 0)
        if (!n || familyOf(n.species) !== c.family) return false
      }
      return true
    }
    case 'shore': {
      const f = s.field
      if (!f) return false
      const last = f.size - 1
      const whole = (cell: (k: number) => [number, number]) =>
        Array.from({ length: f.size }, (_, k) => cell(k)).every(([r, col]) => f.look(r - f.row, col - f.col)?.species === c.species)
      return (
        (f.row === 1 && whole((k) => [0, k])) ||
        (f.row === last - 1 && whole((k) => [last, k])) ||
        (f.col === 1 && whole((k) => [k, 0])) ||
        (f.col === last - 1 && whole((k) => [k, last]))
      )
    }
    case 'mountain': {
      const f = s.field
      if (f?.look(0, -1)?.species !== c.sky || f.look(0, 1)?.species !== c.sky) return false
      for (let dc = -1; dc <= 1; dc++) if (f.look(1, dc)?.species !== c.species) return false
      for (let dc = -2; dc <= 2; dc++) if (f.look(2, dc)?.species !== c.species) return false
      return true
    }
    case 'surrounded': {
      const f = s.field
      if (!f) return false
      const left = [...c.species]
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue
          const k = left.indexOf(f.look(dr, dc)?.species as SpeciesId)
          if (k < 0) return false
          left.splice(k, 1)
        }
      return left.length === 0
    }
    case 'light':
      return !!s.light?.().length
    case 'beam':
      return !!s.light?.().some((b) => hasColours(b, c.colours))
    case 'cross': {
      const all = s.light?.() ?? []
      const [p, q] = c.beams
      const crossing = (a: LightOn, b: LightOn) => a.way % 2 !== b.way % 2 // one runs along the row, the other along the column
      return all.some((a) => hasColours(a, p) && all.some((b) => crossing(a, b) && hasColours(b, q)))
    }
    case 'facing': {
      const all = s.light?.() ?? []
      return all.some((a) => hasColours(a, c.colours) && all.some((b) => b.way === (a.way + 2) % 4 && hasColours(b, c.colours)))
    }
    case 'bees': {
      const all = s.bees?.() ?? []
      return eachItsOwn(c.colours, all, (colour, visits) => visits.some((v) => v.length === 1 && v[0] === colour))
    }
    case 'tune':
      return tuneRows(c.how, s).every((row) => row.every((x) => x !== undefined))
    case 'thorns': {
      const f = s.field
      if (!f) return false
      const here = f.row * f.size + f.col
      const roseAt = (at: number) => {
        const x = f.look(Math.floor(at / f.size) - f.row, (at % f.size) - f.col)
        return x?.grown && familyOf(x.species) === 'rose' ? x.species : undefined
      }
      return thornTale(c.how, (s.flights?.() ?? []).map(({ stops }) => woundsAlong(stops, roseAt).filter((_, k) => stops[k].at === here)))
    }
    case 'flight': {
      const [f, all] = [s.field, s.flights?.() ?? []]
      if (!f) return false
      const [here, n] = [f.row * f.size + f.col, f.size]
      const corners = [0, n - 1, n * (n - 1), n * n - 1]
      const arrivals = (stops: Stop[]) => visitsTo(here, stops)
      switch (c.how) {
        case 'door':
          return all.some(({ stops }) => arrivals(stops).some((k) => stops[k - 1].hop))
        case 'straight':
          return all.some(({ home, stops }) => new Set(stops.flatMap((x, k) => (x.hop ? [] : [x.at - (stops[k - 1]?.at ?? home)]))).size === 1)
        case 'corners':
          return corners.includes(here) && all.some(({ stops }) => stops.some((x) => x.at === n * n - 1 - here))
        case 'court': {
          const kinds = new Set((s.sides ?? []).map((x) => (x && familyOf(x.species) === 'lily' ? x.species : null)))
          if (kinds.size !== 4 || kinds.has(null)) return false
          return eachItsOwn([here - n, here + 1, here + n, here - 1], all, (side, { stops }) =>
            arrivals(stops).some((k) => stops[k - 1].hop && stops[k - 1].at === side))
        }
        case 'tour':
          return all.some(({ stops }) => arrivals(stops).some((k) => corners.every((x) => stops.slice(0, k).some((y) => y.at === x))))
      }
    }
    case 'ring': {
      // One of each of these on its four sides, in any order.
      if (s.neighbors.length !== c.species.length) return false
      const left = [...c.species]
      for (const n of s.neighbors) {
        const k = left.indexOf(n.species)
        if (k < 0) return false
        left.splice(k, 1)
      }
      return true
    }
  }
}

/** True when a sport has no parent requirement, or the flower was bred from exactly those parents. */
function bredFrom(sport: Sport, s: Pick<Surroundings, 'parents'>): boolean {
  if (!sport.bred) return true
  if (!s.parents) return false
  const [a, b] = sport.bred
  const [x, y] = s.parents
  return (a === x && b === y) || (a === y && b === x)
}

/** True when a seed (its species and, if bred, its parents) could become `to`, grown in the right place. */
export const canBecome = (id: SpeciesId, parents: [SpeciesId, SpeciesId] | undefined, to: SpeciesId) =>
  (species(id).sports ?? []).some((sport) => sport.to === to && bredFrom(sport, { parents }))

/**
 * The species a flower blooms as: the first of its sports whose condition holds. Nothing is left to
 * luck: once the player has worked out a sport's condition, it always happens.
 */
export function bloomAs(id: SpeciesId, s: Surroundings): SpeciesId {
  for (const sport of species(id).sports ?? []) if (bredFrom(sport, s) && conditionHolds(sport.when, s)) return sport.to
  return id
}
