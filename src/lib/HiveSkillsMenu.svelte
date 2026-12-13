<script lang="ts" module>
  /**
   * Where the comb is looked at: the comb point in the middle of the view (null = the hive) and the
   * zoom. Kept while the menu is closed, so it opens where you left it.
   */
  const view = $state<{ at: [number, number] | null; zoom: number }>({ at: null, zoom: 1 })
</script>

<script lang="ts">
  // The hive's honeycomb, opened over the field: a comb of cells with the hive in the middle (no
  // skill itself) and spokes out from it; the Worker bee is first on the Bees spoke. Each cell needs the one before it on its spoke, and each rank
  // is bought with pollen: dearer further out, and rank by rank. Hovering a cell shows what it does.
  import PixelSprite from './PixelSprite.svelte'
  import Flower from './Flower.svelte'
  import { ICONS } from './icons'
  import { HONEYCOMB, SKILL_ICONS } from './skillIcons'
  import { formatNumber } from './economy'
  import {
    HIVE_SKILLS, HIVE_SPOKES, cantLearn, hiveRank, skillBefore, skillNeeds,
    type HiveSkill, type HiveSkillId,
  } from './hives'
  import { learnHiveSkill, nextPrice, type Hive } from './game'
  import { act, game } from './store.svelte'

  let { hive, onclose }: { hive: Hive; onclose: () => void } = $props()

  /** Whether the next rank of a cell can be bought now. */
  const buyable = (s: HiveSkill) => !cantLearn(hive.skills, s.id) && game.honey >= nextPrice(hive, s.id)
  /** The cell under the pointer (or focused): its card shows. */
  let hovered = $state<HiveSkillId | null>(null)
  let viewW = $state(600)
  let viewH = $state(400)

  // Layout: a pointy-topped hex grid round the hive. GRID is a grid cell's radius (centre to corner);
  // a skill cell fills its grid cell, and the cells of a spoke sit SPACING grid cells apart, so the
  // links between them run across the comb (and there is room for more cells later). The comb is
  // laid out at its natural size; the player drags it around and zooms in and out.
  const GRID = 34
  const SPACING = 2
  const CELL_W = Math.round(GRID * Math.sqrt(3))
  const CELL_H = 2 * GRID
  const MARGIN = 54
  const SQRT3 = Math.sqrt(3)
  const spokeOf = (s: HiveSkill) => HIVE_SPOKES.find((x) => x.id === s.spoke)!
  /** Pixel centre of the grid cell at axial (q, r), from the hive's centre. */
  const hexAt = (q: number, r: number): [number, number] => [GRID * SQRT3 * (q + r / 2), GRID * 1.5 * r]
  // How many steps of its direction out a spoke's ring lies. A diagonal spoke's direction already
  // crosses two grid cells, and it starts one step further out, so its cells sit between the other
  // spokes' with a cell of comb round each.
  const stepsOut = (sp: { diagonal?: true }, ring: number) => (sp.diagonal ? ring + 1 : ring * SPACING)
  const axial = (s: HiveSkill): [number, number] => {
    const sp = spokeOf(s)
    const n = stepsOut(sp, s.ring)
    return [sp.dir[0] * n, sp.dir[1] * n]
  }
  /** Where each spoke's name goes: half a ring past its last cell. */
  const LABELS = HIVE_SPOKES.map((sp) => {
    const last = Math.max(...HIVE_SKILLS.filter((s) => s.spoke === sp.id).map((s) => s.ring))
    const n = stepsOut(sp, last + 0.5)
    return { ...sp, at: hexAt(sp.dir[0] * n, sp.dir[1] * n) }
  })
  // The comb's bounds: every cell and label, with a margin.
  const spots = [[0, 0] as [number, number], ...HIVE_SKILLS.map((s) => hexAt(...axial(s))), ...LABELS.map((l) => l.at)]
  const minX = Math.min(...spots.map((p) => p[0])) - MARGIN
  const maxX = Math.max(...spots.map((p) => p[0])) + MARGIN
  const minY = Math.min(...spots.map((p) => p[1])) - MARGIN
  const maxY = Math.max(...spots.map((p) => p[1])) + MARGIN
  const naturalW = Math.round(maxX - minX)
  const naturalH = Math.round(maxY - minY)
  const place = ([x, y]: [number, number]): [number, number] => [x - minX, y - minY]
  const spot = (s: HiveSkill) => place(hexAt(...axial(s)))
  const labels = LABELS.map((l) => ({ ...l, xy: place(l.at) }))

  /** The comb behind: one tile of the hex grid (two rows), repeated, lined up with the hive's cell. */
  const TILE_W = GRID * SQRT3
  const TILE_H = 3 * GRID
  const hexPoints = ([cx, cy]: [number, number]) =>
    Array.from({ length: 6 }, (_, k) => {
      const a = (Math.PI / 3) * k - Math.PI / 2
      return `${(cx + GRID * Math.cos(a)).toFixed(1)},${(cy + GRID * Math.sin(a)).toFixed(1)}`
    }).join(' ')
  const TILE_HEXES = ([[0, 0], [TILE_W, 0], [TILE_W / 2, 1.5 * GRID], [0, TILE_H], [TILE_W, TILE_H]] as [number, number][]).map(hexPoints)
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

  const links = $derived(
    HIVE_SKILLS.flatMap((s) => {
      // From the cell before it on its spoke, or from the hive for the first.
      const p = skillBefore(s.id)
      const [x1, y1] = p ? spot(p) : origin
      const [x2, y2] = spot(s)
      return [{ id: s.id, x1, y1, x2, y2, on: (!p || hiveRank(hive.skills, p.id) > 0) && hiveRank(hive.skills, s.id) > 0 }]
    }),
  )

  /** The corners of a cell's hexagon, clockwise from the top, in the cell's own pixels. */
  const CORNERS: [number, number][] = [
    [CELL_W / 2, 0], [CELL_W, CELL_H / 4], [CELL_W, (3 * CELL_H) / 4], [CELL_W / 2, CELL_H], [0, (3 * CELL_H) / 4], [0, CELL_H / 4],
  ]
  /** Pixels left open between two ranks' stretches of the rim, so you can count them. */
  const NOTCH = 5
  /**
   * The rim of a cell, cut into one stretch per rank: a cell of 1 rank is one ring all round, of 2
   * ranks three sides each, of 3 ranks two sides each, of 6 ranks one side each. A stretch lights up
   * when its rank is learned. Each is a list of points (in the cell's own pixels).
   */
  function rimStretches(maxRank: number): string[] {
    const per = 6 / maxRank
    if (maxRank === 1) return [[...CORNERS, CORNERS[0]].map((p) => p.join(',')).join(' ')]
    const toward = (a: [number, number], b: [number, number], d: number): [number, number] => {
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      return [a[0] + ((b[0] - a[0]) / len) * d, a[1] + ((b[1] - a[1]) / len) * d]
    }
    return Array.from({ length: maxRank }, (_, k) => {
      const corners = Array.from({ length: per + 1 }, (_, j) => CORNERS[(k * per + j) % 6])
      const pts = [toward(corners[0], corners[1], NOTCH), ...corners.slice(1, -1), toward(corners[per], corners[per - 1], NOTCH)]
      return pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')
    })
  }
  const RIMS: Record<number, string[]> = Object.fromEntries([1, 2, 3, 6].map((n) => [n, rimStretches(n)]))

  /** The card's last line: why it can't be learned yet, or how to. (The price heads the card.) */
  function status(s: HiveSkill): string {
    const rank = hiveRank(hive.skills, s.id)
    if (rank >= s.maxRank) return 'Fully learned.'
    const why = cantLearn(hive.skills, s.id)
    const price = nextPrice(hive, s.id)
    if (why) return `${why} Rank ${rank + 1} takes ${formatNumber(price)} pollen.`
    if (game.honey < price) return `Rank ${rank + 1} takes ${formatNumber(price)} pollen: ${formatNumber(price - game.honey)} more to catch.`
    return `Click to learn rank ${rank + 1} of ${s.maxRank}.`
  }

  function onkey(e: KeyboardEvent) {
    if (e.key === 'Escape') onclose()
  }
</script>

<svelte:window onkeydown={onkey} />

<div class="menu panel" role="dialog" aria-label="The hive's honeycomb">
  <div class="top">
    <h2><PixelSprite grid={HONEYCOMB} scale={2} />The hive's honeycomb</h2>
    <span class="pollen" title="Your pollen"><PixelSprite grid={ICONS.puff} scale={2} /><b>{formatNumber(Math.floor(game.honey))}</b></span>
    <button class="small" onclick={onclose} aria-label="Close the honeycomb">Close</button>
  </div>
  <div class="combs">
    <span class="none">Click a cell to learn it with pollen. Drag to look around; scroll or pinch to zoom.</span>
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
      {#each links as l (l.id)}
        <line class:on={l.on} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} />
      {/each}
    </svg>
    {#each labels as l (l.id)}
      <span class="spoke-name" style="left: {l.xy[0]}px; top: {l.xy[1]}px">{l.name}</span>
    {/each}
    <!-- The hive itself, in the middle: no skill, the spokes grow from it. -->
    <div class="cell root learned maxed" title="The hive: its skills grow out along the spokes" style="left: {origin[0] - CELL_W / 2}px; top: {origin[1] - CELL_H / 2}px; width: {CELL_W}px; height: {CELL_H}px">
      <span class="hex">
        <svg class="sides" width={CELL_W} height={CELL_H} aria-hidden="true">
          {#each RIMS[1] as points, k (k)}<polyline {points} class="lit" />{/each}
        </svg>
        <span class="icon"><PixelSprite grid={ICONS.hive} scale={3} /></span>
      </span>
    </div>
    {#each HIVE_SKILLS as s (s.id)}
      {@const rank = hiveRank(hive.skills, s.id)}
      {@const [x, y] = spot(s)}
      {@const icon = SKILL_ICONS[s.id]}
      {@const before = skillNeeds(s.id)}
      <button
        class="cell"
        class:learned={rank > 0}
        class:maxed={rank >= s.maxRank}
        class:ready={buyable(s)}
        class:locked={!!before && !hiveRank(hive.skills, before.id)}
        style="left: {x - CELL_W / 2}px; top: {y - CELL_H / 2}px; width: {CELL_W}px; height: {CELL_H}px"
        aria-label="{s.name}, rank {rank} of {s.maxRank}. {s.effect}. {status(s)}"
        aria-disabled={!buyable(s)}
        onmouseenter={() => (hovered = s.id)}
        onmouseleave={() => hovered === s.id && (hovered = null)}
        onfocus={() => (hovered = s.id)}
        onblur={() => hovered === s.id && (hovered = null)}
        onclick={() => { if (buyable(s)) act((st) => learnHiveSkill(st, hive.at, s.id)) }}
      >
        <span class="hex">
          <svg class="sides" width={CELL_W} height={CELL_H} aria-hidden="true">
            {#each RIMS[s.maxRank] as points, k (k)}
              <polyline {points} class:lit={k < rank} />
            {/each}
          </svg>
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
      {@const s = HIVE_SKILLS.find((x) => x.id === hovered)!}
      {@const [x, y] = spot(s)}
      {@const below = y <= centre[1]}
      {@const rank = hiveRank(hive.skills, s.id)}
      <div
        class="card panel"
        style="left: {x}px; top: {below ? y + CELL_H / 2 + 14 / zoom : y - CELL_H / 2 - 10 / zoom}px; transform: translate(-50%, {below ? '0' : '-100%'}) scale({1 / zoom}); transform-origin: 50% {below ? '0' : '100%'}"
      >
        <div class="head">
          <span><b>{s.name}</b> <small>{rank}/{s.maxRank}</small></span>
          {#if rank < s.maxRank}
            {@const price = nextPrice(hive, s.id)}
            <span class="price" class:short={game.honey < price} title="Pollen for rank {rank + 1}">
              <PixelSprite grid={ICONS.puff} scale={2} />{formatNumber(price)}
            </span>
          {/if}
        </div>
        <p>{s.effect}.</p>
        <p class="status">{status(s)}</p>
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
    cursor: grab;
    touch-action: none;
    user-select: none;
    border: var(--p) solid var(--paper-shade);
    background: var(--paper) var(--tile-paper) repeat;
    image-rendering: pixelated;
  }
  .tree.grabbing,
  .tree.grabbing :global(*) {
    cursor: grabbing;
  }
  .board {
    position: absolute;
    left: 0;
    top: 0;
    transform-origin: 0 0;
  }
  /* The comb behind the cells: faint hexagons, and the spokes' links along them. */
  .comb {
    position: absolute;
    inset: 0;
    overflow: visible;
    pointer-events: none;
  }
  .comb polygon {
    fill: none;
    stroke: #e6d6b0;
    stroke-width: 2;
  }
  .comb line {
    stroke: var(--paper-shade);
    stroke-width: 6;
  }
  .comb line.on {
    stroke: #e0a826;
  }
  .spoke-name {
    position: absolute;
    transform: translate(-50%, -50%);
    font-size: 0.7rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--muted);
    background: var(--paper);
    padding: 0 var(--p);
    z-index: 1;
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
    cursor: default;
    z-index: 2;
    transition: transform 0.08s steps(2, end);
  }
  /* Hovered, a cell pops out of the comb with a pixel rim of honey round it. */
  .cell:hover,
  .cell:focus-visible {
    z-index: 3;
    transform: scale(1.1);
    filter: drop-shadow(3px 0 0 #f6c430) drop-shadow(-3px 0 0 #f6c430) drop-shadow(0 3px 0 #f6c430) drop-shadow(0 -3px 0 #f6c430);
  }
  .cell.locked:hover {
    filter: drop-shadow(3px 0 0 #d8c8a4) drop-shadow(-3px 0 0 #d8c8a4) drop-shadow(0 3px 0 #d8c8a4) drop-shadow(0 -3px 0 #d8c8a4);
  }
  /* The hexagon's sides light up rank by rank (the rim's inner half, clipped to the cell). */
  .sides {
    position: absolute;
    inset: 0;
    z-index: 1;
    overflow: hidden;
    shape-rendering: crispEdges;
  }
  .sides polyline {
    fill: none;
    stroke: #d2b98c;
    stroke-width: 10;
    stroke-linejoin: miter;
    stroke-linecap: butt;
  }
  .sides polyline.lit {
    stroke: #f6c430;
  }
  .cell.locked .sides polyline {
    stroke: #c9b48c;
  }
  .cell.ready .sides polyline:not(.lit) {
    animation: ready-rim 1.2s steps(1, end) infinite;
  }
  @keyframes ready-rim {
    50% {
      stroke: #fff2a0;
    }
  }
  .hex {
    position: absolute;
    inset: 0;
    clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
    background: #b08a5a;
    display: grid;
    place-items: center;
  }
  .hex::before {
    content: '';
    position: absolute;
    inset: 4px;
    clip-path: polygon(50% 0, 100% 25%, 100% 75%, 50% 100%, 0 75%, 0 25%);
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
  .cell.locked .icon {
    opacity: 0.35;
    filter: grayscale(1);
  }
  .cell.ready {
    cursor: pointer;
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
  .card small {
    color: var(--muted);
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
  @media (prefers-reduced-motion: reduce) {
    .cell.ready .sides polyline {
      animation: none;
    }
  }
</style>
