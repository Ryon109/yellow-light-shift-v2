/* =====================================================================
   黃光值班大作戰 v0.68 — 每日挑戰任務、FAB 福利社（扭蛋幣去處）與無盡換班 Buff
   ===================================================================== */

export const DAILY_QUEST_POOL = [
  // 基礎進度型（抽 1）
  { id: 'solve_12',   group: 0, type: 'solve',   target: 12, reward: 120, title: '現場救火隊',   desc: '累計排除 12 個機台 Alarm' },
  { id: 'swipe_3',    group: 0, type: 'swipe',   target: 3,  reward: 110, title: '拒接達人',     desc: '累計滑掉 3 次緊急干擾來電' },
  { id: 'dream_5',    group: 0, type: 'smash',   target: 5,  reward: 120, title: '夢裡紓壓',     desc: '在夢境小房間砸飛 5 個物件' },
  // 技術操作型（抽 1）
  { id: 'perfect_3',  group: 1, type: 'perfect', target: 3,  reward: 150, title: '手速零誤差',   desc: '累計達成 3 次速解 PERFECT' },
  { id: 'urgent_3',   group: 1, type: 'urgent',  target: 3,  reward: 160, title: '急件剋星',     desc: '累計排除 3 個紅燈急件 Alarm' },
  { id: 'combo_10',   group: 1, type: 'combo',   target: 10, reward: 150, title: '進入 FEVER',   desc: '單局達成 10 連擊 Combo', maxMode: true },
  // 班別挑戰型（抽 1）
  { id: 'std_clear',  group: 2, type: 'clear',   target: 1,  reward: 150, title: '準時刷卡下哨', desc: '標準模式成功下哨 1 次' },
  { id: 'endless_60', group: 2, type: 'endless', target: 60, reward: 180, title: '無盡換班考驗', desc: '無盡模式撐滿 60 秒並完成換班', maxMode: true }
];

export const DAILY_ALL_BONUS = { coins: 150, cs: 1 };

export function getTodayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function hashDate(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getDailyDefsForDate(dateKey) {
  const seed = hashDate(dateKey);
  return [0, 1, 2].map(g => {
    const groupItems = DAILY_QUEST_POOL.filter(q => q.group === g);
    return groupItems[(seed + g * 7) % groupItems.length];
  });
}

export function ensureDailyState(save,random=Math.random) {
  const today = getTodayKey();
  const defs = getDailyDefsForDate(today);
  if (!save.daily || save.daily.date !== today) {
    save.daily = {
      date: today,
      allClaimed: false,
      ticketRoll: random()<.30,
      quests: defs.map(d => ({ id: d.id, progress: 0, claimed: false }))
    };
  }
  // Repair only damaged rows. Preserve valid progress and all prior claims.
  const d=save.daily, rows=Array.isArray(d.quests)?d.quests:[];
  if(rows.length!==3 || defs.some((def,i)=>rows[i]?.id!==def.id || !Number.isFinite(rows[i].progress))){
    d.quests=defs.map((def,i)=>{
      const q=rows.find(row=>row?.id===def.id) || (rows[i]?.id ? null : rows[i]);
      return {id:def.id, progress:Math.max(0,Math.min(def.target,Number(q?.progress)||0)), claimed:!!q?.claimed};
    });
  }
  if(!d.allClaimed && typeof d.ticketRoll!=='boolean')d.ticketRoll=random()<.30;
  return { state: d, defs };
}

export function trackDailyProgress(save, type, amount = 1) {
  const { state, defs } = ensureDailyState(save);
  let changed = false;
  state.quests.forEach((q, idx) => {
    const def = defs[idx];
    if (!def || def.type !== type || q.claimed) return;
    const prev = q.progress || 0;
    const next = def.maxMode ? Math.max(prev, amount) : prev + amount;
    if (next !== prev) {
      q.progress = Math.min(def.target, next);
      changed = true;
    }
  });
  return changed;
}

export function hasClaimableDaily(save) {
  const { state, defs } = ensureDailyState(save);
  const anyQuest = state.quests.some((q, i) => !q.claimed && q.progress >= defs[i].target);
  const allDone = state.quests.every((q, i) => q.progress >= defs[i].target);
  return anyQuest || (allDone && !state.allClaimed);
}

// Grant coins, CS and a possible shared blindbox ticket as one idempotent update.
export function claimDailyAll(save,random=Math.random){
 const {state,defs}=ensureDailyState(save,random);if(state.allClaimed||!state.quests.every((q,i)=>q.progress>=defs[i].target))return null;
 const ticket=typeof state.ticketRoll==='boolean'?state.ticketRoll:random()<.30;
 state.ticketRoll=ticket;state.ticketAwarded=ticket;state.allClaimed=true;
 save.coins=Math.max(0,Number(save.coins)||0)+DAILY_ALL_BONUS.coins;
 save.csSupport=Math.max(0,Number(save.csSupport)||0)+DAILY_ALL_BONUS.cs;
 if(ticket)save.blindbox.tickets=Math.min(99999,(Number(save.blindbox.tickets)||0)+1);
 return {ticket,coins:DAILY_ALL_BONUS.coins,cs:DAILY_ALL_BONUS.cs}
}
/* ==================== FAB 福利社（消耗多餘扭蛋幣） ==================== */
export const SHOP_CONSUMABLES = [
  { id: 'cs_pack',     icon: '🛠️', name: '原廠 CS 支援 ×1', cost: 150, desc: '直接補充跨局 CS 支援庫存 +1，危急時秒解 3 個警報。' },
  { id: 'coffee',      icon: '☕', name: '超商特大杯冰美式', cost: 80,  desc: '【下局生效】所有小遊戲限時 +1.0 秒（限帶 1 杯）。', singleUse: true },
  { id: 'guaiguai',    icon: '🟩', name: '機台綠色乖乖',     cost: 100, desc: '【下局生效】整局妥善率消耗降低 15%（限放 1 包）。', singleUse: true },
  { id: 'charm',       icon: '🧿', name: '班頭護身符',       cost: 120, desc: '【下局生效】值班輪盤必避開負面事件（地震／手臭／長官）。', singleUse: true },
  { id: 'star_ticket', icon: '⭐', name: '角色升星訓練券',   cost: 600, desc: '立即幫「目前出勤中的夥伴」升 +1★（上限 5★，免抽重複）。' }
];

export const SHOP_UPGRADES = [
  {
    id: 'shoes',
    icon: '👟',
    name: '人體工學無塵鞋',
    costs: [300, 600, 1000, 1500, 2200],
    effectText: lv => `Combo 衰減時間延長 +${lv * 8}%`
  },
  {
    id: 'headset',
    icon: '🎧',
    name: '特製降噪耳機',
    costs: [300, 600, 1000, 1500, 2200],
    effectText: lv => `干擾來電間隔延長 +${lv * 6}%`
  },
  {
    id: 'pm',
    icon: '🔧',
    name: '機台定期 PM 保養',
    costs: [400, 800, 1200, 1800, 2500],
    effectText: lv => `每次排除警報額外回復 +${(lv * 0.5).toFixed(1)}% 妥善率`
  }
];

export function getUpgradeEffects(save) {
  const u = save.shopUpgrades || {};
  const shoes = Math.min(5, Math.max(0, Number(u.shoes) || 0));
  const headset = Math.min(5, Math.max(0, Number(u.headset) || 0));
  const pm = Math.min(5, Math.max(0, Number(u.pm) || 0));
  return {
    comboDecayMult: 1 + shoes * 0.08,
    distIntervalMult: 1 + headset * 0.06,
    extraHealPerClear: pm * 0.5
  };
}

/* ==================== 無盡模式：每 60 秒換班 Roguelike Buff ==================== */
export const ENDLESS_SHIFT_NAMES = ['早班', '小夜班', '大夜班', '跨日爆肝班', '極限連班'];

export const ENDLESS_BUFFS = [
  { id: 'iced_coffee', icon: '☕', name: '冰美式續命',   desc: '所有小遊戲限時永久 +1.5 秒' },
  { id: 'outsource',   icon: '📦', name: '工單外包',     desc: '幫手道具掉落率永久 +18%' },
  { id: 'handover',    icon: '✨', name: '神仙交接',     desc: '立刻回復 30% 妥善率，並秒消 1 個 Alarm' },
  { id: 'overtime',    icon: '🔥', name: '高壓加班',     desc: '妥善率消耗 +20%，但所有獲得分數 ×1.45' },
  { id: 'gold_hands',  icon: '⚡', name: '黃金手速',     desc: '速解 PERFECT 額外 +300 分，每層 Combo +60 分' },
  { id: 'call_center', icon: '📞', name: 'Call Center',  desc: '立刻獲得 Call MAE ×1 與 分紅補血 ×1' },
  { id: 'iron_liver',  icon: '🛡️', name: '鐵打的肝',     desc: '機台妥善率每秒消耗永久減少 18%' }
];

export function rollEndlessBuffChoices(count = 3) {
  const pool = ENDLESS_BUFFS.slice();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}
