import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';

// Real-time reflective water (three.js Water) shaped by the true Lagos coastline.
// Land is skipped using the alpha channel of the ground images: 0 = water, above .25 = land.
export function createCoastalWater(ground,sunDirection,half,farHalf){
 const normals=new THREE.TextureLoader().load(`${import.meta.env?.BASE_URL??'/'}textures/waternormals.jpg`);normals.wrapS=normals.wrapT=THREE.RepeatWrapping;normals.anisotropy=4;
 const water=new Water(new THREE.PlaneGeometry(farHalf*2,farHalf*2,24,24),{textureWidth:512,textureHeight:512,waterNormals:normals,sunDirection:sunDirection.clone(),sunColor:0xfff0d2,waterColor:0x0b5c6b,distortionScale:3.4,fog:true});
 water.name='Lagos lagoon, harbour and Atlantic';water.rotation.x=-Math.PI/2;water.position.y=0;water.renderOrder=10;
 const m=water.material;m.depthTest=true;m.depthWrite=false;m.uniforms.size.value=2.2;
 Object.assign(m.uniforms,{tNear:{value:ground.near},tFar:{value:ground.far},tCore:{value:ground.core},uCore:ground.area});
 const swap=(a,b)=>{if(!m.fragmentShader.includes(a))console.warn('water shader changed:',a);m.fragmentShader=m.fragmentShader.replace(a,b);};
 swap('uniform float alpha;','uniform float alpha;\nuniform sampler2D tNear,tFar,tCore;uniform vec3 uCore;');
 swap('void main() {',`void main() {
  vec2 w=worldPosition.xz;float edge=max(abs(w.x),abs(w.y));bool close=edge<${(half-60).toFixed(1)};
  vec2 nearUv=w/${(half*2).toFixed(1)}+.5,farUv=w/${(farHalf*2).toFixed(1)}+.5;
  float solid=close?texture2D(tNear,nearUv).a:texture2D(tFar,farUv).a;
  vec2 inCore=abs(w-uCore.xy);if(max(inCore.x,inCore.y)<uCore.z-90.)solid=texture2D(tCore,(w-uCore.xy)/(uCore.z*2.)+.5).a;
  if(solid>.6)discard;
  // Averaged coastline a few dozen metres wide: pale shallows and a surf line.
  float shoal=close?textureLod(tNear,nearUv,4.).a*.6+textureLod(tNear,nearUv,5.5).a*.4:textureLod(tFar,farUv,2.).a;`);
 swap('float theta = max(','reflectionSample=min(reflectionSample,vec3(3.));\n float theta = max(');
 swap('float rf0 = 0.3;','float rf0 = 0.045;');
 swap('sunColor * diffuseLight * 0.3 + scatter','sunColor * diffuseLight * 0.05 + scatter * 1.7');
 swap('vec3 outgoingLight = albedo;',`float open=smoothstep(2600.,6200.,w.y);
  vec3 tint=mix(vec3(.05,.20,.19),vec3(.012,.14,.22),open);
  albedo=mix(albedo,albedo+tint,.55);
  float shallow=smoothstep(.03,.62,shoal);
  albedo=mix(albedo,vec3(.17,.42,.38)+albedo*.35,shallow*.62);
  float surge=sin(w.x*.05+w.y*.06-time*1.6)*.5+.5,lace=noise.x*.5+noise.y*.5;
  float surf=smoothstep(.30,.62,shoal)*smoothstep(-.12,.35,lace+surge*.35-.1)*(1.-smoothstep(1500.,4200.,distance));
  vec3 outgoingLight = mix(albedo,vec3(.86,.92,.88),surf*mix(.22,.62,open));`);
 // Mirror pass: only sky, big buildings and jets (layer 0). Reuse it for tiny camera movements.
 const reflect=water.onBeforeRender,lastPosition=new THREE.Vector3(Infinity,Infinity,Infinity),lastRotation=new THREE.Quaternion();let lastReflection=-Infinity;
 water.hideFromMirror=[];
 water.onBeforeRender=function(renderer,scene,camera,...rest){const now=performance.now();if(now-lastReflection<80&&lastPosition.distanceToSquared(camera.position)<9&&lastRotation.angleTo(camera.quaternion)<.025)return;
  const hidden=water.hideFromMirror.filter(o=>o.visible);for(const o of hidden)o.visible=false;reflect.call(this,renderer,scene,camera,...rest);for(const o of hidden)o.visible=true;lastPosition.copy(camera.position);lastRotation.copy(camera.quaternion);lastReflection=now;};
 water.userData.reflectionResolution=512;return water;
}
