<script lang="ts">
  // The selected hive: its bees' species (and evolving them, for pollen), and every bee. Honeycomb
  // opens the hive's tree over the field. Picking a bee shows its path on the field.
  import PixelSprite from './PixelSprite.svelte'
  import { BEE_SPRITES, ICONS } from './icons'
  import { formatDuration, formatNumber } from './economy'
  import { beeSpecies, gathererCarry, gathererLift, gathererRest, gathererSpeed, hiveRank, nextBeeSpecies } from './hives'
  import { HONEYCOMB } from './skillIcons'
  import { family, type FamilyId } from './species'
  import {
    beeHoneyPerMinute, beeTarget, hiveHoneyPerMinute, pathCells, pathName,
    plotNectar, setBeeAsleep, speciesName, type Bee, type Hive,
  } from './game'
  import { act, game, hiveView, pathDraft, pickedBee, startPath } from './store.svelte'

  let {
    hive,
    skillsOpen,
    onskills,
  }: {
    hive: Hive
    /** True while this hive's skill tree is open over the field. */
    skillsOpen: boolean
    onskills: () => void
  } = $props()

  /** Which tab of the hive panel shows: the hive itself, or its bees (shared with the field's arrows). */
  const view = hiveView

  const nectar = $derived(plotNectar(game))
  const rate = $derived(hiveHoneyPerMinute(game, hive, nectar))
  const kind = $derived(beeSpecies(hive))
  const next = $derived(nextBeeSpecies(hive))
  const awake = $derived(hive.bees.filter((b) => !b.asleep).length)
  /** The panel grows with the hive: the Skills tab from the start, Bees once it has a bee. */
  const hasBee = $derived(hive.bees.length > 0)
  /** The picked bee of this hive, if any. */
  const picked = $derived(pickedBee.hive === hive.at && pickedBee.k !== null ? pickedBee.k : null)
  /** Honey a minute, readable at any size: one decimal below 10. */
  const perMin = (n: number) => (n > 0 && n < 10 ? n.toFixed(1) : formatNumber(Math.round(n)))

  // A bee picked on the field opens the Bees tab.
  $effect(() => {
    if (picked !== null) view.tab = 'bees'
  })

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

<div class="head">
  <div class="portrait"><PixelSprite grid={ICONS.hive} scale={3} /></div>
  <div>
    <h2>The hive</h2>
    <div class="growth">{hasBee ? `${hive.bees.length} ${kind.name.toLowerCase()}${hive.bees.length === 1 ? '' : 's'}${hive.gatherers?.length ? ` · ${hive.gatherers.length} gatherer${hive.gatherers.length === 1 ? '' : 's'}` : ''} · ${perMin(rate)} pollen a minute` : 'No bees yet'}</div>
  </div>
</div>

<div class="tabs" role="tablist">
  <button class="small" role="tab" aria-selected={skillsOpen} class:primary={skillsOpen} onclick={onskills} title="The hive's honeycomb: its skills, bought with pollen">
    <PixelSprite grid={HONEYCOMB} scale={2} />Honeycomb
  </button>
  <button class="small" role="tab" aria-selected={!skillsOpen} class:primary={!skillsOpen} onclick={() => skillsOpen && onskills()}>
    <PixelSprite grid={BEE_SPRITES[kind.id]} scale={2} />Bees <small>{awake}/{hive.bees.length}</small>
  </button>
</div>

<div class="block species">
  <div class="kind"><PixelSprite grid={BEE_SPRITES[kind.id]} scale={3} /><span><b>{kind.name}s</b><br /><small>{kind.about}</small></span></div>
</div>

{#if hasBee}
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
{/if}

{#if hive.gatherers?.length}
  <!-- The gatherer bees: how many, and what each can do (Gatherer wings, baskets, Strong legs, Quick rest). -->
  <div class="block gatherers">
    <span class="label"><PixelSprite grid={ICONS.gatherer} scale={2} />{hive.gatherers.length} gatherer bee{hive.gatherers.length === 1 ? '' : 's'}</span>
    <dl class="stats">
      <div title="How fast a gatherer flies (Gatherer wings)"><dt>Speed</dt><dd>{gathererSpeed(hive)} patches/s</dd></div>
      <div title="Puffs a gatherer holds before it flies home (Gatherer baskets)"><dt>Holds</dt><dd>{gathererCarry(hive)} puff{gathererCarry(hive) === 1 ? '' : 's'}</dd></div>
      <div title="The heaviest pollen a gatherer can lift (Strong legs): rarer flowers' pollen is heavier"><dt>Lifts</dt><dd>weight {gathererLift(hive)}</dd></div>
      <div title="How long a gatherer rests in the hive after bringing pollen home (Quick rest)"><dt>Rests</dt><dd>{gathererRest(hive)}s</dd></div>
    </dl>
  </div>
{/if}


<style>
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
  .tabs {
    display: flex;
    flex-wrap: wrap;
    gap: var(--p);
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
