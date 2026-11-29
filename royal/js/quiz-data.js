/* ============================================================
   문제 출제 — 나이대(4단계)에 맞춘 영어·수학
   영어는 단어 하나를 '한 바퀴' 큐에 넣고 다 쓸 때까지 다시 내지 않는다.
   (localStorage: coa-royal-quiz-queue-v1)
   ============================================================ */
(function () {
  'use strict';

  var QUEUE_KEY = 'coa-royal-quiz-queue-v1';

  function rnd(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function shuffle(a) { return window.Words ? Words.shuffle(a) : a.slice(); }

  function numChoices(answer) {
    var set = new Set([answer]);
    var guard = 0;
    var deltas = [1, -1, 2, -2, 3, -3, 10, -10, 5, -5];
    while (set.size < 4 && guard++ < 80) {
      var d = pick(deltas);
      var v = answer + d;
      if (v >= 0 && v !== answer) set.add(v);
      if (guard > 40) set.add(answer + set.size * 2);
    }
    var arr = [];
    set.forEach(function (v) { arr.push(v); });
    arr = shuffle(arr).slice(0, 4);
    if (arr.indexOf(answer) < 0) arr[0] = answer;
    return shuffle(arr).map(function (v) {
      return { text: String(v), correct: v === answer };
    });
  }

  /* ============================================================
     한 바퀴 큐 — 같은 단어는 큐를 다 돌기 전까지 다시 나오지 않는다
     ============================================================ */
  function loadQueue() {
    try {
      var o = JSON.parse(localStorage.getItem(QUEUE_KEY) || 'null');
      if (o && typeof o === 'object') return o;
    } catch (e) { /* noop */ }
    return {};
  }
  function saveQueue(o) {
    try { localStorage.setItem(QUEUE_KEY, JSON.stringify(o)); } catch (e) { /* noop */ }
  }

  function drawWord(band, skip) {
    var all = Words.band(band);
    var byEn = {};
    all.forEach(function (w) { byEn[w.en] = w; });

    var store = loadQueue();
    var key = 'b' + band;
    var st = store[key];
    if (!st || typeof st !== 'object' || !Array.isArray(st.queue)) {
      st = { queue: [], cycle: 0, last: null };
    }
    // 풀에서 빠진 단어는 큐에서 제거
    st.queue = st.queue.filter(function (en) { return !!byEn[en]; });

    var guard = 0;
    while (guard++ < all.length + 4) {
      if (!st.queue.length) {
        st.queue = shuffle(all.map(function (w) { return w.en; }));
        st.cycle = (st.cycle || 0) + 1;
        // 한 바퀴가 바뀌는 순간 바로 앞 단어가 또 나오지 않게
        if (st.last && st.queue.length > 1 && st.queue[0] === st.last) {
          var j = 1 + Math.floor(Math.random() * (st.queue.length - 1));
          var t = st.queue[0]; st.queue[0] = st.queue[j]; st.queue[j] = t;
        }
      }
      var en = st.queue.shift();
      if (skip && skip[en]) { st.queue.push(en); continue; }  // 이번 묶음에서 쓴 단어는 뒤로
      st.last = en;
      store[key] = st;
      saveQueue(store);
      return byEn[en];
    }
    store[key] = st;
    saveQueue(store);
    return all[Math.floor(Math.random() * all.length)];
  }

  /* ---------- 영어 ---------- */
  var VOWELS = ['a', 'e', 'i', 'o', 'u'];

  function misspell(word) {
    var out = new Set();
    var tries = 0;
    while (out.size < 3 && tries++ < 60) {
      var w = word.split('');
      var kind = rnd(0, 3);
      if (kind === 0 && w.length > 2) {
        var i = rnd(1, w.length - 2);
        var t = w[i]; w[i] = w[i + 1]; w[i + 1] = t;
      } else if (kind === 1 && w.length > 3) {
        w.splice(rnd(1, w.length - 2), 1);
      } else if (kind === 2 && w.length < 14) {
        var j = rnd(1, w.length - 2);
        w.splice(j, 0, w[j]);
      } else {
        var vi = -1;
        for (var k = 1; k < w.length; k++) {
          if (VOWELS.indexOf(w[k]) >= 0) { vi = k; break; }
        }
        if (vi < 0) continue;
        var nv = pick(VOWELS.filter(function (v) { return v !== w[vi]; }));
        w[vi] = nv;
      }
      var s = w.join('');
      if (s !== word) out.add(s);
    }
    return Array.from(out).slice(0, 3);
  }

  function englishQuestion(band, skip) {
    var answer = drawWord(band, skip);
    if (!answer) return null;

    // 문제 종류: 그림 / 뜻 고르기 / 철자 (그림이 없는 단어는 그림 문제 제외)
    var types = band >= 2
      ? ['pic2en', 'en2ko', 'spell', 'en2ko', 'spell']
      : ['pic2en', 'en2ko', 'pic2en'];
    if (answer.noPic) types = types.filter(function (t) { return t !== 'pic2en'; });
    if (!types.length) types = ['en2ko'];
    var type = pick(types);

    var q;
    if (type === 'pic2en') {
      var othersEn = Words.distractors(band, answer, 3, 'en');
      q = {
        kind: 'en',
        band: band,
        type: type,
        promptHTML: '<span class="q-emoji">' + answer.emoji + '</span>' + answer.ko +
          '<span class="q-small">이것은 영어로 무엇일까요?</span>',
        speakText: answer.en,
        speakLabel: '영어로 듣기',
        choices: shuffle([{ text: answer.en, correct: true }].concat(
          othersEn.map(function (w) { return { text: w.en, correct: false }; })
        )),
        answerText: answer.en,
        explain: answer.ko + ' = ' + answer.en
      };
    } else if (type === 'en2ko') {
      var othersKo = Words.distractors(band, answer, 3, 'ko');
      q = {
        kind: 'en',
        band: band,
        type: type,
        promptHTML: '<span class="q-en">' + answer.en + '</span>' +
          '<span class="q-small">이 단어의 뜻은 무엇일까요?</span>',
        speakText: answer.en,
        speakLabel: '발음 듣기',
        choices: shuffle([{ text: answer.ko, correct: true }].concat(
          othersKo.map(function (w) { return { text: w.ko, correct: false }; })
        )),
        answerText: answer.ko,
        explain: answer.en + ' = ' + answer.ko
      };
    } else {
      var wrong = misspell(answer.en);
      q = {
        kind: 'en',
        band: band,
        type: 'spell',
        promptHTML: '<span class="q-emoji">' + answer.emoji + '</span>' + answer.ko +
          '<span class="q-small">영어 철자로 알맞은 것은?</span>',
        speakText: null,
        choices: shuffle([{ text: answer.en, correct: true }].concat(
          wrong.map(function (s) { return { text: s, correct: false }; })
        )),
        answerText: answer.en,
        explain: answer.ko + ' = ' + answer.en
      };
      if (String(answer.ko).length > 9) q.choices = q.choices; // 긴 뜻은 그대로
    }
    q.word = answer.en;
    q.ko = answer.ko;
    return q;
  }

  /* ---------- 수학 ---------- */
  function mathQuestion(band) {
    var q;

    if (band === 0) {
      var kind = pick(['add', 'sub', 'story']);
      if (kind === 'add') {
        var a = rnd(1, 5), b = rnd(1, 5);
        q = { text: a + ' + ' + b + ' = ?', answer: a + b };
      } else if (kind === 'sub') {
        var c = rnd(3, 9), d = rnd(1, c - 1);
        q = { text: c + ' − ' + d + ' = ?', answer: c - d };
      } else {
        var e = rnd(2, 5), f = rnd(1, 4);
        q = { text: '🍎 ' + e + '개가 있어요.<br />' + f + '개를 더 받으면 모두 몇 개?', answer: e + f };
      }
      return { kind: 'ma', band: band, type: 'math', promptHTML: q.text, choices: numChoices(q.answer), answerText: String(q.answer), speakText: null, explain: '정답은 ' + q.answer + '이에요' };
    }

    if (band === 1) {
      var k2 = pick(['add', 'sub', 'mul']);
      if (k2 === 'add') {
        var g = rnd(11, 39), h = rnd(5, 19);
        q = { text: g + ' + ' + h + ' = ?', answer: g + h };
      } else if (k2 === 'sub') {
        var i2 = rnd(25, 60), j2 = rnd(6, 19);
        q = { text: i2 + ' − ' + j2 + ' = ?', answer: i2 - j2 };
      } else {
        var m = rnd(2, 9), n = rnd(2, 5);
        q = { text: m + ' × ' + n + ' = ?', answer: m * n };
      }
      return { kind: 'ma', band: band, type: 'math', promptHTML: q.text, choices: numChoices(q.answer), answerText: String(q.answer), speakText: null, explain: '정답은 ' + q.answer + '이에요' };
    }

    if (band === 2) {
      var k3 = pick(['mul', 'div', 'mix', 'blank']);
      if (k3 === 'mul') {
        var p1 = rnd(6, 9), p2 = rnd(4, 9);
        q = { text: p1 + ' × ' + p2 + ' = ?', answer: p1 * p2 };
      } else if (k3 === 'div') {
        var dv = rnd(3, 9), qt = rnd(4, 9);
        q = { text: (dv * qt) + ' ÷ ' + dv + ' = ?', answer: qt };
      } else if (k3 === 'mix') {
        var r1 = rnd(20, 40), r2 = rnd(5, 20), r3 = rnd(3, 15);
        q = { text: r1 + ' + ' + r2 + ' − ' + r3 + ' = ?', answer: r1 + r2 - r3 };
      } else {
        var s1 = rnd(3, 9), s2 = rnd(3, 9);
        q = { text: s1 + ' × ? = ' + (s1 * s2) + '<br />? 에 들어갈 수는?', answer: s2 };
      }
      return { kind: 'ma', band: band, type: 'math', promptHTML: q.text, choices: numChoices(q.answer), answerText: String(q.answer), speakText: null, explain: '정답은 ' + q.answer + '이에요' };
    }

    var k4 = pick(['bigmul', 'div', 'percent', 'paren']);
    if (k4 === 'bigmul') {
      var b1 = rnd(12, 29), b2 = rnd(3, 9);
      q = { text: b1 + ' × ' + b2 + ' = ?', answer: b1 * b2 };
    } else if (k4 === 'div') {
      var dv2 = rnd(4, 9), qt2 = rnd(12, 25);
      q = { text: (dv2 * qt2) + ' ÷ ' + dv2 + ' = ?', answer: qt2 };
    } else if (k4 === 'percent') {
      var base = pick([20, 40, 50, 60, 80, 100, 120]);
      var pct = pick([10, 20, 25, 50]);
      q = { text: base + '의 ' + pct + '%는?', answer: (base * pct) / 100 };
    } else {
      var q1 = rnd(3, 9), q2 = rnd(2, 9), q3 = rnd(2, 6);
      q = { text: '(' + q1 + ' + ' + q2 + ') × ' + q3 + ' = ?', answer: (q1 + q2) * q3 };
    }
    return { kind: 'ma', band: band, type: 'math', promptHTML: q.text, choices: numChoices(q.answer), answerText: String(q.answer), speakText: null, explain: '정답은 ' + q.answer + '이에요' };
  }

  window.QuizData = {
    /** kind 를 번갈아 섞어 count 문제 만들기 (영어 단어는 묶음 안에서 겹치지 않음)
     *  lang 을 주면 그 언어 문제만 만든다 (en·ja·zh·de·ko / ma=수학만) */
    makeSet: function (band, count, lang) {
      band = Math.max(0, Math.min(3, Number(band) || 0));
      count = count || 5;

      if (lang === 'ma') {
        var only = [];
        for (var m = 0; m < count; m++) only.push(mathQuestion(band));
        return only;
      }

      if (lang === 'en') {
        var ens = [];
        var usedEn = {};
        for (var e = 0; e < count; e++) {
          var eq = englishQuestion(band, usedEn);
          if (eq) { usedEn[eq.word] = true; ens.push(eq); }
        }
        if (ens.length === count) return ens;
        if (ens.length) return ens;
      }

      if (lang && lang !== 'en') {
        var out2 = [];
        var skipLang = {};
        for (var i2 = 0; i2 < count; i2++) {
          var lq = window.CoaLang ? CoaLang.quiz(lang, band, skipLang) : null;
          if (!lq) break;
          skipLang[CoaLang.keyOf(lq)] = true;
          out2.push(lq);
        }
        if (out2.length) return out2;
        var fb = [];
        for (var f = 0; f < count; f++) fb.push(mathQuestion(band));
        return fb;
      }

      for (var attempt = 0; attempt < 8; attempt++) {
        var out = [];
        var used = {};
        for (var i = 0; i < count; i++) {
          var kind = (i % 2 === 0) ? 'en' : 'ma';
          if (Math.random() < 0.25) kind = kind === 'en' ? 'ma' : 'en';
          if (kind === 'en') {
            var q = englishQuestion(band, used);
            if (!q) return null;
            used[q.word] = true;
            out.push(q);
          } else {
            out.push(mathQuestion(band));
          }
        }
        var en = out.filter(function (q) { return q.kind === 'en'; }).length;
        if (en >= 2 && en <= count - 2) return out;
      }
      // 조건이 안 맞으면 그냥 마지막 묶음을 돌려준다
      var fallback = [];
      var used2 = {};
      for (var j = 0; j < count; j++) {
        if (j % 2 === 0) {
          var qq = englishQuestion(band, used2);
          if (qq) { used2[qq.word] = true; fallback.push(qq); }
        } else {
          fallback.push(mathQuestion(band));
        }
      }
      return fallback;
    },
    english: englishQuestion,
    math: mathQuestion,
    /** 언어별 문제 하나 */
    lang: function (code, band, skip) {
      band = Math.max(0, Math.min(3, Number(band) || 0));
      if (code === 'en') return englishQuestion(band, skip || {});
      if (code === 'ma') return mathQuestion(band);
      return window.CoaLang ? CoaLang.quiz(code, band, skip || {}) : null;
    },
    /** 남은 큐 정보 (검사·디버그용) */
    progress: function () {
      var store = loadQueue();
      var out = [];
      for (var b = 0; b < 4; b++) {
        var st = store['b' + b] || { queue: [], cycle: 0 };
        out.push({
          band: b,
          pool: window.Words ? Words.count(b) : 0,
          remaining: (st.queue || []).length,
          cycle: st.cycle || 0
        });
      }
      return out;
    },
    resetQueue: function (band) {
      var store = loadQueue();
      if (band == null) store = {};
      else delete store['b' + band];
      saveQueue(store);
    }
  };
})();
