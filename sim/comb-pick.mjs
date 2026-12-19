import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
const src = readFileSync('comb.mjs', 'utf8'); const T = new Function('return ' + src.slice(src.indexOf('const T = ') + 10, src.indexOf('const R = 8')))()
const D = [[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]]
const lines = [], used = new Set(['0,0'])
for (const n of ['flowers', 'wild', 'bees']) {
  const froms = {}; for (const [id, k, from] of T[n]) for (let i = 1; i <= k; i++) froms[`${id}-${i}`] = i > 1 ? [`${id}-${i - 1}`] : from
  let best
  for (const f of readdirSync('combout2').filter((f) => f.startsWith(`comb-${n}-`))) {
    const d = JSON.parse(readFileSync('combout2/' + f)), at = Object.fromEntries(d.cells.map((c) => [c.id, c.at])); at.hive = [0, 0]
    const by = (a, b) => D.some(([q, r]) => at[a][0] + q === at[b][0] && at[a][1] + r === at[b][1])
    const done = new Map([['hive', 0]]), from = {}; let more = true
    while (more) { more = false; for (const id in froms) if (!done.has(id)) { const ok = froms[id].filter((p) => done.has(p) && by(id, p)); if (ok.length) { from[id] = ok[0]; done.set(id, 1); more = true } } }
    const left = Object.keys(froms).filter((id) => !done.has(id)); console.log(f, d.cost.toFixed(2), 'unreached', left.length)
    if (!left.length && (!best || d.cost < best.cost)) best = { cost: d.cost, at, from, f }
  }
  if (!best) { console.log('NONE for', n); continue }
  console.log('->', best.f); lines.push(`  // ${n}`)
  for (const id of Object.keys(froms)) { const [q, r] = best.at[id]; if (used.has(q + ',' + r)) throw 1; used.add(q + ',' + r); lines.push(`  ['${id}', '${best.from[id]}', [${q}, ${r}]],`) }
}
writeFileSync('work/src/lib/comb.ts', `// Where each cell of the honeycomb lies, and which cell right beside it it grows from. The three paths are a third of one big
// hexagon each, round the hive in the middle, where the queen comes home last. Worked out by sim/comb.mjs.

/** Every cell: its id, the cell it grows from, and its place in axial coordinates. */
export const COMB: [id: string, from: string, at: [number, number]][] = [
  ['queen-1', 'hive', [0, 0]],
${lines.join('\n')}
]
`); console.log(used.size)
