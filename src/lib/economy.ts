// Balancing numbers live here so tuning the game never touches game logic.
import { COLOR_TIER, type Pattern, type Petals, type Phenotype, type Size, type Tier } from './genetics'

/** Value multiplier by color tier: harder colors are worth more. */
const TIER_MULT: Record<Tier, number> = { 1: 1, 2: 1.5, 3: 2.5, 4: 5, 5: 12 }
const PETAL_MULT: Record<Petals, number> = { five: 1, eight: 1.6, double: 5 }
const SIZE_MULT: Record<Size, number> = { small: 0.8, medium: 1, large: 1.4 }
const PATTERN_MULT: Record<Pattern, number> = { plain: 1, spotted: 1.8, striped: 6 }

const MINUTE = 60
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Size stretches or shrinks the tier's grow time (small 6 s / medium 9 s / large 13 s at tier 1). */
const SIZE_GROW_FACTOR: Record<Size, number> = { small: 6 / 9, medium: 1, large: 13 / 9 }
/**
 * Grow time of a MEDIUM flower by color tier. Rarer colors take much longer;
 * tier 5 is set so the rarest flower (a large rainbow) takes exactly one year.
 * Speed-ups to buy are planned to make the top tiers reachable.
 */
const TIER_GROW_SECONDS: Record<Tier, number> = {
  1: 9,
  2: 45,
  3: 10 * MINUTE,
  4: 8 * HOUR,
  5: (365 * DAY) / SIZE_GROW_FACTOR.large,
}

export const BASE_FLOWER_VALUE = 5
export const MUTATION_RATE = 0.03
export const BREED_POLLEN_COST = 10
/** Cuttings are exact clones (hidden genes included), so they cost pollen. */
export const CUTTING_POLLEN_COST = 5
export const WILD_SEED_COST = 10
export const SEED_SELL_VALUE = 1
export const STARTING_COINS = 10
export const STARTING_PLOTS = 3
/** Offline pollen is capped at this much time; growth always uses the full real time away. */
export const MAX_OFFLINE_SECONDS = 8 * 60 * 60

export function flowerValue(p: Phenotype): number {
  return BASE_FLOWER_VALUE * TIER_MULT[COLOR_TIER[p.color]] * PETAL_MULT[p.petals] * SIZE_MULT[p.size] * PATTERN_MULT[p.pattern]
}

/** Mature flowers produce pollen; rarer flowers produce more. */
export function pollenPerSecond(p: Phenotype): number {
  return flowerValue(p) / 25
}

export function growSeconds(p: Phenotype): number {
  return TIER_GROW_SECONDS[COLOR_TIER[p.color]] * SIZE_GROW_FACTOR[p.size]
}

/** Compact countdown text: "9s", "4m 30s", "7h 12m", "251d 6h". */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds))
  if (s < MINUTE) return `${s}s`
  if (s < HOUR) return `${Math.floor(s / MINUTE)}m ${s % MINUTE}s`
  if (s < DAY) return `${Math.floor(s / HOUR)}h ${Math.floor((s % HOUR) / MINUTE)}m`
  return `${Math.floor(s / DAY)}d ${Math.floor((s % DAY) / HOUR)}h`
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
  return Math.round(25 * Math.pow(1.6, ownedPlots - STARTING_PLOTS))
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
