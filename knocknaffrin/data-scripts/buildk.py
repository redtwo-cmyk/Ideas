import json, math, base64, glob, numpy as np, datetime as dt
from PIL import Image
S='/tmp/claude-0/s/374071615441/scratchpad'
F=json.load(open(S+'/k/features.json'))
W,E,So,N = -7.600,-7.532,52.262,52.296
TZ=60
pts=json.load(open(S+'/work/gpx2.json'))  # lat,lon,ele,ts
day0=dt.datetime.utcfromtimestamp(pts[0][3]+TZ*60).replace(hour=0,minute=0,second=0).timestamp()-TZ*60
def m(a,b): return math.hypot((a[0]-b[0])*68000,(a[1]-b[1])*111200)
route=[[pts[0][1],pts[0][0],pts[0][2],(pts[0][3]-day0)/60]]
for la,lo,e,ts in pts[1:]:
    tm=(ts-day0)/60
    if m(route[-1],[lo,la])>=8 or tm-route[-1][3]>30: route.append([lo,la,e,tm])
route.append([pts[-1][1],pts[-1][0],pts[-1][2],(pts[-1][3]-day0)/60])
gpxM=sum(m([a[1],a[0]],[b[1],b[0]]) for a,b in zip(pts,pts[1:]))
print('route',len(route),'gpxM',gpxM)
# DEM z14
z=14;n=2**z
def tf(lon,lat): return (lon+180)/360*n,(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
x0,y0=tf(W,N);x1,y1=tf(E,So);tx0,ty0,tx1,ty1=int(x0),int(y0),int(x1),int(y1)
big=np.zeros(((ty1-ty0+1)*256,(tx1-tx0+1)*256))
for tx in range(tx0,tx1+1):
  for ty in range(ty0,ty1+1):
    a=np.asarray(Image.open(f'{S}/k/dem/{tx}_{ty}.png').convert('RGB')).astype(float)
    big[(ty-ty0)*256:(ty-ty0+1)*256,(tx-tx0)*256:(tx-tx0+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
WMk=(E-W)*math.cos(math.radians((So+N)/2))*111.32; HMk=(N-So)*110.574
GW=460;GH=int(GW*HMk/WMk);print('grid',GW,GH)
xs=np.linspace(x0,x1,GW); ys=np.array([tf(W,N-(N-So)*i/(GH-1))[1] for i in range(GH)])
X,Y=np.meshgrid((xs-tx0)*256-0.5,(ys-ty0)*256-0.5); xi=np.floor(X).astype(int); yi=np.floor(Y).astype(int); fx=X-xi; fy=Y-yi
v=lambda a,b:big[np.clip(yi+b,0,big.shape[0]-1),np.clip(xi+a,0,big.shape[1]-1)]
dem=v(0,0)*(1-fx)*(1-fy)+v(1,0)*fx*(1-fy)+v(0,1)*(1-fx)*fy+v(1,1)*fx*fy
print('elev',dem.min(),dem.max())
dem16=np.clip(np.round(dem*4),0,65535).astype('<u2')
def lines(o): return [o['coords']] if o['type']=='LineString' else (o['coords'] if o['type']=='MultiLineString' else [])
def polys(o): return [o['coords']] if o['type']=='Polygon' else (o['coords'] if o['type']=='MultiPolygon' else [])
def inb(c,pad=0.004): return W-pad<c[0]<E+pad and So-pad<c[1]<N+pad
out={'bbox':[W,So,E,N],'grid':[GW,GH],'dem':base64.b64encode(dem16.tobytes()).decode(),'wood':[],'heath':[],'park':[],'farm':[],'water':[],'streams':[],'tracks':[],'paths':[],'roads':[],'peaks':[],'camps':[],'places':[],'pois':[]}
seen=set()
for o in F:
    L,p=o['layer'],o['props'];c=p.get('class')
    if L=='landcover' and c=='wood': out['wood']+=polys(o)
    elif L=='landcover' and c=='grass' and p.get('subclass')=='heath': out['heath']+=polys(o)
    elif L=='water': out['water']+=polys(o)
    elif L=='waterway': out['streams']+=lines(o)
    elif L=='transportation': out[{'path':'paths','track':'tracks'}.get(c,'roads')]+=lines(o)
    elif L=='mountain_peak' and c=='peak' and p.get('name') and p['name'] not in seen and inb(o['coords']):
        seen.add(p['name']);out['peaks'].append([p['name'],p.get('ele'),o['coords']])
    elif L in('place','poi') and p.get('name') and p['name'] not in seen and inb(o['coords']) and o['type']=='Point':
        seen.add(p['name']);out['pois' if L=='poi' else 'places'].append([p['name'],c,o['coords']])
def rnd(x):
    if isinstance(x,float): return round(x,5)
    if isinstance(x,list): return [rnd(i) for i in x]
    return x
for k in ['wood','heath','water','streams','tracks','paths','roads']: out[k]=rnd(out[k])
out['route']=[[round(a,6),round(b,6),round(e,1),round(t,2)] for a,b,e,t in route]
out['gpxM']=round(gpxM)
out['campsOnRoute']=[]
out['cfg']={'timed':True,'tz':TZ,'sun':[5.1,22.0],'biome':'irish-upland','date':'17–18 June 2026'}
print([p[:2] for p in out['peaks']]); print(out['places'],out['pois'])
s0=out['route'][0];print('start',s0)
json.dump(out,open(S+'/k/world.json','w'),separators=(',',':'))
import os;print(os.path.getsize(S+'/k/world.json'))
