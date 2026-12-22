// The hive's honeycomb: everything pollen buys. Three paths lead out from the hive, flowers, nature and bees, each a third of
// one big honeycomb. A cell is bought once the one it grows from is, right beside it. Some cells are great: each brings something
// new to the garden, and they all share one price, which climbs with every one bought, whichever path it is on. The rules
// that use the numbers live in garden.ts and callers.ts, the cells' places in comb.ts, and what they cost in prices.ts.
import { COMB } from './comb'
import { formatTimes } from './format'
import * as LIST from './prices'
import { FAMILIES, species, speciesIn, type FamilyId } from './species'

// A trial of other prices (sim/paths.sim.ts).
const TRIAL = (globalThis as { __PRICES?: { curve: number[]; great: number[]; queen: number } }).__PRICES
const { FIRST, PLACES, GREATS_AT } = LIST
const [CURVE, GREAT_PRICES, QUEEN_PRICE] = TRIAL ? [TRIAL.curve, TRIAL.great, TRIAL.queen] : [LIST.CURVE, LIST.GREAT_PRICES, LIST.QUEEN_PRICE]

/** A family's upgrades: each turns all its flowers into the next kind of it. */
export type KindId = `kind-${FamilyId}`
export type CrossId = `cross-${Exclude<FamilyId, 'daisy'>}`
/** How far a family's power spreads. */
export type SpreadId = `spread-${FamilyId}` | 'sparks-orchid' | 'split-orchid'
export type SkillId =
  | 'pollen' | 'buds' | 'eager-buds' | 'bud-burst' | 'ripe-buds' | 'soil' | 'land' | 'busy' | 'full-bloom' | KindId | CrossId | SpreadId
  | 'gatherers' | 'baskets' | 'wings' | 'wide-sweep' | 'rest' | 'waggle'
  | 'pollinators' | 'buzz' | 'deep-buzz' | 'deep-drink' | 'long-visit' | 'long-buzz' | 'buzz-wake'
  | 'scouts' | 'scout-trips' | 'scout-dance' | 'scout-gold' | 'scout-self' | 'long-chase' | 'chase-silver'
  | 'orchid-bees' | 'orchid-scent' | 'orchid-quick' | 'orchid-self' | 'rich-bouquet'
  | 'emerald-bees' | 'emerald-lift' | 'emerald-gems' | 'emerald-wide' | 'emerald-target' | 'emerald-charge'
  | 'mason-bees' | 'mason-load' | 'mason-quick' | 'mason-self' | 'mason-sight'
  | 'night-bees' | 'night-glow' | 'night-honey' | 'night-calm'
  | 'sweet-scent' | 'linger' | 'rich-meadow' | 'pure-gold' | 'painted-buds' | 'swift-scent' | 'burst-scent' | 'big-bursts' | 'reach' | 'brush' | 'colours' | 'painted'
  | 'gusts' | 'eddies' | 'quicksilver' | 'rain' | 'petrichor' | 'lightning' | 'sunbeam' | 'beams' | 'snow' | 'snowflakes' | 'meltwater' | 'skies'
  | Special | 'spark-chain' | 'wide-bloom' | 'wild-garden' | 'wide-wave' | 'long-comet'
  | 'queen'

/** The skills with an icon of their own; the others show a flower. */
export type PlainSkillId = Exclude<SkillId, KindId | CrossId>

export type Ranks = Partial<Record<SkillId, number>>

/** The bees that can live in the hive, each kind with work of its own. */
export const BEES = ['honeybee', 'bumblebee', 'carpenter-bee', 'orchid-bee', 'emerald-bee', 'mason-bee', 'night-bee'] as const
export type BeeId = (typeof BEES)[number]
/** The skill that brings each kind into the hive. */
export const BEE_SKILL = {
  honeybee: 'gatherers', bumblebee: 'pollinators', 'carpenter-bee': 'scouts', 'orchid-bee': 'orchid-bees', 'emerald-bee': 'emerald-bees', 'mason-bee': 'mason-bees', 'night-bee': 'night-bees',
} as const satisfies Record<BeeId, SkillId>

// --- What the ranks do (index 0: none learned) ---

/** Widths of the garden, in patches. */
export const LANDS = [3, 5, 7, 9] as const
/** Every soil makes all flowers give this much more. */
export const SOIL_TIMES = 1.6
/**
 * What the great upgrades are worth, besides what each brings: a family gives this many times what the one found before it
 * does; every great upgrade of nature makes all pollen that isn't plain yellow worth this much more; and every new kind of
 * bee, all that bees bring home. By these three the paths are as strong as each other (measured with sim/paths.sim.ts).
 */
const TUNE: { family?: number; nature?: number; bees?: number } = (globalThis as { __TUNE?: object }).__TUNE ?? {}
export const FAMILY_STEP = TUNE.family ?? 4
export const NATURE_TIMES = TUNE.nature ?? 2.2
export const BEE_TIMES = TUNE.bees ?? 2.6
/** What each kind of a family gives against its first; the finest gives as much as the finest of the strongest family. */
export const KIND_TIMES = [1, 1.6, 2.5, 4]
/** Honeybees fly at one calm pace; what their cells grow is how far round them pollen leaps to their coats, in patches. */
export const HONEY_SPEED = 1.5
export const beeReach = (level: number) => 0.2 + 0.125 * level
export const SWEEP_REACH = 0.35
/** How far a click catches pollen, in patches: a little at first, more with each of the hand's cells. */
export const HAND_REACH = [0.35, 0.5, 1, 1.5]
export const basketOf = (n: number) => (n <= 8 ? 5 + 2 * n : 21 + 4 * (n - 8))
export const REST = [1, 0.6, 0.3, 0.1]
/** What a flower gives while a pollinator sits on it. */
export const DRINK = [2, 2.5, 3, 3.5, 4, 5]
/** How many seconds a pollinator stays on each flower. */
export const VISIT = [10, 15, 20]
/**
 * A click on a bumblebee as she sits: she buzzes, and the flower shakes out this many seconds of its pollen (boost and
 * all); how near the click must be; and, by the buzz cells learned, every how many clicks the flower uses its power too.
 */
export const BUZZ_SECONDS = 4
/** Seconds a bumblebee buzzes once clicked, by rank of the long buzz: every click in it counts, and then she flies on. */
export const BUZZ_WINDOWS = [2, 2.6, 3.2]
export const BUZZ_WINDOW = BUZZ_WINDOWS[0]
/** How hard each click of a humming buzz wakes the flowers beside hers. */
export const BUZZ_WAKE = 0.25
export const BUZZ_REACH = 0.5
export const BUZZ_POWER = [0, 5, 3, 1]
/** Seconds she takes to fly one infinity, lying on its side, from the hive round and back to it. */
export const LOOP = 10
/** The bees that stream after her: how many, and how many seconds of her flight the swarm is long. */
export const SWARM = 60
export const SWARM_LONG = 3.2
/** Seconds she takes to come home, once, in from the left; her flight counts up to its start meanwhile. */
export const COMES = 3
/** Where she is after so many seconds, in patches from the hive, in a garden so many patches wide: an infinity twice as wide as high, round and round. */
export function queenAt(t: number, wide: number) {
  if (t < 0) {
    // In a bow that flows into the first figure.
    const x = (wide / 2 - 0.95) * ((2 * Math.PI) / LOOP) * t
    return { x, y: x * (1 + t / COMES) }
  }
  const w = ((t % LOOP) / LOOP) * 2 * Math.PI
  const long = (wide / 2 - 0.95) * Math.sin(w)
  const across = ((wide / 2 - 0.95) / 2) * Math.sin(2 * w)
  return { x: long, y: across }
}

/**
 * A bee that calls glows, and waits for a click: never two at once. Seconds it waits; seconds it waits once it can do
 * without (like a full bud, it can still be clicked first); and seconds of quiet between two calls.
 */
export const CALL_SECONDS = 10
export const SELF_SECONDS = 3
export const CALL_GAP = 5
/** How near to it a click has to be, in patches. */
export const CALL_REACH = 0.6
/** Seconds a carpenter bee is away; how many seconds of what the bees bring home her full hum gives at the end, and the share of it without a click; and the golden puffs a full chase brings. */
export const TRIP = [50, 35, 22]
export const GIFT = [18, 26, 36]
export const SELF_SHARE = 0.2
export const FINDS = [0, 12]
/**
 * Following a carpenter bee: the chase has no end but the player's. She gets away once so many seconds go by without a click
 * that counts. The clicks that fill her hum (it grows on past them), and the seconds between two that count; the share of her
 * hum the first click gives, and each after it a tenth of that more, up to a full hum's clicks; how near a click has to be,
 * and how near one was still meant for her, in patches. Every so many clicks she flies faster, up to the fastest.
 */
export const CHASE_LOSES = [1.6, 2.2]
export const CHASE_LOSE = CHASE_LOSES[0]
/** With silver dust, every so many clicks of a chase shake a silver pollen loose. */
export const CHASE_SILVER = 4
export const CHASE_FULL = 30
export const CHASE_STEP = 10
export const CHASE_FASTER = 0.25
export const CHASE_FASTEST = 2.5
export const CHASE_REST = 0.1
export const CHASE_CLICK = 0.02
export const CHASE_REACH = 0.75
export const CHASE_NEAR = 1.5
/** Seconds between a click on an orchid bee and the moment all the flowers it lit up go off. */
export const KIN_HUSH = 1.4
/** Orchid bees: seconds one flies between two flowers it likes, and how many flowers use their power when it is clicked, the one it sits on and its nearest kin. */
export const ORCHID_REST = [22, 16, 11]
export const ORCHID_KIN = [2, 3, 5, 8]
/** How many times its burst each of them gives besides, for a click, by rank of the rich bouquet. */
export const ORCHID_BURSTS = [5, 8, 12]
export const ORCHID_BURST = ORCHID_BURSTS[0]
/**
 * The orchid bee's bouquet: clicked, it numbers the flowers it would set off, and they have to be clicked in that order. Seconds
 * for the first, and for each one after; how near a click has to be, in patches. Each one clicked uses its power; all of them
 * clicked, they all burst again.
 */
export const BOUQUET_FIRST = 3
export const BOUQUET_STEP = 1.7
export const BOUQUET_REACH = 0.6
/**
 * The mason bee's trail of light: seconds she works before she calls from a flower; clicked, a trail lights up from it,
 * the tile to click bright and those after it fainter, showing the way (one more with keen eyes). Seconds the first tile
 * waits, each after it a share of that, never less than the least. Every flower on a tile clicked uses its power at once
 * when the trail ends, and bursts so many times besides, by rank of the dusty bellies.
 */
export const MASON_REST = [26, 19, 13]
export const TRAIL_AHEAD = [2, 3]
export const TRAIL_FIRST = 1.1
export const TRAIL_FASTER = 0.86
export const TRAIL_LEAST = 0.38
export const MASON_LOAD = [0, 3, 6]
/**
 * The emerald bee's flight: now and then she lights up, and a flower a few patches off with her; dragged onto it, every
 * flower she flew over, and that one, is charged for so many seconds, its pollen so many colours finer, by rank of the
 * deep charge. Seconds between two, and seconds the drag may take.
 */
export const EMERALD_REST = 28
export const CHARGE_SECONDS = 20
export const CHARGE_LIFTS = [1, 2]
export const DRAG_SECONDS = 5
/** How near her flower she has to be let go, in patches. */
export const DRAG_REACH = 0.7
/** Emerald bees lift each puff they pass one colour up; polished, what they lift is worth this much more again. */
export const EMERALD_POLISH = [1, 1.5, 2.2]
export const EMERALD_WIDE = [0.5, 0.75, 1.1]
export const GEM_SHARE = [0.01, 0.02, 0.03, 0.05]
export const GEM_GAP = [20, 13, 8, 5]
/**
 * Night bees, in a shimmer: the first shows for so many seconds, and each after it for a share of the one before, but never less
 * than the least. The shimmer goes on until one gets away. Each brings so many seconds of the flowers' pollen, times how
 * many have been caught, and makes shining pollen worth this much more.
 */
export const NIGHT_SHOWS = [1.7, 2.1, 2.6]
export const NIGHT_FADES = 0.94
export const NIGHT_LEAST = [0.55, 0.65, 0.75]
export const NIGHT_HONEY = [0.5, 1, 2]
export const NIGHT_GLOW = [0, 0.03, 0.05, 0.08]
/** Seconds between two visits of the night bee by day: clicked, night falls, and the game begins. */
export const NIGHT_EVERY = 120
/** By day they gather, as this many honeybees more. */
export const NIGHT_BY_DAY = 2
/** How much further honeybees reach for every other kind of bee in the hive, in patches. */
export const WAGGLE = 0.06
/** Seconds between two puffs of wild pollen (more often while there is no other), and of a flower. */
export const FIRST_WILD = 6
export const WILD_EVERY = [12, 8, 5.5, 4, 2.6, 1.6]
export const PUFF_EVERY = [6, 5.3, 4.7, 4.1, 3.6, 3.2, 2.8]
export const LINGER = [20, 24, 28, 32]
export const wildTimes = (n: number) => (1 + 0.35 * Math.min(n, 6)) * 1.3 ** Math.max(0, n - 6)
/** Golden pollen, from the sun and the carpenter bee's finds, is worth this much more: above every colour, and above silver. */
export const GOLD_TIMES = [30, 45, 65, 90, 130]
/** Silver pollen, from the wind, is worth this much more, above every colour. */
export const SILVER_TIMES = [24, 36, 54]
/** Seconds after a shower in which buds drink: every puff caught swells them twice. */
export const PETRICHOR = 25
/** How much more common special pollen is for every family in bloom. */
export const WILD_GARDEN = [0, 0.08, 0.2]
/** Bolts of lightning in each shower, by rank. */
export const LIGHTNING = [0, 1, 2, 3]
/** All pollen starts out yellow; then some of it takes on colours, each worth more than the last, none as much as silver or gold. */
export const COLOURS = ['orange', 'red', 'violet', 'blue', 'green'] as const
export type Colour = (typeof COLOURS)[number]
export const COLOUR_TIMES = [1, 2, 4, 8, 13, 20]
/** The share of pollen in each colour, orange first, by how many colours are found; and how much the painted meadow adds. */
/** Never so much that yellow is gone: the meadow stays a mix of every colour it knows. */
const COLOUR_SHARES = [[], [0.15], [0.18, 0.1], [0.18, 0.12, 0.08], [0.17, 0.12, 0.09, 0.06], [0.16, 0.12, 0.09, 0.06, 0.04]]
const PAINTED = [1, 1.2, 1.35, 1.5, 1.65]
export const colourShares = (colours: number, painted: number) => COLOUR_SHARES[colours].map((x) => x * PAINTED[painted])
/**
 * Special pollen goes off when it is caught, by the hand or a bee: the share of the flowers' pollen that is of each
 * kind, by rank, and the seconds that pass at least between two of them, so each stays an event in a full garden.
 */
export const SPECIALS = ['spark', 'bloom', 'wave', 'comet'] as const
export type Special = (typeof SPECIALS)[number]
export const SPECIAL_SHARE: Record<Special, number[]> = { spark: [0, 0.01, 0.015], bloom: [0, 0.01, 0.015], wave: [0, 0.01, 0.015], comet: [0, 0.01, 0.015] }
export const SPECIAL_GAP: Record<Special, number[]> = { spark: [0, 8, 5], bloom: [0, 10, 6], wave: [0, 20, 10], comet: [0, 20, 10] }
/** Seeds that fly off a dandelion, each a silver pollen where it lands, by rank of the wishes; and how far off the furthest lands, in patches. */
export const BLOOM_SEEDS = [30, 45, 64]
export const BLOOM_FAR = [2.2, 2.6, 3]
/** How wide the cone opens in which spring spreads from spring pollen, in degrees, by rank. */
export const WAVE_WIDE = [40, 60, 85]
/** Violet puffs each flower it passes gives at once, by rank. */
export const WAVE_PUFFS = [1, 1, 2]
/** Sunflower pollen: how far round it flowers give golden pollen, in patches, and how many puffs each gives at once, by rank of the turning heads. */
export const GILD_FAR = [1.3, 1.9, 2.6]
export const GILD_PUFFS = [2, 2, 3]
/** Poppy pollen: how many flowers its petals leap to, and how far a leap, in patches. The red pollen of each is worth once more than the last. */
export const SPARK_JUMPS = [6, 14, 28]
export const SPARK_FAR = 2.5
export const SWIFT = [0, 0.07, 0.11, 0.15]
export const BURST = [0, 0.05, 0.08, 0.12]
export const BURST_BITS = [8, 10, 12, 16]
/** Silver puffs in a gust, by rank of the wind. */
export const GUST_PUFFS = [0, 18, 26, 36]
/** Swirls that curl through the garden with every wind, by rank of the eddies; and how far round it one turns pollen silver, in patches. */
export const EDDIES = [0, 3, 5, 8]
export const EDDY_REACH = 0.6
/** Upgrades still being tried, whose cells may stand off the edge of the comb until they find a place on it. */
export const TRYING: string[] = ['skies', 'beams']
/** Seconds between two turns of the sky, to sun, rain or snow, by rank of the changing skies; and before its first. */
export const SKY_EVERY = [60, 45, 34, 25]
export const FIRST_SKY = 20
/** How long a shower lasts, and how much more the flowers' pollen is worth in it, by rank. */
export const RAIN_SECONDS = 12
export const RAIN_TIMES = [1, 2, 2.6, 3.4]
/** Seconds a sunbeam shines on its spot, by rank, and how far its light reaches round it, in patches. */
export const SUN_SHINE = [0, 6, 9, 12]
export const SUN_WIDE = 1.5
/** How many sunbeams come down at once, by rank of the beams, and the seconds each comes after the last. */
export const BEAMS = [1, 2, 3, 5]
export const BEAM_AFTER = 0.5
/** Seconds the snow lies, all pollen kept under it, from when its crystals would come down onto it until it melts. */
export const SNOW_STILL = 3
/** How hard every flower wakes as the snow melts, by rank of snow. */
export const MELT_WAKE = [0, 3, 5, 8]
/** Seconds the snow takes to cover everything, and to melt away again. */
export const SNOW_COVERS = 4
export const MELT_SECONDS = 2.4
/** Snow crystals that come down on the snow once it covers everything, by rank of the snowflakes: each one clicked is a silver pollen. */
export const SNOWFLAKES = [0, 16, 26]
/** Seconds longer the snow lies, by rank of the long winter: time to catch more crystals. */
export const SNOW_LONGER = [0, 1.5, 3]
/** While the night lasts its pollen is worth more, and each puff caught by hand adds a share again, up to the most. */
export const SHIMMER_TIMES = [2]
export const SHIMMER_STEP = 0.02
export const SHIMMER_HAND = 2
/** How hard the light running out wakes each flower it reaches. */
export const SHIMMER_WAKE = 0.5
export const SHIMMER_SECONDS = [3, 5, 8]
/** Seconds a shimmering puff takes across the garden, and over how many of the last it fades away. */
export const SHIMMER_CROSSES = 10
export const SHIMMER_FADES = 3
/** How many puffs a bud takes, against none learned. */
export const budTimes = (n: number) => 0.9 ** n
/**
 * The garden's beat: the seconds between two moments in which one family's flowers all use their power together. The
 * families take turns, so each comes round once in as many beats as there are families with powers in bloom.
 */
export const BEAT = 7
/** But a family comes round no more often than this, in seconds, however few families there are. */
export const ROUND = 21
/** Powers set off by an orchid's sparks in one beat at most; past that a spark only makes its flower shine. */
export const KNOCKS = 3
/** Gusts and wild pollen come at most this often, in seconds; faster cells make them stronger instead. */
export const GUST_LEAST = 40
export const WILD_LEAST = 4
/** The wait for something that may come no more often than `least`, and how much stronger it is for that. */
export const capped = (every: number, least: number): [number, number] => (every >= least ? [every, 1] : [least, least / every])
/** Flowers in bloom that puff at the plain pace; in a fuller garden each puffs less often, and its puffs are bigger. */
export const CROWD = 24
/**
 * How strong each family's power is by the kind of it the garden grows (its first, then each upgrade), told as the
 * seconds it once took to come round: a shorter one is that much stronger on the beat. by the kind of it the garden grows (its first, then
 * each upgrade). The first two kinds have none: a family's power comes with its third. They are long, so a full garden
 * stays calm and each power can be seen; a wake is worth as much more (BURST_SECONDS).
 */
export const POWER_EVERY: Record<FamilyId, number[]> = {
  daisy: [0, 0, 35, 24],
  tulip: [0, 0, 28, 20],
  rose: [0, 0, 34, 22],
  lily: [0, 0, 42, 32],
  bell: [0, 0, 45, 30],
  iris: [0, 0, 50, 30],
  orchid: [0, 0, 60, 40],
}
/**
 * How far each family's power reaches, by rank of its spread, in patches: a daisy's rings, a pulse's rays, a rose's trail of
 * petals east, how many lilies a lily's streams run to, the columns either side a bell's chord rings into, an orchid's walk. At the
 * last a pulse and a trail run past the field's edge.
 */
export const REACH: Record<FamilyId, number[]> = {
  daisy: [1, 2, 3, 4],
  tulip: [1, 2, 3, 12],
  iris: [1, 2, 3, 12],
  rose: [3, 4, 6, 12],
  lily: [1, 2, 3, 4],
  bell: [0, 1, 2, 3],
  orchid: [5, 7, 10, 14],
}
/**
 * How far out a daisy's round rings go, in patches from its own, squared: the eight round it, then twenty, thirty-six
 * and sixty, each a row of three further out to every side.
 */
export const RING_OUT = [2, 5, 10, 18]
export const RING_WAKES = [8, 20, 36, 60]
/** How many sparks an orchid sends off at once, each a different way, and the chance at each step that one splits in two. */
export const SPARKS = [1, 2, 4]
export const SPLIT = [0, 0.1, 0.2, 0.35]
/** However they split, no more sparks than this go out from one orchid. */
export const MOST_SPARKS = 8
/**
 * How hard a power wakes a flower, by how far from it the flower stands: the nearest get the first share, and each
 * step further keeps the second share of the step before. A flower woken gives this many times its burst. Tuned with
 * the measure in the tests so every family, at its finest and spread furthest, wakes about as much.
 */
export const POWER_FALL: Record<FamilyId, [number, number]> = {
  daisy: [1.2, 0.5],
  tulip: [2.3, 0.75],
  iris: [2.5, 0.75],
  rose: [3.2, 0.8],
  lily: [2.3, 1],
  bell: [1, 0.6],
  orchid: [1, 1],
}
export const falloff = (f: FamilyId, k: number) => POWER_FALL[f][0] * POWER_FALL[f][1] ** Math.max(0, k - 1)
/** Each family's spread: the names of its cells, and what they say. */
export const SPREADS: { family: FamilyId; names: string[]; effect: (n: number) => string }[] = [
  { family: 'daisy', names: ['Wide ring', 'Wider ring', 'Great ring'], effect: (n) => `Its ring wakes the ${RING_WAKES[n]} flowers round it` },
  { family: 'tulip', names: ['Long slants', 'Longer slants', 'Endless slants'], effect: (n) => (n < 3 ? `Its diagonal rays run ${REACH.tulip[n]} patches out` : 'Its diagonal rays run past the edge of the garden') },
  { family: 'rose', names: ['Petal trail', 'Long trail', 'Endless trail'], effect: (n) => (n < 3 ? `Its petals blow ${REACH.rose[n]} patches east, spreading as they go` : 'Its petals blow on across the garden, spreading as they go') },
  { family: 'lily', names: ['Second stream', 'Third stream', 'River delta'], effect: (n) => `Its streams run to the ${REACH.lily[n]} nearest lilies` },
  { family: 'bell', names: ['Echo', 'Wide echo', 'Great echo'], effect: (n) => `Its chord rings ${REACH.bell[n]} column${REACH.bell[n] > 1 ? 's' : ''} out on either side, softer further off` },
  { family: 'iris', names: ['Long rays', 'Longer rays', 'Endless rays'], effect: (n) => (n < 3 ? `Its rays run ${REACH.iris[n]} patches out` : 'Its rays run past the edge of the garden') },
  { family: 'orchid', names: ['Long walks', 'Wandering sparks', 'Endless walks'], effect: (n) => `Its sparks wander ${REACH.orchid[n]} patches` },
]
/** A flower a power reaches gives at once this many seconds of its pollen. */
export const BURST_SECONDS = 15
/** Puffs of its flower's pollen that fly when a bud opens. */
export const BUD_POP = [4, 6, 9, 12, 16, 20]
/** Seconds a full bud waits before it opens by itself: long enough to get to it first with a click. */
export const BUD_WAIT = 4
/** How many of the puffs a bud opens with are golden, with the sun on it. */
/** Colours up the ladder a bud's bits are, by rank of the painted buds. */
export const BUD_HUES = [0, 1, 2, 3]
export const DOUBLES = [0, 0.1, 0.2, 0.3, 0.4, 0.5]

/** How often a kind of special pollen comes, in words. */
const special = (x: Special, n: number) => `At most every ${SPECIAL_GAP[x][n]}s, one in ${Math.round(1 / SPECIAL_SHARE[x][n])} of the flowers' puffs`
const percent = (x: number) => `${Math.round(x * 100)}%`
const wide = (n: number) => `${LANDS[n]} × ${LANDS[n]}`

// --- The skills ---

/** The three paths through the comb. */
export type Section = 'flowers' | 'wild' | 'bees'

export interface Skill {
  id: SkillId
  /** The name of each of its cells: every cell is an upgrade of its own. */
  names: string[]
  section: Section
  /** What it does at a level. */
  effect: (level: number) => string
  /** The level each cell brings it to (1, 2, 3… when left out). */
  levels?: number[]
  /** Locked until a flower of this family is found. */
  family?: FamilyId
}

const big = (x: number) => `×${formatTimes(x)}`

export const SKILLS: Skill[] = [
  // --- Flowers ---
  { id: 'pollen', section: 'flowers', names: ['Pollen'], effect: () => `Every flower releases pollen, a puff each ${PUFF_EVERY[0]}s; in a garden of more than ${CROWD} flowers, bigger puffs less often` },
  { id: 'buds', section: 'flowers', names: ['Buds'], effect: () => 'Pollen caught from a flower swells its bud. A full bud, clicked, throws a seed of its kind onto a patch near by: a free one, or one where it takes the place of another family' },
  { id: 'ripe-buds', section: 'flowers', names: ['Ripe buds'], effect: () => `A full bud opens by itself after ${BUD_WAIT}s, unless the flower in it is new` },
  { id: 'eager-buds', section: 'flowers', names: ['Eager buds', 'Plump buds', 'Hungry buds'], levels: [2, 5, 9], effect: (n) => `Buds take ${percent(1 - budTimes(n))} less pollen` },
  { id: 'bud-burst', section: 'flowers', names: ['Popping buds', 'Bursting buds'], levels: [2, 5], effect: (n) => `A bud opens with ${BUD_POP[n]} puffs' worth of pollen` },
  ...FAMILIES.map((f): Skill => {
    const kinds = speciesIn(f.id)
    return {
      id: `kind-${f.id}`, section: 'flowers', names: kinds.slice(1).map((x) => x.name), family: f.id,
      effect: (n) =>
        !POWER_EVERY[f.id][n] ? `A ${f.id} becomes a ${kinds[n].name} when its bud opens, giving ${big(KIND_TIMES[n])} pollen`
        : !POWER_EVERY[f.id][n - 1] ? `A ${f.id} becomes a ${kinds[n].name} when its bud opens, and gains its power, ${f.like}: ${f.likes.replace(/^Now and then (\w)/, (_, c: string) => c.toUpperCase())}. It goes off on the garden's beat`
        : `A ${f.id} becomes a ${kinds[n].name} when its bud opens, giving as much as your strongest flowers, its power ${big(POWER_EVERY[f.id][n - 1] / POWER_EVERY[f.id][n])} as strong`,
    }
  }),
  ...SPREADS.map(({ family, names, effect }): Skill => ({ id: `spread-${family}`, section: 'flowers', names, family, effect })),
  {
    id: 'sparks-orchid', section: 'flowers', names: ['Twin sparks', 'Four sparks'], family: 'orchid',
    effect: (n) => `An orchid sends off ${SPARKS[n]} sparks at once, each a different way`,
  },
  {
    id: 'split-orchid', section: 'flowers', names: ['Branching sparks'], family: 'orchid', levels: [3],
    effect: (n) => `At every step a spark has a ${percent(SPLIT[n])} chance to split in two`,
  },
  ...FAMILIES.slice(1).map((f): Skill => ({
    id: `cross-${f.id as Exclude<FamilyId, 'daisy'>}`, section: 'flowers', names: [f.name],
    effect: () => `A ${species(speciesIn(f.id)[0].id).name} seed blows in from the meadow. Each family gives ${big(FAMILY_STEP)} the pollen of the one you found before it`,
  })),
  {
    id: 'soil', section: 'flowers', names: ['Rich soil', 'Dark soil', 'Forest soil', 'Deep soil', 'Volcanic soil', 'Ancient soil'],
    effect: (n) => `All flowers give ${big(SOIL_TIMES ** n)}`,
  },
  { id: 'land', section: 'flowers', names: ['Larger garden', 'Wide garden', 'Grand garden'], effect: (n) => `The garden grows to ${wide(n)} patches` },
  { id: 'busy', section: 'flowers', names: ['Busy blooms', 'Restless blooms'], levels: [3, 6], effect: (n) => `Flowers give ${big(PUFF_EVERY[0] / PUFF_EVERY[n])} the pollen` },
  { id: 'full-bloom', section: 'flowers', names: ['Double blooms', 'Lavish blooms'], levels: [2, 5], effect: (n) => `${percent(DOUBLES[n])} of puffs come double` },

  // --- Nature: the meadow's pollen, its colours, the hand, the weather and the pollen that goes off ---
  { id: 'sweet-scent', section: 'wild', names: ['Sweet scent', 'Honey scent', 'Heady scent'], levels: [1, 3, 5], effect: (n) => `Wild pollen every ${capped(WILD_EVERY[n], WILD_LEAST)[0]}s${WILD_EVERY[n] < WILD_LEAST ? `, worth ${big(capped(WILD_EVERY[n], WILD_LEAST)[1])}` : ''}` },
  { id: 'linger', section: 'wild', names: ['Linger'], levels: [2], effect: (n) => `Pollen drifts for ${LINGER[n]}s` },
  { id: 'rich-meadow', section: 'wild', names: ['Rich meadow', 'Lush meadow', 'Blooming meadow', 'Ancient meadow'], levels: [2, 5, 9, 13], effect: (n) => `Wild pollen is worth ${big(wildTimes(n))}` },
  { id: 'burst-scent', section: 'wild', names: ['Bursting pollen'], levels: [2], effect: (n) => `${percent(BURST[n])} of wild pollen bursts into ${BURST_BITS[0]}` },
  { id: 'big-bursts', section: 'wild', names: ['Big bursts'], levels: [3], effect: (n) => `Bursting pollen bursts into ${BURST_BITS[n]}` },
  { id: 'swift-scent', section: 'wild', names: ['Swift pollen'], levels: [2], effect: (n) => `${percent(SWIFT[n])} of wild pollen is swift, worth ×4` },
  { id: 'pure-gold', section: 'wild', names: ['Pure gold', 'Sun gold'], levels: [2, 4], effect: (n) => `Golden pollen is worth ×${GOLD_TIMES[n]}` },
  {
    id: 'painted-buds', section: 'wild', names: ['Painted buds', 'Dyed buds', 'Jewelled buds'],
    effect: (n) => `A bud bursts into a ring of colours, ${COLOURS[BUD_HUES[n] - 1]} and up`,
  },
  { id: 'reach', section: 'wild', names: ['Open hands', 'Wide hands', 'Sweeping hands'], effect: (n) => `A click catches all pollen within ${HAND_REACH[n]} patches` },
  { id: 'brush', section: 'wild', names: ['Feather touch'], effect: () => 'Pollen is caught wherever the cursor passes, without a click' },
  {
    id: 'colours', section: 'wild', names: ['Orange pollen', 'Red pollen', 'Violet pollen', 'Blue pollen', 'Green pollen'],
    effect: (n) => `${percent(colourShares(n, 0)[n - 1])} of all pollen is ${COLOURS[n - 1]}, worth ×${COLOUR_TIMES[n]}`,
  },
  { id: 'painted', section: 'wild', names: ['Painted meadow', 'Stained glass', 'Every colour', 'Rainbow meadow'], effect: (n) => `Coloured pollen is ×${PAINTED[n]} as common` },
  {
    id: 'gusts', section: 'wild', names: ['Wind', 'Silver gales', 'Gales from the west'],
    effect: (n) => `The sky turns to wind: a gust of ${GUST_PUFFS[n]} silver pollen, worth ×${SILVER_TIMES[0]}`,
  },
  { id: 'eddies', section: 'wild', names: ['Curling wind', 'Dancing wind', 'Whirling wind'], effect: (n) => `${EDDIES[n]} swirls curl through the garden with the wind, and turn the pollen they pass silver` },
  { id: 'quicksilver', section: 'wild', names: ['Quicksilver', 'Moonsilver'], effect: (n) => `Silver pollen is worth ×${SILVER_TIMES[n]}` },
  { id: 'rain', section: 'wild', names: ['Summer rain', 'April showers', 'Monsoon'], effect: (n) => `The sky turns to rain: a ${RAIN_SECONDS}s shower, the flowers' pollen worth ×${RAIN_TIMES[n]}` },
  { id: 'petrichor', section: 'wild', names: ['Petrichor'], effect: () => `In a shower and for ${PETRICHOR}s after it, buds swell twice as fast` },
  { id: 'lightning', section: 'wild', names: ['Summer lightning', 'Thunder showers', 'Thunderstorms'], effect: (n) => `Lightning strikes ${LIGHTNING[n] === 1 ? 'a flower' : `${LIGHTNING[n]} flowers`} in every shower, and each uses its power` },
  { id: 'sunbeam', section: 'wild', names: ['Sunbeam', 'Sunbreak', 'Midsummer sun'], effect: (n) => `The sky turns to sun: a sunbeam comes down on a flower, and for ${SUN_SHINE[n]}s all pollen in its light turns golden` },
  { id: 'beams', section: 'wild', names: ['Twin sunbeams', 'Break in the clouds', 'Cathedral of light'], effect: (n) => `${BEAMS[n]} sunbeams come down together, each on a flower of its own` },
  { id: 'skies', section: 'wild', names: ['Changing skies', 'Restless skies', 'Wild skies'], effect: (n) => `The sky turns every ${SKY_EVERY[n]}s, to wind, sun, rain and snow in turn, each once learned` },
  {
    id: 'snow', section: 'wild', names: ['Snowfall', 'Deep snow', 'Snowed in'],
    effect: (n) => `The sky turns to snow: it covers everything for ${SNOW_STILL}s, all still and its pollen kept. As it melts every flower wakes ×${MELT_WAKE[n]}`,
  },
  { id: 'snowflakes', section: 'wild', names: ['Snow crystals', 'Hoar of crystals'], effect: (n) => `${SNOWFLAKES[n]} snow crystals come down on the snow: each one clicked bursts into 6 silver pollen` },
  // Its id is from the meltwater that once had these cells.
  { id: 'meltwater', section: 'wild', names: ['Long winter', 'Deep winter'], effect: (n) => `The snow lies ${SNOW_LONGER[n]}s longer` },
  {
    id: 'spark', section: 'wild', names: ['Poppy pollen', 'Poppy fields'],
    effect: (n) => `${special('spark', n)} is poppy pollen. Caught, a poppy shoots up and its petals leap to ${SPARK_JUMPS[0]} flowers, shaking red pollen out of each: the first pays ×2, the next ×3, and so on`,
  },
  { id: 'spark-chain', section: 'wild', names: ['Thunderflowers', 'Scarlet storm'], effect: (n) => `Poppy petals leap to ${SPARK_JUMPS[n]} flowers, the last paying ×${SPARK_JUMPS[n] + 1}` },
  {
    id: 'bloom', section: 'wild', names: ['Dandelion pollen', 'Dandelion meadow'],
    effect: (n) => `${special('bloom', n)} is dandelion pollen. Caught, a dandelion shoots up and bursts, and its ${BLOOM_SEEDS[0]} seeds turn into silver pollen where they land`,
  },
  { id: 'wide-bloom', section: 'wild', names: ['Make a wish', 'A thousand wishes'], effect: (n) => `Dandelions burst into ${BLOOM_SEEDS[n]} seeds, each a silver pollen` },
  { id: 'wild-garden', section: 'wild', names: ['Wild garden', 'Flower fair'], effect: (n) => `Special pollen is ${percent(WILD_GARDEN[n])} more common for every family in bloom` },
  {
    id: 'wave', section: 'wild', names: ['Heather pollen', 'Heather moors'],
    effect: (n) => `${special('wave', n)} is heather pollen. Caught, a heather grows there and spreads across the garden in a cone ${WAVE_WIDE[0]}° wide, shaking violet pollen out of every flower it passes`,
  },
  { id: 'wide-wave', section: 'wild', names: ['Purple hills', 'Endless heath'], effect: (n) => `Heather spreads in a cone ${WAVE_WIDE[n]}° wide${WAVE_PUFFS[n] > 1 ? `, and shakes ${WAVE_PUFFS[n]} puffs out of every flower` : ''}` },
  {
    id: 'comet', section: 'wild', names: ['Sunflower pollen', 'Sunflower summer'],
    effect: (n) => `${special('comet', n)} is sunflower pollen. Caught, a sunflower opens and shakes ${GILD_PUFFS[0]} puffs of golden pollen out of every flower within ${GILD_FAR[0]} patches`,
  },
  { id: 'long-comet', section: 'wild', names: ['Turning heads', 'Field of gold'], effect: (n) => `Sunflowers shake gold out of flowers within ${GILD_FAR[n]} patches${GILD_PUFFS[n] > GILD_PUFFS[n - 1] ? `, ${GILD_PUFFS[n]} puffs each` : ''}` },

  // --- Bees ---
  {
    id: 'gatherers', section: 'bees', names: ['Honeybee', 'Honeybee duo', 'Honeybee trio', 'Honeybee four', 'Honeybee band', 'Honeybee swarm'], levels: [1, 2, 3, 4, 5, 6],
    effect: (n) => (n === 1 ? 'A honeybee gathers pollen' : `${n} honeybees gather pollen`),
  },
  { id: 'baskets', section: 'bees', names: ['Pollen baskets', 'Woven baskets', 'Deep baskets', 'Wax baskets', 'Golden baskets'], levels: [2, 4, 8, 10, 13], effect: (n) => `Honeybees carry ${basketOf(n)} puffs a trip` },
  { id: 'wings', section: 'bees', names: ['Fuzzy coats', 'Velvet coats', 'Charged coats', 'Golden coats'], levels: [2, 4, 6, 8], effect: (n) => `Pollen within ${beeReach(n)} patches leaps to a honeybee's coat as she flies` },
  { id: 'rest', section: 'bees', names: ['Quick rest'], levels: [2], effect: (n) => `Honeybees rest ${REST[n]}s between trips` },
  { id: 'wide-sweep', section: 'bees', names: ['Wide sweep'], effect: () => `Honeybees reach ${SWEEP_REACH} patches further` },
  { id: 'waggle', section: 'bees', names: ['Waggle dance'], effect: () => `Honeybees reach ${WAGGLE} patches further for every other kind of bee in the hive` },
  {
    id: 'pollinators', section: 'bees', names: ['Bumblebee'],
    effect: () => `A bumblebee flies from flower to flower, and the one she sits on gives ×${DRINK[0]}. Click her as she sits, fast: she buzzes for ${BUZZ_WINDOW}s, and every click shakes pollen out of it`,
  },
  { id: 'long-visit', section: 'bees', names: ['Long visits', 'Lazy afternoons'], effect: (n) => `The bumblebee stays ${VISIT[n]}s on each flower` },
  { id: 'long-buzz', section: 'bees', names: ['Long buzz', 'Endless buzz'], effect: (n) => `Her buzz lasts ${BUZZ_WINDOWS[n]}s` },
  { id: 'buzz-wake', section: 'bees', names: ['Humming flowers'], effect: () => 'Every click of a buzz wakes the flowers beside hers too' },
  { id: 'buzz', section: 'bees', names: ['Buzz pollination'], effect: () => `Every ${BUZZ_POWER[1]}th click of a buzz, the flower uses its power` },
  { id: 'deep-drink', section: 'bees', names: ['Deep drink', 'Nectar feast'], levels: [2, 5], effect: (n) => `The flower a bumblebee sits on gives ${big(DRINK[n])}` },
  { id: 'deep-buzz', section: 'bees', names: ['Deep buzz', 'Thunder buzz'], levels: [2, 3], effect: (n) => (BUZZ_POWER[n] > 1 ? `Every ${BUZZ_POWER[n]}rd click of a buzz, the flower uses its power` : 'Every click of a buzz, the flower uses its power') },
  {
    id: 'scouts', section: 'bees', names: ['Carpenter bee'],
    effect: () => `A carpenter bee comes to hum about the garden. Follow her and keep clicking: every click shakes more pollen loose, and every ${CHASE_STEP} she flies faster`,
  },
  { id: 'long-chase', section: 'bees', names: ['Steady wings'], effect: () => `She gets away only after ${CHASE_LOSES[1]}s without a click` },
  { id: 'chase-silver', section: 'bees', names: ['Silver dust'], effect: () => `Every ${CHASE_SILVER}th click of a chase shakes a silver pollen loose` },
  { id: 'scout-trips', section: 'bees', names: ['Quick trips', 'Swift trips'], effect: (n) => `Carpenter bees come back after ${TRIP[n]}s` },
  { id: 'scout-dance', section: 'bees', names: ['Deep hum', 'Thundering hum'], effect: (n) => `Carpenter bees give ×${formatTimes(GIFT[n] / GIFT[0])} the pollen` },
  { id: 'scout-gold', section: 'bees', names: ['Golden finds'], effect: (n) => `Clicking a carpenter bee shakes loose up to ${FINDS[n]} puffs of golden pollen too` },
  { id: 'scout-self', section: 'bees', names: ['Restless wings'], effect: () => `A carpenter bee you don't click hums by itself, as strongly as after ${Math.round(SELF_SHARE * CHASE_FULL)} clicks` },
  {
    id: 'orchid-bees', section: 'bees', names: ['Orchid bee'],
    effect: () => 'An orchid bee flies from flower to flower, and glows on the flower she likes: click her, and her flower and the nearest of its kind light up, numbered: click them in order, and each uses its power',
  },
  { id: 'rich-bouquet', section: 'bees', names: ['Sweet bouquet', 'Grand bouquet'], effect: (n) => `Each flower of a bouquet bursts ×${ORCHID_BURSTS[n]}` },
  { id: 'orchid-scent', section: 'bees', names: ['Rare scent', 'Heavy scent', 'Intoxicating scent'], effect: (n) => `An orchid bee numbers ${ORCHID_KIN[n]} flowers` },
  { id: 'orchid-quick', section: 'bees', names: ['Keen feelers', 'Restless feelers'], effect: (n) => `An orchid bee finds a flower it likes every ${ORCHID_REST[n]}s` },
  { id: 'orchid-self', section: 'bees', names: ['Perfume makers'], effect: () => "An orchid bee you don't click sets off the flower it sits on by itself" },
  {
    id: 'emerald-bees', section: 'bees', names: ['Emerald bee'],
    effect: () => `An emerald bee glides over the garden, and the pollen she flies over turns into the next colour. Now and then she lights up with a flower near by: drag her onto it, and every flower she flew over gives finer pollen for ${CHARGE_SECONDS}s`,
  },
  { id: 'emerald-target', section: 'bees', names: ['Bright landing'], effect: () => 'The flower you bring her to uses its power' },
  { id: 'emerald-charge', section: 'bees', names: ['Deep charge'], effect: () => `Charged flowers give pollen ${CHARGE_LIFTS[1]} colours finer` },
  { id: 'emerald-lift', section: 'bees', names: ['Polished pollen', 'Cut like gems'], effect: (n) => `Pollen an emerald bee lifts a colour is worth ×${EMERALD_POLISH[n]} more` },
  { id: 'emerald-gems', section: 'bees', names: ['Hidden gems', 'Gem dust', 'Crown jewels'], effect: (n) => `One in ${Math.round(1 / GEM_SHARE[n])} puffs under an emerald bee becomes special pollen, at most every ${GEM_GAP[n]}s` },
  { id: 'emerald-wide', section: 'bees', names: ['Green gleam', 'Green blaze'], effect: (n) => `Emerald bees turn all pollen within ${EMERALD_WIDE[n]} patches` },
  {
    id: 'mason-bees', section: 'bees', names: ['Mason bee'],
    effect: () => 'A mason bee works from flower to flower, and glows on one now and then: click her, and a trail lights up from it. Click its bright tile, and the next, as fast as it goes: when it ends, every flower on a tile you clicked uses its power at once',
  },
  { id: 'mason-load', section: 'bees', names: ['Dusty bellies', 'Heavy bellies'], effect: (n) => `Every flower on her trail bursts ×${MASON_LOAD[n]} besides` },
  { id: 'mason-quick', section: 'bees', names: ['Short search', 'Busy mason'], effect: (n) => `She glows every ${MASON_REST[n]}s` },
  { id: 'mason-self', section: 'bees', names: ['Loose cargo'], effect: () => "A mason bee you don't click sets off the flower she sits on by herself" },
  { id: 'mason-sight', section: 'bees', names: ['Keen eyes'], effect: () => `Her trail shows ${TRAIL_AHEAD[1]} tiles ahead` },
  {
    id: 'night-bees', section: 'bees', names: ['Night bee'],
    effect: () => `Every ${NIGHT_EVERY}s a night bee comes by day: click her, and night falls. Night bees show one after another: catch each before it fades, and the night goes on until one gets away. By day she gathers like ${NIGHT_BY_DAY} honeybees`,
  },
  { id: 'night-glow', section: 'bees', names: ['Moonlight', 'Moonrise', 'Full moon'], effect: (n) => `Every night bee caught makes shining pollen worth ${percent(NIGHT_GLOW[n])} more` },
  { id: 'night-honey', section: 'bees', names: ['Moon honey', 'Midnight feast'], effect: (n) => `Night bees bring ×${NIGHT_HONEY[n] / NIGHT_HONEY[0]} the pollen, each more than the last` },
  { id: 'night-calm', section: 'bees', names: ['Drowsy wings', 'Dreaming wings'], effect: (n) => `The first night bee stays ${NIGHT_SHOWS[n]}s, and none less than ${NIGHT_LEAST[n]}s` },

  // --- The last cell, in the middle of the comb ---
  {
    id: 'queen', section: 'bees', names: ['The queen'],
    // What she does is for the player to see: the line only promises her.
    effect: () => 'When the whole meadow is in bloom, the queen comes home',
  },
]

const BY_ID = new Map(SKILLS.map((s) => [s.id, s]))
export const skill = (id: SkillId): Skill => BY_ID.get(id)!
/** How many cells a skill has. */
export const cellsOf = (id: SkillId) => skill(id).names.length
/** The level a skill is at with n of its cells learned. */
export const levelOf = (id: SkillId, n: number) => (n ? (skill(id).levels?.[n - 1] ?? n) : 0)
/** How many cells it takes to reach a level, at most. */
const cellsFor = (id: SkillId, level: number) => skill(id).names.filter((_, k) => levelOf(id, k + 1) <= level).length

// --- The great upgrades ---

/** The great upgrades, each the first cell of its skill, by path. On a path they come in two branches, one after another. */
export const GREATS: Record<Section, SkillId[][]> = {
  flowers: [['cross-tulip', 'cross-lily', 'cross-iris'], ['cross-rose', 'cross-bell', 'cross-orchid']],
  wild: [['gusts', 'rain', 'sunbeam', 'snow'], ['spark', 'bloom', 'wave', 'comet']],
  bees: [['pollinators', 'orchid-bees', 'mason-bees'], ['scouts', 'emerald-bees', 'night-bees']],
}
export const ALL_GREATS = Object.values(GREATS).flat(2)
/** How many great upgrades of a path have been bought. */
export const greatsOf = (ranks: Ranks, path: Section) => GREATS[path].flat().filter((id) => ranks[id]).length
/** What the next great upgrade costs, on any path: it climbs with each one bought. */
export const greatPrice = (ranks: Ranks) => GREAT_PRICES[Math.min(GREAT_PRICES.length - 1, ALL_GREATS.filter((id) => ranks[id]).length)]
/** What the other great upgrades cost now, and once one more is bought; null when none would be left. */
export function greatClimb(ranks: Ranks): [number, number] | null {
  const n = ALL_GREATS.filter((id) => ranks[id]).length
  return n < ALL_GREATS.length - 1 ? [GREAT_PRICES[n], GREAT_PRICES[n + 1]] : null
}
/** How far through the game (0 to 1) the great upgrade a cell belongs to was bought: the ranks keep the order they were begun in. */
const greatAt = (ranks: Ranks, id: SkillId) => GREATS_AT[Math.max(0, (Object.keys(ranks) as SkillId[]).filter((x) => ALL_GREATS.includes(x) && ranks[x]).indexOf(id))]
/**
 * How far through the game a small cell belongs. One that grows from a great upgrade has its place in what is left of the game
 * after that, so a path begun early is paid for early, whichever it is.
 */
export function placeOf(ranks: Ranks, c: Cell): number {
  const from = c.under ? greatAt(ranks, c.under) : 0
  return from + (1 - from) * PLACES[c.id]
}
/** What a great upgrade brings besides itself. */
const GREAT_WORTH: Record<Section, string> = {
  flowers: '', wild: `Coloured, wild and special pollen is worth ${big(NATURE_TIMES)} from now on`, bees: `All pollen is worth ${big(BEE_TIMES)} from now on`,
}

/** The flower on a skill's cells: a family's own skills show their first flowers. */
export const cellFlower = (c: Cell) => {
  const [kind, f] = c.skill.split('-')
  const kinds = speciesIn(f as FamilyId)
  return kind === 'kind' ? kinds[c.n].id : kind === 'cross' ? kinds[0].id : undefined
}

// --- The comb ---

/** A cell's place: axial coordinates on a grid of hexagons round the hive, at (0, 0). */
export type Hex = [number, number]
export interface Cell {
  id: string
  skill: SkillId
  name: string
  /** Which cell of the skill it is, from 1. */
  n: number
  at: Hex
  great: boolean
  /** The great upgrade it grows out of, if any. */
  under?: SkillId
  /** The cell it grows from, right beside it, or 'hive'. */
  from: string
}

export const CELLS: Cell[] = COMB.map(([id, from, at]): Cell => {
  const cut = id.lastIndexOf('-')
  const [s, n] = [id.slice(0, cut) as SkillId, +id.slice(cut + 1)]
  const great = n === 1 && ALL_GREATS.includes(s)
  return { id, skill: s, name: skill(s).names[n - 1], n, at, great, from }
})
const CELL_BY_ID = new Map(CELLS.map((c) => [c.id, c]))
for (const c of CELLS) {
  let up = CELL_BY_ID.get(c.from)
  while (up && !up.great) up = CELL_BY_ID.get(up.from)
  c.under = up?.skill
}
export const cell = (id: string): Cell | undefined => CELL_BY_ID.get(id)
export const cellEffect = (c: Cell) => skill(c.skill).effect(levelOf(c.skill, c.n))
/** What a great cell brings besides, in a line of its own. */
export const cellWorth = (c: Cell) => (c.great ? GREAT_WORTH[skill(c.skill).section] : '')
export const isLearned = (ranks: Ranks, c: Cell) => (ranks[c.skill] ?? 0) >= c.n
/** To two figures, as a price is written. */
const round2 = (x: number) => (x < 100 ? Math.round(x) : +x.toPrecision(2))
/** What a cell costs: the great ones all the same, and a small one by how far through the game it belongs. */
export function priceOf(ranks: Ranks, c: Cell): number {
  if (c.skill === 'queen') return QUEEN_PRICE
  if (c.great) return greatPrice(ranks)
  if (FIRST[c.id]) return FIRST[c.id]
  const at = placeOf(ranks, c) * (CURVE.length - 1)
  const k = Math.min(CURVE.length - 2, Math.floor(at))
  return round2(10 ** (CURVE[k] + (CURVE[k + 1] - CURVE[k]) * (at - k)))
}

/** What a bought cell cost: a great one by how many came before it. */
export function pricePaid(ranks: Ranks, c: Cell): number {
  if (!c.great || c.skill === 'queen') return priceOf(ranks, c)
  const before = (Object.keys(ranks) as SkillId[]).filter((id) => ALL_GREATS.includes(id) && ranks[id]).indexOf(c.skill)
  return GREAT_PRICES[Math.max(0, before)]
}

/** The comb tells the game one idea at a time: each path shows once this skill is begun. */
const AFTER: Partial<Record<SkillId, SkillId>> = { gatherers: 'buds', 'sweet-scent': 'gatherers' }
/** The cell that has to be learned before this one shows. */
export const cellBefore = (c: Cell): Cell | undefined => cell(c.from) ?? cell(`${AFTER[c.skill]}-1`)
/** What a cell still waits for, or null once only its pollen is missing. The queen waits for every great upgrade. */
export function waitsFor(ranks: Ranks, families: Set<FamilyId>, c: Cell): string | null {
  if (c.skill === 'queen') {
    const left = ALL_GREATS.find((id) => !ranks[id])
    return left ? skill(left).names[0] : null
  }
  const before = cellBefore(c)
  if (before && !isLearned(ranks, before)) return before.name
  const f = skill(c.skill).family
  return f && !families.has(f) ? FAMILIES.find((x) => x.id === f)!.name : null
}
/** Whether a great upgrade not in reach yet shows from afar: the next one of its branch does, and the queen. */
export function inSight(ranks: Ranks, c: Cell): boolean {
  if (c.skill === 'queen') return true
  if (!c.great) return false
  const branch = GREATS[skill(c.skill).section].find((b) => b.includes(c.skill))!
  return branch.findIndex((id) => !ranks[id]) === branch.indexOf(c.skill)
}

/** Ranks as they were in the first garden's shop, turned into cells worth about as much. */
export function ranksFromShop(old: Record<string, number>): Ranks {
  const had = (id: string) => old[id] ?? 0
  const out: Ranks = {}
  /** Gives a skill the cells that reach a level; what is left over, past its last level, goes on to the next. */
  const give = (id: SkillId, level: number) => {
    const most = skill(id).levels?.at(-1) ?? cellsOf(id)
    const n = cellsFor(id, Math.max(0, Math.round(level)))
    if (n) out[id] = Math.max(out[id] ?? 0, n)
    return Math.max(0, Math.round(level) - most)
  }
  give('gatherers', had('bees'))
  give('baskets', had('baskets'))
  give('wings', had('wings'))
  give('land', had('land'))
  give('eager-buds', had('seeds'))
  give('rich-meadow', had('breeze'))
  give('sweet-scent', Math.ceil(had('breeze') / 3))
  give('swift-scent', had('breeze') >= 2 ? 2 : 0)
  give('burst-scent', had('breeze') >= 2 ? 2 : 0)
  give('gusts', had('gusts'))
  give('pure-gold', had('gold'))
  give('soil', had('soil') / 4)
  return withRoots(out)
}

/** The same ranks, each cell with every cell that comes before it. */
/**
 * The ranks of a saved garden, without what the comb no longer has, in the order they were begun in: the prices of the small
 * cells hang on it (see `greatAt`).
 */
export const keptRanks = (ranks: Ranks): Ranks =>
  Object.fromEntries((Object.keys(ranks) as SkillId[]).flatMap((id) => {
    const x = BY_ID.get(id)
    return x && ranks[id] ? [[id, Math.min(ranks[id]!, x.names.length)]] : []
  }))
/** Puts the families bought back in the order they were found in, each in the place of another. */
export function familiesInOrder(ranks: Ranks, found: FamilyId[]): Ranks {
  const bought = (Object.keys(ranks) as SkillId[]).filter((id) => id.startsWith('cross-'))
  const at = (id: SkillId) => (found.indexOf(id.slice(6) as FamilyId) + 99) % 99
  const order = [...bought].sort((a, b) => at(a) - at(b))
  return Object.fromEntries((Object.keys(ranks) as SkillId[]).map((id) => (bought.includes(id) ? order[bought.indexOf(id)] : id)).map((id) => [id, ranks[id]]))
}
export function withRoots(ranks: Ranks): Ranks {
  const out = { ...ranks }
  for (const c of CELLS) {
    if ((out[c.skill] ?? 0) < c.n) continue
    for (let up = cellBefore(c); up; up = cellBefore(up)) out[up.skill] = Math.max(out[up.skill] ?? 0, up.n)
  }
  return out
}
