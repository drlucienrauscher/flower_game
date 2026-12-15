// The sunbeam of the iris chapter: where it runs over the field, what colours it, what bends it.
// It enters from the right, in the row of the Yellow Flag nearest the top right corner. Yellow Flags
// bend it, Blue Flags split it to both sides, Bearded Irises join the beams from their other three
// sides into one; a red, yellow or blue flower gives the light its colour. Everything else lets it through.

import type { SpeciesId } from './species'

export type Colour = 'red' | 'yellow' | 'blue'
export const COLOURS: Colour[] = ['red', 'yellow', 'blue']

/** How each colour of light is drawn. */
export const HUES: Record<Colour | 'white', string> = { white: '#fffefa', red: '#ff4a6a', yellow: '#fbd468', blue: '#9cc4ea' }
/** The glow of a bee that flew through it: stronger, as it is small. */
export const GLOWS: Record<Colour, string> = { red: '#ff1f4b', yellow: '#ffe838', blue: '#35a0ff' }

/** The flowers that colour the light passing through them. */
export const TINTS: Partial<Record<SpeciesId, Colour>> = {
  'red-tulip': 'red', 'red-rose': 'red',
  'golden-marguerite': 'yellow', 'crown-daisy': 'yellow',
  'blue-daisy': 'blue', 'blue-rose': 'blue',
}

/** A way across the field: 0 up, 1 right, 2 down, 3 left. */
export type Way = 0 | 1 | 2 | 3
export const STEP: Record<Way, [number, number]> = { 0: [-1, 0], 1: [0, 1], 2: [1, 0], 3: [0, -1] }

/** How many ways an iris can be turned: a mirror two, a Bearded Iris four; 0 for what does not turn. */
export const turnsOf = (id: SpeciesId): number => (id === 'yellow-flag' ? 2 : id === 'bearded-iris' ? 4 : 0)

/** Where a mirror sends light going each way: standing like a slash, or (turned) like a backslash. */
const SLASH: Record<Way, Way> = { 0: 1, 1: 0, 2: 3, 3: 2 }
const BACKSLASH: Record<Way, Way> = { 0: 3, 1: 2, 2: 1, 3: 0 }

/** Light crossing a patch one way: its colours as it arrives and as it leaves (none: white), and the ways it leaves. */
export interface Ray {
  at: number
  way: Way
  colours: Colour[]
  out: Way[]
  outColours: Colour[]
}

/** What the light needs to know of a patch: a flower in bloom and how it is turned, 'wall' for the hive, null for nothing in its way. */
export type Patch = { species: SpeciesId; turn?: number } | 'wall' | null

/** The patch whose Yellow Flag draws the sunbeam into its row: the one nearest the top right corner, the higher one if two are as near. */
export function sunFlag(patches: Patch[], side: number): number | undefined {
  let best: number | undefined
  const far = (i: number) => Math.floor(i / side) + side - 1 - (i % side)
  patches.forEach((p, i) => {
    if (p && p !== 'wall' && p.species === 'yellow-flag' && (best === undefined || far(i) < far(best))) best = i
  })
  return best
}

const bits = (list: Iterable<Colour>) => [...list].reduce((n, c) => n | (1 << COLOURS.indexOf(c)), 0)
const colours = (n: number) => COLOURS.filter((_, k) => n & (1 << k))

/** Every ray on the field. Beams only ever gain colours as they are followed, so loops settle and the order does not matter. */
export function rays(patches: Patch[], side: number): Ray[] {
  const flag = sunFlag(patches, side)
  if (flag === undefined) return []
  /** Colours of the light arriving at a patch going one way, by patch × 4 + way. */
  const seen = new Map<number, number>()
  /** Everything a Bearded Iris aimed this way joins: the light from its other three sides. */
  const joined = (at: number, aim: Way) => ([0, 1, 2, 3] as const).reduce<number>((n, w) => ((w + 2) % 4 === aim ? n : n | (seen.get(at * 4 + w) ?? 0)), 0)
  const leave = (at: number, way: Way): { out: Way[]; colour: number } => {
    const p = patches[at] as Exclude<Patch, 'wall'>
    const colour = seen.get(at * 4 + way)!
    if (!p) return { out: [way], colour }
    const tint = TINTS[p.species]
    if (tint) return { out: [way], colour: bits([tint]) }
    if (p.species === 'yellow-flag') return { out: [((p.turn ?? 0) % 2 ? BACKSLASH : SLASH)[way]], colour }
    if (p.species === 'blue-flag') return { out: way % 2 ? [0, 2] : [1, 3], colour }
    if (p.species === 'bearded-iris') {
      const aim = ((p.turn ?? 0) % 4) as Way
      // Light running into its arrow stops there: it never sends a beam back the way it came.
      return (way + 2) % 4 === aim ? { out: [], colour } : { out: [aim], colour: joined(at, aim) }
    }
    return { out: [way], colour }
  }
  const next: [number, number, Way, number][] = [[Math.floor(flag / side), side - 1, 3, 0]]
  while (next.length) {
    const [r, c, way, colour] = next.pop()!
    if (r < 0 || c < 0 || r >= side || c >= side) continue
    const at = r * side + c
    if (patches[at] === 'wall') continue
    const key = at * 4 + way
    const old = seen.get(key)
    if (old !== undefined && (old | colour) === old) continue
    seen.set(key, (old ?? 0) | colour)
    const l = leave(at, way)
    for (const w of l.out) next.push([r + STEP[w][0], c + STEP[w][1], w, l.colour])
  }
  // The sunlight coming in outshines whatever runs back against it: up to the first flower that changes
  // it, there is nothing but white light coming in.
  const row = Math.floor(flag / side) * side
  const changes = (p: Patch) => p && p !== 'wall' && (TINTS[p.species] || ['yellow-flag', 'blue-flag', 'bearded-iris'].includes(p.species))
  let first = row + side - 1
  while (!changes(patches[first])) first--
  const sunlit = (at: number) => at > first && at < row + side
  return [...seen].flatMap(([key, colour]) => {
    const [at, way] = [key >> 2, (key & 3) as Way]
    if (sunlit(at) && way === 1) return []
    const l = leave(at, way)
    return [{ at, way, colours: colours(colour), out: at === first ? l.out.filter((w) => w !== 1) : l.out, outColours: colours(l.colour) }]
  })
}

/** A beam falling on a patch: the way it runs, and its colours (none: white). */
export type LightOn = Pick<Ray, 'way' | 'colours'>

/** The light between a patch's middle and one of its sides. */
export interface Beam {
  at: number
  side: Way
  colours: Colour[]
}

/**
 * The light as it is seen: whatever runs along the same line, either way, is drawn as one, with each of
 * its colours once.
 */
export function beamsOf(all: Ray[]): Beam[] {
  const seen = new Map<number, number>()
  const add = (at: number, side: number, list: Colour[]) => seen.set(at * 4 + side, (seen.get(at * 4 + side) ?? 0) | bits(list))
  for (const r of all) {
    add(r.at, (r.way + 2) % 4, r.colours)
    for (const w of r.out) add(r.at, w, r.outColours)
  }
  return [...seen].map(([key, n]) => ({ at: key >> 2, side: (key & 3) as Way, colours: colours(n) }))
}
