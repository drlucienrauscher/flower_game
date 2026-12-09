<script lang="ts">
  // Details and actions for the selected patch of the field.
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { express } from './genetics'
  import {
    BASE_GROWTH_RATE, WATERING_CANS, flowerValue, formatDuration, formatNumber, growthNeeded, pollenPerSecond, type CanId,
  } from './economy'
  import { canClear, flowerName, growthProgress, nextPlotCost, pollenMultipliers } from './game'
  import { game } from './store.svelte'
  import { formatGrowth } from './format'
  import ShapeIcon from './ShapeIcon.svelte'
  import { COLOR_SHAPE, shapeBonus } from './shapes'

  let {
    index,
    seedLabel,
    onplant,
    onclear,
    onsell,
    onwater,
    moving,
    onmove,
  }: {
    index: number | null
    /** Label of the seed selected in the bag, if any. */
    seedLabel: string | null
    onplant: () => void
    onclear: () => void
    onsell: () => void
    onwater: (can: CanId) => void
    /** True while this flower is waiting for a patch to move to. */
    moving: boolean
    onmove: () => void
  } = $props()

  const flower = $derived(index !== null ? game.plots[index] : null)
  const pheno = $derived(flower ? express(flower.genome) : null)
  const progress = $derived(flower ? growthProgress(flower) : 0)
  const needed = $derived(pheno ? growthNeeded(pheno) : 0)
  const clearCost = $derived(nextPlotCost(game))
  const ownedCans = $derived(WATERING_CANS.filter((c) => c.id in game.cans))
  const multiplier = $derived(index !== null ? pollenMultipliers(game)[index] : 1)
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
      Every flower grows <b>1 growth/s</b>. Water growing flowers with cans from the tool shop to
      add growth in chunks.
    </p>
  {:else if !game.unlocked[index]}
    <h2>Overgrown patch</h2>
    {#if canClear(game, index)}
      <p class="hint">Clear the weeds to plant here.</p>
      <button class="primary" disabled={game.coins < clearCost} onclick={onclear}>
        Clear <PixelSprite grid={ICONS.coin} scale={2} />{formatNumber(clearCost)}
      </button>
      {#if game.coins < clearCost}
        <p class="hint short">You need {formatNumber(Math.ceil(clearCost - game.coins))} more coins. Sell grown flowers to earn some.</p>
      {/if}
    {:else}
      <p class="hint">Too far out to clear yet. Clear a patch directly above, below, left or right of it first (diagonals don't count).</p>
    {/if}
  {:else if !flower || !pheno}
    <h2>Empty soil</h2>
    {#if seedLabel}
      <button class="primary" onclick={onplant}><PixelSprite grid={ICONS.seed} scale={2} />Plant {seedLabel}</button>
    {:else}
      <p class="hint">Pick a seed from your bag, then click this patch to plant it.</p>
    {/if}
  {:else}
    <div class="head">
      <div class="portrait"><Flower {pheno} {progress} scale={3} /></div>
      <div>
        <h2>{progress < 1 ? 'Sprout' : flowerName(flower)}</h2>
        {#if progress < 1}
          <div class="growth"><strong>{formatGrowth(flower.growth)}</strong> / {formatNumber(needed)} growth</div>
        {:else}
          <div class="growth">Fully grown</div>
        {/if}
      </div>
    </div>

    {#if progress < 1}
      <div class="bar"><span style="width: {progress * 100}%"></span></div>
      <p class="hint">Blooms in {formatDuration((needed - flower.growth) / BASE_GROWTH_RATE)}.</p>
      {#if ownedCans.length}
        <div class="actions">
          {#each ownedCans as can (can.id)}
            {@const wait = game.cans[can.id] ?? 0}
            <button
              class:primary={wait <= 0}
              disabled={wait > 0}
              title="Adds {formatDuration(can.growth)} of growth, then refills for {formatDuration(can.refill)}"
              onclick={() => onwater(can.id)}
            >
              <PixelSprite grid={ICONS.can} scale={2} />{can.name}
              <small>{wait > 0 ? `refills in ${formatDuration(wait)}` : `+${formatDuration(can.growth)}`}</small>
            </button>
          {/each}
        </div>
      {:else}
        <p class="hint">Buy a watering can in the tool shop to speed growing flowers up.</p>
      {/if}
      <div class="actions">{@render moveButton()}</div>
    {:else}
      <p class="sub">
        <PixelSprite grid={ICONS.pollen} scale={2} />+{formatNumber(pollenPerSecond(pheno) * multiplier)} pollen/s
        {#if multiplier > 1}<b class="bonus">×{multiplier} shape bonus</b>{/if}
      </p>
      <div class="shape-row">
        <ShapeIcon color={pheno.color} cell={14} />
        <p class="hint">
          {#if multiplier > 1}
            In its {COLOR_SHAPE[pheno.color].name.toLowerCase()} shape with other {pheno.color} flowers.
          {:else}
            Grow {COLOR_SHAPE[pheno.color].cells.length} {pheno.color} flowers in this shape (no rotating)
            for <b>×{shapeBonus(pheno.color)} pollen</b> each.
          {/if}
        </p>
      </div>
      <div class="actions">
        <button class="small" onclick={onsell} title="Sell this flower">
          Sell <PixelSprite grid={ICONS.coin} scale={2} />{formatNumber(flowerValue(pheno))}
        </button>
        {@render moveButton()}
      </div>
    {/if}
  {/if}
</div>

<style>
  .details {
    display: flex;
    flex-direction: column;
    gap: calc(2 * var(--p));
    min-width: 0;
  }
  .details h2 {
    margin-bottom: 0;
  }
  .short {
    color: var(--bad);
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
  .actions small {
    margin-left: var(--p);
    font-variant-numeric: tabular-nums;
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
