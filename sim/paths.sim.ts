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
const seen = { calls: 0, answered: 0, nights: [] as number[], shimmer: 0, /** Each great hum: the clicks it had, and how many seconds of all that came in lately it was worth. */ hums: [] as number[][] }
function live(s: any, rng: any, seconds: number, c: any) {
  const end = s.time + seconds
  while (s.time < end - 1e-6) {
    const news: any[] = []
    step(s, 0.1, rng, news)
    if (s.shimmer > 0) seen.shimmer += 0.1
    if (s.call !== c.call) {
      c.call = s.call
      if (s.call) { seen.calls++; c.answer = rng() < HEARS ? s.time + SOON * (0.6 + rng() * 0.8) : Infinity }
    }
    if (s.call && s.time >= c.answer) {
      const b = C.callerOf(s)
      const [chase, first] = [s.call.kind === 'carpenter', !s.call.hits]
      if (C.answer(s, b.x, b.y, rng, news) && first) seen.answered++
      if (chase) c.answer = s.time + FOLLOW
    }
    const bee = s.night?.bee
    if (bee !== c.bee) { c.bee = bee; c.quick = EYE * (0.75 + rng() * 0.5) }
    if (bee && bee.age >= c.quick) C.catchNight(s, bee.x, bee.y, news)
    for (const n of news) if (n.kind === 'dawn') seen.nights.push(n.count)
      else if (n.kind === 'buzz') seen.hums.push([s.time, n.hits, n.pollen / pace(s)])
    // Once the night's game is on, a click beside the bee would end it.
    if (s.time >= c.click && !(s.night && EYE < 5)) {
      c.click = s.time + CLICK
      let best = s.puffs[0]
      for (const p of s.puffs) if (p.kind === 'shimmer' || (best.kind !== 'shimmer' && p.worth > best.worth)) best = p
      if (best) sweep(s, best.x, best.y, rng)
    }
    if (s.time >= c.look) {
      c.look = s.time + LOOK
      if (s.seed) plantFirst(s, [], rng)
      s.plots.forEach((x: any, i: number) => x?.bud && openBud(s, i, [], rng))
    }
  }
}
const clock = () => ({ click: 0, look: 0, answer: Infinity, quick: 0 })
const great = (c: any) => c.great
const PATHS = ['flowers', 'wild', 'bees']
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
/** What each great upgrade in reach is worth now: the garden lives on with it and without. */
function tryGreats(s: any, way: string) {
  const run = (id?: string) => { let sum = 0; for (let k = 0; k < 4; k++) { const c = structuredClone(s); if (id) { c.ranks[id] = 1 } const m = c.made; live(c, dice(k + 70), 150, clock()); sum += c.made - m } return sum }
  const plain = run()
  return inReach(openCells(s)).map((c) => [c.skill, run(c.skill) / plain])
}
function worth(seed: number) {
  const s = newGarden(), rng = dice(seed), clocks = clock(), out: any[] = []
  let next = 200 + 60 * (seed % 8)
  while (s.time < 4 * 3600 && !s.ranks.queen) {
    live(s, rng, 0.5, clocks)
    for (let n = 0; n < 5; n++) { const w = WAYS.mixed(s, openCells(s), rng); if (!w || !canLearn(s, w)) break; learn(s, w.id) }
    if (s.time < next) continue
    next += 480
    const run = (c?: any) => { let sum = 0; for (let k = 0; k < 4; k++) { const q = structuredClone(s); if (c) q.ranks[c.skill] = c.n; const m = q.made; live(q, dice(k + 70), 150, clock()); sum += q.made - m } return sum }
    const plain = run()
    for (const x of byPrice(s, openCells(s).filter((x: any) => !x.great)).slice(0, 7)) out.push([s.time, x.id, skill(x.skill).section, priceOf(s.ranks, x), run(x) / plain])
  }
  return out
}
function play(way: string, seed: number) {
  const s = newGarden(), rng = dice(seed), clocks = clock(), roll = dice(seed + 999)
  const buys: any[] = [], tried: any[] = []
  let last = 0, nextTry = 400, want: any
  while (s.time < 4 * 3600 && !s.ranks.queen) {
    live(s, rng, 0.5, clocks)
    for (let n = 0; n < 5; n++) {
      const open = openCells(s)
      if (!want || way !== 'random') want = WAYS[way](s, open, roll)
      if (!want || !canLearn(s, want)) break
      buys.push([s.time, want.id, priceOf(s.ranks, want), s.time - last, skill(want.skill).section])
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
    writeFileSync(`sim/out/${env.TAG ?? ''}${way}-${seed}.json`, JSON.stringify(r))
  }, 3e6)
