import {tuneBay} from './art-materials.js';
import {shower} from './air.js';
import {installNight} from './night.js';
// Left and right machine signals alternate as alarms arrive.
export const markers = [-1.05,1.38,-2.52,2.68,-1.9,1.95].map((x,i)=>({
  x, y:i<2?2.28:i<4?1.79:1.02, z:-1.04
}));

export function loadBay(view,T) {
  if(!T.GLTFLoader || new URLSearchParams(location.search).get('room')==='classic'){view.studioFailed=true;return;}
  // Phone texture LOD: same geometry, same materials and node names, reduced image dimensions.
  // Select once at load; no duplicated 2K/1K texture downloads.
  const mobile=view.powerSaving||window.innerWidth<760||window.matchMedia('(pointer: coarse)').matches;
  const bayPath=mobile?'../assets/bay-mobile.glb':'../assets/bay.glb';
  view.bayQuality=mobile?'mobile-1k':'desktop-2k';
  view.canvas.dataset.bayQuality=view.bayQuality;
  new T.GLTFLoader().load(window.embeddedBay || new URL(bayPath,import.meta.url).href,({scene:room})=>{
    if(view.disposed)return;
    const find=name=>room.getObjectByName(name);
    const machines=['01','02'].map(id=>find('MACHINE_'+id));
    const towers=['01','02'].map(id=>['RED','GREEN','AMBER'].map(c=>find('ALARM_'+id+'_'+c)));
    if(![...machines,...towers.flat()].every(Boolean)){view.studioFailed=true;view.studioNotify?.();return;}
    tuneBay(T,room);
    view.photoMachine=machines[0].clone();
    view.studioNotify?.();
    const pieces=machines.flatMap(m=>m.children);
    room.visible=false;
    view.scene.add(room);
    const oldParts=view.machineParts;
    const originalFog=view.scene.fog;
    const fog=new T.FogExp2(0x382912,0.021);
    const fill=new T.HemisphereLight(0xffefcd,0x967145,.19);
    room.add(fill);
    const c=document.createElement('canvas'); c.width=c.height=128;
    const ctx=c.getContext('2d'),fade=ctx.createRadialGradient(64,64,0,64,64,64);
    fade.addColorStop(0,'rgba(42,23,6,.63)');fade.addColorStop(.6,'rgba(42,23,6,.29)');fade.addColorStop(1,'rgba(42,23,6,0)');
    ctx.fillStyle=fade;ctx.fillRect(0,0,128,128);
    const mat=new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false});
    function shadow(x,z,w,d){
      const o=new T.Mesh(new T.PlaneGeometry(w,d),mat);
      o.rotation.x=-Math.PI/2;o.position.set(x,.021,z);room.add(o);return o;
    }
    const foot=shadow(0,0,1.09,.73);
    for(const [x,z,w,d] of [[-2,-2.72,8.1,4.25],[3.55,-2.72,8.1,4.25],[-3.74,-.48,1.3,.9],[1.87,-.48,1.3,.9],[3.68,.46,2,1.35],[6.08,-.02,2.1,1.6],[-4.25,.85,1.3,1.3],[-5.92,-1.85,3.4,2.8]])shadow(x,z,w,d);
    installNight(view,T,room);shower(view,T);
    view.syncBay=()=>{
      const dreaming=view.mode==='dream';view.night.world.visible=dreaming;const enabled=dreaming||view.mode==='home'||view.mode==='play';
      const display=find('Perforated_floor_technical_display');if(display)display.visible=!dreaming;
      view.booth.visible=view.mode==='wardrobe';
      view.ohtGroup.visible=!view.booth.visible;
      view.claws.forEach(c=>c.visible=dreaming);
      if(view.exploded||view.inBay===enabled)return;
      view.inBay=room.visible=enabled;
      view.classic.forEach(o=>o.visible=false);
      view.ambientLight.intensity=enabled ? .23:.72;
      view.mainDirLight.intensity=enabled ? .70:.9;
      view.fillLight.intensity=enabled ? .20:.75;
      view.machineParts=enabled?pieces:oldParts;
      view.scene.fog=enabled?fog:originalFog;
      view.canvas.dataset.room=enabled?'bay':'air-shower';
    };
    view.updateBay=()=>{
      if(!view.inBay)return;
      foot.position.set(view.charPos.x,.021,view.charPos.z);
      const blink=Math.sin(view.time*12)>0;
      towers.forEach(([red,green,amber],i)=>{
        const alarm=view.activeAlarms.some(a=>a.anchorIndex%2===i);
        red.material.emissive.setHex(alarm&&blink?0xff1400:0);
        red.material.emissiveIntensity=3;
        red.material.color.setHex(alarm&&blink?0xff1600:0x690e09);
        green.material.emissive.setHex(alarm?0:0x10ff67);
        green.material.color.setHex(alarm?0x154824:0x20ed82);
        amber.material.color.setHex(0x885000);
      });
    };
    view.syncBay();
  },e=>{view.bayLoad=e.total?28+60*e.loaded/e.total:45},err=>{view.studioFailed=true;view.studioNotify?.();console.warn('無塵室載入失敗，保留原場景。',err)});
}
