/* =====================================================================
   黃光值班大作戰 v2.0.0 — 三軌 Web Audio 合成配樂與互動音效
   ===================================================================== */

const NOTE_FREQ = {
  C2: 65.41, D2: 73.42, E2: 82.41, F2: 87.31, G2: 98.00, A2: 110.00, Bb2: 116.54, B2: 123.47,
  C3: 130.81, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, G3: 196.00, A3: 220.00, Bb3: 233.08, B3: 246.94,
  C4: 261.63, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, G4: 392.00, A4: 440.00, Bb4: 466.16, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.00
};

// 三軌樂譜定義（純合成，無外部音檔依賴）
const TRACKS = {
  // 1. 封面爵士待機樂（慵懶電鋼琴 + Walking Bass）
  lobby: {
    bpm: 94,
    bass: ['D2', null, 'F2', null, 'A2', null, 'C3', null, 'G2', null, 'B2', null, 'D3', null, 'A2', null],
    chords: [
      ['F3', 'A3', 'C4', 'E4'], null, null, ['F3', 'A3', 'C4'],
      null, null, ['E3', 'G3', 'B3', 'D4'], null,
      ['F3', 'A3', 'B3', 'D4'], null, null, ['E3', 'G3', 'C4'],
      null, ['E3', 'A3', 'C4'], null, null
    ],
    lead: [null, null, 'A4', null, 'G4', null, 'E4', null, null, 'F4', 'G4', null, 'E4', null, 'D4', null],
    wave: 'triangle'
  },
  // 2. 局內加速版音樂（緊湊 Synth Bass + 急迫旋律）
  game: {
    bpm: 142,
    bass: ['D2', 'D3', 'F2', 'F3', 'G2', 'G3', 'A2', 'A3', 'Bb2', 'Bb2', 'A2', 'G2', 'F2', 'G2', 'A2', 'C3'],
    chords: [
      ['D3', 'F3', 'A3'], null, ['D3', 'F3', 'A3'], null,
      ['G3', 'Bb3', 'D4'], null, ['A3', 'C4', 'E4'], null,
      ['Bb3', 'D4', 'F4'], null, ['A3', 'C4', 'E4'], null,
      ['F3', 'A3', 'C4'], null, ['E3', 'G3', 'Bb3'], null
    ],
    lead: ['D5', null, 'A4', 'C5', 'D5', null, 'F5', 'E5', 'D5', 'C5', 'A4', null, 'G4', 'A4', 'C5', 'A4'],
    wave: 'square'
  },
  // 3. 夢境小房間配樂（漂浮八音盒感）
  dream: {
    bpm: 76,
    bass: ['C3', null, null, null, 'A2', null, null, null, 'F2', null, null, null, 'G2', null, null, null],
    chords: [
      ['E4', 'G4', 'B4'], null, null, null,
      ['C4', 'E4', 'G4'], null, null, null,
      ['A3', 'C4', 'E4'], null, null, null,
      ['B3', 'D4', 'G4'], null, null, null
    ],
    lead: ['G5', null, 'E5', null, 'C5', null, 'E5', null, 'A4', null, 'C5', null, 'D5', null, 'B4', null],
    wave: 'sine'
  }
};

class AudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.bgmGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.unlocked = false;
    this.currentTrack = null;
    this.tempoScale = 1.0;
    this._stepIndex = 0;
    this._timerId = null;
    this._unlockBar = null;
    this.musicVolume = 16;
    this.effectsVolume = 42;
    this._theme = null;
    this._themeSource = null;
    this._themeBuffer = null;
    this._themeSong = null;this._lastThemeSong=null;this._themeBuffers=new Map();this._themeLoads=new Map();this._themeErrors=new Set();
    this._themeLoading = false;
    this._themeGain = null;
    this._themeFailed = false;
    this._themePending = false;
    this._themeEarlyEnds=0;
    this._themeWatch=null;
    this._boundAudioVisible=()=>{if(!document.hidden&&!this.muted&&this.currentTrack)this._handleFirstGesture()};
    this._fadeTimer = null;
    this._transitionId = 0;
    this._trackBus = null;
    this._boundUnlock = this._handleFirstGesture.bind(this);
  }

  init({ muted = false, musicVolume = 16, effectsVolume = 42 } = {}) {
    this.muted = Boolean(muted);
    this.setVolumes(musicVolume, effectsVolume);
    this._unlockBar = document.getElementById('audio-unlock-bar');

    window.addEventListener('pointerdown', this._boundUnlock, { passive: true });
    window.addEventListener('keydown', this._boundUnlock, { passive: true });
    // iOS may require the completed touch/click gesture to resume Web Audio.
    window.addEventListener('pointerup', this._boundUnlock, { passive: true, capture: true });
    window.addEventListener('click', this._boundUnlock, { passive: true, capture: true });
    window.addEventListener('touchend', this._boundUnlock, { passive: true, capture: true });
    if (this._unlockBar) {
      this._unlockBar.addEventListener('click', this._boundUnlock);
    }

    this._ensureContext();
    this._updateUnlockBanner();
    document.addEventListener('visibilitychange',this._boundAudioVisible);window.addEventListener('pageshow',this._boundAudioVisible);
    if(!this._themeWatch)this._themeWatch=setInterval(()=>{if(document.hidden||this.muted||!this.currentTrack)return;this._updateUnlockBanner();if(this.ctx?.state==='running'&&!this._fadeTimer){if(this._usesTheme())this._syncTheme();else if(!this._timerId)this._startSequencer()}},1600);
  }

  _ensureContext() {
    if (this.ctx) return true;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.bgmGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this._themeGain = this.ctx.createGain();
      this._themeGain.connect(this.masterGain);
      this._themeGain.gain.value = this.musicVolume / 100;
      this.bgmGain.gain.value = Math.min(1, .22 * this.musicVolume / 16);
      this.sfxGain.gain.value = this.effectsVolume / 100;
      this.masterGain.gain.value = this.muted ? 0 : 1;

      this._trackBus = this.ctx.createGain();
      this._trackBus.gain.value = 1;
      this.bgmGain.connect(this._trackBus);
      this._trackBus.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.unlocked = this.ctx.state === 'running';
      this.ctx.onstatechange=()=>{this._updateUnlockBanner();if(this.ctx?.state==='running'&&!this.muted&&this.currentTrack&&!this._fadeTimer){if(this._usesTheme())this._syncTheme();else if(!this._timerId)this._startSequencer()}};
      return true;
    } catch (_) {
      return false;
    }
  }

  themePlaybackInfo() {const d=this._themeBuffer?.duration;if(this.currentTrack!=='lobby'||!this._themeSong||!d||!this._themeSource||this.muted||!this.ctx)return null;return {song:this._themeSong,seconds:Math.max(0,Math.min(d,this.ctx.currentTime-(this._themeStartedAt??this.ctx.currentTime))),duration:d};}
  themePlaybackPosition() {const t=this.themePlaybackInfo();return t?.song==='after-shift-theme'?t.seconds:null;}

  _usesTheme() { return !this._themeFailed && this.currentTrack === 'lobby'; }

  setVolumes(music, effects) {
    const clamp = (v, fallback) => Number.isFinite(Number(v)) ? Math.max(0, Math.min(100, Number(v))) : fallback;
    this.musicVolume = clamp(music, 16);
    this.effectsVolume = clamp(effects, 42);
    if (this.ctx && this._themeGain) {
      const t = this.ctx.currentTime;
      this._themeGain.gain.setTargetAtTime(this.musicVolume / 100, t, .025);
      this.bgmGain.gain.setTargetAtTime(Math.min(1, .22 * this.musicVolume / 16), t, .025);
      this.sfxGain.gain.setTargetAtTime(this.effectsVolume / 100, t, .025);
    }
  }

  _stopTheme() {
    if (this._themeSource) {
      try { this._themeSource.onended=null;this._themeSource.stop(); this._themeSource.disconnect(); } catch (_) {}
      this._themeSource = null;
    }
    if (this._themeFade) { try { this._themeFade.disconnect(); } catch (_) {} this._themeFade = null; }
  }

  _loadThemeSong(name) {
    if(this._themeBuffers.has(name))return Promise.resolve(this._themeBuffers.get(name));
    if(this._themeLoads.has(name))return this._themeLoads.get(name);
    const job=fetch(new URL('../assets/'+name+'.mp3?v=075detail1',import.meta.url))
      .then(r=>{if(!r.ok)throw Error('Theme unavailable');return r.arrayBuffer()})
      .then(bytes=>new Promise((resolve,reject)=>this.ctx.decodeAudioData(bytes,resolve,reject)))
      .then(buffer=>{this._themeBuffers.clear();this._themeBuffers.set(name,buffer);return buffer})
      .catch(err=>{this._themeErrors.add(name);throw err})
      .finally(()=>this._themeLoads.delete(name));
    this._themeLoads.set(name,job);return job;
  }
  _syncTheme() {
    if(this._fadeTimer)return;
    if(!this._usesTheme()||this.muted){this._stopTheme();return}
    if(!this._ensureContext()||this.ctx.state!=='running')return;
    if(this._themeSource){
      // iOS implementations may occasionally fail to report the ended event.
      if(this.ctx.currentTime-this._themeStartedAt>(this._themeBuffer?.duration||Infinity)+.6){this._lastThemeSong=this._themeSong;this._stopTheme();this._themeSong=null;this._themeBuffer=null}
      else return;
    }
    const available=['shift-theme','after-shift-theme','happy-clockout-theme','euv-miracle-theme'].filter(n=>!this._themeErrors.has(n));
    if(!available.length){this._themeFailed=true;this._startSequencer();return}
    if(!available.includes(this._themeSong)){const candidates=available.length>1?available.filter(n=>n!==this._lastThemeSong):available;this._themeSong=candidates[Math.floor(Math.random()*candidates.length)]??available[0]}
    const name=this._themeSong;
    this._themeBuffer=this._themeBuffers.get(name)||null;
    if(!this._themeBuffer){
      if(!this._themeLoading){this._themeLoading=true;
        this._loadThemeSong(name).catch(()=>{}).finally(()=>{this._themeLoading=false;if(this.currentTrack==='lobby'&&!this.muted)this._syncTheme()});
      }return
    }
    const source=this.ctx.createBufferSource();source.buffer=this._themeBuffer;source.loop=false;
    // Measured integrated loudness: -27.9 / -17.9 / -11.3 LUFS. Normalize in playback,
    // leaving the actual supplied audio bytes untouched and the user's volume in control.
    const level={'shift-theme':3.12,'after-shift-theme':.99,'happy-clockout-theme':.462,'euv-miracle-theme':.451}[name]||1;
    const fade=this.ctx.createGain();fade.gain.setValueAtTime(0,this.ctx.currentTime);fade.gain.linearRampToValueAtTime(level,this.ctx.currentTime+.40);
    const duration=this._themeBuffer.duration;const now=this.ctx.currentTime;
    if(duration>1.4){fade.gain.setValueAtTime(level,now+duration-.45);fade.gain.linearRampToValueAtTime(0,now+duration)}
    source.connect(fade);fade.connect(this._themeGain);this._themeFade=fade;this._themeStartedAt=now;this._themeSource=source;
    source.onended=()=>{
      if(this._themeSource!==source)return;
      const age=this.ctx.currentTime-this._themeStartedAt;this._themeSource=null;
      try{source.disconnect();fade.disconnect()}catch{}if(this._themeFade===fade)this._themeFade=null;
      if(this.muted||this.currentTrack!=='lobby'||this._fadeTimer)return;
      if(age<duration-1.2){this._themeEarlyEnds=age<3?this._themeEarlyEnds+1:0;if(this._themeEarlyEnds>=2){this._themeErrors.add(name);this._themeSong=null;this._themeEarlyEnds=0}}
      else{this._lastThemeSong=name;this._themeSong=null;this._themeEarlyEnds=0}
      this._themeBuffer=null;this._syncTheme();
    };
    try{source.start()}catch(e){this._stopTheme();this._themeErrors.add(name);this._themeSong=null;this._themeBuffer=null;this._syncTheme();return}
    if(this._timerId){clearInterval(this._timerId);this._timerId=null}
    // Keep only the current decoded recording; a new random selection is loaded on demand.
    // Three long stereo AudioBuffers may otherwise allocate over 150 MB on mobile.
  }

  _handleFirstGesture() {
    if (!this.muted) this._syncTheme();
    if (!this._ensureContext()) return;
    if (this.ctx.state !== 'running') {
      this.ctx.resume().then(() => {
        this.unlocked = this.ctx.state === 'running';
        this._updateUnlockBanner();
        if (this._usesTheme()) this._syncTheme();
        else if (this.currentTrack && !this._timerId && !this._fadeTimer) this._startSequencer();
      }).catch(() => {});
    } else {
      this.unlocked = true;
      this._updateUnlockBanner();
    }
  }

  _updateUnlockBanner() {
    if (!this._unlockBar) return;
    const blocked = !this.muted && (!this.ctx || this.ctx.state !== 'running');
    this._unlockBar.classList.toggle('hidden', !blocked);
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.03);
    }
    this._syncTheme();
    this._updateUnlockBanner();
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  playTrack(trackName) {
    if (!TRACKS[trackName]) return;
    if (this.currentTrack === trackName && (this._timerId || this._usesTheme() || this._fadeTimer)) { if (!this._fadeTimer) this._syncTheme(); return; }
    const id = ++this._transitionId;
    clearTimeout(this._fadeTimer);
    this._fadeTimer = null;
    const previous = this.currentTrack;
    this.currentTrack = trackName;
    if(trackName==='lobby'&&previous!=='lobby'){this._themeSong=null;this._themeBuffer=null;this._themeEarlyEnds=0;}
    this._stepIndex = 0;
    this.tempoScale = 1.0;
    this._ensureContext();
    this._updateUnlockBanner();
    if (this._timerId) { clearInterval(this._timerId); this._timerId = null; }
    const fadeOut = gain => {
      if (!gain || !this.ctx) return;
      const t = this.ctx.currentTime;
      gain.cancelScheduledValues(t);
      gain.setValueAtTime(gain.value, t);
      gain.linearRampToValueAtTime(0, t + .4);
    };
    const begin = () => {
      if (id !== this._transitionId) return;
      this._fadeTimer = null;
      this._stopTheme();
      if (this._trackBus && this.ctx) {
        const t = this.ctx.currentTime;
        this._trackBus.gain.cancelScheduledValues(t);
        this._trackBus.gain.setValueAtTime(0, t);
        this._trackBus.gain.linearRampToValueAtTime(1, t + .4);
      }
      this._startSequencer();
    };
    if (previous && this.ctx && this.ctx.state === 'running') {
      fadeOut(this._trackBus && this._trackBus.gain);
      fadeOut(this._themeFade && this._themeFade.gain);
      this._fadeTimer = setTimeout(begin, 400);
    } else begin();
  }

  setGameTempo(scale = 1.0) {
    const clamped = Math.max(0.85, Math.min(1.45, scale));
    if (Math.abs(clamped - this.tempoScale) < 0.04) return;
    this.tempoScale = clamped;
    if (this.currentTrack === 'game' && this._timerId) {
      this._startSequencer();
    }
  }

  stopTrack() {
    this._stopTheme();
    if (this._timerId) {
      clearInterval(this._timerId);
      this._timerId = null;
    }
  }

  _startSequencer() {
    this.stopTrack();
    if (this._usesTheme()) { this._syncTheme(); return; }
    const track = TRACKS[this.currentTrack];
    if (!track) return;
    const bpm = track.bpm * (this.currentTrack === 'game' ? this.tempoScale : 1.0);
    const stepMs = Math.max(95, Math.round((60 / bpm / 2) * 1000)); // 八分音符步進

    this._timerId = setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') {
        this._updateUnlockBanner();
        return;
      }
      this._playTrackStep(track, this._stepIndex);
      this._stepIndex = (this._stepIndex + 1) % 16;
    }, stepMs);
  }

  _playTrackStep(track, idx) {
    const now = this.ctx.currentTime;
    const stepDur = 60 / (track.bpm * (this.currentTrack === 'game' ? this.tempoScale : 1.0)) / 2;

    // Bass
    const bNote = track.bass[idx];
    if (bNote && NOTE_FREQ[bNote]) {
      this._tone(NOTE_FREQ[bNote], now, stepDur * 0.9, 'triangle', 0.28, this.bgmGain);
    }

    // Chords
    const chord = track.chords[idx];
    if (chord) {
      const vol = this.currentTrack === 'dream' ? 0.1 : 0.12;
      chord.forEach(n => {
        if (NOTE_FREQ[n]) {
          this._tone(NOTE_FREQ[n], now, stepDur * (this.currentTrack === 'dream' ? 2.4 : 1.4), 'sine', vol, this.bgmGain);
        }
      });
    }

    // Lead
    const lNote = track.lead[idx];
    if (lNote && NOTE_FREQ[lNote]) {
      const leadVol = this.currentTrack === 'game' ? 0.11 : 0.14;
      this._tone(NOTE_FREQ[lNote], now, stepDur * 0.85, track.wave, leadVol, this.bgmGain);
    }

    // Percussion
    if (this.currentTrack === 'lobby' && idx % 2 === 1) {
      this._noiseBurst(now, 0.03, 5200, 0.06, this.bgmGain);
    } else if (this.currentTrack === 'game') {
      if (idx % 4 === 0) this._kick(now, 0.22, this.bgmGain);
      if (idx % 4 === 2) this._noiseBurst(now, 0.06, 2600, 0.12, this.bgmGain);
    }
  }

  _tone(freq, startTime, duration, type, peakGain, dest) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + Math.max(0.04, duration));

    osc.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  _kick(startTime, peakGain, dest) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, startTime);
    osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.09);

    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.11);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(startTime);
    osc.stop(startTime + 0.12);
  }

  _noiseBurst(startTime, duration, filterFreq, peakGain, dest) {
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = filterFreq;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(startTime);
    src.stop(startTime + duration + 0.01);
  }

  /* ==================== 互動音效與角色聲線 ==================== */
  playSfx(name) {
    if (this.muted || !this._ensureContext() || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    switch (name) {
      case 'click':
        this._tone(620, now, 0.05, 'triangle', 0.25, this.sfxGain);
        break;
      case 'success':
        this._tone(523.25, now, 0.09, 'triangle', 0.3, this.sfxGain);
        this._tone(659.25, now + 0.07, 0.1, 'triangle', 0.3, this.sfxGain);
        this._tone(783.99, now + 0.14, 0.18, 'triangle', 0.32, this.sfxGain);
        break;
      case 'fail':
        this._tone(240, now, 0.14, 'sawtooth', 0.28, this.sfxGain);
        this._tone(165, now + 0.12, 0.25, 'sawtooth', 0.3, this.sfxGain);
        break;
      case 'phone':
        for(let i=0;i<4;i++)this._tone(i%2?1040:780,now+i*.16,.12,'triangle',.28,this.sfxGain);
        break;
      case 'alarm':
        this._tone(880, now, 0.09, 'square', 0.24, this.sfxGain);
        this._tone(660, now + 0.1, 0.11, 'square', 0.24, this.sfxGain);
        break;
      case 'swipe':
        this._sweep(500, 1200, now, 0.11, 'sine', 0.24);
        break;
      case 'spark':
        this._noiseBurst(now, 0.07, 3600, 0.22, this.sfxGain);
        break;
      case 'item':
        this._tone(587.33, now, 0.07, 'sine', 0.28, this.sfxGain);
        this._tone(880, now + 0.06, 0.14, 'sine', 0.3, this.sfxGain);
        break;
      case 'reboot_ok':
        this._sweep(220, 880, now, 0.24, 'triangle', 0.32);
        break;
      case 'reboot_fail':
        this._sweep(360, 95, now, 0.28, 'sawtooth', 0.28);
        break;
      case 'emo':
        for (let i = 0; i < 3; i++) {
          this._sweep(920, 520, now + i * 0.22, 0.18, 'sawtooth', 0.34);
        }
        break;
      case 'explosion':
        this._kick(now, 0.65, this.sfxGain);
        this._noiseBurst(now, 0.55, 180, 0.5, this.sfxGain);
        this._sweep(160, 32, now, 0.5, 'sawtooth', 0.4);
        break;
      case 'gacha_spin':
        for (let i = 0; i < 6; i++) {
          this._tone(360 + i * 75, now + i * 0.06, 0.05, 'triangle', 0.22, this.sfxGain);
        }
        break;
      case 'gacha_rare':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this._tone(f, now + i * 0.08, 0.22, 'triangle', 0.32, this.sfxGain);
        });
        break;
      case 'kick':
        this._kick(now, 0.42, this.sfxGain);
        this._noiseBurst(now + 0.02, 0.06, 1200, 0.22, this.sfxGain);
        break;
      case 'eat':
        this._noiseBurst(now, 0.05, 1800, 0.25, this.sfxGain);
        this._noiseBurst(now + 0.09, 0.05, 1500, 0.25, this.sfxGain);
        this._tone(660, now + 0.18, 0.12, 'triangle', 0.26, this.sfxGain);
        break;
      case 'acheng':
        this._sweep(440, 1480, now, 0.2, 'sawtooth', 0.3);
        this._tone(1046.5, now + 0.18, 0.22, 'triangle', 0.32, this.sfxGain);
        break;
      default:
        break;
    }
  }

  playVoice(voiceType = 'bark') {
    if (this.muted || !this._ensureContext() || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    switch (voiceType) {
      case 'bark':
        this._sweep(420, 620, now, 0.06, 'sawtooth', 0.24);
        this._sweep(560, 260, now + 0.06, 0.09, 'triangle', 0.26);
        break;
      case 'bark_low':
        this._sweep(220, 310, now, 0.07, 'sawtooth', 0.3);
        this._sweep(280, 130, now + 0.07, 0.12, 'sawtooth', 0.28);
        break;
      case 'bark_high':
        this._sweep(620, 880, now, 0.05, 'triangle', 0.25);
        this._sweep(820, 460, now + 0.05, 0.08, 'triangle', 0.24);
        break;
      case 'dino':
        // 劍龍低吼
        this._sweep(240, 90, now, 0.36, 'sawtooth', 0.34);
        this._noiseBurst(now + 0.04, 0.26, 700, 0.18, this.sfxGain);
        break;
      case 'rhino':
        // 犀牛鼻噴聲
        this._sweep(160, 110, now, 0.18, 'sawtooth', 0.3);
        this._noiseBurst(now, 0.16, 950, 0.28, this.sfxGain);
        break;
      case 'purr':
        this._sweep(680,940,now,.1,'sine',.18);
        this._sweep(940,510,now+.1,.21,'triangle',.14);
        break;
      case 'yawn':
        // 愛睏哈欠滑音
        this._sweep(360, 210, now, 0.42, 'sine', 0.28);
        break;
      default:
        this.playSfx('click');
    }
  }

  _sweep(fromFreq, toFreq, startTime, duration, type, peakGain) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(fromFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, toFreq), startTime + duration);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  dispose() {
    ++this._transitionId;
    clearTimeout(this._fadeTimer);
    this._fadeTimer = null;
    this.currentTrack = null;
    this.stopTrack();clearInterval(this._themeWatch);this._themeWatch=null;document.removeEventListener('visibilitychange',this._boundAudioVisible);window.removeEventListener('pageshow',this._boundAudioVisible);
    window.removeEventListener('pointerdown', this._boundUnlock);
    window.removeEventListener('keydown', this._boundUnlock);
    window.removeEventListener('pointerup', this._boundUnlock, true);
    window.removeEventListener('click', this._boundUnlock, true);
    window.removeEventListener('touchend', this._boundUnlock, true);
    if (this._unlockBar) {
      this._unlockBar.removeEventListener('click', this._boundUnlock);
    }
  }
}

export const audio = new AudioManager();