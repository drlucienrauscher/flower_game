// A pixel icon for each cell of the honeycomb, every one its own. New bees shows the bee of its cell, and a family's cells
// its flowers (see Honeycomb.svelte).
import { BEE_SPRITES, GATHERER_SPRITES, ICONS, HEATHER, HEATHER_INKS, POPPY, POPPY_INKS, SUNFLOWER, SUNFLOWER_INKS } from './icons'
import { PUFF_HUES } from './paint'
import { createGrid, sprite, stamp, type PixelGrid } from './pixel'
import { RING_OUT, CELLS, type BeeId, type PlainSkillId } from './skills'

const INK = '#2b1d14'

/** A piece of honeycomb, the icon of the whole tree: two cells full of honey, and a pale one still to fill. */
const BUZZ_INKS = { k: INK, y: '#f6c430', Y: '#ffe070', w: '#eef8ff', l: '#8fb8cc', z: '#fff2b0', p: '#e86a98', P: '#ffc0e0', g: '#4a9a3a', L: '#ffe040' }

export const HONEYCOMB: PixelGrid = sprite([
  '..........o..........',
  '........ooyoo........',
  '......ooyyyyyoo......',
  '.....oyyyYhhyyyo.....',
  '.....oyyYYhhhyyo.....',
  '.....oyyhhhhhyyo.....',
  '.....oyyhhhhhyyo.....',
  '.....oyyhhhhhyyo.....',
  '.....oyyydddyyyo.....',
  '...ooyooyyyyyoopoo...',
  '.ooyyyyyooyoopppppoo.',
  'oyyyYhhyyyopppPccpppo',
  'oyyYYhhhyyoppPPcccppo',
  'oyyhhhhhyyoppcccccppo',
  'oyyhhhhhyyoppcccccppo',
  'oyyhhhhhyyoppcccccppo',
  'oyyydddyyyopppssspppo',
  '.ooyyyyyoo.oopppppoo.',
  '...ooyoo.....oopoo...',
  '.....o.........o.....',
], {
  o: '#8a5a10', y: '#f6c430', Y: '#ffd860', h: '#f0a010', d: '#d08010',
  p: '#ffe48a', P: '#fff6cc', c: '#fff0b8', s: '#f0d070',
})

/** A mound of earth with a sprout on it, in the colours of each soil. */
const soil = (leaf: string, dark: string, light: string) => sprite([
  '.....g.g...',
  '....ggg....',
  '.....g.....',
  '..kkkgkkk..',
  '.kbbBbbbbk.',
  'kbBbbbbBbbk',
  'kbbBbbBbbbk',
  '.kkkkkkkkk.',
], { k: INK, g: leaf, b: dark, B: light })

/** The icons drawn first, one for each skill as it was; the cells pick theirs below. */
const OLD = {
  queen: ICONS.queen,
  'scout-trips': sprite([
    '.k.k.k.k...',
    '...........',
    'k.........k',
    '...gGGg....',
    'k.gGGGGg..k',
    '..gGGGGg...',
    'k..gGGg...k',
    '.....kk....',
    'k...kYYk..k',
    '.....kk....',
    '.k.k.k.k...',
  ], { k: '#8a6a3a', g: '#4caa3c', G: '#8ad860', Y: '#ffe070' }),
  'scout-dance': sprite([
    '..yy...yy..',
    '.y..y.y..y.',
    'y....y....y',
    'y...yWy...y',
    'y....y....y',
    '.y..y.y..y.',
    '..yy...yy..',
  ], { y: '#f08a3c', W: '#fff2a0' }),
  'long-dance': sprite([
    '..yy...yy..',
    '.y..y.y..y.',
    '.y..yWy..y.',
    '..yy...yy..',
    '...........',
    '..yy...yy..',
    '.y..y.y..y.',
    '.y..yWy..y.',
    '..yy...yy..',
  ], { y: '#f08a3c', W: '#fff2a0' }),
  'scout-gold': sprite([
    '....W......',
    '...WYW.....',
    '....W..kk..',
    '..kk..kYYk.',
    '.kYYk.kyYk.',
    '.kyYk..kk..',
    '..kk.kk....',
    '....kYYk...',
    '....kyYk...',
    '.....kk....',
  ], { k: '#8a5a10', Y: '#ffd02a', y: '#e0a020', W: '#fffbe0' }),
  dust: sprite([
    '..y.....y..',
    '.yWy...yWy.',
    '..y..y..y..',
    '....yWy....',
    '.y...y...y.',
    '...pp.pp...',
    '..pPPkPPp..',
    '...pkYkp...',
    '..pPPkPPp..',
    '...pp.pp...',
  ], { y: '#f0b020', W: '#fff2a0', p: '#c83a6a', P: '#ff9ab4', k: '#8a5a10', Y: '#ffe070' }),
  'deep-drink': sprite([
    '....kkk....',
    '...kYYyk...',
    '...kYyyk...',
    '....kyk....',
    '....kyk....',
    '.kkk.k.kkk.',
    'kPPpkykpPPk',
    'kPpppypppPk',
    '.kpppypppk.',
    '..kkpppkk..',
    '....kkk....',
  ], { k: '#5a2048', P: '#ffc0e0', p: '#e070a8', Y: '#fff2a0', y: '#f0b020' }),
  'shared-bloom': sprite([
    '....ppp....',
    '....pYp....',
    '....ppp....',
    '.....y.....',
    'ppp.yyy.ppp',
    'pYpyyWyypYp',
    'ppp.yyy.ppp',
    '.....y.....',
    '....ppp....',
    '....pYp....',
    '....ppp....',
  ], { p: '#e86a98', Y: '#ffe070', y: '#f0b020', W: '#fff2a0' }),
  baskets: sprite([
    '...kkkkk...',
    '..k.y.y.k..',
    '.kyyYyyYyk.',
    'kkkkkkkkkkk',
    'kbBbBbBbBbk',
    '.kBbBbBbBk.',
    '.kbBbBbBbk.',
    '..kkkkkkk..',
  ], { k: '#4a2e14', b: '#a8743e', B: '#c89a5a', y: '#f6c430', Y: '#fff2a0' }),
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
  wings: sprite([
    '.kkk...kkk.',
    'kwwwk.kwwwk',
    'kwWwwkwwWwk',
    '.kwwWkWwwk.',
    '..kwwkwwk..',
    '...kkokk...',
    '....o.o....',
  ], { k: '#5a8aa8', w: '#eef8ff', W: '#b8dcf0', o: '#2b1d14' }),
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
  rest: sprite([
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
  'sweet-scent': sprite([
    '.p...p...p.',
    'p...p...p..',
    '.P...P...P.',
    '..p...p...p',
    '.p...p...p.',
    'p...p...p..',
    '.P...P...P.',
  ], { p: '#d0609a', P: '#f4a8cc' }),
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
  'rich-meadow': sprite([
    '.k...k...k.',
    'kgk.kgk.kgk',
    'kgk.kGk.kgk',
    '.kgkkGkkgk.',
    '.kgkgGgkgk.',
    '..kyyyyyk..',
    '...kkkkk...',
  ], { k: '#2e4a1e', g: '#5aa040', G: '#8ad060', y: '#f6c430' }),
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
  'golden-scent': sprite([
    '....k....',
    '...kyk...',
    'kkkyYykkk',
    '.kyYWYyk.',
    '..kyYyk..',
    '.kyk.kyk.',
    'kk.....kk',
  ], { k: '#8a5a10', y: '#f6c430', Y: '#ffe070', W: '#ffffff' }),
  'pure-gold': sprite([
    '....kkkk...',
    '...kYYYyk..',
    '..kYWYyyok.',
    '.kkkkkkkkk.',
    'kYYYykYYYyk',
    'kYWyykYWyyk',
    'kkkkkkkkkkk',
  ], { k: '#8a5a10', y: '#f6c430', Y: '#ffe070', W: '#ffffff', o: '#d09a20' }),
  'swift-scent': sprite([
    '.......ooo.',
    'pp....oyyyo',
    '.ppppoyYyyo',
    'pp....oyyyo',
    '.......ooo.',
  ], { o: '#d0901a', y: '#ffd860', Y: '#fffbe0', p: '#d0609a' }),
  'burst-scent': sprite([
    'y...y...y',
    '.y..y..y.',
    '...ooo...',
    'yy.oYo.yy',
    '...ooo...',
    '.y..y..y.',
    'y...y...y',
  ], { o: '#d0901a', y: '#ffd860', Y: '#fffbe0' }),
  'big-bursts': sprite([
    'y....y....y',
    '.Y..YYY..Y.',
    '..r.YWY.r..',
    '....rrr....',
    '.YYrWWWrYY.',
    'yYWrWWWrWYy',
    '.YYrWWWrYY.',
    '....rrr....',
    '..r.YWY.r..',
    '.Y..YYY..Y.',
    'y....y....y',
  ], { y: '#f6b820', Y: '#ffe070', r: '#e8702a', W: '#ffffff' }),
  shimmer: sprite([
    '...rrr...',
    '..oyyyg..',
    '.oyWyyyg.',
    '.pyyyyyb.',
    '..pyyyb..',
    '...ppb...',
  ], { r: '#e04a4a', o: '#f08a20', y: '#ffe680', W: '#ffffff', g: '#4caa3c', b: '#4a7ae0', p: '#a050c0' }),
  'long-shimmer': sprite([
    'kkkkkkk',
    '.kpppk.',
    '..kbk..',
    '...k...',
    '..kgk..',
    '.kyyyk.',
    'kkkkkkk',
  ], { k: '#5a3a1e', p: '#a050c0', b: '#4a7ae0', g: '#4caa3c', y: '#ffe680' }),
  pollen: sprite([
    '.y......y..',
    'yWy....yWy.',
    '.y..ww..y..',
    '...wwww....',
    '..wwyyww...',
    '..wwyyww.y.',
    '...wwww.yWy',
    '....ww...y.',
    '.gg.gg.gg..',
    '..ggggg....',
  ], { y: '#f0b020', W: '#fff2a0', w: '#8a84b0', g: '#4a9a3a' }),
  buds: sprite([
    '....kk.....',
    '...kppk....',
    '..kpPppk...',
    '.kpPpppk...',
    '.kpPpppk...',
    '.kgppppgk..',
    '..kggggk...',
    '...kggk....',
    '....gg.gg..',
    '....gggg...',
    '....gg.....',
  ], { k: INK, p: '#e05a8a', P: '#f8a0c0', g: '#4a9a3a' }),
  'eager-buds': sprite([
    '...kk....y.',
    '..kppk..yyy',
    '.kpPppk..y.',
    '.kpPppk....',
    '.kgppgk..y.',
    '..kggk..yyy',
    '...kg....y.',
    '....g......',
    '...gg......',
  ], { k: INK, p: '#e05a8a', P: '#f8a0c0', g: '#4a9a3a', y: '#ffd860' }),
  'bud-burst': sprite([
    'y...y...y',
    '..pp.pp..',
    '.pP.y.Pp.',
    'y.pyyyp.y',
    '..gpypg..',
    '...ggg...',
    'y...g...y',
    '...gg....',
  ], { p: '#e05a8a', P: '#f8a0c0', g: '#4a9a3a', y: '#ffd860' }),
  'self-open': sprite([
    '...y.y.y...',
    '....ooo....',
    '..yoOOOoy..',
    '....ooo....',
    '..p.....p..',
    '.pPp...pPp.',
    '..ppp.ppp..',
    '...ggggg...',
    '.....g.....',
  ], { o: '#f0a020', O: '#ffe070', y: '#ffd860', p: '#e05a8a', P: '#f8a0c0', g: '#4a9a3a' }),
  soil: soil('#5ab040', '#8a5a32', '#b98450'),
  'dark-soil': soil('#4caa3c', '#4a2e1c', '#7a5030'),
  'forest-soil': soil('#2e8a3a', '#2c2418', '#6a8a3c'),
  'deep-soil': soil('#3a9a6a', '#34405a', '#5a6c90'),
  'fire-soil': soil('#e8a030', '#5a1e14', '#f0622a'),
  'old-soil': soil('#8a5ad0', '#3a2458', '#e8c040'),
  'grand-garden': sprite([
    'kk.........kk',
    'k..ggggggg..k',
    '..gGgggggGg..',
    '.ggrgggggbgg.',
    '.gGgggrgggGg.',
    '.gggggrYrggg.',
    '.ggbgggrgggg.',
    '.gGgggggggGg.',
    '.gggggggrggg.',
    '..gGgggggGg..',
    'k..ggggggg..k',
    'kk.........kk',
  ], { k: '#2b1d14', g: '#6ab04a', G: '#a0d870', r: '#e85a7a', b: '#6a8ae8', Y: '#ffe070' }),
  land: sprite([
    'kk.......kk',
    'k..ggggg..k',
    '..gGgggGg..',
    '.ggggrgggg.',
    '.gGgrYrgGg.',
    '.ggggrgggg.',
    '.gggggGggg.',
    '..gGggggg..',
    'k..ggggg..k',
    'kk.......kk',
  ], { k: '#2b1d14', g: '#6ab04a', G: '#a0d870', r: '#e85a7a', Y: '#ffe070' }),
  busy: sprite([
    '.y....y....',
    'yWy..yWy.y.',
    '.y.y..y.yWy',
    '..yWy....y.',
    '...y.pp....',
    '...ppPPpp..',
    '..pPPYYPPp.',
    '...ppPPpp..',
    '.....kk....',
    '..gg.kk.gg.',
    '...gkkkkg..',
  ], { y: '#f0b020', W: '#fff2a0', p: '#d05a98', P: '#ffc0e0', Y: '#ffd640', k: '#2e6a24', g: '#5ab040' }),
  'full-bloom': sprite([
    '...pp.pp...',
    '..pPPpPPp..',
    '.pPPPPPPPp.',
    'pPPprrrpPPp',
    '.pPrYYYrPp.',
    'pPPrYYYrPPp',
    '.pPrYYYrPp.',
    'pPPprrrpPPp',
    '.pPPPPPPPp.',
    '..pPPpPPp..',
    '...pp.pp...',
  ], { p: '#c83a7a', P: '#ff9ac4', r: '#e8608a', Y: '#ffe070' }),
}

// --- One icon for every cell ---

/** A sprite whose rows may be uneven: the short ones are filled out with clear pixels. */
const art = (rows: string[], palette: Record<string, string>) => {
  const w = Math.max(...rows.map((r) => r.length))
  return sprite(rows.map((r) => r.padEnd(w, '.')), palette)
}
/** Small sprites put together on a clear grid: a group of bees, round a flower or a dance. */
const group = (w: number, h: number, parts: [PixelGrid, number, number][]) => {
  const g = createGrid(w, h)
  for (const [p, x, y] of parts) stamp(g, p, x, y)
  return g
}
const at = (p: PixelGrid, spots: number[][]): [PixelGrid, number, number][] => spots.map(([x, y]) => [p, x, y])

/** Each kind of bee's colours, small: its body, its stripes and a touch of its own. */
const BEE_COLOURS: Record<BeeId, Record<string, string>> = {
  honeybee: { y: '#f6c430', k: INK, r: '#f6c430' },
  bumblebee: { y: '#f6c430', k: INK, r: '#f08a3c' },
  'mason-bee': { y: '#8ab0e0', k: '#22385a', r: '#3a5a8a' },
  'carpenter-bee': { y: '#8a7ab0', k: '#1a1424', r: '#2a2238' },
  'orchid-bee': { y: '#c060e0', k: '#2a0e34', r: '#f0b828' },
  'emerald-bee': { y: '#2ad07a', k: '#0a2a1c', r: '#ffd84a' },
  'night-bee': { y: '#9a7cff', k: '#1a1238', r: '#ffe680' },
}
const BLOSSOM = art(['.p.p.', 'ppYpp', '.p.p.', '..g..', '..g..'], { p: '#e86a98', Y: '#ffe070', g: '#4a9a3a' })
const LOOPS = (w: number) => art(Array.from({ length: 3 }, (_, y) => Array.from({ length: w }, (_, x) => ((x + (y === 1 ? 2 : 0)) % 4 === 1 ? 'o' : '.')).join('')), { o: '#f08a3c' })

const SCENT = (palette: Record<string, string>) => art([
  '.a...a...a.',
  'a...a...a..',
  '.b...b...b.',
  '..a...a...a',
  '.a...a...a.',
  'a...a...a..',
  '.b...b...b.',
], palette)

const BASKET = (palette: Record<string, string>, rows: string[]) => art(rows, { k: '#4a2e14', ...palette })

const WAVE = art(['.yy...yy...y', 'y..y.y..y.y.', '....y....y..'], { y: '#f6c430' })
const STAR = art(['..k..', '.kyk.', 'kyWyk', '.kyk.', '..k..'], { k: '#8a5a10', y: '#f6c430', W: '#ffffff' })

/**
 * A pulse's spread: its flower in the middle, and the patches its rays reach, brighter near it; at the last
 * rank the rays run off the icon's edge.
 */
function spreadIcon(family: 'tulip' | 'iris', reach: number) {
  // The further it reaches, the wider the icon: at the last, the pattern runs right to its edges.
  const mid = reach < 9 ? reach + 1 : 6
  const size = 2 * mid + 1
  const colour = { tulip: '#e8506a', iris: '#7a6ae0' }[family]
  const rows = Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (_, x) => {
      const [dy, dx] = [y - mid, x - mid]
      if (!dx && !dy) return 'W'
      const k = Math.max(Math.abs(dx), Math.abs(dy))
      const on = family === 'tulip' ? Math.abs(dx) === Math.abs(dy) : !dx || !dy
      if (!on) return '.'
      return k <= 2 ? 'c' : 'd'
    }).join(''),
  )
  return art(rows, { W: '#fff6dc', c: colour, d: `${colour}99` })
}

/** A daisy's round ring: the daisy in the middle, the light behind the ring, and the ring itself as far out as it goes. */
function ringIcon(reach: number) {
  const mid = reach + 1
  const at = (dx: number, dy: number) => RING_OUT.findIndex((out) => dx * dx + dy * dy <= out) + 1 || 9
  const rows = Array.from({ length: 2 * mid + 1 }, (_, y) =>
    Array.from({ length: 2 * mid + 1 }, (_, x) => {
      const [dx, dy] = [x - mid, y - mid]
      return !dx && !dy ? 'W' : at(dx, dy) === reach ? 'c' : at(dx, dy) < reach && (x + y) % 2 ? 'd' : '.'
    }).join(''),
  )
  return art(rows, { W: '#a8501c', c: '#fffdf0', d: '#e88a18' })
}
/** A rose's petal trail: the rose at the west, petals drifting east and spreading over the rows beside, further each rank. */
function trailIcon(reach: number) {
  const long = reach + 1
  const rows = Array.from({ length: 5 }, (_, y) =>
    Array.from({ length: long + 1 }, (_, x) => {
      if (!x) return y === 2 ? 'R' : '.'
      const wide = x > 1 ? 2 : 0
      if (Math.abs(y - 2) > wide) return '.'
      return (x + y) % 2 ? (x < 3 ? 'p' : 'q') : '.'
    }).join(''),
  )
  return art(rows, { R: '#c8203a', p: '#ff8ab0', q: '#ffd0e0' })
}
/** A lily's streams: water from the lily in the middle to as many others as it reaches. */
function streamIcon(many: number) {
  const ways = ([[4, -3], [-4, 3], [-3, -4], [3, 4]] as const).slice(0, many)
  const rows = Array.from({ length: 11 }, () => Array(11).fill('.'))
  for (const [dx, dy] of ways) {
    // Along, down in the middle, and along again, as water winds.
    let [x, y] = [0, 0]
    const steps = Math.abs(dx) + Math.abs(dy)
    for (let k = 0; k < steps; k++) {
      if (Math.abs(x) * Math.abs(dy) <= Math.abs(y) * Math.abs(dx) && x !== dx) x += Math.sign(dx)
      else y += Math.sign(dy)
      rows[5 + y][5 + x] = k % 2 ? 'c' : 'd'
    }
  }
  for (const [dx, dy] of [[0, 0], ...ways]) {
    rows[5 + dy][5 + dx] = 'y'
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (rows[5 + dy + b]?.[5 + dx + a]) rows[5 + dy + b][5 + dx + a] = 'W'
  }
  return art(rows.map((r) => r.join('')), { W: '#fff6ea', y: '#f0a030', c: '#3a9cc8', d: '#7fd0ee' })
}
/** A bell's echo: its column, and a column more on either side each rank, fainter further off. */
function echoIcon(reach: number) {
  const rows = Array.from({ length: 7 }, (_, y) =>
    Array.from({ length: 2 * reach + 1 }, (_, x) => {
      const d = Math.abs(x - reach)
      if (d === 0) return y === 3 ? 'W' : 'c'
      return y % 2 === d % 2 ? (d === 1 ? 'd' : 'e') : '.'
    }).join(''),
  )
  return art(rows, { W: '#fff6dc', c: '#7aa0f0', d: '#7aa0f0bb', e: '#7aa0f066' })
}
/** An orchid's walk: a zigzag of pink steps ending in a star, longer each rank. */
function walkIcon(steps: number) {
  const pts: [number, number][] = [[0, 0]]
  for (let k = 1; k <= steps; k++) pts.push(k % 2 ? [pts[k - 1][0] + 1, pts[k - 1][1]] : [pts[k - 1][0], pts[k - 1][1] + 1])
  const [w, h] = [Math.max(...pts.map((p) => p[0])) + 3, Math.max(...pts.map((p) => p[1])) + 3]
  const rows = Array.from({ length: h }, () => Array(w).fill('.'))
  pts.forEach(([x, y], k) => (rows[y + 1][x + 1] = k ? 'p' : 'W'))
  const [ex, ey] = pts.at(-1)!
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) rows[ey + 1 + dy][ex + 1 + dx] = 's'
  return art(rows.map((r) => r.join('')), { W: '#fff6dc', p: '#ff70c8', s: '#ffe070' })
}
/** An orchid's sparks going off at once: two, then four, each a different way. */
function sparksIcon(many: number) {
  const ways = [[1, 0], [-1, 0], [0, 1], [0, -1]].slice(0, many)
  const rows = Array.from({ length: 9 }, () => Array(9).fill('.'))
  rows[4][4] = 'W'
  for (const [dx, dy] of ways) for (let k = 1; k <= 4; k++) rows[4 + dy * k][4 + dx * k] = k === 4 ? 's' : 'p'
  return art(rows.map((r) => r.join('')), { W: '#fff6dc', p: '#ff70c8', s: '#ffe070' })
}
/** A spark forking: one way in, and more branches each rank. */
function forkIcon(forks: number) {
  const rows = Array.from({ length: 9 }, () => Array(10).fill('.'))
  for (let x = 0; x < 4; x++) rows[4][x] = 'p'
  rows[4][0] = 'W'
  const ends: [number, number][] = forks === 1 ? [[-1, 1], [1, 1]] : forks === 2 ? [[-1, 1], [0, 1], [1, 1]] : [[-1, 1], [1, 1], [-1, 0], [1, 0]]
  ends.forEach(([dy, slant], i) => {
    for (let k = 1; k <= 4; k++) {
      const [x, y] = [3 + k * slant, 4 + dy * k]
      if (y >= 0 && y < 9 && x < 10) rows[y][x] = k === 4 ? 's' : 'p'
    }
    if (forks === 3 && i > 1) for (let k = 1; k <= 3; k++) rows[4 + dy * 2 - (dy > 0 ? 0 : 0)][5 + k] = k === 3 ? 's' : 'p'
  })
  return art(rows.map((r) => r.join('')), { W: '#fff6dc', p: '#ff70c8', s: '#ffe070' })
}

/** A bee of each kind, small and smaller, for groups of them. */
const beeColours = (kind: BeeId) => ({ ...BEE_COLOURS[kind], w: '#eef8ff' })
const mini = (kind: BeeId) => art(['.ww.', 'kyrk', '.yk.'], beeColours(kind))
const tiny = (kind: BeeId) => art(['.w.', 'ryk'], beeColours(kind))
/** Two or three bees of a kind, full size, one behind the other. */
const flock = (kind: BeeId, many: number) => many > 2 ? group(22, 23, [[BEE_SPRITES[kind], 7, 0], [BEE_SPRITES[kind], 0, 6], [BEE_SPRITES[kind], 7, 12]]) : group(21, 18, [[BEE_SPRITES[kind], 6, 0], [BEE_SPRITES[kind], 0, 7]])

/** A puff of plain pollen in a colour, as in the garden. */
const PUFF = (hue: number) => art(['.bb..', 'bWbbe', 'bbbbe', '.eee.'], { e: PUFF_HUES[hue][0], b: PUFF_HUES[hue][1], W: '#fffbe0' })
const ARROW = art(['..a..', '.aaa.', 'aaaaa', '..a..', '..a..'], { a: '#3a9a4a' })
/** Light round something in the middle: so many pixels out, dashed. */
const halo = (size: number, rings: number[], color: string) => {
  const g = createGrid(size, size)
  const c = (size - 1) / 2
  for (const far of rings) for (let k = 0; k < far * 8; k++) {
    const a = (k / (far * 8)) * Math.PI * 2
    if (k % 4 !== 3) g[Math.round(c + Math.sin(a) * far)][Math.round(c + Math.cos(a) * far)] = color
  }
  return g
}
/** Something in the middle of a halo. */
const inHalo = (p: PixelGrid, size: number, rings: number[], color: string) => group(size, size, [[halo(size, rings, color), 0, 0], [p, Math.floor((size - p[0].length) / 2), Math.floor((size - p.length) / 2)]])
const GEM = (c: [string, string, string]) => art(['.kkkkk.', 'kWlllmk', 'klWlmmk', '.klmmk.', '..kmk..', '...k...'], { k: INK, W: '#ffffff', l: c[0], m: c[1], s: c[2] })
const [GREEN_GEM, RED_GEM, BLUE_GEM] = [GEM(['#7affb0', '#1cb868', '']), GEM(['#ff9aa0', '#d8304a', '']), GEM(['#9ad8ff', '#2a7ae0', ''])]
/** A drop of scent, in the colours of orchids. */
const DROP = art(['..k..', '.kPk.', '.kPk.', 'kPWpk', 'kPppk', 'kpppk', '.kkk.'], { k: '#5a1a5a', P: '#ffb0f0', p: '#d860c8', W: '#ffffff' })
const FEELER = (n: number) => art(['e.......e', '.e.....e.', '..e...e..', '..e...e..', '...e.e...'].map((x) => x), { e: n > 1 ? '#f0b828' : '#2a0e34' })
/** A patch of puffs on a bee's belly. */
const BELLY = (n: number) => group(16, 15, [[BEE_SPRITES['mason-bee'], 1, 0], ...at(PUFF(0), n > 1 ? [[0, 10], [5, 11], [10, 10], [3, 8], [8, 8]] : [[3, 9], [8, 9]])])
const MOON = (phase: number) => art(Array.from({ length: 13 }, (_, y) => Array.from({ length: 13 }, (_, x) => {
  const d = Math.hypot(x - 6, y - 6)
  if (d > 6.3) return '.'
  if (phase < 3 && Math.hypot(x - 6 - (phase === 1 ? 3 : 6), y - 5) < 5.6) return '.'
  return d > 5.4 ? 'e' : (x * 7 + y * 5) % 17 === 0 ? 's' : 'm'
}).join('')), { m: '#fff6c8', e: '#d8c070', s: '#e0cc88' })
const STARLET = art(['.s.', 'sWs', '.s.'], { s: '#b8a0ff', W: '#ffffff' })
/** A pot of honey that shines like the moon. */
const MOONPOT = art([
  '..kkkkkkk..',
  '.kmmmmmmmk.',
  '..kkkkkkk..',
  '.kpPpmpppk.',
  'kpPppmmpppk',
  'kpPpppmpppk',
  'kppppppppdk',
  'kdppppppddk',
  '.kdddddddk.',
  '..kkkkkkk..',
], { k: '#1a1238', m: '#fff0a0', p: '#7a5cf0', P: '#c8b8ff', d: '#4a34b0' })
const ZED = (c: string) => art(['zzzz', '..z.', '.z..', 'zzzz'], { z: c })
const SMALL_SILVER = art(['.kk.', 'kWsk', 'kssk', '.kk.'], { k: '#4a5a78', W: '#ffffff', s: '#b8c8e8' })
/** A line of wind through points of a curve, light above and blue below, so it shows on every cell. */
const wisp = (w: number, h: number, ways: ((t: number) => [number, number])[]) => {
  const g = createGrid(w, h)
  const lines = ways.map((way) => Array.from({ length: 400 }, (_, k) => way(k / 399).map(Math.round)))
  for (const [down, color] of [[1, '#3f7496'], [0, '#eef8ff']] as const)
    for (const line of lines) for (const [x, y] of line) if (g[y + down]?.[x] !== undefined) g[y + down][x] = color
  return g
}
/** A breeze running from x0 to x1, with one oval curl at `at`, that wide and that tall (below 0 it curls downwards). */
const curling = (x0: number, x1: number, y: number, at: number, wide: number, tall: number, bow = 0) => (t: number): [number, number] => {
  const [a, b] = [0.3, 0.7]
  if (t < a) return [x0 + (at - x0) * (t / a), y + bow * (1 - t / a) ** 2]
  if (t > b) return [at + (x1 - at) * ((t - b) / (1 - b)), y - bow * ((t - b) / (1 - b)) ** 2]
  const turn = ((t - a) / (b - a)) * 2 * Math.PI
  return [at + Math.sin(turn) * wide, y - (1 - Math.cos(turn)) * tall]
}
/** A breeze from x0 to x1 that rolls up at its end. */
const rolled = (x0: number, x1: number, y: number, r: number) => (t: number): [number, number] => {
  if (t < 0.5) return [x0 + (x1 - x0) * t * 2, y]
  const turn = (t - 0.5) * 2 * 1.45 * Math.PI
  return [x1 + Math.sin(turn) * r, y - (1 - Math.cos(turn)) * r]
}
/** A breeze that comes in low from the left and rolls up inwards, round and round. */
const spiral = (cx: number, cy: number, wide: number, tall: number) => (t: number): [number, number] => {
  if (t < 0.12) return [(cx * t) / 0.12, cy + tall]
  const share = (t - 0.12) / 0.88
  const [turn, r] = [share * 1.9 * 2 * Math.PI, 1 - share * 0.72]
  return [cx + Math.sin(turn) * wide * r, cy + Math.cos(turn) * tall * r]
}
/** Rays of sun from one point, each to a spot of its own and widening on its way, over a clear grid. */
const rays = (w: number, h: number, x0: number, y0: number, to: [number, number][], wide: number) => {
  const g = createGrid(w, h)
  for (const [x1, y1] of to) {
    const long = Math.hypot(x1 - x0, y1 - y0)
    const [ax, ay] = [(x1 - x0) / long, (y1 - y0) / long]
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const along = (x - x0) * ax + (y - y0) * ay
        const off = Math.abs((x - x0) * ay - (y - y0) * ax)
        const half = 0.6 + (wide * along) / long
        if (along > 0 && along <= long && off <= half) g[y][x] = off > half - 1 ? '#eea020' : '#fff3a8'
      }
  }
  return g
}
const SMALL_SUN = art(['..ooo..', '.oyyyo.', 'oyWWyyo', 'oyWyyyo', 'oyyyyyo', '.oyyyo.', '..ooo..'], { o: '#d07810', y: '#ffd040', W: '#fffbe0' })
const LIT_DAISY = art(['.kwk.', 'kwwwk', 'wwywk', 'kwwwk', '.kgk.', '..g..', '.gg..'], { k: '#5a5070', w: '#ffffff', y: '#f6a820', g: '#2f7a30' })
const SMALL_CLOUD = art(['...kkk....', '..kwwwkk..', '.kwwwwwwk.', 'kwwwwwwwwk', 'kcccccccck', '.kkkkkkkk.'], { k: '#5a6f90', w: '#ffffff', c: '#c4d2e4' })
/** A pointed church window of coloured glass, the sun standing in it. */
const CHURCH_WINDOW = art([
  '.......k.......',
  '......kyk......',
  '.....kyYyk.....',
  '....krykybk....',
  '...krrykybbk...',
  '..krrkyyykbbk..',
  '..krkoooookbk..',
  '.krkooyyyookbk.',
  '.kkooyYYYyookk.',
  '.kpoyYWWYYyogk.',
  '.kpoyYWWYYyogk.',
  '.kpoyYYYYYyogk.',
  '.kkooyYYYyookk.',
  '.kvkooyyyookgk.',
  '.kvvkoookkkggk.',
  '.kvvvkykrrkggk.',
  '.kkkkkykkkkkkk.',
  '.kbbbkykpppkrk.',
  '.kbbbkykpppkrk.',
  'kkkkkkkkkkkkkkk',
  'kssssssssssssSk',
  'kkkkkkkkkkkkkkk',
], { k: '#2e2440', y: '#ffd040', Y: '#ffec90', W: '#ffffff', o: '#f0902a', r: '#e04458', b: '#4a8ae0', p: '#e070b0', g: '#4caa5c', v: '#8a5ad0', s: '#b8b0c4', S: '#8a8298' })
/** A tulip bent over by the wind. */
const BENT_TULIP = art([
  '.......kkk..',
  '......krRrk.',
  '.....kgrRrrk',
  '....g.krrRrk',
  '...g...krrk.',
  '..g.....kk..',
  '..g.........',
  '.kgk........',
  'kglgk.......',
  '.kkk........',
], { k: '#5a1420', r: '#e0384a', R: '#ff8a90', g: '#2f7a30', l: '#6ab84a' })
/** A weathercock, turned into the west wind. */
const WEATHERCOCK = art([
  '..k.......rr...',
  '.kbk.....kbbk..',
  '.kbbk....kbWkoo',
  '.kbBbk..kbbbk..',
  '..kbBbkkbBbbk..',
  '..kbBBbbBBbk...',
  '...kbbBBbbk....',
  '....kkbbkk.....',
  'kk....kk.....k.',
  'kbkkkkkkkkkkkbk',
  'kk....kk.....k.',
  '......kk.......',
  '......kk.......',
  '.....kkkk......',
], { k: '#4a2a18', b: '#c8743a', B: '#f0b078', W: '#ffffff', r: '#d83848', o: '#e88a30' })
/** Silver in a drop of quicksilver, or with the moon in it. */
const SILVER = (moon: boolean) => moon
  ? group(20, 18, [[MOON(1), 7, 0], [ICONS.silverPuff, 0, 18 - ICONS.silverPuff.length]])
  : group(17, 15, [[ICONS.silverPuff, 0, 0], [art(['.kk.', 'kWsk', 'kssk', '.kk.'], { k: '#4a5a78', W: '#ffffff', s: '#b8c8e8' }), 12, 5], [art(['.kk.', 'kWsk', '.kk.'], { k: '#4a5a78', W: '#ffffff', s: '#b8c8e8' }), 9, 11]])

const RAYS = { r: '#ff6a7a', o: '#ffa040', y: '#ffe060', g: '#5ad080', b: '#5ab0ff', p: '#b47aff', W: '#ffffff' }
const PAINTS = { y: '#ffe680', o: '#ff9a3c', r: '#ff6470', v: '#c08cff', b: '#6cc4ff', e: '#7dffc0' }
const DOWN = { w: '#ffffff', s: '#7a6a3a', b: '#6a3e18', g: '#2f7d32' }
const POPPY_HEAD = art(POPPY, POPPY_INKS)
const PETAL = art(['.rr', 'rRr', 'rr.'], POPPY_INKS)
const SPRIG = art(HEATHER, { ...HEATHER_INKS, p: '#c060c0', P: '#f4a8ec', g: '#3f8f34' })
const STANDING = art([...SUNFLOWER, '...g...', '.gGg...', '..gg.g.', '...gGg.', '...gg..', '...g...', '...g...'], { ...SUNFLOWER_INKS, g: '#2f7a30', G: '#5cb84a' })

const ICONS_OF: Record<PlainSkillId, PixelGrid[]> = {
  // Flowers
  pollen: [OLD.pollen],
  'spread-daisy': [2, 3, 4].map((n) => ringIcon(n)),
  'spread-tulip': [2, 3, 9].map((n) => spreadIcon('tulip', n)),
  'spread-iris': [2, 3, 9].map((n) => spreadIcon('iris', n)),
  'spread-rose': [5, 8, 12].map((n) => trailIcon(Math.min(n, 9))),
  'spread-lily': [2, 3, 4].map((n) => streamIcon(n)),
  'spread-bell': [1, 2, 3].map((n) => echoIcon(n)),
  'spread-orchid': [5, 8, 12].map((n) => walkIcon(n)),
  'sparks-orchid': [2, 4].map((n) => sparksIcon(n)),
  'split-orchid': [forkIcon(3)],
  buds: [OLD.buds],
  'eager-buds': [
    OLD['eager-buds'],
    art([
      '...kkkk....',
      '..kppppk...',
      '.kpPPpppk..',
      'kpPPpppppk.',
      'kpPppppppk.',
      'kgpppppppk.',
      '.kgppppgk..',
      '..kggggk...',
      '....gg.....',
      '...gggg....',
    ], { k: INK, p: '#e05a8a', P: '#f8a0c0', g: '#4a9a3a' }),
    art([
      '.y......kk.',
      'yWy....kppk',
      '.y..y.kpPpk',
      '...yWy.kPpk',
      '.y..y..kpgk',
      'yWy....kggk',
      '.y......kg.',
      '........g..',
      '.......gg..',
    ], { k: INK, p: '#e05a8a', P: '#f8a0c0', g: '#4a9a3a', y: '#ffd860', W: '#fffbe0' }),
  ],
  'bud-burst': [
    OLD['bud-burst'],
    art([
      'y....y....y',
      '.y...y...y.',
      '...pp.pp...',
      '..pP.y.Pp..',
      'yy.pyWyp.yy',
      '...gpypg...',
      '....ggg....',
      '.y...g...y.',
      'y...gg....y',
    ], { p: '#e05a8a', P: '#f8a0c0', g: '#4a9a3a', y: '#ffd860', W: '#fffbe0' }),
  ],
  // A full bud splitting open by itself, its pollen spilling out.
  'ripe-buds': [
    art([
      '..y.....y..',
      '....y.y....',
      '..y.kkk.y..',
      '...kPpPk...',
      '..kPpppPk..',
      '..kPpYpPk..',
      '...kpppk...',
      '..g.kgk.g..',
      '..Gg.g.gG..',
      '...GggggG..',
      '.....g.....',
    ], { k: '#6a2a40', p: '#f8a0c0', P: '#e05a8a', Y: '#ffe070', y: '#ffd860', g: '#4a9a3a', G: '#7cc455' }),
  ],
  // A bud bursting into pollen: a colour up, three, and every colour with a gem of green.
  'painted-buds': [
    art([
      '..o.....o..',
      '....o.o....',
      '.o..pPp..o.',
      '...pPPPp...',
      'o..pPPPp..o',
      '....pPp....',
      '.o..ggg..o.',
      '.....g.....',
      '...ggggg...',
    ], { o: '#ff9a3c', p: '#e05a8a', P: '#f8a0c0', g: '#4a9a3a' }),
    art([
      '..r.....v..',
      '....o.o....',
      '.v..pPp..r.',
      '...pPPPp...',
      'o..pPPPp..o',
      '....pPp....',
      '.r..ggg..v.',
      '.....g.....',
      '...ggggg...',
    ], { o: '#ff9a3c', r: '#ff6470', v: '#c08cff', p: '#e05a8a', P: '#f8a0c0', g: '#4a9a3a' }),
    art([
      '.b..eWe..o.',
      '....kek....',
      '.v..pPp..r.',
      '...pPPPp...',
      'y..pPPPp..b',
      '....pPp....',
      '.r..ggg..v.',
      '.....g.....',
      '...ggggg...',
    ], { ...PAINTS, W: '#ffffff', k: '#0e6e58', p: '#e05a8a', P: '#f8a0c0', g: '#4a9a3a' }),
  ],
  soil: [OLD.soil, OLD['dark-soil'], OLD['forest-soil'], OLD['deep-soil'], OLD['fire-soil'], OLD['old-soil']],
  land: [
    OLD.land,
    art([
      'kk........kk',
      'k..gggggg..k',
      '..gGggggGg..',
      '.gggrggbggg.',
      '.gGrYrgggGg.',
      '.gggrgggrgg.',
      '.ggggggrYrg.',
      '.gGgbgggrGg.',
      '..gggggggg..',
      'k..gggggg..k',
      'kk........kk',
    ], { k: INK, g: '#6ab04a', G: '#a0d870', r: '#e85a7a', b: '#6a8ae8', Y: '#ffe070' }),
    OLD['grand-garden'],
  ],
  busy: [
    OLD.busy,
    art([
      'y.y..y..y.y',
      '.yWy.y.yWy.',
      'y.y.yWy.y.y',
      '..y..y..y..',
      '...ppPpp...',
      '..pPPYPPp..',
      '...ppPpp...',
      '.....k.....',
      '..gg.k.gg..',
      '...gkkkg...',
    ], { y: '#f0b020', W: '#fff2a0', p: '#d05a98', P: '#ffc0e0', Y: '#ffd640', k: '#2e6a24', g: '#5ab040' }),
  ],
  'full-bloom': [
    OLD['full-bloom'],
    art([
      '.pp.pp.......',
      'pPPpPPp.vv.vv',
      'pPrrrPpvVVvVV',
      '.prYrp.vVrrrV',
      'pPrrrPpvrYYYr',
      'pPPpPPp.rYYYr',
      '.pp.pp..vrrrV',
      '.......vVVvVV',
      '........vv.vv',
    ], { p: '#c83a7a', P: '#ff9ac4', r: '#e8608a', Y: '#ffe070', v: '#7a3ac8', V: '#c8a0ff' }),
  ],

  // Bees
  gatherers: [
    GATHERER_SPRITES.honeybee.full,
    group(11, 8, at(mini('honeybee'), [[1, 1], [6, 4]])),
    group(11, 8, at(mini('honeybee'), [[0, 4], [4, 0], [7, 4]])),
    group(12, 9, at(mini('honeybee'), [[0, 0], [8, 0], [4, 3], [0, 6], [8, 6]])),
    group(11, 9, at(tiny('honeybee'), [[0, 0], [4, 0], [8, 0], [2, 3], [6, 3], [0, 6], [4, 6], [8, 6]])),
    group(13, 11, at(tiny('honeybee'), [[2, 0], [6, 0], [10, 0], [0, 2], [4, 2], [8, 2], [2, 4], [6, 4], [10, 4], [0, 6], [4, 6], [8, 6], [2, 8], [6, 8]])),
  ],
  waggle: [group(19, 14, [[LOOPS(19), 0, 0], [GATHERER_SPRITES.honeybee.empty, 3, 2], [LOOPS(19), 0, 11]])],
  pollinators: [
    BEE_SPRITES.bumblebee,
    group(11, 9, [[BLOSSOM, 3, 3], ...at(mini('bumblebee'), [[0, 0], [7, 1]])]),
    group(13, 10, [[BLOSSOM, 4, 3], ...at(mini('bumblebee'), [[0, 0], [9, 0], [0, 6], [9, 6]])]),
    group(13, 11, [[BLOSSOM, 4, 3], ...at(tiny('bumblebee'), [[1, 0], [5, 0], [9, 0], [0, 4], [10, 4], [1, 8], [5, 9], [9, 8]])]),
  ],
  scouts: [BEE_SPRITES['carpenter-bee'], flock('carpenter-bee', 2), flock('carpenter-bee', 3)],
  'scout-self': [group(20, 17, [...at(PUFF(0), [[0, 0], [14, 0], [0, 11], [14, 11]]), [BEE_SPRITES['carpenter-bee'], 3, 3]])],
  'orchid-bees': [BEE_SPRITES['orchid-bee'], flock('orchid-bee', 2), flock('orchid-bee', 3)],
  'orchid-scent': [
    inHalo(DROP, 15, [7], '#e88adc'),
    group(19, 13, [[DROP, 1, 0], [DROP, 13, 0], [DROP, 7, 6]]),
    group(23, 17, [[halo(17, [8], '#e88adc'), 3, 0], ...at(DROP, [[9, 0], [3, 5], [15, 5], [9, 10]])]),
  ],
  'orchid-quick': [group(15, 16, [[FEELER(1), 7, 0], [BEE_SPRITES['orchid-bee'], 0, 5]]), group(19, 17, [[FEELER(2), 9, 0], [BEE_SPRITES['orchid-bee'], 3, 5], [WAVE, 0, 14]])],
  'orchid-self': [group(19, 18, [[art([
    '..kkk...',
    '..kgk...',
    '.kkkkk..',
    'kPWwwpk.',
    'kPwwwpk.',
    'kPpppdk.',
    'kppppdk.',
    '.kkkkk..',
  ], { k: '#5a1a5a', g: '#f0b828', P: '#ffd0f8', W: '#ffffff', w: '#f8e0ff', p: '#d860c8', d: '#a03a98' }), 0, 9], [BLOSSOM, 13, 0], ...at(art(['d'], { d: '#e88adc' }), [[8, 8], [10, 6], [12, 7], [7, 5], [10, 9]]), [mini('orchid-bee'), 2, 2]])],
  'emerald-bees': [BEE_SPRITES['emerald-bee'], flock('emerald-bee', 2), flock('emerald-bee', 3)],
  // A colour up, polished: a glint on the lifted puff, then the green gem gleaming.
  'emerald-lift': [group(17, 10, [[PUFF(4), 0, 4], [ARROW, 6, 2], [PUFF(5), 12, 4], [STARLET, 14, 0]]), group(15, 12, [[STARLET, 0, 0], [PUFF(5), 5, 4], [STARLET, 11, 2], [STARLET, 3, 9]])],
  'emerald-gems': [inHalo(GREEN_GEM, 13, [6], '#5cf0a0'), group(17, 15, [[GREEN_GEM, 0, 0], [PUFF(2), 11, 1], [PUFF(4), 1, 9], [RED_GEM, 9, 8]]), group(21, 17, [[ICONS.crown, 7, 0], [RED_GEM, 0, 6], [GREEN_GEM, 7, 10], [BLUE_GEM, 14, 6]])],
  'emerald-wide': [inHalo(mini('emerald-bee'), 15, [7], '#2ad07a'), inHalo(BEE_SPRITES['emerald-bee'], 23, [8, 11], '#2ad07a')],
  'mason-bees': [BEE_SPRITES['mason-bee'], flock('mason-bee', 2)],
  'mason-load': [BELLY(1), BELLY(2)],
  'mason-quick': [
    group(17, 16, [[BEE_SPRITES['mason-bee'], 0, 0], [art(['.kkkk..', 'kWwwwk.', 'kwwwwk.', 'kwwwwk.', '.kkkkk.', '.....kk'], { k: INK, W: '#ffffff', w: '#b8e4ff' }), 9, 9]]),
    art([
      '....kkkkkkk....',
      '..kkwwwwwwwkk..',
      '.kwwwbbbbbwwwk.',
      'kwwwbBkkkbbwwwk',
      'kwwbBkkWkkbbwwk',
      'kwwbbkkkkkbbwwk',
      '.kwwbbkkkbbwwk.',
      '..kkwwbbbwwkk..',
      '....kkkkkkk....',
    ], { k: '#141c2b', w: '#eef8ff', b: '#4a8ad8', B: '#9acaff', W: '#ffffff' }),
  ],
  'mason-self': [group(19, 19, [[BEE_SPRITES['mason-bee'], 2, 0], [PUFF(4), 1, 12], [PUFF(2), 13, 13], [ICONS.burstPuff, 5, 10]])],
  'night-bees': [BEE_SPRITES['night-bee']],
  'night-glow': [group(17, 13, [[MOON(1), 0, 0], [STARLET, 12, 2]]), group(18, 14, [[MOON(2), 0, 1], [STARLET, 13, 0], [STARLET, 15, 8]]), group(23, 23, [[halo(23, [8, 11], '#9a7cff'), 0, 0], [MOON(3), 5, 5]])],
  'night-honey': [MOONPOT, group(21, 19, [[MOONPOT, 0, 9], [MOONPOT, 10, 9], [MOONPOT, 5, 0]])],
  // The bees' games, deeper: a longer buzz, flowers shaken beside hers, a longer chase, silver in it, a richer bouquet.
  'long-buzz': [1, 2].map((n) => group(19, 15, [[BEE_SPRITES.bumblebee, 0, 3], ...at(art(['z.z', '.z.', 'z.z'], { z: '#ffd84a' }), n > 1 ? [[13, 0], [16, 5], [13, 10]] : [[14, 2], [14, 8]])])),
  'buzz-wake': [group(21, 14, [[PUFF(0), 0, 8], [BEE_SPRITES.bumblebee, 6, 0], [PUFF(0), 16, 8]])],
  'long-chase': [group(21, 13, [[LOOPS(21), 0, 10], [BEE_SPRITES['carpenter-bee'], 7, 0]])],
  'chase-silver': [group(19, 14, [[BEE_SPRITES['carpenter-bee'], 0, 0], [ICONS.silverPuff, 11, 5]])],
  'rich-bouquet': [2, 3].map((n) => group(21, 17, [[BEE_SPRITES['orchid-bee'], 6, 0], ...at(PUFF(n + 1), n > 2 ? [[0, 12], [8, 13], [16, 12]] : [[3, 12], [13, 12]])])),
  // The emerald bee's flight: the flower she lands on lights up; and her charge runs deeper.
  'emerald-target': [group(15, 18, [[BEE_SPRITES['emerald-bee'], 4, 0], [inHalo(PUFF(5), 11, [5], '#2ad07a'), 2, 7]])],
  'emerald-charge': [group(17, 14, [[PUFF(3), 0, 5], [ARROW, 6, 0], [PUFF(5), 12, 5], [STARLET, 7, 10]])],
  // Keen eyes: one more tile of the trail lit ahead.
  'mason-sight': [group(20, 13, [[BEE_SPRITES['mason-bee'], 0, 0], ...at(art(['ss', 'ss'], { s: '#ffe07a' }), [[11, 9], [14, 9], [17, 9]])])],
  'night-calm': [group(19, 17, [[BEE_SPRITES['night-bee'], 0, 6], [ZED('#7a5cf0'), 12, 2]]), group(21, 20, [[BEE_SPRITES['night-bee'], 0, 9], [ZED('#7a5cf0'), 11, 6], [ZED('#b8a0ff'), 16, 0], [STARLET, 1, 1]])],
  baskets: [
    OLD.baskets,
    OLD['big-baskets'],
    BASKET({ b: '#8a5a2a', B: '#c08a4a', y: '#f6c430', Y: '#fff2a0' }, [
      '..kkkkkkk..',
      '.kyYyyYyyk.',
      'kkkkkkkkkkk',
      'kbBbBbBbBbk',
      'kBbBbBbBbBk',
      '.kbBbBbBbk.',
      '.kBbBbBbBk.',
      '..kbBbBbk..',
      '..kkkkkkk..',
    ]),
    BASKET({ a: '#e0a030', A: '#f6d070', y: '#f6c430', Y: '#fff2a0' }, [
      '...kkkkk...',
      '..kyYyYyk..',
      'kkkkkkkkkkk',
      'kaAaaAaaAak',
      '.kAaaAaaAk.',
      '.kaaAaaAak.',
      '..kkkkkkk..',
    ]),
    BASKET({ g: '#d8a020', G: '#ffd84a', y: '#f6b820', Y: '#fff2a0', W: '#ffffff' }, [
      'W...yYy...W',
      '..yYyyyYy..',
      '.yyyYyyyyy.',
      'kkkkkkkkkkk',
      'kgGgGgGgGgk',
      '.kGWGgGgGk.',
      '.kgGgGgGgk.',
      '..kGgGgGk..',
      '..kkkkkkk..',
    ]),
  ],
  wings: [
    OLD.wings,
    art([
      '.kkkk...kkkk.',
      'kwwwwk.kwwwwk',
      'kwWWwwkwwWWwk',
      'kwwWWwkwWWwwk',
      '.kwwwwkwwwwk.',
      '..kkwwkwwkk..',
      '....kkokk....',
      '.....o.o.....',
    ], { k: '#5a8aa8', w: '#eef8ff', W: '#b8dcf0', o: INK }),
    art([
      'b..kkk...kkk.',
      '..kwwwk.kwwwk',
      'bbkwWwwkwwWwk',
      '...kwwWkWwwk.',
      'b...kwwkwwk..',
      '.....kkokk...',
      '......o.o....',
    ], { k: '#5a8aa8', w: '#eef8ff', W: '#b8dcf0', o: INK, b: '#9ac0d8' }),
    art([
      '.kkk...kkk..Y',
      'kwwwk.kwwwkY.',
      'kwWwwkwwWwYY.',
      '.kwwWkWwwk.Y.',
      '..kwwkwwk.Y..',
      '...kkokk.....',
      '....o.o......',
    ], { k: '#5a8aa8', w: '#eef8ff', W: '#b8dcf0', o: INK, Y: '#ffe040' }),
  ],
  rest: [OLD.rest],
  'wide-sweep': [OLD['wide-sweep']],
  buzz: [
    art([
      'z..ww..ww..z',
      '.z.lwl.lwl.z',
      '..kkkkkkkk..',
      'zkyYkyYkyYkz',
      '.kYykYykYyk.',
      'z.kkkkkkkk.z',
      '.z.k..k.k.z.',
    ], BUZZ_INKS),
  ],
  // A bee resting on a flower while the hours pass: a small hourglass, then the low afternoon sun.
  'long-visit': [
    art([
      '..ww.....kkk',
      '.kyky....kYk',
      '..yk......k.',
      '.p.p.....kYk',
      'ppYpp....kkk',
      '.p.p........',
      '..g.........',
      '..g.........',
    ], { w: '#eef8ff', y: '#f6c430', k: INK, Y: '#ffe070', p: '#e86a98', g: '#4a9a3a' }),
    art([
      '..ww.....oo.',
      '.kyky...oOOo',
      '..yk....oOOo',
      '.p.p.....oo.',
      'ppYpp.......',
      '.p.p...rrrrr',
      '..g.........',
      '..g.........',
    ], { w: '#eef8ff', y: '#f6c430', k: INK, Y: '#ffe070', p: '#e86a98', g: '#4a9a3a', o: '#f08a3c', O: '#ffd060', r: '#e8a070' }),
  ],
  'deep-drink': [
    OLD['deep-drink'],
    art([
      '..y.....y..',
      '.yYy...yYy.',
      '..y.kkk.y..',
      '...kYYyk...',
      '.kkk.k.kkk.',
      'kPPpkykpPPk',
      'kPpppypppPk',
      '.kpppypppk.',
      '..kkpppkk..',
      '...y.k.y...',
      '..yYy.yYy..',
    ], { k: '#5a2048', P: '#ffc0e0', p: '#e070a8', Y: '#fff2a0', y: '#f0b020' }),
  ],
  // A bumblebee trembling on her flower till the pollen shakes out; then the flower goes off under her, and at last at every buzz.
  'deep-buzz': [
    art([
      'z..ww..ww..z',
      '.z.lwl.lwl.z',
      '..kkkkkkkk..',
      'zkyYkyYkyYk.',
      '.kYykYykYykz',
      'z.kkkkkkkk..',
      '..pPp..pPp..',
      '.pPyPp.pPpp.',
      '..pPp...g...',
      '....g...g...',
    ], BUZZ_INKS),
    art([
      'z..ww..ww..L',
      '.z.lwl.lwlLL',
      '..kkkkkkkkL.',
      'zkyYkyYkyYk.',
      '.kYykYykYykz',
      'z.kkkkkkkk..',
      '..pPp..pPp..',
      '.pPyPp.pPpp.',
      '..pPp...g...',
      '....g...g...',
    ], BUZZ_INKS),
  ],
  'scout-trips': [
    OLD['scout-trips'],
    // Swift trips: a scout's wings blurred with speed.
    art([
      '....yy...yy.',
      '...y..y.y..y',
      'y.y....y....',
      '.y.y...y....',
      'y.y.y..y..W.',
      '....y.y..WYW',
      '.....y....W.',
    ], { y: '#f08a3c', Y: '#ffd02a', W: '#fff2a0' }),
  ],
  'scout-dance': [
    OLD['scout-dance'],
    art([
      '.yy..rr..yy.',
      'y..yr..ry..y',
      'y...yWWy...y',
      'y..yr..ry..y',
      '.yy..rr..yy.',
    ], { y: '#f08a3c', r: '#e04a6a', W: '#fff2a0' }),
  ],
  'scout-gold': [OLD['scout-gold']],
  queen: [OLD.queen],
  // Nature
  'sweet-scent': [
    OLD['sweet-scent'],
    SCENT({ a: '#f0b020', b: '#fff2a0' }),
    art([
      'p.p.p.p.p.p',
      '.P.P.P.P.P.',
      'p.v.p.v.p.v',
      '.P.P.P.P.P.',
      'v.p.v.p.v.p',
      '.P.P.P.P.P.',
      'p.p.p.p.p.p',
    ], { p: '#d0609a', P: '#f4a8cc', v: '#8a50c0' }),
  ],
  linger: [OLD.linger],
  'rich-meadow': [
    OLD['rich-meadow'],
    OLD['lush-meadow'],
    art([
      '.r...b...y.',
      'rYr.bWb.yWy',
      '.r...b...y.',
      '.g.k.g.k.g.',
      'kgkgkgkgkgk',
      'kGgGgGgGgGk',
      '.kgGgGgGgk.',
      '..kkkkkkk..',
    ], { k: '#2e4a1e', g: '#5aa040', G: '#8ad060', r: '#e85a7a', b: '#6a8ae8', y: '#f6c430', Y: '#ffe070', W: '#ffffff' }),
    art([
      'Y.y.Y.y.Y.y',
      'y.Y.y.Y.y.Y',
      'a.a.a.a.a.a',
      'a.a.a.a.a.a',
      'aAa.aAa.aAa',
      'aAaAaAaAaAa',
      '.kkkkkkkkk.',
    ], { a: '#b89a40', A: '#e8d080', Y: '#fff2a0', y: '#f6c430', k: '#4a3a1e' }),
  ],
  'pure-gold': [
    OLD['pure-gold'],
    art([
      '..Y..y..Y..',
      '...Y.y.Y...',
      '....kkk....',
      'yy.kYWYk.yy',
      '...kYYYk...',
      '....kkk....',
      '...Y.y.Y...',
      '..Y..y..Y..',
    ], { k: '#8a5a10', y: '#f6c430', Y: '#ffe070', W: '#ffffff' }),
  ],
  'swift-scent': [OLD['swift-scent']],
  // The wind bends a tulip; then a gale streams along full of silver; then the west wind turns the weathercock.
  gusts: [
    group(20, 17, [[wisp(20, 17, [rolled(0, 9, 5, 2), rolled(1, 5, 12, 1.5)]), 0, 0], [BENT_TULIP, 7, 7], [SMALL_SILVER, 15, 1]]),
    group(24, 18, [[wisp(24, 18, [rolled(0, 8, 5, 0), rolled(4, 15, 10, 0), rolled(0, 6, 15, 0), rolled(12, 19, 4, 1.8), rolled(12, 20, 15, 1.6)]), 0, 0], [SMALL_SILVER, 8, 3], [SMALL_SILVER, 15, 8], [SMALL_SILVER, 6, 13], [SMALL_SILVER, 0, 8]]),
    group(24, 21, [[wisp(24, 21, [rolled(0, 6, 5, 2), rolled(0, 5, 17, 2)]), 0, 0], [WEATHERCOCK, 8, 6], [SMALL_SILVER, 12, 0], [SMALL_SILVER, 0, 9], [SMALL_SILVER, 19, 2], [SMALL_SILVER, 18, 17]]),
  ],
  // A silver puff caught in a curl of the wind; then a breeze that dances up and down; then one great curl, rolling inwards with silver all along it.
  eddies: [
    group(23, 15, [[wisp(23, 15, [curling(0, 22, 12, 10, 6, 5, 1)]), 0, 0], [ICONS.silverPuff, 6, 3]]),
    group(25, 19, [[wisp(25, 19, [curling(0, 13, 10, 7, 4, 4.4, 2), curling(12, 24, 9, 17, 5, -3.6, -2)]), 0, 0], [SMALL_SILVER, 5, 4], [SMALL_SILVER, 15, 12], [SMALL_SILVER, 19, 2]]),
    group(26, 23, [[wisp(26, 23, [spiral(14, 11, 11, 9.5)]), 0, 0], [SMALL_SILVER, 12, 9], [SMALL_SILVER, 19, 5], [SMALL_SILVER, 5, 5], [SMALL_SILVER, 0, 13], [SMALL_SILVER, 18, 17]]),
  ],
  quicksilver: [SILVER(false), SILVER(true)],
  petrichor: [art([
    '..b.....b....b.',
    '..b..b..b....b.',
    '.....b.....b...',
    '.b.........b...',
    '.b.....pp....b.',
    '.....pPpp....b.',
    '....kPpppk.....',
    '..b.kpppgk..b..',
    '..b..kggk...b..',
    '......g........',
    '.ww...g...ww...',
    'w..w.kkk.w..w..',
    '...kkdDdkk..ww.',
    '.kkdDdddDdkk...',
    'kdddddDdddddk..',
    '.kkkkkkkkkkk...',
  ], { b: '#5aa8f0', p: '#f07aae', P: '#ffd0e4', k: INK, g: '#4aa83a', d: '#4a2e1c', D: '#7a5030', w: '#c8dce8' })],
  'wild-garden': [1, 2].map((n) => {
    const bloom = (c: string) => art(['.p.', 'pYp', '.p.', '.g.', '.g.', 'gg.'], { p: c, Y: '#fff2a0', g: '#3f8f34' })
    const all = ['#f06a8a', '#ffffff', '#8a6af0', '#ffb030', '#5aa8f0', '#f08ad8', '#e84a4a']
    return n < 2 ? group(15, 11, [[bloom(all[0]), 0, 4], [bloom(all[2]), 4, 1], [bloom(all[3]), 8, 5], [bloom(all[4]), 12, 2], [PUFF(3), 7, 0]]) : group(21, 18, [...all.map((c, k): [PixelGrid, number, number] => [bloom(c), k * 3, 8 + ((k * 5) % 4)]), [ICONS.bloomPuff, 5, 0]])
  }),
  rain: [
    art([
      '...kkk.....',
      '..kcCCk.kk.',
      '.kccCckcck.',
      'kccccccccck',
      '.kkkkkkkkk.',
      '...........',
      '..B....B...',
      '..b.....b..',
      '....B......',
      '....b......',
    ], { k: '#6a7a90', c: '#dfe8f0', C: '#ffffff', b: '#5aa0e8', B: '#a8d8ff' }),
    art([
      '...kkk.....',
      '..kcCCk.kk.',
      '.kccCckcck.',
      'kccccccccck',
      '.kkkkkkkkk.',
      '.B..B..B..B',
      '.b...b..b..',
      '...B...B...',
      '...b..b..b.',
      '.....b.....',
    ], { k: '#6a7a90', c: '#dfe8f0', C: '#ffffff', b: '#5aa0e8', B: '#a8d8ff' }),
    art([
      '...kkk.....',
      '..kkkkk.kk.',
      '.kckkckkck.',
      'kccccccccck',
      '.kkkkkkkkk.',
      'B.B.B.B.B.B',
      'b.b.bB.b.b.',
      '.B.b.b.B.B.',
      '.b.B..b.b..',
      'b..b.b..b.b',
    ], { k: '#6a7a90', c: '#dfe8f0', C: '#ffffff', b: '#5aa0e8', B: '#a8d8ff' }),
  ],
  // A dark cloud, with one bolt, two and three.
  lightning: [
    art([
      '...kkk.....',
      '..kcCCk.kk.',
      '.kccCckcck.',
      'kccccccccck',
      '.kkkkkkkkk.',
      '.....YY....',
      '....Yy.....',
      '...YYyy....',
      '.....y.....',
      '....y......',
    ], { k: '#4a5570', c: '#aab6cc', C: '#e4ecf6', y: '#ffc21a', Y: '#fff2a0' }),
    art([
      '...kkk.....',
      '..kcCCk.kk.',
      '.kccCckcck.',
      'kccccccccck',
      '.kkkkkkkkk.',
      '..YY...YY..',
      '.Yy...Yy...',
      '.YYyy.YYyy.',
      '...y....y..',
      '..y....y...',
    ], { k: '#4a5570', c: '#aab6cc', C: '#e4ecf6', y: '#ffc21a', Y: '#fff2a0' }),
    art([
      '...kkk.....',
      '..kcCCk.kk.',
      '.kccCckcck.',
      'kccccccccck',
      '.kkkkkkkkk.',
      '.Y..YY...Y.',
      'Yy.Yy...Yy.',
      '.y.YYyy..y.',
      'y....y..y..',
      '....y......',
    ], { k: '#4a5570', c: '#aab6cc', C: '#e4ecf6', y: '#ffc21a', Y: '#fff2a0' }),
  ],
  // The sun, its rays reaching further at each rank.
  sunbeam: [
    art([
      '...........',
      '....YYY....',
      '...YyyyY...',
      '..YyyWyyY..',
      '..YyyyyyY..',
      '..YyyyyyY..',
      '...YyyyY...',
      '....YYY....',
      '...........',
    ], { Y: '#f6a820', y: '#ffd84a', W: '#fffbe0' }),
    art([
      '.....y.....',
      '.y..YYY..y.',
      '...YyyyY...',
      '..YyyWyyY..',
      'yyYyyyyyYyy',
      '..YyyyyyY..',
      '...YyyyY...',
      '.y..YYY..y.',
      '.....y.....',
    ], { Y: '#f6a820', y: '#ffd84a', W: '#fffbe0' }),
    art([
      'y....y....y',
      '.y..YYY..y.',
      '..YYyyyYY..',
      '..YyyWyyY..',
      'yyYyyWyyYyy',
      '..YyyyyyY..',
      '..YYyyyYY..',
      '.y..YYY..y.',
      'y....y....y',
    ], { Y: '#f6a820', y: '#ffd84a', W: '#fffbe0' }),
  ],
  // A snow cloud and its flakes, then a drift settling under them, then the garden snowed in.
  snow: [
    art([
      '...kkk.....',
      '..kcCCk.kk.',
      '.kccCckcck.',
      'kccccccccck',
      '.kkkkkkkkk.',
      '..f....f...',
      '.fff..fff..',
      '..f....f...',
      '.....f.....',
      '....fff....',
      '.....f.....',
    ], { k: '#4a5570', c: '#aab6cc', C: '#e4ecf6', y: '#ffc21a', Y: '#fff2a0', f: '#ffffff', F: '#bfe0ff', b: '#5aa0e8' }),
    art([
      '...kkk.....',
      '..kcCCk.kk.',
      '.kccCckcck.',
      'kccccccccck',
      '.kkkkkkkkk.',
      '..f....f...',
      '.fff..fff..',
      '..f..f.f...',
      '....fff....',
      '..FFFfFFF..',
      'FFfffffffFF',
    ], { k: '#4a5570', c: '#aab6cc', C: '#e4ecf6', y: '#ffc21a', Y: '#fff2a0', f: '#ffffff', F: '#bfe0ff', b: '#5aa0e8' }),
    art([
      '.f...f...f.',
      'fff.fff.fff',
      '.f...f...f.',
      '...f...f...',
      '..fff.fff..',
      '...f...f...',
      '....FFF....',
      '..FFfffFF..',
      '.Ffffffff F'.replace(' ', 'F'),
      'Fffffffffff',
      'FFFFFFFFFFF',
    ], { k: '#4a5570', c: '#aab6cc', C: '#e4ecf6', y: '#ffc21a', Y: '#fff2a0', f: '#ffffff', F: '#bfe0ff', b: '#5aa0e8' }),
  ],
  // A big flake, then a flurry of them, glinting silver.
  snowflakes: [
    art([
      '....f....',
      '.f..f..f.',
      '..f.f.f..',
      '...fFf...',
      'ffffFffff',
      '...fFf...',
      '..f.f.f..',
      '.f..f..f.',
      '....f....',
    ], { f: '#e8f4ff', F: '#ffffff' }),
    group(17, 15, [[art(['....f....', '.f..f..f.', '..f.f.f..', '...fFf...', 'ffffFffff', '...fFf...', '..f.f.f..', '.f..f..f.', '....f....'], { f: '#e8f4ff', F: '#ffffff' }), 0, 0], [art(['..f..', 'f.f.f', '.fFf.', 'f.f.f', '..f..'], { f: '#cfe6ff', F: '#ffffff' }), 11, 2], [art(['..f..', 'f.f.f', '.fFf.', 'f.f.f', '..f..'], { f: '#cfe6ff', F: '#ffffff' }), 9, 10]]),
  ],
  // Snow melting, and its water running out in a glinting line.
  meltwater: [1, 2].map((n) => art([
    '..FFFFFFF..',
    '.FfffffffF.',
    'Fffffffffff',
    'bbbbbbbbbbb',
    'BWbbBbbWbbB',
    n > 1 ? 'bbbbbbbbbbb' : '...........',
    n > 1 ? 'bBbbWbbBbbW' : '...........',
  ], { f: '#ffffff', F: '#bfe0ff', b: '#3a8ad8', B: '#7ac0ff', W: '#e8f8ff' })),
  // A sun behind a cloud, with rain and snow falling from it: more of the sky the more it changes.
  // The sun shines on two daisies at once; then breaks through between the clouds; then through a church window.
  beams: [
    group(23, 20, [[rays(23, 20, 3, 3, [[9, 15], [19, 9]], 1.8), 0, 0], [SMALL_SUN, 0, 0], [LIT_DAISY, 7, 13], [LIT_DAISY, 18, 7]]),
    group(24, 21, [[rays(24, 21, 9, 3, [[7, 20], [15, 20], [22, 17]], 2), 0, 0], [SMALL_SUN, 6, 0], [SMALL_CLOUD, 0, 3], [SMALL_CLOUD, 12, 2]]),
    CHURCH_WINDOW,
  ],
  skies: [1, 2, 3].map((n) => art([
    '.y.Y.......',
    '..YYY......',
    'yYYWYYy....',
    '..YYccc....',
    '.YcCCCCc...',
    '..cCCCCCcc.',
    '.cCCCCCCCCc',
    '.ccccccccc.',
    n > 1 ? '..b..b..b..' : '...........',
    n > 2 ? '.b..w..b..w' : n > 1 ? '.b.....b...' : '...........',
  ], { Y: '#ffc21a', y: '#ffe680', W: '#fffbe0', c: '#8fa6c4', C: '#e8f0f8', b: '#3a8ad8', w: '#ffffff' })),
  'burst-scent': [OLD['burst-scent']],
  'big-bursts': [OLD['big-bursts']],
  // Pollen in the colour found, with the plain yellow it stands out from.
  colours: [1, 2, 3, 4, 5].map((hue) => {
    const [[e, b], [E, B]] = [PUFF_HUES[hue], PUFF_HUES[0]]
    return art([
      '...bbb...Y.',
      '..bWWbb.YYE',
      '.bWWbbbe.E.',
      '.bbbbbbe...',
      '.bbbbbee...',
      'Y.bbbee....',
      'YE.eee..Y..',
      '.E.....YYE.',
      '........E..',
    ], { b, e, W: '#fffbe0', Y: B, E })
  }),
  painted: [
    // A brush dipped in every colour; a window of them; and the whole round.
    art([
      '........kk.',
      '.......kwk.',
      '......kwk..',
      '.....kwk...',
      '....ksk....',
      '...ksk.....',
      '..kok..v..b',
      '.kork..vv.b',
      '.krk.r..v..',
      'kk..rr.....',
    ], { ...PAINTS, k: '#5a3a1e', w: '#c08a50', s: '#d8d8e0' }),
    art([
      '...kkkkk...',
      '..kookrrk..',
      '.kooykrrrk.',
      'kkkkkykkkkk',
      'kvvkyyykbbk',
      'kvvkkykkbbk',
      'kvvvkkkbbbk',
      'krrkooovkkk',
      'krrkoovvvbk',
      'kkkkkkkkkkk',
    ], { ...PAINTS, k: '#3a3048' }),
    art([
      '...ooor....',
      '.yooorrrr..',
      '.yyoorrrrv.',
      'yyyyWWrrvvv',
      'yyyWWWWvvvv',
      '.yyWWWWvvv.',
      '.yyyWWbbvv.',
      '..yybbbbb..',
      '....bbbb...',
    ], { ...PAINTS, W: '#ffffff' }),
    // A rainbow over the meadow, green the last of its bands.
    art([
      '...rrrrr...',
      '..roooooor.',
      '.roovvvvoor',
      'rovvbbbbvvo',
      'rvbbeeeebbv',
      'vbee...eebb',
      'be.......eb',
      'GgGgGgGgGgG',
    ], { ...PAINTS, g: '#4a9a3a', G: '#7cc455' }),
  ],
  spark: [
    ICONS.sparkPuff,
    group(18, 16, [[ICONS.sparkPuff, 7, 0], [ICONS.sparkPuff, 0, 5]]),
  ],
  bloom: [ICONS.bloomPuff, group(18, 16, [[ICONS.bloomPuff, 7, 0], [ICONS.bloomPuff, 0, 5]])],
  // The seeds of a dandelion on the wind, then a whole head of them blown apart.
  'wide-bloom': [
    art([
      '.........w.w.',
      '..w.w....www.',
      '..www.....s..',
      '...s......b..',
      '...b..w.w....',
      'w.w...www....',
      'www....s.....',
      '.s.....b.....',
      '.b...........',
    ], DOWN),
    art([
      '..w.w......w.w.',
      '..www......www.',
      '.w.s.w......s..',
      'w.www.w.w.w.b..',
      '.wwbww..www....',
      'w.www.w..s..w.w',
      '.w.g.w...b..www',
      '...g.........s.',
      '...g....w.w..b.',
      '...g....www....',
      '.g.g.g...s.....',
      '..ggg....b.....',
    ], DOWN),
  ],
  wave: [ICONS.wavePuff, group(18, 16, [[ICONS.wavePuff, 7, 0], [ICONS.wavePuff, 0, 5]])],
  // Three sprigs of heather on the moor, then a whole hill of it.
  'wide-wave': [
    group(23, 12, [[SPRIG, 0, 3], [SPRIG, 8, 0], [art(['g', 'g', 'g'], { g: '#3f8f34' }), 11, 8], [SPRIG, 16, 3], [art(['d'.repeat(23)], { d: '#5a3a7a' }), 0, 11]]),
    art([
      '........p..........',
      '.......pPp...p.....',
      '...p...pgp..pPp....',
      '..pPp.vvgvvvpgp....',
      '..pgpvvpvvpvvgvv...',
      '...gvvpvvvvvpvvvvp.',
      '.vvvvvvvpvvvvvvpPpv',
      'vvpvvpvvvvvpvvvpgpv',
      'vvvvvvvvpvvvvpvvgvv',
      'ddddddddddddddddddd',
    ], { ...HEATHER_INKS, v: '#9458c8', d: '#5a3a7a', g: '#3f8f34' }),
  ],
  comet: [ICONS.cometPuff, group(18, 16, [[ICONS.cometPuff, 7, 0], [ICONS.cometPuff, 0, 5]])],
  // A sunflower turning to the sun, then a field of them.
  'long-comet': [
    group(18, 17, [[art(['..o..', '.oyo.', 'oyWyo', '.oyo.', '..o..'], { o: '#f0901a', y: '#ffd040', W: '#fffbe0' }), 13, 0], [STANDING, 0, 3]]),
    group(23, 17, [[STANDING, 8, 0], [art(['g', 'g'], { g: '#2f7a30' }), 11, 14], [STANDING, 0, 2], [STANDING, 16, 2]]),
  ],
  // Petals of a poppy leaping to a puff, and in a storm to more of them.
  'spark-chain': [
    group(19, 15, [[POPPY_HEAD, 0, 0], [PETAL, 8, 1], [PETAL, 11, 4], [PETAL, 13, 7], [PUFF(0), 12, 9]]),
    group(23, 20, [[POPPY_HEAD, 8, 6], [PETAL, 6, 5], [PETAL, 16, 5], [PETAL, 6, 12], [PETAL, 15, 13], [PUFF(0), 0, 0], [PUFF(0), 16, 0], [PUFF(0), 0, 14], [PUFF(0), 16, 14]]),
  ],

  // The hand: rings of reach round the cursor, growing wider; then a feather that catches as it passes.
  reach: [1, 2, 3].map((n) => {
    const w = 5 + 2 * n
    const c = (w - 1) / 2
    return art(Array.from({ length: w }, (_, y) => Array.from({ length: w }, (_, x) => {
      const d = Math.hypot(x - c, y - c)
      return x === c && y === c ? 'Y' : Math.abs(d - c) < 0.6 ? 'r' : d < 1.2 ? 'y' : '.'
    }).join('')), { r: '#f0a020', y: '#fff2a0', Y: '#ffffff' })
  }),
  brush: [
    art([
      '........kk',
      '......kkwk',
      '.....kwwWk',
      '....kwwWk.',
      '...kwwWk..',
      '..kwwWk...',
      '..kwWk....',
      '.k.kk..y..',
      'k......Y.y',
      '.....y..y.',
    ], { k: INK, w: '#fff6dc', W: '#d9bf8c', y: '#f6c430', Y: '#fff2a0' }),
  ],
}

/** The icon of each cell with one of its own; a family's cells show their flowers. */
export const CELL_ICONS: Record<string, PixelGrid> = Object.fromEntries(
  CELLS.flatMap((c) => (c.skill in ICONS_OF ? [[c.id, ICONS_OF[c.skill as PlainSkillId][c.n - 1]]] : [])),
)
