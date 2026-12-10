// ---------- the 3D diorama ----------
// 1 unit = 10 m; heights exaggerated so the Comeraghs read as proper mountains
const U=10,EX=2.1,E0=Math.min(...dem)-6,BASE=-14;
const W3=WM/U,H3=HM/U;
const hgt=(mx,my)=>(elev(mx,my)-E0)*EX/U;
const v3=(mx,my,lift=0)=>new THREE.Vector3(mx/U-W3/2,hgt(mx,my)+lift,my/U-H3/2);
const map=$('map'),cv=$('cv'),labels=$('labels');
let dpr=Math.min(2,devicePixelRatio||1),vw=1,vh=1;
const small=innerWidth<700;
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true})}catch(e){$('load').textContent='Your browser can’t show the 3D map';throw e}
renderer.setPixelRatio(dpr);renderer.outputEncoding=THREE.sRGBEncoding;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(38,1,1,5000);
const controls=new THREE.OrbitControls(camera,cv);
controls.enableDamping=true;controls.dampingFactor=0.08;controls.maxPolarAngle=1.32;controls.minDistance=12;controls.maxDistance=900;controls.enablePan=false;
const col=c=>new THREE.Color(c);
// terrain
const tex=new THREE.CanvasTexture(st);tex.encoding=THREE.sRGBEncoding;tex.anisotropy=renderer.capabilities.getMaxAnisotropy();
const NX=small?200:320,NZ=Math.round(NX*H3/W3);
{const pos=[],uv=[],idx=[];
  for(let j=0;j<=NZ;j++)for(let i=0;i<=NX;i++){const mx=i/NX*WM,my=j/NZ*HM;pos.push(mx/U-W3/2,hgt(mx,my),my/U-H3/2);uv.push(i/NX,1-j/NZ)}
  for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const a=j*(NX+1)+i,b=a+1,c=a+NX+1,d=c+1;idx.push(a,c,b,b,c,d)}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({map:tex}));m.receiveShadow=true;scene.add(m);
  // the diorama block: layered soil walls and a wooden base
  const wall=[],wc=[],widx=[],band=y=>{const b=['#6a4c33','#7d5d40','#5b412c','#8a6c4b'];return col(y>-2?'#4a6b3a':b[Math.floor((y-BASE)/3.2)%4])};
  const edge=(pts)=>{const o=wall.length/3,rows=16;pts.forEach(([mx,my])=>{const top=hgt(mx,my);for(let r=0;r<=rows;r++){const y=top+(BASE-top)*r/rows;wall.push(mx/U-W3/2,y,my/U-H3/2);}});
    for(let i=0;i<pts.length-1;i++)for(let r=0;r<rows;r++){const a=o+i*(rows+1)+r,b=a+1,c=a+rows+1,d=c+1;widx.push(a,b,c,b,d,c)}};
  const ln=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));
  edge(ln(NX,t=>[t*WM,0]));edge(ln(NX,t=>[t*WM,HM]));edge(ln(NZ,t=>[0,t*HM]));edge(ln(NZ,t=>[WM,t*HM]));
  // colour the walls in soil bands by absolute height
  for(let i=0;i<wall.length;i+=3){const y=wall[i+1],top=y;const c=col(['#6a4c33','#7d5d40','#5b412c','#8a6c4b'][((Math.floor((y-BASE)/3.2))%4+4)%4]);wc.push(c.r,c.g,c.b)}
  // grassy lip along the top edge
  for(let i=0;i<wall.length/3;i+=17){const c=col('#55733f');wc[i*3]=c.r;wc[i*3+1]=c.g;wc[i*3+2]=c.b}
  const wg=new THREE.BufferGeometry();wg.setAttribute('position',new THREE.Float32BufferAttribute(wall,3));wg.setAttribute('color',new THREE.Float32BufferAttribute(wc,3));wg.setIndex(widx);wg.computeVertexNormals();
  scene.add(new THREE.Mesh(wg,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide})));
  const base=new THREE.Mesh(new THREE.BoxGeometry(W3+8,4,H3+8),new THREE.MeshLambertMaterial({color:'#3a2c22'}));base.position.y=BASE-2;base.receiveShadow=true;scene.add(base)}
// instanced props
const dummy=new THREE.Object3D();
function inst(geo,mat,list,place,cast=true){if(!list.length)return null;const m=new THREE.InstancedMesh(geo,mat,list.length);
  list.forEach((p,i)=>{place(p,dummy);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix)});m.castShadow=cast;m.receiveShadow=true;scene.add(m);return m}
const thin=(arr,f)=>small?arr.filter((_,i)=>i%f==0):arr;
{const spr=thin(props.spruce,2);
  const cone=new THREE.ConeGeometry(0.85,3.2,7);cone.translate(0,2.0,0);
  const m=inst(cone,new THREE.MeshLambertMaterial({color:'#ffffff'}),spr,([mx,my,s,r],o)=>{o.position.copy(v3(mx,my));o.scale.set(s,s*(0.9+r*0.3),s);o.rotation.set(0,r*6,0)});
  if(m){const cs=['#2f5a3e','#356544','#2b5139','#3b6b47'];spr.forEach((p,i)=>m.setColorAt(i,col(cs[(p[3]*4)|0])))}
  const trunk=new THREE.CylinderGeometry(0.14,0.18,0.6,5);trunk.translate(0,0.3,0);
  inst(trunk,new THREE.MeshLambertMaterial({color:'#5a4330'}),spr,([mx,my,s],o)=>{o.position.copy(v3(mx,my));o.scale.set(s,s,s);o.rotation.set(0,0,0)},false);
  const oaks=props.oak,crown=new THREE.IcosahedronGeometry(1,0);crown.translate(0,1.9,0);
  const om=inst(crown,new THREE.MeshLambertMaterial({color:'#ffffff',flatShading:true}),oaks,([mx,my,s,r],o)=>{o.position.copy(v3(mx,my));o.scale.set(s,s*0.85,s);o.rotation.set(r,r*5,0)});
  if(om)oaks.forEach((p,i)=>om.setColorAt(i,col(p[3]<0.5?'#4d7a46':'#5f8f52')));
  const tr2=new THREE.CylinderGeometry(0.12,0.16,1.2,5);tr2.translate(0,0.6,0);
  inst(tr2,new THREE.MeshLambertMaterial({color:'#5a4330'}),oaks,([mx,my,s],o)=>{o.position.copy(v3(mx,my));o.scale.set(s,s,s);o.rotation.set(0,0,0)},false);
  const hth=thin(props.heather,2),dome=new THREE.SphereGeometry(0.55,6,3,0,Math.PI*2,0,Math.PI/2);
  const hm=inst(dome,new THREE.MeshLambertMaterial({color:'#ffffff',flatShading:true}),hth,([mx,my,s,r],o)=>{o.position.copy(v3(mx,my,-0.05));o.scale.set(s,s*0.7,s);o.rotation.set(0,r*6,0)},false);
  if(hm){const cs=['#8d6f7d','#7f6a55','#9a8a5c','#a1798f'];hth.forEach((p,i)=>hm.setColorAt(i,col(cs[(p[3]*4)|0])))}
  inst(new THREE.DodecahedronGeometry(0.7,0),new THREE.MeshLambertMaterial({color:'#a3a19a',flatShading:true}),props.boulder,([mx,my,s,r],o)=>{o.position.copy(v3(mx,my,0.2*s));o.scale.set(s,s*0.7,s*0.9);o.rotation.set(r*3,r*7,r*2)});
  const body=new THREE.SphereGeometry(0.42,7,5);body.scale(1.35,0.95,0.95);body.translate(0,0.55,0);
  const head=new THREE.SphereGeometry(0.2,6,4);head.translate(0.62,0.75,0);
  const sheepAll=props.sheep;
  inst(body,new THREE.MeshLambertMaterial({color:'#fbf8ee'}),sheepAll,([mx,my,s,r],o)=>{o.position.copy(v3(mx,my));o.scale.set(1,1,1);o.rotation.set(0,r*6.3,0)});
  inst(head,new THREE.MeshLambertMaterial({color:'#2f2b2b'}),sheepAll,([mx,my,s,r],o)=>{o.position.copy(v3(mx,my));o.rotation.set(0,r*6.3,0)},false);
  const cb=new THREE.BoxGeometry(1.4,0.7,0.65);cb.translate(0,0.75,0);
  const cm=inst(cb,new THREE.MeshLambertMaterial({color:'#ffffff'}),props.cow,([mx,my,s,r],o)=>{o.position.copy(v3(mx,my));o.scale.set(1,1,1);o.rotation.set(0,r*6.3,0)});
  if(cm)props.cow.forEach((p,i)=>cm.setColorAt(i,col(p[3]<0.6?'#2f2b2b':'#8a5a3c')))}
// route ribbons: faint for the way ahead, bold and steepness-coloured for the walked part
function ribbon(w,lift,colr){const pos=[],cs=[],idx=[];R.forEach((p,i)=>{const a=R[Math.max(0,i-1)],b=R[Math.min(R.length-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1,nx=-dy/L*w*U/2,ny=dx/L*w*U/2;
  const l=v3(p[0]+nx,p[1]+ny,lift),r=v3(p[0]-nx,p[1]-ny,lift);pos.push(l.x,l.y,l.z,r.x,r.y,r.z);const c=colr(i);cs.push(c.r,c.g,c.b,c.r,c.g,c.b);
  if(i<R.length-1)idx.push(i*2,i*2+2,i*2+1,i*2+1,i*2+2,i*2+3)});
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(cs,3));geo.setIndex(idx);
  const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}));scene.add(m);return m}
const white=col('#fffaf0');
const ahead=ribbon(1.0,0.5,i=>col(GC[gb(gr[i])]).lerp(white,0.55));
const casing=ribbon(1.7,0.55,()=>white),walked=ribbon(1.1,0.62,i=>col(GC[gb(gr[i])]));
// hikers: little low-poly people
const skin=new THREE.MeshLambertMaterial({color:'#ffd9b8'}),dark=new THREE.MeshLambertMaterial({color:'#3b3340'});
function makeHiker(cs){const outer=new THREE.Group(),lean=new THREE.Group();outer.add(lean);
  const mat=c=>new THREE.MeshLambertMaterial({color:c});
  const legs=[-0.17,0.17].map(x=>{const p=new THREE.Group();p.position.set(x,0.9,0);const m=new THREE.Mesh(new THREE.BoxGeometry(0.22,0.9,0.24),dark);m.position.y=-0.45;p.add(m);lean.add(p);return p});
  const body=new THREE.Mesh(new THREE.CapsuleGeometry(0.36,0.5,3,8),mat(cs[0]));body.position.y=1.45;lean.add(body);
  const pack=new THREE.Mesh(new THREE.BoxGeometry(0.56,0.72,0.34),mat(cs[1]));pack.position.set(0,1.55,-0.4);lean.add(pack);
  const roll=new THREE.Mesh(new THREE.CylinderGeometry(0.14,0.14,0.62,8),mat('#5d6a74'));roll.rotation.z=Math.PI/2;roll.position.set(0,2.0,-0.42);lean.add(roll);
  const headM=new THREE.Mesh(new THREE.SphereGeometry(0.33,12,8),skin);headM.position.y=2.2;lean.add(headM);
  const brim=new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.5,0.05,14),mat(cs[1]));brim.position.y=2.38;lean.add(brim);
  const crown=new THREE.Mesh(new THREE.SphereGeometry(0.3,10,6,0,Math.PI*2,0,Math.PI/2),mat(cs[1]));crown.position.y=2.38;lean.add(crown);
  const eyes=[-0.11,0.11].map(x=>{const e=new THREE.Mesh(new THREE.SphereGeometry(0.045,6,4),dark);e.position.set(x,2.24,0.3);lean.add(e)});
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.04,0.04,1.7,4),mat('#5b4a3a'));pole.position.set(0.45,0.95,0.35);pole.rotation.x=0.35;lean.add(pole);
  outer.traverse(o=>{if(o.isMesh)o.castShadow=true});outer.scale.setScalar(1.25);scene.add(outer);
  return{outer,lean,legs,body,pole}}
const crewM=ALL.map(makeHiker);
// tents and stove
const tentGeo=(()=>{const A=[-1.3,0,-1.1],B=[1.3,0,-1.1],C=[1.3,0,1.1],Dd=[-1.3,0,1.1],R1=[-1.3,1.6,0],R2=[1.3,1.6,0];
  const g2=new THREE.BufferGeometry();g2.setAttribute('position',new THREE.Float32BufferAttribute([A,B,R2,A,R2,R1,Dd,R1,R2,Dd,R2,C,A,R1,Dd,B,C,R2].flat(),3));g2.computeVertexNormals();return g2})();
const tents=[0,1,2].map(k=>{const grp=new THREE.Group();const m=new THREE.Mesh(tentGeo,new THREE.MeshLambertMaterial({color:k%2?'#e0703a':'#ef8b3c',side:THREE.DoubleSide}));m.castShadow=true;grp.add(m);
  const door=new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([1.32,0,-0.45,1.32,0,0.45,1.32,0.95,0],3)),new THREE.MeshBasicMaterial({color:'#5a3726',side:THREE.DoubleSide}));grp.add(door);
  const glow=new THREE.PointLight('#ffd9a0',0,18,2);glow.position.y=0.9;grp.add(glow);grp.userData.glow=glow;grp.visible=false;scene.add(grp);return grp});
const stove=new THREE.Group();{const s1=new THREE.Mesh(new THREE.CylinderGeometry(0.28,0.3,0.42,10),new THREE.MeshLambertMaterial({color:'#8d949b'}));s1.position.y=0.21;stove.add(s1);
  const fl=new THREE.Mesh(new THREE.SphereGeometry(0.2,8,6),new THREE.MeshBasicMaterial({color:'#6fb7ff'}));fl.position.y=0.55;fl.scale.y=1.4;stove.add(fl);stove.userData.flame=fl;
  const pl=new THREE.PointLight('#ffcf8a',0,26,2);pl.position.y=1.2;stove.add(pl);stove.userData.light=pl;stove.visible=false;scene.add(stove)}
// lights, sky, stars
const hemi=new THREE.HemisphereLight('#e6f2ff','#6b5a3a',0.6);scene.add(hemi);
const sun=new THREE.DirectionalLight('#fff1d6',0.9);sun.castShadow=true;sun.shadow.mapSize.set(small?1024:2048,small?1024:2048);
Object.assign(sun.shadow.camera,{left:-W3*0.8,right:W3*0.8,top:W3*0.8,bottom:-W3*0.8,near:10,far:1600});sun.shadow.bias=-0.0008;sun.shadow.normalBias=0.4;scene.add(sun,sun.target);
const moon=new THREE.DirectionalLight('#9fb4ff',0);moon.position.set(-200,300,150);scene.add(moon);
const fogc=new THREE.Color();scene.fog=new THREE.Fog('#bfe0f0',700,2200);
const starG=new THREE.BufferGeometry(),sp3=[];for(let i=0;i<700;i++){const th=Math.random()*Math.PI*2,ph=Math.random()*1.35,r=1800;sp3.push(Math.cos(th)*Math.sin(ph)*r,Math.cos(ph)*r*0.8+150,Math.sin(th)*Math.sin(ph)*r)}
starG.setAttribute('position',new THREE.Float32BufferAttribute(sp3,3));
const starM=new THREE.PointsMaterial({color:'#ffffff',size:2.2,sizeAttenuation:false,transparent:true,opacity:0,fog:false});scene.add(new THREE.Points(starG,starM));
const SKY={day:col('#bfe0f0'),gold:col('#f3c39c'),night:col('#141a3a')};
// labels (HTML, so they stay crisp)
const peakEls=peaks.map(p=>{const d=document.createElement('div');d.className='pk';d.innerHTML=`<b></b><small></small>`;d.querySelector('b').textContent=p.n;d.querySelector('small').textContent=p.e+' m';labels.appendChild(d);return d});
const zz=document.createElement('div');zz.className='zz';zz.textContent='z z z';labels.appendChild(zz);
const proj=new THREE.Vector3();
function place(el,v,dy=0){proj.copy(v).project(camera);const vis=proj.z<1&&Math.abs(proj.x)<1.1&&Math.abs(proj.y)<1.1;el.style.display=vis?'':'none';if(vis)el.style.transform=`translate(${(proj.x+1)/2*vw}px,${(1-proj.y)/2*vh+dy}px) translate(-50%,-100%)`}
function size(){vw=map.clientWidth;vh=map.clientHeight;renderer.setSize(vw,vh,false);camera.aspect=vw/vh;camera.updateProjectionMatrix();drawProf()}
const ro=new ResizeObserver(size);

// ---------- time & animation ----------
let t=T0,speed=1,playing=!RM,follow=true,last=0,fly=null;
function hikerPos(s,dNow,i){if(s.mode=='camp')return null;const d=Math.max(0,dNow-i*14),[p,ai]=posAtD(d);return{p,ai,g:gr[ai]}}
function frame(now){
  const dt=Math.min(0.1,(now-last)/1000||0);last=now;
  const s0=state(t);
  if(playing){const fast=s0.mode=='camp'?5:1;t+=dt*12*speed*fast;if(t>=T1){t=T1;playing=false;setPlay()}}
  const s=state(t),hp=s.mode=='camp'?s.c.p:posAt(s.i,s.f),dNow=s.mode=='camp'?dist[s.c.i]:dAt(s.i,s.f);
  const h=((t/60)%24+24)%24,[dk,warm]=sky(h),asleep=asleepAt(h);
  // walked ribbon grows as they go
  const n=s.mode=='camp'?s.c.i:s.i;walked.geometry.setDrawRange(0,Math.max(0,n)*6);casing.geometry.setDrawRange(0,Math.max(0,n)*6);
  // hikers
  const N=hikerCols.length,camping=s.mode=='camp';
  crewM.forEach((H,i)=>{const on=i<N&&!(camping&&asleep);H.outer.visible=on;if(!on)return;
    if(camping){const c=s.c,a=Math.PI*(0.55+(N>1?i/(N-1):0.5)*0.9),rr=12+N*3,cx0=c.p[0]-6,cy0=c.p[1]+4,mx=cx0+Math.cos(a)*rr,my=cy0+Math.sin(a)*rr;
      H.outer.position.copy(v3(mx,my,-0.5));H.outer.rotation.y=Math.atan2(cx0-mx,cy0-my);H.lean.rotation.x=0;H.legs.forEach(l=>l.rotation.x=-1.3);H.pole.visible=false;return}
    const q=hikerPos(s,dNow,i),[mx,my]=q.p,b=R[Math.min(q.ai+1,R.length-1)],a=R[q.ai],walk=s.mode=='walk'&&playing;
    const up=Math.max(0,Math.min(1,q.g/0.3)),dn=Math.max(0,Math.min(1,-q.g/0.3)),ph=t*1.3*(1-up*0.45)+i*1.7;
    H.outer.position.copy(v3(mx,my,walk?Math.abs(Math.sin(ph))*0.18:0));
    const yaw=Math.atan2(b[0]-a[0],b[1]-a[1]);H.outer.rotation.y+=((yaw-H.outer.rotation.y+Math.PI*3)%(Math.PI*2)-Math.PI)*Math.min(1,dt*8);
    H.lean.rotation.x=up*0.32-dn*0.2;H.legs.forEach((l,k)=>l.rotation.x=walk?Math.sin(ph+k*Math.PI)*(0.6-up*0.25):0);H.pole.visible=Math.abs(q.g)>0.12});
  // camp: tents pop up, stove burns while awake
  tents.forEach(tn=>tn.visible=false);stove.visible=false;
  for(const c of camps){if(t<c.s||t>=c.e)continue;const pop=Math.min(1,(t-c.s)/12,(c.e-t)/12),nt=Math.ceil(N/2);
    for(let k=0;k<nt;k++){const tn=tents[k],mx=c.p[0]+16+k*26,my=c.p[1]+(k%2?-12:2);tn.visible=pop>0.02;tn.position.copy(v3(mx,my));tn.scale.setScalar(Math.max(0.01,pop));tn.rotation.y=0.4;tn.userData.glow.intensity=dk*(asleep?0.5:0.15)}
    stove.visible=!asleep;stove.position.copy(v3(c.p[0]-6,c.p[1]+4));stove.userData.flame.scale.y=1.2+Math.sin(now/80)*0.25;stove.userData.light.intensity=dk*1.4}
  // sun arcs from north-east at dawn to north-west at dusk (midsummer Ireland)
  const df=Math.max(0,Math.min(1,(h-RISE)/(SET-RISE))),az=(50+df*260)*Math.PI/180,alt=Math.max(0.04,Math.sin(df*Math.PI))*1.05;
  sun.position.set(Math.sin(az)*Math.cos(alt)*800,Math.sin(alt)*800,-Math.cos(az)*Math.cos(alt)*800);sun.intensity=(1-dk)*0.95;
  sun.color.set('#fff1d6').lerp(col('#ffb27a'),warm*0.8);hemi.intensity=0.32+(1-dk)*0.38;moon.intensity=dk*0.35;
  fogc.copy(SKY.day).lerp(SKY.gold,warm*0.75).lerp(SKY.night,dk);scene.background=fogc;scene.fog.color.copy(fogc);starM.opacity=Math.max(0,dk-0.3)*1.3;
  // camera: follow keeps your orbit angle and glides with the hiker
  const lead=v3(...(s.mode=='camp'?s.c.p:hikerPos(s,dNow,0).p),1.5);
  if(fly){const k=Math.min(1,dt*2.2);camera.position.lerp(fly.pos,k);controls.target.lerp(fly.tgt,k);if(camera.position.distanceTo(fly.pos)<1)fly=null}
  else if(follow){const k=RM?1:Math.min(1,dt*3),d=lead.clone().sub(controls.target).multiplyScalar(k);controls.target.add(d);camera.position.add(d)}
  controls.update();renderer.render(scene,camera);
  peaks.forEach((p,i)=>place(peakEls[i],v3(p.x,p.y,1.5)));
  if(camping&&asleep){const tn=tents[0];place(zz,tn.position.clone().add(new THREE.Vector3(0,3.2,0)),-Math.sin(now/600)*4);zz.style.opacity=0.6+0.4*Math.sin(now/400)}else zz.style.display='none';
  side(s,dNow,h,now,dk,warm);
  // hud, clock
  const day=Math.floor(t/1440)+1,hh=Math.floor(h),mm=Math.floor((h-hh)*60),clock=`Day ${day} · ${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}`;
  if(clock!=frame.c){frame.c=clock;$('clock').textContent=clock;
    const near=peaks.reduce((b,p)=>{const d=Math.hypot(p.x-hp[0],p.y-hp[1]);return d<b[0]?[d,p]:b},[1e9,null])[1];
    const what={start:'Setting off from Curraheen',summit:'Taking a breather',end:'Back at Curraheen. What a night!',walk:gr[s.i]>0.22?'Scrambling up':gr[s.i]>0.06?'Climbing':gr[s.i]<-0.22?'Picking a way down':gr[s.i]<-0.06?'Heading down':'Strolling'}[s.mode]||(asleep?'Asleep in the tent':h<8?'Brewing up and packing the tent':'Wild camping up by Knockanaffrin');
    $('hud').innerHTML=`${what}${s.mode=='walk'?' near '+near.n:''}<small>${(dNow/1000).toFixed(1)} km · ${Math.round(elD(dNow)).toLocaleString()} m high · ↑ ${Math.round(gain[idxD(dNow)]).toLocaleString()} m climbed</small>`;
    $('scrub').value=Math.round((t-T0)/(T1-T0)*1000)}
  requestAnimationFrame(frame)}
