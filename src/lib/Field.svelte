<script lang="ts">
  // The open 7x7 field, with the hive in the middle. Flowers stand right in the soil; click a patch to inspect it.
  import { untrack } from 'svelte'
  import { fade } from 'svelte/transition'
  import Flower from './Flower.svelte'
  import DoorRing from './DoorRing.svelte'
  import { NOTES, NOTES_KEPT } from './bells'
  import { HEARTS } from './thorns'
  import { ringBell } from './sound.svelte'
  import HiveSprite from './HiveSprite.svelte'
  import PixelSprite from './PixelSprite.svelte'
  import Sunbeams from './Sunbeams.svelte'
  import { BEE_SPRITES, GATHERER_SPRITES, ICONS } from './icons'
  import { FLAME_FRAMES, FLAME_H, FLAME_STEPS, FLAME_W, flameStrip } from './flameSprite'
  import { BREAK_SECONDS, FIELD_SIDE, formatDuration, formatNumber } from './economy'
  import { beeSpecies, dewWorth, rumbleSeconds } from './hives'
  import { type Hive,
    bedsOn, firesReaching, flightWounds, pathFlight, stopOf, stopSeconds, tooHeavy, dewReady, takeDew, beeColours, beeFlight, bellAt, doorsOn, pathSteps, dyeAt, catchPuff, puffWeight, hiveOn, nextPathSteps, pathCells, pathCloses, inBloom, isTaken, pollenReady, plotFill, onBeePaths, puffInField, puffShown, puffSpot, growthProgress,
    plotTimeToBloom, honeyMultipliers, driftingSeedLabel, seedUseful, type Puff,
  } from './game'
  import { type SpeciesId, family, familyOf } from './species'
  import { GLOWS, type Colour } from './light'
  import { beesCame, act, game, pathDraft, pickedBee } from './store.svelte'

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

  /** A path being drawn: its hive, and the patches its next step may take. */
  const drawHive = $derived(pathDraft.hive !== null ? hiveOn(game, pathDraft.hive) : undefined)
  const steps = $derived(drawHive ? nextPathSteps(game, drawHive, pathDraft.cells) : [])
  /** In a mode (planting, moving, drawing a path), bees let clicks through to the patches below. */
  const busy = $derived(plantMode || movingFrom !== null || !!drawHive)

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
    return pathCells(game, pickedHive, bee.path)
  })
  const multipliers = $derived(honeyMultipliers(game))
  /** The middle of a patch, in pixels across the field. */
  const middle = (i: number) => `${GAP + (i % FIELD_SIDE) * (TILE + GAP) + TILE / 2},${GAP + Math.floor(i / FIELD_SIDE) * (TILE + GAP) + TILE / 2}`
  /** The lilies that are doors, each patch to its twin's. */
  const doors = $derived(doorsOn(game))
  /** The glow of each kind's door. */
  const DOOR_GLOWS: Partial<Record<SpeciesId, string>> = {
    'madonna-lily': '#ffffff', 'easter-lily': '#ffe27a', 'tiger-lily': '#ff8a2b',
    'stargazer-lily': '#ff5fa8', 'regal-lily': '#b27bff', 'golden-rayed-lily': '#ffc400',
  }
  /**
   * The lines of a path: from the hive, broken off at each door and on from its twin, and home again
   * if it ends beside the hive. What lies past where the thorns turn the bee home is `lost`.
   */
  function pathLines(key: string, hive: Hive, p: number[]) {
    const reach = pathFlight(game, hive, p).length - 1
    const lines = [{ lost: false, at: [hive.at] }]
    let n = 0
    for (const { at, out } of pathSteps(game, hive, p)) {
      const line = lines[lines.length - 1]
      if (++n > reach && !line.lost) lines.push({ lost: true, at: [line.at[line.at.length - 1]] })
      lines[lines.length - 1].at.push(at)
      if (out !== at) lines.push({ lost: ++n > reach, at: [out] })
    }
    if (pathCloses(game, hive, p)) lines[lines.length - 1].at.push(hive.at)
    return lines.filter((l) => l.at.length > 1).map((l, k) => ({ key: `${key}-${k}`, lost: l.lost, points: l.at.map(middle).join(' ') }))
  }
  /** The steps of the path being drawn. */
  const drafted = $derived(drawHive ? pathSteps(game, drawHive, pathDraft.cells) : [])
  const stepOf = (i: number) => drafted.findIndex((x) => x.at === i || x.out === i)
  /** The line of the path being drawn, or else of the picked bee's path; none when no bee is picked. */
  const lines = $derived.by(() => {
    if (drawHive) return pathLines('draft', drawHive, pathDraft.cells)
    const bee = pickedHive && pickedBee.k !== null ? pickedHive.bees[pickedBee.k] : undefined
    if (!pickedHive || !bee) return []
    return pathLines(`${pickedHive.at}-${pickedBee.k}`, pickedHive, bee.path)
  })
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
  /** A bee that flew through coloured light glows in it (see beeColours). */
  const dye = $derived(dyeAt(game))
  const glowOf = (colours: Colour[]) =>
    colours.map((c) => `drop-shadow(0 0 2px ${GLOWS[c]}) drop-shadow(0 0 4px ${GLOWS[c]}) drop-shadow(0 0 9px ${GLOWS[c]})`).join(' ')
  /** Every bee, drawn over the patch it is flying to, facing left when that lies left of its last stop. */
  const bees = $derived(
    game.hives.flatMap((hive) =>
      hive.bees.flatMap((bee, k) => {
        if (bee.asleep) return []
        const flight = beeFlight(game, hive, bee)
        const stop = stopOf(bee, flight)
        const { at: target, hop } = flight[stop]
        /** The hearts it has now, once it has passed a rose, and how many that last patch gave or took. */
        const wounds = flightWounds(game, flight)
        const hearts = wounds[stop].met.length ? wounds[stop].hearts : undefined
        const pricked = stop ? wounds[stop].hearts - wounds[stop - 1].hearts : 0
        /** The last bells it has rung since it left home, and the one it rang just now. */
        const rung = flight.slice(0, stop).flatMap(({ at }) => bellAt(game, at) ?? []).slice(-NOTES_KEPT)
        const ringing = stop && bellAt(game, flight[stop - 1].at) ? flight[stop - 1].at : undefined
        const from = flight[(stop - 1 + flight.length) % flight.length].at
        return [{ key: `${hive.at}-${k}`, hive: hive.at, target, hop, stop, rung, ringing, hearts, pricked, from, way: flight.map((x) => x.at).join(), stops: flight.length, carrying: !!bee.dust || !!bee.bag?.length, rich: !!bee.dust?.rich, glow: glowOf(beeColours(game, hive, bee, dye)[stop]), species: beeSpecies(hive).id, left: target % FIELD_SIDE < from % FIELD_SIDE, leg: stopSeconds(hive, flight[stop]), k }]
      }),
    ),
  )
  /** The stop each bee was last seen flying to: when that changes over a bell, the bell rings. */
  const seenAt = new Map<string, number>()
  let fieldBox = $state<HTMLElement>()
  /** A flower swings, a pixel of its art at a time. */
  const sway = (at: number) => fieldBox?.querySelectorAll('.tile')[at]?.querySelector('.plant svg')
    ?.animate(['0', '3px', '-3px', '3px', '-3px', '0'].map((translate) => ({ translate })), { duration: 600, easing: 'steps(1, end)' })
  $effect(() => {
    for (const b of bees) {
      const was = seenAt.get(b.key)
      if (was === b.stop) continue
      seenAt.set(b.key, b.stop)
      // It has been everywhere between the two: what it brought there counts from now on, as long as it flies this way.
      const been = beesCame[b.key]?.way === b.way ? beesCame[b.key].stops : []
      const now = [...been]
      if (was !== undefined) for (let k = was % b.stops; k !== b.stop; k = (k + 1) % b.stops) if (!now.includes(k)) now.push(k)
      if (now.length !== been.length || beesCame[b.key]?.way !== b.way) beesCame[b.key] = { way: b.way, stops: now }
      if (was === undefined) continue
      if (b.pricked) {
        // A rose's thorns, or its balm: the hearts rise from it, and it shakes.
        untrack(() => popUp(spotStyle(b.from % FIELD_SIDE, Math.floor(b.from / FIELD_SIDE), -15, 24), b.pricked > 0 ? '+' : '−', b.pricked))
        sway(b.from)
      }
      if (b.ringing === undefined) continue
      ringBell(game.plots[b.ringing]!.species)
      sway(b.ringing)
    }
  })

  /** Where the bee is drawn: over the patch it is flying to. */
  const TILE = 100
  const GAP = 6
  function beeSpot(target: number, k: number): string {
    const [r, c] = [Math.floor(target / FIELD_SIDE), target % FIELD_SIDE]
    // Down the middle of the patch (the sprite is 42 wide), each bee of a hive a little lower than the
    // last, so two on the same patch don't cover each other.
    return `left: ${GAP + c * (TILE + GAP) + (TILE - 42) / 2}px; top: ${GAP + r * (TILE + GAP) + 8 + 7 * k}px`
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
          sprite: GATHERER_SPRITES[beeSpecies(hive).id][g.load.length > 0 ? 'full' : 'empty'],
          left: toX < g.x - 0.01,
          style: `left: ${snap(GAP + g.x * (TILE + GAP) + TILE / 2 - 15)}px; top: ${snap(GAP + g.y * (TILE + GAP) + TILE / 2 - 18)}px`,
        }]
      }),
    ),
  )

  /** Where a puff is drawn, snapped to the 3px art grid (its 7x6 sprite centred on its spot). */
  /** Where something at (x, y) patches is drawn, its middle offset by (dx, dy) pixels, on the pixel grid. */
  function spotStyle(x: number, y: number, dx: number, dy: number): string {
    const snap = (v: number) => Math.round(v / 3) * 3
    return `left: ${snap(GAP + x * (TILE + GAP) + TILE / 2 - dx)}px; top: ${snap(GAP + y * (TILE + GAP) + TILE / 2 - dy)}px`
  }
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


  function puffStyle(p: Puff): string {
    const [x, y] = puffSpot(p)
    const snap = (v: number) => Math.round(v / 3) * 3
    return `left: ${snap(GAP + x * (TILE + GAP) + TILE / 2 - 10)}px; top: ${snap(GAP + y * (TILE + GAP) + TILE / 2 - 9)}px`
  }

  /** "+honey" labels rising from where a puff was caught, or above the hive, for a moment. */
  let pops = $state<{ id: string; style: string; text: string; hearts: number }[]>([])
  let popId = 0
  function popUp(style: string, text: string, hearts = 0) {
    const pop = { id: `p${popId++}`, style, text, hearts }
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
    popUp(style, p.seed ? '+1 seed' : kind === 'burst' ? 'Pop!' : `+${formatNumber(game.honey - before)}${kind === 'shimmer' ? ' Shimmer!' : ''}`)
  }

  /** A dewdrop clicked: the flower grows at once, and how long that would have taken rises from it. */
  function dewIt(i: number) {
    if (!takeDew(game, i).ok) return
    popUp(spotStyle(i % FIELD_SIDE, Math.floor(i / FIELD_SIDE), 12, 40), `+${dewWorth(game.hives[0])}s`)
  }

  /** A puff's sprite: its kind's. */
  const puffSprite = (p: Puff) =>
    p.seed ? ICONS.windSeed : p.golden ? ICONS.goldenPuff : p.kind === 'burst' ? ICONS.burstPuff : p.kind === 'swift' ? ICONS.swiftPuff
    : p.kind === 'shimmer' ? ICONS.shimmerPuff : ICONS.puff
  /** Swift pollen points the way it streaks. */
  const swiftTurn = (p: Puff) => `transform: rotate(${Math.round((Math.atan2(p.to[1] - p.from[1], p.to[0] - p.from[0]) * 180) / Math.PI)}deg)`
  const puffTitle = (p: Puff) => `${puffWhat(p)}${game.hives[0]?.gatherers?.length && tooHeavy(game, p) ? '. Too heavy for your gatherers' : ''}`
  const puffWhat = (p: Puff) =>
    p.golden ? 'Golden pollen: click to catch it'
    : p.kind === 'burst' ? 'A burst puff: click to pop it, then catch the bits'
    : p.kind === 'swift' ? 'Swift pollen: quick! Click to catch it'
    : p.kind === 'shimmer' ? 'Shimmering pollen: catch it and the meadow shimmers'
    : `${formatNumber(p.honey)} pollen on the wind, weight ${puffWeight(p)}: click to take it to the hive`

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

  /** The hive trembles for the last three seconds before it rumbles, and shakes for the very last. */
  const tremble = $derived.by(() => {
    const left = game.nextRumble
    if (left === undefined || game.paused || !game.hives[0] || !Number.isFinite(rumbleSeconds(game.hives[0]))) return 0
    return left < 1 ? 2 : left < 3 ? 1 : 0
  })

  // The hive rumbles (Rumbling hive): the field gives a small shake each time the count goes up.
  let seenRumbles = game.rumbles ?? 0
  let shaking = $state(false)
  $effect(() => {
    const n = game.rumbles ?? 0
    if (n <= seenRumbles) {
      seenRumbles = n
      return
    }
    seenRumbles = n
    shaking = false
    requestAnimationFrame(() => (shaking = true))
    const t = setTimeout(() => (shaking = false), 500)
    return () => clearTimeout(t)
  })

  function onkey(e: KeyboardEvent, i: number) {
    // While a path is drawn, Enter finishes it (the app's keys), so only Space picks the patch.
    if (e.key === ' ' || (e.key === 'Enter' && !drawHive)) {
      e.preventDefault()
      onselect(i)
    }
  }
</script>

{#snippet flames(layer: 'back' | 'front', at: number, left: number)}
  {@const step = Math.min(FLAME_STEPS, Math.floor((1 - left / BREAK_SECONDS) * (FLAME_STEPS + 1)))}
  <div
    class="flames"
    aria-hidden="true"
    style="width: {FLAME_W * 3}px; height: {FLAME_H * 3}px; background-image: url(&quot;{flameStrip(layer, firesReaching(game, at), Math.max(0, step))}&quot;); background-size: {FLAME_W * 3 * FLAME_FRAMES}px {FLAME_H * 3}px; --frames: {FLAME_FRAMES}; --strip: -{FLAME_W * 3 * FLAME_FRAMES}px; animation-delay: -{(at % 5) * 0.22}s"
  ></div>
{/snippet}

<div class="border">
  <div class="field" bind:this={fieldBox} class:paused={game.paused} class:shaking style="--side: {FIELD_SIDE}">
    {#each game.plots as flower, i (i)}
      {@const progress = flower ? growthProgress(flower) : 0}
      {@const hive = hiveOn(game, i)}
      <div
        class="tile soil"
        class:selected={selected === i}
        class:on-path={!drawHive && path.includes(i)}
        class:step={steps.includes(i)}
        class:drawn={stepOf(i) >= 0}
        class:twin={selected !== null && doors.get(selected) === i}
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
          <div class="plant hive-tile" title="The hive">
            <div class="shadow"></div>
            <HiveSprite {hive} {tremble} />
          </div>
        {:else if flower}
          <div
            class="plant"
            class:spurt={flower.spurt !== undefined && progress < 1}
            title={flower.breaking !== undefined ? `The break is reaching it: it breaks in ${formatDuration(flower.breaking)}` : undefined}
          >
            <div class="shadow"></div>
            {#if doors.has(i)}<DoorRing hue={DOOR_GLOWS[flower.species]!} />{/if}
            <!-- A tulip the break is reaching: the fire of the broken tulips beside it climbs round it as its break comes. -->
            {#if flower.breaking !== undefined}{@render flames('back', i, flower.breaking)}{/if}
            <Flower species={flower.species} {progress} scale={3} />
            {#if flower.breaking !== undefined}{@render flames('front', i, flower.breaking)}{/if}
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
        {#if stepOf(i) >= 0}
          <div class="chip step-number">{stepOf(i) + 1}</div>
        {/if}
        {#if isTarget(i)}
          <div class="chip target">{flower ? 'Swap' : 'Move'}</div>
        {/if}
      </div>
    {/each}
    <Sunbeams tile={TILE} gap={GAP} />
    <svg class="paths" aria-hidden="true" width={GAP + FIELD_SIDE * (TILE + GAP)} height={GAP + FIELD_SIDE * (TILE + GAP)}>
      {#each lines as l (l.key)}
        <polyline points={l.points} class:lost={l.lost} />
      {/each}
    </svg>
    {#each bees as b (b.key)}
      <button
        class="bee"
        class:carrying={b.carrying}
        class:rich={b.rich}
        class:left={b.left}
        class:hop={b.hop}
        class:picked={pickedBee.hive === b.hive && pickedBee.k === b.k}
        class:clickable={!busy}
        style="{beeSpot(b.target, b.k)}; --leg: {b.leg}s{b.glow ? `; filter: ${b.glow}` : ''}"
        title="Bee {b.k + 1}: click to see its path"
        aria-label="Bee {b.k + 1} of a hive: see its path"
        tabindex={busy ? -1 : 0}
        onclick={() => onbee(b.hive, b.k)}
      >
        <span><PixelSprite grid={BEE_SPRITES[b.species]} scale={3} /></span>
        {#if b.hearts !== undefined}
          <em class="life" aria-hidden="true">{#each { length: HEARTS } as _, n (n)}<PixelSprite grid={n < b.hearts ? ICONS.life : ICONS.lostLife} scale={2} />{/each}</em>
        {/if}
        {#if b.rung.length}
          <em class="tune" aria-hidden="true">{#each b.rung as id, n (n)}<i style="background: {NOTES[id]!.hue}"></i>{/each}</em>
        {/if}
      </button>
    {/each}
    {#each gatherers as g (g.key)}
      <div class="gatherer" class:left={g.left} style={g.style} title="A gatherer bee" transition:fade={{ duration: 250 }}>
        <span><PixelSprite grid={g.sprite} scale={3} /></span>
      </div>
    {/each}
    {#if !busy && !game.paused}
      {#each game.plots as _, i (i)}
        {#if dewReady(game, i)}
          <button
            class="puff dew"
            style={spotStyle(i % FIELD_SIDE, Math.floor(i / FIELD_SIDE), 10, 42)}
            title="A dewdrop: click it to help the flower grow"
            aria-label="Click the dewdrop"
            onclick={(e) => { e.stopPropagation(); dewIt(i) }}
            onkeydown={(e) => e.stopPropagation()}
            in:fade={{ duration: 200 }}
          >
            <span class="sprite"><PixelSprite grid={ICONS.dew} scale={3} /></span>
          </button>
        {/if}
      {/each}
    {/if}
    {#each game.paused ? [] : game.puffs as p (p.id)}
      <button
        class="puff"
        class:golden={p.golden}
        class:burst={p.kind === 'burst'}
        class:bit={p.kind === 'bit'}
        class:shimmer={p.kind === 'shimmer'}
        class:seed={!!p.seed}
        class:useful={seedUseful(game, p)}
        class:unknown={!!p.seed && !game.codex.includes(p.seed)}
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
      <div class="pop" class:hearts={pop.hearts} class:hurt={pop.hearts < 0} style={pop.style}>{pop.text}{#each { length: Math.abs(pop.hearts) } as _, k (k)}<PixelSprite grid={ICONS.life} scale={3} />{/each}</div>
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
  /* A light veil, not a filter: a filter would put the flower under the sunbeams. */
  .tile:hover::after,
  .tile:focus-visible::after {
    content: '';
    position: absolute;
    inset: 0;
    background: rgba(255, 255, 220, 0.1);
    pointer-events: none;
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
  /* Flames of the break: a strip of frames, shown one after the other (flameSprite.ts). */
  .flames {
    position: absolute;
    left: 0;
    bottom: 0;
    image-rendering: pixelated;
    background-repeat: no-repeat;
    pointer-events: none;
    animation: flames 0.88s steps(var(--frames)) infinite;
  }
  @keyframes flames {
    to {
      background-position-x: var(--strip);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .flames {
      animation: none;
    }
  }
  /* Petals on the ground where a rose fell. */
  /* Flowers and what hangs on them stand over the sunbeams. */
  .plant,
  .chip,
  .pollen {
    z-index: 1;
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
  /* A dewdrop on a sprout: under the pollen drifting by, with room round it to hit. */
  .puff.dew {
    z-index: 5;
    padding: 9px;
    margin: -9px 0 0 -9px;
  }
  .puff.dew .sprite {
    animation: hang 1.2s steps(2, end) infinite;
  }
  @keyframes hang {
    50% {
      transform: translateY(3px);
    }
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
  /* A growth spurt: the sprout stretches up, glowing green. */
  .plant.spurt {
    transform-origin: 50% 100%;
    animation: spurt 0.5s steps(3, end) infinite alternate;
  }
  @keyframes spurt {
    to {
      transform: scale(0.94, 1.14);
      filter: brightness(1.25) drop-shadow(0 0 4px #b8ff70);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .plant.spurt {
      animation: none;
      filter: brightness(1.25) drop-shadow(0 0 4px #b8ff70);
    }
  }
  /* A seed that can give a flower still to find: a soft glow. */
  .puff.useful .sprite {
    animation: useful 1.6s steps(6, end) infinite alternate;
  }
  @keyframes useful {
    from {
      filter: drop-shadow(0 0 2px #fff6b0);
    }
    to {
      filter: drop-shadow(0 0 3px #fff6b0) drop-shadow(0 0 7px #ffe070) brightness(1.15);
    }
  }
  /* A seed of a flower you have never seen: bright as a lantern, over everything else. */
  .puff.unknown {
    z-index: 8;
  }
  .puff.unknown::before {
    content: '';
    position: absolute;
    inset: -18px;
    border-radius: 50%;
    background: radial-gradient(circle, #fffbe0e6 0 22%, #ffe070a0 42%, #ffe07000 70%);
    animation: lantern 1.2s steps(6, end) infinite alternate;
    pointer-events: none;
  }
  .puff.unknown .sprite {
    position: relative;
  }
  @keyframes lantern {
    from {
      transform: scale(0.85);
    }
    to {
      transform: scale(1.15);
    }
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
  .pop.hearts {
    display: flex;
    align-items: center;
    gap: 3px;
    line-height: 0;
    color: #b8ff8a;
  }
  .pop.hurt {
    color: #ff9aa4;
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
  .field.shaking {
    animation: rumble 0.45s steps(1) 1;
  }
  @keyframes rumble {
    0% { translate: 2px 0; }
    20% { translate: -2px 1px; }
    40% { translate: 2px -1px; }
    60% { translate: -1px 0; }
    80% { translate: 1px 1px; }
    100% { translate: 0 0; }
  }
  @media (prefers-reduced-motion: reduce) {
    .field.shaking,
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
  /* The notes of the tune a bee has rung so far, in order from the left, over its head. */
  .tune {
    position: absolute;
    left: 50%;
    bottom: 100%;
    translate: -50% 0;
    display: flex;
    gap: 3px;
  }
  .bee.left .tune {
    transform: scaleX(-1);
  }
  /* The hearts it has left, over its head, once it has met a rose. */
  .life {
    position: absolute;
    left: 50%;
    bottom: calc(100% + 1px);
    translate: -50% 0;
    display: flex;
    gap: 2px;
    padding: 2px;
    line-height: 0;
    background: #2b1d14d0;
  }
  .bee.left .life {
    transform: scaleX(-1);
  }
  .tune i {
    width: 9px;
    height: 9px;
    border: 3px solid var(--ink);
    box-sizing: content-box;
  }
  /* Through a lily: it vanishes into one and comes out of its twin. */
  .bee.hop {
    transition: none;
    animation: emerge 0.5s ease-out;
  }
  @keyframes emerge {
    0% {
      scale: 0;
    }
  }
  .tile.twin::after {
    content: '';
    position: absolute;
    inset: 0;
    border: 3px dashed #fff;
    pointer-events: none;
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
  /* Paused: everything on the field but the light stops moving (a bee in flight lands on its next stop). */
  .field.paused :global(*:not(.motes line)) {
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
  /* The picked bee's path: a bright dashed line from the hive and back, marching. */
  .paths {
    position: absolute;
    left: 0;
    top: 0;
    z-index: 2;
    pointer-events: none;
  }
  .paths polyline {
    fill: none;
    stroke-linejoin: round;
    stroke: #ffe066;
    stroke-width: 5;
    stroke-dasharray: 10 8;
    animation: march 0.8s linear infinite;
  }
  /* Past where the thorns turn the bee home. */
  .paths polyline.lost {
    opacity: 0.35;
    animation: none;
  }
  @keyframes march {
    to {
      stroke-dashoffset: -18;
    }
  }
  /* While a path is drawn: the patches its next step may take glow, and drawn ones are numbered. */
  .tile.step::after {
    content: '';
    position: absolute;
    inset: 0;
    background: #fff6;
    border: 3px solid #ffe066;
    pointer-events: none;
  }
  .tile.drawn::after {
    content: '';
    position: absolute;
    inset: 8px;
    border: 3px solid #ffe066;
    pointer-events: none;
  }
  .chip.step-number {
    position: absolute;
    top: 6px;
    left: 6px;
    z-index: 3;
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
