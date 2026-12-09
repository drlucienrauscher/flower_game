<script lang="ts">
  // Dev-only sheet of every species and growth stage; open the game with ?sprites to see it.
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { FAMILIES, speciesIn } from './species'
</script>

<div class="sheet">
  <div class="row">
    {#each Object.values(ICONS) as icon}<PixelSprite grid={icon} scale={4} />{/each}
  </div>
  {#each FAMILIES as f (f.id)}
    <div class="row">
      {#each speciesIn(f.id) as s (s.id)}<Flower species={s.id} scale={6} />{/each}
    </div>
    <div class="row">
      {#each speciesIn(f.id) as s (s.id)}
        {#each [0, 0.3, 0.7, 1] as progress}<Flower species={s.id} {progress} scale={2} />{/each}
      {/each}
    </div>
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
    flex-wrap: wrap;
  }
</style>
