// One game unit is one metre. +x is east, +z is south, origin is the lagoon side of Lagos Island.
export const LAT0=6.4440,LON0=3.4130;
const RAD=Math.PI/180,R=6378137;
export const project=(lat,lon)=>[(lon-LON0)*RAD*R*Math.cos(LAT0*RAD),-(lat-LAT0)*RAD*6356752.3*1.0002];
export const toMercator=(lat,lon)=>[lon*RAD*R,R*Math.log(Math.tan(Math.PI/4+lat*RAD/2))];
