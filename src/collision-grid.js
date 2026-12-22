// Tall Lagos buildings as rotated boxes in a uniform grid. Used by the game and by the multiplayer server,
// so both agree on what blocks a jet, a bolt or a missile.
// A solid is [x, z, halfWidth, halfDepth, angle, top]; every solid stands on the ground.
const CELL=250,OFFSET=64;
export class CollisionGrid {
 constructor(solids){
  this.cells=new Map();this.stamp=0;
  this.solids=solids.map(([x,z,hw,hd,angle,top])=>{const c=Math.cos(angle),s=Math.sin(angle);return {x,z,hw,hd,c,s,top,ex:Math.abs(c)*hw+Math.abs(s)*hd,ez:Math.abs(s)*hw+Math.abs(c)*hd,seen:0};});
  for(const o of this.solids)for(let i=Math.floor((o.x-o.ex)/CELL);i<=Math.floor((o.x+o.ex)/CELL);i++)for(let j=Math.floor((o.z-o.ez)/CELL);j<=Math.floor((o.z+o.ez)/CELL);j++){const key=(i+OFFSET)*1024+j+OFFSET;let list=this.cells.get(key);if(!list)this.cells.set(key,list=[]);list.push(o);}
 }
 each(x0,x1,z0,z1,visit){const stamp=++this.stamp;for(let i=Math.floor(x0/CELL);i<=Math.floor(x1/CELL);i++)for(let j=Math.floor(z0/CELL);j<=Math.floor(z1/CELL);j++){const list=this.cells.get((i+OFFSET)*1024+j+OFFSET);if(list)for(const o of list)if(o.seen!==stamp){o.seen=stamp;if(visit(o)===false)return;}}}
 // Swept test from a to b. Returns the first contact as a fraction of the segment, or Infinity.
 entry(a,b,pad=0){
  let first=Infinity,solid=null;const stamp=++this.stamp,dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,x0=Math.min(a.x,b.x)-pad,x1=Math.max(a.x,b.x)+pad;
  for(let i=Math.floor(x0/CELL);i<=Math.floor(x1/CELL);i++){
   // Only the part of the segment inside this column of cells matters.
   let u=0,v=1;if(Math.abs(dx)>1e-9){const p=(i*CELL-pad-a.x)/dx,q=((i+1)*CELL+pad-a.x)/dx;u=Math.max(0,Math.min(p,q));v=Math.min(1,Math.max(p,q));if(u>v)continue;}
   const za=a.z+dz*u,zb=a.z+dz*v;
   for(let j=Math.floor((Math.min(za,zb)-pad)/CELL);j<=Math.floor((Math.max(za,zb)+pad)/CELL);j++){
    const list=this.cells.get((i+OFFSET)*1024+j+OFFSET);if(!list)continue;
    for(const o of list){if(o.seen===stamp)continue;o.seen=stamp;
     const rx=a.x-o.x,rz=a.z-o.z;let lo=0,hi=1;
     for(let axis=0;axis<3;axis++){
      const p=axis===0?rx*o.c+rz*o.s:axis===1?rz*o.c-rx*o.s:a.y,d=axis===0?dx*o.c+dz*o.s:axis===1?dz*o.c-dx*o.s:dy;
      const max=(axis===0?o.hw:axis===1?o.hd:o.top)+pad,min=axis===2?-pad-50:-max;
      if(Math.abs(d)<1e-9){if(p<min||p>max){lo=2;break;}continue;}
      let s=(min-p)/d,t=(max-p)/d;if(s>t){const w=s;s=t;t=w;}if(s>lo)lo=s;if(t<hi)hi=t;if(lo>hi)break;
     }
     if(lo<=hi&&lo<first){first=lo;solid=o;}
    }
   }
  }
  return {t:first,solid};
 }
 height(x,z,margin=0){let top=0;this.each(x-margin,x+margin,z-margin,z+margin,o=>{const rx=x-o.x,rz=z-o.z;if(Math.abs(rx*o.c+rz*o.s)<o.hw+margin&&Math.abs(rz*o.c-rx*o.s)<o.hd+margin&&o.top>top)top=o.top;});return top;}
 // Push a sphere out of any building it overlaps. Returns the solid touched, if any.
 resolve(p,r){let hit=null;this.each(p.x-r,p.x+r,p.z-r,p.z+r,o=>{
  if(p.y>o.top+r)return;const rx=p.x-o.x,rz=p.z-o.z,u=rx*o.c+rz*o.s,v=rz*o.c-rx*o.s,du=o.hw+r-Math.abs(u),dv=o.hd+r-Math.abs(v),dy=o.top+r-p.y;if(du<=0||dv<=0)return;hit=o;
  if(dy<=du&&dy<=dv){p.y+=dy;return;}
  const mu=du<dv?Math.sign(u||1)*du:0,mv=du<dv?0:Math.sign(v||1)*dv;p.x+=mu*o.c-mv*o.s;p.z+=mu*o.s+mv*o.c;});return hit;}
 // Is a tall building close ahead? Used for gentle automatic braking and by enemy pilots.
 near(p,r,visit){this.each(p.x-r,p.x+r,p.z-r,p.z+r,o=>{if(o.top+r*.35>p.y)return visit(o);});}
}
