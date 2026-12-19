# The price list: where each small cell belongs in the game (from sim/order.json), and the curve and the great prices a calibration found.
# Usage: python sim/writeprices.py [sim/out/prices-TAG.json]
import json,sys,re
o=json.load(open('sim/order.json')); order=o['order']; first=o['first']; n=len(order); x={a:i/(n-1) for i,a in enumerate(order)}
comb=dict((a,b) for a,b in re.findall(r"\['([a-z-]+-\d)', '([a-z0-9-]+)'",open('src/lib/comb.ts').read()))
branches=['cross-tulip cross-lily cross-iris','cross-rose cross-bell cross-orchid','gusts rain sunbeam shimmer','spark bloom wave comet','pollinators orchid-bees night-bees','scouts emerald-bees mason-bees']
typical={}
for b in branches:
    b=b.split()
    for i,g in enumerate(b): typical[g+'-1']=(i+.35)/len(b)*.9
B=14/195; at=[round(B+(1-B)*.93*k/19,4) for k in range(20)]
def under(a):
    p=comb[a]
    while p!='hive' and p not in typical: p=comb[p]
    return None if p=='hive' else p
place={}
def put(a):
    if a in place: return place[a]
    g=under(a); u=x[a] if not g else max(.02,(x[a]-typical[g])/(1-typical[g]))
    # Not before the one it grows from.
    p=comb[a]
    if p!='hive' and p not in typical: u=max(u,put(p)+.012)
    place[a]=min(1,u); return place[a]
for a in order: put(a)
if len(sys.argv)>1: d=json.load(open(sys.argv[1]))
else: d={'curve':[1.3+i*.37 for i in range(41)],'great':[600*5.2**k for k in range(20)],'queen':4e17}
f=lambda v: str(round(v)) if v<1e4 else f'{v:.2g}'.replace('e+','e').replace('e0','e')
s="""// What the honeycomb costs, worked out by playing the garden (sim/paths.sim.ts, calibrate.py and writeprices.py).

/** The first cells have prices of their own. */
export const FIRST: Record<string, number> = { """+', '.join(f"'{a}': {p}" for a,p in first.items())+""" }
/** How far through the game each small cell belongs, 0 to 1; for one that grows from a great upgrade, through what is left after that. */
export const PLACES: Record<string, number> = {
"""
s+=''.join(f"  '{a}': {round(place[a],3)},\n" for a in sorted(place,key=place.get))
s+="}\n/** How far through the game the great upgrades come, one after another. */\nexport const GREATS_AT = ["+', '.join(map(str,at))+"]\n/** What a small cell costs along the way, as powers of ten. */\nexport const CURVE = ["+', '.join(str(round(c,3)) for c in d['curve'])+"]\n/** What the great upgrades cost, one after another, whichever they are. */\nexport const GREAT_PRICES = ["+', '.join(map(f,d['great']))+f"]\nexport const QUEEN_PRICE = {f(d['queen'])}\n"
open('src/lib/prices.ts','w',newline='\n').write(s)
