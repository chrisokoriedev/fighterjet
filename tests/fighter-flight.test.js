import test from 'node:test';import assert from 'node:assert/strict';
import {Object3D,Vector3} from 'three';import {FighterFlight} from '../src/fighter-flight.js';
const still={x:0,y:0},none=new Set(),DT=1/60;
function fly(seconds,{mouse=still,keys=none,jet=new Object3D(),flight=new FighterFlight(),speed=80,target=80,burner=false,ground=null,each=()=>{}}={}){flight.ground=ground;for(let t=0;t<seconds;t+=DT){flight.update(jet,mouse,keys,DT,1,speed,100);speed=flight.speedStep(speed,target,burner,DT);jet.position.addScaledVector(new Vector3(0,0,-1).applyQuaternion(jet.quaternion),speed*DT);each(flight,jet,speed);}return {flight,jet,speed};}
test('stick back raises the nose, stick right rolls right, pedals yaw',()=>{
 assert.ok(fly(.5,{mouse:{x:0,y:.8}}).flight.pitch>.15);assert.ok(fly(.5,{mouse:{x:0,y:-.8}}).flight.pitch<-.05);
 const roll=fly(.4,{mouse:{x:.9,y:0}}).flight;assert.ok(roll.bank<-.4);assert.ok(Math.abs(roll.yaw)<.05,'rolling alone does not turn the jet');
 assert.ok(fly(1,{keys:new Set(['KeyD'])}).flight.yaw<-.15);assert.ok(fly(1,{keys:new Set(['KeyA'])}).flight.yaw>.15);
});
test('attitude is held when the stick is centred: no automatic levelling',()=>{
 const run=fly(.35,{mouse:{x:.8,y:0}}),flight=run.flight;fly(.5,{flight,jet:run.jet});const bank=flight.bank;fly(3,{flight,jet:run.jet});assert.ok(Math.abs(bank)>.3);assert.ok(Math.abs(flight.bank-bank)<.02);
});
test('bank and pull turns; a full pull flies a complete loop',()=>{
 const jet=new Object3D();jet.rotation.set(0,0,-1.2);let turned=0;fly(3,{jet,mouse:{x:0,y:.8},each:f=>{turned+=f.turnRate*DT;}});assert.ok(turned<-.6,`right turn, got ${turned}`);
 let up=0,inverted=false;fly(16,{mouse:{x:0,y:1},speed:110,target:150,burner:true,each:(f,j)=>{const top=new Vector3(0,1,0).applyQuaternion(j.quaternion).y;if(top<-.9)inverted=true;if(inverted&&top>.95)up=1;}});assert.ok(inverted&&up);
});
test('energy: climbing and hard turns cost speed, diving returns it, G stays within limits',()=>{
 const climb=new Object3D();climb.rotation.x=1;const dive=new Object3D();dive.rotation.x=-.8;const level=fly(3).speed;assert.ok(fly(3,{jet:climb}).speed<level-6);assert.ok(fly(3,{jet:dive}).speed>level+4);
 let most=0;const turn=new Object3D();turn.rotation.z=-1.3;const after=fly(4,{jet:turn,mouse:{x:0,y:1},each:f=>most=Math.max(most,f.gForce)}).speed;assert.ok(after<level-8);assert.ok(most>4&&most<9.5,`peak G ${most}`);
});
test('automatic pull-up saves an unattended dive, upright or inverted, and leaves normal low flight alone',()=>{
 for(const [pitch,bank,speed] of [[-.5,0,80],[-1.1,0,110],[-.7,2.6,100],[-1.4,.4,150]]){const jet=new Object3D();jet.position.y=430;jet.rotation.order='YXZ';jet.rotation.set(pitch,0,bank);let lowest=1e9,used=false;fly(14,{jet,speed,target:speed,ground:()=>17,each:(f,j)=>{lowest=Math.min(lowest,j.position.y);used||=f.recovering;}});assert.ok(used&&lowest>17,`pitch ${pitch} bank ${bank}: lowest ${lowest.toFixed(0)}`);}
 const low=new Object3D();low.position.y=45;let touched=false;fly(6,{jet:low,ground:()=>17,each:f=>{touched||=f.recovering;}});assert.equal(touched,false);
});
