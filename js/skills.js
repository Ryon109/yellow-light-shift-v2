const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => {
  const arr = a.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};
const diffLevel = ctx => Math.max(0, (ctx.difficulty || 1) - 1);

function board(ctx, desc, html) {
  ctx.setDesc(desc);
  const b = document.createElement('div');
  b.className = 'workbench';
  b.innerHTML = html;
  ctx.stage.append(b);
  return b;
}

function drag(ctx, el, start, move, end) {
  let ptr = null;
  el.onpointerdown = e => {
    if (ptr !== null || e.button !== 0) return;
    e.preventDefault();
    ptr = e.pointerId;
    el.setPointerCapture(ptr);
    start(e);
  };
  el.onpointermove = e => { if (e.pointerId === ptr) move(e); };
  el.onpointerup = e => { if (e.pointerId === ptr) { ptr = null; end(e); } };
  el.onlostpointercapture = el.onpointercancel = e => { if (e.pointerId === ptr) { ptr = null; end(e); } };
  ctx.addCleanup(() => {
    ptr = null;
    el.onpointerdown = el.onpointermove = el.onpointerup = el.onpointercancel = el.onlostpointercapture = null;
  });
}

export const tasks = {
  ipa(ctx) {
    const d = diffLevel(ctx);
    const b = board(ctx, '按住無塵布中央的方框擠 IPA，達到 70–85% 時放開。', '<div class="cloth"><div class="dose"><i></i><b>按住擠壓</b></div></div><output>0%　目標 70–85%</output>');
    const zone = b.querySelector('.dose'), out = b.querySelector('output');
    const flow = pick([33, 38, 42, 45]) * (1 + Math.min(0.75, d * 0.22));
    let amount = 0, since, raf;
    const current = () => amount + (ctx.now() - since) / 1000 * flow;
    function update() {
      const value = current();
      zone.firstChild.style.transform = 'scale(' + Math.sqrt(Math.min(100, value) / 100) + ')';
      zone.lastChild.textContent = value >= 70 ? '放開！' : '擠壓中';
      out.textContent = Math.floor(value) + '%　目標 70–85%';
      if (value >= 86) return ctx.fail('IPA 過量', 'ipa');
      raf = requestAnimationFrame(update);
    }
    drag(ctx, zone, () => { since = ctx.now(); update(); }, () => {}, () => {
      cancelAnimationFrame(raf);
      amount = current();
      if (amount >= 86) return ctx.fail('IPA 過量', 'ipa');
      if (amount >= 70) ctx.pass();
      else zone.lastChild.textContent = '繼續擠壓';
    });
    ctx.addCleanup(() => cancelAnimationFrame(raf));
  },

  screw(ctx) {
    const d = diffLevel(ctx);
    const gain = 1 + Math.min(0.55, d * 0.16);
    const b = board(ctx, '沿圓盤順時針轉動，指針進入綠區就放開。超過 300° 會滑牙。', '<div class="dial"><div class="nut"><i></i></div></div><output>0°　目標 245°–300°</output>');
    const dial = b.firstChild;
    let prev, degrees = d >= 1.2 ? pick([0, 20, 40]) : pick([0, 30, 60, 90]);
    dial.firstChild.style.transform = 'rotate(' + degrees + 'deg)';
    b.lastChild.textContent = degrees + '°　目標 245°–300°';
    const angle = e => {
      const r = dial.getBoundingClientRect();
      const x = e.clientX - r.left - r.width / 2;
      const y = e.clientY - r.top - r.height / 2;
      return Math.hypot(x, y) < 12 ? null : Math.atan2(y, x) * 180 / Math.PI;
    };
    drag(ctx, dial, e => { prev = angle(e); }, e => {
      const a = angle(e);
      if (a !== null && prev !== null) {
        const delta = ((a - prev + 540) % 360) - 180;
        degrees = Math.max(0, degrees + delta * gain);
      }
      prev = a;
      dial.firstChild.style.transform = 'rotate(' + degrees + 'deg)';
      b.lastChild.textContent = Math.floor(degrees) + '°　' + (degrees >= 245 ? '放開！' : '目標 245°–300°');
      if (degrees > 300) ctx.fail('螺絲滑牙', 'screw');
    }, () => { if (degrees >= 245 && degrees <= 300) ctx.pass(); });
  },

  defect(ctx) {
    const d = diffLevel(ctx);
    const need = Math.min(6, 3 + Math.floor(d * 0.8));
    const pen = 0.45 + Math.min(0.45, d * 0.15);
    const shapes = ['●', '▲', '■', '✚'], target = pick(shapes), other = shapes.filter(x => x !== target);
    const b = board(ctx, '找出晶圓上所有「' + target + '」形狀的 particle。', '<div class="silicon"></div><output></output>');
    const cells = shuffle([...Array(need).fill(target), ...Array.from({ length: 21 - need }, () => pick(other))]);
    let left = need;
    const count = () => { b.lastChild.textContent = 'DEFECT　' + target + '　剩餘 ' + left + ' 個'; };
    count();
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 5; x++) {
        if ((x === 0 || x === 4) && (y === 0 || y === 4)) continue;
        const btn = document.createElement('button'), v = cells.pop();
        btn.style.gridArea = (y + 1) + '/' + (x + 1);
        btn.textContent = v;
        btn.onclick = () => {
          if (v !== target) { ctx.penalize(pen); return; }
          btn.disabled = true;
          btn.textContent = '';
          left--;
          count();
          if (!left) ctx.pass();
        };
        b.firstChild.append(btn);
      }
    }
  },

  chamber(ctx) {
    const d = diffLevel(ctx);
    const total = Math.min(16, 10 + Math.floor(d * 1.8));
    const hitR = Math.max(0.095, 0.134 - d * 0.012);
    const b = board(ctx, '按住並拖曳無塵布，擦掉 Chamber 內所有污漬。', '<div class="chamber"><em></em></div><output></output>');
    const cup = b.firstChild, offset = Math.random() * 6.28;
    let prev;
    const dirt = Array.from({ length: total }, (_, i) => {
      const a = offset + i * 2.4;
      const r = 0.35 * Math.sqrt((i + 1) / total);
      const x = 0.5 + r * Math.cos(a), y = 0.5 + r * Math.sin(a);
      const spot = document.createElement('i');
      spot.style.cssText = 'left:' + x * 100 + '%;top:' + y * 100 + '%;rotate:' + a + 'rad';
      cup.append(spot);
      return { x, y, spot };
    });
    const show = () => { b.lastChild.textContent = '清潔度　' + Math.round((1 - dirt.length / total) * 100) + '%'; };
    show();
    function wipe(e) {
      const rect = cup.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width, y = (e.clientY - rect.top) / rect.height;
      cup.firstChild.style.cssText = 'display:block;left:' + x * 100 + '%;top:' + y * 100 + '%';
      const [ax, ay] = prev || [x, y], u = x - ax, v = y - ay;
      for (let j = dirt.length - 1; j >= 0; j--) {
        const p = dirt[j], t = Math.max(0, Math.min(1, ((p.x - ax) * u + (p.y - ay) * v) / (u * u + v * v || 1)));
        if (Math.hypot(p.x - ax - t * u, p.y - ay - t * v) < hitR) {
          p.spot.remove();
          dirt.splice(j, 1);
        }
      }
      prev = [x, y];
      show();
      if (!dirt.length) ctx.pass();
    }
    drag(ctx, cup, e => { prev = null; wipe(e); }, wipe, () => { cup.firstChild.style.display = 'none'; });
  },

  mail(ctx) {
    const d = diffLevel(ctx);
    const depts = [
      ['設備部', '曝光機馬達故障，請安排設備維修人員到場。'],
      ['資訊部', '值班電腦無法登入內網，請協助重設帳號密碼。'],
      ['廠務部', '無塵室中央空調停止運轉，請檢查廠區供應系統。'],
      ['製程部', '新產品曝光參數待確認，請審核製程配方。']
    ];
    const [target, body] = pick(depts);
    const choices = d >= 1.2 ? [...depts.map(x => x[0]), '品保部', '生管部'] : depts.map(x => x[0]);
    const b = board(ctx, '讀取信件，選擇正確的收件部門後寄出。', '<div class="mailbody">主旨　值班支援申請<hr>' + body + '</div><div class="addresses"></div><button disabled>寄出信件</button>');
    let selected;
    shuffle(choices).forEach(dept => {
      const btn = document.createElement('button');
      btn.textContent = dept;
      btn.onclick = () => {
        selected = dept;
        b.querySelectorAll('.inset').forEach(n => n.classList.remove('inset'));
        btn.classList.add('inset');
        b.lastChild.disabled = false;
      };
      b.children[1].append(btn);
    });
    b.lastChild.onclick = () => selected === target ? ctx.pass() : ctx.fail('收件部門應為' + target);
  },

  lamps(ctx) {
    const d = diffLevel(ctx);
    const leds = Math.min(12, 6 + Math.floor(d * 1.3) * 2);
    const b = board(ctx, '比較三塊電路板，點選亮起紅燈（×）的那一塊。', '<div class="boards"></div>');
    const bad = pick([0, 1, 2]), lamp = Math.floor(Math.random() * leds);
    for (let i = 0; i < 3; i++) {
      const btn = document.createElement('button');
      if (leds > 6) { btn.style.gap = '8px 6px'; btn.style.padding = '10px 6px'; }
      btn.innerHTML = '<strong>PCB 0' + (i + 1) + '</strong>' + Array.from({ length: leds }, (_, j) => i === bad && j === lamp ? '<i class="fault">×</i>' : '<i></i>').join('');
      btn.onclick = () => i === bad ? ctx.pass() : ctx.fail('選到正常板卡');
      b.firstChild.append(btn);
    }
  },

  leak(ctx) {
    const d = diffLevel(ctx);
    const count = d >= 1.2 ? 8 : 6;
    const pen = 0.6 + Math.min(0.4, d * 0.15);
    const b = board(ctx, '觀察管路，點選持續冒出氣泡的漏氣接頭。', '<div class="pipes"></div>');
    b.firstChild.style.gridTemplateColumns = `repeat(${count / 2}, 1fr)`;
    const bad = Math.floor(Math.random() * count);
    const bubbleDur = (1 + Math.min(0.65, d * 0.22)).toFixed(2) + 's';
    for (let i = 0; i < count; i++) {
      const btn = document.createElement('button');
      btn.textContent = 'P' + (i + 1);
      if (count === 8) btn.style.width = '52px';
      if (i === bad) {
        btn.innerHTML += '<i></i><i></i><i></i>';
        btn.querySelectorAll('i').forEach(el => { el.style.animationDuration = bubbleDur; });
      }
      btn.onclick = () => i === bad ? ctx.pass() : ctx.penalize(pen);
      b.firstChild.append(btn);
    }
  },

  power(ctx) {
    const d = diffLevel(ctx);
    const pool = d >= 1.2
      ? ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3']
      : ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
    const ids = shuffle(pool), target = pick(ids);
    const b = board(ctx, '找到 ' + target + ' 的 Breaker，先切 OFF，再切回 ON。', '<output>' + target + '　→　OFF</output><div class="switches"></div>');
    for (const id of ids) {
      const key = document.createElement('button');
      key.innerHTML = id + '<i>ON</i>';
      key.onclick = () => {
        if (id !== target) { ctx.fail('誤切 ' + id + '，指定的是 ' + target); return; }
        if (key.classList.contains('off')) return ctx.pass();
        key.className = 'off';
        key.lastChild.textContent = 'OFF';
        b.firstChild.textContent = target + '　→　ON';
      };
      b.lastChild.append(key);
    }
  },

  hold(ctx) {
    const d = diffLevel(ctx);
    // Give every difficulty about 15% more reaction time; retain the ramp.
    const fallMs = Math.round(1.15 * Math.max(720, Math.round(1280 - d * 190)));
    const b = board(ctx, '點選跑道、拖曳或按左右鍵，接住 3 片晶圓。', '<div class="lotTrack"><i></i><b>HOLD</b></div><output></output>');
    const field = b.firstChild, wafer = field.firstChild, tray = field.lastChild;
    let lane = 1, target = pick([0, 2]), count = 0, raf;
    let due = ctx.now() + fallMs;
    const set = n => { lane = Math.max(0, Math.min(2, n)); tray.style.left = (lane + 0.5) * 100 / 3 + '%'; };
    function move(e) {
      if (!advance()) return;
      const r = field.getBoundingClientRect();
      set(Math.floor(3 * (e.clientX - r.left) / r.width));
    }
    drag(ctx, field, move, move, () => {});
    set(1);
    const key = e => {
      if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      if (advance()) set(lane + (e.key === 'ArrowLeft' ? -1 : 1));
    };
    window.addEventListener('keydown', key);
    const drop = () => { wafer.style.left = (target + 0.5) * 100 / 3 + '%'; wafer.style.top = '0'; b.lastChild.textContent = 'ISSUE LOT　' + count + ' / 3'; };
    drop();
    // Settle every elapsed drop before accepting a lane change.
    function advance() {
      const now = ctx.now();
      while (now >= due) {
        if (lane !== target) { ctx.fail('晶圓掉落，試著提早移到正下方。'); return false; }
        if (++count === 3) { ctx.pass(undefined, due); return false; }
        target = pick([0, 1, 2].filter(n => n !== target));
        due += fallMs;
        drop();
      }
      wafer.style.top = 70 * (1 - (due - now) / fallMs) + '%';
      return true;
    }
    function frame() {
      if (advance()) raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    ctx.addCleanup(() => { cancelAnimationFrame(raf); window.removeEventListener('keydown', key); });
  },

  zone(ctx) {
    const d = diffLevel(ctx);
    const blind = d >= 1.3;
    const pen = 0.35 + Math.min(0.45, d * 0.15);
    const b = board(ctx, '從 1 開始依序點柱子拉紅龍，最後再點 1 封閉暫存區。', '<div class="cordon"><strong>▣ ▣<br>物料</strong></div><output>起點　1</output>');
    const field = b.firstChild, start = pick([0, 1, 2, 3]), dir = pick([1, -1]);
    let next = 0;
    for (let i = 0; i < 4; i++) {
      const j = (start + i * dir + 4) % 4, btn = document.createElement('button');
      btn.textContent = i + 1;
      btn.className = 'post p' + j;
      btn.onclick = () => {
        if (i !== next % 4) { ctx.penalize(pen); return; }
        if (next) {
          const tape = document.createElement('i');
          tape.className = 'belt edge' + (dir === 1 ? (j + 3) % 4 : j);
          field.append(tape);
        }
        btn.classList.add('inset');
        next++;
        if (next === 5) return ctx.pass();
        b.lastChild.textContent = blind ? '依序拉紅龍並回 1 封口' : (next === 4 ? '回到 1 封口' : '下一根　' + (next + 1));
      };
      field.append(btn);
    }
  },

  brake(ctx) {
    const d = diffLevel(ctx);
    const carts = d >= 1.4 ? 4 : 3;
    const total = carts * 2;
    const minFree = Math.min(total - 1, 3 + Math.floor(d));
    const freeCount = minFree + Math.floor(Math.random() * (total - minFree + 1));
    const b = board(ctx, '踩下每個工具箱顯示 RUN 的輪檔，全部變成 STOP。', '<div class="carts"></div><output></output>');
    if (carts === 4) b.firstChild.style.gridTemplateColumns = 'repeat(2, 1fr)';
    const free = shuffle(Array.from({ length: total }, (_, i) => i)).slice(0, freeCount);
    let left = free.length;
    const show = () => { b.lastChild.textContent = '6S　未固定 ' + left + ' / ' + total; };
    show();
    for (let i = 0; i < carts; i++) {
      const cart = document.createElement('div');
      cart.innerHTML = '<strong>TOOL 0' + (i + 1) + '</strong>';
      if (carts === 4) cart.firstChild.style.paddingBottom = '20px';
      b.firstChild.append(cart);
      for (let j = 0; j < 2; j++) {
        const k = document.createElement('button');
        if (carts === 4) k.style.height = '40px';
        cart.append(k);
        const stop = () => { k.disabled = true; k.textContent = 'STOP'; };
        if (!free.includes(i * 2 + j)) stop();
        else {
          k.textContent = 'RUN';
          k.onclick = () => { stop(); left--; show(); if (!left) ctx.pass(); };
        }
      }
    }
  },

  wafer_mark(ctx) {
    const d = diffLevel(ctx);
    const tol = Math.max(10, Math.round(16 - d * 1.5));
    const targetDeg = Math.floor(Math.random() * 12) * 30;
    const offset = pick([90, 120, 150, 180, 210, 240, 270]);
    let curDeg = (targetDeg + offset) % 360;
    const b = board(ctx, '拖曳旋轉晶圓，將黃色定位 Mark 對準雷射紅線！', '<div class="markDial"><div class="markLaser"><i></i><b></b></div><div class="markWafer"><div class="markNotch"></div></div></div><output></output>');
    const dial = b.firstChild, laser = dial.querySelector('.markLaser i'), wafer = dial.querySelector('.markWafer'), out = b.lastChild;
    laser.style.transform = `translateX(-50%) rotate(${targetDeg}deg)`;
    const sync = () => {
      wafer.style.transform = `rotate(${curDeg}deg)`;
      const diff = Math.abs(((curDeg - targetDeg + 540) % 360) - 180);
      const ok = diff <= tol;
      laser.style.background = ok ? 'linear-gradient(#4ade80,#22c55e)' : 'linear-gradient(#ff3b30,#ff9500)';
      out.textContent = ok ? '對準完成！放開鎖定' : `定位 Mark 偏差 ${Math.round(diff)}°`;
      return ok;
    };
    sync();
    let prev = null;
    const angle = e => {
      const r = dial.getBoundingClientRect();
      const x = e.clientX - r.left - r.width / 2;
      const y = e.clientY - r.top - r.height / 2;
      return Math.hypot(x, y) < 10 ? null : Math.atan2(y, x) * 180 / Math.PI;
    };
    drag(ctx, dial, e => { prev = angle(e); }, e => {
      const a = angle(e);
      if (a !== null && prev !== null) {
        const delta = ((a - prev + 540) % 360) - 180;
        curDeg = (curDeg + delta + 360) % 360;
        sync();
      }
      prev = a;
    }, () => {
      if (sync()) ctx.pass('晶圓定位 Mark 對準完成');
    });
  },

  cabinet_door(ctx) {
    const sets = [
      ['CAB-A01', 'CAB-A10', 'CAB-401'],
      ['GAS-B03', 'GAS-B08', 'GAS-803'],
      ['RF-M02', 'RF-M20', 'RF-N02'],
      ['VAC-P04', 'VAC-P40', 'VAC-R04'],
      ['PWR-C06', 'PWR-C09', 'PWR-G06'],
      ['PLC-D05', 'PLC-D50', 'PLC-B05']
    ];
    const group = shuffle(pick(sets));
    const target = group[0];
    const doors = shuffle(group);
    const b = board(ctx, `開啟標籤為「${target}」的機櫃門！（開錯門要寫 Report）`, `<output>目標機櫃：${target}</output><div class="cabDoors"></div>`);
    const wrap = b.lastChild;
    doors.forEach(tag => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.innerHTML = `<span class="cabTag">${tag}</span><span class="cabHandle"></span><span class="cabVent"></span>`;
      btn.onclick = () => {
        if (tag === target) ctx.pass(`成功開啟 ${target} 機櫃門`);
        else ctx.fail('開錯門了寫report囉！', 'wrong_door');
      };
      wrap.append(btn);
    });
  },

  solder_ball(ctx) {
    const b = board(ctx, '點擊 4 塊錫塊旋轉方向，將它們拼成一顆完整的圓形錫球！', '<div class="solderGrid"></div><output></output>');
    const grid = b.firstChild, out = b.lastChild;
    const targets = [0, 90, 270, 180];
    const angles = targets.map(t => (t + pick([90, 180, 270])) % 360);
    const btns = [];
    const check = () => {
      let okCount = 0;
      angles.forEach((a, i) => {
        const aligned = (a % 360) === targets[i];
        if (aligned) okCount++;
        btns[i].classList.toggle('aligned', aligned);
        btns[i].firstChild.style.transform = `rotate(${a}deg)`;
      });
      out.textContent = `錫球塑形進度　${okCount} / 4`;
      if (okCount === 4) ctx.pass('圓形錫球塑形完成');
    };
    for (let i = 0; i < 4; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.innerHTML = '<div class="solderArc"></div>';
      btn.onclick = () => {
        angles[i] = (angles[i] + 90) % 360;
        check();
      };
      btns.push(btn);
      grid.append(btn);
    }
    check();
  }
};
