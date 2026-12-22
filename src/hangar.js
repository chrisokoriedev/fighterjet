export const AIRCRAFT={
 wraith:{name:'WRAITH–01',role:'Stealth air-superiority',hull:100,shield:100,speed:55,turn:1,color:0xb1bcba,scale:[1,1,1],description:'A dependable all-rounder. Balanced armor, handling and cruising speed.'},
 kestrel:{name:'KESTREL–02',role:'Light stealth interceptor',hull:80,shield:90,speed:72,turn:1.24,color:0xa9becb,scale:[1.05,.9,1.12],description:'Faster cruising and sharper turns. Lighter armor rewards precise flying.'},
 bastion:{name:'BASTION–03',role:'Heavy stealth strike fighter',hull:160,shield:130,speed:45,turn:.78,color:0xc1b497,scale:[1.15,1.12,1.03],description:'Reinforced armor and larger shields. Heavier handling, built to survive.'}
};
export const WEAPONS={
 plasma:{name:'HELIOS PLASMA',detail:'Heavy energy bolts · 270 direct-hit damage · 34 m splash',cadence:.55,cost:4},
 rail:{name:'TWIN RAIL CANNON',detail:'Rapid twin shots · 28 damage per volley · low cell cost',cadence:.095,cost:1},
 vulcan:{name:'VULCAN 30 MM',detail:'Fast kinetic rounds · 20 damage · 1 ammo · 1,050 m/s',cadence:.075,cost:1},
 lance:{name:'LANCE RAILGUN',detail:'Long-range penetrator · 320 damage · 6 ammo · 0.9 s cycle',cadence:.9,cost:6},
 scatter:{name:'TEMPEST SCATTER',detail:'Five-projectile spread · 140 close-range damage · wide coverage',cadence:.3,cost:3}
};
export const DIFFICULTIES={cadet:{name:'Cadet',damage:.6,fireRate:.85,description:'Forgiving incoming damage. Recommended for learning the city.'},ace:{name:'Ace',damage:1,fireRate:1,description:'The original combat balance. Stay alert and use cover.'},veteran:{name:'Veteran',damage:1.4,fireRate:1.25,description:'Harder hits and more frequent enemy fire. Fly carefully.'}};
export const DEFAULT_PROFILE={activity:'race',world:'lagos',fighter:'wraith',weapon:'plasma',difficulty:'cadet',controls:'pointer',flightVersion:3,sensitivity:1,volume:.8,quality:'balanced',invertY:false};
export function loadProfile(){let saved={};try{saved=JSON.parse(localStorage.getItem('deadlight-hangar-v1')||'{}');}catch{}const p={...DEFAULT_PROFILE,...saved};if(!['race','combat','endless'].includes(p.activity))p.activity='race';if(!['lagos','space'].includes(p.world))p.world='lagos';if(!AIRCRAFT[p.fighter])p.fighter='wraith';if(!WEAPONS[p.weapon])p.weapon='plasma';if(!DIFFICULTIES[p.difficulty])p.difficulty='cadet';if(!['pointer','arcade','mouse','banked'].includes(p.controls))p.controls='pointer';if(saved.flightVersion!==3){p.controls='pointer';p.flightVersion=3;}if(p.activity==='endless')p.world='space';if(!['performance','balanced','cinematic'].includes(p.quality))p.quality='balanced';p.invertY=p.invertY===true;p.sensitivity=Math.max(.6,Math.min(1.4,Number(p.sensitivity)||1));p.volume=Math.max(0,Math.min(1,Number.isFinite(Number(p.volume))?Number(p.volume):.8));return p;}
export function saveProfile(profile){try{localStorage.setItem('deadlight-hangar-v1',JSON.stringify(profile));}catch{}}
export function bindHangar(profile,onChange){
 const update=()=>{
  for(const [key,attribute] of [['activity','activity'],['world','world'],['fighter','fighter'],['weapon','weapon'],['difficulty','difficulty'],['controls','controls']]){
   document.querySelectorAll(`[data-${attribute}]`).forEach(button=>{const selected=button.dataset[attribute]===profile[key];button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected));});
  }
  const racing=profile.activity==='race';document.querySelectorAll('[data-weapon]').forEach(button=>button.disabled=false);document.getElementById('hangar-combat-loadout').classList.toggle('hidden',false);document.getElementById('hangar-race-rules').classList.toggle('hidden',!racing);
  const plane=AIRCRAFT[profile.fighter];
  document.getElementById('hangar-fighter-detail').textContent=plane.description;
  document.getElementById('hangar-weapon-detail').textContent=WEAPONS[profile.weapon].detail;
  document.getElementById('hangar-difficulty-detail').textContent=racing?({cadet:'Relaxed rival pace and fire rate. Learn the racing line.',ace:'Faster rivals, armed and willing to fight for position.',veteran:'Fast rivals, frequent boost and aggressive weapons fire.'})[profile.difficulty]:DIFFICULTIES[profile.difficulty].description;
  document.getElementById('hangar-hull').textContent=plane.hull;document.getElementById('hangar-shield').textContent=plane.shield;document.getElementById('hangar-speed').textContent=racing?({wraith:106,kestrel:116,bastion:100})[profile.fighter]:plane.speed;
  document.getElementById('sensitivity').value=profile.sensitivity;document.getElementById('sensitivity-value').textContent=profile.sensitivity.toFixed(1)+'×';document.getElementById('volume').value=Math.round(profile.volume*100);
  const city=profile.world==='lagos';
  document.getElementById('hangar-heading').innerHTML=city?'THE CITY.<br>YOUR SKY.':'BEYOND THE<br>LAST SIGNAL.';
  document.getElementById('hangar-location').textContent=city?'EARTH / LAGOS, NIGERIA':'OUTER RIM / SECTOR 07';
  document.getElementById('hangar-description').textContent=city?'From the lagoon to the Atlantic. Choose your fighter, arm your cannons, and take back the skies.':'Return to the Shattered Belt. Navigate the asteroid field, break the fighter screen, and face the Revenant.';
  document.getElementById('launch-label').textContent=city?'DEPLOY TO LAGOS':'ENTER THE SHATTERED BELT';
  document.getElementById('hangar-world-note').textContent=city?'Lagos-inspired coast + fictional outer highlands / forest / airfield. Not real geography.':'The original deep-space combat arena. Full free-flight access.';
  if(racing){document.getElementById('hangar-heading').innerHTML=city?'CHASE THE<br>HORIZON.':'RACE THE<br>BELT.';document.getElementById('hangar-description').textContent=city?'The city is your circuit. Fly the lagoon, skim the skyline, and race three rivals to the checkered flag.':'Take the racing line through the asteroid fringe. Three laps around the planet-side orbital circuit.';document.getElementById('launch-label').textContent=city?'RACE LAGOS COAST':'RACE THE SHATTERED BELT';}
  document.getElementById('hangar-mission-kind').textContent=racing?'AIR RACE SERIES / CIRCUIT 01':'OPERATION 01';document.getElementById('hangar-mission-title').textContent=racing?'Three laps. One clean line.':'Secure the airspace.';document.getElementById('hangar-mission-copy').innerHTML=racing?'8 checkpoint gates. 3 rival pilots.<br>Automatic cruise. Boost when it counts.':'3 fighter waves. One capital-class boss.<br>Open-world flight. Your rules of engagement.';
  if(profile.activity==='endless'){document.getElementById('hangar-heading').innerHTML='NO EDGE.<br>NO END.';document.getElementById('hangar-description').textContent='Free-roam the advanced Shattered Belt. Shatter asteroids, intercept hostiles, gather supplies and keep flying. No final wave.';document.getElementById('launch-label').textContent='LAUNCH ENDLESS SPACE';document.getElementById('hangar-mission-kind').textContent='ENDLESS SPACE / FREE FLIGHT';document.getElementById('hangar-mission-title').textContent='A universe to survive.';document.getElementById('hangar-mission-copy').innerHTML='Destructible asteroids. Recurring enemies.<br>Repair, respawn and continue without a finish line.';}
  if(racing){document.getElementById('hangar-mission-title').textContent='Race. Fight. Respawn.';document.getElementById('hangar-mission-copy').innerHTML='3 laps. Armed rivals. Persistent hull damage.<br>Destroyed racers respawn before their next gate.';}
  document.querySelector('[data-world=lagos]').disabled=profile.activity==='endless';
  document.getElementById('render-quality').value=profile.quality||'balanced';document.getElementById('invert-pitch').checked=!!profile.invertY;
  saveProfile(profile);onChange();
 };
 for(const key of ['activity','world','fighter','weapon','difficulty','controls'])document.querySelectorAll(`[data-${key}]`).forEach(button=>button.addEventListener('click',()=>{profile[key]=button.dataset[key];if(profile.activity==='endless')profile.world='space';update();}));
 document.getElementById('sensitivity').addEventListener('input',e=>{profile.sensitivity=Number(e.target.value);update();});
 document.getElementById('volume').addEventListener('input',e=>{profile.volume=Number(e.target.value)/100;update();});
 document.getElementById('render-quality').onchange=e=>{profile.quality=e.target.value;update();};document.getElementById('invert-pitch').onchange=e=>{profile.invertY=e.target.checked;update();};
 document.getElementById('hangar-reset').onclick=()=>{Object.assign(profile,DEFAULT_PROFILE);update();};
 return update;
}
