import {GAME_RULES} from './config.js';
import {getSave} from './storage.js';
export const SHIFT_EVENTS=[
 {id:'normal',name:'普通值班日',rate:48,icon:'🟢',desc:'一般難度',coinMult:1,scoreMult:1},
 {id:'quake',name:'地震了！救機台喔！',rate:15,icon:'🫨',desc:'開場 3 Alarm｜加班費：幣×1.4、分×1.15',coinMult:1.4,scoreMult:1.15,negative:true},
 {id:'smelly',name:'手臭的班頭',rate:15,icon:'💩',desc:'關卡難度提升｜加班費：幣×1.35、分×1.15',coinMult:1.35,scoreMult:1.15,negative:true},
 {id:'boss',name:'長官出沒',rate:10,icon:'👀',desc:'基礎難度提升｜加班費：幣×1.3、分×1.1',coinMult:1.3,scoreMult:1.1,negative:true},
 {id:'early',name:'提早下班日',rate:9,icon:'🎁',desc:'開場每種道具各送一個',coinMult:1,scoreMult:1},
 {id:'happy',name:'幸福日',rate:3,icon:'🌈',desc:'直接下哨＋十連抽扭蛋幣',coinMult:1,scoreMult:1}
];
export const HAPPY_COINS=2*GAME_RULES.GACHA_FIVE_COST;
export function rollShift(r=Math.random(),safeMode=false){
 // Keep Happiness Day at exactly 3%, even when the charm excludes negative events.
 if(r>=.97)return SHIFT_EVENTS.find(e=>e.id==='happy');
 const pool=SHIFT_EVENTS.filter(e=>e.id!=='happy'&&(!safeMode||!e.negative));
 const total=pool.reduce((s,e)=>s+e.rate,0);
 let n=(r/.97)*total;
 return pool.find(e=>(n-=e.rate)<0)||pool.at(-1);
}
function element(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el}
function overlay(title){const root=element('div','modal-backdrop shift-overlay'),panel=element('section','shift-panel');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.append(element('h2','',title));root.append(panel);document.body.append(root);return {root,panel}}
// Only the reveal UI changed: the caller has already persisted the event.
// Keep the export name for older callers; no outcome randomness lives here.
const TICKET_COLORS={
 normal:['#2a9a79','#e0f7e9','01'],
 quake:['#c46b12','#fff0da','02'],
 smelly:['#9460b0','#f4e8ff','03'],
 boss:['#c73f51','#ffe3e7','04'],
 early:['#277eaf','#e0f3ff','05'],
 happy:['#a87713','#fff3bd','★']
};
export function showWheel(event,done,{locked=false,afterHappy=false}={}){
 const {root,panel}=overlay('值班獎籤');
 panel.classList.add('shift-ticket-panel');
 const heading=panel.querySelector('h2');heading.id='shift-ticket-heading';panel.setAttribute('aria-labelledby',heading.id);
 const low=Boolean(getSave().powerSaving)||matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(low)panel.classList.add('ticket-low-motion');
 const subtitle=element('p','shift-ticket-sub',locked?'本班獎籤已鎖定，完成值班才能換一張。':'一人一籤，今天是福是禍？');panel.append(subtitle);
 const stage=element('div','shift-ticket-stage');stage.dataset.phase='idle';panel.append(stage);
 const box=element('button','shift-draw-box');box.type='button';box.setAttribute('aria-label','從獎籤箱抽一張');
 const lid=element('span','shift-box-lid');const slot=element('span','shift-box-slot');lid.append(slot);
 const face=element('span','shift-box-face');face.append(element('span','shift-box-brand','值班獎籤'));
 const icon=element('img','shift-box-art');icon.src=new URL('../assets/ui-icons/ticket.webp',import.meta.url);icon.alt='';icon.draggable=false;face.append(icon,element('span','shift-box-label','一人一籤'));
 box.append(lid,face);stage.append(box);
 const card=element('div','shift-prize-ticket');card.hidden=true;stage.append(card);
 const ink=element('div','shift-prize-ink');ink.setAttribute('aria-hidden','true');card.append(ink);
 const [color,tint,number]=TICKET_COLORS[event.id]||TICKET_COLORS.normal;
 ink.style.setProperty('--ticket-color',color);ink.style.setProperty('--ticket-tint',tint);
 ink.append(element('small','shift-ticket-serial','值班獎籤 · '+number));
 const prizeIcon=element('span','shift-prize-icon',event.icon);ink.append(prizeIcon,element('strong','shift-prize-name',event.name));
 ink.append(element('p','shift-prize-desc',event.desc));
 const peel=element('button','shift-ticket-peel');peel.type='button';peel.disabled=true;peel.setAttribute('aria-label','向右撕開獎籤封紙');
 peel.append(element('span','shift-paper-pattern'),element('span','shift-paper-tab','撕 ⟶'),element('span','shift-paper-mark','保密封條'),element('span','shift-paper-caption','向右慢慢撕開'));
 card.append(peel);
 const meter=element('progress','shift-tear-meter');meter.max=100;meter.value=0;meter.hidden=true;meter.setAttribute('aria-label','撕紙進度');panel.append(meter);
 const status=element('p','shift-ticket-status','點一下獎籤箱，抽出今天的獎籤。');status.setAttribute('role','status');status.setAttribute('aria-live','polite');panel.append(status);
 const action=element('button','shift-btn shift-ticket-action','抽一張獎籤');action.type='button';panel.append(action);
 const odds=element('details','shift-ticket-odds');odds.append(element('summary','','原始機率（不變）'));
 const list=element('div','shift-ticket-legend');SHIFT_EVENTS.forEach(e=>{
  const row=element('div','shift-ticket-odds-row');row.style.setProperty('--ticket-color',TICKET_COLORS[e.id][0]);
  row.append(element('i','shift-ticket-dot'),element('span','',e.icon+' '+e.name),element('b','',e.rate+'%'));list.append(row);
 });odds.append(list);panel.append(odds);
 let phase='idle',progress=0,finished=false,timer=0,pointer=null,moved=false,suppressUntil=0;
 const setPhase=p=>{phase=p;stage.dataset.phase=p};
 function updateProgress(p){progress=Math.max(progress,Math.min(1,Math.max(0,p)));card.style.setProperty('--tear',progress*100+'%');meter.value=Math.round(progress*100)}
 function reveal(){
  if(phase!=='tearing')return;clearTimeout(timer);updateProgress(1);setPhase('revealed');
  peel.hidden=true;peel.disabled=true;ink.removeAttribute('aria-hidden');meter.hidden=true;
  status.textContent=(locked?'本班已鎖定。':'開籤完成。')+(afterHappy?' 幸福日獎勵已領取，完成值班才能再抽。':'');
  action.textContent=event.id==='happy'?'領取獎勵':'開始值班';action.disabled=false;action.focus({preventScroll:true});
  if(event.id==='happy')panel.classList.add('shift-ticket-happy');
 }
 function autoTear(){
  if(phase!=='tear')return;setPhase('tearing');peel.disabled=true;action.disabled=true;status.textContent='正在撕開封紙…';
  const duration=low?180:Math.max(230,Math.round((1-progress)*1250));
  peel.style.transition='clip-path '+duration+'ms linear';updateProgress(1);
  timer=setTimeout(reveal,duration+40);
 }
 function draw(){
  if(phase!=='idle')return;setPhase('drawing');box.disabled=true;action.disabled=true;card.hidden=false;status.textContent='獎籤抽出來了…';
  timer=setTimeout(()=>{
   if(phase!=='drawing')return;setPhase('tear');meter.hidden=false;peel.disabled=false;
   action.textContent='慢慢撕開封紙';action.disabled=false;status.textContent='拖著封條向右撕，或按下方按鈕。';peel.focus({preventScroll:true});
  },low?80:570);
 }
 function proceed(){
  if(phase!=='revealed'||finished)return;finished=true;clearTimeout(timer);root.remove();done?.();
 }
 box.onclick=draw;
 action.onclick=()=>{if(phase==='idle')draw();else if(phase==='tear')autoTear();else if(phase==='revealed')proceed()};
 peel.onclick=e=>{if(e.detail===0||performance.now()>suppressUntil)autoTear()};
 peel.addEventListener('pointerdown',e=>{
  if(phase!=='tear'||!e.isPrimary)return;
  pointer={id:e.pointerId,x:e.clientX,p:progress,width:card.getBoundingClientRect().width};moved=false;
  try{peel.setPointerCapture(e.pointerId)}catch{}
 });
 peel.addEventListener('pointermove',e=>{
  if(!pointer||e.pointerId!==pointer.id||phase!=='tear')return;
  if(Math.abs(e.clientX-pointer.x)<5&&!moved)return;
  moved=true;e.preventDefault();updateProgress(pointer.p+(e.clientX-pointer.x)/Math.max(1,pointer.width*.85));
  if(progress>=.96){pointer=null;suppressUntil=performance.now()+450;autoTear()}
 });
 function finishDrag(e){if(!pointer||e.pointerId!==pointer.id)return;pointer=null;if(moved){suppressUntil=performance.now()+450;if(progress>=.9)autoTear()}}
 peel.addEventListener('pointerup',finishDrag);peel.addEventListener('pointercancel',finishDrag);peel.addEventListener('lostpointercapture',finishDrag);
 panel.addEventListener('keydown',e=>{
  if(e.key!=='Tab')return;
  const buttons=[...panel.querySelectorAll('button:not([disabled]),summary')].filter(x=>!x.closest('[hidden]')&&x.getClientRects().length);
  if(!buttons.length)return;const first=buttons[0],last=buttons.at(-1);
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
 });
 action.focus({preventScroll:true});
}
export function showHappy(done){const {root,panel}=overlay('🌈 賀喜！今天不用值班啦！');panel.classList.add('shift-happy');panel.append(element('div','happy-coins',`🪙 +${HAPPY_COINS}`),element('p','','十連抽扭蛋幣'),element('p','','今天最大的貢獻，就是沒有進 FAB。'));const b=element('button','shift-btn','返回主畫面');panel.append(b);b.onclick=()=>{root.remove();done?.()}}
export function recordDiary(s,run,result){if(!Array.isArray(s.shiftDiary))s.shiftDiary=[];s.shiftDiary.unshift({date:new Date().toISOString(),char:run.charDef?.name||'',eventId:run.eventId||'normal',mode:run.mode,solved:run.solved||0,failed:run.failed||0,usedItems:run.usedItems||0,...result});s.shiftDiary=s.shiftDiary.slice(0,50)}
export function showDiary(entries=[]){const {root,panel}=overlay('📓 值班日記');const list=element('div','diary-list');panel.append(list);if(!entries.length)list.append(element('p','','還沒有值班紀錄'));for(const d of entries){const e=SHIFT_EVENTS.find(e=>e.id===d.eventId)||SHIFT_EVENTS[0],card=element('article','diary-card'+(e.id==='happy'?' diary-gold':''));card.append(element('strong','',`${d.mode==='trainee'?'新人跟值':e.icon+' '+e.name} · ${d.char||''}`),element('small','',new Date(d.date).toLocaleString()),element('p','',`考績 ${d.grade}｜分數 ${d.finalScore||0}｜扭蛋幣 +${d.earnedCoins||0}`),element('p','',`處理 Alarm ${d.solved||0}｜失敗 ${d.failed||0}｜道具使用 ${d.usedItems||0}`),element('p','',e.id==='happy'?'今天最大的貢獻，就是沒有進 FAB。':d.cleared?'長官評語：辛苦了，下次繼續。':'長官評語：請補交報告。'));if(d.incidentTitle)card.append(element('p','','連鎖事故：'+d.incidentTitle+'｜'+d.incidentResult));list.append(card)}const b=element('button','shift-btn','關閉');panel.append(b);b.onclick=()=>root.remove()}
export const SLOGANS=['十萬青年十萬肝，輪班救台灣。','6S 人人有責，工具用完記得歸位。','遇到問題不要找藉口，要找 MAE。','今天的 Alarm，是明天的經驗。','沒有修不好的機台，只有還沒來的 CS。','有問題提出來，但不要製造我的問題。','辛苦是暫時的，輪班是長期的。','公司是我家，但我想回家。','能力越強，Alarm 越多。','不要只會發現問題，要會發 Mail。','你以為你在值班，其實是機台在值你。','這個問題很簡單，為什麼還沒解決？','我不是要追究責任，我只是想知道是誰。','平安進 FAB，準時出 FAB。'];
export const SECRET_SLOGANS=['據說有人抽到幸福日，至今仍未回來。','本廠禁止攜帶靈魂以外的異物。','OHT 不提供人員接送服務。','如果機台開始跟你說話，請立即下哨。'];
export function initMarquee(){const bar=document.getElementById('fab-marquee'),text=document.getElementById('fab-marquee-text');if(!bar||!text)return;const toggle=document.getElementById('btn-marquee');let enabled=true;try{enabled=localStorage.getItem('fab-marquee')!=='off'}catch{}function sync(){bar.hidden=!enabled;bar.style.display=enabled?'':'none';if(toggle)toggle.textContent=enabled?'📢 跑馬燈：開':'📢 跑馬燈：關'}if(toggle)toggle.onclick=()=>{enabled=!enabled;try{localStorage.setItem('fab-marquee',enabled?'on':'off')}catch{}sync();if(enabled)next()};sync();function next(){const pool=Math.random()<.03?SECRET_SLOGANS:SLOGANS;text.textContent=pool[Math.floor(Math.random()*pool.length)];text.classList.remove('marquee-motion');void text.offsetWidth;text.classList.add('marquee-motion')}next();text.addEventListener('animationend',next);setInterval(()=>{if(matchMedia('(prefers-reduced-motion: reduce)').matches)next()},12000)}
