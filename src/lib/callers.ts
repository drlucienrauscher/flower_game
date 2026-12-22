// The bees there is something to do with, each its own game. A bumblebee buzzes as fast as she is clicked (garden.ts); a
// carpenter bee hums about the garden to be followed and clicked over and over; an orchid bee sets a bouquet ringing, each flower
// to be clicked as its ring closes; a mason bee has circles drawn round her; an emerald bee is dragged onto a flower; and a night bee, clicked,
// brings the night, in which night bees show one after another and have to be caught before they fade. They call one at a
// time, on one common clock: the rarer the bee, the seldomer it is her turn, and the more her game gives.
import {
  DOOR, fromLeft, handReach, SIDE, airEdges, beginShimmer, beside, buzz, flyTo, gardenRate, giftOf, drop, hiveTimes, isOpen, lift, natureTimes, pay, rank, ringAt, rowCol, shakeGold, snowedIn, widthOf, type Garden, type News, type Pollinator, type Rng, type Scout,
} from './garden'
import {
  BEE_CLOCK, BEE_TURNS, CALL_REACH, CALL_SECONDS, BOUQUET_EARLY, BOUQUET_FIRST, BOUQUET_LATE, BOUQUET_PERFECT, BOUQUET_REACH, BOUQUET_STEP, GAME_ENDS, CHARGE_BURSTS, CHARGE_LIFTS, CHARGE_SECONDS, CHASE_CLICK, CHASE_FASTER, CHASE_FASTEST, CHASE_FULL, CHASE_LOSES, CHASE_NEAR, CHASE_REACH, CHASE_REST, CHASE_SILVER, CHASE_STEP, COLOURS, DRAG_REACH, DRAG_SECONDS, EMERALD_POLISH, EMERALD_WIDE, GEM_GAP, GEM_SHARE, FINDS, NIGHT_FADES, NIGHT_HONEY, NIGHT_LEAST, NIGHT_SHOWS, ORCHID_BURSTS, ORCHID_KIN, SPECIALS, CIRCLE_BURSTS, CIRCLE_MORE, CIRCLE_NEAR, CIRCLE_REACH, CIRCLE_SECONDS,
} from './skills'
import { hasPower } from './species'

export type CallerKind = 'bumblebee' | 'carpenter' | 'orchid' | 'mason' | 'emerald' | 'night'

/** An orchid bee or a mason bee: about its work, waiting until it may call, or calling. */
export interface Caller {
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
}
/** The one call there is: whose, the seconds it still lasts, and of how many. */
export interface Call {
  kind: CallerKind
  k: number
  t: number
  of: number
  /** How many seconds it has gone on. */
  on: number
  /** A bumblebee's or a carpenter bee's: how often she has been clicked, the pollen that gave, and the seconds until a click counts again. */
  hits?: number
  given?: number
  rest?: number
  /** An emerald bee let go of on her way: the flowers she has flown over so far. */
  path?: number[]
}
/** An emerald bee: where it is and which way it glides, and the puffs it has turned; and the flower she lights up with. */
export interface Emerald {
  x: number
  y: number
  way: number
  bend: number
  hit: number[]
  doing?: 'glide' | 'call'
  at?: number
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
/** An emerald bee being dragged: which, the flowers she has flown over, the one she is to be let go on, and the seconds left. */
export interface Drag {
  k: number
  path: number[]
  at: number
  t: number
}
/** The night bees' game: how many have been caught, the seconds the shimmer would have had left without them, and the bee that shows. */
export interface Night {
  count: number
  normal: number
  wait: number
  bee?: { x: number; y: number; vx: number; age: number; life: number }
  /** Where the last one was. */
  x?: number
  y?: number
}

export const newCaller = (s: Garden, rng: Rng): Caller => ({ ...fromLeft(s, rng), left: false, doing: 'seek', sits: 0, tx: DOOR.x, ty: DOOR.y, at: -1 })
export const newEmerald = (s: Garden, rng: Rng): Emerald => ({ ...fromLeft(s, rng), way: 0, bend: 0, hit: [], doing: 'glide' })

/** The bees of a kind that may call. */
const callersOf = (s: Garden, kind: CallerKind): { doing?: string; x: number; y: number }[] =>
  kind === 'bumblebee' ? s.pollinators : kind === 'carpenter' ? s.scouts : kind === 'orchid' ? s.orchids : kind === 'mason' ? s.masons : kind === 'emerald' ? s.emeralds : s.nightBee ? [s.nightBee] : []
/** The bee that calls. */
export const callerOf = (s: Garden, c = s.call): (Pollinator | Scout | Caller | Emerald) | undefined => c && (callersOf(s, c.kind)[c.k] as Pollinator | Scout | Caller | Emerald | undefined)

/** A game is being played: no bee calls meanwhile. */
const playing = (s: Garden) => s.shimmer > 0 || !!s.bouquet || !!s.circles || !!s.drag || snowedIn(s)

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
  const q = s.bouquet
  if (q) {
    q.t += dt
    while (s.bouquet && q.t > closesAt(q.next) + BOUQUET_LATE) {
      news.push({ kind: 'missed', at: q.kin[q.next] })
      onward(s, news)
    }
  }
  if (s.circles && (s.circles.t -= dt) <= 0) circled(s, news)
  if (s.drag && (s.drag.t -= dt) <= 0) letGo(s, -99, -99, news)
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
    Object.assign(b, { sits: 0.001, after: c.hits ? 0.6 : 0 })
    news.push(c.hits ? { kind: 'buzzedOut', x: b.x, y: b.y, pollen: c.given ?? 0 } : { kind: 'unheard', x: b.x, y: b.y })
    return
  }
  news.push({ kind: 'unheard', x: b.x, y: b.y })
  if (c.kind === 'carpenter') Object.assign(b, { doing: 'home', t: 2 })
  else again(b as Caller | Emerald)
}
export function over(s: Garden) {
  delete s.call
  rest(s)
}
/** Back to its work. */
function again(b: Caller | Emerald) {
  if ('hit' in b) return Object.assign(b, { doing: 'glide', at: -1 })
  Object.assign(b, { doing: 'seek', at: -1, sits: 0 })
}
/** A click: whether it was on the bee that calls, which then does what it came for. */
export function answer(s: Garden, x: number, y: number, rng: Rng = Math.random, news: News[] = []): boolean {
  if (s.bouquet) return pick(s, x, y, news)
  // The cursor draws: a click meanwhile is part of that.
  if (s.circles) return true
  const b = callerOf(s)
  // What is clicked just after her great hum, or a bumblebee's buzz, was still meant for her.
  if (s.pollinators.some((o) => (o.after ?? 0) > 0 && Math.hypot(o.x - x, o.y - y) < CHASE_NEAR)) return true
  if (s.scouts.some((o) => o.doing === 'buzz' && (o.circled ?? 0) < 0.6 && Math.hypot(o.x - x, o.y - y) < CHASE_NEAR)) return true
  if (!s.call || !b || s.shimmer > 0) return false
  if (s.call.kind === 'bumblebee') return buzz(s, x, y, rng, news)
  const { kind, k } = s.call
  const far = Math.hypot(b.x - x, b.y - y)
  if (kind === 'carpenter') return far < CHASE_REACH ? chased(s, rng, news) : !!s.call.hits && far < CHASE_NEAR
  if (kind === 'emerald') return grab(s, x, y)
  if (far > CALL_REACH) return false
  over(s)
  act(s, kind, k, rng, news)
  return true
}
/** The emerald bee that calls is taken hold of, to be dragged: whether she was. */
export function grab(s: Garden, x: number, y: number): boolean {
  const b = s.call?.kind === 'emerald' ? s.emeralds[s.call.k] : undefined
  if (!b || Math.hypot(b.x - x, b.y - y) > CALL_REACH * 1.2) return false
  s.drag = { k: s.call!.k, path: s.call!.path ?? [], at: b.at ?? -1, t: s.call!.path ? s.call!.t : DRAG_SECONDS }
  delete s.call
  return true
}
/** She is dragged on: every flower she passes over joins her flight. */
export function dragTo(s: Garden, x: number, y: number) {
  const d = s.drag
  const b = d && s.emeralds[d.k]
  if (!b) return
  if (Math.abs(x - b.x) > 0.01) b.way = x < b.x ? Math.PI : 0
  ;[b.x, b.y] = [x, y]
  const at = Math.floor(y) * SIDE + Math.floor(x)
  if (at >= 0 && at < SIDE * SIDE && Math.floor(x) >= 0 && Math.floor(x) < SIDE && (s.plots[at]?.grown ?? 0) >= 1 && !d.path.includes(at) && at !== d.at) d.path.push(at)
}
/** She is let go: on her flower, it and every flower she flew over are charged, and with a bright landing it uses its power; anywhere else she waits, to be taken hold of again, until her time is up. */
export function letGo(s: Garden, x: number, y: number, news: News[] = []) {
  const d = s.drag
  if (!d) return
  delete s.drag
  rest(s)
  const b = s.emeralds[d.k]
  const done = d.at >= 0 && Math.hypot(headOf(d.at).x - x, headOf(d.at).y - y) < DRAG_REACH
  if (!done && b && d.t > 0.3) {
    s.call = { kind: 'emerald', k: d.k, t: d.t, of: DRAG_SECONDS, on: DRAG_SECONDS - d.t, path: d.path }
    b.doing = 'call'
    return
  }
  if (done) {
    for (const at of [...d.path, d.at]) {
      const p = s.plots[at]
      if (!p) continue
      ;[p.charged, p.charge] = [CHARGE_SECONDS, CHARGE_LIFTS[rank(s, 'emerald-charge')]]
      ;(s.glints ??= []).push({ at, t: 0.02, times: CHARGE_BURSTS[rank(s, 'emerald-charge')], bright: 2 })
    }
    if (rank(s, 'emerald-target') && hasPower(s.plots[d.at]?.species ?? 'common-daisy')) s.glints!.push({ at: d.at, t: 0.3, power: true })
  }
  news.push({ kind: 'charged', path: d.path, at: d.at, done })
  if (b) again(b)
}
/** Clicked, the bee does what she came for. */
function act(s: Garden, kind: CallerKind, k: number, rng: Rng, news: News[]) {
  if (kind !== 'night' && kind !== 'orchid' && kind !== 'mason') return
  const b = kind === 'night' ? s.nightBee! : (kind === 'orchid' ? s.orchids : s.masons)[k]
  news.push({ kind: 'answered', by: kind, x: b.x, y: b.y })
  if (kind === 'night') beginShimmer(s, b.x, b.y, news)
  else if (kind === 'orchid') ringFlowers(s, b.at, rng, news)
  else {
    // She stays where she is, and turns after the cursor.
    b.doing = 'call'
    s.circles = { k, x: b.x, y: b.y, count: 0, turned: 0, path: [], t: CIRCLE_SECONDS[rank(s, 'mason-sight')], of: CIRCLE_SECONDS[rank(s, 'mason-sight')] }
    return
  }
  again(b)
}
/** A click on the carpenter bee: she hums harder each time, and shakes more pollen loose. */
function chased(s: Garden, rng: Rng, news: News[]) {
  const c = s.call!
  const b = callerOf(s, c) as Scout
  if ((c.rest ?? 0) > 0) return true
  // Every click that counts keeps the chase going a little longer.
  c.t = c.of = CHASE_LOSES[rank(s, 'long-chase')]
  c.hits = (c.hits ?? 0) + 1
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
  const quick = (0.5 + 0.13 * widthOf(s)) * Math.min(CHASE_FASTEST, 1 + CHASE_FASTER * Math.floor((s.call?.hits ?? 0) / CHASE_STEP))
  b.way ??= rng() * Math.PI * 2
  b.bend = Math.max(-1.8, Math.min(1.8, (b.bend ?? 0) + (rng() - 0.5) * 12 * dt))
  const edge = Math.min(b.x - lo, hi - b.x, b.y - lo, hi - b.y)
  const home = Math.atan2(SIDE / 2 - b.y, SIDE / 2 - b.x) - b.way
  b.way += (edge < 0.9 ? Math.max(-3, Math.min(3, Math.atan2(Math.sin(home), Math.cos(home)) * 3)) : b.bend) * dt
  b.x += Math.cos(b.way) * quick * dt
  b.y += Math.sin(b.way) * quick * dt
  b.left = Math.cos(b.way) < 0
}
/** A flower an orchid bee has scented bursts with pollen; with the heady perfume it uses its power too. */
function perfume(s: Garden, at: number, chained: boolean, times = 1) {
  s.glints ??= []
  if (rank(s, 'orchid-power') && hasPower(s.plots[at]?.species ?? 'common-daisy')) s.glints.push({ at, t: 0.02, power: true, chained })
  s.glints.push({ at, t: 0.02, times: times * ORCHID_BURSTS[rank(s, 'rich-bouquet')], bright: 2 })
}
/** Clicked, an orchid bee sets ringing her flower and those in bloom nearest to it, of any family, the rest in an order of chance: the bouquet begins. */
function ringFlowers(s: Garden, at: number, rng: Rng, news: News[]) {
  const from = headOf(at)
  const far = (i: number) => Math.hypot(headOf(i).x - from.x, headOf(i).y - from.y)
  const rest = s.plots.flatMap((p, i) => (p && p.grown >= 1 && i !== at ? [i] : [])).sort((a, b) => far(a) - far(b) || a - b).slice(0, ORCHID_KIN[rank(s, 'orchid-scent')] - 1)
  for (let k = rest.length - 1; k > 0; k--) {
    const j = Math.floor(rng() * (k + 1))
    ;[rest[k], rest[j]] = [rest[j], rest[k]]
  }
  const kin = [at, ...rest]
  s.bouquet = { kin, next: 0, t: 0, hits: 0 }
  news.push({ kind: 'bouquet', kin })
}
/** Where a flower's head is, for a click. */
export const headOf = (at: number) => {
  const [r, c] = rowCol(at)
  return { x: c + 0.5, y: r + 0.4 }
}
/** When the ring of a bouquet's flower has closed on it, in seconds from the start. */
export const closesAt = (k: number) => BOUQUET_FIRST + k * BOUQUET_STEP
/**
 * A click in the bouquet: on the flower whose ring closes next, it bursts, twice as rich if the ring has just closed. Too
 * early, or on another of them, nothing happens. Elsewhere it is not for the bouquet.
 */
export function pick(s: Garden, x: number, y: number, news: News[]): boolean {
  const q = s.bouquet!
  const near = (at: number) => Math.hypot(headOf(at).x - x, headOf(at).y - y) < BOUQUET_REACH
  const [at, k] = [q.kin[q.next], q.next]
  if (!near(at)) return q.kin.some(near)
  const off = q.t - closesAt(k)
  if (off < -BOUQUET_EARLY) return true
  const perfect = Math.abs(off) <= BOUQUET_PERFECT
  perfume(s, at, k > 0, perfect ? 2 : 1)
  q.hits++
  news.push({ kind: 'picked', at, k, perfect })
  onward(s, news)
  return true
}
/** On to the next ring; after the last, the bouquet is over, and if none was missed every flower in it bursts once more. */
function onward(s: Garden, news: News[]) {
  const q = s.bouquet!
  if (++q.next < q.kin.length) return
  const done = q.hits === q.kin.length
  delete s.bouquet
  rest(s)
  if (done) for (const [k, at] of q.kin.entries()) (s.glints ??= []).push({ at, t: 0.3 + 0.08 * k, times: ORCHID_BURSTS[rank(s, 'rich-bouquet')], bright: 2 })
  news.push({ kind: 'bunched', kin: q.kin, done })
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
    const due = s.due === kind
    if (b.at < 0) {
      const far = (at: number) => Math.hypot(headOf(at).x - b.x, headOf(at).y - b.y)
      let all = s.plots.flatMap((_, at) => (inBloom(at) && !s.orchids.some((o) => o.at === at) ? [at] : []))
      // With somebody waiting for her, she goes to one near by.
      if (due) all = all.sort((x, y) => far(x) - far(y)).slice(0, 6)
      if (!all.length) return
      b.at = all[Math.floor(rng() * all.length)]
      b.sits = stay
    }
    const [r, c] = rowCol(b.at)
    if (!flyTo(b, c + 0.5, r + (kind === 'orchid' ? 0.07 : 0.1), pace * dt)) return
    if (due) return ask(s, kind, k, news)
    if ((b.sits -= dt) <= 0) b.at = -1
  })
}
export const flyOrchids = (s: Garden, dt: number, rng: Rng, news: News[]) => flyCallers(s, 'orchid', s.orchids, 1.2, 1.6, dt, rng, news)
export const flyMasons = (s: Garden, dt: number, rng: Rng, news: News[]) => flyCallers(s, 'mason', s.masons, 2.5, 1.5, dt, rng, news)

/** The night bee: away by day, until on her turn she comes and waits on the garden to be clicked. */
export function flyNight(s: Garden, rng: Rng, news: News[]) {
  if (!rank(s, 'night-bees')) return void delete s.nightBee
  const b = (s.nightBee ??= { ...fromLeft(s, rng), left: false, doing: 'seek', sits: 0, tx: 0, ty: 0, at: -1 })
  if (b.doing === 'call' || s.due !== 'night') return
  const [lo, hi] = airEdges(s)
  ;[b.x, b.y] = [lo + 1 + rng() * (hi - lo - 2), lo + 1 + rng() * (hi - lo - 2)]
  ask(s, 'night', 0, news)
}

/** A flower in bloom a few patches from a place, for an emerald bee to be brought to. */
function farFlower(s: Garden, x: number, y: number, rng: Rng): number {
  const all = s.plots.flatMap((p, at) => {
    const [r, c] = rowCol(at)
    const far = Math.hypot(c + 0.5 - x, r + 0.5 - y)
    return p && p.grown >= 1 && far >= 1.8 && far <= 3.6 ? [at] : []
  })
  return all.length ? all[Math.floor(rng() * all.length)] : -1
}
/** Emerald bees glide in wide bows over the garden, and each puff one passes turns into a finer colour, or now and then into special pollen. */
export function flyEmeralds(s: Garden, dt: number, rng: Rng, news: News[]) {
  if (!s.emeralds.length) return
  s.emeralds.forEach((b, k) => {
    if (b.doing === 'call' || s.drag?.k === k || s.due !== 'emerald') return
    b.at = farFlower(s, b.x, b.y, rng)
    if (b.at >= 0) ask(s, 'emerald', k, news)
  })
  const [lo, hi] = airEdges(s)
  const [wide, polish, gems] = [EMERALD_WIDE[rank(s, 'emerald-wide')], EMERALD_POLISH[rank(s, 'emerald-lift')], rank(s, 'emerald-gems')]
  const known = SPECIALS.filter((x) => rank(s, x))
  // They know one colour more than the garden does.
  const most = Math.min(COLOURS.length, rank(s, 'colours') + 1)
  s.gemGap = Math.max(0, (s.gemGap ?? 0) - dt)
  for (const [k, b] of s.emeralds.entries()) {
    // Calling, or held, she glides no more.
    if (b.doing === 'call' || s.drag?.k === k) continue
    b.bend = Math.max(-1.1, Math.min(1.1, b.bend + (rng() - 0.5) * 8 * dt))
    const edge = Math.min(b.x - lo, hi - b.x, b.y - lo, hi - b.y)
    const home = Math.atan2(SIDE / 2 - b.y, SIDE / 2 - b.x) - b.way
    b.way += (edge < 0.9 ? Math.max(-2.2, Math.min(2.2, Math.atan2(Math.sin(home), Math.cos(home)) * 3)) : b.bend) * dt
    b.x += Math.cos(b.way) * 1.3 * dt
    b.y += Math.sin(b.way) * 1.3 * dt
    for (const p of s.puffs) {
      if ((p.kind !== 'flower' && p.kind !== 'wild') || Math.hypot(p.x - b.x, p.y - b.y) > wide || b.hit.includes(p.id)) continue
      b.hit.push(p.id)
      if (known.length && s.gemGap <= 0 && rng() < GEM_SHARE[gems]) {
        s.gemGap = GEM_GAP[gems]
        p.kind = known[Math.floor(rng() * known.length)]
        delete p.hue
        news.push({ kind: 'gem', x: p.x, y: p.y })
      } else {
        const was = p.hue
        lift(s, p, news, most)
        if (p.hue !== was) p.worth *= polish
      }
    }
    if (b.hit.length > 60) b.hit.splice(0, 30)
  }
}

// --- The night bees ---

/** Night falls over the garden: the night bees wake. */
export function nightFalls(s: Garden, normal: number) {
  if (s.night) s.night.normal = normal
  else if (rank(s, 'night-bees')) s.night = { count: 0, normal, wait: 0.8 }
}
/** How long the next night bee shows. */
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
      n.bee = { ...at, vx: n.count > 5 ? (rng() - 0.5) * Math.min(1.6, n.count * 0.09) : 0, age: 0, life: nightShows(s, n.count) * (n.count ? 1 : 1.5) }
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
/** A click while a night bee shows: on it, it is caught, and the next one shows; beside it, the game is over, once it has begun, unless it was meant for dark pollen, in the air or lying there. */
export function catchNight(s: Garden, x: number, y: number, news: News[] = []): boolean {
  const n = s.night
  if (!n?.bee) return false
  if (Math.hypot(n.bee.x - x, n.bee.y - y) > CALL_REACH) {
    const near = (p: { x: number; y: number }) => Math.hypot(p.x - x, p.y - y) < handReach(s)
    if (n.count && !s.puffs.some((p) => p.kind === 'dark' && near(p)) && !s.drops?.some((d) => d.puff && near(d))) dawn(s, news)
    return false
  }
  n.count++
  const pollen = gardenRate(s) * NIGHT_HONEY[rank(s, 'night-honey')] * n.count * hiveTimes(s) * natureTimes(s)
  pay(s, pollen)
  news.push({ kind: 'caughtNight', x: n.bee.x, y: n.bee.y, count: n.count, pollen })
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
/** Where a carpenter bee comes back to, until she may call: by the hive, where there is room to see it. */
export const callPlace = (t: number) => {
  const at = ringAt(t)
  return { x: DOOR.x + (at.x - DOOR.x) * 1.15, y: at.y - 0.15 }
}
