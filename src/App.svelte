<script lang="ts">
  import { onMount } from 'svelte'
  import CodexMenu from './lib/CodexMenu.svelte'
  import DiscoveryPopup from './lib/DiscoveryPopup.svelte'
  import Field from './lib/Field.svelte'
  import Intro from './lib/Intro.svelte'
  import FlowerPanel from './lib/FlowerPanel.svelte'
  import Honeycomb from './lib/Honeycomb.svelte'
  import Meadow from './lib/Meadow.svelte'
  import PauseMenu from './lib/PauseMenu.svelte'
  import PixelSprite from './lib/PixelSprite.svelte'
  import WindButtons from './lib/WindButtons.svelte'
  import SpecialButtons from './lib/SpecialButtons.svelte'
  import GameButtons from './lib/GameButtons.svelte'
  import { installCursors } from './lib/cursors'
  import { formatDuration, formatNumber } from './lib/format'
  import { HIVE, airWidth, canLearn, gate, openCells, queenOf, widthOf } from './lib/garden'
  import { ICONS } from './lib/icons'
  import { intro } from './lib/film.svelte'
  import { logo } from './lib/logo'
  import { HONEYCOMB } from './lib/skillIcons'
  import { chime, playMusic } from './lib/sound.svelte'
  import { SPECIES } from './lib/species'
  import { game, startLoop, togglePause, ui, view } from './lib/store.svelte'

  onMount(startLoop)
  const name = logo()
  /** Only in the garden that shows the special pollen: a button for each. */
  const SHOWN = new URLSearchParams(location.search).get('garden') ?? ''
  const SPECIALS_SHOWN = /^specials\d?$/.test(SHOWN)
  /** And in the one that shows the bees' games. */
  const GAMES_SHOWN = /^games\d?$/.test(SHOWN)
  /** And in the one that shows the wind. */
  const WIND_SHOWN = /^gale\d?$/.test(SHOWN)
  // The cursor's pixels are the menus' (and the largest garden's), whatever the garden's size.
  installCursors(document.documentElement, 3)

  const top = $derived(
    view((s) => ({
      pollen: s.pollen, income: s.income * 60, bees: s.bees.length > 0, found: s.codex.length, wide: widthOf(s), across: airWidth(s),
      cells: Object.values(s.ranks).reduce((a, b) => a + b, 0), ready: openCells(s).filter((c) => canLearn(s, c)).length,
      // The first flower's page is waiting in the codex, once its pop-up is gone.
      book: s.codex.length === 1 && !s.unseen.length && !s.read,
    })),
  )
  let codexOpen = $state(false)
  $effect(() => {
    if (codexOpen && !game.read) game.read = true
  })
  let combOpen = $state(false)
  /** The garden's size as it is shown: behind the open honeycomb it waits, so the player sees it grow. */
  let size = $state({ wide: widthOf(game), across: airWidth(game) })
  $effect(() => {
    if (!combOpen && size.wide !== top.wide) size = { wide: top.wide, across: top.across }
  })
  // Panels open and close with a tap.
  $effect(() => void (gate.shut = combOpen))
  let shown = { codexOpen: false, combOpen: false }
  $effect(() => {
    const now = { codexOpen, combOpen }
    if (now.codexOpen !== shown.codexOpen || now.combOpen !== shown.combOpen) chime(now.codexOpen || now.combOpen ? 'open' : 'close')
    shown = now
  })
  /** The music starts with the first click or key (browsers wait for one), and rests while the page is hidden. */
  const wake = () => playMusic(true)

  /** A click on the grass round the garden, away from every panel, opens the queen's panel. */
  function offMeadow(e: PointerEvent) {
    if (intro.scene || e.button || codexOpen || combOpen || !queenOf(game)) return
    if ((e.target as Element).closest('header, aside, footer, .panel, button, canvas[aria-label="Your garden"], [role="dialog"]')) return
    ui.selected = HIVE
  }

  function onkey(e: KeyboardEvent) {
    if (intro.scene || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.repeat || codexOpen || combOpen) return
    if (ui.paused) {
      // The pause menu: Space or Escape plays on; nothing else reaches the garden.
      if (e.key === ' ' || e.key === 'Escape') {
        e.preventDefault()
        togglePause()
      }
      return
    }
    const key = e.key.toLowerCase()
    if (key === 'escape') ui.selected = -1
    else if (e.key === ' ') {
      e.preventDefault()
      togglePause()
    } else if (e.key.toLowerCase() === 'c') codexOpen = true
    else if (e.key.toLowerCase() === 'h') combOpen = true
  }
</script>

<svelte:window onkeydown={(e) => (wake(), onkey(e))} onpointerdown={(e) => (wake(), offMeadow(e))} />
<svelte:document onvisibilitychange={wake} />
{#if !intro.scene}<DiscoveryPopup />{/if}
{#if ui.paused}<PauseMenu />{/if}
{#if codexOpen}<CodexMenu onclose={() => (codexOpen = false)} />{/if}
<Meadow {...size} />

<header class:offstage={intro.scene} inert={!!intro.scene}>
  <div class="title panel">
    <h1><img src={name.uri} alt="Long Live the Meadow" width={name.w * 2} height={name.h * 2} /></h1>
  </div>
  <div class="stats">
    <div class="stat panel">
      <PixelSprite grid={ICONS.puff} scale={5} label="Pollen" />
      <div>
        <strong>{formatNumber(top.pollen)}</strong>
        {#if top.bees}<span title="What your bees bring home a minute">Bees: {formatNumber(top.income)} a minute</span>{:else}<span>Pollen</span>{/if}
      </div>
    </div>
    <button class="stat panel open-button" class:ready={top.ready} class:nudge={top.ready && !top.cells} title="Open the honeycomb (H)" onclick={() => (combOpen = !combOpen)}>
      <PixelSprite grid={HONEYCOMB} scale={2} label="Honeycomb" />
      <div>
        <strong>{top.cells}</strong>
        <span>{top.ready ? `${top.ready} ready` : 'Honeycomb'}</span>
      </div>
    </button>
    <button class="stat panel open-button" class:nudge={top.book && !ui.leaping} title="Open the codex (C)" onclick={() => (codexOpen = true)}>
      <PixelSprite grid={ICONS.book} scale={4} label="Codex" />
      <div>
        <strong>{top.found}/{SPECIES.length}</strong>
        <span>Codex</span>
      </div>
    </button>
  </div>
</header>

<main inert={!!intro.scene}>
  <section class="garden" class:bare={intro.bare}>
    {#if ui.away && !intro.scene}
      <div class="bar panel">
        <PixelSprite grid={ICONS.puff} scale={2} /> <span>+{formatNumber(ui.away.pollen)} while you were away for {formatDuration(ui.away.seconds)}</span>
        <button class="small" onclick={() => (ui.away = null)}>Nice</button>
      </div>
    {/if}
    <Field {...size} />
  </section>
  <aside class:offstage={intro.scene}>
    {#if SPECIALS_SHOWN}<SpecialButtons />{/if}
    {#if WIND_SHOWN}<WindButtons />{/if}
    {#if GAMES_SHOWN}<GameButtons />{/if}
    <FlowerPanel />
  </aside>
  {#if combOpen}<Honeycomb onclose={() => (combOpen = false)} />{/if}
</main>

<footer class:offstage={intro.scene} inert={!!intro.scene}>
  <button class="small pause" title="Pause (Space)" onclick={togglePause}><PixelSprite grid={ICONS.pause} scale={2} />Pause</button>
</footer>
<Intro />

<style>
  /* While the film or the starting screen shows, only the garden is seen, and in the film not even that. */
  header,
  aside,
  footer {
    transition: opacity 0.8s 0.7s;
  }
  .garden {
    transition: opacity 0.5s;
  }
  header.offstage,
  aside.offstage,
  footer.offstage,
  .garden.bare {
    opacity: 0;
    transition: none;
  }
  .pause {
    display: inline-flex;
    align-items: center;
    gap: calc(1.5 * var(--p));
  }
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
  h1 {
    line-height: 0;
  }
  h1 img {
    image-rendering: pixelated;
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
  /* Only the first time: the first flower's page, the first cell to buy. */
  .open-button.nudge {
    animation: nudge 1.1s ease-in-out infinite;
  }
  @keyframes nudge {
    0%,
    100% {
      transform: scale(1);
      filter: brightness(1);
    }
    50% {
      transform: scale(1.07);
      filter: brightness(1.12);
    }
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
    min-width: 0;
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
    position: relative;
    z-index: 1;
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
</style>
