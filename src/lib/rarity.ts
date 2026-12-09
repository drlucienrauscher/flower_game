// Player-facing rarity levels. The rules work in species tiers; players only ever see these
// names and colors.
import { species, type SpeciesId, type Tier } from './species'

export interface Rarity {
  id: 'common' | 'rare' | 'super-rare' | 'epic' | 'mythic' | 'legendary'
  name: string
  /** Badge color. */
  color: string
}

/** All rarity levels, lowest first. */
export const RARITIES: Rarity[] = [
  { id: 'common', name: 'Common', color: '#9a9a9a' },
  { id: 'rare', name: 'Rare', color: '#4caa3c' },
  { id: 'super-rare', name: 'Super Rare', color: '#3a7ae0' },
  { id: 'epic', name: 'Epic', color: '#9a48d0' },
  { id: 'mythic', name: 'Mythic', color: '#e04848' },
  { id: 'legendary', name: 'Legendary', color: '#e8b820' },
]

const byId = (id: Rarity['id']) => RARITIES.find((r) => r.id === id)!

/** Rarity of each tier. Mythic is free for a future level between epic and legendary. */
export const TIER_RARITY: Record<Tier, Rarity> = {
  1: byId('common'),
  2: byId('rare'),
  3: byId('super-rare'),
  4: byId('epic'),
  5: byId('legendary'),
}

export const rarityOf = (id: SpeciesId): Rarity => TIER_RARITY[species(id).tier]
