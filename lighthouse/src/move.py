# Run once, on the rooms.json of the tag lighthouse-before-moving-things.
# lifts the things that move out of the big room model: python3 move.py ROOMS_IN PICTURES OUT
# writes OUT/rooms.json (the rooms without them), OUT/moves.json (their shapes) and OUT/moves.jpg (their paint, day above night)
import sys,json,base64,numpy as np,cv2
IN,PIC,OUT=sys.argv[1:4]
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components as CC
J=json.load(open(IN));d=J['d'];buf=bytearray(base64.b64decode(d+'='*(-len(d)%4)));m=J['meta']['meshes']['interior']
p=np.frombuffer(buf,np.uint16,m['p'][1],m['p'][0]).reshape(-1,3)/65535;u=np.frombuffer(buf,np.uint16,m['u'][1],m['u'][0]).reshape(-1,2)/65535;I=np.frombuffer(buf,np.uint32,m['i'][1],m['i'][0]).reshape(-1,3)   # I writes straight into buf
lo,hi=map(np.array,(m['lo'],m['hi']));X=p*(hi-lo)+lo;X[:,1]+=.014
def group(keys,tri):
    q,inv=np.unique(keys,axis=0,return_inverse=True);inv=inv.ravel();F=inv[tri];n,l=CC(coo_matrix((np.ones(len(F)*2),(np.r_[F[:,0],F[:,1]],np.r_[F[:,1],F[:,2]])),shape=(len(q),)*2),directed=False);return l[F[:,0]]
c=group(np.round(X*400).astype(int),I);ids=np.unique(c);box={k:(X[I[c==k]].reshape(-1,3).min(0),X[I[c==k]].reshape(-1,3).max(0)) for k in ids}
def near(x,y,r,z0,z1,big=.62):
    o=[]
    for k,(a,b) in box.items():
        q=(a+b)/2
        if abs(q[0]-x)<r and abs(-q[2]-y)<r and a[1]>z0 and b[1]<z1 and (b-a)[[0,2]].max()<big:o.append(k)
    return o
def at(*mids):
    o=[]
    for w in mids:
        k=min(ids,key=lambda k:np.abs((box[k][0]+box[k][1])/2-np.array(w)-[0,.014,0]).sum());e=np.abs((box[k][0]+box[k][1])/2-np.array(w)-[0,.014,0]).max();assert e<.03,(w,e);o.append(k)
    return o
T=np.array([.59,0,.807]);
THINGS={'chair':(near(4.918,2.262,.33,8.36,9.75),(4.918,8.414,-2.262)),
 'stool':(near(4.021,2.497,.24,3.16,3.80),(4.021,3.184,-2.497)),
 'door':(at((5.54,3.59,-3.0),(5.52,3.77,-2.98)),None),
 'kettle':(at((5.64,4.11,-3.15),(5.64,4.25,-3.15),(5.73,4.15,-3.03)),(5.64,4.01,-3.15))}
S=3072;day=cv2.imread(PIC+'/interior.jpg');ngt=cv2.imread(PIC+'/n_interior.jpg');kS=ngt.shape[0]/day.shape[0];print(day.shape,ngt.shape);S=day.shape[0]
AW,AH=1024,128;atlas=[np.full((AH,AW,3),60,np.uint8) for _ in(0,1)];sx=sy=rowh=0;res={}
ngt2=cv2.resize(ngt,(S,S),interpolation=cv2.INTER_LINEAR) if kS!=1 else ngt
blocks=[]
for nm,(ks,piv) in THINGS.items():
    sel=np.isin(c,ks);tri=I[sel].copy();print(nm,len(ks),'pieces',len(tri),'tris',[tuple(((box[k][0]+box[k][1])/2).round(2)) for k in ks][:12])
    isl=group(np.round(u*65535).astype(int),tri)
    for g in np.unique(isl):
        t=tri[isl==g];uv=u[t].reshape(-1,2);blocks.append((nm,t,uv.min(0),uv.max(0)))
    if nm=='door':
        V=X[tri].reshape(-1,3);s=(V-V.mean(0))@T;e=V[s>s.max()-.02].mean(0);piv=(e[0],V[:,1].min(),e[2])   # hinge on the edge by the dresser
        print('door hinge',np.round(piv,3),'width',s.max()-s.min(),'height',np.ptp(V[:,1]))
    res[nm]={'at':[float(round(v,4)) for v in piv],'v':[],'i':[]}
SC=1.
blocks.sort(key=lambda b:-(b[3][1]-b[2][1]))
for nm,t,a,b in blocks:
    x0,x1=int(np.floor(a[0]*S))-3,int(np.ceil(b[0]*S))+3;y0,y1=int(np.floor((1-b[1])*S))-3,int(np.ceil((1-a[1])*S))+3;x0=max(x0,0);y0=max(y0,0);x1=min(x1,S);y1=min(y1,S);w,h=max(2,round((x1-x0)*SC)),max(2,round((y1-y0)*SC))
    if sx+w>AW:sx=0;sy+=rowh;rowh=0
    assert sy+h<=AH,('full',sy,h)
    for A,src in zip(atlas,(day,ngt2)):A[sy:sy+h,sx:sx+w]=cv2.resize(src[y0:y1,x0:x1],(w,h),interpolation=cv2.INTER_AREA)
    if nm=='door':   # its back was never seen, so it was never painted
        for A in atlas:
            q=A[sy:sy+h,sx:sx+w];q[q.min(2)>62]=(26,32,38)
    r=res[nm];base=len(r['v'])//5;vi,inv=np.unique(t,return_inverse=True)
    for k in vi:
        q=X[k]-np.array(r['at']);U_=(sx+(u[k][0]*S-x0)*w/(x1-x0))/AW;V_=(sy+((1-u[k][1])*S-y0)*h/(y1-y0))/AH;r['v']+=[round(float(z),4) for z in(*q,U_,V_)]
    r['i']+=[int(z)+base for z in inv.ravel()];sx+=w;rowh=max(rowh,h)
NF=np.array([-.807,0,.59]);b=at((5.63,3.58,-3.36))[0];f=X[I[c==b]].reshape(-1,3)@NF;dd=X[I[np.isin(c,THINGS['door'][0])]].reshape(-1,3)@NF;print('stove front at',f.max().round(4),'door from',dd.min().round(4),'to',dd.max().round(4));print('sheet used',sy+rowh,'of',AH)
cv2.imwrite(OUT+'/moves.jpg',np.vstack(atlas),[cv2.IMWRITE_JPEG_QUALITY,90]);json.dump(res,open(OUT+'/moves.json','w'),separators=(',',':'))
gone=np.isin(c,sum((k for k,_ in THINGS.values()),[]));I[gone]=I[gone][:,:1];J['d']=base64.b64encode(bytes(buf)).decode().rstrip('=') if not d.endswith('=') else base64.b64encode(bytes(buf)).decode()
json.dump(J,open(OUT+'/rooms.json','w'),separators=(',',':'))
