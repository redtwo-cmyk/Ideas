let woodM,heathM,isMoor,isWood;
const props={spruce:[],oak:[],heather:[],boulder:[],sheep:[],cow:[]};
// smooth value noise for natural edges
const nz=(x,y)=>{const h=(i,j)=>{const v=Math.sin(i*127.1+j*311.7)*43758.5453;return v-Math.floor(v)};const i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j,u=fx*fx*(3-2*fx),w=fy*fy*(3-2*fy);return h(i,j)*(1-u)*(1-w)+h(i+1,j)*u*(1-w)+h(i,j+1)*(1-u)*w+h(i+1,j+1)*u*w};
// paints the ground texture that is draped over the 3D terrain, and decides where the 3D props stand
function paint(){
  woodM=mask(D.wood);heathM=mask(D.heath);
  const at=(M,x,y)=>M[((y|0)*SW+(x|0))*4+3]>0;
  const slopeAt=(mx,my)=>Math.hypot(elev(mx+cw,my)-elev(mx-cw,my),elev(mx,my+ch)-elev(mx,my-ch))/(2*cw);
  const moorAt=(x,y)=>{const mx=x/K,my=y/K;return at(heathM,x,y)||elev(mx,my)>330+(nz(mx/260,my/260)-0.5)*90};
  // small irregular fields
  const fc=['#9fcf6a','#8cc35e','#a9d374','#86bb5c','#b7d980','#97c866'];
  const a=0.35,ca=Math.cos(a),sa=Math.sin(a),pw=210*K,ph=150*K,fields=[];
  g.fillStyle='#93c464';g.fillRect(0,0,SW,SH);
  for(let j=-10;j<SH/ph+10;j++)for(let i=-10;i<SW/pw+10;i++){
    const off=(j%2)*pw*0.37,q=[[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>{const lx=(i+u)*pw+off+(rnd()-.5)*pw*.3,ly=(j+v)*ph+(rnd()-.5)*ph*.3;return[lx*ca-ly*sa,lx*sa+ly*ca]});
    const col=fc[(rnd()*fc.length)|0];fields.push([q,col]);g.fillStyle=col;g.beginPath();q.forEach(([x,y],k)=>k?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();
    g.strokeStyle='#5d8a4a';g.lineWidth=2.2;g.stroke();
    if(rnd()<0.18){g.strokeStyle='#c9e39066';g.lineWidth=2;for(let t=0.12;t<1;t+=0.14){g.beginPath();g.moveTo(q[0][0]+(q[3][0]-q[0][0])*t,q[0][1]+(q[3][1]-q[0][1])*t);g.lineTo(q[1][0]+(q[2][0]-q[1][0])*t,q[1][1]+(q[2][1]-q[1][1])*t);g.stroke()}}}
  // moorland and forestry over the fields
  const im=g.getImageData(0,0,SW,SH),md=im.data;isMoor=new Uint8Array(SW*SH);isWood=new Uint8Array(SW*SH);
  for(let y=0;y<SH;y+=2)for(let x=0;x<SW;x+=2){const mx=x/K,my=y/K,e=elev(mx,my);let c,flag;
    if(at(woodM,x,y)&&e<500){c=[58,92,62];flag=2} // plantations stop around 500 m
    else if(moorAt(x,y)){flag=1;const n1=nz(mx/80,my/80)*0.7+nz(mx/23+5,my/23)*0.3,n2=nz(mx/140+3,my/140),L=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
      c=L(L([184,171,114],[166,142,128],Math.max(0,Math.min(1,(n1-0.45)*3))),[150,136,96],Math.max(0,(n2-0.6))*1.2);
      const sl=slopeAt(mx,my),rock=Math.min(0.85,Math.max(0,sl-0.6)*1.5)+(e>700?Math.min(0.35,(e-700)/120):0);if(rock>0)c=L(c,[160,158,152],rock)}
    else continue;
    for(let yy=y;yy<y+2&&yy<SH;yy++)for(let xx=x;xx<x+2&&xx<SW;xx++){const k=(yy*SW+xx)*4;md[k]=c[0];md[k+1]=c[1];md[k+2]=c[2];if(flag==1)isMoor[yy*SW+xx]=1;else isWood[yy*SW+xx]=1}}
  // contour lines every 25 m, like a model relief map
  for(let y=0;y<SH;y++){const my=y/K;for(let x=0;x<SW;x++){const mx=x/K,e=elev(mx,my),gx=(elev(mx+cw,my)-elev(mx-cw,my))/(2*cw),gy=(elev(mx,my+ch)-elev(mx,my-ch))/(2*ch);
    const gp=Math.hypot(gx,gy)/K,fr=e/25-Math.floor(e/25),d=Math.min(fr,1-fr)*25/Math.max(gp,1e-4);
    if(d<0.8){const strong=Math.abs(e/100-Math.round(e/100))*100/Math.max(gp,1e-4)<1.1,k=(y*SW+x)*4,c2=(strong?0.22:0.1)*(1-d/0.8);md[k]*=1-c2;md[k+1]*=1-c2;md[k+2]*=1-c2*0.7}}}
  g.putImageData(im,0,0);
  for(const p of D.water){poly(g,p);g.fillStyle='#3f7fa6';g.fill();g.strokeStyle='#a8d4e6';g.lineWidth=3;g.stroke()}
  g.lineCap='round';g.lineJoin='round';
  for(const L of D.streams){line(g,L);g.strokeStyle='#e9f6f8';g.lineWidth=4;g.stroke();g.strokeStyle='#5aa7cc';g.lineWidth=2.2;g.stroke()}
  for(const L of D.roads){line(g,L);g.strokeStyle='#8f8a7e';g.lineWidth=7;g.stroke();g.strokeStyle='#f4efe0';g.lineWidth=4.5;g.stroke()}
  for(const L of D.tracks){line(g,L);g.strokeStyle='#f4efe0bb';g.lineWidth=2.6;g.setLineDash([6,5]);g.stroke()}
  for(const L of D.paths){line(g,L);g.strokeStyle='#6b5240';g.lineWidth=1.8;g.setLineDash([3,4]);g.stroke()}
  g.setLineDash([]);
  // where the 3D props go (metres)
  const sp=7;
  for(let y=0;y<SH;y+=sp)for(let x=0;x<SW;x+=sp){
    const jx=x+rnd()*sp,jy=y+rnd()*sp;if(jx>=SW||jy>=SH)continue;const k=(jy|0)*SW+(jx|0),mx=jx/K,my=jy/K;
    if(isWood[k]){if(rnd()<0.72)props.spruce.push([mx,my,0.8+rnd()*0.5,rnd()])}
    else if(isMoor[k]){const e=elev(mx,my),sl=slopeAt(mx,my),craggy=Math.min(1,Math.max(0,sl-0.85)*2)+(e>700?0.3:0),r=rnd();
      if(r<0.012+craggy*0.2)props.boulder.push([mx,my,0.6+rnd()*1.1,rnd()]);
      else if(r<0.2*(1-craggy*0.5))props.heather.push([mx,my,0.7+rnd()*0.6,rnd()]);
      else if(r<0.32&&e<650){g.fillStyle='#fbfbf4';g.beginPath();g.arc(jx,jy,1.2,0,7);g.fill()}}}  // bog cotton stays painted
  for(const [q] of fields)for(let k2=0;k2<2;k2++){const [a1,b1]=q[k2],[a2,b2]=q[k2+1],L=Math.hypot(a2-a1,b2-b1);for(let t=0;t<1;t+=9/L){const x=a1+(a2-a1)*t,y=b1+(b2-b1)*t;
    if(x<0||y<0||x>=SW||y>=SH)continue;const k=(y|0)*SW+(x|0);if(isMoor[k]||isWood[k])continue;if(rnd()<0.7)props.oak.push([x/K,y/K,0.6+rnd()*0.5,rnd()])}}
  for(const [q] of fields){const cx2=(q[0][0]+q[2][0])/2,cy2=(q[0][1]+q[2][1])/2;if(cx2<0||cy2<0||cx2>=SW||cy2>=SH)continue;const k=(cy2|0)*SW+(cx2|0);if(isMoor[k]||isWood[k])continue;
    const r=rnd();if(r<0.45){const arr=r<0.12?props.cow:props.sheep,n2=2+(rnd()*5|0);for(let i=0;i<n2;i++){const x=cx2+(rnd()-.5)*pw*.5,y=cy2+(rnd()-.5)*ph*.5;if(x>0&&y>0&&x<SW&&y<SH&&!isMoor[(y|0)*SW+(x|0)])arr.push([x/K,y/K,1,rnd()])}}}
  for(let i=0;i<70;i++){const x=rnd()*SW,y=rnd()*SH;if(isMoor[(y|0)*SW+(x|0)]&&elev(x/K,y/K)<620)props.sheep.push([x/K,y/K,1,rnd()])}
}
