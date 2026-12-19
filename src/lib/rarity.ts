// How rare a flower is. Every family has four kinds, one of each rarity, from common to legendary.
import { species, type SpeciesId, type Tier } from './species'

export interface Rarity {
  name: string
  /** Badge color. */
  color: string
}

const RARITIES: Record<Tier, Rarity> = {
  1: { name: 'Common', color: '#9a9a9a' },
  2: { name: 'Rare', color: '#3a7ae0' },
  3: { name: 'Epic', color: '#9a48d0' },
  4: { name: 'Legendary', color: '#e8b820' },
}

export const rarityOf = (id: SpeciesId): Rarity => RARITIES[species(id).tier]
