// Balancing numbers live here so tuning the game never touches game logic.
import type { Color, Pattern, Petals, Phenotype, Size } from './genetics'

const COLOR_MULT: Record<Color, number> = {
  white: 1.2, red: 1, yellow: 1, blue: 1,
  orange: 1.5, purple: 1.5, teal: 1.5,
  violet: 4, midnight: 10,
}
const PETAL_MULT: Record<Petals, number> = { five: 1, eight: 1.6, double: 5 }
const SIZE_MULT: Record<Size, number> = { small: 0.8, medium: 1, large: 1.4 }
const PATTERN_MULT: Record<Pattern, number> = { plain: 1, spotted: 1.8, striped: 6 }
const GROW_SECONDS: Record<Size, number> = { small: 6, medium: 9, large: 13 }

export const BASE_FLOWER_VALUE = 5
export const MUTATION_RATE = 0.03
export const BREED_POLLEN_COST = 10
/** Cuttings are exact clones (hidden genes included), so they cost pollen. */
export const CUTTING_POLLEN_COST = 5
export const WILD_SEED_COST = 10
export const SEED_SELL_VALUE = 1
export const STARTING_COINS = 10
export const STARTING_PLOTS = 3
export const MAX_OFFLINE_SECONDS = 8 * 60 * 60

export function flowerValue(p: Phenotype): number {
  return BASE_FLOWER_VALUE * COLOR_MULT[p.color] * PETAL_MULT[p.petals] * SIZE_MULT[p.size] * PATTERN_MULT[p.pattern]
}

/** Mature flowers produce pollen; rarer flowers produce more. */
export function pollenPerSecond(p: Phenotype): number {
  return flowerValue(p) / 25
}

export function growSeconds(p: Phenotype): number {
  return GROW_SECONDS[p.size]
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
