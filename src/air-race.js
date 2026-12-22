import * as THREE from 'three';
import { createTrack, makeRunner, advanceRunner, addPenalty, rankRunners, raceTime, loadRaceBest, saveRaceBest } from './race-core.js';
const FORWARD=new THREE.Vector3(0,0,-1),UP=new THREE.Vector3(0,1,0);

export class AirRace {
 constructor(scene,player,callbacks){this.scene=scene;this.player=player;this.cb=callbacks;this.root=new THREE.Group();this.root.name='Air Race / circuit';scene.add(this.root);this.active=false;this.phase='idle';this.rivals=[];this.gateMeshes=[];this.previous=new THREE.Vector3();this.runner=makeRunner();}
 clear(){
  if(!this.online)for(const rival of this.rivals){this.cb.disposeJet(rival.mesh);rival.tag.remove();}this.rivals.length=0;
  const geometries=new Set(),materials=new Set();this.root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);});for(const g of geometries)g.dispose();for(const m of materials){m.map?.dispose();m.dispose();}this.root.clear();this.gateMeshes.length=0;this.active=false;this.online=false;this.phase='idle';this.root.visible=false;
 }
 start(profile){
  this.clear();this.online=!!profile.online;this.active=true;this.root.visible=true;this.profile={...profile};this.track=createTrack(profile.world);this.elapsed=0;this.countdown=3;this.phase='countdown';this.runner=makeRunner('YOU');this.playerDisabled=false;this.takedowns=0;this.lastCountdown=3;this.lastPenalty=-100;this.lastRecovery=-100;this.result=null;this.best=loadRaceBest(profile.world,profile.fighter,profile.difficulty);
  this.buildGates();this.gridPose();this.previous.copy(this.player.position);
  const colors=[0xe9bb7b,0x9ac7f1,0xd7a9e8],names=['APEX','VECTOR','NOVA'];
  for(let i=0;i<(this.online?0:3);i++){
   const mesh=this.cb.makeJet(colors[i]),tag=document.createElement('div');tag.className='racer-tag';tag.innerHTML=`<span>${names[i][0]+names[i].slice(1).toLowerCase()}</span><small>Rival</small>`;document.getElementById('target-layer').appendChild(tag);this.scene.add(mesh);
   const runner=makeRunner(names[i]),distance=-205-i*55,rival={name:names[i],mesh,tag,runner,distance,lane:(i-1)*21,baseSpeed:({cadet:100,ace:113,veteran:126})[profile.difficulty]+[1,-2,3][i],speed:0,phase:i*2.4,dead:false,isBoss:false,isRacer:true,hp:180,maxHp:180,shield:60,radius:6,respawnTimer:0,invulnerableUntil:0,fireTimer:1.4+i*.4,smokeTimer:0,previous:new THREE.Vector3()};
   this.rivals.push(rival);this.placeRival(rival,0);rival.previous.copy(mesh.position);
  }
  this.cb.sound('countdown');this.updateVisuals(0);return this.pose();
 }
 buildGates(){
  const radius=this.track.gates[0].radius,torus=new THREE.TorusGeometry(radius,1.15,6,72),inner=new THREE.TorusGeometry(radius-3,.22,4,72),postGeo=new THREE.BoxGeometry(1,1,1);
  for(const gate of this.track.gates){
   const group=new THREE.Group();group.position.copy(gate.position);group.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),gate.normal.clone().negate());
   const material=new THREE.MeshStandardMaterial({color:0x90c7c5,emissive:0x2c817a,emissiveIntensity:.6,metalness:.55,roughness:.35}),ring=new THREE.Mesh(torus,material);group.add(ring);
   const haloMaterial=new THREE.MeshBasicMaterial({color:0xb2fce5,transparent:true,opacity:.65,blending:THREE.AdditiveBlending,depthWrite:false}),halo=new THREE.Mesh(inner,haloMaterial);group.add(halo);
   // Quarter marks make each checkpoint legible against both sky and city.
   for(let k=0;k<4;k++){const a=k*Math.PI/2,bar=new THREE.Mesh(postGeo,material);bar.position.set(Math.sin(a)*(radius+3),Math.cos(a)*(radius+3),0);bar.scale.set(5,12,2);bar.rotation.z=-a;group.add(bar);}
   const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;const ctx=canvas.getContext('2d');ctx.fillStyle='#0c2434';ctx.fillRect(0,0,512,128);ctx.fillStyle='#bff9e3';ctx.fillRect(0,0,512,4);ctx.font='bold 38px Arial';ctx.textAlign='center';ctx.fillText(gate.index===0?'START / FINISH':`CHECKPOINT ${String(gate.index+1).padStart(2,'0')}`,256,64);ctx.fillStyle='#8bb5b6';ctx.font='16px Arial';ctx.fillText(this.track.name+'  /  AIR RACE',256,102);
   const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;const label=new THREE.Mesh(new THREE.PlaneGeometry(95,23.75),new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide}));label.position.y=radius+22;group.add(label);this.root.add(group);this.gateMeshes.push({group,material,haloMaterial,label});
  }
  const points=this.track.curve.getPoints(400),line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineDashedMaterial({color:0x9fe5d5,dashSize:15,gapSize:29,transparent:true,opacity:.27,depthWrite:false}));line.computeLineDistances();this.root.add(line);
 }
 gridPose(){const gate=this.track.gates[0];this.player.position.copy(gate.position).addScaledVector(gate.normal,-230);this.cb.pose(this.player.position,gate.normal);}
 pose(){return {position:this.player.position.clone(),direction:FORWARD.clone().applyQuaternion(this.player.quaternion)};}
 cruise(){return ({wraith:106,kestrel:116,bastion:100})[this.profile.fighter]||106;}
 placeRival(rival,dt){
  const u=THREE.MathUtils.euclideanModulo(rival.distance/this.track.length,1),point=this.track.curve.getPointAt(u),tangent=this.track.curve.getTangentAt(u).normalize(),right=new THREE.Vector3().crossVectors(tangent,UP).normalize();
  point.addScaledVector(right,rival.lane);rival.mesh.position.copy(point);const desired=new THREE.Quaternion().setFromUnitVectors(FORWARD,tangent);
  if(dt)rival.mesh.quaternion.slerp(desired,1-Math.exp(-dt*9));else rival.mesh.quaternion.copy(desired);
  rival.mesh.userData.jets?.forEach((jet,i)=>jet.scale.y=.8+Math.sin(this.elapsed*18+i+rival.phase)*.07);
 }
 update(dt){
  if(!this.active||this.phase==='finished')return;
  if(this.phase==='countdown'){
   this.countdown=Math.max(0,this.countdown-dt);const number=Math.ceil(this.countdown);
   if(number!==this.lastCountdown&&number>0){this.lastCountdown=number;this.cb.sound('countdown');}
   if(this.countdown<=0){this.phase='racing';this.cb.sound('race-go');this.cb.notify('GREEN LIGHT','RACE ON · FOLLOW THE GOLD GATE',2);this.cb.go(this.cruise());}
   this.previous.copy(this.player.position);this.updateVisuals(dt);return;
  }
  this.elapsed+=dt;
  this.advanceRivals(dt);
  const event=this.playerDisabled?null:advanceRunner(this.runner,this.track,this.previous,this.player.position,this.elapsed);this.previous.copy(this.player.position);
  if(event){
   this.cb.sound(event.lap?'race-lap':'race-gate');
   if(event.finish){this.settlePenalties();this.phase='finished';const saved=saveRaceBest(this.profile.world,this.profile.fighter,this.profile.difficulty,this.runner);this.best=saved.record;this.result={time:this.runner.finishTime,bestLap:Math.min(...this.runner.lapTimes),lapTimes:[...this.runner.lapTimes],penalties:this.runner.penalties,place:this.position(),newBest:saved.newBest,standings:this.standings()};this.cb.sound('race-finish');this.cb.finish(this.result);}
   else if(event.lap)this.cb.notify(`LAP ${this.runner.lapsCompleted} COMPLETE`,`${raceTime(event.lapTime)} · FINAL ${this.track.laps-this.runner.lapsCompleted} LAP${this.track.laps-this.runner.lapsCompleted===1?'':'S'}`,2.5);
   else this.cb.notify(event.gate===0?'LAP 1 · TIMING LIVE':`CHECKPOINT ${String(event.gate+1).padStart(2,'0')} / ${this.track.gates.length}`,'CLEAN PASS · NEXT GATE IS GOLD',1.2);
  }
  this.updateVisuals(dt);
 }
 advanceRivals(dt){
  for(const rival of this.rivals){
   if(rival.runner.finished)continue;if(rival.dead){rival.respawnTimer=Math.max(0,rival.respawnTimer-dt);if(rival.respawnTimer<=0)this.respawnRival(rival);continue;}rival.previous.copy(rival.mesh.position);const boost=Math.sin(this.elapsed*.23+rival.phase)>.76;
   rival.speed=THREE.MathUtils.damp(rival.speed,(rival.baseSpeed+(boost?38:0))*(.72+.28*rival.hp/rival.maxHp),2.5,dt);rival.distance+=rival.speed*dt;this.placeRival(rival,dt);
   advanceRunner(rival.runner,this.track,rival.previous,rival.mesh.position,this.elapsed);
  }
 }
 settlePenalties(){
  // Deterministic rivals can be advanced to the player's adjusted finish time.
  // This settles penalties fairly without making the winner wait for every pilot.
  const finish=this.elapsed+this.runner.penalties,elapsed=this.elapsed;
  while(this.elapsed<finish&&this.rivals.some(r=>!r.runner.finished)){const dt=Math.min(1/30,finish-this.elapsed);this.elapsed+=dt;this.advanceRivals(dt);this.cb.settleFight?.(dt);}
  this.elapsed=elapsed;
 }
 damageRival(rival,amount){
  if(rival.dead||rival.runner.finished||this.phase!=='racing'||this.elapsed<rival.invulnerableUntil)return false;
  const absorbed=Math.min(rival.shield,amount);rival.shield-=absorbed;rival.hp=Math.max(0,rival.hp-(amount-absorbed));
  const fraction=rival.hp/rival.maxHp;rival.mesh.traverse(o=>{if(o.isMesh&&o.material?.userData.racerHull){o.material.color.copy(o.material.userData.baseColor).multiplyScalar(.45+.55*fraction);}});
  if(rival.hp<=0){rival.dead=true;rival.respawnTimer=4;rival.mesh.visible=false;rival.tag.style.display='none';if(rival.lastAttacker==='YOU')this.takedowns++;this.cb.rivalDown?.(rival);return true;}return false;
 }
 respawnRival(rival){
  const gate=this.track.gates[rival.runner.nextGate],next=gate.distance+Math.ceil((rival.distance-gate.distance)/this.track.length)*this.track.length;
  rival.distance=next-120;rival.speed=rival.baseSpeed*.6;rival.hp=rival.maxHp;rival.shield=60;rival.dead=false;rival.respawnTimer=0;rival.invulnerableUntil=this.elapsed+2.5;rival.fireTimer=2;this.placeRival(rival,0);rival.previous.copy(rival.mesh.position);rival.mesh.visible=true;rival.mesh.traverse(o=>{if(o.material?.userData.racerHull)o.material.color.copy(o.material.userData.baseColor);});
 }
 respawnPlayer(){const gate=this.nextGate();this.cb.pose(gate.position.clone().addScaledVector(gate.normal,-145),gate.normal,true);this.previous.copy(this.player.position);this.playerDisabled=false;}
 syncNetwork(snapshot,id,rivals){const own=snapshot.players.find(p=>p.id===id);if(!own)return;this.networkId=id;this.networkStandings=snapshot.standings;this.runner={...own.runner,name:'YOU'};this.rivals=rivals;this.elapsed=snapshot.elapsed;this.countdown=snapshot.countdown;const previous=this.phase;this.phase=snapshot.stage==='countdown'?'countdown':snapshot.stage==='finished'?'finished':'racing';this.playerDisabled=own.dead;this.takedowns=own.kills;this.best=null;if(previous==='countdown'&&this.phase==='racing'){this.cb.sound('race-go');this.cb.go(this.cruise());}this.updateVisuals(0);}
 position(){if(this.online)return (this.networkStandings||[]).findIndex(e=>e.id===this.networkId)+1;return this.standings().findIndex(r=>r.name==='YOU')+1;}
 standings(){if(this.online&&this.networkStandings)return this.networkStandings.map(e=>({...e,name:e.id===this.networkId?'YOU':e.name}));if(!this.track)return [];return rankRunners([{runner:this.runner,position:this.player.position},...this.rivals.map(r=>({runner:r.runner,position:r.mesh.position}))],this.track).map((entry,i)=>({place:i+1,name:entry.runner.name,time:entry.runner.finishTime,lap:Math.min(3,entry.runner.lapsCompleted+1),finished:entry.runner.finished,hull:entry.runner.name==='YOU'?null:this.rivals.find(r=>r.runner===entry.runner)?.hp,respawning:entry.runner.name==='YOU'?this.playerDisabled:!!this.rivals.find(r=>r.runner===entry.runner)?.dead}));}
 penalty(seconds=2){if(this.phase!=='racing'||this.elapsed-this.lastPenalty<1.5)return false;this.lastPenalty=this.elapsed;addPenalty(this.runner,seconds);this.cb.sound('hit');this.cb.notify(`CONTACT · +${seconds.toFixed(0)}S`,'TIME PENALTY · KEEP THE LINE CLEAN',1.7);return true;}
 recover(){
  if(!this.active||this.playerDisabled||this.phase!=='racing'||this.elapsed-this.lastRecovery<1)return false;this.lastRecovery=this.elapsed;const gate=this.nextGate();const position=gate.position.clone().addScaledVector(gate.normal,-145);addPenalty(this.runner,3);this.cb.pose(position,gate.normal,true);this.previous.copy(this.player.position);this.cb.notify('BACK ON COURSE · +3S','LINE UP WITH THE GOLD CHECKPOINT',2);return true;
 }
 nextGate(){return this.track?.gates[this.runner.nextGate]||null;}
 updateVisuals(dt){
  this.gateMeshes.forEach((g,i)=>{const active=i===this.runner.nextGate,following=i===(this.runner.nextGate+1)%this.track.gates.length;g.material.color.set(active?0xffd38a:following?0xa6e9de:0x547c82);g.material.emissive.set(active?0xe5a33c:0x29605d);g.material.emissiveIntensity=active?1.4:.3;g.haloMaterial.color.set(active?0xffd89b:0x9ddacf);g.haloMaterial.opacity=active?.85:.27;});
 }
 drawRadar(ctx,project,unit=1){
  if(!this.active)return;ctx.beginPath();this.track.curve.getPoints(160).forEach((point,i)=>{const p=project(point);i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y);});ctx.closePath();ctx.lineJoin='round';ctx.strokeStyle='#0d1622b0';ctx.lineWidth=3.2*unit;ctx.stroke();ctx.strokeStyle='#ffc62e';ctx.lineWidth=1.7*unit;ctx.stroke();
  this.track.gates.forEach((gate,i)=>{const p=project(gate.position),active=i===this.runner.nextGate;ctx.beginPath();ctx.arc(p.x,p.y,(active?4.2:2.4)*unit,0,Math.PI*2);ctx.fillStyle=active?'#ffc62e':'#0d1622';ctx.strokeStyle=active?'#0d1622':'#ffc62e';ctx.lineWidth=unit;ctx.fill();ctx.stroke();});
 }
 status(){
  if(!this.active)return {active:false,phase:this.phase};const next=this.nextGate();return {combat:true,takedowns:this.takedowns,playerDisabled:this.playerDisabled,racerHealth:this.rivals.map(r=>({name:r.name,hull:r.hp,shield:r.shield,dead:r.dead,respawn:r.respawnTimer,gates:r.runner.gatesPassed})),active:true,phase:this.phase,track:this.track.name,world:this.track.world,laps:this.track.laps,lap:Math.min(this.track.laps,this.runner.lapsCompleted+1),completedLaps:this.runner.lapsCompleted,nextGate:this.runner.nextGate,gateCount:this.track.gates.length,gatesPassed:this.runner.gatesPassed,elapsed:this.elapsed,penalties:this.runner.penalties,totalTime:this.elapsed+this.runner.penalties,currentLap:this.runner.started?this.elapsed-this.runner.lapStart+this.runner.lapPenalty:0,bestLap:this.runner.lapTimes.length?Math.min(...this.runner.lapTimes):null,distance:Math.round(this.player.position.distanceTo(next.position)),countdown:this.countdown,position:this.position(),rivals:this.rivals.length,standings:this.standings(),best:this.best,result:this.result};
 }
}
