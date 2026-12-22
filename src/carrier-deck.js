import * as THREE from 'three';
// The flight deck is painted at 12 pixels per metre: non-skid patches, landing area, catapults, lifts, stains and tyre marks.
const K=4096/340;
export const DECK_UV=(x,z)=>[(z+170)/340,(x+42.5)/85];
// The landing area runs 9 degrees off the ship's axis. d = metres from the stern, off = metres right of its centre line.
const A=[166,5.6],B=[-58,-30],LONG=Math.hypot(B[0]-A[0],B[1]-A[1]),UZ=(B[0]-A[0])/LONG,UX=(B[1]-A[1])/LONG;
export const LANDING={length:LONG,angle:Math.atan2(-UX,-UZ),at:(d,off=0)=>[A[1]+UX*d-UZ*off,A[0]+UZ*d+UX*off]};
export const WIRES=[52,65,78,91];
export const CATAPULTS=[[12.5,-70,6.5,-162],[-9.5,-66,-6.5,-162],[-21,34,-31.5,-55],[-32.5,26,-38,-55]];
export const LIFTS=[[1,-51],[1,-2],[1,84],[-1,87]];
export function paintDeck(outline,random){
 const c=document.createElement('canvas');c.width=4096;c.height=1024;const g=c.getContext('2d');g.fillStyle='#4b5054';g.fillRect(0,0,4096,1024);
 g.setTransform(K,0,0,-K,170*K,42.5*K); // from here on: first number = metres aft, second = metres to starboard
 const line=(p,w,style,dash)=>{g.beginPath();p.forEach(([x,z],i)=>i?g.lineTo(z,x):g.moveTo(z,x));g.lineWidth=w;g.strokeStyle=style;g.setLineDash(dash||[]);g.stroke();g.setLineDash([]);};
 const area=(p,style)=>{g.beginPath();p.forEach(([x,z],i)=>i?g.lineTo(z,x):g.moveTo(z,x));g.closePath();g.fillStyle=style;g.fill();};
 const strip=(d0,d1,o0,o1)=>[LANDING.at(d0,o0),LANDING.at(d1,o0),LANDING.at(d1,o1),LANDING.at(d0,o1)];
 for(let z=-170;z<170;z+=9)for(let x=-43;x<43;x+=6.5){const v=random();g.fillStyle=v>.5?`rgba(150,154,152,${(v-.5)*.15})`:`rgba(12,14,16,${(.5-v)*.3})`;g.fillRect(z,x,9,6.5);}
 area(strip(0,LONG,-11.5,11.5),'rgba(24,27,30,.34)');
 for(let i=0;i<420;i++){const z=random()*340-170,x=random()*84-42,r=.4+random()**3*4.5,a=.03+random()*.09;g.beginPath();g.ellipse(z,x,r*(1+random()*2.4),r,random()*3,0,7);g.fillStyle=random()>.72?`rgba(150,112,76,${a*.7})`:`rgba(10,11,13,${a})`;g.fill();}
 // tie-down points every three metres
 g.fillStyle='rgba(14,16,18,.62)';for(let z=-165;z<166;z+=3)for(let x=-42;x<42;x+=3){g.beginPath();g.arc(z,x,.11,0,7);g.fill();}
 // rubber from thousands of landings
 for(let i=0;i<260;i++){const d=38+random()*30,l=18+random()*78,o=(random()+random()-1)*4.2+(random()>.5?1.7:-1.7);line([LANDING.at(d,o),LANDING.at(Math.min(LONG-6,d+l),o+(random()-.5)*2)],.24+random()*.3,`rgba(8,9,10,${.05+random()*.12})`);}
 for(const [x0,z0,x1,z1] of CATAPULTS){
  const l=Math.hypot(x1-x0,z1-z0),nx=(z1-z0)/l,nz=-(x1-x0)/l,side=o=>[[x0+nx*o,z0+nz*o],[x1+nx*o,z1+nz*o]];
  for(let i=0;i<26;i++){const t=random()*.9,o=(random()-.5)*3;line([[x0+(x1-x0)*t+nx*o,z0+(z1-z0)*t+nz*o],[x0+(x1-x0)*Math.min(1,t+.25)+nx*o,z0+(z1-z0)*Math.min(1,t+.25)+nz*o]],.7,'rgba(10,11,12,.07)');}
  line(side(0),1.5,'#5d6265');line(side(0),.34,'#0c0e10');for(const o of [-1.9,1.9])line(side(o),.22,'#d9dcd6',[3,2.2]);
  g.save();g.translate(z0+7,x0);const s=g.createRadialGradient(0,0,1,0,0,10);s.addColorStop(0,'rgba(8,8,9,.62)');s.addColorStop(1,'rgba(8,8,9,0)');g.fillStyle=s;g.fillRect(-11,-11,22,22);g.restore();
 }
 for(const o of [-11.5,11.5])line([LANDING.at(3,o),LANDING.at(LONG-2,o)],.75,'#e6e7e1');
 line([LANDING.at(4,0),LANDING.at(LONG-3,0)],.9,'#e7e8e2',[7,4.5]);for(const o of [-.62,.62])line([LANDING.at(4,o),LANDING.at(LONG-3,o)],.22,'#e2ac24',[7,4.5]);
 line([LANDING.at(8,16),LANDING.at(LONG-6,16)],.6,'#d8dad4');line([LANDING.at(8,16),LANDING.at(LONG-6,16)],.6,'#b33327',[2.4,2.4]);
 for(let i=0;i<8;i++)area(strip(0,2.6,-11+i*2.9,-9.6+i*2.9),'#e6e7e1');
 for(const d of WIRES){area(strip(d-.3,d+.3,-13,13),'rgba(12,13,14,.55)');for(const o of [-14,14])area(strip(d-1.1,d+1.1,o-1.4,o+1.4),'#23272a');}
 for(const [s,z] of LIFTS){const x0=s*23,x1=s*37;line([[x0,z-10.6],[x1,z-10.6],[x1,z+10.6],[x0,z+10.6],[x0,z-10.6]],.55,'#d9b130');line([[x0,z-10.6],[x1,z-10.6],[x1,z+10.6],[x0,z+10.6],[x0,z-10.6]],.55,'#1c1f21',[1.6,1.6]);}
 // walkway around the island and deck edge line
 line([[21.4,17],[21.4,70]],.35,'#d9b130');line(outline.map(([x,z])=>[x-Math.sign(x)*1.3,z*.994]).concat([[outline[0][0]+1.3,outline[0][1]*.994]]),.3,'#cfd2cc');
 // Hull number. 96 reads the same from ahead and astern, and belongs to no real carrier.
 const word=(text,x,z,size,turn,color,wide=1)=>{g.save();g.translate(z,x);g.scale(1,-1);g.rotate(turn);g.scale(wide,1);g.font=`900 ${size}px Arial,Helvetica,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.lineWidth=size*.05;g.strokeStyle='rgba(20,22,24,.8)';g.strokeText(text,0,0);g.fillStyle=color;g.fillText(text,0,0);g.restore();};
 word('96',1.2,-146,17,-Math.PI/2,'#dfe1da',.82);
 for(const [x,z] of [[19,-70],[19,-28],[19,12],[18,74],[14,104],[-20,60],[-22,112]]){g.beginPath();g.arc(z,x,1.05,0,7);g.fillStyle='#a5362a';g.fill();g.beginPath();g.arc(z,x,.6,0,7);g.fillStyle='#e6e7e1';g.fill();}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=16;return t;
}
export function numberTexture(text){const c=document.createElement('canvas');c.width=256;c.height=192;const g=c.getContext('2d');g.font='900 190px Arial,Helvetica,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#17191b';g.fillText(text,136,112);g.fillStyle='#f1f2ec';g.fillText(text,128,104);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}
