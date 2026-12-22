import * as THREE from 'three';

export const PLASMA=Object.freeze({
  name:'HELIOS HEAVY PLASMA',cadence:.55,speed:480,ammoCost:4,
  directDamage:180,splashDamage:90,blastRadius:34,boltRadius:1.8,life:2.65
});

// First entry into a sphere, not just the endpoint. This also orders terrain and
// ship hits correctly when a slow frame crosses both in the same simulation step.
export function sphereEntry(a,b,center,radius){
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
  const mx=a.x-center.x,my=a.y-center.y,mz=a.z-center.z;
  const aa=dx*dx+dy*dy+dz*dz,cc=mx*mx+my*my+mz*mz-radius*radius;
  if(cc<=0)return 0;if(aa<1e-10)return Infinity;
  const bb=mx*dx+my*dy+mz*dz,disc=bb*bb-aa*cc;
  if(disc<0)return Infinity;const t=(-bb-Math.sqrt(disc))/aa;
  return t>=0&&t<=1?t:Infinity;
}

export function blastDamage(surfaceDistance,direct=false){
  return direct?PLASMA.directDamage+PLASMA.splashDamage:
    Math.round(PLASMA.splashDamage*Math.max(0,1-Math.max(0,surfaceDistance)/PLASMA.blastRadius));
}

export class PlasmaVisuals {
  constructor(glowMap){
    this.glowMap=glowMap;
    this.coreGeometry=new THREE.IcosahedronGeometry(.95,2);
    this.coreMaterial=new THREE.MeshBasicMaterial({color:0xd9fffc});
    this.shellGeometry=new THREE.SphereGeometry(1.55,20,14);
    this.shellMaterial=new THREE.ShaderMaterial({
      uniforms:{time:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
      vertexShader:'varying vec3 p;varying vec3 n;varying vec3 v;void main(){vec4 view=modelViewMatrix*vec4(position,1.);p=position;n=normalize(normalMatrix*normal);v=normalize(-view.xyz);gl_Position=projectionMatrix*view;}',
      fragmentShader:'uniform float time;varying vec3 p;varying vec3 n;varying vec3 v;void main(){float rim=pow(1.-abs(dot(normalize(n),normalize(v))),1.6);float arcs=pow(max(0.,sin(p.x*11.+sin(p.y*8.+time*12.)+p.z*7.-time*19.)),8.);gl_FragColor=vec4(.2,.88,1.,.14+rim*.55+arcs*.6);}'
    });
    this.ringGeometry=new THREE.TorusGeometry(1.9,.075,5,30);
    this.ringMaterial=new THREE.MeshBasicMaterial({color:0x6cecd9,transparent:true,opacity:.7,depthWrite:false,blending:THREE.AdditiveBlending});
    this.trailGeometry=new THREE.ConeGeometry(.9,12,10);this.trailGeometry.rotateX(Math.PI/2);
    this.trailMaterial=new THREE.MeshBasicMaterial({color:0x5abfff,transparent:true,opacity:.32,depthWrite:false,blending:THREE.AdditiveBlending});
  }
  create(){
    const group=new THREE.Group();
    group.add(new THREE.Mesh(this.coreGeometry,this.coreMaterial));
    group.add(new THREE.Mesh(this.shellGeometry,this.shellMaterial));
    const ring=new THREE.Mesh(this.ringGeometry,this.ringMaterial);ring.rotation.x=.8;group.add(ring);
    const trail=new THREE.Mesh(this.trailGeometry,this.trailMaterial);trail.position.z=6.3;group.add(trail);
    for(const [size,color,opacity] of [[13,0x55d9ff,.8],[26,0x59eacb,.17]]){
      const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:this.glowMap,color,transparent:true,opacity,blending:THREE.AdditiveBlending,depthWrite:false}));halo.scale.setScalar(size);group.add(halo);
    }
    group.userData.plasmaRing=ring;return group;
  }
  update(time){this.shellMaterial.uniforms.time.value=time;}
}
