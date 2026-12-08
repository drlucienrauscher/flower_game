<script lang="ts">
  // Pixel-art flower at its current growth stage.
  import PixelSprite from './PixelSprite.svelte'
  import { drawFlower, growthStage } from './flowerSprite'
  import type { Phenotype } from './genetics'

  let { pheno, progress = 1, scale = 4 }: { pheno: Phenotype; progress?: number; scale?: number } = $props()

  const grid = $derived(drawFlower(pheno, growthStage(progress)))
</script>

<PixelSprite {grid} {scale} />
