import {test,chromium} from '@playwright/test';import assert from 'node:assert/strict';
const args=['--no-sandbox','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'];
test('a new pilot gets the fighter controls: mouse stick, throttle, rudder, HUD, and the easy modes stay selectable',async()=>{
 test.setTimeout(240000);const browser=await chromium.launch({headless:true,args}),page=await browser.newPage({viewport:{width:1000,height:760}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto('http://localhost:5174/?test');await page.locator('#loading').waitFor({state:'detached',timeout:60000});
  assert.equal(await page.locator('[data-controls=fighter]').getAttribute('aria-pressed'),'true');for(const mode of ['pointer','banked','arcade','mouse'])assert.equal(await page.locator(`[data-controls=${mode}]`).count(),1);
  await page.click('[data-activity=combat]');await page.click('[data-world=lagos]');await page.evaluate(()=>{document.querySelector('#launch-btn').click();window.__testFlight.state.mode='paused';});
  // Real browser input, stepped flight: results do not depend on the speed of the test machine.
  const step=(seconds)=>page.evaluate(n=>{const t=window.__testFlight;t.state.mode='playing';for(let i=0;i<n*60;i++)t.updateFlight(1/60);t.state.mode='paused';const s=t.fighterFlight.status();return {bank:s.bank,pitch:s.pitch,yaw:s.yaw,g:s.gForce,target:t.state.targetSpeed,speed:t.state.speed,burner:t.state.boosting};},seconds);
  const reset=()=>page.evaluate(()=>{const t=window.__testFlight;t.keys.clear();t.mouse.x=t.mouse.y=0;t.gentleFlight.reset();t.player.quaternion.identity();t.player.position.set(-1180,500,1865);t.enemies.forEach(e=>e.mesh.position.set(-1180,500,4500));t.state.speed=t.state.targetSpeed=70;});
  // Keys only count while the game is running, so press them unpaused, then step the flight.
  const press=async code=>{await page.evaluate(()=>window.__testFlight.state.mode='playing');await page.keyboard.down(code);await page.evaluate(()=>window.__testFlight.state.mode='paused');};
  const pointer=async(x,y)=>{await page.evaluate(()=>window.__testFlight.state.mode='playing');await page.mouse.move(x,y);await page.evaluate(()=>window.__testFlight.state.mode='paused');};
  await reset();await pointer(900,380);let s=await step(.4);assert.ok(s.bank<-.25,`stick right rolls right: ${s.bank}`);
  await reset();await pointer(500,700);s=await step(.6);assert.ok(s.pitch>.1,`stick back raises the nose: ${s.pitch}`);
  await reset();await press('KeyD');s=await step(1);await page.keyboard.up('KeyD');assert.ok(s.yaw<-.1,`right rudder: ${s.yaw}`);
  await reset();await press('KeyW');s=await step(1);await page.keyboard.up('KeyW');assert.ok(s.target>72,`throttle up: ${s.target}`);
  await reset();await press('ShiftLeft');s=await step(1.5);await page.keyboard.up('ShiftLeft');assert.ok(s.burner&&s.speed>95,`afterburner: ${s.speed}`);
  const dive=await page.evaluate(()=>{const t=window.__testFlight;t.keys.clear();t.mouse.x=t.mouse.y=0;t.gentleFlight.reset();t.player.rotation.set(-1,0,0);t.player.position.set(-1180,420,1865);t.state.hull=t.state.shield=100;t.state.mode='playing';let low=1e9,saved=false;for(let i=0;i<600;i++){t.updateFlight(1/60);low=Math.min(low,t.player.position.y);saved||=t.fighterFlight.recovering;}t.state.mode='paused';return {low,saved,hull:t.state.hull};});assert.ok(dive.saved&&dive.low>17&&dive.hull===100,JSON.stringify(dive));
  const edge=await page.evaluate(()=>{const t=window.__testFlight,c=t.lagos.core;t.gentleFlight.reset();t.player.rotation.set(0,-Math.PI/2,0);t.player.position.set(c.x+c.radius-100,500,c.z);t.state.mode='playing';let far=0;for(let i=0;i<2400;i++){t.updateFlight(1/60);far=Math.max(far,Math.hypot(t.player.position.x-c.x,t.player.position.z-c.z));}t.state.mode='paused';return {far:far-c.radius,now:Math.hypot(t.player.position.x-c.x,t.player.position.z-c.z)-c.radius};});assert.ok(edge.far<900&&edge.now<200,`turned back at the edge: ${JSON.stringify(edge)}`);
  await page.evaluate(()=>{window.__testFlight.state.mode='playing';});await page.waitForFunction(()=>document.body.classList.contains('fighter-hud')&&!document.getElementById('fighter-hud').classList.contains('hidden'),null,{timeout:30000});
  assert.equal(await page.locator('#slim-flight-state').textContent().then(t=>['knots','shielded'].includes(t)),true);
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
});
