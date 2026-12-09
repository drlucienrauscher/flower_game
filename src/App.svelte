<script lang="ts">
  import { onMount } from 'svelte'
  import Flower from './lib/Flower.svelte'
  import PixelSprite from './lib/PixelSprite.svelte'
  import Field from './lib/Field.svelte'
  import PlotPanel from './lib/PlotPanel.svelte'
  import DiscoveryPopup from './lib/DiscoveryPopup.svelte'
  import CodexMenu from './lib/CodexMenu.svelte'
  import SkillTree from './lib/SkillTree.svelte'
  import ShopMenu from './lib/ShopMenu.svelte'
  import { ICONS } from './lib/icons'
  import { SPECIES } from './lib/species'
  import { HIVES, SEED_BAG_SIZE, STORAGE_SIZE, WATERING_CANS, formatNumber } from './lib/economy'
  import {
    bagFull, breedFlowers, skillPoints, moveFlower, water, flowerName, isMature, plant, seedValue, sellFlower, sellSeed,
    saleValue, sellStoredFlower, storageFull, storeFlower, unstoreFlower,
    canClear, hiveFull, marketNow, pollenCapacity, nextPlotCost, totalPollenRate, unlockPlot,
  } from './lib/game'
  import { act, game, notices, resetGame, startLoop } from './lib/store.svelte'

  onMount(startLoop)

  let selectedSeed = $state<number | null>(null)
  /** Stored flower picked to plant back on the field (by flower id). */
  let selectedStored = $state<number | null>(null)
  let picks = $state<number[]>([])
  let selectedPlot = $state<number | null>(12)
  /** Patch whose flower is being moved; the next patch clicked is where it goes. */
  let movingFrom = $state<number | null>(null)

  /** Breed mode: clicking grown flowers picks parents; the second pick breeds them. */
  let breeding = $state(false)
  /** Buy-plots mode: clearable patches show their price, and clicking one clears it. */
  let buyingPlots = $state(false)

  // Drop picks whose flower was sold or replaced.
  const validPicks = $derived(picks.filter((i) => isMature(game.plots[i])))
  const grownCount = $derived(game.plots.filter(isMature).length)
  const clearable = $derived(game.unlocked.some((_, i) => canClear(game, i)))
  const clearCost = $derived(nextPlotCost(game))
  const pollenRate = $derived(totalPollenRate(game))
  const market = $derived(marketNow(game))
  const storedFlower = $derived(game.storage.find((f) => f.id === selectedStored) ?? null)
  /** What the next click on empty soil plants: the picked seed, or the picked stored flower. */
  const seedLabel = $derived(game.seeds.find((s) => s.id === selectedSeed)?.label ?? (storedFlower ? flowerName(storedFlower) : null))
  const planting = $derived(selectedSeed !== null || storedFlower !== null)
  let codexOpen = $state(false)
  let skillsOpen = $state(false)
  let shopOpen = $state(false)
  const cansOwned = $derived(WATERING_CANS.filter((c) => c.id in game.cans).length)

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
    if (buyingPlots) {
      selectedPlot = plotIndex
      if (canClear(game, plotIndex) && act((s) => unlockPlot(s, plotIndex)) && !clearable) buyingPlots = false
      return
    }
    if (breeding) {
      selectedPlot = plotIndex
      if (!isMature(game.plots[plotIndex])) return
      if (validPicks.includes(plotIndex)) picks = []
      else if (validPicks.length === 0) picks = [plotIndex]
      else if (act((s) => breedFlowers(s, validPicks[0], plotIndex))) picks = []
      return
    }
    if (movingFrom !== null) {
      const from = movingFrom
      movingFrom = null
      if (plotIndex !== from && act((s) => moveFlower(s, from, plotIndex))) {
        // Breeding picks follow their flowers.
        picks = picks.map((p) => (p === from ? plotIndex : p === plotIndex ? from : p))
      }
      selectedPlot = plotIndex
      return
    }
    selectedPlot = plotIndex
    if (planting && game.unlocked[plotIndex] && !game.plots[plotIndex]) plantAt(plotIndex)
  }

  function toggleMove(plotIndex: number) {
    movingFrom = movingFrom === plotIndex ? null : plotIndex
    selectedSeed = null
    selectedStored = null
    stopBreeding()
    buyingPlots = false
  }

  function startBreeding() {
    breeding = true
    picks = []
    movingFrom = null
    selectedSeed = null
    selectedStored = null
    buyingPlots = false
  }

  function startBuyingPlots() {
    buyingPlots = true
    movingFrom = null
    selectedSeed = null
    selectedStored = null
    stopBreeding()
  }

  /** Pick a seed or a stored flower to plant (clicking the picked one again un-picks it). */
  function pickToPlant(kind: 'seed' | 'stored', id: number) {
    const seedId = kind === 'seed' && selectedSeed !== id ? id : null
    const storedId = kind === 'stored' && selectedStored !== id ? id : null
    selectedSeed = seedId
    selectedStored = storedId
    movingFrom = null
    stopBreeding()
    buyingPlots = false
  }

  function storeAt(plotIndex: number) {
    if (act((s) => storeFlower(s, plotIndex))) picks = picks.filter((p) => p !== plotIndex)
  }

  function sellStored(id: number) {
    if (act((s) => sellStoredFlower(s, id)) && selectedStored === id) selectedStored = null
  }

  function stopBreeding() {
    breeding = false
    picks = []
  }

  function sellAt(plotIndex: number) {
    act((s) => sellFlower(s, plotIndex))
  }

  function sellSelectedSeed() {
    if (selectedSeed === null) return
    if (act((s) => sellSeed(s, selectedSeed!))) selectedSeed = null
  }

  /** Reset asks for a second click in the page itself; browser dialogs are blocked in some embeds. */
  let confirmingReset = $state(false)

  function reset() {
    confirmingReset = false
    selectedSeed = null
    selectedStored = null
    movingFrom = null
    stopBreeding()
    buyingPlots = false
    selectedPlot = 12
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
      <PixelSprite grid={ICONS.coin} scale={4} label="Coins" />
      <div><span>Coins</span><strong>{formatNumber(game.coins)}</strong></div>
    </div>
    <div class="stat panel" class:full={hiveFull(game)} title={hiveFull(game) ? `Your ${HIVES[game.hive].name} is full: new pollen is lost until you spend some or buy a bigger hive.` : `Your ${HIVES[game.hive].name} holds ${formatNumber(pollenCapacity(game))} pollen.`}>
      <PixelSprite grid={ICONS.pollen} scale={4} label="Pollen" />
      <div><span>Pollen {#if hiveFull(game)}<em class="full-tag">hive full</em>{:else}<em>+{formatNumber(pollenRate)}/s</em>{/if}</span><strong>{formatNumber(game.pollen)}<small>/{formatNumber(pollenCapacity(game))}</small></strong></div>
    </div>
    <div class="stat panel" title="Tulips sell for this many times their price right now. The market rises and crashes; sell at the top.">
      <span class="market" class:up={market >= 1}>{market >= 1 ? '▲' : '▼'}</span>
      <div><span>Tulip market</span><strong>×{market.toFixed(2)}</strong></div>
    </div>
    <button class="stat panel codex-button" title="Open the codex" onclick={() => (codexOpen = true)}>
      <PixelSprite grid={ICONS.book} scale={4} label="Codex" />
      <div><span>Codex</span><strong>{game.codex.length}/{SPECIES.length}</strong></div>
    </button>
    <button class="stat panel codex-button" class:has-points={skillPoints(game) > 0} title="Open the skill tree" onclick={() => (skillsOpen = true)}>
      <PixelSprite grid={ICONS.sparkle} scale={4} label="Skills" />
      <div><span>Skills</span><strong>{skillPoints(game)} pts</strong></div>
    </button>
    <button class="stat panel codex-button" title="Open the shop" onclick={() => (shopOpen = true)}>
      <PixelSprite grid={ICONS.can} scale={4} label="Shop" />
      <div><span>Shop</span><strong>{cansOwned}/{WATERING_CANS.length} cans</strong></div>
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
      {:else if breeding}
        <PixelSprite grid={ICONS.heart} scale={3} />
        <span class="grow">
          {#if bagFull(game)}
            Your seed bag is full. Plant or sell a seed first.
          {:else if validPicks.length === 0}
            Click a grown flower to pick the first parent.
          {:else}
            <b>{flowerName(game.plots[validPicks[0]]!)}</b> × … click a second grown flower to breed. Each shows its pollen cost.
          {/if}
        </span>
        <button class="primary" onclick={stopBreeding}>Done</button>
      {:else if buyingPlots}
        <PixelSprite grid={ICONS.coin} scale={3} />
        <span class="grow">
          Click an outlined patch to clear it for <b>{formatNumber(clearCost)}</b> coins{#if game.coins < clearCost}<span class="short"> (you have {formatNumber(Math.floor(game.coins))})</span>{/if}.
          Only patches next to your land can be cleared.
        </span>
        <button class="primary" onclick={() => (buyingPlots = false)}>Done</button>
      {:else}
        <span class="hint grow">
          {selectedSeed !== null
            ? 'Click an empty patch of soil to plant your seed.'
            : storedFlower
              ? `Click an empty patch of soil to plant ${flowerName(storedFlower)} from storage.`
              : 'Water growing flowers with cans from the shop to speed them up. Press Breed, then click two grown flowers to cross them.'}
        </span>
        <button
          disabled={!clearable}
          title={clearable ? 'Clear overgrown patches to grow your field' : 'Your whole field is cleared.'}
          onclick={startBuyingPlots}
        >
          <PixelSprite grid={ICONS.coin} scale={2} />Buy plots
        </button>
        <button
          class="primary"
          disabled={grownCount < 2}
          title={grownCount < 2 ? 'You need two grown flowers to breed.' : 'Pick two grown flowers to cross'}
          onclick={startBreeding}
        >
          <PixelSprite grid={ICONS.heart} scale={2} />Breed
        </button>
      {/if}
    </div>

    <div class="garden">
      <Field selected={selectedPlot} picks={validPicks} {breeding} {buyingPlots} plantMode={planting} {movingFrom} onselect={clickPlot} />
      {#if selectedPlot !== null}
        {@const i = selectedPlot}
        <PlotPanel
          index={i}
          {seedLabel}
          onplant={() => plantAt(i)}
          onbuyplots={startBuyingPlots}
          onsell={() => sellAt(i)}
          onstore={() => storeAt(i)}
          onwater={(can) => act((s) => water(s, i, can))}
          moving={movingFrom === i}
          onmove={() => toggleMove(i)}
        />
      {/if}
    </div>
  </section>

  <aside>
    <section class="panel">
      <h2><PixelSprite grid={ICONS.seed} scale={3} />Seed bag <small class:full={bagFull(game)}>({game.seeds.length}/{SEED_BAG_SIZE})</small></h2>
      {#if game.seeds.length === 0}
        <p class="hint">No seeds. Breed flowers or take a free unknown seed from the shop.</p>
      {:else if bagFull(game)}
        <p class="hint short">Your seed bag is full. Plant or sell a seed to make room for new ones.</p>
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
          {@const value = seedValue(seed)}
          <button
            class="small"
            onclick={sellSelectedSeed}
            title={value ? 'Sell this seed' : 'Free shop seeds are worth nothing, so this throws it away'}
          >
            {#if value}Sell seed <PixelSprite grid={ICONS.coin} scale={2} />{value}{:else}Throw away{/if}
          </button>
        {/if}
      {/if}
    </section>

    <section class="panel">
      <h2>Storage <small class:full={storageFull(game)}>({game.storage.length}/{STORAGE_SIZE})</small></h2>
      {#if game.storage.length === 0}
        <p class="hint">Store grown flowers here to keep them for later. Stored flowers make no pollen.</p>
      {/if}
      <ul class="stored">
        {#each game.storage as f (f.id)}
          <li>
            <button class="seed" class:primary={selectedStored === f.id} title="Pick to plant it back on the field" onclick={() => pickToPlant('stored', f.id)}>
              <span class="stored-flower"><Flower species={f.species} scale={1} /></span><span>{flowerName(f)}</span>
            </button>
            <button class="small" title="Sell this flower" onclick={() => sellStored(f.id)}>
              <PixelSprite grid={ICONS.coin} scale={2} />{formatNumber(saleValue(game, f.species))}
            </button>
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
  .stat em {
    font-style: normal;
    color: var(--leaf-dark);
    text-transform: none;
  }
  .stat strong {
    font-size: 1.4rem;
    font-variant-numeric: tabular-nums;
  }
  .stat strong small {
    font-size: 0.85rem;
    color: var(--muted);
  }
  .stat em.full-tag {
    color: var(--bad);
  }
  .stat.full strong {
    color: var(--bad);
  }
  main {
    display: grid;
    grid-template-columns: 1fr 320px;
    gap: calc(6 * var(--p));
    align-items: start;
  }
  @media (max-width: 860px) {
    main {
      grid-template-columns: 1fr;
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
  .market {
    font-size: 1.6rem;
    color: var(--bad);
    width: 32px;
    text-align: center;
  }
  .market.up {
    color: var(--leaf-dark);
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
</style>
