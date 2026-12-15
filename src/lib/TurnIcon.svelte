<script lang="ts">
  // How an iris is turned: a mirror's slant, or the way a Bearded Iris sends its light.
  import type { SpeciesId } from './species'

  let { species, turn }: { species: SpeciesId; turn: number } = $props()
  const steps = [0, 1, 2, 3, 4, 5, 6, 7]
</script>

<svg viewBox="0 0 32 32" width="48" height="48" aria-hidden="true" shape-rendering="crispEdges">
  {#if species === 'yellow-flag'}
    <g transform={turn % 2 ? 'translate(32 0) scale(-1 1)' : undefined}>
      {#each steps as k (k)}
        <rect x={k * 4 - 2} y={26 - k * 4} width="8" height="8" fill="#3a5a78" />
      {/each}
      {#each steps as k (k)}
        <rect x={k * 4} y={28 - k * 4} width="4" height="4" fill={k === 2 || k === 5 ? '#ffffff' : '#a8d8f0'} />
      {/each}
    </g>
  {:else}
    <path transform="rotate({turn * 90} 16 16)" d="M14 2h4v4h4v4h4v4h-6v16h-8V14H6v-4h4V6h4z" fill="#6a2a70" />
  {/if}
</svg>

<style>
  svg {
    display: block;
  }
</style>
