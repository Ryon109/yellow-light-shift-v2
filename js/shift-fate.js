// Lock the next shift's fortune to a saved attempt. A wheel click is not a
// new shift by itself; only a genuinely played shift releases the lock.
const IDS=new Set(['normal','quake','smelly','boss','early','happy']);
export function sanitizeShiftFate(raw,shift,diary=[]){
 if(raw&&IDS.has(raw.eventId))return {eventId:raw.eventId,afterHappy:raw.eventId==='normal'&&!!raw.afterHappy};
 if(shift&&shift.mode!=='trainee'&&IDS.has(shift.eventId)&&shift.eventId!=='happy')return {eventId:shift.eventId,afterHappy:false};
 if(Array.isArray(diary)&&diary[0]?.eventId==='happy')return {eventId:'normal',afterHappy:true};
 return null;
}
export function lockFortune(save,roll){
 const old=save.shiftFate;
 if(old&&IDS.has(old.eventId))return {eventId:old.eventId,locked:true,afterHappy:!!old.afterHappy};
 const event=roll();if(!IDS.has(event.id))throw Error('Unknown shift fortune');
 save.shiftFate={eventId:event.id,afterHappy:false};return {eventId:event.id,locked:false,afterHappy:false};
}
export function claimHappyFortune(save){
 if(save.shiftFate?.eventId!=='happy')return false;
 // Persist this transition together with the coin credit, before displaying
 // the reward screen. Another happy can never be rolled immediately.
 save.shiftFate={eventId:'normal',afterHappy:true};return true;
}
export function releaseFortune(save,{isEndless,cleared,elapsedSec,solved}){
 const played=Number(elapsedSec)||0,n=Number(solved)||0;
 const qualified=isEndless?(played>=90&&n>=3):(Boolean(cleared)||(played>=45&&n>=3));
 if(qualified)save.shiftFate=null;
 return qualified;
}
