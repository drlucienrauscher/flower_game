<script lang="ts">
  // The button of ?garden=gale: a gust at once.
  import { game, ui } from './store.svelte'

  function blow() {
    if (ui.paused) return
    game.weather!.nextSky = 0
    delete game.weather!.eddies
  }
</script>

<section class="panel" aria-label="Wind">
  <h2>Wind</h2>
  <button onclick={blow}>Blow</button>
</section>

<style>
  section {
    display: grid;
    gap: calc(3 * var(--p));
    padding: calc(3 * var(--p)) calc(4 * var(--p));
  }
  h2 {
    font-size: 1.1rem;
    margin: 0;
  }
</style>
