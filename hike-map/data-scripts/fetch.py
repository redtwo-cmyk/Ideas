import math, os, subprocess, concurrent.futures as cf
S='/tmp/claude-0/s/374071615441/scratchpad'
W,E,Sth,N = 118.20, 118.38, -34.43, -34.33
def t(lon,lat,z):
    n=2**z; x=(lon+180)/360*n
    y=(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
    return int(x),int(y)
jobs=[]
z=14; x0,y0=t(W,N,z); x1,y1=t(E,Sth,z)
for x in range(x0,x1+1):
  for y in range(y0,y1+1):
    jobs.append((f'https://tiles.openfreemap.org/planet/20261122_124456_pt/{z}/{x}/{y}.pbf', f'{S}/tiles/{x}_{y}.pbf'))
z=13; x0,y0=t(W,N,z); x1,y1=t(E,Sth,z)
for x in range(x0,x1+1):
  for y in range(y0,y1+1):
    jobs.append((f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', f'{S}/dem/{x}_{y}.png'))
print(len(jobs))
def get(j):
    if not os.path.exists(j[1]): subprocess.run(['curl','-sfL','--max-time','30','-o',j[1],j[0]])
with cf.ThreadPoolExecutor(8) as ex: list(ex.map(get,jobs))
