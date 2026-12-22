import * as THREE from 'three';
import { sphereEntry } from './plasma-weapon.js';
const FORWARD=new THREE.Vector3(0,0,-1);
export class EnemySeeker {
 constructor(scene,player,cb){this.scene=scene;this.player=player;this.cb=cb;this.contacts=new Map();this.missiles=[];this.time=0;this.chaff=0;this.cooldown=0;this.warning=0;}
 reset(){for(const m of this.missiles)this.scene.remove(m.mesh);this.missiles.length=0;this.contacts.clear();this.time=this.chaff=this.cooldown=this.warning=0;}
 countermeasure(){if(this.cooldown>0)return false;this.cooldown=8;this.chaff=2.3;for(const c of this.contacts.values()){c.progress=0;c.locked=false;}for(const m of this.missiles)m.decoy=true;this.cb.emit(this.player.position,0xe0f1ff,35,35,2.5);this.cb.sound('shield');return true;}
 update(dt,enemies,state){this.time+=dt;this.chaff=Math.max(0,this.chaff-dt);this.cooldown=Math.max(0,this.cooldown-dt);this.warning-=dt;const live=enemies.filter(e=>!e.dead&&!e.runner?.finished);for(const e of this.contacts.keys())if(!live.includes(e))this.contacts.delete(e);
 for(const e of live){let c=this.contacts.get(e);if(!c){c={progress:0,locked:false,next:3+Math.random()*3};this.contacts.set(e,c);}c.next-=dt;const relative=this.player.position.clone().sub(e.mesh.position),range=relative.length(),nose=FORWARD.clone().applyQuaternion(e.mesh.quaternion);const valid=!state.weaponsLocked&&state.respawn<=0&&state.invulnerable<=0&&!this.chaff&&range<1350&&range>35&&relative.normalize().dot(nose)>.58&&this.cb.obstacle(e.mesh.position,this.player.position)>=1;
 c.progress=THREE.MathUtils.clamp(c.progress+(valid?dt/1.4:-dt*2.7),0,1);c.locked=c.progress>=1;if(c.progress>.1&&this.warning<=0){this.cb.sound('warning');this.warning=2.2;}
 if(c.locked&&c.next<=0&&this.missiles.length<10){c.next=8+Math.random()*3;const mesh=this.cb.model();mesh.position.copy(e.mesh.position).addScaledVector(nose,13);mesh.quaternion.copy(e.mesh.quaternion);this.scene.add(mesh);this.missiles.push({mesh,previous:mesh.position.clone(),direction:nose,life:0,decoy:false});this.cb.sound('missile',mesh.position);}
 }
 for(let i=this.missiles.length-1;i>=0;i--){const m=this.missiles[i];m.life+=dt;m.previous.copy(m.mesh.position);if(!m.decoy&&state.respawn<=0){const desired=this.player.position.clone().addScaledVector(FORWARD.clone().applyQuaternion(this.player.quaternion),state.speed*.35).sub(m.mesh.position).normalize(),q=new THREE.Quaternion().setFromUnitVectors(FORWARD,m.direction);q.rotateTowards(new THREE.Quaternion().setFromUnitVectors(FORWARD,desired),1.9*dt);m.direction.copy(FORWARD).applyQuaternion(q);m.mesh.quaternion.copy(q);}m.mesh.position.addScaledVector(m.direction,Math.min(290,140+m.life*100)*dt);m.trail=(m.trail||0)-dt;if(m.trail<=0){m.trail=.08;this.cb.emit(m.mesh.position,0xffad76,2,3,1.8);}
 const terrain=this.cb.obstacle(m.previous,m.mesh.position,.5),hit=state.respawn<=0?sphereEntry(m.previous,m.mesh.position,this.player.position,6):Infinity;if(Math.min(terrain,hit)<=1||m.life>7){if(hit<=terrain&&hit<=1)this.cb.damage(48,m.mesh.position);if(Math.min(terrain,hit)<=1){this.cb.emit(m.mesh.position,0xffbe86,45,28,4);this.cb.sound('missile-impact',m.mesh.position);}this.scene.remove(m.mesh);this.missiles.splice(i,1);}
 }
 }
 status(){return {acquiring:[...this.contacts.values()].filter(c=>c.progress>0&&!c.locked).length,locked:[...this.contacts.values()].filter(c=>c.locked).length,incoming:this.missiles.filter(m=>!m.decoy).length,countermeasureCooldown:this.cooldown};}
}
