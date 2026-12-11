<script lang="ts">
  // Details and actions for the selected patch of the field.
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { family, familyOf, species } from './species'
  import {
    THORN_SLOWDOWN, formatDuration, formatNumber, growthNeeded,
  } from './economy'
  import {
    bagFull, canClear, canPower, ownedCan, harvestPod, hiveOn, speciesName, hivePaths, canRefill, flowerName, growthProgress, plotNectar, plotTimeToBloom,
    honeyMultipliers, storageFull, underThorns, needsHost, digUp, cantRegrow, regrowPlot,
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
    onbuyplots,
    onstore,
    onwater,
    moving,
    onmove,
    hiveSkillsOpen,
    onhiveskills,
  }: {
    index: number | null
    /** Label of the seed selected in the bag, if any. */
    seedLabel: string | null
    onplant: () => void
    /** Enter buy-plots mode. */
    onbuyplots: () => void
    /** Move this grown flower into storage. */
    onstore: () => void
    onwater: () => void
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
  const can = $derived(ownedCan(game))
  const multiplier = $derived(index !== null ? honeyMultipliers(game)[index] : 1)
  const hive = $derived(index !== null ? hiveOn(game, index) : undefined)
  /** The hives whose bees visit this patch, with how far out it lies. */
  const visits = $derived(
    index === null
      ? []
      : game.hives.flatMap((h) => hivePaths(h).flatMap((p) => (p.includes(index) ? [{ n: game.hives.indexOf(h) + 1, at: p.indexOf(index) + 1 }] : []))),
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
      Every flower grows <b>1 growth/s</b>. Water growing flowers with cans from the shop to make
      them grow faster for a while.
    </p>
  {:else if !game.unlocked[index]}
    <h2>Overgrown patch</h2>
    {#if canClear(game, index)}
      {#if game.clears > 0}
        <p class="hint">Clear the weeds to plant here. You can clear {game.clears} more patch{game.clears === 1 ? '' : 'es'}.</p>
        <div class="actions">
          <button class="small" onclick={onbuyplots}>Clear a patch</button>
        </div>
      {:else}
        <p class="hint">Every new flower you discover lets you clear one more patch.</p>
      {/if}
    {:else}
      <p class="hint">Too far out to clear yet. Clear a patch directly above, below, left or right of it first (diagonals don't count).</p>
    {/if}
  {:else if hive}
    <HiveDetails {hive} {moving} {onmove} skillsOpen={hiveSkillsOpen} onskills={onhiveskills} />
  {:else if !flower || !fam}
    <h2>Empty soil</h2>
    {#if seedLabel}
      <button class="primary" onclick={onplant}><PixelSprite grid={ICONS.seed} scale={2} />Plant {seedLabel}</button>
    {:else}
      <p class="hint">Pick a seed from your bag, then click this patch to plant it.</p>
    {/if}
    {#if !cantRegrow(game, index)}
      <p class="hint">Need this space elsewhere? Let it grow over and clear another patch instead, for free.</p>
      <div class="actions">
        <button class="small" onclick={() => act((s) => regrowPlot(s, index))}>Let it grow over</button>
      </div>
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
      {#if flower.boost}
        <p class="sub"><PixelSprite grid={ICONS.can} scale={2} />Watered: growing <b class="bonus">×{formatNumber(flower.boost.power)}</b> until it blooms</p>
      {/if}
      {#if can}
        {@const wait = game.can?.left ?? 0}
        {@const weaker = !!flower.boost && flower.boost.power >= canPower(game, can)}
        <div class="actions">
          <button
            class:primary={wait <= 0 && !weaker}
            disabled={wait > 0 || weaker}
            title={weaker
              ? 'Already watered at least this strongly: only a stronger can from the shop helps'
              : `Grows ${formatNumber(canPower(game, can))}× as fast until it blooms, then the can refills for ${formatDuration(canRefill(game))}`}
            onclick={() => onwater()}
          >
            <PixelSprite grid={ICONS.can} scale={2} />Water with the {can.name}
            <small>{wait > 0 ? `refills in ${formatDuration(wait)}` : `×${formatNumber(canPower(game, can))}`}</small>
          </button>
        </div>
      {:else}
        <p class="hint">Buy a watering can in the shop to speed growing flowers up.</p>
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
      {#if flower.pod}
        {@const pod = flower.pod}
        <p class="sub">
          <PixelSprite grid={ICONS.pod} scale={2} />Gone to seed: {pod.label}{#if pod.left > 0}, ripe in {formatDuration(pod.left)}{/if}
        </p>
        <p class="sub hint">It makes no honey now. Harvesting gives one seed, and the flower grows back.</p>
        {#if pod.left <= 0}
          <div class="actions">
            <button class="small primary" disabled={bagFull(game)} onclick={() => act((s) => harvestPod(s, index!))}
              title={bagFull(game) ? 'Your seed bag is full. Plant or throw away a seed first.' : 'Put the seed in your bag'}>
              Harvest seed
            </button>
          </div>
        {/if}
      {:else}
        <p class="sub">
          <PixelSprite grid={ICONS.honey} scale={2} />{formatNumber(plotNectar(game)[index!])} nectar per bee visit
          {#if multiplier > 1}<b class="bonus">×{multiplier}</b>{/if}
        </p>
        {#if multiplier > 1}
          <p class="sub">In its bed its pollen is rich. If a bee pollinates it, it goes to seed and its bed is broken until it regrows.</p>
        {/if}
        {#if visits.length}
          {#each visits as v, k (k)}
            <p class="sub"><PixelSprite grid={ICONS.bee} scale={2} />On a path of hive {v.n}, patch {v.at} from the hive.</p>
          {/each}
        {:else}
          <p class="sub warn">No bee visits it, so it makes no honey. Put it on a hive's path.</p>
        {/if}
      {/if}
      <p class="lore">{species(flower.species).lore}</p>
      <div class="shape-row"><ShapeIcon family={fam.id} cell={14} /><span class="hint">{fam.name}: {fam.theme}</span></div>
      <div class="actions">
        {#if !flower.pod}
        <button
          class="small"
          onclick={onstore}
          disabled={storageFull(game)}
          title={storageFull(game) ? 'Your storage is full. Plant or throw away a stored flower first.' : 'Keep this flower in storage for later; it makes no honey there'}
        >
          Store
        </button>
        {/if}
        {@render moveButton()}
        {#if digging === flower.id}
          <button class="small danger" onclick={() => { digging = null; act((s) => digUp(s, index!)) }} title="Gone for good: flowers are not sold; its codex seed can be bought again">Pull it up for good</button>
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
