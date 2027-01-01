// Shared dream-style navigation: joystick, drag look, WASD, proximity action.
const BLOCKS=[[-4.17,-3.36,-.82,1.61],[-2.49,-.83,-2.29,.58],[-1.98,-1.12,.58,1.37],[-.82,.04,-2.32,-1.63],[1.17,1.53,-2.62,.14],[1.57,4.18,-2.63,-1.59],[3.28,4.0,.18,1.07],[1.94,2.56,1.65,2.31]];
export const OFFICE_PLACES=[
 {id:'desk',x:-.6,z:.93,zh:'同事工位',en:'Coworker desk',line:'同事：有空喝水，沒空背鍋。',english:'Coworker: Stay hydrated, not blamed.'},
 {id:'display',x:-3.0,z:1.05,zh:'我的收藏櫃',en:'My display shelf',line:'今天至少有一件事不會 Alarm。',english:'At least this collection has no alarms.'},
 {id:'pantry',x:2.72,z:-.82,zh:'茶水間',en:'Pantry',line:'咖啡機：請先確認杯子，不要把值班焦慮倒進去。',english:'Coffee machine: do not pour stress in.'},
 {id:'water',x:2.95,z:.62,zh:'飲水機',en:'Water dispenser',line:'咕嚕咕嚕。補水成功，AVL 沒有因此提高。',english:'Hydrated! No AVL changes.'},
 {id:'window',x:.40,z:-1.48,zh:'對外窗戶',en:'Window',line:'外面陽光正好，原來白天是真的存在。',english:'Sunlight! So daytime really does exist.'},
 {id:'seat',x:-.72,z:1.40,zh:'我的座位',en:'My seat',line:'先趴一下，醒來再說。',english:'A little desk nap.'},
 {id:'break',x:1.77,z:1.33,zh:'休息角落',en:'Break corner',line:'坐一下。只是休息，不會偷偷增加值班分數。',english:'Take a break. No score bonus.'},
 {id:'fabdoor',x:.85,z:2.44,zh:'無塵室門口',en:'Fab entrance',line:'回去無塵室囉。',english:'Back to the fab.'}
];
export function officeWalkable(x,z){return x>=-4.06&&x<=4.05&&z>=-2.36&&z<=2.52&&!BLOCKS.some(([a,b,c,d])=>x>a-.13&&x<b+.13&&z>c-.13&&z<d+.13)}
export function closestOfficePlace(x,z){return OFFICE_PLACES.map(p=>[p,Math.hypot(p.x-x,p.z-z)]).sort((a,b)=>a[1]-b[1])[0]}
const STEP=.20;
export function officeRoute(from,to){const pos=([x,z])=>[x*STEP-4,z*STEP-2.4],key=(x,z)=>x+':'+z;
 const nearest=(x,z)=>{let best=null,dist=Infinity;for(let i=0;i<=40;i++)for(let j=0;j<=24;j++){let p=pos([i,j]);if(officeWalkable(...p)){let d=Math.hypot(p[0]-x,p[1]-z);if(d<dist){best=[i,j];dist=d}}}return best};
 const start=nearest(...from),end=nearest(...to);if(!start||!end)return [];const target=key(...end),q=[start],parents=new Map([[key(...start),null]]);
 for(let i=0;i<q.length;i++){const [x,z]=q[i],k=key(x,z);if(k===target){const out=[];let cur=k;while(cur){out.push(pos(cur.split(':').map(Number)));cur=parents.get(cur)}return out.reverse().slice(1)}for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,nz=z+dz,nk=key(nx,nz);if(parents.has(nk)||!officeWalkable(...pos([nx,nz])))continue;parents.set(nk,k);q.push([nx,nz])}}return []}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const chatter=[['阿黃：下班可以，交班不行。','A-Huang: Clock out? Finish handover first.'],['阿達：學長，這不是我弄壞的喔。','A-Da: I definitely did not break it.'],['阿翰：咖啡先喝完，鍋等一下再背。','A-Han: Coffee first, blame later.'],['路過同事：你也來逃避人生喔？','Colleague: Escaping reality too?']];
export class OfficeExplorer{
 constructor({T,scene,camera,canvas,avatar,onInteract,language,markDirty,onBoxes,onCatalogue,onExit,onPing,birds}){
  Object.assign(this,{T,scene,camera,canvas,avatar,onInteract,language,markDirty,onBoxes,onCatalogue,onExit,onPing,birds});this.x=-.28;this.z=1.66;this.heading=Math.PI;this.yaw=Math.PI;this.pitch=0;this.first=false;this.resting=false;this.actionEnd=0;this.actionKind='';this.keys=new Set();this.joy=[0,0];this.active=true;this.frame=0;this.t=0;this.dirty=true;
  let box=new T.Box3().setFromObject(avatar);this.floor=.085-box.min.y;this.eye=.085+(box.max.y-box.min.y)*.77;avatar.position.set(this.x,this.floor,this.z);scene.add(avatar);
  this.panel=document.createElement('div');this.panel.className='bb-office-hud';
  this.panel.innerHTML='<div class="bb-office-look"></div><div class="bb-office-cross"></div><header class="dream-header"><div class="dream-pill">☕ <span class="bb-office-title"></span></div><button type="button" class="bb-office-pov"></button></header><div class="dream-sub bb-office-tip"></div><div class="bb-office-speech" role="status" hidden></div><div class="joy-base bb-office-joy"><div class="joy-knob"></div></div><div class="dream-right-actions bb-office-actions"><button class="dream-action-btn bb-office-act"></button><button class="dream-action-btn bb-office-box"></button><button class="dream-action-btn bb-office-book"></button><button class="dream-action-btn bb-office-exit"></button></div>';
  canvas.parentNode.append(this.panel);this.hint=this.panel.querySelector('.bb-office-tip');this.action=this.panel.querySelector('.bb-office-act');this.pov=this.panel.querySelector('.bb-office-pov');this.bubble=this.panel.querySelector('.bb-office-speech');this.panel.querySelector('.bb-office-title').textContent=this.txt('白光辦公室','White-light office');this.panel.querySelector('.bb-office-box').textContent=this.txt('📦 開盲盒','📦 Blind boxes');this.panel.querySelector('.bb-office-book').textContent=this.txt('📖 收藏圖鑑','📖 Collection');this.panel.querySelector('.bb-office-exit').textContent=this.txt('回無塵室','Back to fab');
  this.panel.querySelector('.bb-office-box').onclick=onBoxes;this.panel.querySelector('.bb-office-book').onclick=onCatalogue;this.panel.querySelector('.bb-office-exit').onclick=onExit;this.action.onclick=()=>this.interact();this.pov.onclick=()=>this.toggle();
  const pad=this.panel.querySelector('.bb-office-joy'),knob=pad.firstElementChild,look=this.panel.querySelector('.bb-office-look');let jp=null,lp=null;
  const joy=e=>{const r=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,d=Math.max(r.width*.32,Math.hypot(x,y));this.joy=[x/d,y/d];knob.style.transform='translate('+this.joy[0]*r.width*.30+'px,'+this.joy[1]*r.height*.30+'px)';this.dirty=true};
  pad.onpointerdown=e=>{if(jp!==null)return;e.preventDefault();jp=e.pointerId;pad.setPointerCapture(jp);joy(e)};pad.onpointermove=e=>{if(jp===e.pointerId){e.preventDefault();joy(e)}};const stop=e=>{if(jp===e.pointerId){jp=null;this.joy=[0,0];knob.style.transform='translate(0,0)'}};pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=stop;
  look.onpointerdown=e=>{if(lp)return;lp={id:e.pointerId,x:e.clientX,y:e.clientY};look.setPointerCapture(e.pointerId)};look.onpointermove=e=>{if(!lp||lp.id!==e.pointerId)return;this.heading+=(e.clientX-lp.x)*.008;this.pitch=clamp(this.pitch-(e.clientY-lp.y)*.006,-.8,.85);lp={id:e.pointerId,x:e.clientX,y:e.clientY};this.dirty=true};look.onpointerup=look.onpointercancel=look.onlostpointercapture=()=>lp=null;
  this.keydown=e=>{if(!this.active)return;let k=e.key.toLowerCase();if(k==='v'&&!e.repeat){this.toggle();return}if(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d','q','e'].includes(k)){e.preventDefault();this.keys.add(k)}else if((k==='enter'||k===' ')&&!e.repeat&&e.target.tagName!=='BUTTON'){e.preventDefault();this.interact()}};
  this.keyup=e=>this.keys.delete(e.key.toLowerCase());this.blur=()=>{this.keys.clear();this.joy=[0,0];this.frame=0;knob.style.transform='translate(0,0)'};window.addEventListener('keydown',this.keydown);window.addEventListener('keyup',this.keyup);window.addEventListener('blur',this.blur);document.addEventListener('visibilitychange',this.blur);
  this.dialogTimer=0;this.nextChat=performance.now()+10000;this.nextBird=performance.now()+6000;this.updateHint();this.updatePOV();this.markDirty()
 }
 txt(zh,en){return this.language()?en:zh}
 updatePOV(){this.pov.textContent=this.first?this.txt('第三人稱','Third person'):this.txt('第一人稱','First person');this.pov.setAttribute('aria-pressed',String(this.first));this.panel.classList.toggle('first',this.first)}
 toggle(){this.first=!this.first;this.updatePOV();this.dirty=true;this.markDirty()}
 speak(line){this.bubble.textContent=line;this.bubble.hidden=false;clearTimeout(this.dialogTimer);this.dialogTimer=setTimeout(()=>{this.bubble.hidden=true},3600)}
 updateHint(){const [p,d]=closestOfficePlace(this.x,this.z);const near=d<.75;this.hint.textContent=near?this.txt('靠近：'+p.zh,'Near: '+p.en):this.txt('搖桿移動 · 拖曳視角 · 靠近互動','Joystick · drag to look · interact nearby');this.action.textContent=near?this.txt(p.id==='fabdoor'?'進無塵室':p.id==='display'?'查看收藏':p.id==='water'?'裝水':p.id==='pantry'?'微波便當':p.id==='seat'||p.id==='break'?(this.resting?'起身':'趴桌休息'):p.id==='window'?'看窗外':'互動','Interact'):this.txt('互動','Interact');this.action.disabled=!near;this.panel.dataset.location=near?p.id:''}
 interact(){const [p,d]=closestOfficePlace(this.x,this.z);if(d>=.75||this.actionKind)return;
  if(p.id==='seat'||p.id==='break'){this.resting=!this.resting;
   this.restSeat=p.id;
   if(this.resting){this.yaw=Math.PI;this.heading=Math.PI;this.pitch=0}this.speak(this.resting?this.txt('先閉一下眼睛…','A quick desk nap…'):this.txt('好啦，起床。','Time to get up.'));this.updateHint();this.dirty=true;}
  else if(p.id==='water'||p.id==='pantry'){this.actionKind=p.id;this.actionEnd=performance.now()+(p.id==='water'?1600:2600);this.yaw=p.id==='water'?Math.PI/2:Math.PI;this.speak(p.id==='water'?this.txt('裝水中…','Filling water…'):this.txt('微波便當中…','Heating lunch…'));this.dirty=true;}
  else if(p.id==='window'){this.heading=Math.PI;this.pitch=this.first?.65:0;this.dirty=true;this.nextBird=performance.now();this.speak(this.txt('看，一小群鳥飛過去了！','Look, birds!'))}
  else this.speak(this.txt(p.line,p.english));this.onInteract(p)
 }
 update(now){
  if(!this.active||document.hidden)return false;const dt=this.frame?Math.min(.05,(now-this.frame)/1000):0;this.frame=now;
  const turn=(Number(this.keys.has('e'))-Number(this.keys.has('q')))*dt*1.8;this.heading+=turn;
  const k=(...a)=>Number(a.some(x=>this.keys.has(x))),dx=k('d','arrowright')-k('a','arrowleft')+this.joy[0],dy=k('s','arrowdown')-k('w','arrowup')+this.joy[1];
  const forward=-dy,right=dx,len=Math.hypot(forward,right);let moved=false;
  if(len>.08){if(this.resting){this.resting=false;this.dirty=true;this.updateHint()}if(this.actionKind){this.actionKind='';this.dirty=true}const mag=Math.min(1,len),vx=(Math.sin(this.heading)*forward-Math.cos(this.heading)*right)/len,vz=(Math.cos(this.heading)*forward+Math.sin(this.heading)*right)/len,speed=dt*1.55*mag;let ax=this.x,az=this.z;if(officeWalkable(this.x+vx*speed,this.z))this.x+=vx*speed;if(officeWalkable(this.x,this.z+vz*speed))this.z+=vz*speed;moved=Math.hypot(this.x-ax,this.z-az)>.0001;if(moved){this.yaw=Math.atan2(vx,vz);this.t+=dt*10;this.updateHint()}}
  const refs=this.avatar.userData.animRefs;if(refs){const a=moved?Math.sin(this.t)*.48:0;refs.leftLeg.rotation.x=a;refs.rightLeg.rotation.x=-a;refs.leftArm.rotation.x=-a*.65;refs.rightArm.rotation.x=a*.65}
  if(this.actionKind&&now>=this.actionEnd){const kind=this.actionKind;this.actionKind='';this.onPing?.(kind);this.speak(kind==='water'?this.txt('裝滿了，喝點水啦。','Water filled!'):this.txt('叮！便當熱好了。','Ding! Lunch is ready.'));this.dirty=true}
  if(this.actionKind==='water'&&refs)refs.rightArm.rotation.x=-.75;
  if(this.birds){if(now>=this.nextBird){this.birdStart=now;this.nextBird=now+19000;this.birds.visible=true;this.dirty=true}if(this.birds.visible){const v=(now-this.birdStart)/4000;this.birds.position.x=-5.1+10.2*v;this.birds.children.forEach((o,i)=>{o.rotation.z=Math.sin(now*.006+i)*.25});this.dirty=true;if(v>=1)this.birds.visible=false}}
  // Anchor the sleeping pose to the chair, keeping the walkable return point.
  const desk=this.restSeat==='seat';
  const x=this.resting?(desk?-1.54:2.25):this.x,z=this.resting?(desk?.83:1.88):this.z;
  const y=this.resting?(desk?.56:.59):this.floor+(moved?.018*Math.abs(Math.sin(this.t)):0);
  if(this.resting&&refs){
    refs.leftLeg.rotation.x=refs.rightLeg.rotation.x=-1.22;
    refs.leftArm.rotation.x=refs.rightArm.rotation.x=-2.1;
  }
  this.avatar.rotation.order='YXZ';this.avatar.position.set(x,y,z);this.avatar.rotation.y=this.yaw;this.avatar.rotation.x=this.resting?.65:0;this.avatar.visible=!this.first;
  const fx=Math.sin(this.heading),fz=Math.cos(this.heading),cam=this.camera;
  if(this.first){const eye=this.resting?1.08:this.eye;cam.position.set(x,eye,z);cam.lookAt(x+fx*5,eye+Math.sin(this.pitch)*5,z+fz*5)}
  else{
   // Camera follows behind the heading but stays inside all four walls.
   const cx=clamp(x-fx*1.95,-4.12,4.12),cz=clamp(z-fz*1.95,-2.65,2.68);
   cam.position.set(cx,clamp(1.75+this.pitch*.45,1.05,2.60),cz);cam.lookAt(x+fx*.8,(this.resting?.90:.55)+this.pitch*.24,z+fz*.8)
  }
  if(now>=this.nextChat&&this.bubble.hidden){this.nextChat=now+16000+Math.random()*10000;const [p,d]=closestOfficePlace(this.x,this.z);if(d<1.15||Math.hypot(this.x+1.8,this.z-1.6)<2.2){const v=chatter[Math.floor(Math.random()*chatter.length)];this.speak(this.txt(...v))}}
  const dirty=moved||this.wasMoving!==moved||!!turn||this.dirty;this.wasMoving=moved;this.dirty=false;return dirty
 }
 destroy(){this.active=false;clearTimeout(this.dialogTimer);this.keys.clear();window.removeEventListener('keydown',this.keydown);window.removeEventListener('keyup',this.keyup);window.removeEventListener('blur',this.blur);document.removeEventListener('visibilitychange',this.blur);this.panel.remove();this.avatar.parent?.remove(this.avatar)}
}
