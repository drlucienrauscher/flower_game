<script lang="ts">
  import { onMount } from 'svelte'
  import Flower from './lib/Flower.svelte'
  import PixelSprite from './lib/PixelSprite.svelte'
  import Field from './lib/Field.svelte'
  import PlotPanel from './lib/PlotPanel.svelte'
  import HiveSkillsMenu from './lib/HiveSkillsMenu.svelte'
  import FeederSkillsMenu from './lib/FeederSkillsMenu.svelte'
  import FeederPanel from './lib/FeederPanel.svelte'
  import DiscoveryPopup from './lib/DiscoveryPopup.svelte'
  import CodexMenu from './lib/CodexMenu.svelte'
  import SkillTree from './lib/SkillTree.svelte'
  import ShopMenu from './lib/ShopMenu.svelte'
  import { ICONS } from './lib/icons'
  import { SPECIES } from './lib/species'
  import { FIELD_SIDE, SEED_BAG_SIZE, STORAGE_SIZE, formatNumber } from './lib/economy'
  import {
    bagFull, skillPoints, moveFlower, water, flowerName, isMature, plant, discardSeed,
    discardStored, storageFull, storeFlower, unstoreFlower,
    canClear, cantRegrow, hiveOn, ownedCan, regrowPlot, unlockPlot,
    honeyPerMinute,
    CENTRE,
  } from './lib/game'
  import { act, game, notices, pickedBee, resetGame, startLoop } from './lib/store.svelte'

  onMount(startLoop)

  // Honey a minute from the garden as it stands, so layout changes show at once.
  const rate = $derived(honeyPerMinute(game))
  /** The fenced field's full width; on a narrower screen the whole field is zoomed down to fit. */
  const FIELD_WIDTH = FIELD_SIDE * 106 + 6 + 48
  let gardenWidth = $state(FIELD_WIDTH)
  const fieldZoom = $derived(Math.min(1, gardenWidth / FIELD_WIDTH))
  let selectedSeed = $state<number | null>(null)
  /** Stored flower picked to plant back on the field (by flower id). */
  let selectedStored = $state<number | null>(null)
  let selectedPlot = $state<number | null>(CENTRE)
  /** Patch of the hive whose skill menu is open over the field, if any. */
  let hiveSkillsAt = $state<number | null>(null)
  const skillsHive = $derived(hiveSkillsAt !== null ? hiveOn(game, hiveSkillsAt) : undefined)
  /** The feeder on the fence is selected: its panel shows instead of a patch's. */
  let feederSelected = $state(false)
  let feederSkillsOpen = $state(false)
  const skillsFeeder = $derived(feederSelected && feederSkillsOpen ? game.feeder : null)
  /** Patch whose flower is being moved; the next patch clicked is where it goes. */
  let movingFrom = $state<number | null>(null)

  /**
   * Clearing mode: patches that can be cleared are outlined, and clicking one clears it; clicking an
   * empty cleared patch lets it grow over and gives it back, so the field can be rearranged for free.
   */
  let buyingPlots = $state(false)

  const clearable = $derived(game.unlocked.some((_, i) => canClear(game, i)))
  /** Patches earned by discoveries and not yet cleared. */
  const clears = $derived(clearable ? game.clears : 0)
  const storedFlower = $derived(game.storage.find((f) => f.id === selectedStored) ?? null)
  /** What the next click on empty soil plants: the picked seed, or the picked stored flower. */
  const seedLabel = $derived(game.seeds.find((s) => s.id === selectedSeed)?.label ?? (storedFlower ? flowerName(storedFlower) : null))
  const planting = $derived(selectedSeed !== null || storedFlower !== null)
  let codexOpen = $state(false)
  let skillsOpen = $state(false)
  let shopOpen = $state(false)
  const heldCan = $derived(ownedCan(game))

  function plantAt(plotIndex: number) {
    if (storedFlower) {
      if (act((s) => unstoreFlower(s, storedFlower.id, plotIndex))) selectedStored = null
      return
    }
    if (selectedSeed === null) return
    if (act((s) => plant(s, selectedSeed!, plotIndex))) selectedSeed = null
  }

  /**
   * Clicking a patch finishes a move if one is under way, plants the selected seed there if it
   * can, and otherwise just selects the patch.
   */
  function clickPlot(plotIndex: number) {
    hiveSkillsAt = null
    feederSelected = false
    feederSkillsOpen = false
    if (plotIndex !== pickedBee.hive) {
      pickedBee.hive = null
      pickedBee.k = null
    }
    if (buyingPlots) {
      selectedPlot = plotIndex
      if (canClear(game, plotIndex)) act((s) => unlockPlot(s, plotIndex))
      else if (!cantRegrow(game, plotIndex)) act((s) => regrowPlot(s, plotIndex))
      return
    }
    if (movingFrom !== null) {
      const from = movingFrom
      movingFrom = null
      if (plotIndex !== from) act((s) => moveFlower(s, from, plotIndex))
      selectedPlot = plotIndex
      return
    }
    selectedPlot = plotIndex
    if (planting && game.unlocked[plotIndex] && !game.plots[plotIndex]) plantAt(plotIndex)
  }

  /** A bee was clicked on the field: select its hive and pick that bee, so its path can be chosen. */
  function pickBee(hiveAt: number, k: number) {
    hiveSkillsAt = null
    selectedPlot = hiveAt
    pickedBee.hive = hiveAt
    pickedBee.k = k
  }

  function toggleMove(plotIndex: number) {
    hiveSkillsAt = null
    movingFrom = movingFrom === plotIndex ? null : plotIndex
    selectedSeed = null
    selectedStored = null
    buyingPlots = false
  }

  function startBuyingPlots() {
    buyingPlots = true
    movingFrom = null
    selectedSeed = null
    selectedStored = null
  }

  /** Pick a seed or a stored flower to plant (clicking the picked one again un-picks it). */
  function pickToPlant(kind: 'seed' | 'stored', id: number) {
    const seedId = kind === 'seed' && selectedSeed !== id ? id : null
    const storedId = kind === 'stored' && selectedStored !== id ? id : null
    selectedSeed = seedId
    selectedStored = storedId
    movingFrom = null
    buyingPlots = false
  }

  function storeAt(plotIndex: number) {
    act((s) => storeFlower(s, plotIndex))
  }

  function throwAwayStored(id: number) {
    if (act((s) => discardStored(s, id)) && selectedStored === id) selectedStored = null
  }

  function throwAwaySelectedSeed() {
    if (selectedSeed === null) return
    if (act((s) => discardSeed(s, selectedSeed!))) selectedSeed = null
  }

  /** Reset asks for a second click in the page itself; browser dialogs are blocked in some embeds. */
  let confirmingReset = $state(false)

  function reset() {
    confirmingReset = false
    selectedSeed = null
    selectedStored = null
    movingFrom = null
    buyingPlots = false
    selectedPlot = CENTRE
    resetGame()
  }
</script>

<DiscoveryPopup />
{#if codexOpen}<CodexMenu onclose={() => (codexOpen = false)} />{/if}
{#if skillsOpen}<SkillTree onclose={() => (skillsOpen = false)} />{/if}
{#if shopOpen}<ShopMenu onclose={() => (shopOpen = false)} />{/if}

<header>
  <div class="title panel">
    <div class="logo"><Flower species="red-rose" scale={2} /></div>
    <h1>Bloomcraft</h1>
  </div>
  <div class="stats">
    <div class="stat panel">
      <PixelSprite grid={ICONS.honey} scale={4} label="Honey" />
      <div title="Honey your bees make a minute with the garden as it stands">
        <span>Honey</span><strong>{formatNumber(Math.floor(game.honey))}</strong>
        <small class="rate">{rate > 0 && rate < 10 ? rate.toFixed(1) : formatNumber(Math.round(rate))}/min</small>
      </div>
    </div>
    <button class="stat panel codex-button" title="Open the codex" onclick={() => (codexOpen = true)}>
      <PixelSprite grid={ICONS.book} scale={4} label="Codex" />
      <div><span>Codex</span><strong>{game.codex.length}/{SPECIES.length}</strong></div>
    </button>
    <button class="stat panel codex-button" class:has-points={skillPoints(game) > 0} title="Open the gardener's skill tree" onclick={() => (skillsOpen = true)}>
      <PixelSprite grid={ICONS.sparkle} scale={4} label="Gardener" />
      <div><span>Gardener</span><strong>{skillPoints(game)} pts</strong></div>
    </button>
    <button class="stat panel codex-button" title="Open the shop" onclick={() => (shopOpen = true)}>
      <PixelSprite grid={ICONS.can} scale={4} label="Shop" />
      <div><span>Shop</span><strong>{heldCan ? heldCan.name : 'No can'}</strong></div>
    </button>
  </div>
</header>

<main>
  <section class="garden-area">
    <div class="breed-bar panel">
      {#if movingFrom !== null}
        <span class="hint">
          Click a patch to move this flower there; picking another flower swaps them. Growth is kept.
        </span>
        <button onclick={() => (movingFrom = null)}>Cancel</button>
      {:else if buyingPlots}
        <PixelSprite grid={ICONS.seed} scale={3} />
        <span class="grow">
          Click an outlined patch to clear it, or an empty patch of soil to let it grow over and clear it somewhere else; both are free.
          You can clear <b>{clears}</b> more; every new flower you discover earns another. Only patches next to your land can be cleared.
        </span>
        <button class="primary" onclick={() => (buyingPlots = false)}>Done</button>
      {:else}
        <span class="hint grow">
          {selectedSeed !== null
            ? 'Click an empty patch of soil to plant your seed.'
            : storedFlower
              ? `Click an empty patch of soil to plant ${flowerName(storedFlower)} from storage.`
              : game.codex.length === 0
                ? 'Plant your daisy beside the hive: its bee flies out the way the hive faces. The hive stands in the middle for good, so plan your garden around it.'
                : 'Select a hive to see its bees\' paths and its skills. Bees gather nectar from flowers in bloom and carry the last flower\'s pollen to the next: a flower they pollinate goes to seed. Their nectar only turns to honey if they come home with pollen.'}
        </span>
        <button
          class:primary={clears > 0}
          title={clears ? 'Clear an overgrown patch to grow your field, or move your patches around' : 'Let empty patches grow over and clear them elsewhere; discover a new flower to earn another.'}
          onclick={startBuyingPlots}
        >
          {clears ? `Clear a patch (${clears})` : 'Rearrange field'}
        </button>
      {/if}
    </div>

    <div class="garden" bind:clientWidth={gardenWidth}>
      <div class="field-holder">
        <div style="zoom: {fieldZoom}">
          <Field
            selected={selectedPlot}
            {buyingPlots}
            plantMode={planting}
            {movingFrom}
            onselect={clickPlot}
            onbee={pickBee}
            {feederSelected}
            onfeeder={() => {
              feederSelected = true
              feederSkillsOpen = false
              selectedPlot = null
              hiveSkillsAt = null
              movingFrom = null
              buyingPlots = false
            }}
          />
        </div>
        {#if skillsHive}<HiveSkillsMenu hive={skillsHive} onclose={() => (hiveSkillsAt = null)} />{/if}
        {#if skillsFeeder}<FeederSkillsMenu feeder={skillsFeeder} onclose={() => (feederSkillsOpen = false)} />{/if}
      </div>
      {#if feederSelected && game.feeder}
        <div class="panel details">
          <FeederPanel feeder={game.feeder} skillsOpen={feederSkillsOpen} onskills={() => (feederSkillsOpen = !feederSkillsOpen)} />
        </div>
      {:else if selectedPlot !== null}
        {@const i = selectedPlot}
        <PlotPanel
          index={i}
          {seedLabel}
          onplant={() => plantAt(i)}
          onbuyplots={startBuyingPlots}
          onstore={() => storeAt(i)}
          onwater={() => act((s) => water(s, i))}
          moving={movingFrom === i}
          onmove={() => toggleMove(i)}
          hiveSkillsOpen={hiveSkillsAt === i}
          onhiveskills={() => {
            movingFrom = null
            hiveSkillsAt = hiveSkillsAt === i ? null : i
          }}
        />
      {/if}
    </div>
  </section>

  <aside>
    <section class="panel">
      <h2><PixelSprite grid={ICONS.seed} scale={3} />Seed bag <small class:full={bagFull(game)}>({game.seeds.length}/{SEED_BAG_SIZE})</small></h2>
      {#if game.seeds.length === 0}
        <p class="hint">No seeds. Harvest flowers that have gone to seed, or buy seeds of flowers you have found in the codex.</p>
      {:else if bagFull(game)}
        <p class="hint short">Your seed bag is full. Plant or throw away a seed to make room for new ones.</p>
      {/if}
      <ul class="seeds">
        {#each game.seeds as seed (seed.id)}
          <li>
            <button class="seed" class:primary={selectedSeed === seed.id} onclick={() => pickToPlant('seed', seed.id)}>
              <PixelSprite grid={ICONS.seed} scale={2} /><span>{seed.label}</span>
            </button>
          </li>
        {/each}
      </ul>
      {#if selectedSeed !== null}
        {@const seed = game.seeds.find((s) => s.id === selectedSeed)}
        {#if seed}
          <button class="small" onclick={throwAwaySelectedSeed} title="Seeds are not sold: this throws it away">Throw away</button>
        {/if}
      {/if}
    </section>

    <section class="panel">
      <h2>Storage <small class:full={storageFull(game)}>({game.storage.length}/{STORAGE_SIZE})</small></h2>
      {#if game.storage.length === 0}
        <p class="hint">Store grown flowers here to keep them for later. Stored flowers make no honey.</p>
      {/if}
      <ul class="stored">
        {#each game.storage as f (f.id)}
          <li>
            <button class="seed" class:primary={selectedStored === f.id} title="Pick to plant it back on the field" onclick={() => pickToPlant('stored', f.id)}>
              <span class="stored-flower"><Flower species={f.species} scale={1} /></span><span>{flowerName(f)}</span>
            </button>
            <button class="small" title="Throw this flower away: flowers are not sold" onclick={() => throwAwayStored(f.id)}>Throw away</button>
          </li>
        {/each}
      </ul>
    </section>

    <section class="panel">
      <h2>Log</h2>
      <ul class="log">
        {#each notices as n (n.id)}
          <li class:bad={!n.ok}>{n.text}</li>
        {/each}
      </ul>
    </section>
  </aside>
</main>

<footer>
  {#if confirmingReset}
    <span class="footnote">Delete your garden, seeds and codex and start over?</span>
    <button class="small danger" onclick={reset}>Yes, reset</button>
    <button class="small" onclick={() => (confirmingReset = false)}>Keep playing</button>
  {:else}
    <button class="small" onclick={() => (confirmingReset = true)}>Reset game</button>
  {/if}
  <span class="footnote">Seeds bred: {game.totalBred} · Autosaves every 10s</span>
</footer>

<style>
  .short,
  small.full {
    color: var(--bad);
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: calc(4 * var(--p));
    margin-bottom: calc(6 * var(--p));
  }
  .title {
    display: flex;
    align-items: center;
    gap: calc(3 * var(--p));
    padding: calc(2 * var(--p)) calc(5 * var(--p)) calc(2 * var(--p)) calc(3 * var(--p));
  }
  .logo {
    height: 40px;
    overflow: hidden;
  }
  h1 {
    font-size: 2rem;
    color: var(--accent-shade);
    text-shadow: 3px 3px 0 var(--paper-shade);
  }
  .stats {
    display: flex;
    gap: calc(4 * var(--p));
    flex-wrap: wrap;
  }
  .stat {
    display: flex;
    align-items: center;
    gap: calc(3 * var(--p));
    padding: calc(2 * var(--p)) calc(4 * var(--p));
    min-width: 150px;
  }
  .stat div {
    display: flex;
    flex-direction: column;
  }
  .stat span {
    font-size: 0.75rem;
    color: var(--muted);
    text-transform: uppercase;
  }
  .stat strong {
    font-size: 1.4rem;
    font-variant-numeric: tabular-nums;
  }
  main {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 320px;
    gap: calc(6 * var(--p));
    align-items: start;
  }
  @media (max-width: 860px) {
    main {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .breed-bar {
    padding: calc(3 * var(--p)) calc(4 * var(--p));
    margin-bottom: calc(5 * var(--p));
    display: flex;
    align-items: center;
    gap: calc(3 * var(--p));
    flex-wrap: wrap;
    min-height: 52px;
  }
  .breed-bar .grow {
    flex: 1;
  }
  .garden {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: calc(5 * var(--p));
  }
  .field-holder {
    position: relative;
  }
  .garden > :global(.details) {
    flex: 1 1 240px;
  }
  aside {
    display: flex;
    flex-direction: column;
    gap: calc(5 * var(--p));
  }
  .seeds {
    list-style: none;
    padding: var(--p);
    margin: 0 0 calc(2 * var(--p));
    display: flex;
    flex-direction: column;
    gap: calc(2 * var(--p));
    max-height: 280px;
    overflow-y: auto;
  }
  .seed {
    width: calc(100% - 2 * var(--p));
    justify-content: flex-start;
    text-align: left;
    font-size: 0.8rem;
  }
  .stored {
    list-style: none;
    padding: var(--p);
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: calc(2 * var(--p));
  }
  .stored li {
    display: flex;
    gap: calc(2 * var(--p));
    align-items: stretch;
  }
  .stored .seed {
    flex: 1;
    min-width: 0;
  }
  .stored-flower {
    height: 20px;
    overflow: hidden;
    display: inline-flex;
    align-items: flex-start;
  }
  .log {
    list-style: none;
    padding: 0;
    margin: 0;
    font-size: 0.8rem;
    display: flex;
    flex-direction: column;
    gap: calc(1.5 * var(--p));
  }
  .log li::before {
    content: '› ';
    color: var(--leaf-dark);
  }
  .log li.bad {
    color: var(--bad);
  }
  .codex-button.has-points strong {
    color: var(--accent);
  }
  .codex-button {
    font: inherit;
    text-align: left;
    justify-content: flex-start;
    margin: var(--p);
  }
  footer {
    margin-top: calc(6 * var(--p));
    display: flex;
    gap: calc(4 * var(--p));
    align-items: center;
  }
  footer button.danger {
    background: var(--bad);
    color: #fff;
  }
  footer button.danger:hover {
    background: #c94442;
  }
  .footnote {
    color: #fff;
    text-shadow: 2px 2px 0 var(--ink);
    font-size: 0.85rem;
  }
  .rate {
    display: block;
    font-size: 0.75rem;
    color: var(--muted);
  }
</style>
