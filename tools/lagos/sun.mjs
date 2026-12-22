// Finds the sun in the sky photo, so the light, the water glitter and the baked shadows all agree. usage: node tools/lagos/sun.mjs
import {readFileSync} from 'node:fs';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
import {FloatType} from 'three';
const b=readFileSync(new URL('../../data/raw/sky.hdr',import.meta.url)),t=new HDRLoader().setDataType(FloatType).parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));
const {width:w,height:h,data}=t;let best=-1,at=0;const row=y=>{const c=[0,0,0];for(let x=0;x<w;x++)for(let k=0;k<3;k++)c[k]+=data[(y*w+x)*4+k]/w;return c.map(v=>+v.toFixed(3));};
for(let i=0;i<w*h;i++){const l=data[i*4]+data[i*4+1]+data[i*4+2];if(l>best){best=l;at=i;}}
const x=at%w,y=Math.floor(at/w);console.log({w,h,x,y,u:(x+.5)/w,elevation:(90-(y+.5)/h*180).toFixed(1),peak:best.toFixed(0),zenith:row(20),above:row(h/2-12),horizon:row(h/2),below:row(h/2+30),nadir:row(h-10)});
