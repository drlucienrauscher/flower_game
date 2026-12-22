// The four flowers that shoot up where special pollen is caught: poppy, dandelion, heather and sunflower. Each blooms in a few
// steps drawn by hand, in the style of the garden's own flowers: shaded from the upper left, with a dark edge all round, and
// smaller than they are. The steps can be looked at one by one on blooms.html.
import { CLOCK_GROWS, SPROUTS, SUN_OPENS } from './garden'

export type Bloom = 'poppy' | 'dandelion' | 'heather' | 'sunflower'
export const BLOOMS: Bloom[] = ['poppy', 'dandelion', 'heather', 'sunflower']
/** Seconds each takes to bloom; then what it does begins. */
export const BLOOM_TIME: Record<Bloom, number> = { poppy: SPROUTS, dandelion: CLOCK_GROWS, heather: SPROUTS, sunflower: SUN_OPENS }

/** The size of the drawing, and where the stem's foot stands in it. */
export const BLOOM_W = 21
export const BLOOM_H = 24
export const FOOT = { x: 10, y: 21 }
/** From the foot to the middle of the open head: that lies where the pollen was. */
export const TALL = 10

/** A piece drawn by hand; its middle column and row lie on the stem's top, or where `at` says. */
interface Part { rows: string[]; at?: [column: number, row: number] }
interface Step {
  /** How far through the blooming it begins, 0 to 1; past 1 it is what comes after. */
  at: number
  /** How high the stem stands. */
  tall: number
  head?: Part
  /** Leaves at the foot: their lowest row stands on the ground. */
  leaves?: string[]
}

const GREEN: Record<string, string> = { l: '#8ad860', g: '#4caa3c', s: '#2e7a2a' }
const GREEN_EDGE = '#1e4a20'
const INKS: Record<Bloom, { edge: string; inks: Record<string, string> }> = {
  poppy: { edge: '#5a1018', inks: { L: '#ff8a6a', R: '#f0402c', r: '#c4261f', d: '#8e1a1c', k: '#24101c', y: '#d8c878' } },
  dandelion: { edge: '#6b4a10', inks: { L: '#fff2a0', Y: '#ffd838', o: '#eaa018', d: '#c07010' } },
  heather: { edge: '#4a2060', inks: { L: '#ffd8fa', P: '#d88af0', p: '#a858d0', d: '#7a3aa4' } },
  sunflower: { edge: '#6b3a08', inks: { W: '#fffbe0', L: '#fff08a', Y: '#ffd02c', o: '#f0a014', d: '#c87410', b: '#7a4418', B: '#a8682c', k: '#4a2408' } },
}
/** The clock of the dandelion is pale, and its edge only a breath of shade: it is mostly air. */
const FLUFF: Record<string, string> = { w: '#ffffff', c: '#dce9ea', C: '#b9cdd2', S: '#a9c6b4', f: 'rgba(255, 255, 255, 0.3)', b: '#7a5228', B: '#b88a4a' }
const FLUFF_EDGE = 'rgba(20, 56, 40, 0.4)'

const SPROUT: Part = { rows: ['l...l', 'gl.gs', '.gls.'] }
const TIP: Part = { rows: ['.l.', 'lgs', '.g.'] }

const FERN = ['.l..l...l..s.', '..lgl...lgs..', 'lgg.gg.gg.ggs', '.g...ggg...s.']
const FERN_SMALL = ['l.....l', '.lg.gs.', '..g.s..']
const TEETH = ['..l.l...l.s..', '.lgggl.lgggs.', 'lg.g.ggg.g.gs', 'g...........s']
const TEETH_SMALL = ['l.....l', 'gl...gs', '.gg.gs.']
const HEARTS = ['.ll........', 'lggl...ll..', '.ggsg.lggl.', '..s..g.ggs.', '........s..']
const HEARTS_SMALL = ['ll...ll', 'gg...gs', '.gg.gs.']

const HEATH = ['l.l.l.l.s.s', '.glglgsgsg.', '..gsgsgss..']
const HEATH_SMALL = ['.l.l.s.', 'lglgsgs', '.gsgss.']

const SUN = [
  '.....L.....',
  '.L..LYY..Y.',
  '.LYdLYYdYo.',
  '..YLkkkYY..',
  '.dLkBbBkYd.',
  'LLYkbBbkYYo',
  '.dYkBbBkod.',
  '..YYkkkYo..',
  '.YYdYYodYo.',
  '.Y..YYo..o.',
  '.....o.....',
]

const STEPS: Record<Bloom, Step[]> = {
  poppy: [
    { at: 0, tall: 2, head: SPROUT },
    { at: 0.1, tall: 5, head: TIP, leaves: FERN_SMALL },
    // The bud hangs its head on a hook of a stem, and lifts it as it splits.
    { at: 0.2, tall: 7, head: { rows: ['.ggg..', 'g..lg.', 'g.lggs', 'g..gs.'], at: [0, 3] }, leaves: FERN },
    { at: 0.34, tall: 10, head: { rows: ['..R..', '.LRr.', 'lRRrs', 'lgRss', '.gss.'] }, leaves: FERN },
    // The petals come out crumpled like silk, and smooth themselves as they open.
    { at: 0.46, tall: 11, head: { rows: ['.L.R.r.', 'LRrRRrr', 'LRrRrRd', 'LRRrrRd', '.RRrRd.', '..rgd..'] }, leaves: FERN },
    { at: 0.58, tall: 10, head: { rows: ['..L.Rr...', '.LRrRRrr.', 'LRrRRrRRr', 'LRRkkkrRd', 'rRrkykRRd', 'LRRkkkrRr', '.RrRRrRd.', '..rRd.d..'] }, leaves: FERN },
    // Open: four broad petals round a black heart, a ring of pale stamens in it and the green pod in the middle.
    { at: 0.7, tall: 10, head: { rows: ['..LLr.LRr..', '.LRRRrRRRr.', 'LLRrRRRrRRr', 'LRRRkkkRRRr', 'rRrkkykkrRd', '.rRkylykRd.', 'LLrkkykkrRr', 'LRRrkkkrRRd', 'RRrRRRRrRRd', '.rRRrrRRrd.', '..rd...dd..'] }, leaves: FERN },
    // The petals go, and the pod is left with its little crown.
    { at: 1, tall: 10, head: { rows: ['.k.k.k.', '..kkk..', '.LlgsR.', 'LRlgsRr', 'RRrgrRd', '.rr.rd.'], at: [3, 2] }, leaves: FERN },
    { at: 1.12, tall: 10, head: { rows: ['k.k.k', '.kkk.', '.lgs.', 'llggs', '.ggs.'] }, leaves: FERN },
  ],
  dandelion: [
    { at: 0, tall: 2, head: SPROUT },
    { at: 0.09, tall: 5, head: TIP, leaves: TEETH_SMALL },
    { at: 0.18, tall: 9, head: { rows: ['.oYo.', 'lgYgs', 'lgggs', '.ggs.'] }, leaves: TEETH },
    { at: 0.27, tall: 11, head: { rows: ['.L.Y.Y.', 'LYLYYoY', '.YYoYo.', 'lYoYogs', '.lgggs.'] }, leaves: TEETH },
    // Open: a dome of narrow petals, fringed all round.
    { at: 0.36, tall: 10, head: { rows: ['...L.Y.Y...', '.L.LYLYY.o.', '..LYLYYYoY.', 'LYYLYYoYYoo', '.YLYYoYoYo.', 'YoYoYoYooYo', '..oYoooYo..', '...olgso...'] }, leaves: TEETH },
    // It shuts again, and white pushes out of the top.
    { at: 0.54, tall: 10, head: { rows: ['.YoY.', 'loYos', 'lgYgs', 'lgggs', '.ggs.'] }, leaves: TEETH },
    { at: 0.62, tall: 10, head: { rows: ['w.w.w', '.wcw.', 'lwcws', 'lgggs', '.ggs.'] }, leaves: TEETH },
    { at: 0.7, tall: 10, head: { rows: ['..w.w..', '.wcwcw.', 'wcfSfcw', '.wSbSw.', 'wcfSfcC', '.CcCcC.', '..C.C..'] }, leaves: TEETH },
    // The clock: a tuft at the end of every stalk, and the meadow showing through between them.
    { at: 0.78, tall: 10, head: { rows: ['...w.w.w...', '.w.cwcwc.w.', '..wfcfcfw..', 'wcwfSfSfwcw', '.wfSfSfSfw.', 'wcwSSbSSwcw', '.wffSBSffC.', 'wcCfSfSfCcC', '..CfCfCfC..', '.C.CcCcC.C.', '...C.C.C...'] }, leaves: TEETH },
    // It swells, every tuft straining outwards, and then all of them let go at once: from there on flutter.ts flies them.
    { at: 0.92, tall: 10, head: { rows: ['...w..w..w...', '.w.cw.c.wc.w.', '..w.f.f.f.w..', 'w.cf.f.f.fc.w', '.wf.fSfSf.fw.', 'wc.f.SSS.f.cw', '.wfSSSbSSSfC.', 'wc.f.SBS.f.cC', '.wf.fSfSf.fC.', 'w.cf.f.f.fc.C', '..w.f.f.f.C..', '.C.cC.c.Cc.C.', '...C..C..C...'] }, leaves: TEETH },
    { at: 1, tall: 10, head: { rows: ['f.f.f', '.SBS.', 'fbBbf', '.lgs.'] }, leaves: TEETH },
    { at: 1.1, tall: 10, head: { rows: ['.B.', 'bBb', 'lgs'] }, leaves: TEETH },
  ],
  heather: [
    { at: 0, tall: 2, head: SPROUT },
    { at: 0.1, tall: 0, head: sprigs(0.35, 0), leaves: HEATH_SMALL },
    { at: 0.2, tall: 0, head: sprigs(0.7, 0), leaves: HEATH },
    { at: 0.3, tall: 0, head: sprigs(1, 0.12), leaves: HEATH },
    { at: 0.42, tall: 0, head: sprigs(1, 0.4), leaves: HEATH },
    { at: 0.54, tall: 0, head: sprigs(1, 0.7), leaves: HEATH },
    { at: 0.66, tall: 0, head: sprigs(1, 1), leaves: HEATH },
    // A shiver goes through it as it sets out across the garden.
    { at: 1, tall: 0, head: sprigs(1, 1, 1), leaves: HEATH },
    { at: 1.14, tall: 0, head: sprigs(1, 1, -1), leaves: HEATH },
    { at: 1.28, tall: 0, head: sprigs(1, 1), leaves: HEATH },
  ],
  sunflower: [
    { at: 0, tall: 2, head: SPROUT },
    { at: 0.1, tall: 5, head: TIP, leaves: HEARTS_SMALL },
    { at: 0.22, tall: 8, head: { rows: ['..l..', '.lgs.', 'llggs', 'lgggs', '.gss.'] }, leaves: HEARTS },
    { at: 0.34, tall: 11, head: { rows: ['..L.Y..', '.LYYYo.', 'lYLYoYs', 'lgYYogs', '.llgss.'] }, leaves: HEARTS },
    { at: 0.46, tall: 10, head: { rows: ['..L.Y..', '.LYYYo.', 'LYkBkYY', '.YBbBY.', 'YYkBkYo', '.YYYoo.', '..Y.o..'] }, leaves: HEARTS },
    { at: 0.58, tall: 10, head: { rows: ['....L....', '.L.LYY.Y.', '..YkkkY..', '.LkBbBkY.', 'LYkbBbkYo', '.YkBbBko.', '..YkkkY..', '.Y.YYo.o.', '....o....'] }, leaves: HEARTS },
    // Open: pointed petals in two rows round a dark disc of seeds.
    { at: 0.7, tall: 10, head: { rows: SUN }, leaves: HEARTS },
    // It lights up as its gold runs out over the ground, and stands upright to the end: its power does not wilt.
    { at: 1, tall: 10, head: { rows: SUN.map((row) => row.replace(/[LYo]/g, (ch) => ({ L: 'W', Y: 'L', o: 'Y' })[ch]!)) }, leaves: HEARTS },
    { at: 1.3, tall: 10, head: { rows: SUN }, leaves: HEARTS },
  ],
}

/**
 * Heather: a low bush of three beaded sprigs, grown and in bloom so far, from 0 to 1. Its bells open from the bottom up, small
 * ones in rings, one above the next; above them it still has its needles. `sway` bends the tops aside.
 */
function sprigs(grown: number, open: number, sway = 0): Part {
  const rows = Array.from({ length: 17 }, () => Array<string>(21).fill('.'))
  const set = (x: number, up: number, ink: string) => { if (rows[16 - up]?.[10 + x]) rows[16 - up][10 + x] = ink }
  for (const [aside, high, late] of [[-4, 11, 0.08], [4, 12, 0.14], [0, 15, 0]]) {
    const tall = Math.round(high * grown)
    const blooms = 3 + (high - 3) * (open >= 1 ? 1 : Math.max(0, open - late))
    for (let k = 1; k < tall; k++) {
      const x = Math.round(aside * Math.min(1, k / (high * 0.45))) + (k > high * 0.6 ? sway : 0)
      const top = tall - 1 - k
      if (k < 3) set(x, k, 's')
      else if (k >= blooms) {
        set(x, k, top ? 'g' : 'l')
        if (top && k % 2) set(x + (k % 4 === 1 ? -1 : 1), k, k % 4 === 1 ? 'l' : 's')
      } else if (top < 2) set(x, k, top ? 'P' : 'L')
      else {
        // Three rows to a ring of bells: in the light above, in their own shade below, and the bare stem.
        const ring = ['.d.', 'LPp', 'Ppd'][(top + 1) % 3]
        for (let a = -1; a <= 1; a++) set(x + a, k, ring[a + 1])
      }
    }
  }
  return { rows: rows.map((r) => r.join('')), at: [10, 16] }
}

/** What a step looks like: a colour, or null, for every pixel. */
export function bloomGrid(kind: Bloom, step: number): (string | null)[][] {
  const { tall, head, leaves } = STEPS[kind][step]
  const grid = Array.from({ length: BLOOM_H }, () => Array<string | null>(BLOOM_W).fill(null))
  const edges = grid.map((r) => [...r])
  const { edge, inks } = INKS[kind]
  const set = (x: number, y: number, ch: string) => {
    const color = GREEN[ch] ?? inks[ch] ?? FLUFF[ch]
    if (!color || !grid[y] || x < 0 || x >= BLOOM_W) return
    grid[y][x] = color
    edges[y][x] = GREEN[ch] ? GREEN_EDGE : inks[ch] ? edge : FLUFF_EDGE
  }
  const draw = (rows: string[], left: number, top: number) => rows.forEach((row, j) => [...row].forEach((ch, i) => set(left + i, top + j, ch)))
  for (let k = 0; k < tall; k++) set(FOOT.x, FOOT.y - k, k < tall / 2 ? 's' : 'g')
  if (leaves) draw(leaves, FOOT.x - (leaves[0].length >> 1), FOOT.y - leaves.length + 1)
  if (head) {
    const [cx, cy] = head.at ?? [head.rows[0].length >> 1, head.rows.length >> 1]
    draw(head.rows, FOOT.x - cx, FOOT.y - tall - cy)
  }
  // The edge: every clear pixel beside a filled one, as dark as what it lies against.
  const out = grid.map((row, y) => row.map((c, x) => c ?? edges[y - 1]?.[x] ?? edges[y][x - 1] ?? edges[y][x + 1] ?? edges[y + 1]?.[x] ?? null))
  // Between the sprigs of a heather it is dark, without a hole one pixel wide.
  return kind === 'heather' ? out.map((row) => row.map((c, x) => c ?? (row[x + 1] ? (row[x - 1] ?? null) : null))) : out
}

const pictures = new Map<string, HTMLCanvasElement>()
export function bloomPicture(kind: Bloom, step: number): HTMLCanvasElement {
  const key = kind + step
  let c = pictures.get(key)
  if (!c) {
    pictures.set(key, (c = document.createElement('canvas')))
    ;[c.width, c.height] = [BLOOM_W, BLOOM_H]
    const pen = c.getContext('2d')!
    // A small pool of shade at the foot, to the right, as under every flower.
    const wide = Math.min(4, 1 + step)
    pen.fillStyle = 'rgba(16, 48, 20, 0.35)'
    pen.fillRect(FOOT.x - 1, FOOT.y, 2 + wide, 1)
    pen.fillRect(FOOT.x, FOOT.y + 1, wide, 1)
    bloomGrid(kind, step).forEach((row, y) => row.forEach((color, x) => {
      if (!color) return
      pen.fillStyle = color
      pen.fillRect(x, y, 1, 1)
    }))
  }
  return c
}

export const stepsOf = (kind: Bloom) => STEPS[kind].map((s) => s.at * BLOOM_TIME[kind])
/** The step a bloom is at, `t` seconds after its pollen was caught. */
export const stepAt = (kind: Bloom, t: number) => Math.max(0, STEPS[kind].findLastIndex((s) => s.at * BLOOM_TIME[kind] <= t))

/** Seconds a flower takes to go again: back down through its first steps. */
export const GOES = 0.18
/** Draw a flower with the middle of its head at x, y, in art pixels; `gone` from 0 to 1 as it sinks back into the grass. */
export function drawBloom(pen: CanvasRenderingContext2D, kind: Bloom, t: number, x: number, y: number, gone = 0) {
  if (gone >= 1) return
  const step = gone > 0 ? (gone < 0.5 ? 1 : 0) : stepAt(kind, t)
  pen.drawImage(bloomPicture(kind, step), Math.round(x) - FOOT.x, Math.round(y) + TALL - FOOT.y)
}
