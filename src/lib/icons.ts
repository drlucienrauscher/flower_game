// Hand-drawn pixel icons and background tiles.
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

/** Birds that visit the feeder. */
export const BIRD_SPRITES: Record<string, PixelGrid> = {
  sparrow: sprite(BIRD_SHAPE, { o: '#2b1d14', H: '#8a5a32', e: '#111111', k: '#3a2a1e', B: '#9a6a3c', W: '#6a4422', T: '#6a4422', C: '#e2c79a' }),
  jay: sprite(BIRD_SHAPE, { o: '#2b1d14', H: '#d8b8a8', e: '#111111', k: '#2b1d14', B: '#c99a86', W: '#3a7ad0', T: '#1e1a1a', C: '#f0e0d0' }),
  blackbird: sprite(BIRD_SHAPE, { o: '#0e0b0b', H: '#24201f', e: '#f0a020', k: '#f0a020', B: '#2a2524', W: '#1a1716', T: '#1a1716', C: '#3a3434' }),
  waxwing: sprite(BIRD_SHAPE, { o: '#2b1d14', H: '#c89a7a', e: '#111111', k: '#111111', B: '#b88a6e', W: '#6a5a5a', T: '#e8c020', C: '#e8d0b8' }),
  parakeet: sprite(BIRD_SHAPE, { o: '#1a3a12', H: '#6ac040', e: '#111111', k: '#d02020', B: '#5ab038', W: '#3a8a28', T: '#2e6a20', C: '#a8e070' }),
}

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
  hive: sprite([
    '....oooo....',
    '..oottttoo..',
    '.ottyyyytto.',
    '.oyyyyyyyyo.',
    'otttttttttto',
    'oyyyyyyyyyyo',
    'oyyyoddoyyyo',
    'otttoddottto',
    'oyyyoddoyyyo',
    'oooooooooooo',
  ], { o: '#5a3418', t: '#c89040', y: '#f0c860', d: '#2b1d14' }),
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

const GRASS = sprite([
  'gggggggggggggggg',
  'gggdgggggggggLgg',
  'ggdLgggggggggggg',
  'gggggggggdgggggg',
  'gggggggggLdggggg',
  'gLgggggggggggggg',
  'gggggggggggggdgg',
  'gggggdgggggggLgg',
  'ggggdLgggggggggg',
  'gggggggggggggggg',
  'ggggggggggLggggg',
  'gdgggggggggggggg',
  'gLgggggggggdgggg',
  'ggggggLgggdLgggg',
  'gggggdgggggggggg',
  'gggggggggggggggg',
], { g: '#6bb04a', d: '#4f9038', L: '#94d468' })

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
  root.style.setProperty('--tile-grass', `url("${toDataUri(GRASS)}")`)
  root.style.setProperty('--tile-soil', `url("${toDataUri(SOIL)}")`)
  root.style.setProperty('--tile-paper', `url("${toDataUri(PAPER)}")`)
  root.style.setProperty('--tile-fence-h', `url("${toDataUri(FENCE_H)}")`)
  root.style.setProperty('--tile-fence-v', `url("${toDataUri(FENCE_V)}")`)
}
