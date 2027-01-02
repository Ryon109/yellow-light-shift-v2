import {surface as pbrSurface} from './art-materials.js';
import {fixtures} from './air.js';
import {relic} from './booth.js';
import {getSave} from './storage.js';
// Dream-only geometry. The observation windows are flat, opaque wall panels.
const obstacles=[[-6.8,-5.0,-1,.1],[-4.25,-3.25,-1,.1],[1.4,2.34,-1,.1],[3,4.35,-.12,1.01],[-4.78,-3.76,.31,1.37],[5.18,6.99,-1,.76],[-6.55,-4.18,3.28,5],[3.77,7,3.45,5],[5.99,7,2.25,3.45]];
export function solid(x,z,r=.22){
 return x< -6.84+r||x>6.84-r||z<-.98+r||z>4.87-r||obstacles.some(([l,h,a,b])=>x>l-r&&x<h+r&&z>a-r&&z<b+r);
}
function surface(T,w,h,draw){
 const c=document.createElement('canvas'); c.width=w;c.height=h;
 draw(c.getContext('2d'));
 const tex=new T.CanvasTexture(c);tex.anisotropy=4;
 return new T.MeshBasicMaterial({map:tex});
}
function corridor(g){
 const rect=(c,...p)=>{g.fillStyle=c;g.fillRect(...p)};
 const poly=(c,...p)=>{g.fillStyle=c;g.beginPath();for(let i=0;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.fill()};
 const grad=g.createLinearGradient(0,0,0,512);
 ['#73512f','#fac450','#ffeaa5','#a97537'].forEach((c,i)=>grad.addColorStop(i/3,c));rect(grad,0,0,1024,512);
 for(let i=-4;i<=4;i++) {
  poly('#604c35',510,246,512+i*240,512,516+i*240,512);
  poly('#443d33',512,246,512+i*236,0,518+i*236,0);
 }
 for(let i=0;i<7;i++){
  const s=1/(1+i*.71),y=246-230*s;
  rect('#ffe6a2',512-460*s,y,920*s,10*s);
  for(const d of [-1,1])rect('#fffbd6',512+d*246*s-73*s,y+15*s,146*s,24*s);
  rect('#af8444',0,246+264*s,1024,2);
 }
 for(const d of [1,-1])for(let i=7;i>=0;i--){
  const s=1/(1+i*.71);g.save();g.translate(512+d*284*s,246);g.scale(d*s,s);
  rect('#514338',0,-155,325,316);rect('#d7b16d',5,-149,315,300);rect('#ffdc8e',9,-147,100,264);
  rect('#685033',18,-108,85,98);rect('#2f3b3b',24,-100,72,83);
  for(let j=0;j<5;j++)rect('#acb99a',32,-90+j*13,32+j*5,4);
  rect('#403628',127,-139,7,278);rect('#473b2a',46,-199,12,45);rect(i%2?'#7aff9e':'#ff5c38',43,-203,18,22);
  for(let j=0;j<7;j++)rect('#695435',25,58+j*7,65,3);g.restore();
 }
 rect('#f3ae2740',0,0,1024,512);
 for(const i of [60,140,790])poly('#fffde422',i,512,i+290,0,i+370,0,i+80,512);
 rect('#393735',0,0,1024,12);rect('#393735',0,495,1024,17);
 rect('#393735',505,0,14,512);rect('#ffda73',0,344,1024,7);
 rect('#262c30',32,37,197,64);g.fillStyle='#ffe08a';g.font='bold 38px FabIcons, FabRound, sans-serif';g.fillText('BAY  07',50,82);
}
export function installNight(v,T,room){
 const world=new T.Group();world.visible=false;room.add(world);
 const panel=(m,w,h,x,y,z,ry=0,rx=0)=>{
  const o=new T.Mesh(new T.PlaneGeometry(w,h),m);o.position.set(x,y,z);o.rotation.set(rx,ry,0);world.add(o);return o;
 };
 const wall=surface(T,512,1024,g=>{
  const fill=(c,...a)=>{g.fillStyle=c;g.fillRect(...a)};
  fill('#6d5841',0,0,512,1024);fill('#d4aa69',3,0,506,980);fill('#f1ce87',7,105,498,804);
  fill('#3d3428',0,76,512,7);fill('#6b5231',0,904,512,6);
  for(let j=0;j<6;j++)fill('#715938',56,920+j*9,400,4);
 });
 const win=surface(T,1024,512,corridor);
 const frame=pbrSurface(T,'painted',{color:0x433727});
 for(const [n,x,z,r] of [[7,0,4.99,Math.PI],[7,0,-4.99,0],[5,6.96,0,-Math.PI/2],[5,-6.91,0,Math.PI/2]]){
  const c=Math.cos(r),s=Math.sin(r);
  for(let i=0;i<n;i++){const a=2*i-n+1;panel(wall,2.012,4.8,x+a*c,2.4,z-a*s,r)}
  if(z<0)continue;
  for(const a of n===7?[-4.5,0,4.5]:[2*s]){
   panel(frame,3.91,2.01,x+a*c+.045*s,1.92,z-a*s+.045*c,r);
   panel(win,3.76,1.86,x+a*c+.061*s,1.92,z-a*s+.061*c,r);
  }
 }
 const ceiling=surface(T,512,512,g=>{
  g.fillStyle='#685740';g.fillRect(0,0,512,512);g.fillStyle='#bda06a';g.fillRect(5,5,502,502);
  g.fillStyle='#fff2b1';g.fillRect(80,70,352,82);
  for(let i=0;i<14;i++){g.fillStyle='#675537';g.fillRect(90,215+i*14,332,7)}
 });
 ceiling.map.wrapS=ceiling.map.wrapT=T.RepeatWrapping;ceiling.map.repeat.set(7,5);
 panel(ceiling,14,10,0,4.77,0,0,Math.PI/2);
 const floorShadow=surface(T,64,64,g=>{const m=g.createRadialGradient(32,32,5,32,32,32);m.addColorStop(0,'#361f08aa');m.addColorStop(1,'#361f0800');g.fillStyle=m;g.fillRect(0,0,64,64)});
 floorShadow.transparent=true;floorShadow.depthWrite=false;
 // Merge the coloured ribs, catches and handles into one draw call per case.
 const unit=new T.BoxGeometry().toNonIndexed(),mat=pbrSurface(T,'painted',{vertexColors:true});
 function model(type){
  const pos=[],rgb=[];
  function block(x,y,z,w,h,d,col){
   const c=new T.Color(col),a=unit.attributes.position;
   for(let i=0;i<a.count;i++){pos.push(x+w*a.getX(i),y+h*a.getY(i),z+d*a.getZ(i));rgb.push(c.r,c.g,c.b)}
  }
  const ink=0x333642,light=0xfff0bf;
  if(type==='foup'){
   block(0,0,0,.47,.49,.43,0xdf841c);block(0,-.25,0,.54,.06,.5,ink);
   block(0,.25,0,.51,.04,.46,light);block(0,.3,0,.21,.06,.14,ink);
   for(let i=-1;i<=1;i+=2){
    block(0,0,i*.22,.4,.4,.03,ink);block(0,0,i*.24,.34,.33,.02,0xf2af2c);
    block(0,.08,i*.255,.2,.075,.01,light);block(0,-.06,i*.255,.15,.043,.01,ink);
    for(let j=-3;j<=3;j++)block(i*.238,j*.052,0,.022,.015,.385,0xffc447);
   }
  }else if(type==='pod'){
   block(0,0,0,.62,.18,.48,0x346a91);block(0,.1,0,.57,.065,.44,0xa2ecea);block(0,.14,0,.34,.023,.27,ink);
   block(0,.16,0,.22,.02,.17,0x92ddf7);
   for(let i of [-1,1]){block(i*.21,0,0,.052,.23,.51,light);block(0,0,i*.25,.13,.07,.02,0xffb62d)}
  }else{
   block(0,0,0,.53,.46,.48,0xca8d48);block(0,0,0,.1,.47,.49,0xffdf9b);block(.11,.04,.25,.21,.14,.02,light)
  }
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.computeVertexNormals();return geo;
 }
 const cool=mat.clone();cool.emissive.setHex(0x001c50);const templates={foup:model('foup'),pod:model('pod'),box:model('box')};
 const fixturesTick=fixtures(v,T,world);
 const props=[],cases=[];
 function add(x,z,type){
  const mesh=new T.Mesh(templates[type],type==="pod"?cool:mat);world.add(mesh);
  const shadow=panel(floorShadow,1.03,.87,x,.023,z,0,-Math.PI/2);
  const p={x,z,type,id:'night'+props.length,mesh,shadow,x0:x,z0:z,baseY:type==='foup'?.3:type==='pod'?.127:.25};
  props.push(p);cases.push(p);
 }
 for(const [i,z] of [.37,1.57,2.64,4.09].entries()){
  for(let j=0;j<12;j++){
   const x=-6.05+j*1.09+(i%2)*.24;
   if(Math.hypot(x+1.65,z-1.93)<.83||Math.hypot(x+6.65,z-1.79)<.89||solid(x,z,.37)||Math.hypot(x,z-1.4)<.82||Math.hypot(x-4.5,z-3)<1.05||Math.hypot(x+5.4,z-2.93)<1||Math.abs(x)<.65&&z>3)continue;
   add(x,z,(i+j)%2?'pod':'foup');
  }
 }
 add(-.85,3.33,'box');add(2.55,3.34,'box');
 for(const [type,x,z] of [['machine',-2,-1],['machine',3.5,-1],['chair',4.5,2.98],['chair',5.65,2.98],['chair',-5.4,2.93],['emo',-.5,-1]])props.push({type,x,z});
 const finds=[];
 for(const [type,x,z] of [['report',-4.56,2.98],['light',5.97,1.18]]){
  const mesh=relic(type);
  world.add(mesh);mesh.scale.setScalar(.78);
  const ring=new T.Mesh(new T.TorusGeometry(.27,.016,8,28),new T.MeshBasicMaterial({color:0xffffad}));
  ring.rotation.x=-Math.PI/2;ring.position.set(x,.031,z);world.add(ring);
  const p={id:'egg_'+type,type,x,z,mesh,ring,find:true};props.push(p);finds.push(p);
 }
 const debris=[],shard=new T.BoxGeometry(.08,.04,.15);
 const chips=[0xffba23,0xfff7bb,0x5eebf8,0x384052].map(color=>new T.MeshBasicMaterial({color}));
 for(let i=0;i<64;i++){const o=new T.Mesh(shard,chips[i%4]);world.add(o);o.visible=false;debris.push(o)}
 let cursor=0;
 function restore(p){
  Object.assign(p,{x:p.x0,z:p.z0,vx:0,vz:0,vy:0,air:0,broken:false,hasFood:p.type==='box'});
  p.mesh.visible=p.shadow.visible=true;p.mesh.rotation.set(0,Math.sin(p.x*8)*.3,0);
  p.mesh.position.set(p.x,p.baseY,p.z);p.shadow.position.set(p.x,.023,p.z);
 }
 function burst(p){
  if(p.broken)return;
  p.broken=true;p.mesh.visible=p.shadow.visible=false;p.revive=6;
  v.spawnSparks(p.x,.46,p.z,9,0xffe880);
  for(let i=0;i<12;i++){
   const o=debris[cursor++%64];o.position.copy(p.mesh.position);o.visible=true;
   o.vel=new T.Vector3(Math.random()*4-2,2+3*Math.random(),Math.random()*4-2);
   o.life=.68;o.scale.setScalar(1);
  }
 }
 v.night={world,props,reset(){
   v.gateOpening=v.caught=false;
   Object.assign(v.ohtState,{x:-6,dir:1,phase:'cruise',pauseTimer:0,cableLen:0,tried:false});fixturesTick(0);
   finds.forEach(p=>{p.taken=Boolean(getSave().achievements[p.id]);p.mesh.visible=p.ring.visible=!p.taken});
   cases.forEach(restore);debris.forEach(o=>o.visible=false);v.first=false;v.heading=.46;v.pitch=-.39;v.hits=0;v.shock=0},
 hit(p,dx,dz){
  if(p.broken||p.air)return;
  const food=p.hasFood;p.hasFood=false;p.air=.53;p.vx=dx*5.6;p.vz=dz*5.6;p.vy=3.6;
  v.shock=.13;v.hits++;v.spawnSparks(p.x,.45,p.z,9,0xffcf48);
  return {droppedFood:food};
 },
 tick(dt){fixturesTick(dt);
  for(const p of finds)if(!p.taken){
   p.mesh.position.set(p.x,.46+.056*Math.sin(v.time*3),p.z);
   p.mesh.rotation.set(-.25,.55*Math.sin(v.time*1.6),p.type==='light'?.72:-.11);
   p.ring.scale.setScalar(1+.15*Math.sin(v.time*4));
  }
  v.shock=Math.max(0,v.shock-dt);
  for(const p of cases){
   if(p.broken){p.revive-=dt;if(p.revive<=0&&Math.hypot(v.charPos.x-p.x0,v.charPos.z-p.z0)>.58)restore(p);continue}
   if(!p.air)continue;
   p.air-=dt;
   const x=p.x+p.vx*dt,z=p.z+p.vz*dt;
   if(solid(x,z,.25)||p.air<=0){
    p.air=0;
    if(p.type!=='box'){burst(p);continue}
    p.mesh.position.y=p.baseY;p.mesh.rotation.set(0,.4,0);continue;
   }
   p.x=x;p.z=z;p.vy-=13*dt;
   p.mesh.position.set(x,p.mesh.position.y+p.vy*dt,z);p.mesh.rotation.x+=10*dt;p.mesh.rotation.z+=7*dt;p.shadow.position.set(x,.023,z);
  }
  for(const o of debris)if(o.visible){o.life-=dt;o.vel.y-=12*dt;o.position.addScaledVector(o.vel,dt);o.rotation.x+=dt*12;o.rotation.z+=dt*6;o.scale.setScalar(Math.max(0,o.life*1.65));if(o.life<=0)o.visible=false}
 }};
 v.night.reset();
}
