import {parseLRC,SONG_TIMING_SECONDS} from './lyric-timing.js';
import {showSkillCutIn,preloadSkillCutIn,clearSkillCutIn} from './skill-cutin.js';
import {MEETING_TITLES,AUTHOR_TITLE,activeMeetingTitle,sanitizeMeeting} from './meeting-record.js';
import {openFabTutorial} from './fab-tutorial.js';
import {foregroundElapsed} from './performance-settings.js';
import {rollAccessoryReward,NEWYEAR_PITY,GEAR_ODDS} from './accessory-gacha.js';
import {collectorRate,gachaPrice,successAVLHeal,isAuthor,authorPrice} from './crew-perks.js';
import {lockFortune,claimHappyFortune,releaseFortune} from './shift-fate.js';
import {initBlindbox, refreshBlindboxBadge,openOfficeAfterShift} from './blindbox.js';
import {awardShiftTicket,completeSet} from './blindbox-state.js';
import {initLanguage, tr} from './i18n.js';
import {ensureDailyState, trackDailyProgress, hasClaimableDaily, claimDailyAll, DAILY_ALL_BONUS, SHOP_CONSUMABLES, SHOP_UPGRADES, getUpgradeEffects, ENDLESS_SHIFT_NAMES, ENDLESS_BUFFS, rollEndlessBuffChoices} from './daily-shop.js';
import {rollMutation, rollOhtMysteryBox, rollCameo, rollTemptation, rollFinal15, rollScratchPrizes} from './chaos-events.js';
import {planIncident,restoreIncident,nextIncidentStage,activateIncident,resolveIncident,incidentInfo,incidentDiary} from './incident-chain.js';
import {rollShift, showWheel, showDiary, recordDiary, SHIFT_EVENTS, HAPPY_COINS, showHappy, initMarquee} from './shift-events.js';
import {playShiftIntro} from './intro.js';
/* =====================================================================
   黃光值班大作戰 v2.0.0 — 主控制器（雙模式、妥善率、滑動干擾、道具、扭蛋、成就）
   ===================================================================== */
import {
  APP_VERSION,
  CREW_GACHA, crewTier,
  MACHINE_NAME,
  MIGRATION_COMPENSATION_COINS,
  GAME_RULES,
  COPY,
  GRADES,
  evaluateGrade,
  CHARACTERS,
  CHAR_MAP,
  SUIT_COLORS,
  ACCESSORIES,
  HELPER_ITEMS,
  MINIGAMES,
  ACHIEVEMENTS,
  DISTRACTION_CALLERS,
  CHANGELOG_V2
} from './config.js';
import {
  loadSave,
  getSave,
  persistSave,
  claimMigrationBonus,
  addCoins,
  spendCoins,
  addCsSupport,
  consumeCsSupport,
  grantCharacter,
  unlockAuthorCharacter,
  grantSuit,
  grantAccessory,
  unlockAchievement,
  checkProgressAchievements,
  exportSaveCode,
  importSaveCode,
  resetSave,
  getActiveCharSpec
} from './storage.js';
import { audio } from './audio.js';
import { CleanroomScene } from './scene.js';
import { WardrobeController } from './chars.js';
import { MinigameManager } from './minigames.js';
import { DreamController } from './dream.js';
import { renderRestIllustration, StudioController } from './studio.js';

/* ==================== 1. 手機與桌面全面防縮放鎖定 ==================== */
function initZoomBlockers() {
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(ev => {
    document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  });
  document.addEventListener('touchstart', (e) => {
    if (e.touches && e.touches.length > 1) e.preventDefault();
  }, { passive: false });
  document.addEventListener('touchmove', (e) => {
    if (e.touches && e.touches.length > 1) e.preventDefault();
  }, { passive: false });

  // CSS touch-action handles double-tap zoom without swallowing gameplay taps.
  // Only suppress the native zoom gesture; preserve single-finger scroll and input.
  document.addEventListener('dblclick', (e) => {
    if (!e.target.closest?.('input,textarea,select,[contenteditable]')) e.preventDefault();
  }, {passive:false});

  window.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey) e.preventDefault();
  }, { passive: false });

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '_', '0'].includes(e.key)) {
      e.preventDefault();
    }
  }, { passive: false });
}

/* ==================== 2. 工具函式 ==================== */
const $ = (id) => document.getElementById(id);

function formatClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = String(Math.floor(s / 60)).padStart(2, '0');
  const r = String(s % 60).padStart(2, '0');
  return `${m}:${r}`;
}

function renderStars(stars) {
  const s = Math.max(1, Math.min(GAME_RULES.MAX_CHAR_STARS, stars || 1));
  return '★'.repeat(s) + '☆'.repeat(GAME_RULES.MAX_CHAR_STARS - s);
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

/* ==================== 3. 全局狀態與子模組 ==================== */
let scene = null;
let wardrobe = null;
let minigames = null;
let dream = null;
let studio = null;

let selectedMode = 'standard'; // 'standard' | 'trainee' | 'endless'
let activeGachaPool = 'pool_char';
let activeAchFilter = 'all';
let gachaBusy = false;

let toastTimer = null;
let speechTimer = null;
let idleSeconds = 0;
let dreamPendingTimer = null;
let lastHomeTick = performance.now();

// 對局狀態
let run = null;
let runRafId = null;

// 干擾彈窗狀態
const distState = {
  active: false,
  dragging: false,
  ptrId: null,
  startX: 0,
  dx: 0,
  shownAt: 0
};

/* ==================== 4. 通知、氣泡與彩蛋彈窗 ==================== */
function showToast(msg, ms = 2200) {
  const el = $('game-toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), ms);
}

function showSpeech(msg, ms = 2600) {
  const el = $('char-speech-bubble');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(speechTimer);
  speechTimer = setTimeout(() => el.classList.add('hidden'), ms);
}

function notifyAchievements(list) {
  if (!Array.isArray(list) || list.length === 0) return;
  const first = list[0];
  showToast(`🏆 成就解鎖「${first.name}」+${first.reward} 🪙`, 2800);
  refreshHomeUI();
}

function triggerAchievement(achId) {
  if(run?.mode==='trainee')return;
  const def = unlockAchievement(achId);
  if(def){
    if(def.hidden)showToast('已解鎖拍立得「'+def.name+'」 +'+def.reward+' 幣',2600);
    else notifyAchievements([def]);
  }
  return def;
}

function showEasterModal({ badge = 'SPECIAL EVENT', title, bodyHtml, actions = [] }) {
  $('easter-badge').textContent = badge;
  $('easter-title').textContent = title;
  $('easter-body').innerHTML = bodyHtml;
  const actWrap = $('easter-actions');
  actWrap.innerHTML = '';

  actions.forEach(act => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = act.primary ? 'btn-primary-ps1' : 'btn-secondary-ps1';
    btn.textContent = act.label;
    btn.addEventListener('click', () => {
      audio.playSfx('click');
      $('modal-easter').classList.add('hidden');
      if (act.onClick) act.onClick();
    });
    actWrap.appendChild(btn);
  });

  $('modal-easter').classList.remove('hidden');
}

function isAnyModalOpen() {
  return Array.from(document.querySelectorAll('.modal-backdrop'))
    .some(el => !el.classList.contains('hidden'));
}

/* ==================== 5. 主畫面 UI 與發呆入夢監測 ==================== */
function openLyricSync(){
 const save=getSave();$('lyric-sync-modal')?.remove();const overlay=document.createElement('div');overlay.id='lyric-sync-modal';overlay.className='modal-backdrop';
 const box=document.createElement('section');box.className='modal-box options meeting-title-panel';box.innerHTML='<div class="modal-head"><h2>歌詞同步</h2><button class="modal-close-btn" type="button">✕</button></div><p class="muted-text">目前內建歌詞是近似對時。匯入本機 LRC 時間戳歌詞後，依播放秒數準確切換。資料只存在本機。</p><select aria-label="歌曲"><option value="shift-theme">黃光值班大作戰</option><option value="after-shift-theme">留一盞燈給自己</option><option value="happy-clockout-theme">下哨啦！</option><option value="euv-miracle-theme">黃光之下的奇蹟</option></select><input type="file" accept=".lrc,.txt,text/plain"><textarea rows="6" placeholder="[00:12.50] 此句歌詞"></textarea><p class="lyric-sync-status" role="status"></p><button type="button" class="lyric-apply">套用時間軸</button><button type="button" class="lyric-clear">清除同步時間軸</button>';
 const select=box.querySelector('select'),area=box.querySelector('textarea'),status=box.querySelector('.lyric-sync-status'),file=box.querySelector('input');
 const show=()=>{const cues=save.lyricCues?.[select.value]||[];status.textContent=cues.length?'已保存 '+cues.length+' 個時間戳':'尚未匯入此曲的精準時間軸';area.value=cues.map(c=>{const m=Math.floor(c.time/60),sec=(c.time%60).toFixed(2).padStart(5,'0');return '['+String(m).padStart(2,'0')+':'+sec+'] '+c.text}).join('\n')};select.onchange=show;show();
 file.onchange=async()=>{if(file.files[0]&&file.files[0].size<=60000)area.value=await file.files[0].text();else status.textContent='LRC 檔案過大'};
 box.querySelector('.modal-close-btn').onclick=()=>overlay.remove();
 box.querySelector('.lyric-apply').onclick=()=>{const cues=parseLRC(area.value,select.value);if(!cues.length){status.textContent='未找到有效的 LRC 時間戳';return}const old=save.lyricCues;save.lyricCues={...old,[select.value]:cues};if(!persistSave())save.lyricCues=old;show()};
 box.querySelector('.lyric-clear').onclick=()=>{const old=save.lyricCues;save.lyricCues={...old};delete save.lyricCues[select.value];if(!persistSave())save.lyricCues=old;show()};overlay.append(box);document.body.append(overlay);
}
function openMeetingTitles(){
 const save=getSave(),m=sanitizeMeeting(save.meeting),eng=document.documentElement.lang==='en';
 $('meeting-title-picker')?.remove();const overlay=document.createElement('div');overlay.id='meeting-title-picker';overlay.className='modal-backdrop';
 const box=document.createElement('section');box.className='modal-box options meeting-title-panel';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');
 const head=document.createElement('div');head.className='modal-head';const h=document.createElement('h2');h.textContent=eng?'Meeting titles':'職場稱號';const x=document.createElement('button');x.className='modal-close-btn';x.textContent='✕';x.onclick=()=>overlay.remove();head.append(h,x);box.append(head);
 const info=document.createElement('p');info.className='muted-text';info.textContent=eng?'Cosmetic only. No skill bonuses.':'稱號是純裝飾，不影響任何能力。';box.append(info);
 const rec=document.createElement('div');rec.className='meeting-title-record';rec.textContent=eng?'MEETING  '+m.best+' / 1000 · '+m.clears+' completed':'會議最高 '+m.best+' / 1000｜正式完成 '+m.clears+' 場';box.append(rec);
 const list=document.createElement('div');list.className='meeting-title-list';box.append(list);
 const author=activeMeetingTitle(save)?.id==='author';const titles=author?[AUTHOR_TITLE,...MEETING_TITLES]:MEETING_TITLES;
 const choice=(t)=>{if(t?.hidden&&!m.titles.includes(t.id))return;
  const btn=document.createElement('button');btn.type='button';btn.className='title-choice'+(t?.id==='author'?' author-title':'');
  const current=author?t?.id==='author':(m.selected===(t?.id||''));const unlocked=!t||t.id==='author'||m.titles.includes(t.id);btn.disabled=!unlocked||author;
  btn.setAttribute('aria-pressed',String(current));const name=document.createElement('strong');name.textContent=t?(eng?t.en:t.zh):(eng?'No title':'不顯示稱號');
  const hint=document.createElement('small');hint.textContent=t?.id==='author'?(eng?'Author exclusive':'作者限定・自動裝備'):t?.hint||'';const grade=document.createElement('b');grade.textContent=t?.tier||'—';btn.append(grade,name,hint);
  btn.onclick=()=>{if(!unlocked||author)return;const old=save.meeting;save.meeting={...sanitizeMeeting(old),selected:t?.id||''};if(!persistSave()){save.meeting=old;return}refreshHomeUI();overlay.remove();openMeetingTitles();audio.playSfx('click')};list.append(btn);
 };
 if(!author)choice(null);titles.forEach(choice);overlay.append(box);document.body.append(overlay);x.focus({preventScroll:true});
}
function refreshHomeUI() {
  refreshResume();
  refreshBlindboxBadge();
  const s = getSave();
  scene?.setPowerSaving(s.powerSaving);
  if($('btn-power-saving')){$('btn-power-saving').textContent=s.powerSaving?'🔋 省電模式：開（30 FPS）':'🔋 省電模式：關（原畫質）';$('btn-power-saving').setAttribute('aria-pressed',String(s.powerSaving))}
  const { def, stars, skill } = getActiveCharSpec();
  if(s.powerSaving)clearSkillCutIn();else preloadSkillCutIn(def.id);
  audio.setVolumes(s.musicVolume, s.effectsVolume);
  audio.setMuted(s.muted);
  for (const [id, value] of [['music-volume', s.musicVolume], ['effects-volume', s.effectsVolume]]) {
    $(id).value = value;
    $(id+'-value').textContent = `${value}%`;
  }

  $('home-coins').textContent = s.coins.toLocaleString();
  $('home-cs').textContent = s.csSupport;
  $('gacha-coins').textContent = s.coins.toLocaleString();
  if ($('shop-coins')) $('shop-coins').textContent = s.coins.toLocaleString();
  if ($('daily-dot')) $('daily-dot').classList.toggle('hidden', !hasClaimableDaily(s));
  $('btn-mute').innerHTML = s.muted ? `<svg aria-hidden="true"
  class="lucide lucide-volume-x"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2.4"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z" />
  <line x1="22" x2="16" y1="9" y2="15" />
  <line x1="16" x2="22" y1="9" y2="15" />
</svg> 音效與音樂：關` : `<svg aria-hidden="true"
  class="lucide lucide-volume-2"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2.4"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z" />
  <path d="M16 9a5 5 0 0 1 0 6" />
  <path d="M19.364 18.364a9 9 0 0 0 0-12.728" />
</svg> 音效與音樂：開`;

  $('home-char-name').textContent=def.name;
  const title=activeMeetingTitle(s),titleEl=$('home-char-title');
  if(titleEl){titleEl.hidden=!title;titleEl.textContent=title?(document.documentElement.lang==='en'?title.en:title.zh):'';titleEl.classList.toggle('author-title',title?.id==='author');}

  $('profileTitle').textContent = `${def.name}（${def.species}）`;
  $('home-char-stars').textContent = renderStars(stars);
  $('home-char-skill').textContent = `【${def.skillName}】${skill.text}`;

  $('tab-mode-std').setAttribute('aria-pressed',selectedMode==='standard');
  $('tab-mode-endless').setAttribute('aria-pressed',selectedMode==='endless');
  $('tab-mode-trainee').setAttribute('aria-pressed',selectedMode==='trainee');
  $('tab-mode-std').classList.toggle('active', selectedMode === 'standard');
  $('tab-mode-endless').classList.toggle('active', selectedMode === 'endless');
  $('tab-mode-trainee').classList.toggle('active', selectedMode === 'trainee');

  if (selectedMode === 'standard') {
    $('home-record').textContent = `最高：${s.stats.bestStdScore.toLocaleString()} 分（${s.stats.bestStdGrade}）`;
  } else if(selectedMode==='trainee'){
    $('home-record').textContent=`新人跟值：${(s.stats.traineeClears||0)} 次完成・收益 40%・無突發干擾`;
  } else {
    $('home-record').textContent = `無盡：${s.stats.bestEndlessScore.toLocaleString()} 分｜${formatClock(s.stats.bestEndlessTime)}`;
  }

  // 更新日誌補償領取狀態
  const compBanner = $('comp-banner');
  const claimBtn = $('btn-claim-comp');
  if (compBanner && claimBtn) {
    if (s.claimedMigrationV2) {
      claimBtn.textContent = '已領取 ✓';
      claimBtn.disabled = true;
      compBanner.style.opacity = '0.72';
    } else {
      claimBtn.textContent = `領取 ${MIGRATION_COMPENSATION_COINS} 🪙`;
      claimBtn.disabled = false;
      compBanner.style.opacity = '1';
    }
  }
}

function resetHomeIdle() {
  idleSeconds = 0;
  if (dreamPendingTimer) {
    clearTimeout(dreamPendingTimer);
    dreamPendingTimer = null;
    if (scene) scene.setSleeping(false);
  }
}

function startIdleMonitor() {
  ['pointerdown', 'pointermove', 'keydown'].forEach(ev => {
    window.addEventListener(ev, resetHomeIdle, { passive: true });
  });

  const tickIdle = (ts) => {
    requestAnimationFrame(tickIdle);
    const dt = Math.min(0.2, (ts - lastHomeTick) / 1000);
    lastHomeTick = ts;

    const onHome = !$('screen-home').classList.contains('hidden');
    if (($('welcome-gate') && !$('welcome-gate').hidden) || !$('boot6').hidden || !onHome || run || isAnyModalOpen() || (dream && dream.active)) {
      idleSeconds = 0;
      return;
    }

    idleSeconds += dt;
    if (idleSeconds >= GAME_RULES.DREAM_IDLE_SECONDS && !dreamPendingTimer) {
      if (scene) scene.setSleeping(true);
      showSpeech('Zzz… 值班前不小心打瞌睡了…', 1300);
      dreamPendingTimer = setTimeout(() => {
        dreamPendingTimer = null;
        if ($('screen-home').classList.contains('hidden') || isAnyModalOpen() || run) return;
        $('screen-home').classList.add('hidden');
        if (scene) scene.setSleeping(false);
        dream.enter();
      }, 1300);
    }
  };
  requestAnimationFrame(tickIdle);
}

/* ==================== 6. 雙模式核心值班對局 ==================== */
let introRunning=false;
function beginShift(mode){
 if(introRunning)return;
 introRunning=true;resetHomeIdle();$('screen-home').classList.add('hidden');$('modal-result').classList.add('hidden');
 const s = getSave();
 if(mode==='trainee'){introRunning=false;startGame(mode,null,'normal');return}
 const safeRoll = Boolean(s.nextShiftBuffs?.charm);
 const f=lockFortune(s,()=>rollShift(Math.random(), safeRoll));
 // Fortune is saved before the wheel animates, so closing/reloading cannot reroll it.
 persistSave();
 const event=SHIFT_EVENTS.find(e=>e.id===f.eventId)||SHIFT_EVENTS[0];
 showWheel(event,()=>{introRunning=false;startGame(mode,null,event.id);},{locked:f.locked,afterHappy:f.afterHappy});
}
function startGame(mode = selectedMode, saved=null, eventId="normal") {
  resetHomeIdle();
  minigames.forceAbort();
  hideDistraction();

  const s = getSave();
  const { def, stars, skill } = getActiveCharSpec();

  run = {
    mode,
    eventId, solved:0, failed:0, usedItems:0, freeCS:0,
    active: true,
    paused: false,
    elapsed: 0,
    timeLeft: GAME_RULES.STANDARD_DURATION,
    score: 0,
    combo: 0,
    maxCombo: 0,
    comboDecay: 0, // 0..1
    avl: 100,
    avlPauseTimer: 0,
    comboFreezeTimer: 0,
    sportsBuffTimer: 0,
    usedSportsBonus: false,
    shields:skill.shield||0,
    alarms: [], // [{ id, gameId, name, alarmLabel, anchorIndex }]
    alarmSeq: 1,
    nextAlarmIn: 1.6,
    nextDistIn: 8.5,
    ahuangDistTimer: 0,
    atuTimer: 0,
    rebootTimes: [],
    maeZeroClicks: 0,
    shiftSnacks: { coffee: false, guaiguai: false, charm: false },
    endlessShiftIdx: 0,
    nextBuffAt: 60,
    pendingBuffIds: null,
    buffs: { extraSec: 0, dropBonus: 0, drainMult: 1, scoreMult: 1, perfectBonus: 0, comboBonus: 0 },
    guaiguaiRevived: false,
    powerDipTimer: 0,
    nextDipIn: 28 + Math.random() * 18,
    ohtDropTimer: 0,
    nextOhtDropIn: 18 + Math.random() * 12,
    nextCameoIn: 16 + Math.random() * 10,
    ddWatchTimer: 0,
    ddFailed: false,
    temptCount: 0,
    temptScoreMult: 1.0,
    final15Triggered: false,
    final15Id: null,
    calmAlarmTimer: 0,
    chaosBannerTimer: 0,
    chaosBannerText: '',
    chaosBannerKind: '',
    items: {
      call_mae: skill.startMae||0,
      bonus_heal: skill.startHeal||0,
      meal_card: 0,
      charity_gift: 0,
      sports_bonus: 0,
      cs_support: s.csSupport
    },
    charDef: def,
    stars,
    skill,
    lastTs: performance.now()
  };

  if(saved){
    const rank=Math.min(5,Math.max(1,saved.stars||1));
    Object.assign(run,saved,{charDef:def,stars:rank,skill:def.getSkillStats(rank),paused:false,lastTs:performance.now()});
    run.items.cs_support=s.csSupport+(run.freeCS||0);
  }
  if(mode==='trainee'){
    run.eventId='normal';run.incident=null;
    run.alarms=run.alarms.map(a=>({...a,urgent:false,mutation:null}));
    run.powerDipTimer=run.ohtDropTimer=run.ddWatchTimer=run.chaosBannerTimer=run.calmAlarmTimer=0;
    run.final15Triggered=true;run.final15Id=null;run.shiftSnacks={coffee:false,guaiguai:false,charm:false};
    if(!saved)run.nextAlarmIn=3;
  }else run.incident=saved?restoreIncident(saved.incident,run.alarms):planIncident(eventId);
  if(!saved&&mode!=='trainee'){
    run.shiftSnacks = { ...(s.nextShiftBuffs || { coffee: false, guaiguai: false, charm: false }) };
    if (s.nextShiftBuffs && (s.nextShiftBuffs.coffee || s.nextShiftBuffs.guaiguai || s.nextShiftBuffs.charm)) {
      s.nextShiftBuffs = { coffee: false, guaiguai: false, charm: false };
      persistSave();
    }
  }
  if(!saved&&eventId==='early'){for(const item of HELPER_ITEMS)if(item.id!=='cs_support')run.items[item.id]+=1;run.freeCS=1;run.items.cs_support+=1;}
  if(!saved&&eventId==='happy'){
    const lucky=run;run=null;const save=getSave();save.shift=null;
    if(!claimHappyFortune(save)){abortRunToHome();showToast('這班幸福日已領取，請完成值班再抽獎籤。');return}
    save.coins+=HAPPY_COINS;recordDiary(save,lucky,{finalScore:0,elapsedSec:0,grade:'★',earnedCoins:HAPPY_COINS,cleared:true});
    save.stats.plays++;persistSave();abortRunToHome();showHappy(()=>{refreshHomeUI();notifyAchievements(checkProgressAchievements())});return;
  }
  checkpoint();
  $('screen-home').classList.add('hidden');
  $('modal-result').classList.add('hidden');
  $('screen-hud').classList.remove('hidden');

  $('hud-time-label').textContent = mode !== 'endless' ? '剩餘' : '已撐';
  updateSkill();
  const rebootPct = Math.round((run.skill.rebootChance || GAME_RULES.BASE_REBOOT_CHANCE) * 100);
  $('reboot-rate').textContent = `${rebootPct}%`;

  renderItemBar();
  renderAlarmDock();
  updateHudUI();

  scene.setPowerDip(false);
  if ($('power-dip-veil')) $('power-dip-veil').hidden = true;
  if ($('btn-oht-drop')) $('btn-oht-drop').classList.add('hidden');
  if ($('chaos-strip')) $('chaos-strip').hidden = true;
  if ($('modal-temptation')) $('modal-temptation').classList.add('hidden');
  scene.setMode('play');
  scene.setActiveAlarms(run.alarms);
  audio.playTrack('game');
  if(!saved&&eventId==='quake'){for(let i=0;i<3;i++)spawnAlarm();checkpoint();}
  const evDef = SHIFT_EVENTS.find(e=>e.id===run.eventId)||SHIFT_EVENTS[0];
  const snackTag = (run.shiftSnacks?.coffee || run.shiftSnacks?.guaiguai || run.shiftSnacks?.charm) ? ' · 福利社點心生效中' : '';
  showToast((saved ? '已接續上次值班' : mode==='trainee'?'新人跟值！慢慢來，不用怕。':`${evDef.icon} ${evDef.name}`) + snackTag, 2400);
  if(!saved&&(run.skill.startMae||run.skill.startHeal||run.skill.extraMgSec))showSkillCutIn(run.charDef.id);
  if (runRafId) cancelAnimationFrame(runRafId);
  runRafId = requestAnimationFrame(tickGame);
  if(saved&&run.mode==='endless'&&Array.isArray(run.pendingBuffIds)&&run.pendingBuffIds.length)openEndlessBuffModal();
}

function updateSkill(){
  const def=run.charDef;
  const text=run.skill.shield?(run.shields?`剩餘 ${run.shields} 次新人光環護盾`:'本班已使用'):run.skill.text;
  $('hud-skill-pill').textContent=`${def.name} ${renderStars(run.stars)}｜${def.skillName}：${text}`;
}
function getDifficultyLevel() {
  if (!run) return 1;
  const mult = run.skill.difficultyMult || 1.0;
  return run.mode==='trainee'?1+Math.min(.85,(run.elapsed/26)*.28*mult):1 + (run.elapsed / 26) * mult + (run.eventId==='boss'?.8:0);
}

function tickGame(ts, beforeHide = false) {
  if (!run || !run.active) return;
  if (!beforeHide) runRafId = requestAnimationFrame(tickGame);
  if (document.hidden && !beforeHide) return;

  const dt = foregroundElapsed(ts, run.lastTs);
  run.lastTs = Math.max(ts, run.lastTs);
  if(run.paused){if(run.avl<=0&&getSave().shift)clearShift();return}

  const inMinigame = minigames.isOpen();
  run.elapsed += dt;

  // 時間更新與標準模式通關判斷
  if (run.mode !== 'endless') {
    run.timeLeft = Math.max(0, run.timeLeft - dt);
    if (run.timeLeft <= 0) {
      finishRun({ cleared: true });
      return;
    }
  }

  // 隨進度提高局內音樂速度
  const diff = getDifficultyLevel();
  audio.setGameTempo(1.0 + Math.min(0.4, (diff - 1) * 0.1));

  // Buff 倒數
  if (run.avlPauseTimer > 0) run.avlPauseTimer = Math.max(0, run.avlPauseTimer - dt);
  if (run.comboFreezeTimer > 0) run.comboFreezeTimer = Math.max(0, run.comboFreezeTimer - dt);
  if (run.sportsBuffTimer > 0) run.sportsBuffTimer = Math.max(0, run.sportsBuffTimer - dt);

  // 無盡模式每 60 秒換班＋三選一強化 Buff
  if (run.mode === 'endless' && !inMinigame && run.elapsed >= (run.nextBuffAt || 60)) {
    run.nextBuffAt = (run.nextBuffAt || 60) + 60;
    run.endlessShiftIdx = (run.endlessShiftIdx || 0) + 1;
    if (trackDailyProgress(getSave(), 'endless', Math.floor(run.elapsed))) persistSave();
    openEndlessBuffModal();
    return;
  }

  const upg = getUpgradeEffects(getSave());
  const isFever = run.combo >= 10;

  // Combo 衰減（吃無塵鞋升級延長）
  if (run.combo > 0 && run.comboFreezeTimer <= 0 && !inMinigame) {
    run.comboDecay -= dt / (6.5 * upg.comboDecayMult);
    if (run.comboDecay <= 0) {
      run.combo = 0;
      run.comboDecay = 0;
    }
  }

  // 凸槌阿塗被動：定時憑直覺自動幫忙點掉 1 個 Alarm（小機率凸槌）
  if (run.skill.atuAutoSec && run.alarms.length > 0 && !inMinigame) {
    run.atuTimer = (run.atuTimer || 0) + dt;
    if (run.atuTimer >= run.skill.atuAutoSec) {
      run.atuTimer = 0;
      if (Math.random() < (run.skill.atuSuccessRate || 0.8)) {
        showSkillCutIn(run.charDef.id,null,{target:document.querySelector('.alarm-chip')||'#hud-score'});
        const picked = run.alarms.shift();
        const chainCompleted = updateIncidentOutcome(picked?.id, true, true);
        scene.setActiveAlarms(run.alarms);
        renderAlarmDock();
        run.score += 360;
        audio.playSfx('item');
        showToast(chainCompleted ? '連鎖事故結案！ +' + run.incident.bonus + ' 分' : '👴 阿塗憑資深直覺按對了！自動排除 1 個 Alarm +360 分', 1800);
      } else {
        showSkillCutIn(run.charDef.id,null,{target:'#avl-val'});run.avl = Math.max(2, run.avl - 5);
        audio.playSfx('fail');
        showToast('👴 阿塗凸槌按錯顆了！妥善率 -5%「是它換位置了啦！」', 1900);
      }
    }
  }

  // v0.69 最後 15 秒交接班隨機變數（標準模式）
  if (run.mode === 'standard' && !run.final15Triggered && run.timeLeft <= 15) {
    run.final15Triggered = true;
    const ev = rollFinal15();
    run.final15Id = ev.id;
    if (ev.id === 'calm_tool') run.calmAlarmTimer = 6.0;
    setChaosBanner(`${ev.icon} 最後 15 秒｜${ev.name}：${ev.desc}`, 'final', 6.5);
    audio.playSfx('gacha_rare');
    showToast(`${ev.icon} ${ev.name}！${ev.desc}`, 2600);
  }

  // v0.69 廠區微壓降（停電 6 秒，期間解警報 ×2.5 分）
  if (run.powerDipTimer > 0) {
    run.powerDipTimer = Math.max(0, run.powerDipTimer - dt);
    if (run.powerDipTimer <= 0) {
      scene.setPowerDip(false);
      if ($('power-dip-veil')) $('power-dip-veil').hidden = true;
      showToast('💡 廠區電力恢復正常！', 1400);
    }
  } else if (run.mode!=='trainee' && !inMinigame && run.elapsed > 14) {
    run.nextDipIn = (run.nextDipIn ?? 34) - dt;
    if (run.nextDipIn <= 0) {
      run.powerDipTimer = 6.0;
      run.nextDipIn = 34 + Math.random() * 20;
      scene.setPowerDip(true);
      if ($('power-dip-veil')) $('power-dip-veil').hidden = false;
      setChaosBanner('⚡ 廠區微壓降！6 秒內排除警報分數 ×2.5！', 'dip', 6.0);
      audio.playSfx('alarm');
      showToast('⚡ 廠區壓降微停電！趁這 6 秒狂刷 ×2.5 分！', 2200);
    }
  }

  // v0.69 OHT 天車神秘盲盒（限時 4.5 秒點擊）
  if (run.ohtDropTimer > 0) {
    run.ohtDropTimer = Math.max(0, run.ohtDropTimer - dt);
    if (run.ohtDropTimer <= 0 && $('btn-oht-drop')) {
      $('btn-oht-drop').classList.add('hidden');
    }
  } else if (run.mode!=='trainee' && !inMinigame && run.elapsed > 10) {
    run.nextOhtDropIn = (run.nextOhtDropIn ?? 22) - dt;
    if (run.nextOhtDropIn <= 0) {
      run.ohtDropTimer = 4.5;
      run.nextOhtDropIn = 22 + Math.random() * 14;
      if ($('btn-oht-drop')) $('btn-oht-drop').classList.remove('hidden');
      audio.playSfx('item');
    }
  }

  // v0.69 同事隨機路過串場 & 長官 盯場倒數
  if (run.ddWatchTimer > 0) {
    run.ddWatchTimer = Math.max(0, run.ddWatchTimer - dt);
    if (run.ddWatchTimer <= 0) {
      if (!run.ddFailed) {
        run.score += 500;
        audio.playSfx('success');
        showToast('🕶 長官 巡場滿意點頭！零失誤獎金 +500 分！', 2200);
      }
      run.ddFailed = false;
    }
  }
  if (run.mode!=='trainee' && !inMinigame && run.elapsed > 12 && run.ddWatchTimer <= 0) {
    run.nextCameoIn = (run.nextCameoIn ?? 20) - dt;
    if (run.nextCameoIn <= 0) {
      run.nextCameoIn = 18 + Math.random() * 12;
      triggerColleagueCameo();
    }
  }

  if (run.chaosBannerTimer > 0) {
    run.chaosBannerTimer = Math.max(0, run.chaosBannerTimer - dt);
    if (run.chaosBannerTimer <= 0 && run.ddWatchTimer <= 0 && $('chaos-strip')) {
      $('chaos-strip').hidden = true;
    }
  }

  if (run.calmAlarmTimer > 0) run.calmAlarmTimer = Math.max(0, run.calmAlarmTimer - dt);

  // Alarm 生成（FEVER 1.25x、最後衝刺 1.5x、設備乖巧期暫停）
  const maxAlarms = run.mode==='trainee'?2:Math.min(5, 2 + Math.floor(diff));
  const rushMult = run.final15Id === 'final_rush' ? 1.5 : 1.0;
  if (run.calmAlarmTimer <= 0) {
    run.nextAlarmIn -= dt * (run.skill.alarmRateMult || 1.0) * (run.mode==='trainee'?1:isFever ? 1.25 : 1.0) * rushMult;
    if (run.nextAlarmIn <= 0 && run.alarms.length < maxAlarms) {
      const stage=nextIncidentStage(run.incident,{elapsed:run.elapsed,alarms:run.alarms,timeLeft:run.mode==='standard'?run.timeLeft:Infinity});
      spawnAlarm(stage);
      const baseGap = run.mode==='trainee'?8.5:Math.max(2.1, 5.2 - (diff - 1) * 0.85);
      run.nextAlarmIn = baseGap * (0.8 + Math.random() * 0.4);
    }
  }

  // AVAILABILITY 妥善率消耗（紅燈急件 1.5x；乖乖點心 0.85x；提早接班 0.5x；無盡 Buff 疊乘）
  if (run.alarms.length > 0 && run.avlPauseTimer <= 0) {
    const drainScale = inMinigame ? 0.45 : 1.0;
    const snackMult = run.shiftSnacks?.guaiguai ? 0.85 : 1.0;
    const reliefMult = run.final15Id === 'early_relief' ? 0.5 : 1.0;
    const buffDrain = run.buffs?.drainMult || 1.0;
    const alarmWeight = run.alarms.reduce((sum, a) => sum + (a.urgent ? 1.5 : 1.0), 0);
    const perAlarmDrain = (2.15 + (diff - 1) * 0.42) * drainScale * snackMult * reliefMult * buffDrain * (run.mode==='trainee'?.46:1);
    run.avl = Math.max(0, run.avl - alarmWeight * perAlarmDrain * dt);
    if (run.avl <= 0 && !tryGuaiguaiMiracle()) {
      finishRun({ cleared: false, failReason: 'AVAILABILITY 歸零，機台停機！' });
      return;
    }
  }

  // 干擾彈窗排程（30% 機率改跳「二選一職場誘惑」，最多 2 次）
  if (run.mode!=='trainee' && !distState.active && !inMinigame) {
    run.nextDistIn -= dt;
    if (run.nextDistIn <= 0) {
      if ((run.temptCount || 0) < 2 && run.elapsed > 15 && Math.random() < 0.30) {
        run.temptCount = (run.temptCount || 0) + 1;
        openTemptationModal();
      } else {
        showDistraction();
      }
      run.nextDistIn = Math.max(6.0, 13.5 - diff * 1.4) * upg.distIntervalMult;
    }
  } else if (distState.active && run.skill.autoClearDistSec) {
    run.ahuangDistTimer += dt;
    if (run.ahuangDistTimer >= run.skill.autoClearDistSec) {
      run.ahuangDistTimer = 0;
      showSkillCutIn(run.charDef.id,null,{target:'#hud-skill-pill'});hideDistraction();
      audio.playSfx('swipe');
      showToast(`🐶 阿黃技能發動！自動滑掉干擾來電！`);
    }
  }

  updateHudUI();
}

function spawnAlarm(incidentStage=null) {
  if (!run) return;
  const activeIds = new Set(run.alarms.map(a => a.gameId));
  const pool = MINIGAMES.filter(m => !activeIds.has(m.id));
  const target=incidentStage&&!activeIds.has(incidentStage.gameId)?MINIGAMES.find(m=>m.id===incidentStage.gameId):null;
  const def = target||pickRandom(pool.length > 0 ? pool : MINIGAMES);

  const usedAnchors = new Set(run.alarms.map(a => a.anchorIndex));
  let anchorIndex = Math.floor(Math.random() * 6);
  for (let i = 0; i < 6; i++) {
    if (!usedAnchors.has(i)) { anchorIndex = i; break; }
  }

  const id=`alm_${run.alarmSeq++}`;
  if(target)run.incident=activateIncident(run.incident,id);
  const urgent = run.mode!=='trainee' && !target && run.elapsed > 6 && Math.random() < 0.28;
  run.alarms.push({
    id,
    gameId: def.id,
    name: def.name,
    alarmLabel: def.alarmLabel,
    anchorIndex,
    urgent
  });

  audio.playSfx('alarm');
  scene.setActiveAlarms(run.alarms);
  renderAlarmDock();
  renderItemBar();
  if(target)checkpoint();
}

function openAlarmMinigame(alarmId) {
  if (!run || !run.active || run.paused || minigames.isOpen()) return;
  const alarm = run.alarms.find(a => a.id === alarmId);
  if (!alarm) return;

  audio.playSfx('click');
  // Mutation rolls belong to the alarm, not to each opening of its panel.
  if(!Object.hasOwn(alarm,'mutation')){alarm.mutation=run.mode==='trainee'?null:rollMutation(run.elapsed);checkpoint();}
  minigames.start({
    gameId: alarm.gameId, station:1+alarm.anchorIndex%2,
    difficulty: getDifficultyLevel()+(run.eventId==='smelly'?1.5:0),
    skill: { ...run.skill, extraMgSec: (Number(run.skill.extraMgSec) || 0) + (run.shiftSnacks?.coffee ? 1.0 : 0) + (run.buffs?.extraSec || 0) + (run.mode==='trainee'?3:0) }, protect: run.shields > 0, mutation: alarm.mutation,
    onAutoSkill:name=>showSkillCutIn(run.charDef.id,name,{target:'#mg-stage',force:true}),
    onComplete: (res) => handleMinigameResult(alarm.id, res)
  });
}

// Only the active linked alarm can advance a chain. Existing score and helper effects remain intact.
function updateIncidentOutcome(alarmId,success,assisted=false,shielded=false){
  if(!run||!alarmId)return false;
  const outcome=resolveIncident(run.incident,alarmId,{success,assisted,shielded,elapsed:run.elapsed});
  if(!outcome.changed)return false;
  run.incident=outcome.state;
  if(outcome.bonus)run.score+=outcome.bonus;
  return outcome.bonus>0
}
function handleMinigameResult(alarmId, res) {
  if (!run || !run.active) return;

  // A stale/duplicate callback must not score or award a chain twice.
  const targetAlarm = run.alarms.find(a => a.id === alarmId);
  if (!targetAlarm) return;
  const shielded = !res.success && run.shields > 0;
  const chainCompleted = updateIncidentOutcome(alarmId, !!res.success, false, shielded);
  if (res.success) run.solved = (run.solved || 0) + 1; else run.failed = (run.failed || 0) + 1;
  // 移除該筆 Alarm（無論成敗避免死循環）
  run.alarms = run.alarms.filter(a => a.id !== alarmId);
  scene.setActiveAlarms(run.alarms);
  renderAlarmDock();

  if (!res.success && run.shields > 0) {
    showSkillCutIn(run.charDef.id,null,{target:'#avl-val'});run.shields--;
    if (!run.skill.keepComboOnShield) { run.combo = 0; run.comboDecay = 0; }
    updateSkill(); updateHudUI(); checkpoint(); audio.playSfx('item');
    showToast(run.shields > 0 ? `🛡 新人光環擋下失誤！（剩餘 ${run.shields} 次）` : '🛡 新人光環擋下失誤！本班已用完。', 2000);
    return;
  }
  if (res.success) {
    run.combo += 1;
    run.maxCombo = Math.max(run.maxCombo, run.combo);
    run.comboDecay = 1.0;

    const mgDef = MINIGAMES.find(m => m.id === targetAlarm.gameId);
    const isLongGame = (mgDef?.time || 5) >= 7;
    const isUrgent = Boolean(targetAlarm.urgent);
    const isPerfect = !res.autoPassed && res.totalTime > 0 && ((res.remainingTime || 0) / res.totalTime) >= 0.55;
    const isFever = run.combo >= 10;

    const mut = res.mutation || null;
    let basePts = 420 + (isLongGame ? 180 : 0) + Math.round((res.remainingTime || 0) * 65) + (mut?.bonusScore || 0);
    if (isPerfect) basePts += 250 + (run.buffs?.perfectBonus || 0);
    const comboPts = run.combo * (140 + (run.buffs?.comboBonus || 0));
    const urgentMult = isUrgent ? 1.6 : 1.0;
    const feverMult = isFever ? 1.4 : 1.0;
    const dipMult = run.powerDipTimer > 0 ? 2.5 : 1.0;
    const rushScoreMult = run.final15Id === 'final_rush' ? 2.0 : 1.0;
    const mutMult = mut?.scoreMult || 1.0;
    const buffMult = (run.sportsBuffTimer > 0 ? 2 : 1) * (run.buffs?.scoreMult || 1.0) * (run.temptScoreMult || 1.0);
    const gain = Math.round((basePts + comboPts) * urgentMult * feverMult * dipMult * rushScoreMult * mutMult * buffMult);
    run.score += gain;

    // 回復 AVL（長關卡 +5.5%、一般 +3.5%、Perfect +2%、PM 升級額外回復）
    const upg = getUpgradeEffects(getSave());
    const healAmt = successAVLHeal({isLongGame,isPerfect,mutation:mut,upgradeHeal:upg.extraHealPerClear,skill:run.skill});
    if(!res.autoPassed&&(run.skill.extraHealPerSuccess||run.skill.comboPauseAvlSec))showSkillCutIn(run.charDef.id,null,{target:'#avl-val'});
    run.avl = Math.min(100, run.avl + healAmt);
    if (run.skill.comboPauseAvlSec) {
      run.avlPauseTimer = Math.max(run.avlPauseTimer, run.skill.comboPauseAvlSec);
    }

    // 義哥口頭禪被動：每滿 5 連擊延後干擾來電並加分
    if (run.mode!=='trainee' && run.skill.yigeDelaySec && run.combo % 5 === 0) {
      showSkillCutIn(run.charDef.id,null,{target:'#hud-score'});run.nextDistIn += run.skill.yigeDelaySec;
      run.score += run.skill.yigeBonusPts || 150;
      showToast(`🌭 義哥「齁」發動！來電延後 ${run.skill.yigeDelaySec} 秒 ＋${run.skill.yigeBonusPts} 分`, 1800);
    }

    // 每日任務追蹤
    const sv = getSave();
    let dailyDirty = run.mode!=='trainee'&&trackDailyProgress(sv, 'solve', 1);
    if (run.mode!=='trainee'&&isPerfect) dailyDirty = trackDailyProgress(sv, 'perfect', 1) || dailyDirty;
    if (run.mode!=='trainee'&&isUrgent) dailyDirty = trackDailyProgress(sv, 'urgent', 1) || dailyDirty;
    if(run.mode!=='trainee')dailyDirty = trackDailyProgress(sv, 'combo', run.combo) || dailyDirty;
    if (dailyDirty) persistSave();

    audio.playSfx('success');
    scene.spawnSparks(0, 1.8, -1.6, isPerfect ? 22 : 14, isFever ? 0xfacc15 : 0x4ade80);
    const tag = res.autoPassed ? `⚡ ${run.charDef.skillName}！` : isPerfect ? '⚡ PERFECT！' : isUrgent ? '🚨 急件排除！' : '✅ 排除成功！';
    const feverTag = isFever ? ' 🔥FEVER' : '';
    showToast(`${tag} +${gain} 分（${run.combo} Combo${feverTag}）`, 1450);

    // 買一送一詞綴：順手再消 1 個 Alarm
    if (mut?.extraClear && run.alarms.length > 0) {
      const extraRem = run.alarms.shift();
      updateIncidentOutcome(extraRem?.id, true, true);
      scene.setActiveAlarms(run.alarms);
      renderAlarmDock();
      showToast('🎁 買一送一！順手多修好 1 個 Alarm！', 1700);
    }
    // 掉落率（黃金題必掉、急件 45%、一般 28%、加上無盡外包 Buff）
    const dropRate = mut?.guaranteeDrop ? 1.0 : Math.min(0.85, (isUrgent ? 0.45 : 0.28) + (run.buffs?.dropBonus || 0));
    if (Math.random() < dropRate) {
      const dropPool = run.mode==='trainee'?['call_mae','bonus_heal','meal_card']:['call_mae', 'bonus_heal', 'charity_gift', 'sports_bonus'];
      const dropId = pickRandom(dropPool);
      run.items[dropId] += 1;
      const itemDef = HELPER_ITEMS.find(i => i.id === dropId);
      audio.playSfx('item');
      showToast(`🎁 掉落幫手道具：${itemDef.icon} ${itemDef.name}！`, 1800);
    }
    if (chainCompleted) showToast('連鎖事故結案！ +' + run.incident.bonus + ' 分', 2400);
    renderItemBar();
    updateHudUI();
    checkpoint();
    return;
  }

  // 失敗：檢查特殊彩蛋結局
  run.combo = 0;
  run.comboDecay = 0;
  audio.playSfx('fail');

  if(run.mode==='trainee'){
    run.avl=Math.max(0,run.avl-7);showToast('沒關係，學長再帶你一次！（AVL -7%）',1700);renderItemBar();updateHudUI();
    if(run.avl<=0)finishRun({cleared:false,failReason:'跟值練習中止，明天再試一次！'});else checkpoint();
    return;
  }
  if (res.eggType === 'wrong_door') {
    run.avl = 0; run.paused = true; clearShift(); scene.setEmoFlash(true);
    triggerAchievement('egg_wrong_door');
    showEasterModal({
      badge: 'WRONG CABINET DOOR',
      title: '📋 開錯門了寫report囉！',
      bodyHtml: '機櫃門標籤沒看清楚就一把拉開！<br/>警報瞬間大響，準備乖乖寫 8D Report 吧…',
      actions: [{ label: '含淚看考績', primary: true, onClick: () => { scene.setEmoFlash(false); finishRun({ cleared: false, failReason: '開錯門了寫report囉' }); } }]
    });
    return;
  }
  if(['ipa','screw'].includes(res.eggType)){
    const ipa=res.eggType==='ipa',title=ipa?'ISEP HL 空氣逸散超標':'大力出奇蹟';
    run.avl=0;run.paused=true;clearShift();scene.setEmoFlash(true);
    triggerAchievement('egg_'+res.eggType);
    showEasterModal({badge:ipa?'ISEP HL   /   ALARM':'SYSTEM HALTED',title,
      bodyHtml:ipa?'IPA 擠太多，空氣逸散超標！黃光一號停機，本班提前結束。':'螺絲滑牙，黃光一號當機。<br>ERR 0x0300　TORQUE OVERLOAD',
      actions:[{label:'查看考績',primary:true,onClick:()=>{scene.setEmoFlash(false);finishRun({cleared:false,failReason:title})}}]});
    return
  }
  if (res.eggType === 'wafer_shatter') {
    triggerAchievement('egg_shatter');
    run.avl = 0;
    showEasterModal({
      badge: 'WAFER SHATTER',
      title: '💥 晶圓破片現場！',
      bodyHtml: '晶圓撞出紅色邊界當場碎成星辰！<br/>全線緊急停機，準備寫檢討報告吧…',
      actions: [{
        label: '含淚進入結算',
        primary: true,
        onClick: () => finishRun({ cleared: false, failReason: '晶圓破片事故' })
      }]
    });
    run.paused = true;
    return;
  }

  if (res.eggType === 'reticle_damage') {
    triggerAchievement('egg_damage');
    if (run.skill.immuneLongDown) {
      showSkillCutIn(run.charDef.id);
      run.avl = Math.max(5, run.avl - 10);
      showToast('😴 愛睏同事 免疫 LONG DOWN！對啊對啊～', 2200);
      updateHudUI();
      return;
    }
    run.avl = 0;
    showEasterModal({
      badge: 'LONG DOWN',
      title: '🚨 光罩 Damage Mode！',
      bodyHtml: '清光罩連續誤點空白處超過 2 下！<br/>光罩刮傷觸發 <strong>LONG DOWN</strong>，直接結束值班。',
      actions: [{
        label: '面對考績 I',
        primary: true,
        onClick: () => finishRun({ cleared: false, failReason: '光罩 Damage Mode 觸發 LONG DOWN' })
      }]
    });
    run.paused = true;
    return;
  }

  // 一般失誤或逾時（若 長官 正在盯場則額外多扣 6%）
  const ddExtra = run.ddWatchTimer > 0 ? 6 : 0;
  if (ddExtra) run.ddFailed = true;
  const dmg = 16 + ddExtra;
  run.avl = Math.max(0, run.avl - dmg);
  showToast(`❌ ${res.reason}（AVL -${dmg}%${ddExtra ? ' · 長官 皺眉' : ''}）`, 1800);
  renderItemBar();
  updateHudUI();
  if (run.avl <= 0 && !tryGuaiguaiMiracle()) {
    finishRun({ cleared: false, failReason: 'Alarm 排除失敗，妥善率歸零' });
  }
}

/* ==================== 7. 局內按鈕：重開機、EMO、退出 ==================== */
function handleRebootClick() {
  if (!run || !run.active || run.paused || minigames.isOpen()) return;
  const now = Date.now();
  run.rebootTimes = run.rebootTimes.filter(t => now - t < 3500);
  run.rebootTimes.push(now);

  // 狂按觸發 LONG DOWN 彩蛋
  if (run.rebootTimes.length >= GAME_RULES.REBOOT_SPAM_THRESHOLD) {
    if(run.mode==='trainee'){run.rebootTimes=[];showToast('先別一直重開機，等一下再試。');return}
    triggerAchievement('egg_longdown');
    if (run.skill.immuneLongDown) {
      showSkillCutIn(run.charDef.id);
      run.rebootTimes = [];
      showToast('😴 對啊對啊，愛睏同事 免疫 LONG DOWN！', 2200);
      return;
    }
    run.avl = 0;
    run.paused = true;
    audio.playSfx('emo');
    showEasterModal({
      badge: 'LONG DOWN',
      title: '💀 狂按重開機 → LONG DOWN！',
      bodyHtml: `你把${MACHINE_NAME}狂按重開機到系統崩潰！<br/>AVAILABILITY 瞬間歸零，大當機啦！`,
      actions: [{
        label: '認命去看考績',
        primary: true,
        onClick: () => finishRun({ cleared: false, failReason: '狂按重開機觸發 LONG DOWN' })
      }]
    });
    return;
  }

  if (run.alarms.length === 0) {
    audio.playSfx('click');
    showToast('場上目前沒有 Alarm，別亂重開機！', 1400);
    return;
  }

  const chance = run.skill.rebootChance || GAME_RULES.BASE_REBOOT_CHANCE;
  if (Math.random() < chance) {
    const removedAlarm=run.alarms.shift();
    const chainCompleted=updateIncidentOutcome(removedAlarm?.id,true,true);
    scene.setActiveAlarms(run.alarms);
    renderAlarmDock();
    run.score += 260;if(run.skill.rebootChance)showSkillCutIn(run.charDef.id);
    audio.playSfx('reboot_ok');
    scene.spawnSparks(0, 2.2, -1.8, 12, 0x38bdf8);
    showToast(chainCompleted?'連鎖事故結案！ +'+run.incident.bonus+' 分':'🔄 重開機奇蹟生效！直接消掉 1 個 Alarm！', 1700);
    if(chainCompleted||run.incident)checkpoint();
  } else {
    const penalty=run.mode==='trainee'?3:6;run.avl = Math.max(0, run.avl - penalty);
    audio.playSfx('reboot_fail');
    showToast('🔄 重開機沒效… 妥善率 -'+penalty+'%！', 1500);
    if (run.avl <= 0) {
      finishRun({ cleared: false, failReason: '重開機賭輸，妥善率歸零' });
    }
  }
  updateHudUI();
}

function handleEmoClick() {
  if (!run || !run.active || run.paused) return;
  minigames.forceAbort();
  hideDistraction();
  run.paused = true;
  run.avl = 0;

  clearShift();scene.triggerMachineExplosion();
  $('screen-hud').classList.add('hidden');
  audio.playSfx('explosion');
  triggerAchievement('egg_emo_boom');

  setTimeout(() => {
    showEasterModal({
      badge: 'EMERGENCY OFF',
      title: '💥 一鍵 EMO：兩手一攤，放棄治療',
      bodyHtml: `你果斷拍下紅色 EMO 急停鈕！<br/>${MACHINE_NAME}在眼前華麗解體，今天提早收工（考績 I 確定）。`,
      actions: [{
        label: '前往下班結算',
        primary: true,
        onClick: () => finishRun({ cleared: false, failReason: '拍下 EMO 放棄治療' })
      }]
    });
  }, 1500);
}

function handleHudQuitClick() {
  if (!run || !run.active || run.paused) return;
  minigames.forceAbort();
  run.paused = true;
  triggerAchievement('egg_dd_teach');
  audio.playSfx('alarm');

  showEasterModal({
    badge: '長官 攔截',
    title: '👀 半路想溜，迎面撞見 長官！',
    bodyHtml: `長官 拍了拍你的肩膀問：<br/><strong>「${COPY.QUIT_DD_PROMPT}」</strong>`,
    actions: [
      {
        label: '不用了謝謝！我馬上回去修機',
        primary: true,
        onClick: () => {
          if (run) {
            run.paused = false;
            run.lastTs = performance.now();
          }
        }
      },
      {
        label: '我真的撐不住了（放棄本局回主畫面）',
        primary: false,
        onClick: () => abortRunToHome()
      }
    ]
  });
}

/* ==================== 8. 底部 6 顆圓點道具使用 ==================== */
const itemArt=[`<svg aria-hidden="true"
  class="lucide lucide-headset"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2.4"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M3 11h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Zm0 0a9 9 0 1 1 18 0m0 0v5a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3Z" />
  <path d="M21 16v2a4 4 0 0 1-4 4h-5" />
</svg>`,`<svg aria-hidden="true"
  class="lucide lucide-banknote"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2.4"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <rect width="20" height="12" x="2" y="6" rx="2" />
  <circle cx="12" cy="12" r="2" />
  <path d="M6 12h.01M18 12h.01" />
</svg>`,`<svg aria-hidden="true"
  class="lucide lucide-utensils"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2.4"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
  <path d="M7 2v20" />
  <path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
</svg>`,`<svg aria-hidden="true"
  class="lucide lucide-heart"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2.4"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
</svg>`,`<svg aria-hidden="true"
  class="lucide lucide-trophy"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2.4"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
  <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
  <path d="M4 22h16" />
  <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
  <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
  <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
</svg>`,`<svg aria-hidden="true"
  class="lucide lucide-wrench"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2.4"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
</svg>`];
function renderItemBar() {
  const bar = $('item-bar');
  if (!bar || !run) return;
  bar.innerHTML = '';

  const isUrgent = run.avl < 45 || run.alarms.length >= 3;

  HELPER_ITEMS.forEach((item,index) => {
    const count = run.items[item.id] || 0;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `item-dot${count > 0 ? ' has-stock' : ''}${count > 0 && isUrgent ? ' urgent' : ''}`;
    btn.innerHTML = `
      <span class="item-icon">${itemArt[index]}</span>
      <span class="item-label">${item.shortLabel}</span>
      <span class="item-count">${count}</span>
    `;
    btn.addEventListener('click', () => useHelperItem(item.id));
    bar.appendChild(btn);
  });
}

function useHelperItem(itemId) {
  if (!run || !run.active || run.paused || minigames.isOpen()) return;
  const count = run.items[itemId] || 0;

  // Call MAE 沒庫存硬連點彩蛋
  if (itemId === 'call_mae' && count <= 0) {
    run.maeZeroClicks += 1;
    audio.playSfx('fail');
    if (run.maeZeroClicks >= 3) {
      triggerAchievement('egg_mae_angry');
      run.paused = true;
      run.avl = 0;
      showEasterModal({
        badge: 'MAE 暴怒',
        title: `💢 ${COPY.MAE_ZERO_FAIL}`,
        bodyHtml: 'Call MAE 庫存明明是 0 還拼命狂叩！<br/>對講機傳來怒吼後直接被判值班失敗。',
        actions: [{
          label: '乖乖去結算',
          primary: true,
          onClick: () => finishRun({ cleared: false, failReason: COPY.MAE_ZERO_FAIL })
        }]
      });
    } else {
      showToast(`📞 Call MAE 沒庫存了！（別硬按 ${run.maeZeroClicks}/3）`, 1400);
    }
    return;
  }

  if (count <= 0) {
    audio.playSfx('fail');
    const quips = {
      bonus_heal: '💰 分紅還沒開獎，先吃主管畫的大餅吧！',
      meal_card: '🍱 餐補餘額 0 元，今天只能喝無塵室空氣！',
      charity_gift: '🎁 愛心市集已經收攤了，明天請早！',
      sports_bonus: '🏅 運動會還沒辦，先去走廊跑兩圈！',
      cs_support: '🛠 原廠 CS 在路上塞車，可到「福利社」直接叫人！'
    };
    showToast(quips[itemId] || '目前沒有此道具庫存！', 1700);
    return;
  }

  // 扣除庫存（原廠 CS 支援為跨局消耗）
  if (itemId === 'cs_support') {
    if(run.freeCS>0)run.freeCS--;else if (!consumeCsSupport()) return;
    run.items.cs_support = getSave().csSupport+(run.freeCS||0);
  } else {
    run.items[itemId] -= 1;
  }

  run.usedItems=(run.usedItems||0)+1;
  switch (itemId) {
    case 'call_mae':
      if (run.alarms.length > 0) {
        const removedAlarm=run.alarms.shift();
        const chainCompleted=updateIncidentOutcome(removedAlarm?.id,true,true);
        scene.setActiveAlarms(run.alarms);
        renderAlarmDock();
        // MAE preserves existing combo, does not create a new combo step.
        if(run.combo>0)run.comboDecay = 1.0;
        run.score += 380;
        audio.playSfx('item');
        if (run.skill.maeHeal){showSkillCutIn(run.charDef.id,null,{target:'#avl-val'});run.avl = Math.min(100, run.avl + run.skill.maeHeal)}
        showToast(chainCompleted?'連鎖事故結案！ +'+run.incident.bonus+' 分':`📞 MAE 支援到位！秒消 1 個 Alarm${run.skill.maeHeal ? ` ＋回血 ${run.skill.maeHeal}%` : '（保留 Combo）'}`, 1800);
      } else {
        run.avl = Math.min(100, run.avl + 8);
        audio.playSfx('item');
        showToast('📞 MAE 巡檢完畢，順手幫你補了 +8% 妥善率！', 1600);
      }
      break;

    case 'bonus_heal': {
      const heal = run.skill.healAmount || 28;if(run.skill.healAmount)showSkillCutIn(run.charDef.id,null,{target:'#avl-val'});
      run.avl = Math.min(100, run.avl + heal);
      audio.playSfx('success');
      showToast(`💰 分紅入帳精神百倍！AVAILABILITY +${heal}%`, 1800);
      break;
    }

    case 'meal_card':
      if (Math.random() < 0.25) {
        audio.playSfx('fail');
        showToast(`🍱 刷餐失敗：${COPY.MEAL_FAIL}！`, 2200);
      } else {
        run.comboFreezeTimer = 8.0;
        run.avl = Math.min(100, run.avl + 10);
        audio.playSfx('item');
        showToast('🍱 刷餐成功！Combo 凍結 8 秒＋妥善率 +10%', 1800);
      }
      break;

    case 'charity_gift':
      if (Math.random() < 0.25) {
        if (run.mode === 'standard') addCoins(-authorPrice(getSave(),20));
        audio.playSfx('fail');
        showToast(`🎁 ${COPY.CHARITY_FAIL}！${run.mode==='standard'?'（反扣 '+authorPrice(getSave(),20)+' 🪙）':''}`, 2200);
      } else if (run.mode === 'standard') {
        addCoins(40);
        audio.playSfx('item');
        showToast('🎁 愛心市集開箱大吉！立即獲得 +40 🪙', 1800);
      } else {
        run.score += 600;
        audio.playSfx('item');
        showToast('🎁 無盡模式不發幣，愛心禮品折抵 +600 分！', 1800);
      }
      break;

    case 'sports_bonus':
      run.sportsBuffTimer = 12.0;
      run.usedSportsBonus = true;
      audio.playSfx('success');
      showToast('🏅 運動會獎金啟動！12 秒內分數 ×2！', 1900);
      break;

    case 'cs_support': {
      const removed = Math.min(3, run.alarms.length);
      const removedAlarms=run.alarms.splice(0, removed);
      let chainCompleted=false;
      for(const a of removedAlarms){if(updateIncidentOutcome(a.id,true,true))chainCompleted=true}
      scene.setActiveAlarms(run.alarms);
      renderAlarmDock();
      run.avl = Math.min(100, run.avl + 18);
      if(removed>0)run.score += removed * 500 + 300;
      audio.playSfx('acheng');
      scene.spawnSparks(0, 2.0, -1.6, 26, 0x38bdf8);
      showToast(chainCompleted?'連鎖事故結案！ +'+run.incident.bonus+' 分':`🛠 原廠 CS 支援神降！一次秒解 ${removed} 個 Alarm＋補血 18%！`, 2200);
      break;
    }

    default:
      break;
  }

  renderItemBar();
  updateHudUI();
  checkpoint();
}

/* ==================== 9. 干擾彈窗（僅純左右拖曳 > 34px 消除） ==================== */
function initDistractionSwipe() {
  const card = $('distraction-card');
  if (!card) return;

  card.addEventListener('pointerdown', (e) => {
    if (!distState.active) return;
    e.preventDefault();
    distState.dragging = true;
    distState.ptrId = e.pointerId;
    distState.startX = e.clientX;
    distState.dx = 0;
    card.style.transition = 'none';
  });

  window.addEventListener('pointermove', (e) => {
    if (!distState.dragging || (distState.ptrId !== null && e.pointerId !== distState.ptrId)) return;
    distState.dx = e.clientX - distState.startX;
    card.style.transform = `translateX(${distState.dx}px) rotate(${distState.dx * 0.04}deg)`;
    card.style.opacity = String(Math.max(0.35, 1 - Math.abs(distState.dx) / 180));
  });

  const finishSwipe = (e) => {
    if (!distState.dragging || (distState.ptrId !== null && e.pointerId !== distState.ptrId)) return;
    distState.dragging = false;
    distState.ptrId = null;
    card.style.transition = 'transform 0.18s ease-out, opacity 0.18s ease-out';

    if (Math.abs(distState.dx) >= GAME_RULES.SWIPE_DISMISS_PX) {
      const dir = distState.dx > 0 ? 1 : -1;
      card.style.transform = `translateX(${dir * 320}px) rotate(${dir * 16}deg)`;
      card.style.opacity = '0';
      audio.playSfx('swipe');
      if (run && run.active) {
        const fast = (performance.now() - (distState.shownAt || 0)) <= 1800;
        const pts = fast ? 150 : 50;
        run.score += pts;
        if (run.combo > 0) run.comboDecay = fast ? 1.0 : Math.min(1.0, run.comboDecay + 0.35);
        if (trackDailyProgress(getSave(), 'swipe', 1)) persistSave();
        showToast(fast ? '⚡ 秒掛來電！+150 分＋續滿 Combo！' : '📵 掛斷干擾來電！+50 分', 1300);
        updateHudUI();
      }
      setTimeout(() => hideDistraction(), 170);
    } else {
      // 輕點或位移不足 34px：彈回原位
      card.style.transform = 'translateX(0px) rotate(0deg)';
      card.style.opacity = '1';
      audio.playSfx('fail');
    }
  };

  window.addEventListener('pointerup', finishSwipe);
  window.addEventListener('pointercancel', finishSwipe);
}

function showDistraction() {
  const pick = pickRandom(DISTRACTION_CALLERS);
  const index=DISTRACTION_CALLERS.indexOf(pick);
  $('callerPic').innerHTML=[`<svg aria-hidden="true"
  class="lucide lucide-hard-hat"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2.4"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M10 10V5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5" />
  <path d="M14 6a6 6 0 0 1 6 6v3" />
  <path d="M4 15v-3a6 6 0 0 1 6-6" />
  <rect x="2" y="15" width="20" height="4" rx="1" />
</svg>`,`<svg aria-hidden="true"
  class="lucide lucide-calendar-clock"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2.4"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M21 7.5V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3.5" />
  <path d="M16 2v4" />
  <path d="M8 2v4" />
  <path d="M3 10h5" />
  <path d="M17.5 17.5 16 16.3V14" />
  <circle cx="16" cy="16" r="6" />
</svg>`,`<svg aria-hidden="true"
  class="lucide lucide-briefcase-business"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2.4"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M12 12h.01" />
  <path d="M16 6V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
  <path d="M22 13a18.15 18.15 0 0 1-20 0" />
  <rect width="20" height="14" x="2" y="6" rx="2" />
</svg>`,`<svg aria-hidden="true"
  class="lucide lucide-clipboard-check"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2.4"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
  <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
  <path d="m9 14 2 2 4-4" />
</svg>`,`<svg aria-hidden="true"
  class="lucide lucide-radio-tower"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2.4"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M4.9 16.1C1 12.2 1 5.8 4.9 1.9" />
  <path d="M7.8 4.7a6.14 6.14 0 0 0-.8 7.5" />
  <circle cx="12" cy="9" r="2" />
  <path d="M16.2 4.8c2 2 2.26 5.11.8 7.47" />
  <path d="M19.1 1.9a9.96 9.96 0 0 1 0 14.1" />
  <path d="M9.5 18h5" />
  <path d="m8 22 4-11 4 11" />
</svg>`][index];
  $('distraction-card').style.setProperty('--caller',['#ffaf4c','#86c9ee','#f98075','#c3a4f0','#79d9bd'][index]);
  $('dist-caller').textContent = pick.caller;
  $('dist-msg').textContent = pick.msg;
  const card = $('distraction-card');
  card.style.transition = 'none';
  card.style.transform = 'translateX(0px) rotate(0deg)';
  card.style.opacity = '1';

  distState.active = true;
  distState.shownAt = performance.now();
  if (run) run.ahuangDistTimer = 0;
  $('distraction-layer').classList.remove('hidden');
  audio.playSfx('alarm');
}

function hideDistraction() {
  distState.active = false;
  distState.dragging = false;
  distState.ptrId = null;
  $('distraction-layer').classList.add('hidden');
}

/* ==================== 10. HUD 更新與結算 ==================== */
function renderAlarmDock() {
  const dock = $('alarm-dock');
  if (!dock || !run) return;
  dock.innerHTML = '';
  const rows=[0,0];
  run.alarms.forEach(a => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'alarm-chip';
    const side=a.anchorIndex%2;
    btn.style.gridColumn=String(side+1);
    btn.style.gridRow=String(++rows[side]);
    btn.innerHTML=`<svg aria-hidden="true"
  class="lucide lucide-triangle-alert"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2.4"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
  <path d="M12 9v4" />
  <path d="M12 17h.01" />
</svg> <span>${a.alarmLabel}</span>`;
    if(run.incident?.status==='active'&&run.incident.activeId===a.id){
      btn.classList.add('incident-chip');
      btn.querySelector('span').prepend(document.createTextNode('連鎖 '+(run.incident.stage+1)+'/3｜'));
    } else if (a.urgent) {
      btn.classList.add('urgent-alarm');
      const tag = document.createElement('em');
      tag.textContent = '急件';
      btn.prepend(tag);
    }
    btn.dataset.machine='0'+(side+1);
    btn.addEventListener('click', () => openAlarmMinigame(a.id));
    dock.appendChild(btn);
  });
}

function updateIncidentHud(){
  const strip=$('incident-strip');if(!strip)return;
  const info=incidentInfo(run?.incident);
  strip.hidden=!info;
  if(!info){strip.dataset.content='';return}
  const label='連鎖事故｜'+info.title+' · '+info.text;
  if(strip.dataset.content!==label){
    strip.dataset.content=label;strip.textContent=label;strip.title=label;
  }
  strip.dataset.status=info.status;
}
function updateHudUI() {
  if (!run) return;
  updateIncidentHud();
  const clock=$('hud-timer');
  clock.textContent = run.mode !== 'endless'
    ? formatClock(run.timeLeft)
    : formatClock(run.elapsed);
  // Countdown's own one-second display window; no timers or new effects loop.
  const remaining=Math.ceil(run.timeLeft);
  clock.classList.toggle('hud-time-reminder',run.mode!=='endless'&&(remaining===60||remaining===30));
  const val=Math.floor(run.score).toLocaleString(),score=$('hud-score');
  if(score.textContent!==val){
    score.textContent=val;
    if(score.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches)score.animate([{transform:'scale(1.16)',color:'#ffcc48'},{transform:'scale(1)'}],{duration:260});
  }
  $('hud-combo').textContent = run.sportsBuffTimer > 0 ? `${run.combo} (×2)` : String(run.combo);
  $('hud-alarm-count').textContent = run.alarms.length ? run.alarms.length+' 個警報' : '運轉正常';
  $('screen-hud').classList.toggle('warning',run.avl<35);
  $('hud-alarm-count').classList.toggle('ok',!run.alarms.length);
  $('screen-hud').classList.toggle('streak',run.combo>=5);
  $('screen-hud').classList.toggle('fever',run.combo>=10);
  $('avl-val').textContent = `${Math.ceil(run.avl)}%`;
  $('avl-bar-fill').style.width = `${Math.max(0, Math.min(100, run.avl))}%`;
  $('combo-decay-fill').style.width = `${Math.max(0, Math.min(100, run.comboDecay * 100))}%`;
}

function abortRunToHome(keep=false) {
  if(!keep)clearShift();
  minigames.forceAbort();
  hideDistraction();
  if (runRafId) {
    cancelAnimationFrame(runRafId);
    runRafId = null;
  }
  run = null;
  $('screen-hud').classList.add('hidden');
  $('modal-result').classList.add('hidden');
  $('screen-home').classList.remove('hidden');
  scene.setPowerDip(false);
  if ($('power-dip-veil')) $('power-dip-veil').hidden = true;
  if ($('btn-oht-drop')) $('btn-oht-drop').classList.add('hidden');
  if ($('chaos-strip')) $('chaos-strip').hidden = true;
  if ($('modal-temptation')) $('modal-temptation').classList.add('hidden');
  scene.setActiveAlarms([]);
  scene.setMode('home');
  audio.playTrack('lobby');
  refreshHomeUI();
}

function finishRun({ cleared, failReason = '' }) {
  if (!run) return;
  minigames.forceAbort();
  hideDistraction();
  if (runRafId) {
    cancelAnimationFrame(runRafId);
    runRafId = null;
  }

  clearShift();
  const finishedRun = run;
  run = null;

  // 套用阿嘟最終分數倍率與負面輪盤加班加成
  const evDef = SHIFT_EVENTS.find(e => e.id === finishedRun.eventId) || SHIFT_EVENTS[0];
  const scoreMult = (finishedRun.skill.scoreMultiplier || 1.0) * (evDef.scoreMult || 1.0);
  const finalScore = Math.round(finishedRun.score * scoreMult);
  const elapsedSec = Math.floor(finishedRun.elapsed);
  const isEndless = finishedRun.mode === 'endless';
  const isTrainee=finishedRun.mode==='trainee';

  // 考績與扭蛋幣結算（負面輪盤提供加班費倍率）
  const gradeObj = isEndless
    ? { grade: '∞', label: `無盡撐班 ${formatClock(elapsedSec)}` }
    : isTrainee ? {grade:cleared?'N':'I',label:cleared?'新人跟值完成！不列入正式考績。':'跟值練習結束，再接再厲。'} : evaluateGrade(finalScore, cleared);

  let earnedCoins = 0;
  if (!isEndless) {
    const baseCoins = cleared ? GAME_RULES.CLEAR_COINS : GAME_RULES.FAIL_COINS;
    const sportsExtra = (cleared && finishedRun.usedSportsBonus) ? 30 : 0;
    const coinMult = (finishedRun.skill.coinMultiplier || 1.0) * (evDef.coinMult || 1.0);
    earnedCoins = Math.round((baseCoins + sportsExtra) * coinMult * (isTrainee?.4:1));
    addCoins(earnedCoins);if(finishedRun.skill.coinMultiplier||finishedRun.skill.scoreMultiplier)showSkillCutIn(finishedRun.charDef.id);
  }

  // 更新存檔統計與成就
  const s = getSave();
  const incidentRecord=incidentDiary(finishedRun.incident);
  recordDiary(s,finishedRun,{finalScore,elapsedSec,grade:gradeObj.grade,earnedCoins,cleared,...(incidentRecord||{})});
  if(isTrainee){
    s.stats.traineePlays=(s.stats.traineePlays||0)+1;
    if(cleared)s.stats.traineeClears=(s.stats.traineeClears||0)+1;
    s.stats.bestTraineeScore=Math.max(s.stats.bestTraineeScore||0,finalScore);
  }else{
    s.stats.plays += 1;s.stats.maxCombo = Math.max(s.stats.maxCombo, finishedRun.maxCombo);
  }

  if (isEndless) {
    if (finalScore > s.stats.bestEndlessScore) s.stats.bestEndlessScore = finalScore;
    if (elapsedSec > s.stats.bestEndlessTime) s.stats.bestEndlessTime = elapsedSec;
  } else if(!isTrainee){
    if (cleared) {
      s.stats.clears += 1;
      s.stats.bestClearedScore = Math.max(s.stats.bestClearedScore || 0, finalScore);
    }
    if (finalScore > s.stats.bestStdScore) {
      s.stats.bestStdScore = finalScore;
      s.stats.bestStdChar = finishedRun.charDef?.id||s.selectedChar;
    }
    // 最高考績獨立以通關最高分計算，避免高分翻車將歷史最佳考績覆寫成 I
    s.stats.bestStdGrade = s.stats.bestClearedScore > 0
      ? evaluateGrade(s.stats.bestClearedScore, true).grade
      : 'I';
  }
  if (!isEndless && !isTrainee && cleared) {trackDailyProgress(s, 'clear', 1);s.officeGoodLuck={id:s.shiftDiary?.[0]?.date||String(Date.now()),found:Math.random()<.25,amount:10+Math.floor(Math.random()*11),checked:false};}
  if (isEndless) trackDailyProgress(s, 'endless', elapsedSec);
  const earnedBlindbox = !isTrainee&&awardShiftTicket(s,{cleared,isEndless,elapsedSec});
  if(!isTrainee)releaseFortune(s,{cleared,isEndless,elapsedSec,solved:finishedRun.solved});
  persistSave();
  const newlyUnlocked = isTrainee?[]:checkProgressAchievements();

  // 切換介面與音效
  scene.setPowerDip(false);
  if ($('power-dip-veil')) $('power-dip-veil').hidden = true;
  if ($('btn-oht-drop')) $('btn-oht-drop').classList.add('hidden');
  if ($('chaos-strip')) $('chaos-strip').hidden = true;
  if ($('modal-temptation')) $('modal-temptation').classList.add('hidden');
  $('screen-hud').classList.add('hidden');
  scene.setActiveAlarms([]);
  audio.playSfx(cleared ? 'success' : 'fail');
  audio.playTrack('lobby');

  $('res-title').textContent = isEndless
    ? '無盡加班結束'
    : (isTrainee?(cleared?'新人跟值完成':'新人練習結束'):(cleared ? COPY.CLEAR_TITLE : '值班失敗'));
  $('res-subtitle').textContent = failReason || gradeObj.label;
  $('res-grade').textContent = gradeObj.grade;

  // 繪製 Canvas 2D 隨機下班休息插畫（含指定文案）
  renderRestIllustration($('rest-art-canvas'), { cleared, grade: gradeObj.grade });

  const statsEl = $('res-stats');
  statsEl.innerHTML = `
    <div class="stat-cell"><span>最終分數</span><strong>${finalScore.toLocaleString()}</strong></div>
    <div class="stat-cell"><span>最高連擊</span><strong>${finishedRun.maxCombo} Combo</strong></div>
    <div class="stat-cell"><span>撐班時間</span><strong>${formatClock(elapsedSec)}</strong></div>
    <div class="stat-cell"><span>獲得扭蛋幣</span><strong>${isEndless && finishedRun.eventId!=='happy' ? '0（無盡模式）' : `+${earnedCoins} 🪙`}</strong></div>
  `;

  if(earnedBlindbox){
    const cell=document.createElement('div');cell.className='stat-cell';
    cell.innerHTML='<span>盲盒配送券</span><strong>+1 📦</strong>';statsEl.append(cell);
  }
  if(incidentRecord){
    const cell=document.createElement('div');cell.className='stat-cell';
    const label=document.createElement('span');label.textContent=incidentRecord.incidentTitle;
    const value=document.createElement('strong');value.textContent=incidentRecord.incidentResult;
    cell.append(label,value);statsEl.append(cell);
  }
  const diaryButton=document.createElement('button');diaryButton.className='btn-secondary-ps1';diaryButton.textContent='查看值班日記';diaryButton.onclick=()=>showDiary(getSave().shiftDiary);statsEl.append(diaryButton);
  $('btn-res-studio').onclick = () => {
    audio.playSfx('click');
    studio.open({
      mode: finishedRun.mode,
      score: finalScore,
      timeSec: elapsedSec,
      grade: gradeObj.grade
    });
  };
  $('btn-res-retry').onclick = () => {
    audio.playSfx('click');
    beginShift(finishedRun.mode);
  };
  const officeBtn=$('btn-res-office');if(officeBtn){officeBtn.hidden=isEndless||!cleared;officeBtn.onclick=()=>{if(isEndless||!cleared)return;abortRunToHome();openOfficeAfterShift();}}
  $('btn-res-home').onclick = () => {
    audio.playSfx('click');
    abortRunToHome();
  };

  renderResultScratch(!isEndless && !isTrainee && cleared);
  $('modal-result').classList.remove('hidden');
  refreshHomeUI();
  notifyAchievements(newlyUnlocked);
}

/* ==================== 11. 雙池扭蛋機（單抽 100 / 五連 425） ==================== */
function openGachaModal() {
  refreshGachaView();
  $('gacha-results').classList.add('hidden');
  $('gacha-stage').classList.remove('hidden');
  $('gacha-stage').innerHTML = '<div class="gacha-capsule-idle">選擇抽取次數</div>';
  $('modal-gacha').classList.remove('hidden');
}

const crewGroups = { UR: [], SR: [], R: [], N: [] };
CHARACTERS.filter(c => !c.defaultUnlocked && !c.secretUnlock).forEach(c => {
  const tier = crewTier(c);
  crewGroups[tier].push(c);
});
function refreshGachaView() {
  const save=getSave(),rate=collectorRate(save),suffix=rate?'（'+(isAuthor(save)?'作者':'阿韋')+'省 '+Math.round(rate*1000)/10+'%）':'';
  $('gacha-coins').textContent = save.coins.toLocaleString();
  $('btn-pull-1').textContent='單抽 '+gachaPrice(save,1)+' 🪙'+suffix;
  $('btn-pull-5').textContent='五連抽 '+gachaPrice(save,5)+' 🪙'+(rate?suffix:'（85折）');
  const p = getSave().crewPity;
  $('gacha-pool-desc').textContent = activeGachaPool === 'pool_char'
    ? '基礎機率：角色 70%・服色 20%・CS 10%' + Object.entries(CREW_GACHA.tiers).map(([tier,rate]) => `\n${tier} ${rate}%（各 ${(rate/crewGroups[tier].length).toFixed(2)}%） ${crewGroups[tier].map(c=>c.name).join('、')}`).join('') + `\n剩餘保底：角色 ${4-p.character} 抽 / SR以上 ${20-p.sr} 抽 / UR ${50-p.ur} 抽`
    : ACCESSORIES.filter(a=>a.tier!=='EX'||a.draw).length+' 款裝備　'+Object.entries(GEAR_ODDS).map(([k,v])=>k+' '+v+'%').join(' · ')+'。2027 EX 60 抽保底，剩 '+(NEWYEAR_PITY-getSave().newYearPity)+' 抽；未集齊優先補缺件。';
}
function rollSingleItem(poolId) {
  const r = Math.random();
  if (poolId === 'pool_char') {
    const p = getSave().crewPity;
    const limits = CREW_GACHA.pity;
    const allowed = p.ur >= limits.ur-1 ? ['UR'] : p.sr >= limits.sr-1 ? ['UR','SR'] : p.character >= limits.character-1 ? ['UR','SR','R','N'] : ['UR','SR','R','N','suit','cs'];
    const weights = {...CREW_GACHA.tiers, suit: CREW_GACHA.suit, cs: CREW_GACHA.cs};
    let ticket = r * allowed.reduce((sum,k)=>sum+weights[k],0);
    const tier = allowed.find(k=>(ticket-=weights[k])<0) || allowed.at(-1);
    const isChar = !!crewGroups[tier];
    p.character = isChar ? 0 : p.character+1;
    p.sr = ['UR','SR'].includes(tier) ? 0 : p.sr+1;
    p.ur = tier==='UR' ? 0 : p.ur+1;
    if (isChar) {
      const picked = pickRandom(crewGroups[tier]);
      const res = grantCharacter(picked.id);
      const skill = picked.getSkillStats(res.stars);
      return {
        rare: tier==="UR"||tier==="SR",tier,
        title: `[${tier}] ${picked.name}`,
        sub: res.status === 'new'
          ? `NEW！1★｜${skill.text}`
          : res.status === 'star_up'
            ? `升星至 ${res.stars}★！${skill.text}`
            : `已滿 5★，退還 ${res.rebate} 🪙`
      };
    }
    if (tier === 'suit') {
      const suitPool = SUIT_COLORS.filter(u => !u.defaultUnlocked && !u.honor && !u.scoreUnlock);
      const picked = pickRandom(suitPool);
      const res = grantSuit(picked.id);
      return {
        rare: false,
        title: `🧥 ${picked.name}無塵服`,
        sub: res.status === 'new' ? 'NEW！已解鎖服色' : `重複服色，退還 ${res.rebate} 🪙`
      };
    }
    addCsSupport(1);
    return { rare: true, title: '🛠 原廠 CS 支援', sub: '跨局道具庫存 +1' };
  }

  // 池 B：舊有四款 EX 成就／夢境仍不可抽；新增六款 2027 EX 進裝備池。
  const result=rollAccessoryReward(getSave(),r,Math.random());
  if (result.item) {
    const tier=result.tier,picked=result.item;
    const res=grantAccessory(picked.id);
    return {
      rare:['SR','UR','EX'].includes(tier),tier,
      title:`[${tier}] ${picked.icon} ${picked.name}`,
      sub:res.status==='new'?'NEW！純外觀配件':`重複配件，退還 ${res.rebate} 🪙`
    };
  }
  addCsSupport(1);
  return { rare: true, title: '🛠 原廠 CS 支援', sub: '跨局道具庫存 +1' };
}

function executeGachaPull(count) {
  if (gachaBusy) return;
  const poolAtPull=activeGachaPool;
  const cost = gachaPrice(getSave(),count);
  if (!spendCoins(cost)) {
    audio.playSfx('fail');
    showToast(`扭蛋幣不足（需要 ${cost} 🪙）！去值班或領取日誌補償吧`, 2000);
    return;
  }
  if(collectorRate(getSave()))showSkillCutIn(getSave().selectedChar);

  gachaBusy = true;
  refreshHomeUI();
  audio.playSfx('gacha_spin');

  const stage = $('gacha-stage');
  const resultsEl = $('gacha-results');
  resultsEl.classList.add('hidden');
  stage.classList.remove('hidden');
  stage.innerHTML = `<div style="font-size:18px;">晶圓盒開啟中（${count === 5 ? '五連抽' : '單抽'}）…</div>`;

  const pulls = Array.from({ length: count }, () => rollSingleItem(poolAtPull));
  refreshGachaView();
  setTimeout(() => {
    const hasRare = pulls.some(p => p.rare);
    audio.playSfx(hasRare ? 'gacha_rare' : 'success');

    stage.classList.add('hidden');
    resultsEl.innerHTML = '';
    pulls.forEach(p => {
      const card = document.createElement('div');
      card.className = `gacha-card${p.rare ? ' rare' : ''}`;
      if(p.tier)card.dataset.tier=p.tier;
      card.innerHTML = `<strong>${p.title}</strong><div class="muted-text" style="margin-top:4px;line-height:1.3;">${p.sub}</div>`;
      resultsEl.appendChild(card);
    });
    resultsEl.classList.remove('hidden');

    const newlyUnlocked = checkProgressAchievements();
    notifyAchievements(newlyUnlocked);
    refreshHomeUI();
    gachaBusy = false;
  }, 560);
}

/* ==================== 12. 成就、手冊、更新日誌與離職彩蛋 ==================== */
function renderAchievementsModal() {
  const s = getSave();
  const unlockedCount = ACHIEVEMENTS.filter(a=>s.achievements[a.id]).length;
  $('ach-summary').textContent = `${unlockedCount} / ${ACHIEVEMENTS.length}`;

  const list = $('ach-list');
  list.innerHTML = '';
  renderHonorRewards(list);

  ACHIEVEMENTS.filter(a => {
    if (activeAchFilter === 'normal') return !a.hidden;
    if (activeAchFilter === 'hidden') return a.hidden;
    return true;
  }).forEach(a => {
    const isUnlocked = Boolean(s.achievements[a.id]);
    const row = document.createElement('div');
    row.className = `ach-row${isUnlocked ? ' unlocked' : ''}`;
    const title = (a.hidden && !isUnlocked) ? '🔒 隱藏彩蛋成就' : `${isUnlocked ? '✅' : '⬜'} ${a.name}`;
    const desc = (a.hidden && !isUnlocked) ? a.hint : a.desc;

    row.innerHTML = `
      <div>
        <div class="ach-title">[${a.tier}] ${title}</div>
        <div class="ach-desc">${desc}</div>
      </div>
      <div class="ach-reward">${isUnlocked ? '已領取' : `+${a.reward} 🪙`}</div>
    `;
    if(a.hidden&&isUnlocked){
      const b=document.createElement('button');b.className='eggPic';b.textContent='拍立得';
      b.onclick=()=>studio.open({egg:a.id,mode:selectedMode});
      row.lastElementChild.replaceWith(b);
    }
    list.appendChild(row);
  });
}

function renderGuideModal() {
  const wrap = $('guide-content');
  if (!wrap) return;
  const itemRows = HELPER_ITEMS.map(i => `<li><strong>${i.icon} ${i.name}</strong>：${i.desc}</li>`).join('');
  const gradeRows = GRADES.map(g => `<li><strong>${g.grade}</strong>（${g.min > 0 ? `≥ ${g.min.toLocaleString()} 分` : '未滿 4,000 或失敗'}）：${g.label}</li>`).join('');

  wrap.innerHTML = `
    <div class="guide-card">
      <h3>🔧 值班核心操作</h3><p>新人認證可單獨練習 26 關。正式當班點「暫存」回首頁，按「繼續值班」接回進度。進行中的警報從該關開頭重做。更換檔案前請先備份繼承碼。</p>
      <p>• 標準模式 <strong>1:30</strong> 撐完即「${COPY.CLEAR_TITLE}」（給 100 幣；失敗保底 20 幣）；無盡模式難度無限遞增、不發幣、獨立計分。<br/>
      • 場上冒煙出現 Alarm 時，點擊機台警標或下方紅色 Alarm 按鈕進入小遊戲（依任務限時 5 至 8 秒）。<br/>
      • 干擾來電請<strong>純左右拖曳滑開超過 34px</strong>，輕點會彈回！<br/>
      • 主畫面無操作發呆 <strong>10 秒</strong>角色會睡著進入「夢境小房間」自由互動。</p>
    </div>
    <div class="guide-card">
      <h3>🎒 底部 6 顆幫手道具（每局起始 0，解關掉落）</h3>
      <ul style="padding-left:18px;margin:4px 0;">${itemRows}</ul>
    </div>
    <div class="guide-card">
      <h3>📊 考績評價門檻</h3>
      <ul style="padding-left:18px;margin:4px 0;">${gradeRows}</ul>
    </div>
  <button id="btn-replay-fab-guide" class="btn-primary-ps1" type="button">重看新人教學</button>
  `;
  $("btn-replay-fab-guide").onclick=()=>{$("modal-guide").classList.add("hidden");maybeFirstFabGuide(true)};
}

// v0.75 gift is separate from the older 850-coin compensation. Keep its marker in
// the same persisted save as the tickets, so a failed write never grants twice.
function claimV075UpdateTicket(){
  const s=getSave();
  if(s.claimedV075UpdateTicket===true)return true;
  const previous=s.blindbox.tickets,flag=s.claimedV075UpdateTicket;
  if(previous>=99999)return false;
  s.blindbox.tickets=previous+1;s.claimedV075UpdateTicket=true;
  if(!persistSave()){
    s.blindbox.tickets=previous;
    if(flag===undefined)delete s.claimedV075UpdateTicket;else s.claimedV075UpdateTicket=flag;
    return false;
  }
  refreshHomeUI();return true;
}
const VERSION_COMIC_EN={'70':'Blind Box Delivery','71':'No More Wheel Rerolls','72':'New Coworkers','73':'Golden New Year Set','74':'Office Break','75':'Office Makeover','76':'Meeting Room Showdown','77':'Plush Toys & Office Life'};
function updateCover(){
  const wrap=document.createElement('div');wrap.className='changelog-thumb-wrap update-cover-frame';
  const banner=document.createElement('img');banner.className='update-cover';banner.src='./assets/changelog/v077.webp?v=077comic1';banner.alt='值班大作戰更新主視覺';
  const english=document.createElement('span');english.className='changelog-thumb-en';english.dataset.noI18n='';english.innerHTML='<small>v0.77</small><b>'+VERSION_COMIC_EN['77']+'</b>';
  banner.onerror=()=>{banner.onerror=null;banner.src='./assets/skill-cutin/update-cover.webp?v=076cover1';english.remove()};
  wrap.append(banner,english);return wrap;
}
function updateTicketCard(){
  const card=document.createElement('div');card.className='update-ticket-card';
  const text=document.createElement('div');
  text.innerHTML='<strong>🎁 v0.75 更新補領 免費盲盒券 ×1</strong><p>領到的券可到首頁「工位盲盒」使用，兩彈都通用。</p><p><b>其他取得方式</b>：標準模式成功下哨、無盡模式撐滿 90 秒各送一張；每日 3 項任務全破領獎時，另有 30% 機率加送一張。</p>';
  const status=document.createElement('button');status.type='button';status.className='btn-primary-ps1 compact update-ticket-claim';
  const update=()=>{const claimed=getSave().claimedV075UpdateTicket===true;status.textContent=claimed?'已領取 ✓':'免費領取 ×1';status.disabled=claimed};
  update();status.onclick=()=>{if(claimV075UpdateTicket()){audio.playSfx('gacha_rare');showToast('🎁 更新贈送：盲盒券 ×1',2500);update()}else showToast('未能領取，請確認儲存空間或券數上限。',2800);};
  card.append(text,status);return card;
}
function markChangelogSeen(){
  const s=getSave();s.seenChangelogVersion=APP_VERSION;s.seenOfficeLifePatch=true;s.seenOfficeDetailPatch=true;s.seenTraineePatch=true;s.seenArtPbrPatch=true;persistSave();
}
let updateOnContinue=null,updateOnHistoryClose=null;
function openUpdateReminder(proceed=null){
  updateOnContinue=typeof proceed==='function'?proceed:null;
  const latest=CHANGELOG_V2[0];
  $('update-news-version').textContent=APP_VERSION;
  $('update-news-title').textContent=latest.title.replace(APP_VERSION,'').trim();
  const items=$('update-news-items');items.replaceChildren();
  claimV075UpdateTicket();items.append(updateCover(),updateTicketCard());
  const icons=['🐾','⚙','💗','📦','📋'];
  latest.items.forEach((line,i)=>{
    const card=document.createElement('article'),icon=document.createElement('span'),txt=document.createElement('p');
    card.className='update-news-item';icon.className='update-news-icon';icon.textContent=icons[i%icons.length];txt.textContent=line;card.append(icon,txt);items.append(card);
  });
  $('update-news-comp').hidden=!!getSave().claimedMigrationV2;
  $('modal-update-news').classList.remove('hidden');
  $('btn-update-continue').focus({preventScroll:true});
}
function closeUpdateReminder(history=false){
  markChangelogSeen();$('modal-update-news').classList.add('hidden');resetHomeIdle();
  const proceed=updateOnContinue;updateOnContinue=null;
  if(history){updateOnHistoryClose=proceed;openChangelogModal();}
  else{refreshHomeUI();if(proceed)proceed();}
}
function openChangelogModal() {
  const list = $('changelog-list');
  const coverFor=title=>{const m=String(title).match(/^v0\.(7[0-7])\b/);return m?'<div class="changelog-thumb-wrap"><img class="changelog-thumb" src="./assets/changelog/v0'+m[1]+'.webp?v=077comic1" alt="v0.'+m[1]+' 更新主視覺" loading="lazy" decoding="async"><span class="changelog-thumb-en" data-no-i18n><small>v0.'+m[1]+'</small><b>'+VERSION_COMIC_EN[m[1]]+'</b></span></div>':''};
  list.innerHTML = CHANGELOG_V2.map(sec => `
    <div class="changelog-card">
      ${coverFor(sec.title)}
      <h3>${sec.title}</h3>
      <ul style="padding-left:18px;margin:4px 0;">
        ${sec.items.map(it => `<li>${it}</li>`).join('')}
      </ul>
    </div>
  `).join('') + `<div class="changelog-card"><h3>夜班奇遇 · v0.62a</h3>A 池角色基礎出率 70%，新增 4／20／50 抽保底。<br>新增 Power Cycle、Hold 住 Issue Lot、圍暫存區、維持好 6S，共 26 關。夢境有三個新彩蛋，換裝移至 Air Shower。A 池改為角色分級機率。<br><br>首頁可進新人認證，全部通過可領證。當班自動暫存，進行中的警報會重新出題。標準模式成功下哨滿 60,000 分為 O。阿程非專長關每星加成調為 4%。</div>`;
  claimV075UpdateTicket();list.prepend(updateTicketCard());
  list.querySelectorAll('.changelog-thumb').forEach(img=>{img.onerror=()=>img.closest('.changelog-thumb-wrap')?.remove()});
  const authorForm=document.createElement('form');authorForm.className='changelog-secret-form';
  authorForm.innerHTML='<label for="author-egg-code">作者筆記</label><div><input id="author-egg-code" inputmode="numeric" type="password" pattern="[0-9]{6}" maxlength="6" placeholder="筆記編號" autocomplete="off" required/><button type="submit">確認</button></div><p id="author-egg-status" role="status"></p>';
  const status=authorForm.querySelector('#author-egg-status');
  function showAuthor(){status.textContent='作者阿韋已解鎖・起始五星！';const equip=document.createElement('button');equip.type='button';equip.textContent='立即讓作者阿韋出勤';equip.onclick=()=>{
    const save=getSave();if(!save.unlockedChars.awei_author)return;const before=save.selectedChar;save.selectedChar='awei_author';
    if(!persistSave()){save.selectedChar=before;status.textContent='暫時無法儲存。';return}
    wardrobe.refreshSceneCharacter();refreshHomeUI();status.textContent='作者阿韋・出勤中！';
  };authorForm.append(equip)}
  if(getSave().unlockedChars.awei_author)showAuthor();
  authorForm.onsubmit=e=>{e.preventDefault();const input=authorForm.querySelector('input'),r=unlockAuthorCharacter(input.value);input.value='';
   if(r.status==='new'){audio.playSfx('gacha_rare');showToast('✨ 隱藏 EX 作者阿韋五星報到！');showAuthor();refreshHomeUI()}
   else if(r.status==='already')status.textContent='早就解鎖啦，作者大人。';
   else status.textContent=r.status==='failed'?'儲存失敗，請稍後再試。':'找不到這筆筆記。';
  };list.append(authorForm);
  markChangelogSeen();refreshHomeUI();
  $('modal-changelog').classList.remove('hidden');
  list.scrollTop=0;
}

function triggerResignEasterEgg() {
  triggerAchievement('egg_resign');
  audio.playSfx('fail');
  showEasterModal({
    badge: 'PS1 懷舊離職單',
    title: '📄 還沒開工就離職',
    bodyHtml: `
      <div style="text-align:left;font-family:monospace;line-height:1.7;">
        申請人：${getActiveCharSpec().def.name}<br/>
        所屬機台：${MACHINE_NAME}<br/>
        離職原因：看到排班表就想回家睡覺<br/>
        簽核狀態：<strong style="color:#fca5a5;">系統偵測到房貸與卡費，自動退件</strong>
      </div>
    `,
    actions: [{
      label: '不要離職啦，多休息一下吧！',
      primary: true,
      onClick: () => { showSpeech('先去辦公室放風，今天辛苦了。');openOfficeAfterShift(); }
    },{
      label: COPY.RESIGN_RETURN,
      primary: false,
      onClick: () => showSpeech('好啦好啦，刷卡進無塵室就是了…')
    }]
  });
}

/* ==================== 13. 事件綁定與初始化入口 ==================== */
function bindUIEvents() {
  $('btn-update-continue').onclick=()=>{audio.playSfx('click');closeUpdateReminder(false)};
  $('btn-update-history').onclick=()=>{audio.playSfx('click');closeUpdateReminder(true)};
  $('btn-diary').onclick=()=>{$('modal-tools').classList.add('hidden');showDiary(getSave().shiftDiary)};
  $('goNight').onclick=()=>{
    if(run||dream.active)return;
    resetHomeIdle();$('modal-tools').classList.add('hidden');$('screen-home').classList.add('hidden');dream.enter();
  };
  for(const id of ['settings','more']) $(id).onclick=()=>$('modal-tools').classList.remove('hidden');
  $('home-char-card').onclick=()=>$('modal-profile').classList.remove('hidden');$('btn-meeting-titles').onclick=openMeetingTitles;$('btn-lyric-sync').onclick=openLyricSync;
  $('change').onclick=()=>{$('modal-profile').classList.add('hidden');wardrobe.open()};
  for(const id of ['btn-resign','btn-changelog','btn-save-io']) $(id).addEventListener('click',()=>$('modal-tools').classList.add('hidden'));
  window.addEventListener('keydown',event=>{
    if(event.key==='Escape')for(const id of ['modal-profile','modal-tools'])$(id).classList.add('hidden');
  });
  // 通用彈窗關閉按鈕
  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-close');
      if(targetId==='modal-save-io'&&saveBusy)return;
      audio.playSfx('click');
      if(targetId==='modal-studio'&&!$('modal-ach').classList.contains('hidden'))renderAchievementsModal();
      if (targetId === 'modal-wardrobe') {
        wardrobe.close();
      } else {
        $(targetId).classList.add('hidden');
        if(targetId==='modal-changelog'&&updateOnHistoryClose){const next=updateOnHistoryClose;updateOnHistoryClose=null;next();}

      }
    });
  });

  // 模式切換
  $('tab-mode-std').addEventListener('click', () => {
    selectedMode = 'standard';
    audio.playSfx('click');
    refreshHomeUI();
  });
  $('tab-mode-trainee').addEventListener('click',()=>{selectedMode='trainee';audio.playSfx('click');refreshHomeUI()});
  $('tab-mode-endless').addEventListener('click', () => {
    selectedMode = 'endless';
    audio.playSfx('click');
    refreshHomeUI();
  });

  // 主畫面主要按鈕
  $('btn-start').addEventListener('click', () => {
    audio.playSfx('click');
    if(getSave().shift&&!confirm('開始新的一班會取代目前暫存。確定開新局？'))return;
    beginShift(selectedMode);
  });
  $('btn-wardrobe').addEventListener('click', () => {
    audio.playSfx('click');
    wardrobe.open();
  });
  $('btn-gacha').addEventListener('click', () => {
    audio.playSfx('click');
    openGachaModal();
  });
  $('btn-ach').addEventListener('click', () => {
    audio.playSfx('click');
    renderAchievementsModal();
    $('modal-ach').classList.remove('hidden');
  });
  $('btn-daily')?.addEventListener('click', () => {
    audio.playSfx('click');
    renderDailyModal();
    $('modal-daily').classList.remove('hidden');
  });
  $('btn-shop')?.addEventListener('click', () => {
    audio.playSfx('click');
    renderShopModal();
    $('modal-shop').classList.remove('hidden');
  });
  $('btn-guide').addEventListener('click', () => {
    audio.playSfx('click');
    renderGuideModal();
    $('modal-guide').classList.remove('hidden');
  });
  $('btn-studio').addEventListener('click', () => {
    audio.playSfx('click');
    studio.open({ mode: selectedMode });
  });
  $('btn-resign').addEventListener('click', triggerResignEasterEgg);
  $('btn-changelog').addEventListener('click', () => {
    audio.playSfx('click');
    openChangelogModal();
  });

  // 領取 v2.0.0 十連抽補償（850 幣）
  $('btn-claim-comp').addEventListener('click', () => {
    if (claimMigrationBonus()) {
      audio.playSfx('gacha_rare');
      showToast(`🎁 已領取大改版補償 +${MIGRATION_COMPENSATION_COINS} 扭蛋幣！`, 2600);
      refreshHomeUI();
    }
  });

  for (const [id, key] of [['music-volume','musicVolume'], ['effects-volume','effectsVolume']]) {
    $(id).addEventListener('input', () => {
      const s = getSave();
      s[key] = Number($(id).value);
      $(id+'-value').textContent = `${s[key]}%`;
      audio.setVolumes(s.musicVolume, s.effectsVolume);
      persistSave();
    });
    $(id).addEventListener('change', () => { if (key === 'effectsVolume') audio.playSfx('click'); });
  }
  $('btn-power-saving').addEventListener('click',()=>{const s=getSave();s.powerSaving=!s.powerSaving;persistSave();scene?.setPowerSaving(s.powerSaving);refreshHomeUI();audio.playSfx('click');showToast(s.powerSaving?'🔋 省電模式開啟：30 FPS、低解析度、少特效':'🔋 回到原畫質',1800)});
  // 靜音切換
  $('btn-mute').addEventListener('click', () => {
    const s = getSave();
    s.muted = audio.toggleMute();
    persistSave();
    refreshHomeUI();
  });

  // 局內按鈕
  $('btn-oht-drop')?.addEventListener('click', handleOhtDropClick);
  $('btn-reboot').addEventListener('click', handleRebootClick);
  $('btn-emo').addEventListener('click', handleEmoClick);
  $('btn-hud-quit').addEventListener('click', handleHudQuitClick);

  // 扭蛋池切換與抽獎
  $('gacha-pool-tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('.tab-btn');
    if (!btn || !btn.dataset.pool) return;
    activeGachaPool = btn.dataset.pool;
    $('gacha-pool-tabs').querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
    audio.playSfx('click');
    refreshGachaView();
  });
  $('btn-pull-1').addEventListener('click', () => executeGachaPull(1));
  $('btn-pull-5').addEventListener('click', () => executeGachaPull(5));

  // 成就頁籤篩選
  $('ach-filter-tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('.tab-btn');
    if (!btn || !btn.dataset.afilter) return;
    activeAchFilter = btn.dataset.afilter;
    $('ach-filter-tabs').querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
    audio.playSfx('click');
    renderAchievementsModal();
  });

  // 存檔繼承碼：先產生壓縮碼，再由玩家主動複製（保留 iOS 點擊手勢）。
  const saveArea=$('save-code-area'),saveCopy=$('btn-save-copy'),saveImport=$('btn-save-import'),saveReset=$('btn-save-reset');
  let currentSaveCode='',saveBusy=false;
  function setSaveBusy(busy){
    saveBusy=busy;saveCopy.disabled=busy;saveImport.disabled=busy;saveReset.disabled=busy;saveArea.readOnly=busy;document.querySelector('[data-close="modal-save-io"]').disabled=busy
  }
  $('btn-save-io').addEventListener('click', async () => {
    if(saveBusy)return;
    audio.playSfx('click');
    currentSaveCode='';setSaveBusy(true);
    saveArea.value=tr('正在壓縮存檔碼…');
    $('save-code-status').textContent='正在壓縮存檔碼…';
    $('modal-save-io').classList.remove('hidden');
    try{
      currentSaveCode=await exportSaveCode();
      saveArea.value=currentSaveCode;
      $('save-code-status').textContent='存檔碼長度：'+currentSaveCode.length.toLocaleString()+' 字元';
    }catch(err){
      saveArea.value='';$('save-code-status').textContent='無法產生存檔碼';
      showToast('存檔碼產生失敗：'+err.message)
    }finally{setSaveBusy(false)}
  });
  saveCopy.addEventListener('click', async () => {
    if(saveBusy||!currentSaveCode)return;
    const code=currentSaveCode;
    saveArea.value=code;
    try {
      await navigator.clipboard.writeText(code);
      showToast('💾 已複製存檔繼承碼到剪貼簿！');
    } catch (_) {
      saveArea.select();
      showToast('請長按上方文字框手動複製存檔碼');
    }
  });
  saveImport.addEventListener('click', async () => {
    if(saveBusy)return;
    const code=saveArea.value;setSaveBusy(true);
    try {
      await importSaveCode(code);
      for(const [pool,id] of [['series1','blindbox_work_set'],['series2','blindbox_snack_set'],['series3','blindbox_store_set']]){
        if(completeSet(getSave().blindbox.owned,pool))triggerAchievement(id);
      }
      wardrobe.refreshSceneCharacter();
      refreshHomeUI();
      audio.playSfx('success');
      showToast('✅ 存檔還原成功！');
      $('modal-save-io').classList.add('hidden');
      currentSaveCode='';
    } catch (err) {
      audio.playSfx('fail');
      showToast(`匯入失敗：${err.message}`);
    }finally{setSaveBusy(false)}
  });
  $('btn-save-reset').addEventListener('click', () => {
    if(saveBusy)return;
    if (!window.confirm('確定要清空本機所有紀錄嗎？建議先複製存檔碼備份。')) return;
    if(!resetSave())return;
    wardrobe.refreshSceneCharacter();
    refreshHomeUI();
    showToast('已清空本機存檔');
    $('modal-save-io').classList.add('hidden');
  });
}

function bootstrap() {
  initLanguage();initMarquee();document.addEventListener('fab-languagechange',()=>{if(getSave())refreshHomeUI();});
  initZoomBlockers();
  const save = loadSave();
  audio.init({ muted: save.muted, musicVolume: save.musicVolume, effectsVolume: save.effectsVolume });

  scene = new CleanroomScene({
    canvas: $('game-canvas'),
    fallbackCanvas: $('fallback-2d'),
    powerSaving:save.powerSaving,deferBayLoad:true,
    onCharClick: () => {
      if (dream && dream.active) return;
      const { def } = getActiveCharSpec();
      const s = getSave();
      s.stats.charTaps = (s.stats.charTaps || 0) + 1;
      persistSave();
      audio.playVoice(def.voiceType);
      showSpeech(pickRandom(def.quotes));
      notifyAchievements(checkProgressAchievements());
    },
    onCharThrow: () => {
      if(scene?.mode==='home'&&!introRunning&&!isAnyModalOpen())triggerAchievement('fab_takeoff');
      const { def } = getActiveCharSpec();
      audio.playVoice(def.voiceType);
      audio.playSfx('kick');
      showSpeech(pickRandom(['哇啊啊別亂丟我！', '我在無塵室飛起來了！', '放我下來！還要值班啦！', '救命喔～OHT 都沒我飛得高！']), 2000);
    },
    onAlarmClick: (alarmId) => openAlarmMinigame(alarmId)
  });

  wardrobe = new WardrobeController({
    scene,
    onChange: () => refreshHomeUI()
  });

  minigames = new MinigameManager();

  dream = new DreamController({
    scene,
    onSpeech: (txt) => showSpeech(txt, 2600),
    onUnlockAchievement: (achId) => triggerAchievement(achId),
    onLegendReward: (id)=>{if(getSave().unlockedAccs.includes(id))return false;grantAccessory(id);refreshHomeUI();return true;},
    onSmash: ()=>{if(trackDailyProgress(getSave(),'smash',1))persistSave();},
    onExit: () => {
      $('screen-home').classList.remove('hidden');
      audio.playTrack('lobby');
      resetHomeIdle();
      refreshHomeUI();
    }
  });

  studio = new StudioController({view:scene,
    onExport: (unlocked,msg) => {
      showToast(msg);
      notifyAchievements(unlocked);
    }
  });

  wardrobe.refreshSceneCharacter();
  initDistractionSwipe();
  bindUIEvents();setupShift();setupTraining();
  initBlindbox({onChange:refreshHomeUI,onLuckyDesk:()=>triggerAchievement('office_small_joy'),onSmash:()=>triggerAchievement('office_stress'),onSet:series=>triggerAchievement(({series1:'blindbox_work_set',series2:'blindbox_snack_set',series3:'blindbox_store_set'})[series])});
  if(completeSet(getSave().blindbox.owned,'series1'))triggerAchievement('blindbox_work_set');
  if(completeSet(getSave().blindbox.owned,'series2'))triggerAchievement('blindbox_snack_set');
  if(completeSet(getSave().blindbox.owned,'series3'))triggerAchievement('blindbox_store_set');
  refreshHomeUI();
  setupWelcomeGate();
  startIdleMonitor();
  setInterval(checkHonorCelebration, 700);

  // 首次進入 v2.0.0 自動開啟更新日誌與 850 幣補償領取入口
  if (save.seenChangelogVersion !== APP_VERSION || !save.claimedMigrationV2) {
    // Changelog opens after the loading intro.
  }
}

window.addEventListener('DOMContentLoaded', bootstrap);
// Save only serializable shift data. A pending alarm stays on the board.
function checkpoint(){
 if(!run||!run.active||run.paused||run.avl<=0)return false;
 const {charDef,lastTs,skill,...state}=run;
 getSave().shift=JSON.parse(JSON.stringify({...state,charId:charDef.id}));
 return persistSave()
}
function clearShift(){getSave().shift=null;persistSave()}
function refreshResume(){
 const shift=getSave().shift,btn=$('resume6');btn.hidden=!shift;
 btn.textContent=shift?'繼續值班 · '+(shift.mode==='trainee'?'新人跟值 '+formatClock(shift.timeLeft):shift.mode==='standard'?'剩餘 '+formatClock(shift.timeLeft):'無盡 '+formatClock(shift.elapsed))+' · '+Math.floor(shift.score).toLocaleString()+' 分':'';
}
function setupShift(){
 $('resume6').onclick=()=>{
  const s=getSave(),r=s.shift;if(!r)return;
  selectedMode=r.mode;s.selectedChar=r.charId;wardrobe.refreshSceneCharacter();startGame(r.mode,r);
 };
 $('hold6').onclick=()=>{
  if(!run||run.paused)return;
  if(!checkpoint()){showToast('瀏覽器未允許儲存，請勿關閉遊戲');return}
  abortRunToHome(true);showToast('已暫存，從首頁「繼續值班」接班。')
 };
 window.addEventListener('pagehide',checkpoint);
 document.addEventListener('visibilitychange', () => {
   if (!run) return;
   if (document.hidden) {
     tickGame(performance.now(), true);
     checkpoint();
   } else run.lastTs = performance.now();
 });
 setInterval(checkpoint,1000)
}
function setupTraining(){
 const panel=$('academy'),grid=$('courses'),note=$('coach');
 const refresh=()=>{
  const s=getSave(),done=s.training;
  $('trainingCount').textContent='新人認證　'+done.length+' / '+MINIGAMES.length;
  $('trainingBar').value=done.length;
  grid.replaceChildren();
  MINIGAMES.forEach((m,i)=>{
   const btn=document.createElement('button'),ok=done.includes(m.id);
   btn.className=ok?'checked6':'';
   btn.innerHTML='<b>'+String(i+1).padStart(2,'0')+'</b> '+m.name+'<span>'+(ok?'✓':'')+'</span>';
   btn.onclick=()=>train(m);grid.append(btn)
  });
  const next=MINIGAMES.find(m=>!done.includes(m.id));
  $('next6').textContent=next?'下一個任務　'+next.name:'查看值班認證拍立得';
  $('next6').onclick=()=>next?train(next):studio.open({egg:'egg_cert'})
 };
 function train(m){
  panel.classList.add('hidden');resetHomeIdle();
  minigames.start({gameId:m.id,practice:true,onComplete:r=>{
   const s=getSave();
   if(r.success&&!s.training.includes(m.id))s.training.push(m.id);
   const all=s.training.length===MINIGAMES.length;
   if(all){triggerAchievement('rookie_all');triggerAchievement('egg_cert')}
   const saved=persistSave();
   note.textContent=!saved?'無法寫入本機，離開前請備份存檔碼。':r.success?(all?'值班認證通過！已解鎖專屬拍立得。':m.name+'　通過 ✓'):'沒關係，點選「'+m.name+'」再試一次。';
   refresh();refreshHomeUI();panel.classList.remove('hidden');
   if(all)grid.scrollTop=0
  }})
 }
 $('training').onclick=()=>{note.textContent='不限時、不計分、不觸發事故彩蛋。每關通過後自動存檔。';refresh();panel.classList.remove('hidden')};
 $('endPractice').onclick=()=>{minigames.forceAbort();panel.classList.remove('hidden')}
}
function maybeFirstFabGuide(replay=false){
 const s=getSave();if(!replay&&(s.firstFabGuideSeen===true||Number(s.stats.plays)>0))return;
 openFabTutorial({onFinish:()=>{s.firstFabGuideSeen=true;persistSave();resetHomeIdle()},onPractice:()=>$('training')?.click()});
}
function setupWelcomeGate(){
  const gate = $('welcome-gate');
  const proceed=()=>{$('boot6').hidden=false;audio.playTrack('lobby');startLoading();};
  if (!gate) { proceed();return; }
  const enter = (mute) => {
    const s = getSave();
    s.muted = mute;
    persistSave();
    audio.setMuted(mute);
    audio._handleFirstGesture?.();
    if (!mute) audio.playSfx('click');
    gate.hidden = true;
    proceed();
  };
  $('btn-welcome-enter').onclick = () => enter(false);
  $('btn-welcome-mute').onclick = () => enter(true);
}
function startLoading(){
 const el=$('boot6'),bar=$('bootBar'),message=$('bootText'),tip=$('bootJoke')?.querySelector('p'),percent=$('bootPercent'),fallback=$('bootFallback');let ended=false,lastTip=-1;
 const lines=['沒事不要亂動，動了有事就是你的事。','手滑不叫失誤，叫研發結果超出預期。','沒有 Alarm 的機台，八成只是還沒開。','早班交給小夜班，小夜班交給大夜班，大夜班交給命運。','機台在我下班前五分鐘，突然有了自己的想法。','交接內容：持續觀察。觀察了三年。','值班第一守則：不要說今天很閒。','PM 是預防保養，不是 Prevent My 下班。','先 Reset 再說？先寫檢討書再說啦。','早餐是晚餐、晚餐是早餐，只有咖啡永遠是咖啡。','機台：我沒有壞，我只是在考驗你。'];
 const first=Math.floor(Math.random()*lines.length);bar.value=8;if(percent)percent.textContent='8%';if(tip)tip.textContent=lines[first];if(fallback)fallback.hidden=true;
 const start=performance.now();
 function finish(ok){
  if(ended)return;ended=true;if(fallback)fallback.hidden=true;
  bar.value=100;if(percent)percent.textContent='100%';message.textContent=ok?'模型與場景已就緒':'已啟動備援場景';
  // Keep 100% readable briefly; otherwise the loader waits for the real model.
  setTimeout(()=>requestAnimationFrame(()=>{el.hidden=true;introRunning=true;$('screen-home').classList.add('hidden');playShiftIntro(scene,getSave(),()=>{introRunning=false;$('screen-home').classList.remove('hidden');resetHomeIdle();refreshHomeUI();const s=getSave();if(s.seenChangelogVersion!==APP_VERSION||s.claimedV075UpdateTicket!==true||s.seenOfficeLifePatch!==true||s.seenOfficeDetailPatch!==true||s.seenTraineePatch!==true||s.seenArtPbrPatch!==true)openUpdateReminder(()=>maybeFirstFabGuide());else maybeFirstFabGuide();});}),200)
 }
 if(fallback)fallback.onclick=()=>finish(false);
 function check(){
  if(ended)return;
  const elapsed=performance.now()-start;
  if(elapsed>=650&&(scene.use2D||scene.studioFailed))return finish(false);
  if(elapsed>=650&&scene.photoMachine&&scene.night&&scene.charGroup&&scene.syncBay)return finish(true);
  bar.value=Math.min(99,Math.max(28,bar.value,scene.bayLoad||0));if(percent)percent.textContent=Math.floor(bar.value)+'%';
  const slot=Math.floor(elapsed/2000);if(tip&&slot!==lastTip){lastTip=slot;tip.textContent=lines[(first+slot)%lines.length]}
  message.textContent=elapsed>=30000?'網路比較慢，持續讀取模型中…':bar.value>=88?'準備角色與機台…':'讀取黃光無塵室模型…';
  if(fallback&&elapsed>=30000)fallback.hidden=false;
  requestAnimationFrame(check)
 }
 requestAnimationFrame(()=>{try{scene.beginBayLoad?.()}catch(e){scene.studioFailed=true;console.warn('無塵室載入失敗',e)}check()})
}


function renderHonorRewards(list){
 const s=getSave(), count=ACHIEVEMENTS.filter(a=>s.achievements[a.id]).length;
 const box=document.createElement('section');box.className='honor-rewards';
 const title=document.createElement('h3');title.textContent='🏆 榮譽獎勵';box.append(title);
 const rewards=[['閃亮亮金色無塵服',count,ACHIEVEMENTS.length,s.unlockedSuits.includes('suit_gold_honor'),()=>grantSuit('suit_gold_honor')],['閃亮亮金色工牌',s.stats.plays,50,s.unlockedAccs.includes('acc_gold_honor'),()=>grantAccessory('acc_gold_honor')]];
 for(const [name,n,max,owned,grant] of rewards){
  const row=document.createElement('div');row.className='honor-row';
  const label=document.createElement('span');label.textContent=name+'　'+Math.min(n,max)+' / '+max;
  const b=document.createElement('button');b.textContent=owned?'已領取':'領取';b.disabled=owned||n<max;
  b.onclick=()=>{if(b.disabled)return; b.disabled=true;grant();audio.playSfx('success');renderAchievementsModal();refreshHomeUI();};
  row.append(label,b);box.append(row);
 }list.append(box);
}
function checkHonorCelebration(){
 if(introRunning || ($('welcome-gate')&&!$('welcome-gate').hidden))return;
 const s=getSave();
 if(s.honorCelebrated||!s.unlockedSuits.includes('suit_gold_honor')||!s.unlockedAccs.includes('acc_gold_honor')||run||isAnyModalOpen()||$('screen-home').classList.contains('hidden')||document.getElementById('honor-celebration'))return;
 const boot=$('boot6');if(boot&&getComputedStyle(boot).display!=='none'&&!boot.classList.contains('hidden')&&boot.isConnected)return;
 const overlay=document.createElement('div');overlay.id='honor-celebration';overlay.className='modal-backdrop honor-celebration';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');
 overlay.innerHTML='<div class="honor-card"><div class="honor-medal">🏆</div><h2>賀喜！</h2><h1>你是值班大師</h1><p>Congratulations! · Shift Master</p><p>全成就達成・值班 50 次</p><button type="button">領取榮耀</button></div>';
 for(let i=0;i<36;i++){const p=document.createElement('i');p.style.setProperty('--x',((i*137.5)%360)+'deg');p.style.setProperty('--d',(i%9)*.09+'s');overlay.append(p)}
 document.body.append(overlay);audio.playSfx('success');
 overlay.querySelector('button').onclick=()=>{s.honorCelebrated=true;persistSave();overlay.remove();refreshHomeUI();};
}

/* ==================== 14. 每日挑戰、FAB 福利社與無盡換班 Buff ==================== */
function renderDailyModal() {
  const s = getSave();
  const { state, defs } = ensureDailyState(s);
  persistSave();
  if ($('daily-date-label')) $('daily-date-label').textContent = state.date;

  const list = $('daily-list');
  list.innerHTML = '';
  let completedCount = 0;

  state.quests.forEach((q, idx) => {
    const def = defs[idx];
    const done = q.progress >= def.target;
    if (done) completedCount++;
    const pct = Math.min(100, Math.round((q.progress / def.target) * 100));
    const card = document.createElement('div');
    card.className = `daily-card${done ? ' done' : ''}`;
    card.innerHTML = `
      <div style="flex:1;min-width:0;">
        <div class="ach-title">${done ? '✅' : '📋'} ${def.title}</div>
        <div class="ach-desc">${def.desc}（${q.progress} / ${def.target}）</div>
        <div class="daily-prog"><i style="width:${pct}%"></i></div>
      </div>
    `;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = q.claimed ? 'btn-ghost-ps1' : 'btn-primary-ps1 compact';
    btn.textContent = q.claimed ? '已領取' : done ? `領 +${def.reward} 🪙` : `+${def.reward} 🪙`;
    btn.disabled = q.claimed || !done;
    btn.onclick = () => {
      if (q.claimed || q.progress < def.target) return;
      q.claimed = true;
      addCoins(def.reward);
      audio.playSfx('gacha_rare');
      showToast(`🎉 領取每日獎勵 +${def.reward} 🪙！`, 2000);
      renderDailyModal();
      refreshHomeUI();
    };
    card.appendChild(btn);
    list.appendChild(card);
  });

  const allBtn = $('btn-daily-all');
  const allDesc = $('daily-all-desc');
  if (allBtn && allDesc) {
    allDesc.textContent = `今日進度：${completedCount} / 3 · 30% 額外盲盒券`;
    if (state.allClaimed) {
      allBtn.textContent = state.ticketAwarded?'已領取 ✓ 另得盲盒券':'已領取 ✓';
      allBtn.disabled = true;
    } else if (completedCount >= 3) {
      allBtn.textContent = '領取大獎';
      allBtn.disabled = false;
      allBtn.onclick = () => {
        const before={coins:s.coins,csSupport:s.csSupport,blindbox:{...s.blindbox},daily:{...s.daily}};
        const result=claimDailyAll(s);if(!result)return;
        if(!persistSave()){Object.assign(s,before);renderDailyModal();return}
        audio.playSfx('gacha_rare');
        showToast(`🎁 每日全破！+${DAILY_ALL_BONUS.coins} 🪙 ＋ 原廠 CS ×1`+(result.ticket?' ＋ 盲盒券 ×1！':'！'),3400);
        renderDailyModal();
        refreshHomeUI();
      };
    } else {
      allBtn.textContent = `${completedCount}/3`;
      allBtn.disabled = true;
    }
  }
}

function renderShopModal() {
  const s = getSave();
  if ($('shop-coins')) $('shop-coins').textContent = s.coins.toLocaleString();
  const wrap = $('shop-content');
  if (!wrap) return;
  wrap.innerHTML = '';

  const sec1 = document.createElement('div');
  sec1.className = 'shop-sec-title';
  sec1.textContent = '⚡ 即時補給與下局點心';
  wrap.appendChild(sec1);

  const activeSpec = getActiveCharSpec();

  SHOP_CONSUMABLES.forEach(item => {
    const card = document.createElement('div');
    card.className = 'shop-card';
    const ownedSnack = item.singleUse && Boolean(s.nextShiftBuffs?.[item.id]);
    const isMaxStar = item.id === 'star_ticket' && activeSpec.stars >= GAME_RULES.MAX_CHAR_STARS;
    const subDesc = item.id === 'star_ticket'
      ? `目前出勤：${activeSpec.def.name} ${renderStars(activeSpec.stars)}（${isMaxStar ? '已滿 5★' : '購買後立刻升星'}）`
      : item.desc;

    card.innerHTML = `
      <div style="flex:1;min-width:0;">
        <div class="ach-title">${item.icon} ${item.name}</div>
        <div class="ach-desc">${subDesc}</div>
      </div>
    `;
    const btn = document.createElement('button');
    btn.type = 'button';
    const itemPrice=authorPrice(s,item.cost);
    btn.textContent = ownedSnack ? '已備妥 ✓' : isMaxStar ? '已滿星' : `${itemPrice} 🪙${isAuthor(s)?' · 作者價':''}`;
    btn.disabled = ownedSnack || isMaxStar || s.coins < itemPrice;
    btn.onclick = () => {
      if (!spendCoins(authorPrice(getSave(),item.cost))) { audio.playSfx('fail'); showToast('扭蛋幣不足！'); return; }if(isAuthor(getSave()))showSkillCutIn(getSave().selectedChar);
      if (item.id === 'cs_pack') {
        addCsSupport(1);
        showToast('🛠 已購買原廠 CS 支援 ×1！');
      } else if (item.id === 'star_ticket') {
        const res = grantCharacter(activeSpec.def.id);
        showToast(`⭐ ${activeSpec.def.name} 升星至 ${res.stars}★！`);
      } else if (item.singleUse) {
        s.nextShiftBuffs[item.id] = true;
        persistSave();
        showToast(`${item.icon} 已購入「${item.name}」，下場值班自動生效！`);
      }
      audio.playSfx('success');
      renderShopModal();
      refreshHomeUI();
    };
    card.appendChild(btn);
    wrap.appendChild(card);
  });

  const sec2 = document.createElement('div');
  sec2.className = 'shop-sec-title';
  sec2.textContent = '🏗 永久工位保養升級（最高 Lv.5）';
  wrap.appendChild(sec2);

  SHOP_UPGRADES.forEach(upg => {
    const lv = Math.min(5, Math.max(0, Number(s.shopUpgrades?.[upg.id]) || 0));
    const isMax = lv >= 5;
    const cost = isMax ? 0 : authorPrice(s,upg.costs[lv]);
    const card = document.createElement('div');
    card.className = 'shop-card';
    card.innerHTML = `
      <div style="flex:1;min-width:0;">
        <div class="ach-title">${upg.icon} ${upg.name} <small style="color:#a75b07;">Lv.${lv} / 5</small></div>
        <div class="ach-desc">目前：${upg.effectText(lv)}${isMax ? '（已滿級）' : ` → 下一級：${upg.effectText(lv + 1)}`}</div>
      </div>
    `;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = isMax ? 'MAX' : `升級 ${cost} 🪙`;
    btn.disabled = isMax || s.coins < cost;
    btn.onclick = () => {
      if (isMax || !spendCoins(authorPrice(getSave(),upg.costs[lv]))) return;if(isAuthor(getSave()))showSkillCutIn(getSave().selectedChar);
      s.shopUpgrades[upg.id] = lv + 1;
      persistSave();
      audio.playSfx('gacha_rare');
      showToast(`🏗 ${upg.name} 升級至 Lv.${lv + 1}！`);
      renderShopModal();
      refreshHomeUI();
    };
    card.appendChild(btn);
    wrap.appendChild(card);
  });
}

function openEndlessBuffModal() {
  if (!run || !run.active) return;
  // A pending selection is persisted before pausing, with concrete option IDs.
  const existing=Array.isArray(run.pendingBuffIds)?run.pendingBuffIds.map(id=>ENDLESS_BUFFS.find(b=>b.id===id)).filter(Boolean):[];
  const choices=existing.length===3?existing:rollEndlessBuffChoices(3);
  run.pendingBuffIds=choices.map(b=>b.id);checkpoint();run.paused = true;
  const shiftIdx = run.endlessShiftIdx || 1;
  const shiftName = ENDLESS_SHIFT_NAMES[Math.min(ENDLESS_SHIFT_NAMES.length - 1, shiftIdx)];
  $('buff-shift-badge').textContent = `無盡換班 · 進入${shiftName}`;
  $('buff-shift-title').textContent = `撐過 ${shiftIdx * 60} 秒！選擇一項交接強化`;

  const wrap = $('buff-choices');
  wrap.innerHTML = '';
  choices.forEach(b => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'buff-card';
    btn.innerHTML = `<span class="buff-icon">${b.icon}</span><div><strong>${b.name}</strong><small>${b.desc}</small></div>`;
    btn.onclick = () => {
      if(!run?.pendingBuffIds?.includes(b.id))return;
      run.pendingBuffIds=null;
      applyEndlessBuff(b);
      $('modal-endless-buff').classList.add('hidden');
      if (run) {
        run.paused = false;
        run.lastTs = performance.now();
        checkpoint();
      }
    };
    wrap.appendChild(btn);
  });
  audio.playSfx('gacha_rare');
  $('modal-endless-buff').classList.remove('hidden');
}

function applyEndlessBuff(b) {
  if (!run) return;
  audio.playSfx('success');
  switch (b.id) {
    case 'iced_coffee': run.buffs.extraSec += 1.5; break;
    case 'outsource': run.buffs.dropBonus += 0.18; break;
    case 'handover':
      run.avl = Math.min(100, run.avl + 30);
      if (run.alarms.length > 0) {
        const rem = run.alarms.shift();
        updateIncidentOutcome(rem?.id, true, true);
        scene.setActiveAlarms(run.alarms);
        renderAlarmDock();
      }
      break;
    case 'overtime':
      run.buffs.drainMult *= 1.2;
      run.buffs.scoreMult *= 1.45;
      break;
    case 'gold_hands':
      run.buffs.perfectBonus += 300;
      run.buffs.comboBonus += 60;
      break;
    case 'call_center':
      run.items.call_mae += 1;
      run.items.bonus_heal += 1;
      renderItemBar();
      break;
    case 'iron_liver':
      run.buffs.drainMult *= 0.82;
      break;
  }
  showToast(`✨ 已套用換班強化：${b.icon} ${b.name}！`, 2200);
  updateHudUI();
}

/* ==================== 15. v0.69 局內隨機驚喜事件函式 ==================== */
function setChaosBanner(text, kind = '', sec = 4.0) {
  if (!run) return;
  run.chaosBannerText = text;
  run.chaosBannerKind = kind;
  run.chaosBannerTimer = sec;
  const el = $('chaos-strip');
  if (el) {
    el.textContent = text;
    el.dataset.kind = kind;
    el.hidden = false;
  }
}

function tryGuaiguaiMiracle() {
  if(run?.mode==='trainee')return false;
  if (!run || run.guaiguaiRevived) return false;
  const chance = run.shiftSnacks?.guaiguai ? 0.20 : 0.08;
  if (Math.random() >= chance) return false;
  run.guaiguaiRevived = true;
  run.avl = 18;
  audio.playSfx('gacha_rare');
  scene.spawnSparks(0, 1.8, -1.6, 30, 0x4ade80);
  const hud = $('screen-hud');
  if (hud) {
    hud.classList.remove('guaiguai-miracle');
    void hud.offsetWidth;
    hud.classList.add('guaiguai-miracle');
    setTimeout(() => hud.classList.remove('guaiguai-miracle'), 1500);
  }
  setChaosBanner('🟩 綠色乖乖顯靈！絕地鎖血彈回 18%！', '', 4.0);
  showToast('🟩 奇蹟！機台上的綠色乖乖發光鎖血，硬生生救回 18% 妥善率！', 2600);
  updateHudUI();
  return true;
}

function handleOhtDropClick() {
  if (!run || !run.active || run.paused || run.ohtDropTimer <= 0) return;
  run.ohtDropTimer = 0;
  if ($('btn-oht-drop')) $('btn-oht-drop').classList.add('hidden');
  const res = rollOhtMysteryBox();
  if (res.id === 'gold_wafer') {
    run.score += 1500;
    run.avl = Math.min(100, run.avl + 15);
    audio.playSfx('gacha_rare');
    scene.spawnSparks(0, 2.2, -1.2, 26, 0xfacc15);
  } else if (res.id === 'boba') {
    const dropPool = run.mode==='trainee'?['call_mae','bonus_heal','meal_card']:['call_mae', 'bonus_heal', 'charity_gift', 'sports_bonus'];
    run.items[pickRandom(dropPool)] += 1;
    run.items[pickRandom(dropPool)] += 1;
    audio.playSfx('item');
    renderItemBar();
  } else {
    spawnAlarm();
    const last = run.alarms[run.alarms.length - 1];
    if (last) { last.urgent = true; renderAlarmDock(); }
    audio.playSfx('fail');
  }
  showToast(`${res.icon} OHT 盲盒【${res.title}】${res.desc}`, 2400);
  updateHudUI();
}

function triggerColleagueCameo() {
  if (!run || !run.active) return;
  const c = rollCameo(run.charDef.id);
  if (c.id === 'alin') {
    if (run.alarms.length > 0) {
      const rem = run.alarms.shift();
      updateIncidentOutcome(rem?.id, true, true);
      scene.setActiveAlarms(run.alarms);
      renderAlarmDock();
      audio.playSfx('item');
      setChaosBanner(`${c.icon} ${c.name}：${c.text}`, '', 3.6);
      showToast(`${c.icon} ${c.name}！${c.text}`, 2000);
    }
  } else if (c.id === 'rong') {
    if (run.mode === 'standard') addCoins(30);
    else run.score += 400;
    audio.playSfx('item');
    const txt = run.mode === 'standard' ? c.text : '「辛苦啦！」無盡加分 +400 分';
    setChaosBanner(`${c.icon} ${c.name}：${txt}`, '', 3.6);
    showToast(`${c.icon} ${c.name}！${txt}`, 2000);
  } else if (c.id === 'wang') {
    run.avlPauseTimer = Math.max(run.avlPauseTimer, 3.0);
    audio.playSfx('item');
    setChaosBanner(`${c.icon} ${c.name}：${c.text}`, '', 3.6);
    showToast(`${c.icon} ${c.name}！${c.text}`, 2000);
  } else if (c.id === 'atu') {
    if (run.alarms.length >= 2) {
      run.alarms.reverse();
      renderAlarmDock();
      audio.playSfx('click');
      setChaosBanner(`${c.icon} ${c.name}：${c.text}`, '', 3.6);
      showToast(`${c.icon} ${c.name}！${c.text}`, 2000);
    }
  } else if (c.id === 'dd') {
    run.ddWatchTimer = 8.0;
    run.ddFailed = false;
    audio.playSfx('alarm');
    setChaosBanner(`${c.icon} ${c.name}（8 秒）：${c.text}`, 'dd', 8.0);
    showToast(`${c.icon} ${c.name}！8 秒內別失誤就有 +500 分！`, 2200);
  }
  updateHudUI();
}

function openTemptationModal() {
  if (!run || !run.active || run.paused) return;
  const ev = rollTemptation();
  run.paused = true;
  $('tempt-badge').textContent = ev.badge;
  $('tempt-title').textContent = ev.title;
  $('tempt-body').textContent = ev.body;
  const riskBtn = $('btn-tempt-risk');
  const safeBtn = $('btn-tempt-safe');
  riskBtn.textContent = ev.riskLabel;
  safeBtn.textContent = ev.safeLabel;
  audio.playSfx('phone');

  const closeTempt = () => {
    $('modal-temptation').classList.add('hidden');
    if (run) {
      run.paused = false;
      run.lastTs = performance.now();
    }
    updateHudUI();
  };

  riskBtn.onclick = () => {
    if (!run) return;
    if (ev.id === 'help_senior') {
      run.temptScoreMult = +(run.temptScoreMult * 1.25).toFixed(2);
      if (run.mode === 'standard') addCoins(30);
      else run.score += 500;
      spawnAlarm();
      const last = run.alarms[run.alarms.length - 1];
      if (last) { last.urgent = true; renderAlarmDock(); }
      audio.playSfx('gacha_rare');
      showToast('💪 義氣相挺！多 1 個急件，但本局分數 ×1.25！', 2200);
    } else {
      const dropPool = run.mode==='trainee'?['call_mae','bonus_heal','meal_card']:['call_mae', 'bonus_heal', 'charity_gift', 'sports_bonus'];
      run.items[pickRandom(dropPool)] += 1;
      run.score += 400;
      run.avl = Math.max(5, run.avl - 8);
      renderItemBar();
      audio.playSfx('item');
      showToast('🧋 珍奶真香！+1 道具 ＋400 分（妥善率 -8%）', 2000);
    }
    closeTempt();
  };

  safeBtn.onclick = () => {
    if (!run) return;
    if (ev.id === 'help_senior') {
      run.comboDecay *= 0.5;
      audio.playSfx('click');
      showToast('🙈 裝死成功！平安無事（Combo 條減半）', 1600);
    } else {
      run.avl = Math.min(100, run.avl + 5);
      audio.playSfx('success');
      showToast('📋 照排程穩健作業！妥善率 +5%', 1600);
    }
    closeTempt();
  };

  $('modal-temptation').classList.remove('hidden');
}

function renderResultScratch(eligible) {
  const box = $('res-scratch');
  if (!box) return;
  if (!eligible) {
    box.classList.add('hidden');
    box.innerHTML = '';
    return;
  }
  const prizes = rollScratchPrizes();
  let picked = false;
  box.classList.remove('hidden');
  box.innerHTML = '<div class="res-scratch-title">🧧 下哨分紅三選一！挑一包試手氣</div><div class="res-scratch-grid"></div>';
  const grid = box.querySelector('.res-scratch-grid');

  prizes.forEach((p, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'scratch-card';
    btn.innerHTML = `<span style="font-size:20px;">🧧</span><span>分紅 #${idx + 1}</span>`;
    btn.onclick = () => {
      if (picked) return;
      picked = true;
      if (p.coins > 0) addCoins(p.coins);
      if (p.cs > 0) addCsSupport(p.cs);
      audio.playSfx(p.coins > 0 || p.cs > 0 ? 'gacha_rare' : 'click');
      Array.from(grid.children).forEach((el, j) => {
        const pj = prizes[j];
        el.disabled = true;
        el.className = `scratch-card ${j === idx ? 'picked' : 'missed'}`;
        el.innerHTML = `<span style="font-size:20px;">${pj.icon}</span><span>${pj.label}</span>`;
      });
      box.querySelector('.res-scratch-title').textContent = p.coins > 0 || p.cs > 0
        ? `🎉 恭喜抽中：${p.icon} ${p.label}！`
        : '👏 抽中「主管口頭嘉獎」…明年繼續加油！';
      refreshHomeUI();
    };
    grid.appendChild(btn);
  });
}
