<script lang="ts">
  // A tiny picture of a color's pollen shape: filled squares in the flower's petal color.
  import type { Color } from './genetics'
  import { petalSwatch } from './flowerSprite'
  import { COLOR_SHAPE } from './shapes'

  let { color, cell = 9 }: { color: Color; cell?: number } = $props()

  const shape = $derived(COLOR_SHAPE[color])
  const rows = $derived(Math.max(...shape.cells.map(([r]) => r)) + 1)
  const cols = $derived(Math.max(...shape.cells.map(([, c]) => c)) + 1)
  const swatch = $derived(petalSwatch(color))
</script>

<span
  class="shape"
  role="img"
  aria-label="{shape.name} shape"
  title={shape.name}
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
