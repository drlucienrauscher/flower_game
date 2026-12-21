// The kinds of pollen, as the codex shows them: the colours, and those with something special to them.
import { ICONS } from './icons'
import { puffGrid } from './paint'
import type { PixelGrid } from './pixel'
import type { Colour, Special } from './skills'

export type PollenId = 'yellow' | Colour | Special | 'swift' | 'burst' | 'shimmer' | 'golden' | 'silver'

export interface PollenKind {
  id: PollenId
  name: string
  lore: string
  picture: () => PixelGrid
}

export const POLLEN_KINDS: PollenKind[] = [
  { id: 'yellow', name: 'Yellow pollen', picture: () => puffGrid(0),
    lore: 'Its shell is made of sporopollenin, among the toughest stuff any living thing makes: pollen lasts in the ground for millions of years.' },
  { id: 'orange', name: 'Orange pollen', picture: () => puffGrid(1),
    lore: 'Dandelions paint whole hives orange in spring, down to the new wax of the comb.' },
  { id: 'red', name: 'Red pollen', picture: () => puffGrid(2),
    lore: 'When the great horse chestnuts bloom, bees come home with baskets of brick red.' },
  { id: 'violet', name: 'Violet pollen', picture: () => puffGrid(3),
    lore: 'A field of phacelia turns the bees themselves purple, dusted from head to tail.' },
  { id: 'blue', name: 'Blue pollen', picture: () => puffGrid(4),
    lore: 'The Siberian squill pushes through melting snow, and its pollen is as blue as its petals: for a few days in spring, the bees carry the sky.' },
  { id: 'green', name: 'Green pollen', picture: () => puffGrid(5),
    lore: 'In high summer a flowering lime tree hums so loud with bees that you hear it before you see it, and they fly home dusted the pale green of its blossom.' },
  { id: 'spark', name: 'Thunder pollen', picture: () => ICONS.sparkPuff,
    lore: 'In fair weather the air itself is charged, a hundred volts for every metre up. Flowers stand in it like tiny lightning rods, a faint glow of charge at the tips of their petals.' },
  { id: 'bloom', name: 'Fertile pollen', picture: () => ICONS.bloomPuff,
    lore: 'A dandelion seed hangs beneath a ring of whirling air, a way to fly no one had ever seen in nature before. On a warm wind it can sail for miles.' },
  { id: 'wave', name: 'Spring pollen', picture: () => ICONS.wavePuff,
    lore: 'Spring travels. It crosses the land from south to north at about the pace of a walk, day and night, and hills and hedgerows burst into flower as it goes by.' },
  { id: 'comet', name: 'Butterfly pollen', picture: () => ICONS.cometPuff,
    lore: 'Monarchs no heavier than a petal cross a whole continent, to mountain forests they have never seen, and settle there by the million until the branches bend.' },
  { id: 'swift', name: 'Swift pollen', picture: () => ICONS.swiftPuff,
    lore: 'Pollen rides the wind kilometres high, and has been caught over the open sea hundreds of kilometres from the nearest shore.' },
  { id: 'burst', name: 'Bursting pollen', picture: () => ICONS.burstPuff,
    lore: 'Soaked by a storm, grass pollen bursts into hundreds of specks small enough to breathe, and whole cities have wheezed after the thunder.' },
  { id: 'shimmer', name: 'Shimmering pollen', picture: () => ICONS.shimmerPuff,
    lore: 'Under a microscope no two kinds look alike: spiked suns, ridged moons, grains carved like tiny jewels.' },
  { id: 'golden', name: 'Golden pollen', picture: () => ICONS.goldenPuff,
    lore: 'Bees knead it with nectar into bee bread, the food every young bee in the hive is raised on.' },
  { id: 'silver', name: 'Silver pollen', picture: () => ICONS.silverPuff,
    lore: 'A bee flies charged with static. Pollen leaps across the air to her before she even lands, and a flower can feel by its field that she has already been.' },
]
