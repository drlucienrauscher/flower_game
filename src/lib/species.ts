// Every flower in the game: seven families, each with one simple wish about where it stands (see
// `bonuses` in garden.ts). They are found in this order within a family, and each is worth more than the last.

export type FamilyId = 'daisy' | 'tulip' | 'rose' | 'lily' | 'bell' | 'iris' | 'orchid'
export type Tier = 1 | 2 | 3 | 4 | 5

export interface Family {
  id: FamilyId
  name: string
  /** What it likes: the name of its upgrade, and one line. */
  like: string
  likes: string
}

export const FAMILIES: Family[] = [
  { id: 'daisy', name: 'Daisies', like: 'Daisy drifts', likes: 'More for every daisy on the 8 patches around it' },
  { id: 'tulip', name: 'Tulips', like: 'Tulip rows', likes: 'More for every tulip in an unbroken row with it' },
  { id: 'rose', name: 'Roses', like: 'Lone roses', likes: 'Far more with no other rose on the 8 patches around it' },
  { id: 'lily', name: 'Lilies', like: 'Mirrored lilies', likes: 'Far more with a lily on the same patch across the garden' },
  { id: 'bell', name: 'Bells', like: 'Chiming bells', likes: 'Flowers of other families beside it give more' },
  { id: 'iris', name: 'Irises', like: 'Iris rainbows', likes: 'More for every other family in its row and column' },
  { id: 'orchid', name: 'Orchids', like: 'Orchid collections', likes: 'More for every kind of flower in the garden' },
]

const LIST = [
  { id: 'common-daisy', family: 'daisy', name: 'Common Daisy', tier: 1,
    lore: 'The "day\'s eye": it opens at dawn and closes at dusk.' },
  { id: 'oxeye-daisy', family: 'daisy', name: 'Oxeye Daisy', tier: 2,
    lore: 'A single plant can cast 26,000 seeds, enough to turn a whole meadow as white as snow.' },
  { id: 'golden-marguerite', family: 'daisy', name: 'Golden Marguerite', tier: 2,
    lore: 'Its gold is real enough to keep: for centuries dyers drew it from the petals to colour the carpets of Anatolia.' },
  { id: 'gerbera', family: 'daisy', name: 'Gerbera', tier: 3,
    lore: 'Look closer: it is not one flower but hundreds, woven together into a single blazing sun.' },
  { id: 'painted-daisy', family: 'daisy', name: 'Painted Daisy', tier: 3,
    lore: 'Wild on the high slopes of the Caucasus, it burns crimson, rose and white round a heart of gold.' },
  { id: 'blue-daisy', family: 'daisy', name: 'Blue Daisy', tier: 3,
    lore: 'True blue is among the rarest colours a flower can wear. This one wears it like a piece of the African sky.' },
  { id: 'seaside-daisy', family: 'daisy', name: 'Seaside Daisy', tier: 4,
    lore: 'Where the Pacific breaks against the cliffs of California, it holds on to bare rock and blooms in the teeth of the wind.' },
  { id: 'shasta-daisy', family: 'daisy', name: 'Shasta Daisy', tier: 4,
    lore: 'Seventeen years in the making, and named for a sleeping volcano: its petals are as white as the snow on Mount Shasta.' },
  { id: 'crown-daisy', family: 'daisy', name: 'Crown Daisy', tier: 5,
    lore: '"The golden flower of crowns": that is what its old name means. Every spring it sets the hills of Greece ablaze with gold.' },
  { id: 'red-tulip', family: 'tulip', name: 'Red Tulip', tier: 1,
    lore: 'Persian legend says it sprang from the blood of Farhad, who died for love of Shirin.' },
  { id: 'rembrandt-tulip', family: 'tulip', name: 'Rembrandt Tulip', tier: 2,
    lore: 'Crimson flames on cream silk. No two ever broke alike, and for three hundred years nobody knew why.' },
  { id: 'zomerschoon', family: 'tulip', name: 'Zomerschoon', tier: 2,
    lore: '"Summer beauty": rose flames on white. Grown since 1620, and a few bulbs of it still flower today.' },
  { id: 'bizarre-tulip', family: 'tulip', name: 'Bizarre Tulip', tier: 3,
    lore: 'Molten gold, streaked with dark fire. The Dutch called them "bizarden", and paid fortunes for them.' },
  { id: 'viceroy-tulip', family: 'tulip', name: 'Viceroy', tier: 4,
    lore: 'White silk, flamed with violet. In 1637 a single bulb cost more than a master craftsman earned in ten years.' },
  { id: 'semper-augustus', family: 'tulip', name: 'Semper Augustus', tier: 5,
    lore: '"Forever majestic": the most coveted tulip that ever bloomed. One bulb could buy a grand house on an Amsterdam canal, and today not one is left.' },
  { id: 'dog-rose', family: 'rose', name: 'Dog Rose', tier: 1,
    lore: 'One of them has climbed the wall of Hildesheim Cathedral for centuries. In 1945 bombs burned it to the ground, and from the ashes it grew and bloomed again.' },
  { id: 'red-rose', family: 'rose', name: 'Red Rose', tier: 2,
    lore: 'The Greeks told that all roses were white, until Aphrodite ran barefoot through the thorns to her dying love, and her blood turned them red for ever.' },
  { id: 'white-rose', family: 'rose', name: 'White Rose', tier: 2,
    lore: 'The white rose of York: under it a king won his crown in a snowstorm, in the bloodiest battle England ever saw.' },
  { id: 'tudor-rose', family: 'rose', name: 'Tudor Rose', tier: 3,
    lore: 'Thirty years of war between two roses ended in one wedding, and the red and the white were laid together into a single flower: the crown\'s own, to this day.' },
  { id: 'black-baccara', family: 'rose', name: 'Black Baccara', tier: 4,
    lore: 'No rose is truly black, but this one comes closest: petals like velvet, so deep a red that they swallow the light.' },
  { id: 'blue-rose', family: 'rose', name: 'Blue Rose', tier: 5,
    lore: 'No rose on Earth carries blue in its blood. For centuries poets sent their heroes to the ends of the world to find one, and none ever came back with it.' },
  { id: 'madonna-lily', family: 'lily', name: 'Madonna Lily', tier: 1,
    lore: 'Painted white on palace walls in Crete more than 3,500 years ago, and placed in the hands of angels ever since. A single stem can fill a whole summer night with its scent.' },
  { id: 'easter-lily', family: 'lily', name: 'Easter Lily', tier: 2,
    lore: 'A pure white trumpet as long as a hand, wild on the sea cliffs of Japan\'s southern islands. In spring whole headlands turn white above the blue ocean.' },
  { id: 'tiger-lily', family: 'lily', name: 'Tiger Lily', tier: 2,
    lore: 'Petals of burning orange, splashed with night and curled right back on themselves. It stands as tall as a person and strings shining black pearls along its stem, each one a new lily.' },
  { id: 'stargazer-lily', family: 'lily', name: 'Stargazer Lily', tier: 3,
    lore: 'Its ancestors hung their heads towards the ground. This one looked up: a crimson star edged in white, opening straight into the sky, with a scent that fills a house.' },
  { id: 'regal-lily', family: 'lily', name: 'Regal Lily', tier: 3,
    lore: 'Hidden in a single wild river gorge in China, where it turned whole cliffs into gardens of white and gold. A landslide crushed its finder\'s leg, and still the bulbs came home.' },
  { id: 'golden-rayed-lily', family: 'lily', name: 'Golden-rayed Lily', tier: 4,
    lore: 'The Queen of Lilies: white blooms as wide as a dinner plate, every petal split by a ray of gold. It grows wild on the slopes of Japan\'s volcanoes, where the ground itself was once fire.' },
  { id: 'snowdrop', family: 'bell', name: 'Snowdrop', tier: 1,
    lore: 'It drives its leaves through frozen ground like spears, with an antifreeze of its own in its veins. Flattened by a night of ice, it lifts its white bell again in the morning sun.' },
  { id: 'harebell', family: 'bell', name: 'Harebell', tier: 2,
    lore: 'A stem as fine as thread that no gale can break. It nods on bare mountain tops and Arctic shores, and old tales say that witches turned into hares among its bells.' },
  { id: 'bluebell', family: 'bell', name: 'Bluebell', tier: 2,
    lore: 'For a few weeks in spring, whole ancient forests turn into a violet-blue sea. Archers once used the glue from its bulbs to fix the feathers to their arrows.' },
  { id: 'snakes-head', family: 'bell', name: 'Snake\'s Head', tier: 3,
    lore: 'A hanging bell chequered in purple like a chessboard, a pattern hardly another flower on Earth has ever worn. In old river meadows, hundreds of thousands open at once.' },
  { id: 'foxglove', family: 'bell', name: 'Foxglove', tier: 3,
    lore: 'A spire of crimson bells taller than a person, each one freckled like a runway to guide the bees in. Its poison can stop a heart; in the right dose it has kept countless hearts beating.' },
  { id: 'crown-imperial', family: 'bell', name: 'Crown Imperial', tier: 4,
    lore: 'A ring of burning bells beneath a crown of leaves, carried from the mountains of Persia to the gardens of emperors. Inside every bell hang great shining tears of nectar.' },
  { id: 'canterbury-bells', family: 'bell', name: 'Canterbury Bells', tier: 5,
    lore: 'A tower of great violet cups, named for the bells on the horses of pilgrims riding to Canterbury. When evening comes, small wild bees climb in and sleep inside them.' },
  { id: 'yellow-flag', family: 'iris', name: 'Yellow Flag', tier: 1,
    lore: 'Gold sails along the water. They say King Clovis, trapped against a river by a greater army, saw yellow flags blooming far out from the bank, knew the water ran shallow there, and led his men across; the golden flower on the shields of France may be this one.' },
  { id: 'japanese-iris', family: 'iris', name: 'Japanese Iris', tier: 2,
    lore: 'Blooms as broad as a dinner plate, spread flat on the air like silk on still water. One samurai, Matsudaira Shōō, gave sixty years of his life to them and left behind hundreds of kinds the world had never seen.' },
  { id: 'dutch-iris', family: 'iris', name: 'Dutch Iris', tier: 2,
    lore: 'Deep sapphire, with a single flame of gold on every petal. Its wild forebears set the hills of Spain and North Africa alight, until growers in Holland braided them into one flower.' },
  { id: 'gladwyn-iris', family: 'iris', name: 'Gladwyn Iris', tier: 2,
    lore: 'When winter has emptied the woods, its pods split open and pour out seeds of blazing scarlet. They glow through frost and snow for months, like embers in a dead fire.' },
  { id: 'hungarian-iris', family: 'iris', name: 'Hungarian Iris', tier: 2,
    lore: 'Golden sails over wine-dark veins, blazing on the steppe since before there were gardens. Almost every bronze, copper and crimson iris ever bred carries its fire.' },
  { id: 'peacock-iris', family: 'iris', name: 'Peacock Iris', tier: 3,
    lore: 'Every petal carries a peacock\'s eye, a blue that shifts to green as you move. It grows wild only at the very tip of Africa, on the last scraps of flowering veld below the mountains of the Cape.' },
  { id: 'blue-flag', family: 'iris', name: 'Blue Flag', tier: 3,
    lore: 'Rivers of violet run down its petals to a shore of gold. It carries the name of Iris, goddess of the rainbow, who ran between heaven and earth along an arch of colours.' },
  { id: 'netted-iris', family: 'iris', name: 'Netted Iris', tier: 3,
    lore: 'It breaks through the snow of the Caucasus while winter still reigns, a violet flame with a streak of gold. Its bulb sleeps wrapped in a net as fine as lace.' },
  { id: 'bearded-iris', family: 'iris', name: 'Bearded Iris', tier: 3,
    lore: 'A runway of soft gold fire leads the bees down into its heart. Tens of thousands of kinds have been raised, in almost every colour of the rainbow but one: in all these centuries nobody has ever seen a truly red iris.' },
  { id: 'copper-iris', family: 'iris', name: 'Copper Iris', tier: 3,
    lore: 'A flame in the swamps of the Mississippi, the colour of a new penny. Hummingbirds hang before it like jewels in the air, and Audubon painted it glowing beneath his warblers.' },
  { id: 'black-iris', family: 'iris', name: 'Black Iris', tier: 4,
    lore: 'Petals like a night without stars, blooming at the edge of the desert. Wild bees sleep inside them; at sunrise the dark petals drink in the heat, and the bees wake warm and fly before all others. It is the flower of Jordan.' },
  { id: 'spanish-iris', family: 'iris', name: 'Spanish Iris', tier: 4,
    lore: 'Blue as the strait and gold as the sand, it burns on the sun-scorched hills of Andalusia. Every Dutch iris in the world carries its blood: blooms by the million, born of one wild flower.' },
  { id: 'siberian-iris', family: 'iris', name: 'Siberian Iris', tier: 4,
    lore: 'It shrugs off winters of forty below and rises each spring in a thicket of green swords, every one crowned with a violet butterfly. A clump of it can outlive the hand that planted it.' },
  { id: 'florentine-iris', family: 'iris', name: 'Florentine Iris', tier: 5,
    lore: 'White as marble at dawn, it flew on the banners of Florence. Its root lies in the dark for years until it smells of violets: one of the most precious scents on earth, and the treasure of perfumers since the Medici.' },
  { id: 'mourning-iris', family: 'iris', name: 'Mourning Iris', tier: 5,
    lore: 'Huge and silver, veined with black like a letter written in the dark. It came from Constantinople to Vienna in 1573, and in all the centuries since, nobody has surely found it growing wild.' },
  { id: 'moth-orchid', family: 'orchid', name: 'Moth Orchid', tier: 1,
    lore: 'In 1825 a botanist on an island off Java saw a swarm of white moths resting in the trees, and wondered why they never flew. They were flowers.' },
  { id: 'bee-orchid', family: 'orchid', name: 'Bee Orchid', tier: 2,
    lore: 'It wears the velvet, the wings and the very scent of a female bee. Males fall for it so hard that they fly off dusted in its pollen, straight to the next one.' },
  { id: 'ladys-slipper', family: 'orchid', name: 'Lady\'s Slipper', tier: 2,
    lore: 'In Britain it was picked until one single wild plant was left in all the land. Its place was kept secret for decades, and it was guarded day and night.' },
  { id: 'vanilla-orchid', family: 'orchid', name: 'Vanilla Orchid', tier: 2,
    lore: 'For three centuries it bloomed outside Mexico and hardly ever bore fruit. Then in 1841 Edmond Albius, twelve years old and enslaved on Réunion, found the trick with a splinter of wood, and vanilla conquered the world.' },
  { id: 'monkey-orchid', family: 'orchid', name: 'Monkey Orchid', tier: 3,
    lore: 'A little monkey looks out of every flower, eyes, nose and all. It hides in the cloud forests of Ecuador, more than a kilometre above the sea, and smells of ripe oranges.' },
  { id: 'tiger-orchid', family: 'orchid', name: 'Tiger Orchid', tier: 3,
    lore: 'The largest orchid on Earth: a single plant can weigh more than a tonne, and light up with thousands of tiger-spotted flowers at once.' },
  { id: 'dove-orchid', family: 'orchid', name: 'Dove Orchid', tier: 4,
    lore: 'In each waxen cup sits a white dove with lifted wings. Panama made this flower of the Holy Ghost its own, and in the wild it has almost vanished.' },
  { id: 'flying-duck-orchid', family: 'orchid', name: 'Flying Duck Orchid', tier: 4,
    lore: 'A duck in full flight, no longer than a fingertip. When a male sawfly lands on it, the head snaps down and holds him fast, until he wears its pollen.' },
  { id: 'blue-vanda', family: 'orchid', name: 'Blue Vanda', tier: 4,
    lore: 'Blue is the rarest colour an orchid can wear. When hunters found this one in the hills of Assam, they carried it off by the basketful, until whole hillsides stood empty.' },
  { id: 'black-orchid', family: 'orchid', name: 'Black Orchid', tier: 4,
    lore: 'High over the rivers of Borneo it opens green as a jungle snake, with a tongue as black as ink. It lasts only a few days, and fills them with the scent of honey.' },
  { id: 'gold-of-kinabalu', family: 'orchid', name: 'Gold of Kinabalu', tier: 4,
    lore: 'It grows on one mountain in all the world, and can take fifteen years to open its first flower. Smugglers have climbed by night for it, and single plants have sold for thousands of dollars.' },
  { id: 'darwins-orchid', family: 'orchid', name: 'Darwin\'s Orchid', tier: 5,
    lore: 'In 1862 Darwin was sent a white star with a spur a foot long, and foretold a moth with a tongue to match. People laughed. The moth was found in 1903, two decades after his death.' },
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
