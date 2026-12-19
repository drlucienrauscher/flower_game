<script lang="ts" module>
  /**
   * Where the comb is looked at: the comb point in the middle of the view (null = the hive) and the
   * zoom. Kept while the menu is closed, so it opens where you left it.
   */
  const view = $state<{ at: [number, number] | null; zoom: number }>({ at: null, zoom: 1 })
</script>

<script lang="ts">
  // The hive's honeycomb, opened over the garden: one big hexagon of cells round the hive, a third of it for each path, flowers,
  // nature and bees. A cell is one rank of a skill, bought once with pollen, and can be bought once the cell it grows from is:
  // a bridge of wax joins them. The cells learned and those within reach show, and, dim, the next great upgrade of every
  // branch; the rest is blank wax, still a surprise. Pointing at a cell shows what it does.
  import PixelSprite from './PixelSprite.svelte'
  import { drawFlower, growthStage } from './flowerSprite'
  import type { PixelGrid } from './pixel'
  import { ICONS } from './icons'
  import { CELL_ICONS, HONEYCOMB } from './skillIcons'
  import { formatNumber } from './format'
  import { canLearn, missingFor, paidFor } from './garden'
  import { CELLS, cell, cellEffect, cellFlower, cellWorth, greatClimb, inSight, isLearned, priceOf, skill, type Cell } from './skills'
  import { learnCell, view as look } from './store.svelte'

  let { onclose }: { onclose: () => void } = $props()

  /** How each cell stands: learned, ready to buy, saving for it, or hidden; and how far the pollen has got. */
  const states = $derived(
    look((s) =>
      CELLS.map((c) => {
        if (isLearned(s.ranks, c)) return 'learned'
        if (missingFor(s, c)) return inSight(s.ranks, c) ? 'goal' : 'hidden'
        return canLearn(s, c) ? 'ready' : `saving ${Math.min(100, Math.floor((100 * s.pollen) / priceOf(s.ranks, c)))}`
      }),
    ),
  )
  const pollen = $derived(look((s) => formatNumber(s.pollen)))
  const price = (c: Cell) => look((s) => (isLearned(s.ranks, c) ? paidFor(s, c) : priceOf(s.ranks, c)))
  /** What buying a great upgrade does to the price of the others. */
  const climb = $derived(look((s) => greatClimb(s.ranks)))
  const effectOf = (c: Cell, how: string) => (c.skill === 'queen' && how === 'learned' ? 'The queen is home' : cellEffect(c))
  const iconOf = (c: Cell) => {
    const flower = cellFlower(c)
    return flower ? drawFlower(flower, growthStage(1)) : CELL_ICONS[c.id]
  }
  /** The cell under the pointer (or focused): its card shows. */
  let hovered = $state<string | null>(null)
  let viewW = $state(600)
  let viewH = $state(400)

  // Layout: a pointy-topped hex grid round the hive, each cell at its axial (q, r) (CELLS). The comb is laid out at its natural size; the player
  // drags it around and zooms in and out.
  // Cells are pixel art in pixels of PX, flush against each other like real comb: each its own rim
  // one pixel wide, so two neighbours make one wax wall. Their slanted sides go two pixels across for
  // one down (CELL_W / 4 tall), the clean pixel-art hexagon; ROW is the step from one row to the next.
  const PX = 2
  const CELL_W = 56
  const CELL_H = 64
  const SLANT = CELL_W / 4
  const ROW = CELL_H - SLANT
  const MARGIN = 48
  /** Pixel centre of the grid cell at axial (q, r), from the hive's centre. */
  const hexAt = (q: number, r: number): [number, number] => [CELL_W * (q + r / 2), ROW * r]
  // The comb's bounds: every cell, with a margin.
  const spots = [[0, 0] as [number, number], ...CELLS.map((c) => hexAt(...c.at))]
  const minX = Math.min(...spots.map((p) => p[0])) - MARGIN
  const maxX = Math.max(...spots.map((p) => p[0])) + MARGIN
  const minY = Math.min(...spots.map((p) => p[1])) - MARGIN
  const maxY = Math.max(...spots.map((p) => p[1])) + MARGIN
  const naturalW = Math.round(maxX - minX)
  const naturalH = Math.round(maxY - minY)
  const place = ([x, y]: [number, number]): [number, number] => [x - minX, y - minY]
  const spot = (c: Cell) => place(hexAt(...c.at))

  /**
   * A pointy-topped pixel hexagon w across and h tall: its outline stepped row by row (each row PX
   * tall, two PX wider each side than the one above it on the slants), clockwise from the top.
   */
  function pixelHex(w: number, h: number, dx = 0, dy = 0): [number, number][] {
    const right: [number, number][] = []
    const left: [number, number][] = []
    for (let k = 0; k < Math.round(h / PX); k++) {
      const mid = (k + 0.5) * PX
      const hw = Math.min(w / 2, 2 * Math.min(mid, h - mid))
      right.push([dx + w / 2 + hw, dy + k * PX], [dx + w / 2 + hw, dy + (k + 1) * PX])
      left.push([dx + w / 2 - hw, dy + k * PX], [dx + w / 2 - hw, dy + (k + 1) * PX])
    }
    return [...right, ...left.reverse()]
  }
  const toPoints = (pts: [number, number][], dx = 0, dy = 0) => pts.map(([x, y]) => `${x + dx},${y + dy}`).join(' ')
  const toClip = (pts: [number, number][]) => `polygon(${pts.map(([x, y]) => `${x}px ${y}px`).join(', ')})`
  const hexPoints = ([cx, cy]: [number, number]) => toPoints(pixelHex(CELL_W, CELL_H), cx - CELL_W / 2, cy - CELL_H / 2)
  const origin = place([0, 0])
  /** Where an icon sits in its cell: in the middle, on the same grid of art pixels as the cell's rim. */
  const iconSpot = (g: PixelGrid) => `left: ${PX * Math.floor((CELL_W / PX - g[0].length) / 2)}px; top: ${PX * Math.floor((CELL_H / PX - g.length) / 2)}px`
  /** The bridge from each cell to the one it grows from, across the wall between them: to, from, its middle, and which way it runs. */
  const INDEX = new Map(CELLS.map((c, k) => [c.id, k]))
  const LINKS = CELLS.flatMap((c, k) => {
    if (c.skill === 'queen') return []
    const [a, b] = [spot(c), c.from === 'hive' ? origin : spot(cell(c.from)!)]
    return [{ to: k, from: c.from, at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], way: a[1] === b[1] ? 'flat' : (a[0] - b[0]) * (a[1] - b[1]) > 0 ? 'down' : 'up' }]
  })
  /** How a bridge stands: there once both its ends show; gold once its cell is learned. */
  const linkState = (l: (typeof LINKS)[number], st: string[]) => {
    const [to, from] = [st[l.to], l.from === 'hive' ? 'learned' : st[INDEX.get(l.from)!]]
    return from !== 'learned' || to === 'hidden' || to === 'goal' ? 'hidden' : to === 'learned' ? 'learned' : 'open'
  }
  /** A bridge's pixels, in art pixels round its middle, light over dark. */
  const BRIDGES: Record<string, [number, number, number, number, boolean][]> = {
    flat: [[-4, -2, 8, 5, true], [-4, -1, 8, 3, false]],
    // Across a slanted wall: steps along the way between the two middles.
    down: [-3, -2, -1, 0, 1, 2].flatMap((k): [number, number, number, number, boolean][] => [[k - 2, 2 * k - 1, 5, 3, true]]).concat([-3, -2, -1, 0, 1, 2].map((k) => [k - 1, 2 * k - 1, 3, 3, false])),
    up: [-3, -2, -1, 0, 1, 2].flatMap((k): [number, number, number, number, boolean][] => [[-k - 3, 2 * k - 1, 5, 3, true]]).concat([-3, -2, -1, 0, 1, 2].map((k) => [-k - 2, 2 * k - 1, 3, 3, false])),
  }

  // Panning and zooming. The view shows the comb point view.at in its middle, view.zoom times its size.
  const MOST_ZOOM = 2
  /** Out far enough to see all of it. */
  const leastZoom = $derived(Math.max(0.2, Math.min(1, viewW / naturalW, viewH / naturalH)))
  const centre = $derived(view.at ?? origin)
  /**
   * The zooms the comb steps through: each keeps an art pixel a whole number of screen pixels, so the comb stays
   * crisp, and the one far out enough to see all of it.
   */
  const lowest = $derived(leastZoom >= 1 / PX ? Math.floor(leastZoom * PX) / PX : leastZoom)
  const levels = $derived([lowest, ...[0.5, 1, 1.5, 2].filter((z) => z > lowest)])
  const zoom = $derived(Math.min(MOST_ZOOM, Math.max(lowest, view.zoom)))
  /** Keep the middle of the view over the comb. */
  const clampAt = ([x, y]: [number, number]): [number, number] => [Math.min(naturalW, Math.max(0, x)), Math.min(naturalH, Math.max(0, y))]
  const shift = $derived([Math.round(viewW / 2 - centre[0] * zoom), Math.round(viewH / 2 - centre[1] * zoom)])
  const boardMove = $derived(`translate(${shift[0]}px, ${shift[1]}px) scale(${zoom})`)
  /** The paper behind moves and zooms with the comb, so it doesn't stay put under it. */
  const paperMove = $derived(`background-position: ${shift[0]}px ${shift[1]}px; background-size: calc(8 * var(--p) * ${zoom})`)

  /** Zoom a level in (or out, -1), keeping the comb point under (mx, my) in the view where it is. */
  function zoomStep(dir: number, mx = viewW / 2, my = viewH / 2) {
    const z = dir > 0 ? (levels.find((l) => l > zoom + 1e-6) ?? zoom) : (levels.findLast((l) => l < zoom - 1e-6) ?? zoom)
    if (z === zoom) return
    const [dx, dy] = [mx - viewW / 2, my - viewH / 2]
    const under: [number, number] = [centre[0] + dx / zoom, centre[1] + dy / zoom]
    view.zoom = z
    view.at = clampAt([under[0] - dx / z, under[1] - dy / z])
  }
  function seeAll() {
    view.zoom = lowest
    view.at = null
  }
  function seeHive() {
    view.zoom = 1
    view.at = null
  }

  let viewport = $state<HTMLDivElement>()
  /** Pointers down on the view, for dragging (one) and pinching (two). */
  const pointers = new Map<number, [number, number]>()
  let dragStart: { x: number; y: number; at: [number, number] } | null = null
  let pinch: { dist: number; zoom: number } | null = null
  /** The pointer moved far enough to be a drag: the click that ends it doesn't buy a cell. */
  let dragged = false
  let grabbing = $state(false)

  function down(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    if (pointers.size === 1) {
      dragStart = { x: e.clientX, y: e.clientY, at: centre }
      dragged = false
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      pinch = { dist: Math.hypot(a[0] - b[0], a[1] - b[1]), zoom }
      dragStart = null
    }
  }
  function move(e: PointerEvent) {
    if (!pointers.has(e.pointerId)) return
    pointers.set(e.pointerId, [e.clientX, e.clientY])
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()]
      const box = viewport!.getBoundingClientRect()
      // Fingers apart by a third more (or less) than when the zoom last changed: a level in (or out).
      const ratio = Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.dist
      if (ratio > 1.33 || ratio < 0.75) {
        zoomStep(ratio > 1 ? 1 : -1, (a[0] + b[0]) / 2 - box.left, (a[1] + b[1]) / 2 - box.top)
        pinch.dist = Math.hypot(a[0] - b[0], a[1] - b[1])
      }
      dragged = true
      return
    }
    if (!dragStart) return
    const [dx, dy] = [e.clientX - dragStart.x, e.clientY - dragStart.y]
    if (!dragged && Math.hypot(dx, dy) < 5) return
    dragged = true
    grabbing = true
    hovered = null
    view.at = clampAt([dragStart.at[0] - dx / zoom, dragStart.at[1] - dy / zoom])
  }
  function up(e: PointerEvent) {
    pointers.delete(e.pointerId)
    if (pointers.size < 2) pinch = null
    if (pointers.size === 0) {
      dragStart = null
      grabbing = false
    }
  }
  /** A click that ends a drag is the drag's, not the cell's under it. */
  function swallowDragClick(e: MouseEvent) {
    if (!dragged) return
    e.stopPropagation()
    e.preventDefault()
    dragged = false
  }
  // The wheel zooms (not scrolls) the comb: a listener that can stop the page scrolling.
  let wheeled = 0
  $effect(() => {
    const el = viewport
    if (!el) return
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const box = el.getBoundingClientRect()
      // A wheel click is a level; a touchpad's small scrolls add up to one.
      wheeled += e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY
      if (Math.abs(wheeled) < 60) return
      zoomStep(wheeled < 0 ? 1 : -1, e.clientX - box.left, e.clientY - box.top)
      wheeled = 0
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  })

  /** A cell's hexagon in pixels, in the cell's own coordinates: its outline, and its middle one pixel in. */
  const OUTER = pixelHex(CELL_W, CELL_H)
  const INNER = pixelHex(CELL_W - 2 * PX, CELL_H - 2 * PX, PX, PX)
  const DEEP = pixelHex(CELL_W - 6 * PX, CELL_H - 6 * PX, 3 * PX, 3 * PX)

  function onkey(e: KeyboardEvent) {
    if (e.key === 'Escape' || (e.key.toLowerCase() === 'h' && !e.ctrlKey && !e.metaKey && !e.altKey)) onclose()
  }
</script>

<svelte:window onkeydown={onkey} />
<div class="menu panel" role="dialog" aria-label="The hive's honeycomb" style="--outer: {toClip(OUTER)}; --inner: {toClip(INNER)}; --deep: {toClip(DEEP)}">
  <div class="top">
    <h2><PixelSprite grid={HONEYCOMB} scale={1} />The hive's honeycomb</h2>
    <span class="pollen" title="Your pollen"><PixelSprite grid={ICONS.puff} scale={2} /><b>{pollen}</b></span>
    <span class="zoom">
      <button class="small" onclick={() => zoomStep(-1)} aria-label="Zoom out" title="Zoom out">−</button>
      <button class="small" onclick={() => zoomStep(1)} aria-label="Zoom in" title="Zoom in">+</button>
      <button class="small" onclick={seeAll} title="See the whole comb">All</button>
      <button class="small" onclick={seeHive} title="Back to the hive, at full size">Hive</button>
    </span>
    <button class="small" onclick={onclose} title="Back to the garden (H)">Close</button>
  </div>

  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="tree"
    class:grabbing
    bind:this={viewport}
    bind:clientWidth={viewW}
    bind:clientHeight={viewH}
    onpointerdown={down}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={up}
    onpointerleave={up}
    onclickcapture={swallowDragClick}
    style={paperMove}
  >
   <div class="board" style="width: {naturalW}px; height: {naturalH}px; transform: {boardMove}">
    <svg class="comb" width={naturalW} height={naturalH} aria-hidden="true">
      <!-- The whole comb in blank wax, each path in its own colour. -->
      {#each CELLS as c (c.id)}<polygon class="wax {skill(c.skill).section}" points={hexPoints(spot(c))} />{/each}
    </svg>
    {#each CELLS as c, k (c.id)}{#if states[k] !== 'hidden'}
      {@const [x, y] = spot(c)}
      {@const icon = c.skill === 'queen' && states[k] !== 'learned' ? ICONS.hive : iconOf(c)}
      {@const [how, saved] = states[k].split(' ')}
      <button
        class="cell {how} {c.skill === 'queen' ? 'queen' : skill(c.skill).section}"
        class:great={c.great}
        style="left: {x - CELL_W / 2}px; top: {y - CELL_H / 2}px; width: {CELL_W}px; height: {CELL_H}px; --saved: {saved ?? 0}%"
        aria-label="{c.name}. {effectOf(c, how)}. {how === 'learned' ? 'Learned for ' : ''}{formatNumber(price(c))} pollen"
        aria-disabled={how !== 'ready'}
        onmouseenter={() => (hovered = c.id)}
        onmouseleave={() => hovered === c.id && (hovered = null)}
        onfocus={() => (hovered = c.id)}
        onblur={() => hovered === c.id && (hovered = null)}
        onclick={() => learnCell(c.id)}
      >
        <span class="hex">
          <span class="icon" style={iconSpot(icon)}><PixelSprite grid={icon} scale={PX} /></span>
        </span>
      </button>
    {/if}{/each}
    <svg class="comb bridges" width={naturalW} height={naturalH} aria-hidden="true">
      {#each LINKS as l, k (k)}
        {@const how = linkState(l, states)}
        {#if how !== 'hidden'}<g class={how} transform="translate({l.at[0]} {l.at[1]}) scale({PX})">{#each BRIDGES[l.way] as [x, y, w, h, dark], n (n)}<rect {x} {y} width={w} height={h} class:dark />{/each}</g>{/if}
      {/each}
    </svg>
    {#if hovered}
      {@const c = cell(hovered)!}
      {@const how = states[CELLS.indexOf(c)]}
      {@const [x, y] = spot(c)}
      {@const below = y <= centre[1]}
      <div
        class="card panel"
        style="left: {x}px; top: {below ? y + CELL_H / 2 + 14 / zoom : y - CELL_H / 2 - 10 / zoom}px; transform: translate(-50%, {below ? '0' : '-100%'}) scale({1 / zoom}); transform-origin: 50% {below ? '0' : '100%'}"
      >
        <div class="head">
          <b>{c.name}</b>
          <span class="price" class:short={how !== 'ready' && how !== 'learned'} class:paid={how === 'learned'}><PixelSprite grid={ICONS.puff} scale={2} />{formatNumber(price(c))}</span>
        </div>
        <p>{effectOf(c, how)}</p>
        {#if c.great && cellWorth(c)}<p class="worth">{cellWorth(c)}</p>{/if}
        {#if c.great && how !== 'learned' && climb}<p class="climb"><span>Other golden tiles</span><b>{formatNumber(climb[0])} → {formatNumber(climb[1])}</b></p>{/if}
      </div>
    {/if}
   </div>
  </div>
</div>

<style>
  .menu {
    position: absolute;
    inset: 0 0 auto;
    /* As tall as the window leaves room for, so most of the comb shows at once. */
    height: max(100%, calc(100vh - 120px));
    z-index: 10;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    gap: calc(2 * var(--p));
  }
  .top {
    display: flex;
    align-items: center;
    gap: calc(3 * var(--p));
  }
  .top h2 {
    margin: 0;
    flex: 1;
    display: flex;
    align-items: center;
    gap: var(--p);
  }
  .pollen {
    display: inline-flex;
    align-items: center;
    gap: var(--p);
    font-size: 0.85rem;
    font-variant-numeric: tabular-nums;
  }
  .zoom {
    display: inline-flex;
    gap: var(--p);
  }
  /* The view onto the comb: fills the menu; drag it to look around. */
  .tree {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    cursor: var(--cursor-grab);
    touch-action: none;
    user-select: none;
    border: var(--p) solid var(--paper-shade);
    background: var(--paper) var(--tile-paper) repeat;
    image-rendering: pixelated;
  }
  .tree.grabbing,
  .tree.grabbing :global(*) {
    cursor: var(--cursor-grabbing);
  }
  .board {
    position: absolute;
    left: 0;
    top: 0;
    transform-origin: 0 0;
  }
  /* The comb behind the cells: faint hexagons. */
  .comb {
    position: absolute;
    inset: 0;
    overflow: visible;
    pointer-events: none;
  }
  /* Blank wax, in the colour of its path. */
  .wax {
    fill: #f1dfae;
    stroke: #dcc489;
    stroke-width: 2;
    shape-rendering: crispEdges;
  }
  .wax.flowers {
    fill: #f3d8d2;
    stroke: #dfb4ae;
  }
  .wax.wild {
    fill: #d5e3bd;
    stroke: #b0c592;
  }
  /* The bridge from a cell to the one it grows from. */
  .bridges {
    z-index: 4;
  }
  .bridges rect {
    fill: #fff0a0;
    shape-rendering: crispEdges;
  }
  .bridges .learned rect {
    fill: #ffd84a;
  }
  .bridges rect.dark,
  .bridges .learned rect.dark {
    fill: #7a4e14;
  }
  /* A cell of the comb: a hexagon with a rim cut into one stretch per rank, its icon in the middle. */
  .cell,
  .cell:hover,
  .cell:focus,
  .cell:active {
    position: absolute;
    padding: 0;
    margin: 0;
    border: 0;
    background: none;
    box-shadow: none;
    outline: none;
    cursor: var(--cursor);
    z-index: 2;
    transition: transform 0.08s steps(2, end);
  }
  /* Hovered, a cell pops out of the comb, its rim brightening. */
  .cell:hover,
  .cell:focus-visible {
    z-index: 3;
    transform: scale(1.1);
  }
  /* A cell's rim is the .hex showing round its middle: lit once learned, bright when hovered or ready. */
  .cell {
    --honey: #f6c430;
    --rim: #8a5a10;
    --pale: #f2e4bc;
  }
  .cell.flowers {
    --honey: #f7a3ac;
    --rim: #96324c;
    --pale: #f5dfd8;
  }
  .cell.wild {
    --honey: #a6d468;
    --rim: #3f6b22;
    --pale: #dfeac8;
  }
  .cell.ready .hex,
  .cell:hover .hex,
  .cell:focus-visible .hex {
    background: #f08a1c;
  }
  .cell.ready .hex::before {
    background: #fff0a0;
  }
  .hex {
    position: absolute;
    inset: 0;
    clip-path: var(--outer);
    background: #c4a574;
    display: grid;
    place-items: center;
  }
  .hex::before {
    content: '';
    position: absolute;
    inset: 0;
    clip-path: var(--inner);
    background: var(--pale);
  }
  .icon {
    position: absolute;
    z-index: 2;
    line-height: 0;
  }
  /* In reach but not yet paid for: faded, its middle filling with honey as your pollen grows towards its price. */
  .cell.saving .hex::before {
    background: linear-gradient(to top, #fbe48c var(--saved), var(--pale) var(--saved));
  }
  .cell.saving .icon {
    opacity: 0.6;
  }
  .cell.ready {
    cursor: var(--cursor-point);
  }
  .cell.learned .hex {
    background: var(--rim);
  }
  /* Learned: the whole cell turns to honey. */
  .cell.learned .hex::before {
    background: var(--honey);
  }
  /* A great upgrade: a thick rim of gold. */
  .cell.great .hex {
    background: #c07a10;
  }
  .cell.great .hex::after {
    content: '';
    position: absolute;
    inset: 0;
    clip-path: var(--deep);
    background: var(--pale);
  }
  .cell.great .hex::before {
    background: #ffd02a;
  }
  .cell.great.saving .hex::after {
    background: linear-gradient(to top, #fbe48c var(--saved), var(--pale) var(--saved));
  }
  .cell.great.ready .hex::after {
    background: #fff0a0;
  }
  .cell.great.learned .hex::after {
    background: var(--honey);
  }
  /* The next great upgrade of a branch, and the queen, still out of reach: dim. */
  .cell.goal .icon {
    opacity: 0.4;
  }
  .cell.goal.great .hex {
    background: #b08a4a;
  }
  .cell.goal.great .hex::before {
    background: #e6cf90;
  }
  .cell.queen {
    --honey: #fff6d8;
    --rim: #d08a10;
    --pale: #fff6d8;
  }
  .cell.queen.goal .icon {
    opacity: 1;
  }
  .cell:hover .hex,
  .cell:focus-visible .hex {
    filter: brightness(1.08);
  }
  .card {
    position: absolute;
    z-index: 5;
    width: 220px;
    padding: calc(2 * var(--p));
    font-size: 0.75rem;
    pointer-events: none;
  }
  /* Name and rank on the left, the next rank's price big on the right. */
  .card .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: calc(2 * var(--p));
  }
  .card .price {
    display: inline-flex;
    align-items: center;
    gap: var(--p);
    font-size: 1rem;
    font-weight: bold;
    white-space: nowrap;
  }
  .card .price.short {
    color: var(--muted);
  }
  /* Already paid: still there to read, but quiet. */
  .card .price.paid {
    color: var(--muted);
    opacity: 0.55;
    filter: grayscale(1);
  }
  .card p {
    margin: var(--p) 0 0;
  }
  .card .worth {
    font-weight: bold;
  }
  .card .climb {
    display: flex;
    justify-content: space-between;
    gap: calc(2 * var(--p));
    margin-top: calc(2 * var(--p));
    padding-top: calc(2 * var(--p));
    border-top: var(--p) solid var(--paper-shade);
  }
  .card .climb b {
    white-space: nowrap;
  }
</style>
