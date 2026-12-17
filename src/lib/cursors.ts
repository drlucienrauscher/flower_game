// The game's own mouse cursors, drawn as pixel art: a plain orange arrowhead, the same for pointing,
// clicking and dragging the honeycomb; greyed out over a disabled button. Installed as CSS variables (see installCursors).
import { sprite, toDataUri, type PixelGrid } from './pixel'


/** The arrowhead: a triangle pointing up-left, no tail. L is its lit edge, D its shaded underside. */
const ARROWHEAD = [
  'O.....',
  'OO....',
  'OLO...',
  'OLYO..',
  'OLYYO.',
  'OYYDOO',
  'OYOO..',
  'OO....',
]

const ORANGE = { O: '#3a1e08', L: '#ffbe5c', Y: '#f58a1f', D: '#c8601a' }
const GREY = { O: '#4a4440', L: '#ece6dc', Y: '#c4bcae', D: '#9a9286' }

/** A cursor value for CSS: the picture, each of its pixels `scale` screen pixels wide, its hot spot, and the plain cursor to fall back on. */
const cursor = (grid: PixelGrid, scale: number, fallback: string) => `url("${toDataUri(grid, scale)}") 0 0, ${fallback}`

export const CURSORS = {
  arrow: sprite(ARROWHEAD, ORANGE),
  no: sprite(ARROWHEAD, GREY),
}

/**
 * Set the cursors as CSS variables on the page: --cursor, --cursor-point, --cursor-grab, --cursor-grabbing, --cursor-no.
 * Their pixels are as big as the garden's, so they grow smaller with it as it grows.
 */
export function installCursors(root: HTMLElement, scale: number) {
  root.style.setProperty('--cursor', cursor(CURSORS.arrow, scale, 'default'))
  root.style.setProperty('--cursor-point', cursor(CURSORS.arrow, scale, 'pointer'))
  root.style.setProperty('--cursor-grab', cursor(CURSORS.arrow, scale, 'grab'))
  root.style.setProperty('--cursor-grabbing', cursor(CURSORS.arrow, scale, 'grabbing'))
  root.style.setProperty('--cursor-no', cursor(CURSORS.no, scale, 'not-allowed'))
}
