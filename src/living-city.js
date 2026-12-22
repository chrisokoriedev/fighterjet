import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
// Everything that moves or marks the waterfront: traffic on the real roads, boats, the Apapa quay and the stadiums.
const CARS=700,BUSES=230;
export class LivingCity {
 constructor(root,city,roads){
  this.root=new THREE.Group();this.root.name='Lagos traffic and waterfront';root.add(this.root);this.small=[];
  let seed=9844;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;},range=(a,b)=>a+random()*(b-a),mat=(color,roughness=.7)=>new THREE.MeshStandardMaterial({color,roughness});
  // Traffic: cars, and yellow danfo buses with black stripes, weighted towards the big roads and the bridges.
  this.routes=roads.filter(r=>r.kind>=2&&r.length>130).map(r=>{const at=[0];for(let i=1;i<r.points.length;i++)at.push(at[i-1]+Math.hypot(r.points[i][0]-r.points[i-1][0],r.points[i][1]-r.points[i-1][1]));return {...r,at};});
  const weights=[];let sum=0;for(const r of this.routes){const [x,,]=r.points[0],z=r.points[0][1];sum+=r.length*(r.kind>3?2.6:1)*(r.bridge?1.8:1)*(Math.hypot(x,z)<4600?2:1);weights.push(sum);}
  const pick=()=>{const v=random()*sum;let lo=0,hi=weights.length-1;while(lo<hi){const m=(lo+hi)>>1;weights[m]<v?lo=m+1:hi=m;}return this.routes[lo];};
  const body=new THREE.BoxGeometry(1,1,1),make=(material,count)=>{const m=new THREE.InstancedMesh(body,material,count);m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);m.frustumCulled=false;m.userData.noShadow=true;this.root.add(m);this.small.push(m);return m;};
  this.carBody=make(mat(0xffffff,.4),CARS);this.carCab=make(mat(0x1c2a33,.2),CARS);this.busStripe=make(mat(0x15181a),BUSES);
  const paint=[0xe8e8e4,0xbfc3c5,0x30353a,0x7c1f1c,0x24405e,0x8d8f90,0xd9d4c4];
  this.traffic=Array.from({length:CARS},(_,i)=>{const bus=i<BUSES;this.carBody.setColorAt(i,new THREE.Color(bus?0xf2b01e:paint[i%7]));return {route:pick(),offset:random(),speed:range(9,17),lane:random(),reverse:random()>.5,bus};});
  // Boats sail inside circles of open water measured from the real shoreline.
  this.boats=[];const white=mat(0xf2f0e8),glass=mat(0x23414f,.2),hulls=[mat(0xf4f2ea),mat(0x1c6a86),mat(0xb8432f),mat(0x2f6b46)],yellow=mat(0xf0b429),wakeMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;void main(){float spread=.05+(1.-v.y)*.43,d=abs(v.x-.5);float edge=smoothstep(spread*.55,spread*.9,d)*(1.-smoothstep(spread*.9,spread,d));float churn=(1.-smoothstep(0.,.10+(1.-v.y)*.06,d))*v.y;gl_FragColor=vec4(.92,.97,.95,(edge*.55+churn*.7)*v.y*.8);}'});
  city.boats.forEach(([x,z,radius],i)=>{const ferry=i<5,l=ferry?26:11,w=ferry?8:3.4,g=new THREE.Group(),part=(geo,m,px,py,pz)=>{const o=new THREE.Mesh(geo,m);o.position.set(px,py,pz);g.add(o);return o;};
   const hull=new THREE.Shape();hull.moveTo(-w/2,-l/2);hull.lineTo(w/2,-l/2);hull.lineTo(w/2,l*.2);hull.quadraticCurveTo(w*.45,l*.42,0,l*.6);hull.quadraticCurveTo(-w*.45,l*.42,-w/2,l*.2);const hg=new THREE.ExtrudeGeometry(hull,{depth:ferry?2.6:1.3,bevelEnabled:false,curveSegments:5});hg.rotateX(-Math.PI/2);part(hg,hulls[i%4],0,-.3,0);
   part(new THREE.BoxGeometry(w*.8,ferry?3.2:1.2,l*.5),white,0,ferry?3.8:1.6,l*.08);part(new THREE.BoxGeometry(w*.82,ferry?1.1:.6,l*.46),glass,0,ferry?4.1:1.8,l*.08);part(new THREE.BoxGeometry(w*.9,.3,l*.58),i%2?yellow:white,0,ferry?5.6:2.4,l*.08);
   const wake=new THREE.Mesh(new THREE.PlaneGeometry(w*4.6,l*4),wakeMat);wake.rotation.x=-Math.PI/2;wake.position.set(0,.35,l*2.25);g.add(wake);this.root.add(g);this.boats.push({boat:g,x,z,radius:radius*.62,phase:random()*6.28,speed:(ferry?6:9)/(radius*.62),dir:i%2?1:-1});});
  this.buildPort(mat);this.buildStadiums(city,mat);
  this.dummy=new THREE.Object3D();this.stats={traffic:CARS,boats:this.boats.length,parks:city.parks,stadium:city.stadiums.length>0,cargoShips:this.ships};this.update(0);
 }
 batch(){const lists=new Map();return {box:(m,x,y,z,w,h,d,ry=0)=>{const g=new THREE.BoxGeometry(w,h,d);g.applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(x,y,z));if(!lists.has(m))lists.set(m,[]);lists.get(m).push(g);},geo:(m,g)=>{if(!lists.has(m))lists.set(m,[]);lists.get(m).push(g.index?g.toNonIndexed():g);},done:name=>{for(const [m,l]of lists){const mixed=l.some(g=>!g.index)?l.map(g=>g.index?g.toNonIndexed():g):l,mesh=new THREE.Mesh(mergeGeometries(mixed),m);mesh.name=name;this.root.add(mesh);}}};}
 buildPort(mat){
  let seed=77;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const colors=[0xb5452c,0x2b6f93,0x3d7a4c,0xd08a2e,0x8a9095,0x7d2f45].map(c=>mat(c,.75)),dark=mat(0x2a3238),steel=mat(0x2f66a8),white=mat(0xeeeae0),deck=mat(0x8c3b2c),b=this.batch();
  // Apapa quay: container stacks and ship-to-shore cranes along the real wharf.
  const from=[-3560,150],to=[-2120,830],l=Math.hypot(to[0]-from[0],to[1]-from[1]),ux=(to[0]-from[0])/l,uz=(to[1]-from[1])/l,ry=-Math.atan2(uz,ux),at=(s,o)=>[from[0]+ux*s-uz*o,from[1]+uz*s+ux*o];
  for(let s=60;s<l-40;s+=44)for(const o of [-34,-18,-2]){if(random()<.2)continue;const n=1+Math.floor(random()*4);for(let k=0;k<n;k++){const [x,z]=at(s,o);b.box(colors[Math.floor(random()*6)],x,1.4+k*2.7,z,36,2.6,12,ry);}}
  for(let s=180;s<l-60;s+=230){for(const ds of [-9,9])for(const o of [-62,-84]){const [x,z]=at(s+ds,o);b.box(steel,x,17,z,1.6,34,1.6,ry);}const [x,z]=at(s,-88);b.box(steel,x,35,z,3.2,2.8,78,ry);const [a,c]=at(s,-70);b.box(steel,a,31,c,20,1.8,24,ry);b.box(white,a,38,c,8,5,9,ry);}
  this.ships=0;const ship=(x,z,angle,length,color,load)=>{const w=length*.15,hull=new THREE.Shape();hull.moveTo(-w/2,-length/2);hull.lineTo(w/2,-length/2);hull.lineTo(w/2,length*.34);hull.quadraticCurveTo(w*.45,length*.44,0,length*.5);hull.quadraticCurveTo(-w*.45,length*.44,-w/2,length*.34);
   const place=new THREE.Matrix4().makeRotationY(angle).setPosition(x,0,z);const g=new THREE.ExtrudeGeometry(hull,{depth:length*.055,bevelEnabled:false,curveSegments:6});g.rotateX(-Math.PI/2);g.applyMatrix4(place);b.geo(color,g);
   const put=(m,px,py,pz,bw,bh,bd)=>{const p=new THREE.Vector3(px,py,pz).applyMatrix4(place);b.box(m,p.x,p.y,p.z,bw,bh,bd,angle);},y=length*.055;put(deck,0,y+.3,0,w*.94,.6,length*.66);put(white,0,y+length*.045,length*.36,w*.8,length*.09,length*.075);put(dark,0,y+length*.078,length*.355,w*.82,length*.012,length*.07);put(color,0,y+length*.11,length*.42,w*.24,length*.05,length*.03);
   for(let k=0;k<load;k++)for(const o of [-.31,0,.31])for(let t=0;t<1+Math.floor(random()*4);t++)put(colors[Math.floor(random()*6)],o*w,y+1.9+t*2.6,length*(.26-k*.082),w*.29,2.5,length*.07);this.ships++;};
  const berth=(s,length,color,load)=>{const [x,z]=at(s,-116);ship(x,z,ry+Math.PI/2,length,color,load);};berth(330,190,dark,7);berth(700,215,steel,7);berth(1090,170,mat(0x7a2a22),6);
  // Ships waiting at anchor off the Atlantic coast, as they do every day.
  for(let i=0;i<13;i++)ship(-3400+i*760+random()*420,6700+random()*2600,.5+random()*.5,130+random()*110,[dark,steel,deck,mat(0x35513f)][i%4],i%3?5:0);
  b.done('Apapa quay and shipping');
 }
 buildStadiums(city,mat){
  const b=this.batch(),stand=[mat(0x2f7f9f),mat(0xd8d3c4),mat(0x2f8a55)],roof=mat(0xe9e6dc),grass=mat(0x4f9a43),line=mat(0xf4f4ee);
  city.stadiums.filter(([name])=>!/Mini/.test(name)).forEach(([name,x,z],i)=>{const national=/National/.test(name),rx=national?118:i?74:62,rz=national?150:i?96:80;b.box(grass,x,.5,z,rx*1.15,.6,rz*1.25);for(const s of [-1,1]){b.box(line,x+s*rx*.5,.9,z,.6,.2,rz*1.1);b.box(line,x,.9,z+s*rz*.55,rx,.2,.6);}b.box(line,x,.9,z,rx,.2,.6);
   const n=44;for(let k=0;k<n;k++){const a=k/n*Math.PI*2,c=Math.cos(a),s=Math.sin(a),w=2*Math.PI*Math.max(rx,rz)/n*1.04;for(let t=0;t<3;t++)b.box(stand[(k>>2)%3],x+c*(rx+t*6),2.5+t*3.4,z+s*(rz+t*6),6.4,5+t*3.2,w,-a);if(national||Math.abs(c)>.55)b.box(roof,x+c*(rx+12),national?19:16,z+s*(rz+12),18,.7,w,-a);}});b.done('Stadiums');
 }
 update(time,position=null){
  const d=this.dummy;
  for(let i=0;i<this.traffic.length;i++){const car=this.traffic[i],r=car.route,n=r.length;let s=(car.offset*n+time*car.speed)%n;const end=Math.min(1,Math.min(s,n-s)/9),back=car.reverse&&!r.oneway;if(back)s=n-s;
   let k=1;while(k<r.at.length-1&&r.at[k]<s)k++;const a=r.points[k-1],b=r.points[k],t=(s-r.at[k-1])/Math.max(.01,r.at[k]-r.at[k-1]),dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1,yaw=Math.atan2(dx,dz)+(back?Math.PI:0),usable=r.width/2-1.9;
   const lane=r.oneway?(car.lane*2-1)*usable:(back?-1:1)*(.25+.75*car.lane)*usable,x=a[0]+dx*t-dz/l*lane,z=a[1]+dz*t+dx/l*lane,y=a[2]+(b[2]-a[2])*t+(r.bridge?.35:.05),slope=Math.atan2(b[2]-a[2],l)*(back?1:-1);
   d.rotation.set(slope,yaw,0,'YXZ');const h=car.bus?2.1:1.0;d.position.set(x,y+h/2+.25,z);d.scale.set(car.bus?2.1:1.9,h,car.bus?5.6:4.5).multiplyScalar(end);d.updateMatrix();this.carBody.setMatrixAt(i,d.matrix);
   d.position.y=y+(car.bus?1.85:1.5);d.scale.set(car.bus?2.14:1.66,car.bus?.7:.62,car.bus?5.1:2.4).multiplyScalar(end);d.updateMatrix();this.carCab.setMatrixAt(i,d.matrix);
   if(car.bus){d.position.y=y+1.05;d.scale.set(2.14,.22,5.64).multiplyScalar(end);d.updateMatrix();this.busStripe.setMatrixAt(i,d.matrix);}
  }
  for(const m of [this.carBody,this.carCab,this.busStripe])m.instanceMatrix.needsUpdate=true;
  for(const b of this.boats){const a=b.phase+time*b.speed*b.dir;b.boat.position.set(b.x+Math.cos(a)*b.radius,Math.sin(time*1.4+b.phase)*.12,b.z+Math.sin(a)*b.radius);b.boat.rotation.set(Math.sin(time*1.3+b.phase)*.015,Math.atan2(Math.sin(a)*b.dir,-Math.cos(a)*b.dir),Math.cos(time*1.7+b.phase)*.02);if(position)b.boat.visible=b.boat.position.distanceTo(position)<3600;}
 }
}
