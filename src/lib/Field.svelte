<script lang="ts">
  // The fenced 5x5 field. Flowers stand right in the soil; click a patch to inspect it.
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import { BIRD_SPRITE, ICONS } from './icons'
  import { FEEDER_SIZE } from './birds'
  import { FIELD_SIDE, formatDuration, formatNumber } from './economy'
  import { hiveName, legSeconds } from './hives'
  import { beeRoute, beeTarget, hiveOn, hivePaths, isTaken, pathDirections, canClear, cantRegrow, growthProgress, harvestPod, plotTimeToBloom, honeyMultipliers } from './game'
  import { act, game, pickedBee } from './store.svelte'

  let {
    selected,
    buyingPlots,
    plantMode,
    movingFrom,
    onselect,
    onbee,
    feederSelected,
    onfeeder,
  }: {
    selected: number | null
    /** Clearing mode: patches that can be cleared are outlined. */
    buyingPlots: boolean
    plantMode: boolean
    /** Patch whose flower is being moved, if any: other cleared patches become targets. */
    movingFrom: number | null
    onselect: (index: number) => void
    /** A bee was clicked: the patch of its hive and its number there. */
    onbee: (hive: number, k: number) => void
    feederSelected: boolean
    /** The feeder on the fence was clicked. */
    onfeeder: () => void
  } = $props()

  /** In a mode (planting, buying, moving), bees let clicks through to the patches below. */
  const busy = $derived(buyingPlots || plantMode || movingFrom !== null)

  /** A hive is being moved: it needs an empty patch. */
  const movingStand = $derived(movingFrom !== null && isTaken(game, movingFrom))
  const isTarget = (i: number) =>
    movingFrom !== null && i !== movingFrom && game.unlocked[i] && !isTaken(game, i) && (!movingStand || !game.plots[i])
  /** While a hive is selected, the paths its bees are flying are outlined (unflown ones are not). */
  const selectedHive = $derived(selected !== null ? hiveOn(game, selected) : undefined)
  const path = $derived.by(() => {
    if (!selectedHive) return []
    const paths = hivePaths(selectedHive)
    return [...new Set(selectedHive.bees.map((b) => b.path % paths.length))].flatMap((p) => paths[p])
  })
  const multipliers = $derived(honeyMultipliers(game))
  /** Every bee, drawn over the patch it is flying to, facing left when that lies left of its last stop. */
  const bees = $derived(
    game.hives.flatMap((hive) =>
      hive.bees.map((bee, k) => {
        const route = beeRoute(hive, bee)
        const target = beeTarget(hive, bee)
        const from = route[(bee.stop - 1 + route.length) % route.length]
        return { key: `${hive.at}-${k}`, hive: hive.at, target, carrying: !!bee.carry, rich: !!bee.rich, left: target % FIELD_SIDE < from % FIELD_SIDE, leg: legSeconds(hive.skills), k }
      }),
    ),
  )
  /** The bird at the feeder for a few seconds after each visit. */
  let visitor = $state(false)
  let seenVisit = game.feeder?.lastVisit?.n ?? 0
  $effect(() => {
    const v = game.feeder?.lastVisit
    if (!v || v.n === seenVisit) return
    seenVisit = v.n
    visitor = true
    const t = setTimeout(() => (visitor = false), 4000)
    return () => clearTimeout(t)
  })

  /** Where the bee is drawn: over the patch it is flying to. */
  const TILE = 100
  const GAP = 6
  function beeSpot(target: number, k: number): string {
    const [r, c] = [Math.floor(target / FIELD_SIDE), target % FIELD_SIDE]
    // Bees of one hive sit a little apart, so two on the same patch don't cover each other.
    return `left: ${GAP + c * (TILE + GAP) + 58 - 18 * (k % 2)}px; top: ${GAP + r * (TILE + GAP) + 8 + 14 * Math.floor(k / 2)}px`
  }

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
      {@const hive = hiveOn(game, i)}
      <div
        class="tile"
        class:soil={unlocked}
        class:grass={!unlocked}
        class:selected={selected === i}
        class:on-path={path.includes(i)}
        class:hive-selected={!!hive && selected === i}
        class:plantable={(plantMode && unlocked && !flower && !isTaken(game, i)) || isTarget(i) || (buyingPlots && game.clears > 0 && canClear(game, i))}
        class:moving={movingFrom === i}
        role="button"
        tabindex="0"
        aria-label={hive ? 'A hive' : unlocked ? (flower ? 'Plot with a flower' : 'Empty plot') : canClear(game, i) ? 'Overgrown patch' : 'Wild patch, too far out to clear'}
        onclick={() => onselect(i)}
        onkeydown={(e) => onkey(e, i)}
      >
        {#if hive}
          <div class="plant hive-tile" title="{hiveName(hive.skills)}: select it to see its bees' paths and its skills">
            <div class="shadow"></div>
            <PixelSprite grid={ICONS.hive} scale={5} />
            {#if selected === i}
              {#each pathDirections(hive) as way (way)}
                <span class="facing {way}"><PixelSprite grid={ICONS.arrow} scale={3} /></span>
              {/each}
            {/if}
          </div>
          <div class="chip honey" title="Honey in this hive">{formatNumber(Math.floor(hive.honey))}</div>
        {:else if flower}
          <div class="plant" class:seeding={!!flower.pod}>
            <div class="shadow"></div>
            <Flower species={flower.species} {progress} scale={3} />
          </div>
          {#if progress < 1}
            <div class="chip growing">
              <span class="bar"><span style="width: {progress * 100}%"></span></span>
              {formatDuration(plotTimeToBloom(game, i))}
            </div>
            {#if flower.boost}
              <div class="chip boost" title="Watered: growing faster until it blooms">×{formatNumber(flower.boost.power)}</div>
            {/if}
          {/if}
          {#if multipliers[i] > 1}
            <div class="chip bonus">×{multipliers[i]}</div>
          {/if}
          {#if flower.pod}
            {@const ripe = flower.pod.left <= 0}
            <button
              class="pod"
              class:ripe
              title={ripe ? `Ripe seed head (${flower.pod.label}): click to harvest` : `Going to seed: ${formatDuration(flower.pod.left)}`}
              aria-label={ripe ? 'Harvest the seed head' : 'Going to seed'}
              onclick={(e) => {
                e.stopPropagation()
                if (ripe) act((s) => harvestPod(s, i))
              }}
              onkeydown={(e) => e.stopPropagation()}
            >
              <PixelSprite grid={ICONS.pod} scale={3} />
              {#if !ripe}<span>{formatDuration(flower.pod.left)}</span>{/if}
            </button>
          {/if}
        {:else if buyingPlots && game.clears > 0 && canClear(game, i)}
          <div class="sign">Clear</div>
        {:else if buyingPlots && !cantRegrow(game, i)}
          <div class="sign regrow">Let grow</div>
        {:else if plantMode && unlocked && !isTaken(game, i)}
          <div class="plant-hint"><PixelSprite grid={ICONS.seed} scale={3} />Plant</div>
        {/if}
        {#if isTarget(i)}
          <div class="chip target">{flower ? 'Swap' : 'Move'}</div>
        {/if}
      </div>
    {/each}
    {#if game.feeder}
      <button
        class="feeder"
        class:selected={feederSelected}
        title="Bird feeder ({game.feeder.seeds.length}/{FEEDER_SIZE} seeds): click to fill it"
        aria-label="Bird feeder"
        onclick={onfeeder}
      >
        <PixelSprite grid={ICONS.feeder} scale={4} />
        <span class="fill">{game.feeder.seeds.length}/{FEEDER_SIZE}</span>
        {#if visitor}
          <span class="visitor" title="A bird at the feeder"><PixelSprite grid={BIRD_SPRITE} scale={4} /></span>
        {/if}
      </button>
    {/if}
    {#each bees as b (b.key)}
      <button
        class="bee"
        class:carrying={b.carrying}
        class:rich={b.rich}
        class:left={b.left}
        class:picked={pickedBee.hive === b.hive && pickedBee.k === b.k}
        class:clickable={!busy}
        style="{beeSpot(b.target, b.k)}; --leg: {b.leg}s"
        title="Bee {b.k + 1}: click to choose its path"
        aria-label="Bee {b.k + 1} of a hive: choose its path"
        tabindex={busy ? -1 : 0}
        onclick={() => onbee(b.hive, b.k)}
      >
        <span><PixelSprite grid={ICONS.bee} scale={3} /></span>
      </button>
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
  .chip.bonus {
    top: 6px;
    left: 6px;
    background: #2e7a2ae0;
    color: #d8ffb0;
  }
  .chip.honey {
    bottom: 6px;
    left: 50%;
    transform: translateX(-50%);
    background: #8a5a08e0;
    color: #ffe7a0;
  }
  .chip.boost {
    top: 6px;
    left: 6px;
    background: #1f5f8ae0;
    color: #c8ecff;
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
  .pod {
    position: absolute;
    right: 4px;
    bottom: 22px;
    z-index: 2;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    padding: 2px;
    background: none;
    border: none;
    box-shadow: none;
    font-size: 0.55rem;
    color: #fff;
    text-shadow: 0 1px 0 var(--ink);
    cursor: default;
    filter: saturate(0.5);
  }
  .pod.ripe {
    cursor: pointer;
    filter: none;
    animation: ripe 0.8s ease-in-out infinite alternate;
  }
  @keyframes ripe {
    from {
      transform: translateY(0);
    }
    to {
      transform: translateY(-4px);
      filter: drop-shadow(0 0 4px #ffe066);
    }
  }
  /* The feeder hangs on the left fence, level with the middle row. */
  .feeder {
    position: absolute;
    z-index: 5;
    left: -40px;
    top: 238px;
    padding: 0;
    background: none;
    box-shadow: none;
    border: none;
    line-height: 0;
    cursor: pointer;
  }
  .feeder.selected {
    filter: drop-shadow(0 0 4px #ffe066) drop-shadow(0 0 2px #ffe066);
  }
  .feeder .fill {
    position: absolute;
    left: 50%;
    bottom: -10px;
    transform: translateX(-50%);
    font-size: 0.6rem;
    line-height: 1;
    padding: 2px 3px;
    color: #fff;
    background: #2b1d14d0;
    box-shadow: 0 0 0 2px var(--ink);
  }
  .visitor {
    position: absolute;
    left: -6px;
    top: -26px;
    animation: hop 0.5s ease-in-out infinite alternate;
  }
  @keyframes hop {
    from {
      transform: translateY(0);
    }
    to {
      transform: translateY(-4px);
    }
  }
  .bee {
    position: absolute;
    z-index: 4;
    pointer-events: none;
    padding: 0;
    margin: 0;
    border: 0;
    background: none;
    box-shadow: none;
    transition:
      left var(--leg) linear,
      top var(--leg) linear;
  }
  .bee.carrying span {
    filter: drop-shadow(0 3px 0 #f6c430);
  }
  .bee.rich span {
    filter: drop-shadow(0 3px 0 #f6c430) drop-shadow(0 0 3px #fff6b0);
  }
  .bee.left {
    transform: scaleX(-1);
  }
  .bee.clickable {
    pointer-events: auto;
    cursor: pointer;
  }
  .bee:hover,
  .bee:active {
    background: none;
    box-shadow: none;
    transform: none;
  }
  .bee.left:hover,
  .bee.left:active {
    transform: scaleX(-1);
  }
  /* The picked bee wears a white ring, so you can follow it. */
  .bee.picked span {
    filter: drop-shadow(0 0 0 #fff) drop-shadow(1px 0 0 #fff) drop-shadow(-1px 0 0 #fff) drop-shadow(0 1px 0 #fff) drop-shadow(0 -1px 0 #fff);
  }
  .tile.on-path::after {
    content: '';
    position: absolute;
    inset: 8px;
    border: 3px dashed #ffe06699;
    pointer-events: none;
  }
  .hive-tile {
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  /* The selected hive sits above its neighbours so its arrow isn't covered by the next patch. */
  .tile.hive-selected {
    z-index: 3;
  }
  /* Arrow on the hive's edge pointing along the bee's path (the sprite points right). */
  .facing {
    position: absolute;
    display: flex;
    line-height: 0;
    animation: nudge 0.9s ease-in-out infinite alternate;
  }
  .facing.right {
    right: -34px;
    top: 50%;
    --turn: 0deg;
    --dx: 3px;
    --dy: 0px;
  }
  .facing.left {
    left: -34px;
    top: 50%;
    --turn: 180deg;
    --dx: -3px;
    --dy: 0px;
  }
  .facing.down {
    bottom: -34px;
    left: 50%;
    --turn: 90deg;
    --dx: 0px;
    --dy: 3px;
  }
  .facing.up {
    top: -34px;
    left: 50%;
    --turn: -90deg;
    --dx: 0px;
    --dy: -3px;
  }
  .facing.right,
  .facing.left {
    margin-top: -12px;
  }
  .facing.down,
  .facing.up {
    margin-left: -12px;
  }
  @keyframes nudge {
    from {
      transform: rotate(var(--turn));
    }
    to {
      transform: translate(var(--dx), var(--dy)) rotate(var(--turn));
    }
  }
  .plant.seeding {
    filter: saturate(0.25) brightness(0.8);
  }
  .bee span {
    display: block;
    animation: buzz 0.7s ease-in-out infinite alternate;
  }
  @keyframes buzz {
    from {
      transform: translate(0, 0) rotate(-8deg);
    }
    to {
      transform: translate(-6px, 4px) rotate(8deg);
    }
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
  .sign.regrow {
    opacity: 0.75;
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
