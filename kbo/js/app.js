/* ⚾ KBO 팬 라운지 — 앱 로직 */
'use strict';

/* ───────── 공통 유틸 ───────── */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => new Date().toLocaleDateString('sv-SE');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function isoWeek(){
  const d = new Date(); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return t.getUTCFullYear() + '-W' + Math.ceil(((t - y0) / 86400000 + 1) / 7);
}
function ago(min){
  if (min < 60) return min + '분 전';
  if (min < 1440) return Math.floor(min / 60) + '시간 전';
  return Math.floor(min / 1440) + '일 전';
}
function hexA(hex, a){
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
const LS = {
  get(k, d){ try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  del(k){ try { localStorage.removeItem(k); } catch (e) {} }
};

const TABS = [
  { id: 'stove', icon: '🔥', label: '스토브리그' },
  { id: 'stats', icon: '📊', label: '스탯·라인업' },
  { id: 'cheer', icon: '📣', label: '응원·안무' },
  { id: 'rank',  icon: '🏆', label: '인기 랭킹' },
  { id: 'food',  icon: '🍗', label: '구장 맛집' }
];
const VOTE_WEIGHT = 3; /* 응원 1표 = 응원 지수 +3 (데모) */
const MOTIONS = [
  { id: 'jump',  label: '리듬 점프', icon: '⏫' },
  { id: 'wave',  label: '좌우 웨이브', icon: '↔️' },
  { id: 'hurray', label: '만세', icon: '🙌' },
  { id: 'clap',  label: '박수', icon: '👏' }
];

const state = {
  team: 'LG',
  tab: 'stove',
  newsFilter: 'ALL',
  statMode: 'batter',
  batterIdx: 0,
  pitcherIdx: 0,
  motion: 'jump',
  dancing: true,
  rankMode: 'daily',
  stadiumId: 'jamsil',
  chat: {},
  justVoted: null
};

const team = () => teamOf(state.team);

/* ───────── 헤더 / 탭바 ───────── */
function applyTeamTheme(){
  const t = team();
  const r = document.documentElement.style;
  r.setProperty('--ink', t.ink);
  r.setProperty('--inkSoft', hexA(t.ink, 0.16));
  r.setProperty('--tc', t.c1);
  r.setProperty('--tcA', hexA(t.c1, 0.42));
}

function renderHeader(){
  const t = team();
  $('#teamPillCh').innerHTML = charSVG(t, { mode: 'head' });
  $('#teamPillName').textContent = t.short;
  $('#teamBar').innerHTML = TEAMS.map(x => `
    <button class="team-chip ${x.id === state.team ? 'active' : ''}" data-act="team" data-team="${x.id}"
      aria-pressed="${x.id === state.team}" title="${esc(x.name)}">
      <span class="chip-ch">${charSVG(x, { mode: 'head' })}</span>
      <span class="chip-name">${esc(x.short)}</span>
    </button>`).join('');
  applyTeamTheme();
}

function renderTabbar(){
  $('#tabbar').innerHTML = TABS.map(t => `
    <button class="tab ${t.id === state.tab ? 'active' : ''}" role="tab" data-act="tab" data-tab="${t.id}"
      aria-selected="${t.id === state.tab}">
      <span class="tico" aria-hidden="true">${t.icon}</span>
      <span class="tlabel">${t.label}</span>
    </button>`).join('');
}

/* ───────── 탭 1 · 스토브리그 ───────── */
const NEWS_FILTERS = [['ALL', '전체'], ['MINE', '내 구단'], ['FA', 'FA'], ['트레이드', '트레이드'],
  ['용병', '용병'], ['재계약', '재계약'], ['캠프', '캠프'], ['루머', '루머'], ['연봉', '연봉']];

function newsHTML(n){
  return `<article class="news-item" data-act="news" data-id="${n.id}">
    <span class="news-tag" data-t="${n.tag}">${n.tag}</span>
    <div class="news-body">
      <h3 class="news-title">${esc(n.title)}</h3>
      <p class="news-text">${esc(n.body)}</p>
      <div class="news-meta">${n.hot ? '<span class="hot">🔥 HOT</span>' : ''}<span>${ago(n.ago)}</span><span>·</span><span>${n.team === 'ALL' ? 'KBO 전체' : teamOf(n.team).short}</span></div>
    </div>
  </article>`;
}

function pollHTML(p){
  const stored = LS.get('kbo.poll.' + p.id, null);
  const counts = p.options.map(([, base], i) => base + (stored && stored.opt === i ? 1 : 0));
  const total = counts.reduce((a, b) => a + b, 0);
  const opts = p.options.map(([label], i) => {
    const pct = (counts[i] / total) * 100;
    const mine = stored && stored.opt === i;
    return `<button class="poll-opt ${mine ? 'mine' : ''}" data-act="vote-poll" data-poll="${p.id}" data-opt="${i}"
        aria-pressed="${!!mine}">
      <span class="poll-fill" data-w="${pct.toFixed(1)}"></span>
      <span class="poll-opt-label">${esc(label)}${mine ? '<span class="poll-check">내 선택</span>' : ''}</span>
      <span class="poll-opt-pct">${pct.toFixed(1)}%</span>
    </button>`;
  }).join('');
  return `<div class="card poll-card" data-pollcard="${p.id}">
    <div class="poll-top"><span class="poll-tag">${p.tag}</span><span class="poll-tag">${p.note}</span></div>
    <h3 class="poll-q">${esc(p.q)}</h3>
    <div class="poll-opts">${opts}</div>
    <div class="poll-meta"><span>총 <b>${total}</b>표</span><span>${stored ? '투표 완료 · 다시 눌러 변경' : '눌러서 투표하기'}</span></div>
  </div>`;
}

function animateBars(scope){
  requestAnimationFrame(() => {
    $$('.poll-fill[data-w]', scope || document).forEach(el => { el.style.width = el.dataset.w + '%'; });
  });
}

function seedComments(){
  let list = LS.get('kbo.comments', null);
  if (list) return list;
  const ids = ['LG', 'KIA', 'LOT', 'SSG', 'HAN'];
  list = SEED_COMMENTS.map((c, i) => ({
    id: 'seed' + i, nick: c[0], team: ids[i % ids.length], text: c[1],
    ts: Date.now() - (i + 1) * 1000 * 60 * 47, likes: (i * 3) % 7, mine: false
  }));
  LS.set('kbo.comments', list);
  return list;
}

function commentHTML(c){
  const liked = (LS.get('kbo.likes', []) || []).includes(c.id);
  const myNick = LS.get('kbo.nick', '야구팬');
  const isMine = c.mine || c.nick === myNick;
  return `<div class="comment ${isMine ? 'mine' : ''}" data-cid="${c.id}">
    <span class="cmt-av">${esc((c.nick || '팬').slice(0, 1))}</span>
    <div class="cmt-body">
      <div class="cmt-top">
        <span class="cmt-nick">${esc(c.nick)}</span>
        <span>${teamOf(c.team).short}</span><span>·</span><span>${ago(Math.max(1, Math.round((Date.now() - c.ts) / 60000)))}</span>
      </div>
      <p class="cmt-text">${esc(c.text)}</p>
    </div>
    <button class="like-btn ${liked ? 'on' : ''}" data-act="like" data-id="${c.id}" aria-pressed="${liked}"
      aria-label="좋아요">♥ <span>${c.likes + (liked ? 1 : 0)}</span></button>
  </div>`;
}

function renderStove(){
  const t = team();
  const list = NEWS.filter(n => state.newsFilter === 'ALL' ? true
    : state.newsFilter === 'MINE' ? (n.team === t.id || n.team === 'ALL') : n.tag === state.newsFilter);
  const comments = seedComments().slice().sort((a, b) => b.ts - a.ts);

  $('#panel-stove').innerHTML = `<div class="panel-inner">
    <div>
      <div class="sec-head">
        <div><h1 class="sec-title">🔥 스토브리그 <em>${t.short} 팬</em></h1>
          <p class="sec-sub">FA·트레이드·용병 소식과 팬 투표를 한 곳에서</p></div>
        <span class="sec-link">${list.length}건</span>
      </div>
      <div class="chip-row" style="margin-bottom:9px">
        ${NEWS_FILTERS.map(([k, v]) => `<button class="fchip ${state.newsFilter === k ? 'active' : ''}"
          data-act="filter" data-filter="${k}">${v}</button>`).join('')}
      </div>
      <div class="news-list">${list.map(newsHTML).join('') || '<div class="empty">해당 소식이 없어요</div>'}</div>
    </div>

    <div>
      <div class="sec-head"><div><h2 class="sec-title">🗳️ 이슈 투표</h2>
        <p class="sec-sub">한 표씩, 결과는 바로 반영됩니다</p></div></div>
      <div style="display:flex;flex-direction:column;gap:9px">${POLLS.map(pollHTML).join('')}</div>
    </div>

    <div>
      <div class="sec-head"><div><h2 class="sec-title">💬 팬 의견</h2>
        <p class="sec-sub">${comments.length}개 의견 · 이 기기에 저장됩니다</p></div></div>
      <div class="card" style="padding:11px">
        <form class="comment-form" id="commentForm">
          <div class="cf-row">
            <input class="cf-nick" id="commentNick" maxlength="10" value="${esc(LS.get('kbo.nick', '야구팬'))}" aria-label="닉네임">
            <button class="btn btn-primary" id="commentSubmit" type="submit" style="flex:0 0 auto">등록</button>
          </div>
          <textarea class="cf-text" id="commentText" maxlength="140" placeholder="${esc(t.short)} 팬으로 한마디 (최대 140자)"></textarea>
        </form>
        <div class="comment-list" id="commentList">${comments.map(commentHTML).join('')}</div>
      </div>
    </div>
    <p class="note">※ 뉴스·투표는 화면 확인용 <b>데모 콘텐츠</b>입니다. 실제 기사 연동 전 샘플이에요.</p>
  </div>`;

  animateBars($('#panel-stove'));
}

function refreshPollCard(id){
  const host = $(`[data-pollcard="${id}"]`);
  const p = POLLS.find(x => x.id === id);
  if (!host || !p) return;
  host.outerHTML = pollHTML(p);
  animateBars($(`[data-pollcard="${id}"]`).parentElement);
}

/* ───────── 탭 2 · 스탯·라인업 ───────── */
function segStatHTML(){
  return `<div class="seg" role="tablist">
    ${[['batter', '타자'], ['pitcher', '투수'], ['lineup', '라인업']].map(([k, v]) =>
      `<button class="${state.statMode === k ? 'active' : ''}" data-act="statmode" data-mode="${k}" role="tab"
        aria-selected="${state.statMode === k}">${v}</button>`).join('')}
  </div>`;
}

function statCell(k, v){
  return `<div class="stat-cell"><div class="stat-k">${k}</div><div class="stat-v">${v}</div></div>`;
}

function batterView(){
  const t = team();
  const list = PLAYERS[t.id].batters;
  const p = list[Math.min(state.batterIdx, list.length - 1)];
  return `<div class="card">
      <div class="player-top">
        <span class="pt-head">${charSVG(t, { mode: 'head' })}</span>
        <div>
          <div class="pt-name">${esc(p.name)} <span class="num">#${p.num}</span></div>
          <div class="pt-meta">${t.short} · ${p.pos} · 우타우투</div>
        </div>
        <div class="pt-main"><b>${p.avg.toFixed(3).slice(1)}</b><span>시즌 타율</span></div>
      </div>
      <div class="pchips">
        ${list.map((b, i) => `<button class="pchip ${i === state.batterIdx ? 'active' : ''}" data-act="batter" data-i="${i}">
          <span class="pc-mini">${charSVG(t, { mode: 'head' })}</span>${esc(b.name)}</button>`).join('')}
      </div>
      <div class="stat-grid">
        ${statCell('타율', p.avg.toFixed(3))}${statCell('출루율', p.obp.toFixed(3))}${statCell('장타율', p.slg.toFixed(3))}
        ${statCell('OPS', p.ops.toFixed(3))}${statCell('홈런', p.hr)}${statCell('타점', p.rbi)}
      </div>
    </div>
    <div class="card chart-wrap">
      <div class="chart-head"><h3 class="chart-title">최근 10경기 타율 <span>경기별</span></h3>
        <span class="sec-link">평균 ${(p.recent.reduce((a, b) => a + b, 0) / 10).toFixed(3).slice(1)}</span></div>
      ${avgChartSVG(p.recent, t.ink, 'bat')}
      <p class="note" style="margin-top:4px">점을 누르면 경기별 타율이 보여요.</p>
    </div>`;
}

function pitcherView(){
  const t = team();
  const list = PLAYERS[t.id].pitchers;
  const p = list[Math.min(state.pitcherIdx, list.length - 1)];
  const cols = ['#FF6B6B', '#4FC3F7', '#FFD166', '#9C8BFF', '#5AD1A5'];
  return `<div class="card">
      <div class="player-top">
        <span class="pt-head">${charSVG(t, { mode: 'head' })}</span>
        <div>
          <div class="pt-name">${esc(p.name)} <span class="num">#${p.num}</span></div>
          <div class="pt-meta">${t.short} · 선발 · ${p.ip}이닝</div>
        </div>
        <div class="pt-main"><b>${p.era.toFixed(2)}</b><span>평균자책점</span></div>
      </div>
      <div class="pchips">
        ${list.map((b, i) => `<button class="pchip ${i === state.pitcherIdx ? 'active' : ''}" data-act="pitcher" data-i="${i}">
          <span class="pc-mini">${charSVG(t, { mode: 'head' })}</span>${esc(b.name)}</button>`).join('')}
      </div>
      <div class="stat-grid">
        ${statCell('ERA', p.era.toFixed(2))}${statCell('WHIP', p.whip.toFixed(2))}${statCell('탈삼진', p.k)}
        ${statCell('이닝', p.ip)}${statCell('승', p.w)}${statCell('패', p.l)}
      </div>
    </div>
    <div class="card">
      <div class="chart-head"><h3 class="chart-title">구종 분포 <span>비율 · 평균 구속</span></h3></div>
      <div class="donut-wrap">
        ${donutSVG(p.mix, t.ink)}
        <div class="mix-legend">
          ${p.mix.map((m, i) => `<div class="mix-item">
            <i class="mix-dot" style="background:${cols[i % cols.length]}"></i>
            <span class="mix-name">${m.type}</span><span class="mix-pct">${m.pct}%</span>
            <span class="mix-kmh">${m.kmh}km/h</span></div>`).join('')}
        </div>
      </div>
    </div>
    <div class="card">
      <div class="chart-head"><h3 class="chart-title">구속 비교 <span>평균 km/h</span></h3></div>
      <div class="vel-list">${velocityBars(p.mix)}</div>
    </div>`;
}

function lineupView(){
  const t = team();
  const opp = teamOf(t.rival);
  const mine = PLAYERS[t.id].lineup, theirs = PLAYERS[opp.id].lineup;
  return `<div class="card">
      <div class="lineup-head">
        <span></span>
        <div class="lineup-team">${charSVG(t, { mode: 'head' })}${t.short}</div>
        <div class="lineup-team"><span style="color:var(--muted)">vs</span>${charSVG(opp, { mode: 'head' })}${opp.short}</div>
      </div>
      <div class="lineup-rows">
        ${mine.map((r, i) => `<div class="lo-row">
          <span class="lo-order">${r.order}</span>
          <div class="lo-p"><span class="lo-name">${esc(r.name)}</span><span class="lo-pos">${r.pos}</span><span class="lo-avg">${r.avg.toFixed(3).slice(1)}</span></div>
          <div class="lo-p away"><span class="lo-name">${esc(theirs[i].name)}</span><span class="lo-pos">${theirs[i].pos}</span><span class="lo-avg">${theirs[i].avg.toFixed(3).slice(1)}</span></div>
        </div>`).join('')}
      </div>
      <p class="note" style="margin-top:8px">※ 오늘의 선발 라인업 예상 매치업 · 타율은 시즌 기록</p>
    </div>`;
}

function renderStats(){
  const t = team();
  $('#panel-stats').innerHTML = `<div class="panel-inner">
    <div>
      <div class="sec-head"><div><h1 class="sec-title">📊 스탯·라인업 <em>${t.short}</em></h1>
        <p class="sec-sub">타자·투수 상세와 선발 매치업</p></div></div>
      ${segStatHTML()}
    </div>
    ${state.statMode === 'batter' ? batterView() : state.statMode === 'pitcher' ? pitcherView() : lineupView()}
    <p class="note">※ 선수·기록은 <b>데모 데이터</b>입니다. 실제 기록 API 연동 자리이고, 그래프·구종 분포는 실수치로 계산됩니다.</p>
  </div>`;
  bindChartTips();
}

function bindChartTips(){
  const wrap = $('.chart-wrap');
  if (!wrap) return;
  const svg = $('.avg-chart', wrap);
  if (!svg) return;
  const tip = document.createElement('div');
  tip.className = 'chart-tip';
  tip.style.display = 'none';
  wrap.appendChild(tip);
  svg.addEventListener('click', e => {
    const pt = e.target.closest('.pt');
    if (!pt) return;
    const cx = +pt.getAttribute('cx'), cy = +pt.getAttribute('cy');
    tip.textContent = `${pt.dataset.g}경기 · ${(+pt.dataset.v).toFixed(3).slice(1)}`;
    tip.style.left = (cx / 330 * 100) + '%';
    tip.style.top = (cy / 150 * 100) + '%';
    tip.style.display = 'block';
  });
}

/* ───────── 탭 3 · 응원·안무 ───────── */
let danceT0 = performance.now();
let lastBeat = -1;

function stageHTML(t){
  const rep = PLAYERS[t.id].batters[0];
  return `<div class="stage" id="danceStage">
    <div class="stage-beams"></div>
    <div class="stage-crowd"></div>
    <div class="stage-field"></div>
    <span class="stage-tag"><i></i>LIVE 응원</span>
    <span class="stage-call">${esc(t.short)}! ${esc(t.short)}!</span>
    <div class="stage-ch" id="stageCh">${charSVG(t)}</div>
    <span class="stage-player">#${rep.num} · ${esc(rep.pos)}</span>
    <div class="stage-foot">${[0, 1, 2, 3].map(i => `<span class="beat-dot" data-b="${i}"></span>`).join('')}</div>
  </div>`;
}

function ensureChat(tid){
  if (state.chat[tid]) return state.chat[tid];
  let msgs = LS.get('kbo.chat.' + tid, null);
  if (!Array.isArray(msgs) || !msgs.length){
    const seeds = (CHEER_SEED.team[tid] || []).slice(0, 4);
    msgs = seeds.map((txt, i) => ({
      id: 's' + i, nick: FAN_NAMES[i % FAN_NAMES.length], text: txt,
      ts: Date.now() - (seeds.length - i) * 1000 * 60 * 4, me: false
    }));
    LS.set('kbo.chat.' + tid, msgs);
  }
  state.chat[tid] = msgs;
  return msgs;
}

function msgHTML(m){
  return `<div class="msg ${m.me ? 'me' : ''}">
    ${m.me ? '' : `<span class="msg-nick">${esc(m.nick)}</span>`}
    <span class="msg-text">${esc(m.text)}</span></div>`;
}

function chatHTML(tid){
  return ensureChat(tid).slice(-40).map(msgHTML).join('');
}

function chantHTML(c, idx){
  return `<div class="card chant-card" data-chant="${idx}">
    <div class="chart-head"><h3 class="chart-title">🎵 ${esc(c.title)}</h3>
      <span class="chant-bpm">${c.bpm} BPM</span></div>
    <div class="chant-call">${esc(c.call)}</div>
    <div class="chant-lines">${c.lines.map((l, i) => `<p class="chant-line" data-line="${i}">${i + 1}. ${esc(l)}</p>`).join('')}</div>
    <div class="chant-foot">
      <span class="chant-bpm">2박자마다 한 줄 · 박수 소리로 따라해 보세요</span>
      <button class="play-btn" data-act="chant" data-idx="${idx}">▶ 듣기</button>
    </div>
  </div>`;
}

function renderCheer(){
  const t = team();
  const chants = chantsFor(t, PLAYERS[t.id].batters[0].name);
  $('#panel-cheer').innerHTML = `<div class="panel-inner">
    <div>
      <div class="sec-head"><div><h1 class="sec-title">📣 응원·안무 <em>${t.short}</em></h1>
        <p class="sec-sub">${esc(t.animalName)}가 응원봉을 들고 직접 춤춥니다</p></div></div>
      ${stageHTML(t)}
      <div class="motion-row">
        ${MOTIONS.map(m => `<button class="motion-btn ${state.dancing && state.motion === m.id ? 'active' : ''}"
          data-act="motion" data-motion="${m.id}" aria-pressed="${state.dancing && state.motion === m.id}">
          <span class="m-ico">${m.icon}</span>${m.label}</button>`).join('')}
      </div>
    </div>

    <div>
      <div class="sec-head"><div><h2 class="sec-title">🎶 응원가 가이드</h2>
        <p class="sec-sub">구호와 가사를 박자에 맞춰</p></div></div>
      <div style="display:flex;flex-direction:column;gap:9px">${chants.map(chantHTML).join('')}</div>
    </div>

    <div class="card chat-box">
      <div class="chart-head"><h3 class="chart-title">💬 ${esc(t.short)} 응원 톡 <span>실시간</span></h3>
        <span class="sec-link" id="chatCount">${ensureChat(t.id).length}명 참여</span></div>
      <div class="chat-list" id="chatList">${chatHTML(t.id)}</div>
      <form class="chat-form" id="chatForm">
        <input class="chat-input" id="chatInput" maxlength="80" placeholder="응원 한마디 (최대 80자)" aria-label="응원 메시지">
        <button class="chat-send" type="submit" aria-label="보내기">↑</button>
      </form>
    </div>
    <p class="note">※ 응원 톡은 이 기기에 저장되는 <b>데모 채팅</b>입니다. 실제 서버 연결 전 미리보기예요.</p>
  </div>`;

  lastBeat = -1;
  scrollChat();
}

function scrollChat(){
  const l = $('#chatList');
  if (l) l.scrollTop = l.scrollHeight;
}

function pushChat(msg){
  const tid = state.team;
  const list = ensureChat(tid);
  list.push(msg);
  if (list.length > 60) list.splice(0, list.length - 60);
  LS.set('kbo.chat.' + tid, list);
  const host = $('#chatList');
  if (host && state.tab === 'cheer'){
    host.insertAdjacentHTML('beforeend', msgHTML(msg));
    host.scrollTop = host.scrollHeight;
    const c = $('#chatCount');
    if (c) c.textContent = list.length + '명 참여';
  }
}

function danceFrame(ts){
  const svg = $('#stageCh svg');
  if (svg){
    const bpm = 112;
    const beatMs = 60000 / bpm;
    const phase = (((ts - danceT0) % beatMs) + beatMs) % beatMs / beatMs;
    poseCharacter(svg, state.dancing ? state.motion : 'idle', phase, 1);
    const beat = Math.floor(phase * 4) % 4;
    if (beat !== lastBeat){
      lastBeat = beat;
      $$('#danceStage .beat-dot').forEach(d => d.classList.toggle('on', +d.dataset.b === beat));
    }
  }
  requestAnimationFrame(danceFrame);
}

/* 응원가 비트 (Web Audio) */
let AC = null, chantTimer = null, chantSeq = 0;
function noiseBuffer(ac){
  if (!noiseBuffer.buf || noiseBuffer.buf.sampleRate !== ac.sampleRate){
    const len = Math.floor(ac.sampleRate * 0.09);
    const b = ac.createBuffer(1, len, ac.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
    noiseBuffer.buf = b;
  }
  return noiseBuffer.buf;
}
function kick(ac, t, gain = 0.5){
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.13);
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.18);
}
function clap(ac, t, gain = 0.32){
  const s = ac.createBufferSource(), g = ac.createGain(), bp = ac.createBiquadFilter();
  s.buffer = noiseBuffer(ac); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 0.9;
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
  s.connect(bp).connect(g).connect(ac.destination); s.start(t); s.stop(t + 0.12);
}

function playChant(idx){
  const t = team();
  const chant = chantsFor(t, PLAYERS[t.id].batters[0].name)[idx];
  const card = $(`[data-chant="${idx}"]`);
  if (!card) return;
  try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  if (AC.state === 'suspended') AC.resume();
  clearTimeout(chantTimer);
  const seq = ++chantSeq;
  const spb = 60 / chant.bpm;
  const t0 = AC.currentTime + 0.08;
  const beats = 16;
  for (let i = 0; i < beats; i++){
    const tt = t0 + i * spb;
    if (i % 2 === 0) kick(AC, tt, 0.42); else clap(AC, tt, 0.3);
  }
  const lines = $$('.chant-line', card);
  const startElapsed = 80;
  lines.forEach((el, i) => {
    const at = startElapsed + i * spb * 2 * 1000;
    setTimeout(() => {
      if (seq !== chantSeq) return;
      lines.forEach(x => x.classList.remove('on'));
      el.classList.add('on');
    }, at);
  });
  setTimeout(() => { if (seq === chantSeq) lines.forEach(x => x.classList.remove('on')); }, startElapsed + beats * spb * 1000);
  toast(`🥁 ${chant.title} · ${chant.bpm} BPM`);
}

/* ───────── 탭 4 · 인기 랭킹 ───────── */
function ticketState(){
  const k = 'kbo.ticket.' + today();
  let s = LS.get(k, null);
  if (!s || typeof s.free !== 'number'){
    s = { free: 1, bonus: 0, ad: 0 };
    LS.set(k, s);
  }
  return s;
}
function ticketCount(){
  const s = ticketState();
  return s.free + s.bonus;
}
function useTicket(){
  const s = ticketState();
  if (s.free > 0){ s.free -= 1; }
  else if (s.bonus > 0){ s.bonus -= 1; }
  else return false;
  LS.set('kbo.ticket.' + today(), s);
  return true;
}
function addTickets(n){
  const s = ticketState();
  s.bonus += n;
  LS.set('kbo.ticket.' + today(), s);
}

function rankStore(mode){
  const k = 'kbo.rank.' + mode + '.' + (mode === 'daily' ? today() : isoWeek());
  let s = LS.get(k, null);
  if (!s) { s = { teams: {}, players: {}, last: {} }; LS.set(k, s); }
  if (!s.teams) s.teams = {};
  if (!s.players) s.players = {};
  if (!s.last) s.last = {};
  return s;
}

function rankTeams(mode){
  const base = RANK_BASE[mode].teams;
  const st = rankStore(mode);
  const rows = TEAMS.map(t => ({
    id: t.id, team: t, base: base[t.id], score: base[t.id] + (st.teams[t.id] || 0),
    last: st.last['team|' + t.id] || 0
  }));
  const baseOrder = rows.slice().sort((a, b) => b.base - a.base).map(r => r.id);
  rows.sort((a, b) => (b.score - a.score) || (b.last - a.last));
  rows.forEach((r, i) => { r.rank = i + 1; r.delta = baseOrder.indexOf(r.id) + 1 - r.rank; });
  return rows;
}

function rankPlayers(mode){
  const st = rankStore(mode);
  const rows = RANK_BASE[mode].players.map(([tid, name, base]) => {
    const id = tid + '|' + name;
    return { id, teamId: tid, name, base, score: base + (st.players[id] || 0), last: st.last['player|' + id] || 0 };
  });
  const baseOrder = rows.slice().sort((a, b) => b.base - a.base).map(r => r.id);
  rows.sort((a, b) => (b.score - a.score) || (b.last - a.last));
  rows.forEach((r, i) => { r.rank = i + 1; r.delta = baseOrder.indexOf(r.id) + 1 - r.rank; });
  return rows;
}

function deltaHTML(d){
  if (d > 0) return `<span class="delta up">▲${d}</span>`;
  if (d < 0) return `<span class="delta down">▼${-d}</span>`;
  return `<span class="delta same">-</span>`;
}

function teamRowHTML(r){
  const voted = state.justVoted === 'team|' + r.id;
  return `<div class="rank-row ${r.rank === 1 ? 'top1' : ''} ${voted ? 'just-voted' : ''}" data-row="team|${r.id}" data-id="${r.id}">
    <span class="rank-no">${r.rank}</span>
    <span class="rank-ch">${charSVG(r.team, { mode: 'head' })}</span>
    <span class="rank-name">${esc(r.team.name)}${deltaHTML(r.delta)}</span>
    <span class="rank-score">${r.score.toLocaleString()}<em>표</em></span>
    <button class="vote-btn" data-act="vote-rank" data-type="team" data-id="${r.id}">응원</button>
  </div>`;
}

function playerRowHTML(r){
  const t = teamOf(r.teamId);
  const voted = state.justVoted === 'player|' + r.id;
  return `<div class="rank-row ${r.rank === 1 ? 'top1' : ''} ${voted ? 'just-voted' : ''}" data-row="player|${r.id}">
    <span class="rank-no">${r.rank}</span>
    <span class="rank-ch">${charSVG(t, { mode: 'head' })}</span>
    <span class="rank-name">${esc(r.name)}<small>${esc(t.short)}</small>${deltaHTML(r.delta)}</span>
    <span class="rank-score">${r.score.toLocaleString()}<em>표</em></span>
    <button class="vote-btn" data-act="vote-rank" data-type="player" data-id="${r.id}">응원</button>
  </div>`;
}

function renderRank(){
  const left = ticketCount();
  const teams = rankTeams(state.rankMode);
  const players = rankPlayers(state.rankMode);
  const mine = teams.find(r => r.id === state.team);
  const gapRow = teams[Math.max(0, mine.rank - 2)];
  const gap = mine.rank > 1 ? gapRow.score - mine.score + 1 : 0;

  $('#panel-rank').innerHTML = `<div class="panel-inner">
    <div>
      <div class="sec-head"><div><h1 class="sec-title">🏆 인기 랭킹 <em>${state.rankMode === 'daily' ? '일간' : '주간'}</em></h1>
        <p class="sec-sub">응원 한 번에 점수·순위가 바로 바뀝니다</p></div></div>
      <div class="seg" style="margin-bottom:9px">
        <button class="${state.rankMode === 'daily' ? 'active' : ''}" data-act="rankmode" data-mode="daily">일간</button>
        <button class="${state.rankMode === 'weekly' ? 'active' : ''}" data-act="rankmode" data-mode="weekly">주간</button>
      </div>
      <div class="ticket-bar">
        <span class="ticket-ico">🎟️</span>
        <div class="ticket-main">
          <div class="ticket-title">오늘의 응원권 <b class="ticket-num" id="ticketCount">${left}</b>장</div>
          <div class="ticket-sub">하루 무료 1장 · 1표 = 지수 +${VOTE_WEIGHT} · ${mine.rank > 1 ? `${mine.rank - 1}위까지 <b>${gap}표</b>` : '지금 우리 구단이 1위!'}</div>
        </div>
        <button class="btn btn-primary" data-act="shop" style="padding:8px 11px;font-size:11px">더 받기</button>
      </div>
    </div>

    <div>
      <div class="sec-head"><div><h2 class="sec-title">구단 순위</h2>
        <p class="sec-sub">${state.rankMode === 'daily' ? '오늘의 응원 지수' : '이번 주 누적 응원'}</p></div>
        <span class="sec-link">내 구단 ${mine.rank}위</span></div>
      <div class="rank-list">${teams.map(teamRowHTML).join('')}</div>
    </div>

    <div>
      <div class="sec-head"><div><h2 class="sec-title">선수 순위</h2>
        <p class="sec-sub">팬이 뽑은 오늘의 응원왕</p></div></div>
      <div class="rank-list">${players.map(playerRowHTML).join('')}</div>
    </div>

    <div class="shop-banner">
      <span style="font-size:24px">🛍️</span>
      <div class="shop-txt"><div class="shop-title">응원템 샵</div>
        <div class="shop-sub">보상형 광고로 +1개 · 응원봉 3개 1,000원 · 불꽃 20개 5,000원</div></div>
      <button class="btn btn-primary" data-act="shop" style="padding:8px 10px;font-size:11px">열기</button>
    </div>

    <a class="aff-banner" href="https://www.coupang.com/np/search?q=${encodeURIComponent('야구 응원봉 유니폼')}" target="_blank" rel="noopener">
      <span class="aff-ico">⚾</span>
      <span class="aff-txt"><b>직관 필수템 모아보기 (제휴 배너 자리)</b>유니폼 · 응원봉 · 핫팩 · 쿨러백</span>
      <span class="aff-go">바로가기 ›</span>
    </a>
    <p class="note">※ 랭킹 점수는 데모 수치이고, 응원권·아이템은 <b>체험용</b>입니다. 실제 결제나 광고 시청은 일어나지 않아요.</p>
  </div>`;
}

function voteRank(kind, id){
  if (ticketCount() <= 0){
    toast('응원권이 없어요 · 더 받아볼까요?');
    openShop();
    return;
  }
  if (!useTicket()) { openShop(); return; }
  ['daily', 'weekly'].forEach(mode => {
    const st = rankStore(mode);
    const bucket = kind === 'team' ? st.teams : st.players;
    bucket[id] = (bucket[id] || 0) + VOTE_WEIGHT;
    st.last[kind + '|' + id] = Date.now();
    LS.set('kbo.rank.' + mode + '.' + (mode === 'daily' ? today() : isoWeek()), st);
  });
  state.justVoted = kind + '|' + id;
  renderRank();
  setTimeout(() => { state.justVoted = null; }, 900);
  const label = kind === 'team' ? teamOf(id).name : id.split('|')[1];
  const row = kind === 'team' ? rankTeams(state.rankMode).find(r => r.id === id) : rankPlayers(state.rankMode).find(r => r.id === id);
  toast(`🔥 ${label} 응원 완료 · ${row.score.toLocaleString()}표 (${row.rank}위)`);
}

/* 응원템 샵 */
function openShop(title = '응원템 샵'){
  $('#sheetTitle').textContent = title;
  const s = ticketState();
  $('#sheetBody').innerHTML = `
    <div class="shop-item">
      <span class="si-ico">🎬</span>
      <div class="si-main"><div class="si-name">보상형 광고 보고 응원권 받기</div>
        <div class="si-sub">오늘 ${s.ad}/3회 사용 · 약 3초</div></div>
      <button class="btn btn-ghost" data-act="buy" data-item="ad" ${s.ad >= 3 ? 'disabled' : ''}>시청</button>
    </div>
    <div class="shop-item">
      <span class="si-ico">🪄</span>
      <div class="si-main"><div class="si-name">응원봉 3개</div><div class="si-sub">응원권 +3장 · 팀·선수 응원에 사용</div></div>
      <button class="btn btn-primary" data-act="buy" data-item="ticket3">1,000원</button>
    </div>
    <div class="shop-item">
      <span class="si-ico">🎆</span>
      <div class="si-main"><div class="si-name">불꽃 20개</div><div class="si-sub">응원권 +20장 · 랭킹 집중 응원</div></div>
      <button class="btn btn-primary" data-act="buy" data-item="fire20">5,000원</button>
    </div>
    <div class="bar-progress" id="adBar" style="display:none"><i></i></div>
    <p class="shop-note">※ 결제·광고 연동 전 <b>체험용</b> 화면입니다. 버튼을 눌러도 실제 결제나 광고 시청은 이뤄지지 않고, 응원권만 지급돼요.</p>
    <p class="shop-note">현재 보유 응원권 · <b>${ticketCount()}장</b></p>`;
  $('#modal').hidden = false;
  document.body.classList.add('modal-open');
}

function buyItem(item){
  if (item === 'ad'){
    const s = ticketState();
    if (s.ad >= 3) return;
    s.ad += 1;
    LS.set('kbo.ticket.' + today(), s);
    const bar = $('#adBar'), fill = bar ? $('i', bar) : null;
    const btn = $(`[data-act="buy"][data-item="ad"]`);
    if (btn) { btn.disabled = true; btn.textContent = '재생 중…'; }
    if (bar) { bar.style.display = 'block'; }
    let p = 0;
    const iv = setInterval(() => {
      p += 10;
      if (fill) fill.style.width = p + '%';
      if (p >= 100){
        clearInterval(iv);
        addTickets(1);
        closeModal();
        renderRank();
        toast('🎬 광고 완료 · 응원권 +1장 (데모)');
      }
    }, 280);
    return;
  }
  if (item === 'ticket3'){ addTickets(3); closeModal(); renderRank(); toast('🪄 응원봉 3개 · 응원권 +3장 (데모 체험)'); return; }
  if (item === 'fire20'){ addTickets(20); closeModal(); renderRank(); toast('🎆 불꽃 20개 · 응원권 +20장 (데모 체험)'); return; }
}

function closeModal(){ $('#modal').hidden = true; document.body.classList.remove('modal-open'); }

/* ───────── 탭 5 · 구장 맛집 ───────── */
function renderFood(){
  const st = STADIUM_BY_ID[state.stadiumId] || STADIUMS[0];
  const t = team();
  $('#panel-food').innerHTML = `<div class="panel-inner">
    <div>
      <div class="sec-head"><div><h1 class="sec-title">🍗 구장 맛집 <em>9개 구장</em></h1>
        <p class="sec-sub">직관 전후로 들를 치맥·뒤풀이 리스트</p></div></div>
      <div class="stadium-grid">
        ${STADIUMS.map(s => {
          const tt = teamOf(s.teams[0]);
          return `<button class="stadium-btn ${s.id === state.stadiumId ? 'active' : ''}" data-act="stadium" data-id="${s.id}">
            <span class="st-dot" style="background:${tt.ink}"></span>
            <span class="st-name">${esc(s.short)}</span>
            <span class="st-city">${s.teams.map(id => teamOf(id).short).join('·')}</span>
          </button>`;
        }).join('')}
      </div>
    </div>

    <div class="stadium-head" style="background:linear-gradient(160deg,${hexA(teamOf(st.teams[0]).c1, .5)},rgba(255,255,255,.03))">
      <div class="st-head-top">
        <div style="flex:1 1 auto">
          <div class="st-title">${esc(st.name)}</div>
          <div class="st-addr">📍 ${esc(st.addr)}</div>
          <div class="st-note">${esc(st.note)}</div>
        </div>
        <a class="st-map" href="${MAP(st.name)}" target="_blank" rel="noopener">지도 ›</a>
      </div>
      <div class="st-teams">
        ${st.teams.map(id => `<span class="st-team">${charSVG(id, { mode: 'head' })}${teamOf(id).short}</span>`).join('')}
      </div>
    </div>

    <div style="display:flex;flex-direction:column;gap:8px">
      ${st.spots.map(s => `<div class="spot-card">
        <span class="spot-ico">${s.emoji}</span>
        <div class="spot-body">
          <div class="spot-top"><span class="spot-name">${esc(s.name)}</span><span class="spot-cat">${esc(s.cat)}</span></div>
          <div class="spot-menu">${esc(s.menu)}</div>
          <div class="spot-tip">${esc(s.tip)}</div>
          <div class="spot-foot">
            <span class="spot-dist">🚶 ${esc(s.dist)}</span>
            <a class="spot-map" href="${MAP(s.map)}" target="_blank" rel="noopener">네이버 지도</a>
          </div>
        </div>
      </div>`).join('')}
    </div>

    <a class="aff-banner" href="https://www.coupang.com/np/search?q=${encodeURIComponent('야구 직관 준비물')}" target="_blank" rel="noopener">
      <span class="aff-ico">🧊</span>
      <span class="aff-txt"><b>${esc(t.short)} 직관 준비물 (제휴 자리)</b>쿨러백 · 핫팩 · 응원봉 · 유니폼</span>
      <span class="aff-go">›</span>
    </a>
    <p class="note">※ 맛집 정보는 2026년 11월 공개 정보 기준입니다. <b>영업시간·영업 여부는 방문 전 확인</b>이 필요해요.</p>
  </div>`;
}

/* ───────── 렌더 · 전환 ───────── */
function renderPanel(id){
  if (id === 'stove') renderStove();
  else if (id === 'stats') renderStats();
  else if (id === 'cheer') renderCheer();
  else if (id === 'rank') renderRank();
  else if (id === 'food') renderFood();
}

function switchTab(id){
  if (!TABS.some(t => t.id === id)) return;
  state.tab = id;
  $$('.panel').forEach(p => p.classList.toggle('active', p.dataset.panel === id));
  $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.tab === id));
  renderPanel(id);
  $('#panels').scrollTop = 0;
}

function setTeam(id){
  if (!TEAM_BY_ID[id]) return;
  state.team = id;
  state.batterIdx = 0;
  state.pitcherIdx = 0;
  state.stadiumId = teamOf(id).stadiumId;
  LS.set('kbo.team', id);
  renderHeader();
  renderPanel(state.tab);
}

/* ───────── 토스트 ───────── */
let toastTimer = null;
function toast(msg){
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

/* ───────── 이벤트 ───────── */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;

  if (act === 'tab'){ switchTab(el.dataset.tab); return; }
  if (act === 'team'){ setTeam(el.dataset.team); return; }
  if (act === 'filter'){ state.newsFilter = el.dataset.filter; renderStove(); return; }

  if (act === 'news'){
    const item = el.closest('.news-item');
    if (item) item.classList.toggle('open');
    return;
  }

  if (act === 'vote-poll'){
    const pid = el.dataset.poll, opt = +el.dataset.opt;
    LS.set('kbo.poll.' + pid, { opt, ts: Date.now() });
    refreshPollCard(pid);
    const p = POLLS.find(x => x.id === pid);
    toast(`🗳️ "${p.options[opt][0]}"에 투표했어요`);
    return;
  }

  if (act === 'like'){
    const id = el.dataset.id;
    const likes = LS.get('kbo.likes', []) || [];
    const i = likes.indexOf(id);
    if (i >= 0) likes.splice(i, 1); else likes.push(id);
    LS.set('kbo.likes', likes);
    const btn = el;
    btn.classList.toggle('on', i < 0);
    btn.setAttribute('aria-pressed', String(i < 0));
    const span = $('span', btn);
    if (span){
      const c = seedComments().find(x => x.id === id);
      if (c) span.textContent = c.likes + (i < 0 ? 1 : 0);
    }
    return;
  }

  if (act === 'statmode'){ state.statMode = el.dataset.mode; renderStats(); return; }
  if (act === 'batter'){ state.batterIdx = +el.dataset.i; renderStats(); return; }
  if (act === 'pitcher'){ state.pitcherIdx = +el.dataset.i; renderStats(); return; }

  if (act === 'motion'){
    const m = el.dataset.motion;
    if (state.motion === m && state.dancing) state.dancing = false;
    else { state.motion = m; state.dancing = true; }
    /* 박자는 끊지 않고 이어 갑니다 — 관절 스프링이 새 동작으로 부드럽게 넘겨 줍니다 */
    $$('.motion-btn').forEach(b => {
      const on = state.dancing && b.dataset.motion === state.motion;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    return;
  }

  if (act === 'chant'){ playChant(+el.dataset.idx); return; }

  if (act === 'rankmode'){ state.rankMode = el.dataset.mode; renderRank(); return; }
  if (act === 'vote-rank'){ voteRank(el.dataset.type, el.dataset.id); return; }
  if (act === 'shop'){ openShop(); return; }
  if (act === 'buy'){ buyItem(el.dataset.item); return; }
  if (act === 'stadium'){ state.stadiumId = el.dataset.id; renderFood(); return; }
});

document.addEventListener('submit', e => {
  if (e.target.id === 'commentForm'){
    e.preventDefault();
    const nickEl = $('#commentNick'), textEl = $('#commentText');
    const nick = (nickEl.value || '야구팬').trim().slice(0, 10);
    const text = (textEl.value || '').trim();
    if (text.length < 2){ toast('두 글자 이상 적어주세요'); textEl.focus(); return; }
    LS.set('kbo.nick', nick);
    const list = seedComments();
    const c = { id: 'c' + Date.now(), nick, team: state.team, text: text.slice(0, 140), ts: Date.now(), likes: 0, mine: true };
    list.unshift(c);
    LS.set('kbo.comments', list.slice(0, 120));
    const host = $('#commentList');
    host.insertAdjacentHTML('afterbegin', commentHTML(c));
    textEl.value = '';
    toast('💬 의견을 등록했어요');
    return;
  }
  if (e.target.id === 'chatForm'){
    e.preventDefault();
    const input = $('#chatInput');
    const text = (input.value || '').trim();
    if (!text) return;
    pushChat({ id: 'm' + Date.now(), nick: LS.get('kbo.nick', '나'), text: text.slice(0, 80), ts: Date.now(), me: true });
    input.value = '';
    return;
  }
});

$('#sheetClose').addEventListener('click', closeModal);
$('#modalBack').addEventListener('click', closeModal);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

$('#teamPill').addEventListener('click', () => {
  const head = $('#appHead');
  head.classList.toggle('collapsed');
  $('#teamPill').setAttribute('aria-expanded', String(!head.classList.contains('collapsed')));
});

/* 실시간 응원 톡 (데모) */
setInterval(() => {
  if (state.tab !== 'cheer' || document.hidden) return;
  if (Math.random() < 0.55){
    const nick = FAN_NAMES[Math.floor(Math.random() * FAN_NAMES.length)];
    const text = CHEER_SEED.bot[Math.floor(Math.random() * CHEER_SEED.bot.length)];
    pushChat({ id: 'b' + Date.now(), nick, text, ts: Date.now(), me: false });
  }
}, 13000);

/* ───────── 시작 ───────── */
function init(){
  state.team = LS.get('kbo.team', 'LG');
  if (!TEAM_BY_ID[state.team]) state.team = 'LG';
  state.stadiumId = teamOf(state.team).stadiumId;
  renderHeader();
  renderTabbar();
  $$('.panel').forEach(p => p.classList.toggle('active', p.dataset.panel === state.tab));
  renderPanel(state.tab);
  requestAnimationFrame(danceFrame);
  window.KBO = { state, TEAMS, POLLS, STADIUMS };
}

init();
