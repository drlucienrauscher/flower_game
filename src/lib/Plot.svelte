<script lang="ts">
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { express } from './genetics'
  import { CUTTING_POLLEN_COST, flowerValue, formatDuration, formatNumber, growSeconds, pollenPerSecond } from './economy'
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
  const SEGMENTS = 10
</script>

<div class="plot panel" class:picked>
  {#if picked}<div class="picked-tag">♥ breeding</div>{/if}
  <div class="scene">
    <div class="bed">
      {#if flower && pheno}
        <Flower {pheno} {progress} scale={4} />
      {/if}
    </div>
    <div class="soil"></div>
  </div>

  <div class="info">
    {#if !flower || !pheno}
      <button class="primary" disabled={!canPlant} onclick={onplant}>
        <PixelSprite grid={ICONS.seed} scale={2} />
        {canPlant ? 'Plant here' : 'Empty plot'}
      </button>
    {:else if progress < 1}
      <div class="name">Growing…</div>
      <div class="bar" aria-label="{Math.round(progress * 100)}% grown">
        {#each Array.from({ length: SEGMENTS }) as _, i}
          <span class:filled={progress * SEGMENTS > i}></span>
        {/each}
      </div>
      <div class="sub">{formatDuration(growSeconds(pheno) - flower.growth)} left</div>
    {:else}
      <div class="name">{flowerName(flower)}</div>
      <div class="sub"><PixelSprite grid={ICONS.pollen} scale={2} />+{formatNumber(pollenPerSecond(pheno))}/s</div>
      <div class="actions">
        <button class="small" onclick={onsell} title="Sell this flower">
          <PixelSprite grid={ICONS.coin} scale={2} />{formatNumber(flowerValue(pheno))}
        </button>
        <button class="small" onclick={oncutting} title="Clone into a seed with identical genes ({CUTTING_POLLEN_COST} pollen)">
          <PixelSprite grid={ICONS.scissors} scale={2} />Cut
        </button>
        <button class="small" class:primary={picked} onclick={onpick} title="Pick for breeding">
          <PixelSprite grid={ICONS.heart} scale={2} />Breed
        </button>
      </div>
    {/if}
  </div>
</div>

<style>
  .plot {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    padding: calc(2 * var(--p));
    min-height: 250px;
  }
  .plot.picked {
    background-color: #ffe0ea;
    background-image: none;
    box-shadow:
      0 calc(-1 * var(--p)) 0 0 var(--accent-shade),
      0 var(--p) 0 0 var(--accent-shade),
      calc(-1 * var(--p)) 0 0 0 var(--accent-shade),
      var(--p) 0 0 0 var(--accent-shade),
      inset 0 0 0 var(--p) var(--accent),
      0 calc(3 * var(--p)) 0 0 #00000030;
  }
  .picked-tag {
    position: absolute;
    top: calc(-3 * var(--p));
    right: calc(3 * var(--p));
    background: var(--accent);
    color: #fff;
    font-size: 0.7rem;
    padding: 0 calc(2 * var(--p));
    box-shadow: 0 0 0 var(--p) var(--ink);
    z-index: 1;
  }
  .scene {
    margin: var(--p);
    box-shadow: 0 0 0 var(--p) var(--ink);
  }
  .bed {
    height: 112px;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    background: #a8dcf0;
    box-shadow: inset 0 calc(-4 * var(--p)) 0 0 #c4ecfa;
  }
  .soil {
    height: 32px;
    background: var(--tile-soil) repeat-x;
    background-size: 64px 32px;
    border-top: 4px solid #4f9038;
  }
  .info {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: calc(1.5 * var(--p));
    padding-top: calc(3 * var(--p));
    flex: 1;
  }
  .name {
    font-weight: 700;
    text-align: center;
    font-size: 0.95rem;
  }
  .sub {
    font-size: 0.8rem;
    color: var(--muted);
    display: flex;
    align-items: center;
    gap: var(--p);
  }
  .bar {
    display: flex;
    gap: var(--p);
    padding: var(--p);
    background: var(--ink);
  }
  .bar span {
    width: calc(3 * var(--p));
    height: calc(4 * var(--p));
    background: var(--wood-shade);
  }
  .bar span.filled {
    background: var(--leaf);
    box-shadow: inset 0 var(--p) 0 0 #8ad860;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: var(--p);
  }
</style>
