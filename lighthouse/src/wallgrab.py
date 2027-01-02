# reads each room's raw day paint, night paint and where every dot is: /tmp/wall_K.npz
import asyncio,base64,numpy as np;from strip import *
JS="""async k=>{const H=__h,r=H.r,cam=H.cam;const T=r.constructor;
 const w=1440,h=750;const m=H.G.interior.material;const SM=m.constructor;const scene=H.scene;
 const big=[H.G.interior,H.G.open],live=big.map(b=>b.material),mode={value:0},bake=big.map((b,i)=>H.G.baking(live[i],i?'open':'interior',mode));
 const o=H.still(k);const RT=o.t[0].constructor;const mk=()=>{const t=new RT(w,h,{type:1015,minFilter:1003,magFilter:1003});return t;};
 const hide=[];scene.traverse(x=>{if(x.visible&&x.isMesh&&!big.includes(x)||x.isSprite||x.isLine){if(x.visible){x.visible=false;hide.push(x);}}});
 const pm=new SM({side:2,vertexShader:'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',fragmentShader:'varying vec3 w;void main(){gl_FragColor=vec4(w,1.);}'});
 cam.layers.set(2);H.aim(k);const out=[];
 for(const f of[()=>{mode.value=0;big.forEach((b,i)=>b.material=bake[i]);},()=>{mode.value=1;},()=>{big.forEach(b=>b.material=pm);}]){f();const t=mk();r.setRenderTarget(t);r.setScissorTest(false);r.setClearColor(0,0);r.clear();r.render(scene,cam);const b=new Float32Array(w*h*4);r.readRenderTargetPixels(t,0,0,w,h,b);t.dispose();const u=new Uint8Array(b.buffer);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));out.push(btoa(s));}
 r.setRenderTarget(null);cam.layers.set(0);big.forEach((b,i)=>b.material=live[i]);hide.forEach(x=>x.visible=true);return out;}"""
async def m():
    o=await openp(save={**SV,'phase':'day','t':200})
    for k in(0,1,2):
        L=await o.p.evaluate(JS,k);a=[np.frombuffer(base64.b64decode(x),np.float32).reshape(750,1440,4)[::-1] for x in L]
        np.savez_compressed(f'/tmp/wall_{k}.npz',d=a[0][...,:3],n=a[1][...,:3],w=a[2]);print(k,a[0].max(),a[2][...,3].mean())
    print(o.err[:3]);await close(o)
asyncio.run(m())
