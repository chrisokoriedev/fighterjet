// Real joysticks and gamepads. Standard gamepads use the usual button numbers; anything else is treated as a flight stick.
const dead=v=>Math.abs(v)<.08?0:v;
const PAD={fire:7,beam:6,chaff:4,burner:5,missile:0,rocket:1,target:2,weapon:3,view:11,pulse:10,faster:12,slower:13,pause:9};
const STICK={fire:0,missile:1,rocket:2,target:3,chaff:4,weapon:5,pulse:6,burner:7,view:8,pause:9};
export class FlightStick {
 constructor(actions){this.actions=actions;this.held=new Set();this.active=false;this.name='';}
 poll(mouse,playing){
  const pad=[...(navigator.getGamepads?.()||[])].find(p=>p&&p.connected&&p.axes.length>1);this.throttle=0;this.burner=this.fire=false;
  if(!pad){if(this.active){this.active=false;mouse.x=mouse.y=mouse.rudder=0;}return;}
  const map=pad.mapping==='standard'?PAD:STICK,down=name=>!!pad.buttons[map[name]]?.pressed,x=dead(pad.axes[0]),y=dead(pad.axes[1]),twist=dead(pad.mapping==='standard'?pad.axes[2]||0:pad.axes[5]??pad.axes[2]??0);
  if(x||y||twist||pad.buttons.some(b=>b.pressed))this.active=true;if(!this.active)return;this.name=pad.id;
  if(playing){mouse.x=x;mouse.y=y;mouse.rudder=twist;this.fire=down('fire');this.burner=down('burner');this.throttle=(down('faster')?1:0)-(down('slower')?1:0);}
  for(const name of Object.keys(map)){if(name==='fire'||name==='burner'||name==='faster'||name==='slower')continue;const now=down(name);if(now&&!this.held.has(name)){this.held.add(name);if(playing||name==='pause')this.actions[name]?.(true);}else if(!now&&this.held.delete(name)&&name==='beam')this.actions.beam?.(false);}
 }
}
