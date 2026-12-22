// Packs each path's 72 cells into its third of the hexagon: every cell right beside the one it grows from.
import { writeFileSync } from 'node:fs'
const T = {
 flowers: [['pollen',1,['hive']],['buds',1,['pollen-1']],['kind-daisy',3,['buds-1']],['soil',6,['buds-1']],['land',3,['buds-1','soil-1']],
  ['eager-buds',3,['kind-daisy-1','buds-1']],['bud-burst',2,['eager-buds-1']],['ripe-buds',1,['bud-burst-1','eager-buds-1']],['full-bloom',2,['soil-1','soil-2']],['busy',2,['full-bloom-1']],
  ['cross-tulip',1,['kind-daisy-1']],['cross-rose',1,['soil-1','land-1']],['kind-tulip',3,['cross-tulip-1']],['kind-rose',3,['cross-rose-1']],
  ['cross-lily',1,['kind-tulip-1']],['cross-bell',1,['kind-rose-1']],['kind-lily',3,['cross-lily-1']],['kind-bell',3,['cross-bell-1']],
  ['cross-iris',1,['kind-lily-1']],['cross-orchid',1,['kind-bell-1']],['kind-iris',3,['cross-iris-1']],['kind-orchid',3,['cross-orchid-1']],
  ...['daisy','tulip','rose','lily','bell','iris','orchid'].map(f=>['spread-'+f,3,['kind-'+f+'-2']]),
  ['sparks-orchid',2,['kind-orchid-1','cross-orchid-1']],['split-orchid',1,['sparks-orchid-1']]],
 wild: [['sweet-scent',3,['hive']],['reach',3,['hive','sweet-scent-1']],['brush',1,['reach-2']],['rich-meadow',4,['sweet-scent-1']],['linger',1,['rich-meadow-1']],
  ['burst-scent',1,['sweet-scent-1','linger-1','sweet-scent-2','rich-meadow-1']],['big-bursts',1,['burst-scent-1','swift-scent-1']],['swift-scent',1,['burst-scent-1','sweet-scent-2','linger-1']],['pure-gold',2,['sunbeam-1','sunbeam-2']],
  ['colours',5,['sweet-scent-1','reach-1','reach-2']],['painted',4,['colours-2','colours-1']],['painted-buds',3,['painted-1','colours-2']],
  ['gusts',3,['sweet-scent-1','sweet-scent-2']],['quicksilver',2,['gusts-1']],['rain',3,['gusts-1']],['petrichor',1,['rain-1','rain-2','lightning-2']],['lightning',3,['rain-1','rain-2','petrichor-1']],['eddies',3,['gusts-1','gusts-2']],
  ['sunbeam',3,['rain-1','rain-2']],['snow',3,['sunbeam-1']],['snowflakes',2,['snow-1','snow-2']],['meltwater',2,['snow-1','snowflakes-1']],
  ['spark',2,['colours-1']],['spark-chain',2,['spark-1','spark-2']],['bloom',2,['spark-1']],['wide-bloom',2,['bloom-1','bloom-2']],['wild-garden',2,['bloom-1','spark-1','wide-bloom-1','bloom-2']],
  ['wave',2,['bloom-1']],['wide-wave',2,['wave-1']],['comet',2,['wave-1']],['long-comet',2,['comet-1','comet-2']]],
 bees: [['gatherers',6,['hive']],['baskets',5,['gatherers-1']],['wings',4,['baskets-1','gatherers-2','gatherers-3']],['rest',1,['wings-1']],['wide-sweep',1,['rest-1','wings-2']],['waggle',1,['gatherers-3','wings-1','gatherers-4']],
  ['pollinators',1,['gatherers-1','gatherers-2','gatherers-3']],['long-buzz',2,['pollinators-1']],['buzz-wake',1,['long-buzz-1','pollinators-1','buzz-1']],['long-visit',2,['pollinators-1','deep-drink-1','buzz-1']],['deep-drink',2,['pollinators-1','long-buzz-1']],['buzz',1,['deep-drink-1','pollinators-1','long-buzz-1']],['deep-buzz',2,['deep-drink-1','buzz-1','long-buzz-1']],
  ['scouts',1,['baskets-1','gatherers-1','baskets-2','wings-1']],['long-chase',1,['scouts-1']],['chase-silver',1,['scouts-1','long-chase-1','scout-trips-1']],['scout-trips',2,['scouts-1','long-chase-1']],['scout-dance',2,['scouts-1','scout-trips-1']],['scout-gold',1,['scout-dance-1','scout-trips-1']],['scout-self',1,['scouts-1','scout-trips-1','scout-dance-1','long-chase-1']],
  ['orchid-bees',1,['pollinators-1']],['rich-bouquet',2,['orchid-bees-1']],['orchid-scent',3,['orchid-bees-1','rich-bouquet-1']],['orchid-quick',2,['orchid-bees-1','orchid-scent-1','rich-bouquet-1']],['orchid-self',1,['orchid-scent-1','orchid-quick-1','rich-bouquet-1']],
  ['emerald-bees',1,['scouts-1']],['emerald-target',1,['emerald-bees-1']],['emerald-charge',1,['emerald-bees-1','emerald-target-1']],['emerald-lift',2,['emerald-bees-1','emerald-target-1']],['emerald-gems',3,['emerald-bees-1','emerald-lift-1','emerald-target-1']],['emerald-wide',2,['emerald-lift-1','emerald-gems-1','emerald-target-1','emerald-gems-2']],
  ['mason-bees',1,['orchid-bees-1']],['mason-sight',1,['mason-bees-1']],['mason-load',2,['mason-bees-1','mason-sight-1']],['mason-quick',2,['mason-bees-1','mason-load-1']],['mason-self',1,['mason-load-1','mason-quick-1','mason-sight-1']],
  ['night-bees',1,['emerald-bees-1']],['night-glow',3,['night-bees-1']],['night-honey',2,['night-bees-1','night-glow-1']],['night-calm',2,['night-bees-1','night-glow-1','night-honey-1']]],
}
const R = 8
// The way out of each path: flowers to the upper right, nature straight down, bees to the upper left (u, and v 120 degrees on).
const D = [[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]]
const START = { flowers: 4, bees: 2, wild: 0 }
const dist = (a,b) => Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]),Math.abs(a[0]+a[1]-b[0]-b[1]))
const GREAT = { flowers: ['cross-tulip-1','cross-lily-1','cross-iris-1','cross-rose-1','cross-bell-1','cross-orchid-1'], wild: ['gusts-1','rain-1','sunbeam-1','snow-1','spark-1','bloom-1','wave-1','comet-1'], bees: ['pollinators-1','orchid-bees-1','night-bees-1','scouts-1','emerald-bees-1','mason-bees-1'] }
function solve(name, seed) {
  let z = seed*7919+13; const rnd = () => (z = (z*16807)%2147483647)/2147483647
  const u = D[START[name]], v = D[(START[name]+2)%6]
  const spots=[], IJ=[]; for (let i=1;i<=R;i++) for (let j=0;j<=R;j++) { spots.push([i*u[0]+j*v[0], i*u[1]+j*v[1]]); IJ.push([i,j]) }
  // No golden cell on the outer edge, nor against another path; in the bees' path, flower bees lean to the flowers and pollen bees to the meadow.
  const FLOWER_BEES=new Set(['pollinators-1','orchid-bees-1','mason-bees-1'])
  const placed=(i)=>{ if(!great.has(i)) return 0; const [a,b]=IJ[pos[i]]; let p=(b===0||a===1||Math.max(a,b)===R)?6:0
    if(name==='bees') p+=.6*Math.max(0,FLOWER_BEES.has(cells[i].id)?a-b:b-a); return p }
  const cells=[], at=new Map()
  for (const [id,n,from] of T[name]) for (let k=1;k<=n;k++){ at.set(`${id}-${k}`,cells.length); cells.push({id:`${id}-${k}`,skill:id,k,from:k>1?[`${id}-${k-1}`]:from}) }
  if (cells.length!==72) throw new Error(name+' '+cells.length)
  const N=72, par=cells.map(c=>c.from.map(f=>f==='hive'?-1:at.get(f))), kids=cells.map(()=>[]); par.forEach((p,i)=>p.forEach(x=>x>=0&&kids[x].push(i)))
  // How deep each cell sits in the tree, for where it should lie.
  const depth=cells.map(()=>0); for(let i=0;i<N;i++){const f=p=>p<0?0:depth[p]+1; depth[i]=Math.min(...par[i].map(f))}
  const M=Math.max(...depth)
  const great=new Set(GREAT[name].map(g=>at.get(g)))
  const pos=cells.map((_,i)=>i); for(let i=N-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[pos[i],pos[j]]=[pos[j],pos[i]]}
  const DD=spots.map(a=>spots.map(b=>dist(a,b))), H=spots.map(a=>dist(a,[0,0]))
  const one=i=>{ let best=99; for(const p of par[i]) best=Math.min(best,p<0?H[pos[i]]:DD[pos[i]][pos[p]])
    return (best-1)*(best-1)*.4+(best-1)*3.5 + .03*Math.max(0, depth[i]*.8-H[pos[i]]) + (great.has(i)? .05*Math.abs(H[pos[i]]-(depth[i]*1.1)):0) + placed(i) }
  const inv=Array(N); pos.forEach((p,i)=>inv[p]=i)
  const around=(i,j)=>{const s=new Set([i,j]);for(const k of kids[i])s.add(k);for(const k of kids[j])s.add(k);let t=0;for(const k of s)t+=one(k);return t}
  let t=4; const steps=+process.env.STEPS||6e6
  for(let n=0;n<steps;n++){ t=4*Math.pow(.02/4,n/steps)
    const i=Math.floor(rnd()*N); let j
    // Often to a spot beside its parent.
    if(rnd()<.6){const ps=par[i],p=ps[Math.floor(rnd()*ps.length)]; const c=[]; for(let q=0;q<N;q++) if((p<0?H[q]:DD[q][pos[p]])===1) c.push(q); j=inv[c[Math.floor(rnd()*c.length)]]} else j=Math.floor(rnd()*N)
    if(i===j) continue
    const a=around(i,j); [pos[i],pos[j]]=[pos[j],pos[i]]
    const d=around(i,j)-a
    if(d<=0||rnd()<Math.exp(-d/t)){inv[pos[i]]=i;inv[pos[j]]=j} else [pos[i],pos[j]]=[pos[j],pos[i]]
  }
  let bad=0; const from=cells.map((c,i)=>{const ok=par[i].findIndex(p=>(p<0?H[pos[i]]:DD[pos[i]][pos[p]])===1); if(ok<0)bad++; return cells[i].from[Math.max(0,ok)]})
  let cost=0; for(let i=0;i<N;i++) cost+=one(i)
  return {bad,cost,out:cells.map((c,i)=>({id:c.id,skill:c.skill,k:c.k,from:from[i],at:spots[pos[i]]}))}
}
const name=process.argv[2]; let best
for(let s=+process.argv[3];s<+process.argv[4];s++){const r=solve(name,s); if(!best||r.bad<best.bad||(r.bad===best.bad&&r.cost<best.cost)){best=r;console.log(name,s,'bad',r.bad,'cost',r.cost.toFixed(2)); if(!r.bad) writeFileSync(`${process.env.OUT||'.'}/comb-${name}-${process.argv[3]}.json`,JSON.stringify({cost:r.cost,cells:r.out}))}}
