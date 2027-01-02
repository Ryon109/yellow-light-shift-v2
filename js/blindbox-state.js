import {SNACK_FIGURES} from './snack-figures.js';
import {blindboxPrice} from './crew-perks.js';
// Independent cosmetic collection. One earned ticket per completed standard shift,
// or an endless run of >=90 s. Earned game coins may pay for a box; no real money. Cosmetic only.
export const FIGURES=[
 {id:'ahuang',name:'阿黃',en:'A-Huang',tag:'只想下班',quote:'I just want to clock out.'},
 {id:'ayou',name:'阿祐',en:'A-You',tag:'救火中',quote:'Always firefighting.'},
 {id:'atu',name:'凸槌阿塗',en:'A-Tu',tag:'年資很深而已',quote:'Seniority, nothing else.'},
 {id:'dakoa',name:'大摳仔',en:'Da-Kou',tag:'這個叫 MAE 做',quote:'Ask MAE to do it.'},
 {id:'ada',name:'雷包新人阿達',en:'Rookie A-Da',tag:'學長先不要下班',quote:'Please don’t leave yet.'},
 {id:'alin',name:'阿霖',en:'A-Lin',tag:'巨集大師',quote:'Macro master.'},
 {id:'ahan',name:'背鍋俠阿翰',en:'A-Han',tag:'好啦我扛',quote:'Fine, I’ll take the blame.'},
 {id:'snorlax',name:'愛睏同事',en:'Sleepy Coworker',tag:'佛系重開機',quote:'Zen reboot.'},
 {id:'acheng',name:'阿程',en:'A-Cheng',tag:'傳說準時下班',quote:'Legendary on-time departure.',hidden:true}
];
export const STORE_FIGURES=[{"id":"s03_convenience","name":"載具問到飽","en":"Receipt Scanner","tag":"超商店員｜載具會員嗎？","quote":"Digital receipt or member ID?","actor":"alin","hidden":false},{"id":"s03_tea","name":"去冰但不能少","en":"No Ice, Full Cup","tag":"手搖飲店員｜微糖去冰，謝謝。","quote":"Light sugar, no ice, please.","actor":"ada","hidden":false},{"id":"s03_breakfast","name":"帥哥認證員","en":"Certified Handsome","tag":"早餐店店員｜帥哥！蛋餅好了！","quote":"Handsome! Your omelet is ready!","actor":"ahan","hidden":false},{"id":"s03_fried","name":"雞排不切派","en":"Uncut Chicken Steak","tag":"雞排店店員｜雞排要切嗎？","quote":"Want that chicken steak cut?","actor":"snorlax","hidden":false},{"id":"s03_coffee","name":"社畜續命員","en":"Overtime Lifeline","tag":"咖啡店店員｜冰美式，去上班。","quote":"Iced americano, then back to work.","actor":"acheng","hidden":false},{"id":"s03_parcel","name":"末三碼警察","en":"Last Three Digits Police","tag":"超商取貨店員｜姓名末三碼！","quote":"Name and last three digits!","actor":"dakoa","hidden":false},{"id":"s03_hotpot","name":"補湯小隊長","en":"Broth Patrol Captain","tag":"火鍋店店員｜湯底幫你補囉！","quote":"Let me top up your soup!","actor":"ayou","hidden":false},{"id":"s03_bookshop","name":"拆封不得","en":"Do Not Unwrap","tag":"書店店員｜可以看，但不要拆。","quote":"You can look, but don’t unwrap it.","actor":"ahuang","hidden":false},{"id":"s03_manager","name":"全能代班店長","en":"All-Purpose Stand-In Manager","tag":"隱藏款・萬能代班店長｜都我來，直接打烊。","quote":"I’ll do it all. We’re closing!","actor":"atu","hidden":true}];
export const SERIES={series1:FIGURES,series2:SNACK_FIGURES,series3:STORE_FIGURES};
export const seriesFor=id=>Object.keys(SERIES).find(k=>SERIES[k].some(f=>f.id===id))||"series1";
export const figuresFor=series=>Object.hasOwn(SERIES,series)?SERIES[series]:FIGURES;
export const allFigures=()=>Object.values(SERIES).flat();
export const completeSet=(owned,series)=>figuresFor(series).filter(f=>!f.hidden).every(f=>Number(owned?.[f.id])>0);
const count=(v,max=99999)=>Math.max(0,Math.min(max,Math.floor(Number(v)||0)));
const ids=new Set(allFigures().map(x=>x.id));
export function sanitizeBlindbox(raw){
 const r=raw&&typeof raw==='object'?raw:{};
 const owned=Object.fromEntries(allFigures().map(f=>[f.id,count(r.owned?.[f.id])]).filter(([,v])=>v>0));
 const pending=r.pending&&ids.has(r.pending.id)?{id:r.pending.id,series:seriesFor(r.pending.id),stage:['delivered','torn','peek'].includes(r.pending.stage)?r.pending.stage:'delivered'}:null;
 return {tickets:raw==null?1:count(r.tickets),owned,pending,total:Math.max(count(r.total),Object.values(owned).reduce((a,b)=>a+b,0)),seriesTotals:Object.fromEntries(Object.entries(SERIES).map(([key,figs])=>[key,Math.max(count(r.seriesTotals?.[key]??(key==='series1'&&!r.seriesTotals?r.total:0)),figs.reduce((n,f)=>n+(owned[f.id]||0),0))])),last:r.last&&ids.has(r.last)?r.last:null};
}
export function awardShiftTicket(save,{cleared,isEndless,elapsedSec}){
 if((!isEndless&&cleared)||(isEndless&&elapsedSec>=90)){
  save.blindbox.tickets=count(save.blindbox.tickets+1);return true;
 }
 return false;
}
export function beginBox(save,random=Math.random,{pay=false,series='series1'}={}){
 const b=save.blindbox;if(b.pending)return b.pending;
 if(!b.tickets){
  if(!pay)return null;
  const price=blindboxPrice(save);
  if((Number(save.coins)||0)<price)return null;
  save.coins-=price;
 }else b.tickets--;
 // Fixed, disclosed probabilities: hidden 2%; common types each 12.25%.
 const r=Math.max(0,Math.min(.999999999,random()));
 const pool=figuresFor(series);const id=pool[r<.02?8:Math.min(7,Math.floor((r-.02)/.1225))].id;
 b.pending={id,series:seriesFor(id),stage:'delivered'};return b.pending;
}
export function setBoxStage(save,stage){
 const p=save.blindbox.pending;
 if(!p)return false;
 if((p.stage==='delivered'&&stage==='torn')||(p.stage==='torn'&&stage==='peek')){p.stage=stage;return true}return false;
}
export function finishBox(save){
 const b=save.blindbox,p=b.pending;if(!p||p.stage!=='peek')return null;
 const duplicate=!!b.owned[p.id],refund=duplicate?50:0;if(duplicate)save.coins=Math.max(0,Math.floor(Number(save.coins)||0))+refund;else b.owned[p.id]=1;const series=seriesFor(p.id);b.total=count(b.total+1);b.seriesTotals=b.seriesTotals||{series1:0,series2:0,series3:0};b.seriesTotals[series]=count((b.seriesTotals[series]||0)+1);b.last=p.id;b.pending=null;return {id:p.id,series,duplicate,refund};
}
