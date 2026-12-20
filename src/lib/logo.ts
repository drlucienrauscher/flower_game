// The game's name in pixel letters: cream and gold, grass growing up their feet, a daisy in the O and a bee above the W.
import { ICONS } from './icons'
import type { PixelGrid } from './pixel'

const times = (n: number, row: string) => Array<string>(n).fill(row)
const BIG: Record<string, string[]> = {
  M: ['###.......###', '####.....####', '#####...#####', '######.######', '#############', '###.#####.###', '###..###..###', '###...#...###', ...times(5, '###.......###')],
  E: [...times(3, '#########'), '###......', '###......', ...times(3, '#######..'), '###......', '###......', ...times(3, '#########')],
  A: ['....###....', '...#####...', '...#####...', ...times(3, '..###.###..'), '.###...###.', ...times(3, '.#########.'), ...times(3, '###.....###')],
  D: ['########...', '#########..', '##########.', '###...####.', '###....####', ...times(3, '###.....###'), '###....####', '###...####.', '##########.', '#########..', '########...'],
  O: ['...#####...', '..#######..', '.#########.', '####...####', ...times(5, '###.....###'), '####...####', '.#########.', '..#######..', '...#####...'],
}
BIG.W = [...BIG.M].reverse()
const SMALL: Record<string, string[]> = {
  L: [...times(5, '##...'), '#####', '#####'],
  O: ['.###.', ...times(5, '##.##'), '.###.'],
  N: ['##..##', '###.##', '######', '######', '##.###', '##..##', '##..##'],
  G: ['.####', '##...', '##...', '##.##', '##.##', '##.##', '.####'],
  I: times(7, '##'),
  V: [...times(5, '##.##'), '.###.', '..#..'],
  E: ['#####', '##...', '##...', '####.', '##...', '##...', '#####'],
  T: ['######', ...times(6, '..##..')],
  H: ['##.##', '##.##', '##.##', '#####', '##.##', '##.##', '##.##'],
}
const DAISY = ['.www.', 'wwYww', 'wYyYw', 'wwYww', '.www.']
const [INK, FOOT] = ['#2b1d14', '#1a120c']

function draw(): PixelGrid {
  const [W, H, TOP] = [88, 31, 5]
  const grid: PixelGrid = Array.from({ length: H }, () => Array(W).fill(null))
  const set = (x: number, y: number, c: string) => {
    if (y >= 0 && y < H && x >= 0 && x < W) grid[y][x] = c
  }
  const letters: [number, number, string][] = []
  const write = (text: string, font: Record<string, string[]>, x: number, y: number, gap: number, space: number, colour: (x: number, row: number) => string) => {
    for (const ch of text) {
      if (ch === ' ') {
        x += space
        continue
      }
      font[ch].forEach((row, j) => [...row].forEach((c, i) => c === '#' && letters.push([x + i, y + j, colour(x + i, j)])))
      x += font[ch][0].length + gap
    }
  }
  write('LONG LIVE THE', SMALL, 2, TOP - 3, 1, 3, (_, j) => (j < 2 ? '#fffdf0' : j < 5 ? '#fff0c4' : '#f2d488'))
  // The grass at the big letters' feet: blades of different heights.
  const blade = (x: number) => [2, 3, 1, 4, 2, 1, 3, 2, 5, 1, 2, 3, 1][(x * 5 + (x >> 2)) % 13]
  write('MEADOW', BIG, 2, TOP + 8, 2, 4, (x, j) => {
    const up = 13 - j
    if (up <= blade(x)) return up === blade(x) ? '#a8d860' : up > 1 ? '#5cae3c' : '#3a7e30'
    return j < 1 ? '#fffdf0' : j < 4 ? '#ffeeb0' : j < 8 ? '#ffd964' : '#f2b83c'
  })
  // The dark edge all round, deeper below, then the letters.
  for (const [x, y] of letters) set(x, y + 2, FOOT)
  for (const [x, y] of letters) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) set(x + i, y + j, INK)
  for (const [x, y, c] of letters) set(x, y, c)
  // The daisy fills the O.
  const o = 2 + 13 + 9 + 11 + 11 + 4 * 2 + 3
  for (let y = TOP + 11; y < TOP + 18; y++) for (let x = o; x < o + 5; x++) if (!grid[y][x]) grid[y][x] = INK
  DAISY.forEach((row, j) => [...row].forEach((c, i) => c !== '.' && set(o + i, TOP + 12 + j, c === 'w' ? (j > 2 ? '#dcd8e4' : '#ffffff') : c === 'Y' ? '#ffd02a' : '#e08a1c')))
  ICONS.honeybee.forEach((row, j) => row.forEach((c, i) => c && set(W - 15 + i, j, c)))
  return grid
}

let uri = ''
let size = { w: 0, h: 0 }
/** The name as a picture, and its size in art pixels. */
export function logo() {
  if (!uri) {
    const grid = draw()
    const c = document.createElement('canvas')
    size = { w: (c.width = grid[0].length), h: (c.height = grid.length) }
    const ctx = c.getContext('2d')!
    grid.forEach((row, y) => row.forEach((color, x) => {
      if (!color) return
      ctx.fillStyle = color
      ctx.fillRect(x, y, 1, 1)
    }))
    uri = c.toDataURL()
  }
  return { uri, ...size }
}
