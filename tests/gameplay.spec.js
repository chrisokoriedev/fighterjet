import { Group, Vector3 } from 'three';
import { PLASMA, sphereEntry, blastDamage } from '../src/plasma-weapon.js';
import { GentleFlight } from '../src/gentle-flight.js';
import { chromium, test } from '@playwright/test';
import assert from 'node:assert/strict';
test('complete flight, combat and mission lifecycle',async()=>{
const browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1000,height:700}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
await page.goto('http://localhost:5174/?test');await page.locator('#loading').waitFor({state:'detached',timeout:60000});await page.click('[data-activity=combat]');
const state=()=>page.evaluate(()=>window.__deadlight.getState());
assert.equal((await state()).mode,'menu');
await page.click('#help-btn');assert.ok(await page.locator('.control-grid').isVisible());await page.click('#help-done');
await page.click('[data-world=space]');await page.click('[data-difficulty=ace]');await page.click('[data-controls=mouse]');await page.click('[data-activity=combat]');await page.click('#launch-btn');await page.mouse.move(500,329);
assert.equal((await state()).enemies,4);
const start=await state();await page.keyboard.down('KeyW');await page.keyboard.down('Shift');await page.waitForTimeout(1800);await page.keyboard.up('Shift');await page.keyboard.up('KeyW');
assert.ok((await state()).speed>start.speed,'afterburner accelerates');
await page.keyboard.down('Space');await page.waitForTimeout(1600);await page.keyboard.up('Space');assert.ok((await state()).shotsFired>0,'firing launches shots');assert.ok((await state()).ammo<=360,'ammo respects capacity while pickups replenish it');
await page.keyboard.press('Escape');const paused=await state();await page.waitForTimeout(700);assert.equal((await state()).time,paused.time,'pause freezes mission');
await page.click('#resume-btn');assert.equal((await state()).mode,'playing');
// Stop realtime simulation to deterministically exercise collision and mission scenarios.
await page.evaluate(()=>window.__testFlight.state.mode='paused');
const results=await page.evaluate(()=>{
 const t=window.__testFlight,results={};const THREEpos=t.player.position.clone();
 t.state.shield=40;t.state.hull=100;t.state.lastDamage=-100;t.state.mode='playing';t.damagePlayer(55);results.shieldDamage=t.state.shield===0&&t.state.hull===85;t.state.lastDamage=1e8;
 t.state.ammo=20;t.reload();t.step(3.3);results.reload=t.state.ammo>=170&&t.state.reload<=0;
 t.state.ammo=100;t.createPickup(t.player.position.clone(),'supply');t.step(.1);results.pickup=t.state.ammo>=170&&t.state.shield>=12;
 const e=t.placeTarget();const prev=e.hp;const dir=e.mesh.position.clone().sub(t.player.position).normalize();t.createBullet(t.player.position.clone(),dir,true,440,20);t.step(.35);results.projectileHit=e.hp<prev||e.dead;
 t.state.pulseCooldown=0;const target=t.placeTarget();t.pulse();results.pulse=target.dead||target.hp<target.maxHp;results.cooldown=t.state.pulseCooldown===14;
 t.eliminateWave();results.intermission=t.state.intermission>0;t.step(7.2);results.wave2=t.state.wave===2&&t.enemies.length===6;
 t.eliminateWave();t.step(7.2);results.wave3=t.state.wave===3&&t.enemies.length===8;
 t.eliminateWave();t.step(7.2);results.boss=!!t.state.boss&&t.state.wave===4&&t.enemies.length===1;
 t.state.mode='paused';return results;
});
console.log('SCENARIO RESULTS',results);
for(const [key,result] of Object.entries(results))assert.equal(result,true,key);console.log('SYSTEM SCENARIOS',results);
await page.evaluate(()=>{const t=window.__testFlight;t.state.mode='playing';t.state.hull=t.state.shield=100;t.state.lastDamage=t.state.time;t.state.speed=t.state.targetSpeed=16;});
await page.screenshot({path:'tests/screenshots/boss.png'});
await page.evaluate(()=>{const t=window.__testFlight;t.damageEnemy(t.state.boss,99999);t.state.victoryPending=.01;});
await page.waitForFunction(()=>window.__deadlight.getState().mode==='won',null,{timeout:10000});assert.ok(await page.locator('#play-again').isVisible());
await page.click('#play-again');assert.equal((await state()).wave,1);assert.equal((await state()).kills,0);assert.equal((await state()).hull,100);
await page.evaluate(()=>{const t=window.__testFlight;t.state.shield=0;t.state.lastDamage=-100;t.damagePlayer(999);});assert.equal((await state()).mode,'dead');assert.ok(await page.locator('#play-again').isVisible());
await page.click('#return-menu');assert.equal((await state()).mode,'menu');
await page.setViewportSize({width:1440,height:960});await page.waitForTimeout(1000);await page.screenshot({path:'tests/screenshots/desktop.png'});
await page.setViewportSize({width:680,height:850});await page.waitForTimeout(500);await page.screenshot({path:'tests/screenshots/compact.png'});
assert.equal(errors.length,0,errors.join('\n'));
console.log('PASS: launch, controls, boost, ammo, pause/resume, damage, pickup, projectile collision, pulse, 3 waves, boss, victory, defeat, restart, responsive layout.');
console.log('WebGL errors:',errors.length);
await browser.close();

});

test('clean HUD, upgraded guns, spatial audio and visible damage',async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1100,height:780}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto('http://localhost:5174/?test');await page.locator('#loading').waitFor({state:'detached',timeout:60000});await page.click('[data-activity=combat]');
 await page.click('[data-world=space]');await page.click('[data-difficulty=ace]');await page.click('[data-controls=mouse]');await page.click('[data-activity=combat]');await page.click('#launch-btn');await page.mouse.move(550,366);
 await page.waitForFunction(()=>window.__deadlight.getState().audio.context==='running');
 const fade=await page.evaluate(()=>{
  const t=window.__testFlight;t.state.time=4.8;t.state.lastDamage=1e8;
  t.state.speed=t.state.targetSpeed=16;t.enemies.forEach(e=>{e.fireTimer=999;e.speed=0;});
  t.step(.15);const before=document.getElementById('ui').classList.contains('flight-clear');
  t.step(.1);return {before,after:document.getElementById('ui').classList.contains('flight-clear')};
 });
 assert.equal(fade.before,false);assert.equal(fade.after,true);
 // The old briefing panels stay out of the way; the flight HUD shows live values.
 const visibility=await page.evaluate(()=>({old:['mission-hud','combat-readout','lock-readout'].map(id=>document.getElementById(id).getClientRects().length),now:['slim-match','slim-ship','slim-weapons','tactical-map','key-hints'].map(id=>document.getElementById(id).getClientRects().length),speed:document.getElementById('slim-speed').textContent}));
 assert.deepEqual(visibility.old,[0,0,0]);assert.deepEqual(visibility.now,[1,1,1,1,1]);assert.match(visibility.speed,/^\d+$/);
 await page.keyboard.press('KeyH');assert.equal(await page.evaluate(()=>window.__deadlight.getState().briefingHidden),false);
 await page.keyboard.press('KeyH');
 await page.evaluate(()=>{
  const t=window.__testFlight,e=t.enemies[0];e.mesh.position.copy(t.player.position).add(t.player.position.clone().set(60,0,25).applyQuaternion(t.player.quaternion));
  const analyser=t.flightAudio.ctx.createAnalyser();analyser.fftSize=512;t.flightAudio.master.connect(analyser);window.__audioMeter=analyser;
 });
 await page.waitForFunction(()=>window.__deadlight.getState().audio.nearby.some(x=>x.distance<100&&x.pan>.5));
 await page.waitForTimeout(300);
 const audible=await page.evaluate(()=>{const data=new Float32Array(512);window.__audioMeter.getFloatTimeDomainData(data);return Math.max(...data.map(Math.abs));});
 assert.ok(audible>.0001,`actual audio output exists: ${audible}`);
 await page.evaluate(()=>{const t=window.__testFlight;t.enemies[0].mesh.position.copy(t.player.position).add(t.player.position.clone().set(-60,0,25).applyQuaternion(t.player.quaternion));});
 await page.waitForFunction(()=>window.__deadlight.getState().audio.nearby.some(x=>x.distance<100&&x.pan<-.5));
 await page.keyboard.press('KeyM');assert.equal(await page.evaluate(()=>window.__deadlight.getState().audio.enabled),false);
 await page.waitForTimeout(700);
 const muted=await page.evaluate(()=>{const data=new Float32Array(512);window.__audioMeter.getFloatTimeDomainData(data);return Math.max(...data.map(Math.abs));});
 assert.ok(muted<.0001,`mute silences output: ${muted}`);
 await page.keyboard.press('KeyM');
 const combat=await page.evaluate(()=>{
  const t=window.__testFlight;t.state.mode='paused';
  // Only the placed target may be ahead, or aim assist can steer the bolt at another fighter.
  t.gentleFlight.reset();t.updateFlight(0);t.targeting.reset();t.enemies.forEach((e,i)=>{e.fireTimer=999;e.speed=0;e.mesh.position.copy(t.player.position).add({x:0,y:0,z:4000+i*200});});
  const e=t.placeTarget(),hp=e.hp;t.state.ammo=100;t.state.fireCooldown=0;t.firePlayer();
  const muzzle=t.fighterFX.status().muzzle;t.step(.27);
  const plasmaHit=e.dead&&e.hp<=hp-t.PLASMA.directDamage;
  t.state.mode='playing';t.state.hull=t.state.shield=100;t.state.lastDamage=-100;t.damagePlayer(10);t.fighterFX.update(0,t.state,t.player.position.clone().set(0,0,0));
  const shield=t.fighterFX.status();t.step(.4);
  t.state.shield=0;t.state.lastDamage=-100;t.damagePlayer(58);t.step(.8);
  return {muzzle,plasmaHit,shield,hull:t.state.hull,damage:t.fighterFX.status()};
 });
 assert.equal(combat.muzzle,true);assert.equal(combat.plasmaHit,true,'a heavy plasma hit destroys a fighter');
 assert.equal(combat.shield.scorches,0);assert.ok(combat.shield.shieldPulse>0);
 assert.equal(combat.hull,42);assert.ok(combat.damage.scorches>=4);assert.ok(combat.damage.smoke>0);
 await page.waitForTimeout(300);await page.screenshot({path:'tests/screenshots/combat-upgrade.png'});
 await page.keyboard.press('Escape');await page.click('#restart-btn');
 const reset=await page.evaluate(()=>window.__deadlight.getState());assert.equal(reset.hull,100);assert.equal(reset.damage.scorches,0);assert.equal(reset.damage.smoke,0);
 assert.equal(reset.briefingHidden,false);assert.equal(reset.audio.enabled,true);
 assert.deepEqual(errors,[]);
 console.log('UPGRADE CHECKS', {fade,visibility,audiblePeak:audible,mutedPeak:muted,combat});
 await browser.close();
});

test('compact corner flight HUD fits desktop and small screens',async({page})=>{
 await page.route('**/src/main.js',r=>r.fulfill({contentType:'application/javascript',body:''}));await page.goto('http://localhost:5174/');await page.addStyleTag({path:'src/style.css'});
 await page.evaluate(()=>{document.getElementById('loading')?.remove();document.getElementById('hangar').classList.add('hidden');document.body.classList.add('slim-hud-mode');document.body.classList.remove('in-hangar');});
 for(const width of [375,680,949,1440,1920]){await page.setViewportSize({width,height:850});const panels=await page.evaluate(()=>['slim-match','slim-ship','slim-weapons'].map(id=>{const p=document.getElementById(id),b=p.getBoundingClientRect();return {left:b.left,right:b.right,height:b.height,overflow:p.scrollHeight>p.clientHeight+2};}));for(const p of panels){assert.ok(p.left>=10&&p.right<=width-10);assert.ok(p.height<=90);assert.equal(p.overflow,false);}}
});

test('gentle mouse flight has a neutral zone, smooth steering and automatic leveling',()=>{
 const flight=new GentleFlight(),ship=new Group(),keys=new Set();
 const mouse={x:.1,y:-.1,orbit:false};
 for(let i=0;i<120;i++)flight.update(ship,mouse,keys,1/60);
 assert.equal(flight.yaw,0);assert.equal(flight.pitch,0);assert.equal(flight.bank,0);
 mouse.x=1;mouse.y=-1;flight.update(ship,mouse,keys,1/60);
 assert.ok(Math.abs(flight.x)<.1,'input accelerates smoothly instead of snapping');
 for(let i=0;i<300;i++)flight.update(ship,mouse,keys,1/60);
 assert.ok(flight.yaw<0,'pointer right steers right');assert.ok(flight.pitch>0,'pointer above center raises nose');
 assert.ok(Math.abs(flight.pitch)<=1.05,'pitch never flips the craft');assert.ok(Math.abs(flight.bank)<=.3,'bank remains shallow');
 mouse.x=mouse.y=0;for(let i=0;i<420;i++)flight.update(ship,mouse,keys,1/60);
 assert.equal(flight.x,0);assert.equal(flight.y,0);assert.ok(Math.abs(flight.pitch)<.01);assert.ok(Math.abs(flight.bank)<.001);
 const yaw=flight.yaw;for(let i=0;i<60;i++)flight.update(ship,mouse,keys,1/60);assert.equal(flight.yaw,yaw,'neutral mouse stops turning');
});

test('enemy radar is always visible and expanded map pauses flight',async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:949,height:850}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto('http://localhost:5174/?test');await page.locator('#loading').waitFor({state:'detached',timeout:60000});await page.click('[data-activity=combat]');
 await page.click('[data-world=space]');await page.click('[data-difficulty=ace]');await page.click('[data-controls=mouse]');await page.click('[data-activity=combat]');await page.click('#launch-btn');await page.mouse.move(474,399);
 const controls=await page.evaluate(()=>window.__deadlight.getState().flight);
 assert.equal(controls.mode,'gentle-mouse');assert.equal(controls.autoLevel,true);
 await page.mouse.down();await page.waitForFunction(()=>window.__deadlight.getState().shotsFired>0);await page.mouse.up();
 const contacts=await page.evaluate(()=>{
  const t=window.__testFlight;t.state.mode='paused';t.player.quaternion.identity();
  const positions=[[100,20,-120],[-150,-35,-200],[0,65,90],[1800,5,0]];
  t.enemies.forEach((e,i)=>{e.speed=0;e.fireTimer=999;e.mesh.position.copy(t.player.position).add(t.player.position.clone().fromArray(positions[i]));});
  t.drawRadar();return window.__deadlight.getState().radar.contacts;
 });
 assert.equal(contacts.length,4);assert.ok(contacts.some(c=>c.x>0&&c.y<0),'front-right contact mapped correctly');
 assert.ok(contacts.some(c=>c.x<0&&c.y<0),'front-left contact mapped correctly');
 assert.ok(contacts.some(c=>c.y>0&&c.altitude>35),'rear and upper contact mapped correctly');
 assert.ok(contacts.some(c=>c.offRange),'distant enemies remain indicated at the edge');
 for(const width of [375,680,949,1440]){
  await page.setViewportSize({width,height:850});
  assert.ok(await page.locator('#tactical-map').isVisible(),`${width}: radar is not hidden by responsive styles`);
  const boxes=await page.evaluate(()=>{const a=document.getElementById('tactical-map').getBoundingClientRect(),b=document.getElementById('slim-ship').getBoundingClientRect();return {left:a.left,right:a.right,bottom:a.bottom,hudTop:b.top};});
  assert.ok(boxes.left>=0&&boxes.right<=width);assert.ok(boxes.bottom<boxes.hudTop,'map stays above compact HUD');
 }
 await page.setViewportSize({width:949,height:850});
 await page.evaluate(()=>{const t=window.__testFlight;t.state.time=6;t.state.mode='playing';t.state.lastDamage=1e8;t.step(.01);document.getElementById('notification').classList.remove('visible');});
 await page.click('#map-toggle');assert.equal(await page.evaluate(()=>window.__deadlight.getState().mode),'map');
 assert.equal(await page.locator('#map-toggle').getAttribute('aria-expanded'),'true');
 const initialRange=await page.locator('#map-range').innerText();assert.ok(['650 M','1.3 KM','2.6 KM','3.5 KM'].includes(initialRange));
 await page.click('#map-zoom-in');assert.notEqual(await page.locator('#map-range').innerText(),initialRange);await page.click('#map-zoom-out');
 const frozen=await page.evaluate(()=>window.__deadlight.getState().time);await page.waitForTimeout(700);assert.equal(await page.evaluate(()=>window.__deadlight.getState().time),frozen);
 await page.screenshot({path:'tests/screenshots/tactical-map.png'});
 await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>window.__deadlight.getState().mode),'playing');
 assert.equal(await page.locator('#map-range').innerText(),'650 M');
 await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>window.__deadlight.getState().mapOpen),true);
 await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>window.__deadlight.getState().mapOpen),false);
 await page.mouse.move(730,340);await page.waitForFunction(()=>window.__deadlight.getState().flight.yaw<-.02);
 await page.mouse.move(474.5,399.5);await page.waitForFunction(()=>Math.abs(window.__deadlight.getState().flight.steerX)<.02);
 // Empty cannons recover without a keyboard action.
 const reload=await page.evaluate(()=>{const t=window.__testFlight;t.state.ammo=0;t.state.reload=t.state.fireCooldown=0;t.firePlayer();const started=t.state.reload>0;t.step(3.3);return {started,ammo:t.state.ammo};});
 assert.equal(reload.started,true);assert.ok(reload.ammo>=150);
 await page.screenshot({path:'tests/screenshots/mouse-flight-radar.png'});
 assert.deepEqual(errors,[]);await browser.close();
 console.log('Radar: front/rear/left/right, altitude, off-range contacts, compact screens, expanded map pause/resume and mouse-only fire/auto-reload verified.');
});

test('plasma collision and blast falloff math',()=>{
 const start=new Vector3(0,0,0),end=new Vector3(0,0,-200);
 assert.equal(sphereEntry(start,end,new Vector3(0,0,-60),10),.25);
 assert.ok(sphereEntry(start,end,new Vector3(0,0,-60),10)<sphereEntry(start,end,new Vector3(0,0,-120),8));
 assert.equal(sphereEntry(start,end,new Vector3(25,0,-60),10),Infinity);
 assert.equal(sphereEntry(start,start,new Vector3(),10),0);
 assert.equal(blastDamage(0,true),270);assert.equal(blastDamage(0),90);
 assert.equal(blastDamage(17),45);assert.equal(blastDamage(34),0);assert.equal(blastDamage(-10),90);
 assert.ok((270/PLASMA.cadence)/(28/.095)>1.6,'sustained direct-hit damage exceeds the previous twin gun by over 60%');
});

test('Helios plasma destroys fighters, splashes groups and respects cover',async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1100,height:780}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto('http://localhost:5174/?test');await page.locator('#loading').waitFor({state:'detached',timeout:60000});await page.click('[data-activity=combat]');
 await page.click('[data-world=space]');await page.click('[data-difficulty=ace]');await page.click('[data-controls=mouse]');await page.click('[data-activity=combat]');await page.click('#launch-btn');await page.mouse.move(550,366);
 assert.equal(await page.locator('#slim-weapon-name').innerText(),'HELIOS PLASMA');
 const result=await page.evaluate(()=>{
  const t=window.__testFlight;t.state.mode='paused';t.state.lastDamage=1e8;t.state.speed=t.state.targetSpeed=0;
  t.player.position.set(0,0,0);t.player.quaternion.identity();t.gentleFlight.reset();t.mouse.x=t.mouse.y=0;t.updateFlight(0);
  t.pickups.forEach(p=>p.mesh.position.set(2500,1500,2500));
  const offsets=[[0,0,-120],[10,0,-120],[80,0,-120],[200,0,-250]];
  const originals=[...t.enemies];originals.forEach((e,i)=>{e.mesh.position.fromArray(offsets[i]);e.hp=e.maxHp=60;e.speed=0;e.fireTimer=999;});
  t.state.ammo=240;t.state.fireCooldown=t.state.reload=0;
  const shots=t.state.totalShots;t.firePlayer();const cost=240-t.state.ammo;
  const bolt=t.bullets.find(b=>b.plasma);const visuals=bolt.mesh.children.length;const size=t.PLASMA.boltRadius;
  t.firePlayer();const cadence=t.state.totalShots===shots+1;
  t.step(.32);
  const grouped={direct:originals[0].dead,splash:originals[1].dead,outside:originals[2].hp===60,hits:t.state.lastBlast.hits.length};
  t.flightAudio.setEnabled(false);
  // One long simulation step crosses both cover and a ship: the rock must win.
  const covered=originals[2];covered.hp=covered.maxHp=500;covered.mesh.position.set(0,0,-140);
  const rock={pos:t.player.position.clone().set(0,0,-65),r:14};t.rocks.push(rock);
  t.state.fireCooldown=0;t.firePlayer();t.updateBullets(.4);
  const blocked=covered.hp===500&&t.state.lastBlast.position[2]>-80&&t.state.lastBlast.hits.length===0;
  covered.mesh.position.set(0,0,-80);t.detonatePlasma(t.player.position.clone().set(0,0,-50));
  const coverBlocksSplash=covered.hp===500;
  t.rocks.pop();t.detonatePlasma(t.player.position.clone().set(0,0,-50));const uncovered=covered.hp<500;
  // An incomplete group of cells must also auto-reload, not jam at 1–3 ammo.
  t.state.ammo=3;t.state.fireCooldown=t.state.reload=0;t.firePlayer();const autoReload=t.state.reload>0;t.step(3.3);
  const refill=t.state.ammo>=150;
  while(t.state.wave<4){t.eliminateWave();t.step(7.2);}
  const boss=t.state.boss;boss.mesh.position.set(0,0,-160);boss.speed=0;boss.fireTimer=999;t.state.ammo=360;t.state.reload=t.state.fireCooldown=0;
  t.firePlayer();t.step(.6);const bossDamage=boss.maxHp-boss.hp;
  let bossShots=1;while(!boss.dead&&bossShots<12){t.firePlayer();t.step(.6);bossShots++;}
  t.state.mode='paused';return {cost,visuals,size,cadence,grouped,blocked,coverBlocksSplash,uncovered,autoReload,refill,bossDamage,bossDefeated:boss.dead,bossShots};
 });
 assert.equal(result.cost,4);assert.ok(result.visuals>=6);assert.ok(result.size>1);
 assert.equal(result.cadence,true);assert.equal(result.grouped.direct,true);assert.equal(result.grouped.splash,true);assert.equal(result.grouped.outside,true);assert.equal(result.grouped.hits,2);
 for(const key of ['blocked','coverBlocksSplash','uncovered','autoReload','refill','bossDefeated'])assert.equal(result[key],true,key);
 assert.equal(result.bossDamage,270);assert.equal(result.bossShots,9);
 // Capture a live bolt using the actual gameplay weapon, not a separate mock asset.
 await page.evaluate(()=>{
  const t=window.__testFlight;t.state.mode='paused';t.state.time=6;t.state.ammo=240;t.state.fireCooldown=t.state.reload=0;
  t.firePlayer();t.updateBullets(.07);t.step(.001);t.fighterFX.update(0,t.state,t.player.position.clone().set(0,0,0));document.getElementById('notification').classList.remove('visible');
 });
 await page.screenshot({path:'tests/screenshots/helios-plasma.png'});
 assert.deepEqual(errors,[]);console.log('HELIOS CHECKS',result);await browser.close();
});

test('city segment collisions include building faces and padding',async()=>{
 const {boxEntry}=await import('../src/lagos-world.js');const {Box3}=await import('three');
 const box=new Box3(new Vector3(-10,0,-80),new Vector3(10,90,-60));
 assert.equal(boxEntry(new Vector3(0,50,0),new Vector3(0,50,-200),box),.3);
 assert.equal(boxEntry(new Vector3(20,50,0),new Vector3(20,50,-200),box),Infinity);
 assert.equal(boxEntry(new Vector3(0,100,0),new Vector3(0,100,-200),box),Infinity);
 assert.equal(boxEntry(new Vector3(0,50,0),new Vector3(0,50,-200),box,5),.275);
 assert.equal(boxEntry(new Vector3(0,50,-70),new Vector3(0,50,-70),box),0);
});

test('Lagos hangar, persistent functional loadouts, charged beam and city combat',async()=>{
 test.setTimeout(240000);
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1100,height:780}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const state=()=>page.evaluate(()=>window.__deadlight.getState());
 await page.goto('http://localhost:5174/?test');await page.locator('#loading').waitFor({state:'detached',timeout:60000});await page.click('[data-activity=combat]');
 assert.equal((await state()).profile.world,'lagos');assert.equal((await state()).mode,'menu');
 assert.ok((await state()).world.buildings>1000);assert.equal((await state()).world.bridges,3);
 assert.ok(await page.locator('#hangar').isVisible());
 await page.screenshot({path:'tests/screenshots/lagos-hangar.png'});
 // All configuration remains usable without horizontal overflow on a phone.
 await page.setViewportSize({width:375,height:812});
 const mobile=await page.evaluate(()=>({overflow:document.getElementById('hangar').scrollWidth>innerWidth,choices:[...document.querySelectorAll('[data-weapon],[data-fighter],[data-world]')].every(e=>e.getBoundingClientRect().width>30)}));
 assert.equal(mobile.overflow,false);assert.equal(mobile.choices,true);
 await page.screenshot({path:'tests/screenshots/lagos-hangar-mobile.png'});
 await page.setViewportSize({width:1100,height:780});
 await page.click('[data-fighter=kestrel]');await page.click('[data-weapon=rail]');await page.click('[data-difficulty=veteran]');
 await page.locator('#sensitivity').evaluate(e=>{e.value='1.2';e.dispatchEvent(new Event('input',{bubbles:true}));});
 await page.locator('#volume').evaluate(e=>{e.value='60';e.dispatchEvent(new Event('input',{bubbles:true}));});
 await page.reload();await page.locator('#loading').waitFor({state:'detached',timeout:60000});await page.click('[data-activity=combat]');
 const saved=(await state()).profile;assert.equal(saved.fighter,'kestrel');assert.equal(saved.weapon,'rail');assert.equal(saved.difficulty,'veteran');assert.equal(saved.sensitivity,1.2);assert.equal(saved.volume,.6);
 await page.click('[data-activity=combat]');await page.click('#launch-btn');await page.mouse.move(550,366);
 await page.evaluate(()=>{const t=window.__testFlight;t.profile.controls='arcade';t.updateHangar();});const rail=await page.evaluate(()=>{const t=window.__testFlight;t.state.mode='paused';t.state.ammo=240;t.state.fireCooldown=0;t.firePlayer();return {cost:240-t.state.ammo,count:t.bullets.filter(b=>b.friendly).length,cadence:t.state.fireCooldown,speed:t.state.targetSpeed};});
 assert.deepEqual(rail,{cost:1,count:2,cadence:.095,speed:72});assert.match(await page.locator('.ship-id strong').innerText(),/KESTREL/);
 await page.evaluate(()=>window.__testFlight.returnMenu());
 await page.click('[data-fighter=bastion]');await page.click('[data-weapon=scatter]');await page.click('[data-difficulty=ace]');await page.click('[data-activity=combat]');await page.click('#launch-btn');
 const scatter=await page.evaluate(()=>{const t=window.__testFlight;t.state.mode='paused';t.state.ammo=240;t.state.fireCooldown=0;t.firePlayer();const shots=t.bullets.filter(b=>b.friendly);t.state.mode='playing';t.state.shield=0;t.state.lastDamage=-100;t.damagePlayer(16);t.state.mode='paused';return {cost:240-t.state.ammo,count:shots.length,damage:shots.reduce((a,b)=>a+b.damage,0),hull:t.state.hull,speed:t.state.targetSpeed};});
 assert.equal(scatter.cost,3);assert.equal(scatter.count,5);assert.equal(scatter.damage,140);assert.equal(scatter.hull,90);assert.equal(scatter.speed,45);
 await page.evaluate(()=>window.__testFlight.returnMenu());await page.click('#hangar-reset');await page.click('[data-activity=combat]');await page.click('#launch-btn');await page.mouse.move(550,366);
 await page.evaluate(()=>{const t=window.__testFlight;t.state.lastDamage=1e8;t.state.time=6;t.step(.01);t.state.mode='paused';t.player.position.set(-250,400,1050);t.player.quaternion.identity();t.gentleFlight.reset();t.updateFlight(0);t.enemies.forEach((e,i)=>{e.mesh.position.copy(t.player.position).add(t.player.position.clone().set(0,0,-120-i*90));e.hp=e.maxHp=2000;e.speed=0;e.fireTimer=999;});t.state.ammo=240;t.state.fireCooldown=t.state.reload=0;t.updateCamera(1);t.state.mode='playing';});
 // Real pointer mapping: right hold charges without orbiting or firing the primary.
 await page.mouse.down({button:'right'});
 const charge=await page.evaluate(()=>{const t=window.__testFlight;t.chargedBeam.update(2.2,t.state);const shots=t.state.totalShots;t.firePlayer();return {charging:t.state.beamCharging,charge:t.state.beamCharge,orbit:t.mouse.orbit,blocked:t.state.totalShots===shots};});
 assert.equal(charge.charging,true);assert.equal(charge.charge,1);assert.equal(charge.orbit,false);assert.equal(charge.blocked,true);
 await page.mouse.up({button:'right'});
 const full=await page.evaluate(()=>{const t=window.__testFlight;t.state.mode='paused';t.step(.001);return {beam:t.chargedBeam.status(t.state),hp:t.enemies.map(e=>e.hp),ammo:t.state.ammo};});
 assert.equal(full.beam.lastShot.damage,900);assert.equal(full.beam.lastShot.cost,20);assert.equal(full.beam.lastShot.hits,4);assert.ok(full.beam.cooldown>7);assert.equal(full.ammo,220);assert.ok(full.hp.every(h=>h===1100));assert.ok(full.beam.activeBeams>0);
 await page.screenshot({path:'tests/screenshots/lagos-charged-beam.png'});
 const safety=await page.evaluate(()=>{
  const t=window.__testFlight,results={};t.state.mode='playing';results.cooldown=t.chargedBeam.begin(t.state)===false;
  t.state.beamCooldown=0;t.chargedBeam.begin(t.state);t.chargedBeam.update(.1,t.state);const ammo=t.state.ammo;t.chargedBeam.release(t.state);results.tap=t.state.ammo===ammo;
  t.chargedBeam.begin(t.state);t.chargedBeam.update(.8,t.state);t.toggleMap();results.map=!t.state.beamCharging&&t.state.mode==='map';t.toggleMap();
  t.state.beamCooldown=0;t.chargedBeam.begin(t.state);t.chargedBeam.update(1.1,t.state);t.chargedBeam.release(t.state);results.partial=t.state.lastBeam.damage===413&&t.state.lastBeam.cost===14;
  // A full-width AABB blocks the piercing beam before a contact behind it.
  t.state.beamCooldown=0;const box=t.lagos.obstacles[0].box.clone();box.min.copy(t.player.position).add(t.player.position.clone().set(-50,-50,-80));box.max.copy(t.player.position).add(t.player.position.clone().set(50,50,-60));t.rocks.push({box,pos:box.getCenter(t.player.position.clone()),r:50});
  const hp=t.enemies[0].hp;t.chargedBeam.begin(t.state);t.chargedBeam.update(2.2,t.state);t.chargedBeam.release(t.state);results.cover=t.enemies[0].hp===hp&&t.state.lastBeam.hits===0&&t.state.lastBeam.length<80;t.rocks.pop();
  t.state.beamCooldown=0;t.state.ammo=12;t.chargedBeam.begin(t.state);results.reload=t.state.reload>0&&!t.state.beamCharging;t.state.reload=0;t.state.ammo=240;
  // Physical city collision resolves out of the building rather than clipping through.
  const building=t.lagos.obstacles.find(o=>o.box.max.y>80&&o.box.max.y<180);t.player.position.copy(building.box.getCenter(t.player.position.clone()));t.state.lastDamage=-100;t.state.shield=100;t.updateFlight(0);results.collision=t.state.shield<100&&!building.contains(t.player.position);
  t.player.position.set(-250,2,1050);t.state.lastDamage=-100;t.updateFlight(0);results.ground=t.player.position.y>=17;
  t.state.mode='paused';return results;
 });
 for(const [key,value] of Object.entries(safety))assert.equal(value,true,key);
 await page.evaluate(()=>{const t=window.__testFlight;t.state.mode='playing';t.state.beamCooldown=0;t.state.reload=0;t.player.position.set(-250,350,1050);});
 await page.mouse.down({button:'middle'});assert.equal(await page.evaluate(()=>window.__testFlight.mouse.orbit),true);await page.mouse.up({button:'middle'});
 await page.mouse.down({button:'right'});await page.keyboard.press('Escape');assert.equal((await state()).beam.charging,false);await page.mouse.up({button:'right'});
 await page.click('#pause-hangar');assert.ok(await page.locator('#hangar').isVisible());
 await page.click('[data-world=space]');assert.equal((await state()).world.name,'space');await page.click('[data-activity=combat]');await page.click('#launch-btn');assert.equal((await state()).world.name,'space');assert.ok(Math.abs((await state()).position[1])<1);
 assert.deepEqual(errors,[]);console.log('LAGOS / LOADOUT / BEAM CHECKS',{saved,rail,scatter,full:full.beam.lastShot,safety});await browser.close();
});

test('muzzle origins follow scaled rotated recoiling airframes; Lagos has reflective water and moving street life',async()=>{
 test.setTimeout(150000);
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:960,height:720}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto('http://localhost:5174/?test');await page.locator('#loading').waitFor({state:'detached',timeout:60000});await page.click('[data-activity=combat]');
 const world=await page.evaluate(()=>{
  const t=window.__testFlight,w=t.lagos,life=w.life;
  life.update(0);
  const first=life.carBody.instanceMatrix.array.slice(0,16),boat=life.boats[0].boat.position.clone();life.update(12);
  return {stats:life.stats,trafficMoved:first.some((v,i)=>v!==life.carBody.instanceMatrix.array[i]),boatMoved:boat.distanceTo(life.boats[0].boat.position)>1,water:w.water.material.name,normal:w.water.material.uniforms.normalSampler.value.image?.width>0,reflection:w.water.userData.reflectionResolution};
 });
 assert.equal(world.trafficMoved,true);assert.equal(world.boatMoved,true);assert.ok(world.stats.traffic>=200);assert.equal(world.stats.boats,18);assert.ok(world.stats.parks>=3);assert.equal(world.stats.stadium,true);assert.equal(world.normal,true);assert.equal(world.reflection,512);
 await page.click('[data-world=space]');await page.click('[data-activity=combat]');await page.click('#launch-btn');
 const checks=await page.evaluate(()=>{
  const t=window.__testFlight,results=[];t.state.mode='paused';t.enemies.forEach(e=>e.mesh.position.set(4500,3000,-4500));
  for(const fighter of ['wraith','kestrel','bastion'])for(const weapon of ['plasma','rail','scatter','vulcan','lance']){
   t.profile.fighter=fighter;t.profile.weapon=weapon;t.updateHangar();t.player.position.set(600,450,1000);t.gentleFlight.yaw=.6;t.gentleFlight.pitch=.2;t.gentleFlight.bank=-.15;t.updateFlight(0);
   t.state.ammo=240;t.state.fireCooldown=t.state.reload=0;const old=t.bullets.length;t.firePlayer();const added=t.bullets.slice(old);
   const expected=weapon==='rail'?[-1,1].map(side=>t.fighterFX.muzzleWorld(t.player.position.clone(),side)):weapon==='vulcan'?[t.fighterFX.muzzleWorld(t.player.position.clone(),t.state.totalShots%2?-1:1)]:[t.fighterFX.muzzleWorld()];
   const error=Math.max(...added.map((b,i)=>b.previous.distanceTo(expected[weapon==='rail'?i:0])));
   t.fighterFX.update(0,t.state,t.player.position.clone().set(0,0,0));
   const flashes=t.fighterFX.muzzles.filter(m=>m.sprite.visible);
   results.push({fighter,weapon,error,flashCount:flashes.length,flashesCorrect:flashes.every(m=>m.type===(['rail','vulcan'].includes(weapon)?'rail':'plasma'))});
   t.state.mode='playing';t.chargedBeam.reset(t.state);t.chargedBeam.begin(t.state);t.chargedBeam.update(2.2,t.state);const origin=t.fighterFX.muzzleWorld();t.chargedBeam.release(t.state);
   const beam=t.chargedBeam.shots[0];results[results.length-1].beamError=beam.group.position.distanceTo(origin);
   t.player.position.x+=15;t.gentleFlight.yaw+=.05;t.updateFlight(0);t.chargedBeam.syncVisuals();results[results.length-1].trackingError=beam.group.position.distanceTo(t.fighterFX.muzzleWorld());
   t.state.mode='paused';
  }
  return results;
 });
 for(const c of checks){assert.ok(c.error<1e-6,`${c.fighter}/${c.weapon}: shot exits its physical barrel`);assert.equal(c.flashesCorrect,true);assert.equal(c.flashCount,c.weapon==='rail'?4:2);assert.ok(c.beamError<1e-6);assert.ok(c.trackingError<1e-6);}
 assert.deepEqual(errors,[]);console.log('MUZZLE / LIVING CITY CHECKS',{world,origins:checks});await browser.close();
});

test('arcade keyboard flight responds decisively, ignores the pointer, stops yaw and auto-levels',async()=>{
 const {ArcadeFlight}=await import('../src/arcade-flight.js');const f=new ArcadeFlight(),ship=new Group(),mouse={x:1,y:-1,orbit:false},keys=new Set();
 for(let i=0;i<60;i++)f.update(ship,mouse,keys,1/60);assert.equal(f.yaw,0);assert.equal(f.pitch,0,'mouse cannot accidentally steer the arcade jet');
 keys.add('KeyA');for(let i=0;i<60;i++)f.update(ship,mouse,keys,1/60);assert.ok(f.yaw>1.35,'left is a decisive turn, not slow drifting');
 keys.clear();const yaw=f.yaw;for(let i=0;i<10;i++)f.update(ship,mouse,keys,1/60);assert.equal(f.yaw,yaw,'releasing A stops turning immediately');
 keys.add('KeyD');for(let i=0;i<60;i++)f.update(ship,mouse,keys,1/60);assert.ok(Math.abs(f.yaw)<.01,'right turn is symmetric');
 keys.clear();keys.add('KeyW');for(let i=0;i<120;i++)f.update(ship,mouse,keys,1/60);assert.equal(f.pitch,.85);assert.ok(Math.abs(f.bank)<=.4);
 keys.clear();for(let i=0;i<240;i++)f.update(ship,mouse,keys,1/60);assert.ok(Math.abs(f.pitch)<.002);assert.ok(Math.abs(f.bank)<.001);
 keys.add('KeyS');for(let i=0;i<120;i++)f.update(ship,mouse,keys,1/60);assert.equal(f.pitch,-.85);
});

test('automatic seeker checks line of sight and cycles targets; detail is ready ahead of arrival',async()=>{
 const {TargetLock}=await import('../src/target-lock.js'),{DetailBudget}=await import('../src/detail-budget.js'),{Sphere}=await import('three');
 let blocked=false,tones=0;const t=new TargetLock(()=>blocked?.5:Infinity,()=>tones++),player=new Group();
 const enemies=[-40,60].map(x=>({mesh:new Group(),speed:0,dead:false}));enemies.forEach(e=>e.mesh.position.set(enemies.indexOf(e)?60:-40,0,-500));
 t.update(.5,player,enemies);assert.equal(t.locked,false);t.update(.4,player,enemies);assert.equal(t.locked,true);assert.equal(tones,1);
 const first=t.target;t.cycle(player,enemies);assert.notEqual(t.target,first);assert.equal(t.locked,false);t.update(.9,player,enemies);assert.equal(t.locked,true);
 blocked=true;t.update(.05,player,enemies);assert.equal(t.locked,false);assert.equal(t.blocked,true);
 blocked=false;enemies.forEach(e=>e.mesh.position.z=400);t.reset();t.update(1,player,enemies);assert.equal(t.target,null,'targets behind the jet do not magically lock');
 const chunks=[100,2100,5000].map(z=>({visible:false,geometry:{boundingSphere:new Sphere(new Vector3(0,0,-z),100)}})),budget=new DetailBudget(chunks),direction=new Vector3(0,0,-1);
 budget.update(new Vector3(),direction,24);assert.equal(chunks[0].visible,true);assert.equal(chunks[1].visible,false);assert.equal(chunks[2].visible,false);
 budget.update(new Vector3(),direction,190);assert.equal(chunks[1].visible,true,'boost restores an upcoming region while it is still 2.1 km away');assert.equal(chunks[2].visible,false);assert.equal(budget.status().lookAhead,950);
});

test('arcade keys, guided missiles, rockets, primary cycling and stealth loadout',async()=>{
 test.setTimeout(180000);
 const browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1100,height:780}}),errors=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.goto('http://localhost:5174/?test');await page.locator('#loading').waitFor({state:'detached',timeout:60000});await page.click('[data-activity=combat]');
 await page.click('[data-controls=arcade]');assert.equal(await page.locator('[data-controls=arcade]').getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('[data-weapon]').count(),5);assert.equal(await page.evaluate(()=>window.__deadlight.getState().airframe.style),'modern-stealth');
 await page.click('[data-activity=combat]');await page.click('#launch-btn');await page.mouse.move(550,366);
 assert.equal(await page.evaluate(()=>window.__deadlight.getState().flight.mode),'keyboard-arcade');
 // Real key events enter the arcade controller; deterministic steps separate input from renderer speed.
 await page.keyboard.down('KeyA');const left=await page.evaluate(()=>{const t=window.__testFlight;t.state.mode='paused';for(let i=0;i<30;i++)t.updateFlight(1/60);return t.gentleFlight.yaw;});await page.keyboard.up('KeyA');assert.ok(left>.55);
 await page.evaluate(()=>{const t=window.__testFlight;t.state.mode='playing';t.gentleFlight.reset();});await page.keyboard.down('KeyD');const right=await page.evaluate(()=>{const t=window.__testFlight;t.state.mode='paused';for(let i=0;i<30;i++)t.updateFlight(1/60);return t.gentleFlight.yaw;});await page.keyboard.up('KeyD');assert.ok(right<-.55);
 await page.evaluate(()=>{
  const t=window.__testFlight;t.state.mode='paused';t.state.time=6;t.state.lastDamage=1e8;t.gentleFlight.reset();t.player.position.set(-250,420,1050);t.updateFlight(0);t.updateCamera(1);t.state.missileCooldown=0;t.targeting.reset();
  t.enemies.forEach((e,i)=>{e.mesh.position.copy(t.player.position).add(t.player.position.clone().set(i===0?55:i===1?-110:4000+i*400,0,i<2?-500-i*100:-4000));e.hp=e.maxHp=1000;e.speed=i===0?25:0;e.fireTimer=999;});
 });
 const blockedLaunch=await page.evaluate(()=>{const t=window.__testFlight;t.state.mode='playing';const ok=t.missiles.fire('guided',t.state,t.targeting);t.state.mode='paused';return {ok,count:t.state.missiles};});
 assert.deepEqual(blockedLaunch,{ok:false,count:8});
 await page.evaluate(()=>{const t=window.__testFlight;t.targeting.update(.9,t.player,t.enemies);t.step(.001);document.getElementById('notification').classList.remove('visible');});
 assert.equal(await page.evaluate(()=>window.__deadlight.getState().targeting.locked),true);
 assert.equal(await page.locator('#lock-state').innerText(),'TARGET LOCKED');
 await page.screenshot({path:'tests/screenshots/stealth-target-lock.png'});
 await page.evaluate(()=>window.__testFlight.state.mode='playing');await page.keyboard.press('KeyF');
 const launch=await page.evaluate(()=>{const t=window.__testFlight;t.state.mode='paused';const count=t.state.missiles;t.step(.4);return {count,active:t.missiles.shots.length,homing:t.missiles.shots[0]?.direction.x};});
 assert.equal(launch.count,7);assert.equal(launch.active,1);assert.ok(launch.homing>0,'guided missile turns toward a moving off-center target');
 await page.screenshot({path:'tests/screenshots/stealth-missile-launch.png'});
 const impact=await page.evaluate(()=>{const t=window.__testFlight;t.step(2.6);return {hp:t.enemies[0].hp,last:t.state.lastOrdnance};});
 assert.equal(impact.hp,555);assert.equal(impact.last.kind,'guided');assert.equal(impact.last.hit,true);
 const ordnance=await page.evaluate(()=>{
  const t=window.__testFlight,results={};t.state.mode='playing';t.state.rocketCooldown=0;t.targeting.reset();const e=t.enemies[0];e.mesh.position.copy(t.player.position).add(t.player.position.clone().set(0,0,-120));e.speed=0;e.hp=e.maxHp=1000;
  results.rocketLaunched=t.missiles.fire('rocket',t.state,t.targeting);results.rocketCooldown=t.missiles.fire('rocket',t.state,t.targeting)===false;t.step(.95);results.rocketHit=e.hp===835;
  e.mesh.position.copy(t.player.position).add(t.player.position.clone().set(0,0,-180));e.hp=1000;t.targeting.reset();t.targeting.update(1,t.player,t.enemies);t.state.missileCooldown=0;results.locked=t.targeting.locked;t.missiles.fire('guided',t.state,t.targeting);
  const box=t.lagos.obstacles[0].box.clone();box.min.copy(t.player.position).add(t.player.position.clone().set(-70,-50,-80));box.max.copy(t.player.position).add(t.player.position.clone().set(70,50,-60));t.rocks.push({box,pos:box.getCenter(t.player.position.clone()),r:70});t.step(1);results.cover=e.hp===1000&&!t.state.lastOrdnance.hit;t.rocks.pop();
  t.state.missiles=t.state.rockets=0;t.createPickup(t.player.position.clone(),'supply');t.step(.1);results.supply=t.state.missiles===2&&t.state.rockets===6;
  t.targeting.reset();t.state.mode='paused';return results;
 });
 for(const [key,result] of Object.entries(ordnance))assert.equal(result,true,key);
 const primaries=await page.evaluate(()=>{
  const t=window.__testFlight,result={};t.enemies.forEach(e=>e.mesh.position.set(5000,2000,-5000));t.targeting.reset();
  for(const weapon of ['vulcan','lance']){t.profile.weapon=weapon;t.updateHangar();t.state.ammo=240;t.state.fireCooldown=t.state.reload=0;const count=t.bullets.length;t.firePlayer();const b=t.bullets[t.bullets.length-1];result[weapon]={cost:240-t.state.ammo,count:t.bullets.length-count,damage:b.damage};}
  t.state.mode='playing';t.profile.weapon='plasma';return result;
 });
 assert.deepEqual(primaries.vulcan,{cost:1,count:1,damage:20});assert.deepEqual(primaries.lance,{cost:6,count:1,damage:320});
 const types=new Set();for(let i=0;i<5;i++){await page.keyboard.press('KeyX');types.add(await page.evaluate(()=>window.__deadlight.getState().weapon.type));}assert.equal(types.size,5);
 await page.evaluate(()=>{const t=window.__testFlight;t.state.rocketCooldown=0;});await page.keyboard.press('KeyG');await page.keyboard.press('Escape');
 const frozen=await page.evaluate(()=>window.__testFlight.missiles.shots.map(s=>s.mesh.position.toArray()));await page.waitForTimeout(500);assert.deepEqual(await page.evaluate(()=>window.__testFlight.missiles.shots.map(s=>s.mesh.position.toArray())),frozen);
 await page.click('#restart-btn');assert.equal(await page.evaluate(()=>window.__deadlight.getState().ordnance.missiles),8);assert.equal(await page.evaluate(()=>window.__deadlight.getState().ordnance.active),0);
 assert.deepEqual(errors,[]);console.log('ARCADE / MISSILE CHECKS',{left,right,launch,impact,ordnance,primaries});await browser.close();
});
