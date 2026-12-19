<script lang="ts">
  // The grass the whole garden stands on, generated for the whole page so nothing repeats: smooth
  // noise in a few greens, dithered like pixel art, with tufts, clover and tiny wild flowers scattered
  // over it that sway a pixel in passing gusts of wind. Over the garden the grass is sunnier.
  import { onMount, untrack } from 'svelte'
  import { pixel } from './dot.svelte'
  import { game, ui } from './store.svelte'
  import { BLOCKS, inSeason, seasonMap, seasonsReach, type Season } from './seasons'
  import { queenOf } from './garden'
  import { GRASS_GREENS, SUNNY_GREENS } from './icons'

  /** How many patches wide the garden is, and the field that shows it. */
  let { wide, across }: { wide: number; across: number } = $props()

  /** Screen pixels of one art pixel: the same as in the garden. */
  const P = $derived(pixel.dot)
  /** Frames a second for the wind: pixel art moves in steps, and fewer frames cost less. */
  const FPS = 6
  /** And while the queen's seasons spread. */
  const QUEEN_FPS = 12

  const PATCH_ART = 27

  /** A small thing on the grass: pixels relative to its root, and which of them sway. */
  interface Deco {
    x: number
    y: number
    pixels: [x: number, y: number, color: string, sways: boolean, rgb?: number[]][]
    phase: number
    /** Its pixels' colours through the seasons. */
    turned?: number[][][]
  }

  let canvas: HTMLCanvasElement
  /** Keeps the meadow within the page while the view moves away from it. */
  let frame: HTMLDivElement
  let rebuild: (() => void) | undefined
  /** The sunny ground: where, how far and how sunny. */
  const warm = $derived({ reach: (wide - 1) / 2, sun: 0.75 })
  const warmKey = $derived(`${warm.reach} ${across} ${P}`)
  $effect(() => {
    void warmKey
    untrack(() => rebuild?.())
  })

  /** A stable pseudo-random number in [0, 1) for a point and a channel: the same meadow every time. */
  function hash(x: number, y: number, k = 0): number {
    let h = (x * 374761393 + y * 668265263 + k * 2246822519) | 0
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    h ^= h >>> 16
    return (h >>> 0) / 4294967296
  }

  /** Smooth value noise: random values on a grid of this size, blended between. */
  function noise(x: number, y: number, size: number, k: number): number {
    const [gx, gy] = [Math.floor(x / size), Math.floor(y / size)]
    const [fx, fy] = [x / size - gx, y / size - gy]
    const s = (t: number) => t * t * (3 - 2 * t)
    const [a, b, c, d] = [hash(gx, gy, k), hash(gx + 1, gy, k), hash(gx, gy + 1, k), hash(gx + 1, gy + 1, k)]
    return a + (b - a) * s(fx) + (c - a) * s(fy) + (a - b - c + d) * s(fx) * s(fy)
  }

  const BAYER = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ]

  const rgbOf = (c: string) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]
  /** Steps from the meadow's green to the sunniest: dithered between, like the rest of the grass. */
  const SUNS = 6
  /** Each green, from as it is (0) to sunniest (SUNS). */
  const SUNLIT: Record<string, number[][]> = Object.fromEntries(
    GRASS_GREENS.map((c, k) => {
      const [a, b] = [rgbOf(c), rgbOf(SUNNY_GREENS[k])]
      return [c, Array.from({ length: SUNS + 1 }, (_, n) => a.map((v, i) => Math.round(v + ((b[i] - v) * n) / SUNS)))]
    }),
  )

  const PETALS = ['#f4f0e0', '#f6d860', '#f2a0c0', '#a8c8f0', '#c8a8f0', '#f4f0e0']

  /** What may grow at a point (first on the page, then counted from the garden's middle): a tuft of blades, a clover, or a tiny flower (none in the garden's patches). */
  function decoAt(atX: number, atY: number, x: number, y: number, inField: boolean): Deco | null {
    const [deep, dark, , mid, light, tip] = GRASS_GREENS
    const r = hash(x, y, 9)
    const pixels: Deco['pixels'] = []
    if (r < 0.62) {
      // A tuft: two to four blades of different heights, the taller ones bending in the wind.
      const blades = 2 + Math.floor(hash(x, y, 10) * 3)
      for (let b = 0; b < blades; b++) {
        const dx = b * 2 - blades + 1 + (hash(x, y, 20 + b) < 0.3 ? 1 : 0)
        const h = 2 + Math.floor(hash(x, y, 30 + b) * 3)
        pixels.push([dx, 0, deep, false])
        for (let j = 1; j < h; j++) pixels.push([dx, -j, j === h - 1 ? tip : j === 1 ? mid : light, j >= 2])
      }
    } else if (r < 0.74) {
      // A clover: three leaves, flat on the ground.
      for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 0]]) pixels.push([dx, dy, dy === -1 ? light : mid, false])
      pixels.push([0, 1, dark, false])
    } else if (!inField) {
      // A tiny wild flower on a stem: its head sways.
      const petal = PETALS[Math.floor(hash(x, y, 11) * PETALS.length)]
      const h = 2 + Math.floor(hash(x, y, 12) * 2)
      pixels.push([0, 0, deep, false])
      for (let j = 1; j < h; j++) pixels.push([0, -j, mid, j >= 2])
      const top = -h - 1
      for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) pixels.push([dx, top + dy, petal, true])
      pixels.push([0, top, petal === '#f6d860' ? '#c87a20' : '#f6c430', true])
      if (hash(x, y, 13) < 0.5) pixels.push([1, -1, light, false])
    } else return null
    return { x: atX, y: atY, pixels, phase: hash(x, y, 14) * Math.PI * 2 }
  }

  onMount(() => {
    const ctx = canvas.getContext('2d')!
    let W = 0
    let H = 0
    let ground: ImageData | null = null
    /** The ground in each season, once there is a queen, and the season each of its blocks shows. */
    let years: Uint8ClampedArray[] | undefined
    let shows = new Uint8Array(0)
    /** The blocks of the map: where the first begins on the page, and how many there are. */
    let grid = { x: 0, y: 0, l: 0, t: 0, w: 0, h: 0 }
    /** What is drawn: the ground with every small thing on it, made again each frame in the same place. */
    let picture: ImageData | undefined
    let built = ''
    let decos: Deco[] = []
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches

    /** Paint the ground and place the small things, for the page as it is laid out now. */
    function build() {
      // Sized to the window's width and the game's height, rounded down, so the meadow itself never
      // makes the page bigger (and never grows itself a scrollbar).
      const app = document.getElementById('app')
      const bottom = app ? app.offsetTop + app.offsetHeight : 0
      const [w, h] = [Math.floor(document.documentElement.clientWidth / P), Math.floor(Math.max(bottom, innerHeight) / P)]
      const field = document.querySelector('.field')?.getBoundingClientRect()
      const key = field ? `${warmKey} ${Math.round(field.left + scrollX)} ${Math.round(field.top + scrollY)}` : ''
      if (w === W && h === H && ground && key === built) return
      built = key
      ;[W, H] = [w, h]
      canvas.width = W
      canvas.height = H
      canvas.style.width = `${W * P}px`
      canvas.style.height = `${H * P}px`
      frame.style.width = canvas.style.width
      frame.style.height = canvas.style.height
      const [, dark, base, mid, light] = GRASS_GREENS
      const shades = [dark, base, base, mid]
      const speck = [light, dark]
      // How sunny a point is, in steps: full in the middle, fading out softly past the last warm patch.
      const side = field ? field.width / P : 0
      const pitch = side / across
      const middle = (n: number) => pitch * (n + 0.5)
      const cx = field && warm ? (field.left + scrollX) / P + middle((across - 1) / 2) : 0
      const cy = field && warm ? (field.top + scrollY) / P + middle((across - 1) / 2) : 0
      const { reach, sun } = warm ?? {}
      // The meadow is counted from the garden's middle, so it stays the same one when the view moves further away.
      const [ox, oy] = [Math.round(cx), Math.round(cy)]
      const sunAt = (x: number, y: number) => {
        if (!field || !reach || !sun) return 0
        const d = ((Math.abs(x - cx) / pitch) ** 4 + (Math.abs(y - cy) / pitch) ** 4) ** 0.25
        const far = Math.max(0, Math.min(1, (reach + 1 - d) / (reach + 0.4)))
        const v = sun * far * far * (3 - 2 * far) * SUNS
        return Math.min(SUNS, Math.floor(v + (BAYER[y & 3][x & 3] + 0.5) / 16))
      }
      ground = ctx.createImageData(W, H)
      const d = ground.data
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          // Broad soft patches, smaller variation on top, dithered into a few greens.
          const [mx, my] = [x - ox, y - oy]
          const n = 0.55 * noise(mx, my, 46, 1) + 0.3 * noise(mx, my, 15, 2) + 0.15 * noise(mx, my, 5, 3)
          const v = n + (BAYER[my & 3][mx & 3] / 16 - 0.5) * 0.18
          let rgb = shades[Math.max(0, Math.min(3, Math.floor((v - 0.2) * 6.5)))]
          const s = hash(mx, my, 4)
          if (s < 0.012) rgb = speck[0]
          else if (s < 0.03) rgb = speck[1]
          const lit = SUNLIT[rgb][sunAt(x, y)]
          const i = (y * W + x) * 4
          ;[d[i], d[i + 1], d[i + 2], d[i + 3]] = [lit[0], lit[1], lit[2], 255]
        }
      }
      // The seasons are counted in blocks from the hive, too.
      const size = PATCH_ART / BLOCKS
      const [l, t] = [Math.floor(-ox / size), Math.floor(-oy / size)]
      grid = { x: ox + l * size, y: oy + t * size, l, t, w: Math.ceil((W - ox) / size) - l, h: Math.ceil((H - oy) / size) - t }
      seasonsReach(grid.l, grid.t, grid.w, grid.h)
      years = undefined
      // Wild flowers right up to the garden's patches, but none on them, where they'd look like the real thing. They
      // stand up to 6 pixels tall from their root.
      const half = (pitch * wide) / 2
      const box = field && { l: cx - half - 3, r: cx + half + 2, t: cy - half - 1, b: cy + half + 7 }
      // Scattered, not on a grid: one try per 7x7 cell, jittered within it.
      decos = []
      const C = 7
      for (let cy = Math.floor(-oy / C); cy * C < H + C - oy; cy++) {
        for (let cx = Math.floor(-ox / C); cx * C < W + C - ox; cx++) {
          if (hash(cx, cy, 5) > 0.55) continue
          const x = ox + cx * C + Math.floor(hash(cx, cy, 6) * C)
          const y = oy + cy * C + Math.floor(hash(cx, cy, 7) * C)
          const inField = !!box && x > box.l && x < box.r && y > box.t && y < box.b
          const deco = decoAt(x, y, x - ox, y - oy, inField)
          if (!deco) continue
          const sunny = sunAt(x, y)
          for (const p of deco.pixels) p.push(SUNLIT[p[2]]?.[sunny] ?? rgbOf(p[2]))
          decos.push(deco)
        }
      }
      draw(performance.now())
    }

    /** The ground follows the queen's seasons: every block that has turned since is painted anew. */
    function turn() {
      const map = seasonMap()
      if (!ground || (!map && !years)) return
      if (!years) {
        const spring = ground.data.slice()
        const known = new Map<number, number[][]>()
        years = [spring, ...[1, 2, 3].map(() => new Uint8ClampedArray(spring.length).fill(255))]
        for (let i = 0; i < spring.length; i += 4) {
          const key = (spring[i] << 16) | (spring[i + 1] << 8) | spring[i + 2]
          let all = known.get(key)
          if (!all) known.set(key, (all = ([0, 1, 2, 3] as Season[]).map((s) => inSeason([spring[i], spring[i + 1], spring[i + 2]], s))))
          for (let s = 1; s < 4; s++) for (let k = 0; k < 3; k++) years[s][i + k] = all[s][k]
        }
        shows = new Uint8Array(grid.w * grid.h)
      }
      const size = PATCH_ART / BLOCKS
      for (let by = 0, n = 0; by < grid.h; by++) for (let bx = 0; bx < grid.w; bx++, n++) {
        const s = map ? map[n] : 0
        if (shows[n] === s) continue
        shows[n] = s
        const from = years[s]
        const [x0, x1] = [Math.max(0, grid.x + bx * size), Math.min(W, grid.x + (bx + 1) * size)]
        for (let y = Math.max(0, grid.y + by * size); y < Math.min(H, grid.y + (by + 1) * size); y++) {
          const [a, b] = [(y * W + x0) * 4, (y * W + x1) * 4]
          ground.data.set(from.subarray(a, b), a)
        }
      }
    }

    /** The ground, then every small thing, its swaying pixels moved one pixel by the wind. */
    function draw(now: number) {
      if (!ground) return
      turn()
      if (picture?.width !== W || picture.height !== H) picture = new ImageData(W, H)
      const d = picture.data
      d.set(ground.data)
      const t = still ? 0 : now / 1000
      for (const deco of decos) {
        // Gusts roll across the meadow left to right; between them, now and then a single stir.
        const gust = Math.sin(t * 1.6 - deco.x * 0.045 + deco.y * 0.01) > 0.6
        const stir = Math.sin(t * 2.3 + deco.phase) > 0.92
        const lean = still ? 0 : gust ? 1 : stir ? -1 : 0
        const block = years ? Math.floor((deco.y - grid.y) / (PATCH_ART / BLOCKS)) * grid.w + Math.floor((deco.x - grid.x) / (PATCH_ART / BLOCKS)) : 0
        const s = (years && shows[block]) || 0
        if (s) deco.turned ??= ([0, 1, 2, 3] as Season[]).map((x) => deco.pixels.map((p) => inSeason(p[4]!, x)))
        for (let k = 0; k < deco.pixels.length; k++) {
          const [dx, dy, , sways, plain] = deco.pixels[k]
          const rgb = s ? deco.turned![s][k] : plain
          const x = deco.x + dx + (sways ? lean : 0)
          const y = deco.y + dy
          if (x < 0 || y < 0 || x >= W || y >= H) continue
          const i = (y * W + x) * 4
          ;[d[i], d[i + 1], d[i + 2]] = rgb!
        }
      }
      ctx.putImageData(picture, 0, 0)
    }

    build()
    rebuild = build
    const resize = new ResizeObserver(() => build())
    resize.observe(document.getElementById('app') ?? document.body)
    addEventListener('resize', build)
    let raf = 0
    let last = 0
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (now - last < 1000 / (queenOf(game) ? QUEEN_FPS : FPS) || ui.paused) return
      last = now
      draw(now)
    }
    if (!still) raf = requestAnimationFrame(loop)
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
