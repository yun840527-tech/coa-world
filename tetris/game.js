/* 🐶 코아 블럭 — 아이템 블럭 퍼즐 미니게임
 * 10×20 / 7종 테트로미노 / 고스트 / 홀드 / 아이템 6종 / 라운드·방해 줄 / Web Audio
 * + 아이템 모드 ON·OFF + ⚔️ 가족 실시간 대전(battle.js)
 */
(function () {
  'use strict';

  const COLS = 10;
  const ROWS = 20;
  const LINES_PER_ROUND = 12;
  const ROUND_MS = 32000;
  const LOCK_DELAY = 470;
  const LINE_SCORE = [0, 100, 300, 500, 800];
  const GARBAGE_COLOR = '#aeb9c4';
  const DEBUG = new URLSearchParams(location.search).has('debug');

  /* ───────────────────────── 데이터 ───────────────────────── */
  const SHAPES = {
    I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]],
    O: [[1, 1], [1, 1]],
    T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]],
    S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]],
    Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]],
    J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]],
    L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]],
  };
  const TYPES = Object.keys(SHAPES);
  const COLORS = {
    I: '#8ed0e8', O: '#ffd479', T: '#c9a1e4', S: '#96dba2',
    Z: '#ff9d9d', J: '#9fb2ee', L: '#ffb878', G: GARBAGE_COLOR,
  };
  const ITEMS = {
    bomb: { icon: '💣', name: '폭탄', color: '#ff8b7a' },
    lightning: { icon: '⚡', name: '번개', color: '#ffd05e' },
    slow: { icon: '🐢', name: '슬로우', color: '#7fc8b0' },
    magnet: { icon: '🧲', name: '중력 압축', color: '#e79ad0' },
    fever: { icon: '🌟', name: '2배 피버', color: '#ffb45e' },
    broom: { icon: '🧹', name: '바닥 청소', color: '#9fc9e8' },
  };
  const ITEM_POOL = [
    ['bomb', 22], ['lightning', 18], ['slow', 16],
    ['magnet', 14], ['fever', 14], ['broom', 16],
  ];
  /* ⚔️ 대전 공격 아이템 — 아이템 대전에서 모아서 상대에게 쏩니다 */
  const ATK_ITEMS = {
    gblock: { icon: '🧱', name: '방해 줄 폭탄', rows: 2 },
    speed: { icon: '⚡', name: '스피드 업', ms: 6000 },
    ink: { icon: '🦑', name: '먹물 세례', ms: 5000 },
    flip: { icon: '🔄', name: '좌우 반전', ms: 5000 },
    shield: { icon: '🛡️', name: '방어막' },
  };

  /* ───────────────────────── DOM ───────────────────────── */
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const boardWrap = $('#board-wrap');
  const frame = $('.board-frame');
  const canvas = $('#board');
  const ctx = canvas.getContext('2d');
  const fxCanvas = $('#fx');
  const fxCtx = fxCanvas.getContext('2d');
  const holdCanvas = $('#hold-canvas');
  const nextCanvas = $('#next-canvas');
  const overlay = $('#overlay');
  const bannerEl = $('#banner');
  const flashEl = $('#flash');
  const effectsEl = $('#effects');
  const elRound = $('#round');
  const elScore = $('#score');
  const elBest = $('#best');
  const elScoreStat = elScore.closest('.stat');
  const btnSound = $('#btn-sound');
  const btnPause = $('#btn-pause');

  const SAVE_BEST = 'coa-tetris-best';
  const SAVE_MUTE = 'coa-tetris-muted';
  const SAVE_ITEMS = 'coa-tetris-items';

  /* ───────────────────────── 사운드 (효과음 + 칩튠 BGM) ───────────────────────── */
  /* 모드: on = 배경음악 + 효과음 / sfx = 효과음만 / off = 음소거 */
  const SOUND_MODES = ['on', 'sfx', 'off'];
  const SOUND_ICON = { on: '🔊', sfx: '🎵', off: '🔇' };
  const SOUND_NAME = { on: '소리 켜짐', sfx: '효과음만', off: '음소거' };
  const SOUND_KEY = 'coa-tetris-sound';

  const NOTE_BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function noteMidi(name) {
    const m = /^([A-G])(#|b)?(-?\d)$/.exec(String(name).trim());
    if (!m) return 60;
    const n = NOTE_BASE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    return n + (parseInt(m[3], 10) + 1) * 12;
  }
  function mtof(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

  /* 4마디 루프 — 마림바/칩튠 느낌의 경쾌한 아케이드 곡 (C → Am → F → G) */
  const BGM_BARS = [
    { mel: '0:E5 2:G5 4:A5 6:G5 8:E5 10:D5 12:C5 14:D5', bass: '0:C3 8:G2', pad: 'C4,E4,G4' },
    { mel: '0:E5 2:A5 4:C6 6:A5 8:G5 10:E5 12:D5 14:E5', bass: '0:A2 8:E3', pad: 'A3,C4,E4' },
    { mel: '0:F5 2:A5 4:C6 6:D6 8:C6 10:A5 12:G5 14:F5', bass: '0:F2 8:C3', pad: 'F3,A3,C4' },
    { mel: '0:G5 2:B5 4:D6 6:B5 8:G5 10:E5 12:D5 14:B4', bass: '0:G2 8:D3', pad: 'G3,B3,D4' },
  ];
  function parseSeq(str, dur) {
    return String(str || '').trim().split(/\s+/).filter(Boolean).map((tok) => {
      const [step, note] = tok.split(':');
      return { step: Number(step) || 0, midi: noteMidi(note), len: dur };
    });
  }
  const BGM_SONG = BGM_BARS.map((bar) => ({
    mel: parseSeq(bar.mel, 1.7),
    bass: parseSeq(bar.bass, 3.2),
    pad: String(bar.pad).split(',').map((n) => noteMidi(n)),
  }));

  const Sfx = {
    ctx: null,
    master: null,
    sfxBus: null,
    bgmBus: null,
    mode: 'on',

    /* BGM 스케줄러 상태 */
    bgmTimer: 0,
    bgmStep: 0,
    bgmNext: 0,
    bgmOn: false,
    bgmDucked: false,
    bgmLevel: 0.34,
    bgmDuckLevel: 0.055,
    bgmBeat: 0.117,   // 16분음표 길이(초) ≈ 128 BPM
    bgmBars: BGM_SONG.length,

    get muted() { return this.mode === 'off'; },
    isBgmPlaying() { return !!this.bgmOn; },

    init() {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.85;
        this.master.connect(this.ctx.destination);
        this.sfxBus = this.ctx.createGain();
        this.sfxBus.gain.value = 0.5;
        this.sfxBus.connect(this.master);
        this.bgmBus = this.ctx.createGain();
        this.bgmBus.gain.value = 0;
        this.bgmBus.connect(this.master);
      } catch (e) { this.ctx = null; }
    },
    resume() {
      this.init();
      if (!this.ctx) return;
      const kick = () => {
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        if (this.bgmOn) this.bgmNext = this.ctx.currentTime + 0.08;
      };
      kick();
      setTimeout(kick, 120);
    },
    setMode(m) {
      const next = SOUND_MODES.indexOf(m) >= 0 ? m : 'on';
      this.mode = next;
      try { localStorage.setItem(SOUND_KEY, next); } catch (e) { /* noop */ }
      try { localStorage.setItem(SAVE_MUTE, next === 'off' ? '1' : '0'); } catch (e) { /* noop */ }
      if (next !== 'on') this.bgmStop();
      return next;
    },
    setMuted(m) { return this.setMode(m ? 'off' : 'on'); },

    tone(freq, opt) {
      if (this.mode === 'off') return;
      this.init();
      if (!this.ctx) return;
      const o = Object.assign({ type: 'sine', dur: 0.1, gain: 0.5, to: null, delay: 0, attack: 0.006 }, opt || {});
      const t0 = this.ctx.currentTime + o.delay;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = o.type;
      osc.frequency.setValueAtTime(freq, t0);
      if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(30, o.to), t0 + o.dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(o.gain, t0 + o.attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
      osc.connect(g); g.connect(this.sfxBus);
      osc.start(t0); osc.stop(t0 + o.dur + 0.02);
    },
    noise(dur, gain, freq) {
      if (this.mode === 'off') return;
      this.init();
      if (!this.ctx) return;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource(); src.buffer = buf;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = freq || 900;
      const g = this.ctx.createGain(); g.gain.value = gain || 0.18;
      src.connect(f); f.connect(g); g.connect(this.sfxBus);
      src.start();
    },

    /* ── 효과음 ── */
    move() { this.tone(220, { type: 'square', dur: 0.028, gain: 0.06 }); },
    rotate() { this.tone(420, { type: 'triangle', dur: 0.055, gain: 0.15, to: 560 }); },
    hold() { this.tone(520, { type: 'sine', dur: 0.07, gain: 0.14 }); this.tone(700, { type: 'sine', dur: 0.09, gain: 0.11, delay: 0.05 }); },
    lock() { this.tone(170, { type: 'sine', dur: 0.09, gain: 0.3, to: 90 }); this.noise(0.05, 0.07, 900); },
    hard() {
      this.tone(300, { type: 'sawtooth', dur: 0.12, gain: 0.2, to: 70 });
      this.tone(95, { type: 'sine', dur: 0.17, gain: 0.3, to: 55 });
      this.noise(0.09, 0.12, 700);
    },
    clear(n) {
      const notes = [523, 659, 784, 1046, 1318];
      const count = Math.min(notes.length, 2 + Math.max(0, (n || 1) - 1));
      for (let i = 0; i < count; i++) this.tone(notes[i], { type: 'triangle', dur: 0.18, gain: 0.22, delay: i * 0.05 });
      this.tone(1568, { type: 'sine', dur: 0.2, gain: 0.09, delay: 0.03 });
      this.noise(0.18, 0.09, 2600);
      if ((n || 0) >= 4) {
        [1046, 1318, 1568, 2093].forEach((f, i) => this.tone(f, { type: 'triangle', dur: 0.22, gain: 0.12, delay: 0.2 + i * 0.055 }));
        this.noise(0.3, 0.07, 4200);
      }
    },
    item(kind) {
      if (kind === 'bomb') {
        this.tone(150, { type: 'sawtooth', dur: 0.34, gain: 0.26, to: 40 });
        this.tone(80, { type: 'sine', dur: 0.4, gain: 0.3, to: 38 });
        this.noise(0.36, 0.22, 500);
      } else if (kind === 'lightning') {
        [1400, 900, 1600, 700].forEach((f, i) => this.tone(f, { type: 'square', dur: 0.07, gain: 0.1, delay: i * 0.045 }));
        this.noise(0.16, 0.1, 5200);
        this.tone(220, { type: 'sawtooth', dur: 0.18, gain: 0.14, to: 80, delay: 0.08 });
      } else if (kind === 'slow') {
        [440, 392, 349, 294].forEach((f, i) => this.tone(f, { type: 'sine', dur: 0.16, gain: 0.17, delay: i * 0.06 }));
        this.tone(196, { type: 'triangle', dur: 0.3, gain: 0.08, to: 120, delay: 0.2 });
      } else if (kind === 'magnet') {
        this.tone(200, { type: 'triangle', dur: 0.3, gain: 0.14, to: 900 });
        [660, 880, 1100].forEach((f, i) => this.tone(f, { type: 'sine', dur: 0.1, gain: 0.09, delay: 0.16 + i * 0.05 }));
      } else if (kind === 'fever') {
        [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => this.tone(f, { type: 'triangle', dur: 0.14, gain: 0.17, delay: i * 0.045 }));
        this.tone(2093, { type: 'sine', dur: 0.22, gain: 0.07, delay: 0.3 });
      } else if (kind === 'broom') {
        this.noise(0.3, 0.13, 3400);
        [880, 1175, 1568].forEach((f, i) => this.tone(f, { type: 'sine', dur: 0.1, gain: 0.09, delay: i * 0.06 }));
      } else {
        [659, 880, 1046].forEach((f, i) => this.tone(f, { type: 'triangle', dur: 0.14, gain: 0.17, delay: i * 0.06 }));
      }
    },
    /* ⚔️ 대전 공격 아이템 — 발사음 */
    launch() {
      this.tone(240, { type: 'square', dur: 0.16, gain: 0.17, to: 1450 });
      this.tone(680, { type: 'triangle', dur: 0.1, gain: 0.1, to: 1600, delay: 0.02 });
      this.noise(0.16, 0.1, 3200);
    },
    /* ⚔️ 대전 공격 아이템 — 피격음 (아이템마다 다르게) */
    hitItem(kind) {
      if (kind === 'gblock') {
        this.tone(120, { type: 'sawtooth', dur: 0.3, gain: 0.26, to: 52 });
        this.tone(70, { type: 'sine', dur: 0.34, gain: 0.3, to: 40 });
        this.noise(0.28, 0.2, 420);
      } else if (kind === 'speed') {
        [520, 720, 980, 1320].forEach((f, i) => this.tone(f, { type: 'square', dur: 0.07, gain: 0.1, delay: i * 0.04 }));
        this.tone(300, { type: 'sawtooth', dur: 0.2, gain: 0.12, to: 900, delay: 0.05 });
      } else if (kind === 'ink') {
        [300, 240, 180, 140].forEach((f, i) => this.tone(f, { type: 'sine', dur: 0.14, gain: 0.16, to: f * 1.4, delay: i * 0.055 }));
        this.noise(0.24, 0.1, 600);
      } else if (kind === 'flip') {
        [660, 560, 660, 480, 660].forEach((f, i) => this.tone(f, { type: 'triangle', dur: 0.09, gain: 0.13, delay: i * 0.05 }));
      } else if (kind === 'shield') {
        [784, 1046, 1318].forEach((f, i) => this.tone(f, { type: 'sine', dur: 0.14, gain: 0.15, delay: i * 0.05 }));
      } else {
        [440, 660, 880].forEach((f, i) => this.tone(f, { type: 'triangle', dur: 0.12, gain: 0.15, delay: i * 0.05 }));
      }
    },
    round() {
      [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(f, { type: 'sine', dur: 0.2, gain: 0.17, delay: i * 0.075 }));
      this.noise(0.12, 0.05, 5000);
    },
    garbage() { this.tone(110, { type: 'sawtooth', dur: 0.24, gain: 0.19, to: 60 }); this.noise(0.22, 0.1, 380); },
    pause() { this.tone(392, { type: 'sine', dur: 0.1, gain: 0.16, to: 294 }); },
    over() {
      [440, 392, 330, 262, 196].forEach((f, i) => this.tone(f, { type: 'triangle', dur: 0.3, gain: 0.2, delay: i * 0.12 }));
      this.tone(147, { type: 'sine', dur: 0.5, gain: 0.14, delay: 0.6 });
    },

    /* ── BGM (Web Audio 신디사이저 · 외부 파일 없음) ── */
    _bgmVoice(midi, t, dur, type, gain, detune) {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(mtof(midi), t);
      if (detune) osc.detune.value = detune;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(gain, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g); g.connect(this.bgmBus);
      osc.start(t); osc.stop(t + dur + 0.02);
    },
    _bgmMarimba(midi, t, dur) {
      this._bgmVoice(midi, t, dur, 'triangle', 0.5);
      this._bgmVoice(midi + 12, t, dur * 0.42, 'sine', 0.14);
    },
    _bgmHat(t) {
      if (!this.ctx) return;
      const dur = 0.03;
      const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
      const src = this.ctx.createBufferSource(); src.buffer = buf;
      const f = this.ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6000;
      const g = this.ctx.createGain(); g.gain.value = 0.16;
      src.connect(f); f.connect(g); g.connect(this.bgmBus);
      src.start(t);
    },
    _bgmStep(step, t) {
      const bar = BGM_SONG[Math.floor(step / 16) % BGM_SONG.length];
      const s = step % 16;
      for (const n of bar.mel) if (n.step === s) this._bgmMarimba(n.midi, t, 0.26);
      for (const n of bar.bass) if (n.step === s) this._bgmVoice(n.midi, t, 0.5, 'triangle', 0.42);
      if (s === 0 || s === 8) for (const midi of bar.pad) this._bgmVoice(midi, t, this.bgmBeat * 7.2, 'sine', 0.05);
      if (s === 0 || s === 8) { this._bgmVoice(bar.bass[0] ? bar.bass[0].midi - 12 : 36, t, 0.16, 'sine', 0.32); }
      if (s === 2 || s === 6 || s === 10 || s === 14) this._bgmHat(t);
    },
    _bgmTick() {
      if (!this.ctx || !this.bgmOn) return;
      const ahead = 0.24;
      let guard = 0;
      while (this.bgmNext < this.ctx.currentTime + ahead && guard++ < 48) {
        if (this.bgmNext >= this.ctx.currentTime - 0.05) this._bgmStep(this.bgmStep, this.bgmNext);
        this.bgmNext += this.bgmBeat;
        this.bgmStep = (this.bgmStep + 1) % (this.bgmBars * 16);
      }
    },
    _bgmLevel(to, secs) {
      if (!this.ctx || !this.bgmBus) return;
      const g = this.bgmBus.gain;
      const t = this.ctx.currentTime;
      try {
        g.cancelScheduledValues(t);
        g.setValueAtTime(Math.max(0.0001, g.value), t);
        g.linearRampToValueAtTime(Math.max(0.0001, to), t + (secs || 0.2));
      } catch (e) { g.value = to; }
    },
    bgmStart() {
      if (this.mode !== 'on') return;
      this.init();
      if (!this.ctx) return;
      this.resume();
      this.bgmOn = true;
      this._bgmLevel(this.bgmDucked ? this.bgmDuckLevel : this.bgmLevel, 0.9);
      if (!this.bgmTimer) {
        this.bgmNext = this.ctx.currentTime + 0.1;
        this.bgmStep = 0;
        this.bgmTimer = setInterval(() => this._bgmTick(), 60);
      }
    },
    bgmStop() {
      this.bgmOn = false;
      if (this.bgmTimer) { clearInterval(this.bgmTimer); this.bgmTimer = 0; }
      this._bgmLevel(0.0001, 0.25);
    },
    bgmDuck(on) {
      this.bgmDucked = !!on;
      if (!this.bgmOn) return;
      this._bgmLevel(on ? this.bgmDuckLevel : this.bgmLevel, on ? 0.14 : 0.5);
    },
  };

  /* ───────────────────────── 상태 ───────────────────────── */
  const G = {
    status: 'ready',
    board: [],
    piece: null,
    hold: null,
    canHold: true,
    bag: [],
    next: [],
    score: 0,
    best: 0,
    lines: 0,
    round: 1,
    linesInRound: 0,
    time: 0,
    roundTimer: 0,
    garbageTimer: 0,
    dropTimer: 0,
    lockTimer: 0,
    lockResets: 0,
    softDropping: false,
    busy: false,
    effects: { slow: 0, fever: 0, speed: 0, ink: 0, flip: 0 },
    clearAnim: null,
    pieces: 0,
    itemsTriggered: 0,
    lastItem: null,
    itemMode: true,
    battle: null,
    pendingGarbage: 0,
    garbageDelay: 0,
    won: false,
  };

  let cellPx = 24, offX = 0, offY = 0, fw = 0, fh = 0, dpr = 1;
  let particles = [];
  let bannerTimer = 0, shakeUntil = 0;
  let running = false, lastTime = 0;

  /* ───────────────────────── 유틸 ───────────────────────── */
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rand = (n) => Math.floor(Math.random() * n);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function emptyBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }
  function resetEffects() { return { slow: 0, fever: 0, speed: 0, ink: 0, flip: 0 }; }
  function fmt(n) { return n.toLocaleString('ko-KR'); }
  function roundMult() { return 1 + (G.round - 1) * 0.08; }

  /* ───────────────────────── 보드 / 피스 ───────────────────────── */
  function rotateMatrix(m, dir) {
    const n = m.length;
    const out = Array.from({ length: n }, () => Array(n).fill(0));
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (dir > 0) out[c][n - 1 - r] = m[r][c];
        else out[n - 1 - c][r] = m[r][c];
      }
    }
    return out;
  }

  function collides(shape, px, py) {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const x = px + c, y = py + r;
        if (x < 0 || x >= COLS || y >= ROWS) return true;
        if (y >= 0 && G.board[y][x]) return true;
      }
    }
    return false;
  }

  function refillBag() {
    const bag = TYPES.slice();
    for (let i = bag.length - 1; i > 0; i--) {
      const j = rand(i + 1);
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    G.bag.push(...bag);
  }

  function pickType() {
    if (G.bag.length === 0) refillBag();
    return G.bag.shift();
  }

  function pickItem() {
    const total = ITEM_POOL.reduce((s, p) => s + p[1], 0);
    let roll = Math.random() * total;
    for (const [k, w] of ITEM_POOL) {
      roll -= w;
      if (roll <= 0) return k;
    }
    return 'bomb';
  }

  function itemChance() { return Math.min(0.36, 0.20 + (G.round - 1) * 0.015); }

  function makePiece(type) {
    const shape = SHAPES[type].map((row) => row.slice());
    // 아이템 장착
    const cells = [];
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) if (shape[r][c]) cells.push([r, c]);
    }
    const items = {};
    if (G.itemMode && cells.length && Math.random() < itemChance()) {
      const [r0, c0] = cells[rand(cells.length)];
      items[r0 + ',' + c0] = pickItem();
      if (Math.random() < 0.12 && cells.length > 1) {
        const [r1, c1] = cells[rand(cells.length)];
        items[r1 + ',' + c1] = pickItem();
      }
    }
    return { type, shape, x: 0, y: 0, items };
  }

  function spawnPiece(type) {
    const p = makePiece(type || pickType());
    const w = p.shape[0].length;
    p.x = Math.floor((COLS - w) / 2);
    // 첫 채워진 줄이 0이 되도록 위로 올림
    let top = 0;
    while (top < p.shape.length && p.shape[top].every((v) => !v)) top++;
    p.y = -top;
    G.piece = p;
    G.dropTimer = 0;
    G.lockTimer = 0;
    G.lockResets = 0;
    if (collides(p.shape, p.x, p.y)) {
      if (!collides(p.shape, p.x, p.y + 1)) p.y += 1;
      else { gameOver(); return false; }
    }
    return true;
  }

  function cellsOf(p) {
    const out = [];
    for (let r = 0; r < p.shape.length; r++) {
      for (let c = 0; c < p.shape[r].length; c++) {
        if (p.shape[r][c]) out.push({ x: p.x + c, y: p.y + r, item: p.items[r + ',' + c] || null });
      }
    }
    return out;
  }

  function refreshNext() {
    while (G.next.length < 3) G.next.push(pickType());
    drawPreview(nextCanvas, G.next.slice(0, 2), [1.6, 1]);
  }

  function spawnNext() {
    if (G.status !== 'playing') return;
    const t = G.next.shift();
    refreshNext();
    spawnPiece(t);
    G.pieces++;
    G.canHold = true;
    drawPreview(holdCanvas, G.hold ? [G.hold] : [], [1]);
  }

  /* ───────────────────────── 이동 / 회전 ───────────────────────── */
  function move(dx, dy, silent) {
    const p = G.piece;
    if (!p || G.status !== 'playing' || G.busy) return false;
    if (collides(p.shape, p.x + dx, p.y + dy)) return false;
    p.x += dx; p.y += dy;
    if (dx !== 0 || dy > 0) {
      G.dropTimer = 0;
      if (G.lockTimer > 0 && G.lockResets < 15) { G.lockTimer = 0; G.lockResets++; }
    }
    if (!silent && dx !== 0) Sfx.move();
    return true;
  }

  function rotate(dir) {
    const p = G.piece;
    if (!p || G.status !== 'playing' || G.busy) return false;
    if (p.type === 'O') { Sfx.rotate(); return true; }
    const rotated = rotateMatrix(p.shape, dir);
    const kicks = dir > 0
      ? [[0, 0], [-1, 0], [1, 0], [-2, 0], [2, 0], [0, -1], [-1, -1], [1, -1]]
      : [[0, 0], [1, 0], [-1, 0], [2, 0], [-2, 0], [0, -1], [1, -1], [-1, -1]];
    for (const [kx, ky] of kicks) {
      if (!collides(rotated, p.x + kx, p.y + ky)) {
        p.shape = rotated; p.x += kx; p.y += ky;
        if (G.lockResets < 15) { G.lockTimer = 0; G.lockResets++; }
        Sfx.rotate();
        return true;
      }
    }
    return false;
  }

  function ghostY() {
    const p = G.piece;
    if (!p) return 0;
    let y = p.y;
    while (!collides(p.shape, p.x, y + 1)) y++;
    return y;
  }

  function hardDrop() {
    const p = G.piece;
    if (!p || G.status !== 'playing' || G.busy) return;
    let steps = 0;
    while (!collides(p.shape, p.x, p.y + 1)) { p.y++; steps++; }
    if (steps > 0) addScore(steps * 2, false);
    Sfx.hard();
    lockPiece();
  }

  function doHold() {
    if (G.status !== 'playing' || G.busy || !G.canHold) return;
    const cur = G.piece ? G.piece.type : null;
    if (!cur) return;
    const swap = G.hold;
    G.hold = cur;
    G.canHold = false;
    Sfx.hold();
    drawPreview(holdCanvas, [G.hold], [1]);
    if (swap) spawnPiece(swap);
    else spawnNext();
    G.canHold = false;
  }

  /* ───────────────────────── 락 / 라인 ───────────────────────── */
  function lockPiece() {
    const p = G.piece;
    if (!p) return;
    let toppedOut = false;
    for (const cell of cellsOf(p)) {
      if (cell.y < 0) { toppedOut = true; continue; }
      if (cell.y >= ROWS || cell.x < 0 || cell.x >= COLS) continue;
      G.board[cell.y][cell.x] = { c: p.type, item: cell.item || null };
    }
    G.piece = null;
    G.canHold = true;
    G.lockTimer = 0;
    Sfx.lock();
    if (toppedOut) { gameOver(); return; }
    const rows = fullRows();
    if (rows.length) resolveClear();
    else spawnNext();
  }

  function fullRows() {
    const out = [];
    for (let r = 0; r < ROWS; r++) {
      let full = true;
      for (let c = 0; c < COLS; c++) if (!G.board[r][c]) { full = false; break; }
      if (full) out.push(r);
    }
    return out;
  }

  function removeRows(rows) {
    const set = new Set(rows);
    const kept = G.board.filter((_, r) => !set.has(r));
    const pad = Array.from({ length: ROWS - kept.length }, () => Array(COLS).fill(null));
    G.board = pad.concat(kept);
  }

  async function clearAnim(rows) {
    G.clearAnim = { rows: rows.slice(), t0: performance.now(), dur: 260 };
    Sfx.clear(rows.length);
    await sleep(265);
    G.clearAnim = null;
  }

  async function resolveClear() {
    if (G.busy) return;
    G.busy = true;
    let chain = 0;
    while (chain < 8) {
      const rows = fullRows();
      if (!rows.length) break;
      // 아이템 수집 (아이템 모드 OFF 면 수집·발동 없음)
      const items = [];
      if (G.itemMode) {
        for (const r of rows) {
          for (let c = 0; c < COLS; c++) {
            const cell = G.board[r][c];
            if (cell && cell.item) items.push({ kind: cell.item, r, c });
          }
        }
      }
      // 파티클
      for (const r of rows) for (let c = 0; c < COLS; c++) {
        if (G.board[r][c]) burstCell(c, r, COLORS[G.board[r][c].c] || '#fff', 5);
      }
      await clearAnim(rows);
      removeRows(rows);
      // 좌표 보정(지워진 줄이 아이템 아래에 있었는지)
      const adj = items.map((it) => ({ ...it, r: it.r + rows.filter((r) => r > it.r).length }));

      const gained = Math.round(LINE_SCORE[Math.min(rows.length, 4)] * roundMult() * (G.effects.fever > 0 ? 2 : 1));
      addScore(gained, false);
      G.lines += rows.length;
      G.linesInRound += rows.length;
      sendAttack(rows.length, chain);
      if (G.battle && G.itemMode) grantAttackCards(rows.length, items.length);
      if (rows.length >= 3) shake(180);
      if (G.linesInRound >= LINES_PER_ROUND) { G.linesInRound -= LINES_PER_ROUND; advanceRound(); }
      updateHUD();

      if (adj.length) {
        await sleep(150);
        for (const it of adj) activateItem(it.kind, it.r, it.c);
        await sleep(200);
      }
      chain++;
    }
    G.busy = false;
    if (G.status === 'playing') spawnNext();
  }

  /* ───────────────────────── 아이템 ───────────────────────── */
  function lowestFilledRow() {
    for (let r = ROWS - 1; r >= 0; r--) {
      if (G.board[r].some((c) => c)) return r;
    }
    return -1;
  }

  function compactBoard() {
    let moved = 0;
    for (let c = 0; c < COLS; c++) {
      const stack = [];
      for (let r = ROWS - 1; r >= 0; r--) if (G.board[r][c]) stack.push(G.board[r][c]);
      for (let r = ROWS - 1, i = 0; r >= 0; r--, i++) {
        const next = i < stack.length ? stack[i] : null;
        if (G.board[r][c] !== next) moved++;
        G.board[r][c] = next;
      }
    }
    return moved;
  }

  function activateItem(kind, r, c) {
    const def = ITEMS[kind];
    if (!def) return;
    G.lastItem = { kind, at: performance.now() };
    G.itemsTriggered++;
    Sfx.item(kind);
    showBanner(def.icon + ' ' + def.name + ' 발동!', false);
    let removed = 0;
    switch (kind) {
      case 'bomb': {
        const victims = [];
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const rr = r + dr, cc = c + dc;
            if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS) continue;
            if (G.board[rr][cc]) victims.push([rr, cc]);
          }
        }
        for (const [rr, cc] of victims) {
          burstCell(cc, rr, COLORS[G.board[rr][cc].c] || '#fff', 7);
          G.board[rr][cc] = null;
        }
        removed = victims.length;
        shake(320);
        flashScreen();
        break;
      }
      case 'lightning': {
        const row = lowestFilledRow();
        if (row >= 0) {
          for (let cc = 0; cc < COLS; cc++) if (G.board[row][cc]) burstCell(cc, row, '#fff3bf', 5);
          removeRows([row]);
          removed = 1;
          flashScreen();
        }
        break;
      }
      case 'slow': G.effects.slow = 8000; break;
      case 'fever': G.effects.fever = 10000; break;
      case 'magnet': {
        removed = compactBoard();
        for (let cc = 0; cc < COLS; cc++) {
          const rr = lowestFilledRowInCol(cc);
          if (rr >= 0) burstCell(cc, rr, '#f4c9ea', 3);
        }
        break;
      }
      case 'broom': {
        const rows = [ROWS - 1, ROWS - 2];
        const had = rows.filter((rr) => G.board[rr].some((x) => x));
        for (const rr of had) for (let cc = 0; cc < COLS; cc++) if (G.board[rr][cc]) burstCell(cc, rr, '#dff1ff', 5);
        removeRows(rows);
        removed = had.length;
        flashScreen();
        break;
      }
    }
    return removed;
  }

  function lowestFilledRowInCol(c) {
    for (let r = ROWS - 1; r >= 0; r--) if (G.board[r][c]) return r;
    return -1;
  }

  /* ───────────────────────── 대전 공격 ───────────────────────── */
  /** 한 번에 2줄 이상 지우면 상대에게 방해 줄을 보낸다 (콤보는 +1) */
  function sendAttack(rows, chain) {
    if (!G.battle || !window.CoaBattle) return;
    if (rows < 2) return;
    const n = Math.min(5, rows - 1 + (chain > 0 ? 1 : 0));
    window.CoaBattle.localAttack(n, rows);
  }

  /** ⚔️ 아이템 대전 — 지운 줄·아이템 블록으로 상대 공격 카드를 모은다 (3칸까지) */
  function grantAttackCards(rows, itemBlocks) {
    if (!G.battle || !G.itemMode) return 0;
    if (!window.CoaBattle || !window.CoaBattle.grantCard) return 0;
    let n = rows >= 4 ? 2 : rows >= 2 ? 1 : 0;
    n += itemBlocks | 0;
    let added = 0;
    for (let i = 0; i < n; i++) if (window.CoaBattle.grantCard()) added++;
    if (added > 0) showBanner('⚔️ 공격 카드 +' + added + '!', false);
    return added;
  }

  function encodeBoard() {
    return G.board.map((row) => row.map((c) => (c ? c.c : '.')).join('')).join('');
  }

  /* ───────────────────────── 라운드 / 방해 줄 ───────────────────────── */
  function gravityInterval() {
    let iv = Math.max(85, 850 * Math.pow(0.74, G.round - 1));
    if (G.effects.slow > 0) iv *= 2;
    if (G.effects.speed > 0) iv = Math.max(58, iv / 2.6);
    return iv;
  }

  function advanceRound() {
    G.round++;
    G.roundTimer = 0;
    G.garbageTimer = 0;
    G.linesInRound = 0;
    showBanner('ROUND ' + G.round, true);
    Sfx.round();
    updateHUD();
  }

  function riseGarbage() {
    if (G.status !== 'playing') return;
    if (G.board[0].some((c) => c)) { gameOver(); return; }
    G.board.shift();
    const hole = rand(COLS);
    const row = Array.from({ length: COLS }, (_, c) => (c === hole ? null : { c: 'G', item: null }));
    G.board.push(row);
    Sfx.garbage();
    shake(200);
    // 피스가 겹치면 위로 밀기
    if (G.piece) {
      let guard = 0;
      while (collides(G.piece.shape, G.piece.x, G.piece.y) && guard < 4) { G.piece.y--; guard++; }
      if (collides(G.piece.shape, G.piece.x, G.piece.y)) { gameOver(); return; }
    }
  }

  /* ───────────────────────── 점수 / HUD ───────────────────────── */
  function addScore(n, bump) {
    if (!n) return;
    G.score += Math.round(n);
    updateHUD(bump !== false);
  }

  function updateHUD(bump) {
    elRound.textContent = String(G.round);
    elScore.textContent = fmt(G.score);
    elBest.textContent = fmt(Math.max(G.best, G.score));
    if (bump && elScoreStat) {
      elScoreStat.classList.remove('bump');
      void elScoreStat.offsetWidth;
      elScoreStat.classList.add('bump');
    }
  }

  function showBanner(text, isRound) {
    bannerEl.textContent = text;
    bannerEl.classList.toggle('round', !!isRound);
    bannerEl.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => bannerEl.classList.remove('show'), isRound ? 1400 : 1150);
  }

  function shake(ms) { shakeUntil = performance.now() + ms; frame.classList.add('shake'); setTimeout(() => frame.classList.remove('shake'), ms); }
  function flashScreen() { flashEl.classList.remove('on'); void flashEl.offsetWidth; flashEl.classList.add('on'); }

  /* ───────────────────────── 파티클 ───────────────────────── */
  function burstCell(c, r, color, n) {
    const cx = offX + (c + 0.5) * cellPx;
    const cy = offY + (r + 0.5) * cellPx;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 190;
      particles.push({
        x: cx, y: cy,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        life: 0, max: 380 + Math.random() * 420,
        size: cellPx * (0.10 + Math.random() * 0.16),
        color, spin: Math.random() * 6,
      });
    }
    if (particles.length > 700) particles = particles.slice(-700);
  }

  function updateFx(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.max) { particles.splice(i, 1); continue; }
      p.vy += 520 * (dt / 1000);
      p.x += p.vx * (dt / 1000);
      p.y += p.vy * (dt / 1000);
      p.spin += dt / 220;
    }
  }

  function drawFx() {
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fxCtx.clearRect(0, 0, fw, fh);
    for (const p of particles) {
      const t = 1 - p.life / p.max;
      fxCtx.globalAlpha = Math.max(0, t);
      fxCtx.fillStyle = p.color;
      fxCtx.save();
      fxCtx.translate(p.x, p.y);
      fxCtx.rotate(p.spin);
      fxCtx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.8);
      fxCtx.restore();
    }
    fxCtx.globalAlpha = 1;
  }

  /* ───────────────────────── 그리기 ───────────────────────── */
  function roundRect(c, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + rr, y);
    c.arcTo(x + w, y, x + w, y + h, rr);
    c.arcTo(x + w, y + h, x, y + h, rr);
    c.arcTo(x, y + h, x, y, rr);
    c.arcTo(x, y, x + w, y, rr);
    c.closePath();
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
    r = clamp(r, 0, 255); g = clamp(g, 0, 255); b = clamp(b, 0, 255);
    return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
  }

  function drawBlock(c, x, y, size, color, opts) {
    const o = opts || {};
    if (size <= 0.5) return;
    const pad = size * 0.055;
    const r = size * 0.24;
    c.save();
    if (o.alpha != null) c.globalAlpha = o.alpha;
    // 그림자
    c.fillStyle = 'rgba(120,90,60,.13)';
    roundRect(c, x + pad, y + pad + size * 0.045, size - pad * 2, size - pad * 2, r);
    c.fill();
    // 본체
    const g = c.createLinearGradient(x, y, x, y + size);
    g.addColorStop(0, shade(color, 26));
    g.addColorStop(0.55, color);
    g.addColorStop(1, shade(color, -14));
    c.fillStyle = g;
    roundRect(c, x + pad, y + pad, size - pad * 2, size - pad * 2, r);
    c.fill();
    // 테두리
    c.strokeStyle = 'rgba(255,255,255,.55)';
    c.lineWidth = Math.max(1, size * 0.035);
    roundRect(c, x + pad + c.lineWidth / 2, y + pad + c.lineWidth / 2, size - pad * 2 - c.lineWidth, size - pad * 2 - c.lineWidth, r * 0.9);
    c.stroke();
    // 하이라이트
    c.fillStyle = 'rgba(255,255,255,.30)';
    roundRect(c, x + pad * 2, y + pad * 2, size - pad * 4, (size - pad * 4) * 0.3, r * 0.6);
    c.fill();
    c.restore();
  }

  function drawItemIcon(c, x, y, size, kind, alpha) {
    const def = ITEMS[kind];
    if (!def) return;
    c.save();
    if (alpha != null) c.globalAlpha = alpha;
    const cx = x + size / 2, cy = y + size / 2;
    const rad = size * 0.42;
    const glow = c.createRadialGradient(cx, cy, 0, cx, cy, rad);
    glow.addColorStop(0, def.color + 'cc');
    glow.addColorStop(1, def.color + '00');
    c.fillStyle = glow;
    c.beginPath(); c.arc(cx, cy, rad, 0, Math.PI * 2); c.fill();
    c.font = `${Math.floor(size * 0.62)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(def.icon, cx, cy + size * 0.03);
    c.restore();
  }

  /* 🦑 먹물 — 상대가 뿌린 먹물이 보드 위쪽을 가린다 (보이긴 보이게, 살짝만) */
  const INK_BLOBS = [
    [0.16, 0.07, 0.30], [0.50, 0.05, 0.34], [0.84, 0.09, 0.29],
    [0.29, 0.21, 0.26], [0.68, 0.23, 0.28], [0.47, 0.33, 0.23],
  ];
  function drawInk(now) {
    if (!(G.effects.ink > 0)) return;
    const fade = clamp(G.effects.ink / 1600, 0, 1);
    const bw = COLS * cellPx;
    const bh = ROWS * cellPx;
    ctx.save();
    ctx.globalAlpha = 0.66 * Math.max(0.3, fade);
    for (let i = 0; i < INK_BLOBS.length; i++) {
      const [bx, by, br] = INK_BLOBS[i];
      const wob = Math.sin(now / 640 + i * 1.7) * 0.012;
      const cx = offX + (bx + wob) * bw;
      const cy = offY + (by + Math.cos(now / 710 + i) * 0.012) * bh;
      const rad = br * bw;
      const g = ctx.createRadialGradient(cx, cy, rad * 0.12, cx, cy, rad);
      g.addColorStop(0, '#241c33');
      g.addColorStop(0.7, '#3a2f52');
      g.addColorStop(1, 'rgba(58,47,82,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rad * 1.12, rad * 0.82, 0.25 + wob * 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.85 * Math.max(0.35, fade);
    const sz = Math.floor(cellPx * 1.15);
    ctx.font = sz + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('🦑', offX + cellPx * 0.35, offY + cellPx * 0.3);
    ctx.restore();
  }

  function draw(now) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, fw, fh);

    // 은은한 배경
    const bg = ctx.createLinearGradient(0, 0, 0, fh);
    bg.addColorStop(0, 'rgba(255,253,246,.85)');
    bg.addColorStop(1, 'rgba(250,238,219,.85)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, fw, fh);

    // 그리드
    ctx.strokeStyle = 'rgba(180,145,108,.13)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) {
      const x = Math.round(offX + c * cellPx) + 0.5;
      ctx.moveTo(x, offY); ctx.lineTo(x, offY + ROWS * cellPx);
    }
    for (let r = 1; r < ROWS; r++) {
      const y = Math.round(offY + r * cellPx) + 0.5;
      ctx.moveTo(offX, y); ctx.lineTo(offX + COLS * cellPx, y);
    }
    ctx.stroke();

    const clearing = G.clearAnim ? new Set(G.clearAnim.rows) : null;
    const clearP = G.clearAnim ? clamp((now - G.clearAnim.t0) / G.clearAnim.dur, 0, 1) : 0;

    // 고정 블록
    for (let r = 0; r < ROWS; r++) {
      if (clearing && clearing.has(r)) continue;
      for (let c = 0; c < COLS; c++) {
        const cell = G.board[r][c];
        if (!cell) continue;
        const x = offX + c * cellPx, y = offY + r * cellPx;
        drawBlock(ctx, x, y, cellPx, COLORS[cell.c] || '#ccc');
        if (cell.item) drawItemIcon(ctx, x, y, cellPx, cell.item);
      }
    }

    // 지워지는 줄
    if (clearing) {
      for (const r of clearing) {
        for (let c = 0; c < COLS; c++) {
          const cell = G.board[r][c];
          if (!cell) continue;
          const s = cellPx * (1 - clearP * 0.9);
          const x = offX + c * cellPx + (cellPx - s) / 2;
          const y = offY + r * cellPx + (cellPx - s) / 2;
          drawBlock(ctx, x, y, s, COLORS[cell.c] || '#ccc', { alpha: 1 - clearP * 0.85 });
        }
        ctx.fillStyle = `rgba(255,255,255,${0.7 * (1 - clearP)})`;
        ctx.fillRect(offX, offY + r * cellPx, COLS * cellPx, cellPx);
        ctx.fillStyle = `rgba(255,236,190,${0.45 * (1 - clearP)})`;
        ctx.fillRect(offX, offY + r * cellPx + cellPx * 0.35, COLS * cellPx, cellPx * 0.3);
      }
    }

    const p = G.piece;
    if (p && G.status !== 'over') {
      // 고스트(착지 예상 자리) — 또렷하게: 블록 색 반투명 채우기 + 2px 고대비 테두리
      const gy = ghostY();
      const ghostColor = COLORS[p.type] || '#999';
      const gw = Math.max(2, cellPx * 0.08);
      const dark = shade(ghostColor, -120);
      const fillCol = shade(ghostColor, -6);
      for (const cell of cellsOf({ ...p, y: gy })) {
        if (cell.y < 0) continue;
        const x = offX + cell.x * cellPx, y = offY + cell.y * cellPx;
        const pad = cellPx * 0.05;
        const size = cellPx - pad * 2;
        // 1) 블록 색 반투명 채우기 (alpha .35)
        ctx.save();
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = fillCol;
        roundRect(ctx, x + pad + gw, y + pad + gw, size - gw * 2, size - gw * 2, cellPx * 0.19);
        ctx.fill();
        ctx.globalAlpha = 1;
        // 2) 밝게 빛나는 2px 실선 테두리 (고대비)
        ctx.save();
        ctx.shadowColor = 'rgba(255,255,255,.95)';
        ctx.shadowBlur = Math.max(3, cellPx * 0.28);
        ctx.lineWidth = gw;
        ctx.strokeStyle = dark;
        roundRect(ctx, x + pad + gw / 2, y + pad + gw / 2, size - gw, size - gw, cellPx * 0.21);
        ctx.stroke();
        ctx.restore();
        // 3) 흰 실선 한 겹 — 어떤 배경에서도 자리가 보이게
        ctx.lineWidth = Math.max(1, cellPx * 0.03);
        ctx.strokeStyle = 'rgba(255,255,255,.9)';
        roundRect(ctx, x + pad + gw * 1.7, y + pad + gw * 1.7, size - gw * 3.4, size - gw * 3.4, cellPx * 0.15);
        ctx.stroke();
        ctx.restore();
      }

      // 현재 피스
      for (const cell of cellsOf(p)) {
        if (cell.y < 0) continue;
        const x = offX + cell.x * cellPx, y = offY + cell.y * cellPx;
        drawBlock(ctx, x, y, cellPx, COLORS[p.type] || '#ccc');
        if (cell.item) drawItemIcon(ctx, x, y, cellPx, cell.item);
      }
    }

    drawInk(now);
    drawFx();
  }

  function drawPreview(cv, types, weights) {
    // CSS 크기 기준으로 캔버스 해상도를 맞춰 선명하게 그린다 (고해상도 화면 대응)
    const rect = cv.getBoundingClientRect();
    const W = Math.max(1, Math.round(rect.width || cv.width));
    const H = Math.max(1, Math.round(rect.height || cv.height));
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const bw = Math.round(W * dpr), bh = Math.round(H * dpr);
    if (cv.width !== bw || cv.height !== bh) { cv.width = bw; cv.height = bh; }
    const c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    if (!types.length) return;
    const wts = (weights && weights.length === types.length) ? weights : types.map(() => 1);
    const total = wts.reduce((a, b) => a + b, 0) || 1;
    const multi = types.length > 1;
    let x0 = 0;
    types.forEach((type, i) => {
      const slotW = W * (wts[i] / total);
      if (type && SHAPES[type]) {
        const shape = SHAPES[type];
        // 바운딩 박스
        let minR = 99, maxR = -1, minC = 99, maxC = -1;
        for (let r = 0; r < shape.length; r++) {
          for (let cc = 0; cc < shape[r].length; cc++) {
            if (shape[r][cc]) { minR = Math.min(minR, r); maxR = Math.max(maxR, r); minC = Math.min(minC, cc); maxC = Math.max(maxC, cc); }
          }
        }
        const w = maxC - minC + 1, h = maxR - minR + 1;
        const shrink = multi && i > 0 ? 0.64 : 1;   // 두 번째 다음 블록은 작게
        const s = Math.min(slotW * 0.9 / w, H * 0.78 / h) * shrink;
        const ox = x0 + (slotW - w * s) / 2;
        const oy = (H - h * s) / 2;
        if (multi && i > 0) c.globalAlpha = 0.7;
        for (let r = minR; r <= maxR; r++) {
          for (let cc = minC; cc <= maxC; cc++) {
            if (!shape[r][cc]) continue;
            drawBlock(c, ox + (cc - minC) * s, oy + (r - minR) * s, s, COLORS[type] || '#ccc');
          }
        }
        c.globalAlpha = 1;
      }
      x0 += slotW;
    });
  }

  /* ───────────────────────── 효과 HUD ───────────────────────── */
  const CHIP_DEFS = [
    { key: 'slow', cls: 'slow', text: '🐢 슬로우' },
    { key: 'fever', cls: 'fever', text: '🌟 2배' },
    { key: 'speed', cls: 'speed', text: '⚡ 스피드' },
    { key: 'ink', cls: 'ink', text: '🦑 먹물' },
  ];
  const chipEls = {};
  function ensureChips() {
    for (const c of CHIP_DEFS) {
      if (chipEls[c.key]) continue;
      const el = document.createElement('span');
      el.className = 'chip ' + c.cls;
      el.innerHTML = c.text + ' <b>0.0s</b>';
      effectsEl.appendChild(el);
      chipEls[c.key] = el;
    }
  }
  function updateChips() {
    ensureChips();
    for (const c of CHIP_DEFS) {
      const el = chipEls[c.key];
      const v = G.effects[c.key] || 0;
      el.style.display = v > 0 ? '' : 'none';
      if (v > 0) el.querySelector('b').textContent = (v / 1000).toFixed(1) + 's';
    }
    updateFlipBanner();
  }

  /* 🔄 좌우 반전 — 보드 위쪽에 남은 시간까지 크게 보여 준다 */
  function updateFlipBanner() {
    const fb = $('#flip-banner');
    const on = G.effects.flip > 0 && G.status === 'playing';
    if (fb) {
      fb.hidden = !on;
      if (on) fb.textContent = '🔄 좌우 반전! ' + (G.effects.flip / 1000).toFixed(1) + 's';
    }
    if (effectsEl) effectsEl.classList.toggle('shift', on);
  }

  /* ───────────────────────── 게임 흐름 ───────────────────────── */
  function resetGame() {
    G.board = emptyBoard();
    G.piece = null;
    G.hold = null;
    G.canHold = true;
    G.bag = [];
    G.next = [];
    G.score = 0;
    G.lines = 0;
    G.round = 1;
    G.linesInRound = 0;
    G.time = 0;
    G.roundTimer = 0;
    G.garbageTimer = 0;
    G.dropTimer = 0;
    G.lockTimer = 0;
    G.lockResets = 0;
    G.softDropping = false;
    G.busy = false;
    G.effects = resetEffects();
    G.clearAnim = null;
    G.pieces = 0;
    G.itemsTriggered = 0;
    G.pendingGarbage = 0;
    G.garbageDelay = 0;
    G.won = false;
    particles = [];
    drawPreview(holdCanvas, [], [1]);
    refreshNext();
    updateHUD(false);
    updateChips();
  }

  function startGame() {
    if (window.CoaMeta && !window.CoaMeta.consumePlay()) {
      window.CoaMeta.promptCharge();
      return;
    }
    Sfx.bgmStart();
    G.battle = null;
    resetGame();
    G.status = 'playing';
    hideOverlay();
    spawnNext();
    showBanner('ROUND 1', true);
    btnPause.textContent = '⏸';
    btnPause.setAttribute('aria-label', '일시정지');
    if (window.CoaMeta) window.CoaMeta.refresh();
  }

  /* ───────────────────────── ⚔️ 가족 대전 ───────────────────────── */
  /** 대전 시작 — battle.js 가 호출. 횟수는 일반 게임과 똑같이 1회 차감한다. */
  function startBattleGame(info) {
    if (window.CoaMeta && !window.CoaMeta.consumePlay()) return false;
    Sfx.bgmStart();
    G.battle = {
      members: (info && info.members) || [],
      code: (info && info.code) || '',
      isHost: !!(info && info.host),
    };
    resetGame();
    G.status = 'playing';
    hideOverlay();
    spawnNext();
    showBanner('⚔️ 대전 시작!', true);
    btnPause.textContent = '⏸';
    btnPause.setAttribute('aria-label', '일시정지');
    if (window.CoaMeta) window.CoaMeta.refresh();
    return true;
  }

  /** 상대가 보낸 방해 줄 */
  function receiveGarbage(n, fromName) {
    if (!G.battle || G.status !== 'playing') return;
    G.pendingGarbage = Math.min(20, G.pendingGarbage + Math.max(1, n | 0));
    G.garbageDelay = Math.max(G.garbageDelay, 620);
    showBanner((fromName ? fromName + ' 공격!' : '공격!') + ' 방해 줄 ⬇', false);
  }

  /* ───────────────────────── ⚔️ 아이템 공격 (받기 / 방어) ───────────────────────── */
  /** 상대가 쏜 공격 아이템을 내 화면에 적용한다 */
  function receiveItemAttack(kind) {
    const def = ATK_ITEMS[kind];
    if (!def || kind === 'shield') return false;
    if (G.status !== 'playing') return false;
    switch (kind) {
      case 'gblock': {
        const rows = def.rows || 2;
        G.pendingGarbage = Math.min(20, G.pendingGarbage + rows);
        G.garbageDelay = Math.max(G.garbageDelay, 420);
        shake(260);
        break;
      }
      case 'speed':
        G.effects.speed = def.ms;
        break;
      case 'ink':
        G.effects.ink = def.ms;
        break;
      case 'flip':
        G.effects.flip = def.ms;
        shake(200);
        break;
    }
    updateChips();
    return true;
  }

  /** 바닥에 남아 있는 방해 줄 중 가장 위 한 줄 */
  function topGarbageRow() {
    for (let r = 0; r < ROWS; r++) {
      if (G.board[r].some((c) => c && c.c === 'G')) return r;
    }
    return -1;
  }

  /** 🛡️ 방어 아이템이 지금 쓸 수 있는 것: 'debuff' | 'pending' | 'garbage' | '' */
  function shieldState() {
    if (G.status !== 'playing') return '';
    if (['speed', 'ink', 'flip'].some((k) => G.effects[k] > 0)) return 'debuff';
    if (G.pendingGarbage > 0) return 'pending';
    if (topGarbageRow() >= 0) return 'garbage';
    return '';
  }

  /** 🛡️ 방어 — 디버프 해제 → 대기 중 방해 줄 1줄 막기 → 바닥 방해 줄 1줄 지우기 */
  function useShield() {
    const what = shieldState();
    if (!what) return false;
    if (what === 'debuff') {
      for (const k of ['speed', 'ink', 'flip']) G.effects[k] = 0;
      showBanner('🛡️ 방해 효과를 지웠어요!', false);
    } else if (what === 'pending') {
      G.pendingGarbage = Math.max(0, G.pendingGarbage - 1);
      showBanner('🛡️ 방해 줄 1줄을 막았어요!', false);
    } else {
      const r = topGarbageRow();
      for (let c = 0; c < COLS; c++) if (G.board[r][c]) burstCell(c, r, '#cfd8e2', 5);
      removeRows([r]);
      if (G.piece) {
        let guard = 0;
        while (collides(G.piece.shape, G.piece.x, G.piece.y) && guard++ < 8) G.piece.y--;
      }
      showBanner('🛡️ 방해 줄 1줄을 지웠어요!', false);
      flashScreen();
    }
    Sfx.hitItem('shield');
    updateChips();
    return true;
  }

  /** 마지막까지 살아남았을 때 */
  function battleWin() {
    if (G.status === 'over' || !G.battle) return;
    G.won = true;
    gameOver();
  }

  function battleSnapshot() {
    return {
      board: encodeBoard(),
      score: G.score,
      lines: G.lines,
      round: G.round,
      status: G.status,
      over: G.status === 'over',
    };
  }

  function pauseGame() {
    if (G.status !== 'playing' || G.busy) return;
    G.status = 'paused';
    G.softDropping = false;
    Sfx.pause();
    Sfx.bgmDuck(true);
    overlay.dataset.screen = 'pause';
    overlay.classList.add('show');
    btnPause.textContent = '▶';
    btnPause.setAttribute('aria-label', '계속하기');
  }

  function resumeGame() {
    if (G.status !== 'paused') return;
    G.status = 'playing';
    Sfx.bgmDuck(false);
    Sfx.bgmStart();
    hideOverlay();
    btnPause.textContent = '⏸';
    btnPause.setAttribute('aria-label', '일시정지');
  }

  function togglePause() {
    if (G.status === 'playing') pauseGame();
    else if (G.status === 'paused') resumeGame();
    else if (G.status === 'ready' || G.status === 'over') startGame();
  }

  function gameOver() {
    if (G.status === 'over') return;
    G.status = 'over';
    G.softDropping = false;
    Sfx.bgmStop();
    Sfx.over();
    if (G.score > G.best) {
      G.best = G.score;
      try { localStorage.setItem(SAVE_BEST, String(G.best)); } catch (e) {}
    }
    updateHUD(false);
    $('#over-score').textContent = fmt(G.score);
    $('#over-round').textContent = String(G.round);
    $('#over-lines').textContent = String(G.lines);
    const titleEl = $('#over-title');
    if (titleEl) {
      titleEl.textContent = G.battle ? (G.won ? '🏆 승리!' : '대전 끝!') : '게임 끝!';
    }
    const msg = G.battle
      ? (G.won ? '가족 대전에서 이겼어요! 🏆' : '이번엔 졌지만 다음엔 이길 수 있어요 🐾')
      : (G.score >= G.best && G.score > 0 ? '최고 기록이에요! 🎉' : '수고했어요! 다시 도전해 봐요 🐾');
    $('#over-msg').textContent = msg;
    overlay.dataset.screen = 'over';
    overlay.classList.add('show');
    btnPause.textContent = '⏸';
    if (window.CoaMeta) {
      if (window.CoaMeta.recordRanking) window.CoaMeta.recordRanking(G.score, G.round);
      if (window.CoaMeta.recordGame) window.CoaMeta.recordGame(G.score, G.round);
      window.CoaMeta.refresh();
    }
    if (G.battle) {
      if (window.CoaBattle) window.CoaBattle.publishOver({ score: G.score, lines: G.lines, round: G.round });
      const rb = $('#btn-restart');
      if (rb) rb.textContent = '대전방으로 돌아가기';
      const who = $('#over-who');
      if (who && window.CoaMeta) who.innerHTML = '<b>' + window.CoaMeta.player() + '</b> 기록';
      const line = $('#battle-line');
      if (line && G.won) line.hidden = true;
    }
  }

  function hideOverlay() { overlay.classList.remove('show'); }

  /* ───────────────────────── 루프 ───────────────────────── */
  function update(dt) {
    if (G.status !== 'playing' || G.busy) return;
    G.time += dt;
    if (G.effects.slow > 0) G.effects.slow = Math.max(0, G.effects.slow - dt);
    if (G.effects.fever > 0) G.effects.fever = Math.max(0, G.effects.fever - dt);
    if (G.effects.speed > 0) G.effects.speed = Math.max(0, G.effects.speed - dt);
    if (G.effects.ink > 0) G.effects.ink = Math.max(0, G.effects.ink - dt);
    if (G.effects.flip > 0) G.effects.flip = Math.max(0, G.effects.flip - dt);

    G.roundTimer += dt;
    if (G.roundTimer >= ROUND_MS) advanceRound();

    if (G.round >= 3 && !G.battle && G.itemMode) {
      G.garbageTimer += dt;
      const iv = Math.max(7000, 15000 - (G.round - 3) * 2000);
      if (G.garbageTimer >= iv) { G.garbageTimer = 0; riseGarbage(); }
    }

    // 대전에서 받은 공격 줄 — 잠깐 예고한 뒤 한 줄씩 올라온다
    if (G.pendingGarbage > 0) {
      G.garbageDelay -= dt;
      if (G.garbageDelay <= 0) {
        G.pendingGarbage--;
        G.garbageDelay = 210;
        riseGarbage();
        if (G.status !== 'playing') return;
      }
    }

    const p = G.piece;
    if (p) {
      const interval = gravityInterval();
      const step = G.softDropping ? Math.min(interval, 46) : interval;
      G.dropTimer += dt;
      if (G.dropTimer >= step) {
        G.dropTimer = 0;
        if (!collides(p.shape, p.x, p.y + 1)) {
          p.y++;
          if (G.softDropping) addScore(1, false);
        }
      }
      if (collides(p.shape, p.x, p.y + 1)) {
        G.lockTimer += dt;
        if (G.lockTimer >= LOCK_DELAY) lockPiece();
      } else {
        G.lockTimer = 0;
      }
    }
  }

  function loop(now) {
    const dt = lastTime ? Math.min(70, now - lastTime) : 16;
    lastTime = now;
    update(dt);
    updateFx(dt);
    draw(now);
    updateChips();
    requestAnimationFrame(loop);
  }

  /* ───────────────────────── 리사이즈 ───────────────────────── */
  function resize() {
    const rect = frame.getBoundingClientRect();
    fw = Math.max(1, Math.round(rect.width));
    fh = Math.max(1, Math.round(rect.height));
    dpr = Math.min(3, window.devicePixelRatio || 1);
    cellPx = Math.min(fw / COLS, fh / ROWS);
    offX = (fw - cellPx * COLS) / 2;
    offY = (fh - cellPx * ROWS) / 2;
    for (const cv of [canvas, fxCanvas]) {
      cv.width = Math.round(fw * dpr);
      cv.height = Math.round(fh * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // HOLD / NEXT 미리보기도 화면 크기에 맞춰 다시 그린다
    drawPreview(holdCanvas, G.hold ? [G.hold] : [], [1]);
    drawPreview(nextCanvas, G.next ? G.next.slice(0, 2) : [], [1.6, 1]);
    draw(performance.now());
  }

  /* ───────────────────────── 입력 ───────────────────────── */
  function doAction(act) {
    if (G.status === 'ready') { if (act === 'pause' || act === 'hard') return; startGame(); return; }
    if (G.status === 'over') return;
    if (G.status === 'paused') { if (act === 'pause') resumeGame(); return; }
    switch (act) {
      case 'left': move(G.effects.flip > 0 ? 1 : -1, 0); break;
      case 'right': move(G.effects.flip > 0 ? -1 : 1, 0); break;
      case 'down':
        if (move(0, 1)) addScore(1, false);
        break;
      case 'rotate': rotate(1); break;
      case 'hard': hardDrop(); break;
      case 'hold': doHold(); break;
      case 'pause': pauseGame(); break;
    }
  }

  document.querySelectorAll('.pad').forEach((btn) => {
    const act = btn.dataset.act;
    let holdTimer = null, repeatTimer = null;
    const fire = () => doAction(act);
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      btn.classList.add('pressed');
      if (btn.setPointerCapture) { try { btn.setPointerCapture(e.pointerId); } catch (err) {} }
      fire();
      if (act === 'left' || act === 'right' || act === 'down') {
        holdTimer = setTimeout(() => {
          repeatTimer = setInterval(fire, act === 'down' ? 55 : 75);
        }, 170);
      }
    });
    const stop = () => {
      clearTimeout(holdTimer); clearInterval(repeatTimer);
      holdTimer = repeatTimer = null;
      btn.classList.remove('pressed');
    };
    ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture'].forEach((ev) => btn.addEventListener(ev, stop));
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  window.addEventListener('keydown', (e) => {
    const k = e.key;
    if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' ', 'Spacebar'].includes(k)) e.preventDefault();
    if (G.status === 'ready') {
      if (k === ' ' || k === 'Spacebar' || k === 'Enter') { e.preventDefault(); startGame(); return; }
    }
    if (G.status === 'over') {
      if (k === ' ' || k === 'Spacebar' || k === 'Enter' || k === 'r') { e.preventDefault(); startGame(); return; }
      return;
    }
    if (k === 'p' || k === 'P' || k === 'Escape') { e.preventDefault(); togglePause(); return; }
    if (k === 'm' || k === 'M') { toggleMute(); return; }
    if (G.status !== 'playing') return;
    switch (k) {
      case 'ArrowLeft': doAction('left'); break;
      case 'ArrowRight': doAction('right'); break;
      case 'ArrowDown': G.softDropping = true; doAction('down'); break;
      case 'ArrowUp': case 'x': case 'X': doAction('rotate'); break;
      case 'z': case 'Z': if (!G.busy) rotate(-1); break;
      case ' ': case 'Spacebar': doAction('hard'); break;
      case 'c': case 'C': case 'Shift': doAction('hold'); break;
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowDown') G.softDropping = false;
  });

  window.addEventListener('blur', () => { G.softDropping = false; });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && G.status === 'playing') pauseGame();
  });

  function paintSoundBtn() {
    const mode = Sfx.mode;
    btnSound.textContent = SOUND_ICON[mode];
    btnSound.classList.toggle('off', mode === 'off');
    btnSound.classList.toggle('sfx-only', mode === 'sfx');
    btnSound.setAttribute('aria-label', `${SOUND_NAME[mode]} · 누르면 소리 설정이 바뀝니다`);
    btnSound.title = `소리: ${SOUND_NAME[mode]} (M) · 🔊 배경음악+효과음 → 🎵 효과음만 → 🔇 음소거`;
    btnSound.dataset.sound = mode;
  }

  /** 🔊 배경음악+효과음 → 🎵 효과음만 → 🔇 음소거 → 🔊 … */
  function cycleSoundMode() {
    const i = SOUND_MODES.indexOf(Sfx.mode);
    const next = SOUND_MODES[(i + 1) % SOUND_MODES.length];
    Sfx.setMode(next);
    paintSoundBtn();
    if (next === 'on') {
      Sfx.resume();
      if (G.status === 'playing') Sfx.bgmStart();
      Sfx.tone(660, { type: 'sine', dur: 0.09, gain: 0.2 });
      Sfx.tone(880, { type: 'sine', dur: 0.12, gain: 0.16, delay: 0.07 });
    } else if (next === 'sfx') {
      Sfx.tone(520, { type: 'triangle', dur: 0.09, gain: 0.18 });
    }
    if (window.CoaMeta && window.CoaMeta.toast) {
      window.CoaMeta.toast(next === 'on' ? '🔊 배경음악 + 효과음' : next === 'sfx' ? '🎵 효과음만' : '🔇 음소거');
    }
  }

  btnSound.addEventListener('click', () => cycleSoundMode());
  btnPause.addEventListener('click', () => {
    if (G.status === 'ready' || G.status === 'over') startGame();
    else togglePause();
  });
  $('#btn-start').addEventListener('click', startGame);
  $('#btn-resume').addEventListener('click', resumeGame);
  $('#btn-restart').addEventListener('click', () => {
    if (G.battle && window.CoaBattle) { window.CoaBattle.backToRoom(); return; }
    startGame();
  });
  $('#btn-restart-pause').addEventListener('click', () => {
    if (G.battle && window.CoaBattle) { window.CoaBattle.backToRoom(); return; }
    startGame();
  });

  /* ───────────────────────── 아이템 모드 ON / OFF ───────────────────────── */
  function setItemMode(on, opts) {
    G.itemMode = !!on;
    try { localStorage.setItem(SAVE_ITEMS, G.itemMode ? '1' : '0'); } catch (e) {}
    if (!G.itemMode) {
      for (const row of G.board) for (const cell of row) if (cell) cell.item = null;
      if (G.piece) G.piece.items = {};
      G.effects = resetEffects();
      if (window.CoaBattle && window.CoaBattle.clearInv) window.CoaBattle.clearInv();
      if (window.CoaBattle && window.CoaBattle.renderDock) window.CoaBattle.renderDock();
    } else if (window.CoaBattle && window.CoaBattle.renderDock) {
      window.CoaBattle.renderDock();
    }
    document.body.classList.toggle('items-off', !G.itemMode);
    $$('[data-item-switch]').forEach((b) => {
      b.classList.toggle('on', G.itemMode);
      b.setAttribute('aria-checked', G.itemMode ? 'true' : 'false');
      const t = b.querySelector('.sw-txt');
      if (t) t.textContent = G.itemMode ? 'ON' : 'OFF';
    });
    if (!opts || !opts.silent) {
      if (window.CoaMeta && window.CoaMeta.toast) {
        window.CoaMeta.toast(G.itemMode ? '🎁 아이템 모드 ON · 줄을 지우면 아이템 발동!' : '🎮 아이템 OFF · 클래식 블럭 낙하로 플레이해요');
      }
    }
    return G.itemMode;
  }

  $$('[data-item-switch]').forEach((b) => {
    b.addEventListener('click', () => {
      setItemMode(!G.itemMode);
      Sfx.tone(G.itemMode ? 620 : 420, { type: 'sine', dur: 0.09, gain: 0.2 });
    });
  });

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 220));

  /* ───────────────────────── 디버그 API (테스트용) ───────────────────────── */
  if (DEBUG) {
    window.__coaTetris = {
      version: '1.0.0',
      state() {
        return {
          status: G.status,
          round: G.round,
          score: G.score,
          best: G.best,
          lines: G.lines,
          pieces: G.pieces,
          busy: G.busy,
          hold: G.hold,
          next: G.next.slice(),
          effects: { ...G.effects },
          itemsTriggered: G.itemsTriggered,
          itemMode: G.itemMode,
          sound: Sfx.mode,
          bgmPlaying: Sfx.isBgmPlaying(),
          battle: G.battle ? { members: G.battle.members, code: G.battle.code } : null,
          pendingGarbage: G.pendingGarbage,
          won: G.won,
          lastItem: G.lastItem ? G.lastItem.kind : null,
          piece: G.piece ? { type: G.piece.type, x: G.piece.x, y: G.piece.y, shape: JSON.stringify(G.piece.shape), items: G.piece.items } : null,
          filled: G.board.reduce((s, row) => s + row.filter(Boolean).length, 0),
        };
      },
      board() {
        return G.board.map((row) => row.map((c) => (c ? { c: c.c, item: c.item } : null)));
      },
      setBoard(rows, items) {
        G.board = emptyBoard();
        rows.forEach((line, r) => {
          for (let c = 0; c < COLS; c++) {
            const ch = line[c];
            if (!ch || ch === '.' || ch === ' ') continue;
            const type = COLORS[ch] ? ch : 'G';
            G.board[r][c] = { c: type, item: null };
          }
        });
        if (items) {
          for (const key of Object.keys(items)) {
            const [r, c] = key.split(',').map(Number);
            if (G.board[r] && G.board[r][c]) G.board[r][c].item = items[key];
          }
        }
        return this.board();
      },
      setPiece(type) { G.piece = null; spawnPiece(type); return this.state(); },
      setItem(r, c, kind) { if (G.board[r] && G.board[r][c]) G.board[r][c].item = kind; },
      trigger(kind, r, c) { const n = activateItem(kind, r || 0, c || 0); return { removed: n, state: this.state(), board: this.board() }; },
      clearLines() { G.piece = null; return resolveClear().then(() => this.state()); },
      fullRows() { return fullRows(); },
      setRound(n) { G.round = n; G.roundTimer = 0; G.garbageTimer = 0; updateHUD(false); return G.round; },
      setScore(n) { G.score = n; updateHUD(false); return G.score; },
      riseGarbage() { riseGarbage(); return this.board(); },
      garbageTimer(ms) { G.garbageTimer = ms; },
      addEffect(kind, ms) { G.effects[kind] = ms; },
      gravityInterval() { return gravityInterval(); },
      start() { startGame(); return this.state(); },
      pause() { pauseGame(); return this.state(); },
      resume() { resumeGame(); return this.state(); },
      over() { gameOver(); return this.state(); },
      drop() { hardDrop(); return this.state(); },
      holdPiece() { doHold(); return this.state(); },
      rotate(dir) { rotate(dir || 1); return this.state(); },
      move(dx) { move(dx, 0); return this.state(); },
      ghostY() { return ghostY(); },
      setStatus(s) { G.status = s; },
      tickGravity(ms) { update(ms); return this.state(); },
      setItemMode(on) { return setItemMode(!!on, { silent: true }); },
      itemMode() { return G.itemMode; },
      soundMode() { return Sfx.mode; },
      bgmPlaying() { return Sfx.isBgmPlaying(); },
      bgmVolume() { return Sfx.bgmBus ? +Sfx.bgmBus.gain.value.toFixed(3) : 0; },
      setSound(mode) { Sfx.setMode(mode); paintSoundBtn(); if (mode === 'on' && G.status === 'playing') Sfx.bgmStart(); return Sfx.mode; },
      cycleSound() { cycleSoundMode(); return Sfx.mode; },
      battleStart(info) { return startBattleGame(info || { members: [{ pid: 'x', name: '테스트' }] }); },
      battleGarbage(n, from) { receiveGarbage(n || 1, from || '테스트'); return G.pendingGarbage; },
      battleItem(kind, from) { return receiveItemAttack(kind, from || '테스트'); },
      shield() { return useShield(); },
      shieldState() { return shieldState(); },
      battleWin() { battleWin(); return this.state(); },
      battleSnapshot() { return battleSnapshot(); },
      encodedBoard() { return encodeBoard(); },
      geometry() { return { cell: cellPx, offX, offY, fw, fh, dpr }; },
      ghostCells() {
        if (!G.piece) return 0;
        const gy = ghostY();
        return cellsOf({ ...G.piece, y: gy }).filter((c) => c.y >= 0).length;
      },
    };
  }

  /* ───────────────────────── 시작 ───────────────────────── */
  window.CoaGame = {
    status: () => G.status,
    start: startGame,
    pause: pauseGame,
    resume: resumeGame,
    over: gameOver,
    setItemMode: (on) => setItemMode(on, { silent: true }),
    itemMode: () => G.itemMode,
    battleStart: startBattleGame,
    battleGarbage: receiveGarbage,
    battleWin,
    battleItem: receiveItemAttack,
    useShield,
    shieldState,
    scoreBonus: (n) => addScore(n, true),
    battleSnapshot,
    isBattle: () => !!G.battle,
  };
  window.__coaStart = startGame;

  /* 다른 스크립트(meta.js 등)에서 배경음악을 낮추거나 멈출 때 쓰는 작은 창구 */
  window.CoaAudio = {
    mode: () => Sfx.mode,
    setMode: (m) => Sfx.setMode(m),
    bgmStart: () => Sfx.bgmStart(),
    bgmStop: () => Sfx.bgmStop(),
    bgmDuck: (on) => Sfx.bgmDuck(!!on),
    launch: () => Sfx.launch(),
    hitItem: (kind) => Sfx.hitItem(kind),
    bgmPlaying: () => Sfx.isBgmPlaying(),
  };

  function boot() {
    try {
      const b = parseInt(localStorage.getItem(SAVE_BEST) || '0', 10);
      G.best = Number.isFinite(b) ? b : 0;
    } catch (e) { G.best = 0; }
    let sound = 'on';
    try {
      const saved = localStorage.getItem(SOUND_KEY);
      if (SOUND_MODES.indexOf(saved) >= 0) sound = saved;
      else if (localStorage.getItem(SAVE_MUTE) === '1') sound = 'off';
    } catch (e) { /* noop */ }
    Sfx.mode = sound;
    paintSoundBtn();

    let items = true;
    try { items = localStorage.getItem(SAVE_ITEMS) !== '0'; } catch (e) {}
    setItemMode(items, { silent: true });

    G.board = emptyBoard();
    refreshNext();
    updateHUD(false);
    updateChips();
    overlay.dataset.screen = 'start';
    overlay.classList.add('show');
    if (window.CoaMeta) window.CoaMeta.refresh();
    resize();
    window.addEventListener('load', resize);
    setTimeout(resize, 120);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(resize).catch(() => {});
    if (!running) { running = true; requestAnimationFrame(loop); }
  }

  boot();
})();
