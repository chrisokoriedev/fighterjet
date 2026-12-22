import * as THREE from 'three';
import { Kit } from './carrier-kit.js';
import { makeStealthFighter } from './stealth-fighter.js';
const GREY=0x7d878c,LIGHT=0xc3c8c8,BLACK=0x15191b,WHITE=0xe4e6e2;
const wheel=(k,x,y,z,r=.36,w=.26)=>k.tube(r,r,w,x,y,z,BLACK,12,0,Math.PI/2);
// The player's own jet, merged into one mesh with landing gear down, for the rest of the squadron on deck.
export function parkedJet(){
 const std=color=>new THREE.MeshStandardMaterial({color}),skip=new THREE.MeshBasicMaterial(),g=makeStealthFighter({hull:std(0x7b868b),trim:std(0x5a656a),dark:std(0x232a2e),jet:skip,engine:skip,glowMap:null}),k=new Kit(),lift=new THREE.Matrix4().makeTranslation(0,2.35,0);g.updateMatrixWorld(true);
 g.traverse(o=>{if(!o.isMesh||!o.material.isMeshStandardMaterial)return;const color=o.material.map?0x7f8a8f:o.material.isMeshPhysicalMaterial?0x2a2618:o.material.color.getHex();k.add(o.geometry.clone(),color,lift.clone().multiply(o.matrixWorld));});
 k.beam([0,1.7,-5.6],[0,.4,-5.9],.09,WHITE);wheel(k,-.2,.32,-5.9,.32,.2);wheel(k,.2,.32,-5.9,.32,.2);k.box(.7,.9,.06,0,1.35,-6.2,0x7b868b);
 for(const s of [-1,1]){k.beam([s*1.4,1.7,2.4],[s*2,.45,2.9],.11,WHITE);wheel(k,s*2.05,.42,2.9,.42,.32);k.box(.06,.8,1.6,s*1.25,1.35,2.5,0x7b868b,0,0,s*.3);}
 return k.merged();
}
// Twin-propeller early-warning aircraft with the big rotating dish, wings folded back.
export function radarPlane(){
 const k=new Kit();k.loft([[-8.6,.05,.05,.05,2.3],[-8.2,.7,.6,.6,2.3],[-6.6,1.15,1.3,1.1,2.5],[-4.5,1.25,1.5,1.2,2.5],[2,1.25,1.3,1.2,2.5],[6,.8,.9,.5,2.8],[8.6,.2,.4,.15,3.1]],LIGHT);
 k.box(1.75,.75,1.5,0,3.45,-6.1,BLACK,0,-.5);k.box(8.4,.34,2.7,0,3.95,-1.6,LIGHT);
 for(const s of [-1,1]){k.loft([[-5.6,.3,.3,.3],[-5,.62,.62,.8],[-1,.62,.62,.9],[2.4,.2,.25,.3]].map(r=>[...r,3.5]),LIGHT,12,new THREE.Matrix4().makeTranslation(s*3.4,0,0));k.ball(.34,s*3.4,3.5,-5.8,WHITE,1,1,1.4);for(let i=0;i<8;i++){const a=i/8*Math.PI*2;k.box(.3,1.75,.07,s*3.4+Math.sin(a)*1.05,3.5+Math.cos(a)*1.05,-5.75,i%2?BLACK:0x3a3f42,0,0,-a);}
  k.box(.32,2.4,8,s*4.3,3.4,3.4,LIGHT,0,0,s*.12);k.beam([s*3.4,3,-.6],[s*3.4,.6,-.3],.14,WHITE);wheel(k,s*3.15,.5,-.3,.5,.3);wheel(k,s*3.65,.5,-.3,.5,.3);
  k.box(.14,2.3,1.5,s*3.3,4.1,8.2,LIGHT);k.box(.14,1.8,1.5,s*1.2,4,8.2,LIGHT);}
 k.box(6.8,.16,1.6,0,3.5,8.1,LIGHT);k.beam([0,2,-6.6],[0,.4,-6.7],.1,WHITE);wheel(k,-.2,.35,-6.7,.35,.2);wheel(k,.2,.35,-6.7,.35,.2);
 for(const [x,z] of [[-.7,-.4],[.7,-.4],[0,1.6]])k.beam([x*1.2,3.8,z],[x*.4,5.5,z*.5+.3],.1,LIGHT);k.tube(3.65,3.65,.32,0,5.75,.6,0xd6d9d6,36).tube(2.3,3.65,.22,0,6.02,.6,0xd6d9d6,36).tube(3.65,2.3,.22,0,5.48,.6,0xd6d9d6,36);return k.merged();
}
export function helicopter(){
 const k=new Kit(),c=0x747f83;k.loft([[-5.4,.1,.1,.1,1.7],[-4.9,.75,.55,.6,1.75],[-3.6,1.12,1.15,.85,1.85],[-1.5,1.18,1.35,.9,1.85],[1.4,1.15,1.35,.85,1.9],[3.2,.6,.85,.35,2.3],[8.2,.26,.3,.25,2.75]],c);
 k.box(1.9,.7,1.2,0,2.6,-4.05,BLACK,0,-.65);for(const s of [-1,1]){k.box(.05,.75,1.1,s*1.13,2.25,-2.9,BLACK);k.box(.05,1.25,1.5,s*1.17,2,-.4,0x5d676b);k.loft([[-1.6,.1,.1,.1],[-1.2,.42,.42,.4],[1.2,.42,.42,.4],[1.8,.25,.25,.25]].map(r=>[...r,3.4]),c,10,new THREE.Matrix4().makeTranslation(s*.72,0,0));k.beam([s*1,1.4,-1.8],[s*1.4,.4,-1.7],.09,c);wheel(k,s*1.45,.36,-1.7);}
 k.beam([0,2.2,5.6],[0,.3,5.9],.07,c);wheel(k,0,.3,5.9,.3,.2);k.box(.16,2.6,1.1,0,3.8,8.5,c,0,-.45);k.box(3.4,.1,.8,0,2.75,8,c);for(let i=0;i<4;i++)k.box(.1,1.6,.18,.25,4.7+Math.cos(i*1.571)*.8,8.95+Math.sin(i*1.571)*.8,BLACK,0,i*1.571);
 k.tube(.25,.2,.9,0,4,-.4,BLACK);for(let i=0;i<4;i++)k.box(.5,.06,7.4,Math.sin((i-1.5)*.16)*3.7,4.4,-.4+3.6,0x23282a,(i-1.5)*.16,.03);return k.merged();
}
export function tractor(){const k=new Kit(),c=0xe0b21c;k.box(1.7,.7,3.3,0,.75,0,c).box(1.5,.35,1.1,0,1.25,.8,c).box(.7,.5,.6,-.3,1.3,-.35,0x23282a);for(const s of [-1,1])for(const z of [-1.05,1.05])wheel(k,s*.85,.4,z,.4,.3);return k.merged();}
