// The game's own mouse cursors, drawn as pixel art: a plain orange arrowhead, the same for pointing,
// clicking and dragging the honeycomb; greyed out over a disabled button, and a fly swatter over a
// wasp. Installed as CSS variables (see installCursors).
import { sprite, toDataUri, type PixelGrid } from './pixel'

/** Each pixel of a cursor sprite shows this many screen pixels wide. */
const SCALE = 2

/** The arrowhead: a triangle pointing up-left, no tail. L is its lit edge, D its shaded underside. */
const ARROWHEAD = [
  'O.........',
  'OO........',
  'OLO.......',
  'OLYO......',
  'OLYYO.....',
  'OLYYYO....',
  'OYYYYYO...',
  'OYYYYYYO..',
  'OYYDDOOOO.',
  'OYDOO.....',
  'ODO.......',
  'OO........',
]

const ORANGE = { O: '#3a1e08', L: '#ffbe5c', Y: '#f58a1f', D: '#c8601a' }
const GREY = { O: '#4a4440', L: '#ece6dc', Y: '#c4bcae', D: '#9a9286' }

/** A fly swatter, to swat wasps with: its mesh is where it hits. */
const SWATTER = sprite([
  '.DDDDDD.......',
  'DMRMRMRD......',
  'DRMRMRMD......',
  'DMRMRMRD......',
  'DRMRMRMD......',
  'DMRMRMRD......',
  '.DDDDDDD......',
  '......DWD.....',
  '.......DWD....',
  '........DWD...',
  '.........DWD..',
  '..........DWD.',
  '...........DD.',
], { D: '#3a1a10', M: '#ffb0a0', R: '#e05040', W: '#a8743a' })

/** A cursor value for CSS: the picture, its hot spot (in sprite pixels), and the plain cursor to fall back on. */
const cursor = (grid: PixelGrid, x: number, y: number, fallback: string) => `url("${toDataUri(grid, SCALE)}") ${x * SCALE} ${y * SCALE}, ${fallback}`

export const CURSORS = {
  arrow: sprite(ARROWHEAD, ORANGE),
  swat: SWATTER,
  no: sprite(ARROWHEAD, GREY),
}

/** Set the cursors as CSS variables on the page: --cursor, --cursor-point, --cursor-grab, --cursor-grabbing, --cursor-swat, --cursor-no. */
export function installCursors(root: HTMLElement) {
  root.style.setProperty('--cursor', cursor(CURSORS.arrow, 0, 0, 'default'))
  root.style.setProperty('--cursor-point', cursor(CURSORS.arrow, 0, 0, 'pointer'))
  root.style.setProperty('--cursor-grab', cursor(CURSORS.arrow, 0, 0, 'grab'))
  root.style.setProperty('--cursor-grabbing', cursor(CURSORS.arrow, 0, 0, 'grabbing'))
  root.style.setProperty('--cursor-swat', cursor(CURSORS.swat, 3, 3, 'crosshair'))
  root.style.setProperty('--cursor-no', cursor(CURSORS.no, 0, 0, 'not-allowed'))
}
