<script lang="ts">
  // The bird feeder's menu, at the top of the side column while the feeder is selected: the bird and
  // its rest, the seed in the feeder and every seed it could bring, the bag to feed it from (with what
  // each seed would bring), what its skills add up to (they open over the garden), and how it works.
  import PixelSprite from './PixelSprite.svelte'
  import Flower from './Flower.svelte'
  import { BIRD_SPRITE, ICONS } from './icons'
  import {
    bagSizeWith, birdBrings, birdRestSeconds, farFamily, seedsPerVisit,
  } from './feeder'
  import { family, familyOf, species, type SpeciesId } from './species'
  import { flowerValue, formatDuration, formatNumber } from './economy'
  import {
    aSeed, bagSize, callBird, feederPreview, fillFeeder, setFeederWish, speciesName, takeFromFeeder, type Feeder,
  } from './game'
  import { act, game } from './store.svelte'

  let {
    feeder,
    skillsOpen,
    onskills,
    onclose,
  }: {
    feeder: Feeder
    /** True while the feeder's skill menu is open over the garden. */
    skillsOpen: boolean
    onskills: () => void
    onclose: () => void
  } = $props()

  const preview = $derived(feederPreview(game))
  const eaten = $derived(feeder.seeds.map((x) => x.species))
  const seed = $derived(feeder.seeds[0])
  const far = $derived(farFamily(eaten))
  /** The next family's seed, not yet found: kept a mystery (the Common Daisy is always named). */
  const isMystery = (id: SpeciesId) => id !== 'common-daisy' && !game.codex.includes(id)
  const count = $derived(seedsPerVisit(feeder.skills))
  const noRoom = $derived(game.seeds.length + count > bagSize(game))
  const resting = $derived(feeder.wait > 0)
  const visits = $derived(feeder.lastVisit?.n ?? 0)

  /** A seed's name for what the bird brings: a mystery while its flower isn't found. */
  const named = (id: SpeciesId, n = 1) => (isMystery(id) ? (n > 1 ? `${n} seeds from far away` : 'a seed from far away') : n > 1 ? `${n} ${speciesName(id)} seeds` : aSeed(speciesName(id)))

  function onkey(e: KeyboardEvent) {
    // Escape closes the skills window first (it listens too), then the menu.
    if (e.key === 'Escape' && !skillsOpen) onclose()
  }
</script>

<svelte:window onkeydown={onkey} />

<section class="panel feeder-menu" aria-label="Bird feeder">
  <div class="head">
    <div class="portrait"><PixelSprite grid={ICONS.feeder} scale={4} /></div>
    <div class="title">
      <h2>Bird feeder</h2>
      <div class="stats">
        <span title="Every seed the bird eats adds its worth; they pay for the feeder's skills"><PixelSprite grid={ICONS.seed} scale={2} /><b>{formatNumber(Math.floor(feeder.points))}</b> seed points</span>
        <span title="Times the bird has come">{visits} visit{visits === 1 ? '' : 's'}</span>
      </div>
    </div>
    <button class="small" onclick={onclose} aria-label="Close the feeder">Close</button>
  </div>

  <div class="block call-block">
    <div class="slot" class:filled={!!seed}>
      {#if seed}
        <span class="flower"><Flower species={seed.species} scale={1} /></span>
        <span class="what"><b>{speciesName(seed.species)}</b><small>{family(familyOf(seed.species)).one} · tier {species(seed.species).tier} · worth {formatNumber(flowerValue(seed.species))}</small></span>
        <button class="small" onclick={() => act((s) => takeFromFeeder(s, seed.id))} title="Take it back into the bag">Take back</button>
      {:else}
        <span class="what empty">The feeder is empty: the bird will bring a Common Daisy seed.</span>
      {/if}
    </div>
    <div class="call">
      <button class="primary big" disabled={resting || noRoom} onclick={() => act((s) => callBird(s))} title="The bird comes at once and leaves its seed in your bag">
        <PixelSprite grid={BIRD_SPRITE} scale={3} />Call bird
      </button>
      <span class="sub">
        {#if resting}The bird is resting: <b>{formatDuration(feeder.wait)}</b>
        {:else}It brings <b>{named(preview.brings, count)}</b>.{/if}
      </span>
    </div>
    {#if noRoom}
      <p class="sub warn">Your seed bag is full: make room for {count > 1 ? `its ${count} seeds` : 'its seed'} first.</p>
    {/if}
  </div>

  {#if eaten.length}
    <div class="block">
      <h3>What this seed can bring</h3>
      <p class="hint">
        Flowers you have found one tier rarer, or worth up to {formatNumber(preview.worth)}{#if far}, and a new family's seed from far away{/if}.
        Click one to ask the bird for it.
      </p>
      <div class="choices">
        {#each preview.choices as id (id)}
          {@const mystery = isMystery(id)}
          <button
            class="small choice"
            class:primary={feeder.wish === id}
            class:brings={preview.brings === id}
            disabled={mystery}
            title={mystery ? 'A new family: it stays a mystery until it blooms' : feeder.wish === id ? 'Asked for' : `Ask the bird for ${aSeed(speciesName(id))}`}
            onclick={() => act((s) => setFeederWish(s, id))}
          >
            {#if mystery}<PixelSprite grid={ICONS.seed} scale={2} />?{:else}<span class="flower"><Flower species={id} scale={1} /></span>{speciesName(id)}{/if}
            <small>{formatNumber(flowerValue(id))}</small>
          </button>
        {/each}
      </div>
      {#if !far && species(eaten[0]).tier === 1}
        <p class="sub">A Common seed won't bring a new family: feed the bird a rarer one.</p>
      {/if}
    </div>
  {/if}

  <div class="block">
    {#if feeder.wish}
      <p class="sub">
        <span>Asked for: <b>{speciesName(feeder.wish)}</b>{#if eaten.length && !preview.choices.includes(feeder.wish)} <span class="warn">(this seed can't bring it)</span>{/if}</span>
        <button class="small" onclick={() => act((s) => setFeederWish(s, null))} title="Let the bird bring the best seed it can">Any</button>
      </p>
    {:else}
      <p class="sub hint">The bird brings the best seed it can. Ask for a particular flower here or from its page in the codex.</p>
    {/if}
  </div>

  {#if !seed}
    <div class="block">
      <h3>Feed it from your bag <small>({game.seeds.length}/{bagSize(game)})</small></h3>
      {#if game.seeds.length}
        <div class="bag">
          {#each game.seeds as s (s.id)}
            {@const brings = birdBrings(game.codex, [s.species], feeder.wish)}
            <button class="small" onclick={() => act((st) => fillFeeder(st, s.id))} title="Put this seed in the feeder">
              <span class="flower"><Flower species={s.species} scale={1} /></span>
              <span class="what"><b>{speciesName(s.species)}</b><small>worth {formatNumber(flowerValue(s.species))}</small></span>
              <span class="arrow">→ {isMystery(brings) ? 'far away' : speciesName(brings)}</span>
            </button>
          {/each}
        </div>
      {:else}
        <p class="hint">Your bag is empty. Call the bird for a daisy seed, or harvest seed heads.</p>
      {/if}
    </div>
  {/if}

  <div class="block">
    <h3>Skills <small>paid with seed points</small></h3>
    <div class="skills-row">
      <span class="sub hint">Rests {formatDuration(birdRestSeconds(feeder.skills))} · leaves {count} seed{count === 1 ? '' : 's'} a visit · bag holds {bagSizeWith(feeder.skills)}</span>
      <button class="small" class:primary={skillsOpen} onclick={onskills} title="The feeder's skills, paid with seed points: a quicker bird, more seeds and a bigger bag">
        <PixelSprite grid={ICONS.sparkle} scale={2} />Skills
      </button>
    </div>
  </div>

  {#if feeder.lastVisit}
    {@const v = feeder.lastVisit}
    <p class="sub"><PixelSprite grid={BIRD_SPRITE} scale={2} />The last bird left {named(v.species, v.count ?? 1)}.</p>
  {/if}

  <details>
    <summary>How the feeder works</summary>
    <p class="hint">
      Put one seed in and call the bird. It comes at once, eats the seed and leaves a seed of a flower in your codex: one
      tier rarer of the same family, or any flower worth up to the seed (rarer flowers and rarer families are worth more).
      A seed that isn't Common brings the next family's first seed from far away. With the feeder empty it brings a Common
      Daisy seed. Then it rests a while. Every seed it eats adds its worth in seed points, which pay for the skills above.
    </p>
  </details>
</section>

<style>
  .feeder-menu {
    display: flex;
    flex-direction: column;
    gap: calc(3 * var(--p));
  }
  .head {
    display: flex;
    align-items: center;
    gap: calc(3 * var(--p));
  }
  .title {
    flex: 1;
  }
  h2 {
    margin: 0;
  }
  h3 {
    margin: 0 0 var(--p);
    font-size: 0.9rem;
  }
  h3 small {
    font-weight: normal;
    color: var(--muted);
    font-size: 0.7rem;
  }
  .stats {
    display: flex;
    flex-wrap: wrap;
    gap: calc(3 * var(--p));
    font-size: 0.75rem;
    color: var(--muted);
  }
  .stats span {
    display: inline-flex;
    align-items: center;
    gap: var(--p);
  }
  .portrait {
    background: var(--paper-light);
    box-shadow: 0 0 0 var(--p) var(--paper-shade);
    padding: var(--p);
  }
  .block {
    display: flex;
    flex-direction: column;
    gap: calc(2 * var(--p));
  }
  .slot {
    display: flex;
    align-items: center;
    gap: calc(2 * var(--p));
    min-height: 40px;
    padding: var(--p) calc(2 * var(--p));
    background: var(--paper-shade);
    font-size: 0.8rem;
  }
  .slot.filled {
    background: var(--paper-light);
    box-shadow: 0 0 0 var(--p) var(--paper-shade);
  }
  .what {
    flex: 1;
    display: flex;
    flex-direction: column;
    text-align: left;
  }
  .what small {
    font-size: 0.65rem;
    color: var(--muted);
  }
  .empty {
    color: var(--muted);
    font-style: italic;
  }
  .flower {
    display: inline-flex;
    width: 20px;
    justify-content: center;
  }
  .call {
    display: flex;
    align-items: center;
    gap: calc(3 * var(--p));
    flex-wrap: wrap;
  }
  .big {
    font-size: 1rem;
    gap: calc(2 * var(--p));
  }
  .choices {
    display: flex;
    flex-wrap: wrap;
    gap: var(--p);
  }
  .choice {
    gap: var(--p);
  }
  .choice small {
    color: var(--muted);
    font-size: 0.65rem;
  }
  .choice.brings:not(.primary) {
    outline: var(--p) solid var(--leaf-dark);
  }
  .bag {
    display: flex;
    flex-direction: column;
    gap: var(--p);
    max-height: 220px;
    overflow-y: auto;
    padding: var(--p);
  }
  .bag button {
    justify-content: flex-start;
    gap: calc(2 * var(--p));
    font-size: 0.75rem;
  }
  .arrow {
    font-size: 0.7rem;
    color: var(--muted);
    white-space: nowrap;
  }
  .skills-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: calc(2 * var(--p));
  }
  .sub {
    margin: 0;
    font-size: 0.85rem;
    display: flex;
    align-items: center;
    gap: var(--p);
    flex-wrap: wrap;
  }
  .hint {
    margin: 0;
  }
  .warn {
    color: var(--bad);
  }
  details summary {
    cursor: pointer;
    font-size: 0.85rem;
  }
</style>
