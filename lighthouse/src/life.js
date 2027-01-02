// Francis and Basil: walk grids, route finding, planted-foot walking, a day of small habits, and the light that ties them to the baked island.
import * as THREE from 'three';
import {sun as daylight,sunAt} from './sunlight.js';
import {env,ENV,MOON} from './day.js';
import {makeJobs} from './jobs.js';
import {pack} from './pack.js';
import {makeBoat} from './boat.js';
import {makeMend} from './mend.js';
const {sin,cos,abs,min,max,PI,hypot,atan2}=Math,TAU=PI*2,clamp=(x,a,b)=>min(b,max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ss=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const dA=(a,b)=>{let d=(b-a)%TAU;if(d>PI)d-=TAU;if(d<-PI)d+=TAU;return d;},rnd=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)];
const V3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
export const SCALE=1.66;

// ---- light shared with the island's own shaders: two small shadow maps and a soft contact patch under each character
export const cast={cA:{value:V3(0,-99,0)},cB:{value:V3(0,-99,0)},cK:{value:new THREE.Vector2(1,1)},cM:{value:null},cR:{value:V3()},cU:{value:V3()},cS:{value:V3()}};
export const CAST=`uniform vec3 cA,cB,cR,cU,cS;uniform vec2 cK;uniform sampler2D cM;const float cH=1.7;
float c1(vec3 q,float o){vec2 u=vec2(dot(q,cR),dot(q,cU))/cH;if(max(abs(u.x),abs(u.y))>.97)return 0.;u=u*.5+.5;u.x=(u.x+o)*.5;float d=dot(q,cS)+.05,s=0.;const vec2 e=vec2(.0011,.0022);
s+=step(d,textureLod(cM,u,0.).r);s+=step(d,textureLod(cM,u+e*vec2(1.,.4),0.).r);s+=step(d,textureLod(cM,u+e*vec2(-.4,1.),0.).r);s+=step(d,textureLod(cM,u+e*vec2(-1.,-.4),0.).r);s+=step(d,textureLod(cM,u+e*vec2(.4,-1.),0.).r);return s*.2;}
float castSun(vec3 w){vec3 a=w-cA,b=w-cB;float s=0.;if(dot(a,a)<20.&&a.y>-.33)s=c1(a,0.)*cK.x;if(dot(b,b)<20.&&b.y>-.33)s=max(s,c1(b,1.)*cK.y);return s;}
float castAO(vec3 w){vec3 a=w-cA,b=w-cB;float s=(1.-smoothstep(.05,.42,length(a.xz)))*.42*(1.-smoothstep(.0,.35,abs(a.y)));return max(s,(1.-smoothstep(.02,.34,length(b.xz)))*.38*(1.-smoothstep(.0,.3,abs(b.y))));}
vec3 castOn(vec3 c,vec3 w){vec3 a=w-cA,b=w-cB;if(min(dot(a,a),dot(b,b))>20.)return c;return c*mix(vec3(1.),vec3(.62,.63,.68),castSun(w))*(1.-castAO(w));}`;

// ---- walking routes: four height grids (island, kitchen, bedroom, study) joined by the front door and the stairs
class Nav{
  constructor(m,buf){this.tw=m.tw;this.ad=m.ad;this.F=m.F;this.L=['out','f0','f1','f2','f3'].map(k=>{const g=m.nav[k];return {...g,h:new Uint16Array(buf,...g.h),v:new Uint8Array(buf,...g.v),w:new Uint8Array(buf,...g.w)};});
    const p=(r,d)=>{const a=this.ad+d*PI/180;return [this.tw[0]+r*cos(a),this.tw[1]+r*sin(a)];};this.at=p;
    this.door={out:this.near(0,...p(3.35,0)),in:this.near(1,...p(1.95,0)),mid:p(2.55,0)};this.doorPos=V3(this.door.mid[0],3.17,-this.door.mid[1]);
    this.st=[0,1,2].map(k=>{const z0=this.F[k],z1=this.F[k+1],pts=[],n=48,o=k===2?.36:.40,N=k===2?15:13;for(let i=0;i<=n;i++){const t=i/n,z=lerp(z0,z1,t),d=lerp(292,172,t);pts.push([...p(this.ri(z-2.75)-o,d),t]);}
      return {k,z0,z1,pts,o,N,a:this.near(k+1,...p(this.ri(z0-2.75)-.42,300)),b:this.near(k+2,...p(k===2?1.25:this.ri(z1-2.75)-.42,k===2?158:163))};});}
  ri(z){return 2.78-.72*max(0,z)/8.4+.3*Math.exp(-1.7*max(0,z))-.26;}
  cell(l,x,y){const g=this.L[l];return [Math.floor((x-g.o[0])/g.c),Math.floor((y-g.o[1])/g.c)];}
  ok(l,x,y){const g=this.L[l],[i,j]=this.cell(l,x,y);return i>=0&&j>=0&&i<g.nx&&j<g.ny&&g.w[j*g.nx+i]>0;}
  height(l,x,y,exact){const g=this.L[l];let u=clamp((x-g.o[0])/g.c-.5,0,g.nx-1.01),v=clamp((y-g.o[1])/g.c-.5,0,g.ny-1.01);const H=(i,j)=>g.base+g.h[j*g.nx+i]/1000;if(exact)return H(Math.round(u),Math.round(v));
    const i=u|0,j=v|0;u-=i;v-=j;return (H(i,j)*(1-u)+H(i+1,j)*u)*(1-v)+(H(i,j+1)*(1-u)+H(i+1,j+1)*u)*v;}
  sun(l,x,y){const g=this.L[l];const u=clamp((x-g.o[0])/g.c-.5,0,g.nx-1.01),v=clamp((y-g.o[1])/g.c-.5,0,g.ny-1.01),i=u|0,j=v|0,a=u-i,b=v-j,S=(i,j)=>g.v[j*g.nx+i]/255;return (S(i,j)*(1-a)+S(i+1,j)*a)*(1-b)+(S(i,j+1)*(1-a)+S(i+1,j+1)*a)*b;}
  near(l,x,y,R=99){const g=this.L[l];let b=null,bd=R*R;for(let j=0;j<g.ny;j++)for(let i=0;i<g.nx;i++)if(g.w[j*g.nx+i]){const X=g.o[0]+(i+.5)*g.c,Y=g.o[1]+(j+.5)*g.c,d=(X-x)**2+(Y-y)**2;if(d<bd){bd=d;b=[X,Y];}}return b;}
  flat(l,a,b){ // cheapest way across one grid
    const g=this.L[l],{nx,ny,w}=g,n=nx*ny,A=this.near(l,...a),B=this.near(l,...b),I=p=>{const [i,j]=this.cell(l,...p);return j*nx+i;},s=I(A),e=I(B),G=new Float32Array(n).fill(1e9),P=new Int32Array(n).fill(-1),ex=e%nx,ey=e/nx|0;
    const hk=[],hv=[];const push=(k,v)=>{let i=hk.length;hk.push(k);hv.push(v);while(i){const p=(i-1)>>1;if(hk[p]<=k)break;hk[i]=hk[p];hv[i]=hv[p];i=p;}hk[i]=k;hv[i]=v;};
    const pop=()=>{const r=hv[0],k=hk.pop(),v=hv.pop(),n=hk.length;if(n){let i=0;for(;;){let c=2*i+1;if(c>=n)break;if(c+1<n&&hk[c+1]<hk[c])c++;if(hk[c]>=k)break;hk[i]=hk[c];hv[i]=hv[c];i=c;}hk[i]=k;hv[i]=v;}return r;};
    const done=new Uint8Array(n);G[s]=0;push(0,s);while(hk.length){const q=pop();if(done[q])continue;done[q]=1;if(q===e)break;const x=q%nx,y=q/nx|0;
      for(let dy=-1;dy<2;dy++)for(let dx=-1;dx<2;dx++)if(dx||dy){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=nx||Y>=ny)continue;const r=Y*nx+X;if(!w[r]||done[r]||(dx&&dy&&(!w[y*nx+X]||!w[Y*nx+x])))continue;const c=G[q]+hypot(dx,dy)*(w[q]+w[r])/40;if(c<G[r]){G[r]=c;P[r]=q;push(c+hypot(X-ex,Y-ey),r);}}}
    const C=[];for(let q=e;q>=0;q=P[q])C.push([g.o[0]+(q%nx+.5)*g.c,g.o[1]+((q/nx|0)+.5)*g.c]);C.reverse();
    let O=C.map(p=>p.slice());for(let k=0;k<26;k++)for(let i=1;i<O.length-1;i++){const x=(O[i-1][0]+O[i][0]*2+O[i+1][0])/4,y=(O[i-1][1]+O[i][1]*2+O[i+1][1])/4;if(this.ok(l,x,y))O[i]=[x,y];}
    if(this.ok(l,...b))O.push(b);return O.map(p=>({x:p[0],y:p[1],l,h:this.height(l,...p)}));}
  route(l0,a,l1,b){let R=[],l=l0,p=a;const up=l1>l0;while(l!==l1){
      if(l===0||(l===1&&!up)){const A=up?this.door.out:this.door.in,B=up?this.door.in:this.door.out;R.push(...this.flat(l,p,A));const n=10;for(let i=1;i<n;i++){const x=lerp(A[0],B[0],i/n),y=lerp(A[1],B[1],i/n),r=hypot(x-this.tw[0],y-this.tw[1]);R.push({x,y,l:r>2.55?0:1,h:lerp(up?this.height(0,...A):this.F[0],up?this.F[0]:this.height(0,...B),up?min(1,i/n*2):max(0,i/n*2-1)),door:1});}p=B;l=up?1:0;}
      else{const S=this.st[up?l-1:l-2],q=up?S.a:S.b,o=up?S.b:S.a;R.push(...this.flat(l,p,q));const pts=S.pts.map(c=>({x:c[0],y:c[1],l:c[2]>.5?S.k+2:S.k+1,h:lerp(S.z0,S.z1,c[2]),st:S.k,t:c[2]}));if(!up)pts.reverse();R.push(...pts);p=o;l+=up?1:-1;}}
    R.push(...this.flat(l,p,b));let s=0;const O=[];for(const q of R){const z=O[O.length-1];if(z){const d=hypot(q.x-z.x,q.y-z.y);if(d<1e-3)continue;s+=d;}q.s=s;O.push(q);}
    O.len=s;return O;}
  sample(R,s){s=clamp(s,0,R.len);let a=0,b=R.length-1;while(b-a>1){const m=(a+b)>>1;if(R[m].s<=s)a=m;else b=m;}const A=R[a],B=R[b]||A,t=B.s>A.s?(s-A.s)/(B.s-A.s):0;return {x:lerp(A.x,B.x,t),y:lerp(A.y,B.y,t),h:lerp(A.h,B.h,t),l:t<.5?A.l:B.l,st:A.st!==undefined&&B.st!==undefined?A.st:undefined,t:A.t!==undefined&&B.t!==undefined?lerp(A.t,B.t,t):0,door:A.door||B.door,dx:B.x-A.x,dy:B.y-A.y,slope:B.s>A.s?(B.h-A.h)/(B.s-A.s):0};}
  foot(q,x,y){ // floor height right under a foot
    if(q.st!==undefined){const S=this.st[q.st],a=atan2(y-this.tw[1],x-this.tw[0]);let d=((a-this.ad)*180/PI%360+360)%360;const t=(292-d)/120;if(t<0)return S.z0;if(t>=1)return S.z1;return S.z0+(Math.floor(t*S.N)+1)*(S.z1-S.z0)/S.N;}
    if(q.door)return q.h;return this.height(q.l,x,y,true);}
}

// ---- models
// How the joints bend the points. The usual way looks every joint up in a picture, sixteen look-ups a point, which an old iPad is very slow at; here they are simply handed over.
const bend=(v,n)=>v.replace('#include <skinning_pars_vertex>',`uniform mat4 bU[${n}];uniform mat4 bindMatrixInverse;mat4 bM;`).replace('#include <skinbase_vertex>','bM=bindMatrixInverse*(skinWeight.x*bU[int(skinIndex.x)]+skinWeight.y*bU[int(skinIndex.y)]+skinWeight.z*bU[int(skinIndex.z)]+skinWeight.w*bU[int(skinIndex.w)]);')
  .replace('#include <skinnormal_vertex>','objectNormal=(bM*vec4(objectNormal,0.)).xyz;').replace('#include <skinning_vertex>','transformed=(bM*vec4(transformed,1.)).xyz;');
const joints=(m,sk)=>{const f=m.onBeforeCompile,n=sk.bones.length;if(!sk.boneTexture)sk.computeBoneTexture();const bU=sk.bU||(sk.bU={value:sk.boneMatrices.subarray(0,n*16)});m.onBeforeCompile=(s,r)=>{f(s,r);s.uniforms.bU=bU;s.vertexShader=bend(s.vertexShader,n);};return m;};
// keep only the points a model still uses, in the order they are drawn
const trim=(g,...ix)=>{const n=g.attributes.position.count,map=new Int32Array(n).fill(-1),use=[];for(const a of ix){const q=a.array;for(let i=0;i<q.length;i++){let k=map[q[i]];if(k<0){k=map[q[i]]=use.length;use.push(q[i]);}q[i]=k;}}
  for(const k in g.attributes){const a=g.attributes[k],z=a.itemSize,y=z===3&&a.array.BYTES_PER_ELEMENT===1?4:z,b=new a.array.constructor(use.length*y);for(let i=0;i<use.length;i++)for(let c=0;c<z;c++)b[i*y+c]=a.array[use[i]*z+c];g.setAttribute(k,new THREE.BufferAttribute(b,y,a.normalized));}return use.length;};
function skinned(D,buf,name,bones,root,mats){
  const U8=([o,n])=>new Uint8Array(buf,o,n),U16=([o,n])=>new Uint16Array(buf,o,n/2),n=D.nv,q=U16(D.pos),p=new Float32Array(n*3);for(let i=0;i<n*3;i++){const k=i%3;p[i]=D.lo[k]+q[i]/65535*(D.hi[k]-D.lo[k]);}
  const g=new THREE.BufferGeometry(),A=(k,a,s,z)=>g.setAttribute(k,new THREE.BufferAttribute(a,s,z));A('position',p,3);A('normal',new Int8Array(buf,...D.nrm),3,true);A('uv',U16(D.uv),2,true);const few=k=>{const s=atob(D.lod[k]),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return new THREE.BufferAttribute(new Uint16Array(u.buffer),1);};g.setIndex(few(0));A('skinIndex',U8(D.si),4);A('skinWeight',U8(D.sw),4,true);
  if(name==='francis'){const si=U8(D.si),sw=U8(D.sw),z=new Float32Array(n);for(let i=0;i<n;i++){let a=0;for(let k=0;k<4;k++)if(/^(sh|el|hand)/.test(D.bones[si[i*4+k]]))a+=sw[i*4+k]/255;z[i]=a;}A('arm',z,1);const o=U16(D.slP),d=new Float32Array(n*3);for(let i=0;i<n*3;i++){const k=i%3;d[i]=D.lo[k]+o[i]/65535*(D.hi[k]-D.lo[k]);}A('slU',new Int16Array(buf,D.slU[0],D.slU[1]/2),4,true);}
  const far=few(1);if(D.fur)A('fur1',U8(D.fur),1,false);trim(g,g.index,far);
  const T=new THREE.TextureLoader(),tx=(k,s)=>{const t=T.load(name+'_'+k+'.jpg');t.flipY=false;t.anisotropy=8;if(s)t.colorSpace=THREE.SRGBColorSpace;return t;};
  const m=lit(new THREE.MeshLambertMaterial({map:tx('map',1),normalMap:tx('normalMap')}),mats),mesh=new THREE.SkinnedMesh(g,name==='francis'?summer(m,D.slW):m);mesh.frustumCulled=false;root.add(mesh);root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(D.bones.map(b=>bones[b]),D.bones.map(b=>new THREE.Matrix4().fromArray(D.inv[b]))),new THREE.Matrix4());{const h=new THREE.BufferGeometry();for(const k of['position','normal','skinIndex','skinWeight'])h.setAttribute(k,g.attributes[k]);h.setIndex(far);const s=new THREE.SkinnedMesh(h,m);s.frustumCulled=false;s.layers.set(6);s.bind(mesh.skeleton,mesh.bindMatrix);(mesh.parent||root).add(s);}   // a plainer body that only casts the shadow
  joints(mesh.material,mesh.skeleton);
  // soft fur: two thin layers standing off the body where his coat is long, built as one small mesh so the two of them cost a single extra draw
  if(D.fur){const fu=g.attributes.fur1.array,I=g.index.array,K=new Map(),vs=[],ix=[];for(let k=0;k<I.length;k+=3){const t=[I[k],I[k+1],I[k+2]];if(Math.max(fu[t[0]],fu[t[1]],fu[t[2]])<32)continue;for(const v of t){let q=K.get(v);if(q===undefined){q=vs.length;K.set(v,q);vs.push(v);}ix.push(q);}}
    const N=vs.length,h=new THREE.BufferGeometry(),P=new Float32Array(N*6),F2=new Float32Array(N*4),out=[.020,.042];for(const [k,z,nz]of[['normal',4,true],['uv',2,true],['skinIndex',4,false],['skinWeight',4,true]]){const a=g.attributes[k],b=new a.array.constructor(N*2*z);for(let l=0;l<2;l++)vs.forEach((v,i)=>{for(let c=0;c<z;c++)b[(l*N+i)*z+c]=a.array[v*z+c];});h.setAttribute(k,new THREE.BufferAttribute(b,z,nz));}
    const nn=g.attributes.normal.array;for(let l=0;l<2;l++)vs.forEach((v,i)=>{const f=fu[v]/255,o=(l*N+i);for(let c=0;c<3;c++)P[o*3+c]=g.attributes.position.array[v*3+c]+nn[v*4+c]/127*out[l]*f-(c===1?out[l]*.35*f:0);F2[o*2]=f;F2[o*2+1]=l;});
    h.setAttribute('position',new THREE.BufferAttribute(P,3));h.setAttribute('fur',new THREE.BufferAttribute(F2,2));h.setIndex(ix.concat(ix.map(v=>v+N)));
    const f=lit(new THREE.MeshLambertMaterial({map:m.map}),mats),was=f.onBeforeCompile;f.onBeforeCompile=(s,r)=>{was(s,r);
      s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 fur;varying vec3 fP;varying vec2 fL;').replace('#include <begin_vertex>','#include <begin_vertex>\nfP=position;fL=fur;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 fP;varying vec2 fL;float fh(vec3 p){p=fract(p*vec3(.1031,.1030,.0973)+.1);p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}`)
        .replace('#include <clipping_planes_fragment>',`{vec3 q=fP*vec3(29.,21.,29.);float h=fh(floor(q)),d=length((fract(q)-.5)*vec3(1.,.75,1.));if(fL.x<.12||h*(1.-d*mix(.55,.9,fL.y))<mix(.36,.60,fL.y))discard;}`).replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=mix(1.05,1.13,fL.y);')
        .replace(/castSun\(cW\)/g,'0.');};f.customProgramCacheKey=()=>'fur';joints(f,mesh.skeleton);
    const o=new THREE.SkinnedMesh(h,f);o.name='fur';o.frustumCulled=false;o.bind(mesh.skeleton,mesh.bindMatrix);(mesh.parent||root).add(o);g.deleteAttribute('fur1');}
  return mesh;}
function lit(m,u){m.onBeforeCompile=s=>{Object.assign(s.uniforms,cast,env,u);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 cW;').replace('#include <project_vertex>','#include <project_vertex>\ncW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 cW;uniform float uSun;uniform vec3 uFill,uTint;'+ENV+CAST).replace('#include <fog_fragment>','gl_FragColor.rgb=hazy(gl_FragColor.rgb,distance(cameraPosition,cW));').replace('#include <map_fragment>','#include <map_fragment>\nfloat gy=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(vec3(gy),diffuseColor.rgb,uTint.y)*uTint.x+uTint.z;')
      .replace('#include <lights_fragment_begin>',THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );','$&directLight.color*=uSun'+(m.map?'*(1.-.85*castSun(cW))':'')+';'))
      .replace('#include <opaque_fragment>','float rim=pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.);outgoingLight+=diffuseColor.rgb*(uFill*(.65+.35*normal.y)+vec3(1.,.75,.5)*rim*(.25+.55*uSun));\n#include <opaque_fragment>');};return m;}
// shirt sleeves all year: what is left of his wardrobe when there are no seasons, which is a great deal less to work out for every dot of him
// his eyes are drawn straight onto his own skin, where they have always been, so that they can look about and close
export const gaze={eL:{value:new THREE.Vector2()},eB:{value:0}};
function summer(m,WR){const wr=WR.toFixed(4),base=m.onBeforeCompile;m.customProgramCacheKey=()=>'summer';m.onBeforeCompile=s=>{base(s);Object.assign(s.uniforms,gaze);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float arm;attribute vec4 slU;varying vec4 bQ;varying vec3 eP;').replace('#include <begin_vertex>','#include <begin_vertex>\neP=position;bQ=vec4(abs(position.x),position.y,arm,step(.5,slU.w)*slU.x);');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 bQ;varying vec3 eP;uniform vec2 eL;uniform float eB;').replace('#include <map_fragment>',`#include <map_fragment>
      {float lm=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.57,.42)*(.72+.28*smoothstep(.5,.8,bQ.z)),smoothstep(.50,.53,bQ.z)*step(bQ.w,${wr})*step(lm,.30)*step(.12,bQ.x)*step(.10,bQ.y)*(1.-smoothstep(.2,.3,lm)));}
      if(eP.z>.09&&abs(eP.y-.6915)<.040){float sd=sign(eP.x);vec2 q=vec2(eP.x-sd*.0685,eP.y-.6915);float aa=max(fwidth(eP.y),.0004);
        float w=length(q/vec2(.0222,.0275)),top=mix(1.3,-.62,eB)-.0*q.x,ly=q.y/.0275+.34*pow(q.x/.0222,2.)*eB*-1.,A=aa/.025;
        float in1=1.-smoothstep(1.-A,1.+A,w),open=1.-smoothstep(top-A,top+A,ly);vec3 c=diffuseColor.rgb;c=mix(c,c*vec3(.62,.50,.44),(1.-smoothstep(1.02,1.02+.13+A,w))*open*(1.-smoothstep(.6,.9,eB)));
        vec3 e=vec3(.93,.915,.87)*(1.-.22*smoothstep(.35,1.,q.y/.0275));vec2 pq=q-vec2(-sd*.0036+eL.x*.0060,eL.y*.0042);float pd=length(pq/vec2(.0140,.0212));
        e=mix(e,mix(vec3(.020,.010,.007),vec3(.008,.004,.003),smoothstep(1.,.2,pd)),1.-smoothstep(1.-A*1.6,1.+A*1.6,pd));
        e=mix(e,vec3(1.),1.-smoothstep(1.-.3-A,1.+A,length((pq-vec2(.0038,.0098))/vec2(.0036,.0042))));
        c=mix(c,e,in1*open*(1.-smoothstep(.78,.95,eB)));float ln=(1.-smoothstep(.05,.10+A,abs(ly-top)))*smoothstep(.45,.8,eB)*(1.-smoothstep(.92,1.02,abs(q.x)/.0222));c=mix(c,vec3(.030,.016,.010),ln);diffuseColor.rgb=c;}`);};return m;}
// Francis dresses for the season: shirt sleeves down in spring, an open tweed jacket in autumn, a pea coat and mittens in winter
function dressed(m,WR){const wr=WR.toFixed(4);const base=m.onBeforeCompile;m.customProgramCacheKey=()=>'dressed';m.onBeforeCompile=s=>{base(s);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float arm;attribute vec3 slP,slN;attribute vec4 slU;varying vec3 bP;varying float bA;varying vec4 bS;uniform vec4 uO;').replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal=normalize(mix(objectNormal,slN,uO.x+uO.z+uO.w));').replace('#include <begin_vertex>',`#include <begin_vertex>
      bP=position;bA=arm;bS=slU;transformed=mix(position,slP,uO.x+uO.z+uO.w);{float slv=slU.w*step(slU.x,${wr}+.004),mit=slU.w-slv,body=(1.-smoothstep(.40,.47,position.y))*smoothstep(-.19,-.15,position.y)*(1.-slU.w);
      float sk=1.-slU.w;transformed+=objectNormal*(uO.x*slv*.002+uO.z*(max(slv*.008,body*.014)+.030*sk*smoothstep(-.02,-.13,position.y)*smoothstep(-.21,-.17,position.y))+uO.w*(max(slv*.017,body*.030)+.036*sk*smoothstep(-.02,-.15,position.y)*smoothstep(-.25,-.21,position.y)+.010*mit));}`);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 bP;varying float bA;varying vec4 bS;uniform vec4 uO;').replace('#include <normal_fragment_maps>','vec3 nS=normal;\n#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nS,.75*(uO.x+uO.z+uO.w)*step(.5,bS.w)*step(bS.x,'+wr+')));').replace('#include <map_fragment>',`#include <map_fragment>
      {vec3 o=diffuseColor.rgb,p=bP;float a=smoothstep(.35,.6,bA),lm=dot(o,vec3(.3,.6,.1)),ax=abs(p.x);float skin=smoothstep(.45,.62,o.r-o.b)*step(.18,o.g),cream=smoothstep(.38,.5,o.g)*(1.-smoothstep(.30,.42,o.r-o.b)),red=step(o.g,.13)*step(.28,o.r);
      float tor=(1.-a)*(1.-smoothstep(.455,.475,p.y)),on=smoothstep(.45,.55,bS.w),hand=on*smoothstep(${wr}-.002,${wr}+.002,bS.x),slv=max(max(on-hand,smoothstep(.46,.50,bA)*(1.-hand)*step(.10,p.y)),step(.150,ax)*step(p.z,.088)*step(.10,p.y)*step(p.y,.47)*smoothstep(.13,.20,lm)),cuff=on*(1.-hand)*smoothstep(${wr}-.036,${wr}-.033,bS.x);a=max(on,slv);tor=(1.-max(slv,hand))*(1.-smoothstep(.455,.475,p.y));
      // spring
      float an=atan(bS.z,bS.y)/6.2832;vec2 cu=on>.5?vec2(an*9.,bS.x*17.):vec2((p.x+p.z)*17.,p.y*17.);vec3 ck=mix(vec3(.62,.76,.90),vec3(.25,.44,.70),.5*step(.5,fract(cu.y))+.5*step(.5,fract(cu.x)));float sh=max(slv,cream*step(p.y,.52)*step(-.25,p.y));vec3 sp=mix(o,ck*(.75+.25*min(1.,lm*1.5))*(1.-.12*cuff)*(1.-.35*cuff*(1.-smoothstep(.0,.004,bS.x-${wr}+.036))),sh);sp=mix(sp,vec3(.05,.085,.17)*(.55+5.*lm),tor*step(.02,p.y)*step(lm,.14)*(1.-red));
      // autumn: open at the front
      float gap=.060+.16*max(0.,p.y-.05)*(1.-smoothstep(.40,.47,p.y)),fr=step(0.,p.z),open=fr*(1.-smoothstep(gap,gap+.004,ax)),hemA=smoothstep(-.185,-.180,p.y);
      float tw=.90+.16*step(.5,fract(p.y*42.+.5*floor(fract((p.x+p.z)*21.)*2.)));vec3 tc=vec3(.300,.205,.090)*tw;tc*=1.-.42*(1.-smoothstep(gap+.030,gap+.036,ax))*fr*step(.12,p.y);tc*=1.-.3*cuff;float ca=max(tor*hemA*(1.-open),slv);vec3 au=mix(mix(o,vec3(.80,.42,.05)*(.5+2.2*lm),red*step(.35,p.y)),tc,ca);
      // winter: buttoned up
      float hemW=smoothstep(-.225,-.220,p.y),cw=max(tor*hemW,slv);vec3 wc=vec3(.030,.052,.105)*(.92+.14*tw);float seam=fr*(1.-smoothstep(.002,.006,abs(p.x-.085)))*step(p.y,.36);wc*=1.-.45*seam-.3*cuff;float by=(fract((p.y+.12)/.115)-.5)*.115,bt=1.-smoothstep(.014,.018,length(vec2(ax-.052,by)));wc=mix(wc,vec3(.75,.50,.14),bt*fr*(1.-a)*step(p.y,.37)*step(-.12,p.y));
      vec3 wi=mix(o,wc,cw);wi=mix(wi,vec3(.50,.045,.035)*(.85+.3*step(.5,fract(p.y*50.))),hand);
      o=mix(o,vec3(.80,.57,.42)*(.72+.28*smoothstep(.5,.8,bA)),smoothstep(.50,.53,bA)*(1.-hand)*step(lm,.30)*step(.12,ax)*step(.10,p.y)*(1.-smoothstep(.2,.3,lm)));
      diffuseColor.rgb=o*uO.y+sp*uO.x+au*uO.z+wi*uO.w;}`);};return m;}
const O3=()=>new THREE.Object3D();
function makeFrancis(D,buf,mats){
  const root=new THREE.Group(),hip=new THREE.Group(),torso=new THREE.Group(),head=new THREE.Group();root.rotation.order='YXZ';hip.position.y=.385;root.add(hip);hip.add(torso);head.position.y=.352;torso.add(head);const B={hip,torso,head},arms=[],legs=[],feet=[];
  for(const s of[-1,1]){const t=s<0?'L':'R',sh=new THREE.Bone(),el=new THREE.Bone(),hb=new THREE.Bone(),h=new THREE.Bone(),kn=new THREE.Bone(),ft=new THREE.Group();sh.position.set(s*.14,.29,0);torso.add(sh);el.position.y=-.136;sh.add(el);hb.position.y=-.126;el.add(hb);h.position.set(s*.066,-.01,0);hip.add(h);kn.position.y=-.17;h.add(kn);ft.position.y=-.15;kn.add(ft);
    arms.push({sh,el,s});legs.push({h,kn,s});feet.push(ft);Object.assign(B,{['sh'+t]:sh,['el'+t]:el,['hand'+t]:hb,['h'+t]:h,['kn'+t]:kn,['foot'+t]:ft});}
  const mesh=skinned(D,buf,'francis',B,root,mats);
  const wool=lit(new THREE.MeshStandardMaterial({color:'#b3261e',roughness:.95}),mats),stripe=lit(new THREE.MeshStandardMaterial({color:'#f0e2c4',roughness:.95}),mats),scarf=new THREE.Group();{const ad=(g,m,x,y,z,rx=0,rz=0,s=[1,1,1])=>{const q=new THREE.Mesh(g,m);q.position.set(x,y,z);q.rotation.set(rx,0,rz);q.scale.set(...s);q.layers.enable(1);scarf.add(q);return q;};
    ad(new THREE.TorusGeometry(.083,.030,10,28),wool,0,.335,.004,PI/2+.10,0,[1,.98,1.15]);const tail=new THREE.BoxGeometry(.052,.15,.018,1,4,1);ad(tail,wool,.045,.255,.122,-.10,.10);ad(new THREE.BoxGeometry(.053,.018,.020),stripe,.041,.205,.128,-.10,.10);ad(new THREE.BoxGeometry(.053,.018,.020),stripe,.038,.236,.125,-.10,.10);ad(new THREE.SphereGeometry(.032,12,10),wool,.047,.327,.105);scarf.visible=false;torso.add(scarf);}
  return {scarf,root,hip,torso,head,arms,legs,feet,mesh,lids:c=>{gaze.eB.value=c;}};}
function makeBasil(D,buf,mats){
  const J=D.joints,root=new THREE.Group(),B={},body=new THREE.Group(),core=new THREE.Group(),neck=new THREE.Group(),head=new THREE.Group();root.rotation.order='YXZ';body.position.y=.105;root.add(body);body.add(core);B.body=core;neck.position.fromArray(J.head);core.add(neck);neck.add(head);B.head=head;
  const tail=[],rt=[],tr=new THREE.Group();body.add(tr);{let p=tr,q=core;for(let i=0;i<D.nt;i++){const s=O3();p.add(s);tail.push(s);p=s;const b=new THREE.Bone();b.position.fromArray(i?J.tailSeg[i-1]:J.tailBase);q.add(b);rt.push(b);B['tail'+i]=b;q=b;}}
  const legs={},fix=[];for(const n of['fl','fr','rl','rr']){const q=J.legs[n],lf=new THREE.Group(),h=new THREE.Bone(),kn=new THREE.Bone();lf.position.fromArray(q.h);core.add(lf);fix.push(lf);lf.add(h);kn.position.fromArray(q.k);h.add(kn);legs[n]={h,kn,front:q.front};B[n+'h']=h;B[n+'k']=kn;}
  const mesh=skinned(D,buf,'basil',B,root,mats);
  const sync=()=>{const up=clamp(-body.rotation.x/.9,0,1);core.rotation.x=.42*up;core.position.y=-.03*up;for(const l of fix)l.rotation.x=-.42*up;neck.rotation.x=.75-.2*up;neck.position.y=J.head[1]-.02;for(let i=0;i<rt.length;i++){rt[i].rotation.z=tail[i].rotation.y*.7;rt[i].rotation.x=i?0:(.3-(-tr.rotation.x-.35)/.8)*.25-.21*up;}};
  const scarf=new THREE.Mesh(new THREE.TorusGeometry(.052,.017,8,22),lit(new THREE.MeshStandardMaterial({color:'#b3261e',roughness:.95}),mats));scarf.position.fromArray(J.head);scarf.position.z-=.012;scarf.position.y-=.018;scarf.rotation.x=.75;scarf.layers.enable(1);scarf.visible=false;core.add(scarf);
  // his eyes: two glossy domes that look about, widen in the dark, blink, and shut when he sleeps
  const eye={look:{value:new THREE.Vector2()},shut:{value:0},wide:{value:0}},em=new THREE.ShaderMaterial({uniforms:{...eye,...env},vertexShader:'varying vec2 p;varying float s;void main(){p=position.xy;s=modelMatrix[0][0];gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`${ENV}${MOON}varying vec2 p;uniform vec2 look;uniform float shut,wide;void main(){vec2 q=p;float r=length(q);
      vec3 rim=vec3(.085,.055,.045),c;vec2 i=q-look*.20;float d=length(i);c=mix(vec3(.90,.84,.36),vec3(.47,.66,.25),smoothstep(.15,.80,d));c*=.80+.35*smoothstep(.5,-.7,q.y);c=mix(c,rim,smoothstep(.72,.86,d));
      float w=mix(.44,.74,wide);float pu=length(i*vec2(.62/w,.62/mix(.60,.76,wide)));c=mix(c,vec3(.03,.022,.02),smoothstep(.66,.58,pu));
      c=mix(c,vec3(1.),smoothstep(.20,.15,length(q-vec2(-.26,.34))));c=mix(c,vec3(.95),.75*smoothstep(.11,.07,length(q-vec2(.27,-.28))));c=mix(c,rim,smoothstep(.84,.90,r));
      // lids: the top one does most of the work
      float top=mix(1.05,-.34,shut)-.16*q.x*q.x*(1.-shut)+.30*q.x*q.x*shut,bot=mix(-1.1,-.40,shut)+.30*q.x*q.x*shut;float ln=smoothstep(.11,.06,abs(q.y-top))*step(.02,shut);if((q.y>top||q.y<bot)&&ln<.5)discard;c=mix(c,rim,ln);   // where a lid is down, his own fur shows
      
      float k=mix(1.,mix(.46,.86,uLm),uN);gl_FragColor=vec4(dull(c*k*mix(vec3(1.),vec3(1.03,.92,.82),uW),.25),1.);}`});
  const eg=new THREE.SphereGeometry(1,18,8,0,TAU,0,PI/2).rotateX(PI/2);for(const s of[-1,1]){const o=new THREE.Mesh(eg,em),c=V3(s*.160,.510,.497),nn=V3(s*.36,.11,.80).normalize();c.addScaledVector(nn,-.002);o.position.set(c.x*.185,c.y*.185-.037,c.z*.185-.0481);o.scale.set(.099*.185,.116*.185,.054*.185);o.quaternion.setFromUnitVectors(V3(0,0,1),nn);head.add(o);}
  return {scarf,root,body,head,tail,tr,legs,mesh,sync,eye};}

// ---- Francis's body: legs come from planted feet, everything above follows the step
function poseUpper(m,ph,w,climb,t,look){const sw=sin(ph),id=1-w;
  m.hip.rotation.z=-.07*sw*w;m.hip.rotation.y=-.12*sw*w;m.hip.position.x=.02*sw*w+.008*sin(t*.45)*id;
  m.torso.rotation.x=.05*w+.13*climb*w;m.torso.rotation.y=.2*sw*w;m.torso.rotation.z=.08*sw*w+.014*sin(t*.45)*id;m.torso.scale.set(1+.009*sin(t*1.9+.4)*id,1+.012*sin(t*1.9)*id+.012*cos(ph*2+.6)*w,1);
  for(const A of m.arms){const s=A.s,p=ph+(s>0?0:PI),q=sin(p),g=sin(p-.5);A.sh.rotation.set(.62*q*w+.05*sin(t*1.3+s)*id,-s*.16*q*w,s*(.19+.03*id+.03*abs(q)*w)+.03*s*sin(t*.8)*id);A.el.rotation.set(-(.28+.5*max(0,-g)*w+.12*max(0,g)*w)-.12*id-.04*sin(t*1.1+s)*id,0,0);}
  m.head.rotation.set(-.05*climb+.02*sin(t*1.1)*id+.035*cos(ph*2-.9)*w-.1*min(1,w+.4),look*.8,-m.torso.rotation.z*.65+.012*sin(t*.6)*id);m.torso.rotation.y+=look*.18;}
const UPT=1,eu=new THREE.Euler(),qa=new THREE.Quaternion(),qb=new THREE.Quaternion(),ZZ=new THREE.Vector3(0,0,1),YY=new THREE.Vector3(0,1,0);
const GEST={ // small things he does when he stops: [right arm, left arm] as shoulder x,z and elbow x,z
  wave:(m,k,t)=>{const A=m.arms[1];const q=sin(t*8.5);mixR(A.sh,k,-1.3,-.4,1.62+.06*q);mixR(A.el,k,-1.05+.32*q,0,0);m.torso.rotation.z-=.04*k;m.head.rotation.z-=.07*k;},
  look:(m,k,t)=>{const A=m.arms[1];mixR(A.sh,k,-1.78,-1,.72);mixR(A.el,k,-1.12,0,0);m.head.rotation.y+=k*.45*sin(t*.7);m.torso.rotation.y+=k*.18*sin(t*.7);},
  hips:(m,k)=>{for(const A of m.arms){mixR(A.sh,k,.35,0,A.s*.75);mixR(A.el,k,-.5,0,-A.s*1.35);}m.torso.rotation.x-=.06*k;m.head.rotation.x-=.05*k;},
  // an arm lifted out to the side and up. Past shoulder height it turns over, as a real one does, so the palm ends up facing in
  up:(A,k,th,fw=0,bend=.10)=>{const tw=A.s*PI*UPT*ss((th-1.15)/1.3);eu.set(-fw,0,0);qa.setFromEuler(eu);qb.setFromAxisAngle(ZZ,A.s*th);qa.multiply(qb).multiply(qb.setFromAxisAngle(YY,tw*.5));A.sh.quaternion.slerp(qa,k);qa.setFromAxisAngle(YY,tw*.5);eu.set(-bend,0,0);qa.multiply(qb.setFromEuler(eu));A.el.quaternion.slerp(qa,k);},
  stretch:(m,k,t)=>{for(const A of m.arms)GEST.up(A,k,2.72+.05*sin(t*2),.05,.12);m.torso.rotation.x-=.10*k;m.head.rotation.x-=.16*k;},
  think:(m,k,t)=>{const A=m.arms[1],B=m.arms[0];mixR(A.sh,k,-.75,0,-.25);mixR(A.el,k,-2.0,0,-.35);mixR(B.sh,k,-.45,0,.25);mixR(B.el,k,-1.45,0,.75);m.head.rotation.x+=.08*k;m.head.rotation.z+=.07*k*sin(t*.8);},
  lever:(m,k,t)=>{const A=m.arms[1];m.torso.rotation.x+=.30*k;m.torso.rotation.y-=.12*k;mixR(A.sh,k,-1.05,0,-.05);mixR(A.el,k,-.45,0,0);m.head.rotation.x+=.05*k;m.down=.03*k;},
  stoop:(m,k,t)=>{m.torso.rotation.x+=.62*k;m.head.rotation.x+=.1*k;for(const A of m.arms){mixR(A.sh,k,-.85-.18*sin(t*2.6+A.s),0,A.s*.12);mixR(A.el,k,-.35-.2*sin(t*2.6+A.s),0,0);}m.down=.05*k;}};
function mixR(b,k,x,y,z){b.rotation.set(lerp(b.rotation.x,x,k),lerp(b.rotation.y,y,k),lerp(b.rotation.z,z,k));}
const _v=V3(),_p=V3();
function legIK(m,i,tgt,yawRel,roll){const L=m.legs[i],a=.17,b=.15;_v.copy(tgt);m.hip.worldToLocal(_v).sub(L.h.position);const d=clamp(_v.length(),.1,a+b-.0008);const z=Math.asin(clamp(_v.x/d,-.6,.6)),x=atan2(-_v.z,-_v.y),A=Math.acos(clamp((a*a+d*d-b*b)/(2*a*d),-1,1)),K=Math.acos(clamp((a*a+b*b-d*d)/(2*a*b),-1,1));
  L.h.rotation.set(x-A,0,z);L.kn.rotation.x=PI-K;m.feet[i].rotation.set(-(x-A)-(PI-K)+roll,yawRel,-z*.8);}

export async function makeLife({parts,env,game,scene,renderer,sun,G,day,say,lamps}){
  const [meta,buf]=await pack('life-pack'),nav=new Nav(meta,buf);
  // key light and sky for the two of them; the island itself carries baked light
  const key=new THREE.DirectionalLight('#ffd3a0',3.1);key.position.copy(sun).multiplyScalar(50);const hemi=new THREE.HemisphereLight('#a9cdf2','#8a7a4c',1.25),K=[['#ffd3a0','#ff9a55','#7f9df0'],['#a9cdf2','#c79ab4','#3c5aa8'],['#8a7a4c','#8a5a40','#1c2748']].map(a=>a.map(c=>new THREE.Color(c)));scene.add(key,key.target,hemi);const mood=()=>{const n=day.night,w=day.warm,f=(c,k)=>c.copy(k[0]).lerp(k[1],w).lerp(k[2],n);f(key.color,K[0]);f(hemi.color,K[1]);f(hemi.groundColor,K[2]);const gl=game.sky?game.sky.gloom:0,z=env.uZ.value;key.intensity=lerp(3.1,.95,n)*(1-.72*gl);hemi.intensity=lerp(1.25,.62,n)*(1-.12*gl)+z*1.4;};renderer.toneMapping=THREE.NeutralToneMapping;renderer.toneMappingExposure=1.25;
  const uF={uSun:{value:1},uFill:{value:V3()},uTint:{value:V3(1.28,1.12,.006)}},uB={uSun:{value:1},uFill:{value:V3()},uTint:{value:V3(1.25,1.06,.01)}};const uP={uSun:uF.uSun,uFill:{value:V3()},uTint:uF.uTint};   // the things they use have a light of their own
  for(const k in meta.lod)meta[k].lod=meta.lod[k];const F=makeFrancis(meta.francis,buf,uF),B=makeBasil(meta.basil,buf,uB);for(const c of[F,B]){c.root.scale.setScalar(SCALE);scene.add(c.root);}
  // front door on its hinge
  const dd=meta.door,dg=new THREE.BufferGeometry();dg.setAttribute('position',new THREE.BufferAttribute(new Float32Array(buf,...dd.p),3));dg.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(buf,...dd.u),2));dg.setIndex(new THREE.BufferAttribute(new Uint16Array(buf,...dd.i),1));
  const door=new THREE.Mesh(dg,G.tower.material);door.position.set(dd.at[0],dd.at[2],-dd.at[1]);door.rotation.y=dd.rz;scene.add(door);{const ix=G.tower.geometry.index;for(const n of new Uint32Array(buf,...dd.hide))ix.array.fill(0,n*3,n*3+3);ix.needsUpdate=true;const jp=G.interior.geometry.attributes.position,jv=new Uint32Array(buf,...meta.joists);for(let i=0;i<jv.length;i+=2)jp.array[jv[i]*3+1]=jv[i+1];jp.needsUpdate=true;}let doorA=0;
  // shadow maps
  const rt=new THREE.WebGLRenderTarget(1024,512,{type:THREE.HalfFloatType,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,generateMipmaps:false});cast.cM.value=rt.texture;cast.cS.value.copy(sun);cast.cR.value.crossVectors(V3(0,1,0),sun).normalize();cast.cU.value.crossVectors(sun,cast.cR.value);
  const sc=new THREE.OrthographicCamera(-1.7,1.7,1.7,-1.7,.1,30);sc.layers.set(6);const uC={value:V3()},dm=new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{c:uC,s:{value:sun},bU:{value:F.mesh.skeleton.bU.value}},vertexShader:bend('varying vec3 w;\n#include <common>\n#include <skinning_pars_vertex>\nvoid main(){\n#include <skinbase_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\nw=(modelMatrix*vec4(transformed,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',17),fragmentShader:'varying vec3 w;uniform vec3 c,s;void main(){gl_FragColor=vec4(dot(w-c,s),0.,0.,1.);}'});const clr=new THREE.Color(-90,0,0),old=new THREE.Color();
  let turn=0;const shadows=()=>{turn++;scene.updateMatrixWorld();const vis=[F,B].map(c=>c.root.visible),r=renderer,a=r.getClearAlpha(),au=r.autoClear;r.getClearColor(old);const bg=scene.background;scene.background=null;scene.overrideMaterial=dm;r.setRenderTarget(rt);r.setClearColor(clr,1);r.autoClear=false;
    [cast.cA,cast.cB].forEach((u,i)=>{if(turn>4&&turn%2!==i)return;F.root.visible=vis[0]&&!i;B.root.visible=vis[1]&&!!i;uC.value.copy(u.value);dm.uniforms.bU.value=(i?B:F).mesh.skeleton.bU.value;sc.position.copy(u.value).addScaledVector(sun,12);sc.up.copy(cast.cU.value);sc.lookAt(u.value);rt.viewport.set(i*512,0,512,512);rt.scissor.set(i*512,0,512,512);rt.scissorTest=true;r.setRenderTarget(rt);r.clear();r.render(scene,sc);});F.root.visible=vis[0];B.root.visible=vis[1];   // one of them each frame, and each only in his own half
    r.setRenderTarget(null);r.autoClear=au;scene.overrideMaterial=null;scene.background=bg;r.setClearColor(old,a);};
  // where he was sent
  const ring=new THREE.Mesh(new THREE.RingGeometry(.2,.27,40).rotateX(-PI/2),new THREE.MeshBasicMaterial({color:'#fff3d9',transparent:true,depthWrite:false,toneMapped:false}));ring.renderOrder=4;ring.visible=false;scene.add(ring);let ringT=0;

  // ---- places with something to do. [grid, x, y, look at x, y, gesture, seconds]
  const at=(d,r)=>nav.at(r,d),S=[
    [0,-3.9,-14.2,-5,-30,'look',9],[0,-2.4,-10.2,6,-14,'hips',6],[0,-.6,-3.1,-14,-20,'stretch',5],[0,4.9,-5.7,5.4,-4.2,'stoop',8],[0,-5.3,-4.4,-5.9,-3.9,'stoop',7],[0,-3.7,.9,-4.0,3.5,'hips',6],[0,8.6,-2.2,20,-6,'look',8],[0,2.4,-3.0,1.4,-12,'think',6],
    [1,...at(30,1.7),...at(70,.6),'think',7],[1,...at(-35,1.6),...at(0,9),'stretch',5],[2,...at(-5,1.0),...at(118,1.5),'stretch',7],[2,...at(40,1.7),...at(0,9),'look',7],[3,...at(-15,1.0),...at(0,9),'look',9],[3,...at(121,.6),...at(121,2.2),'think',8],[4,...at(95,2.45),...at(95,9),'look',10],[4,...at(-20,2.45),...at(-20,9),'look',10]],LAMP=[4,...at(20,1.02),...at(20,0),'lever',4.2];for(let i=S.length;i--;)if(S[i][0]<1||S[i][0]>3)S.splice(i,1);S.push([1,...at(-20,1.2),...at(0,9),'hips',7],[2,...at(20,1.2),...at(0,9),'look',8],[3,...at(10,1.3),...at(0,9),'stretch',5]);
  const NAP=[[2,...at(-18,1.45),'curl',.1],[0,-3.9,-12.6,'loaf',0],[0,-2.2,1.2,'side',0],[0,.2,-2.0,'curl',0],[1,...at(-30,1.7),'loaf',0],[0,-1.6,-6.9,'sit',0],[0,6.9,-6.2,'side',0]];for(let i=NAP.length;i--;)if(NAP[i][0]<1)NAP.splice(i,1);NAP.push([3,...at(-20,1.3),'curl',0],[3,...at(25,1.4),'side',0],[1,...at(10,1.4),'side',0],[2,...at(30,1.3),'loaf',0]);
  const W=(x,h,y)=>V3(x,h,-y);
  // ---- a walker follows a route; f holds what both of them share
  const walker=(l,x,y,yaw)=>{const p=nav.near(l,x,y);return {l,x:p[0],y:p[1],h:nav.height(l,...p),yaw,R:null,s:0,v:0,q:{l,h:0},sun:1};};
  const go=(c,l,x,y)=>{const p=nav.near(l,x,y);let f=[c.x,c.y],fl=c.l,pre=null;
    if(c.R&&(c.q.st!==undefined||c.q.door)){ // halfway up the stairs or through the door: finish that bit, or turn round on it
      const R=c.R;let e=R.findIndex(q=>q.s>=c.s),b=e-1;while(e<R.length&&(R[e].st!==undefined||R[e].door))e++;while(b>0&&(R[b].st!==undefined||R[b].door))b--;e=min(e,R.length-1);const A=R[max(0,b)],Z=R[e],back=abs(l-A.l)<abs(l-Z.l),T=back?A:Z;
      pre=R.slice(b+1,e).filter(q=>back?q.s<c.s:q.s>c.s);if(back)pre.reverse();pre.unshift({...c.q,x:c.x,y:c.y,h:c.q.h});pre=pre.map(q=>({x:q.x,y:q.y,h:q.h,l:q.l,st:q.st,t:q.t,door:q.door}));f=[T.x,T.y];fl=T.l;}
    let R=nav.route(fl,f,l,p);if(pre){let s=0;const O=[];for(const q of[...pre,...R]){const z=O[O.length-1];if(z){const d=hypot(q.x-z.x,q.y-z.y);if(d<1e-3)continue;s+=d;}O.push({...q,s});}O.len=s;R=O;}
    if(R.len<.12){c.R=null;return false;}R[0].x=c.x;R[0].y=c.y;{let q=0;for(let i=1;i<R.length;i++){q+=hypot(R[i].x-R[i-1].x,R[i].y-R[i-1].y);R[i].s=q;}R[0].s=0;R.len=q;}c.R=R;c.s=0;return true;};
  const follow=(c,dt,top,turn)=>{const calm=c===f; // advance along the route, returns true on arrival
    const q=c.q=nav.sample(c.R,c.s),stair=q.st!==undefined,want=atan2(q.dx,-q.dy),off=abs(dA(c.yaw,want));let v=top*(stair?.62:1)*clamp(1.35-off*1.1,.10,1);v=min(v,(c.R.len-c.s)*(calm?2.0:2.2)+.10);if(q.door&&doorA<.6&&!open.on&&hypot(q.x-nav.tw[0],q.y-nav.tw[1])>2.3)v=0;
    c.v+=(v-c.v)*min(1,dt*(calm?(v>c.v?3.4:7):v>c.v?3.2:6));c.s+=c.v*dt;const a=nav.sample(c.R,c.s+.22),w2=atan2(a.x-c.x,-(a.y-c.y)),n=nav.sample(c.R,c.s);if(hypot(a.x-c.x,a.y-c.y)>.05)c.yaw+=dA(c.yaw,w2)*min(1,dt*turn);c.x=n.x;c.y=n.y;c.h=n.h;c.l=n.l;c.q=n;if(c.s>=c.R.len-.01){c.R=null;c.v=0;c.q={l:c.l,h:c.h};return true;}return false;};
  const iS=G.interior.scale.clone(),iP=G.interior.position.clone(); // drawn a touch smaller behind the closed wall, so no floor edge shows through
  const open={on:false};

  // ================= Francis
  const f=walker(1,...nav.at(.9,-30),-.25);Object.assign(f,{mode:'idle',tm:3,g:'wave',gk:0,ph:0,w:0,cl:0,look:0,blink:2,job:null,base:f.h,asked:false,lookYaw:null});
  const feet=[-1,1].map(s=>({s,p:V3(),a:V3(),b:V3(),k:1,yaw:f.yaw,ya:f.yaw,yb:f.yaw,down:true,lift:0}));
  const q0=k=>f.l===0?(k.p.z>6.6&&k.p.x<-1.4?'wood':nav.sun?((-k.p.z>-2.2&&k.p.x>1.2)?'stone':'grass'):'grass'):f.l===1&&f.q.st===undefined?'stone':'wood';
  const home=(k,yaw=f.yaw,x=f.x,y=f.y,q=f.q)=>{const o=k.s*.066*SCALE*1.25,px=x+cos(yaw)*o,py=y+sin(yaw)*o;return [px,nav.foot({...q,l:q.l??f.l},px,py),py];};
  for(const k of feet){const [x,h,y]=home(k);k.p.set(x,h,-y);}
  // local +x of a body with heading yaw points to (cos, -sin) in three's x,z, which is (cos, +sin) on the map
  const stepTo=(k,x,h,y,yaw)=>{k.a.copy(k.p);k.b.set(x,h,-y);k.ya=k.yaw;k.yb=yaw;k.k=0;k.down=false;};
  function francis(dt,t,cam){
    let moving=false,arrived=false;jobs.brain(dt);
    if(f.mode==='walk'){if(jobs.free()){arrived=follow(f,dt,(jobs.hurry()?1.18:.92)*jobs.pace(),5.5);moving=!arrived;}if(arrived){f.mode='idle';if(f.asked){f.tm=day.wantLamp!==day.lit?4:8;f.g='wave';f.gt=0;f.lookYaw='cam';}}}
    else{f.tm-=dt;f.gt=(f.gt||0)+dt;if(f.lookYaw!==null){const y=f.lookYaw==='cam'?atan2(cam.position.x-f.x,cam.position.z+f.y):f.lookYaw;if(abs(dA(f.yaw,y))>.02)f.yaw+=clamp(dA(f.yaw,y)*min(1,dt*5),-dt*2.2,dt*2.2);}
      if(f.g==='wave'&&f.gt>2.8)f.g=null;if(f.asked&&f.tm<0){f.asked=false;f.g=null;f.lookYaw=null;}}
    const stair=f.q.st!==undefined,cyc=stair?.70:.80,wT=moving?clamp(f.v/.45,0,1):0;f.w+=(wT-f.w)*min(1,dt*7);f.cl+=((stair&&moving?1:0)-f.cl)*min(1,dt*6);
    // feet: each one stays exactly where it landed until it is its turn to swing
    if(moving&&f.v>.02){f.ph=(f.ph+f.v*dt/cyc)%1;feet.forEach((k,i)=>{const p=(f.ph+(i?0:.5))%1,sw=p>=.56;if(sw){const u=(p-.56)/.44,ahead=(1-p)*cyc+cyc*.27,q=nav.sample(f.R,f.s+ahead);
        if(k.k>=1){k.a.copy(k.p);k.ya=k.yaw;k.k=0;}let yw=atan2(q.dx,-q.dy);if(!q.dx&&!q.dy)yw=f.yaw;let X=q.x,Y=q.y,o=k.s*.066*SCALE*1.15;if(q.st!==undefined){const T=nav.st[q.st],n=nav.at(nav.ri(lerp(T.z0,T.z1,q.t)-2.75)-T.o,292-120*(Math.floor(clamp(q.t,0,.999)*T.N)+.5)/T.N);X=n[0];Y=n[1];}
        const x=X+cos(yw)*o,y=Y+sin(yw)*o,h=nav.foot(q,x,y);k.b.set(x,h,-y);k.yb=yw;k.k=u;}else if(k.k<1){k.k=1;k.p.copy(k.b);k.yaw=k.yb;game.snd.step(k.p,q0(k));}});}
    else feet.forEach((k,i)=>{const o=feet[1-i];if(k.k<1){k.k=min(1,k.k+dt/.3);if(k.k>=1){k.p.copy(k.b);k.yaw=k.yb;}}else if(o.k>=1){const [x,h,y]=home(k);if(hypot(x-k.p.x,-y-k.p.z)>.07||abs(dA(k.yaw,f.yaw))>.4)stepTo(k,x,h,y,f.yaw);}});
    feet.forEach(k=>{k.lift=0;if(k.k<1){const u=k.k,e=ss(u);k.p.lerpVectors(k.a,k.b,e);const up=k.b.y-k.a.y;k.p.y=(up>0?lerp(k.a.y,k.b.y,ss(u*1.7)):lerp(k.a.y,k.b.y,ss(u*1.5-.5)))+sin(PI*u)*(.085+.05*f.cl);k.yaw=k.ya+dA(k.ya,k.yb)*e;k.lift=u;}});
    // body
    const low=min(feet[0].p.y,feet[1].p.y),by=stair||f.q.door?lerp(low,f.h,.55):lerp(low,f.h,.3);f.base+=(by-f.base)*min(1,dt*(stair?9:12));
    const ph=f.ph*TAU+PI/2,reach=max(0,...feet.map(k=>{const d=hypot(k.p.x-f.x,k.p.z+f.y)/SCALE;return .32-Math.sqrt(max(.01,.1024-d*d*.8));}))*.55;
    poseUpper(F,ph,f.w,f.cl,t,f.look);{const k=stair?ss((f.q.t-.1)/.12)*ss((.52-f.q.t)/.12):0;F.down=.05*k;F.torso.rotation.x+=.16*k;F.head.rotation.x+=.12*k;}const gk=f.mode==='idle'&&f.g?1:0;f.gk+=(gk-f.gk)*min(1,dt*5);if(f.g)f.lastG=f.g;if(f.gk>.01&&f.lastG)GEST[f.lastG](F,ss(f.gk),t);jobs.pose(dt,t);
    F.hip.position.y=.385-reach-F.down-.012*f.cl+.010*abs(sin(ph))*f.w+.005*sin(t*1.9)*(1-f.w);
    F.root.position.set(f.x,f.base,-f.y);F.root.rotation.set(0,f.yaw,0);jobs.place();F.root.updateMatrixWorld(true);
    feet.forEach((k,i)=>{let roll=0;const p=(f.ph+(i?0:.5))%1;if(f.w>.1){if(k.k<1)roll=(k.k<.45?.55*(1-k.k/.45):-.3*((k.k-.45)/.55))*f.w;else if(p<.1)roll=-.3*(1-p/.1)*f.w;else if(p>.40)roll=.55*ss((p-.4)/.16)*f.w;}
      _p.copy(k.p);_p.y+=(.055+max(0,roll)*.06)*SCALE;if(roll>0){_p.x+=sin(k.yaw)*roll*.03*SCALE;_p.z+=cos(k.yaw)*roll*.03*SCALE;}legIK(F,i,_p,clamp(dA(f.yaw,k.yaw),-.7,.7)+k.s*.12,roll);});
    jobs.legs(t);F.root.updateMatrixWorld(true);
    // eyes and glances: at the camera when asked, at Basil when he is close, otherwise about
    let lk=0;const db=hypot(b.x-f.x,b.y-f.y);if(f.mode==='idle'){if(f.g==='wave'||f.asked)lk=clamp(dA(f.yaw,atan2(cam.position.x-f.x,cam.position.z+f.y)),-.9,.9);else if(db<2.2&&b.l===f.l&&!f.g)lk=clamp(dA(f.yaw,atan2(b.x-f.x,-(b.y-f.y))),-.9,.9);else lk=jobs.cmd&&jobs.cmd.act?0:.45*sin(t*.5)*sin(t*.23);}else{const a=f.R&&nav.sample(f.R,f.s+.9);if(a)lk=clamp(dA(f.yaw,atan2(a.x-f.x,-(a.y-f.y))),-.7,.7);}
    {const c=jobs.cmd;if(c&&c.act&&c.hands&&!c.bt)lk=0;}   // eyes on the work, except when fishing
    f.look+=(lk-f.look)*min(1,dt*4);f.blink-=dt;if(f.blink<-.14)f.blink=rnd(1.8,5);F.lids(f.sleep?1:f.blink<0?sin(-f.blink/.14*PI):0);glance(dt);
  }
  // ================= Basil
  const b=walker(2,...nav.at(1.2,-25),0);Object.assign(b,{mode:'idle',tm:6,ph:0,nap:null,lure:null,wt:0,look:0,off:0,ny:0});const P={sit:1,loaf:0,side:0,curl:0,stretch:0,groom:0,walk:0,climb:0,tailUp:.2,headX:0,look:0,bat:0,crouch:0,sd:1},T={...P};
  const unlure=()=>{if(b.lure&&b.lure.off)b.lure.off();b.lure=null;};
  function basil(dt,t){
    if(game.sky&&game.sky.wetOut&&b.l===0&&!b.fled&&!(b.hold>0)){b.fled=true;b.tm=0;if(b.mode==='nap'){b.mode='idle';b.nap=null;}else if(b.mode==='walk'&&b.q.st===undefined&&!b.q.door){b.mode='idle';b.R=null;b.v=0;}}if(b.l>0)b.fled=false;
    if(b.lure&&(b.nap||b.hold>0||b.eat>0||b.fled||b.come||game.sky&&game.sky.wetOut))unlure();for(const k of['sit','loaf','side','curl','stretch','groom','climb','headX','look','bat','crouch'])T[k]=0;T.tailUp=.2;let mv=0;
    const df=hypot(b.x-f.x,b.y-f.y);
    if(b.show&&(b.hold>0||b.come||b.eat>0))b.show.end();if(b.show)mv=b.show(dt,t,T)?1:0;
    else if(b.mode==='walk'){const near=f.R&&df<.75&&b.l===f.l&&b.q.st===undefined&&!b.q.door&&hypot(b.x+sin(b.yaw)*.3-f.x,b.y-cos(b.yaw)*.3-f.y)<df;const lw=b.lure&&b.lure.walk;if(lw)lw();const creep=b.lure&&b.lure.creep&&b.R&&b.R.len-b.s<2.6;const done=follow(b,near?dt*.25:dt,creep?.34:b.trot?.98:.70,6);T.tailUp=creep?.05:.7;T.crouch=creep?1:0;T.headX=creep?.05:0;mv=1;b.ny*=1-min(1,dt*8);if(done){mv=0;if(b.nap){b.mode='nap';b.tm=rnd(50,110);b.t0=0;P.sd=Math.random()<.5?1:-1;}else{b.mode='idle';b.tm=b.lure?b.lure.stay:rnd(10,22);b.wt=0;}}}
    else if(b.mode==='nap'){b.tm-=dt;b.t0+=dt;T[b.nap[3]]=1;T.tailUp=0;const nx=b.nap[1]-b.x,nd=b.nap[2]-b.y,m=min(1,dt*.9/max(1e-4,hypot(nx,nd)));b.x+=nx*m;b.y+=nd*m;b.ny+=(b.nap[4]-b.ny)*min(1,dt*5);if(b.tm<0){b.mode='idle';b.tm=5;b.st=2;b.nap=null;}}
    else if(b.hold>0){b.hold-=dt;b.ny*=1-min(1,dt*4);T.sit=1;T.headX=df<1.2?-.25:0;T.look=df<4&&b.l===f.l?clamp(dA(b.yaw,atan2(f.x-b.x,-(f.y-b.y))),-.9,.9):0;T.tailUp=.5;b.tm=2;}
    else if(b.eat>0||(game.g.bowl&&b.l===1&&hypot(b.x-jobs.dish[0],b.y-jobs.dish[1])<.12)){if(!(b.eat>0))b.eat=6.5;b.eat-=dt;b.ny=0;T.headX=.42+.08*sin(t*7);T.tailUp=.4;b.yaw+=clamp(dA(b.yaw,atan2(jobs.BOWL[0]-b.x,-(jobs.BOWL[1]-b.y))),-dt*3,dt*3);if(b.eat<=0){b.eat=0;jobs.ate();b.tm=6;}}
    else{b.ny*=1-min(1,dt*4);b.tm-=dt;const lk=b.lure?b.lure.look():null;if(b.lure){b.wt+=dt;if(b.lure.on)b.lure.on(b.wt);if(!lk||b.tm<0)unlure();}if(b.lure){const A=b.lure.act,ds=hypot(lk[0]-b.x,lk[1]-b.y),up=Math.atan2(lk[2]-b.base-.35,max(.25,ds)),y=atan2(lk[0]-b.x,-(lk[1]-b.y)),e=dA(b.yaw,y);if(abs(e)>.35||A!=='bat')b.yaw+=clamp(e,-dt*2.6,dt*2.6);T.look=clamp(e,-.8,.8);T.headX=clamp(-up*.8,-.7,.35);if(A==='stalk'&&b.wt<3.4){T.crouch=1;T.loaf=.55;T.tailUp=.1;}else{T.sit=1;T.tailUp=.35;if(A==='bat')T.bat=sin(b.wt*1.3+.5)>-.35?1:0;}}else if(b.st>0){b.st-=dt;T.stretch=1;T.tailUp=.9;}else{T.sit=1;if(b.tm>2&&sin(t*.21)>.55)T.groom=1;T.look=df<4&&b.l===f.l&&!T.groom?clamp(dA(b.yaw,atan2(f.x-b.x,-(f.y-b.y))),-.9,.9):T.groom?0:.6*sin(t*.8);}
      if(b.tm<0){const r=Math.random(),wetOut=game.sky&&game.sky.wetOut&&!(f.l===0&&b.come),inv=b.come?null:jobs.invite(),must=!wetOut&&!(inv&&inv.must)&&L3.must&&L3.must();b.nap=null;b.trot=false;let ok,lu;if(!b.come&&!(inv&&(inv.must||inv.nap))&&L3.show&&L3.show())ok=2;else if(inv&&!must&&(inv.nap||inv.must||Math.random()<.55)){b.trot=inv.must||df>5;if(inv.nap){b.nap=inv.nap;ok=go(b,b.nap[0],b.nap[1],b.nap[2]);}else{ok=go(b,...inv.go);if(!ok){b.tm=inv.stay;b.stay=1;}}}else if(!wetOut&&!b.come&&b.look3!==b.wt&&(lu=L3.lure&&(must||Math.random()<.6)?L3.lure():null)){b.lure=lu;b.trot=!!lu.trot;ok=go(b,...lu.go);if(!ok){b.tm=lu.stay;b.wt=0;b.stay=1;}}else if(wetOut){b.nap=pick(NAP.filter(q=>q[0]>0));b.trot=b.l===0;ok=go(b,b.nap[0],b.nap[1],b.nap[2]);}else if(r<.45||b.come){const a=rnd(0,TAU);const g=f.R?nav.sample(f.R,f.R.len):f;b.come=false;b.trot=df>5||g.l!==b.l;const d=f.R?.9:.8;ok=go(b,g.l,g.x+cos(a)*d,g.y+sin(a)*d);}else if(r<.75){b.nap=Math.random()<.8&&L3.sunny&&L3.sunny()||pick(NAP);ok=go(b,b.nap[0],b.nap[1],b.nap[2]);}else{const j=pick(S);ok=go(b,j[0],j[1]+rnd(-1.4,1.4),j[2]+rnd(-1.2,1.2));}
        if(ok===2){}else if(ok)b.mode='walk';else if(b.stay){b.stay=0;}else{b.tm=3;b.nap=null;}}}
    for(const k in T)if(k!=='sd'&&k!=='walk')P[k]+=(T[k]-P[k])*min(1,dt*5);P.walk+=((mv?clamp(b.v/.4,0,1):0)-P.walk)*min(1,dt*8);b.ph+=b.v*dt/(.44)*TAU*(mv?1:0);b.climb=(b.climb||0)+((mv&&b.q.st!==undefined?1:0)-(b.climb||0))*min(1,dt*6);
    const sw=sin(b.ph),rest=clamp(P.sit+P.loaf+P.side+P.curl,0,1),s1=1-rest,lf=P.loaf+P.curl,W1=P.walk*s1,c=B;
    c.body.position.set(0,.105+.008*P.stretch-.04*P.sit-.052*lf-.052*P.side-.026*P.crouch*s1+.008*abs(cos(b.ph))*W1,-.035*P.sit);c.body.rotation.set(.42*P.stretch-.9*P.sit+.03*sw*W1,.06*sw*W1,P.side*PI/2*P.sd);
    for(const n of['fl','fr','rl','rr']){const L=c.legs[n],o=n==='fl'||n==='rr'?0:PI,lp=sin(b.ph+o),fw=max(0,cos(b.ph+o));let h=(-.7*lp-.4*b.climb*fw)*W1,k=(.2+fw+.4*b.climb*fw)*W1;if(L.front){h+=P.sit*.9+lf*1.05-P.side*.55-P.stretch*1.25;k+=lf*.2+P.stretch*.12;}else{h+=P.sit*-1.45-lf*1.3+P.side*.65-P.stretch*.42;k+=P.sit*1.75+lf*1.55+P.side*.25+P.stretch*.15;}
      if(L.front&&P.bat>.01){const q=max(0,sin(t*6.5+(n==='fr'?0:PI)));h-=P.bat*(.2+2.3*q);k+=P.bat*(.25+.75*q*(.5+.5*sin(t*13)));}if(P.crouch>.01){h+=(L.front?.45:-.50)*P.crouch*s1;k+=(L.front?.10:.62)*P.crouch*s1;}if(n==='fr'){h-=P.groom*1.55;k+=P.groom*(1.45+.35*sin(t*9));}L.h.rotation.x=h;L.kn.rotation.x=k;}
    c.head.rotation.set(P.headX+.38*P.curl+.5*P.groom+.1*P.groom*sin(t*9)-.25*P.stretch,P.look+P.curl*P.sd*1.15,-P.side*P.sd*PI/2*.78);c.head.position.y=.028;c.head.scale.setScalar(1.06);{const e=c.eye,nap=b.mode==='nap'||P.curl>.6||P.side>.6;b.bl=(b.bl===undefined?2:b.bl)-dt;if(b.bl<-.16)b.bl=Math.random()<.2?.12:rnd(1.6,5.5);const fuss=jobs.cmd&&jobs.cmd.act&&jobs.job&&jobs.job.id==='pet'&&b.l===f.l;const want=nap?1:fuss?.72:b.bl<0?sin(-b.bl/.16*PI):P.loaf>.5?.13:.03;e.shut.value+=(want-e.shut.value)*min(1,dt*(b.bl<0&&!nap?40:nap?1.6:7));
      b.gt=(b.gt||0)-dt;if(b.gt<0){b.gt=rnd(1.2,3.6);const near=f.l===b.l&&hypot(f.x-b.x,f.y-b.y)<2.2;if(near&&Math.random()<.6){let a=atan2(f.x-b.x,-(f.y-b.y))-b.yaw-P.look;a=Math.atan2(sin(a),Math.cos(a));b.gx=clamp(a,-1,1);b.gy=.55;}else{b.gx=rnd(-.9,.9);b.gy=rnd(-.4,.5);}}e.look.value.x+=(b.gx-e.look.value.x)*min(1,dt*11);e.look.value.y+=(b.gy-e.look.value.y)*min(1,dt*11);const wd=clamp(.25+day.night*.75+P.crouch*.6+P.bat*.5,0,1);e.wide.value+=(wd-e.wide.value)*min(1,dt*3);}c.tr.rotation.x=lerp(-.35,-1.15,P.tailUp)*(1-P.side*.6-P.curl)+.35*P.side+.1*P.curl;
    c.tail.forEach((s,i)=>{s.rotation.y=(b.wiggle?.30*sin(t*8+i*.7):0)+sin(t*(1.7+.7*P.walk)+i*.55)*(.1+.1*P.walk)*(1-P.curl)+P.curl*P.sd*.62+(P.crouch>.1&&i>1?.32*P.crouch*sin(t*6+i*.7):0);});c.sync();
    const H=b.fix!==undefined?b.fix:(b.q.st!==undefined||b.q.door)?b.h:nav.height(b.l,b.x,b.y);b.base=b.base===undefined?H:b.base+(H-b.base)*min(1,dt*14);const sl=mv&&b.q.st!==undefined?-Math.atan(b.q.slope):0;b.pit=(b.pit||0)+(sl*.85-(b.pit||0))*min(1,dt*6);
    c.root.position.set(b.x,b.base+b.ny,-b.y);c.root.rotation.set(b.pit,b.yaw+(b.wiggle?.05*sin(t*13):0),0);
  }
  const inside=c=>c.l>0&&c.l<4,region=c=>c.l===4?2:c.l>0?1:0;
  const light=(c,u,dt)=>{const s=nav.sun(c.l,c.x,c.y);c.sun+=(s-c.sun)*min(1,dt*6);{let w=0;if(daylight.k>.02&&c.l>0&&c.l<4){const o=c===f?F:B,p=o.root.position,H=c===f?[.5,1.0,1.5]:[.12,.25,.4];for(const h of H)w+=sunAt(p.x,p.y+h,p.z,c.l-1)/3;}c.ray=(c.ray||0)+(w*daylight.k-(c.ray||0))*min(1,dt*5);}u.uSun.value=c.sun+c.ray*(daylight.moon?.3:c===f?.9:.75);const i=inside(c)?1:0;c.in=(c.in||0)+(i-(c.in||0))*min(1,dt*4);let g=0;const y=c===f?F.root.position.y+.8:B.root.position.y+.3;if(!i&&day.night>.01)for(const q of lamps)g+=q[3]/(.6+(q[0]-c.x)**2+(q[1]-c.y)**2+(q[2]-y)**2);if(c.l===4)g+=env.uL.value*1.5;c.gl=(c.gl||0)+(min(1.7,g)-(c.gl||0))*min(1,dt*6);u.uFill.value.set(.94,.85,.74).multiplyScalar(.42*c.in+c.gl*.8*day.night);if(c.ray>.01){const q=c.ray*(c===f?.30:.34),k=daylight.col;u.uFill.value.x+=k.r*q;u.uFill.value.y+=k.g*q;u.uFill.value.z+=k.b*q;}};
  let coat=1;const L3={lure:null};
  const was={k:0,h:0,f:V3(),b:V3(),on:false},room=(dark,fire)=>{const n=day.night*dark;if(!was.on){was.on=true;was.k=key.intensity;was.h=hemi.intensity;was.f.copy(uF.uFill.value);was.b.copy(uB.uFill.value);}
    uP.uFill.value.copy(was.f).multiplyScalar(1-.93*n);uP.uFill.value.x+=fire*.07;uP.uFill.value.y+=fire*.025;key.intensity=was.k*(1-.74*n);hemi.intensity=was.h*(1-.45*n);for(const [u,w,c]of[[uF,was.f,f],[uB,was.b,b]]){u.uFill.value.copy(w).multiplyScalar(1-.80*n);if(fire>.02&&c.l===1){const d=hypot(c.x-5.5,c.y-2.97);u.uFill.value.x+=fire*.85/(.6+d*d);u.uFill.value.y+=fire*.34/(.6+d*d);u.uFill.value.z+=fire*.10/(.6+d*d);}}if(!dark&&!fire&&!n)was.on=false;};
  // where his eyes go: to Basil when he is close, down to his hands when they are busy, and otherwise about the room
  let lkT=0,lx=0,ly=0;const hv=V3();const glance=dt=>{const c=jobs.cmd&&jobs.cmd.act?jobs.cmd:null,id=jobs.job?jobs.job.id:'';lkT-=dt;if(lkT<0){lkT=rnd(.8,3);const near=b.l===f.l&&hypot(b.x-f.x,b.y-f.y)<2.6;lx=ly=0;
      if(near&&(id==='pet'||id==='play'||id==='feed'||!c&&Math.random()<.55)){hv.copy(B.root.position);hv.y+=.3;F.head.worldToLocal(hv);hv.y-=.09;lx=clamp(hv.x/max(.05,hv.z),-1,1);ly=clamp(hv.y/max(.05,hv.z),-1,1);}
      else if(c&&!c.scope&&!c.sleep&&!c.eat&&Math.random()<.7){lx=rnd(-.35,.35);ly=rnd(-.9,-.5);}else if(Math.random()<.6){lx=rnd(-.9,.9);ly=rnd(-.3,.35);}}
    const k=min(1,dt*14);gaze.eL.value.x+=(lx-gaze.eL.value.x)*k;gaze.eL.value.y+=(ly-gaze.eL.value.y)*k;};
  function update(dt,t,cam,tower,oa=+tower){{const S4=env.uS.value,O4=env.uO.value,inn=f.l>0&&f.l<4&&!(f.q&&f.q.door);coat=clamp(coat+(inn?-dt:dt)*2.2,0,1);O4.set(S4.x,S4.y+(S4.z+S4.w)*(1-coat),S4.z*coat,S4.w*coat);F.scarf.visible=O4.w>.5;B.scarf.visible=S4.w>.5;}open.on=tower;game.tick(dt,f.sleep,day.wantLamp!==day.lit,game.sky?game.sky.rain:0,day.lit);francis(dt,t,cam);basil(dt,t);mood();light(f,uF,dt);light(b,uB,dt);
    // the door swings for whoever is on the step
    let want=0;for(const c of[f,b]){if(!c.R)continue;for(const o of[-.5,0,.5,1]){if(nav.sample(c.R,c.s+o).door)want=1;}}doorA+=clamp(want-doorA,-dt*1.5,dt*2.2);door.rotation.y=dd.rz+ss(doorA)*1.75;door.visible=oa<.12;G.tower.visible=oa<1;G.open.visible=oa>0;if(G.X_open_glass)G.X_open_glass.visible=oa>.6;const up=c=>c.l===4||(c.q.st===2&&c.q.t>.45);G.interior.visible=oa>0||doorA>.01||up(f)||up(b);{const k=oa>0?1:.982,q=G.interior;q.scale.set(iS.x*k,iS.y,iS.z*k);q.position.set(nav.tw[0]+(iP.x-nav.tw[0])*k,iP.y,-nav.tw[1]+(iP.z+nav.tw[1])*k);}
    F.root.visible=oa>0||!inside(f)||doorA>.01||up(f);B.root.visible=oa>0||!inside(b)||doorA>.01||up(b);
    const pa=F.root.visible?F.root.position:_v.set(0,-99,0);cast.cA.value.copy(pa);cast.cB.value.copy(B.root.visible?B.root.position:_v.set(0,-99,0));cast.cK.value.set(f.sun,b.sun).multiplyScalar((1-.45*day.night)*(1-.75*env.uG.value));
    if(ringT>0){ringT-=dt;const u=1-ringT/1.4;ring.visible=true;ring.scale.setScalar(.7+.7*ss(u));ring.material.opacity=.9*(1-u);}else ring.visible=false;
    jobs.after(dt,t);shadows();}
  // indoors only: no supply boat, no storm repairs. The ladder waits out of sight
  const boat={near:()=>false,state:'off',landed:false,stand:[-3,-8],LAND:[-3,-9],DECK:1.5,pos:V3(0,-50,0),load:{position:V3()}},
    mend={list:[{kind:'roof',name:'roof',c:[-9,-9],n:[-5,-5],tiles:[],ladder:{foot:V3(-9,-20,9),head:V3(-9,-17,8)},stand:1}],hit:()=>-1,at:()=>-1,any:()=>false,first:()=>-1,broken:()=>false,cost:()=>9,wear(){},snap(){},mend(){},update(){}},jobs=makeJobs({boat,mend,parts,scene,f,F,b,nav,day,env,say,lit,uF:uP,SCALE,go,S,LAMP,GEST,G,game,B});
  // send him somewhere; p is the spot that was clicked on the model
  const send=(p,tower)=>{{const h=mend.hit(p);if(h>=0){jobs.request('mend',h);ring.position.copy(p).y+=.04;ringT=1.4;return true;}}if(!tower&&boat.near()&&jobs.what(p,0)==='boat'){jobs.request('boat');return true;}const x=p.x,y=-p.z,r=hypot(x-nav.tw[0],y-nav.tw[1]);let l=0;if(tower&&r<2.75&&p.y>3.0){l=1;for(let k=1;k<4;k++)if(p.y>nav.F[k]-.12)l=k+1;}else if(p.y>11.3&&p.y<13.6&&r<3.35)l=4;else if(!tower&&hypot(x-nav.door.mid[0],y-nav.door.mid[1])<.95&&p.y>3.0&&p.y<5.3)l=1;
    const w=jobs.what(p,l);if(w){if(w.pop)jobs.request(...w);else jobs.request(w);ring.position.copy(p).y+=.04;ringT=1.4;return true;}if(l===0&&(p.y<.6||p.y>6.5))return false;
    const q=l===1&&!tower?nav.near(1,...nav.at(1.3,-25)):nav.near(l,x,y,l?9:1.6);if(!q)return false;if(jobs.poorly())return true;jobs.stop();f.asked=true;f.g=null;f.lookYaw=null;ring.position.set(q[0],nav.height(l,...q)+.05,-q[1]);if(l&&!tower)ring.position.copy(nav.doorPos).setY(3.24);if(l===4)ring.position.y+=.02;ringT=1.4;
    if(go(f,l,...q))f.mode='walk';else{f.mode='idle';f.tm=8;f.g='wave';f.gt=0;f.lookYaw='cam';}if(Math.random()<.6)b.come=true;return true;};
  const poke=(ray)=>{ // clicked on one of them?
    for(const [c,h,r]of[[f,1.55,.36],[b,.5,.3]]){const m=c===f?F:B;if(!m.root.visible)continue;const lo=m.root.position,a=V3().copy(lo),e=V3().copy(lo).setY(lo.y+h),d=ray.distanceSqToSegment(a,e);if(d<r*r){if(c===f&&f.mode==='idle'&&!f.sleep&&!(jobs.cmd&&jobs.cmd.act&&jobs.cmd.hands)){f.g='wave';f.gt=0;if(jobs.free()&&!(jobs.cmd&&jobs.cmd.act))f.lookYaw='cam';}if(c===b){if(b.mode==='nap'){b.mode='idle';b.nap=null;}else if(b.mode==='walk'&&b.q.st===undefined&&!b.q.door){b.mode='idle';b.R=null;b.v=0;}jobs.request('pet');}return c===f?'francis':'basil';}}return null;};
  return {room,lamps,env,open:()=>G.interior.visible,hooks:L3,boat,mend,update,send,poke,nav,jobs,f,b,F,B,feet,go,follow,pos:c=>c===f?F.root.position:B.root.position,spots:S,naps:NAP,inside,region,LAMP,light:uF,uB,key};
}
