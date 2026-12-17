<script lang="ts">
  // The top of the right column: the flower pointed at or picked, what it gives and why; or the garden's total.
  import Flower from './Flower.svelte'
  import { formatNumber, formatTimes } from './format'
  import PixelSprite from './PixelSprite.svelte'
  import { ICONS } from './icons'
  import { NUPTIAL_REST, ROYAL_REST } from './skills'
  import { HIVE, canFly, nuptialOf, queenOf, recentRates, bonuses, boostOf, budSize, familiesIn, rank, rateOf } from './garden'
  import { flyQueen, pickUp, pull, ui, view } from './store.svelte'
  import { family, familyOf, hasPower, species, type SpeciesId } from './species'

  const at = $derived(ui.moving >= 0 ? ui.moving : ui.hover >= 0 && view((s) => !!s.plots[ui.hover]) ? ui.hover : ui.selected)
  const shown = $derived(
    view((s) => {
      const p = at >= 0 ? s.plots[at] : null
      return p && {
        ...p, bonuses: [...bonuses(s, at), ...(boostOf(p) > 1 ? [{ why: 'Pollinated', times: boostOf(p) }] : [])], rate: rateOf(s, at) * boostOf(p) * 60, size: rank(s, 'buds') ? budSize(s, p) : 0,
      }
    }),
  )
  /** The queen, once the hive is picked. */
  const queen = $derived(
    ui.selected === HIVE
      ? view((s) => {
          const q = queenOf(s)
          if (!q) return undefined
          return {
            flights: [
              { kind: 'nuptial' as const, name: 'Nuptial flight', has: !rank(s, 'eternal'), rest: q.nuptialRest, of: NUPTIAL_REST[nuptialOf(s)], ready: canFly(s, 'nuptial') },
              { kind: 'royal' as const, name: 'Royal flight', has: !!rank(s, 'royal-flight'), rest: q.royalRest, of: ROYAL_REST[rank(s, 'royal-flight')], ready: canFly(s, 'royal') },
            ].filter((f) => f.has),
            flying: !!q.flight,
          }
        })
      : undefined,
  )
  const garden = $derived(
    view((s) => {
      const r = recentRates(s)
      return {
        rate: s.plots.reduce((n, p, i) => n + (p ? rateOf(s, i) * boostOf(p) : 0), 0) * 60, families: familiesIn(s),
        // Each kind of help, a minute over the last few seconds, once the garden has it.
        rows: [
          { what: `${s.bees.length} ${s.bees.length === 1 ? 'gatherer brings' : 'gatherers bring'}`, has: s.bees.length > 0, a: r.gatherers },
          { what: `${s.pollinators.length} ${s.pollinators.length === 1 ? 'pollinator adds' : 'pollinators add'}`, has: s.pollinators.length > 0, a: r.pollinators },
          { what: 'The queen adds', has: !!rank(s, 'queen'), a: r.queen },
          { what: `${s.scouts.length} ${s.scouts.length === 1 ? 'scout gives' : 'scouts give'}`, has: s.scouts.length > 0, a: r.scouts },
        ].filter((x) => x.has).map((x) => ({ ...x, a: x.a * 60 })),
        lost: r.lost * 60, share: Math.round((100 * r.lost) / Math.max(1e-9, r.gatherers + r.lost)), bees: s.bees.length > 0,
      }
    }),
  )

</script>

{#snippet totals()}
  <dl>
    <div><dt>Families in bloom</dt><dd>{garden.families}</dd></div>
    <div class="sum"><dt>Flowers give a minute</dt><dd>{formatNumber(garden.rate)}</dd></div>
    {#each garden.rows as x (x.what)}<div><dt>{x.what} a minute</dt><dd>{formatNumber(x.a)}</dd></div>{/each}
    {#if garden.bees}
      <div class="lost"><dt>Lost a minute</dt><dd>{formatNumber(garden.lost)} · {garden.share}%</dd></div>
    {/if}
  </dl>
{/snippet}

<section class="panel">
  {#if shown}
    {@const s = species(shown.species)}
    <div class="head">
      <div class="face"><Flower species={shown.species} progress={shown.grown} scale={3} /></div>
      <div>
        <h2>{s.name}</h2>
        {#if hasPower(shown.species)}<p class="hint">{family(familyOf(shown.species)).likes}</p>{/if}
      </div>
    </div>
    <dl>
      {#each shown.bonuses as b (b.why)}<div><dt>{b.why}</dt><dd>×{formatTimes(b.times)}</dd></div>{/each}
      {#if shown.size}
        {@const full = shown.bud ? 1 : Math.min(1, shown.fill / shown.size)}
        <div class="bud"><dt>Bud</dt><dd><span class="progress"><span style="width: {full * 100}%"></span></span>{shown.bud ? shown.size : Math.floor(shown.fill)}/{shown.size}</dd></div>
      {/if}
      <div class="sum"><dt>{shown.grown < 1 ? 'Growing' : 'Gives a minute'}</dt><dd>{shown.grown < 1 ? `${Math.floor(shown.grown * 100)}%` : formatNumber(shown.rate)}</dd></div>
    </dl>
    <div class="do">
      <button class="small" onclick={() => pickUp(at)}>{ui.moving >= 0 ? 'Put back (M)' : 'Move (M)'}</button>
      <button class="small" class:sure={ui.pulling === at} onclick={() => pull(at)}>{ui.pulling === at ? 'Sure? (P)' : 'Pull up (P)'}</button>
    </div>
  {:else if queen}
    <div class="head">
      <div class="face"><PixelSprite grid={ICONS.queen} scale={3} label="The queen" /></div>
      <h2>The queen</h2>
    </div>
    <!-- The queen lives in the hive, where the garden's totals show too. -->
    <h3>Your garden</h3>
    {@render totals()}
    {#if queen.flights.length}
      <div class="flights">
        {#each queen.flights as f (f.kind)}
          <button class="small" disabled={!f.ready} onclick={() => flyQueen(f.kind)}>
            <span class="rest" style="width: {f.ready ? 0 : queen.flying && f.rest === 0 ? 100 : (f.rest / f.of) * 100}%"></span>
            <span>{f.name}</span>{#if !f.ready && f.rest > 0}<b>{Math.ceil(f.rest)}s</b>{/if}
          </button>
        {/each}
      </div>
    {/if}
  {:else}
    <h2>Your garden</h2>
    {@render totals()}
  {/if}
</section>

<style>
  section {
    min-height: 330px;
    display: flex;
    flex-direction: column;
    gap: calc(2 * var(--p));
  }
  h2,
  h3 {
    margin: 0;
  }
  h3 {
    font-size: 0.85rem;
  }
  .do {
    display: flex;
    gap: calc(4 * var(--p));
    margin-top: auto;
    padding: calc(2 * var(--p)) var(--p) var(--p);
  }
  .do button {
    flex: 1;
  }
  .do .sure,
  .do .sure:hover {
    color: #fff;
    background: #c8382e;
  }
  .head {
    display: flex;
    gap: calc(4 * var(--p));
    align-items: center;
  }
  .face {
    flex: none;
    padding: var(--p) var(--p) 0;
    background: #a8dcf0;
    box-shadow: 0 0 0 var(--p) var(--ink);
  }
  .flights {
    display: flex;
    flex-direction: column;
    gap: calc(2 * var(--p));
    margin-top: auto;
  }
  .flights button {
    position: relative;
    display: flex;
    justify-content: space-between;
    overflow: hidden;
  }
  .flights .rest {
    position: absolute;
    inset: 0 auto 0 0;
    background: rgb(0 0 0 / 0.12);
  }
  .bud dd {
    display: flex;
    align-items: center;
  }
  .progress {
    width: 84px;
    height: 12px;
    margin-right: calc(2 * var(--p));
    background: var(--paper-shade);
    box-shadow: 0 0 0 2px var(--ink);
  }
  .progress span {
    display: block;
    height: 100%;
    background: #f0b020;
  }
  dl {
    margin: 0;
    font-size: 0.85rem;
  }
  dl div {
    display: flex;
    justify-content: space-between;
    gap: calc(2 * var(--p));
  }
  dt {
    color: var(--muted);
  }
  dd {
    margin: 0;
    font-variant-numeric: tabular-nums;
  }
  .sum {
    margin-top: var(--p);
    padding-top: var(--p);
    border-top: var(--p) solid var(--paper-shade);
  }
  .lost dd {
    color: #b04a3a;
  }
  .sum dt {
    color: var(--text);
  }
</style>
