import * as THREE from 'three';
import plan from '../data/carrier.json' with {type:'json'};
import { Kit } from './carrier-kit.js';
import { CATAPULTS, DECK_UV, LANDING, LIFTS, WIRES, numberTexture, paintDeck } from './carrier-deck.js';
import { helicopter, parkedJet, radarPlane, tractor } from './carrier-aircraft.js';
import { LAYER, SURFACE_GLSL } from './surfaces.js';
// A full-size nuclear-carrier-type ship: 332 m long, 78 m across the flight deck, 20 m from water to deck.
// The proportions follow published dimensions of large carriers; the ship itself is invented.
const DECK=plan.deck,HANGAR=8.6,ROOF=17.4,STERN=158,HAZE=0x929ca0,DARK=0x2a3033,PALE=0xa8b0b2;
const clamp=THREE.MathUtils.clamp,mix=THREE.MathUtils.lerp,ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const edge=(side,z)=>{const p=side>0?plan.starboard:plan.port;for(let i=1;i<p.length;i++)if(z<=p[i][0]){const [a,b]=[p[i-1],p[i]];return Math.abs(mix(a[1],b[1],(z-a[0])/Math.max(.001,b[0]-a[0])));}return Math.abs(p[p.length-1][1]);};
const stem=y=>-155.5-9.6*Math.pow(clamp(y/18.2,0,1),1.7);
// Half width of the hull: fine at the waterline, flared to meet the flight deck at the bow.
function beam(side,y,z){
 const s=z-stem(y),h=clamp(y/18.2,0,1),low=20.4*(1-Math.pow(1-clamp(s/118,0,1),2.1)),stern=1-.13*ease((z-105)/55)*(1-h*.7),body=mix(low,mix(low,22.5,ease(h*1.6)),ease((z+130)/50));
 const top=edge(side,Math.max(z,-164.4))-.5;return Math.max(.12,mix(body,Math.max(body,top),(1-ease((z+118)/30))*Math.pow(h,2.6))*stern);
}
const openings=LIFTS.map(([s,z])=>({side:s,z0:z-9,z1:z+9}));
function hullGeometry(){
 const ys=[-3,0,.8,2,4,6.2,HANGAR,11.2,14.2,ROOF,18.3],zs=[];for(let z=-165;z<STERN;z+=z<-100?1:1.5)zs.push(z);for(const o of openings)zs.push(o.z0,o.z1);zs.push(STERN);const rows=[...new Set(zs)].sort((a,b)=>a-b),p=[],ix=[];
 for(const side of [-1,1]){
  const base=p.length/3;for(const z of rows)for(const y of ys){const zz=z+(stem(y)+165.1)*(1-ease((z+165)/45));p.push(side*beam(side,y,zz),y,zz);}
  for(let i=0;i+1<rows.length;i++)for(let j=0;j+1<ys.length;j++){
   if(ys[j]>=HANGAR&&ys[j+1]<=ROOF&&openings.some(o=>o.side===side&&rows[i]>=o.z0&&rows[i+1]<=o.z1))continue;
   const a=base+i*ys.length+j,b=a+1,c=a+ys.length,d=c+1;side>0?ix.push(a,b,c,c,b,d):ix.push(a,c,b,b,c,d);}
 }
 // blunt bow plate and transom
 for(const [z,flip] of [[rows[0],0],[STERN,1]]){const base=p.length/3;for(const y of ys){const zz=z+(z<0?stem(y)+165.1:0);p.push(-beam(-1,y,zz),y,zz,beam(1,y,zz),y,zz);}for(let j=0;j+1<ys.length;j++){const a=base+j*2;flip?ix.push(a,a+1,a+2,a+1,a+3,a+2):ix.push(a,a+2,a+1,a+1,a+2,a+3);}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();return g;
}
// Structure that carries the flight deck out past the hull, tapering to nothing at both ends.
function sponson(k,side,z0,z1,root=7.2,under=14.6){
 const p=[],n=Math.ceil((z1-z0)/2),ring=i=>{const z=mix(z0,z1,i/n),f=ease((z-z0)/7)*ease((z1-z)/7),w=y=>beam(side,y,z)-.3,out=mix(w(18),edge(side,z)-.7,f);return [[w(root),root,z],[mix(w(under),out,.93*f),under,z],[out,under+.9,z],[out,18.3,z]].map(v=>[v[0]*side,v[1],v[2]]);};
 for(let i=0;i<n;i++){const a=ring(i),b=ring(i+1);for(let j=0;j<3;j++){const q=[a[j],a[j+1],b[j],b[j+1]];side>0?p.push(...q[0],...q[1],...q[2],...q[2],...q[1],...q[3]):p.push(...q[0],...q[2],...q[1],...q[1],...q[2],...q[3]);}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.computeVertexNormals();k.add(g,HAZE);
}
function deckGeometry(outline){
 const shape=new THREE.Shape(outline.map(([x,z])=>new THREE.Vector2(x,-z))),g=new THREE.ShapeGeometry(shape),p=g.attributes.position,uv=g.attributes.uv,n=g.attributes.normal;
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=-p.getY(i);p.setXYZ(i,x,DECK,z);n.setXYZ(i,0,1,0);uv.setXY(i,...DECK_UV(x,z));}return g;
}
function structure(k,outline){
 const n=outline.length;for(let i=0;i<n;i++){const a=outline[i],b=outline[(i+1)%n],g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([a[0],DECK,a[1],a[0],18.1,a[1],b[0],DECK,b[1],b[0],DECK,b[1],a[0],18.1,a[1],b[0],18.1,b[1]],3));k.add(g,0x7f898d);}
 const under=new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x,z])=>new THREE.Vector2(x,z))));under.rotateX(Math.PI/2);under.translate(0,18.1,0);k.add(under,0x5f686c);
 for(const [s,a,b] of [[-1,-72,75],[-1,99,157],[1,-104,-63],[1,-39,-14],[1,10,72],[1,96,157]])sponson(k,s,a,b);
 // Catwalks just below deck level, with rails, life-raft canisters and whip aerials.
 for(const side of [-1,1]){const pts=(side>0?plan.starboard:plan.port).filter(p=>p[0]>-158&&p[0]<165);for(let i=0;i+1<pts.length;i++){const [z0,x0]=pts[i],[z1,x1]=pts[i+1],l=Math.hypot(z1-z0,x1-x0);if(l<6)continue;if(LIFTS.some(([s,z])=>s===side&&(z0+z1)/2>z-11&&(z0+z1)/2<z+11))continue;
   const o=side*.75,ry=Math.atan2(x1-x0,z1-z0);k.box(1.5,.14,l,(x0+x1)/2+o,18.55,(z0+z1)/2,0x767f83,ry);k.rail([[x0+o*1.9,18.6,z0],[x1+o*1.9,18.6,z1]],1.15);
   for(let t=6;t<l-5;t+=side>0?11:9){const f=t/l,x=mix(x0,x1,f),z=mix(z0,z1,f);for(let q=0;q<3;q++)k.tube(.42,.42,1.5,x+side*1.75,17.55,z+q*1.75-1.7,0xe3e5e0,10,Math.PI/2,0);k.box(.5,.16,5.4,x+side*1.6,17.05,z,HAZE);}
   if(l>30)for(let t=14;t<l;t+=34){const f=t/l;k.beam([mix(x0,x1,f)+side*1.6,18.6,mix(z0,z1,f)],[mix(x0,x1,f)+side*4.6,27.5,mix(z0,z1,f)],.06,0x3a4144);}}}
}
function hangar(k){
 const wall=0xb9bcb2,floor=0x565b5c;
 for(const {side,z0,z1} of openings){const x1=side*22.6,x0=side*3,cx=(x0+x1)/2,w=Math.abs(x1-x0),z=(z0+z1)/2,l=z1-z0;
  k.box(w,.2,l+16,cx,HANGAR-.12,z,floor).box(w,.2,l+16,cx,ROOF+.12,z,0x6d7270).box(.3,ROOF-HANGAR,l+16,x0,(HANGAR+ROOF)/2,z,wall);
  for(const e of [-1,1]){k.box(w,ROOF-HANGAR,.3,cx,(HANGAR+ROOF)/2,z+e*(l/2+8),wall);k.box(.9,ROOF-HANGAR+1.4,.9,x1+side*.1,(HANGAR+ROOF)/2,z+e*(l/2+.3),PALE);k.box(.45,ROOF-HANGAR-.2,4,x1-side*.9,(HANGAR+ROOF)/2,z+e*(l/2-1.6),0x8b9498);}
  k.box(.9,.8,l+1.4,x1+side*.1,ROOF+.35,z,PALE).box(1.1,.5,l+1.4,x1+side*.1,HANGAR-.3,z,PALE);
  for(let i=0;i<5;i++)k.box(.5,.5,l+15,x0+side*(3+i*4),ROOF-.35,z,0x8b9290);for(let i=0;i<4;i++)k.box(.12,1.6,3,x0+side*.22,HANGAR+1.4,z-12+i*8,[0xa5362a,0x2f5d7c,0xd9b130,0x3c6b4c][i]);}
}
function lamps(){const k=new Kit();for(const {side,z0,z1} of openings)for(let i=0;i<4;i++)k.box(.5,.08,(z1-z0)*.75,side*(6+i*4.4),ROOF-.62,(z0+z1)/2,0xffffff);return k.merged();}
const oct=(x0,x1,z0,z1,c=1.2)=>[[x0+c,z0],[x1-c,z0],[x1,z0+c],[x1,z1-c],[x1-c,z1],[x0+c,z1],[x0,z1-c],[x0,z0+c]];
function island(k,glass){
 const ring=(x0,x1,z0,z1,y)=>{const o=oct(x0,x1,z0,z1,.8);k.rail([...o,o[0]].map(([x,z])=>[x,y,z]),1.15);};
 const level=(x0,x1,z0,z1,y0,y1,c=1.2,color=HAZE)=>k.prism(oct(x0,x1,z0,z1,c),y0,y1,color);
 const balcony=(x0,x1,z0,z1,y)=>{k.prism(oct(x0,x1,z0,z1,.8),y-.28,y,0x7d878b);ring(x0+.1,x1-.1,z0+.1,z1-.1,y);};
 // window band: raked glass with mullions, under a brow
 const windows=(x0,x1,z0,z1,y,h=1.35)=>{const o=oct(x0-.12,x1+.12,z0-.12,z1+.12,1.3);glass.prism(o,y,y+h,0x18262c,.28);for(let i=0;i<8;i++){const a=o[i],b=o[(i+1)%8],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.round(l/1.5)),cx=(x0+x1)/2,cz=(z0+z1)/2;for(let j=0;j<=n;j++){const x=mix(a[0],b[0],j/n),z=mix(a[1],b[1],j/n);k.beam([x+Math.sign(x-cx)*.05,y,z+Math.sign(z-cz)*.05],[x+Math.sign(x-cx)*.36,y+h,z+Math.sign(z-cz)*.36],.09,PALE,4);}}k.prism(oct(x0-.65,x1+.65,z0-.65,z1+.65,1.4),y+h,y+h+.25,PALE);k.prism(oct(x0-.2,x1+.2,z0-.2,z1+.2,1.3),y-.18,y,PALE);};
 level(25,34,21,56,20,24.6);level(24.6,34.4,21,55,24.6,28.6);balcony(23.6,35.2,20,56.4,24.7);level(24.8,34.2,21.6,53,28.6,33);balcony(23.4,35.2,20.4,55,28.7);
 level(23.8,34.6,21,45,33,36.6);balcony(22.8,35.6,20,54,33.05);windows(23.8,34.6,21,45,34.5);
 level(23.4,34.8,20.4,42,37,41);balcony(22,36,19.2,46,37.05);windows(23.4,34.8,20.4,42,38.8,1.5);
 level(22,33.6,44,55,33,40.2);windows(22,33.6,44,55,38.1,1.6);balcony(21.2,34.4,43.4,56,36.4); // primary flight control, looking out over the deck
 level(25,33.6,23,40,41,45);balcony(23.6,35,21.6,43,41.1);level(26,32.6,25,38.6,45,49);balcony(24.8,33.8,23.8,40,45.1);
 // flat radar faces, tilted back
 for(const [x,z,ry] of [[25.75,31,-Math.PI/2],[32.85,31,Math.PI/2],[29.3,24.75,Math.PI]]){k.box(3.9,3.4,.35,x,47.1,z,0xb6bcbb,ry,-.12);k.box(3.3,2.8,.42,x,47.1,z,0x6b7477,ry,-.12);}
 // main mast
 k.prism(oct(27.4,31.2,29.6,35,.8),49,58,HAZE,-.7).prism(oct(28.2,30.4,30.8,33.8,.5),58,65,HAZE,-.35);balcony(26.2,32.4,28.6,36,54.2);balcony(26.8,31.8,29.4,35,58.1);balcony(27.4,31.2,30,34.6,62.4);
 for(const [y,w] of [[56.6,8.5],[60.6,7],[64.4,5]]){k.box(w*2,.28,.34,29.3,y,32.3,PALE);for(const s of [-1,1]){k.beam([29.3+s*w,y,32.3],[29.3+s*1,y-2.2,32.3],.09,PALE);for(let i=1;i<4;i++)k.tube(.16,.16,1.3,29.3+s*w*i/3.2,y+.75,32.3,0xdfe2de,8);k.beam([29.3+s*w*.94,y,32.3],[29.3+s*5.6,41.4,41.6],.025,0x43494c,3);}}
 k.beam([29.3,65,32.3],[29.3,76,32.3],.17,PALE,8).tube(.9,.9,.5,29.3,69,32.3,0xdfe2de,14).tube(.55,.55,1.2,29.3,72,32.3,0xdfe2de,12);
 // satellite and tracking domes
 for(const [x,y,z,r] of [[24.6,46.2,41.4,1.15],[34.2,46.2,41.4,1.15],[33.8,42.6,24.2,1],[24.4,42.6,24.2,1],[29.3,50.6,37.6,1.2],[27,34.6,57.2,1.35],[33.2,30.2,56.6,1.1]])k.tube(r*.6,r*.7,1.6,x,y-1.3,z,HAZE,12).ball(r,x,y,z,0xe5e7e3);
 // lattice radar tower aft of the island
 const legs=[[27,63.5],[31,63.5],[31,67.5],[27,67.5]],at=(l,y)=>[mix(l[0],29,(y-20)/46),y,mix(l[1],65.5,(y-20)/46)];
 for(let i=0;i<4;i++){k.beam(at(legs[i],20),at(legs[i],50),.24,HAZE,8);for(let y=20;y<50;y+=5){const a=legs[i],b=legs[(i+1)%4];k.beam(at(a,y),at(b,y+5),.1,HAZE).beam(at(b,y),at(a,y+5),.1,HAZE).beam(at(a,y+5),at(b,y+5),.13,HAZE);}}
 k.prism(oct(26.6,31.4,63.1,67.9,.8),50,50.4,0x7d878b);ring(26.8,31.2,63.3,67.7,50.4);k.tube(.7,.55,2.6,29,51.6,65.5,HAZE,12);
 // doors, ladders, vents, lockers, floodlights, fire hoses
 for(const [x,z] of [[24.93,26],[24.93,38],[24.93,50],[34.07,30],[34.07,46]]){k.box(.16,2.1,1.05,x,21.2,z,0x6c767a);k.box(.2,.12,1.4,x,22.45,z,PALE);}
 for(const [x,z,y0,y1] of [[24.5,33,24.7,33],[34.5,36,24.7,41],[25.9,30,41,49]]){for(const o of [-.28,.28])k.beam([x,y0,z+o],[x,y1,z+o],.04,PALE,4);for(let y=y0;y<y1;y+=.4)k.beam([x,y,z-.28],[x,y,z+.28],.03,PALE,3);}
 for(let i=0;i<7;i++){k.box(.5,1.1,1.6,24.7,23.3,24+i*4.4,0x7c868a);k.box(.35,.9,1.3,34.35,26.3,23.5+i*4.4,0x7c868a);k.tube(.3,.3,1.4,34.7,29.5,23+i*4.3,0xe3e5e0,10,Math.PI/2);}
 for(const z of [22,30,38,46,54])k.box(.7,.45,.6,23.5,32.6,z,0xe9e4cf,0,0,.5);for(const z of [28,44])k.box(.25,1,.9,24.9,21.1,z,0xa5362a);
 k.box(3.2,3,4.5,29.2,21.5,59.2,HAZE).box(2.4,1.6,2.6,28.6,20.8,17.6,0x7c868a);
}
function deckGear(k){
 // Arresting wires a hand's width above the deck, on their sheaves.
 for(const d of WIRES){const [ax,az]=LANDING.at(d,-13.8),[bx,bz]=LANDING.at(d,13.8),[cx,cz]=LANDING.at(d-.6,0);k.beam([ax,DECK+.12,az],[cx,DECK+.17,cz],.05,0x1b1f21,5).beam([cx,DECK+.17,cz],[bx,DECK+.12,bz],.05,0x1b1f21,5);for(const [x,z] of [[ax,az],[bx,bz]])k.box(1.6,.25,1.4,x,DECK+.12,z,0x4a5154,LANDING.angle);}
 // Jet blast deflectors: two raised, two flush.
 for(const [i,[x0,z0,x1,z1]] of CATAPULTS.entries()){const a=Math.atan2(-(x1-x0),-(z1-z0)),bx=x0+Math.sin(a)*14,bz=z0+Math.cos(a)*14,up=i===1||i===2;
  for(let j=-1;j<=1;j++){const x=bx+Math.cos(a)*j*3.75,z=bz-Math.sin(a)*j*3.75;if(up){k.box(3.6,4.3,.28,x+Math.sin(a)*1.3,DECK+1.75,z+Math.cos(a)*1.3,0x5b6366,a,.72);for(const o of [-1.1,1.1])k.beam([x+Math.cos(a)*o+Math.sin(a)*2.6,DECK,z-Math.sin(a)*o+Math.cos(a)*2.6],[x+Math.cos(a)*o+Math.sin(a)*1.7,DECK+2.4,z-Math.sin(a)*o+Math.cos(a)*1.7],.12,PALE);}else k.box(3.6,.1,4.3,x,DECK+.04,z,0x565e61,a);}
  k.box(.7,.3,1.9,x0,DECK+.15,z0-1.5,0x23282a,a);}
 // Optical landing aid and signal officers' platform, port side.
 k.box(1.2,2.6,1.2,-41.5,20,38,HAZE).box(8.6,.7,.5,-42.2,21.6,38,PALE).box(1.1,3.2,.6,-42.2,22,38,DARK);for(let i=0;i<5;i++)k.box(.7,.42,.1,-42.2,20.9+i*.55,38.34,i===2?0xffb02a:0xd68a24);for(const s of [-1,1])for(let i=0;i<4;i++)k.box(.45,.3,.1,-42.2+s*(1.5+i*.75),21.6,38.3,0x49d487);
 k.box(3,.2,8,-30.5,19.4,122,0x767f83).rail([[-32,19.5,118],[-32,19.5,126]]);k.box(.2,1.9,3,-28.9,20.9,117,DARK);
 // Close-in guns and missile launchers on the corners.
 const gun=(x,z,ry,y=16.6)=>{k.tube(1.7,1.7,.4,x,y-1.6,z,0x7d878b,16).box(1.7,1.6,1.7,x,y-.6,z,HAZE,ry).tube(.62,.62,1.6,x,y+.9,z,0xe5e7e3,16).ball(.62,x,y+1.7,z,0xe5e7e3).tube(.16,.16,2.2,x+Math.sin(ry)*1.4,y-.1,z+Math.cos(ry)*1.4,DARK,8,Math.PI/2,0,ry);};
 const rack=(x,z,ry,y=16.8)=>{k.tube(1.5,1.5,.4,x,y-1.6,z,0x7d878b,16).box(1,1.4,1,x,y-.7,z,HAZE,ry);for(let i=0;i<8;i++)k.box(.62,.62,2.5,x+Math.cos(ry)*((i%4)-1.5)*.68,y+.5+Math.floor(i/4)*.68,z-Math.sin(ry)*((i%4)-1.5)*.68,PALE,ry,-.25);};
 for(const [x,z] of [[-24.5,150],[24,-104]])k.box(6,.4,7,x+Math.sign(x)*1.5,15,z,0x767f83);gun(-27.5,150,-Math.PI/2);rack(27,-104,Math.PI/2);k.box(6,.4,6,30.5,15,134,0x767f83);rack(32.5,134,Math.PI/2);k.box(6,.4,6,-24,15,-84,0x767f83);gun(-25.5,-84,-Math.PI/2);
 for(const [x,z,l] of [[-24.5,150,7],[30.5,134,6],[-24,-84,6],[24,-104,6]])k.rail([[x-Math.sign(x)*-4.4,15.2,z-l/2],[x-Math.sign(x)*-4.4,15.2,z+l/2]]);
 // Crash crane, forklifts' pallets and ordnance carts beside the island.
 const c=0xdba91d;k.box(3.2,1.5,8.4,19.5,DECK+1.5,65,c).box(2.6,1.7,2.2,19.5,DECK+3,62.4,c).box(2.3,.8,1.8,19.5,DECK+3.3,62.2,DARK).beam([19.5,DECK+2.4,68],[19.5,DECK+8.6,58],.42,c,8).beam([19.5,DECK+8.6,58],[19.5,DECK+5,58],.05,DARK);for(const s of [-1,1])for(const z of [62.4,65,67.6])k.tube(.85,.85,.7,19.5+s*1.7,DECK+.85,z,0x16191b,14,0,Math.PI/2);
 for(let i=0;i<9;i++){const z=24+i*3.2;k.box(1.1,.3,2.4,22.8,DECK+.45,z,0x3f474a);for(const s of [-.28,.28])k.tube(.17,.17,2.6,22.8+s,DECK+.8,z,i%3?0x7c868a:0xd8dad4,8,Math.PI/2);}
 // Bow: anchors, bollards, breakwater. Stern: fantail opening, mooring gear.
 for(const s of [-1,1]){const x=s*(beam(s,10,-146)+.3);k.box(.9,3.4,.8,x,9.4,-146,DARK).box(.8,.8,3.6,x,8,-146,DARK).tube(.9,.9,.5,x-s*.2,11.6,-146,DARK,14,0,Math.PI/2);for(let i=0;i<3;i++)k.tube(.3,.36,.9,s*(9+i*1.8),DECK+.4,-160+i*4.4,DARK,10);}
 k.box(25,6.4,.5,0,12.6,STERN+.05,0x1a2022).box(26.6,.6,1.1,0,16,STERN+.3,PALE).box(26.6,.6,1.1,0,9.2,STERN+.3,PALE).rail([[-13,9.5,STERN+.7],[13,9.5,STERN+.7]]);for(const x of [-13,-6.5,0,6.5,13])k.box(.6,6.6,1,x,12.6,STERN+.3,PALE);
 for(const x of [-16,16])k.box(3,.3,8,x,17.9,162,0x5f686c).beam([x,17.7,165],[x*.95,11,STERN],.3,HAZE,8);
}
const shipPaint=surfaces=>{
 const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.66,metalness:.12});
 m.onBeforeCompile=s=>{s.uniforms.tSurface={value:surfaces.color};s.uniforms.tDetail={value:surfaces.detail};s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vShip,vShipN;').replace('#include <begin_vertex>','#include <begin_vertex>\nvShip=position;vShipN=normal;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vShip,vShipN;\n${SURFACE_GLSL}
float seam(float v,float w){float d=abs(fract(v-.5)-.5),a=fwidth(v);return (1.-smoothstep(w,w+a*1.4,d))*clamp(w*2.6/max(a,1e-4),0.,1.);}`).replace('#include <color_fragment>',`#include <color_fragment>
  {vec3 n=abs(vShipN);bool side=n.y<.6;vec2 w=side?vec2(n.x>n.z?vShip.z:vShip.x,vShip.y):vShip.xz;float close=1.-smoothstep(500.,1500.,length(vViewPosition));
  vec2 plate=vec2(w.x/11.+floor(w.y/3.1)*.37,w.y/3.1);diffuseColor.rgb*=.98+.04*sHash(floor(plate));
  if(side)diffuseColor.rgb*=1.-close*.11*max(seam(plate.x,.003),seam(plate.y,.009));
  diffuseColor.rgb*=mix(vec3(1.),photo(w*.11,${LAYER.plaster}.),.32);
  if(side){float run=sNoise(vec2(w.x*1.7,w.y*.07)),fall=sNoise(vec2(w.x*.35,w.y*.16+9.));float streak=smoothstep(.62,.95,run)*smoothstep(.35,.8,fall);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.80,.62,.46),streak*.55*(1.-smoothstep(18.,30.,vShip.y)*.7));diffuseColor.rgb*=1.-.13*smoothstep(.45,.9,sNoise(vec2(w.x*.9+40.,w.y*.05)));}
  if(vShip.y<8.&&side){float wet=sNoise(w*vec2(.5,1.4))*.5;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.72,.74,.64),smoothstep(5.+wet,1.6,vShip.y)*.6);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.02,.021),1.-smoothstep(1.25,1.4,vShip.y));}}`);};
 m.customProgramCacheKey=()=>'carrier-paint-2';return m;};
const deckPaint=(map,surfaces)=>{
 const m=new THREE.MeshStandardMaterial({map,roughness:.93,metalness:0});
 m.onBeforeCompile=s=>{s.uniforms.tSurface={value:surfaces.color};s.uniforms.tDetail={value:surfaces.detail};s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vDeck;').replace('#include <begin_vertex>','#include <begin_vertex>\nvDeck=position.xz;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec2 vDeck;\n${SURFACE_GLSL}`).replace('#include <map_fragment>',`#include <map_fragment>
  diffuseColor.rgb*=mix(vec3(1.),photo(vDeck*.31,${LAYER.asphalt}.),.55)*mix(vec3(1.),photo(vDeck.yx*.047,${LAYER.asphalt}.),.45)*(.86+.28*sNoise(vDeck*.09));`);};
 m.customProgramCacheKey=()=>'carrier-deck-1';return m;};
// [x, z, heading] with heading 0 = nose to the bow, positive = nose to port.
const JETS=[[12,-126,.9],[13.5,-113,.9],[15,-98,.9],[16.5,-83,.9],[-9.5,-63,0],[-21.6,28,LANDING.angle*.8],[15,-28,1.3],[15.5,-13,1.3],[15.5,2,1.3],[30,-52,1.57],[25,109,1.9],[24,123,1.9],[22.5,137,1.9],[21,151,1.9],[-29.5,86,-1.4],[-25,136,-1.1],[-23.5,150,-1.1],[-33,58,-.9]];
const LOW=[[30.5,-1,1.57],[13,-51,1.57],[12,84,1.57],[-13,87,-1.57]];
export class Carrier {
 constructor(root,surfaces,random){
  this.group=new THREE.Group();this.group.name='Aircraft carrier 96';this.group.position.set(plan.x,0,plan.z);this.group.rotation.y=plan.turn;root.add(this.group);this.center=new THREE.Vector3(plan.x,20,plan.z);
  const outline=[...plan.port.map(([z,x])=>[x,z]),...[...plan.starboard].reverse().map(([z,x])=>[x,z])],paint=shipPaint(surfaces),deck=deckPaint(paintDeck(outline,random),surfaces),add=(m,name)=>{m.name=name;m.castShadow=m.receiveShadow=true;this.group.add(m);return m;};
  const body=new Kit(),glass=new Kit(),fine=new Kit();body.add(hullGeometry(),HAZE);structure(body,outline);hangar(body);
  for(const [s,z] of LIFTS){const low=z===-2,y=low?HANGAR:DECK;body.box(14.2,1.3,20.6,s*30.1,y-.7,z,0x737c80);if(low)body.beam([s*24,18,z-9],[s*36.6,HANGAR,z-9.6],.09,DARK).beam([s*24,18,z+9],[s*36.6,HANGAR,z+9.6],.09,DARK);const g=new THREE.PlaneGeometry(14.2,20.6);g.rotateX(-Math.PI/2);g.translate(s*30.1,0,z);const p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++){p.setY(i,y+.01);uv.setXY(i,...DECK_UV(p.getX(i),p.getZ(i)));}add(new THREE.Mesh(g,deck),'Deck lift');}
  island(fine,glass);deckGear(fine);
  add(body.mesh(paint),'Carrier hull');add(new THREE.Mesh(deckGeometry(outline),deck),'Flight deck');this.fine=add(fine.mesh(paint),'Carrier island and deck gear');
  add(glass.mesh(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.08,metalness:.55,envMapIntensity:1.5})),'Bridge glass');
  const lit=add(new THREE.Mesh(lamps(),new THREE.MeshBasicMaterial({color:0xfff0cf})),'Hangar lamps');lit.castShadow=false;
  const number=new THREE.MeshStandardMaterial({map:numberTexture('96'),transparent:true,alphaTest:.3,roughness:.8});for(const s of [-1,1]){const n=add(new THREE.Mesh(new THREE.PlaneGeometry(8.4,6.3),number),'Hull number');n.position.set(s>0?34.3:24.7,30.95,s>0?46:47);n.scale.setScalar(.6);n.rotation.y=s*Math.PI/2;n.castShadow=false;}
  // Squadron, helicopters, radar aircraft and tractors.
  const skin=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.22}),dummy=new THREE.Object3D(),place=(geometry,list,name)=>{const m=new THREE.InstancedMesh(geometry,skin,list.length);list.forEach(([x,z,turn,y=DECK],i)=>{dummy.position.set(x,y,z);dummy.rotation.set(0,turn,0);dummy.scale.setScalar(1);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);});m.computeBoundingSphere();return add(m,name);};
  this.small=[this.fine,place(parkedJet(),[...JETS,...LOW.map(j=>[...j,HANGAR])],'Deck squadron'),place(radarPlane(),[[15.5,45,.15],[13,88,.5]],'Radar aircraft'),place(helicopter(),[[-33,-20,.1],[-33.5,2,.1],[15,25,.2]],'Helicopters'),place(tractor(),[[6,-122,.4],[-3,-52,.1],[20,-38,1.2],[21,18,.2],[14,118,1.5],[-20,112,.7],[19.5,76,0],[7,-92,2]],'Deck tractors')];
  // Turning search radar on the aft tower, and a bar antenna on the mast.
  const spin=(build,x,y,z,speed)=>{const k=new Kit();build(k);const m=add(k.mesh(paint),'Search radar');m.position.set(x,y,z);m.userData.speed=speed;return m;};
  this.spinners=[spin(k=>{for(let i=0;i<9;i++){const y=i*.52;k.beam([-3.7,y,-.5-((i-4)/4)**2*-.7],[3.7,y,-.5-((i-4)/4)**2*-.7],.05,PALE,4);}for(let i=0;i<9;i++)k.beam([-3.7+i*.925,0,.15],[-3.7+i*.925,4.2,.15],.06,PALE,4);k.box(7.4,.16,.2,0,0,.1,HAZE).box(7.4,.16,.2,0,4.2,.1,HAZE).beam([0,.3,0],[0,1.2,-2.2],.1,HAZE).box(1,.6,.5,0,1.4,-2.2,PALE).box(1.1,.9,1.1,0,-.3,0,HAZE);},29,53.3,65.5,.62),spin(k=>k.box(3.6,.42,.4,0,0,0,0xdfe2de).tube(.2,.2,.7,0,-.5,0,HAZE),29.3,67.6,32.3,2.4)];
  this.small.push(...this.spinners);this.foam(root);
 }
 // Lapping water along the hull.
 foam(root){
  const p=[],a=[],ix=[],add=(x,z,nx,nz)=>{p.push(x-nx*.8,.22,z-nz*.8,x+nx*5.5,.22,z+nz*5.5);a.push(1,0);};
  for(const side of [1,-1])for(let i=0;i<=80;i++){const t=side>0?i/80:1-i/80,z=mix(stem(0)+.2,STERN,t);add(side*beam(side,0,z),z,side*(t>.02?1:.6),t<.12?-.5*(1-t/.12):0);}
  const n=p.length/6;for(let i=0;i<n;i++){const u=i*2,v=((i+1)%n)*2;ix.push(u,u+1,v,v,u+1,v+1);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('near',new THREE.Float32BufferAttribute(a,1));g.setIndex(ix);
  this.lap=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{time:{value:0}},vertexShader:'attribute float near;varying float n;varying vec2 w;void main(){n=near;w=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying float n;varying vec2 w;uniform float time;float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float s(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}void main(){float k=s(w*.55+vec2(0,time*.25))*.6+s(w*1.7-time*.3)*.4;gl_FragColor=vec4(.74,.82,.80,smoothstep(.95-n*.75,1.15-n*.35,k+n*.18)*.62);\n#include <colorspace_fragment>\n}'});
  const m=new THREE.Mesh(g,this.lap);m.name='Water along the hull';m.renderOrder=40;m.userData.noShadow=true;this.group.add(m);this.small.push(m);
 }
 // Local ship position to world, used by the map.
 world(x,z,target=new THREE.Vector3()){const c=Math.cos(plan.turn),s=Math.sin(plan.turn);return target.set(plan.x+x*c+z*s,0,plan.z-x*s+z*c);}
 update(time,camera){
  const away=camera.position.distanceTo(this.center);this.lap.uniforms.time.value=time;for(const m of this.small)m.visible=away<4200;for(const m of this.spinners)m.rotation.y=time*m.userData.speed;
 }
 drawMap(ctx,project){
  const draw=(points,fill,stroke)=>{ctx.beginPath();points.forEach(([x,z],i)=>{const p=project(this.world(x,z));i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y);});ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.lineWidth=.7;ctx.strokeStyle=stroke;ctx.stroke();}};
  draw([...plan.port.map(([z,x])=>[x,z]),...[...plan.starboard].reverse().map(([z,x])=>[x,z])],'#59636a','#e9f3f6');draw([[24,20],[35,20],[35,68],[24,68]],'#cfd8dc');
 }
}
export const CARRIER={name:'CARRIER 96',center:[plan.x,plan.z]};
