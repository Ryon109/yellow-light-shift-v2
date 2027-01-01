import {ACCESSORIES} from './config.js';
export const GEAR_ODDS={N:45,R:24,SR:10,UR:2,EX:1,CS:18};
export const NEWYEAR_PITY=60;
export function rollAccessoryReward(save,r=Math.random(),pick=Math.random()){
 const previous=Math.max(0,Math.min(NEWYEAR_PITY-1,Math.floor(Number(save.newYearPity)||0)));
 let tier;
 if(previous>=NEWYEAR_PITY-1)tier='EX';
 else {
   let n=Math.max(0,Math.min(.999999999,r))*100;
   tier=Object.keys(GEAR_ODDS).find(k=>(n-=GEAR_ODDS[k])<0)||'CS';
 }
 save.newYearPity=tier==='EX'?0:Math.min(NEWYEAR_PITY-1,previous+1);
 if(tier==='CS')return {tier,item:null};
 let pool=ACCESSORIES.filter(a=>a.tier===tier&&(tier!=='EX'||a.draw===true));
 if(tier==='EX'){
   const missing=pool.filter(a=>!save.unlockedAccs?.includes(a.id));if(missing.length)pool=missing;
 }
 const pos=Math.min(pool.length-1,Math.floor(Math.max(0,Math.min(.999999999,pick))*pool.length));
 return {tier,item:pool[pos]||null};
}
