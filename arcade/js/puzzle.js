/* ============================================================
   🧩 퍼즐 블라스트 — 8×8 블록 퍼즐 (Block Blast 스타일)
   - 트레이에 3개씩 주어지는 블록을 판에 놓아 가로·세로 한 줄을 채우면 터짐
   - 끌어서 놓기(손가락은 살짝 위로 띄워 미리보기) + 골라서 탭해 놓기 둘 다 지원
   - 줄 클리어 파티클·점수 팝업·콤보 배수·효과음
   ============================================================ */
(function () {
  'use strict';

  var N = 8;
  var COLORS = 7;              // 1 ~ 7
  var PLACE_PER_CELL = 5;      // 블록 한 칸 놓을 때 점수
  var LINE_BASE = 100;         // 한 줄 클리어 기본 점수
  var MULTI_BONUS = 50;        // 두 줄 이상일 때 줄마다 추가
  var MAX_MULT = 5;            // 콤보 배수 상한

  /* ---------------- 블록 모양 ---------------- */
  function shape(id, weight, cells) {
    var rows = 0, cols = 0;
    cells.forEach(function (p) {
      if (p[0] + 1 > rows) rows = p[0] + 1;
      if (p[1] + 1 > cols) cols = p[1] + 1;
    });
    return { id: id, weight: weight, cells: cells, rows: rows, cols: cols, size: cells.length };
  }
  function box(rows, cols) {
    var out = [];
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) out.push([r, c]);
    return out;
  }
  function line(n, vertical) {
    var out = [];
    for (var i = 0; i < n; i++) out.push(vertical ? [i, 0] : [0, i]);
    return out;
  }

  var SHAPES = [
    shape('dot', 4, [[0, 0]]),
    shape('h2', 5, line(2, false)),
    shape('v2', 5, line(2, true)),
    shape('h3', 4, line(3, false)),
    shape('v3', 4, line(3, true)),
    shape('h4', 2, line(4, false)),
    shape('v4', 2, line(4, true)),
    shape('h5', 1, line(5, false)),
    shape('v5', 1, line(5, true)),
    shape('sq2', 4, box(2, 2)),
    shape('box23', 2, box(2, 3)),
    shape('box32', 2, box(3, 2)),
    shape('sq3', 1, box(3, 3)),
    // 2×2 모서리 (L·역L 네 가지)
    shape('cr1', 2, [[0, 0], [1, 0], [1, 1]]),
    shape('cr2', 2, [[0, 0], [0, 1], [1, 0]]),
    shape('cr3', 2, [[0, 0], [0, 1], [1, 1]]),
    shape('cr4', 2, [[0, 1], [1, 0], [1, 1]]),
    // 긴 L자 (ㄱ·ㄴ)
    shape('L1', 1, [[0, 0], [1, 0], [2, 0], [2, 1]]),
    shape('L2', 1, [[0, 1], [1, 1], [2, 1], [2, 0]]),
    shape('L3', 1, [[0, 0], [0, 1], [0, 2], [1, 0]]),
    shape('L4', 1, [[0, 0], [0, 1], [0, 2], [1, 2]]),
    // T자
    shape('T1', 1, [[0, 0], [0, 1], [0, 2], [1, 1]]),
    shape('T2', 1, [[0, 1], [1, 0], [1, 1], [1, 2]]),
    shape('T3', 1, [[0, 0], [1, 0], [1, 1], [2, 0]]),
    shape('T4', 1, [[0, 1], [1, 0], [1, 1], [2, 1]]),
    // S·Z
    shape('S1', 1, [[0, 1], [0, 2], [1, 0], [1, 1]]),
    shape('Z1', 1, [[0, 0], [0, 1], [1, 1], [1, 2]]),
    shape('S2', 1, [[0, 0], [1, 0], [1, 1], [2, 1]]),
    shape('Z2', 1, [[0, 1], [1, 0], [1, 1], [2, 0]])
  ];
  var SMALL = [
    SHAPES[0], SHAPES[1], SHAPES[2], SHAPES[13], SHAPES[14], SHAPES[15], SHAPES[16]
  ];

  /* ---------------- 상태 ---------------- */
  var boardEl, cellsEl, fxEl, trayEl, shellEl, wrapEl;
  var elScore, elCombo, elBest;
  var cells = [];
  var grid = [];
  var tray = [];
  var state = 'idle';          // idle | playing | over
  var score = 0;
  var best = 0;
  var combo = 1;
  var maxCombo = 1;
  var linesMade = 0;
  var busy = false;
  var selected = -1;
  var drag = null;
  var registered = false;
  var previewCells = [];

  function $(id) { return document.getElementById(id); }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function num(n) { return (Number(n) || 0).toLocaleString('ko-KR'); }
  function emptyGrid() {
    var g = [];
    for (var i = 0; i < N * N; i++) g.push(0);
    return g;
  }

  /* ---------------- 초기화 ---------------- */
  function init() {
    boardEl = $('pbBoard');
    cellsEl = $('pbCells');
    fxEl = $('pbFx');
    trayEl = $('pbTray');
    shellEl = $('pbShell');
    wrapEl = $('pbWrap');
    elScore = $('pbScore');
    elCombo = $('pbCombo');
    elBest = $('pbBest');
    if (!boardEl || !cellsEl) return;

    best = window.Store ? Store.best('puzzle') : 0;
    if (elBest) elBest.textContent = num(best);

    grid = emptyGrid();
    tray = [null, null, null];
    buildCells();
    wireBoard();
    renderBoard();
    renderTray();
    renderScore();
    layout();

    if (window.ResizeObserver) {
      new ResizeObserver(function () { layout(); }).observe(wrapEl || boardEl);
    } else {
      window.addEventListener('resize', layout);
    }
    window.addEventListener('resize', function () { layout(); });
    updateIdleNote();
  }

  function buildCells() {
    cellsEl.innerHTML = '';
    cells = [];
    for (var r = 0; r < N; r++) {
      for (var c = 0; c < N; c++) {
        var el = document.createElement('div');
        el.className = 'pb-cell';
        el.dataset.r = String(r);
        el.dataset.c = String(c);
        el.setAttribute('role', 'gridcell');
        el.appendChild(document.createElement('i'));
        cellsEl.appendChild(el);
        cells.push(el);
      }
    }
  }

  /** 보드와 트레이 크기를 화면에 맞춰 계산 */
  function layout() {
    if (!boardEl || !shellEl) return;
    var host = wrapEl || shellEl;
    var availW = host.clientWidth;
    var availH = host.clientHeight;
    if (!availW) return;
    var gap = parseFloat(window.getComputedStyle(host).rowGap) || 8;
    var hint = $('pbHint');
    var hintH = (hint && window.getComputedStyle(hint).display !== 'none') ? hint.offsetHeight : 0;
    var below = hintH + gap;               // 트레이 아래 힌트 + 사이 간격

    // 트레이 높이는 보드 크기 비례로만 정해진다 → 1×5 세로 막대가 와도 절대 늘지 않음
    var idealTray = clamp(Math.round(availW * 0.34), 96, 140);
    // 보드는 폭만큼은 꼭 보이게 — 트레이는 남는 높이까지만 쓴다
    var maxTray = Math.max(72, availH - availW - below - gap);
    var trayH = clamp(Math.min(idealTray, maxTray), 72, idealTray);

    var size = Math.floor(Math.min(availW, availH - trayH - below - gap));
    size = clamp(size, 180, 460);
    boardEl.style.width = size + 'px';
    boardEl.style.height = size + 'px';

    if (trayEl && trayEl.clientWidth) {
      trayEl.style.setProperty('--tray-h', trayH + 'px');
      var slotW = (trayEl.clientWidth - 12 - 12) / 3;
      var tcell = Math.floor((slotW - 10) / 3) - 2;
      tcell = clamp(tcell, 14, 34);
      trayEl.style.setProperty('--tcell', tcell + 'px');
      fitTrayPieces();
    }
  }

  /** 슬롯 크기 안에 들어가도록 조각 미리보기를 축소 (조각마다 칸 크기 계산) */
  function fitTrayPieces() {
    if (!trayEl) return;
    var tcell = parseFloat(window.getComputedStyle(trayEl).getPropertyValue('--tcell')) || 26;
    var gap = 2;
    var pad = 6;                          // 슬롯 안쪽 여백
    var slot = trayEl.querySelector('.pb-slot');
    var slotW = slot ? slot.clientWidth : 0;
    var slotH = slot ? slot.clientHeight : 0;
    if (!slotW || !slotH) return;
    Array.prototype.forEach.call(trayEl.querySelectorAll('.pb-piece'), function (btn) {
      var shp = btn.querySelector('.pb-shape');
      if (!shp) return;
      var cols = Number(shp.style.getPropertyValue('--cols')) || 1;
      var rows = Number(shp.style.getPropertyValue('--rows')) || 1;
      var w = cols * tcell + (cols - 1) * gap;
      var h = rows * tcell + (rows - 1) * gap;
      var fit = Math.min(1, (slotW - pad) / w, (slotH - pad) / h);
      fit = clamp(fit, 0.38, 1);
      // 칸·사이 간격을 같이 줄여 슬롯 안에 꼭 들어가게 (레이아웃 밖으로 넘치지 않음)
      var cell = Math.floor(tcell * fit * 10) / 10;
      var g = Math.max(1, Math.round(gap * fit * 10) / 10);
      shp.style.setProperty('--ptcell', cell + 'px');
      shp.style.setProperty('--pgap', g + 'px');
      btn.setAttribute('data-fit', String(Math.round(fit * 100) / 100));
    });
  }

  function measure() {
    var rect = boardEl.getBoundingClientRect();
    var pad = parseFloat(window.getComputedStyle(boardEl).paddingLeft) || 6;
    var cell = (rect.width - pad * 2) / N;
    return { left: rect.left + pad, top: rect.top + pad, cell: cell, pad: pad, rect: rect, size: rect.width };
  }

  /* ---------------- 블록 고르기 ---------------- */
  function pickShape() {
    var total = 0;
    SHAPES.forEach(function (s) { total += s.weight; });
    var k = Math.random() * total;
    for (var i = 0; i < SHAPES.length; i++) {
      k -= SHAPES[i].weight;
      if (k <= 0) return SHAPES[i];
    }
    return SHAPES[0];
  }
  function pickColor() {
    return 1 + Math.floor(Math.random() * COLORS);
  }
  function makePiece() {
    return { shape: pickShape(), color: pickColor() };
  }
  function refill() {
    tray = [makePiece(), makePiece(), makePiece()];
    // 세 개 다 큰 블록이면 하나는 작은 블록으로 (아이가 숨 쉴 틈)
    var hasSmall = tray.some(function (p) { return p.shape.size <= 2; });
    if (!hasSmall) {
      tray[2] = { shape: SMALL[Math.floor(Math.random() * SMALL.length)], color: pickColor() };
    }
  }

  /* ---------------- 보드 계산 ---------------- */
  function cellIndex(r, c) { return r * N + c; }

  function canPlace(piece, r0, c0) {
    if (!piece) return false;
    var cellsArr = piece.shape.cells;
    for (var i = 0; i < cellsArr.length; i++) {
      var r = r0 + cellsArr[i][0];
      var c = c0 + cellsArr[i][1];
      if (r < 0 || r >= N || c < 0 || c >= N) return false;
      if (grid[cellIndex(r, c)]) return false;
    }
    return true;
  }

  function placeIndices(piece, r0, c0) {
    return piece.shape.cells.map(function (p) { return cellIndex(r0 + p[0], c0 + p[1]); });
  }

  /** 지금 보드에서 꽉 찬 가로·세로 줄 찾기 */
  function fullLines(g) {
    var rows = [], cols = [], r, c, ok;
    for (r = 0; r < N; r++) {
      ok = true;
      for (c = 0; c < N; c++) { if (!g[cellIndex(r, c)]) { ok = false; break; } }
      if (ok) rows.push(r);
    }
    for (c = 0; c < N; c++) {
      ok = true;
      for (r = 0; r < N; r++) { if (!g[cellIndex(r, c)]) { ok = false; break; } }
      if (ok) cols.push(c);
    }
    return { rows: rows, cols: cols };
  }

  function linesToCells(full) {
    var set = {};
    full.rows.forEach(function (r) {
      for (var c = 0; c < N; c++) set[cellIndex(r, c)] = true;
    });
    full.cols.forEach(function (c) {
      for (var r = 0; r < N; r++) set[cellIndex(r, c)] = true;
    });
    return Object.keys(set).map(Number);
  }

  function anyPlaceable() {
    var alive = tray.filter(Boolean);
    for (var i = 0; i < alive.length; i++) {
      var p = alive[i];
      var maxR = N - p.shape.rows;
      var maxC = N - p.shape.cols;
      for (var r = 0; r <= maxR; r++) {
        for (var c = 0; c <= maxC; c++) {
          if (canPlace(p, r, c)) return true;
        }
      }
    }
    return false;
  }

  /* ---------------- 그리기 ---------------- */
  function renderBoard(newCells) {
    var mark = {};
    (newCells || []).forEach(function (i) { mark[i] = true; });
    previewCells = [];
    for (var i = 0; i < N * N; i++) {
      var el = cells[i];
      var v = grid[i];
      var cls = 'pb-cell';
      if (v) cls += ' is-filled';
      if (mark[i]) cls += ' is-new';
      el.className = cls;
      var blk = el.firstChild;
      if (v) {
        blk.className = 'pb-blk';
        blk.setAttribute('data-c', String(v));
      } else {
        blk.className = '';
        blk.removeAttribute('data-c');
      }
    }
  }

  function renderScore() {
    if (elScore) elScore.textContent = num(score);
    if (elBest) elBest.textContent = num(best);
    if (elCombo) {
      var m = Math.min(MAX_MULT, combo);
      elCombo.textContent = 'x' + m;
      elCombo.classList.toggle('is-hot', combo > 1);
    }
  }

  function renderTray() {
    if (!trayEl) return;
    trayEl.innerHTML = '';
    for (var i = 0; i < 3; i++) {
      var slot = document.createElement('div');
      slot.className = 'pb-slot';
      slot.dataset.slot = String(i);
      var piece = tray[i];
      if (piece) {
        slot.appendChild(buildTrayPiece(piece, i));
      } else {
        slot.classList.add('is-empty');
        var done = document.createElement('span');
        done.className = 'pb-done';
        done.setAttribute('aria-hidden', 'true');
        done.textContent = '✓';
        slot.appendChild(done);
      }
      trayEl.appendChild(slot);
    }
    fitTrayPieces();
  }

  function buildTrayPiece(piece, idx) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pb-piece' + (selected === idx ? ' is-selected' : '');
    btn.dataset.slot = String(idx);
    btn.setAttribute('aria-label', '블록 ' + (idx + 1) + ' 놓기');
    var shp = document.createElement('span');
    shp.className = 'pb-shape';
    shp.style.setProperty('--cols', String(piece.shape.cols));
    shp.style.setProperty('--rows', String(piece.shape.rows));
    var taken = {};
    piece.shape.cells.forEach(function (p) { taken[p[0] + ':' + p[1]] = true; });
    for (var r = 0; r < piece.shape.rows; r++) {
      for (var c = 0; c < piece.shape.cols; c++) {
        var cell = document.createElement('i');
        if (taken[r + ':' + c]) {
          cell.className = 'pb-sc is-blk pb-blk';
          cell.setAttribute('data-c', String(piece.color));
        } else {
          cell.className = 'pb-sc';
        }
        shp.appendChild(cell);
      }
    }
    btn.appendChild(shp);
    btn.addEventListener('pointerdown', onTrayDown);
    btn.addEventListener('click', function (e) { e.preventDefault(); });
    return btn;
  }

  function updateTraySelection() {
    if (!trayEl) return;
    Array.prototype.forEach.call(trayEl.querySelectorAll('.pb-piece'), function (b) {
      b.classList.toggle('is-selected', Number(b.dataset.slot) === selected);
    });
  }

  /* ---------------- 미리보기 ---------------- */
  function clearPreview() {
    previewCells.forEach(function (i) {
      if (cells[i]) cells[i].classList.remove('is-ghost', 'is-will-clear');
    });
    previewCells = [];
  }

  function setPreview(indices, willClear) {
    clearPreview();
    indices.forEach(function (i) {
      if (!cells[i]) return;
      cells[i].classList.add('is-ghost');
      previewCells.push(i);
    });
    (willClear || []).forEach(function (i) {
      if (!cells[i]) return;
      cells[i].classList.add('is-will-clear');
      if (previewCells.indexOf(i) < 0) previewCells.push(i);
    });
  }

  /** 놓았을 때 터질 줄까지 미리 계산 */
  function previewInfo(piece, r0, c0) {
    var g = grid.slice();
    placeIndices(piece, r0, c0).forEach(function (i) { g[i] = piece.color; });
    var full = fullLines(g);
    return { full: full, cells: linesToCells(full) };
  }

  /* ---------------- 트레이 조작 ---------------- */
  function slotFromEvent(e) {
    var el = e.currentTarget;
    return Number(el.dataset.slot);
  }

  function onTrayDown(e) {
    if (state !== 'playing' || busy) return;
    var idx = slotFromEvent(e);
    if (!tray[idx]) return;
    if (e.button != null && e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    var btn = e.currentTarget;
    drag = {
      idx: idx,
      id: e.pointerId,
      type: e.pointerType || 'mouse',
      x0: e.clientX,
      y0: e.clientY,
      moved: false,
      btn: btn,
      rect: btn.getBoundingClientRect(),
      ghost: null,
      anchor: null
    };
    try { btn.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
    window.addEventListener('pointermove', onDragMove, { passive: false });
    window.addEventListener('pointerup', onDragUp);
    window.addEventListener('pointercancel', onDragEnd);
  }

  function onDragMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dx = e.clientX - drag.x0;
    var dy = e.clientY - drag.y0;
    if (!drag.moved) {
      if (Math.abs(dx) + Math.abs(dy) < 8) return;
      drag.moved = true;
      beginGhost();
    }
    e.preventDefault();
    moveGhost(e.clientX, e.clientY);
  }

  function beginGhost() {
    var g = measure();
    var piece = tray[drag.idx];
    if (!piece) return;
    drag.geo = g;
    var tcell = parseFloat(window.getComputedStyle(trayEl).getPropertyValue('--tcell')) || 26;
    var pitch = tcell + 2;                 // 트레이에서 칸 사이 간격까지 포함한 한 칸
    // 트레이에서 축소돼 보이는 조각이면 그만큼 보정해서 잡은 자리를 그대로 유지한다
    var shp = drag.btn ? drag.btn.querySelector('.pb-shape') : null;
    var srect = shp ? shp.getBoundingClientRect() : drag.rect;
    var shownW = srect.width || (piece.shape.cols * pitch);
    var shownCell = (srect.width ? shownW / piece.shape.cols : pitch);
    drag.scale = g.cell / (shownCell || pitch);
    // 손가락에 가리지 않게 위로 띄운다
    drag.lift = drag.type === 'touch' ? Math.min(84, g.cell * 1.8) : 0;
    var gx = (drag.x0 - srect.left) / (shownCell || pitch) * g.cell;
    var gy = (drag.y0 - srect.top) / (shownCell || pitch) * g.cell;
    drag.grabX = clamp(gx, 0, piece.shape.cols * g.cell);
    drag.grabY = clamp(gy, 0, piece.shape.rows * g.cell);
    drag.ghost = buildGhost(piece, g.cell);
    document.body.appendChild(drag.ghost);
    document.body.classList.add('pb-dragging');
    if (window.Sfx) Sfx.tap();
    // 선택 상태는 잠시 푼다
    if (selected >= 0) {
      selected = -1;
      updateTraySelection();
      clearPreview();
    }
  }

  function buildGhost(piece, cell) {
    var g = document.createElement('div');
    g.className = 'pb-drag';
    g.style.gridTemplateColumns = 'repeat(' + piece.shape.cols + ', ' + cell + 'px)';
    g.style.gridAutoRows = cell + 'px';
    var taken = {};
    piece.shape.cells.forEach(function (p) { taken[p[0] + ':' + p[1]] = true; });
    for (var r = 0; r < piece.shape.rows; r++) {
      for (var c = 0; c < piece.shape.cols; c++) {
        var holder = document.createElement('span');
        holder.className = 'pb-gcell';
        if (taken[r + ':' + c]) {
          var blk = document.createElement('i');
          blk.className = 'pb-blk';
          blk.setAttribute('data-c', String(piece.color));
          holder.appendChild(blk);
        }
        g.appendChild(holder);
      }
    }
    return g;
  }

  function moveGhost(px, py) {
    if (!drag || !drag.ghost) return;
    var g = drag.geo;
    var left = px - drag.grabX;
    var top = py - drag.lift - drag.grabY;
    drag.ghost.style.transform = 'translate(' + left + 'px,' + top + 'px)';

    var piece = tray[drag.idx];
    if (!piece) return;
    // 블록의 왼쪽 위 칸이 어디에 놓이는지
    var col = Math.round((left - g.left) / g.cell);
    var row = Math.round((top - g.top) / g.cell);
    var ok = canPlace(piece, row, col);
    drag.ghost.classList.toggle('is-bad', !ok);
    if (ok) {
      var info = previewInfo(piece, row, col);
      setPreview(placeIndices(piece, row, col), info.cells);
      drag.anchor = { row: row, col: col, ok: true };
    } else {
      clearPreview();
      drag.anchor = { row: row, col: col, ok: false };
    }
  }

  function onDragUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var d = drag;
    var moved = d.moved;
    var anchor = d.anchor;
    var idx = d.idx;
    unbindDrag();

    if (moved) {
      if (anchor && anchor.ok && tray[idx]) {
        applyPlace(idx, anchor.row, anchor.col);
      } else {
        clearPreview();
        if (window.Sfx) Sfx.tap();
      }
    } else {
      // 살짝 눌렀다 떼면 블록 고르기
      selected = (selected === idx) ? -1 : idx;
      updateTraySelection();
      clearPreview();
      if (selected >= 0 && window.Sfx) Sfx.tap();
    }
  }

  function onDragEnd() { unbindDrag(); clearPreview(); }

  function unbindDrag() {
    if (drag && drag.ghost) {
      drag.ghost.remove();
      drag.ghost = null;
    }
    document.body.classList.remove('pb-dragging');
    drag = null;
    window.removeEventListener('pointermove', onDragMove);
    window.removeEventListener('pointerup', onDragUp);
    window.removeEventListener('pointercancel', onDragEnd);
    clearPreview();
  }

  /* ---------------- 보드 조작 ---------------- */
  function wireBoard() {
    boardEl.addEventListener('click', onBoardClick);
    boardEl.addEventListener('pointermove', onBoardHover);
    boardEl.addEventListener('pointerleave', function () {
      if (!drag) clearPreview();
    });
  }

  function cellFromPoint(px, py) {
    var g = measure();
    var col = Math.floor((px - g.left) / g.cell);
    var row = Math.floor((py - g.top) / g.cell);
    if (row < 0 || row >= N || col < 0 || col >= N) return null;
    return { row: row, col: col, geo: g };
  }

  function anchorForTap(piece, row, col) {
    var r0 = clamp(row - Math.floor((piece.shape.rows - 1) / 2), 0, N - piece.shape.rows);
    var c0 = clamp(col - Math.floor((piece.shape.cols - 1) / 2), 0, N - piece.shape.cols);
    return { r0: r0, c0: c0 };
  }

  function onBoardHover(e) {
    if (state !== 'playing' || busy || drag || selected < 0) return;
    if (e.pointerType === 'touch') return;
    var piece = tray[selected];
    if (!piece) return;
    var hit = cellFromPoint(e.clientX, e.clientY);
    if (!hit) { clearPreview(); return; }
    var a = anchorForTap(piece, hit.row, hit.col);
    if (!canPlace(piece, a.r0, a.c0)) { clearPreview(); return; }
    var info = previewInfo(piece, a.r0, a.c0);
    setPreview(placeIndices(piece, a.r0, a.c0), info.cells);
  }

  function onBoardClick(e) {
    if (state !== 'playing' || busy || drag) return;
    if (selected < 0) return;
    var piece = tray[selected];
    if (!piece) return;
    var hit = cellFromPoint(e.clientX, e.clientY);
    if (!hit) return;
    var a = anchorForTap(piece, hit.row, hit.col);
    if (canPlace(piece, a.r0, a.c0)) {
      applyPlace(selected, a.r0, a.c0);
    } else {
      clearPreview();
      flashBad();
    }
  }

  function flashBad() {
    if (!boardEl) return;
    boardEl.classList.remove('is-bad');
    void boardEl.offsetWidth;
    boardEl.classList.add('is-bad');
    setTimeout(function () { if (boardEl) boardEl.classList.remove('is-bad'); }, 360);
    if (window.Sfx) Sfx.wrong();
  }

  /* ---------------- 한 수 두기 ---------------- */
  function applyPlace(idx, r0, c0) {
    var piece = tray[idx];
    if (!piece || !canPlace(piece, r0, c0)) { flashBad(); return false; }
    busy = true;
    clearPreview();
    selected = -1;

    var placed = placeIndices(piece, r0, c0);
    placed.forEach(function (i) { grid[i] = piece.color; });
    tray[idx] = null;
    score += piece.shape.size * PLACE_PER_CELL;
    renderBoard(placed);
    renderTray();
    renderScore();
    if (window.Sfx) Sfx.block();
    syncLive();

    var full = fullLines(grid);
    var nLines = full.rows.length + full.cols.length;
    if (nLines > 0) {
      var mult = Math.min(MAX_MULT, combo);
      var gain = LINE_BASE * nLines * mult + (nLines > 1 ? (nLines - 1) * MULTI_BONUS : 0);
      var clearing = linesToCells(full);
      clearing.forEach(function (i) { if (cells[i]) cells[i].classList.add('is-clearing'); });
      spawnParticles(full, clearing);
      popScore('+' + num(gain) + (mult > 1 ? '  x' + mult : ''), full, mult > 1);
      if (window.Sfx) Sfx.blast(nLines, mult);
      if (window.Confetti && nLines >= 2) window.Confetti(12 + nLines * 5);

      score += gain;
      linesMade += nLines;
      maxCombo = Math.max(maxCombo, combo);
      if (window.GameStats) GameStats.recordPuzzleLines(nLines);
      combo = Math.min(9, combo + 1);
      renderScore();
      syncLive();

      setTimeout(function () {
        clearing.forEach(function (i) { grid[i] = 0; });
        renderBoard();
        busy = false;
        afterTurn();
      }, 280);
    } else {
      combo = 1;
      renderScore();
      busy = false;
      renderBoard();
      afterTurn();
    }
    return true;
  }

  function afterTurn() {
    if (state !== 'playing' || busy) return;
    var alive = tray.filter(Boolean);
    if (!alive.length) {
      refill();
      renderTray();
    }
    if (!anyPlaceable()) {
      setTimeout(gameOver, 320);
    }
  }

  /* ---------------- 파티클·점수 팝업 ---------------- */
  function spawnParticles(full, clearing) {
    if (!fxEl) return;
    var g = measure();
    if (!g.cell) return;
    clearing.forEach(function (i) {
      var r = Math.floor(i / N);
      var c = i % N;
      var cx = g.pad + (c + 0.5) * g.cell;
      var cy = g.pad + (r + 0.5) * g.cell;
      var color = grid[i] ? grid[i] : 0;
      for (var k = 0; k < 2; k++) {
        var p = document.createElement('i');
        p.className = 'pb-part pb-blk';
        if (color) p.setAttribute('data-c', String(color));
        var ang = Math.random() * Math.PI * 2;
        var dist = g.cell * (0.6 + Math.random() * 1.5);
        p.style.left = cx + 'px';
        p.style.top = cy + 'px';
        p.style.setProperty('--dx', (Math.cos(ang) * dist).toFixed(1) + 'px');
        p.style.setProperty('--dy', (Math.sin(ang) * dist - g.cell * 0.4).toFixed(1) + 'px');
        p.style.setProperty('--rot', (Math.random() * 360 - 180).toFixed(0) + 'deg');
        p.style.background = particleColor(color);
        fxEl.appendChild(p);
        (function (node) {
          setTimeout(function () { node.remove(); }, 700);
        })(p);
      }
    });
    void full;
  }

  var PALETTE = {
    1: ['#ffc6d2', '#ff9db4'],
    2: ['#ffe0a8', '#ffc46e'],
    3: ['#fff3a8', '#ffd94f'],
    4: ['#bdecc8', '#7fd6a0'],
    5: ['#b6e5f5', '#7cc3e6'],
    6: ['#d3c8f5', '#a996e8'],
    7: ['#fbd0ee', '#f2a3d6']
  };
  function particleColor(c) {
    var set = PALETTE[c] || ['#ffd166', '#ffa23a'];
    return set[Math.floor(Math.random() * set.length)];
  }

  function popScore(text, full, isCombo) {
    if (!fxEl) return;
    var g = measure();
    if (!g.cell) return;
    var idxs = linesToCells(full);
    var rSum = 0, cSum = 0;
    idxs.forEach(function (i) { rSum += Math.floor(i / N); cSum += i % N; });
    var r = idxs.length ? rSum / idxs.length : 3.5;
    var c = idxs.length ? cSum / idxs.length : 3.5;
    var el = document.createElement('div');
    el.className = 'pb-pop' + (isCombo ? ' is-combo' : '');
    el.textContent = text;
    el.style.left = (g.pad + (c + 0.5) * g.cell) + 'px';
    el.style.top = (g.pad + (r + 0.5) * g.cell) + 'px';
    fxEl.appendChild(el);
    setTimeout(function () { el.remove(); }, 900);
  }

  /* ---------------- 점수 저장 ---------------- */
  function syncLive() {
    if (score > best) {
      best = score;
      if (window.Store) Store.setBest('puzzle', score);
      if (elBest) elBest.textContent = num(best);
    }
    if (window.GameStats) GameStats.recordScore('puzzle', score);
  }

  function registerScoreOnce() {
    if (registered) return;
    registered = true;
    if (score > 0 && window.App && App.registerScore) App.registerScore('puzzle', score);
  }

  /* ---------------- 시작·끝 ---------------- */
  function start() {
    hideOverlays();
    grid = emptyGrid();
    tray = [null, null, null];
    score = 0;
    combo = 1;
    maxCombo = 1;
    linesMade = 0;
    busy = false;
    selected = -1;
    registered = false;
    previewCells = [];
    state = 'playing';
    refill();
    layout();
    renderBoard();
    renderTray();
    renderScore();
    if (window.GameStats) GameStats.recordPlay('puzzle');
    if (window.Sfx) Sfx.start();
  }

  function gameOver() {
    if (state !== 'playing') return;
    state = 'over';
    busy = false;
    selected = -1;
    clearPreview();
    if (drag) unbindDrag();
    updateTraySelection();

    best = Math.max(best, score);
    if (window.Store) Store.setBest('puzzle', score);
    if (window.GameStats) GameStats.recordScore('puzzle', score);
    registerScoreOnce();
    renderScore();
    if (window.Sfx) Sfx.over();
    if (window.Confetti) window.Confetti(20);

    var fs = $('pbFinalScore');
    var bn = $('pbBestNote');
    var rn = $('pbRunNote');
    if (fs) fs.textContent = num(score);
    if (bn) bn.textContent = '최고 기록 ' + num(best) + '점';
    if (rn) rn.textContent = '줄 ' + linesMade + '개 · 최고 콤보 x' + Math.min(MAX_MULT, maxCombo);
    var go = $('pbGameover');
    if (go) go.hidden = false;
  }

  function toIdle() {
    state = 'idle';
    registerScoreOnce();
    if (drag) unbindDrag();
    busy = false;
    selected = -1;
    grid = emptyGrid();
    tray = [null, null, null];
    score = 0;
    combo = 1;
    renderBoard();
    renderTray();
    renderScore();
    var go = $('pbGameover');
    if (go) go.hidden = true;
    var ov = $('pbOverlay');
    if (ov) ov.hidden = false;
    updateIdleNote();
    layout();
  }

  function hideOverlays() {
    ['pbOverlay', 'pbGameover'].forEach(function (id) {
      var el = $(id);
      if (el) el.hidden = true;
    });
  }

  function updateIdleNote() {
    var left = window.Store ? Store.remaining() : 0;
    var n = $('pbOverlayNote');
    if (n) n.textContent = left > 0 ? ('오늘 남은 횟수 ' + left + '회') : '오늘 횟수를 다 썼어요 · 문제를 풀면 +1회';
    var btn = $('pbStartBtn');
    if (btn) btn.disabled = false;
    var rb = $('pbRetryBtn');
    if (rb) rb.disabled = false;
    var hint = $('pbHint');
    if (hint) hint.hidden = false;
  }

  function pause() { /* 시간 제한이 없어 멈출 것이 없다 */ }
  function resume() {
    layout();
    if (state === 'playing') updateTraySelection();
  }

  /* ---------------- 공개 API ---------------- */
  window.Puzzle = {
    init: init,
    start: start,
    toIdle: toIdle,
    pause: pause,
    resume: resume,
    layout: layout,
    updateIdleNote: updateIdleNote,
    isPlaying: function () { return state === 'playing'; },
    _state: function () {
      return {
        state: state,
        score: score,
        combo: combo,
        maxCombo: maxCombo,
        lines: linesMade,
        best: best,
        selected: selected,
        pieces: tray.map(function (p) { return p ? { id: p.shape.id, color: p.color, size: p.shape.size, rows: p.shape.rows, cols: p.shape.cols } : null; }),
        boardCount: grid.filter(function (v) { return v > 0; }).length,
        over: !$('pbGameover').hidden,
        canvas: boardEl ? Math.round(boardEl.getBoundingClientRect().width) : 0
      };
    },
    _grid: function () { return grid.slice(); },
    _setGrid: function (rows) {
      grid = emptyGrid();
      for (var r = 0; r < N; r++) {
        for (var c = 0; c < N; c++) {
          if (rows && rows[r] && rows[r][c]) grid[cellIndex(r, c)] = Number(rows[r][c]) || 1;
        }
      }
      renderBoard();
    },
    _setTray: function (ids) {
      tray = (ids || []).map(function (id) {
        var s = null;
        SHAPES.forEach(function (sh) { if (sh.id === id) s = sh; });
        return s ? { shape: s, color: 4 } : null;
      });
      while (tray.length < 3) tray.push(null);
      tray = tray.slice(0, 3);
      renderTray();
    },
    _place: function (idx, r0, c0) { return applyPlace(idx, r0, c0); },
    _canPlace: function (idx, r0, c0) { return canPlace(tray[idx], r0, c0); },
    _placeable: anyPlaceable,
    _over: function () { return !$('pbGameover').hidden; }
  };
})();
