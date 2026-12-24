/* =====================================================================
   黃光值班大作戰 v2.0.0 — 8 位立體五官 3D 角色、23 款配件與 360° 換裝轉盤
   ===================================================================== */
import {
  CHARACTERS,
  CHAR_MAP,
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
  return new THREE.MeshLambertMaterial({ color, ...extra });
}

function basicMat(THREE, color, extra = {}) {
  return new THREE.MeshBasicMaterial({ color, ...extra });
}

function renderStars(stars) {
  const s = Math.max(1, Math.min(GAME_RULES.MAX_CHAR_STARS, stars || 1));
  return '★'.repeat(s) + '☆'.repeat(GAME_RULES.MAX_CHAR_STARS - s);
}

/* ==================== 1. 角色 3D 建模（含立體五官與無塵服細節） ==================== */
export function buildCharacter3D({ charId, suitId, equippedAccs = {} }) {
  const charDef = CHAR_MAP[charId] || CHARACTERS[0];
  const suitDef = SUIT_COLORS.find(s => s.id === suitId) || SUIT_COLORS[0];
  const THREE = window.THREE;

  // 若為 Canvas 2D 備援環境，回傳輕量中繼物件供 scene.js 繪製
  if (!THREE) {
    return {
      userData: {
        charId: charDef.id,
        suitHex: suitDef.hex,
        furColor: charDef.furColor,
        equippedAccs
      }
    };
  }

  const T=THREE, root=new T.Group(),type=charDef.modelType;
  root.scale.setScalar(.76);
  const human=type==='snorlax_human', rhino=type==='rhino', dino=type==='stegosaurus', bull=type==='bulldog', sunny=type==='golden', tw=type==='dog_tw', patch=type==='snoopy_dog';
  const suit=suitDef.hex,trim=suitDef.accent,fur=charDef.furColor,ear=charDef.earColor;
  const cream='#fff1d6',ink='#382433',pink='#ff9d99',milk='#fffaf4';
  const wide=human?1.23:rhino||bull?1.13:1;
  function group(parent,x,y,z){const o=new T.Group();o.position.set(x,y,z);parent.add(o);return o}
  const headGroup=group(root,0,1.39,0),torsoGroup=group(root,0,.66,0);
  const palette=new Map();
  function cloth(color){
    if(palette.has(color))return palette.get(color);
    const m=new T.MeshBasicMaterial({color,map:nap(T)});
    m.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 pileN;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n pileN=normalize(normalMatrix*normal);');
      shader.fragmentShader='varying vec3 pileN;\n'+shader.fragmentShader.replace('#include <map_fragment>', `
        vec3 n=normalize(pileN);
        float shade=dot(n,normalize(vec3(-.38,.65,.66)));
        float rim=pow(1.-abs(n.z),3.);
        float grain=texture2D(map,vUv).r;
        diffuseColor.rgb*=mix(vec3(.62,.59,.66),vec3(1.12,1.08,1.),.5+shade*.5)*(.83+.29*grain);
        diffuseColor.rgb+=rim*.125+max(0.,shade-.87)*.19;
      `);
    };
    palette.set(color,m);return m;
  }
  const ballGeo=new T.SphereGeometry(1,24,16),little=new T.SphereGeometry(1,12,10);
  function ball(parent,col,x,y,z,a,b,c,angle=0,gloss=false){
    const o=new T.Mesh(a>.19||b>.19?ballGeo:little,gloss?basicMat(T,col):cloth(col));
    o.position.set(x,y,z);o.scale.set(a,b,c);o.rotation.z=angle;parent.add(o);return o;
  }
  function thread(parent,color,pts,r=.009){
    const curve=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));
    const o=new T.Mesh(new T.TubeGeometry(curve,16,r,6,false),basicMat(T,color));parent.add(o);return o;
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
    ball(a,suit,0,-.136,0,.137,.222,.153);
    ball(a,trim,0,-.27,.018,.13,.053,.134);
    ball(a,milk,0,-.344,.043,.131,.13,.139);
    ball(a,milk,-side*.082,-.333,.126,.056,.068,.061);return a;
  }
  function leg(side){
    const l=group(root,side*.173*wide,.389,0);
    ball(l,suit,0,-.08,0,.154,.206,.161);
    ball(l,trim,0,-.18,0,.155,.053,.17);
    ball(l,trim,0,-.337,.056,.16,.052,.205);
    ball(l,milk,0,-.266,.052,.168,.114,.213);return l;
  }
  const leftArm=arm(-1),rightArm=arm(1),leftLeg=leg(-1),rightLeg=leg(1);
  h(suit,0,0,-.037,.54,.486,.454);
  h(trim,0,-.022,.145,.501,.424,.336);
  h(fur,0,-.025,.185,.48,.404,.344);
  // Curved hood seam on the reverse.
  thread(headGroup,trim,[[0,.48,-.12],[0,.336,-.37],[0,0,-.492],[0,-.32,-.38],[0,-.45,-.21]],.007);
  if(dino){
    for(let i=0;i<4;i++)h(ear,0,.46-i*i*.05,-.015-i*.142,.089,.129,.115);
    body(fur,0,-.215,-.38,.14,.12,.3);
    for(let i=0;i<3;i++)body(ear,0,.1-i*.14,-.31-i*.059,.073,.109,.085);
  }else if(human){
    for(let i=-2;i<=2;i++)h(ear,i*.117,.274-Math.abs(i)*.021,.366-Math.abs(i)*.026,.106,.093,.075,.37);
  }
  for(const side of [-1,1]){
    if(tw||rhino||bull){
      h(ear,side*.363,.316,.045,.131,tw?.245:.152,.119,-side*.47);
      h(pink,side*.363,.338,.134,.075,tw?.151:.088,.037,-side*.47);
    }else if(!human&&!dino){
      h(ear,side*.481,sunny?-.035:.042,.17,sunny?.166:.143,sunny?.325:.26,.149,side*.26);
      if(sunny)h(ear,side*.524,-.195,.2,.14,.155,.137);
    }
    if(dino)h('#9bd091',side*.315,.189,.275,.047,.042,.028);
    if(patch&&side<0)h('#464152',-.199,.017,.476,.129,.145,.046);
    if(human){
      thread(headGroup,ink,[[side*.119,.003,.525],[side*.192,-.021,.509],[side*.24,.003,.49]],.014);
    }else{
      const z=patch&&side<0?.522:.502;
      h(ink,side*.191,.004,z,patch?.061:.047,patch?.075:.057,.031,0,true);
      h('#fffafa',side*.191-.012,.023,z+.03,.013,.014,.006,0,true);
      if(tw||bull)h(cream,side*.18,.119,.485,.056,.021,.016,side*.32);
    }
    h(pink,side*.284,-.093,.449,.072,.036,.019,0,true).rotation.y=side*.45;
  }
  if(human){
    h('#ee9381',0,-.063,.529,.026,.019,.012);
    h(ink,0,-.136,.52,.034,.042,.014);
  }else if(dino||rhino){
    h(dino?'#c5e8a2':'#bcc4d2',0,-.126,.507,.215,.121,.101);
    for(const side of [-1,1])h(ink,side*.103,-.106,.598,.016,.019,.008);
    if(rhino)h(cream,0,.001,.551,.061,.115,.065);
    thread(headGroup,ink,[[-.062,-.154,.604],[0,-.18,.601],[.062,-.154,.604]]);
  }else{
    for(const side of [-1,1])h(cream,side*.056,-.114,.517,bull?.136:.107,bull?.11:.087,.079);
    h(ink,0,-.071,.6,patch?.081:.057,.04,.035,0,true);
    thread(headGroup,ink,[[-.077,-.131,.596],[-.045,-.148,.596],[0,-.12,.596],[.045,-.148,.596],[.077,-.131,.596]],.009);
    if(sunny||bull)h('#ec7c85',0,-.166,.58,.032,.046,.013);
    if(bull)for(const side of [-1,1])h(milk,side*.107,-.179,.567,.023,.034,.02);
  }
  const anchors={
    head:group(headGroup,0,.45,0),face:group(headGroup,0,.003,.548),
    chest:group(torsoGroup,-.14*wide,.059,.287),back:group(torsoGroup,0,0,-.296),
    waist:group(torsoGroup,.308*wide,-.175,.147),hand:group(rightArm,0,-.351,.166)
  };
  anchors.head.scale.setScalar(1.25);anchors.face.scale.setScalar(1.27);
  // 掛載已裝備配件
  Object.values(equippedAccs || {}).forEach(accId => {
    if (!accId) return;
    const accDef = ACCESSORIES.find(a => a.id === accId);
    if (!accDef || !anchors[accDef.slot]) return;
    const accMesh = buildAccessoryMesh(THREE, accDef.id);
    if (accMesh) anchors[accDef.slot].add(accMesh);
  });



  root.userData = {
    charId: charDef.id,
    suitHex: suitDef.hex,
    furColor: charDef.furColor,
    animRefs: { leftLeg, rightLeg, leftArm, rightArm, head: headGroup }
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
function buildAccessoryMesh(THREE, accId) {
  const g = new THREE.Group();

  switch (accId) {
    // --- 指定必備 3 種 ---
    case 'acc_snorlax_hood': { // 卡比獸風格連帽 (head)
      const teal = mat(THREE, 0x1e5c6b);
      const cream = mat(THREE, 0xfef3c7);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.28, 0.64), teal);
      cap.position.y = -0.02;
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.07, 0.14), cream);
      brim.position.set(0, -0.1, 0.3);
      [-0.26, 0.26].forEach(x => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.24, 4), teal);
        ear.position.set(x, 0.2, 0.06);
        g.add(ear);
      });
      g.add(cap, brim);
      break;
    }

    case 'acc_duty_phone': { // 值班機 (waist)
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.07), mat(THREE, 0x111827));
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.1), basicMat(THREE, 0x38bdf8));
      scr.position.set(0, 0.04, 0.038);
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 5), mat(THREE, 0xfacc15));
      ant.position.set(0.03, 0.19, 0);
      g.add(body, scr, ant);
      break;
    }

    case 'acc_wafer_12': { // 12吋反光晶圓 (hand)
      const waferTex = makePixelTex(THREE, 64, 64, (ctx, w, h) => {
        const gr = ctx.createLinearGradient(0, 0, w, h);
        gr.addColorStop(0, '#38bdf8');
        gr.addColorStop(0.5, '#c084fc');
        gr.addColorStop(1, '#34d399');
        ctx.fillStyle = gr;
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        for (let i = 8; i < w; i += 8) {
          ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
        }
      });
      const disc = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 0.025, 16),
        new THREE.MeshBasicMaterial({ map: waferTex })
      );
      disc.rotation.x = Math.PI * 0.45;
      disc.position.set(0.08, 0, 0.12);
      g.add(disc);
      break;
    }

    // --- 科技業／Fab 配備 20 種 ---
    case 'acc_guaiguai_bag': { // 綠色乖乖背包 (back)
      const ggTex = makePixelTex(THREE, 64, 80, (ctx, w, h) => {
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(6, 10, w - 12, 56);
        ctx.fillStyle = '#14532d';
        ctx.font = 'bold 20px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('乖乖', w / 2, 46);
      });
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.22), new THREE.MeshBasicMaterial({ map: ggTex }));
      pack.position.set(0, 0.04, -0.12);
      g.add(pack);
      break;
    }

    case 'acc_laser_goggle': { // 雷射防護目鏡 (face)
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.1), mat(THREE, 0x1e293b));
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.11, 0.11), basicMat(THREE, 0x22c55e, { transparent: true, opacity: 0.78 }));
      g.position.set(0, 0.04, 0.02);
      g.add(frame, lens);
      break;
    }

    case 'acc_led_headlamp': { // 無塵室 LED 頭燈 (head)
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.62), mat(THREE, 0x334155));
      band.position.y = -0.14;
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.12), mat(THREE, 0xfacc15));
      lamp.position.set(0, -0.12, 0.32);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.04), basicMat(THREE, 0xfef9c3));
      beam.position.set(0, -0.12, 0.39);
      g.add(band, lamp, beam);
      break;
    }

    case 'acc_radio_set': { // 雙天線無線電＋耳麥 (head)
      const arc = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 0.1), mat(THREE, 0x1f2937));
      arc.position.y = 0.06;
      [-0.36, 0.36].forEach(x => {
        const cup = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.16), mat(THREE, 0x0f172a));
        cup.position.set(x, -0.24, 0.02);
        const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.42, 5), mat(THREE, 0xf59e0b));
        ant.position.set(x * 0.75, 0.26, -0.05);
        g.add(cup, ant);
      });
      const mic = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.03), mat(THREE, 0x111827));
      mic.position.set(0.22, -0.34, 0.22);
      g.add(arc, mic);
      break;
    }

    case 'acc_dual_badge': { // 識別證雙卡套 (chest)
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.19, 0.025), basicMat(THREE, 0xfef08a));
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.19, 0.025), basicMat(THREE, 0x38bdf8));
      c2.position.set(0.08, -0.04, 0.02);
      g.add(c1, c2);
      break;
    }

    case 'acc_esd_strap': { // 防靜電捲線手環 (hand)
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.07, 10), mat(THREE, 0x0284c7));
      band.position.set(0, 0.09, -0.08);
      const cord = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 5, 10), mat(THREE, 0xfacc15));
      cord.position.set(0.08, -0.02, -0.06);
      g.add(band, cord);
      break;
    }

    case 'acc_mini_foup': { // 迷你 FOUP 背包 (back)
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.42, 0.34), mat(THREE, 0xe2e8f0));
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.24), basicMat(THREE, 0x38bdf8));
      win.position.set(0, 0, -0.175);
      win.rotation.y = Math.PI;
      const topH = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.08), mat(THREE, 0xfacc15));
      topH.position.y = 0.24;
      g.position.z = -0.16;
      g.add(box, win, topH);
      break;
    }

    case 'acc_reticle_pod': { // 光罩提箱（Pod） (hand)
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.18), mat(THREE, 0x1e293b));
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.2), mat(THREE, 0xf59e0b));
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.04), mat(THREE, 0x94a3b8));
      handle.position.y = 0.17;
      g.position.set(0.05, -0.12, 0.06);
      g.add(pod, trim, handle);
      break;
    }

    case 'acc_loto_lock': { // LOTO 紅鎖掛牌 (chest)
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.06), mat(THREE, 0xdc2626));
      const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.015, 5, 8, Math.PI), mat(THREE, 0xe2e8f0));
      shackle.position.y = 0.07;
      const tag = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.015), basicMat(THREE, 0xfef08a));
      tag.position.set(0.1, -0.05, 0.01);
      g.add(lock, shackle, tag);
      break;
    }

    case 'acc_clean_note': { // 無塵紙筆記本＋筆 (hand)
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.04), basicMat(THREE, 0xe0f2fe));
      const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.26, 6), mat(THREE, 0x2563eb));
      pen.rotation.z = 0.35;
      pen.position.set(0.06, 0.02, 0.04);
      g.position.set(0.06, 0, 0.08);
      g.add(pad, pen);
      break;
    }

    case 'acc_barcode_gun': { // 手持條碼掃描槍 (hand)
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.08), mat(THREE, 0x1f2937));
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.24), mat(THREE, 0xf59e0b));
      head.position.set(0, 0.1, 0.08);
      const laser = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 0.28), basicMat(THREE, 0xef4444));
      laser.position.set(0, 0.1, 0.32);
      g.position.set(0.02, -0.04, 0.08);
      g.add(grip, head, laser);
      break;
    }

    case 'acc_tool_belt': { // 工具腰帶 (waist)
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.16), mat(THREE, 0x78350f));
      const wrench = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.28, 0.04), mat(THREE, 0xcbd5e1));
      wrench.position.set(0.05, 0.1, 0.02);
      g.add(pouch, wrench);
      break;
    }

    case 'acc_earmuffs': { // 抗噪工程耳罩 (head)
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.07, 0.12), mat(THREE, 0x111827));
      band.position.y = 0.06;
      [-0.38, 0.38].forEach(x => {
        const muff = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 8), mat(THREE, 0xeab308));
        muff.rotation.z = Math.PI / 2;
        muff.position.set(x, -0.24, 0.02);
        g.add(muff);
      });
      g.add(band);
      break;
    }

    case 'acc_respirator': { // 防毒半面罩 (face)
      const mask = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.16), mat(THREE, 0x334155));
      mask.position.set(0, -0.14, 0.04);
      [-0.17, 0.17].forEach(x => {
        const filter = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.09, 8), mat(THREE, 0xf472b6));
        filter.rotation.z = Math.PI / 2;
        filter.position.set(x, -0.14, 0.06);
        g.add(filter);
      });
      g.add(mask);
      break;
    }

    case 'acc_talisman': { // 「機台乖乖」黃符 (head)
      const talTex = makePixelTex(THREE, 48, 96, (ctx, w, h) => {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 4;
        ctx.strokeRect(3, 3, w - 6, h - 6);
        ctx.fillStyle = '#dc2626';
        ctx.font = 'bold 18px sans-serif';
        ctx.textAlign = 'center';
        ['機', '台', '乖', '乖'].forEach((ch, idx) => ctx.fillText(ch, w / 2, 24 + idx * 20));
      });
      const paper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.36, 0.02), new THREE.MeshBasicMaterial({ map: talTex }));
      paper.position.set(0, -0.06, 0.33);
      g.add(paper);
      break;
    }

    case 'acc_tumbler': { // 超大容量冰霸杯 (hand)
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.32, 10), mat(THREE, 0x94a3b8));
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.04, 10), mat(THREE, 0x1e293b));
      lid.position.y = 0.17;
      const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.14, 6), mat(THREE, 0xfacc15));
      straw.position.set(0.02, 0.25, 0);
      g.position.set(0.04, 0.02, 0.06);
      g.add(cup, lid, straw);
      break;
    }

    case 'acc_energy_helm': { // 雙罐能量飲頭盔 (head)
      const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.24, 10), mat(THREE, 0xef4444));
      [-0.36, 0.36].forEach(x => {
        const can = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.22, 8), mat(THREE, 0x22c55e));
        can.position.set(x, 0.04, 0);
        g.add(can);
      });
      const tube = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.025, 0.025), basicMat(THREE, 0xfef08a));
      tube.position.set(0, -0.08, 0.32);
      g.add(dome, tube);
      break;
    }

    case 'acc_stool': { // 折疊小板凳 (back)
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.07), mat(THREE, 0x2563eb));
      const leg1 = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.48, 0.05), mat(THREE, 0xcbd5e1));
      leg1.position.set(-0.15, -0.12, -0.04);
      const leg2 = leg1.clone();
      leg2.position.x = 0.15;
      g.position.z = -0.1;
      g.add(seat, leg1, leg2);
      break;
    }

    case 'acc_tablet_arm': { // 無塵平板臂夾 (hand)
      const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.03), mat(THREE, 0x1e293b));
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.16), basicMat(THREE, 0x38bdf8));
      scr.position.z = 0.018;
      g.position.set(0.08, 0.1, 0.06);
      g.rotation.y = 0.5;
      g.add(tablet, scr);
      break;
    }

    case 'acc_multimeter': { // 三用電錶掛件 (waist)
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.08), mat(THREE, 0xfacc15));
      const lcd = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.06), basicMat(THREE, 0x86efac));
      lcd.position.set(0, 0.05, 0.045);
      const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 8), mat(THREE, 0x1e293b));
      dial.rotation.x = Math.PI / 2;
      dial.position.set(0, -0.04, 0.045);
      g.add(body, lcd, dial);
      break;
    }

    default:
      return null;
  }

  return g;
}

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
      this.activeTab = btn.dataset.wtab;
      this.tabsEl.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
      audio.playSfx('click');
      this.renderGrid();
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

  close() {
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
    this.gridEl.innerHTML = '';

    if (this.activeTab === 'chars') {
      CHARACTERS.forEach(c => {
        const stars = s.unlockedChars[c.id] || 0;
        const unlocked = stars > 0;
        const equipped = s.selectedChar === c.id;
        const skill = c.getSkillStats(stars || 1);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `w-item${equipped ? ' equipped' : ''}${unlocked ? '' : ' locked'}`;
        btn.innerHTML = `
          <strong>${c.name}</strong>
          <span class="muted-text">${c.species}</span>
          <span class="star-text">${unlocked ? renderStars(stars) : '🔒 扭蛋解鎖'}</span>
          <small style="font-size:10px;color:#fde68a;line-height:1.25;">${skill.text}</small>
        `;
        btn.addEventListener('click', () => {
          if (!unlocked) {
            audio.playSfx('fail');
            return;
          }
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
          <span class="suit-swatch" style="background:${suit.hex};border-color:${suit.accent};"></span>
          <strong>${suit.name}</strong>
          <span class="muted-text">${unlocked ? (equipped ? '穿戴中' : '純外觀') : '🔒 池A解鎖'}</span>
        `;
        btn.addEventListener('click', () => {
          if (!unlocked) {
            audio.playSfx('fail');
            return;
          }
          s.selectedSuit = suit.id;
          persistSave();
          audio.playSfx('click');
          this.refreshSceneCharacter();
          this.renderGrid();
        });
        this.gridEl.appendChild(btn);
      });
      return;
    }

    // 23 種配件（依部位混搭，再點一次可卸下）
    ACCESSORIES.forEach(acc => {
      const unlocked = s.unlockedAccs.includes(acc.id);
      const equipped = s.equippedAccs[acc.slot] === acc.id;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `w-item${equipped ? ' equipped' : ''}${unlocked ? '' : ' locked'}`;
      btn.innerHTML = `
        <span style="font-size:20px;">${acc.icon}</span>
        <strong>${acc.name}</strong>
        <span class="muted-text">${SLOT_LABELS[acc.slot] || acc.slot}｜${unlocked ? (equipped ? '已裝備' : '點擊穿戴') : '🔒 池B解鎖'}</span>
      `;
      btn.addEventListener('click', () => {
        if (!unlocked) {
          audio.playSfx('fail');
          return;
        }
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
      this.gridEl.appendChild(btn);
    });
  }

  dispose() {
    if (this.tabsEl) this.tabsEl.removeEventListener('click', this._onTabClick);
    if (this.touchArea) this.touchArea.removeEventListener('pointerdown', this._onPtrDown);
    window.removeEventListener('pointermove', this._onPtrMove);
    window.removeEventListener('pointerup', this._onPtrUp);
    window.removeEventListener('pointercancel', this._onPtrUp);
  }
}