// Hand-drawn pixel icons and background tiles.
import type { BeeSpeciesId } from './hives'
import { sprite, toDataUri, type PixelGrid } from './pixel'

const GOLD = { o: '#6b4a10', y: '#f6d040', l: '#fff2a0', s: '#d09a20' }


/** One bird shape, coloured per species: H head, e eye, k beak, B body, W wing, T tail, C belly. */
const BIRD_SHAPE = [
  '......oo..',
  '.....oHHo.',
  '.....oHeHk',
  '.oooooHHo.',
  'oTTBBWWBo.',
  '.oTBBBBo..',
  '..oCCCo...',
  '...o..o...',
]

/** The bird that visits the feeder. */
export const BIRD_SPRITE: PixelGrid = sprite(BIRD_SHAPE, { o: '#2b1d14', H: '#8a5a32', e: '#111111', k: '#3a2a1e', B: '#9a6a3c', W: '#6a4422', T: '#6a4422', C: '#e2c79a' })

export const ICONS: Record<string, PixelGrid> = {
  coin: sprite([
    '..oooo..',
    '.olllyo.',
    'olyyyyso',
    'olysyyso',
    'olysyyso',
    'olyyyyso',
    '.oyssso.',
    '..oooo..',
  ], GOLD),
  feeder: sprite([
    '....oo....',
    '...oRRo...',
    '..oRRRRo..',
    '.oRRRRRRo.',
    'oooooooooo',
    '.oP....Po.',
    '.oP....Po.',
    '.oPyyyyPo.',
    'oooooooooo',
    '.oLLLLLLo.',
    '..oooooo..',
  ], { o: '#2b1d14', R: '#a0442c', P: '#9a6438', L: '#c08a52', y: '#e8c060' }),
  honey: sprite([
    '...oo...',
    '...oo...',
    '..oyyo..',
    '.oylyyo.',
    'oylyyyyo',
    'oyyyyydo',
    '.oyyddo.',
    '..oooo..',
  ], { ...GOLD, y: '#f6b830', l: '#ffe7a0', d: '#c87a10' }),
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
  can: sprite([
    '.ooo....',
    'o...o...',
    'ommmmo.o',
    'omlmmmoo',
    'omlmmmo.',
    'ommmmo..',
    'osssso..',
    '.oooo...',
  ], { o: '#2a3440', m: '#6a9ac8', l: '#b8dcf8', s: '#3a6088' }),
  /** Two bars: pause the garden. */
  pause: sprite([
    'oooo.oooo',
    'oyyo.oyyo',
    'oyyo.oyyo',
    'oyyo.oyyo',
    'oyyo.oyyo',
    'oyyo.oyyo',
    'oyyo.oyyo',
    'oooo.oooo',
  ], { o: '#2b1d14', y: '#f6c430' }),
  /** A triangle: let the garden run again. */
  play: sprite([
    'oo......',
    'oyoo....',
    'oyyyoo..',
    'oyyyyyoo',
    'oyyyyyoo',
    'oyyyoo..',
    'oyoo....',
    'oo......',
  ], { o: '#2b1d14', y: '#7ac850' }),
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
  /** Shimmering pollen: pale, catching every colour (the field animates its hue). */
  shimmerPuff: sprite([
    '..o.o..',
    '.oyyyo.',
    'oywyyyo',
    '.yyyyy.',
    'oyyyyyo',
    '.o.o.o.',
  ], { o: '#c070e0', y: '#ffb0f0', w: '#ffffff' }),
  /** Bitter pollen: dark and heavy. */
  bitterPuff: sprite([
    '..o.o..',
    '.oyyyo.',
    'oywyyyo',
    '.yyyyy.',
    'oyyyyyo',
    '.o.o.o.',
  ], { o: '#2a2018', y: '#6a5a30', w: '#a89860' }),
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
  /** Pollen on a flower no bee has come for yet. */
  pollen: sprite([
    'y...y..',
    '..w...y',
    '.y..y..',
  ], { y: '#ffd84a', w: '#fffbe0' }),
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
  /** A guard bee: a deep amber body, its sting out behind, and a steel helmet; no pollen sack. */
  guard: sprite([
    '....ll..ll....',
    '...lwwllwwl...',
    '...lwWllwWl...',
    '..fOOOOOOOOOO.',
    '.fOHHBBHHBOGMO',
    'fOHyFbbyFbOMeO',
    'sOyyybbyybOMMO',
    'fOYyYbbYybOMMO',
    '.fOYYbbYYbOOO.',
    '..fOOOOOOOf...',
    '...O..O..O....',
  ], { O: '#2b1d14', f: '#6a3a18', H: '#ffc060', F: '#ffe0a0', y: '#e08a1a', Y: '#a85a10', b: '#2b1d14', B: '#4a3424', e: '#1a1410', s: '#d8d0c0', l: '#8fb8cc', w: '#eef8ff', W: '#c8e4f4', M: '#8a96a0', G: '#d0d8e0' }),
  /** A warning sign at the field's edge, where a wasp is about to fly in: a yellow triangle with a "!". */
  waspWarning: sprite([
    '.....OO.....',
    '....OYYO....',
    '....OYYO....',
    '...OYOOYO...',
    '...OYOOYO...',
    '..OYYOOYYO..',
    '..OYYOOYYO..',
    '.OYYYYYYYYO.',
    '.OYYYOOYYYO.',
    'OYYYYOOYYYYO',
    'OSSSSSSSSSSO',
    '.OOOOOOOOOO.',
  ], { O: '#2b1d14', Y: '#ffd040', S: '#c88a10' }),
  /** A wasp: a striped tail, a thin waist and a red eye, its sting to the left. */
  wasp: sprite([
    '......ll.ll...',
    '.....lwwlwwl.O',
    '.....lWWlWWlO.',
    '..OOOOO.fOOOO.',
    '.OHHOHHOODHHHO',
    'syyOyyOOdOyrrO',
    '.OYYOYYOODYYYO',
    '..OOOOO.OOOOO.',
    '...O..O..O.O..',
  ], { O: '#2b1d14', H: '#ffe060', y: '#f2c01a', Y: '#c88a10', d: '#2b1d14', D: '#4a3424', f: '#6a4a30', r: '#c0301e', s: '#2b1d14', l: '#8fb8cc', w: '#eef8ff', W: '#c8e4f4' }),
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
  /** An orchid bee: shining metallic green. */
  orchidBee: sprite([
    '....ll..ll....',
    '...lwwllwwl...',
    '...lwWllwWl...',
    '..fOOOOOOOf...',
    '.fOHHFHHHZOkk.',
    'fOHgFggGgzOkKk',
    'sOgggGgggzOkek',
    'fOYgYggYgzOkkk',
    '.fOYYYYYYZOkk.',
    '..fOOOOOOOf...',
    '...O..O..O....',
  ], { O: '#0e2a18', f: '#1e4a30', H: '#7ae0a8', F: '#c8ffd8', g: '#2aa86a', G: '#a8f0c0', Y: '#147a48', z: '#e8c040', Z: '#fff080', k: '#123a22', K: '#2a5a3a', e: '#eef8ff', s: '#2a5a3a', l: '#8fb8cc', w: '#eef8ff', W: '#c8e4f4' }),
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
  arrow: sprite([
    '....o...',
    '....oo..',
    'ooooyoo.',
    'oyyyyyyo',
    'oyyyyyyo',
    'ooooyoo.',
    '....oo..',
    '....o...',
  ], { o: '#2b1d14', y: '#ffe066' }),
  pod: sprite([
    '...gg...',
    '..gllg..',
    '.gllllg.',
    '.glbblg.',
    '.gbbbbg.',
    '.gbbbbg.',
    '..gbbg..',
    '...gg...',
  ], { g: '#2d5a1e', l: '#8fd068', b: '#c89040' }),
  heart: sprite([
    '.oo.oo..',
    'orrorro.',
    'orlrrro.',
    'orrrrro.',
    '.orrro..',
    '..oro...',
    '...o....',
    '........',
  ], { o: '#5a1020', r: '#e04a5a', l: '#ff9aa0' }),
}

/** Grass greens, darkest to lightest. */
export const GRASS_GREENS = ['#3f7434', '#4a823a', '#548f41', '#62a04b', '#78b45c', '#94c874']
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
export const BEE_SPRITES: Record<BeeSpeciesId, PixelGrid> = {
  honeybee: ICONS.bee,
  bumblebee: ICONS.bumblebee,
  'mason-bee': ICONS.masonBee,
  'carpenter-bee': ICONS.carpenterBee,
  'orchid-bee': ICONS.orchidBee,
}
