<script lang="ts">
  // The selected hive: its bees' species (and evolving them, for pollen), and every bee. Honeycomb
  // opens the hive's tree over the field. Picking a bee shows its path on the field.
  import PixelSprite from './PixelSprite.svelte'
  import { BEE_SPRITES, ICONS } from './icons'
  import { formatDuration, formatNumber } from './economy'
  import { beeHealth, beeSpecies, gathererCarry, gathererLift, gathererRest, gathererSpeed, guardAttack, guardHealth, guardRest, hiveRank, nextBeeSpecies, GUARD_SPEED } from './hives'
  import { HONEYCOMB } from './skillIcons'
  import { family, type FamilyId } from './species'
  import {
    beeHoneyPerMinute, beeTarget, hiveHoneyPerMinute, pathCells, pathMax, pathName, pathSize,
    plotNectar, setBeeAsleep, setBeePath, speciesName, type Bee, type BeePath, type Facing, type Hive,
  } from './game'
  import { act, game, hiveView, pickedBee } from './store.svelte'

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

  const WAYS: { way: Facing; arrow: string }[] = [
    { way: 'up', arrow: '↑' }, { way: 'right', arrow: '→' }, { way: 'down', arrow: '↓' }, { way: 'left', arrow: '←' },
  ]
  const loopsMax = $derived(pathMax(hive, 'loop'))
  /** Send a bee along its path changed by `change`. */
  const steer = (k: number, change: Partial<BeePath>) => {
    const was = hive.bees[k].path
    const next = { ...was, ...change }
    // A new shape starts at its longest; a size picked as the longest stays "the longest".
    if (change.shape && change.shape !== was.shape) delete next.size
    act((s) => setBeePath(s, hive.at, k, next))
  }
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
    if (bee.hiding !== undefined) return `Stung by a wasp: hiding in the hive for ${Math.ceil(bee.hiding)} more seconds`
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
  {#if next}
    <p class="sub hint">They evolve into {next.name}s in the Honeycomb, past More bees.</p>
  {:else}
    <p class="sub hint">The last bees there are.</p>
  {/if}
</div>

{#if !hasBee}
  <p class="sub hint">The hive has no bee yet. Catch the pollen drifting in and spend it in the Honeycomb: Meadow seeds, left of the hive, brings seeds to plant, and Sweet scent behind it draws in more pollen. A Worker bee, below the hive, takes the pollen of flowers in bloom.</p>
{:else}
  <p class="sub hint">Pick a bee to see its path on the field, choose where it flies, or let it sleep so it keeps out of a puzzle.</p>
  <ul class="bees">
    {#each hive.bees as bee, k (k)}
      <li>
        <button class="bee-name small" class:primary={picked === k} class:asleep={bee.asleep} onclick={() => pick(picked === k ? null : k)}>
          <PixelSprite grid={BEE_SPRITES[kind.id]} scale={2} />Bee {k + 1}
          <span class="carry">{bee.asleep ? 'asleep' : bee.hiding !== undefined ? 'stung: hiding' : `${pathName(hive, bee.path)} · ${perMin(beeHoneyPerMinute(game, hive, bee, nectar))}/min`}</span>
        </button>
      </li>
    {/each}
  </ul>
  {#if picked !== null && hive.bees[picked]}
    {@const bee = hive.bees[picked]}
    {@const k = picked}
    {@const size = pathSize(hive, bee.path)}
    {@const most = pathMax(hive, bee.path.shape)}
    <div class="block bee-detail">
      <span class="label">Bee {k + 1}</span>
      <p class="sub">{doing(bee)}.</p>
      <div class="steer">
        {#if loopsMax}
          <div class="row" role="group" aria-label="Shape of bee {k + 1}'s path">
            <button class="small" class:primary={bee.path.shape === 'line'} onclick={() => bee.path.shape !== 'line' && steer(k, { shape: 'line' })}>Line</button>
            <button class="small" class:primary={bee.path.shape === 'loop'} onclick={() => bee.path.shape !== 'loop' && steer(k, { shape: 'loop', turn: 1 })}>Loop</button>
          </div>
        {/if}
        <div class="row" role="group" aria-label="Which way bee {k + 1} flies out">
          {#each WAYS as w (w.way)}
            <button class="small arrow" class:primary={bee.path.way === w.way} title="Fly out {w.way}" onclick={() => bee.path.way !== w.way && steer(k, { way: w.way })}>{w.arrow}</button>
          {/each}
          {#if bee.path.shape === 'loop'}
            <button class="small" title="Go round the other way: the pollen goes round with the bee" onclick={() => steer(k, { turn: bee.path.turn === -1 ? 1 : -1 })}>
              {bee.path.turn === -1 ? '↺ anticlockwise' : '↻ clockwise'}
            </button>
          {/if}
        </div>
        {#if most > 1}
          <div class="row" role="group" aria-label="How far bee {k + 1} flies">
            {#each Array.from({ length: most }, (_, n) => n + 1) as n (n)}
              <button class="small" class:primary={size === n} onclick={() => size !== n && steer(k, { size: n })}>
                {bee.path.shape === 'line' ? n : `${n + 1}×${n + 1}`}
              </button>
            {/each}
          </div>
        {/if}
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

{#if hive.guards?.length || hiveRank(hive.skills, 'thick-coat')}
  <!-- Against the wasps: the guard bees (Guard bees, stings, armour, rest) and every bee's coat. -->
  <div class="block gatherers">
    <span class="label"><PixelSprite grid={ICONS.guard} scale={2} />{hive.guards?.length ? `${hive.guards.length} guard bee${hive.guards.length === 1 ? '' : 's'}` : 'Against wasps'}</span>
    <dl class="stats">
      {#if hive.guards?.length}
        <div title="Damage a guard's sting does to a wasp a second (Guard stings)"><dt>Sting</dt><dd>{guardAttack(hive)}/s</dd></div>
        <div title="Wasp stings a guard takes before it goes home to rest (Guard armour)"><dt>Health</dt><dd>{guardHealth(hive)}</dd></div>
        <div title="How long a guard rests in the hive once a wasp stings it down (Guard rest)"><dt>Rests</dt><dd>{guardRest(hive)}s</dd></div>
        <div title="How fast a guard flies"><dt>Speed</dt><dd>{GUARD_SPEED} patches/s</dd></div>
      {/if}
      <div title="Wasp stings your bees and gatherers take before they flee home (Thick coat)"><dt>Bees' coat</dt><dd>{beeHealth(hive)} sting{beeHealth(hive) === 1 ? '' : 's'}</dd></div>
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
  .steer .row {
    display: flex;
    flex-wrap: wrap;
    gap: var(--p);
  }
  .arrow {
    min-width: 2.2em;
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
