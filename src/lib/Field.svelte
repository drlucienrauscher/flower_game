<script lang="ts">
  // The garden itself, on one canvas over the meadow: flowers, pollen, seeds and bees, and everything the
  // mouse does there. A click catches pollen or a seed, or plants the seed in hand; a drag moves a flower.
  import { onMount } from 'svelte'
  import { formatNumber } from './format'
  import {
    DOOR, HIVE, SIDE, airEdges, airWidth, beeKind, catchSeed, isOpen, move, rank, ringOf, rowCol, sow, sowing, spreeTimes, swapTimes, sweep, warmthAt, widthOf,
  } from './garden'
  import { POLLEN, beePaint, flowerPaint, iconPaint, puffPaint } from './paint'
  import { chime } from './sound.svelte'
  import { familyOf } from './species'
  import { game, news, refresh, ui, view } from './store.svelte'
  import { LINGER } from './skills'

  /** Screen pixels of a patch and of the edge round the garden, where pollen still drifts. */
  const PATCH = 100
  const EDGE = 52
  /** Screen pixels of one art pixel: flowers, and small things. */
  const BIG = 4
  const SMALL = 3

  const wide = $derived(view(widthOf))
  /** The field shows 7 patches across, or 9 in the largest garden; `lo` is the first patch it shows. */
  const across = $derived(view(airWidth))
  const lo = $derived((SIDE - across) / 2)
  const SIZE = $derived(across * PATCH + 2 * EDGE)
  const holding = $derived(view((s) => s.hand))
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches

  let canvas: HTMLCanvasElement
  /** The mouse on the canvas, in its pixels. */
  let mouse = { x: -999, y: -999 }
  let drag: { from: number; x: number; y: number; moving: boolean; caught: boolean } | null = null
  /** A patch clicked once with a different seed in hand: a second click plants over what stands there. */
  let armed = -1
  let words: { text: string; x: number; y: number; life: number; size: number; color: string }[] = []
  let bits: { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number }[] = []
  let streaks: { x: number; y: number; life: number; long: number }[] = []

  const RAINBOW = ['#ffd0e8', '#fff6c0', '#c8ffd8', '#c0e8ff', '#e0d0ff']

  const px = (n: number) => EDGE + (n - lo) * PATCH
  const middle = (at: number) => {
    const [r, c] = rowCol(at)
    return { x: px(c + 0.5), y: px(r + 0.5) }
  }

  function scatter(x: number, y: number, color: string, many: number) {
    for (let k = 0; k < many; k++) bits.push({ x, y, vx: (Math.random() - 0.5) * 240, vy: -Math.random() * 190, life: 0.5 + Math.random() * 0.4, color, size: Math.random() < 0.5 ? 3 : 6 })
  }

  // --- The mouse ---

  function point(e: PointerEvent) {
    const box = canvas.getBoundingClientRect()
    mouse = { x: ((e.clientX - box.left) * SIZE) / box.width, y: ((e.clientY - box.top) * SIZE) / box.height }
    const [c, r] = [Math.floor(spot().x), Math.floor(spot().y)]
    const at = r >= 0 && c >= 0 && r < SIDE && c < SIDE ? r * SIDE + c : -1
    const over = isOpen(game, at) ? at : -1
    if (ui.hover !== over) ui.hover = over
    if (armed !== over) armed = -1
  }
  const spot = () => ({ x: (mouse.x - EDGE) / PATCH + lo, y: (mouse.y - EDGE) / PATCH + lo })

  function down(e: PointerEvent) {
    if (e.button) return
    point(e)
    const at = ui.hover
    if (game.hand) {
      const what = at >= 0 ? sowing(game, at) : null
      if (what === 'replace' && armed !== at) armed = at
      else if (what) {
        armed = -1
        sow(game, at, news)
        chime('plant')
      }
      return refresh()
    }
    const { x, y } = spot()
    // A new flower's seed goes before any other.
    const near = game.seeds.filter((s) => Math.hypot(s.x - x, s.y - y) < 0.42).sort((a, b) => Number(b.fresh) - Number(a.fresh))[0]
    if (near && catchSeed(game, near.id)) {
      chime('seed')
      return refresh()
    }
    const { pollen, caught } = sweep(game, x, y, Math.random, news)
    if (caught.length) {
      const gold = caught.some((p) => p.kind === 'golden')
      for (const p of caught) scatter(px(p.x), px(p.y), p.kind === 'golden' ? '#ffc21a' : p.from ? POLLEN[p.from][1] : '#fff2b0', p.kind === 'golden' ? 14 : 5)
      words.push({ text: `+${formatNumber(pollen)}`, x: mouse.x, y: mouse.y - 16, life: 1, size: (gold ? 34 : 24) * Math.min(1.5, 0.75 + spreeTimes(game) / 4), color: gold ? '#ffd02a' : spreeTimes(game) > 1 ? '#ffe070' : '#fff2b0' })
      chime(gold ? 'gold' : 'catch')
      refresh()
    }
    // The same press may go on to drag the flower under it, however full the air is.
    drag = { from: at >= 0 && game.plots[at] ? at : -1, x: e.clientX, y: e.clientY, moving: false, caught: caught.length > 0 }
  }

  function moved(e: PointerEvent) {
    point(e)
    if (drag && drag.from >= 0 && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.moving = true
  }

  function up() {
    if (!drag) return
    const { from, moving, caught } = drag
    drag = null
    if (moving) {
      if (ui.hover >= 0 && move(game, from, ui.hover)) {
        ui.selected = ui.hover
        chime('plant')
      }
    } else if (!caught) ui.selected = ui.hover
    refresh()
  }

  // --- Drawing ---

  onMount(() => {
    const ctx = canvas.getContext('2d')!
    const sharp = Math.max(1, Math.ceil(devicePixelRatio))
    let size = 0
    /** Fit the canvas to the field; setting its size forgets how it was set up. */
    function fit() {
      size = SIZE
      canvas.width = canvas.height = size * sharp
      ctx.scale(sharp, sharp)
      ctx.imageSmoothingEnabled = false
      ctx.textAlign = 'center'
    }
    fit()

    const stamp = (img: HTMLCanvasElement, x: number, y: number, scale: number, flip = false) => {
      const [w, h] = [img.width * scale, img.height * scale]
      if (!flip) return ctx.drawImage(img, Math.round(x - w / 2), Math.round(y - h / 2), w, h)
      ctx.save()
      ctx.translate(Math.round(x), 0)
      ctx.scale(-1, 1)
      ctx.drawImage(img, -Math.round(w / 2), Math.round(y - h / 2), w, h)
      ctx.restore()
    }
    /** A four-pointed twinkle. */
    const twinkle = (x: number, y: number, s: number, color: string) => {
      ctx.fillStyle = color
      ctx.fillRect(Math.round(x - s / 2), Math.round(y - s * 1.5), s, s * 3)
      ctx.fillRect(Math.round(x - s * 1.5), Math.round(y - s / 2), s * 3, s)
    }
    /** A soft pixel glow: stacked boxes, faint at the rim. */
    const glow = (x: number, y: number, size: number, color: string, alpha: number) => {
      ctx.fillStyle = color
      for (const [w, h] of [[1, 0.5], [0.8, 0.8], [0.5, 1]]) {
        ctx.globalAlpha = alpha
        ctx.fillRect(Math.round(x - (size * w) / 2), Math.round(y - (size * h) / 2), Math.round(size * w), Math.round(size * h))
      }
      ctx.globalAlpha = 1
    }
    const write = (text: string, x: number, y: number, size: number, color: string) => {
      ctx.font = `${size}px Tiny5`
      ctx.lineJoin = 'miter'
      ctx.lineWidth = 6
      ctx.strokeStyle = '#2b1d14'
      ctx.strokeText(text, x, y)
      ctx.fillStyle = color
      ctx.fillText(text, x, y)
    }
    const box = (at: number, color: string) => {
      const { x, y } = middle(at)
      ctx.fillStyle = color
      ctx.fillRect(x - PATCH / 2 + 3, y - PATCH / 2 + 3, PATCH - 6, PATCH - 6)
    }

    function ground() {
      for (let at = 0; at < SIDE * SIDE; at++) {
        if (!isOpen(game, at)) continue
        const { x, y } = middle(at)
        // Each patch: a breath of light, and its four corners.
        const warm = warmthAt(game, at)
        box(at, '#ffffff12')
        if (warm) box(at, ringOf(at) > 1 ? '#f4ff7a1c' : '#f4ff7a38')
        ctx.fillStyle = '#ffffff30'
        for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const [cx, cy] = [x + dx * (PATCH / 2 - 3), y + dy * (PATCH / 2 - 3)]
          ctx.fillRect(Math.min(cx, cx - dx * 9), Math.min(cy, cy - dy * 3), 9, 3)
          ctx.fillRect(Math.min(cx, cx - dx * 3), Math.min(cy, cy - dy * 9), 3, 9)
        }
        if (game.hand) {
          const what = sowing(game, at)
          if (what === 'star') box(at, '#ffd54a55')
          else if (what === 'plant') box(at, '#ffffff22')
        }
      }
      if (armed >= 0) box(armed, '#ff5a5a66')
      const look = ui.hover >= 0 ? ui.hover : ui.selected
      if (look >= 0) {
        const { x, y } = middle(look)
        ctx.strokeStyle = '#fff6dc'
        ctx.lineWidth = 3
        ctx.strokeRect(x - PATCH / 2 + 4.5, y - PATCH / 2 + 4.5, PATCH - 9, PATCH - 9)
      }
    }

    function flowers(t: number) {
      game.plots.forEach((p, at) => {
        if (at === HIVE) stamp(iconPaint('hive'), middle(at).x, middle(at).y, BIG)
        if (!p || (drag?.moving && drag.from === at)) return
        const { x, y } = middle(at)
        const [edge, body] = POLLEN[familyOf(p.species)]
        if (p.grown >= 1 && p.stars >= 3) glow(x, y, 92, body, 0.1 + 0.04 * Math.sin(t * 2 + at))
        ctx.save()
        // Rooted at its foot, its head leans with the wind that crosses the garden.
        ctx.translate(x, y + 46)
        if (!still) ctx.transform(1, 0, Math.sin(t * 1.3 - (at % SIDE) * 0.7 + at * 0.4) * 0.045, 1, 0, 0)
        stamp(flowerPaint(p.species, p.grown), 0, -50, BIG)
        ctx.restore()
        for (let k = 0; k < p.stars; k++) {
          const sx = x - (p.stars - 1) * 7 + k * 14
          twinkle(sx, y + 45, 5, '#7a4a08')
          twinkle(sx, y + 45, 3, '#ffe23a')
        }
        if (p.stars === 5 && Math.sin(t * 4 + at * 2) > 0.7) twinkle(x + 30 * Math.sin(at * 3 + t * 0.7), y - 26 + 12 * Math.cos(at + t), 4, edge === '#e0a826' ? '#ffffff' : body)
      })
    }

    function air(t: number) {
      const life = LINGER[rank(game, 'linger')]
      for (const p of game.puffs) {
        const [x, y] = [px(p.x), px(p.y)]
        ctx.globalAlpha = Math.max(0, Math.min(1, p.age * 3 + (p.from ? 0 : 1), (life - p.age) / 2))
        const prize = p.kind === 'golden' || p.kind === 'burst' || p.kind === 'shimmer'
        if (p.kind === 'shimmer') for (let k = 0; k < 4; k++) twinkle(x + 18 * Math.cos(t * 3 + k * 1.57), y + 18 * Math.sin(t * 3 + k * 1.57), 4, RAINBOW[(k + Math.floor(t * 6)) % RAINBOW.length])
        stamp(puffPaint(p), x, y, prize || p.kind === 'wild' ? SMALL : p.kind === 'flower' ? 2 : SMALL)
        if (p.kind === 'golden' && Math.sin(t * 8 + p.sway) > 0.1) twinkle(x + 12, y - 10, 3, '#fffbe0')
        ctx.globalAlpha = 1
      }
      for (const s of game.seeds) {
        const [x, y] = [px(s.x), px(s.y)]
        const beat = 1 + 0.12 * Math.sin(t * 4 + s.sway)
        if (s.fresh) glow(x, y, 74 * beat, '#ff5aa0', 0.3)
        glow(x, y, 46 * beat, s.fresh ? '#ffd0e8' : '#fff6dc', s.fresh ? 0.4 : 0.22)
        stamp(iconPaint('windSeed'), x, y, s.fresh ? BIG : SMALL)
        if (s.fresh) for (let k = 0; k < 3; k++) twinkle(x + 34 * Math.cos(t * 1.5 + k * 2.1), y + 30 * Math.sin(t * 1.5 + k * 2.1), 4, '#ffffff')
      }
      const kind = beeKind(game)
      for (const b of game.bees) {
        if (b.rest > 0) continue
        stamp(beePaint(kind, b.full > 0), px(b.x), px(b.y) + (still ? 0 : Math.sin(t * 9 + b.x) * 3), SMALL, b.left)
      }
    }

    let [brought, sinceHome, shake] = [0, 0, 0]
    function happenings(dt: number) {
      for (const n of news) {
        if (n.kind === 'home') brought += n.pollen
        else if (n.kind === 'pop') scatter(px(n.x), px(n.y), '#ffd860', 12)
        else if (n.kind === 'star') {
          const { x, y } = middle(n.at)
          scatter(x, y, '#ffe23a', 30)
          chime('star')
        } else if (n.kind === 'fed') scatter(middle(n.at).x, middle(n.at).y, '#ffe89a', 8)
        else if (n.kind === 'found') chime('found')
        else if (n.kind === 'rumble') {
          shake = still ? 0 : 0.5
          for (let k = 0; k < 10; k++) scatter(px(DOOR.x) + (Math.random() - 0.5) * 60, px(DOOR.y), '#ffe08a', 1)
        } else if (n.kind === 'shimmer') chime('found')
        else if (n.kind === 'gust') for (let k = 0; k < 12; k++) streaks.push({ x: -Math.random() * 500, y: Math.random() * SIZE, life: 2.2, long: 60 + Math.random() * 120 })
      }
      news.length = 0
      // Bees come home thick and fast: one number for all of them, now and then.
      sinceHome += dt
      if (brought && sinceHome > 0.7) {
        words.push({ text: `+${formatNumber(brought)}`, x: px(DOOR.x), y: px(DOOR.y) - 52, life: 1, size: 22, color: '#ffe89a' })
        brought = sinceHome = 0
      }
      if (words.length > 40) words = words.slice(-40)
    }

    let last = performance.now()
    let frame = requestAnimationFrame(function draw(now) {
      frame = requestAnimationFrame(draw)
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const t = now / 1000
      if (size !== SIZE) fit()
      happenings(dt)
      ctx.clearRect(0, 0, SIZE, SIZE)
      ctx.save()
      if (shake > 0) ctx.translate(Math.round(Math.sin(t * 70) * 3), 0)
      shake -= dt
      ground()
      flowers(t)
      ctx.restore()
      // While it shimmers, the whole garden twinkles.
      if (game.shimmer > 0) for (let k = 0; k < 26; k++) {
        const beat = Math.sin(t * 5 + k * 2.4)
        if (beat > 0.2) twinkle(EDGE + ((k * 197) % (SIZE - 2 * EDGE)), EDGE + ((k * 331 + 90) % (SIZE - 2 * EDGE)), beat > 0.7 ? 5 : 3, RAINBOW[k % RAINBOW.length])
      }
      for (const s of streaks) {
        s.x += 620 * dt
        s.life -= dt
        ctx.fillStyle = `rgba(255, 255, 255, ${0.28 * Math.min(1, s.life)})`
        ctx.fillRect(s.x, s.y, s.long, 3)
      }
      streaks = streaks.filter((s) => s.life > 0)
      air(t)
      for (const b of bits) {
        b.x += b.vx * dt
        b.y += b.vy * dt
        b.vy += 420 * dt
        b.life -= dt
        ctx.fillStyle = b.color
        ctx.globalAlpha = Math.max(0, Math.min(1, b.life * 3))
        ctx.fillRect(b.x, b.y, b.size, b.size)
      }
      bits = bits.filter((b) => b.life > 0)
      for (const w of words) {
        w.y -= 42 * dt
        w.life -= 0.9 * dt
        ctx.globalAlpha = Math.max(0, Math.min(1, w.life * 3))
        write(w.text, w.x, w.y, w.size, w.color)
      }
      words = words.filter((w) => w.life > 0)
      ctx.globalAlpha = 1

      const lifted = drag?.moving ? game.plots[drag.from] : null
      if (drag && lifted) {
        stamp(flowerPaint(lifted.species, lifted.grown), mouse.x, mouse.y - 10, BIG)
        if (ui.hover >= 0 && ui.hover !== drag.from) {
          const change = Math.round((swapTimes(game, drag.from, ui.hover) - 1) * 100)
          write(change ? `${change > 0 ? '+' : ''}${change}%` : '=', mouse.x, mouse.y - 62, 30, change > 0 ? '#b8ff7a' : change < 0 ? '#ff9a8a' : '#fff6dc')
        }
      }
      if (game.hand) {
        stamp(flowerPaint(game.hand, 1), mouse.x + 2, mouse.y - 46, 3)
        stamp(iconPaint('windSeed'), mouse.x + 2, mouse.y + 2, SMALL)
      }
    })
    return () => cancelAnimationFrame(frame)
  })
</script>

<svelte:window onpointerup={up} onpointermove={moved} />

<div class="holder" style="--size: {SIZE}px">
  <!-- What the meadow keeps clear of wild flowers, and lights: the garden's patches. -->
  <div class="field" style="inset: {(EDGE / SIZE) * 100}%"></div>
  <canvas bind:this={canvas} data-wide={wide} class:holding={holding !== null} aria-label="Your garden" onpointerdown={down}></canvas>
</div>

<style>
  .holder {
    position: relative;
    width: min(100%, var(--size), max(420px, 100vh - 130px));
    aspect-ratio: 1;
  }
  .field {
    position: absolute;
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    touch-action: none;
    cursor: var(--cursor-point);
    image-rendering: pixelated;
  }
</style>
