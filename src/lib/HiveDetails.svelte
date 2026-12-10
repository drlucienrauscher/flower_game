<script lang="ts">
  // Details for a selected hive: its honey, bees and paths, and its own skill tree.
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { formatNumber } from './economy'
  import { hiveName, pathLength } from './hives'
  import { hivePaths, honeyCapacity, pathDirections, setBeePath, speciesName, turnHive, type Hive } from './game'
  import { act, game, pickedBee } from './store.svelte'

  let {
    hive,
    moving,
    onmove,
    skillsOpen,
    onskills,
  }: {
    hive: Hive
    moving: boolean
    onmove: () => void
    /** True while this hive's skill menu is open over the field. */
    skillsOpen: boolean
    onskills: () => void
  } = $props()

  const number = $derived(game.hives.indexOf(hive) + 1)
  const paths = $derived(hivePaths(hive))
  const ways = $derived(pathDirections(hive))
  const open = $derived(paths.filter((p) => p.length).length)

  function pick(k: number) {
    pickedBee.hive = hive.at
    pickedBee.k = k
  }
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
  {hive.bees.length} bee{hive.bees.length === 1 ? '' : 's'} · {ways.length} path{ways.length === 1 ? '' : 's'} ({ways.join(', ')}) · {pathLength(hive.skills)} patches out
</p>
{#each hive.bees as bee, k (k)}
  {@const picked = pickedBee.hive === hive.at && pickedBee.k === k}
  <div class="bee-row" class:picked>
    <button class="bee-name small" class:primary={picked} onclick={() => pick(k)} title="Pick this bee to choose its path">
      <PixelSprite grid={ICONS.bee} scale={2} />Bee {k + 1}
    </button>
    <span class="carry">carrying {bee.carry ? `${bee.rich ? 'rich ' : ''}${speciesName(bee.carry)} pollen` : 'nothing'}</span>
    {#if ways.length > 1}
      <div class="ways" role="radiogroup" aria-label="Path of bee {k + 1}">
        {#each ways as way, p (p)}
          <button
            class="small way"
            class:primary={bee.path % ways.length === p}
            role="radio"
            aria-checked={bee.path % ways.length === p}
            disabled={!paths[p].length}
            title={paths[p].length ? `Fly the ${way} path` : `The ${way} path runs into the fence`}
            onclick={() => { pick(k); if (bee.path % ways.length !== p) act((s) => setBeePath(s, hive.at, k, p)) }}
          >
            {way}
          </button>
        {/each}
      </div>
    {:else}
      <span class="carry">· {ways[0]} path</span>
    {/if}
  </div>
{/each}
{#if ways.length > 1 && pickedBee.hive !== hive.at}
  <p class="sub hint">Click a bee on the field, or here, and choose which path it flies.</p>
{/if}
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
  <button class="small" class:primary={skillsOpen} onclick={onskills} title="This hive's skills, paid with its own honey">
    <PixelSprite grid={ICONS.sparkle} scale={2} />Skills
  </button>
</div>

<style>
  .head {
    display: flex;
    align-items: center;
    gap: calc(3 * var(--p));
  }
  h2 {
    margin-bottom: 0;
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
  .bee-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--p) calc(2 * var(--p));
    font-size: 0.8rem;
    padding: var(--p);
  }
  .bee-row.picked {
    background: var(--paper-light);
    box-shadow: 0 0 0 var(--p) var(--paper-shade);
  }
  .carry {
    color: var(--muted);
  }
  .ways {
    display: flex;
    flex-wrap: wrap;
    width: 100%;
  }
  .way {
    text-transform: capitalize;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--p);
  }
</style>
