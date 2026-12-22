import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PART } from './facade-material.js';
// Vehicle shapes, parked cars, and what stands beside the road: lamp posts, power poles, billboards.
const paintAll=(g,hex)=>{g=g.index?g.toNonIndexed():g;g.deleteAttribute('uv');const c=new THREE.Color(hex),a=new Float32Array(g.attributes.position.count*3);for(let i=0;i<a.length;i+=3)c.toArray(a,i);g.setAttribute('color',new THREE.BufferAttribute(a,3));return g;};
const profile=(points,width,hex)=>{const s=new THREE.Shape(points.map(([z,y])=>new THREE.Vector2(z,y))),g=new THREE.ExtrudeGeometry(s,{depth:width,bevelEnabled:false});g.translate(0,0,-width/2);g.rotateY(-Math.PI/2);return paintAll(g,hex);};   // drawn from the side, front towards +z
const block=(w,h,d,x,y,z,hex)=>paintAll(new THREE.BoxGeometry(w,h,d).translate(x,y,z),hex);
const wheels=(x,front,back,r)=>[-1,1].flatMap(s=>[front,back].map(z=>paintAll(new THREE.CylinderGeometry(r,r,.24,8).rotateZ(Math.PI/2).translate(s*x,r,z),0x0c0c0d)));
export function carShape(){return mergeGeometries([profile([[-2.2,.32],[2.2,.32],[2.25,.72],[1.25,.93],[-1.5,.98],[-2.22,.9]],1.78,0xffffff),profile([[1.12,.92],[.42,1.42],[-.95,1.44],[-1.62,.96]],1.56,0x10161a),profile([[.40,1.40],[.30,1.48],[-.86,1.50],[-.97,1.42]],1.44,0xffffff),block(1.6,.13,.06,0,.68,2.24,0xfff6dd),block(1.6,.13,.06,0,.78,-2.22,0x7a1512),...wheels(.8,1.36,-1.32,.33)]);}
export function busShape(){return mergeGeometries([profile([[-2.5,.35],[2.45,.35],[2.55,1.05],[2.1,1.95],[1.75,2.12],[-2.4,2.14],[-2.55,1.9]],1.86,0xffffff),block(1.9,.11,4.9,0,1.02,-.02,0x111111),block(1.9,.11,4.9,0,.80,-.02,0x111111),block(1.89,.5,3.5,0,1.56,-.45,0x12191d),profile([[2.2,1.72],[2.44,1.2],[2.52,1.2],[2.28,1.74]],1.6,0x12191d),block(1.5,.16,.05,0,.72,2.53,0xfff6dd),block(1.2,.12,2.6,0,2.2,-.3,0x6d6254),...wheels(.86,1.62,-1.6,.36)]);}
export const PAINT=[0xe2e2de,0xb9bdc0,0x2a2e33,0x6d1c1a,0x223a56,0x868a8c,0xcfc8b6,0x15171a,0x3d4a3f];
export function parkCars(roads,city,root,shape,material){
 let seed=771;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};const [CX,CZ,CH]=city.core,cells=new Map();
 for(const r of roads){if(r.bridge||r.water||r.kind<1||r.kind>2)continue;for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<12||Math.max(Math.abs(a[0]-CX),Math.abs(a[1]-CZ))>CH)continue;for(let s=5;s<l-5;s+=6.4){if(random()>.24)continue;const side=random()<.5?-1:1,ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l,o=side*(r.width/2-.7),x=a[0]+ux*s-uz*o,z=a[1]+uz*s+ux*o,key=`${Math.floor(x/600)},${Math.floor(z/600)}`;if(!cells.has(key))cells.set(key,[]);cells.get(key).push([x,z,Math.atan2(ux,uz)+(side>0?0:Math.PI)+(random()-.5)*.1]);}}}
 for(let i=0;i<city.parked.length;i+=3){const x=city.parked[i]/4,z=city.parked[i+1]/4,key=`${Math.floor(x/600)},${Math.floor(z/600)}`;if(!cells.has(key))cells.set(key,[]);cells.get(key).push([x,z,city.parked[i+2]/1000]);}
 const d=new THREE.Object3D(),c=new THREE.Color();let total=0;
 return [[...cells.values()].map(list=>{const m=new THREE.InstancedMesh(shape,material,list.length);total+=list.length;list.forEach(([x,z,a],i)=>{d.position.set(x,0,z);d.rotation.set(0,a,0);d.updateMatrix();m.setMatrixAt(i,d.matrix);m.setColorAt(i,c.setHex(PAINT[Math.floor(random()*9)]));});m.computeBoundingSphere();m.castShadow=m.receiveShadow=true;m.userData.center=[m.boundingSphere.center.x,m.boundingSphere.center.z];root.add(m);return m;}),total];
}
// Handed to the building mesher, which draws these together with the walls of the same 400 m square.
export function streetFurniture(roads,city){
 const [CX,CZ,CH]=city.core;let seed=93;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const adverts=[[[196,38,30],[250,240,230]],[[242,176,30],[30,30,32]],[[24,96,58],[244,240,220]],[[28,72,142],[246,246,246]],[[236,236,230],[190,40,34]],[[108,34,96],[250,220,120]]];
 return add=>{for(const r of roads){if(r.water||r.kind<1)continue;let next=random()*40,ad=120+random()*240,along=0;
  for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,ux=(b[0]-a[0])/l,uz=(b[1]-a[1])/l;
   while(next<along+l){const t=next-along,side=r.oneway?1:(Math.floor(next/36)%2?1:-1),o=(r.width/2+(r.bridge?-.3:.7))*side,x=a[0]+ux*t-uz*o,z=a[1]+uz*t+ux*o,y=a[2]+(b[2]-a[2])*t/l,big=r.kind>2;
    if(Math.max(Math.abs(x-CX),Math.abs(z-CZ))<CH)add(x,z,big?m=>{m.box(x,z,ux,uz,.18,.18,y,y+9.4,[150,152,152],0);m.box(x+uz*side*1.2,z-ux*side*1.2,ux,uz,.12,2.6,y+9.3,y+9.45,[150,152,152],0,PART.solid,true);m.box(x+uz*side*2.3,z-ux*side*2.3,ux,uz,.34,.8,y+9.2,y+9.36,[226,226,220],0,PART.solid,true);}
     :m=>{m.box(x,z,ux,uz,.26,.26,0,8.6,[128,122,112],0);m.box(x,z,ux,uz,.12,2.1,7.7,7.86,[96,80,62],0,PART.solid,true);m.box(x,z,ux,uz,.12,1.5,7.0,7.14,[96,80,62],0,PART.solid,true);});
    next+=big?34:42;}
   while(r.kind>3&&!r.bridge&&ad<along+l){const t=ad-along,o=r.width/2+6,x=a[0]+ux*t-uz*o,z=a[1]+uz*t+ux*o,[c0,c1]=adverts[Math.floor(random()*6)],p=random();
    if(Math.max(Math.abs(x-CX),Math.abs(z-CZ))<CH)add(x,z,m=>{for(const s of [-3,3])m.box(x-uz*s,z+ux*s,ux,uz,.4,.4,0,8,[92,94,96],0);m.box(x,z,ux,uz,.5,12.4,7.6,13.4,[70,72,74],0,PART.solid,true);for(const f of [-1,1]){m.box(x+ux*.3*f,z+uz*.3*f,ux,uz,.1,12,7.8,13.2,c0,0);m.box(x+ux*.36*f-uz*(p*5-2),z+uz*.36*f+ux*(p*5-2),ux,uz,.1,4.6,8.6,12.4,c1,0);m.box(x+ux*.36*f+uz*3.4,z+uz*.36*f-ux*3.4,ux,uz,.1,3.6,9.2,10.2,c1,0);}});
    ad+=230+random()*240;}
   along+=l;}
 }};
}
