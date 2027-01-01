import {CHAR_MAP,GAME_RULES} from './config.js';
export function collectorRate(save){
 const id=save?.selectedChar;
 const stars=Number(save?.unlockedChars?.[id])||0;
 if(!stars||!CHAR_MAP[id])return 0;
 return Math.max(0,Math.min(.2,Number(CHAR_MAP[id].getSkillStats(Math.min(5,Math.max(1,stars))).collectorDiscount)||0));
}
export function discountedPrice(save,base){
 const n=Math.max(0,Math.floor(Number(base)||0));
 // Ceil to whole currency units; prevents a fractional price becoming free.
 return Math.ceil(n*(1-collectorRate(save))-1e-9);
}
export function gachaPrice(save,count){return discountedPrice(save,count===5?GAME_RULES.GACHA_FIVE_COST:GAME_RULES.GACHA_SINGLE_COST)}
export function blindboxPrice(save){return discountedPrice(save,GAME_RULES.BLINDBOX_SINGLE_COST)}

export function successAVLHeal({isLongGame=false,isPerfect=false,mutation=null,upgradeHeal=0,skill={}}={}){
 return (isLongGame?5.5:3.5)+(isPerfect?2:0)+(Number(mutation?.bonusHeal)||0)+(Number(upgradeHeal)||0)+(Number(skill.extraHealPerSuccess)||0);
}
