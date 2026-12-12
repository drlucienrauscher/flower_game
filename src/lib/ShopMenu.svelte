<script lang="ts">
  // The shop menu, opened from the header: it sells the bird feeder. Seeds come from the codex, and
  // there is one hive, fixed in the middle of the field, that is never bought. (Watering cans were
  // sold here until 2026-12-12; the hive's Tending bees speed growth up now.)
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { FEEDER_PRICE, formatNumber } from './economy'
  import { buyFeeder } from './game'
  import { act, game } from './store.svelte'

  let { onclose }: { onclose: () => void } = $props()



  function onkey(e: KeyboardEvent) {
    if (e.key === 'Escape') onclose()
  }
</script>

<svelte:window onkeydown={onkey} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="backdrop" onclick={onclose}>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="menu panel" role="dialog" aria-label="Shop" tabindex="-1" onclick={(e) => e.stopPropagation()}>
    <div class="top">
      <h2><PixelSprite grid={ICONS.feeder} scale={3} />Shop <small><PixelSprite grid={ICONS.honey} scale={2} /><b>{formatNumber(Math.floor(game.honey))}</b> honey</small></h2>
      <button class="small" onclick={onclose} aria-label="Close shop">Close</button>
    </div>

    <section>
      <h3>Seeds</h3>
      <p class="hint">
        The shop sells no seeds. Seeds of flowers you have found are in the codex: Common Daisy seeds
        are free there. Other families come from
        birds: buy a bird feeder below and fill it with seeds.
      </p>
    </section>

    <section>
      <h3>Birds</h3>
      <p class="hint">
        Fill the feeder with 3 seeds and a bird comes for them. Seeds of one family may bring the next
        kind of flower, the rarer the likelier; it leaves its seed in your bag.
      </p>
      <div class="shop">
        <button
          class:current={!!game.feeder}
          disabled={!!game.feeder || game.honey < FEEDER_PRICE}
          title={game.feeder ? 'You own the bird feeder.' : `The bird feeder for ${formatNumber(FEEDER_PRICE)} honey. It hangs on the fence.`}
          onclick={() => act((s) => buyFeeder(s))}
        >
          <span class="hive"><PixelSprite grid={ICONS.feeder} scale={4} /></span>
          <span>Bird feeder<small>{#if game.feeder}Owned{:else}<PixelSprite grid={ICONS.honey} scale={2} />{formatNumber(FEEDER_PRICE)}{/if}</small></span>
        </button>
      </div>
    </section>

  </div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 50;
    background: #1a120c99;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: calc(8 * var(--p)) calc(4 * var(--p));
  }
  .menu {
    width: min(560px, 100%);
    max-height: calc(100vh - 16 * var(--p));
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: calc(4 * var(--p));
  }
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .top h2 {
    margin: 0;
  }
  .top small {
    display: inline-flex;
    align-items: center;
    gap: var(--p);
  }
  section {
    display: flex;
    flex-direction: column;
    gap: calc(2 * var(--p));
  }
  h3 {
    margin: 0;
    font-size: 1rem;
    border-bottom: var(--p) solid var(--paper-shade);
    padding-bottom: var(--p);
  }
  .shop {
    display: flex;
    flex-wrap: wrap;
    gap: calc(3 * var(--p));
  }
  .shop button.current {
    outline: var(--p) solid var(--leaf-dark);
  }
  section > .hint {
    margin: 0;
  }
  .shop button {
    flex: 1 1 100px;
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
</style>
