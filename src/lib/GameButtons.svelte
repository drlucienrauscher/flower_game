<script lang="ts">
  // The buttons of ?garden=games: the bees' games come round one after another without end, or one of them over and over.
  import { onMount } from 'svelte'
  import PixelSprite from './PixelSprite.svelte'
  import { bring, gameOn, hush } from './callers'
  import { BEE_SPRITES } from './icons'
  import { deepen, GAMES, type Game } from './showcase'
  import { game, refresh, ui, view } from './store.svelte'

  /** Seconds of peace between two games, and those a bee may take to come. */
  const [PEACE, COMING] = [1.5, 8]
  let only = $state<Game | null>(null)
  const full = $derived(view((s) => !!s.ranks['long-chase']))
  let next = 0
  let wait = 1

  function choose(id: Game | null) {
    only = id
    wait = 0
    // The one that calls now goes, for the one asked for.
    if (game.call && game.call.kind !== id) game.call.t = 0
  }
  onMount(() => {
    const TICK = 0.1
    const timer = setInterval(() => {
      if (ui.paused) return
      hush(game)
      if (gameOn(game)) return void (wait = PEACE)
      if ((wait -= TICK) > 0) return
      bring(game, only ?? GAMES[next++ % GAMES.length].id)
      wait = COMING
    }, TICK * 1000)
    return () => clearInterval(timer)
  })
</script>

<section class="panel" aria-label="Games">
  <h2>Bee games</h2>
  <div class="kinds">
    <button class:active={!only} onclick={() => choose(null)}>All in turn</button>
    {#each GAMES as g (g.id)}
      <button class:active={only === g.id} onclick={() => choose(g.id)}><PixelSprite grid={BEE_SPRITES[g.bee]} scale={2} />{g.name}</button>
    {/each}
  </div>
  <div class="kinds">
    <button class="small" class:active={!full} onclick={() => (deepen(game, false), refresh())}>First upgrade</button>
    <button class="small" class:active={full} onclick={() => (deepen(game, true), refresh())}>All upgrades</button>
  </div>
</section>

<style>
  section {
    padding: calc(3 * var(--p)) calc(4 * var(--p));
  }
  h2 {
    font-size: 1.1rem;
    margin: 0 0 calc(3 * var(--p));
  }
  .kinds {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: calc(3 * var(--p));
    margin-bottom: calc(3 * var(--p));
  }
  .kinds button {
    display: flex;
    align-items: center;
    gap: calc(2 * var(--p));
    text-align: left;
  }
  .active {
    background: #ffe89a;
  }
</style>
