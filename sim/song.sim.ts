// What an orchid bee's song gives by its length, played right: seconds of the garden's whole flower pollen, and the share caught.
import { writeFileSync } from 'node:fs'
import { test } from 'vitest'
import { newGarden, sprout, step, sweep, isOpen, SIDE, HIVE } from '../src/lib/garden'
import * as C from '../src/lib/callers'
import { speciesIn, FAMILIES } from '../src/lib/species'
const dice = (seed: number) => { let z = (seed * 7919 + 12345) % 2147483647; return () => (z = (z * 16807) % 2147483647) / 2147483647 }
const lines: string[] = []
let plain = 1
test('song', () => {
  const s0: any = newGarden(); Object.assign(s0.ranks, { pollen: 1, land: 2, colours: 3, gatherers: 3, 'orchid-bees': 1 })
  for (const f of FAMILIES) s0.ranks[`kind-${f.id}`] = 1
  let n = 0
  for (let at = 0; at < SIDE * SIDE; at++) if (at !== HIVE && isOpen(s0, at)) s0.plots[at] = sprout(speciesIn(FAMILIES[n++ % FAMILIES.length].id)[1].id, 1)
  for (let k = 0; k < 300; k++) { s0.quiet = 99; step(s0, 0.1, dice(k + 1)) }
  for (const long of [0, 3, 5, 7, 10]) {
    let made = 0, len = 0
    const N = 20
    for (let r = 0; r < N; r++) {
      const s: any = structuredClone(s0), rng = dice(r + 3), from = s.made
      if (long) { s.songLong = long; C.bring(s, 'orchid') }
      let next = 0, over = 0, done = false
      for (let t = 0; t < 60; t += 0.05) {
        if (!long || done) s.quiet = 99
        step(s, 0.05, rng, [])
        const b = C.callerOf(s) as any
        if (b) { C.answer(s, b.x, b.y, rng, []); done = true }
        const q = s.song
        if (q) len += 0.05 / N
        if (q && q.heard >= q.notes.length && t >= next) { const h = C.headOf(q.kin[q.notes[q.next]]); C.answer(s, h.x, h.y, rng, []); next = t + 0.6 }
        if (!s.song && t >= over) { over = t + 0.5; const best = s.puffs.reduce((a: any, p: any) => (!a || p.worth > a.worth ? p : a), undefined); if (best) sweep(s, best.x, best.y, rng) }
      }
      made += (s.made - from) / N
    }
    if (!long) plain = made
    lines.push(`${long} notes: ${((made / plain - 1) * 60).toFixed(1)} s of income; plays ${len.toFixed(1)} s`)
  }
  writeFileSync('sim/out/song.txt', lines.join('\n') + '\n')
}, 60000)
