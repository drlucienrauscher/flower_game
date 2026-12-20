// What comes before the garden: the starting screen over a meadow in full bloom, and a short film of how it died and its queen
// left, which Play starts for a garden never played yet.

/** Which of the two shows, if any; `still`: no time passes in the garden meanwhile; `bare`: the garden itself is not seen, the
 * film draws its own; `room`: the meadow reaches further than the page to the left and above, for the view to move over. */
export const intro = $state({ scene: '' as '' | 'film' | 'title', still: false, bare: false, room: false })

/** What the film and the meadow tell each other: how awake the land is in the film, and where the meadow lies, in art pixels:
 * its size, the hive on it, how much of it is beyond the page, and the screen pixels of one. */
export const stage = { wake: 1, w: 0, h: 0, ox: 0, oy: 0, left: 0, top: 0, dot: 1 }
/** How far down the window the hive stands on the starting screen. */
export const HIVE_DOWN = 0.62

/** The film, in seconds: the flowers die from the far ones to those by the hive, the land dries out, the queen leaves. */
export const DIES = 10
export const DRIED = [11, 23]
export const QUEEN = 23.5
export const ENDS = 37.5
export const LINES: [from: number, to: number, text: string][] = [
  [1.8, 8.2, 'Once, this meadow hummed from dawn to dusk.'],
  [10.2, 15.8, 'Then, one summer, the colours went out, flower by flower. No one knows why.'],
  [21.8, 28.2, 'No flowers, no honey. The queen had no choice but to leave.'],
  [30, 36.8, 'Now it is up to you. Bring the meadow back to life, and she will find her way home.'],
]

/** The garden as it was: each letter a kind, the hive in the middle. */
export const GARDEN = ['ssrrxxvvz', 'srraaxvpp', 'tddahhvpy', 'tjdaahgoy', 'jjic.cgoo', 'jiiccbbuo', 'nkeebbauu', 'nneefaadu', 'znffqqddt']
export const KINDS = {
  a: 'common-daisy', b: 'gerbera', c: 'blue-daisy', d: 'crown-daisy', e: 'red-tulip', f: 'bizarre-tulip', g: 'viceroy-tulip', h: 'semper-augustus',
  i: 'dog-rose', j: 'red-rose', k: 'black-baccara', n: 'tiger-lily', o: 'stargazer-lily', p: 'regal-lily', q: 'snowdrop', r: 'bluebell', s: 'foxglove',
  t: 'crown-imperial', u: 'yellow-flag', v: 'japanese-iris', x: 'spanish-iris', y: 'moth-orchid', z: 'bee-orchid',
} as const
