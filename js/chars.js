import {surface,detailMap,plushSurface} from './art-materials.js';
import {NEW_HEADS} from './new-character-heads.js';
/* =====================================================================
   黃光值班大作戰 v2.0.0 — 8 位立體五官 3D 角色、23 款配件與 360° 換裝轉盤
   ===================================================================== */
import {
  CHARACTERS,
  CHAR_MAP, crewTier,
  SUIT_COLORS,
  ACCESSORIES,
  SLOT_LABELS,
  GAME_RULES
} from './config.js';
import { getSave, persistSave } from './storage.js';
import { audio } from './audio.js';

function makePixelTex(THREE, w, h, drawFn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

function mat(THREE, color, extra = {}) {
  return surface(THREE,'vinyl',{color,...extra});
}

function basicMat(THREE, color, extra = {}) {
  return new THREE.MeshBasicMaterial({ color, ...extra });
}

function renderStars(stars) {
  const s = Math.max(1, Math.min(GAME_RULES.MAX_CHAR_STARS, stars || 1));
  return '★'.repeat(s) + '☆'.repeat(GAME_RULES.MAX_CHAR_STARS - s);
}

/* ==================== 1. 角色 3D 建模（含立體五官與無塵服細節） ==================== */
export function buildCharacter3D({ charId, suitId, equippedAccs = {}, casual = false, lowDetail=false }) {
  const charDef = CHAR_MAP[charId] || CHARACTERS[0];
  const author=charDef.secretUnlock==='author';
  const suitDef = SUIT_COLORS.find(s => s.id === suitId) || SUIT_COLORS[0];
  const THREE = window.THREE;

  // 若為 Canvas 2D 備援環境，回傳輕量中繼物件供 scene.js 繪製
  if (!THREE) {
    return {
      userData: {
        charId: charDef.id,
        suitHex: author&&suitDef.id==='suit_white'?'#ffc64b':suitDef.hex,
        furColor: charDef.furColor,
        modelType: charDef.modelType,
        equippedAccs
      }
    };
  }

  const T=THREE, root=new T.Group(),type=charDef.modelType,custom=NEW_HEADS[author?'awei':charId];
  root.scale.setScalar(.76);
  const human=type==='snorlax_human', rhino=type==='rhino', dino=type==='stegosaurus', bull=type==='bulldog', sunny=type==='golden', tw=type==='dog_tw', patch=type==='snoopy_dog';
  const suit=casual?(author?'#eac578':'#526d85'):(author&&suitDef.id==='suit_white'?'#ffc64b':suitDef.hex),trim=author?'#fff0a3':casual?'#d9e1e8':suitDef.accent,fur=charDef.furColor,ear=charDef.earColor;
  const cream='#fff1d6',ink='#382433',pink='#ff9d99',milk='#fffaf4';
  const senior=type==='veteran',big=type==='dispatcher',fluff=type==='maltese',cat=type==='tabby',shiba=type==='shiba',long=type==='dachshund';
  const person=senior||big;
  const wide=big?1.66:senior?1.04:shiba?1.15:human?1.23:type==='koala_custom'?1.19:rhino||bull||type==='corgi_custom'?1.13:1;
  function group(parent,x,y,z){const o=new T.Group();o.position.set(x,y,z);parent.add(o);return o}
  const headGroup=group(root,0,1.39,0),torsoGroup=group(root,0,.66,0);
  const palette=new Map();
  function cloth(color){
    if(palette.has(color))return palette.get(color);
    if(author&&(color===suit||color===trim||color===fur||color===ear||/^#(?:e2b45f|c49752|f0cc83|e6b760)$/i.test(color))){
      const gold=new T.MeshStandardMaterial({color,roughness:.23,metalness:.78,envMapIntensity:.85,emissive:new T.Color(color).multiplyScalar(.12)});palette.set(color,gold);return gold;
    }
    if(suitDef.honor&&!casual&&(color===suit||color===trim)){
      const gold=new T.MeshStandardMaterial({color,roughness:.21,metalness:.82,envMapIntensity:.85,emissive:new T.Color(color).multiplyScalar(.14)});palette.set(color,gold);return gold;
    }
    const fabric=color===suit||color===trim;
    const m=plushSurface(T,color,{fabric,lowDetail});
    // Mild self-fill preserves readable faces under the deliberately amber fab lighting.
    m.emissive.set(color).multiplyScalar(.045);
    palette.set(color,m);return m;
  }
  const ballGeo=new T.SphereGeometry(1,lowDetail?14:24,lowDetail?10:16),little=new T.SphereGeometry(1,lowDetail?8:12,lowDetail?6:10);
  function ball(parent,col,x,y,z,a,b,c,angle=0,gloss=false){
    const o=new T.Mesh(a>.19||b>.19?ballGeo:little,gloss?surface(T,'gloss',{color:col}):cloth(col));
    o.position.set(x,y,z);o.scale.set(a,b,c);o.rotation.z=angle;parent.add(o);return o;
  }
  // Radial smooth-union of intersecting ellipsoids. The join is an actual
  // continuous mesh, not a ring/shader hiding the seam. Stable small vertex count.
  function softMuzzle(parent,color,rx,ry,rz){
    const g=new T.SphereGeometry(1,lowDetail?16:28,lowDetail?10:18),a=g.attributes.position,norm=g.attributes.normal;
    const sep=.056,k=.028,center=[0,-.114,.505];
    const sdf=(x,y,z,d)=>{const a=Math.hypot((x-d)/rx,y/ry,z/rz);return (a-1)*Math.min(rx,ry,rz)};
    const field=(x,y,z)=>{const a=sdf(x,y,z,sep),b=sdf(x,y,z,-sep),h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25};
    for(let i=0;i<a.count;i++){
      const x=a.getX(i),y=a.getY(i),z=a.getZ(i);let lo=0,hi=.30;
      for(let j=0;j<15;j++){const r=(lo+hi)/2;if(field(x*r,y*r,z*r)<0)lo=r;else hi=r}
      const r=(lo+hi)/2,px=x*r,py=y*r,pz=z*r;
      a.setXYZ(i,center[0]+px,center[1]+py,center[2]+pz);
      const e=.0007,nn=new T.Vector3(field(px+e,py,pz)-field(px-e,py,pz),field(px,py+e,pz)-field(px,py-e,pz),field(px,py,pz+e)-field(px,py,pz-e)).normalize();norm.setXYZ(i,nn.x,nn.y,nn.z)
    }
    g.computeBoundingSphere();const o=new T.Mesh(g,cloth(color));o.name='continuous-rounded-muzzle';parent.add(o);return o;
  }
  function roundedEar(parent,color,x,y,z,height,width,angle){
    // Rounded triangular plush ear, a sealed sculpted lathe with buried root.
    const pts=[[0,-.17],[.60,-.16],[.94,-.10],[1,-.02],[.91,.06],[.68,.20],[.42,.34],[.19,.45],[.065,.49],[0,.50]].map(([r,h])=>new T.Vector2(r*width,h*height));
    const g=new T.LatheGeometry(pts,lowDetail?14:24);g.computeVertexNormals();const o=new T.Mesh(g,cloth(color));o.name='rounded-buried-ear';o.position.set(x,y,z);o.scale.z=.76;o.rotation.z=angle;parent.add(o);return o;
  }
  function thread(parent,color,pts,r=.009){
    const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
    const o=new T.Mesh(new T.TubeGeometry(curve,lowDetail?8:16,r,lowDetail?4:6,false),basicMat(T,color));parent.add(o);return o;
  }
  const h=(...v)=>ball(headGroup,...v),body=(...v)=>ball(torsoGroup,...v);
  body(suit,0,0,0,.354*wide,.412,.302);
  body(trim,0,.266,0,.312*wide,.082,.283);
  thread(torsoGroup,trim,[[0,.26,.231],[0,.08,.301],[0,-.1,.296],[0,-.30,.211]],.012);
  body('#788693',0,.139,.302,.026,.043,.015);
  const badge=new T.Mesh(new T.BoxGeometry(.134,.152,.021),basicMat(T,'#3d87a9'));
  badge.position.set(.145,.04,.282);badge.rotation.z=-.12;torsoGroup.add(badge);
  body(milk,.145,.06,.298,.043,.038,.01);
  thread(torsoGroup,milk,[[.103,.002,.298],[.14,-.002,.298],[.179,-.006,.298]],.007);
  function arm(side){
    const a=group(root,side*.33*wide,.86,0);a.rotation.z=side*.27;
    ball(a,suit,-side*.018,-.107,0,.154,.244,.160);
    ball(a,trim,0,-.27,.018,.13,.053,.134);
    ball(a,milk,0,-.344,.043,.131,.13,.139);
    ball(a,milk,-side*.082,-.333,.126,.056,.068,.061);return a;
  }
  function leg(side){
    const l=group(root,side*.173*wide,.389,0);
    ball(l,suit,0,-.057,0,.155,.224,.165);
    const knee=l.userData.knee=group(l,0,-.18,0);
    ball(knee,trim,0,0,0,.155,.053,.17);
    ball(knee,trim,0,-.157,.056,.16,.052,.205);
    ball(knee,milk,0,-.086,.052,.168,.114,.213);return l;
  }
  const leftArm=arm(-1),rightArm=arm(1),leftLeg=leg(-1),rightLeg=leg(1);
  if(big){
    torsoGroup.scale.set(1,1.23,1.54);torsoGroup.position.y=.705;
    for(const a of [leftArm,rightArm])a.scale.set(1.3,1.12,1.3);
    for(const l of [leftLeg,rightLeg]){l.position.x*=1.5;l.scale.x=1.32}
    headGroup.scale.x=1.13;
  }
  if(type==='koala_custom'){
    torsoGroup.scale.y=1.045;torsoGroup.scale.z=1.13;
    for(const a of [leftArm,rightArm])a.scale.set(1.08,1,1.08);
    headGroup.scale.x=1.025;
  }
  if(long){
    torsoGroup.scale.y=1.18;
    for(const l of [leftLeg,rightLeg]){l.scale.y=.74;l.position.y=.29}
    headGroup.scale.set(.94,.92,1.03)
  }
  // The custom sculpt already has a complete front face; an overlapping
  // generic face shell used to intersect the color patches on the corgi.
  h(casual?fur:suit,0,0,custom?-.095:-.037,.54,.486,custom?.395:.454);
  if(!custom||!casual)h(casual?fur:trim,0,-.022,custom?.035:.137,.501,.424,custom?.302:.330);
  if(custom){
    // Author-supplied Blender head: retain native hood, limb rig and accessory anchors.
    // The material chunks use the same nap shader as the original clothed characters.
    for(const c of custom.chunks){
      const g=new T.BufferGeometry(),pos=new Float32Array(c.verts),uv=new Float32Array(pos.length/3*2);
      for(let i=0,j=0;i<pos.length;i+=3,j+=2){uv[j]=(pos[i]+.85)/1.7;uv[j+1]=(pos[i+1]+.46)/1.25;}
      g.setAttribute('position',new T.BufferAttribute(pos,3));
      g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(c.faces);g.computeVertexNormals();g.computeBoundingSphere();
      const color='#'+c.color;const mesh=new T.Mesh(g,c.kind==='gloss'?surface(T,'gloss',{color}):cloth(color));mesh.position.z=.009;headGroup.add(mesh);
    }
    if(type==='calico_custom'||type==='bluecat_custom'){
      thread(torsoGroup,fur,[[.02,-.14,-.3],[.44,-.18,-.36],[.53,.16,-.39],[.42,.31,-.32]],.075);
      if(type==='calico_custom')thread(torsoGroup,'#c9874d',[[.53,.16,-.39],[.42,.31,-.32]],.073);
    }
    if(type==='corgi_custom'){
      body(cream,.19,-.09,-.34,.17,.14,.17);
      body(fur,.16,-.09,-.4,.13,.12,.13);
      for(const l of [leftLeg,rightLeg]){l.scale.y=.87;l.position.y=.35;}
    }
  }else{
  h(fur,0,-.025,.185,.48,.404,.344);
  // A seam belongs to cleanroom fabric, not a bare head.
  if(!casual)thread(headGroup,trim,[[0,.48,-.12],[0,.336,-.37],[0,0,-.492],[0,-.32,-.38],[0,-.45,-.21]],.007);
  const ring=(c,x,y,z,r,w)=>{
    const m=new T.Mesh(new T.TorusGeometry(r,w,8,36),basicMat(T,c));m.position.set(x,y,z);headGroup.add(m);return m
  };
  if(person){
    for(const d of [-1,1]){
      h(fur,d*.429,-.045,.24,.075,.107,.06);
      if(!casual)for(let j=0;j<3;j++)h(ear,d*(.318+j*.038),.217-j*.065,.357-j*.017,.073,.096,.058,d*.32);
      thread(headGroup,ear,[[d*.12,.098,.52],[d*.18,.132,.502],[d*.257,.119,.462]],.017);
      if(senior){
        ring('#594435',d*.183,-.013,.541,.124,.009);
        thread(headGroup,'#ba826a',[[d*.249,-.106,.487],[d*.269,-.119,.468],[d*.295,-.119,.452]],.007);
      }else h(fur,d*.222,-.155,.411,.166,.124,.084);
    }
    if(senior){
      thread(headGroup,'#594435',[[-.06,0,.544],[0,.021,.554],[.06,0,.544]],.01);
      for(let j=0;j<3;j++)thread(headGroup,ear,[[-.153+j*.042,.31,.388],[-.11+j*.046,.36,.345],[-.043+j*.039,.363,.332]],.008)
    }else{
      if(!casual)for(let i=-3;i<=3;i++)h(ear,i*.089,.282-.006*i*i,.366-i*i*.006,.111,.088,.064,.33);
      h(ear,.38,-.006,.412,.044,.102,.051);
      thread(headGroup,ink,[[.399,0,.442],[.38,-.14,.495],[.22,-.188,.523]],.014);
      h(ink,.211,-.185,.534,.053,.029,.028)
    }
  }
  if(fluff){
    for(let i=0;i<13;i++){const a=i*Math.PI*2/13;h(fur,.398*Math.cos(a),.331*Math.sin(a)-.016,.298,.115,.112,.103)}
    h('#87cecd',0,.331,.419,.053,.05,.047);
    for(const d of [-1,1])h('#4da69f',d*.079,.332,.405,.071,.056,.04,-d*.3);
    body('#62bd82',-.125,.021,.293,.061,.084,.021,-.42)
  }
  if(cat){
    if(!equippedAccs.head){
      h('#e2ae50',0,.345,-.009,.667,.054,.537);
      h('#f4ca78',0,.438,-.045,.407,.146,.363);
      for(let j=0;j<4;j++){const m=ring(j<2?'#2c8583':'#cca458',0,.39+j*.042,-.045,.413-j*j*.012,.022);m.rotation.x=1.57;m.scale.y=.9}
      h('#f9e5ac',.24,.423,.249,.061,.061,.04)
    }
    for(let i=-1;i<=1;i++)h(ear,i*.096,.246+Math.abs(i)*.016,.435,.032,.085,.021,-i*.2);
    thread(torsoGroup,fur,[[.01,-.14,-.3],[.46,-.19,-.38],[.52,.24,-.36],[.377,.171,-.32]],.057)
  }
  if(shiba){
    const curl=new T.Mesh(new T.TorusGeometry(.158,.079,12,26,5.5),cloth(fur));
    curl.position.set(.19,-.04,-.358);torsoGroup.add(curl);
    body(cream,.31,-.133,-.366,.086,.091,.08);
    body('#d0643a',0,.257,.002,.378,.053,.287)
  }
  if(dino){
    for(let i=0;i<4;i++)h(ear,0,.46-i*i*.05,-.015-i*.142,.089,.129,.115);
    body(fur,0,-.215,-.38,.14,.12,.3);
    for(let i=0;i<3;i++)body(ear,0,.1-i*.14,-.31-i*.059,.073,.109,.085);
  }else if(human){
    // Generic sleepy coworker: rounded human ears and a side-swept fringe,
    // no pointed animal ears or recognizable character-color silhouette.
    for(const d of [-1,1]){
      h(fur,d*.443,-.035,.205,.080,.105,.062);
      h('#d49478',d*.466,-.035,.248,.029,.056,.018);
    }
    if(!casual)for(let i=0;i<5;i++){
      const x=-.25+i*.102, y=.264+.025*Math.sin(i*.85);
      h(ear,x,y,.360-.024*Math.abs(i-2),.128,.085,.091,-.28);
    }
  }
  if(casual&&(person||human)){
    // Continuous molded hairstyle: lay a custom scalp surface over the original head,
    // lower at the nape, shorter over the forehead so the eyes/face remain exposed.
    const hairColor=ear,N=lowDetail?20:32,rows=lowDetail?8:12;
    const vertices=[],indices=[],uvs=[],origin=[0,.010,-.037];
    const shells=[[0,0,-.037,.54,.486,.454],[0,-.022,.137,.501,.424,.330],[0,-.025,.185,.48,.404,.344]];
    // Ray about the head center: follow the OUTER union of all three skin shells
    // including the protruding forehead, instead of overlaying a mismatched dome.
    function hairPoint(theta,phi,offset=.010){
      const dir=[Math.sin(theta)*Math.cos(phi),Math.cos(theta),Math.sin(theta)*Math.sin(phi)];let r=0;
      for(const e of shells){
        let A=0,B=0,C=-1;
        for(let k=0;k<3;k++){const q=(origin[k]-e[k])/e[k+3],d=dir[k]/e[k+3];A+=d*d;B+=2*q*d;C+=q*q}
        const D=B*B-4*A*C;if(D>=0)r=Math.max(r,(-B+Math.sqrt(D))/(2*A));
      }
      const bump=.0045*Math.sin(phi*8+theta*3)*Math.sin(theta);
      return new T.Vector3(...dir.map((d,k)=>origin[k]+d*(r+offset+bump)));
    }
    function hairLimit(phi){
      const front=Math.max(0,Math.sin(phi)),back=Math.max(0,-Math.sin(phi));
      const sweep=front*(senior?.035:big?.060:.095)*Math.sin(phi*3+.5);
      const side=Math.pow(Math.abs(Math.cos(phi)),8)*.11;
      return 1.39-.35*front+.36*back+side+sweep;
    }
    for(let j=0;j<=rows;j++)for(let i=0;i<=N;i++){
      const phi=2*Math.PI*i/N,t=j/rows,theta=.001+(hairLimit(phi)-.001)*t;
      const p=hairPoint(theta,phi,.016-.012*Math.pow(t,5));vertices.push(p.x,p.y,p.z);uvs.push(i/N,t);
      if(j<rows&&i<N){const a=j*(N+1)+i,b=a+N+1;indices.push(a,a+1,b,a+1,b+1,b)}
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geo.setIndex(indices);geo.computeVertexNormals();
    const scalpMat=plushSurface(T,new T.Color(hairColor),{lowDetail,side:T.DoubleSide});
    const scalp=new T.Mesh(geo,scalpMat);scalp.name='casual-human-full-hairstyle';headGroup.add(scalp);
    // Fine short-nap direction grooves molded against the same surface.
    const grooveColor='#'+new T.Color(hairColor).multiplyScalar(.81).getHexString();
    const hairVertices=[],hairNormals=[];
    for(let i=0;i<12;i++){
      const front=i>=7,phi=front?.24+(i-7)*.53:Math.PI+.14+i*.45,lim=hairLimit(phi);const points=[];
      for(let j=0;j<6;j++){
        const t=.24+(lim-.31)*j/5,p=phi+(front?.20:.13)*Math.sin(t),edge=hairLimit(p);
        points.push(hairPoint(t,p,.016-.012*Math.pow(Math.min(1,t/edge),5)+.0008));
      }
      const indexed=new T.TubeGeometry(new T.CatmullRomCurve3(points),lowDetail?8:16,.0030,lowDetail?4:6,false),piece=indexed.toNonIndexed();
      hairVertices.push(...piece.attributes.position.array);hairNormals.push(...piece.attributes.normal.array);piece.dispose();indexed.dispose();
    }
    const grooves=new T.BufferGeometry();grooves.setAttribute('position',new T.Float32BufferAttribute(hairVertices,3));grooves.setAttribute('normal',new T.Float32BufferAttribute(hairNormals,3));grooves.computeBoundingSphere();
    const grooveMesh=new T.Mesh(grooves,basicMat(T,grooveColor));grooveMesh.name='casual-human-hair-grooves';headGroup.add(grooveMesh);
    if(senior){
      const points=[.36,.54,.73].map(t=>{const p=hairPoint(t,Math.PI*.64,.017);return [p.x,p.y,p.z]});const part=thread(headGroup,'#918180',points,.004);if(part)part.name='casual-senior-hair-part';
    }
  }
  for(const side of [-1,1]){
    if(shiba||cat){
      const a=cat?.4:.36;
      roundedEar(headGroup,fur,side*a,cat?.277:.348,.176,cat?.40:.43,.161,-side*.36);
      h(cat?'#f7aba2':'#9c4831',side*a,.301,.271,.078,cat?.101:.127,.032,-side*.38);
      if(shiba){
        h(cream,side*.194,.122,.487,.064,.03,.018,side*.39);
        h(cream,side*.211,-.188,.417,.178,.124,.083,side*.42)
      }else for(let i=0;i<2;i++)thread(headGroup,ink,[[side*.219,-.099-i*.036,.528],[side*.354,-.103-i*.053,.465],[side*.503,-.058-i*.088,.39]],.006);
    }else if(fluff){
      for(let i=0;i<4;i++)h(ear,side*(.441+.049*Math.sin(i)),.089-i*.11,.189,.136,.148,.139);
    }else if(long){
      h(ear,side*.428,-.058,.156,.169,.365,.155,side*.183);
      h('#c68857',side*.191,.109,.486,.06,.032,.018);
    }else if(tw||rhino||bull){
      h(ear,side*.344,.300,.045,.143,tw?.255:.167,.127,-side*.47);
      h(pink,side*.363,.338,.134,.075,tw?.151:.088,.037,-side*.47);
    }else if(!person&&!human&&!dino){
      h(ear,side*.443,sunny?-.035:.042,.151,sunny?.179:.157,sunny?.325:.27,.157,side*.26);
      if(sunny)h(ear,side*.524,-.195,.2,.14,.155,.137);
    }
    if(dino)h('#9bd091',side*.315,.189,.275,.047,.042,.028);
    if(patch&&side<0)h('#464152',-.199,.017,.476,.129,.145,.046);
    if(person){
      if(big)thread(headGroup,ink,[[side*.123,.004,.528],[side*.18,.042,.516],[side*.238,.007,.498]],.013);
      else h(ink,side*.18,.002,.507,.031,.041,.02,0,true);
    }else if(human){
      thread(headGroup,ink,[[side*.119,.003,.525],[side*.192,-.021,.509],[side*.24,.003,.49]],.014);
    }else{
      const z=patch&&side<0?.522:.502;
      h(ink,side*.191,.004,z,patch?.061:.047,dino?.031:patch?.075:.057,.031,0,true);
      if(dino){h('#56846a',side*.191,-.047,z-.006,.064,.024,.016);h('#4f9d69',side*.191,.035,z+.004,.053,.022,.025,side*.09);}
      h('#fffafa',side*.191-.012,.023,z+.03,.013,.014,.006,0,true);
      if(tw||bull)h(cream,side*.18,.119,.485,.056,.021,.016,side*.32);
    }
    h(pink,side*.284,-.093,.449,.072,.036,.019,0,true).rotation.y=side*.45;
  }
  if(person){
    h('#dd8966',0,-.068,.539,big?.056:.045,.036,.037);
    thread(headGroup,ink,[[-.091,-.144,.512],[0,big?-.187:-.156,.512],[.091,-.144,.512]],.011)
  }else if(long){
    h('#dfa271',0,-.111,.598,.163,.115,.205);
    h(ink,0,-.08,.778,.087,.052,.051,0,true);
    h('#fc9389',0,-.216,.665,.039,.064,.029)
  }else if(human){
    h('#ee9381',0,-.063,.529,.026,.019,.012);
    h(ink,0,-.136,.52,.034,.042,.014);
  }else if(dino||rhino){
    h(dino?'#c5e8a2':'#bcc4d2',0,-.126,.507,.215,.121,.101);
    for(const side of [-1,1])h(ink,side*.103,-.106,.598,.016,.019,.008);
    if(rhino)h(cream,0,.001,.551,.061,.115,.065);
    thread(headGroup,ink,[[-.062,-.154,.604],[0,-.18,.601],[.062,-.154,.604]]);
  }else{
    softMuzzle(headGroup,cream,bull?.136:.107,bull?.11:.087,.091);
    h(cat?'#aa5557':ink,0,-.071,.6,patch?.081:.057,.04,.035,0,true);
    thread(headGroup,ink,[[-.077,-.131,.596],[-.045,-.148,.596],[0,-.12,.596],[.045,-.148,.596],[.077,-.131,.596]],.009);
    if(sunny||bull||shiba||fluff)h('#ec7c85',0,-.166,.58,.032,.046,.013);
    if(bull)for(const side of [-1,1])h(milk,side*.107,-.179,.567,.023,.034,.02);
  }
  }
  const anchors={
    head:group(headGroup,0,.45,0),face:group(headGroup,0,.003,.548),
    chest:group(torsoGroup,-.14*wide,.059,.287),back:group(torsoGroup,0,0,-.296),
    waist:group(torsoGroup,.308*wide,-.175,.147),hand:group(rightArm,0,-.351,.166)
  };
  if(long)anchors.face.position.z=.692;
  if(custom){anchors.face.position.z=.65;anchors.head.position.y=type==='corgi_custom'?.62:.49;}
  if(big)anchors.chest.scale.z=.67;
  anchors.head.scale.setScalar(1.25);anchors.face.scale.setScalar(1.27);
  // 掛載已裝備配件
  const effects=[];
  if(suitDef.honor&&!casual){
    const spark=new T.Group();spark.userData.cosmeticFX=true;root.add(spark);
    for(let i=0;i<18;i++){const o=new T.Mesh(new T.OctahedronGeometry(.045),new T.MeshBasicMaterial({color:i%2?0xffd34f:0xfff6bc}));spark.add(o);}
    effects.push(t=>{spark.children.forEach((o,i)=>{const a=i*Math.PI/6+t*.8;o.position.set(Math.cos(a)*.65,.25+(i%4)*.4+.12*Math.sin(t*2+i),Math.sin(a)*.48);o.scale.setScalar(.7+.4*Math.sin(t*4+i));o.rotation.y=t;});});
  }
  Object.values(equippedAccs || {}).forEach(accId => {
    if (!accId) return;
    const accDef = ACCESSORIES.find(a => a.id === accId);
    if (!accDef || !anchors[accDef.slot]) return;
    const accMesh = buildAccessoryMesh(THREE, accDef.id);
    if(accMesh?.userData.pulse)effects.push(accMesh.userData.pulse);
    if (accMesh) anchors[accDef.slot].add(accMesh);
  });



  if(author){
    const aura=new T.Group();aura.name='author-glitter';aura.userData.cosmeticFX=true;root.add(aura);
    const halo=new T.Mesh(new T.TorusGeometry(.61,.015,6,32),new T.MeshBasicMaterial({color:0xffd96c,transparent:true,opacity:.72}));halo.rotation.x=Math.PI/2;halo.position.y=.22;aura.add(halo);
    const amount=lowDetail?10:18,g=new T.OctahedronGeometry(.052),m=new T.MeshBasicMaterial({color:0xffffff});
    const sparkle=new T.InstancedMesh(g,m,amount),dummy=new T.Object3D();aura.add(sparkle);
    sparkle.frustumCulled=false;
    for(let i=0;i<amount;i++)sparkle.setColorAt(i,new T.Color([0xffdc68,0xfff8e2,0xf8afff,0xa8f3ff][i%4]));
    const animate=t=>{for(let i=0;i<amount;i++){const a=i*2.399+t*.68,r=.57+(i%3)*.06;dummy.position.set(Math.cos(a)*r,.25+(i%6)*.26+Math.sin(t*2+i)*.09,Math.sin(a)*r);dummy.rotation.set(t*.8+i,t*.7+i,0);dummy.scale.setScalar(.48+.50*Math.pow(.5+.5*Math.sin(t*4+i),2));dummy.updateMatrix();sparkle.setMatrixAt(i,dummy.matrix)}sparkle.instanceMatrix.needsUpdate=true;};
    animate(0);effects.push(animate);
  }
  const equipped=new Set(Object.values(equippedAccs||{})),dreamSet=['acc_dream_moon','acc_dream_ghost','acc_dream_star'].every(i=>equipped.has(i)),nySet=['acc_ny27_hat','acc_ny27_glasses','acc_ny27_badge','acc_ny27_balloons','acc_ny27_ribbon','acc_ny27_popper'].every(i=>equipped.has(i));
  if(!casual&&(dreamSet||nySet)){
    const aura=new T.Group();aura.userData.cosmeticFX=true;root.add(aura);
    const ringColor=dreamSet?0xb2a6ff:0xffd473;
    if(dreamSet){const ring=new T.Mesh(new T.TorusGeometry(.68,.012,6,48),new T.MeshBasicMaterial({color:ringColor,transparent:true,opacity:.75}));ring.rotation.x=Math.PI/2;ring.position.y=.21;aura.add(ring);}
    const motes=new T.Group();aura.add(motes);const g=new T.OctahedronGeometry(nySet?.033:.027);
    for(let i=0;i<16;i++)motes.add(new T.Mesh(g,new T.MeshBasicMaterial({color:nySet?[0xffdb80,0xfbf0c6,0xf9a4ad,0x91e5d9][i%4]:[0xbaa0ff,0x84d2ff,0xe9dcff][i%3]})));
    effects.push(t=>{motes.children.forEach((m,i)=>{let a=i*2.399+t*(nySet?.8:.43),r=.52+(i%4)*.07;m.position.set(Math.cos(a)*r,.25+(i%6)*.22+Math.sin(t*2.1+i)*.12,Math.sin(a)*r);m.rotation.set(t+i,t*.7,0);m.scale.setScalar(.60+.38*Math.sin(t*4+i))})});
  }
  // When building a preview or scene, use the actual player's power-saving setting.
  root.traverse(o=>{if(o.userData?.cosmeticFX)o.visible=!getSave().powerSaving});

  root.userData = {
    charId: charDef.id,
    suitHex: suit,
    authorSparkle:author,
    furColor: charDef.furColor,
    tallHat:equipped.has("acc_ny27_hat"),
    effects,animRefs: { leftLeg, rightLeg, leftArm, rightArm, head: headGroup }
  };

  return root;
}

let pile;
function nap(T){
  if(pile)return pile;
  const c=document.createElement('canvas');c.width=384;c.height=192;
  const ctx=c.getContext('2d');ctx.fillStyle='#999';ctx.fillRect(0,0,384,192);
  let seed=15;const rnd=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  for(let i=0;i<35000;i++){
    ctx.strokeStyle=rnd()<.5?'#ffffff90':'#25140885';
    const x=rnd()*384,y=rnd()*192;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+rnd()*2-1,y+1+rnd()*2);ctx.stroke();
  }
  pile=new T.CanvasTexture(c);return pile;
}
import {buildAccessoryMesh} from './gear.js';
/* ==================== 3. 360° 換裝轉盤控制器 ==================== */
export class WardrobeController {
  constructor({ scene, onChange } = {}) {
    this.scene = scene;
    this.onChange = onChange || (() => {});

    this.modal = document.getElementById('modal-wardrobe');
    this.touchArea = document.getElementById('wardrobe-stage-touch');
    this.charInfoEl = document.getElementById('wardrobe-char-info');
    this.tabsEl = document.getElementById('wardrobe-tabs');
    this.gridEl = document.getElementById('wardrobe-grid');
    this.randomBtn = document.getElementById('btn-wardrobe-random');

    this.activeTab = 'chars';
    this.yaw = 0.35;
    this.dragging = false;
    this.lastX = 0;

    this._bindEvents();
  }

  _bindEvents() {
    this._onTabClick = (e) => {
      const btn = e.target.closest('.tab-btn');
      if (!btn || !btn.dataset.wtab) return;
      this.clearPreview();this.activeTab = btn.dataset.wtab;
      this.tabsEl.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
      audio.playSfx('click');
      this.renderGrid();
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)this.gridEl?.animate?.([{opacity:.35,translate:'4px 0'},{opacity:1,translate:'0 0'}],{duration:160});
    };

    this._onPtrDown = (e) => {
      if (e.target.closest('button')) return;
      this.dragging = true;
      this.lastX = e.clientX;
    };

    this._onPtrMove = (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      this.lastX = e.clientX;
      this.yaw += dx * 0.015;
      if (this.scene) this.scene.setWardrobeYaw(this.yaw);
    };

    this._onPtrUp = () => {
      this.dragging = false;
    };

    this._onRandomClick = () => this.randomizeOutfit();
    if (this.randomBtn) this.randomBtn.addEventListener('click', this._onRandomClick);
    if (this.tabsEl) this.tabsEl.addEventListener('click', this._onTabClick);
    if (this.touchArea) {
      this.touchArea.addEventListener('pointerdown', this._onPtrDown);
      window.addEventListener('pointermove', this._onPtrMove);
      window.addEventListener('pointerup', this._onPtrUp);
      window.addEventListener('pointercancel', this._onPtrUp);
    }
  }

  open() {
    if (!this.modal) return;
    this.modal.classList.remove('hidden');
    this.yaw = 0.35;
    if (this.scene) {
      this.scene.setWardrobeYaw(this.yaw);
      this.scene.setMode('wardrobe');
    }
    this.renderCharBanner();
    this.renderGrid();
  }

  randomizeOutfit() {
    this.clearPreview();
    const s = getSave();
    const suits = SUIT_COLORS.filter(u => s.unlockedSuits.includes(u.id));
    if (suits.length > 0) {
      s.selectedSuit = suits[Math.floor(Math.random() * suits.length)].id;
    }
    const nextAccs = {};
    const slots = Object.keys(SLOT_LABELS);
    slots.forEach(slot => {
      const pool = ACCESSORIES.filter(a => a.slot === slot && s.unlockedAccs.includes(a.id));
      if (pool.length > 0 && Math.random() < 0.85) {
        nextAccs[slot] = pool[Math.floor(Math.random() * pool.length)].id;
      }
    });
    s.equippedAccs = nextAccs;
    persistSave();
    audio.playSfx('item');
    this.refreshSceneCharacter();
    this.renderCharBanner();
    this.renderGrid();
    if (this.charInfoEl) {
      const suitObj = SUIT_COLORS.find(u => u.id === s.selectedSuit) || SUIT_COLORS[0];
      const count = Object.keys(nextAccs).length;
      this.charInfoEl.innerHTML = `<strong>🎲 隨機搭配完成！</strong><br/><span>${suitObj.name} ＋ ${count} 件裝備</span>`;
    }
  }

  clearPreview(){
    if(this.preview){this.preview=false;this.refreshSceneCharacter();this.renderCharBanner()}
  }
  close() {
    this.clearPreview();
    if (!this.modal) return;
    this.modal.classList.add('hidden');
    if (this.scene) this.scene.setMode('home');
  }

  refreshSceneCharacter() {
    const s = getSave();
    const mesh = buildCharacter3D({
      charId: s.selectedChar,
      suitId: s.selectedSuit,
      equippedAccs: s.equippedAccs
    });
    if (this.scene) this.scene.setCharacterMesh(mesh);
    this.onChange();
  }

  renderCharBanner() {
    if (!this.charInfoEl) return;
    const s = getSave();
    const def = CHAR_MAP[s.selectedChar] || CHARACTERS[0];
    const stars = s.unlockedChars[def.id] || 1;
    const skill = def.getSkillStats(stars);
    this.charInfoEl.innerHTML = `
      <strong>${def.name}</strong>（${def.species}）
      <span class="star-text">${renderStars(stars)}</span><br/>
      <span>【${def.skillName}】${skill.text}</span>
    `;
  }

  renderGrid() {
    if (!this.gridEl) return;
    const s = getSave();
    const prev=this.gridEl.dataset.tab;const scroll=this.gridEl.scrollTop;
    if(prev==='accs')this.gearOpenSlots=new Set([...this.gridEl.querySelectorAll('details.gear-category[open]')].map(el=>el.dataset.slot));
    this.gridEl.dataset.tab=this.activeTab;this.gridEl.innerHTML = '';

    if (this.activeTab === 'chars') {
      const sortedChars = CHARACTERS.filter(c=>!c.secretUnlock||s.unlockedChars[c.id]>0).sort((a, b) => {
        const order={EX:-1,UR:0,SR:1,R:2,N:3};return (order[crewTier(a)]??4)-(order[crewTier(b)]??4);
      });
      const tab=document.querySelector('[data-wtab=chars]');if(tab)tab.textContent='角色 ('+sortedChars.length+')';
      sortedChars.forEach(c => {
        const stars = s.unlockedChars[c.id] || 0;
        const unlocked = stars > 0;
        const equipped = s.selectedChar === c.id;
        const skill = c.getSkillStats(stars || 1);
        const badgeHtml = equipped
          ? '<span class="own-pill equip">出勤中</span>'
          : unlocked
            ? '<span class="own-pill owned">已獲得</span>'
            : '<span class="own-pill lock">🔒 未獲得</span>';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `w-item${equipped ? ' equipped' : ''}${unlocked ? '' : ' locked'}`;
        btn.dataset.person = c.id;
        const tier = crewTier(c);
        if (tier) btn.dataset.tier = tier;
        btn.innerHTML = `
          ${badgeHtml}
          <strong>${tier ? `<span class="tierMark">${tier}</span> ` : ''}${c.name}</strong>
          <span class="muted-text">${c.species}</span>
          <span class="star-text">${unlocked ? renderStars(stars) : '點擊預覽 · 池 A 解鎖'}</span>
          <small style="font-size:10px;color:#fde68a;line-height:1.25;">${skill.text}</small>
        `;
        btn.addEventListener('click', () => {
          if (!unlocked) {
            this.preview=true;
            this.scene.setCharacterMesh(buildCharacter3D({charId:c.id,suitId:s.selectedSuit,equippedAccs:s.equippedAccs}));
            this.charInfoEl.textContent='預覽  ·  '+c.name+'　｜　'+c.skillName+'　'+skill.text;
            audio.playVoice(c.voiceType);return;
          }
          this.preview=false;
          s.selectedChar = c.id;
          persistSave();
          audio.playVoice(c.voiceType);
          this.refreshSceneCharacter();
          this.renderCharBanner();
          this.renderGrid();
        });
        this.gridEl.appendChild(btn);
      });
      return;
    }

    if (this.activeTab === 'suits') {
      SUIT_COLORS.forEach(suit => {
        const unlocked = s.unlockedSuits.includes(suit.id);
        const equipped = s.selectedSuit === suit.id;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `w-item${equipped ? ' equipped' : ''}${unlocked ? '' : ' locked'}`;
        btn.innerHTML = `
          <span class="own-pill ${equipped ? 'equip' : unlocked ? 'owned' : 'lock'}">${equipped ? '穿戴中' : unlocked ? '已獲得' : '🔒 未獲得'}</span>
          <span class="suit-swatch" style="background:${suit.hex};border-color:${suit.accent};"></span>
          <strong>${suit.name}</strong>
          <span class="muted-text">${unlocked ? '點擊穿戴' : (suit.honor ? '全成就獎勵' : suit.scoreUnlock?'一般模式最高分 '+(suit.scoreUnlock/10000)+'萬':'池 A 解鎖')}</span>
        `;
        btn.addEventListener('click', () => {
          if (!unlocked) {
            this.preview=true;
            this.scene.setCharacterMesh(buildCharacter3D({charId:s.selectedChar,suitId:suit.id,equippedAccs:s.equippedAccs}));
            this.charInfoEl.textContent='試穿中 · '+suit.name+'｜'+(suit.honor?'全成就獎勵':suit.scoreUnlock?'一般模式最高分 '+(suit.scoreUnlock/10000)+'萬':'池 A 解鎖');
            audio.playSfx('click');return;
          }
          this.clearPreview();s.selectedSuit = suit.id;
          persistSave();
          audio.playSfx('click');
          this.refreshSceneCharacter();
          this.renderGrid();
        });
        this.gridEl.appendChild(btn);
      });
      return;
    }

    // Slot sections: a compact list, with click-to-expand and retained opened categories.
    const groups=new Map();const opened=this.gearOpenSlots??new Set([ACCESSORIES[0]?.slot,...Object.keys(s.equippedAccs||{})]);
    for(const acc of ACCESSORIES){if(!groups.has(acc.slot)){
      const group=document.createElement('details');group.className='gear-category';group.dataset.slot=acc.slot;group.open=opened.has(acc.slot);
      const summary=document.createElement('summary');const items=ACCESSORIES.filter(x=>x.slot===acc.slot);summary.textContent=(SLOT_LABELS[acc.slot]||acc.slot)+'　'+items.filter(x=>s.unlockedAccs.includes(x.id)).length+' / '+items.length;
      const grid=document.createElement('div');grid.className='gear-category-grid';group.append(summary,grid);this.gridEl.append(group);groups.set(acc.slot,grid);
    }}
    ACCESSORIES.forEach(acc => {
      const unlocked = s.unlockedAccs.includes(acc.id);
      const equipped = s.equippedAccs[acc.slot] === acc.id;
      const shortSource = acc.tier === 'EX'
        ? (acc.draw ? '池 B · 2027' : acc.honor ? '值班 50 次' : '夢境傳說')
        : '池 B';
      const hintText = acc.unlockHint || '池 B 解鎖';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `w-item${equipped ? ' equipped' : ''}${unlocked ? '' : ' locked'}`;
      btn.dataset.tier = acc.tier;
      btn.dataset.gear = acc.id;
      btn.innerHTML = `
        <span class="own-pill ${equipped ? 'equip' : unlocked ? 'owned' : 'lock'}">${equipped ? '已裝備' : unlocked ? '已獲得' : '🔒 未獲得'}</span>
        <span class="gear-icon">${acc.icon}</span>
        <strong><small class="tierMark">${acc.tier}</small> ${acc.name}</strong>
        <span class="muted-text">${SLOT_LABELS[acc.slot] || acc.slot}｜${unlocked ? (equipped ? '再點卸下' : '點擊穿戴') : `試戴 · ${shortSource}`}</span>
      `;
      btn.addEventListener('click', () => {
        if (!unlocked) {
          this.preview = true;
          this.scene.setCharacterMesh(buildCharacter3D({
            charId: s.selectedChar,
            suitId: s.selectedSuit,
            equippedAccs: { ...s.equippedAccs, [acc.slot]: acc.id }
          }));
          this.charInfoEl.textContent = `試戴中 · ${acc.tier} ${acc.name}　／　${hintText}`;
          return;
        }
        this.clearPreview();
        if (equipped) {
          delete s.equippedAccs[acc.slot];
        } else {
          s.equippedAccs[acc.slot] = acc.id;
        }
        persistSave();
        audio.playSfx('click');
        this.refreshSceneCharacter();
        this.renderGrid();
      });
      groups.get(acc.slot).appendChild(btn);
    });
    if(prev==='accs')this.gridEl.scrollTop=scroll;
  }

  dispose() {
    if (this.randomBtn) this.randomBtn.removeEventListener('click', this._onRandomClick);
    if (this.tabsEl) this.tabsEl.removeEventListener('click', this._onTabClick);
    if (this.touchArea) this.touchArea.removeEventListener('pointerdown', this._onPtrDown);
    window.removeEventListener('pointermove', this._onPtrMove);
    window.removeEventListener('pointerup', this._onPtrUp);
    window.removeEventListener('pointercancel', this._onPtrUp);
  }
}