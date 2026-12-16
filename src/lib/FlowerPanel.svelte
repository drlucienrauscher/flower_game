<script lang="ts">
  // The top of the right column: the flower pointed at or picked, what it gives and why; or the garden's total.
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { formatNumber, formatTimes } from './format'
  import { MOST_STARS, bonuses, digUp, gardenRate, kindsIn, rateOf, seedsForStar } from './garden'
  import { game, news, refresh, ui, view } from './store.svelte'
  import { family, familyOf, species } from './species'

  const at = $derived(ui.hover >= 0 && view((s) => !!s.plots[ui.hover]) ? ui.hover : ui.selected)
  const shown = $derived(
    view((s) => {
      const p = at >= 0 ? s.plots[at] : null
      return p && { ...p, bonuses: bonuses(s, at), rate: rateOf(s, at) * 60, needs: seedsForStar(s, p), only: s.plots.filter(Boolean).length < 2 }
    }),
  )
  const garden = $derived(view((s) => ({ rate: gardenRate(s) * 60, kinds: kindsIn(s), stars: s.plots.reduce((n, p) => n + (p?.stars ?? 0), 0) })))

  /** The patch whose flower is about to be dug up: that asks for a second click. */
  let digging = $state(-1)
  $effect(() => {
    if (digging !== ui.selected) digging = -1
  })
  function dig() {
    if (digging !== ui.selected) digging = ui.selected
    else {
      digUp(game, ui.selected, news)
      digging = -1
      ui.selected = -1
      refresh()
    }
  }
</script>

<section class="panel">
  {#if shown}
    {@const s = species(shown.species)}
    <div class="head">
      <div class="face"><Flower species={shown.species} progress={shown.grown} scale={3} /></div>
      <div>
        <h2>{s.name}</h2>
        <div class="stars" aria-label="{shown.stars} of {MOST_STARS} stars">
          {#each { length: MOST_STARS } as _, k}<span class:lit={k < shown.stars}>★</span>{/each}
          {#if shown.stars < MOST_STARS && shown.grown >= 1}<small title="Seeds of its own kind towards its next star"><PixelSprite grid={ICONS.windSeed} scale={2} /> {shown.fed}/{shown.needs}</small>{/if}
        </div>
        <p class="hint">{family(familyOf(shown.species)).likes}</p>
      </div>
    </div>
    <dl>
      {#each shown.bonuses as b (b.why)}<div><dt>{b.why}</dt><dd>×{formatTimes(b.times)}</dd></div>{/each}
      <div class="sum"><dt>{shown.grown < 1 ? 'Growing' : 'Gives a minute'}</dt><dd>{shown.grown < 1 ? `${Math.floor(shown.grown * 100)}%` : formatNumber(shown.rate)}</dd></div>
    </dl>
    {#if at === ui.selected && !shown.only}
      <button class="small dig" class:sure={digging === at} onclick={dig}>{digging === at ? 'Dig it up for good?' : 'Dig up'}</button>
    {/if}
  {:else}
    <h2>Your garden</h2>
    <dl>
      <div><dt>Kinds in bloom</dt><dd>{garden.kinds}</dd></div>
      <div><dt>Stars</dt><dd>{garden.stars}</dd></div>
      <div class="sum"><dt>Flowers give a minute</dt><dd>{formatNumber(garden.rate)}</dd></div>
    </dl>
  {/if}
</section>

<style>
  section {
    min-height: 234px;
    display: flex;
    flex-direction: column;
    gap: calc(2 * var(--p));
  }
  h2 {
    margin: 0;
  }
  .head {
    display: flex;
    gap: calc(4 * var(--p));
    align-items: center;
  }
  .face {
    flex: none;
    padding: var(--p) var(--p) 0;
    background: #a8dcf0;
    box-shadow: 0 0 0 var(--p) var(--ink);
  }
  .stars {
    display: flex;
    align-items: center;
    gap: 2px;
    color: var(--paper-shade);
  }
  .stars .lit {
    color: #e09a08;
  }
  .stars small {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    margin-left: calc(2 * var(--p));
    color: var(--muted);
  }
  dl {
    margin: 0;
    font-size: 0.85rem;
  }
  dl div {
    display: flex;
    justify-content: space-between;
    gap: calc(2 * var(--p));
  }
  dt {
    color: var(--muted);
  }
  dd {
    margin: 0;
    font-variant-numeric: tabular-nums;
  }
  .sum {
    margin-top: var(--p);
    padding-top: var(--p);
    border-top: var(--p) solid var(--paper-shade);
  }
  .sum dt {
    color: var(--text);
  }
  .dig {
    align-self: flex-start;
    margin-top: auto;
  }
  .dig.sure {
    background: var(--bad);
    color: #fff;
  }
</style>
