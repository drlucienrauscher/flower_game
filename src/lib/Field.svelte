<script lang="ts">
  // The garden itself, on one canvas over the meadow: flowers, their buds, pollen and bees, and everything
  // the mouse does there. A click catches pollen, opens a bud and picks a flower; one in the hand is put down.
  import { flushSync, onMount } from 'svelte'
  import { formatNumber } from './format'
  import {
    BEAM_SPEED, CHIME_GAP, DOOR, HIVE, queenAway, queenOf, SIDE, airEdges, beeKind, boostOf, budSize, isNewBud, isOpen, move, openBud, plantFirst, rank, ringOf, rowCol, swapTimes, ringAt, sunAt, sweep, brushes, handReach, driftAt, sow, sowNear, letGo, wish, wishOf, kindOf, canWish, takeMeadowSeed, burstSeed, DRIFT_SECONDS,
  } from './garden'
  import { POLLEN, beePaint, budPaint, faded, flowerPaint, iconPaint, pollinatorPaint, puffPaint, scoutPaint } from './paint'
  import { chime, ring } from './sound.svelte'
  import { SPECIES, familyOf, speciesIn } from './species'
  import type { News, Plant } from './garden'
  import type { FamilyId } from './species'
  import { game, news, refresh, replaceWithSeed, stopPulling, ui, view } from './store.svelte'
  import ReplaceAsk from './ReplaceAsk.svelte'
  import WishAsk from './WishAsk.svelte'
  import { LINGER, RAIN_SECONDS, SUN_WIDE } from './skills'
  import { dotFor, pixel } from './dot.svelte'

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
  let words: { text: string; x: number; y: number; life: number; size: number; color: string }[] = []
  let bits: { x: number; y: number; vx: number; vy: number; life: number; color: string; size: number }[] = []
  let streaks: { x: number; y: number; life: number; long: number }[] = []

  /** The flowers' powers being shown, each with the seconds since it was used. */
  let powers: (Extract<News, { kind: 'power' }> & { t: number })[] = []
  /** Each family's colour, for the light of its power. */
  const POWER_COLOR: Record<FamilyId, string> = {
    daisy: '#ffe680', tulip: '#ff9ab8', rose: '#ff7aa0', lily: '#bfe8ff', bell: '#d8c4ff', iris: '#fff6c0',
  }
  /** How long each power shows, in seconds. */
  const POWER_SHOWS: Record<FamilyId, number> = { daisy: 0.9, tulip: 1.2, rose: 1.3, lily: 1.1, bell: 0.8, iris: 1.4 }
  /** How long a power shows: light for as long as it runs, and a while after. */
  const showsFor = (n: { family: FamilyId; delays?: number[] }) => (n.delays ? Math.max(...n.delays) / BEAM_SPEED + 0.9 : POWER_SHOWS[n.family])

  /** New flowers on their way from their bud to their patch. */
  let flights: { from: number; at: number; t: number }[] = []

  const RAINBOW = ['#ffd0e8', '#fff6c0', '#c8ffd8', '#c0e8ff', '#e0d0ff']
  /** The rainbow after a shower, from its outside in. */
  const BOW = ['#ff6a6a', '#ffa64a', '#ffe060', '#7ad86a', '#6aa8ff', '#a888ff']
  /** When the rainbow showing came out. */
  let rainbowFrom: number | undefined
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
  function point(e: PointerEvent) {
    const box = canvas.getBoundingClientRect()
    mouse = { x: ((e.clientX - box.left) * SIZE) / box.width, y: ((e.clientY - box.top) * SIZE) / box.height }
    onField = e.target === canvas
    if (ui.carrying && Math.hypot(mouse.x - pickedAt.x, mouse.y - pickedAt.y) > 12) dragged = true
    const [c, r] = [Math.floor(spot().x), Math.floor(spot().y)]
    const at = r >= 0 && c >= 0 && r < SIDE && c < SIDE ? r * SIDE + c : -1
    const over = isOpen(game, at) ? at : -1
    if (ui.hover !== over) ui.hover = over
  }
  const spot = () => ({ x: (mouse.x - EDGE) / PATCH + lo, y: (mouse.y - EDGE) / PATCH + lo })

  /** Catch all pollen within reach of the cursor: what was caught. */
  function catchAt(x: number, y: number) {
    const { pollen, caught } = sweep(game, x, y, Math.random, news)
    if (caught.length) {
      const gold = caught.some((p) => p.kind === 'golden')
      for (const p of caught) scatter(px(p.x), px(p.y), p.kind === 'golden' ? '#ffc21a' : p.from ? POLLEN[p.from][1] : '#fff2b0', p.kind === 'golden' ? 14 : 5)
      words.push({ text: `+${formatNumber(pollen)}`, x: mouse.x, y: mouse.y - 16, life: 1, size: gold ? 34 : 24, color: gold ? '#ffd02a' : '#fff2b0' })
      chime(gold ? 'gold' : 'catch')
      refresh()
    }
    return caught
  }

  /** Where a seed was picked up, and whether it has been dragged since: then letting go of the button drops it. */
  let pickedAt = { x: 0, y: 0 }
  let dragged = false
  /** Put the seed in the hand down: on an empty patch it is planted; on a flower, the player is asked first. */
  function drop() {
    const id = ui.carrying
    const at = ui.hover
    ui.carrying = 0
    dragged = false
    const seed = game.drifts.find((d) => d.id === id)
    // Dropped on a flower of its own kind there is nothing to ask: it takes root on the nearest free patch.
    const home = at >= 0 && seed && game.plots[at]?.species === seed.species ? sowNear(game, id, at, news) : -2
    if (home >= 0) {
      scatter(middle(home).x, middle(home).y, '#ffd0e8', 18)
      chime('plant')
    } else if (at < 0 || home === -1) letGo(game, id)
    else if (game.plots[at]) {
      ui.carrying = id
      ui.replacing = { seed: id, at }
    } else if (sow(game, id, at, news)) {
      scatter(middle(at).x, middle(at).y, '#ffd0e8', 18)
      chime('plant')
    }
    refresh()
  }
  /** Letting go of a seed: dragged, it is put down where the cursor is; only clicked, it roots on the nearest free patch. */
  const patchOf = (x: number, y: number) => Math.max(0, Math.min(SIDE - 1, Math.floor(y))) * SIDE + Math.max(0, Math.min(SIDE - 1, Math.floor(x)))
  /** The flowers a free patch can be kept for: one per family in the garden, as its next bud will grow it. */
  function wishKinds() {
    const families = [...new Set(game.plots.flatMap((p) => (p ? [familyOf(p.species)] : [])))]
    return families.map((family) => {
      const species = shownKind(family)
      return { family, species, name: SPECIES.find((x) => x.id === species)!.name }
    })
  }
  /** A family's next flower as the player knows it: the newest found, while the one to come is still a secret. */
  function shownKind(family: FamilyId) {
    const next = kindOf(game, family)
    return game.codex.includes(next) ? next : (speciesIn(family).filter((x) => game.codex.includes(x.id)).at(-1)?.id ?? next)
  }
  function pickWish(family: FamilyId | null) {
    if (wish(game, ui.wishing, family)) chime(family ? 'plant' : 'close')
    ui.wishing = -1
    refresh()
  }

  function up() {
    if (!ui.carrying || ui.replacing) return
    if (dragged) return drop()
    const id = ui.carrying
    const seed = game.drifts.find((d) => d.id === id)
    ui.carrying = 0
    // Clicked, it roots on the nearest free patch (a new family's by the hive); with no room it bursts into pollen.
    const home = seed ? sowNear(game, id, seed.meadow ? HIVE : patchOf(seed.x, seed.y), news) : -1
    if (home >= 0) {
      scatter(middle(home).x, middle(home).y, '#ffd0e8', 18)
      chime('plant')
    } else if (seed?.meadow) letGo(game, id)
    else if (seed) {
      const [x, y] = [px(seed.x), px(seed.y)]
      if (burstSeed(game, id)) {
        scatter(x, y, POWER_COLOR[familyOf(seed.species)], 14)
        chime('pop')
      } else letGo(game, id)
    }
    refresh()
  }

  function down(e: PointerEvent) {
    if (e.button) return
    point(e)
    const at = ui.hover
    const { x, y } = spot()
    if (ui.replacing || ui.carrying) return
    // A click anywhere else closes the flower picker.
    if (ui.wishing >= 0) {
      ui.wishing = -1
      refresh()
      if (at >= 0 && !game.plots[at]) return
    }
    const free = !ui.paused && ui.moving < 0
    // A new family's seed from the meadow is taken in the hand like a bud's.
    const meadow = free && game.seed?.species && Math.hypot(game.seed.x - x, game.seed.y - y) < 0.6 ? takeMeadowSeed(game) : 0
    const seed = meadow ? game.drifts.find((d) => d.id === meadow) : free ? driftAt(game, x, y) : undefined
    if (seed) {
      seed.held = true
      ui.carrying = seed.id
      pickedAt = { ...mouse }
      dragged = false
      return refresh()
    }
    if (ui.pulling !== at) stopPulling()
    if (ui.moving >= 0 && at >= 0) {
      if (move(game, ui.moving, at)) chime('plant')
      ui.selected = at
      ui.moving = -1
      return refresh()
    }
    // Paused, flowers can still be picked and moved, but nothing in the air is caught.
    if (ui.paused) {
      ui.selected = at
      return refresh()
    }
    if (game.seed && Math.hypot(game.seed.x - x, game.seed.y - y) < 0.6 && plantFirst(game, news)) {
      chime('plant')
      return refresh()
    }
    const caught = catchAt(x, y)
    // A free patch, clicked without catching anything: choose the flower it keeps for.
    if (at >= 0 && at !== HIVE && !game.plots[at] && isOpen(game, at) && !caught.length && canWish(game) && wishKinds().length) {
      ui.wishing = at
      ui.selected = -1
      chime('open')
      return refresh()
    }
    // The hive, once the queen lives in it, opens her panel.
    const patch = Math.floor(y) * SIDE + Math.floor(x)
    if (patch === HIVE && queenOf(game) && ui.moving < 0) {
      ui.selected = HIVE
      return refresh()
    }
    const opened = at >= 0 && openBud(game, at, news)
    if (opened) {
      if (game.unseen.length) ui.leaping = true
      refresh()
    } else if (at >= 0 && game.plots[at]?.bud) words.push({ text: 'No free patch', x: mouse.x, y: mouse.y - 40, life: 1.3, size: 26, color: '#ffb0a0' })
    // A flower is picked whatever else the click does; a click beside them lets go of it, unless it caught something.
    // Off the meadow, the click goes to the queen.
    if (ui.moving < 0 && (game.plots[at] || !caught.length)) ui.selected = at < 0 && queenOf(game) ? HIVE : at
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
     * once the cursor catches by itself.
     */
    function reachRing(t: number) {
      if (!onField || ui.paused || ui.moving >= 0 || ui.carrying || !rank(game, 'reach')) return
      const radius = handReach(game) * PATCH
      const dots = Math.max(16, Math.round((2 * Math.PI * radius) / ART))
      const brush = brushes(game)
      const spots: [number, number][] = []
      for (let k = 0; k < dots; k += 1) {
        if (k % 4 === 3) continue
        const a = (k / dots) * 2 * Math.PI + t * 0.4
        spots.push([Math.round((mouse.x + Math.cos(a) * radius) / ART) * ART, Math.round((mouse.y + Math.sin(a) * radius) / ART) * ART])
      }
      // A dark pixel under each, so the ring reads on flowers and grass alike.
      ctx.fillStyle = '#2b1d14'
      ctx.globalAlpha = 0.45
      for (const [x, y] of spots) fill(x, y + ART, ART, ART)
      ctx.fillStyle = brush ? '#ffd84a' : '#fff6dc'
      ctx.globalAlpha = 0.95
      for (const [x, y] of spots) fill(x, y, ART, ART)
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
    /** A four-pointed twinkle: a pixel with four arms, or for a small one just the pixel. */
    const twinkle = (x: number, y: number, s: number, color: string) => {
      ctx.fillStyle = color
      const [cx, cy] = [Math.round((x + aside) * ratio), Math.round(y * ratio)]
      ctx.fillRect(cx, cy, 1, 1)
      if (s < 4) return
      ctx.fillRect(cx - 1, cy, 3, 1)
      ctx.fillRect(cx, cy - 1, 1, 3)
    }
    /** The weather, over the whole screen on a layer of its own: a shower and the rainbow after it, and a sunbeam sweeping across. */
    const skies = (t: number) => {
      const w = game.weather
      // The layer keeps the garden's art pixels, lined up with them.
      const [wide, high] = [Math.ceil(innerWidth / dot) + 1, Math.ceil(innerHeight / dot) + 1]
      if (sky.width !== wide || sky.height !== high) {
        ;[sky.width, sky.height] = [wide, high]
        sky.style.width = `${wide * dot}px`
        sky.style.height = `${high * dot}px`
      }
      const clear = !w || (w.rain <= 0 && w.rainbow <= 0 && w.sun === undefined)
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
      const fade = (left: number, of: number) => Math.max(0, Math.min(1, left / 1.2, (of - left) / 1.2))
      if (w.rain > 0) {
        const on = fade(w.rain, RAIN_SECONDS)
        weatherPen.fillStyle = '#28406a'
        weatherPen.globalAlpha = 0.18 * on
        put(0, 0, wide, high)
        // Drops slanting with the wind, far ones fainter, shorter and slower; each falls to a spot of its own on the
        // ground and splashes there, then comes again somewhere else.
        weatherPen.fillStyle = '#d8eaff'
        const drops = Math.round((wide * high) / 700)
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
      if (w.rainbow > 0) {
        // A wide bow over the garden, rising from below the screen and fading softly where it nears the ground.
        const on = Math.min(1, w.rainbow / 1.5, (t - (rainbowFrom ??= t)) / 1.5)
        const cx = sx(SIZE / 2)
        const [cy, r] = [high + high * 0.15, Math.max(wide * 0.45, high * 0.95)]
        BOW.forEach((color, k) => {
          weatherPen.fillStyle = color
          const band = r - k * 4
          for (let x = Math.max(0, Math.floor(cx - band)); x <= Math.min(wide, cx + band); x++) {
            const dx = (x - cx) / band
            const y = cy - band * Math.sqrt(Math.max(0, 1 - dx * dx))
            weatherPen.globalAlpha = 0.3 * on * Math.min(1, (1 - Math.abs(dx)) * 4)
            put(x, y, 1, 4)
          }
        })
      } else rainbowFrom = undefined
      if (w.sun !== undefined) {
        // A slanting beam the height of the screen, soft at its sides, coming and going at the garden's edges.
        const [lo2, hi2] = airEdges(game)
        const on = Math.max(0, Math.min(1, (w.sun - lo2 + 1 + SUN_WIDE) / 1.5, (hi2 + 1 + 2 * SUN_WIDE - w.sun) / 1.5))
        const half = (SUN_WIDE * PATCH * ratio) / 2
        weatherPen.fillStyle = '#fff2b0'
        for (let y = 0; y < high; y += 2) {
          const x = sx(px(sunAt(w.sun, lo + ((y - gy) / ratio - EDGE) / PATCH)))
          for (const [part, alpha] of [[1, 0.1], [0.6, 0.1], [0.25, 0.12]]) {
            weatherPen.globalAlpha = alpha * on
            put(x - half * part, y, 2 * half * part, 2)
          }
        }
        weatherPen.globalAlpha = on
        weatherPen.fillStyle = '#fffbe0'
        for (let k = 0; k < 14; k++) {
          const y = ((k * 0.13 + t * 0.25) % 1) * high
          if (Math.sin(t * 4 + k * 2) > 0.3) put(sx(px(sunAt(w.sun, lo + ((y - gy) / ratio - EDGE) / PATCH))) + Math.sin(t * 2 + k) * half * 0.6, y, 1, 1)
        }
      }
      weatherPen.globalAlpha = 1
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
        ctx.fillStyle = ui.pulling === look ? '#ff5a4a' : '#fff6dc'
        fill(x - far, y - far, long, ART)
        fill(x - far, y + far - ART, long, ART)
        fill(x - far, y - far, ART, long)
        fill(x + far - ART, y - far, ART, long)
      }
    }

    function flowers(t: number) {
      game.plots.forEach((p, at) => {
        if (at === HIVE) {
          const { x, y } = middle(at)
          stamp(iconPaint('hive'), x, y - ART)
          const q = queenOf(game)
          if (q) {
            stamp(iconPaint('crown'), x, y - 11 * ART)
            if (q.flight) return
            // Now and then she looks out of the door, a while to one side and a while to the other.
            const turn = (t / 7) % 2
            if (!still && turn % 1 < 0.45) stamp(iconPaint('queenPeek'), x + (turn < 1 ? -ART : ART), y + ART)
          }
        }
        if (!p) {
          // A patch kept for a family: its flower to come, faint, breathing.
          const kept = wishOf(game, at)
          if (kept && !flights.some((f) => f.at === at)) {
            const img = faded(flowerPaint(shownKind(kept), 1), still ? 0.4 : 0.32 + 0.1 * Math.sin(t * 2 + at))
            if (img) stamp(img, middle(at).x, middle(at).y - ART)
          }
          return
        }
        if (ui.moving === at || flights.some((f) => f.at === at)) return
        const { x, y } = middle(at)
        // A breath of wind crosses the garden now and then: each head nods one pixel over as it passes, and back.
        const passing = (t * 2 - (at % SIDE) - 0.35 * Math.floor(at / SIDE)) % 16
        const lean = !still && ((passing > 0 && passing < 1.6) || (passing > 2.6 && passing < 3.6)) ? 1 : 0
        // Woken by a power: a warm flash round it that fades.
        if (p.woke !== undefined && p.woke < 0.7) glow(x, y - 8, 84, '#fff2b0', 0.32 * (1 - p.woke / 0.7))
        stamp(flowerPaint(p.species, p.grown, lean), x, y - ART)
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
        if (f.t >= 1) scatter(b.x, b.y, '#ffd0e8', 18)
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

    function air(t: number) {
      const life = LINGER[rank(game, 'linger')]
      for (const p of game.puffs) {
        const [x, y] = [px(p.x), px(p.y)]
        const share = Math.min(showing(p), p.age * 3 + (p.from ? 0 : 1), (life - p.age) / 2)
        const img = faded(puffPaint(p), share)
        if (!img) continue
        if (p.kind === 'shimmer' && share >= 1) for (let k = 0; k < 4; k++) twinkle(x + 18 * Math.cos(t * 3 + k * 1.57), y + 18 * Math.sin(t * 3 + k * 1.57), 4, RAINBOW[(k + Math.floor(t * 6)) % RAINBOW.length])
        stamp(img, x, y)
        if (p.kind === 'golden' && share >= 1 && Math.sin(t * 8 + p.sway) > 0.1) twinkle(x + 12, y - 10, 3, '#fffbe0')
      }
      // Seeds from opened buds: glowing in their family's colour, quickening as they are about to land; the one in
      // the hand follows the cursor, or waits over the flower it may replace.
      for (const d of game.drifts) {
        const held = d.id === ui.carrying
        const asked = held && ui.replacing ? middle(ui.replacing.at) : undefined
        const [x, y] = asked ? [asked.x, asked.y - 30] : held ? [mouse.x, mouse.y - 6] : [px(d.x), px(d.y)]
        const late = !held && d.age > DRIFT_SECONDS - 1.5
        const beat = Math.sin(t * (late ? 14 : 3) + d.sway) > 0
        glow(x, y, beat ? 56 : 50, game.codex.includes(d.species) ? POWER_COLOR[familyOf(d.species)] : '#ff5aa0', held ? 0.45 : 0.32)
        stamp(iconPaint('windSeed'), x, y + (held ? 0 : Math.round(Math.sin(t * 2 + d.sway) * 2) * ART))
        twinkle(x + 22 * Math.cos(t * 2 + d.sway), y + 20 * Math.sin(t * 2 + d.sway), 4, '#ffffff')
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
      const kind = beeKind(game)
      for (const b of game.bees) {
        if (b.rest > 0) continue
        const bob = still ? 0 : Math.sin(t * 9 + b.x) * 3
        stamp(beePaint(kind, b.full > 0), px(b.x), px(b.y) + bob, b.left)
      }
    }

    /** The pollinators: up in the air, or sitting on a flower and rocking a pixel now and then as they drink. */
    function pollinators(t: number) {
      const img = pollinatorPaint(beeKind(game))
      game.pollinators.forEach((b, k) => {
        if (b.rest > 0) return
        const sway = still ? 0 : b.sits > 0 ? (Math.sin(t * 5 + k * 2) > 0.6 ? ART : 0) : Math.sin(t * 7 + k * 2) * 4
        stamp(img, px(b.x), px(b.y) + sway, b.left)
      })
    }

    /** The queen on a flight: big and golden, sparks falling in her wake. */
    function queenFlying(t: number) {
      const q = queenOf(game)
      const f = q?.flight
      if (!f || queenAway(q!)) return
      const [x, y] = [px(f.x), px(f.y) + (still ? 0 : Math.sin(t * 6) * 4)]
      glow(x, y, 70, '#ffd02a', 0.3)
      // Sparks in her wake, scattered anew nine times a second by the field's clock, so a pause holds them.
      const beat = Math.floor(t * 9)
      const scattered = (k: number, n: number) => (Math.sin(beat * 12.9898 + k * 78.233 + n * 37.719) * 43758.5453) % 1
      for (let k = 0; k < 3; k++) if ((k + beat) % 2) twinkle(x + (f.left ? 30 : -30) + scattered(k, 0) * 15, y + 10 + Math.abs(scattered(k, 1)) * 30, 4, '#ffe680')
      stamp(iconPaint('queen'), x, y, f.left)
    }

    /** The scouts: in the air on their way, and home, circling the hive in a glow with a trail of sparks as they shower pollen. */
    function scouts(t: number) {
      const kind = beeKind(game)
      game.scouts.forEach((b, k) => {
        if (b.doing === 'home' || b.doing === 'away') return
        const [x, y] = [px(b.x), px(b.y)]
        const gift = b.doing === 'circle'
        const share = gift ? 1 : showing({ x: b.x, y: b.y, sway: k * 0.13 })
        const img = faded(scoutPaint(kind), share)
        if (!img) return
        if (gift) {
          const beat = !still && Math.sin(t * 5 + k) > 0
          glow(x, y, beat ? 52 : 46, '#ffd02a', 0.32)
          for (let n = 1; n < 5; n++) {
            const trail = ringAt(b.t - n * 0.22)
            if ((n + Math.floor(t * 8)) % 2) twinkle(px(trail.x), px(trail.y), n < 3 ? 4 : 3, '#ffe680')
          }
        }
        stamp(img, x, y + (still ? 0 : Math.sin(t * 11 + k * 3) * 3), b.left)
      })
    }

    /** A line of art pixels from one point to another, in units, `w` pixels thick. */
    function line(x0: number, y0: number, x1: number, y1: number, w: number) {
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / ART))
      for (let k = 0; k <= n; k++) fill(x0 + ((x1 - x0) * k) / n - (w * ART) / 2, y0 + ((y1 - y0) * k) / n - (w * ART) / 2, w * ART, w * ART)
    }
    /** The outline of a square round a point, `half` units out, `w` pixels thick. */
    function square(x: number, y: number, half: number, w: number) {
      const t = w * ART
      fill(x - half, y - half, 2 * half, t)
      fill(x - half, y + half - t, 2 * half, t)
      fill(x - half, y - half, t, 2 * half)
      fill(x + half - t, y - half, t, 2 * half)
    }

    /** What a power does to the ground: the patches it woke light up in its colour, and a daisy's ring and a lily's ripple spread over them. */
    function powerGround(dt: number) {
      // The bells' tune: a band of pale light sweeps the columns east to west, a column a beat.
      if (game.chimes.length) {
        const at = game.chimes[0] + Math.max(0, game.chimeIn ?? 0) / CHIME_GAP
        ctx.globalAlpha = 0.24
        ctx.fillStyle = POWER_COLOR.bell
        fill(px(at), px(lo), PATCH, px(lo + across) - px(lo))
        ctx.globalAlpha = 0.8
        ctx.fillStyle = '#e8f6ff'
        fill(px(at), px(lo), 2 * ART, px(lo + across) - px(lo))
        ctx.globalAlpha = 1
      }
      for (const n of powers) {
        n.t += dt
        const left = 1 - n.t / showsFor(n)
        if (left <= 0) continue
        ctx.fillStyle = POWER_COLOR[n.family]
        // Light wakes a patch only once it has got there.
        const reached = n.delays ? n.woke.filter((_, k) => n.delays![k] <= beamGone(n)) : n.woke
        for (const at of reached) {
          ctx.globalAlpha = 0.3 * left
          box(at, POWER_COLOR[n.family])
        }
        ctx.globalAlpha = 1
        if (n.from < 0) continue
        const { x, y } = middle(n.from)
        if (n.family === 'daisy') {
          // A ring of sunlight round the daisy, opening out over the eight patches.
          ctx.globalAlpha = 0.6 * left
          ctx.fillStyle = POWER_COLOR.daisy
          square(x, y, PATCH * (0.6 + 0.9 * Math.min(1, n.t * 3)), 2)
        } else if (n.family === 'lily') {
          // Two ripples spreading out from the lily, as on still water.
          for (const lag of [0, 0.25]) {
            const k = Math.min(1, Math.max(0, (n.t - lag) * 1.6))
            if (k <= 0) continue
            ctx.globalAlpha = 0.55 * (1 - k)
            ctx.fillStyle = POWER_COLOR.lily
            square(x, y, PATCH * (0.5 + 2 * k), 1)
          }
        }
        ctx.globalAlpha = 1
      }
      powers = powers.filter((n) => n.t < showsFor(n))
    }

    /** How far along its way a beam has come, in patches. */
    const beamGone = (n: { t: number }) => n.t * BEAM_SPEED

    /** What a power does in the air: beams of light, petals on the wind, a bell's sound running along its column. */
    function powerAir(t: number) {
      for (const n of powers) {
        const left = 1 - n.t / showsFor(n)
        if (left <= 0) continue
        if (n.beams) {
          // Light comes in from the garden's side and runs out along its beams, each from where the one before it
          // reached; all it has crossed stays lit and fades.
          const gone = beamGone(n)
          for (const [x0, y0, x1, y1, from] of n.beams) {
            const long = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1
            const f = Math.min(1, (gone - from) / long)
            if (f <= 0) continue
            const [ex, ey] = [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f]
            ctx.fillStyle = POWER_COLOR[n.family]
            ctx.globalAlpha = 0.25 * left
            line(px(x0), px(y0), px(ex), px(ey), 6)
            ctx.globalAlpha = 0.85 * left
            ctx.fillStyle = '#ffffff'
            line(px(x0), px(y0), px(ex), px(ey), 2)
            if (f < 1) twinkle(px(ex), px(ey), 5, '#ffffff')
          }
          ctx.globalAlpha = 1
          continue
        }
        if (n.from < 0) continue
        const { x, y } = middle(n.from)
        if (n.family === 'rose') {
          // Petals blowing east over the patches they wake.
          for (let k = 0; k < 9; k++) {
            const k1 = ((k * 0.37) % 1) * 0.4
            const go = Math.max(0, n.t - k1) * 2.6
            if (go <= 0 || go > 3.3) continue
            ctx.globalAlpha = Math.min(1, 3.3 - go)
            ctx.fillStyle = k % 3 ? '#ff8ab0' : '#ffd0e0'
            fill(x + go * PATCH - 10, y - 30 + ((k * 23) % 50) + Math.sin(t * 7 + k) * 9, 2 * ART, ART)
          }
        } else if (n.family === 'bell') {
          // The bell rings: a ring of sound swells out from it, and a note floats up.
          for (const lag of [0, 0.25]) {
            const grow = 14 + Math.max(0, n.t - lag) * 80
            const w = 2 * ART
            ctx.globalAlpha = 0.9 * left * (lag ? 0.5 : 1)
            ctx.fillStyle = '#e8f6ff'
            fill(x - grow, y - grow, 2 * grow, w)
            fill(x - grow, y + grow - w, 2 * grow, w)
            fill(x - grow, y - grow, w, 2 * grow)
            fill(x + grow - w, y - grow, w, 2 * grow)
          }
          // A note, two art pixels a pixel.
          const [nx, ny, u] = [x + 12 + Math.sin(n.t * 6) * 5, y - 34 - n.t * 45, 2 * ART]
          ctx.globalAlpha = left
          for (const [d, colour] of [[u / 2, '#2a4a80'], [0, '#ffffff']] as const) {
            ctx.fillStyle = colour
            fill(nx + d, ny + d + 5 * u, 3 * u, 2 * u)
            fill(nx + d + 2 * u, ny + d, u, 6 * u)
            fill(nx + d + 3 * u, ny + d + u, u, u)
            fill(nx + d + 4 * u, ny + d + 2 * u, u, u)
          }
        }
        ctx.globalAlpha = 1
      }
    }

    let [brought, sinceHome, shake] = [0, 0, 0]
    /** The weather and the meadow's seed as they were last frame: what began since has its sound. */
    let was = { rain: false, rainbow: false, sun: false, seed: false }
    function happenings(dt: number) {
      const w = game.weather
      const now = { rain: (w?.rain ?? 0) > 0, rainbow: (w?.rainbow ?? 0) > 0, sun: w?.sun !== undefined, seed: !!game.seed }
      for (const k of ['rain', 'rainbow', 'sun', 'seed'] as const) if (now[k] && !was[k]) chime(k)
      was = now
      for (const n of news) {
        if (n.kind === 'home') brought += n.pollen
        else if (n.kind === 'pop') {
          scatter(px(n.x), px(n.y), '#ffd860', 12)
          chime('pop')
        } else if (n.kind === 'sprout') {
          flights.push({ from: n.from, at: n.at, t: 0 })
          chime('sprout')
        } else if (n.kind === 'found') chime('found')
        else if (n.kind === 'quake') {
          chime('quake')
          shake = still ? 0 : 1.2
          // Dust jumps up off the ground all over the garden.
          for (let k = 0; k < 40; k++) scatter(EDGE + Math.random() * (SIZE - 2 * EDGE), EDGE + Math.random() * (SIZE - 2 * EDGE), '#c8a878', 1)
        } else if (n.kind === 'shimmer') chime('shimmer')
        else if (n.kind === 'flight') chime(n.royal ? 'royal' : 'flight')
        else if (n.kind === 'power') {
          powers.push({ ...n, t: 0 })
          if (n.family === 'bell') ring(Math.floor(n.from / SIDE))
          else chime(n.family)
          for (const at of n.woke) {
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
      if (words.length > 40) words = words.slice(-40)
    }

    let last = performance.now()
    /** The field's own clock, which stands still while the garden is paused. */
    let t = last / 1000
    let frame = requestAnimationFrame(function draw(now) {
      frame = requestAnimationFrame(draw)
      const dt = ui.paused ? 0 : Math.min(0.1, (now - last) / 1000)
      last = now
      t += dt
      fit()
      happenings(dt)
      // With a feather's touch, pollen is caught wherever the cursor rests or passes.
      if (dt && onField && brushes(game)) catchAt(spot().x, spot().y)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      pen.clearRect(0, 0, paper.width, paper.height)
      aside = shake > 0 ? Math.sign(Math.sin(t * 70)) * ART : 0
      shake -= dt
      ground()
      powerGround(dt)
      flowers(t)
      powerAir(t)
      aside = 0
      skies(t)
      // While it shimmers, the whole garden twinkles.
      if (game.shimmer > 0) for (let k = 0; k < 26; k++) {
        const beat = Math.sin(t * 5 + k * 2.4)
        if (beat > 0.2) twinkle(EDGE + ((k * 197) % (SIZE - 2 * EDGE)), EDGE + ((k * 331 + 90) % (SIZE - 2 * EDGE)), beat > 0.7 ? 5 : 3, RAINBOW[k % RAINBOW.length])
      }
      for (const s of streaks) {
        s.x += 620 * dt
        s.life -= dt
        ctx.fillStyle = `rgba(255, 255, 255, ${0.28 * Math.max(0, Math.min(1, s.life, s.x / 160, (SIZE - s.x - s.long) / 160))})`
        fill(s.x, s.y, s.long, 3)
      }
      streaks = streaks.filter((s) => s.life > 0)
      pollinators(t)
      scouts(t)
      queenFlying(t)
      air(t)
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
      reachRing(t)
      for (const w of words) {
        w.y -= 42 * dt
        w.life -= 0.9 * dt
        pen.globalAlpha = Math.max(0, Math.min(1, w.life * 3))
        write(w.text, w.x, w.y, w.size, w.color)
      }
      words = words.filter((w) => w.life > 0)
      pen.globalAlpha = ctx.globalAlpha = 1

      if (ui.pulling >= 0) {
        const { x, y } = middle(ui.pulling)
        write('Sure?', x, y - 40, 26, '#ffb0a0')
      }
      const lifted = game.plots[ui.moving]
      if (lifted) {
        stamp(flowerPaint(lifted.species, lifted.grown), mouse.x, mouse.y - 10)
        if (ui.hover >= 0 && ui.hover !== ui.moving) {
          const change = Math.round((swapTimes(game, ui.moving, ui.hover) - 1) * 100)
          write(change ? `${change > 0 ? '+' : ''}${change}%` : '=', mouse.x, mouse.y - 62, 30, change > 0 ? '#b8ff7a' : change < 0 ? '#ff9a8a' : '#fff6dc')
        }
      }
    })
    return () => cancelAnimationFrame(frame)
  })
</script>

<svelte:window onpointermove={point} onpointerdown={point} onpointerup={up} onblur={() => (onField = false)} />
<svelte:document onpointerleave={() => (onField = false)} />

<div class="holder" bind:this={holder}>
  <!-- What the meadow keeps clear of wild flowers, and lights: the garden's patches. -->
  <div class="field" style="inset: {(EDGE / SIZE) * 100}%"></div>
  <div class="stage" bind:this={stage}>
  <canvas bind:this={canvas} data-wide={wide} aria-label="Your garden" onpointerdown={down}></canvas>
  <canvas bind:this={paper} class="paper" aria-hidden="true"></canvas>
  </div>
  {#if ui.wishing >= 0}
    {@const at = middle(ui.wishing)}
    <WishAsk kinds={wishKinds()} kept={wishOf(game, ui.wishing)} x={(at.x / SIZE) * 100} y={(at.y / SIZE) * 100} onpick={pickWish} />
  {/if}
  {#if ui.replacing && game.plots[ui.replacing.at]}
    {@const seed = game.drifts.find((d) => d.id === ui.replacing!.seed)}
    {@const at = middle(ui.replacing.at)}
    {#if seed}
      <ReplaceAsk from={game.plots[ui.replacing.at]!.species} to={game.codex.includes(seed.species) ? seed.species : undefined} x={(at.x / SIZE) * 100} y={(at.y / SIZE) * 100} onanswer={replaceWithSeed} />
    {/if}
  {/if}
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
