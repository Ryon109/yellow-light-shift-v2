/* =====================================================================
   黃光值班大作戰 v2.0.0 — 結算隨機下班休息插畫 ＋ 5 姿勢合照攝影棚
   全面去識別化：畫面與匯出 PNG 嚴禁出現任何真實廠商或機台型號字樣
   ===================================================================== */
import {
  APP_VERSION,
  COPY,
  MACHINE_NAME,
  STUDIO_POSES,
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
import { buildCharacter3D } from './chars.js';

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

/* ==================== 共用 2D 精緻角色繪製（套用當前角色、服色與配件） ==================== */
function drawCharacter2D(ctx, { x, y, scale = 1, charDef, suitDef, equippedAccs = {}, pose = 'salute' }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const isChubby = charDef.modelType === 'snorlax_human';
  const bodyW = isChubby ? 68 : 54;
  const suitHex = suitDef.hex;
  const trimHex = suitDef.accent;
  const accValues = Object.values(equippedAccs || {});

  // 1. 背部配件（乖乖背包 / 迷你 FOUP / 板凳）
  if (accValues.includes('acc_guaiguai_bag')) {
    ctx.fillStyle = '#16a34a';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 2;
    drawRoundRect(ctx, -bodyW / 2 - 14, -44, 24, 44, 5);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 10px sans-serif';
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

  // 榮哥劍龍尾巴
  if (charDef.modelType === 'stegosaurus') {
    ctx.fillStyle = charDef.furColor;
    ctx.beginPath();
    ctx.moveTo(-bodyW / 2 + 4, 8);
    ctx.lineTo(-bodyW / 2 - 26, 18);
    ctx.lineTo(-bodyW / 2 + 4, 22);
    ctx.closePath();
    ctx.fill();
  }

  // 2. 雙腿與無塵長靴（趴桌姿態不畫腿）
  if (pose !== 'slump') {
    ctx.fillStyle = suitHex;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.fillRect(-20, 14, 16, 26); ctx.strokeRect(-20, 14, 16, 26);
    ctx.fillRect(4, 14, 16, 26); ctx.strokeRect(4, 14, 16, 26);
    // 長靴
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-22, 34, 20, 14); ctx.strokeRect(-22, 34, 20, 14);
    ctx.fillRect(2, 34, 20, 14); ctx.strokeRect(2, 34, 20, 14);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-24, 46, 23, 5);
    ctx.fillRect(1, 46, 23, 5);
  }

  // 3. 無塵服軀幹 + 中央縫線拉鍊 + 識別證 + 對講機
  ctx.fillStyle = suitHex;
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.5;
  drawRoundRect(ctx, -bodyW / 2, -46, bodyW, 64, 10);
  ctx.fill(); ctx.stroke();

  // 中央拉鍊與領口
  ctx.strokeStyle = trimHex;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -45);
  ctx.lineTo(0, 16);
  ctx.stroke();

  ctx.fillStyle = trimHex;
  ctx.fillRect(-18, -50, 36, 9);

  // 胸前識別證
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(10, -42, 3, 12);
  ctx.fillStyle = '#fef9c3';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.2;
  ctx.fillRect(5, -31, 14, 17); ctx.strokeRect(5, -31, 14, 17);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(8, -28, 8, 7);

  // 腰帶與腰掛對講機
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(-bodyW / 2, 2, bodyW, 7);
  ctx.fillRect(-bodyW / 2 - 6, -4, 9, 16);
  ctx.fillRect(-bodyW / 2 - 4, -14, 2, 10);

  // 胸前／腰間配件裝飾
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
    // 手套
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(0, 36, 7, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // 右手姿勢道具或手持配件
    if (isRight) {
      if (pose === 'victory') {
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-2, 36); ctx.lineTo(-7, 48);
        ctx.moveTo(2, 36); ctx.lineTo(7, 48);
        ctx.stroke();
      } else if (pose === 'repair') {
        // 扳手
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-3, 35, 6, 22);
        ctx.beginPath();
        ctx.arc(0, 58, 7, 0.3, Math.PI * 2 - 0.3);
        ctx.fill();
      } else if (accValues.includes('acc_wafer_12')) {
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
      } else if (accValues.includes('acc_tumbler')) {
        ctx.fillStyle = '#94a3b8';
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

  // 5. 頭部（無塵頭套 + 各物種五官與高光）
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

  // 耳朵／頭冠特徵
  ctx.fillStyle = charDef.earColor;
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  if (charDef.modelType === 'dog_basic' || charDef.modelType === 'dog_tw') {
    const eh = charDef.modelType === 'dog_tw' ? 24 : 18;
    [-18, 18].forEach(ex => {
      ctx.beginPath();
      ctx.moveTo(ex - 9, -24);
      ctx.lineTo(ex, -24 - eh);
      ctx.lineTo(ex + 9, -24);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    });
  } else if (charDef.modelType === 'golden' || charDef.modelType === 'snoopy_dog') {
    [-34, 24].forEach(ex => {
      drawRoundRect(ctx, ex, -14, 11, 32, 5);
      ctx.fill(); ctx.stroke();
    });
  } else if (charDef.modelType === 'bulldog') {
    [-30, 20].forEach(ex => {
      drawRoundRect(ctx, ex, -28, 10, 12, 4);
      ctx.fill(); ctx.stroke();
    });
  } else if (charDef.modelType === 'stegosaurus') {
    [-12, 0, 12].forEach(cx => {
      ctx.beginPath();
      ctx.moveTo(cx - 5, -27);
      ctx.lineTo(cx, -41);
      ctx.lineTo(cx + 5, -27);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    });
  } else if (charDef.modelType === 'snorlax_human') {
    [-18, 18].forEach(ex => {
      ctx.beginPath();
      ctx.moveTo(ex - 8, -26);
      ctx.lineTo(ex, -40);
      ctx.lineTo(ex + 8, -26);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
    });
  }

  // 內層臉部
  ctx.fillStyle = charDef.furColor;
  drawRoundRect(ctx, -23, -20, 46, 40, 10);
  ctx.fill();

  // 眼睛與高光
  const sleepy = charDef.modelType === 'snorlax_human' || pose === 'tired';
  const bigEye = charDef.modelType === 'snoopy_dog';
  [-10, 10].forEach(ex => {
    if (sleepy) {
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ex - 5, -3);
      ctx.lineTo(ex + 5, -3);
      ctx.stroke();
      if (pose === 'tired') {
        // 黑眼圈
        ctx.strokeStyle = 'rgba(71,85,105,0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ex, 0, 5, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
    } else {
      const r = bigEye ? 5.2 : 3.8;
      ctx.fillStyle = '#111827';
      ctx.beginPath();
      ctx.arc(ex, -4, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(ex + 1.5, -5.5, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // 吻部／鼻頭高光／犀牛角／腮紅
  if (charDef.modelType === 'rhino') {
    ctx.fillStyle = charDef.earColor;
    ctx.strokeStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(-6, 6); ctx.lineTo(0, -14); ctx.lineTo(6, 6);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (charDef.modelType === 'snorlax_human') {
    ctx.fillStyle = '#fda4af';
    ctx.fillRect(-18, 2, 7, 4);
    ctx.fillRect(11, 2, 7, 4);
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 7, 5, 0.1, Math.PI - 0.1);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#1e1b18';
    ctx.beginPath();
    ctx.ellipse(0, 5, 5, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillRect(1, 3, 2, 1.5);
    if (charDef.modelType === 'bulldog') {
      ctx.fillStyle = '#fff';
      ctx.fillRect(-8, 10, 3, 5);
      ctx.fillRect(5, 10, 3, 5);
    }
  }

  // 頭部與臉部配件
  if (accValues.includes('acc_snorlax_hood')) {
    ctx.fillStyle = '#1e5c6b';
    drawRoundRect(ctx, -33, -34, 66, 16, 6);
    ctx.fill();
  }
  if (accValues.includes('acc_laser_goggle')) {
    ctx.fillStyle = 'rgba(34, 197, 94, 0.72)';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    drawRoundRect(ctx, -22, -11, 44, 13, 4);
    ctx.fill(); ctx.stroke();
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
    ctx.font = 'bold 9px sans-serif';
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
    ctx.font = 'bold 13px monospace';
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
    ctx.font = 'bold 18px sans-serif';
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
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`考績評價：${grade}`, 20, 28);

  // 底部指定結算文案橫幅（一字不差）
  ctx.fillStyle = 'rgba(18, 12, 4, 0.9)';
  ctx.fillRect(0, h - 42, w, 42);
  ctx.strokeStyle = '#d9a426';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, h - 42); ctx.lineTo(w, h - 42); ctx.stroke();

  ctx.fillStyle = '#fff3c4';
  ctx.font = 'bold 18px "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(COPY.REST_ART_LINE, w / 2, h - 21);
}

/* ==================== 2. 合照攝影棚控制器（5 姿勢＋PNG 匯出） ==================== */
export class StudioController {
  constructor({ onExport } = {}) {
    this.onExport = onExport || (() => {});
    this.modal = document.getElementById('modal-studio');
    this.canvas = document.getElementById('studio-canvas');
    this.posesEl = document.getElementById('studio-poses');
    this.exportBtn = document.getElementById('btn-studio-export');
    this.shareBtn = document.getElementById('btn-studio-share');
    this.selectedPose = STUDIO_POSES[0].id;
    this.context = { mode: 'standard', score: null, timeSec: null, grade: null };
    this.renderer = null; this.photoScene = null; this.camera = null; this.charRoot = null;
    this._onExportClick = () => this.exportPng();
    this._onShareClick = () => this.sharePhoto();
    if (this.exportBtn) this.exportBtn.addEventListener('click', this._onExportClick);
    if (this.shareBtn) this.shareBtn.addEventListener('click', this._onShareClick);
    this._init3DStudio();
  }

  _init3DStudio() {
    const THREE = window.THREE;
    if (!THREE || !this.canvas) return;
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: false, preserveDrawingBuffer: true });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.setSize(720, 450, false);
      if (this.renderer.outputColorSpace !== undefined) this.renderer.outputColorSpace = THREE.SRGBColorSpace || this.renderer.outputColorSpace;
      if (this.renderer.toneMapping !== undefined) { this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.12; }
      this.photoScene = new THREE.Scene();
      this.photoScene.background = new THREE.Color(0x493716);
      this.photoScene.fog = new THREE.Fog(0x493716, 12, 27);
      this.camera = new THREE.PerspectiveCamera(34, 720 / 450, 0.1, 60);
      this.camera.position.set(5.4, 3.5, 9.5); this.camera.lookAt(0, 1.25, 0);
      this.photoScene.add(new THREE.HemisphereLight(0xffe7b2, 0x343020, 2.0));
      const key = new THREE.DirectionalLight(0xfff0c9, 2.2); key.position.set(-4, 8, 6); this.photoScene.add(key);
      const rim = new THREE.PointLight(0xffb52e, 1.2, 18); rim.position.set(3, 4, -3); this.photoScene.add(rim);
      const mat = (color, roughness=0.85) => new THREE.MeshStandardMaterial({ color, roughness, flatShading: true });
      const floor = new THREE.Mesh(new THREE.BoxGeometry(15, .18, 11), mat(0x8a8068)); floor.position.set(0,-.12,0); this.photoScene.add(floor);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(15,6,.18), mat(0xaaa99c)); wall.position.set(0,2.8,-4.8); this.photoScene.add(wall);
      // 黃光天花燈與 OHT 鐵軌
      for (let x=-5.5; x<=5.5; x+=2.75) { const lamp=new THREE.Mesh(new THREE.BoxGeometry(1.8,.08,.38), new THREE.MeshBasicMaterial({color:0xffd47a})); lamp.position.set(x,5.35,-1.8); this.photoScene.add(lamp); }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(12,.16,.22), mat(0x555b60)); rail.position.set(0,4.55,-2.3); this.photoScene.add(rail);
      const rail2 = new THREE.Mesh(new THREE.BoxGeometry(.16,.16,4.2), mat(0x555b60)); rail2.position.set(-3.6,4.55,-.25); this.photoScene.add(rail2);
      // 後景 EUV 設備外觀，採遊戲化通用設備造型，不顯示廠牌或型號
      const machine = new THREE.Group(); machine.position.set(-2.35,0,-2.65); this.photoScene.add(machine);
      const shell= new THREE.Mesh(new THREE.BoxGeometry(4.0,3.25,1.65),mat(0xd8d8d0)); shell.position.y=1.65; machine.add(shell);
      const dark= new THREE.Mesh(new THREE.BoxGeometry(2.45,2.25,.08),mat(0x343b40)); dark.position.set(.12,1.75,.87); machine.add(dark);
      const windowGlow=new THREE.Mesh(new THREE.BoxGeometry(1.55,1.45,.035),new THREE.MeshBasicMaterial({color:0x6b5938})); windowGlow.position.set(.12,1.78,.925); machine.add(windowGlow);
      const top= new THREE.Mesh(new THREE.BoxGeometry(4.25,.28,1.8),mat(0xeeeeE6)); top.position.y=3.3; machine.add(top);
      for (let x of [-1.65,1.65]) { const col=new THREE.Mesh(new THREE.BoxGeometry(.38,3.55,1.85),mat(0xe7e7df)); col.position.set(x,1.75,0); machine.add(col); }
      const portMat=mat(0x68747a); for (let x of [-1.25,-.15,.95]) { const port=new THREE.Mesh(new THREE.BoxGeometry(.72,.72,.58),portMat); port.position.set(x,.48,1.12); machine.add(port); }
      const signal=new THREE.Mesh(new THREE.CylinderGeometry(.1,.1,.58,8),mat(0x292c2e)); signal.position.set(1.72,3.65,.35); machine.add(signal);
      const red=new THREE.Mesh(new THREE.SphereGeometry(.13,8,6),new THREE.MeshBasicMaterial({color:0xff423b})); red.position.set(1.72,3.98,.35); machine.add(red);
      // 暫存架與 FOUP
      const rack=new THREE.Group(); rack.position.set(3.3,0,-2.7); this.photoScene.add(rack);
      for(let y of [.7,1.65,2.6]) { const shelf=new THREE.Mesh(new THREE.BoxGeometry(1.9,.09,.75),mat(0x59636a)); shelf.position.y=y; rack.add(shelf); for(let x of [-.62,0,.62]) { const pod=new THREE.Mesh(new THREE.BoxGeometry(.43,.58,.48),mat(0xd8e2e4)); pod.position.set(x,y+.34,0); rack.add(pod); const window=new THREE.Mesh(new THREE.BoxGeometry(.28,.28,.025),mat(0x5b9ca7)); window.position.set(x,y+.34,.25); rack.add(window); } }
      // 無塵桌、工具與推車
      const desk=new THREE.Mesh(new THREE.BoxGeometry(2.5,.16,1.0),mat(0xb9c0bf)); desk.position.set(3.0,.95,1.2); this.photoScene.add(desk);
      const legs=mat(0x59636a); for(let x of [2.0,4.0]) for(let z of [.85,1.55]) { const leg=new THREE.Mesh(new THREE.BoxGeometry(.09,.95,.09),legs); leg.position.set(x,.45,z); this.photoScene.add(leg); }
      for(let i=0;i<4;i++){ const tool=new THREE.Mesh(new THREE.BoxGeometry(.12,.08,.55),mat(i%2?0x9b7950:0x647d86)); tool.position.set(2.25+i*.42,1.08,1.12); this.photoScene.add(tool); }
      // 防靜電地板格線
      const gridMat=new THREE.LineBasicMaterial({color:0xc9b98d,transparent:true,opacity:.3});
      for(let x=-7;x<=7;x+=1) { const g=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x,.002,-5),new THREE.Vector3(x,.002,5)]); this.photoScene.add(new THREE.Line(g,gridMat)); }
      for(let z=-5;z<=5;z+=1) { const g=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-7,.003,z),new THREE.Vector3(7,.003,z)]); this.photoScene.add(new THREE.Line(g,gridMat)); }
      this.machineGroup = machine;
      // 最高分紀念牌會一起烘進照片，方便玩家直接分享戰績。
      this.photoInfoCanvas=document.createElement('canvas'); this.photoInfoCanvas.width=640; this.photoInfoCanvas.height=150;
      this.photoInfoCtx=this.photoInfoCanvas.getContext('2d');
      this.photoInfoTexture=new THREE.CanvasTexture(this.photoInfoCanvas);
      this.photoInfoTexture.minFilter=THREE.LinearFilter;
      const infoPlane=new THREE.Mesh(new THREE.PlaneGeometry(3.25,.76),new THREE.MeshBasicMaterial({map:this.photoInfoTexture,transparent:true,side:THREE.DoubleSide}));
      infoPlane.position.set(-3.05,.78,2.1); infoPlane.rotation.y=.12; this.photoScene.add(infoPlane);
      this.photoInfoPlane=infoPlane;
    } catch (e) { console.warn('[Studio] 3D preview init failed',e); this.renderer=null; }
  }

  open(ctx = {}) {
    this.context = { mode: ctx.mode || 'standard', score: ctx.score !== undefined ? ctx.score : null, timeSec: ctx.timeSec !== undefined ? ctx.timeSec : null, grade: ctx.grade || null };
    this._renderPoseButtons(); this.render();
    if (this.modal) this.modal.classList.remove('hidden');
    requestAnimationFrame(() => { if(this.renderer) this.renderer.render(this.photoScene,this.camera); });
  }
  close() { if (this.modal) this.modal.classList.add('hidden'); }

  _renderPoseButtons() {
    if (!this.posesEl) return;
    this.posesEl.innerHTML='';
    STUDIO_POSES.forEach(p=>{ const b=document.createElement('button'); b.type='button'; b.className=`pose-btn${p.id===this.selectedPose?' active':''}`; b.textContent=p.label; b.addEventListener('click',()=>{ this.selectedPose=p.id; audio.playSfx('click'); this._renderPoseButtons(); this.render(); }); this.posesEl.appendChild(b); });
  }

  _applyPose() {
    if (!this.charRoot) return;
    const refs=this.charRoot.userData?.animRefs; if(!refs) return;
    refs.leftArm.rotation.set(0,0,0); refs.rightArm.rotation.set(0,0,0); refs.head.rotation.set(0,0,0);
    const pose=this.selectedPose;
    if(pose==='salute'){ refs.rightArm.rotation.z=-2.35; refs.rightArm.rotation.x=-.25; }
    if(pose==='victory'){ refs.leftArm.rotation.z=2.25; refs.rightArm.rotation.z=-2.25; }
    if(pose==='tired'){ refs.head.rotation.x=.24; refs.leftArm.rotation.z=.5; refs.rightArm.rotation.z=-.5; }
    if(pose==='repair'){ refs.rightArm.rotation.z=-1.15; refs.rightArm.rotation.x=-.8; this.charRoot.rotation.y=-.35; }
    if(pose==='cheer'){ refs.leftArm.rotation.z=2.65; refs.rightArm.rotation.z=-2.65; refs.head.rotation.z=.12; }
    if(pose==='heart'){ refs.leftArm.rotation.z=1.05; refs.rightArm.rotation.z=-1.05; refs.leftArm.rotation.x=-.55; refs.rightArm.rotation.x=-.55; refs.head.rotation.z=.08; }
    if(pose==='dab'){ refs.leftArm.rotation.z=2.5; refs.rightArm.rotation.z=-.35; refs.rightArm.rotation.x=-1.15; refs.head.rotation.z=-.22; this.charRoot.rotation.y=.28; }
    if(pose==='team'){ refs.leftArm.rotation.z=1.9; refs.rightArm.rotation.z=-.25; refs.head.rotation.y=.18; this.charRoot.rotation.y=-.18; }
    if(pose!=='repair' && pose!=='dab' && pose!=='team') this.charRoot.rotation.y=0;
  }

  render() {
    if (!this.canvas) return;
    const THREE=window.THREE;
    if(this.renderer && THREE && this.photoScene){
      if(this.charRoot){ this.photoScene.remove(this.charRoot); this.charRoot.traverse(o=>{if(o.geometry)o.geometry.dispose();}); }
      const save=getSave();
      this.charRoot=buildCharacter3D({charId:save.selectedChar,suitId:save.selectedSuit,equippedAccs:save.equippedAccs||{}});
      this.charRoot.position.set(.55,0,1.05); this.charRoot.scale.setScalar(1.12); this.photoScene.add(this.charRoot); this._applyPose();
      this.camera.position.set(5.4,3.5,9.5); this.camera.lookAt(.2,1.55,-.1);
      if(this.photoInfoCtx && this.photoInfoTexture){
        const c=this.photoInfoCtx, w=this.photoInfoCanvas.width, h=this.photoInfoCanvas.height, save=getSave();
        const isEndless=this.context.mode==='endless';
        const best=isEndless?save.stats.bestEndlessScore:save.stats.bestStdScore; const score=Math.max(Number(best||0),Number(this.context.score||0));
        const grade=this.context.grade || save.stats.bestStdGrade || 'I';
        c.clearRect(0,0,w,h); c.fillStyle='rgba(24,17,7,.92)'; c.strokeStyle='#f4c85c'; c.lineWidth=7;
        c.fillRect(5,5,w-10,h-10); c.strokeRect(5,5,w-10,h-10);
        c.fillStyle='#ffe08a'; c.font='bold 34px sans-serif'; c.fillText('黃光值班大作戰｜值班紀念',28,52);
        c.fillStyle='#ffffff'; c.font='bold 27px sans-serif'; c.fillText(`${isEndless?'無盡模式最高分':'標準模式最高分'}  ${Number(score||0).toLocaleString()} 分`,28,101);
        c.fillStyle='#8df0ad'; c.font='bold 22px sans-serif'; c.fillText(isEndless?'KEEP THE SHIFT ALIVE':`考績 ${grade}`,w-245,132);
        this.photoInfoTexture.needsUpdate=true;
      }
      this.renderer.render(this.photoScene,this.camera);
      return;
    }
    // WebGL 不可用時，沿用原本 2D 攝影棚繪製。
    const ctx=this.canvas.getContext('2d'); if(!ctx)return;
    const w=this.canvas.width,h=this.canvas.height; const bg=ctx.createLinearGradient(0,0,0,h); bg.addColorStop(0,'#493716');bg.addColorStop(1,'#140e04');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#ddd9cc';ctx.fillRect(55,90,290,220);ctx.fillStyle='#20282c';ctx.fillRect(105,135,190,140);
    const save=getSave(); const {def,charDef,suit}=getActiveCharSpec();
    drawCharacter2D(ctx,{x:470,y:300,scale:1.75,charDef:charDef||def,suitDef:suit,equippedAccs:save.equippedAccs||{},pose:this.selectedPose});
  }

  _photoBlob(){ return new Promise(resolve=>this.canvas.toBlob(resolve,'image/png')); }
  async exportPng() {
    if(!this.canvas)return; this.render();
    try{ const {def}=getActiveCharSpec(); const a=document.createElement('a');a.href=this.canvas.toDataURL('image/png');a.download=`黃光值班大作戰_${def.name}_${this.selectedPose}.png`;document.body.appendChild(a);a.click();a.remove();
      const s=getSave();s.stats.photosExported=(s.stats.photosExported||0)+1;persistSave();const unlocked=checkProgressAchievements();audio.playSfx('success');this.onExport(unlocked);
    }catch(err){console.warn('[Studio] export failed',err);audio.playSfx('fail');}
  }
  async sharePhoto(){
    try{ this.render(); const blob=await this._photoBlob(); if(!blob)throw new Error('無法建立照片'); const {def}=getActiveCharSpec(); const file=new File([blob],`黃光值班合照_${def.name}.png`,{type:'image/png'});
      if(navigator.canShare && navigator.canShare({files:[file]}) && navigator.share){
        await navigator.share({title:'黃光值班大作戰｜值班合照',text:this._shareCaption(),files:[file]});
      } else if(navigator.clipboard?.write && window.ClipboardItem){
        await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
        if(navigator.clipboard.writeText) await navigator.clipboard.writeText(this._shareCaption()).catch(()=>{});
        showShareToast('最高分合照已複製，可以直接貼到聊天或社群！');
      } else {
        if(navigator.clipboard?.writeText) await navigator.clipboard.writeText(this._shareCaption()).catch(()=>{});
        this.exportPng(); showShareToast('已匯出合照，分享文案也已複製');
      }
      audio.playSfx('success');
    }catch(err){ if(err.name!=='AbortError'){console.warn('[Studio] share failed',err);this.exportPng();} }
  }
  _shareCaption(){ const save=getSave();const best=this.context.mode==='endless'?save.stats.bestEndlessScore:save.stats.bestStdScore;const score=Math.max(Number(best||0),Number(this.context.score||0));return `我在《黃光值班大作戰》留下值班紀念！${this.context.mode==='endless'?'無盡模式':'標準模式'}最高紀錄：${Number(score||0).toLocaleString()} 分。一起來值班！`; }
  dispose(){if(this.exportBtn)this.exportBtn.removeEventListener('click',this._onExportClick);if(this.shareBtn)this.shareBtn.removeEventListener('click',this._onShareClick);if(this.renderer)this.renderer.dispose();}
}

function showShareToast(message){ const el=document.getElementById('game-toast'); if(el){el.textContent=message;el.classList.remove('hidden');setTimeout(()=>el.classList.add('hidden'),1800);} }
