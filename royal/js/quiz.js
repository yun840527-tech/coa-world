/* ============================================================
   📚 문제 풀고 +1회 — 5문제
   · 언어 고르기: 🇺🇸 영어 · 🇯🇵 일본어 · 🇨🇳 중국어 · 🇩🇪 독일어 · 🇰🇷 한국어 · 🔢 수학
   · 고른 언어의 발음(en-US · ja-JP · zh-CN · de-DE · ko-KR)으로 읽어 준다
   ============================================================ */
(function () {
  'use strict';

  var LANG_KEY = 'coa-arcade-quiz-lang-v1';

  var sheet, elDots, elCorrect, elBody, elDone, elPrompt, elChoices, elBadge, elFeedback, elSpeak, elLangs, elSub;
  var questions = [];
  var qi = 0;
  var correctCount = 0;
  var lock = false;
  var openState = false;
  var askedRecorded = false;
  var band = 0;
  var speakTimer = null;
  var lang = 'mixed';

  function $(id) { return document.getElementById(id); }

  var KINDS = [
    { code: 'mixed', name: '섞어서', flag: '🎲' },
    { code: 'en', name: '영어', flag: '🇺🇸' },
    { code: 'ja', name: '일본어', flag: '🇯🇵' },
    { code: 'zh', name: '중국어', flag: '🇨🇳' },
    { code: 'de', name: '독일어', flag: '🇩🇪' },
    { code: 'ko', name: '한국어', flag: '🇰🇷' },
    { code: 'ma', name: '수학', flag: '🔢' }
  ];

  function kindMeta(code) {
    for (var i = 0; i < KINDS.length; i++) if (KINDS[i].code === code) return KINDS[i];
    return KINDS[0];
  }

  function loadLang() {
    try {
      var v = localStorage.getItem(LANG_KEY);
      if (v && kindMeta(v).code === v) return v;
    } catch (e) { /* noop */ }
    return 'mixed';
  }
  function saveLang(v) {
    try { localStorage.setItem(LANG_KEY, v); } catch (e) { /* noop */ }
  }

  function init() {
    sheet = $('quizSheet');
    elDots = $('quizDots');
    elCorrect = $('quizCorrectCount');
    elBody = $('quizBody');
    elDone = $('quizDone');
    elPrompt = $('quizPrompt');
    elChoices = $('quizChoices');
    elBadge = $('quizBadge');
    elFeedback = $('quizFeedback');
    elSpeak = $('quizSpeakBtn');
    elLangs = $('quizLangs');
    elSub = $('quizSub');
    lang = loadLang();

    if (elSpeak) {
      elSpeak.addEventListener('click', function () {
        var q = questions[qi];
        if (!q || !q.speakText || !window.Speech) return;
        Speech.say(q.speakText, {
          lang: q.speakLang || 'en-US',
          onstart: function () { elSpeak.classList.add('is-playing'); },
          onend: function () { elSpeak.classList.remove('is-playing'); },
          onerror: function () { elSpeak.classList.remove('is-playing'); }
        });
      });
    }

    if (elLangs) {
      elLangs.innerHTML = '';
      KINDS.forEach(function (k) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'cat-chip';
        b.dataset.lang = k.code;
        b.innerHTML = '<span aria-hidden="true">' + k.flag + '</span>' + k.name;
        b.addEventListener('click', function () {
          if (window.Sfx) Sfx.tap();
          setLang(k.code);
        });
        elLangs.appendChild(b);
      });
    }
    paintLangs();
  }

  /** 언어를 고르면 그 언어 5문제로 새로 시작한다 */
  function setLang(code) {
    lang = kindMeta(code).code;
    saveLang(lang);
    paintLangs();
    if (!openState) return;
    questions = makeQuestions(lang, band, 5);
    qi = 0;
    correctCount = 0;
    lock = false;
    if (elDone) elDone.hidden = true;
    if (elBody) elBody.hidden = false;
    var panel = document.querySelector('.quiz-panel');
    if (panel) panel.classList.remove('is-done');
    renderDots();
    renderQuestion();
  }

  function paintLangs() {
    if (elLangs) {
      Array.prototype.forEach.call(elLangs.querySelectorAll('[data-lang]'), function (b) {
        var on = b.dataset.lang === lang;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    if (elSub) {
      if (lang === 'mixed') elSub.textContent = '영어·수학·외국어 5문제를 맞히면 놀이 1회가 충전돼요';
      else elSub.textContent = kindMeta(lang).flag + ' ' + kindMeta(lang).name + ' 5문제를 맞히면 놀이 1회가 충전돼요';
    }
  }

  function makeQuestions(code, ageBand, count) {
    if (!window.QuizData) return [];
    if (code === 'mixed') return QuizData.makeSet(ageBand, count);
    return QuizData.makeSet(ageBand, count, code);
  }

  function open() {
    if (openState) return;
    closeSheetsExcept('quiz');
    var panel = document.querySelector('.quiz-panel');
    if (panel) panel.classList.remove('is-done');
    band = window.Store ? Store.ageBand(Store.settings().age) : 0;
    lang = loadLang();
    questions = makeQuestions(lang, band, 5);
    qi = 0;
    correctCount = 0;
    lock = false;
    openState = true;
    askedRecorded = false;
    if (sheet) sheet.hidden = false;
    if (elDone) elDone.hidden = true;
    if (elBody) elBody.hidden = false;
    paintLangs();
    renderDots();
    renderQuestion();
  }

  function close() {
    openState = false;
    if (sheet) sheet.hidden = true;
    if (window.Speech) Speech.cancel();
    if (speakTimer) { clearTimeout(speakTimer); speakTimer = null; }
  }

  function closeSheetsExcept(keep) {
    ['quizSheet', 'adminSheet', 'limitSheet', 'pinSheet'].forEach(function (id) {
      if (id === keep) return;
      var el = $(id);
      if (el && !el.hidden && (id === 'limitSheet' || id === 'adminSheet' || id === 'pinSheet')) {
        el.hidden = true;
      }
    });
  }

  function renderDots() {
    if (!elDots) return;
    elDots.innerHTML = '';
    for (var i = 0; i < 5; i++) {
      var d = document.createElement('i');
      if (i < correctCount) d.className = 'on';
      else if (i === correctCount) d.className = 'now';
      elDots.appendChild(d);
    }
    if (elCorrect) elCorrect.textContent = String(correctCount);
  }

  function badgeFor(q) {
    if (!q) return { text: '영어', cls: '' };
    if (q.kind === 'ma') return { text: '🔢 수학', cls: ' math' };
    var m = window.CoaLang ? CoaLang.langMeta(q.kind) : null;
    if (q.kind === 'en' || !m) return { text: '🇺🇸 영어', cls: '' };
    return { text: m.flag + ' ' + m.name, cls: ' lang-' + q.kind };
  }

  function renderQuestion() {
    var q = questions[qi];
    if (!q) return;
    askedRecorded = false;
    renderDots();

    if (elBadge) {
      var bd = badgeFor(q);
      elBadge.textContent = bd.text;
      elBadge.className = 'quiz-badge' + bd.cls;
    }
    if (elPrompt) {
      elPrompt.innerHTML = q.promptHTML;
      elPrompt.dataset.lang = q.kind || '';
    }
    if (elFeedback) { elFeedback.textContent = ''; elFeedback.className = 'quiz-feedback'; }

    if (elSpeak) {
      elSpeak.hidden = !q.speakText || !(window.Speech && Speech.supported);
      if (q.speakLang && q.speakLang.indexOf('en') !== 0) {
        elSpeak.innerHTML = '<span aria-hidden="true">🔊</span> ' +
          (window.CoaLang ? CoaLang.langMeta(q.kind).name : '') + ' 발음';
      } else {
        elSpeak.innerHTML = '<span aria-hidden="true">🔊</span> 발음 듣기';
      }
    }

    if (!q._asked && window.GameStats) {
      GameStats.recordQuizAsk(q.kind);
      q._asked = true;
    }

    if (elChoices) {
      elChoices.innerHTML = '';
      elChoices.classList.toggle('one-col', q.choices.some(function (c) { return c.text.length > 9; }));
      q.choices.forEach(function (c, idx) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'choice';
        b.dataset.correct = c.correct ? '1' : '0';
        var num = document.createElement('span');
        num.className = 'num';
        num.textContent = String(idx + 1);
        var txt = document.createElement('span');
        txt.className = 'txt';
        txt.textContent = c.text;
        b.appendChild(num);
        b.appendChild(txt);
        b.addEventListener('click', function () { choose(c, b); });
        elChoices.appendChild(b);
      });
    }
    lock = false;

    // 자동 발음 (음소거가 아니면)
    if (q.speakText && window.Speech) {
      if (speakTimer) clearTimeout(speakTimer);
      speakTimer = setTimeout(function () {
        if (openState && questions[qi] === q) Speech.auto(q.speakText, { lang: q.speakLang || 'en-US' });
      }, 380);
    }
  }

  function choose(c, btn) {
    if (lock) return;
    var q = questions[qi];
    if (!q) return;

    if (c.correct) {
      lock = true;
      btn.classList.add('is-correct');
      if (window.Sfx) Sfx.correct();
      if (elFeedback) {
        elFeedback.textContent = '정답이에요! 👏 ' + (q.explain || '');
        elFeedback.className = 'quiz-feedback';
      }
      // 정답 낱말을 한 번 더 또렷하게 들려준다
      if (q.answerSpeak && window.Speech) {
        Speech.say(q.answerSpeak, { lang: q.answerLang || q.speakLang || 'en-US' });
      }
      if (q._firstTry !== false && window.GameStats) GameStats.recordQuizCorrect(q.kind);
      correctCount += 1;
      renderDots();
      disableChoices();
      setTimeout(function () {
        if (!openState) return;
        if (correctCount >= 5) finish();
        else { qi += 1; renderQuestion(); }
      }, 780);
    } else {
      q._firstTry = false;
      btn.classList.add('is-wrong');
      if (window.Sfx) Sfx.wrong();
      if (window.Speech) {
        var sayIt = q.answerSpeak || q.speakText;
        if (sayIt) Speech.say(sayIt, { lang: q.answerLang || q.speakLang || 'en-US' });
      }
      if (elFeedback) {
        elFeedback.textContent = '아쉬워요! 정답은 “' + q.answerText + '”예요. 한 번 더!';
        elFeedback.className = 'quiz-feedback bad';
      }
      // 정답 보여 주기
      Array.prototype.forEach.call(elChoices.children, function (b) {
        if (b.dataset.correct === '1') b.classList.add('is-correct');
        else b.classList.add('is-dim');
        b.disabled = true;
      });
      setTimeout(function () {
        if (!openState) return;
        // 같은 문제를 다시 (보기 순서만 섞기)
        q.choices = window.Words ? window.Words.shuffle(q.choices) : (window.CoaLang ? CoaLang.shuffle(q.choices) : q.choices);
        if (elFeedback) { elFeedback.textContent = ''; elFeedback.className = 'quiz-feedback'; }
        renderQuestion();
      }, 1400);
    }
  }

  function disableChoices() {
    if (!elChoices) return;
    Array.prototype.forEach.call(elChoices.children, function (b) {
      b.disabled = true;
      if (b.dataset.correct !== '1') b.classList.add('is-dim');
    });
  }

  function finish() {
    var panel = document.querySelector('.quiz-panel');
    if (panel) panel.classList.add('is-done');
    if (window.GameStats) GameStats.recordQuizBonus();
    if (window.Store) Store.addBonus(1);
    if (window.Sfx) Sfx.charge();
    if (window.Confetti) window.Confetti(34);
    if (elBody) elBody.hidden = true;
    if (elDone) elDone.hidden = false;
    var n = $('quizDoneNote');
    if (n && window.Store) n.textContent = '오늘 남은 횟수 ' + Store.remaining() + '회';
    if (window.App && App.refresh) App.refresh();
  }

  window.Quiz = {
    init: init,
    open: open,
    close: close,
    setLang: setLang,
    lang: function () { return lang; },
    isOpen: function () { return openState; },
    _state: function () {
      var q = questions[qi] || null;
      return {
        open: openState, qi: qi, correct: correctCount, band: band, questions: Array.isArray(questions) ? questions.length : 0,
        lang: lang,
        kinds: questions.map(function (x) { return x ? x.kind : null; }),
        type: q ? q.type : null,
        speakText: q ? (q.speakText || null) : null,
        speakLang: q ? (q.speakLang || null) : null,
        answerSpeak: q ? (q.answerSpeak || null) : null,
        answerLang: q ? (q.answerLang || null) : null
      };
    }
  };
})();
