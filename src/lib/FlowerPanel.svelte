<script lang="ts">
  // The top of the right column: the flower pointed at or picked, what it gives and why; or the garden's total.
  import Flower from './Flower.svelte'
  import HiveCells from './HiveCells.svelte'
  import { formatNumber, formatTimes } from './format'
  import PixelSprite from './PixelSprite.svelte'
  import { BEE_SPRITES, GATHERER_SPRITES, ICONS, SCOUT_SPRITES } from './icons'
  import { NUPTIAL_REST, ROLES, ROYAL_REST, cell, type Role } from './skills'
  import { HIVE, beeKind, breedsNext, canFly, SHORTEST_LIFE, beeIn, canRaise, chainOf, lifeOf, nextCell, nextKind, queenOf, raiseTime, slotsOf, bonuses, boostOf, budSize, kindsIn, rank, rateOf } from './garden'
  import { flyQueen, giveCell, pickUp, pull, ui, view } from './store.svelte'
  import { family, familyOf, species, type SpeciesId } from './species'

  const at = $derived(ui.moving >= 0 ? ui.moving : ui.hover >= 0 && view((s) => !!s.plots[ui.hover]) ? ui.hover : ui.selected)
  const shown = $derived(
    view((s) => {
      const p = at >= 0 ? s.plots[at] : null
      return p && {
        ...p, bonuses: [...bonuses(s, at), ...(boostOf(p) > 1 ? [{ why: 'Pollinated', times: boostOf(p) }] : [])], rate: rateOf(s, at) * boostOf(p) * 60, size: rank(s, 'buds') ? budSize(s, p) : 0,
        // Its family's chain: how far along, and what its bud opens as if opened now.
        chain: chainOf(s, familyOf(p.species)) && nextKind(p.species) ? { at: Math.min(s.chains[familyOf(p.species)] ?? 0, chainOf(s, familyOf(p.species))), every: chainOf(s, familyOf(p.species)), next: p.bud && breedsNext(s, p) } : null,
        nextName: (id: SpeciesId) => (s.codex.includes(id) ? species(id).name : `New ${familyOf(id)}`),
      }
    }),
  )
  /** The name of a flower's chain: its family's first breeding cell. */
  const chainName = (id: SpeciesId) => cell(`step-${familyOf(id)}-1`)!.name
  /** The queen, once the hive is picked. */
  const queen = $derived(
    ui.selected === HIVE
      ? view((s) => {
          const q = queenOf(s)
          if (!q) return undefined
          const next = nextCell(s)
          const cells = q.cells.map((role, k) => {
            const b = beeIn(s, k)
            return { role, life: b ? Math.max(0, b.life) / lifeOf(s) : 0, left: b?.life ?? 0, raising: k === next ? q.raising / raiseTime(s) : null }
          })
          return {
            slots: slotsOf(s), life: lifeOf(s), raise: raiseTime(s), next, raising: next >= 0 ? q.raising / raiseTime(s) : 0,
            all: cells.filter((c) => c.left > 0).length, cells,
            choices: ROLES.filter((r) => canRaise(s, r)),
            flights: [
              { kind: 'nuptial' as const, name: 'Nuptial flight', has: !!rank(s, 'nuptial'), rest: q.nuptialRest, of: NUPTIAL_REST[rank(s, 'nuptial')], ready: canFly(s, 'nuptial') },
              { kind: 'royal' as const, name: 'Royal flight', has: !!rank(s, 'royal-flight'), rest: q.royalRest, of: ROYAL_REST[rank(s, 'royal-flight')], ready: canFly(s, 'royal') },
            ].filter((f) => f.has),
            flying: !!q.flight,
          }
        })
      : undefined,
  )
  const ROLE_NAMES: Record<Role, string> = { gatherers: 'Gatherer', pollinators: 'Pollinator', scouts: 'Scout' }
  const kind = $derived(view(beeKind))
  /** Each role's icon, as the kind of bee the hive keeps. */
  const roleIcon = (r: Role) => (r === 'gatherers' ? GATHERER_SPRITES[kind].empty : r === 'pollinators' ? BEE_SPRITES[kind] : SCOUT_SPRITES[kind])
  const garden = $derived(view((s) => ({ rate: s.plots.reduce((n, p, i) => n + (p ? rateOf(s, i) * boostOf(p) : 0), 0) * 60, kinds: kindsIn(s), caught: s.income * 60, lost: s.lost * 60, bees: s.bees.length > 0 })))

</script>

<section class="panel">
  {#if shown}
    {@const s = species(shown.species)}
    <div class="head">
      <div class="face"><Flower species={shown.species} progress={shown.grown} scale={3} /></div>
      <div>
        <h2>{s.name}</h2>
        <p class="hint">{family(familyOf(shown.species)).likes}</p>
      </div>
    </div>
    <dl>
      {#each shown.bonuses as b (b.why)}<div><dt>{b.why}</dt><dd>×{formatTimes(b.times)}</dd></div>{/each}
      {#if shown.size}
        {@const full = shown.bud ? 1 : Math.min(1, shown.fill / shown.size)}
        <div class="bud"><dt>Bud</dt><dd><span class="progress"><span style="width: {full * 100}%"></span></span>{shown.bud ? shown.size : Math.floor(shown.fill)}/{shown.size}</dd></div>
        {#if shown.chain}
          <div class="bud"><dt>{chainName(shown.species)}</dt><dd><span class="progress"><span style="width: {(shown.chain.at / shown.chain.every) * 100}%"></span></span>{shown.chain.at}/{shown.chain.every}</dd></div>
          {#if shown.chain.next}<div class="into"><dt>Opens as</dt><dd>{shown.nextName(shown.chain.next)}</dd></div>{/if}
        {/if}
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
    <dl>
      <div><dt>Bees</dt><dd>{queen.all}/{queen.slots}</dd></div>
      <div><dt>A bee lives</dt><dd>{Math.round(queen.life * SHORTEST_LIFE)}–{queen.life}s</dd></div>
      <div class="bud"><dt>Raising</dt><dd>{#if queen.next >= 0}<span class="progress"><span style="width: {queen.raising * 100}%"></span></span>{Math.ceil(queen.raise * (1 - queen.raising))}s{:else}—{/if}</dd></div>
    </dl>
    <HiveCells cells={queen.cells} choices={queen.choices} icon={roleIcon} names={ROLE_NAMES} onchoose={giveCell} />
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
    <dl>
      <div><dt>Kinds in bloom</dt><dd>{garden.kinds}</dd></div>
      <div class="sum"><dt>Flowers give a minute</dt><dd>{formatNumber(garden.rate)}</dd></div>
      {#if garden.bees}
        <div><dt>Bees catch a minute</dt><dd>{formatNumber(garden.caught)}</dd></div>
        <div class="lost"><dt>Lost a minute</dt><dd>{formatNumber(garden.lost)} · {Math.round((100 * garden.lost) / Math.max(1e-9, garden.caught + garden.lost))}%</dd></div>
      {/if}
    </dl>
  {/if}
</section>

<style>
  section {
    min-height: 330px;
    display: flex;
    flex-direction: column;
    gap: calc(2 * var(--p));
  }
  h2 {
    margin: 0;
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
  .into dt {
    padding-left: calc(3 * var(--p));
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
