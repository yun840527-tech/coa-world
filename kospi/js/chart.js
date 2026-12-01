/* ============================================================================
   코스피 웹 터미널 — 캔들 차트 (의존성 없는 Canvas)
   한국식 색: 상승 빨강 / 하락 파랑
   ========================================================================== */
(function () {
  const COL = {
    up: '#f6465d', down: '#3b82f6',
    grid: '#16241f', axis: '#5b7169', text: '#8faea3',
    ma5: '#f7c948', ma20: '#5eb0f5', ma60: '#c084fc', rsi: '#34d399',
    cross: 'rgba(148,183,171,.45)',
  };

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
      let dragging = false;
      const move = (ev) => {
        if (ev.pointerType === 'mouse' || dragging) {
          const i = locate(ev);
          if (i !== this.hover) { this.hover = i; this.draw(); }
          if (i >= 0) this.showTip(i, ev); else this.hideTip();
        }
      };
      this.cv.addEventListener('pointerdown', (ev) => {
        dragging = true;
        const i = locate(ev);
        if (i >= 0) { this.hover = i; this.draw(); this.showTip(i, ev); }
      });
      this.cv.addEventListener('pointermove', move);
      this.cv.addEventListener('pointerup', () => { dragging = false; });
      this.cv.addEventListener('pointerleave', (ev) => {
        if (ev.pointerType === 'mouse') { this.hover = -1; this.hideTip(); this.draw(); }
      });
      this.cv.addEventListener('pointercancel', () => { dragging = false; });
    }

    setData(data, opts = {}) {
      this.data = data;
      this.opts = opts;
      this.hover = -1;
      this.hideTip();
      this.resize();
    }

    resize() {
      const parent = this.cv.parentElement;
      if (!parent) return;
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const w = parent.clientWidth;
      const h = +(this.cv.dataset.h || 300);
      if (!w) return;
      this.cv.width = Math.floor(w * dpr);
      this.cv.height = Math.floor(h * dpr);
      this.cv.style.width = w + 'px';
      this.cv.style.height = h + 'px';
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
      if (left + tw > r.width) left = ev.clientX - r.left - tw - 14;
      let top = ev.clientY - r.top + 8;
      top = Math.max(2, Math.min(r.height - th - 2, top));
      this.tip.style.left = Math.max(2, left) + 'px';
      this.tip.style.top = top + 'px';
    }

    hideTip() { if (this.tip) this.tip.classList.add('hidden'); }

    draw() {
      const ctx = this.ctx, W = this.W, H = this.H;
      if (!ctx || !W || !H) return;
      ctx.clearRect(0, 0, W, H);
      const d = this.data;
      if (!d || !d.candles || !d.candles.length) return;
      const sym = d.symbol;
      const n = d.candles.length;
      const compact = W < 420;

      const axisH = 15;
      const rsiH = Math.round((H - axisH) * 0.17);
      const volH = Math.round((H - axisH) * 0.13);
      const pl = { x0: this.box.l, x1: W - this.box.r };
      const top = this.box.t;
      const priceH = H - axisH - rsiH - volH - 14;
      const priceTop = top, priceBot = top + priceH;
      const volTop = priceBot + 6, volBot = volTop + volH;
      const rsiTop = volBot + 8, rsiBot = rsiTop + rsiH - 5;
      const slot = (pl.x1 - pl.x0) / n;
      this.plot = { ...pl, slot };

      // 스케일
      let lo = Infinity, hi = -Infinity;
      for (const c of d.candles) { if (c[3] < lo) lo = c[3]; if (c[2] > hi) hi = c[2]; }
      const extra = [];
      if (d.ma5) d.ma5.forEach(v => v != null && extra.push(v));
      if (d.ma20) d.ma20.forEach(v => v != null && extra.push(v));
      if (d.ma60) d.ma60.forEach(v => v != null && extra.push(v));
      for (const o of (this.opts.lines || [])) if (o.price) extra.push(o.price);
      if (this.opts.price) extra.push(this.opts.price);
      for (const v of extra) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
      if (!isFinite(lo) || !isFinite(hi)) { lo = 0; hi = 1; }
      if (hi === lo) { hi *= 1.01; lo *= 0.99; }
      const pad = (hi - lo) * 0.07;
      lo -= pad; hi += pad;
      const y = v => priceBot - (v - lo) / (hi - lo) * (priceBot - priceTop);
      this.yScale = y;

      ctx.font = `${compact ? 8.5 : 9.5}px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace`;
      ctx.textAlign = 'left';

      // 그리드 + 가격축
      for (let g = 0; g <= 3; g++) {
        const v = lo + (hi - lo) * g / 3;
        const yy = Math.round(y(v)) + .5;
        ctx.strokeStyle = COL.grid; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pl.x0, yy); ctx.lineTo(pl.x1, yy); ctx.stroke();
        ctx.fillStyle = COL.axis;
        ctx.fillText(KP.fmt.num(v, KP.digits(sym)), pl.x1 + 4, yy + 3);
      }

      // 캔들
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
          ctx.fillStyle = '#0c1714'; ctx.fillRect(x - bw / 2, t, bw, hh);
          ctx.strokeRect(x - bw / 2 + .5, t + .5, Math.max(1, bw - 1), Math.max(1, hh));
        } else {
          ctx.fillStyle = color; ctx.fillRect(x - bw / 2, t, bw, hh);
        }
      }

      // 이평선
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

      // 내 포지션 / 현재가 수평선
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
          ctx.fillStyle = '#06100d';
          ctx.fillText(label, pl.x1 - tw + 3, yy + 2.5);
        }
      }

      // 현재가 (연습/실시간)
      if (this.opts.price) {
        const yy = Math.round(y(this.opts.price)) + .5;
        ctx.strokeStyle = this.opts.priceColor || '#e7f5ef';
        ctx.setLineDash([2, 3]); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(pl.x0, yy); ctx.lineTo(pl.x1, yy); ctx.stroke();
        ctx.setLineDash([]);
        const tag = KP.fmt.price(this.opts.price, sym);
        ctx.fillStyle = this.opts.priceColor || '#e7f5ef';
        const tw = ctx.measureText(tag).width + 8;
        ctx.fillRect(pl.x1 + 1, yy - 7, Math.min(this.box.r - 3, tw), 14);
        ctx.fillStyle = '#06100d';
        ctx.fillText(tag, pl.x1 + 4, yy + 3);
      }

      // 거래량
      let vmax = 0;
      for (const c of d.candles) vmax = Math.max(vmax, c[5] || 0);
      if (vmax > 0) {
        for (let i = 0; i < n; i++) {
          const c = d.candles[i];
          const hh = (c[5] || 0) / vmax * (volBot - volTop);
          ctx.fillStyle = c[4] >= c[1] ? 'rgba(246,70,93,.42)' : 'rgba(59,130,246,.42)';
          ctx.fillRect(pl.x0 + slot * i + (slot - bw) / 2, volBot - hh, bw, hh);
        }
      }
      ctx.strokeStyle = COL.grid;
      ctx.beginPath(); ctx.moveTo(pl.x0, volBot + .5); ctx.lineTo(pl.x1, volBot + .5); ctx.stroke();
      ctx.fillStyle = '#53736a'; ctx.fillText('거래량', pl.x0 + 2, volTop + 8);

      // RSI
      ctx.strokeStyle = COL.grid;
      ctx.beginPath(); ctx.moveTo(pl.x0, rsiTop + .5); ctx.lineTo(pl.x1, rsiTop + .5); ctx.stroke();
      const ry = v => rsiBot - (v / 100) * (rsiBot - rsiTop);
      [30, 70].forEach(lv => {
        ctx.strokeStyle = lv === 70 ? 'rgba(246,70,93,.3)' : 'rgba(59,130,246,.3)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(pl.x0, ry(lv)); ctx.lineTo(pl.x1, ry(lv)); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#4e655d'; ctx.fillText(String(lv), pl.x1 + 4, ry(lv) + 3);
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
      ctx.fillStyle = '#53736a'; ctx.fillText('RSI 14', pl.x0 + 2, rsiTop + 9);

      // x축
      const ticks = Math.max(2, Math.min(6, Math.floor((pl.x1 - pl.x0) / 78)));
      ctx.textAlign = 'center';
      for (let k = 0; k < ticks; k++) {
        const i = Math.round((n - 1) * k / (ticks - 1));
        const x = pl.x0 + slot * i + slot / 2;
        ctx.fillStyle = '#4e655d';
        const lbl = d.interval === '1W' ? KP.fmt.date(d.candles[i][0]) : (n > 150 ? KP.fmt.date(d.candles[i][0]) : KP.fmt.date(d.candles[i][0]));
        ctx.fillText(lbl, Math.min(pl.x1 - 16, Math.max(pl.x0 + 16, x)), H - 3);
      }
      ctx.textAlign = 'left';

      // 십자선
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
        ctx.fillStyle = '#0d1b17';
        ctx.strokeStyle = '#2c4a40';
        ctx.fillRect(pl.x1 + 1, yy - 7, 46, 14);
        ctx.strokeRect(pl.x1 + 1.5, yy - 6.5, 45, 13);
        ctx.fillStyle = '#cfe9df';
        ctx.fillText(KP.fmt.price(c[4], sym), pl.x1 + 4, yy + 3);
      }
    }
  }

  window.KPChart = PriceChart;
})();
