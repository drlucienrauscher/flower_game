// Gathers the players' runs (sim/out/*.json) into sim/result.md: node sim/summary.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const fmt = (t) => (t == null ? '—' : `${Math.floor(t / 60)}m${String(Math.round(t % 60)).padStart(2, '0')}`)
const runs = readdirSync('sim/out').filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(`sim/out/${f}`, 'utf8')))
const out = ['# Simulated playthroughs', '', '| Player | Eternal queen | All flowers | Queen | Cells | Median wait | 90% wait | Longest | Waits >60s | >120s | >300s | Time in waits >60s |', '|---|---|---|---|---|---|---|---|---|---|---|---|']
for (const r of runs) {
  const w = r.waits
  out.push(`| ${r.player} | ${r.finished ? fmt(r.total) : `not by ${fmt(r.total)}`} | ${fmt(r.marks['all flowers'])} | ${fmt(r.marks.queen)} | ${r.cells}/${r.of} | ${w.median}s | ${w.p90}s | ${w.longest}s | ${w.over60} | ${w.over120} | ${w.over300} | ${fmt(w.waitingOver60)} |`)
}
for (const r of runs) {
  out.push('', `## ${r.player}: ${r.about}`, '', '**Longest waits**', '', ...r.longest.map((x) => `- ${x}`), '', '**By quarter hour**', '', ...r.stretches.map((x) => `- ${x}`), '', '**Flowers found**', '', r.flowers.join(', '))
}
writeFileSync('sim/result.md', out.join('\n') + '\n')
console.log(out.slice(0, runs.length + 4).join('\n'))
