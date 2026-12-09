<script lang="ts">
  // Pixel-art flower at its current growth stage.
  import PixelSprite from './PixelSprite.svelte'
  import { drawFlower, growthStage } from './flowerSprite'
  import type { SpeciesId } from './species'

  let { species, progress = 1, scale = 4 }: { species: SpeciesId; progress?: number; scale?: number } = $props()

  const grid = $derived(drawFlower(species, growthStage(progress)))
</script>

<PixelSprite {grid} {scale} />
