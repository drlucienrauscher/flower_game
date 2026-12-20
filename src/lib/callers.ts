// The bees there is something to do with. Orchid and mason bees glow now and then and wait for a click, and a carpenter bee hums
// about the garden to be followed and clicked over and over; one at a time, so there is never a search; night bees show in a shimmer, one after another, and have to be caught before they
// fade. And the emerald bees, who glide over the garden and turn the pollen under them.
import {
  DOOR, fromLeft, SIDE, airEdges, around, famAt, flyTo, gardenRate, giftOf, drop, goOff, hiveTimes, kinOf, lift, natureTimes, pay, rank, ringAt, rowCol, scatterBits, shakeGold, widthOf, type Garden, type News, type Puff, type Rng, type Scout,
} from './garden'
import {
  CALL_GAP, CALL_REACH, CALL_SECONDS, CHASE_CLICK, CHASE_FULL, CHASE_NEAR, CHASE_REACH, CHASE_REST, CHASE_SECONDS, COLOURS, EMERALD_LIFTS, EMERALD_WIDE, GEM_GAP, GEM_SHARE, FINDS, KIN_HUSH, MASON_LOAD, MASON_REST, NIGHT_FADES, NIGHT_HONEY, NIGHT_LEAST, NIGHT_SHOWS, ORCHID_KIN, ORCHID_REST, SELF_SECONDS, SELF_SHARE, SPECIALS,
  type Special,
} from './skills'
import { hasPower } from './species'

export type CallerKind = 'carpenter' | 'orchid' | 'mason'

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
  /** The flower an orchid bee flies to or sits on, or -1. */
  at: number
  /** What a mason bee has found. */
  holds?: Special | 'burst'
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
/** An emerald bee: where it is and which way it glides, and the puffs it has turned. */
export interface Emerald {
  x: number
  y: number
  way: number
  bend: number
  hit: number[]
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
export const newEmerald = (s: Garden, rng: Rng): Emerald => ({ ...fromLeft(s, rng), way: 0, bend: 0, hit: [] })

const SELF = { carpenter: 'scout-self', orchid: 'orchid-self', mason: 'mason-self' } as const
/** The bee that calls. */
export const callerOf = (s: Garden, c = s.call): Scout | Caller | undefined => c && (c.kind === 'carpenter' ? s.scouts : c.kind === 'orchid' ? s.orchids : s.masons)[c.k]

/** A bee has something for the player: it calls, if no other does; and if one does, it waits, or does without once it can. */
export function ask(s: Garden, kind: CallerKind, k: number, rng: Rng, news: News[]) {
  if (s.shimmer > 0) return
  const self = rank(s, SELF[kind]) > 0
  if (s.call || (s.quiet ?? 0) > 0) {
    if (self && s.call) act(s, kind, k, false, rng, news)
    return
  }
  // A carpenter bee is there to be followed, so she always takes her time.
  const t = self && kind !== 'carpenter' ? SELF_SECONDS : CALL_SECONDS
  s.call = { kind, k, t, of: t }
  callerOf(s)!.doing = 'call'
  news.push({ kind: 'call', by: kind })
}
/** The call runs on, unless the garden shimmers; unheard, the bee does it by itself if it can, or goes on its way. */
export function calls(s: Garden, dt: number, rng: Rng, news: News[]) {
  if (s.shimmer > 0) return
  s.quiet = Math.max(0, (s.quiet ?? 0) - dt)
  const c = s.call
  if (!c) return
  const b = callerOf(s, c)
  if (!b || b.doing !== 'call') return over(s)
  c.rest = Math.max(0, (c.rest ?? 0) - dt)
  if ((c.t -= dt) > 0) return
  if (c.hits) return hum(s, rng, news)
  over(s)
  if (rank(s, SELF[c.kind])) return act(s, c.kind, c.k, false, rng, news)
  news.push({ kind: 'unheard', x: b.x, y: b.y })
  if (c.kind === 'carpenter') Object.assign(b, { doing: 'home', t: 2 })
  else again(s, c.kind, b as Caller)
}
function over(s: Garden) {
  delete s.call
  s.quiet = CALL_GAP
}
/** Back to its search. */
function again(s: Garden, kind: CallerKind, b: Caller) {
  b.doing = 'seek'
  b.t = kind === 'orchid' ? ORCHID_REST[rank(s, 'orchid-quick')] : MASON_REST[rank(s, 'mason-quick')]
  b.at = -1
  b.sits = 0
  delete b.holds
}
/** A click: whether it was on the bee that calls, which then does what it came for, better than by itself. */
export function answer(s: Garden, x: number, y: number, rng: Rng = Math.random, news: News[] = []): boolean {
  const b = callerOf(s)
  // What is clicked just after her great hum was still meant for her.
  if (s.scouts.some((o) => o.doing === 'buzz' && (o.circled ?? 0) < 0.6 && Math.hypot(o.x - x, o.y - y) < CHASE_NEAR)) return true
  if (!s.call || !b || s.shimmer > 0) return false
  const { kind, k } = s.call
  const far = Math.hypot(b.x - x, b.y - y)
  if (kind === 'carpenter') return far < CHASE_REACH ? chased(s, rng, news) : !!s.call.hits && far < CHASE_NEAR
  if (far > CALL_REACH) return false
  over(s)
  act(s, kind, k, true, rng, news)
  return true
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
  const b = (kind === 'orchid' ? s.orchids : s.masons)[k]
  const kin = kind === 'orchid' ? setOffKin(s, b.at, clicked ? ORCHID_KIN[rank(s, 'orchid-scent')] : 1, clicked) : undefined
  if (clicked) news.push({ kind: 'answered', by: kind, x: b.x, y: b.y, kin })
  if (kind === 'mason') burstOpen(s, b, clicked ? MASON_LOAD[rank(s, 'mason-load')] : 1, rng, news)
  again(s, kind, b)
}
/** A click on the carpenter bee: she hums harder each time, and shakes more pollen loose. */
function chased(s: Garden, rng: Rng, news: News[]) {
  const c = s.call!
  const b = callerOf(s, c) as Scout
  if ((c.rest ?? 0) > 0) return true
  // The first click starts the chase.
  if (!c.hits) c.t = c.of = CHASE_SECONDS
  c.hits = (c.hits ?? 0) + 1
  c.rest = CHASE_REST
  const pollen = giftOf(s) * CHASE_CLICK * (1 + c.hits / 10)
  c.given = (c.given ?? 0) + pollen
  const finds = FINDS[rank(s, 'scout-gold')]
  const gold = Math.floor((c.hits * finds) / CHASE_FULL) - Math.floor(((c.hits - 1) * finds) / CHASE_FULL)
  drop(s, b.x, b.y, pollen, 2 + Math.floor(c.hits / 10), rng)
  shakeGold(s, b.x, b.y, gold, rng)
  news.push({ kind: 'chased', x: b.x, y: b.y, hits: c.hits })
  if (c.hits >= CHASE_FULL) hum(s, rng, news)
  return true
}
/** The end of the chase: one great hum runs out over the garden, the stronger the more she was clicked. */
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
  const quick = (0.5 + 0.13 * widthOf(s)) * (1 + (0.6 * (s.call?.hits ?? 0)) / CHASE_FULL)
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
  kin.forEach((to, k) => s.glints!.push({ at: to, t: wait, power: true, chained: k > 0 }))
  return kin
}
/** What a mason bee carries goes off, so many times over, round where it is. */
function burstOpen(s: Garden, b: Caller, many: number, rng: Rng, news: News[]) {
  const what = b.holds ?? 'burst'
  if (what === 'burst') {
    news.push({ kind: 'pop', x: b.x, y: b.y })
    return scatterBits(s, b.x, b.y, gardenRate(s) * 5 * many, 8 * many, rng)
  }
  for (let k = 0; k < many; k++) {
    const a = (k / many) * Math.PI * 2 + rng()
    const far = k ? 1.1 : 0
    ;(s.caught ??= []).push({ puff: { kind: what, x: b.x + Math.cos(a) * far, y: b.y + Math.sin(a) * far, worth: 0 } as Puff, hand: true })
  }
  goOff(s, rng, news)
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
/** Mason bees: here and there over the garden until they have found special pollen of a kind the garden knows. */
export function flyMasons(s: Garden, dt: number, rng: Rng, news: News[]) {
  const [lo, hi] = airEdges(s)
  s.masons.forEach((b, k) => {
    if (b.doing === 'call') return
    if (b.doing === 'wait') return ask(s, 'mason', k, rng, news)
    b.t -= dt
    if (!flyTo(b, b.tx, b.ty, 1.5 * dt)) return
    if (b.t > 0) {
      ;[b.tx, b.ty] = [lo + 0.8 + rng() * (hi - lo - 1.6), lo + 0.8 + rng() * (hi - lo - 1.6)]
      return
    }
    const known = SPECIALS.filter((x) => rank(s, x))
    b.holds = known.length ? known[Math.floor(rng() * known.length)] : 'burst'
    b.doing = 'wait'
    ask(s, 'mason', k, rng, news)
  })
}

/** Emerald bees glide in wide bows over the garden, and each puff one passes turns into a finer colour, or now and then into special pollen. */
export function flyEmeralds(s: Garden, dt: number, rng: Rng, news: News[]) {
  if (!s.emeralds.length) return
  const [lo, hi] = airEdges(s)
  const [wide, lifts, gems] = [EMERALD_WIDE[rank(s, 'emerald-wide')], EMERALD_LIFTS[rank(s, 'emerald-lift')], rank(s, 'emerald-gems')]
  const known = SPECIALS.filter((x) => rank(s, x))
  // They know one colour more than the garden does.
  const most = Math.min(COLOURS.length, rank(s, 'colours') + 1)
  s.gemGap = Math.max(0, (s.gemGap ?? 0) - dt)
  for (const b of s.emeralds) {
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
      } else for (let k = 0; k < lifts; k++) lift(s, p, news, most)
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
