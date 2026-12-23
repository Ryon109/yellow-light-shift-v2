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
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace || tex.colorSpace;
  return tex;
}

function mat(THREE, color, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.02, ...extra });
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

  const root = new THREE.Group();
  const isChubby = charDef.modelType === 'snorlax_human';
  const isStout = charDef.modelType === 'rhino' || charDef.modelType === 'bulldog';
  const bodyScaleX = isChubby ? 1.32 : isStout ? 1.14 : 1.0;
  const bodyScaleZ = isChubby ? 1.28 : isStout ? 1.1 : 1.0;

  const suitM = mat(THREE, suitDef.hex);
  const trimM = mat(THREE, suitDef.accent);
  const gloveM = mat(THREE, 0xe2e8f0);
  const bootM = mat(THREE, 0xf8fafc);
  const soleM = mat(THREE, 0x1e293b);
  const darkM = mat(THREE, 0x1f2937);

  // ---------- 軀幹（全包式無塵服 + 縫線拉鍊 + 領口 + 胸前識別證 + 腰掛對講機） ----------
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.86;

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.5, 28, 20), suitM);
  torso.scale.set(0.68 * bodyScaleX, 0.82, 0.48 * bodyScaleZ);
  torsoGroup.add(torso);
  // Rounded shoulder caps soften the old low-poly block silhouette.
  [-1, 1].forEach(side => {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 16), suitM);
    shoulder.position.set(side * 0.28 * bodyScaleX, 0.28, 0);
    shoulder.scale.set(1.12, 0.92, 1.0); torsoGroup.add(shoulder);
  });

  // 無塵服中央縫線與拉鍊條
  const zipper = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.72, 0.03), trimM);
  zipper.position.set(0, 0, 0.21 * bodyScaleZ + 0.005);
  torsoGroup.add(zipper);

  // 立體無塵服領口
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24 * bodyScaleX, 0.28 * bodyScaleX, 0.12, 8), trimM);
  collar.position.set(0, 0.4, 0);
  torsoGroup.add(collar);

  // 肩部無塵服縫線滾邊
  [-1, 1].forEach(side => {
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.43 * bodyScaleZ), trimM);
    seam.position.set(side * 0.28 * bodyScaleX, 0.36, 0);
    torsoGroup.add(seam);
  });

  // 胸前識別證與掛繩
  const lanyard = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.02), basicMat(THREE, 0x2563eb));
  lanyard.position.set(0.15 * bodyScaleX, 0.24, 0.215 * bodyScaleZ);
  const badgeCard = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.19, 0.025), basicMat(THREE, 0xfef9c3));
  badgeCard.position.set(0.15 * bodyScaleX, 0.1, 0.22 * bodyScaleZ);
  const badgePhoto = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.01), basicMat(THREE, 0x38bdf8));
  badgePhoto.position.set(0.15 * bodyScaleX, 0.12, 0.236 * bodyScaleZ);
  torsoGroup.add(lanyard, badgeCard, badgePhoto);

  // 腰帶與腰掛對講機
  const waistBelt = new THREE.Mesh(new THREE.BoxGeometry(0.67 * bodyScaleX, 0.08, 0.45 * bodyScaleZ), darkM);
  waistBelt.position.set(0, -0.26, 0);
  const walkie = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.2, 0.09), darkM);
  walkie.position.set(-0.36 * bodyScaleX, -0.24, 0.06);
  const walkieAnt = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 5), darkM);
  walkieAnt.position.set(-0.36 * bodyScaleX, -0.05, 0.06);
  const walkieLed = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.02), basicMat(THREE, 0x22c55e));
  walkieLed.position.set(-0.36 * bodyScaleX, -0.18, 0.11);
  torsoGroup.add(waistBelt, walkie, walkieAnt, walkieLed);

  // 榮哥劍龍專屬背鰭與尾巴露出無塵服
  if (charDef.modelType === 'stegosaurus') {
    const plateM = mat(THREE, charDef.earColor);
    [0.18, -0.02, -0.22].forEach((py, i) => {
      const plate = new THREE.Mesh(new THREE.OctahedronGeometry(0.11 - i * 0.01, 0), plateM);
      plate.scale.set(0.4, 1.1, 1.1);
      plate.position.set(0, py, -0.24 * bodyScaleZ);
      torsoGroup.add(plate);
    });
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 6), mat(THREE, charDef.furColor));
    tail.rotation.x = -Math.PI * 0.62;
    tail.position.set(0, -0.28, -0.4);
    torsoGroup.add(tail);
  }

  // ---------- 左右手臂（含防靜電手套） ----------
  const makeArm = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * (0.42 * bodyScaleX), 1.16, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.5, 0.18), suitM);
    sleeve.position.y = -0.22;
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.06, 0.19), trimM);
    cuff.position.y = -0.46;
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), gloveM);
    glove.position.y = -0.55;
    pivot.add(sleeve, cuff, glove);
    return pivot;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // ---------- 左右腿（含高筒無塵長靴與 ESD 鞋底） ----------
  const makeLeg = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * (0.17 * bodyScaleX), 0.52, 0);
    const pant = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.24), suitM);
    pant.position.y = -0.14;
    const bootShaft = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.26), bootM);
    bootShaft.position.y = -0.36;
    const bootTop = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.05, 0.27), trimM);
    bootTop.position.y = -0.25;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.07, 0.34), soleM);
    sole.position.set(0, -0.49, 0.04);
    pivot.add(pant, bootShaft, bootTop, sole);
    return pivot;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // ---------- 頭部（無塵服頭套 + 各物種立體五官與眼鼻高光） ----------
  const headGroup = buildCharacterHead(THREE, charDef, suitM, trimM);
  headGroup.position.set(0, 1.54, 0);

  // ---------- 配件掛載錨點 ----------
  const anchors = {
    head: new THREE.Group(),
    face: new THREE.Group(),
    chest: new THREE.Group(),
    back: new THREE.Group(),
    waist: new THREE.Group(),
    hand: new THREE.Group()
  };

  anchors.head.position.set(0, 0.32, 0);
  anchors.face.position.set(0, 0.04, 0.31);
  headGroup.add(anchors.head, anchors.face);

  anchors.chest.position.set(-0.14 * bodyScaleX, 0.14, 0.23 * bodyScaleZ);
  anchors.back.position.set(0, 0.06, -0.24 * bodyScaleZ);
  anchors.waist.position.set(0.36 * bodyScaleX, -0.24, 0.08);
  torsoGroup.add(anchors.chest, anchors.back, anchors.waist);

  anchors.hand.position.set(0, -0.58, 0.12);
  rightArm.add(anchors.hand);

  // 掛載已裝備配件
  Object.values(equippedAccs || {}).forEach(accId => {
    if (!accId) return;
    const accDef = ACCESSORIES.find(a => a.id === accId);
    if (!accDef || !anchors[accDef.slot]) return;
    const accMesh = buildAccessoryMesh(THREE, accDef.id);
    if (accMesh) anchors[accDef.slot].add(accMesh);
  });

  root.add(torsoGroup, leftArm, rightArm, leftLeg, rightLeg, headGroup);

  root.userData = {
    charId: charDef.id,
    suitHex: suitDef.hex,
    furColor: charDef.furColor,
    animRefs: { leftLeg, rightLeg, leftArm, rightArm, head: headGroup }
  };

  return root;
}

function buildCharacterHead(THREE, charDef, suitM, trimM) {
  const g = new THREE.Group();
  const furM = mat(THREE, charDef.furColor);
  const earM = mat(THREE, charDef.earColor);
  const eyeM = basicMat(THREE, 0x111827);
  const shineM = basicMat(THREE, 0xffffff);
  const noseM = mat(THREE, 0x1e1b18);

  // 全包式無塵頭套外殼（正面露出可愛臉蛋）
  const hoodBack = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.62, 0.56), suitM);
  hoodBack.position.set(0, 0.02, -0.05);
  const hoodRim = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.64, 0.06), trimM);
  hoodRim.position.set(0, 0.02, 0.21);
  g.add(hoodBack, hoodRim);

  // 內層立體臉部
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.5, 28, 22), furM);
  face.scale.set(0.56, 0.51, 0.30);
  face.position.set(0, 0.0, 0.18);
  g.add(face);

  // 眼睛與立體高光（依角色風格客製）
  const isSleepy = charDef.modelType === 'snorlax_human';
  const isBigEye = charDef.modelType === 'snoopy_dog';
  const eyeSize = isBigEye ? 0.1 : 0.072;

  [-0.14, 0.14].forEach(ex => {
    if (isSleepy) {
      // 這是卡比獸? 經典愛睏瞇瞇眼 + 微小高光
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.028, 0.03), eyeM);
      slit.position.set(ex, 0.07, 0.305);
      const gl = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.015, 0.01), shineM);
      gl.position.set(ex + 0.03, 0.08, 0.322);
      g.add(slit, gl);
    } else {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(eyeSize, eyeSize * 1.12, 0.04), eyeM);
      eye.position.set(ex, 0.08, 0.3);
      const shine = new THREE.Mesh(new THREE.BoxGeometry(eyeSize * 0.38, eyeSize * 0.38, 0.02), shineM);
      shine.position.set(ex + eyeSize * 0.2, 0.105, 0.322);
      g.add(eye, shine);
    }
  });

  // Soft cheek tufts and tiny fabric seam accents add a crafted, plush-toy finish.
  [-1, 1].forEach(side => {
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), furM);
    tuft.scale.set(1.25, 0.58, 0.72);
    tuft.position.set(side * 0.245, -0.105, 0.285);
    g.add(tuft);
  });
  // 各物種特徵（吻部、耳朵、角、背鰭、鼻頭高光）
  switch (charDef.modelType) {
    case 'dog_basic': // 菜鳥犬
    case 'dog_tw': {  // 阿黃（台灣土狗）
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.22), mat(THREE, 0xf3d5b5));
      snout.position.set(0, -0.07, 0.35);
      const nose = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.07), noseM);
      nose.position.set(0, -0.02, 0.46);
      const noseGl = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.02, 0.015), shineM);
      noseGl.position.set(0.02, 0.005, 0.5);
      g.add(snout, nose, noseGl);

      // 立耳（阿黃偏高挺立耳、菜鳥犬稍圓萌）
      const earH = charDef.modelType === 'dog_tw' ? 0.34 : 0.24;
      [-0.22, 0.22].forEach(side => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, earH, 4), earM);
        ear.position.set(side, 0.42, 0.04);
        ear.rotation.z = side > 0 ? -0.22 : 0.22;
        g.add(ear);
      });
      break;
    }

    case 'golden': { // 阿祐（黃金獵犬）
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.16, 0.24), mat(THREE, 0xf7dca0));
      snout.position.set(0, -0.07, 0.36);
      const nose = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.07), noseM);
      nose.position.set(0, -0.02, 0.48);
      const noseGl = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.02, 0.015), shineM);
      noseGl.position.set(0.02, 0.005, 0.52);
      g.add(snout, nose, noseGl);

      // 垂墜毛絨長耳
      [-0.36, 0.36].forEach(side => {
        const ear = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.38, 0.2), earM);
        ear.position.set(side, 0.02, 0.05);
        ear.rotation.z = side > 0 ? -0.18 : 0.18;
        g.add(ear);
      });
      break;
    }

    case 'bulldog': { // 旺哥（鬥牛犬）
      const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.19, 0.2), mat(THREE, 0xd4b499));
      jaw.position.set(0, -0.09, 0.33);
      const nose = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.06), noseM);
      nose.position.set(0, -0.01, 0.43);
      const noseGl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.01), shineM);
      noseGl.position.set(0.02, 0.01, 0.465);
      // 兩顆小虎牙 + 濃眉
      [-0.1, 0.1].forEach(tx => {
        const fang = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.06, 4), shineM);
        fang.position.set(tx, -0.11, 0.43);
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.035, 0.04), earM);
        brow.position.set(tx * 1.4, 0.16, 0.31);
        brow.rotation.z = tx > 0 ? 0.25 : -0.25;
        g.add(fang, brow);
      });
      // 短折耳
      [-0.33, 0.33].forEach(side => {
        const ear = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.14), earM);
        ear.position.set(side, 0.26, 0.06);
        g.add(ear);
      });
      g.add(jaw, nose, noseGl);
      break;
    }

    case 'stegosaurus': { // 榮哥（劍龍）
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.3), furM);
      snout.position.set(0, -0.06, 0.38);
      [-0.06, 0.06].forEach(nx => {
        const nostril = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.02), noseM);
        nostril.position.set(nx, 0.0, 0.53);
        g.add(nostril);
      });
      // 頭頂劍龍琥珀骨板
      [0.1, -0.1].forEach(pz => {
        const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), earM);
        crest.scale.set(0.38, 1.15, 1.1);
        crest.position.set(0, 0.38, pz);
        g.add(crest);
      });
      g.add(snout);
      break;
    }

    case 'snoopy_dog': { // 阿程（大眼吃素史努比風格犬）
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.17, 0.32), furM);
      snout.position.set(0, -0.05, 0.38);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 7, 7), noseM);
      nose.position.set(0, 0.0, 0.55);
      const noseGl = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, 0.02), shineM);
      noseGl.position.set(0.025, 0.025, 0.61);
      // 黑色長垂耳
      [-0.36, 0.36].forEach(side => {
        const ear = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.4, 0.19), earM);
        ear.position.set(side, -0.02, 0.06);
        g.add(ear);
      });
      // 吃素小綠葉徽章
      const leaf = new THREE.Mesh(new THREE.OctahedronGeometry(0.07, 0), mat(THREE, 0x22c55e));
      leaf.scale.set(1.2, 0.5, 0.8);
      leaf.position.set(0.18, 0.34, 0.14);
      g.add(snout, nose, noseGl, leaf);
      break;
    }

    case 'rhino': { // 阿嘟（犀牛）
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.28), furM);
      snout.position.set(0, -0.06, 0.36);
      // 大小雙犀牛角
      const bigHorn = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.34, 6), earM);
      bigHorn.rotation.x = 0.35;
      bigHorn.position.set(0, 0.15, 0.46);
      const smallHorn = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 6), earM);
      smallHorn.rotation.x = 0.25;
      smallHorn.position.set(0, 0.16, 0.34);
      [-0.31, 0.31].forEach(side => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 5), furM);
        ear.position.set(side, 0.34, 0.04);
        g.add(ear);
      });
      g.add(snout, bigHorn, smallHorn);
      break;
    }

    case 'snorlax_human': { // 這是卡比獸?（圓滾滾愛睏人類）
      // 紅潤臉頰 + 微笑嘴 + 深青色卡比獸風瀏海耳尖
      [-0.19, 0.19].forEach(cx => {
        const blush = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.045, 0.02), basicMat(THREE, 0xfda4af));
        blush.position.set(cx, -0.03, 0.305);
        g.add(blush);
      });
      const nose = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.05), mat(THREE, 0xe8b291));
      nose.position.set(0, 0.0, 0.31);
      const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.02), eyeM);
      mouth.position.set(0, -0.1, 0.305);
      // 頭頂深藍綠色尖耳造型
      [-0.22, 0.22].forEach(side => {
        const peak = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.2, 4), earM);
        peak.position.set(side, 0.39, 0.06);
        g.add(peak);
      });
      g.add(nose, mouth);
      break;
    }

    default:
      break;
  }

  return g;
}

/* ==================== 2. 23 款外觀配件獨立 3D 模型 ==================== */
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