// GLTF resource ownership is explicit. Scene clones borrow originals from a scope;
// only their newly-created geometry/material/texture resources belong to the scene.
// Capture GLTF-owned objects BEFORE applying shared procedural art textures.
const object = v => v !== null && typeof v === 'object';
const finite = (v, fallback) => Number.isFinite(Number(v)) ? Number(v) : fallback;
const defaultNow = () => globalThis.performance?.now?.() ?? Date.now();

function rootsOf(model){
 if(!model)return [];
 // A GLTF may contain multiple scenes sharing resources; include all of them.
 return Array.from(new Set([model.scene,...(Array.isArray(model.scenes)?model.scenes:[]),...(typeof model.traverse==='function'?[model]:[])].filter(Boolean)));
}

export function captureModelResources(model){
 const geometries=new Set(),materials=new Set(),textures=new Set(),images=new Set();
 function texture(t){
  if(!object(t)||!t.isTexture||textures.has(t))return;
  textures.add(t);
  // GLTFLoader's ImageBitmap images aren't freed by Texture.dispose() alone.
  // Only capture closable source images belonging to this model.
  const src=t.source?.data??t.image;
  for(const im of [].concat(src||[]))if(object(im)&&typeof im.close==='function')images.add(im);
 }
 function uniform(value){
  if(Array.isArray(value)){for(const v of value)uniform(v);}
  else if(value?.isTexture)texture(value);
 }
 function material(m){
  if(!object(m)||materials.has(m))return;
  materials.add(m);
  for(const v of Object.values(m))if(v?.isTexture)texture(v);
  if(m.uniforms)for(const u of Object.values(m.uniforms))uniform(u?.value);
 }
 for(const root of rootsOf(model)){
  if(typeof root.traverse!=='function')continue;
  root.traverse(node=>{
   if(!node)return;
   if(object(node.geometry))geometries.add(node.geometry);
   for(const m of [].concat(node.material||[]))material(m);
   if(node.skeleton?.boneTexture)texture(node.skeleton.boneTexture);
   if(node.isScene){texture(node.background);texture(node.environment);}
  });
 }
 const owned={geometries,materials,textures,images};
 owned.bytes=estimateModelBytes(owned);
 return owned;
}

// Estimated CPU attribute + decoded texture storage, not measured GPU allocation.
export function estimateModelBytes(owned){
 let bytes=0;
 const buffers=new Set(),imgSeen=new Set();
 function attribute(a){
  const v=a?.array||a?.data?.array;
  if(v?.buffer){if(buffers.has(v.buffer))return;buffers.add(v.buffer);bytes+=finite(v.buffer.byteLength,v.byteLength||0);}
 }
 for(const g of owned.geometries||[]){
  attribute(g.index);
  for(const a of Object.values(g.attributes||{}))attribute(a);
  for(const list of Object.values(g.morphAttributes||{}))for(const a of list||[])attribute(a);
 }
 for(const t of owned.textures||[]){
  for(const im of [].concat(t.source?.data??t.image??[])){
   if(!object(im)||imgSeen.has(im))continue;
   imgSeen.add(im);
   if(im.data?.byteLength)bytes+=im.data.byteLength;
   else if(im.width&&im.height)bytes+=Math.ceil(im.width*im.height*4*(t.generateMipmaps===false?1:4/3));
  }
 }
 return bytes;
}

export class ModelScopeClosedError extends Error{
 constructor(){super('Model scope is closed');this.name='ModelScopeClosedError';this.code='MODEL_SCOPE_CLOSED';}
}

class Ownership{
 constructor(){this.refs=new Map();this.disposed=new WeakSet();this.disposeErrors=0;}
 retain(owned){
  for(const kind of ['geometries','materials','textures','images']){
   for(const v of owned[kind]||[]){
    if(!object(v))continue;
    const rec=this.refs.get(v);
    if(rec)rec.refs++;
    else this.refs.set(v,{refs:1,kind});
   }
  }
 }
 release(owned){
  // Close images after releasing their texture GPU allocations.
  for(const kind of ['geometries','materials','textures','images']){
   for(const v of owned[kind]||[]){
    const rec=this.refs.get(v);
    if(!rec)continue;
    if(--rec.refs>0)continue;
    this.refs.delete(v);
    if(this.disposed.has(v))continue;
    this.disposed.add(v);
    try{if(rec.kind==='images')v.close?.();else v.dispose?.();}
    catch{this.disposeErrors++;}
   }
  }
 }
}

// A bounded LRU of *idle* models. Active leases always win over capacity limits.
// Pending loads are coalesced, and cannot publish into a closed scope.
export class ModelCache{
 constructor({load,maxEntries=10,maxIdle=3,maxIdleBytes=12*1024*1024,maxIdleAgeMs=120000,now=defaultNow}={}){
  if(typeof load!=='function')throw new TypeError('ModelCache requires load(id)');
  this.loadAsset=load;this.maxEntries=Math.max(0,Math.floor(finite(maxEntries,10)));
  this.maxIdle=Math.max(0,Math.floor(finite(maxIdle,3)));this.maxIdleBytes=Math.max(0,finite(maxIdleBytes,12*1024*1024));
  this.maxIdleAgeMs=Math.max(0,finite(maxIdleAgeMs,120000));this.now=now;
  this.entries=new Map();this.ownership=new Ownership();this.closed=false;
  this.clock=0;this.hits=0;this.loads=0;this.evictions=0;this.failures=0;
 }
 scope(){return new ModelScope(this);}
 _touch(e){e.used=++this.clock;e.lastUsed=this.now();}
 _new(id){
  const e={id,refs:0,state:'pending',used:0,lastUsed:this.now(),dropWhenReady:false,scene:null,owned:null,bytes:0,ready:null};
  this.entries.set(id,e);this.loads++;
  e.ready=Promise.resolve().then(()=>this.loadAsset(id)).then(value=>{
   const scene=value?.scene??value;
   if(!scene)throw new Error('GLTF did not provide a scene');
   const owned=value?.owned??captureModelResources(value);
   e.scene=scene;e.owned=owned;e.bytes=Math.max(0,finite(owned.bytes,estimateModelBytes(owned)));e.state='ready';
   this.ownership.retain(owned);
   this._touch(e);this.trim();
   return scene;
  }).catch(err=>{
   if(this.entries.get(id)===e)this.entries.delete(id);
   // A failed normalization or registration must not strand already-owned resources.
   if(e.owned){this.ownership.release(e.owned);e.owned=null;}
   e.scene=null;e.state='failed';this.failures++;
   throw err;
  });
  return e;
 }
 acquire(id){
  if(this.closed)throw new ModelScopeClosedError();
  let e=this.entries.get(id);
  if(e)this.hits++;else e=this._new(id);
  // Pin synchronously, before the async loader can resolve and trim.
  e.refs++;e.dropWhenReady=false;this._touch(e);this.trim();
  let released=false;
  const promise=e.ready.then(scene=>{
   if(released)throw new ModelScopeClosedError();
   return scene;
  });
  const release=()=>{
   if(released)return;released=true;
   e.refs=Math.max(0,e.refs-1);this._touch(e);
   this.trim();
  };
  return {id,promise,release};
 }
 _evict(e){
  if(e.refs||e.state!=='ready'||this.entries.get(e.id)!==e)return false;
  this.entries.delete(e.id);if(e.owned)this.ownership.release(e.owned);
  // Entry promises may be held briefly by callers, but the cache owns no further refs.
  e.owned=null;e.scene=null;e.state='evicted';e.ready=null;this.evictions++;
  return true;
 }
 trim(){
  const now=this.now();
  let idle=[...this.entries.values()].filter(e=>!e.refs&&e.state==='ready').sort((a,b)=>a.used-b.used);
  for(const e of idle)if(this.closed||e.dropWhenReady||now-e.lastUsed>=this.maxIdleAgeMs)this._evict(e);
  idle=idle.filter(e=>e.state==='ready');
  let idleBytes=idle.reduce((n,e)=>n+e.bytes,0);
  while(idle.length&&(this.entries.size>this.maxEntries||idle.length>this.maxIdle||idleBytes>this.maxIdleBytes)){
   const e=idle.shift();idleBytes-=e.bytes;this._evict(e);
  }
 }
 clearIdle(){
  for(const e of [...this.entries.values()]){
   if(e.refs)continue;
   if(e.state==='pending')e.dropWhenReady=true;
   else this._evict(e);
  }
 }
 // Close the cache without invalidating models still on-screen. They'll be
 // evicted as their scopes release. A pending idle load also gets evicted.
 dispose(){this.closed=true;this.clearIdle();}
 stats(){
  let active=0,idle=0,pending=0,pins=0,idleBytes=0,activeBytes=0;
  for(const e of this.entries.values()){
   pins+=e.refs;
   if(e.state==='pending')pending++;
   else if(e.refs){active++;activeBytes+=e.bytes;}
   else{idle++;idleBytes+=e.bytes;}
  }
  return {entries:this.entries.size,active,idle,pending,pins,idleBytes,activeBytes,hits:this.hits,loads:this.loads,evictions:this.evictions,failures:this.failures,owned:this.ownership.refs.size,disposeErrors:this.ownership.disposeErrors};
 }
}

export class ModelScope{
 constructor(cache){this.cache=cache;this.leases=new Map();this.closed=false;}
 load(id){
  if(this.closed)return Promise.reject(new ModelScopeClosedError());
  const existing=this.leases.get(id);if(existing)return existing.promise;
  let lease;
  try{lease=this.cache.acquire(id);}catch(err){return Promise.reject(err);}
  const rec={lease,promise:null};
  rec.promise=lease.promise.catch(err=>{
   if(this.leases.get(id)===rec)this.leases.delete(id);
   lease.release();throw err;
  });
  this.leases.set(id,rec);return rec.promise;
 }
 // Caller should remove every clone borrowing this asset before releasing it.
 release(id){const rec=this.leases.get(id);if(!rec)return;this.leases.delete(id);rec.lease.release();}
 close(){if(this.closed)return;this.closed=true;for(const rec of this.leases.values())rec.lease.release();this.leases.clear();}
}

// Convenience loader: capture ownership before any art pass can attach shared textures.
export function loadGLTFModel(loader,url,prepare=()=>{}){
 return new Promise((resolve,reject)=>loader.load(url,gltf=>{
  let owned;
  try{owned=captureModelResources(gltf);prepare(gltf.scene,gltf);resolve({scene:gltf.scene,owned});}
  catch(err){
   // No active cache owns this failed model yet; dispose this newly loaded GLTF.
   if(owned){const temporary=new Ownership();temporary.retain(owned);temporary.release(owned);}
   reject(err);
  }
 },undefined,reject));
}
