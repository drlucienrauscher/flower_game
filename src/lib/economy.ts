// Balancing numbers live here so tuning the game never touches game logic.
import { familyOf, species, type FamilyId, type SpeciesId, type Tier } from './species'

const MINUTE = 60
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/*
 * Growth: a flower blooms once it has collected enough growth points. Every planted flower
 * gains BASE_GROWTH_RATE points per second; visits from Tending bees add more (hives.ts).
 */
export const BASE_GROWTH_RATE = 1

/** Growth points a species needs by tier (one point is one second at the base rate), before its family's factor. */
const TIER_GROWTH_NEEDED: Record<Tier, number> = { 1: 10, 2: 60, 3: 10 * MINUTE, 4: 2 * HOUR, 5: DAY }
/** Value multiplier by tier: rarer species are worth more. */
const TIER_VALUE: Record<Tier, number> = { 1: 1, 2: 2, 3: 5, 4: 12, 5: 40 }

/** How each family bends the tier numbers: daisies are quick and cheap; roses, lilies and orchids ever slower and dearer. */
const FAMILY_FACTORS: Record<FamilyId, { growth: number; value: number; honey: number }> = {
  daisy: { growth: 0.5, value: 0.6, honey: 1 },
  tulip: { growth: 1, value: 1.5, honey: 0.8 },
  rose: { growth: 2, value: 2, honey: 1.3 },
  lily: { growth: 3, value: 3, honey: 1.6 },
  orchid: { growth: 4, value: 4.5, honey: 2 },
}

/** Other flowers beside a grown rose grow this much slower (thorns). */
export const THORN_SLOWDOWN = 0.25

/** The field is a square grid; plots start locked except the centre row. */
export const FIELD_SIDE = 7
export const FIELD_CELLS = FIELD_SIDE * FIELD_SIDE

export const BASE_FLOWER_VALUE = 5
/** Honey output multiplies by this per tier. */
export const TIER_HONEY_GROWTH = 3
/** Honey rate of a tier-1 flower, before its family's factor (see NECTAR_SECONDS). */
const BASE_HONEY_RATE = 0.2
/** A seed of a species already in the codex costs this many times the flower's worth (flowerValue), in honey. */
export const CODEX_SEED_MULT = 5
/**
 * Except the Common Daisy: its seeds are free, the garden's endless supply. A daisy seed must never
 * cost honey: a garden with an empty jar and no flower in bloom could never make the honey to buy one.
 */
export const DAISY_SEED_PRICE = 0

/*
 * Bees: each hive stands on a field patch and its bees fly straight paths from it, out and back.
 * A bee gathers nectar from every flower in bloom it visits; it turns to honey in its own hive only
 * if the bee comes home carrying pollen. It carries the pollen of the last flower it touched;
 * a flower of the same family that it brings pollen to is pollinated and goes to seed. At the hive
 * the bee drops its pollen. Each hive's skill tree (hives.ts) adds paths, bees and more.
 */
/** Seconds a bee takes to fly from one patch of its path to the next. */
export const BEE_LEG_SECONDS = 2
/** Patches a path reaches from the hive at first; each rank of Longer paths adds one. */
export const BEE_PATH_LENGTH = 1
/** Seconds a pollinated flower takes to turn into a ripe seed head. */
export const POD_RIPEN_SECONDS = 10
/** One bee visit collects this many seconds' worth of a flower's honey rate. */
export const NECTAR_SECONDS = 10
/** Honey for the bird feeder (bought once). */
export const FEEDER_PRICE = 100

/** Most seeds the bag can hold. Plant or throw away seeds to make room. */
export const SEED_BAG_SIZE = 5
/** Most grown flowers the storage can hold. Stored flowers make no honey. */
export const STORAGE_SIZE = 6
/** A new garden has no honey: its bees make all of it, from flowers on their paths. */
export const STARTING_HONEY = 0
/** Bees fly for at most this much offline time; growth always uses the full real time away. */
export const MAX_OFFLINE_SECONDS = 8 * 60 * 60

const tierScale = (id: SpeciesId) => TIER_HONEY_GROWTH ** (species(id).tier - 1)
const factors = (id: SpeciesId) => FAMILY_FACTORS[familyOf(id)]

/**
 * A flower's worth: what its codex seed costs (times CODEX_SEED_MULT). Flowers are not sold, and
 * discoveries pay nothing: honey comes only from bees.
 */
export function flowerValue(id: SpeciesId): number {
  return BASE_FLOWER_VALUE * TIER_VALUE[species(id).tier] * factors(id).value
}

/** A flower's honey rate: x3 per tier, times the family's factor. A bee visit collects NECTAR_SECONDS of it. */
export function honeyPerSecond(id: SpeciesId): number {
  return BASE_HONEY_RATE * tierScale(id) * factors(id).honey
}

export function growthNeeded(id: SpeciesId): number {
  return TIER_GROWTH_NEEDED[species(id).tier] * factors(id).growth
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

/** Honey for a seed of a species already in the codex, so a line of flowers pulled up is never lost. */
export function codexSeedPrice(id: SpeciesId): number {
  if (id === 'common-daisy') return DAISY_SEED_PRICE
  return Math.round(flowerValue(id) * CODEX_SEED_MULT)
}
