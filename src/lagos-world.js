import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { CollisionGrid } from './collision-grid.js';
import { createCoastalWater } from './coastal-water.js';
import { createLand, createRoads, decodeRoads, groundTextures } from './city-ground.js';
import { createBuildings } from './city-buildings.js';
import { LivingCity } from './living-city.js';
import { createSurfaces } from './surfaces.js';
import { plantTrees } from './city-trees.js';
import { streetFurniture } from './street-life.js';
import { CARRIER, Carrier } from './carrier.js';

// The real Lagos: OpenStreetMap streets, bridges and buildings on Sentinel-2 imagery, at 1 unit = 1 metre.
// +x is east, +z is south. Heights come from OpenStreetMap where surveyed, otherwise they are estimated.
export const DISTRICTS=[
 {name:'LAGOS ISLAND',center:[-2350,-1050]},{name:'MARINA',center:[-2050,-330]},{name:'IKOYI',center:[1570,-950]},{name:'OBALENDE',center:[-900,-900]},{name:'ONIKAN',center:[-1080,230]},
 {name:'BANANA ISLAND',center:[4550,-1850]},{name:'VICTORIA ISLAND',center:[1000,1300]},{name:'EKO ATLANTIC',center:[600,3450]},{name:'LEKKI PHASE 1',center:[5900,500]},
 {name:'APAPA PORT',center:[-3100,350]},{name:'APAPA',center:[-5200,300]},{name:'IJORA',center:[-4900,-2400]},{name:'IDDO',center:[-3560,-3000]},{name:'EBUTE METTA',center:[-3600,-4500]},{name:'MAKOKO',center:[-2300,-5600]},{name:'SURULERE',center:[-5700,-5700]},
 {name:'TARKWA BAY',center:[-2300,4600]},{name:'SNAKE ISLAND',center:[-4900,3300]}
];
const WATERS=[{name:'LAGOS LAGOON',center:[900,-4300]},{name:'LAGOS HARBOUR',center:[-1450,1250]},{name:'FIVE COWRIE CREEK',center:[600,560]},{name:'ATLANTIC OCEAN',center:[2200,5700]}];
export const BRIDGES=[{name:'THIRD MAINLAND BRIDGE',center:[-2050,-4400]},{name:'EKO BRIDGE',center:[-3330,-2100]},{name:'LEKKI-IKOYI LINK BRIDGE',center:[4700,-690]}];

export function boxEntry(a,b,box,padding=0){
 let lo=0,hi=1;
 for(const axis of ['x','y','z']){
  const d=b[axis]-a[axis],min=box.min[axis]-padding,max=box.max[axis]+padding;
  if(Math.abs(d)<1e-9){if(a[axis]<min||a[axis]>max)return Infinity;continue;}
  let u=(min-a[axis])/d,v=(max-a[axis])/d;if(u>v)[u,v]=[v,u];lo=Math.max(lo,u);hi=Math.min(hi,v);if(lo>hi)return Infinity;
 }
 return lo;
}
const SKY_TURN=-1.901; // turns the sky photo so that its sun matches the baked shadows
export class LagosWorld {
 constructor(assets,anisotropy=8){
  const {city}=assets;this.city=city;this.root=new THREE.Group();this.root.name='Lagos, Nigeria';
  const [sx,sz,sy]=city.sun;this.sunDirection=new THREE.Vector3(sx,sy,sz).normalize();
  const sky=new HDRLoader().parse(assets.sky);this.sky=new THREE.DataTexture(sky.data,sky.width,sky.height,THREE.RGBAFormat,sky.type);Object.assign(this.sky,{mapping:THREE.EquirectangularReflectionMapping,colorSpace:THREE.LinearSRGBColorSpace,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false,flipY:true,needsUpdate:true});this.skyRotation=new THREE.Euler(0,SKY_TURN,0);
  this.surfaces=createSurfaces(assets.surfaceColor,assets.surfaceDetail,anisotropy);
  this.ground=groundTextures(assets.ground,assets.far,assets.core,city.core,this.surfaces,anisotropy);
  this.core={x:city.core[0],z:city.core[1],radius:city.core[2]-100};
  this.water=createCoastalWater(this.ground,this.sunDirection,city.half,city.farHalf);this.land=createLand(this.ground,city.half,city.farHalf);
  this.roads=decodeRoads(city);this.streets=createRoads(this.roads,this.ground,city.half,city.farHalf,city.mast);
  this.buildings=createBuildings(city,this.sunDirection,this.surfaces,streetFurniture(this.roads,city));this.buildingCount=this.buildings.count;
  this.root.add(this.water,this.land,this.streets,this.buildings.root);
  const solids=[];for(let i=0;i<city.solids.length;i+=6)solids.push(Array.from(city.solids.subarray(i,i+6)));
  this.grid=new CollisionGrid(solids);
  this.obstacles=this.grid.solids.map(o=>({solid:o,pos:new THREE.Vector3(o.x,o.top/2,o.z),r:Math.max(o.hw,o.hd),box:new THREE.Box3(new THREE.Vector3(o.x-o.ex,0,o.z-o.ez),new THREE.Vector3(o.x+o.ex,o.top,o.z+o.ez)),type:'building',contains(p){const x=p.x-o.x,z=p.z-o.z;return p.y<o.top&&Math.abs(x*o.c+z*o.s)<o.hw&&Math.abs(z*o.c-x*o.s)<o.hd;}}));
  this.bridges=BRIDGES;this.trees=plantTrees(city,this.root);
  this.life=new LivingCity(this.root,city,this.roads);
  let seed=96;this.carrier=new Carrier(this.root,this.surfaces,()=>(seed=(seed*16807)%2147483647)/2147483647);
  this.water.hideFromMirror.push(...this.carrier.small,this.land,this.streets,...this.buildings.low,...this.trees,...this.life.small,...this.life.parked,this.buildings.detailRoot);
  this.start=new THREE.Vector3(-1215,150,4180);this.buildings.update(this.start.x,this.start.z,14);this.map=assets.map;this.detail={visible:0,total:this.buildings.low.length};
 }
 // Small buildings and trees too far away to read are skipped. The skyline and ground are always drawn.
 update(time,camera,player=null){
  this.water.material.uniforms.time.value=time;const {x,y,z}=camera.position,high=Math.min(700,y);let visible=0;
  for(const m of this.buildings.low){const [a,b]=m.userData.center;m.visible=Math.hypot(a-x,b-z)<4300+high;if(m.visible)visible++;}
  for(const m of this.trees){const [a,b]=m.userData.center;const away=Math.hypot(a-x,b-z);m.visible=away<(m.userData.reach||2100+high);if(m.userData.shapes)m.geometry=m.userData.shapes[away<950?0:1];}
  for(const m of this.life.parked){const [a,b]=m.userData.center;m.visible=Math.hypot(a-x,b-z)<1000;}
  this.buildings.update(x,z);
  this.detail.visible=visible;this.life.update(time,player?.position||camera.position);this.carrier.update(time,camera);
 }
 districtAt(pos){
  if(Math.hypot(pos.x-CARRIER.center[0],pos.z-CARRIER.center[1])<420)return CARRIER.name;
  if(pos.z>4700&&pos.x>-1500||pos.z>5300)return 'ATLANTIC OCEAN';let best='',distance=Infinity;
  for(const d of [...DISTRICTS,...WATERS]){const n=Math.hypot(pos.x-d.center[0],pos.z-d.center[1])*(d.name==='LAGOS LAGOON'?.62:1);if(n<distance){distance=n;best=d.name;}}return best;
 }
 height(x,z,margin=0){return this.grid.height(x,z,margin);}
 drawMap(ctx,project,expanded=false){
  const o=project(this.p0??=new THREE.Vector3()),a=project(this.p1??=new THREE.Vector3(1000,0,0)),b=project(this.p2??=new THREE.Vector3(0,0,1000)),[mx,mz,h]=this.city.area,size=this.map.width,k=2*h/size/1000;
  ctx.save();ctx.fillStyle='#1b5a75';ctx.fillRect(-20,-20,300,300);ctx.imageSmoothingQuality='high';
  ctx.transform((a.x-o.x)*k,(a.y-o.y)*k,(b.x-o.x)*k,(b.y-o.y)*k,o.x+((a.x-o.x)*(mx-h)+(b.x-o.x)*(mz-h))/1000,o.y+((a.y-o.y)*(mx-h)+(b.y-o.y)*(mz-h))/1000);ctx.drawImage(this.map,0,0);ctx.restore();this.carrier.drawMap(ctx,project);
  if(!expanded)return;ctx.save();ctx.textAlign='center';ctx.lineJoin='round';const placed=[];
  const label=(text,center,size,fill,stroke,italic='')=>{const p=project(new THREE.Vector3(center[0],0,center[1])),w=text.length*size*.62;if(p.x<4+w/2||p.x>216-w/2||p.y<8||p.y>214||placed.some(q=>Math.abs(q.x-p.x)<(q.w+w)/2+2&&Math.abs(q.y-p.y)<size+2.5))return;placed.push({x:p.x,y:p.y,w});ctx.font=`${italic}700 ${size}px Space,Arial,sans-serif`;ctx.lineWidth=1.5;ctx.strokeStyle=stroke;ctx.strokeText(text,p.x,p.y);ctx.fillStyle=fill;ctx.fillText(text,p.x,p.y);};
  for(const d of DISTRICTS)label(d.name,d.center,4.6,'#2b2a22','#fff8e6dd');for(const d of WATERS)label(d.name,d.center,4.4,'#dff6ff','#124a63aa','italic ');label(CARRIER.name,CARRIER.center,4.4,'#ffffff','#26323a');for(const d of BRIDGES)label(d.name,d.center,3.7,'#7a3f12','#fff3d6dd');ctx.restore();
 }
}
