import {TEA_WALL_SHIFT} from './office-layout.js';
// Original, deterministic 256px material maps. No network requests and no animation loop.
// Textures are tied to the scene's existing ownership/disposal sets.
export function refineOfficeMaterials(T,room,own,helpers,{explore=false}={}){
 const rng=seed=>()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
 const texture=(kind,seed)=>{
  const c=document.createElement('canvas');c.width=c.height=256;
  const g=c.getContext('2d'),r=rng(seed),gray=v=>'rgb('+v+','+v+','+v+')';
  g.fillStyle=gray(kind==='wood'?240:kind==='woven'?224:kind==='carpet'?216:242);g.fillRect(0,0,256,256);
  // Fine fiber / wood pattern, deliberately low-contrast to preserve original art palette.
  if(kind==='wood'){
   for(let i=0;i<650;i++){let q=220+Math.floor(r()*34);g.strokeStyle=gray(q);g.lineWidth=.45+r()*.85;const y=r()*256;
    g.beginPath();g.moveTo(-5,y);g.bezierCurveTo(70,y+(r()-.5)*4,190,y+(r()-.5)*7,260,y+(r()-.5)*3);g.stroke()}
   for(const y of [0,128]){g.fillStyle='#d5d5d5';g.fillRect(0,y,256,1)}
  }else if(kind==='woven'||kind==='carpet'){
   for(let y=0;y<256;y+=3)for(let x=0;x<256;x+=3){const q=207+Math.floor(r()*38);g.fillStyle=gray(q);g.fillRect(x,y,3,1+r()*2)}
   for(let i=0;i<256;i+=4){g.fillStyle='#eeeeee25';g.fillRect(i,0,1,256)}
   if(kind==='carpet'){g.strokeStyle='#a9a9a950';g.lineWidth=1;g.strokeRect(.5,.5,255,255)}
  }else if(kind==='vinyl'){
   for(let i=0;i<1100;i++){g.fillStyle=gray(229+Math.floor(r()*25));g.fillRect(r()*256,r()*256,1+r()*2,1+r()*2)}
   g.strokeStyle='#b6b6b6';g.lineWidth=2;g.strokeRect(1,1,254,254);
  }else{
   for(let i=0;i<3400;i++){g.fillStyle=gray(229+Math.floor(r()*26));g.fillRect(r()*256,r()*256,1+r(),1+r())}
  }
  const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=2;own.textures.add(t);return t;
 };
 const maps={wood:texture('wood',75),woven:texture('woven',31),carpet:texture('carpet',51),vinyl:texture('vinyl',92),plaster:texture('plaster',11)};
 const normal=n=>String(n||'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const kinds=(n,m)=>{
  if(n.includes('carpet')||n.includes('officefloor'))return ['carpet',.72];
  if(n.includes('pantryvinyl'))return ['vinyl',.48];
  if((n.includes('desk')||n.includes('drawer')||n.includes('displayshelf')||n.includes('bookcase'))&&/M_(c0a58a|bda487|aeb8bf)/i.test(m.name))return ['wood',.70];
  if((n.includes('chair')||n.includes('mousepad'))&&/M_(707e86|6b7886)/i.test(m.name))return ['woven',.24];
  if(n.includes('cubiclepartition'))return ['woven',.38];
  if(n.includes('rearwalllower')||n.includes('frosteddividerlower'))return ['plaster',1.0];
  if(n.includes('kitchencabinet')||n.includes('kitchensink')||n.includes('drawer002'))return /M_(e5e4df)/i.test(m.name)?['plaster',.62]:null;
  if(n.includes('refinementwood'))return ['wood',.65];
  if(n.includes('refinementfabric'))return ['woven',.32];
  if(n.includes('refinementcarpet'))return ['carpet',.72];
  return null;
 };
 room.updateMatrixWorld(true);
 room.traverse(o=>{
  if(!o.isMesh||!o.geometry.attributes.position||!o.geometry.attributes.normal)return;
  const names=[];for(let n=o;n&&n!==room;n=n.parent)names.push(normal(n.name));const name=names.join(' ');
  const materials=Array.isArray(o.material)?o.material:[o.material];
  const mapped=materials.map(m=>m&&!m.map?kinds(name,m):null);
  if(!mapped.some(Boolean))return;
  const g=o.geometry.clone();own.geometries.add(g);o.geometry=g;
  const a=g.attributes.position,n=g.attributes.normal,uv=new Float32Array(a.count*2),v=new T.Vector3(),m= new T.Vector3(),nm=new T.Matrix3().getNormalMatrix(o.matrixWorld);
  const size=mapped.find(Boolean)[1];
  for(let i=0;i<a.count;i++){
   v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);m.fromBufferAttribute(n,i).applyMatrix3(nm);
   const xx=Math.abs(m.x),yy=Math.abs(m.y),zz=Math.abs(m.z);
   if(yy>=xx&&yy>=zz){uv[i*2]=v.x/size;uv[i*2+1]=v.z/size;}
   else if(xx>=zz){uv[i*2]=v.z/size;uv[i*2+1]=v.y/size;}
   else{uv[i*2]=v.x/size;uv[i*2+1]=v.y/size}
  }
  g.setAttribute('uv',new T.BufferAttribute(uv,2));
  for(let i=0;i<materials.length;i++)if(mapped[i]){
   materials[i].map=maps[mapped[i][0]];materials[i].bumpMap=maps[mapped[i][0]];materials[i].bumpScale=mapped[i][0]==='wood'?.012:.009;materials[i].metalness=0;materials[i].roughness=mapped[i][0]==='wood'?.61:.93;materials[i].envMapIntensity=.26;
   materials[i].needsUpdate=true;
  }
 });
 if(!explore)return;
 // Nine shared, batched material meshes for additional fixed desk and pantry details.
 // No colliders are necessary: all are safely placed on existing furniture or wall faces.
 const batches=new Map(),white=helpers.mat(0xe8e0cd,0,.9),blue=helpers.mat(0x738b9a,0,.9),yellow=helpers.mat(0xe4c67a,0,.85),
 dark=helpers.mat(0x47525a,0,.78),mint=helpers.mat(0x8da68e,0,.85),paper=helpers.mat(0xf4efe3,0,.96),
 silver=helpers.mat(0xa2adb0,.12,.68),ceram=helpers.mat(0xbca58c,0,.8);
 function box(m,x,y,z,w,h,d,rx=0,ry=0,rz=0){
  const g=new T.BoxGeometry(w,h,d);g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);
  const q=g.index?g.toNonIndexed():g;if(q!==g)g.dispose();
  const rec=batches.get(m)||{p:[],n:[],uv:[]};
  rec.p.push(...q.attributes.position.array);rec.n.push(...q.attributes.normal.array);rec.uv.push(...q.attributes.uv.array);batches.set(m,rec);q.dispose();
 }
 // Personal objects sit on each desk at its real height. Distinct charts and sticky notes.
 for(const x of [-1.65,-4.55])for(const z of [-1.70,.11]){
  const edge=x+.43;
  box(blue,edge,.848,z+.18,.21,.030,.17,0,.10);
  box(paper,edge,.870,z+.18,.19,.014,.155,0,.10);
  box(yellow,edge-.12,.838,z+.34,.085,.010,.085,0,-.25);
  box(mint,edge-.23,.836,z+.34,.075,.010,.065,0,.12);
  box(dark,x-.40,.844,z+.20,.14,.024,.09,0,.08);
  box(silver,x-.40,.859,z+.20,.10,.005,.065,0,.08);
  // Thin pen, placed on notebook rather than floating.
  box(dark,edge+.035,.883,z+.13,.014,.015,.14,0,.60);
  // One office binder, standing on the far corner (not in a walkable space).
  box(blue,x-.49,.961,z-.15,.062,.25,.18);
  box(white,x-.455,.961,z-.15,.009,.22,.154);
  box(yellow,x-.57,.945,z-.16,.073,.22,.16);
  box(white,x-.535,.945,z-.16,.007,.19,.14);
 }
 // A few stacked mugs, tissues and tea supplies on the existing tea counter.
 for(let i=0;i<3;i++){box(white,-4.44+i*.115,.975,2.44+TEA_WALL_SHIFT,.10,.05,.12);box(mint,-4.44+i*.115,1.01,2.44+TEA_WALL_SHIFT,.085,.025,.11)}
 box(paper,-3.65,.982,2.43+TEA_WALL_SHIFT,.27,.105,.16);box(white,-3.65,1.048,2.43+TEA_WALL_SHIFT,.055,.045,.08,0,.25);
 box(blue,2.03,.879,-2.04,.16,.11,.22);box(white,2.03,.941,-2.04,.12,.014,.17);
 // Subtle metal skirting and sill joints; all attached to the wall plane.
 helpers.block(room,-7.16,.15,0,.035,.13,5.55,silver).name='Office wall structure';helpers.block(room,-1.43,.15,2.79,11.34,.13,.035,silver).name='Office wall structure';
 for(const x of [-5.6,-2.1,1.4])box(white,x,2.73,-2.69,2.9,.12,.09);
 // A tissue box and agenda in the manager's room, on the actual boss desk.
 box(ceram,6.35,.927,-1.53,.27,.11,.20);box(white,6.35,1.001,-1.53,.08,.04,.10);
 box(blue,5.20,.885,-1.52,.28,.027,.21,0,.10);box(paper,5.20,.906,-1.52,.25,.012,.18,0,.10);
 // Merge boxes by material so these ~60 details cost at most eight extra draw calls.
 for(const [m,r] of batches){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(r.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(r.n,3));g.setAttribute('uv',new T.Float32BufferAttribute(r.uv,2));g.computeBoundingSphere();own.geometries.add(g);
 const o=new T.Mesh(g,m);o.name='office-detail-batch';o.receiveShadow=true;o.castShadow=false;room.add(o)}
 return maps;
}
