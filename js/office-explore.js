// Shared dream-style navigation: joystick, drag look, WASD, proximity action.
import {OFFICE_BOUNDS,OFFICE_SOLIDS} from './office-life.js';
import {officePropZ,officeWallZ} from './office-layout.js';
const ACTOR_RADIUS=.27;
const lyrics=['辦公室的白燈亮了一整晚','窗外的天，總算也來接班','飲水機咕嚕咕嚕，像有話要講','我端著冷咖啡，陪它站了一下','機台又叫了兩聲，我說好啦','這就來看你，別吵醒大家','等我把最後一行交班寫完','早班的你，剛好說了聲早安','留一盞燈給自己','回家慢慢拆開今天的運氣','又是同一隻，也沒關係','還有明天，還有小小的驚喜','留一點時間給自己','鞋子一踢，窩進沙發裡','今天最想聽見的聲音','是鑰匙轉半圈，喀的一聲輕','早餐店阿姨問我，今天一樣嗎','我說加顆蛋，還要一杯冰紅茶','風吹過騎樓，吹得袋子沙沙響','忽然覺得回家的路好漫長','留一盞燈給自己','不用每件事都扛在心裡','那些來不及完成的事情','就讓明天的我再努力','窗簾拉一半，晨光落在架子上','小小的公仔，排成一整行','我把手機翻過去，打了個呵欠','今天換你們值班，我先睡了，晚安。'];
const happyLyrics=[
 '鬧鐘叫了三遍，靈魂還在棉被','換上無塵衣，今天也要面對','Alarm 一台接一台，到底有完沒完','阿翰說他來扛，我先去刷個餐',
 '時鐘再走快一點','交接再講短一點','今天的問題，拜託留在今天','明天的我，明天再想辦法解決！',
 '下哨啦！下哨啦！','把煩惱留在置物櫃啦','手搖飲加珍珠，快樂加到爆炸','今天不加班，誰都別找我啦',
 '下哨啦！下哨啦！','這一班終於平安過啦','抽個盲盒，犒賞一下自己吧','明天再努力，今晚先放假！',
 '工牌輕輕一刷，自由就在門外','同事問吃什麼，這題比工作還難','冰箱還有便當，算了去吃雞排','人生偶爾出包，至少我們還很可愛',
 '不是每一天，都要拿滿分','累了就休息，我們又不是機器人','把今天的辛苦，換一杯甜甜的糖','走出那扇門，世界還很寬廣',
 '下哨啦！下哨啦！','走路都有背景音樂啦','誰說幸福很難，吃飽睡飽就有啦','今天的自己，真的很棒啦！',
 '下哨啦！下哨啦！','明天的事明天再說啦','再辛苦的班，也總會有下班','掰掰辛苦了，我們明天見！','走啊！刷餐！'
];
const originalLyrics=["(Oh oh oh) (Here we go!)", "(Are you ready for this?) (Let's go!)", "Alarm 響了！別再發呆", "黃光一號 等著我去愛", "Dry Pump 抽氣 速度轉起來", "十指在操作 像打著拍子節拍", "黃光值班大作戰！", "Availability 撐起這座山！", "OVL 調整 參數要對準", "成功下哨 最完美的劇本", "喔喔！刷餐的滋味最香", "喔喔！下班的步伐最狂！", "Alarm 響了！別再發呆", "黃光一號 等著我去愛", "Dry Pump 抽氣 速度轉起來", "十指在操作 像打著拍子節拍", "濾除髒片 檢查一遍", "三面反射鏡 角度要鮮", "Error Code 找 True 動作快點", "冷卻水補足 別在那轉圈", "重開機下去 賭一把運氣", "Long Down 什麼的 我絕不在意！", "黃光值班大作戰！", "Availability 撐起這座山！", "OVL 調整 參數要對準", "成功下哨 最完美的劇本", "喔喔！刷餐的滋味最香", "喔喔！下班的步伐最狂！", "成功下哨！", "爽啦！"];
const SONG_LYRICS={'after-shift-theme':{title:'留一盞燈給自己',lines:lyrics},'happy-clockout-theme':{title:'下哨啦！',lines:happyLyrics},'shift-theme':{title:'黃光值班大作戰',lines:originalLyrics}};
export function officeLyricAt(info,muted=false){
 if(!info)return {key:muted?'mute':'none',title:'主題曲輪播',line:muted?'音樂已靜音':'背景音樂輪播中'};
 const data=SONG_LYRICS[info.song];if(!data)return {key:'other',title:'主題曲輪播',line:'背景音樂輪播中'};
 // This is the submitted text distributed across the track, not word-synchronized karaoke.
 const lines=data.lines; if(!lines.length)return {key:info.song,title:data.title,line:'♫ 現正播放'};
 const fraction=Math.max(0,Math.min(.999,(info.seconds-2)/Math.max(1,info.duration-4)));
 const index=Math.min(lines.length-1,Math.floor(fraction*lines.length));
 return {key:info.song+':'+index,title:data.title,line:lines[index]};
}
export const OFFICE_PLACES=[
 {id:'desk',x:-.6,z:.93,zh:'同事工位',en:'Coworker desk',line:'同事：有空喝水，沒空背鍋。',english:'Coworker: Stay hydrated, not blamed.'},
 {id:'display',x:-5.94,z:1.05,zh:'我的收藏櫃',en:'My display shelf',line:'今天至少有一件事不會 Alarm。',english:'At least this collection has no alarms.'},
 {id:'pantry',x:2.72,z:-.82,zh:'茶水間',en:'Pantry',line:'咖啡機：請先確認杯子，不要把值班焦慮倒進去。',english:'Coffee machine: do not pour stress in.'},
 {id:'water',x:2.98,z:.35,zh:'飲水機',en:'Water dispenser',line:'咕嚕咕嚕。補水成功，AVL 沒有因此提高。',english:'Hydrated! No AVL changes.'},
 {id:'window',x:.40,z:-1.48,zh:'對外窗戶',en:'Window',line:'外面陽光正好，原來白天是真的存在。',english:'Sunlight! So daytime really does exist.'},
 {id:'seat',x:-.72,z:1.40,zh:'我的座位',en:'My seat',line:'先趴一下，醒來再說。',english:'A little desk nap.'},
 {id:'break',x:-6.04,z:-1.25,zh:'休息角落',en:'Break corner',line:'坐一下。只是休息，不會偷偷增加值班分數。',english:'Take a break. No score bonus.'},
 {id:'snacks',x:1.55,z:1.83,zh:'零食櫃',en:'Snack shelf',line:'這櫃的零食是給大家補血的，但不用真的扣 AVL。',english:'Snacks for everyone, just for fun.'},
 {id:'tea',x:-3.05,z:1.47,zh:'小名手搖飲',en:'Xiaoming Tea',line:'要喝什麼？甜度冰塊先免填，值班已經夠累。',english:'What would you like to drink?'},
 {id:'boss',x:5.50,z:-.10,zh:'主管辦公室',en:'Manager office',line:'主管：先把交班寫好，飲料慢慢喝。',english:'Manager: Finish the handover, then enjoy your tea.'},
 {id:'fabdoor',x:.85,z:2.42,zh:'無塵室門口',en:'Fab entrance',line:'回去無塵室囉。',english:'Back to the fab.'}
].map(p=>({...p,z:p.id==='fabdoor'?officeWallZ(p.z):officePropZ(p.z)}));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function officeWalkable(x,z,r=ACTOR_RADIUS){
 const {left,right,back,front}=OFFICE_BOUNDS;
 if(!Number.isFinite(x)||!Number.isFinite(z)||x<left+r||x>right-r||z<back+r||z>front-r)return false;
 return !OFFICE_SOLIDS.some(([a,b,c,d])=>{const dx=x-clamp(x,a,b),dz=z-clamp(z,c,d);return dx*dx+dz*dz<r*r-1e-8});
}
export function closestOfficePlace(x,z){return OFFICE_PLACES.map(p=>[p,Math.hypot(p.x-x,p.z-z)]).sort((a,b)=>a[1]-b[1])[0]}
export function officeSegmentClear(a,b,r=ACTOR_RADIUS){
 const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.045));
 for(let i=0;i<=n;i++){const t=i/n;if(!officeWalkable(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,r))return false}return true;
}
export function officeSlide(x,z,dx,dz,r=ACTOR_RADIUS,allowed=()=>true){
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.045));
 for(let i=0;i<n;i++){const a=dx/n,b=dz/n;if(officeWalkable(x+a,z+b,r)&&allowed(x+a,z+b)){x+=a;z+=b;continue}
   const moveX=()=>{if(officeWalkable(x+a,z,r)&&allowed(x+a,z))x+=a};
   const moveZ=()=>{if(officeWalkable(x,z+b,r)&&allowed(x,z+b))z+=b};
   if(Math.abs(a)>=Math.abs(b)){moveX();moveZ()}else{moveZ();moveX()}}return [x,z]
}
const STEP=.20;
export function officeRoute(from,to,r=ACTOR_RADIUS){
 const pos=([x,z])=>[OFFICE_BOUNDS.left+.15+x*STEP,OFFICE_BOUNDS.back+.15+z*STEP],key=(x,z)=>x+':'+z;
 const maxX=Math.floor((OFFICE_BOUNDS.right-OFFICE_BOUNDS.left-.3)/STEP),maxZ=Math.floor((OFFICE_BOUNDS.front-OFFICE_BOUNDS.back-.3)/STEP);
 const nearest=(x,z)=>{
  const cx=Math.max(0,Math.min(maxX,Math.round((x-OFFICE_BOUNDS.left-.15)/STEP))),cz=Math.max(0,Math.min(maxZ,Math.round((z-OFFICE_BOUNDS.back-.15)/STEP)));
  let best=null,dist=Infinity;
  for(let ring=0;ring<=Math.max(maxX,maxZ);ring++){
   for(let dx=-ring;dx<=ring;dx++)for(let dz=-ring;dz<=ring;dz++){
    if(Math.max(Math.abs(dx),Math.abs(dz))!==ring)continue;
    const i=cx+dx,j=cz+dz;if(i<0||i>maxX||j<0||j>maxZ)continue;
    const p=pos([i,j]),d=Math.hypot(p[0]-x,p[1]-z);
    if(d<dist&&officeWalkable(...p,r)&&officeSegmentClear([x,z],p,r)){best=[i,j];dist=d}
   }
   if(best&&ring*STEP>dist+STEP)return best;
   // Give up instead of performing a long blocking scan from an invalid point.
   if(ring>=7&&!best)return null;
  }return best;
 };

 if(officeSegmentClear(from,to,r))return [to];
 const start=nearest(...from),end=nearest(...to);if(!start||!end)return [];
 const target=key(...end),q=[start],parents=new Map([[key(...start),null]]);
 for(let i=0;i<q.length;i++){const [x,z]=q[i],k=key(x,z);if(k===target){const out=[];let cur=k;while(cur){out.push(pos(cur.split(':').map(Number)));cur=parents.get(cur)}out.reverse();if(officeSegmentClear(out.at(-1),to,r))out.push(to);const smooth=[];let cursor=from;for(let i=0;i<out.length;){let j=i;while(j+1<out.length&&officeSegmentClear(cursor,out[j+1],r))j++;smooth.push(out[j]);cursor=out[j];i=j+1}return smooth}for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,nz=z+dz,nk=key(nx,nz);if(parents.has(nk)||!officeSegmentClear(pos([x,z]),pos([nx,nz]),r))continue;parents.set(nk,k);q.push([nx,nz])}}
 return [];
}
const chatter=[['阿黃：下班可以，交班不行。','A-Huang: Clock out? Finish handover first.'],['阿達：學長，這不是我弄壞的喔。','A-Da: I definitely did not break it.'],['阿翰：咖啡先喝完，鍋等一下再背。','A-Han: Coffee first, blame later.'],['路過同事：你也來逃避人生喔？','Colleague: Escaping reality too?']];
export class OfficeExplorer{
 constructor({T,scene,camera,canvas,avatar,onInteract,language,markDirty,onBoxes,onCatalogue,onExit,onPing,birds,coworkers=[],avatarShadow,getLyricsTime,isMuted,powerSaving,onBuyTea,teaPrice,drinkCup,onDeskSearch}){
  Object.assign(this,{T,scene,camera,canvas,avatar,onInteract,language,markDirty,onBoxes,onCatalogue,onExit,onPing,birds,coworkers,avatarShadow,getLyricsTime,isMuted,powerSaving,onBuyTea,teaPrice,drinkCup,onDeskSearch});this.x=-.28;this.z=officePropZ(1.22);this.heading=Math.PI;this.yaw=Math.PI;this.pitch=0;this.first=false;this.resting=false;this.actionEnd=0;this.actionKind='';this.keys=new Set();this.joy=[0,0];this.active=true;this.frame=0;this.t=0;this.dirty=true;this.radius=ACTOR_RADIUS;this.lastLyric=-1;this.npcCheckAt=0;
  let box=new T.Box3().setFromObject(avatar);this.floor=.085-box.min.y;this.eye=.085+(box.max.y-box.min.y)*.79;this.radius=Math.min(.35,Math.max(ACTOR_RADIUS,(box.max.x-box.min.x)*.40));avatar.position.set(this.x,this.floor,this.z);scene.add(avatar);
  this.panel=document.createElement('div');this.panel.className='bb-office-hud';
  this.panel.innerHTML='<div class="bb-office-look"></div><div class="bb-office-cross"></div><header class="dream-header"><div class="dream-pill">☕ <span class="bb-office-title"></span></div><button type="button" class="bb-office-pov"></button></header><div class="dream-sub bb-office-tip"></div><div class="bb-office-lyrics" aria-label="主題曲歌詞跑馬燈"><span>♫ 留一盞燈給自己</span><div><b></b></div></div><div class="bb-office-speech" role="status" hidden></div><div class="joy-base bb-office-joy"><div class="joy-knob"></div></div><div class="dream-right-actions bb-office-actions"><button class="dream-action-btn bb-office-act"></button><button class="dream-action-btn bb-office-search" hidden>翻抽屜</button><button class="dream-action-btn bb-office-box"></button><button class="dream-action-btn bb-office-book"></button><button class="dream-action-btn bb-office-exit"></button></div>';
  canvas.parentNode.append(this.panel);this.hint=this.panel.querySelector('.bb-office-tip');this.action=this.panel.querySelector('.bb-office-act');this.deskSearch=this.panel.querySelector('.bb-office-search');this.deskSearch.onclick=()=>{if(this.menuOpen||this.actionKind)return;const p=closestOfficePlace(this.x,this.z);if(p[0].id!=='seat'||p[1]>=.75)return;this.speak(this.onDeskSearch?.()||'抽屜空空的。')};this.pov=this.panel.querySelector('.bb-office-pov');this.bubble=this.panel.querySelector('.bb-office-speech');this.lyric=this.panel.querySelector('.bb-office-lyrics b');this.lyricTitle=this.panel.querySelector('.bb-office-lyrics>span');this.panel.querySelector('.bb-office-title').textContent=this.txt('白光辦公室','White-light office');this.panel.querySelector('.bb-office-box').textContent=this.txt('📦 開盲盒','📦 Blind boxes');this.panel.querySelector('.bb-office-book').textContent=this.txt('📖 收藏圖鑑','📖 Collection');this.panel.querySelector('.bb-office-exit').textContent=this.txt('回無塵室','Back to fab');
  this.panel.querySelector('.bb-office-box').onclick=onBoxes;this.panel.querySelector('.bb-office-book').onclick=onCatalogue;this.panel.querySelector('.bb-office-exit').onclick=onExit;this.action.onclick=()=>this.interact();this.pov.onclick=()=>this.toggle();
  const pad=this.panel.querySelector('.bb-office-joy'),knob=pad.firstElementChild,look=this.panel.querySelector('.bb-office-look');let jp=null,lp=null;
  const joy=e=>{const r=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,d=Math.max(r.width*.32,Math.hypot(x,y));this.joy=[x/d,y/d];knob.style.transform='translate('+this.joy[0]*r.width*.30+'px,'+this.joy[1]*r.height*.30+'px)';this.dirty=true};
  pad.onpointerdown=e=>{if(jp!==null)return;e.preventDefault();jp=e.pointerId;pad.setPointerCapture(jp);joy(e)};pad.onpointermove=e=>{if(jp===e.pointerId){e.preventDefault();joy(e)}};const stop=e=>{if(jp===e.pointerId){jp=null;this.joy=[0,0];knob.style.transform='translate(0,0)'}};pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=stop;
  look.onpointerdown=e=>{if(lp)return;lp={id:e.pointerId,x:e.clientX,y:e.clientY};look.setPointerCapture(e.pointerId)};look.onpointermove=e=>{if(!lp||lp.id!==e.pointerId)return;this.heading+=(e.clientX-lp.x)*.0045;this.pitch=clamp(this.pitch-(e.clientY-lp.y)*.0038,-.8,.85);lp={id:e.pointerId,x:e.clientX,y:e.clientY};this.dirty=true};look.onpointerup=look.onpointercancel=look.onlostpointercapture=()=>lp=null;
  this.keydown=e=>{if(!this.active)return;let k=e.key.toLowerCase();if(k==='v'&&!e.repeat){this.toggle();return}if(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d','q','e'].includes(k)){e.preventDefault();this.keys.add(k)}else if((k==='enter'||k===' ')&&!e.repeat&&e.target.tagName!=='BUTTON'){e.preventDefault();this.interact()}};
  this.keyup=e=>this.keys.delete(e.key.toLowerCase());this.blur=()=>{this.keys.clear();this.joy=[0,0];this.frame=0;knob.style.transform='translate(0,0)'};window.addEventListener('keydown',this.keydown);window.addEventListener('keyup',this.keyup);window.addEventListener('blur',this.blur);document.addEventListener('visibilitychange',this.blur);
  for(const [i,c] of this.coworkers.entries()){c.x=c.npc.position.x;c.z=c.npc.position.z;c.i=0;c.radius=c.radius||.27;c.wait=performance.now()+600+i*2200;c.path=[];c.step=0;c.walk=0}this.dialogTimer=0;this.nextChat=performance.now()+10000;this.nextBird=performance.now()+6000;this.updateHint();this.updatePOV();this.markDirty()
 }
 txt(zh,en){return this.language()?en:zh}
 updatePOV(){this.pov.textContent=this.first?this.txt('第三人稱','Third person'):this.txt('第一人稱','First person');this.pov.setAttribute('aria-pressed',String(this.first));this.panel.classList.toggle('first',this.first)}
 toggle(){this.first=!this.first;this.camera.fov=this.first?64:77;this.camera.updateProjectionMatrix();this.cameraSnap=true;this.updatePOV();this.dirty=true;this.markDirty()}
 speak(line){this.bubble.textContent=line;this.bubble.hidden=false;clearTimeout(this.dialogTimer);this.dialogTimer=setTimeout(()=>{this.bubble.hidden=true},3600)}
 updateHint(){const [p,d]=closestOfficePlace(this.x,this.z);const near=d<.75;this.hint.textContent=near?this.txt('靠近：'+p.zh,'Near: '+p.en):this.txt('搖桿移動 · 拖曳視角 · 靠近互動','Joystick · drag to look · interact nearby');this.action.textContent=near?this.txt(p.id==='fabdoor'?'進無塵室':p.id==='display'?'查看收藏':p.id==='water'?'裝水':p.id==='tea'?'點飲料':p.id==='snacks'?'看看零食':p.id==='boss'?'敲門聊聊':p.id==='pantry'?'微波便當':p.id==='seat'||p.id==='break'?(this.resting?'起身':'趴桌休息'):p.id==='window'?'看窗外':'互動','Interact'):this.txt('互動','Interact');this.action.disabled=!near;this.deskSearch.hidden=!(near&&p.id==='seat');this.panel.dataset.location=near?p.id:''}
 interact(){if(this.menuOpen)return;const [p,d]=closestOfficePlace(this.x,this.z);if(d>=.75||this.actionKind)return;
  if(p.id==='tea'){this.heading=Math.atan2(-4.29-this.x,officePropZ(2.32)-this.z);this.yaw=this.heading;this.pitch=0;this.markDirty();this.openTea();return}
  if(p.id==='seat'||p.id==='break'){this.resting=!this.resting;
   this.restSeat=p.id;
   if(this.resting){this.yaw=p.id==='seat'?Math.PI:0;this.heading=this.yaw;this.pitch=0}this.speak(this.resting?this.txt('先閉一下眼睛…','A quick desk nap…'):this.txt('好啦，起床。','Time to get up.'));this.updateHint();this.dirty=true;}
  else if(p.id==='water'||p.id==='pantry'){this.actionKind=p.id;this.actionEnd=performance.now()+(p.id==='water'?1600:2600);this.yaw=p.id==='water'?Math.PI/2:Math.PI;this.speak(p.id==='water'?this.txt('裝水中…','Filling water…'):this.txt('微波便當中…','Heating lunch…'));this.dirty=true;}
  else if(p.id==='window'){this.heading=Math.PI;this.pitch=this.first?.65:0;this.dirty=true;this.nextBird=performance.now();this.speak(this.txt('看，一小群鳥飛過去了！','Look, birds!'))}
  else this.speak(this.txt(p.line,p.english));this.onInteract(p)
 }
 update(now){
  if(!this.active||document.hidden)return false;const dt=this.frame?Math.min(.05,(now-this.frame)/1000):0;this.frame=now;
  const turn=(Number(this.keys.has('e'))-Number(this.keys.has('q')))*dt*1.15;this.heading+=turn;
  const k=(...a)=>Number(a.some(x=>this.keys.has(x))),dx=k('d','arrowright')-k('a','arrowleft')+this.joy[0],dy=k('s','arrowdown')-k('w','arrowup')+this.joy[1];
  const forward=this.menuOpen?0:-dy,right=this.menuOpen?0:dx,len=Math.hypot(forward,right);let moved=false;
  if(len>.08){if(this.resting){this.resting=false;this.dirty=true;this.updateHint()}if(this.actionKind){this.actionKind='';if(this.drinkCup)this.drinkCup.visible=false;this.dirty=true}const mag=Math.min(1,len),vx=(Math.sin(this.heading)*forward-Math.cos(this.heading)*right)/len,vz=(Math.cos(this.heading)*forward+Math.sin(this.heading)*right)/len,speed=dt*1.55*mag;let ax=this.x,az=this.z;[this.x,this.z]=officeSlide(this.x,this.z,vx*speed,vz*speed,this.radius,(x,z)=>this.coworkers.every(c=>Math.hypot(x-c.x,z-c.z)>=this.radius+c.radius-.045));moved=Math.hypot(this.x-ax,this.z-az)>.0001;if(moved){this.yaw=Math.atan2(vx,vz);this.t+=dt*10;this.updateHint()}}
  const refs=this.avatar.userData.animRefs;if(refs){const a=moved?Math.sin(this.t)*.48:0;refs.leftLeg.rotation.x=a;refs.rightLeg.rotation.x=-a;refs.leftArm.rotation.x=-a*.65;refs.rightArm.rotation.x=a*.65}
  if(this.actionKind&&now>=this.actionEnd){const kind=this.actionKind;this.actionKind='';this.onPing?.(kind);this.speak(kind==='water'?this.txt('裝滿了，喝點水啦。','Water filled!'):kind==='tea'?this.txt('喝完了，今天的小確幸。','Tea finished. A little joy.'):this.txt('叮！便當熱好了。','Ding! Lunch is ready.'));if(this.drinkCup)this.drinkCup.visible=false;this.dirty=true}
  if(this.actionKind==='water'&&refs)refs.rightArm.rotation.x=-.75;
  if(this.actionKind==='tea'&&refs){refs.rightArm.rotation.x=-1.90;refs.head.rotation.x=.06;if(this.drinkCup)this.drinkCup.visible=true}
  if(this.birds){if(now>=this.nextBird){this.birdStart=now;this.nextBird=now+19000;this.birds.visible=true;this.dirty=true}if(this.birds.visible){const v=(now-this.birdStart)/4000;this.birds.position.x=-5.1+10.2*v;this.birds.children.forEach((o,i)=>{o.rotation.z=Math.sin(now*.006+i)*.25});this.dirty=true;if(v>=1)this.birds.visible=false}}
  // Park the hips on the actual seat top, bend knees and keep a separate walkable return point.
  const desk=this.restSeat==='seat',restX=desk?-1.54:-6.10,restZ=officePropZ(desk?.785:-2.10);
  const x=this.resting?restX:this.x,z=this.resting?restZ:this.z;
  const seatY=desk?.49:.463;
  const hip=(refs?.leftLeg.position.y??.389)*this.avatar.scale.y;
  const y=this.resting?seatY-hip+.065:this.floor+(moved?.014*Math.abs(Math.sin(this.t)):0);
  if(this.resting&&refs){
    refs.leftLeg.rotation.x=refs.rightLeg.rotation.x=-1.44;
    for(const l of [refs.leftLeg,refs.rightLeg])if(l.userData.knee)l.userData.knee.rotation.x=1.40;
    refs.leftArm.rotation.x=refs.rightArm.rotation.x=desk?-1.52:-.48;
    refs.head.rotation.x=desk?.12:0;
  }else if(refs){for(const l of [refs.leftLeg,refs.rightLeg])if(l.userData.knee)l.userData.knee.rotation.x=0;refs.head.rotation.x=0}
  this.avatar.rotation.order='YXZ';this.avatar.position.set(x,y,z);this.avatar.rotation.y=this.yaw;this.avatar.rotation.x=this.resting&&desk?.14:0;this.avatar.visible=!this.first;
  if(this.avatarShadow){this.avatarShadow.position.x=x;this.avatarShadow.position.z=z;this.avatarShadow.visible=!this.first&&!this.resting}
  const fx=Math.sin(this.heading),fz=Math.cos(this.heading),cam=this.camera;
  if(this.first){const eye=this.resting?1.13:this.eye;cam.position.set(x,eye,z);cam.lookAt(x+fx*5,eye+Math.sin(this.pitch)*5,z+fz*5)}
  else{
   // Prevent the camera itself crossing a wall or tall obstacle. Smooth only when there is safe room.
   let reach=2.45;const h=clamp(2.17+this.pitch*.32,1.45,2.56);
   if(!this.resting){for(let d=.18;d<=2.45;d+=.11){if(!officeWalkable(x-fx*d,z-fz*d,.09)){reach=Math.max(.24,d-.13);break}}}
   const cx=clamp(x-fx*reach,OFFICE_BOUNDS.left+.13,OFFICE_BOUNDS.right-.13),cz=clamp(z-fz*reach,OFFICE_BOUNDS.back+.13,OFFICE_BOUNDS.front-.13);
   cam.position.set(cx,h,cz);cam.lookAt(x+fx*.75,(this.resting?.98:.81)+this.pitch*.24,z+fz*.75)
  }
  const npcMoving=this.updateCoworkers(now,dt);this.updateLyrics(now);
  if(this.avatar.userData.authorSparkle&&!this.powerSaving?.()&&now-(this.lastAuthorFx||0)>115){this.lastAuthorFx=now;this.avatar.userData.effects?.forEach(f=>f(now/1000));this.dirty=true}
  if(now>=this.nextChat&&this.bubble.hidden){this.nextChat=now+16000+Math.random()*10000;const [p,d]=closestOfficePlace(this.x,this.z);if(d<1.15||Math.hypot(this.x+1.8,this.z-officePropZ(1.6))<2.2){const v=chatter[Math.floor(Math.random()*chatter.length)],nearby=this.coworkers.slice().sort((a,b)=>Math.hypot(this.x-a.x,this.z-a.z)-Math.hypot(this.x-b.x,this.z-b.z))[0];this.speak(nearby?.name?nearby.name+'：'+this.txt(v[0].split('：').at(-1),v[1].split(': ').at(-1)):this.txt(...v))}}
  const dirty=moved||npcMoving||this.wasMoving!==moved||!!turn||this.dirty;this.wasMoving=moved;this.dirty=false;return dirty
 }

 openTea(){
  if(this.menuOpen||this.actionKind)return;this.menuOpen=true;this.keys.clear();this.joy=[0,0];
  const panel=document.createElement('section');panel.className='bb-tea-menu';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','小名手作茶飲');
  panel.innerHTML='<h3>小名・手作茶飲</h3><p>下班前喝一杯，純休閒，不影響分數。</p><div></div><button type="button" class="tea-close">先不要</button>';
  const close=()=>{this.menuOpen=false;panel.remove();this.teaPanel=null;this.markDirty()};
  panel.querySelector('.tea-close').onclick=close;
  for(const [name,basePrice] of [['古早味紅茶',15],['珍珠奶茶',20],['水果茶',25]]){
   const price=this.teaPrice?.(basePrice)??basePrice;
   const btn=document.createElement('button');btn.type='button';btn.textContent=name+'　'+price+' 幣';btn.onclick=()=>{
    if(!this.menuOpen||this.actionKind)return;
    if(!this.onBuyTea?.(price)){this.speak('扭蛋幣不夠啦，或目前不能儲存。');return}
    close();this.actionKind='tea';this.actionEnd=performance.now()+2400;this.yaw=Math.PI;this.speak('小名：'+name+'好了！');this.dirty=true;
   };panel.querySelector('div').append(btn)
  }
  this.teaPanel=panel;this.panel.append(panel)
 }
 updateLyrics(now){
  if(now<(this.nextLyricCheck||0))return;this.nextLyricCheck=now+350;
  const nowPlaying=officeLyricAt(this.getLyricsTime?.(),this.isMuted?.());
  if(nowPlaying.key!==this.lastLyric){this.lastLyric=nowPlaying.key;this.lyricTitle.textContent='♫ '+nowPlaying.title;this.lyric.textContent=nowPlaying.line;this.lyric.classList.remove('roll');if(!matchMedia('(prefers-reduced-motion: reduce)').matches){void this.lyric.offsetWidth;this.lyric.classList.add('roll')}}
 }
 updateCoworkers(now,dt){
  let dirty=false;
  for(const c of this.coworkers){
   const refs=c.npc.userData.animRefs;
   if(now>=c.wait&&!c.path.length){const goal=c.waypoints[c.i++%c.waypoints.length];c.path=officeRoute([c.x,c.z],goal,c.radius);c.step=0;if(!c.path.length)c.wait=now+2500}
   let moving=false;
   if(c.path.length){
    const target=c.path[c.step],dx=target[0]-c.x,dz=target[1]-c.z,d=Math.hypot(dx,dz);
    if(d<.035){if(++c.step>=c.path.length){c.path=[];c.wait=now+4000+(c.i%3)*1700;c.interactUntil=now+2200;c.interaction=c.i%3}}
    else{
     const amount=Math.min(d,dt*.78);
     const [nx,nz]=officeSlide(c.x,c.z,dx/d*amount,dz/d*amount,c.radius,(x,z)=>Math.hypot(x-this.x,z-this.z)>=c.radius+this.radius-.025&&this.coworkers.every(o=>o===c||Math.hypot(x-o.x,z-o.z)>=c.radius+o.radius-.035));
     moving=Math.hypot(nx-c.x,nz-c.z)>.001;if(moving){c.x=nx;c.z=nz;c.npc.rotation.y=Math.atan2(dx,dz);c.walk+=dt*8;c.blocked=0}else{c.blocked=(c.blocked||0)+dt;if(c.blocked>2){c.path=[];c.wait=now+2000;c.blocked=0}}
    }
   }
   const a=moving?Math.sin(c.walk)*.35:0;
   if(refs){const acting=!moving&&now<(c.interactUntil||0);refs.leftLeg.rotation.x=a;refs.rightLeg.rotation.x=-a;refs.leftArm.rotation.x=-a*.62;refs.rightArm.rotation.x=acting?-.85+Math.sin(now*.006)*.18:a*.62;refs.head.rotation.y=acting?Math.sin(now*.003)*.18:0;dirty ||= acting||c.wasActing!==acting;c.wasActing=acting}
   c.npc.position.set(c.x,c.floor+(moving?.013*Math.abs(Math.sin(c.walk)):0),c.z);
   if(c.shadow){c.shadow.position.x=c.x;c.shadow.position.z=c.z;}
   dirty ||= moving||c.wasMoving!==moving;c.wasMoving=moving;
  }
  return dirty
 }
 destroy(){this.active=false;clearTimeout(this.dialogTimer);this.keys.clear();window.removeEventListener('keydown',this.keydown);window.removeEventListener('keyup',this.keyup);window.removeEventListener('blur',this.blur);document.removeEventListener('visibilitychange',this.blur);this.panel.remove();this.avatar.parent?.remove(this.avatar)}
}
