<script lang="ts">
  // The garden itself, on one canvas over the meadow: flowers, their buds, pollen and bees, and everything
  // the mouse does there. A click catches pollen, opens a bud, plants a seed and picks a flower.
  import { blows, drawGale, gale, leanAt } from './gale'
  import { flushSync, onMount } from 'svelte'
  import { formatNumber } from './format'
  import {
    LEAP, RING_SPEED, WAVE_SPEED, ringPast, shimmerHand, shimmerShows, snowedIn, SILVER_HANGS, beamsOf, eddyAt, eddyGone, eddyWay, EDDY_TRAIL, BEAM_SPEED, PETAL_SPEED, STREAM_SPEED, SUN_SPEED, DOOR, HIVE, HUM_SECONDS, queenOf, SIDE, airEdges, boostOf, budSize, isNewBud, isOpen, openBud, plantFirst, rank, ringOf, rowCol, sweep, brushes, handReach,
  } from './garden'
  import { answer, callerOf, catchNight, dragTo, swipeTo, drawTo, headOf, songStep } from './callers'
  import { growthStage } from './flowerSprite'
  import { sprout, sproutOver, type Sprout } from './sprouts'
  import { sunflower } from './sunflower'
  import { DITHER, PUFF_HUES, auraPaint, beePaint, budPaint, castHive, castShadow, SHADOW_DARK, faded, flowerPaint, dyedPaint, footOf, grassPaint, hivePaint, gathererPaint, iconPaint, puffPaint, whitened } from './paint'
  import { chime, chord, leapNote, nightNote } from './sound.svelte'
  import { familyOf } from './species'
  import type { News, Plant, Seed, Shed, Weather } from './garden'
  import type { FamilyId, SpeciesId } from './species'
  import { game, news, refresh, ui, view } from './store.svelte'
  import { CHASE_FULL, MELT_SECONDS, NIGHT_PERFECT, SONG_WAITS, SNOW_COVERS, RING_OUT, LINGER, RAIN_SECONDS, SUN_WIDE, falloff, type BeeId } from './skills'
  import { dotFor, pixel } from './dot.svelte'
  import { CLOCK_SHOWS, clock, glitter, type Scale } from './flutter'
  import { SWARM, SWARM_LONG, queenAt } from './skills'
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

  /** How dark the night is, from 0 to 1, and the colours of its light. */
  const NIGHT = 0.76
  const MOONLIGHT = ['#9a78f0', '#c8b4ff', '#e8e0ff']
  /** The shimmer's colours. */
  /** The colours of the four notes of an orchid bee's song. */
  const NOTES = ['#ff8ac4', '#ffd860', '#7ae0ff', '#b48aff']
  const HUES = ['#7affb8', '#5af0e0', '#5ac0ff', '#9a90ff', '#d88aff', '#ff9ad0']
  /** Sparks going off: the puffs each leaps along, the seconds since, and what it caught. */
  let sparks: { path: { x: number; y: number }[]; t: number; seed: number; word?: (typeof words)[number] }[] = []
  /** The light on the bee that calls: how far it has come up, how dark it is round it, and where and whose it was last. */
  const lamp = { on: 0, dark: 0, x: 0, y: 0, goals: [] as number[], got: [] as number[], from: undefined as { x: number; y: number } | undefined }
  /** Circles just closed round a mason bee, flying apart. */
  let loops: { x: number; y: number; loop: { x: number; y: number }[]; t: number }[] = []
  /** When the chase that is on, or was the last game, began: only the gold it shook loose shines over its dusk. */
  let chaseFrom = Infinity
  /** A carpenter bee's hum running out: a small ring for a click, and the great one over the whole garden at the end. */
  let hums: { x: number; y: number; t: number; great: boolean }[] = []
  /** The flowers an orchid bee has set off, and the seconds since. */
  /** Flowers of an orchid bee's song that have just rung, and the seconds since: sung by her, or played by the hand, or all at the end. */
  let picks: { at: number; t: number; gold?: boolean; sung?: boolean }[] = []
  const GOLD = { light: '#ffd84a', pale: '#fffbe0' }
  const EMERALD = { light: '#5cf0a0', pale: '#d8ffe4' }
  const SKY = { light: '#8ac4ff' }
  const VIOLET = { light: '#e88af4', pale: '#ffe8ff' }
  /** Flowers special pollen has just shaken, the colour they flash in, and when; and for how many seconds. */
  const flashes = new Map<number, { what: Shed; t: number }>()
  const FLASH = 0.45
  const SHED_COLOR: Record<Shed, string> = { golden: '#ffd84a', red: '#ff5a3c', scarlet: '#ff1f2e', violet: '#c878ff' }
  /** Dandelions shooting up and bursting, each with the seconds since, and where its seeds land, in art pixels from it. */
  let blossoms: { x: number; y: number; seeds: Seed[]; t: number }[] = []
  /** Poppies and heather shooting up where their pollen was caught. */
  let sprouts: Sprout[] = []
  /** Heather sweeping over the garden, and the sprigs it leaves standing for a moment. */
  let springs: Spring[] = []
  /** The scales off the butterflies' wings. */
  let scales: Scale[] = []
  /** The shimmer's end: what still shone, flying home to the hive, each with how far it has come. */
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
    const over = isOpen(game, at) && !game.circles && !game.call?.swipe ? at : -1
    if (ui.hover !== over && !intro.scene) ui.hover = over
    // An emerald bee, once clicked, follows the pointer.
    if (game.drag && !ui.paused) dragTo(game, spot().x, spot().y, news)
    if (game.call?.swipe && !ui.paused) swipeTo(game, spot().x, spot().y, Math.random, news)
    if (game.circles && !ui.paused) drawTo(game, spot().x, spot().y, news)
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
      const gold = dropped.some((d) => !d.puff) || caught.some((p) => p.kind === 'golden')
      for (const d of dropped) scatter(px(d.x), px(d.y), d.puff ? '#a884ff' : '#ffc21a', d.puff ? 9 : 14)
      for (const p of caught) scatter(px(p.x), px(p.y), p.kind === 'dark' ? (p.id % 2 ? '#a884ff' : '#e8dcff') : p.kind === 'golden' ? '#ffc21a' : p.kind === 'silver' ? '#e8f0ff' : p.kind === 'scarlet' ? '#ff1f2e' : PUFF_HUES[p.hue ?? 0][1], p.kind === 'golden' || p.kind === 'silver' || p.kind === 'scarlet' ? 14 : p.kind === 'dark' ? 9 : 5)
      // A hand that catches by itself never stops: one number for all of it, now and then.
      if (byItself) swept = { pollen: swept.pollen + pollen, gold: swept.gold || gold }
      else if (pollen > 0) caughtWord(pollen, gold)
      chime(gold || dropped.length ? 'gold' : caught.some((p) => p.kind === 'silver' || p.kind === 'dark' || p.kind === 'scarlet') ? 'gold' : 'catch')
      refresh()
    }
    return [...caught, ...dropped]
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
    const caught = catchAt(x, y)
    // The hive, once the queen lives in it, opens her panel.
    const patch = Math.floor(y) * SIDE + Math.floor(x)
    if (patch === HIVE && queenOf(game)) {
      ui.selected = HIVE
      return refresh()
    }
    // Under the snow the buds sleep: a click there is for the crystals alone.
    const opened = at >= 0 && !snowedIn(game) && openBud(game, at, news)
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
    /** What sprites and glints are drawn on, and where the garden's corner is on it: the garden, or while snow lies, for the bees, the layer over it. */
    let brush = ctx
    let [brushX, brushY] = [0, 0]
    const stamp = (img: HTMLCanvasElement, x: number, y: number, flip = false) => {
      const [left, top] = [brushX + Math.round((x + aside) * ratio - img.width / 2), brushY + Math.round(y * ratio - img.height / 2)]
      if (flip) brush.setTransform(-1, 0, 0, 1, left + img.width, top)
      else brush.setTransform(1, 0, 0, 1, left, top)
      brush.drawImage(img, 0, 0)
      brush.setTransform(1, 0, 0, 1, 0, 0)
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
      brush.fillStyle = color
      const [cx, cy] = [brushX + Math.round((x + aside) * ratio), brushY + Math.round(y * ratio)]
      brush.fillRect(cx, cy, 1, 1)
      if (s < 4) return
      brush.fillRect(cx - 1, cy, 3, 1)
      brush.fillRect(cx, cy - 1, 1, 3)
    }
    /** What special pollen sets off, above the garden: heather's spread, sunflowers, dandelions and leaping poppy petals. */
    function setLoose(t: number, dt: number, put: (x: number, y: number, w: number, h: number) => void, sx: (u: number) => number, sy: (u: number) => number) {
      if (!still) for (const w of springs) crest(weatherPen, w, WAVE_SPEED, (x, y) => [sx(px(x)), sy(px(y))], put)
      scales = glitter(weatherPen, scales, dt, (x, y) => [sx(px(x)), sy(px(y))], put)
      // Sunflower pollen: a sunflower opens where it was caught, and its gold runs out over the ground.
      for (const sun of game.sunflowers ?? []) sunflower(weatherPen, sun, sx(px(sun.x)), sy(px(sun.y)), PATCH_ART, put)
      // Poppy and heather pollen: the flower grows first.
      for (const s of sprouts) {
        s.t += dt
        sprout(weatherPen, s, sx(px(s.x)), sy(px(s.y)), put)
      }
      sprouts = sprouts.filter((s) => !sproutOver(s))
      // Dandelion pollen: a dandelion bursts, and its seeds sail to where they turn silver.
      for (const b of blossoms) {
        b.t += dt
        clock(weatherPen, sx(px(b.x)), sy(px(b.y)), b.t, b.seeds, put)
      }
      blossoms = blossoms.filter((b) => b.t < CLOCK_SHOWS)
      // Poppy pollen: red petals leap from flower to flower, each telling as it is struck how many times over it pays; at the end, thunder rolls.
      for (const l of sparks) {
        const before = Math.floor(l.t / LEAP)
        l.t += dt
        const now = Math.min(l.path.length - 1, Math.floor(l.t / LEAP))
        for (let k = before + 1; k <= now; k++) {
          const p = l.path[k]
          leapNote(k)
          if (k === l.path.length - 1) chime('quake')
          // One number, climbing along with the lightning.
          words = words.filter((w) => w !== l.word)
          words.push((l.word = { text: `×${k + 1}`, x: px(p.x), y: px(p.y) - 10, life: 0.8, size: 28 + Math.min(14, k * 1.4), color: '#ffb0a0' }))
        }
        for (let k = 1; k < l.path.length; k++) {
          const [a, b] = [l.path[k - 1], l.path[k]]
          const [x0, y0, x1, y1] = [sx(px(a.x)), sy(px(a.y)), sx(px(b.x)), sy(px(b.y))]
          if (k > now) break
          const since = l.t - k * LEAP
          const alpha = Math.max(0, 1 - since / 0.7)
          if (!alpha) continue
          // Petals along the leap, in a gentle arc, drifting down as they fade.
          const far = Math.hypot(x1 - x0, y1 - y0)
          const many = Math.max(3, Math.round(far / 5))
          for (let n = 0; n <= many; n++) {
            const share = n / many
            if (share > Math.min(1, since / (LEAP * 0.8))) break
            const lift = Math.sin(share * Math.PI) * Math.min(10, far / 4)
            const [x, y] = [x0 + (x1 - x0) * share, y0 + (y1 - y0) * share - lift + since * 14 * ((n % 3) - 1 + 1.5)]
            weatherPen.globalAlpha = alpha
            weatherPen.fillStyle = n % 3 === 0 ? '#ff7a5a' : n % 3 === 1 ? '#e02a20' : '#a8141a'
            put(x - 1, y - 1, 2, 2)
            if (n % 4 === 0) {
              weatherPen.fillStyle = '#2b1010'
              put(x, y, 1, 1)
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
     * The light that shows the bee to click, the same for all of them: dusk falls, and only she has light; unheard, it lifts
     * again, and from the first click on it stays. An emerald bee's flower has a light of its own, a great ring beating
     * round it, and lights run along the way to it, also while she is dragged.
     */
    function spotlight(t: number, dt: number, put: (x: number, y: number, w: number, h: number) => void, sx: (u: number) => number, sy: (u: number) => number, wide: number, high: number) {
      const c = game.call
      const held = game.drag && game.emeralds[game.drag.k]
      const ring = game.circles
      const b = game.shimmer > 0 ? undefined : held ?? (ring ? game.masons[ring.k] : callerOf(game))
      if (b) Object.assign(lamp, { x: b.x, y: b.y, goals: game.drag?.goals ?? [], got: game.drag?.got ?? [], from: game.drag?.from })
      const wants = !b ? 0 : held || ring || c?.hits || c?.swipe || (c?.on ?? 0) < 3 ? 0.6 : 0.2
      const toward = (v: number, to: number) => v + (to - v) * Math.min(1, dt * 4)
      ;[lamp.on, lamp.dark] = [toward(lamp.on, b ? 1 : 0), toward(lamp.dark, wants)]
      const [x, y] = [sx(px(lamp.x)), sy(px(lamp.y))]
      if (lamp.on > 0.02) {
        const goals = lamp.goals.map((at) => ({ x: sx(middle(at).x), y: sy(middle(at).y) - 2, got: lamp.got.includes(at) }))
        darken(lamp.dark, [{ x, y, r: 34 + Math.min(14, (ring?.count ?? 0) * 1.5) + (still ? 0 : Math.sin(t * 2)) }, ...goals.map((g) => ({ ...g, r: goals.length > 1 ? 24 : 30 }))], wide, high)
        // An emerald bee is the first of her own row: the ring that will beat round each flower beats round her.
        if (c?.kind === 'emerald') {
          const [beat, u] = still ? [0, 0.5] : [Math.sin(t * 6) * 2, (t * 0.9) % 1]
          weatherPen.globalAlpha = lamp.on
          weatherPen.fillStyle = EMERALD.light
          circle(put, x, y, 22 + beat, 2)
          weatherPen.fillStyle = EMERALD.pale
          circle(put, x, y, 18 + beat, 1)
          weatherPen.globalAlpha = lamp.on * u
          circle(put, x, y, 24 + 26 * (1 - u), 1)
        }
        const next = goals[lamp.got.length]
        // Faint lines show the way still to go, from each flower to the one after it.
        if (goals.length > 1) {
          const rest = [{ x, y }, ...goals.slice(lamp.got.length)]
          weatherPen.fillStyle = EMERALD.pale
          rest.forEach((p, k) => {
            if (!k) return
            const o = rest[k - 1]
            const far = Math.hypot(p.x - o.x, p.y - o.y)
            // They end at the rings; the one she is on is lit up by the lights below.
            weatherPen.globalAlpha = lamp.on * (k === 1 ? 0.9 : 0.55)
            for (let v = k === 1 ? 14 : 20; v < far - 20; v++) if (v % 6 < 4) put(o.x + ((p.x - o.x) * v) / far, o.y + ((p.y - o.y) * v) / far, 2, 2)
          })
        }
        // Her thread runs from where she set out through the flowers she has been to, and on to her.
        if (lamp.from && lamp.got.length) {
          const way = [{ x: sx(px(lamp.from.x)), y: sy(px(lamp.from.y)) }, ...lamp.got.map((at) => ({ x: sx(middle(at).x), y: sy(middle(at).y) - 2 })), ...(held ? [{ x, y }] : [])]
          way.forEach((p, k) => {
            if (!k) return
            const o = way[k - 1]
            const n = Math.max(1, Math.round(Math.max(Math.abs(p.x - o.x), Math.abs(p.y - o.y))))
            for (let v = 0; v < n; v++) {
              // Lights run along it.
              const lit = !still && (v - Math.floor(t * 40)) % 14 === 0
              weatherPen.globalAlpha = lamp.on
              weatherPen.fillStyle = lit ? '#ffffff' : EMERALD.light
              put(o.x + ((p.x - o.x) * v) / n - (lit ? 1 : 0), o.y + ((p.y - o.y) * v) / n - (lit ? 1 : 0), lit ? 4 : 2, lit ? 4 : 2)
            }
          })
        }
        for (const goal of goals) {
          const beat = still ? 0 : Math.sin(t * 6) * 2
          weatherPen.globalAlpha = lamp.on
          if (goal.got) {
            weatherPen.fillStyle = GOLD.light
            circle(put, goal.x, goal.y, 16, 3)
            continue
          }
          const small = goals.length > 1 ? 4 : 0
          // The next one beats; those after it wait their turn.
          if (goal !== next) {
            weatherPen.globalAlpha = lamp.on * 0.6
            weatherPen.fillStyle = EMERALD.light
            circle(put, goal.x, goal.y, 17, 1)
            continue
          }
          weatherPen.fillStyle = EMERALD.light
          circle(put, goal.x, goal.y, 22 - small + beat, 2)
          weatherPen.fillStyle = EMERALD.pale
          circle(put, goal.x, goal.y, 18 - small + beat, 1)
          // Another ring closes in on it, over and over.
          const u = still ? 0.5 : (t * 0.9) % 1
          weatherPen.globalAlpha = lamp.on * u
          circle(put, goal.x, goal.y, 24 - small + (goals.length > 1 ? 12 : 26) * (1 - u), 1)
          // Lights show the way to it.
          const far = Math.hypot(goal.x - x, goal.y - y)
          const [ux, uy] = [(goal.x - x) / (far || 1), (goal.y - y) / (far || 1)]
          for (let v = 16 + (still ? 0 : (t * 30) % 8); v < far - 22; v += 8) {
            const [qx, qy] = [Math.round(x + ux * v), Math.round(y + uy * v)]
            weatherPen.globalAlpha = lamp.on
            weatherPen.fillStyle = EMERALD.light
            put(qx - 2, qy, 5, 1)
            put(qx, qy - 2, 1, 5)
            put(qx - 1, qy - 1, 3, 3)
            weatherPen.fillStyle = '#ffffff'
            put(qx, qy, 1, 1)
          }
        }
        // Her time runs out round her, wherever she is.
        if (game.drag) {
          const dots = 150
          weatherPen.globalAlpha = 1
          weatherPen.fillStyle = game.drag.t < game.drag.of * 0.35 ? '#ff6a9a' : '#fff2b0'
          for (let k = 0; k < (dots * game.drag.t) / game.drag.of; k++) {
            const a = -Math.PI / 2 - (k / dots) * 2 * Math.PI
            put(x + Math.cos(a) * 23 - 1, y + Math.sin(a) * 23 - 1, 3, 3)
          }
        }
        for (let k = 0; k < 14; k++) {
          // Sparks drift off her into the dark.
          const u = still ? 0.4 : (t * 0.35 + k / 14) % 1
          weatherPen.globalAlpha = lamp.on * (1 - u)
          weatherPen.fillStyle = k % 3 ? GOLD.light : GOLD.pale
          const a = k * 2.4 + t * 0.5
          const [qx, qy] = [x + Math.cos(a) * (13 + u * 20), y + Math.sin(a) * (11 + u * 16)]
          put(qx, qy, 1, 1)
          if (u < 0.5 && k % 2) {
            put(qx - 1, qy, 3, 1)
            put(qx, qy - 1, 1, 3)
          }
        }
      }
      // The circle being drawn, bright at the cursor; until the first is closed, a light runs round her to show the way.
      const thread = (points: { x: number; y: number }[], fade: (k: number) => number, w: number) => points.forEach((p, k) => {
        if (!k) return
        const o = points[k - 1]
        const [x0, y0, x1, y1] = [sx(px(o.x)), sy(px(o.y)), sx(px(p.x)), sy(px(p.y))]
        const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))))
        weatherPen.globalAlpha = fade(k)
        for (let v = 0; v < n; v++) put(x0 + ((x1 - x0) * v) / n, y0 + ((y1 - y0) * v) / n, w, w)
      })
      if (ring) {
        weatherPen.fillStyle = SKY.light
        thread(ring.path, () => 0.9, 2)
        weatherPen.fillStyle = '#ffffff'
        thread(ring.path.slice(-8), () => 1, 2)
        if (!ring.count) for (let k = 0; k < 64; k++) {
          const a = (still ? 0 : t * 6) - k * 0.07
          weatherPen.globalAlpha = 1 - k / 64
          weatherPen.fillStyle = k < 14 ? '#ffffff' : SKY.light
          put(x + Math.cos(a) * 25 - 1, y + Math.sin(a) * 25 - 1, k < 6 ? 4 : 3, k < 6 ? 4 : 3)
        }
      }
      // The swipes over a bumblebee; until the first, a light goes back and forth over her to show the way.
      if (c?.swipe) {
        const way = c.swipe.path
        weatherPen.fillStyle = GOLD.light
        thread(way, (k) => k / way.length, 3)
        weatherPen.fillStyle = '#ffffff'
        thread(way.slice(-4), () => 1, 2)
        if (!c.hits) for (let k = 0; k < 24; k++) {
          const u = still ? k / 24 - 0.5 : Math.sin(t * 7 - k * 0.05)
          weatherPen.globalAlpha = 1 - k / 24
          weatherPen.fillStyle = k < 5 ? '#ffffff' : GOLD.light
          put(x + u * 30 - 1, y - 1, k < 3 ? 4 : 3, k < 3 ? 4 : 3)
        }
      }
      for (const l of loops) {
        l.t += dt
        const out = 1 + l.t * 0.9
        weatherPen.fillStyle = l.t < 0.12 ? '#ffffff' : SKY.light
        thread(l.loop.map((p) => ({ x: l.x + (p.x - l.x) * out, y: l.y + (p.y - l.y) * out })), () => Math.max(0, 1 - l.t / 0.5), 2)
      }
      loops = loops.filter((l) => l.t < 0.5)
      for (const h of hums) {
        h.t += dt
        const [hx, hy] = [sx(px(h.x)), sy(px(h.y))]
        // A small ring round her at every click, and a bolder one at the end.
        const far = h.great ? 34 : 42
        const r = h.great ? 8 + h.t * 60 : 14 + h.t * 70
        if (r > far) continue
        weatherPen.globalAlpha = 1 - r / far
        weatherPen.fillStyle = GOLD.pale
        circle(put, hx, hy, r, h.great ? 2 : 1)
      }
      hums = hums.filter((h) => h.t < 0.5)
      // The song: her flowers stand out of the dark, each in its own colour; the one that rings shines. In the hand's turn
      // their rings are bright, and one runs out with the time there is. The dots over the garden are its notes.
      const song = game.song
      if (song) {
        const bee = game.orchids[song.k]
        const mine = song.heard >= song.notes.length
        const heads = song.kin.map((at) => ({ x: sx(middle(at).x), y: sy(middle(at).y) - 3, r: 21, at }))
        darken(0.6 * Math.min(1, song.t * 4), [...heads, ...(bee ? [{ x: sx(px(bee.x)), y: sy(px(bee.y)), r: 18 }] : [])], wide, high)
        heads.forEach((p, n) => {
          const rings = picks.some((pk) => pk.at === p.at && pk.t < (mine ? 0.35 : Math.min(0.35, songStep(song.notes.length) * 0.8)))
          weatherPen.globalAlpha = rings ? 1 : mine ? 0.9 : 0.4
          weatherPen.fillStyle = rings ? '#ffffff' : NOTES[n]
          circle(put, p.x, p.y, 15, rings ? 3 : 2)
        })
        const top = Math.round(sy(px(airEdges(game)[0]))) - 14
        const middleOf = Math.round(sx(px(DOOR.x)))
        song.notes.forEach((_, k) => {
          const x = middleOf + Math.round((k - (song.notes.length - 1) / 2) * 7)
          weatherPen.globalAlpha = 1
          weatherPen.fillStyle = '#1c1430'
          put(x - 1, top - 1, 6, 6)
          weatherPen.fillStyle = k < song.next ? GOLD.light : mine || k < song.heard ? '#ffffff' : VIOLET.pale
          if (k < song.next || (!mine && k < song.heard)) put(x, top, 4, 4)
          else for (const [dx, dy, w, h] of [[0, 0, 4, 1], [0, 3, 4, 1], [0, 0, 1, 4], [3, 0, 1, 4]]) put(x + dx, top + dy, w, h)
        })
        // The time left, as a line under the dots.
        if (mine) {
          const long = song.notes.length * 7 - 1
          weatherPen.fillStyle = song.wait < 1.3 ? '#ff8ab0' : '#ffe680'
          put(middleOf - Math.round(((song.notes.length - 1) / 2) * 7), top + 8, Math.round(long * Math.min(1, song.wait / SONG_WAITS)), 2)
        }
      }
      for (const pk of picks) {
        if ((pk.t += dt) < 0) continue
        const [x, y] = [sx(middle(pk.at).x), sy(middle(pk.at).y) - 3]
        weatherPen.globalAlpha = Math.max(0, 1 - pk.t / 0.5)
        weatherPen.fillStyle = '#ffffff'
        circle(put, x, y, 4 + pk.t * 50, 2)
        // Sung by her, it only rings; played by the hand, it bursts.
        if (pk.sung) continue
        for (let n = 0; n < (pk.gold ? 40 : 24); n++) {
          const [a, v] = [diceOf(pk.at * 31 + n, 1) * 2 * Math.PI, 30 + 45 * diceOf(pk.at * 31 + n, 2)]
          weatherPen.globalAlpha = Math.max(0, 1 - pk.t / 1.5)
          weatherPen.fillStyle = pk.gold ? [GOLD.light, GOLD.pale, VIOLET.light][n % 3] : [VIOLET.light, VIOLET.pale, '#ffffff'][n % 3]
          put(x + Math.cos(a) * v * pk.t, y + Math.sin(a) * v * pk.t + 45 * pk.t * pk.t, 2, n % 2 ? 2 : 1)
        }
      }
      picks = picks.filter((pk) => pk.t < 1.5)
      weatherPen.globalAlpha = 1
    }
    /** What lies in the garden, on the garden itself under the bees; or, while a game brings the dark, what shines through it on the weather's layer over them. */
    function fallen(which: 'old' | 'new' | 'night', t: number, on: CanvasRenderingContext2D, put: (x: number, y: number, w: number, h: number) => void, sx: (u: number) => number, sy: (u: number) => number) {
      // What a carpenter bee has dropped, and the night left behind: it hops as it lands, glints, and waits to be caught.
      const clump = iconPaint('goldenPuff')
      for (const d of game.drops ?? []) {
        if (which !== (d.puff ? 'night' : game.time - d.age > chaseFrom ? 'new' : 'old')) continue
        if (d.puff) {
          const [aura, img] = [auraPaint(7), puffPaint(d.puff)]
          const [x, y] = [Math.round(sx(px(d.x))), Math.round(sy(px(d.y)))]
          on.globalAlpha = 1
          on.drawImage(aura, x - (aura.width >> 1), y - (aura.height >> 1))
          on.drawImage(img, x - (img.width >> 1), y - (img.height >> 1))
          continue
        }
        const hop = still || d.age > 0.9 ? 0 : Math.abs(Math.sin((d.age / 0.45) * Math.PI)) * (d.age < 0.45 ? 14 : 5)
        const [qx, qy] = [Math.round(sx(px(d.x))), Math.round(sy(px(d.y)) - hop)]
        on.fillStyle = GOLD.light
        // Its glow goes once it lies still, or so many together would be one yellow cloud.
        on.globalAlpha = 0.3 * Math.max(0, Math.min(1, 2 - d.age))
        if (d.age < 2) disc(on, qx, qy, 7)
        on.globalAlpha = 1
        on.drawImage(clump, qx - (clump.width >> 1), qy - (clump.height >> 1))
        if (Math.sin(t * 5 + d.sway * 3) > 0.95) {
          on.fillStyle = '#ffffff'
          put(qx + 1, qy - 4, 5, 1)
          put(qx + 3, qy - 6, 1, 5)
        }
      }
    }
    /**
     * The shimmer, last of all on the weather's layer: its dark falls over everything, and only its own light glows through the night it brings. A shimmering puff waiting to be
     * caught darkens all but the light round itself, and sheds glitter on its way. As night falls, a thread of moonlight
     * runs to every flower, dark pollen glows, and at dawn it settles in the garden.
     */
    function glimmers(t: number, dt: number, put: (x: number, y: number, w: number, h: number) => void, sx: (u: number) => number, sy: (u: number) => number, wide: number, high: number) {
      const hue = (k: number) => HUES[((Math.floor(k) % HUES.length) + HUES.length) % HUES.length]
      const ring = game.ring
      const lone = game.puffs.filter((p) => p.kind === 'shimmer')
      const night = Math.max(NIGHT * dusk, 0.68 * gloom)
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
          weatherPen.fillStyle = MOONLIGHT[at % MOONLIGHT.length]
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
        if (p.kind !== 'dark' && p.kind !== 'shimmer') continue
        const share = p.kind === 'dark' ? Math.min(showing(p), p.age * 3) : shimmerShows(p)
        if (share <= 0) continue
        const [x, y] = [sx(px(p.x)), sy(px(p.y))]
        if (p.kind === 'dark') {
          // Dark pollen in its faint glow, which breathes, and now and then a glint of moonlight on it.
          const aura = auraPaint(still || Math.sin(t * 2.2 + p.sway * 3) > 0 ? 8 : 7)
          const img = puffPaint(p)
          weatherPen.globalAlpha = share
          weatherPen.drawImage(aura, Math.round(x - aura.width / 2), Math.round(y - aura.height / 2))
          weatherPen.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height / 2))
          if (!still && Math.sin(t * 3 + p.sway * 5) > 0.9) {
            weatherPen.fillStyle = '#ffffff'
            put(x + 2, y - 5, 1, 3)
            put(x + 1, y - 4, 3, 1)
          }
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
    }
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
      // Lying pollen is under the dusk of a call and the dark of the night, but for the gold of the chase that is on, and dark pollen by night. Once the dusk has lifted, all of it is under the bees again.
      if (game.call) chaseFrom = game.call.kind === 'carpenter' ? game.time - game.call.on - 0.05 : Infinity
      if (dusk || (!game.call && lamp.on < 0.02)) chaseFrom = Infinity
      // The layer keeps the garden's art pixels, lined up with them.
      const [wide, high] = [Math.ceil(innerWidth / dot) + 1, Math.ceil(innerHeight / dot) + 1]
      if (sky.width !== wide || sky.height !== high) {
        ;[sky.width, sky.height] = [wide, high]
        sky.style.width = `${wide * dot}px`
        sky.style.height = `${high * dot}px`
      }
      const clear = !queenOf(game) && !dusk && !gloom && !game.call && lamp.on < 0.02 && !hums.length && !loops.length && !game.song && !picks.length && !sparks.length && !blossoms.length && !springs.length && !scales.length && !game.sunflowers?.length && !sprouts.length && (!w || (w.rain <= 0 && !w.sun && !bolts.length && !w.snow && !w.eddies)) && !blows()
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
      if (w) weather(w, t, put, sx, sy, wide, high)
      spotlight(t, dt, put, sx, sy, wide, high)
      fallen('new', t, weatherPen, put, sx, sy)
      glimmers(t, dt, put, sx, sy, wide, high)
      if (dusk) fallen('night', t, weatherPen, put, sx, sy)
      nightBee(t, sx, sy)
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
      if (blows()) drawGale(weatherPen, wide, high)
      // The swirls of the wind, over its white lines: each a ribbon of silver in a shape of its own, shaded below so it
      // stands out, thick at its head and thinning out behind it, glittering along the way.
      if (!still) for (const e of w.eddies ?? []) {
        if (e.t < 0) continue
        const [head, way] = [eddyGone(e), eddyWay(e)]
        const spots: [number, number, number][] = []
        let before = NaN
        for (let back = 0; back < EDDY_TRAIL; back += 0.02) {
          const gone = head - back
          if (gone < 0 || gone > way) continue
          const [ex, ey] = eddyAt(e, gone)
          const [x, y] = [Math.round(sx(px(ex))), Math.round(sy(px(ey)))]
          if (y * 8192 + x === before) continue
          before = y * 8192 + x
          const left = Math.min(1, (1 - back / EDDY_TRAIL) * 2.2, (gone / way) * 8)
          if ((((x * 7 + y * 13) % 8) + 8) % 8 / 8 >= left) continue
          spots.push([x, y, back / EDDY_TRAIL])
        }
        weatherPen.globalAlpha = 1
        // Its shade lies on one side only, so it is a breath of air and no cord.
        weatherPen.fillStyle = '#4a70b8'
        for (const [x, y, far] of spots) if (far < 0.7) put(x, y + (far < 0.35 ? 2 : 1), far < 0.35 ? 2 : 1, 1)
        weatherPen.fillStyle = '#9cc4ff'
        for (const [x, y, far] of spots) {
          const thick = far < 0.35 ? 3 : far < 0.65 ? 2 : 1
          put(x - (thick >> 1), y - (thick >> 1), thick, thick)
        }
        weatherPen.fillStyle = '#ffffff'
        for (const [x, y, far] of spots) if (far < 0.65) put(x, y - (far < 0.35 ? 1 : 0), far < 0.35 ? 2 : 1, 1)
        // Glints that stay where the ribbon passed, each for a moment.
        for (let k = Math.ceil((head - EDDY_TRAIL) / 0.45); k * 0.45 < head; k++) {
          const gone = k * 0.45
          const age = (head - gone) / EDDY_TRAIL
          if (gone < 0 || gone > way || age > 0.9) continue
          const [ex, ey] = eddyAt(e, gone)
          const [x, y] = [Math.round(sx(px(ex))) + ((k * 7) % 11) - 5, Math.round(sy(px(ey))) + ((k * 5) % 11) - 5]
          const arm = age < 0.25 ? 2 : age < 0.6 ? 1 : 0
          put(x - arm, y, 2 * arm + 1, 1)
          put(x, y - arm, 1, 2 * arm + 1)
        }
      }
      if (blows() || w.eddies) clearPanels()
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
      for (const { x, y, on } of beamsOf(game)) {
        // Each beam comes down from the top of the screen onto its spot, and a pool of light on the garden round it.
        const [cx, cy] = [sx(px(x)), sy(px(y))]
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
        // The beam slants down from the upper left, the way all shadows in the garden fall, a pixel aside for every three down. Each band of it
        // comes down to the spot and rounds off into the pool, so its foot is an oval, not a straight cut; the
        // narrowest, brightest band comes down the middle.
        const aside = (y: number) => (y - cy) / 3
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
      }
      snowOver(w, t, put, sx, sy, wide, high)
      fadeOuts(t, sx, sy)
    }
    /** What fades away on the snow: silver gathered in, and the crystals nobody caught as the snow goes. */
    let fading: { what: 'crystal' | 'silver'; x: number; y: number; t: number }[] = []
    /** The crystals lying on the snow last time it was drawn: when it melts, they fade out where they lay. */
    let lying: { x: number; y: number }[] = []
    const FADES: Record<'crystal' | 'silver', number> = { crystal: 1.4, silver: 0.8 }
    function fadeOuts(t: number, sx: (u: number) => number, sy: (u: number) => number) {
      fading = fading.filter((f) => t - f.t < FADES[f.what])
      for (const f of fading) {
        const left = 1 - (t - f.t) / FADES[f.what]
        const [cx, cy] = [Math.round(sx(px(f.x))), Math.round(sy(px(f.y)))]
        const img = iconPaint(f.what === 'crystal' ? 'flakePuff' : 'silverPuff')
        if (f.what === 'crystal') {
          weatherPen.globalAlpha = left
          weatherPen.drawImage(halo(), cx - HALO, cy - HALO)
        }
        // Silver rises a little as it goes.
        const up = f.what === 'silver' ? Math.round((1 - left) * 3) : 0
        weatherPen.globalAlpha = 1
        const faint = speckled(img, left)
        weatherPen.drawImage(faint, cx - (img.width >> 1), cy - (img.height >> 1) - up)
      }
      weatherPen.globalAlpha = 1
    }
    /** Snow crystals just clicked: where, and when, for the flash of their bursting. */
    let shatters: { x: number; y: number; t: number }[] = []
    /** Seconds a snow crystal takes to come into being, pixel by pixel. */
    const CRYSTAL_COMES = 0.9
    /** How far a snow crystal's glow reaches, in pixels. */
    const HALO = 7
    let haloPaint: HTMLCanvasElement | undefined
    /** A snow crystal's glow: a round aura of pale blue, strongest at the middle, in three soft steps of pixels. */
    function halo(): HTMLCanvasElement {
      if (haloPaint) return haloPaint
      const c = (haloPaint = document.createElement('canvas'))
      c.width = c.height = 2 * HALO + 1
      const pen = c.getContext('2d')!
      for (let y = -HALO; y <= HALO; y++) for (let x = -HALO; x <= HALO; x++) {
        const d = Math.hypot(x, y)
        if (d > HALO + 0.3) continue
        pen.fillStyle = d < 3.5 ? 'rgba(140, 195, 255, 0.7)' : d < 5.5 ? 'rgba(115, 170, 245, 0.42)' : 'rgba(105, 155, 235, 0.2)'
        pen.fillRect(x + HALO, y + HALO, 1, 1)
      }
      return c
    }
    const SPECKLED = new WeakMap<HTMLCanvasElement, Map<number, HTMLCanvasElement>>()
    /** A picture with only some of its pixels there yet, so many of every hundred: each pixel has its own moment, so they come one by one and stay. */
    function speckled(img: HTMLCanvasElement, share: number): HTMLCanvasElement {
      const step = Math.max(1, Math.min(100, Math.ceil(share * 100)))
      const steps = SPECKLED.get(img) ?? new Map<number, HTMLCanvasElement>()
      SPECKLED.set(img, steps)
      let c = steps.get(step)
      if (c) return c
      c = document.createElement('canvas')
      ;[c.width, c.height] = [img.width, img.height]
      const pen = c.getContext('2d')!
      pen.drawImage(img, 0, 0)
      const picture = pen.getImageData(0, 0, c.width, c.height)
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (diceOf(x * 7.31 + y * 0.97, y * 3.3 + 5) * 100 >= step) picture.data[(y * c.width + x) * 4 + 3] = 0
      pen.putImageData(picture, 0, 0)
      steps.set(step, c)
      return c
    }
    /** How far the snow has come down, from 0 to 1, and back to 0 as it melts. */
    function snowShare(): number {
      const sn = game.weather?.snow
      if (!sn) return 0
      return sn.melt !== undefined ? Math.max(0, 1 - sn.melt / MELT_SECONDS) : Math.min(1, (sn.since ?? SNOW_COVERS) / SNOW_COVERS)
    }
    /** The moment in the snowfall snow starts to lie on a flower: one by one, each with a little drift landing at its foot. */
    const buriedAt = (at: number) => 0.22 + diceOf(at * 0.377, 23) * 0.4
    const SNOWED = new WeakMap<HTMLCanvasElement, HTMLCanvasElement[]>()
    /** A flower with snow lying on it, so many pixels deep: on every petal and leaf that faces up, white on top and pale blue below, the flower still showing under it. */
    function snowedOn(img: HTMLCanvasElement, deep: number): HTMLCanvasElement {
      let all = SNOWED.get(img)
      if (!all) SNOWED.set(img, (all = []))
      if (all[deep]) return all[deep]
      const c = (all[deep] = document.createElement('canvas'))
      ;[c.width, c.height] = [img.width, img.height]
      const pen = c.getContext('2d')!
      pen.drawImage(img, 0, 0)
      const picture = pen.getImageData(0, 0, c.width, c.height)
      const d = picture.data
      const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < c.width && y < c.height && d[(y * c.width + x) * 4 + 3] > 0
      // How far below the open air each pixel lies: snow fills the top of every surface, as deep as it has fallen.
      const below = new Int16Array(c.width * c.height)
      for (let x = 0; x < c.width; x++) for (let y = 0, n = 0; y < c.height; y++) below[y * c.width + x] = n = solid(x, y) ? n + 1 : 0
      const art = 1
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
        const n = below[y * c.width + x]
        // Thin stems take only a speck: snow lies on what is wide enough to hold it.
        if (!n || n > deep * art || !(solid(x - art, y) || solid(x + art, y))) continue
        const i = (y * c.width + x) * 4
        const [r, g, b] = n <= art ? [255, 255, 255] : n > (deep - 0.5) * art && deep > 1 ? [190, 208, 230] : [232, 240, 248]
        ;[d[i], d[i + 1], d[i + 2]] = [r, g, b]
      }
      pen.putImageData(picture, 0, 0)
      return c
    }
    const RGBA = (c: string, a = 255) => ((a << 24) | (parseInt(c.slice(5, 7), 16) << 16) | (parseInt(c.slice(3, 5), 16) << 8) | parseInt(c.slice(1, 3), 16)) >>> 0
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
    /** A tuft of snow: where it lies, how wide and high, and when in the snowfall it comes down; and whether a flake is seen falling onto it. */
    type Tuft = { x: number; y: number; rx: number; ry: number; at: number; falls: boolean }
    let pieces: Tuft[] = []
    let piecesFor = ''
    const blanket = document.createElement('canvas')
    let blanketFor = ''
    /**
     * All the snow there will be, laid out once for the sky and the garden as they are: many small tufts over the meadow,
     * near enough to run together as they fill out; and over every flower, packed close, so that it is buried.
     */
    function layOut(wide: number, high: number, sx: (u: number) => number, sy: (u: number) => number): Tuft[] {
      const patch = PATCH * ratio
      const flowers = game.plots.flatMap((p, at) => (p ? [at] : []))
      const key = `${wide} ${high} ${Math.round(sx(0))} ${Math.round(sy(0))} ${patch.toFixed(2)} ${flowers.join(',')}`
      if (key === piecesFor) return pieces
      piecesFor = key
      blanketFor = ''
      const all: Tuft[] = []
      let n = 0
      const roll = () => diceOf(n++ * 0.6113, 17)
      /** Tufts in a loose grid, each landing at its own moment. */
      const tufts = (x0: number, y0: number, w: number, h: number, cell: number, skip: number, from: number, to: number, big: number) => {
        for (let y = y0; y < y0 + h; y += cell * (0.8 + roll() * 0.4))
          for (let x = x0 + roll() * cell; x < x0 + w; x += cell * (0.7 + roll() * 0.6)) {
            if (roll() < skip) continue
            const rx = big * (2.5 + roll() * 3.5)
            all.push({ x: x + (roll() - 0.5) * cell, y: y + (roll() - 0.5) * cell, rx, ry: rx * (0.45 + roll() * 0.25), at: from + roll() * (to - from), falls: roll() < 0.45 })
          }
      }
      tufts(-8, -8, wide + 16, high + 16, 4.2, 0.02, 0.08, 0.85, 1.35)
      // The same snow lies over the garden as over the meadow: the tufts over a flower only come down together,
      // one flower after another. Round the hive a hollow is left in it, by `clearing`.
      const over = (at: number, p: Tuft, pad: number) => {
        const { x, y } = middle(at)
        const [cx, cy] = [sx(x), sy(y)]
        return p.x + p.rx * pad > cx - patch * 0.45 && p.x - p.rx * pad < cx + patch * 0.45 && p.y + p.ry * pad > cy - patch * 0.62 && p.y - p.ry * pad < cy + patch * 0.42
      }
      hiveAt = [Math.round(sx(middle(HIVE).x)), Math.round(sy(middle(HIVE).y))]
      for (const p of all) {
        const at = flowers.find((at) => over(at, p, 0))
        if (at !== undefined) [p.at, p.falls] = [buriedAt(at) + diceOf(p.x, p.y) * 0.2, diceOf(p.y, p.x) < 0.6]
      }
      pieces = all.sort((a, b) => a.at - b.at)
      // Here and there a blade of grass or a dry stalk pokes up through the snow.
      blades = []
      for (let k = Math.round((wide * high) / 1000); k > 0; k--) {
          const [x, y] = [Math.round(roll() * wide), Math.round(roll() * high)]
          blades.push({ x, y, tall: 2 + Math.floor(roll() * 3), lean: roll() < 0.3 ? -1 : roll() < 0.5 ? 1 : 0, dry: roll() < 0.25 })
        }
      return pieces
    }
    const SNOW = { lit: RGBA('#ffffff'), high: RGBA('#f6f9fd'), mid: RGBA('#e6eef7'), low: RGBA('#d2dfed'), rim: RGBA('#b9cbe0'), foot: RGBA('#93abc9'), shade: RGBA('#173d1f', 80) }
    /** How high in the snow each pixel lies, as far as it has come down: 0 is bare grass. */
    let depth = new Float32Array(0)
    /** Blades of grass and dry stalks poking up through the snow: where, how tall, which way they lean. */
    let blades: { x: number; y: number; tall: number; lean: number; dry: boolean }[] = []
    /** The hive's middle on the snow's layer. */
    let hiveAt = [0, 0]
    /**
     * The clearing the warm hive keeps in the snow: a rounded hollow with an uneven edge, never quite the same on two sides.
     * The snow thins towards it. Above, it ends close to the roof, so the foot of the flower standing there is covered.
     */
    function clearing(wide: number, high: number) {
      const [cx, cy] = hiveAt
      for (let y = Math.max(0, cy - 20); y <= Math.min(high - 1, cy + 20); y++)
        for (let x = Math.max(0, cx - 24); x <= Math.min(wide - 1, cx + 24); x++) {
          const [dx, dy] = [(x + 0.5 - cx) / 15.5, (y + 0.5 - cy) / 12.5]
          const a = Math.atan2(dy, dx)
          const edge = 0.97 + 0.05 * Math.sin(3 * a + 0.7) + 0.045 * Math.sin(5 * a + 2.1) + 0.03 * Math.sin(8 * a + 4)
          const d = (Math.abs(dx) ** 2.5 + Math.abs(dy) ** 2.5) ** 0.4 / edge
          const i = y * wide + x
          if (d < 1) depth[i] = 0
          else if (d < 1.3 && depth[i]) depth[i] *= 0.35 + 0.65 * ((d - 1) / 0.3)
        }
    }
    /** Fills every bare speck too small to show with snow, finding them as connected pieces of bare ground. */
    function fillSpecks(wide: number, high: number, least: number) {
      const seen = new Uint8Array(wide * high)
      const piece: number[] = []
      for (let start = 0; start < depth.length; start++) {
        if (depth[start] || seen[start]) continue
        piece.length = 0
        piece.push(start)
        seen[start] = 1
        for (let k = 0; k < piece.length && piece.length <= least; k++) {
          const i = piece[k]
          const [x, y] = [i % wide, (i / wide) | 0]
          for (const j of [x > 0 ? i - 1 : -1, x < wide - 1 ? i + 1 : -1, y > 0 ? i - wide : -1, y < high - 1 ? i + wide : -1])
            if (j >= 0 && !depth[j] && !seen[j]) {
              seen[j] = 1
              piece.push(j)
            }
        }
        // Bare ground up to this size is snowed over.
        if (piece.length > least) continue
        // Snow drifted in, level with what lies round it.
        for (const i of piece) depth[i] = Math.max(1, (depth[i - 1] || 0) * 0.5 + (i >= wide ? depth[i - wide] || 0 : 0) * 0.5)
      }
    }
    /** Bare ground within `reach` pixels of the snow is snowed over, the nearest first; the edge is ragged. */
    function closeIn(wide: number, high: number, reach: number) {
      const far = new Float32Array(wide * high).fill(Infinity)
      const queue: number[] = []
      for (let i = 0; i < depth.length; i++) if (depth[i]) {
        far[i] = 0
        queue.push(i)
      }
      for (let k = 0; k < queue.length; k++) {
        const i = queue[k]
        const [x, y] = [i % wide, (i / wide) | 0]
        for (const j of [x > 0 ? i - 1 : -1, x < wide - 1 ? i + 1 : -1, y > 0 ? i - wide : -1, y < high - 1 ? i + wide : -1])
          if (j >= 0 && far[j] === Infinity) {
            far[j] = far[i] + 1
            queue.push(j)
          }
      }
      for (const i of queue) {
        if (!far[i]) continue
        const [x, y] = [i % wide, (i / wide) | 0]
        if (far[i] + diceOf(x * 0.31, y * 0.53) * 2.5 > reach) continue
        depth[i] = Math.max(1, (x > 0 ? depth[i - 1] : 0) * 0.5 + (y > 0 ? depth[i - wide] : 0) * 0.5)
      }
    }
    /**
     * The snow as far as it has come down. The tufts are first heaped up together, each a mound, highest in its middle;
     * then the whole is shaded as one: so tufts that touch run into one drift, lit along its top, shaded on its
     * slopes, with a blue rim at its foot and a shadow on the grass below. Each tuft lands small and fills out.
     */
    function snowSheet(wide: number, high: number, share: number, lies: Tuft[]): HTMLCanvasElement {
      const level = Math.round(share * 60) / 60
      const key = `${wide} ${high} ${level}`
      if (key === blanketFor) return blanket
      blanketFor = key
      if (depth.length !== wide * high) depth = new Float32Array(wide * high)
      depth.fill(0)
      for (const p of lies) {
        if (p.at > level) break
        const grown = 0.5 + 0.5 * Math.min(1, (level - p.at) / 0.12)
        const [rx, ry] = [p.rx * grown, p.ry * grown]
        for (let y = Math.max(0, Math.floor(p.y - ry - 1)); y <= Math.min(high - 1, Math.ceil(p.y + ry + 1)); y++)
          for (let x = Math.max(0, Math.floor(p.x - rx - 1)); x <= Math.min(wide - 1, Math.ceil(p.x + rx + 1)); x++) {
            const [dx, dy] = [(x - p.x) / rx, (y - p.y) / ry]
            // Round above, flatter below, with a ragged rim.
            const d = dx * dx + (dy < 0 ? dy * dy : dy * dy * 1.6) + (diceOf(x * 1.37, y * 0.71) - 0.5) * 0.35
            if (d >= 1) continue
            const i = y * wide + x
            // A mound: highest a little above its middle, so its top faces the light.
            const h = (1 - d) * ry + (p.y - y) * 0.35 + 1
            if (h > depth[i]) depth[i] = h
          }
      }
      // As the snow thickens, the bare ground between the tufts is snowed over, bigger and bigger bits, until none is left.
      if (level > 0.35) fillSpecks(wide, high, Math.round(8 + 400 * ((level - 0.35) / 0.5) ** 2))
      // And what is still open closes in from its rims, raggedly, a little more at a time, until it is gone.
      if (level > 0.55) closeIn(wide, high, level >= 1 ? Infinity : 1 + 26 * ((level - 0.55) / 0.45) ** 2)
      clearing(wide, high)
      ;[blanket.width, blanket.height] = [wide, high]
      const pen = blanket.getContext('2d')!
      const picture = pen.createImageData(wide, high)
      const out = new Uint32Array(picture.data.buffer)
      const at = (x: number, y: number) => (x < 0 || y < 0 || x >= wide || y >= high ? 0 : depth[y * wide + x])
      for (let y = 0, i = 0; y < high; y++) for (let x = 0; x < wide; x++, i++) {
        const h = depth[i]
        if (!h) {
          // The grass in a drift's shadow: longer below a high one.
          if (at(x, y - 1) || at(x - 1, y - 1) || at(x, y - 2) > 3 || at(x, y - 3) > 5) out[i] = SNOW.shade
          continue
        }
        if (!at(x, y + 1)) out[i] = SNOW.foot
        else if (!at(x, y + 2)) out[i] = SNOW.rim
        else if (!at(x, y - 1)) out[i] = SNOW.lit
        else {
          // Lit where the snow rises toward the top, shaded where it falls away below: the slope by the heights above and below.
          const slope = at(x, y - 1) - at(x, y + 1) + (at(x - 1, y) - at(x + 1, y)) * 0.5
          const tone = 1.6 - slope * 0.9 + (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.8
          out[i] = tone > 2.1 ? SNOW.lit : tone > 1.3 ? SNOW.high : tone > 0.6 ? SNOW.mid : tone > 0 ? SNOW.low : SNOW.rim
        }
      }
      // The blades through the snow, standing up out of it as soon as snow lies round their foot: dark green, or straw if dry, with a speck of blue shadow.
      for (const b of blades) {
        if (!at(b.x, b.y)) continue
        for (let k = 0; k < b.tall; k++) {
          const [x, y] = [b.x + (k === b.tall - 1 ? b.lean : 0), b.y - k]
          if (x >= 0 && y >= 0 && x < wide && y < high) out[y * wide + x] = RGBA(b.dry ? (k ? '#c9a45c' : '#9b7a3a') : k === b.tall - 1 ? '#5fae3c' : '#2f6e2a')
        }
        if (b.x + 1 < wide && b.y < high) out[b.y * wide + b.x + 1] = SNOW.foot
      }
      pen.putImageData(picture, 0, 0)
      return blanket
    }
    /**
     * Snow: it settles over everything, the meadow and the garden alike, speck by speck, until hardly anything else shows.
     * Then snow crystals come up on it, glinting, to be clicked; at the melt it goes the way it came.
     */
    function snowOver(w: Weather, t: number, put: (x: number, y: number, w: number, h: number) => void, sx: (u: number) => number, sy: (u: number) => number, wide: number, high: number) {
      const sn = w.snow
      if (!sn) return
      const melting = sn.melt !== undefined
      const share = snowShare()
      weatherPen.globalAlpha = 1
      const lies = layOut(wide, high, sx, sy)
      weatherPen.drawImage(snowSheet(wide, high, share, lies), 0, 0)
      // The snow glitters, a pixel here and there catching the light for a moment.
      if (share > 0.7 && depth.length === wide * high)
        for (let k = Math.round((wide * high) / 500); k > 0; k--) {
          const phase = (t * 0.7 + diceOf(k, 31) * 9) % 3
          if (phase > 0.35) continue
          const [x, y] = [Math.floor(diceOf(k, 32) * wide), Math.floor(diceOf(k, 33 + Math.floor((t * 0.7 + diceOf(k, 31) * 9) / 3)) * high)]
          if (!depth[y * wide + x]) continue
          weatherPen.fillStyle = '#ffffff'
          put(x, y, 1, 1)
          if (phase < 0.18) {
            weatherPen.fillStyle = '#a9c8ea'
            put(x - 1, y, 1, 1)
            put(x + 1, y, 1, 1)
            put(x, y - 1, 1, 1)
            put(x, y + 1, 1, 1)
          }
        }
      // While it comes down, a flake is seen falling onto many of the pieces just before they lie there.
      // Falling snow passes behind the hive: none is drawn over it or touching its outline.
      const behindHive = (x: number, y: number) => Math.abs(x - hiveAt[0]) < 13 && y > hiveAt[1] - (queenOf(game) ? 18 : 13) && y < hiveAt[1] + 10
      if (!melting && share < 1) {
        const FALL = 0.1
        for (const p of lies) {
          if (p.at <= share) continue
          if (p.at > share + FALL) break
          if (!p.falls) continue
          const [x, y] = [p.x, p.y - p.ry - ((p.at - share) / FALL) * 46]
          if (behindHive(x, y)) continue
          weatherPen.fillStyle = '#ffffff'
          put(x, y, 2, 2)
          weatherPen.fillStyle = '#b9cbe0'
          put(x + 1, y + 1, 1, 1)
        }
      }
      // Flakes still coming down, thinning once it lies: white specks, now and then a bigger one.
      if (!melting) {
        const many = Math.round(((wide * high) / 1600) * (1 - 0.6 * Math.max(0, share - 0.6) / 0.4))
        for (let k = 0; k < many; k++) {
          const speed = 8 + 8 * diceOf(k, 4)
          const y = (t * speed + diceOf(k, 5) * (high + 6)) % (high + 6)
          const x = diceOf(k, 6) * wide
          if (behindHive(x, y)) continue
          weatherPen.fillStyle = '#ffffff'
          if (k % 5) put(x, y, 1, 1)
          else {
            put(x, y, 2, 2)
            weatherPen.fillStyle = '#c9d8ea'
            put(x + 1, y + 1, 1, 1)
          }
        }
      }
      // No snow on the hive itself, neither lying nor falling: whatever came over it is taken off again.
      {
        const { x, y } = middle(HIVE)
        weatherPen.globalCompositeOperation = 'destination-out'
        weatherPen.globalAlpha = 1
        for (const [img, up] of [[iconPaint('hive'), 1], ...(queenOf(game) ? [[iconPaint('crown'), 11]] : [])] as [HTMLCanvasElement, number][])
          weatherPen.drawImage(img, Math.round(sx(0)) + Math.round(x * ratio - img.width / 2), Math.round(sy(0)) + Math.round(y * ratio - up - img.height / 2))
        weatherPen.globalCompositeOperation = 'source-over'
      }
      // The crystals: each comes into being pixel by pixel where it lies, with a soft blue glow, and stays until it is clicked.
      const crystal = iconPaint('flakePuff')
      lying = []
      for (const p of game.puffs) {
        if (p.kind !== 'flake') continue
        lying.push({ x: p.x, y: p.y })
        const [cx, cy] = [Math.round(sx(px(p.x))), Math.round(sy(px(p.y)))]
        // Each comes a moment after the last, fades in pixel by pixel high up, and drifts slowly down.
        const age = p.age - diceOf(p.x * 3.1, p.y * 1.7) * 0.6
        if (age <= 0) continue
        // It comes into being one pixel after another, its glow with it, drifting the last few pixels down as it does.
        const shown = Math.min(1, age / CRYSTAL_COMES)
        const lift = Math.round((1 - shown) * 3)
        // Then it bobs where it lies, rising and sinking a pixel.
        const phase = t * 1.3 + p.sway * 5
        const bob = shown < 1 ? 0 : Math.sin(phase) > 0.4 ? -1 : Math.sin(phase) < -0.4 ? 1 : 0
        const [x, y] = [cx - (crystal.width >> 1), cy - (crystal.height >> 1) - lift + bob]
        weatherPen.globalAlpha = shown
        weatherPen.drawImage(halo(), cx - HALO, cy - HALO - lift + bob)
        weatherPen.globalAlpha = 0.55 * shown
        weatherPen.fillStyle = '#7d9cc6'
        put(cx - 2, cy + 4, 5, 1)
        weatherPen.globalAlpha = 1
        weatherPen.drawImage(shown < 1 ? speckled(crystal, shown) : crystal, x, y)
      }
      // A crystal clicked flashes apart along its six arms, white to ice-blue.
      shatters = shatters.filter((c) => t - c.t < 0.35)
      for (const c of shatters) {
        const age = (t - c.t) / 0.35
        const [cx, cy] = [Math.round(sx(px(c.x))), Math.round(sy(px(c.y)))]
        weatherPen.globalAlpha = 1 - age
        for (let k = 0; k < 6; k++) {
          const a = Math.PI / 2 + (k * Math.PI) / 3
          for (const [r, colour] of [[2 + age * 9, '#ffffff'], [age * 9, '#8fc0f4']] as const) {
            weatherPen.fillStyle = colour
            put(cx + Math.cos(a) * r, cy - Math.sin(a) * r, 1, 1)
          }
        }
      }
      // The silver from the crystals, drawn on top of the snow, dissolving pixel by pixel as it flies out;
      // all other pollen lies under the snow until it melts.
      for (const p of game.puffs) {
        if (!p.thrown) continue
        const img = puffPaint(p)
        const [cx, cy] = [Math.round(sx(px(p.x))), Math.round(sy(px(p.y)))]
        const left = 1 - Math.max(0, (p.age - 0.15) / (SILVER_HANGS - 0.15))
        if (left <= 0) continue
        weatherPen.globalAlpha = 1
        weatherPen.drawImage(left < 1 ? speckled(img, left) : img, cx - (img.width >> 1), cy - (img.height >> 1))
      }
      weatherPen.globalAlpha = 1
      clearPanels()
    }
    /** The game's own panels stay clear of the weather, to be read and used. */
    function clearPanels() {
      for (const el of document.querySelectorAll('header .panel, aside .panel, footer button')) {
        const r = el.getBoundingClientRect()
        weatherPen.clearRect(Math.floor(r.left / dot), Math.floor(r.top / dot), Math.ceil(r.width / dot) + 1, Math.ceil(r.height / dot) + 1)
      }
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

    /** The shadows of the hive and every flower, on a layer of their own, so where two meet it gets no darker; painted anew only when a flower changes. */
    const shade = document.createElement('canvas')
    let shadeFor = ''
    function shadows() {
      const corner = (img: HTMLCanvasElement, x: number, y: number): [number, number] => [Math.round((x + aside) * ratio - img.width / 2), Math.round(y * ratio - img.height / 2)]
      const share = game.weather?.snow ? snowShare() : 0
      const casts: [HTMLCanvasElement, number][] = []
      let key = `${canvas.width} ${aside}`
      game.plots.forEach((p, at) => {
        // One still to land has none yet, but the flower it takes the place of has; and one buried under the snow has none.
        const coming = p && flights.find((f) => f.at === at && !f.held)
        if (!p || at === HIVE || (coming && !coming.over) || (share && share >= buriedAt(at) + 0.3)) return
        const [id, grown] = coming ? [coming.over!, 1] : [p.species, p.grown]
        casts.push([flowerPaint(id, grown), at])
        key += ` ${at} ${id} ${growthStage(grown)}`
      })
      if (key !== shadeFor) {
        shadeFor = key
        ;[shade.width, shade.height] = [canvas.width, canvas.height]
        const pen = shade.getContext('2d')!
        for (const [img, at] of casts) castShadow(pen, img, ...corner(img, middle(at).x, middle(at).y - ART))
        castHive(pen, ...corner(iconPaint('hive'), middle(HIVE).x, middle(HIVE).y - ART))
      }
      ctx.globalAlpha = SHADOW_DARK
      ctx.drawImage(shade, 0, 0)
      // Darkest of all under the hive, between its feet.
      const [left, top] = corner(iconPaint('hive'), middle(HIVE).x, middle(HIVE).y - ART)
      ctx.fillStyle = '#10190f'
      ctx.fillRect(left + 2, top + 16, 16, 1)
      ctx.globalAlpha = 1
    }
    function flowers(t: number) {
      const bent = swings()
      shadows()
      game.plots.forEach((p, at) => {
        if (at === HIVE) {
          const { x, y } = middle(at)
          stamp(hivePaint(ease(land.wake, 0, 0.75)), x, y - ART)
          if (queenOf(game)) stamp(iconPaint('crown'), x, y - 11 * ART)
        }
        const { x, y } = middle(at)
        const tuft = at === HIVE ? undefined : tuftOf(p, at)
        if (tuft) stamp(tuft.back, x, y)
        const before = () => tuft && stamp(tuft.front, x, y)
        if (!p) return before()
        // A seed on its way here: the flower it takes the place of stands until it lands.
        const coming = flights.find((f) => f.at === at && !f.held)
        if (coming) {
          if (coming.over) stamp(flowerPaint(coming.over, 1), x, y - ART)
          return before()
        }
        // A breath of wind crosses the garden now and then: each head nods one pixel over as it passes, and back.
        const passing = (t * 2 - (at % SIDE) - 0.35 * Math.floor(at / SIDE)) % 16
        const lean = !still && !blows() && ((passing > 0 && passing < 1.6) || (passing > 2.6 && passing < 3.6)) ? 1 : 0
        // Woken by a power: a warm flash round it that fades, as bright as the wake was strong. Set off by lightning or
        // an orchid's spark it has none: it blazes up itself, below.
        const [flash, shines] = [p.flash ?? 1, 0.7]
        const since = performance.now() / 1000 - (strikes.get(at) ?? -9)
        if (since > 1.5 && p.woke !== undefined && p.woke < shines && flash > 0.05 && flash <= 1)
          glow(x, y - 8, 84, '#fff2b0', 0.32 * flash * (1 - p.woke / shines))
        // It shakes as it throws off another's seed.
        const shaken = t - (shakes.get(at) ?? -9)
        // Snow settles on it, deeper and deeper as it falls, and thins away again as it melts.
        const snowed = game.weather?.snow ? Math.min(4, Math.floor(((snowShare() - buriedAt(at) + 0.12) / 0.3) * 4)) : 0
        // Once all its snow has come down it is buried: between the tufts only grass shows.
        if (game.weather?.snow && snowShare() >= buriedAt(at) + 0.3) return before()
        const own = flowerPaint(p.species, p.grown, lean)
        const dye = flashes.get(at)
        const worn = dye && t - dye.t < FLASH ? dyedPaint(own, dye.what) : own
        const img = snowed > 0 ? snowedOn(worn, snowed) : worn
        // It hops for joy as heather passes.
        const hops = !still && (springs.some((w) => ((since) => since > 0 && since < 0.22)(passed(w, WAVE_SPEED, (at % SIDE) + 0.5, Math.floor(at / SIDE) + 0.5))))
        const bend = (bent.get(at) ?? 0) + leanAt(((at % SIDE) - (SIDE - 1) / 2) * PATCH_ART, (Math.floor(at / SIDE) - (SIDE - 1) / 2) * PATCH_ART)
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
        bud(p, x + 32 + Math.round(bend * 0.3) * ART, y + 16, t)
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
      // What the snow has frozen is there to see until it is covered.
      const frozen = snowedIn(game) ? game.weather!.snow!.under : []
      for (const p of [...frozen, ...game.puffs]) {
        // A shimmering one is drawn over the dark it brings, in `glimmers`, dark pollen over the night, and a snowflake over the snow.
        if (p.kind === 'shimmer' || p.kind === 'dark' || p.kind === 'flake' || p.thrown) continue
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
        if (p.kind === 'scarlet' && share >= 1 && (t * 0.9 + p.sway) % 1.5 < 0.25) twinkle(x - 6, y - 6, 3, '#ffffff')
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
    }
    function honeybees(t: number) {
      for (const b of game.bees) {
        if (b.rest > 0) continue
        const bob = still ? 0 : Math.sin(t * 9 + b.x) * 3
        const img = enters(gathererPaint('honeybee', b.full > 0), b.x)
        if (img) stamp(img, px(b.x), px(b.y) + bob, b.left)
      }
    }

    /** The bumblebees: up in the air, or sitting on a flower and rocking a pixel now and then as they drink. */
    function pollinators(t: number) {
      game.pollinators.forEach((b, k) => {
        const img = enters(beePaint('bumblebee'), b.x)
        if (b.rest > 0 || b.home !== undefined || b.doing || !img) return
        const sway = still ? 0 : b.sits > 0 ? (Math.sin(t * 5 + k * 2) > 0.6 ? ART : 0) : Math.sin(t * 7 + k * 2) * 4
        stamp(img, px(b.x), px(b.y) + sway, b.left)
      })
    }

    /** The queen on a flight: big and golden. */
    function queenFlying(t: number) {
      const q = queenOf(game)
      const f = q?.flight
      if (!f || f.t >= (f.home ?? Infinity)) return
      const [x, y] = [px(f.x), px(f.y) + (still ? 0 : Math.sin(t * 6) * 4)]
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
      const img = beePaint(c.kind === 'bumblebee' ? 'bumblebee' : c.kind === 'carpenter' ? 'carpenter-bee' : c.kind === 'orchid' ? 'orchid-bee' : c.kind === 'emerald' ? 'emerald-bee' : c.kind === 'night' ? 'night-bee' : 'mason-bee')
      const left = 'left' in b ? b.left : Math.cos(b.way) < 0
      const buzzes = c.kind === 'carpenter' || (c.kind === 'bumblebee' && !!c.swipe)
      const hop = still || buzzes || c.kind === 'bumblebee' ? 0 : Math.max(0, Math.sin(t * 7)) * 6
      // A carpenter bee's hum shakes her, the faster the more she has been clicked.
      const [x, y] = [px(b.x) + (buzzes && !still && Math.sin(t * (30 + (c.hits ?? 0) * 2)) > 0 ? ART : 0), px(b.y) - hop]
      const color = c.kind === 'carpenter' || c.kind === 'bumblebee' ? GOLD.light : c.kind === 'orchid' ? '#f0a0ff' : c.kind === 'emerald' ? '#5cf0a0' : c.kind === 'night' ? '#b8a0ff' : '#9ad0ff'
      if (buzzes) glow(x, y, 48 + (c.hits ?? 0) * 1.4, GOLD.light, 0.4)
      const edge = whitened(img, Math.sin(t * 6) > 0 ? '#fffbe0' : color)
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) stamp(edge, x + dx * ART, y + dy * ART, left)
      stamp(img, x, y, left)
      clockRing(ctx, Math.round(px(b.x) * ratio), Math.round(px(b.y) * ratio), 14, c.t / c.of, color)
      for (let k = 0; k < 4; k++) if ((k + Math.floor(t * 5)) % 3) twinkle(px(b.x) + 78 * Math.cos(t * 1.6 + k * 1.57), px(b.y) + 78 * Math.sin(t * 1.6 + k * 1.57), 4, k % 2 ? color : '#fffbe0')
      const buzzed = c.kind === 'bumblebee' && c.hits
      if (buzzed) write(`+${formatNumber(c.given ?? 0)}`, px(b.x), px(b.y) - 56, 26, '#fff2b0')
      if (c.hits) write(`${c.hits}`, px(b.x), px(b.y) - (buzzed ? 92 : 66), 30 + Math.min(CHASE_FULL, c.hits) * 0.5, '#ffe680')
    }
    /**
     * The bees' games on the garden: the circles drawn round a mason bee, counted; an emerald bee
     * dragged, the flowers she has flown over marked and the one she is for lit up; and the flowers she has charged, glinting green.
     */
    function gameMarks(t: number) {
      const ring = game.circles
      if (ring) {
        const [x, y] = [px(ring.x), px(ring.y)]
        glow(x, y, 48 + Math.min(40, ring.count * 4), SKY.light, 0.35)
        clockRing(ctx, Math.round(x * ratio), Math.round(y * ratio), 14, ring.t / ring.of, SKY.light)
        if (ring.count) write(`${ring.count}`, x, y - 66, 34 + Math.min(26, ring.count * 1.5), '#e4f2ff')
      }
      if (!still) game.plots.forEach((p, at) => {
        if (!p?.charged || Math.sin(t * 5 + at) < 0) return
        const m = middle(at)
        twinkle(m.x + 30 * Math.cos(t * 2 + at), m.y - 26 + 12 * Math.sin(t * 3 + at), 4, at % 2 ? '#5cf0a0' : '#d8ffe4')
      })
    }
    /** Orchid and mason bees about their work, the night bee by day, and emerald bees, a trail of green glints behind them. */
    function wanderers(t: number) {
      const called = game.call ? callerOf(game) : undefined
      const go = (kind: BeeId, b: { x: number; y: number; left: boolean; home?: number }, k: number, sits = false) => {
        if (b.home !== undefined) return
        const img = enters(beePaint(kind), b.x)
        if (b !== called && img) stamp(img, px(b.x), px(b.y) + (still ? 0 : sits ? (Math.sin(t * 4 + k) > 0.6 ? ART : 0) : Math.sin(t * 8 + k * 2) * 4), b.left)
      }
      game.orchids.forEach((b, k) => go('orchid-bee', b, k, b.at >= 0 && b.sits < 1.2))
      game.masons.forEach((b, k) => go('mason-bee', b, k + 5))
      game.emeralds.forEach((b, k) => {
        if (b.home !== undefined) return
        for (let n = 1; n < 6 && !((b.sits ?? 0) > 0); n++) if ((n + Math.floor(t * 7)) % 2) twinkle(px(b.x) - Math.cos(b.way) * (18 + n * 11), px(b.y) - Math.sin(b.way) * (18 + n * 11) + Math.sin(t * 5 + n * 2) * 4, n < 3 ? 4 : 3, n % 2 ? '#5cf0a0' : '#d8ffe4')
        go('emerald-bee', { x: b.x, y: b.y, left: Math.cos(b.way) < 0 }, k + 9, (b.sits ?? 0) > 0)
      })
      if (game.nightBee && game.shimmer <= 0) go('night-bee', game.nightBee, 13, game.nightBee.sits > 0)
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
      // A ring closes in on her: gold is the moment to click.
      const off = b.closes - b.age
      const ring = (r: number, w: number) => {
        const dots = Math.round(2 * Math.PI * r * 1.4)
        for (let k = 0; k < dots; k++) weatherPen.fillRect(Math.round(x + Math.cos((k / dots) * 2 * Math.PI) * r), Math.round(y + Math.sin((k / dots) * 2 * Math.PI) * r), w, w)
      }
      const now = Math.abs(off) <= NIGHT_PERFECT
      weatherPen.globalAlpha = Math.min(1, b.age / 0.1, (b.life - b.age) / 0.1)
      weatherPen.fillStyle = now ? '#ffd23a' : '#ffffff'
      ring(14, 2)
      weatherPen.fillStyle = now ? '#ffd23a' : '#b48aff'
      ring(15 + 36 * Math.max(0, off / b.closes), 2)
      weatherPen.globalAlpha = 1
    }

    /** The swarm that streams after the queen: each bee keeps its place along her way, and weaves about it. */
    function swarm(t: number) {
      const f = queenOf(game)?.flight
      if (!f) return
      const own = (k: number, n: number) => ((Math.sin(k * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1
      const img = gathererPaint('honeybee', true)
      for (let k = SWARM; k > 0; k--) {
        const late = 0.5 + (k / SWARM) * SWARM_LONG
        // Not yet out of the hive, or already in.
        if (late > f.t - (f.from ?? 0) || f.t - late >= (f.home ?? Infinity)) continue
        const [at, before] = [queenAt(f.t - late, wide), queenAt(f.t - late - 0.05, wide)]
        const loose = still ? 0 : 0.12 + Math.min(0.26, k * 0.012)
        const x = SIDE / 2 + at.x + Math.sin(t * (2 + own(k, 1) * 3) + k) * loose
        const y = SIDE / 2 + at.y + Math.cos(t * (2 + own(k, 2) * 3) + k * 2) * loose * 0.7
        const bee = enters(img, x)
        if (bee) stamp(bee, px(x), px(y), at.x < before.x)
      }
    }

    /** The carpenter bees: about the garden, and trembling in a glow as one lets go of her great hum. */
    function scouts(t: number) {
      game.scouts.forEach((b, k) => {
        if (b.doing === 'call' || b.home !== undefined) return
        const [x, y] = [px(b.x), px(b.y)]
        const great = b.doing === 'buzz'
        const share = great ? 1 : showing({ x: b.x, y: b.y, sway: k * 0.13 })
        const img = faded(beePaint('carpenter-bee'), share)
        if (!img) return
        if (great) glow(x, y, 45 * Math.max(0, 1 - (b.circled ?? 0) / HUM_SECONDS), GOLD.light, 0.4)
        const sway = still ? 0 : (b.sits ?? 0) > 0 ? (Math.sin(t * 5 + k) > 0.6 ? ART : 0) : Math.sin(t * 11 + k * 3) * 3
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
    let was = { rain: false, sun: false, seed: false }
    function happenings(dt: number) {
      const w = game.weather
      const now = { rain: (w?.rain ?? 0) > 0, sun: !!w?.sun, seed: !!game.seed }
      for (const k of ['rain', 'sun', 'seed'] as const) if (now[k] && !was[k]) chime(k)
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
        } else if (n.kind === 'snow') {
          chime('glimmer')
        } else if (n.kind === 'gathered') {
          for (const p of n.spots) scatter(px(p.x), px(p.y), '#e8f0ff', 3)
          const [x, y] = [n.spots.reduce((a, p) => a + p.x, 0) / n.spots.length, n.spots.reduce((a, p) => a + p.y, 0) / n.spots.length]
          words.push({ text: `+${formatNumber(n.pollen)}`, x: px(x), y: px(y) - 16, life: 1, size: 24, color: '#e8f0ff' })
        } else if (n.kind === 'shattered') {
          chime('glimmer')
          shatters.push({ x: n.x, y: n.y, t })
        } else if (n.kind === 'melt') {
          chime('shimmer')
          for (const c of lying) fading.push({ what: 'crystal', x: c.x, y: c.y, t })
          lying = []
          for (let k = 0; k < 30; k++) scatter(EDGE + Math.random() * (SIZE - 2 * EDGE), EDGE + Math.random() * (SIZE - 2 * EDGE), '#e8f4ff', 1)
        } else if (n.kind === 'shimmer') chime('shimmer')
        else if (n.kind === 'sunflower') chime('comet')
        else if (n.kind === 'shed') {
          // The flower shakes and flashes in the colour of what it gives.
          if (n.what === 'golden') chime('gold')
          shakes.set(n.at, t)
          flashes.set(n.at, { what: n.what, t })
          scatter(middle(n.at).x, middle(n.at).y - 12, SHED_COLOR[n.what], 6)
        } else if (n.kind === 'circle') {
          nightNote(n.count - 1)
          loops.push({ x: n.x, y: n.y, loop: n.loop, t: 0 })
          for (const at of n.at) {
            shakes.set(at, t)
            scatter(middle(at).x, middle(at).y - 10, '#ffd860', 4)
          }
        } else if (n.kind === 'circled') {
          if (n.count) chime('gift')
        } else if (n.kind === 'linked') {
          nightNote(n.k)
          scatter(middle(n.at).x, middle(n.at).y - 10, '#5cf0a0', 12)
          scatter(middle(n.at).x, middle(n.at).y - 10, GOLD.light, 6)
        } else if (n.kind === 'charged') {
          if (n.done) chime('gift')
          for (const at of n.done ? n.goals : []) scatter(middle(at).x, middle(at).y - 10, '#5cf0a0', 8)
          if (!n.done) scatter(mouse.x, mouse.y, '#c8b8a0', 4)
        }
        else if (n.kind === 'bloom') {
          chime('bloom')
          blossoms.push({ x: n.x, y: n.y, seeds: n.seeds.map((s) => ({ ...s, x: (s.x - n.x) * PATCH_ART, y: (s.y - n.y) * PATCH_ART })), t: 0 })
        } else if (n.kind === 'shoots') {
          chime('bloom')
          sprouts.push({ what: n.what, x: n.x, y: n.y, t: 0 })
        } else if (n.kind === 'wave') {
          chime('wave')
          springs.push({ ...n.wave, end: n.wave.left, seed: Math.floor(Math.random() * 1000) })
        }
        else if (n.kind === 'lift') scatter(px(n.x), px(n.y), PUFF_HUES[n.hue][1], n.hue >= PUFF_HUES.length - 1 ? 8 : 3)
        else if (n.kind === 'spark') sparks.push({ path: n.path, t: 0, seed: Math.random() * 100 })
        else if (n.kind === 'crowned') chime('crowned')
        else if (n.kind === 'call') chime('call')
        else if (n.kind === 'answered') {
          chime('gift')
          for (const c of ['#fffbe0', n.by === 'orchid' ? '#e88af4' : n.by === 'night' ? '#b8a0ff' : n.by === 'emerald' ? EMERALD.light : n.by === 'bumblebee' ? GOLD.light : '#8ac4ff']) scatter(px(n.x), px(n.y), c, 12)
        } else if (n.kind === 'song') chime('call')
        else if (n.kind === 'note' || n.kind === 'played') {
          nightNote(n.k)
          picks.push({ at: n.at, t: 0, sung: n.kind === 'note' })
        } else if (n.kind === 'sung') {
          if (n.done) {
            chime('gift')
            for (const at of n.kin) picks.push({ at, t: -0.3, gold: true })
          } else {
            // The flower that was next rings alone.
            chime('dawn')
            picks.push({ at: n.at, t: 0, sung: true })
            for (const at of n.kin) scatter(middle(at).x, middle(at).y - 20, '#c8b8a0', 3)
          }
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
          chime(n.power ? 'gift' : 'catch')
        } else if (n.kind === 'buzzedOut') words.push({ text: `+${formatNumber(n.pollen)}`, x: px(n.x), y: px(n.y) - 56, life: 1.4, size: 30, color: '#fff2b0' })
        else if (n.kind === 'unheard') scatter(px(n.x), px(n.y), '#c8b8a0', 4)
        else if (n.kind === 'gem') {
          chime('pop')
          scatter(px(n.x), px(n.y), '#5cf0a0', 14)
        } else if (n.kind === 'caughtNight') {
          nightNote(n.count - 1)
          scatter(px(n.x), px(n.y), HUES[n.count % HUES.length], 16)
          if (n.perfect) scatter(px(n.x), px(n.y), GOLD.light, 16)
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
        } else if (n.kind === 'silvered') scatter(px(n.x), px(n.y), '#f4f8ff', 5)
        else if (n.kind === 'gust') {
          chime('gust')
          if (!still) gale.t = 0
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
      gameMarks(t)
      aside = 0
      gale.t += dt
      skies(t)
      hushed = Math.max(0, Math.min(1, hushed + (game.night ? 5 : -2) * dt))
      // While it shimmers: how many times over the hand earns, over the hive, once it has begun to climb.
      if (!game.night && game.shimmer > 0 && game.ring?.caught) write(`×${shimmerHand(game).toFixed(1)}`, px(DOOR.x), px(DOOR.y) - 84, 34, HUES[Math.floor(t * 8) % HUES.length])
      // Pollen first, lying and in the air, and all bees over it.
      const lie = (x: number, y: number, w: number, h: number) => ctx.fillRect(Math.round(x), Math.round(y), w, h)
      const at = (units: number) => units * ratio
      fallen('old', t, ctx, lie, at, at)
      if (!dusk) fallen('night', t, ctx, lie, at, at)
      ctx.globalAlpha = 1
      air(t)
      // The snow settles below the bees as they fly home, and melts below them as they come out.
      if (game.weather?.snow) {
        const box = canvas.getBoundingClientRect()
        brush = weatherPen
        ;[brushX, brushY] = [Math.round(box.left / dot), Math.round(box.top / dot)]
        weatherPen.globalAlpha = 1
      }
      honeybees(t)
      pollinators(t)
      scouts(t)
      wanderers(t)
      swarm(t)
      queenFlying(t)
      brush = ctx
      ;[brushX, brushY] = [0, 0]
      calling(t)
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
