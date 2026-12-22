import * as THREE from 'three';
import { sphereEntry } from './plasma-weapon.js';

export const ORDNANCE={guided:{capacity:8,cooldown:1.1,speed:350,life:7,damage:360,splash:85,radius:38,turn:3.4},rocket:{capacity:24,cooldown:.22,speed:530,life:3.1,damage:110,splash:55,radius:24,turn:0}};
const FORWARD=new THREE.Vector3(0,0,-1);

export function makeMissileModel(small=false){
 const group=new THREE.Group(),body=new THREE.MeshStandardMaterial({color:0xd6d8d2,metalness:.35,roughness:.5}),dark=new THREE.MeshStandardMaterial({color:0x293239,roughness:.6}),tip=new THREE.MeshStandardMaterial({color:0x566b75,metalness:.5,roughness:.3});
 const cylinder=new THREE.Mesh(new THREE.CylinderGeometry(.16,.16,2.5,10),body);cylinder.rotation.x=Math.PI/2;group.add(cylinder);
 const nose=new THREE.Mesh(new THREE.ConeGeometry(.16,.65,10),tip);nose.rotation.x=-Math.PI/2;nose.position.z=-1.57;group.add(nose);
 for(let k=0;k<4;k++){const fin=new THREE.Mesh(new THREE.BoxGeometry(.65,.035,.8),dark);fin.position.z=.8;fin.rotation.z=k*Math.PI/2;group.add(fin);}
 const band=new THREE.Mesh(new THREE.CylinderGeometry(.165,.165,.14,10),dark);band.rotation.x=Math.PI/2;band.position.z=-.5;group.add(band);
 if(small)group.scale.setScalar(.65);return group;
}
export class MissileLauncher {
 constructor(scene,player,callbacks){
  this.scene=scene;this.player=player;this.cb=callbacks;this.shots=[];this.side=0;
  this.templates={guided:makeMissileModel(),rocket:makeMissileModel(true)};
  this.mounted=[];
  for(const anchor of player.userData.missileAnchors){const model=this.templates.guided.clone(true);model.position.z=-.4;anchor.add(model);this.mounted.push(model);}
  this.trailMaterial=new THREE.LineBasicMaterial({color:0xc5d7dc,transparent:true,opacity:.40,depthWrite:false});
 }
 reset(state){for(const shot of this.shots){this.scene.remove(shot.mesh,shot.trail);shot.trail.geometry.dispose();shot.flame.geometry.dispose();shot.flame.material.dispose();}this.shots.length=0;state.missiles=8;state.rockets=24;state.missileCooldown=state.rocketCooldown=0;state.missilesFired=state.rocketsFired=0;state.lastOrdnance=null;this.mounted.forEach(m=>m.visible=true);}
 fire(kind,state,targeting){
  if(state.weaponsLocked||state.respawn>0||state.mode!=='playing'||state.beamCharging||state[`${kind==='guided'?'missile':'rocket'}Cooldown`]>0)return false;
  const key=kind==='guided'?'missiles':'rockets',cfg=ORDNANCE[kind];
  if(state[key]<=0){this.cb.notify('ORDNANCE EMPTY','COLLECT SUPPLY CORES TO REARM',2);return false;}
  if(kind==='guided'&&(!targeting.locked||!targeting.target||targeting.blocked)){this.cb.notify('SEEKER NEEDS A LOCK','POINT AT ENEMY · WAIT FOR GREEN · F TO LAUNCH',2.5);return false;}
  if(this.cb.network?.(kind)){state[key]--;state[`${kind==='guided'?'missile':'rocket'}Cooldown`]=cfg.cooldown;this.cb.sound(kind==='guided'?'missile':'rocket');return true;}
  const side=this.side++%2,anchor=this.player.userData.missileAnchors[side];anchor.updateWorldMatrix(true,false);
  const origin=anchor.getWorldPosition(new THREE.Vector3()),direction=FORWARD.clone().applyQuaternion(this.player.quaternion),mesh=this.templates[kind].clone(true);mesh.position.copy(origin);mesh.quaternion.copy(this.player.quaternion);this.scene.add(mesh);
  const flame=new THREE.Mesh(new THREE.ConeGeometry(.18,2.8,8),new THREE.MeshBasicMaterial({color:0xffbd79,transparent:true,opacity:.85,blending:THREE.AdditiveBlending,depthWrite:false}));flame.rotation.x=Math.PI/2;flame.position.z=2.3;mesh.add(flame);
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(24*3),3));const trail=new THREE.Line(geometry,this.trailMaterial);trail.frustumCulled=false;this.scene.add(trail);
  this.shots.push({kind,mesh,trail,flame,previous:origin.clone(),direction,target:kind==='guided'?targeting.target:null,life:0,speed:120,history:[origin.clone()],smoke:0});
  state[key]--;state[`${kind==='guided'?'missile':'rocket'}Cooldown`]=cfg.cooldown;state[`${key}Fired`]++;this.mounted[side].visible=false;
  state.lastOrdnance={kind,origin:origin.toArray(),hit:false};this.cb.sound(kind==='guided'?'missile':'rocket');return true;
 }
 update(dt,state){
  state.missileCooldown=Math.max(0,(state.missileCooldown||0)-dt);state.rocketCooldown=Math.max(0,(state.rocketCooldown||0)-dt);
  this.mounted.forEach(m=>m.visible=state.missiles>0&&state.missileCooldown<.35);
  for(let i=this.shots.length-1;i>=0;i--){
   const shot=this.shots[i],cfg=ORDNANCE[shot.kind];shot.life+=dt;shot.previous.copy(shot.mesh.position);
   if(shot.target&&!shot.target.dead){
    const dist=shot.mesh.position.distanceTo(shot.target.mesh.position),lead=FORWARD.clone().applyQuaternion(shot.target.mesh.quaternion).multiplyScalar(shot.target.speed||0);
    const desired=shot.target.mesh.position.clone().addScaledVector(lead,Math.min(1.2,dist/cfg.speed)*.6).sub(shot.mesh.position).normalize();
    const current=new THREE.Quaternion().setFromUnitVectors(FORWARD,shot.direction),goal=new THREE.Quaternion().setFromUnitVectors(FORWARD,desired);current.rotateTowards(goal,cfg.turn*dt);shot.direction.copy(FORWARD).applyQuaternion(current);shot.mesh.quaternion.copy(current);
   }
   shot.speed=THREE.MathUtils.damp(shot.speed,cfg.speed,3.5,dt);shot.mesh.position.addScaledVector(shot.direction,shot.speed*dt);
   let first=this.cb.obstacle(shot.previous,shot.mesh.position,.35),target=null;
   for(const e of this.cb.enemies()){if(e.dead)continue;const t=sphereEntry(shot.previous,shot.mesh.position,e.mesh.position,e.radius+1.8);if(t<first){first=t;target=e;}}
   let impact=false;
   if(first<=1){shot.mesh.position.lerpVectors(shot.previous,shot.mesh.position,first);this.explode(shot,cfg,target,state);impact=true;}
   if(impact||shot.life>cfg.life){this.scene.remove(shot.mesh,shot.trail);shot.flame.geometry.dispose();shot.flame.material.dispose();shot.trail.geometry.dispose();this.shots.splice(i,1);continue;}
   shot.history.unshift(shot.mesh.position.clone());if(shot.history.length>24)shot.history.pop();const p=shot.trail.geometry.attributes.position;
   for(let k=0;k<24;k++){const point=shot.history[Math.min(k,shot.history.length-1)];p.setXYZ(k,point.x,point.y,point.z);}p.needsUpdate=true;
   shot.smoke-=dt;if(shot.smoke<=0){shot.smoke=.06;this.cb.emit(shot.mesh.position,0xb8c8cf,2,2,1.3);}
  }
 }
 explode(shot,cfg,direct,state){
  const pos=shot.mesh.position,hits=[];
  for(const e of this.cb.enemies()){
   if(e.dead)continue;const distance=Math.max(0,e.mesh.position.distanceTo(pos)-e.radius),isDirect=e===direct;
   if(!isDirect&&(distance>=cfg.radius||this.cb.obstacle(pos,e.mesh.position)<1))continue;
   const damage=isDirect?cfg.damage+cfg.splash:Math.round(cfg.splash*(1-distance/cfg.radius));this.cb.damage(e,damage,pos);hits.push({direct:isDirect,damage});
  }
  this.cb.terrain?.(pos,cfg.damage+cfg.splash,cfg.radius);
  state.lastOrdnance={kind:shot.kind,position:pos.toArray(),hit:hits.length>0,hits};state.shake=Math.max(state.shake,.2);
  this.cb.emit(pos,0xffb561,85,42,4);this.cb.ring(pos,0xffc17d,3,110);this.cb.sound('missile-impact',pos);
 }
 status(state){return {missiles:state.missiles,rockets:state.rockets,active:this.shots.length,missilesFired:state.missilesFired,rocketsFired:state.rocketsFired,lastImpact:state.lastOrdnance};}
}
