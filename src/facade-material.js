import * as THREE from 'three';
import { SURFACE_GLSL } from './surfaces.js';
// Building walls, roofs and balconies. Windows are not painted on: for every pixel the shader follows the view ray
// into the opening, so reveals, glass, rooms and the sun's shadow inside the recess all move correctly as you fly past.
export const STYLE={house:0,flats:1,glass:2,shed:3,grid:4,strip:5,fins:6,condo:7};
export const PART={wall:0,flat:1,pitched:2,solid:3,plain:4,blank:5};
export function facadeMaterial(surfaces,sun){
 const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9,metalness:0});m.name='Lagos facades';
 m.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{tSurface:{value:surfaces.color},tDetail:{value:surfaces.detail},uSun:{value:sun}});
  shader.vertexShader=('attribute vec4 wall;attribute vec4 color;varying vec4 vTint;varying vec4 vWall;varying vec3 vPos,vOut;\n'+shader.vertexShader).replace('#include <begin_vertex>','#include <begin_vertex>\n vTint=color;vWall=vec4(wall.xyz/16.,wall.w);vPos=(modelMatrix*vec4(position,1.)).xyz;vOut=normal;');
  shader.fragmentShader=(`varying vec4 vTint;varying vec4 vWall;varying vec3 vPos,vOut;uniform vec3 uSun;\n${SURFACE_GLSL}
float gMirror=0.,gGlass=0.,gLit=1.,gRough=.9,gAo=1.;vec3 gN=vec3(0,1,0);
float band(float v,float lo,float hi,float w){return smoothstep(lo-w,lo+w,v)-smoothstep(hi-w,hi+w,v);}
`+shader.fragmentShader).replace('#include <color_fragment>',`#include <color_fragment>
  float code=floor(vTint.a*255.+.5),style=floor(code/32.),seed=code-style*32.,part=floor(vWall.w/256.+.001),edge=vWall.w-part*256.;
  vec3 tint=pow(vTint.rgb,vec3(2.2))*.84,N=normalize(vOut),V=vPos-cameraPosition;float away=length(V);V/=away;gN=N;
  float close=1.-smoothstep(60.,260.,away),mid=1.-smoothstep(350.,1100.,away);
  if(part>.5&&part<1.5){                                   // flat roof: stained screed and patches of felt
   vec2 q=vPos.xz;vec3 ph=photo(q*.16,2.),d=relief(q*.16,2.);
   float stain=sNoise(q*.13+seed)*.6+sNoise(q*.5)*.4,felt=smoothstep(.52,.6,sNoise(q*.045+seed*3.));
   tint*=mix(vec3(1.),ph,.75*mid)*mix(1.12,.62,smoothstep(.35,.8,stain)*mid+.4*(1.-mid));
   tint=mix(tint,vec3(.075,.075,.08)*(.7+.6*stain),felt*step(16.,seed)*.8);
   gN=normalize(N+vec3(d.x,0.,-d.y)*.5*close);gRough=d.z;
  }else if(part>1.5&&part<2.5){                            // long-span roofing sheet running down the slope
   vec2 h=normalize(N.xz+1e-5);float across=dot(vPos.xz,vec2(-h.y,h.x)),down=dot(vPos.xz,h);vec2 q=vec2(across*.42,down*.30);
   vec3 ph=photo(q,3.),d=relief(q,3.);float rust=sNoise(vec2(across*.9,down*.22)+seed*5.)*.6+sNoise(vPos.xz*.23+seed)*.4,old=mod(seed,4.)/3.;
   tint*=mix(vec3(1.),ph*vec3(dot(ph,vec3(.333))>0.?1.:1.),.8*mid);
   tint=mix(tint,vec3(.20,.075,.032)*(.6+.8*ph.r),smoothstep(.78-.42*old,.95-.35*old,rust)*.85*mix(.6,1.,mid));
   tint*=1.-.35*mid*(1.-smoothstep(.0,.05,abs(fract(down/3.4)-.5)));       // sheet laps
   gN=normalize(N+vec3(-h.y,0.,h.x)*d.x*.55*close);gRough=.55;
  }else if(part>2.5&&part<3.5){gRough=.6;tint*=.9+.2*sNoise(vPos.xz*2.+vPos.y);}
  else{
   vec3 T=vec3(-N.z,0.,N.x),U=vec3(0,1,0);float u=vWall.x,top=vWall.y,L=max(vWall.z,.5),y=vPos.y;
   vec2 wuv=vec2(u,y)*(style>2.5&&style<3.5?vec2(.42,.3):vec2(.27));
   float layer=style>2.5&&style<3.5?3.:(style>3.5&&style<6.5)?2.:mod(seed,5.)<1.?1.:0.;
   vec3 ph=photo(wuv,layer),d=relief(wuv,layer);
   // weather: black algae running down from every ledge, and red dust thrown up from the street
   float run=sNoise(vec2(u*1.1+seed*9.,y*.05))*.65+sNoise(vec2(u*3.7,y*.13))*.35,age=.35+.65*fract(seed*.37);
   float weather=smoothstep(.46,.8,run)*age*(.35+.65*smoothstep(top-9.,top,y));
   vec3 wallc=tint*mix(vec3(1.),ph,.9*mid);
   wallc*=1.-.62*weather*mix(.55,1.,mid);
   wallc=mix(wallc,vec3(.30,.17,.095)*(.6+.5*ph.g),(1.-smoothstep(.1,1.5,y+sNoise(vec2(u*.8,seed))*.9))*.6);
   vec3 wn=normalize(N+(T*d.x+U*d.y)*.8*close);
   gRough=d.z;gN=wn;
   if(part<.5){
    float bay=3.2,storey=3.3,x0=.95,x1=2.25,y0=.95,y1=2.2,deep=.16,panes=2.,rails=0.,through=0.;
    if(style<.5){deep=.18;if(edge>170.){x0=.6;x1=2.6;panes=3.;}}
    else if(style<1.5){bay=3.6;x0=.85;x1=2.75;y0=.95;y1=2.35;deep=.22;panes=3.;}
    else if(style<2.5){bay=1.6;storey=3.7;x0=.045;x1=1.555;y0=.035;y1=3.66;deep=.07;panes=1.;}
    else if(style<3.5){bay=4.6;storey=99.;x0=.7;x1=3.9;y0=max(top-2.1,1.);y1=top-.9;deep=.12;panes=6.;}
    else if(style<4.5){bay=1.9;storey=3.4;x0=.17;x1=1.73;y0=.22;y1=3.16;deep=.95;panes=1.;}
    else if(style<5.5){bay=6.4;storey=3.5;x0=.22;x1=6.18;y0=1.0;y1=2.75;deep=.42;panes=5.;}
    else if(style<6.5){bay=1.75;storey=3.4;x0=.28;x1=1.47;deep=.8;panes=1.;through=1.;}
    else{bay=4.4;storey=3.4;x0=.5;x1=3.9;y0=.12;y1=2.75;deep=1.35;panes=4.;rails=1.;}
    float nb=max(1.,floor(L/bay+.5)),k=(L/nb)/bay;bay=L/nb;x0*=k;x1*=k;
    if(storey<50.){float ns=max(1.,floor(top/storey+.35));storey=top/ns;}
    vec2 id=vec2(floor(u/bay),floor(y/storey)),p=vec2(u-id.x*bay,y-id.y*storey);
    if(through>.5){y0=.9-id.y*storey;y1=top-.9-id.y*storey;}
    float room=sHash(id+vec2(seed*7.,edge)),fwx=fwidth(u),fwy=fwidth(y),px=max(fwx,fwy);
    // a street level with doors, shutters and shop fronts
    float ground=step(id.y,.5)*step(style,1.5);if(ground>.5&&room>.62){y0=.12;y1=2.45;x0=.55*k;x1=(style<.5?1.6:2.9)*k;}
    float blur=smoothstep(.16,.62,px/(x1-x0)*1.35);
    vec2 fw=vec2(fwx,fwy)*.75+.004;
    float open=band(p.x,x0,x1,fw.x)*band(p.y,y0,y1,fw.y)*step(y,top-.35);
    // projecting sills, lintels and window surrounds
    float trim=(1.-blur)*mid*(1.-open);
    if(style<1.5||style>6.5){float s=band(p.x,x0-.14,x1+.14,fw.x)*max(band(p.y,y0-.15,y0,fw.y),band(p.y,y1,y1+.13,fw.y));wallc=mix(wallc,vec3(.62,.60,.55)*ph,s*trim*.8);
     float under=band(p.x,x0-.1,x1+.1,.05)*band(p.y,y0-.75,y0-.15,.08);wallc*=1.-.30*under*trim*age*sNoise(vec2(u*5.,seed));}
    float slab=band(p.y,-.02,.26,fw.y)+band(p.y,storey-.12,storey+.1,fw.y);if(style>3.5&&style<5.5||style>6.5)wallc=mix(wallc,wallc*1.18+.03,clamp(slab,0.,1.)*(1.-blur));
    vec3 pane=mix(vec3(.012,.017,.021),vec3(.05,.062,.066),room),avg=pane;float glassy=1.,lit=1.;
    vec3 r=vec3(dot(V,T),V.y,max(-dot(V,N),.03)),s=vec3(dot(uSun,T),uSun.y,dot(uSun,N));
    if(open>.002&&blur<.999){
     float tz=deep/r.z,tx=((r.x>0.?x1:x0)-p.x)/(abs(r.x)<1e-4?1e-4:r.x),ty=((r.y>0.?y1:y0)-p.y)/(abs(r.y)<1e-4?1e-4:r.y),t=min(tz,min(tx,ty));if(t<0.)t=0.;
     vec2 h=p+r.xy*t;float z=r.z*t;vec3 c;vec3 n=N;
     // is this point inside the recess still reached by the sun?
     if(s.z>.02){vec2 e=h+s.xy*(z/s.z);float soft=.02+z*.05;lit=band(e.x,x0,x1,soft)*band(e.y,y0,y1,soft);}
     float ao=mix(1.,.42,z/max(deep,.3)*min(1.,deep));
     if(t<tz-1e-4){glassy=0.;n=tx<ty?-sign(r.x)*T:vec3(0.,-sign(r.y),0.);c=tint*photo(vec2(z+h.x,h.y)*.27,layer);if(n.y>.5)c*=.75;}
     else{
      float wide=(x1-x0)/panes,m=mod(h.x-x0,wide),bar=1.-band(m,.045,wide-.045,fw.x);bar=max(bar,1.-band(h.y,y0+.05,y1-.05,fw.y));
      if(style<1.5)bar=max(bar,band(h.y,y0+(y1-y0)*.68-.025,y0+(y1-y0)*.68+.025,fw.y));
      if(through>.5||style>3.5&&style<4.5){float f=mod(h.y,storey);bar=max(bar,band(f,-.1,.75,fw.y)*.999);if(f<.75)glassy=.25;}
      if(style>6.5)bar=max(bar,step(h.x,x0+(x1-x0)*.22)*.999);
      // look through the glass into a room 3.5 m deep
      vec2 rm0=vec2(0.,0.),rm1=vec2(bay,storey);if(style>1.5&&style<2.5||through>.5){rm0.x=-bay;rm1.x=bay*2.;}
      float iz=3.5/r.z,ix=((r.x>0.?rm1.x:rm0.x)-h.x)/(abs(r.x)<1e-4?1e-4:r.x),cy=mod(h.y,storey),iy=((r.y>0.?storey-.25:0.)-cy)/(abs(r.y)<1e-4?1e-4:r.y),it=min(iz,min(max(ix,0.),max(iy,0.)));
      vec3 inside=mix(vec3(.16,.15,.13),vec3(.23,.20,.15),sHash(id+3.1));inside*=it==iy?(r.y>0.?1.25:.45):it==ix?.7:.9;inside*=exp(-r.z*it*.55)*.62;
      float curtain=step(.55,room)*step(fract(room*17.)*.75+.12,abs(fract((h.x-x0)/(x1-x0))-.5)*2.);
      vec3 cloth=mix(vec3(.42,.38,.31),vec3(.30,.34,.36),fract(room*31.))*(.75+.25*sin(h.x*42.));
      c=mix(inside,cloth*.55,curtain);
      if(style>1.5&&style<2.5)c=c*.45+(mod(seed,4.)<1.?vec3(.012,.030,.026):mod(seed,4.)<2.?vec3(.022,.024,.028):vec3(.010,.024,.038));
      vec3 frame=style>1.5&&style<2.5?vec3(.10,.105,.11):mod(seed,3.)<1.?vec3(.10,.075,.055):vec3(.42,.42,.40);if(style>3.5&&style<6.5||style>6.5)frame=mix(tint*.7,frame,.4);
      if(ground>.5&&y1>2.4){float shut=step(.35,fract(room*7.));c=mix(c,(fract(room*13.)<.4?vec3(.05,.13,.24):fract(room*13.)<.7?vec3(.22,.06,.045):vec3(.20,.20,.19))*(.75+.25*step(.5,fract(h.y*6.))),shut);glassy*=1.-shut;}
      c=mix(c,frame,bar);glassy*=1.-bar;
      if(style<1.5&&y1<2.4){float g=max(1.-band(mod(h.x,.17),.018,.152,fw.x),1.-band(mod(h.y,.42),.02,.40,fw.y));c=mix(c,vec3(.03),g*.65*close);glassy*=1.-g*.6*close;}
      n=normalize(N+T*(sHash(id+floor((h.x-x0)/wide)*.37+9.)-.5)*.035+U*(sHash(id*1.7+4.)-.5)*.03);
     }
     // balcony railing stands in front of the recess
     if(rails>.5&&p.y<1.12){float glassrail=step(.5,fract(seed*.31)),b=glassrail>.5?.30:max(1.-band(mod(p.x,.16),.025,.135,fw.x),band(p.y,1.04,1.13,fw.y));b=mix(b,.35,smoothstep(.03,.12,px));c=mix(c,glassrail>.5?vec3(.10,.15,.16):tint*.55,b);glassy=mix(glassy,glassrail,b);n=mix(n,N,b);lit=mix(lit,1.,b);ao=mix(ao,1.,b);}
     float f=open*(1.-blur);wallc=mix(wallc,c,open);gN=normalize(mix(wn,n,step(.5,open)));gLit=mix(1.,lit,open);gAo=mix(1.,ao,open);gGlass=glassy*open;
    }
    // far away the openings average out instead of shimmering
    float cover=clamp((x1-x0)/bay*min(y1-y0,storey)/storey,0.,1.)*step(y,top-.35);if(storey>50.)cover=0.;
    vec3 flat_=mix(tint*mix(1.,.8,age*.5),mix(avg*1.6,tint*.35,style>1.5&&style<2.5?.1:deep>.5?.45:.15),cover*mix(.8,.92,step(.5,through)));
    wallc=mix(wallc,flat_,blur);gGlass=mix(gGlass,cover*(style>1.5&&style<2.5?.9:.35),blur);gLit=mix(gLit,1.-cover*min(deep,.8)*.55,blur);gAo=mix(gAo,1.-cover*.25,blur);gN=normalize(mix(gN,N,blur));
    if(style>1.5&&style<2.5)gN=normalize(gN+T*(sHash(id+2.)-.5)*.05+U*(sHash(id+5.)-.5)*.045);
   }
   gAo*=mix(.55,1.,smoothstep(-.5,7.,y));tint=wallc;
  }
  gMirror=step(1.5,style)*step(style,2.5);if(!(tint.r>=0.&&tint.r<4.))tint=vec3(.05);
  gRough=mix(gRough,.05,gGlass);diffuseColor.rgb=tint;`)
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(gRough,.05,1.);')
  .replace('#include <normal_fragment_maps>','normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
  .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\n material.specularColor=mix(material.specularColor,mix(vec3(.15,.16,.17),vec3(.46,.52,.56),gMirror),gGlass);')
  .replace('#include <lights_fragment_begin>',THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );','getDirectionalLightInfo( directionalLight, directLight );directLight.color*=gLit;'))
  .replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse*=gAo;reflectedLight.indirectSpecular*=mix(gAo*gAo,1.,gGlass);');
 };m.customProgramCacheKey=()=>'lagos-facade-4';return m;
}
