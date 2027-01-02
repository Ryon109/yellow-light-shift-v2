// Scene-local playful props. No scoring, damage or persistent object state.
// A single held prop and capped effects share original GLB resources.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const detach=o=>{if(o?.parent)o.parent.remove(o)};
export class OfficeProps{
 constructor({T,scene,avatar,bounds,owned,powerSaving=()=>false,onImpact=()=>{}}){
  Object.assign(this,{T,scene,avatar,bounds,owned,powerSaving,onImpact});this.items=[];this.held=null;this.flying=[];this.bursts=[];this.geom=null;this.mats=null;
 }
 register(source,kind,name,en){const box=new this.T.Box3().setFromObject(source);const center=box.getCenter(new this.T.Vector3());if(!Number.isFinite(center.x))return;const r={source,kind,name,en,center,used:false};this.items.push(r);return r}
 nearby(x,z){let best=null,d=1.20;for(const r of this.items){if(r.used||!r.source.visible)continue;const q=Math.hypot(x-r.center.x,z-r.center.z);if(q<d){d=q;best=r}}return best}
 grab(r){if(this.held||!r||r.used)return false;return this.makeHeld(r)}
 buy(template,name){if(this.held)return false;return this.makeHeld({source:template,kind:'drink',name,en:'Xiaoming tea',used:false,transient:true})}
 makeHeld(r){
  const T=this.T,source=r.source;source.updateWorldMatrix(true,true);
  const bb=new T.Box3().setFromObject(source),center=bb.getCenter(new T.Vector3()),size=bb.getSize(new T.Vector3());
  if(!Number.isFinite(center.x)||size.length()<.001)return false;
  const clone=source.clone(true);source.matrixWorld.decompose(clone.position,clone.quaternion,clone.scale);clone.position.sub(center);clone.visible=true;
  const group=new T.Group();group.add(clone);const extent=Math.max(size.x,size.y,size.z,.01),wanted=r.kind==='plant'?.36:r.kind==='drink'?.28:.22;
  this.held={r,group,scale:wanted/extent};r.used=true;source.visible=false;this.pose(false,null,0);return true;
 }
 pose(first,cam,sip=0){
  const h=this.held;if(!h)return;const {T,avatar,scene}=this,arm=avatar.userData.animRefs?.rightArm;const g=h.group;
  if(first&&cam){cam.updateMatrixWorld(true);if(g.parent!==scene)scene.add(g);g.position.set(.26-.10*sip,-.30+.20*sip,-.72+.14*sip).applyMatrix4(cam.matrixWorld);g.quaternion.copy(cam.quaternion);g.rotateX(-.22*sip);g.scale.setScalar(h.scale);g.visible=true;}
  else if(arm){if(g.parent!==arm)arm.add(g);g.position.set(0,-.34,.13);g.rotation.set(-arm.rotation.x-.22*sip,0,0);g.scale.setScalar(h.scale/Math.max(.01,avatar.scale.x));g.visible=true;}
 }
 consume(){if(!this.held||this.held.r.kind==='plant')return null;const h=this.held;detach(h.group);this.held=null;return h.r;}
 putBack(){const h=this.held;if(!h)return false;detach(h.group);if(!h.r.transient){h.r.used=false;h.r.source.visible=true}this.held=null;return true}
 toss({x,z,y,heading,nav}){
  const h=this.held;if(!h||this.flying.length>=3)return false;this.held=null;this.scene.add(h.group);h.group.scale.setScalar(h.scale);h.group.position.set(x,y,z);h.group.rotation.set(0,heading,0);
  // Pick a reachable landing point on the floor; props cannot hit or hurt coworkers.
  let reach=.25;for(let r=.35;r<=2.15;r+=.15){const px=x+Math.sin(heading)*r,pz=z+Math.cos(heading)*r;if(!nav.walkable(px,pz,.08))break;reach=r}
  this.flying.push({h,x,z,y,tx:clamp(x+Math.sin(heading)*reach,this.bounds.left+.12,this.bounds.right-.12),tz:clamp(z+Math.cos(heading)*reach,this.bounds.back+.12,this.bounds.front-.12),t:0});return true
 }
 impact(f){const {T,scene}=this;detach(f.h.group);this.onImpact(f.h.r,f.tx,f.tz);
  if(!this.geom){this.geom=new T.TetrahedronGeometry(.05);this.owned.geometries.add(this.geom);this.mats=[0xc29167,0x718d57,0xe7c7a1].map(color=>{const m=new T.MeshStandardMaterial({color,roughness:.85});this.owned.materials.add(m);return m})}
  const burst=[];for(let i=0,n=this.powerSaving()?4:9;i<n;i++){const m=new T.Mesh(this.geom,this.mats[f.h.r.kind==='plant'?i%2:f.h.r.kind==='drink'?2:0]);m.position.set(f.tx,.12,f.tz);scene.add(m);const a=i*2.399;burst.push({m,vx:Math.cos(a)*(.5+.13*i),vz:Math.sin(a)*(.5+.13*i),vy:.5+.09*i})}
  this.bursts.push({burst,t:0});while(this.bursts.length>3)this.bursts.shift().burst.forEach(p=>detach(p.m));
 }
 update(dt){let dirty=false;for(let i=this.flying.length-1;i>=0;i--){const f=this.flying[i];f.t=Math.min(1,f.t+dt/.58);const p=f.t;f.h.group.position.set(f.x+(f.tx-f.x)*p,.10+(f.y-.10)*(1-p)+Math.sin(Math.PI*p)*.50,f.z+(f.tz-f.z)*p);f.h.group.rotation.x=p*7;f.h.group.rotation.z=p*2;dirty=true;if(p>=1){this.flying.splice(i,1);this.impact(f)}}
  for(let i=this.bursts.length-1;i>=0;i--){const b=this.bursts[i];b.t+=dt;for(const p of b.burst){p.m.position.x+=p.vx*dt;p.m.position.z+=p.vz*dt;p.m.position.y=Math.max(.09,p.m.position.y+p.vy*dt);p.vy-=dt*5;p.m.rotation.x+=dt*5;p.m.scale.setScalar(Math.max(0,1-Math.max(0,b.t-.55)/.35));}dirty=true;if(b.t>=.9){b.burst.forEach(p=>detach(p.m));this.bursts.splice(i,1)}}
  return dirty;
 }
 dispose(){detach(this.held?.group);this.held=null;for(const f of this.flying)detach(f.h.group);for(const b of this.bursts)b.burst.forEach(p=>detach(p.m));this.flying=[];this.bursts=[];this.items=[]}
}
