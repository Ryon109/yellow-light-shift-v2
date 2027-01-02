// Shared low-cost PBR art direction. A static reflection studio, not a live scene reflection.
// One small equirectangular map per app, PMREM filtered by Three per WebGL context.
const studios=new Map();
export function artEnvironment(T,kind='studio'){
 if(studios.has(kind))return studios.get(kind);
 const c=document.createElement('canvas');c.width=256;c.height=128;const g=c.getContext('2d');
 const grad=g.createLinearGradient(0,0,0,128);
 [[0,'#d6dfe1'],[.26,'#a5b8c8'],[.47,'#778b99'],[.60,'#6a6c72'],[1,'#40454b']].forEach(([a,b])=>grad.addColorStop(a,b));
 g.fillStyle=grad;g.fillRect(0,0,256,128);
 // Broad softboxes + two ceiling strips. Deliberately no hard HDR spikes.
 for(const [x,y,w,h,col] of [[30,18,52,44,'#fff3d9'],[145,31,39,48,'#d8eeff'],[95,5,83,8,'#ffffff'],[213,12,29,36,'#e4eff7']]){
  g.fillStyle=col;g.fillRect(x,y,w,h);
 }
 if(kind==='fab'){g.fillStyle='rgba(202,126,23,.45)';g.fillRect(0,0,256,128);}
 const studio=new T.CanvasTexture(c);studio.encoding=T.sRGBEncoding;studio.mapping=T.EquirectangularReflectionMapping;
 studio.name='Fab static reflection '+kind+' 256x128';studios.set(kind,studio);return studio;
}
export function lightArt(T,scene,kind='studio'){scene.environment=artEnvironment(T,kind);}
const profiles={
 cloth:[0,.89,.23],plush:[0,.94,.18],vinyl:[0,.42,.52],gloss:[0,.27,.56],rubber:[0,.79,.25],metal:[.83,.31,.72],
 painted:[.095,.50,.40],wood:[0,.62,.30],paper:[0,.88,.24],glass:[0,.20,.53],floor:[.03,.74,.24],food:[0,.58,.30]
};
export function surface(T,kind='vinyl',extra={}){
 const [metalness,roughness,envMapIntensity]=profiles[kind]||profiles.vinyl;
 const m=new T.MeshStandardMaterial({metalness,roughness,envMapIntensity,...extra});
 m.userData.artProfile=kind;return m;
}
export function applySurface(m,kind,{keepMaps=true}={}){
 if(!m?.isMeshStandardMaterial)return;
 const [metalness,roughness,envMapIntensity]=profiles[kind]||profiles.vinyl;
 if(!keepMaps||!m.metalnessMap)m.metalness=metalness;if(!keepMaps||!m.roughnessMap)m.roughness=roughness;
 m.envMapIntensity=envMapIntensity;m.userData.artProfile=kind;
}
// Reusable tiny procedural bump map. No extra image download, no animation.
const motifs=new Map();
// Shared short-pile height texture, deterministic and tiny. No hair geometry.
export function plushMap(T){
 if(motifs.has('plush'))return motifs.get('plush');
 const c=document.createElement('canvas');c.width=c.height=256;const g=c.getContext('2d');
 g.fillStyle='#888';g.fillRect(0,0,256,256);let seed=237;
 const rnd=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
 for(let i=0;i<23000;i++){
  const x=rnd()*256,y=rnd()*256,angle=(rnd()-.5)*1.9,len=.38+rnd()*1.28;
  g.strokeStyle=rnd()<.5?'rgba(250,248,242,.18)':'rgba(38,31,30,.17)';
  g.lineWidth=.34+rnd()*.44;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.sin(angle)*len,y+Math.cos(angle)*len);g.stroke();
 }
 const t=new T.CanvasTexture(c);t.name='Fine Japanese plush nap 256';t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=2;motifs.set('plush',t);return t;
}
export function plushSurface(T,color,{fabric=false,lowDetail=false,side}={}){
 const m=lowDetail?surface(T,fabric?'cloth':'plush',{color}):new T.MeshPhysicalMaterial({color,metalness:0,roughness:fabric?.88:.94,envMapIntensity:fabric?.23:.18,sheen:new T.Color(color).lerp(new T.Color(0xffffff),.30).multiplyScalar(fabric?.10:.24)});
 m.userData.artProfile=fabric?'cloth':'plush';m.bumpMap=fabric?detailMap(T,'cloth'):plushMap(T);m.bumpScale=fabric?.008:lowDetail?.0035:.0065;if(side!==undefined)m.side=side;return m;
}
export function detailMap(T,kind='vinyl'){
 if(motifs.has(kind))return motifs.get(kind);
 const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');const im=g.createImageData(128,128);let seed=kind==='metal'?12:73;
 const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
 const rows=Array.from({length:128},()=>rand());
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){
  let v=kind==='metal'?117+rows[y]*22+rand()*5:kind==='cloth'?115+5*Math.sin(x*1.57)+5*Math.sin(y*1.57)+rand()*12:119+rand()*15;
  const i=(y*128+x)*4;im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255;
 }
 g.putImageData(im,0,0);const t=new T.CanvasTexture(c);t.name='Fab '+kind+' micro surface';t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=2;motifs.set(kind,t);return t;
}
// Only apply bump to existing UVs or a generated local projection on static figure chunks.
// No vertex/triangle increase, and never replace an authored texture.
function ensureUV(T,g){
 if(g.attributes.uv)return true;const p=g.attributes.position,n=g.attributes.normal;if(!p||!n)return false;
 const uv=new Float32Array(p.count*2);
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.abs(n.getX(i)),b=Math.abs(n.getY(i)),c=Math.abs(n.getZ(i));
  if(b>=a&&b>=c){uv[i*2]=x*2;uv[i*2+1]=z*2}
  else if(a>=c){uv[i*2]=z*2;uv[i*2+1]=y*2}
  else{uv[i*2]=x*2;uv[i*2+1]=y*2}
 }
 g.setAttribute('uv',new T.BufferAttribute(uv,2));return true;
}
export function tuneFigure(T,root,{shelf=false,secretGold=false}={}){
 root.traverse(o=>{if(!o.isMesh)return;for(const m of [].concat(o.material||[])){
  if(!m.isMeshStandardMaterial)continue;
  // Eyes and shiny base trim stay smooth, costume ornaments retain authored metallic values.
  if(m.map||m.normalMap||m.metalnessMap||m.roughnessMap){m.envMapIntensity=.46;continue}
  const gold=m.metalness>.25||(secretGold&&/M_(ffc43b|fff2a0|ffbf48|fff6bc|ffd34f|c79526|ffe797|efbe56)/i.test(m.name));const eye=/M_(382433|2b3252|24445c|292b3c|fffafa|fff9e9|aa5557|4b3840|354454|443238)/i.test(m.name);const hard=/M_(344252|bfc7cf|788693|3d87a9|ffbf48|38d6bd|ff625d|273747|8ea4ad)/i.test(m.name);
  applySurface(m,gold?'metal':eye?'gloss':hard?'vinyl':'plush');
  if(gold)m.metalness=Math.max(.70,m.metalness);
  if(!eye&&!gold&&!hard&&ensureUV(T,o.geometry)){if(!m.bumpMap){m.bumpMap=plushMap(T);m.bumpScale=shelf?.0028:.0065;m.needsUpdate=true;}}
 }});
}
export function tuneBay(T,room){
 const seen=new Set();room.traverse(o=>{if(!o.isMesh)return;for(const m of [].concat(o.material||[])){
  if(!m.isMeshStandardMaterial||seen.has(m))continue;seen.add(m);
  const n=m.name.toLowerCase();
  if(m.map||m.normalMap||m.metalnessMap||m.roughnessMap){m.envMapIntensity=.38;continue}
  if(/alarm_|lcd|ready|warning|stop|indicator|light/.test(n)){m.envMapIntensity=.22;continue}
  const kind=/stainless|^steel/.test(n)?'metal':/glass|sapphire|optic/.test(n)?'glass':/wood/.test(n)?'wood':/floor|foundation/.test(n)?'floor':/polymer|seams|dark/.test(n)?'rubber':'painted';
  applySurface(m,kind);
 }});
}
export function tuneOfficeMaterial(m,n){
 if(!m.isMeshStandardMaterial)return;
 if(m.map||m.normalMap){m.envMapIntensity=.25;return}
 if(/sky|facadewindows|officedistrictexterior|lightdiffuser/.test(n)){m.envMapIntensity=.08;return}
 const code=m.name.toLowerCase();
 const kind=/carpet|officefloor|pantryvinyl/.test(n)?'floor':
 /chair|mousepad|cubiclepartition/.test(n)&&/m_(707e86|6b7886)/.test(code)?'cloth':
 /wood/.test(code)||(/desk|drawer|displayshelf|bookcase/.test(n)&&/m_(c0a58a|bda487|aeb8bf)/.test(code))?'wood':
 /metallight|m_a5afb3/.test(code)||(/windowjamb|waterdispenser|sink|microwave|refrigerator/.test(n)&&/m_(d5e3e7|b3bcc2|a0a9ac|9aaab1)/.test(code))?'metal':
 /computerscreen/.test(n)&&/m_8e999f/.test(code)?'glass':
 /coffee|mug/.test(n)?'gloss':/wall|ceiling/.test(n)?'paper':'painted';
 applySurface(m,kind);
}
