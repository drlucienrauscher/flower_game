<script lang="ts" module>
  /**
   * Where the comb is looked at: the comb point in the middle of the view (null = the hive) and the
   * zoom. Kept while the menu is closed, so it opens where you left it.
   */
  const view = $state<{ at: [number, number] | null; zoom: number }>({ at: null, zoom: 1 })
</script>

<script lang="ts">
  // The hive's honeycomb, opened over the field: a comb of cells round the hive in the middle (no
  // skill itself), in parts with room between. Each cell is one rank of a skill, bought once with pollen; a cell
  // can be bought once the cell it grows from is (a line joins them). Hovering a cell shows what it does.
  import PixelSprite from './PixelSprite.svelte'
  import Flower from './Flower.svelte'
  import { ICONS } from './icons'
  import { HONEYCOMB, SKILL_ICONS } from './skillIcons'
  import { formatNumber } from './economy'
  import {
    HIVE_CELLS, cantLearnCell, cellEffect, cellPrice, cellsOf, hiveCell, hiveSkill, ownedCells,
    type HiveCell,
  } from './hives'
  import { learnHiveCell, type Hive } from './game'
  import { act, game } from './store.svelte'

  let { hive, onclose }: { hive: Hive; onclose: () => void } = $props()

  /** The cells the hive has. */
  const have = $derived(ownedCells(hive))
  /** Whether a cell can be bought now. */
  const buyable = (c: HiveCell) => !cantLearnCell(hive, c.id) && game.honey >= cellPrice(c)
  /** The cell under the pointer (or focused): its card shows. */
  let hovered = $state<string | null>(null)
  let viewW = $state(600)
  let viewH = $state(400)

  // Layout: a pointy-topped hex grid round the hive, each cell at its axial (q, r) (HIVE_CELLS). The comb is laid out at its natural size; the player
  // drags it around and zooms in and out.
  // Cells are pixel art in pixels of PX, flush against each other like real comb: each its own rim
  // one pixel wide, so two neighbours make one wax wall. Their slanted sides go two pixels across for
  // one down (CELL_W / 4 tall), the clean pixel-art hexagon; ROW is the step from one row to the next.
  const PX = 2
  const CELL_W = 56
  const CELL_H = 64
  const SLANT = CELL_W / 4
  const ROW = CELL_H - SLANT
  const MARGIN = 54
  /** Pixel centre of the grid cell at axial (q, r), from the hive's centre. */
  const hexAt = (q: number, r: number): [number, number] => [CELL_W * (q + r / 2), ROW * r]
  // The comb's bounds: every cell, with a margin.
  const spots = [[0, 0] as [number, number], ...HIVE_CELLS.map((c) => hexAt(...c.at))]
  const minX = Math.min(...spots.map((p) => p[0])) - MARGIN
  const maxX = Math.max(...spots.map((p) => p[0])) + MARGIN
  const minY = Math.min(...spots.map((p) => p[1])) - MARGIN
  const maxY = Math.max(...spots.map((p) => p[1])) + MARGIN
  const naturalW = Math.round(maxX - minX)
  const naturalH = Math.round(maxY - minY)
  const place = ([x, y]: [number, number]): [number, number] => [x - minX, y - minY]
  const spot = (c: HiveCell) => place(hexAt(...c.at))

  /** The comb behind: one tile of the hex grid (two rows), repeated, lined up with the hive's cell. */
  const TILE_W = CELL_W
  const TILE_H = 2 * ROW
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
  const TILE_HEXES = ([[0, 0], [TILE_W, 0], [TILE_W / 2, ROW], [0, TILE_H], [TILE_W, TILE_H]] as [number, number][]).map(hexPoints)
  const origin = place([0, 0])

  // Panning and zooming. The view shows the comb point view.at in its middle, view.zoom times its size.
  const MOST_ZOOM = 2
  /** Out far enough to see the whole comb (a little more), but never smaller than a third. */
  const leastZoom = $derived(Math.max(0.33, Math.min(1, (0.9 * viewW) / naturalW, (0.9 * viewH) / naturalH)))
  const centre = $derived(view.at ?? origin)
  const zoom = $derived(Math.min(MOST_ZOOM, Math.max(leastZoom, view.zoom)))
  /** Keep the middle of the view over the comb. */
  const clampAt = ([x, y]: [number, number]): [number, number] => [Math.min(naturalW, Math.max(0, x)), Math.min(naturalH, Math.max(0, y))]
  const shift = $derived([viewW / 2 - centre[0] * zoom, viewH / 2 - centre[1] * zoom])
  const boardMove = $derived(`translate(${shift[0]}px, ${shift[1]}px) scale(${zoom})`)
  /** The paper behind moves and zooms with the comb, so it doesn't stay put under it. */
  const paperMove = $derived(`background-position: ${shift[0]}px ${shift[1]}px; background-size: calc(8 * var(--p) * ${zoom})`)

  /** Zoom by a factor, keeping the comb point under (mx, my) in the view where it is. */
  function zoomBy(factor: number, mx = viewW / 2, my = viewH / 2) {
    const z = Math.min(MOST_ZOOM, Math.max(leastZoom, zoom * factor))
    const [dx, dy] = [mx - viewW / 2, my - viewH / 2]
    const under: [number, number] = [centre[0] + dx / zoom, centre[1] + dy / zoom]
    view.zoom = z
    view.at = clampAt([under[0] - dx / z, under[1] - dy / z])
  }
  function seeAll() {
    view.zoom = leastZoom
    view.at = [naturalW / 2, naturalH / 2]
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
      const factor = (pinch.zoom * Math.hypot(a[0] - b[0], a[1] - b[1])) / pinch.dist / zoom
      zoomBy(factor, (a[0] + b[0]) / 2 - box.left, (a[1] + b[1]) / 2 - box.top)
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
  $effect(() => {
    const el = viewport
    if (!el) return
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const box = el.getBoundingClientRect()
      zoomBy(Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015)), e.clientX - box.left, e.clientY - box.top)
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  })

  /** A cell's hexagon in pixels, in the cell's own coordinates: its outline, and its middle one pixel in. */
  const OUTER = pixelHex(CELL_W, CELL_H)
  const INNER = pixelHex(CELL_W - 2 * PX, CELL_H - 2 * PX, PX, PX)

  /** The card's last line: why it can't be learned yet, or how to. (The price heads the card.) */
  function status(c: HiveCell): string {
    if (have.has(c.id)) return 'Learned.'
    const why = cantLearnCell(hive, c.id)
    const price = cellPrice(c)
    if (why) return why
    if (game.honey < price) return `${formatNumber(price - game.honey)} more pollen to catch.`
    return 'Click to learn it.'
  }
</script>


<div class="menu panel" role="dialog" aria-label="The hive's honeycomb" style="--outer: {toClip(OUTER)}; --inner: {toClip(INNER)}">
  <div class="top">
    <h2><PixelSprite grid={HONEYCOMB} scale={2} />The hive's honeycomb</h2>
    <span class="pollen" title="Your pollen"><PixelSprite grid={ICONS.puff} scale={2} /><b>{formatNumber(Math.floor(game.honey))}</b></span>
    <button class="small" onclick={onclose} aria-label="Close the honeycomb">Close</button>
  </div>
  <div class="combs">
    <span class="none"></span>
    <span class="zoom">
      <button class="small" onclick={() => zoomBy(1 / 1.4)} aria-label="Zoom out" title="Zoom out">−</button>
      <button class="small" onclick={() => zoomBy(1.4)} aria-label="Zoom in" title="Zoom in">+</button>
      <button class="small" onclick={seeAll} title="See the whole comb">All</button>
      <button class="small" onclick={seeHive} title="Back to the hive, at full size">Hive</button>
    </span>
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
      <defs>
        <pattern id="hive-comb-grid" patternUnits="userSpaceOnUse" x={origin[0]} y={origin[1]} width={TILE_W} height={TILE_H}>
          {#each TILE_HEXES as points, k (k)}<polygon {points} />{/each}
        </pattern>
      </defs>
      <rect x={-4000} y={-4000} width={naturalW + 8000} height={naturalH + 8000} fill="url(#hive-comb-grid)" />
      <!-- Each cell joined to the one it grows from: across a gap, the line shows the way, turning its corners. -->
      {#each HIVE_CELLS as c (c.id)}
        {@const points = [c.from === 'hive' ? origin : spot(hiveCell(c.from)!), ...(c.via ?? []).map(([q, r]) => place(hexAt(q, r))), spot(c)].map((p) => p.join(',')).join(' ')}
        <polyline class="link" class:learned={have.has(c.id)} class:open={!have.has(c.id) && (c.from === 'hive' || have.has(c.from))} {points} />
      {/each}
    </svg>
    <!-- The hive itself, in the middle: no skill, the comb grows from it. -->
    <div class="cell root learned maxed" title="The hive: its comb grows out from it" style="left: {origin[0] - CELL_W / 2}px; top: {origin[1] - CELL_H / 2}px; width: {CELL_W}px; height: {CELL_H}px">
      <span class="hex">
        <span class="icon"><PixelSprite grid={ICONS.hive} scale={2} /></span>
      </span>
    </div>
    {#each HIVE_CELLS as c (c.id)}
      {@const s = hiveSkill(c.skill)}
      {@const owned = have.has(c.id)}
      {@const why = owned ? null : cantLearnCell(hive, c.id)}
      {@const [x, y] = spot(c)}
      {@const icon = SKILL_ICONS[c.skill]}
      <button
        class="cell"
        class:learned={owned}
        class:maxed={owned}
        class:ready={!owned && buyable(c)}
        class:saving={!owned && !why && !buyable(c)}
        class:locked={!!why}
        style="left: {x - CELL_W / 2}px; top: {y - CELL_H / 2}px; width: {CELL_W}px; height: {CELL_H}px; --saved: {owned || why ? 0 : Math.min(100, Math.floor((100 * game.honey) / cellPrice(c)))}%"
        aria-label="{s.name}. {cellEffect(s, cellsOf(c.skill).indexOf(c) + 1)}. {status(c)}"
        aria-disabled={!buyable(c)}
        onmouseenter={() => (hovered = c.id)}
        onmouseleave={() => hovered === c.id && (hovered = null)}
        onfocus={() => (hovered = c.id)}
        onblur={() => hovered === c.id && (hovered = null)}
        onclick={() => { if (buyable(c)) act((st) => learnHiveCell(st, hive.at, c.id)) }}
      >
        <span class="hex">
          <span class="icon">
            {#if 'flower' in icon}
              <span class="flower"><Flower species={icon.flower} scale={1} /></span>
            {:else}
              <PixelSprite grid={icon} scale={3} />
            {/if}
          </span>
        </span>
      </button>
    {/each}
    {#if hovered}
      {@const c = HIVE_CELLS.find((x) => x.id === hovered)!}
      {@const s = hiveSkill(c.skill)}
      {@const [x, y] = spot(c)}
      {@const below = y <= centre[1]}
      <div
        class="card panel"
        style="left: {x}px; top: {below ? y + CELL_H / 2 + 14 / zoom : y - CELL_H / 2 - 10 / zoom}px; transform: translate(-50%, {below ? '0' : '-100%'}) scale({1 / zoom}); transform-origin: 50% {below ? '0' : '100%'}"
      >
        <div class="head">
          <span><b>{s.name}</b></span>
          {#if !have.has(c.id)}
            {@const price = cellPrice(c)}
            <span class="price" class:short={game.honey < price} title="Pollen for this cell">
              <PixelSprite grid={ICONS.puff} scale={2} />{formatNumber(price)}
            </span>
          {/if}
        </div>
        <p>{cellEffect(s, cellsOf(c.skill).indexOf(c) + 1)}.</p>
        <p class="status">{status(c)}</p>
      </div>
    {/if}
   </div>
  </div>
</div>

<style>
  .menu {
    position: absolute;
    inset: calc(4 * var(--p));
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
  .combs {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: calc(2 * var(--p));
    font-size: 0.85rem;
  }
  .combs button {
    display: inline-flex;
    align-items: center;
    gap: var(--p);
  }
  .none {
    color: var(--muted);
    font-size: 0.75rem;
  }
  .zoom {
    margin-left: auto;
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
  /* The line from a cell to the one it grows from: wax, gold once learned, bright once it can be. */
  .comb .link {
    stroke: #c9b48c;
    stroke-width: 6;
    stroke-dasharray: 6 4;
    fill: none;
    stroke-linejoin: round;
  }
  .comb .link.open {
    stroke: #e8b830;
    stroke-dasharray: none;
  }
  .comb .link.learned {
    stroke: #8a5a10;
    stroke-dasharray: none;
  }
  .comb polygon {
    fill: none;
    stroke: #e6d6b0;
    stroke-width: 1;
    shape-rendering: crispEdges;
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
  .cell.learned .hex,
  .cell.ready .hex,
  .cell:hover .hex,
  .cell:focus-visible .hex {
    background: #f6c430;
  }
  .cell.locked .hex {
    background: #c9b48c;
  }
  .cell.locked:hover .hex {
    background: #d8c8a4;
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
    background: #efe2c4;
  }
  .icon {
    position: relative;
    z-index: 2;
    line-height: 0;
  }
  .flower {
    display: inline-block;
    transform: scale(2);
    transform-origin: center;
  }
  .cell.locked .hex::before {
    background: #d8c8a4;
  }
  /* In reach but not yet paid for: faded, its middle filling with honey as your pollen grows towards its price. */
  .cell.saving .hex::before {
    background: linear-gradient(to top, #f8e08a var(--saved), #e6d8b8 var(--saved));
  }
  .cell.saving .icon {
    opacity: 0.6;
  }
  .cell.locked .icon {
    opacity: 0.35;
    filter: grayscale(1);
  }
  .cell.ready {
    cursor: var(--cursor-point);
  }
  .cell.learned .hex {
    background: #8a5a10;
  }
  .cell.learned .hex::before {
    background: #f6e8c4;
  }
  /* Every rank learned: the whole cell turns to honey. */
  .cell.maxed .hex::before {
    background: #f6c430;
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
  .card p {
    margin: var(--p) 0 0;
  }
  .card .status {
    color: var(--muted);
  }
</style>
