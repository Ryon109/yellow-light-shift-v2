import {refineOfficeMaterials} from './office-detail.js';
import {detailMap,surface} from './art-materials.js';
import {sanitizeMeeting,MEETING_TITLES,AUTHOR_TITLE} from './meeting-record.js';
export const MEETING_LAYOUT={
 bounds:{left:-4.25,right:4.25,back:-3.75,front:3.75},
 solids:[[-.93,.93,-1.57,1.50],...[-1.1,0,1.08].flatMap(z=>[[-1.70,-1.02,z-.35,z+.35],[1.02,1.70,z-.35,z+.35]]),[-3.85,-3.26,-3.36,-2.78],[3.3,3.90,-3.32,-2.74],[-3.88,-3.2,2.30,2.93]],
 places:[
 {id:'meeting-return',x:0,z:3.16,zh:'回辦公室的門',en:'Office door',line:'散會了，回工位休息。',english:'Return to the office.'},
 {id:'meeting-task',x:0,z:2.03,zh:'會議筆電',en:'Meeting laptop',line:'準備開會。',english:'Start the meeting.'},
 {id:'meeting-board',x:0,z:-2.47,zh:'會議紀錄白板',en:'Meeting record',line:'看看這班的會議考績。',english:'Read meeting records.'},
 {id:'meeting-window',x:-3.55,z:-.45,zh:'窗景',en:'Window',line:'窗外看得見太陽，會議還沒散。',english:'The sun is out; the meeting is not.'},
 {id:'meeting-supply',x:3.48,z:-1.95,zh:'資料架',en:'Supply shelf',line:'確認文件、轉接頭與備用筆。',english:'Check the meeting supplies.'}
 ]
};
export function createMeetingRoom(T,scene,own,h,save){
 const {block,cyl,sphere,mesh,mat}=h,room=new T.Group();room.name='meeting-room';scene.add(room);
 const wall=mat(0xc9cfce,0,.91),carpet=mat(0x465867,0,.96),wood=mat(0x987d5f,0,.63),steel=mat(0x9ba8ad,.80,.33),frame=mat(0x566b77,.25,.50),cloth=mat(0x526e78,0,.84),white=mat(0xf5f4e9,0,.82),dark=mat(0x394955,0,.64),green=mat(0x56815b,0,.80),leaf=mat(0x7e9d74,0,.72);
 const add=(x,y,z,w,ht,d,m,n='')=>{const o=block(room,x,y,z,w,ht,d,m);o.name=n;o.receiveShadow=true;return o};
 // Four enclosed walls, commercial-office white lighting, same PBR textures as the office.
 // Conference-room carpet: one scene-owned 256px woven tile, subtly alternating yarn.
 const tile=document.createElement('canvas');tile.width=tile.height=256;const tg=tile.getContext('2d');
 let ts=1729;const tr=()=>((ts=(1664525*ts+1013904223)>>>0)/4294967296);
 tg.fillStyle='#c8ccd1';tg.fillRect(0,0,256,256);
 for(let y=0;y<256;y+=4)for(let x=0;x<256;x+=4){
  const v=169+Math.floor(tr()*35)+(Math.floor(x/32)%2)*8;
  tg.fillStyle='rgb('+v+','+(v+3)+','+(v+7)+')';tg.fillRect(x,y,4,3);
  tg.fillStyle='rgba(236,240,246,.22)';tg.fillRect(x,y,1,3);
 }
 const floorTex=new T.CanvasTexture(tile);floorTex.encoding=T.sRGBEncoding;
 floorTex.wrapS=floorTex.wrapT=T.RepeatWrapping;floorTex.repeat.set(12,11);floorTex.anisotropy=2;own.textures.add(floorTex);
 carpet.map=carpet.bumpMap=floorTex;carpet.bumpScale=.004;carpet.roughness=.96;carpet.envMapIntensity=.15;
 add(0,.035,0,8.55,.10,7.55,carpet,'Conference woven floor');
 add(0,1.50,-3.78,8.60,3.0,.10,wall,'Rear wall lower');
 add(0,1.50,3.78,8.60,3.0,.10,wall,'Rear wall lower');
 add(-4.29,1.50,0,.10,3.0,7.60,wall,'Rear wall lower');
 add(4.29,1.50,0,.10,3.0,7.60,wall,'Rear wall lower');
 add(0,3.02,0,8.62,.08,7.61,wall,'Office ceiling');
 for(const x of [-2.3,2.3])for(const z of [-1.78,1.78])add(x,2.94,z,2.20,.04,.25,mat(0xf8fafc,0,.68),'Light diffuser');
 // Modern glass-style boardroom door sits on the front wall. No simulated glass transparency.
 add(0,1.10,3.70,1.46,2.12,.075,frame);
 add(0,1.15,3.647,1.24,1.92,.03,mat(0x9fb4bc,.0,.32));
 add(0,1.15,3.624,1.19,.09,.035,steel);
 add(.5,1.05,3.60,.065,.28,.06,steel);
 function panel(name,w,h,x,y,z,ry,draw){
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=Math.round(768*h/w);draw(canvas.getContext('2d'),canvas.width,canvas.height);
  const tex=new T.CanvasTexture(canvas);tex.encoding=T.sRGBEncoding;own.textures.add(tex);
  const m=new T.MeshStandardMaterial({map:tex,roughness:.92,envMapIntensity:.24,side:T.DoubleSide});own.materials.add(m);
  const o=mesh(room,new T.PlaneGeometry(w,h),m,x,y,z);o.name=name;o.rotation.y=ry;return o;
 }
 panel('Meeting room door sign',1.35,.34,0,2.45,3.66,Math.PI,(g,w,h)=>{g.fillStyle='#425f70';g.fillRect(0,0,w,h);g.fillStyle='#fff3d7';g.font='bold 84px FabRound,sans-serif';g.textAlign='center';g.fillText('返回辦公室',w/2,h*.72)});
 // Long meeting desk, leg frames, six proportional upholstered seats.
 add(0,.79,-.03,1.75,.09,3.02,wood,'Refinement wood');for(const side of [-1,1])for(const z of [-1.24,1.18])add(side*.67,.39,z,.085,.72,.09,steel);
 for(const side of [-1,1])for(const z of [-1.10,0,1.08]){
  add(side*1.35,.48,z,.55,.10,.57,cloth,'Refinement fabric');add(side*1.60,.73,z,.095,.48,.58,cloth,'Refinement fabric');
  const stem=cyl(room,side*1.35,.29,z,.045,.055,.34,steel);stem.castShadow=false;
  add(side*1.35,.13,z,.52,.06,.11,frame);add(side*1.35,.13,z,.11,.06,.52,frame);
 }
 // Laptops, report folders and mugs physically rest on the table.
 for(const [x,z] of [[-.42,-.85],[.40,.81],[0,1.20]]){
  add(x,.85,z,.39,.045,.27,dark);add(x,.99,z-.105,.39,.24,.035,frame);
  add(x,.99,z-.082,.33,.18,.012,mat(0x6e9fad,0,.37));
 }
 for(const [x,z] of [[.48,-.60],[-.45,.48]]){add(x,.848,z,.25,.025,.31,white);add(x,.869,z,.15,.012,.22,mat(0xd8c08b));cyl(room,x+.20,.91,z-.16,.055,.048,.16,white)}
 // Projection screen and charts are one texture each, not per-frame drawings.
 add(0,2.03,-3.68,3.75,1.66,.06,dark);
 panel('Meeting screen',3.54,1.44,0,2.03,-3.63,0,(g,w,h)=>{
  g.fillStyle='#edf1e9';g.fillRect(0,0,w,h);g.fillStyle='#435c70';g.font='bold 51px FabRound,sans-serif';g.fillText('今日會議 · ACTION',45,70);
  for(let i=0;i<5;i++){g.fillStyle='#afc1c6';g.fillRect(50,100+i*37,w*.45,5);g.fillStyle=['#8ba8a7','#e4b76e','#8ba8a7','#8096a5','#d7a16d'][i];g.fillRect(w*.61+i*32,h-38-(i%3+1)*31,26,(i%3+1)*31)}
 });
 function paintMeetingRecord(g,w,h,value){
  const record=sanitizeMeeting(value.meeting),holder=record.bestChar==='awei_author'&&value.unlockedChars?.awei_author?AUTHOR_TITLE:MEETING_TITLES.find(t=>t.id===record.bestTitle);
  g.fillStyle='#f6f5e8';g.fillRect(0,0,w,h);g.strokeStyle='#8296a0';g.lineWidth=12;g.strokeRect(8,8,w-16,h-16);
  g.fillStyle='#46616d';g.font='bold 66px FabRound,sans-serif';g.fillText('會議紀錄',40,88);
  g.font='bold 111px FabRound,sans-serif';g.fillStyle='#b08a45';g.fillText(String(record.best)+' / 1000',35,h*.59,w-70);
  g.font='44px FabRound,sans-serif';g.fillStyle='#46616d';g.fillText(holder?.zh||('考績 '+record.bestGrade),35,h*.82,w-70);
 }
 const recordBoard=panel('Meeting record board',1.70,1.05,2.73,1.82,-3.65,0,(g,w,h)=>paintMeetingRecord(g,w,h,save));
 const updateRecord=value=>{const tex=recordBoard.material.map,c=tex.image;paintMeetingRecord(c.getContext('2d'),c.width,c.height,value);tex.needsUpdate=true;};
 // Artificial window with simple layered city silhouettes. The wall remains solid.
 panel('Meeting exterior window',3.30,1.55,-4.222,1.92,-.75,Math.PI/2,(g,w,h)=>{
  const sky=g.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#c0d7e5');sky.addColorStop(1,'#e0e6df');g.fillStyle=sky;g.fillRect(0,0,w,h);
  for(let i=0;i<7;i++){const x=i*112,ht=130+(i*73)%159;g.fillStyle=i%2?'#8199a6':'#91a8b2';g.fillRect(x,h-ht,94,ht);g.fillStyle='#dbe5e9';for(let a=15;a<90;a+=25)for(let b=h-ht+15;b<h;b+=32)g.fillRect(x+a,b,12,15)}
  g.fillStyle='#657b87';g.fillRect(w/2-5,0,10,h);g.fillRect(0,0,w,9);g.fillRect(0,h-9,w,9);g.fillRect(0,0,9,h);g.fillRect(w-9,0,9,h);
 });
 // Plant on the floor and supply cabinetry, clock printed on wall.
 function pot(x,z){cyl(room,x,.21,z,.22,.17,.27,mat(0x9d866e));for(let i=0;i<6;i++){const a=i*2.4;const o=sphere(room,x+Math.cos(a)*.13,.56+(i%2)*.06,z+Math.sin(a)*.13,.09,.21,.066,i%2?green:leaf);o.rotation.z=Math.sin(a)*.48;}}
 pot(-3.54,-3.01);pot(3.59,-3.01);
 add(-3.54,.53,2.63,.58,.91,.60,wood,'Refinement wood');add(3.56,.49,-3.0,.57,.81,.60,wood,'Refinement wood');
 panel('Meeting clock',.56,.56,-2.75,2.12,-3.64,0,(g,w,h)=>{g.fillStyle='#334959';g.beginPath();g.arc(w/2,h/2,w*.48,0,7);g.fill();g.fillStyle='#e9ece2';g.beginPath();g.arc(w/2,h/2,w*.42,0,7);g.fill();g.strokeStyle='#405868';g.lineWidth=13;g.beginPath();g.moveTo(w/2,h/2);g.lineTo(w*.63,h*.28);g.moveTo(w/2,h/2);g.lineTo(w*.27,h*.59);g.stroke();});
 refineOfficeMaterials(T,room,own,h,{explore:false});
 // One shared contact blob per avatar; no shadow render every frame.
 const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,2,32,32,32);r.addColorStop(0,'#222b3990');r.addColorStop(1,'#222b3900');g.fillStyle=r;g.fillRect(0,0,64,64);const t=new T.CanvasTexture(c);own.textures.add(t);
 const contact=()=>{const m=new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,opacity:.70});own.materials.add(m);const o=mesh(scene,new T.PlaneGeometry(.86,.65),m,0,.089,0);o.rotation.x=-Math.PI/2;return o};
 return {room,contact,updateRecord};
}
