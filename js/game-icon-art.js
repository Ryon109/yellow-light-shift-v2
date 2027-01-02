// Local exclusive raster icons; keep the original text node in place for locale,
// accessible names and code that reads textContent. All artwork is offline.
const base = new URL('../assets/ui-icons/', import.meta.url);
const currencyIcons = {
  '🪙':'coin','🎟':'ticket','🎫':'ticket','📦':'box','🎡':'wheel',
  '🎁':'gift','🔧':'support','🏆':'trophy','📓':'diary','🎰':'capsule',
};
const wheelIcons = {'🟢':'normal','🫨':'quake','💩':'stink','👀':'boss','🌈':'happy'};
const selector = '#modal-blindbox,#modal-gacha,#modal-shop,#modal-daily,#modal-ach,#modal-result,#modal-changelog,#modal-update-news,#game-toast,.shift-overlay,.mg-rewards';
const wrappers=new WeakMap();
function mapFor(el){
 if(el.closest('#bb-tab-delivery')) return {...currencyIcons,'📦':'hoist'};
 if(el.closest('#bb-tab-office')) return {...currencyIcons,'🖥':'shelf'};
 if(el.closest('.shift-overlay')) return {...currencyIcons,...wheelIcons};
 return currencyIcons;
}
function populate(visible, value, map){
 const arr=[];let text='';
 const flush=()=>{if(text){const s=document.createElement('fab-art-chunk');s.className='fab-art-chunk';s.dataset.label=text;arr.push(s);text='';}};
 for(const char of value){
  if(char==='\uFE0F'||char==='\uFE0E')continue;
  const key=map[char];
  if(!key){text+=char;continue;}
  flush();const icon=document.createElement('fab-art-glyph');icon.className='fab-art-glyph';icon.style.backgroundImage='url("'+new URL(key+'.webp',base).href+'")';arr.push(icon);
 }
 flush();visible.replaceChildren(...arr);
}
function enhance(node) {
 const old=wrappers.get(node);
 if(old){populate(old.visible,node.data,old.map);return;}
 const parent=node.parentElement;
 if(!parent||!parent.closest(selector)||parent.closest('.fab-art-line,script,style,textarea,input,code,pre,svg,canvas,[data-no-fab-icons]'))return;
 const map=mapFor(parent);
 if(![...node.data].some(c=>Object.hasOwn(map,c)))return;
 const line=document.createElement('fab-art-line');line.className='fab-art-line';
 const origin=document.createElement('fab-art-origin');origin.className='fab-art-origin';
 const visible=document.createElement('fab-art-visible');visible.className='fab-art-visible';visible.setAttribute('aria-hidden','true');visible.dataset.noI18n='';
 // Move the original Text without modifying its content or identity, for translation.
 node.before(line);line.append(origin,visible);origin.append(node);
 wrappers.set(node,{visible,map});populate(visible,node.data,map);
}
function visit(node){
 if(node.nodeType===3){enhance(node);return;}
 if(node.nodeType!==1||node.closest('.fab-art-line,script,style,textarea,input,code,pre,svg,canvas,[data-no-fab-icons]'))return;
 if(!node.closest(selector)&&!node.querySelector(selector))return;
 const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
 const items=[];let t;while((t=walker.nextNode()))items.push(t);
 items.forEach(enhance);
}
// Single observer handles re-rendered shop/box counters and wheel results; no polling.
function init(){
 document.querySelectorAll(selector).forEach(visit);
 const observer=new MutationObserver(records=>{
  for(const r of records){
   if(r.type==='characterData')enhance(r.target);
   else r.addedNodes.forEach(visit);
  }
 });
 observer.observe(document.body,{subtree:true,characterData:true,childList:true});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
