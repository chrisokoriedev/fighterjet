import { Euler, MathUtils, Quaternion, Vector3 } from 'three';
// Fly-by-wire flight, the way a modern fighter is flown. The stick asks for roll rate and for G, the pedals for yaw.
// Let go and the jet keeps its attitude: you roll into a bank, pull to turn, and roll out again yourself.
const G=9.81,X=new Vector3(1,0,0),Y=new Vector3(0,1,0),clamp=MathUtils.clamp,damp=MathUtils.damp;
export const KNOTS=1.94384,FEET=3.28084;
export class FighterFlight {
 constructor(){this.euler=new Euler(0,0,0,'YXZ');this.step=new Quaternion();this.turn=new Quaternion();this.nose=new Vector3();this.ground=null;this.reset();}
 reset(){this.yaw=this.pitch=this.bank=0;this.x=this.y=this.rudder=0;this.rollRate=this.pitchRate=this.yawRate=0;this.gForce=1;this.aoa=0;this.turnRate=0;this.drag=0;this.precision=false;this.stalled=false;this.recovering=false;}
 response(v){const dead=.05,a=Math.abs(v);return a<dead?0:Math.sign(v)*Math.pow(clamp((a-dead)/(1-dead),0,1),1.45);}
 read(player){this.euler.setFromQuaternion(player.quaternion);this.yaw=this.euler.y;this.pitch=this.euler.x;this.bank=this.euler.z;}
 update(player,mouse,keys,dt,turn=1,speed=100,hull=100){
  let x=this.response(mouse.orbit?0:mouse.x),y=this.response(mouse.orbit?0:mouse.y),r=mouse.rudder||0;
  if(keys.has('ArrowLeft'))x=-1;if(keys.has('ArrowRight'))x=1;if(keys.has('ArrowUp'))y=-1;if(keys.has('ArrowDown'))y=1;
  if(keys.has('KeyA'))r=-1;if(keys.has('KeyD'))r=1;
  this.precision=keys.has('KeyZ');const fine=this.precision?.45:1;this.read(player);
  const limit=7.5*(.7+.3*clamp(hull/100,0,1)),authority=clamp((speed-14)/46,.25,1)*turn;
  this.recovering=this.collisionAhead(player,speed,limit,y);
  if(this.recovering){x=clamp(this.bank*2.2,-1,1);y=Math.cos(this.bank)>.35?1:0;r=0;}
  this.x=damp(this.x,x,9,dt);this.y=damp(this.y,y,8,dt);this.rudder=damp(this.rudder,r,6,dt);
  // Pull: up to about 7.5 G. Push: 3 G. The same G turns the nose faster when slow, so turns tighten as speed drops.
  const g=this.y>0?this.y*limit:this.y*3,rate=clamp(g*G/Math.max(speed,38),-.6,1.2)*fine;
  this.stalled=speed<34&&!this.recovering;
  this.pitchRate=damp(this.pitchRate,(rate-(this.stalled?.35*Math.cos(this.bank):0))*authority,7,dt);
  this.rollRate=damp(this.rollRate,this.x*3.1*fine*authority,8,dt);this.yawRate=damp(this.yawRate,this.rudder*.34*fine*authority,5,dt);
  (this.small??=new Euler()).set(this.pitchRate*dt,-this.yawRate*dt,-this.rollRate*dt,'XYZ');this.step.setFromEuler(this.small);
  const before=this.yaw;player.quaternion.multiply(this.step).normalize();this.read(player);
  this.turnRate=Math.atan2(Math.sin(this.yaw-before),Math.cos(this.yaw-before))/Math.max(dt,1e-4);
  const pull=this.pitchRate*speed/G+Math.cos(this.bank)*Math.cos(this.pitch);this.gForce=damp(this.gForce,pull,6,dt);
  this.aoa=damp(this.aoa,clamp(2+Math.max(0,this.gForce)*180/Math.max(speed,30),-4,26),5,dt);
 }
 // Automatic ground collision avoidance: if the pilot leaves it too late, roll upright and pull. Letting go hands control back.
 collisionAhead(player,speed,limit,y){
  if(!this.ground)return false;this.nose.set(0,0,-1).applyQuaternion(player.quaternion);const sink=-this.nose.y*speed,room=player.position.y-this.ground(player.position);
  if(this.recovering)return this.nose.y<.04&&room<260;
  if(sink<4)return false;const radius=speed/clamp(limit*G/Math.max(speed,38),.2,1.2),upright=Math.abs(this.bank)>.6?1.05:.55,need=1.15*radius*(1-Math.sqrt(Math.max(0,1-this.nose.y**2)))+sink*upright+18;
  return room<need&&!(y>.75&&Math.cos(this.bank)>.6&&room>need*.55);
 }
 // Speed comes from thrust against drag; climbing and hard turning cost it, diving gives it back.
 speedStep(speed,target,burner,dt){
  const thrust=clamp((target-speed)*(burner?1.1:.75),-26,burner?42:20),gravity=-G*.85*Math.sin(this.pitch),induced=-.42*Math.max(0,Math.abs(this.gForce)-1)**1.55*(this.precision?.7:1);
  return clamp(speed+(thrust+gravity+induced)*dt,26,230);
 }
 // Used by the area boundary, the floor and the ceiling, which must steer without snapping the attitude.
 steer(player,yaw,pitch=null,dt=1){player.quaternion.premultiply(this.turn.setFromAxisAngle(Y,yaw));if(pitch!==null){this.read(player);const target=this.turn.setFromEuler(this.euler.set(pitch,this.yaw,this.bank*.5,'YXZ'));player.quaternion.slerp(target,Math.min(1,dt));}this.read(player);}
 status(){return {mode:'fly-by-wire',precision:!!this.precision,yaw:this.yaw,pitch:this.pitch,bank:this.bank,rollRate:this.rollRate,pitchRate:this.pitchRate,yawRate:this.yawRate,turnRate:this.turnRate,gForce:this.gForce,aoa:this.aoa,steerX:this.x,steerY:this.y,rudder:this.rudder,stalled:this.stalled,recovering:this.recovering,deadZone:.05,autoLevel:false,mouseSteering:true,assisted:true};}
}
