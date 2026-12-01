/* ============================================================================
   코스피 웹 터미널 — 캔들 차트 (의존성 없는 Canvas)
   한국식 색: 상승 빨강 / 하락 파랑
   - 폰(360~390px)에서도 가격 눈금·날짜·이평선·RSI가 겹치지 않게 그립니다.
   - 터치로 짚으면 차트 위 고정 정보판(opts.onPick)으로 값을 보냅니다.
     (손가락에 툴팁이 가리지 않도록) 마우스는 기존처럼 떠 있는 툴팁을 씁니다.
   - 전 기간 데이터를 받아 두고 '보이는 구간(view)'만 그립니다.
     · 두 손가락 핀치 / 마우스 휠 / +/- 버튼 = 확대·축소 (보이는 봉 수 조절)
     · 좌우 드래그(스와이프) = 과거·최신 구간으로 이동 (패닝)
     · 짧게 짚기(탭) = 그 봉의 값 정보판. 미는 동작과 짚는 동작을 거리로 구분합니다.
   ========================================================================== */
(function () {
  /* 테마 팔레트 — html.theme-light 가 붙으면 라이트 팔레트로 그립니다.
     (파라미터가 없으면 아래 dark 그대로 = 기존 화면과 100% 동일) */
  const PALETTES = {
    dark: {
      bg: null,                      // null = 캔버스를 비워 카드 그라데이션을 그대로 보여준다
      up: '#f6465d', down: '#3b82f6',
      grid: '#16241f', axis: '#5b7169', text: '#8faea3',
      ma5: '#f7c948', ma20: '#5eb0f5', ma60: '#c084fc', rsi: '#34d399',
      cross: 'rgba(148,183,171,.45)',
      subLabel: '#53736a', tick: '#4e655d',
      guideUp: 'rgba(246,70,93,.3)', guideDown: 'rgba(59,130,246,.3)',
      volUp: 'rgba(246,70,93,.42)', volDown: 'rgba(59,130,246,.42)',
      candleUpFill: '#0c1714',      // 상승(양봉) 몸통은 배경색으로 비워 그린다
      hoverFill: '#0d1b17', hoverLine: '#2c4a40', hoverText: '#cfe9df',
      priceLine: '#e7f5ef',
      edgeFade: 'rgba(246,70,93,.12)',   // 더 볼 봉이 있다는 표시(왼쪽: 과거)
    },
    light: {
      bg: '#ffffff',
      up: '#e0242f', down: '#1d6ff2',
      grid: '#e6ebf2', axis: '#64748b', text: '#475569',
      ma5: '#d97706', ma20: '#2563eb', ma60: '#9333ea', rsi: '#059669',
      cross: 'rgba(51,65,85,.40)',
      subLabel: '#64748b', tick: '#64748b',
      guideUp: 'rgba(224,36,47,.35)', guideDown: 'rgba(29,111,242,.35)',
      volUp: 'rgba(224,36,47,.40)', volDown: 'rgba(29,111,242,.40)',
      candleUpFill: '#ffffff',
      hoverFill: '#ffffff', hoverLine: '#94a3b8', hoverText: '#0f172a',
      priceLine: '#0f172a',
      edgeFade: 'rgba(224,36,47,.10)',
    },
  };
  const COL = {};
  let curTheme = 'dark';

  function applyTheme() {
    const light = !!(document.documentElement && document.documentElement.classList.contains('theme-light'));
    curTheme = light ? 'light' : 'dark';
    Object.assign(COL, PALETTES[curTheme]);
    return curTheme;
  }
  applyTheme();

  /* 색 위에 얹는 글자색 — 밝은 채움엔 어두운 글씨, 어두운 채움엔 흰 글씨 */
  function onColor(hex) {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m) return '#ffffff';
    let h = m[1];
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const ch = (i) => parseInt(h.slice(i, i + 2), 16) / 255;
    const lin = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
    const L = 0.2126 * lin(ch(0)) + 0.7152 * lin(ch(2)) + 0.0722 * lin(ch(4));
    return L > 0.5 ? '#0b1220' : '#ffffff';
  }

  const MIN_CANDLES = 15;   // 최대로 확대했을 때 보이는 봉 수

  class PriceChart {
    constructor(canvas, tipEl) {
      this.cv = canvas;
      this.ctx = canvas.getContext('2d');
      this.tip = tipEl;
      this.data = null;
      this.opts = {};
      this.hover = -1;          // data.candles 의 절대 인덱스
      this.view = { count: 0, end: -1 };   // 보이는 구간: [end-count+1 .. end]
      this.box = { l: 4, r: 52, t: 6, b: 0 };
      this.dpr = 1;
      this.touching = false;
      this.rot90 = false;       // true = 캔버스를 90도 돌려 그린 상태(가로 크게보기)
      this.bind();
      if (window.ResizeObserver) {
        /* 콜백 안에서 바로 캔버스 크기를 바꾸면 ResizeObserver 알림이 밀리는 경고가 뜬다.
           한 프레임 미뤄서 그린다. */
        this.ro = new ResizeObserver(() => {
          if (this._raf) return;
          this._raf = window.requestAnimationFrame(() => { this._raf = 0; this.resize(); });
        });
        this.ro.observe(canvas.parentElement || canvas);
      } else {
        window.addEventListener('resize', () => this.resize());
      }
    }

    /* ───────────── 보이는 구간(view) ───────────── */
    count() { return this.data && this.data.candles ? this.data.candles.length : 0; }

    /* 확대 하한 — 기본 15봉. 단 기간 기본값이 그보다 적으면(주봉 1M=5봉 등) 그 값까지 */
    minCount(total) {
      const base = this.opts && this.opts.viewCount ? Math.round(this.opts.viewCount) : total;
      return Math.max(2, Math.min(MIN_CANDLES, base || total, total));
    }

    clampView() {
      const n = this.count();
      if (!n) { this.view.count = 0; this.view.end = -1; return; }
      const minC = this.minCount(n);
      const c = Math.max(minC, Math.min(n, Math.round(this.view.count || n)));
      let e = Math.round(this.view.end);
      if (!isFinite(e) || e < 0) e = n - 1;
      this.view.count = c;
      this.view.end = Math.max(c - 1, Math.min(n - 1, e));
    }

    /* 보이는 첫 봉(o) / 끝 봉(e) / 봉 수(n) */
    vis() {
      const total = this.count();
      if (!total) return { o: 0, e: -1, n: 0, total: 0 };
      this.clampView();
      const n = this.view.count;
      const e = this.view.end;
      return { o: e - n + 1, e, n, total };
    }

    viewInfo() {
      const v = this.vis();
      const d = this.data;
      return {
        from: v.n ? d.candles[v.o][0] : null,
        to: v.n ? d.candles[v.e][0] : null,
        count: v.n, total: v.total, start: v.o, end: v.e,
        atLatest: v.n > 0 && v.e >= v.total - 1,
      };
    }

    afterView() {
      if (typeof this.opts.onView === 'function') this.opts.onView(this.viewInfo());
      this.draw();
    }

    /* 보이는 봉 수를 count 로 (frac 위치의 봉을 anchorAbs 에 고정) */
    setCount(count, frac, anchorAbs) {
      const total = this.count();
      if (!total) return;
      const minC = this.minCount(total);
      const c = Math.max(minC, Math.min(total, Math.round(count)));
      const f = Math.max(0, Math.min(1, frac == null ? 1 : frac));
      const before = this.vis();
      const anchor = anchorAbs == null ? (before.n ? before.o + (before.n - 1) * f : total - 1) : anchorAbs;
      this.view.count = c;
      this.view.end = Math.max(c - 1, Math.min(total - 1, Math.round(anchor + (1 - f) * (c - 1))));
      this.hover = -1;
      this.hideTip();
      this.afterView();
    }

    setEnd(end) {
      const total = this.count();
      if (!total) return;
      const c = this.view.count || total;
      const e = Math.max(c - 1, Math.min(total - 1, Math.round(end)));
      if (e === this.view.end) return;
      this.view.end = e;
      this.hover = -1;
      this.hideTip();
      this.afterView();
    }

    /* factor > 1 = 확대(봉 수 줄임), frac = 기준 위치(0=왼쪽, 1=오른쪽) */
    zoomBy(factor, frac) {
      const v = this.vis();
      if (!v.n) return;
      const f = Math.max(0, Math.min(1, frac == null ? 1 : frac));
      const anchor = v.o + (v.n - 1) * f;
      this.setCount(v.n / factor, f, anchor);
    }

    /* 기간 버튼: 기본 봉 수로, 최신 구간에서 시작 */
    resetView(count) {
      const total = this.count();
      if (!total) return;
      const c = Math.round(count || total);
      this.view.count = Math.max(2, Math.min(total, c));
      this.view.end = total - 1;
      this.hover = -1;
      this.hideTip();
      if (typeof this.opts.onClear === 'function') this.opts.onClear();
      this.afterView();
    }

    /* 현재 보이는 봉 수 유지한 채 최신 구간으로 */
    toLatest() {
      const total = this.count();
      if (!total) return;
      this.view.end = total - 1;
      this.hover = -1;
      this.hideTip();
      if (typeof this.opts.onClear === 'function') this.opts.onClear();
      this.afterView();
    }

    /* ───────────── 입력 ───────────── */
    /* 화면(클라이언트) 좌표 → 캔버스 안 좌표.
       '가로 크게보기'는 캔버스를 CSS 로 90도 돌려 놓기 때문에(rotate(90deg)),
       그때는 화면 좌표가 캔버스 좌표와 축이 뒤바뀐다.
         캔버스 X = (clientY - rect.top)      ← 화면 아래쪽이 캔버스 오른쪽
         캔버스 Y = (rect.right - clientX)    ← 화면 왼쪽이 캔버스 아래쪽
       이렇게 바꿔 주어야 가로 모드에서도 좌우 드래그·핀치·탭이 눈에 보이는 그대로 동작한다. */
    localPoint(clientX, clientY) {
      const r = this.cv.getBoundingClientRect();
      if (this.rot90) return { x: clientY - r.top, y: r.right - clientX };
      return { x: clientX - r.left, y: clientY - r.top };
    }

    /* 캔버스 안 x 좌표 → 봉 인덱스 (절대 인덱스) */
    indexAtX(x) {
      if (!this.plot || !this.data) return -1;
      const k = Math.floor((x - this.plot.x0) / this.plot.slot);
      if (k < 0 || k >= this.plot.n) return -1;
      return this.plot.o + k;
    }

    /* 캔버스 안 x 좌표 → 보이는 구간 안 비율 (0=왼쪽, 1=오른쪽) */
    fracAtX(x) {
      if (!this.plot) return 1;
      const w = Math.max(1, this.plot.x1 - this.plot.x0);
      return Math.max(0, Math.min(1, (x - this.plot.x0) / w));
    }

    bind() {
      const cv = this.cv;
      const pts = new Map();
      let mode = 'idle';   // idle | press | pan | pinch | swallow
      let press = null;    // {x, y, t}
      let pan = null;      // {x, end}
      let pinch = null;    // {dist, count, frac, anchor}

      const now = () => (window.performance && performance.now ? performance.now() : Date.now());
      /* 손가락·마우스 위치를 항상 '캔버스 안 좌표'로 바꿔 쓴다.
         (가로 크게보기에서 90도 돌아가 있어도 같은 코드로 동작) */
      const loc = (ev) => this.localPoint(ev.clientX, ev.clientY);
      const spread = () => {
        const a = Array.from(pts.values());
        if (a.length < 2) return 1;
        return Math.max(1, Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y));
      };
      const midX = () => {
        const a = Array.from(pts.values());
        return a.length < 2 ? a[0].x : (a[0].x + a[1].x) / 2;
      };

      /* 마우스: 가리키는 즉시 값 표시 / 터치: 짚은 봉에 십자선만 옮긴다 */
      const hoverAt = (ev, p) => {
        const i = this.indexAtX(p.x);
        if (i !== this.hover) { this.hover = i; this.draw(); }
        const touch = ev.pointerType === 'touch';
        if (i >= 0) {
          if (touch) {
            this.hideTip();
          } else {
            this.showTip(i, p);
            if (typeof this.opts.onPick === 'function') this.opts.onPick(i);
          }
        } else if (!touch) {
          this.hideTip();
        }
        return i;
      };

      cv.addEventListener('pointerdown', (ev) => {
        if (!this.data) return;
        const p = loc(ev);
        pts.set(ev.pointerId, p);
        try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* 무시 */ }

        if (ev.pointerType === 'touch') {
          this.touching = true;
          if (pts.size >= 2) {
            /* 두 손가락 — 핀치 줌 시작 (두 손가락 가운데 봉을 기준으로 고정) */
            const v = this.vis();
            const f = this.fracAtX(midX());
            pinch = { dist: spread(), count: v.n, frac: f, anchor: v.o + (v.n - 1) * f };
            mode = 'pinch';
            this.hover = -1;
            this.hideTip();
            this.draw();
            return;
          }
          mode = 'press';
          press = { x: p.x, y: p.y, t: now() };
          hoverAt(ev, p);          // 십자선만 따라오게
          return;
        }

        /* 마우스·펜 */
        mode = 'press';
        press = { x: p.x, y: p.y, t: now() };
        hoverAt(ev, p);
      });

      cv.addEventListener('pointermove', (ev) => {
        if (!this.data) return;
        const p = loc(ev);
        if (pts.has(ev.pointerId)) pts.set(ev.pointerId, p);

        if (mode === 'pinch' && pinch) {
          if (pts.size >= 2) {
            const factor = spread() / pinch.dist;   // 벌리면 확대
            this.setCount(pinch.count / factor, pinch.frac, pinch.anchor);
          }
          return;
        }

        if (mode === 'press' && press) {
          const dx = p.x - press.x;
          const dy = p.y - press.y;
          /* 차트가 놓인 축으로 확실히 밀면 패닝 — 다른 축(세로 스크롤)은 건드리지 않는다 */
          if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
            mode = 'pan';
            pan = { x: p.x, end: this.view.end };
            this.hover = -1;
            this.hideTip();
            this.draw();
            if (typeof this.opts.onClear === 'function') this.opts.onClear();
          } else if (ev.pointerType !== 'touch') {
            hoverAt(ev, p);
          }
          return;
        }

        if (mode === 'pan' && pan) {
          const slot = (this.plot && this.plot.slot) || 1;
          this.setEnd(pan.end - Math.round((p.x - pan.x) / slot));
          return;
        }

        if (ev.pointerType !== 'touch' && mode !== 'swallow') hoverAt(ev, p);
      });

      const finish = (ev, canceled) => {
        const wasPinch = mode === 'pinch';
        pts.delete(ev.pointerId);
        try { cv.releasePointerCapture(ev.pointerId); } catch (e) { /* 무시 */ }

        if (wasPinch) {
          pinch = null;
          press = null;
          pan = null;
          mode = pts.size ? 'swallow' : 'idle';
          this.touching = pts.size > 0;
          return;
        }
        if (mode === 'pan') {
          mode = 'idle';
          pan = null;
          this.touching = false;
          return;
        }
        if (mode === 'press' && press && !canceled && ev.pointerType === 'touch') {
          /* 짧게 짚기(탭) — 그 봉의 정보판을 띄운다 */
          const p = loc(ev);
          const tap = Math.abs(p.x - press.x) < 10 && Math.abs(p.y - press.y) < 10
            && (now() - press.t) < 700;
          mode = 'idle';
          press = null;
          this.touching = false;
          if (tap) {
            const i = this.indexAtX(p.x);
            if (i >= 0) {
              this.hover = i;
              this.hideTip();
              this.draw();
              if (typeof this.opts.onPick === 'function') this.opts.onPick(i);
            }
          }
          return;
        }
        mode = 'idle';
        press = null;
        pan = null;
        this.touching = false;
        if (canceled && ev.pointerType !== 'touch') { this.hover = -1; this.hideTip(); this.draw(); }
      };

      cv.addEventListener('pointerup', (ev) => finish(ev, false));
      cv.addEventListener('pointercancel', (ev) => {
        pts.delete(ev.pointerId);
        mode = 'idle';
        press = null;
        pan = null;
        pinch = null;
        this.touching = false;
        if (ev.pointerType !== 'touch') { this.hover = -1; this.hideTip(); this.draw(); }
      });
      cv.addEventListener('pointerleave', (ev) => {
        if (ev.pointerType === 'mouse' && mode === 'idle') { this.hover = -1; this.hideTip(); this.draw(); }
      });

      /* 마우스 휠 = 확대·축소 (커서 위치 기준) */
      cv.addEventListener('wheel', (ev) => {
        if (!this.data) return;
        ev.preventDefault();
        const step = ev.deltaMode === 1 ? 18 : (ev.deltaMode === 2 ? 120 : 1);
        const d = Math.max(-160, Math.min(160, ev.deltaY * step));
        const factor = Math.exp(-d * 0.0022);
        this.zoomBy(factor, this.fracAtX(loc(ev).x));
      }, { passive: false });
    }

    setData(data, opts = {}) {
      const prev = this.data;
      const same = !!(prev && data && prev.symbol === data.symbol && prev.interval === data.interval
        && prev.candles && data.candles
        && prev.candles.length === data.candles.length);
      this.data = data;
      this.opts = opts;
      const total = this.count();
      if (!same) {
        this.hover = -1;
        this.hideTip();
        this.view.count = Math.max(1, Math.min(total, Math.round(opts.viewCount || total) || total));
        this.view.end = total - 1;
        if (typeof this.opts.onClear === 'function') this.opts.onClear();
      }
      this.clampView();
      this.resize();
      if (typeof this.opts.onView === 'function') this.opts.onView(this.viewInfo());
    }

    clearPick() {
      this.hover = -1;
      this.hideTip();
      if (typeof this.opts.onClear === 'function') this.opts.onClear();
      this.draw();
    }

    resize() {
      const parent = this.cv.parentElement;
      if (!parent) return;
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const w = Math.round(parent.clientWidth);
      const h = +(this.cv.dataset.h || 300);
      if (!w || !h) return;
      this.cv.width = Math.floor(w * dpr);
      this.cv.height = Math.floor(h * dpr);
      this.cv.style.width = '100%';
      this.cv.style.height = h + 'px';
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      applyTheme();
      this.W = w; this.H = h; this.dpr = dpr;
      this.clampView();
      this.draw();
    }

    /* i번째 봉의 값 툴팁 — p 는 캔버스 안 좌표 (회전 상태에서도 그대로 쓴다) */
    showTip(i, p) {
      const d = this.data;
      if (!d || !d.candles[i] || !this.tip) return;
      const c = d.candles[i];
      const prev = i > 0 ? d.candles[i - 1][4] : c[1];
      const pct = prev ? (c[4] / prev - 1) * 100 : 0;
      const sym = d.symbol;
      const ma = (arr) => { const v = arr && arr[i]; return v == null ? '—' : KP.fmt.num(v, KP.digits(sym)); };
      this.tip.innerHTML =
        `<div class="r"><b>${KP.fmt.date(c[0], true)}</b><span class="${KP.fmt.cls(pct)}">${KP.fmt.pct(pct)}</span></div>` +
        `<div class="r"><span>시가</span><span>${KP.fmt.price(c[1], sym)}</span></div>` +
        `<div class="r"><span>고가</span><span class="up">${KP.fmt.price(c[2], sym)}</span></div>` +
        `<div class="r"><span>저가</span><span class="down">${KP.fmt.price(c[3], sym)}</span></div>` +
        `<div class="r"><span>종가</span><span>${KP.fmt.price(c[4], sym)}</span></div>` +
        `<div class="r"><span>거래량</span><span>${KP.fmt.vol(c[5])}</span></div>` +
        `<div class="r sep"><span>MA5</span><span>${ma(d.ma5)}</span></div>` +
        `<div class="r"><span>MA20</span><span>${ma(d.ma20)}</span></div>` +
        `<div class="r"><span>MA60</span><span>${ma(d.ma60)}</span></div>` +
        `<div class="r"><span>RSI14</span><span>${d.rsi14 && d.rsi14[i] != null ? d.rsi14[i].toFixed(1) : '—'}</span></div>`;
      this.tip.classList.remove('hidden');
      const W = this.W || 0, H = this.H || 0;
      const tw = this.tip.offsetWidth || 160, th = this.tip.offsetHeight || 170;
      let left = p.x + 14;
      if (W && left + tw > W - 2) left = p.x - tw - 14;
      let top = p.y + 8;
      top = Math.max(2, Math.min(H - th - 2, top));
      this.tip.style.left = Math.max(2, Math.min(Math.max(2, W - tw - 2), left)) + 'px';
      this.tip.style.top = top + 'px';
    }

    hideTip() { if (this.tip) this.tip.classList.add('hidden'); }

    draw() {
      const ctx = this.ctx, W = this.W, H = this.H;
      if (!ctx || !W || !H) return;
      applyTheme();
      ctx.clearRect(0, 0, W, H);
      if (COL.bg) { ctx.fillStyle = COL.bg; ctx.fillRect(0, 0, W, H); }
      const d = this.data;
      if (!d || !d.candles || !d.candles.length) return;
      const sym = d.symbol;
      const v = this.vis();
      const n = v.n, o = v.o, e = v.e;      // 보이는 구간만 그린다
      if (!n) return;
      const compact = W < 460;

      /* ── 1) 값 범위 먼저 계산 (보이는 구간 + 그 구간의 이평선) ── */
      let lo = Infinity, hi = -Infinity;
      for (let i = o; i <= e; i++) {
        const c = d.candles[i];
        if (c[3] < lo) lo = c[3];
        if (c[2] > hi) hi = c[2];
      }
      const extra = [];
      const pushRange = (arr) => {
        if (!arr) return;
        for (let i = o; i <= e; i++) { const x = arr[i]; if (x != null) extra.push(x); }
      };
      pushRange(d.ma5); pushRange(d.ma20); pushRange(d.ma60);
      for (const x of extra) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
      if (!isFinite(lo) || !isFinite(hi)) { lo = 0; hi = 1; }
      if (hi === lo) { hi *= 1.01; lo *= 0.99; }
      const pad = (hi - lo) * 0.07;
      lo -= pad; hi += pad;

      /* 현재가·내 포지션 선은 보이는 구간 안에 있을 때만 그린다.
         (과거를 볼 때 먼 미래의 현재가가 세로 눈금을 늘어지게 하지 않도록) */
      const inBand = (p) => p != null && isFinite(p) && p >= lo && p <= hi;
      const curPrice = inBand(this.opts.price) ? this.opts.price : null;
      const bandLines = (this.opts.lines || []).filter(ln => ln.price && inBand(ln.price));

      /* ── 2) 폰트 / 오른쪽 눈금 폭을 숫자 길이에 맞춰 잡는다 ── */
      const fs = compact ? 9 : 9.5;
      ctx.font = `${fs}px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace`;
      ctx.textAlign = 'left';
      const gridN = compact ? 3 : 4;   // 눈금 줄 수 (compact: 3개 = 위·중간·아래)
      let labelW = 0;
      for (let g = 0; g < gridN; g++) {
        const val = lo + (hi - lo) * g / (gridN - 1);
        labelW = Math.max(labelW, ctx.measureText(KP.fmt.num(val, KP.digits(sym))).width);
      }
      if (curPrice) labelW = Math.max(labelW, ctx.measureText(KP.fmt.price(curPrice, sym)).width + 8);
      const axisR = Math.max(44, Math.min(Math.round(W * 0.30), Math.ceil(labelW) + 9));

      const axisH = 16;
      const rsiH = Math.round((H - axisH) * (compact ? 0.17 : 0.18));
      const volH = Math.round((H - axisH) * (compact ? 0.12 : 0.13));
      const pl = { x0: 4, x1: W - axisR };
      const top = this.box.t;
      const priceH = H - axisH - rsiH - volH - 16;
      const priceTop = top, priceBot = top + priceH;
      const volTop = priceBot + 6, volBot = volTop + volH;
      const rsiTop = volBot + 8, rsiBot = rsiTop + rsiH - 4;
      const slot = (pl.x1 - pl.x0) / n;
      this.plot = { ...pl, slot, n, o, e };
      this.box.r = axisR;

      const y = val => priceBot - (val - lo) / (hi - lo) * (priceBot - priceTop);
      this.yScale = y;
      const X = i => pl.x0 + slot * (i - o) + slot / 2;   // 절대 인덱스 → x

      /* ── 3) 그리드 + 가격 눈금 ── */
      for (let g = 0; g < gridN; g++) {
        const val = lo + (hi - lo) * g / (gridN - 1);
        const yy = Math.round(y(val)) + .5;
        ctx.strokeStyle = COL.grid; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pl.x0, yy); ctx.lineTo(pl.x1, yy); ctx.stroke();
        ctx.fillStyle = COL.axis;
        ctx.fillText(KP.fmt.num(val, KP.digits(sym)), pl.x1 + 5, Math.max(priceTop + 8, Math.min(priceBot, yy + 3)));
      }

      /* ── 4) 캔들 ── */
      const bw = Math.max(1, Math.min(12, slot * 0.66));
      for (let i = o; i <= e; i++) {
        const c = d.candles[i];
        const up = c[4] >= c[1];
        const color = up ? COL.up : COL.down;
        const x = Math.round(X(i)) + .5;
        ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x, y(c[2])); ctx.lineTo(x, y(c[3])); ctx.stroke();
        const yo = y(c[1]), yc = y(c[4]);
        const t = Math.min(yo, yc), hh = Math.max(1, Math.abs(yc - yo));
        if (up) {
          ctx.fillStyle = COL.candleUpFill; ctx.fillRect(x - bw / 2, t, bw, hh);
          ctx.strokeRect(x - bw / 2 + .5, t + .5, Math.max(1, bw - 1), Math.max(1, hh));
        } else {
          ctx.fillStyle = color; ctx.fillRect(x - bw / 2, t, bw, hh);
        }
      }

      /* ── 5) 이평선 ── */
      const poly = (arr, color, wdt = 1.3) => {
        if (!arr) return;
        ctx.beginPath();
        let started = false;
        for (let i = o; i <= e; i++) {
          const val = arr[i];
          if (val == null) { started = false; continue; }
          const x = X(i);
          if (!started) { ctx.moveTo(x, y(val)); started = true; } else ctx.lineTo(x, y(val));
        }
        ctx.strokeStyle = color; ctx.lineWidth = wdt; ctx.stroke();
      };
      if (this.opts.showMA !== false) {
        poly(d.ma5, COL.ma5);
        poly(d.ma20, COL.ma20);
        if (this.opts.showMA60 !== false) poly(d.ma60, COL.ma60);
      }

      /* ── 6) 내 포지션 / 현재가 수평선 ── */
      for (const ln of bandLines) {
        const yy = Math.round(y(ln.price)) + .5;
        ctx.strokeStyle = ln.color; ctx.lineWidth = 1;
        ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(pl.x0, yy); ctx.lineTo(pl.x1, yy); ctx.stroke();
        ctx.setLineDash([]);
        if (ln.label) {
          ctx.fillStyle = ln.color;
          const label = ln.label;
          const tw = ctx.measureText(label).width + 6;
          ctx.fillRect(pl.x1 - tw, yy - 6, tw, 11);
          ctx.fillStyle = onColor(ln.color);
          ctx.fillText(label, pl.x1 - tw + 3, yy + 2.5);
        }
      }

      /* ── 7) 현재가 (연습/실시간) ── */
      const hoverY = (this.hover >= o && this.hover <= e) ? y(d.candles[this.hover][4]) : null;
      if (curPrice) {
        const yy = Math.round(y(curPrice)) + .5;
        const pCol = this.opts.priceColor || COL.priceLine;
        ctx.strokeStyle = pCol;
        ctx.setLineDash([2, 3]); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pl.x0, yy); ctx.lineTo(pl.x1, yy); ctx.stroke();
        ctx.setLineDash([]);
        /* 짚은 봉의 가격표와 겹칠 때는 현재가표를 생략(점선은 그대로) */
        if (hoverY == null || Math.abs(yy - hoverY) > 15) {
          const tag = KP.fmt.price(curPrice, sym);
          ctx.fillStyle = pCol;
          const tw = ctx.measureText(tag).width + 8;
          const boxW = Math.min(axisR - 3, tw);
          const boxY = Math.max(priceTop, Math.min(priceBot - 13, yy - 7));
          ctx.fillRect(pl.x1 + 1, boxY, boxW, 14);
          ctx.fillStyle = onColor(pCol);
          ctx.fillText(tag.length > 12 ? tag.slice(0, 12) : tag, pl.x1 + 4, boxY + 10);
        }
      }

      /* ── 8) 거래량 (보이는 구간 기준 눈금) ── */
      let vmax = 0;
      for (let i = o; i <= e; i++) vmax = Math.max(vmax, d.candles[i][5] || 0);
      if (vmax > 0) {
        for (let i = o; i <= e; i++) {
          const c = d.candles[i];
          const hh = (c[5] || 0) / vmax * (volBot - volTop);
          ctx.fillStyle = c[4] >= c[1] ? COL.volUp : COL.volDown;
          ctx.fillRect(pl.x0 + slot * (i - o) + (slot - bw) / 2, volBot - hh, bw, hh);
        }
      }
      ctx.strokeStyle = COL.grid;
      ctx.beginPath(); ctx.moveTo(pl.x0, volBot + .5); ctx.lineTo(pl.x1, volBot + .5); ctx.stroke();
      ctx.fillStyle = COL.subLabel;
      ctx.fillText('거래량', pl.x0 + 2, volTop + 8);

      /* ── 9) RSI ── */
      ctx.strokeStyle = COL.grid;
      ctx.beginPath(); ctx.moveTo(pl.x0, rsiTop + .5); ctx.lineTo(pl.x1, rsiTop + .5); ctx.stroke();
      const ry = val => rsiBot - (val / 100) * (rsiBot - rsiTop);
      [30, 70].forEach(lv => {
        ctx.strokeStyle = lv === 70 ? COL.guideUp : COL.guideDown;
        ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(pl.x0, ry(lv)); ctx.lineTo(pl.x1, ry(lv)); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = COL.tick; ctx.fillText(String(lv), pl.x1 + 5, ry(lv) + 3);
      });
      if (d.rsi14) {
        ctx.beginPath();
        let st = false;
        for (let i = o; i <= e; i++) {
          const val = d.rsi14[i];
          if (val == null) { st = false; continue; }
          const x = X(i);
          if (!st) { ctx.moveTo(x, ry(val)); st = true; } else ctx.lineTo(x, ry(val));
        }
        ctx.strokeStyle = COL.rsi; ctx.lineWidth = 1.2; ctx.stroke();
      }
      ctx.fillStyle = COL.subLabel;
      ctx.fillText('RSI 14', pl.x0 + 2, rsiTop + 9);

      /* ── 10) x축 날짜: 겹치면 건너뛴다 ── */
      ctx.textAlign = 'center';
      const maxTicks = compact ? 3 : Math.max(2, Math.min(6, Math.floor((pl.x1 - pl.x0) / 78)));
      let lastRight = -Infinity;
      for (let k = 0; k < maxTicks; k++) {
        const i = o + Math.round((n - 1) * k / (maxTicks - 1));
        const lbl = KP.fmt.date(d.candles[i][0]);
        const tw = ctx.measureText(lbl).width;
        let x = X(i);
        x = Math.max(pl.x0 + tw / 2, Math.min(pl.x1 - tw / 2, x));
        if (x - tw / 2 < lastRight + 8) continue;
        ctx.fillStyle = COL.tick;
        ctx.fillText(lbl, x, H - 4);
        lastRight = x + tw / 2;
      }
      ctx.textAlign = 'left';

      /* ── 10-1) 더 볼 봉이 있다는 표시 (왼쪽=과거, 오른쪽=최신) ── */
      if (o > 0) {
        const g = ctx.createLinearGradient(pl.x0, 0, pl.x0 + 20, 0);
        g.addColorStop(0, COL.edgeFade); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(pl.x0, priceTop, 20, rsiBot - priceTop);
        ctx.fillStyle = COL.axis; ctx.textAlign = 'left';
        ctx.fillText('‹', pl.x0 + 2, priceTop + 12);
      }
      if (e < v.total - 1) {
        const g = ctx.createLinearGradient(pl.x1, 0, pl.x1 - 20, 0);
        g.addColorStop(0, COL.edgeFade); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(pl.x1 - 20, priceTop, 20, rsiBot - priceTop);
        ctx.fillStyle = COL.axis; ctx.textAlign = 'right';
        ctx.fillText('›', pl.x1 - 3, priceTop + 12);
        ctx.textAlign = 'left';
      }

      /* ── 11) 십자선 + 선택 봉의 종가 ── */
      if (this.hover >= o && this.hover <= e) {
        const i = this.hover;
        const x = Math.round(X(i)) + .5;
        ctx.strokeStyle = COL.cross;
        ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(x, priceTop); ctx.lineTo(x, rsiBot); ctx.stroke();
        ctx.setLineDash([]);
        const c = d.candles[i];
        const yy = Math.round(y(c[4])) + .5;
        ctx.strokeStyle = COL.cross;
        ctx.beginPath(); ctx.moveTo(pl.x0, yy); ctx.lineTo(pl.x1, yy); ctx.stroke();
        const tag = KP.fmt.price(c[4], sym);
        const tw = Math.min(axisR - 2, ctx.measureText(tag).width + 10);
        const boxY = Math.max(priceTop, Math.min(priceBot - 13, yy - 7));
        ctx.fillStyle = COL.hoverFill;
        ctx.strokeStyle = COL.hoverLine;
        ctx.fillRect(pl.x1 + 1, boxY, tw, 14);
        ctx.strokeRect(pl.x1 + 1.5, boxY + .5, tw - 1, 13);
        ctx.fillStyle = COL.hoverText;
        ctx.fillText(tag, pl.x1 + 4, boxY + 10);
      }
    }
  }

  window.KPChart = PriceChart;
})();
