// The windows, placed where the printed tower has them: one in the middle of the back wall of every room and one to each side.
// The holes are cut when the room pictures are made, so the sea behind the glass costs next to nothing.
import * as THREE from 'three';
const AX=[3.9,-2.1],BK=[.375,-.927],RT=[.927,.375],{max,sin,cos,exp,PI}=Math;
export const radius=y=>{const z=max(0,y-2.75);return 2.52-.72*z/8.4+.3*exp(-1.7*z);};
export const FLOORS=[4.254,6.904,9.412],SIDE=1.19,WIN={w:.33,up:.237,down:.57};   // the middle of each room's windows, and their shape
// true where a wall is open to the sea
export const HOLE=`bool hole(vec3 w){vec2 q=w.xz-vec2(${AX[0].toFixed(1)},${AX[1].toFixed(1)});float z=max(0.,w.y-2.75),R=2.52-.085714*z+.3*exp(-1.7*z);if(length(q)<R-.06)return false;
  float a=atan(dot(q,vec2(.927,.375)),dot(q,vec2(.375,-.927))),h=w.y-(w.y<5.7?${FLOORS[0]}:w.y<8.3?${FLOORS[1]}:${FLOORS[2]});a=a>.6?a-${SIDE}:a<-.6?a+${SIDE}:a;vec2 p=vec2(a*R,h);
  return p.y>-${WIN.down}&&(p.y<${WIN.up}?abs(p.x)<${WIN.w}:length(p-vec2(0.,${WIN.up}))<${WIN.w});}`;
export async function makePanes({scene,STILL}){
  const tx=await new Promise((y,n)=>new THREE.TextureLoader().load('walls.jpg',y,undefined,n));tx.generateMipmaps=false;tx.minFilter=THREE.LinearFilter;
  const mode={value:0},meshes=[],add=(g,m)=>{const o=new THREE.Mesh(g,m);o.layers.set(STILL);o.frustumCulled=false;scene.add(o);meshes.push(o);return o;};
  const at=(a,s,y,d)=>{const R=radius(y),t=a+s/R;return [AX[0]+(R+d)*(sin(t)*RT[0]+cos(t)*BK[0]),y,AX[1]+(R+d)*(sin(t)*RT[1]+cos(t)*BK[1])];};
  // the bare wall, a skin just inside the old one, painted to match it
  [[5.68,3.02,2],[8.28,5.78,1],[10.75,8.38,0]].forEach(([t,b,row])=>{const p=[],ix=[],N=64,M=8;for(let j=0;j<=M;j++)for(let i=0;i<=N;i++)p.push(...at(-1.5+3*i/N,0,b+(t-b)*j/M,-.02));for(let j=0;j<M;j++)for(let i=0;i<N;i++){const k=j*(N+1)+i;ix.push(k,k+1,k+N+1,k+1,k+N+2,k+N+1);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);
    add(g,new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{m:{value:tx},mode,row:{value:row}},vertexShader:'varying vec3 w;varying vec4 c;void main(){w=position;gl_Position=c=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader:`varying vec3 w;varying vec4 c;uniform sampler2D m;uniform float mode,row;${HOLE}void main(){if(hole(w))discard;vec2 v=c.xy/c.w*.5+.5;v.y=(row+clamp(1.-v.y,.004,.996))/3.;float k=mode>.5?.5:0.;vec3 q=texture2D(m,vec2(v.x,1.-(v.y*.5+k))).rgb;gl_FragColor=vec4(q,mode>.5?.25:1.);}`}));});
  // the deep plaster opening, the wooden frame and its two bars, and a sill
  const P=[],D=[],Nn=[],I=[],quad=(a,b,c,d,day,night)=>{const k=P.length/3;for(const q of[a,b,c,d])P.push(...q);for(let i=0;i<4;i++){D.push(...(Array.isArray(day[0])?day[i]:day));Nn.push(...(Array.isArray(night[0])?night[i]:night));}I.push(k,k+1,k+2,k,k+2,k+3);};
  const mul=(c,k)=>c.map(v=>v*k),WALL=[.60,.49,.33],WALLN=[.50,.37,.21],WOOD=[.40,.215,.115],WOODN=[.30,.15,.07],SILL=[.66,.37,.17],SILLN=[.46,.24,.10];
  const box=(a,cy,s0,s1,y0,y1,d0,d1,c,n)=>{const q=(s,y,d)=>at(a,s,y,d);quad(q(s0,y0,d0),q(s1,y0,d0),q(s1,y1,d0),q(s0,y1,d0),mul(c,.92),mul(n,1));quad(q(s0,y1,d0),q(s1,y1,d0),q(s1,y1,d1),q(s0,y1,d1),mul(c,1.3),mul(n,.8));quad(q(s0,y0,d0),q(s1,y0,d0),q(s1,y0,d1),q(s0,y0,d1),mul(c,.55),mul(n,.5));quad(q(s0,y0,d0),q(s0,y1,d0),q(s0,y1,d1),q(s0,y0,d1),mul(c,.75),mul(n,.7));quad(q(s1,y0,d0),q(s1,y1,d0),q(s1,y1,d1),q(s1,y0,d1),mul(c,1.12),mul(n,.7));};
  for(const cy of FLOORS)for(const a of[-SIDE,0,SIDE]){
    const w=WIN.w,o=[[-w,-WIN.down],[w,-WIN.down],[w,WIN.up]];for(let i=1;i<14;i++)o.push([w*cos(PI*i/14),WIN.up+w*sin(PI*i/14)]);o.push([-w,WIN.up]);const n=o.length,c0=[0,-.1];
    for(let i=0;i<n;i++){const p=o[i],q=o[(i+1)%n],nx=(q[1]-p[1]),ny=-(q[0]-p[0]),L=Math.hypot(nx,ny),lx=-nx/L,ly=-ny/L;   // the way each face of the opening looks
      const k=.74+.34*max(0,ly)+.10*lx,kn=.80-.15*max(0,ly)+.12*max(0,-ly);quad(at(a,p[0],cy+p[1],-.021),at(a,q[0],cy+q[1],-.021),at(a,q[0],cy+q[1],.24),at(a,p[0],cy+p[1],.24),[mul(WALL,k),mul(WALL,k),mul(WALL,k*1.28),mul(WALL,k*1.28)],[mul(WALLN,kn),mul(WALLN,kn),mul(WALLN,kn*.55),mul(WALLN,kn*.55)]);
      const f=(z,s)=>[c0[0]+(z[0]-c0[0])*(1-s*.155),c0[1]+(z[1]-c0[1])*(1-s*.10)],p2=f(p,1),q2=f(q,1),kk=.86+.22*max(0,-ly)+.1*lx;
      quad(at(a,p[0],cy+p[1],.13),at(a,q[0],cy+q[1],.13),at(a,q2[0],cy+q2[1],.13),at(a,p2[0],cy+p2[1],.13),mul(WOOD,kk),mul(WOODN,1));quad(at(a,p2[0],cy+p2[1],.13),at(a,q2[0],cy+q2[1],.13),at(a,q2[0],cy+q2[1],.19),at(a,p2[0],cy+p2[1],.19),mul(WOOD,.62+.6*max(0,ly)),mul(WOODN,.6));}
    box(a,cy,-.034,.034,cy-WIN.down,cy+WIN.up+w-.01,.125,.185,WOOD,WOODN);box(a,cy,-w,w,cy+.055,cy+.12,.118,.185,WOOD,WOODN);
    box(a,cy,-w-.07,w+.07,cy-WIN.down-.05,cy-WIN.down+.005,-.11,.12,SILL,SILLN);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('d',new THREE.Float32BufferAttribute(D,3));g.setAttribute('n',new THREE.Float32BufferAttribute(Nn,3));g.setIndex(I);
  add(g,new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{mode},vertexShader:'attribute vec3 d,n;varying vec3 a,b;void main(){a=d;b=n;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 a,b;uniform float mode;void main(){gl_FragColor=mode>.5?vec4(b,.25):vec4(a,1.);}'}));
  return {mode,meshes};
}
// Everything outside. p is measured from the middle of the window, in room heights. One horizon runs behind the whole tower, so the kitchen sees mostly water and the study mostly sky.
export const SEA=`uniform float T,F,U,Lit;uniform vec4 SP,MP;
float h1(vec2 p){p=fract(p*vec2(.3183,.3678)+vec2(.71,.113));p*=17.;return fract(p.x*p.y*(p.x+p.y));}
float n1(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h1(i),h1(i+vec2(1.,0.)),q.x),mix(h1(i+vec2(0.,1.)),h1(i+1.),q.x),q.y);}
vec3 outside(vec2 v){vec2 p=vec2((v.x-.5)*1.92,v.y-(.575-.063*F));float st=uG,d=max(0.,-p.y),y=max(0.,p.y),n=uN,w=uW*(1.-.8*st),x=p.x-F*.37;
  vec3 hi=mix(mix(vec3(.38,.65,.90),vec3(.42,.36,.58),w),vec3(.030,.055,.150),n),lo=mix(mix(vec3(.74,.89,.96),vec3(1.,.64,.34),w),vec3(.10,.16,.31),n);
  hi=mix(hi,mix(vec3(.33,.39,.46),vec3(.035,.05,.09),n),st);lo=mix(lo,mix(vec3(.55,.61,.66),vec3(.08,.11,.17),n),st);
  vec3 c;
  // the sun goes down into the sea at dusk; the moon climbs at night
  // one sun and one moon for the whole tower: from where you stand, only one window lines up with each
  vec2 sp=p-SP.xy,mp=p-MP.xy;float s1f=step(abs(SP.z-F),.5)*SP.w*(1.-st),m1f=step(abs(MP.z-F),.5)*MP.w,sun=(1.-n)*(1.-st),moon=smoothstep(.35,.9,n)*(1.-st),near1=max(0.,1.-.5*abs(SP.z-F))*min(1.,SP.w)*w;
  if(p.y>0.){c=mix(lo,hi,smoothstep(0.,.30,y));
    float q=n1(vec2(x*7.+T*.02,y*19.))*.6+n1(vec2(x*16.+T*.03,y*42.))*.4;float cl=smoothstep(mix(.52,.22,st),mix(.70,.62,st),q)*smoothstep(.01,.06,y);
    c=mix(c,mix(mix(vec3(1.,.99,.96),vec3(1.,.70,.52),w),vec3(.16,.21,.34),n)*mix(1.,.62,st),cl*mix(.85,.5,n));
    float sd=length(sp);c+=mix(vec3(.30,.26,.16),vec3(.55,.24,.07),w)*sun*s1f*(exp(-sd*9.)+.6*exp(-sd*26.));c+=vec3(.20,.09,.02)*near1*sun*(1.-s1f)*exp(-y*7.);c=mix(c,mix(vec3(1.,.95,.70),vec3(1.,.82,.46),smoothstep(.25,.9,w)),sun*s1f*smoothstep(.050,.044,sd));
    vec2 g=floor(p*95.);float s=h1(g);c+=step(.968,s)*smoothstep(.34,.14,length(fract(p*95.)-.5))*(.35+.65*h1(g+7.))*(.7+.3*sin(T*2.+s*900.))*n*(1.-st)*(1.-cl)*smoothstep(.02,.1,y)*vec3(.85,.92,1.);
    float md=length(mp);c=mix(c,vec3(.97,.95,.86),moon*m1f*smoothstep(.036,.031,md)*(1.-.5*cl));c+=vec3(.35,.42,.60)*moon*mix(.10,.5*exp(-md*13.),m1f);
    float isl=.022*smoothstep(.16,.02,abs(x+.22))+.012*smoothstep(.10,.0,abs(x+.10));c=mix(c,mix(mix(vec3(.42,.58,.62),vec3(.46,.32,.40),w),vec3(.055,.085,.17),n)*mix(1.,.75,st),step(y,isl)*step(.001,isl));
  }else{vec3 far=mix(mix(vec3(.34,.66,.76),vec3(.80,.47,.36),w),vec3(.060,.110,.220),n),near=mix(mix(vec3(.07,.36,.50),vec3(.20,.22,.38),w),vec3(.020,.045,.110),n);
    far=mix(far,mix(vec3(.40,.48,.52),vec3(.05,.08,.13),n),st);near=mix(near,mix(vec3(.17,.26,.32),vec3(.02,.035,.06),n),st);
    c=mix(far,near,smoothstep(0.,.20,d));float z=1./(d+.035),sw=mix(.5,1.5,st);
    float a=n1(vec2(x*z*1.5+T*.10*sw,z*3.2+T*.42*sw)),b=n1(vec2(x*z*3.4-T*.13,z*6.5+T*.55*sw));float r=a*.6+b*.4;
    c*=.86+.30*r;c=mix(c,mix(mix(vec3(.86,.97,.98),vec3(1.,.80,.60),w),vec3(.30,.42,.62),n),smoothstep(mix(.70,.58,st),mix(.84,.76,st),r)*mix(.42,.75,st)*smoothstep(.004,.03,d));
    float gs=smoothstep(.52,.72,b)*exp(-pow(p.x-SP.x,2.)/(.0006+d*.010)),gm=smoothstep(.50,.72,b)*exp(-pow(p.x-MP.x,2.)/(.0005+d*.008));
    c+=mix(vec3(.9,.80,.55),vec3(1.,.62,.26),w)*sun*gs*.9*s1f+vec3(.62,.70,.82)*moon*gm*.75*m1f+vec3(1.,1.,.95)*(1.-n)*(1.-w)*(1.-st)*smoothstep(.72,.9,b)*.25;}
  // a boat now and then, and her light after dark
  float bx=mod(T*.0045+F*.9,3.1)-1.5;vec2 q=p-vec2(bx,-.014+.0022*sin(T*1.1));if(st<.5&&abs(q.x)<.06){float hull=step(abs(q.y-.002),.0055)*step(abs(q.x),.024+q.y*.8),m=step(.0075,q.y)*step(q.y,.058);float s1=m*step(0.,q.x-.001)*step(q.x,.027*(1.-(q.y-.0075)/.050)),s2=m*step(q.x,-.002)*step(-q.x,.018*(1.-(q.y-.0075)/.042));
    vec3 sail=mix(mix(vec3(.98,.96,.90),vec3(1.,.74,.52),w),vec3(.16,.20,.30),n);c=mix(c,sail,max(s1,s2));c=mix(c,mix(vec3(.55,.16,.12),vec3(.05,.04,.06),n),hull);c+=vec3(1.,.72,.30)*n*exp(-length(q-vec2(0.,.014))*160.)*1.2;}
  // the great lamp's own beam sweeping the water
  float bm=pow(max(0.,cos(uA-.6-p.x*1.3)),26.)+pow(max(0.,-cos(uA-.6-p.x*1.3)),26.);c+=vec3(1.,.86,.55)*uL*n*bm*(p.y<0.?.34*smoothstep(.0,.05,d):.10)*(1.+st*.5);
  // rain on the glass
  if(st>.3){vec2 g=vec2(v.x*150.,v.y*30.+T*(1.6+h1(vec2(floor(v.x*150.),3.))*2.2));float s=h1(floor(g));c+=step(.80,s)*smoothstep(.3,.8,st)*smoothstep(.5,.0,abs(fract(g.x)-.5))*smoothstep(.1,.9,fract(g.y))*mix(vec3(.24,.28,.31),vec3(.13,.16,.22),n);
    float dr=n1(vec2(v.x*190.,v.y*120.+T*.35));c=mix(c,c*1.14+.03,smoothstep(.74,.84,dr)*smoothstep(.3,.8,st));}
  c+=uZ*mix(vec3(.45,.52,.66),vec3(.55,.62,.85),n);
  return c+vec3(.10,.055,.02)*Lit*n;}   // a breath of the room's own lamp on the glass
`;
