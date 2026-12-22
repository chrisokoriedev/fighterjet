import * as THREE from 'three';
// Photographed surfaces (Poly Haven, CC0), packed by tools/lagos/surfaces.py. Colour is relative: 0.35 is "average".
export const LAYER={plaster:0,worn:1,concrete:2,sheet:3,asphalt:4,paving:5,sand:6,grass:7};
const N=512,LAYERS=8;
function split(image,srgb,anisotropy){
 const canvas=document.createElement('canvas');canvas.width=N;canvas.height=N*LAYERS;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
 const t=new THREE.DataArrayTexture(new Uint8Array(ctx.getImageData(0,0,N,N*LAYERS).data.buffer),N,N,LAYERS);
 Object.assign(t,{format:THREE.RGBAFormat,type:THREE.UnsignedByteType,colorSpace:srgb?THREE.SRGBColorSpace:THREE.NoColorSpace,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:true,anisotropy,needsUpdate:true});return t;
}
export const createSurfaces=(color,detail,anisotropy=4)=>({color:split(color,true,anisotropy),detail:split(detail,false,anisotropy)});
export const SURFACE_GLSL=`precision highp sampler2DArray;uniform sampler2DArray tSurface,tDetail;
vec3 photo(vec2 uv,float layer){return texture(tSurface,vec3(uv,layer)).rgb/.35;}
vec3 relief(vec2 uv,float layer){vec3 t=texture(tDetail,vec3(uv,layer)).rgb;return vec3(t.xy*2.-1.,t.z);}
float sHash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float sNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sHash(i),sHash(i+vec2(1,0)),f.x),mix(sHash(i+vec2(0,1)),sHash(i+1.),f.x),f.y);}
`;
