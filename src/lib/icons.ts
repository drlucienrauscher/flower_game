// Hand-drawn pixel icons and background tiles.
import { BEES, type BeeId } from './skills'
import { createGrid, sprite, stamp, toDataUri, type PixelGrid } from './pixel'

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
  /** A silver puff, from a whirlwind: catch one and every other comes along. */
  silverPuff: sprite([
    '..o.o..',
    '.oyyyo.',
    'oywyyyo',
    '.yyyyy.',
    'oyyyyyo',
    '.o.o.o.',
  ], { o: '#5a6a80', y: '#d8e4f0', w: '#ffffff' }),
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
  /** Thunder pollen: a bolt in a grain as dark as a storm. */
  sparkPuff: grain({ o: '#26307a', b: '#4a5cc0', B: '#8fa2f0', d: '#37459c' }, [
    '...yyy.',
    '..yyy..',
    '.yyW...',
    '.yyyyy.',
    '...yy..',
    '..yy...',
    '..y....',
  ], { y: '#ffe23a', W: '#ffffff' }),
  /** Fertile pollen: a dandelion gone to seed, in a grain as green as grass. */
  bloomPuff: grain({ o: '#2a6a2e', b: '#58b044', B: '#a4e080', d: '#3f8f38' }, [
    '.w.w.w.',
    'w.www.w',
    '.wwbww.',
    'w.www.w',
    '.w.s.w.',
    '...s...',
    '...s...',
  ], { w: '#ffffff', b: '#8a5a30', s: '#1f5a28' }),
  /** Spring pollen: a white blossom in a rosy grain. */
  wavePuff: grain({ o: '#b83a78', b: '#ff86ba', B: '#ffc4de', d: '#e0609c' }, [
    '.ww.ww.',
    'wwwwwww',
    '.wwyww.',
    '..yoy..',
    '.wwyww.',
    'wwwwwww',
    '.ww.ww.',
  ], { w: '#ffffff', y: '#ffd83a', o: '#f09a10' }),
  /** Butterfly pollen: a small butterfly in a grain as blue as the sky. */
  cometPuff: grain({ o: '#3a86b8', b: '#9adcf8', B: '#e0f6ff', d: '#6cbce4' }, [
    'oo...oo',
    'oyokoyo',
    'oookooo',
    '.ookoo.',
    '.oykyo.',
    '.oo.oo.',
  ], { o: '#f06a10', y: '#ffd040', k: '#2a1a20' }),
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
}

/** Grass greens, darkest to lightest. */
export const GRASS_GREENS = ['#3f7434', '#4a823a', '#548f41', '#62a04b', '#78b45c', '#94c874']
/** The same greens where the hive warms the ground: fresh and sunny, one for one. */
export const SUNNY_GREENS = ['#4c8a24', '#68a232', '#80b63e', '#94c648', '#b8da5c', '#dcf088']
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
}

/** A gatherer of one species, its legs bare and with its sack of pollen. */
const gathererOf = (body: string[], colours: Record<string, string>) => ({
  empty: sprite([...body, '...O..O.....'], colours),
  full: sprite([...body, '..OSZSSO....', '..OSSSXO....', '...OXXO.....'], { ...colours, S: '#f08a24', Z: '#ffe680', X: '#c0601a' }),
})
/** Gatherer bees by the species of the hive's bees: smaller than its worker bees, in the same colours. */
export const GATHERER_SPRITES: Record<BeeId, { empty: PixelGrid; full: PixelGrid }> = {
  honeybee: { empty: ICONS.gatherer, full: ICONS.gathererFull },
  'bumblebee': gathererOf([
    '...ll.ll....',
    '..lwwlwWl...',
    '.ffOOOOOff..',
    'fOQQBBHBOkk.',
    'fOrQbbFbOkKk',
    'fOrrbbybOkek',
    '.fORbbYbOkk.',
    '..fOOOOOf...',
  ], { O: '#2b1d14', f: '#6a4a30', H: '#ffe98a', F: '#fff2b0', y: '#f6c430', Y: '#d9932a', b: '#2b1d14', B: '#4a3424', k: '#3a2a1e', K: '#6a5242', e: '#fffbe8', l: '#8fb8cc', w: '#eef8ff', W: '#c8e4f4', Q: '#ffd0a0', r: '#f08a3c', R: '#c0602a' }),
  'mason-bee': gathererOf([
    '...ll.ll....',
    '..lwwlwWl...',
    '..fOOOOOf...',
    '.fOHFHHHOkk.',
    'fOHyFyyFOkKk',
    'sOyyyFyyOkek',
    '.fOYYYYYOkk.',
    '..fOOOOOf...',
  ], { O: '#141c2b', f: '#2a3448', H: '#8ab0e0', F: '#b8d4f4', y: '#3a5a8a', Y: '#22385a', k: '#1c2438', K: '#3a4a68', e: '#eef8ff', s: '#3a4a68', l: '#8fb8cc', w: '#eef8ff', W: '#c8e4f4' }),
  'carpenter-bee': gathererOf([
    '..lll.lll...',
    '..lddlddl...',
    '..fOOOOOf...',
    '.fOHHqqqOkk.',
    'fOHqFqqqOkKk',
    'sOqqqqqqOkek',
    '.fOYYYYYOkk.',
    '..fOOOOOf...',
  ], { O: '#0c0a10', f: '#2a2030', H: '#8a7ab0', F: '#b8a8e0', q: '#2a2238', Y: '#1a1424', k: '#3a3048', K: '#5a4a70', e: '#eef8ff', s: '#2a2238', l: '#5a5a7a', d: '#9a9ab8', W: '#b8b8d0' }),
  'orchid-bee': gathererOf([
    '...ll.ll....',
    '..lwwlwWl...',
    '..fOOOOOf...',
    '.fOHFHHZOkk.',
    'fOHgFgGzOkKk',
    'sOggGggzOkek',
    '.fOYYYYZOkk.',
    '..fOOOOOf...',
  ], { O: '#0e2a18', f: '#1e4a30', H: '#7ae0a8', F: '#c8ffd8', g: '#2aa86a', G: '#a8f0c0', Y: '#147a48', z: '#e8c040', Z: '#fff080', k: '#123a22', K: '#2a5a3a', e: '#eef8ff', s: '#2a5a3a', l: '#8fb8cc', w: '#eef8ff', W: '#c8e4f4' }),
}

/** A scout of each species: a gatherer's body, no pollen, its long feelers out ahead. */
export const SCOUT_SPRITES: Record<BeeId, PixelGrid> = Object.fromEntries(
  BEES.map((kind) => {
    const body = GATHERER_SPRITES[kind].empty
    const g = createGrid(body[0].length, body.length + 2)
    stamp(g, body, 0, 2)
    for (const [x, y] of [[9, 4], [9, 3], [9, 2], [9, 1], [8, 0], [10, 4], [11, 3], [11, 2], [11, 1], [11, 0]]) g[y][x] = '#2b1d14'
    return [kind, g]
  }),
) as Record<BeeId, PixelGrid>
