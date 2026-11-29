/* ============================================================
   💎 코아 로얄 매치 — 8×8 3매치 퍼즐 엔진
   - 스와이프 / 탭-탭 교환, 매치 안 되면 부드럽게 원위치
   - 4개 → 로켓, L·T → 폭탄, 5개 → 무지개, 특수끼리 → 슈퍼 콤보
   - 연쇄 낙하 & 콤보 배수, 힌트 반짝임, 가능한 수 없으면 자동 셔플
   - 레벨별 이동 횟수·목표, 클리어 시 남은 이동만큼 로켓 피버
   ============================================================ */
(function () {
  'use strict';

  var ROWS = 8, COLS = 8;
  var BASE = 60;               // 보석 하나 점수
  var CASCADE_MAX = 5;         // 콤보 배수 상한
  var HINT_DELAY = 3600;       // 힌트까지 조용한 시간

  /* ---------------- 레벨 ---------------- */
  var LEVELS = [
    { moves: 25, goals: [{ t: 0, n: 14 }], score: 1200 },
    { moves: 24, goals: [{ t: 1, n: 12 }, { t: 2, n: 12 }], score: 1500 },
    { moves: 24, goals: [{ t: 3, n: 12 }, { t: 4, n: 12 }], score: 1700 },
    { moves: 23, goals: [{ t: 5, n: 12 }, { t: 0, n: 12 }], score: 1900 },
    { moves: 23, goals: [{ t: 0, n: 10 }, { t: 1, n: 10 }, { t: 2, n: 10 }], score: 2100 },
    { moves: 22, goals: [{ t: 3, n: 10 }, { t: 4, n: 10 }, { t: 5, n: 10 }], score: 2300 },
    { moves: 22, goals: [{ t: 0, n: 11 }, { t: 3, n: 11 }, { t: 1, n: 11 }], score: 2500 },
    { moves: 21, goals: [{ t: 2, n: 11 }, { t: 4, n: 11 }, { t: 5, n: 11 }], score: 2700 }
  ];
  var levelCache = {};

  function levelConfig(n) {
    if (n <= LEVELS.length) return LEVELS[n - 1];
    if (levelCache[n]) return levelCache[n];
    var extra = n - LEVELS.length;
    var colors = [0, 1, 2, 3, 4, 5];
    // 레벨마다 목표 색을 돌려 쓴다
    var start = (n * 2) % 6;
    colors = [start, (start + 2) % 6, (start + 4) % 6];
    var cfg = {
      moves: Math.max(18, 20 - Math.floor(extra / 3)),
      goals: colors.map(function (t) { return { t: t, n: 11 + Math.min(6, Math.floor(extra / 2)) }; }),
      score: 2700 + extra * 220
    };
    levelCache[n] = cfg;
    return cfg;
  }

  /* ---------------- 상태 ---------------- */
  var G = {
    phase: 'idle',     // idle | playing | clear | over
    level: 1,
    score: 0,
    levelStartScore: 0,
    movesLeft: 0,
    goals: [],
    scoreTarget: 0,
    busy: false,
    cascade: 1,
    runGems: 0,
    runSpecials: 0,
    runLevels: 0,
    bestCombo: 1,
    runSaved: false,
    lastSwap: null,
    paused: false,
    stage: 'idle'
  };

  var grid = [];       // grid[r][c] = gem | null
  var fxFast = false;  // 연쇄가 길어지면 애니메이션을 빠르게
  var gen = 0;         // 판이 새로 깔리면 이전 흐름은 스스로 멈춘다
  function bumpGen() { return ++gen; }
  var uid = 0;

  var el = {};
  var drag = null;
  var selected = null;
  var hintTimer = null;
  var hintCells = [];
  var hintOn = false;

  function $(id) { return document.getElementById(id); }
  function wait(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }
  function rnd(n) { return Math.floor(Math.random() * n); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function inB(r, c) { return r >= 0 && r < ROWS && c >= 0 && c < COLS; }
  function keyOf(r, c) { return r + ',' + c; }

  /* ============================================================
     보석 만들기 / 그리기
     ============================================================ */
  function makeGem(type, special) {
    var g = { id: ++uid, type: type, special: special || '' };
    var node = document.createElement('div');
    node.className = 'gem';
    node.dataset.type = String(type);
    if (special) node.dataset.special = special;
    node.innerHTML = Gems.art(type, special);
    g.el = node;
    return g;
  }

  function paint(g) {
    g.el.dataset.type = String(g.type);
    if (g.special) g.el.dataset.special = g.special;
    else delete g.el.dataset.special;
    g.el.innerHTML = Gems.art(g.type, g.special);
    if (g.special || g.type === 'rainbow') {
      g.el.classList.add('is-special');
      g.el.classList.remove('is-born');
      void g.el.offsetWidth;
      g.el.classList.add('is-born');
      setTimeout(function () { g.el.classList.remove('is-born'); }, 420);
    } else {
      g.el.classList.remove('is-special');
    }
  }

  /** % 단위 위치 (보석 한 칸 = 100%) */
  function posOf(r, c) {
    return 'translate3d(' + (c * 100) + '%,' + (r * 100) + '%,0)';
  }

  function place(g, r, c, dur, ease) {
    if (dur === 0) {
      g.el.style.transition = 'none';
      g.el.style.transform = posOf(r, c);
      void g.el.offsetWidth;
    } else {
      g.el.style.transition = 'transform ' + (dur || 180) + 'ms ' + (ease || 'cubic-bezier(.22,.9,.32,1)');
      g.el.style.transform = posOf(r, c);
    }
  }

  function cellPx() {
    var rect = el.board.getBoundingClientRect();
    return rect.width / COLS;
  }

  /** 보드를 화면에 맞는 정사각형으로 (가로·세로 중 짧은 쪽) */
  function fitBoard() {
    var wrap = el.board.parentElement;
    if (!wrap) return;
    var rect = wrap.getBoundingClientRect();
    var size = Math.floor(Math.min(rect.width, rect.height));
    if (!size || size < 60) return;
    el.board.style.width = size + 'px';
    el.board.style.height = size + 'px';
  }

  /* ============================================================
     보드 만들기
     ============================================================ */
  function clearBoardDom() {
    el.gems.innerHTML = '';
    el.fx.innerHTML = '';
  }

  function buildCellsDom() {
    if (el.cells.childElementCount) return;
    var html = '';
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        html += '<i class="cell' + (((r + c) % 2) ? ' alt' : '') + '"></i>';
      }
    }
    el.cells.innerHTML = html;
  }

  function newBoard() {
    clearBoardDom();
    buildCellsDom();
    grid = [];
    var tries = 0;
    do {
      grid = [];
      for (var r = 0; r < ROWS; r++) {
        grid.push([]);
        for (var c = 0; c < COLS; c++) {
          var t, guard = 0;
          do { t = rnd(6); guard++; } while (guard < 40 && makesMatchAt(r, c, t));
          var g = makeGem(t, '');
          grid[r][c] = g;
          el.gems.appendChild(g.el);
          place(g, r, c, 0);
        }
      }
      tries++;
    } while (tries < 30 && !hasMove());
    selected = null;
  }

  /** (r,c) 자리에 t 색을 놓았을 때 이미 3개가 되는지 (보드 절반만 채워진 상태에서도 동작) */
  function makesMatchAt(r, c, t) {
    var n = 0;
    for (var i = c - 1; i >= 0 && grid[r][i] && grid[r][i].type === t; i--) n++;
    if (n >= 2) return true;
    n = 0;
    for (var j = r - 1; j >= 0 && grid[j] && grid[j][c] && grid[j][c].type === t; j--) n++;
    return n >= 2;
  }

  /* ============================================================
     매치 찾기
     ============================================================ */
  function runsOf(gr) {
    gr = gr || grid;
    var runs = [];
    var r, c, t, end;
    for (r = 0; r < ROWS; r++) {
      c = 0;
      while (c < COLS) {
        var g = gr[r][c];
        t = (g && typeof g.type === 'number') ? g.type : null;
        if (t === null) { c++; continue; }
        end = c;
        while (end + 1 < COLS && gr[r][end + 1] && gr[r][end + 1].type === t) end++;
        if (end - c + 1 >= 3) runs.push({ dir: 'h', r: r, c0: c, c1: end, len: end - c + 1, type: t });
        c = end + 1;
      }
    }
    for (c = 0; c < COLS; c++) {
      r = 0;
      while (r < ROWS) {
        var g2 = gr[r][c];
        t = (g2 && typeof g2.type === 'number') ? g2.type : null;
        if (t === null) { r++; continue; }
        end = r;
        while (end + 1 < ROWS && gr[end + 1][c] && gr[end + 1][c].type === t) end++;
        if (end - r + 1 >= 3) runs.push({ dir: 'v', c: c, r0: r, r1: end, len: end - r + 1, type: t });
        r = end + 1;
      }
    }
    return runs;
  }

  function runCells(run) {
    var out = [];
    if (run.dir === 'h') {
      for (var c = run.c0; c <= run.c1; c++) out.push({ r: run.r, c: c });
    } else {
      for (var r = run.r0; r <= run.r1; r++) out.push({ r: r, c: run.c });
    }
    return out;
  }

  function findGroups() {
    var runs = runsOf();
    if (!runs.length) return [];
    var parent = runs.map(function (_, i) { return i; });
    function find(i) { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; }
    function union(a, b) { a = find(a); b = find(b); if (a !== b) parent[b] = a; }

    var cellOwner = {};
    runs.forEach(function (run, i) {
      runCells(run).forEach(function (p) {
        var k = keyOf(p.r, p.c);
        if (cellOwner[k] === undefined) cellOwner[k] = i;
        else union(cellOwner[k], i);
      });
    });

    var groups = {};
    runs.forEach(function (run, i) {
      var root = find(i);
      if (!groups[root]) groups[root] = { type: run.type, runs: [], cells: {} };
      groups[root].runs.push(run);
      runCells(run).forEach(function (p) { groups[root].cells[keyOf(p.r, p.c)] = p; });
    });

    return Object.keys(groups).map(function (k) {
      var grp = groups[k];
      var cells = Object.keys(grp.cells).map(function (kk) { return grp.cells[kk]; });
      var maxH = 0, maxV = 0, hasH = false, hasV = false;
      grp.runs.forEach(function (run) {
        if (run.dir === 'h') { hasH = true; maxH = Math.max(maxH, run.len); }
        else { hasV = true; maxV = Math.max(maxV, run.len); }
      });
      var special = '';
      if (maxH >= 5 || maxV >= 5) special = 'rainbow';
      else if (hasH && hasV && cells.length >= 5) special = 'bomb';
      else if (maxH === 4) special = 'rocketH';
      else if (maxV === 4) special = 'rocketV';
      return { type: grp.type, cells: cells, runs: grp.runs, special: special, maxH: maxH, maxV: maxV };
    });
  }

  function specialPosFor(group) {
    var i, p;
    if (G.lastSwap) {
      for (i = 0; i < G.lastSwap.length; i++) {
        p = G.lastSwap[i];
        if (group.cells.some(function (q) { return q.r === p.r && q.c === p.c; })) return p;
      }
    }
    if (group.special === 'bomb') {
      var hs = {}, vs = {}, k;
      group.runs.forEach(function (run) {
        if (run.dir === 'h') { for (var c = run.c0; c <= run.c1; c++) hs[keyOf(run.r, c)] = true; }
        else { for (var r = run.r0; r <= run.r1; r++) vs[keyOf(r, run.c)] = true; }
      });
      for (k in hs) if (vs[k]) { var parts = k.split(','); return { r: +parts[0], c: +parts[1] }; }
    }
    // 가장 긴 줄의 가운데
    var best = group.runs.slice().sort(function (a, b) { return b.len - a.len; })[0];
    if (best.dir === 'h') return { r: best.r, c: Math.floor((best.c0 + best.c1) / 2) };
    return { r: Math.floor((best.r0 + best.r1) / 2), c: best.c };
  }

  /* ============================================================
     특수 블록 폭발 범위
     ============================================================ */
  function mostCommonType() {
    var count = [0, 0, 0, 0, 0, 0];
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        var g = grid[r][c];
        if (g && typeof g.type === 'number') count[g.type]++;
      }
    }
    var best = 0;
    for (var i = 1; i < 6; i++) if (count[i] > count[best]) best = i;
    return best;
  }

  function blastArea(g, r, c) {
    var out = [];
    var i;
    if (g.special === 'rocketH') {
      for (i = 0; i < COLS; i++) out.push({ r: r, c: i });
    } else if (g.special === 'rocketV') {
      for (i = 0; i < ROWS; i++) out.push({ r: i, c: c });
    } else if (g.special === 'bomb') {
      for (var dr = -1; dr <= 1; dr++) {
        for (var dc = -1; dc <= 1; dc++) {
          if (inB(r + dr, c + dc)) out.push({ r: r + dr, c: c + dc });
        }
      }
    } else if (g.special === 'rainbow') {
      var target = mostCommonType();
      for (var rr = 0; rr < ROWS; rr++) {
        for (var cc = 0; cc < COLS; cc++) {
          var q = grid[rr][cc];
          if (q && q.type === target) out.push({ r: rr, c: cc });
        }
      }
      out.push({ r: r, c: c });
    }
    return out;
  }

  /** clearSet 안의 특수 블록을 연쇄 폭발시켜 범위를 넓힌다 */
  function expandSpecials(set, triggers) {
    var queue = Object.keys(set);
    var guard = 0;
    while (queue.length && guard++ < 800) {
      var k = queue.shift();
      var p = set[k];
      if (!p) continue;
      var g = grid[p.r] && grid[p.r][p.c];
      if (!g || !g.special || triggers[k]) continue;
      triggers[k] = true;
      blastArea(g, p.r, p.c).forEach(function (q) {
        if (!inB(q.r, q.c)) return;
        var kk = keyOf(q.r, q.c);
        if (!set[kk]) { set[kk] = q; queue.push(kk); }
      });
    }
  }

  /** 특수 블록 하나만 터뜨리기 (그 칸은 남긴다 — 새 특수 블록이 들어갈 자리) */
  function detonateAt(r, c, set, triggers) {
    var g = grid[r][c];
    if (!g || !g.special || triggers[keyOf(r, c)]) return;
    triggers[keyOf(r, c)] = true;
    blastArea(g, r, c).forEach(function (q) {
      if (!inB(q.r, q.c)) return;
      if (q.r === r && q.c === c) return;
      set[keyOf(q.r, q.c)] = q;
    });
  }

  /* ============================================================
     점수·효과
     ============================================================ */
  function addScore(points, r, c, label) {
    points = Math.round(points);
    if (points <= 0) return;
    G.score += points;
    updateHud();
    if (label) popText(r, c, label);
  }

  function popText(r, c, text, cls) {
    var d = document.createElement('div');
    d.className = 'ry-pop' + (cls ? ' ' + cls : '');
    d.textContent = text;
    d.style.left = ((c + 0.5) / COLS * 100) + '%';
    d.style.top = ((r + 0.5) / ROWS * 100) + '%';
    el.fx.appendChild(d);
    setTimeout(function () { d.remove(); }, 900);
  }

  function sparks(r, c, color) {
    var n = 4;
    for (var i = 0; i < n; i++) {
      var p = document.createElement('i');
      p.className = 'ry-part';
      p.style.left = ((c + 0.5) / COLS * 100) + '%';
      p.style.top = ((r + 0.5) / ROWS * 100) + '%';
      p.style.background = color || '#ffd166';
      p.style.setProperty('--dx', (rnd(70) - 35) + 'px');
      p.style.setProperty('--dy', (rnd(70) - 50) + 'px');
      p.style.setProperty('--rot', (rnd(360) - 180) + 'deg');
      el.fx.appendChild(p);
      (function (node) { setTimeout(function () { node.remove(); }, 620); })(p);
    }
  }

  function setCheer(text) {
    if (el.cheerText) el.cheerText.innerHTML = text;
  }

  function comboBadge(n) {
    if (!el.combo) return;
    if (!n || n < 2) { el.combo.hidden = true; return; }
    el.combo.hidden = false;
    el.combo.textContent = '콤보 x' + n;
    el.combo.classList.remove('is-on');
    void el.combo.offsetWidth;
    el.combo.classList.add('is-on');
  }

  /* ============================================================
     지우기 → 낙하 → 연쇄
     ============================================================ */
  function collect(g) {
    if (g && typeof g.type === 'number') {
      for (var i = 0; i < G.goals.length; i++) {
        if (G.goals[i].t === g.type) G.goals[i].got++;
      }
    }
  }

  function colorOf(g) {
    if (!g) return '#ffd166';
    if (g.type === 'rainbow') return '#ffb3d9';
    return (Gems.COLORS[g.type] || {}).hex || '#ffd166';
  }

  /** 셀 집합을 실제로 지운다 (점수·수집·애니메이션) */
  async function clearCells(set, opts) {
    opts = opts || {};
    var keys = Object.keys(set);
    if (!keys.length) return 0;
    var mult = clamp(opts.mult || 1, 1, CASCADE_MAX);
    var kept = {};
    (opts.keep || []).forEach(function (k) { kept[keyOf(k.r, k.c)] = true; });

    var audioKind = '';
    keys.forEach(function (k) {
      var p = set[k];
      var g = grid[p.r] && grid[p.r][p.c];
      if (!g || !g.special) return;
      if (g.special === 'rainbow') audioKind = 'rainbow';
      else if (g.special === 'bomb' && audioKind !== 'rainbow') audioKind = 'bomb';
      else if (!audioKind) audioKind = 'rocket';
    });

    var gems = 0, sumR = 0, sumC = 0, count = 0;
    var sparkBudget = keys.length > 18 ? 16 : 28;   // 한 번에 너무 많이 터질 때는 불꽃을 아낀다
    keys.forEach(function (k) {
      var p = set[k];
      var g = grid[p.r][p.c];
      if (!g) return;
      collect(g);
      gems++;
      sumR += p.r; sumC += p.c; count++;
      if (kept[k]) return;
      g.el.classList.add('is-clearing');
      if (sparkBudget > 0) { sparks(p.r, p.c, colorOf(g)); sparkBudget--; }
    });

    var points = gems * BASE * mult + (opts.bonus || 0);
    if (opts.bonusLabel) {
      addScore(points, count ? sumR / count : 3, count ? sumC / count : 3, '+' + Math.round(points).toLocaleString('ko-KR'), mult > 1 ? 'is-combo' : '');
    } else {
      addScore(points);
      if (count) popText(sumR / count, sumC / count, '+' + Math.round(points).toLocaleString('ko-KR'), mult > 1 ? 'is-combo' : '');
    }
    G.runGems += gems;

    if (window.Sfx) {
      var kind = audioKind;
      if (kind === 'rainbow') Sfx.rainbow();
      else if (kind === 'bomb') Sfx.bomb();
      else if (kind === 'rocket') Sfx.rocket();
      else if (mult >= 2) { Sfx.cascade(mult); Sfx.blast(gems, mult); }
      else Sfx.match(1);
    }

    await wait(fxFast ? 80 : 150);

    keys.forEach(function (k) {
      var p = set[k];
      var g = grid[p.r][p.c];
      if (!g) return;
      if (kept[k]) return;
      if (g.el.parentNode) g.el.parentNode.removeChild(g.el);
      grid[p.r][p.c] = null;
    });
    return gems;
  }

  /** 빈 칸 채우기 — 중력 + 새 보석 */
  function refill() {
    var moving = [];
    var newOnes = [];
    for (var c = 0; c < COLS; c++) {
      var write = ROWS - 1;
      for (var r = ROWS - 1; r >= 0; r--) {
        var g = grid[r][c];
        if (!g) continue;
        if (write !== r) {
          grid[write][c] = g;
          grid[r][c] = null;
          place(g, write, c, 170 + (write - r) * 12);
          moving.push(g);
        }
        write--;
      }
      var missing = write + 1;
      for (var i = 0; i < missing; i++) {
        var nr = write - i;
        var ng = makeGem(rnd(6), '');
        el.gems.appendChild(ng.el);
        place(ng, nr - missing - 1, c, 0);
        grid[nr][c] = ng;
        newOnes.push({ g: ng, r: nr, c: c, dist: missing + 1 });
      }
    }
    if (!moving.length && !newOnes.length) return Promise.resolve();

    return new Promise(function (res) {
      requestAnimationFrame(function () {
        newOnes.forEach(function (o) {
          place(o.g, o.r, o.c, fxFast ? (70 + o.dist * 8) : (120 + o.dist * 16), 'cubic-bezier(.3,1.35,.5,1)');
        });
        setTimeout(res, fxFast ? 130 : (210 + Math.min(150, 16 * Math.max.apply(null, [1].concat(newOnes.map(function (o) { return o.dist; }))))));
      });
    });
  }

  /* ============================================================
     한 수 처리
     ============================================================ */
  async function resolveCascades(startAt) {
    var cascade = startAt || 1;
    var t0 = Date.now();
    var myGen = gen;
    G.stage = 'cascade-' + cascade;
    while (true) {
      if (myGen !== gen) return;
      var groups = findGroups();
      if (!groups.length) break;

      var set = {};
      var keep = [];
      var created = 0;
      groups.forEach(function (grp) {
        var pos = grp.special ? specialPosFor(grp) : null;
        grp.cells.forEach(function (p) {
          if (pos && p.r === pos.r && p.c === pos.c) return;
          set[keyOf(p.r, p.c)] = p;
        });
        if (grp.special && pos) {
          var type = (grp.special === 'rainbow') ? 'rainbow' : grp.type;
          keep.push({ r: pos.r, c: pos.c, type: type, special: grp.special === 'rainbow' ? '' : grp.special });
          created++;
        }
      });

      var triggers = {};
      expandSpecials(set, triggers);
      keep.forEach(function (k) {
        var g = grid[k.r][k.c];
        if (g && g.special) detonateAt(k.r, k.c, set, triggers);
      });

      var bonus = 0;
      keep.forEach(function (k) {
        bonus += (k.special === '') ? 300 : 150;
      });

      G.cascade = cascade;
      fxFast = cascade >= 6;
      G.bestCombo = Math.max(G.bestCombo, cascade);
      if (cascade >= 2) {
        comboBadge(cascade);
        setCheer('연쇄 콤보 x' + cascade + '! 멈추지 않아요');
      }

      G.stage = 'clear-' + cascade + '-' + Object.keys(set).length;
      await clearCells(set, { mult: cascade, keep: keep, bonus: bonus });
      G.stage = 'cleared-' + cascade;

      // 새 특수 블록 자리 만들기
      keep.forEach(function (k) {
        var g = grid[k.r][k.c];
        if (!g) {
          g = makeGem(k.type, k.special);
          el.gems.appendChild(g.el);
          place(g, k.r, k.c, 0);
          grid[k.r][k.c] = g;
        } else {
          g.type = k.type;
          g.special = k.special;
          paint(g);
        }
        G.runSpecials++;
        setCheer(k.special === '' ? '무지개 완성! 아무 보석과 바꿔 보세요'
          : (k.special === 'bomb' ? '폭탄 완성! 주변 3×3을 날려요'
          : '로켓 완성! 옆 보석과 바꾸면 한 줄이 사라져요'));
        if (window.Sfx) Sfx.sparkle();
        popText(k.r, k.c, k.special === '' ? '무지개!' : (k.special === 'bomb' ? '폭탄!' : '로켓!'), 'is-special');
      });

      await wait(keep.length ? 150 : 0);
      G.stage = 'refill-' + cascade;
      await refill();
      G.stage = 'refilled-' + cascade;
      cascade++;
      if (Date.now() - t0 > 4500) fxFast = true;   // 오래 걸리면 서둘러 마무리
      if (cascade > 12 || Date.now() - t0 > 9000) break;
    }
    comboBadge(0);
    G.cascade = 1;
    fxFast = false;
  }

  /** 두 칸을 맞바꾼 뒤 벌어지는 일 (콤보 포함) */
  async function attemptSwap(r1, c1, r2, c2) {
    if (G.busy || G.phase !== 'playing') return;
    if (!inB(r1, c1) || !inB(r2, c2)) return;
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return;

    G.busy = true;
    var myGen = gen;
    G.stage = 'swap-start';
    stopHint();
    deselect();
    G.lastSwap = [{ r: r1, c: c1 }, { r: r2, c: c2 }];

    var a = grid[r1][c1];
    var b = grid[r2][c2];
    if (!a || !b) { G.busy = false; return; }

    // 자리 바꾸기 (데이터 + 애니메이션)
    grid[r1][c1] = b;
    grid[r2][c2] = a;
    place(a, r2, c2, 130);
    place(b, r1, c1, 130);
    if (window.Sfx) Sfx.swipe();
    G.stage = 'swap-anim';
    await wait(140);
    if (myGen !== gen) return;
    G.stage = 'swap-done';

    var sa = a.special, sb = b.special;
    var aPos = { r: r2, c: c2 };
    var bPos = { r: r1, c: c1 };

    // ---- 특수 블록 조합 ----
    if (sa || sb) {
      var comboSet = comboPlan(a, b, aPos, bPos);
      if (comboSet) {
        G.movesLeft--;
        updateHud();
        G.stage = 'combo-plan';
        if (comboSet.convert) convertColor(comboSet.convert.type, comboSet.convert.special);
        G.stage = 'combo-converted';
        var trig = {};
        expandSpecials(comboSet.set, trig);
        await clearCells(comboSet.set, { mult: 1, bonus: comboSet.bonus || 0 });
        if (myGen !== gen) return;
        G.stage = 'combo-cleared';
        await wait(120);
        await refill();
        if (myGen !== gen) return;
        G.stage = 'combo-refilled';
        await resolveCascades(2);
        if (myGen !== gen) return;
        G.stage = 'combo-cascaded';
        await afterMove();
        G.stage = 'combo-after';
        return;
      }
    }

    // ---- 일반 매치 ----
    if (!findGroups().length) {
      // 되돌리기
      grid[r1][c1] = a;
      grid[r2][c2] = b;
      place(a, r1, c1, 150, 'cubic-bezier(.3,1.2,.5,1)');
      place(b, r2, c2, 150, 'cubic-bezier(.3,1.2,.5,1)');
      if (window.Sfx) Sfx.wrong();
      shakeSwap(r1, c1, r2, c2);
      await wait(160);
      G.lastSwap = null;
      G.busy = false;
      scheduleHint();
      return;
    }

    G.movesLeft--;
    updateHud();
    await resolveCascades(1);
    if (myGen !== gen) return;
    await afterMove();
  }

  function shakeSwap(r1, c1, r2, c2) {
    [grid[r1][c1], grid[r2][c2]].forEach(function (g) {
      if (!g) return;
      g.el.classList.add('is-wrong');
      setTimeout(function () { g.el.classList.remove('is-wrong'); }, 380);
    });
  }

  /** 특수 블록 두 개를 맞바꿨을 때의 폭발 계획 */
  function comboPlan(a, b, aPos, bPos) {
    var set = {};
    var bonus = 400;
    var convert = null;
    function add(r, c) { if (inB(r, c)) set[keyOf(r, c)] = { r: r, c: c }; }
    function addRow(r) { for (var c = 0; c < COLS; c++) add(r, c); }
    function addCol(c) { for (var r = 0; r < ROWS; r++) add(r, c); }

    var sa = a.special, sb = b.special;

    // 무지개 + 무지개 → 보드 전체
    if (sa === 'rainbow' && sb === 'rainbow') {
      for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) add(r, c);
      add(aPos.r, aPos.c); add(bPos.r, bPos.c);
      return { set: set, bonus: 1500 };
    }

    // 무지개 + (로켓/폭탄) → 그 색 전부를 그 특수 블록으로
    if (sa === 'rainbow' || sb === 'rainbow') {
      var other = sa === 'rainbow' ? b : a;
      var otherPos = sa === 'rainbow' ? bPos : aPos;
      var rainbowPos = sa === 'rainbow' ? aPos : bPos;
      if (other.special === 'rocketH' || other.special === 'rocketV' || other.special === 'bomb') {
        convert = { type: other.type, special: other.special };
        for (var rr = 0; rr < ROWS; rr++) {
          for (var cc = 0; cc < COLS; cc++) {
            var g = grid[rr][cc];
            if (g && g.type === other.type) add(rr, cc);
          }
        }
        add(rainbowPos.r, rainbowPos.c);
        add(otherPos.r, otherPos.c);
        return { set: set, bonus: 1200, convert: convert };
      }
      // 무지개 + 일반 보석 → 그 색 전부
      var target = other.type;
      if (typeof target === 'number') {
        for (var r3 = 0; r3 < ROWS; r3++) {
          for (var c3 = 0; c3 < COLS; c3++) {
            var g3 = grid[r3][c3];
            if (g3 && g3.type === target) add(r3, c3);
          }
        }
        add(rainbowPos.r, rainbowPos.c);
        add(otherPos.r, otherPos.c);
        return { set: set, bonus: 500 };
      }
      return null;
    }

    if (sa && sb) {
      // 로켓 + 로켓 → 십자
      if (isRocket(sa) && isRocket(sb)) {
        addRow(aPos.r); addCol(aPos.c);
        add(bPos.r, bPos.c);
        return { set: set, bonus: 600 };
      }
      // 폭탄 + 폭탄 → 5×5
      if (sa === 'bomb' && sb === 'bomb') {
        for (var dr = -2; dr <= 2; dr++) {
          for (var dc = -2; dc <= 2; dc++) add(aPos.r + dr, aPos.c + dc);
        }
        return { set: set, bonus: 700 };
      }
      // 로켓 + 폭탄 → 3줄 가로 + 3줄 세로
      if ((isRocket(sa) && sb === 'bomb') || (sa === 'bomb' && isRocket(sb))) {
        for (var k = -1; k <= 1; k++) {
          addRow(aPos.r + k);
          addCol(aPos.c + k);
        }
        add(bPos.r, bPos.c);
        return { set: set, bonus: 800 };
      }
    }
    return null;
  }

  function isRocket(s) { return s === 'rocketH' || s === 'rocketV'; }

  function convertColor(type, special) {
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        var g = grid[r][c];
        if (g && g.type === type && !g.special) {
          g.special = special;
          paint(g);
        }
      }
    }
    if (window.Sfx) Sfx.charge();
  }

  /* ============================================================
     한 수가 끝난 뒤 — 목표 확인 / 게임오버 / 셔플
     ============================================================ */
  async function afterMove() {
    G.lastSwap = null;
    G.stage = 'after-move';
    var myGen = gen;
    await wait(120);
    if (myGen !== gen) return;
    updateGoals();

    if (goalsMet()) {
      await levelClear();
      return;
    }
    if (G.movesLeft <= 0) {
      gameOver();
      return;
    }
    if (!hasMove()) {
      G.stage = 'shuffle';
      await shuffleBoard();
    }
    G.stage = 'after-done';
    G.busy = false;
    scheduleHint();
  }

  function goalsMet() {
    if (G.score - G.levelStartScore < G.scoreTarget) return false;
    for (var i = 0; i < G.goals.length; i++) {
      if (G.goals[i].got < G.goals[i].need) return false;
    }
    return true;
  }

  async function levelClear() {
    G.stage = 'level-clear';
    G.phase = 'clear';
    var myGen = gen;
    stopHint();
    var stars = G.movesLeft >= 5 ? 3 : (G.movesLeft >= 2 ? 2 : 1);
    var shots = Math.min(8, G.movesLeft);
    await fever();
    if (myGen !== gen) return;
    saveRun();
    if (window.GameStats) GameStats.recordLevelClear();
    if (window.App) App.onLevelClear(G);
    if (window.Sfx) { Sfx.clear(); setTimeout(function () { Sfx.win(); }, 260); }
    if (window.Confetti) window.Confetti(40);

    if (el.clearTitle) el.clearTitle.textContent = '레벨 ' + G.level + ' 클리어!';
    if (el.clearScore) el.clearScore.textContent = G.score.toLocaleString('ko-KR');
    if (el.clearNote) {
      el.clearNote.textContent = shots > 0
        ? '남은 이동 ' + shots + '번으로 로켓 피버!'
        : '딱 맞춰 클리어했어요!';
    }
    if (el.stars) {
      el.stars.innerHTML = '★★★'.split('').map(function (s, i) {
        return '<span class="' + (i < stars ? 'on' : 'off') + '">★</span>';
      }).join('');
    }
    if (el.clear) el.clear.hidden = false;
    G.runLevels++;
    G.busy = true;
  }

  /** 남은 이동만큼 로켓을 쏘는 피버 타임 */
  async function fever() {
    G.stage = 'fever';
    var myGen = gen;
    var shots = Math.min(8, G.movesLeft);
    if (shots <= 0) return;
    var set = {};
    for (var i = 0; i < shots; i++) {
      if (myGen !== gen) return;
      if (G.movesLeft <= 0) break;
      G.movesLeft--;
      updateHud();
      G.stage = 'fever-' + i;
      var horizontal = Math.random() < 0.5;
      var r = rnd(ROWS), c = rnd(COLS);
      await flyRocket(horizontal, r, c);
      for (var k = 0; k < (horizontal ? COLS : ROWS); k++) {
        if (horizontal) { if (grid[r][k]) set[keyOf(r, k)] = { r: r, c: k }; }
        else { if (grid[k][c]) set[keyOf(k, c)] = { r: k, c: c }; }
      }
      if (window.Sfx) Sfx.rocket();
    }
    var trig = {};
    expandSpecials(set, trig);
    await clearCells(set, { mult: 2, bonus: 0 });
    if (myGen !== gen) return;
    await refill();
    comboBadge(0);
  }

  function flyRocket(horizontal, r, c) {
    return new Promise(function (res) {
      var d = document.createElement('div');
      d.className = 'ry-rocket' + (horizontal ? ' is-h' : ' is-v');
      d.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><use href="#ovRocket"></use></svg>';
      if (horizontal) {
        d.style.left = '-12.5%';
        d.style.top = (r * 12.5) + '%';
      } else {
        d.style.left = (c * 12.5) + '%';
        d.style.top = '-12.5%';
      }
      el.fx.appendChild(d);
      setTimeout(function () { d.remove(); res(); }, 330);
    });
  }

  function gameOver() {
    G.phase = 'over';
    stopHint();
    saveRun();
    if (window.App) App.finishRun(G);
    if (window.Sfx) Sfx.over();
    if (el.finalScore) el.finalScore.textContent = G.score.toLocaleString('ko-KR');
    if (el.bestNote) {
      var best = window.Store ? Store.best('royal') : 0;
      el.bestNote.textContent = '최고 기록 ' + Math.max(best, G.score).toLocaleString('ko-KR') + '점';
    }
    if (el.runNote) el.runNote.textContent = '레벨 ' + G.level + ' · 보석 ' + G.runGems.toLocaleString('ko-KR') + '개 · 최고 콤보 x' + G.bestCombo;
    if (el.over) el.over.hidden = false;
    G.busy = true;
  }

  function saveRun() {
    if (window.GameStats) {
      GameStats.recordScore('royal', G.score);
      if (G.runGems) GameStats.recordGems(G.runGems);
      if (G.runSpecials) GameStats.recordSpecials(G.runSpecials);
    }
  }

  /* ============================================================
     가능한 수 / 힌트 / 셔플
     ============================================================ */
  function matchAround(r, c) {
    var g = grid[r] && grid[r][c];
    if (!g || typeof g.type !== 'number') return false;
    var n = 1, i;
    for (i = c - 1; i >= 0 && grid[r][i] && grid[r][i].type === g.type; i--) n++;
    for (i = c + 1; i < COLS && grid[r][i] && grid[r][i].type === g.type; i++) n++;
    if (n >= 3) return true;
    n = 1;
    for (i = r - 1; i >= 0 && grid[i][c] && grid[i][c].type === g.type; i--) n++;
    for (i = r + 1; i < ROWS && grid[i][c] && grid[i][c].type === g.type; i++) n++;
    return n >= 3;
  }

  function swapCreatesMatch(r1, c1, r2, c2) {
    var a = grid[r1][c1], b = grid[r2][c2];
    if (!a || !b) return false;
    grid[r1][c1] = b; grid[r2][c2] = a;
    var ok = matchAround(r1, c1) || matchAround(r2, c2);
    grid[r1][c1] = a; grid[r2][c2] = b;
    return ok;
  }

  function findMove() {
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        var g = grid[r][c];
        if (!g) continue;
        if (g.special === 'rainbow') {
          if (c + 1 < COLS) return [{ r: r, c: c }, { r: r, c: c + 1 }];
          if (c > 0) return [{ r: r, c: c }, { r: r, c: c - 1 }];
          if (r + 1 < ROWS) return [{ r: r, c: c }, { r: r + 1, c: c }];
          if (r > 0) return [{ r: r, c: c }, { r: r - 1, c: c }];
        }
        if (g.special && c + 1 < COLS && grid[r][c + 1] && grid[r][c + 1].special) {
          return [{ r: r, c: c }, { r: r, c: c + 1 }];
        }
        if (g.special && r + 1 < ROWS && grid[r + 1][c] && grid[r + 1][c].special) {
          return [{ r: r, c: c }, { r: r + 1, c: c }];
        }
        if (c + 1 < COLS && swapCreatesMatch(r, c, r, c + 1)) {
          return [{ r: r, c: c }, { r: r, c: c + 1 }];
        }
        if (r + 1 < ROWS && swapCreatesMatch(r, c, r + 1, c)) {
          return [{ r: r, c: c }, { r: r + 1, c: c }];
        }
      }
    }
    return null;
  }

  function hasMove() { return !!findMove(); }

  async function shuffleBoard() {
    if (window.Toast) Toast('움직일 수 있는 수가 없어서 섞었어요');
    if (window.Sfx) Sfx.pop();
    var guard = 0;
    do {
      // 특수 블록은 그대로 두고, 일반 보석의 색만 서로 섞는다
      var slots = [];
      for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c < COLS; c++) {
          var g = grid[r][c];
          if (g && typeof g.type === 'number' && !g.special) slots.push({ r: r, c: c });
        }
      }
      if (slots.length < 4) break;
      var types = slots.map(function (s) { return grid[s.r][s.c].type; });
      for (var i = types.length - 1; i > 0; i--) {
        var j = rnd(i + 1);
        var t = types[i]; types[i] = types[j]; types[j] = t;
      }
      slots.forEach(function (s, k) {
        var gem = grid[s.r][s.c];
        if (gem.type === types[k]) return;
        gem.type = types[k];
        paint(gem);
        gem.el.classList.add('is-spin');
        (function (node) { setTimeout(function () { node.classList.remove('is-spin'); }, 460); })(gem.el);
      });
      guard++;
    } while (guard < 40 && (runsOf().length || !hasMove()));
    await wait(460);
  }

  function scheduleHint() {
    stopHint();
    if (G.phase !== 'playing') return;
    hintTimer = setTimeout(function () {
      if (G.busy || G.phase !== 'playing') return;
      var mv = findMove();
      if (!mv) return;
      hintCells = mv;
      hintCells.forEach(function (p) {
        var g = grid[p.r][p.c];
        if (g) g.el.classList.add('is-hint');
      });
      hintOn = true;
      if (el.hint) el.hint.textContent = '이 두 보석을 바꿔 볼까요?';
    }, HINT_DELAY);
  }

  function stopHint() {
    if (hintTimer) { clearTimeout(hintTimer); hintTimer = null; }
    if (hintOn) {
      hintCells.forEach(function (p) {
        var g = grid[p.r] && grid[p.r][p.c];
        if (g) g.el.classList.remove('is-hint');
      });
      hintOn = false;
      hintCells = [];
      if (el.hint) el.hint.textContent = '보석을 밀거나, 두 번 눌러서 자리를 바꿔요';
    }
  }

  /* ============================================================
     입력 — 스와이프 & 탭-탭
     ============================================================ */
  function cellFromPoint(clientX, clientY) {
    var rect = el.board.getBoundingClientRect();
    var x = (clientX - rect.left) / rect.width;
    var y = (clientY - rect.top) / rect.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return null;
    var c = Math.min(COLS - 1, Math.floor(x * COLS));
    var r = Math.min(ROWS - 1, Math.floor(y * ROWS));
    return { r: r, c: c };
  }

  function select(r, c) {
    deselect();
    selected = { r: r, c: c };
    var g = grid[r][c];
    if (g) g.el.classList.add('is-selected');
  }

  function deselect() {
    if (!selected) return;
    var g = grid[selected.r] && grid[selected.r][selected.c];
    if (g) g.el.classList.remove('is-selected');
    selected = null;
  }

  function onPointerDown(e) {
    if (G.phase !== 'playing' || G.busy) return;
    var p = cellFromPoint(e.clientX, e.clientY);
    if (!p) return;
    drag = {
      id: e.pointerId, r: p.r, c: p.c,
      x0: e.clientX, y0: e.clientY, dir: null,
      dx: 0, dy: 0, nr: p.r, nc: p.c
    };
    stopHint();
    try { el.board.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
  }

  function onPointerMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var px = cellPx();
    var dx = e.clientX - drag.x0;
    var dy = e.clientY - drag.y0;

    if (!drag.dir) {
      var threshold = Math.max(5, px * 0.16);
      if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;
      drag.dir = Math.abs(dx) >= Math.abs(dy) ? 'h' : 'v';
      drag.nr = drag.r + (drag.dir === 'v' ? (dy > 0 ? 1 : -1) : 0);
      drag.nc = drag.c + (drag.dir === 'h' ? (dx > 0 ? 1 : -1) : 0);
      if (!inB(drag.nr, drag.nc)) { drag.dir = null; return; }
      drag.a = grid[drag.r][drag.c];
      drag.b = grid[drag.nr][drag.nc];
      if (!drag.a || !drag.b) { drag.dir = null; return; }
      drag.a.el.style.transition = 'none';
      drag.b.el.style.transition = 'none';
      deselect();
    }
    if (!drag.dir) return;

    var along = drag.dir === 'h' ? dx : dy;
    along = clamp(along, -px, px);
    drag.dx = drag.dir === 'h' ? along : 0;
    drag.dy = drag.dir === 'v' ? along : 0;

    var ax = (drag.dx / px) * 100;
    var ay = (drag.dy / px) * 100;
    drag.a.el.style.transform = 'translate3d(' + (drag.c * 100 + ax) + '%,' + (drag.r * 100 + ay) + '%,0)';
    drag.b.el.style.transform = 'translate3d(' + (drag.nc * 100 - ax) + '%,' + (drag.nr * 100 - ay) + '%,0)';
    if (e.cancelable) e.preventDefault();
  }

  function onPointerUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var d = drag;
    drag = null;
    try { el.board.releasePointerCapture(e.pointerId); } catch (err) { /* noop */ }

    if (!d.dir) {
      handleTap(d.r, d.c);
      return;
    }
    var px = cellPx();
    var along = d.dir === 'h' ? d.dx : d.dy;
    var a = d.a, b = d.b;
    if (!a || !b) return;

    if (Math.abs(along) > px * 0.42) {
      attemptSwap(d.r, d.c, d.nr, d.nc);
    } else {
      place(a, d.r, d.c, 150, 'cubic-bezier(.3,1.3,.5,1)');
      place(b, d.nr, d.nc, 150, 'cubic-bezier(.3,1.3,.5,1)');
    }
  }

  function onPointerCancel() {
    if (!drag) return;
    var d = drag;
    drag = null;
    if (d.dir && d.a && d.b) {
      place(d.a, d.r, d.c, 140);
      place(d.b, d.nr, d.nc, 140);
    }
  }

  function handleTap(r, c) {
    if (selected) {
      if (selected.r === r && selected.c === c) { deselect(); return; }
      if (Math.abs(selected.r - r) + Math.abs(selected.c - c) === 1) {
        var s = selected;
        deselect();
        attemptSwap(s.r, s.c, r, c);
        return;
      }
    }
    select(r, c);
    if (window.Sfx) Sfx.tap();
  }

  /* ============================================================
     화면 갱신
     ============================================================ */
  function updateHud() {
    if (el.level) el.level.textContent = String(G.level);
    if (el.score) el.score.textContent = G.score.toLocaleString('ko-KR');
    if (el.moves) el.moves.textContent = (G.phase === 'idle') ? '–' : String(Math.max(0, G.movesLeft));
    if (el.movesCell) el.movesCell.classList.toggle('is-low', G.movesLeft <= 3);
    updateGoals();
  }

  function updateGoals() {
    if (!el.goals) return;
    if (G.phase === 'idle' || !G.goals.length) { el.goals.innerHTML = ''; return; }
    var html = '';
    var levelScore = Math.max(0, G.score - G.levelStartScore);
    G.goals.forEach(function (g) {
      var done = g.got >= g.need;
      html += '<div class="goal-chip' + (done ? ' is-done' : '') + '">' +
        Gems.icon(g.t) +
        '<b>' + Math.min(g.got, g.need) + '<span>/' + g.need + '</span></b>' +
        (done ? '<span class="chip-check">✓</span>' : '') +
        '</div>';
    });
    var scoreDone = levelScore >= G.scoreTarget;
    html += '<div class="goal-chip goal-score' + (scoreDone ? ' is-done' : '') + '">' +
      '<span class="star-ico">⭐</span>' +
      '<b>' + Math.min(levelScore, G.scoreTarget).toLocaleString('ko-KR') +
      '<span>/' + G.scoreTarget.toLocaleString('ko-KR') + '</span></b>' +
      (scoreDone ? '<span class="chip-check">✓</span>' : '') +
      '</div>';
    el.goals.innerHTML = html;
  }

  function updateIdleNote() {
    if (!el.note) return;
    var left = window.Store ? Store.remaining() : 0;
    el.note.textContent = '오늘 남은 횟수 ' + left + '회';
  }

  /* ============================================================
     시작 / 정지
     ============================================================ */
  function startLevel(n) {
    bumpGen();
    G.level = n;
    G.phase = 'playing';
    G.busy = true;
    stopHint();
    hideOverlays();
    var cfg = levelConfig(n);
    G.goals = cfg.goals.map(function (g) { return { t: g.t, need: g.n, got: 0 }; });
    G.scoreTarget = cfg.score;
    G.levelStartScore = G.score;
    G.movesLeft = cfg.moves;
    G.cascade = 1;
    comboBadge(0);
    updateHud();
    newBoard();
    G.busy = false;
    scheduleHint();
    setCheer('레벨 ' + n + '! 목표를 향해 가요');
    if (window.Sfx) Sfx.start();
  }

  function start() {
    G.score = 0;
    G.levelStartScore = 0;
    G.runGems = 0;
    G.runSpecials = 0;
    G.runLevels = 0;
    G.bestCombo = 1;
    G.runSaved = false;
    G.lastSwap = null;
    startLevel(1);
  }

  function hideOverlays() {
    if (el.idle) el.idle.hidden = true;
    if (el.clear) el.clear.hidden = true;
    if (el.over) el.over.hidden = true;
  }

  function toIdle() {
    bumpGen();
    var wasRun = (G.phase === 'playing' || G.phase === 'clear');
    if (wasRun) saveRun();
    if (wasRun && window.App && App.finishRun) App.finishRun(G);
    G.phase = 'idle';
    G.busy = false;
    stopHint();
    deselect();
    hideOverlays();
    if (el.idle) el.idle.hidden = false;
    updateHud();
    updateIdleNote();
  }

  function nextLevel() {
    if (el.clear) el.clear.hidden = true;
    // 다음 레벨도 같은 판(같은 놀이 횟수)에서 이어진다
    scoreRound();
    G.phase = 'playing';
    G.busy = false;
    startLevel(G.level + 1);
  }

  function scoreRound() {
    if (window.GameStats) GameStats.recordScore('royal', G.score);
  }

  function pause() { G.paused = true; stopHint(); }
  function resume() { G.paused = false; if (G.phase === 'playing' && !G.busy) scheduleHint(); }

  /* ============================================================
     초기화
     ============================================================ */
  function init() {
    el.board = $('ryBoard');
    el.cells = $('ryCells');
    el.gems = $('ryGems');
    el.fx = $('ryFx');
    el.goals = $('ryGoals');
    el.level = $('ryLevel');
    el.score = $('ryScore');
    el.moves = $('ryMoves');
    el.movesCell = $('ryMovesCell');
    el.combo = $('ryCombo');
    el.hint = $('ryHint');
    el.note = $('ryNote');
    el.cheerText = $('ryCheerText');
    el.idle = $('ryIdle');
    el.clear = $('ryLevelClear');
    el.clearTitle = $('ryClearTitle');
    el.clearScore = $('ryClearScore');
    el.clearNote = $('ryClearNote');
    el.stars = $('ryStars');
    el.over = $('ryGameOver');
    el.finalScore = $('ryFinalScore');
    el.bestNote = $('ryBestNote');
    el.runNote = $('ryRunNote');
    el.resultPlayer = $('ryResultPlayer');

    if (window.Gems) Gems.install();
    buildCellsDom();

    fitBoard();
    requestAnimationFrame(function () { fitBoard(); });
    window.addEventListener('resize', fitBoard);
    window.addEventListener('orientationchange', function () { setTimeout(fitBoard, 120); });

    if (el.board) {
      el.board.addEventListener('pointerdown', onPointerDown);
      el.board.addEventListener('pointermove', onPointerMove);
      el.board.addEventListener('pointerup', onPointerUp);
      el.board.addEventListener('pointercancel', onPointerCancel);
      el.board.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }
    // 시작 화면에도 보드가 보이도록 빈 보드를 한 번 깔아 둔다
    newBoard();
    updateHud();
    updateIdleNote();
  }

  window.Royal = {
    init: init,
    start: start,
    nextLevel: nextLevel,
    toIdle: toIdle,
    pause: pause,
    resume: resume,
    updateIdleNote: updateIdleNote,
    refresh: updateHud,
    /* ---- 검증·디버그용 ---- */
    _state: function () {
      return {
        phase: G.phase, level: G.level, score: G.score, movesLeft: G.movesLeft,
        goals: G.goals.map(function (g) { return { t: g.t, need: g.need, got: g.got }; }),
        scoreTarget: G.scoreTarget, busy: G.busy, stage: G.stage, runGems: G.runGems, bestCombo: G.bestCombo
      };
    },
    _board: function () {
      return grid.map(function (row) {
        return row.map(function (g) { return g ? { type: g.type, special: g.special } : null; });
      });
    },
    _findMove: findMove,
    _hasMove: hasMove,
    _groups: function () {
      return findGroups().map(function (g) {
        return { type: g.type, cells: g.cells.length, special: g.special };
      });
    },
    _swap: function (r1, c1, r2, c2) { return attemptSwap(r1, c1, r2, c2); },
    _hintNow: function () { stopHint(); var mv = findMove(); if (mv) { hintCells = mv; mv.forEach(function (p) { var g = grid[p.r][p.c]; if (g) g.el.classList.add('is-hint'); }); hintOn = true; } return mv; },
    /** 테스트용: 숫자 배열(또는 'r')로 보드를 새로 깐다 */
    _setBoard: function (rows) {
      bumpGen();
      clearBoardDom();
      grid = [];
      for (var r = 0; r < ROWS; r++) {
        grid.push([]);
        for (var c = 0; c < COLS; c++) {
          var v = rows[r] ? rows[r][c] : undefined;
          var type, sp = '';
          if (v && typeof v === 'object') {
            type = (v.t === 'rainbow' || v.type === 'rainbow') ? 'rainbow'
              : (typeof v.t === 'number' ? v.t : (typeof v.type === 'number' ? v.type : rnd(6)));
            sp = v.s || v.special || '';
          } else if (v === 'r' || v === 'R') {
            type = 'rainbow';
          } else {
            type = (typeof v === 'number') ? v : rnd(6);
          }
          var g = makeGem(type, sp);
          grid[r][c] = g;
          el.gems.appendChild(g.el);
          place(g, r, c, 0);
        }
      }
      G.busy = false;
      G.phase = 'playing';
      hideOverlays();
      updateHud();
      scheduleHint();
    },
    /** 테스트용: 보드 배열의 값을 그대로 다시 칠한다 */
    _paintBoard: function () {
      for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) if (grid[r][c]) paint(grid[r][c]);
    },
    _setSpecial: function (r, c, special) {
      if (!grid[r] || !grid[r][c]) return;
      var g = grid[r][c];
      if (special === 'rainbow') g.type = 'rainbow';
      g.special = special;
      paint(g);
    },
    _setMoves: function (n) { G.movesLeft = n; updateHud(); },
    /** 테스트용: 목표를 거의 다 채운 상태로 */
    _clearReady: function () {
      G.goals.forEach(function (g) { g.got = g.need; });
      G.score = Math.max(G.score, G.levelStartScore + G.scoreTarget);
      updateHud();
    },
    _forceShuffle: function () { return shuffleBoard(); },
    _newBoard: function () {
      bumpGen();
      newBoard();
      G.busy = false;
      G.phase = 'playing';
      hideOverlays();
      updateHud();
      scheduleHint();
    },
    /** 테스트용: 이동 소모 없이 보드에 생긴 매치만 정리 */
    _resolveOnly: function () {
      G.busy = true;
      return resolveCascades(1).then(function () { G.busy = false; updateHud(); });
    },
    _fever: function () { return fever(); },
    _phase: function () { return G.phase; }
  };
})();
