import {surface} from './art-materials.js';
import {tr} from './i18n.js';
import {solid} from './night.js';
/* =====================================================================
   黃光值班大作戰 v2.0.0 — 夢境小房間自由探索模式
   觸發：主畫面發呆 10 秒睡著進入；互動：踢翻物件/吃漢堡/敲凹機台/坐椅/EMO 驚醒
   ===================================================================== */
import { COPY, MACHINE_NAME } from './config.js';
import { audio } from './audio.js';

const ROOM_BOUNDS = { minX: -5.4, maxX: 5.4, minZ: -3.0, maxZ: 3.3 };

export class DreamController {
  constructor({ scene, onExit, onSpeech, onUnlockAchievement, onLegendReward, onSmash } = {}) {
    this.scene = scene;
    this.onLegendReward=onLegendReward||(()=>false);
    this.onSmash=onSmash||(()=>{});
    this.onExit = onExit || (() => {});
    this.onSpeech = onSpeech || (() => {});
    this.onUnlockAchievement = onUnlockAchievement || (() => {});

    this.screenEl = document.getElementById('screen-dream');
    this.joyBaseEl = document.getElementById('dream-joy-base');
    this.joyKnobEl = document.getElementById('dream-joy-knob');
    this.actionBtn = document.getElementById('dream-action-btn');
    this.emoBtn = document.getElementById('dream-emo-btn');
    this.emoFxEl = document.getElementById('dream-emo-fx');

    this.active = false;
    this.wakingUp = false;
    this.x = 0;
    this.z = 1.4;
    this.yaw = 0;
    this.sitting = false;
    this.ateBurger = false;

    this.joyActive = false;
    this.joyPtrId = null;
    this.joyVec = { x: 0, y: 0 };
    this.keys = new Set();
    this.nearbyTarget = null;
    this.droppedBurgers = []; // [{ id, x, z, mesh }]
    this.rafId = null;
    this.lastTs = 0;
    this._wakeTimer = null;

    this._bindEvents();
  }

  _bindEvents() {
    const v=this.scene, pad=document.getElementById('lookPad'),btn=document.getElementById('pov');
    const toggle=()=>{
      if(!this.active||!v.night||this.wakingUp)return;
      v.first=!v.first;this.screenEl.classList.toggle('first',v.first);
      btn.querySelector('span').textContent=v.first?'第三人稱':'第一人稱';
      btn.setAttribute('aria-pressed',String(v.first));
    };
    btn.onclick=toggle;
    let prev;
    pad.onpointerdown=e=>{if(!this.active||!v.night||prev)return;pad.setPointerCapture(e.pointerId);prev=e};
    pad.onpointermove=e=>{
      if(!prev||e.pointerId!==prev.pointerId)return;
      v.heading+=(e.clientX-prev.clientX)*.008;
      if(v.first)v.pitch=Math.min(.93,Math.max(-1.23,v.pitch-(e.clientY-prev.clientY)*.006));
      prev=e;
    };
    pad.onlostpointercapture=pad.onpointercancel=()=>{prev=null};
    this.resetLook=()=>{prev=null;this.screenEl.classList.remove('first');btn.querySelector('span').textContent='第一人稱';btn.setAttribute('aria-pressed','false')};

    this._onJoyDown = (e) => {
      if (!this.active || this.wakingUp) return;
      e.preventDefault();
      this.joyActive = true;
      this.joyPtrId = e.pointerId;
      this._updateJoyFromEvent(e);
    };

    this._onJoyMove = (e) => {
      if (!this.joyActive || (this.joyPtrId !== null && e.pointerId !== this.joyPtrId)) return;
      e.preventDefault();
      this._updateJoyFromEvent(e);
    };

    this._onJoyUp = (e) => {
      if (!this.joyActive || (this.joyPtrId !== null && e.pointerId !== this.joyPtrId)) return;
      this.joyActive = false;
      this.joyPtrId = null;
      this.joyVec.x = 0;
      this.joyVec.y = 0;
      if (this.joyKnobEl) this.joyKnobEl.style.transform = 'translate(0px, 0px)';
    };

    this._onKeyDown = (e) => {
      if (!this.active || this.wakingUp) return;
      if(e.key.toLowerCase()==='v'){if(!e.repeat)toggle();return}
      if(['q','e'].includes(e.key.toLowerCase()))this.keys.add(e.key.toLowerCase());
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].includes(e.key)) {
        this.keys.add(e.key.toLowerCase());
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();if(!e.repeat)this._handleActionClick();
      }
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.key.toLowerCase());
    };

    this._onActionClick = () => this._handleActionClick();
    this._onEmoClick = () => this.triggerEmoWake();

    if (this.joyBaseEl) this.joyBaseEl.addEventListener('pointerdown', this._onJoyDown);
    window.addEventListener('pointermove', this._onJoyMove, { passive: false });
    window.addEventListener('pointerup', this._onJoyUp);
    window.addEventListener('pointercancel', this._onJoyUp);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);

    if (this.actionBtn) this.actionBtn.addEventListener('click', this._onActionClick);
    if (this.emoBtn) this.emoBtn.addEventListener('click', this._onEmoClick);
  }

  _updateJoyFromEvent(e) {
    if (!this.joyBaseEl) return;
    const rect = this.joyBaseEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = 36;
    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    this.joyVec.x = dx / maxR;
    this.joyVec.y = dy / maxR;
    if (this.joyKnobEl) {
      this.joyKnobEl.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
    }
  }

  enter() {
    if (this.active) return;
    this.active = true;this.cornerSeen=false;
    this.legend=null;
    const ticket=Math.random();if(ticket<.12)this.legend={id:'acc_dream_moon',name:'月輪傳說',hint:'風淋室附近有奇怪的月光……',x:-6.2,z:1.8};else if(ticket<.24)this.legend={id:'acc_dream_ghost',name:'幽靈晶圓傳說',hint:'OHT 軌道下傳來奇怪的聲音……',x:0,z:1.93};else if(ticket<.36)this.legend={id:'acc_dream_star',name:'異界星徽傳說',hint:'學長偷懶的角落出現紫光……',x:2.68,z:-.6};this.nearbyTarget=null;
    this.wakingUp = false;
    this.x = 0;
    this.z = 1.4;
    this.yaw = 0;
    this.sitting = false;
    this.ateBurger = false;
    this.joyVec = { x: 0, y: 0 };
    this.keys.clear();
    this._clearBurgers();

    if (this.screenEl) this.screenEl.classList.remove('hidden');
    if (this.emoFxEl) this.emoFxEl.classList.add('hidden');
    if (this.actionBtn) this.actionBtn.classList.add('hidden');
    if (this.joyKnobEl) this.joyKnobEl.style.transform = 'translate(0px, 0px)';

    if (this.scene) {
      this.resetLook();this.scene.setMode('dream');
      this.scene.setDreamPlayer(this.x, this.z, this.yaw, false, false);
    }

    audio.playTrack('dream');
    this.onSpeech(this.legend?this.legend.hint:'夢裡不用寫報告，盡量砸！');

    this.lastTs = performance.now();
    this._loop(this.lastTs);
  }

  exit() {
    this.active = false;
    this.wakingUp = false;
    this.joyActive = false;
    this.joyPtrId = null;
    this.keys.clear();
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this._wakeTimer) {
      clearTimeout(this._wakeTimer);
      this._wakeTimer = null;
    }
    this._clearBurgers();
    if(this.scene)this.scene.resetMachineExplosion();
    document.getElementById('char-speech-bubble')?.classList.add('hidden');
    if (this.screenEl) this.screenEl.classList.add('hidden');
    if (this.emoFxEl) this.emoFxEl.classList.add('hidden');
    if (this.scene) {
      this.scene.setEmoFlash(false);
      this.scene.setMode('home');
    }
  }

  _loop(ts) {
    if (!this.active) return;
    this.rafId = requestAnimationFrame(t => this._loop(t));
    const dt = Math.min(0.05, (ts - this.lastTs) / 1000);
    this.lastTs = ts;

    if (this.wakingUp) return;

    // 合併虛擬搖桿與鍵盤輸入
    let ix = this.joyVec.x;
    let iz = this.joyVec.y;
    if (this.keys.has('arrowleft') || this.keys.has('a')) ix -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) ix += 1;
    if (this.keys.has('arrowup') || this.keys.has('w')) iz -= 1;
    if (this.keys.has('arrowdown') || this.keys.has('s')) iz += 1;

    const v=this.scene;
    if(v.night){
      v.heading+=(Number(this.keys.has('e'))-Number(this.keys.has('q')))*dt*2.4;
      const c=Math.cos(v.heading),s=Math.sin(v.heading);
      [ix,iz]=[c*ix-s*iz,s*ix+c*iz];
      const count=String(v.hits).padStart(2,'0');
      const meter=document.getElementById('smashCount');
      if(meter.textContent!==count)meter.textContent=count;
    }
    document.getElementById('pov').hidden=!v.night;
    const mag = Math.hypot(ix, iz);
    let moving = false;

    if (mag > 0.14) {
      const nx = ix / Math.max(1, mag);
      const nz = iz / Math.max(1, mag);
      const speed = 3.2;
      this.sitting = false;
      if(v.night){
        const x=this.x+nx*speed*dt,z=this.z+nz*speed*dt;
        if(!solid(x,this.z))this.x=x;
        if(!solid(this.x,z))this.z=z;
      }else{
      this.x = Math.max(ROOM_BOUNDS.minX, Math.min(ROOM_BOUNDS.maxX, this.x + nx * speed * dt));
      this.z = Math.max(ROOM_BOUNDS.minZ, Math.min(ROOM_BOUNDS.maxZ, this.z + nz * speed * dt));
      // 避開主機台本體碰撞箱
      if (this.z < -1.15 && Math.abs(this.x) < 2.45) {
        this.z = -1.15;
      }
      }
      this.yaw = Math.atan2(nx, nz);
      moving = true;
    }

    if (this.scene) {
      this.scene.setDreamPlayer(this.x, this.z, this.yaw, moving, this.sitting);
    }

    // 旋轉地上的夢境漢堡增加注目感
    this.droppedBurgers.forEach(b => {
      if (b.mesh) {
        b.mesh.rotation.y += dt * 2.5;
        b.mesh.position.y = 0.24 + Math.sin(ts * 0.006) * 0.06;
      }
    });

    if(v.night&&!this.sitting){
      if(!this.cornerSeen&&Math.hypot(this.x-2.68,this.z+.6)<.54){
        this.cornerSeen=true;this.onSpeech('這是學長偷懶會躲的地方');this.onUnlockAchievement('egg_corner')
      }
      const o=v.ohtState;
      if(!o.tried&&(o.phase==='drop'||o.phase==='lower'&&o.cableLen>2.07)&&Math.hypot(this.x-o.x,this.z-1.93)<.59){
        o.tried=true;
        if(Math.random()<.45){
          v.caught=true;o.phase='raise';o.cableLen=2.59;
          this.x=o.x;this.z=1.93;v.setDreamPlayer(this.x,this.z,0,false,false);
          this.wakeEvent('egg_claw','可以把我夾出FAB嗎');return
        }
        this.onSpeech('差一點就下班了……再等下一趟！')
      }
    }
    this._scanNearby();
  }

  wakeEvent(id,message){
    this.wakingUp=true;this.scene.first=false;this.actionBtn.classList.add('hidden');
    this.onSpeech(message);audio.playSfx('emo');
    this._wakeTimer=setTimeout(()=>{this.exit();this.onExit();this.onUnlockAchievement(id)},1650)
  }

  _scanNearby() {
    let best = null;
    let bestDist = Infinity;

    // 1. 優先偵測掉在地上的漢堡
    for (const b of this.droppedBurgers) {
      const d = Math.hypot(b.x - this.x, b.z - this.z);
      if (d < 1.65 && d < bestDist) {
        bestDist = d;
        best = { kind: 'burger', data: b, btnLabel: '🍔 吃掉漢堡' };
      }
    }

    // 2. 偵測無塵室物件
    if (!best && this.scene) {
      const props = this.scene.getDreamProps();
      for (const p of props) {
        if(p.broken||p.air||p.taken)continue;
        if(p.find&&!this.sitting&&Math.hypot(this.x-p.x,this.z-p.z)<1.08){
          best={kind:'find',data:p,btnLabel:p.type==='report'?'撿起檢討書':'撿起手電筒'};break;
        }
        if(p.find)continue;
        const radius = (p.type === 'machine' || p.type === 'emo') ? 1.85 : 1.55;
        const d = Math.hypot(p.x - this.x, p.z - this.z);
        const aim=((p.x-this.x)*Math.sin(this.scene.heading||0)-(p.z-this.z)*Math.cos(this.scene.heading||0))/Math.max(.01,d);
        if(this.sitting&&p.type!=='chair')continue;
        if(!this.sitting&&this.scene.first&&aim<.45&&d>.32)continue;
        const score=d-(this.scene.first?aim*.65:0)+(p.type==='emo'?.36:0);
        if (d < radius && score < bestDist) {
          bestDist = score;
          let btnLabel = `互動：${p.label}`;
          if (p.type === 'foup') btnLabel = '砸飛晶圓盒';
          else if (p.type === 'pod') btnLabel = '砸飛光罩盒';
          else if (p.type === 'box') btnLabel = '💥 踢翻物料箱';
          else if (p.type === 'chair') btnLabel = this.sitting ? '🧍 起身離開' : '🪑 坐下休息';
          else if (p.type === 'machine') btnLabel = `🔨 敲凹${MACHINE_NAME}`;
          else if (p.type === 'emo') btnLabel = '🚨 按下 EMO';
          best = { kind: 'prop', data: p, btnLabel };
        }
      }
    }

    if(this.scene.night&&!this.sitting&&Math.hypot(this.x+6.72,this.z-1.79)<1.17)best={kind:'gate',btnLabel:'開啟管制門'};
    if(this.legend&&!this.sitting&&Math.hypot(this.x-this.legend.x,this.z-this.legend.z)<.9)best={kind:'legend',btnLabel:'調查神秘傳說'};
    this.nearbyTarget = best;
    if (this.actionBtn) {
      if (best) {
        if(this.actionBtn.textContent!==tr(best.btnLabel))this.actionBtn.textContent=best.btnLabel;
        this.actionBtn.classList.remove('hidden');
      } else {
        this.actionBtn.classList.add('hidden');
      }
    }
  }

  _handleActionClick() {
    if (!this.active || this.wakingUp || !this.nearbyTarget) return;
    const { kind, data } = this.nearbyTarget;this.nearbyTarget=null;

    if(kind==='legend'){const l=this.legend;this.legend=null;if(this.onLegendReward(l.id)){this.onSpeech('夢境傳說解鎖：'+l.name);audio.playSfx('success');this.scene.spawnSparks(this.x,.6,this.z,32,0xc19aff);}else this.onSpeech('這個傳說已經收藏過了。');this._scanNearby();return;}
    if(kind==='gate'){this.scene.gateOpening=true;this.wakeEvent('egg_gate','門禁違規！請回去重新刷卡。');return}
    if(kind==='find'){
      data.taken=true;data.mesh.visible=data.ring.visible=false;
      this.scene.spawnSparks(data.x,.52,data.z,16,0xffee77);
      this.onUnlockAchievement(data.id);audio.playSfx('success');
      this.onSpeech(data.type==='report'?'「檢討原因：弄丟檢討書。」':'找到啦！學長說他找了三個班。');
      this._scanNearby();return;
    }
    if (kind === 'burger') {
      this._eatBurger(data);
      return;
    }

    if (data.type === 'emo') {
      this.triggerEmoWake();
      return;
    }

    if (data.type === 'chair') {
      this.sitting = !this.sitting;
      audio.playSfx('click');
      if (this.sitting) {
        this.x = data.x-.022;
        this.z = data.z;
        this.yaw = data.x>0?-2.38:2.38;this.scene.setDreamPlayer(this.x,this.z,this.yaw,false,true);
        this.onSpeech('坐無塵椅偷懶一下…真希望不用起來值班。');
      } else {
        this.z = data.z - 0.55;
        this.onSpeech('伸個懶腰，繼續逛逛！');
      }
      return;
    }

    if (data.type === 'machine') {
      if (this.scene) this.scene.addMachineDent();
      audio.playSfx('spark');
      this.onSpeech(`咚！把${MACHINE_NAME}敲出一個凹痕，夢裡不用寫檢討報告！`);
      return;
    }

    // 踢飛晶圓盒 / 光罩盒 / 物料箱
    const dx = this.scene.first?Math.sin(this.scene.heading):data.x - this.x;
    const dz = this.scene.first?-Math.cos(this.scene.heading):data.z - this.z;
    const len = Math.hypot(dx, dz) || 1;
    const res = this.scene ? this.scene.kickDreamProp(data.id, dx / len, dz / len) : null;
    audio.playSfx('kick');
    this.onSmash();

    if (res && res.droppedFood) {
      this._spawnBurger(data.x, data.z);
      this.onSpeech('哇！物料箱撞翻掉出一個熱騰騰的漢堡！');
    } else if (data.type === 'foup') {
      this.onSpeech('砸碎晶圓盒！');
    } else if (data.type === 'pod') {
      this.onSpeech('光罩盒飛走啦！');
    } else {
      this.onSpeech('碰！箱子已經空了，踢起來還是很紓壓！');
    }
  }

  _spawnBurger(x, z) {
    const id = `burger_${Date.now()}_${Math.random()}`;
    let mesh = null;
    const THREE = window.THREE;

    if (THREE && this.scene && !this.scene.use2D && this.scene.scene) {
      const g = new THREE.Group();
      const bunM = surface(THREE,'food',{ color: 0xe6a145 });
      const meatM = surface(THREE,'food',{ color: 0x6b2f13 });
      const lettuceM = surface(THREE,'food',{ color: 0x22c55e });
      const cheeseM = surface(THREE,'food',{ color: 0xfacc15 });

      const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.08, 10), bunM);
      const meat = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.07, 10), meatM);
      meat.position.y = 0.07;
      const cheese = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, 0.36), cheeseM);
      cheese.position.y = 0.11;
      const lettuce = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.04, 8), lettuceM);
      lettuce.position.y = 0.14;
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), bunM);
      top.position.y = 0.15;

      g.add(bot, meat, cheese, lettuce, top);
      g.position.set(x, 0.24, z);
      this.scene.scene.add(g);
      mesh = g;
    }

    this.droppedBurgers.push({ id, x, z, mesh });
  }

  _eatBurger(burger) {
    this.ateBurger = true;
    if (burger.mesh && this.scene && this.scene.scene) {
      this.scene.scene.remove(burger.mesh);
    }
    this.droppedBurgers = this.droppedBurgers.filter(b => b.id !== burger.id);
    audio.playSfx('eat');
    this.onSpeech(COPY.DREAM_BURGER); // 「無塵室也可以吃漢堡」
  }

  _clearBurgers() {
    if (this.scene && this.scene.scene) {
      this.droppedBurgers.forEach(b => {
        if (b.mesh) this.scene.scene.remove(b.mesh);
      });
    }
    this.droppedBurgers = [];
  }

  triggerEmoWake() {
    if (!this.active || this.wakingUp) return;
    this.wakingUp = true;
    audio.playSfx('emo');
    if (this.scene){
      this.scene.triggerMachineExplosion();
      audio.playSfx('explosion');
    }
    if (this.emoFxEl) {
      this.emoFxEl.querySelector('.dream-emo-text').textContent = COPY.DREAM_WAKE;
      this.emoFxEl.classList.remove('hidden');
    }

    const earnedDreamEgg = this.ateBurger;
    this._wakeTimer = setTimeout(() => {
      this.exit();
      if (earnedDreamEgg) {
        this.onUnlockAchievement('egg_dream_eat');
      }
      this.onExit();
    }, 1800);
  }

  dispose() {
    this.exit();
    if (this.joyBaseEl) this.joyBaseEl.removeEventListener('pointerdown', this._onJoyDown);
    window.removeEventListener('pointermove', this._onJoyMove);
    window.removeEventListener('pointerup', this._onJoyUp);
    window.removeEventListener('pointercancel', this._onJoyUp);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    if (this.actionBtn) this.actionBtn.removeEventListener('click', this._onActionClick);
    if (this.emoBtn) this.emoBtn.removeEventListener('click', this._onEmoClick);
  }
}