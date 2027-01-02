// Expand the enclosed office forward/back by 42% while moving furniture clusters
// instead of stretching chairs, desks, mugs, characters or signs.
export const OFFICE_DEPTH=1.42;
export const OFFICE_FURNITURE_GAP=.76;
export const officeWallZ=z=>z*OFFICE_DEPTH;
export const officePropZ=z=>z+(z<-.75?-OFFICE_FURNITURE_GAP:OFFICE_FURNITURE_GAP);
export function officeBoxBounds(box){
 const [a,b,c,d]=box;
 const structural=(a===1.24&&b===1.41)||(a===4.20&&b===4.40);
 if(structural)return [a,b,officeWallZ(c),officeWallZ(d)];
 const offset=officePropZ((c+d)/2)-(c+d)/2;return [a,b,c+offset,d+offset];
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
   for(let i=0;i<N;i++)write(i,officeWallZ(xyz[i*3+2]));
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
  a.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();
 });
}
