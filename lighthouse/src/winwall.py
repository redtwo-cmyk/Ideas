# python3 winwall.py ROOMS_IN OUT : rehangs the map and the two pictures in rooms.json, and paints OUT/walls.jpg, the bare walls with nothing on them (day above night, study, bedroom, kitchen)
import sys,json,base64,numpy as np,cv2
from scipy.sparse import coo_matrix,csr_matrix
from scipy.sparse.csgraph import connected_components as CC
from scipy.sparse.linalg import spsolve
IN,OUT=sys.argv[1:3];AX=np.array([3.9,-2.1]);BK=np.array([.375,-.927]);RT=np.array([.927,.375])
R=lambda y:2.52-.72*np.maximum(0,y-2.75)/8.4+.3*np.exp(-1.7*np.maximum(0,y-2.75))
FL=[3.17,5.8,8.4]
J=json.load(open(IN));d=J['d'];buf=bytearray(base64.b64decode(d+'='*(-len(d)%4)));m=J['meta']['meshes']['interior']
pr=np.frombuffer(buf,np.uint16,m['p'][1],m['p'][0]).reshape(-1,3);I=np.frombuffer(buf,np.uint32,m['i'][1],m['i'][0]).reshape(-1,3)
lo,hi=map(np.array,(m['lo'],m['hi']));X=pr/65535*(hi-lo)+lo;X[:,1]+=.014
q,inv=np.unique(np.round(X*400).astype(int),axis=0,return_inverse=True);inv=inv.ravel();F=inv[I];n,l=CC(coo_matrix((np.ones(len(F)*2),(np.r_[F[:,0],F[:,1]],np.r_[F[:,1],F[:,2]])),shape=(len(q),)*2),directed=False);vc=l[inv];c=l[F[:,0]]
ang=lambda P:np.arctan2((P-AX)@RT,(P-AX)@BK)
order=np.argsort(vc,kind='stable');cuts=np.flatnonzero(np.diff(vc[order]))+1;groups={vc[g[0]]:g for g in np.split(order,cuts)}
def find(f,a0,a1,y0,y1,inner=.16):
    o=[]
    for k,g in groups.items():
        P=X[g]
        if P[:,1].min()<FL[f]+y0 or P[:,1].max()>FL[f]+y1:continue
        a=ang(P[:,[0,2]]);rr=np.hypot(*(P[:,[0,2]]-AX).T)
        if a.min()>a0 and a.max()<a1 and (rr>R(P[:,1])-inner).all() and np.ptp(a)>.01:o.append(k)
    return o
# room, angles and heights that hold it, how far round it goes, and how far in from the wall
HANG={'map':(2,-.20,.50,.95,1.75,.42,.035),'sunset':(1,-.02,.50,1.15,1.95,.23,.03),'moon':(0,-.25,.28,.95,1.70,.69,.03)}
new={}
for nm,(f,a0,a1,y0,y1,da,inw) in HANG.items():
    ks=find(f,a0,a1,y0,y1);v=np.concatenate([groups[k] for k in ks]) if ks else np.array([],int);P=X[v]
    print(nm,len(ks),'pieces',len(v),'points  angle',ang(P[:,[0,2]]).min().round(3),ang(P[:,[0,2]]).max().round(3),'y',(P[:,1].min()-FL[f]).round(2),(P[:,1].max()-FL[f]).round(2))
    u=(P[:,[0,2]]-AX);x,z=u@RT,u@BK;C,S=np.cos(da),np.sin(da);x,z=x*C+z*S,z*C-x*S;mid=(ang(P[:,[0,2]]).min()+ang(P[:,[0,2]]).max())/2+da;x-=inw*np.sin(mid);z-=inw*np.cos(mid)
    Q=AX+np.outer(x,RT)+np.outer(z,BK);P2=P.copy();P2[:,[0,2]]=Q;X[v]=P2
    U=P2.copy();U[:,1]-=.014;pr2=np.clip(np.round((U-lo)/(hi-lo)*65535),0,65535).astype(np.uint16);A=np.frombuffer(buf,np.uint16,m['p'][1],m['p'][0]).reshape(-1,3);A[v]=pr2
    new[f]=(ang(Q).min(),ang(Q).max(),P[:,1].min(),P[:,1].max());print('   now at',new[f][0].round(3),new[f][1].round(3))
J['d']=base64.b64encode(bytes(buf)).decode().rstrip('=') if not d.endswith('=') else base64.b64encode(bytes(buf)).decode();json.dump(J,open(OUT+'/rooms.json','w'),separators=(',',':'))
W,H=720,375;day=[];ngt=[];rng=np.random.default_rng(4)
for f in(2,1,0):
    z=np.load(f'/tmp/wall_{f}.npz');w=z['w'];y=w[...,1];e=np.hypot(w[...,0]-3.9,w[...,2]+2.1)-R(y);ok=(np.abs(e)<.028)&(y>2)
    a=np.arctan2((w[...,0]-3.9)*RT[0]+(w[...,2]+2.1)*RT[1],(w[...,0]-3.9)*BK[0]+(w[...,2]+2.1)*BK[1])
    D_=z['d'];lum=D_@[.3,.6,.1];hue=D_[...,0]/np.maximum(D_[...,2],.02);N_=z['n'];hn=N_[...,0]/np.maximum(N_[...,2],.02);ok&=(lum>.13)&(hue<2.5)&(hue>1.15)&(hn<3.4)   # drop stray dots of furniture
    cn,lb,st,_=cv2.connectedComponentsWithStats(ok.astype(np.uint8));ok&=np.isin(lb,np.flatnonzero(st[:,4]>1500))
    ok=cv2.erode(ok.astype(np.uint8),np.ones((9,9)))>0
    yy,xx=np.mgrid[0:750,0:1440]
    for x0,y0,x1,y1 in {2:[(630,60,1010,345),(1200,0,1440,400)],1:[(740,110,1000,330),(960,70,1200,440)],0:[(630,170,860,370),(1120,0,1290,360),(230,0,420,150)]}[f]:ok&=~((xx>=x0)&(xx<x1)&(yy>=y0)&(yy<y1))
    k=cv2.resize(ok.astype(np.float32),(W,H),interpolation=cv2.INTER_AREA)>.99
    out=[]
    for im in(z['d'],z['n']):
        s=cv2.resize(np.where(ok[...,None],im,0).astype(np.float32),(W,H),interpolation=cv2.INTER_AREA)
        idx=-np.ones((H,W),int);un=~k;idx[un]=np.arange(un.sum());N=un.sum();r_,c_,v_=[],[],[];b=np.zeros((N,3));D=np.zeros(N);py,px=np.nonzero(un);me=idx[py,px]
        for dy,dx in((0,1),(0,-1),(1,0),(-1,0)):
            qy,qx=py+dy,px+dx;ins=(qy>=0)&(qy<H)&(qx>=0)&(qx<W);D[me[ins]]+=1;qi=idx[qy[ins],qx[ins]];u=qi>=0;r_.append(me[ins][u]);c_.append(qi[u]);v_.append(-np.ones(u.sum()));np.add.at(b,me[ins][~u],s[qy[ins][~u],qx[ins][~u]])
        M=csr_matrix((np.r_[np.concatenate(v_),D],(np.r_[np.concatenate(r_),np.arange(N)],np.r_[np.concatenate(c_),np.arange(N)])),shape=(N,N));
        for ch in range(3):s[...,ch][un]=spsolve(M.tocsc(),b[:,ch])
        g=cv2.GaussianBlur(rng.normal(0,1,(H,W)).astype(np.float32),(0,0),5);g/=g.std();s[un]*=(1+.012*g[un])[:,None]
        out.append(s)
    # soft shadow under what was rehung: on the wall, a little down and to the right
    A0,A1,Y0,Y1=new[f];ys=cv2.resize(y,(W,H),interpolation=cv2.INTER_NEAREST)
    v=[2.24,2.42,2.38][[2,1,0].index(f)];top=FL[f]+v-.13;yy2=(top-(np.arange(H)+.5)/H*v)[:,None];hw=v/2*W/H;wb=(lambda Y:(R(Y)-.0)*.93)
    xx2=((np.arange(W)+.5)/W*2-1)[None,:]
    # where an angle on the wall lands across the picture
    def sx(a,Y):
        hh=v/2;cy=FL[f]+hh-.13;B,T=wb(cy-hh)/hw,wb(cy+hh)/hw;aa=2/(B+T);bb=(T-B)/(T+B);X_=R(Y)*np.sin(a);DZ=16+R(Y)*np.cos(a);return (X_/DZ*16/hw)*aa/(1+bb*(Y-cy)/hh)
    sh=np.zeros((H,W),np.float32);
    for iy in range(H):
        Y=yy2[iy,0]-.115*R(FL[f]+1.2)+.125
        if Y0-.07<Y<Y1-.02:
            x0,x1=[(sx(t,Y)+1)/2*W for t in(A0+.02,A1+.035)];sh[iy,int(x0):int(x1)]=1
    sh=cv2.GaussianBlur(sh,(0,0),4.5)*.34
    out[0]*=(1-sh)[...,None];out[1]*=(1-sh)[...,None]
    day.append(out[0]);ngt.append(out[1])
T=np.vstack(day+ngt);cv2.imwrite(OUT+'/walls.jpg',(np.clip(T,0,1)*255).round().astype(np.uint8)[...,::-1],[cv2.IMWRITE_JPEG_QUALITY,90]);print(T.shape)
