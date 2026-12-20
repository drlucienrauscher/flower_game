<script lang="ts">
  // The ground the whole garden stands on, generated for the whole page so nothing repeats: smooth noise in a few shades,
  // dithered like pixel art. It begins as dried-out earth and wakes to a lush meadow (see wake.ts); over it stand dead
  // stalks and crumbs, then tufts, clover and wild flowers that sway a pixel in passing gusts of wind.
  import { onMount, untrack } from 'svelte'
  import { pixel } from './dot.svelte'
  import { game, ui } from './store.svelte'
  import { HIVE_DOWN, intro, stage } from './film.svelte'
  import { BLOCKS, seasonMap, seasonsReach, type Season } from './seasons'
  import { brings } from './seasonArt'
  import { HIVE, SIDE, queenOf } from './garden'
  import { GROUNDS } from './icons'
  import { flowerPaint, footOf } from './paint'
  import { alive, ease, hash, land, lateAt, noise, tend } from './wake'

  /** How many patches wide the garden is, and the field that shows it. */
  let { wide, across }: { wide: number; across: number } = $props()

  /** Screen pixels of one art pixel: the same as in the garden. */
  const P = $derived(pixel.dot)
  /** Frames a second for the wind: pixel art moves in steps, and fewer frames cost less. */
  const FPS = 6
  /** And while the queen's seasons spread. */
  const QUEEN_FPS = 12
  /** Seconds in which the whole page is looked over once for what has woken since, a band of it each frame. */
  const ROUND = 1

  const PATCH_ART = 27

  /** A small thing on the ground. */
  interface Deco {
    x: number
    y: number
    /** Where its pixels are on the page, the colour of each, and how many of them, the first ones, stand still. */
    at: Int32Array
    tones: Uint32Array
    still: number
    phase: number
  }

  /** A spot where the seasons bring something: its block, its dice, how much gathers there, and what each season brings. */
  interface Spot {
    x: number
    y: number
    block: number
    r: number
    r2: number
    drift: number
    inside: boolean
    made: (Brought | null | undefined)[]
  }
  interface Brought {
    w: number
    h: number
    tones: Uint32Array
    tall: boolean
  }
  /** There is no season where the queen is not. */
  const NONE = 4
  /** Seconds in which a season's things come up or go, and the longest one waits for its turn. */
  const COMES_UP = 0.4
  const WAITS = 0.7

  let canvas: HTMLCanvasElement
  /** Keeps the meadow within the page while the view moves away from it. */
  let frame: HTMLDivElement
  let rebuild: (() => void) | undefined
  const layout = $derived(`${wide} ${across} ${P} ${intro.room}`)
  $effect(() => {
    void layout
    untrack(() => rebuild?.())
  })

  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

  const rgbOf = (c: string) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]
  /** A colour as the canvas keeps it, four bytes in one. */
  const packed = ([r, g, b]: number[]) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0
  const RAMPS = GROUNDS.map((ramp) => ramp.map(rgbOf))
  const SHADES = RAMPS[0].length
  /** The ground's shades, ground by ground. */
  const GROUND_TONES = Uint32Array.from(RAMPS.flat(), packed)

  /** How far a point is from the seam between two plates of dried mud. */
  function seam(x: number, y: number, size: number): number {
    // Bent a little, so no seam is a ruler's line.
    const [wx, wy] = [x + (noise(x, y, 9, 61) - 0.5) * 7, y + (noise(x, y, 9, 62) - 0.5) * 7]
    const [gx, gy] = [Math.floor(wx / size), Math.floor(wy / size)]
    let [near, next] = [Infinity, Infinity]
    for (let j = gy - 1; j <= gy + 1; j++) for (let i = gx - 1; i <= gx + 1; i++) {
      const d = Math.hypot((i + 0.15 + 0.7 * hash(i, j, 63)) * size - wx, (j + 0.15 + 0.7 * hash(i, j, 64)) * size - wy)
      if (d < near) [near, next] = [d, near]
      else if (d < next) next = d
    }
    return next - near
  }

  /** Petals in four tones, lit from the upper left, their shadows leaning cooler or warmer: white, yellow, pink, blue, violet, coral. */
  const PETALS = [
    ['#fffdf0', '#f0ead8', '#cdc6cc', '#9a96ac'],
    ['#fff09a', '#f6d04a', '#dd9a2c', '#a86820'],
    ['#ffd0dc', '#f29cbc', '#cf6a98', '#96457a'],
    ['#d4e8fc', '#9cc0ee', '#6c8cd0', '#4a60a0'],
    ['#e6d4fc', '#c0a0ec', '#9270c8', '#664a98'],
    ['#ffb898', '#f08464', '#c8564c', '#8e3a42'],
  ].map((tones) => tones.map(rgbOf))
  const HEART = ['#ffd84a', '#d08a24'].map(rgbOf)
  /** A yellow flower's heart is brown. */
  const DARK_HEART = ['#c87a20', '#8a4c18'].map(rgbOf)
  /** The wild flowers: L, B, S and D are the petals' tones from light to deep, C and c the heart. */
  const BUD = ['L', 'S']
  const SMALL = [['.L.', 'BCS', '.S.'], ['LB.', 'BCS', '.SD'], ['L.B', '.C.', 'B.S']]
  const LARGE = [
    ['.LL..', 'LLB.L', '.BCBB', 'LBcSS', 'BS.SD'],
    ['L.L.B', '.LBB.', 'LBCBS', '.BcS.', 'B.S.D'],
    ['.L.B.', 'LLBBS', 'LBCBS', 'BBcSD', '.SSD.'],
  ]
  const [CRUMB, CRUMB_SIDE, SHADOW, STALK, HEAD] = ['#a67e5a', '#946d4c', '#5f4129', '#b39a68', '#7a5c38'].map(rgbOf)

  /** Puts one pixel of a small thing, counted from its root; the ones that sway come after those that stand still. */
  type Put = (dx: number, dy: number, color: number[], sways?: boolean) => void

  /** What grows at a spot (a cell of the scatter) that is so alive: nothing, what the drought left, or grass and flowers (neither crumbs nor flowers in the garden's patches, nor flowers where the film's garden stands). */
  function growAt(cx: number, cy: number, life: number, inField: boolean, inFilm: boolean, put: Put) {
    const r = hash(cx, cy, 5)
    // Crumbs of soil, which the grass grows over, and dead stalks, some still with their dry head.
    if (!inField && r > 0.82 && r <= 0.86 && life < 0.25 + 0.35 * hash(cx, cy, 35)) {
      put(0, 0, CRUMB)
      if (hash(cx, cy, 40) < 0.5) for (const [dx, dy, c] of [[1, 0, CRUMB_SIDE], [0, 1, SHADOW], [1, 1, SHADOW]] as const) put(dx, dy, c)
      return
    }
    if (!inField && r > 0.69 && r <= 0.74 && life < 0.15 + 0.3 * hash(cx, cy, 36)) {
      const h = 3 + Math.floor(hash(cx, cy, 37) * 3)
      for (let j = 0; j < h; j++) put(j > h - 3 ? 1 : 0, -j, j ? STALK : SHADOW, j > h - 3)
      if (hash(cx, cy, 38) < 0.5) for (const [dx, dy] of [[0, 0], [1, 0], [2, 1]]) put(dx, dy - h, HEAD, true)
      return
    }
    // What lives comes one by one, each in its own time.
    if (hash(cx, cy, 39) > 0.08 + 0.92 * ease(life, 0.1, 1)) return
    const [deep, dark, , mid, light, tip] = RAMPS[Math.round(life * (RAMPS.length - 1))]
    const kind = hash(cx, cy, 9)
    const hue = Math.floor(hash(cx, cy, 11) * PETALS.length)
    // White and yellow flowers come first, the other colours one after another.
    const blooms = life > 0.3 && hue <= 1 + 4 * ease(life, 0.35, 0.85) && kind < 0.02 + 0.3 * ease(life, 0.35, 0.8) + 0.16 * ease(life, 0.8, 1)
    if (blooms && !inField && !inFilm) {
      const [L, B, S, D] = PETALS[hue]
      const [C, c] = hue === 1 ? DARK_HEART : HEART
      const tones: Record<string, number[]> = { L, B, S, D, C, c }
      const h = 2 + Math.floor(hash(cx, cy, 12) * (life > 0.85 ? 3 : 2))
      const large = life > 0.88 && hash(cx, cy, 13) < 0.35
      const art = life < 0.5 ? BUD : (large ? LARGE : SMALL)[Math.floor(hash(cx, cy, 14) * 3)]
      put(0, 0, deep)
      if (large) {
        // A leaf on each side, and its own small shade on the grass.
        for (const [dx, dy, c] of [[1, 1, deep], [2, 1, deep], [3, 0, deep], [-1, -1, mid], [-2, -2, light], [2, -1, dark]] as const) put(dx, dy, c)
      } else if (life > 0.7) put(1, -1, light)
      for (let j = 1; j <= h; j++) put(0, -j, mid, j >= 2)
      const [left, top] = [-(art[0].length >> 1), -h - 1 - (art.length >> 1)]
      art.forEach((row, j) => [...row].forEach((t, i) => t !== '.' && put(left + i, top + j, tones[t], true)))
    } else if (kind > 0.88 && life > 0.5) {
      // A clover: three leaves, flat on the ground.
      for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 0]]) put(dx, dy, dy ? light : mid)
      put(0, 1, dark)
    } else {
      // A tuft, more and taller blades the better it lives, the taller ones bending in the wind.
      const blades = 1 + Math.round(ease(life, 0.1, 0.7) * 2 * hash(cx, cy, 10)) + (life > 0.6 ? 1 : 0)
      for (let b = 0; b < blades; b++) {
        const dx = b * 2 - blades + 1 + (hash(cx * 7 + b, cy, 20) < 0.3 ? 1 : 0)
        const h = 2 + Math.floor(hash(cx * 7 + b, cy, 30) * (1 + life * 2.4))
        for (let j = 0; j < h; j++) put(dx, -j, !j ? deep : j === h - 1 ? tip : j === 1 ? mid : light, j >= 2)
      }
    }
  }

  onMount(() => {
    const ctx = canvas.getContext('2d')!
    let W = 0
    let H = 0
    /** The hive's middle on the page: the meadow is counted from there, so it stays the same one when the view moves further away. */
    let [ox, oy] = [0, 0]
    /** What never changes of the land: its shades, how late each spot wakes, and how alive a seam in the dry mud closes it (0 where there is none). */
    let shade = new Uint8Array(0)
    let late = new Float32Array(0)
    let dry = new Float32Array(0)
    /** The season of each block, the one before, and when it turned. */
    let shows = new Uint8Array(0)
    let showed = new Uint8Array(0)
    let turnedAt = new Float64Array(0)
    /** Where the seasons bring things, from the top of the page down, one in each cell of so many pixels. */
    const SPOT = 5
    let spots: Spot[] = []
    /** The blocks of the season map: where the first begins on the page, and how many there are. */
    let grid = { x: 0, y: 0, l: 0, t: 0, w: 0, h: 0 }
    /** The ground in its colours, and what is drawn: the ground with every small thing on it. */
    let ground = new Uint32Array(0)
    let picture: ImageData | undefined
    let pixels = new Uint32Array(0)
    /** The small things, row by row of the scatter: one try in each cell of so many pixels, jittered within it. */
    const CELL = 7
    let firstRow = 0
    let rows: Deco[][] = []
    let built = ''
    /** The look-over of the page: the next line, and what it started out from. */
    let line = 0
    let key = ''
    let done = ''
    let before = 0
    /** The lowest row of the flower on each patch, kept while its grass withers after it is gone. */
    const feet = new Int8Array(SIDE * SIDE)
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches

    /** So many seconds pass for the land: as the film tells it, or as the garden does. */
    function live(dt: number) {
      if (!intro.scene) return tend(game, dt)
      land.wake = stage.wake
      land.roots = new Float32Array(SIDE * SIDE)
    }

    /** Lay out the land for the page as it is now. */
    function build() {
      // Sized to the window's width and the game's height, rounded down, so the meadow itself never
      // makes the page bigger (and never grows itself a scrollbar).
      const app = document.getElementById('app')
      const bottom = app ? app.offsetTop + app.offsetHeight : 0
      const more = intro.room ? 1 : 0
      const [w, h] = [Math.floor(document.documentElement.clientWidth / P) + more, Math.floor(Math.max(bottom, innerHeight) / P) + more]
      const field = document.querySelector('.field')?.getBoundingClientRect()
      const now = `${w} ${h} ${layout} ${field && `${Math.round(field.left + scrollX)} ${Math.round(field.top + scrollY)}`}`
      if (now === built || !w || !h) return
      built = now
      // For the film and the starting screen there is more of it to the left and above, which the view can move over.
      const [hx, hy] = field ? [field.left + scrollX + field.width / 2, field.top + scrollY + field.width / 2] : [0, 0]
      const [left, top] = intro.room ? [Math.ceil(Math.max(0, document.documentElement.clientWidth / 2 - hx) / P) + 1, Math.ceil(Math.max(0, innerHeight * HIVE_DOWN - hy) / P) + 1] : [0, 0]
      ;[W, H] = [w + left, h + top]
      canvas.width = W
      canvas.height = H
      canvas.style.width = `${W * P}px`
      canvas.style.height = `${H * P}px`
      canvas.style.marginLeft = `${-left * P}px`
      canvas.style.marginTop = `${-top * P}px`
      frame.style.width = `${w * P}px`
      frame.style.height = `${h * P}px`
      ;[ox, oy] = [left + Math.round(hx / P), top + Math.round(hy / P)]
      Object.assign(stage, { w: W, h: H, ox, oy, left, top, dot: P })
      const n = W * H
      ;[shade, late, dry, ground] = [new Uint8Array(n), new Float32Array(n), new Float32Array(n), new Uint32Array(n)]
      picture = new ImageData(W, H)
      pixels = new Uint32Array(picture.data.buffer)
      // No seam runs under the garden or close by it, however wide it is.
      const clear = (PATCH_ART * wide) / 2 + 7
      for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
        // Broad soft patches, smaller variation on top, dithered into a few shades.
        const [mx, my] = [x - ox, y - oy]
        const v = 0.55 * noise(mx, my, 46, 1) + 0.3 * noise(mx, my, 15, 2) + 0.15 * noise(mx, my, 5, 3) + (BAYER[(my & 3) * 4 + (mx & 3)] / 16 - 0.5) * 0.18
        const s = hash(mx, my, 4)
        shade[i] = s < 0.012 ? 4 : s < 0.03 ? 1 : [1, 2, 2, 3][Math.max(0, Math.min(3, Math.floor((v - 0.2) * 6.5)))]
        late[i] = lateAt(mx, my)
        // Here and there the driest mud has broken into plates.
        if (Math.abs(mx) < clear && Math.abs(my) < clear) continue
        const parched = noise(mx, my, 52, 65) * 0.75 + noise(mx, my, 13, 66) * 0.25
        if (parched > 0.69 && seam(mx, my, 17) < 0.8) dry[i] = parched - 0.57
      }
      // The seasons are counted in blocks from the hive, too.
      const size = PATCH_ART / BLOCKS
      const [l, t] = [Math.floor(-ox / size), Math.floor(-oy / size)]
      const was = { ...grid, shows }
      grid = { x: ox + l * size, y: oy + t * size, l, t, w: Math.ceil((W - ox) / size) - l, h: Math.ceil((H - oy) / size) - t }
      seasonsReach(grid.l, grid.t, grid.w, grid.h)
      // Seen from closer by or further away, every block keeps the season it showed, and those new to the page that of the nearest.
      shows = new Uint8Array(grid.w * grid.h).fill(NONE)
      if (was.shows.length) for (let by = 0, n = 0; by < grid.h; by++) for (let bx = 0; bx < grid.w; bx++, n++) {
        const [wx, wy] = [Math.max(0, Math.min(was.w - 1, bx + l - was.l)), Math.max(0, Math.min(was.h - 1, by + t - was.t))]
        shows[n] = was.shows[wy * was.w + wx]
      }
      showed = new Uint8Array(shows.length).fill(NONE)
      turnedAt = new Float64Array(shows.length).fill(-1e9)
      spots = []
      const half = (PATCH_ART * wide) / 2
      for (let cy = Math.floor(-oy / SPOT); cy * SPOT < H - oy; cy++) for (let cx = Math.floor(-ox / SPOT); cx * SPOT < W - ox; cx++) {
        const [mx, my] = [cx * SPOT + Math.floor(hash(cx, cy, 21) * SPOT), cy * SPOT + Math.floor(hash(cx, cy, 22) * SPOT)]
        const [x, y] = [ox + mx, oy + my]
        if (x < 0 || y < 0 || x >= W || y >= H) continue
        const block = Math.floor((y - grid.y) / size) * grid.w + Math.floor((x - grid.x) / size)
        spots.push({ x, y, block, r: hash(cx, cy, 23), r2: hash(cx, cy, 24), drift: noise(mx, my, 34, 81) * 0.7 + noise(mx, my, 11, 82) * 0.3, inside: Math.abs(mx) < half + 3 && my > -half - 1 && my < half + 12, made: [] })
      }
      firstRow = Math.floor(-oy / CELL)
      rows = []
      if (land.wake < 0) live(0)
      wakeLines(0, H)
      edge()
      ;[line, done] = [0, '']
      draw(performance.now())
    }

    /** Look over some lines of the page: how alive each spot is now, and what grows there. */
    function wakeLines(from: number, to: number) {
      // Every flower of the garden brings a ragged patch of grass along, and it shows where the land is not that far yet. Small
      // things look at the line of their root, which may lie a little outside.
      const [top, bottom] = [Math.max(0, from - CELL), Math.min(H, to + CELL)]
      const own = new Float32Array(W * (bottom - top))
      game.plots.forEach((p, at) => {
        const root = land.roots[at]
        if (p) feet[at] = footOf(flowerPaint(p.species, p.grown))
        if (!root) return
        const fx = ox + ((at % SIDE) - (HIVE % SIDE)) * PATCH_ART
        const fy = oy + (Math.floor(at / SIDE) - Math.floor(HIVE / SIDE)) * PATCH_ART + feet[at] - 1
        const far = 17 + 4 * Math.min(1, land.wake * 3)
        for (let y = Math.max(top, fy - 18); y < Math.min(bottom, fy + 19); y++) for (let x = Math.max(0, fx - 27); x < Math.min(W, fx + 28); x++) {
          const d = Math.hypot(x - fx, (y - fy) * 1.55) / far + (noise(x - ox, y - oy, 6, 71) - 0.5) * 0.6
          const i = (y - top) * W + x
          own[i] = Math.max(own[i], 0.52 * root * (1 - ease(d, 0.1, 1)))
        }
      })
      const lifeAt = (i: number) => Math.max(own[i - top * W], alive(land.wake, late[i]))
      const last = RAMPS.length - 1
      for (let y = from, i = from * W; y < to; y++) for (let x = 0; x < W; x++, i++) {
        const life = lifeAt(i)
        const k = Math.min(last, Math.floor(life * last + (BAYER[((y - oy) & 3) * 4 + ((x - ox) & 3)] + 0.5) / 16))
        ground[i] = GROUND_TONES[k * SHADES + (dry[i] > life ? 0 : shade[i])]
      }

      // Wild flowers right up to the garden's patches, but none on them, where they'd look like the real thing.
      const [half, film] = [(PATCH_ART * wide) / 2, (PATCH_ART * SIDE) / 2]
      for (let cy = Math.max(firstRow, Math.floor((from - oy) / CELL)); cy * CELL < to - oy; cy++) {
        const row: Deco[] = (rows[cy - firstRow] = [])
        for (let cx = Math.floor(-ox / CELL); cx * CELL < W - ox; cx++) {
          const [mx, my] = [cx * CELL + Math.floor(hash(cx, cy, 6) * CELL), cy * CELL + Math.floor(hash(cx, cy, 7) * CELL)]
          const [x, y] = [ox + mx, oy + my]
          if (x < 0 || x >= W || y < 0 || y >= H) continue
          const [stands, sways]: [number, number[]][][] = [[], []]
          growAt(cx, cy, lifeAt(Math.max(top, Math.min(bottom - 1, y)) * W + x), Math.abs(mx) < half + 3 && my > -half - 1 && my < half + 9, !!intro.scene && Math.abs(mx) < film + 3 && my > -film - 1 && my < film + 9, (dx, dy, color, bends) => {
            const [px, py] = [x + dx, y + dy]
            // At the page's very edge nothing sways, or it would come out on the other side.
            if (px >= 0 && py >= 0 && px < W && py < H) (bends && px > 0 && px < W - 1 ? sways : stands).push([py * W + px, color])
          })
          const all = [...stands, ...sways]
          if (all.length) row.push({ x, y, at: Int32Array.from(all, (p) => p[0]), tones: Uint32Array.from(all, (p) => packed(p[1])), still: stands.length, phase: hash(mx, my, 14) * Math.PI * 2 })
        }
      }
    }

    /** Each frame looks over the next band, as long as something has changed since the round before. */
    function wakeOn(fps: number) {
      // Far from what it showed a frame ago, or in the film: the whole page at once.
      const other = Math.abs(land.wake - before) > (intro.scene ? 0 : 0.02)
      before = land.wake
      if (other) line = 0
      if (!line) {
        // In steps too small to see.
        key = `${!!intro.scene} ${Math.round(land.wake * 3000)} ${game.plots.map((p, at) => (land.roots[at] && land.wake < 0.7 ? `${p ? footOf(flowerPaint(p.species, p.grown)) : ''}:${Math.round(land.roots[at] * 50)}` : ''))}`
        if (key === done) return
      }
      const to = other ? H : Math.min(H, line + Math.ceil(H / (ROUND * fps)))
      wakeLines(line, to)
      line = to < H ? to : 0
      if (line) return
      done = key
      edge()
    }

    /** The sliver of page beyond the last whole art pixel has the colour of the ground beside it. */
    const edge = () => document.documentElement.style.setProperty('--grass', GROUNDS[Math.round(alive(land.wake, 0.8) * (GROUNDS.length - 1))][2])

    /** The meadow follows the queen's seasons, block by block. */
    function turn(now: number) {
      const map = seasonMap()
      for (let n = 0; n < shows.length; n++) {
        const s = map ? map[n] : NONE
        // With the queen gone, as after starting over, her seasons melt away block by block; after the starting screen they come back so.
        if (shows[n] === s || (!map && !intro.scene && Math.random() > 0.05) || (map && intro.room && Math.random() > 0.15)) continue
        ;[showed[n], shows[n], turnedAt[n]] = [shows[n], s, now]
      }
    }

    /** What a season brings to a spot, worked out as it is needed. */
    function broughtTo(spot: Spot, s: number): Brought | null {
      const made = spot.made[s]
      if (made !== undefined) return made
      const it = brings(s as Season, spot.r, spot.r2, spot.drift, spot.inside)
      const w = it ? Math.max(...it.art.map((row) => row.length)) : 0
      return (spot.made[s] = it && { w, h: it.art.length, tall: it.tall, tones: Uint32Array.from(it.art.flatMap((row) => Array.from({ length: w }, (_, x) => (row[x] ? packed(rgbOf(row[x]!)) : 0)))) })
    }
    /** The things of the seasons: what stands comes up out of the ground and bends in the wind, what lies settles bit by bit; and they go the same way. */
    function bringOut(now: number, t: number) {
      for (const spot of spots) {
        const since = (now - turnedAt[spot.block]) / 1000
        for (const [s, share] of [[showed[spot.block], 1 - since / COMES_UP], [shows[spot.block], still ? 1 : (since - spot.r2 * WAITS) / COMES_UP]]) {
          if (s === NONE || share <= 0) continue
          const it = broughtTo(spot, s)
          if (!it) continue
          const up = it.tall ? Math.max(1, Math.ceil(it.h * Math.min(1, share))) : it.h
          const lean = it.tall && !still && Math.sin(t * 1.6 - spot.x * 0.045 + spot.y * 0.01) > 0.6 ? 1 : 0
          const left = spot.x - (it.w >> 1)
          for (let j = 0; j < up; j++) {
            const y = spot.y - up + 1 + j
            if (y < 0 || y >= H) continue
            for (let i = 0; i < it.w; i++) {
              const c = it.tones[j * it.w + i]
              const x = left + i + (j < it.h - 2 ? lean : 0)
              if (c && x >= 0 && x < W && (it.tall || share >= 1 || BAYER[(y & 3) * 4 + (x & 3)] < share * 16)) pixels[y * W + x] = c
            }
          }
        }
      }
    }

    /** The ground, then every small thing, its swaying pixels moved one pixel by the wind. */
    function draw(now: number) {
      if (!picture) return
      turn(now)
      pixels.set(ground)
      const t = still ? 0 : now / 1000
      for (const row of rows) for (const deco of row) {
        // Gusts roll across the meadow left to right; between them, now and then a single stir.
        const lean = still ? 0 : Math.sin(t * 1.6 - deco.x * 0.045 + deco.y * 0.01) > 0.6 ? 1 : Math.sin(t * 2.3 + deco.phase) > 0.92 ? -1 : 0
        const { at, tones, still: stands } = deco
        for (let k = 0; k < stands; k++) pixels[at[k]] = tones[k]
        for (let k = stands; k < at.length; k++) pixels[at[k] + lean] = tones[k]
      }
      bringOut(now, t)
      ctx.putImageData(picture, 0, 0)
    }

    build()
    rebuild = build
    const resize = new ResizeObserver(() => build())
    resize.observe(document.getElementById('app') ?? document.body)
    addEventListener('resize', build)
    let raf = 0
    let last = performance.now()
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      // Without the wind it still wakes, only in fewer frames.
      const fps = intro.scene ? (W * H > 150000 ? FPS : QUEEN_FPS) : still ? 1 : queenOf(game) ? QUEEN_FPS : FPS
      if (now - last < 1000 / fps || ui.paused) return
      live(Math.min(1, (now - last) / 1000))
      last = now
      wakeOn(fps)
      draw(now)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      rebuild = undefined
      cancelAnimationFrame(raf)
      resize.disconnect()
      removeEventListener('resize', build)
    }
  })
</script>

<div bind:this={frame} class="meadow" aria-hidden="true"><canvas bind:this={canvas}></canvas></div>

<style>
  .meadow {
    position: absolute;
    left: 0;
    top: 0;
    z-index: -1;
    overflow: clip;
    pointer-events: none;
  }
  canvas {
    display: block;
    image-rendering: pixelated;
  }
</style>
