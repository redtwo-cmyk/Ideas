# How the walls and floorboards were painted: python3 cream.py OLD OUT, run once on the plank-wall pictures from commit 4c2795a (not on these ones).
# The colours look dark here on purpose: the iPad glows, so these are the shades that look like the filament beside it.
import json,base64,numpy as np,cv2
import sys;D=sys.argv[1]+'/'
J=json.load(open(D+'rooms.json'));M=J['meta'];d=J['d'];buf=base64.b64decode(d+'='*(-len(d)%4))
def mesh(k):
    m=M['meshes'][k];p=np.frombuffer(buf,np.uint16,m['p'][1],m['p'][0]).reshape(-1,3)/65535;u=np.frombuffer(buf,np.uint16,m['u'][1],m['u'][0]).reshape(-1,2)/65535;i=np.frombuffer(buf,np.uint32,m['i'][1],m['i'][0]).reshape(-1,3)
    lo,hi=map(np.array,(m['lo'],m['hi']));T=(p*(hi-lo)+lo)[i];n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);A=np.linalg.norm(n,axis=1)/2;N=n/np.maximum(A*2,1e-9)[:,None];return T,u[i],N,A
def raster(tris,S,mask):
    for t in tris: cv2.fillConvexPoly(mask,np.round(np.c_[t[:,0]*S-.5,(1-t[:,1])*S-.5]*16).astype(np.int32),255,cv2.LINE_8,4)
    return mask
# repaints the plank walls cream, and takes the orange cast off everything else in the rooms
import sys,subprocess
SRC=sys.argv[1]+'/';OUT=sys.argv[2]+'/'
lin=lambda x:np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4);enc=lambda x:np.where(x<=.0031308,x*12.92,1.055*np.maximum(x,1e-9)**(1/2.4)-.055)
T,U,N,A=mesh('open');c=T.mean(1);rx,rz=c[:,0]-3.9,c[:,2]+2.1;r=np.hypot(rx,rz);rad=(N[:,0]*rx+N[:,2]*rz)/r
R=np.hypot(T[:,:,0]-3.9,T[:,:,2]+2.1)-(2.42-.0933*(T[:,:,1]-4.5));s=(rad<-.8)&(np.abs(R).max(1)<.09)
# the window surrounds: everything that grows out of the wall's own edges, going outwards
key=lambda p:(np.round(p*400)).astype(np.int64)@np.array([1,40009,1600720081])
off=r-(2.42-.0933*(c[:,1]-4.5));V=key(T);cand=(np.abs(rad)<.6)&(off>-.02)&(off<.5)&~s;have=set(V[s].ravel());rev=np.zeros(len(T),bool)
for _ in range(4):
    new=cand&~rev&(np.isin(V,list(have)).sum(1)>=2);rev|=new;have|=set(V[new].ravel())
print('surround',rev.sum(),A[rev].sum())
def pos(S):
    X=np.full((S,S),np.nan,np.float64);Y=X.copy();ang=np.arctan2(T[s][:,:,0]-3.9,T[s][:,:,2]+2.1)
    for t,an,y in zip(U[s],ang,T[s][:,:,1]):
        if np.ptp(an)>3:an=np.where(an<0,an+2*np.pi,an)
        p=np.c_[t[:,0]*S-.5,(1-t[:,1])*S-.5];x0,y0=np.floor(p.min(0)).astype(int);x1,y1=np.ceil(p.max(0)).astype(int)+1;x0=max(x0,0);y0=max(y0,0);x1=min(x1,S);y1=min(y1,S)
        gx,gy=np.meshgrid(np.arange(x0,x1),np.arange(y0,y1));(ax,ay),(bx,by),(cx,cy)=p;D_=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
        if abs(D_)<1e-9:continue
        l1=((by-cy)*(gx-cx)+(cx-bx)*(gy-cy))/D_;l2=((cy-ay)*(gx-cx)+(ax-cx)*(gy-cy))/D_;l3=1-l1-l2;i=(l1>-.02)&(l2>-.02)&(l3>-.02)
        q=l1*an[0]+l2*an[1]+l3*an[2];q=np.where(q>np.pi,q-2*np.pi,q);X[y0:y1,x0:x1][i]=q[i];Y[y0:y1,x0:x1][i]=(l1*y[0]+l2*y[1]+l3*y[2])[i]
    return X,Y
def wall(n,cream,ref,gam,top):
    im=cv2.imread(SRC+n)[:,:,::-1].astype(np.float32)/255;S=len(im);m=raster(U[s],S,np.zeros((S,S),np.uint8));m0=m>0;m=cv2.dilate(m,np.ones((5,5)))>0
    wood=(im[...,0]>im[...,2]*1.9)|(im.max(2)<.12);ok=(m&wood)
    L=im[...,0].copy();
    # fill the spots behind furniture from around them, then smooth away the grain and the plank joints but keep shadow edges
    f=cv2.inpaint((L*255).astype(np.uint8),(~ok&(cv2.dilate(m.astype(np.uint8),np.ones((9,9)))>0)).astype(np.uint8),3,cv2.INPAINT_TELEA)
    # smoothed on the wall laid out flat, so nothing stops at the joins between its four pieces
    W_,H_=2400,1500;X,Y=pos(S);hit=m0&np.isfinite(X);u=(X[hit]+np.pi)/(2*np.pi)*W_;v=(11.1-Y[hit])/8.4*H_
    ui=np.clip(u.astype(int),0,W_-1);vi=np.clip(v.astype(int),0,H_-1);good=(cv2.erode((m0&~cv2.dilate((~ok&m0).astype(np.uint8),np.ones((3,3))).astype(bool)).astype(np.uint8),np.ones((7,7)))>0)[hit]
    flat=np.zeros((H_,W_),np.float32);got=np.zeros((H_,W_),np.float32);np.add.at(flat,(vi[good],ui[good]),f[hit][good]);np.add.at(got,(vi[good],ui[good]),1.)
    # every empty spot borrows from the nearest painted wall, near first, then further out
    val=flat/np.maximum(got,1);done=got>0;wt=done.astype(np.float32);acc=val*wt
    for sg in(1,2,4,8,16,40,120):
        n_=cv2.GaussianBlur(acc,(0,0),sg);d_=cv2.GaussianBlur(wt,(0,0),sg);new=~done&(d_>.02 if sg<120 else d_>=0);val[new]=(n_/np.maximum(d_,1e-6))[new];done|=new
    flat=np.clip(np.nan_to_num(val),0,255).astype(np.uint8);P_=150;flat=np.hstack([flat[:,-P_:],flat,flat[:,:P_]]);flat=cv2.medianBlur(flat,21)   # the wall goes all the way round, so the two ends meet
    for _ in range(4):flat=cv2.bilateralFilter(flat,19,26,10)
    g1=cv2.GaussianBlur(flat.astype(np.float32),(0,0),2.5);u=u+P_
    f=f.astype(np.float32);f[hit]=cv2.remap(g1.astype(np.float32),u.astype(np.float32).reshape(-1,1)[:,0:1],v.astype(np.float32).reshape(-1,1),cv2.INTER_LINEAR).ravel() if len(u)<32000 else np.concatenate([cv2.remap(g1,a_.reshape(-1,1),b_.reshape(-1,1),cv2.INTER_LINEAR).ravel() for a_,b_ in zip(np.array_split(u.astype(np.float32),len(u)//30000+1),np.array_split(v.astype(np.float32),len(u)//30000+1))])
    # the thin edge round each piece takes its neighbour's value
    wt=hit.astype(np.float32);n_=cv2.GaussianBlur(f*wt,(0,0),1.5);d_=cv2.GaussianBlur(wt,(0,0),1.5);e=m&~hit&(d_>1e-4);f[e]=(n_/np.maximum(d_,1e-6))[e];f=np.clip(f,0,255)/255
    l=lin(f);k=np.clip((l/ref)**gam,0,top)[...,None];cr=lin(np.array(cream)/255)
    sh=np.clip(k,0,1);tint=np.array([1.,1.,1.02])*(1-sh)+np.array([1.,1.,1.])*sh
    o=enc(np.clip(cr*k*tint,0,1))
    g=cv2.dilate(raster(U[rev],S,np.zeros((S,S),np.uint8)),np.ones((3,3)))>0;g&=~m;q=cv2.medianBlur((L*255).astype(np.uint8),5)/255.;kk=np.clip((lin(q)/ref)**gam*1.15,0,top)[...,None];o[g]=enc(np.clip(cr*kk,0,1))[g];m=m|g
    a=cv2.GaussianBlur(m.astype(np.float32),(0,0),.6)[...,None]
    return im,o*a+im*(1-a)
def rest(im,mul,lift):
    l=lin(im);y=(l*[.2126,.7152,.0722]).sum(2,keepdims=True);o=l*mul;o=o*.93+.07*y*np.array([1.1,1,.85]);o=o**lift;o[...,2]=np.minimum(o[...,2],np.maximum(o[...,1]*.9,l[...,2]));e=enc(np.clip(o,0,1));h=np.clip((im[...,1]-.66)/.14,0,1)*np.clip((im[...,0]-.9)/.08,0,1)*np.clip((im[...,2]-.5)/.15,0,1);h=h[...,None]*.85;return e*(1-h)+h*np.array([1.,.945,.83])*e.max(2,keepdims=True)
def save(n,o,q=90): cv2.imwrite(OUT+n,np.round(np.clip(o,0,1)*255).astype(np.uint8)[:,:,::-1],[cv2.IMWRITE_JPEG_QUALITY,q])
DM,DL=np.array([1.,1.18,1.5]),.9
NM,NL=np.array([.97,1.15,1.45]),.93
im,o=wall('open.jpg',(141,115,78),lin(.66),.6,1.14);save('open.jpg',o)
im,o=wall('n_open.jpg',(132,105,67),lin(.68),.66,1.08);save('n_open.jpg',o)
# the wooden floors: the printed floorboards' dark brown, with boards running front to back from where the printed ones stop
IT,IU,IN,IA=mesh('interior');IC=IT.mean(1)
VX,VZ=np.array([.927,.375]),np.array([.375,-.927])   # across the picture, and away from the viewer
ROOM=((3.17,(3.609,-1.381),4.778),(5.80,(3.610,-1.383),4.056),(8.39,(3.605,-1.372),3.648));GAP=.112
def floors(n,o,brown):
    src=cv2.imread(SRC+n)[:,:,::-1].astype(np.float32)/255;S=len(src);br=lin(np.array(brown)/255.)
    for y,mid,wide in ROOM:
        q=(IN[:,1]>.95)&(np.abs(IC[:,1]-y)<.03);q&=~((IC[:,1]-y)>.016);P2=IT[q][:,:,[0,2]]-np.array(mid);a=P2@VX;b=P2@VZ;UV=IU[q]
        m=raster(UV,S,np.zeros((S,S),np.uint8))>0;A_=np.full((S,S),np.nan,np.float32);B_=A_.copy()
        for t,aa,bb in zip(UV,a,b):
            p=np.c_[t[:,0]*S-.5,(1-t[:,1])*S-.5];x0,y0=np.maximum(np.floor(p.min(0)).astype(int)-2,0);x1,y1=np.minimum(np.ceil(p.max(0)).astype(int)+3,S);gx,gy=np.meshgrid(np.arange(x0,x1),np.arange(y0,y1));(ax,ay),(bx,by),(cx,cy)=p;D_=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy)
            if abs(D_)<1e-6:continue
            l1=((by-cy)*(gx-cx)+(cx-bx)*(gy-cy))/D_;l2=((cy-ay)*(gx-cx)+(ax-cx)*(gy-cy))/D_;l3=1-l1-l2;e=3/np.sqrt(abs(D_));e=min(e,.5);k=(l1>-e)&(l2>-e)&(l3>-e);k&=np.isnan(A_[y0:y1,x0:x1])|((l1>=0)&(l2>=0)&(l3>=0))
            A_[y0:y1,x0:x1][k]=(l1*aa[0]+l2*aa[1]+l3*aa[2])[k];B_[y0:y1,x0:x1][k]=(l1*bb[0]+l2*bb[1]+l3*bb[2])[k]
        wood=(src[...,0]>src[...,2]*1.9)|(src.max(2)<.1)
        if y<4:   # the kitchen was stone: leave out only the flat filler hidden under the furniture
            vals,cnt=np.unique((src[m]*255).astype(int)//6,axis=0,return_counts=True);fill=(vals[cnt.argmax()]+.5)*6/255;wood=cv2.dilate((np.abs(src-fill).max(2)<.03).astype(np.uint8),np.ones((3,3)))==0
        good=m&wood&np.isfinite(A_)
        R_=160;N_=int(6.4*R_);ix=np.clip(((A_+3.2)*R_),0,N_-1);iy=np.clip(((B_+3.2)*R_),0,N_-1);f=np.zeros((N_,N_),np.float32);w=f.copy();gi=(iy[good].astype(int),ix[good].astype(int));np.add.at(f,gi,src[...,0][good]);np.add.at(w,gi,1.)
        val=f/np.maximum(w,1);done=w>0;wt=done.astype(np.float32);acc=val*wt
        for sg in(1,2,4,8,16,40,150):
            n_=cv2.GaussianBlur(acc,(0,0),sg);d_=cv2.GaussianBlur(wt,(0,0),sg);new=~done&(d_>(.02 if sg<150 else -1));val[new]=(n_/np.maximum(d_,1e-6))[new];done|=new
        f8=np.clip(val*255,0,255).astype(np.uint8);f8=cv2.medianBlur(f8,31 if y<4 else 15)
        for _ in range(3):f8=cv2.bilateralFilter(f8,13,30,7)
        L=cv2.GaussianBlur(f8.astype(np.float32)/255,(0,0),1.5);ref=lin(np.percentile(src[...,0][good],70))
        hit=m|(cv2.dilate(m.astype(np.uint8),np.ones((5,5)))>0);hit&=np.isfinite(A_);l=lin(L[iy[hit].astype(int),ix[hit].astype(int)]);k=np.clip((l/ref)**.5,.38,1.25)
        g=A_[hit]/(wide*GAP);d=np.abs(g-np.round(g))*wide*GAP;no=np.floor(g);line=1-.62*np.clip((.020-d)/.010,0,1);tone=1+.05*np.sin(no*2.4+y)
        o[hit]=enc(np.clip(br*(k*line*tone)[:,None],0,1))
    return o
for n,a,b,br in(('interior.jpg',DM,DL,(63,43,29)),('n_interior.jpg',NM,NL,(59,40,26))):save(n,floors(n,rest(cv2.imread(SRC+n)[:,:,::-1].astype(np.float32)/255,a,b),br))
