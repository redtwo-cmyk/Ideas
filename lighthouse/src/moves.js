// The pieces of furniture that really move (his chair, his stool, the stove door, the kettle), the fire in the stove, and a lamp for each room.
import * as THREE from 'three';
import {env,ENV,MOON} from './day.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
export const STOVE={n:V(-.807,0,.59),t:V(.59,0,.807),at:V(5.54,3.604,-3.0)};   // the stove's face: which way it looks, along it, and the middle of its door
export async function loadMoves(scene){
  const D=await(await fetch('moves.json')).json(),tx=await new Promise((y,n)=>new THREE.TextureLoader().load('moves.jpg',y,undefined,n));tx.generateMipmaps=false;tx.minFilter=THREE.LinearFilter;
  const m=new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:{m:{value:tx},...env},vertexShader:'varying vec2 v;varying vec3 w;void main(){v=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader:`varying vec2 v;varying vec3 w;uniform sampler2D m;${ENV}${MOON}void main(){vec3 d=texture2D(m,vec2(v.x,1.-v.y*.5)).rgb,n=texture2D(m,vec2(v.x,.5-v.y*.5)).rgb;vec3 c=mix(d,mix(moon(d,n),n,uLm),uN);c+=fire(d,w);gl_FragColor=vec4(dull(c*mix(vec3(1.),vec3(1.03,.90,.79),uW),.25),1.);}`});
  const O={};for(const k in D){const q=D[k],g=new THREE.BufferGeometry(),n=q.v.length/5,p=new Float32Array(n*3),u=new Float32Array(n*2);for(let i=0;i<n;i++){p.set(q.v.slice(i*5,i*5+3),i*3);u.set(q.v.slice(i*5+3,i*5+5),i*2);}g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('uv',new THREE.BufferAttribute(u,2));g.setIndex(q.i);const o=O[k]=new THREE.Mesh(g,m);o.position.set(...q.at);o.rotation.order='YXZ';o.home=o.position.clone();scene.add(o);}
  // inside the stove: bricks, logs and flames, all in one small picture that moves
  const fm=new THREE.ShaderMaterial({uniforms:{t:{value:0},f:{value:.5},logs:{value:1}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;uniform float t,f,logs;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h(i),h(i+vec2(1,0)),q.x),mix(h(i+vec2(0,1)),h(i+1.),q.x),q.y);}
      float log1(vec2 p,vec2 c,float r){return smoothstep(r,r*.8,length((p-c)*vec2(1.,1.1)));}
      void main(){vec2 p=v;float e=min(min(p.x,1.-p.x),min(p.y,1.-p.y));vec3 c=mix(vec3(.035,.018,.012),vec3(.16,.055,.02)*(.4+.9*f),smoothstep(0.,.35,e));
        float bed=smoothstep(.20,.05,p.y+.05*n(vec2(p.x*9.,2.)));c=mix(c,mix(vec3(.35,.05,.01),vec3(1.,.42,.08),n(vec2(p.x*12.,p.y*12.+t*.4)))*(.45+.75*f),bed);
        float l=max(log1(p,vec2(.33,.22),.13),max(log1(p,vec2(.64,.21),.14),log1(p,vec2(.49,.38),.13)*step(.5,logs)));c=mix(c,vec3(.17,.075,.035)+vec3(.75,.20,.03)*f*smoothstep(.5,.9,n(p*16.+t*.15)),l);
        float x=abs(p.x-.5+.06*(n(vec2(t*1.3,p.y*3.))-.5)),y=p.y-.16,fl=n(vec2(p.x*6.,p.y*4.-t*2.3))*.6+n(vec2(p.x*13.,p.y*8.-t*3.9))*.4;float k=(1.-x*2.1)*(.30+.85*f)-y*1.15+(fl-.5)*.75;k=clamp(k,0.,1.)*step(.06,p.y);
        c=mix(c,mix(vec3(1.,.26,.02),vec3(1.,.90,.45),smoothstep(.25,.75,k)),smoothstep(.05,.30,k));gl_FragColor=vec4(c,1.);}`});
  const box=new THREE.Mesh(new THREE.PlaneGeometry(.27,.37),fm),K=STOVE;box.position.copy(K.at).addScaledVector(K.n,-.003);box.rotation.y=Math.atan2(K.n.x,K.n.z);scene.add(box);
  // a soft bloom round each lantern
  const cv=document.createElement('canvas');cv.width=cv.height=64;{const c=cv.getContext('2d'),g=c.createRadialGradient(32,32,2,32,32,32);g.addColorStop(0,'rgba(255,214,140,1)');g.addColorStop(.25,'rgba(255,180,90,.45)');g.addColorStop(1,'rgba(255,150,60,0)');c.fillStyle=g;c.fillRect(0,0,64,64);}
  const gt=new THREE.CanvasTexture(cv),LAMPS=[4.90,7.50,10.30].map(y=>V(3.89,y,-1.85)),glow=LAMPS.map(p=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:gt,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}));s.position.copy(p).add(V(0,.16,0));s.position.addScaledVector(V(-.375,.1,.927),.2);s.scale.setScalar(1.25);scene.add(s);return s;});
  // lit: how bright each room's lamp is now, 0..1. open: how far the stove door is. heat: how well the fire burns
  const M={...O,LAMPS,lit:[0,0,0],open:0,heat:.5,logs:1,fire:0,room(k){env.uLm.value=M.lit[k]??1;},
    update(dt,t,want){for(const i of[0,1,2])M.lit[i]+=Math.max(-dt/.5,Math.min(dt/.7,want[i]-M.lit[i]));const n=env.uN.value;glow.forEach((s,i)=>{const a=M.lit[i]*n*(.50+.04*Math.sin(t*7+i)*Math.sin(t*3.3));s.visible=a>.02;s.material.opacity=a;});
      const fl=.82+.10*Math.sin(t*9.1)*Math.sin(t*5.3)+.08*Math.sin(t*14.7+1.);fm.uniforms.t.value=t;fm.uniforms.f.value=M.heat*fl;fm.uniforms.logs.value=M.logs;O.door.rotation.y=-1.95*M.open;box.visible=M.open>.01;M.fire=(.13+.87*M.open)*(.30+.70*M.heat)*fl;env.uFi.value=M.fire*(.35+.65*n);}};
  return M;
}
