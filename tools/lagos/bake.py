"""Turns data/raw (OpenStreetMap + Sentinel-2) into the files the game loads.
usage: python tools/lagos/bake.py     (needs Pillow and numpy)
World space: 1 unit = 1 metre, +x east, +z south, origin at LAT0/LON0 (same as geo.mjs)."""
import json,math,glob,re
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
Image.MAX_IMAGE_PIXELS=None
LAT0,LON0=6.4440,3.4130
NEAR,FAR,SIZE=6500,20000,4096
CORE=(-400,900,3700)  # centre x, z and half size of the detailed flying area
RAD=math.pi/180;KX=RAD*6378137*math.cos(LAT0*RAD);KZ=-RAD*6357624
P=lambda p:((p['lon']-LON0)*KX,(p['lat']-LAT0)*KZ)
RAW,OUT='data/raw/','public/lagos/'
def rnd(i,k=0):  # stable per-feature randomness, so a re-bake gives the same city
    v=(int(i)*2654435761+k*40503*65537)&0xffffffff;v^=v>>15;v=v*2246822519&0xffffffff;v^=v>>13;v=v*3266489917&0xffffffff;return (v^(v>>16))/4294967296

elements={}
for f in glob.glob(RAW+'*.json'):
    for e in json.load(open(f,encoding='utf8'))['elements']:
        key=(e['type'],e['id'])
        if key not in elements or 'members' in e:elements[key]=e
def rings(e,role):
    parts=[[P(p) for p in m['geometry'] if p] for m in e.get('members',[]) if m['type']=='way' and m.get('geometry') and (m['role'] or 'outer')==role]
    done=[]
    while parts:
        ring=parts.pop()
        while math.dist(ring[0],ring[-1])>.5:
            for i,p in enumerate(parts):
                if math.dist(p[0],ring[-1])<.5:ring+=parts.pop(i)[1:];break
                if math.dist(p[-1],ring[-1])<.5:ring+=parts.pop(i)[::-1][1:];break
            else:break
        if len(ring)>3:done.append(ring)
    return done
ways=[];areas=[];places=[];footprints=[]
for (kind,i),e in elements.items():
    t=e.get('tags',{})
    if kind=='node':
        if 'name' in t:x,z=P(e);places.append((x,z,t['name'],t.get('place')))
    elif kind=='way' and 'geometry' in e:
        pts=[P(p) for p in e['geometry'] if p]
        if 'building' in t:footprints.append((i,t,pts))
        elif 'highway' in t or 'railway' in t:ways.append((i,t,pts))
        else:areas.append((i,t,pts,[]))
    elif kind=='relation' and 'members' in e:
        for ring in rings(e,'outer'):
            if 'building' in t:footprints.append((i,t,ring))
            else:areas.append((i,t,ring,rings(e,'inner')))
print('elements',len(elements),'footprints',len(footprints),'ways',len(ways),'areas',len(areas))

# ---------------------------------------------------------------- land / water
coast=sorted((p for _,t,p,_ in areas if t.get('natural')=='coastline'),key=lambda p:p[0][0])
sea=[q for p in coast for q in p]+[(60000,90000),(-60000,90000)]
def land_mask(half,size,cx=0,cz=0):
    k=size/(2*half);s=lambda pts:[((x-cx+half)*k,(z-cz+half)*k) for x,z in pts]
    im=Image.new('L',(size,size),255);d=ImageDraw.Draw(im);d.polygon(s(sea),fill=0)
    water=[a for a in areas if a[1].get('natural')=='water' and a[1].get('water') not in ('wastewater','basin','reservoir')]
    for _,_,ring,inner in sorted(water,key=lambda a:-len(a[2])):
        if len(ring)>3:d.polygon(s(ring),fill=0)
        for hole in inner:d.polygon(s(hole),fill=255)
    return im
mask=land_mask(NEAR,SIZE);farmask=land_mask(FAR,2048)
SUN=(-.8,.6,math.tan(math.radians(47.9)))  # direction to the sun: x, z, and slope; matches the sky photo (tools/lagos/sun.mjs)
def pack(rgb,m,light,blur,path,quality):
    # RGB = ground colour. Alpha = 0 water, 128 land in shadow, 255 land in sun.
    a=np.where(np.asarray(m)>127,128+127*light,0).astype(np.uint8);a=Image.fromarray(a).filter(ImageFilter.GaussianBlur(blur))
    im=rgb.copy();im.putalpha(a);im.save(path,'WEBP',quality=quality,alpha_quality=92,method=4,exact=True)
land=np.asarray(mask)>127
def is_land(x,z):
    c,r=int((x+NEAR)*SIZE/(2*NEAR)),int((z+NEAR)*SIZE/(2*NEAR));return 0<=c<SIZE and 0<=r<SIZE and land[r,c]

# ---------------------------------------------------------------- buildings
def simplify(p,tol):
    if len(p)<4:return p
    a,b=np.array(p[0]),np.array(p[-1]);ab=b-a;n=np.hypot(*ab);q=np.array(p)-a
    d=np.abs(ab[0]*q[:,1]-ab[1]*q[:,0])/n if n>1e-6 else np.hypot(q[:,0],q[:,1])
    i=int(d.argmax());return [p[0],p[-1]] if d[i]<=tol else simplify(p[:i+1],tol)[:-1]+simplify(p[i:],tol)
def area_of(p):return sum(p[i-1][0]*p[i][1]-p[i][0]*p[i-1][1] for i in range(len(p)))/2
def obb(p):
    q=np.array(p);best=None
    for i in range(len(p)):
        dx,dz=q[i]-q[i-1]
        if abs(dx)+abs(dz)<.5:continue
        a=math.atan2(dz,dx);c,s=math.cos(a),math.sin(a);u=q[:,0]*c+q[:,1]*s;v=-q[:,0]*s+q[:,1]*c
        w,h=np.ptp(u),np.ptp(v)
        if best is None or w*h<best[0]:mu,mv=(u.max()+u.min())/2,(v.max()+v.min())/2;best=(w*h,mu*c-mv*s,mu*s+mv*c,w/2,h/2,a)
    return best
# Business districts: centre x, z, radius, storeys for large plots without height data.
CORES=[(-1950,-350,900,6,17),(700,1250,1300,4,11),(1900,-300,1700,4,12),(300,3400,1500,8,24)]
def number(v):
    m=re.match(r'\s*([\d.]+)',str(v or ''));return float(m[1]) if m else 0
KNOWN={'NECOM House':160}  # OSM says 2 storeys; it is the 32-storey tower on Marina
KIND={'warehouse':3,'industrial':3,'hangar':3,'factory':3,'storage_tank':3,'shed':3}
buildings=[];tagged=0
for i,t,p in footprints:
    if math.dist(p[0],p[-1])<.3:p=p[:-1]
    if len(p)<3:continue
    r=simplify(p+[p[0]],.7)[:-1]
    if len(r)>40:r=simplify(p+[p[0]],2.5)[:-1]
    if not 3<=len(r)<=60:continue
    A=area_of(r)
    if abs(A)<22:continue
    if A<0:r=r[::-1];A=-A
    cx,cz=sum(q[0] for q in r)/len(r),sum(q[1] for q in r)/len(r)
    if max(abs(cx),abs(cz))>NEAR-90 or not is_land(cx,cz):continue
    h=number(t.get('height'));levels=number(t.get('building:levels'));h=h or (levels*3.3+1 if levels else 0);h=KNOWN.get(t.get('name'),h);b=t['building'];kind=KIND.get(b,0)
    if h>0:tagged+=1
    else:
        u=rnd(i)
        storeys=1+int(u*1.5) if A<90 else 1+int(u*2.3) if A<220 else 2+int(u*2.4) if A<600 else 2+int(u*3.6)
        if kind==3:storeys=2+u
        elif A>380 and b not in ('church','mosque','school','house','detached'):
            for x,z,rad,lo,hi in CORES:
                d=math.hypot(cx-x,cz-z)/rad
                if d<1 and u>.30+.45*d:storeys=lo+(hi-lo)*rnd(i,3)**1.7*(1-.5*d);break
        h=storeys*3.3+.8
    h=min(h,230)
    if kind==0 and h>13:kind=2 if h>28 and rnd(i,1)>.42 else 1
    buildings.append((i,t,r,A,cx,cz,h,kind))
print('buildings',len(buildings),'with real height data',tagged,'over 30 m',sum(b[6]>30 for b in buildings))

# ---------------------------------------------------------------- ground image
def art(path,half,size):
    a=np.asarray(Image.open(path).convert('RGB'),np.float32)
    n=a.shape[0];m=np.asarray((mask if half==NEAR else farmask).resize((n,n)),np.float32)/255
    def box(v,r):
        for axis in(0,1):
            c=np.cumsum(np.pad(v,[(r+1,r) if a==axis else (0,0) for a in(0,1)],'edge'),axis=axis,dtype=np.float64);k=2*r+1
            v=(np.take(c,range(k,c.shape[axis]),axis)-np.take(c,range(0,c.shape[axis]-k),axis))/k
        return v
    def blur(v,r):return np.asarray(Image.fromarray(box(box(v.reshape(n//8,8,n//8,8).mean((1,3)),r),r).astype(np.float32)).resize((n,n),Image.BICUBIC))
    # Sentinel mosaics of Lagos carry cloud haze. Remove its slow variation; keep real contrasts such as sand.
    r=max(4,int(420/(2*half/n)/8));w=blur(m,r)+.02;mean=np.stack([blur(a[...,c]*m,r)/w for c in range(3)],-1)
    level=np.array([(a[...,c]*m).sum()/m.sum() for c in range(3)]);drift=mean-level;amount=np.abs(drift).mean(-1,keepdims=True)
    keep=np.clip((amount-14)/34,0,1);out=level+(a-mean)*1.75+drift*keep
    grey=out.mean(-1,keepdims=True);out=grey+(out-grey)*1.55;out=(out-level)*1.08+level*np.array([1.03,1.0,.93])
    return Image.fromarray(np.clip(out,0,255).astype(np.uint8)).resize((size,size),Image.BICUBIC)
far=art(RAW+'s2-wide.jpg',FAR,2048);pack(far,farmask,1,1.1,OUT+'ground-far.webp',82)
NEAR_ART=art(RAW+'s2-near.jpg',NEAR,SIZE);K=SIZE/(2*NEAR);S=lambda pts:[((x+NEAR)*K,(z+NEAR)*K) for x,z in pts]
def bake_ground(cx,cz,half,path,quality):
    X0,Z0=cx-half,cz-half;K=SIZE/(2*half);S=lambda pts:[((x-X0)*K,(z-Z0)*K) for x,z in pts]
    k=SIZE/(2*NEAR);box=[(X0+NEAR)*k,(Z0+NEAR)*k,(X0+NEAR+2*half)*k,(Z0+NEAR+2*half)*k];ground=NEAR_ART.resize((SIZE,SIZE),Image.BICUBIC,box=box)
    mask=land_mask(half,SIZE,cx,cz);land=np.asarray(mask)>127
    def paint(color,opacity,test,soft=1.2):
        nonlocal ground
        m=Image.new('L',(SIZE,SIZE),0);d=ImageDraw.Draw(m);n=0
        for _,t,ring,inner in areas:
            if test(t) and len(ring)>3 and math.dist(ring[0],ring[-1])<1:
                d.polygon(S(ring),fill=int(opacity*255));n+=1
                for hole in inner:d.polygon(S(hole),fill=0)
        ground=Image.composite(Image.new('RGB',(SIZE,SIZE),color),ground,m.filter(ImageFilter.GaussianBlur(soft*K/.315)));return m
    green=paint((92,112,62),.55,lambda t:t.get('leisure') in('park','garden','golf_course') or t.get('landuse') in('grass','recreation_ground','cemetery','forest') or t.get('natural')=='wood')
    paint((64,88,52),.6,lambda t:t.get('natural')=='wetland');paint((226,203,160),.75,lambda t:t.get('natural') in('beach','sand'));paint((74,128,58),.8,lambda t:t.get('leisure')=='pitch',.6)
    # East Eko Atlantic was still sea when the 2016 satellite image was taken: colour the reclaimed land as sand.
    g=np.asarray(ground,np.float32).copy();c0,r0=int((2000-X0)*K),int((2560-Z0)*K);part=g[r0:,c0:];wetness=np.clip((part[...,2]-part[...,0]+28)/26,0,1)
    wetness=np.asarray(Image.fromarray((wetness*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3*K/.315)),np.float32)[...,None]/255
    part[:]=part*(1-wetness)+(np.array([214,192,148])+(part.mean(-1,keepdims=True)-90)*.25)*wetness
    hot=np.clip((g.min(-1,keepdims=True)*0+g[...,:1]-g[...,2:]-70)/60,0,1);g=g*(1-hot*.45)+(g.mean(-1,keepdims=True)*np.array([1.06,1.0,.86]))*hot*.45  # calm over-yellow sand
    # Satellite pixels at the shore are half water: replace them with the land colour just inland.
    inner=np.asarray(mask.filter(ImageFilter.GaussianBlur(5*K/.315)),np.float32)/255;inner=np.clip((inner-.93)/.07,0,1)*land;small=SIZE//8
    def spread(v):return np.asarray(Image.fromarray(soft(v.reshape(small,8,small,8).mean((1,3)))).resize((SIZE,SIZE),Image.BICUBIC))
    def soft(v):
        for r in (1,2):
            for axis in(0,1):
                c=np.cumsum(np.pad(v,[(r+1,r) if a==axis else (0,0) for a in(0,1)],'edge'),axis=axis,dtype=np.float64);k=2*r+1
                v=(np.take(c,range(k,c.shape[axis]),axis)-np.take(c,range(0,c.shape[axis]-k),axis))/k
        return v.astype(np.float32)
    weight=spread(inner);known=np.clip(weight*8,0,1)[...,None]
    fill=np.stack([spread(g[...,c]*inner)/np.maximum(weight,.02) for c in range(3)],-1);blend=(1-inner)[...,None]*known*land[...,None]
    g=g*(1-blend)+fill*blend
    ground=Image.fromarray(np.clip(g,0,255).astype(np.uint8))
    # Yards: concrete around offices and flats, swept earth around houses. Placed by rule, not surveyed.
    for test,reach,color,strength in ((lambda b:b[6]<=9 and b[3]>60,5,(168,142,108),.5),(lambda b:b[6]>9 or b[3]>900,13,(146,143,137),.82)):
        m=Image.new('L',(SIZE,SIZE),0);d=ImageDraw.Draw(m);w=int(2*reach*K)
        for b in buildings:
            if test(b) and b[5]<2700:q=S(b[2]);d.polygon(q,fill=255);d.line(q+q[:2],fill=255,width=w)
        a=np.asarray(m.filter(ImageFilter.GaussianBlur(1.4*K/.315)),np.float32)[...,None]/255*strength*land[...,None];g=np.asarray(ground,np.float32);ground=Image.fromarray(np.clip(g*(1-a)+(np.array(color)*.75+g.mean(-1,keepdims=True)*.25)*a,0,255).astype(np.uint8))
    foot=Image.new('L',(SIZE,SIZE),0);d=ImageDraw.Draw(foot)
    for b in buildings:d.polygon(S(b[2]),fill=255)
    shade=np.asarray(foot.filter(ImageFilter.GaussianBlur(2.6*K/.315)),np.float32)/255  # soft contact shadow around each building
    g=np.asarray(ground,np.float32)*(1-.42*shade)[...,None];rng=np.random.default_rng(4);g*=rng.normal(1,.045,(SIZE,SIZE,1)).astype(np.float32)
    ground=Image.fromarray(np.clip(g,0,255).astype(np.uint8));G=np.asarray(ground,np.int16)

    cast=Image.new('L',(SIZE,SIZE),0);d=ImageDraw.Draw(cast)  # sun shadows: each footprint swept away from the sun
    for b in buildings:
        reach=b[6]/SUN[2];steps=max(1,int(reach*K/1.6))
        for k in range(steps+1):
            q=reach*k/steps;d.polygon(S([(x-SUN[0]*q,z-SUN[1]*q) for x,z in b[2]]),fill=255)
    light=1-np.asarray(cast.filter(ImageFilter.GaussianBlur(.7*K/.315)),np.float32)/255
    pack(ground,mask,light,.9,path,quality)
    return ground,G,foot,green


ground,G,foot,green=bake_ground(0,0,NEAR,OUT+'ground.webp',74)
bake_ground(*CORE,OUT+'ground-core.webp',84)

# ---------------------------------------------------------------- roads and bridges
CLASS={'motorway':(5,13),'trunk':(5,12),'primary':(4,11),'secondary':(3,9.5),'tertiary':(2,8),'motorway_link':(4,7.5),'trunk_link':(4,7),'primary_link':(3,7),'secondary_link':(3,6.5),'residential':(1,6),'unclassified':(1,6),'living_street':(1,5),'rail':(0,3)}
inside=lambda p:abs(p[0])<NEAR and abs(p[1])<NEAR
is_bridge=lambda t:t.get('bridge','no')!='no'
near=lambda p:(round(p[0],1),round(p[1],1));ends={}
for i,t,p in ways:
    if is_bridge(t):
        for q in (p[0],p[-1]):ends[near(q)]=ends.get(near(q),0)+1
# Bridges climb from where they touch land. Distance to the nearest touchdown (along the bridge) sets the deck height.
graph={};down=[]
for i,t,p in ways:
    if is_bridge(t):
        for a,b in zip(p,p[1:]):graph.setdefault(near(a),[]).append((near(b),math.dist(a,b)));graph.setdefault(near(b),[]).append((near(a),math.dist(a,b)))
for i,t,p in ways:
    if is_bridge(t):down+=[near(q) for q in(p[0],p[-1]) if len(graph[near(q)])<2]
import heapq
climb={n:0 for n in down};heap=[(0,n) for n in down];heapq.heapify(heap)
while heap:
    dist,n=heapq.heappop(heap)
    if dist>climb[n]:continue
    for m,w in graph[n]:
        if dist+w<climb.get(m,1e9):climb[m]=dist+w;heapq.heappush(heap,(dist+w,m))
def deck(dist):q=min(1,dist/170);return 10.5*q*q*(3-2*q)
def densify(p):  # deck points at most 30 m apart, each with its height
    out=[]
    for a,b in zip(p,p[1:]):
        n=max(1,math.ceil(math.dist(a,b)/30));da,db=climb.get(near(a),0),climb.get(near(b),0);L=math.dist(a,b)
        out+=[(a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n,deck(min(da+L*k/n,db+L*(1-k/n)))) for k in range(n)]
    return out+[(*p[-1],deck(climb.get(near(p[-1]),0)))]
roads=[]
roadmask=Image.new('L',(SIZE,SIZE),0);d=ImageDraw.Draw(roadmask)
for i,t,p in ways:
    cls,width=CLASS[t.get('highway') or 'rail'];lanes=number(t.get('lanes'))
    if lanes>=2 and cls>1:width=max(width,lanes*3.4+1.5)
    bridge=is_bridge(t) and len(p)>1;flags=0
    if bridge:flags=1|(2 if ends[near(p[0])]<2 else 0)|(4 if ends[near(p[-1])]<2 else 0)|(8 if t.get('oneway')=='yes' else 0)
    elif t.get('oneway')=='yes':flags=8
    run=[]
    for q in (densify(p) if bridge else [(*v,0) for v in simplify(p,.8)])+[None]:
        if q and inside(q):run.append(q)
        else:
            if len(run)>1:
                water=sum(not is_land(*v[:2]) for v in run)/len(run)
                roads.append((cls,flags|(16 if water>.3 else 0),width,run,t.get('name')));d.line(S([v[:2] for v in run]),fill=255,width=max(1,int(width*K)))
            run=[]
print('roads',len(roads),'bridge spans',sum(r[1]&1 for r in roads))

# ---------------------------------------------------------------- trees: where the satellite or the map says green
blocked=(np.asarray(foot.filter(ImageFilter.MaxFilter(3)))>0)|(np.asarray(roadmask.filter(ImageFilter.MaxFilter(3)))>0)|~land
park=np.asarray(green)>60;excess=G[...,1]*2-G[...,0]-G[...,2]
excess=np.asarray(Image.fromarray(np.clip(excess+128,0,255).astype(np.uint8)).filter(ImageFilter.BoxBlur(3)),np.int16)-128
CX,CZ,CH=CORE;in_core=lambda x,z:abs(x-CX)<CH and abs(z-CZ)<CH
def free(x,z):c,r=int((x+NEAR)*K),int((z+NEAR)*K);return 0<=c<SIZE and 0<=r<SIZE and not blocked[r,c]
trees=[];rng=np.random.default_rng(9)
def scatter(points,limit,scale):
    found=[]
    for x,z in points:
        if not free(x,z):continue
        c,r=int((x+NEAR)*K),int((z+NEAR)*K);chance=.30 if park[r,c] else np.clip((excess[r,c]-4)/40,0,.4)
        if z>2700 and x>-1300:chance=min(chance,.05)   # Eko Atlantic is still mostly bare sand
        if rng.random()<chance*scale:found.append((x,z,rng.random(),excess[r,c]))
    rng.shuffle(found);return found[:limit]
trees+=scatter(rng.uniform((CX-CH,CZ-CH),(CX+CH,CZ+CH),(700000,2)),23000,1)
trees+=[t for t in scatter(rng.uniform(-NEAR+60,NEAR-60,(260000,2)),14000,1) if not in_core(t[0],t[1]) and math.hypot(t[0],t[1])<6300][:7000]
for cls,flags,width,run,_ in roads:
    if flags&17 or not 1<=cls<=4:continue
    for a,b in zip(run,run[1:]):
        l=math.dist(a[:2],b[:2])
        for k in range(int(l/14)):
            if rng.random()>.34:continue
            t=(k+rng.random())/max(1,l/14);side=rng.choice((-1,1))*(width/2+2.6);x=a[0]+(b[0]-a[0])*t-(b[1]-a[1])/l*side;z=a[1]+(b[1]-a[1])*t+(b[0]-a[0])/l*side
            if in_core(x,z) and free(x,z):trees.append((x,z,rng.random()*.8,0))
trees=[(float(x),float(z),float(q),e) for x,z,q,e in trees][:40000];print('trees',len(trees))

# ---------------------------------------------------------------- compound walls: most plots in Lagos are fenced. Placed by rule, not surveyed.
quant_=lambda v:max(-32767,min(32767,round(v*4)))
taken=np.asarray(Image.fromarray(blocked.astype(np.uint8)*255)).copy()>0;fences=[]
for i,t,r,A,cx,cz,h,kind in buildings:
    if not in_core(cx,cz) or not 90<A<2600 or h>30 or rnd(i,11)>.8:continue
    _,ox,oz,hw,hd,a=obb(r);gap=3.2+3.5*rnd(i,12);c_,s_=math.cos(a),math.sin(a);w,d_=hw+gap,hd+gap*1.25
    q=[(ox+u*c_-v*s_,oz+u*s_+v*c_) for u,v in((-w,-d_),(w,-d_),(w,d_),(-w,d_))]
    for p0,p1 in zip(q,q[1:]+q[:1]):
        l=math.dist(p0,p1);m=max(2,int(l/1.6));pts=[(p0[0]+(p1[0]-p0[0])*k/m,p0[1]+(p1[1]-p0[1])*k/m) for k in range(m+1)];cells=[(int((z+NEAR)*K),int((x+NEAR)*K)) for x,z in pts]
        ok=[0<=y<SIZE and 0<=x<SIZE and not taken[y,x] for y,x in cells];best=(0,0);start=None
        for k,good in enumerate(ok+[False]):
            if good and start is None:start=k
            if not good and start is not None:
                if k-1-start>best[1]-best[0]:best=(start,k-1)
                start=None
        if best[1]-best[0]<4:continue
        fences+=[*pts[best[0]],*pts[best[1]]]
        for y,x in cells[best[0]:best[1]+1]:taken[max(0,y-1):y+2,max(0,x-1):x+2]=True
print('fences',len(fences)//4)
parked=[]   # rows of parked cars beside the larger buildings
for i,t,r,A,cx,cz,h,kind in buildings:
    if not in_core(cx,cz) or (h<9 and A<700) or cz>4300:continue
    for k in range(len(r)):
        p0,p1=r[k],r[(k+1)%len(r)];l=math.dist(p0,p1)
        if l<14 or rnd(i,40+k)>.62:continue
        ux,uz=(p1[0]-p0[0])/l,(p1[1]-p0[1])/l;ox,oz=uz,-ux
        for s in np.arange(2,l-2,2.75):
            if rng.random()<.38:continue
            x=p0[0]+ux*s+ox*6.4;z=p0[1]+uz*s+oz*6.4;spots=[(int((z+oz*q+NEAR)*K),int((x+ox*q+NEAR)*K)) for q in(-2,0,2)]
            if any(taken[y,x_] for y,x_ in spots):continue
            parked+=[quant_(x),quant_(z),int(((math.atan2(ox,oz)+(math.pi if rng.random()<.5 else 0))%(2*math.pi))*1000)]
print('parked',len(parked)//3)

# ---------------------------------------------------------------- illustrated map for the minimap and the big map
AREA=(-400,900,4700);M=3000;q=M*2/(2*AREA[2]);ax,az=AREA[0]-AREA[2],AREA[1]-AREA[2];T=lambda pts:[((x-ax)*q,(z-az)*q) for x,z in pts]
km=SIZE/(2*NEAR);crop=[(ax+NEAR)*km,(az+NEAR)*km,(ax+NEAR+2*AREA[2])*km,(az+NEAR+2*AREA[2])*km]
base=np.asarray(ground.resize((M*2,M*2),Image.BICUBIC,box=crop).filter(ImageFilter.GaussianBlur(2)),np.float32);base=base*.62+np.array([222,214,186])*.38
wet=np.asarray(mask.resize((M*2,M*2),Image.BICUBIC,box=crop),np.float32)/255;shallow=np.asarray(mask.resize((650,650),Image.BICUBIC,box=crop).filter(ImageFilter.GaussianBlur(7)).resize((M*2,M*2),Image.BICUBIC),np.float32)/255
sea_c=np.array([24,92,120])+(np.array([92,176,184])-np.array([24,92,120]))*np.clip(shallow*1.5,0,1)[...,None]
im=Image.fromarray(np.clip(np.where(wet[...,None]>.5,base,sea_c),0,255).astype(np.uint8));d=ImageDraw.Draw(im)
for x,z,y in [(t[0],t[1],t[2]) for t in trees]:cx,cz=(x-ax)*q,(z-az)*q;d.ellipse([cx-3,cz-3,cx+3,cz+3],fill=(86,124,72))
for cls,flags,width,run,_ in sorted(roads,key=lambda r:r[0]):
    pts=T([v[:2] for v in run]);w=max(2,round(width*q*(1.5 if cls>2 else .8)))
    if cls>2 or flags&1:d.line(pts,fill=(120,104,84),width=w+4,joint='curve')
    d.line(pts,fill=(255,226,150) if cls>3 else (255,246,218) if cls>1 else (236,226,200) if cls else (120,120,120),width=w,joint='curve')
for b in buildings:d.polygon(T([(x+b[6]*.25,z-b[6]*.2) for x,z in b[2]]),fill=(150,136,112))
for b in buildings:d.polygon(T(b[2]),fill=(206,226,232) if b[7]==2 else (244,236,216) if b[6]>13 else (221,180,146) if rnd(b[0],7)<.5 else (226,212,184))
im.resize((M,M),Image.LANCZOS).save(OUT+'map.webp',quality=80,method=4)

# ---------------------------------------------------------------- packing
WALL=[(226,214,188),(214,196,164),(233,228,214),(203,190,170),(222,186,150),(196,203,196),(231,214,150),(205,160,138),(186,196,206)]
ROOF=[(126,74,54),(142,86,60),(108,68,56),(150,142,132),(122,120,116),(96,112,124),(88,110,98),(168,158,144)]
bcount=[];bkind=[];bheight=[];bcolor=[];coords=[];solids=[];landmarks=[]
def quant(v):return max(-32767,min(32767,round(v*4)))
buildings.sort(key=lambda b:(math.floor(b[4]/700),math.floor(b[5]/700)))
for i,t,r,A,cx,cz,h,kind in buildings:
    bcount.append(len(r));bkind.append(kind);bheight.append(round(h*10))
    w=WALL[int(rnd(i,5)*len(WALL))];j=.88+.2*rnd(i,6);ro=np.array(ROOF[int(rnd(i,7)**1.4*len(ROOF))],float)
    c,rr=int((cx+NEAR)*K),int((cz+NEAR)*K);sat=G[rr,c]*1.35;ro=ro*.62+np.minimum(sat,215)*.38
    if h>13:ro=np.array([150,146,138])*(.8+.3*rnd(i,8))
    bcolor.append([min(255,int(v*j)) for v in w]+[int(v) for v in np.clip(ro,0,255)])
    for x,z in r:coords+=[quant(x),quant(z)]
    if h>12.5:_,ox,oz,hw,hd,a=obb(r);solids.append([round(v,2) for v in (ox,oz,hw,hd,a,h)])
    if 'name' in t and h>38:landmarks.append([t['name'],round(cx),round(cz),round(h)])
rheight=[];rcount=[];rclass=[];rflags=[];rwidth=[]
for cls,flags,width,run,_ in roads:
    rcount.append(len(run));rclass.append(cls);rflags.append(flags);rwidth.append(round(width*10))
    for x,z,y in run:coords+=[quant(x),quant(z)];rheight.append(round(y*10))
tcoords=[v for t in trees for v in (quant(t[0]),quant(t[1]))];tsize=[int(t[2]*255) for t in trees]
# open water for moving boats: x, z, free radius
free=mask.resize((812,812),Image.BOX);k8=812/(2*NEAR);boats=[]
dry=np.asarray(free)>8;ship=json.load(open('data/carrier.json'));dry=dry.copy();r_,c_=np.ogrid[:812,:812];dry|=np.hypot(c_/k8-NEAR-ship['x'],r_/k8-NEAR-ship['z'])<230
rng=np.random.default_rng(21);tries=[(-2700,-600),(-1500,1100),(-3400,-1500),(-1050,2300),(300,520),(1900,330),(3300,620),(-2500,-3400),(-900,-3300),(1800,-3000),(4700,-600)]
for i in range(6000):
    a=tries[i%len(tries)];x,z=a[0]+rng.normal(0,700),a[1]+rng.normal(0,600);c,r=int((x+NEAR)*k8),int((z+NEAR)*k8);R=0
    for rad in (70,120,180,260):
        n=int(rad*k8)+1
        if c-n<0 or r-n<0 or c+n>=812 or r+n>=812 or dry[r-n:r+n+1,c-n:c+n+1].any():break
        R=rad
    if R and all(math.hypot(x-b[0],z-b[1])>R+b[2]*.6 for b in boats):boats.append([round(x),round(z),R])
    if len(boats)>=18:break
link=[q for i,t,p in ways if t.get('name')=='Lekki - Ikoyi Bridge' and is_bridge(t) for q in p]
cx,cz=(min(q[0] for q in link)+max(q[0] for q in link))/2,(min(q[1] for q in link)+max(q[1] for q in link))/2
spans=[(math.dist(((a[0]+b[0])/2,(a[1]+b[1])/2),(cx,cz)),a,b) for i,t,p in ways if t.get('name')=='Lekki - Ikoyi Bridge' and is_bridge(t) for a,b in zip(p,p[1:]) if not is_land((a[0]+b[0])/2,(a[1]+b[1])/2)]
near_=sorted(spans)[:2];mx=sum((a[0]+b[0])/2 for _,a,b in near_)/2;mz=sum((a[1]+b[1])/2 for _,a,b in near_)/2;ang=math.atan2(near_[0][2][1]-near_[0][1][1],near_[0][2][0]-near_[0][1][0])
print('link',link)
mast=[round(mx,1),round(mz,1),round(ang,4)]
for side in(-1,1):solids.append([round(v,2) for v in (mx-math.sin(ang)*15*side,mz+math.cos(ang)*15*side,2.4,3.2,ang,92)])
# the carrier: boxes in ship axes, turned into world axes
ct,st=math.cos(ship['turn']),math.sin(ship['turn'])
for lx,lz,hw,hd,top in ship['boxes']:solids.append([round(ship['x']+lx*ct+lz*st,2),round(ship['z']-lx*st+lz*ct,2),hw,hd,round(-ship['turn'],4),top])
parks=sum(1 for _,t,r,_ in areas if t.get('leisure') in('park','garden'))
print('boats',len(boats),boats,'mast',mast,'parks',parks)
sections={'coords':np.array(coords,'<i2'),'treeCoords':np.array(tcoords,'<i2'),'height':np.array(bheight,'<u2'),'roadCount':np.array(rcount,'<u2'),'roadHeight':np.array(rheight,'u1'),'roadWidth':np.array(rwidth,'<u2'),'parked':np.array(parked,'<i2'),'fences':np.array([quant(v) for v in fences],'<i2'),'solids':np.array(solids,'<f4').ravel(),'count':np.array(bcount,'u1'),'kind':np.array(bkind,'u1'),'color':np.array(bcolor,'u1').ravel(),'roadClass':np.array(rclass,'u1'),'roadFlags':np.array(rflags,'u1'),'treeSize':np.array(tsize,'u1')}
TYPE={'<i2':'Int16','<u2':'Uint16','<f4':'Float32','|u1':'Uint8'};table={};blob=b''
for k,v in sections.items():
    blob+=b'\0'*(-len(blob)%4);table[k]=[TYPE[v.dtype.str],len(blob),int(v.size)];blob+=v.tobytes()
named=[[n,round(x),round(z),p] for x,z,n,p in places if inside((x,z))]
stadiums=[[t.get('name','Stadium'),*[round(sum(q[a] for q in r)/len(r)) for a in(0,1)]] for _,t,r,_ in areas if t.get('leisure')=='stadium']
header=json.dumps({'half':NEAR,'core':CORE,'area':AREA,'farHalf':FAR,'sections':table,'places':named,'landmarks':sorted(landmarks,key=lambda l:-l[3])[:60],'stadiums':stadiums,'heightsTagged':tagged,'sun':SUN,'boats':boats,'mast':mast,'parks':parks,'credits':'Map data (c) OpenStreetMap contributors (ODbL). Imagery: Sentinel-2 cloudless 2016 by EOX, contains modified Copernicus Sentinel data 2016.'},ensure_ascii=False).encode()
header+=b' '*(-(len(header)+8)%4)
open(OUT+'city.bin','wb').write(b'LGS1'+len(header).to_bytes(4,'little')+header+blob)
old=json.load(open('data/world-colliders.json'));old.pop('boxes',None);old['solids']=[[round(v,2) for v in s] for s in solids];json.dump(old,open('data/world-colliders.json','w'),separators=(',',':'))
print('solids',len(solids),'landmarks',landmarks[:0],'city.bin %.2f MB'%((len(blob)+len(header))/1e6),'places',len(named),stadiums)
print('bridges',sorted({r[4] for r in roads if r[1]&1 and r[4]}))
print('tallest',sorted(landmarks,key=lambda l:-l[3])[:25])
