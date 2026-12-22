// Reads public/lagos/city.bin, written by tools/lagos/bake.py from OpenStreetMap data.
export function parseCity(buffer){
 const view=new DataView(buffer);if(view.getUint32(0,false)!==0x4c475331)throw new Error('Lagos map file is damaged');
 const length=view.getUint32(4,true),info=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,length))),start=8+length,types={Int16:Int16Array,Uint16:Uint16Array,Float32:Float32Array,Uint8:Uint8Array},data={};
 for(const [name,[type,offset,count]] of Object.entries(info.sections))data[name]=new types[type](buffer,start+offset,count);
 return {...info,...data};
}
export async function loadCityAssets(onProgress=()=>{}){
 const base=import.meta.env?.BASE_URL??'/',done={value:0},total=8;
 const step=p=>p.then(v=>{onProgress(++done.value/total);return v;});
 const get=async url=>{const r=await fetch(base+url);if(!r.ok)throw new Error(`Could not load ${url} (${r.status})`);return r;};
 const picture=async(url,alpha)=>createImageBitmap(await (await get(url)).blob(),alpha?{premultiplyAlpha:'none',colorSpaceConversion:'none'}:{});
 const [city,ground,core,far,map,sky,surfaceColor,surfaceDetail]=await Promise.all([step(get('lagos/city.bin').then(r=>r.arrayBuffer()).then(parseCity)),step(picture('lagos/ground.webp',true)),step(picture('lagos/ground-core.webp',true)),step(picture('lagos/ground-far.webp',true)),step(picture('lagos/map.webp')),step(get('textures/sky.hdr').then(r=>r.arrayBuffer())),step(picture('textures/surfaces-color.webp')),step(picture('textures/surfaces-detail.webp',true))]);
 return {city,ground,core,far,map,sky,surfaceColor,surfaceDetail};
}
