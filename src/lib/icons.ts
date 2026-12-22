// Hand-drawn pixel icons and background tiles.
import type { BeeId } from './skills'
import { sprite, stamp, toDataUri, type PixelGrid } from './pixel'

/** A grain of special pollen: the same round, spiky grain for each, in its own colours, with a sign of what it does in its heart. */
function grain(colors: { o: string; b: string; B: string; d: string }, sign: string[], inks: Record<string, string>): PixelGrid {
  const g = sprite([
    '...o.o.o...',
    '..obbbbbo..',
    '.obBBbbbbo.',
    'obBBbbbbbbo',
    '.bBbbbbbbb.',
    'obbbbbbbbdo',
    '.bbbbbbbdd.',
    'obbbbbbbddo',
    '.obbbbdddo.',
    '..odddddo..',
    '...o.o.o...',
  ], colors)
  stamp(g, sprite(sign, inks), Math.floor((11 - sign[0].length) / 2), Math.floor((11 - sign.length) / 2))
  return g
}

/** The flowers in the grains of special pollen, for the honeycomb's pictures too. */
export const POPPY = [
  '.rr.rr.',
  'rRRrRRr',
  'rRRkRRr',
  '.rkykr.',
  'rRRkRRr',
  'rRRrRRr',
  '.rr.rr.',
]
export const POPPY_INKS = { r: '#f0301e', R: '#ff6a48', k: '#1e1018', y: '#e8d070' }
export const HEATHER = [
  '...P...',
  '..pPp..',
  '.pPgp..',
  '..pgPp.',
  '.pPgpp.',
  '.ppgPp.',
  '...gp..',
  '...g...',
]
export const HEATHER_INKS = { p: '#f490d8', P: '#ffd4f4', g: '#86d060' }
export const SUNFLOWER = [
  'y.yYy.y',
  '.yYYYy.',
  'yYbbbYy',
  'YYbBbYY',
  'yYbbbYy',
  '.yYYYy.',
  'y.yYy.y',
]
export const SUNFLOWER_INKS = { y: '#f6a010', Y: '#ffd83a', b: '#5a3010', B: '#94582a' }

export const ICONS: Record<string, PixelGrid> = {
  /** Two bars: pause the garden. */
  pause: sprite(['oooo.oooo', ...Array(6).fill('oyyo.oyyo'), 'oooo.oooo'], { o: '#2b1d14', y: '#f6c430' }),
  /** A triangle: let the garden run again. */
  play: sprite(['oo......', 'oyoo....', 'oyyyoo..', 'oyyyyyoo', 'oyyyyyoo', 'oyyyoo..', 'oyoo....', 'oo......'], { o: '#2b1d14', y: '#7ac850' }),
  seed: sprite([
    '...oo...',
    '..obbo..',
    '.oblbbo.',
    '.oblbbo.',
    '.obbbso.',
    '.obbsso.',
    '..osso..',
    '...oo...',
  ], { o: '#3a2410', b: '#a8743c', l: '#d8a868', s: '#7a5028' }),
  book: sprite([
    '.ooooooo',
    'orrrrrro',
    'orllrrro',
    'orrrrrro',
    'orryyrro',
    'orrrrrro',
    'owwwwwwo',
    '.ooooooo',
  ], { o: '#2b1d14', r: '#b8404a', l: '#e8707a', y: '#f6d040', w: '#f4e4c1' }),
  sparkle: sprite([
    '..o..',
    '..w..',
    'owywo',
    '..w..',
    '..o..',
  ], { o: '#f6d040', w: '#ffffff', y: '#fff2a0' }),
  /** A puff of pollen drifting on the wind. */
  puff: sprite([
    '..o.o..',
    '.oyyyo.',
    'oywyyyo',
    '.yyyyy.',
    'oyyyyyo',
    '.o.o.o.',
  ], { o: '#e0a826', y: '#ffe680', w: '#fffbe0' }),
  /** A rare golden puff, worth a minute of honey. */
  goldenPuff: sprite([
    '..o.o..',
    '.oyyyo.',
    'oywyyyo',
    '.yyyyy.',
    'oyyyyyo',
    '.o.o.o.',
  ], { o: '#a86a00', y: '#ffc21a', w: '#ffffff' }),
  /** What a carpenter bee drops: a big clump of amber pollen. */
  dropPuff: sprite([
    '..ooooo..',
    '.oYyYyYo.',
    'oYwWyyYyo',
    'oyWyyYyao',
    'oYyyYyyao',
    'oyyYyyaao',
    '.oyaaaao.',
    '..ooooo..',
  ], { o: '#7a3a00', y: '#ffb01a', Y: '#ffd95a', w: '#ffffff', W: '#fff2b0', a: '#e87a10' }),
  /** A silver puff, from the wind and the snow crystals. */
  silverPuff: sprite([
    '..o.o..',
    '.oWwso.',
    'oWwssdo',
    '.wssdd.',
    'osddDDo',
    '.o.o.o.',
  ], { o: '#3e4c66', W: '#ffffff', w: '#e6edf6', s: '#b6c2d4', d: '#8b99b2', D: '#66748f' }),
  /** A snow crystal on the snow, to be clicked before the melt: deep blue arms, a pale ice heart, white at its middle. */
  flakePuff: sprite([
    '...o...',
    '.o.c.o.',
    '..cCc..',
    'ocCWCco',
    '..cCc..',
    '.o.c.o.',
    '...o...',
  ], { o: '#1f4a96', c: '#2f5fb0', C: '#8fc0f4', W: '#ffffff' }),
  /** A burst puff: fat and lumpy, ready to pop. */
  burstPuff: sprite([
    '..o.o.o..',
    '.oyyoyyo.',
    'oywyyyyyo',
    'oyyyyyyyo',
    '.yyyywyy.',
    'oyyyyyyyo',
    '.oyyoyyo.',
    '..o.o.o..',
  ], { o: '#d0901a', y: '#ffd860', w: '#fffbe0' }),
  /** Swift pollen: a puff with a streak behind it. */
  swiftPuff: sprite([
    '.......oyo.',
    'ss...ooyyyo',
    '.ssssywyyyo',
    'ss...ooyyyo',
    '.......oyo.',
  ], { o: '#e0a826', y: '#ffe680', w: '#fffbe0', s: '#fff2b0' }),
  /** Poppy pollen: a scarlet poppy with its black heart, in a grain of deep red. */
  sparkPuff: grain({ o: '#5a0e1c', b: '#8e1a2c', B: '#c04450', d: '#701424' }, POPPY, POPPY_INKS),
  /** Dandelion pollen: a dandelion gone to seed, in a grain as green as grass. */
  bloomPuff: grain({ o: '#2a6a2e', b: '#58b044', B: '#a4e080', d: '#3f8f38' }, [
    '.w.w.w.',
    'w.www.w',
    '.wwbww.',
    'w.www.w',
    '.w.s.w.',
    '...s...',
    '...s...',
  ], { w: '#ffffff', b: '#8a5a30', s: '#1f5a28' }),
  /** Heather pollen: a sprig hung with pink bells, in a grain as purple as the moor. */
  wavePuff: grain({ o: '#3e2068', b: '#6c40a4', B: '#9c74d0', d: '#543086' }, HEATHER, HEATHER_INKS),
  /** Sunflower pollen: a sunflower in a grain as blue as the sky it follows the sun across. */
  cometPuff: grain({ o: '#2a6aa8', b: '#6ab4ec', B: '#b8e2ff', d: '#4a92d0' }, SUNFLOWER, SUNFLOWER_INKS),
  /** Shimmering pollen: pale and rosy (the field gives it its rays and glitter). */
  shimmerPuff: sprite([
    '..o.o..',
    '.oyyyo.',
    'oywyyyo',
    '.yyyyy.',
    'oyyyyyo',
    '.o.o.o.',
  ], { o: '#c070e0', y: '#ffb0f0', w: '#ffffff' }),
  /** A seed drifting on the wind, under its little tuft. */
  windSeed: sprite([
    '.w.w.w.',
    '..www..',
    '...k...',
    '..bbb..',
    '.bbBbb.',
    '.bbbbb.',
    '..bbb..',
  ], { w: '#ffffff', k: '#8a6a4a', b: '#b07a44', B: '#e8c890' }),
  bee: sprite([
    '....ll..ll....',
    '...lwwllwwl...',
    '...lwWllwWl...',
    '..fOOOOOOOf...',
    '.fOHHBBHHBOkk.',
    'fOHyFbbyFbOkKk',
    'sOyyybbyybOkek',
    'fOYyYbbYybOkkk',
    '.fOYYbbYYbOkk.',
    '..fOOOOOOOf...',
    '...O..O..O....',
  ], { O: '#2b1d14', f: '#6a4a30', H: '#ffe98a', F: '#fff2b0', y: '#f6c430', Y: '#d9932a', b: '#2b1d14', B: '#4a3424', k: '#3a2a1e', K: '#6a5242', e: '#fffbe8', s: '#d8d0c0', l: '#8fb8cc', w: '#eef8ff', W: '#c8e4f4' }),
  /** A gatherer bee: small and quick, its legs bare until it catches pollen. */
  gatherer: sprite([
    '...ll.ll....',
    '..lwwlwWl...',
    '..fOOOOOf...',
    '.fOHBBHBOkk.',
    'fOHFbbFbOkKk',
    'sOyybbybOkek',
    '.fOYbbYbOkk.',
    '..fOOOOOf...',
    '...O..O.....',
  ], { O: '#2b1d14', f: '#6a4a30', H: '#ffe98a', F: '#fff2b0', y: '#f6c430', Y: '#d9932a', b: '#2b1d14', B: '#4a3424', k: '#3a2a1e', K: '#6a5242', e: '#fffbe8', s: '#d8d0c0', l: '#8fb8cc', w: '#eef8ff', W: '#c8e4f4' }),
  /** The queen: longer, in deep gold, a crown on her head. */
  queen: sprite([
    '...........P.P.P',
    '...........G.G.G',
    '....ll..ll.GGRGG',
    '...lwwllwwlgGGGg',
    '...lwWllwWl.ccc.',
    '.ffOOOOOOOOOf...',
    'fOHHBBHHBBHOkk..',
    'OHyFbbyFbbyOkKk.',
    'OyyybbyybbyOkek.',
    'OYyYbbYybbYOkkk.',
    '.fOYYbbYYbbOkk..',
    '..fOOOOOOOOf....',
    '...O..O..O......',
  ], { O: '#2b1d14', f: '#7a4a18', H: '#ffe070', F: '#fff2b0', y: '#e8a020', Y: '#b8701a', b: '#2b1d14', B: '#4a3424', k: '#3a2a1e', K: '#6a5242', e: '#fffbe8', l: '#b8a0d8', w: '#f4eeff', W: '#d8c8f0', G: '#ffd02a', g: '#c08010', P: '#fffbe0', R: '#e0405a', c: '#6a4010' }),
  /** The queen looking out of the hive's door. */
  queenPeek: sprite([
    '.k.k.k.',
    '.kYkYk.',
    '.kYYYk.',
    'kOOOOOk',
    'kOeOeOk',
    'kOOOOOk',
    '.kHHHk.',
  ], { k: '#2b1d14', Y: '#ffd02a', O: '#4a3424', e: '#fffbe8', H: '#e8a020' }),
  /** A crown on a royal hive. */
  crown: sprite([
    'k..k..k',
    'kYkYkYk',
    'kYYWYYk',
    'kkkkkkk',
  ], { k: '#6a4010', Y: '#ffd02a', W: '#fffbe0' }),
  /** A gatherer bee with pollen in its sack. */
  gathererFull: sprite([
    '...ll.ll....',
    '..lwwlwWl...',
    '..fOOOOOf...',
    '.fOHBBHBOkk.',
    'fOHFbbFbOkKk',
    'sOyybbybOkek',
    '.fOYbbYbOkk.',
    '..fOOOOOf...',
    '..OSZSSO....',
    '..OSSSXO....',
    '...OXXO.....',
  ], { O: '#2b1d14', f: '#6a4a30', H: '#ffe98a', F: '#fff2b0', y: '#f6c430', Y: '#d9932a', b: '#2b1d14', B: '#4a3424', k: '#3a2a1e', K: '#6a5242', e: '#fffbe8', s: '#d8d0c0', l: '#8fb8cc', w: '#eef8ff', W: '#c8e4f4', S: '#f08a24', Z: '#ffe680', X: '#c0601a' }),
  /** A honeybee: slim and long, a striped golden body behind a fuzzy brown middle. */
  honeybee: sprite([
    '.......ll.ll...',
    '......lwwlwwl..',
    '......lwWlwWl..',
    '..OOOOOOOOOOkk.',
    '.OyybyybTtTOkKk',
    'sOyYbyYbtTtOkek',
    '.OYYbYYbTTTOkk.',
    '..OOOOOOOOOO...',
    '....O..O..O....',
  ], { O: '#2b1d14', y: '#f6c430', Y: '#d9932a', b: '#2b1d14', T: '#8a5a2a', t: '#c08a44', k: '#3a2a1e', K: '#6a5242', e: '#fffbe8', s: '#d8d0c0', l: '#8fb8cc', w: '#eef8ff', W: '#c8e4f4' }),
  /** A bumblebee: rounder and fuzzier, with a white-orange tail. */
  bumblebee: sprite([
    '....ll..ll....',
    '...lwwllwwl...',
    '...lwWllwWl...',
    '.ffOOOOOOOff..',
    'fOQQHBBHHBOkk.',
    'fOrQyBbyFbOkKk',
    'fOrryBbyybOkek',
    'fORrYbbYybOkkk',
    '.fORYbbYYbOkk.',
    '..fOOOOOOOf...',
    '...O..O..O....',
  ], { O: '#2b1d14', f: '#6a4a30', H: '#ffe98a', F: '#fff2b0', y: '#f6c430', Y: '#d9932a', b: '#2b1d14', B: '#4a3424', k: '#3a2a1e', K: '#6a5242', e: '#fffbe8', l: '#8fb8cc', w: '#eef8ff', W: '#c8e4f4', Q: '#ffd0a0', r: '#f08a3c', R: '#c0602a' }),
  /** A mason bee: small, dark and steel-blue. */
  masonBee: sprite([
    '....ll..ll....',
    '...lwwllwwl...',
    '...lwWllwWl...',
    '..fOOOOOOOf...',
    '.fOHHFHHHHOkk.',
    'fOHyFyyyFyOkKk',
    'sOyyyyFyyyOkek',
    'fOYyYyyYyYOkkk',
    '.fOYYYYYYYOkk.',
    '..fOOOOOOOf...',
    '...O..O..O....',
  ], { O: '#141c2b', f: '#2a3448', H: '#8ab0e0', F: '#b8d4f4', y: '#3a5a8a', Y: '#22385a', k: '#1c2438', K: '#3a4a68', e: '#eef8ff', s: '#3a4a68', l: '#8fb8cc', w: '#eef8ff', W: '#c8e4f4' }),
  /** A carpenter bee: big and shiny black, with dusky wings. */
  carpenterBee: sprite([
    '...lll..lll...',
    '..ldddlldddl..',
    '...lWdllWdl...',
    '..fOOOOOOOf...',
    '.fOHHqqqqqOkk.',
    'fOHqFqqqqqOkKk',
    'sOqqqqqqqqOkek',
    'fOqqqqqqqqOkkk',
    '.fOYYYYYYYOkk.',
    '..fOOOOOOOf...',
    '...O..O..O....',
  ], { O: '#0c0a10', f: '#2a2030', H: '#8a7ab0', F: '#b8a8e0', q: '#2a2238', Y: '#1a1424', k: '#3a3048', K: '#5a4a70', e: '#eef8ff', s: '#2a2238', l: '#5a5a7a', d: '#9a9ab8', W: '#b8b8d0' }),
  /** An orchid bee: shining violet with a tail of gold, its long tongue curled out ahead. */
  orchidBee: sprite([
    '....ll..ll.....',
    '...lwwllwwl....',
    '...lwWllwWl....',
    '..fOOOOOOOf....',
    '.fOZHFHHHHOkk..',
    'fOzzFggGggOkKk.',
    'sOzzgGggggOkek.',
    'fOzYgYggYgOkkks',
    '.fOZYYYYYYOkk.s',
    '..fOOOOOOOf..s.',
    '...O..O..O.....',
  ], { O: '#2a0e34', f: '#4a1e58', H: '#f0a0ff', F: '#ffe0ff', g: '#b04ad0', G: '#e08af4', Y: '#7a2a9a', z: '#f0b828', Z: '#fff080', k: '#3a1248', K: '#6a3a7c', e: '#fff0ff', s: '#e8b840', l: '#8fb8cc', w: '#eef8ff', W: '#c8e4f4' }),
  /** An emerald bee: head and back like cut emerald, its tail banded in yellow and black. */
  emeraldBee: sprite([
    '....ll..ll....',
    '...lwwllwwl...',
    '...lwWllwWl...',
    '..fOOOOOOOf...',
    '.fOybyFGFGOkk.',
    'fOybybGFgGOgGk',
    'sOybybgGFgOgek',
    'fOYbYbgggGOggk',
    '.fOYbYdddgOkk.',
    '..fOOOOOOOf...',
    '...O..O..O....',
  ], { O: '#0a2a1c', f: '#1c5a3c', F: '#d8ffe4', G: '#5cf0a0', g: '#1cb868', d: '#0e7a48', y: '#ffd84a', Y: '#d09a20', b: '#2a2414', k: '#0e4a2e', e: '#f4fff0', s: '#2a5a3a', l: '#8fb8cc', w: '#eef8ff', W: '#c8e4f4' }),
  /** A night bee: deep violet, its great eyes shining in the dark. */
  nightBee: sprite([
    '....ww..ww.....',
    '...wWWwwWWw....',
    '...wWlWWlWw....',
    '..kkkkkkkkk....',
    '.kpPkpPkpPkkk..',
    'kpPkppkppkyyYk.',
    'kppkppkppkyYyk.',
    'kdpkdpkdpkkyykk',
    '.kdkddkddkkkk..',
    '..kkkkkkkkk....',
    '...k..k..k.....',
  ], { k: '#1a1238', p: '#7a5cf0', P: '#b8a0ff', d: '#4a34b0', l: '#c8b8ff', w: '#a898f0', W: '#f4f0ff', y: '#ffe680', Y: '#ffffff' }),
  // A straw skep on a wooden stand, 20x17: drawn at the same pixel size as bees and flowers.
  hive: sprite([
    '........oooo........',
    '......ollyyyto......',
    '....ollyyyyyyyto....',
    '...oyttttttttttso...',
    '..ollyyyyyyyyyyyto..',
    '..ollyyyyyyyyyyyto..',
    '.oyttttttttttttttso.',
    '.ollyyyyyyyyyyyyyto.',
    '.ollyyyyyyyyyyyyyto.',
    'oytttttttddtttttttso',
    'ollyyyyyoddoyyyyyyto',
    'ollyyyyyddddyyyyyyto',
    'oyttttttddddttttttso',
    'oooooooooooooooooooo',
    '.owwwwwwwwwwwwwwwwo.',
    '.oWWWWWWWWWWWWWWWWo.',
    '.oo..............oo.',
  ], { o: '#5a3418', t: '#c89040', s: '#9a6a2c', y: '#f0c860', l: '#fbe39a', d: '#2b1d14', w: '#a8743e', W: '#7a4e28' }),
}

/** Grass greens, darkest to lightest. */
export const GRASS_GREENS = ['#3f7434', '#4a823a', '#548f41', '#62a04b', '#78b45c', '#94c874']
/** The ground as it wakes, each darkest to lightest: dried-out earth, straw, thin grass, and from there to a lush meadow. */
export const GROUNDS = [
  ['#694930', '#795539', '#876143', '#946d4c', '#a67e5a', '#bd9871'],
  ['#69502f', '#7f643c', '#907447', '#9e8351', '#b29863', '#c9b27e'],
  ['#5a6136', '#6b7140', '#7b814a', '#8a9054', '#a2a868', '#bcc080'],
  ['#4a6c36', '#567a3e', '#638847', '#719751', '#88ab60', '#a3c078'],
  GRASS_GREENS,
  ['#2f7a2c', '#3a8c33', '#45993b', '#55ab46', '#70c45a', '#98dc74'],
]
/** The grass the whole garden stands on, page and field alike. */
export const GRASS_BASE = GRASS_GREENS[2]

const SOIL = sprite([
  'bbbbbbbbbbbbbbbb',
  'bbbdbbbbbbblbbbb',
  'dddddddddddddddd',
  'bbbbbbbbbbbbbbbb',
  'bblbbbbbdbbbbbbb',
  'bbbbbbbbbbbbblbb',
  'dddddddddddddddd',
  'bbbbbbbbbbbbbbbb',
], { b: '#8a5a34', d: '#6a4024', l: '#a87448' })

const PAPER = sprite([
  'pppppppp',
  'pppppppp',
  'ppppppsp',
  'pppppppp',
  'pppppppp',
  'pspppppp',
  'pppppppp',
  'pppppppp',
], { p: '#f4e4c1', s: '#ead6ac' })

const FENCE_COLORS = { o: '#2b1d14', P: '#9a6438', L: '#c08a52', R: '#b07a46' }

/** Horizontal fence: a post with two rails running right. */
const FENCE_H = sprite([
  '.oo.....',
  'oLPo....',
  'oLPooooo',
  'oLPRRRRR',
  'oLPooooo',
  'oLPo....',
  'oLPooooo',
  'oLPRRRRR',
  'oLPooooo',
  'oooo....',
], FENCE_COLORS)

/** Vertical fence: a post cap with a rail running down. */
const FENCE_V = sprite([
  'oooooo',
  'oLPPPo',
  'oLPPPo',
  'oooooo',
  '.oRRo.',
  '.oRRo.',
  '.oRRo.',
  '.oRRo.',
], FENCE_COLORS)

/** Expose tiles to CSS as custom properties. */
export function installTiles(root: HTMLElement) {
  root.style.setProperty('--grass', GRASS_BASE)
  root.style.setProperty('--tile-soil', `url("${toDataUri(SOIL)}")`)
  root.style.setProperty('--tile-paper', `url("${toDataUri(PAPER)}")`)
  root.style.setProperty('--tile-fence-h', `url("${toDataUri(FENCE_H)}")`)
  root.style.setProperty('--tile-fence-v', `url("${toDataUri(FENCE_V)}")`)
}

/** Each bee species' sprite, as drawn on the field and in the hive's Bees tab. */
export const BEE_SPRITES: Record<BeeId, PixelGrid> = {
  honeybee: ICONS.honeybee,
  bumblebee: ICONS.bumblebee,
  'mason-bee': ICONS.masonBee,
  'carpenter-bee': ICONS.carpenterBee,
  'orchid-bee': ICONS.orchidBee,
  'emerald-bee': ICONS.emeraldBee,
  'night-bee': ICONS.nightBee,
}

/** A night bee that gathers by day: smaller, like the honeybees beside it, its legs bare or with a sack of pollen. */
const SMALL_NIGHT = ['...ww.ww....', '..wWWwWWw...', '..kkkkkkk...', '.kpPkpPkkk..', 'kpPkppkyyYk.', 'kppkppkyYyk.', '.kdkddkkyk..', '..kkkkkkk...']
const NIGHT = { k: '#1a1238', p: '#7a5cf0', P: '#b8a0ff', d: '#4a34b0', w: '#a898f0', W: '#f4f0ff', y: '#ffe680', Y: '#ffffff', S: '#f08a24', Z: '#ffe680', X: '#c0601a' }
/** The bees that gather, smaller than the rest. */
export const GATHERER_SPRITES = {
  honeybee: { empty: ICONS.gatherer, full: ICONS.gathererFull },
  'night-bee': { empty: sprite([...SMALL_NIGHT, '...k..k.....'], NIGHT), full: sprite([...SMALL_NIGHT, '..kSZSSk....', '..kSSSXk....', '...kXXk.....'], NIGHT) },
}
