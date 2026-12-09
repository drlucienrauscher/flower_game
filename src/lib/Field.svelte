<script lang="ts">
  // The fenced 3x3 field. Flowers stand right in the soil; click a patch to inspect it.
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { express } from './genetics'
  import { FIELD_SIDE, formatNumber } from './economy'
  import { canClear, growthProgress, growthRate, nextPlotCost, rateIfMoved } from './game'
  import { game } from './store.svelte'
  import { formatRate } from './format'

  let {
    selected,
    picks,
    plantMode,
    movingFrom,
    onselect,
  }: {
    selected: number | null
    picks: number[]
    plantMode: boolean
    /** Patch whose flower is being moved, if any: other cleared patches become targets. */
    movingFrom: number | null
    onselect: (index: number) => void
  } = $props()

  const clearCost = $derived(nextPlotCost(game))
  // Neighbours boosting the selected flower get a label showing how much they add.
  const selectedBoosts = $derived(selected !== null && movingFrom === null ? growthRate(game, selected).boosts : [])
  // While moving a growing flower, each target shows the growth rate it would have there.
  const movingGrows = $derived(movingFrom !== null && !!game.plots[movingFrom] && growthProgress(game.plots[movingFrom]!) < 1)
  const isTarget = (i: number) => movingFrom !== null && i !== movingFrom && game.unlocked[i]

  function onkey(e: KeyboardEvent, i: number) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onselect(i)
    }
  }
</script>

<div class="fence">
  <div class="field" style="--side: {FIELD_SIDE}">
    {#each game.plots as flower, i (i)}
      {@const unlocked = game.unlocked[i]}
      {@const progress = flower ? growthProgress(flower) : 0}
      {@const rate = flower && progress < 1 ? growthRate(game, i) : null}
      {@const boost = selectedBoosts.find((b) => b.index === i)}
      <div
        class="tile"
        class:soil={unlocked}
        class:grass={!unlocked}
        class:wild={!unlocked && !canClear(game, i)}
        class:selected={selected === i}
        class:plantable={(plantMode && unlocked && !flower) || isTarget(i)}
        class:moving={movingFrom === i}
        class:boosted={rate !== null && rate.boosts.length > 0}
        role="button"
        tabindex="0"
        aria-label={unlocked ? (flower ? 'Plot with a flower' : 'Empty plot') : canClear(game, i) ? 'Overgrown patch' : 'Wild patch, too far out to clear'}
        onclick={() => onselect(i)}
        onkeydown={(e) => onkey(e, i)}
      >
        {#if flower}
          <div class="plant">
            <div class="shadow"></div>
            <Flower pheno={express(flower.genome)} {progress} scale={3} />
          </div>
          {#if rate}
            <div class="chip growing">
              <span class="bar"><span style="width: {progress * 100}%"></span></span>
              +{formatRate(rate.total)}/s
            </div>
          {/if}
          {#if picks.includes(i)}
            <div class="heart"><PixelSprite grid={ICONS.heart} scale={3} label="Picked for breeding" /></div>
          {/if}
        {:else if !unlocked && canClear(game, i)}
          <div class="sign" class:short={game.coins < clearCost}>Clear<span><PixelSprite grid={ICONS.coin} scale={2} />{formatNumber(clearCost)}</span></div>
        {:else if plantMode}
          <div class="plant-hint"><PixelSprite grid={ICONS.seed} scale={3} />Plant</div>
        {/if}
        {#if boost}
          <div class="chip boost">+{formatRate(boost.bonus)}</div>
        {/if}
        {#if movingGrows && isTarget(i)}
          <div class="chip target">{flower ? 'Swap' : 'Move'}: +{formatRate(rateIfMoved(game, movingFrom!, i))}/s</div>
        {:else if movingFrom !== null && isTarget(i)}
          <div class="chip target">{flower ? 'Swap' : 'Move'}</div>
        {/if}
      </div>
    {/each}
  </div>
</div>

<style>
  /* Fence: rails tiled along each side, drawn at 4 screen px per sprite pixel. */
  .fence {
    position: relative;
    padding: 40px 24px 40px 24px;
    width: fit-content;
    max-width: 100%;
  }
  .fence::before,
  .fence::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    height: 40px;
    background: var(--tile-fence-h) repeat-x;
    background-size: 32px 40px;
  }
  .fence::before {
    top: 0;
  }
  .fence::after {
    bottom: 0;
  }
  .field {
    position: relative;
    display: grid;
    grid-template-columns: repeat(var(--side), 100px);
    grid-auto-rows: 100px;
    gap: 6px;
    padding: 6px;
    background: #4f9038;
  }
  .field::before,
  .field::after {
    content: '';
    position: absolute;
    top: -8px;
    bottom: -8px;
    width: 24px;
    background: var(--tile-fence-v) repeat-y;
    background-size: 24px 32px;
  }
  .field::before {
    left: -24px;
  }
  .field::after {
    right: -24px;
  }
  @media (max-width: 560px) {
    .field {
      grid-template-columns: repeat(var(--side), 60px);
      grid-auto-rows: 64px;
    }
    .plant :global(svg) {
      width: 46px;
      height: 48px;
    }
  }

  .tile {
    position: relative;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    cursor: pointer;
    outline: none;
  }
  .tile.soil {
    background: #8a5a34 var(--tile-soil) repeat;
    background-size: 64px 32px;
    box-shadow:
      inset 0 3px 0 0 #a87448,
      inset 0 -3px 0 0 #5a3418;
  }
  .tile.grass {
    background: #5e9e40 var(--tile-grass) repeat;
    background-size: 64px;
    filter: saturate(0.85) brightness(0.92);
    align-items: center;
  }
  .tile.wild {
    filter: saturate(0.6) brightness(0.72);
  }
  .tile:hover,
  .tile:focus-visible {
    filter: brightness(1.08);
  }
  .tile.selected {
    box-shadow:
      inset 0 0 0 3px var(--ink),
      inset 0 0 0 6px #ffe066;
  }
  .tile.plantable {
    box-shadow:
      inset 0 0 0 3px #ffe066,
      inset 0 3px 0 0 #a87448;
  }
  .tile.moving .plant {
    opacity: 0.5;
    transform: translateY(-6px);
  }
  .tile.boosted .plant {
    animation: sway 1.6s steps(2) infinite;
  }
  @keyframes sway {
    50% {
      transform: translateY(-3px);
    }
  }

  .plant {
    position: relative;
    margin-bottom: 12px;
  }
  .shadow {
    position: absolute;
    left: 50%;
    bottom: -3px;
    width: 36px;
    height: 6px;
    transform: translateX(-50%);
    background: #00000040;
  }

  .chip {
    position: absolute;
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 0.6rem;
    line-height: 1;
    padding: 3px 4px;
    color: #fff;
    background: #2b1d14d0;
    box-shadow: 0 0 0 3px var(--ink);
    white-space: nowrap;
  }
  .chip.growing {
    bottom: 6px;
    left: 50%;
    transform: translateX(-50%);
  }
  .chip.target {
    top: 6px;
    left: 50%;
    transform: translateX(-50%);
    background: #7a5a10e0;
    color: #ffe066;
  }
  .chip.boost {
    top: 6px;
    left: 6px;
    background: var(--leaf-dark);
  }
  .bar {
    width: 30px;
    height: 6px;
    background: var(--wood-shade);
  }
  .bar span {
    display: block;
    height: 100%;
    background: #8ad860;
  }
  .heart {
    position: absolute;
    top: 6px;
    right: 6px;
  }
  .sign {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    font-size: 0.75rem;
    padding: 4px 8px;
    color: var(--paper-light);
    background: var(--wood);
    box-shadow:
      0 0 0 3px var(--ink),
      inset 3px 3px 0 0 var(--wood-light),
      inset -3px -3px 0 0 var(--wood-shade);
  }
  .sign.short {
    filter: grayscale(0.8) brightness(0.85);
  }
  .sign span {
    display: flex;
    align-items: center;
    gap: 3px;
  }
  .plant-hint {
    display: flex;
    flex-direction: column;
    align-items: center;
    align-self: center;
    gap: 3px;
    color: #ffe066;
    font-size: 0.8rem;
    text-shadow: 2px 2px 0 var(--ink);
  }
</style>
