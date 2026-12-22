// Gardens laid out to show one family's power each, opened with ?garden=<family> (daisy, tulip, rose, lily, bell,
// iris, orchid). Every other flower in them is a plain one whose own power never comes round. ?garden=endgame opens
// the garden at its end: every cell of the honeycomb learnt and every family at its finest, woven through each other.
import { HIVE, SIDE, airEdges, airWidth, grow, isOpen, newGarden, sprout, sweep, type Garden, type News, type Puff } from './garden'
import { FAMILIES, SPECIES, familyOf, speciesIn, type FamilyId, type SpeciesId } from './species'
import { CELLS, PUFF_EVERY, type Ranks, type SkillId } from './skills'
import { ICONS } from './icons'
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

/** The same garden just before its end, opened with ?garden=queenless: only the queen has not come yet. */
function queenless(): Garden {
  const s = endgame()
  delete s.ranks.queen
  return s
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
 * Gardens for the weather, opened with ?garden=wind, sun, rain, snow or pollen: the woven garden, its flowers' powers held back, and
 * the weather coming round every few seconds; wind, a sunbeam, showers with lightning and thunder, or snow.
 */
const WEATHER: Record<string, Ranks> = {
  wind: { gusts: 1, eddies: 3 },
  gale: { gusts: 1, eddies: 3 },
  sun: { sunbeam: 3, beams: 3 },
  rain: { rain: 3, lightning: 3 },
  snow: { snow: 3, snowflakes: 2, meltwater: 2 },
  // Winter with everybody at home: every kind of bee, flying in as the snow comes and out as it melts.
  winter: { colours: 4, snow: 3, snowflakes: 2, gatherers: 6, wings: 1, pollinators: 1, scouts: 1, 'orchid-bees': 1, 'mason-bees': 1, 'emerald-bees': 1, 'night-bees': 1, queen: 1 },
  // Not weather, but for the eye as well: pollen in every colour, poppies, dandelions, heather and sunflowers, with bees to set them off.
  pollen: { colours: 4, painted: 1, spark: 2, 'spark-chain': 1, bloom: 2, 'wide-bloom': 1, wave: 2, 'wide-wave': 2, comet: 2, 'long-comet': 2, gatherers: 4, wings: 2 },
}
function weather(name: string): Garden {
  // snow1, sun2 and so on are the same garden, each with a save of its own.
  name = name.replace(/\d$/, '')
  const s = woven({ pollen: 1, buds: 1, land: 3, ...WEATHER[name] })
  for (const f of FAMILIES) s.powers[f.id] = -1e12
  s.weather!.soon = true
  s.weather!.nextSky = 1
  // Snow and nothing else, coming and going, so it can be watched settling and melting.
  if (name === 'snow' || name === 'winter') Object.assign(s.weather!, { only: 'snow' })
  // Time between two winds for yellow pollen to gather, so the swirls have some to turn.
  if (name === 'wind' || name === 'gale') {
    Object.assign(s.weather!, { only: 'gusts', nextSky: 6 })
    for (const p of s.plots) if (p) p.since = Math.random() * PUFF_EVERY[0] * 3.3
  }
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
  const s = woven({ pollen: 1, land: 2, colours: 4, [kind]: 1, [`wide-${kind}`]: 1, ...(kind === 'comet' ? { 'long-comet': 2 } : {}) } as Ranks)
  s.plots = s.plots.map((p, at) => (isOpen(s, at) ? p : null))
  for (const f of FAMILIES) s.powers[f.id] = -1e12
  // No pollen carries it by itself: only the showcase sends it.
  s.gaps = { [kind]: 1e9 }
  s.weather!.shows = { kind, next: 2 }
  s.nextWild = 1e9
  return s
}

/**
 * Every special pollen at the press of a button, opened with ?garden=specials: nothing happens in it by itself, but
 * its flowers give pollen.
 */
export const SHOWN = [
  { id: 'spark', name: 'Poppy', picture: ICONS.sparkPuff },
  { id: 'bloom', name: 'Dandelion', picture: ICONS.bloomPuff },
  { id: 'wave', name: 'Heather', picture: ICONS.wavePuff },
  { id: 'comet', name: 'Sunflower', picture: ICONS.cometPuff },
  { id: 'burst', name: 'Bursting', picture: ICONS.burstPuff },
  { id: 'swift', name: 'Swift', picture: ICONS.swiftPuff },
  { id: 'shimmer', name: 'Shimmer', picture: ICONS.shimmerPuff },
] as const
export type Shown = (typeof SHOWN)[number]['id']
function specials(): Garden {
  const s = woven({ pollen: 1, land: 3, colours: 4 })
  for (const f of FAMILIES) s.powers[f.id] = -1e12
  // Only the buttons send special pollen, also once a reload has given back the upgrades the stronger ones grow from.
  s.gaps = { spark: 1e9, bloom: 1e9, wave: 1e9, comet: 1e9 }
  s.nextWild = 1e9
  return s
}
/** The upgrades that make special pollen stronger: all of them, or none. */
export function enrich(s: Garden, all: boolean) {
  for (const id of ['spark-chain', 'wide-bloom', 'wide-wave', 'long-comet', 'big-bursts'] as const)
    if (all) s.ranks[id] = Math.max(...CELLS.filter((c) => c.skill === id).map((c) => c.n))
    else delete s.ranks[id]
}
/** Send a special pollen into the garden, with plain pollen enough round a shimmer to work on. Returns its number, or nothing for swift pollen, which only flies by. */
export function sendOut(s: Garden, kind: Shown): number | undefined {
  const put = (p: Pick<Puff, 'kind' | 'x' | 'y'> & Partial<Puff>) => (s.puffs.push({ vx: 0, vy: 0, age: 1, sway: Math.random() * 6, worth: 1, ...p, id: ++s.lastId }), s.lastId)
  if (kind === 'shimmer') for (let n = s.puffs.filter((p) => p.kind === 'flower').length; n < 50; n++)
    put({ kind: 'flower', x: 0.3 + Math.random() * (SIDE - 0.6), y: 0.3 + Math.random() * (SIDE - 0.6), ...(n % 3 === 0 ? { hue: 1 + (n % 4) } : {}) })
  const [from] = airEdges(s)
  if (kind === 'swift') {
    for (let k = 0; k < 6; k++) put({ kind, x: from - 0.3 - k * 1.1, y: from + 0.5 + Math.random() * (airWidth(s) - 1), vx: (2.1 * airWidth(s)) / 7, age: 0 })
    return
  }
  // Heather from the west, right across; the others from about the middle.
  return put({ kind, x: kind === 'wave' ? 0.7 : SIDE / 2 + (Math.random() - 0.5) * 3, y: SIDE / 2 - (kind === 'wave' ? 0 : 1.2 + Math.random()) })
}
/** Catch it, as the hand would, if it is still there. */
export function catchShown(s: Garden, id: number, news: News[]): boolean {
  const p = s.puffs.find((q) => q.id === id)
  if (p) sweep(s, p.x, p.y, Math.random, news)
  return !!p
}

/** A shimmer without end, opened with ?garden=dark, with all else that can happen over the garden going on under its dark. */
function dark(): Garden {
  const s = woven({ pollen: 1, land: 2, colours: 4, bloom: 1, 'wide-bloom': 1, wave: 1, 'wide-wave': 1, comet: 1, 'long-comet': 2, spark: 2, 'spark-chain': 1, rain: 3, lightning: 3, sunbeam: 3, gusts: 3, eddies: 3, gatherers: 4, wings: 2 })
  s.plots = s.plots.map((p, at) => (isOpen(s, at) ? p : null))
  s.shimmer = 1e9
  Object.assign(s.weather!, { soon: true, nextSky: 1, shows: { kind: 'bloom', next: 2, turns: true } })
  return s
}

/** Every bee's game, one after another without end, opened with ?garden=games, with a button for each. */
export const GAMES = [
  { id: 'bumblebee', name: 'Bumblebee', bee: 'bumblebee' },
  { id: 'carpenter', name: 'Carpenter bee', bee: 'carpenter-bee' },
  { id: 'orchid', name: 'Orchid bee', bee: 'orchid-bee' },
  { id: 'mason', name: 'Mason bee', bee: 'mason-bee' },
  { id: 'emerald', name: 'Emerald bee', bee: 'emerald-bee' },
  { id: 'night', name: 'Night bee', bee: 'night-bee' },
] as const
export type Game = (typeof GAMES)[number]['id']
/** What makes the games richer. */
const DEEPER: SkillId[] = ['long-buzz', 'buzz-wake', 'buzz', 'deep-buzz', 'long-chase', 'chase-silver', 'scout-dance', 'scout-gold', 'rich-bouquet', 'orchid-scent', 'orchid-power', 'emerald-target', 'emerald-charge', 'emerald-chain', 'emerald-lift', 'emerald-gems', 'mason-load', 'mason-sight', 'night-glow', 'night-honey', 'night-calm']
function games(): Garden {
  const s = woven({ pollen: 1, land: 2, colours: 4, spark: 1, bloom: 1, wave: 1, comet: 1, gatherers: 3, pollinators: 1, scouts: 1, 'orchid-bees': 1, 'mason-bees': 1, 'emerald-bees': 1, 'night-bees': 1 })
  s.plots = s.plots.map((p, at) => (isOpen(s, at) ? p : null))
  for (const f of FAMILIES) s.powers[f.id] = -1e12
  s.gaps = { spark: 1e9, bloom: 1e9, wave: 1e9, comet: 1e9 }
  return s
}
/** The upgrades of the bees' games: all of them, or none. */
export function deepen(s: Garden, all: boolean) {
  for (const id of DEEPER)
    if (all) s.ranks[id] = Math.max(...CELLS.filter((c) => c.skill === id).map((c) => c.n))
    else delete s.ranks[id]
}

/** The bees that call, opened with ?garden=callers; and the night bees' game with ?garden=night, the night bee by every few seconds. */
function callers(): Garden {
  const s = woven({ pollen: 1, land: 2, colours: 4, spark: 1, bloom: 1, wave: 1, comet: 1, gatherers: 3, pollinators: 1, scouts: 1, 'bee-clock': 2, 'orchid-bees': 1, 'orchid-scent': 2, 'mason-bees': 1, 'emerald-bees': 1, 'emerald-gems': 2 })
  s.plots = s.plots.map((p, at) => (isOpen(s, at) ? p : null))
  for (const f of FAMILIES) s.powers[f.id] = -1e12
  s.gaps = { spark: 1e9, bloom: 1e9, wave: 1e9, comet: 1e9 }
  return s
}
function night(): Garden {
  const s = woven({ pollen: 1, land: 2, colours: 4, 'night-bees': 1, 'night-glow': 1, gatherers: 3 })
  s.plots = s.plots.map((p, at) => (isOpen(s, at) ? p : null))
  for (const f of FAMILIES) s.powers[f.id] = -1e12
  s.weather!.soon = true
  return s
}

/** A garden from its very start, opened with ?garden=rich: no upgrade learnt, but pollen enough for the whole honeycomb. */
function rich(): Garden {
  const s = newGarden()
  s.pollen = 1e33
  return s
}

/** A showcase garden for a family's power, the garden at its end, a garden for the weather, or none. Their meadows are awake. */
export function showcase(name: string): Garden | null {
  if (/^rich\d?$/.test(name)) return rich()
  const s = shownAs(name)
  if (s) s.made = 1e18
  return s
}
function shownAs(name: string): Garden | null {
  if (name.startsWith('endgame')) return endgame()
  if (name === 'queenless') return queenless()
  if (name === 'lightning') return lightning()
  if (name === 'spark') return spark()
  if (name === 'bells') return bells()
  if (name === 'dark') return dark()
  if (name === 'callers') return callers()
  if (name === 'night') return night()
  if (/^specials\d?$/.test(name)) return specials()
  if (/^games\d?$/.test(name)) return games()
  if (name in SHOWS) return pollen(SHOWS[name as keyof typeof SHOWS])
  if (WEATHER[name.replace(/\d$/, '')]) return weather(name)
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
