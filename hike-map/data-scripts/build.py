import json, math, glob, heapq, base64, numpy as np
from PIL import Image
S='/tmp/claude-0/s/374071615441/scratchpad'
F=json.load(open(S+'/work/features.json'))
W,E,So,N = 118.232,118.352,-34.392,-34.318
def lines(o):
    if o['type']=='LineString': return [o['coords']]
    if o['type']=='MultiLineString': return o['coords']
    return []
# graph
key=lambda p:(round(p[0]*8000),round(p[1]*8000))  # ~12m cells
G={}; P={}
def m(a,b):
    return math.hypot((a[0]-b[0])*92000,(a[1]-b[1])*111000)
for o in F:
    if o['layer']=='transportation' and o['props'].get('class') in('path','track','service','minor','tertiary'):
        foot=o['props'].get('class')=='path'
        for L in lines(o):
            for a,b in zip(L,L[1:]):
                ka,kb=key(a),key(b); P[ka]=a; P[kb]=b
                if ka==kb: continue
                w=m(a,b)*(1 if foot else 3)
                G.setdefault(ka,{})[kb]=w; G.setdefault(kb,{})[ka]=w
def near(p): return min(P,key=lambda k:m(P[k],p))
def path(a,b):
    s,t=near(a),near(b); d={s:0}; pr={}; q=[(0,s)]
    while q:
        c,u=heapq.heappop(q)
        if u==t: break
        if c>d[u]: continue
        for v,w in G[u].items():
            if c+w<d.get(v,1e18): d[v]=c+w; pr[v]=u; heapq.heappush(q,(c+w,v))
    if t not in pr: raise Exception(('nopath',a,b,m(P[s],a),m(P[t],b)))
    r=[t]
    while r[-1]!=s: r.append(pr[r[-1]])
    return [P[k] for k in reversed(r)], m(P[s],a), m(P[t],b)
WP=[('Car park',[118.2421,-34.3678]),('Bluff Knoll',[118.256106,-34.374612]),('Eucalyptus Col',[118.27692,-34.360978]),('Camping cave',[118.312653,-34.357542]),('Ellen Peak',[118.332367,-34.357679]),('Trail end',[118.327153,-34.325008])]
route=[]; legs=[]
for (na,a),(nb,b) in zip(WP,WP[1:]):
    p,da,db=path(a,b); print(na,'->',nb,len(p),'snap',round(da),round(db),'len',round(sum(m(x,y) for x,y in zip(p,p[1:]))))
    legs.append(len(route)); route+= p if not route else p[1:]
# DEM
z=13;n=2**z
def tf(lon,lat):
    return (lon+180)/360*n,(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
x0,y0=tf(W,N); x1,y1=tf(E,So)
tx0,ty0=int(x0),int(y0); tx1,ty1=int(x1),int(y1)
big=np.zeros(((ty1-ty0+1)*256,(tx1-tx0+1)*256))
for tx in range(tx0,tx1+1):
  for ty in range(ty0,ty1+1):
    a=np.asarray(Image.open(f'{S}/dem/{tx}_{ty}.png').convert('RGB')).astype(float)
    big[(ty-ty0)*256:(ty-ty0+1)*256,(tx-tx0)*256:(tx-tx0+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
GW,GH=480,int(480*(N-So)*111/((E-W)*92))
print('grid',GW,GH)
xs=np.linspace(x0,x1,GW); ys=np.array([tf(W,N-(N-So)*i/(GH-1))[1] for i in range(GH)])
px=(xs-tx0)*256-0.5; py=(ys-ty0)*256-0.5
X,Y=np.meshgrid(px,py); xi=np.floor(X).astype(int); yi=np.floor(Y).astype(int); fx=X-xi; fy=Y-yi
v=lambda a,b:big[np.clip(yi+b,0,big.shape[0]-1),np.clip(xi+a,0,big.shape[1]-1)]
dem=v(0,0)*(1-fx)*(1-fy)+v(1,0)*fx*(1-fy)+v(0,1)*(1-fx)*fy+v(1,1)*fx*fy
print('elev',dem.min(),dem.max())
dem16=np.clip(np.round(dem*4),0,65535).astype('<u2')
# features out
def inb(c): return W-0.01<c[0]<E+0.01 and So-0.01<c[1]<N+0.01
out={'bbox':[W,So,E,N],'grid':[GW,GH],'dem':base64.b64encode(dem16.tobytes()).decode(),'route':route,'legs':legs,'wps':WP,
     'wood':[],'park':[],'farm':[],'water':[],'streams':[],'tracks':[],'paths':[],'roads':[],'peaks':[],'camps':[]}
seen=set()
def polys(o):
    if o['type']=='Polygon': return [o['coords']]
    if o['type']=='MultiPolygon': return o['coords']
    return []
for o in F:
    L,p=o['layer'],o['props']; c=p.get('class')
    if L=='landcover' and c=='wood': out['wood']+=polys(o)
    elif L=='landcover' and c=='farmland': out['farm']+=polys(o)
    elif L=='park' and c=='national_park': out['park']+=polys(o)
    elif L=='water': out['water']+=polys(o)
    elif L=='waterway': out['streams']+=lines(o)
    elif L=='transportation':
        k={'path':'paths','track':'tracks'}.get(c,'roads'); out[k]+=lines(o)
    elif L=='mountain_peak' and c=='peak' and p.get('name'):
        if p['name'] in seen: continue
        seen.add(p['name'])
        if inb(o['coords']): out['peaks'].append([p['name'],p.get('ele'),o['coords']])
    elif L=='poi' and c=='campsite':
        nm=p.get('name') or ''
        k=(nm,tuple(o['coords']))
        if k in seen: continue
        seen.add(k)
        if inb(o['coords']): out['camps'].append([nm,o['coords']])
def rnd(x):
    if isinstance(x,float): return round(x,5)
    if isinstance(x,list): return [rnd(i) for i in x]
    return x
for k in ['wood','park','farm','water','streams','tracks','paths','roads','route']: out[k]=rnd(out[k])
json.dump(out,open(S+'/work/world.json','w'),separators=(',',':'))
import os; print('size',os.path.getsize(S+'/work/world.json'), {k:len(v) for k,v in out.items() if isinstance(v,list)})
