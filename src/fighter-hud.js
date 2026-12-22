import { Vector3 } from 'three';
import { FEET, KNOTS } from './fighter-flight.js';
// The glass in front of a fighter pilot: pitch ladder, flight path marker, heading, speed, altitude, G and throttle.
const INK='#b8ffcf',WARN='#ff6a52',FONT='600 13px Space,Arial,sans-serif',DEG=180/Math.PI;
export class FighterHud {
 constructor(){const c=this.canvas=document.createElement('canvas');c.id='fighter-hud';c.setAttribute('aria-hidden','true');document.getElementById('ui').prepend(c);this.ctx=c.getContext('2d');this.point=new Vector3();this.shown=false;this.ratio=0;}
 update(visible,{player,camera,flight,velocity,speed,throttle,burner,ground,city}){
  if(visible!==this.shown){this.shown=visible;this.canvas.classList.toggle('hidden',!visible);document.body.classList.toggle('fighter-hud',visible);}if(!visible)return;
  const small=innerWidth<=760,W=small?300:560,H=small?250:400,ratio=Math.min(2,devicePixelRatio||1),ctx=this.ctx;
  if(this.ratio!==ratio+W){this.ratio=ratio+W;this.canvas.width=W*ratio;this.canvas.height=H*ratio;this.canvas.style.width=W+'px';this.canvas.style.height=H+'px';}
  // The display is centred on where the nose points, wherever the camera is.
  const place=v=>{v.project(camera);return v.z<1?[(v.x*.5+.5)*innerWidth,(-v.y*.5+.5)*innerHeight]:null;},bore=place(this.point.set(0,0,-600).applyQuaternion(player.quaternion).add(player.position))||[innerWidth/2,innerHeight*.45];
  const cx=Math.max(W*.42,Math.min(innerWidth-W*.42,bore[0])),cy=Math.max(H*.52,Math.min(innerHeight-H*.55,bore[1]));this.canvas.style.transform=`translate(${Math.round(cx-W/2)}px,${Math.round(cy-H/2)}px)`;
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,W,H);ctx.translate(W/2,H/2);ctx.font=FONT;ctx.lineJoin='round';ctx.textBaseline='middle';
  const line=(...p)=>{ctx.beginPath();for(let i=0;i<p.length;i+=2)i?ctx.lineTo(p[i],p[i+1]):ctx.moveTo(p[i],p[i+1]);ctx.strokeStyle='#04140a80';ctx.lineWidth=3.4;ctx.stroke();ctx.strokeStyle=INK;ctx.lineWidth=1.5;ctx.stroke();};
  const text=(s,x,y,align='center',color=INK,font=FONT)=>{ctx.font=font;ctx.textAlign=align;ctx.strokeStyle='#04140a99';ctx.lineWidth=3;ctx.strokeText(s,x,y);ctx.fillStyle=color;ctx.fillText(s,x,y);};
  // pitch ladder, turned with the horizon
  const perDegree=innerHeight/camera.fov*.8,pitch=flight.pitch*DEG,half=H*.36;
  ctx.save();ctx.beginPath();ctx.rect(-W*.27,-half,W*.54,half*2);ctx.clip();ctx.rotate(flight.bank);
  for(let d=-90;d<=90;d+=10){const y=(pitch-d)*perDegree;if(Math.abs(y)>H*.6)continue;const w=d===0?W*.24:W*.105,gap=W*.055,tick=d>0?7:-7;
   if(d<0)ctx.setLineDash([9,6]);line(-gap-w,y,-gap,y);line(gap,y,gap+w,y);ctx.setLineDash([]);if(d){line(-gap-w,y,-gap-w,y+tick);line(gap+w,y,gap+w,y+tick);text(String(Math.abs(d)),-gap-w-14,y);text(String(Math.abs(d)),gap+w+14,y);}}
  ctx.restore();
  // boresight cross and the flight path marker: where the jet is really going
  line(-8,0,-3,0);line(3,0,8,0);line(0,-8,0,-3);
  if(velocity.lengthSq()>100){const p=place(this.point.copy(velocity).normalize().multiplyScalar(600).add(player.position));if(p){const x=Math.max(-W*.26,Math.min(W*.26,p[0]-cx)),y=Math.max(-half,Math.min(half,p[1]-cy));ctx.beginPath();ctx.arc(x,y,6,0,7);ctx.strokeStyle='#04140a80';ctx.lineWidth=3.4;ctx.stroke();ctx.strokeStyle=INK;ctx.lineWidth=1.5;ctx.stroke();line(x-16,y,x-6,y);line(x+6,y,x+16,y);line(x,y-13,x,y-6);}}
  // heading tape; phones have no room for it and show heading on the map
  if(!small){const heading=((-flight.yaw*DEG)%360+360)%360,top=-H*.44;ctx.save();ctx.beginPath();ctx.rect(-W*.2,top-12,W*.4,34);ctx.clip();
  for(let d=Math.floor(heading/5)*5-30;d<=heading+35;d+=5){const x=(d-heading)*W*.0075,n=(d%360+360)%360;line(x,top+14,x,top+(d%10?17:20));if(n%10===0)text({0:'N',90:'E',180:'S',270:'W'}[n]||String(n/10).padStart(2,'0'),x,top+4);}ctx.restore();line(-5,top+28,0,top+22,5,top+28);}
  // speed on the left, altitude on the right, in the units pilots use
  const box=(x,s,label)=>{const w=66;line(x-w/2,-13,x+w/2,-13,x+w/2,13,x-w/2,13,x-w/2,-13);text(s,x,1,'center',INK,'700 17px Space,Arial,sans-serif');text(label,x,-24);};
  const sx=-W*.39,ax=W*.39,alt=player.position.y*FEET;box(sx,String(Math.round(speed*KNOTS)),'KT');box(ax,Math.round(alt).toLocaleString('en-US'),city?'FT':'REL');
  text(`G ${flight.gForce.toFixed(1)}`,sx-32,32,'left',flight.gForce>6.8?WARN:INK);text(`α ${flight.aoa.toFixed(0)}`,sx-32,50,'left');text(burner?'AFTERBURNER':`THR ${Math.round(throttle*100)}%`,sx-32,68,'left',burner?'#ffd23f':INK);
  text(`${velocity.y>=0?'+':'−'}${Math.round(Math.abs(velocity.y)*FEET*60/100)*100} fpm`,ax+36,32,'right');if(city&&ground<900)text(`R ${Math.max(0,Math.round(ground*FEET))}`,ax+36,50,'right');
  if(!small){line(sx-46,40,sx-46,-40);const y=40-80*Math.min(1,throttle);ctx.fillStyle=burner?'#ffd23f':INK;ctx.fillRect(sx-50,y-2,8,4);}
  if(flight.recovering)this.warn(text,'AUTO PULL-UP');else if(flight.stalled)this.warn(text,'STALL: NOSE DOWN, ADD POWER');
 }
 warn(text,message){if(performance.now()%500<360)text(message,0,60,'center',WARN,'700 18px Space,Arial,sans-serif');}
}
