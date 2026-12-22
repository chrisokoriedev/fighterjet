import { Vector3, MathUtils } from 'three';

export class TacticalRadar {
  constructor(canvas){
    this.canvas=canvas;this.ctx=canvas.getContext('2d');canvas.width=canvas.height=660;
    this.forward=new Vector3();this.right=new Vector3();this.relative=new Vector3();this.contacts=[];this.zoomRange=1300;this.northUp=false;this.waypoint=null;this.trail=[];
  }
  toggleOrientation(){this.northUp=!this.northUp;return this.northUp;}
  clearWaypoint(){this.waypoint=null;}
  resetNavigation(){this.waypoint=null;this.trail.length=0;}
  translate(offset){this.waypoint?.sub(offset);for(const p of this.trail)p.sub(offset);}
  setWaypointFromEvent(event,player){const box=this.canvas.getBoundingClientRect(),x=(event.clientX-box.left)/box.width*220-110,y=(event.clientY-box.top)/box.height*220-110;if(Math.hypot(x,y)>91)return null;this.waypoint=player.position.clone().addScaledVector(this.right,x*this.range/91).addScaledVector(this.forward,-y*this.range/91);return this.waypoint;}
  fit(enemies,player){
    const farthest=Math.max(400,...enemies.filter(e=>!e.dead).map(e=>e.mesh.position.distanceTo(player.position)*1.25));
    this.zoomRange=[650,1300,2600,3500].find(r=>r>=farthest)||7000;
  }
  zoom(direction){const ranges=[325,650,1300,2600,3500,7000],i=ranges.indexOf(this.zoomRange);this.zoomRange=ranges[MathUtils.clamp(i+direction,0,ranges.length-1)];}
  draw(player,enemies,pickups,rocks,expanded=false,world=null,race=null){
    const ctx=this.ctx,units=220,c=110,r=91,range=expanded?this.zoomRange:650;
    this.range=range;ctx.setTransform(3,0,0,3,0,0);ctx.clearRect(0,0,units,units);
    this.forward.set(0,0,-1);if(!this.northUp)this.forward.applyQuaternion(player.quaternion);this.forward.y=0;
    if(this.forward.lengthSq()<.01)this.forward.set(0,0,-1);this.forward.normalize();
    this.right.crossVectors(this.forward,new Vector3(0,1,0)).normalize();
    const project=pos=>{
      this.relative.copy(pos).sub(player.position);
      const x=this.relative.dot(this.right),y=-this.relative.dot(this.forward),distance=this.relative.length();
      const flat=Math.hypot(x,y),scale=flat>range?r/flat:r/range;
      return {x:c+x*scale,y:c+y*scale,dx:x,dy:y,distance,altitude:this.relative.y,outside:flat>range};
    };
    const glow=ctx.createRadialGradient(c,c,2,c,c,r);glow.addColorStop(0,'#23413933');glow.addColorStop(1,'#0b171700');ctx.fillStyle=glow;ctx.fillRect(0,0,220,220);
    ctx.strokeStyle='#9ac6b32e';ctx.lineWidth=.8;
    for(const radius of [r/3,r*2/3,r]){ctx.beginPath();ctx.arc(c,c,radius,0,Math.PI*2);ctx.stroke();}
    ctx.beginPath();ctx.moveTo(c-r,c);ctx.lineTo(c+r,c);ctx.moveTo(c,c-r);ctx.lineTo(c,c+r);ctx.stroke();
    ctx.fillStyle='#9bb7aa';ctx.font='8px Space,Arial';ctx.textAlign='center';ctx.fillText(this.northUp?'NORTH':'AHEAD',c,11);ctx.fillText(this.northUp?'SOUTH':'BEHIND',c,215);ctx.fillText(this.northUp?'W':'L',8,c+3);ctx.fillText(this.northUp?'E':'R',212,c+3);
    // Terrain is deliberately subdued; orange/red hostile contacts are the focus.
    ctx.save();ctx.beginPath();ctx.arc(c,c,r-2,0,Math.PI*2);ctx.clip();
    ctx.fillStyle='#94aba735';
    if(world)world.drawMap(ctx,pos=>{this.relative.copy(pos).sub(player.position);return {x:c+this.relative.dot(this.right)*r/range,y:c-this.relative.dot(this.forward)*r/range};},expanded);
    for(const rock of (world?[]:rocks)){if(rock.active===false)continue;const p=project(rock.pos);if(p.outside)continue;ctx.beginPath();ctx.arc(p.x,p.y,MathUtils.clamp(rock.r/range*r,1,7),0,Math.PI*2);ctx.fill();}
    if(race)race.drawRadar(ctx,pos=>{this.relative.copy(pos).sub(player.position);return {x:c+this.relative.dot(this.right)*r/range,y:c-this.relative.dot(this.forward)*r/range};});
    ctx.strokeStyle='#a6edc87a';ctx.lineWidth=1;
    for(const pickup of pickups){const p=project(pickup.mesh.position);if(p.outside)continue;ctx.beginPath();ctx.moveTo(p.x,p.y-2.5);ctx.lineTo(p.x+2.5,p.y);ctx.lineTo(p.x,p.y+2.5);ctx.lineTo(p.x-2.5,p.y);ctx.closePath();ctx.stroke();}
    if(!this.trail.length||this.trail[this.trail.length-1].distanceTo(player.position)>18){this.trail.push(player.position.clone());if(this.trail.length>80)this.trail.shift();}
    ctx.strokeStyle='#b5e3cf66';ctx.lineWidth=.75;ctx.beginPath();let drawing=false;for(const point of this.trail){const p=project(point);if(p.outside){drawing=false;continue;}drawing?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y);drawing=true;}ctx.stroke();
    if(this.waypoint){const p=project(this.waypoint);ctx.setLineDash([2,3]);ctx.strokeStyle='#91cbff99';ctx.beginPath();ctx.moveTo(c,c);ctx.lineTo(p.x,p.y);ctx.stroke();ctx.setLineDash([]);ctx.strokeStyle='#b4dcff';ctx.lineWidth=1.3;ctx.beginPath();ctx.moveTo(p.x,p.y-5);ctx.lineTo(p.x+4,p.y);ctx.lineTo(p.x,p.y+5);ctx.lineTo(p.x-4,p.y);ctx.closePath();ctx.stroke();if(expanded){ctx.font='5px monospace';ctx.fillStyle='#bbddff';ctx.textAlign='center';ctx.fillText('NAV',p.x,Math.min(195,p.y+12));}}
    ctx.restore();
    this.contacts=enemies.filter(e=>!e.dead).map(e=>({...project(e.mesh.position),boss:e.isBoss,ally:!!e.ally})).sort((a,b)=>a.distance-b.distance);
    const labels=[];
    this.contacts.forEach((p,i)=>{
      const color=p.ally?'#8bead6':p.boss?'#ff6880':'#ff9a76';ctx.fillStyle=color;ctx.strokeStyle=color;ctx.lineWidth=1.3;
      if(p.outside){
        ctx.save();ctx.translate(p.x,p.y);ctx.rotate(Math.atan2(p.dy,p.dx));ctx.beginPath();ctx.moveTo(5,0);ctx.lineTo(-3,-3.5);ctx.lineTo(-1,0);ctx.lineTo(-3,3.5);ctx.closePath();ctx.fill();ctx.restore();
      }else{
        ctx.shadowColor=color;ctx.shadowBlur=8;ctx.beginPath();ctx.arc(p.x,p.y,p.boss?4:2.8,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
        if(i===0||p.boss){ctx.beginPath();ctx.arc(p.x,p.y,p.boss?7:6,0,Math.PI*2);ctx.stroke();}
      }
      if((expanded&&i<12)||i===0){
        const label=p.boss?'BOSS':`${Math.round(p.distance)}m`;
        ctx.font=`${expanded?5.5:11}px Space,Arial`;ctx.textAlign='left';
        const width=ctx.measureText(label).width,lx=MathUtils.clamp(p.x+7,17,202-width);let ly=MathUtils.clamp(p.y-7,23,190);
        for(let tries=0;tries<12&&labels.some(a=>lx<a.x+a.w+2&&lx+width>a.x-2&&Math.abs(ly-a.y)<8);tries++)ly=Math.min(196,ly+8);
        if(Math.abs(ly-(p.y-7))>4){ctx.save();ctx.strokeStyle='#ff9a7666';ctx.lineWidth=.5;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(lx-1,ly-2);ctx.stroke();ctx.restore();}
        ctx.fillText(label,lx,ly);labels.push({x:lx,y:ly,w:width});
        if(Math.abs(p.altitude)>35){ctx.font='8px Space,Arial';ctx.fillText(p.altitude>0?'▲':'▼',MathUtils.clamp(p.x-9,18,202),MathUtils.clamp(p.y+3,24,195));}
      }
    });
    ctx.shadowBlur=0;ctx.fillStyle='#c7ffe0';ctx.strokeStyle='#091713';ctx.lineWidth=2;
    ctx.save();ctx.translate(c,c);const nose=new Vector3(0,0,-1).applyQuaternion(player.quaternion);if(this.northUp)ctx.rotate(Math.atan2(nose.x,-nose.z));ctx.beginPath();ctx.moveTo(0,-6);ctx.lineTo(-4,5);ctx.lineTo(0,2);ctx.lineTo(4,5);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore();
    ctx.font='8px Space,Arial';ctx.textAlign='center';
    document.getElementById('map-range').textContent=range>=1000?`${(range/1000).toFixed(1)} KM`:`${range} M`;
    document.getElementById('map-zoom-in').disabled=this.zoomRange<=325;document.getElementById('map-zoom-out').disabled=this.zoomRange>=7000;
    const allies=this.contacts.filter(p=>p.ally).length;document.getElementById('map-contact-count').textContent=allies?`${this.contacts.length-allies} HOSTILES · ${allies} ALLY`:`${this.contacts.length} HOSTILES`;
    const nearest=this.contacts.find(p=>!p.ally)||this.contacts[0];
    const bearing=nearest?(Math.abs(nearest.dx)>Math.abs(nearest.dy)?(nearest.dx<0?(this.northUp?'WEST':'LEFT'):(this.northUp?'EAST':'RIGHT')):(nearest.dy<0?(this.northUp?'NORTH':'AHEAD'):(this.northUp?'SOUTH':'BEHIND'))):'';
    document.getElementById('map-nearest').textContent=nearest?`${Math.round(nearest.distance)} M · ${bearing}`:'NO HOSTILE CONTACTS';
    const orientation=document.getElementById('map-orientation');if(orientation)orientation.textContent=this.northUp?'NORTH UP':'HEADING UP';const route=document.getElementById('map-route');if(route)route.textContent=this.waypoint?`NAV · ${Math.round(player.position.distanceTo(this.waypoint))} M · ${Math.round(this.waypoint.y)} M ALT`:expanded?'CLICK MAP TO PLACE A NAV MARK · N CHANGES ORIENTATION':'';
    return this.contacts;
  }
  status(){return {visible:true,range:this.range,northUp:this.northUp,waypoint:this.waypoint?.toArray()||null,trail:this.trail.length,contacts:this.contacts.map(p=>({distance:Math.round(p.distance),x:+p.dx.toFixed(1),y:+p.dy.toFixed(1),altitude:Math.round(p.altitude),offRange:p.outside,boss:p.boss}))};}
}
