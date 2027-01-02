import {GAME_RULES} from './config.js';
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
export function showWheel(event,done,{locked=false,afterHappy=false}={}){
 const {root,panel}=overlay('值班命運輪盤');const wheel=element('div','shift-wheel'),pointer=element('div','shift-pointer','▼');
 let angle=0;const colors=['#76bca0','#f0bd64','#ba86b9','#ec8585','#8bc5e1','#ffdf75'];const stops=[];
 SHIFT_EVENTS.forEach((e,i)=>{const end=angle+e.rate*3.6;stops.push(`${colors[i]} ${angle}deg ${end}deg`);const l=element('span','wheel-label',e.icon);l.style.setProperty('--angle',`${(angle+end)/2}deg`);wheel.append(l);angle=end});wheel.style.background=`conic-gradient(${stops.join(',')})`;
 const wrap=element('div','wheel-wrap');wrap.append(pointer,wheel);panel.append(wrap);const status=element('div','shift-status',locked?'本班命運已鎖定，完成值班後可再轉':'命運轉動中…');panel.append(status);const legend=element('div','shift-legend');SHIFT_EVENTS.forEach(e=>legend.append(element('span','',`${e.icon} ${e.name} ${e.rate}%`)));panel.append(legend);
 const button=element('button','shift-btn','開始值班');button.disabled=true;panel.append(button);let finished=false;const i=SHIFT_EVENTS.indexOf(event),mid=SHIFT_EVENTS.slice(0,i).reduce((s,e)=>s+e.rate*3.6,0)+event.rate*1.8;requestAnimationFrame(()=>requestAnimationFrame(()=>wheel.style.transform=`rotate(${1800-mid}deg)`));
 setTimeout(()=>{status.textContent=`${event.icon} ${event.name}｜${event.desc}`+(locked?' · 本班已鎖定':'')+(afterHappy?'（幸福日獎勵已領取，完成值班後再轉）':'');button.textContent=event.id==='happy'?'領取獎勵':'開始值班';button.disabled=false;if(event.id==='happy')panel.classList.add('shift-happy')},2500);
 button.onclick=()=>{if(finished)return;finished=true;root.remove();done()};
}
export function showHappy(done){const {root,panel}=overlay('🌈 賀喜！今天不用值班啦！');panel.classList.add('shift-happy');panel.append(element('div','happy-coins',`🪙 +${HAPPY_COINS}`),element('p','','十連抽扭蛋幣'),element('p','','今天最大的貢獻，就是沒有進 FAB。'));const b=element('button','shift-btn','返回主畫面');panel.append(b);b.onclick=()=>{root.remove();done?.()}}
export function recordDiary(s,run,result){if(!Array.isArray(s.shiftDiary))s.shiftDiary=[];s.shiftDiary.unshift({date:new Date().toISOString(),char:run.charDef?.name||'',eventId:run.eventId||'normal',mode:run.mode,solved:run.solved||0,failed:run.failed||0,usedItems:run.usedItems||0,...result});s.shiftDiary=s.shiftDiary.slice(0,50)}
export function showDiary(entries=[]){const {root,panel}=overlay('📓 值班日記');const list=element('div','diary-list');panel.append(list);if(!entries.length)list.append(element('p','','還沒有值班紀錄'));for(const d of entries){const e=SHIFT_EVENTS.find(e=>e.id===d.eventId)||SHIFT_EVENTS[0],card=element('article','diary-card'+(e.id==='happy'?' diary-gold':''));card.append(element('strong','',`${d.mode==='trainee'?'新人跟值':e.icon+' '+e.name} · ${d.char||''}`),element('small','',new Date(d.date).toLocaleString()),element('p','',`考績 ${d.grade}｜分數 ${d.finalScore||0}｜扭蛋幣 +${d.earnedCoins||0}`),element('p','',`處理 Alarm ${d.solved||0}｜失敗 ${d.failed||0}｜道具使用 ${d.usedItems||0}`),element('p','',e.id==='happy'?'今天最大的貢獻，就是沒有進 FAB。':d.cleared?'長官評語：辛苦了，下次繼續。':'長官評語：請補交報告。'));if(d.incidentTitle)card.append(element('p','','連鎖事故：'+d.incidentTitle+'｜'+d.incidentResult));list.append(card)}const b=element('button','shift-btn','關閉');panel.append(b);b.onclick=()=>root.remove()}
export const SLOGANS=['十萬青年十萬肝，輪班救台灣。','6S 人人有責，工具用完記得歸位。','遇到問題不要找藉口，要找 MAE。','今天的 Alarm，是明天的經驗。','沒有修不好的機台，只有還沒來的 CS。','有問題提出來，但不要製造我的問題。','辛苦是暫時的，輪班是長期的。','公司是我家，但我想回家。','能力越強，Alarm 越多。','不要只會發現問題，要會發 Mail。','你以為你在值班，其實是機台在值你。','這個問題很簡單，為什麼還沒解決？','我不是要追究責任，我只是想知道是誰。','平安進 FAB，準時出 FAB。'];
export const SECRET_SLOGANS=['據說有人抽到幸福日，至今仍未回來。','本廠禁止攜帶靈魂以外的異物。','OHT 不提供人員接送服務。','如果機台開始跟你說話，請立即下哨。'];
export function initMarquee(){const bar=document.getElementById('fab-marquee'),text=document.getElementById('fab-marquee-text');if(!bar||!text)return;const toggle=document.getElementById('btn-marquee');let enabled=true;try{enabled=localStorage.getItem('fab-marquee')!=='off'}catch{}function sync(){bar.hidden=!enabled;bar.style.display=enabled?'':'none';if(toggle)toggle.textContent=enabled?'📢 跑馬燈：開':'📢 跑馬燈：關'}if(toggle)toggle.onclick=()=>{enabled=!enabled;try{localStorage.setItem('fab-marquee',enabled?'on':'off')}catch{}sync();if(enabled)next()};sync();function next(){const pool=Math.random()<.03?SECRET_SLOGANS:SLOGANS;text.textContent=pool[Math.floor(Math.random()*pool.length)];text.classList.remove('marquee-motion');void text.offsetWidth;text.classList.add('marquee-motion')}next();text.addEventListener('animationend',next);setInterval(()=>{if(matchMedia('(prefers-reduced-motion: reduce)').matches)next()},12000)}
