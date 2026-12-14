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
    '....lll.lll.',
    '...lwwwlwwwl',
    '....lwwlwwl.',
    '..ooooooooo.',
    '.oyybyybykko',
    'ooyybyybykwo',
    '.oyybyybykko',
    '..ooooooooo.',
    '...o..o..o..',
  ], { o: '#2b1d14', y: '#f6c430', b: '#2b1d14', k: '#3a2a1e', w: '#eef8ff', l: '#8fb8cc' }),
  /** A gatherer bee: small and quick, with a pollen sack on its legs. */
  gatherer: sprite([
    '...ll.ll..',
    '..lwwlwwl.',
    '.ooooooo..',
    'oyybyybkko',
    'oyybyybkwo',
    '.ooooooo..',
    '..oSSo....',
    '...SS.....',
  ], { o: '#2b1d14', y: '#f6c430', b: '#2b1d14', k: '#3a2a1e', w: '#eef8ff', l: '#8fb8cc', S: '#f08a24' }),
  /** A guard bee: a deep amber body, its sting out behind, and a steel helmet; no pollen sack. */
  guard: sprite([
    '.....ll.ll..',
    '....lwwlwwl.',
    '..ooooooooo.',
    '.oyybyybKKKo',
    'soyybyybKwKo',
    '.oyybyybKKKo',
    '..ooooooooo.',
    '...o.o..o...',
  ], { o: '#2b1d14', y: '#e08a1a', b: '#2b1d14', K: '#8a96a0', w: '#e8eef2', l: '#8fb8cc', s: '#d8d0c0' }),
  /** A wasp: a striped tail, a thin waist and a red eye, its sting to the left. */
  wasp: sprite([
    '.....ll.ll...',
    '....lwwlwwl.o',
    '.....lllll.o.',
    '..oooo.ooooo.',
    '.oyyoyo.oyyko',
    'oyyoyyoooyyyo',
    '.oyyoyo.ooooo',
    '..oooo..o.o..',
  ], { o: '#2b1d14', y: '#f2c01a', l: '#8fb8cc', w: '#eef8ff', k: '#c0301e' }),
  /** A gatherer bee with pollen in its sack. */
  gathererFull: sprite([
    '...ll.ll..',
    '..lwwlwwl.',
    '.ooooooo..',
    'oyybyybkko',
    'oyybyybkwo',
    '.ooooooo..',
    '.oSSSSo...',
    '..SYSS....',
    '...SS.....',
  ], { o: '#2b1d14', y: '#f6c430', b: '#2b1d14', k: '#3a2a1e', w: '#eef8ff', l: '#8fb8cc', S: '#f08a24', Y: '#ffe680' }),
  /** A bumblebee: rounder and fuzzier, with a white-orange tail. */
  bumblebee: sprite([
    '....lll.lll.',
    '...lwwwlwwwl',
    '..oooooooooo',
    '.orrybbyykko',
    'orrrybbyykwo',
    'orrrybbyykko',
    '.orrybbyykko',
    '..ooooooooo.',
    '...o..o..o..',
  ], { o: '#2b1d14', y: '#f6c430', b: '#2b1d14', k: '#3a2a1e', w: '#eef8ff', l: '#8fb8cc', r: '#f08a3c' }),
  /** A mason bee: small, dark and steel-blue. */
  masonBee: sprite([
    '....lll.lll.',
    '...lwwwlwwwl',
    '....lwwlwwl.',
    '..ooooooooo.',
    '.ommMmmmmkko',
    'oommmMmmmkwo',
    '.ommmmmmmkko',
    '..ooooooooo.',
    '...o..o..o..',
  ], { o: '#141c2b', m: '#3a5a8a', M: '#8ab0e0', k: '#1c2438', w: '#eef8ff', l: '#8fb8cc' }),
  /** A carpenter bee: big and shiny black, with dusky wings. */
  carpenterBee: sprite([
    '...llll.llll',
    '..lddddldddl',
    '...lddddddl.',
    '.oooooooooo.',
    'okkkkKkkkkko',
    'okkkkkKkkkwo',
    'okkkkkkkkkko',
    '.oooooooooo.',
    '..o..o..o...',
  ], { o: '#0c0a10', k: '#2a2238', K: '#8a7ab0', w: '#eef8ff', l: '#5a5a7a', d: '#9a9ab8' }),
  /** An orchid bee: shining metallic green. */
  orchidBee: sprite([
    '....lll.lll.',
    '...lwwwlwwwl',
    '....lwwlwwl.',
    '..ooooooooo.',
    '.oggGgggykko',
    'ooggggGgykwo',
    '.oggggggykko',
    '..ooooooooo.',
    '...o..o..o..',
  ], { o: '#0e2a18', g: '#2aa86a', G: '#a8f0c0', y: '#e8c040', k: '#123a22', w: '#eef8ff', l: '#8fb8cc' }),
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
