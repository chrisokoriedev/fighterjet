import {Euler,MathUtils} from 'three';
// Arcade pursuit steering: cursor displacement requests nose rate directly.
// Banking follows the turn visually, rather than making the pilot manage lift.
export class PointerFlight {
 constructor(){this.euler=new Euler(0,0,0,'YXZ');this.reset();}
 reset(){this.yaw=0;this.pitch=0;this.bank=0;this.x=0;this.y=0;this.turnRate=0;this.pitchRate=0;this.gForce=1;this.drag=0;this.precision=false;}
 response(v){const dead=.045;return Math.abs(v)<dead?0:Math.sign(v)*Math.pow(MathUtils.clamp((Math.abs(v)-dead)/(1-dead),0,1),1.1);}
 update(player,mouse,keys,dt,turn=1,speed=100){let x=this.response(mouse.orbit?0:mouse.x),y=this.response(mouse.orbit?0:mouse.y);if(keys.has('KeyA')||keys.has('ArrowLeft'))x=-.8;if(keys.has('KeyD')||keys.has('ArrowRight'))x=.8;if(keys.has('KeyW')||keys.has('ArrowUp'))y=-.8;if(keys.has('KeyS')||keys.has('ArrowDown'))y=.8;this.precision=keys.has('KeyZ');const scale=this.precision?.45:1;this.x=MathUtils.damp(this.x,x,12,dt);this.y=MathUtils.damp(this.y,y,12,dt);this.turnRate=-this.x*1.12*turn*scale;this.yaw+=this.turnRate*dt;this.pitchRate=-this.y*.85*turn*scale;this.pitch=MathUtils.clamp(this.pitch+this.pitchRate*dt,-1.15,1.15);if(!y)this.pitch=MathUtils.damp(this.pitch,0,1.7,dt);this.bank=MathUtils.damp(this.bank,-this.x*.68*scale,7,dt);this.gForce=MathUtils.clamp(1+Math.abs(this.turnRate)*speed/65,1,5);this.euler.set(this.pitch,this.yaw,this.bank,'YXZ');player.quaternion.setFromEuler(this.euler);}
 status(){return {mode:'point-to-fly',yaw:this.yaw,pitch:this.pitch,bank:this.bank,steerX:this.x,steerY:this.y,turnRate:this.turnRate,gForce:this.gForce,precision:this.precision,deadZone:.045,autoLevel:true,mouseSteering:true,assisted:true};}
}
