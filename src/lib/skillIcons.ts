// Pixel icons for the hive's skill tree: one per skill. The Foraging nodes show their family's
// wild flower instead (drawn by Flower.svelte), so they are listed by species.
import { sprite, type PixelGrid } from './pixel'
import { ICONS } from './icons'
import type { HiveSkillId } from './hives'
import type { SpeciesId } from './species'

const INK = '#2b1d14'
const PATH = { k: INK, y: '#e0a826' }

/** A honeycomb: what the hive makes out of pollen, and what a skill rank takes. */
export const HONEYCOMB: PixelGrid = sprite([
  '..ooo..',
  '.oyyyo.',
  'oyYyyyo',
  'oyyyyyo',
  'oyyyyso',
  '.osyso.',
  '..ooo..',
], { o: '#8a5a10', y: '#f6c430', Y: '#fff2a0', s: '#d09a20' })

export const SKILL_ICONS: Record<HiveSkillId, PixelGrid | { flower: SpeciesId }> = {
  'longer-paths': sprite([
    '......k..',
    '......kk.',
    'y.y.kkkkk',
    '......kk.',
    '......k..',
  ], PATH),
  'back-path': sprite([
    '.k.....k.',
    'kk.....kk',
    'kkkkykkkk',
    'kk.....kk',
    '.k.....k.',
  ], PATH),
  'side-paths': sprite([
    '....k....',
    '...kkk...',
    '....k....',
    '.k..k..k.',
    'kkkkykkkk',
    '.k..k..k.',
    '....k....',
    '...kkk...',
    '....k....',
  ], PATH),
  'bent-paths': sprite([
    'y........',
    '.........',
    'y........',
    '.........',
    'k.....k..',
    'k.....kk.',
    'kkkkkkkkk',
    '......kk.',
    '......k..',
  ], PATH),
  'worker-bee': ICONS.bee,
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
  comb: sprite([
    '..yyyyy..',
    '.yYyYyYy.',
    'bbbbbbbbb',
    '.bkbkbkb.',
    '.bbbbbbb.',
    '..bkbkb..',
    '...bbb...',
  ], { y: '#f6c430', Y: '#fff2a0', b: '#c08a52', k: '#6a4024' }),
  'wild-sowing': { flower: 'common-daisy' },
  'quick-foraging': sprite([
    '.....bb..',
    'k...bbbb.',
    '...bbBbbb',
    'kk.bbbbbb',
    '....bbbb.',
    'k....bb..',
  ], { b: '#c89040', B: '#f0c878', k: INK }),
  'tulip-fields': { flower: 'red-tulip' },
  'rose-hedges': { flower: 'dog-rose' },
  'lily-ponds': { flower: 'madonna-lily' },
  'orchid-glades': { flower: 'moth-orchid' },
  'quick-ripening': ICONS.pod,
  'bigger-bag': sprite([
    '...kkk...',
    '....k....',
    '..bbbbb..',
    '.bbbbbbb.',
    'bbbbBbbbb',
    'bbbbbbbbb',
    'bbbbbbbbb',
    '.bbbbbbb.',
  ], { b: '#b07a44', B: '#e8c890', k: INK }),
}
