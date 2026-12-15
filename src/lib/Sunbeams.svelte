<script lang="ts">
  // The sunbeam over the field (the iris chapter): a wide, soft light, white until a flower tints it.
  // Beyond the field's edge it fades in and out.
  import { FIELD_SIDE } from './economy'
  import { sunlight } from './game'
  import { beamsOf, STEP, type Colour } from './light'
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
  /**
   * The sunlight comes in white, whatever coloured light runs back out along its row: then white fades
   * in over the first patch, up to here (the middle of that patch). The first ray is the one coming in.
   */
  const entry = $derived(light.length && beams.some((b) => b.at === light[0].at && b.side === 1 && b.colours.length) ? light[0].at : undefined)

  /** One layer of the light: a band for each colour of a beam, side by side. */
  function bands(wide: number, white: boolean) {
    return beams.filter((b) => !b.colours.length === white).flatMap(({ at, side, colours }) => {
      const [x, y] = middle(at)
      const [dy, dx] = STEP[side]
      const hues = colours.length ? colours : (['white'] as const)
      const band = wide / hues.length
      // It reaches a little past the middle, so a bend has no notch in its corner.
      const [a, b] = [-wide / 2, pitch / 2 + (atEdge(at, STEP[side]) && !(at === entry && side === 1) ? FADE : 0)]
      return hues.map((c, k) => {
        const off = k * band - wide / 2
        const box = dx
          ? { x: x + Math.min(dx * a, dx * b), y: y + off, w: b - a, h: band }
          : { x: x + off, y: y + Math.min(dy * a, dy * b), w: band, h: b - a }
        return { key: `${at}-${side}-${c}`, hue: HUES[c], ...box }
      })
    })
  }
</script>

<!-- Under the flowers (Field lifts them over it), above the soil. -->
<svg aria-hidden="true" width={size} height={size} viewBox="{-FADE} {-FADE} {size} {size}" style="--fade: {FADE}px">
  <linearGradient id="sunlight-in">
    <stop offset="0" stop-color={HUES.white} stop-opacity="0" />
    <stop offset={pitch / 2 / (pitch / 2 + FADE)} stop-color={HUES.white} />
  </linearGradient>
  {#each LAYERS as layer (layer.wide)}
    {#each [true, false] as white (white)}
      <g opacity={white ? layer.white : layer.strength}>
        {#each bands(layer.wide, white) as s (s.key)}
          <rect x={s.x} y={s.y} width={s.w} height={s.h} fill={s.hue} />
        {/each}
        {#if white && entry !== undefined}
          {@const [x, y] = middle(entry)}
          <rect {x} y={y - layer.wide / 2} width={pitch / 2 + FADE} height={layer.wide} fill="url(#sunlight-in)" />
        {/if}
      </g>
    {/each}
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
</style>
