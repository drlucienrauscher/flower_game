// Balancing numbers live here so tuning the game never touches game logic.
import { FAMILIES, familyOf, species, type FamilyId, type SpeciesId, type Tier } from './species'

const MINUTE = 60
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/*
 * The ladder: every flower has a level, its tier plus its family's place (the Common Daisy is 1, the
 * Ghost Orchid 9). Each level up takes LEVEL_STEP times as long to grow and makes LEVEL_STEP times
 * the honey, and each rank of Tending bees (hives.ts) makes bee visits give LEVEL_STEP times the
 * growth for LEVEL_STEP times the honey. So with Tending one rank below a flower's level, every flower
 * takes about the same time to grow, and the honey of your newest flowers buys the next rank: better
 * flowers, more honey, better skills, faster growth.
 */
export const LEVEL_STEP = 10

/** A flower's level: its tier plus its family's place in FAMILIES (daisies 0 ... orchids 5). */
export const flowerLevel = (id: SpeciesId) => species(id).tier + FAMILIES.findIndex((f) => f.id === familyOf(id))

/*
 * Growth: a flower blooms once it has collected enough growth points. Every planted flower
 * gains BASE_GROWTH_RATE points per second; visits from Tending bees add more (hives.ts).
 */
export const BASE_GROWTH_RATE = 1

/** Growth points a level-1 flower needs (one point is one second at the base rate). */
export const GROWTH_BASE = 6
/** Value multiplier by tier: rarer species are worth more. */
const TIER_VALUE: Record<Tier, number> = { 1: 1, 2: 2, 3: 5, 4: 12, 5: 40 }

/** How each family bends a flower's worth: daisies are cheap; roses, irises, lilies and orchids ever dearer. */
const FAMILY_FACTORS: Record<FamilyId, { value: number }> = {
  daisy: { value: 0.6 },
  tulip: { value: 1.5 },
  rose: { value: 2 },
  iris: { value: 2.5 },
  lily: { value: 3 },
  orchid: { value: 4.5 },
}

/** Other flowers beside a grown rose grow this much slower (thorns). */
export const THORN_SLOWDOWN = 0.25

/** The field is a square grid; plots start locked except the centre row. */
export const FIELD_SIDE = 7
export const FIELD_CELLS = FIELD_SIDE * FIELD_SIDE

export const BASE_FLOWER_VALUE = 5
/** Honey rate of a level-1 flower (see NECTAR_SECONDS); LEVEL_STEP times more per level. */
const BASE_HONEY_RATE = 0.2

/*
 * Bees: each hive stands on a field patch and its bees fly straight paths from it, out and back.
 * A bee takes the pollen of every flower full of it that it visits, home to its hive. It also
 * carries on the pollen of the last flower it took pollen from;
 * a flower of the same family that it brings pollen to is pollinated and lets a seed drift off. At the hive
 * the bee drops its pollen. Each hive's skill tree (hives.ts) adds paths, bees and more.
 */
/** Seconds a bee takes to fly from one patch of its path to the next. */
export const BEE_LEG_SECONDS = 3
/** Patches a path reaches from the hive at first; each rank of Longer paths adds one. */
export const BEE_PATH_LENGTH = 1
/**
 * Seconds a first-tier flower rests after letting a seed go before a bee's pollen can make it seed
 * again; each tier up rests SEED_REST_STEP times as long (Quick seeding makes it shorter). It stays
 * in bloom all the while.
 */
export const SEED_REST_SECONDS = 30
export const SEED_REST_STEP = 3
/**
 * Tulips break like water flowing: a grown tulip touching a broken one breaks this many seconds
 * later, and passes it on the same way (see game.ts, spreadBreaks).
 */
export const BREAK_SECONDS = 15
/** Steps from where a break began at which it turns gold: the tulip it reaches breaks into a Bizarre. */
export const BIZARRE_ROAD = 5
/** One bee visit collects this many seconds' worth of a flower's honey rate. */
export const NECTAR_SECONDS = 10

/**
 * Seconds a puff takes to drift from where it starts to where it ends: across the field, for the
 * meadow's, slow enough to chase. Seeds last that long.
 */
export const PUFF_SECONDS = 18
/**
 * Seconds pollen lasts before it is gone, before Linger: the meadow's fades before it is halfway
 * across the field. Linger makes all pollen last longer, so gatherers have time to catch it.
 */
export const PUFF_LIFE = 7
/**
 * Wild pollen blows in a puff every this many seconds while fewer than WILD_PUFFS_AT_ONCE drift over
 * the field (a puff is gone once caught, or blown away after PUFF_SECONDS). So catching puffs
 * quickly brings more.
 */
export const WILD_PUFF_SECONDS = 2
export const WILD_PUFFS_AT_ONCE = 3
/** Honey a puff of wild pollen makes, caught by you or a bee. */
export const WILD_PUFF_HONEY = 1
/**
 * A flower in bloom fills with pollen for this long; then it glows, full, and its pollen waits for a
 * bee to take it (it never blows away by itself: Knock loose shakes some free).
 */
export const FILL_SECONDS = 5
/**
 * A flower left full this many seconds with no bee coming has its pollen loosened by the wind: a puff
 * worth WIND_SHARE of it drifts off, and it fills again. Far less than a bee brings, but something.
 */
export const WIND_SECONDS = 30
export const WIND_SHARE = 0.5
/** Each flower level above the first takes this many times longer to fill with pollen. */
export const FILL_STEP = 2
/**
 * Seeds drift in one at a time too: once a seed is gone (caught or blown away), the next comes
 * FIRST_SEED_WAITS[n] seconds later while you have n < FIRST_SEEDS seeds and flowers together.
 */
/**
 * Seconds before the meadow's first seeds, once the hive has Meadow seeds: the first soon after you
 * buy it, the second (counted once the first is gone) a little later. A seed missed comes again
 * after the same wait.
 */
export const FIRST_SEED_WAITS = [5, 20]
/** Seeds and flowers (in the bag and on the field together) that the meadow's seeds come quickly for. */
export const FIRST_SEEDS = 2
/**
 * Seconds after a seed is gone before the next, once you have FIRST_SEEDS seeds and flowers: rare,
 * since from then on new seeds come from your own flowers, pollinated by your bees.
 */
export const SEED_SECONDS = 600
/**
 * Once a family's Epic flower is found, this share of drifting seeds is of the next family; each
 * flower discovered after that adds NEW_FAMILY_STEP, up to NEW_FAMILY_MOST.
 */
export const NEW_FAMILY_CHANCE = 0.25
export const NEW_FAMILY_STEP = 0.1
export const NEW_FAMILY_MOST = 0.75
/** A burst puff, clicked, pops into this many small puffs (each worth what it was), flying this far apart. */
export const BURST_PIECES = 5
export const BURST_SPREAD = 1.5
/** Swift pollen drifts this many times as fast as other pollen, and is worth this many times as much. */
export const SWIFT_SPEED = 3
export const SWIFT_WORTH = 10
/** Bitter pollen is worth this many times as much, but catching it draws a wasp to the field. */
export const BITTER_WORTH = 25
/**
 * Shimmering pollen, caught, starts a shimmer for SHIMMER_SECONDS (Long shimmer adds more): wild
 * pollen blows in SHIMMER_FLOW times as often, SHIMMER_MORE more at once, and flowers fill with
 * pollen SHIMMER_FILL times as fast. Nothing is worth more: there is just more of it.
 */
export const SHIMMER_SECONDS = 10
export const SHIMMER_FLOW = 3
export const SHIMMER_MORE = 3
export const SHIMMER_FILL = 2
/** Chance that a wild puff is golden: worth GOLDEN_HONEY. */
export const GOLDEN_CHANCE = 1 / 30
/** Honey a golden puff is worth: a lot at the start, when pollen is clicked most. */
export const GOLDEN_HONEY = 5
/** Pollen drifting within this many patches of the hive (pulled in) or a gatherer bee is caught. */
export const CATCH_REACH = 0.3

// Wasps. They come once the hive has its Worker bee, in from the field's edge, and chase your bees
// out on the field (path bees and gatherers). A bee stung as often as its health (BEE_HEALTH, in
// hives.ts) drops its pollen and flees home for STUNG_SECONDS. Click a wasp to swat it; guard bees
// fight them for you.
/** Seconds after the first Worker bee before the first wasp is sighted (it comes WASP_WARN_SECONDS later). */
export const WASP_FIRST_SECONDS = 15
/** Seconds a warning shows at the field's edge, where a wasp will fly in, before it comes. */
export const WASP_WARN_SECONDS = 5
/** Seconds between wasps at first; the more the comb has grown, the sooner they come (WASP_LEAST_SECONDS at most often). */
export const WASP_SECONDS = 90
export const WASP_LEAST_SECONDS = 40
/** How fast a wasp flies, in patches a second: slow enough to swat, faster than a path bee; gatherers outfly it. */
export const WASP_SPEED = 0.6
/** Bees a wasp stings before it leaves the field, and seconds it stays at most. */
export const WASP_STINGS = 3
export const WASP_STAY = 60
/** Seconds between a wasp's stings. */
export const WASP_STING_SECONDS = 1.5
/** How close (in patches) a wasp or guard must be to sting. */
export const STING_REACH = 0.35
/** Cells of the comb (guard cells aside) for each doubling of a wasp's health; one more wasp at a time every twice as many. */
export const WASP_CELLS = 8
export const MOST_WASPS = 4
/** Seconds a bee stung down stays home before it flies again (every species alike). */
export const STUNG_SECONDS = 60
/**
 * Most pollen drifting at once: past this, the oldest fade away early. A full field is the point
 * (lots to catch); this only keeps the game quick.
 */
export const MOST_PUFFS = 150

/** Most seeds the bag can hold. Plant or throw away seeds to make room. */
export const SEED_BAG_SIZE = 5
/** A new garden has no honey: its bees make all of it, from flowers on their paths. */
export const STARTING_HONEY = 0
/** Bees fly for at most this much offline time; growth always uses the full real time away. */
export const MAX_OFFLINE_SECONDS = 8 * 60 * 60

const levelScale = (id: SpeciesId) => LEVEL_STEP ** (flowerLevel(id) - 1)
const factors = (id: SpeciesId) => FAMILY_FACTORS[familyOf(id)]

/**
 * A flower's worth, by tier and family: how rare and prized it is. Flowers are not sold, and
 * discoveries pay nothing: honey comes only from bees.
 */
export function flowerValue(id: SpeciesId): number {
  return BASE_FLOWER_VALUE * TIER_VALUE[species(id).tier] * factors(id).value
}

/** A flower's honey rate: LEVEL_STEP times more per level. A bee visit collects NECTAR_SECONDS of it. */
export function honeyPerSecond(id: SpeciesId): number {
  return BASE_HONEY_RATE * levelScale(id)
}

/** Growth points a flower needs to bloom: LEVEL_STEP times more per level. */
/** Seconds a flower rests after letting a seed go, before Quick seeding: longer the higher its tier. */
export const seedRestOf = (id: SpeciesId) => SEED_REST_SECONDS * SEED_REST_STEP ** (species(id).tier - 1)

export function growthNeeded(id: SpeciesId): number {
  return GROWTH_BASE * levelScale(id)
}

/**
 * The watering cans, taken out of the game on 2026-12-12 (the Tin can first, then all of them: bees
 * tend growing flowers instead), with the honey each cost, paid back to old saves that held one.
 */
export const REMOVED_CANS: Record<string, number> = {
  tin: 60, copper: 600, brass: 4_500, silver: 18_000, gold: 150_000, crystal: 1_200_000, cloud: 9_000_000,
}

/** Compact countdown text: "9s", "4m 30s", "7h 12m", "251d 6h". */
export function formatDuration(seconds: number): string {
  if (seconds === Infinity) return 'waiting'
  const s = Math.max(0, Math.ceil(seconds))
  // Two units, dropping the smaller one when it is zero ("30m", not "30m 0s").
  const two = (big: number, bigUnit: string, small: number, smallUnit: string) =>
    small ? `${big}${bigUnit} ${small}${smallUnit}` : `${big}${bigUnit}`
  if (s < MINUTE) return `${s}s`
  if (s < HOUR) return two(Math.floor(s / MINUTE), 'm', s % MINUTE, 's')
  if (s < DAY) return two(Math.floor(s / HOUR), 'h', Math.floor((s % HOUR) / MINUTE), 'm')
  return two(Math.floor(s / DAY), 'd', Math.floor((s % DAY) / HOUR), 'h')
}


export function formatNumber(n: number): string {
  if (n < 1000) return n < 10 && n % 1 !== 0 ? n.toFixed(1) : Math.floor(n).toString()
  const units = ['K', 'M', 'B', 'T', 'Qa', 'Qi']
  let i = -1
  while (n >= 1000 && i < units.length - 1) {
    n /= 1000
    i++
  }
  return n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0) + units[i]
}
