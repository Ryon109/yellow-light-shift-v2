import {sanitizeLyricCues} from './lyric-timing.js';
import {sanitizeMeeting} from './meeting-record.js';
import {sanitizeShiftFate} from './shift-fate.js';
import {sanitizeBlindbox,completeSet} from './blindbox-state.js';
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

    try {
      window.localStorage.setItem(key, str);return true;
    } catch (_) { if(key!==SAVE_KEY)_memStore[key]=str;return false; }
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
    meeting:sanitizeMeeting(null),
    lyricCues:{},
    newYearPity:0,
    powerSaving:false,
    shiftFate: null,
    daily: null,
    shopUpgrades: { shoes: 0, headset: 0, pm: 0 },
    nextShiftBuffs: { coffee: false, guaiguai: false, charm: false },
    achievements: {}, // achId -> timestamp
    stats: {
      plays: 0,
      traineePlays:0,traineeClears:0,bestTraineeScore:0,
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
    shiftDiary: Array.isArray(parsed.shiftDiary)?parsed.shiftDiary.slice(0,50).map(d=>d&&typeof d==='object'&&/^這是卡比獸[?？]?$/.test(d.char)?{...d,char:'愛睏同事'}:d):[],
    version: APP_VERSION,
    coins: Math.max(0, Math.floor(Number(parsed.coins) || 0)),
    csSupport: Math.max(0, Math.floor(Number(parsed.csSupport) || 0)),
    crewPity: Object.fromEntries(Object.entries({character: 3, sr: 19, ur: 49}).map(([k,max]) => [k, Math.min(max, Math.max(0, Math.floor(Number(parsed.crewPity?.[k]) || 0)))])),
    equippedAccs: parsed.equippedAccs && typeof parsed.equippedAccs === 'object' ? { ...parsed.equippedAccs } : {},
    unlockedChars: { rookie: 1, ...(parsed.unlockedChars || {}) },
    unlockedSuits: Array.from(new Set(['suit_white', ...(Array.isArray(parsed.unlockedSuits) ? parsed.unlockedSuits : [])])),
    unlockedAccs: Array.from(new Set(Array.isArray(parsed.unlockedAccs) ? parsed.unlockedAccs : [])),
    blindbox: sanitizeBlindbox(parsed.blindbox),
    meeting:sanitizeMeeting(parsed.meeting),
    lyricCues:sanitizeLyricCues(parsed.lyricCues),
    newYearPity:Math.max(0,Math.min(59,Math.floor(Number(parsed.newYearPity)||0))),
    powerSaving:parsed.powerSaving===true,
    shiftFate: sanitizeShiftFate(parsed.shiftFate,parsed.shift,parsed.shiftDiary),
    daily: parsed.daily && typeof parsed.daily === 'object' ? parsed.daily : null,
    shopUpgrades: { shoes: Math.min(5, Math.max(0, Math.floor(Number(parsed.shopUpgrades?.shoes) || 0))), headset: Math.min(5, Math.max(0, Math.floor(Number(parsed.shopUpgrades?.headset) || 0))), pm: Math.min(5, Math.max(0, Math.floor(Number(parsed.shopUpgrades?.pm) || 0))) },
    nextShiftBuffs: { coffee: Boolean(parsed.nextShiftBuffs?.coffee), guaiguai: Boolean(parsed.nextShiftBuffs?.guaiguai), charm: Boolean(parsed.nextShiftBuffs?.charm) },
    achievements: parsed.achievements && typeof parsed.achievements === 'object' ? { ...parsed.achievements } : {},
    stats: { ...base.stats, ...(parsed.stats || {}) }
  };

  if (Number(merged.unlockedChars.awei_author)>0) merged.unlockedChars.awei_author=GAME_RULES.MAX_CHAR_STARS;
  if (!merged.unlockedChars[merged.selectedChar]) merged.selectedChar = 'rookie';
  unlockScoreSuits(merged);
  if (!merged.unlockedSuits.includes(merged.selectedSuit)) merged.selectedSuit = 'suit_white';
  merged.training=MINIGAMES.filter(m=>Array.isArray(parsed.training)&&parsed.training.includes(m.id)).map(m=>m.id);
  if(!merged.shift||!Array.isArray(merged.shift.alarms)||!merged.shift.items||!['standard','endless','trainee'].includes(merged.shift.mode)||!merged.unlockedChars[merged.shift.charId]||!Number.isFinite(merged.shift.elapsed))merged.shift=null;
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
let protectedSave=false;
let warningTimer;
function warnSave(){
  if(typeof document==='undefined'||!document.body)return;
  let notice=document.getElementById('save-warning');
  if(!notice){
    notice=document.createElement('div');notice.id='save-warning';
    notice.className='game-toast';notice.setAttribute('role','alert');
    notice.style.zIndex=10000;document.body.append(notice);
  }
  notice.textContent=protectedSave?'無法讀取舊存檔，已保留原資料。暫時無法儲存，請從「更多」匯入備份。':'無法儲存，請檢查瀏覽器權限與剩餘空間，離開前請備份存檔碼。';
  notice.hidden=false;clearTimeout(warningTimer);warningTimer=setTimeout(()=>notice.hidden=true,6000);
}

export function loadSave() {
  protectedSave=false;
  try{
    const raw=window.localStorage.getItem(SAVE_KEY);
    if(raw!==null){
      const data=JSON.parse(raw);
      if(!data || typeof data!=='object' || Array.isArray(data) || !['coins','stats','version','unlockedChars','blindbox'].some(k=>Object.hasOwn(data,k)))throw Error('invalid save');
      _save=sanitizeSave(data);
      return _save;
    }
  }catch(_){
    // Never let startup, welcome or automatic checkpoints replace unreadable data.
    protectedSave=true;_save=createDefaultSave();warnSave();return _save;
  }
  _save = tryMigrateLegacyData(createDefaultSave());
  persistSave();
  return _save;
}

export function getSave() {
  return _save || loadSave();
}

export function persistSave() {
  if (!_save) return;unlockScoreSuits(_save);
  if(protectedSave || !safeStorage.setItem(SAVE_KEY, JSON.stringify(_save))){warnSave();return false}
  if(typeof document!=='undefined')document.getElementById('save-warning')?.remove();
  return true;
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

// A local, intentionally non-secure Easter egg, never a real account credential.
export function unlockAuthorCharacter(code){
 const s=getSave(),id='awei_author';
 const pin=String(code??'').trim();let signature=2166136261;for(const digit of pin)signature=Math.imul(signature^digit.charCodeAt(0),16777619);
 if(!/^\d{6}$/.test(pin)||(signature>>>0)!==1169242281)return {status:'invalid'};
 if(Number(s.unlockedChars[id])>0)return {status:'already'};
 s.unlockedChars[id]=GAME_RULES.MAX_CHAR_STARS;
 if(!persistSave()){delete s.unlockedChars[id];return {status:'failed'}}
 return {status:'new'};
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

export function unlockScoreSuits(s){
 const score=Math.max(0,Number(s.stats?.bestStdScore)||0);let changed=false;
 for(const suit of SUIT_COLORS){if(suit.scoreUnlock&&score>=suit.scoreUnlock&&!s.unlockedSuits.includes(suit.id)){s.unlockedSuits.push(suit.id);changed=true}}
 return changed;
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
  if(unlockScoreSuits(s))persistSave();check(completeSet(s.blindbox?.owned,'series1'),'blindbox_work_set');check(completeSet(s.blindbox?.owned,'series2'),'blindbox_snack_set');check(completeSet(s.blindbox?.owned,'series3'),'blindbox_store_set');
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
  if(!replaceSave(next))throw Error("無法寫入本機，原存檔未變更");
  return _save;
}

function replaceSave(next){
  const previous=_save,guard=protectedSave;
  _save=next;protectedSave=false;
  if(persistSave())return true;
  _save=previous;protectedSave=guard;return false;
}
export function resetSave() {
  return replaceSave(createDefaultSave())?_save:null;
}

export function getActiveCharSpec() {
  const s = getSave();
  const def = CHARACTERS.find(c => c.id === s.selectedChar) || CHARACTERS[0];
  const stars = s.unlockedChars[def.id] || 1;
  const suit = SUIT_COLORS.find(u => u.id === s.selectedSuit) || SUIT_COLORS[0];
  return { def, stars, suit, skill: def.getSkillStats(stars) };
}