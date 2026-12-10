import glob, json, math, mapbox_vector_tile as mvt
S='/tmp/claude-0/s/374071615441/scratchpad'
z=14; n=2**z
def ll(tx,ty,px,py,ext):
    X=tx+px/ext; Y=ty+(ext-py)/ext
    lon=X/n*360-180; lat=math.degrees(math.atan(math.sinh(math.pi*(1-2*Y/n))))
    return [round(lon,6),round(lat,6)]
def conv(c,tx,ty,ext):
    if isinstance(c[0],(int,float)): return ll(tx,ty,c[0],c[1],ext)
    return [conv(x,tx,ty,ext) for x in c]
out=[]
for f in glob.glob(S+'/tiles/*.pbf'):
    tx,ty=map(int,f.split('/')[-1][:-4].split('_'))
    d=mvt.decode(open(f,'rb').read())
    for L,v in d.items():
        ext=v.get('extent',4096)
        for ft in v['features']:
            g=ft['geometry']; p=ft['properties']
            out.append({'layer':L,'tile':[tx,ty],'props':{k:p[k] for k in p if not k.startswith('name:') or k=='name:en'},'type':g['type'],'coords':conv(g['coordinates'],tx,ty,ext)})
json.dump(out,open(S+'/work/features.json','w'))
print(len(out))
for o in out:
    if o['layer'] in('transportation',) and o['props'].get('class')=='path': print(o['tile'],o['type'],o['props'].get('subclass'),len(json.dumps(o['coords'])), o['coords'][0] if o['type']=='LineString' else o['coords'][0][0])
for o in out:
    if o['layer']=='poi' and o['props'].get('class') in('campsite','shelter','parking'): print(o['props'].get('name'),o['props'].get('class'),o['coords'])
for o in out:
    if o['layer']=='mountain_peak' and o['props'].get('class')=='peak': print(o['props'].get('name'),o['props'].get('ele'),o['coords'])
