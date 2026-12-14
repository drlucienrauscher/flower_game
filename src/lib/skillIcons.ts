// Pixel icons for the hive's skill tree: one per skill. A skill may show a flower instead (drawn by
// Flower.svelte), listed by species.
import { sprite, type PixelGrid } from './pixel'
import { BEE_SPRITES, ICONS } from './icons'
import type { HiveSkillId } from './hives'
import type { SpeciesId } from './species'

const INK = '#2b1d14'
const PATH = { k: INK, y: '#e0a826' }

/** A honeycomb: the icon of the hive's skill tree. */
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
  'knock-loose': sprite([
    '.k.....k.',
    '..k...k..',
    '.........',
    '...y.y...',
    '..yyyyy..',
    '.yywyyyy.',
    '..yyyyy..',
    '.k.y.y.k.',
    'k.......k',
  ], { k: '#8a5a10', y: '#ffe680', w: '#fffbe0' }),
  buzzing: ICONS.bee,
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
  seeding: ICONS.seed,
  'quick-ripening': ICONS.windSeed,
  'master-tending': sprite([
    '..y...y..',
    '.ywy.ywy.',
    '..y.g.y..',
    '...ggg...',
    '..g.g.g..',
    '...ggg...',
    '....g....',
    '..bbbbb..',
    '.bbbbbbb.',
  ], { y: '#f6d040', w: '#ffffff', g: '#2f8a2a', b: '#8a5a32' }),
  linger: sprite([
    'kkkkkkk',
    '.kyyyk.',
    '..kyk..',
    '...k...',
    '..k.k..',
    '.k.y.k.',
    'kkyyykk',
    'kkkkkkk',
  ], { k: '#8a5a10', y: '#ffe680' }),
  // Strong pull: a heavy weight, for the heavier pollen it draws in.
  'pull-strength': sprite([
    '....kkk....',
    '...k...k...',
    '...k...k...',
    '..kkkkkkk..',
    '.kyyyyyyyk.',
    '.kyYyyyyyk.',
    'kyYyyyyyyyk',
    'kyyyyyyyyyk',
    'kkkkkkkkkkk',
  ], { k: '#5a3a1e', y: '#b08a5a', Y: '#e6d6b0' }),
  'hive-pull': sprite([
    '..kkkkk..',
    '.k.....k.',
    'k..kkk..k',
    'k.k...k.k',
    'k.k.y.k.k',
    'k.k..kk.k',
    'k..k....k',
    '.k..kkkk.',
    '..k......',
  ], { k: '#8a5a10', y: '#f6c430' }),
  gatherers: ICONS.gatherer,
  'gatherer-wings': ICONS.gatherer, // set to Quick wings' below
  'knock-worth': ICONS.gatherer, // set to Knock loose's below
  'shake-beds': ICONS.gatherer, // set to Knock loose's below
  // Quick rest: a sleepy moon and a little z, for a shorter rest in the hive.
  'gatherer-rest': sprite([
    '..kkkk......',
    '.kyyk.......',
    'kyyk....kkkk',
    'kyk.......k.',
    'kyk......k..',
    'kyk.....kkkk',
    'kyyk........',
    '.kyyyk......',
    '..kkkkkk....',
  ], { k: '#5a3a1e', y: '#f6e08a' }),
  'gatherer-baskets': ICONS.gathererFull,
  // Guard bees: a shield with a stripe of the hive's gold.
  guards: sprite([
    'kkkkkkkkk',
    'kyyyyyyyk',
    'kyYyyyyyk',
    'kkkkkkkkk',
    'kyyyyyyyk',
    '.kyyyyyk.',
    '..kyyyk..',
    '...kyk...',
    '....k....',
  ], { k: '#5a3a1e', y: '#f6c430', Y: '#fff2a0' }),
  // Guard stings: a sting, point down.
  'guard-sting': sprite([
    '..kkk..',
    '.kyyyk.',
    '.kyYyk.',
    '.kyyyk.',
    '..kyk..',
    '..kyk..',
    '...k...',
    '...k...',
  ], { k: '#5a3a1e', y: '#f6c430', Y: '#fff2a0' }),
  // Guard armour: a helmet.
  'guard-armour': sprite([
    '...kkkkk...',
    '..kssssSk..',
    '.kssssssSk.',
    '.ksssssssk.',
    'kkkkkkkkkkk',
    'k.k.....k.k',
    'k.k.....k.k',
  ], { k: '#3a2a1e', s: '#a8b0b8', S: '#e8eef2' }),
  // Guard rest: a sleepy moon on the guards' silver.
  'guard-rest': sprite([
    '..kkkk......',
    '.kssk.......',
    'ksskk...kkkk',
    'ksk.......k.',
    'ksk......k..',
    'ksk.....kkkk',
    'kssk........',
    '.kssskk.....',
    '..kkkkk.....',
  ], { k: '#3a2a1e', s: '#c8d0d8' }),
  // Thick coat: a heart, for a bee's health.
  'thick-coat': sprite([
    '.kk...kk.',
    'krrk.krrk',
    'krRrkrrrk',
    'krrrrrrrk',
    '.krrrrrk.',
    '..krrrk..',
    '...krk...',
    '....k....',
  ], { k: '#5a1e1e', r: '#e0504a', R: '#ffb0a0' }),
  // Sweet scent: three wisps of scent rising from the hive.
  'sweet-scent': sprite([
    '.p...p...p.',
    'p...p...p..',
    '.P...P...P.',
    '..p...p...p',
    '.p...p...p.',
    'p...p...p..',
    '.P...P...P.',
  ], { p: '#d0609a', P: '#f4a8cc' }),
  // Meadow seeds: a winged seed drifting in.
  'wild-seeds': sprite([
    'w.w.w.w.w',
    '.w.w.w.w.',
    '...www...',
    '....k....',
    '....k....',
    '...kbk...',
    '...kBk...',
    '...kbk...',
    '....k....',
  ], { k: '#4a2e14', b: '#8a5a2a', B: '#c08a50', w: '#f4f0e0' }),
  // Rich meadow: a tuft of the meadow's grass, gold at the root.
  'rich-meadow': sprite([
    '.k...k...k.',
    'kgk.kgk.kgk',
    'kgk.kGk.kgk',
    '.kgkkGkkgk.',
    '.kgkgGgkgk.',
    '..kyyyyyk..',
    '...kkkkk...',
  ], { k: '#2e4a1e', g: '#5aa040', G: '#8ad060', y: '#f6c430' }),
  // Golden scent: a glint of golden pollen.
  'golden-scent': sprite([
    '....k....',
    '...kyk...',
    'kkkyYykkk',
    '.kyYWYyk.',
    '..kyYyk..',
    '.kyk.kyk.',
    'kk.....kk',
  ], { k: '#8a5a10', y: '#f6c430', Y: '#ffe070', W: '#ffffff' }),
  // Far scent: a long wisp of scent, carried far off.
  // Warm hive: a little sun, the hive's warmth.
  'warm-hive': sprite([
    '...y...',
    '.y.o.y.',
    '..ooo..',
    'yoOOOoy',
    '..ooo..',
    '.y.o.y.',
    '...y...',
  ], { y: '#ffd84a', o: '#f08a24', O: '#ffe680' }),
  // Warmer: a thermometer, filled high.
  warmer: sprite([
    '..kkk..',
    '..kwk..',
    '..kwk..',
    '..krk..',
    '..krk..',
    '.krrrk.',
    '.krRrk.',
    '..kkk..',
  ], { k: '#5a3a1e', w: '#eef8ff', r: '#d8402a', R: '#ff9a7a' }),
  // Warm reach: heat waves rising off the ground, spreading out.
  'warm-reach': sprite([
    '.o...o...o.',
    'o...o...o..',
    '.o...o...o.',
    '..o...o...o',
    '.o...o...o.',
    'ggggggggggg',
  ], { o: '#f08a24', g: '#6a9a3a' }),
  'far-scent': sprite([
    '..........p..',
    '.pp...pp...p.',
    'p..p.p..ppppp',
    '....p......p.',
    '..........p..',
  ], { p: '#d0609a' }),
  // Bursting scent: a puff popping, bits flying off.
  'burst-scent': sprite([
    'y...y...y',
    '.y..y..y.',
    '...ooo...',
    'yy.oYo.yy',
    '...ooo...',
    '.y..y..y.',
    'y...y...y',
  ], { o: '#d0901a', y: '#ffd860', Y: '#fffbe0' }),
  // Swift scent: a streaking puff.
  'swift-scent': sprite([
    '.......ooo.',
    'pp....oyyyo',
    '.ppppoyYyyo',
    'pp....oyyyo',
    '.......ooo.',
  ], { o: '#d0901a', y: '#ffd860', Y: '#fffbe0', p: '#d0609a' }),
  // Shimmering scent: a puff in every colour.
  'shimmer-scent': sprite([
    '...rrr...',
    '..oyyyg..',
    '.oyWyyyg.',
    '.pyyyyyb.',
    '..pyyyb..',
    '...ppb...',
  ], { r: '#e04a4a', o: '#f08a20', y: '#ffe680', W: '#ffffff', g: '#4caa3c', b: '#4a7ae0', p: '#a050c0' }),
  // Long shimmer: an hourglass in shimmering colours.
  'long-shimmer': sprite([
    'kkkkkkk',
    '.kpppk.',
    '..kbk..',
    '...k...',
    '..kgk..',
    '.kyyyk.',
    'kkkkkkk',
  ], { k: '#5a3a1e', p: '#a050c0', b: '#4a7ae0', g: '#4caa3c', y: '#ffe680' }),
  // Bitter scent: a dark puff with a wasp's stripes.
  'bitter-scent': sprite([
    '..k.k..',
    '.kddk..',
    'kdyddk.',
    '.dddddk',
    'kyyyyyk',
    '.k.k.k.',
  ], { k: '#1e140c', d: '#5a4a28', y: '#e0b020' }),
  'strong-legs': sprite([
    '.kkk...kkk.',
    'kyyyk.kyyyk',
    'kyYyk.kyYyk',
    'kyyykkkyyyk',
    '.kkk.k.kkk.',
    '.....k.....',
    '....kkk....',
    '...k...k...',
  ], { k: '#5a3a1e', y: '#f6c430', Y: '#fff2a0' }),
}

// Gatherer wings speed up gatherers as Quick wings do path bees: the same wings.
SKILL_ICONS['gatherer-wings'] = SKILL_ICONS['quick-wings']
// Heavy knocks make knocked-loose pollen worth more: the same knock.
SKILL_ICONS['knock-worth'] = SKILL_ICONS['knock-loose']
SKILL_ICONS['shake-beds'] = SKILL_ICONS['knock-loose']
