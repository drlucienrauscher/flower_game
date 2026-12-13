<script lang="ts">
  // The hive's honeycomb, opened over the field: a comb of cells with the hive in the middle (its
  // Worker bee) and six spokes out from it, one per side. Each cell needs the one before it on its
  // spoke, and a rank takes as many honeycombs as the cell's ring. The hive makes pollen into
  // honeycombs, each dearer than the last. Hovering a cell shows what it does.
  import PixelSprite from './PixelSprite.svelte'
  import Flower from './Flower.svelte'
  import { ICONS } from './icons'
  import { HONEYCOMB, SKILL_ICONS } from './skillIcons'
  import { formatNumber } from './economy'
  import {
    HIVE_SKILLS, HIVE_SPOKES, cantLearn, hiveRank, pointCost, pointsSpent, rankCost, skillBefore,
    type HiveSkill, type HiveSkillId,
  } from './hives'
  import { buyHivePoint, freePoints, learnHiveSkill, resetHiveSkills, type Hive } from './game'
  import { act, game } from './store.svelte'

  let { hive, onclose }: { hive: Hive; onclose: () => void } = $props()

  const free = $derived(freePoints(hive))
  const cost = $derived(pointCost(hive.points))
  const spent = $derived(pointsSpent(hive.skills))
  /** Resetting asks for a second click. */
  let confirmingReset = $state(false)
  /** The cell under the pointer (or focused): its card shows. */
  let hovered = $state<HiveSkillId | null>(null)
  let width = $state(600)

  // Layout: a pointy-topped hex grid round the hive. GRID is a grid cell's radius (centre to corner);
  // a skill cell fills its grid cell, and the cells of a spoke sit SPACING grid cells apart, so the
  // links between them run across the comb (and there is room for more cells later). The comb is
  // laid out at its natural size and scaled down to fit the menu's width.
  const GRID = 34
  const SPACING = 2
  const CELL_W = Math.round(GRID * Math.sqrt(3))
  const CELL_H = 2 * GRID
  const MARGIN = 54
  const SQRT3 = Math.sqrt(3)
  const spokeOf = (s: HiveSkill) => HIVE_SPOKES.find((x) => x.id === s.spoke)
  /** Pixel centre of the grid cell at axial (q, r), from the hive's centre. */
  const hexAt = (q: number, r: number): [number, number] => [GRID * SQRT3 * (q + r / 2), GRID * 1.5 * r]
  // How many steps of its direction out a spoke's ring lies. A diagonal spoke's direction already
  // crosses two grid cells, and it starts one step further out, so its cells sit between the other
  // spokes' with a cell of comb round each.
  const stepsOut = (sp: { diagonal?: true }, ring: number) => (sp.diagonal ? ring + 1 : ring * SPACING)
  const axial = (s: HiveSkill): [number, number] => {
    const sp = spokeOf(s)
    if (!sp) return [0, 0]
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
  const spots = [...HIVE_SKILLS.map((s) => hexAt(...axial(s))), ...LABELS.map((l) => l.at)]
  const minX = Math.min(...spots.map((p) => p[0])) - MARGIN
  const maxX = Math.max(...spots.map((p) => p[0])) + MARGIN
  const minY = Math.min(...spots.map((p) => p[1])) - MARGIN
  const maxY = Math.max(...spots.map((p) => p[1])) + MARGIN
  const naturalW = Math.round(maxX - minX)
  const naturalH = Math.round(maxY - minY)
  /** Down to fit, never up: pixel art stays crisp at its own size. */
  const fit = $derived(Math.min(1, width / naturalW))
  const place = ([x, y]: [number, number]): [number, number] => [x - minX, y - minY]
  const spot = (s: HiveSkill) => place(hexAt(...axial(s)))
  const labels = LABELS.map((l) => ({ ...l, xy: place(l.at) }))

  /** The comb behind: every grid cell within the bounds. */
  const backdrop = (() => {
    const out: string[] = []
    const n = Math.ceil(Math.max(naturalW, naturalH) / GRID)
    for (let q = -2 * n; q <= 2 * n; q++) {
      for (let r = -n; r <= n; r++) {
        const [x, y] = place(hexAt(q, r))
        if (x < -GRID || x > naturalW + GRID || y < -GRID || y > naturalH + GRID) continue
        out.push(Array.from({ length: 6 }, (_, k) => {
          const a = (Math.PI / 3) * k - Math.PI / 2
          return `${(x + GRID * Math.cos(a)).toFixed(1)},${(y + GRID * Math.sin(a)).toFixed(1)}`
        }).join(' '))
      }
    }
    return out
  })()
  const links = $derived(
    HIVE_SKILLS.flatMap((s) => {
      const p = skillBefore(s.id)
      if (!p) return []
      const [x1, y1] = spot(p)
      const [x2, y2] = spot(s)
      return [{ id: s.id, x1, y1, x2, y2, on: hiveRank(hive.skills, p.id) > 0 && hiveRank(hive.skills, s.id) > 0 }]
    }),
  )

  /** The corners of a cell's hexagon, clockwise from the top, in the cell's own pixels. */
  const CORNERS: [number, number][] = [
    [CELL_W / 2, 0], [CELL_W, CELL_H / 4], [CELL_W, (3 * CELL_H) / 4], [CELL_W / 2, CELL_H], [0, (3 * CELL_H) / 4], [0, CELL_H / 4],
  ]
  /**
   * Sides of a cell's hexagon lit by its ranks: a one-rank cell lights all six, a three-rank cell
   * two per rank, and so on (cells with other rank counts light their share, rounded down).
   */
  const litSides = (s: HiveSkill, rank: number) => Math.floor((6 * rank) / s.maxRank + 1e-9)

  function status(s: HiveSkill): string {
    const rank = hiveRank(hive.skills, s.id)
    if (rank >= s.maxRank) return 'Fully learned.'
    const why = cantLearn(hive.skills, s.id)
    if (why) return why
    const needs = rankCost(s)
    if (free < needs) return needs > 1 ? `Takes ${needs} honeycombs a rank: make more first.` : `Make a honeycomb first (${formatNumber(cost)} pollen).`
    return `Click to put ${needs > 1 ? `${needs} honeycombs` : 'a honeycomb'} in: rank ${rank + 1} of ${s.maxRank}.`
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
    <span class="free" title="Honeycombs ready to put into the comb">
      {#each Array.from({ length: Math.min(free, 8) }) as _, k (k)}<PixelSprite grid={HONEYCOMB} scale={3} />{/each}
      {#if free > 8}<b>+{free - 8}</b>{/if}
      {#if free === 0}<span class="none">No honeycombs ready</span>{/if}
    </span>
    <button class="primary small" disabled={game.honey < cost} onclick={() => act((s) => buyHivePoint(s, hive.at))} title="Each honeycomb takes more pollen than the last">
      <PixelSprite grid={HONEYCOMB} scale={2} />Make a honeycomb · <PixelSprite grid={ICONS.puff} scale={2} />{formatNumber(cost)}
    </button>
    {#if confirmingReset}
      <button class="small" onclick={() => { confirmingReset = false; act((s) => resetHiveSkills(s, hive.at)) }}>Yes, take them back</button>
      <button class="small" onclick={() => (confirmingReset = false)}>Keep</button>
    {:else}
      <button class="small" disabled={spent === 0} onclick={() => (confirmingReset = true)} title="Take every honeycomb back out of the comb, for free, to use again">Take all back</button>
    {/if}
  </div>

  <div class="tree" bind:clientWidth={width} style="height: {naturalH * fit}px">
   <div class="board" style="width: {naturalW}px; height: {naturalH}px; transform: scale({fit})">
    <svg class="comb" width={naturalW} height={naturalH} aria-hidden="true">
      {#each backdrop as points, k (k)}
        <polygon {points} />
      {/each}
      {#each links as l (l.id)}
        <line class:on={l.on} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} />
      {/each}
    </svg>
    {#each labels as l (l.id)}
      <span class="spoke-name" style="left: {l.xy[0]}px; top: {l.xy[1]}px">{l.name}</span>
    {/each}
    {#each HIVE_SKILLS as s (s.id)}
      {@const rank = hiveRank(hive.skills, s.id)}
      {@const why = cantLearn(hive.skills, s.id)}
      {@const [x, y] = spot(s)}
      {@const icon = SKILL_ICONS[s.id]}
      {@const before = skillBefore(s.id)}
      <button
        class="cell"
        class:root={!s.spoke}
        class:learned={rank > 0}
        class:maxed={rank >= s.maxRank}
        class:ready={!why && free >= rankCost(s)}
        class:locked={!!before && !hiveRank(hive.skills, before.id)}
        style="left: {x - CELL_W / 2}px; top: {y - CELL_H / 2}px; width: {CELL_W}px; height: {CELL_H}px"
        aria-label="{s.name}, rank {rank} of {s.maxRank}. {s.effect}. {status(s)}"
        aria-disabled={!!why || free < rankCost(s)}
        onmouseenter={() => (hovered = s.id)}
        onmouseleave={() => hovered === s.id && (hovered = null)}
        onfocus={() => (hovered = s.id)}
        onblur={() => hovered === s.id && (hovered = null)}
        onclick={() => { if (!why && free >= rankCost(s)) act((st) => learnHiveSkill(st, hive.at, s.id)) }}
      >
        <span class="hex">
          <svg class="sides" width={CELL_W} height={CELL_H} aria-hidden="true">
            {#each CORNERS as c, k (k)}
              {@const d = CORNERS[(k + 1) % 6]}
              <line class:lit={k < litSides(s, rank)} x1={c[0]} y1={c[1]} x2={d[0]} y2={d[1]} />
            {/each}
          </svg>
          <span class="icon">
            {#if !s.spoke}
              <PixelSprite grid={ICONS.hive} scale={2} />
            {:else if 'flower' in icon}
              <span class="flower"><Flower species={icon.flower} scale={1} /></span>
            {:else}
              <PixelSprite grid={icon} scale={3} />
            {/if}
          </span>
        </span>
        <span class="pips">
          {#each Array.from({ length: s.maxRank }) as _, k (k)}<span class:full={k < rank}></span>{/each}
        </span>
      </button>
    {/each}
    {#if hovered}
      {@const s = HIVE_SKILLS.find((x) => x.id === hovered)!}
      {@const [x, y] = spot(s)}
      {@const below = y <= naturalH / 2}
      <div
        class="card panel"
        style="left: {Math.min(Math.max(x, 130), naturalW - 130)}px; top: {below ? y + CELL_H / 2 + 14 : y - CELL_H / 2 - 10}px; transform: translate(-50%, {below ? '0' : '-100%'})"
      >
        <b>{s.name}</b> <small>{hiveRank(hive.skills, s.id)}/{s.maxRank}{rankCost(s) > 1 ? ` · ${rankCost(s)} honeycombs a rank` : ''}</small>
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
    overflow-y: auto;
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
  .free {
    flex: 1;
    display: flex;
    align-items: center;
    gap: var(--p);
    min-height: 24px;
  }
  .none {
    color: var(--muted);
    font-size: 0.75rem;
  }
  .tree {
    position: relative;
    flex-shrink: 0;
    margin-top: calc(2 * var(--p));
    overflow: hidden;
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
  /* A cell of the comb: a hexagon with a darker rim, its icon in the middle and pips for its ranks. */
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
  .sides line {
    stroke: transparent;
    stroke-width: 9;
    stroke-linecap: square;
  }
  .sides line.lit {
    stroke: #f6c430;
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
  .cell.ready .hex {
    background: #e0a826;
    animation: ready 1.2s steps(1, end) infinite;
  }
  @keyframes ready {
    50% {
      background: #fff2a0;
    }
  }
  .cell.learned .hex {
    background: #8a5a10;
  }
  .cell.learned .hex::before {
    background: #f6c430;
  }
  .cell.maxed .hex::before {
    background: #e0a826;
  }
  .cell:hover .hex,
  .cell:focus-visible .hex {
    filter: brightness(1.08);
  }
  .pips {
    position: absolute;
    left: 50%;
    bottom: -9px;
    transform: translateX(-50%);
    display: flex;
    gap: 2px;
  }
  .pips span {
    width: 6px;
    height: 6px;
    background: var(--paper-shade);
    box-shadow: 0 0 0 1px #8a5a10;
  }
  .pips span.full {
    background: #f6c430;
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
  .card p {
    margin: var(--p) 0 0;
  }
  .card .status {
    color: var(--muted);
  }
  @media (prefers-reduced-motion: reduce) {
    .cell.ready .hex {
      animation: none;
    }
  }
</style>
