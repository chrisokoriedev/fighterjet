import {chromium} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1200,height:800}}),errors=[];
page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
try{
 await page.goto('http://localhost:5174/?test');await page.waitForFunction(()=>!!window.__testFlight,null,{timeout:90000});await page.locator('#loading').waitFor({state:'detached',timeout:90000});
 await page.evaluate(()=>{const r=window.__deadlight.renderer,set=r.setPixelRatio.bind(r);r.setPixelRatio=n=>set(Math.min(.6,n));r.setPixelRatio(.6);const t=window.__testFlight;t.profile.activity='combat';t.profile.world='lagos';t.updateHangar();});
 await page.selectOption('#render-quality','cinematic');
 let state=await page.evaluate(()=>window.__deadlight.getState());assert.equal(state.visuals.preset,'cinematic');assert.equal(state.visuals.bloom,true);assert.equal(state.visuals.sunShadows,true);assert.equal(state.visuals.shadowResolution,2048);assert.ok(state.world.surfaces.city>0);assert.ok(state.world.surfaces.space>0);assert.ok(state.world.surfaces.fighter>0);
 await page.evaluate(()=>{const t=window.__testFlight;t.visualDirector.slow=0;t.startGame();t.state.mode='paused';document.getElementById('overlay').classList.add('hidden');for(const e of t.enemies){e.mesh.visible=false;e.tag.remove();}t.enemies.length=0;});
 // Force a genuine cinematic render, including the terrain onBeforeCompile shader.
 await page.evaluate(()=>{const t=window.__testFlight;t.visualDirector.configure('cinematic','lagos');t.visualDirector.slow=0;t.player.position.set(-3700,760,800);t.gentleFlight.yaw=.25;t.gentleFlight.pitch=-.10;t.gentleFlight.bank=0;t.updateFlight(0);for(let i=0;i<24;i++)t.updateCamera(.1);t.visualDirector.update(.016,t.player.position,60);t.visualDirector.render(.016);});
 await page.screenshot({path:'tests/screenshots/upgraded-cinematic-lagos.png',timeout:90000});
 // Match-map controls must work while offline simulation stays paused.
 await page.evaluate(()=>{const t=window.__testFlight;t.state.mode='playing';t.toggleMap();});assert.equal((await page.evaluate(()=>window.__deadlight.getState())).radar.northUp,true);
 const box=await page.locator('#radar-canvas').boundingBox();await page.mouse.click(box.x+box.width*.65,box.y+box.height*.35);
 state=await page.evaluate(()=>window.__deadlight.getState());assert.equal(state.radar.northUp,true);assert.ok(state.radar.waypoint);assert.equal(state.mapOpen,true);assert.equal(state.mode,'map');assert.ok(state.radar.waypoint[1]>90);
 await page.screenshot({path:'tests/screenshots/upgraded-navigation-map.png',timeout:90000});await page.click('#map-clear-nav');assert.equal((await page.evaluate(()=>window.__deadlight.getState())).radar.waypoint,null);await page.keyboard.press('KeyN');assert.equal((await page.evaluate(()=>window.__deadlight.getState())).radar.northUp,false);
 // Pure fixed-step control comparison, independent of the frame rate.
 const precision=await page.evaluate(async()=>{const {BankedFlight}=await import('/src/banked-flight.js');const t=window.__testFlight,p=t.player.clone(),full=new BankedFlight(),fine=new BankedFlight();for(let i=0;i<180;i++){full.update(p,{x:.8,y:.4},new Set(),1/60,1,100,100);fine.update(p,{x:.8,y:.4},new Set(['KeyZ']),1/60,1,100,100);}return {full:full.status(),fine:fine.status()};});assert.ok(Math.abs(precision.fine.bank)<Math.abs(precision.full.bank)*.6);assert.equal(precision.fine.precision,true);
 // Stress new pools and ensure costs cannot grow with total shots.
 const pool=await page.evaluate(()=>{const t=window.__testFlight,fx=t.combatVFX,p=t.player.position.clone(),d=p.clone().set(0,0,-1);for(let i=0;i<300;i++){fx.fire(p,d,'vulcan');fx.impact(p,'blast');}fx.update(.03,true);const active=fx.status();for(let i=0;i<200;i++)fx.update(.03,true);return {active,settled:fx.status()};});assert.equal(pool.active.sparks,160);assert.equal(pool.active.smoke,40);assert.equal(pool.settled.sparks,0);assert.equal(pool.settled.smoke,0);
 // Actual primary still starts exactly at its physical muzzle.
 const muzzle=await page.evaluate(()=>{const t=window.__testFlight;t.toggleMap();t.state.mode='paused';t.profile.weapon='plasma';t.fighterFX.weapon='plasma';t.state.fireCooldown=0;t.state.reload=0;t.state.ammo=240;t.state.weaponsLocked=false;t.firePlayer();const b=t.bullets.at(-1);return {distance:b.mesh.position.distanceTo(t.fighterFX.muzzleWorld()),vfx:t.combatVFX.status()};});assert.ok(muzzle.distance<.0001);assert.ok(muzzle.vfx.shots>300);
 // Every quality can be selected repeatedly without stale render targets; test the fallback too.
 await page.evaluate(()=>window.__testFlight.returnMenu());await page.selectOption('#render-quality','performance');state=await page.evaluate(()=>window.__deadlight.getState());assert.equal(state.visuals.sunShadows,false);assert.equal(state.visuals.bloom,false);assert.equal(state.profile.quality,'performance');
 await page.selectOption('#render-quality','cinematic');const fallback=await page.evaluate(()=>{const t=window.__testFlight;for(let i=0;i<100;i++)t.visualDirector.update(.08,t.player.position,18);return t.visualDirector.status();});assert.equal(fallback.effective,'performance');assert.equal(fallback.bloom,false);
 await page.selectOption('#render-quality','balanced');await page.check('#invert-pitch');assert.equal((await page.evaluate(()=>window.__deadlight.getState())).profile.invertY,true);const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('deadlight-hangar-v1')));assert.equal(saved.quality,'balanced');assert.equal(saved.invertY,true);
 // Render the space materials with cinematic postprocessing as well.
 await page.evaluate(()=>{const t=window.__testFlight;t.profile.world='space';t.profile.activity='endless';t.profile.invertY=false;t.profile.quality='cinematic';t.updateHangar();t.startGame();t.state.mode='paused';t.visualDirector.slow=0;for(let i=0;i<24;i++)t.updateCamera(.1);t.visualDirector.render(.016);});await page.screenshot({path:'tests/screenshots/upgraded-space-render.png',timeout:90000});
 assert.deepEqual(errors,[]);console.log('WORLD UPGRADE PASSED',JSON.stringify({materials:state.world.surfaces,precision:{fullBank:precision.full.bank,fineBank:precision.fine.bank},pools:pool.active,muzzleError:muzzle.distance,fallback,errors}));
}finally{await browser.close();}
