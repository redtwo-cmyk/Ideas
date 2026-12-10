import re, math, json, datetime as dt
F='/root/.claude/uploads/be10ea8f-7a69-56e9-b5ae-92c75c829e3b/809a309a-Morning_hike_at_Curraheen_and__Knocknaffrin_Circular.gpx'
s=open(F).read()
segs=s.split('<trkseg>')[1:]
pts=[]
for k,sg in enumerate(segs):
    for a,b,e,t in re.findall(r'<trkpt lat="([-\d.]+)" lon="([-\d.]+)">\s*<ele>([-\d.]+)</ele>\s*<time>([^<]+)</time>',sg):
        pts.append((float(a),float(b),float(e),dt.datetime.fromisoformat(t.replace('Z','+00:00')).timestamp(),k))
print(len(pts))
m=lambda a,b:math.hypot((a[1]-b[1])*68000,(a[0]-b[0])*111200)
d=[0]
for a,b in zip(pts,pts[1:]): d.append(d[-1]+m(a,b))
print('km',d[-1]/1000,'ele',min(p[2] for p in pts),max(p[2] for p in pts),'gain',sum(max(0,b[2]-a[2]) for a,b in zip(pts,pts[1:])))
print('bbox',min(p[1] for p in pts),max(p[1] for p in pts),min(p[0] for p in pts),max(p[0] for p in pts))
for i in range(1,len(pts)):
    g=pts[i][3]-pts[i-1][3]
    if g>300 or pts[i][4]!=pts[i-1][4]: print('gap',i,round(g/60,1),'min at km',round(d[i]/1000,2),pts[i-1][:3],dt.datetime.utcfromtimestamp(pts[i-1][3]),'->',dt.datetime.utcfromtimestamp(pts[i][3]),'seg',pts[i][4])
print('start',dt.datetime.utcfromtimestamp(pts[0][3]),'end',dt.datetime.utcfromtimestamp(pts[-1][3]))
# hourly
for k in range(0,int(d[-1]/1000)+1):
    i=min(range(len(d)),key=lambda j:abs(d[j]-k*1000)); print(k,round(pts[i][0],4),round(pts[i][1],4),round(pts[i][2]),dt.datetime.utcfromtimestamp(pts[i][3]).strftime('%d %H:%M'))
# stationary clusters: time spent within 50m windows
json.dump([p[:4] for p in pts],open('/tmp/claude-0/s/374071615441/scratchpad/work/gpx2.json','w'))
