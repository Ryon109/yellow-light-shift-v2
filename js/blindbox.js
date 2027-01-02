import {showSkillCutIn} from './skill-cutin.js';
import {ModelCache,loadGLTFModel,ModelScopeClosedError} from './model-cache.js';
import {AdaptiveRenderBudget} from './render-budget.js';
import {createMeetingRoom,MEETING_LAYOUT} from './meeting-room.js';
import {openMeetingGame} from './meeting-game.js';
import {activeMeetingTitle,applyMeetingResult,sanitizeMeeting} from './meeting-record.js';
import {surface,lightArt,tuneFigure} from './art-materials.js';
import {OFFICE_DEPTH,officePropZ,officeWallZ} from './office-layout.js';
import {sceneFade} from './scene-transition.js';
import {createScenery} from './blindbox-backdrop.js';
import {ScratchCard} from './scratch-card.js';
import {OfficeExplorer} from './office-explore.js';
import {OfficeProps} from './office-props.js';
import {prepareOffice,officeDaylight,OFFICE_BOUNDS} from './office-life.js';
import {buildCharacter3D} from './chars.js';
import {CHARACTERS} from './config.js';
import {renderPixelRatio,allowRender} from './performance-settings.js';
import {collectorRate,blindboxPrice,authorPrice,isAuthor} from './crew-perks.js';
import {makeAnimatedFigure,animateActor,ACTOR_DEFS} from './blindbox-actors.js';
import {getSave,persistSave} from './storage.js';
import {audio} from './audio.js';
import {SERIES,FIGURES,figuresFor,allFigures,seriesFor,completeSet,beginBox,setBoxStage,finishBox} from './blindbox-state.js';
const $=id=>document.getElementById(id);
const T=window.THREE;
const ROOT='./assets/blindbox/';
const en=()=>document.documentElement.lang==='en';
const L=(zh,enText)=>en()?enText:zh;
const name=f=>en()?f.en:f.name;
const tag=f=>en()?f.quote:f.tag;
const def=id=>allFigures().find(f=>f.id===id);
let chosenSeries='series1',scratch=null,boxView=.34,boxElev=.43,boxZoom=1,shakeUntil=0,tipNext=0,tipIndex=0,onSet=()=>{};
const SERIES_META={
 series1:{number:'01',ordinal:'第一彈',zh:'厭世職場',en:'The Workplace',picker:'厭世職場',heading:'厭世職場系列',headingEn:'Workplace burnout series',scene:'厭世職場小劇場',sceneEn:'Workplace diorama',plaque:'THE OFFICE'},
 series2:{number:'02',ordinal:'第二彈',zh:'台灣零食玩偶裝',en:'Snack mascots',picker:'台灣零食',heading:'零食變裝研究所',headingEn:'Snack costume lab',scene:'零食變裝研究所',sceneEn:'Snack costume lab',plaque:'SNACK LAB'},
 series3:{number:'03',ordinal:'第三彈',zh:'台灣店員生存指南',en:'Taiwan Store Clerks',picker:'台灣店員',heading:'台灣店員生存指南',headingEn:'Taiwan Store Clerks',scene:'台灣店員小商街',sceneEn:'Taiwan shop street',plaque:'SHOP STREET'},
};
const meta=()=>SERIES_META[chosenSeries];
const seriesName=()=>L(meta().ordinal+' · '+meta().zh,'Series '+meta().number+' · '+meta().en);
const facePath=(series,face)=>series==='series3'?'series03/'+face+'.png':series==='series2'?'series02/'+face+'.png':face+'.jpg';
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
let onChange=()=>{},open=false,tab='delivery',phase='idle',reveal=null,loadToken=0,start=0,raf=0,tear=0;
let renderer,scene,cam,lights,rail,trolley,boxRoot,strip,glove,showcase,officeRoom,roomFigures=[],figure,figureId,orbit=0.7,zoom=1,officeFocus=false,drag=null,sceneMode;
let stationContact=null;let meetingGameDispose=null,returnFromMeeting=false,meetingRoomState=null;
let figureActor=null,roomActors=[],officeExplorer=null,officeVisit=false,collectionOnly=false,onLuckyDesk=()=>{},onSmash=()=>{},officeLightRig=null,officeDayState=null,nextOfficeClock=0;
function stopExplore(){if(meetingGameDispose){const dispose=meetingGameDispose;meetingGameDispose=null;dispose()}if(officeExplorer){officeExplorer.destroy();officeExplorer=null}}
const fullSet=()=>completeSet(state().owned,chosenSeries);
let lastBoxRender=0,officeDirty=true,lastOfficeSignature='';
let loader,textures={},fallback=false,figureBaseScale=1,modelScope=null,shelfScope=null,shelfGeneration=0;
const modelCache=new ModelCache({load:id=>loadGLTFModel(loader,ROOT+id+'.glb?v='+(id.includes('s03_')?'077shortnap3':'077plush1'),root=>{if(id!=='office'&&!id.startsWith('snacks/'))tuneFigure(T,root,{shelf:id.startsWith('shelf/')||id.startsWith('snacks/'),secretGold:/^(?:shelf\/)?(?:acheng|s02_gold_puff|s03_manager)$/.test(id)})})});
const renderBudget=new AdaptiveRenderBudget();
function renderFrame(now,continuous){const begun=performance.now();renderer.render(scene,cam);renderBudget.observe(now,{drawMs:performance.now()-begun,continuous,visible:!document.hidden,powerSaving:!!getSave().powerSaving})}

let temporaryGeometries=new Set(),temporaryMaterials=new Set(),temporaryTextures=new Set();
const sceneryOwned=()=>({geometries:temporaryGeometries,materials:temporaryMaterials,textures:temporaryTextures});
function tempMat(m){temporaryMaterials.add(m);return m;}
function cleanupScene(){
 stopExplore();
 scene?.traverse(o=>{if(o.isLight&&o.shadow){o.shadow.map?.dispose();o.shadow.mapPass?.dispose();o.shadow.map=null;o.shadow.mapPass=null;}});
 for(const g of temporaryGeometries)g.dispose();for(const m of temporaryMaterials)m.dispose();for(const t of temporaryTextures)t.dispose();
 temporaryTextures.clear();temporaryGeometries.clear();temporaryMaterials.clear();
 scene?.clear();scene=null;figure=officeRoom=null;roomFigures=[];roomActors=[];rail=trolley=boxRoot=strip=glove=showcase=stationContact=null;officeLightRig=officeDayState=null;meetingRoomState=null;lights=null;
 renderer?.renderLists?.dispose();shelfScope?.close();shelfScope=null;++shelfGeneration;modelScope?.close();modelScope=null;renderBudget.resetTiming();
}
const state=()=>getSave().blindbox;
const time=()=>performance.now();
const ease=t=>t*t*(3-2*t);
const lerp=(a,b,t)=>a+(b-a)*t;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// Commit the charge, fixed outcome or refund before advancing the UI.
function commitBox(change){
 const s=getSave(),coins=s.coins,previous=s.blindbox;
 s.blindbox=JSON.parse(JSON.stringify(previous));
 const result=change(s);
 if(!result||!persistSave()){s.blindbox=previous;s.coins=coins;return null}
 onChange();refreshBlindboxBadge();return result;
}
let paperBuffer=null,paperLoad=null;
function preloadPaper(){if(!paperLoad&&audio.ctx)paperLoad=fetch('./assets/audio/paper-tear.mp3').then(r=>{if(!r.ok)throw Error('paper cue');return r.arrayBuffer()}).then(a=>audio.ctx.decodeAudioData(a)).then(b=>paperBuffer=b).catch(()=>null);return paperLoad}
function sfx(s){if(s!=='paper'){audio.playSfx(s);return}if(audio.muted)return;const make=()=>{if(!paperBuffer||!audio.ctx||audio.ctx.state!=='running'||audio.muted)return;const src=audio.ctx.createBufferSource();src.buffer=paperBuffer;src.connect(audio.sfxGain);src.start()};if(paperBuffer)make();else preloadPaper()?.then(make)}
const tips=[['抽啦！一定會中。（中哪隻我不知道）','You will pull something! Probably.'],['這盒有下班的味道。','Smells like clocking out.'],['先不要想太美，機台還在叫。','Dream later. The fab is calling.'],['隱藏款？先讓宇宙決定。','The secret? Let fate decide.'],['搖一搖，裡面同事沒有換人。','Shaking does not change the figure.']];
function bubble(i=tipIndex++){const p=$('bb-bubble');if(!p)return;p.textContent=L(...tips[i%tips.length]);p.hidden=false}
function shakeBox(){if(!['idle','tear'].includes(phase))return;shakeUntil=time()+850;bubble(4);sfx('swipe');}
function boxTextures(series){return textures[series]||textures.series1}
function selectSeries(k){if(!Object.hasOwn(SERIES,k)||!['idle','office'].includes(phase))return;chosenSeries=k;start=time();boxView=.34;boxElev=.43;boxZoom=1;sync();if(phase==='office')setupOffice();else setupDelivery()}
function scratchOn(){const c=$('bb-scratch');if(!c)return;c.hidden=phase!=='peek';if(phase!=='peek'){scratch?.destroy();scratch=null;c.classList.remove('complete');return}if(!scratch){c.classList.remove('complete');scratch=new ScratchCard(c,()=>{const b=$('bb-reveal-action');if(b)b.disabled=false;const t=$('bb-scratch-pct');if(t)t.textContent='100%'});}}

export function refreshBlindboxBadge(){
 const b=$('bb-badge');if(!b)return;
 const v=state();b.textContent=v.pending?'!':v.tickets>99?'99+':String(v.tickets);b.classList.toggle('hidden',!v.pending&&!v.tickets)
}
function mat(c,metal=0,rough=.55){return tempMat(surface(T,metal>.3?'metal':'vinyl',{color:c,metalness:metal,roughness:rough}))}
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
  $('bb-canvas').addEventListener('webglcontextlost',e=>{e.preventDefault();fallback=true;cleanupScene();modelCache.clearIdle();renderer=null;showFallback()},{once:true});
  textures={};const tex=new T.TextureLoader();for(const series of Object.keys(SERIES)){textures[series]={};for(const x of (series==='series3'?['front','back','left','right','top-unsealed','bottom','seal']:['front','back','side','top'])){const v=tex.load(ROOT+facePath(series,x),()=>{officeDirty=true});v.encoding=T.sRGBEncoding;v.anisotropy=2;textures[series][x]=new T.MeshStandardMaterial({map:v,roughness:.78,envMapIntensity:.24,color:0xffffff})}}
 }catch(err){console.warn('[blindbox]',err);fallback=true;showFallback()}
}
function resource(id,token=loadToken){
 if(token!==loadToken||!modelScope)return Promise.reject(new ModelScopeClosedError());
 return modelScope.load(id);
}
function setupScene(mode){
 if(fallback)return;
 cleanupScene();modelScope=modelCache.scope();scene=new T.Scene();lightArt(T,scene);sceneMode=mode;cam.fov=mode==='office'&&phase==='explore'?77:43;cam.updateProjectionMatrix();officeDirty=true;lastOfficeSignature='';officeLightRig=null;officeDayState=null;nextOfficeClock=0;renderer.toneMappingExposure=mode==='office'?.76:.88;renderer.shadowMap.enabled=mode==='office'&&!getSave().powerSaving;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;scene.background=new T.Color(mode==='office'?0xdde5e8:0x172537);
 scene.fog=mode==='office'?null:new T.FogExp2(0x172537,.046);
 lights=new T.Group();scene.add(lights);
 lights.add(new T.HemisphereLight(mode==='office'?0xf4faff:0xe9eafb,mode==='office'?0x7f827e:0x8a6855,mode==='office'?.53:.60));
 const key=new T.DirectionalLight(mode==='office'?0xfff9ef:0xffe3ad,mode==='office'?1.08:1.40);key.position.set(mode==='office'?-1.4:5,mode==='office'?6:8,mode==='office'?1:5);if(mode==='office'&&!getSave().powerSaving){key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-9,right:8,top:7,bottom:-7,near:.1,far:30});key.shadow.bias=-.0004;key.shadow.normalBias=.018}lights.add(key);
 const rim=new T.DirectionalLight(0xa8cbff,mode==='office'?.24:.68);rim.position.set(-5,5,-4);lights.add(rim);if(mode==='office')officeLightRig={rim,key};
}
function makeContact(parent,x,y,z,w,d){
 const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,3,32,32,32);r.addColorStop(0,'rgba(12,19,30,.60)');r.addColorStop(.5,'rgba(12,19,30,.24)');r.addColorStop(1,'rgba(12,19,30,0)');g.fillStyle=r;g.fillRect(0,0,64,64);
 const t=new T.CanvasTexture(c);temporaryTextures.add(t);
 const o=mesh(parent,new T.PlaneGeometry(w,d),tempMat(new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,opacity:.80,toneMapped:false})),x,y,z);o.rotation.x=-Math.PI/2;return o;
}
function makeBox(){
 const b=new T.Group(),card=mat(0xf4e5c9),red=mat(0xce554d);
 const faces=boxTextures(chosenSeries),{front,back,side,top}=faces;
 const third=chosenSeries==='series3';
 block(b,0,.805,0,1.12,1.61,.94,third?[faces.right,faces.left,faces['top-unsealed'],faces.bottom,front,back]:[side,side,top,card,front,back]);
 strip=block(b,0,1.626,third?.005:0,1.09,.027,.145,third?[red,red,faces.seal,red,red,red]:red);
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
 createScenery(T,scene,sceneryOwned());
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
 stationContact=makeContact(station,0,.078,0,1.62,1.21);boxRoot=makeBox();scene.add(boxRoot);boxRoot.position.y=.1;
 glove=makeGlove();scene.add(glove);glove.visible=false;
 showcase=new T.Group();scene.add(showcase);
 cyl(showcase,0,.15,0,1.04,1.18,.2,mat(0x344456,.5));cyl(showcase,0,.26,0,.98,1.04,.045,mat(0xf4c64e,.3));makeContact(showcase,0,.286,0,1.6,1.4);showcase.visible=false;
 figure=null;figureId=null;figureActor=null;
 if(phase==='peek'||phase==='reveal'||phase==='inspect')showFigure(phase==='peek'?state().pending?.id:reveal?.id,phase==='peek',token);
}
async function showFigure(id,silhouette,token=loadToken){
 if(!id||fallback)return;
 try{
  if(token!==loadToken||!open||sceneMode!=='delivery')return;
  {
   const asset=await resource(id,token);
   if(token!==loadToken||!open||sceneMode!=='delivery')return;
   if(figure)scene.remove(figure);figure=asset.clone(true);figureId=id;figureActor=null;
   if(silhouette)figure.traverse(o=>{if(o.isMesh)o.material=tempMat(new T.MeshBasicMaterial({color:0x030507,toneMapped:false}))});
  }
  const bb=new T.Box3().setFromObject(figure),h=bb.max.y-bb.min.y;figureBaseScale=1.62/Math.max(.01,h);figure.scale.setScalar(figureBaseScale);
  figure.position.set(0,.29-bb.min.y*figureBaseScale,0);scene.add(figure);officeDirty=true;
 }catch(err){if(token===loadToken&&open){console.warn('blindbox figure',err);showFallback(true)}}
}
// Reuse the real startup loading card, with progress tied to room/model steps.
let officeLoading=null;
function endOfficeLoading(token=null){if(!officeLoading||(token!==null&&officeLoading.token!==token))return;clearInterval(officeLoading.timer);officeLoading=null;$('boot6').hidden=true;$('bootFallback').hidden=true;}
function startOfficeLoading(token){
 endOfficeLoading();const el=$('boot6'),bar=$('bootBar'),msg=$('bootText'),percent=$('bootPercent'),tip=$('bootJoke')?.querySelector('p'),back=$('bootFallback');
 const lines=['辦公室的椅子，比機台還難坐到。','不要說今天很閒，機台會聽到。','交接內容：持續觀察。觀察了三年。','下班前五分鐘，機台突然有了自己的想法。','咖啡是咖啡，扭蛋是精神糧食。'];
 let i=Math.floor(Math.random()*lines.length),start=performance.now();el.hidden=false;back.hidden=true;back.textContent=L('先回展示架','Back to collection');back.onclick=()=>{endOfficeLoading(token);toCollection()};
 const progress=(value,text)=>{if(officeLoading?.token!==token)return;bar.value=value;percent.textContent=value+'%';msg.textContent=text};
 officeLoading={token,timer:setInterval(()=>{if(officeLoading?.token!==token)return;if(tip)tip.textContent=lines[++i%lines.length];if(performance.now()-start>15000)back.hidden=false},2000),progress};
 if(tip)tip.textContent=lines[i];progress(8,L('讀取辦公室模型…','Loading office models…'));return progress;
}
async function setupOffice(tableau=false){
 const token=++loadToken;endOfficeLoading();setupScene('office');if(fallback)return;
 const progress=phase==='explore'?startOfficeLoading(token):null,loadingJobs=[];if(progress)await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));if(token!==loadToken||!open)return;
 // Keep a working exit while the office asset is downloading.
 if(phase==='explore')$('modal-blindbox').classList.remove('bb-office-full');
 officeRoom=null;roomFigures=[];roomActors=[];collectionOnly=phase==='office';
 if(collectionOnly){orbit=0;setupDisplayShelf(token);return}
 if(tableau&&chosenSeries==='series3'){orbit=.25;setupStoreStreet(token);return}
 try{
   const model=await resource('office',token);if(token!==loadToken||!open||fallback||tab!=='office')return;progress?.(40,L('準備桌椅與環境光…','Preparing desks and lighting…'));
   const scenery=createScenery(T,scene,sceneryOwned(),{office:true,enclosed:phase==='explore'});officeRoom=model.clone(true);scene.add(officeRoom);if(phase==='explore')scenery.scale.z=OFFICE_DEPTH;officeDayState=prepareOffice(T,officeRoom,scene,sceneryOwned(),{block,sphere,cyl,mesh,mat},{explore:phase==='explore',teaPrice:base=>authorPrice(getSave(),base)});officeDayState.backdrop=scenery.getObjectByName('office-exterior-backdrop');officeDayState.panorama=scenery.getObjectByName('office-exterior-panorama');updateOfficeLight();renderer.shadowMap.needsUpdate=true;officeDirty=true;
   if(phase==='explore'){
    makeOfficeRecordBoard(officeRoom);makeOfficeHandover(officeRoom);makeMeetingDoor(officeRoom);makeLifePosters(officeRoom);
    const save=getSave(),avatar=buildCharacter3D({charId:save.selectedChar,suitId:save.selectedSuit,casual:true,lowDetail:true});
    avatar.scale.setScalar(.59);applyAvatarTitle(avatar,save);
    avatar.traverse(o=>{if(o.isMesh){temporaryGeometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])temporaryMaterials.add(m);o.castShadow=false}});
    // Physical coworkers are not collectibles; their presence cannot change an award.
    const coworkers=[],pool=CHARACTERS.filter(c=>c.id!==save.selectedChar&&!c.secretUnlock);let choices=[];for(let i=0;i<2;i++)choices.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);
    for(const [id,x,z,rot,waypoints] of [[choices[0]?.id||'ahuang',-3.12,1.45,.2,[[-3.10,-1.65],[-3.07,1.45],[-.15,1.78]]],[choices[1]?.id||'ada',2.65,-.82,2.8,[[2.98,.35],[2.65,-.88],[1.86,-.6]]]]){
     const npc=buildCharacter3D({charId:id,suitId:'suit_white',casual:true,lowDetail:true});npc.scale.setScalar(.56);
     npc.traverse(o=>{if(o.isMesh){temporaryGeometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])temporaryMaterials.add(m)}});
     const bb=new T.Box3().setFromObject(npc);npc.position.set(x,.085-bb.min.y,officePropZ(z));npc.rotation.y=rot;scene.add(npc);const sx=coworkers.length===0?-1.55:-4.45;
     coworkers.push({npc,id,name:CHARACTERS.find(c=>c.id===id)?.name,waypoints:waypoints.map(([x,z])=>[x,officePropZ(z)]),shadow:officeDayState.contact(),floor:.085-bb.min.y,seat:{x:sx,z:officePropZ(-2.08),approach:[sx+.60,-3.2],yaw:0,top:.49}})
    }
    const birds=new T.Group();birds.position.set(-5,2.15,officeWallZ(-3.09));birds.visible=false;
    for(let i=0;i<4;i++){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-.14,.04,0,0,0,0,.14,.04,0,-.14,.04,0,-.05,-.045,0,0,0,0,0,0,0,.05,-.045,0,.14,.04,0],3));g.computeVertexNormals();temporaryGeometries.add(g);const m=tempMat(new T.MeshBasicMaterial({color:0x60717e,side:T.DoubleSide}));const v=new T.Mesh(g,m);v.position.set(i*.40,-i*.10,0);birds.add(v)}scene.add(birds);
    const props=new OfficeProps({T,scene,avatar,bounds:OFFICE_BOUNDS,owned:sceneryOwned(),powerSaving:()=>getSave().powerSaving,onImpact:(r,x,z)=>{sfx('fail');const achieved=onSmash();officeExplorer?.reactToSmash(r,x,z,!!achieved);officeDirty=true;}});
    for(const p of officeDayState.plants||[])props.register(p,'plant','盆栽','Plant');
    // Six small CC0 food props from Kenney Food Kit (2.0), arranged on the shelf.
    const snacks=['candy-bar-wrapper','chocolate-wrapper','cookie-chocolate','soda-can','carton-small','bag'];const snackNames=[['糖果棒','Candy bar'],['巧克力','Chocolate'],['巧克力餅乾','Cookie'],['汽水','Soda'],['小盒飲料','Carton drink'],['洋芋片','Chips']];
    snacks.forEach((id,i)=>loadingJobs.push(resource('snacks/'+id,token).then(src=>{
      if(token!==loadToken||!open||phase!=='explore')return;
      for(let j=0;j<2;j++){const o=src.clone(true),box=new T.Box3().setFromObject(o),size=box.getSize(new T.Vector3()),scale=.23/Math.max(size.x,size.y,size.z,.01),at=box.getCenter(new T.Vector3());
       const y=[.17,.64,1.11][Math.floor(i/2)],x=1.58+(i%2)*.29+j*.10;o.scale.setScalar(scale*.83);o.position.set(x-at.x*scale*.83,y-box.min.y*scale*.83,officePropZ(2.58)-at.z*scale*.83);o.traverse(n=>{if(n.isMesh){n.castShadow=true;n.receiveShadow=true}});scene.add(o);props.register(o,i===3||i===4?'drink':'snack',...snackNames[i])}officeDirty=true;renderer.shadowMap.needsUpdate=true;
    }).catch(e=>e?.code!=='MODEL_SCOPE_CLOSED'&&console.warn('零食載入',id,e))));
    const drinkCup=new T.Group(),cupCanvas=document.createElement('canvas');cupCanvas.width=256;cupCanvas.height=128;const cupG=cupCanvas.getContext('2d');cupG.fillStyle='#c3a37e';cupG.fillRect(0,0,256,128);cupG.fillStyle='#f0e5c9';cupG.fillRect(0,26,256,76);cupG.fillStyle='#3f7257';cupG.font='bold 31px FabIcons,FabRound,sans-serif';cupG.textAlign='center';cupG.fillText('小名',70,61);cupG.fillText('小名',198,61);cupG.font='bold 17px FabIcons,FabRound,sans-serif';cupG.fillText('手作茶飲',70,86);cupG.fillText('手作茶飲',198,86);const cupTex=new T.CanvasTexture(cupCanvas);cupTex.encoding=T.sRGBEncoding;temporaryTextures.add(cupTex);const cupMat=tempMat(new T.MeshStandardMaterial({map:cupTex,roughness:.58}));cyl(drinkCup,0,.01,0,.09,.061,.23,cupMat);cyl(drinkCup,0,.132,0,.095,.095,.015,mat(0xf0e4c8));cyl(drinkCup,.025,.20,0,.011,.011,.17,mat(0x87513d));drinkCup.position.set(0,-.33,.115);avatar.userData.animRefs?.rightArm?.add(drinkCup);drinkCup.visible=false;
    $('modal-blindbox').classList.add('bb-office-full');sceneFade();
    officeExplorer=new OfficeExplorer({T,scene,camera:cam,canvas:$('bb-canvas'),avatar,birds,coworkers,drinkCup,props,onDeskSearch:searchDesk,teaPrice:base=>authorPrice(getSave(),base),onBuyTea:price=>{const game=getSave(),previous=game.coins;if(previous<price)return false;game.coins=previous-price;if(!persistSave()){game.coins=previous;return false}onChange();sfx('success');if(isAuthor(game))showSkillCutIn(game.selectedChar);return true},avatarShadow:officeDayState.contact(),getLyricsTime:()=>audio.themePlaybackInfo(),getLyricCues:()=>getSave().lyricCues,isMuted:()=>audio.muted,powerSaving:()=>getSave().powerSaving,onPing:kind=>sfx(kind==='pantry'?'success':'item'),language:en,onSeriesStep:switchOfficeSeries,seriesLabel:seriesName,startAt:returnFromMeeting?[-1.75,officePropZ(2.32)]:null,markDirty:()=>officeDirty=true,onBoxes:toDelivery,onCatalogue:toCollection,onExit:closePanel,onInteract:p=>{
     sfx('click');if(p.id==='display')toCollection();else if(p.id==='meeting')setupMeeting();else if(p.id==='fabdoor')closePanel();
    }});returnFromMeeting=false;
   }
   if(tableau){
    // A distinct living diorama: the same CC0 office architecture, with
    // eight animated colleagues at different corners instead of a shelf.
    // All display figures are earned; the secret character appears only if owned.
    const spots=[[-1.65,1.45,.12],[-.25,-.12,.5],[-3.15,1.72,.18],[-.43,-1.35,0],[.85,1.52,-.20],[-2.98,-1.35,.25],[1.15,.05,.1],[2.75,1.64,-.42],[3.8,.15,-.3]];
    const fs=figuresFor(chosenSeries);
    for(let i=0;i<fs.length;i++){
      const f=fs[i];if(!state().owned[f.id])continue;
      const [x,z,yaw]=spots[i];resource('shelf/'+f.id,token).catch(()=>resource(f.id,token)).then(src=>{
       if(token!==loadToken||!open||phase!=='tableau')return;
       const g=src.clone(true),bb=new T.Box3().setFromObject(g),scale=.90/Math.max(.01,bb.max.y-bb.min.y);
       g.scale.setScalar(scale);g.position.set(x,.085-bb.min.y*scale,z);g.rotation.y=yaw;scene.add(g);roomFigures.push(g);officeDirty=true;renderer.shadowMap.needsUpdate=true;
      }).catch(e=>{if(e?.code!=='MODEL_SCOPE_CLOSED')console.warn(e)});
    }
    if(chosenSeries==='series2'){
     const stand=mat(0xdfa96b),accent=mat(0x7eb29a);
     for(let x of [-2.7,0,2.7]){block(scene,x,.12,2.35,1.8,.16,.64,stand);block(scene,x,.21,2.35,1.76,.04,.60,accent)}
    }
    // Miniature diorama presentation: gold plaque on the front edge and warmer side light.
    const plaque=document.createElement('canvas');plaque.width=640;plaque.height=160;const c=plaque.getContext('2d');
    c.fillStyle='#222b38';c.fillRect(0,0,640,160);c.strokeStyle='#e8bb54';c.lineWidth=12;c.strokeRect(6,6,628,148);
    c.fillStyle='#f5d481';c.font='bold 54px FabIcons, FabRound, sans-serif';c.textAlign='center';c.fillText(L(meta().scene,meta().sceneEn),320,79,590);
    c.font='24px FabIcons, FabRound, sans-serif';c.fillText('SERIES '+meta().number+' · '+meta().plaque,320,122);const tex=new T.CanvasTexture(plaque);tex.encoding=T.sRGBEncoding;temporaryTextures.add(tex);
    const m=tempMat(new T.MeshBasicMaterial({map:tex}));const sign=mesh(scene,new T.PlaneGeometry(2.3,.58),m,0,.25,2.88);sign.rotation.x=-.32;
    renderer.shadowMap.needsUpdate=true;return;
   }
   loadingJobs.push(refreshOfficeShelf(token));
   if(progress){progress(78,L('同事與收藏品載入中…','Loading coworkers and figures…'));await Promise.allSettled(loadingJobs);
    if(token!==loadToken||!open||phase!=='explore')return;progress(100,L('辦公室已就緒','Office ready'));officeDirty=true;
    await new Promise(r=>setTimeout(r,180));if(token===loadToken){endOfficeLoading(token);sceneFade();}
   }
 }catch(err){endOfficeLoading(token);if(token===loadToken&&open){console.warn('office',err);showFallback(true)}}
}

// The third set gets its own toy-scale street instead of reusing the office.
function setupStoreStreet(token){
 scene.background=new T.Color(0xe8ded0);
 const cream=mat(0xf6e5ca),wood=mat(0xb08d67),dark=mat(0x304c4a),road=mat(0xadb1a9);
 const base=new T.Group();scene.add(base);
 block(base,0,-.16,0,6.1,.32,4.25,dark);
 block(base,0,.019,0,5.94,.05,4.08,cream);
 block(base,0,.061,.52,5.70,.04,2.30,road);
 for(let j=0;j<7;j++)block(base,-2.42+j*.81,.085,1.70,.44,.012,.07,cream);
 const stalls=[[-1.95,'超商','SHOP',0x3f887c],[0,'早餐店','BREAKFAST',0xd98161],[1.95,'飲料店','TEA & COFFEE',0xdab35f]];
 stalls.forEach(([x,zh,eng,col])=>{
  const group=new T.Group();group.position.set(x,0,-1.40);base.add(group);const accent=mat(col);
  block(group,0,.28,0,1.66,.44,.70,cream);
  block(group,0,.52,.045,1.76,.065,.80,wood);
  block(group,0,1.04,-.35,1.6,.99,.095,cream);
  for(const xp of [-.77,.77])block(group,xp,1.05,-.03,.07,1.01,.66,dark);
  block(group,0,1.14,-.28,1.42,.56,.025,accent);
  for(let i=0;i<7;i++)block(group,-.72+i*.24,1.57,.02,.24,.10,.82,i%2?cream:accent);
  for(let i=0;i<7;i++)block(group,-.72+i*.24,1.50,.45,.23,.14,.06,i%2?cream:accent);
  const sign=document.createElement('canvas');sign.width=320;sign.height=100;const g=sign.getContext('2d');
  g.fillStyle='#f7ead3';g.fillRect(0,0,320,100);g.strokeStyle='#304c4a';g.lineWidth=5;g.strokeRect(3,3,314,94);
  g.fillStyle='#304c4a';g.textAlign='center';g.font='bold 38px FabRound,sans-serif';g.fillText(L(zh,eng),160,64,295);
  const t=new T.CanvasTexture(sign);t.encoding=T.sRGBEncoding;temporaryTextures.add(t);
  mesh(group,new T.PlaneGeometry(1.40,.35),tempMat(new T.MeshStandardMaterial({map:t,roughness:.8})),0,1.79,.37);
  for(let i=0;i<3;i++)block(group,-.42+i*.42,.62,-.06,.22,.18,.20,i%2?accent:cream);
  // Miniature menu board and storefront packages.
  block(group,-.57,1.0,-.22,.23,.36,.05,dark);
  for(let i=0;i<4;i++)block(group,-.57,.88+.068*i,-.19,.14,.017,.009,cream);
 });
 const spots=[[-2.15,-.32],[.04,-.32],[-.94,-.36],[1.03,-.32],[2.14,-.32],[1.34,.80],[-1.26,.80],[-.03,.80],[2.43,.86]];
 figuresFor('series3').forEach((f,i)=>{if(!state().owned[f.id])return;resource('shelf/'+f.id,token).catch(()=>resource(f.id,token)).then(src=>{
  if(token!==loadToken||!open||phase!=='tableau')return;
  const g=src.clone(true),bb=new T.Box3().setFromObject(g),scale=.86/Math.max(.01,bb.max.y-bb.min.y),[x,z]=spots[i];
  g.scale.setScalar(scale);g.position.set(x,.09-bb.min.y*scale,z);g.rotation.y=(i%2?-.10:.10);
  g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});scene.add(g);roomFigures.push(g);officeDirty=true;renderer.shadowMap.needsUpdate=true;
 }).catch(e=>{if(e?.code!=='MODEL_SCOPE_CLOSED')console.warn(e)});});
 const c=document.createElement('canvas');c.width=768;c.height=192;const t=c.getContext('2d');
 t.fillStyle='#304c4a';t.fillRect(0,0,768,192);t.strokeStyle='#e8bb54';t.lineWidth=12;t.strokeRect(6,6,756,180);
 t.fillStyle='#f6e5ca';t.textAlign='center';t.font='bold 67px FabRound,sans-serif';t.fillText(L('台灣店員小商街','Taiwan shop street'),384,95,710);
 t.font='30px FabRound,sans-serif';t.fillText('VOL. 03 · SHOP STREET',384,150);
 const texture=new T.CanvasTexture(c);texture.encoding=T.sRGBEncoding;temporaryTextures.add(texture);
 const plaque=mesh(base,new T.PlaneGeometry(2.55,.64),tempMat(new T.MeshBasicMaterial({map:texture})),0,.05,2.145);plaque.rotation.x=-.30;
 renderer.shadowMap.needsUpdate=true;officeDirty=true;
}
function refreshOfficeShelf(token=loadToken){
 if(token!==loadToken||!scene||phase!=='explore')return;
 for(const g of roomFigures)scene.remove(g);roomFigures=[];
 shelfScope?.close();shelfScope=modelCache.scope();const scope=shelfScope,gen=++shelfGeneration,series=chosenSeries;
 const pending=[];figuresFor(series).forEach((f,i)=>{if(!state().owned[f.id])return;
  pending.push(scope.load('shelf/'+f.id).catch(()=>scope.load(f.id)).then(src=>{
   if(gen!==shelfGeneration||token!==loadToken||phase!=='explore'||!open)return;
   const g=src.clone(true),bb=new T.Box3().setFromObject(g),scale=.39/Math.max(.01,bb.max.y-bb.min.y);g.scale.setScalar(scale);
   g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});g.rotation.y=Math.PI/2;
   g.position.set(-6.52,.19+Math.floor(i/3)*.51-bb.min.y*scale,1.37-(i%3)*.48);g.userData.figureId=f.id;
   scene.add(g);roomFigures.push(g);officeDirty=true;renderer.shadowMap.needsUpdate=true;
  }).catch(e=>{if(e?.code!=='MODEL_SCOPE_CLOSED')console.warn('shelf',e)}));
 });
 officeDirty=true;renderer.shadowMap.needsUpdate=true;return Promise.allSettled(pending);
}
function switchOfficeSeries(){if(phase!=='explore')return;const keys=Object.keys(SERIES);chosenSeries=keys[(keys.indexOf(chosenSeries)+1)%keys.length];refreshOfficeShelf();sfx('click');return seriesName()}
function setupDisplayShelf(token){
 createScenery(T,scene,sceneryOwned(),{office:false});const wood=mat(0xa58257,0,.78),edge=mat(0x725b44,0,.8),bg=mat(0x4d6271,0,.9);
 const g=new T.Group();g.name='blindbox-display-shelf';scene.add(g);block(g,0,1.05,-.28,2.12,2.02,.08,bg);
 for(const x of [-1.04,1.04])block(g,x,1.05,0,.08,2.10,.65,edge);
 for(const y of [.15,.70,1.25,1.80])block(g,0,y,0,2.12,.08,.65,wood);
 for(const [i,f] of figuresFor(chosenSeries).entries()){if(!state().owned[f.id])continue;resource('shelf/'+f.id,token).catch(()=>resource(f.id,token)).then(src=>{
  if(token!==loadToken||!open||!collectionOnly)return;const o=src.clone(true),bb=new T.Box3().setFromObject(o),scale=.42/Math.max(.01,bb.max.y-bb.min.y);o.scale.setScalar(scale);o.rotation.y=0;o.position.set(-.61+(i%3)*.61,.19+Math.floor(i/3)*.55-bb.min.y*scale,.04);scene.add(o);roomFigures.push(o);officeDirty=true;
 }).catch(e=>{if(e?.code!=='MODEL_SCOPE_CLOSED')console.warn(e)})}
 officeDirty=true;
}
function searchDesk(){
 const s=getSave(),a=s.officeGoodLuck;if(!a)return '沒有這班的抽屜紀錄。';if(a.checked)return '這班已經翻過啦。';
 const oldCoins=s.coins;s.officeGoodLuck={...a,checked:true};if(a.found===true)s.coins+=Math.max(10,Math.min(20,Number(a.amount)||10));
 if(!persistSave()){s.coins=oldCoins;s.officeGoodLuck=a;return '無法儲存，稍後再試。'}
 onChange();if(a.found===true){const found=s.coins-oldCoins;onLuckyDesk();sfx('success');return '哇，抽屜裡有 '+found+' 扭蛋幣！'}return '只有迴紋針跟一張舊便條。下班再來看看。';
}
function applyAvatarTitle(avatar,save){
 const t=activeMeetingTitle(save);if(t){avatar.userData.displayTitle=en()?t.en:t.zh;avatar.userData.authorTitle=t.id==='author';}
}
function makeLifePosters(room){
 const c=document.createElement('canvas');c.width=768;c.height=768;const g=c.getContext('2d');
 const data=[['ESG 環保日','自備杯 · 少一點塑膠','本週五 12:00','♻','#6c9571'],['本週餐廳特賣','雞腿飯 85 元','甜點買一送一','🍱','#b28a59'],['失物招領','誰的咖啡杯？','第三天了拜託認領','☕','#8699aa'],['週五團購','珍奶．豆花．雞排','先下哨再取餐','🎁','#ae7d81']];
 data.forEach(([title,line,small,icon,color],i)=>{
  const x=(i%2)*384,y=Math.floor(i/2)*384;g.fillStyle='#e7d9bd';g.fillRect(x,y,384,384);g.fillStyle=color;g.fillRect(x+12,y+12,360,360);g.fillStyle='#fff4da';g.fillRect(x+24,y+24,336,336);
  g.fillStyle=color;g.font='bold 48px FabIcons,FabRound,sans-serif';g.textAlign='center';g.fillText(icon,x+192,y+104);
  g.font='bold 40px FabRound,sans-serif';g.fillText(title,x+192,y+168,310);g.font='30px FabRound,sans-serif';g.fillText(line,x+192,y+235,310);g.font='24px FabRound,sans-serif';g.fillText(small,x+192,y+302,300);g.fillRect(x+80,y+326,224,2);
 });
 const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;temporaryTextures.add(t);const m=tempMat(new T.MeshStandardMaterial({map:t,roughness:.92,side:T.DoubleSide}));
 const mounts=[[-7.18,1.66,-3.19,Math.PI/2],[-6.21,1.73,officeWallZ(2.84)-.025,Math.PI],[-7.18,1.66,2.80,Math.PI/2],[.05,2.56,officeWallZ(2.84)-.024,Math.PI]];
 mounts.forEach(([x,y,z,ry],i)=>{const geo=new T.PlaneGeometry(.60,.60),uv=geo.attributes.uv;for(let j=0;j<uv.count;j++){uv.setXY(j,uv.getX(j)*.5+(i%2)*.5,uv.getY(j)*.5+(1-Math.floor(i/2))*.5)}const o=mesh(room,geo,m,x,y,z);o.name='Office lifestyle poster '+i;o.rotation.y=ry});
}
function makeMeetingDoor(room){
 const z=officeWallZ(2.84)-.08,x=-1.75,frame=mat(0x647f8c,.25,.56),glass=mat(0xa5c0c8,0,.32);
 block(room,x,1.10,z,1.48,2.12,.10,frame).name='Meeting entrance frame';
 block(room,x,1.10,z-.065,1.28,1.92,.036,glass);block(room,x-.49,1.05,z-.10,.065,.28,.045,mat(0xc3cfd4,.80,.30));
 const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d');g.fillStyle='#476577';g.fillRect(0,0,512,128);g.fillStyle='#fff4d8';g.font='bold 66px FabRound,sans-serif';g.textAlign='center';g.fillText('會議室  →',256,88);
 const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;temporaryTextures.add(t);const m=tempMat(new T.MeshStandardMaterial({map:t,roughness:.87,side:T.DoubleSide}));const sign=mesh(room,new T.PlaneGeometry(1.32,.33),m,x,2.43,z-.09);sign.rotation.y=Math.PI;
}
function commitMeeting(result){
 const save=getSave(),before={meeting:save.meeting,coins:save.coins,tickets:save.blindbox.tickets};
 const award=applyMeetingResult(save,result);
 if(!award)return false;
 if(!persistSave()){save.meeting=before.meeting;save.coins=before.coins;save.blindbox.tickets=before.tickets;return false}
 onChange();refreshBlindboxBadge();meetingRoomState?.updateRecord(save);const t=activeMeetingTitle(save);officeExplorer?.setPlayerTitle(t?(en()?t.en:t.zh):'',t?.id==='author');return award;
}
function beginMeetingTask(){
 if(phase!=='meeting'||meetingGameDispose||!officeExplorer)return;
 officeExplorer.suspend();
 meetingGameDispose=openMeetingGame({parent:$('bb-stage'),save:getSave,commit:commitMeeting,language:en,powerSaving:()=>getSave().powerSaving,playSfx:sfx,
  onClose:()=>{meetingGameDispose=null;if(phase==='meeting'){officeExplorer?.resume();officeDirty=true}},
  onComplete:()=>{officeDirty=true}
 });
}
function setupMeeting(){
 if(!officeVisit||!open||fallback)return;
 ++loadToken;phase='meeting';tab='office';setupScene('office');sceneMode='meeting';
 $('modal-blindbox').classList.add('bb-office-full');$('bb-stage').classList.add('office');$('bb-bubble').hidden=true;$('bb-box-zoom').hidden=true;$('bb-fallback').hidden=true;sceneFade();
 const save=getSave(),M=meetingRoomState=createMeetingRoom(T,scene,sceneryOwned(),{block,cyl,sphere,mesh,mat},save);
 const avatar=buildCharacter3D({charId:save.selectedChar,suitId:save.selectedSuit,casual:true,lowDetail:true});avatar.scale.setScalar(.59);applyAvatarTitle(avatar,save);
 const ownActor=o=>o.traverse(n=>{if(n.isMesh){temporaryGeometries.add(n.geometry);for(const m of [].concat(n.material||[]))temporaryMaterials.add(m);n.castShadow=false}});
 ownActor(avatar);
 const pool=CHARACTERS.filter(c=>c.id!==save.selectedChar&&!c.secretUnlock),coworkers=[];
 for(const [x,z,waypoints] of [[-2.45,-1.78,[[-2.45,-1.78],[-2.45,1.82],[-3.0,.0]]],[2.45,1.74,[[2.45,1.74],[2.45,-2.0],[3.1,.0]]]]){
  const id=pool.splice(Math.floor(Math.random()*pool.length),1)[0]?.id||'rookie';
  const npc=buildCharacter3D({charId:id,suitId:'suit_white',casual:true,lowDetail:true});npc.scale.setScalar(.55);ownActor(npc);const b=new T.Box3().setFromObject(npc);npc.position.set(x,.085-b.min.y,z);scene.add(npc);
  coworkers.push({npc,id,name:CHARACTERS.find(c=>c.id===id)?.name,waypoints,shadow:M.contact(),floor:.085-b.min.y});
 }
 const seatedId=pool.splice(Math.floor(Math.random()*pool.length),1)[0]?.id||'rookie',seated=buildCharacter3D({charId:seatedId,suitId:'suit_white',casual:true,lowDetail:true});seated.scale.setScalar(.55);ownActor(seated);
 const a=seated.userData.animRefs;seated.position.set(-1.35,.53-(a?.leftLeg.position.y||.389)*.55+.065,0);seated.rotation.y=Math.PI/2;
 if(a){a.leftLeg.rotation.x=a.rightLeg.rotation.x=-1.44;a.leftArm.rotation.x=a.rightArm.rotation.x=-1.25;a.head.rotation.x=.10;for(const leg of [a.leftLeg,a.rightLeg])if(leg.userData.knee)leg.userData.knee.rotation.x=1.4;}
 scene.add(seated);coworkers.push({npc:seated,id:seatedId,name:CHARACTERS.find(c=>c.id===seatedId)?.name,seated:true,waypoints:[],floor:seated.position.y});
 cam.fov=77;cam.updateProjectionMatrix();renderer.shadowMap.needsUpdate=true;
 officeExplorer=new OfficeExplorer({T,scene,camera:cam,canvas:$('bb-canvas'),avatar,coworkers,avatarShadow:M.contact(),layout:MEETING_LAYOUT,startAt:[0,2.65],roomKind:'meeting',titleText:L('白光會議室','White-light meeting room'),
  getLyricsTime:()=>audio.themePlaybackInfo(),getLyricCues:()=>getSave().lyricCues,isMuted:()=>audio.muted,powerSaving:()=>getSave().powerSaving,language:en,markDirty:()=>officeDirty=true,
  onInteract:p=>{sfx('click');if(p.id==='meeting-return'){returnFromMeeting=true;toOffice()}else if(p.id==='meeting-task')beginMeetingTask();else if(p.id==='meeting-board'){const m=sanitizeMeeting(getSave().meeting);officeExplorer?.speak(L('最高 '+m.best+' 分｜完成 '+m.clears+' 場','Best '+m.best+' / 1000 · '+m.clears+' completed'))}}
 });officeDirty=true;
}
function makeOfficeRecordBoard(room){
 const s=getSave(),score=Number(s.stats.bestStdScore)||0;
 const diary=s.shiftDiary?.find(d=>d.mode==='standard'&&Number(d.finalScore)===score);
 const holder=CHARACTERS.find(c=>c.id===s.stats.bestStdChar)||CHARACTERS.find(c=>c.name===diary?.char);
 const shown=holder||CHARACTERS.find(c=>c.id===s.selectedChar)||CHARACTERS[0];
 const c=document.createElement('canvas');c.width=768;c.height=420;const g=c.getContext('2d');
 g.fillStyle='#d9e2df';g.fillRect(0,0,768,420);g.fillStyle='#f8f9ed';g.fillRect(14,14,740,392);g.strokeStyle='#7896a0';g.lineWidth=3;g.strokeRect(26,26,716,368);
 g.fillStyle='#365b64';g.font='bold 42px FabIcons, FabRound, sans-serif';g.textAlign='left';g.fillText('一般模式・值班最高紀錄',59,81);
 g.fillStyle='#a86e2b';g.font='bold 91px FabIcons, FabRound,sans-serif';g.fillText(score.toLocaleString(),58,211,480);
 g.fillStyle='#425c66';g.font='bold 28px FabIcons, FabRound,sans-serif';g.fillText(holder?('紀錄保持者：'+holder.name):score?'舊紀錄・角色未留存':'紀錄等你來刷新！',58,293,510);
 g.font='22px FabIcons, FabRound,sans-serif';g.fillText(holder?'BEST SHIFT RECORD':'右側：目前出勤角色',58,353);g.strokeStyle='#bbbbb0';g.strokeRect(569,129,154,161);
 // Render the actual character once into a tiny offscreen target, then bake it into the whiteboard texture.
 try{
  const root=buildCharacter3D({charId:shown.id,suitId:s.selectedSuit,casual:true,lowDetail:true}),h=root.userData.animRefs?.head;
  root.traverse(o=>{if(o.isMesh){temporaryGeometries.add(o.geometry);for(const v of Array.isArray(o.material)?o.material:[o.material])temporaryMaterials.add(v)}});
  if(h){
   h.parent?.remove(h);h.position.set(0,0,0);
   const portraitScene=new T.Scene();lightArt(T,portraitScene);portraitScene.background=new T.Color(0xeae2cb);portraitScene.add(h);
   portraitScene.add(new T.HemisphereLight(0xffffff,0x9da2a6,1.7));const lit=new T.DirectionalLight(0xfff5dc,1.0);lit.position.set(-2,4,4);portraitScene.add(lit);
   const box=new T.Box3().setFromObject(h),center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());
   const radius=Math.max(size.x,size.y)*.58;
   const pc=new T.OrthographicCamera(-radius,radius,radius,-radius,.1,12);pc.position.set(center.x,center.y+.02,center.z+4);pc.lookAt(center);
   const target=new T.WebGLRenderTarget(160,160);const oldTarget=renderer.getRenderTarget(),rgba=new Uint8Array(160*160*4);
   try{renderer.setRenderTarget(target);renderer.render(portraitScene,pc);renderer.readRenderTargetPixels(target,0,0,160,160,rgba)}
   finally{renderer.setRenderTarget(oldTarget);target.dispose()}
   const face=document.createElement('canvas');face.width=face.height=160;const fg=face.getContext('2d'),pixels=fg.createImageData(160,160);
   for(let y=0;y<160;y++)pixels.data.set(rgba.subarray((159-y)*640,(160-y)*640),y*640);
   fg.putImageData(pixels,0,0);g.drawImage(face,573,133,146,151);
  }
 }catch(err){g.fillStyle='#365b64';g.font='bold 48px FabIcons,FabRound,sans-serif';g.textAlign='center';g.fillText(String(shown.name).slice(0,2),646,220)}
 const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;temporaryTextures.add(tex);
 const m=tempMat(new T.MeshStandardMaterial({map:tex,roughness:.92,side:T.DoubleSide}));const panel=mesh(room,new T.PlaneGeometry(2.18,1.19),m,4.195,1.69,officeWallZ(-1.75));panel.name='office-best-score-whiteboard-2d';panel.userData.portraitKind='baked-2d';panel.rotation.y=-Math.PI/2;
}
function makeOfficeHandover(room){
 const s=getSave(),last=s.shiftDiary?.[0],c=document.createElement('canvas');c.width=768;c.height=420;const g=c.getContext('2d');
 g.fillStyle='#d8e3dd';g.fillRect(0,0,768,420);g.fillStyle='#f9faee';g.fillRect(17,17,734,386);g.fillStyle='#3c5c68';g.textAlign='left';g.font='bold 48px FabIcons,FabRound,sans-serif';g.fillText('值班交接事項',52,84);
 g.font='bold 31px FabIcons,FabRound,sans-serif';g.fillText(last?'最近一班 · '+(last.char||'值班員'):'尚未交班',52,170);g.fillText(last?'考績 '+last.grade+'　｜　'+(last.finalScore||0).toLocaleString()+' 分':'前一班的紀錄將顯示於此',52,235);if(last)g.fillText('Alarm 排除 '+(last.solved||0)+'　失敗 '+(last.failed||0),52,301);
 const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;temporaryTextures.add(t);const screen=mesh(room,new T.PlaneGeometry(1.65,.91),tempMat(new T.MeshStandardMaterial({map:t,roughness:.95})),3.16,1.99,officeWallZ(2.805));screen.rotation.y=Math.PI;screen.name='handover-projector-screen';block(room,3.16,2.47,officeWallZ(2.79),1.76,.07,.09,mat(0x8193a0));
 const d=document.createElement('canvas');d.width=d.height=256;const clockTex=new T.CanvasTexture(d);clockTex.encoding=T.sRGBEncoding;temporaryTextures.add(clockTex);
 const clock=mesh(room,new T.PlaneGeometry(.43,.43),tempMat(new T.MeshBasicMaterial({map:clockTex,transparent:true})),.18,2.56,officeWallZ(2.805));clock.rotation.y=Math.PI;clock.name='office-wall-clock';officeDayState.clock={canvas:d,texture:clockTex};updateClock();
}
function updateClock(){
 const c=officeDayState?.clock;if(!c)return;const g=c.canvas.getContext('2d'),n=new Date();g.clearRect(0,0,256,256);
 g.fillStyle='#40525a';g.beginPath();g.arc(128,128,122,0,Math.PI*2);g.fill();g.fillStyle='#fff6dc';g.beginPath();g.arc(128,128,111,0,Math.PI*2);g.fill();
 g.fillStyle='#43545a';g.textAlign='center';g.textBaseline='middle';g.font='bold 24px FabIcons,FabRound,sans-serif';
 for(let i=1;i<=12;i++){const a=i*Math.PI/6-Math.PI/2;g.fillText(i,128+87*Math.cos(a),128+87*Math.sin(a))}
 function hand(a,l,w){g.beginPath();g.moveTo(128,128);g.lineTo(128+l*Math.cos(a),128+l*Math.sin(a));g.lineWidth=w;g.lineCap='round';g.strokeStyle='#43545a';g.stroke()}
 hand((n.getHours()%12+n.getMinutes()/60)*Math.PI/6-Math.PI/2,59,8);hand(n.getMinutes()*Math.PI/30-Math.PI/2,82,5);c.texture.needsUpdate=true;
}
function updateOfficeLight(){
 if(!officeDayState||!officeLightRig)return;
 const {day,dusk}=officeDaylight(),{sky,city,windows,backdrop,panorama}=officeDayState;
 const skyColor=new T.Color(0x344b70).lerp(new T.Color(0x9abed7),day).lerp(new T.Color(0xc08877),dusk*.50);if(scene?.background?.isColor)scene.background.copy(skyColor);
 for(const m of sky){m.color.copy(skyColor);m.emissive?.setHex(0x253b60);m.emissiveIntensity=.11*(1-day)}
 for(const [m,base] of city)m.color.copy(base).multiplyScalar(.38+.55*day);
 for(const m of windows){m.color.setHex(0x8fabbc).lerp(new T.Color(0xe2d29f),1-day);m.emissive?.setHex(0xf6ca75);m.emissiveIntensity=.30*(1-day)}
 if(backdrop?.material?.color)backdrop.material.color.setHex(0x344b70).lerp(new T.Color(0xd0dce4),day).lerp(new T.Color(0xd2a398),dusk*.25);if(panorama?.material?.color&&backdrop?.material?.color)panorama.material.color.copy(backdrop.material.color);
 officeLightRig.rim.color.setHex(0x8ca7d8).lerp(new T.Color(0xf2e6d4),dusk*.6);officeLightRig.rim.intensity=.14+day*.49;
 // Ceiling key stays cool white at night. Static furniture shadows remain cached.
 officeLightRig.key.intensity=.89+day*.12;updateClock();officeDirty=true;
}
function showFallback(force=false){
 if(force)fallback=true;if(fallback)$('modal-blindbox').classList.remove('bb-office-full');
 if(phase==='explore'){phase='office';sync();return}
 const el=$('bb-fallback');el.hidden=false;
 if(tab==='office'&&phase!=='inspect'){stopExplore();el.innerHTML='<strong>'+L('3D 暫不可用，收藏清單仍可使用。','3D unavailable; your collection is still accessible.')+'</strong>'}
 else if(phase==='peek'){el.textContent='◼  '+L('剪影已就緒','Silhouette ready')}
 else if(phase==='reveal'||phase==='inspect'){el.textContent=reveal?name(def(reveal.id)):'📦'}
 else{el.innerHTML='<img alt="Packaging" src="'+ROOT+facePath(chosenSeries,'front')+'">'}
}
function resize(){
 if(!renderer)return;
 const e=$('bb-stage'),w=Math.max(1,e.clientWidth),h=Math.max(1,e.clientHeight);
 const pr=renderBudget.ratio(renderPixelRatio(getSave().powerSaving,devicePixelRatio,innerWidth,{blindbox:true}),{powerSaving:!!getSave().powerSaving});if(Math.abs(renderer.getPixelRatio()-pr)>.01){renderer.setPixelRatio(pr);officeDirty=true;}
 if(renderer.domElement.width!==Math.floor(w*renderer.getPixelRatio())||renderer.domElement.height!==Math.floor(h*renderer.getPixelRatio())){renderer.setSize(w,h,false);officeDirty=true;}
 if(Math.abs(cam.aspect-w/h)>.0001){cam.aspect=w/h;cam.updateProjectionMatrix();officeDirty=true;}
}
function beginDelivery(){
 const s=getSave(),b=state(),pay=!b.tickets&&!b.pending;
 if(pay&&s.coins<blindboxPrice(s))return;
 const existing=!!b.pending;const pending=commitBox(save=>beginBox(save,Math.random,{pay,series:chosenSeries}));if(!pending)return;if(!existing&&pay&&collectorRate(s))showSkillCutIn(s.selectedChar);
 if(existing){phase=pending.stage==='delivered'?'tear':pending.stage==='torn'?'peekReady':'peek';start=time();sync();setupDelivery();return}
 chosenSeries=seriesFor(pending.id);phase='shipping';start=time();tear=0;tipNext=time()+900;sync();bubble(0);setupDelivery();sfx('item');
}
function startTear(){if(phase!=='shipping')return;phase='tear';start=time();tear=0;boxView=.32;boxElev=.68;sync();sfx('spark');flash()}
function completeTear(){
 if(phase!=='tear')return;
 if(!commitBox(s=>setBoxStage(s,'torn'))){tear=0;renderTear();return}tear=1;phase='peekReady';start=time();sfx('paper');sync();boxBurst('tear')
}
function peekBox(){
 if(phase!=='peekReady')return;
 if(!commitBox(s=>setBoxStage(s,'peek')))return;phase='peek';orbit=.28;start=time();sync();showFigure(state().pending.id,true);sfx('swipe');
}
function revealBox(){
 if(phase!=='peek'||!scratch?.finished)return;const result=commitBox(finishBox);if(!result)return;
 reveal=result;chosenSeries=result.series;if(fullSet())onSet(chosenSeries);phase='reveal';orbit=.16;start=time();sync();showFigure(result.id,false);sfx('success');flash();boxBurst(def(result.id)?.hidden?'secret':'reveal');
}
let burstTimer;
function clearBoxBurst(){clearTimeout(burstTimer);const el=$('bb-effect');el.replaceChildren();el.className='';}
function boxBurst(kind){
 clearBoxBurst();
 const el=$('bb-effect'),low=getSave().powerSaving||matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(low)return;
 el.className='bb-burst '+kind;
 for(let i=0,n=kind==='secret'?28:kind==='tear'?12:20;i<n;i++){
  const p=document.createElement('i'),a=2*Math.PI*i/n,d=48+(i%4)*20;
  p.className=(i%3===0?'bb-burst-star':'bb-burst-spark');
  p.style.setProperty('--dx',Math.round(Math.cos(a)*d)+'px');p.style.setProperty('--dy',Math.round(Math.sin(a)*d)+'px');p.style.setProperty('--turn',(i*37%260-130)+'deg');p.style.setProperty('--delay',(i%5)*.025+'s');p.style.setProperty('--particle',kind==='secret'?['#f6c340','#fff4be','#ffb049'][i%3]:['#9de4e3','#fff2cf','#e6b7f7'][i%3]);el.append(p)
 }
 if(kind!=='tear'){const ring=document.createElement('span');ring.className='bb-burst-ring';el.prepend(ring)}
 if(kind==='secret'){const tag=document.createElement('b');tag.className='bb-burst-secret-tag';tag.textContent='SECRET ✦';el.append(tag)}
 burstTimer=setTimeout(clearBoxBurst,1550);
}
function flash(){const f=$('bb-flash'),s=$('bb-stage');f.classList.remove('flash');s.classList.remove('shake');if(getSave().powerSaving||matchMedia('(prefers-reduced-motion: reduce)').matches)return;void f.offsetWidth;f.classList.add('flash');s.classList.add('shake')}
export function openOfficeAfterShift(){return openPanel(true)}
function openPanel(afterClear=false){
 if(open)return;officeVisit=afterClear===true;
 sceneFade();$('modal-blindbox').classList.remove('hidden');document.body.classList.add('bb-open');open=true;tab='delivery';reveal=null;tear=0;orbit=.28;zoom=1;officeFocus=false;
 const pending=state().pending;if(pending)chosenSeries=seriesFor(pending.id);
 phase=officeVisit?'explore':pending?pending.stage==='delivered'?'tear':pending.stage==='torn'?'peekReady':'peek':'office';
 if(officeVisit||!pending){tab='office';officeFocus=!officeVisit;}start=time();preloadPaper();ensureRenderer();if(fallback&&phase==='explore'){phase='office'}sync();if(tab==='office')setupOffice();else setupDelivery();if(fallback)showFallback();if(!raf)raf=requestAnimationFrame(loop);sfx('click')
}
function closePanel(){
 if(!open)return;endOfficeLoading();clearBoxBurst();sceneFade();open=false;officeVisit=false;++loadToken;scratch?.destroy();scratch=null;$('modal-blindbox').classList.remove('bb-office-full');
 $('modal-blindbox').classList.add('hidden');document.body.classList.remove('bb-open');if(raf)cancelAnimationFrame(raf);raf=0;cleanupScene();modelCache.clearIdle();scene=null;figureActor=null;returnFromMeeting=false;roomActors=[];sfx('click');onChange();
 $('btn-blindbox').focus({preventScroll:true});
}
function tabEffect(){clearBoxBurst();sceneFade()}
function toCollection(){
 tab='office';officeFocus=true;phase='office';orbit=0;zoom=1;start=time();sync();setupOffice();tabEffect();sfx('click')
}
function toOffice(){if(fallback||!officeVisit)return toCollection();tab='office';phase='explore';officeFocus=false;start=time();sync();setupOffice();tabEffect();sfx('click')}
function toExplore(){if(officeVisit)toOffice()}
function toTableau(){if(!fullSet())return;tab='office';phase='tableau';officeFocus=false;orbit=.6;zoom=1;start=time();sync();setupOffice(true);tabEffect();sfx('success')}
function toDelivery(){
 endOfficeLoading();tab='delivery';reveal=null;tear=0;orbit=.28;boxView=.34;boxElev=.43;boxZoom=1;if(state().pending)chosenSeries=seriesFor(state().pending.id);phase=state().pending?state().pending.stage==='delivered'?'tear':state().pending.stage==='torn'?'peekReady':'peek':'idle';start=time();sync();setupDelivery();tabEffect();sfx('click')
}
function inspect(id){
 if(!state().owned[id])return;chosenSeries=seriesFor(id);tab='office';reveal={id};orbit=.28;phase='inspect';start=time();sync();setupDelivery();sfx('click')
}
function button(label,fn,{primary=false,disabled=false}={}){
 const b=document.createElement('button');b.type='button';b.textContent=label;b.className=primary?'primary':'secondary';b.disabled=disabled;b.onclick=fn;$('bb-footer').append(b);
}
function htmlEscape(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function seriesPicker(){return '<div class="bb-series-pick">'+Object.entries(SERIES_META).map(([key,m])=>'<button data-series="'+key+'" aria-pressed="'+(chosenSeries===key)+'">'+htmlEscape(L(m.ordinal+'｜'+m.picker,'Vol. '+m.number+' · '+m.en))+'</button>').join('')+'</div>'}
function series(){
 const fs=figuresFor(chosenSeries),owned=fs.filter(f=>state().owned[f.id]).length;
 return '<h4 class="bb-dex-title">📖 '+htmlEscape(seriesName())+' '+owned+'/9</h4><div class="bb-series">'+fs.map((f,i)=>{
 const n=state().owned[f.id]||0;const label=f.hidden&&!n?L('？？？隱藏款','??? Secret'):name(f);
 return '<button type="button" class="'+(!n?'locked':f.hidden?'gold':'owned')+'" data-fig="'+f.id+'" '+(!n?'disabled':'')+'>'+(f.hidden&&!n?'<span class="bb-secret-silhouette">?</span>':'<img loading="lazy" draggable="false" alt="" src="'+ROOT+'thumbs/'+f.id+'.webp'+(f.id.startsWith('s03_')?'?v=077shortnap3':'')+'">')+'<span>'+String(i+1).padStart(2,'0')+' · '+htmlEscape(label)+'</span><b class="bb-stamp">'+(n?L('已獲得','GOT IT'):'—')+'</b></button>'
 }).join('')+'</div>'
}
function sync(){
 const b=state(),body=$('bb-body'),stage=$('bb-stage'),footer=$('bb-footer');
 document.querySelector('.bb-header small').textContent='FAB WORKPLACE CLUB · SERIES '+meta().number;
 document.querySelector('.bb-header h2').textContent=L(meta().heading,meta().headingEn);
 const isOffice=tab==='office'&&phase!=='inspect';stage.classList.toggle('office',isOffice);$('modal-blindbox').classList.toggle('bb-office-full',phase==='explore'&&!fallback);$('bb-bubble').hidden=!['idle','shipping','tear'].includes(phase);scratchOn();if(['idle','shipping','tear'].includes(phase))bubble();
 $('bb-tab-delivery').setAttribute('aria-selected',String(tab==='delivery'));$('bb-tab-office').setAttribute('aria-selected',String(tab==='office'));
 if($('bb-box-zoom')){$('bb-box-zoom').hidden=!['idle','tear','peekReady'].includes(phase)||fallback;updateBoxZoom()}
 $('bb-tickets').textContent=L('券 ','Tickets ')+b.tickets+' 🎟 · '+getSave().coins.toLocaleString()+' 🪙';footer.replaceChildren();$('bb-tear-track').hidden=phase!=='tear';
 if(phase==='tear')renderTear();
 let title='',desc='',label='';const owned=figuresFor(chosenSeries).filter(f=>b.owned[f.id]).length;
 switch(phase){
 case 'idle':
  title=L('今天也要努力下班。','Clock out on time, please.');desc=L(meta().ordinal+' 8 款常規＋1 款隱藏。完成值班可獲得配送券，首張免費；沒券可花遊戲幣。','8 regular figures + 1 secret. Earn tickets by finishing shifts; first ticket free, or use game coins.');
  label='OHT · DISPATCH TERMINAL';
  const price=blindboxPrice(getSave()),rate=collectorRate(getSave());
  button(b.tickets?L('呼叫 OHT 配送（用券）','Call OHT delivery (ticket)'):L('單抽 ','Single box ')+price+' 🪙'+(rate?L(isAuthor(getSave())?'（作者價）':'（阿韋折扣）',isAuthor(getSave())?' (Author price)':' (A-Wei discount)'):''),beginDelivery,{primary:true,disabled:!b.tickets&&getSave().coins<price});button(L('搖搖盒子','Shake box'),shakeBox);button(L('查看展示架','Display shelf'),toCollection);
  break;
 case 'shipping':
  title=L('OHT 配送中…','OHT en route…');desc=L('天車正在運送你的下班快樂。','Transporting your little clock-out happiness.');
  label='OHT · EXPRESS DELIVERY';button(L('跳過運鏡','Skip cinematic'),startTear);
  break;
 case 'tear':
  title=L('親手撕掉封條','Tear the seal');desc=L('拖曳頂部紅色封條向右撕開，也能先搖一搖。','Drag the top seal to tear, or shake first.');
  label='01 / TEAR SEAL';button(L('撕開封條','Tear seal'),completeTear,{primary:true});button(L('搖盒','Shake'),shakeBox);
  break;
 case 'peekReady':
  title=L('封條已撕開！','Seal removed!');desc=L('先不要看答案，猜猜這次是哪位同事。','No spoilers. Guess which colleague is inside.');
  label='02 / OPEN THE BOX';button(L('瞇牌看剪影','Peek at silhouette'),peekBox,{primary:true});
  break;
 case 'peek':
  title=L('瞇牌時間','Time to peek');desc=L('像刮刮樂一樣擦掉銀膜，偷看剪影。','Scratch the foil to reveal the silhouette.');
  label='03 / SCRATCH & PEEK';button(L('完整刮開','Finish scratching'),()=>scratch?.complete());button(L('公布公仔！','Reveal figure!'),revealBox,{primary:true,disabled:!scratch?.finished});footer.lastElementChild.id='bb-reveal-action';
  break;
 case 'reveal': {
  const f=def(reveal.id);title=(f.hidden?'★ '+L('隱藏款！','SECRET!')+' ':reveal.duplicate?L('又見到 ','Another '):L('新收藏！','NEW! '))+name(f);desc=tag(f)+' · '+(reveal.duplicate?L('重複已自動兌換 +50 遊戲幣','Duplicate exchanged for +50 coins'):L('已蓋收藏印章！','Collection stamped!'));
  label=f.hidden?'SECRET · LEGEND':'04 / COLLECTION UNLOCKED';button(L('放回展示架','Put on the shelf'),toCollection,{primary:true});button(L('繼續配送','Next delivery'),toDelivery);
  break;
 }
 case 'explore':
  title=L('辦公室放風時間','Office break');desc=L('載入辦公室中… 使用搖桿、方向鍵或 WASD 移動，靠近後按互動。','Loading office… Move with joystick, arrows or WASD. Interact nearby.');
  label='OFFICE · FREE EXPLORATION';button(L('回收藏工位','Back to collection'),toCollection,{primary:true});break;
 case 'office':
  title=L('我的收藏圖鑑','My collection')+' · '+owned+'/9';desc=L('固定正面展示，只有已收藏的公仔才會放上架。點選圖鑑可近距離旋轉欣賞。','Fixed front view. Only owned figures appear; tap one in the list to rotate it in detail.');
  label='COLLECTION · DISPLAY SHELF';button(L('展示架正面','Display front'),()=>{orbit=0;zoom=1;officeDirty=true},{primary:true});button(L('放大','Zoom +'),()=>{zoom=clamp(zoom*1.18,.58,2.2)});button(L('縮小','Zoom −'),()=>{zoom=clamp(zoom/1.18,.58,2.2)});
  if(officeVisit)button(L('🚶 回辦公室休息','🚶 Return to office'),toExplore,{primary:true,disabled:fallback});
  button(fullSet()?L('🎬 齊套小劇場','🎬 Complete-set diorama'):L('🔒 集齊8款解鎖場景','🔒 Collect 8 for diorama'),toTableau,{disabled:!fullSet(),primary:fullSet()});
  break;
 case 'tableau':
  title=L(meta().scene,meta().sceneEn)+' · '+L('齊套獎勵','Set reward');
  desc=L('集齊八款常規後解鎖專屬靜態展示場景。','Collect eight regular figures to unlock the static diorama.');
  label='SERIES '+meta().number+' · COMPLETE SET DIORAMA';button(L('回展示架','Back to shelf'),toCollection,{primary:true});button(L('放大','Zoom +'),()=>{zoom=clamp(zoom*1.18,.58,2.2)});button(L('縮小','Zoom −'),()=>{zoom=clamp(zoom/1.18,.58,2.2)});break;
 case 'inspect':{
  const f=def(reveal.id);title=name(f)+' · ×'+b.owned[f.id];desc=tag(f)+'｜'+L('拖曳旋轉公仔','Drag to rotate figure');label='COLLECTION · FIGURE DETAIL';button(L('返回工位','Back to workstation'),toOffice,{primary:true});break;
 }
 }
 $('bb-stage-label').textContent=label;
 body.innerHTML='<h3 class="'+(phase==='reveal'?'bb-reveal':'')+'">'+htmlEscape(title)+'</h3><p>'+htmlEscape(desc)+'</p>'+
 (phase==='idle'?'<p class="bb-odds">'+L('常規每款 12.25%｜隱藏 2%｜免費券優先，無券可用遊戲扭蛋幣單抽。','Regular 12.25% each · Secret 2% · Free tickets first, or spend earned in-game coins.')+'</p>':'')+(['idle','office'].includes(phase)?seriesPicker()+series():phase==='reveal'?series():'');
 body.querySelectorAll('[data-series]').forEach(el=>el.onclick=()=>selectSeries(el.dataset.series));if(['idle','office','reveal'].includes(phase))body.querySelectorAll('[data-fig]').forEach(el=>el.onclick=()=>inspect(el.dataset.fig));
 if(fallback)showFallback();else $('bb-fallback').hidden=true;
}
function renderTear(){$('bb-tear-fill').style.width=(tear*100)+'%';$('bb-tear-handle').style.left=(tear*100)+'%'}
function loop(now){
 raf=0;if(!open)return;raf=requestAnimationFrame(loop);
 if(phase==='shipping'&&(now-start>(reduced()?250:3600)))startTear();if(['idle','shipping','tear'].includes(phase)&&now>=tipNext){tipNext=now+2500;bubble()}
 if(!renderer||!scene||fallback)return;
 if(sceneMode==='meeting'){if(meetingGameDispose)return;resize();if(officeExplorer?.update(now))officeDirty=true;if(!document.hidden&&officeDirty&&allowRender(getSave().powerSaving,now,lastBoxRender)){lastBoxRender=now;renderFrame(now,true);officeDirty=false}return;}
 resize();
 if(sceneMode==='office'){
  if(now>=nextOfficeClock){nextOfficeClock=now+30000;updateOfficeLight()}
  if(phase==='explore'){if(officeExplorer?.update(now))officeDirty=true;}else{
  const target=collectionOnly?new T.Vector3(0,1.0,0):officeFocus?new T.Vector3(-6.4,1.1,.1):new T.Vector3(0,1.1,-.15);
  const street=phase==='tableau'&&chosenSeries==='series3';
  const r=(collectionOnly?4.15:officeFocus?3.15:street?10.8:19)*Math.max(1,1/cam.aspect*.76)/zoom;
  const angle=collectionOnly?0:orbit;cam.position.set(target.x+Math.sin(angle)*r,target.y+(collectionOnly?0:officeFocus?1.2:street?4.2:8.0)/zoom,target.z+Math.cos(angle)*r);cam.lookAt(target);
  // Diorama display figures are static.
  }
 }else{
  const elapsed=(now-start)/1000;const shipping=phase==='shipping',t=clamp(elapsed/3.6,0,1);
  boxRoot.visible=['idle','shipping','tear','peekReady'].includes(phase);trolley.visible=['idle','shipping'].includes(phase);rail.visible=['idle','shipping','tear','peekReady'].includes(phase);
  showcase.visible=['peek','reveal','inspect'].includes(phase);glove.visible=phase==='tear';
  if(stationContact)stationContact.visible=boxRoot.visible&&!shipping;
  const close=phase!=='idle'&&!shipping;
  if(shipping){
    const approach=ease(clamp(t/.48,0,1)),drop=ease(clamp((t-.48)/.42,0,1));
    trolley.position.x=lerp(-6,0,approach);trolley.position.y=-drop*.92;
    boxRoot.position.set(trolley.position.x,lerp(1.48,.08,drop),-.3);boxRoot.rotation.y=.12;
    const cut=t<.35,ang=lerp(1.16,.17,ease(clamp((t-.12)/.72,0,1)));
    const rr=lerp(7.8,3.65,ease(t))*Math.max(1,.68/cam.aspect);
    cam.position.set(Math.sin(ang)*rr,lerp(3.4,1.5,t),Math.cos(ang)*rr);cam.lookAt(lerp(-2.2,0,approach),lerp(2.45,.9,drop),0);
   }else{
    trolley.position.set(-5.1,0,0);boxRoot.position.set(0,.11,0);const sh=now<shakeUntil&&!reduced()?Math.sin((shakeUntil-now)*.048)*.15:0;boxRoot.rotation.set(0,sh*.4,sh);
    const r=(close?3.18:4.35)*Math.max(1,.68/cam.aspect)/(['idle','tear','peekReady'].includes(phase)?boxZoom:1);const angle=['idle','tear','peekReady'].includes(phase)?boxView:.16,elev=['idle','tear','peekReady'].includes(phase)?boxElev:.17;cam.position.set(Math.sin(angle)*r*Math.cos(elev),1.04+Math.sin(elev)*r,Math.cos(angle)*r*Math.cos(elev));cam.lookAt(0,1.07,0);
    strip.visible=phase!=='peekReady';strip.scale.x=1-tear;strip.position.x=tear*.54;
    glove.position.set(-.52+tear*1.12,1.86,.20);
    if(phase==='tear'){cam.updateMatrixWorld();const v=new T.Vector3(0,1.75,0).project(cam);$('bb-tear-track').style.top=clamp((1-v.y)*50,12,77)+'%'}
    if(phase==='peekReady'){boxRoot.rotation.z=Math.sin(Math.min(elapsed,1.5)*3)*.08}
    if(figure){figure.visible=showcase.visible;figure.rotation.y=orbit;figure.scale.setScalar(figureBaseScale)}
   }
 }
 // The shelf room is static. Only update when a model loads, camera changes,
 // zoom changes or the canvas resizes. The animated diorama keeps its animation.
 const sig=sceneMode==='office'?[phase,orbit,zoom,officeFocus,cam.aspect].join('|'):[phase,orbit,boxView,boxElev,boxZoom,tear,cam.aspect].join('|');
 const animating=phase==='shipping'||now<shakeUntil||(phase==='peekReady'&&now-start<1500);
 if(animating)officeDirty=true;const demand=!animating;
 if(sig!==lastOfficeSignature)officeDirty=true;
 if(!document.hidden&&(!demand||officeDirty)&&allowRender(getSave().powerSaving,now,lastBoxRender)){
   lastBoxRender=now;renderFrame(now,animating||phase==='explore');if(demand){officeDirty=false;lastOfficeSignature=sig;}
 }
}
function updateBoxZoom(delta=0){if(delta)boxZoom=clamp(boxZoom*delta,.80,1.65);const z=$('bb-box-zoom-value');if(z)z.textContent=Math.round(boxZoom*100)+'%'}
function initTearGesture(){
 const zoomUI=document.createElement('div');zoomUI.id='bb-box-zoom';zoomUI.hidden=true;zoomUI.innerHTML='<button type="button" aria-label="縮小包裝">−</button><button type="button" id="bb-box-zoom-value" aria-label="重設包裝倍率">100%</button><button type="button" aria-label="放大包裝">＋</button>';$('bb-stage').append(zoomUI);
 const [minus,reset,plus]=zoomUI.querySelectorAll('button');minus.onclick=()=>updateBoxZoom(.87);plus.onclick=()=>updateBoxZoom(1.15);reset.onclick=()=>{boxZoom=1;updateBoxZoom()};
 const track=$('bb-tear-track');let id=null;
 const update=e=>{const rect=track.getBoundingClientRect();tear=clamp((e.clientX-rect.left)/rect.width,0,1);renderTear();if(tear>.92){id=null;completeTear()}}
 track.addEventListener('pointerdown',e=>{if(phase!=='tear')return;e.preventDefault();id=e.pointerId;track.setPointerCapture(id);update(e)});
 track.addEventListener('pointermove',e=>{if(e.pointerId===id)update(e)});
 for(const evt of ['pointerup','pointercancel'])track.addEventListener(evt,e=>{if(e.pointerId===id){id=null;if(tear>.85)completeTear()}});
 const c=$('bb-canvas'),fingers=new Map();let pinch=0;
 const packaging=()=>['idle','tear','peekReady'].includes(phase);
 c.addEventListener('pointerdown',e=>{if(!['office','tableau','peek','reveal','inspect','idle','tear','peekReady'].includes(phase))return;fingers.set(e.pointerId,[e.clientX,e.clientY]);if(packaging()&&fingers.size===2){const [a,b]=[...fingers.values()];pinch=Math.hypot(a[0]-b[0],a[1]-b[1]);drag=null}else drag={id:e.pointerId,x:e.clientX,y:e.clientY};c.setPointerCapture(e.pointerId)});
 c.addEventListener('pointermove',e=>{if(!fingers.has(e.pointerId))return;fingers.set(e.pointerId,[e.clientX,e.clientY]);if(packaging()&&fingers.size>=2){const [a,b]=[...fingers.values()],n=Math.hypot(a[0]-b[0],a[1]-b[1]);if(pinch>8)updateBoxZoom(n/pinch);pinch=n;return}if(drag?.id!==e.pointerId)return;if(packaging()){boxView+=(e.clientX-drag.x)*.006;boxElev=clamp(boxElev+(e.clientY-drag.y)*.0045,.04,1.20)}else if(phase!=='office')orbit+=(e.clientX-drag.x)*.006;drag.x=e.clientX;drag.y=e.clientY});
 for(const evt of ['pointerup','pointercancel','lostpointercapture'])c.addEventListener(evt,e=>{fingers.delete(e.pointerId);drag=null;pinch=0});
 c.addEventListener('wheel',e=>{if(packaging()){e.preventDefault();updateBoxZoom(e.deltaY<0?1.10:.90);return}if(!['office','tableau'].includes(phase))return;e.preventDefault();zoom=clamp(zoom*(e.deltaY<0?1.1:.9),.58,2.2)},{passive:false});
}
export function initBlindbox(options={}){
 onChange=options.onChange||(()=>{});onLuckyDesk=options.onLuckyDesk||(()=>{});onSmash=options.onSmash||(()=>{});onSet=options.onSet||(()=>{});
 $('btn-blindbox').onclick=()=>openPanel(false);$('bb-close').onclick=closePanel;$('bb-tab-delivery').onclick=toDelivery;$('bb-tab-office').onclick=toCollection;
 window.addEventListener('keydown',e=>{if(open&&e.key==='Escape'&&phase!=='meeting'&&!officeExplorer?.menuOpen)closePanel()});
 document.addEventListener('fab-languagechange',()=>{if(open&&phase!=='meeting')queueMicrotask(sync)});
 initTearGesture();refreshBlindboxBadge();
}
