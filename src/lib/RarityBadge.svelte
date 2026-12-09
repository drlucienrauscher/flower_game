<script lang="ts">
  // A small colored label with a rarity's name.
  import type { Rarity } from './rarity'

  let { rarity }: { rarity: Rarity } = $props()
</script>

<span class="badge" style="--rarity: {rarity.color}">{rarity.name}</span>

<style>
  .badge {
    display: inline-block;
    padding: 1px calc(1.5 * var(--p));
    font-size: 0.7rem;
    line-height: 1.2;
    color: #fff;
    background: var(--rarity);
    box-shadow: 0 0 0 2px var(--ink);
    text-shadow: 1px 1px 0 var(--ink);
    text-transform: uppercase;
    white-space: nowrap;
  }
</style>
