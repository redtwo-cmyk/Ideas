// The rooms hardly change, so each is drawn once and kept: its day colours, its night colours and its depth.
// Every frame then lays that picture down (light, weather and the two shadows still live) and only what moves is drawn on top.
import * as THREE from 'three';
import {cast,CAST} from './life.js';
import {env,ENV,MOON} from './day.js';
import {SEA} from './panes.js';
import {makeSunlight,sun} from './sunlight.js';
export const STILL=2;                                             // the layer the big room models live on; only the baking camera and taps look there
export function makeStill({r,scene,cam,aim,G,ROOMS,W,RH,panes}){
  const big=[G.interior,G.open],mode=panes.mode,live=big.map(m=>m.material),bake=big.map((m,i)=>G.baking(live[i],i?'open':'interior',mode)),geo=new THREE.PlaneGeometry(2,2),ocam=new THREE.Camera();big.forEach(m=>m.layers.set(STILL));
  const sea={T:{value:0},U:{value:0}};const mat=(k,sh)=>new THREE.ShaderMaterial({depthFunc:THREE.AlwaysDepth,toneMapped:false,uniforms:{A:{value:null},B:{value:null},Z:{value:null},inv:{value:new THREE.Matrix4()},T:sea.T,U:sea.U,SP:{value:sun.at},MP:{value:sun.mat},F:{value:k},Lit:{value:0},G:{value:null},sC:{value:new THREE.Vector3()},sA:{value:0},...cast,...env},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 v;uniform sampler2D A,B;uniform highp sampler2D Z;uniform sampler2D G;uniform vec3 sC;uniform float sA;uniform mat4 inv;${CAST}${ENV}${MOON}${SEA}void main(){vec4 a=texture2D(A,v),b=vec4(0.);if(uN>.001||uG>.001)b=texture2D(B,v);float z=texture2D(Z,v).r;vec3 c=a.rgb;if(uN>.001)c=mix(a.rgb,mix(moon(a.rgb,b.rgb),b.rgb,uLm),uN);
      vec2 sl=vec2(0.);if(sA>.004){sl=texture2D(G,v).rg;c+=(a.rgb*1.25+.085)*sC*sl.x*a.a;}
      ${sh?'if(z<1.){vec4 p=inv*vec4(vec3(v,z)*2.-1.,1.);c=castOn(c,p.xyz/p.w);c+=fire(a.rgb,p.xyz/p.w);}':''}c=dull(c*mix(vec3(1.),vec3(1.03,.90,.79),uW),b.a/max(a.a,.01));if(a.a<.996)c+=outside(v)*(1.-a.a);c+=sC*sl.y*sA;gl_FragColor=vec4(c,1.);gl_FragDepth=z;}`});
  const R=ROOMS.map(q=>{const plain=mat(q.f,false),shade=mat(q.f,true),m=new THREE.Mesh(geo,plain),s=new THREE.Scene();m.frustumCulled=false;s.add(m);return {q,plain,shade,m,s,t:[]};});
  let light=null;const S={ready:false,of:k=>R.find(o=>o.q.f===k),make(ratio){
    const w=Math.round(W*ratio),h=Math.round(RH*ratio);r.setScissorTest(false);
    big.forEach((m,i)=>m.material=bake[i]);cam.layers.set(STILL);
    for(const o of R){o.t.forEach(t=>{if(t.depthTexture)t.depthTexture.dispose();t.dispose();});const z=new THREE.DepthTexture(w,h,THREE.UnsignedIntType);
      o.t=[new THREE.WebGLRenderTarget(w,h,{samples:4}),new THREE.WebGLRenderTarget(w,h,{samples:4}),new THREE.WebGLRenderTarget(w,h,{depthTexture:z,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter})];
      aim(o.q.f);r.setClearColor(0,0);o.t.forEach((t,i)=>{mode.value=i===1?1:0;r.setRenderTarget(t);r.clear();r.render(scene,cam);});
      const inv=new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse).invert();for(const m of[o.plain,o.shade]){const u=m.uniforms;u.A.value=o.t[0].texture;u.B.value=o.t[1].texture;u.Z.value=z;u.inv.value.copy(inv);}}
    r.setRenderTarget(null);cam.layers.set(0);big.forEach((m,i)=>{m.material=live[i];for(const k of['m','mn'])live[i].uniforms[k].value.dispose();});S.ready=true;light=light||makeSunlight({r,R,W,RH});light.tick(sea.T.value,true);},   // the big room pictures leave the graphics memory until they are needed again
  tick(t){if(light)light.tick(t);},lay(k,t,u,shaded){sea.T.value=t%3444.4444;sea.U.value=u;shaded=shaded||k===0&&env.uFi.value>.02;const o=R.find(o=>o.q.f===k);o.m.material=shaded?o.shade:o.plain;o.m.material.uniforms.Lit.value=env.uLm.value;{const q=o.m.material.uniforms,n=sun.moon?(1-.8*env.uLm.value):1;q.G.value=light.T[R.indexOf(o)].texture;q.sC.value.set(sun.col.r,sun.col.g,sun.col.b).multiplyScalar(sun.k*n*(sun.moon?.95:1.0));q.sA.value=sun.k*n*(sun.moon?.42:.46);}r.render(o.s,ocam);}};
  return S;
}
