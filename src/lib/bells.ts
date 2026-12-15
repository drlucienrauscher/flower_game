// The bells' notes and tunes (the bell chapter): what each kind sounds like, the colour a bee wears it
// in, and which tunes open which flower.
import type { SpeciesId } from './species'

/** Each kind's note: its pitch in Hz, a scale with no sour step in it so any bells sound well together, and its colour. */
export const NOTES: Partial<Record<SpeciesId, { pitch: number; hue: string }>> = {
  snowdrop: { pitch: 1046.5, hue: '#ffffff' },
  harebell: { pitch: 880, hue: '#ff3f55' },
  bluebell: { pitch: 783.99, hue: '#4a50ff' },
  'snakes-head': { pitch: 659.26, hue: '#b02a6a' },
  foxglove: { pitch: 587.33, hue: '#ff7ac8' },
  'crown-imperial': { pitch: 523.25, hue: '#ff8a2b' },
  'canterbury-bells': { pitch: 440, hue: '#a066ff' },
}

/** How many notes a bee remembers: the last it rang since it left the hive. */
export const NOTES_KEPT = 3

/** The tunes that go together, each the order it rings the bells in (0 the first bell of the first tune). */
const TUNES = {
  /** One asks, one answers: two bells one way round and the other. */
  answer: [[0, 1], [1, 0]],
  /** Two rows of a chessboard: light, dark, light and dark, light, dark. */
  chequer: [[0, 1, 0], [1, 0, 1]],
  /** Three bells forwards and backwards. */
  mirror: [[0, 1, 2], [2, 1, 0]],
  /** A round: the same tune on three bells, starting on each of them. */
  round: [[0, 1, 2], [1, 2, 0], [2, 0, 1]],
  /** Every way to ring three bells. */
  changes: [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]],
}

export type TuneKind = 'echo' | keyof typeof TUNES
/** A bell a bee rang: where it stands and its kind. */
export interface Rung { at: number; kind: SpeciesId }
/** One tune a flower waits for: for each of its notes the bell that filled it, or undefined. */
export type TuneRow = (SpeciesId | undefined)[]

/**
 * The tunes of a kind with as many notes filled as these songs can fill: for each bee, what it
 * carries at each of its visits. Each tune takes a bee of its own, all play the same bells, and a
 * tune fills from its first note on as far as the song is right. Whole tunes count before bits.
 */
export function fillTunes(how: TuneKind, songs: Rung[][][]): TuneRow[] {
  const key = JSON.stringify([how, songs])
  let rows = filled.get(key)
  if (!rows) {
    if (filled.size > 200) filled.clear()
    filled.set(key, (rows = matchTunes(how, songs)))
  }
  return rows
}
/** Answers given before: the field asks every frame, and they change only with the bees' paths. */
const filled = new Map<string, TuneRow[]>()

function matchTunes(how: TuneKind, songs: Rung[][][]): TuneRow[] {
  const orders = how === 'echo' ? [[0, 0]] : TUNES[how]
  const size = orders[0].length
  const last = songs.map((visits) => visits.map((song) => song.slice(-size)))
  if (how === 'echo') {
    const heard = last.flat().filter((song) => song.length)
    const echo = heard.find(([a, b]) => b && a.kind === b.kind)
    return [echo ? echo.map((x) => x.kind) : [heard[0]?.[0].kind, undefined]]
  }
  const kinds = new Map(last.flat(2).map((x) => [x.at, x.kind]))
  /** Every choice of bells for the tune's notes, all of different kinds; -1 where none was rung yet. */
  const choices = (n: number): number[][] => !n ? [[]] : choices(n - 1).flatMap((t) =>
    [...kinds.keys(), -1].filter((at) => at < 0 || t.every((x) => x >= 0 && kinds.get(x) !== kinds.get(at))).map((at) => [...t, at]))
  let best = { worth: -1, rows: [] as TuneRow[] }
  for (const bells of choices(Math.max(...orders.flat()) + 1)) {
    const tunes = orders.map((order) => order.map((i) => bells[i]))
    /** How many notes of a tune a bee fills, at the best of its visits. */
    const fits = tunes.map((tune) => last.map((visits) => Math.max(0, ...visits.map((song) => {
      const wrong = tune.findIndex((at, i) => song[i]?.at !== at)
      return wrong < 0 ? size : wrong
    }))))
    /** The best share-out of the tunes from the kth on among bees not taken: its worth, and each tune's bee (-1 none). */
    const seen = new Map<number, { worth: number; by: number[] }>()
    const share = (k: number, taken: number): { worth: number; by: number[] } => {
      if (k === tunes.length) return { worth: 0, by: [] }
      const id = taken * 8 + k
      const known = seen.get(id)
      if (known) return known
      let top = { worth: -1, by: [] as number[] }
      fits[k].forEach((n, bee) => {
        if (!n || taken & (1 << bee)) return
        const rest = share(k + 1, taken | (1 << bee))
        const worth = rest.worth + n + (n === size ? 100 : 0)
        if (worth > top.worth) top = { worth, by: [bee, ...rest.by] }
      })
      const none = share(k + 1, taken)
      if (none.worth > top.worth) top = { worth: none.worth, by: [-1, ...none.by] }
      seen.set(id, top)
      return top
    }
    const { worth, by } = share(0, 0)
    if (worth <= best.worth) continue
    // In the bees' order, those still empty last, so a filled row stays where it is as others fill.
    const order = tunes.map((_, k) => k).sort((a, b) => (by[a] < 0 ? 99 : by[a]) - (by[b] < 0 ? 99 : by[b]))
    best = { worth, rows: order.map((k) => tunes[k].map((at, i) => (by[k] >= 0 && i < fits[k][by[k]] ? kinds.get(at) : undefined))) }
  }
  return best.rows
}
