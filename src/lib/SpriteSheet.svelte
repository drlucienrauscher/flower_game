<script lang="ts">
  // Dev-only sheet of every flower variant; open the game with ?sprites to see it.
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { COLORS, PATTERNS, PETALS, SIZES } from './genetics'
</script>

<div class="sheet">
  <div class="row">
    {#each Object.values(ICONS) as icon}<PixelSprite grid={icon} scale={4} />{/each}
    {#each [0, 0.3, 0.7] as progress}<Flower pheno={{ color: 'red', petals: 'five', size: 'large', pattern: 'plain' }} {progress} />{/each}
  </div>
  <div class="row">
    <Flower pheno={{ color: 'red', petals: 'five', size: 'large', pattern: 'plain' }} scale={9} />
    <Flower pheno={{ color: 'blue', petals: 'eight', size: 'large', pattern: 'spotted' }} scale={9} />
    <Flower pheno={{ color: 'purple', petals: 'double', size: 'large', pattern: 'striped' }} scale={9} />
    <Flower pheno={{ color: 'white', petals: 'five', size: 'small', pattern: 'spotted' }} scale={9} />
    <Flower pheno={{ color: 'rainbow', petals: 'double', size: 'large', pattern: 'plain' }} scale={9} />
    <Flower pheno={{ color: 'rainbow', petals: 'five', size: 'large', pattern: 'plain' }} scale={9} />
  </div>
  {#each PETALS as petals}
    {#each SIZES as size}
      <div class="row">
        {#each COLORS as color}<Flower pheno={{ color, petals, size, pattern: 'plain' }} scale={3} />{/each}
        {#each PATTERNS.slice(1) as pattern}
          <Flower pheno={{ color: 'purple', petals, size, pattern }} scale={3} />
          <Flower pheno={{ color: 'rainbow', petals, size, pattern }} scale={3} />
        {/each}
      </div>
    {/each}
  {/each}
</div>

<style>
  .sheet {
    background: #6bb04a;
    padding: 12px;
  }
  .row {
    display: flex;
    gap: 6px;
    align-items: flex-end;
    margin-bottom: 8px;
  }
</style>
