<script lang="ts">
  import { onMount } from 'svelte'
  import PixelSprite from './lib/PixelSprite.svelte'
  import Field from './lib/Field.svelte'
  import Meadow from './lib/Meadow.svelte'
  import PlotPanel from './lib/PlotPanel.svelte'
  import HiveSkillsMenu from './lib/HiveSkillsMenu.svelte'
  import DiscoveryPopup from './lib/DiscoveryPopup.svelte'
  import CodexMenu from './lib/CodexMenu.svelte'
  import BeesPanel from './lib/BeesPanel.svelte'
  import { BEE_SPRITES, ICONS } from './lib/icons'
  import { beeSpecies } from './lib/hives'
  import { HONEYCOMB } from './lib/skillIcons'
  import { familyOf, SPECIES } from './lib/species'
  import { sound, toggleSound } from './lib/sound.svelte'
  import { FIELD_SIDE, formatNumber } from './lib/economy'
  import {
    moveFlower, plant, discardSeed,
    hiveOn, pathMax,
    honeyPerMinute, setPaused,
    CENTRE,
  } from './lib/game'
  import { act, finishPath, game, notices, pathClick, pathDraft, pickedBee, resetGame, startLoop, stopPath } from './lib/store.svelte'

  onMount(startLoop)

  // Honey a minute from the garden as it stands, so layout changes show at once.
  const rate = $derived(honeyPerMinute(game))
  /** The field's full width with its border; on a narrower screen the whole field is zoomed down to fit. */
  const FIELD_WIDTH = FIELD_SIDE * 106 + 6 + 32
  let gardenWidth = $state(FIELD_WIDTH)
  const fieldZoom = $derived(Math.min(1, gardenWidth / FIELD_WIDTH))
  /** The seed in hand, caught and waiting to be planted: the next empty patch clicked gets it. */
  const selectedSeed = $derived(game.seeds[0]?.id ?? null)
  let selectedPlot = $state<number | null>(CENTRE)
  /** Patch of the hive whose skill menu is open over the field, if any. */
  let hiveSkillsAt = $state<number | null>(null)
  const skillsHive = $derived(hiveSkillsAt !== null ? hiveOn(game, hiveSkillsAt) : undefined)
  /** The hive's bees, in their own panel at the top of the right column (the Bees button, or B). */
  let beesOpen = $state(false)
  const beeHive = $derived(game.hives[0]?.bees.length ? game.hives[0] : undefined)
  function toggleBees() {
    if (!beeHive) return
    beesOpen = !beesOpen
  }
  /** Patch whose flower is being moved; the next patch clicked is where it goes. */
  let movingFrom = $state<number | null>(null)

  /** The hive whose bee's path is being drawn, if any. */
  const drawingHive = $derived(pathDraft.hive !== null ? hiveOn(game, pathDraft.hive) : undefined)

  /** What the next click on empty soil plants: the picked seed. */
  const seedLabel = $derived(game.seeds.find((s) => s.id === selectedSeed)?.label ?? null)
  const planting = $derived(selectedSeed !== null)
  let codexOpen = $state(false)

  function plantAt(plotIndex: number) {
    if (selectedSeed === null) return
    act((s) => plant(s, selectedSeed!, plotIndex))
  }

  /** Open or close the hive's honeycomb (the button, or H). */
  function toggleComb() {
    const hive = game.hives[0]
    if (!hive) return
    movingFrom = null
    hiveSkillsAt = hiveSkillsAt === null ? hive.at : null
  }

  /**
   * Clicking a patch finishes a move if one is under way, plants the selected seed there if it
   * can, and otherwise just selects the patch.
   */
  function clickPlot(plotIndex: number) {
    hiveSkillsAt = null
    if (pathDraft.hive !== null) return pathClick(plotIndex)
    beesOpen = false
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
  /**
   * Keys: P (or Space, when nothing is focused) pauses and plays, H opens and closes the honeycomb, B the bees,
   * M moves the selected flower, Enter finishes a path being drawn, and Escape stops what is under
   * way (or throws away the seed in hand).
   */
  function onkey(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const free = e.target === document.body
    if (!free && (e.target as HTMLElement).closest('input, textarea')) return
    const key = e.key.toLowerCase()
    if (key === 'p' || (e.key === ' ' && free)) {
      e.preventDefault()
      togglePause()
    } else if (key === 'h') {
      e.preventDefault()
      toggleComb()
    } else if (key === 'b') {
      e.preventDefault()
      toggleBees()
    } else if (key === 'm') {
      if (selectedPlot === null || !game.plots[selectedPlot]) return
      e.preventDefault()
      toggleMove(selectedPlot)
    } else if (e.key === 'Enter' && pathDraft.hive !== null) {
      e.preventDefault()
      finishPath()
    } else if (e.key === 'Escape') {
      if (pathDraft.hive !== null) stopPath()
      else if (hiveSkillsAt !== null) hiveSkillsAt = null
      else if (beesOpen) beesOpen = false
      else if (movingFrom !== null) movingFrom = null
      else throwAwaySelectedSeed()
    }
  }

  // Closing the Bees panel lets go of the picked bee and the path it showed (and one being drawn).
  $effect(() => {
    if (!beesOpen && (pickedBee.hive !== null || pathDraft.hive !== null)) {
      pickedBee.hive = null
      pickedBee.k = null
      stopPath()
    }
  })

  /** A bee was clicked on the field: open the Bees panel with that bee picked. */
  function pickBee(hiveAt: number, k: number) {
    beesOpen = true
    pickedBee.hive = hiveAt
    pickedBee.k = k
  }

  function toggleMove(plotIndex: number) {
    hiveSkillsAt = null
    movingFrom = movingFrom === plotIndex ? null : plotIndex
  }

  function throwAwaySelectedSeed() {
    if (selectedSeed === null) return
    act((s) => discardSeed(s, selectedSeed!))
  }

  /** Reset asks for a second click in the page itself; browser dialogs are blocked in some embeds. */
  let confirmingReset = $state(false)

  function reset() {
    confirmingReset = false
    stopPath()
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

<Meadow hive={game.hives[0]} />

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
    {#if game.hives[0]}
      <button class="stat panel codex-button" class:open={hiveSkillsAt !== null} title="The hive's honeycomb (H)" onclick={toggleComb}>
        <PixelSprite grid={HONEYCOMB} scale={4} label="Honeycomb" />
        <div><span>Hive</span><strong>Comb</strong></div>
      </button>
    {/if}
    {#if beeHive}
      <button class="stat panel codex-button" class:open={beesOpen} title="The hive's bees (B)" onclick={toggleBees}>
        <PixelSprite grid={BEE_SPRITES[beeSpecies(beeHive).id]} scale={4} label="Bees" />
        <div><span>Bees</span><strong>{beeHive.bees.filter((b) => !b.asleep).length}/{beeHive.bees.length}</strong></div>
      </button>
    {/if}
    <button class="stat panel codex-button" title="Open the codex" onclick={() => (codexOpen = true)}>
      <PixelSprite grid={ICONS.book} scale={4} label="Codex" />
      <div><span>Codex</span><strong>{game.codex.length}/{SPECIES.length}</strong></div>
    </button>
  </div>
</header>

<main>
  <section class="garden-area">
    <!-- The bar's room above the field is always kept, so the field never shifts when it shows. -->
    <div class="bar-slot">
    {#if game.paused || movingFrom !== null || seedLabel || drawingHive}
      <div class="breed-bar panel">
        {#if drawingHive}
          <span class="hint grow">Bee {pathDraft.k! + 1}: {pathDraft.cells.length}/{pathMax(drawingHive)}</span>
          <button onclick={stopPath} title="Keep its old path (Esc)">Cancel</button>
          <button class="primary" disabled={!pathDraft.cells.length} onclick={finishPath} title="Fly this path (Enter)">Done</button>
        {:else if movingFrom !== null}
          <span class="hint grow">Moving: pick a patch.</span>
          <button onclick={() => (movingFrom = null)}>Cancel</button>
        {:else if seedLabel}
          <span class="hint grow"><PixelSprite grid={ICONS.seed} scale={2} /> {seedLabel}</span>
          <button onclick={throwAwaySelectedSeed} title="Throw it away (Esc)">Throw away</button>
        {:else}
          <span class="hint grow paused-hint">Paused</span>
          <button class="primary" onclick={togglePause}>Play</button>
        {/if}
      </div>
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
    <!-- The bees, or the selected hive or patch: at the top of the column, beside the field. -->
    {#if beesOpen && beeHive}
      <BeesPanel hive={beeHive} onclose={() => (beesOpen = false)} />
    {:else if selectedPlot !== null}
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
  {#if game.codex.some((id) => familyOf(id) === 'bell')}
    <button class="small" onclick={toggleSound} title="The bells your bees ring">{sound.on ? 'Sound: on' : 'Sound: off'}</button>
  {/if}
  <span class="footnote">Seeds bred: {game.totalBred} · Autosaves every 10s</span>
</footer>

<style>
  header,
  footer {
    position: relative;
    z-index: 1;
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
  .bar-slot {
    /* Over the sunbeams, which fade out past the field's edge. */
    position: relative;
    z-index: 1;
    height: 52px;
    margin-bottom: calc(5 * var(--p));
  }
  .breed-bar {
    box-sizing: border-box;
    height: 100%;
    margin: 0 var(--p); /* no top margin: it would push the whole slot down */
    padding: 0 calc(4 * var(--p));
    display: flex;
    align-items: center;
    gap: calc(3 * var(--p));
  }
  .breed-bar .grow {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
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
