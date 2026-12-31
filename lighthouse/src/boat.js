// The supply boat: when it comes, how it rides the swell, and swinging the cargo ashore.
import * as THREE from 'three';
import {pack} from './pack.js';
const {sin,cos,abs,min,max,PI,random,hypot}=Math,cl=(x,a=0,b=1)=>min(b,max(a,x)),ss=t=>{t=cl(t);return t*t*(3-2*t);},rg=(a,b,x)=>ss((x-a)/(b-a)),lerp=(a,b,t)=>a+(b-a)*t;
export const JT=[-2.9,-8],JD=[-.2873,-.9578],SD=[.9578,-.2873],O=[JT[0]-JD[0]*.9,JT[1]-JD[1]*.9],P=(u,v)=>[O[0]+JD[0]*u+SD[0]*v,O[1]+JD[1]*u+SD[1]*v]; // u along the jetty, v across it
export const FULL=12;
export async function loadFerry(G){
  const [meta,buf]=await pack('ferry-pack'),tl=new THREE.TextureLoader(),tx=n=>new Promise((y,n2)=>{const t=tl.load(n,()=>y(t),undefined,n2);t.anisotropy=8;});
  const [a,b]=await Promise.all([tx('ferry.jpg'),tx('n_ferry.jpg')]),m=G.baked(a,b,b,'boat'),out={};
  for(const k in meta){const d=meta[k],g=new THREE.BufferGeometry(),q=new Uint16Array(buf,...d.p),p=new Float32Array(q.length);for(let i=0;i<p.length;i++)p[i]=d.lo[i%3]+q[i]/65535*(d.hi[i%3]-d.lo[i%3]);
    g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('uv',new THREE.BufferAttribute(new Uint16Array(buf,...d.u),2,true));g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf,...d.i),1));out[k]=()=>{const o=new THREE.Mesh(g,m);o.layers.enable(1);return o;};}
  return out;
}
// the same waves the sea shader draws
export const swell=(x,z,t,am=1)=>{const w=(kx,kz,p,a)=>(1-abs(sin(x*kx+z*kz+p)))*a;return am*(w(-.30,.42,t*.55,.16)+w(-.62,.38,t*.8+1.3,.09)+w(-.25,1.05,t*1.05+.6*sin(x*.3),.055)+w(-1.5,1.1,t*1.4,.03)-.13);};
export function makeBoat({scene,G,parts,g,day,snd,say,env}){
  const U=9.62,V0=-.27,FAR=100,X=.35,HOOK=1.95,IN=30,OUT=42,TR=7,TV=14; // turning circle, and how far past the jetty it starts to turn
  const home=s=>{const a=TV-V0,b=PI*TR;if(s<a)return [U,V0+s,0];if(s<a+b){const q=(s-a)/TR;return [U+TR*(1-cos(q)),TV+TR*sin(q),q];}return [U+2*TR,TV-(s-a-b),PI];},WAY=TV-V0+PI*TR+TV+FAR;let head=0,arc=0; // berth, mast ahead of or behind the middle, boom length, seconds in and out
  const root=new THREE.Group(),hull=parts.hull(),boom=parts.boom(),yaw=Math.atan2(SD[1],SD[0]);root.add(hull,boom);root.visible=false;scene.add(root);const mast=[-X*SD[0],-X*SD[1]];boom.position.set(mast[0],0,-mast[1]);
  // dark boards under the deck, so no sea shows between the planks
  {const g0=hull.geometry,p0=g0.attributes.position,u0=g0.attributes.uv,dir=new THREE.Vector3(cos(yaw),0,-sin(yaw)),v=new THREE.Vector3();let bi=0,bd=9;for(let i=0;i<p0.count;i++){v.fromBufferAttribute(p0,i);const e=abs(v.y-.575)*20+hypot(v.x-dir.x*.9,v.z-dir.z*.9);if(e<bd){bd=e;bi=i;}}
    const n=36,y=.555,p=[],u=[],ix=[];for(let i=0;i<=n;i++){const t=-1+2*i/n,full=t>0?1-t**2.7:1-.2*(-t)**3,rise=.95+.5*max(0,t)**2.2+.1*max(0,-t)**2,d=(y+.45)/(rise+.45),q=.62+.38*min(1,d*1.5)**.7,w=max(0,1.1*full*(t<.3?q:q*(1-(t-.3)*.42*(1-d)))-.03),x=t*3.05+.28*max(0,t)**2*d;for(const s of[-1,1]){p.push(dir.x*x+dir.z*s*w,y,dir.z*x-dir.x*s*w);u.push(u0.getX(bi),u0.getY(bi));}if(i<n)ix.push(2*i,2*i+1,2*i+2,2*i+1,2*i+3,2*i+2);}
    for(const s of[-1,1])for(let i=0;i<=n;i++){const t=-1+2*i/n,w=1.1*(t>0?1-t**2.7:1-.2*(-t)**3),y1=.95+.5*max(0,t)**2.2+.1*max(0,-t)**2,x=t*3.05+.28*max(0,t)**2;for(const e of[.10,0]){const q=max(0,w-e)*s;p.push(dir.x*x+dir.z*q,y1-.004,dir.z*x-dir.x*q);u.push(u0.getX(bi),u0.getY(bi));}if(i<n){const k=p.length/3-2;ix.push(k,k+1,k+2,k+1,k+3,k+2);}}   // and under the rail
    for(const s of[-1,1])for(let i=0;i<=n;i++){const t=-1+2*i/n,rise=.95+.5*max(0,t)**2.2+.1*max(0,-t)**2,full=t>0?1-t**2.7:1-.2*(-t)**3;for(const d of[(.55+.45)/(rise+.45),.63]){const q=.62+.38*min(1,d*1.5)**.7,w=max(0,1.1*full*(t<.3?q:q*(1-(t-.3)*.42*(1-d)))-.045)*s,x=t*3.05+.28*max(0,t)**2*d,y1=-.45+(rise+.45)*d;p.push(dir.x*x+dir.z*w,y1,dir.z*x-dir.x*w);u.push(u0.getX(bi),u0.getY(bi));}if(i<n){const k=p.length/3-2;ix.push(k,k+1,k+2,k+1,k+3,k+2);}}   // and up the sides to the lining
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));g.setIndex(ix);const lid=new THREE.Mesh(g,hull.material);lid.layers.enable(1);hull.add(lid);}
  const oil=parts.oil(),timber=parts.timber(),load=new THREE.Group();oil.position.y=.27;load.add(oil,timber);load.visible=false;scene.add(load);
  const lm=new THREE.MeshBasicMaterial({color:'#5d4a30'}),rope=new THREE.Mesh(new THREE.CylinderGeometry(.011,.011,1,6),lm),hook=new THREE.Mesh(new THREE.TorusGeometry(.055,.014,8,18),new THREE.MeshBasicMaterial({color:'#2e3036'})),sl=[0,1,2,3].map(()=>new THREE.Mesh(new THREE.CylinderGeometry(.007,.007,1,5),lm));for(const m of[rope,hook,...sl]){m.visible=false;scene.add(m);}
  const LAND=P(U-HOOK*sin(1.48),V0-X+HOOK*cos(1.48)),DECK=1.575,B={state:'off',v:-FAR,T:0,LAND,DECK,stand:P(6.95,-.08),oil:null,U};
  const a3=new THREE.Vector3(),b3=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),span=(m,a,b)=>{m.position.copy(a).lerp(b,.5);m.scale.y=max(.01,a.distanceTo(b));m.quaternion.setFromUnitVectors(up,b3.copy(b).sub(a).normalize());};
  let smoke=0,tilt=0,roll=0;B.puff=null;
  B.near=()=>B.state!=='off';B.busy=()=>B.state==='dock'&&B.landed;
  B.call=()=>{if(B.state!=='off')return;B.state='in';B.T=0;B.landed=false;B.ready=false;snd.play('horn',null,{v:.55});say('The supply boat is coming in',7);};
  B.due=()=>day.phase==='day'&&g.day>=g.boat&&!g.goods;
  B.go=()=>{B.state='out';B.T=0;B.path=home(0);snd.play('horn',root.position,{v:.8});};
  B.update=(dt,t,sky)=>{
    if(B.state==='off'){if(B.due()&&day.t>14&&day.t<165&&!B.hold()&&sky.haze<.4&&sky.kind!=='storm'&&sky.gloom<.85)B.call();if(B.state==='off'){env.uB.value.w=0;return;}}
    B.T+=dt;let sp=0;
    if(B.state==='in'){const u=cl(B.T/IN),e=1-Math.pow(1-u,1.9);B.v=lerp(-FAR,V0,e);sp=1-e;if(u===1){B.state='dock';B.T=0;B.swing=0;snd.play('thud',root.position);}}
    else if(B.state==='out'){const u=cl(B.T/OUT),e=Math.pow(u,1.9);B.path=home(WAY*e);B.v=B.path[1];sp=min(1,.12+u*1.3);if(u===1)B.state='off';}
    else{if(!B.landed&&(B.ready||B.T>55))B.swing+=dt;if(B.landed&&B.T>B.landed+4.5)B.go();}
    root.visible=B.state!=='off';const way=B.state==='out'?B.path:[U,B.v,0],c=P(way[0],B.v),x=c[0],z=-c[1],w=(k,s)=>swell(x+SD[0]*k-SD[1]*0-JD[0]*s,z-SD[1]*k+JD[1]*s,t);const f=w(2.2,0),a=w(-2.2,0),l=w(0,.9),r=w(0,-.9),q=min(1,dt*3);
    tilt+=((f-a)/4.4*1.1-tilt)*q;roll+=((l-r)/1.8*.7-roll)*q;const lift=B.v<-90||B.v>90?-2.5*rg(90,100,abs(B.v)):0;root.position.set(x,.02+(f+a+l+r)/4*.8+lift,z);
    hull.position.set(0,0,0);root.rotation.set(0,0,0);root.quaternion.setFromAxisAngle(a3.set(SD[0],0,-SD[1]),roll+.02*sin(t*1.3)).multiply(new THREE.Quaternion().setFromAxisAngle(b3.set(-JD[0],0,JD[1]),tilt+.045*sp+.012*sin(t*.9)));head=way[2];{const m=head>.02&&head<PI-.02?1:0;arc+=(m-arc)*min(1,dt*(m?2.5:.8));}root.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(up,-head));{const h=cos(head),k=sin(head);env.uBd.value.set(SD[0]*h+SD[1]*k,-SD[1]*h+SD[0]*k);}
    env.uB.value.set(x,z,sp*(1-.9*arc),lift<0?1+lift/2.5:1);
    // cargo: up off the deck, round, and down on to the jetty
    const s=B.state==='dock'?B.swing:0,turn=rg(2.6,6.2,s)*(1-rg(12.2,15,s)),done=B.landed;boom.rotation.y=1.48*turn;root.updateMatrixWorld(true);
    const tip=a3.set(cos(yaw)*1.60,3.10,-sin(yaw)*1.60).applyMatrix4(boom.matrixWorld).clone(),onDeck=root.position.y+.62;
    const has=B.state==='in'||B.state==='dock'&&!done;let bottom=onDeck;if(s>0)bottom=s<2.8?lerp(onDeck,2.05,rg(.5,2.6,s)):lerp(2.05,DECK,rg(6.4,9,s));
    if(has){load.visible=true;const k=rg(6.4,8.6,s);load.position.set(lerp(tip.x,LAND[0],k),bottom,lerp(tip.z,-LAND[1],k));if(s>2.6&&s<9){load.position.x+=.05*sin(t*2.1)*(1-k);load.position.z+=.05*cos(t*1.8)*(1-k);}load.rotation.set(0,1.48*turn,0);if(s<=.5){load.position.set(tip.x,bottom,tip.z);load.quaternion.premultiply(root.quaternion);}
      if(s>10){B.landed=B.T;g.goods=3;g.boat=g.day+2;g.late=0;load.visible=false;snd.play('thud',load.position);B.onland&&B.onland();}}
    const low=B.landed?lerp(DECK+.95,2.5,rg(0,2,B.T-B.landed)):s>0?bottom+.98:2.5,show=B.state!=='off';hook.position.set(tip.x,min(low,tip.y-.15),tip.z);if(has&&s>6.4)hook.position.x=load.position.x,hook.position.z=load.position.z;rope.visible=hook.visible=show;span(rope,tip,hook.position);
    sl.forEach((m,i)=>{m.visible=has&&s>.4;if(m.visible){load.updateMatrixWorld(true);span(m,hook.position,a3.set((i&1?.34:-.34)*cos(yaw)+(i&2?.16:-.16)*sin(yaw),.27,-(i&1?.34:-.34)*sin(yaw)+(i&2?.16:-.16)*cos(yaw)).applyMatrix4(load.matrixWorld));}});
    if(s>0&&!done&&(s<2.6||s>2.6&&s<6.2))snd.hold('reel',.35,root.position);snd.hold('chug',(.35+.65*sp)*(abs(B.v)>85?.2:1),root.position);
    smoke-=dt;if(smoke<0&&B.puff){smoke=.34-.16*sp;const o=new THREE.Vector3(-1.5*SD[0],3.02,1.5*SD[1]).applyMatrix4(root.matrixWorld);B.puff('puff',o,new THREE.Vector3(.25+.3*sky.wind+(random()-.5)*.1,.55,-.08),2.2,.26,3.4,0,.42);}
  };
  B.pos=root.position;B.load=load;return B;
}
