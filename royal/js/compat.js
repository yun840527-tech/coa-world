/* ============================================================
   코아 킹덤 — 호환성 레이어 (다른 폰·구형 웹뷰·인앱 브라우저)
   1) 표준 API 폴백 (없으면 조용히 채워 넣는다)
   2) 치명 오류를 화면에 작게 알려 준다 (조용히 멈추지 않게)
   3) 진단 정보(window.CoaDiag) — 관리자 화면에서 확인
   다른 스크립트보다 먼저 불러온다.
   ============================================================ */
(function () {
  'use strict';

  /* ---------------- 1. API 폴백 ---------------- */
  if (!String.prototype.padStart) {
    String.prototype.padStart = function (len, pad) {
      var s = String(this);
      pad = pad === undefined ? ' ' : String(pad);
      if (s.length >= len) return s;
      var fill = '';
      while (fill.length + s.length < len) fill += pad;
      return fill.slice(0, len - s.length) + s;
    };
  }
  if (!String.prototype.padEnd) {
    String.prototype.padEnd = function (len, pad) {
      var s = String(this);
      pad = pad === undefined ? ' ' : String(pad);
      while (s.length < len) s += pad;
      return s.slice(0, Math.max(len, String(this).length));
    };
  }
  if (!String.prototype.includes) {
    String.prototype.includes = function (needle, pos) { return this.indexOf(needle, pos || 0) !== -1; };
  }
  if (!String.prototype.startsWith) {
    String.prototype.startsWith = function (s, pos) { return this.substr(pos || 0, String(s).length) === String(s); };
  }
  if (!String.prototype.trim) {
    String.prototype.trim = function () { return this.replace(/^[\s\uFEFF\xA0]+|[\s\uFEFF\xA0]+$/g, ''); };
  }
  if (!Array.prototype.includes) {
    Array.prototype.includes = function (v, from) {
      for (var i = from || 0; i < this.length; i++) if (this[i] === v || (v !== v && this[i] !== this[i])) return true;
      return false;
    };
  }
  if (!Array.prototype.find) {
    Array.prototype.find = function (fn, thisArg) {
      for (var i = 0; i < this.length; i++) if (fn.call(thisArg, this[i], i, this)) return this[i];
      return undefined;
    };
  }
  if (!Array.prototype.findIndex) {
    Array.prototype.findIndex = function (fn, thisArg) {
      for (var i = 0; i < this.length; i++) if (fn.call(thisArg, this[i], i, this)) return i;
      return -1;
    };
  }
  if (!Array.from) {
    Array.from = function (list, fn) {
      var out = [];
      for (var i = 0; i < list.length; i++) out.push(fn ? fn(list[i], i) : list[i]);
      return out;
    };
  }
  if (!Array.prototype.forEach) {
    Array.prototype.forEach = function (fn, thisArg) {
      for (var i = 0; i < this.length; i++) fn.call(thisArg, this[i], i, this);
    };
  }
  if (!Object.assign) {
    Object.assign = function (target) {
      for (var i = 1; i < arguments.length; i++) {
        var src = arguments[i];
        if (!src) continue;
        for (var k in src) if (Object.prototype.hasOwnProperty.call(src, k)) target[k] = src[k];
      }
      return target;
    };
  }
  if (!Number.isFinite) {
    Number.isFinite = function (v) { return typeof v === 'number' && isFinite(v); };
  }
  if (!Number.isInteger) {
    Number.isInteger = function (v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v; };
  }
  if (!Date.now) Date.now = function () { return new Date().getTime(); };
  if (!window.performance) window.performance = {};
  if (!window.performance.now) {
    window.performance.now = function () {
      return (window.performance.timing && window.performance.timing.navigationStart)
        ? Date.now() - window.performance.timing.navigationStart
        : Date.now();
    };
  }
  if (!window.requestAnimationFrame) {
    window.requestAnimationFrame = function (cb) {
      return setTimeout(function () { cb(window.performance.now()); }, 16);
    };
    window.cancelAnimationFrame = function (id) { clearTimeout(id); };
  }
  if (!window.CustomEvent) {
    window.CustomEvent = function (type, params) {
      params = params || {};
      var ev = document.createEvent('CustomEvent');
      ev.initCustomEvent(type, !!params.bubbles, !!params.cancelable, params.detail);
      return ev;
    };
  }
  if (!Element.prototype.matches) {
    Element.prototype.matches = Element.prototype.msMatchesSelector ||
      Element.prototype.webkitMatchesSelector || function (sel) {
        var m = (this.parentNode || this.document || this).querySelectorAll(sel);
        for (var i = 0; i < m.length; i++) if (m[i] === this) return true;
        return false;
      };
  }
  if (!Element.prototype.closest) {
    Element.prototype.closest = function (sel) {
      var node = this;
      while (node && node.nodeType === 1) {

        if (node.matches && node.matches(sel)) return node;
        node = node.parentNode;
      }
      return null;
    };
  }
  if (!window.NodeList || !NodeList.prototype.forEach) {
    try { NodeList.prototype.forEach = Array.prototype.forEach; } catch (e) { /* noop */ }
  }
  if (!Element.prototype.remove) {
    Element.prototype.remove = function () { if (this.parentNode) this.parentNode.removeChild(this); };
  }
  // Set / Map (아주 오래된 웹뷰) — 문제 출제에서만 쓰는 최소 구현
  if (!window.Set) {
    window.Set = function (init) {
      this._s = [];
      if (!init) return;
      for (var i = 0; i < init.length; i++) this.add(init[i]);
    };
    window.Set.prototype.add = function (v) {
      if (!this.has(v)) this._s.push(v);
      return this;
    };
    window.Set.prototype.has = function (v) {
      for (var i = 0; i < this._s.length; i++) if (this._s[i] === v) return true;
      return false;
    };
    window.Set.prototype['delete'] = function (v) {
      for (var i = 0; i < this._s.length; i++) if (this._s[i] === v) { this._s.splice(i, 1); return true; }
      return false;
    };
    window.Set.prototype.forEach = function (fn, thisArg) {
      for (var i = 0; i < this._s.length; i++) fn.call(thisArg, this._s[i], this._s[i], this);
    };
    Object.defineProperty(window.Set.prototype, 'size', {
      get: function () { return this._s.length; }
    });
  }
  if (!window.Map) {
    window.Map = function () { this._k = []; this._v = []; };
    window.Map.prototype._i = function (k) {
      for (var i = 0; i < this._k.length; i++) if (this._k[i] === k) return i;
      return -1;
    };
    window.Map.prototype.get = function (k) { var i = this._i(k); return i < 0 ? undefined : this._v[i]; };
    window.Map.prototype.set = function (k, v) {
      var i = this._i(k);
      if (i < 0) { this._k.push(k); this._v.push(v); } else this._v[i] = v;
      return this;
    };
    window.Map.prototype.has = function (k) { return this._i(k) >= 0; };
    window.Map.prototype['delete'] = function (k) {
      var i = this._i(k);
      if (i < 0) return false;
      this._k.splice(i, 1); this._v.splice(i, 1);
      return true;
    };
    Object.defineProperty(window.Map.prototype, 'size', {
      get: function () { return this._k.length; }
    });
  }

  /* ---------------- 2. 오류 표면 ---------------- */
  var errors = [];
  window.__coaErrors = errors;

  function showFatal(text) {
    var box = document.getElementById('ryFatal');
    if (!box) return;
    var msg = document.getElementById('ryFatalText');
    if (msg) msg.textContent = text;
    box.hidden = false;
    box.classList.add('is-on');
    clearTimeout(showFatal._t);
    showFatal._t = setTimeout(function () {
      box.classList.remove('is-on');
      setTimeout(function () { box.hidden = true; }, 260);
    }, 9000);
  }
  window.CoaFatal = showFatal;

  function note(kind, msg) {
    if (errors.length > 40) errors.shift();
    errors.push({ kind: kind, msg: String(msg).slice(0, 240), t: Date.now() });
    // 소리·효과 관련 잔오류는 화면에 띄우지 않는다 (게임은 계속 돌아간다)
    var quiet = /audio|osc|gain|AudioContext|Sfx|Bgm/i.test(String(msg));
    if (!quiet && typeof window.CoaFatal === 'function') {
      window.CoaFatal('잠깐 문제가 생겼어요 · 다시 해 볼까요?');
    }
  }
  window.CoaDiagNote = note;

  window.addEventListener('error', function (e) {
    // 이미지·폰트 같은 리소스 로드 실패는 게임과 상관없다 — 조용히 넘긴다
    if (e && e.target && e.target !== window && e.target.tagName) return;
    var msg = (e && (e.message || (e.error && e.error.message))) || 'script error';
    if (/^Script error\.?$/i.test(msg)) return;
    note('error', msg);
  }, false);

  window.addEventListener('unhandledrejection', function (e) {
    var r = e && e.reason;
    note('reject', (r && (r.message || r)) || 'promise rejected');
  }, false);

  /* ---------------- 3. 진단 정보 ---------------- */
  window.CoaDiag = function () {
    var b = document.getElementById('ryBoard');
    var r = b ? b.getBoundingClientRect() : null;
    var cs = b && window.getComputedStyle ? window.getComputedStyle(b) : null;
    return {
      ua: navigator.userAgent,
      pointer: typeof window.PointerEvent !== 'undefined',
      touch: 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0,
      touchPoints: navigator.maxTouchPoints || 0,
      boardRect: r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null,
      touchAction: cs ? cs.touchAction || cs.webkitTouchAction || '(없음)' : null,
      viewport: window.innerWidth + 'x' + window.innerHeight + ' @' + (window.devicePixelRatio || 1) + 'x',
      scrollY: window.scrollY,
      storage: (function () { try { window.localStorage.setItem('__c', '1'); window.localStorage.removeItem('__c'); return 'ok'; } catch (e) { return 'blocked'; } })(),
      audio: !!(window.AudioContext || window.webkitAudioContext),
      phase: window.Royal ? window.Royal._phase() : 'no-game',
      busy: window.Royal ? window.Royal._state().busy : null,
      stage: window.Royal ? window.Royal._state().stage : null,
      errors: errors.slice(-6)
    };
  };
})();
