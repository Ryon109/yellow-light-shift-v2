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
 {id:'snorlax',name:'這是卡比獸？',en:'Is that Snorlax?',tag:'佛系重開機',quote:'Zen reboot.'},
 {id:'acheng',name:'阿程',en:'A-Cheng',tag:'傳說準時下班',quote:'Legendary on-time departure.',hidden:true}
];
const count=(v,max=99999)=>Math.max(0,Math.min(max,Math.floor(Number(v)||0)));
const ids=new Set(FIGURES.map(x=>x.id));
export function sanitizeBlindbox(raw){
 const r=raw&&typeof raw==='object'?raw:{};
 const owned=Object.fromEntries(FIGURES.map(f=>[f.id,count(r.owned?.[f.id])]).filter(([,v])=>v>0));
 const pending=r.pending&&ids.has(r.pending.id)?{id:r.pending.id,stage:['delivered','torn','peek'].includes(r.pending.stage)?r.pending.stage:'delivered'}:null;
 return {tickets:raw==null?1:count(r.tickets),owned,pending,total:Math.max(count(r.total),Object.values(owned).reduce((a,b)=>a+b,0)),last:r.last&&ids.has(r.last)?r.last:null};
}
export function awardShiftTicket(save,{cleared,isEndless,elapsedSec}){
 if((!isEndless&&cleared)||(isEndless&&elapsedSec>=90)){
  save.blindbox.tickets=count(save.blindbox.tickets+1);return true;
 }
 return false;
}
export function beginBox(save,random=Math.random,{pay=false}={}){
 const b=save.blindbox;if(b.pending)return b.pending;
 if(!b.tickets){
  if(!pay)return null;
  const price=blindboxPrice(save);
  if((Number(save.coins)||0)<price)return null;
  save.coins-=price;
 }else b.tickets--;
 // Fixed, disclosed probabilities: hidden 2%; common types each 12.25%.
 const r=Math.max(0,Math.min(.999999999,random()));
 const id=FIGURES[r<.02?8:Math.min(7,Math.floor((r-.02)/.1225))].id;
 b.pending={id,stage:'delivered'};return b.pending;
}
export function setBoxStage(save,stage){
 const p=save.blindbox.pending;
 if(!p)return false;
 if((p.stage==='delivered'&&stage==='torn')||(p.stage==='torn'&&stage==='peek')){p.stage=stage;return true}return false;
}
export function finishBox(save){
 const b=save.blindbox,p=b.pending;if(!p||p.stage!=='peek')return null;
 const duplicate=!!b.owned[p.id];b.owned[p.id]=count((b.owned[p.id]||0)+1);b.total=count(b.total+1);b.last=p.id;b.pending=null;return {id:p.id,duplicate};
}
