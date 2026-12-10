import re, math, json
F='/root/.claude/uploads/be10ea8f-7a69-56e9-b5ae-92c75c829e3b/44137800-Stirling_Range.gpx'
s=open(F).read()
pts=[(float(a),float(b),float(c)) for a,b,c in re.findall(r'<trkpt lat="([-\d.]+)" lon="([-\d.]+)">\s*<ele>([-\d.]+)</ele>',s)]
print(len(pts))
la=[p[0] for p in pts]; lo=[p[1] for p in pts]
print('bbox lon',min(lo),max(lo),'lat',min(la),max(la))
m=lambda a,b:math.hypot((a[1]-b[1])*92000,(a[0]-b[0])*111000)
d=[0]
for a,b in zip(pts,pts[1:]): d.append(d[-1]+m(a,b))
print('km',d[-1]/1000,'ele',min(p[2] for p in pts),max(p[2] for p in pts))
gain=sum(max(0,b[2]-a[2]) for a,b in zip(pts,pts[1:])); print('gain',gain)
F2=json.load(open('/tmp/claude-0/s/374071615441/scratchpad/work/features.json'))
camps={}
for o in F2:
    if o['layer']=='poi' and o['props'].get('class') in('campsite','shelter','parking'):
        camps[(o['props'].get('name') or o['props']['class'],tuple(o['coords']))]=1
for (n,c) in camps:
    best=min(range(len(pts)),key=lambda i:m(pts[i],(c[1],c[0])))
    print(n,c,'nearest track km %.2f'%(d[best]/1000),'dist m',round(m(pts[best],(c[1],c[0]))))
# sample profile every 1km
for k in range(0,int(d[-1]/1000)+1):
    i=min(range(len(d)),key=lambda j:abs(d[j]-k*1000)); print(k,round(pts[i][0],4),round(pts[i][1],4),pts[i][2])
# point density gaps: many points close together = slow/stopped
json.dump(pts,open('/tmp/claude-0/s/374071615441/scratchpad/work/gpx.json','w'))
