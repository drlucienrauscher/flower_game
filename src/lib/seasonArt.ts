// What the queen's seasons bring out of the meadow: blossom and spring flowers, poppies and wheat, fallen leaves and
// mushrooms, snow. The ground itself stays as green as it was.
import { sprite, type PixelGrid } from './pixel'
import type { Season } from './seasons'

const g = { g: '#2e8a34', G: '#58b83c' }
const leaves = [['#e8542c', '#b02c20'], ['#f0942c', '#c0601c'], ['#f8cc40', '#d08c20'], ['#d03a34', '#8a1f28'], ['#b8682c', '#7c4020']]
/** What lies flat, also between the garden's flowers, and what stands, only outside it. */
export const FLAT: PixelGrid[][] = [
  [sprite(['.p', 'pP'], { p: '#ffc4dc', P: '#f08cb8' }), sprite(['pp'], { p: '#fff0f6' }), sprite(['p.', 'Pp'], { p: '#ffd8e8', P: '#f4a0c4' })],
  [sprite(['.W.', 'WyW', '.W.'], { W: '#fffdf0', y: '#ffd02a' }), sprite(['G.G', '.g.'], g), sprite(['.r', 'rR'], { r: '#ff5a50', R: '#c02838' })],
  leaves.flatMap(([a, b]) => [sprite(['.a.a', 'aaab', '.ab.', '..b.'], { a, b }), sprite(['.aa', 'aab', 'b..'], { a, b }), sprite(['aa.', '.ab'], { a, b })]),
  [sprite(['..wwww..', '.wwwwwww', 'wwwwwwww', 'wwwwwwws', '.sswwss.'], { w: '#f8fcff', s: '#bcd4ec' }), sprite(['.wwww.', 'wwwwww', 'swwwws', '.ssss.'], { w: '#ffffff', s: '#c8dcf0' }), sprite(['.ww.', 'wwww', '.ss.'], { w: '#f4faff', s: '#b4cce8' })],
]
const TALL: PixelGrid[][] = [
  [
    sprite(['v.v', 'vVv', '.V.', '.g.', 'g..'], { v: '#c08af4', V: '#8a4ad0', ...g }),
    sprite(['.y.y.', 'yyOyy', '.yOy.', '..g..', '.gg..', '..g.g'], { y: '#ffe24a', O: '#f08a20', ...g }),
    sprite(['.PpP.', 'PpwpP', '.PpP.', '..g..', '..gG.'], { P: '#f07ab0', p: '#ffb0d4', w: '#fff6dc', ...g }),
  ],
  [
    sprite(['.rRr.', 'rRrRr', 'rkkkr', '.rrr.', '..g..', '..g..', '.Gg..'], { r: '#f0402c', R: '#ff7a50', k: '#3a1420', ...g }),
    sprite(['.y..y', 'yY.Yy', '.y.y.', 'yY.Yy', '.y.y.', '.o.o.', '.g.g.', '.g.gG', '..gg.'], { y: '#ffe46a', Y: '#f4bc34', o: '#d89a28', ...g }),
    sprite(['b.b.b', '.bBb.', 'bBwBb', '.bBb.', '..g..', '..g..', '..gG.'], { b: '#4a7af4', B: '#7ab0ff', w: '#e0f0ff', ...g }),
    sprite(['.yyy.', 'yYyYy', 'ykKky', 'yYyYy', '.yyy.', '..g..', 'G.g..', '.gg.G', '..gG.', '..g..'], { y: '#ffc81c', Y: '#ffe87a', k: '#7a4414', K: '#a8662a', ...g }),
  ],
  [
    sprite(['.rrr.', 'rwrrr', 'rrrwR', '.cCc.', '..c..', '.cc..'], { r: '#e03c30', R: '#a82430', w: '#fff6ec', c: '#f8e8cc', C: '#c8a884' }),
    sprite(['..g..', '.oOo.', 'oOoOd', 'oOoOd', '.odd.'], { o: '#f08a24', O: '#ffb44a', d: '#b8541c', ...g }),
    sprite(['.y.', 'y.Y', '.Y.', 'o.o', '.o.', '.o.'], { y: '#f0c060', Y: '#d89838', o: '#a86c28' }),
    sprite(['.mm.', 'mMmm', '.cc.', '.cc.'], { m: '#b8743c', M: '#e0a868', c: '#f4e0c0' }),
  ],
  [
    sprite(['.w.', 'wWw', '.g.', '.g.', 'g..'], { w: '#ffffff', W: '#d8f0ff', ...g }),
    sprite(['..s..', '.sws.', '.gsg.', 'swwsg', '.ggg.', 'gswwg', 'ggggg', '..b..'], { s: '#e4f2ff', w: '#ffffff', g: '#2c6a54', b: '#5a3a24' }),
  ],
]

/** How thickly things stand where they gather, and how many of them stand rather than lie, season by season. */
const THICK = [1.5, 1.7, 2.3, 3.2]
const STANDS = [0.5, 0.62, 0.1, 0.07]
/** What a season brings to a spot, by two dice of its own and how much gathers there: nothing, something lying, or, outside the garden, something standing. */
export function brings(s: Season, r: number, r2: number, drift: number, inside: boolean): { art: PixelGrid; tall: boolean } | null {
  if (r > (drift - 0.22) * THICK[s]) return null
  const tall = !inside && r2 < STANDS[s]
  const all = (tall ? TALL : FLAT)[s]
  return { art: all[Math.floor(r2 * 997) % all.length], tall }
}
