<script lang="ts">
  // The hive's skill tree, opened over the field, drawn as a tree of honeycomb cells: the hive at the
  // root, then its Worker bee, then four branches (Paths, Bees, Foraging, Seeds). The hive makes
  // pollen into honeycombs, each dearer than the last; a honeycomb put into a cell learns one rank.
  // Rows open as more honeycombs go into the tree. Hovering a cell shows what it does.
  import PixelSprite from './PixelSprite.svelte'
  import Flower from './Flower.svelte'
  import { ICONS } from './icons'
  import { HONEYCOMB, SKILL_ICONS } from './skillIcons'
  import { formatNumber } from './economy'
  import {
    HIVE_BRANCHES, HIVE_SKILLS, cantLearn, hiveName, hiveRank, pointCost, pointsSpent, rowOpen,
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

  // Layout. The root skill (Worker bee) sits under the hive; every other skill goes in its branch's
  // column, one level below the root per row of the tree.
  const ROOT: HiveSkillId = 'worker-bee'
  const TOP = 8
  /** Room for the hive at the root, above the Worker bee. */
  const HIVE_H = 64
  const LEVEL = 92
  const CELL_W = 58
  const CELL_H = 66
  const rows = Math.max(...HIVE_SKILLS.map((s) => s.row)) + 1
  const height = TOP + HIVE_H + rows * LEVEL + CELL_H + 30
  const column = (s: HiveSkill) => HIVE_BRANCHES.findIndex((b) => b.id === s.branch)
  const level = (s: HiveSkill) => (s.id === ROOT ? 0 : s.row + 1)
  function spot(s: HiveSkill): [number, number] {
    const x = s.id === ROOT ? width / 2 : ((column(s) + 0.5) * width) / HIVE_BRANCHES.length
    return [x, TOP + HIVE_H + level(s) * LEVEL + CELL_H / 2]
  }
  /**
   * The cell a skill grows from: the skill it needs, else the cell above it in its branch, else
   * the root.
   */
  function parentOf(s: HiveSkill): HiveSkill | null {
    if (s.id === ROOT) return null
    if (s.requires) return HIVE_SKILLS.find((x) => x.id === s.requires!.id) ?? null
    const above = HIVE_SKILLS.filter((x) => x.id !== ROOT && x.branch === s.branch && x.row < s.row).sort((a, b) => b.row - a.row)[0]
    return above ?? HIVE_SKILLS.find((x) => x.id === ROOT)!
  }
  const links = $derived(
    HIVE_SKILLS.flatMap((s) => {
      const p = parentOf(s)
      if (!p) return []
      const [x1, y1] = spot(p)
      const [x2, y2] = spot(s)
      return [{ id: s.id, x1, y1, x2, y2, on: hiveRank(hive.skills, p.id) > 0 }]
    }),
  )

  function status(s: HiveSkill): string {
    const rank = hiveRank(hive.skills, s.id)
    if (rank >= s.maxRank) return 'Fully learned.'
    const why = cantLearn(hive.skills, s.id)
    if (why) return why
    if (free < 1) return `Make a honeycomb first (${formatNumber(cost)} pollen).`
    return `Click to put a honeycomb in: rank ${rank + 1} of ${s.maxRank}.`
  }

  function onkey(e: KeyboardEvent) {
    if (e.key === 'Escape') onclose()
  }
</script>

<svelte:window onkeydown={onkey} />

<div class="menu panel" role="dialog" aria-label="Hive skills">
  <div class="top">
    <h2><PixelSprite grid={ICONS.hive} scale={1} />{hiveName(hive)} skills</h2>
    <span class="pollen" title="Your pollen"><PixelSprite grid={ICONS.puff} scale={2} /><b>{formatNumber(Math.floor(game.honey))}</b></span>
    <button class="small" onclick={onclose} aria-label="Close hive skills">Close</button>
  </div>
  <div class="combs">
    <span class="free" title="Honeycombs ready to put into the tree">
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
      <button class="small" disabled={spent === 0} onclick={() => (confirmingReset = true)} title="Take every honeycomb back out of the tree, for free, to use again">Reset tree</button>
    {/if}
  </div>

  <div class="tree" bind:clientWidth={width} style="height: {height}px">
    <svg class="links" width={width} height={height} aria-hidden="true">
      {#each links as l (l.id)}
        <path class="on" d="M {width / 2} {TOP + 40} V {TOP + HIVE_H}" />
      <path class:on={l.on} d="M {l.x1} {l.y1} V {(l.y1 + l.y2) / 2} H {l.x2} V {l.y2}" />
      {/each}
    </svg>
    {#each HIVE_BRANCHES as branch, c (branch.id)}
      <span class="branch-name" style="left: {((c + 0.5) * width) / HIVE_BRANCHES.length}px; top: {TOP + HIVE_H + LEVEL - 20}px">{branch.name}</span>
    {/each}
    {#each HIVE_SKILLS as s (s.id)}
      {@const rank = hiveRank(hive.skills, s.id)}
      {@const why = cantLearn(hive.skills, s.id)}
      {@const [x, y] = spot(s)}
      {@const icon = SKILL_ICONS[s.id]}
      <button
        class="cell"
        class:learned={rank > 0}
        class:maxed={rank >= s.maxRank}
        class:ready={!why && free > 0}
        class:locked={!rowOpen(hive.skills, s.row) || !!(s.requires && hiveRank(hive.skills, s.requires.id) < s.requires.rank)}
        style="left: {x - CELL_W / 2}px; top: {y - CELL_H / 2}px"
        aria-label="{s.name}, rank {rank} of {s.maxRank}. {s.effect}. {status(s)}"
        aria-disabled={!!why || free < 1}
        onmouseenter={() => (hovered = s.id)}
        onmouseleave={() => hovered === s.id && (hovered = null)}
        onfocus={() => (hovered = s.id)}
        onblur={() => hovered === s.id && (hovered = null)}
        onclick={() => { if (!why && free > 0) act((st) => learnHiveSkill(st, hive.at, s.id)) }}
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
        <span class="pips">
          {#each Array.from({ length: s.maxRank }) as _, k (k)}<span class:full={k < rank}></span>{/each}
        </span>
      </button>
    {/each}
    {#if hovered}
      {@const s = HIVE_SKILLS.find((x) => x.id === hovered)!}
      {@const [x, y] = spot(s)}
      {@const c = s.id === ROOT ? 1.5 : column(s)}
      <div
        class="card panel"
        style="left: {x}px; top: {level(s) >= rows - 1 ? y - CELL_H / 2 - 8 : y + CELL_H / 2 + 14}px; transform: translate({c < 1 ? '-18%' : c > 2 ? '-82%' : '-50%'}, {level(s) >= rows - 1 ? '-100%' : '0'})"
      >
        <b>{s.name}</b> <small>{hiveRank(hive.skills, s.id)}/{s.maxRank}</small>
        <p>{s.effect}.</p>
        <p class="status">{status(s)}</p>
      </div>
    {/if}
    <!-- The hive itself, at the root. -->
    <div class="root" style="left: {width / 2}px; top: {TOP}px" title="The hive makes pollen into honeycombs"><PixelSprite grid={ICONS.hive} scale={2} /></div>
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
  }
  .links {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .links path {
    fill: none;
    stroke: var(--paper-shade);
    stroke-width: 6;
  }
  .links path.on {
    stroke: #e0a826;
  }
  .root {
    position: absolute;
    transform: translateX(-50%);
    line-height: 0;
    z-index: 2;
  }
  .branch-name {
    position: absolute;
    transform: translateX(-50%);
    font-size: 0.7rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--muted);
    background: var(--paper);
    padding: 0 var(--p);
    z-index: 1;
  }
  /* A cell of the comb: a hexagon with a darker rim, its icon in the middle and pips for its ranks. */
  .cell {
    position: absolute;
    width: 58px;
    height: 66px;
    padding: 0;
    margin: 0;
    border: 0;
    background: none;
    box-shadow: none;
    cursor: default;
    z-index: 2;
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
    filter: brightness(1.1);
  }
  .cell:focus-visible {
    outline: var(--p) solid var(--ink);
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
