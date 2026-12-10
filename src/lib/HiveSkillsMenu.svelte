<script lang="ts">
  // A hive's own skill tree, opened over the field from the hive's Skills button.
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { formatNumber } from './economy'
  import { HIVE_BRANCHES, HIVE_SKILLS, hivePrerequisiteMet, hiveName, hiveRank, hiveSkill, nextHiveRankCost } from './hives'
  import { honeyCapacity, learnHiveSkill, type Hive } from './game'
  import { act, game } from './store.svelte'

  let { hive, onclose }: { hive: Hive; onclose: () => void } = $props()

  const number = $derived(game.hives.indexOf(hive) + 1)

  function onkey(e: KeyboardEvent) {
    if (e.key === 'Escape') onclose()
  }
</script>

<svelte:window onkeydown={onkey} />

<div class="menu panel" role="dialog" aria-label="Hive skills">
  <div class="top">
    <h2><PixelSprite grid={ICONS.hive} scale={2} />{hiveName(hive.skills)} <small>hive {number}</small></h2>
    <span class="honey"><PixelSprite grid={ICONS.honey} scale={2} /><b>{formatNumber(Math.floor(hive.honey))}</b>/{formatNumber(honeyCapacity(hive))}</span>
    <button class="small" onclick={onclose} aria-label="Close hive skills">Close</button>
  </div>
  <p class="hint">Paid with this hive's own honey.</p>
  <div class="branches">
    {#each HIVE_BRANCHES as branch (branch.id)}
      <div class="branch">
        <span class="branch-name">{branch.name}</span>
        {#each HIVE_SKILLS.filter((s) => s.branch === branch.id) as s (s.id)}
          {@const rank = hiveRank(hive.skills, s.id)}
          {@const cost = nextHiveRankCost(hive.skills, s.id)}
          {@const ready = hivePrerequisiteMet(hive.skills, s.id)}
          <button
            class="skill"
            class:learned={rank > 0}
            disabled={cost === null || !ready || hive.honey < cost}
            title={cost === null
              ? 'Fully learned'
              : !ready
                ? `Learn ${hiveSkill(s.requires!.id).name} first`
                : hive.honey < cost
                  ? `Needs ${formatNumber(cost)} honey in this hive`
                  : `Learn for ${formatNumber(cost)} honey`}
            onclick={() => act((st) => learnHiveSkill(st, hive.at, s.id))}
          >
            <span class="name">{s.name}{#if s.maxRank > 1}<small>{rank}/{s.maxRank}</small>{:else if rank}<small>✓</small>{/if}</span>
            <span class="effect">{s.effect}</span>
            {#if cost !== null}
              <span class="cost"><PixelSprite grid={ICONS.honey} scale={2} />{formatNumber(cost)}</span>
            {/if}
          </button>
        {/each}
      </div>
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
  .branches {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: calc(3 * var(--p));
  }
  .branch {
    display: flex;
    flex-direction: column;
    gap: var(--p);
  }
  .branch-name {
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--muted);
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
