/* ============================================================================
   코스피 가상페이 웹 터미널 — 화면 로직
   ========================================================================== */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const F = KP.fmt;
  const esc = F.esc;

  /* 라이트 테마(html.theme-light)에서만 선명한 색을 쓰고, 다크에서는 기존 색 그대로. */
  const isLight = () => document.documentElement.classList.contains('theme-light');
  const tc = (dark, light) => (isLight() ? light : dark);

  const S = {
    sym: '005930.KS',
    range: '3M',
    interval: '1D',
    side: 'BUY',
    type: 'MARKET',
    newsFilter: 'ALL',
    journalTags: [],
    tickTimer: null,
    confirmTimer: null,
    confirmResolve: null,
    guideTerm: null,
    tmChart: null,
    tmChecked: false,
    acct: null,
    companySym: null,
  };

  /* ───────────── 실시간 시세 상태 ─────────────
     KRX 장중에만 자동으로 돌린다. 실패해도 멈추지 않고 직전 시세 → 내장 종가 순으로 폴백한다. */
  const LIVE = {
    interval: 45000,   // 자동 갱신 간격 (30~60초)
    timer: null,       // 자동 갱신 타이머
    running: false,    // 지금 조회 중인가
    at: 0,             // 마지막으로 시세를 받은 시각
    ok: false,         // 마지막 조회 성공 여부
    err: '',           // 마지막 실패 사유
    count: 0,          // 이번에 갱신된 종목 수
    source: '',        // 마지막 데이터 출처
    fxAt: 0,           // 환율을 마지막으로 받은 시각 (5분에 한 번)
    direct: null,      // 네이버 직접 호출 가능 여부 (null=아직 모름)
  };

  /* ───────────── 공통 UI ───────────── */
  function toast(title, msg, kind = '') {
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.innerHTML = `<b>${esc(title)}</b>${msg ? esc(msg) : ''}`;
    $('#toasts').appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; }, 3200);
    setTimeout(() => el.remove(), 3600);
  }

  function setTab(name) {
    document.body.dataset.tab = name;
    $$('.tabbar button').forEach(b => b.classList.toggle('active', b.dataset.goto === name));
    $$('.pane').forEach(p => p.classList.toggle('active', p.dataset.pane === name));
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (name === 'chart') requestAnimationFrame(() => chart.resize());
    // 기록(랭킹) 탭을 열면 부모 앱에 가족 랭킹을 새로 달라고 한다 (iframe일 때만)
    if (name === 'record') requestRankData();
  }

  /* ───────────── 모드 표시 ───────────── */
  function marketState() {
    return KP.marketStatus(new Date());
  }

  /* `장마감 (정규장 평일 09:00~15:30)` 처럼 한 줄로 */
  function marketLine() {
    const ms = marketState();
    return `${ms.label} (${ms.caption})`;
  }

  function renderMarketBar() {
    const ms = marketState();
    const free = !!KP.state.settings.freeMode;
    const bar = $('#marketBar');
    if (!bar) return;
    /* 상단(sticky) 머리말 바로 아래에 붙어 있어서 스크롤해도 장중/장마감이 계속 보인다 */
    const head = document.querySelector('.topbar');
    if (head) bar.style.top = head.offsetHeight + 'px';
    bar.classList.toggle('is-open', ms.open);
    bar.classList.toggle('is-closed', !ms.open);
    $('#mktLabel').textContent = ms.label;
    $('#mktCap').textContent = `(${ms.caption})`;
    $('#mktNote').textContent = ms.open
      ? '지금 주문하면 현재가로 바로 체결돼요'
      : (free
        ? '자유 연습 모드 — 장 시간과 상관없이 즉시 체결 (연습용)'
        : `시장가 주문은 예약 주문으로 접수 · 다음 장 ${ms.next ? ms.next.label : '시작 시'}`);
    const chip = $('#mktFreeChip');
    if (chip) chip.classList.toggle('hidden', !free);
  }

  function renderClock() {
    const now = new Date();
    const t = new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
    }).format(now);
    const ms = marketState();
    $('#clock').textContent = t.slice(0, 5) + ' ' + ms.label;
    syncAutoLive();          // 장이 열리면 자동 갱신 시작, 닫히면 중지
  }

  function liveSymbols() {
    return Object.keys(KP.liveMap);
  }

  function renderMode(extra) {
    const meta = KP.DATA.meta || {};
    const ms = marketState();
    const live = liveSymbols();
    const badge = $('#modeBadge');
    const text = $('#modeText');
    const bar = $('#modebar');
    if (!badge || !text || !bar) return;

    const base = `기준 ${meta.dataDate || '—'} 종가`;
    const isLive = live.length > 0;
    let title = '';
    let line = '';

    if (extra) {
      /* 버튼을 눌렀을 때 같은 임시 안내 */
      title = LIVE.running ? '연결 중' : (isLive ? '실시간 연동' : (ms.open ? '기준 종가' : '장마감'));
      line = extra;
    } else if (LIVE.running && !isLive) {
      title = '연결 중';
      line = '실시간 시세를 처음 받아오는 중입니다…';
    } else if (isLive) {
      if (!ms.open) {
        title = '장마감';
        line = `${clockText(LIVE.at)} 확인 시세 · ${ms.next ? '다음 장 ' + ms.next.label + '에 자동 갱신' : '장중에 자동 갱신'}`;
      } else {
        title = '실시간 연동';
        line = `${clockText(LIVE.at)} 갱신 · ${live.length}개 시세 · ${Math.round(LIVE.interval / 1000)}초 자동`;
        if (!LIVE.ok && LIVE.err) line = `${clockText(LIVE.at)} 시세 유지 · 다시 시도 중`;
      }
    } else if (ms.open) {
      title = '기준 종가';
      line = `${base} · 실시간 시세를 받지 못해 자동으로 다시 시도합니다.`;
    } else {
      title = '장마감';
      line = `${base} · ${ms.next ? '다음 장 ' + ms.next.label + '에 자동 갱신' : '장중(평일 09:00~15:30)에 자동 갱신'}`;
    }

    badge.textContent = title;
    badge.classList.toggle('live', isLive);
    bar.classList.toggle('live', isLive);
    text.textContent = line;
    text.title = LIVE.err ? '마지막 오류: ' + LIVE.err : (LIVE.source || '');
  }

  /* ───────────── 지수 스트립 ───────────── */
  function renderIndexStrip() {
    const rows = ['^KS11', '^KQ11', 'KRW=X'].map(sym => {
      const q = KP.quote(sym);
      if (!q) return '';
      return `<div class="idxcard"><div class="n">${esc(q.name)}${q.live ? ' · 실시간' : ' · 종가'}</div>
        <div class="v">${F.price(q.price, sym)}</div>
        <div class="c ${F.cls(q.changePct)}">${F.pct(q.changePct)}</div></div>`;
    });
    const st = KP.stats();
    const who = KP.activeAccount();
    rows.push(`<div class="idxcard"><div class="n">${esc(who.emoji + ' ' + who.name)} 총자산</div>
      <div class="v">${F.num(Math.round(st.equity))}</div>
      <div class="c ${F.cls(st.totalReturn)}">${F.pct(st.totalReturn)} · ${F.num(st.initial / 10000)}만 시작</div></div>`);
    $('#indexStrip').innerHTML = rows.join('');
  }

  /* ───────────── 관심종목 ───────────── */
  function sparkline(symbol) {
    const s = KP.info(symbol);
    if (!s) return '';
    const cl = s.candles.slice(-22).map(c => c[4]);
    if (cl.length < 2) return '';
    const lo = Math.min(...cl), hi = Math.max(...cl);
    const pts = cl.map((v, i) => `${(i / (cl.length - 1) * 44).toFixed(1)},${(19 - (hi === lo ? 10 : (v - lo) / (hi - lo) * 18)).toFixed(1)}`).join(' ');
    const q = KP.quote(symbol);
    const up = (q ? q.changePct : 0) >= 0;
    return `<svg class="spark" viewBox="0 0 44 20" aria-hidden="true"><polyline points="${pts}" fill="none" stroke="${up ? '#f6465d' : '#3b82f6'}" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
  }

  function renderWatchlist() {
    const pos = new Set(KP.state.positions.map(p => p.symbol));
    $('#watchlist').innerHTML = KP.DATA.symbols.map(s => {
      const q = KP.quote(s.sym);
      if (!q) return '';
      const hasCo = !!COMPANIES()[s.sym];
      return `<li data-sym="${s.sym}" class="${s.sym === S.sym ? 'sel' : ''}">
        <span class="nm"${hasCo ? ` data-intro="${s.sym}" title="기업 소개 보기"` : ''}><b>${esc(q.name)}${pos.has(s.sym) ? " <span class='badge sm neutral'>보유</span>" : ''}${hasCo ? ' <span class="nm-i">🏢</span>' : ''}</b>
          <small>${esc(s.kind === 'index' ? '지수' : s.kind === 'fx' ? '환율' : s.code)}${q.live ? ' · 실시간' : ''}</small></span>
        ${sparkline(s.sym)}
        <span class="pv">${F.price(q.price, s.sym)}</span>
        <span class="ch ${F.cls(q.changePct)}">${F.pct(q.changePct)}</span>
      </li>`;
    }).join('');
  }

  /* ───────────── 시장 동향 ───────────── */
  const SECTORS = {
    반도체: ['반도체', '삼성전자', '하이닉스', 'HBM', 'D램', '파운드리'],
    '2차전지': ['2차전지', '배터리', 'LG에너지', '양극재', '전기차'],
    자동차: ['현대차', '기아', '자동차', '완성차'],
    금융: ['금융', '은행', 'KB', '신한', '하나', '증권', '보험'],
    바이오: ['바이오', '제약', '셀트리온', '임상', 'FDA', '신약'],
    플랫폼: ['네이버', '카카오', '플랫폼', 'AI', '클라우드', '데이터센터'],
    방산: ['방산', '한화', '방위'],
    조선: ['조선', 'HD현대', '선박'],
    금리: ['금리', '한국은행', '연준', 'FOMC', '채권'],
    실적: ['실적', '영업이익', '매출', '분기', '어닝'],
    외국인: ['외국인', '기관', '순매수', '순매도', '수급'],
    증시: ['코스피', '코스닥', '거래대금', '사이드카'],
  };

  function keywords(news) {
    const text = news.map(n => n.t).join(' ');
    return Object.entries(SECTORS).map(([k, ws]) => [k, ws.reduce((a, w) => a + text.split(w).length - 1, 0)])
      .filter(([, c]) => c > 0).sort((a, b) => b[1] - a[1]).slice(0, 6);
  }

  function renderSummary() {
    const news = KP.marketNews();
    const ups = KP.DATA.symbols.filter(s => (KP.quote(s.sym) || {}).changePct > 0).length;
    const downs = KP.DATA.symbols.filter(s => (KP.quote(s.sym) || {}).changePct < 0).length;
    const rows = ['^KS11', '^KQ11', 'KRW=X'].map(sym => {
      const q = KP.quote(sym);
      return q ? `<div class="sumrow"><span class="l">${esc(q.name)}</span>
        <span class="r ${F.cls(q.changePct)}">${F.price(q.price, sym)} <small>${F.pct(q.changePct)}</small></span></div>` : '';
    });
    rows.push(`<div class="sumrow"><span class="l">관심종목 상승/하락</span><span class="r"><span><span class="up">${ups}</span> <span class="muted">/</span> <span class="down">${downs}</span></span></span></div>`);
    const st0 = KP.stats();
    rows.push(`<div class="sumrow"><span class="l">${esc(KP.activeAccount().name)} 수익률</span><span class="r ${F.cls(st0.totalReturn)}">${F.pct(st0.totalReturn)} <small>${F.num(Math.round(st0.equity))}</small></span></div>`);
    $('#summaryGrid').innerHTML = rows.join('');
    $('#sectorChips').innerHTML = keywords(news).map(([k, c]) =>
      `<span class="chip ${c >= 4 ? 'hot' : ''}">${esc(k)}<b>${c}</b></span>`).join('');
    $('#summaryHeads').innerHTML = news.slice(0, 4).map(n =>
      `<li><a href="${esc(n.l)}" target="_blank" rel="noopener noreferrer">${esc(n.t)}</a>
        <span class="src"> · ${esc(n.s)}</span></li>`).join('') || '<li class="empty">헤드라인이 없습니다.</li>';
    $('#summaryAsOf').textContent = '기준 ' + ((KP.DATA.meta || {}).dataDate || '—');
    $('#marketNewsLink').href = 'https://finance.naver.com/news/mainnews.naver';
  }

  function newsItem(n) {
    return `<li><a href="${esc(n.l)}" target="_blank" rel="noopener noreferrer">${esc(n.t)}</a>
      <div class="meta"><span class="sent ${esc(n.k)}">${esc(n.k)}</span>
      <span>${esc(n.s)}</span><span>${F.date(n.p)} ${F.time(n.p)}</span></div></li>`;
  }

  function renderMarketNews() {
    const all = KP.marketNews();
    const items = all.filter(n => S.newsFilter === 'ALL' || n.k === S.newsFilter);
    $('#marketNews').innerHTML = items.map(newsItem).join('') || '<li class="empty">표시할 뉴스가 없습니다.</li>';
    $('#newsNote').textContent = `헤드라인은 ${(KP.DATA.meta.sources || {}).news || 'Google News RSS'}에서 ${F.date((KP.DATA.meta || {}).generated ? new Date(KP.DATA.meta.generated).getTime() : Date.now())}에 받은 스냅샷입니다. 호재/악재 배지는 제목의 키워드로 자동 분류한 참고용입니다.`;
  }

  /* ───────────── 차트 ───────────── */
  const chart = new KPChart($('#chart'), $('#chartTip'));

  function currentPosLines() {
    const p = KP.position(S.sym);
    if (!p) return [];
    const lines = [];
    if (p.avg) lines.push({ price: p.avg, color: tc('#93afa5', '#64748b'), label: '평단' });
    if (p.sl) lines.push({ price: p.sl, color: tc('#f7c948', '#b45309'), label: '손절' });
    if (p.tp) lines.push({ price: p.tp, color: tc('#34d399', '#059669'), label: '익절' });
    return lines;
  }

  function drawChart() {
    /* 전 기간(약 600봉)을 넘겨주고, 차트가 '보이는 구간'만 그린다.
       → 확대·축소(핀치·휠·버튼)와 좌우 드래그로 과거를 볼 수 있다. */
    const s = KP.seriesAll(S.sym, S.interval);
    if (!s) return;
    const q = KP.quote(S.sym);
    chart.cv.dataset.h = chartCanvasHeight();
    chart.setData(s, {
      viewCount: KP.rangeCount(S.range, S.interval),
      price: q ? q.price : null,
      priceColor: q && q.live ? tc('#34d399', '#059669') : tc('#e7f5ef', '#0f172a'),
      lines: currentPosLines(),
      showMA60: KP.state.settings.showMA60,
      onPick: renderReadout,
      onClear: () => { ['#chartReadout', '#lsReadout'].forEach(sel => { const el = $(sel); if (el) el.classList.add('hidden'); }); },
      /* 보이는 구간이 바뀔 때마다: 구간 표시 + 범례(마지막으로 보이는 봉 기준) */
      onView: (v) => { renderChartNote(v); renderLegend(s, v.end); },
    });
  }

  /* 기간·봉·확대 — 본 화면과 가로 크게보기가 같은 함수를 쓴다 */
  function setRange(next) {
    S.range = next;
    syncChartButtons();
    drawChart();
    /* 기간 버튼 = 그 기간 기본 봉 수로, 최신 구간에서 깔끔하게 리셋 */
    chart.resetView(KP.rangeCount(S.range, S.interval));
  }

  function setIntervalMode(next) {
    S.interval = next;
    syncChartButtons();
    drawChart();
  }

  function zoomAction(act) {
    if (act === 'in') chart.zoomBy(1.35, 1);          // 확대 — 오른쪽(최신) 끝을 기준으로
    else if (act === 'out') chart.zoomBy(1 / 1.35, 1); // 축소
    else if (act === 'latest') chart.resetView(KP.rangeCount(S.range, S.interval)); // 원위치
  }

  /* 지금 차트가 보여주는 구간 (최신인지, 과거로 밀었는지) — 본 화면과 가로 크게보기 양쪽에 */
  function renderChartNote(v) {
    const noteHtml = (el) => {
      if (!v || !v.from) { el.textContent = ''; return; }
      el.innerHTML = `<span class="win${v.atLatest ? '' : ' past'}">${v.atLatest ? '최신 구간' : '과거 구간'}</span>` +
        `<span>${F.date(v.from, true)} ~ ${F.date(v.to, true)} · ${v.count}/${v.total}봉</span>` +
        (v.atLatest ? '' : `<span class="muted">오른쪽으로 밀면 최신</span>`);
    };
    $$('#chartNote, #lsNote').forEach(noteHtml);
  }

  /* 모바일에서 손가락에 가리지 않도록 차트 위 고정 정보판에 값을 보여준다 */
  function renderReadout(i) {
    const box = readoutBox();
    if (!box) return;
    const s = chart.data || KP.seriesAll(S.sym, S.interval);
    if (!s || i == null || i < 0 || i >= s.candles.length) { box.classList.add('hidden'); return; }
    const c = s.candles[i];
    const prev = i > 0 ? s.candles[i - 1][4] : c[1];
    const pct = prev ? (c[4] / prev - 1) * 100 : 0;
    const ma = (arr) => { const v = arr && arr[i]; return v == null ? '—' : F.num(v, KP.digits(S.sym)); };
    const rsi = s.rsi14 && s.rsi14[i] != null ? s.rsi14[i].toFixed(1) : '—';
    const cell = (l, v, cls) => `<div class="ro-cell"><span>${l}</span><b class="${cls || ''}">${v}</b></div>`;
    box.innerHTML = `
      <div class="ro-head">
        <b>${F.date(c[0], true)}</b>
        <span class="${F.cls(pct)}">${F.pct(pct)}</span>
        <small>거래량 ${F.vol(c[5])}</small>
        <button type="button" class="ro-x" id="roClose" aria-label="정보판 닫기">✕</button>
      </div>
      <div class="ro-grid">
        ${cell('시가', F.price(c[1], S.sym))}
        ${cell('고가', F.price(c[2], S.sym), 'up')}
        ${cell('저가', F.price(c[3], S.sym), 'down')}
        ${cell('종가', F.price(c[4], S.sym))}
        ${cell('MA5', ma(s.ma5))}
        ${cell('MA20', ma(s.ma20))}
        ${cell('MA60', ma(s.ma60))}
        ${cell('RSI', rsi)}
      </div>`;
    box.classList.remove('hidden');
  }

  /* 범례 — 차트에 마지막으로 보이는 봉(end) 기준 값 */
  function renderLegend(s, end) {
    const at = (arr) => {
      if (!arr) return null;
      const last = Math.min(end == null ? arr.length - 1 : end, arr.length - 1);
      for (let i = last; i >= 0; i--) if (arr[i] != null) return arr[i];
      return null;
    };
    const ma = (k, label, color) => {
      const v = at(s[k] || []);
      return `<span><i style="background:${color}"></i>${label} ${v == null ? '—' : F.num(v, KP.digits(S.sym))}</span>`;
    };
    const r = at(s.rsi14 || []);
    const html =
      ma('ma5', 'MA5', tc('#f7c948', '#d97706')) + ma('ma20', 'MA20', tc('#5eb0f5', '#2563eb')) +
      (KP.state.settings.showMA60 ? ma('ma60', 'MA60', tc('#c084fc', '#9333ea')) : '') +
      `<span><i style="background:${tc('#34d399', '#059669')}"></i>RSI ${r == null ? '—' : r.toFixed(1)}</span>`;
    $$('#legend, #lsLegend').forEach(el => { el.innerHTML = html; });
  }

  /* ═════════ 가로 크게보기 — CSS 90도 회전 풀스크린 ═════════
     솜이쭈니는 이 터미널을 iframe 으로 열기 때문에 screen.orientation.lock 이 막힌다.
     그래서 세로 화면일 때는 '가로로 그려 둔 판'을 CSS 로 90도 돌려 화면을 꽉 채운다.
     (폰을 눕히면 바로 정면 — iframe 안에서도 100% 동작)
     캔버스는 새로 만들지 않고 그대로 옮겨 쓴다 → 확대·축소·과거 보기 상태가 이어진다.
     터치 좌표 변환은 js/chart.js localPoint() 가 회전 상태(rot90)를 보고 처리한다. */
  const LS = { open: false, rotated: false, homeParent: null, homeTip: null, hintTimer: null };

  /* 캔버스 높이 — 가로 크게보기 중에는 남는 공간 전부 */
  function chartCanvasHeight() {
    if (LS.open) {
      const wrap = $('#lsWrap');
      if (wrap && wrap.clientHeight) return Math.max(140, Math.round(wrap.clientHeight));
    }
    const vw = window.innerWidth;
    return vw < 420 ? 330 : (vw < 720 ? 340 : 380);
  }

  function readoutBox() { return LS.open ? $('#lsReadout') : $('#chartReadout'); }

  /* 기간·봉 버튼의 active 표시 — 본 화면과 가로 크게보기 두 곳을 같은 상태로 */
  function syncChartButtons() {
    $$('#rangeSeg button, #lsRangeSeg button').forEach(b => b.classList.toggle('active', b.dataset.range === S.range));
    $$('#intervalSeg button, #lsIntervalSeg button').forEach(b => b.classList.toggle('active', b.dataset.interval === S.interval));
  }

  /* 가로 판 머리말 — 종목명·코드·현재가·등락 */
  function renderLsHead() {
    const q = KP.quote(S.sym);
    if (!q) return;
    const n = $('#lsName'), c = $('#lsCode'), p = $('#lsPrice'), ch = $('#lsChange');
    if (n) n.textContent = q.name;
    if (c) c.textContent = q.code;
    if (p) { p.textContent = F.price(q.price, S.sym); p.className = 'ls-price ' + F.cls(q.changePct); }
    if (ch) {
      ch.textContent = `${F.signed(q.change, KP.digits(S.sym))} (${F.pct(q.changePct)})`;
      ch.className = 'ls-chg ' + F.cls(q.changePct);
    }
  }

  /* 판 크기·회전 — 세로면 90도 돌리고, 이미 가로면 돌리지 않고 꽉 채운다 */
  function lsLayout() {
    if (!LS.open) return;
    const stage = $('#lsStage'), turn = $('#lsTurn');
    if (!stage) return;
    const vw = Math.max(1, Math.round(window.innerWidth));
    const vh = Math.max(1, Math.round(window.innerHeight));
    const rot = vh > vw;                 // 세로로 들고 있으면 돌려서 가로로 쓴다
    LS.rotated = rot;
    if (rot) {
      /* 가로 판(폭=화면 높이, 높이=화면 폭)을 원점 기준 90도 돌리고 위로 100% 당기면
         돌아간 판이 화면 (0,0)~(vw,vh) 를 정확히 꼭 채운다 */
      stage.style.width = vh + 'px';
      stage.style.height = vw + 'px';
      stage.style.transform = 'rotate(90deg) translateY(-100%)';
    } else {
      stage.style.width = vw + 'px';
      stage.style.height = vh + 'px';
      stage.style.transform = 'none';
    }
    chart.rot90 = rot;                   // ← 터치 좌표 변환 스위치 (chart.js localPoint)
    if (turn) turn.classList.toggle('hidden', !rot);
    const apply = () => {
      if (!LS.open) return;
      chart.cv.dataset.h = chartCanvasHeight();
      chart.resize();
      renderLsHead();
    };
    apply();
    requestAnimationFrame(apply);        // 폰트·레이아웃이 앉은 다음 한 번 더
  }

  function lsOpen() {
    if (LS.open) return;
    const ov = $('#lsOverlay'), wrap = $('#lsWrap');
    if (!ov || !wrap) return;
    LS.open = true;
    LS.homeParent = chart.cv.parentElement;     // 원래 있던 .chart-wrap
    LS.homeTip = chart.tip;
    wrap.appendChild(chart.cv);                 // 같은 캔버스를 크게 그릴 자리로 옮긴다
    chart.tip = $('#lsTip') || null;
    document.body.classList.add('ls-open');
    ov.classList.remove('hidden');
    renderLsHead();
    syncChartButtons();
    lsLayout();
    if (LS.rotated && LS.hintTimer) { clearTimeout(LS.hintTimer); LS.hintTimer = null; }
    if (LS.rotated) {
      LS.hintTimer = setTimeout(() => { const t = $('#lsTurn'); if (t) t.classList.add('hidden'); }, 6000);
    }
    const close = $('#lsClose');
    if (close) { try { close.focus({ preventScroll: true }); } catch (e) { close.focus(); } }
  }

  function lsClose() {
    if (!LS.open) return;
    const ov = $('#lsOverlay'), readout = $('#lsReadout'), tip = $('#lsTip');
    LS.open = false;
    if (LS.hintTimer) { clearTimeout(LS.hintTimer); LS.hintTimer = null; }
    document.body.classList.remove('ls-open');
    chart.rot90 = false;
    if (tip) tip.classList.add('hidden');
    if (readout) readout.classList.add('hidden');
    /* 캔버스를 원래 카드로 되돌린다 (툴팁 앞 = 원래 순서) */
    if (LS.homeParent) {
      const t = LS.homeTip;
      LS.homeParent.insertBefore(chart.cv, t && t.parentElement === LS.homeParent ? t : LS.homeParent.firstChild);
    }
    chart.tip = LS.homeTip || $('#chartTip');
    LS.homeParent = null; LS.homeTip = null;
    if (ov) {
      ov.classList.add('hidden');
      const stage = $('#lsStage');
      if (stage) stage.style.transform = 'none';
    }
    chart.cv.dataset.h = chartCanvasHeight();
    chart.resize();
    if (typeof chart.opts.onView === 'function') chart.opts.onView(chart.viewInfo());
  }

  function renderSymbolHead() {
    const q = KP.quote(S.sym);
    if (!q) return;
    $('#symName').textContent = q.name;
    $('#symCode').textContent = q.code;
    $('#priceMode').textContent = q.live ? '실시간(지연)' : '기준 종가';
    $('#priceMode').className = 'badge sm' + (q.live ? ' live' : '');
    $('#symPrice').textContent = F.price(q.price, S.sym);
    $('#symPrice').className = F.cls(q.changePct);
    $('#symChange').innerHTML = `${F.signed(q.change, KP.digits(S.sym))} (${F.pct(q.changePct)})`;
    $('#symChange').className = 'chg ' + F.cls(q.changePct);
    const bits = [
      `시 ${F.price(q.dayOpen, S.sym)}`,
      `고 ${F.price(q.dayHigh, S.sym)}`,
      `저 ${F.price(q.dayLow, S.sym)}`,
      `거래량 ${F.vol(q.volume)}`,
    ];
    if (q.live && q.liveAt) bits.push(clockText(q.liveAt) + ' 시세');
    $('#symMeta').innerHTML = bits.map(b => `<span>${esc(b)}</span>`).join('');
    if (LS.open) renderLsHead();          // 가로 크게보기 머리말도 같은 값으로
  }

  function renderPosCard() {
    const p = KP.position(S.sym);
    if (!p) {
      $('#posCard').innerHTML = `<div class="card-head"><h2>내 포지션</h2><span class="muted">이 종목은 아직 없음</span></div>
        <p class="body-text">이 종목을 사기 전에 <b>손절가</b>를 먼저 정해보세요. 주문 탭에서 수량과 손절가를 넣으면 3초 원칙 체크가 나옵니다.</p>
        <button class="btn" id="goOrder">주문 화면으로</button>`;
      $('#goOrder').onclick = () => { S.side = 'BUY'; setTab('order'); renderOrder(); };
      return;
    }
    const v = KP.positionView(p);
    $('#posCard').innerHTML = `<div class="card-head"><h2>내 포지션</h2>
        <span class="${F.cls(v.pnlPct)}">${F.pct(v.pnlPct)}</span></div>
      <div class="asset-grid">
        <div class="asset"><div class="l">보유</div><div class="v">${F.num(p.qty)}주</div></div>
        <div class="asset"><div class="l">평단</div><div class="v">${F.price(p.avg, S.sym)}</div></div>
        <div class="asset"><div class="l">평가금액</div><div class="v">${F.num(Math.round(v.value))}</div></div>
        <div class="asset"><div class="l">평가손익</div><div class="v ${F.cls(v.pnl)}">${F.signed(Math.round(v.pnl))}</div>
          <div class="s ${F.cls(v.pnlPct)}">${F.pct(v.pnlPct)}</div></div>
      </div>
      <div class="mini-actions">
        <button class="btn tiny" data-action="sell-now">이 종목 팔기</button>
        <button class="btn tiny ghost" data-action="risk-edit">손절·익절 수정</button>
      </div>
      <p class="fine">손절 ${p.sl ? F.price(p.sl, S.sym) + ` (${F.pct(v.slPct)})` : '미설정'} · 익절 ${p.tp ? F.price(p.tp, S.sym) + ` (${F.pct(v.tpPct)})` : '미설정'}</p>`;
  }

  function renderSymNews() {
    const items = KP.newsFor(S.sym);
    $('#symNews').innerHTML = items.map(newsItem).join('') || '<li class="empty">이 종목 뉴스가 없습니다.</li>';
    $('#symNewsNote').innerHTML = `<a class="link" href="https://finance.naver.com/item/news.naver?code=${esc((KP.info(S.sym) || {}).code || '')}" target="_blank" rel="noopener noreferrer">네이버 증권 뉴스 ↗</a>`;
  }

  /* ───────────── 주문 ───────────── */
  function orderPrice() {
    const q = KP.quote(S.sym);
    if (S.type === 'LIMIT') return Number($('#limitPrice').value) || 0;
    return q ? q.price : 0;
  }

  function qtyValue() {
    const v = Math.floor(Number($('#qty').value) || 0);
    return v > 0 ? v : 0;
  }

  function renderOrder() {
    // 종목 select
    const sel = $('#orderSymbol');
    const list = KP.stocks();
    if (sel.options.length !== list.length) {
      sel.innerHTML = list.map(s => `<option value="${s.sym}">${esc(s.name)} (${s.code})</option>`).join('');
    }
    if (list.some(s => s.sym === S.sym)) sel.value = S.sym;
    else { S.sym = list[0].sym; sel.value = S.sym; }
    $$('#sideSeg button').forEach(b => b.classList.toggle('active', b.dataset.side === S.side));
    $$('#typeSeg button').forEach(b => b.classList.toggle('active', b.dataset.type === S.type));
    $('#limitWrap').classList.toggle('hidden', S.type !== 'LIMIT');
    $('#riskWrap').classList.toggle('hidden', S.side !== 'BUY');
    renderOrderMode();
    if (!$('#limitPrice').value) $('#limitPrice').value = Math.round((KP.quote(S.sym) || {}).price || 0);

    renderQuickButtons();
    updateOrderDynamics();
    renderOpenOrders();
    renderRiskList();
  }

  /* 주문 화면 상단의 장 시간 안내 + 주문 버튼 문구 */
  function renderOrderMode() {
    const ms = marketState();
    const free = !!KP.state.settings.freeMode;
    const buy = S.side === 'BUY';
    const label = buy ? '매수' : '매도';
    const blockImmediate = S.type === 'MARKET' && !ms.open && !free;

    const box = $('#mktNotice');
    if (box) {
      box.classList.toggle('is-open', ms.open);
      box.classList.toggle('is-free', free && !ms.open);
      $('#mnTitle').textContent = `${ms.open ? '장중' : '장마감'} (${ms.caption})`;
      $('#mnBody').innerHTML = ms.open
        ? '지금은 정규장 시간입니다. <b>시장가 주문은 현재가로 바로 체결</b>됩니다.'
        : free
          ? '야간·주말 자유 연습 모드가 켜져 있어 장 시간과 상관없이 <b>즉시 체결</b>됩니다. (실제 장과 다름)'
          : `지금은 ${esc(ms.reason)}입니다. 시장가로 주문하면 <b>${ms.next ? ms.next.label : '다음 장 시작'}에 체결되는 예약 주문</b>으로 미체결 목록에 접수됩니다.`;
      $('#freeModeToggle').checked = free;
    }

    const btn = $('#btnOrder');
    btn.textContent = blockImmediate
      ? `예약 ${label} 주문 접수 (다음 장 시작 체결)`
      : (S.type === 'LIMIT' ? `지정가 ${label} 주문` : `${label} 주문`);
    btn.className = 'btn big ' + (buy ? 'primary' : 'danger') + (blockImmediate ? ' reserved' : '');
  }

  function renderQuickButtons() {
    const q = KP.quote(S.sym);
    const price = q ? q.price : 0;
    const cash = KP.state.account.cash;
    const p = KP.position(S.sym);
    const maxBuy = price ? Math.floor(cash / (price * (1 + KP.FEE.commission))) : 0;
    const maxSell = p ? p.qty : 0;
    const max = S.side === 'BUY' ? maxBuy : maxSell;
    $('#qtyQuick').innerHTML = [1, 5, 10, 50].map(n => `<button data-qty="${n}">+${n}</button>`).join('') +
      `<button data-qty="max" title="현금으로 살 수 있는 최대 ${F.num(max)}주">최대</button>`;
    $('#qtyHint').textContent = S.side === 'BUY' ? `최대 ${F.num(maxBuy)}주 (현금 ${F.num(Math.round(cash))}원)` : (p ? `보유 ${F.num(p.qty)}주` : '보유 없음');
    const lq = (pct) => F.num(Math.round(price * (1 + pct / 100)));
    const qb = (attr, pct, label) => `<button ${attr}="${pct}" title="${label || ''} ${lq(pct)}">${label || (pct > 0 ? '+' : '') + pct + '%'}</button>`;
    $('#limitQuick').innerHTML = [-2, -1, 1, 2].map(pct => qb('data-limit', pct)).join('');
    $('#slQuick').innerHTML = [-3, -5, -7, -10].map(pct => qb('data-sl', pct)).join('');
    $('#tpQuick').innerHTML = [5, 10, 20, 30].map(pct => qb('data-tp', pct)).join('');
  }

  function updateOrderDynamics() {
    const q = KP.quote(S.sym);
    if (!q) return;
    const price = orderPrice();
    const qty = qtyValue();
    $('#orderQuote').innerHTML = `<span>${esc(q.name)} 현재가 ${q.live ? '(실시간 지연)' : '(기준 종가)'}</span>
      <b class="${F.cls(q.changePct)}">${F.price(q.price, S.sym)}</b>
      <button type="button" class="btn tiny ghost" data-intro="${S.sym}">🏢 소개</button>`;

    const amount = price * qty;
    const fee = KP.feeOf(amount, S.side);
    const p = KP.position(S.sym);
    let rows = [
      `<div class="r"><span>주문가 × 수량</span><span>${F.price(price, S.sym)} × ${F.num(qty)} = ${F.num(Math.round(amount))}</span></div>`,
      `<div class="r"><span>수수료(0.015%)</span><span>${F.num(Math.round(fee.commission))}</span></div>`,
    ];
    if (S.side === 'BUY') {
      rows.push(`<div class="r total"><span>필요 금액</span><span>${F.num(Math.round(amount + fee.commission))}원</span></div>`);
      if (S.type === 'LIMIT') rows.push(`<div class="r"><span>체결 조건</span><span>${F.price(price, S.sym)} 이하로 내려오면</span></div>`);
    } else {
      rows.push(`<div class="r"><span>거래세(0.15%)</span><span>${F.num(Math.round(fee.tax))}</span></div>`);
      rows.push(`<div class="r total"><span>받는 금액</span><span>${F.num(Math.round(amount - fee.commission - fee.tax))}원</span></div>`);
      if (p) {
        const est = (price - p.avg) * qty - fee.commission - fee.tax;
        const estPct = p.avg ? (price / p.avg - 1) * 100 : 0;
        rows.push(`<div class="r"><span>예상 손익</span><span class="${F.cls(est)}">${F.signed(Math.round(est))}원 (${F.pct(estPct)})</span></div>`);
      }
    }
    $('#orderCalc').innerHTML = rows.join('');

    const sl = Number($('#slPrice').value) || 0;
    const tp = Number($('#tpPrice').value) || 0;
    const notes = [];
    if (S.side === 'BUY' && !sl) notes.push('손절가가 비어 있습니다. 초보일수록 매수 전에 손절가를 먼저 정하는 게 안전해요.');
    if (S.side === 'BUY' && sl && price && sl >= price) notes.push('손절가가 현재가보다 높습니다. 보통은 현재가보다 낮게 잡습니다.');
    if (S.side === 'BUY' && sl && price) notes.push(`-${((1 - sl / price) * 100).toFixed(1)}% 에서 자동 정리됩니다 (약 ${F.signed(Math.round((sl - price) * qty))}원 손실).`);
    if (S.side === 'BUY' && tp && price) notes.push(`+${((tp / price - 1) * 100).toFixed(1)}% 에서 자동 익절됩니다.`);
    if (S.side === 'SELL' && p && p.sl === null) notes.push('손절가 없이 산 종목입니다. 원칙 준수율에 위반으로 기록돼요.');
    $('#riskNote').textContent = notes.join(' ');
    renderQuickButtons();
  }

  /* ───────────── 미체결 · 리스크 목록 ───────────── */
  function renderOpenOrders() {
    const open = KP.state.orders.filter(o => o.status === 'OPEN');
    $('#openOrderCount').textContent = open.length ? `${open.length}건` : '';
    $('#openOrders').innerHTML = open.map(o => {
      const reserved = o.type === 'MARKET' || o.reserved;
      const when = reserved && o.fillAt ? new Date(o.fillAt) : null;
      const whenLabel = when
        ? new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(when)
        : '';
      return `
      <li><div class="row-between"><b>${esc(o.name)} ${o.side === 'BUY' ? '매수' : '매도'} ${F.num(o.qty)}주</b>
        <span class="${o.side === 'BUY' ? 'up' : 'down'}">${F.price(reserved ? (o.refPrice || o.limit) : o.limit, o.symbol)}</span></div>
        <div class="row-sub"><span>${reserved ? `예약 시장가${whenLabel ? ' · ' + esc(whenLabel) + ' 장 시작 대기' : ''}` : '지정가'} · ${F.ago(o.createdAt)}</span>
          <span class="${reserved ? 'warn' : ''}">${reserved ? '예약 (미체결)' : '미체결'}</span></div>
        <div class="mini-actions"><button class="btn tiny ghost" data-action="cancel-order" data-id="${o.id}">주문 취소</button></div></li>`;
    }).join('')
      || '<li class="empty">미체결·예약 주문이 없습니다.</li>';
  }

  function renderRiskList() {
    const pos = KP.state.positions.map(KP.positionView);
    $('#riskList').innerHTML = pos.map(p => `
      <li><div class="row-between"><b>${esc(p.name)}</b>
        <span class="${F.cls(p.pnlPct)}">${F.pct(p.pnlPct)}</span></div>
        <div class="row-sub"><span>평단 ${F.price(p.avg, p.symbol)}</span><span>${F.num(p.qty)}주</span></div>
        <div class="risk-edit" data-sym="${p.symbol}">
          <div class="field"><span>손절가</span><input type="number" inputmode="numeric" class="r-sl" value="${p.sl ? Math.round(p.sl) : ''}" placeholder="미설정"></div>
          <div class="field"><span>익절가</span><input type="number" inputmode="numeric" class="r-tp" value="${p.tp ? Math.round(p.tp) : ''}" placeholder="미설정"></div>
          <div class="mini-actions">
            <button class="btn tiny" data-action="risk-save" data-sym="${p.symbol}">저장</button>
            <button class="btn tiny ghost" data-action="risk-auto5" data-sym="${p.symbol}">-5% 자동</button>
            <button class="btn tiny ghost" data-action="risk-auto7" data-sym="${p.symbol}">-7% 자동</button>
          </div>
        </div></li>`).join('') || '<li class="empty">보유 종목이 없습니다. 주문 탭에서 첫 매수를 해보세요.</li>';
  }

  /* ───────────── 기록 ───────────── */
  function renderRecord() {
    const st = KP.stats();
    const who = KP.activeAccount();
    $('#assetCard').innerHTML = `<div class="card-head"><h2>${who.emoji} ${esc(who.name)} 자산</h2>
        <span class="${F.cls(st.totalReturn)}">${F.pct(st.totalReturn)}</span></div>
      <div class="asset-grid">
        <div class="asset"><div class="l">총자산</div><div class="v">${F.num(Math.round(st.equity))}</div>
          <div class="s ${F.cls(st.equity - st.initial)}">${F.signed(Math.round(st.equity - st.initial))}원</div></div>
        <div class="asset"><div class="l">현금</div><div class="v">${F.num(Math.round(st.cash))}</div></div>
        <div class="asset"><div class="l">평가손익</div><div class="v ${F.cls(st.evalPnl)}">${F.signed(Math.round(st.evalPnl))}</div></div>
        <div class="asset"><div class="l">실현손익</div><div class="v ${F.cls(st.realized)}">${F.signed(Math.round(st.realized))}</div></div>
        <div class="asset"><div class="l">승률</div><div class="v">${st.winrate == null ? '—' : st.winrate.toFixed(0) + '%'}</div>
          <div class="s">${st.wins}/${st.sells} 매도</div></div>
        <div class="asset"><div class="l">시작 시드</div><div class="v">${F.num(st.initial)}</div></div>
      </div>
      <p class="fine">모든 숫자는 이 브라우저(localStorage)에만 저장됩니다. 실제 계좌와 무관합니다.</p>`;

    const pos = st.pos;
    $('#posCount').textContent = pos.length ? `${pos.length}종목` : '';
    $('#positionList').innerHTML = pos.map(p => `
      <li><div class="row-between"><b>${esc(p.name)}</b><span class="${F.cls(p.pnl)}">${F.signed(Math.round(p.pnl))} (${F.pct(p.pnlPct)})</span></div>
        <div class="row-sub"><span>${F.num(p.qty)}주 · 평단 ${F.price(p.avg, p.symbol)}</span><span>${F.price(p.price, p.symbol)}</span></div>
        <div class="row-sub"><span>손절 ${p.sl ? F.price(p.sl, p.symbol) : '미설정'}</span><span>익절 ${p.tp ? F.price(p.tp, p.symbol) : '미설정'}</span></div>
        <div class="mini-actions">
          <button class="btn tiny" data-action="sell-now" data-sym="${p.symbol}">매도</button>
          <button class="btn tiny ghost" data-action="chart-for" data-sym="${p.symbol}">차트</button>
        </div></li>`).join('') || '<li class="empty">보유 종목이 없습니다.</li>';

    const pct = st.compliancePct;
    $('#complianceCard').innerHTML = `<div class="card-head"><h2>원칙 준수율</h2>
        <button class="q" data-guide="compliance" type="button">?</button></div>
      <div class="compliance">
        <div class="ring" style="--pct:${pct == null ? 0 : Math.max(0, Math.min(100, pct))}"><b>${pct == null ? '—' : pct.toFixed(0) + '%'}</b></div>
        <div class="txt">
          ${pct == null
            ? '아직 평가할 매매가 없습니다. 매수할 때 손절가를 정하면 이 비율이 쌓입니다.'
            : `${st.evaluated}번의 매매 중 <b>${st.compliant}번</b> 원칙을 지켰어요. 수익률보다 이 숫자가 먼저 올라가야 실력이 붙습니다.`}
          <br><span class="muted">원칙: ① 매수 전 손절가 설정 ② -7% 넘기면 정리 ③ 손실 종목 물타기 금지</span>
        </div>
      </div>`;

    $('#tagStats').innerHTML = st.tags.map(t => {
      const w = t.winrate == null ? 0 : t.winrate;
      return `<div class="tagrow"><span>${esc(t.tag)}</span>
        <span class="bar"><i style="width:${t.count ? Math.max(6, Math.min(100, w || (t.count ? 18 : 0))) : 0}%"></i></span>
        <span class="num">${t.count}건${t.winrate == null ? '' : ` · ${t.winrate.toFixed(0)}%`}</span></div>`;
    }).join('') + `<p class="fine">막대는 해당 태그의 매도 승률입니다. 태그는 매매할 때 자동으로 붙고, 일지에도 붙일 수 있어요.</p>`;

    $('#tradeCount').textContent = KP.state.trades.length ? `최근 ${Math.min(20, KP.state.trades.length)}건` : '';
    $('#tradeList').innerHTML = KP.state.trades.slice(0, 20).map(t => `
      <li><div class="row-between">
          <b class="${t.side === 'BUY' ? 'up' : 'down'}">${t.side === 'BUY' ? '매수' : '매도'} ${esc(t.name)} ${F.num(t.qty)}주</b>
          <span>${F.price(t.price, t.symbol)}</span></div>
        <div class="row-sub"><span>${F.stamp(t.at)} · ${esc(t.reason || '')}</span>
          <span class="${t.pnl != null ? F.cls(t.pnl) : ''}">${t.pnl != null ? F.signed(Math.round(t.pnl)) + '원 (' + F.pct(t.pnlPct) + ')' : F.num(Math.round(t.amount)) + '원'}</span></div>
        ${(t.tags || []).length ? `<div class="row-sub"><span>${t.tags.map(x => `<span class="chip">${esc(x)}</span>`).join(' ')}</span></div>` : ''}
        ${(t.violations || []).length ? `<div class="row-sub"><span class="down">원칙 위반: ${t.violations.map(esc).join(', ')}</span></div>` : ''}
      </li>`).join('') || '<li class="empty">아직 체결 내역이 없습니다.</li>';

    const jsel = $('#jSymbol');
    if (jsel.options.length !== KP.stocks().length + 1) {
      jsel.innerHTML = `<option value="">종목 선택</option>` + KP.stocks().map(s => `<option value="${s.sym}">${esc(s.name)}</option>`).join('');
      jsel.value = KP.stocks().some(s => s.sym === S.sym) ? S.sym : '';
    }
    $('#jTags').innerHTML = KP.TAGS.map(t =>
      `<button data-jtag="${esc(t)}" class="${S.journalTags.includes(t) ? 'active' : ''}">${esc(t)}</button>`).join('');
    $$('#jTags button').forEach(b => {
      b.style.borderColor = S.journalTags.includes(b.dataset.jtag) ? 'var(--accent)' : '';
      b.style.color = S.journalTags.includes(b.dataset.jtag) ? 'var(--accent)' : '';
    });

    $('#journalList').innerHTML = KP.state.journal.slice(0, 20).map(j => `
      <li><div class="row-between"><span class="t">${esc(j.title || j.kind)}</span>
          <span class="muted">${F.date(j.at)}</span></div>
        ${j.memo ? `<div class="m">${esc(j.memo)}</div>` : ''}
        <div class="row-sub"><span>${esc(j.kind)}${j.symbol ? ' · ' + esc((KP.info(j.symbol) || {}).name || '') : ''}</span>
          <span>${(j.tags || []).map(x => `<span class="chip">${esc(x)}</span>`).join(' ')}</span></div>
        <div class="mini-actions"><button class="btn tiny ghost" data-action="del-journal" data-id="${j.id}">삭제</button></div>
      </li>`).join('') || '<li class="empty">일지가 없습니다. 오늘 매매를 한 줄로 남겨보세요.</li>';

    $('#alertList').innerHTML = KP.state.alerts.slice(0, 25).map(a => `
      <li><span class="lv ${esc(a.level)}">${a.level === 'buy' ? '매수' : a.level === 'sell' ? '매도' : a.level === 'risk' ? '설정' : '주문'}</span>
        <span style="flex:1">${esc(a.message)}</span><span class="muted">${F.ago(a.at)}</span></li>`).join('')
      || '<li class="empty">알림이 없습니다.</li>';

    $('#ma60Toggle').checked = !!KP.state.settings.showMA60;
    if ($('#freeModeToggle2')) $('#freeModeToggle2').checked = !!KP.state.settings.freeMode;
    const pinOn = KP.hasPin(who.id);
    $('#pinState').textContent = pinOn ? '걸려 있음' : '없음';
    $('#btnPin').textContent = pinOn ? 'PIN 바꾸기' : '잠금 설정';
  }

  /* ───────────── 학습 ───────────── */
  function renderLearn() {
    const reads = KP.guide(S.sym);
    $('#guideSym').textContent = (KP.info(S.sym) || {}).name || '';
    $('#termList').innerHTML = KP.GUIDE_TERMS.map(t => `
      <div class="term" data-term="${t.id}">
        <button type="button"><span><span class="lb">${esc(t.label)}</span>
          <span class="rd">${esc(t.title)}</span></span><span class="muted">▾</span></button>
        <div class="body">${esc(t.plain)}
          ${reads[t.id] ? `<span class="cur">지금 ${esc((KP.info(S.sym) || {}).name || '')}: ${esc(reads[t.id])}</span>` : ''}
        </div>
      </div>`).join('');

    const tsel = $('#tmSymbol');
    if (tsel.options.length !== KP.stocks().length) {
      tsel.innerHTML = KP.stocks().map(s => `<option value="${s.sym}">${esc(s.name)}</option>`).join('');
      tsel.value = S.sym;
    }
    $('#btnTmResume').classList.toggle('hidden', !KP.state.tm);
    renderSim();
  }

  function renderSim() {
    const loss = Number($('#simLoss').value);
    const add = Number($('#simAdd').value);
    $('#simLossLabel').textContent = loss + '%';
    $('#simAddLabel').textContent = add.toFixed(1) + '배';
    const r = KP.stopVsAverage(loss, add);
    $('#simOut').innerHTML = `
      <div class="sim-box"><h4>손실률별 본전까지 필요한 상승률</h4>
        ${r.table.map(t => `<div class="sim-line"><span>${t.loss}% 손실</span><b>+${t.need.toFixed(1)}% 필요</b></div>`).join('')}
      </div>
      <div class="sim-box"><h4>손절한다면 (${r.lossPct.toFixed(0)}% 확정)</h4>
        <div class="sim-line"><span>남는 금액</span><b>${r.now.toFixed(1)}%</b></div>
        <div class="sim-line"><span>본전까지 필요</span><b>+${r.needNoAdd.toFixed(1)}%</b></div>
      </div>
      <div class="sim-box"><h4>물타기 ${r.addRatio.toFixed(1)}배 한다면</h4>
        <div class="sim-line"><span>새 평단(처음 100 기준)</span><b>${r.avg.toFixed(1)}</b></div>
        <div class="sim-line"><span>추가 투입</span><b>${r.extraCash.toFixed(0)}</b></div>
        <div class="sim-line"><span>본전까지 필요</span><b>+${r.needAdd.toFixed(1)}%</b></div>
      </div>
      <div class="sim-box"><h4>더 빠지면?</h4>
        ${r.risk.map(x => `<div class="sim-line"><span>${x.drop.toFixed(0)}% 추가 하락</span>
          <b class="down">손절 ${x.noAdd.toFixed(0)}% · 물타기 ${x.withAdd.toFixed(0)}%</b></div>`).join('')}
      </div>
      <div class="verdict">${esc(r.verdict)}</div>`;
  }

  /* ───────────── 전체 렌더 ───────────── */
  function renderAll() {
    renderWho();
    renderIndexStrip();
    renderWatchlist();
    renderSummary();
    renderMarketNews();
    renderSearch();
    renderOrder();
    renderSymbolHead();
    renderPosCard();
    renderSymNews();
    drawChart();
    renderFamilyBoard();
    renderRecord();
    renderLearn();
    renderCompanyBook();
    renderMarketBar();
  }

  function renderPrices() {
    renderMarketBar();
    renderIndexStrip();
    renderWatchlist();
    renderSymbolHead();
    drawChart();
    updateOrderDynamics();
    renderPosCard();
    if (document.body.dataset.tab === 'record') {
      renderFamilyBoard();
      renderRecord();
    }
  }

  /* ───────────── 확인 모달 ───────────── */
  function closeModal() {
    $('#confirmModal').classList.add('hidden');
    if (S.confirmTimer) { clearInterval(S.confirmTimer); S.confirmTimer = null; }
    if (S.confirmResolve) { const r = S.confirmResolve; S.confirmResolve = null; r(false); }
  }

  function openConfirm({ title, rows, checks, okLabel, countdown = 0 }) {
    return new Promise(resolve => {
      S.confirmResolve = resolve;
      $('#confirmTitle').textContent = title;
      $('#confirmBody').innerHTML = `<div class="confirm-rows">${rows}</div>` +
        (checks ? `<div class="check-list">${checks.map((c, i) => `
          <label class="check-item"><input type="checkbox" data-check="${i}">
            <span class="ct"><b>${esc(c.title)}</b><small>${esc(c.desc)}</small></span></label>`).join('')}
          </div>` : '') +
        (countdown ? `<p class="timer-note" id="timerNote">${countdown}초 동안 한 번 더 생각해보세요…</p>` : '') +
        `<button type="button" class="skip-link hidden" id="skipBtn">체크 없이 바로 주문하기</button>`;
      const ok = $('#confirmOk');
      ok.textContent = okLabel;
      ok.disabled = true;
      $('#confirmModal').classList.remove('hidden');

      const boxes = $$('#confirmBody input[type=checkbox]');
      let timeUp = countdown <= 0;
      const sync = () => {
        const all = boxes.length === 0 || boxes.every(b => b.checked);
        ok.disabled = !(all && timeUp);
      };
      boxes.forEach(b => b.addEventListener('change', sync));
      if (countdown > 0) {
        let left = countdown;
        const note = $('#timerNote');
        S.confirmTimer = setInterval(() => {
          left--;
          if (left <= 0) {
            clearInterval(S.confirmTimer); S.confirmTimer = null;
            timeUp = true;
            note.textContent = '이제 주문 버튼을 누를 수 있습니다.';
            note.style.color = 'var(--accent)';
            $('#skipBtn').classList.remove('hidden');
          } else {
            note.textContent = `${left}초 동안 한 번 더 생각해보세요…`;
          }
          sync();
        }, 1000);
      }
      $('#skipBtn').onclick = () => {
        boxes.forEach(b => b.checked = true);
        timeUp = true;
        sync();
      };
      sync();
      ok.onclick = () => {
        $('#confirmModal').classList.add('hidden');
        if (S.confirmTimer) { clearInterval(S.confirmTimer); S.confirmTimer = null; }
        const r = S.confirmResolve; S.confirmResolve = null;
        if (r) r(true);
      };
    });
  }

  $('#confirmCancel').addEventListener('click', closeModal);
  $('#confirmModal').addEventListener('click', (e) => { if (e.target.id === 'confirmModal') closeModal(); });

  /* ───────────── 가족 계정 ───────────── */
  const COMPANIES = () => window.KOSPI_COMPANIES || {};
  const accById = id => KP.ACCOUNTS.find(a => a.id === id) || KP.activeAccount();
  const MEDALS = ['🥇', '🥈', '🥉', '4️⃣'];

  /* ───────────── 솜이쭈니 앱 랭킹 브리지 (postMessage) ─────────────
     계좌는 폰마다 따로 저장되므로, 부모 앱(솜이쭈니)이 폰들의 값을 모아 가족 랭킹을 맞춘다.
       자식 → 부모  coa:kospi:ready        첫 렌더 완료 (로딩 오버레이 끄기)
                    coa:kospi:rank:save    내 총자산·수익률 (평가금액이 바뀔 때)
                    coa:kospi:rank:request 가족 랭킹을 달라는 요청 (랭킹 탭·모달·새로고침)
       부모 → 자식  coa:kospi:rank:data    { ranks: { mom|dad|somi|jjuni: { totalAsset, returnRate, updatedAt } } }
     iframe이 아니면(단독 탭) 아무것도 보내지 않고 로컬 4계정 랭킹으로 그대로 동작한다. */
  const BRIDGE = {
    ext: {},        // 부모가 내려준 멤버별 자산 — 화면 표시용. 계좌 저장소는 건드리지 않고, 새로 고치면 초기화된다
    lastSave: '',   // 마지막으로 보낸 `총자산|수익률` (같은 값 반복 전송 방지)
  };

  const inFrame = () => !!(window.parent && window.parent !== window);

  function postToParent(msg) {
    if (!inFrame()) return false;
    try { window.parent.postMessage(msg, '*'); return true; } catch (e) { return false; }
  }

  function myRankData() {
    const st = KP.stats();
    const initial = st.initial || KP.SEED;
    return {
      totalAsset: Math.round(st.equity),
      returnRate: Number((initial ? (st.equity / initial - 1) * 100 : 0).toFixed(2)),
      updatedAt: Date.now(),
    };
  }

  /* 내 평가금액이 바뀌었을 때만 부모에 저장을 알린다 */
  function sendRankSave(force) {
    if (!inFrame()) return;
    const data = myRankData();
    const sig = data.totalAsset + '|' + data.returnRate;
    if (!force && sig === BRIDGE.lastSave) return;
    BRIDGE.lastSave = sig;
    postToParent({ type: 'coa:kospi:rank:save', member: KP.activeAccount().id, data });
  }

  function requestRankData() { postToParent({ type: 'coa:kospi:rank:request' }); }

  /* 부모가 내려준 랭킹 반영 — 값이 없는 멤버는 로컬 저장값(기본 1,000만 원)을 그대로 둔다
     (메모리에만 두어, 단독 탭으로 열거나 새로 고치면 평소처럼 로컬 4계정 랭킹으로 돌아간다) */
  function applyExternalRanks(ranks) {
    if (!ranks || typeof ranks !== 'object') return;
    let got = false;
    KP.ACCOUNTS.forEach(a => {
      const r = ranks[a.id];
      if (!r || typeof r !== 'object') return;
      const total = Number(r.totalAsset);
      if (!isFinite(total) || total <= 0) return;
      const rate = Number(r.returnRate);
      BRIDGE.ext[a.id] = {
        totalAsset: Math.round(total),
        returnRate: isFinite(rate) ? Number(rate.toFixed(2)) : null,
        updatedAt: Number(r.updatedAt) || Date.now(),
      };
      got = true;
    });
    if (!got) return;
    renderFamilyBoard();
    if ($('#lockScreen') && !$('#lockScreen').classList.contains('hidden')) showLockScreen();
  }

  /* 랭킹 표: 로컬 저장값 위에 부모가 준 값을 덮어쓰고 순위를 다시 매긴다 */
  function familyRows() {
    const rows = KP.familySummary();
    let used = false;
    rows.forEach(r => {
      const x = BRIDGE.ext[r.id];
      if (!x) return;
      r.equity = x.totalAsset;
      r.profit = r.equity - (r.initial || KP.SEED);
      r.returnPct = x.returnRate != null ? x.returnRate : (r.initial ? (r.equity / r.initial - 1) * 100 : 0);
      r.shared = true;
      r.sharedAt = x.updatedAt;
      used = true;
    });
    if (used) {
      rows.sort((a, b) => (b.equity - a.equity) || (b.returnPct - a.returnPct));
      rows.forEach((r, i) => { r.rank = i + 1; });
    }
    return rows;
  }

  function openRankModal() {
    renderFamilyBoard();
    $('#rankModal').classList.remove('hidden');
    requestRankData();
  }

  window.addEventListener('message', (e) => {
    const d = e.data;
    if (!d || d.type !== 'coa:kospi:rank:data' || !d.ranks) return;
    applyExternalRanks(d.ranks);
  });

  function renderWho() {
    const a = KP.activeAccount();
    $('#whoEmoji').textContent = a.emoji;
    $('#whoName').textContent = a.name;
    $('#whoSub').textContent = KP.hasPin(a.id) ? 'PIN 잠금' : '계정';
    $('#whoLock').classList.toggle('hidden', !KP.hasPin(a.id));
  }

  function afterSwitch() {
    const first = KP.state.positions[0];
    if (first && KP.info(first.symbol)) S.sym = first.symbol;
    S.side = 'BUY';
    S.type = 'MARKET';
    if ($('#qty')) $('#qty').value = 1;
    if ($('#slPrice')) $('#slPrice').value = '';
    if ($('#tpPrice')) $('#tpPrice').value = '';
    $('#chartReadout').classList.add('hidden');
    const lsRo = $('#lsReadout'); if (lsRo) lsRo.classList.add('hidden');
    renderWho();
    renderAll();
    sendRankSave(true);   // 계정이 바뀌면 이 폰의 '나'가 바뀐 것이니 부모에 바로 알린다
  }

  function acctCardsHTML() {
    const rows = familyRows();
    const activeId = KP.activeAccount().id;
    return `<div class="acct-grid">` + KP.ACCOUNTS.map(a => {
      const r = rows.find(x => x.id === a.id) || { equity: KP.SEED, returnPct: 0 };
      const on = a.id === activeId;
      return `<button type="button" class="acct-card ${on ? 'on' : ''}" data-acct="${a.id}">
        <span class="ae">${a.emoji}</span>
        <span class="an"><b>${esc(a.name)}</b><small>${on ? '사용 중' : (KP.hasPin(a.id) ? '🔒 PIN 잠금' : 'PIN 없음')}</small></span>
        <span class="av"><b>${F.num(Math.round(r.equity))}</b><small class="${F.cls(r.returnPct)}">${F.pct(r.returnPct)}</small></span>
      </button>`;
    }).join('') + `</div>`;
  }

  function keypadHTML() {
    const A = S.acct || { pin: '', err: '' };
    const dots = [0, 1, 2, 3].map(i => `<i class="${A.pin.length > i ? 'on' : ''}"></i>`).join('');
    return `<div class="pin-box">
      <div class="pin-dots">${dots}</div>
      <div class="pin-keys">
        ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-pin="${n}">${n}</button>`).join('')}
        <button type="button" data-pin="del" class="pk-fn" aria-label="지우기">⌫</button>
        <button type="button" data-pin="0">0</button>
        <button type="button" data-pin="cancel" class="pk-fn">취소</button>
      </div>
      ${A.err ? `<p class="pin-err">${esc(A.err)}</p>` : ''}
    </div>`;
  }

  function openAccountModal(opts) {
    S.acct = Object.assign({ mode: 'pick', target: null, pin: '', first: null, stage: 1, err: '' }, opts || {});
    renderAccountModal();
    $('#accountModal').classList.remove('hidden');
  }

  function closeAccountModal() {
    $('#accountModal').classList.add('hidden');
    S.acct = null;
  }

  function renderAccountModal() {
    const A = S.acct;
    if (!A) return;
    const body = $('#acctBody');
    const note = $('#acctNote');
    const a = KP.activeAccount();
    note.classList.remove('hidden');

    if (A.mode === 'pick') {
      $('#acctTitle').textContent = '누구세요?';
      note.textContent = '가족마다 계좌가 따로 있어요. 내 계정을 고르면 내 잔고만 바뀝니다.';
      body.innerHTML = acctCardsHTML() + `
        <div class="acct-tools">
          <button type="button" class="btn tiny" data-acct-act="pin">${KP.hasPin(a.id) ? '🔑 내 PIN 바꾸기' : '🔒 내 계정에 PIN 걸기'}</button>
          ${KP.hasPin(a.id) ? `<button type="button" class="btn tiny ghost" data-acct-act="unpin">PIN 풀기</button>` : ''}
          ${KP.hasPin(a.id) ? `<button type="button" class="btn tiny ghost" data-acct-act="locknow">지금 잠그기</button>` : ''}
          <button type="button" class="btn tiny ghost" data-acct-act="rank">🏆 가족 랭킹</button>
        </div>
        <p class="fine">PIN을 건 계정은 PIN을 넣어야 들어갈 수 있어요. PIN이 없어도 다른 계정 자산은 바뀌지 않습니다.</p>`;
      return;
    }

    const target = A.target ? accById(A.target) : a;
    if (A.mode === 'pin' || A.mode === 'lock') {
      $('#acctTitle').textContent = `${target.emoji} ${target.name} 계정`;
      note.textContent = A.mode === 'lock'
        ? 'PIN 4자리를 넣으면 들어갈 수 있어요.'
        : `${target.name} 계정은 PIN이 걸려 있어요. PIN을 넣어 주세요.`;
      body.innerHTML = keypadHTML();
      return;
    }
    if (A.mode === 'set') {
      $('#acctTitle').textContent = `${a.emoji} ${a.name} PIN 만들기`;
      note.textContent = A.stage === 1 ? '새로 쓸 숫자 4자리를 눌러 주세요.' : '확인을 위해 같은 숫자를 한 번 더 눌러 주세요.';
      body.innerHTML = keypadHTML();
      return;
    }
    if (A.mode === 'clear' || A.mode === 'verify') {
      $('#acctTitle').textContent = A.mode === 'clear' ? 'PIN 풀기' : 'PIN 바꾸기';
      note.textContent = `${a.name} 계정의 지금 쓰는 PIN 4자리를 넣어 주세요.`;
      body.innerHTML = keypadHTML();
      return;
    }
  }

  function pinPress(k) {
    const A = S.acct;
    if (!A) return;
    if (k === 'cancel') {
      if (A.mode === 'set' || A.mode === 'clear') { A.mode = 'pick'; A.pin = ''; A.first = null; A.stage = 1; A.err = ''; renderAccountModal(); }
      else closeAccountModal();
      return;
    }
    if (k === 'del') { A.pin = A.pin.slice(0, -1); A.err = ''; renderAccountModal(); return; }
    if (!/^[0-9]$/.test(k) || A.pin.length >= 4) return;
    A.pin += k;
    A.err = '';
    renderAccountModal();
    if (A.pin.length === 4) setTimeout(finishPin, 110);
  }

  function finishPin() {
    const A = S.acct;
    if (!A) return;
    const pin = A.pin;
    const a = KP.activeAccount();

    if (A.mode === 'pin' || A.mode === 'lock') {
      const id = A.target || a.id;
      if (!KP.checkPin(id, pin)) {
        A.pin = ''; A.err = 'PIN이 맞지 않아요. 다시 눌러 주세요.'; renderAccountModal(); return;
      }
      const res = KP.setAccount(id);
      if (!res.ok) { A.pin = ''; A.err = res.msg; renderAccountModal(); return; }
      A.pin = ''; A.err = '';
      $('#lockScreen').classList.add('hidden');
      afterSwitch();
      closeAccountModal();
      const acc = accById(id);
      toast(`${acc.emoji} ${acc.name} 계정`, `${acc.name} 계정 잔고로 시작합니다.`);
      return;
    }

    if (A.mode === 'clear' || A.mode === 'verify') {
      if (!KP.checkPin(a.id, pin)) {
        A.pin = ''; A.err = 'PIN이 맞지 않아요. 다시 눌러 주세요.'; renderAccountModal(); return;
      }
      A.pin = ''; A.first = null; A.stage = 1;
      if (A.mode === 'verify') { A.mode = 'set'; A.err = ''; renderAccountModal(); return; }
      const r = KP.clearPin(a.id, pin);
      if (!r.ok) { A.err = r.msg; renderAccountModal(); return; }
      A.mode = 'pick'; A.err = '';
      renderWho(); renderRecord(); renderAccountModal();
      toast('PIN 해제', `${a.name} 계정 잠금을 풀었습니다.`);
      return;
    }

    if (A.mode === 'set') {
      if (A.stage === 1) { A.first = pin; A.pin = ''; A.stage = 2; renderAccountModal(); return; }
      if (A.first !== pin) {
        A.pin = ''; A.first = null; A.stage = 1; A.err = '두 번 입력한 PIN이 달라요. 처음부터 다시 해 주세요.'; renderAccountModal(); return;
      }
      const r = KP.setPin(a.id, pin);
      A.pin = ''; A.err = ''; A.first = null; A.stage = 1;
      if (!r.ok) { A.err = r.msg; renderAccountModal(); return; }
      renderWho(); renderRecord();
      closeAccountModal();
      toast('PIN 설정 완료', `${a.name} 계정에 잠금을 걸었습니다. 다음부터 PIN을 넣어야 들어와요.`);
      return;
    }
  }

  function chooseAccount(id) {
    const a = accById(id);
    if (KP.activeAccount().id === id) {
      toast('이미 사용 중', `${a.name} 계정으로 보고 있어요.`);
      return;
    }
    if (KP.hasPin(id)) {
      S.acct = { mode: 'pin', target: id, pin: '', first: null, stage: 1, err: '' };
      renderAccountModal();
      return;
    }
    const r = KP.setAccount(id);
    if (!r.ok) { toast('계정을 바꿀 수 없어요', r.msg, 'err'); return; }
    afterSwitch();
    closeAccountModal();
    toast(`${a.emoji} ${a.name} 계정`, '이제 이 계정 잔고로 매매합니다.');
  }

  function showLockScreen() {
    const rows = familyRows();
    $('#lockAccounts').innerHTML = KP.ACCOUNTS.map(a => {
      const r = rows.find(x => x.id === a.id);
      return `<button type="button" class="lock-acc" data-lock-acct="${a.id}">
        <span class="ae">${a.emoji}</span>
        <b>${esc(a.name)}</b>
        <small>${KP.hasPin(a.id) ? '🔒 PIN 필요' : (r ? F.num(Math.round(r.equity)) + '원' : '바로 들어가기')}</small>
      </button>`;
    }).join('');
    const a = KP.activeAccount();
    $('#lockSub').textContent = KP.hasPin(a.id)
      ? `${a.name} 계정에 잠금이 걸려 있어요. PIN을 넣거나 다른 가족 계정을 골라 주세요.`
      : '계정을 골라 주세요.';
    $('#lockScreen').classList.remove('hidden');
  }

  /* ───────────── 가족 랭킹 (읽기 전용) ───────────── */
  function rankHTML() {
    const rows = familyRows();
    const meId = KP.activeAccount().id;
    const me = rows.find(x => x.id === meId);
    const shared = rows.filter(r => r.shared).length;
    return `<div class="rank-list">` + rows.map((r, i) => `
      <div class="rank-row ${r.id === meId ? 'me' : ''}">
        <span class="rk">${MEDALS[i] || (i + 1)}</span>
        <span class="rn"><b>${r.emoji} ${esc(r.name)}${r.id === meId ? ' <span class="badge sm">내 계정</span>' : ''}</b>
          <small>원칙 준수 ${r.compliancePct == null ? '—' : r.compliancePct.toFixed(0) + '%'} · 거래 ${r.trades}회${r.hasPin ? ' · 🔒' : ''}${r.shared ? ' · 📱 공유' : ''}</small></span>
        <span class="rv"><b>${F.num(Math.round(r.equity))}</b>
          <small class="${F.cls(r.returnPct)}">${F.pct(r.returnPct)} · ${F.signed(Math.round(r.profit))}원</small></span>
      </div>`).join('') + `</div>
      <p class="rank-note">지금 내 순위는 <b>${me ? me.rank : '-'}위</b> · 1,000만 원 시작 기준${shared ? ` · 📱 가족 폰 공유 자산 ${shared}명 반영` : ''}</p>`;
  }

  function renderFamilyBoard() {
    const el = $('#familyBoard');
    if (el) el.innerHTML = rankHTML();
    const rbody = $('#rankBody');
    if (rbody) rbody.innerHTML = rankHTML();
  }

  /* ───────────── 기업 소개 ───────────── */
  function openCompany(sym) {
    const s = KP.info(sym);
    const c = COMPANIES()[sym];
    if (!s || !c) { toast('기업 소개가 없어요', '이 종목은 아직 소개 카드가 없습니다.', 'warn'); return; }
    const q = KP.quote(sym);
    S.companySym = sym;
    $('#coBody').innerHTML = `
      <div class="co-head">
        <span class="co-emoji" aria-hidden="true">${c.emoji || '🏢'}</span>
        <div class="co-head-t">
          <h3>${esc(s.name)} <span class="code">${esc(s.code)}</span></h3>
          <p>${esc(c.tagline || '')}</p>
          ${q ? `<div class="co-price">${F.price(q.price, sym)} <span class="${F.cls(q.changePct)}">${F.pct(q.changePct)}</span> <small>${q.live ? '실시간(지연)' : '기준 종가'}</small></div>` : ''}
        </div>
      </div>
      <section class="co-sec">
        <h4><span>①</span> 어떤 회사인가요?</h4>
        <p class="co-p">${esc(c.what)}</p>
        <div class="co-life">${(c.life || []).map(x => `<span>${esc(x)}</span>`).join('')}</div>
      </section>
      <section class="co-sec">
        <h4><span>②</span> 앞으로 어떤 점이 기대되나요?</h4>
        <p class="co-p">${esc(c.future)}</p>
        <div class="co-risk"><b>⚠ 조심할 점</b><p>${esc(c.risk)}</p></div>
      </section>
      <section class="co-sec">
        <h4><span>③</span> 같이 알아두면 좋은 주식 개념</h4>
        <div class="co-concept">
          <b>${esc(c.concept.term)}</b>
          <p>${esc(c.concept.body)}</p>
          <div class="co-eg">예를 들어 · ${esc(c.concept.example)}</div>
        </div>
      </section>
      <p class="fine">공부를 도우려고 쓴 설명입니다. 사라고 권하는 글이 아니고, 가격은 연습용 기준 종가예요.</p>`;
    $('#coChartBtn').dataset.sym = sym;
    $('#coModal').classList.remove('hidden');
  }

  function renderCompanyBook() {
    const book = $('#coBook');
    if (book) {
      book.innerHTML = KP.stocks().map(s => {
        const c = COMPANIES()[s.sym] || {};
        return `<button type="button" class="co-book-item" data-intro="${s.sym}">
          <span class="cb-e" aria-hidden="true">${c.emoji || '🏢'}</span>
          <span class="cb-t"><b>${esc(s.name)}</b><small>${esc(c.tagline || s.code)}</small></span>
        </button>`;
      }).join('');
    }
    const cl = $('#conceptList');
    if (cl) {
      cl.innerHTML = (window.KOSPI_CONCEPTS || []).map(t => `
        <div class="term">
          <button type="button"><span><span class="lb">${t.emoji} ${esc(t.term)}</span></span><span class="muted">▾</span></button>
          <div class="body">${esc(t.body)}<span class="cur">예: ${esc(t.example)}</span></div>
        </div>`).join('');
    }
  }

  /* ───────────── 종목 검색 ───────────── */
  const SEARCH_HINTS = ['반도체', '배터리', '자동차', '플랫폼', '바이오', '은행', '배당'];

  function searchRows() {
    return KP.stocks().map(s => {
      const c = COMPANIES()[s.sym] || {};
      const concept = c.concept ? c.concept.term + ' ' + c.concept.body : '';
      const hay = [s.name, s.code, c.tagline || '', c.what || '', c.future || '', (c.keywords || []).join(' '), concept].join(' ').toLowerCase();
      return { sym: s.sym, name: s.name, code: s.code, hay, c };
    });
  }

  function renderSearch() {
    const input = $('#symSearch');
    if (!input) return;
    const q = (input.value || '').trim().toLowerCase();
    $('#btnSearchClear').classList.toggle('hidden', !q);
    const ul = $('#searchResults');
    if (!q) {
      ul.classList.add('hidden');
      ul.innerHTML = '';
      $('#searchHints').classList.remove('hidden');
      return;
    }
    $('#searchHints').classList.add('hidden');
    const rows = searchRows().filter(r => r.hay.includes(q));
    ul.classList.remove('hidden');
    ul.innerHTML = rows.length ? rows.map(r => {
      const qt = KP.quote(r.sym);
      return `<li><button type="button" class="si-main" data-intro="${r.sym}">
          <b>${esc(r.name)}</b><small>${esc(r.c.tagline || r.code)}</small></button>
        <span class="si-side"><b>${qt ? F.price(qt.price, r.sym) : '—'}</b>
          <small class="${qt ? F.cls(qt.changePct) : ''}">${qt ? F.pct(qt.changePct) : ''}</small></span></li>`;
    }).join('') : '<li class="empty">맞는 종목이 없어요. "반도체", "배터리", "은행"처럼 넣어 보세요.</li>';
  }

  /* ───────────── 주문 실행 ───────────── */
  async function submitOrder() {
    const q = KP.quote(S.sym);
    if (!q) return;
    const qty = qtyValue();
    if (!qty) { toast('수량 확인', '1주 이상 입력해 주세요.', 'err'); return; }
    const price = S.type === 'LIMIT' ? Number($('#limitPrice').value) || 0 : q.price;
    if (S.type === 'LIMIT' && !price) { toast('지정가 확인', '지정가를 입력해 주세요.', 'err'); return; }
    const sl = S.side === 'BUY' ? (Number($('#slPrice').value) || 0) : 0;
    const tp = S.side === 'BUY' ? (Number($('#tpPrice').value) || 0) : 0;
    const amount = price * qty;
    const fee = KP.feeOf(amount, S.side);
    const p = KP.position(S.sym);
    const ms = marketState();
    const free = !!KP.state.settings.freeMode;
    const reserved = S.type === 'MARKET' && !ms.open && !free;
    const staleLive = ms.open && !q.live;   // 장중인데 실시간 시세가 아직/계속 없을 때

    const rows = `
      <div class="r"><span>종목</span><span>${esc(q.name)} (${esc(q.code)})</span></div>
      <div class="r"><span>구분</span><span>${S.side === 'BUY' ? '매수' : '매도'} · ${S.type === 'LIMIT' ? '지정가' : (reserved ? '시장가 → 예약' : '시장가')}</span></div>
      <div class="r"><span>가격 × 수량</span><span>${F.price(price, S.sym)} × ${F.num(qty)}</span></div>
      <div class="r"><span>수수료</span><span>${F.num(Math.round(fee.commission + fee.tax))}원</span></div>
      <div class="r"><span>${S.side === 'BUY' ? '필요 금액' : '받는 금액'}</span><span>${F.num(Math.round(S.side === 'BUY' ? amount + fee.commission : amount - fee.commission - fee.tax))}원</span></div>
      <div class="r"><span>손절 / 익절</span><span>${sl ? F.price(sl, S.sym) : '미설정'} / ${tp ? F.price(tp, S.sym) : '미설정'}</span></div>
      ${staleLive ? `<div class="r"><span>주의</span><span class="warn">실시간 시세를 아직 받지 못했습니다. ${esc(q.baseDate)} 기준 종가 ${F.price(q.price, S.sym)}로 주문됩니다.</span></div>` : ''}
      ${reserved ? `<div class="r"><span>체결</span><span class="warn">장마감 → 예약 주문 (${ms.next ? ms.next.label : '다음 장'} 시작 시 체결 대기)</span></div>` : ''}
      ${p ? `<div class="r"><span>현재 보유</span><span>${F.num(p.qty)}주 · 평단 ${F.price(p.avg, S.sym)}</span></div>` : ''}`;

    if (S.side === 'BUY') {
      const checks = [
        { title: '최근 뉴스·차트를 확인했다', desc: '왜 오르는지 모른 채 사면 위험해요. 이 종목 뉴스와 RSI를 봤나요?' },
        { title: '손절가를 정했다', desc: sl ? `손절 ${F.price(sl, S.sym)} — 도달하면 자동 정리됩니다.` : '손절가가 비어 있습니다. -5%/-7% 버튼으로 먼저 정해보세요.' },
        { title: '비중이 적당하다', desc: `전체 ${F.num(Math.round(KP.totalEquity()))}원 중 ${(amount / KP.totalEquity() * 100).toFixed(1)}% 를 이 종목에 넣습니다.` },
      ];
      if (staleLive) checks.push({ title: '기준 종가로 주문되는 것을 확인했다', desc: '실시간 시세가 도착하면 다시 주문하는 편이 실제 시장 가격에 가깝습니다.' });
      let ok = await openConfirm({
        title: '매수 전 3초 원칙 체크',
        rows, checks, okLabel: reserved ? '예약 매수 접수' : '매수 주문', countdown: 3,
      });
      if (!ok) return;
      if (!sl) {
        // 손절가 없이 통과하려 하면 한 번 더 확인
        const again = await openConfirm({
          title: '손절가 없이 매수합니다',
          rows: `<div class="r"><span>안내</span><span>초보일수록 손절가를 먼저 정하는 게 안전해요.</span></div>`,
          checks: [{ title: '그래도 손절가 없이 살게요', desc: '원칙 준수율에 위반으로 기록됩니다.' }],
          okLabel: '그대로 매수',
        });
        if (!again) return;
      }
    } else {
      const ok = await openConfirm({
        title: '매도 확인',
        rows, checks: null, okLabel: reserved ? '예약 매도 접수' : '매도 주문',
      });
      if (!ok) return;
    }

    let r;
    if (S.type === 'LIMIT') {
      r = KP.placeLimit(S.sym, S.side, qty, price, { sl, tp, tags: [] });
    } else {
      r = KP.placeMarket(S.sym, S.side, qty, { sl: sl || null, tp: tp || null, tags: [] });
    }
    if (!r.ok) { toast('주문 실패', r.msg, 'err'); return; }
    if (r.reserved) {
      toast('예약 주문 접수', `${q.name} ${F.num(qty)}주 · ${ms.next ? ms.next.label : '다음 장'} 시작 시 체결 대기 (미체결 목록)`, 'warn');
    } else if (S.type === 'LIMIT') {
      toast('지정가 접수', `${q.name} ${F.num(qty)}주 ${F.price(price, S.sym)} 접수` + (ms.open || free ? '' : ' · 다음 장 시작 후 체결 여부 확인'));
    } else {
      toast('체결 완료', `${q.name} ${F.num(qty)}주 ${S.side === 'BUY' ? '매수' : '매도'} · ${F.price(price, S.sym)}`);
    }
    $('#qty').value = 1;
    $('#slPrice').value = '';
    $('#tpPrice').value = '';
    renderAll();
    sendRankSave(true);   // 체결로 내 평가금액이 바뀌었으니 부모에 바로 알린다
  }

  /* ───────────── 실시간 시세 시도 ───────────── */
  function ymd(offsetDays = 0) {
    const d = new Date(Date.now() + offsetDays * 86400000);
    const p = n => String(n).padStart(2, '0');
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate());
  }

  function parseNaverRows(text) {
    const rows = [];
    const re = /\["(\d{8})"\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?/g;
    let m;
    while ((m = re.exec(text))) {
      const d = m[1];
      rows.push({
        date: `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`,
        o: +m[2], h: +m[3], l: +m[4], c: +m[5], v: +(m[6] || 0),
      });
    }
    return rows;
  }

  async function fetchWithTimeout(url, ms) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    try {
      const res = await fetch(url, { signal: ctl.signal, cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.text();
    } finally { clearTimeout(t); }
  }

  /* ───────────── 실시간 시세 (장중 자동 갱신) ─────────────
     - KRX 장중(평일 09:00~15:30)에는 페이지를 열자마자 시세를 받아오고, 탭이 보이는 동안 45초마다 다시 받는다.
       (탭이 가려져 있으면 호출하지 않고, 다시 보이면 바로 한 번 받아온다)
     - 네이버 금융 실시간 조회 API를 r.jina.ai 읽기 프록시로 한 번에 여러 종목씩 받는다.
       종목 11개 1회 + 지수 2개 1회 (+ 환율은 5분에 한 번) → 분당 3~4회 수준으로 호출을 아낀다.
     - 실패해도 오류로 멈추지 않는다: 직전에 받은 시세 → 내장 종가(js/data.js) 순으로 폴백하고 다음 주기에 재시도.
  */
  const num = (v) => {
    if (v == null) return null;
    const t = String(v).replace(/,/g, '').trim();
    const m = t.match(/-?\d+(?:\.\d+)?/);
    if (!m) return null;
    let n = Number(m[0]);
    if (!isFinite(n)) return null;
    if (/억/.test(t)) n *= 1e8;
    else if (/만/.test(t)) n *= 1e4;
    else if (/천/.test(t)) n *= 1e3;
    return n;
  };

  function clockText(ts) {
    if (!ts) return '--:--:--';
    return new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
    }).format(new Date(ts));
  }

  /* r.jina.ai 는 JSON 앞에 안내문을 붙여 주므로 첫 '{' ~ 마지막 '}' 만 떼어 파싱한다 */
  function fetchJsonLoose(url, ms) {
    return fetchWithTimeout(url, ms).then(text => {
      const a = text.indexOf('{');
      const b = text.lastIndexOf('}');
      if (a < 0 || b <= a) throw new Error('JSON 응답이 아닙니다');
      return JSON.parse(text.slice(a, b + 1));
    });
  }

  function symForItem(code) {
    const c = String(code || '').toUpperCase();
    if (c === 'KOSPI') return '^KS11';
    if (c === 'KOSDAQ') return '^KQ11';
    const s = KP.DATA.symbols.find(x => x.kind === 'stock' && String(x.code) === c);
    return s ? s.sym : null;
  }

  async function fetchNaverRealtime(kind, codes) {
    const base = 'https://polling.finance.naver.com/api/realtime/domestic/' + kind + '/' + codes.join(',');
    const bust = '?cb=' + Date.now();          // r.jina.ai 캐시된 옛 시세를 피한다
    try {
      const data = await fetchJsonLoose('https://r.jina.ai/' + base + bust, 15000);
      return { data, source: '네이버 금융 실시간' };
    } catch (e) {
      /* 프록시가 막혔을 때만, 한 번만 브라우저 직접 호출을 시도한다(CORS 허용 환경이면 성공).
         한 번 막힌 환경에서는 다시 시도하지 않아 콘솔 오류를 반복해 만들지 않는다. */
      if (LIVE.direct === false) throw e;
      try {
        const data = await fetchJsonLoose(base + bust, 8000);
        LIVE.direct = true;
        return { data, source: '네이버 금융 실시간' };
      } catch (e2) {
        LIVE.direct = false;
        throw e;
      }
    }
  }

  function applyRealtimeRows(rows, source) {
    let n = 0;
    for (const r of rows || []) {
      const sym = symForItem(r.itemCode);
      if (!sym || !KP.info(sym)) continue;
      const price = num(r.closePrice);
      if (price == null || price <= 0) continue;
      const change = num(r.compareToPreviousClosePrice);
      const pct = num(r.fluctuationsRatio);
      KP.setLive(sym, price, change == null ? null : price - change, source, {
        change, changePct: pct,
        open: num(r.openPrice), high: num(r.highPrice), low: num(r.lowPrice),
        volume: num(r.accumulatedTradingVolume),
      });
      n++;
    }
    return n;
  }

  /* 환율 — 네이버 환율 고시(일별)를 5분에 한 번만 확인한다 */
  async function fetchFxRealtime() {
    const url = 'https://m.stock.naver.com/front-api/marketIndex/prices?category=exchange&reutersCode=FX_USDKRW';
    const data = await fetchJsonLoose('https://r.jina.ai/' + url + '&cb=' + Date.now(), 12000);
    const row = (data.result || [])[0];
    if (!row) return 0;
    const price = num(row.closePrice);
    if (price == null) return 0;
    const change = num(row.fluctuations);
    KP.setLive('KRW=X', price, change == null ? null : price - change, '네이버 금융 환율', {
      change, changePct: num(row.fluctuationsRatio),
    });
    LIVE.fxAt = Date.now();
    return 1;
  }

  async function fetchAllRealtime(onProgress) {
    const sources = new Set();
    const jobs = [];
    let n = 0;
    let lastErr = null;

    /* 종목·지수는 동시에 받는다(하나가 늦어도 다른 쪽 화면은 먼저 바뀐다) */
    jobs.push(fetchNaverRealtime('stock', KP.stocks().map(s => s.code)).then(res => {
      sources.add(res.source);
      const k = applyRealtimeRows((res.data || {}).datas, res.source);
      n += k;
      if (k && onProgress) onProgress(n, Array.from(sources).join(', '));   // 종목부터 먼저 화면에
      return k;
    }));
    jobs.push(fetchNaverRealtime('index', ['KOSPI', 'KOSDAQ']).then(res => {
      sources.add(res.source);
      const k = applyRealtimeRows((res.data || {}).datas, res.source);
      n += k;
      return k;
    }));

    if (!LIVE.fxAt || Date.now() - LIVE.fxAt > 300000) {
      jobs.push(fetchFxRealtime().then(k => { if (k) sources.add('네이버 금융 환율'); return k; }));
    }

    const settled = await Promise.allSettled(jobs);
    settled.forEach(r => { if (r.status === 'rejected') lastErr = lastErr || r.reason; });

    /* 묶음 조회가 모두 막혔을 때 — 예전 방식으로 현재 종목·코스피만이라도 받아온다 */
    if (!n) {
      for (const t of [S.sym, '^KS11']) {
        if (!KP.info(t)) continue;
        const r = await probeSymbol(t);
        if (r) { n++; sources.add(r.source); }
      }
      if (n) lastErr = null;
    }

    if (!n && lastErr) throw lastErr;
    return { n, source: Array.from(sources).join(', ') };
  }

  /* 한 주기 조회 — 성공/실패를 LIVE 에 남기고 화면을 갱신한다 */
  async function liveCycle(opts = {}) {
    if (LIVE.running) return false;
    if (!opts.force && document.hidden) return false;
    if (!opts.allowClosed && !marketState().open) return false;
    LIVE.running = true;
    renderMode();
    let ok = false;
    try {
      const r = await fetchAllRealtime((partial, source) => {
        /* 종목 시세가 먼저 도착하면 지수·환율을 기다리지 않고 바로 화면에 반영한다 */
        LIVE.ok = true; LIVE.err = ''; LIVE.at = Date.now(); LIVE.count = partial; LIVE.source = source;
        renderPrices(); renderSummary(); renderMode();
      });
      if (r.n > 0) {
        LIVE.ok = true; LIVE.err = ''; LIVE.at = Date.now(); LIVE.count = r.n;
        LIVE.source = r.source;
        renderPrices();          // 지수·관심종목·현재가·차트 기준선을 한 번에 갱신
        renderSummary();         // '오늘의 시장 동향' 숫자도 같은 시세로 맞춘다
        ok = true;
      } else {
        throw new Error('받은 시세가 없습니다');
      }
    } catch (e) {
      /* 직전에 받은 시세가 있으면 그대로 두고, 없으면 내장 종가를 그대로 보여준다 */
      LIVE.ok = false;
      LIVE.err = String((e && e.message) || e || '조회 실패');
    } finally {
      LIVE.running = false;
      renderMode();
    }
    return ok;
  }

  function startAutoLive() {
    if (LIVE.timer) return;
    LIVE.timer = setInterval(() => { liveCycle(); }, LIVE.interval);
    liveCycle();                  // 페이지 진입 즉시 1회
  }

  function stopAutoLive() {
    if (LIVE.timer) { clearInterval(LIVE.timer); LIVE.timer = null; }
    renderMode();
  }

  /* 장이 열리고 닫히는 것을 1초 시계가 감지해 자동 갱신을 켜고 끈다 */
  function syncAutoLive() {
    const open = marketState().open;
    if (open && !LIVE.timer) startAutoLive();
    else if (!open && LIVE.timer) stopAutoLive();
  }

  /* 시간외에 수동으로 확인할 때도 쓴다 (종가 확인) */
  async function probeLive() {
    const btn = $('#btnLive');
    if (LIVE.running) { toast('실시간 시세', '이미 시세를 받아오는 중입니다. 잠시만 기다려 주세요.'); return; }
    if (btn) { btn.disabled = true; btn.textContent = '확인 중…'; }
    renderMode('실시간 시세를 확인하는 중입니다… (수 초 걸릴 수 있어요)');
    const ok = await liveCycle({ force: true, allowClosed: true });
    if (btn) { btn.disabled = false; btn.textContent = '실시간'; }
    renderMode();
    if (ok) {
      toast('실시간 시세', `${LIVE.count}종목 시세를 ${clockText(LIVE.at)}에 확인했습니다.`);
    } else {
      toast('실시간 시세 실패', '지금은 시세를 받을 수 없어 기준 종가로 표시합니다. 잠시 뒤 자동으로 다시 시도합니다.', 'warn');
    }
  }

  async function probeSymbol(sym) {
    const info = KP.info(sym);
    if (!info) return null;
    if (info.kind === 'fx') {
      try {
        const txt = await fetchWithTimeout('https://api.frankfurter.dev/v1/2026-01-01..?base=USD&symbols=KRW', 8000);
        const d = JSON.parse(txt);
        const days = Object.keys(d.rates || {}).sort();
        if (!days.length) throw new Error('환율 없음');
        const last = d.rates[days[days.length - 1]].KRW;
        const prev = days.length > 1 ? d.rates[days[days.length - 2]].KRW : last;
        KP.setLive(sym, last, prev, 'ECB 고시(프랑크푸르터)');
        return { sym, source: 'ECB 고시', price: last };
      } catch (e) { return null; }
    }
    const naver = `https://api.finance.naver.com/siseJson.naver?symbol=${encodeURIComponent(info.code)}`
      + `&requestType=1&startTime=${ymd(-12)}&endTime=${ymd(1)}&timeframe=day`;
    let text = null, source = '';
    try {
      text = await fetchWithTimeout(naver, 5000);
      source = '네이버 금융 직접';
    } catch (e) {
      try {
        text = await fetchWithTimeout('https://r.jina.ai/' + naver, 12000);
        source = '네이버 금융 (r.jina.ai 경유)';
      } catch (e2) { return null; }
    }
    const rows = parseNaverRows(text || '');
    if (rows.length < 1) return null;
    const last = rows[rows.length - 1];
    const prev = rows.length > 1 ? rows[rows.length - 2] : last;
    KP.setLive(sym, last.c, prev.c, source);
    return { sym, source, price: last.c, date: last.date };
  }

  /* ───────────── 타임머신 ───────────── */
  function tmOpen() {
    $('#tmOverlay').classList.remove('hidden');
    if (!S.tmChecked) {
      S.tmChecked = true;
      $('#tmBody').innerHTML = `
        <div class="card">
          <div class="tm-start">
            <select id="tmSym2"></select>
            <button class="btn primary" id="btnTmStart2">시작</button>
          </div>
          <p class="fine">60일치 과거 차트만 보이는 상태에서 시작합니다. 1,000만 원 연습 계좌가 따로 주어집니다.</p>
        </div>
        <div class="card tm-status" id="tmStatus"></div>
        <div class="card chart-card" style="padding:10px">
          <div class="chart-wrap"><canvas id="tmChart" data-h="240"></canvas></div>
        </div>
        <div class="card" id="tmControls"></div>
        <div class="card"><div class="card-head"><h2>리플레이 기록</h2></div><ul class="tm-log" id="tmLog"></ul></div>`;
      S.tmChart = new KPChart($('#tmChart'), null);
      $('#tmSym2').innerHTML = KP.stocks().map(s => `<option value="${s.sym}">${esc(s.name)}</option>`).join('');
      $('#tmSym2').value = S.sym;
      $('#btnTmStart2').onclick = () => {
        const r = KP.tm.start($('#tmSym2').value);
        if (!r.ok) { toast('시작할 수 없음', r.msg, 'err'); return; }
        tmRender();
      };
    }
    tmRender();
  }

  function tmClose() {
    $('#tmOverlay').classList.add('hidden');
    renderLearn();
  }

  function tmRender() {
    const tm = KP.tm.view();
    const status = $('#tmStatus');
    const controls = $('#tmControls');
    if (!tm) {
      status.innerHTML = `<div class="empty">아직 시작하지 않았습니다. 위에서 종목을 고르고 <b>시작</b>을 누르세요.</div>`;
      controls.innerHTML = '';
      $('#tmLog').innerHTML = '';
      $('#tmTitle').textContent = '과거 차트 타임머신';
      return;
    }
    const candle = tm.candles[tm.candles.length - 1];
    $('#tmTitle').textContent = `${tm.name} 타임머신 · ${F.date(candle[0], true)}`;
    $('#tmSym2').value = tm.symbol;
    status.innerHTML = `
      <div class="asset"><div class="l">리플레이 날짜</div><div class="v">${F.date(candle[0])}</div>
        <div class="s">${tm.cursor + 1} / ${tm.total}봉</div></div>
      <div class="asset"><div class="l">오늘 종가</div><div class="v">${F.price(tm.price, tm.symbol)}</div>
        <div class="s ${F.cls(tm.dayChange)}">${F.pct(tm.dayChange)}</div></div>
      <div class="asset"><div class="l">연습 계좌</div><div class="v">${F.num(Math.round(tm.equity))}</div>
        <div class="s ${F.cls(tm.returnPct)}">${F.pct(tm.returnPct)}</div></div>
      <div class="asset"><div class="l">그냥 보유했다면</div><div class="v ${F.cls(tm.buyHoldReturn)}">${F.pct(tm.buyHoldReturn)}</div></div>
      ${tm.pos ? `<div class="asset"><div class="l">보유 ${F.num(tm.pos.qty)}주 · 평단 ${F.price(tm.pos.avg, tm.symbol)}</div>
        <div class="v ${F.cls(tm.pnl)}">${F.signed(Math.round(tm.pnl))}</div><div class="s">${F.pct(tm.pnlPct)}</div></div>` : ''}
      <div class="asset"><div class="l">미래 봉 숨김</div><div class="v">${tm.futureHidden}개</div><div class="s">버튼 전엔 안 보임</div></div>`;

    S.tmChart.cv.dataset.h = window.innerWidth < 720 ? 230 : 300;
    S.tmChart.setData(tm.series, {
      price: tm.price,
      lines: tm.pos ? [
        { price: tm.pos.avg, color: tc('#93afa5', '#64748b'), label: '평단' },
        tm.pos.sl ? { price: tm.pos.sl, color: tc('#f7c948', '#b45309'), label: '손절' } : null,
        tm.pos.tp ? { price: tm.pos.tp, color: tc('#34d399', '#059669'), label: '익절' } : null,
      ].filter(Boolean) : [],
      showMA60: false,
    });

    const price = tm.price;
    const slVal = tm.pos ? (tm.pos.sl || '') : Math.round(price * 0.95);
    const tpVal = tm.pos ? (tm.pos.tp || '') : Math.round(price * 1.1);
    controls.innerHTML = `
      <div class="mini-actions" style="margin:0 0 10px">
        <button class="btn ${tm.finished ? '' : 'primary'}" data-tm="next" ${tm.finished ? 'disabled' : ''}>다음 날 ▶</button>
        <button class="btn" data-tm="next5" ${tm.finished ? 'disabled' : ''}>+5일 ▶▶</button>
        <button class="btn ghost" data-tm="finish">${tm.finished ? '결과 보기' : '여기서 마무리'}</button>
      </div>
      <div class="field"><span>수량</span>
        <div class="stepper"><button type="button" data-tm="minus">−</button>
          <input id="tmQty" type="number" inputmode="numeric" min="1" value="1">
          <button type="button" data-tm="plus">+</button></div></div>
      <div class="field"><span>손절가</span><input id="tmSl" type="number" inputmode="numeric" value="${slVal}"></div>
      <div class="quick" style="margin-top:-6px">
        <button type="button" data-tm="slpct" data-v="-3">-3%</button>
        <button type="button" data-tm="slpct" data-v="-5">-5%</button>
        <button type="button" data-tm="slpct" data-v="-7">-7%</button>
      </div>
      <div class="field"><span>익절가 (선택)</span><input id="tmTp" type="number" inputmode="numeric" value="${tpVal}"></div>
      <div class="quick" style="margin-top:-6px">
        <button type="button" data-tm="tppct" data-v="5">+5%</button>
        <button type="button" data-tm="tppct" data-v="10">+10%</button>
        <button type="button" data-tm="tppct" data-v="20">+20%</button>
      </div>
      <div class="calc" style="margin-bottom:10px">
        <div class="r"><span>오늘 종가</span><span>${F.price(price, tm.symbol)}</span></div>
        <div class="r"><span>연습 계좌 현금</span><span>${F.num(Math.round(tm.cash))}원</span></div>
        <div class="r"><span>보유</span><span>${tm.pos ? F.num(tm.pos.qty) + '주 · 평단 ' + F.price(tm.pos.avg, tm.symbol) : '없음'}</span></div>
      </div>
      <div class="mini-actions" style="margin:0">
        <button class="btn primary" data-tm="buy">매수</button>
        <button class="btn danger" data-tm="sell" ${tm.pos ? '' : 'disabled'}>매도</button>
      </div>
      <p class="fine">체결은 그날 종가 기준입니다. 장중에 손절가·익절가에 닿으면 자동 체결됩니다.</p>`;
    $('#tmLog').innerHTML = tm.log.map(l => `<li class="${esc(l.level)}">${esc(l.message)}</li>`).join('');
  }

  async function tmAction(action, ds) {
    const tm = KP.tm.view();
    if (!tm) return;
    if (action === 'next' || action === 'next5') {
      const r = KP.tm.advance(action === 'next5' ? 5 : 1);
      if (!r.ok && r.msg) toast('진행할 수 없음', r.msg, 'err');
      tmRender();
      return;
    }
    if (action === 'finish') {
      const t = KP.tm.view();
      const rows = `
        <div class="r"><span>기간</span><span>${F.date(t.candles[0][0])} ~ ${F.date(t.candles[t.candles.length - 1][0])}</span></div>
        <div class="r"><span>내 수익률</span><span class="${F.cls(t.returnPct)}">${F.pct(t.returnPct)}</span></div>
        <div class="r"><span>그냥 보유</span><span class="${F.cls(t.buyHoldReturn)}">${F.pct(t.buyHoldReturn)}</span></div>
        <div class="r"><span>매도 횟수</span><span>${t.trades.length}회</span></div>`;
      await openConfirm({ title: '리플레이 결과', rows, checks: null, okLabel: '닫기' });
      return;
    }
    if (action === 'buy' || action === 'sell') {
      const qty = Math.floor(Number($('#tmQty').value) || 0);
      let sl = Number(($('#tmSl') || {}).value) || 0;
      let tp = Number(($('#tmTp') || {}).value) || 0;
      if (!qty) { toast('수량 확인', '1주 이상 입력해 주세요.', 'err'); return; }
      if (action === 'buy' && !sl) {
        sl = Math.round(tm.price * 0.95);
        toast('손절가 자동 설정', `연습에서도 원칙은 같습니다. 손절가를 ${F.price(sl, tm.symbol)}(-5%)로 넣었습니다.`, 'warn');
      }
      const r = KP.tm.order(action === 'buy' ? 'BUY' : 'SELL', qty, sl, tp);
      if (!r.ok) toast('주문할 수 없음', r.msg, 'err');
      tmRender();
      return;
    }
    if (action === 'minus' || action === 'plus') {
      const el = $('#tmQty');
      el.value = Math.max(1, (Number(el.value) || 1) + (action === 'plus' ? 1 : -1));
      return;
    }
    if (action === 'slpct' || action === 'tppct') {
      const v = Number(ds.v);
      const base = tm.pos ? tm.pos.avg : tm.price;
      const val = Math.round(base * (1 + v / 100));
      const el = $(action === 'slpct' ? '#tmSl' : '#tmTp');
      if (el) el.value = val;
      if (tm.pos) {
        if (action === 'slpct') KP.state.tm.pos.sl = val; else KP.state.tm.pos.tp = val;
        KP.save();
        tmRender();
        toast('자동 체결선 변경', `${action === 'slpct' ? '손절' : '익절'} ${F.price(val, tm.symbol)} 로 바꿨습니다.`);
      } else {
        toast('손절·익절 입력', `${v > 0 ? '+' : ''}${v}% · ${F.price(val, tm.symbol)} 를 넣었습니다. 그 가격으로 매수하세요.`);
      }
      return;
    }
  }

  /* ───────────── 용어 모달 ───────────── */
  function openGuide(termId) {
    const reads = KP.guide(S.sym);
    S.guideTerm = termId || 'ma5';
    $('#guideTitle').textContent = `${(KP.info(S.sym) || {}).name || ''} 기준 용어 해설`;
    $('#guideTabs').innerHTML = KP.GUIDE_TERMS.map(t =>
      `<button data-gterm="${t.id}" class="${t.id === S.guideTerm ? 'active' : ''}">${esc(t.label)}</button>`).join('');
    const t = KP.GUIDE_TERMS.find(x => x.id === S.guideTerm) || KP.GUIDE_TERMS[0];
    $('#guideBody').innerHTML = `<div class="guide-term-title">${esc(t.title)}</div>
      <p class="guide-plain">${esc(t.plain)}</p>
      <div class="guide-read"><b>지금 이 종목에서는</b>${esc(reads[t.id] || '계산할 데이터가 부족합니다.')}</div>`;
    $('#guideModal').classList.remove('hidden');
  }

  /* ───────────── 이벤트 ───────────── */
  function bind() {
    $('#tabbar').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-goto]');
      if (b) setTab(b.dataset.goto);
    });
    $('#btnRefresh').addEventListener('click', () => {
      const filled = KP.evaluateOrdersAndStops();
      renderAll();
      sendRankSave(true);
      requestRankData();
      if (marketState().open) liveCycle({ force: true });   // 장중이면 시세도 바로 새로 받는다
      if (filled.length) toast('자동 체결', filled.length + '건이 처리되었습니다.');
      else toast('새로고침', '시세와 화면을 새로 고쳤습니다.');
    });
    $('#btnLive').addEventListener('click', probeLive);
    $('#btnDataInfo').addEventListener('click', () => $('#dataModal').classList.remove('hidden'));
    $('#dataClose').addEventListener('click', () => $('#dataModal').classList.add('hidden'));
    $('#dataModal').addEventListener('click', (e) => { if (e.target.id === 'dataModal') $('#dataModal').classList.add('hidden'); });

    /* 가족 계정 */
    $('#btnWho').addEventListener('click', () => openAccountModal({ mode: 'pick' }));
    $('#acctClose').addEventListener('click', closeAccountModal);
    $('#accountModal').addEventListener('click', (e) => { if (e.target.id === 'accountModal') closeAccountModal(); });
    $('#acctBody').addEventListener('click', (e) => {
      const card = e.target.closest('[data-acct]');
      if (card) { chooseAccount(card.dataset.acct); return; }
      const key = e.target.closest('[data-pin]');
      if (key) { pinPress(key.dataset.pin); return; }
      const act = e.target.closest('[data-acct-act]');
      if (!act) return;
      const a = KP.activeAccount();
      if (act.dataset.acctAct === 'pin') openAccountModal({ mode: KP.hasPin(a.id) ? 'verify' : 'set' });
      if (act.dataset.acctAct === 'unpin') openAccountModal({ mode: 'clear' });
      if (act.dataset.acctAct === 'locknow') { closeAccountModal(); showLockScreen(); }
      if (act.dataset.acctAct === 'rank') { openRankModal(); }
    });
    $('#lockAccounts').addEventListener('click', (e) => {
      const b = e.target.closest('[data-lock-acct]');
      if (!b) return;
      const id = b.dataset.lockAcct;
      if (KP.hasPin(id)) { openAccountModal({ mode: 'lock', target: id }); return; }
      const r = KP.setAccount(id);
      if (!r.ok) { toast('들어갈 수 없어요', r.msg, 'err'); return; }
      $('#lockScreen').classList.add('hidden');
      afterSwitch();
    });
    $('#lockRank').addEventListener('click', openRankModal);
    $('#rankClose').addEventListener('click', () => $('#rankModal').classList.add('hidden'));
    $('#rankModal').addEventListener('click', (e) => { if (e.target.id === 'rankModal') $('#rankModal').classList.add('hidden'); });
    $('#btnPin').addEventListener('click', () => {
      const a = KP.activeAccount();
      openAccountModal({ mode: KP.hasPin(a.id) ? 'verify' : 'set' });
    });

    /* 기업 소개 */
    const introClick = (e) => {
      const t = e.target.closest('[data-intro]');
      if (!t) return false;
      openCompany(t.dataset.intro);
      return true;
    };
    $('#btnCompany').addEventListener('click', () => openCompany(S.sym));
    $('#btnCompanyChart').addEventListener('click', () => openCompany(S.sym));
    $('#symName').addEventListener('click', () => openCompany(S.sym));
    $('#coClose').addEventListener('click', () => $('#coModal').classList.add('hidden'));
    $('#coModal').addEventListener('click', (e) => { if (e.target.id === 'coModal') $('#coModal').classList.add('hidden'); });
    $('#coChartBtn').addEventListener('click', () => {
      const sym = $('#coChartBtn').dataset.sym;
      $('#coModal').classList.add('hidden');
      if (sym && KP.info(sym)) { S.sym = sym; renderAll(); setTab('chart'); }
    });
    document.addEventListener('click', (e) => { introClick(e); });

    /* 종목 검색 */
    $('#searchHints').innerHTML = SEARCH_HINTS.map(h => `<button type="button" data-hint="${h}">${h}</button>`).join('');
    $('#searchHints').addEventListener('click', (e) => {
      const b = e.target.closest('[data-hint]');
      if (!b) return;
      $('#symSearch').value = b.dataset.hint;
      renderSearch();
    });
    $('#symSearch').addEventListener('input', renderSearch);
    $('#btnSearchClear').addEventListener('click', () => { $('#symSearch').value = ''; renderSearch(); });
    $('#chartReadout').addEventListener('click', (e) => {
      if (e.target.closest('#roClose')) { $('#chartReadout').classList.add('hidden'); return; }
    });
    $('#conceptList').addEventListener('click', (e) => {
      const term = e.target.closest('.term');
      if (term) term.classList.toggle('open');
    });

    $('#watchlist').addEventListener('click', (e) => {
      const li = e.target.closest('li[data-sym]');
      if (!li) return;
      if (e.target.closest('.nm')) { openCompany(li.dataset.sym); return; }
      S.sym = li.dataset.sym;
      if (KP.isIndex(S.sym) || KP.isFx(S.sym)) {
        renderAll(); toast('차트만 볼 수 있어요', '지수·환율은 매매 대상이 아니라서 차트와 뉴스만 볼 수 있습니다.');
      } else {
        renderAll();
      }
      setTab('chart');
    });

    /* 기간·봉·확대 — 본 화면과 가로 크게보기가 같은 함수를 쓴다 */
    const onRangeClick = (e) => {
      const b = e.target.closest('button[data-range]');
      if (b) setRange(b.dataset.range);
    };
    const onZoomClick = (e) => {
      const b = e.target.closest('button[data-zoom]');
      if (b) zoomAction(b.dataset.zoom);
    };
    const onIntervalClick = (e) => {
      const b = e.target.closest('button[data-interval]');
      if (b) setIntervalMode(b.dataset.interval);
    };
    $('#rangeSeg').addEventListener('click', onRangeClick);
    $('#lsRangeSeg').addEventListener('click', onRangeClick);
    $('#zoomSeg').addEventListener('click', onZoomClick);
    $('#lsZoomSeg').addEventListener('click', onZoomClick);
    $('#intervalSeg').addEventListener('click', onIntervalClick);
    $('#lsIntervalSeg').addEventListener('click', onIntervalClick);

    /* 가로 크게보기 */
    $('#btnLandscape').addEventListener('click', lsOpen);
    $('#lsClose').addEventListener('click', lsClose);
    $('#lsCompany').addEventListener('click', () => { lsClose(); openCompany(S.sym); });
    $('#lsReadout').addEventListener('click', (e) => {
      if (e.target.closest('#roClose')) $('#lsReadout').classList.add('hidden');
    });

    $('#btnNaver').addEventListener('click', () => window.open(KP.naverUrl(S.sym), '_blank', 'noopener'));
    $('#btnGuide').addEventListener('click', () => openGuide('rsi14'));
    $('#guideClose').addEventListener('click', () => $('#guideModal').classList.add('hidden'));
    $('#guideModal').addEventListener('click', (e) => { if (e.target.id === 'guideModal') $('#guideModal').classList.add('hidden'); });
    $('#guideTabs').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-gterm]');
      if (b) openGuide(b.dataset.gterm);
    });
    document.addEventListener('click', (e) => {
      const q = e.target.closest('[data-guide]');
      if (q) openGuide(q.dataset.guide);
    });

    // 주문 폼
    $('#orderSymbol').addEventListener('change', (e) => {
      S.sym = e.target.value;
      $('#limitPrice').value = Math.round((KP.quote(S.sym) || {}).price || 0);
      $('#slPrice').value = ''; $('#tpPrice').value = '';
      renderAll();
    });
    $('#sideSeg').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-side]');
      if (!b) return;
      S.side = b.dataset.side;
      renderOrder();
    });
    $('#typeSeg').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-type]');
      if (!b) return;
      S.type = b.dataset.type;
      renderOrder();
    });
    $('#qtyMinus').addEventListener('click', () => { const el = $('#qty'); el.value = Math.max(1, (Number(el.value) || 1) - 1); updateOrderDynamics(); });
    $('#qtyPlus').addEventListener('click', () => { const el = $('#qty'); el.value = (Number(el.value) || 0) + 1; updateOrderDynamics(); });
    $('#qty').addEventListener('input', updateOrderDynamics);
    $('#limitPrice').addEventListener('input', updateOrderDynamics);
    $('#slPrice').addEventListener('input', updateOrderDynamics);
    $('#tpPrice').addEventListener('input', updateOrderDynamics);
    $('#qtyQuick').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-qty]');
      if (!b) return;
      const el = $('#qty');
      if (b.dataset.qty === 'max') {
        const q = KP.quote(S.sym);
        const p = KP.position(S.sym);
        if (S.side === 'BUY') el.value = Math.max(1, Math.floor(KP.state.account.cash / (q.price * (1 + KP.FEE.commission))));
        else el.value = p ? p.qty : 1;
      } else el.value = (Number(el.value) || 0) + Number(b.dataset.qty);
      updateOrderDynamics();
    });
    $('#limitQuick').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-limit]');
      if (!b) return;
      const q = KP.quote(S.sym);
      $('#limitPrice').value = Math.round(q.price * (1 + Number(b.dataset.limit) / 100));
      updateOrderDynamics();
    });
    $('#slQuick').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-sl]');
      if (!b) return;
      const q = KP.quote(S.sym);
      $('#slPrice').value = Math.round(q.price * (1 + Number(b.dataset.sl) / 100));
      updateOrderDynamics();
    });
    $('#tpQuick').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-tp]');
      if (!b) return;
      const q = KP.quote(S.sym);
      $('#tpPrice').value = Math.round(q.price * (1 + Number(b.dataset.tp) / 100));
      updateOrderDynamics();
    });
    $('#btnOrder').addEventListener('click', submitOrder);

    // 기록
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-action]');
      if (!b) return;
      const act = b.dataset.action;
      if (act === 'cancel-order') {
        const r = KP.cancelOrder(Number(b.dataset.id));
        toast(r.ok ? '주문 취소' : '취소 실패', r.ok ? '지정가 주문을 취소했습니다.' : r.msg, r.ok ? '' : 'err');
        renderAll();
      }
      if (act === 'sell-now') {
        const sym = b.dataset.sym || S.sym;
        S.sym = sym; S.side = 'SELL'; S.type = 'MARKET';
        setTab('order'); renderAll();
      }
      if (act === 'chart-for') { S.sym = b.dataset.sym; renderAll(); setTab('chart'); }
      if (act === 'risk-edit') { setTab('order'); setTimeout(() => $('#riskList') && $('#riskList').scrollIntoView({ behavior: 'smooth', block: 'center' }), 120); }
      if (act === 'risk-save') {
        const sym = b.dataset.sym;
        const wrap = b.closest('.risk-edit');
        const sl = Number(wrap.querySelector('.r-sl').value) || 0;
        const tp = Number(wrap.querySelector('.r-tp').value) || 0;
        const r = KP.setRisk(sym, sl, tp);
        toast(r.ok ? '저장 완료' : '저장 실패', r.ok ? '손절·익절 가격을 바꿨습니다.' : r.msg, r.ok ? '' : 'err');
        renderAll();
      }
      if (act === 'risk-auto5' || act === 'risk-auto7') {
        const sym = b.dataset.sym;
        const p = KP.position(sym);
        if (!p) return;
        const pct = act === 'risk-auto7' ? -7 : -5;
        KP.setRisk(sym, Math.round(p.avg * (1 + pct / 100)), p.tp);
        toast('손절가 자동 설정', `평단 대비 ${pct}% 로 설정했습니다.`);
        renderAll();
      }
      if (act === 'del-journal') { KP.removeJournal(Number(b.dataset.id)); renderRecord(); }
    });

    $('#newsFilter').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-sent]');
      if (!b) return;
      S.newsFilter = b.dataset.sent;
      $$('#newsFilter button').forEach(x => x.classList.toggle('active', x === b));
      renderMarketNews();
    });

    // 일지
    $('#jTags').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-jtag]');
      if (!b) return;
      const t = b.dataset.jtag;
      S.journalTags = S.journalTags.includes(t) ? S.journalTags.filter(x => x !== t) : [...S.journalTags, t];
      renderRecord();
    });
    $('#btnJournal').addEventListener('click', () => {
      const title = $('#jTitle').value.trim();
      const memo = $('#jMemo').value.trim();
      if (!title && !memo) { toast('일지 저장', '제목이나 내용을 적어 주세요.', 'err'); return; }
      KP.addJournal({ symbol: $('#jSymbol').value || null, kind: $('#jKind').value, title: title || memo.slice(0, 24), memo, tags: S.journalTags });
      $('#jTitle').value = ''; $('#jMemo').value = ''; S.journalTags = [];
      toast('일지 저장', '매매일지에 기록했습니다.');
      renderRecord();
    });

    // 설정
    /* 야간·주말 자유 연습 모드 (기본 OFF — 실제 장마감을 따른다) */
    const setFreeMode = (on) => {
      KP.state.settings.freeMode = !!on;
      KP.save();
      ['#freeModeToggle', '#freeModeToggle2'].forEach(sel => { const el = $(sel); if (el) el.checked = !!on; });
      renderOrderMode();
      renderMarketBar();
      renderOpenOrders();
      toast(on ? '자유 연습 모드 켜짐' : '실제 장 시간 적용', on
        ? '이제 장 시간과 상관없이 주문이 바로 체결됩니다. 실제 장과 다른 연습용 설정이에요.'
        : '장마감에는 주문이 예약 주문으로 접수됩니다.', 'warn');
    };
    ['#freeModeToggle', '#freeModeToggle2'].forEach(sel => {
      const el = $(sel);
      if (el) el.addEventListener('change', (e) => setFreeMode(e.target.checked));
    });
    $('#ma60Toggle').addEventListener('change', (e) => {
      KP.state.settings.showMA60 = e.target.checked;
      KP.save();
      drawChart();
    });
    $('#btnReset').addEventListener('click', async () => {
      const ok = await openConfirm({
        title: '계좌를 초기화할까요?',
        rows: `<div class="r"><span>보유·체결·일지</span><span>모두 삭제</span></div>
          <div class="r"><span>현금</span><span>10,000,000원으로</span></div>`,
        checks: [{ title: '삭제하면 되돌릴 수 없습니다', desc: '매매일지를 남기고 싶다면 먼저 저장해두세요.' }],
        okLabel: '초기화',
      });
      if (!ok) return;
      KP.resetAccount();
      renderAll();
      sendRankSave(true);
      toast('초기화 완료', '1천만 원으로 다시 시작합니다.');
    });

    // 학습
    $('#termList').addEventListener('click', (e) => {
      const term = e.target.closest('.term');
      if (term) term.classList.toggle('open');
    });
    $('#simLoss').addEventListener('input', renderSim);
    $('#simAdd').addEventListener('input', renderSim);
    $('#btnTmStart').addEventListener('click', () => { tmOpen(); setTimeout(() => { const b = $('#btnTmStart2'); if (b) b.click(); }, 60); });
    $('#btnTmResume').addEventListener('click', tmOpen);
    $('#tmClose').addEventListener('click', tmClose);
    $('#tmOverlay').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tm]');
      if (b) tmAction(b.dataset.tm, b.dataset);
    });

    window.addEventListener('resize', () => {
      if (LS.open) { lsLayout(); return; }       // 가로 크게보기 중 = 판 크기를 다시 잡는다
      drawChart();
      if (!$('#tmOverlay').classList.contains('hidden')) tmRender();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (LS.open) { lsClose(); return; }      // 가로 크게보기부터 닫는다
        $('#confirmModal').classList.add('hidden');
        $('#guideModal').classList.add('hidden');
        $('#dataModal').classList.add('hidden');
        $('#coModal').classList.add('hidden');
        $('#rankModal').classList.add('hidden');
        if (!$('#accountModal').classList.contains('hidden')) closeAccountModal();
      }
    });
  }

  /* ───────────── 부팅 ───────────── */
  function loop() {
    const filled = KP.evaluateOrdersAndStops();
    renderPrices();
    renderMarketBar();
    sendRankSave();   // 평가금액이 바뀌었을 때만 부모에 알린다(같은 값은 건너뜀)
    if (document.body.dataset.tab === 'order') { renderOrderMode(); renderOpenOrders(); }
    if (filled.length) {
      const sl = filled.filter(f => f.auto === 'SL').length;
      const tp = filled.filter(f => f.auto === 'TP').length;
      toast('자동 체결', `${sl ? '손절 ' + sl + '건 ' : ''}${tp ? '익절 ' + tp + '건 ' : ''}${filled.length - sl - tp ? '지정가 ' + (filled.length - sl - tp) + '건' : ''} 처리`, 'warn');
      renderRecord();
    }
  }

  function boot() {
    /* 솜이쭈니 앱 iframe 연동 파라미터
       - ?member=mom|dad|somi|jjuni : 그 가족 계정으로 바로 열기 (PIN이 걸린 계정이면 아래에서 잠금 화면부터)
       - ?embed=1 : 부모 앱 iframe 안에서 여백·띠·탭 높이를 줄인 압축 레이아웃
       - ?theme=light : 흰 배경 라이트 테마 (없으면 기존 다크 테마) */
    const params = new URLSearchParams(location.search);
    const memberParam = (params.get('member') || '').trim().toLowerCase();
    const embedParam = (params.get('embed') || '').trim().toLowerCase();
    const themeParam = (params.get('theme') || '').trim().toLowerCase();
    const isEmbed = embedParam === '1' || embedParam === 'true' || embedParam === 'yes';
    if (isEmbed) document.body.classList.add('is-embed');
    // <head> 스크립트가 이미 붙여 두지만, 파라미터를 직접 읽어 한 번 더 확실히 맞춘다
    const wantLight = themeParam === 'light' || themeParam === 'white' || themeParam === 'bright';
    document.documentElement.classList.toggle('theme-light', wantLight);
    document.documentElement.setAttribute('data-theme', wantLight ? 'light' : 'dark');
    if (wantLight) {
      const mc = document.querySelector('meta[name="theme-color"]');
      if (mc) mc.setAttribute('content', '#f8fafc');
    }
    const memberAcc = KP.ACCOUNTS.find(a => a.id === memberParam);
    if (memberAcc && KP.activeAccount().id !== memberAcc.id) KP.setAccount(memberAcc.id);

    // 데이터 안내 내용
    const meta = KP.DATA.meta || {};
    const src = meta.sources || {};
    $('#dataBody').innerHTML = `<div class="source-list">
      <p><b>지금 보고 있는 숫자는 실시간 시세가 아닙니다.</b> GitHub Pages 같은 정적 페이지에서는 네이버·야후의 시세 API를 브라우저가 직접 부를 수 없습니다(사이트 간 보안 CORS 정책).</p>
      <ul>
        <li><b>차트·기준가</b> — ${esc(src.candles || '')}를 ${esc(meta.dataDate || '')} 까지 내려받아 페이지에 내장했습니다. (${KP.DATA.symbols[0] ? KP.DATA.symbols[0].candles.length : 0}거래일 내외)</li>
        <li><b>환율</b> — ${esc(src.fx || 'ECB 고시')}</li>
        <li><b>뉴스</b> — ${esc(src.news || 'Google News RSS')} 스냅샷. 제목·링크만 쓰고 본문은 가져오지 않습니다.</li>
        <li><b>수집 시각</b> — ${esc(meta.generated || '')}</li>
      </ul>
      <p><b>장중 자동 시세</b> — 평일 09:00~15:30(한국 시간)에는 페이지를 열면 자동으로 네이버 금융 실시간 시세를 받아오고, 탭이 보이는 동안 <b>45초마다</b> 다시 받아옵니다. 읽기 프록시(r.jina.ai)를 거쳐 종목 전체를 한 번에 받아오고, 성공하면 화면 위쪽에 <b>실시간 연동 · 갱신 시각</b>이 표시됩니다. 받아오지 못하면 <b>직전 시세 → 아래 기준 종가</b> 순서로 표시하고 다음 주기에 다시 시도합니다. <b>어떤 경우에도 기준 데이터를 실시간인 것처럼 표시하지 않습니다.</b></p>
      <p>차트와 시세는 <b>실제 시장 데이터만</b> 씁니다. 시세를 임의로 움직이는 가상 '연습 흐름' 기능은 없앴습니다.</p>
      <p><b>장 시간</b>은 한국 시간(<b>Asia/Seoul</b>) 기준 <b>평일 09:00~15:30</b>만 '장중'입니다. 그 외(15:30 이후·09:00 이전·토/일·공휴일)는 <b>장마감</b>으로 처리해서, 시장가 주문을 넣으면 바로 체결되지 않고 <b>예약 주문</b>으로 미체결 목록에 쌓였다가 다음 장이 열릴 때 체결됩니다. 밤에 아이들과 바로 체결을 해보고 싶으면 주문 화면이나 설정의 <b>야간·주말 자유 연습 모드</b>를 켜세요(기본 꺼짐).</p>
      <p>모든 잔고·체결·일지는 이 브라우저의 localStorage에만 저장되고 서버로 보내지 않습니다. 실제 주문·결제 기능은 없습니다.</p>
    </div>`;

    bind();
    renderClock();
    setInterval(renderClock, 1000);
    renderAll();
    renderMode();

    // PIN이 걸린 계정으로 열리면 잠금 화면부터
    if (KP.hasPin(KP.activeAccount().id)) showLockScreen();

    // 저장된 보유 종목이 있으면 그 종목을 먼저 보여준다
    const firstPos = KP.state.positions[0];
    if (firstPos && KP.info(firstPos.symbol)) { S.sym = firstPos.symbol; renderAll(); }

    // ?tab=chart 처럼 바로 열 탭을 지정할 수 있다 (공유·미리보기용)
    const tabParam = (params.get('tab') || '').toLowerCase();
    if (['market', 'chart', 'order', 'record', 'learn'].includes(tabParam)) setTab(tabParam);
    else if (window.innerWidth < 720) setTab('market');

    setInterval(loop, 4000);
    renderPrices();
    syncAutoLive();          // 장중이면 진입 즉시 실시간 시세부터 받아온다
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && marketState().open && Date.now() - LIVE.at > LIVE.interval) liveCycle();
    });

    // 첫 렌더가 끝난 뒤 부모(솜이쭈니) 앱에 준비 완료를 알린다 → 부모가 로딩 오버레이를 정확히 끌 수 있게
    requestAnimationFrame(() => {
      try {
        if (window.parent && window.parent !== window) {
          window.parent.postMessage({ type: 'coa:kospi:ready' }, '*');
        }
      } catch (e) { /* 부모 창 접근이 막힌 경우는 조용히 넘어간다 */ }
      // 첫 화면의 내 총자산·수익률을 올리고, 가족 랭킹도 한 번 달라고 요청한다 (iframe일 때만)
      sendRankSave(true);
      requestRankData();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
