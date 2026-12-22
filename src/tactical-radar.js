import { Vector3, MathUtils } from 'three';

const HALF=104,UP=new Vector3(0,1,0),FONT='Space,Arial,sans-serif';
export class TacticalRadar {
  constructor(canvas){
    this.canvas=canvas;this.ctx=canvas.getContext('2d');canvas.width=canvas.height=660;
    this.forward=new Vector3();this.right=new Vector3();this.relative=new Vector3();this.nose=new Vector3();this.center=new Vector3();this.contacts=[];this.zoomRange=1300;this.northUp=false;this.waypoint=null;this.trail=[];
  }
  toggleOrientation(){this.northUp=!this.northUp;return this.northUp;}
  clearWaypoint(){this.waypoint=null;}
  resetNavigation(){this.waypoint=null;this.trail.length=0;}
  translate(offset){this.waypoint?.sub(offset);for(const p of this.trail)p.sub(offset);}
  // The map fills its square frame: HALF canvas units from the centre reach `range` metres.
  setWaypointFromEvent(event,player){const box=this.canvas.getBoundingClientRect(),x=(event.clientX-box.left)/box.width*220-110,y=(event.clientY-box.top)/box.height*220-110;if(Math.max(Math.abs(x),Math.abs(y))>HALF)return null;this.waypoint=this.center.clone().setY(player.position.y).addScaledVector(this.right,x*this.range/HALF).addScaledVector(this.forward,-y*this.range/HALF);return this.waypoint;}
  fit(enemies,player,city=false){
    const farthest=Math.max(400,...enemies.filter(e=>!e.dead).map(e=>e.mesh.position.distanceTo(player.position)*1.25));
    this.zoomRange=[650,1300,2600,3500].find(r=>r>=farthest)||7000;
    if(city)this.zoomRange=MathUtils.clamp(this.zoomRange,2600,3500);
  }
  zoom(direction){const ranges=[325,650,1300,2600,3500,7000],i=ranges.indexOf(this.zoomRange);this.zoomRange=ranges[MathUtils.clamp(i+direction,0,ranges.length-1)];}
  draw(player,enemies,pickups,rocks,expanded=false,world=null,race=null){
    const ctx=this.ctx,c=110,r=HALF,range=expanded?(world?Math.min(this.zoomRange,world.city.area[2]):this.zoomRange):world?1300:650,size=expanded?1320:440;
    if(this.canvas.width!==size)this.canvas.width=this.canvas.height=size;
    this.range=range;ctx.setTransform(size/220,0,0,size/220,0,0);ctx.clearRect(0,0,220,220);
    this.forward.set(0,0,-1);if(!this.northUp)this.forward.applyQuaternion(player.quaternion);this.forward.y=0;
    if(this.forward.lengthSq()<.01)this.forward.set(0,0,-1);this.forward.normalize();
    this.right.crossVectors(this.forward,UP).normalize();
    // The big north-up map stops at the edge of the surveyed city instead of running past it.
    this.center.copy(player.position);if(expanded&&world&&this.northUp){const [ax,az,half]=world.city.area,limit=half-range;this.center.x=MathUtils.clamp(this.center.x,ax-limit,ax+limit);this.center.z=MathUtils.clamp(this.center.z,az-limit,az+limit);}
    // Text and symbols keep a readable size on the small map and stay fine on the large one.
    const unit=expanded?1:1.75,plain=pos=>{this.relative.copy(pos).sub(this.center);return {x:c+this.relative.dot(this.right)*r/range,y:c-this.relative.dot(this.forward)*r/range};};
    const project=pos=>{
      const distance=pos.distanceTo(player.position);this.relative.copy(pos).sub(this.center);
      const x=this.relative.dot(this.right),y=-this.relative.dot(this.forward),reach=Math.max(Math.abs(x),Math.abs(y)),scale=r/Math.max(reach,range);
      return {x:c+x*scale,y:c+y*scale,dx:x,dy:y,distance,altitude:pos.y-player.position.y,outside:reach>range};
    };
    const text=(label,x,y,px,fill='#fff')=>{ctx.font=`600 ${px}px ${FONT}`;ctx.lineJoin='round';ctx.lineWidth=px*.32;ctx.strokeStyle='#0d1622d9';ctx.strokeText(label,x,y);ctx.fillStyle=fill;ctx.fillText(label,x,y);};
    if(world)world.drawMap(ctx,plain,expanded);
    else{
      const glow=ctx.createRadialGradient(c,c,4,c,c,150);glow.addColorStop(0,'#24364f');glow.addColorStop(1,'#101a2a');ctx.fillStyle=glow;ctx.fillRect(0,0,220,220);
      ctx.strokeStyle='#ffffff26';ctx.lineWidth=.7;for(const radius of [r/3,r*2/3,r]){ctx.beginPath();ctx.arc(c,c,radius,0,Math.PI*2);ctx.stroke();}
      ctx.fillStyle='#8d9bb080';for(const rock of rocks){if(rock.active===false)continue;const p=project(rock.pos);if(p.outside)continue;ctx.beginPath();ctx.arc(p.x,p.y,MathUtils.clamp(rock.r/range*r,1.2,8),0,Math.PI*2);ctx.fill();}
    }
    if(race)race.drawRadar(ctx,plain,unit);
    for(const pickup of race?[]:pickups){const p=project(pickup.mesh.position);if(p.outside)continue;ctx.beginPath();ctx.arc(p.x,p.y,2*unit,0,Math.PI*2);ctx.fillStyle='#ffc62e';ctx.strokeStyle='#0d1622b0';ctx.lineWidth=.7*unit;ctx.stroke();ctx.fill();}
    if(!this.trail.length||this.trail[this.trail.length-1].distanceTo(player.position)>18){this.trail.push(player.position.clone());if(this.trail.length>80)this.trail.shift();}
    ctx.strokeStyle='#ffffffb0';ctx.lineWidth=.9*unit;ctx.beginPath();let drawing=false;for(const point of this.trail){const p=project(point);if(p.outside){drawing=false;continue;}drawing?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y);drawing=true;}ctx.stroke();
    ctx.textAlign='center';
    if(this.waypoint){const p=project(this.waypoint);ctx.setLineDash([3*unit,2.5*unit]);ctx.strokeStyle='#fff';ctx.lineWidth=unit;ctx.beginPath();const from=plain(player.position);ctx.moveTo(from.x,from.y);ctx.lineTo(p.x,p.y);ctx.stroke();ctx.setLineDash([]);ctx.beginPath();ctx.arc(p.x,p.y,3.4*unit,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.beginPath();ctx.arc(p.x,p.y,1.7*unit,0,Math.PI*2);ctx.fillStyle='#1d6fd1';ctx.fill();if(expanded)text('Your mark',p.x,Math.min(212,p.y+10),4.6);}
    this.contacts=enemies.filter(e=>!e.dead).map(e=>({...project(e.mesh.position),boss:e.isBoss,ally:!!e.ally})).sort((a,b)=>a.distance-b.distance);
    this.contacts.forEach((p,i)=>{
      ctx.fillStyle=p.ally?'#7be3a0':'#ff5742';ctx.strokeStyle='#fff';ctx.lineWidth=.8*unit;ctx.beginPath();
      if(p.outside){const k=2.6*unit;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(Math.atan2(p.dy,p.dx));ctx.moveTo(k,0);ctx.lineTo(-k,-k);ctx.lineTo(-k,k);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore();}
      else{ctx.arc(p.x,p.y,(p.boss?4.4:2.7)*unit,0,Math.PI*2);ctx.stroke();ctx.fill();}
      if(expanded&&i<8&&!p.outside&&!this.contacts.slice(0,i).some(q=>Math.abs(q.x-p.x)<18&&Math.abs(q.y-p.y)<6))text(p.boss?'Revenant':`${Math.round(p.distance)} m${Math.abs(p.altitude)>35?p.altitude>0?' ▲':' ▼':''}`,MathUtils.clamp(p.x,16,204),p.y>200?p.y-5:p.y+8,4.4);
    });
    const here=plain(player.position);ctx.save();ctx.translate(here.x,here.y);const nose=this.nose.set(0,0,-1).applyQuaternion(player.quaternion);if(this.northUp)ctx.rotate(Math.atan2(nose.x,-nose.z));ctx.scale(unit,unit);ctx.beginPath();ctx.moveTo(0,-6);ctx.lineTo(-4.4,5);ctx.lineTo(0,2.4);ctx.lineTo(4.4,5);ctx.closePath();ctx.lineJoin='round';ctx.strokeStyle='#0d1622';ctx.lineWidth=1.8;ctx.stroke();ctx.fillStyle='#fff';ctx.fill();ctx.restore();
    // North marker rides the edge of the frame.
    const nx=-this.right.z,ny=this.forward.z,reach=Math.max(Math.abs(nx),Math.abs(ny))||1,edge=r-5*unit;text('N',c+nx/reach*edge,c+ny/reach*edge+2.6*unit,6.5*unit);
    const put=(id,value)=>{const el=document.getElementById(id);if(el&&el.textContent!==value)el.textContent=value;};
    put('map-range',range>=1000?`${(range/1000).toFixed(1)} KM`:`${range} M`);
    document.getElementById('map-zoom-in').disabled=this.zoomRange<=325;document.getElementById('map-zoom-out').disabled=this.zoomRange>=7000;
    const allies=this.contacts.filter(p=>p.ally).length,hostile=this.contacts.length-allies;put('map-contact-count',`${hostile} ${hostile===1?'enemy':'enemies'}${allies?`, ${allies} allies`:''}`);
    const nearest=this.contacts.find(p=>!p.ally)||this.contacts[0];
    const bearing=nearest?(Math.abs(nearest.dx)>Math.abs(nearest.dy)?(nearest.dx<0?(this.northUp?'west':'left'):(this.northUp?'east':'right')):(nearest.dy<0?(this.northUp?'north':'ahead'):(this.northUp?'south':'behind'))):'';
    put('map-nearest',nearest?`${Math.round(nearest.distance)} m ${bearing}`:'All clear');
    put('map-orientation',this.northUp?'North up':'Heading up');put('map-route',this.waypoint?`Your mark: ${Math.round(player.position.distanceTo(this.waypoint))} m away`:expanded?'Click the map to set a mark. N turns it north up.':'');
    return this.contacts;
  }
  status(){return {visible:true,range:this.range,northUp:this.northUp,waypoint:this.waypoint?.toArray()||null,trail:this.trail.length,contacts:this.contacts.map(p=>({distance:Math.round(p.distance),x:+p.dx.toFixed(1),y:+p.dy.toFixed(1),altitude:Math.round(p.altitude),offRange:p.outside,boss:p.boss}))};}
}
