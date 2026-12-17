<script lang="ts">
  // A new flower: a large pop-up in the middle of the screen, over everything, that stays until it is
  // clicked away. One at a time; those waiting are in the save, so none is missed by being away.
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import RarityBadge from './RarityBadge.svelte'
  import { ICONS } from './icons'
  import { rarityOf } from './rarity'
  import { family, familyOf, hasPower, species } from './species'
  import { dismissDiscovery, ui, view } from './store.svelte'

  /** Clicks this soon after it shows were meant for the garden (catching pollen, say): they don't close it. */
  const GUARD_MS = 700

  const current = $derived(ui.leaping ? undefined : view((s) => s.unseen[0]))
  const waiting = $derived(view((s) => s.unseen.length) - 1)

  let shownAt = 0
  $effect(() => {
    if (current) shownAt = performance.now()
  })

  function close() {
    if (performance.now() - shownAt >= GUARD_MS) dismissDiscovery()
  }

  /** While it shows, Enter, Space and Escape close it, and the garden's own keys wait. */
  function onkey(e: KeyboardEvent) {
    if (!current || e.ctrlKey || e.metaKey || e.altKey) return
    e.stopPropagation()
    if (e.key === 'Tab') e.preventDefault()
    if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Escape') return
    e.preventDefault()
    if (!e.repeat) close()
  }
</script>

<svelte:window onkeydowncapture={onkey} />

{#if current}
  {#key current}
    <!-- svelte-ignore a11y_click_events_have_key_events (keys are handled on the window) -->
    <div class="backdrop" role="dialog" tabindex="-1" aria-modal="true" aria-label="New flower: {species(current).name}" onclick={close}>
      <div class="popup pixel-box">
        <span class="banner">New flower!</span>
        <div class="flower">
          <span class="sparkle s1"><PixelSprite grid={ICONS.sparkle} scale={5} /></span>
          <span class="sparkle s2"><PixelSprite grid={ICONS.sparkle} scale={4} /></span>
          <span class="sparkle s3"><PixelSprite grid={ICONS.sparkle} scale={5} /></span>
          <Flower species={current} scale={9} />
        </div>
        <h2>{species(current).name}</h2>
        <RarityBadge rarity={rarityOf(current)} />
        <p class="lore">{species(current).lore}</p>
        {#if hasPower(current)}<p class="likes">{family(familyOf(current)).likes}</p>{/if}
        <button class="primary">{waiting > 0 ? `Next (${waiting} more)` : 'Continue'}</button>
      </div>
    </div>
  {/key}
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 100;
    display: flex;
    padding: calc(4 * var(--p));
    overflow-y: auto;
    background: #1a120c99;
    cursor: var(--cursor-point);
  }
  .popup {
    box-sizing: border-box;
    width: min(440px, 100%);
    margin: auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: calc(4 * var(--p));
    padding: calc(7 * var(--p)) calc(8 * var(--p));
    text-align: center;
    color: var(--text);
    animation: pop-in 0.35s steps(5) both;
  }
  @keyframes pop-in {
    from {
      transform: scale(0.4);
    }
    70% {
      transform: scale(1.08);
    }
    to {
      transform: scale(1);
    }
  }
  .flower {
    position: relative;
    background: #a8dcf0;
    box-shadow: 0 0 0 var(--p) var(--ink);
    padding: calc(4 * var(--p)) calc(12 * var(--p)) 0;
  }
  .sparkle {
    position: absolute;
    animation: twinkle 0.8s steps(2) infinite;
  }
  .s1 {
    top: 12px;
    left: 10px;
  }
  .s2 {
    top: 70px;
    right: 8px;
    animation-delay: 0.4s;
  }
  .s3 {
    bottom: 30px;
    left: 14px;
    animation-delay: 0.2s;
  }
  @keyframes twinkle {
    50% {
      opacity: 0;
    }
  }
  .banner {
    background: var(--accent);
    color: #fff;
    font-weight: 700;
    font-size: 1.2rem;
    text-transform: uppercase;
    padding: var(--p) calc(5 * var(--p));
    box-shadow: 0 0 0 var(--p) var(--ink);
  }
  h2 {
    margin: 0;
    font-size: 2rem;
  }
  .likes {
    margin: 0;
    padding: calc(2 * var(--p)) calc(3 * var(--p));
    background: var(--paper-shade);
    font-size: 0.9rem;
  }
  .lore {
    margin: 0;
    font-style: italic;
  }
  @media (prefers-reduced-motion: reduce) {
    .popup,
    .sparkle {
      animation: none;
    }
  }
</style>
