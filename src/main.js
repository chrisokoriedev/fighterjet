import * as THREE from 'three';
import { mergeGeometries,mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createIcons, VolumeX, Volume2, CircleHelp, Pause, Play, ArrowUpRight, ScanLine, Crosshair, Mouse, AudioLines, Triangle, Heart, Shield, X, RotateCcw, ArrowRight, Check } from 'lucide';
import './style.css';
import { LagosWorld, boxEntry } from './lagos-world.js';
import { AIRCRAFT, WEAPONS, DIFFICULTIES, loadProfile, bindHangar } from './hangar.js';
import { ChargedBeam, BEAM } from './charged-beam.js';
import { FlightAudio } from './audio.js';
import { FighterEffects } from './fighter-effects.js';
import { AirRace } from './air-race.js';
import { raceTime } from './race-core.js';
import { BankedFlight } from './banked-flight.js';
import { DestructibleSpace } from './destructible-space.js';
import { ArcadeFlight } from './arcade-flight.js';
import { makeStealthFighter } from './stealth-fighter.js';
import { TargetLock } from './target-lock.js';
import { loadCityAssets } from './city-data.js';
import { shadowZone } from './city-ground.js';
import { FEET, FighterFlight, KNOTS } from './fighter-flight.js';
import { FighterHud } from './fighter-hud.js';
import { FlightStick } from './flight-stick.js';
import { SteadyFrames } from './steady-frames.js';
import { EnemySeeker } from './enemy-seeker.js';
import { OnlineSession } from './online-session.js';
import {CockpitView} from './cockpit-view.js';
import {PointerFlight} from './pointer-flight.js';
import {PICKUP_TYPES,GUN_DROPS,randomPickup,applyPickup} from './pickup-types.js';
import {makePickupVisual,updatePickupVisual} from './pickup-visuals.js';
import {VisualDirector} from './visual-director.js';
import {CombatVFX} from './combat-vfx.js';
import {upgradeSurfaces,enhanceRockMaterial,paintedAlloyMap} from './procedural-surfaces.js';
import { OnlineBeams } from './online-beams.js';
import { MissileLauncher } from './missile-launcher.js';
import { GentleFlight } from './gentle-flight.js';
import { TacticalRadar } from './tactical-radar.js';
import { PLASMA, PlasmaVisuals, sphereEntry, blastDamage } from './plasma-weapon.js';

const profile=loadProfile();
const cityAssets=await loadCityAssets(p=>{const bar=document.querySelector('#loading i');if(bar){bar.style.animation='none';bar.style.width=`${Math.round(p*100)}%`;}}).catch(error=>{document.querySelector('#loading p').textContent='THE LAGOS MAP COULD NOT BE LOADED. CHECK YOUR CONNECTION AND RELOAD.';throw error;});
const icons={VolumeX,Volume2,CircleHelp,Pause,Play,ArrowUpRight,ScanLine,Crosshair,Mouse,AudioLines,Triangle,Heart,Shield,X,RotateCcw,ArrowRight,Check};
const $=id=>document.getElementById(id);
const refreshIcons=()=>createIcons({icons,attrs:{'stroke-width':1.5}});
refreshIcons();
const clamp=THREE.MathUtils.clamp, lerp=THREE.MathUtils.lerp;
let seed=70612;
const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const range=(a,b)=>a+rand()*(b-a);
const Z=new THREE.Vector3(0,0,-1), UP=new THREE.Vector3(0,1,0);
const v1=new THREE.Vector3(),v2=new THREE.Vector3(),v3=new THREE.Vector3(),v4=new THREE.Vector3(),q1=new THREE.Quaternion();
const scene=new THREE.Scene();
scene.fog=new THREE.FogExp2(0x101c20,.00019);
const camera=new THREE.PerspectiveCamera(58,innerWidth/innerHeight,.5,18000);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;
$('game').appendChild(renderer.domElement);
const ambientLight=new THREE.HemisphereLight(0x9aaeb6,0x242c36,1.65);scene.add(ambientLight);
const sunlight=new THREE.DirectionalLight(0xffdbac,3.3);sunlight.position.set(550,320,-250);scene.add(sunlight);
const rimLight=new THREE.DirectionalLight(0x87bfc8,1.1);rimLight.position.set(-100,-30,100);scene.add(rimLight);

// Everything in the belt is built locally: procedural skies, rock, ships and effects.
function skyTexture(){
 const c=document.createElement('canvas');c.width=2048;c.height=1024;const ctx=c.getContext('2d');
 ctx.fillStyle='#071117';ctx.fillRect(0,0,2048,1024);
 for(let i=0;i<120;i++){
  const x=range(0,2048),y=480+Math.sin(x/420)*95+range(-135,135),r=range(70,290);
  const g=ctx.createRadialGradient(x,y,0,x,y,r);const amber=x>1050&&x<1700;
  g.addColorStop(0,amber?'rgba(100,78,51,0.085)':'rgba(37,79,77,0.11)');g.addColorStop(.5,'rgba(26,50,52,0.04)');g.addColorStop(1,'transparent');
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
 }
 for(let i=0;i<3600;i++){ctx.fillStyle=`rgba(192,221,220,${range(.05,.65)})`;const s=rand()>.99?1.7:.7;ctx.fillRect(range(0,2048),range(0,1024),s,s);}
 const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;return texture;
}
const sky=new THREE.Mesh(new THREE.SphereGeometry(8500,48,24),new THREE.MeshBasicMaterial({map:skyTexture(),side:THREE.BackSide,depthWrite:false,fog:false}));scene.add(sky);
const starPositions=[],starColors=[];
for(let i=0;i<3600;i++){v1.set(range(-1,1),range(-1,1),range(-1,1)).normalize().multiplyScalar(range(2500,7300));starPositions.push(v1.x,v1.y,v1.z);let c=new THREE.Color().setHSL(range(.48,.65),range(.05,.25),range(.35,.9));starColors.push(c.r,c.g,c.b);}
const starGeo=new THREE.BufferGeometry();starGeo.setAttribute('position',new THREE.Float32BufferAttribute(starPositions,3));starGeo.setAttribute('color',new THREE.Float32BufferAttribute(starColors,3));
const stars=new THREE.Points(starGeo,new THREE.PointsMaterial({size:3.3,vertexColors:true,transparent:true,opacity:.9,sizeAttenuation:true,depthWrite:false,fog:false}));scene.add(stars);

function glowTexture(){const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#fff');g.addColorStop(.12,'rgba(255,255,255,.8)');g.addColorStop(.4,'rgba(255,255,255,.15)');g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(0,0,128,128);return new THREE.CanvasTexture(c);}
const glowMap=glowTexture();
function glow(color,size,opacity=1){const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color,transparent:true,opacity,blending:THREE.AdditiveBlending,depthWrite:false}));sprite.scale.setScalar(size);return sprite;}
const sun=glow(0xffdcb0,1400,.45);sun.position.set(3100,1800,-5800);scene.add(sun);
const sunCore=glow(0xffe1ba,140,.8);sunCore.position.copy(sun.position);scene.add(sunCore);

function planetTexture(){
 const c=document.createElement('canvas');c.width=1024;c.height=512;const ctx=c.getContext('2d');const image=ctx.createImageData(1024,512);
 const layers=[8,16,32,64,128].map((size,i)=>({size,data:Float32Array.from({length:size*size},()=>rand()),weight:[.45,.25,.15,.1,.05][i]}));
 for(let y=0;y<512;y++)for(let x=0;x<1024;x++){
  let n=0;for(const layer of layers){const {size,data,weight}=layer;const gx=x/1024*size,gy=y/512*size;const ix=Math.floor(gx),iy=Math.floor(gy);let fx=gx-ix,fy=gy-iy;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);const get=(a,b)=>data[(b%size)*size+(a%size)];n+=lerp(lerp(get(ix,iy),get(ix+1,iy),fx),lerp(get(ix,iy+1),get(ix+1,iy+1),fx),fy)*weight;}
  const grain=range(-3,3);const k=(y*1024+x)*4;image.data[k]=45+n*88+grain;image.data[k+1]=57+n*82+grain;image.data[k+2]=59+n*65+grain;image.data[k+3]=255;
 }
 ctx.putImageData(image,0,0);for(let i=0;i<110;i++){const x=range(0,1024),y=range(0,512),r=range(2,22);const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(17,25,25,.28)');g.addColorStop(.75,'rgba(20,26,26,.16)');g.addColorStop(.9,'rgba(150,155,140,.17)');g.addColorStop(1,'transparent');ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r);}
 const map=new THREE.CanvasTexture(c);map.wrapS=THREE.RepeatWrapping;return map;
}
const planetMat=new THREE.ShaderMaterial({uniforms:{terrain:{value:planetTexture()},light:{value:new THREE.Vector3(1,.6,.35).normalize()}},vertexShader:`varying vec3 n;varying vec2 tex;void main(){n=normalize(normalMatrix*normal);tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec3 n;varying vec2 tex;uniform sampler2D terrain;uniform vec3 light;void main(){float d=max(0.,dot(normalize(n),light));float rim=pow(1.-max(n.z,0.),3.);vec3 col=texture2D(terrain,tex).rgb*(.08+d*.73);col+=vec3(.2,.38,.37)*rim*.2*d;gl_FragColor=vec4(col,1.);}`});
const planet=new THREE.Mesh(new THREE.SphereGeometry(1080,80,60),planetMat);planet.position.set(-1050,1120,-4300);scene.add(planet);
const atmosphere=new THREE.Mesh(new THREE.SphereGeometry(1100,64,48),new THREE.ShaderMaterial({transparent:true,side:THREE.BackSide,depthWrite:false,blending:THREE.AdditiveBlending,vertexShader:'varying vec3 n;varying vec3 v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',fragmentShader:'varying vec3 n;varying vec3 v;void main(){float a=pow(1.-abs(dot(n,v)),4.)*.45;gl_FragColor=vec4(.3,.58,.58,a);}'}));atmosphere.position.copy(planet.position);scene.add(atmosphere);
const planetRing=new THREE.Mesh(new THREE.RingGeometry(1340,1900,160,2),new THREE.MeshBasicMaterial({color:0x7e8b7b,side:THREE.DoubleSide,transparent:true,opacity:.075,depthWrite:false,fog:false}));planetRing.position.copy(planet.position);planetRing.rotation.set(1.14,.15,-.42);scene.add(planetRing);

function rockGeometry(){const base=new THREE.IcosahedronGeometry(1,4);base.deleteAttribute('normal');base.deleteAttribute('uv');const g=mergeVertices(base,.0001),pos=g.attributes.position;const craters=Array.from({length:12},(_,i)=>new THREE.Vector3(Math.sin(i*17.13),Math.cos(i*11.7),Math.sin(i*7.91+.4)).normalize());for(let i=0;i<pos.count;i++){const v=new THREE.Vector3().fromBufferAttribute(pos,i).normalize();let r=.97+.055*Math.sin(v.x*7+v.y*3)*Math.cos(v.z*9-v.x*4)+.025*Math.sin(v.y*19+v.z*13);for(let j=0;j<craters.length;j++){const d=v.distanceTo(craters[j]),size=.12+(j%4)*.025;r-=.065*Math.exp(-d*d/(size*size*.4));r+=.014*Math.exp(-(((d-size*.88)/.024)**2));}pos.setXYZ(i,v.x*r,v.y*r,v.z*r);}g.computeVertexNormals();const uv=new Float32Array(pos.count*2);for(let i=0;i<pos.count;i++){uv[i*2]=Math.atan2(pos.getZ(i),pos.getX(i))/(Math.PI*2)+.5;uv[i*2+1]=Math.asin(pos.getY(i)/Math.hypot(pos.getX(i),pos.getY(i),pos.getZ(i)))/Math.PI+.5;}g.setAttribute('uv',new THREE.BufferAttribute(uv,2));return g;}
const rockMats=[new THREE.MeshStandardMaterial({color:0x595a54,roughness:1,flatShading:true}),new THREE.MeshStandardMaterial({color:0x3d4d50,roughness:.96,metalness:.08,flatShading:true}),new THREE.MeshStandardMaterial({color:0x727064,roughness:.95,flatShading:true})];
const rockGeos=[rockGeometry(),rockGeometry(),rockGeometry()];
const rocks=[],dummy=new THREE.Object3D();
for(let j=0;j<3;j++){
 const mesh=new THREE.InstancedMesh(rockGeos[j],rockMats[j],100);
 for(let i=0;i<100;i++){
  const angle=range(0,Math.PI*2),radius=range(210,2200);let x=Math.cos(angle)*radius,y=range(-260,260),z=Math.sin(angle)*radius-600;
  if(i<40){x=range(-1700,1700);y=range(-160,180);z=range(-2800,-650);}
  const size=range(7,31)*(rand()>.96?1.8:1);
  if(z<100&&z>-1250&&Math.abs(x)<150&&Math.abs(y)<100)x=(x<0?-1:1)*range(190,420);
  dummy.position.set(x,y,z);dummy.rotation.set(range(0,6),range(0,6),range(0,6));dummy.scale.set(size*range(.8,1.5),size*range(.65,1.2),size*range(.8,1.4));dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
  rocks.push({pos:dummy.position.clone(),r:size*.93,mesh,index:i,scale:dummy.scale.clone(),rot:dummy.rotation.clone()});
 }
 scene.add(mesh);
}
// Hero rocks frame a clear flight corridor, rather than obscuring the pilot.
[[-112,-14,-135,25],[130,22,-210,31],[-260,90,-480,54],[220,-75,-400,35],[-45,-96,-220,26]].forEach(([x,y,z,r],i)=>{const m=new THREE.Mesh(rockGeos[i%3],rockMats[i%3]);m.position.set(x,y,z);m.scale.set(r*1.3,r*.85,r);m.rotation.set(i*.8,i*.5,i);scene.add(m);rocks.push({pos:m.position,r:r*.9,mesh:m});});
const dustGeo=new THREE.BufferGeometry(),dustPos=[];for(let i=0;i<800;i++)dustPos.push(range(-1300,1300),range(-420,420),range(-2000,900));dustGeo.setAttribute('position',new THREE.Float32BufferAttribute(dustPos,3));const dust=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0xa2bcb8,size:.65,transparent:true,opacity:.35,depthWrite:false}));scene.add(dust);

const spaceRoot=new THREE.Group();spaceRoot.name='Shattered Belt';
for(const object of [...scene.children])if(!object.isLight)spaceRoot.add(object);
scene.add(spaceRoot);const spaceRocks=[...rocks];
const lagos=new LagosWorld(cityAssets,Math.min(8,renderer.capabilities.getMaxAnisotropy()));scene.add(lagos.root);
const surfaceStats={city:upgradeSurfaces(lagos.root,'city'),space:upgradeSurfaces(spaceRoot,'space')};rockMats.forEach(enhanceRockMaterial);
function worldHit(a,b,padding=0){
 let first=Infinity,object=null;
 for(const rock of rocks){if(rock.active===false)continue;const t=rock.box?boxEntry(a,b,rock.box,padding):sphereEntry(a,b,rock.pos,rock.r*.83+padding);if(t<first){first=t;object=rock;}}
 if(profile.world==='lagos'){const hit=lagos.grid.entry(a,b,padding);if(hit.t<first){first=hit.t;object=null;}}
 if(profile.world==='lagos'&&b.y<2){const t=a.y<=2?0:(2-a.y)/(b.y-a.y);first=Math.min(first,t);}
 return {t:first,rock:object};
}
function worldEntry(a,b,padding=0){return worldHit(a,b,padding).t;}
function cityHeight(pos,margin=30){return Math.max(28,lagos.height(pos.x,pos.z,margin));}

function prism(points,top,bottom,mat){
 let area=0;for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];area+=a[0]*b[1]-b[0]*a[1];}if(area<0)points=[...points].reverse();
 const vertices=[],triangles=THREE.ShapeUtils.triangulateShape(points.map(p=>new THREE.Vector2(p[0],p[1])),[]);
 for(const t of triangles){for(const k of [...t].reverse())vertices.push(points[k][0],top,points[k][1]);for(const k of t)vertices.push(points[k][0],bottom,points[k][1]);}
 for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];vertices.push(a[0],top,a[1],b[0],top,b[1],b[0],bottom,b[1],a[0],top,a[1],b[0],bottom,b[1],a[0],bottom,a[1]);}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.computeVertexNormals();return new THREE.Mesh(geo,mat);
}
const hullMat=new THREE.MeshStandardMaterial({color:0xb1bcba,metalness:.56,roughness:.58,flatShading:false,side:THREE.DoubleSide});
const darkMat=new THREE.MeshStandardMaterial({color:0x233038,metalness:.65,roughness:.55,flatShading:true});
hullMat.map=paintedAlloyMap();
const trimMat=new THREE.MeshStandardMaterial({color:0x70817e,metalness:.6,roughness:.4,flatShading:true});
const mintMat=new THREE.MeshStandardMaterial({color:0xa8dfcb,emissive:0x5aa98f,emissiveIntensity:.75,metalness:.3,roughness:.3});
const enemyMat=new THREE.MeshStandardMaterial({color:0x685553,metalness:.65,roughness:.48,flatShading:true});
const cockpitMaterials=[new THREE.MeshStandardMaterial({color:0x376c72,emissive:0x164f58,emissiveIntensity:.7,metalness:.85,roughness:.17,flatShading:true}),new THREE.MeshStandardMaterial({color:0xdca06d,emissive:0x8b4225,emissiveIntensity:.7,metalness:.85,roughness:.17,flatShading:true})];
const engineMaterials=[new THREE.MeshBasicMaterial({color:0x8af7e0,side:THREE.DoubleSide}),new THREE.MeshBasicMaterial({color:0xff916b,side:THREE.DoubleSide})];
const jetMaterials=[new THREE.MeshBasicMaterial({color:0x8adfd9,transparent:true,opacity:.45,blending:THREE.AdditiveBlending,depthWrite:false}),new THREE.MeshBasicMaterial({color:0xf57c4e,transparent:true,opacity:.45,blending:THREE.AdditiveBlending,depthWrite:false})];
const enemyTrim=new THREE.MeshStandardMaterial({color:0xdd8561,emissive:0x702617,emissiveIntensity:.5,metalness:.6,roughness:.4});
function box(w,h,d,mat,x,y,z,parent){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);parent.add(m);return m;}
function batchShip(group){
 group.updateMatrixWorld(true);const batches=new Map();const removed=[];
 group.traverse(obj=>{if(!obj.isMesh||group.userData.jets?.includes(obj))return;
  const key=obj.material.uuid;if(!batches.has(key))batches.set(key,{material:obj.material,geometries:[]});
  let geo=obj.geometry.clone();if(geo.index){const n=geo.toNonIndexed();geo.dispose();geo=n;}
  for(const name of Object.keys(geo.attributes))if(!['position','normal'].includes(name))geo.deleteAttribute(name);
  geo.applyMatrix4(obj.matrixWorld);batches.get(key).geometries.push(geo);removed.push(obj);
 });
 removed.forEach(obj=>{group.remove(obj);obj.geometry.dispose();});
 for(const {material,geometries} of batches.values()){const geometry=mergeGeometries(geometries);geometries.forEach(g=>g.dispose());const mesh=new THREE.Mesh(geometry,material);mesh.userData.ownedGeometry=true;group.add(mesh);}
 return group;
}
function makeShip(enemy=false){
 const g=new THREE.Group();const hull=enemy?enemyMat:hullMat,trim=enemy?enemyTrim:mintMat;
 g.add(prism([[0,-10],[-1.7,-3],[-2,3],[-1.3,5],[1.3,5],[2,3],[1.7,-3]],.35,-.8,hull));
 g.add(prism([[0,-8],[-1.1,-2],[-.9,3],[.9,3],[1.1,-2]],1.2,.3,enemy?darkMat:trimMat));
 const glass=cockpitMaterials[Number(enemy)];
 const canopy=prism([[-.75,-3.8],[-.85,.5],[.85,.5],[.75,-3.8],[0,-5]],1.55,1.18,glass);g.add(canopy);
 for(const s of [-1,1]){
  g.add(prism([[s*1.5,-4],[s*8.7,3.4],[s*8.2,6.4],[s*2.1,3.3]],0,-.5,hull));
  g.add(prism([[s*2.1,-1.8],[s*7.9,4],[s*7.5,4.8],[s*2.1,1]],.08,.03,darkMat));
  g.add(prism([[s*5.4,1.5],[s*6.4,2.55],[s*6.2,3.5],[s*5.2,2.45]],.1,.06,trim));
  box(.7,.8,5,darkMat,s*6,-.3,1,g);box(.2,.2,2.4,trim,s*6,-.3,-2.4,g);
  const nacelle=prism([[s*2.3,-1],[s*3.9,1],[s*3.8,6],[s*2.1,6]],.65,-.7,darkMat);g.add(nacelle);
  box(1.2,.13,3.1,hull,s*3.0,.77,2.3,g);
  const fin=box(.22,2.3,3,hull,s*3.1,1.5,3.4,g);fin.rotation.x=-.25;fin.rotation.z=-s*.2;
  const engine=new THREE.Mesh(new THREE.CylinderGeometry(.53,.65,.5,8),darkMat);engine.rotation.x=Math.PI/2;engine.position.set(s*2.9,-.05,6);g.add(engine);
  const core=new THREE.Mesh(new THREE.CircleGeometry(.48,12),engineMaterials[Number(enemy)]);core.position.set(s*2.9,-.05,6.27);g.add(core);
  const flare=glow(enemy?0xff794d:0x75f8dc,4.2,.8);flare.position.set(s*2.9,-.05,6.6);g.add(flare);
  const jet=new THREE.Mesh(new THREE.ConeGeometry(.46,4.8,8),jetMaterials[Number(enemy)]);jet.userData.ownedGeometry=true;jet.rotation.x=Math.PI/2;jet.position.set(s*2.9,-.05,8.3);g.add(jet);
  g.userData.jets??=[];g.userData.jets.push(jet);g.userData.flares??=[];g.userData.flares.push(flare);
 }
 return batchShip(g);
}
const player=makeStealthFighter({hull:hullMat,trim:trimMat,dark:darkMat,jet:jetMaterials[0],engine:engineMaterials[0],glowMap});scene.add(player);surfaceStats.fighter=upgradeSurfaces(player,'fighter');
const airframeKits={};

// Sound is enabled by the launch gesture. M or the speaker button mutes it.
const flightAudio=new FlightAudio();
function initAudio(){flightAudio.unlock();}
function sound(type,pos){flightAudio.sound(type,pos,camera);}
function toggleAudio(){flightAudio.setEnabled(!flightAudio.enabled);$('sound-btn').innerHTML=`<i data-lucide="${flightAudio.enabled?'volume-2':'volume-x'}"></i>`;$('sound-btn').setAttribute('aria-label',flightAudio.enabled?'Mute audio':'Enable audio');refreshIcons();if(flightAudio.enabled)sound('ui');}

const state={mode:'menu',time:0,speed:0,targetSpeed:65,hull:100,shield:100,ammo:240,boost:100,boosting:false,wave:0,kills:0,score:0,waveKills:0,waveTotal:4,intermission:0,fireCooldown:0,lastDamage:-100,pulseCooldown:0,reload:0,shake:0,flash:0,hit:0,totalShots:0,shotsHit:0,boss:null,victoryPending:0,showBriefing:false,lastBlast:null};
const mouseFlight=new GentleFlight(),arcadeFlight=new ArcadeFlight(),bankedFlight=new BankedFlight(),pointerFlight=new PointerFlight(),fighterFlight=new FighterFlight(),fighterHud=new FighterHud();const isFighter=()=>gentleFlight===fighterFlight;let gentleFlight=profile.controls==='fighter'?fighterFlight:profile.controls==='pointer'?pointerFlight:profile.controls==='banked'?bankedFlight:profile.controls==='arcade'?arcadeFlight:mouseFlight;
let mapOpen=false,mapOrigin='menu';
const mouse={x:0,y:0,down:false,orbit:false,lastX:0,lastY:0};
const keys=new Set();let orbitYaw=0,orbitPitch=0,cameraDistance=29,notificationTimer=0,frame=0,fps=60,helpOrigin='menu';
const enemies=[],bullets=[],pickups=[],effects=[];
let selectedEnemy=null;
const playerForward=new THREE.Vector3(0,0,-1),velocity=new THREE.Vector3(),cameraLook=new THREE.Vector3(0,0,-70);
const plasmaVisuals=new PlasmaVisuals(glowMap);
const combatVFX=new CombatVFX(scene,glowMap);
const cockpit=new CockpitView();
function toggleCockpit(){cockpit.set(!cockpit.active);$('view-toggle').innerHTML=`<kbd>B</kbd>${cockpit.active?'Outside view':'Cockpit'}`;if(!cockpit.active){camera.near=.5;camera.position.copy(player.position).add(new THREE.Vector3(0,7,cameraDistance).applyQuaternion(player.quaternion));cameraLook.copy(player.position).add(new THREE.Vector3(0,1,-55).applyQuaternion(player.quaternion));}updateCamera(.016);}
$('view-toggle').onclick=toggleCockpit;
const bulletGeo=new THREE.CapsuleGeometry(.22,6.0,2,4);bulletGeo.rotateX(Math.PI/2);
const bulletMat=new THREE.MeshBasicMaterial({color:0xb9ffdf});
const tracerHaloMat=new THREE.MeshBasicMaterial({color:0x62ffbc,transparent:true,opacity:.15,blending:THREE.AdditiveBlending,depthWrite:false});
const hostileBulletMat=new THREE.MeshBasicMaterial({color:0xff6b4b});
const pickupMat=new THREE.MeshStandardMaterial({color:0xb3f2ce,emissive:0x5ea67b,emissiveIntensity:1.4,metalness:.6,roughness:.2});
const pickupGeo=new THREE.OctahedronGeometry(1.6,0);
const pickupRingGeo=new THREE.TorusGeometry(3,.06,4,16);
const particleCount=1500,particlePos=new Float32Array(particleCount*3),particleColors=new Float32Array(particleCount*3),particleSizes=new Float32Array(particleCount),particleLives=new Float32Array(particleCount),particleMaxLives=new Float32Array(particleCount),particleVelocity=new Float32Array(particleCount*3);let particleCursor=0;
const particleGeo=new THREE.BufferGeometry();particleGeo.setAttribute('position',new THREE.BufferAttribute(particlePos,3));particleGeo.setAttribute('color',new THREE.BufferAttribute(particleColors,3));particleGeo.setAttribute('size',new THREE.BufferAttribute(particleSizes,1));
const particleMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,vertexColors:true,uniforms:{map:{value:glowMap}},vertexShader:'attribute float size;varying vec3 c;void main(){c=color;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=min(90.,size*(500./max(1.,-p.z)));gl_Position=projectionMatrix*p;}',fragmentShader:'uniform sampler2D map;varying vec3 c;void main(){gl_FragColor=vec4(c,1.)*texture2D(map,gl_PointCoord);}'});
const particleMesh=new THREE.Points(particleGeo,particleMat);particleMesh.frustumCulled=false;scene.add(particleMesh);
function emit(pos,color,count=20,power=18,size=2.5){const c=new THREE.Color(color);for(let j=0;j<count;j++){const i=particleCursor++%particleCount,k=i*3;particlePos[k]=pos.x;particlePos[k+1]=pos.y;particlePos[k+2]=pos.z;v1.set(range(-1,1),range(-1,1),range(-1,1)).normalize().multiplyScalar(range(power*.2,power));particleVelocity[k]=v1.x;particleVelocity[k+1]=v1.y;particleVelocity[k+2]=v1.z;particleLives[i]=particleMaxLives[i]=range(.3,1.2);particleColors[k]=c.r;particleColors[k+1]=c.g;particleColors[k+2]=c.b;particleSizes[i]=size*range(.5,1.5);}}
const planetHome=planet.position.clone();
const endless={distance:0,spawnTimer:3,supplyTimer:8,respawns:0,origin:new THREE.Vector3()};
const asteroidField=new DestructibleSpace(spaceRoot,spaceRocks,rockGeos,rockMats,{emit,explode:rock=>{state.score+=50;combatVFX.impact(rock.pos,'blast');emit(rock.pos,0xffc086,50,38,4);ringEffect(rock.pos,0xe7b987,rock.r*.15,80);sound('missile-impact',rock.pos);if(Math.random()<.28&&pickups.length<32)createPickup(rock.pos.clone());}});
function combatContacts(){if(online.active)return online.contacts();return race.active?race.rivals.filter(r=>!r.dead&&!r.runner.finished):enemies;}
const fighterFX=new FighterEffects(scene,player,glowMap,emit,{hull:hullMat,trim:trimMat,jet:jetMaterials[0],engine:engineMaterials[0]});
const targeting=new TargetLock(worldEntry,()=>{});
let lastLockTarget=null,lastLockProgress=0,lockBeepTimer=0;
function updateLockAudio(dt){const active=state.mode==='playing'&&!state.weaponsLocked&&!!targeting.target;const target=active?targeting.target:null,progress=active?targeting.progress:0;if(target!==lastLockTarget){lastLockProgress=0;lockBeepTimer=0;lastLockTarget=target;}if(progress>=1&&lastLockProgress<1)sound('lock');if(progress>0&&progress<1){lockBeepTimer-=dt;if(lockBeepTimer<=0){sound('lock-acquire');lockBeepTimer=.36-.22*progress;}}if(progress>=1){lockBeepTimer-=dt;if(lockBeepTimer<=0){sound('lock-hold');lockBeepTimer=.9;}}lastLockProgress=progress;}
const missiles=new MissileLauncher(scene,player,{obstacle:worldEntry,enemies:()=>[...combatContacts()],damage:damageEnemy,network:(kind)=>online.active?(online.fire(kind),true):false,terrain:(pos,damage,radius)=>asteroidField.blast(pos,damage,radius),emit,ring:ringEffect,sound,notify});
missiles.reset(state);
const chargedBeam=new ChargedBeam(scene,player,glowMap,{networkBegin:()=>{if(online.active)online.fire('beam-start');},networkRelease:charge=>online.active?(online.fire('beam',{charge,weapon:profile.weapon}),true):false,reload:()=>reload(true),notify,aim:()=>targeting.aim(player,playerForward,1500),muzzle:()=>fighterFX.muzzleWorld(),muzzleAnchor:fighterFX.plasmaMuzzle,obstacle:worldEntry,enemies:()=>[...combatContacts()],damage:damageEnemy,terrain:(a,b,damage,width)=>asteroidField.beam(a,b,damage,width),sound,emit});
function makeRaceJet(color){const hull=hullMat.clone();hull.color.setHex(color);hull.userData.racerHull=true;hull.userData.baseColor=hull.color.clone();const jet=makeStealthFighter({hull,trim:trimMat.clone(),dark:darkMat,jet:jetMaterials[0],engine:engineMaterials[0],glowMap});visualDirector.mark(jet);return jet;}
function disposeRaceJet(mesh){scene.remove(mesh);const geometries=new Set(),materials=new Set(),protectedMaterials=new Set([darkMat,jetMaterials[0],engineMaterials[0]]);mesh.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material&&!protectedMaterials.has(o.material))materials.add(o.material);});for(const g of geometries)g.dispose();for(const m of materials){if(m.map&&m.map!==glowMap)m.map.dispose();m.dispose();}}
function setRacePose(position,direction,recovery=false){
 player.position.copy(position);gentleFlight.reset();gentleFlight.yaw=Math.atan2(-direction.x,-direction.z);gentleFlight.pitch=Math.asin(clamp(direction.y,-1,1));gentleFlight.euler.set(gentleFlight.pitch,gentleFlight.yaw,0,'YXZ');player.quaternion.setFromEuler(gentleFlight.euler);playerForward.copy(direction);state.speed=recovery?60:0;state.boosting=false;velocity.copy(direction).multiplyScalar(state.speed);keys.clear();mouse.x=mouse.y=0;mouse.down=false;mouse.orbit=false;orbitYaw=orbitPitch=0;
 camera.position.copy(position).add(new THREE.Vector3(0,7,cameraDistance).applyQuaternion(player.quaternion));cameraLook.copy(position).add(new THREE.Vector3(0,1,-55).applyQuaternion(player.quaternion));camera.up.copy(UP);camera.fov=58;camera.updateProjectionMatrix();camera.lookAt(cameraLook);
}
const race=new AirRace(scene,player,{makeJet:makeRaceJet,disposeJet:disposeRaceJet,sound,notify,pose:setRacePose,go:speed=>{state.targetSpeed=speed;state.speed=48;},finish:finishRace,rivalDown:r=>{emit(r.mesh.position,0xffb16f,75,38,5);ringEffect(r.mesh.position,0xffb16f,4,90);sound('kill',r.mesh.position);if(r.lastAttacker==='YOU'){state.score+=200;state.kills++;}if(pickups.length<20)createPickup(r.mesh.position.clone());},settleFight:dt=>{updateRaceCombat(dt);updateBullets(dt);missiles.update(dt,state);}});
const enemySeeker=new EnemySeeker(scene,player,{obstacle:worldEntry,model:()=>missiles.templates.guided.clone(true),emit,sound,damage:damagePlayer});
const onlineBeams=new OnlineBeams(scene,glowMap);
const onlineShotGeometry=new THREE.CapsuleGeometry(.3,7,2,5);onlineShotGeometry.rotateX(Math.PI/2);
const onlineSupplyGeometry=new THREE.OctahedronGeometry(3,0);
const online=new OnlineSession(scene,{
 profile:()=>profile,
 start:(config,snapshot)=>{Object.assign(profile,{activity:config.mode,world:config.world,fighter:snapshot.players.find(p=>p.id===online.id)?.fighter||profile.fighter});startGame();notify('SHARED FLIGHT',config.mode==='race'?'REAL PILOTS · COMBAT RACING':'CO-OP SPACE · FRIENDLY FIRE OFF',3);},
 makeActor:(data,config)=>{const ally=config.mode==='endless'&&!data.ai,mesh=makeRaceJet(ally?0x9be4d5:data.ai?0xc5866b:0xd4b98c);mesh.scale.fromArray(AIRCRAFT[data.fighter].scale);const gunMaterial=new THREE.MeshStandardMaterial({color:0x556871,metalness:.65,roughness:.4});for(const [x,y,z,radius,length]of [[0,-.35,-8.8,.58,5.6],[-4.25,-.8,-1.25,.21,4.3],[4.25,-.8,-1.25,.21,4.3]]){const gun=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,length,8),gunMaterial);gun.rotation.x=Math.PI/2;gun.position.set(x,y,z);mesh.add(gun);}scene.add(mesh);const tag=document.createElement('div');tag.className='racer-tag';tag.innerHTML='<span></span><small></small>';tag.querySelector('span').textContent=data.name;tag.classList.toggle('ally-tag',ally);$('target-layer').appendChild(tag);return {mesh,tag,name:data.name,hp:100,maxHp:100,radius:6,speed:0,dead:false,isRacer:config.mode==='race',isBoss:false,ally,runner:data.runner};},
 disposeActor:actor=>{disposeRaceJet(actor.mesh);actor.tag.remove();},
 makeShot:data=>{if(data.owner!==online.id){const actor=online.actors.get(data.owner);if(actor){const muzzle=actor.mesh.localToWorld(new THREE.Vector3(0,-.35,-11.6));combatVFX.fire(muzzle,new THREE.Vector3(...data.dir),data.kind);sound('enemy',muzzle);}}if(data.kind==='plasma')return plasmaVisuals.create();if(['guided','enemy-guided','rocket'].includes(data.kind))return missiles.templates[data.kind==='rocket'?'rocket':'guided'].clone(true);return new THREE.Mesh(onlineShotGeometry,data.kind==='hostile'?hostileBulletMat:bulletMat);},
 makeSupply:data=>makePickupVisual(data.kind||'supply'),
 sync:syncOnline,
 results:()=>{state.weaponsLocked=true;mouse.down=false;notify('SHARED RACE COMPLETE','VIEW THE ROOM FOR RESULTS OR START ANOTHER ROUND',5);},
 disconnect:()=>{returnMenu();}
});
function syncOnline(snapshot,events){
 const own=online.self();if(!own)return;
 const previousHull=state.hull,previousShield=state.shield;
 Object.assign(state,{hull:own.hull,shield:own.shield,ammo:own.ammo,missiles:own.missiles,rockets:own.rockets,kills:own.kills,score:own.score,respawn:own.respawn,invulnerable:own.immune,reload:own.reload,beamCooldown:own.cooldowns.beam||0,pulseCooldown:own.cooldowns.pulse||0,missileCooldown:own.cooldowns.guided||0,rocketCooldown:own.cooldowns.rocket||0,totalShots:own.shots});
 state.weaponsLocked=snapshot.stage!=='playing'||own.dead||own.runner.finished;player.visible=!own.dead;endless.distance=own.distance;
 if(own.dead){mouse.down=false;chargedBeam.cancel(state);}
 if(online.version!==own.version){const direction=Z.clone().applyQuaternion(new THREE.Quaternion(...own.q));setRacePose(new THREE.Vector3(...own.p),direction,online.version>=0);state.speed=own.speed;velocity.copy(direction).multiplyScalar(own.speed);fighterFX.reset();online.version=own.version;}
 if(own.hull<previousHull||own.shield<previousShield){state.flash=own.hull<previousHull?.6:.22;state.shake=.22;fighterFX.hit(own.hull===previousHull,previousHull-own.hull,1);sound(own.hull<previousHull?'hit':'shield');state.lastDamage=state.time;}
 if(snapshot.config.mode==='race'){if(own.runner.finished&&!race.runner.finished){notify('FINISH CONFIRMED','WAITING FOR OTHER PILOTS · ROOM RESULTS FOLLOW',4);sound('race-finish');}race.syncNetwork(snapshot,online.id,[...online.actors.values()]);}
 for(const r of snapshot.rocks){const local=spaceRocks[r.id];if(!local)continue;const changed=local.active!==r.alive||local.pos.distanceToSquared(new THREE.Vector3(...r.p))>.01;local.active=r.alive;local.hp=r.hp;local.pos.fromArray(r.p);if(changed)asteroidField.sync(local);}asteroidField.destroyed=snapshot.rocksDestroyed||0;
 for(const event of events){const pos=event.p?new THREE.Vector3(...event.p):null;
  if(event.type==='gate'&&event.id===online.id){sound(event.lap?'race-lap':'race-gate');notify(event.lap?'LAP COMPLETE':'CHECKPOINT CONFIRMED','SERVER VERIFIED · NEXT GATE IS GOLD',1.1);}
  if(['blast','rock'].includes(event.type)&&pos){combatVFX.impact(pos,event.kind==='plasma'?'plasma':'blast');if(event.type==='rock'&&spaceRocks[event.id])asteroidField.fragment(spaceRocks[event.id]);emit(pos,0xffc289,45,35,4);ringEffect(pos,0xffd5a5,3,85);sound('missile-impact',pos);}
  if(event.type==='impact'&&pos){combatVFX.impact(pos,'armor');emit(pos,0xf3d7a1,8,15,2);}
  if(event.type==='chaff'&&pos){emit(pos,0xcdeeff,40,32,3);sound('shield',pos);}
  if(event.type==='pulse'&&pos){ringEffect(pos,0x9fffd6,8,240);sound('pulse',pos);}
  if(event.type==='supply'&&event.id===online.id){if(event.weapon)equipPickupWeapon(event.weapon);sound(event.weapon?'gun-pickup':'pickup');notify(event.weapon?'WEAPON EQUIPPED':(PICKUP_TYPES[event.kind]?.label||'SUPPLY COLLECTED'),event.weapon?WEAPONS[event.weapon].name:'FLY THROUGH COLOURED DROPS TO COLLECT',1.8);}
  if(event.type==='beam'&&pos){const end=new THREE.Vector3(...event.end),actor=online.actors.get(event.owner),provider=event.owner===online.id?()=>fighterFX.muzzleWorld():actor?()=>{actor.mesh.updateWorldMatrix(true,false);return actor.mesh.localToWorld(new THREE.Vector3(0,-.35,-11.6));}:null;onlineBeams.fire(pos,end,event.charge||0,provider);if(event.owner===online.id)state.shake=Math.max(state.shake,.22);emit(end,0x8beaff,40,25,4);sound('beam',pos);}
 }
}
function onlineFrame(dt){
 state.time+=dt;$('ui').classList.toggle('flight-clear',state.time>=5&&!state.showBriefing);state.fireCooldown=Math.max(0,state.fireCooldown-dt);chargedBeam.update(dt,state);missiles.update(dt,state);
 const fly=online.state?.stage==='playing'&&!online.self()?.dead&&!online.self()?.runner.finished;
 if(fly&&state.mode==='playing'&&!mapOpen&&$('overlay').classList.contains('hidden')&&online.panel.classList.contains('hidden')){let remaining=Math.min(dt,.25);while(remaining>0){const step=Math.min(1/60,remaining);updateFlight(step,step);remaining-=step;}}
 online.update(dt,player,state.speed,targeting.target);asteroidField.updateFragments(dt);onlineBeams.update(dt);updateCamera(dt);if(race.active)race.updateVisuals(dt);
 if(online.received&&performance.now()-online.received>3000)state.weaponsLocked=true;
}
function countermeasure(){if(state.mode!=='playing'||state.respawn>0)return;if(online.active){online.fire('chaff');return;}if(!enemySeeker.countermeasure())notify('COUNTERMEASURES RECHARGING',`${Math.ceil(enemySeeker.cooldown)} SECONDS`,1.3);}
function updateThreatHUD(){const threat=online.active?online.threat():enemySeeker.status(),el=$('threat-warning');if(!threat||state.mode==='menu'){el.classList.add('hidden');return;}const active=threat.incoming||threat.locked||threat.acquiring;if(online.active&&active&&state.time-online.warning>2.2){sound('warning');online.warning=state.time;}el.classList.toggle('hidden',!active&&threat.countermeasureCooldown<=0);el.classList.toggle('danger',!!(threat.incoming||threat.locked));const anchor=state.boss?$('boss-hud'):innerWidth<=760?(race.active?$('race-classification'):$('tactical-map')):$('slim-match');el.style.top=`${anchor.getBoundingClientRect().bottom+10}px`;$('threat-warning-title').textContent=threat.incoming?'Missile incoming':threat.locked?'Enemy has lock':threat.acquiring?'Enemy is aiming':'Chaff';$('threat-warning-detail').textContent=threat.countermeasureCooldown>0?`ready in ${Math.ceil(threat.countermeasureCooldown)} s`:'Press Q for chaff';}

const visualDirector=new VisualDirector(renderer,scene,camera,sunlight,ambientLight,rimLight);visualDirector.sunDirection.copy(lagos.sunDirection);visualDirector.zone=shadowZone;
function applyProfile(){
 const desiredFlight=profile.controls==='fighter'?fighterFlight:profile.controls==='pointer'?pointerFlight:profile.controls==='banked'?bankedFlight:profile.controls==='arcade'?arcadeFlight:mouseFlight;if(gentleFlight!==desiredFlight){gentleFlight=desiredFlight;gentleFlight.reset();}
 const city=profile.world==='lagos',craft=AIRCRAFT[profile.fighter];
 spaceRoot.visible=!city;lagos.root.visible=city;rocks.splice(0,rocks.length,...(city?[]:spaceRocks));
 scene.environment=scene.background=city?lagos.sky:null;scene.environmentIntensity=.55;scene.backgroundIntensity=1;scene.backgroundRotation.copy(lagos.skyRotation);scene.environmentRotation.copy(lagos.skyRotation);
 scene.fog=new THREE.FogExp2(city?0xb4c2d3:0x101c20,city?.000105:.00019);renderer.toneMappingExposure=city?1.05:1.2;
 ambientLight.color.set(city?0xc1e6ff:0x9aaeb6);ambientLight.groundColor.set(city?0x8d9c6a:0x242c36);ambientLight.intensity=city?2.05:1.65;sunlight.intensity=city?3.0:3.3;sunlight.color.set(city?0xfff2da:0xffdbac);sunlight.position.set(city?-1200:550,city?2400:320,city?-1800:-250);rimLight.color.set(city?0xb3e4ff:0x87bfc8);rimLight.intensity=city?.7:1.1;
 for(const [id,kit] of Object.entries(airframeKits))kit.visible=profile.fighter===id;
 player.scale.fromArray(craft.scale);fighterFX.weapon=profile.weapon;fighterFX.baseHull.setHex(craft.color);fighterFX.reset();flightAudio.setVolume(profile.volume);
 visualDirector.configure(profile.quality||'balanced',profile.world);
 state.targetSpeed=craft.speed;
 asteroidField.active=!city;document.body.classList.add('slim-hud-mode');document.body.classList.toggle('endless-mode',profile.activity==='endless');if(profile.activity!=='endless'){planet.position.copy(planetHome);atmosphere.position.copy(planetHome);planetRing.position.copy(planetHome);dust.position.set(0,0,0);}
 document.body.classList.toggle('fighter-controls',isFighter());fighterFlight.ground=city?()=>17:null;document.body.classList.toggle('lagos-mode',city);document.body.classList.toggle('race-mode',profile.activity==='race');
 document.querySelector('#tactical-map .radar-head>span').textContent=city?'Lagos':'Shattered Belt';
 document.querySelector('.map-legend').innerHTML=`<span><i class="you-key"></i>You</span><span><i class="enemy-key"></i>${profile.activity==='race'?'Rivals':'Enemies'}</span><span><i class="ammo-key"></i>${profile.activity==='race'?'Gates':'Supplies'}</span>`;
 document.querySelector('.sector-nav').innerHTML=city?'<span class="live-dot"></span> EARTH <span class="nav-slash">/</span> NIGERIA <span class="nav-slash">/</span> <span class="muted">LAGOS AIRSPACE</span>':'<span class="live-dot"></span> OUTER RIM <span class="nav-slash">/</span> SECTOR 07 <span class="nav-slash">/</span> <span class="muted">THE SHATTERED BELT</span>';
 document.querySelector('.ship-id strong').textContent=craft.name;document.querySelector('.ship-id div>span').textContent=craft.role;
 document.querySelector('.sector-stamp').innerHTML=city?'NG<span>LAGOS AIRSPACE</span>':'07<span>THE SHATTERED BELT</span>';
 document.querySelector('.weapon-top>span').textContent=WEAPONS[profile.weapon].name;
 $('flight-mode').textContent=profile.controls==='banked'?'MOUSE BANKED · COORDINATED FLIGHT':profile.controls==='arcade'?'KEYBOARD ARCADE · AUTO LEVEL':'MOUSE FLIGHT · AUTO LEVEL';
 $('flight-hint').querySelector('span').textContent=profile.controls==='banked'?'Mouse banks / pitches · center to level · WASD backup':profile.controls==='arcade'?'A/D turn · W/S climb/dive · mouse does not steer':'Move mouse gently · center to level';
 const hint=(key,text)=>`<span><kbd>${key}</kbd>${text}</span>`;$('hangar-control-note').innerHTML=(profile.controls==='fighter'?hint('Mouse','stick')+hint('W S','throttle')+hint('A D','rudder'):profile.controls==='arcade'?hint('A D','turn')+hint('W S','climb, dive'):hint('Mouse','steer'))+hint('Click','fire')+hint('Shift','boost')+hint('Tab','map');
 $('plasma-cell').title=WEAPONS[profile.weapon].detail;
 $('objective-text').textContent=city?'Secure Lagos airspace':'Clear the Shattered Belt';
 if(state.mode==='menu'){player.position.copy(city?lagos.start:new THREE.Vector3());player.quaternion.identity();updateCamera(0,true);}
}
const updateHangar=bindHangar(profile,applyProfile);

function ringEffect(pos,color,size=1,speed=70){const m=new THREE.Mesh(new THREE.TorusGeometry(size,.08,4,48),new THREE.MeshBasicMaterial({color,transparent:true,opacity:1,depthWrite:false}));m.position.copy(pos);m.quaternion.copy(camera.quaternion);scene.add(m);effects.push({mesh:m,life:0,max:.7,speed});}
// Messages are written in capitals across the game; show them in plain sentence case, keeping key names.
const sentence=text=>text!==text.toUpperCase()?text:text.toLowerCase().replace(/^\W*\w/,c=>c.toUpperCase()).replace(/\b(emp|[b-z])\b/g,c=>c.toUpperCase()).replace(/\blagos\b/g,'Lagos');
function notify(tag,text,duration=3){$('notification-tag').textContent=sentence(tag);$('notification-text').textContent=sentence(text);$('notification').classList.add('visible');notificationTimer=duration;}
function radio(text){$('radio-text').textContent=text;}
function disposeObject(obj){scene.remove(obj);if(obj.isGroup)obj.traverse(child=>{if(child.isMesh&&child.userData.ownedGeometry)child.geometry.dispose();if(child.isSprite)child.material.dispose();});obj.userData.ownedMaterials?.forEach(m=>m.dispose());}
function clearCombat(){combatVFX.reset();tacticalRadar.resetNavigation();enemySeeker.reset();lastLockTarget=null;lastLockProgress=lockBeepTimer=0;onlineBeams.clear();race.clear();asteroidField.reset();state.respawn=0;state.invulnerable=0;state.weaponsLocked=false;endless.origin.set(0,0,0);endless.distance=0;endless.respawns=0;endless.spawnTimer=3;endless.supplyTimer=8;targeting.reset();missiles.reset(state);for(const e of enemies){disposeObject(e.mesh);e.tag.remove();}enemies.length=0;for(const b of bullets)disposeObject(b.mesh);bullets.length=0;for(const p of pickups){disposeObject(p.mesh);p.tag.remove();}pickups.length=0;for(const e of effects){scene.remove(e.mesh);e.mesh.geometry.dispose();e.mesh.material.dispose();}effects.length=0;particleLives.fill(0);particleSizes.fill(0);state.boss=null;$('boss-hud').classList.add('hidden');}
function makeTag(type='enemy'){const el=document.createElement('div');el.className=type==='pickup'?'target-tag pickup-tag':'target-tag';el.innerHTML=type==='pickup'?'<span>SUPPLY</span>':'<i><b></b></i><span></span>';$('target-layer').appendChild(el);return el;}
function equipPickupWeapon(weapon){if(!WEAPONS[weapon])return;profile.weapon=weapon;fighterFX.weapon=weapon;state.fireCooldown=.15;state.reload=0;}
function createPickup(pos,kind=randomPickup()){
 if(!PICKUP_TYPES[kind])kind='supply';
 if(pickups.length>=40){const old=pickups.shift();disposeObject(old.mesh);old.tag.remove();}
 const mesh=makePickupVisual(kind);mesh.position.copy(pos);scene.add(mesh);const core=mesh.userData.core,ring=mesh.userData.ring,tag=makeTag('pickup');tag.querySelector('span').textContent=titleCase(PICKUP_TYPES[kind].label);tag.style.color='#'+PICKUP_TYPES[kind].color.toString(16).padStart(6,'0');const item={mesh,core,ring,tag,phase:range(0,6),kind,life:0};pickups.push(item);return item;
}
function seedRacePickups(){for(let i=0;i<race.track.gates.length;i++){const g=race.track.gates[i],pos=g.position.clone().addScaledVector(g.normal,-95);pos.x+=i%2?16:-16;createPickup(pos,['health','ammo','vulcan','shield','lance','scatter','rail','plasma'][i%8]);}}
function seedPickups(){for(let i=0;i<25;i++){v2.set(range(-800,800),range(-150,150),range(-1600,600));if(i<6)v2.set(range(-65,65),range(-20,20),-120-i*80);if(profile.world==='lagos'){v2.add(player.position);v2.y=Math.max(v2.y,cityHeight(v2,10)+35);}createPickup(v2,['health','ammo','vulcan','shield','lance','scatter','rail','plasma'][i%8]);}}
function spawnEnemy(index,total){
 const mesh=makeShip(true);visualDirector.mark(mesh);mesh.scale.setScalar(.64);const angle=(index/total-.5)*1.65;
 v2.set(Math.sin(angle)*range(210,320),range(-65,70),-Math.cos(angle)*range(280,430)).applyQuaternion(player.quaternion).add(player.position);mesh.position.copy(v2);if(profile.world==='lagos')mesh.position.y=Math.max(mesh.position.y,cityHeight(mesh.position)+45);scene.add(mesh);
 const e={mesh,hp:state.wave===3?76:60,maxHp:state.wave===3?76:60,speed:range(38,54)+state.wave*4,fireTimer:range(1.2,4),phase:range(0,7),time:0,tag:makeTag(),radius:5.5,isBoss:false,avoid:new THREE.Vector3()};
 mesh.lookAt(player.position);mesh.rotateY(Math.PI);enemies.push(e);
}
function makeBoss(){
 const g=new THREE.Group();const armor=new THREE.MeshStandardMaterial({color:0x3d484c,metalness:.72,roughness:.46,flatShading:true}),dark=new THREE.MeshStandardMaterial({color:0x202c32,metalness:.6,roughness:.56,flatShading:true}),trim=new THREE.MeshStandardMaterial({color:0xdc9b68,emissive:0xbc4932,emissiveIntensity:.6});
 g.add(prism([[0,-60],[-12,-34],[-17,34],[-10,49],[10,49],[17,34],[12,-34]],6,-7,armor));
 for(const s of [-1,1]){
  g.add(prism([[s*12,-30],[s*40,-3],[s*42,30],[s*30,43],[s*13,33]],1,-4,armor));
  box(9,12,56,dark,s*25,1,12,g);box(1.3,.5,46,trim,s*30,7,10,g);
  box(9,13,21,armor,s*10,10,25,g);box(4,3,16,dark,s*10,17,23,g);
  for(let k=0;k<3;k++){box(4,3,6,dark,s*(13+k*9),7,-9+k*12,g);box(.6,.6,8,trim,s*(13+k*9),9,-13+k*12,g);}
  for(let k=0;k<2;k++){const f=glow(0xffb079,19,.9);f.position.set(s*(10+k*13),0,48-k*7);g.add(f);}
 }
 g.userData.ownedMaterials=[armor,dark,trim];box(9,2,55,dark,0,7,0,g);box(4,1,14,trim,0,8,-16,g);g.add(glow(0xff8d60,18,.75));
 return batchShip(g);
}
function spawnBoss(){
 const mesh=makeBoss();v2.copy(playerForward).multiplyScalar(420).add(player.position);mesh.position.copy(v2);mesh.quaternion.copy(player.quaternion);scene.add(mesh);
 const e={mesh,hp:2200,maxHp:2200,speed:24,fireTimer:2,phase:0,time:0,tag:makeTag(),radius:36,isBoss:true};enemies.push(e);state.boss=e;$('boss-hud').classList.remove('hidden');$('threat-status').textContent='CRITICAL';$('wave-label').innerHTML='REVENANT<span> / BOSS</span>';radio('Capital-class signature. That is the Revenant. Bring it down.');notify('WARNING · CAPITAL SHIP DETECTED','THE REVENANT',5);sound('warning');$('objective-text').textContent='Destroy the Revenant';$('objective-sub').textContent='Break its armor. End the blockade.';
}
function startWave(){state.wave++;state.waveKills=0;state.intermission=0;
 if(state.wave<=3){state.waveTotal=[4,6,8][state.wave-1];for(let i=0;i<state.waveTotal;i++)spawnEnemy(i,state.waveTotal);$('wave-label').innerHTML=`WAVE 0${state.wave}<span> / 03</span>`;notify(`HOSTILES INBOUND · WAVE 0${state.wave}`,state.wave===1?'WEAPONS FREE':state.wave===2?'THE BELT IS NOT CLEAR':'ONE LAST DEFENSE',3.3);radio(['Stay sharp, Wraith. Four signatures on your nose.','New contacts inbound. Find supplies between engagements.','Last fighter screen. The capital ship cannot be far.'][state.wave-1]);}
 else{state.waveTotal=1;spawnBoss();}
 $('threat-status').classList.add('hostile');if(state.wave<=3)$('threat-status').textContent='HOSTILE';$('wave-message').textContent='ENGAGEMENT IN PROGRESS';
 for(let i=1;i<=4;i++){$(`step-${i}`).classList.toggle('active',i===state.wave);$(`step-${i}`).classList.toggle('done',i<state.wave);}
}
function startGame(){
 if(!online.active&&online.state){online.message('Leave your room before launching solo.',true);online.open();return;}
 closeMap(false);gentleFlight.reset();clearCombat();chargedBeam.reset(state);coachDismissed=false;fighterFX.reset();applyProfile();$('hangar').classList.add('hidden');document.body.classList.remove('in-hangar');$('ui').classList.remove('flight-clear');Object.assign(state,{activity:profile.activity,respawn:0,invulnerable:0,weaponsLocked:profile.activity==='race',mode:'playing',time:0,speed:48,targetSpeed:55,hull:100,shield:100,ammo:240,boost:100,wave:0,kills:0,score:0,waveKills:0,waveTotal:4,intermission:0,fireCooldown:0,lastDamage:-100,pulseCooldown:0,reload:0,shake:0,flash:0,hit:0,totalShots:0,shotsHit:0,victoryPending:0,showBriefing:false,lastBlast:null});
 state.targetSpeed=AIRCRAFT[profile.fighter].speed;player.position.copy(profile.world==='lagos'?lagos.start:new THREE.Vector3());player.quaternion.identity();player.visible=true;playerForward.set(0,0,-1);velocity.set(0,0,-48);mouse.x=mouse.y=0;mouse.down=false;orbitYaw=orbitPitch=0;keys.clear();camera.up.set(0,1,0);camera.position.copy(player.position).add(new THREE.Vector3(0,7,29));cameraLook.copy(player.position).add(new THREE.Vector3(0,2,-50));camera.lookAt(cameraLook);$('ui').classList.add('active-flight');$('overlay').classList.add('hidden');$('objective-text').textContent=profile.world==='lagos'?'Secure Lagos airspace':'Clear the Shattered Belt';$('objective-sub').textContent='Survive 3 waves. Eliminate the Dreadnought.';$('flight-hint').style.display='flex';$('flight-hint').style.opacity='1';initAudio();sound('ui');if(online.active){if(profile.activity==='race'){race.start({...profile,online:true});state.targetSpeed=race.cruise();}else state.targetSpeed=112;syncOnline(online.state,[]);}else if(profile.activity==='race'){race.start(profile);seedRacePickups();state.targetSpeed=race.cruise();$('objective-text').textContent=race.track.name;radio('Three laps. Three rivals. Keep the gates clean.');}else if(profile.activity==='endless'){state.targetSpeed=112;state.speed=70;seedPickups();for(let i=0;i<3;i++)spawnEndlessEnemy();notify('ENDLESS SPACE','FREE ROAM · SHOOT ASTEROIDS · SURVIVE',3);}else{seedPickups();startWave();}updateHUD();
}

function firePlayer(){
 if(state.weaponsLocked||state.respawn>0)return;
 const weapon=WEAPONS[profile.weapon];if(state.beamCharging||state.fireCooldown>0||state.reload>0)return;
 if(state.ammo<weapon.cost){reload(true);notify('AUTOMATIC RELOAD','PLASMA CELLS RECHARGING',2);return;}
 state.fireCooldown=weapon.cadence;state.ammo-=weapon.cost;state.totalShots++;
 // A small forward-cone assist makes free flight satisfying without replacing aim.
 let target=targeting.locked?targeting.target:null,best=profile.controls==='arcade'?.92:.978;for(const e of combatContacts()){v2.copy(e.mesh.position).sub(player.position).normalize();const dot=v2.dot(playerForward);if(!targeting.locked&&dot>best){best=dot;target=e;}}
 let direction=playerForward.clone();
 if(target){const distance=player.position.distanceTo(target.mesh.position);const targetVel=Z.clone().applyQuaternion(target.mesh.quaternion).multiplyScalar(target.speed);v2.copy(target.mesh.position).addScaledVector(targetVel,distance/(profile.weapon==='vulcan'?1050:profile.weapon==='lance'?1600:PLASMA.speed)*.85).sub(player.position).normalize();direction.lerp(v2,profile.controls==='arcade'||targeting.locked?1:.87).normalize();}
 const aimPoint=player.position.clone().addScaledVector(direction,target?player.position.distanceTo(target.mesh.position):450);
 fighterFX.activeRailSide=state.totalShots%2?-1:1;fighterFX.fire();fighterFX.muzzleWorld(v2);
 const barrelDirection=aimPoint.clone().sub(v2).normalize();combatVFX.fire(v2,barrelDirection,profile.weapon,velocity);
 if(online.active){online.fire(profile.weapon,{dir:barrelDirection.toArray()});state.shake=Math.max(state.shake,.07);sound(profile.weapon==='plasma'?'plasma':'fire');return;}
 if(profile.weapon==='plasma')createPlasma(v2,barrelDirection);
 else if(profile.weapon==='rail'){for(const side of [-1,1]){const muzzle=fighterFX.muzzleWorld(new THREE.Vector3(),side);createBullet(muzzle,aimPoint.clone().sub(muzzle).normalize(),true,620,14);}}
 else if(profile.weapon==='vulcan'){const muzzle=fighterFX.muzzleWorld(new THREE.Vector3(),state.totalShots%2?-1:1);createBullet(muzzle,aimPoint.clone().sub(muzzle).normalize(),true,1050,20);}
 else if(profile.weapon==='lance'){createBullet(v2,barrelDirection,true,1600,320);bullets[bullets.length-1].life=2.2;bullets[bullets.length-1].mesh.scale.set(1.6,1.6,4);}
 else {const right=new THREE.Vector3(1,0,0).applyQuaternion(player.quaternion),up=new THREE.Vector3(0,1,0).applyQuaternion(player.quaternion);for(let i=-2;i<=2;i++){const dir=barrelDirection.clone().addScaledVector(right,i*.027).addScaledVector(up,Math.abs(i)*.012).normalize();createBullet(v2,dir,true,520,28);}}
 state.shake=Math.max(state.shake,profile.weapon==='plasma'?.11:.035);sound(profile.weapon==='plasma'?'plasma':'fire');
}
function createBullet(pos,dir,friendly,speed,damage){
 const mesh=new THREE.Mesh(bulletGeo,friendly?bulletMat:hostileBulletMat);mesh.position.copy(pos);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),dir);if(!friendly)mesh.scale.set(1.7,1.7,1.7);if(friendly){const halo=new THREE.Mesh(bulletGeo,tracerHaloMat);halo.scale.set(2.8,2.8,1.12);mesh.add(halo);}scene.add(mesh);
 bullets.push({mesh,whizzed:false,velocity:dir.clone().multiplyScalar(speed).add(friendly?velocity.clone().multiplyScalar(.4):new THREE.Vector3()),life:friendly?2.1:5,friendly,damage,previous:pos.clone()});
}
function createPlasma(pos,dir){
 const mesh=plasmaVisuals.create();mesh.position.copy(pos);mesh.quaternion.setFromUnitVectors(Z,dir);scene.add(mesh);
 const b={mesh,plasma:true,friendly:true,damage:PLASMA.directDamage,whizzed:false,velocity:dir.clone().multiplyScalar(PLASMA.speed).addScaledVector(velocity,.35),life:PLASMA.life,previous:pos.clone(),trailTimer:0};
 bullets.push(b);return b;
}
function detonatePlasma(pos,directTarget=null){
 const impact=pos.clone(),hits=[];combatVFX.impact(impact,'plasma');if(profile.world==='space')asteroidField.blast(impact,PLASMA.splashDamage,PLASMA.blastRadius);
 for(const e of combatContacts()){
  if(e.dead)continue;const direct=e===directTarget,surfaceDistance=Math.max(0,e.mesh.position.distanceTo(impact)-e.radius);
  if(!direct&&surfaceDistance>=PLASMA.blastRadius)continue;
  if(!direct&&worldEntry(impact,e.mesh.position)<1)continue;
  const damage=blastDamage(surfaceDistance,direct);if(damage<=0)continue;
  hits.push({damage,direct,boss:e.isBoss});damageEnemy(e,damage,impact);
 }
 state.lastBlast={position:impact.toArray(),radius:PLASMA.blastRadius,hits};
 emit(impact,0x7fffe6,70,45,4.5);emit(impact,0xc1f0ff,24,26,7);
 const shock=new THREE.Mesh(new THREE.TorusGeometry(2.8,.13,5,64),new THREE.MeshBasicMaterial({color:0x92ffe1,transparent:true,opacity:1,blending:THREE.AdditiveBlending,depthWrite:false}));
 shock.position.copy(impact);shock.quaternion.copy(camera.quaternion);scene.add(shock);effects.push({mesh:shock,life:0,max:.48,speed:170});
 const flash=new THREE.Mesh(new THREE.SphereGeometry(1.4,16,12),new THREE.MeshBasicMaterial({color:0x95e8ff,transparent:true,opacity:.6,blending:THREE.AdditiveBlending,depthWrite:false}));flash.position.copy(impact);scene.add(flash);effects.push({mesh:flash,life:0,max:.22,speed:120});
 const distance=player.position.distanceTo(impact);if(distance<180)state.shake=Math.max(state.shake,.15*(1-distance/200));sound('plasma-impact',impact);
}
function updatePlasmaProjectile(b,dt){
 let first=Infinity,direct=null;
 for(const e of combatContacts()){if(e.dead||e===b.owner)continue;const t=sphereEntry(b.previous,b.mesh.position,e.mesh.position,e.radius+PLASMA.boltRadius);if(t<first){first=t;direct=e;}}
 const terrain=worldHit(b.previous,b.mesh.position,PLASMA.boltRadius),cover=terrain.t;if(cover<first){first=cover;direct=null;}if(first<=1&&first===cover&&profile.world==='space')asteroidField.damage(terrain.rock,PLASMA.directDamage);
 if(first<=1){b.mesh.position.lerpVectors(b.previous,b.mesh.position,first);detonatePlasma(b.mesh.position,direct);return true;}
 b.mesh.userData.plasmaRing.rotation.z+=dt*8;b.mesh.userData.plasmaRing.rotation.y+=dt*4;
 b.trailTimer-=dt;if(b.trailTimer<=0){b.trailTimer=.06;emit(b.mesh.position,0x6aeedb,2,2,1.6);}
 return false;
}
function segmentHit(a,b,c,r){v3.subVectors(b,a);const length=v3.lengthSq();const t=length>0?clamp(v4.subVectors(c,a).dot(v3)/length,0,1):0;return v4.copy(a).addScaledVector(v3,t).distanceToSquared(c)<r*r;}
function destroyEnemy(e){
 if(e.dead)return;e.dead=true;state.kills++;state.waveKills++;state.score+=e.isBoss?5000:250;combatVFX.impact(e.mesh.position,'blast');emit(e.mesh.position,0xffb16f,e.isBoss?220:65,e.isBoss?70:30,e.isBoss?8:4);ringEffect(e.mesh.position,0xffb16f,e.isBoss?15:2,e.isBoss?150:40);sound('kill',e.mesh.position);
 if(e.isBoss){state.victoryPending=2.5;state.shake=1;state.boss=null;$('boss-hud').classList.add('hidden');notify('REVENANT DESTROYED','THE WAY IS OPEN',5);radio('The blockade is down. You did it, Wraith. Come home.');}
 else{createPickup(e.mesh.position);state.ammo=Math.min(360,state.ammo+12);state.shake=Math.max(state.shake,.08);}
 disposeObject(e.mesh);e.tag.remove();
}
function damageEnemy(e,amount,pos,source='YOU'){if(online.active)return;if(e.dead)return;combatVFX.impact(pos||e.mesh.position,'armor');if(e.isRacer){if(race.elapsed<e.invulnerableUntil||race.phase!=='racing')return;e.lastAttacker=source;state.shotsHit++;state.hit=.12;emit(pos||e.mesh.position,0xffc78c,7,15,2);race.damageRival(e,amount*.65);sound('impact',pos||e.mesh.position);return;}e.hp-=amount;state.shotsHit++;state.hit=.12;emit(pos||e.mesh.position,0xffc78c,9,16,2.8);sound('impact',pos||e.mesh.position);if(e.hp<=0)destroyEnemy(e);}
function damagePlayer(amount,impactPosition){
 if(online.active)return;
 if(state.mode!=='playing'||state.respawn>0||state.invulnerable>0||race.active&&(race.phase!=='racing'||race.runner.finished)||state.time-state.lastDamage<.15)return;
 state.lastDamage=state.time;amount*=DIFFICULTIES[profile.difficulty].damage;const craft=AIRCRAFT[profile.fighter],absorbed=Math.min(state.shield*craft.shield/100,amount),hullDamage=amount-absorbed;
 state.shield-=absorbed*100/craft.shield;state.hull-=hullDamage*100/craft.hull;if(impactPosition)combatVFX.impact(impactPosition,hullDamage>0?'armor':'shield');state.shake=Math.max(state.shake,hullDamage>0?.38:.19);state.flash=hullDamage>0?.7:.24;
 const localImpact=impactPosition?impactPosition.clone().sub(player.position).applyQuaternion(player.quaternion.clone().invert()):new THREE.Vector3(rand()>.5?1:-1,0,3);
 const side=localImpact.x<0?-1:1;fighterFX.hit(absorbed>0,hullDamage,side);
 v2.set(side*3.2,.7,3).applyQuaternion(player.quaternion).add(player.position);
 sound(hullDamage>0?'hit':'shield');emit(v2,hullDamage>0?0xffb15c:0x9de6e0,hullDamage>0?26:10,hullDamage>0?24:14,2.2);
 $('damage-flash').classList.toggle('shield-impact',hullDamage===0);
 if(state.hull<=0){state.hull=0;if(race.active||state.activity==='endless')beginRespawn();else endGame(false);}
}
function pulse(){
 if(state.mode!=='playing'||state.weaponsLocked||state.respawn>0)return;if(online.active){if(state.pulseCooldown>0){notify('EMP RECHARGING',`${Math.ceil(state.pulseCooldown)} SECONDS REMAINING`,1);return;}online.fire('pulse');return;}
 if(state.weaponsLocked||state.respawn>0)return;
 if(state.pulseCooldown>0){notify('PULSE RECHARGING',`${Math.ceil(state.pulseCooldown)} SECONDS REMAINING`,1.5);return;}state.pulseCooldown=14;ringEffect(player.position,0x9fffd6,8,240);emit(player.position,0xa7ffdf,100,100,4);sound('pulse');state.shake=.15;let hits=0;
 for(const e of combatContacts()){if(e.mesh.position.distanceTo(player.position)<190){damageEnemy(e,e.isBoss?170:80);hits++;}}
 for(let i=bullets.length-1;i>=0;i--)if(!bullets[i].friendly&&bullets[i].mesh.position.distanceTo(player.position)<260){scene.remove(bullets[i].mesh);bullets.splice(i,1);}
 notify('DEFENSIVE PULSE',hits?'HOSTILE SIGNATURES DISRUPTED':'INCOMING FIRE CLEARED',2);
}
let coachDismissed=false;
$('close-coach').onclick=()=>{coachDismissed=true;$('pilot-coach').classList.add('hidden');};
$('missile-key').onclick=()=>missiles.fire('guided',state,targeting);$('rocket-key').onclick=()=>missiles.fire('rocket',state,targeting);$('weapon-cycle').onclick=()=>{if(state.mode==='playing')cycleWeapon();};
function cycleWeapon(){if(state.weaponsLocked||state.respawn>0)return;if(state.reload>0||state.beamCharging)return;const list=Object.keys(WEAPONS),i=list.indexOf(profile.weapon);profile.weapon=list[(i+1)%list.length];fighterFX.weapon=profile.weapon;document.querySelector('.weapon-top>span').textContent=WEAPONS[profile.weapon].name;state.fireCooldown=Math.max(state.fireCooldown,.2);notify('PRIMARY SELECTED',WEAPONS[profile.weapon].name,1.4);sound('ui');}
function reload(ammoOnly=false){if(online.active){chargedBeam.cancel(state);online.fire(race.active&&!ammoOnly?'recover':'reload');return;}if(race.active&&!ammoOnly){race.recover();return;}chargedBeam.cancel(state);if(state.reload>0||state.ammo>=360)return;state.reload=3.2;sound('reload');radio('Cycling energy cells. Cannons offline for three seconds.');notify('ENERGY CELL RECOVERY','RECHARGING CANNONS',2);}
function updateFlight(dt,steerDt=dt){
 gentleFlight.update(player,profile.invertY?{...mouse,y:-mouse.y}:mouse,keys,profile.controls==='mouse'?dt:steerDt,AIRCRAFT[profile.fighter].turn*profile.sensitivity*(profile.controls==='banked'||isFighter()?1:.65+.35*state.hull/100),state.speed,state.hull);
 const leverUp=profile.controls==='mouse'||isFighter();if(keys.has('Equal')||stick.throttle>0||(leverUp&&keys.has('KeyW')))state.targetSpeed=Math.min(race.active||state.activity==='endless'?150:110,state.targetSpeed+36*dt);if(keys.has('Minus')||stick.throttle<0||(leverUp&&keys.has('KeyS')))state.targetSpeed=Math.max(race.active?55:24,state.targetSpeed-48*dt);
 state.boosting=(keys.has('ShiftLeft')||keys.has('ShiftRight')||stick.burner)&&state.boost>2;
 if(state.boosting)state.boost=Math.max(0,state.boost-dt*24);else state.boost=Math.min(100,state.boost+dt*13);
 const integrity=.55+.45*state.hull/100;let safeSpeed=state.targetSpeed*integrity*(1-(gentleFlight.drag||0));
 playerForward.copy(Z).applyQuaternion(player.quaternion);
 if(!isFighter()&&!state.boosting&&!race.active&&state.activity!=='endless'){for(const rock of rocks){if(rock.active===false)continue;v2.subVectors(rock.pos,player.position);const ahead=v2.dot(playerForward);if(ahead>0&&ahead<rock.r+100&&v2.lengthSq()-ahead*ahead<(rock.r+12)**2){safeSpeed=Math.min(safeSpeed,26);break;}}if(profile.world==='lagos'&&lagos.grid.entry(player.position,v3.copy(player.position).addScaledVector(playerForward,120),8).t<=1)safeSpeed=Math.min(safeSpeed,34);}
 state.speed=isFighter()?fighterFlight.speedStep(state.speed,state.boosting?190*integrity:state.targetSpeed*integrity,state.boosting,dt):lerp(state.speed,state.boosting?190*integrity:safeSpeed,1-Math.exp(-dt*2.5));
 playerForward.copy(Z).applyQuaternion(player.quaternion);if(profile.controls==='banked'||isFighter()){velocity.lerp(v1.copy(playerForward).multiplyScalar(state.speed),1-Math.exp(-dt*(isFighter()?5.5:profile.world==='space'?2.8:4.5)));}else velocity.copy(playerForward).multiplyScalar(state.speed);player.position.addScaledVector(velocity,dt);
 // Soft open-world boundary: keep the action within the rendered belt.
 if(state.activity!=='endless'&&(profile.world==='lagos'?Math.hypot(player.position.x-lagos.core.x,player.position.z-lagos.core.z):player.position.length())>(profile.world==='lagos'?lagos.core.radius:3500)){const home=v2.copy(player.position).negate();if(profile.world==='lagos'){home.x+=lagos.core.x;home.z+=lagos.core.z;}home.normalize();const homeYaw=Math.atan2(-home.x,-home.z);const delta=Math.atan2(Math.sin(homeYaw-gentleFlight.yaw),Math.cos(homeYaw-gentleFlight.yaw));if(isFighter())fighterFlight.steer(player,delta*dt*.8,0,dt*.8);else{gentleFlight.yaw+=delta*dt*.65;gentleFlight.pitch=lerp(gentleFlight.pitch,0,dt);}if(frame%120===0)notify('NAVIGATION ASSIST',profile.world==='lagos'?'RETURNING TO LAGOS':'RETURNING TO THE BELT',2);}
 for(const rock of rocks){
  if(rock.active===false)continue;if(rock.box){const box=rock.box,pos=player.position,pad=4;
   if(pos.x>box.min.x-pad&&pos.x<box.max.x+pad&&pos.y>box.min.y-pad&&pos.y<box.max.y+pad&&pos.z>box.min.z-pad&&pos.z<box.max.z+pad){
    const faces=[['x',box.min.x-pad-1],['x',box.max.x+pad+1],['y',box.max.y+pad+1],['z',box.min.z-pad-1],['z',box.max.z+pad+1]].sort((a,b)=>Math.abs(pos[a[0]]-a[1])-Math.abs(pos[b[0]]-b[1]));pos[faces[0][0]]=faces[0][1];state.speed=Math.min(state.speed,25);damagePlayer(state.boosting?38:19);}
  }else{const r=rock.r+3.5;if(player.position.distanceToSquared(rock.pos)<r*r){v2.subVectors(player.position,rock.pos).normalize();player.position.copy(rock.pos).addScaledVector(v2,r+1);state.speed=Math.min(state.speed,30);damagePlayer(state.boosting?38:19);}}
 }
 if(profile.world==='lagos'){
  if(lagos.grid.resolve(player.position,4)){state.speed=Math.min(state.speed,25);damagePlayer(state.boosting?38:19);}
  const floor=17;if(player.position.y<floor){player.position.y=floor;gentleFlight.pitch=Math.max(.2,gentleFlight.pitch);if(isFighter()){fighterFlight.steer(player,0,.25,.35);velocity.y=Math.max(8,velocity.y);}state.speed=Math.min(state.speed,28);damagePlayer(18);}
  if(player.position.y>1450){player.position.y=1450;gentleFlight.pitch=Math.min(-.15,gentleFlight.pitch);if(isFighter())fighterFlight.steer(player,0,-.15,dt*2);}
 }

 if(!state.weaponsLocked){targeting.update(dt,player,combatContacts());if(online.active){const lock=online.self()?.lock;targeting.progress=lock?.progress||0;targeting.locked=targeting.progress>=1;}else missiles.update(dt,state);updateLockAudio(dt);}
 if(keys.has('Space')||mouse.down||stick.fire)firePlayer();
 if(!online.active&&state.time-state.lastDamage>5)state.shield=Math.min(100,state.shield+7*dt);
 player.userData.jets.forEach((jet,i)=>{jet.scale.y=(state.boosting?2.4:1)+Math.sin(state.time*42+i)*.12;jet.material.opacity=state.boosting?.65:.17;});
 player.userData.flares.forEach(f=>f.scale.setScalar(state.boosting?4.6:2.1));

 if(state.time>5)$('flight-hint').style.opacity='0';
}
function updateEnemies(dt){
 for(const e of enemies){if(e.dead)continue;e.time+=dt;const dist=e.mesh.position.distanceTo(player.position);const toward=v2.subVectors(player.position,e.mesh.position).normalize();let desired=toward.clone();
  if(e.isBoss){
   if(dist<180)desired.copy(playerForward);else{desired.y*=.4;desired.normalize();}
   q1.setFromUnitVectors(Z,desired);e.mesh.quaternion.slerp(q1,dt*.35);e.mesh.position.addScaledVector(Z.clone().applyQuaternion(e.mesh.quaternion),e.speed*dt);
  }else{
   if(dist<65){desired.copy(toward).negate();desired.y+=Math.sin(e.time+e.phase)*.3;}
   else if(dist<210){desired.add(new THREE.Vector3(Math.sin(e.time*.7+e.phase)*.5,Math.cos(e.time*.6+e.phase)*.3,0)).normalize();}
   for(const rock of rocks){if(rock.active===false)continue;if(e.mesh.position.distanceToSquared(rock.pos)<(rock.r+22)**2){v3.subVectors(e.mesh.position,rock.pos).normalize();desired.addScaledVector(v3,2).normalize();break;}}
   if(profile.world==='lagos')lagos.grid.near(e.mesh.position,60,o=>{v3.set(e.mesh.position.x-o.x,0,e.mesh.position.z-o.z).normalize();desired.addScaledVector(v3,1.4);desired.y+=.5;desired.normalize();return false;});
   q1.setFromUnitVectors(Z,desired);e.mesh.quaternion.slerp(q1,dt*(dist<70?1.0:1.35));e.mesh.position.addScaledVector(Z.clone().applyQuaternion(e.mesh.quaternion),e.speed*dt);
   // Distant contacts break away and rejoin; no hunting an invisible runaway.
   if(dist>1600){e.mesh.position.copy(player.position).addScaledVector(playerForward,range(350,600));e.mesh.position.x+=range(-180,180);e.mesh.position.y+=range(-80,80);}
  }
  if(profile.world==='lagos')e.mesh.position.y=Math.max(e.mesh.position.y,cityHeight(e.mesh.position,e.isBoss?70:28)+(e.isBoss?90:30));
  e.fireTimer-=dt;
  if(e.fireTimer<=0&&dist<850){e.fireTimer=(e.isBoss?1.15:range(1.7,3.2)/(1+state.wave*.1))/DIFFICULTIES[profile.difficulty].fireRate;
   const muzzle=e.mesh.position.clone();const aim=player.position.clone().addScaledVector(velocity,dist/(e.isBoss?185:165)*.68).sub(muzzle).normalize();
   if(e.isBoss){for(let i=-2;i<=2;i++){const dir=aim.clone().add(new THREE.Vector3(i*.035,Math.abs(i)*.008,0)).normalize();v3.set(i*13,6,-16).applyQuaternion(e.mesh.quaternion).add(e.mesh.position);createBullet(v3,dir,false,185,12);}sound('enemy',e.mesh.position);}
   else if(toward.dot(Z.clone().applyQuaternion(e.mesh.quaternion))>.1){aim.x+=range(-.028,.028);aim.y+=range(-.028,.028);createBullet(muzzle,aim.normalize(),false,165,10);sound('enemy',e.mesh.position);}
  }
  if(dist<(e.radius+4)){damagePlayer(e.isBoss?30:16);if(e.isBoss){player.position.copy(e.mesh.position).addScaledVector(toward,e.radius+6);state.speed=Math.min(state.speed,30);}else{e.mesh.position.addScaledVector(toward,-15);damageEnemy(e,15);}}
 }
 for(let i=enemies.length-1;i>=0;i--)if(enemies[i].dead)enemies.splice(i,1);
 if(state.activity!=='endless'&&enemies.length===0&&state.wave>0&&state.wave<=3&&state.intermission===0){state.intermission=7;state.shield=Math.min(100,state.shield+25);notify(`WAVE 0${state.wave} COMPLETE`,'AIRSPACE SECURED',3);radio('Fighter screen eliminated. Collect supplies. More contacts in seven seconds.');$('wave-message').textContent='COLLECT SUPPLIES · REGROUP';$('threat-status').textContent='CLEAR';$('threat-status').classList.remove('hostile');}
}
function updateBullets(dt){
 for(let i=bullets.length-1;i>=0;i--){const b=bullets[i];b.previous.copy(b.mesh.position);b.mesh.position.addScaledVector(b.velocity,dt);b.life-=dt;let hit=false;
  if(b.plasma){hit=updatePlasmaProjectile(b,dt);if(hit||b.life<=0){disposeObject(b.mesh);bullets.splice(i,1);}continue;}
  const terrain=worldHit(b.previous,b.mesh.position);let first=terrain.t,target=null;
  if(b.friendly||b.owner){for(const e of combatContacts()){if(e.dead||e===b.owner)continue;const t=sphereEntry(b.previous,b.mesh.position,e.mesh.position,e.radius);if(t<first){first=t;target=e;}}}
  if(!b.friendly&&state.respawn<=0&&!race.runner.finished){const t=sphereEntry(b.previous,b.mesh.position,player.position,4.8);if(t<first){first=t;target=player;}}
  if(first<=1){b.mesh.position.lerpVectors(b.previous,b.mesh.position,first);if(target===player)damagePlayer(b.damage,b.mesh.position);else if(target)damageEnemy(target,b.damage,b.mesh.position,b.owner?.name||'YOU');else{if(profile.world==='space')asteroidField.damage(terrain.rock,b.damage);combatVFX.impact(b.mesh.position,'armor');emit(b.mesh.position,b.friendly?0xbbead3:0xf79971,3,8,1.5);}hit=true;}
  if(!b.friendly&&!b.whizzed&&b.mesh.position.distanceToSquared(player.position)<28*28){b.whizzed=true;sound('whizz',b.mesh.position);}

  if(b.life<=0||hit){disposeObject(b.mesh);bullets.splice(i,1);}
 }
}
function updatePickups(dt){if(race.active&&!online.active&&state.mode==='playing'){endless.supplyTimer-=dt;if(endless.supplyTimer<=0){endless.supplyTimer=12;const g=race.track.gates[race.runner.nextGate];createPickup(g.position.clone().addScaledVector(g.normal,-90));}}for(let i=pickups.length-1;i>=0;i--){const p=pickups[i];p.life+=dt;p.core.rotation.y+=dt*.8;p.core.rotation.z+=dt*.4;p.ring.rotation.z+=dt*.5;p.core.position.y=Math.sin(p.life*2+p.phase)*.5;const dist=p.mesh.position.distanceTo(player.position);
 if(state.activity==='endless'&&(p.life>75||dist>3000)){disposeObject(p.mesh);p.tag.remove();pickups.splice(i,1);continue;}
 if(state.mode==='playing'&&state.respawn<=0&&dist<46){v2.subVectors(player.position,p.mesh.position);p.mesh.position.addScaledVector(v2,dt*2.8);}
 if(state.mode==='playing'&&state.respawn<=0&&dist<28){const reward=applyPickup(state,p.kind);if(reward.weapon)equipPickupWeapon(reward.weapon);state.score+=50;emit(p.mesh.position,PICKUP_TYPES[p.kind].color,22,14,2.5);sound(reward.weapon?'gun-pickup':'pickup');notify(reward.weapon?'WEAPON EQUIPPED':reward.label,reward.weapon?WEAPONS[reward.weapon].name:p.kind==='health'?'HULL REPAIRED':p.kind==='shield'?'SHIELDS RESTORED':p.kind==='ammo'?'+90 AMMO · MISSILES / ROCKETS REARMED':'HULL / SHIELD / AMMO RESTORED',1.8);disposeObject(p.mesh);p.tag.remove();pickups.splice(i,1);}
}}
function updateParticles(dt){for(let i=0;i<particleCount;i++){if(particleLives[i]>0){particleLives[i]-=dt;const k=i*3;particlePos[k]+=particleVelocity[k]*dt;particlePos[k+1]+=particleVelocity[k+1]*dt;particlePos[k+2]+=particleVelocity[k+2]*dt;particleSizes[i]*=Math.max(0,1-dt*1.8);if(particleLives[i]<=0)particleSizes[i]=0;}}particleGeo.attributes.position.needsUpdate=true;particleGeo.attributes.size.needsUpdate=true;particleGeo.attributes.color.needsUpdate=true;
 for(let i=effects.length-1;i>=0;i--){const e=effects[i];e.life+=dt;e.mesh.scale.addScalar(dt*e.speed/8);e.mesh.material.opacity=1-e.life/e.max;if(e.life>e.max){scene.remove(e.mesh);e.mesh.geometry.dispose();e.mesh.material.dispose();effects.splice(i,1);}}
}
function updateCamera(dt,menu=false){
 if(!menu&&cockpit.update(state,player,camera,gentleFlight,WEAPONS[profile.weapon].name,targeting.locked))return;cockpit.root.classList.add('hidden');document.body.classList.remove('cockpit-mode');camera.near=.5;
 if(menu){const t=performance.now()*.00005;if(profile.world==='lagos'){camera.position.set(-1010+Math.sin(t)*26,196,1330);cameraLook.set(-1900,70,-520);player.position.set(-1034+Math.sin(t)*26,187,1274);player.rotation.set(.04,.95,.14);}else{camera.position.set(18+Math.sin(t)*1.5,13,33);cameraLook.set(-40,-8,-42);}camera.up.copy(UP);camera.lookAt(cameraLook);return;}
 if(!mouse.orbit){orbitYaw=lerp(orbitYaw,0,dt*3);orbitPitch=lerp(orbitPitch,0,dt*3);}
 const offset=new THREE.Vector3(Math.sin(orbitYaw+(keys.has('KeyV')?Math.PI:0))*cameraDistance,7+Math.sin(orbitPitch)*14,Math.cos(orbitYaw+(keys.has('KeyV')?Math.PI:0))*cameraDistance).applyQuaternion(player.quaternion).add(player.position);
 camera.position.lerp(offset,1-Math.exp(-dt*5.5));
 const lookTarget=new THREE.Vector3(0,1,keys.has('KeyV')?20:-55).applyQuaternion(player.quaternion).add(player.position);cameraLook.lerp(lookTarget,1-Math.exp(-dt*6));camera.up.lerp(profile.controls==='arcade'?UP:isFighter()?v3.copy(UP).applyQuaternion(player.quaternion):UP.clone().applyQuaternion(player.quaternion).lerp(UP,.8).normalize(),1-Math.exp(-dt*(isFighter()?7:3.3))).normalize();
 camera.lookAt(cameraLook);if(state.shake>.001){camera.position.x+=(rand()-.5)*state.shake*1.8;camera.position.y+=(rand()-.5)*state.shake*1.8;state.shake*=Math.exp(-dt*5);}
 camera.fov=lerp(camera.fov,state.beamCharging||keys.has('KeyZ')?55:state.boosting?69:58,dt*3);camera.updateProjectionMatrix();
}
function projectTag(pos,tag,maxDist=1400){
 const distance=camera.position.distanceTo(pos);v1.copy(pos).project(camera);
 const visible=v1.z<1&&v1.z>0&&Math.abs(v1.x)<1.1&&Math.abs(v1.y)<1.1&&distance<maxDist;
 tag.style.display=visible?'block':'none';if(visible){tag.style.left=`${(v1.x*.5+.5)*innerWidth}px`;tag.style.top=`${(-v1.y*.5+.5)*innerHeight}px`;}return {visible,distance};
}
function updateTags(){
 for(const r of (online.active?[]:race.rivals)){if(r.dead){r.tag.style.display='none';continue;}r.tag.classList.toggle('seeker-locked',targeting.target===r&&targeting.locked);const p=projectTag(r.mesh.position,r.tag,2000);if(p.visible)r.tag.querySelector('small').textContent=`${Math.round(p.distance)} m · hull ${Math.round(r.hp/r.maxHp*100)}`;}
 selectedEnemy=targeting.target;let best=.93;
 for(const e of enemies){const {visible,distance}=projectTag(e.mesh.position,e.tag,1800);
  e.tag.classList.toggle('offscreen',!visible);if(!visible&&distance<1800&&state.mode==='playing'){
   const local=e.mesh.position.clone().applyMatrix4(camera.matrixWorldInverse);let dx=local.x,dy=-local.y;if(Math.abs(dx)+Math.abs(dy)<.01)dx=1;
   const a=Math.atan2(dy,dx),rx=innerWidth*.42,ry=innerHeight*.25;
   e.tag.style.display='block';e.tag.style.left=`${innerWidth*.5+Math.cos(a)*rx}px`;e.tag.style.top=`${innerHeight*.47+Math.sin(a)*ry}px`;e.tag.style.setProperty('--bearing',`${a}rad`);
  }
  e.tag.querySelector('span').textContent=e.isBoss?'Revenant':`${Math.round(distance)} m`;e.tag.querySelector('b').style.width=`${Math.max(0,e.hp/e.maxHp*100)}%`;
  v2.subVectors(e.mesh.position,player.position).normalize();const dot=v2.dot(playerForward);if(!targeting.target&&dot>best){best=dot;selectedEnemy=e;}e.tag.classList.toggle('seeker-target',e===targeting.target);e.tag.classList.toggle('seeker-locked',e===targeting.target&&targeting.locked);
 }
 if(online.active)for(const actor of online.actors.values()){if(actor.dead){actor.tag.style.display='none';continue;}const projected=projectTag(actor.mesh.position,actor.tag,2200);actor.tag.classList.toggle('seeker-locked',targeting.target===actor&&targeting.locked);if(projected.visible)actor.tag.querySelector('small').textContent=`${Math.round(projected.distance)} m · ${actor.ally?'ally':'hull '+Math.round(actor.hp)}`;}
 for(const p of pickups){projectTag(p.mesh.position,p.tag,260);if(!p.mesh.visible)p.tag.style.display='none';}
 $('crosshair').classList.toggle('locked',targeting.locked);$('target-distance').textContent=selectedEnemy?`${Math.round(selectedEnemy.mesh.position.distanceTo(player.position))} M`:'';
}
const tacticalRadar=new TacticalRadar($('radar-canvas'));
function drawRadar(){tacticalRadar.draw(player,online.active?[...online.actors.values()]:race.active?race.rivals:enemies,online.active?[...online.supplies.values()]:pickups,rocks,mapOpen,profile.world==='lagos'?lagos:null,race.active?race:null);if(race.active){$('map-contact-count').textContent=online.active?`${online.actors.size} pilots`:'3 rivals';$('map-nearest').textContent=`Gate ${race.runner.nextGate+1} · ${Math.round(player.position.distanceTo(race.nextGate().position))} m`;}}
let radarNorth=false;
function closeMap(restore=true){
 if(mapOpen)tacticalRadar.northUp=radarNorth;
 if(mapOpen&&restore)state.mode=mapOrigin;
 mapOpen=false;$('tactical-map').classList.remove('expanded-map');$('map-backdrop').classList.add('hidden');
 $('map-toggle').innerHTML='<kbd>Tab</kbd>Map';$('map-toggle').setAttribute('aria-label','Expand tactical map');$('map-toggle').setAttribute('aria-expanded','false');
 $('map-pause-note').textContent='TAB · EXPAND';mouse.x=mouse.y=0;mouse.down=false;keys.clear();drawRadar();
}
function toggleMap(){
 if(mapOpen){closeMap();drawRadar();return;}
 if(!['playing','menu'].includes(state.mode))return;
 mapOrigin=state.mode;tacticalRadar.fit(race.active?[...race.rivals,...race.track.gates.map(g=>({mesh:{position:g.position},dead:false}))]:enemies,player,profile.world==='lagos');radarNorth=tacticalRadar.northUp;if(profile.world==='lagos')tacticalRadar.northUp=true;mapOpen=true;if(state.mode==='playing'&&!online.active)state.mode='map';
 chargedBeam.cancel(state);mouse.orbit=false;keys.clear();mouse.down=false;mouse.x=mouse.y=0;flightAudio.quietEngines();
 $('tactical-map').classList.add('expanded-map');$('map-backdrop').classList.remove('hidden');
 $('map-toggle').innerHTML='<kbd>Tab</kbd>Close';$('map-toggle').setAttribute('aria-label','Close tactical map');$('map-toggle').setAttribute('aria-expanded','true');
 $('map-pause-note').textContent=online.active?'LIVE MATCH · TAB TO RETURN':mapOrigin==='playing'?'FLIGHT PAUSED · TAB TO RETURN':'TAB · CLOSE MAP';drawRadar();
}
$('map-toggle').onclick=toggleMap;$('map-backdrop').onclick=()=>closeMap();
$('map-orientation').onclick=()=>{tacticalRadar.toggleOrientation();drawRadar();};$('map-clear-nav').onclick=()=>{tacticalRadar.clearWaypoint();drawRadar();};$('radar-canvas').addEventListener('click',event=>{if(!mapOpen)return;const point=tacticalRadar.setWaypointFromEvent(event,player);if(point){point.y=profile.world==='lagos'?cityHeight(point,30)+90:player.position.y;notify('NAV MARK PLACED','BLUE DIAMOND · GUIDANCE ONLY, NOT AUTOPILOT',1.7);drawRadar();}});
$('map-zoom-in').onclick=()=>{tacticalRadar.zoom(-1);drawRadar();};$('map-zoom-out').onclick=()=>{tacticalRadar.zoom(1);drawRadar();};
const stick=new FlightStick({missile:()=>missiles.fire('guided',state,targeting),rocket:()=>missiles.fire('rocket',state,targeting),target:()=>{targeting.cycle(player,combatContacts());sound('ui');},weapon:()=>cycleWeapon(),chaff:()=>countermeasure(),pulse:()=>pulse(),view:()=>toggleCockpit(),pause:()=>{if(state.mode==='playing')showPause();else if(state.mode==='paused')resume();},beam:on=>{if(on){if(!state.weaponsLocked)chargedBeam.begin(state);}else chargedBeam.release(state);}});
const levelRange=()=>[race.active?55:24,race.active||state.activity==='endless'?150:110];
function updateFighterHud(){
 const on=isFighter()&&state.mode==='playing'&&state.respawn<=0&&!document.querySelector('#tactical-map.expanded-map');const city=profile.world==='lagos',[lo,hi]=levelRange();
 fighterHud.update(on,{player,camera,flight:fighterFlight,velocity,speed:state.speed,throttle:clamp((state.targetSpeed-lo)/(hi-lo),0,1),burner:state.boosting,ground:city?player.position.y-lagos.height(player.position.x,player.position.z,6):Infinity,city});
}
function updateSteeringGuide(){updateFighterHud();
 const active=profile.controls!=='arcade'&&state.mode==='playing'&&!mouse.orbit;
 const moving=active&&(Math.abs(mouse.x)>.14||Math.abs(mouse.y)>.14);
 $('steering-guide').classList.toggle('steering-active',!!active);
 if(active){const cx=innerWidth*.5,cy=innerHeight*.47,x=cx+mouse.x*innerWidth*.42,y=cy+mouse.y*innerHeight*.42;
 $('steering-line').setAttribute('x1',cx);$('steering-line').setAttribute('y1',cy);$('steering-line').setAttribute('x2',x);$('steering-line').setAttribute('y2',y);
 $('steering-pip').style.left=`${x}px`;$('steering-pip').style.top=`${y}px`;}
}
function updateHUD(){
 const hull=Math.ceil(state.hull),shield=Math.ceil(state.shield);
 $('pilot-coach').classList.toggle('hidden',coachDismissed||state.time>18||state.mode!=='playing');
 $('combat-wave').textContent=state.wave>3?'REVENANT':`WAVE ${String(Math.max(1,state.wave)).padStart(2,'0')}`;
 $('combat-count').textContent=state.intermission>0?`NEXT CONTACT IN ${Math.ceil(state.intermission)}S`:`${enemies.filter(e=>!e.dead).length} HOSTILES`;
 const near=enemies.filter(e=>!e.dead).map(e=>({e,d:e.mesh.position.distanceTo(player.position)})).sort((a,b)=>a.d-b.d)[0];
 const close=state.mode==='playing'&&near&&near.d<180;$('proximity-cue').classList.toggle('nearby',!!close);
 if(close){const direction=near.e.mesh.position.clone().sub(player.position).applyQuaternion(player.quaternion.clone().invert());$('proximity-text').textContent=`${direction.z>0?'ON YOUR SIX':'CLOSE CONTACT'} · ${Math.round(near.d)} M`;$('proximity-side').textContent=direction.x<-15?'‹':direction.x>15?'›':'·';}
 $('ui').classList.toggle('hull-critical',hull<30&&state.mode==='playing');$('hull-value').innerHTML=`${hull}<span>%</span>`;$('shield-value').innerHTML=`${shield}<span>%</span>`;$('hull-fill').style.width=`${hull}%`;$('hull-fill').style.background=hull<30?'#ff7870':'#a5e5cd';$('shield-fill').style.width=`${shield}%`;$('boost-fill').style.width=`${state.boost}%`;
 $('speed-value').textContent=String(Math.round(state.speed)).padStart(3,'0');$('ammo-value').textContent=String(state.ammo).padStart(3,'0');$('ammo-value').style.color=state.ammo<30?'#efad72':'';
 $('hostile-count').textContent=String(state.mode==='menu'?4:enemies.filter(e=>!e.dead).length).padStart(2,'0');$('kill-count').textContent=String(state.kills).padStart(2,'0');$('mission-time').textContent=formatTime(state.time);
 $('wave-progress').style.width=`${state.waveKills/state.waveTotal*100}%`;for(let i=0;i<20;i++)$('speed-ticks').children[i].classList.toggle('on',i<state.speed/10);
 $('boost-label').textContent=state.boosting?'AFTERBURNER ENGAGED':state.boost<20?'RECHARGING':state.pulseCooldown>0?`PULSE READY IN ${Math.ceil(state.pulseCooldown)}S`:'BOOST AVAILABLE';
 $('weapon-state').textContent=state.reload>0?`RELOADING · ${state.reload.toFixed(1)}S`:state.ammo<WEAPONS[profile.weapon].cost?'PLASMA CELLS LOW':state.fireCooldown>.04?`CHARGING · ${state.fireCooldown.toFixed(1)}S`:profile.weapon==='plasma'?'PLASMA READY':'CANNONS READY';
 const coreCharge=state.reload>0?0:clamp(1-state.fireCooldown/WEAPONS[profile.weapon].cadence,0,1);$('plasma-cell').style.setProperty('--cell-charge',`${coreCharge*100}%`);$('plasma-cell').classList.toggle('cell-ready',coreCharge>=.99&&state.ammo>=WEAPONS[profile.weapon].cost);
 document.body.classList.toggle('beam-charging',!!state.beamCharging);
 $('beam-label').textContent=state.beamCharging?(state.beamCharge>=.99?'FULL POWER · RELEASE RIGHT CLICK':'CHARGING · RELEASE TO FIRE'):'RMB · HOLD TO CHARGE BEAM';
 $('beam-value').textContent=state.beamCharging?`${Math.round(state.beamCharge*100)}%`:state.beamCooldown>0?`${state.beamCooldown.toFixed(1)}S`:state.ammo<20?'LOW AMMO':'READY';
 $('beam-fill').style.width=`${(state.beamCharging?state.beamCharge:state.beamCooldown>0?1-state.beamCooldown/8:1)*100}%`;
 if(profile.world==='lagos')$('objective-sub').textContent=`${lagos.districtAt(player.position)} · ${Math.round(player.position.y)} M ALTITUDE`;
 const lock=targeting.status(player);$('lock-readout').classList.toggle('has-lock',lock.locked);$('lock-state').textContent=lock.blocked?'TARGET OBSCURED':lock.locked?'TARGET LOCKED':lock.target?'ACQUIRING TARGET':'AUTO SEEKER · SCANNING';$('lock-detail').textContent=lock.target?`${lock.range} M · ${lock.locked?'F TO LAUNCH':'KEEP TARGET AHEAD'}`:'POINT NOSE AT ENEMY · C CYCLES';$('lock-progress').style.width=`${lock.progress*100}%`;
 $('missile-count').textContent=String(state.missiles??8).padStart(2,'0');$('rocket-count').textContent=String(state.rockets??24).padStart(2,'0');$('missile-key').classList.toggle('ordnance-ready',lock.locked&&state.missiles>0&&state.missileCooldown<=0);
 $('coordinates').textContent=`${Math.round(player.position.x)} / ${Math.round(player.position.y)} / ${Math.round(-player.position.z)}`;
 if(state.boss){$('boss-percent').textContent=`${Math.max(0,Math.ceil(state.boss.hp/state.boss.maxHp*100))}%`;$('boss-fill').style.width=`${Math.max(0,state.boss.hp/state.boss.maxHp*100)}%`;}
 const heading=(THREE.MathUtils.radToDeg(Math.atan2(-playerForward.x,-playerForward.z))+360)%360;const dir=['N','NE','E','SE','S','SW','W','NW'][Math.round(heading/45)%8];const comp=$('compass');comp.children[4].textContent=dir;[0,2,6,8].forEach((j,i)=>comp.children[j].textContent=String((Math.round(heading/30)*30+[-60,-30,30,60][i]+360)%360).padStart(3,'0'));
 if(race.active)updateRaceHUD();updateSlimHUD();
 drawRadar();
}
function updateRaceHUD(){
 camera.updateMatrixWorld();const r=race.status();$('race-track-name').textContent=r.track;$('race-position').innerHTML=`${r.position}<small> / ${online.active?online.state.players.length:4}</small>`;$('race-lap').innerHTML=`${r.lap}<small> / 3</small>`;$('race-gate').innerHTML=`${String(r.nextGate+1).padStart(2,'0')}<small> / ${r.gateCount}</small>`;$('race-time').textContent=raceTime(r.totalTime);$('race-current-lap').textContent=raceTime(r.currentLap);$('race-best-lap').textContent=raceTime(r.bestLap);$('race-personal-best').textContent=r.best?raceTime(r.best.time):'SET YOUR FIRST TIME';$('race-penalties').textContent=r.penalties?`+${r.penalties.toFixed(0)}S PENALTIES`:'CLEAN RUN';
 $('race-standings').innerHTML=r.standings.map(e=>`<div class="${e.name==='YOU'?'race-you':''}"><b>${e.place}</b><span>${titleCase(e.name)}</span><small>${e.finished?'Done':e.respawning?'Down':`Lap ${e.lap}`}</small></div>`).join('');
 const grid=r.phase==='countdown',go=r.phase==='racing'&&r.elapsed<.85;$('race-countdown').classList.toggle('hidden',!grid&&!go);$('race-guidance').classList.toggle('grid-hidden',grid||go);$('race-countdown-number').textContent=grid?Math.max(1,Math.ceil(r.countdown)):'GO';$('race-countdown-caption').textContent=grid?'Get ready':'Follow the gold gates';$('race-countdown-track').textContent=titleCase(r.track);
 const gate=race.nextGate(),projected=gate.position.clone().project(camera),local=gate.position.clone().applyMatrix4(camera.matrixWorldInverse),onscreen=projected.z<1&&projected.z>0&&Math.abs(projected.x)<.82&&Math.abs(projected.y)<.62;
 let x,y,angle=0;if(onscreen){x=(projected.x*.5+.5)*innerWidth;y=(-projected.y*.5+.5)*innerHeight-125;}else{const dx=Math.abs(local.x)<.01?1:local.x,dy=-local.y;angle=Math.atan2(dy,dx);x=innerWidth*.5+Math.cos(angle)*innerWidth*.29;y=innerHeight*.43+Math.sin(angle)*innerHeight*.23;}
 x=clamp(x,80,innerWidth-80);y=clamp(y,innerWidth<=760?380:150,innerHeight-130);if(innerWidth>760&&x>innerWidth-340&&y<350)y=350;$('race-guidance').style.left=`${x}px`;$('race-guidance').style.top=`${y}px`;$('race-guidance').classList.toggle('offscreen-gate',!onscreen);$('race-direction-arrow').style.transform=`rotate(${angle}rad)`;
 const altitude=Math.round(gate.position.y-player.position.y);$('race-guide-title').textContent=r.nextGate===0?'Start / finish':`Gate ${r.nextGate+1}`;$('race-guide-distance').textContent=`${r.distance} m${Math.abs(altitude)>22?`, ${altitude>0?'climb':'dive'} ${Math.abs(altitude)} m`:''}`;
 const missed=player.position.clone().sub(gate.position).dot(gate.normal)>85&&r.distance>130;$('race-missed').classList.toggle('hidden',!missed||r.phase!=='racing');
 $('objective-text').textContent=r.track;$('objective-sub').textContent=`LAP ${r.lap} / 3 · GATE ${r.nextGate+1} / ${r.gateCount}`;
}
function finishRace(result){
 state.mode='race-finished';state.boosting=false;mouse.down=false;keys.clear();flightAudio.quietEngines();
 const ordinal=['1st','2nd','3rd','4th'][result.place-1],title=result.place===1?'The sky is yours.':'Across the finish line.';
 setModal(`<div class="eyebrow"><span class="live-dot"></span> ${titleCase(race.track.name)}, ${ordinal} place</div><h1>${title}</h1><p>${result.newBest?'New personal best. ':''}Three laps complete. ${race.takedowns} rival takedowns. ${result.penalties?`${result.penalties.toFixed(0)} seconds of penalties are included in your final time.`:'Combat racing complete. Progress survived every respawn.'}</p><div class="result-stats"><div><span>Time</span><strong>${raceTime(result.time)}</strong></div><div><span>Best lap</span><strong>${raceTime(result.bestLap)}</strong></div><div><span>Position</span><strong>${result.place} / 4</strong></div></div><div class="race-result-laps">${result.lapTimes.map((t,i)=>`<span>LAP ${i+1}<b>${raceTime(t)}</b></span>`).join('')}</div><div class="race-result-standings">${result.standings.map(e=>`<div class="${e.name==='YOU'?'race-you':''}"><span>${e.place}. ${e.name}</span><b>${e.finished?raceTime(e.time):'Still racing'}</b></div>`).join('')}</div><button id="race-again" class="primary-button"><span>Race again</span><i data-lucide="rotate-ccw"></i></button><button id="race-hangar" class="secondary-button">Back to hangar</button>`);
 $('race-again').onclick=startGame;$('race-hangar').onclick=returnMenu;
}
$('race-reset-btn').onclick=()=>{if(state.mode==='playing')race.recover();};

const titleCase=text=>text.toLowerCase().replace(/(^|[\s-])\w/g,c=>c.toUpperCase()).replace(/\bMm\b/,'mm');
function formatTime(s){return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(Math.floor(s%60)).padStart(2,'0')}`;}
$('speed-ticks').innerHTML='<i></i>'.repeat(20);

// Interface and game state transitions.
function setModal(content){chargedBeam.cancel(state);mouse.orbit=false;$('modal').innerHTML=content;$('overlay').classList.remove('hidden');mouse.down=false;keys.clear();refreshIcons();}
function showPause(){if(state.mode!=='playing')return;if(online.active){showOnlineMenu();return;}state.mode='paused';flightAudio.quietEngines();mouse.x=mouse.y=0;setModal(`<div class="eyebrow">Paused</div><h1>Take a breath.</h1><p>Nothing moves until you come back.</p><div class="result-stats"><div><span>Time</span><strong>${formatTime(state.time)}</strong></div><div><span>Kills</span><strong>${String(state.kills).padStart(2,'0')}</strong></div><div><span>Score</span><strong>${state.score}</strong></div></div><button id="resume-btn" class="primary-button"><span>Keep flying</span><i data-lucide="play"></i></button><button id="modal-controls" class="secondary-button">Controls</button><button id="restart-btn" class="secondary-button">Restart</button><button id="pause-hangar" class="secondary-button">Back to hangar</button>`);$('resume-btn').onclick=resume;$('modal-controls').onclick=showHelp;$('restart-btn').onclick=startGame;$('pause-hangar').onclick=returnMenu;if(race.active){$('modal').querySelector('p').textContent='The circuit is paused. Your lap, rivals and timer are frozen.';$('restart-btn').textContent='Restart race';$('modal').querySelector('.result-stats').innerHTML=`<div><span>Time</span><strong>${raceTime(race.elapsed+race.runner.penalties)}</strong></div><div><span>Position</span><strong>${race.position()} / 4</strong></div><div><span>Lap</span><strong>${Math.min(3,race.runner.lapsCompleted+1)} / 3</strong></div>`;}}
function showOnlineMenu(){mouse.x=mouse.y=0;mouse.down=false;keys.clear();setModal(`<div class="eyebrow">SHARED FLIGHT / ${online.state.code}</div><h1>The sky stays live.</h1><p>This is an online match. Other pilots, missiles and the race clock continue while this menu is open. Your jet holds its position while you use menus.</p><div class="control-grid"><div><kbd>Q</kbd><span>Chaff / break missile lock</span></div><div><kbd>F</kbd><span>Guided missile after green lock</span></div><div><kbd>R</kbd><span>${race.active?'Recover / +3 seconds':'Reload primary cells'}</span></div><div><kbd>TAB</kbd><span>Live tactical map</span></div></div><button id="online-resume" class="primary-button">Keep flying</button><button id="online-room-menu" class="secondary-button">Room and pilots</button><button id="online-exit-flight" class="secondary-button">Leave room</button>`);$('online-resume').onclick=resume;$('online-room-menu').onclick=()=>{$('overlay').classList.add('hidden');online.open();};$('online-exit-flight').onclick=()=>online.leave();}
function resume(){state.mode='playing';$('overlay').classList.add('hidden');mouse.x=mouse.y=0;mouse.down=false;}
function showHelp(){if(online.active){showOnlineMenu();return;}if(isFighter()||profile.controls==='pointer'||profile.controls==='banked'||profile.activity==='race'||profile.activity==='endless'){showModernHelp();return;}helpOrigin=state.mode;if(state.mode==='playing')state.mode='paused';flightAudio.quietEngines();setModal(`<button class="icon-button close-modal" id="close-help" aria-label="Close controls"><i data-lucide="x"></i></button><div class="eyebrow"><span class="tiny-line"></span> PILOT FIELD MANUAL</div><h1>Fly. Lock. Launch.</h1><p>${profile.controls==='arcade'?'Keyboard arcade flight: A/D turn left and right immediately. W climbs, S dives. Release the keys to stop turning and level out. Moving the mouse does not steer the jet.':'Mouse steering is enabled. Move the mouse gently to turn, center it to level. W/S changes throttle.'} Your jet cruises automatically. Aim assistance leads a locked enemy for you.</p><div class="control-grid"><div><kbd>A</kbd><kbd>D</kbd><span>Turn left / right</span></div><div><kbd>W</kbd><kbd>S</kbd><span>${profile.controls==='arcade'?'Climb / dive':'Throttle up / down'}</span></div><div><kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd><span>Alternative steering</span></div><div><kbd>+</kbd><kbd>−</kbd><span>Throttle in arcade mode</span></div><div><kbd>SPACE</kbd><span>Primary / hold left click</span></div><div><kbd>X</kbd><span>Cycle 5 primary weapons</span></div><div><kbd>C</kbd><span>Cycle visible targets</span></div><div><kbd>F</kbd><span>Launch guided missile</span></div><div><kbd>G</kbd><span>Launch unguided rocket</span></div><div><kbd>RMB</kbd><span>Hold / release plasma beam</span></div><div><kbd>SHIFT</kbd><span>Afterburner</span></div><div><kbd>E</kbd><span>Defensive pulse</span></div><div><kbd>R</kbd><span>Recharge primary ammo</span></div><div><kbd>MMB</kbd><span>Drag to orbit · scroll zoom</span></div><div><kbd>TAB</kbd><span>Tactical map · pauses flight</span></div><div><kbd>H</kbd><span>Show / hide mission HUD</span></div><div><kbd>M</kbd><span>Mute / unmute</span></div><div><kbd>ESC</kbd><span>Pause / resume</span></div></div><p style="font-size:11px"><b>HOW TO LOCK ON:</b> turn toward an orange enemy contact. Within 1.6 km and 60° of your nose, the seeker automatically acquires it. Keep it ahead for 0.85 seconds until its brackets turn green and you hear the lock tone. Press F to launch a homing missile. C changes targets. Buildings and asteroids obstruct lock and block missiles. G fires straight rockets without a lock. Supplies rearm missiles and rockets.<br><br>All aircraft carry eight guided missiles, 24 rockets and the charged beam, plus your selected primary. X cycles Helios, Twin Rail, Tempest, Vulcan and Lance while flying. Mission panels fade after five seconds. Near-city detail is restored well before you arrive; distant skyline and reflective water remain visible.</p><button class="primary-button" id="help-done"><span>${helpOrigin==='menu'?'READY TO FLY':'Keep flying'}</span><i data-lucide="arrow-right"></i></button>`);
 const close=()=>{if(helpOrigin==='playing')resume();else if(helpOrigin==='paused'){state.mode='playing';showPause();}else $('overlay').classList.add('hidden');};$('close-help').onclick=close;$('help-done').onclick=close;
}
function endGame(won){state.mode=won?'won':'dead';mouse.down=false;if(!won){emit(player.position,0xffab6e,160,40,6);player.visible=false;sound('kill');radio('Signal lost. Wraith, do you copy?');}setModal(`<div class="eyebrow" style="color:${won?'#a5e5cd':'#efad72'}"><span class="tiny-line"></span> ${won?'OPERATION COMPLETE':'TRANSMISSION LOST'}</div><h1>${won?'Beyond the deadlight.':'Even stars fall.'}</h1><p>${won?'The Revenant is gone. The airspace is clear, and the path home is open. Outstanding flying, pilot.':'Your fighter was lost in combat. Recalibrate, reload, and give the void another reason to remember you.'}</p><div class="result-stats"><div><span>Time</span><strong>${formatTime(state.time)}</strong></div><div><span>HOSTILES DOWN</span><strong>${String(state.kills).padStart(2,'0')}</strong></div><div><span>FINAL SCORE</span><strong>${state.score.toLocaleString()}</strong></div></div><button id="play-again" class="primary-button"><span>${won?'FLY AGAIN':'REDEPLOY WRAITH'}</span><i data-lucide="rotate-ccw"></i></button><button id="return-menu" class="secondary-button">RETURN TO HANGAR</button>`);$('play-again').onclick=startGame;$('return-menu').onclick=returnMenu;}
function returnMenu(){if(online.active){online.leave();return;}chargedBeam.reset(state);flightAudio.quietEngines();$('hangar').classList.remove('hidden');document.body.classList.add('in-hangar');closeMap(false);gentleFlight.reset();clearCombat();fighterFX.reset();$('ui').classList.remove('flight-clear');state.mode='menu';state.hull=state.shield=state.boost=100;state.speed=state.time=state.kills=state.waveKills=0;state.ammo=240;state.fireCooldown=state.reload=0;state.lastBlast=null;player.visible=true;player.position.set(0,0,0);player.quaternion.identity();camera.up.set(0,1,0);$('overlay').classList.add('hidden');$('ui').classList.remove('active-flight');$('objective-text').textContent=profile.world==='lagos'?'Secure Lagos airspace':'Clear the Shattered Belt';$('objective-sub').textContent='Survive 3 waves. Eliminate the Dreadnought.';$('wave-label').innerHTML='WAVE 01<span> / 03</span>';$('threat-status').textContent='STANDBY';$('threat-status').classList.remove('hostile');$('wave-message').textContent='AWAITING DEPLOYMENT';$('notification').classList.remove('visible');radio("Beyond the last signal. You're on your own.");for(let i=1;i<=4;i++){$(`step-${i}`).classList.toggle('active',i===1);$(`step-${i}`).classList.remove('done');}applyProfile();updateHUD();}
$('launch-btn').onclick=startGame;
$('multiplayer-btn').onclick=()=>{initAudio();online.open();};
$('pause-btn').onclick=()=>{if(state.mode==='playing')showPause();else if(state.mode==='paused')resume();else if(state.mode==='menu')showHelp();};
$('help-btn').onclick=showHelp;
$('brand-link').onclick=e=>{e.preventDefault();if(state.mode==='playing')showPause();else if(state.mode==='menu')showHelp();};
$('sound-btn').onclick=toggleAudio;
window.addEventListener('keydown',e=>{
 if(e.target.closest?.('input,select,textarea'))return;
 if(!online.panel.classList.contains('hidden')){if(e.code==='Escape')online.hide();return;}
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(e.code))e.preventDefault();
 if(e.code==='Tab'&&!e.repeat){toggleMap();return;}
 if(mapOpen&&e.code==='KeyN'&&!e.repeat){tacticalRadar.toggleOrientation();drawRadar();return;}
 if(e.code==='Escape'&&mapOpen){closeMap();return;}
 if(e.code==='Escape'){if(online.active&&!$('overlay').classList.contains('hidden')){resume();return;}if(!$('overlay').classList.contains('hidden')&&$('close-help'))$('close-help').click();else if(state.mode==='playing')showPause();else if(state.mode==='paused')resume();return;}
 if(e.code==='KeyM'&&!e.repeat){toggleAudio();return;}
 if(e.code==='Enter'&&state.mode==='menu')startGame();
 if(e.code==='KeyB'&&!e.repeat&&state.mode!=='menu'){toggleCockpit();return;}
 if(state.mode!=='playing')return;keys.add(e.code);if(!e.repeat){if(e.code==='KeyF')missiles.fire('guided',state,targeting);if(e.code==='KeyG')missiles.fire('rocket',state,targeting);if(e.code==='KeyC'){targeting.cycle(player,combatContacts());sound('ui');}if(e.code==='KeyX')cycleWeapon();if(e.code==='KeyE')pulse();if(e.code==='KeyQ')countermeasure();if(e.code==='KeyR')reload();if(e.code==='KeyT')reload(true);if(e.code==='KeyH'){state.showBriefing=!state.showBriefing;$('ui').classList.toggle('flight-clear',state.time>=5&&!state.showBriefing);}}
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>{keys.clear();mouse.down=false;if(state.mode==='playing')showPause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state.mode==='playing')showPause();});
window.addEventListener('pointermove',e=>{if(e.target.closest?.('button,#tactical-map,#overlay,#online-panel')||state.mode!=='playing'){mouse.x=mouse.y=0;return;}if(mouse.orbit){orbitYaw=clamp(orbitYaw-(e.clientX-mouse.lastX)*.006,-2.6,2.6);orbitPitch=clamp(orbitPitch+(e.clientY-mouse.lastY)*.006,-.6,.6);}else{mouse.x=clamp((e.clientX-innerWidth/2)/(innerWidth*.42),-1,1);mouse.y=clamp((e.clientY-innerHeight*.47)/(innerHeight*.42),-1,1);}mouse.lastX=e.clientX;mouse.lastY=e.clientY;});
renderer.domElement.addEventListener('pointerdown',e=>{if(state.mode!=='playing')return;if(e.button===0&&!state.weaponsLocked&&state.respawn<=0)mouse.down=true;if(e.button===2){e.preventDefault();if(!state.weaponsLocked)chargedBeam.begin(state);}if(e.button===1){e.preventDefault();mouse.orbit=true;mouse.lastX=e.clientX;mouse.lastY=e.clientY;}});
renderer.domElement.addEventListener('pointerleave',()=>{mouse.x=mouse.y=0;mouse.down=false;mouse.orbit=false;chargedBeam.cancel(state);});
window.addEventListener('pointerup',e=>{if(e.button===0)mouse.down=false;if(e.button===2)chargedBeam.release(state);if(e.button===1)mouse.orbit=false;});
renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
renderer.domElement.addEventListener('wheel',e=>{e.preventDefault();cameraDistance=clamp(cameraDistance+e.deltaY*.025,20,55);},{passive:false});
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,visualDirector.pixelRatioCap()));});

function beginRespawn(){
 if(state.respawn>0)return;state.respawn=4;state.invulnerable=0;state.weaponsLocked=true;state.boosting=false;mouse.down=false;velocity.set(0,0,0);player.visible=false;chargedBeam.cancel(state);targeting.reset();if(race.active)race.playerDisabled=true;else endless.respawns++;
 emit(player.position,0xffb16f,95,42,5);ringEffect(player.position,0xffbd83,5,120);sound('kill',player.position);notify('AIRFRAME LOST','RESPAWNING IN 4 SECONDS · PROGRESS KEPT',2);
}
function tickRespawn(dt){
 state.invulnerable=Math.max(0,(state.invulnerable||0)-dt);
 if(state.respawn<=0)return;state.respawn=Math.max(0,state.respawn-dt);if(state.respawn>0)return;
 state.hull=100;state.shield=65;state.ammo=240;state.reload=state.fireCooldown=0;state.invulnerable=3;state.weaponsLocked=false;fighterFX.reset();chargedBeam.reset(state);missiles.reset(state);targeting.reset();
 if(race.active)race.respawnPlayer();else{const direction=Z.clone().applyQuaternion(player.quaternion),position=player.position.clone().addScaledVector(direction,220);for(let i=0;i<12&&spaceRocks.some(r=>r.active&&r.pos.distanceTo(position)<r.r+65);i++)position.add(new THREE.Vector3(range(-100,100),100,range(-100,100)));setRacePose(position,direction,true);}
 player.visible=true;state.lastDamage=state.time;notify('AIRFRAME RESTORED','3 SECOND SPAWN SHIELD · KEEP FLYING',2);
}
function spawnEndlessEnemy(){if(enemies.length>=6)return;spawnEnemy(enemies.length,6);const e=enemies[enemies.length-1];e.speed=range(82,118);e.hp=e.maxHp=100+Math.min(100,Math.floor(state.time/120)*15);e.fireTimer=2.5;}
function rebaseSpace(){
 if(player.position.length()<12000)return;const offset=player.position.clone();endless.origin.add(offset);combatVFX.translate(offset);tacticalRadar.translate(offset);player.position.sub(offset);camera.position.sub(offset);cameraLook.sub(offset);asteroidField.translate(offset);
 for(const e of enemies)e.mesh.position.sub(offset);for(const p of pickups)p.mesh.position.sub(offset);for(const b of bullets){b.mesh.position.sub(offset);b.previous.sub(offset);}for(const e of effects)e.mesh.position.sub(offset);
 for(const shot of missiles.shots){shot.mesh.position.sub(offset);shot.previous.sub(offset);for(const p of shot.history)p.sub(offset);}for(const shot of chargedBeam.shots)shot.group.position.sub(offset);particleLives.fill(0);particleSizes.fill(0);
}
function updateEndless(dt){
 endless.distance+=velocity.length()*dt;endless.spawnTimer-=dt;endless.supplyTimer-=dt;
 if(endless.spawnTimer<=0){endless.spawnTimer=6+Math.random()*3;spawnEndlessEnemy();}
 if(endless.supplyTimer<=0){endless.supplyTimer=10;if(pickups.length<28){const pos=player.position.clone().addScaledVector(playerForward,180).add(new THREE.Vector3(range(-35,35),range(-20,20),0));createPickup(pos);}}
 rebaseSpace();
}
function updateRaceCombat(dt){
 if(!race.active||race.phase!=='racing')return;
 for(const rival of race.rivals){
  if(rival.dead||rival.runner.finished)continue;rival.fireTimer-=dt;rival.smokeTimer-=dt;
  if(rival.hp<rival.maxHp*.55&&rival.smokeTimer<=0){rival.smokeTimer=.18;emit(rival.mesh.position,0x4a4d50,2,3,3.5);}
  if(state.respawn<=0&&!race.runner.finished&&rival.mesh.position.distanceTo(player.position)<10&&race.elapsed-(rival.lastBump||-100)>.8){rival.lastBump=race.elapsed;damagePlayer(12,rival.mesh.position);damageEnemy(rival,12,player.position);}
  if(rival.fireTimer>0)continue;
  const forward=Z.clone().applyQuaternion(rival.mesh.quaternion),choices=race.rivals.filter(r=>r!==rival&&!r.dead&&!r.runner.finished).map(r=>({mesh:r.mesh,speed:r.speed,entity:r}));
  if(state.respawn<=0&&!race.runner.finished&&state.invulnerable<=0)choices.push({mesh:player,speed:state.speed,entity:player});
  let selected=null,best=Infinity;
  for(const c of choices){const relative=c.mesh.position.clone().sub(rival.mesh.position),distance=relative.length();if(distance<850&&distance>12&&relative.normalize().dot(forward)>.65&&worldEntry(rival.mesh.position,c.mesh.position)>=1&&distance<best){selected=c;best=distance;}}
  if(!selected){rival.fireTimer=.22;continue;}
  rival.fireTimer=({cadet:1.8,ace:1.35,veteran:1})[profile.difficulty]+Math.random()*.45;
  const aim=selected.mesh.position.clone().addScaledVector(Z.clone().applyQuaternion(selected.mesh.quaternion),selected.speed*best/650*.65).sub(rival.mesh.position).normalize(),origin=rival.mesh.position.clone().addScaledVector(forward,12);
  createBullet(origin,aim,false,650,14);bullets[bullets.length-1].owner=rival;sound('enemy',origin);
 }
}
const setText=(id,value)=>{const el=$(id);value=String(value);if(el.textContent!==value)el.textContent=value;};
function updateSlimHUD(){
 const city=profile.world==='lagos',racing=race.active,free=state.activity==='endless',r=racing?race.status():null;
 setText('slim-mode',racing?titleCase(race.track.name):free?'Endless space':city?'Lagos combat':'Belt combat');
 setText('slim-a-label',racing?'Position':free?'Rocks':'Wave');setText('slim-a',racing?`${r.position}/${online.active?online.state.players.length:4}`:free?asteroidField.destroyed:`${Math.min(state.wave,4)}/4`);
 setText('slim-b-label',racing?'Lap':'Kills');setText('slim-b',racing?`${r.lap}/3`:state.kills);
 setText('slim-c-label',racing?'Gate':free?'Distance':'Score');setText('slim-c',racing?`${r.nextGate+1}/8`:free?`${(endless.distance/1000).toFixed(1)} km`:state.score);
 setText('slim-clock',racing?raceTime(r.totalTime):formatTime(state.time));
 for(const bar of ['hull','shield','boost']){$(`slim-${bar}`).style.width=`${bar==='hull'?state.hull/AIRCRAFT[profile.fighter].hull*100:Math.min(100,state[bar])}%`;setText(`slim-${bar}-text`,Math.round(state[bar]));}
 const knots=isFighter();setText('slim-speed',Math.round(state.speed*(knots?KNOTS:1)));
 setText('slim-flight-state',state.respawn>0?`back in ${Math.ceil(state.respawn)} s`:state.invulnerable>0?'shielded':knots?'knots':'m/s');
 setText('slim-weapon-name',WEAPONS[profile.weapon].name);setText('slim-ammo',state.reload>0?state.reload.toFixed(1):state.ammo);setText('slim-ammo-label',state.reload>0?'s to reload':'cells');setText('slim-missiles',state.missiles??8);setText('slim-rockets',state.rockets??24);
 setText('place-name',city?titleCase(lagos.districtAt(player.position)):free?'Deep space':'Shattered Belt');setText('place-altitude',city?knots?`${Math.round(player.position.y*FEET).toLocaleString('en-US')} ft`:`${Math.round(player.position.y)} m up`:'');
 const emp=state.pulseCooldown||0;setText('emp-countdown',emp>0?`${emp.toFixed(1)}s`:'READY');$('emp-status').classList.toggle('recharging',emp>0);$('emp-meter').style.width=`${Math.max(0,1-emp/14)*100}%`;$('emp-status').classList.toggle('safe',!!state.weaponsLocked);
 const lock=targeting.status(player);setText('slim-lock',state.weaponsLocked?'Weapons safe':state.beamCharging?`Beam ${Math.round(state.beamCharge*100)}%`:lock.locked?'Locked: press F':lock.target?`Locking ${Math.round(lock.progress*100)}%`:'Right click: beam');$('slim-lock').classList.toggle('locked',lock.locked);updateThreatHUD();
 if(online.active)setText('slim-mode',`Room ${online.state.code} · ${online.ping} ms`);
}
function showModernHelp(){
 helpOrigin=state.mode;if(state.mode==='playing')state.mode='paused';flightAudio.quietEngines();
 const racing=profile.activity==='race',free=profile.activity==='endless';
 setModal(`<button class="icon-button close-modal" id="close-help" aria-label="Close controls"><i data-lucide="x"></i></button><div class="eyebrow">${racing?'Air race':free?'Endless space':'Combat'}</div><h1>${isFighter()?'Fly it like a fighter.':'Point. Fly. Fire.'}</h1><p>${isFighter()?'The mouse is your stick. Pull it back (down) to raise the nose, push it forward to lower it, and move it left or right to roll. To turn, roll into a bank and pull. Centre the mouse and the jet holds the attitude you left it in. Climbing and hard turns cost speed; diving gives it back. If you are about to hit the ground, the jet pulls up by itself.':profile.controls==='pointer'?'Point the mouse where you want to go and the jet follows. Bring it back to the centre to fly level.':profile.controls==='banked'?'Move the mouse left/right to bank into a coordinated turn; up/down raises or lowers the nose. Center the mouse to roll out smoothly. The jet has momentum—its flight path follows its nose gradually. Steep banks and climbs cost speed.':'Your selected keyboard or legacy mouse flight remains available.'} Keep an enemy ahead of you until you hear the double tone, then press F. Fly through pickups: green repairs, gold rearms, blue restores shields, purple is a new gun.</p><div class="control-grid">${isFighter()?'<div><kbd>MOUSE</kbd><span>Stick: roll and pitch</span></div><div><kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd><span>Stick on the keyboard</span></div><div><kbd>W</kbd><kbd>S</kbd><span>Throttle up / down</span></div><div><kbd>A</kbd><kbd>D</kbd><span>Rudder left / right</span></div><div><kbd>PAD</kbd><span>Joystick or gamepad works too</span></div>':'<div><kbd>MOUSE</kbd><span>Point to steer; centre to level</span></div><div><kbd>WASD</kbd><span>Turn / climb / dive backup</span></div>'}<div><kbd>SHIFT</kbd><span>Afterburner</span></div><div><kbd>+</kbd><kbd>−</kbd><span>Cruise speed</span></div><div><kbd>LMB</kbd><kbd>SPACE</kbd><span>Fire primary</span></div><div><kbd>RMB</kbd><span>Hold / release charged beam</span></div><div><kbd>C</kbd><kbd>F</kbd><span>Cycle target / guided missile</span></div><div><kbd>G</kbd><kbd>X</kbd><span>Rocket / cycle primary</span></div><div><kbd>${racing?'T':'R'}</kbd><span>Reload primary cells</span></div><div><kbd>${racing?'R':'E'}</kbd><span>${racing?'Recover to gate · +3 s':'Defensive pulse'}</span></div><div><kbd>Q</kbd><span>Chaff · break missile lock · 8s cooldown</span></div><div><kbd>TAB</kbd><kbd>ESC</kbd><span>Map / menu; online matches stay live</span></div><div><kbd>Z</kbd><span>Hold for precision steering / aiming</span></div><div><kbd>B</kbd><span>Cockpit / external camera</span></div><div><kbd>V</kbd><span>Hold to look behind</span></div><div><kbd>N</kbd><span>Map north-up / heading-up; click to mark</span></div><div><kbd>MMB</kbd><span>Orbit camera; wheel zooms</span></div></div><p style="font-size:11px">${racing?'Three laps, eight ordered gold gates, three armed rivals. Weapons unlock at green. Damage persists and reduces aircraft performance. All destroyed racers respawn after four seconds, before their next required gate, with progress intact and a short spawn shield. R repositions you but does not repair hull damage. T reloads cells. Rival wrecks drop repair/rearm supplies.':'In space, all asteroids can be shot apart with primaries, rockets, missiles or the beam. Destroyed rocks break into debris.'} ${free?'The asteroid field recycles around you with a fixed object budget. Hostiles and supplies keep returning; there is no final wave or world boundary. Destruction triggers a four-second respawn, not game over. Supplies repair hull as well as rearming weapons.':''}</p><button class="primary-button" id="help-done"><span>Keep flying</span><i data-lucide="arrow-right"></i></button>`);
 const close=()=>{if(helpOrigin==='playing')resume();else if(helpOrigin==='paused'){state.mode='playing';showPause();}else if(helpOrigin==='race-finished')finishRace(race.result);else $('overlay').classList.add('hidden');};$('close-help').onclick=close;$('help-done').onclick=close;
}

function tickSystems(dt){
  state.time+=dt;$('ui').classList.toggle('flight-clear',state.time>=5&&!state.showBriefing);state.fireCooldown=Math.max(0,state.fireCooldown-dt);state.pulseCooldown=Math.max(0,state.pulseCooldown-dt);
  if(state.reload>0){state.reload-=dt;if(state.reload<=0){state.ammo=Math.min(360,state.ammo+150);notify('CANNONS ONLINE','+150 AMMO RECOVERED',1.5);sound('pickup');}}
}

// Advance racing in small physics steps so low frame rates do not slow the
// countdown, timer or rivals relative to the player. Long tab stalls are capped.
function advanceRaceFrame(seconds){
 let remaining=Math.min(Math.max(0,seconds),2);
 while(remaining>1e-7&&state.mode==='playing'){
  const step=Math.min(1/60,remaining);tickSystems(step);
  tickRespawn(step);state.weaponsLocked=state.respawn>0||race.active&&race.phase!=='racing';chargedBeam.update(step,state);
  if(state.respawn<=0&&(!race.active||race.phase==='racing'))updateFlight(step,step);
  if(race.active){race.update(step);if(race.phase==='racing'){updateRaceCombat(step);updateBullets(step);updatePickups(step);}}else{updateEndless(step);updateEnemies(step);updateBullets(step);updatePickups(step);}
  enemySeeker.update(step,combatContacts(),state);asteroidField.update(step,player.position,state.activity==='endless');updateCamera(step);remaining-=step;
 }
}
let lastRaceHUD=0;
const steadyFrames=new SteadyFrames();let last=performance.now();let adaptiveResolution=Math.min(devicePixelRatio,visualDirector.pixelRatioCap());
function animate(now){requestAnimationFrame(animate);const rawDt=(now-last)/1000;const dt=Math.min(rawDt,.08);last=now;frame++;fps=lerp(fps,1/Math.max(.001,rawDt),.12);
 stick.poll(mouse,state.mode==='playing');
 if(online.active){onlineFrame(dt);if(notificationTimer>0){notificationTimer-=dt;if(notificationTimer<=0)$('notification').classList.remove('visible');}}
 else if(state.mode==='playing'){
  if(race.active||state.activity==='endless')advanceRaceFrame(rawDt);
  else{
   tickSystems(dt);chargedBeam.update(dt,state);asteroidField.update(dt,player.position,false);
   if(state.intermission>0){state.intermission-=dt;if(state.intermission<=0){state.intermission=0;startWave();}}
   updateFlight(dt,Math.min(rawDt,.2));if(state.mode==='playing'){updateEnemies(dt);enemySeeker.update(dt,enemies,state);updateBullets(dt);updatePickups(dt);updateCamera(dt);}
   if(state.victoryPending>0){state.victoryPending-=dt;if(state.victoryPending<=0)endGame(true);}
  }
  if(notificationTimer>0){notificationTimer-=race.active?Math.min(rawDt,2):dt;if(notificationTimer<=0)$('notification').classList.remove('visible');}
 }
 if(state.mode==='menu'){if(profile.world==='space')player.position.y=Math.sin(now*.0007)*.3;updateCamera(dt,true);player.userData.jets.forEach((jet,i)=>jet.scale.y=.8+Math.sin(now*.01+i)*.08);}
 if(!['paused','map'].includes(state.mode)){fighterFX.update(dt,state,velocity);combatVFX.update(dt,profile.world==='lagos');updateParticles(dt);state.flash=Math.max(0,state.flash-dt*1.8);state.hit=Math.max(0,state.hit-dt);}
 $('damage-flash').style.opacity=state.flash;$('hitmarker').style.opacity=state.hit>0?1:0;
 if(state.activity==='endless'&&state.mode!=='menu'){planet.position.copy(player.position).add(planetHome);atmosphere.position.copy(planet.position);planetRing.position.copy(planet.position);dust.position.copy(player.position);}
 if(profile.world==='lagos')lagos.update(now*.001,camera,state.mode==='menu'?null:player);
 chargedBeam.syncVisuals();
 sky.position.copy(camera.position);stars.position.copy(camera.position).multiplyScalar(.92);
 camera.updateMatrixWorld();plasmaVisuals.update(state.time);updateSteeringGuide();flightAudio.update(state,player,camera,online.active?[...online.actors.values()]:race.active?race.rivals:enemies,velocity);updateTags();if(race.active?now-lastRaceHUD>=100:frame%5===0){updateHUD();lastRaceHUD=now;}if(frame%30===0){$('fps').textContent=`${Math.min(144,Math.round(fps))} FPS`;if(frame>90&&!document.hidden&&state.mode==='playing'){adaptiveResolution=steadyFrames.update(fps,Math.min(devicePixelRatio,visualDirector.pixelRatioCap()),now,renderer.getPixelRatio());if(Math.abs(renderer.getPixelRatio()-adaptiveResolution)>.011)renderer.setPixelRatio(adaptiveResolution);}}
 for(const p of pickups)updatePickupVisual(p.mesh,camera,player);for(const p of online.supplies.values())updatePickupVisual(p.mesh,camera,player);
 visualDirector.update(dt,player.position,fps);const cap=visualDirector.pixelRatioCap();if(renderer.getPixelRatio()>cap){adaptiveResolution=Math.min(adaptiveResolution,cap);renderer.setPixelRatio(cap);}const exteriorVisible=player.visible;if(cockpit.active&&state.mode!=='menu')player.visible=false;visualDirector.render(dt);player.visible=exteriorVisible;
}
updateHangar();updateCamera(.016,true);updateHUD();renderer.compile(scene,camera);requestAnimationFrame(animate);
setTimeout(()=>{$('loading').style.opacity='0';setTimeout(()=>$('loading').remove(),700);},650);

// Read-only telemetry is handy for smoke tests without altering mission rules.
window.__deadlight={getState:()=>({cameraView:cockpit.active?'cockpit':'external',emp:{cooldown:state.pulseCooldown,ready:state.pulseCooldown<=0&&!state.weaponsLocked},visuals:visualDirector.status(),combatEffects:combatVFX.status(),asteroids:asteroidField.status(),endless:{active:state.activity==='endless',distance:endless.distance,respawns:endless.respawns,origin:endless.origin.toArray()},respawn:state.respawn||0,invulnerable:state.invulnerable||0,online:online.telemetry(),enemyThreat:online.active?online.threat():enemySeeker.status(),race:race.status(),profile:{...profile},world:{surfaces:Object.fromEntries(Object.entries(surfaceStats).map(([key,value])=>[key,value.materials])),name:profile.world,buildings:lagos.buildingCount,bridges:lagos.bridges.length,life:lagos.life.stats,water:{reflective:true,normalMapped:true}},targeting:targeting.status(player),ordnance:missiles.status(state),detail:{...lagos.detail},airframe:player.userData.airframe,beam:chargedBeam.status(state),aircraft:{...AIRCRAFT[profile.fighter]},mode:state.mode,wave:state.wave,kills:state.kills,enemies:enemies.length,ammo:state.ammo,hull:state.hull,shield:state.shield,speed:state.speed,time:state.time,pickups:pickups.length,projectiles:bullets.length,shotsFired:state.totalShots,weapon:{...PLASMA,...WEAPONS[profile.weapon],type:profile.weapon,ammoCost:WEAPONS[profile.weapon].cost,...(profile.weapon!=='plasma'?{directDamage:({rail:28,scatter:140,vulcan:20,lance:320})[profile.weapon],splashDamage:0,blastRadius:0}:{}),activeBolts:bullets.filter(b=>b.plasma).length,charge:state.reload>0?0:clamp(1-state.fireCooldown/WEAPONS[profile.weapon].cadence,0,1),lastBlast:state.lastBlast},position:player.position.toArray(),boss:!!state.boss,audio:flightAudio.status(),damage:fighterFX.status(),briefingHidden:$('ui').classList.contains('flight-clear'),flight:gentleFlight.status(),mapOpen,radar:tacticalRadar.status()}),renderer};

if(import.meta.env.DEV && new URLSearchParams(location.search).has('test')){
 window.__testFlight={fighterFlight,fighterHud,stick,cockpit,toggleCockpit,visualDirector,combatVFX,camera,scene,onlineBeams,online,enemySeeker,spaceRocks,updateEnemies,updatePickups,asteroidField,endless,bankedFlight,beginRespawn,tickRespawn,updateEndless,updateRaceCombat,startGame,advanceRaceFrame,race,finishRace,keys,missiles,targeting,arcadeFlight,mouseFlight,profile,updateHangar,lagos,chargedBeam,BEAM,worldEntry,returnMenu,updateCamera,state,player,enemies,pickups,bullets,damagePlayer,damageEnemy,createPickup,createBullet,startWave,pulse,reload,fighterFX,flightAudio,firePlayer,pointerFlight,updateLockAudio,get gentleFlight(){return gentleFlight;},updateFlight,mouse,drawRadar,toggleMap,createPlasma,detonatePlasma,updateBullets,rocks,PLASMA,
 step(seconds){for(let t=0;t<seconds;t+=1/60){const dt=1/60;if(race.active||state.activity==='endless'){const mode=state.mode;if(mode==='paused')state.mode='playing';advanceRaceFrame(dt);if(mode==='paused'&&state.mode==='playing')state.mode=mode;}else{tickSystems(dt);chargedBeam.update(dt,state);targeting.update(dt,player,enemies);missiles.update(dt,state);updateEnemies(dt);updateBullets(dt);updatePickups(dt);if(state.intermission>0){state.intermission-=dt;if(state.intermission<=0){state.intermission=0;startWave();}}}updateParticles(dt);fighterFX.update(dt,state,velocity);}updateHUD();},
 eliminateWave(){for(const e of [...enemies])damageEnemy(e,99999);this.step(.05);},
 placeTarget(){const e=enemies.find(e=>!e.dead);e.mesh.position.copy(player.position).addScaledVector(playerForward,120);e.mesh.quaternion.copy(player.quaternion);e.speed=0;e.fireTimer=999;return e;}
 };
}
