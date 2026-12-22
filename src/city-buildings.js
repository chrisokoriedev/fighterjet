import * as THREE from 'three';
// 50,000 real footprints extruded into two merged meshes per map cell: a skyline set that is always drawn, and a
// low-rise set that is dropped once it is too far away to read. Windows, balconies and roofs are drawn by the shader.
const CELL=1000;
export function createBuildings(city,sunDirection){
 const cells=new Map(),{coords,count,height,kind,color}=city;let c=0;
 const bin=(x,z,tall)=>{const i=Math.floor(x/CELL),j=Math.floor(z/CELL),key=`${i},${j},${tall}`;if(!cells.has(key))cells.set(key,{cx:(i+.5)*CELL,cz:(j+.5)*CELL,tall,position:[],wall:[],color:[],index:[]});return cells.get(key);};
 for(let b=0;b<count.length;b++){
  const n=count[b],ring=[];let mx=0,mz=0;for(let k=0;k<n;k++,c+=2){const x=coords[c]/4,z=coords[c+1]/4;ring.push([x,z]);mx+=x/n;mz+=z/n;}
  const h=height[b]/10,type=kind[b],tall=h>13,out=bin(mx,mz,tall),k6=b*6,seed=(b*73)%256;
  const put=(x,y,z,u,top,o,code)=>{out.position.push(Math.round((x-out.cx)*32),Math.round(y*32),Math.round((z-out.cz)*32),1);out.wall.push(Math.round(u*16),Math.round(top*16));out.color.push(color[k6+o],color[k6+o+1],color[k6+o+2],code);return out.position.length/4-1;};
  // walls: rings are stored so that outward faces wind counter-clockwise. code = kind*32 + seed bits
  const wallCode=type*64+(seed&31),roofCode=type*64+32+(seed&31);let u=0;
  for(let k=0;k<n;k++){const p=ring[k],q=ring[(k+1)%n],l=Math.hypot(q[0]-p[0],q[1]-p[1]),a=put(p[0],0,p[1],u,h,0,wallCode),t=put(p[0],h,p[1],u,h,0,wallCode),d=put(q[0],0,q[1],u+l,h,0,wallCode),e=put(q[0],h,q[1],u+l,h,0,wallCode);out.index.push(a,t,d,t,e,d);u+=l;}
  let area=0;for(let k=0;k<n;k++){const p=ring[k],q=ring[(k+1)%n];area+=(p[0]*q[1]-q[0]*p[1])/2;}area=Math.abs(area);
  if(n===4&&area<700&&type===0&&h<13){ // hipped sheet-metal roof with a small overhang
   const e=ring.map(([x,z])=>{const dx=x-mx,dz=z-mz,l=Math.hypot(dx,dz)||1;return [x+dx/l*.7,z+dz/l*.7];}),l0=Math.hypot(e[1][0]-e[0][0],e[1][1]-e[0][1]),l1=Math.hypot(e[2][0]-e[1][0],e[2][1]-e[1][1]),o=l0>=l1?0:1,long=Math.max(l0,l1),short=Math.min(l0,l1),rise=Math.min(4.2,short*.24),inset=Math.min(.48,short/2/long);
   const at=k=>e[(k+o)%4],mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2],m0=mid(at(3),at(0)),m1=mid(at(1),at(2)),r0=[m0[0]+(m1[0]-m0[0])*inset,m0[1]+(m1[1]-m0[1])*inset],r1=[m1[0]+(m0[0]-m1[0])*inset,m1[1]+(m0[1]-m1[1])*inset];
   const v=[0,1,2,3].map(k=>put(at(k)[0],h-.15,at(k)[1],0,h,3,roofCode)),a=put(r0[0],h+rise,r0[1],0,h,3,roofCode),d=put(r1[0],h+rise,r1[1],0,h,3,roofCode);
   out.index.push(v[0],a,v[1],a,d,v[1],v[1],d,v[2],v[2],d,v[3],d,a,v[3],v[3],a,v[0]);
  }else{
   const base=ring.map(([x,z])=>put(x,h,z,0,h,3,roofCode));for(const [a,b2,d] of THREE.ShapeUtils.triangulateShape(ring.map(([x,z])=>new THREE.Vector2(x,z)),[])){const p=ring[a],q=ring[b2],r=ring[d],s=(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);out.index.push(base[a],...(s<0?[base[b2],base[d]]:[base[d],base[b2]]));}
   // Lift houses and water tanks give flat roofs a skyline.
   const box=(x,z,w,d,y,t,shade)=>{const ids=[];for(const yy of [y,y+t])for(const [sx,sz]of [[-1,-1],[1,-1],[1,1],[-1,1]]){out.position.push(Math.round((x+sx*w/2-out.cx)*32),Math.round(yy*32),Math.round((z+sz*d/2-out.cz)*32),1);out.wall.push(0,Math.round(h*16));out.color.push(...shade,roofCode);ids.push(out.position.length/4-1);}const [a,b1,c1,d1,e1,f,g,i]=ids;out.index.push(e1,i,f,f,i,g,a,e1,b1,b1,e1,f,b1,f,c1,c1,f,g,c1,g,d1,d1,g,i,d1,i,a,a,i,e1);};
   if(area>260&&h>6){const s=Math.sqrt(area),ix=mx+((seed%7)-3)*s*.03,iz=mz+((seed%5)-2)*s*.04;if(inside(ring,ix,iz))box(ix,iz,Math.min(9,s*.24),Math.min(7,s*.2),h,h>28?5.5:2.8,[196,190,176]);
    for(let k=0;k<2+(seed%3);k++){const x=mx+Math.cos(seed+k*2.1)*s*.25,z=mz+Math.sin(seed+k*2.1)*s*.25;if(inside(ring,x,z))box(x,z,2.4,2.4,h,2.6,seed%3?[38,44,50]:[52,96,150]);}}
  }
 }
 const material=facadeMaterial(),root=new THREE.Group(),low=[],tall=[];root.name='Lagos buildings (OpenStreetMap)';let triangles=0;
 for(const o of cells.values()){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Int16Array(o.position),4));g.setAttribute('wall',new THREE.BufferAttribute(new Uint16Array(o.wall),2));g.setAttribute('color',new THREE.BufferAttribute(new Uint8Array(o.color),4,true));g.setIndex(o.index);
  const mesh=new THREE.Mesh(g,material);mesh.position.set(o.cx,0,o.cz);mesh.scale.setScalar(1/32);mesh.updateMatrixWorld(true);mesh.matrixAutoUpdate=false;mesh.castShadow=mesh.receiveShadow=true;g.computeBoundingSphere();triangles+=o.index.length/3;mesh.userData.center=[o.cx,o.cz];root.add(mesh);(o.tall?tall:low).push(mesh);
 }
 return {root,low,tall,material,triangles,count:count.length};
}
function inside(ring,x,z){let hit=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;}
function facadeMaterial(){
 const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.86,metalness:0,flatShading:true});m.name='Lagos facades';
 m.onBeforeCompile=shader=>{
  shader.vertexShader=('attribute vec2 wall;attribute vec4 color;varying vec4 vTint;varying vec3 vWall;varying vec2 vPlan;\n'+shader.vertexShader).replace('#include <begin_vertex>','#include <begin_vertex>\n vTint=color;vWall=vec3(wall.x/16.,position.y/32.,wall.y/16.);vPlan=(modelMatrix*vec4(position,1.)).xz;');
  shader.fragmentShader=(`varying vec4 vTint;varying vec3 vWall;varying vec2 vPlan;float glassy=0.;
float fHash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float band(float v,float lo,float hi,float w){return smoothstep(lo-w,lo+w,v)-smoothstep(hi-w,hi+w,v);}
`+shader.fragmentShader).replace('#include <color_fragment>',`#include <color_fragment>
  float code=floor(vTint.a*255.+.5),kind=floor(code/64.),rest=code-kind*64.,roof=step(32.,rest),seed=rest-roof*32.;
  vec3 tint=pow(vTint.rgb,vec3(2.2));
  if(roof>.5){
   float d=length(vViewPosition),sheet=(1.-smoothstep(80.,260.,d))*step(kind,.5);
   tint*=.86+.28*fHash(floor(vPlan*.35))*(1.-smoothstep(150.,900.,d))+.07;
   tint*=1.-.16*sheet*step(.72,fract((vPlan.x+vPlan.y)*.9));
  }else{
   float y=vWall.y,top=vWall.z,u=vWall.x,isGlass=step(1.5,kind)*step(kind,2.5),shed=step(2.5,kind);
   float bay=isGlass>.5?1.9:(mod(seed,3.)<1.?3.1:mod(seed,3.)<2.?3.8:2.7),storey=isGlass>.5?3.6:3.3;
   vec2 q=vec2(u/bay,y/storey),f=fract(q),id=floor(q),fw=max(fwidth(q),vec2(1e-4));
   float blur=smoothstep(.35,1.05,max(fw.x,fw.y)),room=fHash(id+seed*7.);
   float inBody=step(.35,y)*step(id.y+1.,top/storey+.02);
   float open=band(f.x,.24,.76,fw.x)*band(f.y,.30,.76,fw.y);
   if(isGlass>.5)open=band(f.x,.05,.95,fw.x)*band(f.y,.20,.98,fw.y);
   if(shed>.5)open=band(f.x,.1,.9,fw.x)*band(y,top-2.2,top-1.1,fwidth(y))*0.8;
   float cover=isGlass>.5?.70:shed>.5?.05:.24;
   float glass=mix(open,cover,blur)*mix(inBody,1.,blur);
   vec3 pane=mix(vec3(.035,.055,.07),vec3(.10,.15,.18),room);
   if(isGlass<.5&&room>.80)pane=vec3(.34,.31,.25);
   if(isGlass>.5)pane=mix(vec3(.035,.10,.14),mod(seed,4.)<1.?vec3(.05,.15,.12):vec3(.07,.17,.24),.35+.65*room);
   // floor slabs, balconies and a darker shopfront level on the street
   float slab=(1.-smoothstep(.05,.05+fw.y,f.y))*(1.-blur);
   tint*=1.+slab*(kind>.5?.18:-.10);
   float balcony=step(.5,kind)*step(kind,1.5)*step(mod(seed,5.),2.)*band(f.y,.0,.30,fw.y)*(1.-blur)*step(.5,mod(id.x+floor(seed),2.));
   tint=mix(tint,tint*1.22,balcony);
   float streaks=(1.-smoothstep(120.,600.,length(vViewPosition)))*fHash(vec2(floor(u*1.3),seed));
   tint*=1.-.13*streaks*smoothstep(0.,1.,1.-y/max(top,1.));
   if(y<3.4&&shed<.5&&isGlass<.5)tint*=.88;
   tint=mix(tint,pane,glass);glassy=glass*(isGlass>.5?1.:.75);
   tint*=mix(.60,1.,smoothstep(-.5,5.5,y));   // grime and ambient shade where the wall meets the street
  }
  diffuseColor.rgb=tint;`).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.12,glassy);').replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n metalnessFactor=mix(0.,.35,glassy);');
 };m.customProgramCacheKey=()=>'lagos-facade-1';return m;
}
