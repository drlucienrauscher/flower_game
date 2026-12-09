<script lang="ts">
  // The shop menu: seeds, watering cans and hives, opened from the header.
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { HIVES, SHOP_SEEDS, WATERING_CANS, formatDuration, formatNumber } from './economy'
  import { bagFull, boostSeconds, buyCan, buyHive, canPower, canRefill, buySeed } from './game'
  import { act, game } from './store.svelte'
  import { family, familyOf, species } from './species'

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
      <h2><PixelSprite grid={ICONS.can} scale={3} />Shop <small><PixelSprite grid={ICONS.coin} scale={2} /><b>{formatNumber(Math.floor(game.coins))}</b> coins</small></h2>
      <button class="small" onclick={onclose} aria-label="Close shop">Close</button>
    </div>

    <section>
      <h3>Seeds</h3>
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
      <h3>Tools</h3>
      <div class="shop">
        {#each WATERING_CANS as can (can.id)}
          {@const owned = can.id in game.cans}
          <button
            disabled={owned || game.coins < can.cost}
            title="A watered flower grows {formatNumber(canPower(game, can))}× as fast for {formatDuration(boostSeconds(game))}; the can then refills for {formatDuration(canRefill(game))}. Bought once, used forever."
            onclick={() => act((s) => buyCan(s, can.id))}
          >
            <span class="can tier-{can.id}"><PixelSprite grid={ICONS.can} scale={4} /></span>
            <span>{can.name}<small>×{formatNumber(canPower(game, can))} speed for {formatDuration(boostSeconds(game))}</small><small>{#if owned}Owned{:else}<PixelSprite grid={ICONS.coin} scale={2} />{formatNumber(can.cost)}{/if}</small></span>
          </button>
        {/each}
      </div>
    </section>

    <section>
      <h3>Hives</h3>
      <p class="hint">Your hive holds your pollen. Once it is full, new pollen is lost, so spend it or buy a bigger hive.</p>
      <div class="shop">
        {#each HIVES as hive, i (hive.name)}
          {@const owned = i <= game.hive}
          {@const next = i === game.hive + 1}
          <button
            class:current={i === game.hive}
            disabled={!next || game.coins < hive.cost}
            title={owned ? `You own this hive${i < game.hive ? ' (replaced by a bigger one)' : ''}.` : next ? `Upgrade to hold ${formatNumber(hive.capacity)} pollen.` : 'Buy the hives before it first.'}
            onclick={() => act((s) => buyHive(s))}
          >
            <span class="hive tier-{i}"><PixelSprite grid={ICONS.pollen} scale={4} /></span>
            <span>{hive.name}<small>Holds {formatNumber(hive.capacity)}</small><small>{#if i === game.hive}In use{:else if owned}Replaced{:else}<PixelSprite grid={ICONS.coin} scale={2} />{formatNumber(hive.cost)}{/if}</small></span>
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
  .can.tier-silver {
    filter: grayscale(1) brightness(1.15);
  }
  .can.tier-gold {
    filter: hue-rotate(210deg) saturate(2) brightness(1.1);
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
