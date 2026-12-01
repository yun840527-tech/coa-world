/* ============================================================================
   코스피 가상페이 웹 터미널 — 엔진
   - 모든 값은 브라우저 localStorage 에 저장됩니다 (서버 없음).
   - 시세는 페이지에 내장한 실제 과거 일봉(네이버 금융)이 기준입니다.
     실시간 시세가 아니며, 화면에는 항상 그 사실이 표시됩니다.
   ========================================================================== */
const KP = (() => {
  const DATA = window.KOSPI_DATA || { meta: {}, symbols: [], news: {} };
  const SEED = 10000000;
  const LEGACY_KEY = 'kospi.paper.web.v1';
  const FAMILY_KEY = 'kospi_family_v1';
  const FEE = { commission: 0.00015, tax: 0.0015 };

  /* 가족 4계정 — localStorage 키를 완전히 분리한다 */
  const ACCOUNTS = [
    { id: 'mom', name: '엄마', emoji: '👩', key: 'kospi_paper_v1_mom' },
    { id: 'dad', name: '아빠', emoji: '👨', key: 'kospi_paper_v1_dad' },
    { id: 'somi', name: '솜이', emoji: '👧', key: 'kospi_paper_v1_somi' },
    { id: 'jjuni', name: '쭈니', emoji: '🧒', key: 'kospi_paper_v1_jjuni' },
  ];
  const DEFAULT_ACCOUNT = 'dad';

  /* ───────────── 포맷 ───────────── */
  const info = sym => DATA.symbols.find(s => s.sym === sym) || null;
  const isIndex = sym => (info(sym) || {}).kind === 'index';
  const isFx = sym => (info(sym) || {}).kind === 'fx';
  const stocks = () => DATA.symbols.filter(s => s.kind === 'stock');
  const digits = sym => (isIndex(sym) || isFx(sym)) ? 2 : 0;

  const fmt = {
    num(v, d = 0) {
      if (v == null || !isFinite(v)) return '—';
      return Number(v).toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d });
    },
    price(v, sym) {
      if (v == null || !isFinite(v)) return '—';
      return fmt.num(v, digits(sym));
    },
    pct(v, d = 2) {
      if (v == null || !isFinite(v)) return '—';
      return (v > 0 ? '+' : '') + Number(v).toFixed(d) + '%';
    },
    won(v) {
      if (v == null || !isFinite(v)) return '—';
      return fmt.num(Math.round(v)) + '원';
    },
    signed(v, d = 0) {
      if (v == null || !isFinite(v)) return '—';
      return (v > 0 ? '+' : '') + fmt.num(v, d);
    },
    vol(v) {
      if (!v) return '—';
      if (v >= 1e8) return (v / 1e8).toFixed(1) + '억';
      if (v >= 1e4) return (v / 1e4).toFixed(0) + '만';
      return fmt.num(v);
    },
    cls(v) { return v > 0 ? 'up' : v < 0 ? 'down' : 'flat'; },
    date(ts, withYear = false) {
      const d = new Date(ts);
      const p = n => String(n).padStart(2, '0');
      return (withYear ? d.getFullYear() + '.' : '') + p(d.getMonth() + 1) + '.' + p(d.getDate());
    },
    time(ts) {
      const d = new Date(ts);
      const p = n => String(n).padStart(2, '0');
      return p(d.getHours()) + ':' + p(d.getMinutes());
    },
    stamp(ts) { return fmt.date(ts) + ' ' + fmt.time(ts); },
    ago(ts) {
      const s = (Date.now() - ts) / 1000;
      if (s < 60) return '방금';
      if (s < 3600) return Math.floor(s / 60) + '분 전';
      if (s < 86400) return Math.floor(s / 3600) + '시간 전';
      if (s < 86400 * 7) return Math.floor(s / 86400) + '일 전';
      return fmt.date(ts);
    },
    esc(s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    },
  };

  /* ───────────── 지표 ───────────── */
  function sma(values, n) {
    const out = new Array(values.length).fill(null);
    let sum = 0, cnt = 0;
    for (let i = 0; i < values.length; i++) {
      const v = values[i];
      if (v == null) { sum = 0; cnt = 0; continue; }
      sum += v; cnt++;
      if (cnt > n) { sum -= values[i - n]; cnt--; }
      if (cnt === n) out[i] = sum / n;
    }
    return out;
  }

  function rsi(closes, n = 14) {
    const out = new Array(closes.length).fill(null);
    if (closes.length <= n) return out;
    let gain = 0, loss = 0;
    for (let i = 1; i <= n; i++) {
      const ch = closes[i] - closes[i - 1];
      if (ch >= 0) gain += ch; else loss -= ch;
    }
    let ag = gain / n, al = loss / n;
    out[n] = al === 0 ? 100 : 100 - 100 / (1 + ag / al);
    for (let i = n + 1; i < closes.length; i++) {
      const ch = closes[i] - closes[i - 1];
      const g = ch > 0 ? ch : 0, l = ch < 0 ? -ch : 0;
      ag = (ag * (n - 1) + g) / n;
      al = (al * (n - 1) + l) / n;
      out[i] = al === 0 ? 100 : 100 - 100 / (1 + ag / al);
    }
    return out;
  }

  function weekly(candles) {
    const out = [];
    let cur = null, curKey = null;
    for (const c of candles) {
      const d = new Date(c[0]);
      // 월요일 시작 주 키
      const dow = (d.getDay() + 6) % 7;
      const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - dow);
      const key = monday.getFullYear() + '-' + monday.getMonth() + '-' + monday.getDate();
      if (key !== curKey) {
        if (cur) out.push(cur);
        curKey = key;
        cur = [c[0], c[1], c[2], c[3], c[4], c[5] || 0];
      } else {
        cur[2] = Math.max(cur[2], c[2]);
        cur[3] = Math.min(cur[3], c[3]);
        cur[4] = c[4];
        cur[5] = (cur[5] || 0) + (c[5] || 0);
        cur[0] = c[0];
      }
    }
    if (cur) out.push(cur);
    return out;
  }

  /* 기간 버튼의 기본 봉 수 — 차트에서 확대·축소를 하면 이 값에서 시작한다.
     1Y는 250봉(약 1년 거래일). 전체(600봉)보다 좁아서 늘 '전체 보기'로 시작하지는 않는다. */
  const RANGE_DAYS = { '1M': 22, '3M': 64, '6M': 128, '1Y': 250 };

  /* 기간·봉 종류의 기본 캔들 수 (주봉이면 1/5) */
  function rangeCount(range = '3M', interval = '1D') {
    const n = RANGE_DAYS[range] || 64;
    return interval === '1W' ? Math.ceil(n / 5) : n;
  }

  function series(sym, range = '3M', interval = '1D', upto = null) {
    const s = info(sym);
    if (!s || !s.candles || !s.candles.length) return null;
    let candles = s.candles;
    if (upto != null) candles = candles.slice(0, upto + 1);
    if (interval === '1W') candles = weekly(candles);
    const won = rangeCount(range, interval);
    candles = candles.slice(Math.max(0, candles.length - won));
    const closes = candles.map(c => c[4]);
    return {
      symbol: sym, range, interval, candles,
      ma5: sma(closes, 5), ma20: sma(closes, 20), ma60: sma(closes, 60),
      rsi14: rsi(closes, 14),
      source: '기준 데이터 · ' + ((DATA.meta.sources || {}).candles || '네이버 금융'),
    };
  }

  /* 전 기간 시리즈 — 차트가 이 위에서 확대·축소/좌우 이동을 한다.
     지표(MA·RSI)도 전 기간으로 계산해 두어 좌우로 밀어도 경계에서 끊기지 않는다. */
  function seriesAll(sym, interval = '1D') {
    const s = info(sym);
    if (!s || !s.candles || !s.candles.length) return null;
    const candles = interval === '1W' ? weekly(s.candles) : s.candles;
    const closes = candles.map(c => c[4]);
    return {
      symbol: sym, range: 'ALL', interval, candles,
      ma5: sma(closes, 5), ma20: sma(closes, 20), ma60: sma(closes, 60),
      rsi14: rsi(closes, 14),
      source: '기준 데이터 · ' + ((DATA.meta.sources || {}).candles || '네이버 금융'),
    };
  }

  const lastNonNull = arr => { for (let i = arr.length - 1; i >= 0; i--) if (arr[i] != null) return arr[i]; return null; };

  /* ───────────── 좀 더 친절한 지표 해석 ───────────── */
  const GUIDE_TERMS = [
    { id: 'ma5', label: 'MA5', title: '5일 이동평균선',
      plain: '최근 5거래일 종가를 평균한 선입니다. 아주 짧은 기간의 흐름만 보여줘서 하루이틀 변동에 잘 흔들립니다. 가격이 이 선 위에 있으면 "최근 5일 동안 산 사람들이 대체로 이득", 아래면 "대체로 손실" 구간이라고 읽습니다.' },
    { id: 'ma20', label: 'MA20', title: '20일 이동평균선',
      plain: '최근 20거래일(약 한 달) 종가 평균입니다. 초보자가 가장 많이 보는 "한 달 추세선"으로, 가격이 위에서 버티면 상승 흐름, 아래로 내려가면 조정 흐름으로 봅니다.' },
    { id: 'ma60', label: 'MA60', title: '60일 이동평균선',
      plain: '최근 60거래일(약 석 달) 종가 평균입니다. 중기 추세선이라고 부릅니다. 20일선이 60일선 위에 있으면 상승 추세, 아래면 하락 추세로 보는 식으로 두 선을 함께 봅니다.' },
    { id: 'rsi14', label: 'RSI(14)', title: '상대강도지수 RSI(14)',
      plain: '최근 14일 동안 오른 힘과 내린 힘의 비율을 0~100으로 나타낸 지표입니다. 보통 70 이상은 "너무 많이 올라 단기 과열(과매수)", 30 이하는 "너무 많이 내려 단기 과매도"로 읽습니다. 과매도라고 바로 사라는 뜻은 아니고, "싸게 거래되는 구간일 수 있다"는 참고 신호입니다.' },
    { id: 'stoploss', label: '손절', title: '손절(Stop-Loss)',
      plain: '내가 생각한 근거가 틀렸을 때 손실을 정해진 크기에서 끊는 가격입니다. 예를 들어 10만원에 사고 -5%인 9만5천원을 손절가로 정하면, 그 아래로 내려갈 때 자동으로 정리됩니다. 초보일수록 "얼마 벌까"보다 "얼마까지 잃을까"를 먼저 정하는 게 계좌를 지킵니다.' },
    { id: 'takeprofit', label: '익절', title: '익절(Take-Profit)',
      plain: '목표한 이익에 도달했을 때 파는 가격입니다. 욕심을 조금 덜어내는 장치로, +10% 익절처럼 미리 정해두면 오르다가 다시 내려와 이익을 놓치는 일을 줄일 수 있습니다.' },
    { id: 'market', label: '시장가', title: '시장가 주문',
      plain: '지금 거래되는 가격으로 바로 사고파는 주문입니다. 확실히 체결되지만, 가격은 내가 고르지 못합니다. 급하게 사고팔 때 쓰고, 초보자는 화면의 현재가와 실제 체결가가 비슷한지 확인하세요.' },
    { id: 'limit', label: '지정가', title: '지정가 주문',
      plain: '내가 원하는 가격을 정해 걸어두는 주문입니다. 그 가격에 닿아야만 체결되므로 가격은 지킬 수 있지만, 오지 않으면 체결되지 않고 주문이 남습니다. 사고 싶은 가격이 확실할 때 씁니다.' },
    { id: 'compliance', label: '원칙 준수율', title: '원칙 준수율',
      plain: '내가 세운 매매 원칙(매수 전 손절가 설정, -7% 이내 정리, 물타기 금지)을 지킨 비율입니다. 수익률보다 이 숫자가 먼저 올라가야 실력이 붙습니다. 원칙을 어긴 매매도 태그로 남겨 복기에 씁니다.' },
    { id: 'volume', label: '거래량', title: '거래량',
      plain: '그날 사고팔린 주식 수입니다. 가격이 오를 때 거래량이 함께 늘면 힘이 실린 상승, 가격만 오르고 거래량이 줄면 힘이 약한 상승으로 읽습니다.' },
  ];

  function guide(sym) {
    const s = series(sym, '1Y', '1D');
    const out = {};
    if (!s) return out;
    const price = s.candles.length ? s.candles[s.candles.length - 1][4] : null;
    const ma = { ma5: lastNonNull(s.ma5), ma20: lastNonNull(s.ma20), ma60: lastNonNull(s.ma60) };
    const r = lastNonNull(s.rsi14);
    const gap = (v) => (price == null || !v) ? null : (price / v - 1) * 100;
    const L = { ma5: 'MA5', ma20: 'MA20', ma60: 'MA60' };
    for (const k of ['ma5', 'ma20', 'ma60']) {
      const v = ma[k], g = gap(v);
      if (v == null || g == null) out[k] = '데이터가 짧아 아직 계산되지 않았어요.';
      else if (Math.abs(g) < 0.15) out[k] = `현재가가 ${L[k]}(${fmt.num(v, digits(sym))}) 근처에 붙어 있어요 — 방향을 정하지 못한 자리입니다.`;
      else if (g > 0) out[k] = `현재가가 ${L[k]}(${fmt.num(v, digits(sym))})보다 ${g >= 0 ? '+' : ''}${g.toFixed(1)}% 위 — ` + (k === 'ma60' ? '중기 추세도 위쪽입니다.' : '최근 흐름은 살아있는 편이에요.');
      else out[k] = `현재가가 ${L[k]}(${fmt.num(v, digits(sym))})보다 ${g.toFixed(1)}% 아래 — ` + (k === 'ma60' ? '중기 추세는 아래쪽입니다.' : '단기 조정 중이에요.');
    }
    if (r == null) out.rsi14 = '데이터가 짧아 RSI를 계산할 수 없어요.';
    else if (r >= 70) out.rsi14 = `RSI ${r.toFixed(1)} — 70 이상 단기 과매수 구간이라 추격매수는 신중하게 보세요.`;
    else if (r <= 30) out.rsi14 = `RSI ${r.toFixed(1)} — 30 이하 단기 과매도 구간, 반등 가능성을 참고만 하세요.`;
    else if (r >= 55) out.rsi14 = `RSI ${r.toFixed(1)} — 매수세가 조금 우세한 중립 구간입니다.`;
    else if (r <= 45) out.rsi14 = `RSI ${r.toFixed(1)} — 매도세가 조금 우세한 중립 구간입니다.`;
    else out.rsi14 = `RSI ${r.toFixed(1)} — 힘의 균형이 팽팽한 중립 구간입니다.`;
    if (price == null) {
      out.stoploss = '시세가 없어 손절가를 계산할 수 없어요.';
      out.takeprofit = '시세가 없어 익절가를 계산할 수 없어요.';
      out.market = '시세가 없어 체결 기준가를 알 수 없어요.';
      out.limit = '시세가 없어 지정가를 잡을 수 없어요.';
    } else {
      out.stoploss = `현재가 ${fmt.num(price, digits(sym))} 기준 -5%는 ${fmt.num(price * 0.95, digits(sym))}, -7%는 ${fmt.num(price * 0.93, digits(sym))}입니다. 이 가격을 매수 전에 정해두면 손실이 커지는 걸 막을 수 있어요.`;
      out.takeprofit = `현재가 ${fmt.num(price, digits(sym))} 기준 +10%는 ${fmt.num(price * 1.10, digits(sym))}, +20%는 ${fmt.num(price * 1.20, digits(sym))}입니다.`;
      out.market = `지금 바로 사면 현재가 ${fmt.num(price, digits(sym))} 근처에서 체결됩니다(모의).`;
      out.limit = `예: ${fmt.num(price * 0.98, digits(sym))}에 지정가 매수를 걸면 현재가보다 2% 낮은 가격까지 내려올 때 체결됩니다. 오지 않으면 계속 미체결로 남습니다.`;
    }
    const m5 = ma.ma5, m20 = ma.ma20, m60 = ma.ma60;
    if (m5 == null || m20 == null || m60 == null) out.compliance = '이평선 배열을 계산할 만큼 데이터가 충분하지 않아요.';
    else if (m5 > m20 && m20 > m60) out.compliance = '지금 이 종목은 정배열(5일 > 20일 > 60일) — 상승 추세가 이어지는 구간입니다.';
    else if (m5 < m20 && m20 < m60) out.compliance = '지금 이 종목은 역배열(5일 < 20일 < 60일) — 하락 추세가 이어지는 구간입니다.';
    else out.compliance = '지금 이 종목은 이평선이 엇갈린 혼조 구간 — 추세가 아직 정해지지 않았습니다.';
    const v = lastNonNull((series(sym, '1M', '1D') || {}).candles?.map(c => c[5]) || []);
    out.volume = v ? `최근 거래량은 ${fmt.vol(v)}주 수준입니다. 가격과 함께 움직이는지 보세요.` : '거래량 데이터가 없어요.';
    return out;
  }

  /* ───────────── 저장소 ───────────── */
  function blank(id) {
    return {
      v: 2,
      owner: id || null,
      account: { cash: SEED, initial: SEED, createdAt: Date.now() },
      positions: [], orders: [], trades: [], journal: [], alerts: [],
      seq: 1,
      /* simOn(연습 시세 흐름)은 실제 종가 그대로 보이도록 기본 OFF. freeMode(야간·주말 자유 연습)도 기본 OFF. */
      settings: { autoRefresh: 'manual', simOn: false, showMA60: true, freeMode: false, realDefault: true },
      tm: null,
    };
  }

  let state = null;
  let family = null;

  const accById = id => ACCOUNTS.find(a => a.id === id) || null;
  const accKey = id => (accById(id) || accById(DEFAULT_ACCOUNT)).key;

  function readJson(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { console.warn('저장된 기록을 읽지 못했습니다', key, e); return null; }
  }
  function writeJson(key, obj) {
    try { localStorage.setItem(key, JSON.stringify(obj)); return true; }
    catch (e) { console.warn('저장 실패', key, e); return false; }
  }

  /* 4자리 잠금 PIN — 가족끼리 쓰는 간단한 잠금입니다(금고 수준의 보안은 아닙니다) */
  function pinHash(id, pin) {
    let h = 2166136261 ^ 0x5f3a;
    const s = 'kospi/' + id + '/' + pin;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36);
  }

  function loadFamily() {
    const f = readJson(FAMILY_KEY);
    family = (f && typeof f === 'object') ? f : { v: 1, active: DEFAULT_ACCOUNT, pins: {} };
    if (!family.pins || typeof family.pins !== 'object') family.pins = {};
    if (!accById(family.active)) family.active = DEFAULT_ACCOUNT;
    return family;
  }
  function saveFamily() { if (family) writeJson(FAMILY_KEY, family); }
  const hasPin = id => !!(family && family.pins && family.pins[id]);
  function checkPin(id, pin) {
    if (!hasPin(id)) return true;
    return family.pins[id] === pinHash(id, String(pin || ''));
  }
  function setPin(id, pin) {
    if (!/^\d{4}$/.test(String(pin || ''))) return { ok: false, msg: '숫자 4자리를 입력해 주세요.' };
    if (!accById(id)) return { ok: false, msg: '없는 계정입니다.' };
    family.pins[id] = pinHash(id, String(pin));
    saveFamily();
    return { ok: true };
  }
  function clearPin(id, pin) {
    if (!hasPin(id)) return { ok: true };
    if (!checkPin(id, pin)) return { ok: false, msg: 'PIN이 맞지 않습니다.' };
    delete family.pins[id];
    saveFamily();
    return { ok: true };
  }

  function stateFrom(raw, id) {
    if (!raw || typeof raw !== 'object' || !raw.account) return null;
    const s = Object.assign(blank(id), raw);
    s.v = 2;
    s.owner = id;
    s.settings = Object.assign(blank(id).settings, raw.settings || {});
    /* 2026-12-01 업데이트: '연습 흐름' 기본값이 OFF로 바뀌었다.
       예전 저장소에 켜진 채로 남아 있으면 한 번만 꺼서, 실제 종가·실제 차트와 똑같이 보이게 한다.
       (이후 사용자가 설정에서 다시 켜면 realDefault 표시가 있으므로 그 선택은 유지된다.) */
    if (!raw.settings || raw.settings.realDefault !== true) {
      s.settings.simOn = false;
      s.settings.realDefault = true;
    }
    for (const k of ['positions', 'orders', 'trades', 'journal', 'alerts']) {
      if (!Array.isArray(s[k])) s[k] = [];
    }
    if (typeof s.seq !== 'number' || !isFinite(s.seq)) s.seq = 1;
    return s;
  }

  function loadAccount(id) {
    const s = stateFrom(readJson(accKey(id)), id);
    if (s) return s;
    const fresh = blank(id);
    writeJson(accKey(id), fresh);
    return fresh;
  }

  function save() {
    if (!state) return false;
    return writeJson(accKey(state.owner || (family && family.active) || DEFAULT_ACCOUNT), state);
  }

  function initStorage() {
    loadFamily();
    // 옛 단일 계정 데이터는 '아빠' 계정으로 이어받는다 (원본 키는 지우지 않고 남겨 둔다)
    const legacy = readJson(LEGACY_KEY);
    if (legacy && legacy.account && !readJson(accKey('dad'))) {
      legacy.owner = 'dad';
      legacy.v = 2;
      writeJson(accKey('dad'), legacy);
    }
    // 네 계정 모두 자리를 만들어 두어 랭킹에 처음부터 보이게 한다
    for (const a of ACCOUNTS) if (!readJson(a.key)) writeJson(a.key, blank(a.id));
    state = loadAccount(family.active);
    save();
    return state;
  }

  function setAccount(id) {
    const a = accById(id);
    if (!a) return { ok: false, msg: '없는 계정입니다.' };
    if (state) save();
    state = loadAccount(id);
    family.active = id;
    saveFamily();
    save();
    return { ok: true, account: a };
  }

  function activeAccount() {
    return accById((family && family.active) || DEFAULT_ACCOUNT) || ACCOUNTS[1];
  }

  function resetAccount() {
    const keep = { journal: state.journal, settings: state.settings, owner: state.owner };
    state = blank(keep.owner);
    state.journal = keep.journal || [];
    state.settings = keep.settings;
    save();
  }

  const nextId = () => state.seq++;

  /* ───────────── 실제 장 시간 (Asia/Seoul) ─────────────
     - 정규장: 평일 09:00 ~ 15:30 (15:30 은 마감으로 본다)
     - 그 외(장전·장마감·주말·공휴일)는 '장마감' → 시장가 즉시 체결 대신 예약 주문으로 접수
     - 연습용 예외: 기록 → 설정의 '야간·주말 자유 연습 모드'를 켜야만 장 시간을 무시한다(기본 OFF)
     - 설날·추석 등 음력 연휴는 아직 반영하지 않았다(고정 공휴일만). */
  const MARKET = { tz: 'Asia/Seoul', openMin: 9 * 60, closeMin: 15 * 60 + 30, caption: '정규장 평일 09:00~15:30' };

  /* KRX가 쉬는 고정 날짜 공휴일 (월-일) */
  const KR_HOLIDAYS = new Set(['01-01', '03-01', '05-05', '06-06', '08-15', '10-03', '10-09', '12-25']);
  const WD_KO = { Sun: '일', Mon: '월', Tue: '화', Wed: '수', Thu: '목', Fri: '금', Sat: '토' };

  function kstParts(ts) {
    const d = ts instanceof Date ? ts : new Date(ts);
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: MARKET.tz, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', weekday: 'short', hour12: false,
    }).formatToParts(d);
    const g = t => (parts.find(p => p.type === t) || {}).value;
    const hh = Number(g('hour')) % 24;
    const mm = Number(g('minute'));
    const y = Number(g('year')), mo = Number(g('month')), da = Number(g('day'));
    return {
      y, m: mo, d: da, hh, mm, mins: hh * 60 + mm, wd: g('weekday'),
      key: `${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`,
    };
  }

  const isTradingDay = p => !['Sat', 'Sun'].includes(p.wd) && !KR_HOLIDAYS.has(p.key);

  /* 다음 정규장 개장 시각 (오늘 이미 개장했으면 다음 거래일 09:00) */
  function nextOpenAt(now = new Date()) {
    const base = now instanceof Date ? now : new Date(now);
    for (let i = 0; i < 40; i++) {
      const p = kstParts(new Date(base.getTime() + i * 86400000));
      if (!isTradingDay(p)) continue;
      if (i === 0 && p.mins >= MARKET.openMin) continue;
      const at = new Date(Date.UTC(p.y, p.m - 1, p.d, Math.floor(MARKET.openMin / 60), MARKET.openMin % 60) - 9 * 3600000);
      return { at, iso: at.toISOString(), label: `${p.m}/${p.d}(${WD_KO[p.wd]}) 09:00` };
    }
    return null;
  }

  function marketStatus(now = new Date()) {
    const p = kstParts(now);
    const weekend = ['Sat', 'Sun'].includes(p.wd);
    const holiday = KR_HOLIDAYS.has(p.key);
    const inHours = p.mins >= MARKET.openMin && p.mins < MARKET.closeMin;
    const open = !weekend && !holiday && inHours;
    let reason = '';
    if (!open) {
      if (weekend) reason = '주말 휴장';
      else if (holiday) reason = '공휴일 휴장';
      else if (p.mins < MARKET.openMin) reason = '개장 전 (09:00 이전)';
      else reason = '정규장 마감 (15:30 이후)';
    }
    return {
      open, label: open ? '장중' : '장마감', caption: MARKET.caption, reason,
      kst: p, next: open ? null : nextOpenAt(now),
    };
  }

  /* 실제로 지금 체결이 가능한가 — 장중이거나, 사용자가 자유 연습 모드를 켠 경우 */
  function tradeable(now = new Date()) {
    if (marketStatus(now).open) return true;
    return !!(state && state.settings && state.settings.freeMode);
  }

  function alert(level, sym, message) {
    state.alerts.unshift({ id: nextId(), level, symbol: sym || null, message, at: Date.now() });
    state.alerts = state.alerts.slice(0, 120);
  }

  /* ───────────── 시세 ───────────── */
  const live = {};             // sym -> {price, prevClose, time, source}
  const drift = {};            // sym -> 연습 흐름 변동률
  const volCache = {};

  function realizedVol(sym) {
    if (volCache[sym] != null) return volCache[sym];
    const s = info(sym);
    if (!s || !s.candles || s.candles.length < 20) return volCache[sym] = 0.012;
    const cl = s.candles.map(c => c[4]).slice(-21);
    const rets = [];
    for (let i = 1; i < cl.length; i++) rets.push(Math.log(cl[i] / cl[i - 1]));
    const m = rets.reduce((a, b) => a + b, 0) / rets.length;
    const v = Math.sqrt(rets.reduce((a, b) => a + (b - m) ** 2, 0) / rets.length);
    return volCache[sym] = Math.min(0.06, Math.max(0.004, v));
  }

  function baseQuote(sym) {
    const s = info(sym);
    if (!s || !s.candles || !s.candles.length) return null;
    const last = s.candles[s.candles.length - 1];
    const prev = s.candles.length > 1 ? s.candles[s.candles.length - 2] : last;
    return { s, last, prevClose: prev[4] };
  }

  function quote(sym) {
    const b = baseQuote(sym);
    if (!b) return null;
    const { s, last, prevClose } = b;
    const lv = live[sym];
    const d = drift[sym] || 0;
    const price = lv ? lv.price : (state.settings.simOn ? last[4] * (1 + d) : last[4]);
    const pc = lv ? lv.prevClose : prevClose;
    const change = price - pc;
    return {
      sym, name: s.name, code: s.code, kind: s.kind,
      price, prevClose: pc, change, changePct: pc ? change / pc * 100 : null,
      dayOpen: lv ? price : last[1], dayHigh: last[2], dayLow: last[3],
      volume: last[5], baseClose: last[4], baseDate: DATA.meta.dataDate,
      simulated: !!state.settings.simOn && !lv,
      live: !!lv, liveSource: lv ? lv.source : null, liveAt: lv ? lv.time : null,
    };
  }

  function allQuotes() {
    const out = {};
    for (const s of DATA.symbols) out[s.sym] = quote(s.sym);
    return out;
  }

  function simTick() {
    if (!state.settings.simOn) return false;
    let moved = false;
    for (const s of DATA.symbols) {
      if (live[s.sym]) continue;
      const sig = realizedVol(s.sym);
      const g = (Math.random() * 2 - 1) * sig * 0.55;
      let d = (drift[s.sym] || 0) * 0.996 + g;
      d = Math.max(-0.09, Math.min(0.09, d));
      drift[s.sym] = d;
      moved = true;
    }
    return moved;
  }

  function setLive(sym, price, prevClose, source) {
    live[sym] = { price, prevClose: prevClose || price, time: Date.now(), source: source || '실시간' };
  }

  /* ───────────── 수수료·체결 ───────────── */
  const feeOf = (amount, side) => ({
    commission: Math.max(0, amount * FEE.commission),
    tax: side === 'SELL' ? amount * FEE.tax : 0,
  });

  function position(sym) { return state.positions.find(p => p.symbol === sym) || null; }

  function totalEquity(obj) {
    const o = obj || state;
    let eq = o.account.cash;
    for (const p of o.positions) {
      const q = quote(p.symbol);
      const price = q ? q.price : p.avg;
      eq += price * p.qty;
    }
    return eq;
  }
  const equityOf = totalEquity;

  function positionView(p) {
    const q = quote(p.symbol);
    const price = q ? q.price : p.avg;
    const value = price * p.qty;
    const cost = p.avg * p.qty;
    const pnl = value - cost;
    return {
      ...p, price, value, cost, pnl, pnlPct: cost ? pnl / cost * 100 : 0,
      slPct: p.sl ? (p.sl / p.avg - 1) * 100 : null,
      tpPct: p.tp ? (p.tp / p.avg - 1) * 100 : null,
    };
  }

  const TAGS = ['원칙 매수', '원칙 손절', '뉴스 매매', '추격/뇌동매매', '물타기 주의'];

  function buy(sym, qty, price, opts = {}) {
    const q = quote(sym);
    if (!q) return { ok: false, msg: '종목 정보를 찾을 수 없습니다.' };
    if (isIndex(sym) || isFx(sym)) return { ok: false, msg: '지수·환율은 모의 매매 대상이 아닙니다. 개별 종목을 골라주세요.' };
    qty = Math.floor(qty);
    if (!qty || qty < 1) return { ok: false, msg: '수량을 1주 이상 입력하세요.' };
    const amount = price * qty;
    const fee = feeOf(amount, 'BUY');
    const need = amount + fee.commission;
    if (need > state.account.cash + 0.5) return { ok: false, msg: '현금이 부족합니다. 필요 ' + fmt.won(need) + ' / 보유 ' + fmt.won(state.account.cash) };

    const pos = position(sym);
    const violations = [];
    const tags = [];
    if (!opts.sl) violations.push('손절가 미설정');
    if (pos && price < pos.avg) { violations.push('물타기'); tags.push('물타기 주의'); }
    if (opts.sl) tags.push('원칙 매수');
    for (const t of (opts.tags || [])) if (!tags.includes(t)) tags.push(t);

    state.account.cash -= need;
    const id = nextId();
    const trade = {
      id, symbol: sym, name: q.name, side: 'BUY', qty, price, amount,
      fee: fee.commission, tax: 0, pnl: null, pnlPct: null,
      reason: opts.reason || (opts.limit ? '지정가 매수' : '시장가 매수'),
      at: Date.now(), tags, hadSL: !!opts.sl, compliant: violations.length === 0,
      violations, note: opts.note || '',
    };
    state.trades.unshift(trade);

    if (pos) {
      const newQty = pos.qty + qty;
      pos.avg = (pos.avg * pos.qty + amount) / newQty;
      pos.qty = newQty;
      if (opts.sl) pos.sl = opts.sl;
      if (opts.tp) pos.tp = opts.tp;
      pos.updatedAt = Date.now();
    } else {
      state.positions.push({
        symbol: sym, name: q.name, qty, avg: price, sl: opts.sl || null, tp: opts.tp || null,
        openedAt: Date.now(), tags, memo: opts.note || '',
      });
    }
    alert('buy', sym, `${q.name} ${fmt.num(qty)}주 매수 체결 · ${fmt.won(price)}` + (opts.sl ? ` (손절 ${fmt.price(opts.sl, sym)})` : ' · 손절가 미설정'));
    save();
    return { ok: true, trade };
  }

  function sell(sym, qty, price, opts = {}) {
    const q = quote(sym);
    const pos = position(sym);
    if (!q || !pos) return { ok: false, msg: '보유 중인 종목이 아닙니다.' };
    qty = Math.floor(qty);
    if (!qty || qty < 1) return { ok: false, msg: '수량을 1주 이상 입력하세요.' };
    if (qty > pos.qty) return { ok: false, msg: `보유 수량(${fmt.num(pos.qty)}주)보다 많이 팔 수 없습니다.` };

    const amount = price * qty;
    const fee = feeOf(amount, 'SELL');
    const net = amount - fee.commission - fee.tax;
    const pnl = (price - pos.avg) * qty - fee.commission - fee.tax;
    const pnlPct = pos.avg ? (price / pos.avg - 1) * 100 : 0;

    const violations = [];
    const tags = [];
    if (!pos.sl) violations.push('손절가 미설정 매수');
    if (pnlPct <= -7 && !String(opts.reason || '').includes('손절')) violations.push('-7% 초과 손실 방치');
    if (pos.sl && pnlPct < -3) tags.push('원칙 손절');
    for (const t of (opts.tags || [])) if (!tags.includes(t)) tags.push(t);

    state.account.cash += net;
    pos.qty -= qty;
    const id = nextId();
    const trade = {
      id, symbol: sym, name: q.name, side: 'SELL', qty, price, amount,
      fee: fee.commission, tax: fee.tax, pnl, pnlPct,
      reason: opts.reason || '시장가 매도', at: Date.now(),
      tags, hadSL: !!pos.sl, compliant: violations.length === 0, violations, note: opts.note || '',
    };
    state.trades.unshift(trade);
    if (pos.qty <= 0) state.positions = state.positions.filter(p => p.symbol !== sym);
    alert('sell', sym, `${q.name} ${fmt.num(qty)}주 매도 체결 · ${fmt.won(price)} (손익 ${fmt.signed(Math.round(pnl))}원, ${fmt.pct(pnlPct)})`);
    save();
    return { ok: true, trade };
  }

  function placeLimit(sym, side, qty, limit, opts = {}) {
    const q = quote(sym);
    if (!q) return { ok: false, msg: '종목 정보를 찾을 수 없습니다.' };
    if (isIndex(sym) || isFx(sym)) return { ok: false, msg: '지수·환율은 주문할 수 없습니다.' };
    qty = Math.floor(qty);
    if (!qty || qty < 1) return { ok: false, msg: '수량을 1주 이상 입력하세요.' };
    if (!limit || limit <= 0) return { ok: false, msg: '지정가를 입력하세요.' };
    if (side === 'SELL') {
      const pos = position(sym);
      if (!pos || pos.qty < qty) return { ok: false, msg: '보유 수량이 부족합니다.' };
    } else {
      const need = limit * qty * (1 + FEE.commission);
      if (need > state.account.cash + 0.5) return { ok: false, msg: '현금이 부족합니다.' };
    }
    if (!opts.sl && side === 'BUY') return { ok: false, msg: '매수 전에 손절가를 먼저 정해주세요.' };
    const order = {
      id: nextId(), symbol: sym, name: q.name, side, qty, type: 'LIMIT', limit,
      status: 'OPEN', createdAt: Date.now(), sl: opts.sl || null, tp: opts.tp || null,
      tags: opts.tags || [], hadSL: !!opts.sl,
    };
    state.orders.unshift(order);
    alert('order', sym, `${q.name} ${fmt.num(qty)}주 ${side === 'BUY' ? '매수' : '매도'} 지정가 ${fmt.price(limit, sym)} 접수 (미체결)`);
    save();
    return { ok: true, order };
  }

  /* 시장가 주문 — 장중이면 바로 체결, 장마감이면 예약 주문으로 미체결 목록에 접수 */
  function placeMarket(sym, side, qty, opts = {}) {
    const q = quote(sym);
    if (!q) return { ok: false, msg: '종목 정보를 찾을 수 없습니다.' };
    if (isIndex(sym) || isFx(sym)) return { ok: false, msg: '지수·환율은 주문할 수 없습니다.' };
    qty = Math.floor(qty);
    if (!qty || qty < 1) return { ok: false, msg: '수량을 1주 이상 입력하세요.' };

    if (tradeable()) {
      return side === 'BUY'
        ? buy(sym, qty, q.price, { sl: opts.sl || null, tp: opts.tp || null, tags: opts.tags || [] })
        : sell(sym, qty, q.price, { tags: opts.tags || [] });
    }

    /* ── 장마감 → 다음 장 시작 때 체결될 예약 주문 ── */
    if (side === 'BUY') {
      const need = q.price * qty * (1 + FEE.commission);
      if (need > state.account.cash + 0.5) {
        return { ok: false, msg: '현금이 부족합니다. 필요 ' + fmt.won(need) + ' / 보유 ' + fmt.won(state.account.cash) };
      }
    } else {
      const pos = position(sym);
      if (!pos || pos.qty < qty) return { ok: false, msg: '보유 수량이 부족합니다.' };
    }
    const ms = marketStatus();
    const order = {
      id: nextId(), symbol: sym, name: q.name, side, qty, type: 'MARKET', limit: q.price, refPrice: q.price,
      status: 'OPEN', reserved: true, reservedAt: Date.now(), fillAt: ms.next ? ms.next.iso : null,
      createdAt: Date.now(), sl: opts.sl || null, tp: opts.tp || null,
      tags: opts.tags || [], hadSL: !!opts.sl,
    };
    state.orders.unshift(order);
    alert('order', sym, `${q.name} ${fmt.num(qty)}주 ${side === 'BUY' ? '매수' : '매도'} 예약 주문 접수 (${ms.next ? ms.next.label + ' 장 시작 시 체결 대기' : '다음 장 시작 시 체결 대기'})`);
    save();
    return { ok: true, order, reserved: true, market: ms };
  }

  function cancelOrder(id) {
    const o = state.orders.find(x => x.id === id && x.status === 'OPEN');
    if (!o) return { ok: false, msg: '이미 처리된 주문입니다.' };
    o.status = 'CANCELED';
    o.canceledAt = Date.now();
    alert('order', o.symbol, `${o.name} 지정가 주문 취소`);
    save();
    return { ok: true };
  }

  function evaluateOrdersAndStops(now = new Date()) {
    const filled = [];
    /* 장마감(자유 연습 모드 아님)에는 아무 주문도 체결되지 않는다.
       예약 주문·지정가·손절/익절 모두 다음 정규장이 열린 뒤에 처리된다. */
    if (!tradeable(now)) return filled;
    for (const o of state.orders) {
      if (o.status !== 'OPEN') continue;
      const q = quote(o.symbol);
      if (!q) continue;
      if (o.type === 'MARKET' || o.reserved) {
        const r = o.side === 'BUY'
          ? buy(o.symbol, o.qty, q.price, { sl: o.sl, tp: o.tp, reason: '예약 주문 체결(장 시작)', tags: o.tags })
          : sell(o.symbol, o.qty, q.price, { reason: '예약 주문 체결(장 시작)', tags: o.tags });
        if (r.ok) {
          o.status = 'FILLED'; o.filledAt = Date.now(); o.filledPrice = q.price;
          filled.push(o);
        } else {
          o.status = 'REJECTED'; o.rejectedAt = Date.now(); o.rejectMsg = r.msg;
          alert('order', o.symbol, `${o.name} ${fmt.num(o.qty)}주 예약 주문이 체결되지 않았습니다 — ${r.msg}`);
        }
        continue;
      }
      if (o.side === 'BUY' && q.price <= o.limit) {
        const r = buy(o.symbol, o.qty, o.limit, { sl: o.sl, tp: o.tp, reason: '지정가 매수 체결', tags: o.tags });
        if (r.ok) { o.status = 'FILLED'; o.filledAt = Date.now(); o.filledPrice = o.limit; filled.push(o); }
      } else if (o.side === 'SELL' && q.price >= o.limit) {
        const r = sell(o.symbol, o.qty, o.limit, { reason: '지정가 매도 체결', tags: o.tags });
        if (r.ok) { o.status = 'FILLED'; o.filledAt = Date.now(); o.filledPrice = o.limit; filled.push(o); }
      }
    }
    for (const p of [...state.positions]) {
      const q = quote(p.symbol);
      if (!q) continue;
      if (p.sl && q.price <= p.sl) {
        sell(p.symbol, p.qty, p.sl, { reason: '손절 자동체결' });
        filled.push({ auto: 'SL', symbol: p.symbol });
      } else if (p.tp && q.price >= p.tp) {
        sell(p.symbol, p.qty, p.tp, { reason: '익절 자동체결' });
        filled.push({ auto: 'TP', symbol: p.symbol });
      }
    }
    if (filled.length) save();
    return filled;
  }

  /* 미체결·예약 주문을 사람이 읽기 쉽게 */
  function openOrders() {
    return (state.orders || []).filter(o => o.status === 'OPEN');
  }

  function setRisk(sym, sl, tp) {
    const p = position(sym);
    if (!p) return { ok: false, msg: '보유 중인 종목이 아닙니다.' };
    p.sl = sl || null; p.tp = tp || null; p.updatedAt = Date.now();
    if (sl) p.tags = Array.from(new Set([...(p.tags || []), '원칙 매수']));
    alert('risk', sym, `${p.name} 손절 ${sl ? fmt.price(sl, sym) : '없음'} · 익절 ${tp ? fmt.price(tp, sym) : '없음'} 로 수정`);
    save();
    return { ok: true };
  }

  /* ───────────── 통계 ───────────── */
  function statsOf(obj) {
    const o = obj || state;
    const trades = o.trades || [];
    const sells = trades.filter(t => t.side === 'SELL');
    const wins = sells.filter(t => (t.pnl || 0) > 0);
    const realized = sells.reduce((a, t) => a + (t.pnl || 0), 0);
    const evalTrades = trades.filter(t => t.compliant != null);
    const compliant = evalTrades.filter(t => t.compliant).length;
    const tagRows = TAGS.map(tag => {
      const rows = trades.filter(t => (t.tags || []).includes(tag));
      const srows = rows.filter(t => t.side === 'SELL');
      const w = srows.filter(t => (t.pnl || 0) > 0).length;
      return {
        tag, count: rows.length, sells: srows.length, wins: w,
        winrate: srows.length ? w / srows.length * 100 : null,
        pnl: srows.reduce((a, t) => a + (t.pnl || 0), 0),
      };
    });
    const pos = (o.positions || []).map(positionView);
    const evalPnl = pos.reduce((a, p) => a + p.pnl, 0);
    const equity = totalEquity(o);
    const initial = (o.account && o.account.initial) || SEED;
    return {
      equity, cash: o.account.cash, initial,
      evalPnl, realized,
      totalReturn: (equity / initial - 1) * 100,
      pos, sells: sells.length, wins: wins.length,
      winrate: sells.length ? wins.length / sells.length * 100 : null,
      evaluated: evalTrades.length, compliant,
      compliancePct: evalTrades.length ? compliant / evalTrades.length * 100 : null,
      tags: tagRows,
      tradeCount: trades.length,
    };
  }

  function stats() { return statsOf(state); }

  /* 가족 랭킹용 — 다른 계정은 저장소에서 읽기만 한다(수정하지 않음) */
  function familySummary() {
    const rows = ACCOUNTS.map(a => {
      const isCurrent = !!(state && state.owner === a.id);
      const obj = isCurrent ? state : stateFrom(readJson(a.key), a.id);
      const src = obj || blank(a.id);
      const st = statsOf(src);
      return {
        id: a.id, name: a.name, emoji: a.emoji,
        equity: st.equity, initial: st.initial,
        profit: st.equity - st.initial,
        returnPct: st.initial ? (st.equity / st.initial - 1) * 100 : 0,
        compliancePct: st.compliancePct,
        trades: st.tradeCount,
        positions: (src.positions || []).length,
        hasPin: hasPin(a.id),
        isActive: isCurrent,
      };
    });
    rows.sort((x, y) => (y.equity - x.equity) || (y.returnPct - x.returnPct));
    rows.forEach((r, i) => { r.rank = i + 1; });
    return rows;
  }

  function addJournal({ symbol, kind, title, memo, tags }) {
    const j = {
      id: nextId(), symbol: symbol || null, kind: kind || '복기', title: title || '',
      memo: memo || '', tags: tags || [], at: Date.now(),
    };
    state.journal.unshift(j);
    save();
    return j;
  }
  function removeJournal(id) {
    state.journal = state.journal.filter(j => j.id !== id);
    save();
  }

  /* ───────────── 손절 vs 물타기 계산기 ───────────── */
  function stopVsAverage(lossPct = -20, addRatio = 1) {
    const l = Math.min(0.9, Math.max(0.01, Math.abs(Number(lossPct) || 20) / 100));
    const add = Math.min(5, Math.max(0, Number(addRatio) || 0));
    const table = [5, 10, 20, 30, 50].map(p => ({ loss: -p, need: (1 / (1 - p / 100) - 1) * 100 }));
    const now = 1 - l;
    const needNoAdd = (1 / now - 1) * 100;
    const shares = 1 + add;
    const cost = 1 + add * now;
    const avg = cost / shares;
    const needAdd = (avg / now - 1) * 100;
    const risk = [0.1, 0.25, 0.4].map(drop => {
      const p = now * (1 - drop);
      return {
        drop: -drop * 100, index: p * 100,
        noAdd: (p - 1) * 100, withAdd: (p * shares / cost - 1) * 100,
      };
    });
    return {
      lossPct: -l * 100, addRatio: add, now: now * 100,
      table, needNoAdd, avg: avg * 100, needAdd,
      extraCash: add * now * 100, risk,
      verdict: `물타기 ${add.toFixed(1)}배로 평균단가를 ${(avg * 100).toFixed(1)}까지 낮추면 본전까지 ${needAdd.toFixed(1)}%만 오르면 되지만, 그만큼 하락이 이어질 때 손실이 커집니다. ` +
        `손절은 ${(-l * 100).toFixed(1)}%에서 손실을 확정하는 대신 남은 ${(now * 100).toFixed(0)}%로 ${needNoAdd.toFixed(1)}%를 만들면 본전입니다. ` +
        '초보 구간에서는 "본전을 빨리 만들기"보다 "더 잃지 않기"가 먼저입니다.',
    };
  }

  /* ───────────── 타임머신(과거 리플레이) ───────────── */
  const TM_WARMUP = 60;

  function tmAvailable(sym) {
    const s = info(sym);
    return !!(s && s.candles && s.candles.length > TM_WARMUP + 10);
  }

  function tmStart(sym) {
    if (!tmAvailable(sym)) return { ok: false, msg: '이 종목은 리플레이할 만큼 과거 데이터가 충분하지 않습니다.' };
    const s = info(sym);
    state.tm = {
      symbol: sym, name: s.name, warmup: TM_WARMUP, cursor: TM_WARMUP - 1,
      cash: SEED, initial: SEED, pos: null, trades: [], log: [], finished: false,
      startedAt: Date.now(), total: s.candles.length,
    };
    tmLog(`${fmt.date(s.candles[TM_WARMUP - 1][0], true)}부터 시작합니다. 연습 계좌 ${fmt.won(SEED)} — 다음 날 버튼으로 하루씩 넘겨보세요.`, 'info');
    save();
    return { ok: true };
  }

  function tmLog(message, level = 'info') {
    if (!state.tm) return;
    state.tm.log.unshift({ id: nextId(), message, level, at: Date.now() });
    state.tm.log = state.tm.log.slice(0, 60);
  }

  function tmLast() {
    const tm = state.tm;
    if (!tm) return null;
    const s = info(tm.symbol);
    return s.candles[tm.cursor];
  }

  function tmOrder(side, qty, sl, tp) {
    const tm = state.tm;
    if (!tm || tm.finished) return { ok: false, msg: '진행 중인 리플레이가 없습니다.' };
    const c = tmLast();
    const price = c[4];
    qty = Math.floor(qty);
    if (!qty || qty < 1) return { ok: false, msg: '수량을 1주 이상 입력하세요.' };
    if (side === 'BUY') {
      const need = price * qty * (1 + FEE.commission);
      if (need > tm.cash + 0.5) return { ok: false, msg: '연습 계좌 현금이 부족합니다.' };
      if (!sl) return { ok: false, msg: '매수 전에 손절가를 정해보세요. (연습에서도 원칙은 같습니다)' };
      tm.cash -= need;
      if (tm.pos) {
        const nq = tm.pos.qty + qty;
        tm.pos.avg = (tm.pos.avg * tm.pos.qty + price * qty) / nq;
        tm.pos.qty = nq;
        tm.pos.sl = sl; tm.pos.tp = tp || tm.pos.tp;
      } else {
        tm.pos = { qty, avg: price, sl, tp: tp || null };
      }
      tmLog(`${fmt.date(c[0])} 종가 ${fmt.price(price, tm.symbol)}에 ${fmt.num(qty)}주 매수 · 손절 ${fmt.price(sl, tm.symbol)}`, 'buy');
    } else {
      if (!tm.pos || tm.pos.qty < qty) return { ok: false, msg: '보유 수량이 부족합니다.' };
      const amount = price * qty;
      const fee = feeOf(amount, 'SELL');
      const net = amount - fee.commission - fee.tax;
      const pnl = (price - tm.pos.avg) * qty - fee.commission - fee.tax;
      tm.cash += net;
      tm.trades.push({ side: 'SELL', qty, price, pnl, at: c[0], day: fmt.date(c[0]) });
      tm.pos.qty -= qty;
      if (tm.pos.qty <= 0) tm.pos = null;
      tmLog(`${fmt.date(c[0])} 종가 ${fmt.price(price, tm.symbol)}에 ${fmt.num(qty)}주 매도 · 손익 ${fmt.signed(Math.round(pnl))}원`, 'sell');
    }
    save();
    return { ok: true, price };
  }

  function tmAdvance(days = 1) {
    const tm = state.tm;
    if (!tm) return { ok: false, msg: '진행 중인 리플레이가 없습니다.' };
    if (tm.finished) return { ok: false, msg: '이미 끝난 리플레이입니다.' };
    const s = info(tm.symbol);
    let moved = 0;
    for (let i = 0; i < days; i++) {
      if (tm.cursor + 1 >= s.candles.length) break;
      tm.cursor++;
      moved++;
      const c = s.candles[tm.cursor];
      const day = fmt.date(c[0]);
      if (tm.pos) {
        const p = tm.pos;
        if (p.sl && c[3] <= p.sl) {
          const fee = feeOf(p.sl * p.qty, 'SELL');
          const pnl = (p.sl - p.avg) * p.qty - fee.commission - fee.tax;
          tm.cash += p.sl * p.qty - fee.commission - fee.tax;
          tm.trades.push({ side: 'SELL', qty: p.qty, price: p.sl, pnl, at: c[0], day, auto: 'SL' });
          tmLog(`${day} 장중 저가가 손절가 ${fmt.price(p.sl, tm.symbol)}에 닿아 자동 손절 · 손익 ${fmt.signed(Math.round(pnl))}원`, 'stop');
          tm.pos = null;
        } else if (p.tp && c[2] >= p.tp) {
          const fee = feeOf(p.tp * p.qty, 'SELL');
          const pnl = (p.tp - p.avg) * p.qty - fee.commission - fee.tax;
          tm.cash += p.tp * p.qty - fee.commission - fee.tax;
          tm.trades.push({ side: 'SELL', qty: p.qty, price: p.tp, pnl, at: c[0], day, auto: 'TP' });
          tmLog(`${day} 장중 고가가 익절가 ${fmt.price(p.tp, tm.symbol)}에 닿아 자동 익절 · 손익 ${fmt.signed(Math.round(pnl))}원`, 'take');
          tm.pos = null;
        }
      }
    }
    if (moved > 0) {
      const c = tmLast();
      tmLog(`${fmt.date(c[0], true)} — 종가 ${fmt.price(c[4], tm.symbol)} (${fmt.pct((c[4] / c[1] - 1) * 100)})`, 'day');
      if (tm.cursor + 1 >= s.candles.length) {
        tm.finished = true;
        tmLog('마지막 봉까지 왔습니다. 리플레이를 마무리하고 결과를 확인하세요.', 'info');
      }
    }
    save();
    return { ok: moved > 0, moved };
  }

  function tmView() {
    const tm = state.tm;
    if (!tm) return null;
    const s = info(tm.symbol);
    const candles = s.candles.slice(0, tm.cursor + 1);
    const closes = candles.map(c => c[4]);
    const visible = candles.slice(-90);
    const vc = visible.map(c => c[4]);
    const price = tmLast()[4];
    const equity = tm.cash + (tm.pos ? tm.pos.qty * price : 0);
    const buyHold = tm.initial * (price / s.candles[tm.warmup - 1][4]);
    return {
      ...tm, candles, price, equity,
      returnPct: (equity / tm.initial - 1) * 100,
      buyHoldReturn: (buyHold / tm.initial - 1) * 100,
      dayChange: (price / tmLast()[1] - 1) * 100,
      pnl: tm.pos ? (price - tm.pos.avg) * tm.pos.qty : 0,
      pnlPct: tm.pos ? (price / tm.pos.avg - 1) * 100 : null,
      series: {
        symbol: tm.symbol, interval: '1D', range: '3M', candles: visible,
        ma5: sma(vc, 5), ma20: sma(vc, 20), ma60: sma(vc, 60), rsi14: rsi(vc, 14),
      },
      futureHidden: s.candles.length - (tm.cursor + 1),
    };
  }

  function tmReset() { state.tm = null; save(); }

  /* ───────────── 초기화 ───────────── */
  initStorage();

  return {
    DATA, SEED, FEE, LEGACY_KEY, FAMILY_KEY, ACCOUNTS, DEFAULT_ACCOUNT, TAGS, GUIDE_TERMS,
    get state() { return state; },
    get family() { return family; },
    activeAccount, setAccount, hasPin, checkPin, setPin, clearPin,
    fmt, sma, rsi, series, seriesAll, rangeCount, RANGE_DAYS, guide, info, isIndex, isFx, stocks, digits, lastNonNull,
    MARKET, marketStatus, nextOpenAt, tradeable, kstParts,
    quote, allQuotes, simTick, setLive, liveMap: live, drift, realizedVol,
    position, positionView, totalEquity, equityOf, stats, statsOf, familySummary, feeOf,
    buy, sell, placeMarket, placeLimit, cancelOrder, evaluateOrdersAndStops, openOrders, setRisk, alert,
    addJournal, removeJournal, stopVsAverage,
    tm: { start: tmStart, advance: tmAdvance, order: tmOrder, view: tmView, reset: tmReset, available: tmAvailable, log: tmLog },
    save, resetAccount, load: initStorage,
    newsFor(sym) { return (DATA.news && (DATA.news[sym] || DATA.news.market)) || []; },
    marketNews() { return (DATA.news && DATA.news.market) || []; },
    naverUrl(sym) {
      const s = info(sym);
      if (!s) return 'https://finance.naver.com/';
      if (s.kind === 'index') return 'https://finance.naver.com/sise/sise_index.naver?code=' + (s.code === 'KOSPI' ? 'KOSPI' : 'KOSDAQ');
      if (s.kind === 'fx') return 'https://finance.naver.com/marketindex/';
      return 'https://finance.naver.com/item/main.naver?code=' + s.code;
    },
  };
})();
