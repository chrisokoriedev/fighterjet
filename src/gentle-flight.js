import { Euler, MathUtils } from 'three';

// Horizon-stable mouse flight. Input is a turn rate, not a twitchy orientation jump.
export class GentleFlight {
  constructor(){this.euler=new Euler(0,0,0,'YXZ');this.reset();}
  reset(){this.yaw=0;this.pitch=0;this.bank=0;this.x=0;this.y=0;}
  response(value){
    const deadZone=.14;
    return Math.abs(value)<=deadZone?0:Math.sign(value)*Math.pow(MathUtils.clamp((Math.abs(value)-deadZone)/(1-deadZone),0,1),1.45);
  }
  update(player,mouse,keys,dt,turn=1){
    let x=this.response(mouse.orbit?0:mouse.x),y=this.response(mouse.orbit?0:mouse.y);
    if(keys.has('ArrowLeft')||keys.has('KeyA'))x=-.6;
    if(keys.has('ArrowRight')||keys.has('KeyD'))x=.6;
    if(keys.has('ArrowUp'))y=-.6;if(keys.has('ArrowDown'))y=.6;
    const smoothing=1-Math.exp(-dt*5);
    this.x=MathUtils.lerp(this.x,x,smoothing);this.y=MathUtils.lerp(this.y,y,smoothing);
    if(x===0&&Math.abs(this.x)<.008)this.x=0;
    if(y===0&&Math.abs(this.y)<.008)this.y=0;
    this.yaw-=this.x*.66*dt*turn;
    this.pitch=MathUtils.clamp(this.pitch-this.y*.51*dt*turn,-1.05,1.05);
    // Neutral mouse levels the nose gently; roll is always coordinated, never inverted.
    if(y===0)this.pitch=MathUtils.lerp(this.pitch,0,1-Math.exp(-dt*.7));
    this.bank=MathUtils.lerp(this.bank,-this.x*.3,1-Math.exp(-dt*3.5));
    this.euler.set(this.pitch,this.yaw,this.bank,'YXZ');player.quaternion.setFromEuler(this.euler);
  }
  status(){return {mode:'gentle-mouse',yaw:this.yaw,pitch:this.pitch,bank:this.bank,steerX:this.x,steerY:this.y,deadZone:.14,autoLevel:true};}
}
