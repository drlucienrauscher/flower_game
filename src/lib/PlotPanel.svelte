<script lang="ts">
  // Details and actions for the selected patch of the field.
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { express } from './genetics'
  import {
    CUTTING_POLLEN_COST, FIELD_SIDE, flowerValue, formatDuration, formatNumber, growthNeeded, pollenPerSecond,
  } from './economy'
  import { canClear, finishCost, flowerName, growthProgress, growthRate, isMature, nextPlotCost } from './game'
  import { game } from './store.svelte'
  import { formatGrowth, formatRate } from './format'

  let {
    index,
    seedLabel,
    picked,
    onplant,
    onclear,
    onsell,
    oncutting,
    onpick,
    onfinish,
    moving,
    onmove,
  }: {
    index: number | null
    /** Label of the seed selected in the bag, if any. */
    seedLabel: string | null
    picked: boolean
    onplant: () => void
    onclear: () => void
    onsell: () => void
    oncutting: () => void
    onpick: () => void
    onfinish: () => void
    /** True while this flower is waiting for a patch to move to. */
    moving: boolean
    onmove: () => void
  } = $props()

  const flower = $derived(index !== null ? game.plots[index] : null)
  const pheno = $derived(flower ? express(flower.genome) : null)
  const progress = $derived(flower ? growthProgress(flower) : 0)
  const rate = $derived(index !== null ? growthRate(game, index) : null)
  const needed = $derived(pheno ? growthNeeded(pheno) : 0)
  const clearCost = $derived(nextPlotCost(game))

  const DIRECTIONS = [['top-left', 'top', 'top-right'], ['left', '', 'right'], ['bottom-left', 'bottom', 'bottom-right']]
  /** Where neighbour n sits relative to the selected cell. */
  function direction(n: number): string {
    const dr = Math.floor(n / FIELD_SIDE) - Math.floor(index! / FIELD_SIDE)
    const dc = (n % FIELD_SIDE) - (index! % FIELD_SIDE)
    return DIRECTIONS[dr + 1][dc + 1]
  }

  function neighborName(n: number): string {
    const f = game.plots[n]
    return f && isMature(f) ? flowerName(f) : 'Sprout'
  }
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
      Every flower grows <b>1 growth/s</b>. Each neighbour (including diagonals) adds more the more
      genetically similar it is, so plant related flowers next to each other.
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

    {#if progress < 1 && rate}
      <div class="bar"><span style="width: {progress * 100}%"></span></div>
      <table class="rates">
        <tbody>
          <tr><td>Base</td><td>+{formatRate(rate.base)}</td></tr>
          {#each rate.boosts as b (b.index)}
            <tr class="boost">
              <td>{neighborName(b.index)} <small>{direction(b.index)} · {Math.round(b.similarity * 100)}% alike</small></td>
              <td>+{formatRate(b.bonus)}</td>
            </tr>
          {/each}
          <tr class="total"><td>Growth per second</td><td>+{formatRate(rate.total)}</td></tr>
        </tbody>
      </table>
      <p class="hint">Blooms in about {formatDuration((needed - flower.growth) / rate.total)} at this rate.</p>
      {@const cost = finishCost(flower)}
      <div class="actions">
        <button
          class="primary"
          disabled={game.pollen < cost}
          title="Spend pollen to make this flower bloom now (1 pollen per 60 growth left)"
          onclick={onfinish}
        >
          Finish now <PixelSprite grid={ICONS.pollen} scale={2} />{formatNumber(cost)}
        </button>
        {@render moveButton()}
      </div>
      {#if game.pollen < cost}
        <p class="hint short">You need {formatNumber(Math.ceil(cost - game.pollen))} more pollen.</p>
      {/if}
    {:else}
      <p class="sub"><PixelSprite grid={ICONS.pollen} scale={2} />+{formatNumber(pollenPerSecond(pheno))} pollen/s</p>
      <div class="actions">
        <button class="small" onclick={onsell} title="Sell this flower">
          Sell <PixelSprite grid={ICONS.coin} scale={2} />{formatNumber(flowerValue(pheno))}
        </button>
        <button class="small" onclick={oncutting} title="Clone into a seed with identical genes">
          <PixelSprite grid={ICONS.scissors} scale={2} />Cut <PixelSprite grid={ICONS.pollen} scale={2} />{CUTTING_POLLEN_COST}
        </button>
        <button class="small" class:primary={picked} onclick={onpick} title="Pick for breeding">
          <PixelSprite grid={ICONS.heart} scale={2} />{picked ? 'Picked' : 'Breed'}
        </button>
        {@render moveButton()}
      </div>
      <p class="hint">Grown flowers still speed up similar neighbours.</p>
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
  .rates {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.8rem;
    font-variant-numeric: tabular-nums;
  }
  .rates td {
    padding: var(--p) 0;
    vertical-align: top;
  }
  .rates td:last-child {
    text-align: right;
    white-space: nowrap;
  }
  .rates small {
    display: block;
    color: var(--muted);
  }
  .rates .boost td:last-child {
    color: var(--leaf-dark);
  }
  .rates .total td {
    border-top: var(--p) solid var(--paper-shade);
    font-weight: 700;
  }
  .sub {
    margin: 0;
    font-size: 0.85rem;
    display: flex;
    align-items: center;
    gap: var(--p);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--p);
  }
</style>
