<script lang="ts">
  // The codex as a menu: one tab per family, one slot per species, and a tab of birds. Anything not
  // yet found shows a clue.
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import ShapeIcon from './ShapeIcon.svelte'
  import { BIRD_SPRITES, ICONS } from './icons'
  import { BIRDS } from './birds'
  import { FAMILIES, SPECIES, family, speciesIn, type FamilyId, type SpeciesId } from './species'
  import { codexSeedPrice, formatNumber } from './economy'
  import { howFound } from './discovery'
  import { bagFull, buyCodexSeed, saleValue } from './game'
  import { act, game } from './store.svelte'
  import RarityBadge from './RarityBadge.svelte'
  import { rarityOf } from './rarity'

  let { onclose }: { onclose: () => void } = $props()

  let tab = $state<FamilyId | 'birds'>('daisy')
  let picked = $state<SpeciesId | null>(null)

  const found = $derived(new Set(game.codex))
  const countFor = (f: FamilyId) => speciesIn(f).filter((s) => found.has(s.id)).length
  const fam = $derived(tab === 'birds' ? null : family(tab))
  /** How a bird's mix reads: "3 daisy seeds", "2 daisy + 1 tulip seeds". */
  const mixText = (mix: (typeof BIRDS)[number]['mix']) =>
    mix ? `${Object.entries(mix).map(([f, n]) => `${n} ${f}`).join(' + ')} seeds` : 'any other mix'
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
          {f.name} <small>{countFor(f.id)}/{speciesIn(f.id).length}</small>
        </button>
      {/each}
      <button
        class="small family-tab"
        class:active={tab === 'birds'}
        role="tab"
        aria-selected={tab === 'birds'}
        onclick={() => { tab = 'birds'; picked = null }}
      >
        Birds <small>{game.birdsSeen.length}/{BIRDS.length}</small>
      </button>
    </div>

    {#if !fam}
      <p class="hint">Birds come to the bird feeder (from the shop). Which one comes depends on the mix of seed families you put in it.</p>
      <div class="birds">
        {#each BIRDS as b (b.id)}
          {@const seen = game.birdsSeen.includes(b.id)}
          <div class="bird" class:found={seen}>
            {#if seen}
              <PixelSprite grid={BIRD_SPRITES[b.id]} scale={4} />
              <div>
                <strong>{b.name}</strong>
                <span>Likes: {mixText(b.mix)}</span>
                <em>{b.lore}</em>
                <em class="poem riddle">{b.clue}</em>
              </div>
            {:else}
              <span class="unknown">?</span>
              <div>
                <strong>Not seen yet</strong>
                <em class="poem">{b.clue}</em>
              </div>
            {/if}
          </div>
        {/each}
      </div>
    {:else}
    <div class="family-head">
      <ShapeIcon family={fam.id} cell={10} />
      <div>
        <strong>{fam.name}: {fam.theme}</strong>
        <span class="hint">{fam.mechanic}</span>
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
          <em>{s.lore}</em>
          <em class="poem riddle">{s.clue}</em>
          {#each howFound(s.id) as line, k (k)}<span class="how">{line}</span>{/each}
          <span><PixelSprite grid={ICONS.coin} scale={2} />Sells for {formatNumber(saleValue(game, s.id))}</span>
        </div>
        <button
          class="small"
          disabled={bagFull(game) || game.coins < codexSeedPrice(s.id)}
          title={bagFull(game) ? 'Your seed bag is full. Plant or sell a seed first.' : `A ${s.name} seed for your bag`}
          onclick={() => act((g) => buyCodexSeed(g, s.id))}
        >
          Buy seed <PixelSprite grid={ICONS.coin} scale={2} />{formatNumber(codexSeedPrice(s.id))}
        </button>
      {:else if pickedSpecies}
        <div class="info">
          <strong>Undiscovered <RarityBadge rarity={rarityOf(pickedSpecies.id)} /></strong>
          <em class="poem">{pickedSpecies.clue}</em>
        </div>
      {:else}
        <p class="hint">
          Grow flowers to fill your codex; each new species pays a coin bonus and a skill point.
          Click a slot to read about it or buy its seed, or for a riddle if you haven't found it yet.
        </p>
      {/if}
    </div>
    {/if}
  </div>
</div>

<style>
  .birds {
    display: flex;
    flex-direction: column;
    gap: calc(2 * var(--p));
  }
  .bird {
    display: flex;
    align-items: center;
    gap: calc(3 * var(--p));
    padding: calc(2 * var(--p));
    background: var(--paper-shade);
  }
  .bird.found {
    background: var(--paper-light);
    box-shadow: 0 0 0 var(--p) var(--paper-shade);
  }
  .bird div {
    display: flex;
    flex-direction: column;
    gap: 2px;
    font-size: 0.85rem;
  }
  .bird em {
    font-size: 0.8rem;
    color: var(--muted);
  }
  .bird .unknown {
    width: 40px;
    text-align: center;
  }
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
