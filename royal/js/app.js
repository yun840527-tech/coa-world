/* ============================================================
   앱 부트스트랩 — 횟수·관리자·퀴즈·랭킹·토스트·컨페티
   (게임은 하나: 👑 코아 킹덤)
   ============================================================ */
(function () {
  'use strict';

  var GAME = 'royal';
  var adminUnlocked = false;
  var pinBuf = '';
  var newPinBuf = '';
  var pinStep = 1;
  var toastTimer = null;
  var lastEntry = null;
  var runSaved = false;

  function $(id) { return document.getElementById(id); }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

  var App = {};

  /* ---------------- 플레이어 & 랭킹 ---------------- */
  function playerNames() {
    var cur = window.Store ? Store.player() : '솜이';
    var names = (window.Ranking ? Ranking.players : ['솜이', '쭈니', '엄마', '아빠']).slice();
    if (names.indexOf(cur) < 0) names.push(cur);
    return { names: names, current: cur };
  }

  function renderPlayers() {
    if (!window.Store) return;
    var p = playerNames();
    Array.prototype.forEach.call(document.querySelectorAll('[data-picker]'), function (box) {
      box.innerHTML = '';
      p.names.forEach(function (n) {
        var b = document.createElement('button');
        b.type = 'button';
        b.dataset.name = n;
        b.textContent = n;
        if (n === p.current) b.className = 'is-on';
        b.addEventListener('click', function () { selectPlayer(n); });
        box.appendChild(b);
      });
      var add = document.createElement('button');
      add.type = 'button';
      add.className = 'chip-add';
      add.textContent = '✏️ 직접';
      add.addEventListener('click', openPlayerSheet);
      box.appendChild(add);
    });
    var rp = $('ryResultPlayer');
    if (rp) rp.textContent = p.current;
    renderPlayerSheet();
  }

  function renderPlayerSheet() {
    var box = $('playerSheetChips');
    if (!box || !window.Store) return;
    var p = playerNames();
    box.innerHTML = '';
    p.names.forEach(function (n) {
      var b = document.createElement('button');
      b.type = 'button';
      b.dataset.name = n;
      b.textContent = n;
      if (n === p.current) b.className = 'is-on';
      b.addEventListener('click', function () {
        selectPlayer(n);
        hideSheet('playerSheet');
      });
      box.appendChild(b);
    });
  }

  function selectPlayer(name) {
    if (!window.Store) return;
    var nm = Store.setPlayer(name);
    renderPlayers();
    if (window.Sfx) Sfx.tap();
    // 결과 화면에서 바꿨다면 방금 기록의 이름도 바꿔 준다
    if (lastEntry && window.Ranking) Ranking.rename(GAME, lastEntry.id, nm);
    var input = $('playerInput');
    if (input) input.value = '';
    Toast('이번엔 ' + nm + '!');
  }

  function openPlayerSheet() {
    hideSheet('limitSheet');
    renderPlayerSheet();
    var s = $('playerSheet');
    if (s) s.hidden = false;
    var input = $('playerInput');
    if (input) setTimeout(function () { input.focus(); }, 120);
  }

  function openRank() {
    hideSheet('limitSheet');
    hideSheet('playerSheet');
    renderRank();
    var s = $('rankSheet');
    if (s) s.hidden = false;
    if (window.Sfx) Sfx.tap();
  }

  function renderRank() {
    var listEl = $('rankList');
    var emptyEl = $('rankEmpty');
    if (!listEl || !window.Ranking) return;
    var rows = Ranking.top(GAME, 10);
    listEl.innerHTML = '';
    if (!rows.length) {
      if (emptyEl) emptyEl.hidden = false;
      return;
    }
    if (emptyEl) emptyEl.hidden = true;
    var medals = ['🥇', '🥈', '🥉'];
    rows.forEach(function (r) {
      var li = document.createElement('li');
      li.className = 'rank-item r' + r.rank;
      var p = r.date.split('-');
      li.innerHTML =
        '<span class="rank-no">' + (medals[r.rank - 1] || r.rank) + '</span>' +
        '<span class="rank-body"><span class="rank-name">' + escapeHTML(r.name) + '</span>' +
          '<span class="rank-date">' + (p[1] || '') + '/' + (p[2] || '') + ' 기록</span></span>' +
        '<span class="rank-score">' + r.score.toLocaleString('ko-KR') + '<small>점</small></span>';
      listEl.appendChild(li);
    });
  }

  function escapeHTML(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /** 한 판이 끝났을 때 랭킹에 등록 (게임 모듈에서 호출) */
  function finishRun(G) {
    if (!window.Ranking || !window.Store) return;
    if (runSaved) return;
    runSaved = true;
    var score = (G && G.score) || 0;
    if (score > 0) {
      var e = Ranking.add(GAME, Store.player(), score);
      if (e) lastEntry = e;
    }
    Store.setBest(GAME, score);
    refresh();
  }
  App.finishRun = finishRun;

  function onLevelClear(G) {
    if (window.Store && G) Store.setBest(GAME, G.score);
    refresh();
  }
  App.onLevelClear = onLevelClear;

  /* ---------------- 토스트 / 컨페티 ---------------- */
  function Toast(msg, ms) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-on');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, ms || 1900);
  }
  window.Toast = Toast;

  function Confetti(n) {
    var layer = $('confetti');
    if (!layer) return;
    var colors = ['#ffd166', '#ff8fa3', '#6ecf9b', '#7cb8e8', '#ffa23a', '#c9a7f0', '#f2703c'];
    n = n || 26;
    for (var i = 0; i < n; i++) {
      var piece = document.createElement('i');
      piece.className = 'confetti';
      piece.style.left = (Math.random() * 100) + '%';
      piece.style.top = '0';
      piece.style.background = colors[Math.floor(Math.random() * colors.length)];
      piece.style.setProperty('--dur', (1.1 + Math.random() * 1.2).toFixed(2) + 's');
      piece.style.setProperty('--delay', (Math.random() * 0.25).toFixed(2) + 's');
      piece.style.setProperty('--drift', (Math.random() * 120 - 60).toFixed(0) + 'px');
      piece.style.setProperty('--spin', (Math.random() * 900 - 200).toFixed(0) + 'deg');
      piece.style.width = (6 + Math.random() * 6).toFixed(0) + 'px';
      piece.style.height = (9 + Math.random() * 8).toFixed(0) + 'px';
      layer.appendChild(piece);
      (function (p) { setTimeout(function () { p.remove(); }, 2800); })(piece);
    }
  }
  window.Confetti = Confetti;

  /* ---------------- 횟수 갱신 ---------------- */
  function refresh() {
    var left = window.Store ? Store.remaining() : 0;
    var daily = window.Store ? Store.daily() : 3;
    var pl = $('playsLeft');
    var po = $('playsOf');
    var chip = $('playsChip');
    if (pl) pl.textContent = String(left);
    if (po) po.textContent = '/ ' + daily;
    if (chip) chip.classList.toggle('is-empty', left <= 0);

    if (window.Royal) Royal.updateIdleNote();

    var statUsed = $('statUsed');
    var statLeft = $('statLeft');
    if (statUsed) statUsed.textContent = (window.Store ? Store.used() : 0) + '회';
    if (statLeft) statLeft.textContent = left + '회';

    if (adminUnlocked && window.Report) Report.render();
  }
  App.refresh = refresh;

  function updateSoundBtns() {
    var sfxOn = window.Store ? Store.sfxOn() : true;
    var bgmOn = window.Store ? Store.bgmOn() : true;
    var sb = $('btnSfx');
    if (sb) {
      sb.textContent = sfxOn ? '🔊' : '🔇';
      sb.setAttribute('aria-label', sfxOn ? '효과음 끄기' : '효과음 켜기');
      sb.setAttribute('aria-pressed', sfxOn ? 'true' : 'false');
      sb.classList.toggle('is-off', !sfxOn);
    }
    var bb = $('btnBgm');
    if (bb) {
      bb.textContent = '🎵';
      bb.setAttribute('aria-label', bgmOn ? '배경음악 끄기' : '배경음악 켜기');
      bb.setAttribute('aria-pressed', bgmOn ? 'true' : 'false');
      bb.classList.toggle('is-off', !bgmOn);
    }
  }

  /* ---------------- 게임 시작 ---------------- */
  function requestStart() {
    if (!window.Store) return false;
    if (!window.Royal) {
      if (window.CoaFatal) window.CoaFatal('게임을 불러오지 못했어요 · 브라우저를 업데이트하거나 다시 열어 주세요');
      return false;
    }
    if (Store.remaining() <= 0) { showLimit(); return false; }
    if (!Store.consume()) { showLimit(); return false; }
    hideSheet('limitSheet');
    hideSheet('rankSheet');
    runSaved = false;
    lastEntry = null;
    if (window.Sfx) Sfx.unlock();
    if (window.Bgm && Store.bgmOn()) Bgm.setEnabled(true);
    if (window.GameStats) GameStats.recordPlay(GAME);
    if (window.Royal) Royal.start();
    refresh();
    return true;
  }
  App.requestStart = requestStart;

  function showLimit() {
    var s = $('limitSheet');
    if (!s) return;
    if (window.Sfx) Sfx.wrong();
    var d = $('limitDesc');
    if (d) {
      d.textContent = Store.remaining() > 0
        ? '한 번 더 놀 수 있어요!'
        : '문제를 풀면 한 번 더 놀 수 있어요!';
    }
    s.hidden = false;
  }

  /* ---------------- 시트 ---------------- */
  function hideSheet(id) {
    var el = $(id);
    if (el) el.hidden = true;
  }
  function closeAllSheets() {
    ['quizSheet', 'adminSheet', 'limitSheet', 'pinSheet', 'rankSheet', 'playerSheet'].forEach(hideSheet);
    if (window.Quiz && Quiz.isOpen()) Quiz.close();
    adminUnlocked = false;
  }

  /* ---------------- 관리자 ---------------- */
  function openAdmin() {
    adminUnlocked = false;
    pinBuf = '';
    var pinPad = $('adminPinPad');
    var body = $('adminBody');
    if (pinPad) pinPad.hidden = false;
    if (body) body.hidden = true;
    paintPinDots('adminPinDots', 0);
    var msg = $('adminPinMsg');
    if (msg) { msg.textContent = 'PIN 4자리를 눌러 주세요'; msg.className = 'pin-msg'; }
    var sheet = $('adminSheet');
    if (sheet) sheet.hidden = false;
    hideSheet('limitSheet');
  }

  function paintPinDots(id, n) {
    var dots = $(id);
    if (!dots) return;
    Array.prototype.forEach.call(dots.children, function (d, i) {
      d.classList.toggle('on', i < n);
    });
  }

  function pressAdminKey(key) {
    var msg = $('adminPinMsg');
    if (key === 'clear') { pinBuf = ''; paintPinDots('adminPinDots', 0); return; }
    if (key === 'back') { pinBuf = pinBuf.slice(0, -1); paintPinDots('adminPinDots', pinBuf.length); return; }
    if (!/^\d$/.test(key)) return;
    if (pinBuf.length >= 4) return;
    pinBuf += key;
    paintPinDots('adminPinDots', pinBuf.length);
    if (pinBuf.length === 4) {
      setTimeout(function () {
        if (window.Store && Store.checkPin(pinBuf)) {
          if (window.Sfx) Sfx.correct();
          adminUnlocked = true;
          pinBuf = '';
          var pad = $('adminPinPad');
          var body = $('adminBody');
          if (pad) pad.hidden = true;
          if (body) body.hidden = false;
          syncAdmin();
          if (window.Report) Report.render();
        } else {
          if (window.Sfx) Sfx.wrong();
          if (msg) { msg.textContent = 'PIN이 맞지 않아요. 다시 눌러 주세요'; msg.className = 'pin-msg bad'; }
          pinBuf = '';
          paintPinDots('adminPinDots', 0);
        }
      }, 120);
    }
  }

  /** 관리자 → 터치 진단 (다른 폰에서 열었을 때 상태를 그대로 볼 수 있게) */
  function showDiag() {
    if (!window.CoaDiag) { Toast('진단 정보를 읽을 수 없어요'); return; }
    var d = window.CoaDiag();
    var txt = '포인터 ' + (d.pointer ? 'O' : 'X') + ' · 터치 ' + (d.touch ? 'O' : 'X') +
      ' · 보드 ' + (d.boardRect ? d.boardRect.w + 'px' : '-') + ' · 오류 ' + (d.errors ? d.errors.length : 0) + '건';
    Toast(txt, 3600);
    try {
      var json = JSON.stringify(d);
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(json);
      if (window.console && console.log) console.log('[CoaDiag]', json);
    } catch (e) { /* 클립보드가 막힌 브라우저는 콘솔로만 */ }
  }

  function syncAdmin() {
    if (!window.Store) return;
    var s = Store.settings();
    var d = $('setDaily');
    var a = $('setAge');
    var hint = $('ageHint');
    var used = $('statUsed');
    var left = $('statLeft');
    if (d) d.textContent = String(s.daily);
    if (a) a.textContent = String(s.age);
    if (hint) hint.textContent = Store.ageBandLabel(s.age) + ' · 영어·수학 난이도';
    if (used) used.textContent = Store.used() + '회';
    if (left) left.textContent = Store.remaining() + '회';
    refresh();
  }

  function bumpSetting(kind, delta) {
    if (!window.Store) return;
    var s = Store.settings();
    if (kind === 'daily') {
      var v = clamp(s.daily + delta, 1, 20);
      if (v === s.daily) return;
      Store.setDaily(v);
    } else {
      var age = clamp(s.age + delta, 5, 13);
      if (age === s.age) return;
      Store.setAge(age);
    }
    if (window.Sfx) Sfx.tap();
    syncAdmin();
  }

  /* ---------------- PIN 변경 ---------------- */
  function openPinChange() {
    pinStep = 1;
    newPinBuf = '';
    paintPinDots('pinDots', 0);
    var msg = $('pinMsg');
    if (msg) { msg.textContent = '새 PIN 4자리를 입력해 주세요'; msg.className = 'pin-msg'; }
    var s = $('pinSheet');
    if (s) s.hidden = false;
  }

  function pressPinChangeKey(key) {
    var msg = $('pinMsg');
    if (key === 'clear') { newPinBuf = ''; paintPinDots('pinDots', 0); return; }
    if (key === 'back') { newPinBuf = newPinBuf.slice(0, -1); paintPinDots('pinDots', newPinBuf.length); return; }
    if (!/^\d$/.test(key)) return;
    if (newPinBuf.length >= 4) return;
    newPinBuf += key;
    paintPinDots('pinDots', newPinBuf.length);
    if (newPinBuf.length === 4) {
      setTimeout(function () {
        if (pinStep === 1) {
          pinStep = 2;
          window.__newPinFirst = newPinBuf;
          newPinBuf = '';
          paintPinDots('pinDots', 0);
          if (msg) { msg.textContent = '확인을 위해 한 번 더 입력해 주세요'; msg.className = 'pin-msg'; }
        } else {
          if (window.__newPinFirst === newPinBuf) {
            Store.setPin(newPinBuf);
            if (window.Sfx) Sfx.correct();
            hideSheet('pinSheet');
            Toast('PIN을 바꿨어요');
          } else {
            if (window.Sfx) Sfx.wrong();
            if (msg) { msg.textContent = 'PIN이 서로 달라요. 처음부터 다시!'; msg.className = 'pin-msg bad'; }
            pinStep = 1;
            newPinBuf = '';
            window.__newPinFirst = '';
            paintPinDots('pinDots', 0);
          }
        }
      }, 120);
    }
  }

  /* ---------------- 이벤트 연결 ---------------- */
  function wire() {
    var btnQuiz = $('btnQuiz');
    if (btnQuiz) btnQuiz.addEventListener('click', function () {
      if (window.Sfx) Sfx.tap();
      if (window.Quiz) Quiz.open();
    });

    var btnAdmin = $('btnAdmin');
    if (btnAdmin) btnAdmin.addEventListener('click', function () {
      if (window.Sfx) Sfx.tap();
      openAdmin();
    });

    var btnRank = $('btnRank');
    if (btnRank) btnRank.addEventListener('click', function () {
      if (window.Sfx) Sfx.tap();
      openRank();
    });

    Array.prototype.forEach.call(document.querySelectorAll('[data-open-rank]'), function (b) {
      b.addEventListener('click', function () {
        if (window.Sfx) Sfx.tap();
        openRank();
      });
    });

    Array.prototype.forEach.call(document.querySelectorAll('[data-change-player]'), function (b) {
      b.addEventListener('click', function () { openPlayerSheet(); });
    });

    var playerSave = $('playerSaveBtn');
    if (playerSave) playerSave.addEventListener('click', function () {
      var input = $('playerInput');
      var v = input ? input.value.trim() : '';
      if (!v) { if (input) input.focus(); return; }
      selectPlayer(v);
      hideSheet('playerSheet');
    });
    var playerInput = $('playerInput');
    if (playerInput) {
      playerInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); if (playerSave) playerSave.click(); }
      });
    }

    var btnSfx = $('btnSfx');
    if (btnSfx) btnSfx.addEventListener('click', function () {
      var on = !Store.sfxOn();
      Store.setSfx(on);
      if (window.Sfx) Sfx.setMuted(!on);
      if (!on && window.Speech) Speech.cancel();
      updateSoundBtns();
      if (on && window.Sfx) Sfx.pop();
      Toast(on ? '효과음을 켰어요' : '효과음을 껐어요', 1200);
    });

    var btnBgm = $('btnBgm');
    if (btnBgm) btnBgm.addEventListener('click', function () {
      var on = !Store.bgmOn();
      Store.setBgm(on);
      if (window.Bgm) Bgm.setEnabled(on);
      updateSoundBtns();
      if (on && window.Sfx) Sfx.pop();
      Toast(on ? '배경음악을 켰어요 🎵' : '배경음악을 껐어요', 1200);
    });

    var map = {
      ryStartBtn: function () { requestStart(); },
      ryRetryBtn: function () { requestStart(); },
      ryHomeBtn: function () { if (window.Royal) Royal.toIdle(); refresh(); },
      ryNextBtn: function () { if (window.Royal) Royal.nextLevel(); },
      ryClearHomeBtn: function () { if (window.Royal) Royal.toIdle(); refresh(); },
      adminDoneBtn: function () { hideSheet('adminSheet'); adminUnlocked = false; },
      adminResetBtn: function () {
        Store.resetToday();
        if (window.Sfx) Sfx.pop();
        Toast('오늘 횟수를 초기화했어요');
        syncAdmin();
      },
      adminChargeBtn: function () {
        Store.addBonus(1);
        if (window.Sfx) Sfx.charge();
        Toast('1회 충전! 🎉');
        syncAdmin();
      },
      adminPinChangeBtn: openPinChange,
      adminDiagBtn: showDiag,
      limitQuizBtn: function () { hideSheet('limitSheet'); if (window.Quiz) Quiz.open(); },
      limitAdminBtn: function () { hideSheet('limitSheet'); openAdmin(); },
      quizDoneBtn: function () { if (window.Quiz) Quiz.close(); refresh(); }
    };
    Object.keys(map).forEach(function (id) {
      var node = $(id);
      if (node) node.addEventListener('click', function () { if (window.Sfx) Sfx.tap(); map[id](); });
    });

    Array.prototype.forEach.call(document.querySelectorAll('[data-close]'), function (node) {
      node.addEventListener('click', function () {
        var which = node.dataset.close;
        if (which === 'quiz') { if (window.Quiz) Quiz.close(); }
        else if (which === 'admin') { hideSheet('adminSheet'); adminUnlocked = false; pinBuf = ''; }
        else if (which === 'limit') hideSheet('limitSheet');
        else if (which === 'pin') hideSheet('pinSheet');
        else if (which === 'rank') hideSheet('rankSheet');
        else if (which === 'player') hideSheet('playerSheet');
      });
    });

    var keys = $('adminKeys');
    if (keys) {
      Array.prototype.forEach.call(keys.querySelectorAll('button'), function (b) {
        b.addEventListener('click', function () {
          if (window.Sfx) Sfx.tap();
          pressAdminKey(b.dataset.key);
        });
      });
    }
    var pinKeys = $('pinKeys');
    if (pinKeys) {
      Array.prototype.forEach.call(pinKeys.querySelectorAll('button'), function (b) {
        b.addEventListener('click', function () {
          if (window.Sfx) Sfx.tap();
          pressPinChangeKey(b.dataset.key);
        });
      });
    }

    Array.prototype.forEach.call(document.querySelectorAll('[data-stepper] button'), function (b) {
      b.addEventListener('click', function () {
        bumpSetting(b.closest('[data-stepper]').dataset.stepper, Number(b.dataset.step));
      });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeAllSheets();
    });

    // 첫 터치에 오디오 잠금 해제 + 배경음악 시작 (포인터가 없는 브라우저는 터치로)
    var unlocked = false;
    function unlockOnce() {
      if (unlocked) return;
      unlocked = true;
      try {
        if (window.Sfx) { Sfx.setMuted(!Store.sfxOn()); Sfx.unlock(); }
        if (window.Bgm) Bgm.setEnabled(Store.bgmOn());
      } catch (e) { /* 소리는 실패해도 게임은 계속 */ }
      document.removeEventListener('pointerdown', unlockOnce);
      document.removeEventListener('touchstart', unlockOnce);
      document.removeEventListener('mousedown', unlockOnce);
    }
    document.addEventListener('pointerdown', unlockOnce);
    document.addEventListener('touchstart', unlockOnce, { passive: true });
    document.addEventListener('mousedown', unlockOnce);

    window.addEventListener('coa:state-updated', function () { refresh(); });
    window.addEventListener('coa:stats-updated', function () { if (adminUnlocked && window.Report) Report.render(); });
    window.addEventListener('coa:ranking-updated', function () {
      var s = $('rankSheet');
      if (s && !s.hidden) renderRank();
    });

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && window.Store) {
        if (Store.checkDate()) Toast('새로운 하루! 놀이 횟수가 채워졌어요');
        refresh();
      }
    });
  }

  /* ---------------- 부트 ---------------- */
  function safe(label, fn) {
    try { fn(); } catch (e) {
      if (window.console && console.warn) console.warn('[boot] ' + label, e);
      if (window.CoaDiagNote) window.CoaDiagNote('boot:' + label, (e && e.message) || e);
    }
  }

  function boot() {
    safe('sound', function () {
      if (window.Sfx) Sfx.setMuted(!Store.sfxOn());
      if (window.Bgm) Bgm.enabled = Store.bgmOn();
      updateSoundBtns();
    });
    safe('royal', function () { if (window.Royal) Royal.init(); });
    safe('quiz', function () { if (window.Quiz) Quiz.init(); });
    safe('report', function () { if (window.Report) Report.init(); });
    safe('wire', wire);
    safe('players', renderPlayers);
    safe('refresh', refresh);
    // 게임 스크립트가 통째로 실패한 경우 — 조용히 멈추지 않고 알려 준다
    if (!window.Royal && window.CoaFatal) {
      window.CoaFatal('게임을 불러오지 못했어요 · 브라우저를 업데이트하거나 다시 열어 주세요');
    }
  }

  window.App = App;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
