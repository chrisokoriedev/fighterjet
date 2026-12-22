import * as THREE from 'three';
import { sphereEntry } from './plasma-weapon.js';
// Fixed-capacity field: destruction and endless recycling never grow the scene.
export class DestructibleSpace {
 constructor(root,rocks,geometries,materials,callbacks){this.root=root;this.rocks=rocks;this.geometries=geometries;this.materials=materials;this.cb=callbacks;this.dummy=new THREE.Object3D();this.fragments=[];this.destroyed=0;this.clock=0;this.active=false;this.endless=false;for(const r of rocks){r.home=r.pos.clone();r.originalScale=r.scale?.clone()||r.mesh?.scale.clone();r.originalRotation=r.rot?.clone()||r.mesh?.rotation.clone();r.maxHp=Math.max(90,Math.round(r.r*8));r.hp=r.maxHp;r.active=true;r.respawn=0;}}
 sync(r){if(r.index!==undefined){this.dummy.position.copy(r.pos);this.dummy.rotation.copy(r.originalRotation);this.dummy.scale.copy(r.originalScale).multiplyScalar(r.active?1:0);this.dummy.updateMatrix();r.mesh.setMatrixAt(r.index,this.dummy.matrix);r.mesh.instanceMatrix.needsUpdate=true;r.mesh.frustumCulled=false;}else if(r.mesh){r.mesh.visible=r.active;r.mesh.position.copy(r.pos);}}
 reset(){for(const f of this.fragments)this.root.remove(f.mesh);this.fragments.length=0;for(const r of this.rocks){r.pos.copy(r.home);r.hp=r.maxHp;r.active=true;r.respawn=0;this.sync(r);}this.destroyed=0;this.clock=0;this.endless=false;}
 hit(a,b,padding=0){let t=Infinity,rock=null;for(const r of this.rocks){if(!r.active)continue;const hit=sphereEntry(a,b,r.pos,r.r*.83+padding);if(hit<t){t=hit;rock=r;}}return {t,rock};}
 damage(r,amount){if(!this.active||!r?.active||amount<=0)return false;r.hp-=amount;this.cb.emit(r.pos,0xb6b6a4,Math.min(10,Math.ceil(amount/20)),12,1.5);if(r.hp>0)return false;r.active=false;r.respawn=12+Math.random()*8;this.destroyed++;this.sync(r);this.cb.explode(r);
  this.fragment(r);return true;
 }
 fragment(r){
  for(let k=0;k<4&&this.fragments.length<72;k++){const mesh=new THREE.Mesh(this.geometries[k%3],this.materials[k%3]);mesh.position.copy(r.pos);mesh.scale.setScalar(r.r*(.13+Math.random()*.16));this.root.add(mesh);this.fragments.push({mesh,life:2.5+Math.random(),velocity:new THREE.Vector3(Math.random()-.5,Math.random()-.5,Math.random()-.5).normalize().multiplyScalar(20+Math.random()*28)});}
 }
 blast(pos,damage,radius){for(const r of this.rocks){if(!r.active)continue;const d=Math.max(0,r.pos.distanceTo(pos)-r.r);if(d<radius)this.damage(r,damage*(1-d/radius));}}
 beam(a,b,damage,width){const end=b.clone().addScaledVector(b.clone().sub(a).normalize(),2);const hit=this.hit(a,end,width);if(hit.t<=1)this.damage(hit.rock,damage);return hit;}
 scatter(r,player){const angle=Math.random()*Math.PI*2,vertical=(Math.random()-.5)*1900,distance=850+Math.random()*1350;r.pos.copy(player).add(new THREE.Vector3(Math.cos(angle)*distance,vertical,Math.sin(angle)*distance));r.hp=r.maxHp;r.active=true;r.respawn=0;this.sync(r);}
 update(dt,player,endless=false){if(!this.active)return;this.clock+=dt;this.endless=endless;
  for(const r of this.rocks){if(!r.active){r.respawn-=dt;if(r.respawn<=0){if(endless)this.scatter(r,player);else if(r.home.distanceTo(player)>450){r.pos.copy(r.home);r.hp=r.maxHp;r.active=true;this.sync(r);}}}else if(endless&&r.pos.distanceToSquared(player)>2700**2)this.scatter(r,player);}
  this.updateFragments(dt);
 }
 updateFragments(dt){
  for(let i=this.fragments.length-1;i>=0;i--){const f=this.fragments[i];f.life-=dt;f.mesh.position.addScaledVector(f.velocity,dt);f.mesh.rotation.x+=dt;f.mesh.rotation.z+=dt*.7;if(f.life<.5)f.mesh.scale.multiplyScalar(Math.exp(-dt*4));if(f.life<=0){this.root.remove(f.mesh);this.fragments.splice(i,1);}}
 }
 translate(offset){for(const r of this.rocks){r.pos.sub(offset);this.sync(r);}for(const f of this.fragments)f.mesh.position.sub(offset);}
 status(){return {active:this.active,endless:this.endless,destroyed:this.destroyed,alive:this.rocks.filter(r=>r.active).length,capacity:this.rocks.length,fragments:this.fragments.length};}
}
