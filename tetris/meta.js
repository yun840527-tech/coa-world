/* 🐶 코아 블럭 — 메타 기능: 하루 플레이 횟수 · 관리자 모드 · 영어/수학 퀴즈 충전 · 영어 발음
 * game.js 보다 먼저 로드되어 window.CoaMeta 를 제공한다.
 */
(function () {
  'use strict';

  const KEY_PLAYS = 'coa-tetris-plays';
  const KEY_ADMIN = 'coa-tetris-admin';
  const KEY_MUTE = 'coa-tetris-muted';
  const KEY_STATS = 'coa-tetris-stats';
  const STATS_KEEP_DAYS = 30;
  const DEBUG = new URLSearchParams(location.search).has('debug');
  const QUIZ_N = 5;
  const AGE_MIN = 5;
  const AGE_MAX = 13;
  const DEFAULT_ADMIN = { pin: '5927', base: 3, age: 10 };

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  function shuffle(a) {
    const arr = a.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /* ───────────── 저장 ───────────── */
  function todayStr() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  const Meta = {
    admin: { ...DEFAULT_ADMIN },
    plays: { date: todayStr(), used: 0, bonus: 0 },

    load() {
      try {
        const a = JSON.parse(localStorage.getItem(KEY_ADMIN) || 'null');
        if (a && typeof a === 'object') {
          this.admin = {
            pin: /^\d{4}$/.test(a.pin || '') ? a.pin : DEFAULT_ADMIN.pin,
            base: clampInt(a.base, 1, 20, DEFAULT_ADMIN.base),
            age: clampInt(a.age, AGE_MIN, AGE_MAX, DEFAULT_ADMIN.age),
          };
        }
      } catch (e) {}
      try {
        const p = JSON.parse(localStorage.getItem(KEY_PLAYS) || 'null');
        if (p && p.date === todayStr()) {
          this.plays = {
            date: p.date,
            used: clampInt(p.used, 0, 999, 0),
            bonus: clampInt(p.bonus, 0, 999, 0),
          };
        } else {
          this.plays = { date: todayStr(), used: 0, bonus: 0 };
          this.savePlays();
        }
      } catch (e) {
        this.plays = { date: todayStr(), used: 0, bonus: 0 };
      }
    },
    savePlays() {
      try { localStorage.setItem(KEY_PLAYS, JSON.stringify(this.plays)); } catch (e) {}
    },
    saveAdmin() {
      try { localStorage.setItem(KEY_ADMIN, JSON.stringify(this.admin)); } catch (e) {}
    },
    /** 날짜가 바뀌었으면 자동 초기화 (자정 넘김 대응) */
    rollover() {
      if (this.plays.date !== todayStr()) {
        this.plays = { date: todayStr(), used: 0, bonus: 0 };
        this.savePlays();
        return true;
      }
      return false;
    },
    total() { return this.admin.base + this.plays.bonus; },
    remaining() { this.rollover(); return Math.max(0, this.total() - this.plays.used); },
    consumePlay() {
      this.rollover();
      if (this.remaining() <= 0) { this.refresh(); return false; }
      this.plays.used += 1;
      this.savePlays();
      Stats.addPlay();
      this.refresh();
      return true;
    },
    addPlay(n) {
      this.rollover();
      this.plays.bonus += (n || 1);
      this.savePlays();
      this.refresh();
    },
    resetToday() {
      this.plays.date = todayStr();
      this.plays.used = 0;
      this.savePlays();
      this.refresh();
    },
    level() { return ageLevel(this.admin.age); },
    refresh() {
      this.rollover();
      const left = this.remaining();
      const total = this.total();
      const chip = $('#btn-plays');
      $('#plays-left').textContent = String(left);
      $('#plays-max').textContent = String(total);
      chip.classList.toggle('empty', left <= 0);
      chip.title = left > 0 ? `오늘 남은 플레이 ${left}회` : '오늘 횟수를 다 썼어요 — 퀴즈로 +1회';

      const start = $('#btn-start');
      const quizStart = $('#btn-quiz-start');
      if (start) {
        start.disabled = left <= 0;
        start.textContent = left <= 0 ? '오늘 횟수를 다 썼어요' : '시작하기';
      }
      if (quizStart) quizStart.hidden = left > 0;
      const restart = $('#btn-restart');
      const quizOver = $('#btn-quiz-over');
      if (restart) {
        restart.disabled = left <= 0;
        restart.textContent = left <= 0 ? '오늘 횟수를 다 썼어요' : '다시 도전';
      }
      if (quizOver) quizOver.hidden = left > 0;
      const overMsg = $('#over-msg');
      if (overMsg && left <= 0 && $('#overlay') && $('#overlay').dataset.screen === 'over') {
        overMsg.textContent = '오늘 횟수를 다 썼어요. 문제를 풀고 +1회 받아요 📚';
      }

      const sp = $('#start-plays'), spm = $('#start-plays-max');
      if (sp) sp.textContent = String(left);
      if (spm) spm.textContent = String(total);
      const op = $('#over-plays'), opm = $('#over-plays-max');
      if (op) op.textContent = String(left);
      if (opm) opm.textContent = String(total);

      const qa = $('#quiz-age');
      if (qa) qa.textContent = this.admin.age + '세';
      const ad = $('#adm-age');
      if (ad) ad.textContent = this.admin.age + '세';
    },
  };


  /* ───────────── 활동 통계 ───────────── */
  const WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];
  function dateLabel(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return `${m}/${d} ${WEEKDAY[dt.getDay()]}`;
  }
  function fmtNum(n) {
    try { return Number(n).toLocaleString('ko-KR'); } catch (e) { return String(n); }
  }

  const Stats = {
    days: {},
    load() {
      try {
        const raw = JSON.parse(localStorage.getItem(KEY_STATS) || 'null');
        this.days = {};
        if (raw && raw.days && typeof raw.days === 'object') {
          for (const k of Object.keys(raw.days)) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) continue;
            this.days[k] = this.norm(raw.days[k]);
          }
        }
      } catch (e) { this.days = {}; }
      this.prune();
    },
    norm(d) {
      const o = d && typeof d === 'object' ? d : {};
      return {
        plays: clampInt(o.plays, 0, 99999, 0),
        bestScore: clampInt(o.bestScore, 0, 99999999, 0),
        bestRound: clampInt(o.bestRound, 0, 999, 0),
        quizSolved: clampInt(o.quizSolved, 0, 99999, 0),
        quizCorrect: clampInt(o.quizCorrect, 0, 99999, 0),
        charges: clampInt(o.charges, 0, 99999, 0),
      };
    },
    save() {
      try { localStorage.setItem(KEY_STATS, JSON.stringify({ version: 1, days: this.days })); } catch (e) {}
    },
    prune() {
      const keys = Object.keys(this.days).sort();
      const drop = keys.slice(0, Math.max(0, keys.length - STATS_KEEP_DAYS));
      drop.forEach((k) => delete this.days[k]);
    },
    entry(dateStr) {
      const k = dateStr || todayStr();
      if (!this.days[k]) this.days[k] = this.norm({});
      return this.days[k];
    },
    addPlay() { this.entry().plays += 1; this.save(); },
    recordGame(score, round) {
      const d = this.entry();
      if (score > d.bestScore) d.bestScore = score;
      if (round > d.bestRound) d.bestRound = round;
      this.save();
    },
    addQuiz(correct) {
      const d = this.entry();
      d.quizSolved += 1;
      if (correct) d.quizCorrect += 1;
      this.save();
    },
    addCharge() { this.entry().charges += 1; this.save(); },
    view(dateStr) {
      const k = dateStr || todayStr();
      const d = this.days[k] || this.norm({});
      return {
        date: k,
        plays: d.plays,
        bestScore: d.bestScore,
        bestRound: d.bestRound,
        quiz: {
          solved: d.quizSolved,
          correct: d.quizCorrect,
          accuracy: d.quizSolved ? Math.round((d.quizCorrect / d.quizSolved) * 100) : 0,
        },
        charges: d.charges,
      };
    },
    week(n) {
      const out = [];
      const days = n || 7;
      const now = new Date();
      for (let i = days - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const p = (x) => String(x).padStart(2, '0');
        out.push(this.view(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`));
      }
      return out;
    },
    all() { return Object.keys(this.days).sort().map((k) => this.view(k)); },
    totals() {
      const t = { plays: 0, bestScore: 0, bestRound: 0, quizSolved: 0, quizCorrect: 0, charges: 0, days: 0 };
      for (const k of Object.keys(this.days)) {
        const d = this.days[k];
        if (!d.plays && !d.quizSolved && !d.charges) continue;
        t.days += 1;
        t.plays += d.plays;
        t.bestScore = Math.max(t.bestScore, d.bestScore);
        t.bestRound = Math.max(t.bestRound, d.bestRound);
        t.quizSolved += d.quizSolved;
        t.quizCorrect += d.quizCorrect;
        t.charges += d.charges;
      }
      t.quizAccuracy = t.quizSolved ? Math.round((t.quizCorrect / t.quizSolved) * 100) : 0;
      return t;
    },
  };

  function clampInt(v, min, max, dflt) {
    const n = parseInt(v, 10);
    if (!Number.isFinite(n)) return dflt;
    return Math.max(min, Math.min(max, n));
  }

  /* ───────────── 플레이어 · 가족 랭킹 (Top 10) ───────────── */
  const KEY_RANK = 'coa-tetris-rankings';
  const KEY_PLAYER = 'coa-tetris-player';
  const RANK_MAX = 10;
  const QUICK_PLAYERS = ['솜이', '쭈니', '엄마', '아빠'];
  const DEFAULT_PLAYER = '플레이어';

  function cleanName(raw) {
    let s = String(raw == null ? '' : raw)
      .replace(/[<>]/g, '')
      .replace(/[\u0000-\u001f\u007f]/g, ' ')
      .trim();
    s = s.replace(/\s+/g, ' ');
    return Array.from(s).slice(0, 10).join('');
  }

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
  }

  function shortDate(dateStr) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
    if (!m) return '–';
    return `${Number(m[2])}.${Number(m[3])}`;
  }

  function rankSort(a, b) {
    if (b.score !== a.score) return b.score - a.score;
    if (b.round !== a.round) return b.round - a.round;
    return a.ts - b.ts;
  }

  function normRank(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const name = cleanName(raw.name);
    const score = clampInt(raw.score, 0, 99999999, -1);
    if (!name || score < 0) return null;
    return {
      id: typeof raw.id === 'string' && raw.id ? raw.id : 'r' + Math.random().toString(36).slice(2, 9),
      name,
      score,
      round: clampInt(raw.round, 1, 999, 1),
      date: /^\d{4}-\d{2}-\d{2}$/.test(String(raw.date || '')) ? String(raw.date) : todayStr(),
      ts: Number.isFinite(raw.ts) ? Math.max(0, Math.round(raw.ts)) : 0,
    };
  }

  const Players = {
    cur: '',
    load() {
      try { this.cur = cleanName(localStorage.getItem(KEY_PLAYER) || ''); } catch (e) { this.cur = ''; }
    },
    save() {
      try { localStorage.setItem(KEY_PLAYER, this.cur); } catch (e) {}
    },
    get() { return this.cur || DEFAULT_PLAYER; },
    isQuick() { return QUICK_PLAYERS.indexOf(this.cur) >= 0; },
    set(name) {
      this.cur = cleanName(name);
      this.save();
      syncPickers();
      const who = $('#over-who');
      if (who) who.innerHTML = `<b>${escHtml(this.get())}</b> 기록`;
      return this.get();
    },
  };

  const Rank = {
    entries: [],
    load() {
      try {
        const raw = JSON.parse(localStorage.getItem(KEY_RANK) || 'null');
        const list = Array.isArray(raw) ? raw : (raw && Array.isArray(raw.entries) ? raw.entries : []);
        this.entries = list.map(normRank).filter(Boolean).slice(0, 200);
      } catch (e) { this.entries = []; }
      this.trim();
      return this.entries;
    },
    save() {
      try { localStorage.setItem(KEY_RANK, JSON.stringify({ version: 1, entries: this.entries })); } catch (e) {}
    },
    trim() {
      this.entries = this.entries.slice().sort(rankSort).slice(0, RANK_MAX);
    },
    list() { return this.entries.slice().sort(rankSort); },
    add(name, score, round) {
      this.load();
      const entry = {
        id: 'r' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36),
        name: cleanName(name) || DEFAULT_PLAYER,
        score: clampInt(score, 0, 99999999, 0),
        round: clampInt(round, 1, 999, 1),
        date: todayStr(),
        ts: Date.now(),
      };
      this.entries.push(entry);
      this.trim();
      this.save();
      const idx = this.list().findIndex((e) => e.id === entry.id);
      return { entry, rank: idx >= 0 ? idx + 1 : 0, list: this.list() };
    },
    clear() { this.entries = []; this.save(); },
    replace(list) {
      this.entries = (Array.isArray(list) ? list : []).map(normRank).filter(Boolean);
      this.trim();
      this.save();
      return this.list();
    },
  };

  function syncPickers() {
    const cur = Players.cur;
    $$('.who-picks button').forEach((b) => {
      const on = b.dataset.player === cur;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    $$('.who-input').forEach((inp) => {
      if (document.activeElement === inp) return;
      inp.value = cur && !Players.isQuick() ? cur : '';
    });
    $$('[data-who-now]').forEach((el) => { el.textContent = Players.get(); });
  }

  function wirePlayerPickers() {
    $$('.who').forEach((box) => {
      const inp = box.querySelector('.who-input');
      box.querySelectorAll('.who-picks button').forEach((b) => {
        b.addEventListener('click', () => {
          Players.set(b.dataset.player);
          if (inp) { inp.value = ''; inp.blur(); }
        });
      });
      if (!inp) return;
      inp.addEventListener('input', () => { Players.set(inp.value); });
      inp.addEventListener('blur', () => { syncPickers(); });
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); inp.blur(); }
        else if (e.key === 'Escape') { inp.value = ''; Players.set(''); inp.blur(); }
        else if (e.key !== 'Tab') e.stopPropagation();
      });
    });
  }

  function renderRanks(highlightId) {
    const list = Rank.list();
    const rows = list.map((e, i) => {
      const pos = i + 1;
      const me = highlightId && e.id === highlightId ? ' class="me"' : '';
      return `<tr${me}>` +
        `<td class="rk-pos">${pos <= 3 ? ['🥇', '🥈', '🥉'][pos - 1] : pos}</td>` +
        `<td class="rk-name" title="${escHtml(e.name)}">${escHtml(e.name)}</td>` +
        `<td>${fmtNum(e.score)}</td>` +
        `<td>R${e.round}</td>` +
        `<td title="${escHtml(e.date)}">${shortDate(e.date)}</td>` +
        `</tr>`;
    }).join('');
    const html = list.length
      ? `<table class="rk-table">` +
        `<thead><tr><th>순위</th><th>이름</th><th>점수</th><th>라운드</th><th>날짜</th></tr></thead>` +
        `<tbody>${rows}</tbody></table>`
      : `<p class="rk-empty">아직 기록이 없어요 🐾<br>첫 판을 플레이해 보세요!</p>`;
    $$('[data-rank-board]').forEach((el) => { el.innerHTML = html; });
    return list;
  }

  function setOverRank(info) {
    const el = $('#over-rank');
    if (!el) return;
    el.classList.remove('top', 'none');
    const rank = info && info.rank ? info.rank : 0;
    if (rank === 1) { el.textContent = '🥇 1위! 최고 기록'; el.classList.add('top'); }
    else if (rank > 1) { el.textContent = `🏆 ${rank}위 등록`; el.classList.add('top'); }
    else if (!info || info.skipped) { el.textContent = '점수를 내면 올라가요'; el.classList.add('none'); }
    else { el.textContent = `아쉽게 ${RANK_MAX}위 밖`; el.classList.add('none'); }
  }

  function openRank() {
    renderRanks(null);
    openModal('modal-rank');
  }

  /* ───────────── 나이 → 난이도 ───────────── */
  const AGE_BANDS = [
    { min: 5, max: 7, level: 1, label: '유치·초1 입문', desc: '한 자리 덧셈·뺄셈, 알파벳과 기초 동물·과일·색깔 영단어' },
    { min: 8, max: 9, level: 2, label: '초1~2', desc: '받아올림 두 자리 덧셈·뺄셈, 쉬운 구구단, 숫자·인사·생활 영단어' },
    { min: 10, max: 11, level: 3, label: '초3~4', desc: '구구단 전체, 두 자리 곱셈·나눗셈, 동사·형용사·문장 빈칸' },
    { min: 12, max: 13, level: 4, label: '초5~6', desc: '혼합 계산, 두 자리 곱셈·나눗셈, 분수·비율, 중등 기초 영단어·문법' },
  ];
  function ageBand(age) {
    for (const b of AGE_BANDS) if (age >= b.min && age <= b.max) return b;
    return AGE_BANDS[2];
  }
  function ageLevel(age) { return ageBand(age).level; }

  /* ───────────── 문제 생성: 수학 ───────────── */
  function numQ(text, answer, spread) {
    const set = new Set([String(answer)]);
    let guard = 0;
    while (set.size < 4 && guard++ < 80) {
      const off = rnd(1, spread) * (Math.random() < 0.5 ? -1 : 1);
      let v = answer + off;
      if (v < 0) v = Math.abs(v) + 1;
      if (v === answer) continue;
      set.add(String(v));
    }
    while (set.size < 4) set.add(String(answer + set.size * 3));
    const choices = shuffle(Array.from(set));
    return { q: text, choices, answer: choices.indexOf(String(answer)) };
  }

  function mathQ(level) {
    if (level === 1) {
      const k = pick(['add', 'sub', 'word', 'word']);
      if (k === 'add') { const a = rnd(1, 9), b = rnd(1, 10 - a); return numQ(`${a} + ${b} = ?`, a + b, 5); }
      if (k === 'sub') { const a = rnd(2, 10), b = rnd(1, a); return numQ(`${a} − ${b} = ?`, a - b, 4); }
      const a = rnd(2, 7), b = rnd(1, 9 - a);
      return numQ(`사탕 ${a}개와 ${b}개를 합치면 모두 몇 개일까요?`, a + b, 5);
    }
    if (level === 2) {
      const k = pick(['add', 'sub', 'mul', 'word']);
      if (k === 'add') {
        let a, b, guard = 0;
        do { a = rnd(12, 78); b = rnd(12, 78); } while ((a % 10) + (b % 10) < 10 && guard++ < 60);
        return numQ(`${a} + ${b} = ?`, a + b, 12);
      }
      if (k === 'sub') { const a = rnd(31, 98); const b = rnd(12, a - 10); return numQ(`${a} − ${b} = ?`, a - b, 12); }
      if (k === 'mul') { const a = rnd(2, 5), b = rnd(2, 9); return numQ(`${a} × ${b} = ?`, a * b, 9); }
      const a = rnd(13, 45), b = rnd(11, 30);
      return numQ(`연필 ${a}자루와 ${b}자루가 있습니다. 모두 몇 자루일까요?`, a + b, 12);
    }
    if (level === 3) {
      const k = pick(['mul', 'mul2', 'div', 'word']);
      if (k === 'mul') { const a = rnd(2, 9), b = rnd(2, 9); return numQ(`${a} × ${b} = ?`, a * b, 12); }
      if (k === 'mul2') { const a = rnd(12, 29), b = rnd(2, 9); return numQ(`${a} × ${b} = ?`, a * b, Math.max(9, Math.round(a * b * 0.12))); }
      if (k === 'div') { const b = rnd(3, 9), q = rnd(3, 12); return numQ(`${b * q} ÷ ${b} = ?`, q, 6); }
      const b = rnd(3, 8), q = rnd(4, 12);
      return numQ(`사탕 ${b * q}개를 ${b}명이 똑같이 나누면 한 명당 몇 개일까요?`, q, 6);
    }
    const k = pick(['mixed', 'mulBig', 'divBig', 'fraction', 'ratio', 'fracAdd']);
    if (k === 'mixed') { const a = rnd(12, 29), b = rnd(11, 29), c = rnd(2, 9); return numQ(`(${a} + ${b}) × ${c} = ?`, (a + b) * c, Math.max(15, Math.round((a + b) * c * 0.12))); }
    if (k === 'mulBig') { const a = rnd(12, 29), b = rnd(11, 29); return numQ(`${a} × ${b} = ?`, a * b, Math.max(20, Math.round(a * b * 0.1))); }
    if (k === 'divBig') { const b = rnd(4, 9), q = rnd(4, 15); return numQ(`${b * q} ÷ ${b} = ?`, q, 8); }
    if (k === 'fraction') {
      const d = pick([2, 3, 4, 5, 6]);
      const n = rnd(2, 6);
      return numQ(`전체 ${d * n}개 중 1/${d}은 몇 개일까요?`, n, 6);
    }
    if (k === 'ratio') {
      const a = rnd(2, 5), b = rnd(2, 6), m = rnd(2, 6);
      return numQ(`사탕과 초콜릿의 비가 ${a} : ${b}입니다. 사탕이 ${a * m}개일 때 초콜릿은 몇 개일까요?`, b * m, Math.max(4, b * m));
    }
    // 같은 분모 분수 덧셈
    const d = rnd(3, 9), a = rnd(1, d - 2), b = rnd(1, d - 1 - a);
    const ans = `${a + b}/${d}`;
    const raw = [
      `${a + b}/${d * 2}`, `${a + b + 1}/${d}`, `${Math.max(1, a + b - 1)}/${d}`,
    ];
    const choices = shuffle([ans, ...raw.slice(0, 3)]);
    return { q: `${a}/${d} + ${b}/${d} = ?`, choices, answer: choices.indexOf(ans) };
  }

  /* ───────────── 문제 생성: 영어 (문제 은행 120+ × 4단계 · 중복 방지 큐) ───────────── */
  const EN_DECK_KEY = 'coa-tetris-en-deck';
  const enPoolCache = {};

  function enBank() {
    const B = (typeof window !== 'undefined' && window.CoaEnBank) || {};
    return {
      version: B.version || 1,
      words: B.words || {}, plural: B.plural || {}, opposite: B.opposite || {},
      blank: B.blank || {}, prep: B.prep || {}, sentence: B.sentence || {}, tense: B.tense || {},
    };
  }

  /**
   * 한 난이도(level)의 문제 목록. 항목마다 고유 id가 있어 '한 바퀴' 중복을 셀 수 있다.
   * 각 항목: { id, type, q, ans, speak, pool }  ← pool은 오답 후보들
   */
  /** 받침에 맞는 목적격 조사 — ‘쟁반’을 / ‘사과’를 */
  function josaRo(word) {
    const t = String(word || '').trim();
    const c = t.charCodeAt(t.length - 1);
    if (c >= 0xAC00 && c <= 0xD7A3) return ((c - 0xAC00) % 28) ? '을' : '를';
    return '를';
  }

  function enPool(level) {
    const key = String(level);
    if (enPoolCache[key]) return enPoolCache[key];
    const B = enBank();
    const list = (v) => (Array.isArray(v) ? v : []);
    const words = list(B.words[key]);
    const enAll = words.map((w) => w[0]);
    const koAll = words.map((w) => w[1]);
    const plurals = list(B.plural[key]);
    const pluralForms = plurals.map((p) => p[1]);
    const opposites = list(B.opposite[key]);
    const oppositeWords = opposites.reduce((acc, p) => acc.concat(p), []);
    const sentences = list(B.sentence[key]);
    const enSentences = sentences.map((s) => s[1]);
    const tenses = list(B.tense[key]);
    const pastForms = tenses.map((t) => t[1]);
    const tenseLabel = Number(level) >= 4 ? '과거분사형' : '과거형';
    const out = [];

    words.forEach(([en, ko]) => {
      out.push({ id: `w${key}:${en}:e`, type: 'word', q: `‘${ko}’${josaRo(ko)} 영어로 하면?`, ans: en, speak: en, pool: enAll });
      out.push({ id: `w${key}:${en}:k`, type: 'word', q: `‘${en}’의 뜻은?`, ans: ko, speak: en, pool: koAll });
    });
    plurals.forEach(([one, many]) => {
      out.push({ id: `p${key}:${one}`, type: 'plural', q: `‘${one}’의 복수형은?`, ans: many, speak: `${one}, ${many}`, pool: pluralForms });
    });
    opposites.forEach(([a, b]) => {
      out.push({ id: `o${key}:${a}`, type: 'opposite', q: `‘${a}’의 반대말은?`, ans: b, speak: a, pool: enAll.concat(oppositeWords) });
    });
    list(B.blank[key]).forEach((g, i) => {
      out.push({ id: `b${key}:${i}`, type: 'blank', q: g.s, ans: g.a, speak: g.s.replace('___', g.a), pool: [g.a].concat(g.w || []) });
    });
    list(B.prep[key]).forEach((g, i) => {
      out.push({ id: `r${key}:${i}`, type: 'prep', q: g.s, ans: g.a, speak: g.s.replace('___', g.a), pool: [g.a].concat(g.w || []) });
    });
    sentences.forEach(([ko, en], i) => {
      out.push({ id: `s${key}:${i}`, type: 'sentence', q: `‘${ko}’${josaRo(ko)} 영어로 하면?`, ans: en, speak: en, pool: enSentences });
    });
    tenses.forEach(([base, form]) => {
      out.push({ id: `t${key}:${base}`, type: 'tense', q: `동사 ‘${base}’의 ${tenseLabel}은?`, ans: form, speak: form, pool: pastForms });
    });

    enPoolCache[key] = out;
    return out;
  }

  /* 문제 은행 규모 (관리자 리포트·디버그용) */
  function enBankInfo() {
    const info = {};
    [1, 2, 3, 4].forEach((lv) => {
      const pool = enPool(lv);
      const types = {};
      pool.forEach((p) => { types[p.type] = (types[p.type] || 0) + 1; });
      info[lv] = { total: pool.length, types };
    });
    return info;
  }

  /* ── 중복 방지 큐: 한 단계의 모든 문제를 섞어 큐에 넣고 하나씩 꺼낸다.
        큐가 비면(=한 바퀴 완주) 다시 섞어 새 바퀴를 시작한다. ── */
  function enDeckLoad() {
    try {
      const raw = localStorage.getItem(EN_DECK_KEY);
      const obj = raw ? JSON.parse(raw) : null;
      if (obj && obj.v === 1 && obj.decks && typeof obj.decks === 'object') return obj;
    } catch (e) { /* 저장소를 못 쓰면 메모리 큐로 */ }
    return null;
  }
  let enDeckMemory = { v: 1, decks: {} };
  function enDeckStore() {
    const fromDisk = enDeckLoad();
    return fromDisk || enDeckMemory;
  }
  function enDeckSave(obj) {
    enDeckMemory = obj;
    try { localStorage.setItem(EN_DECK_KEY, JSON.stringify(obj)); } catch (e) { /* 무시 */ }
  }

  function enPoolSig(level, pool) {
    return `${enBank().version}:${pool.length}:${pool.length ? pool[0].id : ''}:${pool.length ? pool[pool.length - 1].id : ''}`;
  }

  /** 큐에서 다음 문제 id를 꺼낸다 (한 바퀴 전에는 같은 문제가 나오지 않는다). */
  function enNextId(level) {
    const pool = enPool(level);
    if (!pool.length) return null;
    const store = enDeckStore();
    const key = String(level);
    const sig = enPoolSig(level, pool);
    let d = store.decks[key];
    if (!d || d.sig !== sig || !Array.isArray(d.queue)) d = { sig, queue: [], last: null, cycle: 0 };
    if (!d.queue.length) {
      // 섞은 결과를 반드시 큐에 넣는다(예전에는 반환값을 버려 은행 순서 그대로 출제됐다)
      const ids = shuffle(pool.map((p) => p.id));
      // 바퀴 경계에서 직전 문제가 곧바로 다시 나오지 않게
      if (d.last && ids.length > 1 && ids[0] === d.last) {
        const t = ids[0]; ids[0] = ids[1]; ids[1] = t;
      }
      d.queue = ids;
      d.cycle = (d.cycle || 0) + 1;
    }
    const id = d.queue.shift();
    d.last = id;
    store.decks[key] = d;
    enDeckSave(store);
    return id;
  }

  function enDeckInfo(level) {
    const key = String(level);
    const store = enDeckStore();
    const d = store.decks[key];
    const pool = enPool(level);
    return {
      pool: pool.length,
      left: d && Array.isArray(d.queue) ? d.queue.length : pool.length,
      cycle: d ? d.cycle || 0 : 0,
      sig: d ? d.sig : null,
    };
  }

  /** 정답 + 서로 다른 오답 3개를 섞어 선택지를 만든다. */
  function enChoicesFor(item) {
    const ans = String(item.ans);
    const set = new Set([ans]);
    const cand = (item.pool || []).filter((v) => typeof v === 'string' && v && v !== ans);
    let guard = 0;
    while (set.size < 4 && cand.length && guard++ < 400) {
      set.add(cand[Math.floor(Math.random() * cand.length)]);
    }
    const choices = shuffle(Array.from(set));
    return { choices, answer: choices.indexOf(ans) };
  }

  function englishQ(level) {
    const pool = enPool(level);
    if (!pool.length) return null;
    const id = enNextId(level);
    const item = (id && pool.find((p) => p.id === id)) || pick(pool);
    const { choices, answer } = enChoicesFor(item);
    return { q: item.q, choices, answer, speak: item.speak, speakLang: 'en-US', subject: 'english', id: item.id, kind: item.type };
  }

  /* ── 다국어 문제 (일본어·중국어·독일어·한국어) — 코아 다국어 학습 은행 ── */
  const LANG_SUBJECT = {
    japanese: { code: 'ja', name: '일본어' },
    chinese: { code: 'zh', name: '중국어' },
    german: { code: 'de', name: '독일어' },
    korean: { code: 'ko', name: '한국어' },
  };

  function langQ(subject, level) {
    const meta = LANG_SUBJECT[subject];
    if (!meta || !window.CoaLang) return null;
    const band = Math.max(0, Math.min(3, (Number(level) || 1) - 1));
    const lq = window.CoaLang.quiz(meta.code, band);
    if (!lq) return null;
    const choices = lq.choices.map((c) => c.text);
    const answer = lq.choices.findIndex((c) => c.correct);
    const prompt = String(lq.promptHTML).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, ' ')
      .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{2B00}-\u{2BFF}]/gu, ' ')
      .replace(/\s+/g, ' ').trim();
    return {
      q: prompt, choices, answer,
      speak: lq.speakText || lq.answerSpeak || null,
      speakLang: lq.speakLang || lq.answerLang || window.CoaLang.langMeta(meta.code).speech,
      subject,
      kind: lq.type,
      lang: meta.code,
      answerSpeak: lq.answerSpeak || null,
      answerLang: lq.answerLang || null,
    };
  }

  function makeQuestions(subject, level) {
    const out = [];
    const seen = new Set();
    let guard = 0;
    const SUBS = ['english', 'japanese', 'chinese', 'german', 'korean', 'math'];
    while (out.length < QUIZ_N && guard++ < 500) {
      const s = subject === 'mixed' ? SUBS[Math.floor(Math.random() * SUBS.length)] : subject;
      const q = s === 'math' ? mathQ(level) : (s === 'english' ? englishQ(level) : langQ(s, level));
      if (!q) {
        // 그 언어 문제가 없으면 수학으로 대체
        const alt = mathQ(level);
        alt.subject = 'math';
        if (!seen.has(alt.q)) { seen.add(alt.q); out.push(alt); }
        continue;
      }
      if (seen.has(q.q)) continue;
      seen.add(q.q);
      out.push(q);
    }
    return out;
  }

  /* ───────────── 영어 발음 (Web Speech API) ─────────────
     안드로이드 크롬 · 삼성 인터넷 · 인앱 웹뷰 대응
     - voiceschanged + en-US/en 음성 안전 선택 (없으면 lang='en-US' 만)
     - cancel() 직후 speak() 하면 씹히는 버그 → 40ms 뒤 재생
     - utterance 참조 유지 (GC 로 발음이 끊기지 않게) · paused 면 resume()
     - speechSynthesis 자체가 없는 웹뷰: 콘솔 에러 없이 false 반환 + 안내 토스트  ───────────── */
  const Speech = {
    supported: (() => {
      try { return !!(window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function'); } catch (e) { return false; }
    })(),
    voices: [],
    preferred: null,
    timer: null,
    seq: 0,
    current: null,
    keepAlive: [],
    lastText: '',
    spoken: 0,
    oneshot: false,          // voiceschanged 를 한 번만 걸기

    muted() {
      try { return localStorage.getItem(KEY_MUTE) === '1'; } catch (e) { return false; }
    },

    rank(v) {
      const name = String(v.name || '').toLowerCase();
      const lang = String(v.lang || '').toLowerCase();
      let score = 0;
      if (lang === 'en-us') score += 10;
      else if (lang.indexOf('en') === 0) score += 5;
      else score -= 20;
      if (name.indexOf('google us english') >= 0) score += 6;
      if (name.indexOf('samantha') >= 0) score += 6;
      if (name.indexOf('aria') >= 0 || name.indexOf('jenny') >= 0) score += 4;
      if (name.indexOf('natural') >= 0 || name.indexOf('neural') >= 0) score += 3;
      if (v.localService) score += 1;
      return score;
    },

    loadVoices() {
      if (!this.supported) return;
      try { this.voices = window.speechSynthesis.getVoices() || []; } catch (e) { this.voices = []; }
      if (!this.voices.length) return;
      this.voiceCache = {};
    },

    /** 언어 코드에 맞는 음성 — 없으면 null (utterance.lang 만 지정) */
    voiceFor(lang) {
      const key = String(lang || 'en-US').toLowerCase().replace('_', '-');
      if (!this.voices.length) this.loadVoices();
      this.voiceCache = this.voiceCache || {};
      if (this.voiceCache[key] !== undefined) return this.voiceCache[key];
      const prefix = key.split('-')[0];
      const same = this.voices.filter((v) => String(v.lang || '').toLowerCase().replace('_', '-').indexOf(prefix) === 0);
      const best = same.slice().sort((a, b) => this.rankFor(b, key) - this.rankFor(a, key))[0] || null;
      this.voiceCache[key] = best;
      return best;
    },

    rankFor(v, want) {
      const name = String(v.name || '').toLowerCase();
      const lang = String(v.lang || '').toLowerCase().replace('_', '-');
      const key = String(want || 'en-US').toLowerCase();
      let score = 0;
      if (lang === key) score += 20;
      else if (lang.indexOf(key.split('-')[0]) === 0) score += 10;
      if (name.indexOf('google') >= 0) score += 5;
      if (name.indexOf('natural') >= 0 || name.indexOf('neural') >= 0) score += 3;
      if (v.localService) score += 1;
      return score;
    },

    /** 첫 터치에서 음성 목록을 깨우고 멈춰 있으면 풀어 준다 */
    warm() {
      if (!this.supported) return;
      const sy = window.speechSynthesis;
      this.loadVoices();
      try { if (sy.paused) sy.resume(); } catch (e) { /* noop */ }
    },

    speak(text, lang) {
      if (!text) return false;
      if (!this.supported) return false;         // 콘솔 에러 없이 조용히 실패 (화면에서 안내)
      const sy = window.speechSynthesis;
      this.lastText = String(text);
      this.lastLang = String(lang || 'en-US');
      this.spoken += 1;
      const token = ++this.seq;

      // 이전 발음 정리 — cancel() 직후 바로 speak() 하면 일부 안드로이드에서 씹힌다
      try { sy.cancel(); } catch (e) { /* noop */ }
      if (this.timer) { clearTimeout(this.timer); this.timer = null; }
      this.timer = setTimeout(() => {
        this.timer = null;
        if (token !== this.seq) return;
        this.play(String(text), token, this.lastLang);
      }, 40);
      return true;
    },

    play(text, token, lang) {
      if (!this.supported) return false;
      const sy = window.speechSynthesis;
      if (!this.voices.length) this.loadVoices();
      let u;
      try {
        u = new SpeechSynthesisUtterance(text);
        u.lang = String(lang || 'en-US');
        u.rate = u.lang.indexOf('en') === 0 ? 0.88 : 0.82;
        u.pitch = 1.05;
        u.volume = 1;
        const voice = this.voiceFor(u.lang);
        if (voice) u.voice = voice;
      } catch (e) {
        return false;
      }
      this.current = u;
      this.keepAlive.push(u);
      if (this.keepAlive.length > 12) this.keepAlive.splice(0, this.keepAlive.length - 12);
      u.onend = () => { if (this.current === u) this.current = null; };
      u.onerror = () => { if (this.current === u) this.current = null; };
      try {
        if (sy.paused) sy.resume();
        sy.speak(u);
      } catch (e) {
        return false;
      }
      // 첫 speak 이 씹히면 한 번만 다시 시도 (음성 목록이 있을 때만)
      setTimeout(() => {
        if (token !== this.seq || this.current !== u) return;
        let speaking = false, pending = false, paused = false;
        try { speaking = !!sy.speaking; pending = !!sy.pending; paused = !!sy.paused; } catch (e) { /* noop */ }
        if (paused) { try { sy.resume(); } catch (e) { /* noop */ } return; }
        if (!speaking && !pending && this.voices.length) {
          try { sy.speak(u); } catch (e) { /* noop */ }
        }
      }, 900);
      return true;
    },

    cancel() {
      this.seq += 1;
      if (this.timer) { clearTimeout(this.timer); this.timer = null; }
      this.current = null;
      if (!this.supported) return;
      try { window.speechSynthesis.cancel(); } catch (e) { /* noop */ }
    },

    _debug() {
      return {
        supported: this.supported,
        voices: this.voices.length,
        voice: this.preferred ? this.preferred.name + ' / ' + this.preferred.lang : null,
        spoken: this.spoken,
        last: this.lastText,
        lang: this.lastLang || null,
      };
    },
  };

  if (Speech.supported) {
    Speech.loadVoices();
    try {
      if (typeof window.speechSynthesis.addEventListener === 'function') {
        window.speechSynthesis.addEventListener('voiceschanged', () => Speech.loadVoices());
      } else {
        window.speechSynthesis.onvoiceschanged = () => Speech.loadVoices();
      }
    } catch (e) { /* noop */ }
    [60, 250, 700, 1500].forEach((ms) => setTimeout(() => Speech.loadVoices(), ms));
    const warmOnce = () => {
      Speech.warm();
      ['pointerdown', 'touchstart', 'keydown'].forEach((ev) => window.removeEventListener(ev, warmOnce));
    };
    ['pointerdown', 'touchstart', 'keydown'].forEach((ev) => {
      window.addEventListener(ev, warmOnce, { passive: true });
    });
  }

  /* ───────────── 모달 ───────────── */
  let autoPaused = false;
  function openModal(id) {
    const m = document.getElementById(id);
    if (!m) return;
    if (!autoPaused && window.CoaGame && window.CoaGame.status() === 'playing') {
      window.CoaGame.pause();
      autoPaused = true;
    }
    m.hidden = false;
    document.body.classList.add('modal-open');
  }
  function closeModal(id) {
    const m = document.getElementById(id);
    if (m) m.hidden = true;
    if (!$$('.modal').some((el) => !el.hidden)) {
      document.body.classList.remove('modal-open');
      if (autoPaused) {
        autoPaused = false;
        if (window.CoaGame && window.CoaGame.status() === 'paused') window.CoaGame.resume();
      }
    }
    if (id === 'modal-quiz') Speech.cancel();
  }
  function closeAllModals() {
    $$('.modal').forEach((m) => { m.hidden = true; });
    document.body.classList.remove('modal-open');
    if (autoPaused) {
      autoPaused = false;
      if (window.CoaGame && window.CoaGame.status() === 'paused') window.CoaGame.resume();
    }
    try { Speech.cancel(); } catch (e) { /* noop */ }
  }

  let toastTimer = null;
  function toast(msg) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2000);
  }

  /* ───────────── 관리자 ───────────── */
  function renderAdmin() {
    $('#adm-base').textContent = String(Meta.admin.base);
    $('#adm-age').textContent = Meta.admin.age + '세';
    const band = ageBand(Meta.admin.age);
    $('#adm-age-hint').innerHTML = `<b>${band.label}</b> 수준 · ${band.desc}`;
    const left = Meta.remaining(), total = Meta.total();
    $('#adm-today').textContent = `남은 ${left} / 전체 ${total}`;
    $$('#adm-age-picks button').forEach((b) => {
      b.classList.toggle('on', parseInt(b.dataset.age, 10) === Meta.admin.age);
    });
    renderStats();
  }

  function renderStats() {
    const t = Stats.view(todayStr());
    const el = $('#sr-today');
    if (!el) return;
    el.innerHTML =
      `<span>🎮 플레이 <b>${t.plays}회</b></span>` +
      `<span>🏆 최고 <b>${t.bestScore ? fmtNum(t.bestScore) : '–'}${t.bestRound ? ' · R' + t.bestRound : ''}</b></span>` +
      `<span>📚 퀴즈 <b>${t.quiz.solved}문제 · ${t.quiz.correct}정답</b></span>` +
      `<span>🎯 정답률 <b>${t.quiz.solved ? t.quiz.accuracy + '%' : '–'}</b></span>` +
      `<span>✨ 충전 <b>+${t.charges}회</b></span>`;
    const today = todayStr();
    const rows = Stats.week(7).reverse();
    $('#sr-rows').innerHTML = rows.map((v) => {
      const cls = v.date === today ? ' class="today"' : '';
      return `<tr${cls}><td>${dateLabel(v.date)}</td><td>${v.plays}</td>` +
        `<td>${v.bestScore ? fmtNum(v.bestScore) : '–'}</td>` +
        `<td>${v.quiz.solved ? v.quiz.correct + '/' + v.quiz.solved + ' · ' + v.quiz.accuracy + '%' : '–'}</td>` +
        `<td>${v.charges ? '+' + v.charges : '–'}</td></tr>`;
    }).join('');
  }

  function buildAgePicks() {
    const wrap = $('#adm-age-picks');
    if (!wrap || wrap.childElementCount) return;
    for (let a = AGE_MIN; a <= AGE_MAX; a++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.age = String(a);
      b.textContent = String(a);
      b.addEventListener('click', () => {
        Meta.admin.age = a;
        Meta.saveAdmin();
        renderAdmin();
        Meta.refresh();
        toast(`${a}세 · ${ageBand(a).label} 수준으로 저장했어요`);
      });
      wrap.appendChild(b);
    }
  }

  function openPin() {
    const err = $('#pin-err');
    err.textContent = '';
    $('#pin-input').value = '';
    openModal('modal-pin');
    setTimeout(() => { try { $('#pin-input').focus({ preventScroll: true }); } catch (e) {} }, 120);
  }

  function tryPin() {
    const val = $('#pin-input').value.trim();
    if (val.length !== 4) { $('#pin-err').textContent = 'PIN 4자리를 입력해 주세요.'; return; }
    if (val !== Meta.admin.pin) { $('#pin-err').textContent = 'PIN이 맞지 않아요.'; return; }
    closeModal('modal-pin');
    openAdmin();
  }

  function openAdmin() {
    renderAdmin();
    buildAgePicks();
    $('#adm-pin').value = '';
    $('#adm-err').textContent = '';
    openModal('modal-admin');
  }

  function saveAdmin() {
    const pin = $('#adm-pin').value.trim();
    if (pin && !/^\d{4}$/.test(pin)) {
      $('#adm-err').textContent = 'PIN은 숫자 4자리로 입력해 주세요.';
      return false;
    }
    if (pin && pin !== Meta.admin.pin) {
      Meta.admin.pin = pin;
      toast('관리자 PIN을 바꿨어요');
    }
    Meta.saveAdmin();
    Meta.refresh();
    return true;
  }

  /* ───────────── 퀴즈 ───────────── */
  const Quiz = {
    subject: 'mixed',
    qs: [],
    idx: 0,
    correct: 0,
    locked: false,
    speakToken: 0,

    open() {
      $('#quiz-setup').hidden = false;
      $('#quiz-play').hidden = true;
      $('#quiz-result').hidden = true;
      $('#quiz-age').textContent = Meta.admin.age + '세';
      openModal('modal-quiz');
    },
    start(subject) {
      this.subject = subject;
      this.qs = makeQuestions(subject, Meta.level());
      this.idx = 0;
      this.correct = 0;
      this.locked = false;
      $('#quiz-setup').hidden = true;
      $('#quiz-result').hidden = true;
      $('#quiz-play').hidden = false;
      this.render();
    },
    render() {
      const q = this.qs[this.idx];
      if (!q) return;
      $('#quiz-prog').textContent = `${this.idx + 1} / ${QUIZ_N}`;
      const dots = $('#quiz-dots');
      dots.innerHTML = '';
      for (let i = 0; i < QUIZ_N; i++) {
        const i2 = document.createElement('i');
        if (i < this.idx) i2.className = this.results && this.results[i] ? 'on' : 'bad';
        else if (i === this.idx) i2.className = 'on';
        dots.appendChild(i2);
      }
      $('#quiz-q').textContent = q.q;
      $('#quiz-q').dataset.lang = q.lang || (q.subject === 'japanese' ? 'ja' : (q.subject === 'chinese' ? 'zh' : (q.subject === 'korean' ? 'ko' : 'en')));
      const speakBtn = $('#quiz-speak');
      speakBtn.hidden = !q.speak;
      const box = $('#quiz-choices');
      box.innerHTML = '';
      // 문장이 긴 보기(생활 문장·빈칸 완성)는 한 줄에 하나씩 크게 보여 준다
      box.classList.toggle('long', q.choices.some((c) => String(c).length > 14));
      q.choices.forEach((c, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = c;
        b.dataset.idx = String(i);
        b.addEventListener('click', () => this.choose(i));
        box.appendChild(b);
      });
      $('#quiz-fb').textContent = '';
      $('#quiz-fb').classList.remove('bad');
      this.locked = false;
      // 새 문제는 자동으로 한 번 읽어 줌 (그 언어 발음으로)
      const token = ++this.speakToken;
      if (q.speak && !Speech.muted()) {
        setTimeout(() => { if (token === this.speakToken) Speech.speak(q.speak, q.speakLang); }, 320);
      }
    },
    choose(i) {
      if (this.locked) return;
      const q = this.qs[this.idx];
      if (!q) return;
      this.locked = true;
      if (!this.results) this.results = [];
      const buttons = $$('#quiz-choices button');
      const ok = i === q.answer;
      buttons.forEach((b, bi) => {
        if (bi === q.answer) b.classList.add('ok');
        else if (bi === i && !ok) b.classList.add('no');
        b.disabled = true;
      });
      this.results[this.idx] = ok;
      Stats.addQuiz(ok);
      if (ok) {
        this.correct++;
        $('#quiz-fb').textContent = '정답이에요! 👏';
        $('#quiz-fb').classList.remove('bad');
        if (q.speak && !Speech.muted()) {
          this.speakToken++;
          setTimeout(() => Speech.speak(q.speak, q.speakLang), 160);
        }
        // 정답 낱말이 다른 언어면 정답도 읽어 준다
        if (q.answerSpeak && !Speech.muted()) {
          this.speakToken++;
          setTimeout(() => Speech.speak(q.answerSpeak, q.answerLang || q.speakLang), 620);
        }
      } else {
        $('#quiz-fb').textContent = '아쉬워요, 다시 기억해 봐요';
        $('#quiz-fb').classList.add('bad');
      }
      setTimeout(() => {
        this.idx++;
        if (this.idx >= QUIZ_N) this.finish();
        else this.render();
      }, ok ? 760 : 1100);
    },
    finish() {
      $('#quiz-play').hidden = true;
      $('#quiz-result').hidden = false;
      const all = this.correct === QUIZ_N;
      $('#quiz-emoji').textContent = all ? '🎉' : '😢';
      $('#quiz-result-title').textContent = all ? '5문제 모두 정답!' : `${QUIZ_N}문제 중 ${this.correct}문제 정답`;
      const msg = $('#quiz-result-msg');
      const doneBtn = $('#btn-quiz-done');
      const retryBtn = $('#btn-quiz-retry');
      if (all) {
        Meta.addPlay(1);
        Stats.addCharge();
        const left = Meta.remaining();
        msg.innerHTML = `<b>오늘 플레이 +1회 충전!</b><br>이제 ${left}회 남았어요.`;
        doneBtn.hidden = false;
        retryBtn.hidden = true;
        toast('📚 5문제 정답! 플레이 +1회 충전됐어요');
      } else {
        msg.innerHTML = '5문제를 <b>모두</b> 맞혀야 1회가 충전돼요.<br>다시 도전해 볼까요?';
        doneBtn.hidden = true;
        retryBtn.hidden = false;
      }
      this.results = [];
    },
    retry() {
      $('#quiz-result').hidden = true;
      this.start(this.subject);
    },
  };

  /* ───────────── 이벤트 연결 ───────────── */
  function wire() {
    Meta.load();
    Stats.load();
    Players.load();
    Rank.load();
    Meta.refresh();

    $('#btn-plays').addEventListener('click', () => {
      const left = Meta.remaining();
      if (left > 0) toast(`오늘 ${left}회 남았어요 🎮`);
      else promptCharge();
    });
    $('#btn-rank').addEventListener('click', () => openRank());
    $('#btn-rank-more').addEventListener('click', () => openRank());
    $('#btn-admin').addEventListener('click', () => openPin());

    wirePlayerPickers();
    syncPickers();
    renderRanks(null);

    $$('[data-close]').forEach((b) => b.addEventListener('click', () => closeModal('modal-' + b.dataset.close)));
    $$('.modal').forEach((m) => {
      m.addEventListener('click', (e) => { if (e.target === m) closeModal(m.id); });
    });

    // PIN
    $('#btn-pin-ok').addEventListener('click', tryPin);
    $('#pin-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); tryPin(); } });

    // 관리자 설정
    $$('[data-step]').forEach((b) => b.addEventListener('click', () => {
      Meta.admin.base = clampInt(Meta.admin.base + parseInt(b.dataset.step, 10), 1, 20, 3);
      Meta.saveAdmin();
      renderAdmin();
      Meta.refresh();
    }));
    $$('[data-age]').forEach((b) => b.addEventListener('click', () => {
      Meta.admin.age = clampInt(Meta.admin.age + parseInt(b.dataset.age, 10), AGE_MIN, AGE_MAX, 10);
      Meta.saveAdmin();
      renderAdmin();
      Meta.refresh();
    }));
    $('#adm-reset').addEventListener('click', () => {
      Meta.resetToday();
      renderAdmin();
      toast('오늘 횟수를 초기화했어요');
    });
    $('#adm-plus').addEventListener('click', () => {
      Meta.addPlay(1);
      renderAdmin();
      toast('오늘 플레이 +1회 추가!');
    });
    $('#adm-stats-export').addEventListener('click', async () => {
      const json = window.CoaGameStats.export();
      let ok = false;
      try { await navigator.clipboard.writeText(json); ok = true; } catch (e) {}
      if (!ok) {
        try {
          const ta = document.createElement('textarea');
          ta.value = json;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
          ok = true;
        } catch (e) {}
      }
      toast(ok ? '활동 기록 JSON을 복사했어요 📋' : '복사가 막혔어요 · CoaGameStats.export() 로 꺼낼 수 있어요');
    });
    $('#adm-save').addEventListener('click', () => {
      if (saveAdmin()) { closeModal('modal-admin'); toast('관리자 설정을 저장했어요'); }
    });

    // 퀴즈
    $$('[data-subject]').forEach((b) => b.addEventListener('click', () => Quiz.start(b.dataset.subject)));
    $('#btn-quiz-start').addEventListener('click', () => Quiz.open());
    $('#btn-quiz-over').addEventListener('click', () => Quiz.open());
    $('#btn-quiz-retry').addEventListener('click', () => Quiz.retry());
    $('#btn-quiz-done').addEventListener('click', () => {
      closeModal('modal-quiz');
      if (typeof window.__coaStart === 'function') window.__coaStart();
    });
    $('#quiz-speak').addEventListener('click', () => {
      const q = Quiz.qs[Quiz.idx];
      if (!q || !q.speak) return;
      if (!Speech.supported) { toast('이 브라우저에서는 음성 합성이 지원되지 않아요'); return; }
      Speech.warm();
      const played = Speech.speak(q.speak, q.speakLang);
      if (!played) toast('발음을 재생할 수 없어요');
    });

    window.addEventListener('storage', (e) => {
      if (e.key === KEY_PLAYS || e.key === KEY_ADMIN) { Meta.load(); Meta.refresh(); }
      else if (e.key === KEY_RANK) { Rank.load(); renderRanks(null); }
      else if (e.key === KEY_PLAYER) { Players.load(); syncPickers(); }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && $$('.modal').some((m) => !m.hidden)) {
        e.stopPropagation();
        closeAllModals();
      }
    }, true);
  }

  function promptCharge() {
    toast('오늘 횟수를 다 썼어요! 문제를 풀고 +1회 받아요 📚');
    Quiz.open();
  }

  /* ───────────── 공개 API ───────────── */
  window.CoaMeta = {
    ready: true,
    state() {
      return {
        date: Meta.plays.date,
        used: Meta.plays.used,
        bonus: Meta.plays.bonus,
        base: Meta.admin.base,
        remaining: Meta.remaining(),
        total: Meta.total(),
        age: Meta.admin.age,
        level: Meta.level(),
        pin: Meta.admin.pin,
        player: Players.get(),
        rankCount: Rank.entries.length,
      };
    },
    remaining: () => Meta.remaining(),
    total: () => Meta.total(),
    consumePlay: () => Meta.consumePlay(),
    addPlay: (n) => Meta.addPlay(n),
    resetToday: () => Meta.resetToday(),
    refresh: () => Meta.refresh(),
    promptCharge,
    openQuiz: () => Quiz.open(),
    player: () => Players.get(),
    setPlayer: (name) => Players.set(name),
    rankings: () => Rank.list(),
    rankMax: () => RANK_MAX,
    openRank,
    /** 게임오버 때 호출 — 결과 화면과 🏆 보드에 랭킹을 기록/표시한다. */
    recordRanking(score, round) {
      const name = Players.get();
      const who = $('#over-who');
      if (who) who.innerHTML = `<b>${escHtml(name)}</b> 기록`;
      const sc = Math.max(0, Math.round(Number(score) || 0));
      if (sc <= 0) {
        renderRanks(null);
        setOverRank({ rank: 0, skipped: true });
        return { rank: 0, skipped: true, name, list: Rank.list() };
      }
      const res = Rank.add(name, sc, round);
      renderRanks(res.entry.id);
      setOverRank(res);
      if (res.rank === 1) toast('🥇 가족 랭킹 1위! 최고 기록이에요');
      else if (res.rank) toast(`🏆 가족 랭킹 ${res.rank}위에 올랐어요`);
      return { rank: res.rank, entry: res.entry, name, list: res.list };
    },
    recordGame: (score, round) => { Stats.recordGame(score, round); if ($('#modal-admin') && !$('#modal-admin').hidden) renderStats(); },
    stats: () => window.CoaGameStats.get(),
    openAdmin: () => openAdmin(),
    openPin: () => openPin(),
    closeModals: closeAllModals,
    toast,
    quiz() {
      const q = Quiz.qs[Quiz.idx];
      return {
        active: !$('#modal-quiz').hidden,
        idx: Quiz.idx,
        correct: Quiz.correct,
        question: q ? { q: q.q, choices: q.choices.slice(), answer: q.answer, speak: q.speak || null, speakLang: q.speakLang || null, subject: q.subject, kind: q.kind || null, id: q.id || null } : null,
      };
    },
    speech: {
      supported: Speech.supported,
      speak: (t) => Speech.speak(t),
      cancel: () => Speech.cancel(),
      debug: () => Speech._debug(),
    },
  };

  window.CoaGameStats = {
    app: 'coa-tetris',
    version: 1,
    today: () => Stats.view(todayStr()),
    week: (n) => Stats.week(n || 7),
    all: () => Stats.all(),
    totals: () => Stats.totals(),
    day: (dateStr) => Stats.view(dateStr || todayStr()),
    rankings: () => Rank.list(),
    player: () => Players.get(),
    get() {
      return {
        app: 'coa-tetris',
        version: 1,
        updatedAt: new Date().toISOString(),
        child: { age: Meta.admin.age, level: Meta.level() },
        player: Players.get(),
        rankings: this.rankings(),
        rankingMax: RANK_MAX,
        today: this.today(),
        week: this.week(7),
        totals: this.totals(),
      };
    },
    export() { return JSON.stringify(this.get(), null, 2); },
    reload() { Stats.load(); return this.get(); },
  };

  if (DEBUG) {
    window.CoaMeta._debug = {
      setPlays(obj) {
        if (obj.date) Meta.plays.date = obj.date;
        if (typeof obj.used === 'number') Meta.plays.used = obj.used;
        if (typeof obj.bonus === 'number') Meta.plays.bonus = obj.bonus;
        Meta.savePlays();
        Meta.refresh();
        return window.CoaMeta.state();
      },
      setAdmin(obj) {
        Object.assign(Meta.admin, obj);
        Meta.saveAdmin();
        Meta.refresh();
        return window.CoaMeta.state();
      },
      setStats(days) {
        Stats.days = {};
        Object.keys(days || {}).forEach((k) => { Stats.days[k] = Stats.norm(days[k]); });
        Stats.save();
        renderStats();
        return window.CoaGameStats.get();
      },
      makeQuestions: (subject, level) => makeQuestions(subject, level),
      enBank: () => enBankInfo(),
      enDeck: (level) => enDeckInfo(level),
      resetEnDeck() { enDeckSave({ v: 1, decks: {} }); return enBankInfo(); },
      quiz: () => window.CoaMeta.quiz(),
      setPlayer: (name) => Players.set(name),
      player: () => Players.get(),
      setRankings(list) {
        const out = Rank.replace(list);
        renderRanks(null);
        return out;
      },
      addRanking(entry) {
        const res = Rank.add((entry || {}).name, (entry || {}).score, (entry || {}).round);
        renderRanks(res.entry.id);
        return res;
      },
      clearRankings() {
        Rank.clear();
        renderRanks(null);
        return [];
      },
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', wire);
  } else {
    wire();
  }
})();
