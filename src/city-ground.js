import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Water, land and roads are painted in that order without depth testing: everything else stands on them,
// and coplanar ground can therefore never flicker, even from 1,400 m up.
const paint={depthTest:false,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor};
const NOISE=`float gHash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float gNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gHash(i),gHash(i+vec2(1,0)),f.x),mix(gHash(i+vec2(0,1)),gHash(i+1.),f.x),f.y);}`;
export function groundTextures(near,far,anisotropy=8){
 const make=image=>{const t=new THREE.Texture(image);t.flipY=false;t.premultiplyAlpha=false;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=anisotropy;t.minFilter=THREE.LinearMipmapLinearFilter;t.needsUpdate=true;return t;};
 return {near:make(near),far:make(far)};
}
function groundMaterial(ground,half,farHalf,key,uniforms,vertex,fragment){
 const material=new THREE.MeshLambertMaterial({...paint,color:0xffffff});
 material.onBeforeCompile=shader=>{Object.assign(shader.uniforms,{tNear:{value:ground.near},tFar:{value:ground.far}},uniforms);
  shader.vertexShader=`varying vec3 vGround;\n${vertex.head}\n${shader.vertexShader}`.replace('#include <begin_vertex>',`#include <begin_vertex>\n vGround=(modelMatrix*vec4(position,1.)).xyz;\n${vertex.body}`);
  shader.fragmentShader=`varying vec3 vGround;uniform sampler2D tNear,tFar;\n${NOISE}\n${fragment.head}\n${shader.fragmentShader}`.replace('#include <color_fragment>',`#include <color_fragment>
   vec2 w=vGround.xz;float away=length(vViewPosition);
   vec4 near=texture2D(tNear,w/${(half*2).toFixed(1)}+.5),afar=texture2D(tFar,w/${(farHalf*2).toFixed(1)}+.5);
   vec4 land=mix(afar,near,1.-smoothstep(${(half-420).toFixed(1)},${(half-60).toFixed(1)},max(abs(w.x),abs(w.y))));
   float lit=clamp((land.a-.5)*2.,0.,1.);\n${fragment.body}`);};
 material.customProgramCacheKey=()=>key;return material;
}
export function createLand(ground,half,farHalf){
 const geometry=new THREE.PlaneGeometry(farHalf*2,farHalf*2,24,24);geometry.rotateX(-Math.PI/2);
 const mesh=new THREE.Mesh(geometry,groundMaterial(ground,half,farHalf,'lagos-land-2',{},{head:'',body:''},{head:'',body:`
   float aa=max(fwidth(land.a),.02);float shore=smoothstep(.25-aa,.25+aa,land.a);if(shore<.01)discard;
   float close=1.-smoothstep(250.,1500.,away),closer=1.-smoothstep(60.,420.,away);
   float grain=mix(.5,gNoise(w*.11)*.55+gNoise(w*.031)*.45,close),fine=mix(.5,gNoise(w*.9)*.6+gNoise(w*2.7)*.4,closer);
   vec3 soil=land.rgb*(.70+grain*.42+fine*.26);
   float green=smoothstep(.0,.06,land.g-max(land.r,land.b)*.94);
   soil=mix(soil,soil*vec3(.80,1.04,.66),green*(.35+.4*grain));
   soil*=mix(vec3(.27,.33,.45),vec3(1.),lit);                         // baked sun shadows, sky-blue fill
   soil=mix(soil*vec3(.62,.60,.56),soil,smoothstep(.27,.47,land.a));   // damp edge at the waterline
   float grey=dot(soil,vec3(.3,.59,.11));soil=mix(vec3(grey),soil,.80);soil=soil/(1.+max(grey-.30,0.)*.75);
   diffuseColor=vec4(soil,shore);`}));
 mesh.name='Lagos land (Sentinel-2 imagery)';mesh.renderOrder=-20;mesh.frustumCulled=false;return mesh;
}
// Each road is a ribbon with mitred joints. uv.x runs across (-1..1), uv.y runs along in metres.
function ribbon(out,points,width,style){
 const n=points.length;let along=0;const base=out.position.length/3;
 for(let i=0;i<n;i++){
  const p=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(n-1,i+1)];let ux=p[0]-a[0],uz=p[1]-a[1],vx=b[0]-p[0],vz=b[1]-p[1];const lu=Math.hypot(ux,uz),lv=Math.hypot(vx,vz);
  if(lu){ux/=lu;uz/=lu;}if(lv){vx/=lv;vz/=lv;}let tx=ux+vx,tz=uz+vz;const l=Math.hypot(tx,tz)||1;tx/=l;tz/=l;along+=lu;
  const cos=Math.max(.55,lu?tx*ux+tz*uz:1),h=width/2/cos;
  for(const s of [-1,1]){out.position.push(p[0]-tz*h*s,p[2]||0,p[1]+tx*h*s);out.road.push(s,along,width,style);}
  if(i){const k=base+i*2;out.index.push(k-2,k-1,k,k-1,k+1,k);}
 }
}
const buffer=()=>({position:[],road:[],index:[]});
function finish(out){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(out.position,3));g.setAttribute('road',new THREE.Float32BufferAttribute(out.road,4));g.setAttribute('normal',new THREE.Float32BufferAttribute(out.position.map((_,i)=>i%3===1?1:0),3));g.setIndex(out.index);return g;}
export function decodeRoads(city){
 const roads=[];let c=0;for(const n of city.count)c+=n*2;let h=0;
 for(let i=0;i<city.roadCount.length;i++){const points=[];for(let k=0;k<city.roadCount[i];k++,c+=2,h++)points.push([city.coords[c]/4,city.coords[c+1]/4,city.roadHeight[h]/10]);let length=0;for(let k=1;k<points.length;k++)length+=Math.hypot(points[k][0]-points[k-1][0],points[k][1]-points[k-1][1]);roads.push({points,width:city.roadWidth[i]/10,kind:city.roadClass[i],bridge:!!(city.roadFlags[i]&1),oneway:!!(city.roadFlags[i]&8),water:!!(city.roadFlags[i]&16),length});}
 return roads;
}
export function createRoads(roads,ground,half,farHalf,mast){
 const root=new THREE.Group();root.name='Lagos roads and bridges (OpenStreetMap)';
 const look={head:'varying vec4 vRoad;',body:`
   float u=vRoad.x,s=vRoad.y,wide=vRoad.z,kind=vRoad.w,px=max(fwidth(u),.0005),m=abs(u)*wide*.5,pm=max(px*wide*.5,.02);
   float major=step(2.5,kind),rail=1.-step(.5,kind),fadeLines=1.-smoothstep(.12,.55,pm);
   vec3 tar=mix(vec3(.30,.275,.235),vec3(.155,.16,.165),smoothstep(.8,2.6,kind));
   tar*=.82+.34*mix(.5,gNoise(w*.35)*.6+gNoise(w*1.7)*.4,1.-smoothstep(150.,700.,away));
   tar=mix(tar,vec3(.24,.19,.15),rail);
   float kerb=smoothstep(wide*.5-1.1-pm,wide*.5-1.1+pm,m);
   tar=mix(tar,vec3(.56,.52,.44),kerb*(1.-rail)*.8);
   float lane=major*(1.-smoothstep(.11,.11+pm,abs(fract(u*wide*.5/3.5+.0)-.5)*0.+abs(mod(u*wide*.5+1.75,3.5)-1.75)))*step(m,wide*.5-2.2)*step(.55,fract(s/9.));
   float edgeLine=major*(1.-smoothstep(.1,.1+pm,abs(m-(wide*.5-1.45))));
   float middle=step(1.5,kind)*(1.-major)*(1.-smoothstep(.1,.1+pm,m))*step(.5,fract(s/7.));
   tar=mix(tar,vec3(.86,.84,.74),(lane+edgeLine+middle)*fadeLines*.85);
   float rails=rail*(1.-smoothstep(.09,.09+pm,abs(m-.72)));tar=mix(tar,vec3(.62),rails*fadeLines);`};
 const vertex={head:'attribute vec4 road;varying vec4 vRoad;',body:' vRoad=road;'};
 const flat=buffer(),deck=buffer(),sides=buffer(),piers=[];
 for(const kind of [0,1,2,3,4,5])for(const r of roads)if(r.kind===kind&&!r.bridge)ribbon(flat,r.points,r.width,kind);
 const flatMesh=new THREE.Mesh(finish(flat),groundMaterial(ground,half,farHalf,'lagos-road-1',{},vertex,{head:look.head,body:look.body+`
   diffuseColor=vec4(tar*mix(vec3(.27,.33,.45),vec3(1.),lit),1.-smoothstep(1.-px*1.5,1.,abs(u)));`}));
 flatMesh.name='Streets';flatMesh.renderOrder=-10;flatMesh.frustumCulled=false;root.add(flatMesh);
 // Elevated decks are solid: road surface, concrete edge and parapet, and piers down to the water.
 const wall=(p,q,s,width)=>{const dx=q[0]-p[0],dz=q[1]-p[1],l=Math.hypot(dx,dz)||1,ox=-dz/l*width/2*s,oz=dx/l*width/2*s,k=sides.position.length/3;for(const [a,y]of [[p,1.05],[p,-1.5],[q,1.05],[q,-1.5]])sides.position.push(a[0]+ox,Math.max(-.5,a[2]+y),a[1]+oz);sides.index.push(k,k+1,k+2,k+2,k+1,k+3);};
 const pier=new THREE.BoxGeometry(1,1,1);
 for(const r of roads){if(!r.bridge)continue;const points=r.points.map(p=>[p[0],p[1],p[2]+.25]);ribbon(deck,points,r.width,r.kind);let next=20,along=0;
  for(let i=1;i<points.length;i++){const p=points[i-1],q=points[i],l=Math.hypot(q[0]-p[0],q[1]-p[1]);wall(p,q,1,r.width);wall(p,q,-1,r.width);
   while(next<along+l){const t=(next-along)/l,y=p[2]+(q[2]-p[2])*t;if(y>3.2){const g=pier.clone();g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(p[0]+(q[0]-p[0])*t,(y-3)/2,p[1]+(q[1]-p[1])*t),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.atan2(q[0]-p[0],q[1]-p[1])),new THREE.Vector3(r.width*.62,y+1,2.2)));piers.push(g);}next+=42;}along+=l;}
 }
 const deckMaterial=groundMaterial(ground,half,farHalf,'lagos-deck-1',{},vertex,{head:look.head,body:look.body+' diffuseColor=vec4(tar,1.);'});
 Object.assign(deckMaterial,{depthTest:true,depthWrite:true,blending:THREE.NormalBlending});
 const concrete=new THREE.MeshLambertMaterial({color:0xbdb6a6,side:THREE.DoubleSide,flatShading:true}),side=new THREE.BufferGeometry();side.setAttribute('position',new THREE.Float32BufferAttribute(sides.position,3));side.setIndex(sides.index);side.computeVertexNormals();
 root.add(new THREE.Mesh(finish(deck),deckMaterial),new THREE.Mesh(side,concrete),new THREE.Mesh(mergeGeometries(piers),concrete));
 // Lekki-Ikoyi Link Bridge: 90 m mast with its fan of stays.
 const [mx,mz,angle]=mast,white=new THREE.MeshLambertMaterial({color:0xf1eee6}),mastGroup=new THREE.Group();mastGroup.position.set(mx,0,mz);mastGroup.rotation.y=-angle;
 for(const s of [-1,1]){const leg=new THREE.Mesh(new THREE.BoxGeometry(4.6,92,5),white);leg.position.set(0,46,s*14.6);leg.rotation.x=-s*.02;mastGroup.add(leg);}
 for(const y of [30,72,86]){const beam=new THREE.Mesh(new THREE.BoxGeometry(3.6,3.4,29),white);beam.position.y=y;mastGroup.add(beam);}
 const stays=[];for(const s of [-1,1])for(const d of [-1,1])for(let k=1;k<=10;k++)stays.push(0,88-k*1.6,s*13.6,d*k*15,10.5,s*13);
 const lines=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(stays,3)),new THREE.LineBasicMaterial({color:0xf4f1ea,transparent:true,opacity:.85}));mastGroup.add(lines);root.add(mastGroup);
 return root;
}
