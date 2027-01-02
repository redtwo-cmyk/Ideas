// Sun and moon through the windows. The light crawls, so where it falls is worked out for one room at a time every so often and kept as a small picture;
// laying it over the room afterwards costs a single look-up.
import * as THREE from 'three';
import {radius,FLOORS,SIDE,WIN} from './panes.js';
const {min,max,sin,cos,abs,hypot,atan2,sqrt,tan,PI}=Math,cl=(x,a=0,b=1)=>min(b,max(a,x)),ss=(a,b,x)=>{const t=cl((x-a)/(b-a));return t*t*(3-2*t);},mix=(a,b,t)=>a+(b-a)*t,DEG=PI/180;
const AX=[3.9,-2.1],BK=[.375,-.927],RT=[.927,.375];
export const sun={dir:new THREE.Vector3(0,1,0),col:new THREE.Color(),k:0,moon:0,at:new THREE.Vector4(0,0,-1,0),mat:new THREE.Vector4(0,0,-1,0)};   // at, mat: where the sun and the moon stand: across, above the horizon, which floor's window, how bright
// where the light comes from: in at the right in the morning, high by noon, round to the middle windows and down into the sea at dusk
export function aimSun(day,sky,LEN){
  const u=cl(day.t/LEN[day.phase]),clear=1-.97*ss(.05,.6,sky.gloom);let a,e,k,r,g,b,moon=0;
  if(day.phase==='dawn'){a=mix(2.06,1.98,u);e=mix(3.5,7,u);k=.75*ss(.35,1,u);[r,g,b]=[1,.70,.44];}
  else if(day.phase==='day'){a=mix(1.98,.20,ss(.03,.76,u));e=u<.42?mix(7,46,ss(.06,.42,u)):mix(46,17,ss(.42,1,u));k=mix(.75,1,ss(0,.10,u));const w=max(1-ss(0,.12,u),ss(.72,1,u));[r,g,b]=[1,mix(.86,.72,w),mix(.62,.44,w)];}
  else if(day.phase==='dusk'){a=mix(.20,.06,u);e=mix(17,7,ss(0,.66,u));k=mix(1,.85,u)*(1-ss(.52,.68,u));[r,g,b]=[1,mix(.72,.46,ss(0,.55,u)),mix(.44,.17,ss(0,.55,u))];}
  else{a=mix(.20,-.34,u);e=mix(18,38,u);k=.50*ss(.06,.25,u)*(1-ss(.90,1,u));[r,g,b]=[.42,.58,1];moon=1;}
  // the sun comes in at the top of the study window in the late afternoon, passes the bedroom, and goes into the sea past the kitchen. The moon climbs back up the same way
  sun.at.w=sun.mat.w=0;const st=day.phase==='day'?day.t-(LEN.day-1500):day.phase==='dusk'?day.t+1500:-1;
  if(st>=0)for(const [f,t0,t1,y0,y1]of[[2,0,1260,.275,.045],[1,1200,2280,.215,.035],[0,2220,3180,.125,-.056]])if(st>=t0&&st<=t1){const q=(st-t0)/(t1-t0),s=min(ss(0,.05,q),f?1-ss(.86,1,q):1);if(s>=sun.at.w)sun.at.set(.050-.012*f,mix(y0,y1,q),f,s);}
  if(moon)for(const [f,t0,t1,y0,y1]of[[0,0,.33,-.04,.10],[1,.31,.64,.03,.215],[2,.62,1,.04,.28]])if(u>=t0&&u<=t1){const q=(u-t0)/(t1-t0),s=min(f?ss(0,.12,q):1,f<2?1-ss(.94,1,q):1);if(s>=sun.mat.w)sun.mat.set(mix(.068,.046,q),mix(y0,y1,q),f,s);}
  e*=DEG;const h=cos(e);sun.dir.set(h*(sin(a)*RT[0]+cos(a)*BK[0]),sin(e),h*(sin(a)*RT[1]+cos(a)*BK[1]));sun.col.setRGB(r,g,b,THREE.LinearSRGBColorSpace);sun.k=k*clear;sun.moon=moon;return sun;
}
// how much of it reaches one point, 0..1
export function sunAt(x,y,z,f){
  const qx=x-AX[0],qz=z-AX[1],s=sun.dir,R=radius(FLOORS[f])+.12,A=s.x*s.x+s.z*s.z,B=qx*s.x+qz*s.z,C=qx*qx+qz*qz-R*R;if(C>0||A<1e-4)return 0;
  const t=(-B+sqrt(B*B-A*C))/A,hx=qx+s.x*t,hz=qz+s.z*t,h=y+s.y*t-FLOORS[f],a=atan2(hx*RT[0]+hz*RT[1],hx*BK[0]+hz*BK[1]);let o=0;
  for(const c of[-SIDE,0,SIDE]){const px=abs(a-c)*R,d=h>WIN.up?hypot(px,h-WIN.up)-WIN.w:max(px-WIN.w,-WIN.down-h);o=max(o,1-ss(-.09,.05,d));}return o;
}
export function makeSunlight({r,R,W,RH}){
  const w=300,h=Math.round(300*RH/W),geo=new THREE.PlaneGeometry(2,2),cam=new THREE.Camera(),sc=new THREE.Scene();
  const m=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,uniforms:{Z:{value:null},inv:{value:new THREE.Matrix4()},S:{value:sun.dir},cy:{value:0},R:{value:1},e:{value:new THREE.Vector2(1/w,1/h)}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 v;uniform highp sampler2D Z;uniform mat4 inv;uniform vec3 S;uniform float cy,R;uniform vec2 e;const vec2 AX=vec2(3.9,-2.1);
      vec3 P(vec2 u){vec4 p=inv*vec4(vec3(u,texture2D(Z,u).r)*2.-1.,1.);return p.xyz/p.w;}
      // through the glass, past the bars
      float pane(vec2 p,float s){float d=p.y>${WIN.up}?length(p-vec2(0.,${WIN.up}))-${WIN.w}:max(abs(p.x)-${WIN.w},-${WIN.down}-p.y);float o=1.-smoothstep(-.045-s,-.035+s,d);return o*mix(1.,smoothstep(.030-s*.5,.045+s,abs(p.x))*smoothstep(.030-s*.5,.045+s,abs(p.y-.088)),.85);}
      float lit(vec3 w,float soft){vec2 q=w.xz-AX;float A=dot(S.xz,S.xz),B=dot(q,S.xz),C=dot(q,q)-R*R;if(C>0.)return 0.;float t=(-B+sqrt(B*B-A*C))/A;vec3 h=w+S*t;vec2 g=h.xz-AX;float a=atan(dot(g,vec2(.927,.375)),dot(g,vec2(.375,-.927))),s=soft+.011*t,y=h.y-cy;
        return max(pane(vec2(a*R,y),s),max(pane(vec2((a-${SIDE})*R,y),s),pane(vec2((a+${SIDE})*R,y),s)));}
      void main(){float z=texture2D(Z,v).r;vec3 p=P(v),a=P(v+vec2(e.x,0.)),b=P(v-vec2(e.x,0.)),c=P(v+vec2(0.,e.y)),d=P(v-vec2(0.,e.y));
        vec3 dx=length(a-p)<length(b-p)?a-p:p-b,dy=length(c-p)<length(d-p)?c-p:p-d,n=normalize(cross(dx,dy));vec3 o=(inv*vec4(v*2.-1.,-1.,1.)).xyz/(inv*vec4(v*2.-1.,-1.,1.)).w,V=normalize(o-p);if(dot(n,V)<0.)n=-n;
        float L=z<1.?lit(p+n*.02,.010)*clamp(dot(n,S)*1.9,0.,1.):0.;
        // the light hanging in the air between here and there
        float q=0.,j=0.;for(int i=0;i<16;i++)q+=lit(p+V*(float(i)+.3+j*.5)*.27,.05);q=1.-exp(-q*.30);gl_FragColor=vec4(L,q,0.,1.);}`});
  const o=new THREE.Mesh(geo,m);o.frustumCulled=false;sc.add(o);const T=R.map(()=>new THREE.WebGLRenderTarget(w,h,{depthBuffer:false,generateMipmaps:false}));
  let next=0,turn=0;const last=R.map(()=>new THREE.Vector3(9,9,9));
  const one=i=>{const q=R[i],k=q.q.f;m.uniforms.Z.value=q.plain.uniforms.Z.value;m.uniforms.inv.value.copy(q.plain.uniforms.inv.value);m.uniforms.cy.value=FLOORS[k];m.uniforms.R.value=radius(FLOORS[k])+.12;r.setScissorTest(false);r.setRenderTarget(T[i]);r.render(sc,cam);r.setRenderTarget(null);last[i].copy(sun.dir);};
  return {T,tick(t,all){if(all){R.forEach((q,i)=>one(i));next=t+.8;return;}if(sun.k<.01)return;
    for(let i=0;i<R.length;i++)if(last[i].distanceToSquared(sun.dir)>.003){one(i);next=t+.8;return;}   // the day was skipped along: catch up, a room a frame
    if(t<next&&next-t<2)return;next=t+.8;one(turn++%R.length);}};
}
