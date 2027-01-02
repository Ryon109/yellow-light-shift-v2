// Expand the enclosed office forward/back by 42% while moving furniture clusters
// instead of stretching chairs, desks, mugs, characters or signs.
export const OFFICE_DEPTH=1.42;
export const OFFICE_FURNITURE_GAP=.76;
export const TEA_WALL_SHIFT=.58;
export const officeWallZ=z=>z*OFFICE_DEPTH;
export const officePropZ=z=>z+(z<-.75?-OFFICE_FURNITURE_GAP:OFFICE_FURNITURE_GAP);
export function officeBoxBounds(box){
 const [a,b,c,d]=box;
 const structural=(a===1.24&&b===1.41)||(a===4.20&&b===4.40);
 if(structural)return [a,b,officeWallZ(c),officeWallZ(d)];
 const offset=officePropZ((c+d)/2)-(c+d)/2;return [a,b,c+offset,d+offset];
}
// The legacy GLB batches unrelated objects into the same material mesh as walls.
// These bounds match disconnected components in the original baked coordinates.
export function officeWaterComponent(name,x,y,z){
 return /cutawaybase|windowjamb/.test(name)&&x>=3.38&&x<=3.94&&y>=.074&&y<=1.17&&z>=.33&&z<=.84;
}
export function officeShelfFrame(name,x,y,z){return /windowjamb/.test(name)&&x>=-6.84&&x<=-6.30&&y>=.075&&y<=2.05&&z>=-.70&&z<=.86;}
export function orphanDeskComponent(name,x,y,z){
 const inBox=(x0,x1,y0,y1,z0,z1)=>x>=x0&&x<=x1&&y>=y0&&y<=y1&&z>=z0&&z<=z1;
 if(/windowjamb/.test(name))return inBox(-2.51,-.79,1.46,1.52,-.69,-.57)||inBox(-2.26,-1.94,.82,.86,.17,.39);
 if(/cutawaybase/.test(name))return inBox(-1.39,-1.29,.82,.88,.18,.32);
 return false;
}
export function expandOfficeGeometry(T,room,own){
 room.updateMatrixWorld(true);
 const normal=v=>String(v||'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const structural=/cutawaybase|officefloor|officecarpettile|pantryvinyl|rearwalllower|windowjamb|skybaked|officedistrictexterior|facadewindows|lightdiffuser|pantrypartitionframe|frosteddividerlower|refinementcarpet|officewallstructure/;
 room.traverse(o=>{
  if(!o.isMesh||!o.geometry.attributes.position)return;
  const names=[];for(let p=o;p&&p!==room;p=p.parent)names.push(normal(p.name));const name=names.join(' ');
  const g=o.geometry.clone();own.geometries.add(g);o.geometry=g;
  const a=g.attributes.position,N=a.count,inv=new T.Matrix4().copy(o.matrixWorld).invert(),v=new T.Vector3(),xyz=new Float32Array(N*3);
  let zmin=Infinity,zmax=-Infinity;
  for(let i=0;i<N;i++){v.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);xyz[i*3]=v.x;xyz[i*3+1]=v.y;xyz[i*3+2]=v.z;zmin=Math.min(zmin,v.z);zmax=Math.max(zmax,v.z)}
  const write=(i,z)=>{v.set(xyz[i*3],xyz[i*3+1],z).applyMatrix4(inv);a.setXYZ(i,v.x,v.y,v.z)};
  if(name.includes('officerearfurniture')){for(let i=0;i<N;i++)write(i,xyz[i*3+2]-OFFICE_FURNITURE_GAP)}else if(structural.test(name)||name.includes('walltrim')){
   for(let i=0;i<N;i++){const [x,y,z]=[xyz[i*3],xyz[i*3+1],xyz[i*3+2]];write(i,(officeWaterComponent(name,x,y,z)||officeShelfFrame(name,x,y,z))?officePropZ(z):officeWallZ(z));}
  }else if(name.includes('windowplant')||name.includes('windowsill')||name.includes('wallmounted')){
   const center=(zmin+zmax)/2,delta=officeWallZ(center)-center;
   for(let i=0;i<N;i++)write(i,xyz[i*3+2]+delta);
  }else if(zmax<-.75||zmin>=-.75){
   const delta=zmax<-.75?-OFFICE_FURNITURE_GAP:OFFICE_FURNITURE_GAP;
   for(let i=0;i<N;i++)write(i,xyz[i*3+2]+delta);
  }else{
   // Some baked meshes include a front desk AND a back desk, or the batched pens/binders.
   // Union each disconnected mesh component using indexed triangles and coincident vertices.
   const parent=new Int32Array(N);for(let i=0;i<N;i++)parent[i]=i;
   const find=x=>{while(parent[x]!==x){parent[x]=parent[parent[x]];x=parent[x]}return x};
   const join=(a,b)=>{a=find(a);b=find(b);if(a!==b)parent[b]=a};
   const map=new Map();for(let i=0;i<N;i++){let key=[xyz[i*3],xyz[i*3+1],xyz[i*3+2]].map(x=>Math.round(x*10000)).join(',');if(map.has(key))join(i,map.get(key));else map.set(key,i)}
   if(g.index){for(let i=0;i<g.index.count;i+=3){const a=g.index.getX(i);join(a,g.index.getX(i+1));join(a,g.index.getX(i+2))}}
   else for(let i=0;i<N;i+=3){if(i+2<N){join(i,i+1);join(i,i+2)}}
   const stats=new Map();for(let i=0;i<N;i++){const p=find(i),z=xyz[i*3+2],s=stats.get(p)||[0,0];s[0]+=z;s[1]++;stats.set(p,s)}
   for(let i=0;i<N;i++){const s=stats.get(find(i)),center=s[0]/s[1],delta=officePropZ(center)-center;write(i,xyz[i*3+2]+delta)}
  }
  // The detached cubicle top rail and desk paper/mouse were baked into window/base
  // materials. Filter their isolated triangles rather than moving the orphan props.
  if(/cutawaybase|windowjamb/.test(name)){
   const remove=new Uint8Array(N);let count=0;
   for(let i=0;i<N;i++)if(orphanDeskComponent(name,xyz[i*3],xyz[i*3+1],xyz[i*3+2])){remove[i]=1;count++}
   if(count){const keep=[],length=g.index?.count||N;for(let i=0;i<length;i+=3){const A=g.index?g.index.getX(i):i,B=g.index?g.index.getX(i+1):i+1,C=g.index?g.index.getX(i+2):i+2;if(!(remove[A]&&remove[B]&&remove[C]))keep.push(A,B,C)}g.setIndex(keep);o.userData.orphanTrianglesRemoved=(length-keep.length)/3;}
  }
  a.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();
 });
}
