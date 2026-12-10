<script lang="ts">
  // Details for the bird feeder: its seeds, the bag to fill it from, and the latest visitor.
  import PixelSprite from './PixelSprite.svelte'
  import { BIRD_SPRITES, ICONS } from './icons'
  import { FEEDER_SIZE, bird, birdFor } from './birds'
  import { nextFlowerChance } from './feeder'
  import { family, familyOf } from './species'
  import { formatDuration } from './economy'
  import { feederFull, feederSpots, fillFeeder, speciesName, takeFromFeeder, type Feeder } from './game'
  import { act, game } from './store.svelte'

  let {
    feeder,
    moving,
    onmove,
    skillsOpen,
    onskills,
  }: {
    feeder: Feeder
    moving: boolean
    onmove: () => void
    /** True while the feeder's skill menu is open over the field. */
    skillsOpen: boolean
    onskills: () => void
  } = $props()

  const full = $derived(feederFull(game))
  const spots = $derived(feederSpots(game).length)
  const visit = $derived(feeder.lastVisit)
  /** The bird the seeds in the feeder call, and its chance of bringing the next flower. */
  const visitor = $derived(birdFor(feeder.seeds.map((x) => familyOf(x.species))))
  const chance = $derived(nextFlowerChance(visitor, feeder.seeds.map((x) => x.species), feeder.skills))
</script>

<div class="head">
  <div class="portrait"><PixelSprite grid={ICONS.feeder} scale={4} /></div>
  <div>
    <h2>Bird feeder</h2>
    <div class="growth">{feeder.seeds.length}/{FEEDER_SIZE} seeds</div>
  </div>
</div>

<p class="hint">
  Fill it with {FEEDER_SIZE} seeds and a bird comes. Which bird depends on the mix of seed families. It eats the
  seeds and drops one of its own into an empty patch beside the feeder (outlined). The rarer the seeds you feed,
  the likelier it brings the next kind of flower.
</p>

<div class="slots">
  {#each Array.from({ length: FEEDER_SIZE }) as _, k (k)}
    {@const seed = feeder.seeds[k]}
    <div class="slot" class:filled={!!seed}>
      {#if seed}
        <PixelSprite grid={ICONS.seed} scale={2} />
        <span><b>{family(familyOf(seed.species)).one}</b><small>{seed.label}</small></span>
        <button class="small" onclick={() => act((s) => takeFromFeeder(s, seed.id))} title="Take it back into the bag" aria-label="Take back">×</button>
      {:else}
        <span class="empty">empty</span>
      {/if}
    </div>
  {/each}
</div>

{#if full}
  <p class="sub"><PixelSprite grid={ICONS.feeder} scale={2} />A bird comes in {formatDuration(feeder.wait)}.</p>
  {#if visitor.otherwise}
    <p class="sub">Chance it brings something new: <b>{Math.round(chance * 100)}%</b></p>
  {/if}
{/if}
{#if !spots}
  <p class="sub warn">No empty cleared patch beside it: a bird's seed goes into your bag instead.</p>
{/if}

{#if !full}
  <h3>Add from your bag</h3>
  {#if game.seeds.length}
    <div class="bag">
      {#each game.seeds as seed (seed.id)}
        <button class="small" onclick={() => act((s) => fillFeeder(s, seed.id))} title="Put this seed in the feeder">
          <PixelSprite grid={ICONS.seed} scale={2} />{family(familyOf(seed.species)).one}<small>{seed.label}</small>
        </button>
      {/each}
    </div>
  {:else}
    <p class="hint">Your bag is empty. Harvest seed heads for seeds.</p>
  {/if}
{/if}

{#if visit}
  <p class="sub">
    <PixelSprite grid={BIRD_SPRITES[visit.bird]} scale={2} />Last visitor: {bird(visit.bird).name}{#if game.codex.includes(visit.species)}, who left a {speciesName(visit.species)} seed{/if}{#if visit.next} from far away{/if}.
  </p>
{/if}

<div class="actions">
  <button class="small" class:primary={moving} onclick={onmove} title="Move the feeder to another empty patch">
    {moving ? 'Cancel move' : 'Move'}
  </button>
  <button class="small" class:primary={skillsOpen} onclick={onskills} title="The feeder's skills, paid with coins: rarer seeds and quicker birds">
    <PixelSprite grid={ICONS.sparkle} scale={2} />Skills
  </button>
</div>

<style>
  .head {
    display: flex;
    align-items: center;
    gap: calc(3 * var(--p));
  }
  h2 {
    margin-bottom: 0;
  }
  h3 {
    margin: 0;
    font-size: 0.9rem;
  }
  .portrait {
    background: var(--paper-light);
    box-shadow: 0 0 0 var(--p) var(--paper-shade);
    padding: var(--p);
  }
  .growth {
    font-size: 0.85rem;
    color: var(--muted);
  }
  .slots {
    display: flex;
    flex-direction: column;
    gap: var(--p);
  }
  .slot {
    display: flex;
    align-items: center;
    gap: calc(2 * var(--p));
    min-height: 34px;
    padding: var(--p) calc(2 * var(--p));
    background: var(--paper-shade);
    font-size: 0.8rem;
  }
  .slot.filled {
    background: var(--paper-light);
    box-shadow: 0 0 0 var(--p) var(--paper-shade);
  }
  .slot span {
    flex: 1;
    display: flex;
    flex-direction: column;
  }
  .slot small,
  .bag small {
    font-size: 0.65rem;
    color: var(--muted);
  }
  .slot .empty {
    color: var(--muted);
    font-style: italic;
  }
  .bag {
    display: flex;
    flex-direction: column;
    gap: var(--p);
  }
  .bag button {
    justify-content: flex-start;
    gap: var(--p);
  }
  .bag small {
    margin-left: auto;
  }
  .sub {
    margin: 0;
    font-size: 0.85rem;
    display: flex;
    align-items: center;
    gap: var(--p);
  }
  .warn {
    color: var(--bad);
  }
  .actions {
    display: flex;
    gap: var(--p);
  }
</style>
