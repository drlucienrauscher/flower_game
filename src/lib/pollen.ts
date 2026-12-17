// The kinds of pollen, as the codex shows them: each family's own, and what blows in from the meadow.
import { ICONS } from './icons'
import { POLLEN } from './paint'
import { sprite, type PixelGrid } from './pixel'
import { FAMILIES, type FamilyId } from './species'

export type PollenId = FamilyId | 'wild' | 'swift' | 'burst' | 'shimmer' | 'golden'

export interface PollenKind {
  id: PollenId
  name: string
  lore: string
  picture: () => PixelGrid
}

const FAMILY_LORE: Record<FamilyId, string> = {
  daisy: 'A daisy is not one flower but hundreds: every speck of its golden eye is a floret of its own, each with its own pollen.',
  tulip: 'Many tulips hide anthers so dark they are nearly black, a dusting of soot at the heart of all that red.',
  rose: 'Wild roses make no nectar at all. Bees come for the pollen alone, and shake it loose with the hum of their wings.',
  lily: 'Rust-orange and stubborn: lily pollen stains cloth for good, and florists pluck the anthers before a bouquet leaves the shop.',
  bell: 'Bumblebees climb right inside a foxglove\'s bell and back out dusted all over, carrying it to the next spire.',
  iris: 'An iris keeps its pollen under a petal-like flap. A bee must crawl beneath it, and the flower brushes her back as she goes.',
}

const ONE: Record<FamilyId, string> = { daisy: 'Daisy', tulip: 'Tulip', rose: 'Rose', lily: 'Lily', bell: 'Bell', iris: 'Iris' }

const familyPicture = (f: FamilyId) => () => {
  const [edge, body] = POLLEN[f]
  return sprite(['.bb..', 'bWbbe', 'bbbbe', '.eee.'], { b: body, e: edge, W: '#fffbe0' })
}

export const POLLEN_KINDS: PollenKind[] = [
  ...FAMILIES.map((f): PollenKind => ({ id: f.id, name: `${ONE[f.id]} pollen`, lore: FAMILY_LORE[f.id], picture: familyPicture(f.id) })),
  { id: 'wild', name: 'Wild pollen', picture: () => ICONS.puff,
    lore: 'Its shell is made of sporopollenin, among the toughest stuff any living thing makes: pollen lasts in the ground for millions of years.' },
  { id: 'swift', name: 'Swift pollen', picture: () => ICONS.swiftPuff,
    lore: 'Pollen rides the wind kilometres high, and has been caught over the open sea hundreds of kilometres from the nearest shore.' },
  { id: 'burst', name: 'Bursting pollen', picture: () => ICONS.burstPuff,
    lore: 'Soaked by a storm, grass pollen bursts into hundreds of specks small enough to breathe, and whole cities have wheezed after the thunder.' },
  { id: 'shimmer', name: 'Shimmering pollen', picture: () => ICONS.shimmerPuff,
    lore: 'Under a microscope no two kinds look alike: spiked suns, ridged moons, grains carved like tiny jewels.' },
  { id: 'golden', name: 'Golden pollen', picture: () => ICONS.goldenPuff,
    lore: 'Bees knead it with nectar into bee bread, the food every young bee in the hive is raised on.' },
]
