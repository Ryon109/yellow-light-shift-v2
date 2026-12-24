/* =====================================================================
   黃光值班大作戰 v2.0.0 — 15 款全隨機防縮放小遊戲引擎（無局內道具列）
   ===================================================================== */
import { MINIGAMES, GAME_RULES } from './config.js';
import { audio } from './audio.js';

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randFloat(min, max) {
  return min + Math.random() * (max - min);
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export class MinigameManager {
  constructor() {
    this.modal = document.getElementById('modal-minigame');
    this.titleEl = document.getElementById('mg-title');
    this.timerTextEl = document.getElementById('mg-timer-text');
    this.timerFillEl = document.getElementById('mg-timer-fill');
    this.descEl = document.getElementById('mg-desc');
    this.stageEl = document.getElementById('mg-stage');
    this.achengFxEl = document.getElementById('mg-acheng-fx');

    this.active = false;
    this.finished = false;
    this.rafId = null;
    this.cleanups = [];
    this.timeouts = [];
    this.onComplete = null;
    this.totalTime = 5.0;
    this.remainingTime = 5.0;
    this.lastTs = 0;
  }

  isOpen() {
    return this.active;
  }

  /**
   * 啟動一款小遊戲
   * @param {{ gameId: string, difficulty?: number, skill?: object, onComplete: Function }} opts
   */
  start({ gameId, station=1, difficulty = 1, skill = {}, onComplete }) {
    this.forceAbort();

    const def = MINIGAMES.find(m => m.id === gameId) || MINIGAMES[0];
    this.active = true;
    this.finished = false;
    this.onComplete = onComplete || (() => {});

    const baseTime = def.time || GAME_RULES.DEFAULT_MG_TIME;
    const extraSec = Number(skill.extraMgSec) || 0;
    this.totalTime = Math.max(3.5, baseTime + extraSec);
    this.remainingTime = this.totalTime;

    const icons=['<svg aria-hidden="true" class="lucide lucide-fan" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" > <path d="M10.827 16.379a6.082 6.082 0 0 1-8.618-7.002l5.412 1.45a6.082 6.082 0 0 1 7.002-8.618l-1.45 5.412a6.082 6.082 0 0 1 8.618 7.002l-5.412-1.45a6.082 6.082 0 0 1-7.002 8.618l1.45-5.412Z" /> <path d="M12 12v.01" /> </svg>','<svg aria-hidden="true" class="lucide lucide-audio-lines" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" > <path d="M2 10v3" /> <path d="M6 6v11" /> <path d="M10 3v18" /> <path d="M14 8v7" /> <path d="M18 5v13" /> <path d="M22 10v3" /> </svg>','<svg aria-hidden="true" class="lucide lucide-move" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" > <path d="M12 2v20" /> <path d="m15 19-3 3-3-3" /> <path d="m19 9 3 3-3 3" /> <path d="M2 12h20" /> <path d="m5 9-3 3 3 3" /> <path d="m9 5 3-3 3 3" /> </svg>','<svg aria-hidden="true" class="lucide lucide-disc-3" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" > <circle cx="12" cy="12" r="10" /> <path d="M6 12c0-1.7.7-3.2 1.8-4.2" /> <circle cx="12" cy="12" r="2" /> <path d="M18 12c0 1.7-.7 3.2-1.8 4.2" /> </svg>','<svg aria-hidden="true" class="lucide lucide-waypoints" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" > <circle cx="12" cy="4.5" r="2.5" /> <path d="m10.2 6.3-3.9 3.9" /> <circle cx="4.5" cy="12" r="2.5" /> <path d="M7 12h10" /> <circle cx="19.5" cy="12" r="2.5" /> <path d="m13.8 17.7 3.9-3.9" /> <circle cx="12" cy="19.5" r="2.5" /> </svg>','<svg aria-hidden="true" class="lucide lucide-scan-line" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" > <path d="M3 7V5a2 2 0 0 1 2-2h2" /> <path d="M17 3h2a2 2 0 0 1 2 2v2" /> <path d="M21 17v2a2 2 0 0 1-2 2h-2" /> <path d="M7 21H5a2 2 0 0 1-2-2v-2" /> <path d="M7 12h10" /> </svg>','<svg aria-hidden="true" class="lucide lucide-sliders-horizontal" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" > <line x1="21" x2="14" y1="4" y2="4" /> <line x1="10" x2="3" y1="4" y2="4" /> <line x1="21" x2="12" y1="12" y2="12" /> <line x1="8" x2="3" y1="12" y2="12" /> <line x1="21" x2="16" y1="20" y2="20" /> <line x1="12" x2="3" y1="20" y2="20" /> <line x1="14" x2="14" y1="2" y2="6" /> <line x1="8" x2="8" y1="10" y2="14" /> <line x1="16" x2="16" y1="18" y2="22" /> </svg>','<svg aria-hidden="true" class="lucide lucide-sparkles" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" > <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" /> <path d="M20 3v4" /> <path d="M22 5h-4" /> <path d="M4 17v2" /> <path d="M5 18H3" /> </svg>','<svg aria-hidden="true" class="lucide lucide-crosshair" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" > <circle cx="12" cy="12" r="10" /> <line x1="22" x2="18" y1="12" y2="12" /> <line x1="6" x2="2" y1="12" y2="12" /> <line x1="12" x2="12" y1="6" y2="2" /> <line x1="12" x2="12" y1="22" y2="18" /> </svg>','<svg aria-hidden="true" class="lucide lucide-droplets" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" > <path d="M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z" /> <path d="M12.56 6.6A10.97 10.97 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97" /> </svg>','<svg aria-hidden="true" class="lucide lucide-focus" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" > <circle cx="12" cy="12" r="3" /> <path d="M3 7V5a2 2 0 0 1 2-2h2" /> <path d="M17 3h2a2 2 0 0 1 2 2v2" /> <path d="M21 17v2a2 2 0 0 1-2 2h-2" /> <path d="M7 21H5a2 2 0 0 1-2-2v-2" /> </svg>','<svg aria-hidden="true" class="lucide lucide-chart-line" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" > <path d="M3 3v16a2 2 0 0 0 2 2h16" /> <path d="m19 9-5 5-4-4-3 3" /> </svg>','<svg aria-hidden="true" class="lucide lucide-circle-check" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" > <circle cx="12" cy="12" r="10" /> <path d="m9 12 2 2 4-4" /> </svg>','<svg aria-hidden="true" class="lucide lucide-search-code" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" > <path d="m13 13.5 2-2.5-2-2.5" /> <path d="m21 21-4.3-4.3" /> <path d="M9 8.5 7 11l2 2.5" /> <circle cx="11" cy="11" r="8" /> </svg>','<svg aria-hidden="true" class="lucide lucide-cable" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" > <path d="M17 21v-2a1 1 0 0 1-1-1v-1a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1a1 1 0 0 1-1 1" /> <path d="M19 15V6.5a1 1 0 0 0-7 0v11a1 1 0 0 1-7 0V9" /> <path d="M21 21v-2h-4" /> <path d="M3 5h4V3" /> <path d="M7 5a1 1 0 0 1 1 1v1a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a1 1 0 0 1 1-1V3" /> </svg>'];
    this.modal.dataset.kind=def.id;
    document.getElementById('taskIcon').innerHTML=icons[MINIGAMES.indexOf(def)];
    document.getElementById('station').textContent='機台 0'+station+'   /   異常排除';
    document.getElementById('taskFeedback').hidden=true;
    this.titleEl.textContent = def.name;
    this.descEl.textContent = '';
    this.stageEl.innerHTML = '';
    this.achengFxEl.classList.add('hidden');
    this.modal.classList.remove('hidden');
    this._renderTimer();

    // 檢查「阿程」專屬技能：遇 OVL 調整 / 濾除髒控片必觸發，升星後他關亦有機率秒過
    const isAutoId = Array.isArray(skill.autoPassIds) && skill.autoPassIds.includes(def.id);
    const isRandAuto = (Number(skill.randomAutoPassRate) || 0) > 0 && Math.random() < skill.randomAutoPassRate;

    if (isAutoId || isRandAuto) {
      this.descEl.textContent = '偵測到超速阿程被動發動！';
      this.achengFxEl.classList.remove('hidden');
      audio.playSfx('acheng');
      this._setTimeout(() => {
        this._finish({ success: true, autoPassed: true, reason: '超速阿程秒解' });
      }, 560);
      return;
    }

    const ctx = {
      stage: this.stageEl,
      difficulty: Math.max(1, difficulty),
      setDesc: (txt) => { this.descEl.textContent = txt; },
      addCleanup: (fn) => { this.cleanups.push(fn); },
      setTimeout: (fn, ms) => this._setTimeout(fn, ms),
      penalize: (sec = 0.6) => {
        this.remainingTime = Math.max(0.05, this.remainingTime - sec);
        audio.playSfx('fail');
        if(!matchMedia('(prefers-reduced-motion: reduce)').matches)this.stageEl.animate([{translate:'-5px'},{translate:'5px'},{translate:'-3px'},{translate:'0px'}],190);
        this.stageEl.style.borderColor = '#ef4444';
        this._setTimeout(() => {
          if (this.stageEl) this.stageEl.style.borderColor = '';
        }, 180);
      },
      pass: (reason = '排除成功') => this._finish({ success: true, reason }),
      fail: (reason = '操作失誤', eggType = null) => this._finish({ success: false, reason, eggType })
    };

    const builder = BUILDERS[def.id] || BUILDERS.dry_pump;
    builder(ctx);
    const fit=()=>{
      const box=this.modal.firstElementChild;box.style.zoom=1;
      box.style.zoom=Math.min(1,(innerHeight-20)/box.offsetHeight,(innerWidth-12)/box.offsetWidth);
    };
    fit();window.addEventListener('resize',fit);ctx.addCleanup(()=>window.removeEventListener('resize',fit));

    this.lastTs = performance.now();
    const tick = (ts) => {
      if (!this.active || this.finished) return;
      const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
      this.lastTs = ts;
      this.remainingTime -= dt;
      if (this.remainingTime <= 0) {
        this.remainingTime = 0;
        this._renderTimer();
        this._finish({ success: false, reason: '逾時未排除 Alarm' });
        return;
      }
      this._renderTimer();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _renderTimer() {
    if (this.timerTextEl) {
      this.timerTextEl.textContent = `${Math.max(0, this.remainingTime).toFixed(1)}s`;
    }
    if (this.timerFillEl) {
      const pct = Math.max(0, Math.min(100, (this.remainingTime / this.totalTime) * 100));
      this.modal.classList.toggle('urgent',pct<30);
      this.timerFillEl.style.width = `${pct}%`;
    }
  }

  _setTimeout(fn, ms) {
    const id = setTimeout(fn, ms);
    this.timeouts.push(id);
    return id;
  }

  _finish(result) {
    if (this.finished || !this.active) return;
    this.finished = true;
    const cb = this.onComplete;
    const remain = this.remainingTime;
    this._teardown();
    const el=document.getElementById('taskFeedback');
    clearTimeout(this.feedbackTimer);el.hidden=false;el.className=result.success?'pass':'miss';
    el.textContent=result.success?'✦  ✓ 排除成功  ✦':'✕  '+result.reason;
    this.feedbackTimer=setTimeout(()=>el.hidden=true,900);
    cb({ ...result, remainingTime: remain });
  }

  forceAbort() {
    if (!this.active) return;
    this.finished = true;
    this._teardown();
  }

  _teardown() {
    this.active = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.timeouts.forEach(id => clearTimeout(id));
    this.timeouts = [];
    this.cleanups.forEach(fn => {
      try { fn(); } catch (_) {}
    });
    this.cleanups = [];
    this.onComplete = null;
    if (this.stageEl) {
      this.stageEl.innerHTML = '';
      this.stageEl.style.borderColor = '';
    }
    if (this.achengFxEl) this.achengFxEl.classList.add('hidden');
    if (this.modal) this.modal.classList.add('hidden');
  }
}

/* =====================================================================
   15 款防縮放小遊戲建構器（嚴禁同處快速連點）
   ===================================================================== */
const BUILDERS = {
  /* -------------------------------------------------------------------
     1. Dry Pump 排氣：隨機分散 4 顆步驟鈕，依序點選 1 → 4（防同處連點）
     ------------------------------------------------------------------- */
  dry_pump(ctx) {
    ctx.setDesc('依序點選 1 → 2 → 3 → 4 完成 Dry Pump 排氣清壓');
    const arena = document.createElement('div');
    arena.style.cssText = 'position:relative;width:100%;height:220px;background:transparent;border-radius:8px;';
    ctx.stage.appendChild(arena);

    const quadrants = shuffle([
      { x: [15, 35], y: [17, 33] },
      { x: [65, 85], y: [17, 33] },
      { x: [15, 35], y: [66, 82] },
      { x: [65, 85], y: [66, 82] }
    ]);

    let nextStep = 1;
    const labels = ['開閥', '抽氣', '泄壓', '復歸'];

    for (let i = 1; i <= 4; i++) {
      const q = quadrants[i - 1];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.cssText = `
        position:absolute;
        left:${randInt(q.x[0], q.x[1])}%;
        top:${randInt(q.y[0], q.y[1])}%;
        width:64px;height:64px;border-radius:50%;
        border:2px solid #241e23;background:#ffd363;color:#272630;
        font-weight:900;font-size:16px;display:flex;flex-direction:column;
        align-items:center;justify-content:center;cursor:pointer;touch-action:none;
      `;
      btn.innerHTML = `<span>${i}</span><small style="font-size:12px;color:inherit;">${labels[i - 1]}</small>`;

      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (i === nextStep) {
          audio.playSfx('click');
          btn.style.background = '#16a34a';
          btn.style.borderColor = '#bbf7d0';
          btn.disabled = true;
          nextStep++;
          if (nextStep > 4) ctx.pass('Dry Pump 排氣完成');
        } else if (i > nextStep) {
          ctx.penalize(0.6);
        }
      });
      arena.appendChild(btn);
    }
  },

  /* -------------------------------------------------------------------
     2. 換 AMP 放大器：寬版大滑桿拖進隨機目標 dB 容錯區間（無微調鈕）
     ------------------------------------------------------------------- */
  amp_tune(ctx) {
    const target = +(randInt(-20, 20) * 0.5).toFixed(1); // -10.0 ~ +10.0 dB
    const tol = Math.max(0.7, +(1.3 - (ctx.difficulty - 1) * 0.1).toFixed(2));
    let startVal = target + (Math.random() > 0.5 ? 1 : -1) * randFloat(4.5, 8.5);
    startVal = Math.max(-14, Math.min(14, +startVal.toFixed(1)));

    ctx.setDesc(`拖動寬版滑桿將增益校準至 ${target >= 0 ? '+' : ''}${target} dB（±${tol} dB）內`);

    const readout = document.createElement('div');
    readout.style.cssText = 'font-size:24px;font-family:monospace;font-weight:900;color:#ffd24c;text-align:center;';

    const meterWrap = document.createElement('div');
    meterWrap.style.cssText = 'position:relative;width:100%;height:26px;background:#261b08;border:2px solid #585969;border-radius:999px;overflow:hidden;';

    const zone = document.createElement('div');
    const zoneLeft = ((target - tol + 14) / 28) * 100;
    const zoneWidth = ((tol * 2) / 28) * 100;
    zone.style.cssText = `position:absolute;top:0;bottom:0;left:${zoneLeft}%;width:${zoneWidth}%;background:rgba(74,222,128,0.45);border-left:2px solid #4ade80;border-right:2px solid #4ade80;`;

    const needle = document.createElement('div');
    needle.style.cssText = 'position:absolute;top:0;bottom:0;width:6px;background:#fff;transform:translateX(-50%);';
    meterWrap.append(zone, needle);

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.className = 'mg-wide-slider';
    slider.min = '-14';
    slider.max = '14';
    slider.step = '0.1';
    slider.value = String(startVal);

    const status = document.createElement('div');
    status.className = 'muted-text';
    status.textContent = '拖進綠區停穩即可鎖定';

    ctx.stage.append(readout, meterWrap, slider, status);

    let lockTimer = null;
    const update = () => {
      const val = parseFloat(slider.value);
      readout.textContent = `${val >= 0 ? '+' : ''}${val.toFixed(1)} dB`;
      needle.style.left = `${((val + 14) / 28) * 100}%`;
      const inRange = Math.abs(val - target) <= tol;
      readout.style.color = inRange ? '#4ade80' : '#ffd24c';

      if (inRange) {
        status.textContent = '鎖定中…';
        if (!lockTimer) {
          lockTimer = ctx.setTimeout(() => {
            if (Math.abs(parseFloat(slider.value) - target) <= tol) {
              ctx.pass('AMP 增益校準完成');
            }
          }, 220);
        }
      } else {
        status.textContent = '拖進綠區停穩即可鎖定';
        if (lockTimer) {
          clearTimeout(lockTimer);
          lockTimer = null;
        }
      }
    };

    slider.addEventListener('input', update);
    slider.addEventListener('pointerup', () => {
      if (Math.abs(parseFloat(slider.value) - target) <= tol) {
        ctx.pass('AMP 增益校準完成');
      }
    });
    update();
  },

  /* -------------------------------------------------------------------
     3. OVL 調整：X/Y 雙滑桿將晶圓上方向量箭頭收斂進目標範圍
     ------------------------------------------------------------------- */
  ovl_adjust(ctx) {
    ctx.setDesc('調整 X / Y 雙滑桿，將晶圓上的 OVL 偏移箭頭縮小收斂至綠區');

    const targetX = randInt(-65, 65);
    const targetY = randInt(-65, 65);
    let initX = targetX + (Math.random() > 0.5 ? 1 : -1) * randInt(40, 70);
    let initY = targetY + (Math.random() > 0.5 ? 1 : -1) * randInt(40, 70);
    initX = Math.max(-100, Math.min(100, initX));
    initY = Math.max(-100, Math.min(100, initY));
    const tol = Math.max(12, 18 - ctx.difficulty);

    const canvas = document.createElement('canvas');
    canvas.width = 240;
    canvas.height = 135;
    canvas.style.cssText = 'background:#0f172a;border:2px solid #585969;border-radius:8px;width:240px;height:135px;';
    const g = canvas.getContext('2d');

    const mkSlider = (label, val) => {
      const row = document.createElement('div');
      row.style.cssText = 'width:100%;display:flex;align-items:center;gap:8px;font-size:12px;font-weight:800;';
      const sp = document.createElement('span');
      sp.textContent = label;
      sp.style.width = '20px';
      const inp = document.createElement('input');
      inp.type = 'range';
      inp.className = 'mg-wide-slider';
      inp.min = '-100';
      inp.max = '100';
      inp.value = String(val);
      row.append(sp, inp);
      return { row, inp };
    };

    const sx = mkSlider('X', initX);
    const sy = mkSlider('Y', initY);
    ctx.stage.append(canvas, sx.row, sy.row);

    let lockTimer = null;
    const draw = () => {
      const dx = parseFloat(sx.inp.value) - targetX;
      const dy = parseFloat(sy.inp.value) - targetY;
      const err = Math.hypot(dx, dy);
      const ok = err <= tol;

      g.clearRect(0, 0, 240, 135);
      // 晶圓外框
      g.beginPath();
      g.arc(120, 68, 56, 0, Math.PI * 2);
      g.fillStyle = '#1e293b';
      g.fill();
      g.strokeStyle = ok ? '#4ade80' : '#f59e0b';
      g.lineWidth = 3;
      g.stroke();

      // 9 點向量箭頭
      const pts = [-28, 0, 28];
      g.strokeStyle = ok ? '#4ade80' : '#ef4444';
      g.fillStyle = ok ? '#4ade80' : '#ef4444';
      g.lineWidth = 2;
      pts.forEach(px => {
        pts.forEach(py => {
          const x0 = 120 + px;
          const y0 = 68 + py;
          const vx = (dx / 100) * 26;
          const vy = (dy / 100) * 26;
          g.beginPath();
          g.moveTo(x0, y0);
          g.lineTo(x0 + vx, y0 + vy);
          g.stroke();
          g.beginPath();
          g.arc(x0 + vx, y0 + vy, 2.5, 0, Math.PI * 2);
          g.fill();
        });
      });

      g.fillStyle = ok ? '#86efac' : '#fde68a';
      g.font = 'bold 11px monospace';
      g.fillText(`ERR: ${err.toFixed(0)} nm`, 8, 16);

      if (ok) {
        if (!lockTimer) {
          lockTimer = ctx.setTimeout(() => {
            const cErr = Math.hypot(parseFloat(sx.inp.value) - targetX, parseFloat(sy.inp.value) - targetY);
            if (cErr <= tol) ctx.pass('OVL 向量收斂完成');
          }, 200);
        }
      } else if (lockTimer) {
        clearTimeout(lockTimer);
        lockTimer = null;
      }
    };

    sx.inp.addEventListener('input', draw);
    sy.inp.addEventListener('input', draw);
    draw();
  },

  /* -------------------------------------------------------------------
     4. 濾除髒髒的控片：4 片晶圓切換 100%/50%/30%/0%，全轉藍箭頭後確認
     ------------------------------------------------------------------- */
  filter_wafer(ctx) {
    ctx.setDesc('切換每片控片濾除比例，使 4 片皆呈現「藍色正常向量」後按確認');
    const opts = ['100%', '50%', '30%', '0%'];
    const wafers = Array.from({ length: 4 }, () => {
      const targetIdx = randInt(0, 3);
      let curIdx = randInt(0, 3);
      if (curIdx === targetIdx) curIdx = (curIdx + 1) % 4;
      return { targetIdx, curIdx, canvas: null, btns: [] };
    });

    const grid = document.createElement('div');
    grid.style.cssText = 'width:100%;display:grid;grid-template-columns:1fr 1fr;gap:8px;';

    const drawWafer = (w) => {
      const g = w.canvas.getContext('2d');
      const isClean = w.curIdx === w.targetIdx;
      g.clearRect(0, 0, 72, 72);
      g.beginPath();
      g.arc(36, 36, 31, 0, Math.PI * 2);
      g.fillStyle = '#0f172a';
      g.fill();
      g.strokeStyle = isClean ? '#38bdf8' : '#ef4444';
      g.lineWidth = 2.5;
      g.stroke();

      g.strokeStyle = isClean ? '#38bdf8' : '#f97316';
      g.lineWidth = 1.8;
      const len = isClean ? 6 : 14;
      [-14, 0, 14].forEach(ox => {
        [-14, 0, 14].forEach(oy => {
          const ang = isClean ? 0 : (ox * 0.2 + oy * 0.3 + w.curIdx);
          g.beginPath();
          g.moveTo(36 + ox, 36 + oy);
          g.lineTo(36 + ox + Math.cos(ang) * len, 36 + oy + Math.sin(ang) * len);
          g.stroke();
        });
      });

      w.btns.forEach((b, idx) => {
        b.style.background = idx === w.curIdx ? (isClean ? '#0284c7' : '#a74914') : '#272936';
        b.style.color = idx === w.curIdx ? '#fff' : '#fff1d0';
      });
    };

    wafers.forEach((w, idx) => {
      const card = document.createElement('div');
      card.style.cssText = 'background:#393b48;border:1px solid #585969;border-radius:8px;padding:5px;display:flex;flex-direction:column;align-items:center;gap:4px;';
      const c = document.createElement('canvas');
      c.width = 72;
      c.height = 72;
      w.canvas = c;

      const row = document.createElement('div');
      row.style.cssText = 'width:100%;display:grid;grid-template-columns:repeat(4,1fr);gap:2px;';
      opts.forEach((label, oi) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.style.cssText = 'padding:4px 0;font-size:10px;font-weight:800;border:1px solid #585969;border-radius:4px;cursor:pointer;';
        b.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          w.curIdx = oi;
          audio.playSfx('click');
          drawWafer(w);
        });
        w.btns.push(b);
        row.appendChild(b);
      });

      card.append(c, row);
      grid.appendChild(card);
      drawWafer(w);
    });

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = 'btn-primary-ps1 compact';
    confirmBtn.style.width = '100%';
    confirmBtn.textContent = '確認送出（四片皆為藍色向量）';
    confirmBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (wafers.every(w => w.curIdx === w.targetIdx)) {
        ctx.pass('髒控片濾除完成');
      } else {
        ctx.penalize(0.7);
      }
    });

    ctx.stage.append(grid, confirmBtn);
  },

  /* -------------------------------------------------------------------
     5. 三面反射鏡對雷射：3 面反射鏡採固定角度段位切換，命中感測器
     ------------------------------------------------------------------- */
  mirror_laser(ctx) {
    ctx.setDesc('切換 3 面反射鏡角度段位，讓雷射光束命中右側綠色感測器');

    const targets = [randInt(0, 2), randInt(0, 2), randInt(0, 2)];
    const states = targets.map(t => (t + randInt(1, 2)) % 3);
    const angleLabels = ['段 A', '段 B', '段 C'];

    const canvas = document.createElement('canvas');
    canvas.width = 300;
    canvas.height = 140;
    canvas.style.cssText = 'width:100%;max-width:300px;height:140px;background:#0b1120;border:2px solid #585969;border-radius:8px;';
    const g = canvas.getContext('2d');

    const controls = document.createElement('div');
    controls.style.cssText = 'width:100%;display:grid;grid-template-columns:repeat(3,1fr);gap:6px;';

    const drawLaser = () => {
      g.clearRect(0, 0, 300, 140);
      const pts = [
        { x: 24, y: 36 },  // 發射源
        { x: 96, y: 36 },  // M1
        { x: 152, y: 108 },// M2
        { x: 214, y: 42 }, // M3
        { x: 276, y: 92 }  // 感測器
      ];

      // 繪製發射器與感測器
      g.fillStyle = '#ef4444';
      g.fillRect(6, 26, 20, 20);
      const allOk = states.every((v, i) => v === targets[i]);
      g.fillStyle = allOk ? '#22c55e' : '#334155';
      g.strokeStyle = '#4ade80';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(pts[4].x, pts[4].y, 14, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      // 繪製 3 面反射鏡
      [1, 2, 3].forEach((idx, mi) => {
        const p = pts[idx];
        const diff = states[mi] - targets[mi];
        const baseAng = mi === 1 ? -0.6 : 0.65;
        const ang = baseAng + diff * 0.45;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(ang);
        g.strokeStyle = diff === 0 ? '#38bdf8' : '#facc15';
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(-16, 0);
        g.lineTo(16, 0);
        g.stroke();
        g.restore();
        g.fillStyle = '#cbd5e1';
        g.font = 'bold 10px monospace';
        g.fillText(`M${mi + 1}`, p.x - 8, p.y - 14);
      });

      // 繪製雷射光路（逐段判定是否對準）
      g.strokeStyle = allOk ? '#4ade80' : '#ff4d4f';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(pts[0].x, pts[0].y);
      g.lineTo(pts[1].x, pts[1].y);

      for (let mi = 0; mi < 3; mi++) {
        const cur = pts[mi + 1];
        const nxt = pts[mi + 2];
        if (states[mi] === targets[mi]) {
          g.lineTo(nxt.x, nxt.y);
        } else {
          // 偏射至邊界
          const offAng = (states[mi] - targets[mi]) * 0.7;
          const dx = nxt.x - cur.x;
          const dy = nxt.y - cur.y;
          const rx = dx * Math.cos(offAng) - dy * Math.sin(offAng);
          const ry = dx * Math.sin(offAng) + dy * Math.cos(offAng);
          g.lineTo(cur.x + rx * 1.4, cur.y + ry * 1.4);
          break;
        }
      }
      g.stroke();
    };

    const btnGroups = [];
    for (let mi = 0; mi < 3; mi++) {
      const col = document.createElement('div');
      col.style.cssText = 'background:#393b48;border:1px solid #585969;border-radius:8px;padding:5px;display:flex;flex-direction:column;gap:4px;';
      const lbl = document.createElement('div');
      lbl.textContent = `反射鏡 M${mi + 1}`;
      lbl.style.cssText = 'font-size:11px;font-weight:800;text-align:center;color:#fde68a;';
      col.appendChild(lbl);

      const group = [];
      angleLabels.forEach((al, ai) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = al;
        b.style.cssText = 'padding:5px 0;font-size:11px;font-weight:800;border:1px solid #585969;border-radius:5px;cursor:pointer;';
        b.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          states[mi] = ai;
          audio.playSfx('click');
          syncBtns();
          drawLaser();
          if (states.every((v, i) => v === targets[i])) {
            ctx.setTimeout(() => ctx.pass('三面反射鏡光路校準成功'), 140);
          }
        });
        group.push(b);
        col.appendChild(b);
      });
      btnGroups.push(group);
      controls.appendChild(col);
    }

    const syncBtns = () => {
      btnGroups.forEach((grp, mi) => {
        grp.forEach((b, ai) => {
          const active = states[mi] === ai;
          b.style.background = active ? '#ffc957' : '#282837';
          b.style.color = active ? '#1c1202' : '#fff1d0';
        });
      });
    };

    ctx.stage.append(canvas, controls);
    syncBtns();
    drawLaser();
  },

  /* -------------------------------------------------------------------
     6. 掃 RBI：10 個光罩槽位隨機出現反灰光罩，點選變綠通關；空槽無視
     ------------------------------------------------------------------- */
  scan_rbi(ctx) {
    ctx.setDesc('點選所有「反灰光罩」掃描變綠（誤點空槽不扣分）');
    const grayCount = Math.min(5, randInt(2, 3) + Math.floor((ctx.difficulty - 1) / 2));
    const indices = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, grayCount);
    const targetSet = new Set(indices);
    let remaining = grayCount;

    const grid = document.createElement('div');
    grid.style.cssText = 'width:100%;display:grid;grid-template-columns:repeat(5,1fr);gap:8px;';

    for (let i = 0; i < 10; i++) {
      const isGray = targetSet.has(i);
      const slot = document.createElement('button');
      slot.type = 'button';
      slot.style.cssText = `
        height:74px;border-radius:8px;border:2px solid ${isGray ? '#94a3b8' : '#48485a'};
        background:${isGray ? '#777d92' : '#242633'};color:${isGray ? '#e2e8f0' : '#a1a1b4'};
        font-size:11px;font-weight:800;display:flex;flex-direction:column;
        align-items:center;justify-content:center;gap:4px;cursor:pointer;touch-action:none;
      `;
      slot.innerHTML = `<span>#${i + 1}</span><span>${isGray ? '反灰' : '空槽'}</span>`;

      slot.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (!isGray || slot.dataset.scanned) return; // 空槽無視
        slot.dataset.scanned = '1';
        slot.style.background = '#15803d';
        slot.style.borderColor = '#86efac';
        slot.innerHTML = `<span>#${i + 1}</span><span>✓ OK</span>`;
        audio.playSfx('click');
        remaining--;
        if (remaining <= 0) ctx.pass('RBI 光罩掃描完成');
      });

      grid.appendChild(slot);
    }

    ctx.stage.appendChild(grid);
  },

  /* -------------------------------------------------------------------
     7. TEST 設定：隨機目標參數，3 選 1 正確對應數值
     ------------------------------------------------------------------- */
  test_setting(ctx) {
    ctx.setDesc('核對上方目標工單，選出完全相符的 TEST 參數設定');
    const recipe = ['A', 'B', 'C', 'D'][randInt(0, 3)] + randInt(10, 99);
    const dose = (randInt(180, 320) / 10).toFixed(1);
    const focus = (randInt(-5, 5) * 0.02).toFixed(2);

    const correctStr = `RCP:${recipe} | DOSE:${dose} | FOC:${focus}`;
    const d1 = `RCP:${recipe} | DOSE:${(parseFloat(dose) + 0.5).toFixed(1)} | FOC:${focus}`;
    const d2 = `RCP:${recipe} | DOSE:${dose} | FOC:${(parseFloat(focus) + (focus === '0.00' ? 0.02 : -0.02)).toFixed(2)}`;

    const targetBox = document.createElement('div');
    targetBox.style.cssText = 'width:100%;background:#1e293b;border:2px solid #38bdf8;border-radius:8px;padding:10px;text-align:center;font-family:monospace;font-size:14px;font-weight:900;color:#bae6fd;';
    targetBox.innerHTML = `<div style="font-size:11px;color:#94a3b8;margin-bottom:4px;">目標 TEST 參數</div>${correctStr}`;

    const list = document.createElement('div');
    list.style.cssText = 'width:100%;display:flex;flex-direction:column;gap:8px;';

    shuffle([
      { txt: correctStr, ok: true },
      { txt: d1, ok: false },
      { txt: d2, ok: false }
    ]).forEach(opt => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-secondary-ps1';
      btn.style.cssText = 'width:100%;font-family:monospace;font-size:13px;padding:12px 8px;';
      btn.textContent = opt.txt;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (opt.ok) {
          ctx.pass('TEST 參數設定正確');
        } else {
          ctx.fail('TEST 參數選錯！');
        }
      });
      list.appendChild(btn);
    });

    ctx.stage.append(targetBox, list);
  },

  /* -------------------------------------------------------------------
     8. 清光罩：清除分散污點；誤點空白第 3 下觸發光罩 Damage Mode 彩蛋
     ------------------------------------------------------------------- */
  clean_reticle(ctx) {
    ctx.setDesc('精準點擊清除所有光罩污點！小心勿誤點空白處（第 3 次觸發光罩毀損）');

    const warnEl = document.createElement('div');
    warnEl.style.cssText = 'font-size:12px;font-weight:800;color:#fde68a;';
    warnEl.textContent = '空白處誤點：0 / 2';

    const glass = document.createElement('div');
    glass.style.cssText = 'position:relative;width:240px;height:185px;background:radial-gradient(circle,#1e293b,#0f172a);border:3px solid #94a3b8;border-radius:10px;touch-action:none;';

    const spotCount = Math.min(5, 3 + Math.floor(ctx.difficulty / 2));
    const placed = [];
    let leftSpots = spotCount;
    let misses = 0;

    for (let i = 0; i < spotCount; i++) {
      let sx = 40, sy = 40;
      for (let tries = 0; tries < 30; tries++) {
        const cx = randInt(28, 210);
        const cy = randInt(28, 155);
        if (placed.every(p => Math.hypot(p.x - cx, p.y - cy) >= 52)) {
          sx = cx; sy = cy; break;
        }
      }
      placed.push({ x: sx, y: sy });

      const spot = document.createElement('button');
      spot.type = 'button';
      spot.style.cssText = `
        position:absolute;left:${sx - 20}px;top:${sy - 20}px;
        width:40px;height:40px;border-radius:50%;
        border:2px solid #f59e0b;background:radial-gradient(circle,#78350f,#451a03);
        cursor:pointer;touch-action:none;
      `;
      spot.textContent = '☣️';
      spot.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (spot.dataset.done) return;
        spot.dataset.done = '1';
        spot.remove();
        audio.playSfx('spark');
        leftSpots--;
        if (leftSpots <= 0) ctx.pass('光罩清潔完成');
      });
      glass.appendChild(spot);
    }

    // 誤點空白處偵測（光罩 Damage Mode）
    glass.addEventListener('pointerdown', (e) => {
      if (e.target !== glass) return;
      e.preventDefault();
      misses++;
      audio.playSfx('fail');
      if (misses >= 3) {
        ctx.fail('光罩 Damage Mode！觸發 LONG DOWN', 'reticle_damage');
      } else {
        warnEl.style.color = '#ff4d4f';
        warnEl.textContent = `⚠️ 誤點空白處 ${misses} / 2（再 1 次直接 LONG DOWN！）`;
      }
    });

    ctx.stage.append(warnEl, glass);
  },

  /* -------------------------------------------------------------------
     9. 晶圓對準：拖曳晶圓進中心標記；移出紅色邊界直接破片彩蛋
     ------------------------------------------------------------------- */
  wafer_align(ctx) {
    ctx.setDesc('拖曳晶圓對準中央綠圈！嚴禁碰觸外圍紅色邊界（會破片）');

    const size = 216;
    const center = size / 2;
    const redRadius = 86;
    const targetRadius = 18;

    const box = document.createElement('div');
    box.style.cssText = `
      position:relative;width:${size}px;height:${size}px;border-radius:50%;
      background:#0f172a;border:4px solid #ef4444;
      box-shadow:inset 0 0 20px rgba(239,68,68,0.45);touch-action:none;
    `;

    const bullseye = document.createElement('div');
    bullseye.style.cssText = `
      position:absolute;left:${center - 22}px;top:${center - 22}px;
      width:44px;height:44px;border-radius:50%;
      border:2px dashed #4ade80;background:rgba(74,222,128,0.16);pointer-events:none;
    `;

    const ang = Math.random() * Math.PI * 2;
    const dist0 = randFloat(44, 58);
    let wx = center + Math.cos(ang) * dist0;
    let wy = center + Math.sin(ang) * dist0;

    const wafer = document.createElement('div');
    wafer.style.cssText = `
      position:absolute;width:44px;height:44px;border-radius:50%;
      background:linear-gradient(135deg,#38bdf8,#a855f7,#34d399);
      border:2px solid #fff;cursor:grab;touch-action:none;
    `;
    const syncPos = () => {
      wafer.style.left = `${wx - 22}px`;
      wafer.style.top = `${wy - 22}px`;
    };
    syncPos();

    box.append(bullseye, wafer);
    ctx.stage.appendChild(box);

    let dragging = false;
    let ptrId = null;

    const onDown = (e) => {
      e.preventDefault();
      dragging = true;
      ptrId = e.pointerId;
      wafer.style.cursor = 'grabbing';
    };

    const onMove = (e) => {
      if (!dragging || (ptrId !== null && e.pointerId !== ptrId)) return;
      const rect = box.getBoundingClientRect();
      wx = (e.clientX - rect.left)*size/rect.width;
      wy = (e.clientY - rect.top)*size/rect.height;
      syncPos();

      const d = Math.hypot(wx - center, wy - center);
      if (d >= redRadius - 10) {
        dragging = false;
        ctx.fail('晶圓撞擊紅界破片！', 'wafer_shatter');
        return;
      }
      if (d <= targetRadius) {
        dragging = false;
        ctx.pass('晶圓中心對準完成');
      }
    };

    const onUp = () => {
      dragging = false;
      ptrId = null;
      wafer.style.cursor = 'grab';
    };

    wafer.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    ctx.addCleanup(() => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    });
  },

  /* -------------------------------------------------------------------
     10. 冷卻水調整：按住補水至隨機目標綠區放開（溢位或不足即失敗）
     ------------------------------------------------------------------- */
  coolant_fill(ctx) {
    const zoneMin = randInt(44, 68);
    const zoneW = Math.max(15, 22 - ctx.difficulty);
    const zoneMax = Math.min(92, zoneMin + zoneW);
    ctx.setDesc(`按住下方按鈕補水，水位進入 ${zoneMin}%～${zoneMax}% 綠區時放開`);

    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;align-items:center;gap:16px;width:100%;justify-content:center;';

    const tank = document.createElement('div');
    tank.style.cssText = 'position:relative;width:72px;height:165px;background:#0f172a;border:3px solid #94a3b8;border-radius:10px;overflow:hidden;';

    const water = document.createElement('div');
    water.style.cssText = 'position:absolute;left:0;right:0;bottom:0;height:8%;background:linear-gradient(180deg,#38bdf8,#0284c7);';

    const targetBand = document.createElement('div');
    targetBand.style.cssText = `position:absolute;left:0;right:0;bottom:${zoneMin}%;height:${zoneMax - zoneMin}%;background:rgba(74,222,128,0.35);border-top:2px solid #4ade80;border-bottom:2px solid #4ade80;`;
    tank.append(water, targetBand);

    const rightCol = document.createElement('div');
    rightCol.style.cssText = 'display:flex;flex-direction:column;gap:10px;align-items:center;width:165px;';

    const pctEl = document.createElement('div');
    pctEl.style.cssText = 'font-size:26px;font-family:monospace;font-weight:900;color:#38bdf8;';
    pctEl.textContent = '8%';

    const holdBtn = document.createElement('button');
    holdBtn.type = 'button';
    holdBtn.className = 'btn-primary-ps1';
    holdBtn.style.padding = '16px 10px';
    holdBtn.textContent = '💧 按住補水';

    rightCol.append(pctEl, holdBtn);
    wrap.append(tank, rightCol);
    ctx.stage.appendChild(wrap);

    let level = 8;
    let holding = false;
    let loopId = null;
    let prevTs = performance.now();
    const fillSpeed = 44 + (ctx.difficulty - 1) * 5;

    const step = (ts) => {
      const dt = Math.min(0.05, (ts - prevTs) / 1000);
      prevTs = ts;
      if (holding) {
        level += fillSpeed * dt;
        water.style.height = `${Math.min(100, level)}%`;
        pctEl.textContent = `${Math.floor(level)}%`;
        pctEl.style.color = (level >= zoneMin && level <= zoneMax) ? '#4ade80' : '#38bdf8';
        if (level >= 100) {
          holding = false;
          ctx.fail('冷卻水溢位！');
          return;
        }
      }
      loopId = requestAnimationFrame(step);
    };
    loopId = requestAnimationFrame(step);

    const startHold = (e) => {
      e.preventDefault();
      holding = true;
      audio.playSfx('click');
    };
    const endHold = () => {
      if (!holding) return;
      holding = false;
      if (level >= zoneMin && level <= zoneMax) {
        ctx.pass('冷卻水位補充完成');
      } else {
        ctx.fail(level < zoneMin ? '冷卻水位不足！' : '冷卻水超過上限！');
      }
    };

    holdBtn.addEventListener('pointerdown', startHold);
    window.addEventListener('pointerup', endHold);
    window.addEventListener('pointercancel', endHold);
    ctx.addCleanup(() => {
      if (loopId) cancelAnimationFrame(loopId);
      window.removeEventListener('pointerup', endHold);
      window.removeEventListener('pointercancel', endHold);
    });
  },

  /* -------------------------------------------------------------------
     11. 鎖定雷射：移動準心進靶心瞬間單次點擊鎖定（隨階段加速）
     ------------------------------------------------------------------- */
  laser_lock(ctx) {
    ctx.setDesc('抓準紅點進入中央綠色靶心的瞬間，點擊鎖定雷射！');

    const canvas = document.createElement('canvas');
    canvas.width = 300;
    canvas.height = 120;
    canvas.style.cssText = 'width:100%;max-width:300px;height:120px;background:#090d16;border:2px solid #585969;border-radius:8px;';
    const g = canvas.getContext('2d');

    const lockBtn = document.createElement('button');
    lockBtn.type = 'button';
    lockBtn.className = 'btn-primary-ps1';
    lockBtn.textContent = '🎯 鎖定雷射';
    ctx.stage.append(canvas, lockBtn);

    let phase = Math.random() * Math.PI * 2;
    const speed = 2.6 + (ctx.difficulty - 1) * 0.45;
    const hitHalf = Math.max(19, 28 - ctx.difficulty * 1.5);
    let curX = 150;
    let loopId = null;
    let prev = performance.now();

    const draw = (ts) => {
      const dt = Math.min(0.05, (ts - prev) / 1000);
      prev = ts;
      phase += speed * dt;
      curX = 150 + Math.sin(phase) * 118;

      g.clearRect(0, 0, 300, 120);
      // 軌道線
      g.strokeStyle = '#334155';
      g.lineWidth = 4;
      g.beginPath(); g.moveTo(20, 60); g.lineTo(280, 60); g.stroke();

      // 綠色靶心區
      g.fillStyle = 'rgba(74, 222, 128, 0.25)';
      g.fillRect(150 - hitHalf, 20, hitHalf * 2, 80);
      g.strokeStyle = '#4ade80';
      g.lineWidth = 2;
      g.strokeRect(150 - hitHalf, 20, hitHalf * 2, 80);

      // 移動準心
      const inHit = Math.abs(curX - 150) <= hitHalf;
      g.strokeStyle = inHit ? '#4ade80' : '#ef4444';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(curX, 60, 14, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = inHit ? '#4ade80' : '#ef4444';
      g.beginPath();
      g.arc(curX, 60, 5, 0, Math.PI * 2);
      g.fill();

      loopId = requestAnimationFrame(draw);
    };
    loopId = requestAnimationFrame(draw);

    lockBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (Math.abs(curX - 150) <= hitHalf) {
        ctx.pass('雷射鎖定成功');
      } else {
        ctx.fail('雷射偏移靶心！');
      }
    });

    ctx.addCleanup(() => {
      if (loopId) cancelAnimationFrame(loopId);
    });
  },

  /* -------------------------------------------------------------------
     12. FDC 點檢：點除管制圖中超出 UCL / LCL 上下界的異常紅點
     ------------------------------------------------------------------- */
  fdc_check(ctx) {
    ctx.setDesc('點除所有超出紅虛線（UCL / LCL）的異常紅點！');

    const w = Math.min(310,Math.floor(innerWidth*.94)-(innerWidth<=380?48:72)), h = 180;
    const uclY = 48, lclY = 132;
    const totalPts = 8;
    const badCount = Math.min(4, 2 + Math.floor(ctx.difficulty / 2));
    const badIndices = new Set(shuffle([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, badCount));

    const pts = Array.from({ length: totalPts }, (_, i) => {
      const x = 24 + i * ((w - 48) / (totalPts - 1));
      const isBad = badIndices.has(i);
      const y = isBad
        ? (Math.random() > 0.5 ? randInt(16, 36) : randInt(144, 164))
        : randInt(64, 116);
      return { x, y, isBad, cleared: false };
    });

    const wrap = document.createElement('div');
    wrap.style.cssText = `position:relative;width:${w}px;height:${h}px;background:#0f172a;border:2px solid #585969;border-radius:8px;touch-action:none;`;

    // 畫折線與上下管制線
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', w);
    svg.setAttribute('height', h);
    svg.style.cssText = 'position:absolute;inset:0;pointer-events:none;';
    const polyPts = pts.map(p => `${p.x},${p.y}`).join(' ');
    svg.innerHTML = `
      <line x1="0" y1="${uclY}" x2="${w}" y2="${uclY}" stroke="#ef4444" stroke-dasharray="6,4" stroke-width="2" />
      <line x1="0" y1="${lclY}" x2="${w}" y2="${lclY}" stroke="#ef4444" stroke-dasharray="6,4" stroke-width="2" />
      <text x="6" y="${uclY - 5}" fill="#fca5a5" font-size="10" font-family="monospace">UCL</text>
      <text x="6" y="${lclY + 13}" fill="#fca5a5" font-size="10" font-family="monospace">LCL</text>
      <polyline points="${polyPts}" fill="none" stroke="#38bdf8" stroke-width="2" />
    `;
    wrap.appendChild(svg);

    let remain = badCount;
    pts.forEach(p => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.style.cssText = `
        position:absolute;left:${p.x - 16}px;top:${p.y - 16}px;
        width:32px;height:32px;border-radius:50%;border:2px solid #fff;
        background:${p.isBad ? '#ef4444' : '#0284c7'};cursor:pointer;
        display:grid;place-items:center;font-size:12px;color:#fff;font-weight:900;touch-action:none;
      `;
      dot.textContent = p.isBad ? '!' : '';
      dot.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (p.isBad && !p.cleared) {
          p.cleared = true;
          dot.style.background = '#22c55e';
          dot.textContent = '✓';
          audio.playSfx('click');
          remain--;
          if (remain <= 0) ctx.pass('FDC 異常點排除完成');
        } else if (!p.isBad) {
          ctx.penalize(0.7);
        }
      });
      wrap.appendChild(dot);
    });

    ctx.stage.appendChild(wrap);
  },

  /* -------------------------------------------------------------------
     13. 25 選 5 乾淨控片：5×5 隨機 5 片乾淨、20 片髒污（放寬 7 秒）
     ------------------------------------------------------------------- */
  clean_control_25(ctx) {
    ctx.setDesc('從 25 片控片中挑出 5 片「完全乾淨無黑點」的藍晶圓！');
    const cleanSet = new Set(shuffle(Array.from({ length: 25 }, (_, i) => i)).slice(0, 5));
    let found = 0;

    const counter = document.createElement('div');
    counter.style.cssText = 'font-size:12px;font-weight:800;color:#86efac;';
    counter.textContent = '已選乾淨控片：0 / 5';

    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(5,1fr);gap:6px;width:250px;';

    for (let i = 0; i < 25; i++) {
      const isClean = cleanSet.has(i);
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.style.cssText = `
        width:44px;height:44px;border-radius:50%;
        border:2px solid #38bdf8;
        background:${isClean
          ? 'radial-gradient(circle at 35% 35%,#7dd3fc,#0369a1)'
          : 'radial-gradient(circle at 35% 35%,#64748b,#1e293b)'};
        position:relative;cursor:pointer;touch-action:none;
      `;
      if (!isClean) {
        // 明顯髒污黑點標記
        cell.innerHTML = '<span style="font-size:15px;">⚫</span>';
      }

      cell.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (cell.dataset.locked) return;
        if (isClean) {
          cell.dataset.locked = '1';
          cell.style.borderColor = '#4ade80';
          cell.style.background = '#15803d';
          cell.innerHTML = '<span style="color:#fff;font-weight:900;">✓</span>';
          audio.playSfx('click');
          found++;
          counter.textContent = `已選乾淨控片：${found} / 5`;
          if (found >= 5) ctx.pass('乾淨控片挑選完成');
        } else {
          cell.style.borderColor = '#ef4444';
          ctx.penalize(0.8);
        }
      });

      grid.appendChild(cell);
    }

    ctx.stage.append(counter, grid);
  },

  /* -------------------------------------------------------------------
     14. 異常文字搜尋：從隨機混淆英文字陣中找出「true」四個字
     ------------------------------------------------------------------- */
  find_error_code(ctx) {
    ctx.setDesc('在隨機異常 log 字串中，找出並點擊正確的「true」！');
    const decoys = ['ture', 'trve', 'trun', 'rtue', 'trul', 'tuer', 'frue', 'tree', 'truc', 'trne', 'tmeo', 'trua', 'teue', 'trou'];
    const picked = shuffle(decoys).slice(0, 11);
    picked.push('true');
    const words = shuffle(picked);

    const grid = document.createElement('div');
    grid.style.cssText = 'width:100%;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;';

    words.forEach(word => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.cssText = `
        padding:12px 6px;border-radius:8px;border:2px solid #585969;
        background:#3a3d50;color:#e2e8f0;font-family:monospace;
        font-size:16px;font-weight:900;letter-spacing:1px;cursor:pointer;touch-action:none;
      `;
      btn.textContent = word;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (word === 'true') {
          btn.style.background = '#16a34a';
          ctx.pass('成功找出 Error Code: true');
        } else {
          btn.style.borderColor = '#ef4444';
          ctx.penalize(0.8);
        }
      });
      grid.appendChild(btn);
    });

    ctx.stage.appendChild(grid);
  },

  /* -------------------------------------------------------------------
     15. 交換線澄清訊號：插槽順序、顏色與配對全隨機，接對還原波形
     ------------------------------------------------------------------- */
  swap_cable(ctx) {
    ctx.setDesc('依顏色配對左右兩側訊號插槽（先點左側、再點右側同色槽）還原波形');

    const palette = shuffle([
      { id: 'red',    label: 'CH-R', hex: '#ef4444' },
      { id: 'blue',   label: 'CH-B', hex: '#38bdf8' },
      { id: 'yellow', label: 'CH-Y', hex: '#facc15' },
      { id: 'green',  label: 'CH-G', hex: '#4ade80' },
      { id: 'purple', label: 'CH-P', hex: '#c084fc' }
    ]).slice(0, 3);

    const leftOrder = shuffle(palette);
    const rightOrder = shuffle(palette);
    let selectedLeft = null;
    const matched = new Set();

    // 頂部波形顯示器
    const waveCanvas = document.createElement('canvas');
    waveCanvas.width = 280;
    waveCanvas.height = 46;
    waveCanvas.style.cssText = 'width:100%;max-width:280px;height:46px;background:#090d16;border:1px solid #585969;border-radius:6px;';
    const wg = waveCanvas.getContext('2d');

    const drawWave = () => {
      const clean = matched.size === 3;
      wg.clearRect(0, 0, 280, 46);
      wg.strokeStyle = clean ? '#4ade80' : '#f97316';
      wg.lineWidth = 2.5;
      wg.beginPath();
      for (let x = 0; x <= 280; x += 6) {
        const noise = clean ? 0 : (Math.random() - 0.5) * (18 - matched.size * 5);
        const y = 23 + Math.sin(x * 0.08) * 13 + noise;
        if (x === 0) wg.moveTo(x, y); else wg.lineTo(x, y);
      }
      wg.stroke();
    };
    drawWave();

    const board = document.createElement('div');
    board.style.cssText = 'position:relative;width:100%;max-width:290px;height:165px;display:flex;justify-content:space-between;align-items:center;';

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('preserveAspectRatio','none');
    svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';

    const leftCol = document.createElement('div');
    leftCol.style.cssText = 'display:flex;flex-direction:column;justify-content:space-around;height:100%;z-index:2;';
    const rightCol = document.createElement('div');
    rightCol.style.cssText = 'display:flex;flex-direction:column;justify-content:space-around;height:100%;z-index:2;';

    const leftBtns = new Map();
    const rightBtns = new Map();

    const redrawLines = () => {
      svg.setAttribute('viewBox','0 0 '+board.clientWidth+' 165');svg.innerHTML = '';
      matched.forEach(cid => {
        const li = leftOrder.findIndex(c => c.id === cid);
        const ri = rightOrder.findIndex(c => c.id === cid);
        const color = palette.find(c => c.id === cid).hex;
        const y1 = 28 + li * 54;
        const y2 = 28 + ri * 54;
        svg.innerHTML += `<line x1="76" y1="${y1}" x2="${board.clientWidth-76}" y2="${y2}" stroke="${color}" stroke-width="5" stroke-linecap="round" />`;
      });
    };

    leftOrder.forEach(c => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = c.label;
      b.style.cssText = `width:76px;height:40px;border-radius:8px;border:3px solid ${c.hex};background:#232332;color:${c.hex};font-weight:900;cursor:pointer;touch-action:none;`;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (matched.has(c.id)) return;
        selectedLeft = c.id;
        audio.playSfx('click');
        leftBtns.forEach((btn, id) => {
          btn.style.boxShadow = id === selectedLeft ? `0 0 12px ${c.hex}` : '';
        });
      });
      leftBtns.set(c.id, b);
      leftCol.appendChild(b);
    });

    rightOrder.forEach(c => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = c.label;
      b.style.cssText = `width:76px;height:40px;border-radius:8px;border:3px solid ${c.hex};background:#232332;color:${c.hex};font-weight:900;cursor:pointer;touch-action:none;`;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (!selectedLeft || matched.has(c.id)) return;
        if (selectedLeft === c.id) {
          matched.add(c.id);
          leftBtns.get(c.id).style.background = c.hex;
          leftBtns.get(c.id).style.color = '#111';
          leftBtns.get(c.id).style.boxShadow = '';
          b.style.background = c.hex;
          b.style.color = '#111';
          selectedLeft = null;
          audio.playSfx('spark');
          redrawLines();
          drawWave();
          if (matched.size >= 3) {
            ctx.setTimeout(() => ctx.pass('訊號線澄清與波形還原完成'), 160);
          }
        } else {
          selectedLeft = null;
          leftBtns.forEach(btn => { btn.style.boxShadow = ''; });
          ctx.penalize(0.6);
        }
      });
      rightBtns.set(c.id, b);
      rightCol.appendChild(b);
    });

    board.append(leftCol, svg, rightCol);
    ctx.stage.append(waveCanvas, board);
  }
};