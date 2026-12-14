<script lang="ts">
  import { hiveRank, tendingSeconds } from './hives'
  // Details and actions for the selected patch of the field.
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { family, familyOf, species } from './species'
  import {
    THORN_SLOWDOWN, formatDuration, formatNumber, growthNeeded,
  } from './economy'
  import {
    bagFull, beeRoute, hiveOn, speciesName, hivePaths, flowerName, growthProgress, plotNectar, plotTimeToBloom,
    honeyMultipliers, underThorns, needsHost, digUp, pollenIn,
  } from './game'
  import { act, game } from './store.svelte'
  import { formatGrowth } from './format'
  import ShapeIcon from './ShapeIcon.svelte'
  import HiveDetails from './HiveDetails.svelte'
  import RarityBadge from './RarityBadge.svelte'
  import { rarityOf } from './rarity'

  let {
    index,
    seedLabel,
    onplant,
    moving,
    onmove,
    hiveSkillsOpen,
    onhiveskills,
  }: {
    index: number | null
    /** Label of the seed selected in the bag, if any. */
    seedLabel: string | null
    onplant: () => void
    /** True while this flower is waiting for a patch to move to. */
    moving: boolean
    onmove: () => void
    /** True while this patch's hive has its skill menu open over the field. */
    hiveSkillsOpen: boolean
    onhiveskills: () => void
  } = $props()

  const flower = $derived(index !== null ? game.plots[index] : null)
  const progress = $derived(flower ? growthProgress(flower) : 0)
  const needed = $derived(flower ? growthNeeded(flower.species) : 0)
  const fam = $derived(flower ? family(familyOf(flower.species)) : null)
  const multiplier = $derived(index !== null ? honeyMultipliers(game)[index] : 1)
  const hive = $derived(index !== null ? hiveOn(game, index) : undefined)
  /** The hives whose bees visit this patch, with how far out it lies. */
  const visits = $derived(
    index === null
      ? []
      : game.hives.flatMap((h) => hivePaths(h).flatMap((p) => (p.includes(index) ? [{ n: game.hives.indexOf(h) + 1, at: p.indexOf(index) + 1 }] : []))),
  )
  /** Seconds of growth a visit gives this patch: the best Tending bees of a hive whose bee flies over it. */
  const tending = $derived(
    index === null
      ? 0
      : Math.max(0, ...game.hives.filter((h) => h.bees.some((b) => !b.asleep && beeRoute(h, b).includes(index))).map((h) => tendingSeconds(h))),
  )
  /** The growing flower (by id) whose Dig up button asks for a second click. */
  let digging = $state<number | null>(null)
</script>

{#snippet moveButton()}
  <button class="small" class:primary={moving} onclick={onmove} title="Replant on another patch, keeping its growth; swaps if that patch has a flower">
    {moving ? 'Cancel move' : 'Move'}
  </button>
{/snippet}

<div class="panel details">
  {#if index === null}
    <h2>Field</h2>
    <p class="hint">Click a patch of the field to look at it.</p>
    <p class="hint">
      Every flower grows <b>1 growth/s</b>. With the hive's Tending bees skill, every bee visit
      to a growing flower adds more.
    </p>
  {:else if hive}
    <HiveDetails {hive} skillsOpen={hiveSkillsOpen} onskills={onhiveskills} />
  {:else if !flower || !fam}
    <h2>Empty soil</h2>
    {#if seedLabel}
      <button class="primary" onclick={onplant}><PixelSprite grid={ICONS.seed} scale={2} />Plant {seedLabel}</button>
    {:else}
      <p class="hint">Pick a seed from your bag, then click this patch to plant it.</p>
    {/if}
  {:else}
    <div class="head">
      <div class="portrait"><Flower species={flower.species} {progress} scale={3} /></div>
      <div>
        <h2>{progress < 1 && !flower.regrowing ? `${fam.one} sprout` : flowerName(flower)}</h2>
        {#if progress < 1}
          <div class="growth"><strong>{formatGrowth(flower.growth)}</strong> / {formatNumber(needed)} growth</div>
        {:else}
          <div class="growth">Fully grown <RarityBadge rarity={rarityOf(flower.species)} /></div>
        {/if}
      </div>
    </div>

    {#if progress < 1}
      <div class="bar"><span style="width: {progress * 100}%"></span></div>
      {#if needsHost(game, index!)}
        <p class="sub warn">Not growing: an orchid sprout needs something right beside it to cling to: a grown flower of another family, or a hive.</p>
      {:else}
        <p class="hint">Blooms in {formatDuration(plotTimeToBloom(game, index!))}.</p>
      {/if}
      {#if flower.regrowing}
        <p class="sub">Growing back after giving a seed: it blooms as {speciesName(flower.species)} again.</p>
      {/if}
      {#if underThorns(game, index!)}
        <p class="sub warn">Thorns: a rose beside it slows it down by {THORN_SLOWDOWN * 100}%.</p>
      {/if}
      {#if tending > 0}
        <p class="sub"><PixelSprite grid={ICONS.bee} scale={2} />Tended: every bee visit adds <b class="bonus">{formatDuration(tending)}</b> of growth</p>
      {:else if flower.tended}
        <p class="sub"><PixelSprite grid={ICONS.bee} scale={2} />Tended by bees while it grew</p>
      {:else}
        <p class="hint">Learn Tending bees in the hive's skills, and bees speed up growing flowers on their paths.</p>
      {/if}
      <div class="actions">
        {@render moveButton()}
        {#if digging === flower.id}
          <button class="small danger" onclick={() => { digging = null; act((s) => digUp(s, index!)) }} title="Gone for good: nothing is paid back">Dig it up for good</button>
          <button class="small" onclick={() => (digging = null)}>Keep it</button>
        {:else}
          <button class="small" onclick={() => (digging = flower.id)} title="Remove this growing flower to free the patch">Dig up</button>
        {/if}
      </div>
    {:else}
        <p class="sub">
          <PixelSprite grid={ICONS.puff} scale={2} />{formatNumber(plotNectar(game)[index!])} pollen per bee visit
          {#if multiplier > 1}<b class="bonus">×{multiplier}</b>{/if}
        </p>
        {#if multiplier > 1}
          {#if game.hives.some((h) => hiveRank(h.skills, 'rich-nectar'))}
            <p class="sub">In its bed its pollen is rich: carried to a flower of its family, rich pollen can make a hybrid seed.</p>
          {:else}
            <p class="sub">In its bed it shines. Once the hive learns Rich pollen, a bed's pollen turns rich and can make hybrid seeds.</p>
          {/if}
        {/if}
        {#if visits.length}
          {#each visits as v, k (k)}
            <p class="sub"><PixelSprite grid={ICONS.bee} scale={2} />On a path of hive {v.n}, patch {v.at} from the hive.</p>
          {/each}
        {:else}
          <p class="sub warn">No bee visits it, so its pollen just waits. Put it on a bee's path.</p>
        {/if}
        {@const wait = pollenIn(game, index!)}
        <p class="sub">
          <PixelSprite grid={ICONS.pollen} scale={2} />{wait > 0 ? `Fills with pollen again in ${formatDuration(wait)}.` : 'Full of pollen: waiting for a bee.'}
        </p>
        {#if flower.breaking !== undefined}
          <p class="sub warn">A broken tulip touches it: it breaks in {formatDuration(flower.breaking)}, unless that tulip is gone first. Broken tulips never set seed.</p>
        {/if}
        {#if flower.resting}
          <p class="sub"><PixelSprite grid={ICONS.windSeed} scale={2} />Let a seed go: it can seed again in {formatDuration(flower.resting)}.</p>
        {/if}
      <p class="lore">{species(flower.species).lore}</p>
      {#if (game.beds ?? []).includes(fam.id)}
        <div class="shape-row"><ShapeIcon family={fam.id} cell={14} /><span class="hint">{fam.name}: {fam.theme}</span></div>
      {:else}
        <div class="shape-row"><span class="hint">{fam.name}: {fam.theme}. Their bed shape is still unknown: set them out until they stand in it.</span></div>
      {/if}
      <div class="actions">
        {@render moveButton()}
        {#if digging === flower.id}
          <button class="small danger" onclick={() => { digging = null; act((s) => digUp(s, index!)) }} title="Gone for good: flowers are not sold">Pull it up for good</button>
          <button class="small" onclick={() => (digging = null)}>Keep it</button>
        {:else}
          <button class="small" onclick={() => (digging = flower.id)} title="Remove this flower to free the patch">Pull up</button>
        {/if}
      </div>
    {/if}
  {/if}
</div>

<style>
  button.danger {
    background: var(--bad);
    color: #fff;
  }
  button.danger:hover {
    background: #c94442;
  }
  .details {
    display: flex;
    flex-direction: column;
    gap: calc(2 * var(--p));
    min-width: 0;
  }
  .details h2 {
    margin-bottom: 0;
  }
  .details > button {
    align-self: flex-start;
  }
  .head {
    display: flex;
    align-items: center;
    gap: calc(3 * var(--p));
  }
  .portrait {
    background: var(--paper-light);
    box-shadow: 0 0 0 var(--p) var(--paper-shade);
    padding: var(--p);
  }
  .growth {
    font-size: 0.85rem;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .growth strong {
    color: var(--text);
  }
  .bar {
    height: calc(3 * var(--p));
    background: var(--wood-shade);
    box-shadow: 0 0 0 var(--p) var(--ink);
    margin: var(--p);
  }
  .bar span {
    display: block;
    height: 100%;
    background: var(--leaf);
  }
  .sub {
    margin: 0;
    font-size: 0.85rem;
    display: flex;
    align-items: center;
    gap: var(--p);
    flex-wrap: wrap;
  }
  .bonus {
    color: var(--leaf-dark);
  }
  .warn {
    color: var(--bad);
  }
  .lore {
    margin: 0;
    font-size: 0.8rem;
    font-style: italic;
    color: var(--muted);
  }
  .shape-row {
    display: flex;
    align-items: center;
    gap: calc(3 * var(--p));
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--p);
  }
</style>
