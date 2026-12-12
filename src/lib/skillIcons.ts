// Pixel icons for the hive's skill tree: one per skill. A skill may show a flower instead (drawn by
// Flower.svelte), listed by species.
import { sprite, type PixelGrid } from './pixel'
import { BEE_SPRITES, ICONS } from './icons'
import type { HiveSkillId } from './hives'
import type { SpeciesId } from './species'

const INK = '#2b1d14'
const PATH = { k: INK, y: '#e0a826' }

/** A honeycomb: what the hive makes out of pollen, and what a skill rank takes. */
export const HONEYCOMB: PixelGrid = sprite([
  '...ooooo...',
  '..oyyyyyo..',
  '.oyyoooyyo.',
  'oyyoYyyoyyo',
  'oyyoyyyoyso',
  '.oyyoooyso.',
  '..oyyyyso..',
  '...ooooo...',
], { o: '#8a5a10', y: '#f6c430', Y: '#fff2a0', s: '#d09a20' })

export const SKILL_ICONS: Record<HiveSkillId, PixelGrid | { flower: SpeciesId }> = {
  'longer-paths': sprite([
    '......k..',
    '......kk.',
    'y.y.kkkkk',
    '......kk.',
    '......k..',
  ], PATH),
  loops: sprite([
    '..kkkkk..',
    '.k.....k.',
    'k.......k',
    'k.......k',
    'k...y...k',
    'k.......k',
    'k.....kkk',
    '.k.....kk',
    '..kkkkk.k',
  ], PATH),
  'worker-bee': ICONS.bee,
  bumblebee: BEE_SPRITES.bumblebee,
  'mason-bee': BEE_SPRITES['mason-bee'],
  'carpenter-bee': BEE_SPRITES['carpenter-bee'],
  'orchid-bee': BEE_SPRITES['orchid-bee'],
  tending: sprite([
    '......y..',
    '.....ywy.',
    '..g...y..',
    '.ggg.....',
    '..g.gg...',
    '..ggg....',
    '...g.....',
    '..bbb....',
    '.bbbbb...',
  ], { y: '#f6d040', w: '#ffffff', g: '#4caa3c', b: '#8a5a32' }),
  'more-bees': sprite([
    '.ww...ww.',
    'wwww.wwww',
    '.yky.yky.',
    'ykyk.ykyk',
    '.yky.yky.',
  ], { w: '#cfeaff', y: '#f6c430', k: INK }),
  'quick-wings': sprite([
    '.....www.',
    'k...wwwww',
    '...wwwwww',
    'kk.wwwwwo',
    '..wwwwoo.',
    'k..ooo...',
  ], { w: '#cfeaff', o: '#6a9ac0', k: INK }),
  baskets: sprite([
    '...kkk...',
    '..k...k..',
    '.yyYyyyy.',
    'bbbbbbbbb',
    'bkbkbkbkb',
    'bbbbbbbbb',
    '.bkbkbkb.',
    '..bbbbb..',
  ], { y: '#f6c430', Y: '#fff2a0', b: '#c08a52', k: '#6a4024' }),
  'quick-fill': sprite([
    '....y....',
    '...yYy...',
    '..yyyyy..',
    '...yyy...',
    'k...g...k',
    '.k..g..k.',
    '..k.g.k..',
    '....g....',
  ], { y: '#f6d040', Y: '#ffffff', g: '#4caa3c', k: INK }),
  'sweet-visits': sprite([
    '..p...p..',
    '.ppp.ppp.',
    'ppppppppp',
    'ppppYpppp',
    '.ppppppp.',
    '..ppppp..',
    '...ppp...',
    '....p....',
  ], { p: '#f08ab0', Y: '#fff2f6' }),
  'rich-nectar': sprite([
    '....w....',
    '...yyy...',
    '..yYyyy..',
    '.yyyyyyy.',
    '.yyyyyoy.',
    '.yyyyooy.',
    '..yyooy..',
    '...ooo...',
  ], { y: '#f6c430', Y: '#fff2a0', o: '#c08010', w: '#ffffff' }),
  'quick-ripening': ICONS.pod,
}
