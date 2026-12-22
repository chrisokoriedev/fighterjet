export const AIRCRAFT={
 wraith:{name:'WRAITH–01',role:'Stealth air-superiority',hull:100,shield:100,speed:55,turn:1,color:0xb1bcba,scale:[1,1,1],description:'A dependable all-rounder. Balanced armor, handling and cruising speed.'},
 kestrel:{name:'KESTREL–02',role:'Light stealth interceptor',hull:80,shield:90,speed:72,turn:1.24,color:0xa9becb,scale:[1.05,.9,1.12],description:'Faster cruising and sharper turns. Lighter armor rewards precise flying.'},
 bastion:{name:'BASTION–03',role:'Heavy stealth strike fighter',hull:160,shield:130,speed:45,turn:.78,color:0xc1b497,scale:[1.15,1.12,1.03],description:'Reinforced armor and larger shields. Heavier handling, built to survive.'}
};
export const WEAPONS={
 plasma:{name:'HELIOS PLASMA',detail:'Heavy bolts: 270 damage, 34 m blast',cadence:.55,cost:4},
 rail:{name:'TWIN RAIL CANNON',detail:'Rapid twin shots: 28 damage, cheap to fire',cadence:.095,cost:1},
 vulcan:{name:'VULCAN 30 MM',detail:'Very fast rounds: 20 damage each',cadence:.075,cost:1},
 lance:{name:'LANCE RAILGUN',detail:'Long range: 320 damage, slow to reload',cadence:.9,cost:6},
 scatter:{name:'TEMPEST SCATTER',detail:'Five-way spread: 140 damage up close',cadence:.3,cost:3}
};
export const DIFFICULTIES={cadet:{name:'Cadet',damage:.6,fireRate:.85,description:'Forgiving incoming damage. Recommended for learning the city.'},ace:{name:'Ace',damage:1,fireRate:1,description:'The original combat balance. Stay alert and use cover.'},veteran:{name:'Veteran',damage:1.4,fireRate:1.25,description:'Harder hits and more frequent enemy fire. Fly carefully.'}};
export const DEFAULT_PROFILE={activity:'race',world:'lagos',fighter:'wraith',weapon:'plasma',difficulty:'cadet',controls:'fighter',flightVersion:4,sensitivity:1,volume:.8,quality:'balanced',invertY:false};
export function loadProfile(){let saved={};try{saved=JSON.parse(localStorage.getItem('deadlight-hangar-v1')||'{}');}catch{}const p={...DEFAULT_PROFILE,...saved};if(!['race','combat','endless'].includes(p.activity))p.activity='race';if(!['lagos','space'].includes(p.world))p.world='lagos';if(!AIRCRAFT[p.fighter])p.fighter='wraith';if(!WEAPONS[p.weapon])p.weapon='plasma';if(!DIFFICULTIES[p.difficulty])p.difficulty='cadet';if(!['fighter','pointer','arcade','mouse','banked'].includes(p.controls))p.controls='fighter';if(saved.flightVersion!==4){p.controls='fighter';p.flightVersion=4;}if(p.activity==='endless')p.world='space';if(!['performance','balanced','cinematic'].includes(p.quality))p.quality='balanced';p.invertY=p.invertY===true;p.sensitivity=Math.max(.6,Math.min(1.4,Number(p.sensitivity)||1));p.volume=Math.max(0,Math.min(1,Number.isFinite(Number(p.volume))?Number(p.volume):.8));return p;}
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
  const activity=profile.activity,text=(id,value)=>document.getElementById(id).textContent=value;
  text('hangar-location',city?'Lagos, Nigeria':'The Shattered Belt');
  text('hangar-heading',activity==='endless'?'No edge, no end.':racing?(city?'Chase the horizon.':'Race the belt.'):city?'Take back the sky.':'Beyond the last signal.');
  text('hangar-description',activity==='endless'?'Fly free through the asteroid field. Shatter rocks, fight what finds you, and stay in the air as long as you can.':
   racing?(city?'Three laps of the real Lagos harbour: past Apapa port, along the Marina towers, and home over Victoria Island.':'Three laps through the edge of the asteroid field, against three armed rivals.'):
   city?'Three waves of fighters and one capital ship, over the real streets of Lagos Island, Ikoyi and Victoria Island.':'Break three waves of fighters in the asteroid field, then face the Revenant.');
  text('launch-label',activity==='endless'?'Launch':racing?(city?'Race Lagos':'Race the belt'):city?'Fly over Lagos':'Enter the belt');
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
