/* ============================================================
   소리 — Web Audio API
   · Sfx : 효과음 (스와이프·매치 연쇄·로켓·폭탄·무지개·클리어 …)
   · Bgm : 경쾌한 배경음악 (오실레이터로 합성, 8분음표 32칸 루프)
   첫 터치에서 잠금 해제되고, 상단 버튼으로 각각 끌 수 있다.
   ============================================================ */
(function () {
  'use strict';

  var ctx = null;
  var master = null;
  var sfxGain = null;
  var bgmGain = null;
  var muted = true;      // 효과음 끔/켬

  function ensure() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (ctx && ctx.state === 'closed') { ctx = null; master = null; }
    if (!ctx) {
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.6;
        master.connect(ctx.destination);
        sfxGain = ctx.createGain();
        sfxGain.gain.value = 1;
        sfxGain.connect(master);
        bgmGain = ctx.createGain();
        bgmGain.gain.value = 1;
        bgmGain.connect(master);
      } catch (e) { ctx = null; return null; }
    }
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* noop */ } }
    return ctx;
  }

  function tone(freq, dur, opts) {
    if (muted) return;
    var c = ensure();
    if (!c) return;
    opts = opts || {};
    var t0 = c.currentTime + (opts.when || 0);
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (opts.to) osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.to), t0 + dur);
    var vol = (opts.gain == null ? 0.16 : opts.gain);
    var attack = opts.attack == null ? 0.012 : opts.attack;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(sfxGain || master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, opts) {
    if (muted) return;
    var c = ensure();
    if (!c) return;
    opts = opts || {};
    var len = Math.max(1, Math.floor(c.sampleRate * dur));
    var buf = c.createBuffer(1, len, c.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = c.createBufferSource();
    src.buffer = buf;
    var g = c.createGain();
    g.gain.value = opts.gain == null ? 0.08 : opts.gain;
    if (opts.to !== undefined) {
      g.gain.setValueAtTime(g.gain.value, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    }
    var f = c.createBiquadFilter();
    f.type = opts.type || 'bandpass';
    f.frequency.value = opts.freq || 1200;
    if (opts.sweep) f.frequency.exponentialRampToValueAtTime(opts.sweep, c.currentTime + dur);
    src.connect(f); f.connect(g); g.connect(sfxGain || master);
    src.start();
  }

  /* ============================================================
     효과음
     ============================================================ */
  var Sfx = {
    setMuted: function (m) { muted = !!m; if (!muted) ensure(); },
    isMuted: function () { return muted; },
    unlock: ensure,

    tap: function () { tone(520, 0.08, { type: 'triangle', gain: 0.09 }); },
    drop: function () { tone(320, 0.13, { type: 'sine', gain: 0.14, to: 180 }); },
    flip: function () { tone(660, 0.07, { type: 'triangle', gain: 0.08, to: 880 }); },
    pop: function () { tone(880, 0.1, { type: 'sine', gain: 0.1, to: 1200 }); },

    /** 보석을 밀어 바꿀 때 — 짧은 바람 소리 */
    swipe: function () {
      noise(0.14, { gain: 0.045, freq: 1400, sweep: 3200, type: 'bandpass', to: 0.0001 });
      tone(520, 0.09, { type: 'sine', gain: 0.05, to: 940 });
    },
    /** 매치 — 콤보가 올라갈수록 음이 높아진다 */
    match: function (combo) {
      var step = Math.min(6, Math.max(0, (combo || 1) - 1));
      var notes = [523, 659, 784, 1046];
      notes.forEach(function (n, i) {
        tone(n * Math.pow(1.06, step), 0.16, { type: 'triangle', gain: 0.1, when: i * 0.055 });
      });
    },
    /** 연쇄 낙하 — 여러 음이 빠르게 올라간다 */
    cascade: function (level) {
      var lv = Math.min(5, Math.max(1, level || 1));
      var base = [523, 587, 659, 784, 880][lv - 1] || 523;
      [0, 4, 7, 12].forEach(function (semi, i) {
        tone(base * Math.pow(2, semi / 12), 0.15, { type: 'square', gain: 0.045, when: i * 0.045 });
      });
      noise(0.12, { gain: 0.028, freq: 4200 });
    },
    wrong: function () {
      tone(196, 0.16, { type: 'square', gain: 0.07, to: 150 });
      tone(146, 0.2, { type: 'sine', gain: 0.07, when: 0.1 });
    },
    correct: function () {
      tone(784, 0.12, { type: 'triangle', gain: 0.11 });
      tone(1046, 0.18, { type: 'triangle', gain: 0.1, when: 0.08 });
    },
    charge: function () {
      [523, 659, 784, 1046, 1318].forEach(function (n, i) {
        tone(n, 0.24, { type: 'sine', gain: 0.09, when: i * 0.07 });
      });
    },
    win: function () {
      var melody = [523, 659, 784, 1046, 784, 1046, 1318];
      melody.forEach(function (n, i) {
        tone(n, 0.26, { type: 'triangle', gain: 0.1, when: i * 0.1 });
      });
      [523, 659, 784].forEach(function (n) {
        tone(n, 0.5, { type: 'sine', gain: 0.05, when: 0.6 });
      });
    },
    over: function () {
      [392, 330, 262, 196].forEach(function (n, i) {
        tone(n, 0.3, { type: 'sine', gain: 0.11, when: i * 0.13 });
      });
    },
    tick: function () { tone(1046, 0.05, { type: 'square', gain: 0.04 }); },
    start: function () {
      [523, 659, 784].forEach(function (n, i) {
        tone(n, 0.14, { type: 'triangle', gain: 0.1, when: i * 0.07 });
      });
    },
    block: function () {
      tone(320, 0.09, { type: 'triangle', gain: 0.11, to: 200 });
      noise(0.06, { gain: 0.035, freq: 900 });
    },
    blast: function (lines, mult) {
      var step = Math.min(5, Math.max(1, mult || 1));
      var notes = [523, 659, 784, 988, 1175];
      var count = Math.min(notes.length, 2 + Math.max(0, (lines || 1) - 1));
      for (var i = 0; i < count; i++) {
        tone(notes[i] * Math.pow(1.03, step), 0.2, { type: 'triangle', gain: 0.1, when: i * 0.055 });
      }
      tone(1046, 0.16, { type: 'sine', gain: 0.06, when: 0.02 });
      noise(0.18, { gain: 0.05, freq: 2600 });
    },

    /** 🚁 프로펠러 — 윙윙 거리며 날아가는 소리 */
    propeller: function () {
      noise(0.36, { gain: 0.05, freq: 2400, sweep: 700, type: 'bandpass' });
      tone(620, 0.3, { type: 'sawtooth', gain: 0.03, to: 900 });
      tone(930, 0.18, { type: 'triangle', gain: 0.045, when: 0.14, to: 460 });
    },
    /** 🚁 착지 펑 */
    propellerHit: function () {
      tone(520, 0.18, { type: 'triangle', gain: 0.075, to: 190 });
      noise(0.16, { gain: 0.05, freq: 1800, sweep: 500 });
    },
    /** ❄️ 얼음 깨짐 — 유리 깨지는 소리 */
    ice: function () {
      [1568, 2093, 2637].forEach(function (n, i) {
        tone(n, 0.13, { type: 'sine', gain: 0.05, when: i * 0.03, to: n * 0.7 });
      });
      noise(0.14, { gain: 0.045, freq: 5200, sweep: 2600, type: 'highpass' });
    },
    /** 📦 나무 상자 부서짐 — 둔탁한 퍽 */
    crate: function () {
      tone(180, 0.16, { type: 'square', gain: 0.07, to: 90 });
      noise(0.16, { gain: 0.06, freq: 520, type: 'lowpass' });
      tone(320, 0.1, { type: 'triangle', gain: 0.04, to: 160, when: 0.03 });
    },
    /** 🥚 보물 획득 — 반짝 팡파르 */
    egg: function () {
      [784, 988, 1319].forEach(function (n, i) {
        tone(n, 0.18, { type: 'triangle', gain: 0.08, when: i * 0.06 });
      });
      tone(1568, 0.26, { type: 'sine', gain: 0.05, when: 0.18 });
    },

    /** 🚀 로켓 — 슈우웅 + 펑 */
    rocket: function () {
      noise(0.34, { gain: 0.075, freq: 900, sweep: 5200, type: 'bandpass' });
      tone(240, 0.3, { type: 'sawtooth', gain: 0.055, to: 110 });
      tone(1200, 0.16, { type: 'triangle', gain: 0.06, when: 0.2, to: 500 });
      noise(0.18, { gain: 0.07, freq: 300, type: 'lowpass' });
    },
    /** 💣 폭탄 — 묵직한 폭발 */
    bomb: function () {
      tone(140, 0.45, { type: 'square', gain: 0.1, to: 48 });
      noise(0.42, { gain: 0.11, freq: 260, type: 'lowpass' });
      tone(70, 0.5, { type: 'sine', gain: 0.09, to: 40 });
    },
    /** 🌈 무지개 — 반짝이는 아르페지오 */
    rainbow: function () {
      [784, 988, 1175, 1397, 1568, 1976].forEach(function (n, i) {
        tone(n, 0.2, { type: 'sine', gain: 0.07, when: i * 0.05 });
      });
      noise(0.34, { gain: 0.03, freq: 6000 });
    },
    /** 특수 블록 완성 — 딩동 */
    sparkle: function () {
      tone(1046, 0.12, { type: 'triangle', gain: 0.09 });
      tone(1318, 0.16, { type: 'triangle', gain: 0.08, when: 0.08 });
      tone(1568, 0.2, { type: 'sine', gain: 0.06, when: 0.16 });
    },
    /** 레벨 클리어 팡파르 (짧은 버전) */
    clear: function () {
      [523, 659, 784, 1046].forEach(function (n, i) {
        tone(n, 0.24, { type: 'triangle', gain: 0.1, when: i * 0.09 });
      });
      tone(1568, 0.5, { type: 'sine', gain: 0.06, when: 0.4 });
    }
  };

  /* ============================================================
     배경음악 — 8분음표 32칸 루프 (C 장조, 통통 튀는 멜로디)
     ============================================================ */
  var STEP_SEC = 0.235;              // 8분음표 길이
  var MELODY = [
    72, 76, 79, 76, 72, 76, 79, 81,
    79, 76, 72, 76, 74, 77, 81, 77,
    76, 79, 84, 79, 76, 72, 74, 76,
    77, 81, 84, 81, 79, 76, 72, 0
  ];
  var BASS = [
    48, 0, 0, 0, 48, 0, 43, 0,
    45, 0, 0, 0, 45, 0, 43, 0,
    41, 0, 0, 0, 41, 0, 43, 0,
    43, 0, 0, 0, 48, 0, 48, 0
  ];
  var CHORD = [                      // 8칸마다 3화음(파드)
    [60, 64, 67], [57, 60, 64], [65, 69, 72], [55, 59, 62]
  ];

  var Bgm = {
    playing: false,
    enabled: true,
    step: 0,
    nextTime: 0,
    timer: null,

    setEnabled: function (on) {
      this.enabled = !!on;
      if (!this.enabled) this.stop();
      else if (!this.playing) this.start();
      return this.enabled;
    },
    isPlaying: function () { return this.playing; },

    start: function () {
      if (!this.enabled || this.playing) return false;
      var c = ensure();
      if (!c) return false;
      this.playing = true;
      this.nextTime = c.currentTime + 0.12;
      var self = this;
      if (this.timer) clearInterval(this.timer);
      this.timer = setInterval(function () { self.tick(); }, 25);
      return true;
    },
    stop: function () {
      this.playing = false;
      if (this.timer) { clearInterval(this.timer); this.timer = null; }
    },
    tick: function () {
      var c = ctx;
      if (!c || !this.playing) return;
      if (c.state === 'suspended') { try { c.resume(); } catch (e) { /* noop */ } }
      var horizon = c.currentTime + 0.25;
      var guard = 0;
      while (this.nextTime < horizon && guard++ < 32) {
        this.playStep(this.step, this.nextTime);
        this.step = (this.step + 1) % MELODY.length;
        this.nextTime += STEP_SEC;
      }
    },
    playStep: function (i, t) {
      var c = ctx;
      if (!c) return;
      function f(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }

      // 멜로디
      var m = MELODY[i];
      if (m) {
        var o = c.createOscillator();
        var g = c.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(f(m), t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.055, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + STEP_SEC * 1.5);
        o.connect(g); g.connect(bgmGain);
        o.start(t); o.stop(t + STEP_SEC * 1.6);
        // 살짝 배음으로 반짝임
        var o2 = c.createOscillator();
        var g2 = c.createGain();
        o2.type = 'sine';
        o2.frequency.setValueAtTime(f(m + 12), t);
        g2.gain.setValueAtTime(0.0001, t);
        g2.gain.linearRampToValueAtTime(0.018, t + 0.02);
        g2.gain.exponentialRampToValueAtTime(0.0001, t + STEP_SEC);
        o2.connect(g2); g2.connect(bgmGain);
        o2.start(t); o2.stop(t + STEP_SEC);
      }

      // 베이스
      var b = BASS[i];
      if (b) {
        var ob = c.createOscillator();
        var gb = c.createGain();
        ob.type = 'sine';
        ob.frequency.setValueAtTime(f(b), t);
        gb.gain.setValueAtTime(0.0001, t);
        gb.gain.linearRampToValueAtTime(0.07, t + 0.02);
        gb.gain.exponentialRampToValueAtTime(0.0001, t + STEP_SEC * 2.2);
        ob.connect(gb); gb.connect(bgmGain);
        ob.start(t); ob.stop(t + STEP_SEC * 2.4);
      }

      // 4마디마다 파드 화음
      if (i % 8 === 0) {
        var chord = CHORD[Math.floor(i / 8) % CHORD.length];
        chord.forEach(function (n) {
          var oc = c.createOscillator();
          var gc = c.createGain();
          oc.type = 'sine';
          oc.frequency.setValueAtTime(f(n), t);
          gc.gain.setValueAtTime(0.0001, t);
          gc.gain.linearRampToValueAtTime(0.022, t + 0.12);
          gc.gain.exponentialRampToValueAtTime(0.0001, t + STEP_SEC * 7);
          oc.connect(gc); gc.connect(bgmGain);
          oc.start(t); oc.stop(t + STEP_SEC * 7.2);
        });
      }

      // 하이햇 (2칸마다)
      if (i % 2 === 1) {
        var len = Math.max(1, Math.floor(c.sampleRate * 0.05));
        var buf = c.createBuffer(1, len, c.sampleRate);
        var d = buf.getChannelData(0);
        for (var k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * (1 - k / len);
        var src = c.createBufferSource();
        src.buffer = buf;
        var hg = c.createGain();
        hg.gain.value = 0.012;
        var hf = c.createBiquadFilter();
        hf.type = 'highpass';
        hf.frequency.value = 6000;
        src.connect(hf); hf.connect(hg); hg.connect(bgmGain);
        src.start(t);
      }
    }
  };

  /* ------------------------------------------------------------
     안전 가드 — Web Audio 가 이상하게 동작하는 기기(iOS 인터럽트,
     오디오 장치 없음, 맥락 정지 등)에서 예외가 밖으로 나가면
     게임 한 수가 통째로 멈춘다. 소리는 조용히 포기하고 넘어간다.
     ------------------------------------------------------------ */
  function quiet(obj) {
    Object.keys(obj).forEach(function (k) {
      var fn = obj[k];
      if (typeof fn !== 'function') return;
      obj[k] = function () {
        try { return fn.apply(obj, arguments); } catch (e) { return undefined; }
      };
    });
  }
  quiet(Sfx);
  quiet(Bgm);

  window.Sfx = Sfx;
  window.Bgm = Bgm;
})();
