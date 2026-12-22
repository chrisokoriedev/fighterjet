import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// Small builder for painted metal: everything added becomes one mesh with vertex colours.
const Y=new THREE.Vector3(0,1,0),paint=new THREE.Color();
export class Kit {
 constructor(){this.list=[];this.color=0x929ca0;}
 add(g,color=this.color,matrix=null){
  if(g.index){const flat=g.toNonIndexed();g.dispose();g=flat;}for(const n of Object.keys(g.attributes))if(n!=='position'&&n!=='normal')g.deleteAttribute(n);if(!g.attributes.normal)g.computeVertexNormals();if(matrix)g.applyMatrix4(matrix);
  paint.set(color);const n=g.attributes.position.count,c=new Float32Array(n*3);for(let i=0;i<n;i++)paint.toArray(c,i*3);g.setAttribute('color',new THREE.BufferAttribute(c,3));this.list.push(g);return this;
 }
 box(w,h,d,x,y,z,color,ry=0,rx=0,rz=0){return this.add(new THREE.BoxGeometry(w,h,d),color,new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),new THREE.Vector3(1,1,1)));}
 tube(r0,r1,h,x,y,z,color,sides=10,rx=0,rz=0,ry=0){return this.add(new THREE.CylinderGeometry(r1,r0,h,sides),color,new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')),new THREE.Vector3(1,1,1)));}
 ball(r,x,y,z,color,sx=1,sy=1,sz=1){return this.add(new THREE.SphereGeometry(r,16,10),color,new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion(),new THREE.Vector3(sx,sy,sz)));}
 beam(a,b,r=.08,color,sides=5){const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),d=q.clone().sub(p),l=d.length();return this.add(new THREE.CylinderGeometry(r,r,l,sides,1,true),color,new THREE.Matrix4().compose(p.add(q).multiplyScalar(.5),new THREE.Quaternion().setFromUnitVectors(Y,d.normalize()),new THREE.Vector3(1,1,1)));}
 // Vertical-sided block over a [x,z] outline; `lean` moves the top outline outwards (raked bridge windows) or inwards.
 prism(outline,y0,y1,color,lean=0){
  const cx=outline.reduce((a,p)=>a+p[0],0)/outline.length,cz=outline.reduce((a,p)=>a+p[1],0)/outline.length,p=[],n=outline.length,top=outline.map(([x,z])=>[x+Math.sign(x-cx)*lean,z+Math.sign(z-cz)*lean]);
  let area=0;for(let i=0;i<n;i++){const a=outline[i],b=outline[(i+1)%n];area+=a[0]*b[1]-b[0]*a[1];}const s=area>0;
  const tri=(a,b,c)=>s?p.push(...a,...c,...b):p.push(...a,...b,...c);
  for(let i=0;i<n;i++){const j=(i+1)%n,a=[outline[i][0],y0,outline[i][1]],b=[outline[j][0],y0,outline[j][1]],c=[top[j][0],y1,top[j][1]],d=[top[i][0],y1,top[i][1]];tri(a,b,c);tri(a,c,d);tri([cx,y1,cz],d,c);tri([cx,y0,cz],b,a);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.computeVertexNormals();return this.add(g,color);
 }
 // Handrail along points [x,y,z]: posts and two rails.
 rail(points,height=1.1,color=0x868f92,gap=2.6){for(let i=0;i+1<points.length;i++){const a=points[i],b=points[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),n=Math.max(1,Math.round(l/gap)),up=(p,h)=>[p[0],p[1]+h,p[2]];this.beam(up(a,height),up(b,height),.045,color,3).beam(up(a,height*.55),up(b,height*.55),.035,color,3);for(let k=0;k<n;k++){const t=k/n,q=a.map((v,m)=>v+(b[m]-v)*t);this.beam(q,up(q,height),.045,color,3);}}return this;}
 // Smooth body through rings [z, half width, top, bottom, centre height].
 loft(rings,color,sides=16,matrix=null){const p=[],ix=[];rings.forEach(([z,w,t,b,cy=0])=>{for(let i=0;i<sides;i++){const a=i/sides*Math.PI*2,c=Math.cos(a);p.push(Math.sin(a)*w,cy+c*(c>=0?t:b),z);}});for(let j=0;j+1<rings.length;j++)for(let i=0;i<sides;i++){const a=j*sides+i,b=j*sides+(i+1)%sides;ix.push(a,a+sides,b,b,a+sides,b+sides);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return this.add(g,color,matrix);}
 merged(){const g=mergeGeometries(this.list);this.list.forEach(v=>v.dispose());this.list=[];return g;}
 mesh(material,name){const m=new THREE.Mesh(this.merged(),material);m.name=name;m.geometry.computeBoundingSphere();return m;}
}
