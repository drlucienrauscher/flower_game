<script lang="ts">
  // The codex as a menu: every possible bloom has a slot, grouped by rarity (color tier) and color.
  // Undiscovered slots stay empty; colors with nothing found yet hide their name.
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import ShapeIcon from './ShapeIcon.svelte'
  import { ICONS } from './icons'
  import {
    COLORS, COLOR_TIER, PATTERNS, PETALS, SIZES, TOTAL_PHENOTYPES, phenotypeKey, phenotypeName,
    type Color, type Phenotype, type Tier,
  } from './genetics'
  import { codexSeedCost, formatNumber } from './economy'
  import { bagFull, buyCodexSeed, saleValue } from './game'
  import { act, game } from './store.svelte'
  import RarityBadge from './RarityBadge.svelte'
  import { TIER_RARITY, rarityOf } from './rarity'

  let { onclose }: { onclose: () => void } = $props()

  const TIERS: Tier[] = [1, 2, 3, 4, 5]
  const PER_COLOR = PETALS.length * SIZES.length * PATTERNS.length

  let tier = $state<Tier>(1)
  let picked = $state<Phenotype | null>(null)

  const found = $derived(new Set(game.codex))
  const countFor = (colors: Color[]) => game.codex.filter((k) => colors.includes(k.split('|')[0] as Color)).length
  const colorsOf = (t: Tier) => COLORS.filter((c) => COLOR_TIER[c] === t)

  /** One color's 27 slots: rows are petals, columns are size then pattern. */
  const slots = (color: Color): Phenotype[][] =>
    PETALS.map((petals) => SIZES.flatMap((size) => PATTERNS.map((pattern) => ({ color, petals, size, pattern }))))

  const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

  function onkey(e: KeyboardEvent) {
    if (e.key === 'Escape') onclose()
  }
</script>

<svelte:window onkeydown={onkey} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="backdrop" onclick={onclose}>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="menu panel" role="dialog" aria-label="Codex" tabindex="-1" onclick={(e) => e.stopPropagation()}>
    <div class="top">
      <h2><PixelSprite grid={ICONS.book} scale={3} />Codex <small>{game.codex.length} of {TOTAL_PHENOTYPES} discovered</small></h2>
      <button class="small" onclick={onclose} aria-label="Close codex">Close</button>
    </div>

    <div class="tabs" role="tablist">
      {#each TIERS as t (t)}
        {@const colors = colorsOf(t)}
        <button
          class="small rarity-tab"
          class:active={tier === t}
          style="--rarity: {TIER_RARITY[t].color}"
          role="tab"
          aria-selected={tier === t}
          onclick={() => { tier = t; picked = null }}
        >
          {TIER_RARITY[t].name} <small>{countFor(colors)}/{colors.length * PER_COLOR}</small>
        </button>
      {/each}
    </div>

    <div class="detail">
      {#if picked}
        {@const p = picked}
        <div class="portrait"><Flower pheno={p} scale={2} /></div>
        <div class="info">
          <strong>{phenotypeName(p)} <RarityBadge rarity={rarityOf(p.color)} /></strong>
          <span><PixelSprite grid={ICONS.coin} scale={2} />Sells for {formatNumber(saleValue(game, p))}</span>
        </div>
        <ShapeIcon color={p.color} cell={8} />
        <button
          class="primary"
          disabled={game.coins < codexSeedCost(p) || bagFull(game)}
          title="Buy a seed of this flower (standard genes, not the original's hidden ones)"
          onclick={() => act((s) => buyCodexSeed(s, phenotypeKey(p)))}
        >
          <PixelSprite grid={ICONS.seed} scale={2} />Seed {formatNumber(codexSeedCost(p))}
        </button>
      {:else}
        <p class="hint">Grow flowers to fill your codex; each new kind pays a coin bonus. Click a discovered flower to buy its seed.</p>
      {/if}
    </div>

    <div class="colors">
      {#each colorsOf(tier) as color (color)}
        {@const n = countFor([color])}
        <section class="color">
          <h3>{n ? cap(color) : '???'} <small>{n}/{PER_COLOR}</small></h3>
          <div class="grid">
            {#each slots(color) as row, r (r)}
              {#each row as p, c (phenotypeKey(p))}
                <!-- Columns: three size groups of three patterns, with a spacer column between groups. -->
                {@const place = `grid-row: ${r + 1}; grid-column: ${Math.floor(c / 3) * 4 + (c % 3) + 1}`}
                {#if found.has(phenotypeKey(p))}
                  <button
                    class="slot found"
                    class:picked={picked && phenotypeKey(picked) === phenotypeKey(p)}
                    style={place}
                    title={phenotypeName(p)}
                    onclick={() => (picked = p)}
                  >
                    <Flower pheno={p} scale={1} />
                  </button>
                {:else}
                  <span class="slot empty" style={place} aria-label="Undiscovered">?</span>
                {/if}
              {/each}
            {/each}
          </div>
        </section>
      {/each}
    </div>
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
    width: min(760px, 100%);
    max-height: calc(100vh - 16 * var(--p));
    display: flex;
    flex-direction: column;
    gap: calc(3 * var(--p));
  }
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .top h2 {
    margin: 0;
  }
  .tabs {
    display: flex;
    flex-wrap: wrap;
    gap: var(--p);
  }
  .tabs small {
    opacity: 0.75;
    margin-left: var(--p);
  }
  /* Each tab carries its rarity color: a stripe at rest, the full button when selected. */
  .rarity-tab {
    border-left: calc(2 * var(--p)) solid var(--rarity);
  }
  .rarity-tab.active,
  .rarity-tab.active:hover {
    background: var(--rarity);
    color: #fff;
    text-shadow: 1px 1px 0 var(--ink);
  }
  .info strong {
    display: flex;
    align-items: center;
    gap: calc(2 * var(--p));
  }
  .detail {
    display: flex;
    align-items: center;
    gap: calc(4 * var(--p));
    min-height: 64px;
    padding: calc(2 * var(--p)) calc(3 * var(--p));
    background: var(--paper-light);
    box-shadow: 0 0 0 var(--p) var(--paper-shade);
  }
  .detail .info {
    display: flex;
    flex-direction: column;
    gap: var(--p);
    flex: 1;
  }
  .detail .info span {
    display: flex;
    align-items: center;
    gap: var(--p);
    font-size: 0.8rem;
    color: var(--muted);
  }
  .portrait {
    background: #a8dcf0;
    box-shadow: 0 0 0 var(--p) var(--ink);
    padding: var(--p) var(--p) 0;
  }
  .colors {
    overflow-y: auto;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
    gap: calc(4 * var(--p));
    padding: var(--p);
  }
  .color h3 {
    margin: 0 0 var(--p);
    font-size: 0.9rem;
  }
  .color h3 small {
    color: var(--muted);
    font-weight: 400;
  }
  .grid {
    display: grid;
    /* Small, medium and large groups of three patterns each, split by narrow spacer columns. */
    grid-template-columns: repeat(3, 1fr) 4px repeat(3, 1fr) 4px repeat(3, 1fr);
    gap: 2px;
  }
  .slot {
    aspect-ratio: 1;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding: 0;
    margin: 0;
    overflow: hidden;
  }
  .slot.empty {
    align-items: center;
    background: var(--paper-shade);
    color: #b09a70;
    font-size: 0.7rem;
    box-shadow: inset 0 0 0 1px #b09a70;
  }
  .slot.found {
    background: #cfe9f4;
    box-shadow: inset 0 0 0 1px var(--ink);
    top: 0;
  }
  .slot.found:hover {
    background: #e2f4fb;
  }
  .slot.found.picked {
    box-shadow:
      inset 0 0 0 1px var(--ink),
      inset 0 0 0 3px #ffe066;
  }
  .slot.found:active {
    top: 0;
  }
</style>
