<script lang="ts">
  // The queen's hive as a little honeycomb: one cell for each bee it holds, each with the bee raised in it and
  // its life left as honey. A click on a cell opens its choices below: the kinds of bee it can be for.
  import PixelSprite from './PixelSprite.svelte'
  import type { PixelGrid } from './pixel'
  import type { Role } from './skills'

  let {
    cells,
    choices,
    icon,
    names,
    onchoose,
  }: {
    /** Each cell: the kind of bee it is for, how full of life its bee is (0 to 1), seconds left, and whether the queen is raising its bee. */
    cells: { role: Role | null; life: number; left: number; raising: number | null }[]
    /** The kinds of bee the queen can raise. */
    choices: Role[]
    icon: (r: Role) => PixelGrid
    names: Record<Role, string>
    onchoose: (cell: number, role: Role) => void
  } = $props()

  /** Art pixels, and the cells' size: pointy-topped, flush against each other so neighbours share a wall. */
  const PX = 2
  const W = 40
  const H = 44
  const SLANT = W / 4
  const ROW = H - SLANT
  const PER_ROW = 7

  /** A pointy-topped pixel hexagon, stepped row by row; as a CSS clip path. */
  function hex(w: number, h: number, d = 0) {
    const right: string[] = []
    const left: string[] = []
    for (let k = 0; k < Math.round(h / PX); k++) {
      const mid = (k + 0.5) * PX
      const hw = Math.min(w / 2, 2 * Math.min(mid, h - mid))
      right.push(`${d + w / 2 + hw}px ${d + k * PX}px`, `${d + w / 2 + hw}px ${d + (k + 1) * PX}px`)
      left.push(`${d + w / 2 - hw}px ${d + k * PX}px`, `${d + w / 2 - hw}px ${d + (k + 1) * PX}px`)
    }
    return `polygon(${[...right, ...left.reverse()].join(', ')})`
  }
  const OUTER = hex(W, H)
  const INNER = hex(W - 2 * PX, H - 2 * PX, PX)

  // Half a cell of room on each side, and a row below the first, for the choices round a cell.
  const at = (k: number) => {
    const [row, col] = [Math.floor(k / PER_ROW), k % PER_ROW]
    return { x: W / 2 + col * W + (row % 2) * (W / 2), y: row * ROW }
  }
  const across = $derived(Math.min(cells.length, PER_ROW) * W + (cells.length > PER_ROW ? W / 2 : 0) + W)
  const tall = $derived(Math.max(Math.ceil(cells.length / PER_ROW) - 1, 1) * ROW + H)
  /**
   * The cells next to a picked one that its choices go in: the two below it on the top row, above it on the others,
   * and the one beside it on the side nearer the middle; from left to right.
   */
  function around(k: number) {
    const p = at(k)
    const row = Math.floor(k / PER_ROW)
    const y = p.y + (row === 0 ? ROW : -ROW)
    const inRow = Math.min(PER_ROW, cells.length - row * PER_ROW)
    const side = k % PER_ROW < (inRow - 1) / 2 ? W : -W
    return [{ x: p.x - W / 2, y }, { x: p.x + W / 2, y }, { x: p.x + side, y: p.y }].sort((a, b) => a.x - b.x || a.y - b.y)
  }

  let picked = $state(-1)
  $effect(() => {
    if (picked >= cells.length) picked = -1
  })
  /** Where an icon sits in a cell: in the middle, on the cells' own grid of art pixels. */
  const spot = (g: PixelGrid) => `left: ${PX * Math.floor((W / PX - g[0].length) / 2)}px; top: ${PX * Math.floor((H / PX - g.length) / 2)}px`
  const tip = (c: (typeof cells)[number]) =>
    !c.role ? 'Empty' : c.raising !== null ? `${names[c.role]} · raising` : c.left > 0 ? `${names[c.role]} · ${Math.ceil(c.left)}s` : names[c.role]
</script>

<svelte:window onpointerdown={(e) => picked >= 0 && !(e.target as Element).closest('.comb') && (picked = -1)} />
<div class="comb" class:choosing={picked >= 0} style="width: {across}px; height: {tall}px; --outer: {OUTER}; --inner: {INNER}; --w: {W}px; --h: {H}px">
  {#each cells as c, k (k)}
    {@const p = at(k)}
    <button
      class="cell"
      class:picked={picked === k}
      class:waiting={c.role && c.left <= 0}
      style="left: {p.x}px; top: {p.y}px; --life: {(c.raising ?? c.life) * 100}%"
      class:raising={c.raising !== null}
      title={tip(c)}
      aria-label={tip(c)}
      onclick={() => (picked = picked === k ? -1 : k)}
    >
      <span class="hex">
        {#if c.role}<span class="icon" style={spot(icon(c.role))}><PixelSprite grid={icon(c.role)} scale={PX} /></span>{/if}
      </span>
    </button>
  {/each}
  {#if picked >= 0}
    {@const spots = around(picked)}
    {#each choices as r, k (r)}
      <button
        class="cell choice"
        class:current={cells[picked]?.role === r}
        style="left: {spots[k].x}px; top: {spots[k].y}px; --life: 100%"
        title={names[r]}
        aria-label={names[r]}
        onclick={() => {
          onchoose(picked, r)
          picked = -1
        }}
      >
        <span class="hex"><span class="icon" style={spot(icon(r))}><PixelSprite grid={icon(r)} scale={PX} /></span></span>
      </button>
    {/each}
  {/if}
</div>

<style>
  .comb {
    position: relative;
    align-self: center;
    flex: none;
  }
  /* The choices stand out of the comb, above the cells they cover. */
  .cell.choice {
    filter: drop-shadow(0 2px 0 rgb(0 0 0 / 0.35));
  }
  .cell,
  .cell:hover,
  .cell:focus,
  .cell:active {
    position: absolute;
    width: var(--w);
    height: var(--h);
    padding: 0;
    margin: 0;
    border: 0;
    background: none;
    box-shadow: none;
    outline: none;
    cursor: var(--cursor-point);
    transition: transform 0.08s steps(2, end);
  }
  .cell:hover,
  .cell:focus-visible,
  .cell.picked {
    z-index: 2;
    transform: scale(1.12);
  }
  /* The wax wall, and the cell's middle filling with honey as far as its bee has life left. */
  .hex {
    position: absolute;
    inset: 0;
    clip-path: var(--outer);
    background: #8a5a10;
  }
  .hex::before {
    content: '';
    position: absolute;
    inset: 0;
    clip-path: var(--inner);
    background: linear-gradient(to top, #f6c430 var(--life), #efe2c4 var(--life));
  }
  /* Its bee still being raised: pale honey rising, the bee faint. */
  .raising .hex::before {
    background: linear-gradient(to top, #fff0a0 var(--life), #efe2c4 var(--life));
  }
  .raising .icon,
  .waiting .icon {
    opacity: 0.45;
  }
  .picked .hex,
  .cell:hover .hex,
  .current .hex {
    background: #f6c430;
  }
  .choice .hex::before {
    background: #fff0a0;
  }
  .current .hex::before {
    background: #f6c430;
  }
  .icon {
    position: absolute;
    z-index: 1;
    line-height: 0;
  }
  .cell.choice,
  .cell.choice:hover {
    z-index: 4;
  }
  /* While a cell's choices are open, the rest of the comb fades to grey wax behind them. */
  .choosing .cell:not(.choice, .picked) {
    filter: grayscale(1) brightness(0.8);
    opacity: 0.35;
  }
  .choosing .cell:not(.choice, .picked):hover {
    transform: none;
  }
  .choosing .choice .hex {
    background: #f6c430;
  }
</style>
