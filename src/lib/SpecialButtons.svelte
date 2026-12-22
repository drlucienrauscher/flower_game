<script lang="ts">
  // The buttons of ?garden=specials: each sets one special pollen off, to look at its animation as often as one likes.
  import PixelSprite from './PixelSprite.svelte'
  import { chime } from './sound.svelte'
  import { catchShown, enrich, SHOWN, sendOut, type Shown } from './showcase'
  import { game, news, refresh, ui, view } from './store.svelte'

  const full = $derived(view((s) => !!s.ranks['spark-chain']))
  function show(kind: Shown) {
    if (ui.paused) return
    const id = sendOut(game, kind)
    refresh()
    // It hangs in the air a moment, to be seen, before it is caught.
    if (id) setTimeout(() => {
      if (catchShown(game, id, news)) chime('catch')
      refresh()
    }, 700)
  }
</script>

<section class="panel" aria-label="Special pollen">
  <h2>Special pollen</h2>
  <div class="kinds">
    {#each SHOWN as k (k.id)}
      <button onclick={() => show(k.id)}><PixelSprite grid={k.picture} scale={3} />{k.name}</button>
    {/each}
  </div>
  <div class="ranks">
    <button class="small" class:active={!full} onclick={() => (enrich(game, false), refresh())}>First upgrade</button>
    <button class="small" class:active={full} onclick={() => (enrich(game, true), refresh())}>All upgrades</button>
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
  }
  .kinds button {
    display: flex;
    align-items: center;
    gap: calc(2 * var(--p));
    text-align: left;
  }
  .ranks {
    display: flex;
    gap: calc(3 * var(--p));
    margin-top: calc(4 * var(--p));
  }
  .active {
    background: #ffe89a;
  }
</style>
