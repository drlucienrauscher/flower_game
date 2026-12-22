// What each bee's game gives a player of middling hands, in seconds of all that comes in otherwise: rarer bees should give more.
import { writeFileSync } from 'node:fs'
import { test } from 'vitest'
import { newGarden, sprout, step, sweep, isOpen, SIDE, HIVE, type Garden } from '../src/lib/garden'
import * as C from '../src/lib/callers'
import { speciesIn, FAMILIES } from '../src/lib/species'
const dice = (seed: number) => { let z = (seed * 7919 + 12345) % 2147483647; return () => (z = (z * 16807) % 2147483647) / 2147483647 }
const BEES = { pollinators: 1, scouts: 1, 'orchid-bees': 1, 'mason-bees': 1, 'emerald-bees': 1, 'night-bees': 1 }
const DEEP = { 'long-buzz': 2, 'buzz-wake': 1, buzz: 1, 'deep-buzz': 2, 'long-chase': 1, 'chase-silver': 1, 'scout-dance': 2, 'scout-gold': 1, 'rich-bouquet': 2, 'orchid-scent': 3, 'orchid-power': 1, 'emerald-target': 1, 'emerald-charge': 1, 'emerald-chain': +(process.env.CHAIN ?? 2), 'emerald-lift': 2, 'emerald-gems': 3, 'mason-load': 2, 'mason-sight': 1, 'night-glow': 3, 'night-honey': 2, 'night-calm': 2 }
function garden(ranks: any, kinds: number): Garden {
  const s = newGarden()
  Object.assign(s.ranks, { pollen: 1, land: 2, colours: 3, gatherers: 3 }, BEES, ranks)
  for (const f of FAMILIES) (s.ranks as any)[`kind-${f.id}`] = kinds
  let n = 0
  for (let at = 0; at < SIDE * SIDE; at++) if (at !== HIVE && isOpen(s, at)) s.plots[at] = sprout(speciesIn(FAMILIES[n++ % FAMILIES.length].id)[kinds].id, 1)
  return s
}
function play(s: Garden, kind: C.CallerKind | '', seed: number, seconds: number) {
  const rng = dice(seed), from = s.made, news: any[] = []
  if (kind) C.bring(s, kind)
  // The song's length once it has settled: what this hand can just about play.
  if (kind === 'orchid') s.songLong = +(process.env.SONG ?? 3)
  let next = 0, held = 0, over = 0, sure = 1, nights = 0, hits = 0, first = true, long = 0, angle = 0, side = 1
  // Where the carpenter bee was at each of the last steps: the eye is behind.
  const seen: { x: number; y: number }[] = []
  for (let t = 0; t < seconds; t += 0.05) {
    if (!kind || (!first && !s.call)) s.quiet = 99
    const was = news.length
    step(s, 0.05, rng, news)
    for (const n of news.slice(was)) if (n.kind === 'dawn') nights = n.count
    const b = C.callerOf(s) as any
    if (C.gameOn(s)) long += 0.05
    if (b && first) { first = false; next = t + 1 }
    if (b && kind === 'carpenter') { seen.push({ x: b.x, y: b.y }); hits = Math.max(hits, s.call!.hits ?? 0) }
    if (t >= next) {
      if (b) {
        // A carpenter bee is aimed at where she would be by what was seen of her a moment ago, and a little beside that.
        const [o, p] = [seen.at(-5) ?? b, seen.at(-4) ?? b]
        const off = () => (rng() + rng() + rng() - 1.5) * 0.6
        if (kind === 'carpenter') C.answer(s, p.x + (p.x - o.x) * 3 + off(), p.y + (p.y - o.y) * 3 + off(), rng, news)
        else if (s.call!.swipe) { side = -side; C.swipeTo(s, b.x + side * 0.7, b.y, rng, news) }
        else C.answer(s, b.x, b.y, rng, news)
        next = t + (kind === 'carpenter' ? +(process.env.CLICKS ?? 0.3) : kind === 'bumblebee' ? 0.2 : 0.9); held = t
      }
      // Dragged to her first flower, then on to the next, a little less than half a second each and more to begin.
      if (s.drag && t > held + (s.drag.got.length ? 0.42 : 0.7)) {
        const to = C.headOf(s.drag.goals[s.drag.got.length])
        C.dragTo(s, to.x, to.y, news)
        held = t
      }
    }
    // One and a half circles a second round the mason bee, a patch from her.
    if (s.circles) for (let n = 0; n < 4; n++) { angle += (Math.PI * 2 * 1.5 * 0.05) / 4; C.drawTo(s, s.circles.x + Math.cos(angle) * 1.2, s.circles.y + Math.sin(angle) * 1.2, news); if (!s.circles) break }
    // The song: played after her, a note every 0.6 s; the longer it is, the surer a wrong one.
    const q = s.song
    if (q && q.heard >= q.notes.length && t >= next) { const wrong = rng() < 0.015 * Math.max(0, q.notes.length - 3); const h = C.headOf(q.kin[(q.notes[q.next] + (wrong ? 1 : 0)) % q.kin.length]); C.answer(s, h.x, h.y, rng, news); next = t + 0.6 }
    // Rings round night bees: clicked near the moment they close, if the eye is quick enough.
    const nb = s.night?.bee
    if (nb && nb.age === 0) sure = Math.max(0.55 + rng() * 0.4, nb.closes + (rng() - 0.5) * 0.45)
    if (nb && nb.age >= sure) C.catchNight(s, nb.x, nb.y, news)
    // A hand that is not at a game catches the best puff there is, twice a second.
    if (!C.gameOn(s) && t >= over) {
      over = t + 0.5
      const all: any[] = [...s.puffs, ...(s.drops ?? [])]
      const best = all.reduce((a, p) => (!a || p.worth > a.worth ? p : a), undefined)
      if (best) sweep(s, best.x, best.y, rng)
    }
  }
  return { made: s.made - from, nights: nights || hits, long }
}
const lines: string[] = []
test('yields', () => {
  for (const [name, ranks, kinds] of ([['first', {}, 1], ['all', DEEP, 3]] as const).filter((x) => !process.env.SET || x[0] === process.env.SET)) {
    const base = garden(ranks, kinds)
    for (let k = 0; k < 300; k++) { base.quiet = 99; step(base, 0.1, dice(k + 1)) }
    const S = 60, N = +(process.env.N ?? 40)
    const mean = (kind: any) => { let m = 0, n = 0, l = 0; for (let k = 0; k < N; k++) { const r = play(structuredClone(base), kind, k + 5, S); m += r.made / N; n += r.nights / N; l += r.long / N } return [m, n, l] }
    const plain = mean('')[0]
    for (const kind of ['bumblebee', 'carpenter', 'orchid', 'mason', 'emerald', 'night']) { const [m, n, l] = mean(kind); lines.push([name, kind.padEnd(10), 'worth', (((m - plain) / plain) * S).toFixed(1).padStart(7), 's of income; lasts', l.toFixed(1), n ? `caught ${n.toFixed(1)}` : ''].join(' ')) }
  }
  writeFileSync(`sim/out/yield-${process.env.SET ?? 'both'}.txt`, lines.join('\n') + '\n')
}, 600000)
