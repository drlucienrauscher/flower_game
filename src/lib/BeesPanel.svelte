<script lang="ts">
  // The hive's bees, opened from the top bar (or by clicking a bee on the field): their species,
  // what they can do, every bee (pick one to see and draw its path), and the gatherers.
  import PixelSprite from './PixelSprite.svelte'
  import { BEE_SPRITES, ICONS } from './icons'
  import { formatNumber } from './economy'
  import { basketSize, beeSpecies, gathererCarry, gathererLift, gathererRest, gathererSpeed, legSeconds, tendingSeconds } from './hives'
  import {
    beeHoneyPerMinute, beeTarget, hiveHoneyPerMinute, pathCells, pathMax, pathName,
    plotNectar, setBeeAsleep, speciesName, type Bee, type Hive,
  } from './game'
  import { act, game, pathDraft, pickedBee, startPath } from './store.svelte'

  let { hive, onclose }: { hive: Hive; onclose: () => void } = $props()

  const nectar = $derived(plotNectar(game))
  const rate = $derived(hiveHoneyPerMinute(game, hive, nectar))
  const kind = $derived(beeSpecies(hive))
  const awake = $derived(hive.bees.filter((b) => !b.asleep).length)
  /** The picked bee, if any. */
  const picked = $derived(pickedBee.hive === hive.at && pickedBee.k !== null ? pickedBee.k : null)
  /** Pollen a minute, readable at any size: one decimal below 10. */
  const perMin = (n: number) => (n > 0 && n < 10 ? n.toFixed(1) : formatNumber(Math.round(n)))

  function pick(k: number | null) {
    pickedBee.hive = k === null ? null : hive.at
    pickedBee.k = k
  }

  /** What a bee is up to, in a few words. */
  function doing(bee: Bee): string {
    if (bee.asleep) return 'Asleep in the hive'
    const to = beeTarget(hive, bee)
    const where = to === hive.at ? 'home' : `patch ${pathCells(hive, bee.path).indexOf(to) + 1} of its path`
    const n = bee.bag?.length ?? 0
    const load = bee.dust
      ? `dusted with ${bee.dust.rich ? 'rich ' : ''}${speciesName(bee.dust.species)} pollen, ${n} flower${n === 1 ? '' : 's'}' pollen in its basket`
      : n ? `${n} flower${n === 1 ? '' : 's'}' pollen in its basket` : 'carrying no pollen'
    return `Flying to ${where}, ${load}`
  }
</script>

<div class="panel details">
  <div class="head">
    <div class="portrait"><PixelSprite grid={BEE_SPRITES[kind.id]} scale={3} /></div>
    <div class="grow">
      <h2>Bees</h2>
      <div class="growth">{awake}/{hive.bees.length} awake · {perMin(rate)} pollen a minute</div>
    </div>
    <button class="small" onclick={onclose} title="Close (B)">Close</button>
  </div>

  <div class="block species">
    <div class="kind"><PixelSprite grid={BEE_SPRITES[kind.id]} scale={3} /><span><b>{kind.name}s</b><br /><small>{kind.about}</small></span></div>
    <dl class="stats">
      <div title="Patches a path takes (Longer paths)"><dt>Path</dt><dd>{pathMax(hive)} patch{pathMax(hive) === 1 ? '' : 'es'}</dd></div>
      <div title="Seconds from one patch to the next (Quick wings)"><dt>Leg</dt><dd>{legSeconds(hive).toFixed(1)}s</dd></div>
      <div title="Flowers' pollen a bee brings home at once (Baskets)"><dt>Basket</dt><dd>{basketSize(hive)}</dd></div>
      <div title="Seconds of growth a visit gives a growing flower (Tending)"><dt>Tending</dt><dd>{tendingSeconds(hive)}s</dd></div>
    </dl>
  </div>

  <ul class="bees">
    {#each hive.bees as bee, k (k)}
      <li>
        <button class="bee-name small" class:primary={picked === k} class:asleep={bee.asleep} onclick={() => pick(picked === k ? null : k)}>
          <PixelSprite grid={BEE_SPRITES[kind.id]} scale={2} />Bee {k + 1}
          <span class="carry">{bee.asleep ? 'asleep' : `${pathName(hive, bee.path)} · ${perMin(beeHoneyPerMinute(game, hive, bee, nectar))}/min`}</span>
        </button>
      </li>
    {/each}
  </ul>
  {#if picked !== null && hive.bees[picked]}
    {@const bee = hive.bees[picked]}
    {@const k = picked}
    <div class="block bee-detail">
      <span class="label">Bee {k + 1}</span>
      <p class="sub">{doing(bee)}.</p>
      <div class="steer">
        <button class="small" class:primary={pathDraft.hive === hive.at && pathDraft.k === k} onclick={() => startPath(hive.at, k)}>Draw path</button>
      </div>
      <button class="small" onclick={() => act((s) => setBeeAsleep(s, hive.at, k, !bee.asleep))}>
        {bee.asleep ? 'Wake it' : 'Put it to sleep'}
      </button>
    </div>
  {/if}

  {#if hive.gatherers?.length}
    <div class="block gatherers">
      <span class="label"><PixelSprite grid={ICONS.gatherer} scale={2} />{hive.gatherers.length} gatherer bee{hive.gatherers.length === 1 ? '' : 's'}</span>
      <dl class="stats">
        <div title="How fast a gatherer flies (Gatherer wings)"><dt>Speed</dt><dd>{gathererSpeed(hive)} patches/s</dd></div>
        <div title="Puffs a gatherer holds before it flies home (Gatherer baskets)"><dt>Holds</dt><dd>{gathererCarry(hive)} puff{gathererCarry(hive) === 1 ? '' : 's'}</dd></div>
        <div title="The heaviest pollen a gatherer carries at full speed (Strong legs); heavier halves its speed"><dt>Lifts</dt><dd>weight {gathererLift(hive)}</dd></div>
        <div title="How long a gatherer rests in the hive after bringing pollen home (Quick rest)"><dt>Rests</dt><dd>{gathererRest(hive)}s</dd></div>
      </dl>
    </div>
  {/if}
</div>

<style>
  .details {
    display: flex;
    flex-direction: column;
    gap: calc(2 * var(--p));
  }
  .grow {
    flex: 1;
  }
  .head {
    display: flex;
    align-items: center;
    gap: calc(3 * var(--p));
  }
  h2 {
    margin-bottom: 0;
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
  .steer {
    display: flex;
    flex-direction: column;
    gap: var(--p);
    margin: var(--p) 0;
  }
  .kind {
    display: flex;
    align-items: center;
    gap: calc(2 * var(--p));
    font-size: 0.85rem;
  }
  .kind small {
    color: var(--muted);
  }
  .block {
    display: flex;
    flex-direction: column;
    gap: var(--p);
  }
  .gatherers .label {
    display: flex;
    align-items: center;
    gap: var(--p);
  }
  .stats {
    display: flex;
    flex-wrap: wrap;
    gap: calc(2 * var(--p)) calc(4 * var(--p));
    margin: 0;
    padding: calc(2 * var(--p));
    background: var(--paper-shade);
  }
  .stats div {
    display: flex;
    flex-direction: column;
  }
  .stats dt {
    font-size: 0.7rem;
    color: var(--muted);
  }
  .stats dd {
    margin: 0;
    font-weight: bold;
    font-size: 0.85rem;
  }
  .label {
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--muted);
  }
  .sub {
    margin: 0;
    font-size: 0.85rem;
  }
  .bees {
    list-style: none;
    padding: var(--p);
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: var(--p);
  }
  .bee-name {
    width: calc(100% - 2 * var(--p));
    justify-content: flex-start;
  }
  .bee-name.asleep {
    opacity: 0.6;
  }
  .carry {
    margin-left: auto;
    color: var(--muted);
    font-size: 0.75rem;
  }
  .bee-detail {
    padding: calc(2 * var(--p));
    background: var(--paper-light);
    box-shadow: 0 0 0 var(--p) var(--paper-shade);
  }
</style>
