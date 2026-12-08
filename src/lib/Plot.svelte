<script lang="ts">
  import Flower from './Flower.svelte'
  import { express } from './genetics'
  import { CUTTING_POLLEN_COST, flowerValue, formatNumber, growSeconds, pollenPerSecond } from './economy'
  import { flowerName, growthProgress, type Flower as FlowerT } from './game'

  let {
    flower,
    canPlant,
    picked,
    onplant,
    onsell,
    onpick,
    oncutting,
  }: {
    flower: FlowerT | null
    canPlant: boolean
    picked: boolean
    onplant: () => void
    onsell: () => void
    onpick: () => void
    oncutting: () => void
  } = $props()

  const pheno = $derived(flower ? express(flower.genome) : null)
  const progress = $derived(flower ? growthProgress(flower) : 0)
</script>

<div class="plot" class:picked class:empty={!flower}>
  <div class="soil">
    {#if flower && pheno}
      <Flower {pheno} {progress} />
    {/if}
  </div>

  {#if !flower || !pheno}
    <button class="primary" disabled={!canPlant} onclick={onplant}>
      {canPlant ? 'Plant here' : 'Empty plot'}
    </button>
  {:else if progress < 1}
    <div class="name">Growing…</div>
    <div class="bar"><div style="width: {progress * 100}%"></div></div>
    <div class="sub">{Math.ceil(growSeconds(pheno) - flower.growth)}s left</div>
  {:else}
    <div class="name">{flowerName(flower)}</div>
    <div class="sub">+{formatNumber(pollenPerSecond(pheno))} pollen/s</div>
    <div class="actions">
      <button onclick={onsell}>Sell {formatNumber(flowerValue(pheno))}c</button>
      <button onclick={oncutting} title="Clone this flower into a seed with identical genes ({CUTTING_POLLEN_COST} pollen)">
        ✂ Cutting
      </button>
      <button class:primary={picked} onclick={onpick}>{picked ? 'Picked' : 'Breed'}</button>
    </div>
  {/if}
</div>

<style>
  .plot {
    background: var(--card);
    border: 2px solid transparent;
    border-radius: 14px;
    padding: 10px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    min-height: 220px;
    transition: border-color 0.15s;
  }
  .plot.picked {
    border-color: var(--accent);
  }
  .soil {
    height: 125px;
    width: 100%;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    border-bottom: 10px solid var(--soil);
    border-radius: 0 0 8px 8px;
  }
  .name {
    font-weight: 600;
    text-align: center;
    font-size: 0.9rem;
  }
  .sub {
    font-size: 0.8rem;
    color: var(--muted);
  }
  .bar {
    width: 80%;
    height: 6px;
    background: var(--soil);
    border-radius: 3px;
    overflow: hidden;
  }
  .bar div {
    height: 100%;
    background: var(--leaf);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 6px;
  }
  .actions button {
    padding: 5px 9px;
  }
</style>
