import math, os, subprocess, concurrent.futures as cf
S='/tmp/claude-0/s/374071615441/scratchpad/st'
W,E,Sth,N = 118.226,118.404,-34.395,-34.304
def t(lon,lat,z):
    n=2**z; return int((lon+180)/360*n), int((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n)
jobs=[]
for z,url,d in [(14,'https://tiles.openfreemap.org/planet/20261122_124456_pt/{z}/{x}/{y}.pbf','tiles'),(14,'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png','dem')]:
    x0,y0=t(W,N,z); x1,y1=t(E,Sth,z)
    for x in range(x0,x1+1):
        for y in range(y0,y1+1): jobs.append((url.format(z=z,x=x,y=y),f'{S}/{d}/{x}_{y}.'+('pbf' if d=='tiles' else 'png')))
def get(j):
    if not os.path.exists(j[1]): subprocess.run(['curl','-sfL','--max-time','30','-o',j[1],j[0]])
with cf.ThreadPoolExecutor(8) as ex: list(ex.map(get,jobs))
print(len(jobs))
