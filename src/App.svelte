<script lang="ts">
  import { onMount } from 'svelte'
  import Flower from './lib/Flower.svelte'
  import Plot from './lib/Plot.svelte'
  import { TOTAL_PHENOTYPES, parsePhenotypeKey, phenotypeKey, phenotypeName } from './lib/genetics'
  import { BREED_POLLEN_COST, SEED_SELL_VALUE, WILD_SEED_COST, codexSeedCost, flowerValue, formatNumber, plotCost } from './lib/economy'
  import {
    breedFlowers, buyCodexSeed, buyPlot, buyWildSeed, flowerName, isMature, plant, sellFlower, sellSeed, takeCutting,
    totalPollenRate,
  } from './lib/game'
  import { act, game, notices, resetGame, startLoop } from './lib/store.svelte'

  onMount(startLoop)

  let selectedSeed = $state<number | null>(null)
  let picks = $state<number[]>([])

  // Drop picks whose flower was sold or replaced.
  const validPicks = $derived(picks.filter((i) => isMature(game.plots[i])))
  const pollenRate = $derived(totalPollenRate(game))
  const nextPlotCost = $derived(plotCost(game.plots.length))
  const codex = $derived(
    game.codex.map(parsePhenotypeKey).sort((a, b) => flowerValue(a) - flowerValue(b)),
  )

  function plantAt(plotIndex: number) {
    if (selectedSeed === null) return
    if (act((s) => plant(s, selectedSeed!, plotIndex))) selectedSeed = null
  }

  function togglePick(plotIndex: number) {
    if (validPicks.includes(plotIndex)) picks = validPicks.filter((i) => i !== plotIndex)
    else picks = [...validPicks, plotIndex].slice(-2)
  }

  function sellAt(plotIndex: number) {
    act((s) => sellFlower(s, plotIndex))
  }

  function sellSelectedSeed() {
    if (selectedSeed === null) return
    if (act((s) => sellSeed(s, selectedSeed!))) selectedSeed = null
  }

  function confirmReset() {
    if (confirm('Start over? This deletes your garden and codex.')) {
      selectedSeed = null
      picks = []
      resetGame()
    }
  }
</script>

<header>
  <h1>🌸 Bloomcraft</h1>
  <div class="stats">
    <div class="stat"><span>Coins</span><strong>{formatNumber(game.coins)}</strong></div>
    <div class="stat"><span>Pollen</span><strong>{formatNumber(game.pollen)}</strong><small>+{formatNumber(pollenRate)}/s</small></div>
    <div class="stat"><span>Codex</span><strong>{game.codex.length}/{TOTAL_PHENOTYPES}</strong></div>
  </div>
</header>

<main>
  <section class="garden-area">
    <div class="breed-bar">
      {#if validPicks.length === 2}
        <span>
          Breed <b>{flowerName(game.plots[validPicks[0]]!)}</b> × <b>{flowerName(game.plots[validPicks[1]]!)}</b>
        </span>
        <button class="primary" disabled={game.pollen < BREED_POLLEN_COST} onclick={() => act((s) => breedFlowers(s, validPicks[0], validPicks[1]))}>
          Breed ({BREED_POLLEN_COST} pollen)
        </button>
        <button onclick={() => (picks = [])}>Clear</button>
      {:else}
        <span class="hint">
          {selectedSeed !== null
            ? 'Click "Plant here" on an empty plot.'
            : 'Pick two grown flowers with "Breed" to cross them into a new seed.'}
        </span>
      {/if}
    </div>

    <div class="garden">
      {#each game.plots as flower, i (i)}
        <Plot
          {flower}
          canPlant={selectedSeed !== null}
          picked={validPicks.includes(i)}
          onplant={() => plantAt(i)}
          onsell={() => sellAt(i)}
          onpick={() => togglePick(i)}
          oncutting={() => act((s) => takeCutting(s, i))}
        />
      {/each}
    </div>
  </section>

  <aside>
    <section class="panel">
      <h2>Seed bag <small>({game.seeds.length})</small></h2>
      {#if game.seeds.length === 0}
        <p class="hint">No seeds. Breed flowers or buy wild seeds.</p>
      {/if}
      <ul class="seeds">
        {#each game.seeds as seed (seed.id)}
          <li>
            <button class="seed" class:selected={selectedSeed === seed.id} onclick={() => (selectedSeed = selectedSeed === seed.id ? null : seed.id)}>
              <span class="seed-icon">🌰</span>{seed.label}
            </button>
          </li>
        {/each}
      </ul>
      {#if selectedSeed !== null}
        <button class="small" onclick={sellSelectedSeed}>Sell selected seed ({SEED_SELL_VALUE}c)</button>
      {/if}
    </section>

    <section class="panel">
      <h2>Shop</h2>
      <div class="shop">
        <button disabled={game.coins < WILD_SEED_COST} onclick={() => act((s) => buyWildSeed(s))}>
          Wild seed <small>{WILD_SEED_COST}c</small>
        </button>
        <button disabled={game.coins < nextPlotCost} onclick={() => act(buyPlot)}>
          New plot <small>{formatNumber(nextPlotCost)}c</small>
        </button>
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

<section class="panel codex">
  <h2>Codex <small>{game.codex.length} of {TOTAL_PHENOTYPES} discovered</small></h2>
  {#if codex.length === 0}
    <p class="hint">Grow flowers to fill your codex. Each new kind gives a coin bonus.</p>
  {/if}
  <div class="codex-grid">
    {#each codex as pheno}
      <div class="codex-entry" title={phenotypeName(pheno)}>
        <Flower {pheno} size={56} />
        <span>{phenotypeName(pheno)}</span>
        <small>Sells for {formatNumber(flowerValue(pheno))}c</small>
        <button
          class="small"
          disabled={game.coins < codexSeedCost(pheno)}
          title="Buy a seed of this flower (standard genes, not the original's hidden ones)"
          onclick={() => act((s) => buyCodexSeed(s, phenotypeKey(pheno)))}
        >
          Seed {formatNumber(codexSeedCost(pheno))}c
        </button>
      </div>
    {/each}
  </div>
</section>

<footer>
  <button class="small" onclick={confirmReset}>Reset game</button>
  <span class="hint">Seeds bred: {game.totalBred} · Autosaves every 10s</span>
</footer>

<style>
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 12px;
    margin-bottom: 16px;
  }
  h1 {
    margin: 0;
    font-size: 1.8rem;
  }
  .stats {
    display: flex;
    gap: 10px;
  }
  .stat {
    background: var(--card);
    border-radius: 12px;
    padding: 8px 14px;
    display: flex;
    flex-direction: column;
    min-width: 90px;
  }
  .stat span {
    font-size: 0.75rem;
    color: var(--muted);
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }
  .stat strong {
    font-size: 1.3rem;
    font-variant-numeric: tabular-nums;
  }
  .stat small {
    color: var(--leaf-dark);
    font-size: 0.75rem;
  }
  main {
    display: grid;
    grid-template-columns: 1fr 300px;
    gap: 16px;
    align-items: start;
  }
  @media (max-width: 800px) {
    main {
      grid-template-columns: 1fr;
    }
  }
  .breed-bar {
    background: var(--card);
    border-radius: 12px;
    padding: 10px 14px;
    margin-bottom: 12px;
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    min-height: 40px;
  }
  .garden {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
    gap: 12px;
  }
  aside {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .seeds {
    list-style: none;
    padding: 0;
    margin: 0 0 8px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    max-height: 260px;
    overflow-y: auto;
  }
  .seed {
    width: 100%;
    text-align: left;
    font-size: 0.85rem;
  }
  .seed.selected {
    border-color: var(--accent);
    background: var(--accent-soft);
  }
  .seed-icon {
    margin-right: 6px;
  }
  .shop {
    display: flex;
    gap: 8px;
  }
  .shop button {
    flex: 1;
    display: flex;
    flex-direction: column;
  }
  .log {
    list-style: none;
    padding: 0;
    margin: 0;
    font-size: 0.82rem;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .log li.bad {
    color: var(--bad);
  }
  .codex {
    margin-top: 16px;
  }
  .codex-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
    gap: 8px;
  }
  .codex-entry {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    font-size: 0.75rem;
    background: var(--bg);
    border-radius: 10px;
    padding: 6px;
  }
  .codex-entry small {
    color: var(--muted);
  }
  .codex-entry button {
    margin-top: 4px;
  }
  footer {
    margin-top: 16px;
    display: flex;
    gap: 12px;
    align-items: center;
  }
</style>
