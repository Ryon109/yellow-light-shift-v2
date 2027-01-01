// Fixed-size, device-independent scratch mask. Visual only; no random outcomes.
export class ScratchCard{
 constructor(canvas,done){
  this.canvas=canvas;this.done=done;this.canvas.width=400;this.canvas.height=460;
  this.ctx=canvas.getContext('2d',{willReadFrequently:true});this.finished=false;this.pointer=null;this.cover();
  canvas.onpointerdown=e=>{if(this.finished)return;e.preventDefault();this.pointer=e.pointerId;canvas.setPointerCapture(e.pointerId);this.prev=null;this.erase(e)};
  canvas.onpointermove=e=>{if(this.pointer===e.pointerId){e.preventDefault();this.erase(e)}};
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{this.pointer=null;this.prev=null};
 }
 cover(){const g=this.ctx,w=this.canvas.width,h=this.canvas.height,grad=g.createLinearGradient(0,0,w,h);grad.addColorStop(0,'#e1d8bd');grad.addColorStop(.48,'#7c8589');grad.addColorStop(1,'#f0e4c2');g.fillStyle=grad;g.fillRect(0,0,w,h);for(let i=0;i<9000;i++){const x=(i*137.7)%w,y=(i*82.73)%h;g.fillStyle=i%2?'#fbf3d633':'#26343b22';g.fillRect(x,y,2,1)}g.strokeStyle='#fcf3cc';g.lineWidth=4;g.strokeRect(12,12,w-24,h-24);g.textAlign='center';g.fillStyle='#fff4d3';g.shadowColor='#29313e';g.shadowBlur=5;g.font='bold 55px FabIcons, FabRound, sans-serif';g.fillText('?',w/2,h*.45);g.font='bold 25px FabIcons, FabRound, sans-serif';g.fillText('SCRATCH',w/2,h*.58);g.font='17px FabIcons, FabRound, sans-serif';g.fillText('刮開試試看',w/2,h*.66);g.shadowBlur=0;this.canvas.dataset.progress='0';this.strokes=0;this.points=new Set();}
 erase(e){const r=this.canvas.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*this.canvas.width,y=(e.clientY-r.top)/r.height*this.canvas.height,g=this.ctx;if(!Number.isFinite(x+y))return;g.globalCompositeOperation='destination-out';g.lineWidth=63;g.lineCap='round';g.beginPath();if(this.prev)g.moveTo(...this.prev);else g.moveTo(x+.01,y);g.lineTo(x,y);g.stroke();g.globalCompositeOperation='source-over';this.prev=[x,y];if(++this.strokes%3===0)this.measure()}
 measure(){const a=this.ctx.getImageData(0,0,this.canvas.width,this.canvas.height).data;let n=0,m=0;for(let i=3;i<a.length;i+=4*11){m++;if(a[i]<40)n++}const p=n/m;this.canvas.dataset.progress=String(Math.round(p*100));if(p>=.57)this.complete()}
 complete(){if(this.finished)return;this.finished=true;this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height);this.canvas.dataset.progress='100';this.canvas.classList.add('complete');this.done?.()}
 destroy(){const c=this.canvas;c.onpointerdown=c.onpointermove=c.onpointerup=c.onpointercancel=c.onlostpointercapture=null}
}
