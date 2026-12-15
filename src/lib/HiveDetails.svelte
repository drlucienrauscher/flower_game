<script lang="ts">
  // The selected hive: its own stats (pollen, warmth, pull, scent) and its honeycomb, which opens
  // over the field. Its bees have their own panel (the Bees button).
  import HiveSprite from './HiveSprite.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { formatDuration, formatNumber } from './economy'
  import {
    WARM_REACH, hiveRank, puffLife, pullReach, pullStrength, seedSeconds, warmthAt, wildPuffSeconds, wildPuffsAtOnce,
  } from './hives'
  import { HONEYCOMB } from './skillIcons'
  import { hiveHoneyPerMinute, type Hive } from './game'
  import { game } from './store.svelte'

  let {
    hive,
    skillsOpen,
    onskills,
  }: {
    hive: Hive
    /** True while this hive's skill tree is open over the field. */
    skillsOpen: boolean
    onskills: () => void
  } = $props()

  const rate = $derived(hiveHoneyPerMinute(game, hive))
  /** Pollen a minute, readable at any size: one decimal below 10. */
  const perMin = (n: number) => (n > 0 && n < 10 ? n.toFixed(1) : formatNumber(Math.round(n)))
  const warm = $derived(warmthAt(hive, 1))
  const pull = $derived(pullStrength(hive))
  const reach = $derived(pullReach(hive))
</script>

<div class="head">
  <div class="portrait"><HiveSprite {hive} /></div>
  <div>
    <h2>The hive</h2>
    <div class="growth">{perMin(rate)} pollen a minute</div>
  </div>
</div>

<button class="small" class:primary={skillsOpen} onclick={onskills} title="The hive's honeycomb: its skills, bought with pollen (H)">
  <PixelSprite grid={HONEYCOMB} scale={2} />Honeycomb
</button>

<dl class="stats">
  <div title="Wild pollen blowing in from the meadow (Sweet scent)"><dt>Wild pollen</dt><dd>every {wildPuffSeconds(hive)}s, {wildPuffsAtOnce(hive)} at once</dd></div>
  <div title="How long drifting pollen stays over the field (Linger)"><dt>Lingers</dt><dd>{formatDuration(puffLife(hive))}</dd></div>
  {#if hiveRank(hive.skills, 'wild-seeds')}
    <div title="How often a seed drifts in from the meadow (Seed wind)"><dt>Meadow seeds</dt><dd>every {formatDuration(seedSeconds(hive))}</dd></div>
  {/if}
  {#if warm > 1}
    <div title="Flowers near the hive grow and fill this much faster (Warm hive, Warmer, Warm reach)"><dt>Warmth</dt><dd>+{Math.round((warm - 1) * 100)}%, {WARM_REACH[hiveRank(hive.skills, 'warm-reach')]} out</dd></div>
  {/if}
  {#if pull > 0}
    <div title="The hive draws drifting pollen in (Hive pull, Pull strength)"><dt>Pull</dt><dd>{pull} patches/s, {reach === Infinity ? 'whole field' : `${reach} out`}</dd></div>
  {/if}
</dl>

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
  .stats {
    display: flex;
    flex-wrap: wrap;
    gap: calc(2 * var(--p)) calc(4 * var(--p));
    margin: 0;
    padding: calc(2 * var(--p));
    background: var(--paper-shade);
  }
  .stats div {
    display: flex;
    flex-direction: column;
  }
  .stats dt {
    font-size: 0.7rem;
    color: var(--muted);
  }
  .stats dd {
    margin: 0;
    font-weight: bold;
    font-size: 0.85rem;
  }
</style>
