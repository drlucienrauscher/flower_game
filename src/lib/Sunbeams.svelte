<script lang="ts">
  // The sunbeam over the field (the iris chapter): a wide, soft light, white until a flower tints it.
  // Beyond the field's edge it fades in and out.
  import { FIELD_SIDE } from './economy'
  import { sunlight } from './game'
  import { beamsOf, STEP, type Colour, type Way } from './light'
  import { game } from './store.svelte'

  let { tile, gap }: { tile: number; gap: number } = $props()

  const HUES: Record<Colour | 'white', string> = { white: '#fffefa', red: '#ff4a6a', yellow: '#fbd468', blue: '#9cc4ea' }
  /** The light's layers, from its faint edge to its brighter middle: how wide, and how strong (white light more, or the grass turns it green). */
  const LAYERS = [{ wide: 36, strength: 0.16, white: 0.24 }, { wide: 27, strength: 0.2, white: 0.32 }, { wide: 18, strength: 0.24, white: 0.44 }]
  /** How far light reaches past the field's edge, fading all the way. */
  const FADE = 84
  const pitch = $derived(tile + gap)
  const size = $derived(gap + FIELD_SIDE * pitch + 2 * FADE)
  /** Whether a side of a patch is the field's edge. */
  const atEdge = (i: number, [dy, dx]: [number, number]) => {
    const [r, c] = [Math.floor(i / FIELD_SIDE) + dy, (i % FIELD_SIDE) + dx]
    return r < 0 || c < 0 || r >= FIELD_SIDE || c >= FIELD_SIDE
  }
  const middle = (i: number) => [gap + (i % FIELD_SIDE) * pitch + tile / 2, gap + Math.floor(i / FIELD_SIDE) * pitch + tile / 2]

  const light = $derived(sunlight(game))
  const beams = $derived(beamsOf(light))

  /** One layer of the light: a band for each colour of a beam, side by side. */
  function bands(wide: number, white: boolean) {
    return beams.filter((b) => !b.colours.length === white).flatMap(({ at, side, colours }) => {
      const [x, y] = middle(at)
      const [dy, dx] = STEP[side]
      const hues = colours.length ? colours : (['white'] as const)
      const band = wide / hues.length
      // It reaches a little past the middle, so a bend has no notch in its corner.
      const [a, b] = [-wide / 2, pitch / 2 + (atEdge(at, STEP[side]) ? FADE : 0)]
      return hues.map((c, k) => {
        const off = k * band - wide / 2
        const box = dx
          ? { x: x + Math.min(dx * a, dx * b), y: y + off, w: b - a, h: band }
          : { x: x + off, y: y + Math.min(dy * a, dy * b), w: band, h: b - a }
        return { key: `${at}-${side}-${c}`, hue: HUES[c], ...box }
      })
    })
  }

  /**
   * Motes of light drifting along the beams, so you see which way each one runs: for every ray, a
   * line from the edge of its patch to the middle and on, in each of its colours' bands. They are
   * spaced a patch apart, so they run on from patch to patch.
   */
  const motes = $derived.by(() => {
    const wide = LAYERS[1].wide
    const coloursAt = new Map(beams.map((b) => [`${b.at}-${b.side}`, b.colours]))
    const lines: { key: string; hue: string; x1: number; y1: number; x2: number; y2: number; from: number }[] = []
    const add = (at: number, way: Way, out: boolean, colours: Colour[]) => {
      const [x, y] = middle(at)
      const [dy, dx] = STEP[way]
      const side = out ? way : (((way + 2) % 4) as Way)
      const all = coloursAt.get(`${at}-${side}`) ?? []
      const reach = pitch / 2 + (atEdge(at, STEP[side]) ? FADE : 0)
      const [a, b] = out ? [0, reach] : [-reach, 0]
      for (const c of colours.length ? colours : (['white'] as const)) {
        const off = c === 'white' ? 0 : ((all.indexOf(c) + 0.5) / all.length - 0.5) * wide
        const [ox, oy] = dx ? [0, off] : [off, 0]
        lines.push({ key: `${at}-${way}-${out}-${c}`, hue: HUES[c], x1: x + dx * a + ox, y1: y + dy * a + oy, x2: x + dx * b + ox, y2: y + dy * b + oy, from: pitch / 2 + a })
      }
    }
    const seen = new Set<string>()
    for (const r of light) {
      add(r.at, r.way, false, r.colours)
      for (const w of r.out) {
        const key = `${r.at}-${w}-${r.outColours.join()}`
        if (!seen.has(key)) add(r.at, w, true, r.outColours)
        seen.add(key)
      }
    }
    return [...new Map(lines.map((l) => [l.key, l])).values()]
  })
</script>

<!-- Under the flowers (Field lifts them over it), above the soil. -->
<svg aria-hidden="true" width={size} height={size} viewBox="{-FADE} {-FADE} {size} {size}" style="--fade: {FADE}px">
  {#each LAYERS as layer (layer.wide)}
    {#each [true, false] as white (white)}
      <g opacity={white ? layer.white : layer.strength}>
        {#each bands(layer.wide, white) as s (s.key)}
          <rect x={s.x} y={s.y} width={s.w} height={s.h} fill={s.hue} />
        {/each}
      </g>
    {/each}
  {/each}
</svg>
<svg class="motes" aria-hidden="true" width={size} height={size} viewBox="{-FADE} {-FADE} {size} {size}" style="--fade: {FADE}px; --pitch: {pitch}">
  {#each motes as m (m.key)}
    <line x1={m.x1} y1={m.y1} x2={m.x2} y2={m.y2} stroke={m.hue} stroke-dasharray="6 {pitch - 6}" style="--from: {m.from}" />
  {/each}
</svg>

<style>
  svg {
    position: absolute;
    left: calc(-1 * var(--fade));
    top: calc(-1 * var(--fade));
    pointer-events: none;
    --ends: transparent, #000 var(--fade), #000 calc(100% - var(--fade)), transparent;
    mask-image: linear-gradient(to right, var(--ends)), linear-gradient(to bottom, var(--ends));
    mask-composite: intersect;
  }
  /* The light runs on while the garden is paused (see Field.svelte): that is when you plan it. */
  .motes line {
    stroke-width: 6;
    opacity: 0.9;
    animation: run 2.6s steps(26) infinite;
  }
  @keyframes run {
    from {
      stroke-dashoffset: calc(var(--from) * 1px);
    }
    to {
      stroke-dashoffset: calc((var(--from) - var(--pitch)) * 1px);
    }
  }
</style>
