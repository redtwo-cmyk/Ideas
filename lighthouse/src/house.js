// Francis and Basil on the little screen: three rooms side by side on one 480 by 800 picture, as the real display would show them.
import * as THREE from 'three';
import {build} from './rooms.js';
import {makeLife,gaze} from './life.js';
import {makeGame} from './game.js';
import {makeDay,env} from './day.js';
import {loadFerry} from './boat.js';
import {pack} from './pack.js';
import {makeStill,STILL} from './still.js';
import {makeIndoors} from './indoors.js';
import {makePanes} from './panes.js';
import {LEN} from './day.js';
import {aimSun,sunAt,sun} from './sunlight.js';
import {loadMoves} from './moves.js';
import {realLamp,evenings,lampPanel,lampHost} from './lamp.js';
const $=s=>document.querySelector(s),{min,max,sin,cos,abs,PI,random,sqrt}=Math,cl=(x,a=0,b=1)=>min(b,max(a,x));
const W=480,H=800,RH=250,GAP=25;                                  // the display, a room on it, and the strip a printed floor covers
const ROOMS=[{f:2,y:0,n:'Study'},{f:1,y:RH+GAP,n:'Bedroom'},{f:0,y:2*(RH+GAP),n:'Kitchen'}],FRONT=[-.375,.927],DIST=16,VH=[2.38,2.42,2.24];   // how much of each room's height is shown
// the tower narrows as it climbs; this is the inside of its wall at a height
const wall=y=>{const z=max(0,y-2.75);return (2.78-.72*z/8.4+.3*Math.exp(-1.7*z)-.26)*.93;};
const FL=[3.17,5.8,8.4];
const prog=(()=>{let a=0,b=0;return (k,v)=>{if(k==='geo')a=v;else b=max(b,v);$('#bar i').style.width=Math.round(a*70+b*30)+'%';};})();
const geometry=()=>pack('rooms',v=>prog('geo',v));
// weather as the rooms feel it: it dims the windows, keeps him indoors and drums on the roof
function makeSky(g){const S={kind:'clear',storm:false,wetOut:false,rain:0,patter:0,gloom:0,haze:0,wind:.12,gust:.12,name:()=>S.kind,lamp:false};let z=9,next=6;
  S.set=k=>{S.kind=k;g.sky=k;};S.update=(dt,t,snd)=>{const s=S.kind==='storm'?1:0,m=(k,v,r)=>S[k]+=cl(v-S[k],-dt*r,dt*r);m('rain',s,.25);m('gloom',s*.95,.25);m('wind',s?.95:.14,.2);S.gust=S.wind*(.85+.15*sin(t*.7));S.patter=S.rain;S.storm=S.rain>.72;S.wetOut=S.rain>.2;S.lamp=S.gloom>.8;
    z+=dt;if(S.storm&&(next-=dt)<0){next=7+random()*9;z=0;snd.thunder(20+random()*60);}env.uG.value=S.gloom;env.uZ.value=z<.12?1:z<.2?.2:z<.3?.8:max(0,.8-(z-.3)*2.4)*(z<.7?1:0);};return S;}
let busy=false;THREE.DefaultLoadingManager.onStart=()=>{busy=true;};THREE.DefaultLoadingManager.onLoad=()=>{busy=false;};
export async function main(){
  const api={fps:0,ms:[0,0],sharp:1},lerp=(a,b)=>a+(b-a)*.05;
  const cv=$('#screen'),r=new THREE.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});const sharp=Math.min(screen.width,screen.height)>=700?[1.6,1.2,1]:[1];let lv=min(1,sharp.length-1),good=0,bad=0,top=0,topT=0;r.setPixelRatio(sharp[lv]);r.setSize(W,H,false);r.autoClear=false;
  const [meta,buf]=await geometry(),scene=new THREE.Scene(),[G,ready]=build(meta,buf,scene,v=>prog('tx',v));
  const cam=new THREE.PerspectiveCamera(10,W/RH,DIST-3.05,DIST+16),dir=new THREE.Vector3(FRONT[0],.115,FRONT[1]).normalize(),H4=new THREE.Matrix4(),PK=new THREE.Matrix4();
  // Look into room k. The leaning walls are squared up in the projection itself, so the picture meets the straight printed sides. pick: one pixel only
  const aim=(k,pick)=>{const v=VH[k],y=FL[k]+v/2-.13;cam.position.set(3.9,y,-2.1).addScaledVector(dir,DIST);cam.lookAt(3.9,y,-2.1);cam.updateMatrixWorld();cam.fov=2*Math.atan(v/2/DIST)*180/PI;cam.updateProjectionMatrix();
    const hw=v/2*W/RH,wb=wall(y-v/2)/hw,wt=wall(y+v/2)/hw,a=2/(wb+wt),b=(wt-wb)/(wt+wb);H4.set(a,0,0,0, 0,1,0,b, 0,0,1,0, 0,b,0,1);cam.projectionMatrix.premultiply(H4);
    if(pick){const nx=pick[0]/W*2-1,ny=1-pick[1]/RH*2;PK.set(W,0,0,-nx*W, 0,RH,0,-ny*RH, 0,0,1,0, 0,0,0,1);cam.projectionMatrix.premultiply(PK);}cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();};
  const day=makeDay({scene,meta,G}),snd={},game=makeGame(),g=game.g,sky=makeSky(g);game.snd=snd;game.sky=sky;game.touch=true;for(const k of['play','hold','step','thunder'])snd[k]=()=>{};let sayT=0;const say=(m,s=6)=>{$('#say').textContent=m;$('#say').classList.add('on');sayT=s;};
  const parts=await loadFerry(G),life=await makeLife({parts,env,game,scene,day,say,lamps:meta.lamps,renderer:r,sun:new THREE.Vector3(...meta.sun),G}),J=life.jobs,mv=await loadMoves(scene),indoors=makeIndoors({life,game,day,mv});await ready;await game.load(day);sky.set(g.sky==='storm'?'storm':'clear');J.phase=day.phase;day.onSkip=(a,b)=>game.skipped(a,b);
  const D={day:new THREE.Color('#8fc6ea'),dusk:new THREE.Color('#e58a5c'),night:new THREE.Color('#101c3c'),storm:new THREE.Color('#5c6b7a'),white:new THREE.Color('#dfe8ff'),c:new THREE.Color()};
  // ---------------------------------------------------------------- touch
  const rc=new THREE.Raycaster(),pt=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}),pm=new THREE.ShaderMaterial({side:THREE.DoubleSide,vertexShader:'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',fragmentShader:'varying vec3 w;void main(){gl_FragColor=vec4(w,1.);}'});
  const spot=(k,x,y)=>{const hide=[];scene.traverse(o=>{if(o.visible&&(o.isInstancedMesh||o.isSkinnedMesh||o.isLine||o.isSprite||o.isPoints||(o.material&&o.material.transparent))){o.visible=false;hide.push(o);}});aim(k,[x,y]);cam.layers.enable(STILL);scene.overrideMaterial=pm;r.setRenderTarget(pt);r.setClearColor(0,0);r.clear();r.render(scene,cam);const b0=new Uint16Array(4);r.readRenderTargetPixels(pt,0,0,1,1,b0);const b=[...b0].map(v=>THREE.DataUtils.fromHalfFloat(v));r.setRenderTarget(null);scene.overrideMaterial=null;cam.layers.disable(STILL);aim(k);hide.forEach(o=>o.visible=true);return b[3]>.5?new THREE.Vector3(b[0],b[1],b[2]):null;};
  const tap=(px,py)=>{const R=ROOMS.find(q=>py>=q.y&&py<q.y+RH);if(!R)return null;aim(R.f);const x=px,y=py-R.y;rc.setFromCamera(new THREE.Vector2(x/W*2-1,1-y/RH*2),cam);const w=life.poke(rc.ray);if(w)return w;const p=spot(R.f,x,y);if(!p)return null;const q=[3.9,-2.1],d=Math.hypot(p.x-q[0],p.z-q[1]);p.y=cl(p.y,FL[R.f]+.02,FL[R.f]+2.3);if(d>2.7)return null;return life.send(p,true)?p:null;};
  cv.addEventListener('pointerdown',e=>{const b=cv.getBoundingClientRect();tap((e.clientX-b.left)/b.width*W,(e.clientY-b.top)/b.height*H);$('#tip').classList.add('gone');});
  // ---------------------------------------------------------------- buttons
  const set=(q,t,on)=>{const e=$(q);if(t&&e.textContent!==t)e.textContent=t;if(on!==undefined)e.setAttribute('aria-pressed',on);};
  const orders={skip:()=>day.skip(),storm:()=>sky.set(sky.kind==='storm'?'clear':'storm'),
    lamp:()=>{if(day.due()){if(day.lit)say('The lamp stays lit until morning, for the ships');else J.request('lamp');}else day.dim=!day.lit;},
    note:o=>{const t=String(o.text||'').trim().slice(0,140);if(t)J.request('mail',t);},job:o=>{if(['cook','sleep','journal','read','feed','pet','fish','veg','makebed','dishes','sweep','water','scope','play','tea','ship','map','exercise','stoke','lamps'].includes(o.id)){if(o.id==='lamps'&&day.night<.1)say('He will light the lamps once it gets dark');else J.request(o.id);}},
    real:o=>J.request('beacon',!!o.on)};J.real=realLamp;let wasLit=day.lit;
  const face=()=>({doing:game.doing,phase:day.phase,storm:sky.kind==='storm',lit:day.lit,food:g.food,energy:g.energy,mood:g.mood,bfood:g.bfood,bmood:g.bmood,fish:g.fish,veg:g.veg,oil:Math.floor(g.oil),log:g.log.slice(-8).reverse().map(q=>({h:q.h,t:q.t}))});
  const only=o=>{document.body.classList.toggle('only',o);set('#only',o?'Show the lighthouse':'Just the screen',o);try{localStorage.setItem('francis-only',o?'1':'0');}catch{}};$('#only').onclick=()=>only(!document.body.classList.contains('only'));try{if(localStorage.getItem('francis-only')==='1')only(true);}catch{}
  document.body.addEventListener('pointerdown',e=>{if(e.target===document.body||e.target===document.documentElement)document.body.classList.toggle('peek');});
  // the printed lighthouse round it: night falls on it, and its lamp is the one Francis lights
  const root=document.documentElement.style,beams=[$('#b1'),$('#b2')],lx=240,ly=-212,put=(k,v)=>{if(put[k]!==v){put[k]=v;root.setProperty(k,v);}};
  const seen=(o,k)=>o.root.position.y>FL[k]-1.4&&o.root.position.y<FL[k]+2.6;let dimmed=false;const outside=()=>{if(document.body.classList.contains('only'))return;const n=day.night,w=day.warm,s=sky.gloom,l=env.uL.value;put('--n',(n*.92+s*.25*(1-n)).toFixed(2));put('--w',w.toFixed(2));put('--g',s.toFixed(2));put('--l',l.toFixed(2));put('--z',env.uZ.value.toFixed(1));
    if(l<.005&&dimmed)return;dimmed=l<.005;const a=env.uA.value,dark=max(n,s*.5,w*.3);beams.forEach((e,i)=>{const c=cos(a+i*PI),z=sin(a+i*PI),len=520*c,h=16+70*abs(c)+40*max(0,z);e.setAttribute('points',`${lx},${ly-9} ${lx+len},${ly-h} ${lx+len},${ly+h} ${lx},${ly+9}`);e.style.opacity=(l*dark*(.35+.5*abs(c))).toFixed(2);});put('--f',(l*max(0,Math.pow(max(0,sin(a)),24),Math.pow(max(0,-sin(a)),24))).toFixed(2));};
  // ---------------------------------------------------------------- one frame
  let t=0,last=performance.now(),acc=0,shown='',dawn=day.phase;
  const step=dt=>{t+=dt;sky.update(dt,t,snd);day.update(dt,t,H);day.low=g.oil<=0;day.oil=g.oil;env.uH.value=0;aimSun(day,sky,LEN);
    if(day.phase!==dawn){dawn=day.phase;if(dawn==='dawn'){g.oil=min(12,g.oil+3);}}
    aim(max(0,min(2,life.f.l-1)));life.update(dt,t,cam,true,1);life.F.root.visible=life.f.l>0;life.B.root.visible=life.b.l>0;
    if(sayT>0&&(sayT-=dt)<=0)$('#say').classList.remove('on');
    if(game.doing!==shown){shown=game.doing;$('#doing').textContent=shown;}outside();};
  // somewhere on this floor, or the next, where the sun is on the boards just now
  life.hooks.sunny=()=>{if(sun.moon||sun.k<.45)return null;const b=life.b,nav=life.nav,C=[];for(const l of[b.l,b.l,1,2,3]){if(l<1||l>3)continue;for(let i=0;i<90;i++){const a=random()*2*PI,q=sqrt(random())*1.75,x=3.9+q*cos(a),y=2.1+q*sin(a);if(!nav.ok(l,x,y))continue;const z=FL[l-1]+.10;let s=0;for(const[dx,dy]of[[0,0],[.2,0],[-.2,0],[0,.2],[0,-.2]])s+=sunAt(x+dx,z,-y+dy,l-1)*(nav.ok(l,x+dx,y-dy)?1:.3);if(s>3.3){const sx=(x-3.9)*.927-(y-2.1)*.375,bk=(x-3.9)*.375+(y-2.1)*.927;if(abs(sx)<1.6&&bk>-.95&&bk<1.1&&!(l===3&&(sx>.55||abs(sx-.35)<.3&&bk>-.5))&&!(l===2&&sx<.12)&&!(l===1&&sx>-.15&&sx<1.15&&bk>-.6))C.push([bk+random()*.4,l,x,y,random()<.5?'side':'curl']);}}if(C.length)break;}if(!C.length)return null;C.sort((a,b)=>a[0]-b[0]);const c=C[0];return [c[1],c[2],c[3],c[4],0];};
  const panes=await makePanes({scene,STILL}),still=makeStill({r,scene,cam,aim,G,ROOMS,W,RH,panes});if(G.X_open_glass)G.X_open_glass.layers.set(5);cv.addEventListener('webglcontextrestored',()=>{still.ready=false;restAt=0;});
  // a room with nobody in it is drawn every other picture and kept in between, which the eye cannot tell and the iPad certainly can
  const rest=ROOMS.map(()=>({t:null,at:-9})),cs=new THREE.Scene(),cc=new THREE.Camera(),cm=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,uniforms:{m:{value:null}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 v;uniform sampler2D m;void main(){gl_FragColor=vec4(texture2D(m,v).rgb,1.);}'});{const q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),cm);q.frustumCulled=false;cs.add(q);}let turn=0,restAt=0;
  scene.updateMatrixWorld=f=>{for(const c of scene.children)if(c.visible)c.updateMatrixWorld(f);};   // what is put away does not need placing
  scene.matrixWorldAutoUpdate=false;   // everything is put in its place once for each picture, not once for every room of it
  const draw=()=>{scene.updateMatrixWorld();if(!still.ready)still.make(r.getPixelRatio());const c=D.c.copy(D.day).lerp(D.storm,sky.gloom).lerp(D.dusk,day.warm*.8).lerp(D.night,day.night).lerp(D.white,env.uZ.value*.8);still.tick(t);r.setScissorTest(false);r.setViewport(0,0,W,H);r.setClearColor(0x000000,1);r.clear();r.setScissorTest(true);r.setClearColor(c,1);
    const who=[life.F,life.B],vis=who.map(o=>o.root.visible);const ratio=r.getPixelRatio();turn++;if(restAt!==ratio){restAt=ratio;for(const R of rest){if(R.t)R.t.dispose();R.t=null;R.at=-9;}}
    const quiet=ROOMS.map(q=>!who.some((o,i)=>vis[i]&&seen(o,q.f))&&!off.rest&&!off.who&&!off.bare&&env.uZ.value<.01),nq=quiet.filter(Boolean).length;let due=-1;quiet.forEach((k,i)=>{const R=rest[i];if(!k){R.at=-9;return;}if((nq>1||turn-R.at>1)&&(due<0||R.at<rest[due].at))due=i;});
    ROOMS.forEach((q,i)=>{const R=rest[i],hold=quiet[i],show=()=>{r.setViewport(0,H-q.y-RH,W,RH);r.setScissor(0,H-q.y-RH,W,RH);};
      if(!hold||i===due||R.at<0){aim(q.f);mv.room(q.f);life.room(1-env.uLm.value,q.f===0?env.uFi.value:0);let any=false;who.forEach((o,k)=>{o.root.visible=vis[k]&&seen(o,q.f);any=any||o.root.visible;});
        if(hold){if(!R.t){R.t=new THREE.WebGLRenderTarget(Math.round(W*ratio),Math.round(RH*ratio),{samples:4,generateMipmaps:false});R.t.isXRRenderTarget=true;R.t.texture.colorSpace=THREE.SRGBColorSpace;R.t.texture.internalFormat='RGBA8';}r.setRenderTarget(R.t);r.clear();R.at=turn;}else show();
        if(fur)fur.visible=!off.fur;still.lay(q.f,t,day.t/LEN[day.phase],any&&!off.flat);if(off.who)who.forEach(o=>o.root.visible=false);if(!off.bare)r.render(scene,cam);if(hold)r.setRenderTarget(null);}
      if(hold){show();cm.uniforms.m.value=R.t.texture;r.render(cs,cc);}});life.room(0,0);who.forEach((o,i)=>o.root.visible=vis[i]);r.setScissorTest(false);r.setViewport(0,0,W,H);};
  const fur=life.B.root.getObjectByName('fur');
  // a speed test: leave parts out in turn and see how quickly the pictures come
  const TESTS=[['Nothing drawn',{none:1}],['Rooms only',{bare:1,flat:1}],['Rooms and shadows',{bare:1}],['And the small things',{who:1}],['Without Basil’s fur',{fur:1}],['Every room every time',{rest:1}],['Everything',{}]];let off={},tt=null;
  api.test=done=>{let i=-1,n=0,s=0;const out=[];const next=()=>{if(++i>=TESTS.length){off={};tt=null;sayT=0;$('#say').classList.remove('on');done(out);return;}off=TESTS[i][1];n=0;s=performance.now();say('Speed test: '+(i+1)+' of '+TESTS.length,5);};next();tt=now=>{n++;const e=now-s;if(e>4000){out.push([TESTS[i][0],Math.round((n-m0)/(e-1000)*1000)]);next();m0=0;}else if(e<1000)m0=n;};let m0=0;};
  let fr=0,ft=0,warm=4;const loop=now=>{const gap=(now-last)/1000;acc+=min(.2,gap);last=now;if(tt)tt(now);else if(acc<1/31)return;const dt=min(acc,.06);fr++;ft+=acc;acc=0;if(ft>=2&&!tt){api.fps=Math.round(fr/ft);if(!$('#sheet').classList.contains('on'))api.clear=api.fps;const go=n=>{lv=n;r.setPixelRatio(sharp[lv]);still.ready=false;warm=1;good=0;};if(warm>0)warm--;else if(api.fps<24&&lv<sharp.length-1){good=0;if(++bad>2){bad=0;top=lv+1;topT=now;go(lv+1);}}else if(api.fps>27&&(lv>top||(lv>0&&now-topT>6e5))){bad=0;if(++good>2){top=min(top,lv-1);go(lv-1);}}else good=bad=0;fr=ft=0;}const t0=performance.now();if(off.none)return;game.clock(dt,day);try{step(dt);if(day.lit!==wasLit){wasLit=day.lit;if(evenings())realLamp(wasLit);}}catch(e){console.error(e);api.trips=(api.trips||0)+1;try{indoors.end();J.stop();}catch{}}const t1=performance.now();draw();const t2=performance.now();api.ms=[lerp(api.ms[0],t1-t0),lerp(api.ms[1],t2-t1)];api.sharp=sharp[lv];};
  addEventListener('visibilitychange',()=>{last=performance.now();if(document.hidden)game.save(day);});addEventListener('pagehide',()=>game.save(day));
  for(let i=0;i<80&&busy;i++)await new Promise(k=>setTimeout(k,100));   // the two of them are dressed before the curtain goes up
  step(.01);draw();$('#load').classList.add('gone');setTimeout(()=>$('#tip').classList.add('gone'),9000);r.setAnimationLoop(loop);day.onPhase=p=>{if(p==='night'||p==='dawn')day.dim=false;};api.order=o=>{if(orders[o.k])orders[o.k](o);};api.face=face;api.say=say;window.francis={order:api.order,say,face:()=>({...face(),host:lampHost()})};lampPanel(on=>orders.real({on}),say);window.__h={setOff:o=>{off=o;},gaze,sun,sunAt,spot,still:k=>still.of(k),ROOMS,indoors,api,aim,life,day,game,sky,step,draw,tap,r,scene,env,cam,G,stop:()=>r.setAnimationLoop(null)};
  return api;
}
