<script lang="ts">
  // Everything pollen buys, on three pages; a page's dot shows when something on it can be bought.
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import { BEE_SPRITES, ICONS } from './icons'
  import { formatNumber } from './format'
  import { canBuy, inShop, isFull, priceOf, rank } from './garden'
  import { purchase, view } from './store.svelte'
  import { speciesIn } from './species'
  import { UPGRADE_ICONS } from './upgradeIcons'
  import { BEES, type LikeId, type Page, type Upgrade, type UpgradeId } from './upgrades'

  const PAGES: { id: Page; name: string }[] = [{ id: 'flowers', name: 'Flowers' }, { id: 'hive', name: 'Hive' }, { id: 'garden', name: 'Garden' }]
  let page = $state<Page>('hive')

  const all = $derived(
    view((s) =>
      inShop(s).map((u) => {
        const n = rank(s, u.id)
        const full = isFull(s, u.id)
        return { u, n, full, price: priceOf(s, u.id), can: canBuy(s, u.id), now: u.now(n), next: full ? '' : u.now(n + 1) }
      }),
    ),
  )
  const icon = (u: Upgrade, n: number) =>
    u.id === 'species' ? BEE_SPRITES[BEES[Math.min(n + 1, BEES.length - 1)]] : UPGRADE_ICONS[u.id as Exclude<UpgradeId, LikeId>]
</script>

<section class="panel">
  <div class="tabs" role="tablist">
    {#each PAGES as p (p.id)}
      <button class="small" class:active={page === p.id} role="tab" aria-selected={page === p.id} onclick={() => (page = p.id)}>
        {p.name}{#if all.some((x) => x.u.page === p.id && x.can)}<i aria-label="something to buy"></i>{/if}
      </button>
    {/each}
  </div>
  <div class="list">
    {#each all.filter((x) => x.u.page === page) as { u, n, full, price, can, now, next } (u.id)}
      <button class="item" class:can disabled={!can} onclick={() => purchase(u.id)} title={full ? 'Nothing more to buy' : `Next: ${next}`}>
        <span class="icon">
          {#if u.family}<Flower species={speciesIn(u.family)[0].id} scale={2} />{:else}<PixelSprite grid={icon(u, n)} scale={3} />{/if}
        </span>
        <span class="what"><strong>{u.name}</strong><small>{now}</small></span>
        <span class="price">{#if full}Full{:else}<PixelSprite grid={ICONS.puff} scale={2} />{formatNumber(price)}{/if}</span>
      </button>
    {/each}
  </div>
</section>

<style>
  .tabs {
    display: flex;
    gap: var(--p);
    margin-bottom: calc(3 * var(--p));
  }
  .tabs button {
    flex: 1;
  }
  .tabs .active,
  .tabs .active:hover {
    background: var(--leaf);
    color: #fff;
    text-shadow: 1px 1px 0 var(--ink);
  }
  .tabs i {
    width: 9px;
    height: 9px;
    background: #ffd02a;
    box-shadow: 0 0 0 2px var(--ink);
  }
  .list {
    display: flex;
    flex-direction: column;
    gap: calc(2 * var(--p));
  }
  .item {
    display: grid;
    grid-template-columns: 48px 1fr auto;
    justify-content: stretch;
    text-align: left;
    padding: calc(1.5 * var(--p)) calc(2.5 * var(--p));
    min-height: 56px;
  }
  .item.can {
    background: #ffe89a;
  }
  .item.can:hover {
    background: #fff2b8;
  }
  .item:disabled {
    color: var(--muted);
    background: var(--paper);
    top: 0;
  }
  .icon {
    display: grid;
    place-items: center;
  }
  .what {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .what strong {
    font-weight: 400;
    font-size: 1rem;
  }
  .what small {
    font-size: 0.8rem;
    color: var(--muted);
  }
  .price {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-variant-numeric: tabular-nums;
  }
</style>
