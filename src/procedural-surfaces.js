import * as THREE from 'three';
// Deterministic, tileable data maps. No downloads, and non-colour data stays linear.
export function surfaceNoise(x,y){const a=Math.sin(x*127.1+y*311.7)*43758.5453;return a-Math.floor(a);}
export function surfaceMap(kind='stone',size=128){const data=new Uint8Array(size*size*4);for(let y=0;y<size;y++)for(let x=0;x<size;x++){const grain=surfaceNoise(x,y),u=x/size*Math.PI*2,v=y/size*Math.PI*2;let n=.5+(grain-.5)*.38+.12*Math.sin(u*11+Math.sin(v*3))+.09*Math.cos(v*17+u*5);if(kind==='metal')n=.55+(grain-.5)*.12+.09*Math.sin(v*47);if(kind==='concrete')n=.67+(grain-.5)*.19+.04*Math.sin(u*5)*Math.cos(v*7);const c=Math.round(THREE.MathUtils.clamp(n,0,1)*255),i=(y*size+x)*4;data[i]=data[i+1]=data[i+2]=c;data[i+3]=255;}const map=new THREE.DataTexture(data,size,size);map.wrapS=map.wrapT=THREE.RepeatWrapping;map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;return map;}
// World-space detail is independent of giant terrain UVs, avoiding stretched tiles.
export function terrainMaterial(){const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96});mat.onBeforeCompile=shader=>{shader.vertexShader='varying vec3 landscapePosition; varying vec3 landscapeNormal;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n landscapePosition=(modelMatrix*vec4(position,1.0)).xyz; landscapeNormal=normalize(mat3(modelMatrix)*normal);');shader.fragmentShader=`varying vec3 landscapePosition; varying vec3 landscapeNormal;
float groundHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float groundNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(groundHash(i),groundHash(i+vec2(1.,0.)),f.x),mix(groundHash(i+vec2(0.,1.)),groundHash(i+1.),f.x),f.y);}
`+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
vec2 gp=landscapePosition.xz;
float fine=groundNoise(gp*.24)*.55+groundNoise(gp*.071)*.45;
float stratum=.5+.5*sin(landscapePosition.y*.19+groundNoise(gp*.018)*5.);
float rockFace=smoothstep(.22,.65,1.-abs(normalize(landscapeNormal).y));
vec3 earth=mix(vec3(.18,.24,.105),vec3(.37,.39,.28),smoothstep(150.,520.,landscapePosition.y));
// Vertex colour contains the large-scale slope/altitude blend; this is microstructure only.
diffuseColor.rgb*=.75+fine*.47;
diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.88,.89,.84)*( .78+stratum*.35),rockFace*.55);
`);};mat.customProgramCacheKey=()=> 'deadlight-eroded-terrain-v1';return mat;}
export function upgradeSurfaces(root,kind='city'){const concrete=surfaceMap('concrete'),metal=surfaceMap('metal'),stone=surfaceMap('stone');const seen=new Set();root.traverse(o=>{if(!o.isMesh)return;for(const mat of (Array.isArray(o.material)?o.material:[o.material])){if(!mat?.isMeshStandardMaterial||seen.has(mat)||!o.geometry?.attributes.uv)continue;seen.add(mat);if(mat.vertexColors)continue;if(mat.metalness>.35){mat.roughnessMap=metal;mat.bumpMap=metal;mat.bumpScale=.025;}else{mat.roughnessMap=kind==='space'?stone:concrete;mat.bumpMap=kind==='space'?stone:concrete;mat.bumpScale=kind==='space'?.33:.07;}mat.needsUpdate=true;}});return {materials:seen.size,maps:[concrete,metal,stone]};}

// Continuous object-space stone avoids giant, stretched texture tiles on rocks.
export function enhanceRockMaterial(mat){mat.flatShading=false;mat.roughness=1;mat.roughnessMap=null;mat.metalness=0;mat.onBeforeCompile=shader=>{shader.vertexShader='varying vec3 rockLocal;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nrockLocal=position;');shader.fragmentShader=`varying vec3 rockLocal;
float mineralHash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float mineralNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(mineralHash(i),mineralHash(i+vec3(1,0,0)),f.x),mix(mineralHash(i+vec3(0,1,0)),mineralHash(i+vec3(1,1,0)),f.x),f.y),mix(mix(mineralHash(i+vec3(0,0,1)),mineralHash(i+vec3(1,0,1)),f.x),mix(mineralHash(i+vec3(0,1,1)),mineralHash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float crustHeight(vec3 p){return mineralNoise(p*8.)*.45+mineralNoise(p*23.)*.28+mineralNoise(p*71.)*.17+mineralNoise(p*170.)*.1;}
`+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
float crust=crustHeight(rockLocal);
float fracture=1.-smoothstep(.015,.065,abs(mineralNoise(rockLocal*12.)-.48));
float deposits=smoothstep(.57,.76,mineralNoise(rockLocal*4.+8.));
diffuseColor.rgb*=mix(.48,1.55,crust);
diffuseColor.rgb*=1.-fracture*.34;
diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.24,1.09,.85),deposits*.65);
`);shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
float relief=crustHeight(rockLocal);
normal=perturbNormalArb(-vViewPosition,normal,vec2(dFdx(relief),dFdy(relief))*.42,faceDirection);
`);};mat.customProgramCacheKey=()=> 'mineral-fractures-v2';mat.needsUpdate=true;}

export function paintedAlloyMap(){const c=document.createElement('canvas');c.width=c.height=1024;const x=c.getContext('2d');x.fillStyle='#c5cbc8';x.fillRect(0,0,1024,1024);let seed=9421;const r=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};for(let y=0;y<1024;y+=128)for(let col=0;col<1024;col+=256){x.fillStyle=`rgba(${r()>.5?'35,46,49':'255,255,250'},${.015+r()*.035})`;x.fillRect(col,y,256,128);x.strokeStyle='rgba(28,40,45,.24)';x.lineWidth=1.5;x.strokeRect(col+1,y+1,254,126);x.strokeStyle='rgba(245,250,244,.27)';x.strokeRect(col+3,y+3,250,122);for(let j=14;j<250;j+=22){x.fillStyle='#37484b5c';x.fillRect(col+j,y+7,2,2);x.fillRect(col+j,y+119,2,2);}x.fillStyle='#3b4c4d33';x.fillRect(col+205,y+25,26,2);x.fillRect(col+205,y+30,26,2);}for(let i=0;i<18000;i++){const a=r()*1024,b=r()*1024;x.fillStyle=r()>.5?'#ffffff0a':'#0e222309';x.fillRect(a,b,1+r()*2,1);}const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=8;return map;}
