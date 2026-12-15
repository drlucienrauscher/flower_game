<script lang="ts" module>
  // The light round a lily that is a door (game.ts, doorsOn): a ring in art pixels, in faint layers
  // like the sunbeams (Sunbeams.svelte), with two motes running round it.

  /** Pixels across, each as wide as a mote (two of the art's), so the ring steps clearly; and how far its middle is from the centre. */
  const PIXEL = 6
  const SIDE = 15
  const RADIUS = 6
  /** The layers, from the faint edge to the brighter middle: how wide, and how strong (white more, or the grass turns it green). */
  const LAYERS = [{ wide: 3, strength: 0.16, white: 0.2 }, { wide: 2, strength: 0.2, white: 0.24 }, { wide: 1, strength: 0.26, white: 0.32 }]

  /** The pixels of a ring, as a path. */
  function ring(wide: number): string {
    let d = ''
    for (let y = 0; y < SIDE; y++)
      for (let x = 0; x < SIDE; x++)
        if (Math.abs(Math.hypot(x + 0.5 - SIDE / 2, y + 0.5 - SIDE / 2) - RADIUS) <= wide / 2) d += `M${x} ${y}h1v1h-1z`
    return d
  }
  const RINGS = LAYERS.map((l) => ({ ...l, d: ring(l.wide) }))
</script>

<script lang="ts">
  let { hue }: { hue: string } = $props()
  const white = $derived(hue === '#ffffff')
</script>

<div class="ring" aria-hidden="true" style="--hue: {hue}; --radius: {RADIUS * PIXEL}px">
  <svg width={SIDE * PIXEL} height={SIDE * PIXEL} viewBox="0 0 {SIDE} {SIDE}" shape-rendering="crispEdges">
    {#each RINGS as r (r.wide)}<path d={r.d} fill={hue} opacity={white ? r.white : r.strength} />{/each}
  </svg>
  <i></i><i class="far"></i>
</div>

<style>
  .ring {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 90px;
    height: 90px;
    translate: -50% -50%;
    pointer-events: none;
  }
  svg {
    display: block;
  }
  i {
    position: absolute;
    left: 0;
    top: 0;
    width: 6px;
    height: 6px;
    background: var(--hue);
    opacity: 0.75;
    offset-path: circle(var(--radius) at 45px 45px);
    offset-rotate: 0deg;
    animation: round 5.2s steps(40) infinite;
  }
  i.far {
    animation-delay: -2.6s;
  }
  @keyframes round {
    from {
      offset-distance: 0%;
    }
    to {
      offset-distance: 100%;
    }
  }
</style>
