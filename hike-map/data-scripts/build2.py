import json, math, glob, heapq, base64, numpy as np
from PIL import Image
S='/tmp/claude-0/s/374071615441/scratchpad'
F=json.load(open(S+'/work/features.json'))
W,E,So,N = 118.236,118.398,-34.388,-34.312
def lines(o):
    if o['type']=='LineString': return [o['coords']]
    if o['type']=='MultiLineString': return o['coords']
    return []
pts=json.load(open(S+'/work/gpx.json'))
def m(a,b): return math.hypot((a[0]-b[0])*92000,(a[1]-b[1])*111000)
route=[[pts[0][1],pts[0][0],pts[0][2]]]
for la,lo,e in pts[1:]:
    if m(route[-1],[lo,la])>=8: route.append([lo,la,e])
if route[-1][:2]!=[pts[-1][1],pts[-1][0]]: route.append([pts[-1][1],pts[-1][0],pts[-1][2]])
legs=[];WP=[]
print('route pts',len(route))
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
GW,GH=560,int(560*(N-So)*111/((E-W)*92))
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
for k in ['wood','park','farm','water','streams','tracks','paths','roads']: out[k]=rnd(out[k])
out['route']=[[round(a,6),round(b,6),round(e,1)] for a,b,e in route]
# campsite candidates on the route: cluster within 150 m, keep within 40 m of track
cd=[]
cum=[0]
for a,b in zip(route,route[1:]): cum.append(cum[-1]+m(a,b))
for nm,c in out['camps']:
    i=min(range(len(route)),key=lambda j:m(route[j],c))
    if m(route[i],c)>40: continue
    hit=[x for x in cd if m(x['c'],c)<150]
    if hit:
        if nm and not hit[0]['n']: hit[0]['n']=nm
        continue
    cd.append({'n':nm,'c':c,'i':i,'km':round(cum[i]/1000,2)})
cd.sort(key=lambda x:x['i'])
for x in cd:
    if not x['n']:
        pk=min(out['peaks'],key=lambda p:m(p[2],x['c'])); x['n']='Camp near '+pk[0]
    print(x)
out['campsOnRoute']=cd
json.dump(out,open(S+'/work/world.json','w'),separators=(',',':'))
import os; print('size',os.path.getsize(S+'/work/world.json'), {k:len(v) for k,v in out.items() if isinstance(v,list)})
