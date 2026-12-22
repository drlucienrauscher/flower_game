// The bees there is something to do with, each its own game. A bumblebee buzzes as fast as she is clicked (garden.ts); a
// carpenter bee hums about the garden to be followed and clicked over and over; an orchid bee numbers a bouquet to click in
// order; a mason bee lights a trail to click tile by tile; an emerald bee is dragged onto a flower; and a night bee, clicked,
// brings the night, in which night bees show one after another and have to be caught before they fade. They call one at a
// time, so there is never a search.
import {
  DOOR, fromLeft, SIDE, airEdges, around, beginShimmer, beside, famAt, flyTo, gardenRate, giftOf, drop, hiveTimes, isOpen, kinOf, lift, natureTimes, pay, rank, ringAt, rowCol, shakeGold, snowedIn, widthOf, type Garden, type News, type Rng, type Scout,
} from './garden'
import {
  CALL_GAP, CALL_REACH, CALL_SECONDS, BOUQUET_FIRST, BOUQUET_REACH, BOUQUET_STEP, CHARGE_LIFTS, CHARGE_SECONDS, CHASE_CLICK, CHASE_FASTER, CHASE_FASTEST, CHASE_FULL, CHASE_LOSES, CHASE_NEAR, CHASE_REACH, CHASE_REST, CHASE_SILVER, CHASE_STEP, COLOURS, DRAG_REACH, DRAG_SECONDS, EMERALD_POLISH, EMERALD_REST, EMERALD_WIDE, GEM_GAP, GEM_SHARE, FINDS, KIN_HUSH, MASON_LOAD, MASON_REST, NIGHT_EVERY, NIGHT_FADES, NIGHT_HONEY, NIGHT_LEAST, NIGHT_SHOWS, ORCHID_BURSTS, ORCHID_KIN, ORCHID_REST, SELF_SECONDS, SELF_SHARE, SPECIALS, TRAIL_AHEAD, TRAIL_FASTER, TRAIL_FIRST, TRAIL_LEAST,
} from './skills'
import { hasPower } from './species'

export type CallerKind = 'carpenter' | 'orchid' | 'mason' | 'emerald' | 'night'

/** An orchid bee or a mason bee: about its work, waiting until it may call, or calling. */
export interface Caller {
  x: number
  y: number
  left: boolean
  doing: 'seek' | 'wait' | 'call'
  /** Seconds until it has found what it looks for; and those it still sits where it is. */
  t: number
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
  /** A carpenter bee's: how often she has been clicked, the pollen that gave, and the seconds until a click counts again. */
  hits?: number
  given?: number
  rest?: number
}
/** An emerald bee: where it is and which way it glides, and the puffs it has turned; the seconds until she lights up with a flower, and which. */
export interface Emerald {
  x: number
  y: number
  way: number
  bend: number
  hit: number[]
  doing?: 'glide' | 'wait' | 'call'
  t?: number
  at?: number
}
/** A mason bee's trail of light: the tiles clicked, in order; those lit ahead, the first the one to click; and the seconds left for it, of how many. */
export interface Trail {
  done: number[]
  ahead: number[]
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

export const newCaller = (s: Garden, rng: Rng): Caller => ({ ...fromLeft(s, rng), left: false, doing: 'seek', t: 2 + rng() * 6, sits: 0, tx: DOOR.x, ty: DOOR.y, at: -1 })
export const newEmerald = (s: Garden, rng: Rng): Emerald => ({ ...fromLeft(s, rng), way: 0, bend: 0, hit: [], doing: 'glide', t: EMERALD_REST * (0.4 + rng() * 0.4) })

const SELF: Partial<Record<CallerKind, 'scout-self' | 'orchid-self' | 'mason-self'>> = { carpenter: 'scout-self', orchid: 'orchid-self', mason: 'mason-self' }
/** The bees of a kind that may call. */
const callersOf = (s: Garden, kind: CallerKind): { doing?: string; x: number; y: number }[] =>
  kind === 'carpenter' ? s.scouts : kind === 'orchid' ? s.orchids : kind === 'mason' ? s.masons : kind === 'emerald' ? s.emeralds : s.nightBee ? [s.nightBee] : []
/** The bee that calls. */
export const callerOf = (s: Garden, c = s.call): (Scout | Caller | Emerald) | undefined => c && (callersOf(s, c.kind)[c.k] as Scout | Caller | Emerald | undefined)

/** The kinds of bee with something to call for. */
const waiting = (s: Garden): CallerKind[] => (['carpenter', 'orchid', 'mason', 'emerald', 'night'] as const).filter((kind) => callersOf(s, kind).some((b) => b.doing === 'wait'))
/** A game is being played: no bee calls meanwhile. */
const playing = (s: Garden) => s.shimmer > 0 || !!s.bouquet || !!s.trail || !!s.drag || snowedIn(s)

/** A bee has something for the player: it calls, if no other does; and if one does, it waits, or does without once it can. */
export function ask(s: Garden, kind: CallerKind, k: number, rng: Rng, news: News[]) {
  if (playing(s)) return
  const self = !!SELF[kind] && rank(s, SELF[kind]!) > 0
  if (s.call || (s.quiet ?? 0) > 0) {
    if (self && s.call) act(s, kind, k, false, rng, news)
    return
  }
  // The kinds take turns, or the busiest would leave the others no room.
  if (kind === s.called && waiting(s).some((x) => x !== kind)) return
  s.called = kind
  // A carpenter bee is there to be followed, so she always takes her time.
  const t = self && kind !== 'carpenter' ? SELF_SECONDS : CALL_SECONDS
  s.call = { kind, k, t, of: t }
  callerOf(s)!.doing = 'call'
  news.push({ kind: 'call', by: kind })
}
/** The call runs on, unless the garden shimmers; unheard, the bee does it by itself if it can, or goes on its way. */
export function calls(s: Garden, dt: number, rng: Rng, news: News[]) {
  if (s.shimmer > 0) return
  const q = s.bouquet
  if (q && (q.t -= dt) <= 0) bunched(s, false, rng, news)
  if (s.trail && (s.trail.t -= dt) <= 0) trailed(s, news)
  if (s.drag && (s.drag.t -= dt) <= 0) letGo(s, -99, -99, news)
  s.quiet = Math.max(0, (s.quiet ?? 0) - dt)
  const c = s.call
  if (!c) return
  const b = callerOf(s, c)
  if (!b || b.doing !== 'call') return over(s)
  c.rest = Math.max(0, (c.rest ?? 0) - dt)
  if ((c.t -= dt) > 0) return
  if (c.hits) return hum(s, rng, news)
  over(s)
  if (SELF[c.kind] && rank(s, SELF[c.kind]!)) return act(s, c.kind, c.k, false, rng, news)
  news.push({ kind: 'unheard', x: b.x, y: b.y })
  if (c.kind === 'carpenter') Object.assign(b, { doing: 'home', t: 2 })
  else again(s, c.kind, b as Caller | Emerald)
}
function over(s: Garden) {
  delete s.call
  s.quiet = CALL_GAP
}
/** Back to its work. */
function again(s: Garden, kind: CallerKind, b: Caller | Emerald) {
  if ('hit' in b) return Object.assign(b, { doing: 'glide', t: EMERALD_REST, at: -1 })
  b.doing = 'seek'
  b.t = kind === 'orchid' ? ORCHID_REST[rank(s, 'orchid-quick')] : kind === 'mason' ? MASON_REST[rank(s, 'mason-quick')] : s.weather?.soon ? 6 : NIGHT_EVERY
  b.at = -1
  b.sits = 0
}
/** A click: whether it was on the bee that calls, which then does what it came for, better than by itself. */
export function answer(s: Garden, x: number, y: number, rng: Rng = Math.random, news: News[] = []): boolean {
  if (s.bouquet) return pick(s, x, y, rng, news)
  if (s.trail) return tile(s, x, y, rng, news)
  const b = callerOf(s)
  // What is clicked just after her great hum was still meant for her.
  if (s.scouts.some((o) => o.doing === 'buzz' && (o.circled ?? 0) < 0.6 && Math.hypot(o.x - x, o.y - y) < CHASE_NEAR)) return true
  if (!s.call || !b || s.shimmer > 0) return false
  const { kind, k } = s.call
  const far = Math.hypot(b.x - x, b.y - y)
  if (kind === 'carpenter') return far < CHASE_REACH ? chased(s, rng, news) : !!s.call.hits && far < CHASE_NEAR
  if (kind === 'emerald') return grab(s, x, y)
  if (far > CALL_REACH) return false
  over(s)
  act(s, kind, k, true, rng, news)
  return true
}
/** The emerald bee that calls is taken hold of, to be dragged: whether she was. */
export function grab(s: Garden, x: number, y: number): boolean {
  const b = s.call?.kind === 'emerald' ? s.emeralds[s.call.k] : undefined
  if (!b || Math.hypot(b.x - x, b.y - y) > CALL_REACH * 1.2) return false
  s.drag = { k: s.call!.k, path: [], at: b.at ?? -1, t: DRAG_SECONDS }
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
/** She is let go: on her flower, it and every flower she flew over are charged, and with a bright landing it uses its power; anywhere else, nothing is. */
export function letGo(s: Garden, x: number, y: number, news: News[] = []) {
  const d = s.drag
  if (!d) return
  delete s.drag
  s.quiet = CALL_GAP
  const b = s.emeralds[d.k]
  const done = d.at >= 0 && Math.hypot(headOf(d.at).x - x, headOf(d.at).y - y) < DRAG_REACH
  if (done) {
    for (const at of [...d.path, d.at]) {
      const p = s.plots[at]
      if (!p) continue
      ;[p.charged, p.charge] = [CHARGE_SECONDS, CHARGE_LIFTS[rank(s, 'emerald-charge')]]
      ;(s.glints ??= []).push({ at, t: 0.02, times: 0, bright: 1.5 })
    }
    if (rank(s, 'emerald-target') && hasPower(s.plots[d.at]?.species ?? 'common-daisy')) s.glints!.push({ at: d.at, t: 0.3, power: true })
  }
  news.push({ kind: 'charged', path: d.path, at: d.at, done })
  if (b) again(s, 'emerald', b)
}
/** The bee does what it came for, for a click or by itself. */
function act(s: Garden, kind: CallerKind, k: number, clicked: boolean, rng: Rng, news: News[]) {
  if (kind === 'carpenter') {
    const b = s.scouts[k]
    const pollen = giftOf(s) * SELF_SHARE
    Object.assign(b, { doing: 'buzz', circled: 0, share: SELF_SHARE, gives: pollen })
    news.push({ kind: 'buzz', x: b.x, y: b.y, hits: 0, pollen })
    return
  }
  if (kind === 'night') {
    const b = s.nightBee!
    if (clicked) {
      news.push({ kind: 'answered', by: kind, x: b.x, y: b.y })
      beginShimmer(s, b.x, b.y, news)
    }
    return again(s, kind, b)
  }
  if (kind === 'emerald') return
  const b = (kind === 'orchid' ? s.orchids : s.masons)[k]
  const kin = kind !== 'orchid' ? undefined : clicked && hasPower(s.plots[b.at]?.species ?? 'common-daisy') ? numberKin(s, b.at, rng, news) : setOffKin(s, b.at, clicked ? ORCHID_KIN[rank(s, 'orchid-scent')] : 1, clicked)
  if (clicked) news.push({ kind: 'answered', by: kind, x: b.x, y: b.y, kin })
  if (kind === 'mason') {
    if (clicked) beginTrail(s, b.at, rng)
    else if (b.at >= 0 && hasPower(s.plots[b.at]?.species ?? 'common-daisy')) (s.glints ??= []).push({ at: b.at, t: 0.05, power: true })
  }
  again(s, kind, b)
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
/** The end of the chase, once she gets away: one great hum runs out over the garden, the stronger the more she was clicked. */
function hum(s: Garden, rng: Rng, news: News[]) {
  const c = s.call!
  const b = callerOf(s, c) as Scout
  over(s)
  const share = Math.max(c.hits! / CHASE_FULL, rank(s, 'scout-self') ? SELF_SHARE : 0)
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
/**
 * A flower and its nearest kin use their power: for a click all at once, after a breath held while they light up; by
 * itself right away. With no power yet, it and those round it give a burst of pollen. Returns the ones that shine.
 */
function setOffKin(s: Garden, at: number, many: number, clicked: boolean): number[] {
  const f = famAt(s, at)
  if (!f) return []
  const wait = clicked ? KIN_HUSH : 0.05
  s.glints ??= []
  if (!hasPower(s.plots[at]!.species)) {
    s.glints.push({ at, t: wait, times: 2 * many }, ...around(at).filter((i) => s.plots[i]).map((i) => ({ at: i, t: wait + 0.2, times: many / 2 })))
    return [at]
  }
  const kin = kinOf(s, at, many)
  kin.forEach((to, k) => {
    s.glints!.push({ at: to, t: wait, power: true, chained: k > 0 })
    if (clicked) s.glints!.push({ at: to, t: wait, times: ORCHID_BURSTS[rank(s, 'rich-bouquet')], bright: 2 })
  })
  return kin
}
/** Clicked, an orchid bee numbers its flower and the nearest of its kind, the rest in an order of chance: the bouquet begins. */
function numberKin(s: Garden, at: number, rng: Rng, news: News[]): number[] {
  const rest = kinOf(s, at, ORCHID_KIN[rank(s, 'orchid-scent')]).filter((i) => i !== at)
  for (let k = rest.length - 1; k > 0; k--) {
    const j = Math.floor(rng() * (k + 1))
    ;[rest[k], rest[j]] = [rest[j], rest[k]]
  }
  const kin = [at, ...rest]
  s.bouquet = { kin, next: 0, t: BOUQUET_FIRST, of: BOUQUET_FIRST }
  news.push({ kind: 'bouquet', kin })
  return []
}
/** Where a flower's head is, for a click. */
export const headOf = (at: number) => {
  const [r, c] = rowCol(at)
  return { x: c + 0.5, y: r + 0.4 }
}
/** A click in the bouquet: on the flower whose turn it is, it uses its power and bursts; on another of them, it is over. Elsewhere it is not for the bouquet. */
export function pick(s: Garden, x: number, y: number, rng: Rng, news: News[]): boolean {
  const q = s.bouquet!
  const k = q.kin.findIndex((at, i) => i >= q.next && Math.hypot(headOf(at).x - x, headOf(at).y - y) < BOUQUET_REACH)
  if (k < 0) return false
  if (k !== q.next) {
    bunched(s, false, rng, news)
    return true
  }
  const at = q.kin[k]
  s.glints ??= []
  s.glints.push({ at, t: 0.02, power: true, chained: k > 0 }, { at, t: 0.02, times: ORCHID_BURSTS[rank(s, 'rich-bouquet')], bright: 2 })
  news.push({ kind: 'picked', at, k })
  q.next++
  q.t = q.of = BOUQUET_STEP
  if (q.next >= q.kin.length) bunched(s, true, rng, news)
  return true
}
/** The bouquet is over: all of it clicked, every flower in it bursts once more. */
function bunched(s: Garden, done: boolean, _rng: Rng, news: News[]) {
  const q = s.bouquet!
  delete s.bouquet
  s.quiet = CALL_GAP
  if (done) for (const [k, at] of q.kin.entries()) (s.glints ??= []).push({ at, t: 0.3 + 0.08 * k, times: ORCHID_BURSTS[rank(s, 'rich-bouquet')], bright: 2 })
  news.push({ kind: 'bunched', kin: q.kin, done })
}

// --- The mason bee's trail ---

/** The next tile of a trail: a patch beside the last, not on it already, a flower in bloom more likely than bare ground. */
function nextTile(s: Garden, t: Trail, rng: Rng): number | undefined {
  const last = t.ahead.at(-1) ?? t.done.at(-1)!
  const free = beside(last).filter((at) => isOpen(s, at) && !t.done.includes(at) && !t.ahead.includes(at))
  if (!free.length) return undefined
  const weight = (at: number) => ((s.plots[at]?.grown ?? 0) >= 1 ? 3 : 1)
  let roll = rng() * free.reduce((n, at) => n + weight(at), 0)
  return free.find((at) => (roll -= weight(at)) < 0) ?? free[0]
}
/** The trail lights up from her flower: it is the first tile, and the next ones show the way. */
function beginTrail(s: Garden, at: number, rng: Rng) {
  if (at < 0) return
  const t: Trail = { done: [], ahead: [at], t: TRAIL_FIRST * 1.6, of: TRAIL_FIRST * 1.6 }
  s.trail = t
  for (let k = 0; k < TRAIL_AHEAD[rank(s, 'mason-sight')]; k++) {
    const next = nextTile(s, t, rng)
    if (next !== undefined) t.ahead.push(next)
  }
}
/** A click on the trail: on its bright tile, it is clicked, and the trail runs on, quicker; anywhere else it is over. */
function tile(s: Garden, x: number, y: number, rng: Rng, news: News[]): boolean {
  const t = s.trail!
  const at = Math.floor(y) * SIDE + Math.floor(x)
  if (x < 0 || y < 0 || x >= SIDE || y >= SIDE) return false
  if (at !== t.ahead[0]) {
    trailed(s, news)
    return true
  }
  t.done.push(t.ahead.shift()!)
  news.push({ kind: 'tile', at, k: t.done.length })
  const next = nextTile(s, t, rng)
  if (next !== undefined) t.ahead.push(next)
  if (!t.ahead.length) return trailed(s, news), true
  t.t = t.of = Math.max(TRAIL_LEAST, TRAIL_FIRST * TRAIL_FASTER ** t.done.length)
  return true
}
/** The trail ends: every flower on a tile clicked uses its power at once, and bursts besides. */
function trailed(s: Garden, news: News[]) {
  const t = s.trail!
  delete s.trail
  s.quiet = CALL_GAP
  const load = MASON_LOAD[rank(s, 'mason-load')]
  const tiles = t.done.filter((at) => (s.plots[at]?.grown ?? 0) >= 1)
  s.glints ??= []
  for (const at of tiles) {
    if (hasPower(s.plots[at]!.species)) s.glints.push({ at, t: 0.25, power: true })
    else s.glints.push({ at, t: 0.25, times: 2, bright: 1.5 })
    if (load) s.glints.push({ at, t: 0.25, times: load, bright: 2 })
  }
  news.push({ kind: 'trailed', tiles })
}

/** Orchid bees: from flower to flower, tasting each, until one is found whose power they long for. */
export function flyOrchids(s: Garden, dt: number, rng: Rng, news: News[]) {
  const inBloom = (at: number) => (s.plots[at]?.grown ?? 0) >= 1
  s.orchids.forEach((b, k) => {
    if (b.at >= 0 && !inBloom(b.at)) {
      if (b.doing === 'call') over(s)
      ;[b.at, b.doing, b.sits] = [-1, 'seek', 0]
    }
    if (b.doing === 'call') return
    if (b.doing === 'wait') return ask(s, 'orchid', k, rng, news)
    b.t -= dt
    if (b.at < 0) {
      const all = s.plots.flatMap((_, at) => (inBloom(at) && !s.orchids.some((o) => o.at === at) ? [at] : []))
      // Once its search is over, it goes for one with a power.
      const strong = b.t <= 0 ? all.filter((at) => hasPower(s.plots[at]!.species)) : []
      const from = strong.length ? strong : all
      if (!from.length) return
      b.at = from[Math.floor(rng() * from.length)]
      b.sits = 1.2
    }
    const [r, c] = rowCol(b.at)
    if (!flyTo(b, c + 0.5, r + 0.07, 1.6 * dt) || (b.sits -= dt) > 0) return
    if (b.t > 0 || (!hasPower(s.plots[b.at]!.species) && s.plots.some((p) => p && p.grown >= 1 && hasPower(p.species)))) return void (b.at = -1)
    b.doing = 'wait'
    ask(s, 'orchid', k, rng, news)
  })
}
/** Mason bees: from flower to flower, working each a while, until the time comes to call from one. */
export function flyMasons(s: Garden, dt: number, rng: Rng, news: News[]) {
  const inBloom = (at: number) => (s.plots[at]?.grown ?? 0) >= 1
  s.masons.forEach((b, k) => {
    if (b.at >= 0 && !inBloom(b.at)) {
      if (b.doing === 'call') over(s)
      ;[b.at, b.doing, b.sits] = [-1, 'seek', 0]
    }
    if (b.doing === 'call') return
    if (b.doing === 'wait') return ask(s, 'mason', k, rng, news)
    b.t -= dt
    if (b.at < 0) {
      const all = s.plots.flatMap((_, at) => (inBloom(at) && !s.orchids.some((o) => o.at === at) ? [at] : []))
      if (!all.length) return
      b.at = all[Math.floor(rng() * all.length)]
      b.sits = 2.5
    }
    const [r, c] = rowCol(b.at)
    if (!flyTo(b, c + 0.5, r + 0.1, 1.5 * dt) || (b.sits -= dt) > 0) return
    if (b.t > 0) return void (b.at = -1)
    b.doing = 'wait'
    ask(s, 'mason', k, rng, news)
  })
}

/** The night bee: away by day, until now and then she comes and waits on the garden to be clicked. */
export function flyNight(s: Garden, dt: number, rng: Rng, news: News[]) {
  if (!rank(s, 'night-bees')) return void delete s.nightBee
  const b = (s.nightBee ??= { ...fromLeft(s, rng), left: false, doing: 'seek', t: s.weather?.soon ? 2 : NIGHT_EVERY * (0.25 + rng() * 0.25), sits: 0, tx: 0, ty: 0, at: -1 })
  if (b.doing === 'call') return
  if (b.doing === 'wait') return ask(s, 'night', 0, rng, news)
  if ((b.t -= dt) > 0) return
  const [lo, hi] = airEdges(s)
  ;[b.x, b.y] = [lo + 1 + rng() * (hi - lo - 2), lo + 1 + rng() * (hi - lo - 2)]
  b.doing = 'wait'
  ask(s, 'night', 0, rng, news)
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
    if (b.doing === 'call' || s.drag?.k === k) return
    if (b.doing === 'wait') return ask(s, 'emerald', k, rng, news)
    if ((b.t = (b.t ?? EMERALD_REST) - dt) > 0) return
    b.at = farFlower(s, b.x, b.y, rng)
    if (b.at < 0) return void (b.t = 5)
    b.doing = 'wait'
    ask(s, 'emerald', k, rng, news)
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

/** The garden begins to shimmer: the night bees wake. */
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
/** A click while a night bee shows: on it, it is caught, and the next one shows; beside it, the game is over, once it has begun. */
export function catchNight(s: Garden, x: number, y: number, news: News[] = []): boolean {
  const n = s.night
  if (!n?.bee) return false
  if (Math.hypot(n.bee.x - x, n.bee.y - y) > CALL_REACH) {
    if (n.count) dawn(s, news)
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
/** Where a carpenter bee comes back to, until she may call: by the hive, where there is room to see it. */
export const callPlace = (t: number) => {
  const at = ringAt(t)
  return { x: DOOR.x + (at.x - DOOR.x) * 1.15, y: at.y - 0.15 }
}
