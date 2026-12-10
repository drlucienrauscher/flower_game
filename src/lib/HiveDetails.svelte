<script lang="ts">
  // Details for a selected hive: its honey, bees and paths, and its own skill tree.
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { formatNumber } from './economy'
  import {
    HIVE_BRANCHES, HIVE_SKILLS, hivePrerequisiteMet, hiveName, hiveRank, hiveSkill, nextHiveRankCost, pathLength,
  } from './hives'
  import { hivePaths, honeyCapacity, learnHiveSkill, pathDirections, speciesName, turnHive, type Hive } from './game'
  import { act, game } from './store.svelte'

  let { hive, moving, onmove }: { hive: Hive; moving: boolean; onmove: () => void } = $props()

  const number = $derived(game.hives.indexOf(hive) + 1)
  const paths = $derived(hivePaths(hive))
  const ways = $derived(pathDirections(hive))
  const open = $derived(paths.filter((p) => p.length).length)
</script>

<div class="head">
  <div class="portrait"><PixelSprite grid={ICONS.hive} scale={4} /></div>
  <div>
    <h2>{hiveName(hive.skills)}</h2>
    <div class="growth">Hive {number} · faces {hive.facing}</div>
  </div>
</div>

<div class="honey">
  <PixelSprite grid={ICONS.honey} scale={3} />
  <span><b>{formatNumber(Math.floor(hive.honey))}</b> / {formatNumber(honeyCapacity(hive))} honey</span>
  <span class="bar"><span style="width: {Math.min(1, hive.honey / honeyCapacity(hive)) * 100}%"></span></span>
</div>

<p class="hint">
  {hive.bees.length} bee{hive.bees.length === 1 ? '' : 's'} fl{hive.bees.length === 1 ? 'ies' : 'y'}
  {ways.length === 1 ? `one path, ${ways[0]},` : `${ways.length} paths (${ways.join(', ')})`} up to {pathLength(hive.skills)} patches out
  and back{hive.bees.length < ways.length ? ', taking turns' : ''}. They bring home honey from every flower in bloom they visit and
  carry the last flower's pollen: a flower of the same family it reaches goes to seed.
</p>
{#each hive.bees as bee, k (k)}
  <p class="sub">
    <PixelSprite grid={ICONS.bee} scale={2} />Bee {k + 1}: {ways[bee.path % ways.length]} path, carrying {bee.carry ? `${speciesName(bee.carry)} pollen` : 'nothing'}
  </p>
{/each}
{#if open < paths.length}
  <p class="sub warn">
    {open ? 'A path runs straight into the fence.' : 'The fence is right in front of it.'} Turn or move the hive so its bees have room to fly.
  </p>
{/if}
<div class="actions">
  <button class="small" onclick={() => act((s) => turnHive(s, hive.at))} title="Turn a quarter turn clockwise">Turn</button>
  <button class="small" class:primary={moving} onclick={onmove} title="Move the hive to an empty cleared patch">
    {moving ? 'Cancel move' : 'Move'}
  </button>
</div>

<h3>Hive skills <small>paid with this hive's honey</small></h3>
{#each HIVE_BRANCHES as branch (branch.id)}
  <div class="branch">
    <span class="branch-name">{branch.name}</span>
    {#each HIVE_SKILLS.filter((s) => s.branch === branch.id) as s (s.id)}
      {@const rank = hiveRank(hive.skills, s.id)}
      {@const cost = nextHiveRankCost(hive.skills, s.id)}
      {@const ready = hivePrerequisiteMet(hive.skills, s.id)}
      <button
        class="skill"
        class:learned={rank > 0}
        disabled={cost === null || !ready || hive.honey < cost}
        title={cost === null
          ? 'Fully learned'
          : !ready
            ? `Learn ${hiveSkill(s.requires!.id).name} first`
            : hive.honey < cost
              ? `Needs ${formatNumber(cost)} honey in this hive`
              : `Learn for ${formatNumber(cost)} honey`}
        onclick={() => act((st) => learnHiveSkill(st, hive.at, s.id))}
      >
        <span class="name">{s.name}{#if s.maxRank > 1} <small>{rank}/{s.maxRank}</small>{:else if rank}<small> ✓</small>{/if}</span>
        <span class="effect">{s.effect}</span>
        {#if cost !== null}
          <span class="cost"><PixelSprite grid={ICONS.honey} scale={2} />{formatNumber(cost)}</span>
        {/if}
      </button>
    {/each}
  </div>
{/each}

<style>
  .head {
    display: flex;
    align-items: center;
    gap: calc(3 * var(--p));
  }
  h2 {
    margin-bottom: 0;
  }
  h3 {
    margin: var(--p) 0 0;
    font-size: 0.95rem;
    border-bottom: var(--p) solid var(--paper-shade);
    padding-bottom: var(--p);
  }
  h3 small {
    font-weight: normal;
    color: var(--muted);
    font-size: 0.75rem;
  }
  .portrait {
    background: var(--paper-light);
    box-shadow: 0 0 0 var(--p) var(--paper-shade);
    padding: var(--p);
  }
  .growth {
    font-size: 0.85rem;
    color: var(--muted);
  }
  .honey {
    display: flex;
    align-items: center;
    gap: calc(2 * var(--p));
    font-size: 0.85rem;
    font-variant-numeric: tabular-nums;
  }
  .honey .bar {
    flex: 1;
    height: calc(3 * var(--p));
    background: var(--wood-shade);
    box-shadow: 0 0 0 var(--p) var(--ink);
  }
  .honey .bar span {
    display: block;
    height: 100%;
    background: #f6b830;
  }
  .sub {
    margin: 0;
    font-size: 0.85rem;
    display: flex;
    align-items: center;
    gap: var(--p);
  }
  .warn {
    color: var(--bad);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--p);
  }
  .branch {
    display: flex;
    flex-direction: column;
    gap: var(--p);
  }
  .branch-name {
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--muted);
  }
  .skill {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: 2px calc(2 * var(--p));
    text-align: left;
    padding: calc(2 * var(--p));
  }
  .skill.learned {
    outline: var(--p) solid var(--leaf-dark);
  }
  .skill .name {
    font-size: 0.85rem;
  }
  .skill .name small {
    margin-left: var(--p);
    color: var(--muted);
  }
  .skill .effect {
    grid-column: 1;
    font-size: 0.7rem;
    color: var(--muted);
  }
  .skill .cost {
    grid-column: 2;
    grid-row: 1 / span 2;
    display: inline-flex;
    align-items: center;
    gap: var(--p);
    font-size: 0.8rem;
  }
</style>
