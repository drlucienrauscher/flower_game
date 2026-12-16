<script lang="ts">
  import { onMount } from 'svelte'
  import CodexMenu from './lib/CodexMenu.svelte'
  import DiscoveryPopup from './lib/DiscoveryPopup.svelte'
  import Field from './lib/Field.svelte'
  import FlowerPanel from './lib/FlowerPanel.svelte'
  import Honeycomb from './lib/Honeycomb.svelte'
  import Meadow from './lib/Meadow.svelte'
  import PixelSprite from './lib/PixelSprite.svelte'
  import { formatDuration, formatNumber } from './lib/format'
  import { airWidth, allFound, canLearn, dropSeed, luckNeeded, openCells, widthOf } from './lib/garden'
  import { ICONS } from './lib/icons'
  import { HONEYCOMB } from './lib/skillIcons'
  import { CELLS } from './lib/skills'
  import { sound, toggleSound } from './lib/sound.svelte'
  import { SPECIES, species } from './lib/species'
  import { game, refresh, resetGame, startLoop, ui, view } from './lib/store.svelte'

  onMount(startLoop)

  const top = $derived(
    view((s) => ({
      pollen: s.pollen, income: s.income * 60, found: s.codex.length, hand: s.hand, wide: widthOf(s), across: airWidth(s),
      cells: Object.values(s.ranks).reduce((a, b) => a + b, 0), ready: openCells(s).filter((c) => canLearn(s, c)).length,
      luck: allFound(s) ? 1 : Math.min(1, s.luck / luckNeeded(s)),
    })),
  )
  let codexOpen = $state(false)
  let combOpen = $state(false)
  /** Reset asks for a second click in the page itself; browser dialogs are blocked in some embeds. */
  let confirmingReset = $state(false)

  function throwAway() {
    dropSeed(game)
    refresh()
  }
  function onkey(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || codexOpen || combOpen) return
    if (e.key === 'Escape') {
      if (game.hand) throwAway()
      else ui.selected = -1
    } else if (e.key.toLowerCase() === 'c') codexOpen = true
    else if (e.key.toLowerCase() === 'h') combOpen = true
  }
</script>

<svelte:window onkeydown={onkey} />
<DiscoveryPopup />
{#if codexOpen}<CodexMenu onclose={() => (codexOpen = false)} />{/if}
<Meadow wide={top.wide} across={top.across} />

<header>
  <div class="title panel">
    <div class="logo"><PixelSprite grid={ICONS.bee} scale={4} /></div>
    <h1>Humblebee</h1>
  </div>
  <div class="stats">
    <div class="stat panel">
      <PixelSprite grid={ICONS.puff} scale={5} label="Pollen" />
      <div>
        <strong>{formatNumber(top.pollen)}</strong>
        <span title="What your bees bring home a minute">Bees: {formatNumber(top.income)} a minute</span>
      </div>
    </div>
    <button class="stat panel open-button" class:ready={top.ready} title="Open the honeycomb (H)" onclick={() => (combOpen = !combOpen)}>
      <PixelSprite grid={HONEYCOMB} scale={4} label="Honeycomb" />
      <div>
        <strong>{top.cells}/{CELLS.length}</strong>
        <span>{top.ready ? `${top.ready} ready` : 'Honeycomb'}</span>
      </div>
    </button>
    <button class="stat panel open-button" title="Open the codex (C)" onclick={() => (codexOpen = true)}>
      <PixelSprite grid={ICONS.book} scale={4} label="Codex" />
      <div>
        <strong>{top.found}/{SPECIES.length}</strong>
        <span class="luck" title="The wind is looking for a new flower"><i style="width: {top.luck * 100}%"></i></span>
      </div>
    </button>
  </div>
</header>

<main>
  <section class="garden">
    {#if top.hand}
      <div class="bar panel">
        <PixelSprite grid={ICONS.windSeed} scale={2} /> <span>{species(top.hand).name}</span>
        <button class="small" onclick={throwAway} title="Let it go (Esc)">Let go</button>
      </div>
    {:else if ui.away}
      <div class="bar panel">
        <PixelSprite grid={ICONS.puff} scale={2} /> <span>+{formatNumber(ui.away.pollen)} while you were away for {formatDuration(ui.away.seconds)}</span>
        <button class="small" onclick={() => (ui.away = null)}>Nice</button>
      </div>
    {/if}
    <Field />
  </section>
  <aside>
    <FlowerPanel />
  </aside>
  {#if combOpen}<Honeycomb onclose={() => (combOpen = false)} />{/if}
</main>

<footer>
  {#if confirmingReset}
    <span class="footnote">Delete your garden and codex and start over?</span>
    <button class="small danger" onclick={() => { confirmingReset = false; resetGame() }}>Yes, start over</button>
    <button class="small" onclick={() => (confirmingReset = false)}>Keep playing</button>
  {:else}
    <button class="small" onclick={() => (confirmingReset = true)}>Start over</button>
    <button class="small" onclick={toggleSound}>{sound.on ? 'Sound: on' : 'Sound: off'}</button>
  {/if}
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
    margin-bottom: calc(3 * var(--p));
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
    justify-content: flex-start;
    gap: calc(3 * var(--p));
    padding: calc(2 * var(--p)) calc(4 * var(--p));
    min-width: 170px;
    text-align: left;
  }
  .stat div {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .stat strong {
    font-size: 1.5rem;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }
  .stat span {
    font-size: 0.8rem;
    color: var(--muted);
  }
  .open-button {
    margin: var(--p);
  }
  .open-button.ready {
    background: #ffe89a;
  }
  /* How close the next new flower is. */
  .stat .luck {
    display: block;
    width: 88px;
    height: 12px;
    background: var(--paper-shade);
    box-shadow: 0 0 0 2px var(--ink);
  }
  .luck i {
    display: block;
    height: 100%;
    background: #ff7ab0;
  }
  main {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 372px;
    gap: calc(4 * var(--p));
    align-items: start;
  }
  @media (max-width: 860px) {
    main {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  .garden {
    position: relative;
    display: flex;
    justify-content: center;
  }
  /* Over the top edge of the field, so nothing shifts when it shows. */
  .bar {
    position: absolute;
    top: 0;
    z-index: 2;
    display: flex;
    align-items: center;
    gap: calc(3 * var(--p));
    padding: var(--p) calc(3 * var(--p));
  }
  aside {
    display: flex;
    flex-direction: column;
    gap: calc(4 * var(--p));
  }
  footer {
    margin-top: calc(4 * var(--p));
    display: flex;
    gap: calc(4 * var(--p));
    align-items: center;
  }
  footer .danger {
    background: var(--bad);
    color: #fff;
  }
  .footnote {
    color: #fff;
    text-shadow: 2px 2px 0 var(--ink);
    font-size: 0.85rem;
  }
</style>
