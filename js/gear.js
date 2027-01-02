import {surface} from './art-materials.js';
import {NORMAL_GEAR} from './normal-gear-data.js';
import {NEWYEAR_GEAR} from './newyear-gear-data.js';
export function buildAccessoryMesh(T,id){
 const newYear=NEWYEAR_GEAR[id]||NORMAL_GEAR[id];
 if(newYear){
  const group=new T.Group();
  for(const part of newYear.chunks){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(part.verts,3));g.setIndex(part.faces);g.computeVertexNormals();g.computeBoundingSphere();
   const color='#'+part.color;
   const material=part.kind==='emit'?new T.MeshBasicMaterial({color}):surface(T,part.kind==='metal'?'metal':part.kind==='gloss'?'gloss':'cloth',{color,emissive:new T.Color(color).multiplyScalar(.055)});
   group.add(new T.Mesh(g,material));
  }
  // A few decorative star motes, only on statement pieces.
  if(['acc_ny27_hat','acc_ny27_balloons','acc_ny27_popper'].includes(id)){
   const fx=new T.Group();fx.userData.cosmeticFX=true;group.add(fx);
   const geo=new T.OctahedronGeometry(.019,0);
   for(let i=0;i<5;i++)fx.add(new T.Mesh(geo,new T.MeshBasicMaterial({color:i%2?0xffd988:0xf9e8cb})));
   const back=id==='acc_ny27_balloons';
   const base=id==='acc_ny27_hat'? .37 : back?.48:.16;
   group.userData.pulse=t=>fx.children.forEach((o,i)=>{const a=i*1.256+t*.65,r=id==='acc_ny27_popper'?.15:.3;o.position.set(Math.cos(a)*r,base+.09*Math.sin(t*2+i),Math.sin(a)*r+(back?-.23:.04));o.rotation.y=t+i;o.scale.setScalar(.75+.25*Math.sin(t*3+i));})
  }
  return group;
 }
 const g=new T.Group(),gold=0xffbf48,navy=0x2b3252,ice=0xc5ecff,ruby=0xff625d,teal=0x38d6bd,white=0xfff8e0,pink=0xff9dcd,blue=0x597ddf;
 const put=(geo,c,x,y,z,lit=false)=>{
  const m=lit?new T.MeshBasicMaterial({color:c}):surface(T,'vinyl',{color:c,emissive:new T.Color(c).multiplyScalar(.08)});
  const o=new T.Mesh(geo,m);o.position.set(x,y,z);g.add(o);return o
 };
 function pad(c,x,y,z,w,h,d){
  const r=Math.min(w,h,d)*.23;
  const geo=new T.BoxGeometry(w,h,d,5,5,5),a=geo.attributes.position;
  for(let i=0;i<a.count;i++){
   const p=new T.Vector3().fromBufferAttribute(a,i);
   const q=p.clone().clamp(new T.Vector3(-w/2+r,-h/2+r,-d/2+r),new T.Vector3(w/2-r,h/2-r,d/2-r));
   p.sub(q).normalize().multiplyScalar(r).add(q);a.setXYZ(i,p.x,p.y,p.z)
  }
  geo.computeVertexNormals();return put(geo,c,x,y,z)
 }
 function orb(c,x,y,z,r,b=r,d=r,lit=false){const o=put(new T.SphereGeometry(1,16,10),c,x,y,z,lit);o.scale.set(r,b,d);return o}
 function disk(c,x,y,z,r,d){return put(new T.CylinderGeometry(r,r,d,32),c,x,y,z)}
 function hoop(c,x,y,z,r,t){return put(new T.TorusGeometry(r,t,8,36),c,x,y,z,true)}
 function stamp(c,x,y,z,r){
  const shape=new T.Shape();
  for(let j=0;j<10;j++){const a=j*Math.PI/5,k=j%2?r*.51:r;shape[j?'lineTo':'moveTo'](k*Math.sin(a),k*Math.cos(a))}
  return put(new T.ExtrudeGeometry(shape,{depth:.009,bevelEnabled:false}),c,x,y,z,true)
 }
 const pair=fn=>[-1,1].forEach(fn);
 const key=id.slice(4);
 if(key.startsWith('dream_')){
  const c=key==='dream_moon'?0xc7b5ff:key==='dream_ghost'?0x9effed:0x8c7aff;
  if(key==='dream_moon'){const ring=hoop(c,0,.17,0,.28,.047);ring.rotation.y=.4;orb(0xffefbb,.16,.34,0,.075,.075,.075,true)}
  else if(key==='dream_ghost'){const r=disk(c,0,0,0,.21,.025);r.rotation.x=Math.PI/2;pairDream();}
  else {stamp(c,0,0,.05,.16);hoop(0xe2e1ff,0,0,.05,.19,.014)}
  function pairDream(){orb(navy,-.07,.035,.023,.025);orb(navy,.07,.035,.023,.025);orb(white,0,-.07,.025,.035,.018,.012,true)}
  const fx=new T.Group();fx.userData.cosmeticFX=true;g.add(fx);for(let i=0;i<6;i++){const a=i*Math.PI/3;const o=orb(c,.29*Math.cos(a),.29*Math.sin(a),.05,.022,.022,.022,true);fx.add(o)}g.userData.pulse=t=>{fx.rotation.z=t*.8};return g;
 }
 switch(key){
 case 'snorlax_hood':case 'energy_helm':case 'radio_set':case 'led_headlamp':case 'earmuffs':case 'bunny':case 'sprout':
  const c={snorlax_hood:0x394e82,energy_helm:ruby,bunny:pink,sprout:0x8ded93,earmuffs:blue}[key]||navy;
  if(['earmuffs','radio_set'].includes(key)){
   const arch=hoop(c,0,-.31,0,.435,.033);arch.scale.y=.86;
   pair(s=>{orb(navy,s*.421,-.32,0,.083,.155,.129);orb(c,s*.47,-.32,0,.065,.125,.111);pad(ice,s*.48,-.32,.088,.041,.077,.032)});
   if(key==='radio_set')for(let i=0;i<2;i++){pad(navy,-.44+i*.066,-.02,0,.022,.46,.022);orb(ruby,-.44+i*.066,.21,0,.022)}
  }else{
   orb(c,0,-.088,0,.397,.181,.351);orb(white,0,-.125,.302,.33,.036,.145);
   if(key==='bunny')pair(s=>{const h=.193;orb(c,s*.191,h*.8,0,.087,h,.069).rotation.z=-s*.28;orb(white,s*.193,h*.88,.047,.046,h*.69,.024).rotation.z=-s*.28});
   if(key==='snorlax_hood'){orb(ice,0,.114,-.045,.088,.078,.088);pad(0xd1b77d,0,-.096,.367,.094,.073,.024);}
   if(key==='energy_helm')pair(s=>{disk(ice,s*.33,.029,0,.082,.284);disk(blue,s*.33,.029,0,.086,.173);stamp(gold,s*.33,.03,.09,.056)});
   if(key==='sprout')pair(s=>orb(0x37b778,s*.08,.133,0,.105,.05,.046).rotation.z=s*.58);
   if(key==='led_headlamp'){pad(navy,0,-.066,.344,.25,.153,.072);orb(gold,0,-.06,.386,.09,.073,.04);orb(white,0,-.06,.417,.061,.052,.016,true)}
   else stamp(gold,0,-.044,.363,.064)
  }break;
 case 'laser_goggle':case 'round':case 'visor':
  pair(s=>{
   hoop(key==='round'?gold:navy,s*.16,.043,.01,.135,.018);
   const lens=orb(key==='visor'?pink:teal,s*.16,.043,.01,.133,.132,.012,true);lens.material.transparent=true;lens.material.opacity=key==='round'?.13:.4;
   pad(white,s*.16-.054,.102,.03,.05,.016,.01).rotation.z=.68
  });pad(navy,0,.047,.011,.065,.025,.032);break;
 case 'respirator':
  orb(ice,0,-.096,.025,.186,.119,.078);pair(s=>orb(navy,s*.127,-.111,.087,.056,.056,.033));break;
 case 'wafer_12':case 'orbit':
  disk(navy,.07,0,0,.258,.038).rotation.x=Math.PI/2;
  for(let i=-3;i<=3;i++){const w=Math.sqrt(.24**2-(i*.061)**2)*2;pad([pink,ice,blue,teal,white,gold,blue][i+3],.07,.061*i,.025,w,.056,.01)}
  hoop(ice,.07,0,.026,.247,.012);g.rotation.z=.4;break;
 case 'mini_foup':case 'guaiguai_bag':case 'reticle_pod':case 'kit':
  const back=key==='mini_foup'||key==='guaiguai_bag',d=back?-1:1,w=back?.55:.41;
  pad(key==='mini_foup'?gold:key==='guaiguai_bag'?0x4cc581:blue,0,0,d*.095,w,.401,.21);
  pad(white,0,0,d*.204,w*.79,.28,.028);pad(navy,0,.206,d*.1,w*.74,.046,.21);
  if(key==='mini_foup')for(let i=-2;i<=2;i++)pad(navy,0,i*.052,-.222,.34,.022,.018);
  else if(key==='kit'){pad(ruby,0,0,.23,.16,.052,.023);pad(ruby,0,0,.23,.052,.16,.023)}
  else stamp(key==='guaiguai_bag'?0xff7545:teal,0,0,d*.235,.107);
  hoop(navy,0,.231,d*.1,.076,.02);break;
 case 'tumbler':case 'coffee':
  disk(key==='coffee'?0xc67b45:teal,0,0,0,.122,.365);disk(navy,0,.186,0,.134,.048);disk(white,0,0,0,.126,.145);
  if(key==='coffee')hoop(white,.12,0,0,.088,.023);else disk(pink,.045,.257,0,.017,.161);
  stamp(gold,0,0,.13,.063);break;
 case 'talisman':
  pad(gold,0,-.13,.381,.125,.27,.018);stamp(ruby,0,-.086,.397,.053);for(let j=0;j<3;j++)pad(ruby,0,-.16-j*.03,.397,.067,.012,.01);break;
 case 'tool_belt':case 'esd_strap':
  hoop(navy,key==='tool_belt'?-.304:0,.041,key==='tool_belt'?-.15:-.14,key==='tool_belt'?.35:.132,.037).rotation.x=1.57;
  pad(blue,0,0,0,.154,.133,.07);pad(gold,0,0,.04,.094,.068,.02);break;
 case 'stool':
  pair(s=>pad(navy,0,0,-.13+s*.05,.068,.684,.071).rotation.z=s*.67);pad(gold,0,.263,-.11,.51,.082,.231);break;
 case 'barcode_gun':
  pad(navy,0,-.032,0,.102,.3,.104).rotation.z=.28;pad(ice,0,.126,0,.189,.166,.272);pad(ruby,0,.121,.14,.134,.063,.015);break;
 case 'loto_lock':
  hoop(ice,0,.077,0,.062,.018);pad(ruby,0,-.023,.016,.153,.149,.06);orb(navy,0,-.02,.049,.019);break;
 case 'crown':case 'halo':
  hoop(gold,0,.107,0,.305,.026).rotation.x=Math.PI/2;
  if(key==='crown')for(let i=0;i<8;i++){let a=i*.7854;put(new T.ConeGeometry(.086,.14,6),gold,.275*Math.sin(a),.164,.275*Math.cos(a));orb(i%2?ice:ruby,.275*Math.sin(a),.236,.275*Math.cos(a),.025)}
  else hoop(ice,0,.163,0,.231,.012).rotation.x=Math.PI/2;
  break;
 case 'wings':case 'rocket':
  pair(s=>{if(key==='rocket'){disk(ice,s*.313,0,-.14,.145,.55);disk(ruby,s*.313,.11,-.14,.152,.09);put(new T.ConeGeometry(.14,.28,14),ruby,s*.313,.401,-.14);put(new T.ConeGeometry(.09,.29,14),gold,s*.313,-.41,-.14,true).rotation.z=Math.PI}
  else for(let j=0;j<4;j++)orb([ice,white,pink,blue][j],s*(.608-j*.055),.42-j*.147,-.065,.517-j*.052,.104,.09,true).rotation.z=s*(.72-j*.235)});break;
 case 'gold_honor':
  pad(gold,0,0,.04,.19,.25,.055);pad(white,0,.01,.074,.15,.18,.018);stamp(gold,0,.045,.09,.052);pad(gold,0,-.065,.09,.105,.018,.012);hoop(gold,0,.15,.04,.045,.012);break;
 case 'flower':
  for(let i=0;i<6;i++)orb(pink,.093*Math.sin(i*1.047),.093*Math.cos(i*1.047),.036,.055);orb(gold,0,0,.053,.067);break;
 case 'bear':
  pair(s=>orb(0xcd8955,s*.072,.071,0,.041));orb(0xce8d62,0,0,0,.11);orb(white,0,-.024,.088,.052,.039,.013);pair(s=>orb(navy,s*.041,.021,.098,.012));orb(navy,0,-.01,.107,.014);break;
 default:{
  const card=['clean_note','tablet_arm'].includes(key),w=card?.309:.153,h=card?.36:.207,book=['dual_badge','clean_note'].includes(key);
  if(key==='dual_badge')pad(blue,-.04,.01,0,w,h,.029).rotation.z=.24;
  pad(key==='multimeter'?gold:navy,0,0,.04,w,h,.058);
  pad(book?white:0x24445c,0,.009,.071,w*.83,h*.72,.015);
  for(let i=0;i<3;i++)pad(book?blue:i===0?gold:teal,-.013,h*(.21-i*.128),.083,w*(.44+i*.086),.009,.009);
  if(key==='multimeter')orb(navy,0,-.041,.085,.041,.041,.015);
  else pad(ruby,0,-h*.34,.083,w*.31,.013,.012);
  if(key==='clean_note')pad(ruby,.161,0,.066,.022,.385,.028)
 }
 }
 if(key==='gold_honor')g.traverse(o=>{if(o.isMesh){const c=o.material.color.clone();o.material.dispose();o.material=new T.MeshStandardMaterial({color:c,metalness:.82,roughness:.19,envMapIntensity:.85,emissive:c.clone().multiplyScalar(.22)})}});
 if(['halo','wings','orbit','gold_honor'].includes(key)){
  const fx=new T.Group();fx.userData.cosmeticFX=true;g.add(fx);
  for(let j=0;j<10;j++){const a=j*Math.PI/5,r=key==='wings'?1.04:key==='halo'?.406:key==='gold_honor'?.15:.331;
   const o=stamp([gold,white,0x76f6ff,pink][j%4],r*Math.sin(a),key==='halo'?.127+Math.sin(a*2)*.06:r*Math.cos(a),key==='halo'?r*Math.cos(a):.04,.044);
   fx.add(o)
  }
  g.userData.pulse=t=>{fx.rotation[key==='halo'?'y':'z']=t*.83;fx.children.forEach((o,i)=>{o.scale.setScalar(.83+.4*Math.sin(t*4+i));o.rotation.z=t+i});if(key==='halo')g.position.y=.028*Math.sin(t*3)}
 }
 return g
}
