<script lang="ts">
  // Procedurally draws a flower from its phenotype, at any growth stage.
  import type { Color, Phenotype } from './genetics'

  let { pheno, progress = 1, size = 96 }: { pheno: Phenotype; progress?: number; size?: number } = $props()

  const FILL: Record<Color, string> = {
    white: '#f6f3ea', red: '#e0453c', yellow: '#f5c63a', blue: '#4f7fdc',
    orange: '#f08c33', purple: '#a056c8', teal: '#2fb4a4', violet: '#7b46f0', midnight: '#2c2463',
  }
  const ACCENT: Record<Color, string> = {
    white: '#c9c1ad', red: '#9e231d', yellow: '#c48a10', blue: '#2a4f9e',
    orange: '#b2581a', purple: '#6b2f8f', teal: '#1b7a6f', violet: '#4a22a8', midnight: '#9a8cff',
  }
  const HEAD_SCALE = { small: 0.72, medium: 0.88, large: 1.05 }
  const CX = 50
  const CY = 44

  const sprouting = $derived(progress < 0.3)
  const stemTop = $derived(sprouting ? 118 - (progress / 0.3) * 50 : CY)
  const headScale = $derived(sprouting ? 0 : HEAD_SCALE[pheno.size] * (0.35 + 0.65 * ((progress - 0.3) / 0.7)))
  const fill = $derived(FILL[pheno.color])
  const accent = $derived(ACCENT[pheno.color])

  interface Ring { count: number; rx: number; ry: number; offset: number; opacity: number }
  const rings = $derived<Ring[]>(
    pheno.petals === 'double'
      ? [
          { count: 10, rx: 7, ry: 18, offset: 0, opacity: 1 },
          { count: 7, rx: 6, ry: 12, offset: 18, opacity: 0.92 },
        ]
      : pheno.petals === 'eight'
        ? [{ count: 8, rx: 6.5, ry: 17, offset: 0, opacity: 1 }]
        : [{ count: 5, rx: 10, ry: 17, offset: 0, opacity: 1 }],
  )
  const centerFill = $derived(pheno.color === 'yellow' || pheno.color === 'orange' ? '#7a4a22' : '#f3b93b')
</script>

<svg viewBox="0 0 100 120" width={size} height={size * 1.2} aria-hidden="true">
  <path d="M{CX} 120 Q{CX - 4} {(120 + stemTop) / 2} {CX} {stemTop}" stroke="#4f8a3c" stroke-width="3" fill="none" stroke-linecap="round" />
  {#if progress > 0.08}
    {@const leaf = Math.min(1, progress / 0.4)}
    <ellipse cx={CX - 9 * leaf} cy="100" rx={9 * leaf} ry={4 * leaf} fill="#6aa84f" transform="rotate(-25 {CX} 100)" />
    <ellipse cx={CX + 9 * leaf} cy="94" rx={8 * leaf} ry={3.5 * leaf} fill="#5c9a43" transform="rotate(25 {CX} 94)" />
  {/if}

  {#if !sprouting}
    <g transform="translate({CX} {CY}) scale({headScale}) translate({-CX} {-CY})">
      {#each rings as ring}
        {#each Array.from({ length: ring.count }, (_, i) => (i * 360) / ring.count + ring.offset) as angle}
          <g transform="rotate({angle} {CX} {CY})" opacity={ring.opacity}>
            <ellipse cx={CX} cy={CY - ring.ry} rx={ring.rx} ry={ring.ry} fill={fill} stroke={accent} stroke-width="0.8" />
            {#if pheno.pattern === 'spotted'}
              <circle cx={CX} cy={CY - ring.ry * 1.35} r={ring.rx * 0.28} fill={accent} />
              <circle cx={CX} cy={CY - ring.ry * 0.85} r={ring.rx * 0.2} fill={accent} />
            {:else if pheno.pattern === 'striped'}
              <line x1={CX} y1={CY - 5} x2={CX} y2={CY - ring.ry * 1.8} stroke={accent} stroke-width="1.8" stroke-linecap="round" />
            {/if}
          </g>
        {/each}
      {/each}
      <circle cx={CX} cy={CY} r="7" fill={centerFill} stroke="#00000022" />
    </g>
  {/if}
</svg>
