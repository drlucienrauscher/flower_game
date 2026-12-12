<script lang="ts">
  // Details for the bird feeder: its seed, what the bird will bring for it, the Call bird button, the
  // bag to fill it from, and the latest visitor.
  import PixelSprite from './PixelSprite.svelte'
  import { BIRD_SPRITE, ICONS } from './icons'
  import { farFamily, seedsPerVisit } from './feeder'
  import { family, familyOf } from './species'
  import { flowerValue, formatDuration, formatNumber, SEED_BAG_SIZE } from './economy'
  import { aSeed, callBird, feederFull, feederPreview, fillFeeder, setFeederWish, speciesName, takeFromFeeder, type Feeder } from './game'
  import { act, game } from './store.svelte'

  let {
    feeder,
    skillsOpen,
    onskills,
  }: {
    feeder: Feeder
    /** True while the feeder's skill menu is open over the field. */
    skillsOpen: boolean
    onskills: () => void
  } = $props()

  const full = $derived(feederFull(game))
  const visit = $derived(feeder.lastVisit)
  /** What the seeds in the feeder would bring, and what they are worth. */
  const preview = $derived(feederPreview(game))
  const eaten = $derived(feeder.seeds.map((x) => x.species))
  const far = $derived(farFamily(eaten))
  /** True when the seed it would bring is the next family's, not yet found: kept a mystery. */
  const mystery = $derived(!!eaten.length && !game.codex.includes(preview.brings))
  const count = $derived(seedsPerVisit(feeder.skills))
  const noRoom = $derived(game.seeds.length + count > SEED_BAG_SIZE)
  /** A Common seed, which won't bring the next family. */
  const farHint = $derived(!!eaten.length && !far)
  const resting = $derived(feeder.wait > 0)
</script>

<div class="head">
  <div class="portrait"><PixelSprite grid={ICONS.feeder} scale={4} /></div>
  <div>
    <h2>Bird feeder</h2>
    <div class="growth">{formatNumber(Math.floor(feeder.points))} seed points</div>
  </div>
</div>

<p class="hint">
  Put a seed in and call the bird: it eats the seed and leaves a seed of a flower in your codex one
  tier rarer of the same family, or any worth up to that seed (rarer flowers and rarer families are
  worth more). A seed that isn't Common brings a new family. With the feeder empty it brings a Common
  Daisy seed. Every seed eaten adds seed points for the feeder's skills.
</p>

<div class="slots">
  {#each [feeder.seeds[0]] as seed}
    <div class="slot" class:filled={!!seed}>
      {#if seed}
        <PixelSprite grid={ICONS.seed} scale={2} />
        <span><b>{family(familyOf(seed.species)).one}</b><small>{seed.label} · worth {formatNumber(flowerValue(seed.species))}</small></span>
        <button class="small" onclick={() => act((s) => takeFromFeeder(s, seed.id))} title="Take it back into the bag" aria-label="Take back">×</button>
      {:else}
        <span class="empty">empty</span>
      {/if}
    </div>
  {/each}
</div>

<p class="sub">
  <span>
    {#if eaten.length}Worth <b>{formatNumber(preview.worth)}</b>: the bird{:else}Empty: the bird{/if} will bring
    {#if mystery}<b>a seed from far away</b>{:else}<b>{count > 1 ? `${count} ${speciesName(preview.brings)} seeds` : aSeed(speciesName(preview.brings))}</b>{/if}.
  </span>
</p>
<div class="call">
  <button class="primary" disabled={resting || noRoom} onclick={() => act((s) => callBird(s))} title="The bird comes at once and leaves its seed in your bag">
    <PixelSprite grid={BIRD_SPRITE} scale={2} />Call bird
  </button>
  {#if resting}<span class="sub">The bird is resting: {formatDuration(feeder.wait)}</span>{/if}
</div>
{#if noRoom}
  <p class="sub warn">Your seed bag is too full: make room for {count > 1 ? `its ${count} seeds` : 'its seed'} first.</p>
{/if}
{#if eaten.length}
  {#if farHint}
    <p class="sub">A Common seed won't bring a new family: feed the bird a rarer one.</p>
  {/if}
  {#if feeder.wish && !preview.choices.includes(feeder.wish)}
    <p class="sub warn">You asked for {aSeed(speciesName(feeder.wish))}: that takes a seed worth {formatNumber(flowerValue(feeder.wish))}.</p>
  {/if}
{/if}
{#if feeder.wish}
  <p class="sub">
    <span>Asked for: <b>{speciesName(feeder.wish)}</b></span>
    <button class="small" onclick={() => act((s) => setFeederWish(s, null))} title="Let the bird bring the best seed it can">Any</button>
  </p>
{:else}
  <p class="sub hint">Ask the bird for a particular flower from its page in the codex.</p>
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
    <p class="hint">Your bag is empty. Call the bird for a daisy seed, or harvest seed heads.</p>
  {/if}
{/if}

{#if visit}
  <p class="sub">
    <PixelSprite grid={BIRD_SPRITE} scale={2} />The last bird left {#if visit.next}a seed from far away{:else if (visit.count ?? 1) > 1}{visit.count} {speciesName(visit.species)} seeds{:else}{aSeed(speciesName(visit.species))}{/if}.
  </p>
{/if}

<div class="actions">
  <button class="small" class:primary={skillsOpen} onclick={onskills} title="The feeder's skills, paid with seed points: quicker birds and more seeds">
    <PixelSprite grid={ICONS.sparkle} scale={2} />Skills
  </button>
</div>

<style>
  .call {
    display: flex;
    align-items: center;
    gap: calc(3 * var(--p));
    flex-wrap: wrap;
  }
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
