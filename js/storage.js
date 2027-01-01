import {sanitizeShiftFate} from './shift-fate.js';
import {sanitizeBlindbox} from './blindbox-state.js';
import {encodeSave,decodeSave} from './save-codec.js';
/* =====================================================================
   黃光值班大作戰 v2.0.0 — safeStorage、存檔管理、舊版遷移預留與繼承碼
   ===================================================================== */
import {
  APP_VERSION,
  GAME_RULES,
  MIGRATION_COMPENSATION_COINS,
  CHARACTERS,
  SUIT_COLORS,
  MINIGAMES, evaluateGrade, ACHIEVEMENTS
} from './config.js';

const SAVE_KEY = 'yls_save_v2';
const _memStore = {};

export const safeStorage = {
  getItem(key) {
    try {
      const v = window.localStorage.getItem(key);
      if (v !== null) return v;
    } catch (_) { /* 沙盒環境退回記憶體 */ }
    return Object.prototype.hasOwnProperty.call(_memStore, key) ? _memStore[key] : null;
  },
  setItem(key, val) {
    const str = String(val);
    _memStore[key] = str;
    try {
      window.localStorage.setItem(key, str);return true;
    } catch (_) { /* 沙盒環境僅寫入記憶體 */ }
  },
  removeItem(key) {
    delete _memStore[key];
    try {
      window.localStorage.removeItem(key);
    } catch (_) {}
  }
};

export function createDefaultSave() {
  return {
    version: APP_VERSION,
    coins: 0,
    csSupport: 0,
    crewPity: { character: 0, sr: 0, ur: 0 },
    honorCelebrated: false,
    shiftDiary: [],
    seenChangelogVersion: '',
    claimedMigrationV2: false,
    muted: false,
    musicVolume: 16,
    effectsVolume: 42,
    selectedChar: 'rookie',
    selectedSuit: 'suit_white',
    equippedAccs: {}, // { head, face, chest, back, waist, hand }
    unlockedChars: { rookie: 1 }, // charId -> stars (1..5)
    unlockedSuits: ['suit_white'],
    unlockedAccs: [],
    training: [], shift:null,
    blindbox: sanitizeBlindbox(null),
    newYearPity:0,
    powerSaving:false,
    shiftFate: null,
    daily: null,
    shopUpgrades: { shoes: 0, headset: 0, pm: 0 },
    nextShiftBuffs: { coffee: false, guaiguai: false, charm: false },
    achievements: {}, // achId -> timestamp
    stats: {
      plays: 0,
      clears: 0,
      bestStdScore: 0,
      bestClearedScore: 0,
      bestStdGrade: 'I',
      bestEndlessScore: 0,
      bestEndlessTime: 0,
      maxCombo: 0,
      charTaps: 0,
      photosExported: 0
    }
  };
}

/**
 * 預留舊版存檔自動遷移接口（只讀不刪舊 Key，安全不遺失）。
 * 若日後確認舊版 localStorage Key，可直接填入 LEGACY_KEYS 並對應欄位。
 */
const LEGACY_KEYS = [];

function tryMigrateLegacyData(save) {
  for (const key of LEGACY_KEYS) {
    const raw = safeStorage.getItem(key);
    if (!raw) continue;
    try {
      const old = JSON.parse(raw);
      if (typeof old.coins === 'number' && old.coins > 0) save.coins += Math.floor(old.coins);
      if (typeof old.csSupport === 'number' && old.csSupport > 0) save.csSupport += Math.floor(old.csSupport);
    } catch (_) {}
  }
  return save;
}

function sanitizeSave(parsed) {
  const base = createDefaultSave();
  if (!parsed || typeof parsed !== 'object') return base;

  const merged = {
    ...base,
    ...parsed,
    musicVolume: Number.isFinite(Number(parsed.musicVolume)) ? Math.max(0, Math.min(100, Number(parsed.musicVolume))) : 16,
    effectsVolume: Number.isFinite(Number(parsed.effectsVolume)) ? Math.max(0, Math.min(100, Number(parsed.effectsVolume))) : 42,
    shiftDiary: Array.isArray(parsed.shiftDiary)?parsed.shiftDiary.slice(0,50):[],
    version: APP_VERSION,
    coins: Math.max(0, Math.floor(Number(parsed.coins) || 0)),
    csSupport: Math.max(0, Math.floor(Number(parsed.csSupport) || 0)),
    crewPity: Object.fromEntries(Object.entries({character: 3, sr: 19, ur: 49}).map(([k,max]) => [k, Math.min(max, Math.max(0, Math.floor(Number(parsed.crewPity?.[k]) || 0)))])),
    equippedAccs: parsed.equippedAccs && typeof parsed.equippedAccs === 'object' ? { ...parsed.equippedAccs } : {},
    unlockedChars: { rookie: 1, ...(parsed.unlockedChars || {}) },
    unlockedSuits: Array.from(new Set(['suit_white', ...(Array.isArray(parsed.unlockedSuits) ? parsed.unlockedSuits : [])])),
    unlockedAccs: Array.from(new Set(Array.isArray(parsed.unlockedAccs) ? parsed.unlockedAccs : [])),
    blindbox: sanitizeBlindbox(parsed.blindbox),
    newYearPity:Math.max(0,Math.min(59,Math.floor(Number(parsed.newYearPity)||0))),
    powerSaving:parsed.powerSaving===true,
    shiftFate: sanitizeShiftFate(parsed.shiftFate,parsed.shift,parsed.shiftDiary),
    daily: parsed.daily && typeof parsed.daily === 'object' ? parsed.daily : null,
    shopUpgrades: { shoes: Math.min(5, Math.max(0, Math.floor(Number(parsed.shopUpgrades?.shoes) || 0))), headset: Math.min(5, Math.max(0, Math.floor(Number(parsed.shopUpgrades?.headset) || 0))), pm: Math.min(5, Math.max(0, Math.floor(Number(parsed.shopUpgrades?.pm) || 0))) },
    nextShiftBuffs: { coffee: Boolean(parsed.nextShiftBuffs?.coffee), guaiguai: Boolean(parsed.nextShiftBuffs?.guaiguai), charm: Boolean(parsed.nextShiftBuffs?.charm) },
    achievements: parsed.achievements && typeof parsed.achievements === 'object' ? { ...parsed.achievements } : {},
    stats: { ...base.stats, ...(parsed.stats || {}) }
  };

  if (!merged.unlockedChars[merged.selectedChar]) merged.selectedChar = 'rookie';
  if (!merged.unlockedSuits.includes(merged.selectedSuit)) merged.selectedSuit = 'suit_white';
  merged.training=MINIGAMES.filter(m=>Array.isArray(parsed.training)&&parsed.training.includes(m.id)).map(m=>m.id);
  if(!merged.shift||!Array.isArray(merged.shift.alarms)||!merged.shift.items||!['standard','endless'].includes(merged.shift.mode)||!merged.unlockedChars[merged.shift.charId]||!Number.isFinite(merged.shift.elapsed))merged.shift=null;
  merged.stats.bestClearedScore = Math.max(0, Math.floor(Number(merged.stats.bestClearedScore) || 0));
  if (!merged.stats.bestClearedScore && merged.stats.clears > 0 && merged.stats.bestStdGrade !== 'I') {
    merged.stats.bestClearedScore = merged.stats.bestStdScore;
  }
  merged.stats.bestStdGrade = merged.stats.bestClearedScore > 0
    ? evaluateGrade(merged.stats.bestClearedScore, true).grade
    : 'I';
  return merged;
}

let _save = null;

export function loadSave() {
  const raw = safeStorage.getItem(SAVE_KEY);
  if (raw) {
    try {
      _save = sanitizeSave(JSON.parse(raw));
      return _save;
    } catch (_) {}
  }
  _save = tryMigrateLegacyData(createDefaultSave());
  persistSave();
  return _save;
}

export function getSave() {
  return _save || loadSave();
}

export function persistSave() {
  if (!_save) return;
  return !!safeStorage.setItem(SAVE_KEY, JSON.stringify(_save));
}

export function claimMigrationBonus() {
  const s = getSave();
  if (s.claimedMigrationV2) return false;
  s.claimedMigrationV2 = true;
  s.coins += MIGRATION_COMPENSATION_COINS;
  persistSave();
  return true;
}

export function addCoins(amount) {
  const s = getSave();
  s.coins = Math.max(0, s.coins + Math.floor(amount));
  persistSave();
  return s.coins;
}

export function spendCoins(amount) {
  const s = getSave();
  if (s.coins < amount) return false;
  s.coins -= amount;
  persistSave();
  return true;
}

export function addCsSupport(n = 1) {
  const s = getSave();
  s.csSupport = Math.max(0, s.csSupport + n);
  persistSave();
  return s.csSupport;
}

export function consumeCsSupport() {
  const s = getSave();
  if (s.csSupport <= 0) return false;
  s.csSupport -= 1;
  persistSave();
  return true;
}

export function grantCharacter(charId) {
  const s = getSave();
  const cur = s.unlockedChars[charId] || 0;
  if (cur === 0) {
    s.unlockedChars[charId] = 1;
    persistSave();
    return { status: 'new', stars: 1, rebate: 0 };
  }
  if (cur < GAME_RULES.MAX_CHAR_STARS) {
    s.unlockedChars[charId] = cur + 1;
    persistSave();
    return { status: 'star_up', stars: cur + 1, rebate: 0 };
  }
  s.coins += GAME_RULES.DUP_MAX_STAR_REBATE;
  persistSave();
  return { status: 'max_rebate', stars: cur, rebate: GAME_RULES.DUP_MAX_STAR_REBATE };
}

export function grantSuit(suitId) {
  const s = getSave();
  if (!s.unlockedSuits.includes(suitId)) {
    s.unlockedSuits.push(suitId);
    persistSave();
    return { status: 'new', rebate: 0 };
  }
  s.coins += 30;
  persistSave();
  return { status: 'dup_rebate', rebate: 30 };
}

export function grantAccessory(accId) {
  const s = getSave();
  if (!s.unlockedAccs.includes(accId)) {
    s.unlockedAccs.push(accId);
    persistSave();
    return { status: 'new', rebate: 0 };
  }
  s.coins += 30;
  persistSave();
  return { status: 'dup_rebate', rebate: 30 };
}

export function unlockAchievement(achId) {
  const s = getSave();
  if (s.achievements[achId]) return null;
  const def = ACHIEVEMENTS.find(a => a.id === achId);
  if (!def) return null;
  s.achievements[achId] = Date.now();
  s.coins += def.reward;
  persistSave();
  return def;
}

export function checkProgressAchievements() {
  const s = getSave();
  const newlyUnlocked = [];
  const check = (cond, id) => {
    if (cond) {
      const a = unlockAchievement(id);
      if (a) newlyUnlocked.push(a);
    }
  };
  check(s.stats.plays >= 1, 'play_1');
  check(s.stats.plays >= 5, 'play_5');
  check(s.stats.plays >= 10, 'play_10');
  check(s.stats.plays >= 20, 'play_20');
  check(s.stats.clears >= 1, 'first_win');
  check(s.stats.bestClearedScore >= 12000, 'grade_s');
  check(s.stats.bestClearedScore >= 60000, 'grade_o');
  check(s.stats.maxCombo >= 12, 'combo_12');
  check(s.stats.bestEndlessTime >= 120, 'endless_2m');
  check(s.unlockedAccs.length >= 10, 'col_10');
  check(s.stats.charTaps >= 5, 'tap_char');
  check(s.stats.photosExported >= 1, 'photo_1');
  return newlyUnlocked;
}

export async function exportSaveCode() {
  // Snapshot before awaiting compression, so all fields belong to the same save.
  const snapshot=JSON.parse(JSON.stringify(getSave()));
  return encodeSave(snapshot);
}

export async function importSaveCode(code) {
  // Decode and sanitize completely before replacing the old in-memory or local save.
  const parsed=await decodeSave(code);
  const next=sanitizeSave(parsed);
  // Reading this release's notice is a device preference, independent of progression.
  if (_save?.seenChangelogVersion === APP_VERSION) next.seenChangelogVersion = APP_VERSION;
  _save=next;
  persistSave();
  return _save;
}

export function resetSave() {
  safeStorage.removeItem(SAVE_KEY);
  _save = createDefaultSave();
  persistSave();
  return _save;
}

export function getActiveCharSpec() {
  const s = getSave();
  const def = CHARACTERS.find(c => c.id === s.selectedChar) || CHARACTERS[0];
  const stars = s.unlockedChars[def.id] || 1;
  const suit = SUIT_COLORS.find(u => u.id === s.selectedSuit) || SUIT_COLORS[0];
  return { def, stars, suit, skill: def.getSkillStats(stars) };
}