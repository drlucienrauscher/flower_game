# The order a steady player takes the small cells in: the old comb's, with the new cells put where they belong (a share of the way through).
import json,sys
old=[a for a,_ in json.load(open(sys.argv[1]))]
greats='cross-tulip cross-lily cross-iris cross-rose cross-bell cross-orchid gusts rain sunbeam shimmer spark bloom wave comet pollinators orchid-bees night-bees scouts emerald-bees mason-bees'.split()
drop={g+'-1' for g in greats}|{'queen-1','eternal-1','split-orchid-2','split-orchid-3'}
small=[a for a in old if a not in drop and not a.startswith(('nuptial','royal','species'))]
n=len(small); at={a:i/n for i,a in enumerate(small)}
at.update({'soil-1':.06,'soil-2':.16,'soil-3':.3,'soil-4':.46,'soil-5':.64,'soil-6':.85,'waggle-1':.4,'quicksilver-1':.36,'quicksilver-2':.8,'petrichor-1':.45,'wild-garden-1':.52,'wild-garden-2':.82,'scout-self-1':.42,
'orchid-bees-2':.5,'orchid-bees-3':.78,'orchid-scent-1':.38,'orchid-scent-2':.58,'orchid-scent-3':.87,'orchid-quick-1':.44,'orchid-quick-2':.72,'orchid-self-1':.6,
'emerald-bees-2':.54,'emerald-bees-3':.83,'emerald-lift-1':.48,'emerald-lift-2':.8,'emerald-gems-1':.4,'emerald-gems-2':.62,'emerald-gems-3':.9,'emerald-wide-1':.46,'emerald-wide-2':.74,
'mason-bees-2':.74,'mason-load-1':.6,'mason-load-2':.86,'mason-quick-1':.62,'mason-quick-2':.84,'mason-self-1':.7,
'night-glow-1':.6,'night-glow-2':.76,'night-glow-3':.92,'night-honey-1':.66,'night-honey-2':.88,'night-calm-1':.64,'night-calm-2':.86})
order=sorted(at,key=at.get); assert len(order)==196,len(order)
first={'pollen-1':5,'buds-1':8,'gatherers-1':12,'sweet-scent-1':20,'kind-daisy-1':60,'eager-buds-1':70}
order=list(first)+[a for a in order if a not in first]
json.dump({'order':order,'first':first},open('sim/order.json','w'))
print(len(order))
