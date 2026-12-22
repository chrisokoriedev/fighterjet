// Confirms the race line keeps clear of every tall building. usage: node tools/lagos/check-track.mjs
import {readFileSync} from 'node:fs';import {CollisionGrid} from '../../src/collision-grid.js';import {createTrack} from '../../src/race-core.js';
const grid=new CollisionGrid(JSON.parse(readFileSync(new URL('../../data/world-colliders.json',import.meta.url),'utf8')).solids),track=createTrack('lagos');
let hits=0,low=1e9;for(let i=0;i<1024;i++){const a=track.curve.getPointAt(i/1024),b=track.curve.getPointAt((i+1)/1024);low=Math.min(low,a.y);const h=grid.entry(a,b,30);if(h.t<=1){hits++;console.log('near',a.toArray().map(Math.round),h.solid.top);}}
console.log({length:Math.round(track.length),tightPoints:hits,lowest:Math.round(low)});
