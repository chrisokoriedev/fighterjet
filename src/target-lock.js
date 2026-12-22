import { Vector3, MathUtils } from 'three';
export const LOCK={range:1600,acquireDot:.5,retainDot:.10,seconds:.85};
export class TargetLock {
 constructor(obstacle,onLock=()=>{}){this.obstacle=obstacle;this.onLock=onLock;this.relative=new Vector3();this.forward=new Vector3();this.reset();}
 reset(){this.target=null;this.progress=0;this.locked=false;this.blocked=false;this.candidates=[];this.lostFor=0;}
 scan(player,enemies){
  this.forward.set(0,0,-1).applyQuaternion(player.quaternion);
  return enemies.filter(e=>!e.dead).map(e=>{this.relative.subVectors(e.mesh.position,player.position);const range=this.relative.length(),dot=range>0?this.relative.dot(this.forward)/range:1;return {e,range,dot};}).filter(c=>c.range<=LOCK.range&&c.dot>=LOCK.acquireDot).sort((a,b)=>(b.dot-b.range/6000)-(a.dot-a.range/6000));
 }
 cycle(player,enemies){
  const list=this.scan(player,enemies);if(!list.length){this.reset();return null;}
  const i=list.findIndex(c=>c.e===this.target);this.target=list[(i+1)%list.length].e;this.progress=0;this.locked=false;this.lostFor=0;return this.target;
 }
 update(dt,player,enemies){
  this.candidates=this.scan(player,enemies);
  if(this.target?.dead||!enemies.includes(this.target)){this.target=null;this.progress=0;this.locked=false;}
  if(!this.target){this.target=this.candidates.find(c=>this.obstacle(player.position,c.e.mesh.position)>=1)?.e||this.candidates[0]?.e||null;this.progress=0;this.locked=false;}
  if(!this.target){this.blocked=false;return;}
  this.relative.subVectors(this.target.mesh.position,player.position);const range=this.relative.length(),dot=range?this.relative.dot(this.forward)/range:1;
  this.blocked=this.obstacle(player.position,this.target.mesh.position)<1;
  const valid=range<=LOCK.range&&dot>=(this.locked?LOCK.retainDot:LOCK.acquireDot)&&!this.blocked;
  if(valid){this.lostFor=0;const was=this.locked;this.progress=Math.min(1,this.progress+dt/LOCK.seconds);this.locked=this.progress>=1;if(this.locked&&!was)this.onLock();}
  else{this.lostFor+=dt;this.progress=Math.max(0,this.progress-dt*2);this.locked=false;if(this.lostFor>.65){this.target=null;this.progress=0;this.lostFor=0;}}
 }
 aim(player,fallback,speed=480){
  if(!this.target||!this.locked)return fallback.clone();
  const e=this.target,distance=e.mesh.position.distanceTo(player.position),lead=new Vector3(0,0,-1).applyQuaternion(e.mesh.quaternion).multiplyScalar(e.speed||0);
  return e.mesh.position.clone().addScaledVector(lead,Math.min(1.8,distance/speed)*.7).sub(player.position).normalize();
 }
 status(player){return {target:!!this.target,boss:!!this.target?.isBoss,locked:this.locked,progress:+this.progress.toFixed(3),blocked:this.blocked,range:this.target?Math.round(this.target.mesh.position.distanceTo(player.position)):null,candidates:this.candidates.length};}
}
