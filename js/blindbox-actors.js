import {buildCharacter3D} from './chars.js';
const T=window.THREE;
export const ACTOR_DEFS={
 ahuang:{suit:'suit_white',equip:{hand:'acc_coffee'},pose:[-.30,.10,0,0],action:'喝咖啡、嘆氣',en:'Sip coffee and sigh'},
 ayou:{suit:'suit_blue',equip:{hand:'acc_tablet_arm',waist:'acc_duty_phone'},pose:[-.30,-.60,.08,.10],action:'核對平板、焦急救火',en:'Check tablet and firefight'},
 atu:{suit:'suit_white',equip:{hand:'acc_clean_note'},pose:[.22,-.28,-.08,-.13],action:'翻筆記、搔頭',en:'Check notes and scratch head'},
 dakoa:{suit:'suit_white',equip:{waist:'acc_duty_phone'},pose:[-.24,-.82,.09,-.12],action:'指派工作、轉頭看同事',en:'Delegate and look around'},
 ada:{suit:'suit_mint',equip:{hand:'acc_clean_note'},pose:[-.72,-.62,.12,-.07],action:'手忙腳亂、慌張舉手',en:'Panic and raise both hands'},
 alin:{suit:'suit_white',equip:{hand:'acc_tablet_arm'},pose:[.04,-.39,-.05,.10],action:'敲平板、點頭確認',en:'Tap tablet and nod'},
 ahan:{suit:'suit_yellow',equip:{waist:'acc_tool_belt'},pose:[-.70,-.75,0,.04],action:'扛鍋、雙手聳肩',en:'Carry the blame and shrug'},
 snorlax:{suit:'suit_pink',equip:{},pose:[.12,-.07,.13,.10],action:'打瞌睡、突然驚醒',en:'Doze off and wake up'},
 acheng:{suit:'suit_gold_honor',equip:{chest:'acc_gold_honor'},pose:[-.34,-.78,0,-.08],action:'金色工牌閃耀、揮手打卡下班',en:'Gold badge and clock-out wave'}
};
const PARTS=['leftArm','rightArm','leftLeg','rightLeg','head'];
const cache=new Map();
const vinyl=new T.MeshStandardMaterial({vertexColors:true,roughness:.37,metalness:.025});
const rot=(o,x=0,y=0,z=0)=>o.rotation.set(x,y,z);
function mergedGeometry(meshes,pivot){
 const inverse=new T.Matrix4().copy(pivot.matrixWorld).invert(),p=new T.Vector3(),n=new T.Vector3();
 const pos=[],normal=[],colors=[],index=[];
 for(const m of meshes){
  const g=m.geometry,pa=g?.attributes?.position,na=g?.attributes?.normal;if(!pa||!na)continue;
  const tr=new T.Matrix4().multiplyMatrices(inverse,m.matrixWorld),nm=new T.Matrix3().getNormalMatrix(tr);
  const source=Array.isArray(m.material)?m.material[0]:m.material,col=(source?.color||new T.Color(0xffffff)).clone().convertSRGBToLinear();
  const off=pos.length/3;
  for(let i=0;i<pa.count;i++){p.fromBufferAttribute(pa,i).applyMatrix4(tr);n.fromBufferAttribute(na,i).applyMatrix3(nm).normalize();pos.push(p.x,p.y,p.z);normal.push(n.x,n.y,n.z);colors.push(col.r,col.g,col.b)}
  const idx=g.index;if(idx){for(let i=0;i<idx.count;i++)index.push(off+idx.getX(i));}else for(let i=0;i<pa.count;i++)index.push(off+i);
 }
 if(!pos.length)return null;
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(index);g.computeBoundingSphere();return g;
}
function bake(id,lowDetail=false){
 const key=id+(lowDetail?'-lod':'');if(cache.has(key))return cache.get(key);
 const d=ACTOR_DEFS[id],src=buildCharacter3D({charId:id,suitId:d.suit,equippedAccs:d.equip,lowDetail});src.updateMatrixWorld(true);
 const refs=src.userData.animRefs,pivots=new Set(Object.values(refs));
 const all=[];src.traverse(o=>{if(o.isMesh)all.push(o)});
 const partSets={};
 const member=(m,pivot)=>{for(let o=m;o;o=o.parent)if(o===pivot)return true;return false};
 for(const key of PARTS){const q=refs[key],g=mergedGeometry(all.filter(m=>member(m,q)),q);partSets[key]={geo:g,position:q.position.clone(),scale:q.scale.clone(),rotation:q.rotation.clone()}}
 const trunk=mergedGeometry(all.filter(m=>![...pivots].some(q=>member(m,q))),src);
 const rec={trunk,parts:partSets,rootScale:src.scale.clone()};
 cache.set(key,rec);
 // The optimized actor retains only 6 colored geometries (plus base and props).
 const geos=new Set(),mats=new Set();for(const m of all){geos.add(m.geometry);for(const q of Array.isArray(m.material)?m.material:[m.material])if(q)mats.add(q)}
 for(const g of geos)g.dispose();for(const m of mats)m.dispose();
 return rec;
}
const baseGeo=new T.CylinderGeometry(.58,.63,.11,28),topGeo=new T.CylinderGeometry(.55,.58,.035,28);
const baseMat=new T.MeshStandardMaterial({color:0x344252,roughness:.45,metalness:.1}),topMat=new T.MeshStandardMaterial({color:0xbfc7cf,roughness:.36}),goldMat=new T.MeshStandardMaterial({color:0xc79526,roughness:.34,metalness:.3}),goldTop=new T.MeshStandardMaterial({color:0xffe797,roughness:.32,metalness:.15});
const wokGeo=new T.CylinderGeometry(.24,.15,.10,20),wokMat=new T.MeshStandardMaterial({color:0x34353d,roughness:.4,metalness:.25}),handleGeo=new T.BoxGeometry(.30,.04,.06);
function mesh(parent,g,m,x=0,y=0,z=0){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
export function makeAnimatedFigure(id,{base=true,lowDetail=false}={}){
 const rec=bake(id,lowDetail),d=ACTOR_DEFS[id],group=new T.Group(),body=new T.Group(),parts={};group.add(body);body.scale.copy(rec.rootScale);
 if(rec.trunk)mesh(body,rec.trunk,vinyl);
 for(const key of PARTS){const p=rec.parts[key],o=new T.Group();o.name=key;o.position.copy(p.position);o.scale.copy(p.scale);o.rotation.copy(p.rotation);body.add(o);if(p.geo)mesh(o,p.geo,vinyl);parts[key]=o}
 if(base){mesh(group,baseGeo,id==='acheng'?goldMat:baseMat,0,.055,0);mesh(group,topGeo,id==='acheng'?goldTop:topMat,0,.116,0)}
 if(id==='ahan'&&base){for(let j=0;j<2;j++){mesh(group,wokGeo,wokMat,-.4,.24+j*.13,-.18);mesh(group,handleGeo,wokMat,-.58,.27+j*.13,-.18)}}
 const actor={id,group,body,parts,d,base,ground:0,offset:0};animateActor(actor,0,true);
 body.updateMatrixWorld(true);const bb=new T.Box3().setFromObject(body);
 actor.ground=(base?.135:0)-bb.min.y;body.position.y=actor.ground;return actor;
}
const swing=(t,s=1)=>Math.sin(t*s),pulse=(t,period)=>Math.pow(Math.max(0,Math.sin(t*Math.PI*2/period)),2);
export function animateActor(actor,t,still=false){
 const {id,body,parts,d}=actor,{leftArm:L,rightArm:R,leftLeg:LL,rightLeg:RL,head:H}=parts;
 const time=still?0:t+(actor.offset||0),p=pulse(time,5.6),s=swing(time,2.3),f=swing(time,7);
 rot(L,d.pose[0],0,-.27);rot(R,d.pose[1],0,.27);rot(H,0,d.pose[3],d.pose[2]);rot(LL);rot(RL);rot(body);
 let bob=0;
 switch(id){
 case 'ahuang':R.rotation.x=-.25-1.65*p;R.rotation.z=.27-.32*p;H.rotation.x=.13*p-.07*s;H.rotation.z=.08*s;L.rotation.x=-.18+.09*s;bob=.016*s;break;
 case 'ayou':R.rotation.x=-.58-.28*p;L.rotation.x=-.48+.25*f;L.rotation.z=-.48;H.rotation.y=.26*s;H.rotation.x=.10*p;bob=.027*Math.abs(f);break;
 case 'atu':L.rotation.x=-.15-1.5*p;L.rotation.z=-.30+.45*p;H.rotation.z=-.13*p+.08*s;R.rotation.x=-.32-.19*s;break;
 case 'dakoa':R.rotation.x=-.85-.42*p;R.rotation.z=.52+.30*s;L.rotation.x=-.21;H.rotation.y=.42*s;H.rotation.x=.08*Math.sin(time*3);break;
 case 'ada':L.rotation.x=-.75-.45*f;R.rotation.x=-.85+.5*f;L.rotation.z=-.57-.22*s;R.rotation.z=.58+.22*s;H.rotation.y=.14*f;H.rotation.z=.13*s;bob=.045*Math.abs(f);break;
 case 'alin':L.rotation.x=-.19-.32*Math.abs(f);L.rotation.z=-.35;R.rotation.x=-.64+.07*s;H.rotation.x=.15*p;H.rotation.y=.12*s;break;
 case 'ahan':L.rotation.x=-.71-.38*p;R.rotation.x=-.75-.38*p;L.rotation.z=-.52-.17*p;R.rotation.z=.52+.17*p;H.rotation.z=.13*s;bob=.014*s;break;
 case 'snorlax':LL.rotation.x=-.42;RL.rotation.x=-.42;L.rotation.x=.17;R.rotation.x=.21;H.rotation.x=.18+.27*p-.17*Math.pow(Math.max(0,Math.cos(time*1.15)),16);H.rotation.z=.16*s;body.rotation.x=.055*p;bob=-.018*p;break;
 case 'acheng':R.rotation.x=-1.32-.65*p;R.rotation.z=.5+.32*f;L.rotation.x=-.27+.13*s;H.rotation.y=.15*s;H.rotation.z=.07*s;bob=.035*Math.abs(s);break;
 }
 body.position.y=actor.ground+(still?0:bob);
}
