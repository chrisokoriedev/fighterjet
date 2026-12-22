import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// Trees made of leaf cards: many small cut-out twigs lit as if they were one round crown.
let seed=4177;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
function canvasTexture(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;}
function twig(ctx){
 for(let b=0;b<9;b++){const a=random()*6.283;ctx.strokeStyle='rgb(70,60,40)';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(128,128);ctx.lineTo(128+Math.cos(a)*96,128+Math.sin(a)*96);ctx.stroke();}
 for(let i=0;i<330;i++){const a=random()*6.283,r=Math.pow(random(),.62)*(88+30*Math.sin(a*5+1)),x=128+Math.cos(a)*r,y=128+Math.sin(a)*r,l=6+random()*8.5,v=random();ctx.save();ctx.translate(x,y);ctx.rotate(random()*6.283);ctx.fillStyle=`rgb(${96+v*96},${122+v*84},${50+v*46})`;ctx.beginPath();ctx.moveTo(-l,0);ctx.quadraticCurveTo(0,-l*.62,l,0);ctx.quadraticCurveTo(0,l*.62,-l,0);ctx.fill();ctx.strokeStyle='rgba(30,44,16,.45)';ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(-l,0);ctx.lineTo(l,0);ctx.stroke();ctx.restore();}
}
function frond(ctx){
 ctx.lineCap='round';for(let i=0;i<46;i++){const y=500-i*10.4,spread=(.35+.65*Math.sin(Math.min(1,(i+4)/40)*2.7))*60,v=random();for(const s of [-1,1]){ctx.strokeStyle=`rgb(${84+v*50},${112+v*46},${44+v*22})`;ctx.lineWidth=6.2;ctx.beginPath();ctx.moveTo(64,y);ctx.quadraticCurveTo(64+s*spread*.6,y-14,64+s*spread,y-2+random()*12);ctx.stroke();}}
 ctx.strokeStyle='rgb(150,146,84)';ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(64,508);ctx.lineTo(64,20);ctx.stroke();
}
const shade=(g,f)=>{const p=g.attributes.position,c=new Float32Array(p.count*3);for(let i=0;i<p.count;i++)f(p.getX(i),p.getY(i),p.getZ(i)).toArray(c,i*3);g.setAttribute('color',new THREE.BufferAttribute(c,3));return g;};
const bark=(g,tone)=>{g=g.toNonIndexed();g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(g.attributes.position.count*2).fill(.5),2));return shade(g,(x,y)=>new THREE.Color(tone).multiplyScalar(.7+.08*y));};
function card(center,size,round,tilt){
 const g=new THREE.PlaneGeometry(size,size).toNonIndexed(),q=new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt[0],tilt[1],tilt[2]));g.applyQuaternion(q);g.translate(...center);
 const p=g.attributes.position,n=g.attributes.normal,v=new THREE.Vector3();for(let i=0;i<p.count;i++){v.set(p.getX(i)-round[0],(p.getY(i)-round[1])*1.25+.9,p.getZ(i)-round[2]).normalize();n.setXYZ(i,v.x,v.y,v.z);}return g;
}
function broadleaf(count,radius,flat,base,grow=1){
 const parts=[],centre=[0,base,0];
 for(let i=0;i<count;i++){const y=1-2*(i+.5)/count,a=i*2.39996,r=Math.sqrt(1-y*y),k=.66+random()*.34,c=[Math.cos(a)*r*radius*k,base+y*radius*flat*k,Math.sin(a)*r*radius*k];parts.push(shade(card(c,radius*(.95+random()*.35)*grow,centre,[random()*3,random()*6,random()*3]),(px,py)=>new THREE.Color().setScalar(.55+.5*THREE.MathUtils.clamp((py-base+radius*flat)/(radius*flat*1.9),0,1))));}
 return parts;
}
function material(map,key){
 const m=new THREE.MeshLambertMaterial({map,vertexColors:true,side:THREE.DoubleSide,alphaTest:.5});
 m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0','1.0'))
  .replace('#include <map_fragment>','#include <map_fragment>\n {vec2 tx=vMapUv*256.;float lod=max(0.,.5*log2(max(dot(dFdx(tx),dFdx(tx)),dot(dFdy(tx),dFdy(tx)))));diffuseColor.a*=1.+lod*.32;}');};
 m.customProgramCacheKey=()=>'leaf-'+key;return m;
}
export function plantTrees(city,root){
 const trunk=(r0,r1,h)=>bark(new THREE.CylinderGeometry(r0,r1,h,5).translate(0,h/2,0),0x6b5a46);
 const mango=mergeGeometries([...broadleaf(38,3.8,.70,5.7),trunk(.2,.42,4.6)]),almond=mergeGeometries([...broadleaf(17,3.9,.28,5.2),...broadleaf(11,2.6,.32,7.4),trunk(.14,.32,7)]);
 const farMango=mergeGeometries(broadleaf(9,3.6,.62,5.7,1.55)),farAlmond=mergeGeometries([...broadleaf(5,3.8,.25,5.3,1.5),...broadleaf(3,2.5,.3,7.4,1.5)]);
 const crown=[bark(new THREE.CylinderGeometry(.17,.3,9,6).translate(0,4.5,0),0x8b775a)];
 for(let k=0;k<11;k++){const g=new THREE.PlaneGeometry(1.7,5,1,3);g.translate(0,2.5,0);const p=g.attributes.position,lift=k%3===0?.55:k%3===1?.15:-.25;for(let i=0;i<p.count;i++){const t=p.getY(i)/5;p.setXYZ(i,p.getX(i),lift*t*3.2+Math.sin(t*2.2)*1.1-t*t*2.1,t*4.5);}g.rotateY(k*2.39996);g.translate(0,8.9,0);const f=g.toNonIndexed(),n=f.attributes.normal;for(let i=0;i<n.count;i++)n.setXYZ(i,0,1,0);crown.push(shade(f,(x,y)=>new THREE.Color().setScalar(.62+.38*THREE.MathUtils.clamp((y-6)/3.5,0,1))));}
 const palm=mergeGeometries(crown),leaves=material(canvasTexture(256,256,twig),'twig'),fronds=material(canvasTexture(128,512,frond),'frond');
 const cells=new Map(),[CX,CZ]=city.core;
 for(let i=0;i<city.treeSize.length;i++){const x=city.treeCoords[i*2]/4,z=city.treeCoords[i*2+1]/4,size=city.treeSize[i]/255,kind=z>2300||i%6===0?2:i%4===0?1:0,key=`${Math.floor(x/600)},${Math.floor(z/600)},${kind}`;if(!cells.has(key))cells.set(key,{kind,list:[]});cells.get(key).list.push([x,z,size]);}
 const meshes=[],d=new THREE.Object3D(),tone=new THREE.Color();
 for(const {kind,list} of cells.values()){const mesh=new THREE.InstancedMesh([mango,almond,palm][kind],kind===2?fronds:leaves,list.length);
  list.forEach(([x,z,s],i)=>{d.position.set(x,0,z);d.rotation.set((s-.5)*.12,s*50,((s*7)%1-.5)*.12);const k=(kind===2?.8:.66)+s*(kind===2?.5:.85);d.scale.set(k,k*(.88+((s*13)%1)*.28),k);d.updateMatrix();mesh.setMatrixAt(i,d.matrix);mesh.setColorAt(i,tone.setHSL(.15+((s*17)%1)*.13,.22+.2*((s*5)%1),.60+((s*29)%1)*.34));});
  mesh.computeBoundingSphere();if(kind<2)mesh.userData.shapes=[[mango,almond][kind],[farMango,farAlmond][kind]];mesh.castShadow=mesh.receiveShadow=true;mesh.userData.center=[mesh.boundingSphere.center.x,mesh.boundingSphere.center.z];meshes.push(mesh);root.add(mesh);}
 // Low scrub beside the trees, only drawn close by.
 const bush=mergeGeometries(broadleaf(9,1.5,.55,.55)),scrub=new Map();
 for(let i=0;i<city.treeSize.length;i++){const s=city.treeSize[i]/255,x=city.treeCoords[i*2]/4,z=city.treeCoords[i*2+1]/4;if(Math.max(Math.abs(x-CX),Math.abs(z-CZ))>city.core[2])continue;for(let k=0;k<2;k++){const a=(s*37+k*2.1)*6.28,r=3.5+((s*91+k*.37)%1)*7,key=`${Math.floor(x/400)},${Math.floor(z/400)}`;if(!scrub.has(key))scrub.set(key,[]);scrub.get(key).push([x+Math.cos(a)*r,z+Math.sin(a)*r,(s*53+k*.5)%1]);}}
 for(const list of scrub.values()){const mesh=new THREE.InstancedMesh(bush,leaves,list.length);list.forEach(([x,z,s],i)=>{d.position.set(x,-.15,z);d.rotation.set(0,s*50,0);const k=.35+s*.75;d.scale.set(k*1.2,k,k);d.updateMatrix();mesh.setMatrixAt(i,d.matrix);mesh.setColorAt(i,tone.setHSL(.15+s*.12,.3,.55+s*.3));});mesh.computeBoundingSphere();mesh.receiveShadow=true;mesh.userData.reach=750;mesh.userData.center=[mesh.boundingSphere.center.x,mesh.boundingSphere.center.z];meshes.push(mesh);root.add(mesh);}
 return meshes;
}
