// Very short visual curtain; no interaction blocking or gameplay time changes.
export function sceneFade(){
 if(typeof document==='undefined'||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches||document.hidden)return;
 const old=document.getElementById('scene-transition-curtain');old?.remove();
 const curtain=document.createElement('div');curtain.id='scene-transition-curtain';curtain.setAttribute('aria-hidden','true');document.body.append(curtain);
 setTimeout(()=>curtain.remove(),400);
}
