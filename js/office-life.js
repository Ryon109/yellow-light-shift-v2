import {tuneOfficeMaterial} from './art-materials.js';
import {officeWallZ,officePropZ,officeBoxBounds,expandOfficeGeometry,TEA_WALL_SHIFT} from './office-layout.js';
import {refineOfficeMaterials} from './office-detail.js';
// v0.75 four-desk layout, lighting & window details. Uses only existing models and canvas materials.
export const OFFICE_SHIFT=-2.9;
export const OFFICE_BOUNDS={left:-7.25,right:7.21,back:officeWallZ(-2.66),front:officeWallZ(2.84)};
export const OFFICE_SOLIDS=[
 [-6.81,-6.34,-.65,.82], // moved display shelf
 [-2.38,-.92,-2.08,-1.31],[-2.38,-.92,-.28,.49],[-2.50,-.80,-.69,-.57],
 [-1.85,-1.25,-2.37,-1.85],[-1.83,-1.25,.55,1.11],
 [-5.28,-3.82,-2.08,-1.31],[-5.28,-3.82,-.28,.49],[-5.40,-3.70,-.69,-.57],
 [-4.75,-4.15,-2.37,-1.85],[-4.73,-4.15,.55,1.11],
 [-.70,-.04,-2.17,-1.75],[1.24,1.41,-2.66,.02],
 [1.73,4.23,-2.54,-1.70],[3.41,3.89,.36,1.0],
 [3.84,4.16,-1.22,-.86],[1.94,2.88,.82,1.52],[2.05,2.45,1.79,2.19],
 [1.47,2.13,2.40,2.79],[-5.40,-3.18,1.98+TEA_WALL_SHIFT,2.65+TEA_WALL_SHIFT],[-6.98,-6.60,2.17,2.53],
 [-6.64,-5.56,-2.48,-1.78], [4.20,4.40,-2.66,-.86],[4.20,4.40,.45,2.84],
 [4.96,6.68,-1.90,-1.13],[5.49,6.08,-1.10,-.58],[6.65,7.13,1.1,2.40]
].map(officeBoxBounds);
export function officeDaylight(date=new Date()){
 const h=date.getHours()+date.getMinutes()/60;
 const smooth=(x)=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 const day=smooth((h-5.5)/2)*smooth((19.5-h)/2.5);
 const dusk=Math.max(0,1-Math.min(Math.abs(h-6.5),Math.abs(h-18.4))/1.7);
 return {hour:h,day,dusk};
}
export function prepareOffice(T,room,scene,own,helpers,{explore=false,teaPrice=x=>x}={}){
 const {block,sphere,cyl,mesh,mat}=helpers;
 const normal=n=>String(n||'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const nodes={};room.children.forEach(o=>{nodes[normal(o.name)]=o});
 function each(key,fn){nodes[key]?.traverse(o=>{if(o.isMesh)fn(o)})}
 function transform(key,fn,normalFn=null){each(key,o=>{
  const g=o.geometry.clone();own.geometries.add(g);o.geometry=g;const a=g.attributes.position,n=g.attributes.normal;
  for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i),z=a.getZ(i),v=fn(x,y,z);a.setXYZ(i,...v);if(normalFn&&n){const w=normalFn(n.getX(i),n.getY(i),n.getZ(i),x,y,z);n.setXYZ(i,...w)}}
  a.needsUpdate=true;if(n)n.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();
 })}
 // Expand only architecture at the old left edge, never scale desks or characters.
 for(const key of ['cutawaybasebaked','officefloorbaked','rearwalllowerbaked','windowjambbaked','skybaked'])transform(key,(x,y,z)=>[x<-4.1?x+OFFICE_SHIFT:x,y,z]);
 // The original display rack is along the left wall; its baked mesh also contains a tea table.
 transform('displayshelfbaked',(x,y,z)=>[x<-3.2?x+OFFICE_SHIFT:x,y,z]);
 transform('windowjambbaked',(x,y,z)=>[x<-3.2&&x>-4.05&&z>-.80&&z<.85&&y<2.05?x+OFFICE_SHIFT:x,y,z]);
 for(const key of ['chairdeskbaked','chairbaked'])transform(key,(x,y,z)=>[x,y,z>.50?z-.17:z]);
 // Two screen faces were reversed in the original asset. Rotate each about its own center.
 transform('computerscreenbaked',(x,y,z)=>{const [cx,cz]=z<-.7?[-1.66,-1.49]:[-1.65,-.10];return [2*cx-x,y,2*cz-z]},(x,y,z)=>[-x,y,-z]);
 // All pantry appliances were authored facing -Z, toward the rear wall.
 // Rotate each rigid assembly in place, including the screen and attached cup.
 const turnFront=(key,cx,cz)=>transform(key,(x,y,z)=>[cx*2-x,y,cz*2-z],(x,y,z)=>[-x,y,-z]);
 turnFront('kitchensinkbaked',2.13,-2.1014);
 turnFront('kitchenmicrowavebaked',2.92,-2.0511);
 turnFront('groupbaked',2.92,-2.0511);
 turnFront('kitchencoffeemachinebaked',3.70,-2.0805);
 turnFront('mugbaked',3.70,-2.0805);
 transform('doorbaked',(x,y,z)=>{const cx=x<2.55?2.13:x<3.40?2.99:3.83;return [2*cx-x,y,2*(-2.1014)-z]},(x,y,z)=>[-x,y,-z]);
 transform('drawer002baked',(x,y,z)=>{const cx=x<3.4?2.99:3.83;return [2*cx-x,y,2*(-2.12)-z]},(x,y,z)=>[-x,y,-z]);
 // Three loose mugs were floating past the countertop; seat them on its lip.
 transform('teamugbaked',(x,y,z)=>[x,y-.025,z-.19]);
 // The small plant belongs on the front desktop; keep its base on the desk surface.
 if(nodes.plantsmall1baked)nodes.plantsmall1baked.position.add(new T.Vector3(-.54,-.021,.69));
 // The original fabric privacy partition started at y=.43; bring the entire
 // panel to carpet level, keeping its upper edge and existing collision footprint.
 transform('cubiclepartitionbaked',(x,y,z)=>[x,.081+(y-.43)*(1.49-.081)/(1.49-.43),z]);
 // One additional pair of the same desks, chairs, screens, keyboards and accessories.
 for(const key of ['deskbaked','drawerbaked','chairdeskbaked','chairbaked','computerscreenbaked','computerkeyboardbaked','mousepadbaked','cubiclepartitionbaked','coffeemugbaked','cupdarkcoffeebaked']){
  const node=nodes[key];if(!node)continue;const clone=node.clone(true);clone.name='extra-'+key;clone.position.x+=OFFICE_SHIFT;room.add(clone)
 }
 // Existing frame posts stop at .43, and the duplicated panel lacked posts.
 // The rectangular metal foot extensions and new cap finish both panels.
 const dividerFrame=mat(0x72818b,.12,.66);
 for(const dx of [0,OFFICE_SHIFT]){
  const x=-1.65+dx,z=-.63;
  for(const edge of [-.81,.81]){
   const low=dx===0?.081:.081,high=dx===0?.435:1.49;
   block(room,x+edge,(low+high)/2,z,.046,high-low,.102,dividerFrame).name='Cubicle grounded frame';
  }
  block(room,x,.106,z,1.64,.05,.11,dividerFrame).name='Cubicle grounded base';
  block(room,x,1.49,z,1.64,.045,.11,dividerFrame).name='Cubicle grounded cap';
 }
 // Explicitly face the displays toward the corresponding chairs; the old asset
 // is a one-material monitor casting with indistinguishable front/back.
 const screenEdge=mat(0x334d5b,0,.70),screenFace=mat(0x7494a2,0,.55);
 for(const dx of [0,OFFICE_SHIFT]){
  for(const [x,y,z,d] of [[-1.65,1.075,-1.535,-1],[-1.65,1.10,-.037,1]]){
   const o=mesh(room,new T.PlaneGeometry(.465,.265),screenEdge,x+dx,y,z+d*.020);o.rotation.y=d<0?Math.PI:0;o.name='Desk monitor front';
   const q=mesh(room,new T.PlaneGeometry(.412,.225),screenFace,x+dx,y+.005,z+d*.023);q.rotation.y=o.rotation.y;q.name='Desk monitor display';
  }
 }
 // Add carpet continuation, trim, shelf and a real left window mullion.
 const carpet=mat(0x87939a,0,.97),frame=mat(0x72818b,.12,.66);
 const carpetExtension=block(room,-5.80,.063,0,2.82,.028,5.51,carpet);carpetExtension.name='Refinement carpet';carpetExtension.receiveShadow=true;
 for(const x of [-6.69,-5.86,-5.03,-4.20])block(room,x,.081,0,.018,.005,5.48,mat(0x74818a,0,1));
 for(const z of [-1.8,-.9,0,.9,1.8])block(room,-5.81,.081,z,2.81,.004,.016,mat(0x74818a,0,1));
 for(const x of [-6.95,-5.22,-4.25])block(room,x,1.73,-2.73,.10,1.63,.13,frame);
 // A physical sill outside the glazing supports two small planters.
 const sill=mat(0x788993,.05,.88);block(room,-3.0,.91,-3.02,7.95,.10,.46,sill).name='Window sill';
 const pickablePlants=[];
 function potted(x,z,y){const terra=mat(0xa18062,0,.89),soil=mat(0x473c31,0,1),leaf=[mat(0x3e7754,0,.7),mat(0x71975f,0,.7),mat(0x527f65,0,.7)];
  const isWindow=z<-2.8,parts=[];const pot=cyl(room,x,y+.105,z,.142,.10,.21,terra);pot.name=isWindow?'Window plant pot':'Plant pot';parts.push(pot);const earth=cyl(room,x,y+.205,z,.126,.126,.024,soil);earth.name=isWindow?'Window plant soil':'Plant soil';parts.push(earth);
  for(let i=0;i<7;i++){const a=i*2.399;const o=sphere(room,x+Math.cos(a)*.10,y+.33+(i%3)*.035,z+Math.sin(a)*.10,.074,.135,.049,leaf[i%3]);o.rotation.z=Math.sin(a)*.64;o.rotation.x=Math.cos(a)*.48;if(isWindow)o.name='Window plant leaf';parts.push(o);}
  if(!isWindow)pickablePlants.push(parts);
 }
 potted(-5.62,-3.02,.96);potted(.05,-3.02,.96);potted(-6.77,2.34,.085);potted(-4.10,.39,.84);potted(1.80,2.62,1.53);
 if(explore){
  // Open snack shelf near the break room. Licensed Kenney food GLBs sit on these boards.
  const wood=mat(0x907454,0,.84),trim=mat(0x53676a,.1,.72);
  block(room,1.80,.82,2.77,.66,1.48,.075,wood).name='Refinement wood';
  for(const x of [1.47,2.13])block(room,x,.82,2.60,.065,1.48,.43,wood).name='Refinement wood';
  for(const y of [.14,.61,1.08,1.51])block(room,1.80,y,2.60,.71,.055,.43,y===1.51?trim:wood).name='Refinement wood';
  // Cushioned window-side lounge; the seat surface is at y=.46.
  const upholstery=mat(0x607b75,0,.92),soft=mat(0x9bb7a5,0,.94),rug=mat(0x9c8d78,0,1);
  block(room,-6.10,.091,-1.42,1.34,.014,1.06,rug).name='Refinement carpet';block(room,-6.10,.285,-2.14,1.05,.31,.68,upholstery).name='Refinement fabric';
  block(room,-6.10,.413,-2.10,1.02,.10,.60,soft).name='Refinement fabric';block(room,-6.10,.67,-2.44,1.05,.49,.13,upholstery).name='Refinement fabric';
  for(const x of [-6.57,-5.63])block(room,x,.56,-2.12,.13,.23,.62,upholstery).name='Refinement fabric';
  // Independent manager room beyond the opening on the right: desks and cupboard have matching solid footprints.
  const bossWood=mat(0x92785e,0,.8),bossDark=mat(0x535f69,.08,.75),bossPaper=mat(0xebe8dc,0,1);
  const bossFloor=block(room,5.76,.043,.1,2.90,.08,5.45,mat(0x9c9d95,0,.98));bossFloor.name='Office wall structure';bossFloor.receiveShadow=true;
  block(room,5.82,.828,-1.515,1.73,.075,.77,bossWood).name='Refinement wood';
  for(const x of [5.09,6.55])for(const z of [-1.79,-1.26])block(room,x,.44,z,.095,.77,.095,bossDark);
  block(room,5.785,.46,-.84,.55,.08,.49,bossDark);block(room,5.785,.73,-.595,.55,.48,.085,bossDark).name='Office rear furniture';cyl(room,5.785,.26,-.84,.045,.06,.37,bossDark);
  block(room,5.82,1.03,-1.66,.51,.31,.07,bossDark);block(room,5.82,.95,-1.38,.44,.025,.13,bossPaper);block(room,5.82,.89,-1.50,.11,.12,.10,bossDark);
  block(room,6.87,.83,1.75,.48,1.5,1.29,bossWood).name='Refinement wood';for(let y of [.2,.65,1.10,1.57])block(room,6.60,y,1.75,.055,.025,1.22,bossDark);
  potted(6.91,1.75,1.60);potted(6.80,-1.55,.085);
  // Open manager entrance frame; collisions cover both wall segments, not the opening.
  for(const z of [-.85,.45])block(room,4.29,1.10,z,.16,2.20,.075,bossDark).name='Office wall structure';
  block(room,4.29,2.21,-.20,.16,.09,1.35,bossDark).name='Office wall structure';
  // Taiwan-inspired fictional drink counter: graphic sign and menu painted directly onto textures.
  const tz=z=>z+TEA_WALL_SHIFT,teaGreen=mat(0x416f58,0,.82),teaIvory=mat(0xe7d9bd,0,.78);
  block(room,-4.29,.49,tz(2.32),2.21,.81,.65,teaGreen);block(room,-4.29,.923,tz(2.32),2.26,.08,.69,teaIvory);
  for(const x of [-5.22,-3.35])block(room,x,1.73,tz(2.59),.055,1.55,.055,teaGreen);
  function teaSign(x,y,z,w,h,kind){
   const c=document.createElement('canvas');c.width=768;c.height=kind==='sign'?256:420;const g=c.getContext('2d');
   g.fillStyle=kind==='sign'?'#3b6950':'#fff0d4';g.fillRect(0,0,c.width,c.height);g.strokeStyle='#d4a755';g.lineWidth=12;g.strokeRect(7,7,c.width-14,c.height-14);
   g.fillStyle=kind==='sign'?'#fff7dc':'#3e6850';g.textAlign='center';g.font='bold 94px FabIcons, FabRound, sans-serif';
   if(kind==='sign'){g.fillText('小 名',384,125);g.font='bold 38px FabIcons, FabRound, sans-serif';g.fillText('手 作 茶 飲  ·  今天也要好好喝茶',384,200)}
   else{g.font='bold 45px FabIcons, FabRound, sans-serif';g.fillText('小名今日價目表',384,73);g.font='bold 38px FabIcons, FabRound, sans-serif';g.textAlign='left';g.fillText('紅茶',90,156);g.fillText('珍珠奶茶',90,230);g.fillText('水果茶',90,305);g.textAlign='right';g.fillText(String(teaPrice(15)),675,156);g.fillText(String(teaPrice(20)),675,230);g.fillText(String(teaPrice(25)),675,305);g.font='22px FabIcons,FabRound,sans-serif';g.fillText('遊戲扭蛋幣 · 不加分',675,377)}
   const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;own.textures.add(t);const m=new T.MeshStandardMaterial({map:t,roughness:.85,side:T.DoubleSide});own.materials.add(m);const o=mesh(room,new T.PlaneGeometry(w,h),m,x,y,z);o.rotation.y=Math.PI;o.name='Xiaoming '+kind;return o
  }
  // The sign and menu are separate non-overlapping panels mounted to the shop's own posts.
  block(room,-4.29,2.43,tz(2.66),2.35,.58,.08,teaGreen);
  block(room,-4.29,1.62,tz(2.66),2.10,.90,.08,teaGreen);
  teaSign(-4.29,2.43,tz(2.615),2.29,.54,'sign');teaSign(-4.29,1.62,tz(2.615),2.04,.86,'menu');
  for(let i=0;i<4;i++){const x=-5.03+i*.16;const drink=mat(i%2?0x99694e:0xc3a36d,0,.65);cyl(room,x,1.07,tz(2.08),.061,.044,.22,drink);cyl(room,x,1.19,tz(2.08),.064,.064,.015,teaIvory)}
  // Office life details: lightly textured notices on the actual side and front walls.
  function poster(x,y,z,ry,text,small,color){
   const c=document.createElement('canvas');c.width=384;c.height=480;const g=c.getContext('2d');
   g.fillStyle='#e8e1d1';g.fillRect(0,0,c.width,c.height);g.fillStyle=color;g.fillRect(18,18,348,444);
   g.fillStyle='#efe8d5';g.fillRect(28,28,328,424);g.strokeStyle=color;g.lineWidth=3;g.strokeRect(44,44,296,392);g.fillStyle=color;g.textAlign='center';g.font='bold 42px FabIcons, FabRound, sans-serif';
   text.forEach((t,i)=>g.fillText(t,192,155+i*59));g.font='21px FabIcons, FabRound, sans-serif';g.fillText(small,192,395);g.font='bold 24px FabIcons, FabRound, sans-serif';g.fillText('FAB OFFICE ✦',192,425);
   const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;own.textures.add(tex);const m=new T.MeshStandardMaterial({map:tex,roughness:.94,side:T.DoubleSide});own.materials.add(m);
   const o=mesh(room,new T.PlaneGeometry(.58,.78),m,x,y,z);o.rotation.y=ry;
  }
  poster(-7.18,1.72,-1.56,Math.PI/2,['先喝水','再救火'],'生命不是 Alarm', '#496b6e');
  poster(-7.18,1.68,.78,Math.PI/2,['今天也有','好好活著'],'辛苦了，各位', '#9b7751');
  poster(4.20,1.72,1.67,-Math.PI/2,['準時下班','也是能力'],'別忘記打卡', '#5f7189');
  poster(-7.18,1.75,-.28,Math.PI/2,['黃光一號','機台要乖'],'虛構 FAB 機台', '#91733e');
  poster(4.19,2.48,-.20,-Math.PI/2,['主管','辦公室'],'敲門再進入', '#52657d');
  // Desk notes and plain binders, placed on actual desk surfaces.
  for(let x of [-1.08,-3.98]){block(room,x,.837,.27,.16,.013,.12,mat(0xe3c991));block(room,x-.11,.846,.31,.05,.023,.09,mat(0xb9d0b3))}
 }
 // Clone standard materials before changing palette; the cached GLB is never mutated.
 const sky=[],city=[],windows=[];
 room.traverse(o=>{if(!o.isMesh)return;const names=[];for(let n=o;n&&n!==room;n=n.parent)names.push(normal(n.name));const name=names.join(' ');
  const original=Array.isArray(o.material)?o.material:[o.material];const materials=original.map(m=>{const v=m.clone();own.materials.add(v);return v});o.material=Array.isArray(o.material)?materials:materials[0];o.castShadow=true;o.receiveShadow=true;
  for(const m of materials){if(!m.color)continue;tuneOfficeMaterial(m,name);
   if(name.includes('skybaked')){sky.push(m);o.castShadow=false;if(explore)o.visible=false}
   else if(name.includes('facadewindows')){windows.push(m);o.castShadow=false}
   else if(name.includes('officedistrictexterior')){city.push([m,m.color.clone()]);o.castShadow=false}
   else if(name.includes('carpet')||name.includes('pantryvinyl')||name.includes('officefloor'))m.color.multiplyScalar(.58);
   else if(name.includes('desk')||name.includes('displayshelf'))m.color.multiplyScalar(.83);
   else if(name.includes('rearwalllower')||name.includes('windowjamb'))m.color.multiplyScalar(.84);
   // The screens now face their chairs; a subtle cool display helps distinguish active fronts.
   if(name.includes('computerscreen')&&m.name==='M_8e999f'){m.color.set(0x6c909e);m.emissive?.setHex(0x344a59);m.emissiveIntensity=.35;}
  }
 });
 refineOfficeMaterials(T,room,own,helpers,{explore});
 if(explore)expandOfficeGeometry(T,room,own);
 const plants=[];if(explore){room.updateMatrixWorld(true);for(const parts of pickablePlants){const box=new T.Box3();for(const o of parts)box.expandByObject(o);const group=new T.Group();group.name='Office takeable plant';group.position.copy(room.worldToLocal(box.getCenter(new T.Vector3())));room.add(group);group.updateMatrixWorld(true);for(const o of parts)group.attach(o);plants.push(group)}}

 const contactTexture=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),grad=g.createRadialGradient(32,32,3,32,32,32);grad.addColorStop(0,'#222b39b0');grad.addColorStop(.5,'#222b3954');grad.addColorStop(1,'#222b3900');g.fillStyle=grad;g.fillRect(0,0,64,64);const t=new T.CanvasTexture(c);own.textures.add(t);return t})();
 function contact(){const m=new T.MeshBasicMaterial({map:contactTexture,transparent:true,depthWrite:false,opacity:.72});own.materials.add(m);const o=mesh(scene,new T.PlaneGeometry(.86,.65),m,0,.089,0);o.rotation.x=-Math.PI/2;return o}
 return {sky,city,windows,contact,plants};
}
