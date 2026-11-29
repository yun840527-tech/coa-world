/* ============================================================
   발음 — Web Speech API (다국어: en-US · ja-JP · zh-CN · de-DE · ko-KR)
   · 안드로이드 크롬 · 삼성 인터넷 · 인앱 웹뷰 대응
     - voiceschanged + 언어별 음성 안전 선택 (없으면 lang 속성만)
     - cancel() 직후 바로 speak() 하면 씹히는 버그 → 40ms 뒤 재생
     - utterance 참조를 잡아 둬서 GC 로 발음이 끊기는 문제 방지
     - speechSynthesis.paused 면 resume()
     - speechSynthesis 자체가 없는 웹뷰: 콘솔 에러 없이 안내 토스트
   ============================================================ */
(function () {
  'use strict';

  var synth = null;
  try { synth = window.speechSynthesis || null; } catch (e) { synth = null; }
  var supported = !!(synth && typeof window.SpeechSynthesisUtterance === 'function');

  var voices = [];
  var preferredByLang = {};
  var voicesLoadedAt = 0;

  var duckSeq = 0;          // BGM 덕킹 토큰
  var seq = 0;              // 발음 토큰 (늦게 도착한 speak 취소용)
  var speakTimer = null;
  var current = null;       // 지금 재생 중인 utterance
  var keepAlive = [];       // 최근 utterance 보관 — GC 로 발음이 끊기지 않게
  var lastText = '';
  var lastLang = 'en-US';
  var warnedOnce = false;
  var spokenCount = 0;

  /* ---------------- 안내 / 토스트 ---------------- */
  function toast(msg) {
    try {
      if (window.Toast) window.Toast(msg, 2400);
    } catch (e) { /* noop */ }
  }

  function warnUnsupported() {
    if (warnedOnce) return;
    warnedOnce = true;
    toast('이 브라우저에서는 음성 합성이 지원되지 않아요');
  }

  /* ---------------- BGM 덕킹 ---------------- */
  function duckBgm(on) {
    try { if (window.Sfx && window.Sfx.duckBgm) window.Sfx.duckBgm(!!on); } catch (e) { /* noop */ }
  }

  /* ---------------- 음성 고르기 (언어별) ---------------- */
  function langKey(lang) {
    return String(lang || 'en-US').toLowerCase().replace('_', '-');
  }
  function langPrefix(lang) {
    return langKey(lang).split('-')[0];
  }

  function rank(v, want) {
    var name = (v.name || '').toLowerCase();
    var lang = (v.lang || '').toLowerCase().replace('_', '-');
    var wantKey = langKey(want);
    var wantPrefix = langPrefix(want);
    var score = 0;
    if (lang === wantKey) score += 20;
    else if (lang.indexOf(wantPrefix) === 0) score += 10;
    else score -= 30;                       // 다른 언어 음성은 뒤로
    if (name.indexOf('google') >= 0) score += 5;
    if (name.indexOf('natural') >= 0 || name.indexOf('neural') >= 0) score += 3;
    if (name.indexOf('yuna') >= 0 || name.indexOf('kyoko') >= 0 || name.indexOf('tingting') >= 0 ||
        name.indexOf('ting-ting') >= 0 || name.indexOf('anna') >= 0 || name.indexOf('samantha') >= 0) score += 4;
    if (v.localService) score += 1;
    return score;
  }

  function loadVoices() {
    if (!supported) return;
    try { voices = synth.getVoices() || []; } catch (e) { voices = []; }
    if (!voices.length) return;             // 아직 목록이 비어 있으면 다음 기회에
    voicesLoadedAt = Date.now();
    preferredByLang = {};
    ['en-US', 'ja-JP', 'zh-CN', 'de-DE', 'ko-KR'].forEach(function (want) {
      var prefix = langPrefix(want);
      var same = voices.filter(function (v) { return String(v.lang || '').toLowerCase().replace('_', '-').indexOf(prefix) === 0; });
      if (!same.length) { preferredByLang[want] = null; return; }
      same = same.slice().sort(function (a, b) { return rank(b, want) - rank(a, want); });
      preferredByLang[want] = same[0] || null;
    });
  }

  function voiceFor(lang) {
    var key = langKey(lang);
    if (!voices.length) loadVoices();
    if (preferredByLang[key] !== undefined) return preferredByLang[key];
    var prefix = langPrefix(key);
    var same = voices.filter(function (v) { return String(v.lang || '').toLowerCase().replace('_', '-').indexOf(prefix) === 0; });
    var best = same.sort(function (a, b) { return rank(b, key) - rank(a, key); })[0] || null;
    preferredByLang[key] = best;
    return best;
  }

  /* voiceschanged + 늦게 채워지는 목록 대비 몇 번 더 시도 */
  loadVoices();
  if (supported) {
    try {
      if (typeof synth.addEventListener === 'function') synth.addEventListener('voiceschanged', loadVoices);
      else synth.onvoiceschanged = loadVoices;
    } catch (e) { /* noop */ }
    [60, 250, 700, 1500].forEach(function (ms) { setTimeout(loadVoices, ms); });
  }

  /* 첫 터치에서 음성 목록을 깨우고, 멈춰 있으면 풀어 준다 */
  function warm() {
    if (!supported) return;
    loadVoices();
    try {
      if (synth.paused) synth.resume();
      // 일부 안드로이드 크롬은 speak 전에 resume() 을 한 번 해 줘야 소리가 난다
      if (synth.speaking && synth.paused) synth.resume();
    } catch (e) { /* noop */ }
  }
  ['pointerdown', 'touchstart', 'keydown'].forEach(function (ev) {
    window.addEventListener(ev, function onFirst() {
      warm();
      // 매번 할 필요는 없으니 첫 한 번만
      ['pointerdown', 'touchstart', 'keydown'].forEach(function (e2) {
        window.removeEventListener(e2, onFirst);
      });
    }, { passive: true });
  });

  /* ---------------- 실제 재생 ---------------- */
  function build(text, opts) {
    var lang = String(opts.lang || 'en-US');
    var key = langKey(lang);
    var u = new SpeechSynthesisUtterance(String(text));
    u.lang = lang;
    // 일본어·중국어·한국어는 조금 더 천천히 — 아이들이 따라 읽기 좋게
    u.rate = opts.rate == null ? (langPrefix(key) === 'en' ? 0.88 : 0.82) : opts.rate;
    u.pitch = opts.pitch == null ? 1.05 : opts.pitch;
    u.volume = opts.volume == null ? 1 : opts.volume;
    var voice = voiceFor(key);
    if (voice) {
      try { u.voice = voice; } catch (e) { /* noop */ }
    }
    return u;
  }

  function play(text, opts, token) {
    if (token !== seq) return false;         // 그 사이 다른 발음이 시작됨
    if (!voices.length) loadVoices();        // 목록이 늦게 왔으면 여기서 재시도
    var u = build(text, opts);
    current = u;
    keepAlive.push(u);
    if (keepAlive.length > 12) keepAlive.splice(0, keepAlive.length - 12);

    duckBgm(true);
    // onend/onerror 가 오지 않는 브라우저를 위한 안전 복구 타이머
    var est = Math.min(12000, 600 + String(text).length * 85);
    setTimeout(function () { if (token === duckSeq) duckBgm(false); }, est);

    u.onstart = function () {
      if (typeof opts.onstart === 'function') opts.onstart();
    };
    u.onend = function () {
      if (current === u) current = null;
      if (token === duckSeq) duckBgm(false);
      if (typeof opts.onend === 'function') opts.onend();
    };
    u.onerror = function () {
      if (current === u) current = null;
      if (token === duckSeq) duckBgm(false);
      if (typeof opts.onerror === 'function') opts.onerror();
    };

    try {
      if (synth.paused) synth.resume();
    } catch (e) { /* noop */ }

    try {
      synth.speak(u);
    } catch (e) {
      if (token === duckSeq) duckBgm(false);
      return false;
    }

    /* 안드로이드: 첫 speak 이 씹히면 한 번만 다시 시도 */
    setTimeout(function () {
      if (token !== seq || current !== u) return;
      var speaking = false, pending = false, paused = false;
      try {
        speaking = !!synth.speaking;
        pending = !!synth.pending;
        paused = !!synth.paused;
      } catch (e) { /* noop */ }
      if (paused) { try { synth.resume(); } catch (e) { /* noop */ } return; }
      if (!speaking && !pending && voices.length) {
        try { synth.speak(u); } catch (e) { /* noop */ }
      }
    }, 900);

    return true;
  }

  function speak(text, opts) {
    if (!text) return false;
    if (!supported) { warnUnsupported(); return false; }
    opts = opts || {};
    lastText = String(text);
    lastLang = String(opts.lang || 'en-US');
    spokenCount += 1;
    seq += 1;
    duckSeq = seq;
    var token = seq;

    // 이전 발음 정리 — cancel() 직후 바로 speak() 하면 일부 안드로이드에서 씹힌다
    try { synth.cancel(); } catch (e) { /* noop */ }
    if (speakTimer) { clearTimeout(speakTimer); speakTimer = null; }
    speakTimer = setTimeout(function () {
      speakTimer = null;
      play(text, opts, token);
    }, 40);

    return true;
  }

  window.Speech = {
    supported: supported,
    /** 언어 코드 (예: 'ja-JP') → voice 목록에서 가장 알맞은 음성 */
    voice: function (lang) { var v = voiceFor(lang); return v ? (v.name + ' / ' + v.lang) : null; },
    /** 사용자가 🔊 버튼을 눌렀을 때: 음소거와 무관하게 발음 */
    say: function (text, opts) { return speak(text, opts); },
    /** 자동 발음: 음소거 상태면 하지 않음 */
    auto: function (text, opts) {
      if (!supported || !text) return false;
      var muted = false;
      try { muted = !!(window.Store && window.Store.settings().muted); } catch (e) { /* noop */ }
      if (muted) return false;
      return speak(text, opts || {});
    },
    cancel: function () {
      seq += 1;
      duckSeq = seq;
      if (speakTimer) { clearTimeout(speakTimer); speakTimer = null; }
      current = null;
      duckBgm(false);
      if (supported) { try { synth.cancel(); } catch (e) { /* noop */ } }
    },
    /** 첫 터치에서 음성 목록 깨우기 (앱에서도 부를 수 있게 열어 둠) */
    warm: warm,
    last: function () { return lastText; },
    lastLang: function () { return lastLang; },
    _debug: function () {
      return {
        supported: supported,
        voices: voices.length,
        voice: lastLang && preferredByLang[lastLang] ? (preferredByLang[lastLang].name + ' / ' + preferredByLang[lastLang].lang) : null,
        voicesLoadedAt: voicesLoadedAt,
        spoken: spokenCount,
        last: lastText,
        lang: lastLang,
        speaking: supported ? !!synth.speaking : false,
        paused: supported ? !!synth.paused : false
      };
    }
  };
})();
