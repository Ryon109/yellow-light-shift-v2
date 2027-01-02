/* =====================================================================
   值班大作戰 v2.0.0 — 結算隨機下班休息插畫 ＋ 5 姿勢合照攝影棚
   全面去識別化：畫面與匯出 PNG 嚴禁出現任何真實廠商或機台型號字樣
   ===================================================================== */
import {
  APP_VERSION,
  COPY,
  MACHINE_NAME,
  STUDIO_POSES, ACHIEVEMENTS,
  ACCESSORIES,
  GAME_RULES
} from './config.js';
import {
  getSave,
  persistSave,
  getActiveCharSpec,
  checkProgressAchievements
} from './storage.js';
import { audio } from './audio.js';

function drawRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatTimeSec(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = String(Math.floor(s / 60)).padStart(2, '0');
  const r = String(s % 60).padStart(2, '0');
  return `${m}:${r}`;
}

/* ==================== 共用 2D 精緻角色繪製（完整支援 14 位角色、服色與配件） ==================== */
function drawCharacter2D(ctx, { x, y, scale = 1, charDef, suitDef, equippedAccs = {}, pose = 'salute' }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const type = charDef.modelType;
  const isHuman = type === 'snorlax_human' || type === 'veteran' || type === 'dispatcher';
  const isBig = type === 'dispatcher';
  const isChubby = type === 'snorlax_human';
  const isDachshund = type === 'dachshund';
  const isShiba = type === 'shiba';
  const isTabby = type === 'tabby';
  const isMaltese = type === 'maltese';
  const isCustomCat=type==='calico_custom'||type==='bluecat_custom';
  const isKoala=type==='koala_custom',isCorgi=type==='corgi_custom';

  const bodyW = isBig ? 74 : isChubby ? 68 : (isShiba || isKoala || isCorgi || type === 'rhino' || type === 'bulldog') ? 60 : 54;
  const suitHex = suitDef.hex;
  const trimHex = suitDef.accent;
  const accValues = Object.values(equippedAccs || {});

  // 1. 背部配件（極光羽翼 / 雙推進背包 / 乖乖背包 / 迷你 FOUP / 板凳）
  if (accValues.includes('acc_wings')) {
    ctx.save();
    [-1, 1].forEach(side => {
      ctx.fillStyle = 'rgba(197, 236, 255, 0.85)';
      ctx.strokeStyle = '#597ddf';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(side * (bodyW / 2 + 18), -22, 22, 11, side * -0.45, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255, 157, 205, 0.72)';
      ctx.beginPath();
      ctx.ellipse(side * (bodyW / 2 + 15), -6, 17, 8, side * -0.2, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  } else if (accValues.includes('acc_rocket')) {
    ctx.fillStyle = '#c5ecff';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    [-1, 1].forEach(side => {
      drawRoundRect(ctx, side * (bodyW / 2 + 2) - (side < 0 ? 12 : 0), -40, 12, 34, 4);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff625d';
      ctx.fillRect(side * (bodyW / 2 + 2) - (side < 0 ? 12 : 0), -44, 12, 6);
      ctx.fillStyle = '#c5ecff';
    });
  } else if (accValues.includes('acc_guaiguai_bag')) {
    ctx.fillStyle = '#16a34a';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 2;
    drawRoundRect(ctx, -bodyW / 2 - 14, -44, 24, 44, 5);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 10px FabIcons, FabRound, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('乖', -bodyW / 2 - 2, -20);
  } else if (accValues.includes('acc_mini_foup')) {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-bodyW / 2 - 15, -40, 22, 34);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-bodyW / 2 - 11, -34, 14, 20);
  } else if (accValues.includes('acc_stool')) {
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(-bodyW / 2 - 12, -38, 16, 32);
  }

  // 尾巴（榮哥劍龍 / 阿霖草帽貓 / 阿翰柴犬）
  if (type === 'stegosaurus') {
    ctx.fillStyle = charDef.furColor;
    ctx.beginPath();
    ctx.moveTo(-bodyW / 2 + 4, 8);
    ctx.lineTo(-bodyW / 2 - 26, 18);
    ctx.lineTo(-bodyW / 2 + 4, 22);
    ctx.closePath();
    ctx.fill();
  } else if (isTabby||isCustomCat) {
    ctx.strokeStyle = charDef.furColor;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bodyW / 2 - 4, 8);
    ctx.quadraticCurveTo(bodyW / 2 + 22, 6, bodyW / 2 + 18, -16);
    ctx.stroke();
    ctx.lineCap = 'butt';
  } else if (isShiba||isCorgi) {
    ctx.strokeStyle = charDef.furColor;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(bodyW / 2 + 8, 2, 10, -Math.PI * 0.6, Math.PI * 1.1);
    ctx.stroke();
  }

  // 2. 雙腿與無塵長靴（趴桌姿態不畫腿；臘腸狗腿較短）
  if (pose !== 'slump') {
    const legH = isDachshund ? 18 : 26;
    const bootY = isDachshund ? 26 : 34;
    const soleY = isDachshund ? 38 : 46;
    ctx.fillStyle = suitHex;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.fillRect(-20, 14, 16, legH); ctx.strokeRect(-20, 14, 16, legH);
    ctx.fillRect(4, 14, 16, legH); ctx.strokeRect(4, 14, 16, legH);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-22, bootY, 20, 14); ctx.strokeRect(-22, bootY, 20, 14);
    ctx.fillRect(2, bootY, 20, 14); ctx.strokeRect(2, bootY, 20, 14);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-24, soleY, 23, 5);
    ctx.fillRect(1, soleY, 23, 5);
  }

  // 3. 無塵服軀幹 + 中央縫線拉鍊 + 領口 + 識別證 + 對講機
  ctx.fillStyle = suitHex;
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.5;
  drawRoundRect(ctx, -bodyW / 2, -46, bodyW, 64, 10);
  ctx.fill(); ctx.stroke();

  ctx.strokeStyle = trimHex;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -45);
  ctx.lineTo(0, 16);
  ctx.stroke();

  ctx.fillStyle = isShiba ? '#d0643a' : trimHex;
  ctx.fillRect(-20, -50, 40, 9);

  // 胸前識別證（裝備金色工牌時改金卡）
  const goldBadge = accValues.includes('acc_gold_honor');
  ctx.fillStyle = goldBadge ? '#d97706' : '#2563eb';
  ctx.fillRect(10, -42, 3, 12);
  ctx.fillStyle = goldBadge ? '#ffd34f' : '#fef9c3';
  ctx.strokeStyle = goldBadge ? '#92400e' : '#334155';
  ctx.lineWidth = 1.5;
  ctx.fillRect(5, -31, 14, 17); ctx.strokeRect(5, -31, 14, 17);
  ctx.fillStyle = goldBadge ? '#fff8dc' : '#38bdf8';
  ctx.fillRect(8, -28, 8, 7);

  // 阿達新人綠葉胸章
  if (isMaltese) {
    ctx.fillStyle = '#62bd82';
    ctx.beginPath();
    ctx.ellipse(-12, -22, 6, 8, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // 胸前 EX 異界星徽 / 櫻花胸針
  if (accValues.includes('acc_dream_star')) {
    ctx.fillStyle = '#8c7aff';
    ctx.beginPath(); ctx.arc(-14, -22, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e2e1ff'; ctx.lineWidth = 1.5; ctx.stroke();
  } else if (accValues.includes('acc_flower')) {
    ctx.fillStyle = '#ff9dcd';
    ctx.beginPath(); ctx.arc(-14, -22, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffbf48';
    ctx.beginPath(); ctx.arc(-14, -22, 2.5, 0, Math.PI * 2); ctx.fill();
  }

  // 腰帶與腰掛對講機
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(-bodyW / 2, 2, bodyW, 7);
  ctx.fillRect(-bodyW / 2 - 6, -4, 9, 16);
  ctx.fillRect(-bodyW / 2 - 4, -14, 2, 10);

  if (accValues.includes('acc_loto_lock')) {
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-18, -28, 11, 11);
  }
  if (accValues.includes('acc_duty_phone') || accValues.includes('acc_multimeter')) {
    ctx.fillStyle = accValues.includes('acc_multimeter') ? '#facc15' : '#0f172a';
    ctx.fillRect(bodyW / 2 - 3, -3, 10, 16);
  }

  // 4. 左右手臂（依姿勢變化）
  const drawArm = (ax, ay, angle, isRight) => {
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(angle);
    ctx.fillStyle = suitHex;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    drawRoundRect(ctx, -7, 0, 14, 34, 6);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(0, 36, 7, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    if (isRight) {
      if (pose === 'victory') {
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-2, 36); ctx.lineTo(-7, 48);
        ctx.moveTo(2, 36); ctx.lineTo(7, 48);
        ctx.stroke();
      } else if (pose === 'repair') {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-3, 35, 6, 22);
        ctx.beginPath();
        ctx.arc(0, 58, 7, 0.3, Math.PI * 2 - 0.3);
        ctx.fill();
      } else if (accValues.includes('acc_dream_ghost')) {
        ctx.fillStyle = '#9effed';
        ctx.strokeStyle = '#2b3252';
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(4, 42, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#2b3252';
        ctx.fillRect(-2, 38, 3, 3); ctx.fillRect(7, 38, 3, 3);
      } else if (accValues.includes('acc_wafer_12') || accValues.includes('acc_orbit')) {
        const gr = ctx.createLinearGradient(-14, 28, 14, 56);
        gr.addColorStop(0, '#38bdf8');
        gr.addColorStop(0.5, '#c084fc');
        gr.addColorStop(1, '#34d399');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(4, 42, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.stroke();
      } else if (accValues.includes('acc_tumbler') || accValues.includes('acc_coffee')) {
        ctx.fillStyle = accValues.includes('acc_coffee') ? '#c67b45' : '#94a3b8';
        ctx.fillRect(-6, 30, 12, 22);
      } else if (accValues.includes('acc_reticle_pod')) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(-10, 34, 20, 16);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(-10, 40, 20, 4);
      }
    }
    ctx.restore();
  };

  let leftAng = 0.22;
  let rightAng = -0.22;
  if (pose === 'salute') { leftAng = 0.18; rightAng = -2.35; }
  else if (pose === 'victory') { leftAng = 0.45; rightAng = -2.45; }
  else if (pose === 'tired') { leftAng = 0.08; rightAng = -0.08; }
  else if (pose === 'repair') { leftAng = 0.7; rightAng = -1.65; }
  else if (pose === 'cheer') { leftAng = 2.55; rightAng = -2.55; }
  else if (pose === 'slump') { leftAng = 1.2; rightAng = -1.2; }

  drawArm(-bodyW / 2 - 2, -36, leftAng, false);
  drawArm(bodyW / 2 + 2, -36, rightAng, true);

  // 5. 頭部（無塵頭套 + 14 位角色專屬特徵與五官）
  ctx.save();
  ctx.translate(0, pose === 'tired' ? -68 : -74);
  if (pose === 'tired') ctx.rotate(0.08);

  // 外層頭套
  ctx.fillStyle = suitHex;
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.5;
  drawRoundRect(ctx, -31, -28, 62, 56, 16);
  ctx.fill(); ctx.stroke();

  // 頭套邊框
  ctx.strokeStyle = trimHex;
  ctx.lineWidth = 3;
  drawRoundRect(ctx, -24, -21, 48, 42, 12);
  ctx.stroke();

  // 耳朵／頭冠／毛絨輪廓
  ctx.fillStyle = charDef.earColor;
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  if(isKoala){
    [-32,32].forEach(ex=>{ctx.fillStyle=charDef.furColor;ctx.beginPath();ctx.arc(ex,-15,16,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#d4b4b8';ctx.beginPath();ctx.arc(ex,-15,10,0,Math.PI*2);ctx.fill();});
  } else if (type === 'dog_basic' || type === 'dog_tw') {
    const eh = type === 'dog_tw' ? 24 : 18;
    [-18, 18].forEach(ex => {
      ctx.beginPath();
      ctx.moveTo(ex - 9, -24);
      ctx.lineTo(ex, -24 - eh);
      ctx.lineTo(ex + 9, -24);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    });
  } else if (isTabby || isShiba || isCustomCat || isCorgi) {
    const eh = isCorgi ? 28 : isTabby||isCustomCat ? 19 : 22;
    const innerCol = isTabby||isCustomCat||isCorgi ? '#e9b6a0' : '#9c4831';
    [-18, 18].forEach(ex => {
      ctx.fillStyle = charDef.furColor;
      ctx.beginPath();
      ctx.moveTo(ex - 10, -24);
      ctx.lineTo(ex + (ex > 0 ? 3 : -3), -24 - eh);
      ctx.lineTo(ex + 10, -24);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = innerCol;
      ctx.beginPath();
      ctx.moveTo(ex - 5, -24);
      ctx.lineTo(ex + (ex > 0 ? 2 : -2), -24 - eh * 0.62);
      ctx.lineTo(ex + 5, -24);
      ctx.closePath();
      ctx.fill();
    });
  } else if (type === 'golden' || type === 'snoopy_dog' || isDachshund) {
    const eh = isDachshund ? 36 : 32;
    [-34, 24].forEach(ex => {
      drawRoundRect(ctx, ex, -14, 11, eh, 5);
      ctx.fill(); ctx.stroke();
    });
  } else if (isMaltese) {
    // 馬爾濟斯蓬鬆垂耳
    ctx.fillStyle = charDef.earColor;
    [-30, 30].forEach(ex => {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(ex, -8 + i * 10, 8, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  } else if (type === 'bulldog') {
    [-30, 20].forEach(ex => {
      drawRoundRect(ctx, ex, -28, 10, 12, 4);
      ctx.fill(); ctx.stroke();
    });
  } else if (type === 'stegosaurus') {
    [-12, 0, 12].forEach(cx => {
      ctx.beginPath();
      ctx.moveTo(cx - 5, -27);
      ctx.lineTo(cx, -41);
      ctx.lineTo(cx + 5, -27);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    });
  } else if (type === 'snorlax_human') {
    // Rounded ears of the original human employee.
    ctx.fillStyle=charDef.furColor;
    [-27,27].forEach(ex=>{ctx.beginPath();ctx.ellipse(ex,-2,5,8,0,0,Math.PI*2);ctx.fill();ctx.stroke();});
  }

  // 內層臉部
  ctx.fillStyle = charDef.furColor;
  drawRoundRect(ctx, -23, -20, 46, 40, 10);
  ctx.fill();

  // 角色臉部細節（柴犬白頰、虎斑額紋、人類瀏海、馬爾濟斯毛團與蝴蝶結、阿程眼斑）
  if(isCorgi){ctx.fillStyle='#fff1d8';drawRoundRect(ctx,-21,1,42,18,9);ctx.fill();ctx.fillRect(-3,-19,6,26);}
  else if(type==='calico_custom'){ctx.save();ctx.beginPath();drawRoundRect(ctx,-23,-20,46,40,10);ctx.clip();ctx.fillStyle='#c9874d';ctx.beginPath();ctx.ellipse(-13,-12,13,16,-.3,0,Math.PI*2);ctx.fill();ctx.fillStyle='#5c4944';ctx.beginPath();ctx.ellipse(16,-12,10,13,.3,0,Math.PI*2);ctx.fill();ctx.restore();}
  else if(type==='bluecat_custom'){ctx.fillStyle='#537c9e';[-5,0,5].forEach(x=>ctx.fillRect(x-1,-19,2,7));}
  else if (isShiba) {
    ctx.fillStyle = '#fff1d6';
    drawRoundRect(ctx, -21, 1, 42, 18, 8);
    ctx.fill();
    [-10, 10].forEach(bx => {
      ctx.beginPath(); ctx.ellipse(bx, -11, 3.8, 2, bx > 0 ? 0.25 : -0.25, 0, Math.PI * 2); ctx.fill();
    });
  } else if (isDachshund) {
    ctx.fillStyle = '#c68857';
    [-10, 10].forEach(bx => {
      ctx.beginPath(); ctx.ellipse(bx, -11, 3.6, 2, 0, 0, Math.PI * 2); ctx.fill();
    });
  } else if (isTabby) {
    ctx.fillStyle = charDef.earColor;
    [-6, 0, 6].forEach(sx => ctx.fillRect(sx - 1.5, -19, 3, 7));
  } else if (type === 'snoopy_dog') {
    ctx.fillStyle = '#464152';
    ctx.beginPath(); ctx.ellipse(-10, -3, 7.5, 8.5, 0, 0, Math.PI * 2); ctx.fill();
  } else if (isMaltese) {
    // 臉周蓬鬆捲毛 + 頭頂薄荷蝴蝶結
    ctx.fillStyle = charDef.furColor;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 22, Math.sin(a) * 18, 6.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#4da69f';
    ctx.beginPath(); ctx.ellipse(-6, -21, 5.5, 3.8, -0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(6, -21, 5.5, 3.8, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#87cecd';
    ctx.beginPath(); ctx.arc(0, -21, 3.6, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'snorlax_human') {
    ctx.fillStyle=charDef.earColor;
    ctx.beginPath();ctx.moveTo(-23,-15);ctx.bezierCurveTo(-20,-32,5,-28,23,-19);ctx.lineTo(23,-11);ctx.quadraticCurveTo(6,-15,-8,-8);ctx.quadraticCurveTo(-16,-13,-23,-9);ctx.closePath();ctx.fill();
  } else if (type === 'veteran' || type === 'dispatcher') {
    // 人類資深值班員髮際瀏海與眉毛
    ctx.fillStyle = charDef.earColor;
    if (type === 'dispatcher') {
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.arc(i * 6.2, -18, 6.2, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.beginPath();
      ctx.moveTo(-22, -13); ctx.quadraticCurveTo(-8, -23, 22, -14);
      ctx.lineTo(22, -21); ctx.lineTo(-22, -21); ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = charDef.earColor;
    ctx.lineWidth = 2.2;
    [-10, 10].forEach(bx => {
      ctx.beginPath();
      ctx.moveTo(bx - 5, -10);
      ctx.quadraticCurveTo(bx, -13, bx + 5, -10);
      ctx.stroke();
    });
  }

  // 眼睛與高光
  const sleepy = type === 'snorlax_human' || isKoala || pose === 'tired';
  const bigEye = type === 'snoopy_dog';
  [-10, 10].forEach(ex => {
    if (type === 'dispatcher' && pose !== 'tired') {
      // 大摳仔招牌笑瞇眼（^ ^）
      ctx.strokeStyle = '#382433';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(ex, -1, 5, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else if (sleepy) {
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ex - 5, -3);
      ctx.lineTo(ex + 5, -3);
      ctx.stroke();
      if (pose === 'tired') {
        ctx.strokeStyle = 'rgba(71,85,105,0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ex, 0, 5, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
    } else {
      const r = bigEye ? 5.2 : type === 'veteran' ? 3.2 : 3.8;
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(ex, -4, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(ex + 1.4, -5.4, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // 凸槌阿塗圓框眼鏡與魚尾紋；大摳仔耳麥
  if (type === 'veteran') {
    ctx.strokeStyle = '#594435';
    ctx.lineWidth = 1.8;
    [-10, 10].forEach(gx => {
      ctx.beginPath(); ctx.arc(gx, -4, 7.2, 0, Math.PI * 2); ctx.stroke();
    });
    ctx.beginPath(); ctx.moveTo(-2.8, -4); ctx.lineTo(2.8, -4); ctx.stroke();
    ctx.strokeStyle = '#ba826a';
    ctx.lineWidth = 1.2;
    [-18, 18].forEach(cx => {
      ctx.beginPath(); ctx.moveTo(cx - 2, 3); ctx.lineTo(cx + 2, 3); ctx.stroke();
    });
  } else if (type === 'dispatcher') {
    ctx.strokeStyle = '#382433';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(22, -2);
    ctx.quadraticCurveTo(22, 10, 10, 12);
    ctx.stroke();
    ctx.fillStyle = '#382433';
    ctx.beginPath(); ctx.ellipse(9, 12, 3.8, 2.2, 0, 0, Math.PI * 2); ctx.fill();
  }

  // 吻部／鼻頭／嘴部（明確區分人類、犀牛、貓、臘腸與一般犬）
  if (type === 'rhino') {
    ctx.fillStyle = charDef.earColor;
    ctx.strokeStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(-6, 6); ctx.lineTo(0, -14); ctx.lineTo(6, 6);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (isHuman) {
    // 腮紅
    ctx.fillStyle = 'rgba(253, 164, 175, 0.72)';
    ctx.fillRect(-19, 2, 7, 4);
    ctx.fillRect(12, 2, 7, 4);
    // 人類小鼻
    ctx.fillStyle = type === 'snorlax_human' ? '#ee9381' : '#dd8966';
    ctx.beginPath();
    ctx.ellipse(0, 3, 3.2, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    // 人類嘴型
    ctx.strokeStyle = '#382433';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 8, type === 'dispatcher' ? 6 : 4.8, 0.15, Math.PI - 0.15);
    ctx.stroke();
  } else if (isDachshund) {
    // 臘腸狗立體淺棕長吻
    ctx.fillStyle = '#dfa271';
    ctx.beginPath(); ctx.ellipse(0, 7, 11, 7.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1e1b18';
    ctx.beginPath(); ctx.ellipse(0, 5, 5.2, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(1, 3.2, 2, 1.4);
    ctx.fillStyle = '#fc9389';
    ctx.beginPath(); ctx.ellipse(0, 13, 3, 4, 0, 0, Math.PI * 2); ctx.fill();
  } else if(isKoala){
    ctx.fillStyle='#39434f';ctx.beginPath();ctx.ellipse(0,3,6,9,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#dce5e4';ctx.fillRect(1,-3,2,3);
    ctx.strokeStyle='#382433';ctx.lineWidth=1.7;ctx.beginPath();ctx.arc(0,15,4,0,Math.PI);ctx.stroke();
  } else if (isTabby || isCustomCat) {
    // 貓鼻、貓嘴與鬍鬚
    ctx.fillStyle = '#aa5557';
    ctx.beginPath(); ctx.ellipse(0, 4.5, 4.2, 2.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#382433';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6, 9); ctx.quadraticCurveTo(-3, 12, 0, 8.5);
    ctx.quadraticCurveTo(3, 12, 6, 9);
    ctx.stroke();
    ctx.lineWidth = 1.2;
    [-1, 1].forEach(s => {
      ctx.beginPath();
      ctx.moveTo(s * 12, 4); ctx.lineTo(s * 24, 2);
      ctx.moveTo(s * 12, 7); ctx.lineTo(s * 24, 9);
      ctx.stroke();
    });
  } else {
    // 犬科／劍龍預設鼻頭與嘴
    ctx.fillStyle = '#1e1b18';
    ctx.beginPath();
    ctx.ellipse(0, 5, 5, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(1, 3, 2, 1.5);
    if (type === 'bulldog') {
      ctx.fillStyle = '#fff';
      ctx.fillRect(-8, 10, 3, 5);
      ctx.fillRect(5, 10, 3, 5);
    }
    if (type === 'golden' || type === 'bulldog' || isShiba || isMaltese || isCorgi) {
      ctx.fillStyle = '#ec7c85';
      ctx.beginPath(); ctx.ellipse(0, 11.5, 2.8, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    }
  }

  // 阿霖草帽（未戴其他頭部配件時預設顯示，與 chars.js 一致）
  if (isTabby && !equippedAccs.head) {
    ctx.fillStyle = '#e2ae50';
    ctx.strokeStyle = '#8b5e1a';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(0, -25, 36, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f4ca78';
    ctx.beginPath(); ctx.arc(0, -26, 20, Math.PI, 0); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2c8583';
    ctx.fillRect(-19, -30, 38, 5);
  }

  // 頭部與臉部配件（原配件 + 新版 EX / UR / SR / R 配件）
  if (accValues.includes('acc_snorlax_hood')) {
    ctx.fillStyle = '#394e82';
    drawRoundRect(ctx, -33, -34, 66, 16, 6);
    ctx.fill();ctx.fillStyle='#d9e1e8';ctx.beginPath();ctx.arc(0,-37,6,0,Math.PI*2);ctx.fill();
  }
  if (accValues.includes('acc_bunny')) {
    ctx.fillStyle = '#ff9dcd';
    ctx.strokeStyle = '#9d174d';
    ctx.lineWidth = 1.5;
    [-12, 12].forEach(ex => {
      ctx.beginPath(); ctx.ellipse(ex, -42, 6, 14, ex > 0 ? 0.15 : -0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
  }
  if (accValues.includes('acc_sprout')) {
    ctx.fillStyle = '#37b778';
    ctx.beginPath(); ctx.ellipse(-6, -34, 7, 3.5, -0.45, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(6, -34, 7, 3.5, 0.45, 0, Math.PI * 2); ctx.fill();
  }
  if (accValues.includes('acc_crown')) {
    ctx.fillStyle = '#ffbf48';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-16, -26); ctx.lineTo(-14, -40); ctx.lineTo(-5, -32);
    ctx.lineTo(0, -43); ctx.lineTo(5, -32); ctx.lineTo(14, -40); ctx.lineTo(16, -26);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  if (accValues.includes('acc_halo')) {
    ctx.strokeStyle = '#ffdf70';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(0, -39, 20, 6, 0, 0, Math.PI * 2); ctx.stroke();
  }
  if (accValues.includes('acc_dream_moon')) {
    ctx.strokeStyle = '#c7b5ff';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(0, -40, 13, 0.3, Math.PI * 1.9); ctx.stroke();
    ctx.fillStyle = '#ffefbb';
    ctx.beginPath(); ctx.arc(10, -47, 4, 0, Math.PI * 2); ctx.fill();
  }
  if (accValues.includes('acc_laser_goggle')) {
    ctx.fillStyle = 'rgba(34, 197, 94, 0.72)';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    drawRoundRect(ctx, -22, -11, 44, 13, 4);
    ctx.fill(); ctx.stroke();
  }
  if (accValues.includes('acc_round')) {
    ctx.strokeStyle = '#d99a1e';
    ctx.lineWidth = 2;
    [-10, 10].forEach(gx => { ctx.beginPath(); ctx.arc(gx, -4, 7.5, 0, Math.PI * 2); ctx.stroke(); });
    ctx.beginPath(); ctx.moveTo(-2.5, -4); ctx.lineTo(2.5, -4); ctx.stroke();
  }
  if (accValues.includes('acc_respirator')) {
    ctx.fillStyle = '#334155';
    drawRoundRect(ctx, -12, 4, 24, 14, 4);
    ctx.fill();
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.arc(-13, 11, 5, 0, Math.PI * 2);
    ctx.arc(13, 11, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  if (accValues.includes('acc_talisman')) {
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-6, -24, 12, 26); ctx.strokeRect(-6, -24, 12, 26);
    ctx.fillStyle = '#dc2626';
    ctx.font = 'bold 9px FabIcons, FabRound, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('乖', 0, -10);
  }
  if (accValues.includes('acc_led_headlamp')) {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-8, -28, 16, 8);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(-5, -26, 10, 4);
  }
  if (accValues.includes('acc_energy_helm')) {
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(0, -24, 24, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(-30, -34, 8, 16);
    ctx.fillRect(22, -34, 8, 16);
  }
  if (accValues.includes('acc_earmuffs') || accValues.includes('acc_radio_set')) {
    ctx.fillStyle = accValues.includes('acc_earmuffs') ? '#eab308' : '#111827';
    ctx.fillRect(-36, -12, 8, 18);
    ctx.fillRect(28, -12, 8, 18);
  }

  ctx.restore();

  // 金色榮譽無塵服星光粒子
  if (suitDef.honor) {
    ctx.fillStyle = '#fff2a0';
    [[-42, -54], [44, -46], [-38, 10], [42, 4], [0, -118]].forEach(([sx, sy]) => {
      ctx.beginPath(); ctx.arc(sx, sy, 3.2, 0, Math.PI * 2); ctx.fill();
    });
  }

  ctx.restore();
}

/* ==================== 1. 結算隨機下班休息插畫（Canvas 2D） ==================== */
export function renderRestIllustration(canvas, { cleared = true, grade = 'S' } = {}) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const { def: charDef, suit: suitDef } = getActiveCharSpec();
  const equippedAccs = getSave().equippedAccs || {};

  const scenes = ['cafeteria', 'office', 'desk_nap', 'vending'];
  const picked = scenes[Math.floor(Math.random() * scenes.length)];

  ctx.clearRect(0, 0, w, h);

  if (picked === 'cafeteria') {
    // 場景 1：員工餐廳／休息室吃便當
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#3b2b18');
    bg.addColorStop(1, '#1f150a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 餐廳暖光吊燈
    ctx.fillStyle = 'rgba(254, 240, 138, 0.14)';
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 0); ctx.lineTo(w * 0.15, h); ctx.lineTo(w * 0.85, h);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(w * 0.44, 8, w * 0.12, 10);

    // 窗景夜色
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(24, 24, 110, 76);
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, 110, 76);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath(); ctx.arc(54, 48, 10, 0, Math.PI * 2); ctx.fill();

    // 角色坐在桌後開心吃便當
    drawCharacter2D(ctx, { x: w * 0.42, y: 155, scale: 0.96, charDef, suitDef, equippedAccs, pose: 'cheer' });

    // 餐桌 + 便當 + 無糖茶
    ctx.fillStyle = '#854d0e';
    ctx.fillRect(0, 146, w, 64);
    ctx.fillStyle = '#a16207';
    ctx.fillRect(0, 146, w, 8);

    // 便當盒
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    drawRoundRect(ctx, 255, 128, 78, 36, 6);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.fillRect(260, 133, 30, 26); // 白飯
    ctx.fillStyle = '#b45309'; ctx.fillRect(294, 133, 34, 13); // 主菜
    ctx.fillStyle = '#22c55e'; ctx.fillRect(294, 148, 34, 11); // 青菜

    // 熱氣
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2;
    [275, 295, 315].forEach(sx => {
      ctx.beginPath();
      ctx.moveTo(sx, 122);
      ctx.quadraticCurveTo(sx - 6, 112, sx + 4, 102);
      ctx.stroke();
    });

    // 飲料杯
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(352, 122, 22, 38);
    ctx.fillStyle = '#fff';
    ctx.fillRect(350, 118, 26, 6);
  } else if (picked === 'office') {
    // 場景 2：回辦公室吹冷氣休息
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#1e293b');
    bg.addColorStop(1, '#0f172a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 落地窗夕陽
    const sky = ctx.createLinearGradient(0, 18, 0, 120);
    sky.addColorStop(0, '#7c2d12');
    sky.addColorStop(1, '#f59e0b');
    ctx.fillStyle = sky;
    ctx.fillRect(290, 18, 165, 96);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 4;
    ctx.strokeRect(290, 18, 165, 96);

    // 電腦螢幕顯示下班
    ctx.fillStyle = '#334155';
    ctx.fillRect(54, 72, 92, 62);
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(60, 78, 80, 48);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px FabIcons, FabRound, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SHIFT DONE', 100, 106);

    drawCharacter2D(ctx, { x: 225, y: 158, scale: 0.98, charDef, suitDef, equippedAccs, pose: cleared ? 'victory' : 'tired' });

    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 152, w, 58);
  } else if (picked === 'desk_nap') {
    // 場景 3：趴桌喘氣回血
    ctx.fillStyle = '#241b0f';
    ctx.fillRect(0, 0, w, h);

    // 牆上時鐘
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.arc(410, 56, 26, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(410, 56); ctx.lineTo(410, 38); ctx.moveTo(410, 56); ctx.lineTo(426, 56); ctx.stroke();

    drawCharacter2D(ctx, { x: 215, y: 178, scale: 1.02, charDef, suitDef, equippedAccs, pose: 'slump' });

    // 辦公桌面
    ctx.fillStyle = '#78350f';
    ctx.fillRect(0, 150, w, 60);

    // 喘氣符號 & 咖啡杯
    ctx.fillStyle = '#93c5fd';
    ctx.font = 'bold 18px FabIcons, FabRound, sans-serif';
    ctx.fillText('呼… 哈…', 290, 92);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(102, 122, 26, 28);
    ctx.strokeStyle = '#f8fafc';
    ctx.beginPath(); ctx.arc(129, 136, 7, -1.2, 1.2); ctx.stroke();
  } else {
    // 場景 4：走廊販賣機放空
    ctx.fillStyle = '#292014';
    ctx.fillRect(0, 0, w, h);

    // 販賣機
    ctx.fillStyle = '#dc2626';
    drawRoundRect(ctx, 326, 22, 112, 168, 8);
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(338, 34, 88, 84);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = ['#38bdf8', '#4ade80', '#facc15', '#fb7185'][(r + c) % 4];
        ctx.fillRect(344 + c * 20, 42 + r * 26, 12, 18);
      }
    }
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(344, 146, 76, 28);

    drawCharacter2D(ctx, { x: 182, y: 146, scale: 0.96, charDef, suitDef, equippedAccs, pose: 'salute' });
  }

  // 右上角考績印章
  ctx.fillStyle = 'rgba(20, 14, 4, 0.8)';
  drawRoundRect(ctx, 12, 10, 96, 26, 6);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 13px FabIcons, FabRound, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`考績評價：${grade}`, 20, 28);

  // 底部指定結算文案橫幅（一字不差）
  ctx.fillStyle = 'rgba(18, 12, 4, 0.9)';
  ctx.fillRect(0, h - 42, w, 42);
  ctx.strokeStyle = '#d9a426';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, h - 42); ctx.lineTo(w, h - 42); ctx.stroke();

  ctx.fillStyle = '#fff3c4';
  ctx.font = 'bold 18px FabIcons, FabRound, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(COPY.REST_ART_LINE, w / 2, h - 21);
}

/* ==================== 2. 合照攝影棚控制器（5 姿勢＋PNG 匯出） ==================== */
import {shoot} from './booth.js';
const $=id=>document.getElementById(id);
const caption={
 ipa:'一塊無塵布，扛不住整瓶 IPA。',screw:'螺絲滑牙，黃光一號也下班了。',cert:'全數通過，今天起獨立值班！',
 gate:'忘了刷卡，直接被送回現實。',corner:'咖啡還是熱的，學長剛走。',claw:'目的地選廠外，謝謝。',report:'檢討原因：學長把檢討書弄丟了。',light:'照了半天，原來就在腳邊。',resign:'離職單退件，明天照常打卡。',longdown:'再按一次，直接放長假。',mae_angry:'電話那頭的學長，已經站在我旁邊。',dd_teach:'說好要下班，結果多上一堂課。',emo_boom:'我只按了一下。',shatter:'一片進去，七片出來。',damage:'光罩很乾淨，只是不能用了。',dream_eat:'這一口，醒來就沒了。',wrong_door:'標籤明明看過了，怎麼還是開錯門。'
};
export class StudioController {
  constructor({ onExport, view } = {}) {
    this.view=view;
    $('regular').onclick=()=>this.select(null);
    $('album').onclick=()=>this.select(this.unlocked()[0]?.id||'empty');
    $('copyPic').onclick=()=>this.send('copy');
    $('sharePic').onclick=()=>this.send('share');
    this.onExport = onExport || (() => {});

    this.modal = document.getElementById('modal-studio');
    this.canvas = document.getElementById('studio-canvas');
    this.posesEl = document.getElementById('studio-poses');
    this.exportBtn = document.getElementById('btn-studio-export');

    this.selectedPose = STUDIO_POSES[0].id;
    this.context = { mode: 'standard', score: null, timeSec: null, grade: null };

    this._onExportClick = () => this.exportPng();
    if (this.exportBtn) this.exportBtn.addEventListener('click', this._onExportClick);
  }

  open(ctx = {}) {
    this.context = {
      mode: ctx.mode || 'standard',
      score: ctx.score !== undefined ? ctx.score : null,
      timeSec: ctx.timeSec !== undefined ? ctx.timeSec : null,
      grade: ctx.grade || null
    };
    this.modal.classList.remove('hidden');
    this.select(ctx.egg||null);
  }

  close() {
    if (this.modal) this.modal.classList.add('hidden');
  }

  _renderPoseButtons() {
    if (!this.posesEl) return;
    this.posesEl.innerHTML = '';
    STUDIO_POSES.forEach(p => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pose-btn${p.id === this.selectedPose ? ' active' : ''}`;
      btn.textContent = p.label;
      btn.addEventListener('click', () => {
        this.selectedPose = p.id;
        audio.playSfx('click');
        this._renderPoseButtons();
        this.render();
      });
      this.posesEl.appendChild(btn);
    });
  }

  legacy() {
    if (!this.canvas) return;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) return;

    const w = this.canvas.width;
    const h = this.canvas.height;
    const save = getSave();
    const { def: charDef, stars, suit: suitDef } = getActiveCharSpec();
    const equippedAccs = save.equippedAccs || {};

    // 1. 黃光無塵室攝影棚背景
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#3e2c0b');
    bg.addColorStop(0.62, '#241806');
    bg.addColorStop(1, '#140e04');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 透視高架地板
    ctx.strokeStyle = 'rgba(255, 210, 76, 0.16)';
    ctx.lineWidth = 1.5;
    for (let y = 290; y <= h; y += 26) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    for (let x = -120; x <= w + 120; x += 68) {
      ctx.beginPath(); ctx.moveTo(w / 2 + (x - w / 2) * 0.45, 290); ctx.lineTo(x, h); ctx.stroke();
    }

    // 2. 背景機台剪影：「黃光一號」（零真實廠商字樣）
    ctx.fillStyle = '#c8c3b6';
    ctx.strokeStyle = '#473614';
    ctx.lineWidth = 3;
    drawRoundRect(ctx, 48, 72, 310, 235, 10);
    ctx.fill(); ctx.stroke();

    // 機台內部剖面窗
    ctx.fillStyle = '#1b1407';
    ctx.fillRect(108, 124, 190, 155);
    ctx.fillStyle = 'rgba(255, 183, 3, 0.35)';
    ctx.beginPath();
    ctx.moveTo(203, 155); ctx.lineTo(155, 250); ctx.lineTo(251, 250);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(156, 248, 94, 14);

    // 招牌「黃光一號」
    ctx.fillStyle = '#1f1606';
    ctx.fillRect(92, 82, 222, 34);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.strokeRect(92, 82, 222, 34);
    ctx.fillStyle = '#ffd24c';
    ctx.font = 'bold 20px FabIcons, FabRound, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${MACHINE_NAME}  LITHO-01`, 203, 99);

    // 頂部 OHT 天車剪影
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 34, w, 8);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(520, 24, 72, 26);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(520, 38, 72, 6);

    // 3. 主角立繪（套用 5 種姿勢與裝備）
    drawCharacter2D(ctx, {
      x: 475,
      y: 286,
      scale: 1.75,
      charDef,
      suitDef,
      equippedAccs,
      pose: this.selectedPose
    });

    // 4. 左下紀念戰績卡（支援標準最高分與無盡模式）
    ctx.fillStyle = 'rgba(20, 14, 4, 0.88)';
    ctx.strokeStyle = '#d9a426';
    ctx.lineWidth = 2.5;
    drawRoundRect(ctx, 26, 322, 370, 102, 12);
    ctx.fill(); ctx.stroke();

    const starStr = '★'.repeat(stars) + '☆'.repeat(GAME_RULES.MAX_CHAR_STARS - stars);
    const poseLabel = (STUDIO_POSES.find(p => p.id === this.selectedPose) || STUDIO_POSES[0]).label;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffd24c';
    ctx.font = 'bold 20px FabIcons, FabRound, sans-serif';
    ctx.fillText(`《值班大作戰》值班紀念`, 42, 350);

    ctx.fillStyle = '#fff7dc';
    ctx.font = 'bold 15px FabIcons, FabRound, sans-serif';
    ctx.fillText(`值班員：${charDef.name} ${starStr}（${suitDef.name}）`, 42, 376);

    const isEndless = this.context.mode === 'endless',isTrainee=this.context.mode==='trainee';
    const showScore = this.context.score !== null
      ? this.context.score
      : (isEndless ? save.stats.bestEndlessScore : isTrainee?(save.stats.bestTraineeScore||0):save.stats.bestStdScore);
    const showTime = this.context.timeSec !== null
      ? this.context.timeSec
      : save.stats.bestEndlessTime;
    const showGrade = this.context.grade || (isTrainee?'N':save.stats.bestStdGrade) || 'I';

    ctx.fillStyle = '#86efac';
    ctx.font = 'bold 14px FabIcons, FabRound, sans-serif';
    if (isEndless) {
      ctx.fillText(`無盡模式紀錄：${showScore.toLocaleString()} 分｜撐班 ${formatTimeSec(showTime)}`, 42, 404);
    } else {
      ctx.fillText(`${isTrainee?'新人跟值紀錄':'標準模式紀錄'}：${showScore.toLocaleString()} 分｜考績 ${showGrade}`, 42, 404);
    }

    // 5. 右下裝備標籤與相機觀景框
    const accIcons = Object.values(equippedAccs)
      .map(id => {
        const a = ACCESSORIES.find(x => x.id === id);
        return a ? a.icon : '';
      })
      .join(' ');

    ctx.fillStyle = 'rgba(20, 14, 4, 0.8)';
    drawRoundRect(ctx, 414, 384, 280, 40, 8);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 13px FabIcons, FabRound, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`姿勢：${poseLabel} ｜ 裝備：${accIcons || '標準無塵服'}`, 554, 409);

    // PS1 復古觀景四角線與版本浮水印
    ctx.strokeStyle = 'rgba(255, 226, 138, 0.7)';
    ctx.lineWidth = 3;
    const corner = 22;
    [[14, 14, 1, 1], [w - 14, 14, -1, 1], [14, h - 14, 1, -1], [w - 14, h - 14, -1, -1]].forEach(([cx, cy, dx, dy]) => {
      ctx.beginPath();
      ctx.moveTo(cx + dx * corner, cy);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx, cy + dy * corner);
      ctx.stroke();
    });

    ctx.fillStyle = 'rgba(255, 243, 196, 0.75)';
    ctx.font = 'bold 12px FabIcons, FabRound, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`PHOTO STUDIO // ${APP_VERSION}`, w - 26, 30);
  }

  unlocked(){return ACHIEVEMENTS.filter(x=>x.hidden&&getSave().achievements[x.id]).sort((a,b)=>getSave().achievements[b.id]-getSave().achievements[a.id])}
  select(id){
    this.egg=id;
    const all=this.unlocked(),album=Boolean(id);
    $('regular').classList.toggle('active',!album);$('album').classList.toggle('active',album);
    $('album').textContent='彩蛋拍立得  '+all.length+'/'+ACHIEVEMENTS.filter(x=>x.hidden).length;
    this.posesEl.classList.toggle('album',album);
    if(album){
      this.posesEl.replaceChildren();
      all.forEach(x=>{
        const b=document.createElement('button');b.textContent=x.name;b.className='pose-btn'+(x.id===id?' active':'');
        b.onclick=()=>this.select(x.id);this.posesEl.appendChild(b)
      });
    }else this._renderPoseButtons();
    this.posesEl.querySelector('.active')?.scrollIntoView({block:'nearest',inline:'center'});
    this.render()
  }
  render(){
    const egg=this.unlocked().find(x=>x.id===this.egg), c=this.canvas,g=c.getContext('2d'),s=getSave();
    const id=egg?egg.id.slice(4):this.selectedPose;
    const {def,suit,stars}=getActiveCharSpec();
    const empty=this.egg&&!egg;
    const token=this.token=(this.token||0)+1;
    this.blob=null;this.enable(false);
    c.width=c.height=1040;
    g.fillStyle='#fffdf4';g.fillRect(0,0,1040,1040);
    $('picNote').textContent='';
    if(empty){
      g.fillStyle='#292838';g.fillRect(40,40,960,800);g.textAlign='center';g.fillStyle='#ffd477';g.font='900 68px FabIcons, FabRound, sans-serif';g.fillText('尚未收藏拍立得',520,401);
      g.fillStyle='white';g.font='bold 38px FabIcons, FabRound, sans-serif';g.fillText('進入夢境，找找學長遺失的東西',520,505);
      g.fillStyle='#343243';g.fillText('解鎖隱藏成就後，就能在這裡看照片。',520,950);return
    }
    g.save();g.translate(40,40);
    let ok=false;
    try{ok=shoot(this.view,{charId:def.id,suitId:suit.id,equippedAccs:s.equippedAccs},id,g)}catch(e){console.warn('3D photo',e)}
    g.restore();
    if(!ok){
      if(!this.view.use2D&&!this.view.photoMachine&&!this.view.studioFailed){
        $('picNote').textContent='正在載入機台…';
        this.view.studioNotify=()=>{if(this.token===token)this.render()};return
      }
      c.width=720;c.height=450;this.legacy();$('picNote').textContent='3D 無法啟動，暫用平面合照。';
    }else{
      const stats=s.stats, endless=this.context.mode==='endless',trainee=this.context.mode==='trainee',best=endless?stats.bestEndlessScore:trainee?(stats.bestTraineeScore||0):stats.bestStdScore;
      const score=this.context.score??best;
      const stamp=egg?new Date(s.achievements[egg.id]):new Date();
      const txt=(str,x,y,size,color,max)=>{g.fillStyle=color;g.font='900 '+size+'px FabIcons, FabRound, sans-serif';g.fillText(str,x,y,max)};
      const badge=egg?'SECRET   /   '+String(ACHIEVEMENTS.filter(a=>a.hidden).indexOf(egg)+1).padStart(2,'0'):'FAB   /   01';
      g.fillStyle='#252333';drawRoundRect(g,69,68,egg?258:201,63,16);g.fill();txt(badge,91,111,30,'#ffda79',222);
      txt(egg?egg.name:def.name+'  ·  '+STUDIO_POSES.find(p=>p.id===id).label,54,921,51,'#262331',692);
      const showGrade = this.context.grade || (trainee?'N':!endless ? (stats.bestStdGrade || 'I') : '');
      const showTime = this.context.timeSec ?? (endless ? stats.bestEndlessTime : null);
      txt(egg?caption[id]:(endless?'無盡':trainee?'新人跟值':'標準')+'  /  '+(this.context.score==null?'最高分 ':'本局 ')+score.toLocaleString()+' 分  '+(showGrade?showGrade+' ':'')+(showTime==null?'':' '+formatTimeSec(showTime)),55,987,33,'#736353',695);
      g.textAlign='right';txt('值班大作戰',984,920,30,'#a65a22',233);txt(stamp.toLocaleDateString('sv-SE'),984,983,26,'#63544a',215);
      g.textAlign='left';
    }
    this.filename='黃光值班_'+def.name+'_'+id+'.png';
    c.toBlob(b=>{if(token!==this.token)return;this.blob=b;this.enable(!!b);if(!b)$('picNote').textContent='無法編碼，請重新選擇姿勢。'},'image/png')
  }
  enable(flag){document.querySelectorAll('.studio-actions button').forEach(b=>b.disabled=!flag)}
  done(msg){
    const s=getSave();s.stats.photosExported=(s.stats.photosExported||0)+1;persistSave();
    this.onExport(checkProgressAchievements(),msg);$('picNote').textContent=msg;audio.playSfx('success')
  }
  async send(type){
    if(!this.blob)return;
    try{
      if(type==='copy'){
        await navigator.clipboard.write([new ClipboardItem({'image/png':this.blob})]);this.done('已複製圖片，可以貼到聊天室')
      }else{
        const file=new File([this.blob],this.filename,{type:'image/png'});
        const data={files:[file],title:'值班大作戰'};
        if(!navigator.share||(navigator.canShare&&!navigator.canShare(data)))return this.send('copy');
        await navigator.share(data);this.done('已交給系統分享')
      }
    }catch(e){
      if(e.name==='AbortError'){$('picNote').textContent='已取消分享';return}
      if(type==='share')return this.send('copy');
      $('picNote').textContent='瀏覽器未允許複製，請按「存 PNG」再傳送。'
    }
  }
  exportPng(){
    if(!this.blob)return;
    const a=document.createElement('a');a.href=URL.createObjectURL(this.blob);a.download=this.filename;
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);this.done('已送出 PNG 下載請求')
  }
}
