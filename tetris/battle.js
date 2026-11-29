/* 🐶 코아 블럭 — ⚔️ 가족 실시간 대전
 * GitHub Pages 같은 정적 사이트에서 도는 실시간 방 통신.
 *  - 1순위: 무료 공개 MQTT 브로커(WebSocket) + 내장 MQTT v3.1.1 패킷 클라이언트 (외부 CDN 없음)
 *  - 폴백: 같은 기기/브라우저 안에서의 BroadcastChannel (인터넷이 막혀도 두 탭으로 대전 확인)
 */
(function () {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const Q = new URLSearchParams(location.search);

  const TOPIC = (code) => 'coa/tetris/v1/' + code;
  const MQTT_ENDPOINTS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt',
  ];
  const BC_NAME = 'coa-tetris-battle-v1';
  const STATE_MS = 420;      // 내 보드 상태 전송 주기
  const JOIN_MS = 1800;      // 참가 요청 재전송
  const PING_MS = 2500;      // 대기실 생존 신호
  const ROOM_MS = 2200;      // 방장의 방 정보 방송
  const DROP_MS = 20000;     // 이 시간 동안 소식 없으면 대기실에서 제외
  const SAVE = 'coa-tetris-battle';

  const PC = {
    I: '#8ed0e8', O: '#ffd479', T: '#c9a1e4', S: '#96dba2',
    Z: '#ff9d9d', J: '#9fb2ee', L: '#ffb878', G: '#aeb9c4',
  };

  /* ⚔️ 아이템 대전 — 공격 아이템 (넷마블 스타일) */
  const ATK = {
    gblock: { icon: '🧱', name: '방해 줄 폭탄', short: '+2줄', atk: true },
    speed: { icon: '⚡', name: '스피드 업', short: '6초', atk: true },
    ink: { icon: '🦑', name: '먹물 세례', short: '5초', atk: true },
    flip: { icon: '🔄', name: '좌우 반전', short: '5초', atk: true },
    shield: { icon: '🛡️', name: '방어막', short: '해제', atk: false },
  };
  const ATK_POOL = [['gblock', 26], ['speed', 20], ['ink', 20], ['flip', 18], ['shield', 16]];
  const INV_MAX = 3;

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
  const toast = (msg) => { if (window.CoaMeta && window.CoaMeta.toast) window.CoaMeta.toast(msg); };

  /* ═══════════════ 최소 MQTT 3.1.1 / WebSocket 클라이언트 ═══════════════ */
  const enc = (s) => new TextEncoder().encode(s);
  const dec = new TextDecoder();

  function mstr(s) {
    const b = enc(s);
    return [b.length >> 8, b.length & 255, ...b];
  }
  function vint(n) {
    const out = [];
    do {
      let d = n % 128;
      n = Math.floor(n / 128);
      if (n > 0) d |= 0x80;
      out.push(d);
    } while (n > 0);
    return out;
  }
  function packet(type, flags, body) {
    return new Uint8Array([(type << 4) | flags, ...vint(body.length), ...body]);
  }

  function Mqtt(url, topic, handlers) {
    this.url = url;
    this.topic = topic;
    this.h = handlers || {};
    this.ws = null;
    this.left = new Uint8Array(0);
    this.ready = false;
    this.dead = false;
    this.pid = 1;
    this.ping = null;
  }

  Mqtt.prototype.open = function () {
    const self = this;
    let ws;
    try {
      ws = new WebSocket(this.url, 'mqtt');
    } catch (e) {
      if (self.h.onfail) self.h.onfail('ctor');
      return;
    }
    this.ws = ws;
    ws.binaryType = 'arraybuffer';

    ws.onopen = function () {
      const cid = 'coa' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
      // CONNECT: 프로토콜 MQTT v3.1.1, clean session, keepalive 60s
      ws.send(packet(1, 0, mstr('MQTT').concat([4, 0x02, 0, 60], mstr(cid))));
    };
    ws.onerror = function () {
      if (!self.ready && self.h.onfail) self.h.onfail('error');
    };
    ws.onclose = function () {
      clearInterval(self.ping);
      const wasReady = self.ready;
      self.ready = false;
      if (self.dead) return;
      if (!wasReady && self.h.onfail) self.h.onfail('close');
      else if (wasReady && self.h.onclose) self.h.onclose();
    };
    ws.onmessage = function (ev) {
      let chunk;
      if (ev.data instanceof ArrayBuffer) chunk = new Uint8Array(ev.data);
      else if (typeof ev.data === 'string') chunk = enc(ev.data);
      else chunk = enc(String(ev.data));
      const all = new Uint8Array(self.left.length + chunk.length);
      all.set(self.left);
      all.set(chunk, self.left.length);
      let i = 0;
      while (i < all.length) {
        const type = (all[i] >> 4) & 0x0f;
        let mult = 1, len = 0, j = i + 1, b;
        do {
          if (j >= all.length) { self.left = all.slice(i); return; }
          b = all[j++];
          len += (b & 127) * mult;
          mult *= 128;
        } while (b & 128);
        if (j + len > all.length) { self.left = all.slice(i); return; }
        const body = all.slice(j, j + len);
        i = j + len;
        if (type === 2) { // CONNACK
          if (body[1] === 0) {
            self.ready = true;
            const pid = self.pid++;
            ws.send(packet(8, 2, [pid >> 8, pid & 255, ...mstr(self.topic), 0]));
            clearInterval(self.ping);
            self.ping = setInterval(function () {
              try { if (ws.readyState === 1) ws.send(packet(12, 0, [])); } catch (e) {}
            }, 25000);
            if (self.h.onopen) self.h.onopen(self);
          } else if (self.h.onfail) {
            self.h.onfail('connack' + body[1]);
          }
        } else if (type === 3) { // PUBLISH (QoS 0)
          const tl = (body[0] << 8) | body[1];
          const topic = dec.decode(body.slice(2, 2 + tl));
          const payload = dec.decode(body.slice(2 + tl));
          if (self.h.onmsg) self.h.onmsg(topic, payload);
        }
      }
      self.left = new Uint8Array(0);
    };
  };

  Mqtt.prototype.send = function (msg) {
    if (!this.ws || this.ws.readyState !== 1 || !this.ready) return false;
    try {
      this.ws.send(packet(3, 0, mstr(this.topic).concat(Array.from(enc(msg)))));
      return true;
    } catch (e) {
      return false;
    }
  };

  Mqtt.prototype.close = function () {
    this.dead = true;
    clearInterval(this.ping);
    try { if (this.ws) this.ws.close(); } catch (e) {}
  };

  /* ═══════════════ 같은 기기 안 대전 (BroadcastChannel) ═══════════════ */
  const Local = {
    bc: null,
    topic: null,
    onmsg: null,
    open(topic, onmsg) {
      this.topic = topic;
      this.onmsg = onmsg;
      try {
        this.bc = new BroadcastChannel(BC_NAME);
      } catch (e) {
        this.bc = null;
        return false;
      }
      const self = this;
      this.bc.onmessage = function (ev) {
        const d = ev.data;
        if (!d || d.topic !== self.topic) return;
        if (self.onmsg) self.onmsg(d.topic, d.payload);
      };
      return true;
    },
    send(msg) {
      if (!this.bc) return false;
      try {
        this.bc.postMessage({ topic: this.topic, payload: msg });
        return true;
      } catch (e) {
        return false;
      }
    },
    close() {
      try { if (this.bc) this.bc.close(); } catch (e) {}
      this.bc = null;
      this.onmsg = null;
    },
  };

  /* ═══════════════ 전송 계층 ═══════════════ */
  const Net = {
    kind: 'none',      // 'mqtt' | 'local' | 'none'
    mqtt: null,
    topic: null,
    url: '',
    retries: 0,

    send(msg) {
      if (this.kind === 'mqtt' && this.mqtt) return this.mqtt.send(msg);
      if (this.kind === 'local') return Local.send(msg);
      return false;
    },
    close() {
      if (this.mqtt) { try { this.mqtt.close(); } catch (e) {} }
      this.mqtt = null;
      Local.close();
      this.kind = 'none';
      this.retries = 0;
    },
  };

  function tryMqtt(url, topic, onmsg, waitMs) {
    return new Promise((resolve) => {
      let done = false;
      const finish = (val) => {
        if (done) return;
        done = true;
        resolve(val);
      };
      const c = new Mqtt(url, topic, {
        onmsg,
        onopen: () => finish(c),
        onfail: () => { c.close(); finish(null); },
        onclose: () => { if (Net.mqtt === c) onLost(); },
      });
      c.open();
      setTimeout(() => { if (!done) { c.close(); finish(null); } }, waitMs || 4500);
    });
  }

  function onLost() {
    if (B.screen !== 'room' && B.screen !== 'playing') return;
    setStatus('lost');
    toast('연결이 끊겼어요 · 다시 연결할게요');
    reconnect();
  }

  async function reconnect() {
    if (Net.retries >= 2) { setStatus('offline'); return; }
    Net.retries++;
    const topic = Net.topic;
    const kind = await connect(topic, onMsg, { silent: true });
    if (kind === 'mqtt') {
      Net.retries = 0;
      if (B.host) broadcastRoom(); else joinOnce();
    }
  }

  async function connect(topic, onmsg, opts) {
    const o = opts || {};
    const force = Q.get('net'); // 'local' | 'mqtt'
    if (!o.silent) setStatus('connecting');
    Net.topic = topic;
    if (force !== 'local') {
      const eps = Q.get('broker') ? [Q.get('broker')] : MQTT_ENDPOINTS;
      const wait = Number(Q.get('brokerTimeout') || (o.silent ? 3000 : 4500));
      for (const url of eps) {
        const c = await tryMqtt(url, topic, onmsg, wait);
        if (c) {
          Net.kind = 'mqtt';
          Net.mqtt = c;
          Net.url = url;
          if (!o.silent) setStatus('online');
          return 'mqtt';
        }
      }
    }
    if (force !== 'mqtt') {
      if (Local.open(topic, onmsg)) {
        Net.kind = 'local';
        Net.url = 'local';
        if (!o.silent) setStatus('local');
        return 'local';
      }
    }
    if (!o.silent) setStatus('offline');
    return 'none';
  }

  function setStatus(kind) {
    Net.status = kind;
    const el = $('#battle-net');
    if (!el) return;
    const map = {
      idle: ['⏳', '방을 만들면 자동으로 연결돼요'],
      connecting: ['⏳', '연결 중…'],
      online: ['🌐', '인터넷 연결 · 멀리 있어도 함께해요'],
      local: ['🏠', '이 기기 안에서 연결 · 같은 폰의 탭끼리 대전'],
      lost: ['📡', '연결이 끊겼어요 · 다시 연결 중…'],
      offline: ['⚠️', '연결할 수 없어요 · 잠시 뒤 다시 시도해 주세요'],
    };
    const m = map[kind] || map.idle;
    el.dataset.state = kind;
    el.innerHTML = `<span>${m[0]}</span>${m[1]}`;
    const el2 = $('#room-net');
    if (el2) { el2.dataset.state = kind; el2.innerHTML = `<span>${m[0]}</span>${m[1]}`; }
  }

  /* ═══════════════ 대전 상태 ═══════════════ */
  const B = {
    pid: 'p' + Math.random().toString(36).slice(2, 8),
    screen: 'idle',    // idle | lobby | room | playing
    code: null,
    rid: null,
    host: false,
    members: [],
    others: {},        // pid -> { name, board, score, lines, round, over }
    playing: false,
    connected: false,
    lastHeard: {},
    wins: 0,
    losses: 0,
    counted: false,
    timers: {},
    lastPub: 0,
    lastJoin: 0,
    findDeadline: 0,
    nameOverride: '',
    recv: {},
    inv: [],           // ⚔️ 공격 아이템 슬롯 (최대 3칸)
    target: null,      // 공격 대상 pid
    invMax: INV_MAX,
  };

  function loadStats() {
    try {
      const o = JSON.parse(localStorage.getItem(SAVE) || 'null');
      if (o) { B.wins = o.wins | 0; B.losses = o.losses | 0; }
    } catch (e) {}
  }
  function saveStats() {
    try { localStorage.setItem(SAVE, JSON.stringify({ wins: B.wins, losses: B.losses })); } catch (e) {}
  }

  function myName() {
    if (B.nameOverride) return B.nameOverride;
    const n = window.CoaMeta && window.CoaMeta.player ? window.CoaMeta.player() : '플레이어';
    return n || '플레이어';
  }
  function newCode() { return String(1000 + Math.floor(Math.random() * 9000)); }
  function newRid() { return Math.random().toString(36).slice(2, 8); }
  function hasPlay() {
    return !window.CoaMeta || window.CoaMeta.remaining() > 0;
  }
  function pub(obj) {
    obj.code = B.code;
    obj.rid = B.rid || '';
    Net.send(JSON.stringify(obj));
  }
  function membersPublic() {
    return B.members.map((m) => ({ pid: m.pid, name: m.name }));
  }

  /* ═══════════════ 화면 ═══════════════ */
  function showScreen(name) {
    const ov = $('#overlay');
    ov.dataset.screen = name;
    ov.classList.add('show');
  }

  function openLobby() {
    if (!hasPlay()) {
      toast('오늘 횟수를 다 썼어요! 문제를 풀고 +1회 받아요 📚');
      if (window.CoaMeta && window.CoaMeta.promptCharge) window.CoaMeta.promptCharge();
      return;
    }
    B.screen = 'lobby';
    setStatus(Net.status || 'idle');
    const nm = $('#battle-me');
    if (nm) nm.textContent = myName();
    showScreen('battle');
    const inp = $('#join-code');
    if (inp) inp.value = '';
  }

  function backToStart() {
    leaveRoom({ silent: true });
    const ov = $('#overlay');
    ov.classList.remove('battle-over');
    ov.dataset.screen = 'start';
    ov.classList.add('show');
  }

  function renderRoom() {
    const codeEl = $('#room-code');
    if (codeEl) codeEl.textContent = B.code || '----';
    const list = $('#room-members');
    if (list) {
      const rows = B.members.map((m) => {
        const isHost = B.members[0] && B.members[0].pid === m.pid;
        const me = m.pid === B.pid ? ' me' : '';
        return `<li class="rm${me}">${isHost ? '<span class="rm-crown">👑</span>' : '<span class="rm-dot">🐾</span>'}` +
          `<b>${esc(m.name)}</b>${m.pid === B.pid ? '<i>나</i>' : ''}</li>`;
      }).join('');
      list.innerHTML = rows || '<li class="rm-empty">가족을 기다리는 중…</li>';
    }
    const cnt = $('#room-count');
    if (cnt) cnt.textContent = String(B.members.length);
    const startBtn = $('#btn-room-start');
    if (startBtn) {
      startBtn.hidden = !B.host;
      startBtn.disabled = B.members.length < 2;
      startBtn.textContent = B.members.length < 2 ? '가족을 기다리는 중…' : '게임 시작';
    }
    const wait = $('#room-wait');
    if (wait) wait.hidden = B.host;
    renderBattleRecord();
  }

  function renderBattleRecord() {
    const el = $('#battle-record');
    if (!el) return;
    const total = B.wins + B.losses;
    el.textContent = total ? `가족 대전 전적 ${B.wins}승 ${B.losses}패` : '';
  }

  /* ═══════════════ 방 만들기 / 입장 ═══════════════ */
  async function createRoom() {
    if (!hasPlay()) { toast('오늘 횟수를 다 썼어요! 문제를 풀고 +1회 받아요 📚'); return; }
    if (B.screen === 'room' || B.screen === 'playing') leaveRoom({ silent: true });
    B.code = newCode();
    B.rid = newRid();
    B.host = true;
    B.members = [{ pid: B.pid, name: myName() }];
    B.counted = false;
    await enterRoom();
  }

  async function joinRoom(rawCode) {
    const code = String(rawCode || '').replace(/\D/g, '').slice(0, 4);
    if (code.length !== 4) { toast('방 코드 숫자 4자리를 입력해 주세요'); return; }
    if (!hasPlay()) { toast('오늘 횟수를 다 썼어요! 문제를 풀고 +1회 받아요 📚'); return; }
    if (B.screen === 'room' || B.screen === 'playing') leaveRoom({ silent: true });
    B.code = code;
    B.rid = null;
    B.host = false;
    B.members = [{ pid: B.pid, name: myName() }];
    B.counted = false;
    await enterRoom();
  }

  async function enterRoom() {
    B.screen = 'room';
    showScreen('room');
    renderRoom();
    setStatus('connecting');
    const kind = await connect(TOPIC(B.code), onMsg);
    if (kind === 'none') {
      setStatus('offline');
      toast('연결할 수 없어요 · 잠시 뒤 다시 시도해 주세요');
      return;
    }
    B.connected = true;
    Net.retries = 0;
    startLoops();
    if (B.host) broadcastRoom();
    else { B.findDeadline = Date.now() + 15000; joinOnce(); }
    renderRoom();
  }

  function startLoops() {
    stopLoops();
    if (B.host) {
      B.timers.room = setInterval(broadcastRoom, ROOM_MS);
      B.timers.drop = setInterval(pruneMembers, 3000);
    } else {
      B.timers.join = setInterval(() => {
        if (B.screen === 'room') joinOnce();
        else if (B.screen === 'playing') ping();
      }, JOIN_MS);
      B.timers.ping = setInterval(ping, PING_MS);
    }
    B.timers.state = setInterval(() => {
      if (B.screen === 'playing' && window.CoaGame && window.CoaGame.battleSnapshot) {
        publishState(window.CoaGame.battleSnapshot());
      }
    }, STATE_MS);
  }

  function stopLoops() {
    Object.keys(B.timers).forEach((k) => clearInterval(B.timers[k]));
    B.timers = {};
  }

  function joinOnce() {
    if (!B.code) return;
    if (!B.host && B.screen === 'room' && B.findDeadline && Date.now() > B.findDeadline && !B.rid) {
      toast('방을 찾지 못했어요 · 방 코드를 확인해 주세요');
      B.findDeadline = 0;
    }
    pub({ t: 'join', code: B.code, pid: B.pid, name: myName() });
  }
  function ping() { pub({ t: 'ping', pid: B.pid, name: myName() }); }

  function broadcastRoom() {
    if (!B.host) return;
    pub({
      t: 'room',
      code: B.code,
      host: B.pid,
      members: membersPublic(),
      status: B.screen === 'playing' ? 'playing' : 'waiting',
    });
    B.lastHeard[B.pid] = Date.now();
  }

  function pruneMembers() {
    if (!B.host) return;
    const now = Date.now();
    const keep = B.members.filter((m) => m.pid === B.pid || now - (B.lastHeard[m.pid] || 0) < DROP_MS);
    if (keep.length !== B.members.length) {
      B.members = keep;
      renderRoom();
      broadcastRoom();
    }
  }

  function addMember(pid, name) {
    if (!pid) return;
    B.lastHeard[pid] = Date.now();
    const found = B.members.find((m) => m.pid === pid);
    if (found) {
      if (name && found.name !== name) {
        found.name = name;
        renderRoom();
        broadcastRoom();
      }
      return;
    }
    B.members.push({ pid, name: name || '가족' });
    renderRoom();
    broadcastRoom();
    toast(`${name || '가족'} 님이 들어왔어요 🐾`);
  }

  function removeMember(pid) {
    const m = B.members.find((x) => x.pid === pid);
    const before = B.members.length;
    B.members = B.members.filter((x) => x.pid !== pid);
    if (B.members.length !== before) {
      delete B.lastHeard[pid];
      if (B.target === pid) B.target = null;
      renderRoom();
      renderDock();
      broadcastRoom();
      if (m) toast(`${m.name} 님이 나갔어요`);
    }
  }

  /* ═══════════════ 메시지 ═══════════════ */
  function onMsg(topic, payload) {
    let m;
    try { m = JSON.parse(payload); } catch (e) { return; }
    if (!m || !m.t) return;
    B.recv[m.t] = (B.recv[m.t] || 0) + 1;
    if (B.code && m.code !== B.code) return;
    if (m.pid === B.pid && m.t !== 'room') return;
    if (m.rid && B.rid && m.rid !== B.rid) return;

    switch (m.t) {
      case 'join':
        if (B.host) addMember(m.pid, m.name);
        break;
      case 'room':
        if (!B.host) applyRoom(m);
        break;
      case 'start':
        if (m.pid === B.pid) break;
        onStart(m);
        break;
      case 'st':
        if (m.pid !== B.pid) onOppState(m);
        break;
      case 'atk':
        if (m.to === B.pid) onAttack(m);
        break;
      case 'item_attack':
        if (m.to === B.pid) onItemAttack(m);
        break;
      case 'over':
        if (m.pid !== B.pid) onOppOver(m);
        break;
      case 'bye':
        if (B.host) removeMember(m.pid);
        else if (m.pid === (B.members[0] && B.members[0].pid)) {
          toast('방장이 방을 닫았어요');
          backToStart();
        }
        break;
      case 'ping':
        if (B.host) B.lastHeard[m.pid] = Date.now();
        break;
    }
  }

  function applyRoom(m) {
    B.rid = m.rid || B.rid;
    const list = Array.isArray(m.members) ? m.members : [];
    if (!list.some((x) => x.pid === B.pid)) list.push({ pid: B.pid, name: myName() });
    // 방장을 맨 앞에
    list.sort((a, b) => (a.pid === m.host ? -1 : b.pid === m.host ? 1 : 0));
    B.members = list;
    B.findDeadline = 0;
    renderRoom();
    if (B.screen === 'room' && m.status === 'playing' && !B.playing) {
      // 이미 시작한 방에 늦게 들어온 경우 — 관전만 (다음 판부터 참여)
      toast('이미 게임이 시작됐어요 · 다음 판부터 함께해요');
    }
  }

  /* ═══════════════ 게임 시작 ═══════════════ */
  function hostStart() {
    if (!B.host || B.members.length < 2) {
      toast('가족이 한 명 더 들어와야 시작할 수 있어요');
      return;
    }
    const msg = { t: 'start', code: B.code, rid: B.rid, pid: B.pid, host: B.pid, members: membersPublic(), at: Date.now() };
    pub(msg);
    setTimeout(() => pub(msg), 320);
    setTimeout(() => pub(msg), 760);
    beginGame();
  }

  function onStart(m) {
    if (B.playing) return;
    if (Array.isArray(m.members) && m.members.length) {
      B.members = m.members;
      if (m.host) B.members.sort((a, b) => (a.pid === m.host ? -1 : b.pid === m.host ? 1 : 0));
    }
    if (m.pid === B.pid) return;
    beginGame();
  }

  function beginGame() {
    if (B.playing) return;
    B.playing = true;
    B.screen = 'playing';
    B.counted = false;
    B.others = {};
    B.inv = [];
    B.target = null;
    const others = B.members.filter((m) => m.pid !== B.pid);
    buildRails(others);
    const ok = window.CoaGame && window.CoaGame.battleStart
      ? window.CoaGame.battleStart({ members: otherList(others), code: B.code, host: B.host })
      : false;
    if (!ok) {
      toast('오늘 횟수가 없어 참가할 수 없어요');
      pub({ t: 'bye', pid: B.pid, name: myName() });
      B.playing = false;
      backToStart();
      return;
    }
    if (itemModeOn()) {
      // 시작 선물 1장 — 바로 한 번 쏴 볼 수 있게
      grantCard();
      toast('⚔️ 아이템 대전! 지운 줄로 모은 카드를 탭해 쏘세요');
    }
    renderDock();
  }

  function otherList(list) {
    return (list || []).map((m) => ({ pid: m.pid, name: m.name }));
  }

  /* ═══════════════ 상대 미니 보드 ═══════════════ */
  function buildRails(list) {
    const wrap = $('#opp-list');
    const rail = $('#opp-rail');
    if (!wrap || !rail) return;
    wrap.innerHTML = '';
    (list || []).slice(0, 3).forEach((p) => {
      B.others[p.pid] = { name: p.name, board: '', score: 0, lines: 0, round: 1, over: false };
      const box = document.createElement('div');
      box.className = 'opp-box';
      box.dataset.pid = p.pid;
      box.innerHTML =
        '<span class="opp-name" title="' + esc(p.name) + '">' + esc(p.name) + '</span>' +
        '<canvas class="opp-canvas" width="56" height="112"></canvas>' +
        '<span class="opp-score">0</span>';
      wrap.appendChild(box);
      drawOpp(p.pid);
    });
    if ((list || []).length > 3) {
      const more = document.createElement('div');
      more.className = 'opp-more';
      more.textContent = '+' + (list.length - 3);
      wrap.appendChild(more);
    }
    // 상대 미니 보드를 탭하면 그 사람이 공격 대상이 된다
    wrap.onclick = (ev) => {
      const box = ev.target && ev.target.closest ? ev.target.closest('.opp-box') : null;
      if (!box || !box.dataset.pid || !B.others[box.dataset.pid]) return;
      B.target = box.dataset.pid;
      renderDock();
      attackToast('🎯 ' + nameOf(B.target) + '에게 공격!');
    };
    rail.hidden = !(list || []).length;
    $('#board-wrap').classList.toggle('battle', !!(list || []).length);
  }

  function clearRails() {
    const wrap = $('#opp-list');
    if (wrap) wrap.innerHTML = '';
    const rail = $('#opp-rail');
    if (rail) rail.hidden = true;
    $('#board-wrap').classList.remove('battle');
    B.others = {};
  }

  function drawOpp(pid) {
    const box = document.querySelector('.opp-box[data-pid="' + pid + '"]');
    if (!box) return;
    const cv = box.querySelector('canvas');
    const o = B.others[pid];
    if (!cv || !o) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = cv.clientWidth || 54;
    const H = cv.clientHeight || 108;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
    }
    const c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    c.fillStyle = 'rgba(255,252,244,.92)';
    c.fillRect(0, 0, W, H);
    const cw = W / 10;
    const ch = H / 20;
    // 빈 보드도 격자로 보이게
    c.strokeStyle = 'rgba(180,145,108,.16)';
    c.lineWidth = 1;
    c.beginPath();
    for (let i = 1; i < 10; i++) { c.moveTo(Math.round(i * cw) + 0.5, 0); c.lineTo(Math.round(i * cw) + 0.5, H); }
    for (let j = 1; j < 20; j++) { c.moveTo(0, Math.round(j * ch) + 0.5); c.lineTo(W, Math.round(j * ch) + 0.5); }
    c.stroke();
    const s = o.board || '';
    for (let r = 0; r < 20; r++) {
      for (let col = 0; col < 10; col++) {
        const ch2 = s[r * 10 + col];
        if (!ch2 || ch2 === '.') continue;
        c.fillStyle = PC[ch2] || '#ccc';
        c.fillRect(col * cw + 0.4, r * ch + 0.4, Math.max(1, cw - 0.8), Math.max(1, ch - 0.8));
      }
    }
    if (o.over) {
      c.fillStyle = 'rgba(70,50,36,.55)';
      c.fillRect(0, 0, W, H);
      c.fillStyle = '#fff8ec';
      c.font = 'bold ' + Math.max(9, Math.round(W * 0.2)) + 'px "Jua",sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('탈락', W / 2, H / 2);
    }
  }

  function updateRailMeta(pid) {
    const box = document.querySelector('.opp-box[data-pid="' + pid + '"]');
    const o = B.others[pid];
    if (!box || !o) return;
    const sc = box.querySelector('.opp-score');
    if (sc) sc.textContent = Number(o.score || 0).toLocaleString('ko-KR');
    box.classList.toggle('dead', !!o.over);
  }

  function onOppState(m) {
    if (!B.others[m.pid]) {
      if (!B.playing) return;
      B.others[m.pid] = { name: m.name || '가족', board: '', score: 0, lines: 0, round: 1, over: false };
    }
    const o = B.others[m.pid];
    o.name = m.name || o.name;
    o.board = typeof m.board === 'string' ? m.board : o.board;
    o.score = m.score | 0;
    o.lines = m.lines | 0;
    o.round = m.round | 0;
    if (m.over) o.over = true;
    drawOpp(m.pid);
    updateRailMeta(m.pid);
  }

  /* ═══════════════ 공격 / 방해 줄 ═══════════════ */
  function pickTarget() {
    const pids = B.members.map((m) => m.pid).filter((p) => p !== B.pid);
    if (!pids.length) return null;
    const alive = pids.filter((p) => !(B.others[p] && B.others[p].over));
    const pool = alive.length ? alive : pids;
    const myIdx = Math.max(0, B.members.findIndex((m) => m.pid === B.pid));
    return pool[myIdx % pool.length];
  }

  function nameOf(pid) {
    const m = B.members.find((x) => x.pid === pid);
    return (m && m.name) || (B.others[pid] && B.others[pid].name) || '가족';
  }

  /* ═══════════════ ⚔️ 아이템 공격 — 카드 모으기 · 발사 · 피격 ═══════════════ */
  function itemModeOn() {
    return !!(window.CoaGame && window.CoaGame.itemMode && window.CoaGame.itemMode());
  }

  function pickAttackKind() {
    const total = ATK_POOL.reduce((s, p) => s + p[1], 0);
    let roll = Math.random() * total;
    for (const [k, w] of ATK_POOL) {
      roll -= w;
      if (roll <= 0) return k;
    }
    return 'gblock';
  }

  function currentTarget() {
    if (B.target && B.others[B.target]) return B.target;
    return pickTarget();
  }

  /** game.js 가 줄·아이템 블록을 지웠을 때 호출 — 공격 카드를 1장 준다 */
  function grantCard(kind) {
    if (!B.playing || !itemModeOn()) return false;
    if (B.inv.length >= B.invMax) {
      if (window.CoaGame && window.CoaGame.scoreBonus) window.CoaGame.scoreBonus(50);
      toast('🎁 공격 슬롯이 가득! +50점');
      return false;
    }
    B.inv.push(ATK[kind] ? kind : pickAttackKind());
    renderDock(true);
    return true;
  }

  function clearInv() {
    B.inv = [];
    B.target = null;
    renderDock();
  }

  /** 아이템 슬롯 바 — 대전 + 아이템 ON 에서만 보인다 */
  function renderDock(pulse) {
    const dock = $('#attack-dock');
    if (!dock) return;
    const show = B.playing && itemModeOn();
    dock.hidden = !show;
    if (!show) return;
    $$('.ad-slot').forEach((el, i) => {
      const def = ATK[B.inv[i]];
      el.classList.toggle('empty', !def);
      el.classList.toggle('shield', !!(def && !def.atk));
      el.disabled = !def;
      el.innerHTML = def
        ? '<span class="ad-ico">' + def.icon + '</span><span class="ad-txt">' + def.short + '</span>'
        : '<span class="ad-ico">🎁</span><span class="ad-txt">빈 칸</span>';
      el.setAttribute('aria-label', def ? def.icon + ' ' + def.name + ' 발사 (' + (i + 1) + '번 칸)' : '빈 공격 아이템 칸');
    });
    const tEl = $('#ad-target');
    if (tEl) {
      const to = currentTarget();
      tEl.textContent = to ? '→ ' + nameOf(to) : '→ 상대';
    }
    if (pulse) { dock.classList.remove('pop'); void dock.offsetWidth; dock.classList.add('pop'); }
  }

  /** 슬롯을 탭하면 바로 발사 (방어 아이템은 나에게 사용) */
  function fireItem(i) {
    if (!B.playing) return false;
    const kind = B.inv[i];
    const def = ATK[kind];
    if (!def) return false;
    if (!def.atk) {
      const ok = window.CoaGame && window.CoaGame.useShield ? window.CoaGame.useShield() : false;
      if (!ok) { toast('🛡️ 지금 막을 공격이 없어요'); return false; }
      B.inv.splice(i, 1);
      attackToast('🛡️ ' + def.name + ' 사용!');
      renderDock(true);
      return true;
    }
    const to = currentTarget();
    if (!to) return false;
    B.inv.splice(i, 1);
    pub({ t: 'item_attack', pid: B.pid, to, item: kind, from: myName(), at: Date.now() });
    if (window.CoaAudio && window.CoaAudio.launch) window.CoaAudio.launch();
    flyAttack(def.icon + ' ' + def.name + ' → ' + nameOf(to));
    attackToast(def.icon + ' ' + nameOf(to) + '에게 ' + def.name + '!');
    hitMarker(to, def.icon);
    renderDock(true);
    return true;
  }

  /** 상대가 쏜 공격 아이템을 받았을 때 */
  function onItemAttack(m) {
    const def = ATK[m.item];
    if (!def) return;
    const from = m.from || nameOf(m.pid);
    const ok = window.CoaGame && window.CoaGame.battleItem ? window.CoaGame.battleItem(m.item, from) : false;
    if (window.CoaAudio && window.CoaAudio.hitItem) window.CoaAudio.hitItem(m.item);
    if (ok !== false) {
      attackToast(def.icon + ' ' + from + '의 ' + def.name + '!');
      incomingFlash();
    }
  }

  /** 맞은 상대 미니 보드에 피격 표시 */
  function hitMarker(pid, icon) {
    const box = document.querySelector('.opp-box[data-pid="' + pid + '"]');
    if (!box) return;
    box.classList.remove('hit');
    void box.offsetWidth;
    box.classList.add('hit');
    const ico = document.createElement('span');
    ico.className = 'opp-hit-ico';
    ico.textContent = icon;
    box.appendChild(ico);
    setTimeout(() => { ico.remove(); box.classList.remove('hit'); }, 680);
  }

  /** game.js 에서 줄을 지웠을 때 호출 */
  function localAttack(n, rows) {
    if (!B.playing || !B.connected) return;
    const to = pickTarget();
    if (!to) return;
    pub({ t: 'atk', pid: B.pid, to, n, from: myName(), atkRows: rows });
    flyAttack('💥 ' + nameOf(to) + '에게 ' + n + '줄!');
  }

  function onAttack(m) {
    const from = m.from || nameOf(m.pid);
    attackToast(from + '가 ' + (m.n | 0) + '줄 공격! 💥');
    incomingFlash();
    if (window.CoaGame && window.CoaGame.battleGarbage) {
      window.CoaGame.battleGarbage(m.n | 0, from);
    }
  }

  function attackToast(text) {
    const el = $('#atk-toast');
    if (!el) return;
    el.textContent = text;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(attackToast.t);
    attackToast.t = setTimeout(() => el.classList.remove('show'), 1500);
  }

  function flyAttack(text) {
    const wrap = $('#board-wrap');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'atk-fly';
    el.textContent = text;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 900);
  }

  function incomingFlash() {
    const frame = document.querySelector('.board-frame');
    if (!frame) return;
    frame.classList.remove('incoming');
    void frame.offsetWidth;
    frame.classList.add('incoming');
    setTimeout(() => frame.classList.remove('incoming'), 500);
  }

  /* ═══════════════ 게임 상태 공유 ═══════════════ */
  function publishState(st) {
    if (!B.playing || B.screen !== 'playing' || !st) return;
    const now = Date.now();
    if (now - B.lastPub < STATE_MS) return;
    B.lastPub = now;
    pub({
      t: 'st', pid: B.pid, name: myName(),
      board: st.board, score: st.score, lines: st.lines, round: st.round,
      over: !!st.over,
    });
  }

  /* ═══════════════ 끝 / 승패 ═══════════════ */
  function publishOver(st) {
    if (!B.playing) return;
    pub({ t: 'over', pid: B.pid, name: myName(), score: st.score, lines: st.lines, round: st.round });
    const alive = Object.keys(B.others).filter((pid) => !B.others[pid].over);
    finishBattle(alive.length === 0);
  }

  function onOppOver(m) {
    const o = B.others[m.pid];
    if (o) {
      o.over = true;
      drawOpp(m.pid);
      updateRailMeta(m.pid);
    }
    const left = Object.keys(B.others).filter((pid) => !B.others[pid].over);
    attackToast('🏁 ' + (m.name || nameOf(m.pid)) + ' 탈락!' + (left.length ? '' : ' · 내가 마지막!'));
    if (!left.length && B.playing) {
      finishBattle(true);
      if (window.CoaGame && window.CoaGame.battleWin) window.CoaGame.battleWin();
    }
  }

  function finishBattle(won) {
    if (B.counted) return;
    B.counted = true;
    if (won) B.wins++;
    else B.losses++;
    saveStats();
    renderBattleRecord();
    const toastEl = $('#atk-toast');
    if (toastEl) toastEl.classList.remove('show');
    const ov = $('#overlay');
    if (ov) ov.classList.toggle('battle-over', B.playing || true);
    const el = $('#battle-line');
    if (el) {
      el.hidden = false;
      el.textContent = (won ? '🏆 승리!' : '😢 패배') + ' · 전적 ' + B.wins + '승 ' + B.losses + '패';
    }
  }

  /* ═══════════════ 나가기 ═══════════════ */
  function leaveRoom(opts) {
    const o = opts || {};
    if (B.code && B.connected) pub({ t: 'bye', pid: B.pid, name: myName() });
    stopLoops();
    Net.close();
    B.connected = false;
    B.playing = false;
    B.screen = 'idle';
    B.code = null;
    B.rid = null;
    B.host = false;
    B.members = [];
    B.counted = false;
    B.lastPub = 0;
    B.findDeadline = 0;
    B.inv = [];
    B.target = null;
    clearRails();
    renderDock();
    setStatus('idle');
  }

  function backToRoom() {
    if (!B.code) { backToStart(); return; }
    B.playing = false;
    clearRails();
    showScreen('room');
    B.screen = 'room';
    renderRoom();
    renderDock();
    if (!B.connected) { reconnect(); }
    else if (B.host) broadcastRoom();
    else joinOnce();
  }

  /* ═══════════════ 이벤트 연결 ═══════════════ */
  function wire() {
    const on = (sel, ev, fn) => { const el = $(sel); if (el) el.addEventListener(ev, fn); };

    $$('[data-mode]').forEach((b) => b.addEventListener('click', () => {
      const mode = b.dataset.mode;
      $$('[data-mode]').forEach((x) => x.classList.toggle('on', x === b));
      if (mode === 'battle') openLobby();
    }));

    on('#btn-battle-back', 'click', backToStart);
    on('#btn-battle-create', 'click', createRoom);
    on('#btn-battle-join', 'click', () => joinRoom(($('#join-code') || {}).value));
    const codeInput = $('#join-code');
    if (codeInput) {
      codeInput.addEventListener('input', () => {
        codeInput.value = codeInput.value.replace(/\D/g, '').slice(0, 4);
      });
      codeInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); joinRoom(codeInput.value); }
        else if (e.key !== 'Tab') e.stopPropagation();
      });
    }
    on('#btn-room-start', 'click', hostStart);
    $$('.ad-slot').forEach((el) => {
      el.addEventListener('click', (ev) => {
        ev.preventDefault();
        fireItem(Number(el.dataset.slot) || 0);
      });
    });
    on('#btn-room-leave', 'click', backToStart);
    on('#btn-room-copy', 'click', async () => {
      try {
        await navigator.clipboard.writeText(String(B.code || ''));
        toast('방 코드 ' + B.code + ' 를 복사했어요');
      } catch (e) {
        toast('방 코드는 ' + B.code + ' 예요');
      }
    });
    on('#btn-battle-name', 'click', () => {
      if (window.CoaMeta && window.CoaMeta.setPlayer) {
        const name = myName();
        toast('이름은 시작 화면에서 바꿀 수 있어요 · 지금은 ' + name);
      }
    });
    const whoBox = document.querySelector('.who[data-who="battle"]');
    if (whoBox) {
      const sync = () => { const el = $('#battle-me'); if (el) el.textContent = myName(); };
      whoBox.addEventListener('click', () => setTimeout(sync, 30));
      whoBox.addEventListener('input', sync);
    }
  }

  /* ═══════════════ 공개 API ═══════════════ */
  window.CoaBattle = {
    ready: true,
    openLobby,
    leaveRoom,
    backToRoom,
    publishState,
    publishOver,
    localAttack,
    grantCard,
    renderDock,
    clearInv,
    fireItem,
    state() {
      return {
        screen: B.screen,
        code: B.code,
        rid: B.rid,
        host: B.host,
        pid: B.pid,
        name: myName(),
        transport: Net.kind,
        url: Net.url,
        status: Net.status,
        connected: B.connected,
        members: B.members.map((m) => ({ pid: m.pid, name: m.name })),
        others: Object.keys(B.others).map((pid) => ({
          pid, name: B.others[pid].name, score: B.others[pid].score,
          over: B.others[pid].over, cells: (B.others[pid].board || '').replace(/\./g, '').length,
        })),
        wins: B.wins,
        losses: B.losses,
        playing: B.playing,
        inv: B.inv.slice(),
        target: B.target || pickTarget(),
        recv: Object.assign({}, B.recv),
      };
    },
    stats() { return { wins: B.wins, losses: B.losses }; },
    _debug: {
      resetRoom() { leaveRoom({ silent: true }); backToStart(); },
      forceLocal() {
        const u = new URL(location.href);
        u.searchParams.set('net', 'local');
        return u.toString();
      },
      setStats(w, l) { B.wins = w | 0; B.losses = l | 0; saveStats(); renderBattleRecord(); },
      setName(n) { B.nameOverride = String(n || '').slice(0, 10); const el = $('#battle-me'); if (el) el.textContent = myName(); return myName(); },
      openLobby,
      createRoom,
      joinRoom,
      hostStart,
      backToStart,
      send(payload) { let o; try { o = JSON.parse(payload); } catch (e) { return false; } if (o && o.t) { onMsg(TOPIC(B.code), payload); return true; } return false; },
      attackSelf(n) { onAttack({ pid: 'test', from: '테스트', n: n | 0 }); },
      itemSelf(kind) { onItemAttack({ pid: 'test', from: '테스트', item: kind }); },
      setInv(list) { B.inv = (list || []).slice(0, B.invMax); renderDock(); return B.inv.slice(); },
      fire(i) { return fireItem(i || 0); },
      grant(kind) { return grantCard(kind); },
      setTarget(pid) { B.target = pid || null; renderDock(); return B.target; },
    },
  };

  loadStats();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire);
  else wire();
  setStatus('idle');
})();
