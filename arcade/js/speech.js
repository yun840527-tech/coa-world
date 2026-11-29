/* ============================================================
   영어 발음 — Web Speech API (en-US, rate 0.88)
   미지원 브라우저에서는 조용히 아무 것도 하지 않는다.
   ============================================================ */
(function () {
  'use strict';

  var synth = window.speechSynthesis || null;
  var supported = !!(synth && window.SpeechSynthesisUtterance);
  var voices = [];
  var preferred = null;
  var duckSeq = 0;

  /* 발음이 나오는 동안에는 배경음악을 낮춰 또렷하게 들리게 한다 */
  function duckBgm(on) {
    try { if (window.Sfx && window.Sfx.duckBgm) window.Sfx.duckBgm(!!on); } catch (e) { /* noop */ }
  }

  function rank(v) {
    var name = (v.name || '').toLowerCase();
    var lang = (v.lang || '').toLowerCase();
    var score = 0;
    if (lang === 'en-us') score += 10;
    else if (lang.indexOf('en') === 0) score += 5;
    if (name.indexOf('samantha') >= 0) score += 6;
    if (name.indexOf('google us english') >= 0) score += 6;
    if (name.indexOf('aria') >= 0 || name.indexOf('jenny') >= 0) score += 4;
    if (name.indexOf('natural') >= 0 || name.indexOf('neural') >= 0) score += 3;
    if (v.localService) score += 1;
    return score;
  }

  function loadVoices() {
    if (!supported) return;
    try { voices = synth.getVoices() || []; } catch (e) { voices = []; }
    if (voices.length) {
      preferred = voices.slice().sort(function (a, b) { return rank(b) - rank(a); })[0] || null;
    }
  }

  loadVoices();
  if (supported && typeof synth.addEventListener === 'function') {
    synth.addEventListener('voiceschanged', loadVoices);
  } else if (supported) {
    synth.onvoiceschanged = loadVoices;
  }

  function speak(text, opts) {
    if (!supported || !text) return false;
    opts = opts || {};
    try {
      duckSeq++;
      var token = duckSeq;
      synth.cancel();
      var u = new SpeechSynthesisUtterance(String(text));
      u.lang = 'en-US';
      u.rate = opts.rate == null ? 0.88 : opts.rate;
      u.pitch = opts.pitch == null ? 1.05 : opts.pitch;
      u.volume = opts.volume == null ? 1 : opts.volume;
      if (preferred) u.voice = preferred;
      duckBgm(true);
      // onend/onerror 가 오지 않는 브라우저를 위한 안전 복구 타이머
      var est = Math.min(12000, 600 + String(text).length * 85);
      setTimeout(function () { if (token === duckSeq) duckBgm(false); }, est);
      u.onstart = function () { if (typeof opts.onstart === 'function') opts.onstart(); };
      u.onend = function () {
        if (token === duckSeq) duckBgm(false);
        if (typeof opts.onend === 'function') opts.onend();
      };
      u.onerror = function () {
        if (token === duckSeq) duckBgm(false);
        if (typeof opts.onerror === 'function') opts.onerror();
      };
      synth.speak(u);
      return true;
    } catch (e) {
      duckBgm(false);
      return false;
    }
  }

  window.Speech = {
    supported: supported,
    /** 사용자가 🔊 버튼을 눌렀을 때: 음소거와 무관하게 발음 */
    say: function (text, opts) { return speak(text, opts); },
    /** 자동 발음: 음소거 상태면 하지 않음 */
    auto: function (text) {
      if (!supported) return false;
      var muted = false;
      try { muted = !!(window.Store && window.Store.settings().muted); } catch (e) { /* noop */ }
      if (muted) return false;
      return speak(text, { rate: 0.88 });
    },
    cancel: function () {
      duckSeq++;
      duckBgm(false);
      if (supported) { try { synth.cancel(); } catch (e) { /* noop */ } }
    }
  };
})();
