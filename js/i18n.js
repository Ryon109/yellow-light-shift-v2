import {EN} from './i18n-dict.js';
const KEY='fab-ui-language-v1';
let lang='zh-Hant';
try { if(localStorage.getItem(KEY)==='en')lang='en'; } catch {}
// Translation is confined to presentation, never save IDs or gameplay values.
const entries=Object.entries(EN).sort((a,b)=>b[0].length-a[0].length);
const lookup=new Map(entries);
const re=new RegExp(entries.map(([s])=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'g');
export function tr(value){
 if(typeof value!=='string'||lang!=='en'||!/[\u3400-\u9fff]/.test(value))return value;
 return value.replace(re,s=>lookup.get(s)).replace(/[、，]/g,', ').replace(/（/g,' (').replace(/）/g,')').replace(/：/g,': ').replace(/。/g,'.').replace(/！/g,'!').replace(/？/g,'?').replace(/；/g,'; ');
}
const texts=new WeakMap(),attrs=new WeakMap();
const skip='script,style,textarea,select,input,code,pre,[data-no-i18n]';
const names=['title','aria-label','placeholder','alt'];
function renderText(node){
 if(!node.parentElement||node.parentElement.closest(skip))return;
 const current=node.data,old=texts.get(node);
 if(!old&&!/[\u3400-\u9fff]/.test(current))return;
 const source=old&&current===old.rendered?old.source:current;
 const rendered=tr(source);
 texts.set(node,{source,rendered});if(rendered!==current)node.data=rendered;
}
function renderAttr(el){
 if(!el||el.closest('script,style,[data-no-i18n]'))return;
 let record=attrs.get(el);if(!record){record={};attrs.set(el,record)}
 for(const a of names){if(!el.hasAttribute(a))continue;const current=el.getAttribute(a),old=record[a];
 if(!old&&!/[\u3400-\u9fff]/.test(current))continue;
 const source=old&&current===old.rendered?old.source:current,rendered=tr(source);record[a]={source,rendered};if(rendered!==current)el.setAttribute(a,rendered);}
}
function walk(node){
 if(node.nodeType===3){renderText(node);return}
 if(node.nodeType!==1)return;
 if(node.matches('script,style,[data-no-i18n]'))return;
 renderAttr(node);
 const w=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode()))renderText(n);
 node.querySelectorAll('[title],[aria-label],[placeholder],[alt]').forEach(renderAttr);
}
let observer;
function repaint(){
 observer?.disconnect();document.documentElement.lang=lang;walk(document.documentElement);
 const b=document.getElementById('language-toggle');if(b){b.textContent=lang==='en'?'繁中':'EN';b.setAttribute('aria-label',lang==='en'?'Switch to Traditional Chinese':'Switch to English');}
 observer?.observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:names});
}
export function initLanguage(){
 observer=new MutationObserver(records=>{for(const r of records){if(r.type==='characterData')renderText(r.target);else if(r.type==='attributes')renderAttr(r.target);else r.addedNodes.forEach(walk);}});
 const b=document.getElementById('language-toggle');b?.addEventListener('click',()=>{lang=lang==='en'?'zh-Hant':'en';try{localStorage.setItem(KEY,lang)}catch{}repaint();});
 repaint();
 // Localize subsequent canvas text and native confirmation prompts. Existing textures may need reload.
 const proto=window.CanvasRenderingContext2D?.prototype;
 if(proto){for(const method of ['fillText','strokeText','measureText']){const original=proto[method];if(original)proto[method]=function(value,...args){return original.call(this,tr(value),...args)}}}
 for(const method of ['confirm','alert']){const original=window[method].bind(window);window[method]=value=>original(tr(value));}
}
