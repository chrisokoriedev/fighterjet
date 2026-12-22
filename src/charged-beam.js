import * as THREE from 'three';
import { sphereEntry } from './plasma-weapon.js';
export const BEAM={chargeTime:2.2,minHold:.3,maxRange:1400,fullDamage:900,fullCost:20,cooldown:8};

export class ChargedBeam {
 constructor(scene,player,glowMap,callbacks){
  this.scene=scene;this.player=player;this.callbacks=callbacks;this.glowMap=glowMap;this.hold=0;this.shots=[];
  this.geometry=new THREE.CylinderGeometry(1,1,1,14);this.geometry.rotateX(Math.PI/2);this.throatGeometry=new THREE.CylinderGeometry(.09,1,1,14);this.throatGeometry.rotateX(Math.PI/2);
  this.chargeGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color:0x70d7ff,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false}));this.chargeGlow.position.set(0,0,0);(callbacks.muzzleAnchor||player).add(this.chargeGlow);
 }
 begin(state){
  if(state.weaponsLocked||state.respawn>0||state.mode!=='playing'||state.beamCooldown>0||state.reload>0)return false;
  if(state.ammo<BEAM.fullCost){this.callbacks.reload();this.callbacks.notify('BEAM CELLS LOW','RECHARGING · NEED 20 AMMO',2);return false;}
  state.beamCharging=true;state.beamCharge=0;this.hold=0;this.callbacks.networkBegin?.();return true;
 }
 cancel(state){state.beamCharging=false;state.beamCharge=0;this.hold=0;this.chargeGlow.material.opacity=0;}
 release(state){
  if(!state.beamCharging)return false;
  const hold=this.hold,charge=state.beamCharge;this.cancel(state);
  if(state.mode!=='playing'||hold<BEAM.minHold)return false;
  const cost=Math.ceil(8+12*charge);if(state.ammo<cost)return false;
  if(this.callbacks.networkRelease?.(charge))return true;
  const origin=this.callbacks.muzzle();
  const direction=this.callbacks.aim();const end=origin.clone().addScaledVector(direction,BEAM.maxRange),width=2+4*charge;
  const stop=this.callbacks.obstacle(origin,end,width),length=BEAM.maxRange*Math.min(1,stop),endpoint=origin.clone().addScaledVector(direction,length);
  const damage=Math.round(250+650*charge*charge);let hits=0;
  for(const enemy of this.callbacks.enemies()){
   if(enemy.dead)continue;const t=sphereEntry(origin,end,enemy.mesh.position,enemy.radius+width);
   if(t<=stop&&t<=1){const impact=origin.clone().lerp(end,t);this.callbacks.damage(enemy,damage,impact);hits++;}
  }
  this.callbacks.terrain?.(origin,endpoint,damage,width);
  state.ammo-=cost;state.beamCooldown=4+4*charge;state.shake=Math.max(state.shake,.15+.12*charge);
  state.lastBeam={charge,cost,damage,hits,length:Math.round(length),origin:origin.toArray()};
  this.callbacks.sound('beam');this.callbacks.emit(endpoint,0x8beaff,60,34,4);
  const group=new THREE.Group();group.position.copy(origin);group.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,-1),direction);
  const materials=[],layers=[];
  for(const [radius,color,opacity] of [[width,0x48cfff,.24],[width*.48,0x8ffff0,.75],[width*.18,0xf1ffff,1]]){
   const mat=new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,blending:THREE.AdditiveBlending});const mesh=new THREE.Mesh(this.geometry,mat);const throat=new THREE.Mesh(this.throatGeometry,mat);group.add(throat,mesh);layers.push({mesh,throat,radius});materials.push({mat,opacity});
  }
  let endSprite;for(const z of [0,-length]){const mat=new THREE.SpriteMaterial({map:this.glowMap,color:0x91e6ff,transparent:true,opacity:.95,blending:THREE.AdditiveBlending,depthWrite:false});const sprite=new THREE.Sprite(mat);sprite.position.z=z;sprite.scale.setScalar(z===0?3+charge*3:18+charge*18);group.add(sprite);if(z!==0)endSprite=sprite;materials.push({mat,opacity:.95});}
  this.scene.add(group);this.shots.push({group,materials,layers,endSprite,endpoint,life:0,max:.25+charge*.25});this.syncVisuals();return true;
 }
 syncVisuals(){
  for(const shot of this.shots){
   const origin=this.callbacks.muzzle(),direction=shot.endpoint.clone().sub(origin),length=direction.length();if(length<.01)continue;
   shot.group.position.copy(origin);shot.group.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,-1),direction.normalize());
   const throat=Math.min(30,length*.5);for(const {mesh,throat:t,radius} of shot.layers){t.scale.set(radius,radius,throat);t.position.z=-throat/2;mesh.scale.set(radius,radius,Math.max(.001,length-throat));mesh.position.z=-throat-(length-throat)/2;}
   shot.endSprite.position.z=-length;
  }
 }
 update(dt,state){
  if(state.mode==='playing'){
   state.beamCooldown=Math.max(0,(state.beamCooldown||0)-dt);
   if(state.beamCharging){this.hold=Math.min(BEAM.chargeTime,this.hold+dt);state.beamCharge=this.hold/BEAM.chargeTime;const q=state.beamCharge;this.chargeGlow.scale.setScalar(3+q*12);this.chargeGlow.material.opacity=.3+q*.6;}
  }
  if(['paused','map'].includes(state.mode))return;
  for(let i=this.shots.length-1;i>=0;i--){const s=this.shots[i];s.life+=dt;const fade=Math.max(0,1-s.life/s.max);s.materials.forEach(({mat,opacity})=>mat.opacity=opacity*fade);if(s.life>=s.max){this.scene.remove(s.group);s.materials.forEach(({mat})=>mat.dispose());this.shots.splice(i,1);}}
 }
 reset(state){this.cancel(state);state.beamCooldown=0;state.lastBeam=null;for(const s of this.shots){this.scene.remove(s.group);s.materials.forEach(({mat})=>mat.dispose());}this.shots.length=0;}
 status(state){return {charging:!!state.beamCharging,charge:state.beamCharge||0,cooldown:state.beamCooldown||0,lastShot:state.lastBeam,activeBeams:this.shots.length};}
}
