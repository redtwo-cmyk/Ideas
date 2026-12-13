# Top-down layout of the man cave. Plan coords: x 0..24 (west->east), z 0..18 (north/back -> south/front), metres.
S = 40; PAD = 70
W, D = 24, 18
items = []  # (kind, x, z, w, d, label)
LBL={}
def R(x,z,w,d,label,kind="solid",at=None):
    items.append((kind,x,z,w,d,label))
    if at: LBL[label]=at
R(0,0,24,5,"MEZZANINE above (+4.2 m) – office / lounge backdrop","mezz",at=(18.5,4.5,"middle"))
R(19,5,5,6,"MEZZ above","mezz",at=(21.5,10.6,"middle"))
R(0.3,0.2,3.9,0.4,"posters, track maps, flags",at=(0.4,1.2,"start"))
R(4.8,0.2,1.2,0.6,"trophy"); R(6.3,0.2,1.2,0.6,"trophy")
R(9,0.3,5.5,2.2,"kitchenette / bar (backdrop)")
R(9.5,5,4.2,1.2,"stairs ↑ west → mezzanine","stairs")
R(0.1,7,0.4,5,"","wall"); R(0.12,8.0,0.18,3.0,"TV 3.0–5.0 m (Size button) + media unit","tv",at=(1.0,7.5,"start"))
R(0.35,8.4,0.5,2.2,"","small")
R(0.1,12.6,0.2,1.2,"wheel plaque","small",at=(0.5,13.3,"start"))
R(1.5,7,5,5,"","rug")
R(2.0,9.05,1.2,0.9,"coffee table"); R(3.8,8.2,1.0,2.6,"sofa",at=(4.3,8.0,"middle")); R(1.6,6.3,1.0,1.0,"armchair")
R(4.0,11.4,0.5,0.5,"lamp","small",at=(4.25,11.25,"middle"))
R(9,8,6,3,"CAR PLINTH 6×3 · car 4.9 m","car")
R(23.6,6.2,0.4,3.6,"helmet wall ~25","small",at=(23.4,8.1,"end"))
R(22.6,5.3,0.8,0.8,"suit case","small",at=(22.4,5.8,"end"))
R(20,11,3.5,2.6,"sim rig platform","solid")
for (cx,cz) in [(8,5),(16,5),(19,5),(19,11)]: R(cx-.15,cz-.15,.3,.3,"","col")
R(0,0.5,0.1,17,"","win")
fill = {"mezz":"none","solid":"#3a3a3e","small":"#55555a","rug":"#26262a","car":"#b3241b","tv":"#7fb0ff","stairs":"#2b2b2f","wall":"#141416","col":"#000","win":"#7fb0ff"}
out = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W*S+2*PAD}" height="{D*S+2*PAD+40}" font-family="Inter,system-ui,sans-serif">',
       f'<rect width="100%" height="100%" fill="#f4f2ee"/>',
       f'<text x="{PAD}" y="38" font-size="22" font-weight="700" fill="#111">Man Cave – ground floor plan (top-down, metres)</text>',
       f'<g transform="translate({PAD},{PAD})">',
       f'<rect x="0" y="0" width="{W*S}" height="{D*S}" fill="#2a2a2c" stroke="#111" stroke-width="6"/>']
for x in range(0,W+1,2): out.append(f'<line x1="{x*S}" y1="0" x2="{x*S}" y2="{D*S}" stroke="#ffffff10"/>')
for z in range(0,D+1,2): out.append(f'<line x1="0" y1="{z*S}" x2="{W*S}" y2="{z*S}" stroke="#ffffff10"/>')
texts=[]
for k,x,z,w,d,l in items:
    if k=="mezz":
        out.append(f'<rect x="{x*S}" y="{z*S}" width="{w*S}" height="{d*S}" fill="#ffffff0d" stroke="#e8e0d0" stroke-dasharray="10 6" stroke-width="2"/>')
        lx,lz,an=LBL.get(l,(x+w/2,z+0.7,"middle"))
        out.append(f'<text x="{lx*S}" y="{lz*S}" fill="#e8e0d0" font-size="15" text-anchor="{an}">{l}</text>'); continue
    out.append(f'<rect x="{x*S}" y="{z*S}" width="{w*S}" height="{d*S}" fill="{fill[k]}" stroke="#ffffff40"/>')
    if l:
        fs = 13 if k in ("small","tv") else 15
        tx, ty, an = (x+w/2)*S, (z+d/2)*S+5, "middle"
        if l in LBL: tx, ty, an = LBL[l][0]*S, LBL[l][1]*S+5, LBL[l][2]
        texts.append(f'<text x="{tx}" y="{ty}" fill="#fff" font-size="{fs}" text-anchor="{an}" paint-order="stroke" stroke="#1d1d20" stroke-width="4">{l}</text>')
out += texts
# stairs treads
for i in range(14): out.append(f'<line x1="{(9.5+i*0.3)*S}" y1="{5*S}" x2="{(9.5+i*0.3)*S}" y2="{6.2*S}" stroke="#ffffff50"/>')
# red LED floor edges
out.append(f'<polyline points="0,{5*S} 0,{D*S} {W*S},{D*S} {W*S},{11*S}" fill="none" stroke="#ff3020" stroke-width="3"/>')
# start + seat points
def dot(x,z,c,l):
    out.append(f'<circle cx="{x*S}" cy="{z*S}" r="9" fill="{c}" stroke="#fff" stroke-width="2"/><text x="{x*S+14}" y="{z*S+5}" fill="#fff" font-size="14">{l}</text>')
dot(12,16,"#2ecc71","start (wide-shot view)"); dot(4.3,9.5,"#f1c40f","")
out.append(f'<text x="{4.3*S}" y="{12.6*S}" fill="#f1c40f" font-size="14" text-anchor="middle">● seat point, faces TV (west)</text>')
# sight lines of the 3 concept shots
out.append(f'<line x1="{12*S}" y1="{16*S}" x2="{12*S}" y2="{12.5*S}" stroke="#2ecc71" stroke-width="2" marker-end="url(#a)"/>')
# labels for walls
out.append(f'<text x="{-12}" y="{D*S/2}" fill="#111" font-size="15" text-anchor="middle" transform="rotate(-90 -12 {D*S/2})">WEST – high steel windows above 5 m</text>')
out.append(f'<text x="{W*S+16}" y="{D*S/2}" fill="#111" font-size="15" text-anchor="middle" transform="rotate(90 {W*S+16} {D*S/2})">EAST – timber slats, helmet wall</text>')
out.append(f'<text x="{W*S/2}" y="-10" fill="#111" font-size="15" text-anchor="middle">NORTH / back – dark panel, under-mezzanine slatted ceiling</text>')
out.append(f'<text x="{W*S/2}" y="{D*S+24}" fill="#111" font-size="15" text-anchor="middle">SOUTH / front · 24 m × 18 m · 9 m to truss · red line = floor LED strip · grid = 2 m</text>')
out.append('</g></svg>')
open('/home/user/Ideas/vr-mancave/plan/layout.svg','w').write('\n'.join(out))
