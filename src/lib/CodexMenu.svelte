<script lang="ts">
  // The codex as a menu: a tab for each family, a slot for each flower, and a tab for the kinds of pollen. What is not
  // found yet shows only as a question mark.
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import RarityBadge from './RarityBadge.svelte'
  import { ICONS } from './icons'
  import { rarityOf } from './rarity'
  import { formatTimes } from './format'
  import { goldTimes, rank, silverTimes, valueOf } from './garden'
  import { POLLEN_KINDS, type PollenId } from './pollen'
  import {
    BLOOM_FAR, BLOOM_INTO, BURST_BITS, COLOURS, COLOUR_TIMES, COMET_FLIES, COMET_MANY, SHIMMER_SECONDS, SHIMMER_TIMES, SPARK_JUMPS, WAVE_LIFTS, WAVE_WIDE,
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
      : id === 'swift' ? '×4' : id === 'golden' ? `×${formatTimes(goldTimes(game))}` : id === 'silver' ? `×${silverTimes(game)}` : undefined
  /** What becomes of it, in a sentence or two, as the hive's upgrades stand. */
  const doesOf = (id: PollenId): string => {
    const [jumps, wide, long] = [SPARK_JUMPS[rank(game, 'spark-chain')], rank(game, 'wide-wave'), rank(game, 'long-comet')]
    switch (id) {
      case 'yellow': return 'The pollen every flower gives. All other pollen is measured against it.'
      case 'spark': return `Caught, lightning leaps from it to up to ${jumps} puffs nearby and brings them all home. The first pays ×2, the next ×3, and so on, up to ×${jumps + 1}.`
      case 'bloom': return `Caught, a dandelion shoots up and is blown apart, and every puff within ${BLOOM_FAR[rank(game, 'wide-bloom')]} patches splits into ${BLOOM_INTO} of the same kind.`
      case 'wave': return `Caught, spring spreads from it across the garden in a cone ${WAVE_WIDE[wide]}° wide. All pollen it passes turns ${WAVE_LIFTS[wide] > 1 ? 'two colours on' : 'into the next colour'}, blue into gold.`
      case 'comet': return `Caught, ${COMET_MANY[long] > 1 ? 'two butterflies flutter' : 'a butterfly flutters'} wildly over the garden for ${COMET_FLIES[long]}s. All pollen passed turns into the next colour, blue into gold.`
      case 'swift': return 'Blown in from the meadow, it races over the garden three times as fast as other pollen.'
      case 'burst': return `Blown in from the meadow. Caught, it bursts into ${BURST_BITS[rank(game, 'big-bursts')]} bits, each worth as much as it was.`
      case 'shimmer': return `Only the hand can catch it. Then the whole garden shimmers for ${SHIMMER_SECONDS[rank(game, 'long-shimmer')]}s: flowers puff twice as fast, and all pollen is worth ×${SHIMMER_TIMES[rank(game, 'bright-shimmer')]}, and up to twice that the more the hand catches.`
      case 'golden': return 'The richest pollen of all. Flowers give it now and then, and sunbeams, spring and butterflies can turn other pollen into it.'
      case 'silver': return 'Comes in gusts of wind, or where a silver whirlwind passes. Catch one, and every silver puff comes with it.'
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
