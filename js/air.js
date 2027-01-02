import {surface} from './art-materials.js';
// Separate changing booth and dream-only fixtures.
function tools(T,parent){
 function box(x,y,z,w,h,d,color){
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),surface(T,'painted',{color}));
  mesh.position.set(x,y,z);parent.add(mesh);return mesh
 }
 function sign(title,x,y,z,w,h,color='#234153',fg='#fff'){
  const c=document.createElement('canvas');c.width=768;c.height=128;
  const g=c.getContext('2d');g.fillStyle=color;g.fillRect(0,0,768,128);g.fillStyle=fg;
  g.font='bold 84px FabIcons, FabRound, sans-serif';g.textAlign='center';g.fillText(title,384,94,706);
  const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:new T.CanvasTexture(c)}));
  parent.add(o);o.position.set(x,y,z)
 }
 return {box,sign}
}
export function shower(v,T){
 const g=new T.Group();v.scene.add(g);v.booth=g;g.visible=false;
 const {box,sign}=tools(T,g);
 box(0,1.8,-.12,20,6,.2,0xa3b8bf);box(0,-.08,2,20,.16,12,0x80959d);
 box(0,1.32,.04,2.32,2.64,.16,0x3b5560);
 for(const s of [-1,1]){
  box(s*.55,1.14,.14,1.08,2.26,.06,0xdbe6e8);
  box(s*.55,1.38,.19,.87,1.22,.04,0x526f78);
  box(s*.55,1.38,.22,.79,1.14,.03,0x8fb8c1);
  box(s*.55,1.76,.24,.79,.09,.01,0xb3dbe1);
  box(s*1.31,1.5,1.28,.38,3,2.6,0x6e8991);
  box(s*1.298,1.49,2.59,.31,2.98,.03,0xdce8e8);
  box(s*1.13,1.3,2.63,.032,2.5,.03,0xbdffec);
  for(const y of [.39,.89,1.39,1.89,2.39]){
   for(const [r,z,color] of [[.127,2.63,0x4b626e],[.106,2.66,0xbfcfd7],[.069,2.69,0x293f49]]){
    const jet=new T.Mesh(new T.CylinderGeometry(r,r,.039,16),surface(T,'painted',{color}));
    jet.rotation.x=Math.PI/2;jet.position.set(s*1.304,y,z);g.add(jet)
   }
  }
  for(let i=0;i<6;i++)box(s*.56,.15+.045*i,.19,.79,.022,.02,0x607880)
 }
 for(let i=-18;i<=18;i++)box(i*.109,.003,1.65,.041,.006,3.27,0x546772);
 for(let i=0;i<7;i++)box(0,.012,i*.5,4,.012,.036,0xabc2cb);
 box(0,.02,2.36,1.65,.01,.05,0xffc84a);
 sign('AIR  SHOWER',0,2.16,.25,1.85,.28);
 sign('●   CLEAN   /   01',0,1.73,.26,1,.16,'#146059','#afffe9');
 const jets=new T.Group();g.add(jets);
 const {box:line}=tools(T,jets);
 for(let i=0;i<22;i++)line(i%2?1:-1,.23+Math.random()*1.83,2.32,.099,.008,.01,0xe0ffff);
 v.airTick=()=>{g.scale.x=Math.min(1,Math.max(.42,v.camera.aspect*1.04));jets.children.forEach((o,i)=>{o.position.x=(i%2?1:-1)*(1.12-(v.time*1.25+i*.217)%.61)})}
}
export function fixtures(v,T,world){
 const gate=new T.Group();world.add(gate);gate.rotation.y=Math.PI/2;gate.position.set(-6.72,0,1.79);
 const {box,sign}=tools(T,gate);
 box(0,1.47,0,2.27,2.94,.12,0x353941);box(0,1.27,.07,1.85,2.51,.02,0xffefaf);
 // Perspective corridor illustration, behind the sliding leaves.
 const c=document.createElement('canvas');c.width=768;c.height=1024;const ctx=c.getContext('2d');
 const poly=(color,pts)=>{ctx.fillStyle=color;ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill()};
 ctx.fillStyle='#c5a75d';ctx.fillRect(0,0,768,1024);
 poly('#ead89c',[[0,0],[768,0],[462,375],[306,375]]);poly('#87754b',[[0,1024],[768,1024],[462,650],[306,650]]);
 poly('#b9a36a',[[0,0],[306,375],[306,650],[0,1024]]);poly('#d4bd7d',[[768,0],[462,375],[462,650],[768,1024]]);
 ctx.fillStyle='#796d49';ctx.fillRect(306,375,156,275);ctx.fillStyle='#e6d9a0';ctx.fillRect(323,390,122,248);ctx.fillStyle='#59635b';ctx.fillRect(345,418,78,145);
 for(let j=0;j<5;j++){const f=Math.pow(.65,j),y=375*(1-f),w=768*f;poly('#fff3b4',[[384-w*.29,y+12],[384+w*.29,y+12],[384+w*.25,y+35*f+12],[384-w*.25,y+35*f+12]]);ctx.strokeStyle='#756643';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,650+374*f);ctx.lineTo(768,650+374*f);ctx.stroke();}
 for(const side of [-1,1])for(let j=0;j<3;j++){const f=Math.pow(.58,j),x=384+side*300*f,y=510-140*f;ctx.fillStyle='#eee0ad';ctx.fillRect(x-55*f,y,110*f,310*f);ctx.fillStyle='#746d53';ctx.fillRect(x-37*f,y+35*f,74*f,80*f);ctx.fillStyle='#58a66a';ctx.fillRect(x+20*f,y+12*f,12*f,12*f);}
 const corridor=new T.Mesh(new T.PlaneGeometry(1.85,2.51),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),side:T.DoubleSide}));corridor.position.set(0,1.27,.086);gate.add(corridor);
 sign('門禁管制   /   03',0,2.71,.09,1.9,.31,'#9c3424');
 const doors=[];
 for(const s of [-1,1]){
  const leaf=new T.Group();gate.add(leaf);doors.push(leaf);
  const {box:b}=tools(T,leaf);
  b(0,1.26,.117,.91,2.5,.06,0xdac289);b(0,1.73,.17,.66,.83,.05,0x484942);
  b(0,1.73,.21,.57,.74,.036,0x797764);b(0,1.04,.19,.91,.11,.02,0xe34b2c);
  b(s*.39,1.25,.2,.045,2.5,.04,0x6d5c41)
 }
 box(1.03,1.23,.23,.21,.38,.11,0x1c2434);box(1.03,1.34,.3,.14,.07,.02,0xff3131);
 const {box:b}=tools(T,world);
 b(2.68,.13,-.69,.19,.26,.19,0x874026);b(2.68,.265,-.69,.215,.046,.215,0xfff5dd);
 b(2.68,.14,-.69,.2,.068,.2,0xffdfa9);
 const ring=new T.Mesh(new T.TorusGeometry(.58,.026,7,40),new T.MeshBasicMaterial({color:0xffdb67}));
 world.add(ring);ring.rotation.x=Math.PI/2;ring.position.set(-1.65,.038,1.93);
 for(const z of [1.78,2.08])b(0,4.55,z,14,.106,.105,0x44464a);
 const claws=[];
 for(const s of [-1,1]){
  const claw=new T.Group();v.ohtGripper.add(claw);claws.push(claw);
  const {box:f}=tools(T,claw);f(0,-.23,0,.071,.5,.22,0xffa516);f(-s*.073,-.49,0,.21,.084,.22,0x383e4b)
 }
 v.claws=claws;let open=0;
 return dt=>{
  open=v.gateOpening?Math.min(1,open+dt*1.8):0;
  doors.forEach((o,i)=>o.position.x=(i?1:-1)*(.46+.92*open));
  claws.forEach((o,i)=>{o.position.x=(i?1:-1)*(v.caught?.37:.52);o.visible=true});
  ring.material.color.setHex(['lower','drop'].includes(v.ohtState.phase)?0xff4822:0xffd442);
  ring.scale.setScalar(1+.07*Math.sin(v.time*6))
 }
}
