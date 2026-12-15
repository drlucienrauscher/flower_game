<script lang="ts">
  // The hive's bees, opened from the top bar (or by clicking a bee on the field): their species,
  // what they can do, every bee (pick one to see and draw its path), and the gatherers.
  import PixelSprite from './PixelSprite.svelte'
  import { BEE_SPRITES, GATHERER_SPRITES } from './icons'
  import { formatNumber } from './economy'
  import { basketSize, beeSpecies, gathererCarry, gathererRest, gathererSpeed, gathererSweep, legSeconds, spurtBoost, spurtSeconds, spurtText } from './hives'
  import {
    beeHoneyPerMinute, beeTarget, carriedPollen, recentPollen, tooHeavy, hiveHoneyPerMinute, pathCells, pathMax, pathName,
    plotNectar, setBeeAsleep, speciesName, type Bee, type Hive,
  } from './game'
  import { act, game, pathDraft, pickedBee, startPath } from './store.svelte'

  let { hive, onclose }: { hive: Hive; onclose: () => void } = $props()

  const nectar = $derived(plotNectar(game))
  const rate = $derived(hiveHoneyPerMinute(game, hive, nectar))
  const kind = $derived(beeSpecies(hive))
  const awake = $derived(hive.bees.filter((b) => !b.asleep).length)
  /** Pollen brought home in the last minute, by the path bees and by the gatherers. */
  const byBees = $derived(hive.bees.reduce((sum, b) => sum + recentPollen(game, b), 0))
  const byGatherers = $derived((hive.gatherers ?? []).reduce((sum, g) => sum + recentPollen(game, g), 0))
  const share = $derived(byBees + byGatherers > 0 ? (byBees / (byBees + byGatherers)) * 100 : 0)
  /** Drifting puffs the gatherers leave, as none of them can carry so much. */
  const heavy = $derived(game.puffs.filter((p) => tooHeavy(game, p)).length)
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
    const to = beeTarget(game, hive, bee)
    const where = to === hive.at ? 'home' : `patch ${pathCells(game, hive, bee.path).indexOf(to) + 1} of its path`
    return `Flying to ${where}${bee.dust ? `, dusted with ${bee.dust.rich ? 'rich ' : ''}${speciesName(bee.dust.species)} pollen` : ''}`
  }
</script>

<div class="panel details">
  <div class="head">
    <div class="portrait"><PixelSprite grid={BEE_SPRITES[kind.id]} scale={3} /></div>
    <div class="grow">
      <h2 title={kind.about}>{kind.name}s</h2>
      <div class="growth">{awake}/{hive.bees.length} workers awake · {perMin(rate)} pollen a minute</div>
    </div>
    <button class="small" onclick={onclose} title="Close (B)">Close</button>
  </div>

  {#if hive.gatherers?.length}
    <div class="block" title="Pollen brought home in the last 60 seconds">
      <span class="label">Last 60 seconds</span>
      <div class="versus">
        <span><PixelSprite grid={BEE_SPRITES[kind.id]} scale={2} />Workers <b>{perMin(byBees)}</b> <small>{Math.round(share)}%</small></span>
        <span><PixelSprite grid={GATHERER_SPRITES[kind.id].empty} scale={2} />Gatherers <b>{perMin(byGatherers)}</b> <small>{byBees + byGatherers > 0 ? 100 - Math.round(share) : 0}%</small></span>
      </div>
      <div class="split" class:none={byBees + byGatherers === 0}><span style="width: {share}%"></span></div>
    </div>
  {/if}

  <div class="block species">
    <span class="label"><PixelSprite grid={BEE_SPRITES[kind.id]} scale={2} />{hive.bees.length} worker bee{hive.bees.length === 1 ? '' : 's'}</span>
    <dl class="stats">
      <div title="Patches a path can take (Longer paths)"><dt>Path</dt><dd>{pathMax(hive)} patch{pathMax(hive) === 1 ? '' : 'es'}</dd></div>
      <div title="Seconds from one patch to the next (Quick wings)"><dt>Leg</dt><dd>{legSeconds(hive).toFixed(1)}s</dd></div>
      <div title="Flowers' pollen a bee brings home at once (Baskets)"><dt>Basket</dt><dd>{basketSize(hive)}</dd></div>
      <div title="Growth spurts a visit gives a growing flower (Tending bees)"><dt>Spurt</dt><dd>{spurtBoost(hive) ? spurtText(spurtBoost(hive)) : 'none'}</dd></div>
      {#if spurtBoost(hive)}
        <div title="Seconds a growth spurt lasts (Longer spurts)"><dt>Spurt lasts</dt><dd>{spurtSeconds(hive)}s</dd></div>
      {/if}
    </dl>
  </div>

  <ul class="bees">
    {#each hive.bees as bee, k (k)}
      <li>
        <button class="bee-name small" class:primary={picked === k} class:asleep={bee.asleep} onclick={() => pick(picked === k ? null : k)}>
          <PixelSprite grid={BEE_SPRITES[kind.id]} scale={2} />Bee {k + 1}
          <span class="carry">{bee.asleep ? 'asleep' : `${pathName(game, hive, bee.path)} · ${perMin(recentPollen(game, bee))}/min`}</span>
        </button>
      </li>
    {/each}
  </ul>
  {#if picked !== null && hive.bees[picked]}
    {@const bee = hive.bees[picked]}
    {@const k = picked}
    <div class="block bee-detail">
      <span class="label">Bee {k + 1}</span>
      <dl class="stats">
        <div title="Pollen in its basket, and from how many flowers (Baskets)">
          <dt>Carrying</dt><dd>{perMin(carriedPollen(hive, bee))}</dd><small>{bee.bag?.length ?? 0}/{basketSize(hive)} flowers</small>
        </div>
        <div title="Pollen it really brought home in the last 60 seconds"><dt>Last 60s</dt><dd>{perMin(recentPollen(game, bee))}</dd></div>
        <div title="Pollen a minute its path should bring, with the garden as it stands"><dt>Expected</dt><dd>{perMin(beeHoneyPerMinute(game, hive, bee, nectar))}/min</dd></div>
      </dl>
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
      <span class="label"><PixelSprite grid={GATHERER_SPRITES[kind.id].empty} scale={2} />{hive.gatherers.length} gatherer bee{hive.gatherers.length === 1 ? '' : 's'}</span>
      <dl class="stats">
        <div title="How fast a gatherer flies (Gatherer wings)"><dt>Speed</dt><dd>{gathererSpeed(hive)} patches/s</dd></div>
        <div title="Pollen a gatherer gathers before it flies home (Gatherer baskets)"><dt>Holds</dt><dd>{formatNumber(gathererCarry(hive))} pollen</dd></div>
        {#if gathererSweep(hive)}
          <div title="How far round its catch a gatherer sweeps up more pollen (Wide sweep)"><dt>Sweeps</dt><dd>{gathererSweep(hive)} patches</dd></div>
        {/if}
        <div title="Puffs drifting now that are worth more than a gatherer can carry (Gatherer baskets)"><dt>Too heavy</dt><dd class:warn={heavy > 0}>{heavy} puff{heavy === 1 ? '' : 's'}</dd></div>
        <div title="How long a gatherer rests in the hive after bringing pollen home (Quick rest)"><dt>Rests</dt><dd>{gathererRest(hive)}s</dd></div>
      </dl>
      <ul class="each">
        {#each hive.gatherers as g, k (k)}
          <li title="Pollen it carries now, and what it brought home in the last 60 seconds">
            <span>{k + 1}</span>
            <span>{perMin(carriedPollen(hive, g))}/{formatNumber(gathererCarry(hive))}</span>
            <span class="carry">{perMin(recentPollen(game, g))}/min</span>
          </li>
        {/each}
      </ul>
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
  .block {
    display: flex;
    flex-direction: column;
    gap: var(--p);
  }
  .species .label,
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
  .stats dd.warn {
    color: #b03020;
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
  .versus {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: var(--p) calc(3 * var(--p));
    font-size: 0.85rem;
  }
  .versus span {
    display: flex;
    align-items: center;
    gap: var(--p);
  }
  .versus small,
  .stats small {
    color: var(--muted);
  }
  .split {
    height: calc(3 * var(--p));
    margin: var(--p);
    background: var(--leaf);
    box-shadow: 0 0 0 var(--p) var(--ink);
  }
  .split span {
    display: block;
    height: 100%;
    background: var(--honey, #f6c430);
  }
  .split.none {
    background: var(--paper-shade);
  }
  .each {
    list-style: none;
    margin: 0;
    padding: 0 calc(2 * var(--p));
    font-size: 0.8rem;
    font-variant-numeric: tabular-nums;
  }
  .each li {
    display: flex;
    gap: calc(3 * var(--p));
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
