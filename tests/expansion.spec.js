import {test,chromium} from '@playwright/test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {BankedFlight} from '../src/banked-flight.js';
import {DestructibleSpace} from '../src/destructible-space.js';

test('banked flight rolls into turns, coordinates yaw, keeps inertia and rolls out smoothly',()=>{
 const model=new BankedFlight(),jet=new THREE.Group(),mouse={x:1,y:0,orbit:false},keys=new Set();model.update(jet,mouse,keys,1/60,1,100);assert.ok(model.bank<0);assert.ok(Math.abs(model.yaw)<.001,'yaw cannot jump before bank develops');
 for(let i=0;i<120;i++)model.update(jet,mouse,keys,1/60,1,100);assert.ok(model.bank<-.9);assert.ok(model.yaw<-.5);assert.ok(model.gForce>2);assert.ok(model.drag>.1);
 mouse.x=0;for(let i=0;i<240;i++)model.update(jet,mouse,keys,1/60,1,100);assert.ok(Math.abs(model.bank)<.005);const heading=model.yaw;for(let i=0;i<60;i++)model.update(jet,mouse,keys,1/60,1,100);assert.ok(Math.abs(model.yaw-heading)<.005);
 const slow=new BankedFlight(),fast=new BankedFlight();for(let i=0;i<180;i++){slow.update(jet,{x:1,y:0},keys,1/60,1,80);fast.update(jet,{x:1,y:0},keys,1/60,1,180);}assert.ok(Math.abs(slow.yaw)>Math.abs(fast.yaw)*1.8);
 keys.add('KeyW');for(let i=0;i<60;i++)model.update(jet,mouse,keys,1/60,1,100);assert.ok(model.pitch>.4);assert.equal(model.status().coordinated,true);
});
test('destructible asteroid pool hides collisions, fragments, recycles and resets without growing',()=>{
 const root=new THREE.Group(),geometry=new THREE.IcosahedronGeometry(1,0),material=new THREE.MeshBasicMaterial(),mesh=new THREE.InstancedMesh(geometry,material,2);root.add(mesh);
 const rocks=[0,1].map(i=>({pos:new THREE.Vector3(i*100,0,-100),r:10,index:i,mesh,scale:new THREE.Vector3(10,10,10),rot:new THREE.Euler()}));const field=new DestructibleSpace(root,rocks,[geometry,geometry,geometry],[material,material,material],{emit(){},explode(){}});field.active=true;
 const a=new THREE.Vector3(0,0,0),b=new THREE.Vector3(0,0,-200);assert.equal(field.hit(a,b).rock,rocks[0]);assert.equal(field.damage(rocks[0],200),true);assert.equal(field.hit(a,b).t,Infinity);assert.equal(field.destroyed,1);assert.equal(field.fragments.length,4);
 field.update(30,a,true);assert.ok(rocks[0].active);assert.ok(rocks[0].pos.distanceTo(a)>800);assert.equal(field.fragments.length,0);
 for(let i=0;i<100;i++){field.damage(rocks[i%2],999);field.update(30,a,true);}assert.equal(field.rocks.length,2);assert.ok(root.children.length<=75);field.reset();assert.equal(field.destroyed,0);assert.equal(rocks[0].hp,rocks[0].maxHp);assert.ok(rocks[0].pos.equals(new THREE.Vector3(0,0,-100)));assert.equal(root.children.length,1);
});

test('endless space weapons destroy physical rocks, damage matters, respawn and endless recycling work',async()=>{
 test.setTimeout(240000);const browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const page=await browser.newPage({viewport:{width:1000,height:760}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 try{await page.goto('http://localhost:5174/?test');await page.locator('#loading').waitFor({state:'detached',timeout:60000});await page.click('[data-activity=endless]');assert.equal(await page.locator('[data-world=lagos]').isDisabled(),true);await page.evaluate(()=>{document.querySelector('#launch-btn').click();window.__testFlight.state.mode='paused';});await page.mouse.move(500,380);
 const initial=await page.evaluate(()=>window.__deadlight.getState());assert.equal(initial.profile.world,'space');assert.equal(initial.flight.mode,'fly-by-wire');assert.equal(initial.endless.active,true);assert.equal(initial.asteroids.capacity,305);assert.equal(initial.enemies,3);
 const checks=await page.evaluate(()=>{
 const t=window.__testFlight,out={},rock=t.asteroidField.rocks[0];t.player.position.set(0,600,0);t.gentleFlight.reset();t.player.quaternion.identity();t.mouse.x=t.mouse.y=0;t.state.mode='playing';t.state.speed=t.state.targetSpeed=110;t.updateFlight(0);
 // Relocate one real instanced rock into a clear weapon corridor and test projectile collision.
 for(const r of t.asteroidField.rocks){if(r!==rock&&r.pos.distanceTo(t.player.position)<600){r.pos.x+=1500;t.asteroidField.sync(r);}}
 rock.pos.copy(t.player.position).add(new (t.player.position.constructor)(0,0,-140));rock.hp=50;rock.active=true;t.asteroidField.sync(rock);const dir=t.player.position.clone().set(0,0,-1);t.createBullet(t.player.position.clone(),dir,true,1000,100);for(let i=0;i<30;i++)t.updateBullets(1/60);out.bullet=!rock.active;
 rock.active=true;rock.hp=90;t.asteroidField.sync(rock);t.profile.weapon='plasma';t.createPlasma(t.player.position.clone(),dir);for(let i=0;i<60;i++)t.updateBullets(1/60);out.plasma=!rock.active;
 rock.active=true;rock.hp=80;t.asteroidField.sync(rock);t.asteroidField.beam(t.player.position,rock.pos.clone().addScaledVector(dir,100),900,6);out.beam=!rock.active;
 rock.active=true;rock.hp=80;t.asteroidField.sync(rock);t.asteroidField.blast(rock.pos,445,38);out.explosion=!rock.active;
 t.state.shield=0;t.state.hull=100;t.state.lastDamage=-100;t.damagePlayer(70);t.fighterFX.update(.1,t.state,t.player.position.clone().set(0,0,0));out.hull=t.state.hull<100;out.scorches=t.fighterFX.status().scorches>0;for(let i=0;i<120;i++)t.updateFlight(1/60);const damagedSpeed=t.state.speed;t.state.hull=100;for(let i=0;i<120;i++)t.updateFlight(1/60);out.performance=t.state.speed>damagedSpeed+10;
 t.state.lastDamage=-100;t.damagePlayer(9999);out.dead=t.state.respawn>0&&!t.player.visible&&t.state.mode==='playing';for(let i=0;i<241;i++)t.tickRespawn(1/60);out.respawn=t.state.hull===100&&t.state.invulnerable>0&&t.player.visible;
 const hull=t.state.hull;t.damagePlayer(9999);out.protection=t.state.hull===hull;
 const count=t.enemies.length;t.damageEnemy(t.enemies[0],99999);t.endless.spawnTimer=0;t.updateEnemies(.01);t.updateEndless(.01);out.recurrence=t.enemies.length>=count&&t.state.intermission===0&&t.state.victoryPending===0;
 t.player.position.set(14000,600,0);t.updateEndless(.1);out.origin=t.player.position.length()<3000&&t.endless.origin.length()>12000;t.asteroidField.update(30,t.player.position,true);out.pool=t.asteroidField.rocks.length===305&&t.asteroidField.rocks.every(r=>r.pos.distanceTo(t.player.position)<2800);
 t.state.mode='paused';return out;});console.log('ENDLESS CHECKS',checks);for(const [key,value]of Object.entries(checks))assert.equal(value,true,key);
 await page.evaluate(()=>{const t=window.__testFlight;t.state.mode='playing';t.state.respawn=0;t.state.invulnerable=0;t.player.position.set(0,150,0);t.gentleFlight.reset();t.mouse.x=t.mouse.y=0;t.updateFlight(0);t.player.visible=true;t.state.hit=t.state.flash=t.state.shake=0;for(let i=0;i<12;i++)t.updateCamera(.1);});await page.keyboard.press('Escape');const before=await page.evaluate(()=>window.__deadlight.getState());await page.waitForTimeout(200);const after=await page.evaluate(()=>window.__deadlight.getState());assert.equal(after.time,before.time);assert.equal(after.asteroids.alive,before.asteroids.alive);await page.click('#resume-btn');await page.keyboard.press('Tab');assert.equal((await page.evaluate(()=>window.__deadlight.getState())).mode,'map');await page.keyboard.press('Tab');await page.keyboard.press('Escape');await page.evaluate(()=>document.getElementById('overlay').classList.add('hidden'));await page.screenshot({path:'tests/screenshots/endless-space-slim.png',timeout:60000});assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});

test('combat racers shoot each other, take hull damage, respawn and preserve checkpoints',async()=>{
 test.setTimeout(180000);const browser=await chromium.launch({headless:true,args:['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});const page=await browser.newPage({viewport:{width:1000,height:760}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{await page.goto('http://localhost:5174/?test');await page.locator('#loading').waitFor({state:'detached',timeout:60000});await page.evaluate(()=>{document.querySelector('#launch-btn').click();window.__testFlight.state.mode='paused';});
 const checks=await page.evaluate(()=>{const t=window.__testFlight,r=t.race,out={};t.state.mode='playing';t.firePlayer();out.countdownSafe=t.state.totalShots===0;t.advanceRaceFrame(2);t.advanceRaceFrame(1.1);out.hot=!t.state.weaponsLocked;
 const rival=r.rivals[0],g=r.track.gates[0];r.previous.copy(g.position).addScaledVector(g.normal,-5);t.player.position.copy(g.position).addScaledVector(g.normal,5);r.update(1/60);const gate=r.runner.nextGate,passed=r.runner.gatesPassed;
 t.state.shield=0;t.state.lastDamage=-100;t.damagePlayer(45);t.fighterFX.update(.1,t.state,t.player.position.clone().set(0,0,0));out.hull=t.state.hull<100&&t.fighterFX.status().scorches>0;const hull=t.state.hull;r.recover();out.recoverNoRepair=t.state.hull===hull;
 t.state.lastDamage=-100;t.damagePlayer(99999);out.playerDead=r.playerDisabled&&t.state.respawn>0;for(let i=0;i<241;i++)t.tickRespawn(1/60);out.playerRespawn=!r.playerDisabled&&t.player.visible&&r.runner.nextGate===gate&&r.runner.gatesPassed===passed;
 rival.invulnerableUntil=0;t.damageEnemy(rival,100);out.rivalHurt=rival.hp<rival.maxHp&&rival.hp>0;const distance=rival.distance;r.advanceRivals(.1);out.rivalSlower=rival.speed<rival.baseSpeed+38;
 const next=rival.runner.nextGate,count=rival.runner.gatesPassed;t.damageEnemy(rival,99999);out.rivalDead=rival.dead&&!rival.mesh.visible;for(let i=0;i<241;i++){r.elapsed+=1/60;r.advanceRivals(1/60);}out.rivalRespawn=!rival.dead&&rival.hp===rival.maxHp&&rival.runner.nextGate===next&&rival.runner.gatesPassed===count;
 // Real hostile projectile from a racer damages another racer, not just the player.
 const shooter=r.rivals[1],victim=r.rivals[2];shooter.dead=victim.dead=false;victim.invulnerableUntil=0;victim.shield=0;victim.hp=180;victim.mesh.position.set(0,700,-60);shooter.mesh.position.set(0,700,0);shooter.mesh.quaternion.identity();t.createBullet(shooter.mesh.position.clone(),new (t.player.position.constructor)(0,0,-1),false,650,35);t.bullets[t.bullets.length-1].owner=shooter;for(let i=0;i<12;i++)t.updateBullets(1/60);out.crossfire=victim.hp<180;
 shooter.fireTimer=0;victim.mesh.position.set(0,700,-150);t.player.position.set(900,800,0);const old=t.bullets.length;t.updateRaceCombat(.02);out.aiFire=t.bullets.length>old;
 r.respawnPlayer();t.player.visible=true;t.state.hit=t.state.flash=t.state.shake=0;for(let i=0;i<12;i++)t.updateCamera(.1);t.state.mode='paused';return out;});console.log('RACE COMBAT CHECKS',checks);for(const [key,value]of Object.entries(checks))assert.equal(value,true,key);assert.deepEqual(errors,[]);await page.screenshot({path:'tests/screenshots/combat-race-slim.png',timeout:60000});
 }finally{await browser.close();}
});

test('all match information stays slim and in corners at phone and desktop sizes',async({page})=>{
 await page.route('**/src/main.js',r=>r.fulfill({contentType:'application/javascript',body:''}));await page.goto('http://localhost:5174/');await page.addStyleTag({path:'src/style.css'});await page.evaluate(()=>{document.getElementById('loading')?.remove();document.getElementById('hangar').classList.add('hidden');document.body.classList.add('slim-hud-mode','race-mode');document.body.classList.remove('in-hangar');});
 for(const width of [375,680,1000,1440,1920]){await page.setViewportSize({width,height:850});const layout=await page.evaluate(()=>{const ids=['slim-match','slim-ship','slim-weapons','tactical-map'];return ids.map(id=>{const e=document.getElementById(id),b=e.getBoundingClientRect();return {id,left:b.left,right:b.right,top:b.top,bottom:b.bottom,height:b.height,width:b.width,overflow:e.scrollWidth>e.clientWidth+2,center:b.left<innerWidth*.5&&b.right>innerWidth*.5&&b.top<innerHeight*.5&&b.bottom>innerHeight*.5};});});for(const box of layout){assert.ok(box.left>=8&&box.right<=width-8,`${width}: ${box.id} inside viewport`);assert.equal(box.center,false);assert.equal(box.overflow,false);if(box.id.startsWith('slim'))assert.ok(box.height<90);}const area=layout.reduce((a,b)=>a+b.height*b.width,0);assert.ok(area/(width*850)<.25);}
});
