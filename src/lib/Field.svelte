<script lang="ts">
  // The open 7x7 field, with the hive in the middle. Flowers stand right in the soil; click a patch to inspect it.
  import { fade } from 'svelte/transition'
  import Flower from './Flower.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import { BEE_SPRITES, ICONS } from './icons'
  import { BREAK_SECONDS, FIELD_SIDE, formatDuration, formatNumber } from './economy'
  import { beeSpecies, legSeconds } from './hives'
  import {
    bedsOn, beeRoute, swatWasp, beeTarget, catchPuff, puffWeight, hiveOn, pathCells, inBloom, isTaken, pollenReady, plotFill, plotWarmth, onBeePaths, puffInField, puffShown, puffSpot, growthProgress,
    plotTimeToBloom, honeyMultipliers, driftingSeedLabel, type Puff, type Wasp,
  } from './game'
  import { family, familyOf } from './species'
  import { act, game, pickedBee } from './store.svelte'

  let {
    selected,
    plantMode,
    movingFrom,
    onselect,
    onbee,
  }: {
    selected: number | null
    plantMode: boolean
    /** Patch whose flower is being moved, if any: other patches become targets. */
    movingFrom: number | null
    onselect: (index: number) => void
    /** A bee was clicked: the patch of its hive and its number there. */
    onbee: (hive: number, k: number) => void
  } = $props()

  /** In a mode (planting, moving), bees let clicks through to the patches below. */
  const busy = $derived(plantMode || movingFrom !== null)

  /** A hive is being moved: it needs an empty patch. */
  const movingStand = $derived(movingFrom !== null && isTaken(game, movingFrom))
  const isTarget = (i: number) =>
    movingFrom !== null && i !== movingFrom && !isTaken(game, i) && (!movingStand || !game.plots[i])
  /** The path of the bee picked in the hive's Bees tab (or on the field) is outlined. */
  /** Patches the bees fly over (Quick fill only speeds flowers there). */
  const paths = $derived(onBeePaths(game))
  const pickedHive = $derived(pickedBee.hive !== null ? hiveOn(game, pickedBee.hive) : undefined)
  const path = $derived.by(() => {
    const bee = pickedHive && pickedBee.k !== null ? pickedHive.bees[pickedBee.k] : undefined
    if (!pickedHive || !bee) return []
    return pathCells(pickedHive, bee.path)
  })
  const multipliers = $derived(honeyMultipliers(game))
  /** Which bed each patch is in (its index in bedsOn), or -1: a faint outline traces each bed. */
  const bedOf = $derived.by(() => {
    const of = game.plots.map(() => -1)
    bedsOn(game).forEach((b, k) => b.at.forEach((i) => (of[i] = k)))
    return of
  })
  /** The sides of a patch on its bed's edge: top, right, bottom, left. */
  function bedSides(i: number): [boolean, boolean, boolean, boolean] {
    const [r, c] = [Math.floor(i / FIELD_SIDE), i % FIELD_SIDE]
    const other = (rr: number, cc: number) => rr < 0 || cc < 0 || rr >= FIELD_SIDE || cc >= FIELD_SIDE || bedOf[rr * FIELD_SIDE + cc] !== bedOf[i]
    return [other(r - 1, c), other(r, c + 1), other(r + 1, c), other(r, c - 1)]
  }
  /** Every bee, drawn over the patch it is flying to, facing left when that lies left of its last stop. */
  const bees = $derived(
    game.hives.flatMap((hive) =>
      hive.bees.flatMap((bee, k) => {
        if (bee.asleep || bee.hiding !== undefined) return []
        const route = beeRoute(hive, bee)
        const target = beeTarget(hive, bee)
        const from = route[(bee.stop - 1 + route.length) % route.length]
        return [{ key: `${hive.at}-${k}`, hive: hive.at, target, carrying: !!bee.dust || !!bee.bag?.length, rich: !!bee.dust?.rich, species: beeSpecies(hive).id, left: target % FIELD_SIDE < from % FIELD_SIDE, leg: legSeconds(hive), k }]
      }),
    ),
  )
  /** Where the bee is drawn: over the patch it is flying to. */
  const TILE = 100
  const GAP = 6
  function beeSpot(target: number, k: number): string {
    const [r, c] = [Math.floor(target / FIELD_SIDE), target % FIELD_SIDE]
    // Bees of one hive sit a little apart, so two on the same patch don't cover each other.
    return `left: ${GAP + c * (TILE + GAP) + 58 - 18 * (k % 2)}px; top: ${GAP + r * (TILE + GAP) + 8 + 14 * Math.floor(k / 2)}px`
  }

  /**
   * Gatherer bees out of the hive, drawn where they are (snapped to the art grid), facing the way
   * they fly: to the puff they are after, or home. One idling at home, with nothing to fetch or
   * carry, is inside the hive and not drawn: it fades out going in, and in coming out.
   */
  const gatherers = $derived(
    game.hives.flatMap((hive) =>
      (hive.gatherers ?? []).flatMap((g, k) => {
        const [hx, hy] = [hive.at % FIELD_SIDE, Math.floor(hive.at / FIELD_SIDE)]
        if (g.target === undefined && g.load.length === 0 && Math.hypot(g.x - hx, g.y - hy) < 0.05) return []
        const aim = g.target !== undefined ? game.puffs.find((p) => p.id === g.target) : undefined
        const toX = aim ? puffSpot(aim)[0] : hive.at % FIELD_SIDE
        const snap = (v: number) => Math.round(v / 3) * 3
        return [{
          key: `${hive.at}-g${k}`,
          full: g.load.length > 0,
          left: toX < g.x - 0.01,
          style: `left: ${snap(GAP + g.x * (TILE + GAP) + TILE / 2 - 15)}px; top: ${snap(GAP + g.y * (TILE + GAP) + TILE / 2 - 18)}px`,
        }]
      }),
    ),
  )

  /** Where a puff is drawn, snapped to the 3px art grid (its 7x6 sprite centred on its spot). */
  /** Guard bees out of the hive, drawn like gatherers. */
  const guards = $derived(
    game.hives.flatMap((hive) =>
      (hive.guards ?? []).flatMap((g, k) => {
        const [hx, hy] = [hive.at % FIELD_SIDE, Math.floor(hive.at / FIELD_SIDE)]
        if (g.rest !== undefined || Math.hypot(g.x - hx, g.y - hy) < 0.05) return []
        const aim = game.wasps?.find((w) => w.id === g.target)
        return [{ key: `${hive.at}-d${k}`, left: (aim ? aim.x : hx) < g.x - 0.01, style: spotStyle(g.x, g.y, 15, 18) }]
      }),
    ),
  )
  /** Wasps on their way, each shown as a warning where it will fly in (none while paused). */
  const waspWarnings = $derived(game.paused ? [] : (game.waspsComing ?? []))
  /** Where something at (x, y) patches is drawn, its middle offset by (dx, dy) pixels, on the pixel grid. */
  function spotStyle(x: number, y: number, dx: number, dy: number): string {
    const snap = (v: number) => Math.round(v / 3) * 3
    return `left: ${snap(GAP + x * (TILE + GAP) + TILE / 2 - dx)}px; top: ${snap(GAP + y * (TILE + GAP) + TILE / 2 - dy)}px`
  }
  /** Swat a wasp: gone at no health left. */
  /**
   * What a drifting seed is, shown as you hover it: its name once it is in the codex (a bred seed,
   * its parents), else its family if you have met that family, else nothing more.
   */
  function seedTag(p: Puff): string {
    if (p.label) return p.label
    const id = p.seed!
    if (game.codex.includes(id)) return driftingSeedLabel(game, id)
    const fam = familyOf(id)
    return game.codex.some((x) => familyOf(x) === fam) ? `Unknown ${family(fam).one} seed` : 'Unknown seed'
  }

  function swat(w: Wasp) {
    const style = spotStyle(w.x, w.y, 10, 9)
    const out = swatWasp(game, w.id)
    if (!out.ok) return act(() => out)
    popUp(style, game.wasps?.some((x) => x.id === w.id) ? `${Math.ceil(w.hp)}` : 'Swat!')
  }

  function puffStyle(p: Puff): string {
    const [x, y] = puffSpot(p)
    const snap = (v: number) => Math.round(v / 3) * 3
    return `left: ${snap(GAP + x * (TILE + GAP) + TILE / 2 - 10)}px; top: ${snap(GAP + y * (TILE + GAP) + TILE / 2 - 9)}px`
  }

  /** "+honey" labels rising from where a puff was caught, or above the hive, for a moment. */
  let pops = $state<{ id: string; style: string; text: string }[]>([])
  let popId = 0
  function popUp(style: string, text: string) {
    const pop = { id: `p${popId++}`, style, text }
    pops.push(pop)
    setTimeout(() => (pops = pops.filter((x) => x.id !== pop.id)), 900)
  }
  function catchIt(p: Puff) {
    const style = puffStyle(p)
    const before = game.honey
    const kind = p.kind
    const out = catchPuff(game, p.id)
    if (!out.ok) {
      if (p.seed) act(() => out) // say why (a full bag)
      return
    }
    if (game.hives[0]) seenMade.set(game.hives[0].at, game.hives[0].made) // popped here, not at the hive
    popUp(style, p.seed ? '+1 seed' : kind === 'burst' ? 'Pop!' : `+${formatNumber(game.honey - before)}${kind === 'bitter' ? ' ...a wasp!' : kind === 'shimmer' ? ' Shimmer!' : ''}`)
  }

  /** A puff's sprite: its kind's. */
  const puffSprite = (p: Puff) =>
    p.seed ? ICONS.windSeed : p.golden ? ICONS.goldenPuff : p.kind === 'burst' ? ICONS.burstPuff : p.kind === 'swift' ? ICONS.swiftPuff
    : p.kind === 'shimmer' ? ICONS.shimmerPuff : p.kind === 'bitter' ? ICONS.bitterPuff : ICONS.puff
  /** Swift pollen points the way it streaks. */
  const swiftTurn = (p: Puff) => `transform: rotate(${Math.round((Math.atan2(p.to[1] - p.from[1], p.to[0] - p.from[0]) * 180) / Math.PI)}deg)`
  const puffTitle = (p: Puff) =>
    p.golden ? 'Golden pollen: click to catch it'
    : p.kind === 'burst' ? 'A burst puff: click to pop it, then catch the bits'
    : p.kind === 'swift' ? 'Swift pollen: quick! Click to catch it'
    : p.kind === 'shimmer' ? 'Shimmering pollen: catch it and the meadow shimmers'
    : p.kind === 'bitter' ? `Bitter pollen, weight ${puffWeight(p)}: worth a lot, but catching it draws a wasp`
    : `Pollen on the wind, weight ${puffWeight(p)}: click to take it to the hive`

  // Pollen the bees bring home (path bees, gatherers, the hive's pull) pops up above the hive:
  // what each hive has made since it last popped, gathered over a moment so a stream of small
  // catches makes one number.
  const POP_EVERY = 400
  const seenMade = new Map<number, number>()
  let popTimer: ReturnType<typeof setTimeout> | null = null
  function popHives() {
    popTimer = null
    for (const h of game.hives) {
      const seen = seenMade.get(h.at) ?? h.made
      seenMade.set(h.at, h.made)
      const gain = h.made - seen
      if (gain < 0.5) continue
      const [c, r] = [h.at % FIELD_SIDE, Math.floor(h.at / FIELD_SIDE)]
      const snap = (v: number) => Math.round(v / 3) * 3
      popUp(`left: ${snap(GAP + c * (TILE + GAP) + TILE / 2 - 12)}px; top: ${snap(GAP + r * (TILE + GAP) - 6)}px`, `+${formatNumber(gain)}`)
    }
  }
  $effect(() => {
    for (const h of game.hives) {
      if (!seenMade.has(h.at)) seenMade.set(h.at, h.made) // nothing to show for what came before
      else if (h.made - seenMade.get(h.at)! >= 0.5 && !popTimer) popTimer = setTimeout(popHives, POP_EVERY)
    }
  })
  $effect(() => () => {
    if (popTimer) clearTimeout(popTimer)
  })

  function onkey(e: KeyboardEvent, i: number) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onselect(i)
    }
  }
</script>

<div class="border">
  <div class="field" class:paused={game.paused} style="--side: {FIELD_SIDE}">
    {#each game.plots as flower, i (i)}
      {@const progress = flower ? growthProgress(flower) : 0}
      {@const hive = hiveOn(game, i)}
      {@const warm = plotWarmth(game, i)}
      <div
        class="tile soil"
        class:selected={selected === i}
        class:on-path={path.includes(i)}
        class:warm={warm > 1}
        style={warm > 1 ? `--warm: ${Math.min(0.42, 0.16 + (warm - 1) * 0.08)}` : undefined}
        class:hive-selected={!!hive && selected === i}
        class:moving={movingFrom === i}
        role="button"
        tabindex="0"
        aria-label={hive ? 'A hive' : flower ? 'Plot with a flower' : 'Empty plot'}
        onclick={() => onselect(i)}
        onkeydown={(e) => onkey(e, i)}
        title={bedOf[i] >= 0 && flower ? `In a bed: ×${multipliers[i]} pollen` : undefined}
      >
        {#if bedOf[i] >= 0}
          {@const [t, rt, b, l] = bedSides(i)}
          <div class="bed-edge" class:t class:r={rt} class:b class:l aria-hidden="true"></div>
        {/if}
        {#if hive}
          <div class="plant hive-tile" title="The hive: select it for its honeycomb tree and its bees">
            <div class="shadow"></div>
            <PixelSprite grid={ICONS.hive} scale={3} />
            <!-- The way the picked bee flies out: only once a bee is picked. -->
            {#if pickedBee.hive === i && pickedBee.k !== null && hive.bees[pickedBee.k]}
              <span class="facing {hive.bees[pickedBee.k].path.way}"><PixelSprite grid={ICONS.arrow} scale={3} /></span>
            {/if}
          </div>
        {:else if flower}
          <!-- A tulip the break is reaching: flames creep up it as its break comes. -->
          <div
            class="plant"
            class:breaking={flower.breaking !== undefined}
            style={flower.breaking !== undefined ? `--flame: ${Math.round((1 - flower.breaking / BREAK_SECONDS) * 100)}%` : undefined}
            title={flower.breaking !== undefined ? `The break is reaching it: it breaks in ${formatDuration(flower.breaking)}` : undefined}
          >
            <div class="shadow"></div>
            <Flower species={flower.species} {progress} scale={3} />
          </div>
          {#if inBloom(flower) && pollenReady(flower, 0, plotFill(game, i, paths))}
            <div class="pollen" title="Full of pollen: it waits for a bee to take it home"><PixelSprite grid={ICONS.pollen} scale={3} /></div>
          {/if}
          {#if progress < 1}
            <div class="chip growing">
              <span class="bar"><span style="width: {progress * 100}%"></span></span>
              {formatDuration(plotTimeToBloom(game, i))}
            </div>
          {/if}
        {:else if plantMode && !isTaken(game, i)}
          <div class="plant-hint"><PixelSprite grid={ICONS.seed} scale={3} />Plant</div>
        {/if}
        {#if isTarget(i)}
          <div class="chip target">{flower ? 'Swap' : 'Move'}</div>
        {/if}
      </div>
    {/each}
    {#each bees as b (b.key)}
      <button
        class="bee"
        class:carrying={b.carrying}
        class:rich={b.rich}
        class:left={b.left}
        class:picked={pickedBee.hive === b.hive && pickedBee.k === b.k}
        class:clickable={!busy}
        style="{beeSpot(b.target, b.k)}; --leg: {b.leg}s"
        title="Bee {b.k + 1}: click to see its path"
        aria-label="Bee {b.k + 1} of a hive: see its path"
        tabindex={busy ? -1 : 0}
        onclick={() => onbee(b.hive, b.k)}
      >
        <span><PixelSprite grid={BEE_SPRITES[b.species]} scale={3} /></span>
      </button>
    {/each}
    {#each gatherers as g (g.key)}
      <div class="gatherer" class:left={g.left} style={g.style} title="A gatherer bee" transition:fade={{ duration: 250 }}>
        <span><PixelSprite grid={g.full ? ICONS.gathererFull : ICONS.gatherer} scale={3} /></span>
      </div>
    {/each}
    {#each guards as g (g.key)}
      <div class="gatherer guard" class:left={g.left} style={g.style} title="A guard bee" transition:fade={{ duration: 250 }}>
        <span><PixelSprite grid={ICONS.guard} scale={3} /></span>
      </div>
    {/each}
    {#each waspWarnings as c, k (k)}
      <!-- A wasp on its way: a warning on the field's edge where it will fly in. -->
      <div
        class="wasp-warning"
        style={spotStyle(Math.min(FIELD_SIDE - 0.62, Math.max(-0.38, c.x)), Math.min(FIELD_SIDE - 0.62, Math.max(-0.38, c.y)), 24, 24)}
        title="A wasp is coming in here: {Math.ceil(c.in)}s"
        transition:fade={{ duration: 200 }}
      >
        <PixelSprite grid={ICONS.waspWarning} scale={4} />
      </div>
    {/each}
    {#each game.wasps ?? [] as w (w.id)}
      <button
        class="wasp"
        class:left={w.left}
        style={spotStyle(w.x, w.y, 20, 15)}
        title="A wasp: click to swat it ({Math.ceil(w.hp)} to go)"
        aria-label="Swat the wasp"
        onclick={(e) => { e.stopPropagation(); swat(w) }}
        onkeydown={(e) => e.stopPropagation()}
        transition:fade={{ duration: 200 }}
      >
        <span class="body"><PixelSprite grid={ICONS.wasp} scale={3} /></span>
        {#if w.most > 1}<span class="hp" aria-hidden="true"><span style="width: {(100 * Math.max(0, w.hp)) / w.most}%"></span></span>{/if}
      </button>
    {/each}
    {#each game.paused ? [] : game.puffs as p (p.id)}
      <button
        class="puff"
        class:golden={p.golden}
        class:burst={p.kind === 'burst'}
        class:bit={p.kind === 'bit'}
        class:shimmer={p.kind === 'shimmer'}
        class:seed={!!p.seed}
        class:far={!puffInField(p)}
        tabindex={puffInField(p) ? 0 : -1}
        style={puffStyle(p)}
        title={p.seed ? undefined : puffTitle(p)}
        aria-label={p.seed ? `Catch the seed: ${seedTag(p)}` : p.golden ? 'Catch the golden pollen' : p.kind === 'burst' ? 'Pop the burst puff' : p.kind && p.kind !== 'bit' ? `Catch the ${p.kind} pollen` : 'Catch the pollen'}
        onclick={(e) => { e.stopPropagation(); catchIt(p) }}
        onkeydown={(e) => e.stopPropagation()}
      >
        <span class="sprite" style={p.kind === 'swift' ? swiftTurn(p) : undefined}><PixelSprite grid={puffSprite(p)} scale={p.kind === 'bit' ? 2 : 3} reveal={Math.ceil(puffShown(p) * 16) / 16} /></span>
        {#if p.seed}<span class="seed-tag">{seedTag(p)}</span>{/if}
      </button>
    {/each}
    {#if (game.shimmer ?? 0) > 0 && !game.paused}
      <div class="shimmer-banner" transition:fade={{ duration: 200 }}>Shimmer! {Math.ceil(game.shimmer ?? 0)} s</div>
    {/if}
    {#each pops as pop (pop.id)}
      <div class="pop" style={pop.style}>{pop.text}</div>
    {/each}
  </div>
</div>

<style>
  /* The field is the same grass as the page: only the patches are marked out. */
  .border {
    padding: 12px;
    width: fit-content;
    max-width: 100%;
  }
  .field {
    position: relative;
    display: grid;
    grid-template-columns: repeat(var(--side), 100px);
    grid-auto-rows: 100px;
    gap: 6px;
    padding: 6px;
  }

  .tile {
    position: relative;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    cursor: var(--cursor-point);
    outline: none;
  }
  /* A patch: a little darker than the grass around it, with a pixel bevel (light on the top and
     left, dark on the bottom and right), so you can see where things go. */
  .tile.soil {
    background: #1e4a1a26;
    box-shadow:
      inset 0 3px 0 0 #a8d88a70,
      inset 3px 0 0 0 #a8d88a70,
      inset 0 -3px 0 0 #2a521f99,
      inset -3px 0 0 0 #2a521f99;
  }
  .tile:hover,
  .tile:focus-visible {
    filter: brightness(1.08);
  }
  .tile.selected {
    box-shadow:
      inset 0 0 0 3px var(--ink),
      inset 0 0 0 6px #ffe066;
  }
  .tile:hover .plant-hint,
  .tile:hover .chip.target {
    visibility: visible;
  }
  .tile.moving .plant {
    opacity: 0.5;
    transform: translateY(-6px);
  }

  .plant {
    position: relative;
    margin-bottom: 12px;
  }
  /* Flames rising from the soil as the break comes: violet streaks, up to --flame of the flower. */
  .plant.breaking::after {
    content: '';
    position: absolute;
    left: 6px;
    right: 6px;
    bottom: 0;
    height: var(--flame);
    background: repeating-linear-gradient(90deg, #b44be8 0 3px, transparent 3px 6px);
    opacity: 0.85;
    pointer-events: none;
    animation: flicker 0.6s steps(1, end) infinite;
  }
  @keyframes flicker {
    50% {
      opacity: 0.5;
    }
  }
  .shadow {
    position: absolute;
    left: 50%;
    bottom: -3px;
    width: 36px;
    height: 6px;
    transform: translateX(-50%);
    background: #00000040;
  }

  .chip {
    position: absolute;
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 0.6rem;
    line-height: 1;
    padding: 3px 4px;
    color: #fff;
    background: #2b1d14d0;
    box-shadow: 0 0 0 3px var(--ink);
    white-space: nowrap;
  }
  .chip.growing {
    bottom: 6px;
    left: 50%;
    transform: translateX(-50%);
  }
  /* Where a moved flower would go: shown only on the patch under the pointer. */
  .chip.target {
    visibility: hidden;
    top: 6px;
    left: 50%;
    transform: translateX(-50%);
    background: #7a5a10e0;
    color: #ffe066;
  }
  /* A bed: a faint outline round its patches, reaching into the gaps so its sides join up. */
  .bed-edge {
    position: absolute;
    inset: calc(var(--gap, 6px) / -2);
    pointer-events: none;
    border: 0 solid #fff3b0a0;
  }
  .bed-edge.t { border-top-width: 3px; }
  .bed-edge.r { border-right-width: 3px; }
  .bed-edge.b { border-bottom-width: 3px; }
  .bed-edge.l { border-left-width: 3px; }
  .chip.honey {
    bottom: 6px;
    left: 50%;
    transform: translateX(-50%);
    background: #8a5a08e0;
    color: #ffe7a0;
  }
  .chip.boost {
    top: 6px;
    left: 6px;
    background: #1f5f8ae0;
    color: #c8ecff;
  }
  .bar {
    width: 30px;
    height: 6px;
    background: var(--wood-shade);
  }
  .bar span {
    display: block;
    height: 100%;
    background: #8ad860;
  }
  /* Pollen drifting on the wind: drawn over everything, and big enough to click. */
  .puff {
    position: absolute;
    z-index: 6;
    padding: 6px;
    margin: -6px 0 0 -6px;
    border: 0;
    background: none;
    box-shadow: none;
    cursor: var(--cursor-point);
    line-height: 0;
  }
  /* Out in the meadow, fading in or out: it can't be caught there. */
  .puff.far {
    pointer-events: none;
  }
  .puff:hover {
    filter: brightness(1.15) drop-shadow(0 0 3px #fff6b0);
  }
  .puff .sprite {
    display: inline-block;
  }
  .puff.burst .sprite {
    animation: wobble 0.5s steps(2, end) infinite;
  }
  @keyframes wobble {
    50% {
      transform: scale(1.12, 0.9);
    }
  }
  .puff.shimmer {
    animation: shimmer 1.2s steps(6, end) infinite;
  }
  @keyframes shimmer {
    to {
      filter: hue-rotate(360deg) drop-shadow(0 0 3px #fff);
    }
  }
  .shimmer-banner {
    position: absolute;
    top: 6px;
    left: 50%;
    transform: translateX(-50%);
    z-index: 9;
    padding: 4px 10px;
    background: #fff0fb;
    border: 2px solid #a050c0;
    color: #6a2080;
    font-weight: bold;
    pointer-events: none;
  }
  /* A drifting seed's name, over it while you hover it: catch it or let it pass. */
  .seed-tag {
    display: none;
    position: absolute;
    left: 50%;
    bottom: calc(100% + 2px);
    transform: translateX(-50%);
    padding: 3px 6px;
    background: #fbf1d6;
    border: 2px solid #5a3a1e;
    color: #3a2a1e;
    font-size: 12px;
    line-height: 1.2;
    white-space: nowrap;
    pointer-events: none;
  }
  .puff.seed:hover,
  .puff.seed:focus-visible {
    z-index: 8;
  }
  .puff.seed:hover .seed-tag,
  .puff.seed:focus-visible .seed-tag {
    display: block;
  }
  .puff.golden {
    animation: glint 0.6s steps(1, end) infinite;
  }
  @keyframes glint {
    50% {
      filter: drop-shadow(0 0 4px #fff6b0) brightness(1.3);
    }
  }
  .pop {
    position: absolute;
    z-index: 7;
    pointer-events: none;
    font-weight: bold;
    color: #fff2a0;
    text-shadow: 0 2px 0 #6b4a10;
    animation: rise 0.9s steps(9, end) forwards;
  }
  @keyframes rise {
    to {
      transform: translateY(-27px);
      opacity: 0;
    }
  }
  /* Pollen waiting on a flower: it bobs a pixel above the bloom. */
  .pollen {
    position: absolute;
    top: 6px;
    left: 50%;
    margin-left: -10px;
    pointer-events: none;
    line-height: 0;
    animation: bob 1s steps(1, end) infinite;
  }
  @keyframes bob {
    50% {
      transform: translateY(-3px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .puff.golden,
    .puff.shimmer,
    .puff.burst .sprite,
    .pollen,
    .pop {
      animation: none;
    }
  }
  .bee {
    position: absolute;
    z-index: 4;
    pointer-events: none;
    padding: 0;
    margin: 0;
    border: 0;
    background: none;
    box-shadow: none;
    transition:
      left var(--leg) linear,
      top var(--leg) linear;
  }
  .gatherer {
    position: absolute;
    z-index: 4;
    pointer-events: none;
  }
  .gatherer.left {
    transform: scaleX(-1);
  }
  /* Guard bees: gatherers in the hive's fighting colours. */
  /* Where a wasp will fly in, a few seconds before it does: a sign on the field's edge, blinking. */
  .wasp-warning {
    position: absolute;
    z-index: 7;
    line-height: 0;
    pointer-events: auto;
    animation: warn 0.6s steps(1, end) infinite;
    filter: drop-shadow(0 0 4px #ff6a3a);
  }
  @keyframes warn {
    50% {
      opacity: 0.5;
    }
  }
  /* A wasp: click to swat it. Its health shows in a bar under it once it takes more than one. */
  .wasp {
    position: absolute;
    z-index: 6;
    padding: 6px;
    margin: -6px 0 0 -6px;
    border: 0;
    background: none;
    box-shadow: none;
    min-width: 0;
    line-height: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    cursor: var(--cursor-swat);
    pointer-events: auto;
  }
  .wasp:hover .body {
    filter: drop-shadow(0 0 3px #ff8a70);
  }
  .wasp .body {
    display: block;
    animation: buzz 0.25s steps(1, end) infinite;
  }
  .wasp.left .body {
    transform: scaleX(-1);
  }
  .wasp .hp {
    display: block;
    width: 36px;
    height: 6px;
    background: #2b1d14;
    border: 2px solid #2b1d14;
  }
  .wasp .hp span {
    display: block;
    height: 100%;
    background: #e0504a;
  }
  /* Paused: everything on the field stops moving (a bee in flight lands on its next stop). */
  .field.paused :global(*) {
    animation-play-state: paused !important;
  }
  .gatherer span {
    display: block;
    animation: buzz 0.4s steps(1, end) infinite;
  }
  .bee.carrying span {
    filter: drop-shadow(0 3px 0 #f6c430);
  }
  .bee.rich span {
    filter: drop-shadow(0 3px 0 #f6c430) drop-shadow(0 0 3px #fff6b0);
  }
  .bee.left {
    transform: scaleX(-1);
  }
  .bee.clickable {
    pointer-events: auto;
    cursor: var(--cursor-point);
  }
  .bee:hover,
  .bee:active {
    background: none;
    box-shadow: none;
    transform: none;
  }
  .bee.left:hover,
  .bee.left:active {
    transform: scaleX(-1);
  }
  /* The picked bee wears a white ring, so you can follow it. */
  .bee.picked span {
    filter: drop-shadow(0 0 0 #fff) drop-shadow(1px 0 0 #fff) drop-shadow(-1px 0 0 #fff) drop-shadow(0 1px 0 #fff) drop-shadow(0 -1px 0 #fff);
  }
  /* The hive's warmth: an amber glow on warm patches, stronger the warmer they are. */
  .tile.warm::before {
    content: '';
    position: absolute;
    inset: 0;
    background: radial-gradient(circle, rgb(255 170 60 / var(--warm)) 0%, rgb(255 140 40 / calc(var(--warm) * 0.6)) 100%);
    pointer-events: none;
  }
  .tile.on-path::after {
    content: '';
    position: absolute;
    inset: 8px;
    border: 3px dashed #ffe06699;
    pointer-events: none;
  }
  .hive-tile {
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  /* The selected hive sits above its neighbours so its arrow isn't covered by the next patch. */
  .tile.hive-selected {
    z-index: 3;
  }
  /* Arrow on the hive's edge pointing along the bee's path (the sprite points right). */
  .facing {
    position: absolute;
    display: flex;
    line-height: 0;
    animation: nudge 0.9s ease-in-out infinite alternate;
  }
  .facing.right {
    right: -34px;
    top: 50%;
    --turn: 0deg;
    --dx: 3px;
    --dy: 0px;
  }
  .facing.left {
    left: -34px;
    top: 50%;
    --turn: 180deg;
    --dx: -3px;
    --dy: 0px;
  }
  .facing.down {
    bottom: -34px;
    left: 50%;
    --turn: 90deg;
    --dx: 0px;
    --dy: 3px;
  }
  .facing.up {
    top: -34px;
    left: 50%;
    --turn: -90deg;
    --dx: 0px;
    --dy: -3px;
  }
  .facing.right,
  .facing.left {
    margin-top: -12px;
  }
  .facing.down,
  .facing.up {
    margin-left: -12px;
  }
  @keyframes nudge {
    from {
      transform: rotate(var(--turn));
    }
    to {
      transform: translate(var(--dx), var(--dy)) rotate(var(--turn));
    }
  }
  .bee span {
    display: block;
    /* A hover in whole art pixels (no tilt), so the bee stays on the same pixel grid as the rest. */
    animation: buzz 0.5s steps(1, end) infinite;
  }
  @keyframes buzz {
    0% {
      transform: translate(0, 0);
    }
    25% {
      transform: translate(0, -3px);
    }
    50% {
      transform: translate(-3px, -3px);
    }
    75% {
      transform: translate(-3px, 0);
    }
  }
  /* Where a seed would go: shown only on the patch under the pointer, not on every empty one. */
  .plant-hint {
    visibility: hidden;
    display: flex;
    flex-direction: column;
    align-items: center;
    align-self: center;
    gap: 3px;
    color: #ffe066;
    font-size: 0.8rem;
    text-shadow: 2px 2px 0 var(--ink);
  }
</style>
