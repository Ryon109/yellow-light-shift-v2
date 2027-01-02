import {surface,lightArt} from './art-materials.js';
import {buildCharacter3D} from './chars.js';
import {CHARACTERS} from './config.js';
const T=window.THREE;
const ink=0x303244, yellow=0xffbf31, red=0xff503d;
function mesh(g,geo,color,x,y,z){
 const o=new T.Mesh(geo,surface(T,'vinyl',{color}));
 o.position.set(x,y,z);g.add(o);return o
}
function box(g,c,x,y,z,w,h,d){return mesh(g,new T.BoxGeometry(w,h,d),c,x,y,z)}
function disc(g,c,x,y,z,r,h){return mesh(g,new T.CylinderGeometry(r,r,h,40),c,x,y,z)}
function label(g,text,w,h,x,y,z,bg='#242834',fg='#fff0a8'){
 const c=document.createElement('canvas');c.width=512;c.height=256;
 const a=c.getContext('2d');a.fillStyle=bg;a.fillRect(0,0,512,256);
 a.font='900 150px FabIcons, FabRound, sans-serif';a.fillStyle=fg;a.textAlign='center';a.fillText(text,256,181,458);
 const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(c)}));
 o.position.set(x,y,z);g.add(o);return o
}
export function relic(type){
 const g=new T.Group();
 if(type==='report'||type==='wrong_door'||type==='resign'){
  box(g,ink,0,0,0,.48,.61,.035);box(g,0xfff8df,0,0,.021,.43,.55,.014);
  label(g,type==='resign'?'離職單':type==='wrong_door'?'REPORT':'檢討書',.37,.14,0,.16,.032,'#fff8df','#302d3a');
  for(let i=0;i<5;i++)box(g,0x777789,-.025,.047-.045*i,.034,.3-(i%3)*.05,.012,.005);
  box(g,0xaab1ba,0,.28,.04,.18,.073,.025);
  label(g,'退件',.17,.088,.09,-.18,.041,'#c23d2e','#fff6d3').rotation.z=.23;
 }else{
  disc(g,ink,0,0,0,.078,.45);
  for(let y of [-.2,-.15,.1,.2])disc(g,yellow,0,y,0,.084,.035);
  mesh(g,new T.CylinderGeometry(.14,.08,.13,24),ink,0,.23,0);
  disc(g,yellow,0,.302,0,.14,.035);disc(g,0xffffba,0,.326,0,.113,.016);
  box(g,red,0,.026,.076,.06,.076,.017);
  const glow=mesh(g,new T.CylinderGeometry(.31,.108,.7,32),0xffea76,0,.686,0);
  glow.material.transparent=true;glow.material.opacity=.24;glow.material.depthWrite=false;
 }
 return g
}
function pose(actor,id){
 const {leftArm:l,rightArm:r,leftLeg:a,rightLeg:b,head:h}=actor.userData.animRefs;
 const angles={
 cert:[-.8,.85,.12],ipa:[-1.03,2,-.21],screw:[-1,1.8,.22],salute:[-.35,2.49,-.11],victory:[-1.08,2.13,.22],tired:[-.07,.08,-.35],
 repair:[-1.1,.68,.09],cheer:[-2.19,2.19,.11],resign:[-.36,1.01,.13],
 longdown:[-2.5,2.5,-.2],mae_angry:[-1.6,2.45,-.16],dd_teach:[-.2,.18,-.12],
 emo_boom:[-1.38,1.65,-.27],shatter:[-.91,.93,-.16],damage:[-1.44,1.05,.21],
 dream_eat:[-.66,.66,.12],report:[-.66,.68,-.17],wrong_door:[-.66,.68,-.17],light:[-1.31,1.14,.24]
 }[id]||[-.27,.27,0];
 l.rotation.z=angles[0];r.rotation.z=angles[1];h.rotation.z=angles[2];
 actor.rotation.y=-.19;
 if(id==='cheer'||id==='emo_boom'||id==='victory'){a.rotation.x=-.67;b.rotation.z=.39;actor.position.y+=id==='victory'?.04:.25}
 if(['tired','dd_teach','report','damage','shatter'].includes(id)){h.rotation.x=.27;actor.rotation.x=.11}
 if(id==='repair'){actor.rotation.y=-.82;h.rotation.y=.32;l.rotation.x=-1.1}
 if(id==='salute'){r.position.z=.24;r.rotation.x=-.42}
 if(id==='victory')for(let side of [-1,1]){
  const finger=mesh(r,new T.SphereGeometry(1,16,12),0xfffbec,side*.056,-.483,.075);
  finger.scale.set(.046,.132,.055);finger.rotation.z=side*.34;
 }
}
function shadow(scene,x,z,w,d){
 const o=disc(scene,0x543a29,x,.006,z,1,.008);o.scale.set(w,1,d);
 o.material.transparent=true;o.material.opacity=.31
}
function item(scene,id,x,y,z){
 const g=new T.Group();scene.add(g);g.position.set(x,y,z);
 switch(id){
 case 'gate':
  box(g,ink,0,0,0,.58,.82,.12);label(g,'DENIED',.51,.19,0,.16,.067,'#a02115','#fff');
  box(g,yellow,0,-.18,.1,.32,.19,.04);break;
 case 'corner':
  disc(g,0xaf582a,0,0,0,.18,.39);disc(g,0xffefcb,0,.2,0,.2,.06);label(g,'BREAK',.28,.11,0,0,.19);break;
 case 'claw':break;
 case 'ipa':
  disc(g,0xe6f6ff,0,0,0,.15,.42);disc(g,0x328ad1,0,.23,0,.11,.06);
  box(g,0xffffff,0,.34,0,.039,.18,.039);box(g,0xffffff,.076,.43,0,.19,.039,.04);
  label(g,'IPA',.23,.11,0,0,.16);g.rotation.z=.4;break;
 case 'cert':
  box(g,yellow,0,0,0,.64,.46,.04);box(g,0xfff7dc,0,0,.026,.58,.4,.018);
  label(g,'合格',.45,.25,0,0,.041,'#fff7dc','#13715a');
  disc(g,red,.21,-.16,.057,.067,.02).rotation.x=Math.PI/2;break;
 case 'screw':
  disc(g,0xbbc6d1,0,0,0,.084,.67);
  for(let i=0;i<8;i++)disc(g,ink,0,i*.064-.29,0,.108,.025);
  mesh(g,new T.CylinderGeometry(.195,.195,.16,6),ink,0,.344,0);g.rotation.z=-.6;break;

 case 'report':case 'wrong_door':case 'resign':case 'light':
  g.add(relic(id));g.rotation.z=id==='light'?.85:.12;break;
 case 'dream_eat':
  for(const [dy,r,c] of [[0,.24,0xe59339],[.06,.26,0x633421],[.105,.27,0x8bc444],[.16,.24,0xffba45]])disc(g,c,0,dy,0,r,.062);
  mesh(g,new T.SphereGeometry(.24,24,16),0xffab42,0,.2,0).scale.y=.43;
  for(let i=0;i<8;i++)disc(g,0xffebbe,.15*Math.cos(i*2),.28,.14*Math.sin(i*2),.015,.015);
  break;
 case 'repair':
  box(g,ink,0,0,0,.088,.62,.08);box(g,0xbfc6d0,0,.27,0,.086,.27,.085);
  mesh(g,new T.TorusGeometry(.118,.048,10,28,4.8),0xdfebf6,0,.45,0).rotation.z=2.3;g.rotation.z=.45;break;
 case 'mae_angry':
  box(g,red,0,0,0,.15,.54,.16);for(const dy of [-.26,.26])box(g,red,0,dy,.065,.21,.17,.27);g.rotation.z=.44;break;
 case 'shatter':
  for(let i=0;i<7;i++){let t=i*.898;
   const o=mesh(g,new T.CylinderGeometry(.31,.31,.033,16,1,false,t,.83),i%2?0x76c5ee:0x8c80f2,.095*Math.sin(t+.4),.095*Math.cos(t+.4),0);o.rotation.x=-1.34}
  break;
 case 'damage':
  box(g,0x86d4df,0,0,0,.61,.58,.033);
  for(let j=-2;j<3;j++)for(let i=-2;i<3;i++)box(g,0x32486c,i*.105,j*.103,.025,.09,.09,.013);
  for(let s of [-1,1])box(g,red,0,0,.048,.065,.74,.03).rotation.z=s*.78;g.rotation.z=.17;break;
 case 'longdown':case 'emo_boom':
  box(g,ink,0,0,0,.53,.31,.42);disc(g,yellow,0,.17,0,.206,.067);disc(g,red,0,.26,0,.165,.14);
  label(g,id==='longdown'?'RESET':'EMO',.45,.17,0,0,.216);break;
 }
}
let renderer;
export function shoot(view,look,id,target){
 if(!view?.photoMachine||!T)return false;
 if(!renderer){renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});renderer.setSize(960,800,false);renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.9}
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(34,1.2,.05,30);
 cam.position.set(0,1.53,4.18);cam.lookAt(0,1.05,0);
 const dark=['light','longdown','emo_boom'].includes(id);
 scene.background=new T.Color(dark?0x363547:0xffd077);lightArt(T,scene);
 scene.add(new T.HemisphereLight(0xfff5e1,0xffdaad,.67));
 const sun=new T.DirectionalLight(0xfff2d3,.72);sun.position.set(-4,6,5);scene.add(sun);
 const rim=new T.DirectionalLight(0xffd169,.36);rim.position.set(4,2,-3);scene.add(rim);
 const m=view.photoMachine.clone();m.scale.multiplyScalar(.67);m.position.set(-.69,0,-1.73);m.rotation.y=.24;
 scene.add(m);
 box(scene,dark?0x797383:0xf8cc85,0,-.061,-.5,16,.12,12);
 for(let i=-7;i<=7;i++){box(scene,0xad8761,i*.77,0,0,.01,.003,10);box(scene,0xad8761,0,0,i*.77,14,.003,.01)}
 for(let i=-4;i<=4;i++){
  box(scene,dark?0x57536b:0xe1b367,i*1.11,1.65,-3.4,1.098,3.3,.06);
  box(scene,0xfff4c9,i*1.11,2.7,-3.35,.9,.09,.07);
 }
 label(scene,'BAY 01',1.06,.4,1.87,2.37,-3.31);
 shadow(scene,-.65,-.85,2.13,.77);
 const hero=buildCharacter3D(look);hero.position.set(.47,.025,.42);hero.scale.setScalar(.895);pose(hero,id);scene.add(hero);
 shadow(scene,.47,.47,.54,.25);
 if(['mae_angry','dd_teach'].includes(id)){
  const peer=buildCharacter3D({charId:CHARACTERS[id==='mae_angry'?2:6].id,suitId:'suit_white'});
  peer.position.set(-.67,.02,.24);peer.scale.setScalar(.93);pose(peer,id==='dd_teach'?'victory':'longdown');peer.rotation.y=.42;scene.add(peer);
  shadow(scene,-.67,.22,.55,.25);
  label(scene,id==='dd_teach'?'長官':'MAE',.29,.105,-.49,.57,.54)
 }
 if(id==='emo_boom'){
  m.children.forEach((o,i)=>{o.rotation.z=(i%2?1:-1)*.25;o.position.y+=.29;o.position.x-=.32});
  for(let i=0;i<19;i++){
   const t=i*2.4;mesh(scene,new T.IcosahedronGeometry(.13+i%4*.042,1),[0xff541f,0xffbf32,0xff8428][i%3],-.72+.52*Math.sin(t)*(i%3?1:.4),1.12+.67*Math.cos(t)*(i%3?1:.42),-.2+i*.019)
  }
 }
 if(id==='cheer'||id==='emo_boom')for(let i=0;i<44;i++){
  const o=box(scene,[red,0x39acbf,yellow,0xfffbdd][i%4],Math.sin(i*1.8)*1.42,.5+(i*13%45)*.045,.4,.067,.036,.022);o.rotation.z=i
 }
 if(id==='longdown')label(scene,'LONG DOWN',1.21,.32,-.68,1.6,.01,'#b53223','#fff7d3');
 if(id==='claw'){
  hero.position.y+=.21;box(scene,ink,.47,2.42,.42,.08,1.32,.09);
  box(scene,yellow,.47,1.86,.42,1.18,.14,.19);
  for(const d of [-1,1])box(scene,ink,.47+d*.56,1.58,.42,.09,.55,.19);
  label(scene,'OHT',.42,.16,.47,1.86,.53)
 }
 if(id==='tired')label(scene,'Z z z',.51,.19,-.32,1.6,.51);
 if(id==='screw')label(scene,'SYSTEM HALT',1.21,.32,-.68,1.6,.01,'#000080','#ffffff');
 if(id==='ipa')label(scene,'ISEP HL',.98,.32,-.68,1.6,.01,'#b53223','#fff7d3');
 const center=['cert','dream_eat','report','shatter','damage'].includes(id);
 item(scene,id,center?.39:id==='mae_angry'?.86:-.07,id==='repair'?.91:id==='light'?1.04:id==='mae_angry'?1.13:['shatter','damage'].includes(id)?.53:.65,center?.94:.79);
 renderer.render(scene,cam);
 target.drawImage(renderer.domElement,0,0);
 scene.remove(m);
 const materials=new Set(),geometry=new Set();
 scene.traverse(o=>{if(o.isMesh){materials.add(o.material);geometry.add(o.geometry)}});
 materials.forEach(a=>{if(a.map&&!a.userData.shared&&a.map.image?.width===512)a.map.dispose();a.dispose()});geometry.forEach(a=>a.dispose());
 return true
}
