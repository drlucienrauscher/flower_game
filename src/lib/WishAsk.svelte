<script lang="ts">
  // A free patch, clicked: the flowers it can be kept for, one per family in the garden; and, if it is kept, a way to free it.
  import Flower from './Flower.svelte'
  import type { FamilyId, SpeciesId } from './species'

  let { kinds, kept, x, y, onpick }: { kinds: { family: FamilyId; species: SpeciesId; name: string }[]; kept?: FamilyId; x: number; y: number; onpick: (family: FamilyId | null) => void } = $props()
</script>

<div class="ask panel" role="dialog" aria-label="Which flower grows here?" style="left: {x}%; top: {y}%">
  <div class="kinds">
    {#each kinds as k (k.family)}
      <button class="kind" class:kept={kept === k.family} title={k.name} aria-label={k.name} onclick={() => onpick(k.family)}>
        <Flower species={k.species} scale={3} />
      </button>
    {/each}
  </div>
  {#if kept}<button class="small" onclick={() => onpick(null)}>Free</button>{/if}
</div>

<style>
  .ask {
    position: absolute;
    z-index: 5;
    transform: translate(-50%, calc(-100% - 40px));
    padding: calc(2 * var(--p));
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: calc(2 * var(--p));
  }
  .kinds {
    display: flex;
    gap: var(--p);
  }
  .kind {
    padding: var(--p);
    display: inline-flex;
  }
  .kind.kept {
    background: #fff2b0;
  }
</style>
