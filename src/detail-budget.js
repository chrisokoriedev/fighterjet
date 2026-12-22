import { Vector3, MathUtils } from 'three';

// Predictive, spatial detail budget. The silhouette of the city is never culled.
export class DetailBudget {
 constructor(chunks){this.chunks=chunks;this.focus=new Vector3();this.ahead=new Vector3();this.lookAhead=350;this.visible=chunks.length;this.clock=0;}
 update(position,forward,speed=55){
  this.focus.copy(position);this.lookAhead=MathUtils.clamp(speed*5,350,950);this.ahead.copy(position).addScaledVector(forward,this.lookAhead);
  this.visible=0;
  for(const chunk of this.chunks){const sphere=chunk.geometry.boundingSphere,center=sphere.center,r=Math.min(600,sphere.radius);
   const distance=Math.min(Math.hypot(center.x-position.x,center.z-position.z),Math.hypot(center.x-this.ahead.x,center.z-this.ahead.z))-r;
   const limit=chunk.visible?1750:1450;chunk.visible=distance<limit;if(chunk.visible)this.visible++;
  }
 }
 status(){return {strategy:'predictive-distance-lod',chunks:this.chunks.length,visibleChunks:this.visible,lookAhead:Math.round(this.lookAhead),fullDetailBeforeArrival:1450,focus:this.focus.toArray(),ahead:this.ahead.toArray()};}
}
