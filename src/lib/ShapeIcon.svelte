<script lang="ts">
  // A tiny picture of a family's pollen shape: filled squares in the family's color.
  import type { FamilyId } from './species'
  import { familySwatch } from './flowerSprite'
  import { FAMILY_SHAPE } from './shapes'

  let { family, cell = 9 }: { family: FamilyId; cell?: number } = $props()

  const shape = $derived(FAMILY_SHAPE[family])
  const rows = $derived(Math.max(...shape.cells.map(([r]) => r)) + 1)
  const cols = $derived(Math.max(...shape.cells.map(([, c]) => c)) + 1)
  const swatch = $derived(familySwatch(family))
</script>

<span
  class="shape"
  role="img"
  aria-label="{shape.name} shape"
  style="--cell: {cell}px; --rows: {rows}; --cols: {cols}; --fill: {swatch.base}; --edge: {swatch.outline}"
>
  {#each shape.cells as [r, c] (`${r},${c}`)}
    <span style="grid-row: {r + 1}; grid-column: {c + 1}"></span>
  {/each}
</span>

<style>
  .shape {
    display: inline-grid;
    grid-template-rows: repeat(var(--rows), var(--cell));
    grid-template-columns: repeat(var(--cols), var(--cell));
    gap: 1px;
    vertical-align: middle;
  }
  .shape span {
    background: var(--fill);
    box-shadow: inset 0 0 0 2px var(--edge);
  }
</style>
