// Lightweight original painted scenery: texture maps + actual room enclosure.
// No outside image dependencies or recurring canvas draw.
function rng(seed){return()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}}
function canvasTex(T,w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=2;return t}
function grain(g,w,h,seed=10){const r=rng(seed);for(let i=0;i<18000;i++){g.fillStyle=r()<.5?'#fff1df0a':'#1527350a';g.fillRect(r()*w,r()*h,1+r()*2,1)}}
function panels(g,w,h){let grad=g.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#dbe6e9');grad.addColorStop(.55,'#aebfc6');grad.addColorStop(1,'#6d8792');g.fillStyle=grad;g.fillRect(0,0,w,h);
 for(let i=0;i<10;i++){const x=i*w/10;g.fillStyle='#637f8b';g.fillRect(x,0,4,h);g.fillStyle='#eaf3f5';g.fillRect(x+4,0,3,h)}
 g.fillStyle='#4a606b';g.fillRect(0,h*.83,w,h*.17);g.fillStyle='#c6dce1';g.fillRect(0,h*.82,w,4);grain(g,w,h)}
function officeWall(g,w,h){
 g.fillStyle='#c9cfce';g.fillRect(0,0,w,h);grain(g,w,h,57);
 // Fine plaster joints and warm gray baseboard, not the glossy fab wall panels.
 g.fillStyle='#bfc5c4';for(let i=1;i<8;i++)g.fillRect(i*w/8,0,1,h);
 g.fillStyle='#a2a9aa';g.fillRect(0,h*.954,w,h*.046);g.fillStyle='#e0e4e3';g.fillRect(0,h*.952,w,2)
}
function officeCeiling(g,w,h){
 g.fillStyle='#d8d9d3';g.fillRect(0,0,w,h);
 for(let i=0;i<12;i++)for(let j=0;j<6;j++){g.fillStyle=(i+j)%2?'#d9dad5':'#d7d8d3';g.fillRect(i*w/12+1,j*h/6+1,w/12-2,h/6-2)}
 grain(g,w,h,10)
}
function fabMural(g,w,h){
 let grad=g.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#393f4a');grad.addColorStop(.48,'#808f96');grad.addColorStop(1,'#1c2836');g.fillStyle=grad;g.fillRect(0,0,w,h);
 const r=rng(63);let horizon=h*.56;
 for(let i=0;i<9;i++){let x=i*w/9-14,y=h*.18+20*r(),bw=w*.105;
  g.fillStyle='#354c5c';g.fillRect(x,y,bw,h*.7);g.fillStyle='#9aaab2';g.fillRect(x+4,y+4,bw-8,h*.48);
  g.fillStyle='#263c4a';g.fillRect(x+12,y+20,bw-24,h*.3);g.fillStyle='#688e9b';g.fillRect(x+21,y+29,bw-42,h*.21);g.fillStyle='#f0cb70';g.fillRect(x+15,y+6,14,7);
  g.fillStyle='#dbe6e8';g.fillRect(x+7,y+h*.39,bw-14,8);g.fillStyle='#334553';g.fillRect(x+9,y+h*.48,bw-18,4);
 }
 g.strokeStyle='#cfb978';g.lineWidth=2;for(let i=0;i<7;i++){g.beginPath();g.moveTo(w*.5+(i-3)*30,horizon);g.lineTo((i-3)*w*.42+w*.5,h);g.stroke()}
 g.fillStyle='#f7db92';g.fillRect(0,18,w,7);g.fillStyle='#c7d5d9';g.fillRect(0,34,w,3);grain(g,w,h,99)
}
function city(g,w,h){let sky=g.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#9cb8cd');sky.addColorStop(.65,'#e2e8e9');sky.addColorStop(1,'#bbcad2');g.fillStyle=sky;g.fillRect(0,0,w,h);const r=rng(89);
 for(let j=0;j<2;j++)for(let i=0;i<12;i++){let bw=w/12+16,bh=h*(.20+r()*(j?.40:.27)),x=i*w/12+(r()-.5)*22,y=h-bh+j*12;g.fillStyle=j?'#718c9f':'#9eafba';g.fillRect(x,y,bw-5,bh);
 for(let xx=x+7;xx<x+bw-10;xx+=14)for(let yy=y+10;yy<h;yy+=17){g.fillStyle=r()<.17?'#e9ddac':'#dce8ed';g.fillRect(xx,yy,6,8)}}
 g.fillStyle='#eaf2f8aa';g.fillRect(0,h*.08,w,4);grain(g,w,h)}
function floor(g,w,h){g.fillStyle='#b8c5cc';g.fillRect(0,0,w,h);for(let i=0;i<=8;i++)for(let j=0;j<=8;j++){g.fillStyle=(i+j)%2?'#d3dce1':'#ccd8de';g.fillRect(i*w/8+2,j*h/8+2,w/8-3,h/8-3)}grain(g,w,h,22)}
function door(g,w,h){g.fillStyle='#a8c0cb';g.fillRect(0,0,w,h);g.strokeStyle='#7795a2';g.lineWidth=15;g.strokeRect(14,14,w-28,h-28);g.fillStyle='#dce9e9';g.fillRect(w*.16,h*.10,w*.68,h*.28);g.fillStyle='#b1c4ca';g.fillRect(w*.19,h*.12,w*.62,h*.24);g.fillStyle='#253e4c';g.fillRect(w*.11,h*.44,w*.78,h*.12);g.textAlign='center';g.fillStyle='#fff5cb';g.font='bold 28px FabIcons, FabRound, sans-serif';g.fillText('無塵室',w*.5,h*.495);g.font='14px FabIcons, FabRound, sans-serif';g.fillText('FAB ACCESS',w*.5,h*.535);g.fillStyle='#4b6571';g.fillRect(w*.78,h*.58,w*.04,h*.17);grain(g,w,h)}
export function createScenery(T,scene,own,{office=false,enclosed=false}={}){
 const group=new T.Group();group.name=office?'office-studio-set':'fab-printed-set';scene.add(group);
 const tex=(w,h,draw)=>{const t=canvasTex(T,w,h,draw);own.textures.add(t);return t};
 const surface=(map,roughness=.95)=>{const m=new T.MeshStandardMaterial({map,roughness,metalness:0,side:T.DoubleSide});own.materials.add(m);return m};
 const plane=(x,y,z,w,h,ry,rx,m)=>{const geo=new T.PlaneGeometry(w,h);own.geometries.add(geo);const o=new T.Mesh(geo,m);o.position.set(x,y,z);o.rotation.set(rx,ry,0);group.add(o);o.receiveShadow=true;return o};
 const wall=surface(tex(1024,512,office?officeWall:panels)),floorMat=surface(tex(512,512,floor));
 if(!office){
  const backdrop=surface(tex(1536,768,fabMural));plane(0,3.7,-5.1,19,8,0,0,backdrop);
  plane(-8.2,3.7,0,12,8,Math.PI/2,0,wall);plane(8.2,3.7,0,12,8,-Math.PI/2,0,wall);
  plane(0,-.005,0,16.5,12,0,-Math.PI/2,floorMat); // actual station deck appears above
  plane(0,7.5,-.1,18,11,0,Math.PI/2,wall);
 }else{
  // Existing model includes the back window and skyline. Extend its picture with
  // a painted sky and city facade so it never opens onto a plain void.
  const outside=surface(tex(1024,512,city));const skyline=plane(-1.5,4.2,-13.0,88,46,0,0,outside);skyline.name='office-exterior-backdrop';
  // Rear picture covers normal viewpoints; a large wraparound hemisphere catches
  // steep and oblique first-person rays beyond its edges, with no blank void.
  const panoMaterial=new T.MeshBasicMaterial({map:outside.map,side:T.BackSide,depthWrite:false,toneMapped:true});own.materials.add(panoMaterial);
  const panoGeometry=new T.SphereGeometry(62,32,16);own.geometries.add(panoGeometry);
  const pano=new T.Mesh(panoGeometry,panoMaterial);pano.name='office-exterior-panorama';pano.position.set(0,1.4,0);pano.renderOrder=-10;pano.frustumCulled=false;group.add(pano);
  if(enclosed){
   const ceiling=surface(tex(512,256,officeCeiling));
   // Room's four structurally closed sides. Camera remains within these walls.
   plane(-7.21,1.48,0,5.74,2.96,Math.PI/2,0,wall);// Right partition with a walkable opening to the manager room.
   plane(4.31,1.48,-1.785,1.87,2.96,-Math.PI/2,0,wall);plane(4.31,1.48,1.645,2.39,2.96,-Math.PI/2,0,wall);plane(4.31,2.62,-.20,1.30,.65,-Math.PI/2,0,wall);
   plane(7.25,1.48,0,5.74,2.96,-Math.PI/2,0,wall);
   plane(5.78,1.48,2.84,2.94,2.96,Math.PI,0,wall);plane(5.78,1.48,-2.84,2.94,2.96,0,0,wall);
   plane(5.78,2.96,0,2.95,5.74,0,Math.PI/2,ceiling);
   plane(-1.45,1.48,2.84,11.54,2.96,Math.PI,0,wall);
   plane(.85,1.02,2.825,1.23,2.04,Math.PI,0,surface(tex(300,480,door)));
   plane(-1.45,2.96,0,11.54,5.74,0,Math.PI/2,ceiling);
   // North wall's existing window structure remains visible; solid borders close its edges.
   plane(-1.45,.33,-2.86,11.54,.66,0,0,wall);plane(-1.45,2.80,-2.86,11.54,.32,0,0,wall);
   // Four broad translucent-looking luminaires.
   const glow=new T.MeshBasicMaterial({color:0xf8fbff,toneMapped:false,side:T.DoubleSide});own.materials.add(glow);
   for(const x of [-5.3,-1.7,2.5])for(const z of [-1.2,1.2])plane(x,2.943,z,2.45,.27,0,Math.PI/2,glow);
  }else{
   plane(-1.45,-.38,0,17,12,0,-Math.PI/2,floorMat);
   plane(-9.5,2.2,0,12,6,Math.PI/2,0,wall);plane(8,2.2,0,12,6,-Math.PI/2,0,wall);
  }
 }
 const amb=new T.AmbientLight(office?0xe9f2ff:0xbac7cf,office?.17:.23);group.add(amb);
 const fill=new T.DirectionalLight(office?0xe6efff:0xf6dba9,office?.17:.45);fill.position.set(-2,3,2);group.add(fill);
 return group
}
