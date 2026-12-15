<script lang="ts">
  // The hive as it looks with what it has learned: a warm one has light in its doorway, brighter with each Warmer cell;
  // one about to rumble trembles.
  import PixelSprite from './PixelSprite.svelte'
  import type { Hive } from './game'
  import { warmGround } from './hives'
  import { ICONS } from './icons'

  let {
    hive,
    scale = 3,
    tremble = 0,
  }: {
    hive: Hive
    scale?: number
    /** A rumble is coming: 1 trembles a little, 2 shakes. */
    tremble?: 0 | 1 | 2
  } = $props()

  const warm = $derived(warmGround(hive))
</script>

<div class="hive" class:tremble={tremble === 1} class:shake={tremble === 2}>
  <PixelSprite grid={ICONS.hive} {scale} />
  {#if warm}
    <div class="door"><PixelSprite grid={ICONS.hiveDoor} {scale} /></div>
    <div class="glow" style="--sun: {warm.sun}"><PixelSprite grid={ICONS.hiveGlow} {scale} /></div>
  {/if}
</div>

<style>
  .hive {
    position: relative;
  }
  /* The light in the doorway breathes slowly, in steps like the rest of the pixel art. */
  .door,
  .glow {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .glow {
    opacity: var(--sun);
    filter: drop-shadow(0 0 5px #ffb040);
    animation: breathe 1.8s steps(6, end) infinite alternate;
  }
  @keyframes breathe {
    from {
      opacity: calc(var(--sun) * 0.45);
    }
  }
  .tremble {
    animation: tremble 0.32s steps(1) infinite;
  }
  .shake {
    animation: shake 0.2s steps(1) infinite;
  }
  @keyframes tremble {
    0% { translate: 1px 0; }
    50% { translate: -1px 0; }
  }
  @keyframes shake {
    0% { translate: 3px 0; }
    25% { translate: 0 -2px; }
    50% { translate: -3px 0; }
    75% { translate: 0 1px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .tremble,
    .shake,
    .glow {
      animation: none;
    }
  }
</style>
