import json,math
lat0,lon0=-32.9268708,151.7717614
def SQ(y):
    P=[[16.6,16.6],[21.0,19.2],[21.7,19.9],[22.4,20.6],[27.6,23.2],[28.4,24.0],[29.9,25.4],[34.4,28.0],[39.2,31.8]]
    if y<=16.6:return y
    for (a,b),(c,e) in zip(P,P[1:]):
        if y<=c:return b+(e-b)*(y-a)/(c-a)
    return y-7.4
def plan(n):
    x=(n['lon']-lon0)*111320*math.cos(math.radians(lat0)); y=-(n['lat']-lat0)*110574;r=math.radians(6.7)
    X=x*math.cos(r)-y*math.sin(r);Y=x*math.sin(r)+y*math.cos(r);return round(X*.9566+13.584,1),round(SQ(Y*.9566+10.254),1)
E=json.load(open('source/osm/map-near.json'))['elements'];N={e['id']:e for e in E if e['type']=='node'}
for e in E:
    t=e.get('tags',{})
    if not t or e['type']=='relation': continue
    if not any(k in t for k in('leisure','landuse','natural','amenity','shop','barrier','tourism','area','office','surface','man_made','historic')): continue
    P=[plan(N[i]) for i in e.get('nodes',[]) if i in N] if e['type']=='way' else [plan(e)]
    if any(-14<x<60 and -10<y<46 for x,y in P):
        print(e['type'][0],e['id'],{k:v for k,v in t.items() if not k.startswith(('addr','note','source','check','contact','opening','website','phone','wheel'))},P[:12],len(P))
