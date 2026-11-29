/* ⚾ 차트 (SVG 직접 생성) */
'use strict';

/* 최근 10경기 타율 추이 */
function avgChartSVG(values, color, id = 'avg'){
  const W = 330, H = 150, pl = 34, pr = 10, pt = 14, pb = 24;
  const vals = values.slice();
  const min = Math.min(...vals), max = Math.max(...vals);
  const rawSpan = Math.max(0.04, max - min + 0.02);
  const mag = Math.pow(10, Math.floor(Math.log10(rawSpan / 3)));
  const n = rawSpan / 3 / mag;
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
  const lo = Math.max(0, Math.floor((min - 0.012) / step) * step);
  const hi = Math.ceil((max + 0.012) / step) * step;
  const x = i => pl + (i / (vals.length - 1)) * (W - pl - pr);
  const y = v => pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb);

  let grid = '';
  for (let v = lo; v <= hi + 1e-9; v += step){
    const yy = y(v);
    grid += `<line x1="${pl}" x2="${W - pr}" y1="${yy.toFixed(1)}" y2="${yy.toFixed(1)}" stroke="rgba(255,255,255,.09)" stroke-width="1"/>
             <text x="${pl - 6}" y="${(yy + 3.5).toFixed(1)}" text-anchor="end" font-size="9" fill="#7C8AA5">${v.toFixed(3).slice(1)}</text>`;
  }
  const line = vals.map((v, i) => `${i ? 'L' : 'M'} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const area = `${line} L ${x(vals.length - 1).toFixed(1)} ${H - pb} L ${x(0).toFixed(1)} ${H - pb} Z`;
  let dots = '';
  vals.forEach((v, i) => {
    dots += `<circle class="pt" cx="${x(i).toFixed(1)}" cy="${y(v).toFixed(1)}" r="3.4" fill="${color}" stroke="#0C1322" stroke-width="1.6"
      data-i="${i}" data-v="${v.toFixed(3)}" data-g="${i + 1}"/>`;
  });
  let xlab = '';
  vals.forEach((v, i) => {
    if (i % 3 === 0 || i === vals.length - 1)
      xlab += `<text x="${x(i).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="9" fill="#7C8AA5">${i + 1}</text>`;
  });

  return `<svg class="avg-chart" id="${id}Chart" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="${id}Fill" x1="0" x2="0" y1="0" y2="1">
      <stop offset="0%" stop-color="${color}" stop-opacity=".38"/>
      <stop offset="100%" stop-color="${color}" stop-opacity="0"/>
    </linearGradient></defs>
    ${grid}
    <path d="${area}" fill="url(#${id}Fill)"/>
    <path class="avg-line" d="${line}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    ${dots}${xlab}
    <text x="${W - pr}" y="${pt + 6}" text-anchor="end" font-size="9" fill="#7C8AA5">타율</text>
  </svg>`;
}

/* 구종 분포 도넛 */
function donutSVG(mix, color){
  const R = 52, C = 2 * Math.PI * R;
  const cols = ['#FF6B6B', '#4FC3F7', '#FFD166', '#9C8BFF', '#5AD1A5'];
  let cum = 0, segs = '';
  mix.forEach((m, i) => {
    const dash = (m.pct / 100) * C;
    segs += `<circle cx="70" cy="70" r="${R}" fill="none" stroke="${cols[i % cols.length]}" stroke-width="17"
      stroke-dasharray="${dash.toFixed(2)} ${(C - dash).toFixed(2)}" stroke-dashoffset="${(-cum).toFixed(2)}"
      transform="rotate(-90 70 70)" data-type="${m.type}" data-pct="${m.pct}"/>`;
    cum += dash;
  });
  const top = mix[0];
  return `<svg class="donut" id="pitchDonut" viewBox="0 0 140 140" xmlns="http://www.w3.org/2000/svg">
    <circle cx="70" cy="70" r="${R}" fill="none" stroke="rgba(255,255,255,.06)" stroke-width="17"/>
    ${segs}
    <text x="70" y="62" text-anchor="middle" font-size="10" fill="#93A0B8">주 무기</text>
    <text x="70" y="82" text-anchor="middle" font-size="17" font-weight="800" fill="${color}">${top.type}</text>
    <text x="70" y="97" text-anchor="middle" font-size="11" font-weight="700" fill="#7C8AA5">${top.pct}%</text>
  </svg>`;
}

/* 구속 막대 */
function velocityBars(mix){
  const cols = ['#FF6B6B', '#4FC3F7', '#FFD166', '#9C8BFF', '#5AD1A5'];
  return mix.map((m, i) => {
    const w = Math.max(6, ((m.kmh - 100) / 60) * 100);
    return `<div class="vel-row" data-type="${m.type}">
      <span class="vel-name"><i style="background:${cols[i % cols.length]}"></i>${m.type}</span>
      <span class="vel-track"><i style="width:${Math.min(100, w).toFixed(1)}%;background:${cols[i % cols.length]}"></i></span>
      <span class="vel-val">${m.kmh}<em>km/h</em></span>
    </div>`;
  }).join('');
}
