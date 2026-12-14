<script lang="ts">
  import { onMount } from 'svelte'
  import PixelSprite from './lib/PixelSprite.svelte'
  import Field from './lib/Field.svelte'
  import Meadow from './lib/Meadow.svelte'
  import PlotPanel from './lib/PlotPanel.svelte'
  import HiveSkillsMenu from './lib/HiveSkillsMenu.svelte'
  import DiscoveryPopup from './lib/DiscoveryPopup.svelte'
  import CodexMenu from './lib/CodexMenu.svelte'
  import { ICONS } from './lib/icons'
  import { SPECIES } from './lib/species'
  import { FIELD_SIDE, formatNumber } from './lib/economy'
  import {
    bagFull, bagSize, moveFlower, isMature, plant, discardSeed,
    hiveOn,
    honeyPerMinute, setPaused,
    CENTRE,
  } from './lib/game'
  import { act, game, notices, pickedBee, resetGame, startLoop } from './lib/store.svelte'

  onMount(startLoop)

  // Honey a minute from the garden as it stands, so layout changes show at once.
  const rate = $derived(honeyPerMinute(game))
  /** The field's full width with its border; on a narrower screen the whole field is zoomed down to fit. */
  const FIELD_WIDTH = FIELD_SIDE * 106 + 6 + 32
  let gardenWidth = $state(FIELD_WIDTH)
  const fieldZoom = $derived(Math.min(1, gardenWidth / FIELD_WIDTH))
  let selectedSeed = $state<number | null>(null)
  let selectedPlot = $state<number | null>(CENTRE)
  /** Patch of the hive whose skill menu is open over the field, if any. */
  let hiveSkillsAt = $state<number | null>(null)
  const skillsHive = $derived(hiveSkillsAt !== null ? hiveOn(game, hiveSkillsAt) : undefined)
  /** Patch whose flower is being moved; the next patch clicked is where it goes. */
  let movingFrom = $state<number | null>(null)

  /** What the next click on empty soil plants: the picked seed. */
  const seedLabel = $derived(game.seeds.find((s) => s.id === selectedSeed)?.label ?? null)
  const planting = $derived(selectedSeed !== null)
  let codexOpen = $state(false)
  /** The seed bag shows once you have caught your first seed. */
  const bagShown = $derived(game.seeds.length > 0 || game.plots.some((f) => f) || game.codex.length > 0)
  const hasBee = $derived(game.hives.some((h) => h.bees.length > 0))

  function plantAt(plotIndex: number) {
    if (selectedSeed === null) return
    if (act((s) => plant(s, selectedSeed!, plotIndex))) selectedSeed = null
  }

  /**
   * Clicking a patch finishes a move if one is under way, plants the selected seed there if it
   * can, and otherwise just selects the patch.
   */
  function clickPlot(plotIndex: number) {
    hiveSkillsAt = null
    if (movingFrom !== null) {
      const from = movingFrom
      movingFrom = null
      if (plotIndex !== from) act((s) => moveFlower(s, from, plotIndex))
      selectedPlot = plotIndex
      return
    }
    selectedPlot = plotIndex
    if (planting && !game.plots[plotIndex]) plantAt(plotIndex)
  }

  /** A bee was clicked on the field: select its hive and pick that bee, so its path can be chosen. */
  const togglePause = () => act((s) => setPaused(s, !s.paused))
  /** P (or Space, when nothing is focused) pauses and plays. */
  function onkey(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const free = e.target === document.body
    if (e.key === 'p' || e.key === 'P' || (e.key === ' ' && free)) {
      if (!free && (e.target as HTMLElement).closest('input, textarea')) return
      e.preventDefault()
      togglePause()
    }
  }

  // Leaving the hive (selecting another patch, or none) lets go of its picked bee and the path it
  // showed.
  $effect(() => {
    if (pickedBee.hive !== null && selectedPlot !== pickedBee.hive) {
      pickedBee.hive = null
      pickedBee.k = null
    }
  })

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
  }

  /** Pick a seed to plant (clicking the picked one again un-picks it). */
  function pickSeed(id: number) {
    selectedSeed = selectedSeed !== id ? id : null
    movingFrom = null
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
    movingFrom = null
    selectedPlot = CENTRE
    pickedBee.hive = null
    pickedBee.k = null
    resetGame()
  }
</script>

<svelte:window onkeydown={onkey} />
<DiscoveryPopup />
{#if codexOpen}<CodexMenu onclose={() => (codexOpen = false)} />{/if}

<Meadow />

<header>
  <div class="title panel">
    <div class="logo"><PixelSprite grid={ICONS.bee} scale={4} /></div>
    <h1>Humblebee</h1>
  </div>
  <div class="stats">
    <button
      class="stat panel pause-button"
      class:paused={game.paused}
      onclick={togglePause}
      title={game.paused ? 'Let the garden run again (P)' : 'Pause the garden to plan: nothing grows or drifts, pollen is hidden (P)'}
    >
      <PixelSprite grid={game.paused ? ICONS.play : ICONS.pause} scale={4} />
      <div><span>{game.paused ? 'Paused' : 'Running'}</span><strong>{game.paused ? 'Play' : 'Pause'}</strong></div>
    </button>
    <div class="stat panel">
      <PixelSprite grid={ICONS.puff} scale={4} label="Pollen" />
      <div title="Pollen your bees bring home a minute with the garden as it stands">
        <span>Pollen</span><strong>{formatNumber(Math.floor(game.honey))}</strong>
        <small class="rate">{rate > 0 && rate < 10 ? rate.toFixed(1) : formatNumber(Math.round(rate))}/min</small>
      </div>
    </div>
    <button class="stat panel codex-button" title="Open the codex" onclick={() => (codexOpen = true)}>
      <PixelSprite grid={ICONS.book} scale={4} label="Codex" />
      <div><span>Codex</span><strong>{game.codex.length}/{SPECIES.length}</strong></div>
    </button>
  </div>
</header>

<main>
  <section class="garden-area">
    <div class="breed-bar panel">
      {#if game.paused && movingFrom === null}
        <span class="hint grow paused-hint">
          Paused: the garden stands still and drifting pollen is hidden. Move flowers, change your bees' paths and buy skills, then press Play.
        </span>
        <button class="primary" onclick={togglePause}>Play</button>
      {:else if movingFrom !== null}
        <span class="hint">
          Click a patch to move this flower there; picking another flower swaps them. Growth is kept.
        </span>
        <button onclick={() => (movingFrom = null)}>Cancel</button>
      {:else}
        <span class="hint grow">
          {selectedSeed !== null
            ? 'Click an empty patch of soil to plant your seed.'
            : !bagShown
              ? 'Pollen drifts in from the meadow: click a puff to take it to the hive. Then select the hive: its Meadow seeds brings seeds, and Sweet scent draws in more pollen. Catch a seed and plant it on any patch.'
              : !hasBee
                ? 'A flower in bloom fills with pollen, then glows: only a bee can take it. Catch the pollen drifting in from the meadow, then select the hive and buy a Worker bee with it.'
                : 'Select the hive for its skills and its bees. A flower glows once it is full of pollen, and keeps it until a bee comes: only flowers on a bee\'s path give pollen. With Knock loose, bees shake some free as puffs to catch. Bees carry the last flower\'s pollen to the next: once the hive learns Seeding, a flower of the same family they pollinate lets a seed drift off. Catch it! Pollen buys the skills in the hive\'s honeycomb.'}
        </span>
      {/if}
    </div>

    <div class="garden" bind:clientWidth={gardenWidth}>
      <div class="field-holder">
        <div style="zoom: {fieldZoom}">
          <Field
            selected={selectedPlot}
            plantMode={planting}
            {movingFrom}
            onselect={clickPlot}
            onbee={pickBee}
          />
        </div>
        {#if skillsHive}<HiveSkillsMenu hive={skillsHive} onclose={() => (hiveSkillsAt = null)} />{/if}
      </div>
    </div>
  </section>

  <aside>
    <!-- The selected hive or patch: at the top of the column, beside the field. -->
    {#if selectedPlot !== null}
      {@const i = selectedPlot}
      <PlotPanel
        index={i}
        {seedLabel}
        onplant={() => plantAt(i)}
        moving={movingFrom === i}
        onmove={() => toggleMove(i)}
        hiveSkillsOpen={hiveSkillsAt === i}
        onhiveskills={() => {
          movingFrom = null
          hiveSkillsAt = hiveSkillsAt === i ? null : i
        }}
      />
    {/if}
    {#if bagShown}
    <section class="panel">
      <h2><PixelSprite grid={ICONS.seed} scale={3} />Seed bag <small class:full={bagFull(game)}>({game.seeds.length}/{bagSize(game)})</small></h2>
      {#if game.seeds.length === 0}
        <p class="hint">No seeds. Catch the seeds drifting in from the meadow, or off flowers your bees pollinate.</p>
      {:else if bagFull(game)}
        <p class="hint short">Your seed bag is full. Plant or throw away a seed to make room for new ones.</p>
      {/if}
      <ul class="seeds">
        {#each game.seeds as seed (seed.id)}
          <li>
            <button class="seed" class:primary={selectedSeed === seed.id} onclick={() => pickSeed(seed.id)}>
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
    {/if}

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
    line-height: 0;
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
  .pause-button {
    cursor: var(--cursor-point);
    text-align: left;
  }
  .pause-button.paused {
    background-color: #e8f4d8;
    animation: paused-glow 1.6s steps(1, end) infinite;
  }
  @keyframes paused-glow {
    50% {
      background-color: #f8fcf0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .pause-button.paused {
      animation: none;
    }
  }
  .paused-hint {
    color: var(--text);
  }
  .stat strong {
    font-size: 1.4rem;
    font-variant-numeric: tabular-nums;
  }
  main {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 360px;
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
