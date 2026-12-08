// Hand-drawn pixel icons and background tiles.
import { sprite, toDataUri, type PixelGrid } from './pixel'

const GOLD = { o: '#6b4a10', y: '#f6d040', l: '#fff2a0', s: '#d09a20' }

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
  pollen: sprite([
    '.o..o.o.',
    '..oyyo..',
    'ooylydo.',
    '.oyydyyo',
    'oydyyyso',
    '.oyysdo.',
    '..osso.o',
    '.o.oo...',
  ], { ...GOLD, y: '#ffe680', d: '#e0a020', s: '#c8901a' }),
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
  scissors: sprite([
    'o.....o.',
    'lo...ol.',
    '.lo.ol..',
    '..lol...',
    '..oro...',
    '.or.ro..',
    'or...ro.',
    'oo...oo.',
  ], { o: '#3a3a4a', l: '#c8ccd8', r: '#d04050' }),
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

/** Expose tiles to CSS as custom properties. */
export function installTiles(root: HTMLElement) {
  root.style.setProperty('--tile-grass', `url("${toDataUri(GRASS)}")`)
  root.style.setProperty('--tile-soil', `url("${toDataUri(SOIL)}")`)
  root.style.setProperty('--tile-paper', `url("${toDataUri(PAPER)}")`)
}
