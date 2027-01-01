// Life indoors: what Francis does about the house, and what Basil gets up to, most of all when nobody is watching.
import * as THREE from 'three';
import {SLOW} from './game.js';
import {LEN} from './day.js';
const {sin,cos,abs,min,max,PI,hypot,atan2,random}=Math,cl=(x,a=0,b=1)=>min(b,max(a,x)),pick=a=>a[Math.floor(random()*a.length)];
export function makeIndoors({life,game,day}){
  const g=game.g,J=life.jobs,A=J.api,{V,at,act,reach,hand,L,R,Lf,F,f,B,b,tell,puff,steam,nav,desk,bed,head,rg,ss,lerp,W,K0,K1,K2,mat,M,add,grp,Cy,Sp,To,scene,lit,uF,strM,can,GEST}=A,{go,follow,hooks}=life,K=[0,K0,K1,K2],Q=J.JOBS;
  const heart=(p,s=.14)=>puff('heart',p,V(0,.26,0),1.6,s,1.4,0,1),overHead=()=>F.head.localToWorld(V(0,.24,0)),snowy=mat('#ffffff',{roughness:.9}),cream=mat('#efe6d2',{roughness:.95}),wool=mat('#c8322a',{roughness:.95}),yarn=mat('#e25a48',{roughness:.95}),grey=mat('#8d8378',{roughness:.95}),pink=mat('#e7a09a'),suds=mat('#dff3fb',{roughness:.4}),glassM=new THREE.MeshBasicMaterial({color:'#cfeaf2',transparent:true,opacity:.34,depthWrite:false,toneMapped:false});
  const fwd=(y=f.yaw)=>V(sin(y),0,cos(y)),keep=()=>grp(),
    // many little pieces drawn as one, to be kind to an old iPad
    fuse=(p,but=()=>false)=>{const c=p.children.filter(m=>!but(m));const q=A.bake(g=>{for(const m of c)g.add(m);});add(p,q,A.paint);return p;};   // things that stay put even while he is out
  // -------------------------------------------------------------- the bed: a sheet, and a blanket that starts in a heap
  const bc=bed(0,-.36),ba=bed(0,1),b0=bed(0,0),bedYaw=head(b0[0]-ba[0],b0[1]-ba[1]),sheet=keep(),quilt=keep();for(const o of[sheet,quilt]){o.position.copy(W(bc[0],K1+.575,bc[1]));o.rotation.y=bedYaw;}
  add(sheet,new THREE.PlaneGeometry(1.03,1.24).rotateX(-PI/2),cream,0,.030,0);
  const NX=14,NZ=16,qp=new Float32Array(NX*NZ*18),qc=new Float32Array(NX*NZ*18),qg=new THREE.BufferGeometry();{const C=['#c23b2e','#f0e2c4','#2f6d8e','#e2a73c','#4c8a45','#f0e2c4'].map(c=>new THREE.Color(c)),O=[0,3,1,4,2,5,1,2,5,0,3,4,4,1,2,3,0,1,5,0,4,1,2,3,3,2,1,0,4,5,2,4,3,5,1,0];let n=0;for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const c=C[O[Math.floor(i/NX*6)+6*Math.floor(j/NZ*6)]];for(let k=0;k<6;k++){qc.set([c.r,c.g,c.b],n);n+=3;}}}
  qg.setAttribute('position',new THREE.BufferAttribute(qp,3));qg.setAttribute('color',new THREE.BufferAttribute(qc,3));add(quilt,qg,mat('#ffffff',{vertexColors:true,roughness:.95}));
  // m: 1 is how he left it, 0 is made. u runs across the bed, v from the pillow to the foot
  const cloth=(u,v,m)=>{const e=abs(u*2-1),len=lerp(1.26,.62,m),x=(u-.5)*(1.08-.10*m)+m*.07*sin(v*6+1),z=.62-(1-v)*len+m*.10*sin(u*4.2+.6)*(1-v),y=.045+m*(.075*abs(sin(v*8+u*2.6))+.05*sin(u*9+v*5)**2+.05*(1-v)*sin(u*PI))-(e>.93?.05*(e-.93)/.07:0);return [x,y,z];};
  let qm=-1;const lay=m=>{if(abs(m-qm)<.004)return;qm=m;let n=0;for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const P=[cloth(i/NX,j/NZ,m),cloth((i+1)/NX,j/NZ,m),cloth((i+1)/NX,(j+1)/NZ,m),cloth(i/NX,(j+1)/NZ,m)];for(const k of[0,3,1,1,3,2]){qp.set(P[k],n);n+=3;}}qg.attributes.position.needsUpdate=true;qg.computeVertexNormals();};
  let mess=1;const edge=(u,o=V())=>{const c=cloth(u,0,mess);return quilt.localToWorld(o.set(c[0],c[1]+.03,c[2]));};
  Q.makebed=function*(u){if(!g.bed){if(u)A.say('The bed is already made');return;}tell('Francis is making the bed');J.carry=null;mess=1;const s=nav.near(2,...bed(.92,-.42));yield at(2,...s,bed(0,-.35));
    yield act(5.2,{on:T=>{const n=T<1?0:Math.floor((T-1)/1.3),u=((T-1)%1.3)/1.3;mess=T<1?1:cl(1-(n+ss(cl((u-.25)/.5)))*.32);},pose:(k,t,T)=>{const u=T<1?0:((T-1)%1.3)/1.3,z=sin(PI*cl((u-.2)/.6));F.torso.rotation.x+=(.72-.22*z)*k;F.head.rotation.x-=.18*k;F.down+=.05*k;},hands:k=>{reach(R,edge(.72),k,.8);reach(Lf,edge(.96),k,.8);}});
    yield act(3.4,{on:T=>{mess=.04*(1-cl(T/2.6));},pose:(k,t)=>{F.torso.rotation.x+=.70*k;F.torso.rotation.y+=.22*k*sin(t*3);F.down+=.05*k;},hands:(k,t)=>{for(const i of[0,1]){const c=cloth(.62+.20*i+.10*sin(t*3),.45+.18*sin(t*3+i),0);reach(i,quilt.localToWorld(V(c[0],c[1]+.03,c[2])),k,.8);}},done:()=>{g.bed=0;g.bmade=(g.bmade||0)+1;}});
    yield act(2.6,{pose:(k,t)=>GEST.hips(F,k,t)});game.lift('makebed',.09);};
  // -------------------------------------------------------------- after dinner: the plate and mug to the dresser, washed, dried and put away
  const tb=[J.stool[0],J.stool[1]],PL=(()=>{const o=nav.at(.62,70),a=nav.ad+70*PI/180+2.7;return [o[0]+.32*cos(a),o[1]+.32*sin(a)];})();
  const plateOf=(p,dirty)=>{add(p,new THREE.LatheGeometry([[0,.004],[.075,.004],[.108,.018],[.112,.024],[.078,.012],[0,.012]].map(q=>new THREE.Vector2(...q)),22),snowy);if(dirty){for(let i=0;i<6;i++)add(p,Sp(.010+.004*(i%3),6,5),M.gold,.05*cos(i*2.3),.016,.05*sin(i*2.3),0,0,0,[1,.5,1]);add(p,Cy(.005,.005,.15,6),M.steel,.03,.026,0,PI/2,0,.5);}return p;},mugOf=p=>{add(p,Cy(.038,.034,.082,16),M.red,0,.041,0);add(p,Cy(.031,.031,.004,14),M.dark,0,.080,0);add(p,To(.024,.007,PI),M.red,.040,.042,0,0,0,-PI/2);return p;};
  const dirty=keep();{const a=plateOf(new THREE.Group(),true),c=mugOf(new THREE.Group());a.position.set(0,.02,0);c.position.set(.15,.0,.10);dirty.add(a,c);fuse(dirty);}dirty.position.copy(W(PL[0],K0+.815,PL[1]));
  const stack=A.prop(),stackP=plateOf(new THREE.Group(),true),stackM=mugOf(new THREE.Group());stackM.position.set(.0,.028,0);stack.add(stackP,stackM);fuse(stack);
  const clean=A.prop();plateOf(clean,false);fuse(clean);const rag=add(A.prop(),new THREE.BoxGeometry(.10,.03,.08),yarn).parent,tub=A.prop();add(tub,Cy(.17,.135,.11,22,true),M.blue,0,.055,0);add(tub,Cy(.155,.155,.004,20),suds,0,.082,0);for(let i=0;i<9;i++)add(tub,Sp(.022+.010*(i%3),8,6),snowy,.10*cos(i*2.4)*(.5+.06*i),.092,.10*sin(i*2.4)*(.5+.06*i));fuse(tub);
  const TUB=[5.80,1.84],TH=K0+.835;let washing=0,packed=false;
  Q.dishes=function*(u){if(!g.dishes){if(u)A.say('Dinner is already packed away');return;}tell('Francis is packing away dinner');J.carry=null;packed=false;yield at(1,...nav.near(1,...tb),PL);
    yield act(1.7,{pose:k=>{F.torso.rotation.x+=.34*k;},on:T=>{if(T>.8)packed=true;},hands:(k,t,dt,T)=>{const p=dirty.position.clone();if(T>.8){const c=L(0,.44,.27);stack.position.copy(p).lerp(c,ss((T-.8)/.7));stack.rotation.set(0,f.yaw,0);stack.visible=true;reach(R,stack.position.clone().add(L(.055,0,0).sub(F.root.position)),k);reach(Lf,stack.position.clone().add(L(-.055,0,0).sub(F.root.position)),k);}else{reach(R,p,k);reach(Lf,p,k);}}});
    J.tray=stack;const c=nav.near(1,5.36,1.78);yield at(1,...c,TUB);tell('Francis is washing up');J.tray=null;washing=1;
    yield act(12,{prop:rag,pose:(k,t)=>{F.torso.rotation.x+=.26*k;F.head.rotation.x+=.16*k;},hands:(k,t,dt,T)=>{tub.visible=true;const o=W(TUB[0],TH+.10,TUB[1]),s=T*5;const p=o.clone().add(V(0,.05+.02*sin(T*2),0)).addScaledVector(fwd(),-.02);clean.visible=true;clean.position.copy(p);clean.rotation.set(-.9,f.yaw,0);reach(Lf,p.clone().add(L(-.06,0,0).sub(F.root.position)),k);const h=p.clone().add(L(.028*cos(s),.018*sin(s)+.01,-.02).sub(F.root.position));reach(R,h,k);rag.position.copy(hand(R));rag.rotation.set(.4,f.yaw,s*.2);if(random()<dt*7)puff('puff',o.clone().add(V((random()-.5)*.2,.05,(random()-.5)*.2)),V((random()-.5)*.08,.16+random()*.12,(random()-.5)*.08),1.4,.045,1.2,0,.8);}});
    tell('Francis is putting the plate away');const up=W(6.02,K0+1.40,1.42);
    yield act(2.6,{pose:(k,t,T)=>{F.head.rotation.x-=.22*k*rg(.3,1.1,T);},hands:(k,t,dt,T)=>{tub.visible=true;const h=L(.06,.50,.22).lerp(up.clone().addScaledVector(fwd(),-.20),rg(.2,1.2,T)*(1-rg(1.7,2.4,T)));reach(R,h,k);if(T<1.5){clean.visible=true;clean.position.copy(hand(R));clean.rotation.set(-1.2,f.yaw,0);}},done:()=>{g.dishes=0;}});washing=0;game.lift('dishes',.08);};
  // -------------------------------------------------------------- sweeping, room by room. Each room gathers its own fluff
  const broom=A.prop();add(broom,Cy(.012,.012,1.10,8),M.wood,0,.62,0);add(broom,Cy(.020,.055,.10,10),M.red,0,.145,0,0,0,0,[1.5,1,.7]);add(broom,Cy(.058,.105,.15,14),M.straw,0,.055,0,0,0,0,[1.35,1,.55]);fuse(broom);const broomAt=V(0,-99,0);
  const SPOT={1:[[3.50,2.72],[3.05,1.75],[4.45,2.75]],2:[[3.45,2.20],[2.95,1.65],[4.35,3.05]],3:[[3.55,2.10],[2.90,2.05],[4.15,2.75]]},fluffM=mat('#a79c8c',{roughness:1}),bits=[1,2,3].map(l=>{const all=add(keep(),A.bake(G=>{for(let i=0;i<9;i++){const o=new THREE.Group(),s=SPOT[l][i%3],a=i*2.1,r=.16+.05*i,p=nav.near(l,s[0]+r*cos(a),s[1]+r*sin(a));for(let k=0;k<3;k++)add(o,Sp(.017+.006*((i+k)%3),6,5),fluffM,.022*cos(k*2.1+i),.012,.022*sin(k*2.1+i),0,0,0,[1.2,.6,1]);o.position.copy(W(p[0],nav.height(l,...p)+.004,p[1]));G.add(o);}}),A.paint);all.parent.visible=true;all.layers.disable(1);all.each=all.geometry.attributes.position.count/9;return all;});
  Q.sweep=function*(u){J.carry=null;const name=['','kitchen','bedroom','study'],todo=[3,2,1].filter(l=>g['dust'+l]>.12);if(!todo.length){if(u)A.say('The floors are already spotless');return;}
    tell(todo.length>1?'Francis is sweeping the house, top to bottom':'Francis is sweeping the '+name[todo[0]]);
    for(const l of todo){const d0=g['dust'+l];for(let i=0;i<3;i++){const s=nav.near(l,...SPOT[l][i]),c=[nav.tw[0]-.9,nav.tw[1]-1.6];yield at(l,...s,i===1?[s[0]+.6,s[1]-.9]:c);J.tray=null;tell('Francis is sweeping the '+name[l]);
        yield act(6.4,{prop:broom,sweep:l,on:T=>{g['dust'+l]=max(0,d0*(1-(i+min(1,T/5.8))/3));},pose:(k,t)=>{const q=sin(t*3.1);F.torso.rotation.x+=.20*k;F.torso.rotation.y+=.30*q*k;F.head.rotation.x+=.20*k;F.head.rotation.y-=.12*q*k;},
          hands:(k,t,dt)=>{const q=sin(t*3.1),lo=L(.05+.20*q,0,.36);lo.y=nav.height(f.l,f.x,f.y)+.01+.05*max(0,-cos(t*3.1));const hi=L(.02-.05*q,.66,.13),dir=hi.clone().sub(lo).normalize();broom.position.copy(lo);broom.quaternion.setFromUnitVectors(V(0,1,0),dir);broomAt.copy(lo);reach(R,lo.clone().addScaledVector(dir,.98),k,.9);reach(Lf,lo.clone().addScaledVector(dir,.66),k,.9);if(cos(t*3.1)>.3&&random()<dt*9)puff('puff',lo.clone().add(V((random()-.5)*.12,.03,(random()-.5)*.12)),V((random()-.5)*.3,.10+random()*.10,(random()-.5)*.3),.9,.07,2.2,0,.26);},done:()=>{J.tray=broom;}});}}
    J.tray=null;
    game.lift('sweep',.09);};
  // -------------------------------------------------------------- the two plants
  const POTS=[{l:1,p:[5.76,.84],h:K0+.42,k:'dry1',n:'kitchen plant'},{l:3,p:[3.59,.55],h:K2+.42,k:'dry3',n:'study plant'}];
  Q.water=function*(u){J.carry=null;const o=POTS.filter(q=>u||g[q.k]>.12).sort((x,y)=>abs(x.l-f.l)-abs(y.l-f.l));for(const q of o){tell('Francis is watering the '+q.n);const s=nav.near(q.l,lerp(q.p[0],nav.tw[0],.34),lerp(q.p[1],nav.tw[1],.34));yield at(q.l,...s,q.p);
      J.tray=null;yield act(8.2,{prop:can,pose:k=>{F.torso.rotation.x+=.24*k;F.head.rotation.x+=.20*k;},hands:(k,t,dt,T)=>{const w=.05*sin(t*1.4);reach(R,L(.09+w,.52,.21),k);reach(Lf,L(-.03+w,.47,.21),k*.9);can.position.copy(hand(R));can.rotation.set(.12+.62*rg(.7,1.4,T)*(1-rg(7.0,7.8,T)),f.yaw+w,0);can.updateMatrixWorld(true);if(T>1.2&&T<7.2){const p=can.localToWorld(V(0,-.03,.36));for(let i=0;i<2;i++)if(random()<dt*24){const d=W(q.p[0],q.h,q.p[1]).sub(p);puff('drop',p.clone(),V(d.x*2+(random()-.5)*.1,-.1,d.z*2+(random()-.5)*.1),.42,.030,.8,4.5,.9);}}},done:()=>{g[q.k]=0;J.tray=can;}});}J.tray=null;
    game.lift('water',.07);};
  // -------------------------------------------------------------- the telescope: ships by day, stars by night
  const EYEX=-.0246,EYEGAP=-.035;J.nudge=V();
  const EYE=V(4.47,K2+1.03,-1.19),TEL=V(4.73,K2+1.303,-.25).sub(EYE).normalize();
  Q.scope=function*(){const dark=day.phase==='night'||day.phase==='dusk';tell(dark?'Francis is looking at the stars':'Francis is looking out to sea');J.carry=null;const s=nav.near(3,EYE.x-TEL.x*.42,-(EYE.z-TEL.z*.42)),yaw=atan2(TEL.x,TEL.z);yield at(3,...s,[EYE.x,-EYE.z]);let saw=false;
    const pit=Math.asin(TEL.y),near=new THREE.Vector3(),want=V(),off=V(),TOT=30,peek=T=>{let u=0;for(const s of[11,21])u=max(u,rg(s,s+.9,T)*(1-rg(s+3,s+3.9,T)));return u;};
    yield act(TOT,{face:yaw,scope:1,pose:(k,t,T)=>{const up=peek(T),d=k*(1-up);F.torso.rotation.x=lerp(F.torso.rotation.x,.30,d);F.torso.rotation.y=lerp(F.torso.rotation.y,0,d);F.torso.rotation.z=lerp(F.torso.rotation.z,0,d);F.head.rotation.x=lerp(F.head.rotation.x,-.30-pit,d);F.head.rotation.y=lerp(F.head.rotation.y,0,d);F.head.rotation.z=lerp(F.head.rotation.z,0,d);if(up>0)F.head.rotation.x-=.05*up*k;},
      hands:(k,t,dt,T)=>{const up=peek(T),z=k*(1-up);if(up<.02&&k>.98){F.root.updateMatrixWorld(true);want.copy(EYE).addScaledVector(TEL,EYEGAP);F.head.localToWorld(near.set(EYEX,.089,.118));off.add(want.sub(near).multiplyScalar(min(1,dt*6)));}J.nudge.copy(off).multiplyScalar(z);
        reach(R,EYE.clone().addScaledVector(TEL,.36).add(V(0,-.075,0)),z,1.1);reach(Lf,L(-.15,.335,.19),z,1.2);if(up>.02)reach(R,F.head.localToWorld(V(.05,-.02,.16)),k*up,.9);if(up>.9&&!saw){saw=true;heart(overHead(),.11);}}});
    if(random()<.5)game.note(pick(dark?['Counted eleven shooting stars, or one very quick one.','Saturn was out tonight. Basil was not impressed.','The Milky Way, end to end. Forgot to go to bed.']:['A whale, well out past the point. Told Basil. He wanted to know if it was a fish.','Three sails on the horizon this morning.','Dolphins, a whole family of them, going north.','A seal on the far rocks, doing nothing at all. I admire that.']),1);g.star=dark?g.day:g.star;game.lift('scope',.10);};
  // -------------------------------------------------------------- a feather on a string
  const wand=A.prop(),feather=A.prop(),fAt=V(0,-99,0),fv=V();add(wand,Cy(.009,.015,.62,7),M.wood,0,0,.27,PI/2);for(const [x,c,s]of[[-.45,yarn,1],[.45,M.gold,.95],[0,snowy,1.15]])add(feather,Sp(.075,10,8),c,.10*x,-.085,0,0,0,x,[.34,1.2*s,.20]);add(feather,Sp(.020,8,6),M.red,0,-.005,0);fuse(feather);fuse(wand);
  const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(24),3));const string=new THREE.Line(sg,new THREE.LineBasicMaterial({color:'#f3efe2',toneMapped:false}));string.frustumCulled=false;string.visible=false;scene.add(string);J.props.push(string);
  const FLOOR={1:{f:[3.75,2.75],b:[3.10,2.15]},2:{f:[3.60,2.35],b:[2.95,1.85]},3:{f:[3.80,2.35],b:[3.05,1.95]}};let playing=false;
  Q.play=function*(){const l=cl(b.q.st!==undefined?b.q.st+1:b.l,1,3),q=FLOOR[l],fp=nav.near(l,...q.f),bp=nav.near(l,...q.b);tell('Francis is playing with Basil');J.carry=null;yield at(l,...fp,bp);playing=true;start('feather',{l,bp});
    yield act(26,{prop:wand,pose:(k,t)=>{F.torso.rotation.x+=.16*k;F.head.rotation.x+=.22*k;F.torso.rotation.y+=.10*k*sin(t*1.9);},hands:(k,t,dt,T)=>{const h=L(.10+.05*sin(t*1.9),.60+.05*sin(t*2.7),.22);reach(R,h,k,.9);reach(Lf,L(-.13,.42,.10),k*.8);wand.position.copy(hand(R));wand.rotation.set(-.32-.12*sin(t*2.7),f.yaw+.35*sin(t*1.9),0);wand.updateMatrixWorld(true);const tip=wand.localToWorld(V(0,0,.57)),y0=K[l],low=y0+.34+.24*(.5+.5*sin(t*1.35)),want=V(tip.x+.10*sin(t*3.3),low,tip.z+.10*cos(t*2.9));if(fAt.y<-50)fAt.copy(want);fv.addScaledVector(want.sub(fAt),dt*38).multiplyScalar(Math.exp(-dt*4.2));fAt.addScaledVector(fv,dt);
        feather.visible=string.visible=k>.35;feather.position.copy(fAt);feather.rotation.set(fv.z*.25,t*1.4,-fv.x*.25);const P=sg.attributes.position;for(let i=0;i<8;i++){const u=i/7;P.setXYZ(i,lerp(tip.x,fAt.x,u),lerp(tip.y,fAt.y,u)-.05*4*u*(1-u),lerp(tip.z,fAt.z,u));}P.needsUpdate=true;},done:()=>{playing=false;fAt.y=-99;g.bmood=min(1,g.bmood+.3);}});
    game.lift('play',.13);b.hold=0;if(b.l===f.l&&b.q.st===undefined)yield*Q.pet();};
  J.stops.push(()=>{playing=false;fAt.y=-99;washing=0;packed=false;J.tray=null;});
  // -------------------------------------------------------------- small pleasures
  const mug=fuse(mugOf(A.prop()));
  Q.tea=function*(){tell('Francis is putting the kettle on');J.carry=null;const st=J.stoveAt,kt=V(5.63,K0+1.06,-3.06);yield at(1,...nav.near(1,5.28,2.86),[5.63,3.06]);yield act(4.2,{pose:k=>{F.torso.rotation.x+=.10*k;F.head.rotation.x+=.10*k;},hands:(k,t,dt,T)=>{reach(R,kt.clone().add(V(0,.05,0)),k*(1-rg(3.2,3.8,T)));steam(kt.clone().add(V(0,.12,0)),dt,.12);const h=L(-.09,.47,.25);reach(Lf,h,k);if(T>.6){mug.visible=true;mug.position.copy(hand(Lf)).add(V(0,-.03,0));mug.rotation.set(0,f.yaw+PI,0);}}});J.tray=mug;
    const q=J.stool;yield at(1,...nav.near(1,...q),PL);tell('Francis is having a cup of tea');J.tray=null;yield act(32.2,{seat:{x:q[0],y:q[1],h:.535,yaw:head(PL[0]-q[0],PL[1]-q[1])},prop:mug,pose:(k,t,T)=>{const z=sip(T);F.torso.rotation.x+=.05*k;F.head.rotation.x+=(.05-.20*z)*k;F.head.rotation.y+=.25*k*sin(t*.4)*(1-z);},hands:(k,t,dt,T)=>{const z=sip(T),h=L(.05,.49,.24).lerp(F.head.localToWorld(V(.045,-.01,.17)),z);reach(R,h,k);reach(Lf,L(-.04,.47,.24).lerp(h,z*.6),k*.9);mug.position.copy(h).add(V(0,-.045,0));mug.rotation.set(-.55*z,f.yaw,0);if(z<.3)steam(mug.position.clone().add(V(0,.11,0)),dt,.3);},done:()=>{g.energy=min(1,g.energy+.05);}});game.lift('tea',.09);};
  const sip=T=>{const u=(T%4.6)/4.6;return rg(.45,.60,u)*(1-rg(.78,.93,u));};
  Q.exercise=function*(){tell('Francis is doing his morning exercises');J.carry=null;const s=nav.near(2,3.35,2.10);yield at(2,...s,[s[0]-.375,s[1]-.927]);
    const P1=10.5,P2=20,P3=31,wv=(T,w)=>.5-.5*cos(T*w);
    yield act(P3,{exercise:1,pose:(k,t,T)=>{const a=1-rg(P1-.5,P1+.3,T),b2=rg(P1-.3,P1+.5,T)*(1-rg(P2-.5,P2+.3,T)),c=rg(P2-.3,P2+.5,T);
        if(a>0){const z=wv(T,2*PI/3.5);for(const A2 of F.arms)GEST.up(A2,k*a,.22+2.62*z,.06,.08);F.down+=.035*(1-z)*k*a;F.head.rotation.x-=.16*z*k*a;}
        if(b2>0){const z=wv(T-P1,2*PI/3.2);F.down+=.135*z*k*b2;F.torso.rotation.x+=.26*z*k*b2;}
        if(c>0){const q=sin((T-P2)*2*PI/5.4),z=abs(q)**.7*Math.sign(q);F.torso.rotation.z+=.36*z*k*c;F.head.rotation.z+=.10*z*k*c;for(const A2 of F.arms){const up=ss(cl(-z*A2.s*1.5)),hip=k*c;const e=.25+2.55*up;GEST.up(A2,hip*up,e,.04,.16);const h=hip*(1-up);A2.sh.rotation.set(lerp(A2.sh.rotation.x,.35,h),lerp(A2.sh.rotation.y,0,h),lerp(A2.sh.rotation.z,A2.s*.75,h));A2.el.rotation.set(lerp(A2.el.rotation.x,-.5,h),lerp(A2.el.rotation.y,0,h),lerp(A2.el.rotation.z,-A2.s*1.35,h));}}},
      hands:(k,t,dt,T)=>{const b2=rg(P1-.3,P1+.5,T)*(1-rg(P2-.5,P2+.3,T));if(b2>0)for(const i of[0,1])reach(i,L((i?1:-1)*.13,.56,.32),k*b2,.4);}});
    yield act(1.8,{pose:(k,t)=>GEST.hips(F,k,t)});g.gym=g.day;game.lift('exercise',.08);};
  Q.map=function*(){tell('Francis is studying the old map');J.carry=null;const c=V(4.82,K2+1.37,-3.71),s=nav.near(3,4.55,3.10);yield at(3,...s,[4.82,3.71]);yield act(19,{pose:(k,t)=>{F.head.rotation.x-=.12*k;F.head.rotation.y+=.14*k*sin(t*.7);},hands:(k,t,dt,T)=>{const u=.5-.5*cos(T*.8),x=fwd(f.yaw+PI/2);reach(R,c.clone().addScaledVector(x,-(.26-.52*u)).add(V(0,-.16+.24*u,0)).addScaledVector(fwd(),-.10),k,.8);if(T>5)reach(Lf,F.head.localToWorld(V(-.02,-.05,.12)),k*rg(5,5.8,T)*(1-rg(17,18,T)),.9);}});game.lift('map',.06);};
  // a ship in a bottle, a little more of it each time he sits down
  const shipOf=p=>{const o=[];const j=(...a)=>{const m=add(p,...a);o.push(m);return m;};add(p,Cy(.050,.050,.17,18),glassM,0,.055,0,0,0,PI/2);add(p,Cy(.018,.030,.05,14),glassM,.110,.055,0,0,0,-PI/2);add(p,Cy(.017,.017,.022,10),M.wood,.140,.055,0,0,0,PI/2);add(p,new THREE.BoxGeometry(.012,.02,.09),M.dark,-.05,.0,0);add(p,new THREE.BoxGeometry(.012,.02,.09),M.dark,.05,.0,0);
    j(new THREE.BoxGeometry(.10,.018,.026),M.dark,0,.030,0);j(Cy(.0022,.0022,.062,5),M.wood,-.018,.068,0);j(Cy(.0022,.0022,.052,5),M.wood,.022,.063,0);j(new THREE.BoxGeometry(.030,.030,.003),snowy,-.018,.074,.006);j(new THREE.BoxGeometry(.026,.026,.003),snowy,.022,.068,.006);j(new THREE.BoxGeometry(.016,.010,.002),M.red,-.012,.101,0);return n=>o.forEach((m,i)=>m.visible=i<n);};
  const bottle=A.prop(),grow=shipOf(bottle);bottle.scale.setScalar(1.45);const shelf=keep();shipOf(shelf)(9);fuse(shelf,m=>m.material===glassM);shelf.position.copy(W(3.24,K0+.565,4.22));shelf.rotation.y=-.38;shelf.scale.setScalar(1.7);const pin=A.prop();add(pin,Cy(.0035,.0035,.15,5),M.steel,0,0,.05,PI/2);
  Q.ship=function*(){tell('Francis is building a ship in a bottle');J.carry=null;const c=J.stool;yield at(1,...nav.near(1,...c),PL);yield act(38,{seat:{x:c[0],y:c[1],h:.535,yaw:head(PL[0]-c[0],PL[1]-c[1])},prop:bottle,pose:(k,t)=>{F.torso.rotation.x+=.22*k;F.head.rotation.x+=.30*k;F.head.rotation.z+=.05*k*sin(t*.8);},hands:(k,t)=>{grow(Math.floor(g.ship*6+.5));const h=L(-.015,.565,.27);bottle.position.copy(h);bottle.rotation.set(0,f.yaw+.15*sin(t*.5),.04*sin(t*.9));reach(Lf,h.clone().add(L(-.05,.01,0).sub(F.root.position)),k);const n=h.clone().add(L(.115+.012*sin(t*3.1),.035+.008*sin(t*4.3),0).sub(F.root.position)),w=n.clone().add(L(.06,.02,-.03).sub(F.root.position));reach(R,w,k,.9);pin.visible=true;pin.position.copy(w);pin.lookAt(n);},done:()=>{g.ship+=1/6;if(g.ship>.99){g.ship=0;g.ships++;heart(overHead(),.17);game.note(g.ships===1?'Finished the ship in the bottle. She is called the Basil.':'Another ship finished and bottled. That makes '+g.ships+'.',1);}}});game.lift('ship',.10);};

  // -------------------------------------------------------------- odd jobs outside. Nobody sees them, but the house is Basil's while they last
  const ERR=[['Francis is out checking the jetty','Went over the jetty ropes. All sound.'],['Francis is out cleaning the lamp glass','Cleaned the salt off the lamp glass.'],['Francis is hanging out the washing','Washing out on the line. A good drying wind.'],['Francis is out oiling the front gate','Oiled the gate. It had been complaining.'],['Francis is out looking over the boat','Gave the rowing boat a once-over.']];
  Q.errand=function*(){const e=ERR[(g.day+(g.errs||0))%ERR.length];tell('Francis is popping outside');J.carry=null;const o=nav.door.out;yield at(0,...o,[o[0]*2-nav.tw[0],o[1]*2-nav.tw[1]]);J.away=true;tell(e[0]);yield act(30+random()*12,{});J.away=false;g.errs=(g.errs||0)+1;game.note(e[1]);game.lift('errand',.06);tell('Francis is back indoors');yield at(1,...nav.near(1,3.75,2.1),[nav.tw[0],nav.tw[1]]);};
  // what makes sense when: each thing leads to the next, and things in the same room are done together. `if` says whether it still needs doing
  const garden=()=>!(game.sky&&game.sky.wetOut),low=()=>g.fish+g.veg<8,DO={makebed:()=>g.bed,exercise:()=>g.gym!==g.day,cook:()=>game.stock()&&g.food<.80,dishes:()=>g.dishes,feed:()=>g.bfood<.72&&g.fish>0&&!g.bowl,sweep:()=>max(g.dust1,g.dust2,g.dust3)>.30,water:()=>max(g.dry1,g.dry3)>.28,out:()=>garden()&&low(),errand:()=>garden(),journal:()=>g.jDay!==g.day,scope2:()=>g.star!==g.day},
    table=['tea','ship'],study=['map','scope','read'],
    DAY=()=>{const odd=g.day%2;return ['makebed','exercise','cook','dishes','feed','sweep','water','out',...(odd?table:study),'play','errand','feed',...(odd?study:table),'out','pet','errand'];},
    EVE=['cook','dishes','feed','journal','scope2','play','sleep'];
  let plan=null,part='',at0=0;const partOf=()=>day.phase==='dusk'||day.phase==='night'?'eve':'day';
  const make=()=>{part=partOf();plan=part==='day'?DAY():EVE.slice();at0=g.day;
    // picking up part way through the day: the early things are behind him, unless they still want doing
    const u=day.phase==='day'?day.t/LEN.day:0;if(u>.2){const n=Math.floor((u-.12)*plan.length);plan=plan.filter((id,i)=>i>=n||['makebed','dishes','sweep','water','feed'].includes(id));}};
  J.finished=(id,user)=>{if(!plan)return;if(id==='scope'&&part==='eve')id='scope2';const i=plan.indexOf(id);if(i>=0&&(i<3||!user))plan.splice(i,1);};
  J.choose=()=>{if(!plan||part!==partOf()||(part==='day'&&at0!==g.day))make();const ph=day.phase,night=ph==='night';
    // some things will not wait
    const fair=!night&&!(game.sky&&game.sky.storm),jar=()=>{if(g.jar!==g.day){g.jar=g.day;game.note('Opened a jar from the back of the pantry. Glad I put it by.');}};
    if(g.food<.30&&game.stock())return 'cook';if(game.stock()<2&&g.food<.55&&fair)return 'out';
    // and if he cannot get out, there is always something at the back of the pantry, for both of them
    if(g.food<.30){jar();g.veg++;return 'cook';}if(g.bfood<.28&&!g.bowl){if(!g.fish){jar();g.fish++;}return 'feed';}if(g.oil<1.6&&g.fish>=5&&!night)return 'press';if(g.dishes&&!night)return 'dishes';if(g.bed&&part==='day')return 'makebed';if(g.energy<.14&&part==='day')return 'nap';
    if(night&&day.t>LEN.night*.48)return J.slept?'read':'sleep';
    while(plan.length){const id=plan[0];if(id==='scope2'&&!night)break;if(!DO[id]||DO[id]())return id==='scope2'?'scope':id==='sleep'&&J.slept?'read':id;plan.shift();}
    // nothing that has to be done: a bit of time to himself
    return part==='eve'?pick(['pet','read','potter']):pick(['potter','pet','read','tea','map','scope','play'].filter(k=>k!==last1));};
  let blow=0,oilDay=0;J.afters.push(dt=>{const s=game.sky;if(s&&s.kind==='storm'){blow+=dt;if(blow>300){blow=0;s.set('clear');}}else blow=0;if(oilDay!==g.day){oilDay=g.day;g.oil=max(g.oil,4);}});
  let last1='';{const s=J.finished;J.finished=(id,u)=>{last1=id;s(id,u);};}
  J.plan=()=>plan&&plan.slice();
  // ============================================================== Basil's own business. Each act is a list of steps: run somewhere, or do something for a while
  // speeds and times below are written for a kitten; LAZY makes a grown cat of him. Leaps keep nearly their own time, or he would float
  const LAZY=.60,to=(l,x,y,v=1.4,o)=>({to:nav.near(l,x,y),l,v:v*(v>2?.56:LAZY)+(v>2?0:.05),fast:v>1.8,...o}),doing=(d,p,o)=>({d:d>.9?d*1.6:d*1.15,p,...o}),hop=(x,y,h,d=.5,l)=>({hop:[x,y,h],d:d*1.15,l}),down=(l,x,y,d=.52)=>{const n=nav.near(l,x,y);return {hop:[n[0],n[1],0],d,l};};
  const look=(p,T,turn=true)=>{const dx=p.x-b.x,dz=p.z+b.y,ds=hypot(dx,dz),e=turnTo(atan2(dx,dz),turn);T.look=cl(e,-.8,.8);T.headX=cl(-Math.atan2(p.y-(b.base+b.ny)-.33,max(.22,ds))*.85,-.75,.45);return ds;},turnTo=(y,turn=true)=>{let e=(y-b.yaw)%(2*PI);if(e>PI)e-=2*PI;if(e<-PI)e+=2*PI;if(turn&&abs(e)>.12)b.yaw+=cl(e*min(1,dtNow*7),-dtNow*3.2,dtNow*3.2);return e;};let dtNow=0;
  // his toys
  const ball=keep();add(ball,Sp(.085,14,10),wool);for(let i=0;i<6;i++)add(ball,To(.083,.0065),yarn,0,0,0,i*.55,i*1.1,i*.4);fuse(ball);ball.scale.setScalar(1.3);
  const moth=keep(),wings=[-1,1].map(s=>{const w=new THREE.Group();const q=new THREE.Shape();q.moveTo(0,0);q.bezierCurveTo(.02,.09,.12,.10,.11,.02);q.bezierCurveTo(.12,-.02,.06,-.10,0,-.02);const m=add(w,new THREE.ShapeGeometry(q,5),mat('#f2a63a',{side:THREE.DoubleSide,roughness:.8}),0,0,0,-PI/2,0,0,[s,1,1]);add(w,new THREE.CircleGeometry(.018,10),snowy,s*.075,.002,-.035,-PI/2);moth.add(w);return w;});moth.scale.setScalar(1.6);add(moth,Sp(.012,8,6),M.dark,0,0,0,0,0,0,[1,1,4]);
  const mouse=keep();{add(mouse,Sp(.045,12,9),grey,0,.040,0,0,0,0,[.85,.85,1.35]);add(mouse,Sp(.028,10,8),grey,0,.050,.062,0,0,0,[.9,.9,1.2]);for(const s of[-1,1]){add(mouse,Sp(.017,8,6),pink,s*.022,.078,.050,0,0,0,[1,1,.4]);add(mouse,Sp(.005,6,5),M.iron,s*.015,.056,.112);}add(mouse,Sp(.006,6,5),pink,0,.050,.098);const tl=new THREE.CatmullRomCurve3([V(0,.03,-.05),V(.02,.018,-.10),V(-.01,.012,-.15),V(.015,.015,-.20)]);add(mouse,new THREE.TubeGeometry(tl,10,.0045,5),pink);fuse(mouse);mouse.scale.setScalar(1.6);}
  const snack=A.fish1(keep());let toyT=0;
  const SPOTS={1:[[3.05,1.80],[3.55,2.75],[4.45,2.75],[3.35,2.15]],2:[[2.85,1.80],[3.55,2.25],[4.40,3.05],[3.35,1.60]],3:[[2.95,2.10],[3.75,2.45],[4.15,2.95],[3.30,1.45]]};
  const lvl=()=>cl(b.l,1,3),P3=(l,p,h=0)=>W(p[0],nav.height(l,...p)+h,p[1]);
  const roll={a:V(),b:V(),t:1,d:.8};const kick=(l,p,d=.85)=>{roll.a.copy(ball.position);roll.b.copy(P3(l,nav.near(l,...p),.112));roll.t=0;roll.d=d;};
  const ACT={
    // stalk it, pounce, chase it round the room, then wrestle it
    *wool(){const l=lvl(),s=SPOTS[l],k=Math.floor(random()*2),q=[s[k],s[(k+2)%4],s[(k+1)%4],s[(k+3)%4]].map(p=>nav.near(l,...p));ball.position.copy(P3(l,q[0],.112));ball.visible=true;roll.t=1;roll.b.copy(ball.position);const c=[lerp(q[0][0],q[1][0],.55),lerp(q[0][1],q[1][1],.55)];yield to(l,...c,1.0);
      yield doing(2.4,(T,u)=>{look(ball.position,T);T.crouch=1;T.loaf=.55;T.tailUp=.1;T.headX=.05;b.wiggle=u>.6;});
      for(let i=0;i<4;i++){const n=q[(i+1)%4];yield to(l,...near(ball.position,.24),2.3);yield doing(.32,(T,u)=>{look(ball.position,T);T.bat=1;T.crouch=.4;b.ny=.16*sin(PI*u);},{end:()=>kick(l,n)});yield doing(.45,T=>{look(ball.position,T);T.crouch=.6;});}
      yield to(l,...near(ball.position,.20),2.0);yield doing(.5,T=>{turnTo(.7);T.crouch=.6;});yield doing(6.5,(T,u)=>{T.side=1;T.bat=1;T.tailUp=0;const h=V(sin(b.yaw)*.24,.10,cos(b.yaw)*.24).add(B.root.position);ball.position.lerp(h,.2);ball.rotation.x+=dtNow*3*sin(toyT*6);});},
    // something with wings, always just out of reach
    *moth(){const l=lvl(),s=SPOTS[l],m=nav.near(l,...s[0]),n=nav.near(l,...s[1]);moth.visible=true;fly.l=l;fly.c=P3(l,m,.95);fly.out=0;moth.position.copy(fly.c).add(V(0,.6,0));yield to(l,...near(fly.c,.3),1.3);
      for(let i=0;i<3;i++){yield doing(1.9,T=>{look(moth.position,T);T.sit=1;T.tailUp=.4;T.bat=i?1:0;});yield doing(.62,(T,u)=>{look(moth.position,T);T.bat=1;T.stretch=.3;b.ny=.42*sin(PI*u);},{end:()=>{fly.c=P3(l,i%2?m:n,.80+.1*i);}});yield doing(.5,T=>{look(moth.position,T);T.crouch=.8;});yield to(l,...near(fly.c,.28),2.1);}
      yield doing(3.2,(T,u)=>{fly.out=1;look(moth.position,T,false);T.sit=1;T.headX=max(-.75,T.headX);});yield doing(2.8,T=>{T.sit=1;T.groom=1;});},
    // the mouse from behind the barrels. It has never once been caught
    *mouse(){const l=1,h1=[3.95,4.05],h2=[5.35,1.05],m=[[3.60,3.05],[3.35,2.35],[4.10,2.95]].map(p=>nav.near(1,...p));yield to(1,...m[1],1.3);mouse.visible=true;run.path([h1,m[0]],1.1);yield doing(1.5,T=>{T.sit=1;T.look=.7*sin(toyT*1.3);});yield doing(1.7,T=>{look(mouse.position,T);T.crouch=1;T.loaf=.5;T.tailUp=.1;b.wiggle=1;});
      run.path([m[0],m[2],[4.55,2.85],nav.near(1,5.2,2.6),nav.near(1,...h2),h2],2.5);yield to(1,...m[2],2.4);yield to(1,5.0,2.6,2.6);yield to(1,...h2,2.6);yield doing(4,T=>{look(W(h2[0]+.3,K0+.05,h2[1]-.1),T);T.crouch=1;T.tailUp=.2;b.wiggle=1;});
      run.path([h1,m[0],m[1]],1.2);yield doing(3,T=>{T.crouch=1;T.tailUp=.2;T.look=.2*sin(toyT*2);});run.path([m[1],m[0],h1],2.3);yield doing(1.3,T=>{look(mouse.position,T);T.sit=1;});yield to(1,...m[0],2.5);yield doing(2.5,T=>{look(W(h1[0],K0+.1,h1[1]),T);T.sit=1;T.bat=1;});yield doing(3,T=>{T.sit=1;T.groom=1;});},
    // the fish are hanging right there
    *fish(){const bar=[3.64,3.93,.575],n=nav.near(1,3.55,3.35),e=nav.near(1,3.45,2.75),take=g.fish>3&&g.pinch!==g.day;yield to(1,...n,1.2);yield doing(1.6,T=>{look(strM,T);T.sit=1;});yield hop(...bar,.5,1);yield doing(3.8,(T,u)=>{look(strM,T);T.sit=1;T.bat=u>.2?1:0;T.headX=-.6;});
      if(take){yield doing(.5,(T,u)=>{look(strM,T);T.bat=1;b.ny=bar[2]+.22*sin(PI*u);},{end:()=>{if(g.fish>0){g.fish--;g.pinch=g.day;snack.visible=true;mouthful=true;}}});yield down(1,...n);yield to(1,...e,2.2);yield doing(.7,T=>{T.sit=.4;turnTo(.95);});mouthful=false;snack.position.copy(W(b.x+sin(b.yaw)*.30,K0+.04,b.y-cos(b.yaw)*.30));snack.rotation.set(PI/2,b.yaw,0);
        yield doing(6,T=>{T.crouch=.5;T.headX=.72+.08*sin(toyT*7);T.tailUp=.4;},{end:()=>{snack.visible=false;g.bfood=min(1,g.bfood+.35);g.bmood=min(1,g.bmood+.1);game.note('One fish short in the kitchen. Basil says he knows nothing about it.',1);heart(B.root.position.clone().add(V(0,.5,0)));}});}else{yield doing(1.5,T=>{T.sit=1;T.look=.5*sin(toyT);});yield down(1,...n);}
      yield doing(4,T=>{T.sit=1;T.groom=1;});},
    // five minutes of madness on the stairs
    *zoom(){const a=nav.near(1,3.35,2.15),c=nav.near(3,3.75,2.45),m=nav.near(2,3.55,2.25),s=b.l>=3;yield doing(1.1,T=>{T.crouch=1;T.tailUp=.9;b.wiggle=1;});yield to(s?1:3,...(s?a:c),3.2);yield doing(.5,T=>{T.crouch=1;T.tailUp=.9;});yield to(2,...m,3.2);yield to(s?3:1,...(s?c:a),3.2);yield doing(3,T=>{T.side=1;T.tailUp=0;});yield doing(1.8,T=>{T.stretch=1;T.tailUp=.9;});},
    // every seat in the house, tried in turn
    *seat(){const o=pick([[1,3.77,.85,.565,'loaf',3.35,1.45],[2,3.04,2.43,.560,'sit',3.10,1.95],[3,4.70,2.03,.540,'curl',4.25,2.25],[2,...bed(.10,-.45),.605,'curl',4.05,1.80]].filter(q=>!(J.sk>.02||J.lk>.02||J.job&&['makebed','sleep','ship','journal','read'].includes(J.job.id))||q[2]===2.43||q[1]===3.77)),n=nav.near(o[0],o[5],o[6]);yield to(o[0],...n,1.2);yield doing(1.1,T=>{look(W(o[1],K[o[0]]+o[3]+.2,o[2]),T);T.crouch=.7;});yield hop(o[1],o[2],o[3],.5,o[0]);yield doing(2,T=>{T.sit=1;T.look=.6*sin(toyT*.9);});yield doing(1.6,T=>{turnTo(-.38);T.stretch=.5;T.tailUp=.8;});yield doing(11,T=>{if(o[4]!=='curl')turnTo(-.38);T[o[4]]=1;T.tailUp=.05;T.look=o[4]==='curl'?0:.5*sin(toyT*.5);});yield down(o[0],...n);yield doing(1.7,T=>{T.stretch=1;T.tailUp=.9;});},
    // waiting for him
    *door(){yield to(1,3.42,2.02,1.2);yield doing(7,T=>{turnTo(-.38);T.look=.25*sin(toyT*.7);T.sit=1;T.tailUp=.3;});},
    // with Francis on the other end of the string
    *feather({l,bp}){yield to(l,...bp,1.8);const mid=()=>fAt.y>-50?fAt:F.root.position;for(let i=0;i<40&&playing;i++){yield doing(1.6+random()*2,T=>{look(mid(),T);T.sit=1;T.bat=1;T.tailUp=.4;});yield doing(.55,(T,u)=>{look(mid(),T);T.bat=1;T.stretch=.25;b.ny=.34*sin(PI*u);if(u>.45&&u<.55&&fAt.y>-50)fv.add(V((random()-.5)*2.4,.8,(random()-.5)*2.4));});}},
    // a broom is only a very big toy
    *broom({l}){for(let i=0;i<12;i++){if(!(J.cmd&&J.cmd.sweep===l))return;const n=nav.near(l,...near(broomAt,.42));if(hypot(n[0]-b.x,n[1]-b.y)>.30)yield to(l,...n,1.7);yield doing(2.6,T=>{look(broomAt,T);T.crouch=1;T.tailUp=.15;b.wiggle=T0>2.8;});yield doing(.5,(T,u)=>{look(broomAt,T);T.bat=1;b.ny=.14*sin(PI*u);});}},
    *copy(){yield to(2,2.85,1.80,1.3);for(let i=0;i<14;i++){if(i&&!(J.cmd&&J.cmd.exercise))return;yield doing(1.5,T=>{turnTo(.6);T.stretch=1;T.tailUp=.9;});yield doing(.9,T=>{T.sit=1;});}},
  };
  const near=(p,d)=>{const x=b.x-p.x,y=b.y+p.z,r=max(.01,hypot(x,y));return nav.near(lvl(),p.x+x/r*d,-p.z+y/r*d);};
  // the mouse keeps to a line of its own, and the butterfly wanders about a point
  const run={P:null,s:0,v:1,path(P,v){run.P=P.map(p=>V(p[0],K0+.012,-p[1]));run.v=v*.58;run.s=0;mouse.position.copy(run.P[0]);}},fly={l:1,c:V(),out:0};let mouthful=false,cur=null,step=null,T0=0,went=false,hx=null;
  const end=()=>{cur=step=null;const left=J.away;b.show=null;b.fix=undefined;b.wiggle=0;mouthful=false;for(const o of[ball,moth,mouse,snack])o.visible=false;mouse.rotation.z=0;if(b.q.st===undefined&&!b.q.door){b.R=null;b.v=0;b.q={l:b.l,h:b.h};}b.mode='idle';b.tm=left?2+random()*3:14+random()*16;};
  const adv=()=>{if(step&&step.end)step.end();const n=cur.next();if(n.done){end();return false;}step=n.value;T0=0;went=false;return true;};
  const show=(dt,t,T)=>{dtNow=dt;b.wiggle=0;b.mode='idle';b.tm=2;b.nap=null;b.lure=null;T0+=dt;if(!step&&!adv())return 0;
    if(step.to){if(!went){went=true;b.fix=undefined;b.ny=0;if(!go(b,step.l,...step.to)){adv();return 0;}}const fast=step.fast;T.tailUp=fast?.9:.7;T.crouch=fast?.25:0;const done=follow(b,dt,step.v,fast?9:6);if(done||T0>34)adv();return 1;}
    if(step.hop){if(!went){went=true;hx=[b.x,b.y,b.ny];b.fix=nav.F[(step.l||b.l)-1]+.012;}const u=cl(T0/step.d),[x,y,h]=step.hop;b.x=lerp(hx[0],x,u);b.y=lerp(hx[1],y,u);b.ny=lerp(hx[2],h,ss(u))+.20*sin(PI*u);turnTo(atan2(x-hx[0],-(y-hx[1])));T.stretch=.5;T.tailUp=.6;if(u>=1){b.ny=h;if(!h)b.fix=undefined;adv();}return 0;}
    step.p(T,cl(T0/step.d),T0);if(T0>=step.d)adv();return 0;};
  show.end=end;
  const start=(id,o)=>{if(cur)end();b.nap=null;b.lure=null;if(b.q.st===undefined&&!b.q.door){b.R=null;b.v=0;}cur=ACT[id](o||{});step=null;b.show=show;J.basil=id;};
  // which act next. He does not repeat himself, and he saves the best for when he has the place to himself
  const seen=[];const next=away=>{const o=['wool','moth','mouse',...(random()<.3?['zoom']:[]),'seat','seat',...(g.fish>1?['fish']:[]),...(away?['door']:[])].filter(k=>!seen.includes(k)),k=o.length?pick(o):seen.find(q=>q!=='fish'&&q!=='door')||'seat';const i=seen.indexOf(k);if(i>=0)seen.splice(i,1);seen.push(k);if(seen.length>3)seen.shift();return k;};
  const SAY={wool:'Basil has found the wool',moth:'Basil is after a butterfly',mouse:'Basil has seen a mouse',zoom:'Basil has gone mad on the stairs',seat:'Basil is trying out the furniture',fish:'Basil is eyeing up the fish',door:'Basil is waiting by the door'};
  hooks.show=()=>{const c=J.cmd,quiet=f.sleep||day.phase==='night';if(playing)return false;
    if(c&&c.sweep===b.l&&b.l>0){start('broom',{l:c.sweep});return true;}if(c&&c.exercise&&random()<.8){start('copy');return true;}
    if(J.away||random()<(quiet?.08:.30)){const k=next(J.away);start(k);if(J.away)game.doing=(game.doing.split('. ')[0]||'Francis is out').replace(/^Popping.*/,'Out for a bit')+'. '+SAY[k];return true;}return false;};
  let away=false;
  // -------------------------------------------------------------- every frame, after the two of them have been posed
  let dtA=0;J.afters.push((dt,t,vis)=>{toyT=t;dtA=dt;
    if(J.lk>.8)g.bed=1;const inBed=J.lk>.45,making=J.job&&J.job.id==='makebed';sheet.visible=quilt.visible=!!g.bed&&!inBed;if(quilt.visible){if(!making)mess=1;lay(mess);sheet.visible=mess>.03;}
    dirty.visible=!!g.dishes&&!packed;if(!(J.job&&J.job.id==='dishes'))packed=false;shelf.visible=g.ships>0;
    for(const l of[1,2,3]){g['dust'+l]=min(1,g['dust'+l]+dt*SLOW/(l===1?900:1000));const n=Math.round(g['dust'+l]*9);{const m=bits[l-1];m.visible=n>0&&g['dust'+l]>.2;if(m.n!==n){m.n=n;m.geometry.setDrawRange(0,n*m.each);}}}for(const q of POTS)g[q.k]=min(1,g[q.k]+dt*SLOW/900);
    if(!(J.cmd&&J.cmd.scope))J.nudge.multiplyScalar(Math.exp(-dt*4));
    // carried in both hands on the way across the room
    if(J.tray&&J.free()&&vis&&!(J.cmd&&J.cmd.act)){const m=J.tray;if(m===broom||m===can){const h=m===can?L(.20,.40+.008*sin(f.ph*4*PI),.06):L(.19,.52+.008*sin(f.ph*4*PI),.10);reach(R,h,1,.9);m.visible=true;m.position.copy(hand(R));if(m===can)m.rotation.set(.05,f.yaw,0);else{m.rotation.set(.10,f.yaw,0);m.position.addScaledVector(V(0,1,0).applyEuler(m.rotation),-.80);}return carried();}const p=L(m===mug?-.10:0,.44+.008*sin(f.ph*4*PI),m===mug?.20:.25);m.visible=true;m.position.copy(p);m.rotation.set(0,f.yaw,0);if(m!==mug)reach(R,p.clone().add(L(.055,0,0).sub(F.root.position)),1,.9);reach(Lf,p.clone().add(L(-.05,0,0).sub(F.root.position)),1,.9);}
    carried();
  });
  const carried=()=>{const dt=dtA,t=toyT;
    // the toys
    if(ball.visible&&roll.t<1){roll.t=min(1,roll.t+dt/roll.d);const u=1-(1-roll.t)**2,x=ball.position.x,z=ball.position.z;ball.position.lerpVectors(roll.a,roll.b,u);ball.position.y+=.10*abs(sin(u*PI*2))*(1-u);const d=hypot(ball.position.x-x,ball.position.z-z);ball.rotation.x+=d*11;ball.rotation.z+=d*4;}
    if(moth.visible){const a=t*1.7,c=fly.c,w=V(c.x+.34*sin(a)+.10*sin(a*3.1),c.y+.16*sin(a*1.9)+(fly.out?2.2:0),c.z+.30*cos(a*.83)+(fly.out?-.3:0)),o=moth.position.clone();moth.position.lerp(w,1-Math.exp(-dt*(fly.out?.55:3)));const v=moth.position.clone().sub(o);moth.rotation.set(.95+.15*sin(t*2.3),-.38+cl(v.x/max(dt,.001)*.5,-.7,.7),cl(-v.x/max(dt,.001)*.4,-.5,.5));wings.forEach((m,i)=>m.rotation.z=(i?1:-1)*(.35+.95*(.5+.5*sin(t*19))));if(fly.out&&moth.position.y>K[fly.l]+2.15)moth.visible=false;}
    if(mouse.visible&&run.P){let s=run.s+=run.v*dt;const P=run.P;let i=0;for(;i<P.length-1;i++){const d=P[i].distanceTo(P[i+1]);if(s<=d){mouse.position.lerpVectors(P[i],P[i+1],s/d);const e=P[i+1].clone().sub(P[i]);mouse.rotation.y=atan2(e.x,e.z);break;}s-=d;}mouse.position.y=P[0].y+(i<P.length-1?.010*abs(sin(t*26)):.004*abs(sin(t*9)));}
    if(mouthful){const h=B.head.localToWorld(V(0,-.01,.115));snack.position.copy(h);snack.rotation.set(0,b.yaw,PI/2);snack.visible=true;}
    if(playing&&!(J.job&&J.job.id==='play'))playing=false;
    // left on his own, he wakes up; when the door opens again, he comes to say hello
    if(J.away&&!away){away=true;if(b.mode==='nap'){b.mode='idle';b.nap=null;b.st=1.6;b.tm=1.7;}else if(!b.show){if(b.mode==='walk'&&b.q.st===undefined&&!b.q.door){b.mode='idle';b.R=null;b.v=0;}b.tm=min(b.tm,.2);}}
    else if(!J.away&&away){away=false;if(b.show)end();b.come=true;b.tm=.1;hello=9;}
    if(hello>0){hello-=dt;if(b.l===f.l&&f.l>0&&hypot(b.x-f.x,b.y-f.y)<1.5){hello=0;for(let i=0;i<3;i++)heart(B.root.position.clone().add(V((i-1)*.16,.45+.08*i,0)),.12);g.bmood=min(1,g.bmood+.06);}}
  };let hello=0;
  J.invites.push(c=>{if(c&&c.sweep)return null;if(c&&c.exercise)return null;return null;});
  // tap the thing itself to ask for the job
  const nr=(p,x,y,r)=>hypot(p.x-x,-p.z-y)<r;
  J.where.push((p,l)=>{if(l===2&&g.bed&&p.y>K1+.3&&(nr(p,...bed(0,.3),.75)||nr(p,...bed(0,-.5),.75)))return 'makebed';if(l===1&&g.dishes&&nr(p,PL[0],PL[1],.3)&&p.y>K0+.6)return 'dishes';if(l===3&&p.y>K2+.25&&(nr(p,4.6,.72,.62)&&p.y>K2+.55))return 'scope';if(l===1&&nr(p,5.76,.84,.42))return 'water';if(l===3&&nr(p,3.59,.55,.42))return 'water';if(l===3&&nr(p,4.82,3.71,.5)&&p.y>K2+.95)return 'map';if(l===1&&nr(p,5.63,3.06,.2)&&p.y>K0+.9)return 'tea';return null;});
  return {start,ACT,end,lay,get act(){return b.show?J.basil:null;}};
}
