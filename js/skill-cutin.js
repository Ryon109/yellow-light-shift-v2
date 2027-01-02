// One lightweight, non-interactive character cut-in, on genuine skill activation only.
import {getSave} from './storage.js';
import {CHAR_MAP} from './config.js';
import {audio} from './audio.js';
const ROOT=new URL('../assets/skill-cutin/',import.meta.url).href;
const palette={"rookie":"#f4b755","ahuang":"#c48338","wang":"#a44e46","rong":"#5bba75","ayou":"#f1ba44","acheng":"#636fc1","adu":"#8b93b7","snorlax":"#6797ae","atu":"#c383a0","dakoa":"#b77e45","ada":"#6dc7bd","alin":"#d39d45","ahan":"#e77a42","yige":"#a95f3d","axuan":"#73aacb","asen":"#dfa15d","ayong":"#6ba4cd","awei":"#e8b550","awei_author":"#e6bd43"};
let root=null,portrait=null,caption=null,timer=0,last=-Infinity,selectedPreload=null,preloadedId='',sfxPromise=null,sfxBuffer=null,serial=0,targetFx=null,targetTimer=0,targetHide=0;
function enabled(){return !getSave().powerSaving&&!document.hidden}
function mount(){
 if(root)return;root=document.createElement('aside');root.id='fab-skill-cutin';root.className='fab-skill-cutin';root.hidden=true;root.setAttribute('aria-hidden','true');
 const bg=document.createElement('div');bg.className='cutin-card';
 const paper=document.createElement('div');paper.className='cutin-paper';
 portrait=document.createElement('img');portrait.className='cutin-character';portrait.alt='';portrait.draggable=false;portrait.onerror=()=>portrait.classList.add('missing');
 const line=document.createElement('div');line.className='cutin-word';caption=document.createElement('strong');line.append(caption);
 root.append(bg,paper,portrait,line);document.body.append(root);
}
export function preloadSkillCutIn(id=getSave().selectedChar){
 if(!enabled()||!id||id===preloadedId||!CHAR_MAP[id])return;
 preloadedId=id;selectedPreload=new Image();selectedPreload.src=ROOT+'portraits/'+id+'.webp';
}
async function playCutInSfx(ticket){
 if(!enabled()||audio.muted||!audio.ctx||audio.ctx.state!=='running')return;
 try{
  if(!sfxBuffer){sfxPromise ||= fetch(new URL('../assets/audio/skill-cutin/skill-cutin.wav',import.meta.url)).then(r=>{if(!r.ok)throw Error('cutin sound');return r.arrayBuffer()}).then(b=>audio.ctx.decodeAudioData(b)).then(b=>sfxBuffer=b).catch(()=>null);await sfxPromise;}
  if(!sfxBuffer||ticket!==serial||!enabled()||audio.muted||root?.hidden)return;
  const src=audio.ctx.createBufferSource(),gain=audio.ctx.createGain();gain.gain.value=.57;src.buffer=sfxBuffer;src.connect(gain);gain.connect(audio.sfxGain);src.onended=()=>{src.disconnect();gain.disconnect()};src.start();
 }catch(_){/* Audio failure never interrupts a skill. */}
}
export function clearSkillCutIn(){clearTimeout(timer);clearTimeout(targetTimer);clearTimeout(targetHide);if(targetFx)targetFx.hidden=true;serial++;if(root){root.hidden=true;root.classList.remove('playing');portrait.removeAttribute('src')}}
function targetSpark(target,ticket,color){
 const node=typeof target==='string'?document.querySelector(target):target;if(!node)return;
 const r=node.getBoundingClientRect();if(!r.width||!r.height)return;
 const w=Math.max(38,Math.min(84,r.width+12)),h=Math.max(32,Math.min(64,r.height+12)),x=Math.max(2,Math.min(innerWidth-w-2,r.left+r.width/2-w/2)),y=Math.max(2,Math.min(innerHeight-h-2,r.top+r.height/2-h/2));
 clearTimeout(targetTimer);clearTimeout(targetHide);if(targetFx)targetFx.hidden=true;
 targetTimer=setTimeout(()=>{if(ticket!==serial||!enabled())return;
  if(!targetFx){targetFx=document.createElement('div');targetFx.className='fab-skill-target';targetFx.setAttribute('aria-hidden','true');targetFx.innerHTML='<i>✦</i><b>✧</b>';document.body.append(targetFx)}
  Object.assign(targetFx.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});targetFx.style.setProperty('--target-color',color);targetFx.hidden=false;targetFx.classList.remove('playing');void targetFx.offsetWidth;targetFx.classList.add('playing');targetHide=setTimeout(()=>{targetFx.hidden=true},420)
 },180);
}
export function showSkillCutIn(id,label=null,{target=null,force=false}={}){
 if(!enabled()||!CHAR_MAP[id]||((id==='awei_author')&&!getSave().unlockedChars?.awei_author))return false;
 const now=performance.now();if(!force&&now-last<2200)return false;last=now;
 mount();clearTimeout(timer);const ticket=++serial;
 root.style.setProperty('--cutin-color',palette[id]||'#eab957');root.classList.toggle('author',id==='awei_author');
 const hud=document.getElementById('screen-hud'),inGame=!!hud&&!hud.classList.contains('hidden');
 root.classList.toggle('in-game',inGame);
 if(inGame){const top=hud.querySelector('.hud-top')?.getBoundingClientRect().bottom||140,dock=hud.querySelector('.alarm-dock')?.getBoundingClientRect().top||innerHeight*.32;
  const gap=Math.max(54,dock-top-8);root.style.setProperty('--cutin-top',(top+4)+'px');root.style.setProperty('--cutin-height',Math.min(114,gap)+'px');
 }else{root.style.removeProperty('--cutin-top');root.style.removeProperty('--cutin-height')}

 root.hidden=false;root.classList.remove('playing');portrait.classList.remove('missing');portrait.src=ROOT+'portraits/'+id+'.webp';caption.textContent=label||CHAR_MAP[id].skillName;
 // Force the one-shot CSS animation, never pause the game or intercept a pointer.
 void root.offsetWidth;root.classList.add('playing');
 timer=setTimeout(()=>{if(serial===ticket){root.hidden=true;root.classList.remove('playing');portrait.removeAttribute('src')}},920);
 targetSpark(target||(inGame?'#hud-skill-pill':'#home-char-card'),ticket,palette[id]||'#eab957');playCutInSfx(ticket);return true;
}
