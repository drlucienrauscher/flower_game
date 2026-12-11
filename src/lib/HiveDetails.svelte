<script lang="ts">
  // Details for a selected hive: the honey it makes, its bees and paths, and its own skill tree.
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { formatNumber } from './economy'
  import { hiveName, combMult } from './hives'
  import { beeHoneyPerMinute, hiveHoneyPerMinute, hivePaths, pathDirections, plotNectar, setBeePath, speciesName, type Hive } from './game'
  import { act, game, pickedBee } from './store.svelte'

  let {
    hive,
    skillsOpen,
    onskills,
  }: {
    hive: Hive
    /** True while this hive's skill menu is open over the field. */
    skillsOpen: boolean
    onskills: () => void
  } = $props()

  const paths = $derived(hivePaths(hive))
  const ways = $derived(pathDirections(hive))
  const open = $derived(paths.filter((p) => p.length).length)
  const nectar = $derived(plotNectar(game))
  const rate = $derived(hiveHoneyPerMinute(game, hive, nectar))
  /** Honey a minute, readable at any size: one decimal below 10. */
  const perMin = (n: number) => (n > 0 && n < 10 ? n.toFixed(1) : formatNumber(Math.round(n)))

  function pick(k: number) {
    pickedBee.hive = hive.at
    pickedBee.k = k
  }
</script>

<div class="head">
  <div class="portrait"><PixelSprite grid={ICONS.hive} scale={4} /></div>
  <div>
    <h2>{hiveName(hive.skills)}</h2>
    <div class="growth">Your hive · in the middle for good</div>
  </div>
</div>

<div class="honey">
  <PixelSprite grid={ICONS.honey} scale={3} />
  <span><b>{perMin(rate)}</b> honey a minute into your jar{#if combMult(hive.skills) > 1} (×{formatNumber(combMult(hive.skills))} from its comb){/if}</span>
</div>
<p class="sub hint" title="Counts every trip as coming home with pollen: a bee that pollinates the last flower on its way back brings home nothing that trip">
  {rate > 0
    ? 'From the flowers in bloom on its bees\' paths, as the garden stands. Crosses cost a little: a bee that pollinates on its way home brings nothing that trip.'
    : 'No flower in bloom on its bees\' paths, so it makes no honey. Plant flowers where its bees fly.'}
</p>

<p class="hint">
  {hive.bees.length} bee{hive.bees.length === 1 ? '' : 's'} · {ways.length} path{ways.length === 1 ? '' : 's'}: {ways.join('; ')}
</p>
{#each hive.bees as bee, k (k)}
  {@const picked = pickedBee.hive === hive.at && pickedBee.k === k}
  <div class="bee-row" class:picked>
    <button class="bee-name small" class:primary={picked} onclick={() => pick(k)} title="Pick this bee to choose its path">
      <PixelSprite grid={ICONS.bee} scale={2} />Bee {k + 1}
    </button>
    <span class="carry">{perMin(beeHoneyPerMinute(game, hive, bee, nectar))}/min · carrying {bee.carry ? `${bee.rich ? 'rich ' : ''}${speciesName(bee.carry)} pollen` : 'nothing'}</span>
    {#if ways.length > 1}
      <select
        class="way"
        aria-label="Path of bee {k + 1}"
        value={bee.path % ways.length}
        onfocus={() => pick(k)}
        onchange={(e) => { pick(k); const p = Number(e.currentTarget.value); if (bee.path % ways.length !== p) act((s) => setBeePath(s, hive.at, k, p)) }}
      >
        {#each ways as way, p (p)}
          <option value={p} disabled={!paths[p].length}>{way} path{paths[p].length ? '' : ' (fence)'}</option>
        {/each}
      </select>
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
    A path runs straight into the fence.
  </p>
{/if}
<div class="actions">
  <button class="small" class:primary={skillsOpen} onclick={onskills} title="The hive's skills, paid with honey from your jar: more bees and new paths">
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
  .way {
    margin-left: auto;
    font: inherit;
    font-size: 0.8rem;
    text-transform: capitalize;
    color: var(--ink);
    background: var(--paper-light);
    border: none;
    box-shadow: 0 0 0 var(--p) var(--ink);
    padding: var(--p) calc(2 * var(--p));
    cursor: pointer;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--p);
  }
</style>
