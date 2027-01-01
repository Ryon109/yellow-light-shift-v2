// Walkable white-light office, shared with the existing shelf scene.
// Coordinates derived from office.glb; no new 3D downloads, purchases or save keys.
const BLOCKS=[[-4.17,-3.36,-.82,1.61],[-2.49,-.83,-2.29,.58],[-1.98,-1.12,.58,1.37],[-.82,.04,-2.32,-1.63],[1.17,1.53,-2.62,.14],[1.57,4.18,-2.63,-1.59],[3.28,4.0,.18,1.07],[1.94,2.56,1.65,2.31]];
export const OFFICE_PLACES=[
 {id:'desk',x:-.6,z:.93,zh:'同事工位',en:'Coworker desk',line:'同事：有空喝水，沒空背鍋。',english:'Coworker: Stay hydrated, not blamed.'},
 {id:'display',x:-3.0,z:1.05,zh:'我的收藏櫃',en:'My display shelf',line:'工作很辛苦，公仔很可愛。至少這裡沒有 Alarm。',english:'Work is hard. Figures are cute. No alarms here.'},
 {id:'pantry',x:2.72,z:-.82,zh:'茶水間',en:'Pantry',line:'咖啡機：請先確認杯子，不要把值班焦慮倒進去。',english:'Coffee machine: check the cup. Do not pour stress in.'},
 {id:'water',x:2.95,z:.62,zh:'飲水機',en:'Water dispenser',line:'咕嚕咕嚕。今日補水成功，AVL 沒有因此提高。',english:'Glug glug. Hydrated! No AVL changes.'},
 {id:'window',x:.40,z:-1.48,zh:'對外窗戶',en:'Window',line:'外面陽光正好，原來白天是真的存在。',english:'Sunlight! So daytime really does exist.'},
 {id:'break',x:1.77,z:1.33,zh:'休息角落',en:'Break corner',line:'坐一下。只是休息，不會偷偷增加值班分數。',english:'Take a break. No sneaky score bonus.'}
];
export function officeWalkable(x,z){return x>=-4.06&&x<=4.05&&z>=-2.36&&z<=2.52&&!BLOCKS.some(([a,b,c,d])=>x>a-.13&&x<b+.13&&z>c-.13&&z<d+.13)}
export function closestOfficePlace(x,z){return OFFICE_PLACES.map(p=>[p,Math.hypot(p.x-x,p.z-z)]).sort((a,b)=>a[1]-b[1])[0]}
const STEP=.20;
export function officeRoute(from,to){
 const grid=(x,z)=>[Math.round((x+4)/STEP),Math.round((z+2.4)/STEP)],pos=([x,z])=>[x*STEP-4,z*STEP-2.4],key=(x,z)=>x+':'+z;
 let nearest=(x,z)=>{let best=null,dist=Infinity;for(let i=0;i<=40;i++)for(let j=0;j<=24;j++){const p=pos([i,j]);if(officeWalkable(...p)){const d=Math.hypot(p[0]-x,p[1]-z);if(d<dist){best=[i,j];dist=d}}}return best};
 const start=nearest(...from),end=nearest(...to);if(!start||!end)return [];
 const target=key(...end),q=[start],parents=new Map([[key(...start),null]]);
 for(let i=0;i<q.length;i++){const [x,z]=q[i],k=key(x,z);if(k===target){const out=[];let cur=k;while(cur){out.push(pos(cur.split(':').map(Number)));cur=parents.get(cur)}return out.reverse().slice(1)}
 for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,nz=z+dz,nk=key(nx,nz);if(parents.has(nk)||!officeWalkable(...pos([nx,nz])))continue;parents.set(nk,k);q.push([nx,nz])}}
 return []
}
export class OfficeExplorer{
 constructor({T,scene,camera,canvas,avatar,onInteract,language,markDirty,ownFigure}){
  Object.assign(this,{T,scene,camera,canvas,avatar,onInteract,language,markDirty,ownFigure});this.x=-.3;this.z=2.1;this.yaw=Math.PI;this.path=[];this.keys=new Set();this.frame=0;this.t=0;this.active=true;
  const box=new T.Box3().setFromObject(avatar);this.floor=.085-box.min.y;avatar.position.set(this.x,this.floor,this.z);scene.add(avatar);
  this.panel=document.createElement('div');this.panel.className='bb-walk-ui';this.panel.innerHTML='<div class="bb-walk-hint" role="status"></div><div class="bb-walk-pad"><button data-walk="up" aria-label="Move up">▲</button><button data-walk="left" aria-label="Move left">◀</button><button data-walk="down" aria-label="Move down">▼</button><button data-walk="right" aria-label="Move right">▶</button></div><button class="bb-walk-interact" type="button"></button>';
  canvas.parentNode.append(this.panel);this.hint=this.panel.querySelector('.bb-walk-hint');this.action=this.panel.querySelector('.bb-walk-interact');
  this.action.onclick=()=>this.interact();
  this.panel.querySelectorAll('[data-walk]').forEach(b=>{const down=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);this.path=[];this.keys.add(b.dataset.walk);this.markDirty()};const up=()=>this.keys.delete(b.dataset.walk);b.addEventListener('pointerdown',down);for(const evt of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(evt,up)});
  this.keydown=e=>{if(!this.active)return;const key={ArrowUp:'up',w:'up',ArrowDown:'down',s:'down',ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right'}[e.key];if(key){e.preventDefault();this.keys.add(key);this.path=[];this.markDirty()}else if(e.key==='Enter'||e.key===' '){if(e.target.tagName!=='BUTTON'){e.preventDefault();this.interact()}}};
  this.keyup=e=>{const key={ArrowUp:'up',w:'up',ArrowDown:'down',s:'down',ArrowLeft:'left',a:'left',ArrowRight:'right',d:'right'}[e.key];if(key)this.keys.delete(key)};
  this.blur=()=>{this.keys.clear();this.frame=0};window.addEventListener('keydown',this.keydown);window.addEventListener('keyup',this.keyup);window.addEventListener('blur',this.blur);document.addEventListener('visibilitychange',this.blur);
  this.click=e=>{if(!this.active||e.button!==0)return;const r=canvas.getBoundingClientRect(),ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);const hit=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-.085),new T.Vector3());if(hit){this.keys.clear();this.path=officeRoute([this.x,this.z],[hit.x,hit.z]);this.markDirty()}};canvas.addEventListener('click',this.click);
  this.updateHint();this.markDirty();
 }
 txt(zh,en){return this.language()?en:zh}
 updateHint(){const [p,d]=closestOfficePlace(this.x,this.z);this.hint.textContent=d<.74?this.txt('靠近：'+p.zh,'Near: '+p.en):this.txt('點地板移動／方向鍵・WASD','Tap floor / arrow keys or WASD');this.action.textContent=this.txt('互動','Interact');this.action.disabled=d>=.74;this.panel.dataset.location=d<.74?p.id:''}
 interact(){const [p,d]=closestOfficePlace(this.x,this.z);if(d>=.74)return;this.onInteract(p)}
 update(now){
  if(!this.active||document.hidden)return false;const dt=this.frame?Math.min(.05,(now-this.frame)/1000):0;this.frame=now;
  let dx=Number(this.keys.has('right'))-Number(this.keys.has('left')),dz=Number(this.keys.has('down'))-Number(this.keys.has('up'));
  if(!dx&&!dz&&this.path.length){let p=this.path[0],vx=p[0]-this.x,vz=p[1]-this.z;if(Math.hypot(vx,vz)<.06){this.path.shift()}else{dx=vx;dz=vz}}
  const len=Math.hypot(dx,dz);let moved=false;if(len){const speed=1.48*dt,sx=dx/len*speed,sz=dz/len*speed;if(officeWalkable(this.x+sx,this.z))this.x+=sx;if(officeWalkable(this.x,this.z+sz))this.z+=sz;this.yaw=Math.atan2(dx,dz);this.t+=dt*9;moved=true;this.updateHint()}
  const avatar=this.avatar,refs=avatar.userData.animRefs;if(refs){const a=moved?Math.sin(this.t)*.48:0;refs.leftLeg.rotation.x=a;refs.rightLeg.rotation.x=-a;refs.leftArm.rotation.x=-a*.65;refs.rightArm.rotation.x=a*.65}
  avatar.position.set(this.x,this.floor+(moved?.018*Math.abs(Math.sin(this.t)):0),this.z);avatar.rotation.y=this.yaw;
  const r=Math.max(1,.85/this.camera.aspect);this.camera.position.set(this.x+.75,4.0*r,this.z+5.1*r);this.camera.lookAt(this.x,.70,this.z-.60);
  const dirty=moved||this.wasMoving!==moved;this.wasMoving=moved;return dirty
 }
 destroy(){this.active=false;this.keys.clear();window.removeEventListener('keydown',this.keydown);window.removeEventListener('keyup',this.keyup);window.removeEventListener('blur',this.blur);document.removeEventListener('visibilitychange',this.blur);this.canvas.removeEventListener('click',this.click);this.panel.remove();this.avatar.removeFromParent()}
}
