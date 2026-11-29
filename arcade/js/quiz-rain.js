/* ============================================================
   🌧️ 퀴즈 레인 — 하늘에서 내려오는 낱말·수학식을 맞혀라!
   · 위에서 구름 낱말이 천천히 내려온다 → 아래 4개 보기 중 정답을 탭
   · 언어 칩: 🇺🇸 영어 · 🇯🇵 일본어 · 🇨🇳 중국어 · 🇩🇪 독일어 · 🇰🇷 한국어 · 🔢 수학
   · 나이(5~13세) 4단계에 맞춰 속도·난이도 자동 조절, 콤보가 쌓이면 조금 빨라진다
   · 정답이면 효과음 + 그 언어 발음(en-US·ja-JP·zh-CN·de-DE·ko-KR) 자동 재생
   · 틀리거나 바닥에 닿으면 ❤️ 1개 감소, 모두 잃으면 게임 오버 → 가족 랭킹 기록
   ============================================================ */
(function () {
  'use strict';

  var DURATION = [16000, 13000, 11000, 9000];   // 나이대별 낙하 시간 (ms)
  var FALL_PAD = 16;                             // 바닥 여백 (px)

  var elScore, elCombo, elHearts, elBest, elField, elDrop, elText, elRead, elSub, elAnswers, elCats, elSpeakBtn, elHint;
  var G = {
    phase: 'idle',        // idle | playing | over
    score: 0,
    combo: 1,
    maxCombo: 1,
    hearts: 3,
    maxHearts: 3,
    lang: 'en',
    band: 0,
    q: null,
    y: 0,
    dist: 0,
    speed: 0,
    seen: {},
    registered: false,
    answered: 0,
    correct: 0
  };
  var raf = 0;
  var lastTs = 0;
  var lock = false;
  var nextTimer = null;
  var best = 0;

  function $(id) { return document.getElementById(id); }
  function strip(html) {
    return String(html || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
  }
  function meta(code) {
    if (window.CoaLang) return CoaLang.langMeta(code || G.lang);
    return { code: 'en', name: '영어', flag: '🇺🇸', speech: 'en-US' };
  }
  function heartsFor(band) { return band <= 1 ? 5 : 3; }

  /* ---------------- 초기화 ---------------- */
  function init() {
    elScore = $('rnScore');
    elCombo = $('rnCombo');
    elHearts = $('rnHearts');
    elBest = $('rnBest');
    elField = $('rnField');
    elDrop = $('rnDrop');
    elText = $('rnText');
    elRead = $('rnRead');
    elSub = $('rnSub');
    elAnswers = $('rnAnswers');
    elCats = $('rnCats');
    elSpeakBtn = $('rnSpeakBtn');
    elHint = $('rnHint');
    best = window.Store ? (Store.best('rain') || 0) : 0;

    renderCats();
    if (elSpeakBtn) {
      elSpeakBtn.addEventListener('click', function () {
        if (G.q && G.q.speakText && window.Speech) {
          Speech.warm();
          Speech.say(G.q.speakText, { lang: G.q.speakLang || 'en-US' });
        }
      });
    }
    window.addEventListener('resize', function () {
      if (G.phase === 'playing') measure();
    });
    updateHud();
    updateIdleNote();
  }

  function renderCats() {
    if (!elCats || !window.CoaLang) return;
    elCats.innerHTML = '';
    CoaLang.CATS.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'cat-chip';
      b.dataset.lang = c.code;
      b.innerHTML = '<span aria-hidden="true">' + c.flag + '</span>' + c.name;
      b.addEventListener('click', function () {
        if (window.Sfx) Sfx.tap();
        setLang(c.code);
      });
      elCats.appendChild(b);
    });
    paintCats();
  }

  function paintCats() {
    if (!elCats) return;
    Array.prototype.forEach.call(elCats.querySelectorAll('[data-lang]'), function (b) {
      var on = b.dataset.lang === G.lang;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  /** 학습 언어 고르기 — 시작 카드에서도, 노는 중에도 바로 */
  function setLang(code) {
    if (!code) return false;
    G.lang = code;
    paintCats();
    var m = meta();
    if (elHint && G.phase === 'idle') {
      elHint.textContent = m.flag + ' ' + m.name + ' 낱말이 내려와요 · 아래에서 뜻을 골라요';
    }
    if (G.phase === 'playing') {
      nextQuestion();
      if (window.Toast) Toast(m.flag + ' ' + m.name + ' 문제로 바꿨어요');
    } else if (window.Toast) {
      Toast(m.flag + ' ' + m.name + '로 놀아요');
    }
    return true;
  }

  /* ---------------- 시작 ---------------- */
  function start() {
    G.band = window.Store ? Store.ageBand(Store.settings().age) : 0;
    G.phase = 'playing';
    G.score = 0;
    G.combo = 1;
    G.maxCombo = 1;
    G.maxHearts = heartsFor(G.band);
    G.hearts = G.maxHearts;
    G.seen = {};
    G.registered = false;
    G.answered = 0;
    G.correct = 0;
    lock = false;
    best = window.Store ? (Store.best('rain') || 0) : 0;
    hideOverlays();
    if (window.GameStats) GameStats.recordPlay('rain');
    if (window.Sfx) Sfx.start();
    updateHud();
    nextQuestion();
    startLoop();
  }

  function stop() {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    lastTs = 0;
    if (nextTimer) { clearTimeout(nextTimer); nextTimer = null; }
  }

  function resume() {
    if (G.phase === 'playing' && !raf) startLoop();
  }

  function toIdle() {
    G.phase = 'idle';
    stop();
    registerScoreOnce();
    hideOverlays();
    var ov = $('rnOverlay');
    if (ov) ov.hidden = false;
    var go = $('rnGameover');
    if (go) go.hidden = true;
    if (elAnswers) elAnswers.innerHTML = '';
    if (window.Speech) Speech.cancel();
    updateIdleNote();
  }

  function hideOverlays() {
    ['rnOverlay', 'rnGameover'].forEach(function (id) {
      var el = $(id);
      if (el) el.hidden = true;
    });
  }

  function updateIdleNote() {
    var left = window.Store ? Store.remaining() : 0;
    var n = $('rnOverlayNote');
    if (n) n.textContent = left > 0 ? ('오늘 남은 횟수 ' + left + '회') : '오늘 횟수를 다 썼어요 · 문제를 풀면 +1회';
    if (elHint && G.phase === 'idle') {
      var m = meta();
      elHint.textContent = m.flag + ' ' + m.name + ' 낱말이 내려와요 · 아래에서 뜻을 골라요';
    }
    if (elBest) elBest.textContent = (window.Store ? (Store.best('rain') || 0) : 0).toLocaleString('ko-KR');
  }

  /* ---------------- 문제 ---------------- */
  function nextQuestion() {
    G.q = makeQuestion();
    if (!G.q) return;
    G.y = 0;
    G.answered += 1;
    lock = false;
    if (elText) {
      elText.textContent = G.q.text;
      elText.dataset.len = String(G.q.text.length);
      elText.dataset.lang = G.q.code || G.lang;
    }
    if (elDrop) elDrop.dataset.lang = G.q.code || G.lang;
    if (elRead) {
      elRead.textContent = G.q.reading || '';
      elRead.hidden = !G.q.reading;
    }
    if (elSub) elSub.textContent = G.q.sub || '';
    if (elDrop) {
      elDrop.classList.remove('is-good', 'is-bad', 'is-hit');
      elDrop.classList.add('is-in');
      setTimeout(function () { if (elDrop) elDrop.classList.remove('is-in'); }, 260);
    }
    renderAnswers();
    fitDrop();
    measure();
  }

  function makeQuestion() {
    if (!window.CoaLang) return null;
    var q = null;
    G.seen = G.seen || {};
    if (G.lang === 'ma') {
      if (!window.QuizData) return null;
      var mq = QuizData.math(G.band);
      q = {
        code: 'ma', text: strip(mq.promptHTML), reading: '', sub: '정답은?',
        speakText: null, speakLang: '',
        answerText: mq.answerText, choices: mq.choices
      };
    } else {
      var skip = {};
      Object.keys(G.seen).forEach(function (k) { skip[k] = true; });
      q = CoaLang.rainQuestion(G.lang, G.band, skip);
      if (q) G.seen[q.code + '|f2ko|' + q.answerText + '|' + q.text] = true;
    }
    return q;
  }

  function renderAnswers() {
    if (!elAnswers || !G.q) return;
    elAnswers.innerHTML = '';
    elAnswers.classList.toggle('is-math', G.lang === 'ma');
    G.q.choices.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'rn-answer';
      b.dataset.correct = c.correct ? '1' : '0';
      b.textContent = c.text;
      b.dataset.len = String(c.text.length);
      b.addEventListener('click', function () { answer(c, b); });
      elAnswers.appendChild(b);
    });
  }

  /* ---------------- 떨어지기 ---------------- */
  function measure() {
    if (!elField || !elDrop) return;
    var fh = elField.clientHeight;
    var dh = elDrop.offsetHeight || 90;
    G.dist = Math.max(60, fh - dh - FALL_PAD);
    var dur = DURATION[Math.max(0, Math.min(3, G.band))] || 12000;
    var boost = 1 + Math.min(0.55, (G.combo - 1) * 0.055);
    G.speed = (G.dist / dur) * boost;      // px/ms
    applyY();
  }

  function applyY() {
    if (!elDrop) return;
    elDrop.style.transform = 'translate3d(-50%, ' + Math.round(G.y) + 'px, 0)';
    if (elField) {
      var pct = G.dist > 0 ? Math.min(1, G.y / G.dist) : 0;
      elField.style.setProperty('--fall', pct.toFixed(3));
    }
  }

  function fitDrop() {
    if (!elDrop || !elText) return;
    var len = (G.q && G.q.text ? G.q.text.length : 6);
    var size = len > 14 ? 21 : len > 10 ? 25 : len > 7 ? 29 : 34;
    elText.style.fontSize = size + 'px';
  }

  function startLoop() {
    if (raf) cancelAnimationFrame(raf);
    lastTs = 0;
    raf = requestAnimationFrame(loop);
  }

  function loop(ts) {
    if (G.phase !== 'playing') { raf = 0; return; }
    if (!lastTs) lastTs = ts;
    var dt = Math.min(64, ts - lastTs);
    lastTs = ts;
    step(dt);
    raf = requestAnimationFrame(loop);
  }

  function step(dt) {
    if (G.phase !== 'playing' || lock) return;
    G.y += G.speed * dt;
    if (G.y >= G.dist) {
      G.y = G.dist;
      applyY();
      miss();
      return;
    }
    applyY();
  }

  /* ---------------- 정답 / 오답 / 놓침 ---------------- */
  function answer(c, btn) {
    if (G.phase !== 'playing' || lock) return;
    if (!G.q) return;
    lock = true;
    if (c.correct) {
      G.correct += 1;
      var gain = 100 * Math.min(5, G.combo);
      G.score += gain;
      G.combo += 1;
      G.maxCombo = Math.max(G.maxCombo, G.combo - 1);
      if (window.Sfx) Sfx.correct();
      if (btn) btn.classList.add('is-good');
      if (elDrop) elDrop.classList.add('is-good');
      popFloat('+' + gain);
      // 정답이면 그 언어 발음 자동 재생 (음소거가 아닐 때)
      if (G.q.speakText && window.Speech) {
        var muted = false;
        try { muted = !!(window.Store && Store.settings().muted); } catch (e) { /* noop */ }
        if (!muted) Speech.say(G.q.speakText, { lang: G.q.speakLang || 'en-US' });
      }
      updateHud();
      nextTimer = setTimeout(function () {
        nextTimer = null;
        if (G.phase !== 'playing') return;
        nextQuestion();
      }, 420);
    } else {
      if (btn) btn.classList.add('is-bad');
      if (elDrop) elDrop.classList.add('is-bad');
      loseHeart('아쉬워요! 정답은 “' + G.q.answerText + '”');
      revealAnswer();
      nextTimer = setTimeout(function () {
        nextTimer = null;
        if (G.phase !== 'playing') return;
        nextQuestion();
      }, 900);
    }
  }

  function miss() {
    if (G.phase !== 'playing' || lock) return;
    lock = true;
    if (elDrop) elDrop.classList.add('is-hit');
    if (window.Sfx) Sfx.drop();
    loseHeart('놓쳤어요! 정답은 “' + G.q.answerText + '”');
    revealAnswer();
    nextTimer = setTimeout(function () {
      nextTimer = null;
      if (G.phase !== 'playing') return;
      nextQuestion();
    }, 900);
  }

  function revealAnswer() {
    if (!elAnswers) return;
    Array.prototype.forEach.call(elAnswers.children, function (b) {
      if (b.dataset.correct === '1') b.classList.add('is-good');
      else b.classList.add('is-dim');
      b.disabled = true;
    });
  }

  function loseHeart(msg) {
    G.hearts = Math.max(0, G.hearts - 1);
    G.combo = 1;
    if (window.Sfx) Sfx.wrong();
    updateHud();
    if (msg) popFloat(msg, true);
    if (G.hearts <= 0) gameOver();
  }

  function popFloat(text, bad) {
    if (!elField) return;
    var f = document.createElement('div');
    f.className = 'rn-pop' + (bad ? ' bad' : '');
    f.textContent = text;
    elField.appendChild(f);
    setTimeout(function () { f.remove(); }, 1100);
  }

  /* ---------------- 점수·하트 ---------------- */
  function updateHud() {
    if (elScore) elScore.textContent = G.score.toLocaleString('ko-KR');
    if (elCombo) elCombo.textContent = 'x' + Math.min(5, G.combo);
    if (elHearts) {
      var s = '';
      for (var i = 0; i < G.maxHearts; i++) s += i < G.hearts ? '❤️' : '🖤';
      elHearts.textContent = s;
    }
    if (elBest) elBest.textContent = Math.max(best, G.score).toLocaleString('ko-KR');
  }

  function gameOver() {
    if (G.phase === 'over') return;
    G.phase = 'over';
    stop();
    if (window.Speech) Speech.cancel();
    registerScoreOnce();
    if (window.Sfx) Sfx.over();
    var fs = $('rnFinalScore');
    var bn = $('rnBestNote');
    var rp = $('rnResultPlayer');
    var left = window.Store ? Store.remaining() : 0;
    if (window.Store) Store.setBest('rain', G.score);
    best = window.Store ? (Store.best('rain') || G.score) : G.score;
    if (fs) fs.textContent = G.score.toLocaleString('ko-KR');
    if (bn) bn.textContent = '최고 기록 ' + best.toLocaleString('ko-KR') + '점 · ' + G.correct + '/' + G.answered + '문제 정답';
    if (rp && window.Store) rp.textContent = Store.player();
    if (window.GameStats) GameStats.recordScore('rain', G.score);
    var n = $('rnRetryNote');
    if (n) n.textContent = left > 0 ? ('오늘 남은 횟수 ' + left + '회') : '오늘 횟수를 다 썼어요 · 문제를 풀면 +1회';
    var go = $('rnGameover');
    if (go) go.hidden = false;
    if (window.Confetti && G.score > 0) window.Confetti(20);
  }

  function registerScoreOnce() {
    if (G.registered) return;
    G.registered = true;
    if (G.score > 0 && window.App && App.registerScore) App.registerScore('rain', G.score);
  }

  /* ---------------- 검사용 ---------------- */
  function state() {
    var q = G.q;
    return {
      phase: G.phase, score: G.score, combo: G.combo, maxCombo: G.maxCombo,
      hearts: G.hearts, maxHearts: G.maxHearts, lang: G.lang, band: G.band,
      answered: G.answered, correct: G.correct,
      y: Math.round(G.y), dist: Math.round(G.dist), speed: Math.round(G.speed * 1000) / 1000,
      progress: G.dist ? Math.round((G.y / G.dist) * 100) / 100 : 0,
      q: q ? {
        text: q.text, reading: q.reading || '', sub: q.sub,
        answer: q.answerText, speakText: q.speakText || null, speakLang: q.speakLang || null,
        choices: q.choices.map(function (c) { return { text: c.text, correct: !!c.correct }; })
      } : null
    };
  }

  window.QuizRain = {
    init: init,
    start: start,
    stop: stop,
    resume: resume,
    toIdle: toIdle,
    setLang: setLang,
    lang: function () { return G.lang; },
    isPlaying: function () { return G.phase === 'playing'; },
    updateIdleNote: updateIdleNote,
    _state: state,
    /** 검사용: 시간을 흘려보낸다 (ms) */
    _advance: function (ms) {
      var left = Math.max(0, Number(ms) || 0);
      while (left > 0 && G.phase === 'playing') {
        var dt = Math.min(64, left);
        step(dt);
        left -= dt;
        if (lock) break;
      }
      return state();
    },
    /** 검사용: 지금 낱말을 바닥까지 떨어뜨린다 */
    _dropNow: function () {
      if (G.phase !== 'playing' || lock) return state();
      G.y = G.dist;
      applyY();
      miss();
      return state();
    },
    /** 검사용: 보기 글자로 답하기 */
    _answer: function (text) {
      if (!elAnswers) return state();
      var btns = Array.prototype.slice.call(elAnswers.children);
      for (var i = 0; i < btns.length; i++) {
        if (btns[i].textContent === text) { btns[i].click(); return state(); }
      }
      return state();
    },
    _correctText: function () {
      if (!G.q) return null;
      var c = G.q.choices.filter(function (x) { return x.correct; })[0];
      return c ? c.text : null;
    }
  };
})();
