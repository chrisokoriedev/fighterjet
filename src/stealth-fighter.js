import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function loft(sections,segments=16){
 const p=[],indices=[];
 sections.forEach(([z,w,top,bottom])=>{for(let i=0;i<segments;i++){const a=i/segments*Math.PI*2,c=Math.cos(a);p.push(Math.sin(a)*w,c*(c>=0?top:bottom),z);}});
 for(let j=0;j<sections.length-1;j++)for(let i=0;i<segments;i++){const a=j*segments+i,b=j*segments+(i+1)%segments,c=a+segments,d=b+segments;indices.push(a,c,b,b,c,d);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
function airfoil(outline,y,thickness=.35){
 let area=0;for(let i=0;i<outline.length;i++){const a=outline[i],b=outline[(i+1)%outline.length];area+=a[0]*b[1]-b[0]*a[1];}if(area>0)outline=[...outline].reverse();
 const cx=outline.reduce((a,p)=>a+p[0],0)/outline.length,cz=outline.reduce((a,p)=>a+p[1],0)/outline.length,p=[],idx=[],n=outline.length;
 // A raised center and thin perimeter give a real tapered airfoil rather than a box slab.
 p.push(cx,y+thickness,cz,cx,y-thickness*.5,cz);
 outline.forEach(([x,z])=>p.push(x,y+.025,z));
 for(let i=0;i<n;i++){idx.push(0,2+i,2+(i+1)%n,1,2+(i+1)%n,2+i);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
export function makeStealthFighter({hull,trim,dark,jet,engine,glowMap}){
 const g=new THREE.Group();g.name='Wraith stealth fighter / detailed native airframe';
 const batches=new Map();
 const metal=new THREE.MeshStandardMaterial({color:0x576368,metalness:.65,roughness:.45});
 const hotMetal=new THREE.MeshStandardMaterial({color:0x796b59,metalness:.8,roughness:.5});
 const black=new THREE.MeshStandardMaterial({color:0x111a20,roughness:.65});
 const add=(geometry,material,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{
  const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,rz);g.add(mesh);return mesh;
 };
 const box=(w,h,d,material,x,y,z,rx=0,ry=0,rz=0)=>add(new THREE.BoxGeometry(w,h,d),material,x,y,z,rx,ry,rz);
 add(loft([[-11,.015,.015,.015],[-9.6,.45,.28,.30],[-7.1,.92,.52,.5],[-4,1.55,.85,.74],[-1,2.05,1.05,.85],[2.2,2.45,.92,.7],[5.4,2.15,.60,.54],[8.2,1.95,.36,.38],[8.8,.02,.02,.02]]),hull);
 const tailCanvas=document.createElement('canvas');tailCanvas.width=128;tailCanvas.height=256;const stencil=tailCanvas.getContext('2d');stencil.fillStyle='#88969a';stencil.fillRect(0,0,128,256);stencil.fillStyle='#35454c';stencil.font='bold 44px Arial';stencil.textAlign='center';stencil.fillText('DL',64,117);stencil.font='bold 36px Arial';stencil.fillText('01',64,165);stencil.fillRect(22,180,84,4);stencil.font='12px Arial';stencil.fillText('WRAITH',64,203);const tailMap=new THREE.CanvasTexture(tailCanvas);tailMap.colorSpace=THREE.SRGBColorSpace;const tailMaterial=new THREE.MeshStandardMaterial({map:tailMap,roughness:.65,metalness:.25,side:THREE.DoubleSide});
 // Long blended chines beside the cockpit and engine shoulders.
 for(const s of [-1,1]){
  add(airfoil([[s*.7,-8.3],[s*2.4,-3.6],[s*3.05,2.9],[s*1.5,6],[s*1.1,-1]],.05,.55),hull);
  add(airfoil([[s*1.5,-3.5],[s*6.9,2.1],[s*6.4,3.7],[s*2.2,4.8]],-.12,.22),hull);
  add(airfoil([[s*1.9,4.1],[s*4.9,5.5],[s*4.5,7.7],[s*1.6,7.5]],.15,.17),hull);
  // Canted trapezoidal vertical tails, not upright rectangular blocks.
  const finGeo=new THREE.BufferGeometry();const points=[s*2.1,.5,3.7,s*2.75,3.4,5,s*3.1,3.05,6.3,s*2.35,.5,7.4];
  finGeo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));finGeo.setIndex([0,1,2,0,2,3]);finGeo.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,0,1,1,1,1,0],2));finGeo.computeVertexNormals();add(finGeo,tailMaterial);
  // Dark, recessed intake openings with beveled lips and visible ducts.
  box(1.45,1.05,4.5,dark,s*1.7,-.5,-.9,0,s*.065,0);
  const intake=new THREE.Mesh(new THREE.PlaneGeometry(1.3,.8),black);intake.position.set(s*1.55,-.36,-3.2);intake.rotation.y=Math.PI;g.add(intake);
  box(1.5,.14,1.5,metal,s*1.55,.13,-2.6,0,0,s*.1);box(.13,1,1.3,metal,s*2.28,-.35,-2.6);
  // Twin hot-section exhausts and nozzle petals.
  add(new THREE.CylinderGeometry(.76,.96,3.6,16,1,true),hotMetal,s*1.18,-.08,6.7,Math.PI/2);
  add(new THREE.CylinderGeometry(.65,.68,.6,16,1,true),black,s*1.18,-.08,8.5,Math.PI/2);
  for(let k=0;k<12;k++){const a=k/12*Math.PI*2;box(.35,.07,1.1,k%2?hotMetal:metal,s*1.18+Math.cos(a)*.78,-.08+Math.sin(a)*.78,8.05,0,0,a+Math.PI/2);}
  const core=add(new THREE.CircleGeometry(.57,20),engine,s*1.18,-.08,8.77);
  const flare=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color:0xffc494,transparent:true,opacity:.46,blending:THREE.AdditiveBlending,depthWrite:false}));flare.position.set(s*1.18,-.08,8.9);flare.scale.setScalar(2.2);g.add(flare);
  const plume=add(new THREE.ConeGeometry(.46,4.2,12),jet,s*1.18,-.08,10.4,Math.PI/2);plume.userData.ownedGeometry=true;
  g.userData.jets??=[];g.userData.jets.push(plume);g.userData.flares??=[];g.userData.flares.push(flare);
  // Bay doors, gun-pod mounts and underwing missile pylons.
  box(1.15,.06,4.5,trim,s*.7,-.8,1.8);box(.65,.65,2.5,metal,s*4.25,-.65,1.25);
 }
 const canopyFrame=add(new THREE.SphereGeometry(1,32,16,0,Math.PI*2,0,Math.PI/2),metal,0,.72,-4.05);canopyFrame.scale.set(1.02,1.15,2.8);
 const glass=new THREE.MeshPhysicalMaterial({color:0x75634a,metalness:.30,roughness:.09,clearcoat:1,clearcoatRoughness:.07,transparent:true,opacity:.9,side:THREE.DoubleSide});
 const canopy=add(new THREE.SphereGeometry(1,40,20,0,Math.PI*2,0,Math.PI/2),glass,0,.86,-4.05);canopy.scale.set(.94,1.05,2.62);
 box(.6,.6,1.3,black,0,1.01,-3.2);
 // Panel seams, control surfaces and maintenance hatches are real geometry, not neon trim.
 const seamPositions=[];const seam=points=>{for(let i=0;i<points.length-1;i++)seamPositions.push(...points[i],...points[i+1]);};
 for(const s of [-1,1]){
  seam([[s*2.9,.04,.55],[s*5.8,.04,2.4],[s*5.45,.04,3.25],[s*2.6,.1,4]]);
  seam([[s*1.1,1,-.8],[s*1.65,1,2.8],[s*1.75,.6,4.7]]);
  seam([[s*.3,-.85,-.4],[s*1.2,-.85,-.4],[s*1.2,-.8,3.8],[s*.3,-.8,3.8],[s*.3,-.85,-.4]]);
  seam([[s*2.4,.36,5],[s*4,.35,5.85],[s*3.75,.3,6.6]]);
 }
 const seams=new THREE.BufferGeometry();seams.setAttribute('position',new THREE.Float32BufferAttribute(seamPositions,3));g.add(new THREE.LineSegments(seams,new THREE.LineBasicMaterial({color:0x34434a,transparent:true,opacity:.55})));
 // Small navigation lights at the actual tips.
 for(const s of [-1,1]){const nav=add(new THREE.SphereGeometry(.07,8,6),new THREE.MeshBasicMaterial({color:s<0?0xf05544:0x66e4b3}),s*6.85,-.05,2.15);}
 // Batch permanent skin details by material. Keep the canopy, engines and lights independent.
 g.updateMatrixWorld(true);
 const exclude=new Set([...g.userData.jets,...g.userData.flares,canopy,canopyFrame]);
 const remove=[];
 for(const obj of [...g.children])if(obj.isMesh&&!exclude.has(obj)&&obj.material!==engine){let geo=obj.geometry.clone();if(geo.index){const indexed=geo;geo=geo.toNonIndexed();indexed.dispose();}for(const name of Object.keys(geo.attributes))if(!['position','normal',...(obj.material.map?['uv']:[])].includes(name))geo.deleteAttribute(name);geo.applyMatrix4(obj.matrixWorld);if(!batches.has(obj.material))batches.set(obj.material,[]);batches.get(obj.material).push(geo);remove.push(obj);}
 for(const obj of remove){g.remove(obj);obj.geometry.dispose();}
 for(const [material,list] of batches){const geo=mergeGeometries(list);list.forEach(v=>v.dispose());const mesh=new THREE.Mesh(geo,material);mesh.userData.ownedGeometry=true;g.add(mesh);}
 g.userData.missileAnchors=[];
 for(const s of [-1,1]){const anchor=new THREE.Object3D();anchor.position.set(s*3.8,-1.1,.6);g.add(anchor);g.userData.missileAnchors.push(anchor);}
 g.userData.airframe={style:'modern-stealth',features:['lofted fuselage','tapered airfoils','gold-tinted canopy','recessed intakes','canted tails','twin exhaust petals','panel seams','weapon pylons']};
 return g;
}
