// Balancing numbers live here so tuning the game never touches game logic.
import { familyOf, species, type FamilyId, type SpeciesId, type Tier } from './species'

const MINUTE = 60
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/*
 * Growth: a flower blooms once it has collected enough growth points. Every planted flower
 * gains BASE_GROWTH_RATE points per second. Watering makes it grow faster until it blooms.
 */
export const BASE_GROWTH_RATE = 1
/** How long every can takes to refill after use (before skills). */
export const CAN_REFILL_SECONDS = 10

/** Growth points a species needs by tier (one point is one second at the base rate), before its family's factor. */
const TIER_GROWTH_NEEDED: Record<Tier, number> = { 1: 15, 2: 90, 3: 10 * MINUTE, 4: 2 * HOUR, 5: DAY }
/** Value multiplier by tier: rarer species are worth more. */
const TIER_VALUE: Record<Tier, number> = { 1: 1, 2: 2, 3: 5, 4: 12, 5: 40 }

/** How each family bends the tier numbers: daisies are quick and cheap, roses slow and dear. */
const FAMILY_FACTORS: Record<FamilyId, { growth: number; value: number; pollen: number }> = {
  daisy: { growth: 0.5, value: 0.6, pollen: 1 },
  tulip: { growth: 1, value: 1.5, pollen: 0.8 },
  rose: { growth: 2, value: 2, pollen: 1.3 },
}

/** Other flowers beside a grown rose grow this much slower (thorns). */
export const THORN_SLOWDOWN = 0.25
/** A grown daisy seeds a Common Daisy into an empty patch beside it about once in this many seconds. */
export const DAISY_SPREAD_SECONDS = 3 * MINUTE

/** The field is a square grid; plots start locked except the three in the middle of the centre row. */
export const FIELD_SIDE = 5
export const FIELD_CELLS = FIELD_SIDE * FIELD_SIDE

export const BASE_FLOWER_VALUE = 5
/** Pollen to breed two tier-1 flowers. Each tier up (of the higher parent) multiplies it by TIER_POLLEN_GROWTH. */
export const BREED_POLLEN_COST = 10
/** Pollen output and breeding cost both multiply by this per tier, so a flower earns its own breed in about a minute at any tier. */
export const TIER_POLLEN_GROWTH = 3
/** Pollen per second of a tier-1 flower, before its family's factor. */
const BASE_POLLEN_RATE = 0.2
/**
 * Seeds the shop sells, in shelf order. Every garden starts with one Common Daisy; the other
 * families are bought here with coins earned from selling flowers.
 */
export const SHOP_SEEDS: { species: SpeciesId; cost: number }[] = [
  { species: 'common-daisy', cost: 0 },
  { species: 'red-tulip', cost: 30 },
  { species: 'yellow-tulip', cost: 30 },
  { species: 'dog-rose', cost: 100 },
]

/*
 * Bees: they live in the hive and do the breeding. A bee picks a grown flower that stands beside a
 * grown flower of the same family, flies over and pollinates it (paying the cross's pollen from the
 * hive). The flower then grows a seed pod; once ripe, the player harvests its seed.
 */
/** Seconds a bee takes to fly to a flower and pollinate it. */
export const BEE_TRIP_SECONDS = 12
/** Seconds an idle bee waits in the hive before it looks for a flower again. */
export const BEE_REST_SECONDS = 3
/** Seconds a seed pod takes to ripen after pollination. */
export const POD_RIPEN_SECONDS = 20

/** A beehive: it holds the garden's pollen and its bees; pollen made while it is full is lost. */
export interface Hive {
  name: string
  /** Coins to upgrade to this hive (the first one comes with the garden). */
  cost: number
  /** Most pollen it holds. */
  capacity: number
  /** Bees living in it. */
  bees: number
}

/**
 * Hives in upgrade order; GameState.hive is the index of the one owned. The starting skep holds
 * enough for crosses of parents up to tier 2 (30 pollen); tier 3 parents (90) need the wooden hive.
 */
export const HIVES: Hive[] = [
  { name: 'Straw skep', cost: 0, capacity: 40, bees: 1 },
  { name: 'Wooden hive', cost: 150, capacity: 400, bees: 2 },
  { name: 'Bee house', cost: 1_500, capacity: 1_500, bees: 3 },
  { name: 'Apiary', cost: 15_000, capacity: 5_000, bees: 5 },
]

/** Most seeds the bag can hold. Plant or sell seeds to make room. */
export const SEED_BAG_SIZE = 5
/** Most grown flowers the storage can hold. Stored flowers make no pollen. */
export const STORAGE_SIZE = 6
export const SEED_SELL_VALUE = 1
export const STARTING_COINS = 10
export const STARTING_PLOTS = 3
/** Offline pollen is capped at this much time; growth always uses the full real time away. */
export const MAX_OFFLINE_SECONDS = 8 * 60 * 60

const tierScale = (id: SpeciesId) => TIER_POLLEN_GROWTH ** (species(id).tier - 1)
const factors = (id: SpeciesId) => FAMILY_FACTORS[familyOf(id)]

/** Coins a grown flower sells for before skills. */
export function flowerValue(id: SpeciesId): number {
  return BASE_FLOWER_VALUE * TIER_VALUE[species(id).tier] * factors(id).value
}

/** Mature flowers produce pollen: x3 per tier, times the family's factor. */
export function pollenPerSecond(id: SpeciesId): number {
  return BASE_POLLEN_RATE * tierScale(id) * factors(id).pollen
}

/** Pollen a bee spends crossing two flowers: BREED_POLLEN_COST x3 per tier of the higher-tier parent (10, 30, 90, 270, 810). */
export function breedCost(a: SpeciesId, b: SpeciesId): number {
  return BREED_POLLEN_COST * Math.max(tierScale(a), tierScale(b))
}

export function growthNeeded(id: SpeciesId): number {
  return TIER_GROWTH_NEEDED[species(id).tier] * factors(id).growth
}

export type CanId = 'tin' | 'copper' | 'silver' | 'gold'

export interface WateringCan {
  id: CanId
  name: string
  /** Coins to buy, once. */
  cost: number
  /** A watered flower grows this many times faster until it blooms. */
  power: number
}

/**
 * Watering cans, cheapest first. A watering lasts until the flower blooms, and every can refills
 * in CAN_REFILL_SECONDS; only their power differs.
 */
export const WATERING_CANS: WateringCan[] = [
  { id: 'tin', name: 'Tin can', cost: 50, power: 2 },
  { id: 'copper', name: 'Copper can', cost: 500, power: 5 },
  { id: 'silver', name: 'Silver can', cost: 5_000, power: 20 },
  { id: 'gold', name: 'Gold can', cost: 50_000, power: 100 },
]

/** Compact countdown text: "9s", "4m 30s", "7h 12m", "251d 6h". */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds))
  // Two units, dropping the smaller one when it is zero ("30m", not "30m 0s").
  const two = (big: number, bigUnit: string, small: number, smallUnit: string) =>
    small ? `${big}${bigUnit} ${small}${smallUnit}` : `${big}${bigUnit}`
  if (s < MINUTE) return `${s}s`
  if (s < HOUR) return two(Math.floor(s / MINUTE), 'm', s % MINUTE, 's')
  if (s < DAY) return two(Math.floor(s / HOUR), 'h', Math.floor((s % HOUR) / MINUTE), 'm')
  return two(Math.floor(s / DAY), 'd', Math.floor((s % DAY) / HOUR), 'h')
}

/** Bonus coins the first time a species blooms. */
export function discoveryBonus(id: SpeciesId): number {
  return Math.round(flowerValue(id) * 2)
}

export function plotCost(ownedPlots: number): number {
  return Math.round(25 * Math.pow(1.3, ownedPlots - STARTING_PLOTS))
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
