// The kinds of pollen, as the codex shows them: the colours, and those with something special to them.
import { ICONS } from './icons'
import { puffGrid } from './paint'
import type { PixelGrid } from './pixel'
import type { Colour, Special } from './skills'

export type PollenId = 'yellow' | Colour | Special | 'swift' | 'burst' | 'golden' | 'silver' | 'dark' | 'scarlet'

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
  { id: 'spark', name: 'Poppy pollen', picture: () => ICONS.sparkPuff,
    lore: 'In old England the red poppy was the thunderflower: children were told that picking one would call down a storm.' },
  { id: 'scarlet', name: 'Scarlet pollen', picture: () => ICONS.scarletPuff,
    lore: 'Poppy seeds sleep in the dark earth for eighty years and more. Break the ground open, and they wake all at once and set whole fields ablaze.' },
  { id: 'bloom', name: 'Dandelion pollen', picture: () => ICONS.bloomPuff,
    lore: 'A dandelion seed hangs beneath a ring of whirling air, a way to fly no one had ever seen in nature before. On a warm wind it can sail for miles.' },
  { id: 'wave', name: 'Heather pollen', picture: () => ICONS.wavePuff,
    lore: 'Every August the moors of Scotland turn purple for miles, and bees carried up to the heather make a honey so thick it sets like jelly in the comb.' },
  { id: 'comet', name: 'Sunflower pollen', picture: () => ICONS.cometPuff,
    lore: 'A young sunflower follows the sun across the sky all day, and in the dark swings back to the east, to be ready for the dawn.' },
  { id: 'swift', name: 'Swift pollen', picture: () => ICONS.swiftPuff,
    lore: 'Pollen rides the wind kilometres high, and has been caught over the open sea hundreds of kilometres from the nearest shore.' },
  { id: 'burst', name: 'Bursting pollen', picture: () => ICONS.burstPuff,
    lore: 'Soaked by a storm, grass pollen bursts into hundreds of specks small enough to breathe, and whole cities have wheezed after the thunder.' },
  { id: 'golden', name: 'Golden pollen', picture: () => ICONS.goldenPuff,
    lore: 'Bees knead it with nectar into bee bread, the food every young bee in the hive is raised on.' },
  { id: 'silver', name: 'Silver pollen', picture: () => ICONS.silverPuff,
    lore: 'A bee flies charged with static. Pollen leaps across the air to her before she even lands, and a flower can feel by its field that she has already been.' },
  { id: 'dark', name: 'Dark pollen', picture: () => ICONS.darkPuff,
    lore: 'Deep in the scarlet of a poppy lies pollen as dark as midnight. Bees that roll in it fly home with their baskets full of night.' },
]
