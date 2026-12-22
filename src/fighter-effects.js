import * as THREE from 'three';
import { PLASMA } from './plasma-weapon.js';

function scorchTexture() {
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  const burn=ctx.createRadialGradient(64,64,4,64,64,62);
  burn.addColorStop(0,'rgba(9,8,7,.98)');burn.addColorStop(.4,'rgba(27,20,16,.95)');burn.addColorStop(.65,'rgba(65,37,22,.7)');burn.addColorStop(1,'transparent');
  ctx.fillStyle=burn;ctx.fillRect(0,0,128,128);
  for(let i=0;i<19;i++){
    const angle=i*2.4,length=14+(i%5)*7;
    ctx.strokeStyle=i%3?'rgba(7,8,9,.8)':'rgba(232,94,30,.7)';ctx.lineWidth=i%3?2:1;
    ctx.beginPath();ctx.moveTo(64+Math.cos(angle)*8,64+Math.sin(angle)*8);ctx.lineTo(64+Math.cos(angle+.1)*length,64+Math.sin(angle+.1)*length);ctx.stroke();
  }
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;return map;
}

export class FighterEffects {
  constructor(scene,player,glowMap,emit,materials) {
    this.scene=scene;this.player=player;this.emit=emit;this.materials=materials;
    this.baseHull=materials.hull.color.clone();this.baseTrim=materials.trim.color.clone();
    this.burnColor=new THREE.Color(0x514b45);this.cold=new THREE.Color(0xffbf89);this.hot=new THREE.Color(0xff813b);
    this.tmp=new THREE.Vector3();this.muzzleTime=0;this.justFired=false;this.shieldPulse=0;this.armorPulse=0;this.sparksTimer=0;this.smokeTimer=0;this.smokeCursor=0;this.damageSide=1;
    this.muzzles=[];this.guns=[];this.railMuzzles=[];this.weapon='plasma';this.scorches=[];
    const steel=new THREE.MeshStandardMaterial({color:0x35444b,metalness:.8,roughness:.32});
    const rail=new THREE.MeshStandardMaterial({color:0xb5cac6,metalness:.75,roughness:.25});
    const coil=new THREE.MeshStandardMaterial({color:0xb9ffe6,emissive:0x59e6c0,emissiveIntensity:1.7,metalness:.3,roughness:.2});
    for(const side of [-1,1]) {
      const gun=new THREE.Group();gun.position.set(side*4.25,-.8,.6);player.add(gun);this.guns.push(gun);
      const casing=new THREE.Mesh(new THREE.BoxGeometry(.82,.85,2.2),steel);gun.add(casing);
      const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.21,.27,4.3,10),rail);barrel.rotation.x=Math.PI/2;barrel.position.z=-1.85;gun.add(barrel);
      for(let i=0;i<4;i++) {
        const ring=new THREE.Mesh(new THREE.TorusGeometry(.27,.055,5,12),coil);ring.position.z=-.6-i*.7;gun.add(ring);
      }
      const anchor=new THREE.Object3D();anchor.position.z=-4;gun.add(anchor);this.railMuzzles.push(anchor);
      for(const [size,color] of [[3.4,0x78e8ff],[1.1,0xc4fff0]]){
        const flash=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false}));
        flash.position.set(0,0,0);flash.scale.set(size,size,1);flash.visible=false;anchor.add(flash);this.muzzles.push({sprite:flash,size,type:'rail',side});
      }
    }
    // The wing rails now feed a dedicated, oversized nose-mounted plasma cannon.
    this.heavyGun=new THREE.Group();this.heavyGun.position.set(0,-.35,-8.8);player.add(this.heavyGun);
    const housing=new THREE.Mesh(new THREE.CylinderGeometry(.58,.76,5.6,12),steel);housing.rotation.x=Math.PI/2;this.heavyGun.add(housing);
    const spine=new THREE.Mesh(new THREE.BoxGeometry(1.6,.35,2.8),rail);spine.position.set(0,-.35,1);this.heavyGun.add(spine);
    this.capacitorMat=coil;this.plasmaBands=[];
    for(let i=0;i<5;i++){
      const band=new THREE.Mesh(new THREE.TorusGeometry(.76-i*.025,.09,5,16),coil);band.position.z=-2.7+i*1.1;this.heavyGun.add(band);this.plasmaBands.push(band);
    }
    this.plasmaCore=new THREE.Mesh(new THREE.IcosahedronGeometry(.55,2),new THREE.MeshBasicMaterial({color:0xb1fcff}));this.plasmaCore.position.set(0,0,-2.25);this.heavyGun.add(this.plasmaCore);
    this.chargeGlow=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color:0x5adfff,transparent:true,opacity:.6,blending:THREE.AdditiveBlending,depthWrite:false}));this.chargeGlow.position.copy(this.plasmaCore.position);this.chargeGlow.scale.setScalar(4);this.heavyGun.add(this.chargeGlow);
    this.plasmaMuzzle=new THREE.Object3D();this.plasmaMuzzle.name='Cannon bore / shared shot origin';this.plasmaMuzzle.position.z=-2.8;this.heavyGun.add(this.plasmaMuzzle);
    for(const [size,color] of [[7,0x6ae0ff],[2.5,0xdbfff4]]){
      const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:glowMap,color,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false}));sprite.position.set(0,0,0);sprite.scale.setScalar(size);sprite.visible=false;this.plasmaMuzzle.add(sprite);this.muzzles.push({sprite,size,type:'plasma'});
    }
    this.gunLight=new THREE.PointLight(0x79dbff,0,28,2);this.gunLight.position.set(0,1,-4);player.add(this.gunLight);
    this.shield=new THREE.Mesh(new THREE.SphereGeometry(9,32,20),new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      uniforms:{strength:{value:0},time:{value:0}},
      vertexShader:'varying vec3 n;varying vec3 view;varying vec3 pos;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);view=normalize(-p.xyz);pos=position;gl_Position=projectionMatrix*p;}',
      fragmentShader:'uniform float strength;uniform float time;varying vec3 n;varying vec3 view;varying vec3 pos;void main(){float rim=pow(1.-max(0.,dot(normalize(n),normalize(view))),2.5);float wave=pow(max(0.,sin(length(pos.xy)*1.8-time*18.)),16.);float a=strength*(rim*.45+wave*.13);gl_FragColor=vec4(.26,.8,.92,a);}'
    }));player.add(this.shield);
    const map=scorchTexture();
    const positions=[[-4.9,.12,2.3,2.2],[4.5,.12,1.8,2.4],[-3,.86,3,1.8],[3,.86,2.7,1.9],[0,1.23,1.8,1.7],[-6.8,.13,3.5,1.5],[6.9,.13,4.1,1.8]];
    positions.forEach(([x,y,z,size],i)=>{
      const patch=new THREE.Mesh(new THREE.PlaneGeometry(size,size*1.3),new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,color:0xffffff}));
      patch.position.set(x,y,z);patch.rotation.set(-Math.PI/2,0,i*1.7);patch.visible=false;player.add(patch);this.scorches.push(patch);
    });
    const smokeCanvas=document.createElement('canvas');smokeCanvas.width=smokeCanvas.height=64;const ctx=smokeCanvas.getContext('2d');
    const cloud=ctx.createRadialGradient(32,32,0,32,32,32);cloud.addColorStop(0,'rgba(160,161,154,.7)');cloud.addColorStop(.4,'rgba(95,99,98,.5)');cloud.addColorStop(1,'transparent');ctx.fillStyle=cloud;ctx.fillRect(0,0,64,64);
    const smokeMap=new THREE.CanvasTexture(smokeCanvas);
    this.smoke=Array.from({length:40},()=>{
      const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:smokeMap,color:0x9da4a0,transparent:true,opacity:0,depthWrite:false}));sprite.visible=false;scene.add(sprite);
      return {sprite,life:0,max:2.5,velocity:new THREE.Vector3(),severity:0,size:1};
    });
  }

  fire() {
    this.muzzleTime=.14;this.justFired=true;this.guns.forEach(g=>g.position.z=.6+.42);this.heavyGun.position.z=-8.8+.85;
    this.muzzles.forEach(({sprite,type,side})=>sprite.visible=this.muzzleActive(type,side));
  }

  muzzleActive(type,side){if(this.weapon==='vulcan')return type==='rail'&&side===this.activeRailSide;return this.weapon==='rail'?type==='rail':type==='plasma';}

  muzzleWorld(target=new THREE.Vector3(),side=null){const anchor=side===null?this.plasmaMuzzle:this.railMuzzles[side<0?0:1];anchor.updateWorldMatrix(true,false);return anchor.getWorldPosition(target);}

  hit(shielded,hullDamage,side) {
    this.damageSide=side || 1;
    if(shielded)this.shieldPulse=.9;
    if(hullDamage>0)this.armorPulse=1;
  }

  reset() {
    this.muzzleTime=this.shieldPulse=this.armorPulse=this.smokeTimer=this.sparksTimer=0;
    this.justFired=false;this.gunLight.intensity=0;this.heavyGun.position.z=-8.8;
    this.smoke.forEach(s=>{s.life=0;s.sprite.visible=false;});
    this.scorches.forEach(s=>s.visible=false);this.muzzles.forEach(s=>s.sprite.visible=false);
    this.shield.material.uniforms.strength.value=0;
    this.materials.hull.color.copy(this.baseHull);this.materials.hull.emissive.set(0x000000);
    this.materials.trim.color.copy(this.baseTrim);this.materials.jet.color.copy(this.cold);
    this.materials.engine.color.set(0xffc18e);
    this.player.userData.jets.forEach(j=>j.scale.y=1);this.player.userData.flares.forEach(f=>f.material.color.set(0xffbb83));
  }

  update(dt,state,velocity) {
    const severity=THREE.MathUtils.clamp(1-state.hull/100,0,1);
    if(this.justFired)this.justFired=false;else this.muzzleTime=Math.max(0,this.muzzleTime-dt);
    const flash=this.muzzleTime/.14;
    for(const {sprite,size,type,side} of this.muzzles){sprite.visible=flash>0&&this.muzzleActive(type,side);sprite.material.color.set(this.weapon==='vulcan'||this.weapon==='scatter'?0xffc087:this.weapon==='lance'?0xccc1ff:0x78e8ff);sprite.material.opacity=flash*.95;sprite.scale.setScalar(size*(.7+flash*.3));}
    this.guns.forEach(g=>g.position.z=.6+flash*.42);this.heavyGun.position.z=-8.8+flash*.85;
    const charge=state.reload>0||state.ammo<PLASMA.ammoCost?0:THREE.MathUtils.clamp(1-state.fireCooldown/PLASMA.cadence,0,1);
    this.capacitorMat.emissiveIntensity=.35+charge*2.2+flash*3;
    this.plasmaCore.scale.setScalar(.6+charge*.45+Math.sin(state.time*8)*.04);
    this.chargeGlow.material.opacity=.1+charge*.5+flash*.35;
    this.plasmaBands.forEach((band,i)=>band.rotation.z=state.time*(.3+i*.1));
    this.gunLight.intensity=flash*32+charge*.5;
    this.shieldPulse=Math.max(0,this.shieldPulse-dt*3.4);this.armorPulse=Math.max(0,this.armorPulse-dt*3.2);
    this.shield.material.uniforms.strength.value=this.shieldPulse;this.shield.material.uniforms.time.value=state.time;
    this.materials.hull.color.copy(this.baseHull).lerp(this.burnColor,severity*.8);
    this.materials.trim.color.copy(this.baseTrim).lerp(this.burnColor,severity*.7);
    this.materials.hull.roughness=.62+severity*.4;
    this.materials.hull.emissive.set(this.armorPulse>0?0xff571b:0x3abfc8);
    this.materials.hull.emissiveIntensity=this.armorPulse*.6+this.shieldPulse*.16;
    this.scorches.forEach((patch,i)=>{patch.visible=severity>.07+i*.105;patch.material.opacity=Math.min(1,severity*2.5);});
    const heat=Math.max(0,(severity-.25)/.75);
    this.materials.jet.color.copy(this.cold).lerp(this.hot,heat);
    this.materials.engine.color.copy(this.cold).lerp(this.hot,heat*.8);
    this.player.userData.jets.forEach((jet,i)=>{
      const stutter=severity>.35&&(i===(this.damageSide<0?0:1)||severity>.7)?Math.max(.12,.65+Math.sin(state.time*(28+i*5))*.45):1;
      jet.scale.y=((state.boosting?2.4:1)+Math.sin(state.time*42+i)*.1)*stutter;
      jet.material.opacity=(state.boosting?.65:.16)*(1-severity*.35);
      const flare=this.player.userData.flares[i];flare.material.color.copy(this.cold).lerp(this.hot,heat);flare.scale.setScalar((state.boosting?4.6:2.1)*stutter);
    });
    if(state.mode==='playing'&&severity>.2){
      this.smokeTimer-=dt;this.sparksTimer-=dt;
      const engine=severity>.7&&Math.sin(state.time*9)>0?-1:this.damageSide;
      this.player.updateWorldMatrix(true,false);this.player.localToWorld(this.tmp.set(engine*1.18,.2,8.5));
      if(this.smokeTimer<=0){
        this.smokeTimer=.10;
        const s=this.smoke[this.smokeCursor++%this.smoke.length];s.life=s.max=2.4;s.severity=severity;s.size=.6+severity;
        s.sprite.position.copy(this.tmp);s.sprite.material.rotation=state.time*3;s.sprite.visible=true;
        s.velocity.copy(velocity).multiplyScalar(.58).addScaledVector(new THREE.Vector3(0,0,1).applyQuaternion(this.player.quaternion),6);
      }
      if(this.sparksTimer<=0){this.sparksTimer=.14+(1-severity)*.28;this.emit(this.tmp,0xffac51,3+Math.floor(severity*5),13,1.5);}
    }
    for(const s of this.smoke){
      if(s.life<=0)continue;s.life-=dt;
      const age=s.max-s.life;s.sprite.visible=s.life>0;s.sprite.position.addScaledVector(s.velocity,dt);
      s.sprite.scale.setScalar(s.size+age*3.6);s.sprite.material.opacity=Math.min(.42,s.severity*.55)*Math.sin(Math.PI*Math.max(0,s.life/s.max));
      s.sprite.material.rotation+=dt*.3;
    }
  }

  status() {return {scorches:this.scorches.filter(p=>p.visible).length,smoke:this.smoke.filter(p=>p.life>0).length,shieldPulse:+this.shieldPulse.toFixed(2),muzzle:this.muzzleTime>0};}
}
