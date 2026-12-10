<script lang="ts">
  // The shop menu: seeds, watering cans and hives, opened from the header.
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { FEEDER_PRICE, HIVE_PRICES, SHOP_SEEDS, WATERING_CANS, formatDuration, formatNumber } from './economy'
  import { bagFull, buyCan, buyFeeder, buyHive, canPower, canRefill, buySeed, firstFreePatch, nextCan, nextHivePrice, ownedCan } from './game'
  import { act, game } from './store.svelte'
  import { family, familyOf, species } from './species'

  let { onclose }: { onclose: () => void } = $props()

  const held = $derived(ownedCan(game))
  const upgrade = $derived(nextCan(game))
  const canTier = $derived(held ? WATERING_CANS.indexOf(held) : -1)

  const price = $derived(nextHivePrice(game))
  /** A new hive or the feeder needs an empty cleared patch. */
  const room = $derived(firstFreePatch(game) >= 0)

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
      <h2><PixelSprite grid={ICONS.can} scale={3} />Shop <small><PixelSprite grid={ICONS.coin} scale={2} /><b>{formatNumber(Math.floor(game.coins))}</b> coins</small></h2>
      <button class="small" onclick={onclose} aria-label="Close shop">Close</button>
    </div>

    <section>
      <h3>Seeds</h3>
      <p class="hint">Daisy seeds are free. Other flowers come from birds: buy a bird feeder below and fill it with seeds.</p>
      {#if bagFull(game)}<p class="hint short">Your seed bag is full. Plant or sell a seed to make room.</p>{/if}
      <div class="shop">
        {#each SHOP_SEEDS as offer (offer.species)}
          <button
            disabled={bagFull(game) || game.coins < offer.cost}
            title="{family(familyOf(offer.species)).name}: {family(familyOf(offer.species)).mechanic}"
            onclick={() => act((s) => buySeed(s, offer.species))}
          >
            <span class="shop-flower"><Flower species={offer.species} scale={2} /></span>
            <span>{species(offer.species).name}<small>{#if offer.cost}<PixelSprite grid={ICONS.coin} scale={2} />{formatNumber(offer.cost)}{:else}Free{/if}</small></span>
          </button>
        {/each}
      </div>
    </section>

    <section>
      <h3>Watering can</h3>
      <p class="hint">
        You carry one can. A stronger one replaces it
        ({canTier + 1}/{WATERING_CANS.length}{held ? `: the ${held.name}` : ''}).
      </p>
      <div class="shop">
        {#if held}
          <button class="current" disabled title="The can you carry: water a growing flower from its patch">
            <span class="can tier-{held.id}"><PixelSprite grid={ICONS.can} scale={4} /></span>
            <span>{held.name}<small>×{formatNumber(canPower(game, held))} speed until bloom</small><small>In hand</small></span>
          </button>
        {/if}
        {#if upgrade}
          <button
            disabled={game.coins < upgrade.cost}
            title="A watered flower grows {formatNumber(canPower(game, upgrade))}× as fast until it blooms; the can then refills for {formatDuration(canRefill(game))}.{held ? ` It replaces your ${held.name}.` : ''}"
            onclick={() => act((s) => buyCan(s, upgrade.id))}
          >
            <span class="can tier-{upgrade.id}"><PixelSprite grid={ICONS.can} scale={4} /></span>
            <span>{held ? 'Upgrade: ' : ''}{upgrade.name}<small>×{formatNumber(canPower(game, upgrade))} speed until bloom</small><small><PixelSprite grid={ICONS.coin} scale={2} />{formatNumber(upgrade.cost)}</small></span>
          </button>
        {:else}
          <p class="hint">You have the best can there is.</p>
        {/if}
      </div>
    </section>

    <section>
      <h3>Birds</h3>
      <p class="hint">
        Fill the feeder with seeds and a bird comes for them. Each mix of seed families brings a
        different bird, and the rarer the seeds, the likelier it leaves a new kind of flower beside the feeder.
      </p>
      <div class="shop">
        <button
          class:current={!!game.feeder}
          disabled={!!game.feeder || game.coins < FEEDER_PRICE || !room}
          title={game.feeder ? 'You own the bird feeder.' : !room ? 'Empty or clear a patch for the feeder first.' : `The bird feeder for ${formatNumber(FEEDER_PRICE)} coins. It stands on a patch; move it like a hive.`}
          onclick={() => act((s) => buyFeeder(s))}
        >
          <span class="hive"><PixelSprite grid={ICONS.feeder} scale={4} /></span>
          <span>Bird feeder<small>{#if game.feeder}Owned{:else}<PixelSprite grid={ICONS.coin} scale={2} />{formatNumber(FEEDER_PRICE)}{/if}</small></span>
        </button>
      </div>
    </section>

    <section>
      <h3>Hives</h3>
      <p class="hint">
        Every hive sends out its own bees, keeps the honey they bring home, and spends it on its own
        skill tree: a bigger comb, more paths, more bees. A new hive goes on an empty cleared patch.
      </p>
      <div class="shop">
        {#each HIVE_PRICES as hivePrice, i (i)}
          {@const owned = i < game.hives.length}
          {@const next = i === game.hives.length}
          <button
            class:current={owned}
            disabled={!next || price === null || game.coins < hivePrice || !room}
            title={owned
              ? i === 0 ? 'Your first hive came with the garden.' : 'You own this hive.'
              : !next ? 'Buy the hives before it first.' : !room ? 'Empty or clear a patch for the new hive first.' : `A new hive for ${formatNumber(hivePrice)} coins.`}
            onclick={() => act((s) => buyHive(s))}
          >
            <span class="hive tier-{i}"><PixelSprite grid={ICONS.hive} scale={4} /></span>
            <span>Hive {i + 1}<small>{#if owned}Owned{:else}<PixelSprite grid={ICONS.coin} scale={2} />{formatNumber(hivePrice)}{/if}</small></span>
          </button>
        {/each}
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
  .hint.short {
    margin: 0;
    color: var(--bad);
  }
  .shop {
    display: flex;
    flex-wrap: wrap;
    gap: calc(3 * var(--p));
  }
  .can.tier-copper {
    filter: hue-rotate(185deg) saturate(1.4);
  }
  .can.tier-brass {
    filter: hue-rotate(200deg) saturate(1.1) brightness(1.05);
  }
  .can.tier-silver {
    filter: grayscale(1) brightness(1.15);
  }
  .can.tier-gold {
    filter: hue-rotate(210deg) saturate(2) brightness(1.1);
  }
  .can.tier-crystal {
    filter: hue-rotate(-30deg) saturate(0.7) brightness(1.35);
  }
  .can.tier-cloud {
    filter: grayscale(0.8) brightness(1.6);
  }
  .hive.tier-0 {
    filter: grayscale(0.6);
  }
  .hive.tier-2 {
    filter: hue-rotate(-25deg) saturate(1.4);
  }
  .hive.tier-3 {
    filter: hue-rotate(-45deg) saturate(1.8) brightness(1.05);
  }
  .shop button.current {
    outline: var(--p) solid var(--leaf-dark);
  }
  section > .hint {
    margin: 0;
  }
  .shop-flower {
    height: 36px;
    overflow: hidden;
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
