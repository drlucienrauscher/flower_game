<script lang="ts">
  import { onMount } from 'svelte'
  import Flower from './lib/Flower.svelte'
  import PixelSprite from './lib/PixelSprite.svelte'
  import Field from './lib/Field.svelte'
  import PlotPanel from './lib/PlotPanel.svelte'
  import DiscoveryPopup from './lib/DiscoveryPopup.svelte'
  import CodexMenu from './lib/CodexMenu.svelte'
  import SkillTree from './lib/SkillTree.svelte'
  import { ICONS } from './lib/icons'
  import { TOTAL_PHENOTYPES } from './lib/genetics'
  import { SEED_BAG_SIZE, WATERING_CANS, formatDuration, formatNumber } from './lib/economy'
  import {
    bagFull, breedFlowers, buyCan, canGrowth, canRefill, skillPoints, takeUnknownSeed, moveFlower, water, flowerName, isMature, plant, seedValue, sellFlower, sellSeed,
    canClear, nextPlotCost, totalPollenRate, unlockPlot,
  } from './lib/game'
  import { act, game, notices, resetGame, startLoop } from './lib/store.svelte'

  onMount(startLoop)

  let selectedSeed = $state<number | null>(null)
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
  const seedLabel = $derived(game.seeds.find((s) => s.id === selectedSeed)?.label ?? null)
  let codexOpen = $state(false)
  let skillsOpen = $state(false)
  const LOGO = { color: 'red', petals: 'five', size: 'large', pattern: 'plain' } as const

  function plantAt(plotIndex: number) {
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
    if (selectedSeed !== null && game.unlocked[plotIndex] && !game.plots[plotIndex]) plantAt(plotIndex)
  }

  function toggleMove(plotIndex: number) {
    movingFrom = movingFrom === plotIndex ? null : plotIndex
    selectedSeed = null
    stopBreeding()
    buyingPlots = false
  }

  function startBreeding() {
    breeding = true
    picks = []
    movingFrom = null
    selectedSeed = null
    buyingPlots = false
  }

  function startBuyingPlots() {
    buyingPlots = true
    movingFrom = null
    selectedSeed = null
    stopBreeding()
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

<header>
  <div class="title panel">
    <div class="logo"><Flower pheno={LOGO} scale={2} /></div>
    <h1>Bloomcraft</h1>
  </div>
  <div class="stats">
    <div class="stat panel">
      <PixelSprite grid={ICONS.coin} scale={4} label="Coins" />
      <div><span>Coins</span><strong>{formatNumber(game.coins)}</strong></div>
    </div>
    <div class="stat panel">
      <PixelSprite grid={ICONS.pollen} scale={4} label="Pollen" />
      <div><span>Pollen <em>+{formatNumber(pollenRate)}/s</em></span><strong>{formatNumber(game.pollen)}</strong></div>
    </div>
    <button class="stat panel codex-button" title="Open the codex" onclick={() => (codexOpen = true)}>
      <PixelSprite grid={ICONS.book} scale={4} label="Codex" />
      <div><span>Codex</span><strong>{game.codex.length}/{TOTAL_PHENOTYPES}</strong></div>
    </button>
    <button class="stat panel codex-button" class:has-points={skillPoints(game) > 0} title="Open the skill tree" onclick={() => (skillsOpen = true)}>
      <PixelSprite grid={ICONS.sparkle} scale={4} label="Skills" />
      <div><span>Skills</span><strong>{skillPoints(game)} pts</strong></div>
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
            : 'Water growing flowers with cans from the tool shop. Press Breed, then click two grown flowers to cross them.'}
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
      <Field selected={selectedPlot} picks={validPicks} {breeding} {buyingPlots} plantMode={selectedSeed !== null} {movingFrom} onselect={clickPlot} />
      {#if selectedPlot !== null}
        {@const i = selectedPlot}
        <PlotPanel
          index={i}
          {seedLabel}
          onplant={() => plantAt(i)}
          onbuyplots={startBuyingPlots}
          onsell={() => sellAt(i)}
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
            <button class="seed" class:primary={selectedSeed === seed.id} onclick={() => {
              selectedSeed = selectedSeed === seed.id ? null : seed.id
              movingFrom = null
              stopBreeding()
              buyingPlots = false
            }}>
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
      <h2>Shop</h2>
      <div class="shop">
        <button
          disabled={bagFull(game)}
          title="A free seed of a basic color. Which one? Plant it and see."
          onclick={() => act((s) => takeUnknownSeed(s))}
        >
          <span class="shop-flower unknown"><PixelSprite grid={ICONS.seed} scale={4} /></span>
          <span>Unknown seed<small>Free</small></span>
        </button>
      </div>
    </section>

    <section class="panel">
      <h2><PixelSprite grid={ICONS.can} scale={3} />Tool shop</h2>
      <div class="shop">
        {#each WATERING_CANS as can (can.id)}
          {@const owned = can.id in game.cans}
          <button
            disabled={owned || game.coins < can.cost}
            title="Adds {formatDuration(canGrowth(game, can))} of growth to a growing flower, then refills for {formatDuration(canRefill(game, can))}. Bought once, used forever."
            onclick={() => act((s) => buyCan(s, can.id))}
          >
            <span class="can tier-{can.id}"><PixelSprite grid={ICONS.can} scale={4} /></span>
            <span>{can.name}<small>+{formatDuration(canGrowth(game, can))} / {formatDuration(canRefill(game, can))}</small><small>{#if owned}Owned{:else}<PixelSprite grid={ICONS.coin} scale={2} />{formatNumber(can.cost)}{/if}</small></span>
          </button>
        {/each}
      </div>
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
  .shop {
    display: flex;
    flex-wrap: wrap;
    gap: calc(3 * var(--p));
  }
  .can.tier-copper {
    filter: hue-rotate(185deg) saturate(1.4);
  }
  .can.tier-silver {
    filter: grayscale(1) brightness(1.15);
  }
  .can.tier-gold {
    filter: hue-rotate(210deg) saturate(2) brightness(1.1);
  }
  .shop-flower {
    height: 36px;
    overflow: hidden;
  }
  .shop-flower.unknown {
    display: flex;
    align-items: center;
  }
  .shop button {
    flex: 1 1 80px;
    flex-direction: column;
    padding: calc(3 * var(--p));
  }
  .shop button > span {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--p);
  }
  .shop small {
    display: inline-flex;
    align-items: center;
    gap: var(--p);
    font-size: 0.75rem;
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
</style>
