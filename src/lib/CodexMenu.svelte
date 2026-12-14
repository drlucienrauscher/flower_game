<script lang="ts">
  // The codex as a menu: one tab per family, one slot per species. Anything not yet found shows only
  // its rarity and its riddle; a family's name and rule stay hidden until one of its flowers is
  // found, and its bed shape until its flowers have stood in it.
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import ShapeIcon from './ShapeIcon.svelte'
  import { ICONS } from './icons'
  import { FAMILIES, SPECIES, family, isBroken, speciesIn, type FamilyId, type SpeciesId } from './species'
  import { howFound } from './discovery'
  import { game } from './store.svelte'
  import RarityBadge from './RarityBadge.svelte'
  import { rarityOf } from './rarity'
  import { NECTAR_SECONDS, formatDuration, formatNumber, honeyPerSecond } from './economy'
  import { gardenFill } from './game'
  import { seedRest } from './hives'

  let { onclose }: { onclose: () => void } = $props()

  let tab = $state<FamilyId>('daisy')
  let picked = $state<SpeciesId | null>(null)

  const found = $derived(new Set(game.codex))
  const countFor = (f: FamilyId) => speciesIn(f).filter((s) => found.has(s.id)).length
  const fam = $derived(family(tab))
  /** A family is known once one of its flowers is; its bed shape once a bed of it has stood. */
  const knownFamily = (f: FamilyId) => countFor(f) > 0
  const bedFound = $derived((game.beds ?? []).includes(tab))
  const pickedSpecies = $derived(SPECIES.find((s) => s.id === picked) ?? null)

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
      <h2><PixelSprite grid={ICONS.book} scale={3} />Codex <small>{game.codex.length} of {SPECIES.length} discovered</small></h2>
      <button class="small" onclick={onclose} aria-label="Close codex">Close</button>
    </div>

    <div class="tabs" role="tablist">
      {#each FAMILIES as f (f.id)}
        <button
          class="small family-tab"
          class:active={tab === f.id}
          role="tab"
          aria-selected={tab === f.id}
          onclick={() => { tab = f.id; picked = null }}
        >
          {knownFamily(f.id) ? f.name : '???'} <small>{countFor(f.id)}/{speciesIn(f.id).length}</small>
        </button>
      {/each}
    </div>

    <div class="family-head">
      {#if bedFound}
        <ShapeIcon family={fam.id} cell={10} />
      {:else}
        <span class="no-shape" title="Its bed shape: not found yet">?</span>
      {/if}
      <div>
        {#if knownFamily(fam.id)}
          <strong>{fam.name}: {fam.theme}</strong>
          <span class="hint">{fam.mechanic}</span>
          {#if !bedFound}<span class="hint">Its bed shape is still unknown: set its flowers out until they stand in the shape they like.</span>{/if}
        {:else}
          <strong>An undiscovered family</strong>
          <span class="hint">Find one of its flowers to learn its ways.</span>
        {/if}
      </div>
    </div>

    <div class="slots">
      {#each speciesIn(fam.id) as s (s.id)}
        {@const known = found.has(s.id)}
        <button class="slot" class:found={known} class:picked={picked === s.id} onclick={() => (picked = s.id)} title={known ? s.name : 'Undiscovered'}>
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
      {#if pickedSpecies && found.has(pickedSpecies.id)}
        {@const s = pickedSpecies}
        <div class="info">
          <strong>{s.name} <RarityBadge rarity={rarityOf(s.id)} /></strong>
          <!-- Its stats: what a bee's visit takes (Yield), and how soon it is full again (Refill, with this hive's Quick fill). -->
          <dl class="stats">
            <div title="Pollen a bee takes from it in one visit, before any bed bonus"><dt>Yield</dt><dd><PixelSprite grid={ICONS.puff} scale={2} />{formatNumber(honeyPerSecond(s.id) * NECTAR_SECONDS)}</dd></div>
            <div title="How long it takes to fill with pollen again after a bee takes it"><dt>Refill</dt><dd><PixelSprite grid={ICONS.pollen} scale={2} />{formatDuration(gardenFill(game, s.id))}</dd></div>
            {#if !isBroken(s.id)}
              <div title="How long it rests after letting a seed go, before a bee's pollen can make it seed again"><dt>Seeds again</dt><dd><PixelSprite grid={ICONS.windSeed} scale={2} />{formatDuration(seedRest(game.hives[0] ?? { skills: {} }, s.id))}</dd></div>
            {/if}
          </dl>
          <em>{s.lore}</em>
          <em class="poem riddle">{s.clue}</em>
          {#each howFound(s.id) as line, k (k)}<span class="how">{line}</span>{/each}
        </div>
        {#if s.tier > 1}
          <span class="how">More seeds: cross two of them, or let a bee pollinate one with pollen of its family.</span>
        {/if}
      {:else if pickedSpecies}
        <div class="info">
          <strong>Undiscovered <RarityBadge rarity={rarityOf(pickedSpecies.id)} /></strong>
          <em class="poem">{pickedSpecies.clue}</em>
        </div>
      {:else}
        <p class="hint">
          Grow flowers to fill your codex. Click a slot to read about it,
          or for a riddle if you haven't found it yet.
        </p>
      {/if}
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
  /* A bed shape not found yet: an empty frame where its shape will go. */
  .no-shape {
    display: grid;
    place-items: center;
    width: 50px;
    height: 50px;
    flex: none;
    font-size: 1.6rem;
    color: #8a7450;
    background: var(--paper-shade);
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
  .info em {
    font-size: 0.85rem;
  }
  .poem {
    white-space: pre-line;
  }
  /* The riddle stays once found, set apart from the lore. */
  .riddle {
    padding-left: calc(2 * var(--p));
    border-left: var(--p) solid var(--paper-shade);
    color: var(--muted);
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
  .info .how {
    color: var(--text);
  }
  .info span {
    display: flex;
    align-items: center;
    gap: var(--p);
    font-size: 0.8rem;
    color: var(--muted);
  }
</style>
