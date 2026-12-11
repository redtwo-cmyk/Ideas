# Stirling ridge walk: GPX + terrarium DEM + OpenFreeMap features -> assets/dem.png + world.json
import json, math, glob, re, datetime as dt, numpy as np
from PIL import Image
S='/tmp/claude-0/s/374071615441/scratchpad/st'
OUT='/home/user/Ideas/scrollcraft/builds/stirling/'
W,E,So,N = 118.226,118.404,-34.395,-34.304
TZ=8*60
g=open(OUT+'data/claude.gpx').read()
pts=[(float(a),float(b),float(e),dt.datetime.fromisoformat(t.replace('Z','+00:00')).timestamp()) for a,b,e,t in re.findall(r'<trkpt lat="([-\d.]+)" lon="([-\d.]+)">\s*<ele>([-\d.]+)</ele>\s*<time>([^<]+)</time>',g)]
day0=dt.datetime(2026,10,3,tzinfo=dt.timezone(dt.timedelta(hours=8))).timestamp()
kx=math.cos(math.radians((So+N)/2))*111320; ky=110574
def m(a,b): return math.hypot((a[1]-b[1])*kx,(a[0]-b[0])*ky)
route=[[pts[0][1],pts[0][0],pts[0][2],(pts[0][3]-day0)/60]]; last=pts[0]
for p in pts[1:]:
    tm=(p[3]-day0)/60
    if m(last,p)>=6 or tm-route[-1][3]>30: route.append([p[1],p[0],p[2],tm]); last=p
p=pts[-1]; route.append([p[1],p[0],p[2],(p[3]-day0)/60])
gpxM=sum(m(a,b) for a,b in zip(pts,pts[1:])); print('route',len(route),'gpxM',gpxM)
# DEM z14 terrarium -> grid at ~12 m
z=14;n=2**z
def tf(lon,lat): return (lon+180)/360*n,(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
x0,y0=tf(W,N);x1,y1=tf(E,So);tx0,ty0,tx1,ty1=int(x0),int(y0),int(x1),int(y1)
big=np.zeros(((ty1-ty0+1)*256,(tx1-tx0+1)*256))
for tx in range(tx0,tx1+1):
  for ty in range(ty0,ty1+1):
    a=np.asarray(Image.open(f'{S}/dem/{tx}_{ty}.png').convert('RGB')).astype(float)
    big[(ty-ty0)*256:(ty-ty0+1)*256,(tx-tx0)*256:(tx-tx0+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
WM=(E-W)*kx; HM=(N-So)*ky; RES=12
GW=int(WM/RES)+1; GH=int(HM/RES)+1; print('grid',GW,GH,'WM',WM,'HM',HM)
xs=np.linspace(x0,x1,GW); ys=np.array([tf(W,N-(N-So)*i/(GH-1))[1] for i in range(GH)])
X,Y=np.meshgrid((xs-tx0)*256-0.5,(ys-ty0)*256-0.5); xi=np.floor(X).astype(int); yi=np.floor(Y).astype(int); fx=X-xi; fy=Y-yi
v=lambda a,b:big[np.clip(yi+b,0,big.shape[0]-1),np.clip(xi+a,0,big.shape[1]-1)]
dem=v(0,0)*(1-fx)*(1-fy)+v(1,0)*fx*(1-fy)+v(0,1)*(1-fx)*fy+v(1,1)*fx*fy
print('elev',dem.min(),dem.max())
q=np.clip(np.round(dem*4),0,65535).astype(np.uint32)
img=np.zeros((GH,GW,3),np.uint8); img[...,0]=q>>8; img[...,1]=q&255
Image.fromarray(img).save(OUT+'assets/dem.png',optimize=True)
F=json.load(open(S+'/features.json'))
def lines(o): return [o['coords']] if o['type']=='LineString' else (o['coords'] if o['type']=='MultiLineString' else [])
def polys(o): return [o['coords']] if o['type']=='Polygon' else (o['coords'] if o['type']=='MultiPolygon' else [])
def inb(c,pad=0.0): return W-pad<c[0]<E+pad and So-pad<c[1]<N+pad
out={'bbox':[W,So,E,N],'grid':[GW,GH],'park':[],'wood':[],'farm':[],'wet':[],'water':[],'cliffs':[],'streams':[],'tracks':[],'paths':[],'roads':[],'peaks':[],'poi':[]}
seen=set()
for o in F:
    L,p=o['layer'],o['props'];c=p.get('class')
    if L=='park' and c=='national_park': out['park']+=polys(o)
    elif L=='landcover' and c=='wood': out['wood']+=polys(o)
    elif L=='landcover' and c=='farmland': out['farm']+=polys(o)
    elif L=='landcover' and c=='wetland': out['wet']+=polys(o)
    elif L=='water': out['water']+=polys(o)
    elif L=='mountain_peak' and c=='cliff': out['cliffs']+=lines(o)
    elif L=='waterway': out['streams']+=lines(o)
    elif L=='transportation': out[{'path':'paths','track':'tracks'}.get(c,'roads')]+=lines(o)
    elif L=='mountain_peak' and c=='peak' and p.get('name') and p['name'] not in seen and inb(o['coords']):
        seen.add(p['name']);out['peaks'].append([p['name'],p.get('ele'),o['coords']])
    elif L=='poi' and o['type']=='Point' and inb(o['coords']) and c in('parking','campsite','shelter','gate'):
        out['poi'].append([c,p.get('name') or '',o['coords']])
def rnd(x):
    if isinstance(x,float): return round(x,5)
    if isinstance(x,list): return [rnd(i) for i in x]
    return x
for k in ['park','wood','farm','wet','water','cliffs','streams','tracks','paths','roads']: out[k]=rnd(out[k])
out['route']=[[round(a,6),round(b,6),round(e,1),round(t,2)] for a,b,e,t in route]
out['gpxM']=round(gpxM)
json.dump(out,open(OUT+'world.json','w'),separators=(',',':'))
import os;print(os.path.getsize(OUT+'world.json'),os.path.getsize(OUT+'assets/dem.png'))
print([p[:2] for p in out['peaks']]); print(out['poi'])
