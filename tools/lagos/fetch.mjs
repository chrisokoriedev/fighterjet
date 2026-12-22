// Downloads the open data behind the Lagos map into data/raw/ (not shipped with the game).
//   Buildings, roads, coast: (c) OpenStreetMap contributors, ODbL
//   Imagery: Sentinel-2 cloudless 2016 by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016)
// usage: node tools/lagos/fetch.mjs osm|shapes|imagery     Re-running osm only fetches the files still missing.
import {writeFile,readFile,access} from 'node:fs/promises';
import {LAT0,LON0,toMercator} from './geo.mjs';
const out=n=>new URL('../../data/raw/'+n,import.meta.url),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const KY=110.57,KX=111.32*Math.cos(LAT0*Math.PI/180);
const box=(w,s,e,n)=>[LAT0+s/KY,LON0+w/KX,LAT0+n/KY,LON0+e/KX].map(v=>v.toFixed(5)).join(',');
const jobs=[],b=box(-9,-9,9,9),q=(name,body,format='out tags geom qt;')=>jobs.push({name,query:`[out:json][timeout:90];(${body});${format}`});
q('coast',`way[natural=coastline](${b});relation[natural=water](${b});way[natural=water](${b});`);
q('majorroads',`way[highway~"^(motorway|trunk|primary|secondary|motorway_link|trunk_link|primary_link)$"](${b});way[railway=rail](${b});`);
const near=box(-6,-6,6,6);
q('buildings',`way[building](${near});relation[building][type=multipolygon](${near});`);
q('features',`way[highway~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street)$"](${b});way[leisure~"^(park|pitch|golf_course|stadium|garden|marina)$"](${b});way[natural~"^(beach|wetland|wood|sand)$"](${b});way[landuse~"^(grass|forest|recreation_ground|cemetery)$"](${b});way[man_made~"^(pier|breakwater|groyne)$"](${b});node[place~"^(suburb|neighbourhood|quarter|island|town)$"](${b});`);
if(process.argv[3])jobs.splice(0,jobs.length,...jobs.filter(j=>process.argv[3].split(',').includes(j.name)));
if(process.argv[2]==='osm'){let wait=5000,failures=0;while(jobs.length&&failures<40){const job=jobs[0];if(await access(out(job.name+'.json')).then(()=>1,()=>0)){jobs.shift();continue;}
 let ok=false,why='';try{const r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',headers:{'user-agent':'flight-game-map-builder/1.0'},body:new URLSearchParams({data:job.query}),signal:AbortSignal.timeout(110000)});why=r.status;if(r.ok){const text=await r.text(),data=JSON.parse(text);why=data.remark||'ok';if(!data.remark){await writeFile(out(job.name+'.json'),text);console.log(job.name,data.elements.length,(text.length/1e6).toFixed(1)+' MB');ok=true;}}}catch(e){why=e.message;}
 if(ok){jobs.shift();wait=5000;await sleep(1500);}else{failures++;console.log(' retry',job.name,String(why).slice(0,80));if(failures%4===0)jobs.push(jobs.shift());await sleep(wait);wait=Math.min(25000,wait*1.5);}}
 console.log(jobs.length?`MISSING ${jobs.map(j=>j.name)}`:'ALL FILES READY');}
if(process.argv[2]==='imagery'){const [x,y]=toMercator(LAT0,LON0),k=1/Math.cos(LAT0*Math.PI/180);for(const [name,km,px] of [['near',6.5,2048],['wide',20,4096]]){const h=km*1000*k,url=`https://tiles.maps.eox.at/wms?service=WMS&version=1.1.1&request=GetMap&layers=s2cloudless_3857&styles=&srs=EPSG:3857&bbox=${x-h},${y-h},${x+h},${y+h}&width=${px}&height=${px}&format=image/jpeg`;const r=await fetch(url,{signal:AbortSignal.timeout(120000)});if(!r.ok||!/image/.test(r.headers.get('content-type')))throw new Error(`imagery ${r.status}`);await writeFile(out(`s2-${name}.jpg`),Buffer.from(await r.arrayBuffer()));}}

// Overpass returns the lagoon and courtyard buildings as relations without their outlines; read those from the OSM API.
if(process.argv[2]==='shapes'){
 const ids=[];for(const f of ['coast','buildings'])for(const e of JSON.parse(await readFile(out(f+'.json'),'utf8')).elements)if(e.type==='relation')ids.push(e.id);
 const get=async(kind,list)=>{const all=[];for(let i=0;i<list.length;i+=400){const r=await fetch(`https://api.openstreetmap.org/api/0.6/${kind}.json?${kind}=${list.slice(i,i+400)}`,{headers:{'user-agent':'flight-game-map-builder/1.0'},signal:AbortSignal.timeout(60000)});if(!r.ok)throw new Error(`${kind} ${r.status}`);all.push(...(await r.json()).elements);await sleep(400);}return all;};
 const relations=await get('relations',ids),members=[...new Set(relations.flatMap(r=>r.members.filter(m=>m.type==='way').map(m=>m.ref)))];
 const ways=new Map((await get('ways',members)).map(w=>[w.id,w])),nodes=new Map((await get('nodes',[...new Set([...ways.values()].flatMap(w=>w.nodes))])).map(n=>[n.id,{lat:n.lat,lon:n.lon}]));
 for(const r of relations)for(const m of r.members)if(m.type==='way')m.geometry=ways.get(m.ref)?.nodes.map(n=>nodes.get(n));
 await writeFile(out('shapes.json'),JSON.stringify({elements:relations}));console.log('shapes',relations.length,'ways',ways.size,'nodes',nodes.size);
}
