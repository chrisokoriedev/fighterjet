import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { CollisionGrid } from './collision-grid.js';
import { createCoastalWater } from './coastal-water.js';
import { createLand, createRoads, decodeRoads, groundTextures } from './city-ground.js';
import { createBuildings } from './city-buildings.js';
import { LivingCity } from './living-city.js';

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
  this.ground=groundTextures(assets.ground,assets.far,anisotropy);
  this.water=createCoastalWater(this.ground,this.sunDirection,city.half,city.farHalf);this.land=createLand(this.ground,city.half,city.farHalf);
  this.roads=decodeRoads(city);this.streets=createRoads(this.roads,this.ground,city.half,city.farHalf,city.mast);
  this.buildings=createBuildings(city,this.sunDirection);this.buildingCount=this.buildings.count;
  this.root.add(this.water,this.land,this.streets,this.buildings.root);
  const solids=[];for(let i=0;i<city.solids.length;i+=6)solids.push(Array.from(city.solids.subarray(i,i+6)));
  this.grid=new CollisionGrid(solids);
  this.obstacles=this.grid.solids.map(o=>({solid:o,pos:new THREE.Vector3(o.x,o.top/2,o.z),r:Math.max(o.hw,o.hd),box:new THREE.Box3(new THREE.Vector3(o.x-o.ex,0,o.z-o.ez),new THREE.Vector3(o.x+o.ex,o.top,o.z+o.ez)),type:'building',contains(p){const x=p.x-o.x,z=p.z-o.z;return p.y<o.top&&Math.abs(x*o.c+z*o.s)<o.hw&&Math.abs(z*o.c-x*o.s)<o.hd;}}));
  this.bridges=BRIDGES;this.trees=this.plantTrees(city);
  this.life=new LivingCity(this.root,city,this.roads);
  this.water.hideFromMirror.push(this.land,this.streets,...this.buildings.low,...this.trees,...this.life.small);
  this.map=assets.map;this.start=new THREE.Vector3(-1180,190,2050);this.detail={visible:0,total:this.buildings.low.length};
 }
 plantTrees(city){
  // Two low-poly species: broad mango/almond crowns, and coconut palms along the coast and boulevards.
  const paintGeometry=(g,low,high,span)=>{if(g.index)g=g.toNonIndexed();g.deleteAttribute('uv');const p=g.attributes.position,c=new Float32Array(p.count*3),a=new THREE.Color(low),b=new THREE.Color(high),t=new THREE.Color();for(let i=0;i<p.count;i++){t.copy(a).lerp(b,THREE.MathUtils.clamp((p.getY(i)-span[0])/(span[1]-span[0]),0,1));t.toArray(c,i*3);}g.setAttribute('color',new THREE.BufferAttribute(c,3));return g;};
  const merge=list=>{const position=[],normal=[],color=[];for(const g of list){position.push(...g.attributes.position.array);normal.push(...g.attributes.normal.array);color.push(...g.attributes.color.array);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));g.setAttribute('color',new THREE.Float32BufferAttribute(color,3));return g;};
  const blob=(x,y,z,r,f,detail=0)=>{const g=new THREE.IcosahedronGeometry(1,detail);g.scale(r,r*f,r);g.translate(x,y,z);const n=g.attributes.position.clone();for(let i=0;i<n.count;i++){const v=new THREE.Vector3(n.getX(i)-x,(n.getY(i)-y)/f+1.2,n.getZ(i)-z).normalize();g.attributes.normal.setXYZ(i,v.x,v.y,v.z);}return paintGeometry(g,0x1c3016,0x5b7440,[2.6,9]);};
  const crown=merge([paintGeometry(new THREE.CylinderGeometry(.28,.42,4,5).translate(0,2,0),0x4d4030,0x6b5a42,[0,4]),blob(0,5.9,0,3.1,.74,1),blob(2.0,4.9,1.0,2.4,.78),blob(-1.7,5.0,-1.2,2.5,.8),blob(-.4,4.7,1.9,2.1,.8)]);
  const palm=[paintGeometry(new THREE.CylinderGeometry(.2,.34,9,5).translate(0,4.5,0),0x6d5c46,0x8b775a,[0,9])];
  for(let k=0;k<8;k++){const a=k/8*Math.PI*2,g=new THREE.BufferGeometry(),d=[Math.cos(a),Math.sin(a)],s=[-d[1]*.55,d[0]*.55],v=[[0,9,0],[d[0]*2+s[0],9.7,d[1]*2+s[1]],[d[0]*2-s[0],9.7,d[1]*2-s[1]],[d[0]*4.3,7.7,d[1]*4.3]];const tri=[0,1,2,2,1,3,0,2,1,2,3,1].flatMap(i=>v[i]);g.setAttribute('position',new THREE.Float32BufferAttribute(tri,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(tri.map((_,i)=>i%3===1?1:0),3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(24),2));palm.push(paintGeometry(g,0x3f5f22,0x86a648,[7.5,9.8]));}
  const shapes=[crown,merge(palm)],material=new THREE.MeshLambertMaterial({vertexColors:true}),cells=new Map();
  for(let i=0;i<city.treeSize.length;i++){const x=city.treeCoords[i*2]/4,z=city.treeCoords[i*2+1]/4,size=city.treeSize[i]/255,kind=(z>2300||i%5===0)?1:0,key=`${Math.floor(x/900)},${Math.floor(z/900)},${kind}`;if(!cells.has(key))cells.set(key,{kind,list:[]});cells.get(key).list.push([x,z,size]);}
  const meshes=[],d=new THREE.Object3D(),tone=new THREE.Color();
  for(const {kind,list} of cells.values()){const mesh=new THREE.InstancedMesh(shapes[kind],material,list.length);list.forEach(([x,z,s],i)=>{d.position.set(x,0,z);d.rotation.set(0,s*50,0);const k=(kind?.8:.62)+s*.8;d.scale.set(k,k*(.9+s*.25),k);d.updateMatrix();mesh.setMatrixAt(i,d.matrix);mesh.setColorAt(i,tone.setHSL(.20+s*.10,.22,.60+s*.34));});mesh.computeBoundingSphere();mesh.userData.noShadow=true;mesh.userData.center=[mesh.boundingSphere.center.x,mesh.boundingSphere.center.z];meshes.push(mesh);this.root.add(mesh);}
  return meshes;
 }
 // Small buildings and trees too far away to read are skipped. The skyline and ground are always drawn.
 update(time,camera,player=null){
  this.water.material.uniforms.time.value=time;const {x,y,z}=camera.position,high=Math.min(700,y);let visible=0;
  for(const m of this.buildings.low){const [a,b]=m.userData.center;m.visible=Math.hypot(a-x,b-z)<4300+high;if(m.visible)visible++;}
  for(const m of this.trees){const [a,b]=m.userData.center;m.visible=Math.hypot(a-x,b-z)<2300+high;}
  this.detail.visible=visible;this.life.update(time,player?.position||camera.position);
 }
 districtAt(pos){
  if(pos.z>4700&&pos.x>-1500||pos.z>5300)return 'ATLANTIC OCEAN';let best='',distance=Infinity;
  for(const d of [...DISTRICTS,...WATERS]){const n=Math.hypot(pos.x-d.center[0],pos.z-d.center[1])*(d.name==='LAGOS LAGOON'?.62:1);if(n<distance){distance=n;best=d.name;}}return best;
 }
 height(x,z,margin=0){return this.grid.height(x,z,margin);}
 drawMap(ctx,project,expanded=false){
  const o=project(this.p0??=new THREE.Vector3()),a=project(this.p1??=new THREE.Vector3(1000,0,0)),b=project(this.p2??=new THREE.Vector3(0,0,1000)),h=this.city.half,size=this.map.width,k=2*h/size/1000;
  ctx.save();ctx.fillStyle='#1b5a75';ctx.fillRect(-20,-20,300,300);ctx.imageSmoothingQuality='high';
  ctx.transform((a.x-o.x)*k,(a.y-o.y)*k,(b.x-o.x)*k,(b.y-o.y)*k,o.x-((a.x-o.x)+(b.x-o.x))*h/1000,o.y-((a.y-o.y)+(b.y-o.y))*h/1000);ctx.drawImage(this.map,0,0);ctx.restore();
  if(!expanded)return;ctx.save();ctx.textAlign='center';ctx.lineJoin='round';const placed=[];
  const label=(text,center,size,fill,stroke,italic='')=>{const p=project(new THREE.Vector3(center[0],0,center[1])),w=text.length*size*.62;if(p.x<16+w/2||p.x>204-w/2||p.y<18||p.y>202||placed.some(q=>Math.abs(q.x-p.x)<(q.w+w)/2+2&&Math.abs(q.y-p.y)<size+2.5))return;placed.push({x:p.x,y:p.y,w});ctx.font=`${italic}700 ${size}px Inter,Arial,sans-serif`;ctx.lineWidth=1.5;ctx.strokeStyle=stroke;ctx.strokeText(text,p.x,p.y);ctx.fillStyle=fill;ctx.fillText(text,p.x,p.y);};
  for(const d of DISTRICTS)label(d.name,d.center,4.6,'#2b2a22','#fff8e6dd');for(const d of WATERS)label(d.name,d.center,4.4,'#dff6ff','#124a63aa','italic ');for(const d of BRIDGES)label(d.name,d.center,3.7,'#7a3f12','#fff3d6dd');ctx.restore();
 }
}
