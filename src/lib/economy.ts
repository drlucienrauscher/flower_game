// Balancing numbers live here so tuning the game never touches game logic.
import { COLOR_TIER, type Color, type Pattern, type Petals, type Phenotype, type Size, type Tier } from './genetics'

/** Value multiplier by color tier: harder colors are worth more. */
const TIER_MULT: Record<Tier, number> = { 1: 1, 2: 1.5, 3: 2.5, 4: 5, 5: 12 }
const PETAL_MULT: Record<Petals, number> = { five: 1, eight: 1.6, double: 5 }
const SIZE_MULT: Record<Size, number> = { small: 0.8, medium: 1, large: 1.4 }
const PATTERN_MULT: Record<Pattern, number> = { plain: 1, spotted: 1.8, striped: 6 }

const MINUTE = 60
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/*
 * Growth: a flower blooms once it has collected enough growth points. Every planted flower
 * gains BASE_GROWTH_RATE points per second. Watering cans add growth in chunks.
 */
export const BASE_GROWTH_RATE = 1

/** Size stretches or shrinks the growth needed (small 6 / medium 9 / large 13 at tier 1). */
const SIZE_GROW_FACTOR: Record<Size, number> = { small: 6 / 9, medium: 1, large: 13 / 9 }
/**
 * Growth points a MEDIUM flower needs, by color tier. At the base rate one point takes one
 * second, so tier 5 is set for the rarest flower (a large rainbow) to take a year unboosted.
 */
const TIER_GROWTH_NEEDED: Record<Tier, number> = {
  1: 9,
  2: 45,
  3: 10 * MINUTE,
  4: 8 * HOUR,
  5: (365 * DAY) / SIZE_GROW_FACTOR.large,
}

/** The field is a square grid; plots start locked except the three in the middle of the centre row. */
export const FIELD_SIDE = 5
export const FIELD_CELLS = FIELD_SIDE * FIELD_SIDE

export const BASE_FLOWER_VALUE = 5
export const MUTATION_RATE = 0.03
/** Pollen to breed two tier-1 flowers. Each tier up (of the higher parent) multiplies it by TIER_POLLEN_GROWTH. */
export const BREED_POLLEN_COST = 10
/** Pollen output and breeding cost both multiply by this per color tier, so a flower earns its own breed in about a minute at any tier. */
export const TIER_POLLEN_GROWTH = 3
/** Pollen per second of a medium, plain, five-petal tier-1 flower. */
const BASE_POLLEN_RATE = 0.2
/** Most seeds the bag can hold. Plant or sell seeds to make room. */
export const SEED_BAG_SIZE = 20
/** Price of a white or black seed (tier 3). */
export const SHOP_SEED_COST = 250
/** The free unknown seed turns out to be one of these, at random (pure, basic traits). */
export const UNKNOWN_SEED_COLORS: Color[] = ['red', 'yellow', 'blue']
/** Colored seeds the shop sells, in shelf order, with their price in coins. */
export const SHOP_SEEDS: { color: Color; cost: number }[] = [
  { color: 'white', cost: SHOP_SEED_COST },
  { color: 'black', cost: SHOP_SEED_COST },
]
export const SEED_SELL_VALUE = 1
export const STARTING_COINS = 10
export const STARTING_PLOTS = 3
/** Offline pollen is capped at this much time; growth always uses the full real time away. */
export const MAX_OFFLINE_SECONDS = 8 * 60 * 60

export function flowerValue(p: Phenotype): number {
  return BASE_FLOWER_VALUE * TIER_MULT[COLOR_TIER[p.color]] * PETAL_MULT[p.petals] * SIZE_MULT[p.size] * PATTERN_MULT[p.pattern]
}

const tierScale = (p: Phenotype) => TIER_POLLEN_GROWTH ** (COLOR_TIER[p.color] - 1)

/** Mature flowers produce pollen: x3 per color tier, times the same petal, size and pattern multipliers as value. */
export function pollenPerSecond(p: Phenotype): number {
  return BASE_POLLEN_RATE * tierScale(p) * PETAL_MULT[p.petals] * SIZE_MULT[p.size] * PATTERN_MULT[p.pattern]
}

/** Pollen to breed two flowers: BREED_POLLEN_COST x3 per tier of the higher-tier parent (10, 30, 90, 270, 810). */
export function breedCost(a: Phenotype, b: Phenotype): number {
  return BREED_POLLEN_COST * Math.max(tierScale(a), tierScale(b))
}

export function growthNeeded(p: Phenotype): number {
  return TIER_GROWTH_NEEDED[COLOR_TIER[p.color]] * SIZE_GROW_FACTOR[p.size]
}

export type CanId = 'tin' | 'copper' | 'silver' | 'gold'

export interface WateringCan {
  id: CanId
  name: string
  /** Coins to buy, once. */
  cost: number
  /** Growth points one watering adds (seconds of base growth). */
  growth: number
  /** Seconds the can needs to refill after use. */
  refill: number
}

/**
 * Watering cans, cheapest first. Each tier gives 10-12x the growth of the one before for 10x the
 * price, and refills in a fraction of the growth it adds, so owning more cans means more watering.
 */
export const WATERING_CANS: WateringCan[] = [
  { id: 'tin', name: 'Tin can', cost: 50, growth: MINUTE, refill: 30 },
  { id: 'copper', name: 'Copper can', cost: 500, growth: 10 * MINUTE, refill: 2 * MINUTE },
  { id: 'silver', name: 'Silver can', cost: 5_000, growth: 2 * HOUR, refill: 10 * MINUTE },
  { id: 'gold', name: 'Gold can', cost: 50_000, growth: DAY, refill: 30 * MINUTE },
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

/** Bonus coins the first time a phenotype blooms. */
export function discoveryBonus(p: Phenotype): number {
  return Math.round(flowerValue(p) * 2)
}

/** Buying a seed of an already-discovered type from the codex. */
export function codexSeedCost(p: Phenotype): number {
  return Math.max(15, Math.round(flowerValue(p) * 4))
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
