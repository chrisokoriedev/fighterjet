import { Euler, MathUtils } from 'three';
// Assisted coordinated flight, not direct mouse yaw. A bank tilts lift into
// the turn; automatic rudder coordination and lift compensation keep it usable.
export class BankedFlight {
 constructor(){this.euler=new Euler(0,0,0,'YXZ');this.reset();}
 reset(){this.precision=false;this.yaw=0;this.pitch=0;this.bank=0;this.rollRate=0;this.pitchRate=0;this.x=0;this.y=0;this.gForce=1;this.turnRate=0;this.drag=0;}
 response(v){const d=.07;return Math.abs(v)<=d?0:Math.sign(v)*Math.pow(MathUtils.clamp((Math.abs(v)-d)/(1-d),0,1),1.25);}
 update(player,mouse,keys,dt,turn=1,speed=100,hull=100){
  let x=this.response(mouse.orbit?0:mouse.x),y=this.response(mouse.orbit?0:mouse.y);
  if(keys.has('KeyA')||keys.has('ArrowLeft'))x=-1;if(keys.has('KeyD')||keys.has('ArrowRight'))x=1;
  if(keys.has('KeyW')||keys.has('ArrowUp'))y=-1;if(keys.has('KeyS')||keys.has('ArrowDown'))y=1;
  this.x=MathUtils.damp(this.x,x,7,dt);this.y=MathUtils.damp(this.y,y,7,dt);
  this.precision=keys.has('KeyZ');const authority=turn*(.65+.35*MathUtils.clamp(hull/100,0,1)),desiredBank=-this.x*(this.precision?.60:1.22);
  const desiredRate=MathUtils.clamp((desiredBank-this.bank)*5,-2.2,2.2)*authority;
  this.rollRate=MathUtils.damp(this.rollRate,desiredRate,8,dt);this.bank=MathUtils.clamp(this.bank+this.rollRate*dt,-1.28,1.28);
  this.turnRate=24*Math.tan(this.bank)/Math.max(55,speed)*authority;
  this.yaw+=this.turnRate*dt;
  this.pitchRate=MathUtils.damp(this.pitchRate,-this.y*(this.precision?.48:.86)*authority,5,dt);this.pitch=MathUtils.clamp(this.pitch+this.pitchRate*dt,-1.12,1.12);
  if(!y)this.pitch=MathUtils.damp(this.pitch,0,.75,dt);
  this.gForce=MathUtils.clamp(1/Math.max(.3,Math.cos(this.bank))+Math.max(0,this.pitchRate)*speed/9.81,1,9);
  this.drag=.15*(Math.abs(this.bank)/1.22)**2+.09*Math.max(0,Math.sin(this.pitch));
  this.euler.set(this.pitch,this.yaw,this.bank,'YXZ');player.quaternion.setFromEuler(this.euler);
 }
 status(){return {mode:'mouse-banked',precision:!!this.precision,yaw:this.yaw,pitch:this.pitch,bank:this.bank,rollRate:this.rollRate,turnRate:this.turnRate,gForce:this.gForce,drag:this.drag,steerX:this.x,steerY:this.y,deadZone:.07,autoLevel:true,mouseSteering:true,coordinated:true,assisted:true};}
}
