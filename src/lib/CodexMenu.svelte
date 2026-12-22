<script lang="ts">
  // The codex as a menu: a tab for each family, a slot for each flower, and a tab for the kinds of pollen. What is not
  // found yet shows only as a question mark.
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import RarityBadge from './RarityBadge.svelte'
  import { ICONS } from './icons'
  import { rarityOf } from './rarity'
  import { formatTimes } from './format'
  import { darkTimes, goldTimes, rank, silverTimes, valueOf } from './garden'
  import { POLLEN_KINDS, type PollenId } from './pollen'
  import {
    BLOOM_SEEDS, BURST_BITS, COLOURS, COLOUR_TIMES, SCARLET_TIMES, SPARK_JUMPS, GILD_FAR, GILD_PUFFS, WAVE_PUFFS, WAVE_WIDE,
  } from './skills'
  import { FAMILIES, POWER_KIND, SPECIES, family, familyOf, species, speciesIn, type FamilyId, type SpeciesId } from './species'
  import { game, view } from './store.svelte'

  let { onclose }: { onclose: () => void } = $props()

  const found = new Set(game.codex)
  /** It opens on the flower found last. */
  const latest = game.codex[game.codex.length - 1] ?? SPECIES[0].id
  let tab = $state<FamilyId | 'pollen'>(familyOf(latest))
  let picked = $state<SpeciesId>(latest)
  const caught = new Set<string>(game.pollens)
  let pickedPollen = $state<PollenId>(game.pollens[game.pollens.length - 1] ?? 'yellow')
  const pollenKind = $derived(POLLEN_KINDS.find((k) => k.id === pickedPollen)!)
  /** What a kind of pollen from the meadow is worth or does, as the hive's upgrades stand. */
  const worthOf = (id: PollenId): string | undefined =>
    id === 'yellow' ? '×1'
      : (COLOURS as readonly string[]).includes(id) ? `×${COLOUR_TIMES[1 + (COLOURS as readonly string[]).indexOf(id)]}`
      : id === 'swift' ? '×4' : id === 'golden' ? `×${formatTimes(goldTimes(game))}` : id === 'silver' ? `×${silverTimes(game)}` : id === 'dark' ? `×${formatTimes(darkTimes(game))}`
      : id === 'scarlet' ? `×${SCARLET_TIMES[Math.max(1, rank(game, 'spark-chain'))]}` : undefined
  /** What becomes of it, in a sentence or two, as the hive's upgrades stand. */
  const doesOf = (id: PollenId): string => {
    const [wide, long] = [rank(game, 'wide-wave'), rank(game, 'long-comet')]
    switch (id) {
      case 'yellow': return 'The pollen every flower gives. All other pollen is measured against it.'
      case 'spark': return `Caught, a poppy shoots up, and its petals leap to ${SPARK_JUMPS} flowers, one after the other, shaking ${rank(game, 'spark-chain') ? 'scarlet' : 'red'} pollen out of each. The first pays ×2, the next ×3, and so on, up to ×${SPARK_JUMPS + 1}.`
      case 'bloom': return `Caught, a dandelion shoots up and bursts, and its ${BLOOM_SEEDS[rank(game, 'wide-bloom')]} seeds turn into silver pollen where they land.`
      case 'wave': return `Caught, a heather grows there and spreads across the garden in a cone ${WAVE_WIDE[wide]}° wide. Every flower it passes gives ${WAVE_PUFFS[wide] > 1 ? `${WAVE_PUFFS[wide]} puffs of ` : ''}violet pollen at once.`
      case 'comet': return `Caught, a sunflower opens, and every flower within ${GILD_FAR[long]} patches gives ${GILD_PUFFS[long]} puffs of golden pollen at once.`
      case 'scarlet': return 'Only poppies bring it out: their petals shake it from the flowers they leap to, each puff worth once more than the last.'
      case 'swift': return 'Blown in from the meadow, it races over the garden three times as fast as other pollen.'
      case 'burst': return `Blown in from the meadow. Caught, it bursts into ${BURST_BITS[rank(game, 'big-bursts')]} bits, each worth as much as it was.`
      case 'golden': return 'The richest pollen of the day. Sunbeams turn other pollen into it, the carpenter bee shakes it loose, and sunflowers shake it out of the flowers round them.'
      case 'silver': return 'Comes in on the wind, whose swirls turn other pollen silver, bursts from the snow crystals in the stillness of the snow, and grows where the seeds of a dandelion land.'
      case 'dark': return 'The richest pollen of all. While the night lasts, every flower gives nothing else; what is still in the air at dawn settles in the garden and lies there until it is caught.'
      default: return `Flowers give it in place of yellow pollen, and each puff pays ×${COLOUR_TIMES[1 + (COLOURS as readonly string[]).indexOf(id)]}.`
    }
  }
  const countFor = (f: FamilyId) => speciesIn(f).filter((s) => found.has(s.id)).length
  const fam = $derived(family(tab === 'pollen' ? 'daisy' : tab))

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
      <button class="small family-tab" class:active={tab === 'pollen'} role="tab" aria-selected={tab === 'pollen'} onclick={() => (tab = 'pollen')}>
        Pollen <small>{POLLEN_KINDS.filter((k) => caught.has(k.id)).length}/{POLLEN_KINDS.length}</small>
      </button>
    </div>

    {#if tab === 'pollen'}
      <div class="slots">
        {#each POLLEN_KINDS as k (k.id)}
          {@const known = caught.has(k.id)}
          <button class="slot" class:found={known} class:picked={pickedPollen === k.id} onclick={() => (pickedPollen = k.id)} title={known ? k.name : 'Not found yet'}>
            {#if known}
              <span class="grain"><PixelSprite grid={k.picture()} scale={5} /></span>
              <span>{k.name}</span>
            {:else}
              <span class="unknown">?</span>
              <span>???</span>
            {/if}
          </button>
        {/each}
      </div>
      <div class="detail">
        <div class="info">
          {#if caught.has(pickedPollen)}
            <strong>{pollenKind.name}</strong>
            {@const worth = worthOf(pickedPollen)}
            {#if worth}
              <dl class="stats">
                <div title="What one is worth against yellow pollen"><dt>Worth</dt><dd><PixelSprite grid={ICONS.puff} scale={2} />{worth}</dd></div>
              </dl>
            {/if}
            <p class="does">{doesOf(pickedPollen)}</p>
            <em>{pollenKind.lore}</em>
          {:else}
            <strong>???</strong>
          {/if}
        </div>
      </div>
    {:else}
    <div class="family-head">
      <div>
        <strong>{countFor(fam.id) ? fam.name : '???'}</strong>
        {#if rank(game, `kind-${fam.id}`) >= POWER_KIND}<span class="hint">{fam.likes}</span>{/if}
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
            <div title="Pollen it gives, against a Common Daisy"><dt>Worth</dt><dd><PixelSprite grid={ICONS.puff} scale={2} />×{formatTimes(valueOf(game, s.id))}</dd></div>
          </dl>
          <em>{s.lore}</em>
        {:else}
          <strong>??? <RarityBadge rarity={rarityOf(picked)} /></strong>
        {/if}
      </div>
    </div>
    {/if}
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
  .grain {
    display: flex;
    align-items: center;
    min-height: 48px;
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
  .does {
    margin: 0;
    font-size: 0.95rem;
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
