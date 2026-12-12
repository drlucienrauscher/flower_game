<script lang="ts">
  // The bird feeder's skill tree, opened over the garden from the Skills button in the feeder's menu. Paid with seed points.
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { formatNumber } from './economy'
  import { FEEDER_SKILLS, feederPrerequisiteMet, feederRank, feederSkill, nextFeederRankCost } from './feeder'
  import { learnFeederSkill, type Feeder } from './game'
  import { act, game } from './store.svelte'

  let { feeder, onclose }: { feeder: Feeder; onclose: () => void } = $props()

  function onkey(e: KeyboardEvent) {
    if (e.key === 'Escape') onclose()
  }
</script>

<svelte:window onkeydown={onkey} />

<div class="menu panel" role="dialog" aria-label="Bird feeder skills">
  <div class="top">
    <h2><PixelSprite grid={ICONS.feeder} scale={2} />Bird feeder <small>skills</small></h2>
    <span class="honey"><PixelSprite grid={ICONS.seed} scale={2} /><b>{formatNumber(Math.floor(feeder.points))}</b> seed points</span>
    <button class="small" onclick={onclose} aria-label="Close feeder skills">Close</button>
  </div>
  <p class="hint">Paid with seed points: every seed a bird eats at the feeder adds its worth.</p>
  <div class="branch">
    {#each FEEDER_SKILLS as s (s.id)}
      {@const rank = feederRank(feeder.skills, s.id)}
      {@const cost = nextFeederRankCost(feeder.skills, s.id)}
      {@const ready = feederPrerequisiteMet(feeder.skills, s.id)}
      <button
        class="skill"
        class:learned={rank > 0}
        disabled={cost === null || !ready || feeder.points < cost}
        title={cost === null
          ? 'Fully learned'
          : !ready
            ? `Learn ${feederSkill(s.requires!.id).name} first`
            : feeder.points < cost
              ? `Costs ${formatNumber(cost)} seed points`
              : `Learn for ${formatNumber(cost)} seed points`}
        onclick={() => act((st) => learnFeederSkill(st, s.id))}
      >
        <span class="name">{s.name}{#if s.maxRank > 1}<small>{rank}/{s.maxRank}</small>{:else if rank}<small>✓</small>{/if}</span>
        <span class="effect">{s.effect}</span>
        {#if cost !== null}
          <span class="cost"><PixelSprite grid={ICONS.seed} scale={2} />{formatNumber(cost)}</span>
        {/if}
      </button>
    {/each}
  </div>
</div>

<style>
  .menu {
    position: absolute;
    inset: calc(4 * var(--p));
    z-index: 10;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: calc(2 * var(--p));
  }
  .top {
    display: flex;
    align-items: center;
    gap: calc(3 * var(--p));
  }
  .top h2 {
    margin: 0;
    flex: 1;
    display: flex;
    align-items: center;
    gap: var(--p);
  }
  .top h2 small {
    font-weight: normal;
    color: var(--muted);
    font-size: 0.75rem;
  }
  .honey {
    display: inline-flex;
    align-items: center;
    gap: var(--p);
    font-size: 0.85rem;
    font-variant-numeric: tabular-nums;
  }
  .hint {
    margin: 0;
  }
  .branch {
    display: flex;
    flex-direction: column;
    gap: var(--p);
  }
  .skill {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: 2px calc(2 * var(--p));
    text-align: left;
    padding: calc(2 * var(--p));
  }
  .skill.learned {
    outline: var(--p) solid var(--leaf-dark);
  }
  .skill .name {
    font-size: 0.85rem;
  }
  .skill .name small {
    margin-left: var(--p);
    color: var(--muted);
  }
  .skill .effect {
    grid-column: 1;
    font-size: 0.7rem;
    color: var(--muted);
  }
  .skill .cost {
    grid-column: 2;
    grid-row: 1 / span 2;
    display: inline-flex;
    align-items: center;
    gap: var(--p);
    font-size: 0.8rem;
  }
</style>
