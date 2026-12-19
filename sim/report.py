# python sim/report.py TAG : how long each way of playing takes, the waits, and what each great upgrade was worth when it was in reach.
import json,glob,sys,statistics as st
from collections import defaultdict
tag=sys.argv[1]; gain=defaultdict(list)
for w in ['mixed','random','cheapest','flowers','nature','bees']:
    rs=[json.load(open(f)) for f in glob.glob(f'sim/out/{tag}{w}-*.json')]
    if not rs: continue
    G=set('cross-tulip cross-lily cross-iris cross-rose cross-bell cross-orchid gusts rain sunbeam shimmer spark bloom wave comet pollinators orchid-bees night-bees scouts emerald-bees mason-bees'.split())
    gr=lambda b:b[1].endswith('-1') and b[1][:-2] in G
    t=[r['total']/60 for r in rs]; gw=[b[3] for r in rs for b in r['buys'] if gr(b)]; sw=[b[3] for r in rs for b in r['buys'] if not gr(b)]
    nights=[n for r in rs for n in r['seen']['nights']]
    q=lambda v,p:sorted(v)[int(len(v)*p)] if v else 0
    print(f"{w:9} n{len(t)} {st.mean(t):6.1f} min ({min(t):.0f}-{max(t):.0f}) {'' if all(r['done'] for r in rs) else 'NOT DONE '}great wait med {st.median(gw):.0f} max {max(gw):.0f}s, small med {st.median(sw):.0f} 95% {q(sw,.95):.0f} max {max(sw):.0f}s; calls {st.mean(r['seen']['calls'] for r in rs):.0f}; night streak med {q(nights,.5)} 90% {q(nights,.9)} max {max(nights or [0])}; shimmer {st.mean(r['seen']['shimmer']/r['total'] for r in rs):.0%}")
    for r in rs:
        for at,l in r['tried']:
            for s,g in l: gain[s].append((at/60,g))
for s in gain:
    v=gain[s]; print(f"   {s:14}", ' '.join(f"{a}-{b}m {st.mean(x for t,x in v if a<=t<b):.2f}" for a,b in ((0,20),(20,40),(40,60),(60,200)) if any(a<=t<b for t,x in v)))
