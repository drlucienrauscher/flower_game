<script lang="ts">
  import { toRuns, type PixelGrid } from './pixel'

  let {
    grid,
    scale = 4,
    label,
    reveal = 1,
  }: {
    grid: PixelGrid
    scale?: number
    label?: string
    /** Share of its pixels drawn, 0 to 1, in a dithered order: a pixel fade in or out. */
    reveal?: number
  } = $props()

  /** A 4x4 ordered-dither matrix: the order in which a sprite's pixels appear as it fades in. */
  const BAYER = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ]

  const w = $derived(grid[0]?.length ?? 0)
  const h = $derived(grid.length)
  const shown = $derived(
    reveal >= 1 ? grid : grid.map((row, y) => row.map((c, x) => (BAYER[y % 4][x % 4] < reveal * 16 ? c : null))),
  )
  const runs = $derived(toRuns(shown))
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
