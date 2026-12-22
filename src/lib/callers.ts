// The bees there is something to do with, each its own game. A bumblebee, clicked, is swiped back and forth over; a
// carpenter bee hums about the garden to be followed and clicked over and over; an orchid bee sings a song
// on a few flowers, to be played after her; a mason bee has circles drawn round her; an emerald bee, once clicked, is led from flower to flower; and a night bee, clicked,
// brings the night, in which night bees show one after another, each to be caught as a ring closes on her. They call one at a
// time, on one common clock: the rarer the bee, the seldomer it is her turn, and the more her game gives.
import {
  DOOR, fromLeft, handReach, SIDE, airEdges, beginShimmer, beside, buzz, shake, flyTo, gardenRate, giftOf, drop, hiveTimes, isOpen, lift, natureTimes, pay, rank, rowCol, shakeGold, winters, widthOf, type Garden, type News, type Pollinator, type Rng, type Scout,
} from './garden'
import {
  BEE_CLOCK, BEE_TURNS, SWIPE_NEAR, SWIPE_OUT, CALL_REACH, CALL_SECONDS, GAME_ENDS, NIGHT_EARLY, NIGHT_LATE, NIGHT_PERFECT, SONG_ENCORE, SONG_ENDS, SONG_FIRST, SONG_FLOWERS, SONG_LEAST, SONG_REACH, SONG_LASTS, SONG_LEAST_STEP, SONG_STARTS, SONG_WAITS, CHAIN, CHARGE_BURST, CHARGE_LIFTS, CHARGE_SECONDS, CHASE_CLICK, CHASE_FASTER, CHASE_STARTS, CHASE_TIGHTER, CHASE_LEAST, CHASE_FULL, CHASE_LOSES, CHASE_NEAR, CHASE_REACH, CHASE_REST, CHASE_SILVER, COLOURS, DRAG_REACH, DRAG_SECONDS, EMERALD_POLISH, GEM_SHARE, FINDS, NIGHT_FADES, NIGHT_HONEY, NIGHT_LEAST, NIGHT_SHOWS, ORCHID_BURSTS, SPECIALS, CIRCLE_BURSTS, CIRCLE_MORE, CIRCLE_NEAR, CIRCLE_REACH, CIRCLE_SECONDS,
} from './skills'
import { hasPower } from './species'

export type CallerKind = 'bumblebee' | 'carpenter' | 'orchid' | 'mason' | 'emerald' | 'night'

/** What a bee that flies about the garden keeps in mind: which way it goes and how that bends, the flower it makes for, the seconds it still sits on one, and those until it looks for the next. */
export interface Roamer {
  /** In the hive for the snow: seconds until she comes out once it melts. */
  home?: number
  x: number
  y: number
  left?: boolean
  way?: number
  bend?: number
  to?: number
  sits?: number
  calm?: number
}
/** An orchid bee, a mason bee or the night bee: about its work, waiting until it may call, or calling. */
export interface Caller {
  /** In the hive for the snow: seconds until she comes out once it melts. */
  home?: number
  x: number
  y: number
  left: boolean
  doing: 'seek' | 'call'
  /** Seconds it still sits where it is. */
  sits: number
  tx: number
  ty: number
  /** The flower an orchid or mason bee flies to or sits on, or -1. */
  at: number
  /** The night bee roams. */
  way?: number
  bend?: number
  to?: number
  calm?: number
}
/** The one call there is: whose, the seconds it still lasts, and of how many. */
export interface Call {
  kind: CallerKind
  k: number
  t: number
  of: number
  /** How many seconds it has gone on. */
  on: number
  /** A bumblebee's or a carpenter bee's: how often she has been swiped over or clicked, the pollen that gave, and the seconds until the next counts. */
  hits?: number
  given?: number
  rest?: number
  swipe?: Swipe
}
/** Swiping over a bumblebee: the way the cursor took lately, on which side of her it last was, and whether it has gone over her since. */
export interface Swipe {
  path: { x: number; y: number }[]
  side?: { x: number; y: number }
  over: boolean
}
/** An emerald bee: where it is and which way it glides; and the flowers she lights up with. */
export interface Emerald {
  /** In the hive for the snow: seconds until she comes out once it melts. */
  home?: number
  x: number
  y: number
  way: number
  bend: number
  doing?: 'glide' | 'call'
  goals?: number[]
  to?: number
  sits?: number
  calm?: number
}
/** Circles drawn round a mason bee: which and where she is, how many are drawn, how far round the cursor is in the next one, and on what way it went there; and the seconds left, of how many. */
export interface Circles {
  k: number
  x: number
  y: number
  count: number
  turned: number
  last?: number
  path: { x: number; y: number }[]
  t: number
  of: number
}
/** An emerald bee being led by the cursor: which and from where, the flowers she is to be brought to, in their order, and those of them she has been to, and the seconds left for all of them, of how many. */
export interface Drag {
  k: number
  from: { x: number; y: number }
  goals: number[]
  got: number[]
  t: number
  of: number
}
/** The night bees' game: how many have been caught, the seconds the shimmer would have had left without them, and the bee that shows. */
export interface Night {
  count: number
  normal: number
  wait: number
  /** Its ring has closed after so many seconds, and a little later it is gone. */
  bee?: { x: number; y: number; vx: number; age: number; closes: number; life: number }
  /** Where the last one was. */
  x?: number
  y?: number
}

export const newCaller = (s: Garden, rng: Rng): Caller => ({ ...fromLeft(s, rng), left: false, doing: 'seek', sits: 0, tx: DOOR.x, ty: DOOR.y, at: -1 })
export const newEmerald = (s: Garden, rng: Rng): Emerald => ({ ...fromLeft(s, rng), way: 0, bend: 0, doing: 'glide' })

/** The bees of a kind that may call. */
const callersOf = (s: Garden, kind: CallerKind): { doing?: string; x: number; y: number }[] =>
  kind === 'bumblebee' ? s.pollinators : kind === 'carpenter' ? s.scouts : kind === 'orchid' ? s.orchids : kind === 'mason' ? s.masons : kind === 'emerald' ? s.emeralds : s.nightBee ? [s.nightBee] : []
/** The bee that calls. */
export const callerOf = (s: Garden, c = s.call): (Pollinator | Scout | Caller | Emerald) | undefined => c && (callersOf(s, c.kind)[c.k] as Pollinator | Scout | Caller | Emerald | undefined)

/** A game is being played, or snow lies: no bee calls meanwhile. */
export const playing = (s: Garden) => s.shimmer > 0 || !!s.song || !!s.circles || !!s.drag || !!s.weather?.snow

/** Whose turn is next: each kind comes round as often as its share of the turns, spread evenly; one just bought calls right away. */
function nextTurn(s: Garden): CallerKind | undefined {
  const kinds = (Object.keys(BEE_TURNS) as CallerKind[]).filter((kind) => callersOf(s, kind).length)
  const all = kinds.reduce((n, kind) => n + BEE_TURNS[kind], 0)
  const turns = (s.turns ??= {})
  for (const kind of kinds) turns[kind] = (turns[kind] ?? all) + BEE_TURNS[kind]
  const next = kinds.reduce<CallerKind | undefined>((best, kind) => (!best || turns[kind]! > turns[best]! ? kind : best), undefined)
  if (next) turns[next]! -= all
  return next
}
/** Seconds of peace between two games. */
export const clockOf = (s: Garden) => BEE_CLOCK[rank(s, 'bee-clock')]
/** Seconds a bee whose turn it is may take to find her place, before the turn goes on. */
const COMES_WITHIN = 15
/** A game is over: the clock starts anew once all it set off has died away. */
function rest(s: Garden) {
  ;[s.quiet, s.ending] = [clockOf(s), GAME_ENDS]
}
/** Whether a game's last bursts still fly, or a carpenter bee's last hum and the gold out of it. */
const ending = (s: Garden) => (s.ending ?? 0) > 0 || s.scouts.some((b) => b.doing === 'buzz')
/** The common clock: it stands still while a game is played and until it has died away, and when it has run down the next bee is on her way. */
function clock(s: Garden, dt: number) {
  // A garden there to show the snow has no games in it.
  if (s.weather?.only === 'snow') return
  if (ending(s)) {
    s.quiet = clockOf(s)
    if (!s.scouts.some((b) => b.doing === 'buzz')) s.ending = Math.max(0, (s.ending ?? 0) - dt)
    return
  }
  s.quiet = Math.min(s.quiet ?? clockOf(s), clockOf(s)) - dt
  if (!s.due && s.quiet <= 0) [s.due, s.quiet] = [nextTurn(s), 0]
  else if (s.due && s.quiet < -COMES_WITHIN) [s.due, s.quiet] = [undefined, 1]
}
/** The bee whose turn it is has found her place: she calls. */
export function ask(s: Garden, kind: CallerKind, k: number, news: News[]) {
  if (s.due !== kind || s.call || playing(s)) return
  delete s.due
  s.call = { kind, k, t: CALL_SECONDS, of: CALL_SECONDS, on: 0 }
  callerOf(s)!.doing = 'call'
  news.push({ kind: 'call', by: kind })
}
/** The call runs on, unless the garden shimmers; unheard, the bee goes on her way. */
export function calls(s: Garden, dt: number, rng: Rng, news: News[]) {
  if (s.shimmer > 0) return
  if (s.song) sings(s, dt, news)
  if (s.circles && (s.circles.t -= dt) <= 0) circled(s, news)
  if (s.drag && (s.drag.t -= dt) <= 0) landed(s, false, news)
  const c = s.call
  if (!c) return playing(s) ? undefined : clock(s, dt)
  c.on += dt
  const b = callerOf(s, c)
  if (!b || b.doing !== 'call') return over(s)
  c.rest = Math.max(0, (c.rest ?? 0) - dt)
  if ((c.t -= dt) > 0) return
  if (c.hits && c.kind === 'carpenter') return hum(s, rng, news)
  over(s)
  if (c.kind === 'bumblebee') {
    // Her buzz is over, or nobody came: she flies on.
    delete b.doing
    Object.assign(b, { sits: 0.001, after: c.swipe ? 0.6 : 0 })
    news.push(c.hits ? { kind: 'buzzedOut', x: b.x, y: b.y, pollen: c.given ?? 0 } : { kind: 'unheard', x: b.x, y: b.y })
    return
  }
  news.push({ kind: 'unheard', x: b.x, y: b.y })
  if (c.kind === 'carpenter') (b as Scout).doing = 'fly'
  else again(b as Caller | Emerald)
}
export function over(s: Garden) {
  delete s.call
  rest(s)
}
/** Back to its work. */
function again(b: Caller | Emerald) {
  if (!('at' in b)) return Object.assign(b, { doing: 'glide', goals: [] })
  Object.assign(b, { doing: 'seek', at: -1, sits: 0 })
}
/** A click: whether it was on the bee that calls, which then does what it came for. */
export function answer(s: Garden, x: number, y: number, rng: Rng = Math.random, news: News[] = []): boolean {
  if (s.song) return playNote(s, x, y, news)
  if (s.drag) return true
  // The cursor draws: a click meanwhile is part of that.
  if (s.circles) return true
  const b = callerOf(s)
  // What is clicked just after her great hum, or a bumblebee's buzz, was still meant for her.
  if (s.pollinators.some((o) => (o.after ?? 0) > 0 && Math.hypot(o.x - x, o.y - y) < CHASE_NEAR)) return true
  if (s.scouts.some((o) => o.doing === 'buzz' && (o.circled ?? 0) < 0.6 && Math.hypot(o.x - x, o.y - y) < CHASE_NEAR)) return true
  if (!s.call || !b || s.shimmer > 0) return false
  if (s.call.kind === 'bumblebee') return buzz(s, x, y, news)
  const { kind, k } = s.call
  const far = Math.hypot(b.x - x, b.y - y)
  if (kind === 'carpenter') return far < CHASE_REACH ? chased(s, rng, news) : !!s.call.hits && far < CHASE_NEAR
  if (kind === 'emerald') return grab(s, x, y, news)
  if (far > CALL_REACH) return false
  over(s)
  act(s, kind, k, rng, news)
  return true
}
/** The emerald bee that calls is clicked: her flowers light up, her time runs, and she follows the cursor. Whether she was. */
export function grab(s: Garden, x: number, y: number, news: News[]): boolean {
  const b = s.call?.kind === 'emerald' ? s.emeralds[s.call.k] : undefined
  if (!b || Math.hypot(b.x - x, b.y - y) > CALL_REACH * 1.2) return false
  const of = DRAG_SECONDS[rank(s, 'emerald-chain')]
  s.drag = { k: s.call!.k, from: { x: b.x, y: b.y }, goals: b.goals ?? [], got: [], t: of, of }
  news.push({ kind: 'answered', by: 'emerald', x: b.x, y: b.y })
  delete s.call
  return true
}
/** She follows on, and the next of her flowers, once she comes to it, is connected. With the last of them it is done. */
export function dragTo(s: Garden, x: number, y: number, news: News[] = []) {
  const d = s.drag
  const b = d && s.emeralds[d.k]
  if (!b) return
  if (Math.abs(x - b.x) > 0.01) b.way = x < b.x ? Math.PI : 0
  // A quick hand jumps: what lies on the way counts too.
  const [x0, y0] = [b.x, b.y]
  const steps = Math.max(1, Math.ceil(Math.hypot(x - x0, y - y0) / 0.25))
  for (let n = 1; n <= steps; n++) {
    ;[b.x, b.y] = [x0 + ((x - x0) * n) / steps, y0 + ((y - y0) * n) / steps]
    const goal = d.goals[d.got.length]
    if (goal !== undefined && Math.hypot(headOf(goal).x - b.x, headOf(goal).y - b.y) <= DRAG_REACH) {
      d.got.push(goal)
      charge(s, goal)
      if (rank(s, 'emerald-target') && hasPower(s.plots[goal]?.species ?? 'common-daisy')) s.glints!.push({ at: goal, t: 0.1, power: true, chained: d.got.length > 1 })
      news.push({ kind: 'linked', at: goal, k: d.got.length - 1 })
    }
    if (d.goals.length && d.got.length === d.goals.length) return landed(s, true, news)
  }
}
/** A flower bursts, and its pollen is finer for a while. */
function charge(s: Garden, at: number) {
  const p = s.plots[at]
  if (!p) return
  ;[p.charged, p.charge] = [CHARGE_SECONDS, CHARGE_LIFTS[rank(s, 'emerald-charge')]]
  ;(s.glints ??= []).push({ at, t: 0.02, times: CHARGE_BURST, bright: 2 })
}
/** The flight is over: with all her flowers connected in time, they all burst once more. */
function landed(s: Garden, done: boolean, news: News[]) {
  const d = s.drag!
  delete s.drag
  rest(s)
  if (done) for (const [k, at] of d.goals.entries()) (s.glints ??= []).push({ at, t: 0.35 + 0.06 * k, times: CHARGE_BURST, bright: 2 })
  news.push({ kind: 'charged', goals: d.goals, done })
  const b = s.emeralds[d.k]
  if (b) again(b)
}
/** Clicked, the bee does what she came for. */
function act(s: Garden, kind: CallerKind, k: number, rng: Rng, news: News[]) {
  if (kind !== 'night' && kind !== 'orchid' && kind !== 'mason') return
  const b = kind === 'night' ? s.nightBee! : (kind === 'orchid' ? s.orchids : s.masons)[k]
  news.push({ kind: 'answered', by: kind, x: b.x, y: b.y })
  if (kind === 'night') beginShimmer(s, b.x, b.y, news)
  else if (kind === 'orchid') return strikeUp(s, k, rng, news)
  else {
    // She stays where she is, and turns after the cursor.
    b.doing = 'call'
    s.circles = { k, x: b.x, y: b.y, count: 0, turned: 0, path: [], t: CIRCLE_SECONDS[rank(s, 'mason-sight')], of: CIRCLE_SECONDS[rank(s, 'mason-sight')] }
    return
  }
  again(b)
}
/** How near a straight way comes to a place. */
function passes(from: { x: number; y: number }, to: { x: number; y: number }, x: number, y: number) {
  const [dx, dy] = [to.x - from.x, to.y - from.y]
  const u = Math.max(0, Math.min(1, ((x - from.x) * dx + (y - from.y) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(from.x + dx * u - x, from.y + dy * u - y)
}
/** The cursor moves while a bumblebee buzzes: from one side of her over her to the other is a swipe, whichever way it goes. */
export function swipeTo(s: Garden, x: number, y: number, rng: Rng = Math.random, news: News[] = []) {
  const c = s.call
  const q = c?.swipe
  const b = q && s.pollinators[c.k]
  if (!b) return
  const to = { x, y }
  q.over ||= passes(q.path.at(-1) ?? to, to, b.x, b.y) < SWIPE_NEAR
  q.path.push(to)
  if (q.path.length > 14) q.path.shift()
  const side = { x: x - b.x, y: y - b.y }
  if (Math.hypot(side.x, side.y) < SWIPE_OUT) return
  if (q.over && q.side && q.side.x * side.x + q.side.y * side.y < 0) shake(s, rng, news)
  ;[q.side, q.over] = [side, false]
}
/** A click on the carpenter bee: she hums harder each time, and shakes more pollen loose. */
function chased(s: Garden, rng: Rng, news: News[]) {
  const c = s.call!
  const b = callerOf(s, c) as Scout
  if ((c.rest ?? 0) > 0) return true
  // Every click that counts keeps the chase going a little longer.
  c.hits = (c.hits ?? 0) + 1
  c.t = c.of = CHASE_LOSES[rank(s, 'long-chase')] * Math.max(CHASE_LEAST, 1 - CHASE_TIGHTER * c.hits)
  c.rest = CHASE_REST
  const pollen = giftOf(s) * CHASE_CLICK * (1 + Math.min(c.hits, CHASE_FULL) / 10)
  c.given = (c.given ?? 0) + pollen
  const finds = FINDS[rank(s, 'scout-gold')]
  const gold = Math.floor((c.hits * finds) / CHASE_FULL) - Math.floor(((c.hits - 1) * finds) / CHASE_FULL)
  drop(s, b.x, b.y, pollen, 2 + Math.floor(c.hits / 10), rng)
  shakeGold(s, b.x, b.y, gold, rng)
  if (rank(s, 'chase-silver') && c.hits % CHASE_SILVER === 0) shakeGold(s, b.x, b.y, 1, rng, 'silver')
  news.push({ kind: 'chased', x: b.x, y: b.y, hits: c.hits })
  return true
}
/** The end of the chase, once she gets away: in one last hum she shakes loose all she still carries, the more the more she was clicked. */
function hum(s: Garden, rng: Rng, news: News[]) {
  const c = s.call!
  const b = callerOf(s, c) as Scout
  over(s)
  const share = c.hits! / CHASE_FULL
  const pollen = giftOf(s) * share
  Object.assign(b, { doing: 'buzz', circled: 0, share, gives: pollen })
  news.push({ kind: 'buzz', x: b.x, y: b.y, hits: c.hits!, pollen: (c.given ?? 0) + pollen })
}
/** A calling carpenter bee weaves about the garden, the quicker the more she has been clicked. */
export function weave(s: Garden, b: Scout, dt: number, rng: Rng) {
  if (s.shimmer > 0) return
  const [lo, hi] = airEdges(s)
  const quick = 0.5 + 0.13 * widthOf(s)
  // Faster, she flies the same bows in less time, a little way at once.
  const time = dt * CHASE_STARTS * (1 + CHASE_FASTER * (s.call?.hits ?? 0))
  const steps = Math.ceil(time / 0.05)
  for (let n = 0; n < steps; n++) bow(b, time / steps, quick, lo, hi, rng)
  b.left = Math.cos(b.way!) < 0
}
/** So fast the bees with a game fly about the garden while it is not their turn. */
const ROAMS = 1.3
/** A bee flies about the garden in wide bows, and now and then sits down on a flower for a moment. */
export function roam(s: Garden, b: Roamer, dt: number, rng: Rng) {
  if ((b.sits ?? 0) > 0) return void (b.sits! -= dt)
  const inBloom = (at: number) => (s.plots[at]?.grown ?? 0) >= 1
  if (b.to !== undefined && !inBloom(b.to)) delete b.to
  if (b.to === undefined && (b.calm = (b.calm ?? 1 + rng() * 4) - dt) <= 0) {
    const near = s.plots.flatMap((_, at) => (inBloom(at) && Math.hypot(headOf(at).x - b.x, headOf(at).y - b.y) < 2.2 ? [at] : []))
    if (near.length) b.to = near[Math.floor(rng() * near.length)]
    else b.calm = 1
  }
  if (b.to === undefined) {
    const [lo, hi] = airEdges(s)
    bow(b, dt, ROAMS, lo, hi, rng, 1.1)
  } else {
    const [dx, dy] = [headOf(b.to).x - b.x, headOf(b.to).y - 0.3 - b.y]
    const far = Math.hypot(dx, dy)
    const part = Math.min(1, (ROAMS * dt) / (far || 1e-6))
    if (far > 0.02) b.way = Math.atan2(dy, dx)
    ;[b.x, b.y] = [b.x + dx * part, b.y + dy * part]
    if (part === 1) {
      ;[b.sits, b.calm] = [0.3 + rng() * 2.4, 2 + rng() * 5]
      delete b.to
    }
  }
  if ('left' in b) b.left = Math.cos(b.way ?? 0) < 0
}
/** Whether a bee has come in from the meadow, so it may call. */
export const isIn = (s: Garden, b: { x: number }) => b.x > airEdges(s)[0] + 0.3
function bow(b: Roamer, dt: number, quick: number, lo: number, hi: number, rng: Rng, bends = 1.8) {

  // One just come in flies on into the garden.
  b.way ??= b.x < lo ? 0 : rng() * Math.PI * 2
  b.bend = Math.max(-bends, Math.min(bends, (b.bend ?? 0) + (rng() - 0.5) * 7 * bends * dt))
  const edge = Math.min(b.x - lo, hi - b.x, b.y - lo, hi - b.y)
  const home = Math.atan2(SIDE / 2 - b.y, SIDE / 2 - b.x) - b.way
  b.way += (edge < 0.9 ? Math.max(-3, Math.min(3, Math.atan2(Math.sin(home), Math.cos(home)) * 3)) : b.bend) * dt
  b.x += Math.cos(b.way) * quick * dt
  b.y += Math.sin(b.way) * quick * dt
}
/** A flower played in an orchid bee's song bursts with pollen; with the heady perfume it uses its power too. */
function perfume(s: Garden, at: number, chained: boolean) {
  s.glints ??= []
  if (rank(s, 'orchid-power') && hasPower(s.plots[at]?.species ?? 'common-daisy')) s.glints.push({ at, t: 0.02, power: true, chained })
  s.glints.push({ at, t: 0.02, times: ORCHID_BURSTS[rank(s, 'rich-bouquet')], bright: 2 })
}
/** Where a flower's head is, for a click. */
export const headOf = (at: number) => {
  const [r, c] = rowCol(at)
  return { x: c + 0.5, y: r + 0.4 }
}

// --- The orchid bee's song ---

/** So many flowers in bloom all over the meadow: each the farthest from all before it, out of a handful drawn by chance, so they are spread wide and never twice the same. */
function scattered(s: Garden, many: number, rng: Rng, but: (at: number) => boolean = () => false): number[] {
  const left = s.plots.flatMap((p, i) => (p && p.grown >= 1 && !but(i) ? [i] : []))
  const all = left.splice(Math.floor(rng() * left.length), 1)
  const apart = (i: number) => Math.min(...all.map((o) => Math.hypot(headOf(i).x - headOf(o).x, headOf(i).y - headOf(o).y)))
  while (all.length < many && left.length) {
    const some = Array.from({ length: 6 }, () => left[Math.floor(rng() * left.length)])
    const next = some.reduce((a, z) => (apart(z) > apart(a) ? z : a))
    all.push(next)
    left.splice(left.indexOf(next), 1)
  }
  return all
}
/** Flowers in the order of a way through them: from a place to the nearest, and on to the nearest left, so its lines seldom cross. */
function wayThrough(flowers: number[], x: number, y: number): number[] {
  const left = [...flowers]
  const way: number[] = []
  for (let at = { x, y }; left.length; at = headOf(way.at(-1)!)) {
    const far = (i: number) => Math.hypot(headOf(i).x - at.x, headOf(i).y - at.y)
    way.push(left.splice(left.indexOf(left.reduce((a, z) => (far(z) < far(a) ? z : a))), 1)[0])
  }
  return way
}
/** Clicked, an orchid bee sings a song on a few flowers all over the meadow: as long as the last one played right, and one note more. */
function strikeUp(s: Garden, k: number, rng: Rng, news: News[]) {
  const b = s.orchids[k]
  const kin = scattered(s, SONG_FLOWERS, rng)
  const notes: number[] = []
  while (notes.length < (s.songLong ?? SONG_STARTS)) {
    const n = Math.floor(rng() * kin.length)
    // No note twice in a row, or it would look like one.
    notes.push(n === notes.at(-1) ? (n + 1) % kin.length : n)
  }
  // Only flowers that have a note are part of it.
  const used = kin.filter((_, n) => notes.includes(n))
  b.doing = 'call'
  s.song = { k, kin: used, notes: notes.map((n) => used.indexOf(kin[n])), heard: 0, next: 0, t: 0, wait: 0 }
  news.push({ kind: 'song', kin: used })
}
/** Seconds between two notes: every song lasts as long, so the more notes, the faster she flies. */
export const songStep = (notes: number) => Math.max(SONG_LEAST_STEP, SONG_LASTS / notes)
/** She flies from flower to flower and sings; after the last note it is the hand's turn, and it may not wait too long. */
function sings(s: Garden, dt: number, news: News[]) {
  const q = s.song!
  const b = s.orchids[q.k]
  q.t += dt
  if (q.heard < q.notes.length) {
    const to = headOf(q.kin[q.notes[q.heard]])
    const every = songStep(q.notes.length)
    const left = SONG_FIRST + q.heard * every - q.t
    // She is there a little before the note.
    const fly = left - every * 0.15
    flyTo(b, to.x, to.y - 0.45, fly <= dt ? 99 : (Math.hypot(to.x - b.x, to.y - 0.45 - b.y) * dt) / fly)
    if (left > 0) return
    news.push({ kind: 'note', at: q.kin[q.notes[q.heard]], k: q.notes[q.heard] })
    if (++q.heard === q.notes.length) q.wait = SONG_WAITS + SONG_ENDS
  } else if ((q.wait -= dt) <= 0) sung(s, false, news)
}
/** A click while she sings: on the flower whose note is next, it bursts; on another of hers, the song is over. Elsewhere it is not for the song. */
function playNote(s: Garden, x: number, y: number, news: News[]): boolean {
  const q = s.song!
  const n = q.kin.findIndex((at) => Math.hypot(headOf(at).x - x, headOf(at).y - y) < SONG_REACH)
  if (n < 0) return false
  if (q.heard < q.notes.length) return true
  if (n !== q.notes[q.next]) {
    sung(s, false, news)
    return true
  }
  perfume(s, q.kin[n], q.next > 0)
  news.push({ kind: 'played', at: q.kin[n], k: n })
  q.wait = SONG_WAITS
  if (++q.next === q.notes.length) sung(s, true, news)
  return true
}
/** The song is over: played right, its flowers all burst again, and the next song is a note longer; if not, a note shorter. */
function sung(s: Garden, done: boolean, news: News[]) {
  const q = s.song!
  delete s.song
  rest(s)
  s.songLong = Math.max(SONG_LEAST, q.notes.length + (done ? 1 : -1))
  // Every note rings once more, in its order.
  if (done) for (const [k, n] of q.notes.entries()) (s.glints ??= []).push({ at: q.kin[n], t: 0.3 + 0.08 * k, times: ORCHID_BURSTS[rank(s, 'rich-bouquet')] * SONG_ENCORE[rank(s, 'orchid-scent')], bright: 2 })
  news.push({ kind: 'sung', kin: q.kin, done, at: q.kin[q.notes[Math.min(q.next, q.notes.length - 1)]] })
  if (s.orchids[q.k]) again(s.orchids[q.k])
}

// --- The mason bee's circles ---

/** Whether a place lies within a loop. */
function within(path: { x: number; y: number }[], x: number, y: number) {
  let is = false
  for (let i = 0, j = path.length - 1; i < path.length; j = i++) {
    const [a, b] = [path[i], path[j]]
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) is = !is
  }
  return is
}
/**
 * The cursor moves while a mason bee is circled. Each time it has gone all the way round her, the flowers inside the loop,
 * as far as her reach, burst with pollen, and every circle gives more than the one before. Either way round counts.
 */
export function drawTo(s: Garden, x: number, y: number, news: News[] = []) {
  const c = s.circles
  if (!c) return
  const [dx, dy] = [x - c.x, y - c.y]
  // Right on top of her there is no telling which way it goes round.
  if (Math.hypot(dx, dy) < CIRCLE_NEAR) return void delete c.last
  const now = Math.atan2(dy, dx)
  c.path.push({ x, y })
  if (c.path.length > 240) c.path.shift()
  const step = c.last === undefined ? 0 : Math.atan2(Math.sin(now - c.last), Math.cos(now - c.last))
  c.last = now
  c.turned += step
  const b = s.masons[c.k]
  if (b) b.left = dx < 0
  if (Math.abs(c.turned) < 2 * Math.PI) return
  c.count++
  c.turned -= Math.sign(c.turned) * 2 * Math.PI
  const loop = c.path
  c.path = [{ x, y }]
  const at = s.plots.flatMap((p, i) => {
    const h = headOf(i)
    const far = Math.hypot(h.x - c.x, h.y - c.y)
    return p && p.grown >= 1 && far < CIRCLE_REACH && (i === b?.at || within(loop, h.x, h.y)) ? [i] : []
  })
  const times = CIRCLE_BURSTS[rank(s, 'mason-load')] * (1 + CIRCLE_MORE * (c.count - 1))
  for (const i of at) (s.glints ??= []).push({ at: i, t: 0.02, times, bright: 2 })
  news.push({ kind: 'circle', x: c.x, y: c.y, count: c.count, loop, at })
}
/** The time is up: she flies on. */
function circled(s: Garden, news: News[]) {
  const c = s.circles!
  delete s.circles
  rest(s)
  news.push({ kind: 'circled', x: c.x, y: c.y, count: c.count })
  if (s.masons[c.k]) again(s.masons[c.k])
}

/** Orchid and mason bees: from flower to flower, a while on each; on her turn she calls from the next she comes to. */
function flyCallers(s: Garden, kind: 'orchid' | 'mason', bees: Caller[], stay: number, pace: number, dt: number, rng: Rng, news: News[]) {
  const inBloom = (at: number) => (s.plots[at]?.grown ?? 0) >= 1
  bees.forEach((b, k) => {
    if (b.at >= 0 && !inBloom(b.at)) {
      if (b.doing === 'call') over(s)
      again(b)
    }
    if (b.doing === 'call') return
    if (winters(s, b, dt, rng)) return void (b.at = -1)
    const due = s.due === kind
    if (b.at < 0) {
      const far = (at: number) => Math.hypot(headOf(at).x - b.x, headOf(at).y - b.y)
      let all = s.plots.flatMap((_, at) => (inBloom(at) && !s.orchids.some((o) => o.at === at) ? [at] : []))
      // With somebody waiting for her, she goes to one near by.
      if (due) all = all.sort((x, y) => far(x) - far(y)).slice(0, 6)
      if (!all.length) return
      b.at = all[Math.floor(rng() * all.length)]
      // Sometimes only a moment, sometimes longer.
      b.sits = stay * (0.3 + rng() * 1.4)
    }
    const [r, c] = rowCol(b.at)
    if (!flyTo(b, c + 0.5, r + (kind === 'orchid' ? 0.07 : 0.1), pace * dt)) return
    if (due) return ask(s, kind, k, news)
    if ((b.sits -= dt) <= 0) b.at = -1
  })
}
export const flyOrchids = (s: Garden, dt: number, rng: Rng, news: News[]) => flyCallers(s, 'orchid', s.orchids, 1.2, 1.6, dt, rng, news)
export const flyMasons = (s: Garden, dt: number, rng: Rng, news: News[]) => flyCallers(s, 'mason', s.masons, 2.5, 1.5, dt, rng, news)

/** The night bee: about the garden by day like the others, until it is her turn; while the night she brought lasts, she is one of its bees. */
export function flyNight(s: Garden, dt: number, rng: Rng, news: News[]) {
  if (!rank(s, 'night-bees')) return void delete s.nightBee
  const b = (s.nightBee ??= { ...fromLeft(s, rng), left: false, doing: 'seek', sits: 0, tx: 0, ty: 0, at: -1 })
  if (b.doing === 'call' || winters(s, b, dt, rng)) return
  if (s.due === 'night' && isIn(s, b)) ask(s, 'night', 0, news)
  else roam(s, b, dt, rng)
}

/** A flower in bloom a few patches from a place, for an emerald bee to be brought to. */
function farFlower(s: Garden, x: number, y: number, rng: Rng): number[] {
  const all = s.plots.flatMap((p, at) => {
    const [r, c] = rowCol(at)
    const far = Math.hypot(c + 0.5 - x, r + 0.5 - y)
    return p && p.grown >= 1 && far >= 1.8 && far <= 3.6 ? [at] : []
  })
  return all.length ? [all[Math.floor(rng() * all.length)]] : []
}
/** Emerald bees fly about the garden until it is their turn. */
export function flyEmeralds(s: Garden, dt: number, rng: Rng, news: News[]) {
  if (!s.emeralds.length) return
  const away = new Set(s.emeralds.filter((b, k) => b.doing !== 'call' && s.drag?.k !== k && winters(s, b, dt, rng)))
  s.emeralds.forEach((b, k) => {
    if (away.has(b)) return
    if (b.doing === 'call' || s.drag?.k === k || s.due !== 'emerald') return
    const many = CHAIN[rank(s, 'emerald-chain')]
    // One lies near by; several lie all over the meadow, but none right under her.
    b.goals = many > 1 ? wayThrough(scattered(s, many, rng, (at) => Math.hypot(headOf(at).x - b.x, headOf(at).y - b.y) < 1.2), b.x, b.y) : farFlower(s, b.x, b.y, rng)
    if (b.goals.length) ask(s, 'emerald', k, news)
  })
  // Calling, or held, she glides no more.
  for (const [k, b] of s.emeralds.entries()) if (!away.has(b) && b.doing !== 'call' && s.drag?.k !== k) roam(s, b, dt, rng)
}

// --- The night bees ---

/** Night falls over the garden: the night bees wake. */
export function nightFalls(s: Garden, normal: number) {
  if (s.night) s.night.normal = normal
  else if (rank(s, 'night-bees')) s.night = { count: 0, normal, wait: 0.8 }
}
/** How long the ring round the next night bee takes to close. */
export const nightShows = (s: Garden, count: number) => {
  const calm = rank(s, 'night-calm')
  return Math.max(NIGHT_LEAST[calm], NIGHT_SHOWS[calm] * NIGHT_FADES ** count)
}
/** The game goes on, and the shimmer with it, until a night bee gets away. */
export function nightBees(s: Garden, dt: number, rng: Rng, news: News[]) {
  const n = s.night
  if (!n) return
  n.normal -= dt
  const b = n.bee
  if (!b) {
    if ((n.wait -= dt) <= 0) {
      const [lo, hi] = airEdges(s)
      const any = () => lo + 0.9 + rng() * (hi - lo - 1.8)
      let at = { x: any(), y: any() }
      for (let k = 0; k < 12 && n.x !== undefined && Math.hypot(at.x - n.x, at.y - n.y!) < 1.5; k++) at = { x: any(), y: any() }
      // The first waits a while to be seen. After some, they no longer keep still.
      const closes = nightShows(s, n.count) * (n.count ? 1 : 1.3)
      n.bee = { ...at, vx: n.count > 5 ? (rng() - 0.5) * Math.min(1.6, n.count * 0.09) : 0, age: 0, closes, life: closes + NIGHT_LATE }
    }
  } else {
    b.age += dt
    const [lo, hi] = airEdges(s)
    b.x = Math.max(lo + 0.5, Math.min(hi - 0.5, b.x + b.vx * dt))
    if (b.age >= b.life) return dawn(s, news)
  }
  s.shimmer = Math.max(n.normal, 0.5)
}
/** One got away: the shimmer lasts no longer than it would have. */
function dawn(s: Garden, news: News[]) {
  const n = s.night!
  if (n.count) news.push({ kind: 'dawn', count: n.count, ...(n.bee && { x: n.bee.x, y: n.bee.y }) })
  s.nightBest = Math.max(s.nightBest ?? 0, n.count)
  s.shimmer = Math.max(n.normal, 0.01)
  delete s.night
}
/** A click while a night bee shows: on it as its ring closes, it is caught, right on the moment for twice as much, and the next one shows; long before that, nothing happens; beside it, the game is over, once it has begun, unless it was meant for dark pollen, in the air or lying there. */
export function catchNight(s: Garden, x: number, y: number, news: News[] = []): boolean {
  const n = s.night
  if (!n?.bee) return false
  if (Math.hypot(n.bee.x - x, n.bee.y - y) > CALL_REACH) {
    const near = (p: { x: number; y: number }) => Math.hypot(p.x - x, p.y - y) < handReach(s)
    if (n.count && !s.puffs.some((p) => p.kind === 'dark' && near(p)) && !s.drops?.some((d) => d.puff && near(d))) dawn(s, news)
    return false
  }
  const off = n.bee.age - n.bee.closes
  if (off < -NIGHT_EARLY) return true
  const perfect = Math.abs(off) <= NIGHT_PERFECT
  n.count++
  const pollen = gardenRate(s) * NIGHT_HONEY[rank(s, 'night-honey')] * n.count * (perfect ? 2 : 1) * hiveTimes(s) * natureTimes(s)
  pay(s, pollen)
  news.push({ kind: 'caughtNight', x: n.bee.x, y: n.bee.y, count: n.count, pollen, perfect })
  ;[n.x, n.y, n.wait] = [n.bee.x, n.bee.y, 0.12]
  delete n.bee
  return true
}
/** Whether a game is on, or a bee calls for one. */
export const gameOn = (s: Garden) => playing(s) || !!s.call || ending(s)
/** For the garden that shows the games: the clock stands still. */
export function hush(s: Garden) {
  if (!s.due) s.quiet = clockOf(s)
}
/** And now it is this one's turn. */
export function bring(s: Garden, kind: CallerKind) {
  ;[s.due, s.quiet] = [kind, 0]
}
