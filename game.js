// 老曹大战小吴 · 界面、动画、音效和联机
(() => {
  const G = window.Gomoku, N = G.N;
  const NAME = { 1: '老曹', 2: '小吴' };
  const other = p => (p === 1 ? 2 : 1);
  const $ = id => document.getElementById(id);

  // ---------- 状态 ----------
  let state = G.newState();
  let mode = null;          // 'local' | 'host' | 'guest'
  let me = null;            // 1 | 2（本机双人时为 null）
  let room = null;
  let connected = false;
  let hover = -1, pending = -1;
  let drop = null;          // { i, t0 } 落子动画
  let winT0 = 0;
  let askKind = null, waitingReply = false;
  let soundOn = localStorage.getItem('lcxw:sound') !== '0';

  // ---------- 卡通棋子 ----------
  function drawPiece(ctx, cx, cy, r, who, o = {}) {
    const dark = who === 1;
    ctx.save();
    ctx.translate(cx, cy);
    const s = o.scale ?? 1;
    ctx.scale(s, s);
    ctx.globalAlpha = o.alpha ?? 1;
    const body = dark ? '#6b4a3a' : '#fff8ec';
    const line = dark ? '#3e2a20' : '#d8bfa2';

    // 影子
    ctx.fillStyle = 'rgba(90,62,54,.22)';
    ctx.beginPath(); ctx.ellipse(r * .08, r * .2, r, r * .95, 0, 0, Math.PI * 2); ctx.fill();

    // 耳朵：老曹是小熊圆耳，小吴是小猫尖耳
    ctx.lineWidth = r * .08; ctx.strokeStyle = line;
    if (dark) {
      for (const sx of [-1, 1]) {
        ctx.fillStyle = body;
        ctx.beginPath(); ctx.arc(sx * r * .62, -r * .64, r * .32, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#e8a5a0';
        ctx.beginPath(); ctx.arc(sx * r * .62, -r * .64, r * .15, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      for (const sx of [-1, 1]) {
        ctx.fillStyle = body;
        ctx.beginPath();
        ctx.moveTo(sx * r * .9, -r * .2); ctx.lineTo(sx * r * .66, -r * 1.06); ctx.lineTo(sx * r * .12, -r * .8);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffb3c6';
        ctx.beginPath();
        ctx.moveTo(sx * r * .74, -r * .42); ctx.lineTo(sx * r * .64, -r * .86); ctx.lineTo(sx * r * .36, -r * .72);
        ctx.closePath(); ctx.fill();
      }
    }

    // 身体
    const g = ctx.createRadialGradient(-r * .35, -r * .4, r * .1, 0, 0, r);
    if (dark) { g.addColorStop(0, '#9a735e'); g.addColorStop(1, '#4e3428'); }
    else { g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#f0e0c8'); }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // 高光
    ctx.fillStyle = 'rgba(255,255,255,.4)';
    ctx.beginPath(); ctx.ellipse(-r * .42, -r * .5, r * .22, r * .12, -.6, 0, Math.PI * 2); ctx.fill();

    // 腮红
    ctx.fillStyle = dark ? 'rgba(255,140,150,.55)' : 'rgba(255,143,171,.55)';
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sx * r * .56, r * .24, r * .16, r * .1, 0, 0, Math.PI * 2); ctx.fill(); }

    // 小熊的嘴套
    if (dark) {
      ctx.fillStyle = '#c9a184';
      ctx.beginPath(); ctx.ellipse(0, r * .3, r * .3, r * .21, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3e2a20';
      ctx.beginPath(); ctx.ellipse(0, r * .2, r * .1, r * .07, 0, 0, Math.PI * 2); ctx.fill();
    }

    // 眼睛
    const eye = dark ? '#fffaf0' : '#5a3e36';
    const mood = o.mood || 'normal';
    ctx.strokeStyle = eye; ctx.fillStyle = eye; ctx.lineCap = 'round'; ctx.lineWidth = r * .11;
    for (const sx of [-1, 1]) {
      const ex = sx * r * .34, ey = -r * .06;
      if (mood === 'happy') {
        ctx.beginPath(); ctx.arc(ex, ey + r * .06, r * .13, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      } else if (mood === 'sad') {
        ctx.beginPath(); ctx.moveTo(ex - r * .12, ey - sx * r * .05); ctx.lineTo(ex + r * .12, ey + sx * r * .05); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(ex, ey, r * .12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = dark ? '#4e3428' : '#fff';
        ctx.beginPath(); ctx.arc(ex + r * .04, ey - r * .04, r * .045, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = eye;
      }
    }

    // 嘴
    ctx.strokeStyle = dark ? '#3e2a20' : '#5a3e36'; ctx.lineWidth = r * .07;
    const my = dark ? r * .34 : r * .26;
    ctx.beginPath();
    if (mood === 'sad') {
      ctx.arc(0, my + r * .14, r * .11, Math.PI * 1.2, Math.PI * 1.8);
    } else {
      ctx.arc(-r * .07, my - r * .02, r * .07, 0, Math.PI);
      ctx.arc(r * .07, my - r * .02, r * .07, 0, Math.PI);
    }
    ctx.stroke();
    if (mood === 'sad') {
      ctx.fillStyle = '#7cc8ff';
      ctx.beginPath(); ctx.ellipse(r * .36, r * .12, r * .06, r * .1, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function paintAvatar(cv, who, mood = 'normal') {
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    drawPiece(ctx, cv.width / 2, cv.height * .56, cv.width * .34, who, { mood });
  }
  document.querySelectorAll('canvas.avatar[data-who]').forEach(cv => paintAvatar(cv, +cv.dataset.who));

  // ---------- 棋盘 ----------
  const board = $('board'), fx = $('fx'), wrap = $('boardWrap');
  const bctx = board.getContext('2d'), fctx = fx.getContext('2d');
  let size = 0, cell = 0, pad = 0, dpr = 1;

  function layout() {
    size = wrap.clientWidth;
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    for (const c of [board, fx]) { c.width = size * dpr; c.height = size * dpr; }
    cell = size / (N - 1 + 1.7);
    pad = cell * .85;
    draw();
  }
  const pos = i => [pad + (i % N) * cell, pad + ((i / N) | 0) * cell];

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function draw(now = performance.now()) {
    const ctx = bctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    // 木纹底板
    ctx.fillStyle = 'rgba(160,110,80,.25)';
    roundRect(ctx, 2, 8, size - 4, size - 10, 26); ctx.fill();
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, '#ffe2b0'); g.addColorStop(1, '#f6c98c');
    ctx.fillStyle = g;
    roundRect(ctx, 2, 2, size - 4, size - 10, 24); ctx.fill();

    // 网格
    ctx.strokeStyle = 'rgba(140,90,60,.55)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let k = 0; k < N; k++) {
      const p = pad + k * cell;
      ctx.moveTo(pad, p); ctx.lineTo(pad + (N - 1) * cell, p);
      ctx.moveTo(p, pad); ctx.lineTo(p, pad + (N - 1) * cell);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(140,90,60,.75)';
    for (const [x, y] of [[3, 3], [11, 3], [7, 7], [3, 11], [11, 11]]) {
      ctx.beginPath(); ctx.arc(pad + x * cell, pad + y * cell, cell * .11, 0, Math.PI * 2); ctx.fill();
    }

    const r = cell * .42;
    const winSet = new Set(state.winLine || []);
    const last = state.moves[state.moves.length - 1];
    let animating = false;

    for (let i = 0; i < N * N; i++) {
      const p = state.board[i];
      if (!p) continue;
      const [x, y] = pos(i);
      let scale = 1, dy = 0, mood = 'normal';
      if (drop && drop.i === i) {
        const t = Math.min(1, (now - drop.t0) / 380);
        scale = t < 1 ? elastic(t) : 1;
        if (t < 1) animating = true;
      }
      if (state.winner && state.winner !== 3) {
        if (winSet.has(i)) {
          mood = 'happy';
          const k = state.winLine.indexOf(i);
          dy = -Math.abs(Math.sin((now - winT0) / 180 + k * .6)) * cell * .18;
          if (now - winT0 < 6000) animating = true;
        } else if (p !== state.winner) mood = 'sad';
      }
      drawPiece(ctx, x, y + dy, r, p, { scale, mood });
    }

    // 最后一手：粉色小圈
    if (last !== undefined && !state.winner) {
      const [x, y] = pos(last);
      ctx.strokeStyle = '#ff6f96'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, y, r * 1.18, 0, Math.PI * 2); ctx.stroke();
    }

    // 预览棋子
    const ghost = pending >= 0 ? pending : hover;
    if (ghost >= 0 && !state.board[ghost] && canPlay()) {
      const [x, y] = pos(ghost);
      const who = G.turnOf(state);
      if (pending >= 0) {
        const pulse = 1 + Math.sin(now / 160) * .06;
        drawPiece(ctx, x, y, r, who, { alpha: .7, scale: pulse });
        animating = true;
      } else drawPiece(ctx, x, y, r, who, { alpha: .45 });
    }

    if (animating || confetti.length) requestFrame();
    drawConfetti(now);
  }
  const elastic = t => 1 - Math.pow(2, -10 * t) * Math.cos(t * 10.5) * (1 - t * .2);

  let raf = 0;
  function requestFrame() { if (!raf) raf = requestAnimationFrame(t => { raf = 0; draw(t); }); }

  // ---------- 彩带 ----------
  let confetti = [];
  function boom() {
    const colors = ['#ff8fab', '#ffd166', '#7fd8be', '#8ecae6', '#cdb4db', '#ff6f96'];
    confetti = Array.from({ length: 130 }, () => ({
      x: size / 2, y: size * .45,
      vx: (Math.random() - .5) * size * .03, vy: -Math.random() * size * .03 - size * .006,
      s: 5 + Math.random() * 6, c: colors[(Math.random() * colors.length) | 0],
      rot: Math.random() * 6, vr: (Math.random() - .5) * .4, heart: Math.random() < .3,
    }));
    requestFrame();
  }
  function drawConfetti() {
    fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fctx.clearRect(0, 0, size, size);
    if (!confetti.length) return;
    for (const p of confetti) {
      p.vy += size * .0009; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.vx *= .99;
      fctx.save(); fctx.translate(p.x, p.y); fctx.rotate(p.rot); fctx.fillStyle = p.c;
      if (p.heart) { fctx.font = `${p.s * 2}px sans-serif`; fctx.fillText('♥', -p.s / 2, p.s / 2); }
      else fctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      fctx.restore();
    }
    confetti = confetti.filter(p => p.y < size + 40);
  }

  // ---------- 声音 ----------
  let actx = null;
  function tone(freq, t, dur, type = 'sine', vol = .25, slide = 0) {
    if (!soundOn) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), v = actx.createGain();
      const t0 = actx.currentTime + t;
      o.type = type; o.frequency.setValueAtTime(freq, t0);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
      v.gain.setValueAtTime(vol, t0); v.gain.exponentialRampToValueAtTime(.001, t0 + dur);
      o.connect(v).connect(actx.destination); o.start(t0); o.stop(t0 + dur);
    } catch (e) { /* 没有声音也能玩 */ }
  }
  const sndPlace = who => tone(who === 1 ? 520 : 760, 0, .12, 'triangle', .3, who === 1 ? 300 : 480);
  const sndWin = () => [523, 659, 784, 1047].forEach((f, k) => tone(f, k * .12, .3, 'triangle', .25));
  const sndLose = () => [392, 330, 262].forEach((f, k) => tone(f, k * .18, .35, 'sine', .22));
  const sndPop = () => tone(880, 0, .08, 'sine', .15, 1200);

  // ---------- 下棋 ----------
  function canPlay() {
    if (state.winner) return false;
    if (mode === 'local') return true;
    return connected && G.turnOf(state) === me;
  }

  function idxFrom(e) {
    const rect = board.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width * size, y = (e.clientY - rect.top) / rect.height * size;
    const gx = Math.round((x - pad) / cell), gy = Math.round((y - pad) / cell);
    if (gx < 0 || gy < 0 || gx >= N || gy >= N) return -1;
    if (Math.hypot(x - (pad + gx * cell), y - (pad + gy * cell)) > cell * .6) return -1;
    return gy * N + gx;
  }

  board.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const i = idxFrom(e);
    if (i !== hover) { hover = i; draw(); }
  });
  board.addEventListener('pointerleave', () => { hover = -1; draw(); });
  board.addEventListener('pointerup', e => {
    const i = idxFrom(e);
    if (i < 0 || state.board[i]) return;
    if (!canPlay()) { explainWhyNot(); return; }
    if (e.pointerType === 'mouse' || pending === i) { place(i); return; }
    pending = i; setHint('再点一次，确认落子 👆'); sndPop(); draw();
  });

  function explainWhyNot() {
    if (state.winner) toast('这局结束啦，点“再来一局”');
    else if (!connected) toast(mode === 'host' ? `${NAME[other(me)]} 还没进来，先点“邀请”发链接` : '还没连上，稍等一下…');
    else toast(`现在轮到 ${NAME[G.turnOf(state)]} 哦`);
  }

  function place(i) {
    const n = state.moves.length;
    if (!G.play(state, i)) return;
    if (mode !== 'local') send({ t: 'move', i, n, round: state.round });
    afterMove(i);
  }

  function afterMove(i) {
    pending = -1; hover = -1; setHint('');
    drop = { i, t0: performance.now() };
    sndPlace(state.board[i]);
    save();
    if (state.winner) onEnd();
    refresh();
  }

  function onEnd() {
    winT0 = performance.now();
    const w = state.winner;
    const iWon = mode === 'local' || w === me;
    if (w !== 3 && iWon) { boom(); sndWin(); } else sndLose();
    setTimeout(() => {
      if (!state.winner) return;
      const av = $('winAvatar');
      if (w === 3) {
        av.getContext('2d').clearRect(0, 0, av.width, av.height);
        drawPiece(av.getContext('2d'), av.width * .33, av.height * .58, av.width * .2, 1, { mood: 'happy' });
        drawPiece(av.getContext('2d'), av.width * .67, av.height * .58, av.width * .2, 2, { mood: 'happy' });
        $('winTitle').textContent = '平局！棋逢对手 🤝';
      } else {
        paintAvatar(av, w, 'happy');
        $('winTitle').textContent = `${NAME[w]} 赢啦！🎉`;
      }
      const nf = NAME[state.nextFirst];
      $('winSub').textContent = mode === 'local' || w === 3 ? `下一局 ${nf} 先手`
        : w === me ? `太强了！下一局让 ${nf} 先手` : `别灰心，下一局你先手，扳回来！`;
      show('winPanel');
    }, 1100);
  }

  function newRound() {
    state = G.newState(state);
    drop = null; pending = -1; confetti = [];
    save(); refresh();
  }

  // ---------- 按钮 ----------
  $('btnAgain').onclick = () => {
    hide('winPanel');
    if (!state.winner) return;
    newRound();
    if (mode !== 'local') send({ t: 'state', state, why: 'again' });
  };
  $('btnWinClose').onclick = () => hide('winPanel');

  $('btnUndo').onclick = () => {
    if (state.winner || !state.moves.length) return toast('现在没法悔棋');
    if (mode === 'local') { G.undoFor(state, other(G.turnOf(state))); pending = -1; save(); refresh(); return; }
    if (!connected) return toast('对方不在线');
    if (!state.moves.some(i => state.board[i] === me)) return toast('你还没下过棋呢');
    ask('undo');
  };
  $('btnReset').onclick = () => {
    if (mode === 'local') {
      if (state.moves.length && !state.winner && !confirm('确定重开这一局吗？')) return;
      hide('winPanel'); newRound(); return;
    }
    if (state.winner) { $('btnAgain').onclick(); return; }
    if (!state.moves.length) return toast('棋盘还是空的呢');
    if (!connected) return toast('对方不在线');
    ask('reset');
  };
  function ask(kind) {
    if (waitingReply) return toast('等对方回复中…');
    waitingReply = true;
    send({ t: 'req', kind });
    toast(kind === 'undo' ? '已经问对方能不能悔棋…' : '已经问对方要不要重开…');
    setTimeout(() => { waitingReply = false; }, 15000);
  }
  $('btnAskYes').onclick = () => answer(true);
  $('btnAskNo').onclick = () => answer(false);
  function answer(ok) {
    hide('askPanel');
    const kind = askKind; askKind = null;
    if (ok) {
      if (kind === 'undo') G.undoFor(state, other(me));
      if (kind === 'reset') state = G.newState(state);
      pending = -1; drop = null; save(); refresh();
    }
    send({ t: 'resp', kind, ok, state });
  }

  $('btnShare').onclick = () => openShare();
  $('btnShareClose').onclick = () => hide('sharePanel');
  $('btnCopy').onclick = async () => {
    const inp = $('shareLink');
    try { await navigator.clipboard.writeText(inp.value); }
    catch { inp.select(); document.execCommand('copy'); }
    toast('链接已复制，快发给对方吧 💌');
  };
  $('btnSound').onclick = () => {
    soundOn = !soundOn; localStorage.setItem('lcxw:sound', soundOn ? '1' : '0');
    $('btnSound').textContent = soundOn ? '🔊' : '🔇';
    if (soundOn) sndPop();
  };
  $('btnSound').textContent = soundOn ? '🔊' : '🔇';

  $('emojis').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const who = mode === 'local' ? G.turnOf(state) : me;
    flyEmoji(b.dataset.e, who);
    if (mode !== 'local') send({ t: 'emo', e: b.dataset.e });
  });
  function flyEmoji(e, who) {
    const d = document.createElement('div');
    d.className = 'emo-fly';
    d.style.left = `${(who === 1 ? 12 : 58) + Math.random() * 20}%`;
    d.textContent = e;
    const s = document.createElement('small'); s.textContent = NAME[who]; d.appendChild(s);
    $('emoLayer').appendChild(d);
    setTimeout(() => d.remove(), 2300);
    sndPop();
  }

  // ---------- 界面刷新 ----------
  function refresh() {
    const turn = G.turnOf(state);
    for (const p of [1, 2]) {
      $('score' + p).textContent = state.score[p];
      $('me' + p).classList.toggle('show', mode !== 'local' && me === p);
      const active = !state.winner && (mode === 'local' || connected) && turn === p;
      $('card' + p).classList.toggle('turn', active);
    }
    let text, dot;
    if (mode === 'local') {
      dot = 'on';
      text = state.winner ? endText() : `轮到 ${NAME[turn]} 下`;
    } else if (!connected) {
      dot = mode === 'host' && !everConnected ? 'wait' : 'off';
      text = mode === 'host'
        ? (everConnected ? `${NAME[other(me)]} 掉线了，等 TA 重新打开链接…` : `等 ${NAME[other(me)]} 加入…点“邀请”发链接`)
        : netNote || (brokersUp() ? '等房主打开页面…' : '正在连接中转服务器…');
      if (!brokersUp() && clients.length) text = '连不上中转服务器，检查一下网络…';
    } else {
      dot = 'on';
      text = state.winner ? endText() : turn === me ? '轮到你啦 ✨' : `等 ${NAME[turn]} 落子…`;
    }
    $('netdot').className = 'dot ' + dot;
    $('statusText').textContent = text;
    $('btnShare').style.display = mode === 'host' ? '' : 'none';
    draw();
  }
  const endText = () => (state.winner === 3 ? '平局！' : `${NAME[state.winner]} 赢了这局 🏆`);

  let hintTimer = 0;
  function setHint(t) { $('hint').textContent = t; clearTimeout(hintTimer); if (t) hintTimer = setTimeout(() => { $('hint').textContent = ''; }, 4000); }
  let toastTimer = 0;
  function toast(t) {
    const el = $('toast'); el.textContent = t; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }
  const show = id => $(id).classList.remove('hidden');
  const hide = id => $(id).classList.add('hidden');

  // ---------- 存档 ----------
  // 房主和来宾分开存，同一个浏览器开两个标签页测试也不会串
  const key = (m = mode) => 'lcxw:' + (m === 'guest' ? 'g:' : '') + (room || 'local');
  function save() { try { localStorage.setItem(key(), JSON.stringify({ state, me, mode })); } catch { } }
  function load(m = mode) { try { const r = JSON.parse(localStorage.getItem(key(m))); return r && G.valid(r.state) ? r : null; } catch { return null; } }

  // ---------- 联机：通过公共 MQTT 中转服务器传消息 ----------
  // 同时连两家中转（EMQX、HiveMQ），每条消息两边都发，收到重复的自动丢掉。
  // 只要任何一家两边都能连上就能玩，跨国也行。
  const BROKERS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt',
  ];
  const cid = Math.random().toString(36).slice(2, 10);
  let clients = [], topic = '', partner = null, lastSeen = 0, everConnected = false, netNote = '';
  let welcomed = false;
  const seen = new Set();

  const brokersUp = () => clients.filter(c => c.connected).length;

  function send(msg) {
    if (!clients.length) return;
    const data = JSON.stringify({ ...msg, from: cid, id: cid + '-' + Math.random().toString(36).slice(2, 10) });
    for (const c of clients) if (c.connected) c.publish(topic, data, { qos: 1 });
  }

  function startNet() {
    if (!window.mqtt) { netNote = '联机组件加载失败，请刷新页面'; refresh(); return; }
    topic = 'lcxw-gomoku/v2/' + room;
    // 测试用：?relay=0 只连 EMQX，?relay=1 只连 HiveMQ
    const only = new URLSearchParams(location.search).get('relay');
    const list = only ? BROKERS.filter((_, k) => only.includes(String(k))) : BROKERS;
    clients = list.map(url => {
      const c = mqtt.connect(url, {
        clientId: 'lcxw_' + cid + '_' + Math.random().toString(36).slice(2, 6),
        clean: true, keepalive: 30, reconnectPeriod: 3000, connectTimeout: 10000,
      });
      c.on('connect', () => { c.subscribe(topic, { qos: 1 }); greet(); refresh(); });
      c.on('close', () => refresh());
      c.on('error', e => console.warn('mqtt', url, e && e.message));
      c.on('message', (_t, buf) => {
        let m; try { m = JSON.parse(buf.toString()); } catch { return; }
        if (!m || m.from === cid || !m.id || seen.has(m.id)) return;
        seen.add(m.id); if (seen.size > 2000) seen.delete(seen.values().next().value);
        if (m.to && m.to !== cid) return;
        if (!['hello', 'welcome', 'host-up'].includes(m.t) && partner && m.from !== partner) return;
        if (m.from === partner) lastSeen = Date.now();
        onMsg(m);
      });
      return c;
    });
    setInterval(tick, 2000);
    refresh();
  }

  // 打招呼：来宾不停发 hello 直到房主回 welcome；房主上线时广播一声
  function greet() {
    if (mode === 'guest' && !welcomed) send({ t: 'hello', state: load()?.state || null });
    if (mode === 'host') send({ t: 'host-up' });
  }

  let pingN = 0;
  function tick() {
    if (++pingN % 2 === 0 && partner) send({ t: 'ping', to: partner });
    if (mode === 'guest' && !welcomed && pingN % 2 === 1) greet();
    const alive = !!partner && Date.now() - lastSeen < 15000 && brokersUp() > 0;
    if (alive !== connected) {
      connected = alive;
      if (alive) { everConnected = true; netNote = ''; }
      else {
        toast(`${NAME[other(me)] || '对方'} 好像掉线了…`);
        if (mode === 'guest') { welcomed = false; netNote = '断开了，正在重连…'; }
      }
      refresh();
    } else if (!alive) refresh();
  }

  function setPartner(from) {
    partner = from; lastSeen = Date.now();
    if (!connected) { connected = true; everConnected = true; netNote = ''; }
  }

  // 兼容原来的调用名
  const startHost = startNet, startGuest = startNet;

  function adopt(s) {
    if (!G.valid(s)) return;
    const wasOver = state.winner;
    state = s; pending = -1; drop = null;
    if (!state.winner) { confetti = []; hide('winPanel'); }
    save();
    if (state.winner && !wasOver) onEnd();
    refresh();
  }

  function onMsg(m) {
    if (!m || typeof m !== 'object') return;
    switch (m.t) {
      case 'hello': {      // 房主收到：合并进度，告诉对方 TA 是谁
        if (mode !== 'host') return;
        const fresh = m.from !== partner || !connected;
        setPartner(m.from);
        if (G.valid(m.state)) state = G.newer(state, m.state);
        save();
        send({ t: 'welcome', to: m.from, you: other(me), state });
        if (fresh) toast(`${NAME[other(me)]} 进来啦！开打 🥊`);
        hide('sharePanel'); refresh();
        break;
      }
      case 'host-up':      // 房主刚上线（比如刷新了页面）：来宾重新打招呼
        if (mode === 'guest') { welcomed = false; greet(); }
        break;
      case 'welcome':
        if (mode !== 'guest') return;
        if (welcomed && m.from === partner) return;
        setPartner(m.from); welcomed = true;
        me = m.you;
        adopt(m.state);
        toast(`连上啦！你是 ${NAME[me]} ✨`);
        break;
      case 'ping':
        break;
      case 'move': {
        const ok = m.round === state.round && m.n === state.moves.length
          && G.turnOf(state) !== me && G.play(state, m.i);
        if (ok) afterMove(m.i);
        else if (mode === 'host') send({ t: 'state', state, why: 'fix' });
        else send({ t: 'sync' });
        break;
      }
      case 'sync':
        if (mode === 'host') send({ t: 'state', state, why: 'fix' });
        break;
      case 'state':
        if (m.why === 'again' && G.valid(m.state) && m.state.round <= state.round && mode === 'host') return;
        adopt(m.state);
        break;
      case 'req':
        askKind = m.kind;
        $('askTitle').textContent = `${NAME[other(me)]} 想${m.kind === 'undo' ? '悔棋' : '重开这一局'}，同意吗？`;
        show('askPanel'); sndPop();
        break;
      case 'resp':
        waitingReply = false;
        if (m.ok) { adopt(m.state); toast(m.kind === 'undo' ? '对方同意悔棋 👌' : '对方同意重开 👌'); }
        else toast(m.kind === 'undo' ? '对方不让悔棋 😤' : '对方不想重开');
        break;
      case 'emo':
        flyEmoji(String(m.e).slice(0, 4), other(me));
        break;
    }
  }

  // ---------- 启动 ----------
  function randomRoom() {
    const cs = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    return Array.from(crypto.getRandomValues(new Uint8Array(6)), b => cs[b % cs.length]).join('');
  }
  function shareUrl() { return location.origin + location.pathname + '?room=' + room; }
  function openShare() {
    $('shareLink').value = shareUrl();
    $('roomCode').textContent = room;
    $('shareTo').textContent = NAME[other(me)];
    show('sharePanel');
  }

  document.querySelectorAll('#lobby .who').forEach(b => b.onclick = () => {
    mode = 'host'; me = +b.dataset.who; room = randomRoom();
    const relay = new URLSearchParams(location.search).get('relay');
    history.replaceState(null, '', '?room=' + room + (relay ? '&relay=' + relay : ''));
    save(); hide('lobby'); refresh(); startHost(); openShare();
  });
  $('btnLocal').onclick = () => {
    mode = 'local'; room = null; me = null;
    const r = load('local'); if (r) state = r.state;
    hide('lobby'); refresh();
  };

  const params = new URLSearchParams(location.search);
  const roomParam = (params.get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (roomParam) {
    room = roomParam;
    const h = load('host'), g = load('guest');
    hide('lobby');
    if (h && h.mode === 'host') { mode = 'host'; me = h.me; state = h.state; startHost(); }
    else { mode = 'guest'; if (g) state = g.state; startGuest(); }
  }

  window.addEventListener('resize', layout);
  new ResizeObserver(layout).observe(wrap);
  layout(); refresh();
})();
