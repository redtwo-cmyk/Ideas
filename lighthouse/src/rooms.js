// The inside of Francis's lighthouse, from the game's own model.
import * as THREE from 'three';
import {HOLE} from './panes.js';
import {cast,CAST} from './life.js';
import {env,ENV} from './day.js';
const SEAS=`float wav(vec2 p){return sin(p.x*2.1+1.7*sin(p.y*1.3))*sin(p.y*2.4+1.5*sin(p.x*1.1+2.))*.5+.5*sin(p.x*5.3+p.y*2.)*sin(p.y*6.1-p.x*1.7);}
void seas(inout vec3 d,inout vec3 n,vec3 w,float cap,float flat1){vec3 o=d;float l=dot(d,vec3(.3,.6,.1)),gr=smoothstep(.02,.11,d.g-max(d.r*.97,d.b*1.15));
  vec3 au=l*mix(vec3(1.34,.98,.42),vec3(1.22,.80,.36),.5+.5*wav(w.xz*.45));d=mix(d,au,gr*uS.z*.80);d=mix(d,d*vec3(.93,1.03,.98)+vec3(.0,.015,.01),gr*uS.x);d=mix(d,d*vec3(1.05,.95,.88),gr*uS.y);if(cap>.69&&cap<.71)d=mix(d,vec3(.80,.86,.93)*(.45+l),gr*uSn*.7);d=mix(d,mix(vec3(l),d,.84)*vec3(.95,.985,1.05),uS.w*.8);d*=mix(vec3(1.),vec3(1.05,.985,.92),uS.z);
  if(uSn>.004){d=mix(d,vec3(l)*vec3(.98,.93,.95),gr*uSn*(1.-flat1)*step(.64,cap)*step(cap,.68));vec3 N=normalize(cross(dFdx(w),dFdy(w)));if(dot(N,cameraPosition-w)<0.)N=-N;if(w.y>4.4&&length(w.xz-vec2(-8.5,-1.1))<3.6&&w.x<-7.2){d=mix(d,max(d,vec3(.30,.215,.17)*(.72+.4*N.y-.3*N.x)),uSn);n=mix(n,max(n,vec3(.045,.05,.075)*(1.+.5*N.y)),uSn);l=.3;}float k=wav(w.xz*1.1);vec2 a=w.xz-vec2(3.9,-2.1),b=w.xz-vec2(-4.2,-3.9);float ra=length(a);b=vec2(b.x*.987-b.y*.159,b.x*.159+b.y*.987);
    float in1=step(ra,2.75)*step(w.y,11.9)+step(ra,1.95)*step(11.,w.y)*step(w.y,14.1),in2=step(abs(b.x),3.0)*step(abs(b.y),1.9)*step(w.y,4.35);
    float path=flat1*(1.-gr)*smoothstep(.0,.10,d.r-d.g*1.03);float m=smoothstep(cap-.10,cap+.16,N.y+.10*k)*(1.-min(1.,in1+in2))*(1.-path*(.62+.30*k))*smoothstep(1.-uSn,1.35-uSn,.62+.35*k+.3*uSn)*smoothstep(.12,.55,w.y);
    d=mix(d,mix(vec3(.47,.58,.80),vec3(.955,.96,.965),smoothstep(.10,.46,l))*(.90+.10*smoothstep(.55,1.,N.y)+.035*wav(w.xz*.55)-.05*(1.-smoothstep(cap+.02,cap+.30,N.y))),m);float q=(n.r+.02)*(o.b+.03)/((n.b+.02)*(o.r+.03)),nl=dot(n,vec3(.3,.6,.1))/max(l,.24);n=mix(n,min(mix(vec3(.13,.19,.36)+nl*vec3(.50,.58,.72),nl*vec3(1.75,1.28,.78)+vec3(.06,.06,.08),smoothstep(1.2,3.2,q)*smoothstep(.16,.45,nl)),vec3(1.,.93,.86)),m);}
  n*=mix(vec3(1.),clamp(o.g>.0?d/max(o,vec3(.05)):vec3(1.),.4,1.8),gr*(1.-uSn)*.8);}`;
const uCut={value:99};
export function build(meta,buf,scene,prog){
  const lamps=meta.lamps;const f32=([o,n])=>new Float32Array(buf,o,n), sun=new THREE.Vector3(...meta.sun);
  const geo=d=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Uint16Array(buf,...d.p),3,true));
    if(d.u)g.setAttribute('uv',new THREE.BufferAttribute(new Uint16Array(buf,...d.u),2,true));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf,...d.i),1));return g;};
  const fit=(m,d)=>{m.position.set(...d.lo);m.scale.set(...d.hi.map((h,i)=>h-d.lo[i]));return m;};
  const G={uCut,baked:(tx,n0,n1,k)=>new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{m:{value:tx},mn:{value:n0},ml:{value:n1},uCut,...cast,...env},vertexShader:'varying vec2 v;varying vec3 w;void main(){v=uv;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',fragmentShader:`varying vec2 v;varying vec3 w;uniform sampler2D m,mn,ml;uniform float uCut;${CAST}${ENV}${SEAS}void main(){${{tower:'if(w.y<uCut)discard;',open:'if(w.y>uCut)discard;',interior:'if(uCut<13.&&uCut>2.&&w.y>uCut&&w.y<11.3)discard;'}[k]||''}vec3 d=texture2D(m,v${k==='interior'?',-1.2':''}).rgb,n=texture2D(mn,v${k==='interior'?',-1.2':''}).rgb;${k==='top'?'n=mix(n,texture2D(ml,v).rgb,uL);':''}${k==='interior'||k==='boat'?'':`seas(d,n,w,${{top:'.80',rocks:'.66',tower:'.72',props:'.70',open:'.75'}[k]||'.55'},${k==='ground'?'1.':'0.'});`}d*=mix(vec3(1.),vec3(1.03,.90,.79),uW);gl_FragColor=vec4(hazy(dull(castOn(mix(d,n,uN),w),${k==='interior'?'.25':k==='open'?'.6':'1.'}),distance(cameraPosition,w)),1.);}`})}, tl=new THREE.TextureLoader();let left=0;
  const ready=new Promise(done=>{
    for(const [k,d] of Object.entries(meta.meshes)){if(!['interior','open'].includes(k))continue;
      const more=k==='top'?['n_top','n_top_lit']:['n_'+k],nt=more.map(n=>{left++;const q=tl.load(n+'.jpg',()=>{if(!--left)done();});q.anisotropy=8;return q;});left++;const tx=tl.load(k+'.jpg',()=>{prog(1-left/8);if(!--left)done();});tx.anisotropy=8;tx.generateMipmaps=true;
      const m=new THREE.Mesh(geo(d),G.baked(tx,nt[0],nt[1]||nt[0],k));
      scene.add(G[k]=fit(m,d));
    }});
  G.interior.position.y+=.014; // sit the floors just clear of the tower's stone foot
  // glass, lens and lamp
  const look={glass:{color:'#dff1ff',opacity:.13},lens:{color:'#ffc04d',opacity:.6},bulb:{color:'#fff1c4',opacity:1}};
  for(const [k,d] of Object.entries(meta.extra)){const kind=k.split('_')[2];const m=fit(new THREE.Mesh(geo(d),kind==='lens'?new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{...env,color:{value:new THREE.Color()},op:{value:.5}},vertexShader:'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',fragmentShader:ENV+`varying vec3 w;uniform vec3 color;uniform float op;void main(){vec3 N=normalize(cross(dFdx(w),dFdy(w))),V=normalize(cameraPosition-w);if(dot(N,V)<0.)N=-N;float e=1.-dot(N,V);vec3 R=reflect(-V,N);float g=pow(max(dot(R,normalize(vec3(-.64,.59,.5))),0.),18.);vec3 sk=mix(vec3(.55,.74,.92),vec3(.12,.18,.36),uN);vec3 c=mix(color*(.62+.38*abs(N.y)),sk+.25*max(R.y,0.),e*e*.65*(1.-.6*uL));c+=vec3(1.,.93,.78)*g*(1.-.8*uN)*(1.-uG);c+=vec3(1.,.70,.28)*uL*(.22+.5*pow(1.-e,3.));gl_FragColor=vec4(hazy(c,distance(cameraPosition,w)),clamp(op*(.62+.75*e)+g*.5,0.,.95));}`}):new THREE.MeshBasicMaterial({...look[kind],transparent:kind!=='bulb',depthWrite:kind==='bulb',side:THREE.DoubleSide,toneMapped:false})),d);m.renderOrder=kind==='glass'?3:2;scene.add(m);G[k]=m;}
  // the same surface with no light or weather on it, for keeping: day colours, or night colours with its weather strength beside them
  G.baking=(mt,k,mode)=>{const q=mt.clone();q.uniforms={...mt.uniforms,mode};const f=mt.fragmentShader,i=f.lastIndexOf('d*=mix(vec3(1.),vec3(1.03,.90,.79),uW)');q.fragmentShader='uniform float mode;'+HOLE+f.slice(0,i).replace('void main(){','void main(){if(hole(w))discard;')+`gl_FragColor=mode>.5?vec4(n,${k==='interior'?'.25':'.6'}):vec4(d,1.);}`;return q;};
  G.tower={geometry:new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(new Uint32Array(3),1)),material:G.open.material,visible:false};
  return [G,ready];
}
