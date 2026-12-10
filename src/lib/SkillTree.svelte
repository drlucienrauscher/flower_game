<script lang="ts">
  // The skill tree menu: three branches of skills bought with skill points (one per codex entry).
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { BRANCHES, SKILLS, nextRankCost, prerequisiteMet, rankOf, skill, type Skill } from './skills'
  import { learnSkill, skillPoints } from './game'
  import { act, game } from './store.svelte'

  let { onclose }: { onclose: () => void } = $props()

  const points = $derived(skillPoints(game))

  function onkey(e: KeyboardEvent) {
    if (e.key === 'Escape') onclose()
  }

  function state(s: Skill): 'maxed' | 'locked' | 'ready' | 'short' {
    const cost = nextRankCost(game.skills, s.id)
    if (cost === null) return 'maxed'
    if (!prerequisiteMet(game.skills, s.id)) return 'locked'
    return points >= cost ? 'ready' : 'short'
  }
</script>

<svelte:window onkeydown={onkey} />

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="backdrop" onclick={onclose}>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="menu panel" role="dialog" aria-label="Skill tree" tabindex="-1" onclick={(e) => e.stopPropagation()}>
    <div class="top">
      <h2><PixelSprite grid={ICONS.sparkle} scale={3} />Gardener skills <small><b>{points}</b> skill point{points === 1 ? '' : 's'} to spend</small></h2>
      <button class="small" onclick={onclose} aria-label="Close skill tree">Close</button>
    </div>
    <p class="hint">Every new flower in your codex gives one skill point.</p>

    <div class="branches">
      {#each BRANCHES as branch (branch.id)}
        <section class="branch">
          <h3>{branch.name}</h3>
          {#each SKILLS.filter((s) => s.branch === branch.id) as s (s.id)}
            {@const rank = rankOf(game.skills, s.id)}
            {@const cost = nextRankCost(game.skills, s.id)}
            {@const st = state(s)}
            <div class="skill" class:learned={rank > 0} class:locked={st === 'locked'} class:child={!!s.requires}>
              <div class="name">
                <strong>{s.name}</strong>
                <span class="pips" aria-label="Rank {rank} of {s.maxRank}">
                  {#each Array(s.maxRank) as _, k (k)}<i class:on={k < rank}></i>{/each}
                </span>
              </div>
              <p>{s.effect}</p>
              {#if st === 'maxed'}
                <span class="maxed">Maxed</span>
              {:else if st === 'locked'}
                <span class="req">Needs {skill(s.requires!.id).name}</span>
              {:else}
                <button class="small" class:primary={st === 'ready'} disabled={st !== 'ready'} onclick={() => act((g) => learnSkill(g, s.id))}>
                  {rank ? 'Upgrade' : 'Learn'} · {cost} pt{cost === 1 ? '' : 's'}
                </button>
              {/if}
            </div>
          {/each}
        </section>
      {/each}
    </div>
  </div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 50;
    background: #1a120c99;
    display: flex;
    align-items: flex-start;
    justify-content: center;
    padding: calc(8 * var(--p)) calc(4 * var(--p));
  }
  .menu {
    width: min(820px, 100%);
    max-height: calc(100vh - 16 * var(--p));
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: calc(3 * var(--p));
  }
  .top {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .top h2 {
    margin: 0;
  }
  .top b {
    color: var(--accent);
  }
  .branches {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: calc(4 * var(--p));
  }
  .branch {
    display: flex;
    flex-direction: column;
    gap: calc(3 * var(--p));
  }
  .branch h3 {
    margin: 0;
    font-size: 1rem;
    border-bottom: var(--p) solid var(--paper-shade);
    padding-bottom: var(--p);
  }
  .skill {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--p);
    padding: calc(2 * var(--p)) calc(3 * var(--p));
    background: var(--paper-light);
    box-shadow: 0 0 0 var(--p) var(--paper-shade);
  }
  /* A skill that needs another one hangs below it, joined by a line. */
  .skill.child {
    margin-left: calc(4 * var(--p));
  }
  .skill.child::before {
    content: '';
    position: absolute;
    left: calc(-3 * var(--p));
    top: calc(-3 * var(--p));
    width: calc(2 * var(--p));
    height: calc(50% + 3 * var(--p));
    border-left: var(--p) solid var(--wood);
    border-bottom: var(--p) solid var(--wood);
  }
  .skill.learned {
    box-shadow: 0 0 0 var(--p) var(--leaf);
  }
  .skill.locked {
    opacity: 0.6;
  }
  .name {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: calc(2 * var(--p));
  }
  .skill p {
    margin: 0;
    font-size: 0.75rem;
    color: var(--muted);
  }
  .pips {
    display: flex;
    gap: 2px;
  }
  .pips i {
    width: 8px;
    height: 8px;
    background: var(--paper-shade);
    box-shadow: 0 0 0 1px var(--ink);
  }
  .pips i.on {
    background: var(--leaf);
  }
  .skill button {
    align-self: flex-start;
  }
  .maxed,
  .req {
    font-size: 0.75rem;
  }
  .maxed {
    color: var(--leaf-dark);
  }
  .req {
    color: var(--muted);
  }
</style>
