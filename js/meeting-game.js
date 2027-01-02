// Image-first meeting campaign. No WebGL allocation, no network, and no global save writes.
import {MEETING_TITLES} from './meeting-record.js';
const paths={
 calendar:'M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2ZM7 2v5M17 2v5M3 9h18M7 13h2M11 13h2M15 13h2M7 17h2M11 17h2',
 laptop:'M5 4h14v12H5zM2 20h20l-3-4H5z',report:'M5 3h10l4 4v14H5zM15 3v5h4M8 12h8M8 16h8',
 notebook:'M6 3h14v18H6zM3 7h5M3 12h5M3 17h5M10 8h6M10 13h6',
 cable:'M5 3v5M9 3v5M4 8h6v3H4zM7 11v4a4 4 0 1 0 8 0V9M13 5h4v4h-4z',
 mouse:'M8 3h8a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4ZM12 3v6',
 cup:'M4 8h12v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zM16 9h2a3 3 0 0 1 0 6h-2M7 2v3M12 2v3',
 phone:'M17 3h-10v18h10zM10 17h4',folder:'M3 6h7l2 3h9v12H3z',clock:'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18M12 7v5l4 2',
 chart:'M3 3v17h18M5 15l4-5 4 3 5-8 3 3',trend:'M3 17l5-7 4 3 8-9M14 4h6v6',
 chip:'M6 6h12v12H6zM9 9h6v6H9zM9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4',
 warning:'M12 3 22 21H2zM12 9v5M12 17h.01',spark:'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z',
 alarm:'M6 15V9a6 6 0 0 1 12 0v6zM4 19h16M12 2v1M3 6l2 2M21 6l-2 2',
 check:'m5 12 4 4 10-10',cross:'M6 6l12 12M18 6 6 18',
 circle:'M12 4a8 8 0 1 1 0 16 8 8 0 1 1 0-16',
 target:'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18M12 7a5 5 0 1 1 0 10 5 5 0 1 1 0-10M12 12h.01',
 hdmi:'M4 7h16l-3 10H7zM8 11h8M10 14h4',
 usb:'M4 7h16v10H4zM8 10h2M14 10h2M8 14h2M14 14h2',
 round:'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18M9 9h.01M15 9h.01M9 15h.01M15 15h.01',
 display:'M3 4h18v13H3zM12 17v4M8 21h8',power:'M7 3v7M17 3v7M5 10h14v2a7 7 0 0 1-14 0zM12 19v3',
 person:'M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8M4 21v-3a8 8 0 0 1 16 0v3z',
 group:'M8 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8M2 21v-3a6 6 0 0 1 12 0v3M17 4a3 3 0 0 1 0 6M18 13a5 5 0 0 1 4 5v3',
 wrench:'M20 3l-3 5-4 .5L11 12l-8 8 2 2 8-8 3.5-2 4.5-4z',
 shield:'M12 3l8 3v6a10 10 0 0 1-8 9 10 10 0 0 1-8-9V6zM8 12l3 3 5-6',
 bulb:'M8 17v-3a7 7 0 1 1 8 0v3M8 18h8M10 21h4',
 eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7zM12 9a3 3 0 1 1 0 6 3 3 0 1 1 0-6',
 filter:'M3 4h18l-7 8v7l-4 2v-9z',
 handover:'M3 8h15l-4-4M18 8l-4 4M21 16H6l4-4M6 16l4 4',
 version:'M7 3h12v15H7zM4 6H2v15h14v-2M11 7h4M11 10h4M11 13h4',
 magnify:'M10 3a7 7 0 1 1 0 14 7 7 0 1 1 0-14M15 15l6 6',
 link:'M9 15l6-6M7 17H5a4 4 0 0 1 0-8h4M15 7h4a4 4 0 0 1 0 8h-4',
 arrow:'M4 12h16l-5-5M20 12l-5 5',
 flag:'M5 21V3h14v10H5M11 6h4M11 9h4',
 folderCheck:'M3 6h7l2 3h9v12H3zM8 15l3 3 5-5',
 split:'M4 12h5l4-5h6M9 12l4 5h6M16 4l3 3-3 3M16 14l3 3-3 3',
 talk:'M4 3h16v13H9l-5 5zM8 7h8M8 11h5',
 checklist:'M5 4h14v17H5zM8 8l1 1 2-2M13 8h3M8 14l1 1 2-2M13 14h3',
 book:'M3 4h7l2 2 2-2h7v16h-7l-2 2-2-2H3zM12 6v16',
 briefcase:'M3 7h18v14H3zM8 7V3h8v4M3 12h18M10 11v3h4v-3',
 medal:'M9 2h6l2 7H7zM12 10a5 5 0 1 1 0 10 5 5 0 1 1 0-10',
 lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3',
 inbox:'M3 4h18v16H3zM3 14h5l2 3h4l2-3h5',
 clipboard:'M5 5h14v16H5zM9 3h6v4H9zM8 11h8M8 15h8',
 clockout:'M6 3h10v18H6zM10 12h11l-4-4M21 12l-4 4',
 mail:'M3 5h18v14H3zM3 5l9 8 9-8',
 feather:'M4 20l15-15M19 3a5 5 0 0 1 2 8l-8 8H4v-7l8-8a5 5 0 0 1 7-1Z',
 bag:'M4 8h16v13H4zM8 8V5a4 4 0 0 1 8 0v3',
 doc:'M5 3h10l4 4v14H5zM15 3v5h4',
 gear:'M12 4v2M12 18v2M4 12h2M18 12h2M6 6l2 2M16 16l2 2M6 18l2-2M16 8l2-2M12 7a5 5 0 1 1 0 10 5 5 0 1 1 0-10',
 key:'M7 4a5 5 0 1 1 0 10 5 5 0 1 1 0-10M11 12l8 8M15 16l3-3M18 19l3-3',
 stamp:'M5 16h14v5H5zM8 13l2-4V6a2 2 0 1 1 4 0v3l2 4z',
 pencil:'M4 20l4-1L21 6l-3-3L5 16zM15 6l3 3'
};
const icon=(k,size=28)=>'<svg class="mg-icon" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(paths[k]||paths.doc)+'"/></svg>';
const propDefs={laptop:['筆電','Laptop'],report:['報告','Report'],notebook:['紀錄本','Notebook'],cable:['轉接頭','Adapter'],mouse:['滑鼠','Mouse'],cup:['咖啡','Coffee'],phone:['手機','Phone'],folder:['資料夾','Folder'],clock:['時鐘','Clock'],bag:['手提包','Bag']};
const evidenceDefs=[
 {id:'connection',e:'cable',c:'link',zh:['接線鬆脫','連線問題'],en:['Loose cable','Connection']},
 {id:'version',e:'version',c:'doc',zh:['版本不同','舊版資料'],en:['Version mismatch','Old file']},
 {id:'schedule',e:'clock',c:'calendar',zh:['時間撞期','排程延誤'],en:['Time conflict','Scheduling']},
 {id:'handover',e:'handover',c:'inbox',zh:['交接空白','資訊遺漏'],en:['Empty handover','Missing info']},
 {id:'quality',e:'chart',c:'magnify',zh:['數值偏移','資料異常'],en:['Drifting data','Data anomaly']},
 {id:'filter',e:'filter',c:'gear',zh:['條件不同','設定差異'],en:['Different filter','Config difference']}
];
const themes=[
 {id:'alarm',zh:'機台異常',en:'Machine anomaly',icon:'alarm',cause:'connection'},
 {id:'yield',zh:'數據異常',en:'Data anomaly',icon:'chart',cause:'quality'},
 {id:'handover',zh:'交接疏漏',en:'Handover gap',icon:'handover',cause:'handover'},
 {id:'training',zh:'新人訓練',en:'Training',icon:'book',cause:'version'}
];
const sections=[['report','摘要','Summary'],['chart','數據','Data'],['magnify','分析','Analysis'],['checklist','Action','Actions'],['flag','結論','Conclusion']];
const ownerIcons=['wrench','chart','clipboard','group'];
const owners=[['設備','Equipment'],['數據','Data'],['交接','Handover'],['協調','Coordination']];
const portDefs=[['hdmi','HDMI'],['usb','USB'],['round','圓孔'],['power','電源']];
const classDefs=[['check','結案','Closed'],['clock','追蹤','Follow-up'],['split','另開','Separate']];
const stageMeta=[
 ['calendar','會前排程','Schedule','找出全員空檔','Find a free time',21,0],
 ['bag','備齊資料','Preparation','照圖拿齊物品','Collect the shown items',22,0],
 ['display','投影連線','Projector','接上相同接孔','Match cable and port',25,0],
 ['checklist','排 Action','Assign actions','配對負責人、時限、優先度','Match owner, due date, priority',28,2],
 ['chart','找出異常','Spot the anomaly','點出超過紅色界線的數據','Tap the values past the limit',25,1],
 ['link','事件分析','Evidence','把線索接到對應原因','Link evidence to causes',28,1],
 ['talk','長官追問','Supervisor','用前面找到的證據回答','Use the previous evidence',26,3],
 ['report','報告拼圖','Report','依序放入五張報告卡','Put report cards in order',25,2],
 ['group','教學新人','Coach the trainee','看示範，找出新人哪一步錯了','Watch the demo; spot the wrong step',27,3],
 ['flag','散會決策','Close the meeting','分類：結案、追蹤、另開','Sort: close, follow up, separate',25,3]
];
const zhTags=['會議前','會議中','會議後'],enTags=['BEFORE','DURING','AFTER'];
const campPhase=i=>i<3?0:i<7?1:2;
const pick=(r,a)=>a[Math.floor(r()*a.length)];
function rng(seed){let n=seed>>>0;return ()=>{n=(n+0x6D2B79F5)>>>0;let t=n;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}}
function shuffle(r,a){a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
function uniqueSeed(){try{const a=new Uint32Array(1);crypto.getRandomValues(a);return a[0]}catch{return (Date.now()^Math.floor(Math.random()*4294967296))>>>0}}
const clamp=(a,b,c)=>Math.max(b,Math.min(c,a));
/** Pure random, always-solvable campaign. Each stage stores explicit answer(s), for validation. */
export function createMeetingPlan(seed=uniqueSeed(),beginner=false){
 const r=rng(seed),theme=pick(r,themes),nuisance=beginner?null:pick(r,[null,'extra','version','early']);
 const slots=6,good=Math.floor(r()*slots),rows=Array.from({length:3},()=>Array(slots).fill(true));
 for(let j=0;j<slots;j++)if(j!==good){rows[Math.floor(r()*3)][j]=false;if(r()<.6)rows[Math.floor(r()*3)][j]=false;}
 const hours=Array.from({length:slots},(_,i)=>String(9+i).padStart(2,'0')+':00');
 const needed=shuffle(r,Object.keys(propDefs)).slice(0,beginner?3:4);
 const props=shuffle(r,[...needed,...shuffle(r,Object.keys(propDefs).filter(x=>!needed.includes(x))).slice(0,beginner?3:4)]);
 const portCount=beginner?2:3,ports=shuffle(r,portDefs.map(x=>x[0])).slice(0,portCount);
 const ops=shuffle(r,['wrench','report','chart','handover']);
 const actions=Array.from({length:beginner?3:4},(_,i)=>({id:'act'+i,op:ops[i],owner:i,due:1+Math.floor(r()*3),priority:1+Math.floor(r()*3)}));
 // Distinct owners guarantee the target assignment is unique; deadline and urgency reinforce the correct match.
 const len=beginner?6:8,high=shuffle(r,Array.from({length:len},(_,i)=>i)).slice(0,beginner?1:2),values=Array.from({length:len},(_,i)=>high.includes(i)?83+Math.floor(r()*13):27+Math.floor(r()*29));
 const evidence=[evidenceDefs.find(e=>e.id===theme.cause),...shuffle(r,evidenceDefs.filter(e=>e.id!==theme.cause)).slice(0,beginner?1:2)];
 const questions=[
   {type:'time',answer:high[0],choices:shuffle(r,[high[0],...shuffle(r,Array.from({length:len},(_,i)=>i).filter(i=>!high.includes(i))).slice(0,2)])},
   {type:'cause',answer:evidence[0].id,choices:shuffle(r,[evidence[0].id,...shuffle(r,evidenceDefs.filter(e=>e.id!==evidence[0].id)).slice(0,2).map(e=>e.id)])},
   {type:'action',answer:actions.reduce((a,b)=>b.priority>a.priority?b:a).id,choices:[]}
 ];
 // The visual question asks which was marked top priority. For equal priorities, show the owner in prompt.
 const qAct=questions[2],actual=actions.find(a=>a.id===qAct.answer);qAct.owner=actual.owner;
 qAct.choices=shuffle(r,[qAct.answer,...shuffle(r,actions.filter(a=>a.id!==qAct.answer)).slice(0,2).map(a=>a.id)]);
 if(nuisance==='extra')questions.push({type:'cause',answer:evidence.at(-1).id,clue:evidence.at(-1).e,choices:shuffle(r,[evidence.at(-1).id,...shuffle(r,evidenceDefs.filter(e=>e.id!==evidence.at(-1).id)).slice(0,2).map(e=>e.id)])});
 const reportOrder=sections.map(x=>x[0]),reportChoices=shuffle(r,[...reportOrder,...(nuisance==='version'?['version']:[])]);
 const demonstration=shuffle(r,['power','cable','display','report','check','gear']).slice(0,beginner?3:5);
 const wrongAt=Math.floor(r()*demonstration.length),novice=demonstration.slice();novice[wrongAt]=pick(r,['power','cable','display','report','check','gear','phone','cup'].filter(x=>!demonstration.includes(x)));
 const caseDefs=[
  {id:'done',label:['已確認','Verified'],icon:'shield',hint:'check',category:0},
  {id:'closed',label:['已處理','Fixed'],icon:'wrench',hint:'check',category:0},
  {id:'stamped',label:['已簽核','Approved'],icon:'stamp',hint:'check',category:0},
  {id:'wait',label:['待回覆','Waiting'],icon:'mail',hint:'clock',category:1},
  {id:'deadline',label:['待驗證','Pending test'],icon:'magnify',hint:'clock',category:1},
  {id:'review',label:['待審查','Pending review'],icon:'checklist',hint:'clock',category:1},
  {id:'new',label:['新議題','New issue'],icon:'bulb',hint:'split',category:2},
  {id:'scope',label:['跨部門','Cross-team'],icon:'group',hint:'split',category:2},
  {id:'branch',label:['另案','Separate scope'],icon:'folder',hint:'split',category:2}
 ];
 const cases=shuffle(r,[...Array.from({length:3},(_,c)=>shuffle(r,caseDefs.filter(x=>x.category===c)).slice(0,beginner?1:2)).flat()]);
 return {seed:seed>>>0,beginner:!!beginner,theme,nuisance,stages:[
  {id:'calendar',total:1,good,rows,hours},
  {id:'prep',total:needed.length,needed,props},
  {id:'connect',total:ports.length,ports,targets:shuffle(r,ports)},
  {id:'action',total:actions.length,actions:shuffle(r,actions),targets:shuffle(r,actions)},
  {id:'anomaly',total:high.length,values,high},
  {id:'evidence',total:evidence.length,evidence:shuffle(r,evidence),targets:shuffle(r,evidence)},
  {id:'supervisor',total:questions.length,questions},
  {id:'report',total:reportOrder.length,reportOrder,reportChoices},
  {id:'novice',total:1,demonstration,novice,wrongAt},
  {id:'close',total:cases.length,cases}
 ]};
}
export function scoreMeetingStage({correct,total,mistakes=0,timedOut=false,elapsed=0}){
 correct=clamp(Math.floor(Number(correct)||0),0,Math.max(1,total));
 total=Math.max(1,Math.floor(total));mistakes=Math.max(0,Math.floor(mistakes)||0);
 const success=correct===total&&!timedOut;
 const score=clamp(Math.round(correct/total*80+(success?20:0)-Math.min(30,mistakes*8)),0,100);
 return {score,correct,total,mistakes,timedOut:!!timedOut,elapsed:Math.round(Math.max(0,elapsed)*10)/10,success};
}
export function gradeMeeting(stageOutcomes,beginner=false){
 const score=stageOutcomes.reduce((s,x)=>s+x.score,0);
 const grade=score>=900?'O':score>=750?'S':score>=550?'A':score>=350?'B':'C';
 const coins=Math.floor(({O:120,S:90,A:60,B:30,C:0})[grade]*(beginner?.4:1));
 const groups=['prep','analysis','execution','communication'],summary={};groups.forEach((k,i)=>{const a=stageOutcomes.filter((_,j)=>stageMeta[j]?.[6]===i);summary[k]=a.length?Math.round(a.reduce((s,x)=>s+x.score,0)/a.length):0;});
 return {score,grade,coins,passed:score>=350,perfect:stageOutcomes.length===10&&stageOutcomes.every(o=>o.score===100),summary};
}
const create=(tag,cls,html='')=>{const el=document.createElement(tag);if(cls)el.className=cls;el.innerHTML=html;return el};
const btn=(cls,html,label,fn)=>{const el=create('button',cls,html);el.type='button';if(label)el.setAttribute('aria-label',label);if(fn)el.addEventListener('click',fn);return el};
const labelFor=(en,k)=>propDefs[k]?.[+en]??({power:en?'Power':'電源',display:en?'Display':'投影',check:en?'Check':'確認',gear:en?'Settings':'設定',version:en?'Version':'版本',wrench:en?'Repair':'維修',chart:en?'Data':'數據',handover:en?'Handover':'交接'}[k]??k);
const svgChart=(values,highlights=[])=>{const w=260,h=94,step=w/(values.length-1);return '<svg class="mg-line-chart" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Data trend"><path class="mg-chart-axis" d="M0 90H260M0 5V90"/><path class="mg-chart-limit" d="M0 '+(h-65)+'H260"/><path class="mg-chart-series" d="'+values.map((x,i)=>(i?'L':'M')+(i*step).toFixed(1)+' '+(h-x*.9).toFixed(1)).join(' ')+'"/>'+highlights.map(i=>'<circle cx="'+(i*step).toFixed(1)+'" cy="'+(h-values[i]*.9).toFixed(1)+'" r="5" class="mg-chart-highlight"/>').join('')+'</svg>'};

/** Integrates with an existing scene/HUD. Returns an idempotent disposal function.
 * commit(result) must atomically persist, return false for failure (a Promise is accepted).
 * No reward is written by this module. onComplete is called only after successful commit.
 * onClose is called for a player-requested exit, never when the parent calls destroy().
 */
export function openMeetingGame({parent=document.body,save=null,commit=()=>true,onClose=()=>{},onComplete=()=>{},language=()=>false,powerSaving=()=>false,playSfx=()=>{},seed}={}){
 const en=typeof language==='function'?!!language():!!language,tx=(zh,eng)=>en?eng:zh;
 const overlay=create('section','mg-overlay');overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label',tx('會議室任務','Meeting campaign'));overlay.tabIndex=-1;
 parent.append(overlay);overlay.focus({preventScroll:true});
 // Office listeners are attached at window level; do not allow input to leak behind the overlay.
 const stop=e=>e.stopPropagation();
 for(const type of ['pointerdown','pointermove','pointerup','keydown','keyup','wheel'])overlay.addEventListener(type,stop);
 let disposed=false,plan=null,beginner=false,idx=-1,state=null,outcomes=[],tick=null,nextTimer=null,committed=false,result=null;
 let header,body,foot,statusBar,timeText,timeFill,stageText,progress,menuOpen=false;const transient=new Set();
 function soon(fn,ms){const id=setTimeout(()=>{transient.delete(id);if(!disposed)fn()},ms);transient.add(id);return id}
 function sound(name){try{playSfx(name)}catch{}}
 function clearTimers(){if(tick!==null)clearInterval(tick);if(nextTimer!==null)clearTimeout(nextTimer);tick=nextTimer=null;for(const id of transient)clearTimeout(id);transient.clear()}
 function destroy(){if(disposed)return;disposed=true;clearTimers();document.removeEventListener('visibilitychange',visibility);overlay.remove();}
 function exit(){if(disposed)return;destroy();try{onClose()}catch(e){console.warn('meeting close callback',e)}}
 function visibility(){if(state){state.last=performance.now();state.wasHidden=document.hidden}}
 document.addEventListener('visibilitychange',visibility);
 function scaffold(){
  overlay.replaceChildren();menuOpen=false;
  header=create('header','mg-header');const tag=create('span','mg-tag',tx('白光會議室','WHITE-LIGHT MEETING ROOM'));
  const quit=btn('mg-quit',icon('clockout',24),tx('離開，不結算未完成會議','Exit without a reward'),()=>{
   if(idx<0||result){exit();return}
   if(menuOpen){exit();return}
   menuOpen=true;quit.classList.add('mg-confirm-exit');quit.innerHTML=tx('再次確認離開','Tap again to exit');
   soon(()=>{if(!quit.isConnected)return;menuOpen=false;quit.classList.remove('mg-confirm-exit');quit.innerHTML=icon('clockout',24)},2600);
  });header.append(tag,quit);overlay.append(header);
  statusBar=create('div','mg-status');
  stageText=create('strong','mg-stage-count');progress=create('div','mg-progress');timeText=create('span','mg-time-label',icon('clock',19)+' <b>--</b>');timeFill=create('div','mg-time-track','<i></i>');statusBar.append(stageText,progress,timeText,timeFill);overlay.append(statusBar);
  body=create('div','mg-body');overlay.append(body);
  foot=create('div','mg-foot');foot.setAttribute('aria-live','polite');overlay.append(foot);
 }
 function startScreen(){
  scaffold();statusBar.hidden=true;
  body.classList.add('mg-lobby');body.innerHTML='<div class="mg-hero">'+icon('group',66)+'</div><div class="mg-eyebrow">FAB MEETING CAMPAIGN</div><h2>'+tx('會議室生存戰','Meeting Room Survival')+'</h2><p>'+tx('十關，把會議開完就能下班。','Ten challenges. Close the meeting and clock out.')+'</p>';
  const road=create('div','mg-road',Array.from({length:3},(_,i)=>'<span>'+icon(['calendar','talk','flag'][i],30)+'<b>'+tx(zhTags[i],enTags[i])+'</b></span>').join(''));body.append(road);
  const last=typeof save==='function'?save():save;const best=last?.meeting?.best||last?.meeting?.bestScore||0;
  if(best){body.append(create('p','mg-last',tx('最佳會議紀錄：','Best meeting: ')+Number(best).toLocaleString()))}
  body.append(btn('mg-main mg-start',icon('briefcase',24)+' '+tx('正式會議','Standard meeting'),tx('開始正式會議','Start standard meeting'),()=>begin(false)));
  body.append(btn('mg-alt mg-start',icon('book',24)+' '+tx('新人跟值（40% 收益）','Trainee (40% rewards)'),tx('新人跟值','Start trainee meeting'),()=>begin(true)));
  foot.textContent=tx('圖像操作・隨機關卡・獨立考績','Visual challenges · random tasks · separate rating');
 }
 function begin(isBeginner){if(disposed||plan)return;beginner=!!isBeginner;plan=createMeetingPlan(seed??uniqueSeed(),beginner);outcomes=[];idx=0;renderStage();}
 function status(msg,kind=''){foot.textContent=msg;foot.dataset.kind=kind}
 function updateHeader(){
  stageText.textContent=tx(zhTags[campPhase(idx)],enTags[campPhase(idx)])+' · '+(idx+1)+'/10';
  const pieces=Array.from({length:10},(_,i)=>'<i class="'+(i===idx?'active':i<idx?(outcomes[i]?.success?'done':'partial'):'')+'"></i>').join('');progress.innerHTML=pieces;
  overlay.dataset.stage=plan.stages[idx].id;
 }
 function renderStage(){
  if(disposed)return;clearTimers();scaffold();body.classList.remove('mg-lobby');updateHeader();
  const meta=stageMeta[idx],p=plan.stages[idx];let limit=meta[5]*(beginner?1.50:1);
  if(idx===8&&plan.nuisance==='early')limit-=4;
  state={p,limit,remaining:limit,elapsed:0,correct:0,mistakes:0,done:new Set(),selected:null,locked:false,last:performance.now(),wasHidden:document.hidden,question:0,revealElapsed:0,observe:idx===8};
  const title=create('div','mg-title',icon(meta[0],30)+'<div><div class="mg-eyebrow">'+tx('任務','TASK')+' '+String(idx+1).padStart(2,'0')+' · '+tx(plan.theme.zh,plan.theme.en)+'</div><h2>'+tx(meta[1],meta[2])+'</h2></div>');body.append(title);
  const hint=create('p','mg-instruction',tx(meta[3],meta[4]));body.append(hint);
  if(beginner)body.append(create('div','mg-badge mg-beginner',icon('book',16)+' '+tx('新人跟值：有提示、無干擾','Trainee: hints, no disruptions')));
  else if((idx===6&&plan.nuisance==='extra')||(idx===7&&plan.nuisance==='version')||(idx===8&&plan.nuisance==='early')){
   const text=idx===6?tx('臨時追加一題','Extra question'):idx===7?tx('混入舊版資料','Old version mixed in'):tx('長官提早到，時間 −4 秒','Supervisor early: −4s');
   body.append(create('div','mg-badge mg-nuisance',icon('warning',17)+' '+text));
  }
  const area=create('div','mg-puzzle');body.append(area);
  status(tx('準備好了就開始操作','Ready when you are'));
  const setGood=(key,element)=>{
   if(state.locked||state.done.has(key))return;
   state.done.add(key);state.correct++;sound('success');if(element){element.classList.add('mg-good');element.disabled=true;element.setAttribute('aria-pressed','true')}
   status(tx('正確！','Correct!')+' '+state.correct+'/'+p.total,'good');
   if(state.correct>=p.total)finishStage(false);
  };
  const setWrong=(element)=>{if(state.locked)return;state.mistakes++;sound('fail');status(tx('再試一次','Try again'),'bad');element?.classList.add('mg-wrong');if(element)soon(()=>element.classList.remove('mg-wrong'),300)};
  const selectable=(node,id,fn)=>{node.dataset.pick=id;node.addEventListener('click',()=>{if(!state.locked)fn(id,node)});return node};
  function select(node,id){if(state.locked||state.done.has(id))return;state.selected=id;area.querySelectorAll('[data-source]').forEach(x=>{x.classList.toggle('mg-selected',x.dataset.source===id);x.setAttribute('aria-pressed',String(x.dataset.source===id))})}
  function matchGame(left,right,lt,rt,buildL,buildR,answer){
   const lanes=create('div','mg-lanes');const boxL=create('div','mg-lane'),boxR=create('div','mg-lane');boxL.append(create('div','mg-lane-title',lt));boxR.append(create('div','mg-lane-title',rt));lanes.append(boxL,boxR);area.append(lanes);
   const sources=new Map(),targets=new Map();
   const apply=(id,targetId,targetNode)=>{if(state.locked||!id||state.done.has(id)||targetNode.disabled)return;if(answer(id,targetId)){setGood(id,targetNode);sources.get(id)?.classList.add('mg-good');if(sources.has(id)){sources.get(id).disabled=true;sources.get(id).setAttribute('aria-pressed','true')}state.selected=null;area.querySelectorAll('.mg-selected').forEach(x=>x.classList.remove('mg-selected'))}else setWrong(targetNode)};
   left.forEach(it=>{const node=btn('mg-card mg-source',buildL(it),null,null);node.dataset.source=it.id;node.setAttribute('aria-pressed','false');node.onclick=()=>select(node,it.id);sources.set(it.id,node);boxL.append(node);
    // Optional direct drag; normal taps remain fully keyboard/touch accessible.
    let down=null,dragging=false,ghost=null;const stopDrag=e=>{if(!down)return;const moved=dragging;const dragged=e.type==='pointerup'&&moved&&!state.locked;const target=dragged?document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-target]'):null;ghost?.remove();ghost=null;down=null;dragging=false;if(target&&area.contains(target)){apply(it.id,target.dataset.target,target)}if(moved){e.preventDefault();e.stopPropagation()}};
    node.addEventListener('pointerdown',e=>{if(node.disabled||state.locked)return;down={x:e.clientX,y:e.clientY,ptr:e.pointerId};dragging=false;node.setPointerCapture?.(e.pointerId)});
    node.addEventListener('pointermove',e=>{if(!down||down.ptr!==e.pointerId)return;if(!dragging&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>10){dragging=true;select(node,it.id);ghost=node.cloneNode(true);ghost.className='mg-drag-ghost';overlay.append(ghost)}if(ghost){ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px'}});
    node.addEventListener('pointerup',stopDrag);node.addEventListener('pointercancel',stopDrag);
   });
   right.forEach(it=>{const node=btn('mg-card mg-target',buildR(it),null,()=>apply(state.selected,it.id,node));node.dataset.target=it.id;targets.set(it.id,node);boxR.append(node)});
   if(beginner){const first=left[0]?.id;const t=right.find(x=>answer(first,x.id));if(first&&t){sources.get(first)?.classList.add('mg-hint');targets.get(t.id)?.classList.add('mg-hint')}}
  }
  switch(p.id){
   case 'calendar':{
    const table=create('div','mg-calendar');table.style.setProperty('--mg-columns',p.hours.length);
    table.append(create('span','mg-cal-corner',icon('calendar',22)));
    p.hours.forEach(h=>table.append(create('small','mg-hour',h.slice(0,2))));
    p.rows.forEach((row,i)=>{table.append(create('span','mg-cal-person',icon(ownerIcons[i],23)));row.forEach((free,j)=>{const cell=create('span','mg-cal-cell '+(free?'free':'busy'),icon(free?'circle':'cross',22));cell.title=free?tx('有空','Free'):tx('忙碌','Busy');table.append(cell)})});
    table.append(create('span','mg-cal-person',icon('check',20)));
    p.hours.forEach((h,i)=>{const el=btn('mg-time-choice'+(beginner&&i===p.good?' mg-hint':''),h.slice(0,2),h,()=>i===p.good?setGood('slot',el):setWrong(el));el.dataset.choice=i;table.append(el)});area.append(table);
    break}
   case 'prep':{
    const reference=create('div','mg-reference','<span>'+tx('清單','LIST')+'</span>');p.needed.forEach(k=>reference.append(create('div','mg-ref-icon',icon(k,28))));area.append(reference);
    const g=create('div','mg-grid mg-props');p.props.forEach(k=>{const el=btn('mg-card mg-prop',icon(k,40)+'<span>'+labelFor(en,k)+'</span>',labelFor(en,k),()=>p.needed.includes(k)?setGood(k,el):setWrong(el));el.dataset.choice=k;g.append(el)});area.append(g);break}
   case 'connect':{
    const ls=p.ports.map(k=>({id:k})),rs=p.targets.map(k=>({id:k}));const content=it=>icon(it.id,42)+'<b>'+portDefs.find(x=>x[0]===it.id)[1]+'</b>';
    area.append(create('div','mg-display',icon('laptop',34)+icon('arrow',22)+icon('display',40)));
    matchGame(ls,rs,tx('接線','CABLE'),tx('接孔','PORT'),content,content,(a,b)=>a===b);break}
   case 'action':{
    const content=(a,left)=>'<div class="mg-action-tags">'+(left?icon(a.op,31):icon('clipboard',31))+'<span class="mg-owner">'+icon(ownerIcons[a.owner],20)+'<small>'+owners[a.owner][+en]+'</small></span></div><div class="mg-action-meta"><span>'+icon('clock',16)+' D+'+a.due+'</span><span class="mg-priority" aria-label="'+tx('優先度','Priority')+' '+a.priority+'">'+Array.from({length:3},(_,i)=>'<i class="'+(i<a.priority?'on':'')+'"></i>').join('')+'</span></div>';
    matchGame(p.actions,p.targets,tx('Action','ACTIONS'),tx('負責分配','ASSIGN'),a=>content(a,true),a=>content(a,false),(a,b)=>a===b);break}
   case 'anomaly':{
    const graph=create('div','mg-data-chart');graph.append(create('div','mg-graph-legend','<i></i>'+tx('上限 65','LIMIT 65')));
    graph.append(create('div','mg-limit-line'));
    p.values.forEach((v,i)=>{const el=btn('mg-bar-choice'+(beginner&&p.high.includes(i)?' mg-hint':''),'<span class="mg-bar-track"><i style="height:'+v+'%"></i></span><small>'+String(i+1).padStart(2,'0')+'</small>',tx('資料點','Data point')+' '+(i+1)+' '+v,()=>p.high.includes(i)?setGood('bar'+i,el):setWrong(el));el.dataset.choice=i;graph.append(el)});area.append(graph);break}
   case 'evidence':{
    matchGame(p.evidence,p.targets,tx('線索','EVIDENCE'),tx('原因','CAUSE'),e=>icon(e.e,37)+'<small>'+e[en?'en':'zh'][0]+'</small>',e=>icon(e.c,37)+'<small>'+e[en?'en':'zh'][1]+'</small>',(a,b)=>a===b);break}
   case 'supervisor':{
    const qa=create('div','mg-qa');area.append(qa);
    const renderQ=()=>{qa.replaceChildren();const q=p.questions[state.question];if(!q)return;
     let prompt='',choices=q.choices,view,aria;
     if(q.type==='time'){prompt=tx('哪個時間點異常？','Which data point was abnormal?');qa.append(create('div','mg-question-chart',svgChart(plan.stages[4].values,beginner?[q.answer]:[])));view=x=>icon('chart',29)+'<b>#'+(x+1)+'</b>';aria=x=>tx('資料點','Data point')+' '+(x+1)}
     else if(q.type==='cause'){prompt=tx('此線索指向哪個原因？','Which cause matches?');const e=evidenceDefs.find(x=>x.id===q.answer);qa.append(create('div','mg-question-image',icon(q.clue||e.e,46)));view=x=>{const d=evidenceDefs.find(a=>a.id===x);return icon(d.c,32)+'<small>'+d[en?'en':'zh'][1]+'</small>'};aria=x=>evidenceDefs.find(a=>a.id===x)[en?'en':'zh'][1]}
     else{prompt=tx('這位負責人的優先 Action？','Which was this owner’s priority action?');qa.append(create('div','mg-question-image',icon(ownerIcons[q.owner],44)+'<b>'+owners[q.owner][+en]+'</b>'));view=x=>{const a=plan.stages[3].actions.find(i=>i.id===x);return icon(a.op,32)+'<small>'+owners[a.owner][+en]+'</small>'};aria=x=>owners[plan.stages[3].actions.find(i=>i.id===x).owner][+en]}
     qa.append(create('p','mg-qprompt',tx('追問','QUESTION')+' '+(state.question+1)+'/'+p.questions.length+' · '+prompt));const g=create('div','mg-grid mg-answers');choices.forEach(x=>{const el=btn('mg-card'+(beginner&&x===q.answer?' mg-hint':''),view(x),aria(x),()=>{if(state.locked)return;if(x===q.answer){setGood('q'+state.question,el);state.question++;if(!state.locked)renderQ()}else setWrong(el)});el.dataset.choice=x;g.append(el)});qa.append(g);
    };renderQ();break}
   case 'report':{
    const flow=create('div','mg-report-flow');p.reportOrder.forEach((k,i)=>{const meta=sections.find(x=>x[0]===k),node=create('div','mg-report-slot',icon(k,26)+'<small>'+meta[en?2:1]+'</small>');node.dataset.slot=k;flow.append(node)});area.append(flow);
    const g=create('div','mg-grid mg-report-cards');p.reportChoices.forEach(k=>{const meta=sections.find(x=>x[0]===k),el=btn('mg-card',icon(k,35)+'<span>'+(meta?meta[en?2:1]:tx('舊版','Old'))+'</span>',meta?meta[en?2:1]:tx('舊版','Old'),()=>{if(state.locked)return;const next=p.reportOrder[state.correct];if(k===next){flow.querySelector('[data-slot="'+k+'"]').classList.add('mg-filled');setGood(k,el);flow.querySelectorAll('.mg-current').forEach(x=>x.classList.remove('mg-current'));if(state.correct<p.total)flow.querySelector('[data-slot="'+p.reportOrder[state.correct]+'"]').classList.add('mg-current')}else setWrong(el)});el.dataset.choice=k;g.append(el)});area.append(g);flow.firstElementChild.classList.add('mg-current');break}
   case 'novice':{
    const preview=create('div','mg-preview');const demoRow=create('div','mg-demo-row');const novRow=create('div','mg-demo-row');const observeText=create('strong','mg-observe-title',tx('觀察學長示範','Watch the demonstration'));preview.append(observeText,demoRow,novRow);area.append(preview);
    const makeTile=(k,i,interactive)=>{const el=btn('mg-demo-tile',icon(k,33)+'<small>'+(i+1)+'</small>',tx('步驟','Step')+' '+(i+1)+' '+labelFor(en,k),interactive?()=>{if(state.observe||state.locked)return;if(i===p.wrongAt)setGood('mistake',el);else setWrong(el)}:null);el.disabled=!interactive;el.dataset.choice=i;return el}
    p.demonstration.forEach((k,i)=>demoRow.append(makeTile(k,i,false)));p.novice.forEach((k,i)=>novRow.append(makeTile(k,i,true)));novRow.hidden=true;demoRow.classList.add('mg-demo-observing');
    const stepMs=beginner?650:540,pass=p.demonstration.length*stepMs;
    state.updateObservation=()=>{
      const t=state.revealElapsed*1000;
      if(t<pass){demoRow.querySelectorAll('button').forEach((el,i)=>el.classList.toggle('mg-show',i<=Math.floor(t/stepMs)));return;}
      if(t<pass+420){if(!beginner)demoRow.hidden=true;observeText.textContent=tx('再看新人操作','Watch the new operator');novRow.hidden=false;novRow.classList.add('mg-demo-observing');novRow.querySelectorAll('button').forEach(el=>el.disabled=true);return;}
      if(t<2*pass+420){novRow.querySelectorAll('button').forEach((el,i)=>el.classList.toggle('mg-show',i<=Math.floor((t-pass-420)/stepMs)));return;}
      novRow.classList.remove('mg-demo-observing');novRow.querySelectorAll('button').forEach(el=>el.disabled=false);observeText.textContent=tx('點出做錯的步驟','Tap the incorrect step');state.observe=false;
      if(beginner)novRow.children[p.wrongAt].classList.add('mg-hint')
    };state.updateObservation();break}
   case 'close':{
    const q=create('div','mg-close-task');area.append(q);
    const show=()=>{q.replaceChildren();const it=p.cases[state.question];if(!it)return;const badge=create('div','mg-event-card',icon(it.icon,54)+'<b>'+it.label[+en]+'</b><span>'+icon(it.hint,25)+'</span>');q.append(badge);
     const cat=create('div','mg-close-categories');classDefs.forEach(([ic,z,e],i)=>{const el=btn('mg-card mg-category'+(beginner&&i===it.category?' mg-hint':''),icon(ic,40)+'<b>'+tx(z,e)+'</b>',tx(z,e),()=>{if(state.locked)return;if(i===it.category){setGood(it.id,el);state.question++;if(!state.locked)show()}else setWrong(el)});el.dataset.choice=i;cat.append(el)});q.append(cat);q.append(create('div','mg-case-counter',(state.question+1)+' / '+p.cases.length))};show();break}
  }
  drawTime();tick=setInterval(tickClock,80);
 }
 function drawTime(){
  if(!state||!timeText)return;
  const val=Math.max(0,Math.ceil(state.remaining));const label=state.observe?tx('觀察','WATCH'):val+'s';
  const b=timeText.querySelector('b');if(b.textContent!==label)b.textContent=label;
  timeFill.firstElementChild.style.width=(100*clamp(state.remaining/state.limit,0,1)).toFixed(1)+'%';
  timeFill.classList.toggle('mg-low',state.remaining<state.limit*.25);
 }
 function tickClock(){
  if(disposed||!state||state.locked)return;
  const now=performance.now(),hidden=document.hidden,dt=state.wasHidden||hidden?0:Math.max(0,(now-state.last)/1000);
  state.last=now;state.wasHidden=hidden;if(hidden)return;
  if(state.observe){state.revealElapsed+=dt;state.updateObservation?.();drawTime();return}
  state.remaining=Math.max(0,state.remaining-dt);state.elapsed+=dt;drawTime();
  if(state.remaining<=0)finishStage(true);
 }
 function finishStage(timedOut){
  if(disposed||!state||state.locked)return;state.locked=true;clearTimers();
  const outcome={id:state.p.id,timeLimit:state.limit,...scoreMeetingStage({correct:state.correct,total:state.p.total,mistakes:state.mistakes,timedOut,elapsed:state.elapsed})};outcomes.push(outcome);
  body.querySelectorAll('.mg-puzzle button').forEach(b=>b.disabled=true);
  status(outcome.success?tx('完成！','Complete!'):tx('時間到，繼續下一關','Time up — next task'),outcome.success?'good':'bad');
  if(timedOut)sound('fail');
  const delay=(typeof powerSaving==='function'?powerSaving():powerSaving)?280:520;
  nextTimer=setTimeout(()=>{if(disposed)return;idx++;if(idx<10)renderStage();else finishCampaign()},delay);
 }
 async function finishCampaign(){
  if(disposed||committed||outcomes.length!==10)return;committed=true;clearTimers();
  result={id:'meeting-'+Date.now().toString(36)+'-'+plan.seed.toString(36)+'-'+uniqueSeed().toString(36),seed:plan.seed,theme:plan.theme.id,stageOutcomes:outcomes.map(x=>({...x})),beginner,...gradeMeeting(outcomes,beginner)};
  scaffold();statusBar.hidden=true;body.classList.add('mg-result');
  body.innerHTML='<div class="mg-grade '+(result.grade==='O'?'gold':'')+'">'+icon('medal',39)+'<b>'+result.grade+'</b></div><h2>'+tx(result.passed?'會議結束！':'今日未結案',result.passed?'Meeting finished!':'Unresolved today')+'</h2><div class="mg-result-score">'+result.score.toLocaleString()+' <small>/ 1,000</small></div><div class="mg-score-bars"></div><div class="mg-result-coins" aria-live="polite">'+icon('inbox',24)+' '+tx('結算中…','Saving…')+'</div>';
  const bars=body.querySelector('.mg-score-bars');[['prep','準備度','Preparation'],['analysis','分析力','Analysis'],['execution','執行力','Execution'],['communication','溝通力','Communication']].forEach(([k,z,e])=>{const row=create('div','mg-score-row','<span>'+tx(z,e)+'</span><div><i style="width:'+result.summary[k]+'%"></i></div><b>'+result.summary[k]+'</b>');bars.append(row)});
  const end=btn('mg-main mg-end',icon('clockout',24)+' '+tx('回到會議室','Return to meeting room'),tx('返回','Return'),exit);end.disabled=true;body.append(end);
  status(tx('儲存會議紀錄中','Saving result'));
  let ok=false,receipt=null;header.querySelector('.mg-quit').disabled=true;try{receipt=await commit(result);ok=receipt!==false}catch(e){console.warn('meeting commit failed',e)}
  if(disposed)return;
  const coin=body.querySelector('.mg-result-coins');const paid=Number.isFinite(receipt?.coins)?receipt.coins:result.coins;coin.innerHTML=ok?icon('medal',24)+' +'+paid+' '+tx('遊戲幣','coins'):icon('warning',24)+' '+tx('儲存失敗，不發放獎勵','Save failed; no reward');
  if(ok&&(receipt?.ticket||receipt?.newTitles?.length)){const awards=create('div','mg-rewards');if(receipt.ticket)awards.append(create('div','',icon('inbox',23)+' '+tx('每日首次 A 以上：盲盒券 ×1','Daily first A+: box ticket ×1')));for(const id of receipt.newTitles||[]){const t=MEETING_TITLES.find(x=>x.id===id);if(t)awards.append(create('div','',icon('medal',21)+' '+tx('新稱號：','New title: ')+tx(t.zh,t.en)))}body.insertBefore(awards,end)}
  status(ok?tx('考績已儲存','Result saved'):tx('未能儲存','Not saved'),ok?'good':'bad');end.disabled=false;header.querySelector('.mg-quit').disabled=false;
  if(ok){sound(result.passed?'success':'fail');try{onComplete({...result,award:receipt})}catch(e){console.warn('meeting completion callback',e)}}
 }
 startScreen();return destroy;
}
