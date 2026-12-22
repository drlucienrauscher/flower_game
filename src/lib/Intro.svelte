<script lang="ts">
  // The starting screen and the film. Both show a garden in full bloom on a canvas over the real meadow. Play starts the film: the
  // flowers wilt, the land dries out, the queen leaves the hive, and the view glides to the garden the player begins with.
  import { onMount } from 'svelte'
  import { fade } from 'svelte/transition'
  import { SIDE, type Puff } from './garden'
  import { DIES, DRIED, ENDS, GARDEN, HIVE_DOWN, KINDS, LINES, QUEEN, intro, stage } from './film.svelte'
  import { logo } from './logo'
  import { beePaint, castHive, castShadow, SHADOW_DARK, faded, flowerPaint, footOf, gathererPaint, hivePaint, iconPaint, petalsOf, puffPaint, wiltPaint, WILTS } from './paint'
  import { chime } from './sound.svelte'
  import { game } from './store.svelte'
  import { ease, hash, land } from './wake'

  const PATCH_ART = 27
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const name = logo()

  let canvas = $state<HTMLCanvasElement>()
  let frame = $state<HTMLDivElement>()
  /** The film's clock, and the line being told. */
  let time = 0
  /** Seconds since the page opened, for the wind and the pollen in it. */
  let clock = 0
  let line = $state(-1)
  /** The dark the page fades in from, and between two scenes. */
  let dark = $state(!!intro.scene)
  /** The film gives way to the garden: the view glides over, from where it was. */
  let leaving: { t: number; x: number; y: number } | undefined
  /** Until it has, the film's canvas stays. */
  let staged = $state(!!intro.scene)
  /** The player has a garden already: Play leads straight to it, and the film is a button of its own. */
  const own = game.made > 0 || game.plots.some(Boolean)
  const cam = { x: 0, y: 0 }

  // --- The flowers ---

  const flowers = GARDEN.flatMap((row, r) => [...row].flatMap((c, i) => {
    if (c === '.') return []
    const [x, y] = [(i - 4) * PATCH_ART + Math.round((hash(i, r, 91) - 0.5) * 5), (r - 4) * PATCH_ART + Math.round((hash(i, r, 92) - 0.5) * 5)]
    const far = Math.hypot(i - 4, r - 4) / 5.7
    return [{
      at: r * SIDE + i, x, y, species: KINDS[c as keyof typeof KINDS], left: hash(i, r, 93) < 0.5,
      /** When it begins to wilt, how long that takes, and how long the dry stalk stands before it falls to dust. */
      dies: DIES + (1 - far) * 5.5 + hash(i, r, 94) * 2.6, takes: 3 + hash(i, r, 95) * 1.6, gone: 1 + hash(i, r, 96) * 1.4,
      /** Petals it has dropped. */
      lost: 0,
    }]
  }))
  type Flower = (typeof flowers)[number]
  const PETALS = 7
  let petals: { x: number; y: number; ground: number; color: string; seed: number; lies: number }[] = []

  // --- The bees ---

  interface Bee { big: boolean; x: number; y: number; to?: Flower; home: boolean; wait: number; left: boolean; full: boolean; seed: number }
  const DOOR = { x: 0, y: 5 }
  /** As the film begins, honeybees come out of the hive one after another, and three bumblebees from beyond the garden. */
  const start = (k: number) => ({ ...(k > 10 ? { x: (k % 2 ? -1 : 1) * (innerWidth / 2 / stage.dot + 14), y: (k - 12) * 60 } : DOOR), to: undefined, home: false, wait: k > 10 ? 0 : 0.5 + k * 0.28, left: false, full: false })
  const bees: Bee[] = Array.from({ length: 14 }, (_, k) => ({ big: k > 10, seed: k * 1.7, ...start(k) }))
  function fly(b: Bee, dt: number) {
    if (b.wait > 0) {
      b.wait -= dt
      return
    }
    if (!b.to && !b.home) {
      const open = flowers.filter((f) => f.dies > time + 1.5 && Math.hypot(f.x - b.x, f.y - b.y) > 12)
      const near = (f: Flower) => Math.hypot(f.x - b.x, f.y - b.y) + hash(f.at, b.seed + Math.floor(time), 88) * 110
      if (!(b.full && !b.big && Math.random() < 0.5)) b.to = open.sort((f, g) => near(f) - near(g))[0]
      b.home = !b.to
    }
    // A bumblebee lives elsewhere: with no flower left it flies off.
    const goal = b.to ? { x: b.to.x, y: b.to.y - 7 } : b.big ? { x: -500, y: b.y - 60 } : DOOR
    const [dx, dy] = [goal.x - b.x, goal.y - b.y]
    const far = Math.hypot(dx, dy)
    if (Math.abs(dx) > 1) b.left = dx < 0
    if (far > 1.5) {
      const way = Math.min(far, dt * (b.big ? 30 : 42) * Math.min(1, 0.35 + far / 24))
      b.x += (dx / far) * way
      b.y += (dy / far) * way + Math.sin(time * 5 + b.seed) * dt * 9 * Math.min(1, far / 14)
      return
    }
    if (b.home) {
      // In the hive a while; with little left to gather, for good.
      Object.assign(b, { full: false, home: false, wait: flowers.some((f) => f.dies > time + 4) ? 0.8 + Math.random() : 1e9 })
    } else Object.assign(b, { full: true, to: undefined, wait: 1 + Math.random() * 2 })
  }

  /** Where the queen is, so many seconds after she left the hive: out of the door, once round it, a last look, and away to the left. */
  function queenAt(t: number): { x: number; y: number; left: boolean; behind: boolean } {
    const [out, round, look] = [1.6, 5, 6.2]
    if (t < out) {
      const k = ease(t, 0, out)
      return { x: DOOR.x - 30 * k, y: DOOR.y - 14 * Math.sin((k * Math.PI) / 2), left: true, behind: false }
    }
    if (t < round) {
      const a = ((t - out) / (round - out)) * 2 * Math.PI
      return { x: -30 * Math.cos(a), y: -9 - 15 * Math.sin(a), left: Math.sin(a) <= 0, behind: Math.sin(a) > 0 }
    }
    if (t < look) return { x: -30, y: -9, left: false, behind: false }
    const k = t - look
    return { x: -30 - 14 * k * k - 10 * k, y: -9 - 9 * k * k - 6 * k, left: true, behind: false }
  }

  // --- Drawing ---

  const shade = document.createElement('canvas')
  const POLLEN = puffPaint({ kind: 'flower' } as Puff)

  function draw(dt: number) {
    if (!canvas || !frame || !stage.w) return
    const { w, h, ox, oy, left, top, dot } = stage
    const size = `${w} ${h} ${left} ${top} ${dot}`
    if (canvas.dataset.size !== size) {
      canvas.dataset.size = size
      ;[canvas.width, canvas.height] = [w, h]
      Object.assign(canvas.style, { width: `${w * dot}px`, height: `${h * dot}px`, marginLeft: `${-left * dot}px`, marginTop: `${-top * dot}px` })
      Object.assign(frame.style, { width: `${(w - left) * dot}px`, height: `${(h - top) * dot}px` })
    }
    const ctx = canvas.getContext('2d')!
    ctx.clearRect(0, 0, w, h)
    const stamp = (img: HTMLCanvasElement, x: number, y: number, flip = false) => {
      const [px, py] = [Math.round(ox + x - img.width / 2), Math.round(oy + y - img.height / 2)]
      if (!flip) return ctx.drawImage(img, px, py)
      ctx.save()
      ctx.translate(px + img.width, py)
      ctx.scale(-1, 1)
      ctx.drawImage(img, 0, 0)
      ctx.restore()
    }
    // Back in the player's own garden, nothing of this one is left.
    if (own && !intro.scene) return
    const flown = time - QUEEN
    const swarm = (behind: boolean) => {
      if (flown <= 0) return
      // Her last bees stream after her, each weaving in its own way.
      for (let k = 13; k >= 0; k--) {
        const since = flown - 0.35 - k * 0.13
        if (since <= 0) continue
        const p = queenAt(since)
        if (p.behind !== behind) continue
        const loose = Math.min(1, since)
        stamp(gathererPaint('honeybee', false), p.x + Math.sin(time * 3 + k * 2.4) * 7 * loose, p.y + Math.cos(time * 3.7 + k * 1.9) * 6 * loose, p.left)
      }
      const q = queenAt(flown)
      if (q.behind === behind) stamp(iconPaint('queen'), q.x, q.y + Math.sin(time * 6), q.left)
    }

    // The shadows of the hive and the flowers that still stand, all in one tone.
    if (shade.width !== w || shade.height !== h) [shade.width, shade.height] = [w, h]
    const dark = shade.getContext('2d')!
    dark.clearRect(0, 0, w, h)
    castHive(dark, Math.round(ox - iconPaint('hive').width / 2), Math.round(oy - 1 - iconPaint('hive').height / 2))
    for (const f of flowers) {
      const wilt = ease(time - f.dies, 0, f.takes)
      if (ease(time - f.dies, f.takes + f.gone, f.takes + f.gone + 1.8) > 0.5) continue
      const img = wilt ? wiltPaint(f.species, Math.round(wilt * WILTS)) : flowerPaint(f.species, 1)
      castShadow(dark, img, Math.round(ox + f.x - img.width / 2), Math.round(oy + f.y - 1 - img.height / 2))
    }
    ctx.globalAlpha = SHADOW_DARK
    ctx.drawImage(shade, 0, 0)
    ctx.globalAlpha = 1
    for (let at = 0, n = 0; at < SIDE * SIDE; at++) {
      if (at === (SIDE * SIDE - 1) / 2) {
        swarm(true)
        stamp(hivePaint(ease(land.wake, 0, 0.75)), 0, -1)
        continue
      }
      const f = flowers[n++]
      const age = time - f.dies
      const wilt = ease(age, 0, f.takes)
      const stands = 1 - ease(age, f.takes + f.gone, f.takes + f.gone + 1.8)
      if (!stands) continue
      const foot = footOf(flowerPaint(f.species, 1))
      // A breath of wind crosses the garden now and then.
      const gust = (clock * 2 - (f.at % SIDE) - 0.35 * Math.floor(f.at / SIDE) + 32) % 8
      const img = wilt ? wiltPaint(f.species, Math.round(wilt * WILTS)) : flowerPaint(f.species, 1, !still && gust < 1.5 ? 1 : 0)
      const part = faded(img, stands)
      if (part) stamp(part, f.x, f.y - 1, wilt > 0 && f.left)
      // Its petals fall one by one.
      if (f.lost < PETALS && wilt > 0.18 + (f.lost / PETALS) * 0.75) {
        const colors = petalsOf(f.species)
        petals.push({
          x: f.x + (hash(f.at, f.lost, 98) - 0.5) * 14, y: f.y - 10 + hash(f.at, f.lost, 99) * 8, ground: f.y + foot + (hash(f.at, f.lost, 89) - 0.3) * 5,
          color: colors[f.lost % colors.length], seed: f.at + f.lost, lies: 0,
        })
        f.lost++
      }
    }
    for (const p of petals) {
      const falls = p.y < p.ground
      if (falls) {
        p.y += dt * 9
        p.x += Math.sin(time * 3 + p.seed) * dt * 7
      } else p.lies += dt
      const flat = !falls || Math.sin(time * 4 + p.seed) > 0
      // On the ground it soon dries like the rest.
      ctx.fillStyle = p.lies > 1 ? '#b08c5c' : p.color
      ctx.fillRect(Math.round(ox + p.x), Math.round(oy + p.y), flat ? 2 : 1, flat ? 1 : 2)
    }
    petals = petals.filter((p) => p.lies < 1.6 + (p.seed % 3) * 0.6)
    if (intro.scene === 'film') for (const b of bees) {
      const sits = b.wait > 0
      // In the hive; and once the queen is out, all that are left are with her.
      if (sits && Math.hypot(b.x - DOOR.x, b.y - DOOR.y) < 3) continue
      if (flown > 0 && !b.big) continue
      stamp(b.big ? beePaint('bumblebee') : gathererPaint('honeybee', b.full), b.x, b.y + (sits ? (Math.sin(time * 5 + b.seed) > 0.6 ? 1 : 0) : Math.sin(time * 8 + b.seed)), b.left)
    }
    swarm(false)
    // A little pollen in the air: each puff rises from a flower, drifts with the wind and fades again. It ends with the flowers.
    const thick = 1 - ease(time, DIES - 2, DIES + 3)
    if (thick) for (let k = 0; k < 14; k++) {
      const life = (still ? 0 : clock / 11) + hash(k, 1, 77)
      const [way, turn] = [life % 1, Math.floor(life)]
      const f = flowers[Math.floor(hash(k, turn, 78) * flowers.length)]
      const img = faded(POLLEN, thick * Math.min(1, way * 6, (1 - way) * 5))
      if (img) stamp(img, f.x + way * 46, f.y - 8 - way * 18 + Math.sin(way * 14 + k) * 4)
    }
  }

  // --- The view ---

  /** How far the view has to move for the hive to stand in the middle of the window and so far down it, in screen pixels. */
  function home(down: number) {
    const [x, y] = [(stage.ox - stage.left) * stage.dot, (stage.oy - stage.top) * stage.dot]
    return { x: Math.max(0, document.documentElement.clientWidth / 2 - x), y: Math.max(0, innerHeight * down - y) }
  }
  function look(dt: number) {
    if (leaving) {
      leaving.t += dt
      const k = still ? 0 : 1 - ease(leaving.t, 0, 1.5)
      ;[cam.x, cam.y] = [leaving.x * k, leaving.y * k]
    } else if (intro.scene === 'film') {
      // With the name gone, the hive moves to the middle.
      const [a, b] = [home(HIVE_DOWN), home(0.5)]
      ;[cam.x, cam.y] = [a.x, a.y + (b.y - a.y) * (still ? 1 : ease(time, 0, 7))]
    } else Object.assign(cam, home(HIVE_DOWN))
    for (const el of [canvas, document.querySelector<HTMLElement>('.meadow canvas'), document.querySelector<HTMLElement>('.holder .stage')])
      if (el) el.style.translate = cam.x || cam.y ? `${Math.round(cam.x)}px ${Math.round(cam.y)}px` : ''
  }

  // --- The scenes ---

  /** Through the dark to another scene. */
  let turning = false
  function through(change: () => void) {
    if (turning) return
    turning = dark = true
    setTimeout(() => {
      change()
      // The meadow needs a moment to follow.
      setTimeout(() => (turning = dark = false), 250)
    }, 650)
  }
  function begin() {
    if (turning) return
    ;[time, petals] = [0, []]
    for (const f of flowers) f.lost = 0
    for (const [k, b] of bees.entries()) Object.assign(b, start(k))
    intro.scene = 'film'
  }
  /** Into the garden. A new one lies where the film left off; for the player's own the land comes back as it is there, behind the dark. */
  function enter() {
    leaving = own ? { t: 1.6, x: 0, y: 0 } : { t: 0, ...cam }
    if (own) land.wake = -1
    Object.assign(intro, { scene: '', still: false, bare: false })
  }
  const skip = () =>
    through(() => {
      ;[time, petals, stage.wake, land.wake] = [ENDS, [], 0, 0]
      enter()
    })
  function play() {
    if (intro.scene !== 'title' || turning) return
    chime('play')
    if (own) through(enter)
    else begin()
  }

  function onkey(e: KeyboardEvent) {
    if (!intro.scene || e.ctrlKey || e.metaKey || e.altKey || !['Escape', ' ', 'Enter'].includes(e.key)) return
    // A button that has the focus answers by itself.
    if (e.key !== 'Escape' && (e.target as Element).closest?.('.intro button')) return
    e.preventDefault()
    if (e.repeat) return
    if (intro.scene === 'film') skip()
    else if (e.key !== 'Escape') play()
  }

  onMount(() => {
    if (!intro.scene) return
    // What moves out of the window is not there to scroll to.
    const page = document.documentElement.style
    page.overflow = 'clip'
    let last = performance.now()
    let raf = 0
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      clock += dt
      // The page comes out of the dark once the meadow is there.
      if (clock > 0.3 && !turning) dark = false
      if (intro.scene === 'film') {
        time += dt
        stage.wake = 1 - ease(time, DRIED[0], DRIED[1])
        const told = LINES.findIndex(([from, to]) => time >= from && time < to)
        if (told !== line) line = told
        for (const b of bees) fly(b, dt)
        if (time >= ENDS && !turning) {
          if (own) through(enter)
          else enter()
        }
      }
      look(dt)
      draw(dt)
      if (leaving && leaving.t > 1.6) {
        staged = intro.room = false
        // Only once the meadow is back to the page's size may the page scroll; it fits itself to what room that leaves.
        requestAnimationFrame(() => {
          page.overflow = ''
          dispatchEvent(new Event('resize'))
        })
        return
      }
      raf = requestAnimationFrame(loop)
    }
    look(0)
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  })
</script>

<svelte:window onkeydowncapture={onkey} />

{#if staged}
  <div class="actors" bind:this={frame} aria-hidden="true"><canvas bind:this={canvas}></canvas></div>
{/if}
{#if intro.scene}
  <div class="intro" out:fade={{ duration: 500 }}>
    {#if intro.scene === 'film'}
      {#if line >= 0}
        {#key line}
          <div class="told" in:fade={{ duration: 900 }} out:fade={{ duration: 600 }}><p class="panel">{LINES[line][2]}</p></div>
        {/key}
      {/if}
      <button class="small skip" onclick={skip} title="Skip (Esc)">Skip</button>
    {:else}
      <div class="title" in:fade={{ duration: 1400 }} out:fade={{ duration: 700 }}>
        <h1><img src={name.uri} alt="Long Live the Meadow" style="--w: {name.w}; --h: {name.h}" /></h1>
        <div class="choices">
          <button class="primary play" onclick={play}>Play</button>
          {#if own}<button class="small" onclick={begin}>Intro</button>{/if}
        </div>
      </div>
    {/if}
    <div class="dark" class:on={dark}></div>
  </div>
{/if}

<style>
  .actors {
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
  .intro {
    position: fixed;
    inset: 0;
    z-index: 70;
    overflow: hidden;
  }
  .told {
    position: absolute;
    left: 16px;
    right: 16px;
    bottom: max(24px, 6vh);
    display: flex;
    justify-content: center;
  }
  p {
    max-width: 30em;
    padding: 18px 30px;
    text-align: center;
    text-wrap: balance;
    line-height: 1.2;
    font-size: clamp(18px, 2.3vw, 30px);
    color: var(--ink);
  }
  .skip {
    position: absolute;
    right: 16px;
    top: 16px;
  }
  .skip:active:not(:disabled) {
    top: calc(16px + 2 * var(--p));
  }
  .title {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    padding: 9vh 0;
  }
  h1 {
    line-height: 0;
  }
  img {
    --s: 6px;
    width: calc(var(--w) * var(--s));
    height: calc(var(--h) * var(--s));
    image-rendering: pixelated;
  }
  @media (max-width: 620px) {
    img {
      --s: 4px;
    }
  }
  @media (max-width: 380px) {
    img {
      --s: 3px;
    }
  }
  .choices {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 18px;
  }
  /* Honey gold, like the pollen and the name above it. */
  .play {
    --accent: #f6c430;
    --accent-light: #ffe680;
    --accent-shade: #d9932a;
    color: var(--ink);
    font-size: 2rem;
    padding: 15px 54px;
  }
  .play:hover:not(:disabled) {
    background: #ffd84a;
  }
  .dark {
    position: absolute;
    inset: 0;
    background: #1a120c;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.6s;
  }
  .dark.on {
    opacity: 1;
  }
</style>
