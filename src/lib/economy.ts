// Balancing numbers live here so tuning the game never touches game logic.
import { FAMILIES, SPECIES, familyOf, species, type FamilyId, type SpeciesId, type Tier } from './species'

const MINUTE = 60
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const YEAR = 365 * DAY

/*
 * The ladder: every flower has a level, from the Common Daisy at 1 up, chapter after chapter. Each
 * level up takes LEVEL_STEP times as long to grow and makes LEVEL_STEP times the honey. Tending bees (hives.ts) keeps pace: for every flower level there is a rank at which 90
 * bee visits bloom it, and the honey of your newest flowers buys the next rank: better flowers, more
 * honey, better skills, faster growth.
 */
export const LEVEL_STEP = 30

/**
 * A flower's level. The daisies climb from 1 to 5: their tier, with those sharing a tier splitting the
 * way to the next evenly (three of tier 3 are 3, 3 1/3 and 3 2/3). Every chapter after carries on where
 * the one before ended and climbs CHAPTER_LEVELS in even steps, in the order of SPECIES: so every
 * flower, a new chapter's first too, is a step up from the one found before it.
 */
export const flowerLevel = (id: SpeciesId) => LEVELS[id]
/** Levels each chapter after the daisies climbs. */
const CHAPTER_LEVELS: Record<Exclude<FamilyId, 'daisy'>, number> = { tulip: 2, rose: 1.5, lily: 1.5, bell: 1.75, iris: 3.07, orchid: 1.5 }
const LEVELS = (() => {
  const out = {} as Record<SpeciesId, number>
  let top = 0
  for (const { id: fam } of FAMILIES) {
    const kin = SPECIES.filter((x) => x.family === fam)
    kin.forEach((x, k) => {
      const peers = kin.filter((y) => y.tier === x.tier)
      out[x.id] = fam === 'daisy' ? x.tier + peers.indexOf(x) / peers.length : top + (CHAPTER_LEVELS[fam] * (k + 1)) / kin.length
    })
    top = out[kin[kin.length - 1].id]
  }
  return out
})()

/*
 * Growth: a flower blooms once it has collected enough growth points. Every planted flower
 * gains BASE_GROWTH_RATE points per second; visits from Tending bees add more (hives.ts).
 */
export const BASE_GROWTH_RATE = 1

/** Growth points a level-1 flower needs (one point is one second at the base rate). */
export const GROWTH_BASE = 6
/** Value multiplier by tier: rarer species are worth more. */
const TIER_VALUE: Record<Tier, number> = { 1: 1, 2: 2, 3: 5, 4: 12, 5: 40 }

/** How each family bends a flower's worth: daisies are cheap; roses, lilies, bells, irises and orchids ever dearer. */
const FAMILY_FACTORS: Record<FamilyId, { value: number }> = {
  daisy: { value: 0.6 },
  tulip: { value: 1.5 },
  rose: { value: 2 },
  lily: { value: 2.5 },
  bell: { value: 2.8 },
  iris: { value: 3 },
  orchid: { value: 4.5 },
}

/** Other flowers beside a grown rose grow this much slower, and give this much less pollen (thorns). */
export const THORN_SLOWDOWN = 0.5
export const THORN_POLLEN = 0.5
/** Petals each rose has, and seconds between its bites: each takes one petal off every rose in bloom beside it. */
export const ROSES: Partial<Record<SpeciesId, { petals: number; bite: number }>> = {
  'dog-rose': { petals: 5, bite: 10 },
  'red-rose': { petals: 5, bite: 5 },
  'white-rose': { petals: 8, bite: 10 },
  'tudor-rose': { petals: 8, bite: 4 },
  'black-baccara': { petals: 8, bite: 2.5 },
  'blue-rose': { petals: 10, bite: 5 },
}
/** Seconds a Dog Rose has to hold out among the four other roses to turn blue. */
export const ROSE_HOLD = 45
/** Longest step (seconds) roses fight in: they keep the peace while you are away. */
export const FIGHT_STEP = 5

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
/** Seconds a bee takes from one lily to its twin (at most a leg). */
export const DOOR_SECONDS = 0.5
/** Patches a path reaches from the hive at first; each rank of Longer paths adds one. */
export const BEE_PATH_LENGTH = 1
/** The most patches a path takes with every rank of Longer paths (the Mason bee adds one more). */
export const PATH_MOST = 12
/**
 * Seconds a flower rests after letting a seed go before a bee's pollen can make it seed again, the
 * same for every flower, so trying pairings stays quick. It stays in bloom all the while.
 */
export const SEED_REST_SECONDS = 10
/**
 * Tulips break like water flowing: a grown tulip touching a broken one breaks this many seconds
 * later, and passes it on the same way (see game.ts, spreadBreaks).
 */
export const BREAK_SECONDS = 30
/** Steps from where a break began at which it turns gold: the tulip it reaches breaks into a Bizarre. */
export const BIZARRE_ROAD = 5
/** One bee visit collects this many seconds' worth of a flower's honey rate. */
export const NECTAR_SECONDS = 10

/**
 * The wind's pace: seconds a puff from the meadow would take from a patch outside the field to a
 * patch outside its far side, slow enough to chase (it comes to rest before it leaves the field). A
 * flower's seed drifts, and lasts, that long.
 */
export const PUFF_SECONDS = 18
/** Seconds a meadow seed lasts before it is gone, somewhere over the field: a bit longer than pollen. Nothing lengthens it. */
export const MEADOW_SEED_LIFE = 12
/**
 * Seconds pollen lasts before it is gone, before Linger: the meadow's fades before it is halfway
 * across the field. Linger makes all pollen last longer, so gatherers have time to catch it.
 */
export const PUFF_LIFE = 7
/**
 * Wild pollen blows in a puff every this many seconds while fewer than WILD_PUFFS_AT_ONCE drift over
 * the field (a puff is gone once caught, or at the end of its life). Paced to the first
 * gatherer bee: its trip out to a puff and home, and its rest, take about as long, so it catches all
 * of it. Sweet scent brings more as the gatherers grow.
 */
export const WILD_PUFF_SECONDS = 5
export const WILD_PUFFS_AT_ONCE = 2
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
/** Each flower level above the first takes this many times longer to fill with pollen, up to the last daisy's. */
export const FILL_STEP = 3
/** Past FILL_KNEE (the Crown Daisy), each level takes only this many times longer: late flowers fill in minutes, not days. */
export const FILL_STEP_LATE = 1.5
export const FILL_KNEE = 5
/** How many times longer than a Common Daisy a flower takes to fill. */
export const fillTimes = (id: SpeciesId) =>
  FILL_STEP ** (Math.min(flowerLevel(id), FILL_KNEE) - 1) * FILL_STEP_LATE ** Math.max(0, flowerLevel(id) - FILL_KNEE)
/** Seconds before the meadow's first seed, once the hive has Meadow seeds. */
export const FIRST_SEED_SECONDS = 5
/** Seconds from one meadow seed blowing in to the next, whatever you hold or grow. */
export const SEED_SECONDS = 30
/** With a chapter finished and a seed of the next already here, the share of drifting seeds that are of it too. */
export const NEW_FAMILY_CHANCE = 0.25
/** A burst puff, clicked, pops into this many small puffs (each worth what it was), flying this far apart. */
export const BURST_PIECES = 5
export const BURST_SPREAD = 1.5
/** Swift pollen drifts this many times as fast as other pollen, and is worth this many times as much. */
export const SWIFT_SPEED = 3
export const SWIFT_WORTH = 10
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

/**
 * Most pollen drifting at once: past this, the oldest fade away early. A full field is the point
 * (lots to catch); this only keeps the game quick.
 */
export const MOST_PUFFS = 150

/** Seeds you can hold: one. A caught seed is planted (or thrown away) before you can catch another. */
export const SEED_BAG_SIZE = 1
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
/** Seconds a flower rests after letting a seed go: the same for every flower. */
export const seedRestOf = (_id: SpeciesId) => SEED_REST_SECONDS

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

/** Compact countdown text: "9s", "4m 30s", "7h 12m", "251d 6h", "12y 40d", "4.2 centuries", "35 millennia", "101B years". */
export function formatDuration(seconds: number): string {
  if (seconds === Infinity) return 'waiting'
  const s = Math.max(0, Math.ceil(seconds))
  // Two units, dropping the smaller one when it is zero ("30m", not "30m 0s").
  const two = (big: number, bigUnit: string, small: number, smallUnit: string) =>
    small ? `${big}${bigUnit} ${small}${smallUnit}` : `${big}${bigUnit}`
  if (s < MINUTE) return `${s}s`
  if (s < HOUR) return two(Math.floor(s / MINUTE), 'm', s % MINUTE, 's')
  if (s < DAY) return two(Math.floor(s / HOUR), 'h', Math.floor((s % HOUR) / MINUTE), 'm')
  if (s < YEAR) return two(Math.floor(s / DAY), 'd', Math.floor((s % DAY) / HOUR), 'h')
  const years = s / YEAR
  if (years < 100) return two(Math.floor(years), 'y', Math.floor((s % YEAR) / DAY), 'd')
  if (years >= 1e6) return `${formatNumber(years)} years`
  const [n, one, many] = years < 1000 ? [years / 100, 'century', 'centuries'] : [years / 1000, 'millennium', 'millennia']
  const short = n < 10 ? Math.floor(n * 10) / 10 : Math.floor(n)
  return `${short} ${short === 1 ? one : many}`
}


export function formatNumber(n: number): string {
  if (n < 1000) return n < 10 && n % 1 !== 0 ? n.toFixed(1) : Math.floor(n).toString()
  const units = ['K', 'M', 'B', 'T', 'Q', 'Qi', 'Sx', 'Sp']
  let i = -1
  while (n >= 1000 && i < units.length - 1) {
    n /= 1000
    i++
  }
  return n.toFixed(n < 10 ? 2 : n < 100 ? 1 : 0) + units[i]
}
