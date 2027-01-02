import {lyricsCueAt} from './lyric-timing.js';
import {openOfficeDialogue} from './office-dialogue.js';
import {tickOfficePA,stopOfficePA} from './office-pa.js';
// Shared dream-style navigation: joystick, drag look, WASD, proximity action.
import {OFFICE_BOUNDS,OFFICE_SOLIDS} from './office-life.js';
import {officePropZ,officeWallZ,TEA_WALL_SHIFT} from './office-layout.js';
const ACTOR_RADIUS=.27;
export const JUMP_SECONDS=.68;
export const jumpOffset=t=>{const p=Math.max(0,Math.min(1,t/JUMP_SECONDS));return .39*4*p*(1-p)};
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
const euvMiracleLyrics=["在城市還沉睡的凌晨", "有一盞黃燈永遠亮著", "穿過門禁 換上純白衣裳", "今天又有誰等待救援", "極紫外光 在真空中閃耀", "一束微光 背負多少期待", "晶圓緩緩轉動 像銀色舞台", "偏偏警報聲 又把夢驚醒來", "叮咚！機台叫了！", "叮咚！電話響了！", "誰說今天可以準時下班？", "（不是我說的！）", "啊！黃光之下的奇蹟", "讓每一道微光找到自己的軌跡", "就算世界突然亮起紅燈", "我們還有咖啡與勇氣！", "啊！黃光之下的奇蹟", "把不可能慢慢變成好消息", "等到妥善率回到天際", "拜託讓我準時下班去！", "反射鏡守著光的秘密", "真空腔藏著無數的謎", "交接報告還有三頁沒寫", "可是餐廳的甜點快沒了！", "先把 Action 排好再說", "誰去回覆長官的 Mail？", "一個眼神 多少默契", "這就是我們的職場魔法！", "不是每一次努力都有掌聲", "不是每一個夜晚都有星辰", "但並肩走過這道門的人", "會記得你 曾經多麼認真", "啊！黃光之下的奇蹟", "讓微小的光芒照亮了世界", "所有警報終於安靜下來", "我們一起迎接新的明天！", "啊！請把工牌輕輕摘下", "把工作的煩惱留在門外", "今天的英雄不必有披風", "成功下哨 就是最好的獎牌！", "沒有 Alarm 了嗎？", "沒有了！", "那還等什麼？", "走啊！刷餐！"];
const SONG_LYRICS={'after-shift-theme':{title:'留一盞燈給自己',lines:lyrics},'happy-clockout-theme':{title:'下哨啦！',lines:happyLyrics},'shift-theme':{title:'黃光值班大作戰',lines:originalLyrics},'euv-miracle-theme':{title:'黃光之下的奇蹟',lines:euvMiracleLyrics}};
export function officeLyricAt(info,muted=false,cues={}){
 if(!info)return {key:muted?'mute':'none',title:'主題曲輪播',line:muted?'音樂已靜音':'背景音樂輪播中'};
 const data=SONG_LYRICS[info.song];if(!data)return {key:'other',title:'主題曲輪播',line:'背景音樂輪播中'};
 const cue=lyricsCueAt(info.song,info.seconds,info.duration,data.lines,cues);
 return {key:cue.key,title:data.title+(cue.synced?'':'（近似）'),line:cue.line};
}
export const OFFICE_PLACES=[
 {id:'desk',x:-.6,z:.93,zh:'同事工位',en:'Coworker desk',line:'同事：有空喝水，沒空背鍋。',english:'Coworker: Stay hydrated, not blamed.'},
 {id:'display',x:-5.94,z:.08,zh:'我的收藏櫃',en:'My display shelf',line:'今天至少有一件事不會 Alarm。',english:'At least this collection has no alarms.'},
 {id:'pantry',x:2.72,z:-.82,zh:'茶水間',en:'Pantry',line:'咖啡機：請先確認杯子，不要把值班焦慮倒進去。',english:'Coffee machine: do not pour stress in.'},
 {id:'water',x:2.98,z:.35,zh:'飲水機',en:'Water dispenser',line:'咕嚕咕嚕。補水成功，AVL 沒有因此提高。',english:'Hydrated! No AVL changes.'},
 {id:'window',x:.40,z:-1.48,zh:'對外窗戶',en:'Window',line:'外面陽光正好，原來白天是真的存在。',english:'Sunlight! So daytime really does exist.'},
 {id:'seat',x:-.72,z:1.40,zh:'我的座位',en:'My seat',line:'先趴一下，醒來再說。',english:'A little desk nap.'},
 {id:'break',x:-6.04,z:-1.25,zh:'休息角落',en:'Break corner',line:'坐一下。只是休息，不會偷偷增加值班分數。',english:'Take a break. No score bonus.'},
 {id:'snacks',x:1.55,z:1.83,zh:'零食櫃',en:'Snack shelf',line:'這櫃的零食是給大家補血的，但不用真的扣 AVL。',english:'Snacks for everyone, just for fun.'},
 {id:'tea',x:-3.05,z:1.47+TEA_WALL_SHIFT,zh:'小名手搖飲',en:'Xiaoming Tea',line:'要喝什麼？甜度冰塊先免填，值班已經夠累。',english:'What would you like to drink?'},
 {id:'boss',x:5.50,z:-.10,zh:'主管辦公室',en:'Manager office',line:'主管：先把交班寫好，飲料慢慢喝。',english:'Manager: Finish the handover, then enjoy your tea.'},
 {id:'meeting',x:-1.75,z:2.32,zh:'會議室入口',en:'Meeting room',line:'準備進會議室。',english:'Enter the meeting room.'},
 {id:'fabdoor',x:.85,z:2.42,zh:'無塵室門口',en:'Fab entrance',line:'回去無塵室囉。',english:'Back to the fab.'}
].map(p=>({...p,z:p.id==='fabdoor'?officeWallZ(p.z):officePropZ(p.z)}));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function makeOfficeNavigation({bounds=OFFICE_BOUNDS,solids=OFFICE_SOLIDS,places=OFFICE_PLACES}={}){
function officeWalkable(x,z,r=ACTOR_RADIUS){
 const {left,right,back,front}=bounds;
 if(!Number.isFinite(x)||!Number.isFinite(z)||x<left+r||x>right-r||z<back+r||z>front-r)return false;
 return !solids.some(([a,b,c,d])=>{const dx=x-clamp(x,a,b),dz=z-clamp(z,c,d);return dx*dx+dz*dz<r*r-1e-8});
}
function closestOfficePlace(x,z){return places.map(p=>[p,Math.hypot(p.x-x,p.z-z)]).sort((a,b)=>a[1]-b[1])[0]}
function officeSegmentClear(a,b,r=ACTOR_RADIUS){
 const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.045));
 for(let i=0;i<=n;i++){const t=i/n;if(!officeWalkable(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,r))return false}return true;
}
function officeSlide(x,z,dx,dz,r=ACTOR_RADIUS,allowed=()=>true){
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.045));
 for(let i=0;i<n;i++){const a=dx/n,b=dz/n;if(officeWalkable(x+a,z+b,r)&&allowed(x+a,z+b)){x+=a;z+=b;continue}
   const moveX=()=>{if(officeWalkable(x+a,z,r)&&allowed(x+a,z))x+=a};
   const moveZ=()=>{if(officeWalkable(x,z+b,r)&&allowed(x,z+b))z+=b};
   if(Math.abs(a)>=Math.abs(b)){moveX();moveZ()}else{moveZ();moveX()}}return [x,z]
}
const STEP=.20;
function officeRoute(from,to,r=ACTOR_RADIUS){
 const pos=([x,z])=>[bounds.left+.15+x*STEP,bounds.back+.15+z*STEP],key=(x,z)=>x+':'+z;
 const maxX=Math.floor((bounds.right-bounds.left-.3)/STEP),maxZ=Math.floor((bounds.front-bounds.back-.3)/STEP);
 const nearest=(x,z)=>{
  const cx=Math.max(0,Math.min(maxX,Math.round((x-bounds.left-.15)/STEP))),cz=Math.max(0,Math.min(maxZ,Math.round((z-bounds.back-.15)/STEP)));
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
 return {walkable:officeWalkable,closest:closestOfficePlace,segment:officeSegmentClear,slide:officeSlide,route:officeRoute};
}
const defaultNavigation=makeOfficeNavigation();
export const officeWalkable=defaultNavigation.walkable,closestOfficePlace=defaultNavigation.closest,officeSegmentClear=defaultNavigation.segment,officeSlide=defaultNavigation.slide,officeRoute=defaultNavigation.route;
const chatter=[['阿黃：下班可以，交班不行。','A-Huang: Clock out? Finish handover first.'],['阿達：學長，這不是我弄壞的喔。','A-Da: I definitely did not break it.'],['阿翰：咖啡先喝完，鍋等一下再背。','A-Han: Coffee first, blame later.'],['路過同事：你也來逃避人生喔？','Colleague: Escaping reality too?']];
export class OfficeExplorer{
 constructor({T,scene,camera,canvas,avatar,onInteract,language,markDirty,onBoxes,onCatalogue,onExit,onPing,birds,coworkers=[],avatarShadow,getLyricsTime,isMuted,powerSaving,onBuyTea,teaPrice,drinkCup,props=null,onDeskSearch,layout=null,startAt=null,roomKind='office',titleText=null,onSeriesStep=null,seriesLabel=null,getLyricCues=null}){
  Object.assign(this,{T,scene,camera,canvas,avatar,onInteract,language,markDirty,onBoxes,onCatalogue,onExit,onPing,birds,coworkers,avatarShadow,getLyricsTime,isMuted,powerSaving,onBuyTea,teaPrice,drinkCup,props,onDeskSearch,roomKind,onSeriesStep,seriesLabel,getLyricCues});this.bounds=layout?.bounds||OFFICE_BOUNDS;this.nav=layout?makeOfficeNavigation(layout):defaultNavigation;this.x=startAt?.[0]??-.28;this.z=startAt?.[1]??officePropZ(1.22);this.heading=Math.PI;this.yaw=Math.PI;this.pitch=0;this.first=false;this.resting=false;this.actionEnd=0;this.actionKind='';this.keys=new Set();this.joy=[0,0];this.active=true;this.frame=0;this.t=0;this.dirty=true;this.radius=ACTOR_RADIUS;this.jumpT=JUMP_SECONDS;this.jumpHeight=0;this.lastLyric=-1;this.npcCheckAt=0;
  let box=new T.Box3().setFromObject(avatar);this.floor=.085-box.min.y;this.eye=.085+(box.max.y-box.min.y)*.79;this.radius=Math.min(.35,Math.max(ACTOR_RADIUS,(box.max.x-box.min.x)*.40));avatar.position.set(this.x,this.floor,this.z);scene.add(avatar);
  this.panel=document.createElement('div');this.panel.className='bb-office-hud';
  this.panel.innerHTML='<div class="bb-office-look"></div><div class="bb-office-cross"></div><header class="dream-header"><div class="dream-pill">☕ <span class="bb-office-title"></span></div><button type="button" class="bb-office-pov"></button></header><div class="dream-sub bb-office-tip"></div><div class="bb-office-lyrics" aria-label="主題曲歌詞跑馬燈"><span>♫ 留一盞燈給自己</span><div><b data-no-i18n></b></div></div><div class="bb-office-speech" role="status" hidden></div><div class="joy-base bb-office-joy"><div class="joy-knob"></div></div><div class="dream-right-actions bb-office-actions"><button class="dream-action-btn bb-office-act"></button><button class="dream-action-btn bb-office-search" hidden>翻抽屜</button><button type="button" class="dream-action-btn bb-office-jump"></button><button class="dream-action-btn bb-office-box"></button><button class="dream-action-btn bb-office-book"></button><button class="dream-action-btn bb-office-exit"></button></div>';
  canvas.parentNode.append(this.panel);this.hint=this.panel.querySelector('.bb-office-tip');this.action=this.panel.querySelector('.bb-office-act');this.deskSearch=this.panel.querySelector('.bb-office-search');this.deskSearch.onclick=()=>{if(this.menuOpen||this.actionKind)return;const p=this.nav.closest(this.x,this.z);if(p[0].id!=='seat'||p[1]>=.75)return;this.speak(this.onDeskSearch?.()||'抽屜空空的。')};this.pov=this.panel.querySelector('.bb-office-pov');this.bubble=this.panel.querySelector('.bb-office-speech');this.lyric=this.panel.querySelector('.bb-office-lyrics b');this.lyricTitle=this.panel.querySelector('.bb-office-lyrics>span');this.panel.querySelector('.bb-office-title').textContent=(titleText||this.txt('白光辦公室','White-light office'));this.jumpButton=this.panel.querySelector('.bb-office-jump');this.jumpButton.textContent=this.txt('跳躍','Jump');this.jumpButton.onclick=()=>this.jump();this.panel.querySelector('.bb-office-box').textContent=this.txt('📦 開盲盒','📦 Blind boxes');this.panel.querySelector('.bb-office-book').textContent=this.txt('📖 收藏圖鑑','📖 Collection');this.panel.querySelector('.bb-office-exit').textContent=this.txt('回無塵室','Back to fab');
  this.worldActions=document.createElement('div');this.worldActions.className='bb-office-world-actions';this.worldActions.hidden=true;this.worldActions.append(this.action,this.deskSearch);
  this.seriesSwitch=document.createElement('div');this.seriesSwitch.className='bb-office-series-switch';this.seriesSwitch.hidden=true;
  const prev=document.createElement('button'),next=document.createElement('button');prev.type=next.type='button';prev.textContent='‹';next.textContent='›';prev.setAttribute('aria-label','上一彈');next.setAttribute('aria-label','下一彈');this.seriesText=document.createElement('span');
  this.seriesSwitch.append(prev,this.seriesText,next);this.worldActions.append(this.seriesSwitch);this.panel.append(this.worldActions);
  const change=()=>{if(this.menuOpen||this.suspended||this.target?.p?.id!=='display')return;const result=this.onSeriesStep?.();this.seriesText.textContent=result||this.seriesLabel?.()||'';this.dirty=true;this.markDirty()};prev.onclick=next.onclick=change;
  this.propBar=document.createElement('div');this.propBar.className='bb-office-props';this.propBar.hidden=true;
  this.propBar.innerHTML='<small></small><button type="button" class="dream-action-btn prop-grab"></button><button type="button" class="dream-action-btn prop-use"></button><button type="button" class="dream-action-btn prop-throw"></button><button type="button" class="dream-action-btn prop-back"></button>';
  this.panel.append(this.propBar);this.propLabel=this.propBar.querySelector('small');this.grabButton=this.propBar.querySelector('.prop-grab');this.consumeButton=this.propBar.querySelector('.prop-use');this.throwButton=this.propBar.querySelector('.prop-throw');this.backButton=this.propBar.querySelector('.prop-back');
  this.grabButton.onclick=()=>this.grabProp();this.consumeButton.onclick=()=>this.consumeProp();this.throwButton.onclick=()=>this.throwProp();this.backButton.onclick=()=>{if(this.actionKind)return;if(this.props?.putBack()){this.updatePropBar();this.dirty=true;this.markDirty()}};
  this.throwButton.textContent=this.txt('丟出去','Throw');this.backButton.textContent=this.txt('放回去','Put back');
  this.pa=document.createElement('aside');this.pa.className='bb-office-pa';this.pa.hidden=true;this.pa.setAttribute('role','status');this.panel.append(this.pa);
  if(roomKind==='meeting'){this.panel.querySelector('.bb-office-box').hidden=true;this.panel.querySelector('.bb-office-book').hidden=true;this.panel.querySelector('.bb-office-exit').hidden=true;this.panel.classList.add('meeting-room-hud')}
  this.panel.querySelector('.bb-office-box').onclick=onBoxes;this.panel.querySelector('.bb-office-book').onclick=onCatalogue;this.panel.querySelector('.bb-office-exit').onclick=onExit;this.action.onclick=()=>this.interact();this.pov.onclick=()=>this.toggle();
  if(avatar.userData.displayTitle)this.setPlayerTitle(avatar.userData.displayTitle,avatar.userData.authorTitle);
  const pad=this.panel.querySelector('.bb-office-joy'),knob=pad.firstElementChild,look=this.panel.querySelector('.bb-office-look');let jp=null,lp=null;
  const joy=e=>{const r=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,d=Math.max(r.width*.32,Math.hypot(x,y));this.joy=[x/d,y/d];knob.style.transform='translate('+this.joy[0]*r.width*.30+'px,'+this.joy[1]*r.height*.30+'px)';this.dirty=true};
  pad.onpointerdown=e=>{if(jp!==null)return;e.preventDefault();jp=e.pointerId;pad.setPointerCapture(jp);joy(e)};pad.onpointermove=e=>{if(jp===e.pointerId){e.preventDefault();joy(e)}};const stop=e=>{if(jp===e.pointerId){jp=null;this.joy=[0,0];knob.style.transform='translate(0,0)'}};pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=stop;
  look.onpointerdown=e=>{if(lp)return;lp={id:e.pointerId,x:e.clientX,y:e.clientY};look.setPointerCapture(e.pointerId)};look.onpointermove=e=>{if(!lp||lp.id!==e.pointerId)return;this.heading+=(e.clientX-lp.x)*.0045;this.pitch=clamp(this.pitch-(e.clientY-lp.y)*.0038,-.8,.85);lp={id:e.pointerId,x:e.clientX,y:e.clientY};this.dirty=true};look.onpointerup=look.onpointercancel=look.onlostpointercapture=()=>lp=null;
  this.keydown=e=>{if(!this.active||this.menuOpen||this.suspended)return;let k=e.key.toLowerCase();if(k==='v'&&!e.repeat){this.toggle();return}if(k==='f'&&!e.repeat&&this.props){e.preventDefault();this.props.held?this.throwProp():this.grabProp();return}if(k==='g'&&!e.repeat&&this.props){e.preventDefault();this.consumeProp();return}if(['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d','q','e'].includes(k)){e.preventDefault();this.keys.add(k)}else if(k===' '&&!e.repeat&&e.target.tagName!=='BUTTON'){e.preventDefault();this.jump()}else if(k==='enter'&&!e.repeat&&e.target.tagName!=='BUTTON'){e.preventDefault();this.interact()}};
  this.keyup=e=>this.keys.delete(e.key.toLowerCase());this.blur=()=>{this.keys.clear();this.joy=[0,0];this.frame=0;knob.style.transform='translate(0,0)'};window.addEventListener('keydown',this.keydown);window.addEventListener('keyup',this.keyup);window.addEventListener('blur',this.blur);document.addEventListener('visibilitychange',this.blur);
  for(const [i,c] of this.coworkers.entries()){c.x=c.npc.position.x;c.z=c.npc.position.z;c.i=0;c.radius=c.radius||.27;c.wait=performance.now()+600+i*2200;c.path=[];c.step=0;c.walk=0}this.dialogTimer=0;this.nextChat=performance.now()+10000;this.nextBird=performance.now()+6000;this.updateHint();this.updatePOV();this.markDirty()
 }
 setPlayerTitle(text,author=false){
  if(!text){this.playerTitleLabel?.remove();this.playerTitleLabel=null;return}
  if(!this.playerTitleLabel){this.playerTitleLabel=document.createElement('span');this.panel.append(this.playerTitleLabel)}
  this.playerTitleLabel.className='office-player-title'+(author?' author-title':'');this.playerTitleLabel.textContent=text;this.dirty=true;this.markDirty();
 }
 txt(zh,en){return this.language()?en:zh}
 updatePOV(){this.pov.textContent=this.first?this.txt('第三人稱','Third person'):this.txt('第一人稱','First person');this.pov.setAttribute('aria-pressed',String(this.first));this.panel.classList.toggle('first',this.first)}
 toggle(){this.first=!this.first;this.camera.fov=this.first?64:77;this.camera.updateProjectionMatrix();this.cameraSnap=true;this.cameraReach=null;this.updatePOV();this.dirty=true;this.markDirty()}
 speak(line){this.bubble.textContent=line;this.bubble.hidden=false;clearTimeout(this.dialogTimer);this.dialogTimer=setTimeout(()=>{this.bubble.hidden=true},3600)}
 proximity(){
  const [p,d]=this.nav.closest(this.x,this.z);let nearest=null,best=Infinity;
  for(const c of this.coworkers){const q=Math.hypot(this.x-c.x,this.z-c.z);if(q<best){nearest=c;best=q}}
  if(nearest&&best<.88&&(d>=.75||best<d-.04))return {p:{id:'npc',zh:nearest.name||'同事',en:nearest.name||'Coworker',x:nearest.x,z:nearest.z},d:best,npc:nearest};
  return {p,d,npc:null}
 }
 updateHint(){
  const target=this.proximity(),{p,d}=target,near=d<(target.npc?.88:.75);this.target=near?target:null;
  const hint=near?this.txt('靠近：'+p.zh,'Near: '+p.en):this.txt('搖桿移動 · 拖曳視角 · 靠近互動','Joystick · drag to look · interact nearby');if(this.hint.textContent!==hint)this.hint.textContent=hint;
  const text=near?this.txt(p.id==='npc'?'聊天':p.id==='meeting'?'進會議室':p.id==='meeting-task'?'開始會議':p.id==='meeting-return'?'回辦公室':p.id==='meeting-board'?'看白板':p.id==='fabdoor'?'進無塵室':p.id==='display'?'查看收藏':p.id==='water'?'裝水':p.id==='tea'?'點飲料':p.id==='snacks'?'看看零食':p.id==='boss'?'敲門聊聊':p.id==='pantry'?'微波便當':p.id==='seat'||p.id==='break'?(this.resting?'起身':'趴桌休息'):p.id==='window'?'看窗外':'互動',p.id==='npc'?'Chat':'Interact'):this.txt('互動','Interact');
  if(this.action.textContent!==text)this.action.textContent=text;
  this.action.disabled=!near;this.worldActions.hidden=!near||this.menuOpen||this.suspended;
  this.deskSearch.hidden=!(near&&p.id==='seat');this.seriesSwitch.hidden=!(near&&p.id==='display'&&this.onSeriesStep);
  if(!this.seriesSwitch.hidden){const value=this.seriesLabel?.()||'';if(this.seriesText.textContent!==value)this.seriesText.textContent=value}
  this.panel.dataset.location=near?p.id:'';
 }
 cameraClear(x,z,height){
  const b=this.bounds,r=.10;if(x<b.left+r||x>b.right-r||z<b.back+r||z>b.front-r)return false;
  if(this.roomKind==='meeting')return true; // the boardroom has no tall interior partitions
  return !OFFICE_SOLIDS.some(([a,c,l,h])=>{
   const partition=a===4.20&&c===4.40;const tallShelf=a===-6.81&&c===-6.34&&height<2.10;
   const lowCabinet=height<1.58&&(a===-.70||a===6.65);
   if(!partition&&!tallShelf&&!lowCabinet)return false;const dx=x-clamp(x,a,c),dz=z-clamp(z,l,h);return dx*dx+dz*dz<r*r;
  });
 }
 anchorFor(target){
  const {p,npc}=target;if(npc)return [npc.npc.position.x,npc.npc.position.y+1.35,npc.npc.position.z];
  if(this.roomKind==='meeting'){
   const targets={'meeting-return':[0,2.12,3.66],'meeting-task':[0,1.28,1.20],'meeting-board':[2.73,1.95,-3.63],'meeting-window':[-4.20,1.72,-.75],'meeting-supply':[3.56,1.25,-2.95]};return targets[p.id]||[p.x,1.25,p.z];
  }
  const targets={display:[-6.52,1.45,.85],tea:[-4.29,1.30,officePropZ(2.32)+TEA_WALL_SHIFT],water:[3.65,1.18,officePropZ(.58)],seat:[-1.54,1.0,officePropZ(.785)],desk:[-1.65,1.15,officePropZ(.10)],pantry:[2.95,1.23,officePropZ(-2.05)],window:[.40,1.75,officeWallZ(-2.80)],break:[-6.10,.95,officePropZ(-2.10)],snacks:[1.80,1.12,officePropZ(2.60)],boss:[5.82,1.15,officePropZ(-1.52)],fabdoor:[.85,1.67,officeWallZ(2.84)-.08],meeting:[-1.75,1.66,officeWallZ(2.84)-.08]};
  return targets[p.id]||[p.x,1.25,p.z];
 }
 updateWorldActions(){
  if(!this.target||this.menuOpen||this.suspended){this.worldActions.hidden=true;return}
  const xyz=this.anchorFor(this.target),v=this._worldVector||=new this.T.Vector3();v.set(...xyz);v.project(this.camera);
  // When the item is outside the viewport, keep a small edge hint rather than
  // creating an unreachable invisible touch target, and restore model alignment as you turn.
  const visible=v.z>=-1&&v.z<=1&&Math.abs(v.x)<=1.05&&Math.abs(v.y)<=1.05;
  this.worldActions.classList.toggle('edge',!visible);const margin=Math.min(47,((this.seriesSwitch.hidden?64:110)/Math.max(1,this.canvas.clientWidth))*100);const x=visible?clamp((v.x+1)*50,margin,100-margin):(v.x<0?margin:100-margin),y=visible?clamp((1-v.y)*50,27,78):56;
  this.worldActions.hidden=false;this.worldActions.style.left=x+'%';this.worldActions.style.top=y+'%';
 }
 startDialogue(c){
  if(this.menuOpen||this.suspended||!c)return;this.menuOpen=true;this.dialogueNpc=c;this.keys.clear();this.joy=[0,0];this.worldActions.hidden=true;stopOfficePA();
  this.dialogueDispose=openOfficeDialogue({parent:this.panel,npcId:c.id,npcName:c.name,language:this.language,onSpeak:()=>{this.dialogueUntil=performance.now()+1600;this.dirty=true;this.markDirty()},onClose:()=>{this.dialogueDispose=null;this.dialogueNpc=null;this.menuOpen=false;this.updateHint();this.markDirty()}});
  this.dirty=true;this.markDirty();
 }
 updatePropBar(){
  if(!this.props||!this.propBar)return;const h=this.props.held?.r,near=this.props.nearby(this.x,this.z),blocked=this.menuOpen||this.suspended||!!this.actionKind||this.jumpT<JUMP_SECONDS;
  const key=[!!blocked,h?.name,h?.kind,near?.name,h?.transient].join('|');if(key===this.propBarKey)return;this.propBarKey=key;this.propBar.hidden=!!blocked||(!h&&!near);if(this.propBar.hidden)return;
  this.propLabel.textContent=h?this.txt('拿著：'+h.name,'Holding '+h.en):this.txt('附近：'+near.name,'Nearby '+near.en);
  this.grabButton.hidden=!!h;this.grabButton.textContent=this.txt('拿起來','Pick up');
  this.consumeButton.hidden=!h||h.kind==='plant';this.consumeButton.textContent=h?.kind==='drink'?this.txt('喝掉','Drink'):this.txt('吃掉','Eat');
  this.throwButton.hidden=!h;this.backButton.hidden=!h||h.transient===true;
 }
 grabProp(){if(!this.props||this.menuOpen||this.actionKind||this.jumpT<JUMP_SECONDS)return false;const r=this.props.nearby(this.x,this.z);if(!r||!this.props.grab(r))return false;this.resting=false;this.speak(this.txt('拿起 '+r.name+'。','Picked up '+r.en+'.'));this.updatePropBar();this.dirty=true;this.markDirty();return true}
 consumeProp(){const r=this.props?.held?.r;if(!r||r.kind==='plant'||this.menuOpen||this.actionKind||this.jumpT<JUMP_SECONDS)return false;this.resting=false;this.actionKind=r.kind==='drink'?'tea':'snack';this.actionStart=performance.now();this.actionEnd=this.actionStart+(r.kind==='drink'?3600:2700);this.speak(this.txt(r.kind==='drink'?'吸一口，補充靈魂。':'喀滋喀滋，先吃再說。',r.kind==='drink'?'Take a sip.':'Crunch, crunch!'));this.updatePropBar();this.dirty=true;this.markDirty();return true}
 throwProp(){if(!this.props?.held||this.menuOpen||this.actionKind||this.jumpT<JUMP_SECONDS)return false;
  const r=this.props.held.r;if(!this.props.toss({x:this.x,z:this.z,y:this.floor+.86,heading:this.heading,nav:this.nav}))return false;
  this.resting=false;this.yaw=this.heading;this.throwGestureUntil=performance.now()+360;this.onPing?.('throw');this.speak(this.txt('咻！'+r.name+'起飛！','Whoosh! '+r.en+' goes flying!'));this.updatePropBar();this.dirty=true;this.markDirty();return true;
 }
 reactToSmash(r,x,z,achievement=false){
  let who=null,d=Infinity;for(const c of this.coworkers){const q=Math.hypot(c.x-x,c.z-z);if(q<d){d=q;who=c}}
  const now=performance.now();for(const c of this.coworkers){if(c!==who&&Math.hypot(c.x-x,c.z-z)>3.1)continue;c.reactionUntil=now+1400;c.reactionAt=[x,z];c.wait=Math.max(c.wait,now+1600)}
  const zh=r.kind==='plant'?'欸！盆栽也有妥善率好嗎！':r.kind==='drink'?'欸！那杯可以喝的耶！':'連零食都不放過喔？壓力太大嗎？';
  this.speak((achievement?this.txt('成就解鎖：壓力太大嗎？｜','Achievement: Too much stress? | '):'')+(who?.name||this.txt('同事','Coworker'))+'：'+this.txt(zh,'Hey! Too much stress?'));this.dirty=true;this.markDirty();
 }
 jump(){if(!this.active||this.suspended||this.menuOpen||this.actionKind||this.jumpT<JUMP_SECONDS)return false;
  this.resting=false;this.jumpT=0;this.jumpHeight=0;this.dirty=true;this.markDirty();return true}
 interact(){if(this.menuOpen||this.jumpT<JUMP_SECONDS)return;const target=this.proximity(),{p,d,npc}=target;if(d>=(npc?.88:.75)||this.actionKind)return;if(npc){this.startDialogue(npc);return;}
  if(p.id==='tea'){this.heading=Math.atan2(-4.29-this.x,(officePropZ(2.32)+TEA_WALL_SHIFT)-this.z);this.yaw=this.heading;this.pitch=0;this.markDirty();this.openTea();return}
  if(p.id==='seat'||p.id==='break'){this.resting=!this.resting;
   this.restSeat=p.id;
   if(this.resting){this.yaw=p.id==='seat'?Math.PI:0;this.heading=this.yaw;this.pitch=0}this.speak(this.resting?this.txt('先閉一下眼睛…','A quick desk nap…'):this.txt('好啦，起床。','Time to get up.'));this.updateHint();this.dirty=true;}
  else if(p.id==='water'||p.id==='pantry'){this.actionKind=p.id;this.actionEnd=performance.now()+(p.id==='water'?1600:2600);this.yaw=p.id==='water'?Math.PI/2:Math.PI;this.speak(p.id==='water'?this.txt('裝水中…','Filling water…'):this.txt('微波便當中…','Heating lunch…'));this.dirty=true;}
  else if(p.id==='window'){this.heading=Math.PI;this.pitch=this.first?.65:0;this.dirty=true;this.nextBird=performance.now();this.speak(this.txt('看，一小群鳥飛過去了！','Look, birds!'))}
  else this.speak(this.txt(p.line,p.english));this.onInteract(p)
 }
 update(now){
  if(!this.active||this.suspended||document.hidden)return false;const dt=this.frame?Math.min(.05,(now-this.frame)/1000):0;this.frame=now;
  const turn=(Number(this.keys.has('e'))-Number(this.keys.has('q')))*dt*1.15;this.heading+=turn;
  const k=(...a)=>Number(a.some(x=>this.keys.has(x))),dx=k('d','arrowright')-k('a','arrowleft')+this.joy[0],dy=k('s','arrowdown')-k('w','arrowup')+this.joy[1];
  const forward=this.menuOpen?0:-dy,right=this.menuOpen?0:dx,len=Math.hypot(forward,right);let moved=false;
  if(len>.08){if(this.resting){this.resting=false;this.dirty=true;this.updateHint()}if(this.actionKind&&!['tea','snack'].includes(this.actionKind)){this.actionKind='';if(this.drinkCup)this.drinkCup.visible=false;this.dirty=true}const mag=Math.min(1,len),vx=(Math.sin(this.heading)*forward-Math.cos(this.heading)*right)/len,vz=(Math.cos(this.heading)*forward+Math.sin(this.heading)*right)/len,speed=dt*1.55*mag;let ax=this.x,az=this.z;[this.x,this.z]=this.nav.slide(this.x,this.z,vx*speed,vz*speed,this.radius);moved=Math.hypot(this.x-ax,this.z-az)>.0001;if(moved){this.yaw=Math.atan2(vx,vz);this.t+=dt*10;this.updateHint()}}
  const jumping=this.jumpT<JUMP_SECONDS;if(jumping){this.jumpT=Math.min(JUMP_SECONDS,this.jumpT+dt);this.jumpHeight=jumpOffset(this.jumpT);this.dirty=true;}
  const refs=this.avatar.userData.animRefs;if(refs){const a=moved?Math.sin(this.t)*.48:0;refs.leftLeg.rotation.x=a;refs.rightLeg.rotation.x=-a;refs.leftArm.rotation.x=-a*.65;refs.rightArm.rotation.x=a*.65}
  if(this.actionKind&&now>=this.actionEnd){const kind=this.actionKind;this.actionKind='';if(kind==='tea'||kind==='snack'){this.props?.consume();this.teaHappyUntil=now+1250;}this.onPing?.(kind);this.speak(kind==='water'?this.txt('裝滿了，喝點水啦。','Water filled!'):kind==='tea'||kind==='snack'?this.txt('✦ 活過來了！今天的小確幸 ✦','✦ I’m alive again! A little joy. ✦'):this.txt('叮！便當熱好了。','Ding! Lunch is ready.'));if(this.drinkCup)this.drinkCup.visible=false;this.dirty=true}
  if(this.actionKind==='water'&&refs)refs.rightArm.rotation.x=-.75;
  
  if(this.birds){if(now>=this.nextBird){this.birdStart=now;this.nextBird=now+19000;this.birds.visible=true;this.dirty=true}if(this.birds.visible){const v=(now-this.birdStart)/4000;this.birds.position.x=-5.1+10.2*v;this.birds.children.forEach((o,i)=>{o.rotation.z=Math.sin(now*.006+i)*.25});this.dirty=true;if(v>=1)this.birds.visible=false}}
  // Park the hips on the actual seat top, bend knees and keep a separate walkable return point.
  const desk=this.restSeat==='seat',restX=desk?-1.54:-6.10,restZ=officePropZ(desk?.785:-2.10);
  const x=this.resting?restX:this.x,z=this.resting?restZ:this.z;
  const seatY=desk?.49:.463;
  const hip=(refs?.leftLeg.position.y??.389)*this.avatar.scale.y;
  const happy=Math.max(0,Math.min(1,((this.teaHappyUntil||0)-now)/1250));if(happy)this.dirty=true;const y=this.resting?seatY-hip+.065:this.floor+this.jumpHeight+(moved&&!jumping?.014*Math.abs(Math.sin(this.t)):0)+(happy&&!moved?.065*Math.sin(happy*Math.PI*2)**2:0);
  if(this.resting&&refs){
    refs.leftLeg.rotation.x=refs.rightLeg.rotation.x=-1.44;
    for(const l of [refs.leftLeg,refs.rightLeg])if(l.userData.knee)l.userData.knee.rotation.x=1.40;
    refs.leftArm.rotation.x=refs.rightArm.rotation.x=desk?-1.52:-.48;
    refs.head.rotation.x=desk?.12:0;
  }else if(refs){for(const l of [refs.leftLeg,refs.rightLeg])if(l.userData.knee)l.userData.knee.rotation.x=0;refs.head.rotation.x=0}
  let sip=0;const eating=['tea','snack'].includes(this.actionKind);
  if(eating&&refs){const t=clamp((now-this.actionStart)/Math.max(1,this.actionEnd-this.actionStart),0,1),ramp=Math.max(0,Math.min(1,t*6,(1-t)*8));sip=this.actionKind==='snack'?ramp*(.65+.35*Math.sin(t*Math.PI*10)**2):ramp;
   refs.rightArm.rotation.x=-.45-1.38*sip;refs.head.rotation.x=this.actionKind==='snack'?Math.sin(t*Math.PI*9)*.08*ramp:.08*sip;this.dirty=true;
  }else if(this.props?.held&&refs){refs.rightArm.rotation.x=-.60;refs.head.rotation.z=0;}
  else if(happy&&refs&&!moved&&!this.resting){refs.leftArm.rotation.x=refs.rightArm.rotation.x=-.75*Math.sin(happy*Math.PI);refs.head.rotation.z=.10*Math.sin(happy*Math.PI*4);this.dirty=true}
  else if(refs)refs.head.rotation.z=0;
  if(now<(this.throwGestureUntil||0)&&refs){const t=1-(this.throwGestureUntil-now)/360;refs.rightArm.rotation.x=-1.5*Math.sin(t*Math.PI);this.dirty=true;}
  if(jumping&&refs){const bend=Math.sin(Math.PI*this.jumpT/JUMP_SECONDS);refs.leftLeg.rotation.x=-.35*bend;refs.rightLeg.rotation.x=-.35*bend;refs.leftArm.rotation.x=-.65*bend;refs.rightArm.rotation.x=-.65*bend;for(const l of [refs.leftLeg,refs.rightLeg])if(l.userData.knee)l.userData.knee.rotation.x=.65*bend;}
  this.avatar.rotation.order='YXZ';this.avatar.position.set(x,y,z);this.avatar.rotation.y=this.yaw;this.avatar.rotation.x=this.resting&&desk?.14:0;this.avatar.visible=!this.first&&!this.dialogueNpc;
  if(this.avatarShadow){this.avatarShadow.position.x=x;this.avatarShadow.position.z=z;this.avatarShadow.visible=!this.first&&!this.resting;this.avatarShadow.scale.setScalar(1-this.jumpHeight*.65)}
  const fx=Math.sin(this.heading),fz=Math.cos(this.heading),cam=this.camera;
  if(this.dialogueNpc){
   // RPG conversational close-up: temporarily hide the player's foreground body,
   // frame the speaking NPC and retain the player's actual position/collision.
   const c=this.dialogueNpc,T=this.T,dx=x-c.x,dz=z-c.z,n=Math.max(.001,Math.hypot(dx,dz)),ux=dx/n,uz=dz/n;
   let distance=1.9,cx=c.x+ux*distance-uz*.20,cz=c.z+uz*distance+ux*.20;
   while(distance>.45&&!this.cameraClear(cx,cz,1.65)){distance-=.15;cx=c.x+ux*distance-uz*.17;cz=c.z+uz*distance+ux*.17}
   cx=clamp(cx,this.bounds.left+.12,this.bounds.right-.12);cz=clamp(cz,this.bounds.back+.12,this.bounds.front-.12);
   const targetPos=this._chatCamPos||=new T.Vector3(),target=this._chatTarget||=new T.Vector3(),q=this._chatQuat||=new T.Quaternion(),mat=this._chatMat||=new T.Matrix4();
   targetPos.set(cx,1.58,cz);target.set(c.x,c.npc.position.y+.77,c.z);
   const amount=1-Math.exp(-Math.max(.016,dt)*10);cam.position.lerp(targetPos,amount);mat.lookAt(cam.position,target,cam.up);q.setFromRotationMatrix(mat);cam.quaternion.slerp(q,amount);this.dirty=true;
  }else if(this.first){const eye=this.resting?1.13:this.eye+this.jumpHeight;cam.position.set(x,eye,z);cam.lookAt(x+fx*5,eye+Math.sin(this.pitch)*5,z+fz*5)}
  else{
   // Prevent the camera itself crossing a wall or tall obstacle. Smooth only when there is safe room.
   let safeReach=2.45;const h=clamp(2.17+this.pitch*.32+this.jumpHeight*.35,1.45,2.70);
   if(!this.resting){
    // Continuous binary search at the first obstruction prevents .11m step jumps.
    for(let d=.15;d<=2.45;d+=.10)if(!this.cameraClear(x-fx*d,z-fz*d,h)){
     let lo=Math.max(.04,d-.10),hi=d;for(let j=0;j<6;j++){const q=(lo+hi)/2;if(this.cameraClear(x-fx*q,z-fz*q,h))lo=q;else hi=q}
     safeReach=Math.max(.06,lo-.055);break
    }
   }
   // Never ease through a wall. Shorten only as required, expand with damping.
   const prev=this.cameraReach??safeReach;
   this.cameraReach=this.cameraSnap?safeReach:Math.min(safeReach,prev+(safeReach-prev)*(1-Math.exp(-dt*5)));
   const reach=Math.max(.06,this.cameraReach);if(Math.abs(reach-prev)>.002)this.dirty=true;this.cameraSnap=false;
   const cx=clamp(x-fx*reach,this.bounds.left+.13,this.bounds.right-.13),cz=clamp(z-fz*reach,this.bounds.back+.13,this.bounds.front-.13);
   cam.position.set(cx,h,cz);cam.lookAt(x+fx*.75,(this.resting?.98:.81)+this.pitch*.24+this.jumpHeight*.60,z+fz*.75)
  }
  if(this.props){this.props.pose(this.first,cam,sip);if(this.props.update(dt))this.dirty=true;this.updatePropBar();}
  if(this.playerTitleLabel){const v=new this.T.Vector3(x,y+1.40,z);v.project(cam);const show=!this.first&&v.z>-1&&v.z<1;this.playerTitleLabel.hidden=!show;if(show){this.playerTitleLabel.style.left=((v.x+1)*50)+'%';this.playerTitleLabel.style.top=((1-v.y)*50)+'%';}}
  const npcMoving=this.updateCoworkers(now,dt);this.updateLyrics(now);
  if(now>=(this.targetCheckAt||0)){this.targetCheckAt=now+180;this.updateHint()}
  this.updateWorldActions();
  tickOfficePA(now,{blocked:!!this.menuOpen||this.suspended,muted:this.isMuted?.(),powerSaving:this.powerSaving?.(),en:this.language(),onChime:()=>this.onPing?.('pa'),onDisplay:text=>{this.pa.textContent='廠區廣播 · '+text;this.pa.hidden=false;clearTimeout(this.paTimer);this.paTimer=setTimeout(()=>{this.pa.hidden=true},8000)}});

  if(this.avatar.userData.authorSparkle&&!this.powerSaving?.()&&now-(this.lastAuthorFx||0)>115){this.lastAuthorFx=now;this.avatar.userData.effects?.forEach(f=>f(now/1000));this.dirty=true}
  if(!this.menuOpen&&now>=this.nextChat&&this.bubble.hidden){this.nextChat=now+16000+Math.random()*10000;const [p,d]=this.nav.closest(this.x,this.z);if(d<1.15||Math.hypot(this.x+1.8,this.z-officePropZ(1.6))<2.2){const v=chatter[Math.floor(Math.random()*chatter.length)],nearby=this.coworkers.slice().sort((a,b)=>Math.hypot(this.x-a.x,this.z-a.z)-Math.hypot(this.x-b.x,this.z-b.z))[0];this.speak(nearby?.name?nearby.name+'：'+this.txt(v[0].split('：').at(-1),v[1].split(': ').at(-1)):this.txt(...v))}}
  const dirty=moved||npcMoving||this.wasMoving!==moved||!!turn||this.dirty;this.wasMoving=moved;this.dirty=false;return dirty
 }

 openTea(){
  if(this.menuOpen||this.actionKind)return;if(this.props?.held){this.speak(this.txt('手上還有東西啦！','Your hands are full!'));return}this.menuOpen=true;this.keys.clear();this.joy=[0,0];
  const panel=document.createElement('section');panel.className='bb-tea-menu';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','小名手作茶飲');
  panel.innerHTML='<h3>小名・手作茶飲</h3><p>下班前喝一杯，純休閒，不影響分數。</p><div></div><button type="button" class="tea-close">先不要</button>';
  const close=()=>{this.menuOpen=false;panel.remove();this.teaPanel=null;this.markDirty()};
  panel.querySelector('.tea-close').onclick=close;
  for(const [name,basePrice] of [['古早味紅茶',15],['珍珠奶茶',20],['水果茶',25]]){
   const price=this.teaPrice?.(basePrice)??basePrice;
   const btn=document.createElement('button');btn.type='button';btn.textContent=name+'　'+price+' 幣';btn.onclick=()=>{
    if(!this.menuOpen||this.actionKind)return;
    if(!this.onBuyTea?.(price)){this.speak('扭蛋幣不夠啦，或目前不能儲存。');return}
    close();this.resting=false;if(this.props?.buy(this.drinkCup,name)){this.speak('小名：'+name+'好了！要喝還是丟？');this.updatePropBar()}this.dirty=true;this.markDirty();
   };panel.querySelector('div').append(btn)
  }
  this.teaPanel=panel;this.panel.append(panel)
 }
 updateLyrics(now){
  if(now<(this.nextLyricCheck||0))return;this.nextLyricCheck=now+350;
  const nowPlaying=officeLyricAt(this.getLyricsTime?.(),this.isMuted?.(),this.getLyricCues?.()||{});
  if(nowPlaying.key!==this.lastLyric){this.lastLyric=nowPlaying.key;this.lyricTitle.textContent='♫ '+nowPlaying.title;this.lyric.textContent=nowPlaying.line;this.lyric.classList.remove('roll');if(!matchMedia('(prefers-reduced-motion: reduce)').matches){void this.lyric.offsetWidth;this.lyric.classList.add('roll')}}
 }
 updateCoworkers(now,dt){
  let dirty=false;
  for(const c of this.coworkers){
   const refs=c.npc.userData.animRefs;
   if(c===this.dialogueNpc){
    const desired=Math.atan2(this.x-c.x,this.z-c.z),a=Math.atan2(Math.sin(desired-c.npc.rotation.y),Math.cos(desired-c.npc.rotation.y));
    if(!c.seated)c.npc.rotation.y+=a*Math.min(1,dt*11);
    if(refs){refs.head.rotation.y=c.seated?clamp(a,-.9,.9):0;refs.head.rotation.x=now<(this.dialogueUntil||0)?Math.sin(now*.012)*.12:0;if(!c.seated){refs.leftLeg.rotation.x=refs.rightLeg.rotation.x=0;refs.leftArm.rotation.x=0;refs.rightArm.rotation.x=now<(this.dialogueUntil||0)?-.18+Math.sin(now*.009)*.08:0}}
    dirty=true;continue;
   }
   if(now<(c.reactionUntil||0)&&!c.seatMotion){
    const a=c.reactionAt||[c.x,c.z],q=Math.atan2(a[0]-c.x,a[1]-c.z),delta=Math.atan2(Math.sin(q-c.npc.rotation.y),Math.cos(q-c.npc.rotation.y));
    if(!c.seated)c.npc.rotation.y+=delta*Math.min(1,dt*9);
    if(refs){refs.head.rotation.y=c.seated?clamp(delta,-.8,.8):0;refs.head.rotation.x=-.14;refs.leftArm.rotation.x=refs.rightArm.rotation.x=-1.4;refs.leftArm.rotation.z=-.45;refs.rightArm.rotation.z=.45;}
    if(!c.seated)c.npc.position.y=c.floor+.06*Math.sin((c.reactionUntil-now)*.012)**2;c.reacted=true;dirty=true;continue;
   }
   if(c.reacted){c.reacted=false;if(refs){refs.leftArm.rotation.z=-.27;refs.rightArm.rotation.z=.27;refs.leftArm.rotation.x=refs.rightArm.rotation.x=c.seated?-1.25:0;refs.head.rotation.x=0}if(!c.seated)c.npc.position.y=c.floor;dirty=true;}
   if(c.seatMotion){
    const m=c.seatMotion;m.t=Math.min(1,m.t+dt/.58);const q=m.t*m.t*(3-2*m.t);
    c.x=m.from[0]+(m.to[0]-m.from[0])*q;c.z=m.from[1]+(m.to[1]-m.from[1])*q;
    const seated=m.sitting?q:1-q,hip=(refs?.leftLeg.position.y??.389)*c.npc.scale.y;
    c.npc.position.set(c.x,c.floor+(c.seat.top-hip+.065-c.floor)*seated,c.z);c.npc.rotation.y=c.seat.yaw;
    if(refs){refs.leftLeg.rotation.x=refs.rightLeg.rotation.x=-1.44*seated;refs.leftArm.rotation.x=refs.rightArm.rotation.x=-1.25*seated;for(const l of [refs.leftLeg,refs.rightLeg])if(l.userData.knee)l.userData.knee.rotation.x=1.4*seated}
    if(c.shadow)c.shadow.visible=seated<.5;
    if(m.t===1){c.seatMotion=null;c.seated=m.sitting;c.wait=now+(m.sitting?9000+(c.i%3)*4000:2500);}
    dirty=true;continue;
   }
   if(c.seated){
    if(refs){refs.head.rotation.y*=.92;refs.head.rotation.x*=.92;}
    if(c.seat&&now>=c.wait&&Math.hypot(this.x-c.seat.approach[0],this.z-c.seat.approach[1])>this.radius+c.radius+.1){
      c.seatMotion={t:0,from:[c.x,c.z],to:c.seat.approach,sitting:false};c.seated=false;dirty=true;
    }continue
   }
   // Hysteretic yielding: commit to at most one retreat for an encounter.
   // If blocked, stand still instead of recalculating left/right every frame.
   const pd=Math.hypot(c.x-this.x,c.z-this.z);
   const clearOthers=(x,z)=>this.coworkers.every(o=>o===c||Math.hypot(x-o.x,z-o.z)>=c.radius+o.radius-.035);
   const turnToward=(dx,dz)=>{const desired=Math.atan2(dx,dz),diff=Math.atan2(Math.sin(desired-c.npc.rotation.y),Math.cos(desired-c.npc.rotation.y));c.npc.rotation.y+=clamp(diff,-dt*5,dt*5)};
   if(!c.yielding&&pd<.78&&!this.menuOpen){
    c.yielding={target:null,clearSince:null};
    c.path=[];c.step=0;c.goingSeat=false;c.blocked=0;c.interactUntil=0;
    const base=pd>.015?Math.atan2(c.x-this.x,c.z-this.z):c.npc.rotation.y+Math.PI;
    // Deterministic, one-time search for a free side/retreat tile.
    let best=null,dist=-Infinity;
    for(const angle of [0,Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2])for(const length of [.62,.42,.24]){
      const dx=Math.sin(base+angle)*length,dz=Math.cos(base+angle)*length,x=c.x+dx,z=c.z+dz;
      if(!this.nav.segment([c.x,c.z],[x,z],c.radius)||!clearOthers(x,z))continue;
      const improvement=Math.hypot(x-this.x,z-this.z)-pd;
      if(improvement>.12&&improvement>dist){dist=improvement;best=[x,z]}
    }
    c.yielding.target=best;dirty=true;
   }
   let moving=false;
   if(c.yielding){
    const y=c.yielding;
    if(pd>.98){if(y.clearSince===null)y.clearSince=now;}
    else y.clearSince=null;
    if(y.clearSince!==null&&now-y.clearSince>=420){c.yielding=null;c.wait=now+350;c.path=[];}
    else if(y.target&&pd<1.18&&!this.menuOpen){
      const dx=y.target[0]-c.x,dz=y.target[1]-c.z,d=Math.hypot(dx,dz);
      // The player may move into a retreat path. Stop; never flip targets in this encounter.
      if(d<.045||Math.hypot(y.target[0]-this.x,y.target[1]-this.z)<pd-.015)y.target=null;
      else{const amount=Math.min(d,dt*.64);
        const [nx,nz]=this.nav.slide(c.x,c.z,dx/d*amount,dz/d*amount,c.radius,(x,z)=>clearOthers(x,z)&&Math.hypot(x-this.x,z-this.z)>=pd-.001);
        const vx=nx-c.x,vz=nz-c.z;moving=Math.hypot(vx,vz)>.0005;
        if(moving){turnToward(vx,vz);c.x=nx;c.z=nz;c.walk+=dt*6.5;}else if(dt>0)y.target=null;
      }
    }
   }else{
    if(now>=c.wait&&!c.path.length){c.goingSeat=!!c.seat&&c.i>0&&c.i%3===0;const goal=c.goingSeat?c.seat.approach:c.waypoints[c.i%c.waypoints.length];c.i++;c.path=this.nav.route([c.x,c.z],goal,c.radius);c.step=0;if(!c.path.length)c.wait=now+2500}
    if(c.path.length){
      const target=c.path[c.step],dx=target[0]-c.x,dz=target[1]-c.z,d=Math.hypot(dx,dz);
      if(d<.035){if(++c.step>=c.path.length){c.path=[];c.wait=now+4000+(c.i%3)*1700;c.interactUntil=now+2200;c.interaction=c.i%3;
        if(c.goingSeat&&Math.hypot(c.x-c.seat.approach[0],c.z-c.seat.approach[1])<.28){c.seatMotion={t:0,from:[c.x,c.z],to:[c.seat.x,c.seat.z],sitting:true};c.goingSeat=false;c.interactUntil=0;}}}
      else{
        const amount=Math.min(d,dt*.78);
        const [nx,nz]=this.nav.slide(c.x,c.z,dx/d*amount,dz/d*amount,c.radius,(x,z)=>Math.hypot(x-this.x,z-this.z)>=c.radius+this.radius-.025&&clearOthers(x,z));
        const vx=nx-c.x,vz=nz-c.z;moving=Math.hypot(vx,vz)>.001;
        if(moving){turnToward(vx,vz);c.x=nx;c.z=nz;c.walk+=dt*8;c.blocked=0}
        else{c.blocked=(c.blocked||0)+dt;if(c.blocked>2){c.path=[];c.wait=now+2000;c.blocked=0}}
      }
    }
   }
   // Ease the gait into idle when a coworker stops; no leg/bobbing snap.
   c.walkBlend=(c.walkBlend||0)+((moving?1:0)-(c.walkBlend||0))*(1-Math.exp(-dt*11));
   if(c.walkBlend<.005)c.walkBlend=0;
   const a=Math.sin(c.walk)*.35*c.walkBlend;
   if(refs){const acting=!c.yielding&&!moving&&now<(c.interactUntil||0);refs.leftLeg.rotation.x=a;refs.rightLeg.rotation.x=-a;refs.leftArm.rotation.x=-a*.62;refs.rightArm.rotation.x=acting?-.85+Math.sin(now*.006)*.18:a*.62;refs.head.rotation.y=acting?Math.sin(now*.003)*.18:0;dirty ||= acting||c.wasActing!==acting;c.wasActing=acting}
   c.npc.position.set(c.x,c.floor+.013*Math.abs(Math.sin(c.walk))*c.walkBlend,c.z);dirty ||= c.walkBlend>0;
   if(c.shadow){c.shadow.position.x=c.x;c.shadow.position.z=c.z;}
   dirty ||= moving||c.wasMoving!==moving;c.wasMoving=moving;
  }
  return dirty
 }
 suspend(){stopOfficePA();this.jumpT=JUMP_SECONDS;this.jumpHeight=0;this.suspended=true;this.keys.clear();this.joy=[0,0];this.frame=0;this.panel.hidden=true;}
 resume(){this.suspended=false;this.frame=0;this.panel.hidden=false;this.dirty=true;this.markDirty()}
 destroy(){this.active=false;this.props?.dispose();stopOfficePA();clearTimeout(this.paTimer);this.dialogueDispose?.();this.dialogueDispose=null;clearTimeout(this.dialogTimer);this.keys.clear();window.removeEventListener('keydown',this.keydown);window.removeEventListener('keyup',this.keyup);window.removeEventListener('blur',this.blur);document.removeEventListener('visibilitychange',this.blur);this.panel.remove();this.avatar.parent?.remove(this.avatar)}
}
