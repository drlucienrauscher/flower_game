<script lang="ts">
  // The pause menu: the garden stands still while it is open. Sound, music and starting over live here.
  import PixelSlider from './PixelSlider.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { chime, setSound, sound, STYLE_NAMES, STYLES } from './sound.svelte'
  import { resetGame, togglePause } from './store.svelte'

  /** Starting over asks for a second click; browser dialogs are blocked in some embeds. */
  let confirming = $state(false)
  const percent = (v: number) => `${Math.round(v * 100)}%`
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="backdrop" onclick={togglePause}>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="menu panel" role="dialog" aria-label="Paused" tabindex="-1" onclick={(e) => e.stopPropagation()}>
    <h2><PixelSprite grid={ICONS.pause} scale={3} />Paused</h2>

    <div class="row">
      <span>Sound</span>
      <PixelSlider label="Sound" value={sound.volume} onchange={(volume) => setSound({ volume })} onrelease={() => chime('catch')} />
      <small>{percent(sound.volume)}</small>
    </div>

    <div class="row">
      <span>Music</span>
      <PixelSlider label="Music" value={sound.music} onchange={(music) => setSound({ music })} />
      <small>{percent(sound.music)}</small>
    </div>
    <div class="styles" role="radiogroup" aria-label="Music">
      {#each STYLES as style (style)}
        <button class="small" class:active={sound.style === style} role="radio" aria-checked={sound.style === style}
          onclick={() => setSound({ style, music: sound.music || 0.6 })}>{STYLE_NAMES[style]}</button>
      {/each}
    </div>

    <div class="end">
      {#if confirming}
        <button class="small danger" onclick={() => { confirming = false; resetGame(); togglePause() }}>Yes, start over</button>
        <button class="small" onclick={() => (confirming = false)}>No</button>
      {:else}
        <button class="small" onclick={() => (confirming = true)}>Start over</button>
      {/if}
      <button class="play" onclick={togglePause} title="Play (Space)"><PixelSprite grid={ICONS.play} scale={2} />Play</button>
    </div>
  </div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 60;
    background: #1a120c99;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: calc(4 * var(--p));
  }
  .menu {
    width: min(420px, 100%);
    display: flex;
    flex-direction: column;
    gap: calc(4 * var(--p));
  }
  h2 {
    margin: 0;
    display: flex;
    align-items: center;
    gap: calc(3 * var(--p));
  }
  .row {
    display: grid;
    grid-template-columns: 70px 1fr 48px;
    align-items: center;
    gap: calc(3 * var(--p));
  }
  .row small {
    text-align: right;
    font-variant-numeric: tabular-nums;
    color: var(--muted);
  }
  .styles {
    display: flex;
    gap: calc(2 * var(--p));
    margin-left: calc(70px + 3 * var(--p));
    margin-top: calc(-2 * var(--p));
  }
  .styles .active,
  .styles .active:hover {
    background: #fff2b0;
  }
  .end {
    display: flex;
    align-items: center;
    gap: calc(3 * var(--p));
    margin-top: calc(2 * var(--p));
  }
  .play {
    margin-left: auto;
    display: inline-flex;
    align-items: center;
    gap: calc(2 * var(--p));
  }
  .danger {
    background: var(--bad);
    color: #fff;
  }
  .danger:hover:not(:disabled) {
    background: #d04440;
  }
</style>
