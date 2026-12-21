<script lang="ts">
  // The garden itself, on one canvas over the meadow: flowers, their buds, pollen and bees, and everything
  // the mouse does there. A click catches pollen, opens a bud, plants a seed and picks a flower.
  import { flushSync, onMount } from 'svelte'
  import { formatNumber } from './format'
  import {
    RING_SPEED, WAVE_SPEED, ringPast, shimmerHand, shimmerShows, cometBurns, BEAM_SPEED, PETAL_SPEED, STREAM_SPEED, SUN_SPEED, DOOR, HIVE, HUM_SECONDS, HUM_SPEED, queenOf, SIDE, airEdges, nightHands, boostOf, budSize, isNewBud, isOpen, openBud, plantFirst, rank, ringOf, rowCol, sweep, brushes, handReach, buzz,
  } from './garden'
  import { answer, callerOf, catchNight } from './callers'
  import { DITHER, PUFF_HUES, beePaint, budPaint, driftPaint, faded, flowerPaint, footOf, grassPaint, hivePaint, seasoned, gathererPaint, iconPaint, puffPaint, whitened } from './paint'
  import { chime, chord, leapNote, nightNote } from './sound.svelte'
  import { familyOf } from './species'
  import type { News, Plant, Weather } from './garden'
  import type { FamilyId, SpeciesId } from './species'
  import { game, news, refresh, ui, view } from './store.svelte'
  import { BUZZ_WINDOW, CHASE_FULL, KIN_HUSH, RING_OUT, LINGER, RAIN_SECONDS, SHIMMER_TIMES, SUN_WIDE, falloff, type BeeId } from './skills'
  import { dotFor, pixel } from './dot.svelte'
  import { CLOCK_SHOWS, butterfly, clock, glitter, shed, type Scale } from './flutter'
  import { LOOP, SWARM, SWARM_LONG, queenAt } from './skills'
  import { seasonAt, turnSeasons, type Season } from './seasons'
  import { intro } from './film.svelte'
  import { bladesAt, ease, land, type Blade } from './wake'
  import { crest, meadow, over, passed, type Spring } from './spring'

  /** Everything here is measured in units, a hundred to a patch, and drawn on whole art pixels. */
  const PATCH = 100
  /** Art pixels of a patch, and of the edge round the garden. */
  const PATCH_ART = 27
  const EDGE_ART = 14
  /** Art pixels in a unit, and the units of one art pixel. */
  const ratio = PATCH_ART / PATCH
  const ART = 1 / ratio
  /** The edge round the garden, where pollen still drifts. */
  const EDGE = EDGE_ART * ART

  /** How many patches wide the garden is, and how many the field shows; `lo` is the first of those. */
  let { wide, across }: { wide: number; across: number } = $props()
  const lo = $derived((SIDE - across) / 2)
  const SIZE = $derived(across * PATCH + 2 * EDGE)
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches

  let canvas: HTMLCanvasElement
  let holder: HTMLDivElement
  let stage: HTMLDivElement
  /** Numbers are written on a canvas of their own, in the screen's pixels. */
  let paper: HTMLCanvasElement
  /** The weather's layer, over the whole screen. */
  let sky: HTMLCanvasElement
  /** The mouse on the canvas, in its pixels. */
  let mouse = { x: -999, y: -999 }
  let words: { text: string; x: number; y: number; life: number; size: number; color: string; night?: true }[] = []
  let bits: { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number }[] = []
  let streaks: { x: number; y: number; life: number; long: number }[] = []

  /** The flowers' powers being shown, each with the seconds since it was used. */
  let powers: (Extract<News, { kind: 'power' }> & { t: number })[] = []
  /** Bolts of lightning, each with the flower it struck, when (on the clock of the screen) and a seed for its zigzag. */
  let bolts: { at: number; from: number; seed: number }[] = []
  const BOLT_SHOWS = 0.7
  /** When lightning last struck each patch, on the clock of the screen. */
  const strikes = new Map<number, number>()
  /** Whether an orchid's spark, not lightning, has just set off the flower on a patch. */
  const sparked = (at: number, p: Plant) => p.woke !== undefined && (p.flash ?? 1) > 1 && performance.now() / 1000 - (strikes.get(at) ?? -9) > 2.5
  /** How brightly the flower a bolt struck shines, so many seconds after: with the bolt it shows, goes and shows once more. */
  const struck = (age: number) => (age < 0.14 ? 1 : age < 0.22 ? 0 : Math.max(0, 1 - (age - 0.22) / 0.4))
  /** Each family's colour, for the light of its power. */
  const POWER_COLOR: Record<FamilyId, string> = {
    daisy: '#ffe680', tulip: '#ff9ab8', rose: '#ff7aa0', lily: '#bfe8ff', bell: '#d8c4ff', iris: '#fff6c0', orchid: '#ffb0f0',
  }
  /** How long each power shows, in seconds. */
  /** The colour of each bell's notes, and a colour made lighter by a share. */
  const BELL_NOTES: Partial<Record<SpeciesId, string>> = { snowdrop: '#d0e6ff', bluebell: '#8ab8ff', foxglove: '#ff8ad4', 'crown-imperial': '#ffb03a' }
  /** What flies off a flower as its season turns. */
  const TURNS = [['#ff9ac8', '#ffe0ec'], ['#ffe680', '#fff4b0'], ['#e8882c', '#c8402a'], ['#ffffff', '#c8e4f8']]
  const mixed = (hex: string, share: number) =>
    `rgb(${[1, 3, 5].map((k) => Math.round(parseInt(hex.slice(k, k + 2), 16) * (1 - share) + 255 * share)).join(',')})`
  const POWER_SHOWS: Record<FamilyId, number> = { daisy: 0.9, tulip: 1.2, rose: 1.3, lily: 1.1, bell: 1.7, iris: 1.4, orchid: 1.2 }
  /** How far out a daisy's ring has faded to nothing: a little past the last flowers it wakes. */
  const ringEnd = (reach: number) => Math.sqrt(RING_OUT[reach - 1]) + 0.9
  /** How long a power shows: light for as long as it runs, and a while after. */
  const showsFor = (n: { family: FamilyId; reach?: number; waters?: number[][]; paths?: { path: number[]; t0: number }[] }) =>
    n.paths ? Math.max(...n.paths.map((p) => p.t0 + p.path.length)) / BEAM_SPEED + 0.6
    : n.family === 'rose' && n.reach ? Math.min(n.reach, 9) / PETAL_SPEED + 0.8
    : n.family === 'daisy' && n.reach ? ringEnd(n.reach) / SUN_SPEED
    : n.waters ? Math.max(...n.waters.map((w) => w.length)) / STREAM_SPEED + 1.8
    : n.reach ? (n.reach + 1) / BEAM_SPEED + 0.6 : POWER_SHOWS[n.family]
  /**
   * How bright a power's light is where it wakes a flower that hard: the nearest brightest, fading further off, and
   * faster than the wake, so a garden full of powers stays clear.
   */
  const shine = (f: FamilyId, k: number) => Math.min(1, falloff(f, k) / falloff(f, 1)) ** 2

  /** New flowers on their way from their bud to their patch. */
  let flights: { from: number; at: number; t: number; over?: SpeciesId; held?: boolean }[] = []
  /** When a flower last threw off a seed, by patch. */
  const shakes = new Map<number, number>()

  /** The shimmer's colours, those of the northern lights. */
  const HUES = ['#7affb8', '#5af0e0', '#5ac0ff', '#9a90ff', '#d88aff', '#ff9ad0']
  /** Sparks going off: the puffs each leaps along, the seconds since, and what it caught. */
  let sparks: { path: { x: number; y: number }[]; t: number; pollen: number; seed: number; word?: (typeof words)[number] }[] = []
  /** The light on the bee that calls: how far it has come up, how dark it is round it, and where and whose it was last. */
  const lamp = { on: 0, dark: 0, x: 0, y: 0, orchid: false }
  /** A carpenter bee's hum running out: a small ring for a click, and the great one over the whole garden at the end. */
  let hums: { x: number; y: number; t: number; great: boolean }[] = []
  /** The flowers an orchid bee has set off, and the seconds since. */
  let family: { kin: number[]; t: number } | null = null
  /** Flowers of an orchid bee's bouquet clicked in their turn, and the seconds since; and how long ago it ended, all of it or not. */
  let picks: { at: number; t: number; gold?: boolean }[] = []
  const GOLD = { light: '#ffd84a', pale: '#fffbe0' }
  const VIOLET = { light: '#e88af4', pale: '#ffe8ff' }
  /** Seconds lightning takes from one puff to the next. */
  const LEAP = 0.07
  /** Dandelion clocks blown apart, each with the seconds since. */
  let blossoms: { x: number; y: number; far: number; t: number }[] = []
  /** Spring sweeping over the garden, and the wildflowers it leaves standing for a moment. */
  let springs: Spring[] = []
  /** The scales off the butterflies' wings. */
  let scales: Scale[] = []
  /** The shimmer's end: what still shone, flying home to the hive, each with how far it has come. */
  let homing: { x: number; y: number; t: number; hue: number }[] = []
  /** Nothing is drawn on the weather layer. */
  let skyClear = true

  const px = (n: number) => EDGE + (n - lo) * PATCH
  const middle = (at: number) => {
    const [r, c] = rowCol(at)
    return { x: px(c + 0.5), y: px(r + 0.5) }
  }

  function scatter(x: number, y: number, color: string, many: number) {
    for (let k = 0; k < many; k++) bits.push({ x, y, vx: (Math.random() - 0.5) * 240, vy: -Math.random() * 190, life: 0.5 + Math.random() * 0.4, color, size: Math.random() < 0.5 ? 3 : 6 })
  }

  // --- The mouse ---

  /** Whether the cursor is over the garden itself, and not over a panel above it. */
  let onField = false
  /** Whether its ring shows: beside the garden too, as far as it reaches in, but not over a menu above the garden. */
  let near = false
  function point(e: PointerEvent) {
    const box = canvas.getBoundingClientRect()
    mouse = { x: ((e.clientX - box.left) * SIZE) / box.width, y: ((e.clientY - box.top) * SIZE) / box.height }
    onField = e.target === canvas
    near = !intro.scene && (onField || mouse.x < 0 || mouse.y < 0 || mouse.x > SIZE || mouse.y > SIZE)
    const [c, r] = [Math.floor(spot().x), Math.floor(spot().y)]
    const at = r >= 0 && c >= 0 && r < SIDE && c < SIDE ? r * SIDE + c : -1
    const over = isOpen(game, at) ? at : -1
    if (ui.hover !== over && !intro.scene) ui.hover = over
  }
  const spot = () => ({ x: (mouse.x - EDGE) / PATCH + lo, y: (mouse.y - EDGE) / PATCH + lo })

  /** What the hand caught by itself since its last number. */
  let swept = { pollen: 0, gold: false }
  function caughtWord(pollen: number, gold: boolean) {
    const inside = (n: number) => Math.max(EDGE, Math.min(SIZE - EDGE, n))
    words.push({ text: `+${formatNumber(pollen)}`, x: inside(mouse.x), y: inside(mouse.y) - 16, life: 1, size: gold ? 34 : 24, color: gold ? '#ffd02a' : '#fff2b0' })
  }
  /** Catch all pollen within reach of the cursor, at a click or as it passes by itself: what was caught. */
  function catchAt(x: number, y: number, byItself = false) {
    const { pollen, caught, dropped } = sweep(game, x, y, Math.random, news)
    if (caught.length || dropped.length) {
      const gold = dropped.length > 0 || caught.some((p) => p.kind === 'golden')
      for (const d of dropped) scatter(px(d.x), px(d.y), GOLD.light, 12)
      for (const p of caught) scatter(px(p.x), px(p.y), p.shines ? HUES[p.id % HUES.length] : p.kind === 'golden' ? '#ffc21a' : p.kind === 'silver' ? '#e8f0ff' : PUFF_HUES[p.hue ?? 0][1], p.kind === 'golden' || p.kind === 'silver' ? 14 : 5)
      // A hand that catches by itself never stops: one number for all of it, now and then.
      if (byItself) swept = { pollen: swept.pollen + pollen, gold: swept.gold || gold }
      else caughtWord(pollen, gold)
      chime(gold ? 'gold' : caught.some((p) => p.kind === 'silver') ? 'gold' : 'catch')
      refresh()
    }
    return caught
  }

  /** A click just beside the garden catches what its ring still reaches in there. */
  function beside(e: PointerEvent) {
    point(e)
    if (near && !onField && !e.button && !ui.paused && !(e.target as Element).closest?.('button, .panel')) catchAt(spot().x, spot().y)
  }

  function down(e: PointerEvent) {
    if (e.button) return
    point(e)
    const at = ui.hover
    const { x, y } = spot()
    if (ui.paused) return
    // A seed circling the hive plants itself.
    if (game.seed && Math.hypot(game.seed.x - x, game.seed.y - y) < 0.7 && plantFirst(game, news)) {
      chime('plant')
      return refresh()
    }
    // A night bee, or the bee that calls, comes before the pollen round it.
    if (catchNight(game, x, y, news) || answer(game, x, y, Math.random, news)) return refresh()
    // A bumblebee sitting on a flower buzzes at a click, and shakes its pollen out.
    if (buzz(game, x, y, Math.random, news)) return refresh()
    const caught = catchAt(x, y)
    // The hive, once the queen lives in it, opens her panel.
    const patch = Math.floor(y) * SIDE + Math.floor(x)
    if (patch === HIVE && queenOf(game)) {
      ui.selected = HIVE
      return refresh()
    }
    const opened = at >= 0 && openBud(game, at, news)
    if (opened) {
      if (game.unseen.length) ui.leaping = true
      refresh()
    }
    // A flower is picked whatever else the click does; a click beside them lets go of it, unless it caught something.
    // Off the meadow, the click goes to the queen.
    if (game.plots[at] || !caught.length) ui.selected = at < 0 && queenOf(game) ? HIVE : at
    refresh()
  }

  // --- Drawing ---

  onMount(() => {
    const ctx = canvas.getContext('2d')!
    const pen = paper.getContext('2d')!
    const weatherPen = sky.getContext('2d')!
    let size = 0
    let dot = 0
    /** The garden's middle on the page. */
    let center = { x: 0, y: 0 }
    /** The garden has grown: the view moves away from it, garden and meadow together, from how it was shown before. */
    function zoomOut(times: number, from: { x: number; y: number }) {
      const meadow = document.querySelector<HTMLElement>('.meadow canvas')
      const steps = [{ transform: `translate(${from.x - center.x}px, ${from.y - center.y}px) scale(${times})` }, { transform: 'none' }]
      if (meadow) meadow.style.transformOrigin = `${center.x}px ${center.y}px`
      for (const x of [stage, meadow]) x?.animate(steps, { duration: 1600, easing: 'cubic-bezier(0.5, 0, 0.2, 1)' })
    }
    /** Fit the canvas: one art pixel is a whole number of screen pixels, the same as in the meadow, and on its grid. */
    function fit() {
      const art = across * PATCH_ART + 2 * EDGE_ART
      const room = Math.min(holder.parentElement!.clientWidth, Math.max(420, innerHeight - 130))
      let want = dotFor(wide)
      while (want > 1 && art * want > room) want--
      const box = holder.parentElement!.getBoundingClientRect()
      const left = box.left + scrollX + (box.width - art * want) / 2
      const top = box.top + scrollY
      holder.style.left = `${Math.round(left / want) * want - box.left - scrollX}px`
      holder.style.top = `${Math.ceil(top / want) * want - top}px`
      if (size === SIZE && dot === want) return
      const before = dot && { dot, at: center }
      size = SIZE
      dot = want
      holder.style.width = holder.style.height = `${art * want}px`
      canvas.width = canvas.height = art
      paper.width = paper.height = art * want
      pen.textAlign = 'center'
      const now = holder.getBoundingClientRect()
      center = { x: now.left + scrollX + now.width / 2, y: now.top + scrollY + now.height / 2 }
      // The meadow follows at once, so that both move as one.
      flushSync(() => (pixel.dot = want))
      if (before && before.dot > want && !still) zoomOut(before.dot / want, before.at)
    }
    fit()
    /** Moves all that stamps and fills sideways, in units: an earthquake's shake. */
    let aside = 0

    /** A filled box on whole art pixels, on a canvas. */
    const rect = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) =>
      c.fillRect(Math.round(x * ratio), Math.round(y * ratio), Math.max(1, Math.round(w * ratio)), Math.max(1, Math.round(h * ratio)))
    /** A filled box on whole art pixels in the garden. */
    const fill = (x: number, y: number, w: number, h: number) => rect(ctx, x + aside, y, w, h)
    /**
     * How far a catch reaches, round the cursor: a ring of pixels, dashed and turning slowly, warmer and brighter
     * once the cursor catches by itself. It thins out over the garden's rim, and fades once the cursor is gone.
     */
    let ringShows = 0
    function reachRing(t: number, dt: number) {
      ringShows = Math.max(0, Math.min(1, ringShows + (near ? 6 : -1.8) * dt))
      if (!ringShows || ui.paused || !rank(game, 'reach')) return
      const radius = handReach(game) * PATCH
      const dots = Math.max(16, Math.round((2 * Math.PI * radius) / ART))
      const brush = brushes(game)
      const spots: [number, number, number][] = []
      for (let k = 0; k < dots; k += 1) {
        if (k % 4 === 3) continue
        const a = (k / dots) * 2 * Math.PI + t * 0.4
        const [x, y] = [mouse.x + Math.cos(a) * radius, mouse.y + Math.sin(a) * radius]
        const shows = ringShows * Math.min(1, Math.min(x, y, SIZE - x, SIZE - y) / (1.4 * EDGE))
        if (shows > 0) spots.push([Math.round(x / ART) * ART, Math.round(y / ART) * ART, shows])
      }
      // A dark pixel under each, so the ring reads on flowers and grass alike.
      ctx.fillStyle = '#2b1d14'
      for (const [x, y, shows] of spots) {
        ctx.globalAlpha = 0.45 * shows
        fill(x, y + ART, ART, ART)
      }
      ctx.fillStyle = brush ? '#ffd84a' : '#fff6dc'
      for (const [x, y, shows] of spots) {
        ctx.globalAlpha = 0.95 * shows
        fill(x, y, ART, ART)
      }
      ctx.globalAlpha = 1
    }
    /** A sprite round a point, each of its pixels one art pixel. */
    const stamp = (img: HTMLCanvasElement, x: number, y: number, flip = false) => {
      const [left, top] = [Math.round((x + aside) * ratio - img.width / 2), Math.round(y * ratio - img.height / 2)]
      if (flip) ctx.setTransform(-1, 0, 0, 1, left + img.width, top)
      else ctx.setTransform(1, 0, 0, 1, left, top)
      ctx.drawImage(img, 0, 0)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
    }
    /** A flower bent over by some art pixels at its top, its foot staying where it stands. */
    const stampBent = (img: HTMLCanvasElement, x: number, y: number, bend: number) => {
      const [left, top] = [Math.round((x + aside) * ratio - img.width / 2), Math.round(y * ratio - img.height / 2)]
      for (let j = 0; j < img.height; j++) ctx.drawImage(img, 0, j, img.width, 1, left + Math.round(bend * (1 - j / img.height)), top + j, img.width, 1)
    }
    /** A small note with a dark edge, an art pixel a pixel. */
    const note = (x: number, y: number, color: string) => {
      const [cx, cy] = [Math.round((x + aside) * ratio), Math.round(y * ratio)]
      const dots = [[2, 0], [2, 1], [3, 1], [2, 2], [4, 2], [2, 3], [1, 4], [2, 4], [0, 5], [1, 5], [2, 5], [0, 6], [1, 6]]
      ctx.fillStyle = '#2b1d14'
      for (const [a, b] of dots) {
        ctx.fillRect(cx + a - 1, cy + b, 3, 1)
        ctx.fillRect(cx + a, cy + b - 1, 1, 3)
      }
      ctx.fillStyle = color
      for (const [a, b] of dots) ctx.fillRect(cx + a, cy + b, 1, 1)
    }
    /** A four-pointed twinkle: a pixel with four arms, or for a small one just the pixel. */
    const twinkle = (x: number, y: number, s: number, color: string) => {
      ctx.fillStyle = color
      const [cx, cy] = [Math.round((x + aside) * ratio), Math.round(y * ratio)]
      ctx.fillRect(cx, cy, 1, 1)
      if (s < 4) return
      ctx.fillRect(cx - 1, cy, 3, 1)
      ctx.fillRect(cx, cy - 1, 1, 3)
    }
    /** What special pollen sets off, above the garden: spring's petals, butterflies, dandelions and leaping lightning. */
    function setLoose(t: number, dt: number, put: (x: number, y: number, w: number, h: number) => void, sx: (u: number) => number, sy: (u: number) => number) {
      if (!still) for (const w of springs) crest(weatherPen, w, WAVE_SPEED, (x, y) => [sx(px(x)), sy(px(y))], put)
      // Butterflies, out of butterfly pollen, and the glitter off their wings.
      for (const c of game.comets ?? []) if (c.left > 0) shed(scales, c.x, c.y, c.id % 2, dt)
      scales = glitter(weatherPen, scales, dt, (x, y) => [sx(px(x)), sy(px(y))], put)
      for (const c of game.comets ?? []) butterfly(weatherPen, sx(px(c.x)), sy(px(c.y)), c.id % 2, t + c.id, cometBurns(c), put)
      // Fertile pollen: a dandelion clock blown apart, its seeds sailing out as far as it reaches.
      for (const b of blossoms) {
        b.t += dt
        clock(weatherPen, sx(px(b.x)), sy(px(b.y)), b.t, b.far * PATCH_ART, b.x * 31 + b.y * 17, put)
      }
      blossoms = blossoms.filter((b) => b.t < CLOCK_SHOWS)
      // A spark's lightning: from puff to puff, each bursting as it is struck and telling how many times over it pays.
      for (const l of sparks) {
        const before = Math.floor(l.t / LEAP)
        l.t += dt
        const now = Math.min(l.path.length - 1, Math.floor(l.t / LEAP))
        for (let k = before + 1; k <= now; k++) {
          const p = l.path[k]
          leapNote(k)
          scatter(px(p.x), px(p.y), '#bff4ff', 8)
          // One number, climbing along with the lightning.
          words = words.filter((w) => w !== l.word)
          words.push((l.word = { text: `×${k + 1}`, x: px(p.x), y: px(p.y) - 10, life: 0.8, size: 28 + Math.min(14, k * 1.4), color: '#bff4ff' }))
        }
        if (now > before && now === l.path.length - 1) words.push({ text: `+${formatNumber(l.pollen)}`, x: px(l.path[now].x), y: px(l.path[now].y) - 44, life: 1.4, size: 40, color: '#ffffff' })
        for (let k = 1; k < l.path.length; k++) {
          const [a, b] = [l.path[k - 1], l.path[k]]
          const [x0, y0, x1, y1] = [sx(px(a.x)), sy(px(a.y)), sx(px(b.x)), sy(px(b.y))]
          if (k > now) {
            // Not struck yet: it waits, pale.
            weatherPen.globalAlpha = 0.8
            weatherPen.fillStyle = '#fff6c0'
            put(x1 - 1, y1 - 1, 3, 3)
            continue
          }
          const alpha = Math.max(0, 1 - (l.t - k * LEAP) / 0.55)
          if (!alpha) continue
          const far = Math.hypot(x1 - x0, y1 - y0)
          const bends = Math.max(2, Math.round(far / 6))
          const jag = (n: number) => (n === 0 || n === bends ? 0 : (Math.abs((Math.sin(l.seed + k * 37.7 + n * 12.99 + Math.floor(l.t * 16) * 7.1) * 43758.5) % 1) - 0.5) * 8)
          const points = Array.from({ length: bends + 1 }, (_, n) => [x0 + ((x1 - x0) * n) / bends - ((y1 - y0) / (far || 1)) * jag(n), y0 + ((y1 - y0) * n) / bends + ((x1 - x0) / (far || 1)) * jag(n)])
          for (const [colour, w] of [['#3aa8ff', 3], ['#ffffff', 1]] as const) {
            weatherPen.globalAlpha = alpha * (w > 1 ? 0.7 : 1)
            weatherPen.fillStyle = colour
            for (let n = 1; n < points.length; n++) {
              const [[ax, ay], [bx, by]] = [points[n - 1], points[n]]
              const many = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay)))
              for (let j = 0; j < many; j++) put(ax + ((bx - ax) * j) / many - (w - 1) / 2, ay + ((by - ay) * j) / many - (w - 1) / 2, w, w)
            }
          }
        }
      }
      sparks = sparks.filter((l) => l.t < l.path.length * LEAP + 0.6)
    }
    /** The dark a shimmer or a bee's call brings, before it is laid over all the rest. */
    const dark = document.createElement('canvas')
    const darkPen = dark.getContext('2d')!
    /** The dark is made on a sheet of its own, so the holes of light in it, which are cut next, take nothing away from what it covers. */
    function fallDark(alpha: number, wide: number, high: number) {
      if (dark.width !== wide || dark.height !== high) [dark.width, dark.height] = [wide, high]
      darkPen.globalCompositeOperation = 'copy'
      darkPen.globalAlpha = alpha
      darkPen.fillStyle = '#120c34'
      darkPen.fillRect(0, 0, wide, high)
      darkPen.globalCompositeOperation = 'destination-out'
    }
    /** A round of light, or a flat one, in whole pixels. */
    function disc(to: CanvasRenderingContext2D, x: number, y: number, r: number, flat = 1) {
      for (let dy = -Math.floor(r * flat); dy <= r * flat; dy++) {
        const half = Math.round(Math.sqrt(Math.max(0, r * r - (dy / flat) ** 2)))
        to.fillRect(Math.round(x) - half, Math.round(y) + dy, 2 * half + 1, 1)
      }
    }
    /** Dark over all but some pools of light. */
    function darken(alpha: number, pools: { x: number; y: number; r: number }[], wide: number, high: number) {
      if (alpha < 0.01) return
      fallDark(alpha, wide, high)
      darkPen.globalAlpha = 0.36
      for (const p of pools) for (const k of [1.15, 1, 0.85, 0.7, 0.55]) disc(darkPen, p.x, p.y, p.r * k)
      weatherPen.globalAlpha = 1
      weatherPen.drawImage(dark, 0, 0)
    }
    /** A ring of pixels, with gaps. */
    function circle(put: (x: number, y: number, w: number, h: number) => void, x: number, y: number, r: number, w: number) {
      const n = Math.max(12, Math.round(r * 6.3))
      for (let k = 0; k < n; k++) if ((k * 7919) % 10) put(x + Math.cos((k / n) * 2 * Math.PI) * r, y + Math.sin((k / n) * 2 * Math.PI) * r, w, w)
    }
    const diceOf = (k: number, n: number) => (((Math.sin(k * 12.9898 + n * 78.233) * 43758.5453) % 1) + 1) % 1
    /**
     * The light that shows the bee to click. Round a carpenter bee dusk falls, and only she has light; unheard, it lifts
     * again, and from the first click on it stays. On an orchid bee a shaft of light falls. Once clicked, her hum runs
     * out over the garden, or the orchid bee's flowers light up one by one in the dark and go off all at once.
     */
    function spotlight(t: number, dt: number, put: (x: number, y: number, w: number, h: number) => void, sx: (u: number) => number, sy: (u: number) => number, wide: number, high: number) {
      const c = game.call
      const b = game.shimmer > 0 || c?.kind === 'mason' ? undefined : callerOf(game)
      if (c && b) Object.assign(lamp, { x: b.x, y: b.y, orchid: c.kind === 'orchid' })
      const wants = !c || !b ? 0 : c.kind === 'orchid' ? 0.22 : c.hits || c.of - c.t < 3 ? 0.6 : 0.2
      const toward = (v: number, to: number) => v + (to - v) * Math.min(1, dt * 4)
      ;[lamp.on, lamp.dark] = [toward(lamp.on, c && b ? 1 : 0), toward(lamp.dark, wants)]
      const [x, y] = [sx(px(lamp.x)), sy(px(lamp.y))]
      if (lamp.on > 0.02) {
        darken(lamp.dark, [{ x, y, r: 34 + (still ? 0 : Math.sin(t * 2)) }], wide, high)
        const L = lamp.orchid ? VIOLET : GOLD
        if (lamp.orchid) {
          // It leans in from the upper left, dust dancing in it, and lands in a pool.
          const foot = y + 14
          for (let v = 0; v < foot; v++) {
            const mid = x - (foot - v) * 0.42
            for (const [w, a] of [[28, 0.22], [19, 0.28], [10, 0.34]]) {
              weatherPen.globalAlpha = lamp.on * a * (0.55 + (0.45 * v) / foot)
              weatherPen.fillStyle = w > 10 ? L.light : L.pale
              put(mid - w, v, 2 * w, 1)
            }
          }
          weatherPen.fillStyle = L.pale
          for (const [r, a] of [[34, 0.3], [25, 0.36], [16, 0.4]]) {
            weatherPen.globalAlpha = lamp.on * a
            disc(weatherPen, x, y + 12, r, 0.4)
          }
          for (let k = 0; k < 26; k++) {
            const v = ((diceOf(k, 1) + (still ? 0 : t) * (0.03 + 0.05 * diceOf(k, 2))) % 1) * foot
            weatherPen.globalAlpha = lamp.on * (0.5 + 0.5 * Math.sin(t * 3 + k))
            put(x - (foot - v) * 0.42 + (diceOf(k, 3) - 0.5) * 40, v, k % 4 ? 1 : 2, k % 4 ? 1 : 2)
          }
        } else for (let k = 0; k < 14; k++) {
          // Sparks drift off her into the dark.
          const u = still ? 0.4 : (t * 0.35 + k / 14) % 1
          weatherPen.globalAlpha = lamp.on * (1 - u)
          weatherPen.fillStyle = k % 3 ? L.light : L.pale
          const a = k * 2.4 + t * 0.5
          const [qx, qy] = [x + Math.cos(a) * (13 + u * 20), y + Math.sin(a) * (11 + u * 16)]
          put(qx, qy, 1, 1)
          if (u < 0.5 && k % 2) {
            put(qx - 1, qy, 3, 1)
            put(qx, qy - 1, 1, 3)
          }
        }
      }
      // What a carpenter bee has dropped lies over the dark and over all the rest: it hops as it lands, glints, and trails light on its way home.
      const clump = iconPaint('dropPuff')
      for (const d of game.drops ?? []) {
        const away = d.age - d.lies
        const hop = still || d.age > 0.9 ? 0 : Math.abs(Math.sin((d.age / 0.45) * Math.PI)) * (d.age < 0.45 ? 14 : 5)
        const [qx, qy] = [Math.round(sx(px(d.x))), Math.round(sy(px(d.y)) - hop)]
        weatherPen.fillStyle = GOLD.light
        weatherPen.globalAlpha = 0.3
        disc(weatherPen, qx, qy, 7)
        if (away > 0) {
          const [hx, hy] = [sx(px(DOOR.x)) - qx, sy(px(DOOR.y)) - qy]
          const far = Math.hypot(hx, hy) || 1
          for (let k = 1; k < 8; k++) {
            weatherPen.globalAlpha = (1 - k / 8) * Math.min(1, away * 2)
            put(qx - (hx / far) * (3 + k * 3), qy - (hy / far) * (3 + k * 3), k < 4 ? 2 : 1, k < 4 ? 2 : 1)
          }
        }
        weatherPen.globalAlpha = 1
        weatherPen.drawImage(clump, qx - (clump.width >> 1), qy - (clump.height >> 1))
        if (Math.sin(t * 5 + d.lies * 40) > 0.8) {
          weatherPen.fillStyle = '#ffffff'
          put(qx + 1, qy - 4, 5, 1)
          put(qx + 3, qy - 6, 1, 5)
        }
      }
      for (const h of hums) {
        h.t += dt
        const [hx, hy] = [sx(px(h.x)), sy(px(h.y))]
        const far = h.great ? 270 : 42
        for (let k = 0; k < (h.great ? 4 : 1); k++) {
          const r = h.great ? (h.t - k * 0.14) * HUM_SPEED * PATCH_ART : 14 + h.t * 70
          if (r < 0 || r > far) continue
          weatherPen.globalAlpha = (1 - r / far) * (1 - k * 0.18)
          weatherPen.fillStyle = k ? GOLD.light : GOLD.pale
          circle(put, hx, hy, r, h.great ? (k < 2 ? 3 : 2) : 1)
        }
      }
      hums = hums.filter((h) => h.t < (h.great ? 3.4 : 0.5))
      if (family) {
        const since = (family.t += dt)
        const on = Math.min(1, since / 0.3) * Math.max(0, Math.min(1, (KIN_HUSH + 1.5 - since) / 0.7))
        // The last of them is lit well before they go off, however many they are.
        const each = Math.min(0.15, (KIN_HUSH - 0.4) / family.kin.length)
        const heads = family.kin.map((at) => ({ x: sx(middle(at).x), y: sy(middle(at).y) - 3 }))
        darken(0.6 * on, heads.flatMap((p, k) => (since > k * each ? [{ ...p, r: Math.min(20, (since - k * each) * 90) }] : [])), wide, high)
        const gone = since - KIN_HUSH
        heads.forEach((p, k) => {
          if (gone < 0) {
            if (since < k * each) return
            weatherPen.globalAlpha = on
            weatherPen.fillStyle = VIOLET.pale
            return circle(put, p.x, p.y, 15 + (still ? 0 : Math.sin(t * 10 + k)), 1)
          }
          // A ring bursts from it, and petals spring off to all sides.
          weatherPen.globalAlpha = Math.max(0, 1 - gone / 0.5)
          weatherPen.fillStyle = '#ffffff'
          circle(put, p.x, p.y, 4 + gone * 50, 2)
          for (let n = 0; n < 28; n++) {
            const [a, v] = [diceOf(k * 31 + n, 1) * 2 * Math.PI, 30 + 45 * diceOf(k * 31 + n, 2)]
            weatherPen.globalAlpha = Math.max(0, 1 - gone / 1.5)
            weatherPen.fillStyle = [VIOLET.light, VIOLET.pale, GOLD.light][n % 3]
            put(p.x + Math.cos(a) * v * gone, p.y + Math.sin(a) * v * gone + 45 * gone * gone, 2, n % 2 ? 2 : 1)
          }
        })
        if (gone > 1.5) family = null
      }
      // The bouquet: the garden darkens round the numbered flowers, and a ring closes in on the one whose turn it is.
      const bq = game.bouquet
      if (bq) {
        const heads = bq.kin.map((at) => ({ x: sx(middle(at).x), y: sy(middle(at).y) - 3 }))
        darken(0.55, heads.flatMap((p, k) => (k >= bq.next ? [{ ...p, r: 20 }] : [])), wide, high)
        heads.forEach((p, k) => {
          if (k < bq.next) return
          const now = k === bq.next
          weatherPen.globalAlpha = now ? 1 : 0.7
          weatherPen.fillStyle = now ? '#ffffff' : VIOLET.pale
          circle(put, p.x, p.y, 15 + (still || !now ? 0 : Math.sin(t * 10)), 1)
          if (!now) return
          weatherPen.fillStyle = VIOLET.light
          circle(put, p.x, p.y, 16 + 44 * Math.max(0, bq.t / bq.of), 2)
        })
      }
      for (const pk of picks) {
        if ((pk.t += dt) < 0) continue
        const [x, y] = [sx(middle(pk.at).x), sy(middle(pk.at).y) - 3]
        weatherPen.globalAlpha = Math.max(0, 1 - pk.t / 0.5)
        weatherPen.fillStyle = '#ffffff'
        circle(put, x, y, 4 + pk.t * 50, 2)
        for (let n = 0; n < (pk.gold ? 40 : 24); n++) {
          const [a, v] = [diceOf(pk.at * 31 + n, 1) * 2 * Math.PI, 30 + 45 * diceOf(pk.at * 31 + n, 2)]
          weatherPen.globalAlpha = Math.max(0, 1 - pk.t / 1.5)
          weatherPen.fillStyle = [VIOLET.light, VIOLET.pale, GOLD.light][n % 3]
          put(x + Math.cos(a) * v * pk.t, y + Math.sin(a) * v * pk.t + 45 * pk.t * pk.t, 2, n % 2 ? 2 : 1)
        }
      }
      picks = picks.filter((pk) => pk.t < 1.5)
      weatherPen.globalAlpha = 1
    }
    /**
     * The shimmer, last of all on the weather's layer: its dark falls over everything, and only its own light glows through the night it brings. A shimmering puff waiting to be
     * caught darkens all but the light round itself, and sheds glitter on its way. Caught, it flings a thread of light
     * to every flower, northern lights open over the garden behind them, and at the end all that shines flies home.
     */
    function glimmers(t: number, dt: number, put: (x: number, y: number, w: number, h: number) => void, sx: (u: number) => number, sy: (u: number) => number, wide: number, high: number) {
      const hue = (k: number) => HUES[((Math.floor(k) % HUES.length) + HUES.length) % HUES.length]
      const ring = game.ring
      const lone = game.puffs.filter((p) => p.kind === 'shimmer')
      const night = Math.max(0.5 * dusk, 0.68 * gloom)
      if (night) {
        fallDark(night, wide, high)
        // The light round the puff, in steps out into the dark.
        for (const p of lone) {
          const [x, y] = [Math.round(sx(px(p.x))), Math.round(sy(px(p.y)))]
          for (const far of [30, 24, 18, 12]) {
            const r = far + (still ? 0 : Math.round(Math.sin(t * 2 + far)))
            darkPen.globalAlpha = 0.14 * shimmerShows(p)
            for (let dy = -r; dy <= r; dy++) {
              const half = Math.round(Math.sqrt(r * r - dy * dy))
              darkPen.fillRect(x - half, y + dy, 2 * half + 1, 1)
            }
          }
        }
        weatherPen.globalAlpha = 1
        weatherPen.drawImage(dark, 0, 0)
      }
      if (dusk) {
        // Northern lights: curtains hanging in folds over the garden, opening to both sides from where the puff was caught.
        const [top, tall] = [sy(px(lo)), across * PATCH * ratio]
        const from = ring ? sx(px(ring.x)) : 0
        const open = ring ? ring.t * RING_SPEED * PATCH * ratio : Infinity
        const slow = still ? 0 : t
        for (let band = 0; band < 3; band++) {
          for (let x = 0; x < wide; x += 2) {
            const edge = Math.min(1, (open - Math.abs(x - from)) / 24)
            if (edge <= 0) continue
            const u = x * 0.02 + band * 2.1
            const foot = top + tall * (0.36 + band * 0.27) + Math.sin(u + slow * 0.7) * 12 + Math.sin(u * 2.7 - slow * 1.1) * 5
            const height = tall * (0.2 + 0.07 * Math.sin(u * 1.9 + slow * 0.9) + 0.03 * Math.sin(x * 0.9 + slow * 4))
            const glow = dusk * edge * (0.24 + 0.12 * Math.sin(u * 3.1 - slow * 1.6) + 0.08 * Math.sin(x * 0.55 + slow * 2.3))
            if (glow <= 0.02) continue
            for (let k = 0; k < 7; k++) {
              weatherPen.globalAlpha = glow * (k ? 1 - k / 7 : 0.6)
              weatherPen.fillStyle = hue(Math.min(5, k * 0.8 + band * 0.5))
              put(x, foot - ((k + 1) * height) / 7, 2, Math.ceil(height / 7))
            }
          }
        }
      }
      if (ring) {
        // Threads of light fly from where it was caught, each on a bow of its own, and burst on their flower.
        const [x0, y0] = [sx(px(ring.x)), sy(px(ring.y))]
        for (let at = 0; at < SIDE * SIDE; at++) {
          if (!isOpen(game, at) || !game.plots[at]) continue
          const [r, c] = rowCol(at)
          const takes = Math.max(0.12, Math.hypot(c + 0.5 - ring.x, r + 0.5 - ring.y) / RING_SPEED)
          const since = ring.t - takes
          if (since > 0.6) continue
          const own = ((at * 7919) % 97) / 97
          const [x1, y1] = [sx(px(c + 0.5)), sy(px(r + 0.4))]
          weatherPen.fillStyle = hue(at)
          if (since < 0) {
            const bow = (own - 0.5) * 1.3
            const along = (ring.t / takes) ** (0.6 + own * 1.1)
            for (let k = 9; k >= 0; k--) {
              const u = along - k * 0.035
              if (u <= 0) continue
              const side = Math.sin(Math.PI * u) * bow
              weatherPen.globalAlpha = 1 - k / 10
              if (!k) weatherPen.fillStyle = '#ffffff'
              const size = k < 3 ? 2 : 1
              put(x0 + (x1 - x0) * u - (y1 - y0) * side, y0 + (y1 - y0) * u + (x1 - x0) * side, size, size)
            }
          } else {
            const far = 2 + since * 14
            weatherPen.globalAlpha = 1 - since / 0.6
            for (let k = 0; k < 8; k++) put(x1 + Math.cos((k * Math.PI) / 4) * far * (k % 2 ? 0.7 : 1), y1 + Math.sin((k * Math.PI) / 4) * far * (k % 2 ? 0.7 : 1), 1, 1)
            if (since < 0.2) {
              weatherPen.fillStyle = '#ffffff'
              put(x1 - 1, y1 - 1, 3, 3)
            }
          }
        }
      }
      for (const p of game.puffs) {
        if (!p.shines && p.kind !== 'shimmer') continue
        const share = p.shines ? showing(p) : shimmerShows(p)
        if (share <= 0) continue
        const [x, y] = [sx(px(p.x)), sy(px(p.y))]
        if (p.shines) {
          // A little star in its colour of the moment, its heart white.
          weatherPen.globalAlpha = share * Math.max(dusk, 0.2)
          weatherPen.fillStyle = hue(t * 5 + p.sway * 3)
          put(x - 1, y - 2, 3, 5)
          put(x - 2, y - 1, 5, 3)
          weatherPen.fillStyle = '#ffffff'
          put(x, y - 1, 1, 3)
          put(x - 1, y, 3, 1)
          continue
        }
        // The shimmering puff itself, in its own light: glitter sinks from it along the way it came, blinking out.
        const pace = (p.vx || 0.8) * PATCH * ratio
        for (let k = 0; k < 44; k++) {
          const gone = still ? k / 44 : (((t * 0.4 + k * 0.618) % 1) + 1) % 1
          const own = ((k * 7919) % 101) / 101
          if (!still && Math.sin(t * 9 + k * 2.3) < gone * 1.6 - 1) continue
          weatherPen.globalAlpha = share * (1 - gone)
          weatherPen.fillStyle = k % 5 ? hue(k) : '#ffffff'
          const size = gone < 0.3 && k % 3 === 0 ? 2 : 1
          put(x - gone * 2.5 * pace + (own - 0.5) * 8, y + (own - 0.5) * 8 + gone * gone * (6 + own * 16) + Math.sin(gone * 9 + k) * 2, size, size)
        }
        // A pale halo, so it stands out from the flowers behind it.
        for (const [r, alpha] of [[11, 0.16], [8, 0.28], [5, 0.5]]) {
          weatherPen.globalAlpha = share * alpha
          weatherPen.fillStyle = r > 8 ? '#b48aff' : r > 5 ? '#e0b8ff' : '#fff0ff'
          for (let dy = -r; dy <= r; dy++) {
            const half = Math.round(Math.sqrt(r * r - dy * dy))
            put(x - half, y + dy, 2 * half + 1, 1)
          }
        }
        // Four long rays, breathing, and four short ones between them.
        const ray = 16 + Math.round(Math.sin(t * 4) * 3)
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
          for (let k = 5; k < ray; k++) {
            weatherPen.globalAlpha = share * (1 - (k - 5) / (ray - 4))
            weatherPen.fillStyle = k < 8 ? '#ffffff' : hue(2 + k / 4)
            put(x + dx * k, y + dy * k, 1, 1)
          }
        weatherPen.globalAlpha = share * 0.8
        weatherPen.fillStyle = '#e8dcff'
        for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) for (let k = 4; k < 6; k++) put(x + dx * k, y + dy * k, 1, 1)
        weatherPen.globalAlpha = share
        const img = puffPaint(p)
        weatherPen.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height / 2))
      }
      // Home: each in a bow to the hive, a short tail of its colour behind it.
      for (const h of homing) {
        h.t += dt * 1.1
        for (let k = 0; k < 5; k++) {
          const u = h.t - k * 0.035
          if (u <= 0 || u >= 1) continue
          const go = u * u
          weatherPen.globalAlpha = 1 - k / 5
          weatherPen.fillStyle = k ? hue(h.hue) : '#ffffff'
          const size = k < 2 ? 3 : 2
          put(sx(px(h.x) + (px(DOOR.x) - px(h.x)) * go) - 1, sy(px(h.y) + (px(DOOR.y) - px(h.y)) * go - 60 * Math.sin(Math.PI * go)) - 1, size, size)
        }
      }
      homing = homing.filter((h) => h.t < 1.2)
    }
    /** The sunbeam last drawn, and how long it has shone, so it fades in. */
    let sunAt: object | undefined
    let sunFor: number | undefined
    /** How far dusk has fallen for a shimmer, from 0 to 1, and the field's clock when last drawn. */
    let dusk = 0
    /** The same for a shimmering puff on its way over the garden: the dark comes and goes with it. */
    let gloom = 0
    let skiesAt = 0
    const skies = (t: number) => {
      const w = game.weather
      const dt = Math.max(0, Math.min(0.1, t - skiesAt))
      skiesAt = t
      dusk = game.shimmer > 0 ? Math.min(1, dusk + dt / 0.4) : Math.max(0, dusk - dt / 0.9)
      gloom = Math.max(0, gloom - dt / 0.9, ...game.puffs.map((p) => (p.kind === 'shimmer' ? shimmerShows(p) : 0)))
      // The layer keeps the garden's art pixels, lined up with them.
      const [wide, high] = [Math.ceil(innerWidth / dot) + 1, Math.ceil(innerHeight / dot) + 1]
      if (sky.width !== wide || sky.height !== high) {
        ;[sky.width, sky.height] = [wide, high]
        sky.style.width = `${wide * dot}px`
        sky.style.height = `${high * dot}px`
      }
      const clear = !queenOf(game) && !dusk && !gloom && !game.call && !game.drops?.length && lamp.on < 0.02 && !hums.length && !family && !game.bouquet && !picks.length && !homing.length && !sparks.length && !blossoms.length && !springs.length && !scales.length && !game.comets?.length && (!w || (w.rain <= 0 && !w.sun && !bolts.length))
      // A clear sky is left alone: wiping an empty layer the size of the screen would still repaint it.
      if (clear && skyClear) return
      weatherPen.clearRect(0, 0, wide, high)
      skyClear = clear
      if (clear) return
      const box = canvas.getBoundingClientRect()
      // Where the garden is on the layer, in its pixels, and a garden unit there.
      const [gx, gy] = [box.left / dot, box.top / dot]
      const sx = (units: number) => gx + units * ratio
      const sy = (units: number) => gy + units * ratio
      const put = (x: number, y: number, w: number, h: number) => weatherPen.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)))
      // The shimmer comes last, so its dark lies over all the rest.
      setLoose(t, dt, put, sx, sy)
      if (queenOf(game) && !still) drifting(t, put, wide, high, (x, y) => seasonOn((x - gx) / ratio, (y - gy) / ratio))
      if (w) weather(w, t, put, sx, sy, wide, high)
      spotlight(t, dt, put, sx, sy, wide, high)
      glimmers(t, dt, put, sx, sy, wide, high)
      nightBee(t, sx, sy)
      weatherPen.globalAlpha = 1
    }
    /** The season at a point of the garden's units. */
    const seasonOn = (x: number, y: number) => seasonAt((x - EDGE) / PATCH + lo - SIDE / 2, (y - EDGE) / PATCH + lo - SIDE / 2)
    /** A few things in the air of each season: blossom, summer's glints, leaves and snow. */
    function drifting(t: number, put: (x: number, y: number, w: number, h: number) => void, wide: number, high: number, seasonHere: (x: number, y: number) => Season) {
      const dice = (k: number, n: number) => ((Math.sin(k * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1
      for (let k = 0; k < Math.round((wide * high) / 1500); k++) {
        const speed = 10 + 10 * dice(k, 1)
        const fall = (t * speed + dice(k, 2) * (high + 10)) % (high + 10)
        const x = (dice(k, 3) * wide + t * speed * 0.4 + Math.sin(t * (1 + dice(k, 4)) + k) * 5) % wide
        const s = seasonHere(x, fall)
        // Summer has fewer, and they rise and blink.
        if (s === 1 && (k % 2 || Math.sin(t * 2 + k) < 0.2)) continue
        weatherPen.globalAlpha = 0.9
        weatherPen.fillStyle = s === 1 ? '#fff0a0' : '#ffffff'
        if (s === 1) put(x, high - fall, 1, 1)
        else if (s === 3) put(x, fall, k % 4 ? 1 : 2, k % 4 ? 1 : 2)
        else weatherPen.drawImage(driftPaint(s, k), Math.round(x), Math.round(fall))
      }
      weatherPen.globalAlpha = 1
    }
    /** The weather over the whole screen: showers, lightning, and a sunbeam. */
    function weather(w: Weather, t: number, put: (x: number, y: number, w: number, h: number) => void, sx: (u: number) => number, sy: (u: number) => number, wide: number, high: number) {
      if (w.rain > 0) {
        const on = Math.max(0, Math.min(1, w.rain / 1.2, (RAIN_SECONDS - w.rain) / 1.2))
        weatherPen.fillStyle = '#28406a'
        weatherPen.globalAlpha = 0.18 * on
        put(0, 0, wide, high)
        // Drops slanting with the wind, far ones fainter, shorter and slower; each falls to a spot of its own on the
        // ground and splashes there, then comes again somewhere else.
        weatherPen.fillStyle = '#d8eaff'
        const drops = Math.round((wide * high) / 700)
        const rainAt = [sx(0), sy(0)]
        const dice = (k: number, n: number) => ((Math.sin(k * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1
        for (let k = 0; k < drops; k++) {
          const near = k % 3 === 0
          const [speed, long, alpha] = near ? [190, 6, 0.55] : [120, 4, 0.3]
          // A drop's fall: from above the screen to where it lands, the same time for every drop of its depth.
          const lands = high * (0.15 + 0.85 * dice(k, 1))
          const takes = (high + 10) / speed
          const time = t + dice(k, 2) * takes
          const round = Math.floor(time / takes)
          const y = -10 + (time / takes - round) * (high + 10)
          const x = dice(k, round + 3) * (wide + high / 3) - (y + 10) / 3
          // In winter it snows instead: slow flakes, each with a little sway.
          if (seasonOn((x - rainAt[0]) / ratio, (Math.min(y, lands) - rainAt[1]) / ratio) === 3) {
            const fall = (t * (near ? 34 : 22) + dice(k, 4) * (high + 10)) % (high + 10)
            const aside = dice(k, 5) * wide + Math.sin(t * 1.3 + k) * 4
            if (seasonOn((aside - rainAt[0]) / ratio, (fall - rainAt[1]) / ratio) !== 3) continue
            weatherPen.globalAlpha = on * (near ? 0.95 : 0.7)
            weatherPen.fillStyle = '#ffffff'
            put(aside, fall, near ? 2 : 1, near ? 2 : 1)
            weatherPen.fillStyle = '#d8eaff'
            continue
          }
          if (y < lands) {
            weatherPen.globalAlpha = alpha * on
            // A slanting streak: one pixel aside for every three down.
            for (let j = 0; j < long; j++) put(x + (long - j) / 3, y - long + j, 1, 1)
          } else if (y < lands + speed * 0.15) {
            // The splash, for a moment: two specks hopping out to either side.
            weatherPen.globalAlpha = alpha * on * 0.9
            const hop = Math.floor(((y - lands) / (speed * 0.15)) * 3)
            put(x - 1 - hop, lands - hop, 1, 1)
            put(x + 1 + hop, lands - hop, 1, 1)
          }
        }
      }
      // Lightning: a flash over everything, and a jagged bolt slanting down with the rain onto the flower it strikes,
      // flickering out; a branch forks off it partway down.
      const clock = performance.now() / 1000
      bolts = bolts.filter((b) => clock - b.from < BOLT_SHOWS)
      for (const b of bolts) {
        const age = clock - b.from
        if (age < 0.12) {
          weatherPen.globalAlpha = 0.22 * (1 - age / 0.12)
          weatherPen.fillStyle = '#eef4ff'
          put(0, 0, wide, high)
        }
        // It shows, goes, and shows once more before it fades.
        const shown = age < 0.14 ? 1 : age < 0.22 ? 0 : Math.max(0, 1 - (age - 0.22) / (BOLT_SHOWS - 0.22))
        if (!shown) continue
        const { x: mx, y: my } = middle(b.at)
        const [ex, ey] = [sx(mx), sy(my - PATCH * 0.15)]
        const hash = (k: number) => ((Math.sin(b.seed * 91.7 + k * 12.9898) * 43758.5453) % 1 + 1) % 1
        // The zigzag, from the top of the screen down to the flower, a pixel aside for every three down.
        const points: [number, number][] = []
        const steps = Math.max(6, Math.round(ey / 9))
        for (let k = 0; k <= steps; k++) {
          const y = (ey * k) / steps
          const jag = k === 0 || k === steps ? 0 : (hash(k) - 0.5) * 9
          points.push([ex + (ey - y) / 3 + jag, y])
        }
        const fork = Math.floor(steps * (0.35 + hash(99) * 0.3))
        const branch: [number, number][] = [points[fork]]
        for (let k = 1; k <= 4; k++) branch.push([points[fork][0] + k * (hash(50 + k) * 4 + 2) * (hash(98) > 0.5 ? 1 : -1), points[fork][1] + k * 7])
        const zig = (pts: [number, number][], w: number) => {
          for (let k = 1; k < pts.length; k++) {
            const [[x0, y0], [x1, y1]] = [pts[k - 1], pts[k]]
            const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)))
            for (let j = 0; j <= n; j++) put(x0 + ((x1 - x0) * j) / n - w / 2, y0 + ((y1 - y0) * j) / n - w / 2, w, w)
          }
        }
        weatherPen.fillStyle = '#b8ccff'
        weatherPen.globalAlpha = 0.35 * shown
        zig(points, 4)
        zig(branch, 3)
        weatherPen.fillStyle = '#ffffff'
        weatherPen.globalAlpha = shown
        zig(points, 2)
        zig(branch, 1)
        // From the foot of the flower the charge runs off along the ground: thin arcs that crackle, reach out and die away.
        const ground = ey + PATCH * ratio * 0.42
        const flicker = Math.floor(age * 22)
        const reach = PATCH * ratio * (0.35 + 0.6 * Math.min(1, age / 0.2))
        const left = Math.max(0, 1 - age / 0.55)
        for (let arm = 0; arm < 7; arm++) {
          // Now one, now another of them is dark for a moment.
          if (hash(arm * 5 + flicker * 3) < 0.25) continue
          const way = ((arm + hash(arm + 20) * 0.7) / 7) * 2 * Math.PI
          const long = reach * (0.55 + 0.45 * hash(arm + 30))
          const arc: [number, number][] = [[ex, ground]]
          for (let k = 1; k <= 5; k++) {
            const bend = (hash(arm * 11 + k * 7 + flicker) - 0.5) * 6
            const out = (long * k) / 5
            // Seen from above at a slant, so it runs wider than deep.
            arc.push([ex + Math.cos(way) * out - Math.sin(way) * bend, ground + (Math.sin(way) * out + Math.cos(way) * bend) * 0.55])
          }
          weatherPen.fillStyle = arm % 2 ? '#8fc4ff' : '#eaf4ff'
          weatherPen.globalAlpha = left
          zig(arc, 1)
        }
      }
      if (w.sun) {
        // A beam straight down from the top of the screen onto its spot, and a pool of light on the garden round it.
        sunFor = sunFor === undefined || sunAt !== w.sun ? 0 : sunFor + 1 / 60
        sunAt = w.sun
        const on = Math.max(0, Math.min(1, w.sun.t / 0.8, sunFor / 0.5))
        const [cx, cy] = [sx(px(w.sun.x)), sy(px(w.sun.y))]
        const reach = SUN_WIDE * PATCH * ratio
        weatherPen.fillStyle = '#fff2b0'
        /** An oval of light round the spot, `wide` across and lying flat as a pool on the ground; `from` 1 is the lower half only. */
        const oval = (wide: number, from: number) => {
          const high = wide * 0.45
          for (let y = -high * from; y <= high; y += 2) {
            const half = wide * Math.sqrt(Math.max(0, 1 - (y / high) ** 2))
            put(cx - half, cy + y, 2 * half, 2)
          }
        }
        // The pool of light on the ground, wider than the beam and softest at its rim.
        for (const [part, alpha] of [[1.05, 0.08], [0.8, 0.08]]) {
          weatherPen.globalAlpha = alpha * on
          oval(reach * part, 1)
        }
        // The beam slants down from the upper right, as the rain does, a pixel aside for every three down. Each band of it
        // comes down to the spot and rounds off into the pool, so its foot is an oval, not a straight cut; the
        // narrowest, brightest band comes down the middle.
        const aside = (y: number) => (cy - y) / 3
        for (const [part, alpha] of [[0.7, 0.12], [0.45, 0.12], [0.2, 0.17]]) {
          weatherPen.globalAlpha = alpha * on
          for (let y = 0; y < cy; y += 2) put(cx + aside(y) - reach * part, y, 2 * reach * part, 2)
          oval(reach * part, 0)
        }
        weatherPen.globalAlpha = on
        weatherPen.fillStyle = '#fffbe0'
        for (let k = 0; k < 14; k++) {
          const y = ((k * 0.13 + t * 0.4) % 1) * cy
          if (Math.sin(t * 4 + k * 2) > 0.3) put(cx + aside(y) + Math.sin(t * 2 + k * 1.7) * reach * 0.5, y, 1, 1)
        }
      } else sunFor = undefined
    }
    /** A soft pixel glow: stacked boxes, faint at the rim. */
    const glow = (x: number, y: number, size: number, color: string, alpha: number) => {
      ctx.fillStyle = color
      for (const [w, h] of [[1, 0.5], [0.8, 0.8], [0.5, 1]]) {
        ctx.globalAlpha = alpha
        fill(x - (size * w) / 2, y - (size * h) / 2, size * w, size * h)
      }
      ctx.globalAlpha = 1
    }
    /** Letters whose pixels are art pixels too (the font has eight to its height). */
    const write = (text: string, x: number, y: number, size: number, color: string) => {
      const large = Math.max(1, Math.round((size * 1.1) / (8 * dot)))
      pen.font = `${8 * dot * large}px Tiny5`
      pen.lineJoin = 'miter'
      pen.lineWidth = 2 * dot
      pen.strokeStyle = '#2b1d14'
      const [px, py] = [Math.round(x * ratio) * dot, Math.round(y * ratio) * dot]
      pen.strokeText(text, px, py)
      pen.fillStyle = color
      pen.fillText(text, px, py)
    }
    const box = (at: number, color: string) => {
      const { x, y } = middle(at)
      ctx.fillStyle = color
      fill(x - PATCH / 2 + ART, y - PATCH / 2 + ART, PATCH - 2 * ART, PATCH - 2 * ART)
    }

    /** The open patches change seldom: they are drawn once on a layer of their own. */
    const patches = document.createElement('canvas')
    let patchesFor = ''
    function ground() {
      let open = `${canvas.width} `
      for (let at = 0; at < SIDE * SIDE; at++) open += isOpen(game, at) ? 1 : 0
      if (open !== patchesFor) {
        patchesFor = open
        patches.width = patches.height = canvas.width
        const c = patches.getContext('2d')!
        for (let at = 0; at < SIDE * SIDE; at++) {
          if (!isOpen(game, at)) continue
          const { x, y } = middle(at)
          // Each patch: a breath of light, and its four corners.
          c.fillStyle = '#ffffff12'
          rect(c, x - PATCH / 2 + ART, y - PATCH / 2 + ART, PATCH - 2 * ART, PATCH - 2 * ART)
          c.fillStyle = '#ffffff30'
          for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            const [cx, cy] = [x + dx * (PATCH / 2 - ART), y + dy * (PATCH / 2 - ART)]
            rect(c, Math.min(cx, cx - dx * 3 * ART), Math.min(cy, cy - dy * ART), 3 * ART, ART)
            rect(c, Math.min(cx, cx - dx * ART), Math.min(cy, cy - dy * 3 * ART), ART, 3 * ART)
          }
        }
      }
      ctx.drawImage(patches, Math.round(aside * ratio), 0)
      const look = ui.hover >= 0 ? ui.hover : ui.selected
      if (look >= 0) {
        const { x, y } = middle(look)
        const [far, long] = [PATCH / 2 - ART, PATCH - 2 * ART]
        ctx.fillStyle = '#fff6dc'
        fill(x - far, y - far, long, ART)
        fill(x - far, y + far - ART, long, ART)
        fill(x - far, y - far, ART, long)
        fill(x + far - ART, y - far, ART, long)
      }
    }

    /** How far each flower is bent over by the bells' sound, in art pixels: a bell swings as it rings, those it wakes sway. */
    function swings() {
      const bent = new Map<number, number>()
      if (still) return bent
      for (const n of powers) {
        if (n.family !== 'bell') continue
        bent.set(n.from, 4.5 * Math.sin(n.t * 10) * Math.exp(-2.2 * n.t))
        n.woke.forEach((at, k) => {
          const since = n.t - (n.delays?.[k] ?? 0)
          const way = at % SIDE < n.from % SIDE ? -1 : 1
          if (since > 0 && !bent.has(at)) bent.set(at, way * 2.6 * (game.plots[at]?.flash ?? 1) ** 0.5 * Math.sin(since * 11) * Math.exp(-3.5 * since))
        })
      }
      return bent
    }

    /** The grass each flower brings along, behind its stem and before it, painted anew when a blade comes or goes. */
    const tufts = new Map<number, { foot: number; blades: Blade[]; /** A bit for each blade that shows. */ shown: number; back: HTMLCanvasElement; front: HTMLCanvasElement }>()
    function tuftOf(p: Plant | null, at: number) {
      let tuft = tufts.get(at)
      if (!p && !tuft) return
      const foot = p ? footOf(flowerPaint(p.species, p.grown)) : tuft!.foot
      if (tuft?.foot !== foot) {
        const [x, y] = [(at % SIDE) - (SIDE - 1) / 2, Math.floor(at / SIDE) - (SIDE - 1) / 2]
        tuft = { foot, blades: bladesAt(at, x * PATCH_ART, y * PATCH_ART, foot), shown: 0, back: patches, front: patches }
        tufts.set(at, tuft)
      }
      let shown = 0
      const up = (land.roots[at] ?? 0) * tuft.blades.length
      tuft.blades.forEach((b, k) => k < up && land.wake < b.until && (shown |= 1 << k))
      // Where its flower is gone, the grass only withers: no new blade comes up.
      if (!p) shown &= tuft.shown
      if (!shown) {
        tuft.shown = 0
        return
      }
      if (shown !== tuft.shown) {
        const all = tuft.blades.filter((_, k) => shown & (1 << k))
        Object.assign(tuft, { shown, back: grassPaint(all.filter((b) => b.y <= foot)), front: grassPaint(all.filter((b) => b.y > foot)) })
      }
      return tuft
    }

    /** The season each flower stands in, and when it last turned. */
    const turned = new Map<number, { s: Season; at: number }>()
    function flowers(t: number) {
      const bent = swings()
      game.plots.forEach((p, at) => {
        if (at === HIVE) {
          const { x, y } = middle(at)
          stamp(hivePaint(ease(land.wake, 0, 0.75)), x, y - ART)
          if (queenOf(game)) stamp(iconPaint('crown'), x, y - 11 * ART)
        }
        const { x, y } = middle(at)
        const season = seasonAt((at % SIDE) + 0.5 - SIDE / 2, Math.floor(at / SIDE) + 0.75 - SIDE / 2)
        const tuft = at === HIVE ? undefined : tuftOf(p, at)
        if (tuft) stamp(seasoned(tuft.back, season), x, y)
        const before = () => tuft && stamp(seasoned(tuft.front, season), x, y)
        if (!p) return before()
        // A seed on its way here: the flower it takes the place of stands until it lands.
        const coming = flights.find((f) => f.at === at && !f.held)
        if (coming) {
          if (coming.over) stamp(flowerPaint(coming.over, 1), x, y - ART)
          return before()
        }
        // A breath of wind crosses the garden now and then: each head nods one pixel over as it passes, and back.
        const passing = (t * 2 - (at % SIDE) - 0.35 * Math.floor(at / SIDE)) % 16
        const lean = !still && ((passing > 0 && passing < 1.6) || (passing > 2.6 && passing < 3.6)) ? 1 : 0
        // Woken by a power: a warm flash round it that fades, as bright as the wake was strong. Set off by lightning or
        // an orchid's spark it has none: it blazes up itself, below.
        const [flash, shines] = [p.flash ?? 1, 0.7]
        const since = performance.now() / 1000 - (strikes.get(at) ?? -9)
        if (since > 1.5 && p.woke !== undefined && p.woke < shines && flash > 0.05 && flash <= 1)
          glow(x, y - 8, 84, '#fff2b0', 0.32 * flash * (1 - p.woke / shines))
        // It shakes as it throws off another's seed.
        const shaken = t - (shakes.get(at) ?? -9)
        const was = turned.get(at)
        if (was?.s !== season) {
          // Coming from the starting screen, all turn back at once, without a stir.
          const stirs = was && !intro.room
          turned.set(at, { s: season, at: stirs ? t : -9 })
          if (stirs) for (const c of TURNS[season]) scatter(x, y, c, 4)
        }
        const img = seasoned(flowerPaint(p.species, p.grown, lean), season)
        // It hops for joy as spring passes, and as its season turns.
        const hops = !still && (t - turned.get(at)!.at < 0.22 || springs.some((w) => ((since) => since > 0 && since < 0.22)(passed(w, WAVE_SPEED, (at % SIDE) + 0.5, Math.floor(at / SIDE) + 0.5))))
        const bend = bent.get(at) ?? 0
        if (Math.abs(bend) >= 0.5 && shaken >= 0.4 && !hops) stampBent(img, x, y - ART, bend)
        else stamp(img, x + (shaken < 0.4 ? Math.sign(Math.sin(shaken * 50)) * ART : 0), y - (hops ? 3 : 1) * ART)
        before()
        // A bell lights up for a moment as it is struck.
        const rung = powers.find((n) => n.family === 'bell' && n.from === at && n.t < 0.16)
        if (rung) {
          ctx.globalAlpha = 0.75 * (1 - rung.t / 0.16)
          stampBent(whitened(img), x, y - ART, bend)
          ctx.globalAlpha = 1
        }
        const blaze = struck(since)
        if (blaze) {
          ctx.globalAlpha = blaze
          stamp(whitened(img), x, y - ART)
          ctx.globalAlpha = 1
        } else if (sparked(at, p) && p.woke! < 0.6) {
          // Set off by an orchid's spark: it blazes white, turns the orchids' pink, and its own colours come back.
          ctx.globalAlpha = p.woke! < 0.2 ? 1 : 1 - (p.woke! - 0.2) / 0.4
          stamp(whitened(img, p.woke! < 0.1 ? '#ffffff' : POWER_COLOR.orchid), x, y - ART)
          ctx.globalAlpha = 1
        }
        // Pollen dust glitters on a boosted flower.
        if (boostOf(p) > 1) for (let k = 0; k < 3; k++) {
          const beat = (t * 0.7 + k / 3 + at * 0.13) % 1
          if (beat < 0.6) twinkle(x - 24 + ((k * 37 + at * 11 + Math.floor(t * 0.7 + k / 3 + at * 0.13) * 23) % 48), y - 30 + beat * 50, beat < 0.3 ? 4 : 3, '#ffe680')
        }
        bud(p, x + 32, y + 16, t)
      })
    }

    /** A flower's bud beside it: it swells in three stages, and a full one wears the colours of what it holds. */
    function bud(p: Plant, x: number, y: number, t: number) {
      if (!p.bud) {
        const share = p.fill / budSize(game, p)
        if (share >= 0.3) stamp(budPaint(familyOf(p.species), share < 0.65 ? 0 : 1), x, y + (share < 0.65 ? 10 : 6))
        return
      }
      const fresh = isNewBud(game, p)
      const beat = !still && Math.sin(t * 4 + x) > 0
      if (fresh) glow(x, y, beat ? 70 : 62, '#ff5aa0', 0.22)
      glow(x, y, beat ? 50 : 44, fresh ? '#ffd0e8' : '#fff6dc', fresh ? 0.3 : 0.16)
      stamp(budPaint(familyOf(p.bud), 2), x, y - (beat ? ART : 0))
      if (fresh) for (let k = 0; k < 3; k++) twinkle(x + 30 * Math.cos(t * 1.5 + k * 2.1), y + 28 * Math.sin(t * 1.5 + k * 2.1), 4, '#ffffff')
    }

    /** A new flower's seed leaps in a bow from its bud to its patch. */
    function leaps(dt: number, t: number) {
      for (const f of flights) {
        f.t += dt * 1.3
        const [a, b] = [middle(f.from), middle(f.at)]
        const [x, y] = [a.x + (b.x - a.x) * f.t, a.y + (b.y - a.y) * f.t - 70 * Math.sin(Math.PI * Math.min(1, f.t))]
        if (f.t >= 1) {
          scatter(b.x, b.y, '#ffd0e8', f.held ? 8 : 18)
          if (f.over) scatter(b.x, b.y - 14, POWER_COLOR[familyOf(f.over)], 14)
          if (f.held) shakes.set(f.at, t)
        }
        else {
          glow(x, y, 44, '#ffd0e8', 0.3)
          stamp(iconPaint('windSeed'), x, y)
          twinkle(x + 18 * Math.cos(t * 9), y + 18 * Math.sin(t * 9), 4, '#ffffff')
        }
      }
      flights = flights.filter((f) => f.t < 1)
      if (ui.leaping && !flights.length) ui.leaping = false
    }

    /**
     * How much of a drifting thing shows: it fades in and out pixel by pixel near the field's edges, each at a
     * spot of its own (by its `sway`), so no line shows where they come from.
     */
    const showing = (p: { x: number; y: number; sway: number }) => {
      const out = EDGE / PATCH
      const own = ((p.sway * 7) % 1) * 0.6
      const [l, r] = [p.x - lo + out, lo + across - p.x + out]
      const [u, d] = [p.y - lo + out, lo + across - p.y + out]
      // Over the top it fades quickly, gone a third of a patch past the edge.
      return Math.max(0, Math.min(1, (Math.min(l, r) - 0.06 - own) / 0.45, (p.y - lo + 0.33) / 0.25, (d - 0.06) / 0.3))
    }

    /** A bee coming in from the left, out of nothing. */
    const enters = (img: HTMLCanvasElement, x: number) => faded(img, Math.max(0, Math.min(1, (x - lo + 0.5) / 0.4)))

    function air(t: number) {
      const life = LINGER[rank(game, 'linger')]
      // Until the first is caught, every puff glows: it is there to be clicked.
      const first = !game.pollens.length
      for (const p of game.puffs) {
        // A shimmering one is drawn over the dark it brings, in `glimmers`.
        if (p.kind === 'shimmer') continue
        const [x, y] = [px(p.x), px(p.y)]
        const share = Math.min(showing(p), p.age * 3 + (p.by ? 0 : 1), (life - p.age) / 2)
        const img = faded(puffPaint(p), share)
        if (!img) continue
        if (first && share >= 1) {
          glow(x, y, Math.sin(t * 3 + p.sway) > 0 ? 50 : 44, '#ffe680', 0.24)
          glow(x, y, 30, '#fffbe0', 0.3)
        }
        stamp(img, x, y)
        if (first && share >= 1) twinkle(x + 22 * Math.cos(t * 1.8 + p.sway), y + 20 * Math.sin(t * 1.8 + p.sway), 3, '#ffffff')
        if (p.kind === 'golden' && share >= 1 && Math.sin(t * 8 + p.sway) > 0.1) twinkle(x + 12, y - 10, 3, '#fffbe0')
      }
      if (game.seed) {
        const [x, y] = [px(game.seed.x), px(game.seed.y)]
        const img = faded(iconPaint('windSeed'), showing(game.seed))
        if (img) {
          glow(x, y, Math.sin(t * 3) > 0 ? 68 : 62, '#ff5aa0', 0.22)
          glow(x, y, 44, '#ffd0e8', 0.35)
          stamp(img, x, y)
          for (let k = 0; k < 3; k++) twinkle(x + 34 * Math.cos(t * 1.5 + k * 2.1), y + 30 * Math.sin(t * 1.5 + k * 2.1), 4, '#ffffff')
        }
      }
      const nights = game.bees.length - nightHands(game)
      for (const [k, b] of game.bees.entries()) {
        if (b.rest > 0) continue
        const bob = still ? 0 : Math.sin(t * 9 + b.x) * 3
        const img = enters(gathererPaint(k < nights ? 'honeybee' : 'night-bee', b.full > 0), b.x)
        if (img) stamp(img, px(b.x), px(b.y) + bob, b.left)
      }
    }

    /** The bumblebees: up in the air, or sitting on a flower and rocking a pixel now and then as they drink. */
    function pollinators(t: number) {
      game.pollinators.forEach((b, k) => {
        const img = enters(beePaint('bumblebee'), b.x)
        if (b.rest > 0 || !img) return
        const sway = still ? 0 : b.sits > 0 ? (Math.sin(t * 5 + k * 2) > 0.6 ? ART : 0) : Math.sin(t * 7 + k * 2) * 4
        // Buzzing: she trembles from side to side in a warm glow that fades as her buzz runs out.
        const buzzing = b.sits > 0 && (b.buzzing ?? 0) > 0
        const shiver = buzzing ? (Math.floor(t * 40) % 2 ? ART : -ART) : 0
        if (buzzing) glow(px(b.x), px(b.y), 44, '#ffd84a', 0.4 * (b.buzzing! / BUZZ_WINDOW))
        stamp(img, px(b.x) + shiver, px(b.y) + sway, b.left)
      })
    }

    /** The queen on a flight: big and golden, sparks falling in her wake. */
    function queenFlying(t: number) {
      const q = queenOf(game)
      const f = q?.flight
      if (!f) return
      const [x, y] = [px(f.x), px(f.y) + (still ? 0 : Math.sin(t * 6) * 4)]
      // Sparks in her wake, scattered anew nine times a second by the field's clock, so a pause holds them.
      const beat = Math.floor(t * 9)
      const scattered = (k: number, n: number) => (Math.sin(beat * 12.9898 + k * 78.233 + n * 37.719) * 43758.5453) % 1
      for (let k = 0; k < 9; k++) {
        const at = queenAt(Math.max(f.from ?? 0, f.t - 0.08 - k * 0.06), wide)
        if ((k + beat) % 2) twinkle(px(SIDE / 2 + at.x) + scattered(k, 0) * 26, px(SIDE / 2 + at.y) + scattered(k, 1) * 30, 4, k % 3 ? '#ffe680' : '#ffffff')
      }
      // A golden edge all round her, so she stands out from her swarm.
      const [img, edge] = [enters(iconPaint('queen'), f.x), enters(whitened(iconPaint('queen'), '#ffd84a'), f.x)]
      if (!img || !edge) return
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) stamp(edge, x + dx * ART, y + dy * ART, f.left)
      stamp(img, x, y, f.left)
    }

    /** A pixel ring round a point, of which only a share still shows, running out clockwise from the top. */
    function clockRing(pen: CanvasRenderingContext2D, cx: number, cy: number, r: number, share: number, color: string) {
      const dots = Math.round(2 * Math.PI * r)
      for (const [low, c] of [[1, '#2b1d14'], [0, color]] as const) {
        pen.fillStyle = c
        for (let k = 0; k < dots * share; k++) {
          if (k % 4 === 3) continue
          const a = -Math.PI / 2 - (k / dots) * 2 * Math.PI
          pen.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r) + low, 1, 1)
        }
      }
    }
    /**
     * The bee that calls: it holds still, bright round its edge, hopping now and then, sparks circling it, and a ring
     * of pixels round it runs out with the time it waits.
     */
    function calling(t: number) {
      const c = game.call
      const b = callerOf(game)
      if (!c || !b || game.shimmer > 0) return
      const img = beePaint(c.kind === 'carpenter' ? 'carpenter-bee' : c.kind === 'orchid' ? 'orchid-bee' : 'mason-bee')
      const buzzes = c.kind === 'carpenter'
      const hop = still || buzzes ? 0 : Math.max(0, Math.sin(t * 7)) * 6
      // A carpenter bee's hum shakes her, the faster the more she has been clicked.
      const [x, y] = [px(b.x) + (buzzes && !still && Math.sin(t * (30 + (c.hits ?? 0) * 2)) > 0 ? ART : 0), px(b.y) - hop]
      const color = buzzes ? GOLD.light : c.kind === 'orchid' ? '#f0a0ff' : '#9ad0ff'
      // What it has brought hangs below it.
      const has = 'holds' in b && b.holds ? iconPaint(`${b.holds}Puff`) : null
      if (buzzes) glow(x, y, 48 + (c.hits ?? 0) * 1.4, GOLD.light, 0.4)
      const edge = whitened(img, Math.sin(t * 6) > 0 ? '#fffbe0' : color)
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) stamp(edge, x + dx * ART, y + dy * ART, b.left)
      stamp(img, x, y, b.left)
      if (has) stamp(has, x, y + (img.height / 2 + has.height / 2 - 2) * ART)
      clockRing(ctx, Math.round(px(b.x) * ratio), Math.round((px(b.y) + (has ? 4 * ART : 0)) * ratio), has ? 17 : 14, c.t / c.of, color)
      for (let k = 0; k < 4; k++) if ((k + Math.floor(t * 5)) % 3) twinkle(px(b.x) + 78 * Math.cos(t * 1.6 + k * 1.57), px(b.y) + 78 * Math.sin(t * 1.6 + k * 1.57), 4, k % 2 ? color : '#fffbe0')
      if (c.hits) write(`${c.hits}`, px(b.x), px(b.y) - 66, 30 + Math.min(CHASE_FULL, c.hits) * 0.5, '#ffe680')
    }
    /** The numbers over an orchid bee's bouquet: the one whose turn it is large and white. */
    function bouquetMarks() {
      const bq = game.bouquet
      if (!bq) return
      bq.kin.forEach((at, k) => {
        if (k < bq.next) return
        const m = middle(at)
        write(`${k + 1}`, m.x, m.y - 46, k === bq.next ? 54 : 44, k === bq.next ? '#ffffff' : '#e8a8f8')
      })
    }
    /** Orchid and mason bees about their work, and emerald bees, a trail of green glints behind them. */
    function wanderers(t: number) {
      const called = game.call ? callerOf(game) : undefined
      const go = (kind: BeeId, b: { x: number; y: number; left: boolean }, k: number, sits = false) => {
        const img = enters(beePaint(kind), b.x)
        if (b !== called && img) stamp(img, px(b.x), px(b.y) + (still ? 0 : sits ? (Math.sin(t * 4 + k) > 0.6 ? ART : 0) : Math.sin(t * 8 + k * 2) * 4), b.left)
      }
      game.orchids.forEach((b, k) => go('orchid-bee', b, k, b.at >= 0 && b.sits < 1.2))
      game.masons.forEach((b, k) => go('mason-bee', b, k + 5))
      game.emeralds.forEach((b, k) => {
        for (let n = 1; n < 6; n++) if ((n + Math.floor(t * 7)) % 2) twinkle(px(b.x) - Math.cos(b.way) * (18 + n * 11), px(b.y) - Math.sin(b.way) * (18 + n * 11) + Math.sin(t * 5 + n * 2) * 4, n < 3 ? 4 : 3, n % 2 ? '#5cf0a0' : '#d8ffe4')
        go('emerald-bee', { x: b.x, y: b.y, left: Math.cos(b.way) < 0 }, k + 9)
      })
    }
    /** The night bee that shows, over the shimmer's dark: two bright eyes first, then all of it, fading as its time runs out. */
    function nightBee(t: number, sx: (u: number) => number, sy: (u: number) => number) {
      const b = game.night?.bee
      if (!b) return
      const [x, y] = [Math.round(sx(px(b.x))), Math.round(sy(px(b.y)) + (still ? 0 : Math.sin(t * 9) * 1.5))]
      const left = 1 - b.age / b.life
      const all = beePaint('night-bee')
      const draw = (img: HTMLCanvasElement | null, dx = 0, dy = 0) => {
        if (!img) return
        const [l, u] = [x - Math.floor(img.width / 2) + dx, y - Math.floor(img.height / 2) + dy]
        if (b.vx < 0) {
          weatherPen.setTransform(-1, 0, 0, 1, l + img.width, u)
          weatherPen.drawImage(img, 0, 0)
          weatherPen.setTransform(1, 0, 0, 1, 0, 0)
        } else weatherPen.drawImage(img, l, u)
      }
      weatherPen.globalAlpha = 1
      const share = Math.min(1, 0.35 + b.age / 0.12, 0.3 + left * 3)
      const edge = faded(whitened(all, '#efe6ff'), share)
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) draw(edge, dx, dy)
      draw(faded(all, share))
      clockRing(weatherPen, x, y, 14, left, left < 0.35 ? '#ff8ab0' : '#ffe680')
    }

    /** The swarm that streams after the queen: each bee keeps its place along her way, and weaves about it. */
    function swarm(t: number) {
      const f = queenOf(game)?.flight
      if (!f) return
      const own = (k: number, n: number) => ((Math.sin(k * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1
      const img = gathererPaint('honeybee', true)
      for (let k = SWARM; k > 0; k--) {
        const late = 0.5 + (k / SWARM) * SWARM_LONG
        if (late > f.t - (f.from ?? 0)) continue
        const [at, before] = [queenAt(f.t - late, wide), queenAt(f.t - late - 0.05, wide)]
        const loose = still ? 0 : 0.12 + Math.min(0.26, k * 0.012)
        const x = SIDE / 2 + at.x + Math.sin(t * (2 + own(k, 1) * 3) + k) * loose
        const y = SIDE / 2 + at.y + Math.cos(t * (2 + own(k, 2) * 3) + k * 2) * loose * 0.7
        const bee = enters(img, x)
        if (bee) stamp(bee, px(x), px(y), at.x < before.x)
      }
    }

    /** The carpenter bees: in the air on their way, and trembling in a glow as one lets go of her great hum. */
    function scouts(t: number) {
      game.scouts.forEach((b, k) => {
        if (b.doing === 'home' || b.doing === 'away' || b.doing === 'call') return
        const [x, y] = [px(b.x), px(b.y)]
        const great = b.doing === 'buzz'
        const share = great ? 1 : showing({ x: b.x, y: b.y, sway: k * 0.13 })
        const img = faded(beePaint('carpenter-bee'), share)
        if (!img) return
        if (great) glow(x, y, 90 * Math.max(0, 1 - (b.circled ?? 0) / HUM_SECONDS), GOLD.light, 0.4)
        const sway = still ? 0 : Math.sin(t * 11 + k * 3) * 3
        stamp(img, x + (great && !still && Math.sin(t * 80) > 0 ? ART : 0), y + sway, b.left)
      })
    }

    /** A line of art pixels from one point to another, in units, `w` pixels thick. */
    /**
     * Fill a box, thinning out in dithered pixels across the edge round the garden, as the pollen does, so light that
     * runs on past the garden fades away rather than stopping hard at the edge of the field.
     */
    function edgeFill(x: number, y: number, w: number, h: number) {
      if (x >= EDGE && y >= EDGE && x + w <= SIZE - EDGE && y + h <= SIZE - EDGE) return fill(x, y, w, h)
      const most = Math.round(SIZE / ART)
      const [x0, y0] = [Math.max(0, Math.round(x / ART)), Math.max(0, Math.round(y / ART))]
      const [x1, y1] = [Math.min(most, Math.round((x + w) / ART)), Math.min(most, Math.round((y + h) / ART))]
      for (let py = y0; py < y1; py++)
        for (let qx = x0; qx < x1; qx++) {
          const d = Math.min(qx + 0.5, py + 0.5, most - qx - 0.5, most - py - 0.5) * ART
          if (d >= EDGE || DITHER[(py & 3) * 4 + (qx & 3)] < Math.round((d / EDGE) * 16)) fill(qx * ART, py * ART, ART, ART)
        }
    }
    function line(x0: number, y0: number, x1: number, y1: number, w: number) {
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / ART))
      for (let k = 0; k <= n; k++) edgeFill(x0 + ((x1 - x0) * k) / n - (w * ART) / 2, y0 + ((y1 - y0) * k) / n - (w * ART) / 2, w * ART, w * ART)
    }

    /** What a power does to the ground: the patches it woke light up in its colour, and and a lily's streams run over them. */
    function powerGround(dt: number) {
      for (const n of powers) {
        n.t += dt
        const left = 1 - n.t / showsFor(n)
        if (left <= 0) continue
        ctx.fillStyle = POWER_COLOR[n.family]
        // Light wakes a patch only once it has got there.
        const reached = n.delays ? n.woke.filter((_, k) => n.delays![k] <= beamGone(n)) : n.woke
        for (const at of reached) {
          // Water and the daisies' sunlight show by themselves where they have got to; the bells' sound in the flowers.
          if (n.waters || n.family === 'daisy' || n.family === 'bell') continue
          ctx.globalAlpha = 0.3 * left * Math.min(1, (n.times?.[n.woke.indexOf(at)] ?? 1) / falloff(n.family, 1))
          box(at, POWER_COLOR[n.family])
        }
        ctx.globalAlpha = 1
        if (n.from < 0) continue
        if (n.family === 'daisy' && n.reach) sunRing(n.from, n.t, n.reach)
        for (const way of n.waters ?? []) stream(way, n.t, showsFor(n) - n.t)
        ctx.globalAlpha = 1
      }
      powers = powers.filter((n) => n.t < showsFor(n))
    }

    /**
     * A daisy's ring of sunlight, round and drawn pixel by pixel: a bright rim rolling out, and behind it light in
     * rays that thins out pixel by pixel. It never stops: from halfway out it fades as it rolls on, until there is nothing left of it.
     */
    function sunRing(at: number, t: number, reach: number) {
      const end = ringEnd(reach)
      const gone = t * SUN_SPEED
      // Gently at first and gently at last.
      const f = Math.min(1, Math.max(0, (gone / end - 0.4) / 0.6))
      const out = 1 - f * f * (3 - 2 * f)
      const [cx, cy] = [((at % SIDE) + 0.5) * PATCH_ART, (Math.floor(at / SIDE) + 0.5) * PATCH_ART]
      const rim = gone * PATCH_ART
      const strong = out
      const BAND = 18
      const o = px(0)
      for (let y = Math.max(Math.floor(lo * PATCH_ART), Math.floor(cy - rim)); y <= Math.min((lo + across) * PATCH_ART - 1, cy + rim); y++) {
        const dy = y + 0.5 - cy
        const wide = Math.sqrt(Math.max(0, rim * rim - dy * dy))
        const hole = Math.sqrt(Math.max(0, (rim - BAND) ** 2 - dy * dy)) * (rim > BAND ? 1 : 0)
        for (const side of [-1, 1]) for (let d = Math.floor(hole); d <= wide; d++) {
          const x = Math.floor(cx) + (side > 0 ? d : -d - 1)
          if (x < lo * PATCH_ART || x >= (lo + across) * PATCH_ART) continue
          const dx = x + 0.5 - cx
          const behind = rim - Math.sqrt(dx * dx + dy * dy)
          if (behind < 0 || behind > BAND) continue
          const grain = (DITHER[(y & 3) * 4 + (x & 3)] + 0.5) / 16
          if (behind < 3.2) {
            // Its rim thins out pixel by pixel only once it is faint.
            if (grain > out * 2.5) continue
            ctx.globalAlpha = (behind < 1.2 ? 0.95 : 0.8) * strong
            ctx.fillStyle = behind < 1.2 ? '#fffdf0' : '#ffe066'
          } else {
            const ray = 0.5 + 0.5 * Math.sin(Math.atan2(dy, dx) * 16)
            if (grain > (1 - (behind - 3.2) / (BAND - 3.2)) * (0.35 + 0.55 * ray)) continue
            ctx.globalAlpha = 0.55 * strong
            ctx.fillStyle = '#ffd040'
          }
          fill(o + x * ART, o + y * ART, ART, ART)
        }
      }
      ctx.globalAlpha = 1
    }
    /** The art pixels each stream runs over, worked out once: where, how far along its way, and how far from its middle. */
    const beds = new Map<string, { x: number; y: number; along: number; off: number }[]>()
    function bedOf(way: number[]) {
      const key = way.join()
      const known = beds.get(key)
      if (known) return known
      // The patches' middles, the corners rounded off twice, so the water winds and yet crosses every patch.
      let line = way.map((at) => ({ x: (at % SIDE) * PATCH_ART + PATCH_ART / 2, y: Math.floor(at / SIDE) * PATCH_ART + PATCH_ART * 0.62 }))
      for (let round = 0; round < 2; round++)
        line = [line[0], ...line.slice(1).flatMap((b, k) => [0.25, 0.75].map((f) => ({ x: line[k].x + (b.x - line[k].x) * f, y: line[k].y + (b.y - line[k].y) * f }))), line.at(-1)!]
      const long = line.slice(1).reduce((n, b, k) => n + Math.hypot(b.x - line[k].x, b.y - line[k].y), 0)
      const bed = new Map<number, { x: number; y: number; along: number; off: number }>()
      let gone = 0
      for (let k = 1; k < line.length; k++) {
        const [a, b] = [line[k - 1], line[k]]
        const far = Math.hypot(b.x - a.x, b.y - a.y)
        for (let d = 0; d < far; d += 0.5) {
          const [x, y] = [a.x + ((b.x - a.x) * d) / far, a.y + ((b.y - a.y) * d) / far]
          const along = gone + d
          // Wider and narrower as it goes.
          const half = 6 + Math.sin(along * 0.23 + way[0]) * 1.1 + Math.sin(along * 0.61) * 0.6
          for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) {
            const [cx, cy] = [Math.round(x) + dx, Math.round(y) + dy]
            const off = Math.hypot(cx - x, cy - y) / half
            if (off > 1) continue
            const id = cy * 4096 + cx
            const was = bed.get(id)
            if (!was || off < was.off) bed.set(id, { x: cx, y: cy, along: (along / long) * (way.length - 1), off })
          }
        }
        gone += far
      }
      // In rows from left to right, so pixels alike can be drawn in one go.
      const done = [...bed.values()].sort((a, b) => a.y - b.y || a.x - b.x)
      if (beds.size > 200) beds.clear()
      beds.set(key, done)
      return done
    }
    /**
     * A stream running from lily to lily: a lip of foam at its front, clear water with light running down it, pale along
     * its banks; at the end it sinks into the ground, pixel by pixel.
     */
    function stream(way: number[], t: number, left: number) {
      const front = t * STREAM_SPEED
      const clock = still ? 0 : t
      const dry = Math.max(0, 1 - left / 1.1)
      const LOOKS: [string, number][] = [['#ffffff', 0.9], ['#d8f8ff', 0.75], ['#8fdcf2', 0.6], ['#3fa9cf', 0.6], ['#2c8fbb', 0.62]]
      let [from, to, row, was] = [0, 0, 0, -1]
      const lay = () => {
        if (was < 0) return
        ctx.globalAlpha = LOOKS[was][1]
        ctx.fillStyle = LOOKS[was][0]
        fill(px(0) + from * ART, px(0) + row * ART, (to - from + 1) * ART, ART)
      }
      for (const p of bedOf(way)) {
        // It spreads to its full width just behind its front.
        const behind = front - p.along - p.off * 0.18
        const noise = Math.abs(Math.sin(p.x * 12.9898 + p.y * 78.233) * 43758.5453) % 1
        let look = -1
        if (behind >= 0 && noise * 0.7 + p.off * 0.3 < 1 - dry) {
          const lane = Math.sin(p.along * 9 - clock * 9 + Math.floor(p.off * 3) * 2.1 + noise * 0.5)
          look = behind < 0.16 ? (noise < 0.7 ? 0 : 1) : p.off > 0.82 ? (noise < 0.55 ? 1 : 2) : lane > 0.9 ? 1 : lane > 0.6 ? 2 : p.off < 0.45 ? 4 : 3
        }
        if (look === was && p.y === row && p.x === to + 1) {
          to = p.x
          continue
        }
        lay()
        ;[from, to, row, was] = [p.x, p.x, p.y, look]
      }
      lay()
      ctx.globalAlpha = 1
    }

    /** How far along its way a beam has come, in patches. */
    const beamGone = (n: { t: number }) => n.t * BEAM_SPEED

    /**
     * Silver whirlwinds, drawn in the round: a funnel narrow at the ground and wide at the top, its axis swaying like a
     * rope, wrapped in streaks of wind that spin round it. The streaks behind it are drawn first, dim and grey, then its
     * misty body, then the bright streaks in front, so it turns rather than flickers. Dust whirls at its foot over a
     * shadow on the ground, and its top thins out into the air.
     */
    function twisters(t: number) {
      const all = game.weather?.twisters ?? []
      const was = ctx.globalAlpha
      const dot = (x: number, y: number, n = 1) => fill(x - (n * ART) / 2, y - (n * ART) / 2, n * ART, n * ART)
      for (const tw of all) {
        const fade = was * Math.min(1, tw.t / 1.2, Math.max(0, tw.x - lo + 0.8))
        if (fade <= 0) continue
        const [gx, gy] = [px(tw.x), px(tw.y) + 12 * ART]
        const seed = tw.vy * 50
        // Each ring of the funnel, two art pixels above the last: where its middle is, how wide, and how solid.
        const RINGS = 32
        const rings = Array.from({ length: RINGS }, (_, i) => {
          const s = i / (RINGS - 1)
          const sway = Math.sin(t * 1.8 + s * 2.6 + seed) * s * 7 + Math.sin(t * 3.1 + s * 5) * s * s * 3
          return {
            s,
            x: gx + (sway + s * 4) * ART,
            y: gy - i * 2 * ART,
            rx: (2 + 20 * s ** 1.4) * ART,
            // Thinner towards the top, where it frays out into the air.
            body: Math.min(1, (1 - s) * 4),
          }
        })
        // A shadow and a ring of dust on the ground at its foot.
        ctx.globalAlpha = fade * 0.3
        ctx.fillStyle = '#2c4a20'
        for (let y = -2; y <= 2; y++) {
          const half = 11 * ART * Math.sqrt(1 - (y / 2.5) ** 2)
          fill(gx - half, gy + 2 * ART + y * ART, 2 * half, ART)
        }
        // The streaks of wind: arcs round each ring, turning faster low down, twisted a little ring to ring.
        const streaks = (front: boolean) => {
          for (const [i, r] of rings.entries()) {
            if (i % 2) continue
            const many = 3 + Math.round(r.rx / ART / 3)
            const turn = t * (9 - r.s * 4) - r.s * 5
            for (let k = 0; k < many; k++) {
              const a0 = turn + (k / many) * Math.PI * 2 + i * 0.3
              for (let j = 0; j < 6; j++) {
                const a = a0 + j * 0.14
                const depth = Math.sin(a)
                if (depth > 0 !== front) continue
                ctx.globalAlpha = fade * r.body * (front ? 0.7 + 0.3 * depth : 0.55)
                ctx.fillStyle = front ? (j > 3 ? '#ffffff' : '#dbe5f2') : '#6f7e96'
                dot(r.x + Math.cos(a) * r.rx, r.y + depth * r.rx * 0.28, front && j > 2 ? 2 : 1)
              }
            }
          }
        }
        streaks(false)
        // The misty body: brighter down its middle, so it looks round.
        for (const r of rings) {
          for (const [part, alpha, color] of [[1, 0.26, '#b8c6da'], [0.6, 0.22, '#e6edf7'], [0.25, 0.2, '#ffffff']] as const) {
            ctx.globalAlpha = fade * r.body * alpha
            ctx.fillStyle = color
            fill(r.x - r.rx * part, r.y - ART, 2 * r.rx * part, 2 * ART)
          }
        }
        streaks(true)
        // Dust and bits of leaf caught up at its foot, whirled round and flung up and out.
        for (let k = 0; k < 14; k++) {
          const life = (t * 0.9 + k * 0.071) % 1
          const a = t * 7 + k * 2.4
          const out = (3 + life * 9 + (k % 3)) * ART
          const up = life * (6 + (k % 4) * 3) * ART
          const depth = Math.sin(a)
          ctx.globalAlpha = fade * (1 - life) * (depth > 0 ? 0.9 : 0.45)
          ctx.fillStyle = k % 4 === 0 ? '#7fae4a' : k % 4 === 1 ? '#e8f0fa' : '#c8b48a'
          dot(gx + Math.cos(a) * out, gy - up + depth * out * 0.3)
        }
      }
      ctx.globalAlpha = was
    }

    /** What a power does in the air: beams of light, petals on the wind, a bell's sound running along its column. */
    function powerAir(t: number) {
      // Where an orchid's spark sets off a flower, small sparks fly out from it all round, slow down and go out.
      game.plots.forEach((p, at) => {
        if (!p || !sparked(at, p) || p.woke! > 0.7) return
        const { x, y } = middle(at)
        for (let k = 0; k < 14; k++) {
          const dice = ((Math.sin(k * 12.9898 + at * 78.233) * 43758.5453) % 1 + 1) % 1
          const age = p.woke! / (0.4 + 0.3 * dice)
          if (age >= 1) continue
          const [way, out] = [((k + dice * 0.6) / 14) * 2 * Math.PI, 14 + (34 + 30 * dice) * (1 - (1 - age) ** 2)]
          twinkle(x + Math.cos(way) * out, y - 6 + Math.sin(way) * out + age * age * 14, age < 0.3 ? 8 : age < 0.7 ? 5 : 3, age < 0.25 || k % 3 === 0 ? '#ffffff' : POWER_COLOR.orchid)
        }
      })
      for (const n of powers) {
        const left = 1 - n.t / showsFor(n)
        if (left <= 0) continue
        if (n.paths) {
          // An orchid's sparks: each hops along its way a patch a beat and sheds little sparkles, which sink and go out
          // behind it; one split off another starts where they parted, when they part.
          const [beat, dice] = [beamGone(n), (k: number) => ((Math.sin(k * 12.9898 + n.from * 78.233) * 43758.5453) % 1 + 1) % 1]
          ctx.globalAlpha = 1
          n.paths.forEach(({ path, t0 }, way) => {
            const gone = beat - t0
            if (gone < 0 || path.length < 2) return
            const along = (d: number) => {
              const k = Math.min(Math.floor(d), path.length - 2)
              const [a, b] = [middle(path[k]), middle(path[k + 1])]
              return { x: a.x + (b.x - a.x) * (d - k), y: a.y + (b.y - a.y) * (d - k) }
            }
            const SHED = 12
            const last = (path.length - 1) * SHED
            for (let k = Math.max(0, Math.floor((gone - 5) * SHED)); k <= Math.min(last, gone * SHED); k++) {
              const [a, b, c] = [dice(k + way * 101), dice(k + way * 101 + 500), dice(k + way * 101 + 900)]
              // Its age, from 0 to 1, when it is out; some last longer than others.
              const age = (gone - k / SHED) / (1.8 + 3 * c)
              if (age >= 1) continue
              const at = along(k / SHED)
              const size = age < 0.25 ? 8 : age < 0.6 ? 5 : 3
              twinkle(at.x + (a - 0.5) * 26, at.y + (b - 0.5) * 26 + age * 16, size, age < 0.15 ? '#ffffff' : b < 0.3 ? '#fff0fc' : b < 0.7 ? POWER_COLOR.orchid : '#e070d8')
            }
            if (gone < path.length - 1) {
              const head = along(gone)
              twinkle(head.x, head.y, 14, POWER_COLOR.orchid)
              twinkle(head.x, head.y, 8, '#ffffff')
            }
          })
          ctx.globalAlpha = 1
          continue
        }
        if (n.reach && (n.family === 'tulip' || n.family === 'iris')) {
          // A pulse: a tulip's or an iris's rays of light
          // running out along their lines, as far as it reaches; at the last, on past the garden's edge.
          const { x, y } = middle(n.from)
          const far = Math.min(beamGone(n), n.reach + 0.5)
          const running = beamGone(n) < n.reach + 0.5
          // The light fades as it goes, as its wake does: bright beside the flower, faint far off.
          const rays = n.family === 'tulip' ? [[-1, -1], [-1, 1], [1, -1], [1, 1]] : [[-1, 0], [1, 0], [0, -1], [0, 1]]
          for (const [dy, dx] of rays) {
            const [ex, ey] = [x + dx * far * PATCH, y + dy * far * PATCH]
            // A patch of the ray at a time, each as bright as the wake there.
            for (let k = 0; k < Math.ceil(far); k++) {
              const [a, b] = [Math.min(k, far), Math.min(k + 1, far)]
              const fade = shine(n.family, k + 1)
              const [ax, ay, bx, by] = [x + dx * a * PATCH, y + dy * a * PATCH, x + dx * b * PATCH, y + dy * b * PATCH]
              ctx.fillStyle = POWER_COLOR[n.family]
              ctx.globalAlpha = 0.25 * left * fade
              line(ax, ay, bx, by, 6)
              ctx.globalAlpha = 0.85 * left * fade
              ctx.fillStyle = '#ffffff'
              line(ax, ay, bx, by, 2)
            }
            ctx.globalAlpha = 0.85 * left * shine(n.family, Math.max(1, far))
            // The spark at its head goes out as it crosses the edge round the garden.
            if (running && Math.min(ex, ey, SIZE - ex, SIZE - ey) > EDGE * Math.random()) twinkle(ex, ey, 5, '#ffffff')
          }
          ctx.globalAlpha = 1
          continue
        }
        if (n.from < 0) continue
        const { x, y } = middle(n.from)
        if (n.family === 'rose') {
          // Petals blowing east over the patches they wake, spreading over the rows either side as they go, and
          // thinning out towards the end of their trail.
          const reach = Math.min(n.reach ?? 3, 9) + 0.3
          for (let k = 0; k < 18; k++) {
            const k1 = ((k * 0.37) % 1) * 0.4
            const go = Math.max(0, n.t - k1) * PETAL_SPEED
            if (go <= 0 || go > reach) continue
            const side = ((k % 3) - 1) * PATCH * Math.min(1, Math.max(0, go - 1))
            ctx.globalAlpha = Math.min(1, reach - go) * Math.max(0.35, shine('rose', go))
            ctx.fillStyle = k % 3 ? '#ff8ab0' : '#ffd0e0'
            fill(x + go * PATCH - 10, y - 30 + ((k * 23) % 50) + side + Math.sin(t * 7 + k) * 9, 2 * ART, ART)
          }
        } else if (n.family === 'bell') {
          // The bell rings: golden dust shakes out of it and falls, and small notes drift up in its own colour, the
          // lighter the higher up in the garden it stands.
          const ring = game.plots[n.from]
          if (!ring || familyOf(ring.species) !== 'bell') continue
          const dice = (k: number, m: number) => ((Math.sin(n.from * 31.7 + k * 12.9898 + m * 78.233) * 43758.5453) % 1 + 1) % 1
          for (let k = 0; k < 9; k++) {
            const age = (n.t - 0.08 * Math.floor(k / 2)) / (0.6 + 0.3 * dice(k, 1))
            if (age <= 0 || age >= 1) continue
            twinkle(x + (dice(k, 2) - 0.5) * (34 + 50 * age), y - 6 + age * age * 46 - age * 10, age < 0.25 && k % 3 === 0 ? 4 : 3, k % 3 ? '#ffd84a' : '#fff6c0')
          }
          const high = 1 - Math.floor(n.from / SIDE) / (SIDE - 1)
          const colour = mixed(BELL_NOTES[ring.species] ?? '#ffffff', 0.65 * high)
          for (let k = 0; k < 2; k++) {
            const age = (n.t - 0.05 - k * 0.35) / 1.1
            if (age <= 0 || age >= 1) continue
            // One to the left, the next to the right, each ending in a glint.
            const [nx, ny] = [x + (k ? 20 : -20) * (0.5 + 0.5 * age) + (still ? 0 : Math.sin(age * 8) * 4), y - 34 - 50 * (1 - (1 - age) ** 1.6)]
            if (age < 0.85) note(nx - 2 * ART, ny - 3 * ART, colour)
            else twinkle(nx, ny, age < 0.93 ? 4 : 3, '#ffffff')
          }
        }
        ctx.globalAlpha = 1
      }
    }

    let [brought, sinceHome, sinceSwept, shake] = [0, 0, 0, 0]
    /** The weather and the meadow's seed as they were last frame: what began since has its sound. */
    let was = { rain: false, sun: false, seed: false, twister: false }
    function happenings(dt: number) {
      const w = game.weather
      const now = { rain: (w?.rain ?? 0) > 0, sun: !!w?.sun, seed: !!game.seed, twister: !!w?.twisters?.length }
      for (const k of ['rain', 'sun', 'seed'] as const) if (now[k] && !was[k]) chime(k)
      if (now.twister && !was.twister) chime('gust')
      was = now
      for (const n of news) {
        if (n.kind === 'home') brought += n.pollen
        else if (n.kind === 'pop') {
          scatter(px(n.x), px(n.y), '#ffd860', 12)
          chime('pop')
        } else if (n.kind === 'sprout') {
          flights.push({ from: n.from, at: n.at, t: 0, over: n.over })
          chime('sprout')
        } else if (n.kind === 'held') flights.push({ from: n.from, at: n.at, t: 0, held: true })
         else if (n.kind === 'found') chime('found')
        else if (n.kind === 'bolt') {
          chime('thunder')
          bolts.push({ at: n.at, from: performance.now() / 1000, seed: Math.random() * 100 })
          strikes.set(n.at, performance.now() / 1000)
          const { x, y } = middle(n.at)
          scatter(x, y, '#ffffff', 8)
          scatter(x, y, '#8fc4ff', 8)
        } else if (n.kind === 'quake') {
          chime('quake')
          shake = still ? 0 : 1.2
          // Dust jumps up off the ground all over the garden.
          for (let k = 0; k < 40; k++) scatter(EDGE + Math.random() * (SIZE - 2 * EDGE), EDGE + Math.random() * (SIZE - 2 * EDGE), '#c8a878', 1)
        } else if (n.kind === 'shimmer') chime('shimmer')
        else if (n.kind === 'glimmer') chime('glimmer')
        else if (n.kind === 'bloom') {
          chime('bloom')
          blossoms.push({ x: n.x, y: n.y, far: n.far, t: 0 })
        } else if (n.kind === 'wave') {
          chime('wave')
          springs.push({ ...n.wave, end: n.wave.left, seed: Math.floor(Math.random() * 1000) })
        }
        else if (n.kind === 'comet') chime('comet')
        else if (n.kind === 'lift') scatter(px(n.x), px(n.y), PUFF_HUES[n.hue][1], n.hue >= PUFF_HUES.length - 1 ? 8 : 3)
        else if (n.kind === 'spark') sparks.push({ path: n.path, t: 0, pollen: n.pollen, seed: Math.random() * 100 })
        else if (n.kind === 'homeward') {
          chime('homeward')
          homing.push(...n.from.map(({ x, y }, k) => ({ x, y, t: -(k % 12) * 0.03, hue: k })))
          words.push({ text: `+${formatNumber(n.pollen)}`, x: px(DOOR.x), y: px(DOOR.y) - 60, life: 1.4, size: 40, color: '#ffd8ff' })
        }
        else if (n.kind === 'crowned') chime('crowned')
        else if (n.kind === 'call') chime('call')
        else if (n.kind === 'answered') {
          chime('gift')
          if (n.kin?.length) family = { kin: n.kin, t: 0 }
          for (const c of ['#fffbe0', n.by === 'orchid' ? '#e88af4' : '#8ac4ff']) scatter(px(n.x), px(n.y), c, 12)
        } else if (n.kind === 'bouquet') chime('call')
        else if (n.kind === 'picked') {
          nightNote(n.k)
          picks.push({ at: n.at, t: 0 })
        } else if (n.kind === 'bunched') {
          if (n.done) {
            chime('gift')
            for (const at of n.kin) picks.push({ at, t: -0.3, gold: true })
          } else for (const at of n.kin) scatter(middle(at).x, middle(at).y - 20, '#c8b8a0', 3)
        } else if (n.kind === 'chased') {
          nightNote(n.hits - 1)
          hums.push({ x: n.x, y: n.y, t: 0, great: false })
          scatter(px(n.x), px(n.y), n.hits % 2 ? GOLD.light : GOLD.pale, 5)
        } else if (n.kind === 'buzz') {
          if (n.hits) chime('gift')
          hums.push({ x: n.x, y: n.y, t: 0, great: true })
        } else if (n.kind === 'buzzed') {
          // The flower shakes, pollen spills out of it, and what it gave rises from her.
          shakes.set(n.at, t)
          scatter(middle(n.at).x, middle(n.at).y - 10, '#ffd860', n.power ? 4 : 7)
          words.push({ text: `+${formatNumber(n.pollen)}`, x: px(n.x), y: px(n.y) - 30, life: 0.8, size: 22, color: '#fff2b0' })
          chime(n.power ? 'gift' : 'catch')
        } else if (n.kind === 'unheard') scatter(px(n.x), px(n.y), '#c8b8a0', 4)
        else if (n.kind === 'gem') {
          chime('pop')
          scatter(px(n.x), px(n.y), '#5cf0a0', 14)
        } else if (n.kind === 'caughtNight') {
          nightNote(n.count - 1)
          scatter(px(n.x), px(n.y), HUES[n.count % HUES.length], 16)
          words.push({ text: `${n.count}`, x: px(n.x), y: px(n.y) - 26, life: 1, size: 34 + Math.min(16, n.count), color: '#ffe680', night: true }, { text: `+${formatNumber(n.pollen)}`, x: px(n.x), y: px(n.y) + 14, life: 1, size: 24, color: '#e8dcff', night: true })
        } else if (n.kind === 'dawn') {
          chime('dawn')
          words.push({ text: `${n.count} night bee${n.count === 1 ? '' : 's'}`, x: px(DOOR.x), y: px(DOOR.y) - 110, life: 2.4, size: 40, color: '#c8b8ff', night: true })
        }
        else if (n.kind === 'power') {
          powers.push({ ...n, t: 0 })
          if (n.family === 'bell') chord(n.chord ?? [])
          else chime(n.family)
          if (n.family !== 'bell') for (const at of n.woke) {
            const { x, y } = middle(at)
            scatter(x, y - 10, POWER_COLOR[n.family], 3)
          }
        } else if (n.kind === 'gust') {
          chime('gust')
          for (let k = 0; k < 12; k++) streaks.push({ x: -Math.random() * 500, y: Math.random() * SIZE, life: 2.2, long: 60 + Math.random() * 120 })
        }
      }
      news.length = 0
      // Bees come home thick and fast: one number for all of them, now and then.
      sinceHome += dt
      if (brought && sinceHome > 0.7) {
        words.push({ text: `+${formatNumber(brought)}`, x: px(DOOR.x), y: px(DOOR.y) - 52, life: 1, size: 22, color: '#ffe89a' })
        chime('home')
        brought = sinceHome = 0
      }
      sinceSwept += dt
      if (swept.pollen && sinceSwept > 0.8) {
        caughtWord(swept.pollen, swept.gold)
        swept = { pollen: 0, gold: false }
        sinceSwept = 0
      }
      if (words.length > 40) words = words.slice(-40)
    }

    let last = performance.now()
    /** The field's own clock, which stands still while the garden is paused. */
    let t = last / 1000
    /** How far every other number has given way to the night bees, from 0 to 1. */
    let hushed = 0
    let frame = requestAnimationFrame(function draw(now) {
      frame = requestAnimationFrame(draw)
      const dt = ui.paused ? 0 : Math.min(0.1, (now - last) / 1000)
      last = now
      t += dt
      fit()
      happenings(dt)
      turnSeasons(intro.scene || (queenOf(game)?.flight?.t ?? 0) < 0 ? undefined : queenOf(game)?.flight?.t, wide)
      // With a feather's touch, pollen is caught wherever the cursor rests or passes.
      if (dt && near && brushes(game)) catchAt(spot().x, spot().y, true)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      pen.clearRect(0, 0, paper.width, paper.height)
      aside = shake > 0 ? Math.sign(Math.sin(t * 70)) * ART : 0
      shake -= dt
      ground()
      powerGround(dt)
      for (const w of springs) {
        w.gone += WAVE_SPEED * dt
        meadow(ctx, w, WAVE_SPEED, PATCH_ART, (x, y) => [Math.round((px(x) + aside) * ratio), Math.round(px(y) * ratio)])
      }
      springs = springs.filter((w) => !over(w, WAVE_SPEED))
      flowers(t)
      powerAir(t)
      aside = 0
      skies(t)
      hushed = Math.max(0, Math.min(1, hushed + (game.night ? 5 : -2) * dt))
      // While it shimmers: how many times over the hand earns, over the hive, once it has begun to climb.
      if (!game.night && game.shimmer > 0 && game.ring?.caught) write(`×${(SHIMMER_TIMES[rank(game, 'bright-shimmer')] * shimmerHand(game)).toFixed(1)}`, px(DOOR.x), px(DOOR.y) - 84, 34, HUES[Math.floor(t * 8) % HUES.length])
      for (const s of streaks) {
        s.x += 620 * dt
        s.life -= dt
        ctx.fillStyle = `rgba(255, 255, 255, ${0.28 * Math.max(0, Math.min(1, s.life, s.x / 160, (SIZE - s.x - s.long) / 160))})`
        fill(s.x, s.y, s.long, 3)
      }
      streaks = streaks.filter((s) => s.life > 0)
      pollinators(t)
      scouts(t)
      wanderers(t)
      air(t)
      swarm(t)
      queenFlying(t)
      calling(t)
      bouquetMarks()
      twisters(t)
      ctx.globalAlpha = 1
      leaps(dt, t)
      for (const b of bits) {
        b.x += b.vx * dt
        b.y += b.vy * dt
        b.vy += 420 * dt
        b.life -= dt
        ctx.fillStyle = b.color
        ctx.globalAlpha = Math.max(0, Math.min(1, b.life * 3))
        fill(b.x, b.y, b.size, b.size)
      }
      bits = bits.filter((b) => b.life > 0)
      reachRing(t, dt)
      for (const w of words) {
        w.y -= 42 * dt
        w.life -= 0.9 * dt
        pen.globalAlpha = Math.max(0, Math.min(1, w.life * 3)) * (w.night ? 1 : 1 - hushed)
        if (!pen.globalAlpha) continue
        write(w.text, w.x, w.y, w.size, w.color)
      }
      words = words.filter((w) => w.life > 0)
      pen.globalAlpha = ctx.globalAlpha = 1

    })
    return () => cancelAnimationFrame(frame)
  })
</script>

<svelte:window onpointermove={point} onpointerdown={beside} onblur={() => (onField = near = false)} />
<svelte:document onpointerleave={() => (onField = near = false)} />

<div class="holder" bind:this={holder}>
  <!-- What the meadow keeps clear of wild flowers, and lights: the garden's patches. -->
  <div class="field" style="inset: {(EDGE / SIZE) * 100}%"></div>
  <div class="stage" bind:this={stage}>
  <canvas bind:this={canvas} data-wide={wide} aria-label="Your garden" onpointerdown={down}></canvas>
  <canvas bind:this={paper} class="paper" aria-hidden="true"></canvas>
  </div>
</div>
<canvas bind:this={sky} class="sky" aria-hidden="true"></canvas>

<style>
  .holder {
    position: relative;
    flex: none;
  }
  .field {
    position: absolute;
  }
  .stage {
    position: absolute;
    inset: 0;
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
  .paper {
    pointer-events: none;
    /* Numbers stay bright over a shimmer's dark. */
    z-index: 6;
  }
  canvas.sky {
    position: fixed;
    inset: 0 auto auto 0;
    width: auto;
    height: auto;
    pointer-events: none;
    z-index: 5;
  }
</style>
