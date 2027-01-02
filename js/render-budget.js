// Presentation-only adaptive pixel budget. No simulation, game clock, or physics changes.
// Feed completed continuous foreground renders, never demand-rendered/static frames.
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const defaultNow=()=>globalThis.performance?.now?.()??Date.now();
export class AdaptiveRenderBudget{
 constructor({levels=[1,.875,.75,.625],minRatio=.75,slowMs=24,fastMs=18,slowSamples=12,fastSamples=120,downCooldown=1800,upCooldown=6000}={}){
  this.levels=levels.slice();this.minRatio=minRatio;this.slowMs=slowMs;this.fastMs=fastMs;this.slowSamples=slowSamples;this.fastSamples=fastSamples;
  this.downCooldown=downCooldown;this.upCooldown=upCooldown;this.level=0;this.last=null;this.changed=-Infinity;this.slow=0;this.fast=0;
 }
 // Do not exceed existing device or manual power-saving limits. Avoid increasing
 // quality on very low-DPR devices just to reach our nominal minimum.
 ratio(base,{powerSaving=false}={}){
  base=Number(base)||1;if(powerSaving)return base;
  return clamp(Math.round(base*this.levels[this.level]*100)/100,Math.min(this.minRatio,base),base);
 }
 resetTiming(){this.last=null;this.slow=this.fast=0;}
 observe(now=defaultNow(),{drawMs=0,continuous=true,visible=true,powerSaving=false}={}){
  // Exclude static/on-demand updates, hidden-tab gaps, manual 30 FPS cap and
  // startup stalls. Restore only after sustained smooth frames, not one frame.
  if(!continuous||!visible||powerSaving){this.resetTiming();return false;}
  if(this.last===null){this.last=now;return false;}
  const delta=now-this.last;this.last=now;
  if(delta<=0||delta>200){this.slow=this.fast=0;return false;}
  const slow=delta>=this.slowMs||drawMs>=this.slowMs*.8;
  const fast=delta<=this.fastMs&&drawMs<=this.fastMs*.7;
  if(slow){this.slow++;this.fast=0;}
  else if(fast){this.fast++;this.slow=Math.max(0,this.slow-1);}
  else{this.slow=Math.max(0,this.slow-1);this.fast=0;}
  if(this.slow>=this.slowSamples&&this.level<this.levels.length-1&&now-this.changed>=this.downCooldown){
   this.level++;this.changed=now;this.slow=this.fast=0;return true;
  }
  if(this.fast>=this.fastSamples&&this.level>0&&now-this.changed>=this.upCooldown){
   this.level--;this.changed=now;this.slow=this.fast=0;return true;
  }
  return false;
 }
 stats(){return {level:this.level,scale:this.levels[this.level],slow:this.slow,fast:this.fast};}
}
