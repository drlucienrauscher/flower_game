// Plays the garden the way people do, along each path through the comb: to set the prices (WAY=calibrate, see calibrate.py),
// and to check that no path is the one to take. HAND is how busy the player's hand is, WAY the way they choose, SEED the dice.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { test } from 'vitest'
const env = process.env
;(globalThis as any).__TUNE = JSON.parse(env.TUNE ?? '{}')
if (env.PRICES && existsSync(env.PRICES)) (globalThis as any).__PRICES = JSON.parse(readFileSync(env.PRICES, 'utf8'))
const G = (await import('../src/lib/garden')) as any
const C = (await import('../src/lib/callers')) as any
const S = (await import('../src/lib/skills')) as any
const { learn, newGarden, openBud, openCells, plantFirst, step, sweep, canLearn } = G
const { CELLS, skill, GREATS, priceOf, placeOf } = S
const { FIRST, GREATS_AT } = (await import('../src/lib/prices')) as any
const dice = (seed: number) => { let z = (seed * 7919 + 12345) % 2147483647; return () => (z = (z * 16807) % 2147483647) / 2147483647 }
/** Seconds between clicks, seconds between looks round, the share of calling bees clicked, how soon, and how quick the eye is at night. */
const HANDS: any = { active: [1, 2, 0.97, 1.2, 0.72], casual: [4, 8, 0.75, 2.6, 0.95], idle: [20, 30, 0.1, 5, 9] }
const [CLICK, LOOK, HEARS, SOON, EYE] = HANDS[env.HAND ?? 'casual']
/** Seconds between two clicks on the carpenter bee it follows, misses counted in. */
const FOLLOW = ({ active: 0.3, casual: 0.6, idle: 1.5 } as any)[env.HAND ?? 'casual']
/** How sure its click on her is, and how much less sure for every click before, as she speeds up. */
const [SURE, LESS] = ({ active: [1, 0.012], casual: [0.95, 0.025], idle: [0.8, 0.05] } as any)[env.HAND ?? 'casual']
/** Seconds to find the next flower of an orchid bee's bouquet, and the chance of the wrong one. */
const [PICK, WRONG] = ({ active: [0.6, 0.05], casual: [1, 0.12], idle: [2, 0.3] } as any)[env.HAND ?? 'casual']
/** Seconds to click the next tile of a mason bee's trail, and the chance of missing it. */
const [TILE, SLIP] = ({ active: [0.4, 0.03], casual: [0.65, 0.08], idle: [1.4, 0.3] } as any)[env.HAND ?? 'casual']
/** Seconds to drag an emerald bee to her flower, and the chance of letting go of her elsewhere. */
const [DRAG, DROP] = ({ active: [1, 0.04], casual: [1.8, 0.12], idle: [3.5, 0.35] } as any)[env.HAND ?? 'casual']
/** Buds it opens at each look round. */
const BUDS = ({ active: 4, casual: 5, idle: 3 } as any)[env.HAND ?? 'casual']
/** Seconds between two clicks on a buzzing bumblebee, as fast as the hand goes; an idle hand never starts one. */
const BUZZING = ({ active: 0.12, casual: 0.2, idle: 0 } as any)[env.HAND ?? 'casual']
const seen = { calls: 0, answered: 0, nights: [] as number[], shimmer: 0, /** Each great hum: the clicks it had, and how many seconds of all that came in lately it was worth. */ hums: [] as number[][],
  /** The diary, kept in the game itself and not in trials: what there was to do, [time, what, 1 if the player did it], and by the minute what the hand caught, what carpenter bees gave and what came in, in all. */
  diary: [] as any[], minutes: [] as any[] }
function live(s: any, rng: any, seconds: number, c: any) {
  const log = (what: string, did = 1) => { if (c.keeps) seen.diary.push([Math.round(s.time * 10) / 10, what, did]) }
  const minute = () => { const m = Math.floor(s.time / 60); while (seen.minutes.length <= m) seen.minutes.push({ hand: 0, scouts: 0, from: s.made, shimmer: 0 }); return seen.minutes[m] }
  const end = s.time + seconds
  while (s.time < end - 1e-6) {
    const news: any[] = []
    if (c.keeps) minute()
    const buds = c.keeps ? s.plots.map((p: any) => !!p?.bud) : []
    const lay = (s.drops ?? []).reduce((n: number, d: any) => n + d.worth, 0)
    step(s, 0.1, rng, news)
    if (c.keeps) {
      s.plots.forEach((p: any, i: number) => { if (p?.bud && !buds[i]) log('bud', 0) })
      if (s.shimmer > 0) minute().shimmer += 0.1
      minute().lost = (minute().lost ?? 0) + (s.lost ?? 0) * 0.1
      minute().powers = (minute().powers ?? 0) + news.filter((n: any) => n.kind === 'power').length
      minute().bees = s.bees.length
      minute().air = Math.max(minute().air ?? 0, s.puffs.length)
      if (env.SNAP && !c.snapped && s.time >= +env.SNAP * 60) { c.snapped = 1; writeFileSync(`sim/out/snap-${env.SNAP}.json`, JSON.stringify(s)) }
      minute().scouts += Math.max(0, lay - (s.drops ?? []).reduce((n: number, d: any) => n + d.worth, 0))
    }
    if (s.shimmer > 0) seen.shimmer += 0.1
    if (s.call !== c.call) {
      c.call = s.call
      if (s.call) { log(s.call.kind, 0); seen.calls++; c.answer = rng() < HEARS ? s.time + SOON * (0.6 + rng() * 0.8) : Infinity }
    }
    if (s.call && s.time >= c.answer) {
      const b = C.callerOf(s)
      const [chase, first, kind] = [s.call.kind === 'carpenter', !s.call.hits, s.call.kind]
      const miss = chase && rng() > SURE - LESS * (s.call.hits ?? 0)
      if (C.answer(s, b.x + (miss ? 1 : 0), b.y, rng, news)) { if (first) seen.answered++; log(chase ? 'chase click' : `${kind} click`) }
      if (chase) c.answer = s.time + FOLLOW
    }
    const bq = s.bouquet
    if (bq !== c.bq) { c.bq = bq; c.pick = s.time + PICK }
    if (bq && s.time >= c.pick) {
      const k = rng() < WRONG ? Math.floor(rng() * bq.kin.length) : bq.next
      const right = k === bq.next
      C.answer(s, (bq.kin[k] % 9) + 0.5, Math.floor(bq.kin[k] / 9) + 0.4, rng, news)
      log(right ? 'bouquet click' : 'bouquet miss')
      c.pick = s.time + PICK
    }
    // A mason bee's trail: each bright tile clicked in its turn, until the hand slips or the trail runs out.
    const tr = s.trail
    if (tr !== c.tr) { c.tr = tr; c.tile = s.time + TILE }
    if (tr && s.time >= c.tile) {
      const at = rng() < SLIP ? -1 : tr.ahead[0]
      C.answer(s, at < 0 ? 0.2 : (at % 9) + 0.5, at < 0 ? 0.2 : Math.floor(at / 9) + 0.5, rng, news)
      log(at < 0 ? 'trail miss' : 'trail click')
      c.tile = s.time + TILE
    }
    // An emerald bee held: dragged across to her flower and let go there, or now and then somewhere else.
    const dg = s.drag
    if (dg !== c.dg) { c.dg = dg; c.drop = s.time + DRAG }
    if (dg && s.time >= c.drop) {
      const b = s.emeralds[dg.k]
      const [tx, ty] = rng() < DROP || dg.at < 0 ? [0.2, 0.2] : [(dg.at % 9) + 0.5, Math.floor(dg.at / 9) + 0.4]
      for (let n = 1; n <= 12; n++) C.dragTo(s, b.x + ((tx - b.x) * n) / 12, b.y + ((ty - b.y) * n) / 12)
      C.letGo(s, tx, ty, news)
      log('drag')
    }
    const bee = s.night?.bee
    if (bee !== c.bee) { c.bee = bee; c.quick = EYE * (0.75 + rng() * 0.5) }
    if (bee && bee.age >= c.quick) { C.catchNight(s, bee.x, bee.y, news); log('night click') }
    for (const n of news) if (n.kind === 'dawn') seen.nights.push(n.count)
      else if (n.kind === 'buzz') seen.hums.push([s.time, n.hits, n.pollen / pace(s)])
    // Once the night's game is on, a click beside the bee would end it.
    if (s.time >= c.click && !(s.night && EYE < 5)) {
      c.click = s.time + CLICK
      let best = s.puffs[0]
      for (const p of s.puffs) if (p.kind === 'shimmer' || (best.kind !== 'shimmer' && p.worth > best.worth)) best = p
      // A bumblebee sitting on a flower: a buzz once begun is clicked as fast as the hand goes, until it ends; a new one is
      // begun when its clicks give more than catching the best puffs meanwhile.
      const sits = s.pollinators.filter((o: any) => o.at >= 0 && o.sits > 0 && o.rest <= 0 && s.plots[o.at]?.grown >= 1)
      const bb = sits.find((o: any) => o.buzzing > 0) ?? sits[0]
      const buzzWorth = bb ? (G.rateOf(s, bb.at) * S.BUZZ_SECONDS * G.boostOf(s.plots[bb.at]) * G.hiveTimes(s) * CLICK) / BUZZING : 0
      if (bb && BUZZING && (bb.buzzing > 0 || buzzWorth > (best && best.kind !== 'shimmer' ? best.worth : best ? Infinity : 0))) {
        const was = s.pollen
        if (G.buzz(s, bb.x, bb.y, rng, news)) { log('buzz'); c.click = s.time + BUZZING; if (c.keeps) minute().hand += s.pollen - was }
      } else if (best) { const got = sweep(s, best.x, best.y, rng); log(best.kind === 'shimmer' ? 'shimmer click' : 'catch'); if (c.keeps) minute().hand += got.pollen }
    }
    if (s.time >= c.look) {
      c.look = s.time + LOOK
      if (s.seed) plantFirst(s, [], rng)
      // No hand opens more than a few in one look.
      let opens = BUDS
      const full = s.plots.flatMap((x: any, i: number) => (x?.bud ? [[rng(), i]] : [])).sort((a: any, b: any) => a[0] - b[0])
      for (const [, i] of full) if (opens-- > 0 && s.plots[i]?.bud) { openBud(s, i, [], rng); log('bud click') }
    }
  }
}
const clock = () => ({ click: 0, look: 0, answer: Infinity, quick: 0 })
const great = (c: any) => c.great
const ALL = Object.values(GREATS).flat(2) as string[]
type Roll = () => number
const inReach = (open: any[], path?: string) => open.filter((c) => c.great && (!path || skill(c.skill).section === path))
const few = (s: any, open: any[]) => [...inReach(open)].sort((a, b) => S.greatsOf(s.ranks, skill(a.skill).section) / GREATS[skill(a.skill).section].flat().length - S.greatsOf(s.ranks, skill(b.skill).section) / GREATS[skill(b.skill).section].flat().length)[0]

/** The steady player's game: small cells in order, the great ones spread evenly between. What is earned between two buys is the price. */
function calibrate(seed: number) {
  const first = FIRST
  const s = newGarden(), rng = dice(seed), clocks = clock()
  const FIXED = Object.keys(first).length
  const out: any[] = [], total = CELLS.length, smalls = total - 21
  let n = 0, small = 0
  while (!s.ranks.queen && s.time < 4 * 3600) {
    const open = openCells(s)
    const next = open.filter((c: any) => !c.great && c.skill !== 'queen').sort((a: any, b: any) => placeOf(s.ranks, a) - placeOf(s.ranks, b))[0]
    const big = n < 20 && (!next || small / smalls >= GREATS_AT[n])
    const id = big ? 'great' : (Object.keys(first).find((id) => open.some((c: any) => c.id === id)) ?? next?.id ?? 'queen-1'), done = out.length / total
    const place = big || id === 'queen-1' ? 0 : placeOf(s.ranks, S.cell(id))
    const wait = id === 'queen-1' ? 200 : big ? +(env.BIG0 ?? 50) + done * (+(env.BIG1 ?? 150) - +(env.BIG0 ?? 50)) : +(env.SM0 ?? 9) + done * (+(env.SM1 ?? 18) - +(env.SM0 ?? 9))
    const t0 = s.time
    s.pollen = 0
    if (out.length < FIXED) while (s.pollen < (first[id] ?? 80) && s.time < t0 + 120) live(s, rng, 0.5, clocks)
    else live(s, rng, wait, clocks)
    if (big) {
      const all = inReach(openCells(s)), low = Math.min(...all.map((c) => S.greatsOf(s.ranks, skill(c.skill).section) / GREATS[skill(c.skill).section].flat().length))
      const from = all.filter((c) => S.greatsOf(s.ranks, skill(c.skill).section) / GREATS[skill(c.skill).section].flat().length <= low + 0.1)
      const c = from[Math.floor(rng() * from.length)]
      out.push(['great', n++, s.pollen, s.time, c.id]); s.pollen = 1e300; learn(s, c.id)
    } else { out.push([id, place, first[id] ?? s.pollen, s.time]); s.pollen = 1e300; learn(s, id); small++ }
    s.pollen = 0
  }
  return out
}
const byPrice = (s: any, open: any[]) => [...open].sort((a, b) => priceOf(s.ranks, a) - priceOf(s.ranks, b))
/** What comes in a second, over the last minute. */
const past = new WeakMap<any, [number, number][]>()
function pace(s: any) {
  const all = past.get(s) ?? []
  past.set(s, all)
  if (!all.length || s.time - all.at(-1)![0] >= 5) all.push([s.time, s.made])
  while (all.length > 13) all.shift()
  return Math.max(0.1, (s.made - all[0][1]) / Math.max(5, s.time - all[0][0]))
}
/** Wants a great upgrade once it is within reach, and meanwhile the small ones, those of its path before the rest. */
const path = (choose: (s: any, open: any[], roll: Roll) => any, section?: string) => (s: any, open: any[], roll: Roll) => {
  const small = byPrice(s, open.filter((x) => !great(x)))
  const low = small[0] ? priceOf(s.ranks, small[0]) : Infinity
  const it = choose(s, open, roll)
  // Saves for it only when it isn't long.
  if (it && (priceOf(s.ranks, it) - s.pollen) / pace(s) <= +(env.SAVE ?? 120)) return it
  return small.find((x) => section && skill(x.skill).section === section && priceOf(s.ranks, x) <= low * 5) ?? small[0] ?? it ?? few(s, open)
}
const first = (p: string) => path((s, open) => inReach(open, p)[0] ?? (GREATS[p].flat().every((id: string) => s.ranks[id]) ? few(s, open) : undefined), p)
const WAYS: any = {
  mixed: path((s, open) => few(s, open)),
  random: path((_s, open, roll) => { const all = inReach(open); return all[Math.floor(roll() * all.length)] }),
  flowers: first('flowers'), nature: first('wild'), bees: first('bees'),
  cheapest: (s: any, open: any[]) => byPrice(s, open)[0],
}
/** prefer=<golden tile> takes it as soon as it is in reach, avoid=<golden tile> only once no other is; the rest spread evenly. */
const wayOf = (way: string) => {
  const [how, id] = way.split('=')
  if (how === 'prefer') return path((s, open) => inReach(open).find((c) => c.skill === id) ?? few(s, open))
  if (how === 'avoid') return path((s, open) => few(s, open.filter((c) => c.skill !== id)) ?? few(s, open))
  return WAYS[way]
}
/** What each great upgrade in reach is worth now: the garden lives on with it and without. */
function tryGreats(s: any, way: string) {
  const run = (id?: string) => { let sum = 0; for (let k = 0; k < 4; k++) { const c = structuredClone(s); if (id) { c.ranks[id] = 1 } const m = c.made; live(c, dice(k + 70), 150, clock()); sum += c.made - m } return sum }
  const plain = run()
  return inReach(openCells(s)).map((c) => [c.skill, run(c.skill) / plain])
}
/** At one moment (AT, in minutes) of a game: what every cell in reach adds to what comes in, the garden lived on with it and without. */
function worth(seed: number) {
  const s = newGarden(), rng = dice(seed), clocks = clock(), out: any[] = []
  const long = +(env.LONG ?? 240), times = +(env.TIMES ?? 4)
  while (s.time < +(env.AT ?? 20) * 60 && !s.ranks.queen) {
    live(s, rng, 0.5, clocks)
    for (let n = 0; n < 5; n++) { const w = WAYS.mixed(s, openCells(s), rng); if (!w || !canLearn(s, w)) break; learn(s, w.id) }
  }
  if (s.ranks.queen) return out
  const run = (set: any = {}) => { let sum = 0; for (let k = 0; k < times; k++) { const q = structuredClone(s); Object.assign(q.ranks, set); const m = q.made; live(q, dice(k + 70), long, clock()); sum += q.made - m } return sum / times / long }
  const plain = run()
  for (const x of byPrice(s, openCells(s))) out.push([s.time, x.id, skill(x.skill).section, priceOf(s.ranks, x), run({ [x.skill]: x.n }) / plain - 1, plain])
  // And all a garden has of a kind of bee or an effect, against having none of its small cells.
  for (const own of ['scout', 'orchid-', 'mason', 'night', 'emerald']) {
    const has = Object.keys(s.ranks).filter((id) => id.startsWith(own) && s.ranks[id])
    const set: any = {}
    for (const id of has) set[id] = ALL.includes(id) ? Math.min(1, s.ranks[id]) : 0
    if (has.length > 1) out.push([s.time, `-${own}`, 'line', has.reduce((n, id) => n + CELLS.filter((c: any) => c.skill === id && c.n <= s.ranks[id] && !c.great).reduce((m: number, c: any) => m + priceOf(s.ranks, c), 0), 0), 1 - run(set) / plain, plain])
  }
  return out
}
function play(way: string, seed: number) {
  const s = newGarden(), rng = dice(seed), clocks = { ...clock(), keeps: true }, roll = dice(seed + 999)
  const buys: any[] = [], tried: any[] = []
  let last = 0, nextTry = 400, want: any
  while (s.time < 4 * 3600 && !s.ranks.queen) {
    live(s, rng, 0.5, clocks)
    for (let n = 0; n < 5; n++) {
      const open = openCells(s)
      if (!want || way !== 'random') want = wayOf(way)(s, open, roll)
      if (!want || !canLearn(s, want)) break
      buys.push([s.time, want.id, priceOf(s.ranks, want), s.time - last, skill(want.skill).section])
      // What it adds from here on, and what comes in without it.
      if (env.GAIN) {
        const run = (n: number) => { let sum = 0; for (let k = 0; k < 2; k++) { const q = structuredClone(s); if (n) q.ranks[want.skill] = n; const m = q.made; live(q, dice(k + 70 + seed * 10), 200, clock()); sum += q.made - m } return sum / 400 }
        const plain = run(0)
        buys.at(-1).push(run(want.n) / plain - 1, plain)
      }
      last = s.time
      learn(s, want.id); want = undefined
    }
    if (env.TRY && s.time >= nextTry) { nextTry += 600; tried.push([s.time, tryGreats(s, way)]) }
  }
  return { way, seed, total: s.time, done: !!s.ranks.queen, cells: buys.length, buys, tried, seen, made: s.made }
}
mkdirSync('sim/out', { recursive: true })
for (const seed of (env.SEED ?? '1').split(',').map(Number)) for (const way of (env.WAY ?? 'calibrate').split(','))
  test(`${way} ${seed}`, () => {
    const r = way === 'calibrate' ? calibrate(seed) : way === 'worth' ? worth(seed) : play(way, seed)
    writeFileSync(`sim/out/${env.TAG ?? ''}${way}-${seed}${way === 'worth' ? `-${env.AT}` : ''}.json`, JSON.stringify(r))
  }, 3e6)
