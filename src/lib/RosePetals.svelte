<script lang="ts">
  import { untrack } from 'svelte'
  // A rose's petals left, under it while it is wounded or fighting. Losing one shakes the rose and lets a
  // petal drift down; a bee's visit puts one back with a little glint.
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { allPetals, petalsLeft, type Flower } from './game'
  import { speciesSwatch } from './flowerSprite'
  import { sprite } from './pixel'

  let { flower, fighting }: { flower: Flower; fighting: boolean } = $props()

  const all = $derived(allPetals(flower))
  const left = $derived(petalsLeft(flower))
  const swatch = $derived(speciesSwatch(flower.species))
  const petal = $derived(sprite(['.pp', 'ppp', 'po.'], { p: swatch.base, o: swatch.outline }))

  /** Petals just lost or won back, shown for a moment. */
  let shown = $state<{ id: number; kind: 'lost' | 'healed' }[]>([])
  let last: { id: number; species: string; left: number } | undefined
  let nextId = 0
  $effect(() => {
    const now = { id: flower.id, species: flower.species, left }
    if (last && last.id === now.id && last.species === now.species && last.left !== now.left) {
      const one = { id: nextId++, kind: now.left < last.left ? ('lost' as const) : ('healed' as const) }
      untrack(() => shown.push(one))
      setTimeout(() => (shown = shown.filter((x) => x.id !== one.id)), 900)
    }
    last = now
  })
</script>

{#each shown as x (x.id)}
  <div class={x.kind} style="--turn: {x.id % 2 ? 1 : -1}" aria-hidden="true">
    <PixelSprite grid={x.kind === 'lost' ? petal : ICONS.glint} scale={3} />
  </div>
{/each}
{#if fighting || left < all}
  <div class="petals" title="{left} of {all} petals left" class:low={left <= 1}>
    {#each Array.from({ length: all }) as _, k (k)}
      <span class:gone={k >= left} style="--petal: {swatch.base}; --edge: {swatch.outline}"></span>
    {/each}
  </div>
{/if}

<style>
  .petals {
    position: absolute;
    bottom: 5px;
    left: 50%;
    z-index: 2;
    display: flex;
    gap: 2px;
    padding: 2px;
    transform: translateX(-50%);
    background: #2b1d14d0;
  }
  .petals span {
    width: 6px;
    height: 6px;
    background: var(--petal);
    box-shadow: inset -2px -2px 0 var(--edge);
  }
  .petals span.gone {
    background: #58463a;
    box-shadow: none;
  }
  .petals.low {
    animation: low 0.6s steps(2, end) infinite;
  }
  @keyframes low {
    50% {
      background: #a01828;
    }
  }
  .lost,
  .healed {
    position: absolute;
    z-index: 3;
    left: 50%;
    top: 26px;
    line-height: 0;
    pointer-events: none;
  }
  .lost {
    animation: drop 0.9s steps(9, end) forwards;
  }
  @keyframes drop {
    40% {
      transform: translate(calc(var(--turn) * 27px), 6px) rotate(90deg);
    }
    100% {
      transform: translate(calc(var(--turn) * 18px), 48px) rotate(180deg);
      opacity: 0;
    }
  }
  .healed {
    margin-left: -10px;
    animation: lift 0.9s steps(6, end) forwards;
  }
  @keyframes lift {
    to {
      transform: translateY(-24px);
      opacity: 0;
    }
  }
</style>
