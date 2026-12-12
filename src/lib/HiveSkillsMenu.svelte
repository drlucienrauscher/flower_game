<script lang="ts">
  // The hive's skill tree, opened over the field: four columns (Paths, Bees, Foraging, Seeds), rows
  // that open as points are spent, and skill points bought with honey, each dearer than the last.
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { formatNumber } from './economy'
  import { HIVE_BRANCHES, HIVE_SKILLS, cantLearn, hiveName, hiveRank, pointCost, pointsSpent, rowNeeds, rowOpen } from './hives'
  import { buyHivePoint, freePoints, learnHiveSkill, resetHiveSkills, type Hive } from './game'
  import { act, game } from './store.svelte'

  let { hive, onclose }: { hive: Hive; onclose: () => void } = $props()

  const rows = $derived(Math.max(...HIVE_SKILLS.map((s) => s.row)) + 1)
  const free = $derived(freePoints(hive))
  const cost = $derived(pointCost(hive.points))
  const spent = $derived(pointsSpent(hive.skills))
  /** Resetting asks for a second click. */
  let confirmingReset = $state(false)

  function onkey(e: KeyboardEvent) {
    if (e.key === 'Escape') onclose()
  }
</script>

<svelte:window onkeydown={onkey} />

<div class="menu panel" role="dialog" aria-label="Hive skills">
  <div class="top">
    <h2><PixelSprite grid={ICONS.hive} scale={1} />{hiveName(hive)} skills</h2>
    <span class="honey"><PixelSprite grid={ICONS.honey} scale={2} /><b>{formatNumber(Math.floor(game.honey))}</b></span>
    <button class="small" onclick={onclose} aria-label="Close hive skills">Close</button>
  </div>
  <div class="points">
    <span><b>{free}</b> free point{free === 1 ? '' : 's'} · {spent} spent</span>
    <button class="primary small" disabled={game.honey < cost} onclick={() => act((s) => buyHivePoint(s, hive.at))} title="Each point costs more than the last">
      Buy a point <PixelSprite grid={ICONS.honey} scale={2} />{formatNumber(cost)}
    </button>
    {#if confirmingReset}
      <button class="small" onclick={() => { confirmingReset = false; act((s) => resetHiveSkills(s, hive.at)) }}>Yes, take them back</button>
      <button class="small" onclick={() => (confirmingReset = false)}>Keep</button>
    {:else}
      <button class="small" disabled={spent === 0} onclick={() => (confirmingReset = true)} title="Take back every point spent, for free, to spend again">Reset tree</button>
    {/if}
  </div>
  <p class="hint">Buy points with honey, then spend one on each rank. Each row opens once you have spent {rowNeeds(1)} points per row above it.</p>
  <div class="tree" style="--rows: {rows}">
    {#each HIVE_BRANCHES as branch, c (branch.id)}
      <span class="branch-name" style="grid-column: {c + 1}; grid-row: 1">{branch.name}</span>
    {/each}
    {#each Array.from({ length: rows }, (_, r) => r) as r (r)}
      {#if !rowOpen(hive.skills, r)}
        <span class="lock" style="grid-row: {r + 2}">Opens at {rowNeeds(r)} points spent</span>
      {/if}
    {/each}
    {#each HIVE_SKILLS as s (s.id)}
      {@const rank = hiveRank(hive.skills, s.id)}
      {@const why = cantLearn(hive.skills, s.id)}
      {@const maxed = rank >= s.maxRank}
      <button
        class="skill"
        class:learned={rank > 0}
        class:locked={!rowOpen(hive.skills, s.row)}
        style="grid-column: {HIVE_BRANCHES.findIndex((b) => b.id === s.branch) + 1}; grid-row: {s.row + 2}"
        disabled={!!why || free < 1}
        title={maxed ? 'Fully learned' : why ?? (free < 1 ? 'Buy a skill point first' : 'Spend a point on the next rank')}
        onclick={() => act((st) => learnHiveSkill(st, hive.at, s.id))}
      >
        <span class="name">{s.name}<small>{rank}/{s.maxRank}</small></span>
        <span class="effect">{s.effect}</span>
      </button>
    {/each}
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
  .honey {
    display: inline-flex;
    align-items: center;
    gap: var(--p);
    font-size: 0.85rem;
    font-variant-numeric: tabular-nums;
  }
  .points {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: calc(2 * var(--p));
    font-size: 0.85rem;
  }
  .points > span {
    flex: 1;
  }
  .hint {
    margin: 0;
  }
  .tree {
    position: relative;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    grid-template-rows: auto repeat(var(--rows), auto);
    gap: calc(2 * var(--p));
  }
  .branch-name {
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--muted);
  }
  .lock {
    grid-column: 1 / -1;
    align-self: start;
    justify-self: end;
    z-index: 1;
    font-size: 0.65rem;
    color: var(--muted);
    pointer-events: none;
  }
  .skill {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
    text-align: left;
    padding: calc(2 * var(--p));
  }
  .skill.learned {
    outline: var(--p) solid var(--leaf-dark);
  }
  .skill.locked {
    opacity: 0.55;
  }
  .skill .name {
    font-size: 0.8rem;
  }
  .skill .name small {
    margin-left: var(--p);
    color: var(--muted);
  }
  .skill .effect {
    font-size: 0.65rem;
    color: var(--muted);
  }
</style>
