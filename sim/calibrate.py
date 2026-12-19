# Prices from steady games (WAY=calibrate, some seeds): what was earned in each wait, by how far through the game, averaged and
# smoothed so it only ever climbs. Usage: python sim/calibrate.py TAG, into sim/out/prices-TAG.json
import json,math,sys,glob
from collections import defaultdict
tag=sys.argv[1]; N=40
runs=[json.load(open(f)) for f in sorted(glob.glob(f'sim/out/{tag}calibrate-*.json'))]
mean=lambda v:sum(v)/len(v); lg=lambda p:math.log10(max(1,p))
pts=[(p,lg(x)) for r in runs for i,(a,p,x,t,*_) in enumerate(r) if i>=6 and a not in('great','queen-1')]
curve=[]
for k in range(N+1):
    x=k/N; w=[(math.exp(-((p-x)*N/1.2)**2),v,p-x) for p,v in pts]; W=sum(a for a,_,_ in w)
    if W<.5: curve.append(None); continue
    # a straight line through the points near by
    mx=sum(a*d for a,_,d in w)/W; mv=sum(a*v for a,v,_ in w)/W; sxx=sum(a*(d-mx)**2 for a,_,d in w)+1e-9
    curve.append(mv-mx*sum(a*(d-mx)*(v-mv) for a,v,d in w)/sxx)
for k in range(N+1):
    if curve[k] is None: curve[k]=next(c for c in curve if c is not None) if k<N/2 else curve[k-1]
curve[0]=max(1.3,min(curve[0],curve[1]-.2))
for k in range(1,N+1): curve[k]=max(curve[k],curve[k-1]+.02)
gr=defaultdict(list)
for r in runs:
    for a,n,x,*_ in r:
        if a=='great': gr[n].append(lg(x))
g=[mean(gr[k]) for k in sorted(gr)]
for i in range(1,len(g)): g[i]=max(g[i],g[i-1]+math.log10(1.3))
sm=[g[0]]+[(g[i-1]+g[i]+g[i+1])/3 for i in range(1,len(g)-1)]+[g[-1]]
r2=lambda x: float(f'{10**x:.2g}')
queen=mean([lg(r[-1][2]) for r in runs])
json.dump({'curve':[round(c,3) for c in curve],'great':[r2(x) for x in sm],'queen':r2(queen)},open(f'sim/out/prices-{tag}.json','w'))
print('runs',len(runs),[len(r) for r in runs],'minutes',[round(r[-1][3]/60) for r in runs]); print('great',[f'{r2(x):.1e}' for x in sm],'queen',r2(queen)); print('curve',[round(c,1) for c in curve])
