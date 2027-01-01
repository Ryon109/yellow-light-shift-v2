import {OfficeExplorer} from './office-explore.js';
import {buildCharacter3D} from './chars.js';
import {renderPixelRatio,allowRender} from './performance-settings.js';
import {collectorRate,blindboxPrice} from './crew-perks.js';
import {makeAnimatedFigure,animateActor,ACTOR_DEFS} from './blindbox-actors.js';
import {getSave,persistSave} from './storage.js';
import {audio} from './audio.js';
import {FIGURES,beginBox,setBoxStage,finishBox} from './blindbox-state.js';
const $=id=>document.getElementById(id);
const T=window.THREE;
const ROOT='./assets/blindbox/';
const en=()=>document.documentElement.lang==='en';
const L=(zh,enText)=>en()?enText:zh;
const name=f=>en()?f.en:f.name;
const tag=f=>en()?f.quote:f.tag;
const def=id=>FIGURES.find(f=>f.id===id);
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let onChange=()=>{},open=false,tab='delivery',phase='idle',reveal=null,loadToken=0,start=0,raf=0,tear=0;
let renderer,scene,cam,lights,rail,trolley,boxRoot,strip,glove,showcase,officeRoom,roomFigures=[],figure,figureId,orbit=0.7,zoom=1,officeFocus=false,drag=null,sceneMode;
let figureActor=null,roomActors=[],officeExplorer=null;
function stopExplore(){if(officeExplorer){officeExplorer.destroy();officeExplorer=null}}
const fullSet=()=>FIGURES.filter(f=>!f.hidden).every(f=>state().owned[f.id]>0);
let lastBoxRender=0,officeDirty=true,lastOfficeSignature='';
let loader,loading=new Map(),textures={},fallback=false,figureBaseScale=1;
let temporaryGeometries=new Set(),temporaryMaterials=new Set();
function tempMat(m){temporaryMaterials.add(m);return m;}
function cleanupScene(){stopExplore();for(const g of temporaryGeometries)g.dispose();for(const m of temporaryMaterials)m.dispose();temporaryGeometries.clear();temporaryMaterials.clear();}
const state=()=>getSave().blindbox;
const time=()=>performance.now();
const ease=t=>t*t*(3-2*t);
const lerp=(a,b,t)=>a+(b-a)*t;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function notify(){persistSave();onChange();refreshBlindboxBadge()}
function sfx(s){audio.playSfx(s)}
export function refreshBlindboxBadge(){
 const b=$('bb-badge');if(!b)return;
 const v=state();b.textContent=v.pending?'!':v.tickets>99?'99+':String(v.tickets);b.classList.toggle('hidden',!v.pending&&!v.tickets)
}
function mat(c,metal=0,rough=.55){return tempMat(new T.MeshStandardMaterial({color:c,metalness:metal,roughness:rough}))}
function mesh(parent,geometry,material,x=0,y=0,z=0){temporaryGeometries.add(geometry);const o=new T.Mesh(geometry,material);o.position.set(x,y,z);parent.add(o);return o}
function block(parent,x,y,z,w,h,d,material){return mesh(parent,new T.BoxGeometry(w,h,d),material,x,y,z)}
function sphere(parent,x,y,z,sx,sy,sz,material){const o=mesh(parent,new T.SphereGeometry(1,14,9),material,x,y,z);o.scale.set(sx,sy,sz);return o}
function cyl(parent,x,y,z,r1,r2,h,m){return mesh(parent,new T.CylinderGeometry(r1,r2,h,24),m,x,y,z)}
function ensureRenderer(){
 if(renderer||fallback)return;
 try{
  if(!T||!T.GLTFLoader)throw Error('3D unavailable');
  renderer=new T.WebGLRenderer({canvas:$('bb-canvas'),alpha:false,antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(renderPixelRatio(getSave().powerSaving,devicePixelRatio,innerWidth,{blindbox:true}));renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
  cam=new T.PerspectiveCamera(42,1,.05,120);loader=new T.GLTFLoader();
  $('bb-canvas').addEventListener('webglcontextlost',e=>{e.preventDefault();fallback=true;renderer=null;showFallback()},{once:true});
  const tex=new T.TextureLoader();for(const x of ['front','back','side','top']){const v=tex.load(ROOT+x+'.jpg');v.encoding=T.sRGBEncoding;v.anisotropy=2;textures[x]=new T.MeshStandardMaterial({map:v,roughness:.63,color:0xffffff})}
 }catch(err){console.warn('[blindbox]',err);fallback=true;showFallback()}
}
function resource(id){
 if(!loading.has(id))loading.set(id,new Promise((resolve,reject)=>loader.load(ROOT+id+'.glb',a=>resolve(a.scene),undefined,reject)).catch(e=>{loading.delete(id);throw e}));
 return loading.get(id)
}
function setupScene(mode){
 if(fallback)return;
 cleanupScene();scene=new T.Scene();sceneMode=mode;officeDirty=true;lastOfficeSignature='';renderer.toneMappingExposure=mode==='office'?.85:.88;renderer.shadowMap.enabled=mode==='office'&&!getSave().powerSaving;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;scene.background=new T.Color(mode==='office'?0xdde5e8:0x172537);
 scene.fog=mode==='office'?null:new T.FogExp2(0x172537,.046);
 lights=new T.Group();scene.add(lights);
 lights.add(new T.HemisphereLight(mode==='office'?0xf4faff:0xe9eafb,mode==='office'?0xe2ded6:0x8a6855,mode==='office'?.75:1.02));
 const key=new T.DirectionalLight(mode==='office'?0xffffff:0xffe3ad,mode==='office'?1.15:1.65);key.position.set(5,8,5);if(mode==='office'&&!getSave().powerSaving){key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-7,right:7,top:6,bottom:-6,near:.1,far:30});key.shadow.bias=-.0004;key.shadow.normalBias=.018}lights.add(key);
 const rim=new T.DirectionalLight(0xa8cbff,mode==='office'?.55:1.25);rim.position.set(-5,5,-4);lights.add(rim);
}
function makeBox(){
 const b=new T.Group(),card=mat(0xf4e5c9),red=mat(0xce554d);
 const {front,back,side,top}=textures;
 const solid=block(b,0,.805,0,1.12,1.61,.94,[side,side,top,card,front,back]);
 strip=block(b,0,.79,.485,1.09,.095,.024,red);
 return b;
}
function makeGlove(){
 const g=new T.Group(),white=mat(0xece8dc),cuff=mat(0x91abb7);
 sphere(g,0,0,0,.22,.16,.11,white);
 for(let i=0;i<4;i++){const f=sphere(g,-.16+i*.095,.18+(i===1?.025:0),.02,.052,.16,.057,white);f.rotation.z=(i-1.5)*-.15}
 const thumb=sphere(g,.22,.02,.05,.085,.15,.07,white);thumb.rotation.z=-.7;
 block(g,0,-.19,-.01,.26,.19,.19,cuff);g.rotation.z=-1.3;return g
}
function setupDelivery(){
 const token=++loadToken;setupScene('delivery');if(fallback)return;
 const dark=mat(0x344456,.4),metal=mat(0x9eafb6,.65),yellow=mat(0xe7b741,.2),black=mat(0x22272f,.25),glow=tempMat(new T.MeshBasicMaterial({color:0xffd16a}));
 rail=new T.Group();scene.add(rail);
 block(rail,0,4.0,-.3,12,.16,.3,metal);block(rail,0,4.25,-.3,12,.15,.24,dark);
 for(let i=-5;i<6;i++){block(rail,i,4.4,-.3,.085,.65,.25,metal);block(rail,i,3.93,-.3,.55,.05,.34,black)}
 for(let i=-4;i<=4;i++)block(rail,i*1.1,4.04,-.13,.5,.06,.03,glow);
 trolley=new T.Group();rail.add(trolley);block(trolley,0,3.78,-.3,1.05,.42,.73,yellow);
 for(let x of [-.35,.35]){cyl(trolley,x,4.04,-.05,.125,.125,.12,black).rotation.x=Math.PI/2;}
 for(let x of [-.33,.33]){block(trolley,x,2.57,-.3,.065,2.2,.065,metal);}
 block(trolley,0,1.47,-.3,1.3,.09,.82,metal);
 const station=new T.Group();scene.add(station);
 block(station,0,-.17,0,14,.32,10,dark);block(station,0,.025,0,3.0,.10,2.05,black);
 for(let i=-5;i<=5;i++){const x=i*.39;const b=block(station,x,.088,1.08,.24,.02,.12,yellow);b.rotation.y=-.5}
 for(const x of [-3.8,3.8]){block(station,x,2,-2.9,.3,4,.3,metal);block(station,x,3.5,-2.9,1.15,.08,.16,glow)}
 boxRoot=makeBox();scene.add(boxRoot);boxRoot.position.y=.1;
 glove=makeGlove();scene.add(glove);glove.visible=false;
 showcase=new T.Group();scene.add(showcase);
 cyl(showcase,0,.15,0,1.04,1.18,.2,mat(0x344456,.5));cyl(showcase,0,.26,0,.98,1.04,.045,mat(0xf4c64e,.3));showcase.visible=false;
 figure=null;figureId=null;figureActor=null;
 if(phase==='peek'||phase==='reveal'||phase==='inspect')showFigure(phase==='peek'?state().pending?.id:reveal?.id,phase==='peek',token);
}
async function showFigure(id,silhouette,token=loadToken){
 if(!id||fallback)return;
 try{
  if(token!==loadToken||!open||sceneMode!=='delivery')return;
  if(!silhouette){
   try {figureActor=makeAnimatedFigure(id);const model=figureActor.group;if(figure)scene.remove(figure);figure=model;figureId=id;}
   catch(e){console.warn('animated figure fallback',e);figureActor=null;}
  }
  if(silhouette||!figureActor){
   const asset=await resource(id);
   if(token!==loadToken||!open||sceneMode!=='delivery')return;
   if(figure)scene.remove(figure);figure=asset.clone(true);figureId=id;figureActor=null;
   if(silhouette)figure.traverse(o=>{if(o.isMesh)o.material=tempMat(new T.MeshBasicMaterial({color:0x030507,toneMapped:false}))});
  }
  const bb=new T.Box3().setFromObject(figure),h=bb.max.y-bb.min.y;figureBaseScale=1.62/Math.max(.01,h);figure.scale.setScalar(figureBaseScale);
  figure.position.set(0,.29-bb.min.y*figureBaseScale,0);scene.add(figure);
 }catch(err){console.warn('blindbox figure',err);showFallback(true)}
}
async function setupOffice(tableau=false){
 const token=++loadToken;setupScene('office');if(fallback)return;
 officeRoom=null;roomFigures=[];roomActors=[];
 try{
   const model=await resource('office');if(token!==loadToken||!open||tab!=='office')return;
   officeRoom=model.clone(true);officeRoom.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});scene.add(officeRoom);renderer.shadowMap.needsUpdate=true;officeDirty=true;
   if(phase==='explore'){
    const save=getSave(),avatar=buildCharacter3D({charId:save.selectedChar,suitId:save.selectedSuit,casual:true,lowDetail:true});
    avatar.scale.setScalar(.44);
    avatar.traverse(o=>{if(o.isMesh){temporaryGeometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])temporaryMaterials.add(m);o.castShadow=false}});
    officeExplorer=new OfficeExplorer({T,scene,camera:cam,canvas:$('bb-canvas'),avatar,language:en,markDirty:()=>officeDirty=true,onInteract:p=>{
     $('bb-body').innerHTML='<h3>'+htmlEscape(L(p.zh,p.en))+'</h3><p>'+htmlEscape(L(p.line,p.english))+'</p>';sfx('click');
     if(p.id==='display'){const b=document.createElement('button');b.type='button';b.textContent=L('查看收藏','View collection');b.onclick=toOffice;$('bb-body').append(b)}
    }});
   }
   if(tableau){
    // A distinct living diorama: the same CC0 office architecture, with
    // eight animated colleagues at different corners instead of a shelf.
    // All display figures are earned; the secret character appears only if owned.
    const spots=[[-1.65,1.45,.12],[-.25,-.12,.5],[-3.15,1.72,.18],[-.43,-1.35,0],[.85,1.52,-.20],[-2.98,-1.35,.25],[1.15,.05,.1],[2.75,1.64,-.42],[3.8,.15,-.3]];
    for(let i=0;i<FIGURES.length;i++){
      const f=FIGURES[i];if(!state().owned[f.id])continue;
      try{const a=makeAnimatedFigure(f.id,{base:false,lowDetail:true});a.offset=i*.72;const [x,z,yaw]=spots[i];a.group.scale.setScalar(.64);a.group.position.set(x,.085,z);a.group.rotation.y=yaw;scene.add(a.group);roomActors.push(a);}catch(e){console.warn('actor',f.id,e);}
    }
    // Miniature diorama presentation: gold plaque on the front edge and warmer side light.
    const plaque=document.createElement('canvas');plaque.width=640;plaque.height=160;const c=plaque.getContext('2d');
    c.fillStyle='#222b38';c.fillRect(0,0,640,160);c.strokeStyle='#e8bb54';c.lineWidth=12;c.strokeRect(6,6,628,148);
    c.fillStyle='#f5d481';c.font='bold 54px sans-serif';c.textAlign='center';c.fillText('厭世職場小劇場',320,79);
    c.font='24px sans-serif';c.fillText('SERIES 01 · THE OFFICE',320,122);const tex=new T.CanvasTexture(plaque);tex.encoding=T.sRGBEncoding;
    const m=tempMat(new T.MeshBasicMaterial({map:tex}));const sign=mesh(scene,new T.PlaneGeometry(2.3,.58),m,0,.25,2.88);sign.rotation.x=-.32;
    renderer.shadowMap.needsUpdate=true;return;
   }
   for(let i=0;i<FIGURES.length;i++){
    const f=FIGURES[i];if(!state().owned[f.id])continue;
    resource('shelf/'+f.id).catch(()=>resource(f.id)).then(src=>{
      if(token!==loadToken||tab!=='office'||!open)return;
      const g=src.clone(true);g.scale.setScalar(.20);g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});g.rotation.y=Math.PI/2;
      const j=Math.floor(i/3),k=i%3;g.position.set(-3.62,.19+j*.51,.54-k*.46);
      scene.add(g);roomFigures.push(g);renderer.shadowMap.needsUpdate=true;officeDirty=true;
    }).catch(console.warn);
   }
 }catch(err){console.warn('office',err);showFallback(true)}
}
function showFallback(force=false){
 if(force)fallback=true;
 const el=$('bb-fallback');el.hidden=false;
 if(tab==='office'){stopExplore();el.innerHTML='<strong>'+L('3D 暫不可用，收藏清單仍可使用。','3D unavailable; your collection is still accessible.')+'</strong>'}
 else if(phase==='peek'){el.textContent='◼  '+L('剪影已就緒','Silhouette ready')}
 else if(phase==='reveal'||phase==='inspect'){el.textContent=reveal?name(def(reveal.id)):'📦'}
 else{el.innerHTML='<img alt="Series 01" src="'+ROOT+'front.jpg">'}
}
function resize(){
 if(!renderer)return;
 const e=$('bb-stage'),w=Math.max(1,e.clientWidth),h=Math.max(1,e.clientHeight);
 const pr=renderPixelRatio(getSave().powerSaving,devicePixelRatio,innerWidth,{blindbox:true});if(Math.abs(renderer.getPixelRatio()-pr)>.01){renderer.setPixelRatio(pr);officeDirty=true;}
 if(renderer.domElement.width!==Math.floor(w*renderer.getPixelRatio())||renderer.domElement.height!==Math.floor(h*renderer.getPixelRatio())){renderer.setSize(w,h,false);officeDirty=true;}
 cam.aspect=w/h;cam.updateProjectionMatrix();
}
function beginDelivery(){
 const s=getSave(),b=state(),pay=!b.tickets&&!b.pending;
 if(pay&&s.coins<blindboxPrice(s))return;
 const existing=!!b.pending;const pending=beginBox(s,Math.random,{pay});if(!pending)return;notify();
 if(existing){phase=pending.stage==='delivered'?'tear':pending.stage==='torn'?'peekReady':'peek';start=time();sync();setupDelivery();return}
 phase='shipping';start=time();tear=0;sync();setupDelivery();sfx('item');
}
function startTear(){if(phase!=='shipping')return;phase='tear';start=time();tear=0;sync();sfx('spark');flash()}
function completeTear(){
 if(phase!=='tear')return;
 setBoxStage(getSave(),'torn');notify();tear=1;phase='peekReady';start=time();sfx('spark');sync()
}
function peekBox(){
 if(phase!=='peekReady')return;
 setBoxStage(getSave(),'peek');notify();phase='peek';orbit=.28;start=time();sync();showFigure(state().pending.id,true);sfx('swipe');
}
function revealBox(){
 if(phase!=='peek')return;const result=finishBox(getSave());if(!result)return;
 reveal=result;notify();phase='reveal';orbit=.16;start=time();sync();showFigure(result.id,false);sfx('success');flash();
}
function flash(){const f=$('bb-flash'),s=$('bb-stage');f.classList.remove('flash');s.classList.remove('shake');void f.offsetWidth;f.classList.add('flash');s.classList.add('shake')}
function openPanel(){
 if(open)return;
 $('modal-blindbox').classList.remove('hidden');document.body.classList.add('bb-open');open=true;tab='delivery';reveal=null;tear=0;orbit=.28;zoom=1;officeFocus=false;
 phase=state().pending?state().pending.stage==='delivered'?'tear':state().pending.stage==='torn'?'peekReady':'peek':'idle';
 start=time();ensureRenderer();sync();setupDelivery();if(fallback)showFallback();if(!raf)raf=requestAnimationFrame(loop);sfx('click')
}
function closePanel(){
 if(!open)return;open=false;++loadToken;
 $('modal-blindbox').classList.add('hidden');document.body.classList.remove('bb-open');if(raf)cancelAnimationFrame(raf);raf=0;cleanupScene();scene=null;figureActor=null;roomActors=[];sfx('click');onChange();
 $('btn-blindbox').focus({preventScroll:true});
}
function tabEffect(){if(!reduced())$('bb-stage').animate?.([{opacity:.5},{opacity:1}],{duration:160})}
function toOffice(){
 tab='office';officeFocus=false;phase='office';orbit=.7;zoom=1;start=time();sync();setupOffice();tabEffect();sfx('click');
}
function toExplore(){if(fallback)return;tab='office';phase='explore';officeFocus=false;start=time();sync();setupOffice();tabEffect();sfx('click')}
function toTableau(){if(!fullSet())return;tab='office';phase='tableau';officeFocus=false;orbit=.6;zoom=1;start=time();sync();setupOffice(true);tabEffect();sfx('success')}
function toDelivery(){
 tab='delivery';reveal=null;tear=0;orbit=.28;phase=state().pending?state().pending.stage==='delivered'?'tear':state().pending.stage==='torn'?'peekReady':'peek':'idle';start=time();sync();setupDelivery();tabEffect();sfx('click')
}
function inspect(id){
 if(!state().owned[id])return;tab='office';reveal={id};orbit=.28;phase='inspect';start=time();sync();setupDelivery();sfx('click')
}
function button(label,fn,{primary=false,disabled=false}={}){
 const b=document.createElement('button');b.type='button';b.textContent=label;b.className=primary?'primary':'secondary';b.disabled=disabled;b.onclick=fn;$('bb-footer').append(b);
}
function htmlEscape(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function series(){
 return '<div class="bb-series">'+FIGURES.map((f,i)=>{
 const n=state().owned[f.id]||0;const label=f.hidden&&!n?L('？？？隱藏款','??? Secret'):name(f);
 return '<button type="button" class="'+(!n?'locked':f.hidden?'gold':'')+'" data-fig="'+f.id+'" '+(!n?'disabled':'')+'><span>'+String(i+1).padStart(2,'0')+' · '+htmlEscape(label)+'</span><b>'+(n?'×'+n:'—')+'</b></button>'
 }).join('')+'</div>'
}
function sync(){
 const b=state(),body=$('bb-body'),stage=$('bb-stage'),footer=$('bb-footer');
 const isOffice=tab==='office'&&phase!=='inspect';stage.classList.toggle('office',isOffice);
 $('bb-tab-delivery').setAttribute('aria-selected',String(tab==='delivery'));$('bb-tab-office').setAttribute('aria-selected',String(tab==='office'));
 $('bb-tickets').textContent=L('券 ','Tickets ')+b.tickets+' 📦 · '+getSave().coins.toLocaleString()+' 🪙';footer.replaceChildren();$('bb-tear-track').hidden=phase!=='tear';
 if(phase==='tear')renderTear();
 let title='',desc='',label='';const owned=Object.keys(b.owned).length;
 switch(phase){
 case 'idle':
  title=L('今天也要努力下班。','Clock out on time, please.');desc=L('第一彈 8 款常規＋1 款隱藏。完成值班可獲得配送券，首張免費；沒券可花遊戲幣。','8 regular figures + 1 secret. Earn tickets by finishing shifts; first ticket free, or use game coins.');
  label='OHT · DISPATCH TERMINAL';
  const price=blindboxPrice(getSave()),rate=collectorRate(getSave());
  button(b.tickets?L('呼叫 OHT 配送（用券）','Call OHT delivery (ticket)'):L('單抽 ','Single box ')+price+' 🪙'+(rate?L('（阿韋折扣）',' (A-Wei discount)'):''),beginDelivery,{primary:true,disabled:!b.tickets&&getSave().coins<price});button(L('去我的工位','My workstation'),toOffice);
  break;
 case 'shipping':
  title=L('OHT 配送中…','OHT en route…');desc=L('天車正在運送你的下班快樂。','Transporting your little clock-out happiness.');
  label='OHT · EXPRESS DELIVERY';button(L('跳過運鏡','Skip cinematic'),startTear);
  break;
 case 'tear':
  title=L('親手撕掉封條','Tear the seal');desc=L('按住紅色封條，向右拉開。','Hold the red seal and drag it to the right.');
  label='01 / TEAR SEAL';button(L('撕開封條','Tear seal'),completeTear,{primary:true});
  break;
 case 'peekReady':
  title=L('封條已撕開！','Seal removed!');desc=L('先不要看答案，猜猜這次是哪位同事。','No spoilers. Guess which colleague is inside.');
  label='02 / OPEN THE BOX';button(L('瞇牌看剪影','Peek at silhouette'),peekBox,{primary:true});
  break;
 case 'peek':
  title=L('瞇牌時間','Time to peek');desc=L('左右拖曳剪影轉一轉。準備好再揭曉！','Drag to rotate the silhouette, then reveal when ready.');
  label='03 / SHADOW HINT';button(L('公布公仔！','Reveal figure!'),revealBox,{primary:true});
  break;
 case 'reveal': {
  const f=def(reveal.id);title=(f.hidden?'★ '+L('隱藏款！','SECRET!')+' ':reveal.duplicate?L('又見到 ','Another '):L('新收藏！','NEW! '))+name(f);desc=tag(f)+' · '+L('持有 ','Owned ')+'×'+b.owned[f.id]+'｜'+L(ACTOR_DEFS[f.id].action,ACTOR_DEFS[f.id].en);
  label=f.hidden?'SECRET · LEGEND':'04 / COLLECTION UNLOCKED';button(L('放回我的工位','Put in my workstation'),toOffice,{primary:true});button(L('繼續配送','Next delivery'),toDelivery);
  break;
 }
 case 'explore':
  title=L('辦公室放風時間','Office break');desc=L('用方向鍵、WASD 或點擊地板探索；走近景點再按互動。','Walk with arrows, WASD, or tap the floor. Interact when nearby.');
  label='OFFICE · FREE EXPLORATION';button(L('回收藏工位','Back to collection'),toOffice,{primary:true});break;
 case 'office':
  title=L('我的白光辦公工位','My white-light office')+' · '+owned+'/9';desc=L('拖曳旋轉視角，展示櫃只放已獲得的公仔。點選收藏可近距離欣賞。','Drag to orbit. The shelf displays only figures you own; tap one in the list for a close-up.');
  label='OFFICE · PERSONAL COLLECTION';button(officeFocus?L('房間全景','Whole room'):L('展示櫃近看','Zoom to shelf'),()=>{officeFocus=!officeFocus;zoom=1;orbit=officeFocus?1.25:.7;sync()},{primary:true});button(L('放大','Zoom +'),()=>{zoom=clamp(zoom*1.18,.58,2.2)});button(L('縮小','Zoom −'),()=>{zoom=clamp(zoom/1.18,.58,2.2)});
  button(L('🚶 辦公室探索','🚶 Explore office'),toExplore,{primary:true,disabled:fallback});
  button(fullSet()?L('🎬 齊套小劇場','🎬 Complete-set diorama'):L('🔒 集齊8款解鎖場景','🔒 Collect 8 for diorama'),toTableau,{disabled:!fullSet(),primary:fullSet()});
  break;
 case 'tableau':
  title=L('厭世職場小劇場','Workplace diorama')+' · '+L('齊套獎勵','Set reward');
  desc=L('八位同事正在演自己的職場日常。','Eight colleagues act out their own workplace routines.')+(b.owned.acheng?L(' 隱藏版阿程：準時下班！',' Secret A-Cheng: clock out on time!'):'');
  label='SERIES 01 · COMPLETE SET DIORAMA';button(L('回我的工位','Back to workstation'),toOffice,{primary:true});button(L('放大','Zoom +'),()=>{zoom=clamp(zoom*1.18,.58,2.2)});button(L('縮小','Zoom −'),()=>{zoom=clamp(zoom/1.18,.58,2.2)});break;
 case 'inspect':{
  const f=def(reveal.id);title=name(f)+' · ×'+b.owned[f.id];desc=tag(f)+' · '+L(ACTOR_DEFS[f.id].action,ACTOR_DEFS[f.id].en)+'｜'+L('拖曳旋轉公仔','Drag to rotate figure');label='COLLECTION · FIGURE DETAIL';button(L('返回工位','Back to workstation'),toOffice,{primary:true});break;
 }
 }
 $('bb-stage-label').textContent=label;
 body.innerHTML='<h3 class="'+(phase==='reveal'?'bb-reveal':'')+'">'+htmlEscape(title)+'</h3><p>'+htmlEscape(desc)+'</p>'+
 (phase==='idle'?'<p class="bb-odds">'+L('常規每款 12.25%｜隱藏 2%｜免費券優先，無券可用遊戲扭蛋幣單抽。','Regular 12.25% each · Secret 2% · Free tickets first, or spend earned in-game coins.')+'</p>':'')+(phase==='office'?series():'');
 if(phase==='office')body.querySelectorAll('[data-fig]').forEach(el=>el.onclick=()=>inspect(el.dataset.fig));
 if(fallback)showFallback();else $('bb-fallback').hidden=true;
}
function renderTear(){$('bb-tear-fill').style.width=(tear*100)+'%';$('bb-tear-handle').style.left=(tear*100)+'%'}
function loop(now){
 raf=0;if(!open)return;raf=requestAnimationFrame(loop);
 if(phase==='shipping'&&(now-start>(reduced()?250:3600)))startTear();
 if(!renderer||!scene||fallback)return;resize();
 if(sceneMode==='office'){
  if(phase==='explore'){if(officeExplorer?.update(now))officeDirty=true;}else{
  const target=officeFocus?new T.Vector3(-3.5,1.1,.1):new T.Vector3(0,1.1,-.15);
  const r=(officeFocus?3.15:14.25)*Math.max(1,1/cam.aspect*.9)/zoom;
  cam.position.set(target.x+Math.sin(orbit)*r,target.y+(officeFocus?1.2:7.1)/zoom,target.z+Math.cos(orbit)*r);cam.lookAt(target);
  if(phase==='tableau'&&!reduced())for(const a of roomActors)animateActor(a,(now-start)/1000);
  }
 }else{
  scene.background.setHex(phase==='peek'?0x67788c:0x172537);const elapsed=(now-start)/1000;const shipping=phase==='shipping',t=clamp(elapsed/3.6,0,1);
  boxRoot.visible=['idle','shipping','tear','peekReady'].includes(phase);trolley.visible=['idle','shipping'].includes(phase);rail.visible=['idle','shipping','tear','peekReady'].includes(phase);
  showcase.visible=['peek','reveal','inspect'].includes(phase);glove.visible=phase==='tear';
  const close=phase!=='idle'&&!shipping;
  if(shipping){
    const approach=ease(clamp(t/.48,0,1)),drop=ease(clamp((t-.48)/.42,0,1));
    trolley.position.x=lerp(-6,0,approach);trolley.position.y=-drop*.92;
    boxRoot.position.set(trolley.position.x,lerp(1.48,.08,drop),-.3);boxRoot.rotation.y=.12;
    const cut=t<.35,ang=lerp(1.16,.17,ease(clamp((t-.12)/.72,0,1)));
    const rr=lerp(7.8,3.65,ease(t))*Math.max(1,.68/cam.aspect);
    cam.position.set(Math.sin(ang)*rr,lerp(3.4,1.5,t),Math.cos(ang)*rr);cam.lookAt(lerp(-2.2,0,approach),lerp(2.45,.9,drop),0);
   }else{
    trolley.position.set(-5.1,0,0);boxRoot.position.set(0,.11,0);boxRoot.rotation.set(0,phase==='idle'?Math.sin(now*.00055)*.28:phase==='peekReady'?.08:0,0);
    const r=(close?3.65:4.7)*Math.max(1,.68/cam.aspect);
    cam.position.set(phase==='idle'?1.65:.62,phase==='idle'?2.2:1.45,r);cam.lookAt(0,phase==='idle'?1.07:1.03,0);
    strip.visible=phase!=='peekReady';strip.scale.x=1-tear;strip.position.x=-tear*.54;
    glove.position.set(-.52+tear*1.12,.84,.83);
    if(phase==='peekReady'){boxRoot.rotation.z=Math.sin(Math.min(elapsed,1.5)*3)*.08}
    if(figure){
     figure.visible=showcase.visible;if(figureActor)animateActor(figureActor,(now-start)/1000,reduced());figure.rotation.y=orbit+(!drag&&phase==='reveal'&&!reduced()?Math.min(elapsed,8)*.18:0);
     let factor=phase==='reveal'&&!reduced()?lerp(.65,1,ease(clamp(elapsed/.6,0,1))):1;figure.scale.setScalar(figureBaseScale*factor);
    }
   }
 }
 // The shelf room is static. Only update when a model loads, camera changes,
 // zoom changes or the canvas resizes. The animated diorama keeps its animation.
 const sig=sceneMode==='office'?[orbit,zoom,officeFocus,cam.aspect].join('|'):'';
 const demand=phase==='office'||phase==='explore';
 if(phase==='office'&&sig!==lastOfficeSignature)officeDirty=true;
 if(!document.hidden&&(!demand||officeDirty)&&allowRender(getSave().powerSaving,now,lastBoxRender)){
   lastBoxRender=now;renderer.render(scene,cam);if(demand){officeDirty=false;lastOfficeSignature=sig;}
 }
}
function initTearGesture(){
 const track=$('bb-tear-track');let id=null;
 const update=e=>{const rect=track.getBoundingClientRect();tear=clamp((e.clientX-rect.left)/rect.width,0,1);renderTear();if(tear>.92){id=null;completeTear()}}
 track.addEventListener('pointerdown',e=>{if(phase!=='tear')return;e.preventDefault();id=e.pointerId;track.setPointerCapture(id);update(e)});
 track.addEventListener('pointermove',e=>{if(e.pointerId===id)update(e)});
 for(const evt of ['pointerup','pointercancel'])track.addEventListener(evt,e=>{if(e.pointerId===id){id=null;if(tear>.85)completeTear()}});
 const c=$('bb-canvas');c.addEventListener('pointerdown',e=>{if(!['office','tableau','peek','reveal','inspect'].includes(phase))return;drag={id:e.pointerId,x:e.clientX};c.setPointerCapture(e.pointerId)});
 c.addEventListener('pointermove',e=>{if(drag?.id!==e.pointerId)return;orbit+=(e.clientX-drag.x)*.009;drag.x=e.clientX});
 for(const evt of ['pointerup','pointercancel','lostpointercapture'])c.addEventListener(evt,()=>{drag=null});
 c.addEventListener('wheel',e=>{if(!['office','tableau'].includes(phase))return;e.preventDefault();zoom=clamp(zoom*(e.deltaY<0?1.1:.9),.58,2.2)},{passive:false});
}
export function initBlindbox(options={}){
 onChange=options.onChange||(()=>{});
 $('btn-blindbox').onclick=openPanel;$('bb-close').onclick=closePanel;$('bb-tab-delivery').onclick=toDelivery;$('bb-tab-office').onclick=toOffice;
 window.addEventListener('keydown',e=>{if(open&&e.key==='Escape')closePanel()});
 $('language-toggle')?.addEventListener('click',()=>{if(open)queueMicrotask(sync)});
 initTearGesture();refreshBlindboxBadge();
}
