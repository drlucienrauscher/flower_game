<script lang="ts">
  import { spurtSeconds, spurtText } from './hives'
  // Details and actions for the selected patch of the field.
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { family, familyOf, species } from './species'
  import {
    THORN_SLOWDOWN, THORN_POLLEN, formatDuration, formatNumber, growthNeeded,
  } from './economy'
  import {
    bagFull, hiveOn, speciesName, flowerName, growthProgress,
    honeyMultipliers, underThorns, needsHost, digUp, pullWorth, pollenIn, pollenStats, growthStats, plotWarmth, bedsOpen, heartsAt, turnIris,
  } from './game'
  import { act, game, notesHeard } from './store.svelte'
  import { NOTES } from './bells'
  import { HEARTS, THORNS } from './thorns'
  import { formatGrowth, formatRate } from './format'
  import { turnsOf } from './light'
  import TurnIcon from './TurnIcon.svelte'
  import ShapeIcon from './ShapeIcon.svelte'
  import HiveDetails from './HiveDetails.svelte'
  import RarityBadge from './RarityBadge.svelte'
  import { rarityOf } from './rarity'

  let {
    index,
    seedLabel,
    onplant,
    moving,
    onmove,
    hiveSkillsOpen,
    onhiveskills,
  }: {
    index: number | null
    /** Label of the seed selected in the bag, if any. */
    seedLabel: string | null
    onplant: () => void
    /** True while this flower is waiting for a patch to move to. */
    moving: boolean
    onmove: () => void
    /** True while this patch's hive has its skill menu open over the field. */
    hiveSkillsOpen: boolean
    onhiveskills: () => void
  } = $props()

  const flower = $derived(index !== null ? game.plots[index] : null)
  const progress = $derived(flower ? growthProgress(flower) : 0)
  const needed = $derived(flower ? growthNeeded(flower.species) : 0)
  const fam = $derived(flower ? family(familyOf(flower.species)) : null)
  const multiplier = $derived(index !== null ? honeyMultipliers(game)[index] : 1)
  const hive = $derived(index !== null ? hiveOn(game, index) : undefined)
  /** How much faster a flower grows and fills on this patch for the hive's warmth (1: not at all). */
  const warmth = $derived(index !== null ? plotWarmth(game, index) : 1)
  /** The tunes it waits for, if it is a bell that can become another. */
  const notes = $derived(index !== null ? notesHeard(index) : undefined)
  /** The hearts bees have as they come by a growing rose. */
  const hearts = $derived(index !== null && flower && progress < 1 && fam?.id === 'rose' ? heartsAt(game, index) : [])
  /** The growing flower (by id) whose Dig up button asks for a second click. */
  let digging = $state<number | null>(null)
</script>

{#snippet moveButton()}
  <button class="small" class:primary={moving} onclick={onmove} title="Replant on another patch, keeping its growth; swaps if that patch has a flower">
    {moving ? 'Cancel move' : 'Move'}
  </button>
{/snippet}

<div class="panel details">
  {#if index === null}
    <h2>Field</h2>
  {:else if hive}
    <HiveDetails {hive} skillsOpen={hiveSkillsOpen} onskills={onhiveskills} />
  {:else if !flower || !fam}
    <h2>Empty soil</h2>
    {#if warmth > 1}
      <!-- What the hive's warmth does for a flower planted here. -->
      <dl class="stats">
        <div title="How much faster a flower grows here for the hive's warmth (Warm hive, Warmer, Warm reach)">
          <dt>Growth</dt>
          <dd><span class="bonus">+{Math.round((warmth - 1) * 100)}%</span><small>from the hive's warmth</small></dd>
        </div>
        <div title="How much faster a flower fills with pollen here for the hive's warmth (Warm hive, Warmer, Warm reach)">
          <dt>Filling</dt>
          <dd><span class="bonus">+{Math.round((warmth - 1) * 100)}%</span><small>from the hive's warmth</small></dd>
        </div>
      </dl>
    {/if}
    {#if seedLabel}
      <button class="primary" onclick={onplant}><PixelSprite grid={ICONS.seed} scale={2} />Plant {seedLabel}</button>
    {/if}
  {:else}
    <div class="head">
      <div class="portrait"><Flower species={flower.species} {progress} scale={3} /></div>
      {#if progress >= 1 && turnsOf(flower.species)}
        <div class="portrait turned"><TurnIcon species={flower.species} turn={flower.turn ?? 0} /></div>
      {/if}
      <div class="title">
        <h2>{progress < 1 && !flower.regrowing ? `${fam.one} sprout` : flowerName(flower)}</h2>
        {#if progress < 1}
          <div class="growth"><strong>{formatGrowth(flower.growth)}</strong> / {formatNumber(needed)} growth</div>
        {:else}
          <div class="growth">Fully grown <RarityBadge rarity={rarityOf(flower.species)} /></div>
        {/if}
      </div>
    </div>

    <!-- Right under the name, above all that comes and goes with the flower's state, so the buttons never move. -->
    <div class="actions">
      {@render moveButton()}
      {#if progress >= 1 && turnsOf(flower.species)}
        <button class="small" onclick={() => turnIris(game, index!)} title={flower.species === 'yellow-flag' ? 'Turn its mirror' : 'Turn the way it sends its light'}>Turn</button>
      {/if}
      {#if digging === flower.id}
        {@const worth = pullWorth(game, index!)}
        <button class="small danger" onclick={() => { digging = null; act((s) => digUp(s, index!)) }} title={worth ? 'It bursts into this much pollen, to catch (Last bloom)' : 'Gone for good'}>{worth ? `Pull it up: ${formatNumber(worth)} pollen` : 'Pull it up for good'}</button>
        <button class="small" onclick={() => (digging = null)}>Keep it</button>
      {:else}
        <button class="small" onclick={() => (digging = flower.id)} title="Remove this flower to free the patch">Pull up</button>
      {/if}
    </div>

    {#if progress < 1}
      <!-- The seed it grew from: a cross shows its two parents, so you know what you planted where. -->
      {#if !flower.regrowing}
        <div class="growth" title="The seed it grew from">{flower.parents ? `${speciesName(flower.parents[0])} × ${speciesName(flower.parents[1])}` : 'Meadow seed'}</div>
      {/if}
      <div class="bar"><span style="width: {progress * 100}%"></span></div>
      {#if needsHost(game, index!)}
        <p class="sub warn">Not growing: nothing beside it to cling to.</p>
      {:else}
        {@const g = growthStats(game, index!)}
        {@const sooner = Math.round((1 - g.bloom / g.bloomAlone) * 100)}
        <dl class="stats">
          <div title="Growth points it gains a second right now, and what it would on its own">
            <dt>Growing now</dt>
            <dd>{formatRate(g.now)}/s{#if g.now !== g.own}<small>{formatRate(g.own)}/s on its own</small>{/if}</dd>
          </div>
          <div title="Time until it blooms, with its warmth and its bees' growth spurts, and how much sooner that is than on its own">
            <dt>Blooms in</dt>
            <dd>{formatDuration(g.bloom)}{#if sooner > 0}<small><b class="bonus">−{sooner}%</b> from {formatDuration(g.bloomAlone)}</small>{/if}</dd>
          </div>
          {#if g.warmth > 1}
            <div title="Growth points a second the hive's warmth adds (Warm hive, Warmer, Warm reach)">
              <dt>Warmth</dt>
              <dd>+{formatRate(g.fromWarmth)}/s<small><b class="bonus">+{Math.round((g.warmth - 1) * 100)}%</b> growth</small></dd>
            </div>
          {/if}
          {#if g.bees > 0}
            <div title="Growth points a second its bees' growth spurts add, averaged over the time between visits (Tending bees, Longer spurts)">
              <dt>Bee visits</dt>
              <dd>+{formatRate(g.bees)}/s<small><b class="bonus">{spurtText(g.boost)}</b> for {spurtSeconds(game.hives[0])}s</small></dd>
            </div>
          {/if}
          {#if Number.isFinite(g.every)}
            <div title="Time between bees coming by, on average">
              <dt>Bee every</dt>
              <dd>{formatDuration(g.every)}</dd>
            </div>
          {/if}
          {#if hearts.length}
            <div class="notes" title="The hearts each bee has as it comes by, out and on its way back">
              <dt>Bees come with</dt>
              <dd>
                {#each hearts as visits, n (n)}
                  <span class="visits">{#each visits as left, v (v)}<span class="hearts">{#each { length: HEARTS } as _, k (k)}<PixelSprite grid={k < left ? ICONS.life : ICONS.lostLife} scale={3} />{/each}</span>{/each}</span>
                {/each}
              </dd>
            </div>
          {/if}
          {#if notes}
            <div class="notes" title="The tunes it waits for, each from a bee of its own: a note fills in as a bee brings it">
              <dt>Notes heard</dt>
              <dd>
                {#each notes as row, n (n)}
                  <span class="song" class:whole={row.every(Boolean)}>{#each row as id, k (k)}<i style={id ? `background: ${NOTES[id]!.hue}` : ''} title={id ? speciesName(id) : undefined}></i>{/each}</span>
                {/each}
              </dd>
            </div>
          {/if}
        </dl>
      {/if}
      {#if flower.regrowing}
        <p class="sub">Growing back after giving a seed: it blooms as {speciesName(flower.species)} again.</p>
      {/if}
      {#if underThorns(game, index!)}
        <p class="sub warn">Thorns: a rose beside it slows it down by {THORN_SLOWDOWN * 100}%.</p>
      {/if}
    {:else}
        {@const stats = pollenStats(game, index!)}
        {@const wait = pollenIn(game, index!)}
        {@const more = Math.round((stats.worth / stats.baseWorth - 1) * 100)}
        {@const less = Math.round((1 - stats.fill / stats.baseFill) * 100)}
        <dl class="stats">
          {#if THORNS[flower.species]}
            {@const heal = THORNS[flower.species]!}
            <div title={heal < 0 ? 'Hearts a bee loses each time it flies over' : 'Hearts a bee gets back each time it flies over'}>
              <dt>{heal < 0 ? 'Thorns' : 'Heals'}</dt>
              <dd class="hearts"><b class={heal < 0 ? 'malus' : 'bonus'}>{heal < 0 ? '−' : '+'}</b>{#each { length: Math.abs(heal) } as _, k (k)}<PixelSprite grid={ICONS.life} scale={3} />{/each}</dd>
            </div>
          {/if}
          {#if underThorns(game, index!)}
            <div title="A rose beside it: less pollen">
              <dt>Thorns</dt>
              <dd><span class="malus">−{THORN_POLLEN * 100}%</span> pollen</dd>
            </div>
          {/if}
          <div title="Pollen a bee takes from it, and how much more that is than its kind gives on its own (bee kind, bed, sweet pollen)">
            <dt>Pollen a visit</dt>
            <dd>{formatNumber(stats.worth)}{#if more > 0}<small><b class="bonus">+{more}%</b> from {formatNumber(stats.baseWorth)}</small>{/if}</dd>
          </div>
          <div title="How long it takes to fill with pollen, and how much shorter that is than on its own (Quick fill on a bee's path, the hive's warmth)">
            <dt>Fills in</dt>
            <dd>{formatDuration(stats.fill)}{#if less > 0}<small><b class="bonus">−{less}%</b> from {formatDuration(stats.baseFill)}</small>{/if}</dd>
          </div>
          {#if stats.warmth > 1}
            <div title="How much faster the hive's warmth fills it (Warm hive, Warmer, Warm reach)">
              <dt>Warmth</dt>
              <dd><span class="bonus">+{Math.round((stats.warmth - 1) * 100)}%</span> filling</dd>
            </div>
          {/if}
          {#if stats.quick > 1}
            <div title="How much faster it fills for being on a bee's path (Quick fill)">
              <dt>Quick fill</dt>
              <dd><span class="bonus">+{Math.round((stats.quick - 1) * 100)}%</span> filling</dd>
            </div>
          {/if}
          <div title="Until it is full of pollen again">
            <dt>Next pollen</dt>
            <dd>{wait > 0 ? formatDuration(wait) : 'Full'}</dd>
          </div>
          {#if Number.isFinite(stats.every)}
            <div title="Time between bees coming by, on average">
              <dt>Bee every</dt>
              <dd>{formatDuration(stats.every)}</dd>
            </div>
          {/if}
        </dl>
        {#if multiplier > 1}
          <p class="sub">In its bed its pollen is rich: carried to a flower of its family, rich pollen can make a hybrid seed.</p>
        {/if}
        {#if !Number.isFinite(stats.every)}
          <p class="sub warn">No bee visits it, so its pollen just waits. Put it on a bee's path.</p>
        {/if}
        {#if flower.breaking !== undefined}
          <p class="sub warn">A broken tulip touches it: it breaks in {formatDuration(flower.breaking)}, unless that tulip is gone first. Broken tulips never set seed.</p>
        {/if}
        {#if flower.resting}
          <p class="sub"><PixelSprite grid={ICONS.windSeed} scale={2} />Let a seed go: it can seed again in {formatDuration(flower.resting)}.</p>
        {/if}
      <p class="lore">{species(flower.species).lore}</p>
      {#if bedsOpen(game) && (game.beds ?? []).includes(fam.id)}
        <div class="shape-row"><ShapeIcon family={fam.id} cell={14} /><span class="hint">{fam.name}: {fam.theme}</span></div>
      {:else}
        <div class="shape-row"><span class="hint">{fam.name}: {fam.theme}</span></div>
      {/if}
    {/if}
  {/if}
</div>

<style>
  .malus {
    color: #b03020;
    font-weight: bold;
  }
  button.danger {
    background: var(--bad);
    color: #fff;
  }
  button.danger:hover {
    background: #c94442;
  }
  .details {
    display: flex;
    flex-direction: column;
    gap: calc(2 * var(--p));
    min-width: 0;
  }
  .details h2 {
    margin-bottom: 0;
  }
  .details > button {
    align-self: flex-start;
  }
  .head {
    display: flex;
    align-items: center;
    gap: calc(3 * var(--p));
  }
  /* One line each, whatever the flower's state: the buttons under it stay at the same height. */
  .title {
    min-width: 0;
  }
  .title h2,
  .title .growth {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .portrait {
    flex: none;
    background: var(--paper-light);
    box-shadow: 0 0 0 var(--p) var(--paper-shade);
    padding: var(--p);
  }
  .turned {
    align-self: stretch;
    display: flex;
    align-items: center;
    padding: 0 calc(2 * var(--p));
    margin-left: calc(-1 * var(--p));
  }
  .growth {
    font-size: 0.85rem;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }
  .growth strong {
    color: var(--text);
  }
  .bar {
    height: calc(3 * var(--p));
    background: var(--wood-shade);
    box-shadow: 0 0 0 var(--p) var(--ink);
    margin: var(--p);
  }
  .bar span {
    display: block;
    height: 100%;
    background: var(--leaf);
  }
  .sub {
    margin: 0;
    font-size: 0.85rem;
    display: flex;
    align-items: center;
    gap: var(--p);
    flex-wrap: wrap;
  }
  .stats {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: calc(2 * var(--p)) calc(4 * var(--p));
    margin: 0;
    padding: calc(2 * var(--p));
    background: var(--paper-shade);
  }
  .stats dt {
    font-size: 0.7rem;
    color: var(--muted);
  }
  .stats dd {
    margin: 0;
    font-weight: bold;
    font-size: 0.85rem;
    font-variant-numeric: tabular-nums;
  }
  .stats small {
    display: block;
    font-weight: normal;
  }
  /* The tunes a growing bell waits for: empty slots, filled in the bell's colour, framed in gold when whole. */
  .notes {
    grid-column: 1 / -1;
  }
  .notes dd {
    display: flex;
    flex-wrap: wrap;
    gap: 9px 15px;
    padding-top: 6px;
  }
  .hearts {
    display: flex;
    align-items: center;
    gap: 3px;
    line-height: 0;
  }
  .visits {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .visits .hearts {
    padding: 3px;
    background: #2b1d14;
  }
  .song {
    display: flex;
  }
  .song i {
    width: 15px;
    height: 15px;
    border: 3px solid var(--ink);
    box-sizing: content-box;
    background: var(--wood-shade);
  }
  .song i + i {
    margin-left: -3px;
  }
  .song.whole {
    box-shadow: 0 0 0 3px #f6c430;
  }
  .bonus {
    color: var(--leaf-dark);
  }
  .warn {
    color: var(--bad);
  }
  .lore {
    margin: 0;
    font-size: 0.8rem;
    font-style: italic;
    color: var(--muted);
  }
  .shape-row {
    display: flex;
    align-items: center;
    gap: calc(3 * var(--p));
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--p);
  }
</style>
