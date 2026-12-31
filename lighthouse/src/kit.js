// A small kit for building painted models in code (ships, sea creatures, birds), and the shaders that light them like the rest of the island.
import * as THREE from 'three';
import {env,ENV} from './day.js';
const {sin,cos,min,max,PI,random,abs}=Math;
export const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
// colours above 2 in red are windows and lamps: they glow once it is dark
export const GLOW=[3,0,0];
export function kit(){
  const P=[],N=[],C=[],K={};
  K.add=(g,col,m)=>{g=g.index?g.toNonIndexed():g;if(m)g.applyMatrix4(m);if(!g.attributes.normal)g.computeVertexNormals();const p=g.attributes.position,n=g.attributes.normal;for(let i=0;i<p.count;i++){const a=[p.getX(i),p.getY(i),p.getZ(i)];P.push(...a);N.push(n.getX(i),n.getY(i),n.getZ(i));C.push(...(typeof col==='function'?col(...a):col));}return K;};
  // a sheet of nu by nv steps, f(u,v) gives a point; c may depend on u and v
  K.grid=(f,nu,nv,c,cell)=>{const g=new THREE.BufferGeometry(),p=[],ix=[],uv=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){p.push(...f(i/nu,j/nv));uv.push([i/nu,j/nv]);if(i<nu&&j<nv){const a=j*(nu+1)+i;ix.push(a,a+1,a+nu+1,a+1,a+nu+2,a+nu+1);}}
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();const q=g.attributes.position,n=g.attributes.normal;for(let e=0;e<ix.length;e++){const i=ix[e];P.push(q.getX(i),q.getY(i),q.getZ(i));N.push(n.getX(i),n.getY(i),n.getZ(i));const h=(e/6|0);C.push(...(typeof c==='function'?cell?c((h%nu+.5)/nu,((h/nu|0)+.5)/nv):c(...uv[i]):c));}return K;};
  K.box=(w,h,d,x,y,z,c,r)=>{const m=new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r||[0,0,0]))),V(1,1,1));return K.add(new THREE.BoxGeometry(w,h,d),c,m);};
  K.rod=(a,b,r0,r1,c,n=7)=>{const A=V(...a),B=V(...b),d=B.clone().sub(A),l=d.length();return K.add(new THREE.CylinderGeometry(r1,r0,l,n),c,new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5),new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()),V(1,1,1)));};
  K.ball=(r,x,y,z,c,s=[1,1,1],n=12)=>K.add(new THREE.SphereGeometry(r,n,n*.7|0),c,new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion(),V(...s)));
  K.build=()=>{const g=new THREE.BufferGeometry();for(const [n,a]of[['position',P],['normal',N],['color',C]])g.setAttribute(n,new THREE.Float32BufferAttribute(a,3));return g;};
  return K;
}
const SUN='normalize(vec3(-.64,.59,.5))';
export const LIT=`vec3 lit(vec3 col,vec3 n,vec3 p){float d=max(dot(n,${SUN}),0.),b=1.-n.y*.5-.5;vec3 c;
  if(col.r>2.)c=mix(vec3(.20,.29,.36),vec3(1.,.80,.46),smoothstep(.15,.7,max(max(uN,uW*.8),uG*.7)));
  else c=col*(mix(vec3(.46,.56,.74),vec3(1.10,1.,.88),d*(1.-.75*uG)*.92+.08)-b*.10)*mix(mix(vec3(1.),vec3(1.05,.76,.66),uW),vec3(.17,.24,.42),uN)*(1.-.25*uG*(1.-uN));
  return c+uZ*.12;}`;
const PF='varying vec3 c;void main(){gl_FragColor=vec4(c,1.);}';
export const solid=new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:env,vertexShader:ENV+LIT+`attribute vec3 color;varying vec3 c;void main(){vec4 p=modelMatrix*vec4(position,1.);vec3 n=normalize(mat3(modelMatrix)*normal);if(dot(n,cameraPosition-p.xyz)<0.)n=-n;c=hazy(lit(color,n,p.xyz),distance(cameraPosition,p.xyz));gl_Position=projectionMatrix*viewMatrix*p;}`,fragmentShader:PF});
// The height of the sea, as the sea itself is drawn. st is the sea's own clock
export const WAVE=`uniform float st;float wh(vec2 p){vec4 a=vec4(dot(p,vec2(-.30,.42))+st*.55,dot(p,vec2(-.62,.38))+st*.8+1.3,dot(p,vec2(-.25,1.05))+st*1.05+.6*sin(p.x*.3),dot(p,vec2(-1.5,1.1))+st*1.4);return (dot(1.-abs(sin(a)),vec4(.16,.09,.055,.03))-.13)*(1.+3.1*uV*uV)*clamp(1.35-length(p)/62.,0.,1.);}
  vec4 lift4(vec3 p,float k){vec3 L=normalize(cameraPosition-p);vec4 a=projectionMatrix*viewMatrix*vec4(p,1.),b=projectionMatrix*viewMatrix*vec4(p+L*k,1.);a.z=b.z/b.w*a.w;return a;}`;
export const seaT={value:0};
