// The day's clock, the night sky's numbers, and the great lamp with its sweeping beam.
import * as THREE from 'three';
const {sin,cos,min,max,PI}=Math,ss=(a,b,x)=>{x=min(1,max(0,(x-a)/(b-a)));return x*x*(3-2*x);};
// shared by every shader on the island: n night 0..1, w sunset glow 0..1, l lamp lit 0..1, a beam direction
export const env={uN:{value:0},uW:{value:0},uL:{value:0},uA:{value:0},uG:{value:0},uH:{value:0},uV:{value:.1},uR:{value:0},uZ:{value:0},uB:{value:new THREE.Vector4()},uBd:{value:new THREE.Vector2(.9578,.2873)},uS:{value:new THREE.Vector4(0,1,0,0)},uSn:{value:0},uO:{value:new THREE.Vector4(0,1,0,0)},uAu:{value:0},uAt:{value:0},uLm:{value:1},uFi:{value:0},uMk:{value:0},uM0:{value:new THREE.Vector3()},uM1:{value:new THREE.Vector3(0,1,0)}}; // weather: g gloom, h haze, v wind, r wet ground, z lightning
export const ENV=`uniform float uN,uW,uL,uA,uG,uH,uV,uR,uZ,uSn;uniform vec4 uS;
vec3 air(){return mix(mix(vec3(.80,.845,.875),vec3(.90,.70,.60),uW*.6),vec3(.085,.125,.205),uN)*(1.-(.12*uG+.34*uG*uG)*(1.-uN))+uZ*vec3(.16,.19,.26);}
vec3 hazy(vec3 c,float d){return mix(c,air(),uH*.92*smoothstep(5.,78.,d));}
vec3 dull(vec3 c,float k){float g=uG*k*(1.-.6*uN)*(1.-.38*uSn);c=mix(c,mix(vec3(dot(c,vec3(.3,.6,.1))),c,.78)*mix(vec3(.72,.77,.85),vec3(.47,.535,.65),uG),g);return c*(1.-.17*uR*k)+c*uZ*k*vec3(.55,.70,1.05);}`;
// a room with its lamp out keeps the daylight's shapes, in moonlight. And the stove throws its glow forward across the floor
export const MOON=`uniform float uLm,uFi;vec3 moon(vec3 d,vec3 n){float l=dot(d,vec3(.3,.6,.1));return mix(vec3(l),d,.55)*vec3(.20,.29,.50)+n*.05;}
vec3 fire(vec3 d,vec3 w){if(uFi<.01)return vec3(0.);vec3 q=w-vec3(5.50,3.55,-2.97);float a=1./(.55+dot(q,q)*1.5),f=clamp(dot(normalize(q+vec3(-.16,0.,.12)),vec3(-.807,.0,.59))*1.3+.25,0.,1.);return (d*.85+.05)*vec3(1.15,.46,.13)*uFi*a*f*step(w.y,5.75)*2.3+vec3(1.,.36,.05)*smoothstep(.26,.17,length(w-vec3(5.27,3.53,-3.35)))*smoothstep(.50,.75,d.b)*min(1.,uFi*9.)*uN;}`;
// a day takes about three hours, slow enough that a glance tells you what part of it you are in
export const LEN={day:5400,dusk:2400,night:2700,dawn:600},ORDER=['day','dusk','night','dawn'];
export function makeDay({scene,meta,G}){
  const D={phase:'day',t:0,lit:false,wantLamp:false,night:0,warm:0,onPhase:null},c=new THREE.Vector3(3.9,2.75+10.3,-2.1);
  D.skip=()=>{if(D.onSkip&&(D.phase==='dusk'||D.phase==='night'))D.onSkip(D.phase==='night'?LEN.night-D.t:LEN.night,D.phase==='dusk'||D.lit);D.go(D.phase==='day'||D.phase==='dawn'?'dusk':'dawn');};
  // his own clock, in hours, for what he calls his meals. And when the great lamp is wanted: from the moment the sun touches the sea
  const HRS={dawn:[5,7],day:[7,17.5],dusk:[17.5,20.5],night:[20.5,29]};D.hour=()=>{const [a,b]=HRS[D.phase];return (a+(b-a)*min(1,D.t/LEN[D.phase]))%24;};D.due=()=>D.phase==='night'||D.phase==='dusk'&&D.t>LEN.dusk*.52||D.phase==='dawn'&&D.t<LEN.dawn*.55;D.up=()=>D.phase==='day'||D.phase==='dusk'||D.phase==='dawn'&&D.t>LEN.dawn*.45;
  D.go=p=>{D.phase=p;D.t=0;D.wantLamp=D.due()||!!D.dim;if(D.onPhase)D.onPhase(p);};
  // lens, bulb and halo
  const lens=G.X_top_lens,bulb=G.X_top_bulb,lc=[new THREE.Color('#d9b06a'),new THREE.Color('#5a5f7c'),new THREE.Color('#ffcf66')],bc=[new THREE.Color('#fff1d8'),new THREE.Color('#7f8ab0'),new THREE.Color('#fffbe6')],tmp=new THREE.Color();
  const halo=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:false,blending:THREE.AdditiveBlending,uniforms:env,vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*11.;gl_Position=projectionMatrix*p;}',fragmentShader:ENV+'varying vec2 v;void main(){float r=length(v);float g=max(0.,1.-r);gl_FragColor=vec4(vec3(1.,.72,.32)*(g*g*g*.40+pow(g,9.)*.6)*uL*mix(.35,1.,uN),1.);}'}));halo.position.copy(c);halo.renderOrder=6;halo.frustumCulled=false;
  // two beams, one each way
  const L=70,cone=new THREE.CylinderGeometry(4.6,.42,L,48,1,true).translate(0,L/2,0).rotateZ(-PI/2),bm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,uniforms:env,
    vertexShader:'varying vec3 n,w;varying float d;void main(){d=position.x/70.;n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:ENV+'varying vec3 n,w;varying float d;void main(){float k=abs(dot(normalize(n),normalize(cameraPosition-w)));float f=smoothstep(0.,.85,k);f*=f*pow(1.-d,1.7)*smoothstep(0.,.012,d);gl_FragColor=vec4(vec3(1.,.74,.38)*f*.40*uL*max(uN,max(uG*.55,uH*.65)),1.);}'});
  const beams=new THREE.Group();for(const q of[0,PI]){const m=new THREE.Mesh(cone,bm);m.rotation.set(0,q,-.035);m.rotation.order='YXZ';m.renderOrder=5;m.frustumCulled=false;beams.add(m);}beams.position.copy(c);
  // fireflies over the flower beds
  const N=70,fp=new Float32Array(N*3),fs=new Float32Array(N),beds=[[-1,5.2],[-5.4,3.4],[1.4,4.6],[7.5,3],[-6.4,-.4],[6.6,5.6],[2.2,6.6]];for(let i=0;i<N;i++){const b=beds[i%beds.length],a=Math.random()*6.28,r=Math.sqrt(Math.random())*1.9;fp.set([b[0]+cos(a)*r,2.75+Math.random()*1.1,b[1]+sin(a)*r],i*3);fs[i]=Math.random()*50;}
  const fg=new THREE.BufferGeometry();fg.setAttribute('position',new THREE.BufferAttribute(fp,3));fg.setAttribute('s',new THREE.BufferAttribute(fs,1));const ft={value:0},flies=new THREE.Points(fg,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{...env,t:ft,h:{value:800}},vertexShader:ENV+'attribute float s;uniform float t,h;varying float b;void main(){vec3 p=position+vec3(sin(t*.5+s),.45*sin(t*.7+s*2.),cos(t*.43+s*1.3))*.55;b=smoothstep(.1,1.,sin(t*(1.1+fract(s)*.8)+s*3.))*smoothstep(.55,1.,uN);vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=min(26.,.13*h/-q.z);}',fragmentShader:'varying float b;void main(){float r=length(gl_PointCoord*2.-1.),g=max(0.,1.-r);gl_FragColor=vec4(vec3(.95,1.,.35)*(g*g*.6+pow(g,6.)*1.6)*b,1.);}'}));flies.frustumCulled=false;flies.renderOrder=5;
  D.update=(dt,t,h)=>{D.t+=dt;D.wantLamp=D.due()||!!D.dim;const len=LEN[D.phase];if(D.t>len)D.go(ORDER[(ORDER.indexOf(D.phase)+1)%4]);const u=D.t/LEN[D.phase];
    // move towards the target instead of snapping, so skipping ahead still fades
    const n=D.phase==='day'?0:D.phase==='night'?1:D.phase==='dusk'?ss(.50,1,u):1-ss(.1,.75,u),w=D.phase==='dusk'?(.30+.70*ss(0,.42,u))*(1-ss(.70,1,u)):D.phase==='dawn'?ss(.15,.5,u)*(1-ss(.65,1,u)):D.phase==='day'?.30*ss(.80,1,u):0;const r=dt/5;D.night+=min(r,max(-r,n-D.night));D.warm+=min(r,max(-r,w-D.warm));
    env.uN.value=D.night;env.uW.value=D.warm;env.uL.value+=min(dt/1.3,max(-dt/1.3,(D.lit&&!D.low?(D.oil<.35?.55+.45*sin(t*7.3)*sin(t*3.1):1):0)-env.uL.value));env.uA.value=(t*.42)%(2*PI);beams.rotation.y=env.uA.value;beams.visible=halo.visible=env.uL.value*(.2+D.night+(D.dim?1:0))>.02;flies.visible=D.night>.5&&env.uS.value.z+env.uS.value.w<.5;ft.value=t;flies.material.uniforms.h.value=h;
    const l=env.uL.value;lens.material.uniforms.color.value.copy(tmp.copy(lc[0]).lerp(lc[1],D.night)).lerp(lc[2],l);lens.material.uniforms.op.value=.42+.34*l;bulb.material.color.copy(tmp.copy(bc[0]).lerp(bc[1],D.night)).lerp(bc[2],l);};
  return D;
}
