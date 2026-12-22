import { Vector3, CatmullRomCurve3, MathUtils } from 'three';

export const RACE_LAPS=3;
export const TRACKS={
 lagos:{name:'LAGOS HARBOUR',subtitle:'Commodore Channel / Marina / Third Mainland Bridge / Ikoyi',radius:72,points:[[-1050,112,900],[-2250,104,-150],[-3050,118,-1250],[-2450,132,-2450],[-1250,112,-2600],[50,142,-1750],[450,138,-350],[-100,108,520]]},
 space:{name:'SHATTERED BELT',subtitle:'Orbital circuit / asteroid fringe / planet-side sweep',radius:70,points:[[0,425,250],[-450,470,-350],[-900,530,-1050],[-200,470,-1900],[700,560,-2300],[1350,530,-1300],[1100,440,-120],[350,425,650]]}
};

export function createTrack(world){
 const definition=TRACKS[world]||TRACKS.lagos,points=definition.points.map(p=>new Vector3(...p)),curve=new CatmullRomCurve3(points,true,'centripetal');curve.arcLengthDivisions=2048;
 const lengths=curve.getLengths(2048),length=lengths[lengths.length-1];
 const gates=points.map((position,i)=>{const t=i/points.length,index=t*2048,a=Math.floor(index),fraction=index-a;return {index:i,position,normal:curve.getTangent(t).normalize(),radius:definition.radius,distance:MathUtils.lerp(lengths[a],lengths[Math.min(a+1,2048)],fraction)};});
 return {world,name:definition.name,subtitle:definition.subtitle,gates,curve,length,laps:RACE_LAPS};
}

// Directional swept disk crossing: fast boost frames cannot skip a checkpoint.
// Going backwards, merely touching a ring, and crossing outside its opening do not count.
export function gateCrossing(previous,current,gate){
 const a=previous.clone().sub(gate.position).dot(gate.normal),b=current.clone().sub(gate.position).dot(gate.normal);
 if(a>=0||b<0||b-a<1e-8)return null;
 const t=-a/(b-a),point=previous.clone().lerp(current,t),offset=point.clone().sub(gate.position);
 offset.addScaledVector(gate.normal,-offset.dot(gate.normal));
 return offset.lengthSq()<=gate.radius*gate.radius?{t,point}:null;
}
export function makeRunner(name='YOU'){return {name,nextGate:0,gatesPassed:0,started:false,lapsCompleted:0,lapStart:0,lapPenalty:0,penalties:0,lapTimes:[],finishTime:null,finished:false,lastGateTime:-100};}
export function advanceRunner(runner,track,previous,current,elapsed){
 if(runner.finished)return null;const gate=track.gates[runner.nextGate],crossing=gateCrossing(previous,current,gate);if(!crossing)return null;
 const event={gate:gate.index,lap:false,finish:false,time:elapsed};runner.gatesPassed++;runner.lastGateTime=elapsed;
 if(gate.index===0){
  if(!runner.started){runner.started=true;runner.lapStart=elapsed;}
  else{const lapTime=elapsed-runner.lapStart+runner.lapPenalty;runner.lapTimes.push(lapTime);runner.lapsCompleted++;runner.lapStart=elapsed;runner.lapPenalty=0;event.lap=true;event.lapTime=lapTime;
   if(runner.lapsCompleted>=track.laps){runner.finished=true;runner.finishTime=elapsed+runner.penalties;event.finish=true;}
  }
 }
 runner.nextGate=(runner.nextGate+1)%track.gates.length;return event;
}
export function addPenalty(runner,seconds){if(runner.finished)return;runner.penalties+=seconds;runner.lapPenalty+=runner.started?seconds:0;}
export function runnerProgress(runner,track,position){
 if(runner.finished)return track.laps*track.gates.length+2;
 const gate=track.gates[runner.nextGate],previous=track.gates[(runner.nextGate+track.gates.length-1)%track.gates.length],segment=gate.position.clone().sub(previous.position);
 const fraction=MathUtils.clamp(position.clone().sub(previous.position).dot(segment)/Math.max(1,segment.lengthSq()),0,.999);
 return runner.gatesPassed+fraction;
}
export function rankRunners(runners,track){return [...runners].sort((a,b)=>{
 if(a.runner.finished&&b.runner.finished)return a.runner.finishTime-b.runner.finishTime;
 if(a.runner.finished)return -1;if(b.runner.finished)return 1;
 return runnerProgress(b.runner,track,b.position)-runnerProgress(a.runner,track,a.position);
});}
export function raceTime(seconds){if(!Number.isFinite(seconds))return '—';const ms=Math.max(0,Math.round(seconds*1000)),minutes=Math.floor(ms/60000),s=Math.floor(ms/1000)%60;return `${String(minutes).padStart(2,'0')}:${String(s).padStart(2,'0')}.${String(ms%1000).padStart(3,'0')}`;}
export function loadRaceBest(world,fighter,difficulty){try{const b=JSON.parse(localStorage.getItem(`deadlight-race-v2-combat:${world}:${fighter}:${difficulty}`)||'null');return b&&Number.isFinite(b.time)&&b.time>0&&Number.isFinite(b.lap)&&b.lap>0?b:null;}catch{return null;}}
export function saveRaceBest(world,fighter,difficulty,result){
 const old=loadRaceBest(world,fighter,difficulty),bestLap=Math.min(old?.lap||Infinity,...result.lapTimes);const record={time:Math.min(old?.time||Infinity,result.finishTime),lap:bestLap};
 try{localStorage.setItem(`deadlight-race-v2-combat:${world}:${fighter}:${difficulty}`,JSON.stringify(record));}catch{}
 return {record,newBest:!old||result.finishTime<old.time};
}
