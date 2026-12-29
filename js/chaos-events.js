/* =====================================================================
   黃光值班大作戰 v0.69 — 局內高隨機性事件引擎
   包含：小遊戲突變詞綴、OHT 神秘盲盒、廠區壓降、乖乖顯靈、同事串場、
         二選一誘惑彈窗、最後 15 秒交接變數、下哨三選一分紅刮刮樂
   ===================================================================== */

export const MG_MUTATIONS = [
  { id: 'golden',  badge: '✨ 黃金急件', desc: '限時 -0.8s，過關分數 ×3 且必掉道具', timeDelta: -0.8, scoreMult: 3.0, guaranteeDrop: true },
  { id: 'quake',   badge: '🫨 餘震晃動', desc: '機台微震！過關額外 +300 分',         timeDelta: 0,    bonusScore: 300 },
  { id: 'flicker', badge: '⚡ 接觸不良', desc: '面板閃爍！過關額外回復 +5% 妥善率',   timeDelta: 0,    bonusHeal: 5 },
  { id: 'bogo',    badge: '🎁 買一送一', desc: '過關順手多消場上 1 個 Alarm',         timeDelta: 0,    extraClear: 1 }
];

export function rollMutation(elapsed = 0, rng = Math.random) {
  if (elapsed < 5 || rng() >= 0.24) return null;
  return MG_MUTATIONS[Math.floor(rng() * MG_MUTATIONS.length)];
}

export function rollOhtMysteryBox(rng = Math.random) {
  const r = rng();
  if (r < 0.40) return { id: 'gold_wafer', icon: '🪙', title: '黃金晶圓', desc: 'OHT 掉出極品黃金晶圓！+1,500 分＋妥善率 +15%' };
  if (r < 0.75) return { id: 'boba',       icon: '🧋', title: '偷渡珍奶', desc: '學長用 OHT 偷運珍奶！隨機獲得 2 顆幫手道具' };
  return { id: 'jammed', icon: '💥', title: '卡料爛貨', desc: '糟了！盲盒卡料當場多炸出 1 個紅燈急件！' };
}

export const CAMEO_EVENTS = [
  { id: 'alin', icon: '🐱', name: '阿霖路過',     text: '「這顆我順手幫你按掉囉！」自動消除 1 個 Alarm' },
  { id: 'rong', icon: '🦕', name: '榮哥路過',     text: '「辛苦啦，拿去買飲料！」獲得 +30 🪙' },
  { id: 'wang', icon: '🐶', name: '旺哥路過',     text: '「先喘口氣，這 3 秒我幫你頂著！」妥善率暫停下降 3 秒' },
  { id: 'atu',  icon: '👴', name: '凸槌阿塗路過', text: '「欸我碰一下…怎麼警報換位置了？」警報順序隨機洗牌！' },
  { id: 'dd',   icon: '🕶️', name: 'DD 突擊盯場', text: '盯場 8 秒：不失誤發 +500 分獎金，失誤多扣 6% 妥善率！' }
];

export function rollCameo(activeCharId, rng = Math.random) {
  const pool = CAMEO_EVENTS.filter(c => c.id !== activeCharId);
  return pool[Math.floor(rng() * pool.length)];
}

export const TEMPTATION_EVENTS = [
  {
    id: 'help_senior',
    badge: '職場誘惑',
    title: '🙋 學長求救：幫扛隔壁機台？',
    body: '「兄弟救命，我先去刷餐！幫我扛一下隔壁機台好不好？」',
    riskLabel: '💪 幫扛（+1 急件，本局分數 ×1.25 ＋30 🪙）',
    safeLabel: '🙈 裝死沒聽到（平安無事，Combo 條減半）'
  },
  {
    id: 'rush_boba',
    badge: '職場誘惑',
    title: '🧋 製造部偷塞飲料求插隊',
    body: '「拜託先跑我們這批急件啦！這杯全糖珍奶請你！」',
    riskLabel: '🧋 收下插隊（+1 道具 ＋400 分，妥善率 -8%）',
    safeLabel: '📋 照排程來（穩健作業，妥善率 +5%）'
  }
];

export function rollTemptation(rng = Math.random) {
  return TEMPTATION_EVENTS[Math.floor(rng() * TEMPTATION_EVENTS.length)];
}

export const FINAL_15_EVENTS = [
  { id: 'early_relief', icon: '🌤️', name: '下一班提早來接', desc: '最後 15 秒妥善率消耗減半！' },
  { id: 'final_rush',   icon: '🔥', name: '全線最後衝刺',   desc: '最後 15 秒分數 ×2，但警報加速連發！' },
  { id: 'calm_tool',    icon: '🍀', name: '設備突然乖了',   desc: '6 秒內暫停產出新 Alarm！' }
];

export function rollFinal15(rng = Math.random) {
  return FINAL_15_EVENTS[Math.floor(rng() * FINAL_15_EVENTS.length)];
}

export function rollScratchPrizes(rng = Math.random) {
  const pool = [
    { id: 'c120', icon: '💰', label: '+120 🪙', coins: 120, cs: 0 },
    { id: 'cs1',  icon: '🛠️', label: 'CS 支援 ×1', coins: 0, cs: 1 },
    { id: 'c60',  icon: '🪙', label: '+60 🪙', coins: 60, cs: 0 },
    { id: 'c30',  icon: '🪙', label: '+30 🪙', coins: 30, cs: 0 },
    { id: 'praise', icon: '👏', label: '主管口頭嘉獎', coins: 0, cs: 0 }
  ];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3);
}
