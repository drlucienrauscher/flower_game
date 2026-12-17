<script lang="ts">
  // The codex as a menu: a tab for each family, a slot for each flower. What is not found yet shows only as a
  // question mark with its rarity.
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import RarityBadge from './RarityBadge.svelte'
  import { ICONS } from './icons'
  import { rarityOf } from './rarity'
  import { formatDuration, formatTimes } from './format'
  import { growSeconds, isOpen, isPulled, valueOf } from './garden'
  import { FAMILIES, SPECIES, family, familyOf, species, speciesIn, type FamilyId, type SpeciesId } from './species'
  import { game, replant, view } from './store.svelte'

  let { onclose }: { onclose: () => void } = $props()

  const found = new Set(game.codex)
  /** It opens on the flower found last. */
  const latest = game.codex[game.codex.length - 1] ?? SPECIES[0].id
  let tab = $state<FamilyId>(familyOf(latest))
  let picked = $state<SpeciesId>(latest)
  const countFor = (f: FamilyId) => speciesIn(f).filter((s) => found.has(s.id)).length
  const fam = $derived(family(tab))

  function open(f: FamilyId) {
    tab = f
    picked = speciesIn(f)[0].id
  }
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
      <h2><PixelSprite grid={ICONS.book} scale={3} />Codex <small>{found.size} of {SPECIES.length} found</small></h2>
      <button class="small" onclick={onclose} aria-label="Close codex">Close</button>
    </div>

    <div class="tabs" role="tablist">
      {#each FAMILIES as f (f.id)}
        <button class="small family-tab" class:active={tab === f.id} role="tab" aria-selected={tab === f.id} onclick={() => open(f.id)}>
          {countFor(f.id) ? f.name : '???'} <small>{countFor(f.id)}/{speciesIn(f.id).length}</small>
        </button>
      {/each}
    </div>

    <div class="family-head">
      <div>
        <strong>{countFor(fam.id) ? fam.name : '???'}</strong>
        {#if countFor(fam.id)}<span class="hint">{fam.likes}</span>{/if}
      </div>
    </div>

    <div class="slots">
      {#each speciesIn(fam.id) as s (s.id)}
        {@const known = found.has(s.id)}
        <button class="slot" class:found={known} class:picked={picked === s.id} onclick={() => (picked = s.id)} title={known ? s.name : 'Not found yet'}>
          {#if known}
            <Flower species={s.id} scale={2} />
            <span>{s.name}</span>
          {:else}
            <span class="unknown">?</span>
            <span>???</span>
          {/if}
        </button>
      {/each}
    </div>

    <div class="detail">
      <div class="info">
        {#if found.has(picked)}
          {@const s = species(picked)}
          <strong>{s.name} <RarityBadge rarity={rarityOf(s.id)} /></strong>
          <dl class="stats">
            <div title="Pollen it gives, against a Common Daisy"><dt>Worth</dt><dd><PixelSprite grid={ICONS.puff} scale={2} />×{formatTimes(valueOf(s.id))}</dd></div>
            <div title="How long it takes from seed to bloom"><dt>Grows</dt><dd><PixelSprite grid={ICONS.seed} scale={2} />{formatDuration(growSeconds(s.id))}</dd></div>
          </dl>
          <em>{s.lore}</em>
          {#if view((g) => isPulled(g, s.id))}
            {@const room = view((g) => g.plots.some((p, at) => !p && isOpen(g, at)))}
            <button class="small plant" disabled={!room} onclick={() => replant(s.id) && onclose()}>{room ? 'Plant' : 'No free patch'}</button>
          {/if}
        {:else}
          <strong>??? <RarityBadge rarity={rarityOf(picked)} /></strong>
        {/if}
      </div>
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
    overflow-y: auto;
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
  .family-tab.active,
  .family-tab.active:hover {
    background: var(--leaf);
    color: #fff;
    text-shadow: 1px 1px 0 var(--ink);
  }
  .family-head {
    display: flex;
    align-items: center;
    gap: calc(4 * var(--p));
  }
  .family-head div {
    display: flex;
    flex-direction: column;
    gap: var(--p);
  }
  .slots {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(110px, 1fr));
    gap: calc(2 * var(--p));
    padding: var(--p);
  }
  .slot {
    flex-direction: column;
    align-items: center;
    justify-content: flex-end;
    gap: var(--p);
    padding: calc(2 * var(--p));
    font-size: 0.75rem;
    min-height: 92px;
    background: var(--paper-shade);
    color: #8a7450;
  }
  .slot.found {
    background: #cfe9f4;
    color: var(--text);
  }
  .slot.found:hover {
    background: #e2f4fb;
  }
  .slot.picked {
    box-shadow:
      inset 0 0 0 1px var(--ink),
      inset 0 0 0 3px #ffe066;
  }
  .unknown {
    font-size: 1.8rem;
    line-height: 48px;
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
  .info {
    display: flex;
    flex-direction: column;
    gap: var(--p);
    flex: 1;
  }
  .info strong {
    display: flex;
    align-items: center;
    gap: calc(2 * var(--p));
  }
  .plant {
    align-self: flex-start;
    margin: calc(2 * var(--p)) var(--p) var(--p);
  }
  .info em {
    font-size: 0.85rem;
  }
  .stats {
    display: flex;
    flex-wrap: wrap;
    gap: calc(2 * var(--p)) calc(4 * var(--p));
    margin: 0;
    padding: calc(2 * var(--p));
    background: var(--paper-shade);
  }
  .stats div {
    display: flex;
    flex-direction: column;
  }
  .stats dt {
    font-size: 0.7rem;
    color: var(--muted);
  }
  .stats dd {
    display: flex;
    align-items: center;
    gap: var(--p);
    margin: 0;
    font-weight: bold;
  }
</style>
