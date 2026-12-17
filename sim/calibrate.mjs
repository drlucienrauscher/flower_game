// Fits the price pacing (PACE in src/lib/skills.ts) to a run of the bots: node sim/calibrate.mjs run.json pace.json minutes
// Cells come in the order of their ladder prices, one every so often across the game; each is priced at what the
// player earned between its turn and the one before. Moves the pacing halfway there, so a few rounds settle it.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'

const [runFile, paceFile, minutes] = process.argv.slice(2)
const r = JSON.parse(readFileSync(runFile, 'utf8'))
const old = existsSync(paceFile) ? JSON.parse(readFileSync(paceFile, 'utf8')) : null
const T = +minutes * 60
const E = (t) => {
  const k = Math.min(r.earned.length - 1, t / 10)
  const [i, f] = [Math.floor(k), k - Math.floor(k)]
  return r.earned[i] + ((r.earned[Math.min(i + 1, r.earned.length - 1)] ?? r.earned[i]) - r.earned[i]) * f
}
// Past the end of the run, earnings go on climbing as they did over its last stretch.
const last = r.earned.length * 10
const earnedAt = (t) => {
  if (t <= last - 10) return E(t)
  const rate = (E(last - 10) - E(last - 310)) / 300
  return E(last - 10) + rate * (t - last + 10)
}
const cells = [...r.ladder].sort((a, b) => a[1] - b[1])
const N = cells.length
const want = cells.map(([id, ladder, paid], i) => {
  const [t0, t1] = [(T * i) / N, (T * (i + 1)) / N]
  return [Math.log10(ladder), Math.log10(Math.max(1, earnedAt(t1) - earnedAt(t0))), Math.log10(paid)]
})
// Prices never fall as the ladder climbs.
for (let i = 1; i < N; i++) want[i][1] = Math.max(want[i][1], want[i - 1][1])
// Halfway from what was paid to what is wanted, one knot per whole power of ten on the ladder.
const knots = []
for (let x = 0; x <= 32; x++) {
  const near = want.filter(([a]) => Math.abs(a - x) <= 0.5)
  if (!near.length) continue
  const y = near.reduce((n, [, w, p]) => n + (w + p) / 2, 0) / near.length
  knots.push([x, +y.toFixed(2)])
}
for (let i = 1; i < knots.length; i++) knots[i][1] = Math.max(knots[i][1], knots[i - 1][1] + 0.05)
writeFileSync(paceFile, JSON.stringify(knots))
console.log(JSON.stringify(knots))
