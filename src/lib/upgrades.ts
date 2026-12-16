// Everything pollen buys. Each upgrade has ranks, a price that climbs by the same step every rank, and
// one line saying what it does now.
import { formatTimes } from './format'
import { FAMILIES, type FamilyId } from './species'

export type LikeId = `like-${FamilyId}`
export type UpgradeId =
  | 'bees' | 'wings' | 'baskets' | 'species' | 'soil' | 'land' | 'seeds'
  | 'net' | 'breeze' | 'gusts' | 'gold' | 'mix' | LikeId

export type Page = 'hive' | 'garden' | 'flowers'

export interface Upgrade {
  id: UpgradeId
  name: string
  /** Which page of the shop it is on. */
  page: Page
  ranks: number
  price: number
  step: number
  now: (n: number) => string
  /** Not in the shop until a flower of this family is found. */
  family?: FamilyId
}

/** The hive's bees, one kind after another: each brings home twice what the last one did. */
export const BEES = ['honeybee', 'bumblebee', 'mason-bee', 'carpenter-bee', 'orchid-bee'] as const
export type BeeId = (typeof BEES)[number]
export const BEE_NAMES: Record<BeeId, string> = {
  honeybee: 'Honeybees', bumblebee: 'Bumblebees', 'mason-bee': 'Mason bees', 'carpenter-bee': 'Carpenter bees', 'orchid-bee': 'Orchid bees',
}
/** Widths of the garden, in patches. */
export const LANDS = [3, 5, 7] as const

export const soilTimes = (n: number) => 1.35 ** n
export const wingSpeed = (n: number) => 1.15 ** n
export const basketOf = (n: number) => 2 + n
export const seedEvery = (n: number) => 11 * 0.91 ** n
export const netReach = (n: number) => 0.5 + 0.14 * n
export const breezeTimes = (n: number) => 1 + 0.3 * n
export const gustEvery = (n: number) => 100 * 0.9 ** (n - 1)
export const goldChance = (n: number) => 0.03 + 0.02 * n
/** How much an upgraded like counts for, against a plain one. */
export const likeTimes = (n: number) => 1 + 0.25 * n

const percent = (x: number) => `${Math.round(x * 100)}%`

export const UPGRADES: Upgrade[] = [
  { id: 'bees', name: 'Gatherer bees', page: 'hive', ranks: 16, price: 12, step: 7, now: (n) => (n === 1 ? '1 bee' : `${n} bees`) },
  { id: 'wings', name: 'Quick wings', page: 'hive', ranks: 10, price: 90, step: 14, now: (n) => `Speed ×${formatTimes(wingSpeed(n))}` },
  { id: 'baskets', name: 'Big baskets', page: 'hive', ranks: 10, price: 60, step: 14, now: (n) => `${basketOf(n)} puffs a trip` },
  { id: 'species', name: 'New bees', page: 'hive', ranks: 4, price: 20000, step: 3000, now: (n) => `${BEE_NAMES[BEES[n]]}, ×${2 ** n}` },
  { id: 'land', name: 'More garden', page: 'garden', ranks: 2, price: 200, step: 400, now: (n) => `${LANDS[n]} × ${LANDS[n]} patches` },
  { id: 'seeds', name: 'Seed wind', page: 'garden', ranks: 12, price: 80, step: 12, now: (n) => `A seed every ${seedEvery(n).toFixed(1)}s` },
  { id: 'breeze', name: 'Meadow breeze', page: 'garden', ranks: 14, price: 40, step: 10, now: (n) => `Wild pollen ×${formatTimes(breezeTimes(n))}` },
  { id: 'gusts', name: 'Meadow gusts', page: 'garden', ranks: 8, price: 900, step: 25, now: (n) => (n ? `A gust every ${Math.round(gustEvery(n))}s` : 'No gusts yet') },
  { id: 'gold', name: 'Golden pollen', page: 'garden', ranks: 9, price: 300, step: 18, now: (n) => `${percent(goldChance(n))} is golden` },
  { id: 'net', name: 'Wide sweep', page: 'garden', ranks: 6, price: 70, step: 60, now: (n) => `Your reach ×${formatTimes(netReach(n) / netReach(0))}` },
  { id: 'soil', name: 'Rich soil', page: 'flowers', ranks: 100, price: 40, step: 2.35, now: (n) => `All flowers ×${formatTimes(soilTimes(n))}` },
  { id: 'mix', name: 'Mixed borders', page: 'flowers', ranks: 20, price: 250, step: 18, now: (n) => `+${percent(0.25 * likeTimes(n))} for each other kind beside` },
  ...FAMILIES.map((f, k): Upgrade => ({
    id: `like-${f.id}`, name: f.like, page: 'flowers', ranks: 20, price: 150 * 30 ** k, step: 16, family: f.id,
    now: (n) => `Bonus ×${formatTimes(likeTimes(n))}`,
  })),
]

export const upgrade = (id: UpgradeId): Upgrade => UPGRADES.find((u) => u.id === id)!
