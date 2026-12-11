<script lang="ts">
  // Small pop-up announcing a newly discovered flower type. Shows one at a time from the queue.
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { species } from './species'
  import { formatNumber } from './economy'
  import { discoveries, dismissDiscovery } from './store.svelte'

  const SHOW_MS = 4000

  const current = $derived(discoveries[0])
  const waiting = $derived(discoveries.length - 1)

  // Auto-dismiss each discovery after a few seconds; restarts whenever a new one is shown.
  $effect(() => {
    if (!current) return
    const timer = setTimeout(dismissDiscovery, SHOW_MS)
    return () => clearTimeout(timer)
  })
</script>

{#if current}
  {#key current.id}
    <button class="popup pixel-box" onclick={dismissDiscovery} title="Click to dismiss" aria-live="polite">
      <div class="flower">
        <span class="sparkle s1"><PixelSprite grid={ICONS.sparkle} scale={3} /></span>
        <span class="sparkle s2"><PixelSprite grid={ICONS.sparkle} scale={2} /></span>
        <span class="sparkle s3"><PixelSprite grid={ICONS.sparkle} scale={3} /></span>
        <Flower species={current.species} scale={3} />
      </div>
      <div class="text">
        <span class="banner">New flower!</span>
        <strong>{species(current.species).name}</strong>
        <span class="lore">{species(current.species).lore}</span>
        <span class="bonus"><PixelSprite grid={ICONS.honey} scale={2} />+{formatNumber(current.bonus)} discovery bonus</span>
        {#if waiting > 0}<span class="more">+{waiting} more…</span>{/if}
      </div>
      <div class="timer" style="animation-duration: {SHOW_MS}ms"></div>
    </button>
  {/key}
{/if}

<style>
  .popup {
    position: fixed;
    top: calc(6 * var(--p));
    left: 50%;
    z-index: 100;
    display: flex;
    align-items: center;
    gap: calc(4 * var(--p));
    padding: calc(3 * var(--p)) calc(6 * var(--p)) calc(4 * var(--p)) calc(3 * var(--p));
    font: inherit;
    text-align: left;
    color: var(--text);
    cursor: pointer;
    transform: translateX(-50%);
    animation: pop-in 0.35s steps(4) both;
  }
  .popup:active {
    top: calc(6 * var(--p));
  }
  @keyframes pop-in {
    from {
      transform: translateX(-50%) translateY(calc(-8 * var(--p)));
    }
    to {
      transform: translateX(-50%) translateY(0);
    }
  }
  .flower {
    position: relative;
    background: #a8dcf0;
    box-shadow: 0 0 0 var(--p) var(--ink);
    padding: var(--p) calc(2 * var(--p)) 0;
  }
  .sparkle {
    position: absolute;
    animation: twinkle 0.8s steps(2) infinite;
  }
  .s1 {
    top: 2px;
    left: 2px;
  }
  .s2 {
    top: 30px;
    right: 3px;
    animation-delay: 0.4s;
  }
  .s3 {
    bottom: 10px;
    left: 6px;
    animation-delay: 0.2s;
  }
  @keyframes twinkle {
    50% {
      opacity: 0;
    }
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: var(--p);
  }
  .banner {
    align-self: flex-start;
    background: var(--accent);
    color: #fff;
    font-weight: 700;
    font-size: 0.8rem;
    text-transform: uppercase;
    padding: 0 calc(2 * var(--p));
    box-shadow: 0 0 0 var(--p) var(--ink);
    margin: var(--p) var(--p) calc(1.5 * var(--p));
  }
  strong {
    font-size: 1.2rem;
  }
  .lore {
    font-size: 0.8rem;
    font-style: italic;
    max-width: 260px;
  }
  .bonus,
  .more {
    font-size: 0.8rem;
    color: var(--muted);
    display: flex;
    align-items: center;
    gap: var(--p);
  }
  .timer {
    position: absolute;
    left: calc(3 * var(--p));
    right: calc(3 * var(--p));
    bottom: calc(1.5 * var(--p));
    height: var(--p);
    background: var(--leaf);
    transform-origin: left;
    animation: drain linear both;
  }
  @keyframes drain {
    to {
      transform: scaleX(0);
    }
  }
</style>
