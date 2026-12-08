<script lang="ts">
  import { toRuns, type PixelGrid } from './pixel'

  let { grid, scale = 4, label }: { grid: PixelGrid; scale?: number; label?: string } = $props()

  const w = $derived(grid[0]?.length ?? 0)
  const h = $derived(grid.length)
  const runs = $derived(toRuns(grid))
</script>

<svg
  width={w * scale}
  height={h * scale}
  viewBox="0 0 {w} {h}"
  shape-rendering="crispEdges"
  role={label ? 'img' : undefined}
  aria-label={label}
  aria-hidden={label ? undefined : 'true'}
>
  {#each runs as r}
    <rect x={r.x} y={r.y} width={r.w} height="1" fill={r.color} />
  {/each}
</svg>

<style>
  svg {
    display: block;
    image-rendering: pixelated;
    flex-shrink: 0;
  }
</style>
