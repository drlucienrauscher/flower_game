<script lang="ts">
  // Asked when a seed is dropped on a flower: the flower there, an arrow, the one the seed would grow into (a question
  // mark while that kind is still to be found); yes or no.
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import { sprite } from './pixel'
  import type { SpeciesId } from './species'

  let { from, to, x, y, onanswer }: { from: SpeciesId; to?: SpeciesId; x: number; y: number; onanswer: (yes: boolean) => void } = $props()

  const ARROW = sprite([
    '....k...',
    '....kk..',
    'kkkkkyk.',
    'kyyyyyyk',
    'kkkkkyk.',
    '....kk..',
    '....k...',
  ], { k: '#2b1d14', y: '#ffd84a' })
  const UNKNOWN = sprite([
    '..kkkk..',
    '.kyyyyk.',
    'kyykkyyk',
    'kkk.kyyk',
    '...kyyk.',
    '..kyyk..',
    '..kyyk..',
    '...kk...',
    '........',
    '..kkkk..',
    '..kyyk..',
    '..kkkk..',
  ], { k: '#2b1d14', y: '#ff9ccc' })
</script>

<div class="ask panel" role="dialog" aria-label="Replace this flower?" style="left: {x}%; top: {y}%">
  <div class="swap">
    <Flower species={from} scale={3} />
    <PixelSprite grid={ARROW} scale={3} />
    {#if to}<Flower species={to} scale={3} />{:else}<span class="unknown"><PixelSprite grid={UNKNOWN} scale={3} /></span>{/if}
  </div>
  <div class="answers">
    <button class="small" onclick={() => onanswer(true)}>Yes</button>
    <button class="small" onclick={() => onanswer(false)}>No</button>
  </div>
</div>

<style>
  .ask {
    position: absolute;
    z-index: 5;
    transform: translate(-50%, calc(-100% - 40px));
    padding: calc(2 * var(--p)) calc(3 * var(--p));
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: calc(2 * var(--p));
  }
  .swap {
    display: flex;
    align-items: center;
    gap: calc(2 * var(--p));
  }
  .unknown {
    display: inline-flex;
    padding: 0 calc(4 * var(--p));
  }
  .answers {
    display: flex;
    gap: calc(2 * var(--p));
  }
</style>
