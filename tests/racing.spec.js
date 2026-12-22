import { test, chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { Vector3, MathUtils } from 'three';
import { createTrack,gateCrossing,makeRunner,advanceRunner,addPenalty,rankRunners,raceTime,saveRaceBest,loadRaceBest } from '../src/race-core.js';

test('race gates are directional swept openings, not proximity or skip triggers',()=>{
 const track=createTrack('lagos'),g=track.gates[0],before=g.position.clone().addScaledVector(g.normal,-500),after=g.position.clone().addScaledVector(g.normal,500);
 assert.ok(gateCrossing(before,after,g));assert.equal(gateCrossing(after,before,g),null);assert.equal(gateCrossing(before,before,g),null);
 const side=new Vector3().crossVectors(g.normal,new Vector3(0,1,0)).normalize().multiplyScalar(g.radius+1);
 assert.equal(gateCrossing(before.clone().add(side),after.clone().add(side),g),null);
 const runner=makeRunner(),skip=track.gates[2];assert.equal(advanceRunner(runner,track,skip.position.clone().addScaledVector(skip.normal,-10),skip.position.clone().addScaledVector(skip.normal,10),1),null);assert.equal(runner.gatesPassed,0);
});
test('both closed courses complete three ordered laps at boost speed without dropping gates',()=>{
 for(const world of ['lagos','space']){
  const track=createTrack(world),runner=makeRunner();let previous=track.curve.getPointAt(1-230/track.length),distance=-230,elapsed=0;
  while(!runner.finished&&elapsed<300){const dt=.08;elapsed+=dt;distance+=190*dt;const p=track.curve.getPointAt(MathUtils.euclideanModulo(distance/track.length,1));advanceRunner(runner,track,previous,p,elapsed);previous=p;}
  assert.equal(runner.finished,true,world);assert.equal(runner.gatesPassed,25);assert.equal(runner.lapsCompleted,3);assert.equal(runner.lapTimes.length,3);assert.ok(runner.lapTimes.every(t=>t>20));assert.ok(track.length>6000);assert.ok(track.gates.every(g=>Math.abs(g.normal.length()-1)<1e-8));
 }
});
test('penalties, ranking, time formatting and per-aircraft course records stay consistent',()=>{
 const track=createTrack('space'),runner=makeRunner();let elapsed=0;
 const pass=()=>{const g=track.gates[runner.nextGate];elapsed+=10;return advanceRunner(runner,track,g.position.clone().addScaledVector(g.normal,-10),g.position.clone().addScaledVector(g.normal,10),elapsed);};
 pass();addPenalty(runner,3);for(let i=0;i<24;i++)pass();assert.equal(runner.finishTime,253);assert.deepEqual(runner.lapTimes,[83,80,80]);
 const rival=makeRunner('APEX');rival.finished=true;rival.finishTime=251;assert.equal(rankRunners([{runner,position:new Vector3()},{runner:rival,position:new Vector3()}],track)[0].runner.name,'APEX');
 assert.equal(raceTime(59.9996),'01:00.000');assert.equal(raceTime(null),'—');
 const store=new Map();globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
 assert.equal(saveRaceBest('space','wraith','cadet',runner).newBest,true);assert.equal(loadRaceBest('lagos','wraith','cadet'),null);assert.equal(loadRaceBest('space','kestrel','cadet'),null);
 runner.finishTime=270;runner.lapTimes=[85,79,82];assert.equal(saveRaceBest('space','wraith','cadet',runner).newBest,false);assert.deepEqual(loadRaceBest('space','wraith','cadet'),{time:253,lap:79});delete globalThis.localStorage;
});

test('Air Race: countdown, real steering, boost, rivals, full races, penalties, records and mode switching',async()=>{
 test.setTimeout(300000);
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1000,height:760}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const status=()=>page.evaluate(()=>window.__deadlight.getState());
 await page.goto('http://localhost:5174/?test');await page.locator('#loading').waitFor({state:'detached',timeout:60000});
 assert.equal((await status()).profile.activity,'race');assert.equal(await page.locator('#hangar-combat-loadout').isVisible(),true);
 await page.click('[data-controls=arcade]');
 // Launch and pause in one step, so the countdown cannot run on while a busy machine catches up.
 await page.evaluate(()=>{document.querySelector('#launch-btn').click();window.__testFlight.state.mode='paused';});
 let r=(await status()).race;assert.equal(r.phase,'countdown');assert.equal(r.rivals,3);assert.equal((await status()).enemies,0);assert.equal((await status()).pickups,8,'one supply waits before each gate');
 const countdown=await page.evaluate(()=>{const t=window.__testFlight,p=t.player.position.clone();t.state.mode='playing';t.advanceRaceFrame(1);t.state.mode='paused';return {phase:t.race.phase,distance:p.distanceTo(t.player.position),elapsed:t.race.elapsed};});assert.deepEqual(countdown,{phase:'countdown',distance:0,elapsed:0});
 // Probe the actual flight controller without relying on software-renderer frame rate.
 const controls=await page.evaluate(()=>{const t=window.__testFlight;t.race.update(2.1);t.state.mode='playing';t.advanceRaceFrame(.8);if(t.state.speed<90)throw new Error('Race cruise must not inherit combat proximity braking');if(Math.abs(t.race.elapsed-.8)>.001)throw new Error('A slow frame must not slow the race clock');const yaw=t.gentleFlight.yaw;t.keys.add('KeyD');t.keys.add('ShiftLeft');for(let i=0;i<60;i++)t.updateFlight(1/60);t.keys.clear();const result={yaw:t.gentleFlight.yaw-yaw,speed:t.state.speed,boost:t.state.boost};t.race.recover();t.state.mode='paused';return result;});assert.ok(controls.yaw<-.8);assert.ok(controls.speed>150);assert.ok(controls.boost<100);
 const weapons=await page.evaluate(()=>{const t=window.__testFlight;t.state.mode='playing';t.state.weaponsLocked=false;const ammo=t.state.ammo;t.firePlayer();const rocket=t.missiles.fire('rocket',t.state,t.targeting),beam=t.chargedBeam.begin(t.state);t.chargedBeam.cancel(t.state);t.state.mode='paused';return {ammo:t.state.ammo-ammo,shots:t.state.totalShots,rocket,beam};});assert.deepEqual(weapons,{ammo:-4,shots:1,rocket:true,beam:true});

 // All three AI pilots must genuinely cross all 25 gates, not receive synthetic lap counters.
 const ai=await page.evaluate(()=>{const t=window.__testFlight;for(let i=0;i<12000;i++)t.race.update(1/30);return t.race.rivals.map(r=>({finished:r.runner.finished,gates:r.runner.gatesPassed,laps:r.runner.lapsCompleted,time:r.runner.finishTime}));});assert.ok(ai.every(r=>r.finished&&r.gates===25&&r.laps===3&&r.time>100));console.log('Rival races',ai);
 // Restart through the pause UI; the new grid must be completely clean.
 await page.evaluate(()=>window.__testFlight.state.mode='playing');await page.keyboard.press('Escape');await page.click('#restart-btn');await page.evaluate(()=>window.__testFlight.state.mode='paused');assert.equal((await status()).race.phase,'countdown');assert.equal((await status()).race.penalties,0);assert.equal((await status()).race.gatesPassed,0);
 await page.evaluate(()=>{const t=window.__testFlight;t.state.mode='playing';t.race.update(3.1);});await page.keyboard.press('Escape');const frozen=(await status()).race;await page.waitForTimeout(250);assert.equal((await status()).race.elapsed,frozen.elapsed);assert.deepEqual((await status()).race.standings,frozen.standings);
 await page.click('#resume-btn');await page.keyboard.press('Tab');assert.equal((await status()).mode,'map');const mapTime=(await status()).race.elapsed;await page.waitForTimeout(200);assert.equal((await status()).race.elapsed,mapTime);assert.ok((await status()).radar.range>=2600);await page.keyboard.press('Tab');await page.evaluate(()=>window.__testFlight.state.mode='paused');
 // Verify the course centerline is clear of buildings/asteroids at fighter clearance.
 const clearance=await page.evaluate(()=>{const t=window.__testFlight,track=t.race.track,hits=[];let prev=track.curve.getPointAt(0);for(let i=1;i<=512;i++){const p=track.curve.getPointAt(i/512);if(t.worldEntry(prev,p,8)<=1)hits.push(i);prev=p;}return hits;});assert.deepEqual(clearance,[],'Lagos centerline must clear physical terrain');
 const first=await page.evaluate(()=>{const t=window.__testFlight,r=t.race;t.state.mode='playing';r.recover();r.penalty(2);const penalties=r.runner.penalties,hull=t.state.hull;t.state.lastDamage=-100;t.damagePlayer(9999);for(let i=0;i<241;i++)t.tickRespawn(1/60);t.state.mode='paused';return {penalties:Math.max(penalties,r.runner.penalties),hull:t.state.hull===hull,alive:t.state.mode!=='dead',next:r.runner.nextGate};});assert.ok(first.penalties>=3);assert.equal(first.hull,true);assert.equal(first.alive,true);assert.equal(first.next,0);
 // Fly an actual entire curve through every gate, then inspect results and persistence.
 const finish=async(penalty=0)=>page.evaluate(penalty=>{const t=window.__testFlight,r=t.race;t.state.mode='paused';if(r.phase==='countdown')r.update(3.1);if(penalty){r.runner.penalties=penalty;}let distance=-230;r.player.position.copy(r.track.curve.getPointAt(1-230/r.track.length));r.previous.copy(r.player.position);for(let i=0;i<15000&&r.phase!=='finished';i++){distance+=140/30;const u=((distance/r.track.length)%1+1)%1;r.player.position.copy(r.track.curve.getPointAt(u));r.update(1/30);}return {mode:t.state.mode,race:r.status(),stored:JSON.parse(localStorage.getItem(`deadlight-race-v2-combat:${t.profile.world}:${t.profile.fighter}:${t.profile.difficulty}`))};},penalty);
 let result=await finish();assert.equal(result.mode,'race-finished');assert.equal(result.race.completedLaps,3);assert.equal(result.race.gatesPassed,25);assert.equal(result.race.result.lapTimes.length,3);assert.ok(result.stored.time>100);assert.equal(await page.locator('#race-again').isVisible(),true);await page.screenshot({path:'tests/screenshots/race-results.png'});
 const lagosBest=result.stored.time;await page.click('#race-again');await page.evaluate(()=>window.__testFlight.state.mode='paused');assert.equal((await status()).race.best.time,lagosBest);
 // A large time penalty must change classification, even if the player crosses first physically.
 result=await finish(300);assert.equal(result.race.position,4);assert.equal(result.race.result.place,4);assert.equal(result.stored.time,lagosBest,'a slower result cannot overwrite the best');
 await page.click('#race-hangar');assert.equal((await status()).race.active,false);assert.equal(await page.locator('.racer-tag').count(),0);await page.click('[data-world=space]');await page.click('#launch-btn');await page.evaluate(()=>window.__testFlight.state.mode='paused');assert.equal((await status()).race.track,'SHATTERED BELT');assert.equal((await status()).race.best,null);
 const space=await page.evaluate(()=>{const t=window.__testFlight;let p=t.race.track.curve.getPointAt(0),hits=0;for(let i=1;i<=512;i++){const n=t.race.track.curve.getPointAt(i/512);if(t.worldEntry(p,n,8)<=1)hits++;p=n;}return hits;});assert.equal(space,0,'orbital course clears asteroid collision field');
 await page.evaluate(()=>{const t=window.__testFlight;t.race.update(3.1);t.state.mode='playing';});await page.screenshot({path:'tests/screenshots/race-space.png'});await page.evaluate(()=>window.__testFlight.state.mode='paused');result=await finish();assert.equal(result.race.completedLaps,3);assert.ok(result.stored.time>100);
 await page.click('#race-hangar');await page.click('[data-activity=combat]');assert.equal(await page.locator('#hangar-combat-loadout').isVisible(),true);await page.click('#launch-btn');assert.equal((await status()).race.active,false);assert.equal((await status()).enemies,4);assert.equal((await status()).profile.activity,'combat');
 await page.evaluate(()=>{const t=window.__testFlight;t.state.mode='paused';t.firePlayer();});assert.equal((await status()).shotsFired,1);assert.deepEqual(errors,[]);await browser.close();
});

test('race instruments use slim corner layout at desktop and compact sizes',async({page})=>{
 await page.route('**/src/main.js',r=>r.fulfill({contentType:'application/javascript',body:''}));await page.goto('http://localhost:5174/');await page.addStyleTag({path:'src/style.css'});
 await page.evaluate(()=>{document.getElementById('loading')?.remove();document.getElementById('hangar').classList.add('hidden');document.body.classList.add('race-mode','slim-hud-mode');document.body.classList.remove('in-hangar');});
 for(const width of [375,680,1000,1440,1920]){await page.setViewportSize({width,height:850});const layout=await page.evaluate(()=>{const hud=document.getElementById('slim-match').getBoundingClientRect(),ship=document.getElementById('slim-ship').getBoundingClientRect();return {left:hud.left,right:hud.right,height:hud.height,shipHeight:ship.height,old:getComputedStyle(document.getElementById('race-hud')).display};});assert.ok(layout.left>=10&&layout.right<=width-10);assert.ok(layout.height<90&&layout.shipHeight<90);assert.equal(layout.old,'none');}
});
