<script lang="ts">
  // Details and actions for the selected patch of the field.
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { express } from './genetics'
  import {
    WATERING_CANS, flowerValue, formatDuration, formatNumber, growthNeeded, pollenPerSecond, type CanId,
  } from './economy'
  import {
    boostSeconds, canClear, canPower, canRefill, flowerName, growthProgress, plotPollenRates, pollenMultipliers, saleValue, storageFull,
    timeToBloom,
  } from './game'
  import { game } from './store.svelte'
  import { formatGrowth } from './format'
  import ShapeIcon from './ShapeIcon.svelte'
  import RarityBadge from './RarityBadge.svelte'
  import { rarityOf } from './rarity'

  let {
    index,
    seedLabel,
    onplant,
    onbuyplots,
    onsell,
    onstore,
    onwater,
    moving,
    onmove,
  }: {
    index: number | null
    /** Label of the seed selected in the bag, if any. */
    seedLabel: string | null
    onplant: () => void
    /** Enter buy-plots mode. */
    onbuyplots: () => void
    onsell: () => void
    /** Move this grown flower into storage. */
    onstore: () => void
    onwater: (can: CanId) => void
    /** True while this flower is waiting for a patch to move to. */
    moving: boolean
    onmove: () => void
  } = $props()

  const flower = $derived(index !== null ? game.plots[index] : null)
  const pheno = $derived(flower ? express(flower.genome) : null)
  const progress = $derived(flower ? growthProgress(flower) : 0)
  const needed = $derived(pheno ? growthNeeded(pheno) : 0)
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
      Every flower grows <b>1 growth/s</b>. Water growing flowers with cans from the shop to make
      them grow faster for a while.
    </p>
  {:else if !game.unlocked[index]}
    <h2>Overgrown patch</h2>
    {#if canClear(game, index)}
      <p class="hint">Clear the weeds to plant here.</p>
      <div class="actions">
        <button class="small" onclick={onbuyplots}><PixelSprite grid={ICONS.coin} scale={2} />Buy plots</button>
      </div>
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
          <div class="growth">Fully grown <RarityBadge rarity={rarityOf(pheno.color)} /></div>
        {/if}
      </div>
    </div>

    {#if progress < 1}
      <div class="bar"><span style="width: {progress * 100}%"></span></div>
      <p class="hint">Blooms in {formatDuration(timeToBloom(flower))}.</p>
      {#if flower.boost}
        <p class="sub"><PixelSprite grid={ICONS.can} scale={2} />Growing <b class="bonus">×{formatNumber(flower.boost.power)}</b> for {formatDuration(flower.boost.left)} more</p>
      {/if}
      {#if ownedCans.length}
        <div class="actions">
          {#each ownedCans as can (can.id)}
            {@const wait = game.cans[can.id] ?? 0}
            {@const weaker = !!flower.boost && flower.boost.power > canPower(game, can)}
            <button
              class:primary={wait <= 0 && !weaker}
              disabled={wait > 0 || weaker}
              title={weaker
                ? 'A stronger watering is still working on this flower'
                : `Grows ${formatNumber(canPower(game, can))}× as fast for ${formatDuration(boostSeconds(game))}, then refills for ${formatDuration(canRefill(game))}`}
              onclick={() => onwater(can.id)}
            >
              <PixelSprite grid={ICONS.can} scale={2} />{can.name}
              <small>{wait > 0 ? `refills in ${formatDuration(wait)}` : `×${formatNumber(canPower(game, can))}`}</small>
            </button>
          {/each}
        </div>
      {:else}
        <p class="hint">Buy a watering can in the shop to speed growing flowers up.</p>
      {/if}
      <div class="actions">{@render moveButton()}</div>
    {:else}
      <p class="sub">
        <PixelSprite grid={ICONS.pollen} scale={2} />+{formatNumber(plotPollenRates(game)[index!])} pollen/s
        {#if multiplier > 1}<b class="bonus">×{multiplier}</b>{/if}
      </p>
      <div class="shape-row"><ShapeIcon color={pheno.color} cell={14} /></div>
      <div class="actions">
        <button class="small" onclick={onsell} title="Sell this flower">
          Sell <PixelSprite grid={ICONS.coin} scale={2} />{formatNumber(saleValue(game, pheno))}
        </button>
        <button
          class="small"
          onclick={onstore}
          disabled={storageFull(game)}
          title={storageFull(game) ? 'Your storage is full. Plant or sell a stored flower first.' : 'Keep this flower in storage for later; it makes no pollen there'}
        >
          Store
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
