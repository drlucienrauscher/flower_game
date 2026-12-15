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
  // A clock with a sprout for a hand.
  'long-spurt': sprite([
    '..kkkkk..',
    '.kwwwwwk.',
    'kwgwwggwk',
    'kwggwggwk',
    'kwwggwwwk',
    'kwwwgwwwk',
    'kwwwgwwwk',
    '.kwwwwwk.',
    '..kkkkk..',
  ], { k: INK, w: '#fff6d8', g: '#4caa3c' }),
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
  seeding: ICONS.seed,
  // Nursing bees: a sprout in a cradle, under a little heart.
  nursing: sprite([
    '..r.r....',
    '.rrrrr...',
    '..rrr..g.',
    '...r..gg.',
    '....ggg..',
    'b....g..b',
    'bb...g.bb',
    '.bbbbbbb.',
    '..b...b..',
  ], { r: '#e8506a', g: '#4caa3c', b: '#8a5a32' }),
  // Royal tending: a sprout wearing a crown.
  'royal-tending': sprite([
    '.y..y..y.',
    '.yy.y.yy.',
    '.yyryryy.',
    '.yyyyyyy.',
    '....g....',
    '.gg.g.gg.',
    '..ggggg..',
    '....g....',
    '..bbbbb..',
  ], { y: '#f6c430', r: '#d8402a', g: '#2f8a2a', b: '#8a5a32' }),
  // Golden tending: a golden sprout, shining.
  'golden-tending': sprite([
    'w...y...w',
    '..y.y.y..',
    '.yyyyyyy.',
    'y.yywyy.y',
    '...yyy...',
    'y.y.y.y.y',
    '..yyyyy..',
    '....y....',
    '..bbbbb..',
  ], { y: '#f6c430', w: '#fffbe0', b: '#8a5a32' }),
  dew: ICONS.dew,
  // Heavy dew: a drop falling on a leaf, with two more.
  'heavy-dew': sprite([
    '.o.....o.',
    'obo...obo',
    'obo.o.obo',
    '.o.obo.o.',
    '..obbbo..',
    '..obwbo..',
    '...ooo...',
    'gggg.gggg',
    '.ggggggg.',
  ], { o: '#2a6ab0', b: '#7cc8f8', w: '#ffffff', g: '#4caa3c' }),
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
  // Lush meadow: tall grass with a flower in seed, heavy with pollen.
  'lush-meadow': sprite([
    '...kyk.....',
    '..kyYyk.k..',
    '...kyk.kyk.',
    '.k..g.kyYyk',
    'kgk.g..kyk.',
    'kGk.gk..g..',
    'kgGkgGk.gk.',
    '.kGgggGkgGk',
    '..kGgGggGk.',
    '...kkkkkk..',
  ], { k: '#2e4a1e', g: '#5aa040', G: '#8ad060', y: '#f6c430', Y: '#fff2a0' }),
  // Meadow gusts: wind curling by, pollen flying on it.
  gusts: sprite([
    '.....www...',
    '....w...w.y',
    '........w..',
    'wwwwwwww...',
    '..y......y.',
    'wwwwwwwwww.',
    '..........w',
    '.y..wwwwww.',
    '......w....',
  ], { w: '#7fa8c0', y: '#f6b820' }),
  // Wide sweep: a ring thrown wide round pollen.
  'wide-sweep': sprite([
    '...k.k.k...',
    '.k.......k.',
    '...y...y...',
    'k....y....k',
    '..y.yYy.y..',
    'k....y....k',
    '...y...y...',
    '.k.......k.',
    '...k.k.k...',
  ], { k: '#5a3a1e', y: '#f0a020', Y: '#fff2a0' }),
  // Big baskets: a woven basket heaped with pollen.
  'big-baskets': sprite([
    '....yYy....',
    '..yYyyyYy..',
    '.yyyYyyyyy.',
    'kkkkkkkkkkk',
    'kbBbBbBbBbk',
    '.kBbBbBbBk.',
    '.kbBbBbBbk.',
    '..kBbBbBk..',
    '..kkkkkkk..',
  ], { k: '#4a2e14', b: '#b07a44', B: '#d8a868', y: '#f6b820', Y: '#fff2a0' }),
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
  // Rumbling hive: a hive shaking, lines either side.
  rumble: sprite([
    '....ooo....',
    '...oyyyo...',
    'k.oooooook.',
    '.koyyyyyok.',
    'k.oooooook.',
    '.koyykyyok.',
    'k.ooooooo.k',
  ], { o: '#8a5a10', y: '#f6c430', k: '#5a3a1e' }),
  // Rumble reach: the shake running out in rings over the ground.
  'rumble-reach': sprite([
    'k.k.....k.k',
    'k.k.ooo.k.k',
    'k.k.oyo.k.k',
    'k.k.ooo.k.k',
    'ggggggggggg',
  ], { o: '#8a5a10', y: '#f6c430', k: '#5a3a1e', g: '#6a9a3a' }),
  // Deep rumble: a hive shaking down a heavy puff of pollen.
  'rumble-worth': sprite([
    '..ooo....',
    '.oyyyo.k.',
    'ooooooo..',
    'oyyyyyo.k',
    'ooooooo..',
    '.....YYY.',
    '....YyyyY',
    '.....YYY.',
  ], { o: '#8a5a10', y: '#f6c430', k: '#5a3a1e', Y: '#fff2a0' }),
  // Last bloom: a flower pulled out, roots and all, its pollen flying off.
  'last-bloom': sprite([
    'y..ppp..y',
    '..ppYpp..',
    'y..ppp..y',
    '....g....',
    '..g.g....',
    '...gg....',
    '...brb...',
    '..b.r.b..',
  ], { p: '#f08ab0', Y: '#fff2a0', y: '#ffd860', g: '#4a8a3a', r: '#8a5a2a', b: '#5a3a1e' }),
  // Make room: an empty patch in the middle, pollen showering the flowers round it.
  'make-room': sprite([
    '...ppp...',
    '...pYp...',
    '....y....',
    'pp..y..pp',
    'pYyy.yyYp',
    'pp..y..pp',
    '....y....',
    '...pYp...',
    '...ppp...',
  ], { p: '#f08ab0', Y: '#fff2a0', y: '#e0a020' }),
  // Bursting seeds: a winged seed breaking into pollen.
  // Seed wind: two seeds blown along on streaks of wind.
  'seed-wind': sprite([
    '.....w.w.',
    'ssss..w..',
    '......k..',
    '..w.w.b..',
    's..w.....',
    '...k..sss',
    '...b.....',
    'ss....s..',
  ], { k: '#4a2e14', b: '#b07a44', w: '#f4f0e0', s: '#9ac8e8' }),
  // Mixed seeds: three seeds, each of its own colour.
  'seed-mix': sprite([
    '....w....',
    '...www...',
    '....r....',
    '.w..r..w.',
    'www...www',
    '.b.....y.',
    '.b.....y.',
  ], { w: '#f4f0e0', r: '#d8402a', b: '#3a6ad0', y: '#e8a820' }),
  'seed-burst': sprite([
    'y...w...y',
    '..w.w.w..',
    '...www...',
    'y...k...y',
    '...kbk...',
    '...kBk...',
    'y...k...y',
    '..y...y..',
  ], { k: '#4a2e14', b: '#8a5a2a', B: '#c08a50', w: '#f4f0e0', y: '#ffd860' }),
  'warm-reach': sprite([
    '.o...o...o.',
    'o...o...o..',
    '.o...o...o.',
    '..o...o...o',
    '.o...o...o.',
    'ggggggggggg',
  ], { o: '#f08a24', g: '#6a9a3a' }),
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
}

// Gatherer wings speed up gatherers as Quick wings do path bees: the same wings.
SKILL_ICONS['gatherer-wings'] = SKILL_ICONS['quick-wings']
// Heavy knocks make knocked-loose pollen worth more: the same knock.
SKILL_ICONS['knock-worth'] = SKILL_ICONS['knock-loose']
