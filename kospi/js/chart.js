/* ============================================================================
   코스피 웹 터미널 — 캔들 차트 (의존성 없는 Canvas)
   한국식 색: 상승 빨강 / 하락 파랑
   - 폰(360~390px)에서도 가격 눈금·날짜·이평선·RSI가 겹치지 않게 그립니다.
   - 터치로 짚으면 차트 위 고정 정보판(opts.onPick)으로 값을 보냅니다.
     (손가락에 툴팁이 가리지 않도록) 마우스는 기존처럼 떠 있는 툴팁을 씁니다.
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

  class PriceChart {
    constructor(canvas, tipEl) {
      this.cv = canvas;
      this.ctx = canvas.getContext('2d');
      this.tip = tipEl;
      this.data = null;
      this.opts = {};
      this.hover = -1;
      this.box = { l: 4, r: 52, t: 6, b: 0 };
      this.dpr = 1;
      this.touching = false;
      this.bind();
      if (window.ResizeObserver) {
        this.ro = new ResizeObserver(() => this.resize());
        this.ro.observe(canvas.parentElement || canvas);
      } else {
        window.addEventListener('resize', () => this.resize());
      }
    }

    bind() {
      const locate = (ev) => {
        if (!this.data || !this.plot) return -1;
        const r = this.cv.getBoundingClientRect();
        const x = ev.clientX - r.left;
        const n = this.data.candles.length;
        const i = Math.floor((x - this.plot.x0) / this.plot.slot);
        return (i >= 0 && i < n) ? i : -1;
      };

      const pick = (ev, evType) => {
        const i = locate(ev);
        if (i !== this.hover) { this.hover = i; this.draw(); }
        const touch = evType === 'touch' || ev.pointerType === 'touch';
        if (i >= 0) {
          if (touch) {
            this.hideTip();
            if (typeof this.opts.onPick === 'function') this.opts.onPick(i);
          } else {
            this.showTip(i, ev);
            if (typeof this.opts.onPick === 'function') this.opts.onPick(i);
          }
        } else if (!touch) {
          this.hideTip();
        }
      };

      this.cv.addEventListener('pointerdown', (ev) => {
        if (ev.pointerType === 'touch') {
          this.touching = true;
          try { this.cv.setPointerCapture(ev.pointerId); } catch (e) { /* 무시 */ }
          pick(ev, 'touch');
        } else {
          pick(ev, 'mouse');
        }
      });

      this.cv.addEventListener('pointermove', (ev) => {
        if (ev.pointerType === 'touch') {
          if (this.touching) pick(ev, 'touch');
          return;
        }
        pick(ev, 'mouse');
      });

      const end = (ev) => {
        if (ev.pointerType === 'touch') {
          this.touching = false;
          try { this.cv.releasePointerCapture(ev.pointerId); } catch (e) { /* 무시 */ }
          // 짚은 봉과 정보판은 남겨 두어 값을 읽을 수 있게 한다
        }
      };
      this.cv.addEventListener('pointerup', end);
      this.cv.addEventListener('pointercancel', (ev) => {
        this.touching = false;
        if (ev.pointerType !== 'touch') { this.hover = -1; this.hideTip(); this.draw(); }
      });
      this.cv.addEventListener('pointerleave', (ev) => {
        if (ev.pointerType === 'mouse') { this.hover = -1; this.hideTip(); this.draw(); }
      });
    }

    setData(data, opts = {}) {
      const prev = this.data;
      const same = !!(prev && data && prev.symbol === data.symbol && prev.range === data.range
        && prev.interval === data.interval && prev.candles && data.candles
        && prev.candles.length === data.candles.length);
      this.data = data;
      this.opts = opts;
      if (!same) {
        this.hover = -1;
        this.hideTip();
        if (typeof this.opts.onClear === 'function') this.opts.onClear();
      }
      this.resize();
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
      this.draw();
    }

    showTip(i, ev) {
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
      const r = this.cv.getBoundingClientRect();
      const tw = this.tip.offsetWidth || 160, th = this.tip.offsetHeight || 170;
      let left = ev.clientX - r.left + 14;
      if (left + tw > r.width - 2) left = ev.clientX - r.left - tw - 14;
      let top = ev.clientY - r.top + 8;
      top = Math.max(2, Math.min(r.height - th - 2, top));
      this.tip.style.left = Math.max(2, Math.min(r.width - tw - 2, left)) + 'px';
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
      const n = d.candles.length;
      const compact = W < 460;

      /* ── 1) 값 범위 먼저 계산 (축 이름 폭을 재려면 필요) ── */
      let lo = Infinity, hi = -Infinity;
      for (const c of d.candles) { if (c[3] < lo) lo = c[3]; if (c[2] > hi) hi = c[2]; }
      const extra = [];
      if (d.ma5) d.ma5.forEach(v => { if (v != null) extra.push(v); });
      if (d.ma20) d.ma20.forEach(v => { if (v != null) extra.push(v); });
      if (d.ma60) d.ma60.forEach(v => { if (v != null) extra.push(v); });
      for (const o of (this.opts.lines || [])) if (o.price) extra.push(o.price);
      if (this.opts.price) extra.push(this.opts.price);
      for (const v of extra) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
      if (!isFinite(lo) || !isFinite(hi)) { lo = 0; hi = 1; }
      if (hi === lo) { hi *= 1.01; lo *= 0.99; }
      const pad = (hi - lo) * 0.07;
      lo -= pad; hi += pad;

      /* ── 2) 폰트 / 오른쪽 눈금 폭을 숫자 길이에 맞춰 잡는다 ── */
      const fs = compact ? 9 : 9.5;
      ctx.font = `${fs}px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace`;
      ctx.textAlign = 'left';
      const gridN = compact ? 3 : 4;   // 눈금 줄 수 (compact: 3개 = 위·중간·아래)
      let labelW = 0;
      for (let g = 0; g < gridN; g++) {
        const v = lo + (hi - lo) * g / (gridN - 1);
        labelW = Math.max(labelW, ctx.measureText(KP.fmt.num(v, KP.digits(sym))).width);
      }
      if (this.opts.price) labelW = Math.max(labelW, ctx.measureText(KP.fmt.price(this.opts.price, sym)).width + 8);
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
      this.plot = { ...pl, slot };
      this.box.r = axisR;

      const y = v => priceBot - (v - lo) / (hi - lo) * (priceBot - priceTop);
      this.yScale = y;

      /* ── 3) 그리드 + 가격 눈금 ── */
      for (let g = 0; g < gridN; g++) {
        const v = lo + (hi - lo) * g / (gridN - 1);
        const yy = Math.round(y(v)) + .5;
        ctx.strokeStyle = COL.grid; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pl.x0, yy); ctx.lineTo(pl.x1, yy); ctx.stroke();
        ctx.fillStyle = COL.axis;
        ctx.fillText(KP.fmt.num(v, KP.digits(sym)), pl.x1 + 5, Math.max(priceTop + 8, Math.min(priceBot, yy + 3)));
      }

      /* ── 4) 캔들 ── */
      const bw = Math.max(1, Math.min(12, slot * 0.66));
      for (let i = 0; i < n; i++) {
        const c = d.candles[i];
        const up = c[4] >= c[1];
        const color = up ? COL.up : COL.down;
        const x = Math.round(pl.x0 + slot * i + slot / 2) + .5;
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
        for (let i = 0; i < n; i++) {
          const v = arr[i];
          if (v == null) { started = false; continue; }
          const x = pl.x0 + slot * i + slot / 2;
          if (!started) { ctx.moveTo(x, y(v)); started = true; } else ctx.lineTo(x, y(v));
        }
        ctx.strokeStyle = color; ctx.lineWidth = wdt; ctx.stroke();
      };
      if (this.opts.showMA !== false) {
        poly(d.ma5, COL.ma5);
        poly(d.ma20, COL.ma20);
        if (this.opts.showMA60 !== false) poly(d.ma60, COL.ma60);
      }

      /* ── 6) 내 포지션 / 현재가 수평선 ── */
      for (const ln of (this.opts.lines || [])) {
        if (!ln.price) continue;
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
      if (this.opts.price) {
        const yy = Math.round(y(this.opts.price)) + .5;
        const pCol = this.opts.priceColor || COL.priceLine;
        ctx.strokeStyle = pCol;
        ctx.setLineDash([2, 3]); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pl.x0, yy); ctx.lineTo(pl.x1, yy); ctx.stroke();
        ctx.setLineDash([]);
        const tag = KP.fmt.price(this.opts.price, sym);
        ctx.fillStyle = pCol;
        const tw = ctx.measureText(tag).width + 8;
        const boxW = Math.min(axisR - 3, tw);
        const boxY = Math.max(priceTop, Math.min(priceBot - 13, yy - 7));
        ctx.fillRect(pl.x1 + 1, boxY, boxW, 14);
        ctx.fillStyle = onColor(pCol);
        ctx.fillText(tag.length > 12 ? tag.slice(0, 12) : tag, pl.x1 + 4, boxY + 10);
      }

      /* ── 8) 거래량 ── */
      let vmax = 0;
      for (const c of d.candles) vmax = Math.max(vmax, c[5] || 0);
      if (vmax > 0) {
        for (let i = 0; i < n; i++) {
          const c = d.candles[i];
          const hh = (c[5] || 0) / vmax * (volBot - volTop);
          ctx.fillStyle = c[4] >= c[1] ? COL.volUp : COL.volDown;
          ctx.fillRect(pl.x0 + slot * i + (slot - bw) / 2, volBot - hh, bw, hh);
        }
      }
      ctx.strokeStyle = COL.grid;
      ctx.beginPath(); ctx.moveTo(pl.x0, volBot + .5); ctx.lineTo(pl.x1, volBot + .5); ctx.stroke();
      ctx.fillStyle = COL.subLabel;
      ctx.fillText('거래량', pl.x0 + 2, volTop + 8);

      /* ── 9) RSI ── */
      ctx.strokeStyle = COL.grid;
      ctx.beginPath(); ctx.moveTo(pl.x0, rsiTop + .5); ctx.lineTo(pl.x1, rsiTop + .5); ctx.stroke();
      const ry = v => rsiBot - (v / 100) * (rsiBot - rsiTop);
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
        for (let i = 0; i < n; i++) {
          const v = d.rsi14[i];
          if (v == null) { st = false; continue; }
          const x = pl.x0 + slot * i + slot / 2;
          if (!st) { ctx.moveTo(x, ry(v)); st = true; } else ctx.lineTo(x, ry(v));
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
        const i = Math.round((n - 1) * k / (maxTicks - 1));
        const lbl = KP.fmt.date(d.candles[i][0]);
        const tw = ctx.measureText(lbl).width;
        let x = pl.x0 + slot * i + slot / 2;
        x = Math.max(pl.x0 + tw / 2, Math.min(pl.x1 - tw / 2, x));
        if (x - tw / 2 < lastRight + 8) continue;
        ctx.fillStyle = COL.tick;
        ctx.fillText(lbl, x, H - 4);
        lastRight = x + tw / 2;
      }
      ctx.textAlign = 'left';

      /* ── 11) 십자선 + 선택 봉의 종가 ── */
      if (this.hover >= 0 && this.hover < n) {
        const i = this.hover;
        const x = Math.round(pl.x0 + slot * i + slot / 2) + .5;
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
