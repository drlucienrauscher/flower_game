<script lang="ts">
  // The selected hive: its bees' species and honey, foraging, and two tabs: Skills opens the tree
  // over the field, Bees lists every bee here. Picking a bee shows its path on the field.
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { formatDuration, formatNumber } from './economy'
  import { beeSpecies, combMult, forageFamilies, hiveName, nextBeeSpecies, pointCost } from './hives'
  import { family, type FamilyId } from './species'
  import {
    beeHoneyPerMinute, beeTarget, evolveHive, freePoints, hiveHoneyPerMinute, hivePaths, pathDirections,
    plotNectar, setBeeAsleep, setBeePath, setForage, speciesName, wildSeeds, type Bee, type Hive,
  } from './game'
  import { act, game, pickedBee } from './store.svelte'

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

  /** Which tab of the hive panel shows: the hive itself, or its bees. */
  let tab = $state<'hive' | 'bees'>('hive')

  const paths = $derived(hivePaths(hive))
  const ways = $derived(pathDirections(hive))
  const nectar = $derived(plotNectar(game))
  const rate = $derived(hiveHoneyPerMinute(game, hive, nectar))
  const kind = $derived(beeSpecies(hive))
  const next = $derived(nextBeeSpecies(hive))
  const free = $derived(freePoints(hive))
  const awake = $derived(hive.bees.filter((b) => !b.asleep).length)
  /** The picked bee of this hive, if any. */
  const picked = $derived(pickedBee.hive === hive.at && pickedBee.k !== null ? pickedBee.k : null)
  /** Honey a minute, readable at any size: one decimal below 10. */
  const perMin = (n: number) => (n > 0 && n < 10 ? n.toFixed(1) : formatNumber(Math.round(n)))

  // A bee picked on the field opens the Bees tab.
  $effect(() => {
    if (picked !== null) tab = 'bees'
  })

  function pick(k: number | null) {
    pickedBee.hive = k === null ? null : hive.at
    pickedBee.k = k
  }

  /** What a bee is up to, in a few words. */
  function doing(bee: Bee): string {
    if (bee.asleep) return 'Asleep in the hive'
    const to = beeTarget(hive, bee)
    const where = to === hive.at ? 'home' : `patch ${paths[bee.path % paths.length].indexOf(to) + 1} of its path`
    const load = bee.carry ? `carrying ${bee.rich ? 'rich ' : ''}${speciesName(bee.carry)} pollen` : 'carrying no pollen'
    return `Flying to ${where}, ${load}`
  }

  function forageLabel(f: FamilyId): string {
    return `${family(f).name} (${wildSeeds(f).map(speciesName).join(', ')})`
  }
</script>

<div class="head">
  <div class="portrait"><PixelSprite grid={ICONS.hive} scale={4} /></div>
  <div>
    <h2>{hiveName(hive)}</h2>
    <div class="growth">{kind.name}s · in the middle for good</div>
  </div>
</div>

<div class="tabs" role="tablist">
  <button class="small" role="tab" aria-selected={tab === 'hive'} class:primary={tab === 'hive'} onclick={() => (tab = 'hive')}>
    <PixelSprite grid={ICONS.hive} scale={2} />Hive
  </button>
  <button class="small" role="tab" aria-selected={skillsOpen} class:primary={skillsOpen} onclick={onskills} title="The hive's skill tree, opened over the field">
    <PixelSprite grid={ICONS.sparkle} scale={2} />Skills{#if free > 0}<span class="badge">{free}</span>{/if}
  </button>
  <button class="small" role="tab" aria-selected={tab === 'bees'} class:primary={tab === 'bees'} onclick={() => (tab = 'bees')}>
    <PixelSprite grid={ICONS.bee} scale={2} />Bees <small>{awake}/{hive.bees.length}</small>
  </button>
</div>

{#if tab === 'hive'}
  <div class="honey">
    <PixelSprite grid={ICONS.honey} scale={3} />
    <span><b>{perMin(rate)}</b> honey a minute into your jar{#if combMult(hive) > 1} (×{formatNumber(combMult(hive))} from its comb and bees){/if}</span>
  </div>
  <p class="sub hint">
    {rate > 0
      ? 'From the flowers in bloom on its bees\' paths, as the garden stands. A bee that pollinates on its way home brings nothing that trip.'
      : 'No flower in bloom on its awake bees\' paths, so it makes no honey. Plant flowers where its bees fly.'}
  </p>

  <div class="block">
    <span class="label">Skill points</span>
    <p class="sub">
      {free} free · {hive.points} bought · next costs {formatNumber(pointCost(hive.points))} honey
    </p>
  </div>

  <div class="block">
    <span class="label">Bees</span>
    <p class="sub"><b>{kind.name}</b>: {kind.about}</p>
    {#if next}
      {@const share = Math.min(1, hive.made / next.needs)}
      <div class="bar" title="Honey your bees have brought home in all"><span style="width: {share * 100}%"></span></div>
      <p class="sub hint">{formatNumber(Math.floor(hive.made))} of {formatNumber(next.needs)} honey brought home to evolve into {next.name}s. {next.about}</p>
      <button class="small" class:primary={share >= 1} disabled={share < 1} onclick={() => act((s) => evolveHive(s, hive.at))}>Evolve into {next.name}s</button>
    {:else}
      <p class="sub hint">The last bees there are.</p>
    {/if}
  </div>

  <div class="block">
    <span class="label">Foraging</span>
    <select
      class="way"
      aria-label="What wild seeds the bees bring"
      value={hive.forage.family ?? ''}
      onchange={(e) => { const v = e.currentTarget.value; act((s) => setForage(s, hive.at, v ? (v as FamilyId) : null)) }}
    >
      {#each forageFamilies(hive.skills) as f (f)}<option value={f}>{forageLabel(f)}</option>{/each}
      <option value="">Nothing</option>
    </select>
    <p class="sub hint">
      {hive.forage.family
        ? hive.forage.left > 0
          ? `The next wild seed comes home in ${formatDuration(hive.forage.left)}: the bee sows it on the first empty patch of its path.`
          : 'A wild seed is ready: the next bee home sows it on the first empty patch of its path.'
        : 'Your bees bring no wild seeds: handy while you keep a puzzle tidy.'}
    </p>
  </div>
{:else}
  <p class="sub hint">Pick a bee to see its path on the field, choose where it flies, or let it sleep so it keeps out of a puzzle.</p>
  <ul class="bees">
    {#each hive.bees as bee, k (k)}
      <li>
        <button class="bee-name small" class:primary={picked === k} class:asleep={bee.asleep} onclick={() => pick(picked === k ? null : k)}>
          <PixelSprite grid={ICONS.bee} scale={2} />Bee {k + 1}
          <span class="carry">{bee.asleep ? 'asleep' : `${ways[bee.path % ways.length]} · ${perMin(beeHoneyPerMinute(game, hive, bee, nectar))}/min`}</span>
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
      {#if ways.length > 1}
        <select
          class="way"
          aria-label="Path of bee {k + 1}"
          value={bee.path % ways.length}
          onchange={(e) => { const p = Number(e.currentTarget.value); if (bee.path % ways.length !== p) act((s) => setBeePath(s, hive.at, k, p)) }}
        >
          {#each ways as way, p (p)}
            <option value={p} disabled={!paths[p].length}>{way} path{paths[p].length ? '' : ' (edge)'}</option>
          {/each}
        </select>
      {:else}
        <p class="sub hint">Flies the {ways[0]} path. Learn more paths in the hive's skills.</p>
      {/if}
      <button class="small" onclick={() => act((s) => setBeeAsleep(s, hive.at, k, !bee.asleep))}>
        {bee.asleep ? 'Wake it' : 'Put it to sleep'}
      </button>
    </div>
  {/if}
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
  .tabs {
    display: flex;
    flex-wrap: wrap;
    gap: var(--p);
  }
  .badge {
    margin-left: var(--p);
    padding: 0 4px;
    font-size: 0.7rem;
    color: #fff;
    background: var(--bad);
  }
  .honey {
    display: flex;
    align-items: center;
    gap: calc(2 * var(--p));
    font-size: 0.85rem;
    font-variant-numeric: tabular-nums;
  }
  .block {
    display: flex;
    flex-direction: column;
    gap: var(--p);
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
  .bar {
    height: 8px;
    background: var(--paper-shade);
  }
  .bar span {
    display: block;
    height: 100%;
    background: #f6c430;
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
  .way {
    font: inherit;
    font-size: 0.8rem;
    text-transform: capitalize;
    color: var(--ink);
    background: var(--paper-light);
    border: none;
    box-shadow: 0 0 0 var(--p) var(--ink);
    padding: var(--p) calc(2 * var(--p));
    cursor: pointer;
  }
</style>
