import * as THREE from 'three';
import { facadeMaterial, STYLE, PART } from './facade-material.js';
// Real footprints extruded into merged meshes per map cell. Inside the core every building also gets parapets,
// balconies, sun-breakers and rooftop equipment as solid geometry, built the first time the player comes near.
const CELL=1000,FINE=400,SEE=1250;
// Buildings people know. Their footprints and names are from OpenStreetMap; the look is chosen by hand.
const KNOWN={'NECOM House':[STYLE.fins,[226,218,200]],'Union Bank Building':[STYLE.fins,[214,208,196]],'Independence House':[STYLE.grid,[196,190,178]],'Bookshop House':[STYLE.strip,[224,216,200]],'Civic Towers':[STYLE.glass,[150,170,180]],'Eko Tower II':[STYLE.condo,[232,228,218]],'Eko Signature':[STYLE.strip,[232,228,218]],'Black Pearl Tower':[STYLE.glass,[70,74,80]],'Champagne Pearl Tower':[STYLE.condo,[226,206,170]],'The Pink Star Tower':[STYLE.condo,[224,180,170]],'Oban Azuri Tower':[STYLE.condo,[236,236,232]],'Zuna Azuri Tower':[STYLE.condo,[236,236,232]],'Orun Azuri Tower':[STYLE.condo,[236,236,232]],'51 Bourdillon':[STYLE.condo,[214,216,216]],'4 Bourdillon':[STYLE.condo,[228,224,214]],'First Bank Nigeria Headquarters':[STYLE.glass,[120,140,160]],'Sterling Tower':[STYLE.strip,[230,226,220]],'NCR':[STYLE.grid,[210,204,190]],'Metropolitan Towers':[STYLE.condo,[222,214,198]]};
class Mesher{
 constructor(cx,cz){this.cx=cx;this.cz=cz;this.position=[];this.normal=[];this.wall=[];this.color=[];this.index=[];}
 v(x,y,z,n,u,top,l,part,edge,rgb,code){this.position.push(Math.round((x-this.cx)*32),Math.round(y*32),Math.round((z-this.cz)*32),1);this.normal.push(Math.round(n[0]*127),Math.round(n[1]*127),Math.round(n[2]*127),0);this.wall.push(Math.min(65535,Math.round(u*16)),Math.min(65535,Math.round(top*16)),Math.min(65535,Math.round(l*16)),part*256+edge);this.color.push(rgb[0],rgb[1],rgb[2],code);return this.position.length/4-1;}
 quad(a,b,c,d,n,part,rgb,code,top=0){const l=Math.hypot(b[0]-a[0],b[2]-a[2]),k=[a,b,c,d].map((p,i)=>this.v(p[0],p[1],p[2],n,i===1||i===2?l:0,top||a[1],l,part,0,rgb,code));this.index.push(k[0],k[1],k[2],k[0],k[2],k[3]);}
 // A box aligned with direction (ex,ez): centre, length along, depth across, bottom and top. Bottom face is skipped unless asked for.
 box(x,z,ex,ez,l,w,y0,y1,rgb,code,part=PART.solid,under=false){const hx=ex*l/2,hz=ez*l/2,ox=ez*w/2,oz=-ex*w/2,p=(s,t,y)=>[x+hx*s+ox*t,y,z+hz*s+oz*t],face=(a,b,n)=>this.quad([...a.slice(0,1),y0,a[2]],[b[0],y0,b[2]],[b[0],y1,b[2]],[a[0],y1,a[2]],n,part,rgb,code,y1);
  face(p(1,1,0),p(-1,1,0),[ez,0,-ex]);face(p(-1,-1,0),p(1,-1,0),[-ez,0,ex]);face(p(1,-1,0),p(1,1,0),[ex,0,ez]);face(p(-1,1,0),p(-1,-1,0),[-ex,0,-ez]);
  this.quad(p(1,1,y1),p(-1,1,y1),p(-1,-1,y1),p(1,-1,y1),[0,1,0],part,rgb,code);if(under)this.quad(p(1,-1,y0),p(-1,-1,y0),p(-1,1,y0),p(1,1,y0),[0,-1,0],part,rgb,code);}
 drum(x,z,r,y0,y1,rgb,code,n=9){for(let i=0;i<n;i++){const a=i/n*6.2832,b=(i+1)/n*6.2832,m=(a+b)/2,p=[x+Math.cos(a)*r,0,z+Math.sin(a)*r],q=[x+Math.cos(b)*r,0,z+Math.sin(b)*r];this.quad([p[0],y0,p[2]],[p[0],y1,p[2]],[q[0],y1,q[2]],[q[0],y0,q[2]],[Math.cos(m),0,Math.sin(m)],PART.solid,rgb,code);const k=[[x,y1+r*.22,z],[q[0],y1,q[2]],[p[0],y1,p[2]]].map(t=>this.v(...t,[Math.cos(m)*.25,.97,Math.sin(m)*.25],0,0,0,PART.solid,0,rgb,code));this.index.push(...k);}}
 mesh(material){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Int16Array(this.position),4));g.setAttribute('normal',new THREE.BufferAttribute(new Int8Array(this.normal),4,true));g.setAttribute('wall',new THREE.BufferAttribute(new Uint16Array(this.wall),4));g.setAttribute('color',new THREE.BufferAttribute(new Uint8Array(this.color),4,true));g.setIndex(this.index);
  const mesh=new THREE.Mesh(g,material);mesh.position.set(this.cx,0,this.cz);mesh.scale.setScalar(1/32);mesh.updateMatrixWorld(true);mesh.matrixAutoUpdate=false;mesh.castShadow=mesh.receiveShadow=true;g.computeBoundingSphere();mesh.userData.center=[this.cx,this.cz];return mesh;}
}
const hash=(a,b)=>{let v=Math.imul(a+1,2654435761)^Math.imul(b+7,40503);v^=v>>>15;v=Math.imul(v,2246822519);v^=v>>>13;return (v>>>0)/4294967296;};
export function createBuildings(city,sunDirection,surfaces,street=()=>{}){
 const {coords,count,height,kind,color}=city,[CX,CZ,CH]=city.core,cells=new Map(),fine=new Map(),named=new Map();
 for(const [name,x,z] of city.landmarks)if(KNOWN[name])named.set(name,[x,z]);
 const cellFor=(x,z,tall)=>{const i=Math.floor(x/CELL),j=Math.floor(z/CELL),key=`${i},${j},${tall}`;let o=cells.get(key);if(!o){o=new Mesher((i+.5)*CELL,(j+.5)*CELL);o.tall=tall;cells.set(key,o);}return o;};
 let c=0;const list=[];
 for(let b=0;b<count.length;b++){
  const n=count[b],ring=[];let mx=0,mz=0,area=0;for(let k=0;k<n;k++,c+=2){const x=coords[c]/4,z=coords[c+1]/4;ring.push([x,z]);mx+=x/n;mz+=z/n;}
  for(let k=0;k<n;k++){const p=ring[k],q=ring[(k+1)%n];area+=(p[0]*q[1]-q[0]*p[1])/2;}area=Math.abs(area);
  const h=height[b]/10,type=kind[b],k6=b*6,core=Math.abs(mx-CX)<CH&&Math.abs(mz-CZ)<CH,u=hash(b,1),seed=Math.floor(hash(b,2)*32);
  let wall=[color[k6],color[k6+1],color[k6+2]],roof=[color[k6+3],color[k6+4],color[k6+5]],style=type===3?STYLE.shed:h<=7.6&&area<420?STYLE.house:STYLE.flats;
  const home=mx>1300||mz>2600;                                   // Ikoyi, Victoria Island east and Eko Atlantic: newer apartment towers
  if(type===2)style=u<(home?.5:.72)?STYLE.glass:home?STYLE.condo:STYLE.strip;
  else if(type===1)style=home?(u<.55?STYLE.condo:u<.8?STYLE.flats:STYLE.strip):u<.27?STYLE.grid:u<.5?STYLE.strip:u<.72?STYLE.fins:STYLE.flats;
  if(core&&h>38)for(const [name,[x,z]] of named)if(Math.hypot(x-mx,z-mz)<14){[style,wall]=KNOWN[name];break;}
  if(style===STYLE.glass)wall=wall.map(v=>v*.55|0);else if(style>=STYLE.grid&&style<=STYLE.fins){const g=(wall[0]+wall[1]+wall[2])/3;wall=wall.map(v=>Math.min(235,v*.45+g*.5|0));}
  const o={ring,mx,mz,area,h,style,seed,wall,roof,code:style*32+seed,b,n},out=cellFor(mx,mz,h>13);
  o.pitched=n===4&&area<900&&(style===STYLE.house||style===STYLE.shed||style===STYLE.flats&&h<13&&u<.7);
  shell(out,o,core);if(core){const key=`${Math.floor(mx/FINE)},${Math.floor(mz/FINE)}`;if(!fine.has(key))fine.set(key,{cx:(Math.floor(mx/FINE)+.5)*FINE,cz:(Math.floor(mz/FINE)+.5)*FINE,list:[],mesh:null});fine.get(key).list.push(o);}
 }
 const fineFor=(x,z)=>{const i=Math.floor(x/FINE),j=Math.floor(z/FINE),key=`${i},${j}`;if(!fine.has(key))fine.set(key,{cx:(i+.5)*FINE,cz:(j+.5)*FINE,list:[],mesh:null});return fine.get(key);};
 // Compound walls and gates around the plots, then lamp posts, poles and billboards along the streets.
 const f=city.fences,shades=[[214,204,182],[226,220,206],[198,176,146],[186,180,170],[222,204,150]],gates=[[34,44,60],[70,34,26],[30,32,34],[34,70,52]];
 for(let i=0,k=0;i<f.length;i+=4,k++){const x0=f[i]/4,z0=f[i+1]/4,x1=f[i+2]/4,z1=f[i+3]/4,l=Math.hypot(x1-x0,z1-z0),ex=(x1-x0)/l,ez=(z1-z0)/l,tone=shades[k%5],high=2+hash(k,3)*.8,gate=l>13&&hash(k,4)<.45;
  fineFor((x0+x1)/2,(z0+z1)/2).list.push({draw(m){const run=(a,b)=>m.box(x0+ex*(a+b)/2,z0+ez*(a+b)/2,ex,ez,b-a,.24,0,high,tone,k%32,PART.plain);if(gate){const g=l*.5;run(0,g-2.4);run(g+2.4,l);m.box(x0+ex*g,z0+ez*g,ex,ez,4.7,.1,.1,high+.1,gates[k%4],0);for(const s of [-2.5,2.5])m.box(x0+ex*(g+s),z0+ez*(g+s),ex,ez,.5,.5,0,high+.5,tone,k%32,PART.plain);}else run(0,l);}});}
 street((x,z,draw)=>fineFor(x,z).list.push({draw}));
 const material=facadeMaterial(surfaces,sunDirection),root=new THREE.Group(),low=[],tall=[];root.name='Lagos buildings (OpenStreetMap)';let triangles=0;const details=new THREE.Group();details.name='Building details';root.add(details);
 for(const o of cells.values()){const mesh=o.mesh(material);triangles+=o.index.length/3;root.add(mesh);(o.tall?tall:low).push(mesh);}
 const near=[...fine.values()];let built=0;
 const buildNear=o=>{const m=new Mesher(o.cx,o.cz);for(const b of o.list)b.draw?b.draw(m):dress(m,b);o.mesh=m.mesh(material);o.mesh.visible=false;o.list=null;details.add(o.mesh);built++;};
 // At most one new cell per frame, nearest first, so flying never stalls.
 const update=(x,z,budget=1)=>{let next=[];for(const o of near){const d=Math.hypot(o.cx-x,o.cz-z);if(o.mesh)o.mesh.visible=d<SEE;else if(d<SEE+450)next.push([d,o]);}if(next.length){next.sort((a,b)=>a[0]-b[0]);for(const [,o] of next.slice(0,budget))buildNear(o);}};
 return {root,low,tall,material,triangles,count:count.length,update,detailRoot:details,details:()=>({cells:near.length,built})};
}
const inward=(ring,k,d)=>{const n=ring.length,p=ring[k],a=ring[(k+n-1)%n],b=ring[(k+1)%n];let ux=p[0]-a[0],uz=p[1]-a[1],vx=b[0]-p[0],vz=b[1]-p[1];const lu=Math.hypot(ux,uz)||1,lv=Math.hypot(vx,vz)||1;ux/=lu;uz/=lu;vx/=lv;vz/=lv;let nx=-(uz+vz),nz=ux+vx;const l=Math.hypot(nx,nz)||1;nx/=l;nz/=l;const s=d/Math.max(.45,-(nx*uz)+nz*ux);return [p[0]+nx*s,p[1]+nz*s];};
function shell(out,o,core){
 const {ring,n,h,wall,roof,code,mx,mz}=o,lip=core&&!o.pitched&&n<=28&&h>4?(h>13?1.3:.85):0;let hidden=0;
 for(let k=0;k<n;k++){const p=ring[k],q=ring[(k+1)%n],l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l<.05)continue;const ex=(q[0]-p[0])/l,ez=(q[1]-p[1])/l,N=[ez,0,-ex],e=Math.floor(hash(o.b,k+20)*255),part=l<2.1||(o.style<2&&l<8&&e<70&&hidden++<2)?PART.blank:PART.wall,y=h+lip;
  const a=out.v(p[0],0,p[1],N,0,h,l,part,e,wall,code),t=out.v(p[0],y,p[1],N,0,h,l,part,e,wall,code),d=out.v(q[0],0,q[1],N,l,h,l,part,e,wall,code),f=out.v(q[0],y,q[1],N,l,h,l,part,e,wall,code);out.index.push(a,t,d,t,f,d);
  if(lip){const i=inward(ring,k,.28),j=inward(ring,(k+1)%n,.28);out.quad([p[0],y,p[1]],[i[0],y,i[1]],[j[0],y,j[1]],[q[0],y,q[1]],[0,1,0],PART.plain,wall.map(v=>v*.9|0),code,y);out.quad([i[0],h,i[1]],[j[0],h,j[1]],[j[0],y,j[1]],[i[0],y,i[1]],[-ez,0,ex],PART.plain,wall,code,y);}
 }
 if(o.pitched){                                                   // hipped sheet-metal roof with overhanging eaves
  const over=.75,e=ring.map(([x,z])=>{const dx=x-mx,dz=z-mz,l=Math.hypot(dx,dz)||1;return [x+dx/l*over,z+dz/l*over];}),l0=Math.hypot(e[1][0]-e[0][0],e[1][1]-e[0][1]),l1=Math.hypot(e[2][0]-e[1][0],e[2][1]-e[1][1]),s=l0>=l1?0:1,long=Math.max(l0,l1),short=Math.min(l0,l1),rise=Math.min(4.6,short*.27),inset=Math.min(.48,short/2/long);
  const at=k=>e[(k+s)%4],mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2],m0=mid(at(3),at(0)),m1=mid(at(1),at(2)),r0=[m0[0]+(m1[0]-m0[0])*inset,h+rise,m0[1]+(m1[1]-m0[1])*inset],r1=[m1[0]+(m0[0]-m1[0])*inset,h+rise,m1[1]+(m0[1]-m1[1])*inset],E=[0,1,2,3].map(k=>[at(k)[0],h-.1,at(k)[1]]);
  const face=pts=>{const a=pts[0],b=pts[1],c=pts[2],u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];let N=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const l=Math.hypot(...N)||1;N=N.map(x=>x/l);const flip=N[1]<0;if(flip)N=N.map(x=>-x);const ids=pts.map(p=>out.v(...p,N,0,h,0,PART.pitched,0,roof,code));for(let i=1;i<ids.length-1;i++)out.index.push(ids[0],...(flip?[ids[i+1],ids[i]]:[ids[i],ids[i+1]]));};
  face([E[0],E[1],r1,r0]);face([E[1],E[2],r1]);face([E[2],E[3],r0,r1]);face([E[3],E[0],r0]);
  if(core)for(let k=0;k<4;k++){const a=E[k],b=E[(k+1)%4],l=Math.hypot(b[0]-a[0],b[2]-a[2])||1,N=[(b[2]-a[2])/l,0,-(b[0]-a[0])/l];out.quad([a[0],a[1]-.28,a[2]],[a[0],a[1],a[2]],[b[0],b[1],b[2]],[b[0],b[1]-.28,b[2]],N,PART.solid,[206,200,188],code);const p=ring[(k+s)%4],q=ring[(k+s+1)%4];out.quad([a[0],a[1]-.28,a[2]],[b[0],b[1]-.28,b[2]],[q[0],h-.38,q[1]],[p[0],h-.38,p[1]],[0,-1,0],PART.solid,[190,184,170],code);}
 }else{
  const base=ring.map(([x,z])=>out.v(x,h,z,[0,1,0],0,h,0,PART.flat,0,roof,code));for(const [a,b2,d] of THREE.ShapeUtils.triangulateShape(ring.map(([x,z])=>new THREE.Vector2(x,z)),[])){const p=ring[a],q=ring[b2],r=ring[d],s=(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);out.index.push(base[a],...(s<0?[base[b2],base[d]]:[base[d],base[b2]]));}
 }
 // Lift houses and crowns are part of the skyline, so they are always there.
 if(h>15&&o.area>180){const s=Math.sqrt(o.area),p=ring[0],q=ring[1],l=Math.hypot(q[0]-p[0],q[1]-p[1])||1,ex=(q[0]-p[0])/l,ez=(q[1]-p[1])/l;if(inside(ring,mx,mz)){out.box(mx,mz,ex,ez,Math.min(16,s*.42),Math.min(11,s*.3),h,h+(h>45?6.5:3.6),wall,code,PART.plain);if(h>45){out.box(mx+ex*2,mz+ez*2,ex,ez,Math.min(8,s*.2),Math.min(6,s*.18),h+6.5,h+10,wall.map(v=>v*.85|0),code,PART.plain);out.box(mx,mz,ex,ez,.5,.5,h+10,h+Math.min(36,h*.28),[170,60,46],code);}}}
}
// Everything too small to matter from a kilometre away.
function dress(m,o){
 const {ring,n,h,wall,code,mx,mz,style,area}=o,R=k=>hash(o.b,k),light=wall.map(v=>Math.min(245,v*1.06|0)),dark=wall.map(v=>v*.62|0);
 if(style!==STYLE.glass&&style!==STYLE.shed&&n<=30)for(let k=0;k<n;k++){
  const p=ring[k],q=ring[(k+1)%n],l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l<4.5)continue;const ex=(q[0]-p[0])/l,ez=(q[1]-p[1])/l,nx=ez,nz=-ex,on=(s,d)=>[p[0]+ex*s+nx*d,p[1]+ez*s+nz*d];
  const size={0:3.3,1:3.3,4:3.4,5:3.5,6:3.4,7:3.4}[style],bay0={0:3.2,1:3.6,4:1.9,5:6.4,6:1.75,7:4.4}[style],floors=Math.max(1,Math.floor(h/size+.35)),storey=h/floors,bays=Math.max(1,Math.floor(l/bay0+.5)),bay=l/bays;
  if(style===STYLE.strip||style===STYLE.condo&&R(30)<.5){for(let f=1;f<=floors;f++){const [x,z]=on(l/2,.42);m.box(x,z,ex,ez,l+.8,.85,f*storey-.12,f*storey+.12,light,code,PART.plain,true);}}
  if(style===STYLE.fins){for(let i=0;i<=bays;i++){const [x,z]=on(Math.min(l-.15,Math.max(.15,i*bay)),.28);m.box(x,z,ex,ez,.3,.6,3.2,h+.6,light,code,PART.plain);}}
  if(style===STYLE.grid){for(let f=1;f<=floors;f++){const [x,z]=on(l/2,.2);m.box(x,z,ex,ez,l,.4,f*storey-.2,f*storey+.14,light,code,PART.plain,true);}}
  if(style===STYLE.flats&&floors>1&&R(k+40)<.62||style===STYLE.condo&&R(30)>=.5){                       // balconies with a solid or painted-rail front
   const span=style===STYLE.condo?1:Math.min(bays,1+Math.floor(R(41)*2)),gap=bays>span*2?span+1:span+(bays>1?1:0),deep=style===STYLE.condo?1.7:1.25,front=style===STYLE.condo?.35:R(42)<.6?1:.3;
   for(let i=Math.floor(R(43)*2)%Math.max(1,bays);i+span<=bays;i+=gap)for(let f=1;f<floors;f++){const w=span*bay-.35,y=f*storey,[x,z]=on((i+span/2)*bay,deep/2);m.box(x,z,ex,ez,w,deep,y-.16,y+.02,light,code,PART.plain,true);const [fx,fz]=on((i+span/2)*bay,deep-.06);m.box(fx,fz,ex,ez,w,.12,y+.02,y+front,R(44)<.35?dark:light,code,PART.plain);
    if(front<.9){m.box(fx,fz,ex,ez,w,.07,y+.98,y+1.05,[70,72,74],code);for(let s=-.5;s<=.5;s+=.25)m.box(fx+ex*w*s*.98,fz+ez*w*s*.98,ex,ez,.05,.05,y+front,y+.98,[70,72,74],code);}
    for(const s of [-.5,.5]){const [sx,sz]=on((i+span/2)*bay+s*(w-.12),deep/2);m.box(sx,sz,ex,ez,.12,deep,y+.02,y+front,light,code,PART.plain);}}
  }
  if(style<2||style===STYLE.grid||style===STYLE.strip){const units=Math.min(14,Math.floor(bays*floors*(style<2?.22:.16)*(.5+R(k+60))));for(let i=0;i<units;i++){const f=Math.floor(R(k*31+i*3+61)*floors),s=(Math.floor(R(k*31+i*3+62)*bays)+.5)*bay+(R(63)<.5?-1:1)*bay*.36,[x,z]=on(Math.min(l-.6,Math.max(.6,s)),.24);m.box(x,z,ex,ez,.85,.42,f*storey+.35,f*storey+.95,[214,214,208],code,PART.solid,true);}}  // air conditioners
  if(style===STYLE.house&&k===0&&l>7){const [x,z]=on(l*.5,1.4);m.box(x,z,ex,ez,Math.min(5,l*.5),2.8,2.7,2.9,light,code,PART.plain,true);for(const s of [-1,1]){const [cx,cz]=on(l*.5+s*Math.min(2.3,l*.23),2.6);m.box(cx,cz,ex,ez,.25,.25,0,2.7,light,code,PART.plain);}}   // porch
 }
 if(o.pitched||area<60)return;
 const p=ring[0],q=ring[1],l=Math.hypot(q[0]-p[0],q[1]-p[1])||1,ex=(q[0]-p[0])/l,ez=(q[1]-p[1])/l,s=Math.sqrt(area);
 for(let i=0,count=Math.min(16,2+Math.floor(area/70));i<count;i++){const a=R(i*5+70)*6.283,r=Math.sqrt(R(i*5+71))*s*.46,x=mx+Math.cos(a)*r,z=mz+Math.sin(a)*r,t=R(i*5+72);if(!inside(ring,x+1.6,z+1.6)||!inside(ring,x-1.6,z-1.6)||h>15&&r<s*.2)continue;
  if(t<.34){const y=t<.12?h+2.4:h+.35;m.drum(x,z,1.05,y,y+2,t<.2?[34,36,40]:[44,84,140],code);if(y>h+1)for(const [dx,dz] of [[-.8,-.8],[.8,-.8],[.8,.8],[-.8,.8]])m.box(x+dx,z+dz,1,0,.12,.12,h,y,[120,116,110],code);}
  else if(t<.72){m.box(x,z,ex,ez,1.7,1.1,h+.25,h+1.35,[196,196,190],code);m.box(x,z,ex,ez,1.1,.75,h+1.35,h+1.42,[54,56,58],code);}
  else if(t<.84){m.box(x,z,ex,ez,3.4,2.6,h,h+2.5,wall,code,PART.plain);m.box(x,z,ex,ez,3.9,3.1,h+2.5,h+2.66,[150,146,138],code);}
  else if(t<.93){m.box(x,z,ex,ez,.1,.1,h,h+2.2,[120,120,120],code);m.box(x,z+.3,ex,ez,1.4,.16,h+1.4,h+2.6,[222,222,220],code);}
  else m.box(x,z,ex,ez,5.4,.5,h+.3,h+.8,[168,170,172],code);
 }
 if(h>18&&R(90)<.45){for(const g of [-1,0,1])m.box(mx+ex*(s*.3+g*1.4),mz+ez*(s*.3+g*1.4),ex,ez,.12,.12,h,h+7+g,[186,186,186],code);}
}
function inside(ring,x,z){let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;}
