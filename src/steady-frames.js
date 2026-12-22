// Trades a little sharpness for smoothness. Resolution drops as soon as the game falls behind and creeps back up only
// when there is room; a level that proved too heavy is not tried again for a while.
export class SteadyFrames {
 constructor(floor=.7){this.floor=floor;this.ratio=null;this.bad=Infinity;this.badUntil=0;this.good=0;}
 update(fps,cap,now,current){
  this.ratio=Math.min(this.ratio??current,cap);
  if(fps<51){this.good=0;const next=Math.max(this.floor,this.ratio*(fps<38?.86:.93));if(next<this.ratio){this.bad=this.ratio;this.badUntil=now+45000;this.ratio=next;}}
  else if(fps>57.5){if(++this.good>=6){this.good=0;const next=Math.min(cap,this.ratio*1.06);if(next>this.ratio&&(next<this.bad*.995||now>this.badUntil))this.ratio=next;}}
  else this.good=0;
  return Math.round(this.ratio*50)/50;
 }
}
