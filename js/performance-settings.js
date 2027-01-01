// Rendering quality only. No game timer, scoring, input or physics rates are changed.
export function renderPixelRatio(powerSaving,deviceRatio=1,width=390,{blindbox=false}={}){
 return Math.min(Math.max(.5,Number(deviceRatio)||1),powerSaving?1:blindbox?1.45:width<760?1.5:1.75);
}
export function allowRender(powerSaving,now,last){
 return !powerSaving||!last||now-last>=1000/30-.5;
}
export function sparkBudget(powerSaving,count){
 const n=Math.max(0,Math.floor(Number(count)||0));
 return powerSaving?Math.max(n?1:0,Math.ceil(n*.4)):n;
}

// Real foreground elapsed time. Visual physics remain step-limited; clocks do not.
export function foregroundElapsed(now,last,hidden=false){return hidden?0:Math.max(0,(Number(now)-Number(last))/1000)||0;}
