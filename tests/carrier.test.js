import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {CollisionGrid} from '../src/collision-grid.js';import {createTrack} from '../src/race-core.js';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8')),ship=read('../data/carrier.json'),grid=new CollisionGrid(read('../data/world-colliders.json').solids);
const at=(x,y,z)=>{const c=Math.cos(ship.turn),s=Math.sin(ship.turn);return {x:ship.x+x*c+z*s,y,z:ship.z-x*s+z*c};};
test('the carrier is solid for the game and the server: deck, island and mast stop jets and shots',()=>{
 for(const [x,z] of [[0,-140],[0,0],[-30,40],[0,150]])assert.equal(grid.height(at(x,0,z).x,at(x,0,z).z),20,`deck at ${x},${z}`);
 assert.ok(grid.height(at(29,0,38).x,at(29,0,38).z)>=42);
 assert.ok(grid.entry(at(-90,35,38),at(90,35,38)).t<1,'a shot across the deck hits the island');assert.equal(grid.entry(at(-90,35,-100),at(90,35,-100)).t,Infinity,'the bow is clear above the deck');
 const jet=at(0,21,-20);assert.ok(grid.resolve(jet,4));assert.ok(jet.y>=24-1e-6,'a jet is pushed up off the deck');
});
test('open water around the ship and the race line stay free',()=>{
 for(const [x,z] of [[-70,0],[70,0],[0,-200],[0,200]])assert.equal(grid.height(at(x,0,z).x,at(x,0,z).z),0);
 for(const g of createTrack('lagos').gates)assert.ok(Math.hypot(g.position.x-ship.x,g.position.z-ship.z)>400);
});
