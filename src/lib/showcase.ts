// Gardens laid out to show one family's power each, opened with ?garden=<family> (daisy, tulip, rose, lily, bell,
// iris, orchid). Every other flower in them is a plain one whose own power never comes round. ?garden=endgame opens
// the garden at its end: every cell of the honeycomb learnt and every family at its finest, woven through each other.
import { HIVE, SIDE, grow, isOpen, newGarden, sprout, type Garden } from './garden'
import { FAMILIES, SPECIES, familyOf, speciesIn, type FamilyId, type SpeciesId } from './species'
import { CELLS, type Ranks } from './skills'
import { POLLEN_KINDS } from './pollen'

/** Where the shown family's flowers stand, as [row, column] in the 9 by 9 garden; the hive is at [4, 4]. */
const LAYOUTS: Record<FamilyId, [number, number][]> = {
  // Rings that overlap at the corners.
  daisy: [[1, 1], [1, 6], [3, 3], [6, 1], [6, 6], [7, 3]],
  // A diamond round the hive: wherever the light slants in, it runs all the way round.
  tulip: [[1, 4], [4, 7], [7, 4], [4, 1]],
  // A loop of six with three irises the light can come down to: from each it runs all the way round.
  iris: [[0, 1], [0, 4], [3, 4], [3, 7], [8, 7], [8, 1]],
  // Roses near the west edge, their petals blowing east over the garden.
  rose: [[0, 0], [2, 1], [4, 0], [6, 2], [8, 0]],
  // Few lilies, far apart, so their streams run long.
  lily: [[0, 2], [2, 7], [5, 1], [8, 6], [7, 3]],
  // A tune from east to west: a C major chord, a climb to the high C, down again, and the chord to end on.
  bell: [[8, 8], [6, 8], [4, 8], [6, 7], [4, 6], [1, 5], [2, 4], [3, 3], [4, 2], [8, 0], [6, 0], [4, 0], [1, 0]],
  // Orchids among daisies, tulips and irises: where a walk stops, their pulses go out.
  orchid: [[1, 1], [1, 7], [7, 1], [7, 7]],
}

/**
 * The garden at its end: the whole honeycomb learnt, and the seven families at their finest kinds, woven so no two of
 * a family stand side by side, even corner to corner; so every power has others round it to wake.
 */
function endgame(): Garden {
  const ranks: Ranks = {}
  for (const c of CELLS) ranks[c.skill] = Math.max(ranks[c.skill] ?? 0, c.n)
  return woven(ranks)
}

/** The seven families at their finest, woven through each other, with the skills given. */
function woven(ranks: Ranks): Garden {
  const s = newGarden()
  s.ranks = ranks
  for (let at = 0; at < SIDE * SIDE; at++) {
    if (at === HIVE) continue
    const [r, c] = [Math.floor(at / SIDE), at % SIDE]
    s.plots[at] = sprout(speciesIn(FAMILIES[(r * 3 + c) % FAMILIES.length].id)[0].id, 1)
  }
  for (const f of FAMILIES) grow(s, f.id)
  s.codex = SPECIES.map((x) => x.id)
  s.unseen = []
  s.pollens = POLLEN_KINDS.map((k) => k.id)
  s.pollen = 1e33
  s.seed = null
  return s
}

/**
 * Gardens for the weather, opened with ?garden=wind, sun, rain, shimmer or pollen: the woven garden, its flowers' powers held back, and
 * the weather coming round every few seconds; silver whirlwinds, a sunbeam, showers with lightning, or shimmering puffs.
 */
const WEATHER: Record<string, Ranks> = {
  wind: { gusts: 3 },
  sun: { sunbeam: 3 },
  rain: { rain: 3, lightning: 3 },
  shimmer: { shimmer: 1 },
  // Not weather, but for the eye as well: pollen in every colour, sparks, seeds, spring and butterflies, with bees to set them off.
  pollen: { colours: 4, painted: 1, spark: 2, 'spark-chain': 1, bloom: 2, 'wide-bloom': 1, wave: 2, 'wide-wave': 2, comet: 2, 'long-comet': 2, 'golden-scent': 1, gatherers: 4, wings: 2 },
}
function weather(name: string): Garden {
  const s = woven({ pollen: 1, buds: 1, land: 3, ...WEATHER[name] })
  for (const f of FAMILIES) s.powers[f.id] = -1e12
  s.weather!.soon = true
  s.nextShimmer = 2
  ;[s.weather!.nextTwister, s.weather!.nextSun, s.weather!.nextRain] = [1, 1, 1]
  return s
}

/** Lightning to look at closely, opened with ?garden=lightning: the smallest garden, so drawn largest, and every two seconds a bolt on the flower right of the hive. */
function lightning(): Garden {
  const s = woven({})
  s.plots = s.plots.map((p, at) => (isOpen(s, at) ? p : null))
  s.weather!.strikes = HIVE + 1
  s.nextWild = 1e9
  return s
}

/**
 * An orchid's spark to look at closely, opened with ?garden=spark: every four seconds one orchid sends off one spark, always
 * along the same way to the same daisy, which uses its power. No other power comes round.
 */
function spark(): Garden {
  const ranks: Ranks = { land: 1 }
  for (const f of FAMILIES) ranks[`kind-${f.id}`] = speciesIn(f.id).length - 1
  const s = woven(ranks)
  s.plots = s.plots.map((p, at) => (isOpen(s, at) ? p : null))
  for (const f of FAMILIES) s.powers[f.id] = -1e12
  const from = s.plots.findIndex((p) => p && familyOf(p.species) === 'orchid')
  s.weather!.walk = { from, seed: 586006, next: 1.5 }
  s.nextWild = 1e9
  return s
}

/**
 * The bells' song to look at closely, opened with ?garden=bells: bells alone, in twos and in threes among daisies, their
 * song sung over and over with a short pause, and nothing else.
 */
function bells(): Garden {
  const ranks: Ranks = { land: 2, 'spread-bell': 1 }
  for (const f of FAMILIES) ranks[`kind-${f.id}`] = speciesIn(f.id).length - 1
  const s = woven(ranks)
  s.plots = s.plots.map((p, at) => (p && isOpen(s, at) ? sprout(speciesIn('daisy').at(-1)!.id, 1) : null))
  for (const [r, c] of [[6, 7], [4, 6], [2, 5], [5, 5], [1, 3], [3, 2], [6, 2], [1, 1], [4, 1], [7, 1]]) s.plots[r * SIDE + c] = sprout(speciesIn('bell').at(-1)!.id, 1)
  for (const f of FAMILIES) s.powers[f.id] = -1e12
  s.weather!.song = 1.5
  s.nextWild = 1e9
  return s
}

/**
 * One special pollen to look at closely, opened with ?garden=spring, butterfly or seeds: every six seconds it is caught, and
 * nothing else happens.
 */
const SHOWS = { spring: 'wave', butterfly: 'comet', seeds: 'bloom' } as const
function pollen(kind: 'bloom' | 'wave' | 'comet'): Garden {
  const s = woven({ pollen: 1, land: 2, colours: 4, [kind]: 1, [`wide-${kind}`]: 1, ...(kind === 'comet' ? { 'long-comet': 2 } : {}), 'golden-scent': 1 } as Ranks)
  s.plots = s.plots.map((p, at) => (isOpen(s, at) ? p : null))
  for (const f of FAMILIES) s.powers[f.id] = -1e12
  // No pollen carries it by itself: only the showcase sends it.
  s.gaps = { [kind]: 1e9 }
  s.weather!.shows = { kind, next: 2 }
  s.nextWild = 1e9
  return s
}

/** A shimmer without end, opened with ?garden=dark, with all else that can happen over the garden going on under its dark. */
function dark(): Garden {
  const s = woven({ pollen: 1, land: 2, colours: 4, bloom: 1, 'wide-bloom': 1, wave: 1, 'wide-wave': 1, comet: 1, 'long-comet': 2, spark: 2, 'spark-chain': 1, 'golden-scent': 1, rain: 3, lightning: 3, sunbeam: 3, gusts: 3, gatherers: 4, wings: 2 })
  s.plots = s.plots.map((p, at) => (isOpen(s, at) ? p : null))
  s.shimmer = 1e9
  Object.assign(s.weather!, { soon: true, nextRain: 2, nextSun: 1, nextTwister: 3, shows: { kind: 'bloom', next: 2, turns: true } })
  return s
}

/** The bees that call, and the emerald bees, opened with ?garden=callers; and the night bees' game with ?garden=night, a shimmer every few seconds. */
function callers(): Garden {
  const s = woven({ pollen: 1, land: 2, colours: 4, spark: 1, bloom: 1, wave: 1, comet: 1, gatherers: 3, pollinators: 2, scouts: 2, 'scout-trips': 2, 'orchid-bees': 2, 'orchid-scent': 2, 'orchid-quick': 2, 'mason-bees': 1, 'mason-quick': 2, 'emerald-bees': 2, 'emerald-gems': 2 })
  s.plots = s.plots.map((p, at) => (isOpen(s, at) ? p : null))
  for (const f of FAMILIES) s.powers[f.id] = -1e12
  s.gaps = { spark: 1e9, bloom: 1e9, wave: 1e9, comet: 1e9 }
  return s
}
function night(): Garden {
  const s = woven({ pollen: 1, land: 2, colours: 4, shimmer: 1, 'night-bees': 1, 'night-glow': 1, gatherers: 3 })
  s.plots = s.plots.map((p, at) => (isOpen(s, at) ? p : null))
  for (const f of FAMILIES) s.powers[f.id] = -1e12
  s.weather!.soon = true
  s.nextShimmer = 2
  return s
}

/** A showcase garden for a family's power, the garden at its end, a garden for the weather, or none. Their meadows are awake. */
export function showcase(name: string): Garden | null {
  const s = shownAs(name)
  if (s) s.made = 1e18
  return s
}
function shownAs(name: string): Garden | null {
  if (name === 'endgame') return endgame()
  if (name === 'lightning') return lightning()
  if (name === 'spark') return spark()
  if (name === 'bells') return bells()
  if (name === 'dark') return dark()
  if (name === 'callers') return callers()
  if (name === 'night') return night()
  if (name in SHOWS) return pollen(SHOWS[name as keyof typeof SHOWS])
  if (WEATHER[name]) return weather(name)
  const shown = FAMILIES.find((f) => f.id === name)?.id
  if (!shown) return null
  const filler: FamilyId = shown === 'daisy' ? 'tulip' : 'daisy'
  const s = newGarden()
  // The grand garden, each family at its finest kind, so its power comes round often.
  const ranks: Ranks = { pollen: 1, buds: 1, land: 3 }
  for (const f of FAMILIES) ranks[`kind-${f.id}`] = speciesIn(f.id).length - 1
  // And the shown family's power as far as it goes.
  for (const c of CELLS) if (c.skill.endsWith(`-${shown}`) && /^(spread|sparks|split)-/.test(c.skill)) ranks[c.skill] = Math.max(ranks[c.skill] ?? 0, c.n)
  s.ranks = ranks
  const finest = (f: FamilyId): SpeciesId => speciesIn(f).at(-1)!.id
  for (let at = 0; at < SIDE * SIDE; at++) if (at !== 40) s.plots[at] = sprout(finest(filler), 1)
  for (const [r, c] of LAYOUTS[shown]) s.plots[r * SIDE + c] = sprout(finest(shown), 1)
  for (const f of FAMILIES) grow(s, f.id)
  // Only the family shown uses its power. Very far off, not never: a save keeps numbers only.
  for (const f of FAMILIES) if (f.id !== shown) s.powers[f.id] = -1e12
  s.codex = [...new Set(s.plots.flatMap((p) => (p ? [p.species] : [])))]
  s.unseen = []
  s.pollens = POLLEN_KINDS.map((k) => k.id)
  s.nextWild = 1e9
  return s
}
