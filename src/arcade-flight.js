import { Euler, MathUtils } from 'three';

// Stable keyboard flight: a turn rate, not roll-then-pull aircraft simulation.
export class ArcadeFlight {
 constructor(){this.euler=new Euler(0,0,0,'YXZ');this.reset();}
 reset(){this.yaw=0;this.pitch=0;this.bank=0;this.x=0;this.y=0;}
 update(player,mouse,keys,dt,turn=1){
  const x=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
  const y=Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp'));
  const response=1-Math.exp(-dt*12);
  this.x=MathUtils.lerp(this.x,x,response);this.y=MathUtils.lerp(this.y,y,response);
  // Releasing a turn stops yaw immediately; visual bank eases back independently.
  if(!x)this.x=0;if(!y)this.y=0;
  this.yaw-=this.x*1.55*dt*turn;
  this.pitch=MathUtils.clamp(this.pitch-this.y*.95*dt*turn,-.85,.85);
  if(!y)this.pitch=MathUtils.lerp(this.pitch,0,1-Math.exp(-dt*1.65));
  this.bank=MathUtils.lerp(this.bank,-x*.40,1-Math.exp(-dt*5));
  this.euler.set(this.pitch,this.yaw,this.bank,'YXZ');player.quaternion.setFromEuler(this.euler);
 }
 status(){return {mode:'keyboard-arcade',yaw:this.yaw,pitch:this.pitch,bank:this.bank,steerX:this.x,steerY:this.y,deadZone:0,autoLevel:true,mouseSteering:false};}
}
