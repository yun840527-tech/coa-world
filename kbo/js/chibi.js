/* ⚾ 자체 창작 야구 캐릭터 (SVG) + 부드러운 60fps 안무 엔진
 * 구단 공식 마스코트/선수 사진은 쓰지 않고, 동물 모티브 + 팀 컬러 + 야구 모자/유니폼으로 그린 자체 캐릭터입니다.
 *
 * 움직임은 매 프레임(requestAnimationFrame) 스프링(감쇠 진동)으로 관절 목표값을 따라가게 해서
 * 안무를 바꾸거나 멈춰도 끊기지 않고, 귀·꼬리·망토·응원봉은 위상 지연(follow-through)으로 살랑 따라 흔들립니다.
 * 112BPM 박자 위상(phase)에 맞춰 몸통 스쿼시&스트레치 · 팔 호 스윙 · 다리 스텝 · 고개 · 표정이 함께 리듬을 탑니다.
 */
'use strict';

let __chUid = 0;
const TAU = Math.PI * 2;

/* 관절 기준 좌표 (viewBox 200x250, 발밑 원점) */
const RIG = {
  cx: 100, ground: 236,
  hip: -50,          /* 골반(상체 회전축) y */
  torsoTop: -48,     /* 유니폼 어깨선 y */
  shX: 27, shY: -42, /* 어깨 관절 */
  elbow: 18, wrist: 22,
  neck: -54, headY: -96,
  legX: 15, knee: 22
};

const SPECIES = {
  fox:      { fur:'#F5943F', fur2:'#D9762A', face:'#FFF3E4', ear:'pointy',  tail:'fox',     cap:true },
  lion:     { fur:'#E7AC55', fur2:'#C98432', face:'#FFF1D8', ear:'round',   mane:true,      cap:true },
  tiger:    { fur:'#F5A33C', fur2:'#D97E22', face:'#FFF6EC', ear:'round',   stripes:true,   cap:true },
  bear:     { fur:'#A9784E', fur2:'#8A5C39', face:'#EACBA6', ear:'round',   cap:true },
  gull:     { fur:'#F6F9FE', fur2:'#C7D3E3', face:'#FFFFFF', ear:'none',    beak:'#F6A623', wings:true, cap:true },
  eagle:    { fur:'#8A5A3B', fur2:'#6C432B', face:'#FDF7EF', ear:'none',    beak:'#F2B02E', brow:true, whiteHead:true, cap:true },
  dino:     { fur:'#7CC47A', fur2:'#579C5F', face:'#D8F2CF', ear:'none',    spikes:true,    snout:true, cap:true },
  spacedog: { fur:'#F3E3C8', fur2:'#DCC5A2', face:'#FFF8EC', ear:'floppy',  helmet:true },
  owl:      { fur:'#B98A5E', fur2:'#96703F', face:'#F3E1C6', ear:'tuft',    beak:'#F0A93B', owlEyes:true, wizard:true },
  squirrel: { fur:'#C97840', fur2:'#A85E2C', face:'#FBEAD6', ear:'pointy',  tail:'squirrel', cape:true, cap:true }
};

function glowDefs(id, color){
  return `<radialGradient id="${id}" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${color}" stop-opacity="0.95"/>
      <stop offset="55%" stop-color="${color}" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="${color}" stop-opacity="0"/>
    </radialGradient>`;
}

function shade(hex, amt){
  const h = hex.replace('#','');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  let r = (n >> 16) + amt, g = ((n >> 8) & 255) + amt, b = (n & 255) + amt;
  r = Math.max(0, Math.min(255, r)); g = Math.max(0, Math.min(255, g)); b = Math.max(0, Math.min(255, b));
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}

/* ── 머리 (중심 0,0 기준) ──────────────────────────────────────── */
function headMarkup(t){
  const s = SPECIES[t.animal] || SPECIES.fox;
  const fur = s.whiteHead ? '#FBF3E6' : s.fur;
  const line = shade(fur, -28);
  const furLine = shade(s.fur, -22);
  let back = '', front = '';

  /* ── 귀 · 갈기 · 뿔 (머리 뒤) ── */
  if (s.mane){
    let dots = '';
    for (let i = 0; i < 13; i++){
      const a = (TAU / 13) * i - 0.1;
      dots += `<circle cx="${(Math.cos(a) * 44).toFixed(1)}" cy="${(Math.sin(a) * 44).toFixed(1)}" r="12.5" fill="${s.fur2}"/>`;
    }
    back += `<g opacity=".98">${dots}</g><circle r="45" fill="${s.fur2}" opacity=".5"/>`;
  }
  if (s.ear === 'pointy'){
    const ear = `<path d="M -11 9 L -14 -32 L 15 -4 Z" fill="${fur}" stroke="${furLine}" stroke-width="2.4" stroke-linejoin="round"/>
                 <path d="M -7 3 L -9 -21 L 8 -2 Z" fill="#FFC0C6"/>`;
    back += `<g class="ch-ear ch-ear-l" data-b="translate(-27,-30)" transform="translate(-27,-30)">${ear}</g>
             <g class="ch-ear ch-ear-r" data-b="translate(27,-30) scale(-1,1)" transform="translate(27,-30) scale(-1,1)">${ear}</g>`;
  } else if (s.ear === 'round'){
    const ear = `<circle r="14" fill="${fur}" stroke="${furLine}" stroke-width="2.4"/><circle r="7.6" fill="#F9B4B9"/>`;
    back += `<g class="ch-ear ch-ear-l" data-b="translate(-33,-31)" transform="translate(-33,-31)">${ear}</g>
             <g class="ch-ear ch-ear-r" data-b="translate(33,-31)" transform="translate(33,-31)">${ear}</g>`;
  } else if (s.ear === 'tuft'){
    back += `<g class="ch-ear ch-ear-l" data-b="translate(-21,-38)" transform="translate(-21,-38)">
               <path d="M -9 6 L -13 -17 L 8 -4 Z" fill="${fur}" stroke="${furLine}" stroke-width="2" stroke-linejoin="round"/></g>
             <g class="ch-ear ch-ear-r" data-b="translate(21,-38)" transform="translate(21,-38)">
               <path d="M 9 6 L 13 -17 L -8 -4 Z" fill="${fur}" stroke="${furLine}" stroke-width="2" stroke-linejoin="round"/></g>`;
  }
  if (s.spikes){
    back += `<path d="M 0 -40 L 8 -58 L 4 -38 Z" fill="${s.fur2}" stroke="${shade(s.fur2,-22)}" stroke-width="1.5"/>
             <path d="M -20 -36 L -27 -52 L -8 -39 Z" fill="${s.fur2}" stroke="${shade(s.fur2,-22)}" stroke-width="1.5"/>
             <path d="M 20 -36 L 27 -52 L 8 -39 Z" fill="${s.fur2}" stroke="${shade(s.fur2,-22)}" stroke-width="1.5"/>`;
  }

  /* ── 얼굴 ── */
  front += `<ellipse cx="0" cy="0" rx="42" ry="40" fill="${fur}" stroke="${line}" stroke-width="2.6"/>
            <ellipse cx="-13" cy="-23" rx="17" ry="10" fill="#FFFFFF" opacity=".16" transform="rotate(-18 -13 -23)"/>`;

  if (s.ear === 'floppy'){
    front += `<g class="ch-ear ch-ear-l" data-b="translate(-35,-6)" transform="translate(-35,-6)">
                <ellipse cx="-3" cy="23" rx="11" ry="25" fill="${s.fur2}" stroke="${shade(s.fur2,-18)}" stroke-width="2" transform="rotate(9 -3 23)"/></g>
              <g class="ch-ear ch-ear-r" data-b="translate(35,-6)" transform="translate(35,-6)">
                <ellipse cx="3" cy="23" rx="11" ry="25" fill="${s.fur2}" stroke="${shade(s.fur2,-18)}" stroke-width="2" transform="rotate(-9 3 23)"/></g>`;
  }
  if (s.face && s.animal !== 'gull' && s.animal !== 'eagle'){
    front += `<ellipse cx="0" cy="22" rx="18" ry="11.5" fill="${s.face}"/>`;
  }
  if (s.animal === 'eagle'){
    front += `<path d="M -41 3 Q 0 -22 41 3 Q 19 -4 0 2 Q -19 -4 -41 3 Z" fill="#FFFFFF" opacity=".92"/>`;
  }
  if (s.stripes){
    front += `<g stroke="${shade(s.fur,-54)}" stroke-width="4.2" stroke-linecap="round" fill="none" opacity=".9">
      <path d="M -41 -2 q 8 1 12 4"/><path d="M -42 7 q 8 1 12 4"/><path d="M -39 16 q 7 1 11 4"/>
      <path d="M 41 -2 q -8 1 -12 4"/><path d="M 42 7 q -8 1 -12 4"/><path d="M 39 16 q -7 1 -11 4"/>
      <path d="M -9 -26 q 4 5 2 9"/><path d="M 9 -26 q -4 5 -2 9"/></g>`;
  }

  /* 눈 (깜빡임은 매 프레임 scaleY) */
  const owl = s.owlEyes;
  const eye = sx => `<g class="ch-eye ch-eye-${sx > 0 ? 'r' : 'l'}" data-b="translate(${sx * 15},5)" transform="translate(${sx * 15},5)">
      ${owl ? `<circle r="14.5" fill="#FFF8EC" stroke="${shade(fur,-16)}" stroke-width="2"/>` : ''}
      <ellipse rx="${owl ? 6.4 : 7.4}" ry="${owl ? 7.9 : 8.9}" fill="#332A38"/>
      <circle cx="${sx * -2}" cy="-3" r="${owl ? 3.8 : 3.9}" fill="#FFFFFF"/>
      <circle cx="${sx * 2.4}" cy="4" r="1.8" fill="#FFFFFF" opacity=".72"/>
    </g>`;
  front += eye(-1) + eye(1);

  /* 눈썹 (독수리만 진하게 — 나머지는 모자 챙 아래라 생략) */
  if (s.brow){
    front += `<g class="ch-brow" data-b="translate(0,-9)" transform="translate(0,-9)">
        <path d="M -25 -1 Q -18 -5 -11 -1" stroke="#4A2E1C" stroke-width="4" fill="none" stroke-linecap="round"/>
        <path d="M 25 -1 Q 18 -5 11 -1" stroke="#4A2E1C" stroke-width="4" fill="none" stroke-linecap="round"/>
      </g>`;
  } else {
    front += `<g class="ch-brow" data-b="translate(0,-9)" transform="translate(0,-9)">
        <path d="M -24 -1 Q -18 -4 -12 -1" stroke="${shade(fur,-34)}" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".55"/>
        <path d="M 24 -1 Q 18 -4 12 -1" stroke="${shade(fur,-34)}" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".55"/>
      </g>`;
  }

  /* 코 · 입 */
  if (s.beak === undefined){
    front += `<path d="M -3.8 14.4 Q 0 11.4 3.8 14.4 Q 0 18.4 -3.8 14.4 Z" fill="#4A3644"/>`;
    if (s.snout) front += `<circle cx="-8" cy="2" r="1.8" fill="${shade(s.fur,-34)}"/><circle cx="8" cy="2" r="1.8" fill="${shade(s.fur,-34)}"/>`;
  } else {
    front += `<path d="M -9.5 14 L 9.5 14 L 0 27 Z" fill="${s.beak}" stroke="${shade(s.beak,-34)}" stroke-width="2" stroke-linejoin="round"/>
              <path d="M -7 13.5 L 7 13.5 L 2 21 Q -2 16 -7 13.5 Z" fill="${shade(s.beak,-44)}" opacity=".7"/>`;
  }
  front += `<g class="ch-mouth" data-b="translate(0,23.5)" transform="translate(0,23.5)">
      <path class="ch-smile" d="M -8.6 0 Q -4.2 5 0 1.4 Q 4.2 5 8.6 0" stroke="#4A3644" stroke-width="2.7" fill="none" stroke-linecap="round"/>
      <g class="ch-mouth-o" data-b="translate(0,2)" transform="translate(0,2)" opacity="0">
        <ellipse rx="6.4" ry="6" fill="#4A3644"/>
        <path d="M -3.8 2.4 Q 0 6.4 3.8 2.4 Z" fill="#FF8FA3" opacity=".95"/>
      </g>
    </g>`;

  /* 볼 */
  front += `<ellipse class="ch-cheek" cx="-26" cy="19" rx="7" ry="4.4" fill="#FF8FA3" opacity=".45"/>
            <ellipse class="ch-cheek" cx="26" cy="19" rx="7" ry="4.4" fill="#FF8FA3" opacity=".45"/>`;

  /* ── 모자 · 마법사 모자 · 우주 헬멧 ── */
  const capC = t.c1, capD = shade(t.c1, -30);
  if (s.wizard){
    const wiz = t.c1 === '#1B1B1F' || t.c1 === '#131230' ? t.c2 : shade(t.c1, 24);
    front += `<g class="ch-cap">
        <path d="M -38 -11 Q -29 -52 3 -60 Q 27 -54 38 -11 Z" fill="${wiz}" stroke="${shade(wiz,-34)}" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M -44 -11 Q 0 -1 44 -11 Q 0 -22 -44 -11 Z" fill="${shade(wiz,-18)}"/>
        <circle cx="6" cy="-41" r="3.2" fill="#FFD34D"/><circle cx="-8" cy="-26" r="2.4" fill="#FFD34D"/><circle cx="14" cy="-22" r="2" fill="#FFD34D"/>
      </g>`;
  } else if (s.helmet){
    front += `<g class="ch-cap">
        <circle r="50" fill="#BFE6FF" opacity=".16"/>
        <circle r="50" fill="none" stroke="#8ED0FF" stroke-width="3" opacity=".7"/>
        <path d="M -30 -25 Q -15 -43 3 -39" stroke="#FFFFFF" stroke-width="5.6" fill="none" stroke-linecap="round" opacity=".75"/>
        <rect x="-15" y="-44" width="30" height="9" rx="4.5" fill="${capC}"/>
        <circle cx="0" cy="-39.5" r="2.8" fill="#FFFFFF"/>
      </g>`;
  } else {
    front += `<g class="ch-cap">
        <path d="M -41 -12 A 41 37 0 0 1 41 -12 Z" fill="${capC}"/>
        <ellipse cx="0" cy="-12" rx="42" ry="6.4" fill="${capD}"/>
        <path d="M -42 -12 Q 0 -3.6 42 -12 Q 0 -19 -42 -12 Z" fill="${capC}"/>
        <circle cx="0" cy="-32" r="7.6" fill="#FFFFFF" opacity=".95"/>
        <path d="M 0 -37.6 L 2.1 -33.4 L 6.6 -32.8 L 3.2 -29.8 L 4 -25.2 L 0 -27.6 L -4 -25.2 L -3.2 -29.8 L -6.6 -32.8 L -2.1 -33.4 Z" fill="${capC}"/>
        <circle cx="0" cy="-43" r="2.6" fill="${capD}"/>
      </g>`;
  }

  return { back, front };
}

/* ── 전신 ─────────────────────────────────────────────────────── */
function charSVG(team, opts = {}){
  const t = typeof team === 'string' ? teamOf(team) : team;
  const s = SPECIES[t.animal] || SPECIES.fox;
  const mode = opts.mode || 'full';
  const cls = opts.cls || '';
  const uid = 'chg' + (++__chUid);
  const fur = s.whiteHead ? '#FBF3E6' : s.fur;
  const h = headMarkup(t);

  if (mode === 'head'){
    return `<svg class="ch ch-headonly ${cls}" viewBox="-60 -70 120 124" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <g class="ch-head" transform="translate(0,4)">${h.back}${h.front}</g></svg>`;
  }

  const pants = '#F1F6FD', pantsLine = '#D3DEEE', shoe = '#20283A';
  const armFur = shade(fur, -5), armLine = shade(fur, -34);
  const num = (PLAYERS[t.id] && PLAYERS[t.id].batters[0]) ? PLAYERS[t.id].batters[0].num : 10;
  const capD = shade(t.c1, -34);

  const cape = s.cape ? `
    <g class="ch-cape" data-b="translate(0,${RIG.shY - 2})" transform="translate(0,${RIG.shY - 2})">
      <path d="M -24 0 Q -46 24 -42 58 Q 0 48 42 58 Q 46 24 24 0 Z" fill="${t.c1}" opacity=".96"/>
      <path d="M -42 58 Q 0 48 42 58 Q 0 64 -42 58 Z" fill="${capD}" opacity=".85"/>
      <path d="M 0 27 L 2.9 34 L 10 35 L 4.6 40 L 5.8 47 L 0 43 L -5.8 47 L -4.6 40 L -10 35 L -2.9 34 Z" fill="#FFD34D"/>
    </g>` : '';

  const tail = s.tail === 'fox' ? `
    <g class="ch-tail" data-b="translate(18,${RIG.hip + 14})" transform="translate(18,${RIG.hip + 14})">
      <path d="M -4 -2 Q 22 14 40 4 Q 58 -6 48 -26 Q 40 -42 26 -33 Q 44 -25 32 -8 Q 22 6 -4 12 Z"
            fill="${s.fur}" stroke="${shade(s.fur,-18)}" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="42" cy="-28" r="8.5" fill="#FFF6EA"/>
    </g>` : s.tail === 'squirrel' ? `
    <g class="ch-tail" data-b="translate(16,${RIG.hip + 8})" transform="translate(16,${RIG.hip + 8})">
      <path d="M -4 4 Q 26 20 44 8 Q 66 -10 54 -38 Q 44 -60 24 -50 Q 48 -40 34 -14 Q 24 2 -4 16 Z"
            fill="${s.fur2}" stroke="${shade(s.fur2,-20)}" stroke-width="2" stroke-linejoin="round"/>
      <path d="M 30 4 Q 46 -8 46 -32" stroke="#F2C79B" stroke-width="5" fill="none" stroke-linecap="round" opacity=".45"/>
    </g>` : s.animal === 'dino' ? `
    <g class="ch-tail" data-b="translate(16,${RIG.hip + 20})" transform="translate(16,${RIG.hip + 20})">
      <path d="M -4 6 Q 26 12 34 -4 Q 40 -16 26 -14 Q 32 -2 12 4 Z" fill="${s.fur2}" stroke="${shade(s.fur2,-20)}" stroke-width="2"/>
    </g>` : '';

  const wings = s.wings ? `
    <path class="ch-wing-l" d="M -20 -44 Q -44 -30 -48 4 Q -36 -4 -20 -7 Z" fill="${s.fur2}" opacity=".92"/>
    <path class="ch-wing-r" d="M 20 -44 Q 44 -30 48 4 Q 36 -4 20 -7 Z" fill="${s.fur2}" opacity=".92"/>` : '';

  const leg = side => {
    const x = side * RIG.legX, su = side < 0 ? 'l' : 'r';
    return `<g class="ch-leg ch-leg-${su}" data-b="translate(${x},${RIG.hip})" transform="translate(${x},${RIG.hip})">
      <rect x="-9.2" y="-8" width="18.4" height="30" rx="9.2" fill="${pants}" stroke="${pantsLine}" stroke-width="1.6"/>
      <path d="M -9.2 -1 L 9.2 -1" stroke="${t.c1}" stroke-width="3.6" opacity=".9"/>
      <g class="ch-shin ch-shin-${su}" data-b="translate(0,${RIG.knee})" transform="translate(0,${RIG.knee})">
        <rect x="-7.4" y="-1" width="14.8" height="19" rx="6.8" fill="${t.c1}"/>
        <rect x="-7.4" y="3.6" width="14.8" height="3.6" fill="#FFFFFF" opacity=".85"/>
        <ellipse cx="${side * 1.6}" cy="21" rx="10.2" ry="5.2" fill="${shoe}"/>
        <ellipse cx="${side * 1.6 - 2}" cy="19" rx="4" ry="1.7" fill="#FFFFFF" opacity=".45"/>
      </g>
    </g>`;
  };

  const stick = `
    <g class="ch-stick" data-b="translate(0,${RIG.wrist})" transform="translate(0,${RIG.wrist})">
      <circle class="ch-glow" cx="0" cy="-38" r="20" fill="url(#${uid})" opacity=".55"/>
      <rect x="-2.6" y="-30" width="5.2" height="33" rx="2.6" fill="#E9EFF8"/>
      <rect x="-3.8" y="-2" width="7.6" height="6.4" rx="2.4" fill="#9AA6B8"/>
      <circle cx="0" cy="-38" r="12" fill="${t.ink}" stroke="#FFFFFF" stroke-width="2"/>
      <path d="M 0 -44.4 L 2.2 -40.1 L 6.9 -39.5 L 3.4 -36.3 L 4.2 -31.6 L 0 -34 L -4.2 -31.6 L -3.4 -36.3 L -6.9 -39.5 L -2.2 -40.1 Z" fill="#FFFFFF" opacity=".95"/>
    </g>`;

  const arm = side => {
    const x = side * RIG.shX, su = side < 0 ? 'l' : 'r';
    return `<g class="ch-arm ch-arm-${su}" data-b="translate(${x},${RIG.shY})" transform="translate(${x},${RIG.shY})">
      <rect x="-8.4" y="-5" width="16.8" height="23" rx="8.4" fill="${t.c1}" stroke="${capD}" stroke-width="1.8"/>
      <rect x="-8.4" y="2.4" width="16.8" height="4.4" fill="#FFFFFF" opacity=".82"/>
      <circle cx="0" cy="${RIG.elbow}" r="7.8" fill="${armFur}" stroke="${armLine}" stroke-width="1.7"/>
      <g class="ch-fore ch-fore-${su}" data-b="translate(0,${RIG.elbow})" transform="translate(0,${RIG.elbow})">
        <rect x="-7" y="-6" width="14" height="27" rx="7" fill="${armFur}" stroke="${armLine}" stroke-width="1.9"/>
        ${side > 0 ? stick : ''}
        <circle cx="0" cy="${RIG.wrist}" r="8.2" fill="${armFur}" stroke="${armLine}" stroke-width="1.9"/>
        <circle cx="-2.4" cy="${RIG.wrist - 1.8}" r="2.3" fill="#FFFFFF" opacity=".25"/>
      </g>
    </g>`;
  };

  return `<svg class="ch ${cls}" viewBox="0 0 200 250" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>${glowDefs(uid, t.ink)}</defs>
  <g class="ch-shadow" data-b="translate(${RIG.cx},${RIG.ground + 2})" transform="translate(${RIG.cx},${RIG.ground + 2})">
    <ellipse cx="0" cy="0" rx="43" ry="7" fill="#000" opacity=".32"/>
  </g>
  <g class="ch-root" transform="translate(${RIG.cx},${RIG.ground})">
    ${leg(-1)}
    ${leg(1)}
    <g class="ch-hip" transform="translate(0,${RIG.hip})">
      ${cape}
      ${tail}
      ${wings}
      <g class="ch-torso" transform="scale(1,1)">
        <rect x="-7.6" y="-64" width="15.2" height="18" rx="7.6" fill="${fur}" stroke="${shade(fur,-26)}" stroke-width="1.6"/>
        <path d="M -25 ${RIG.torsoTop} Q 0 ${RIG.torsoTop - 9} 25 ${RIG.torsoTop} L 32 -11 Q 32 5 0 7 Q -32 5 -32 -11 Z"
              fill="${t.c1}" stroke="${capD}" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M -25 ${RIG.torsoTop} Q -31 -26 -32 -11 Q -22 -4 -18 -8 L -18 ${RIG.torsoTop + 1} Z" fill="${shade(t.c1,-16)}" opacity=".42"/>
        <path d="M -13 ${RIG.torsoTop + 1} L 0 ${RIG.torsoTop + 12} L 13 ${RIG.torsoTop + 1}"
              stroke="#FFFFFF" stroke-width="3.4" fill="none" opacity=".92" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M 0 -30 L 0 1" stroke="#FFFFFF" stroke-width="1.5" opacity=".34"/>
        <circle cx="0" cy="-30" r="1.6" fill="#FFFFFF" opacity=".65"/>
        <circle cx="0" cy="-20" r="1.6" fill="#FFFFFF" opacity=".65"/>
        <text x="0" y="-9" text-anchor="middle" font-size="18" font-weight="800" fill="#FFFFFF"
              font-family="ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif">${num}</text>
        <path d="M -31 2 Q 0 9 31 2" stroke="${shade(t.c1,-40)}" stroke-width="3" fill="none" opacity=".5"/>
      </g>
      ${arm(-1)}
      ${arm(1)}
      <g class="ch-neck" transform="translate(0,${RIG.neck})">
        <g class="ch-head" transform="rotate(0) translate(0,${RIG.headY - RIG.neck})">
          ${h.back}
          ${h.front}
        </g>
      </g>
    </g>
  </g>
</svg>`;
}

/* ── 안무 엔진 ─────────────────────────────────────────────────── */
const CH_STATE = new WeakMap();
const MOTION_KINDS = { jump: 1, wave: 1, hurray: 1, clap: 1, idle: 1 };

/* 관절별 스프링(각속도 w, 감쇠비 z). 낮은 w·낮은 z = 더 느리고 탄력 있게 따라옴 */
const SPR = {
  rootX: [21, .88, 320], rootY: [26, .78, 440], rootRot: [19, .8, 200],
  lean: [21, .86, 280], tSX: [26, .8, 1.8], tSY: [26, .8, 1.8],
  headRot: [17, .7, 300], headY: [21, .8, 240],
  aL: [27, .88, 620], aR: [27, .88, 620], fL: [24, .82, 780], fR: [24, .82, 780], fS: [26, .8, 3],
  lL: [23, .8, 520], lR: [23, .8, 520], sL: [23, .76, 620], sR: [23, .76, 620],
  brow: [24, .9, 80], mouth: [30, .85, 9], cheek: [20, .9, 5], glow: [15, .9, 7]
};
const SPR2 = { earL: [11, .42, 600], earR: [11, .42, 600], tail: [10, .36, 600], cape: [12, .4, 500], stick: [17, .5, 760] };

function poseTargets(kind, ph, t, amp){
  const o = {
    rootX: 0, rootY: 0, rootRot: 0, lean: 0, tSX: 1, tSY: 1,
    headRot: 0, headY: 0, aL: 7, aR: -9, fL: 7, fR: 7, fS: 1,
    lL: 0, lR: 0, sL: 0, sR: 0, brow: 0, mouth: 0.06, cheek: 0.42, glow: 0.45
  };
  const sn = Math.sin(ph * TAU), cs = Math.cos(ph * TAU);

  if (kind === 'jump'){
    /* 박자마다 바닥을 차고 솟는 점프 — 착지 순간 몸통이 눌리는 스쿼시 */
    const h = Math.pow(Math.max(0, Math.sin(Math.PI * ph)), 0.9);
    const sq = Math.pow(Math.max(0, cs), 4);
    o.rootY = -24 * h * amp;
    o.rootRot = 1.2 * sn * amp;
    o.lean = -1.6 * h;
    o.tSY = 1 + 0.12 * h - 0.13 * sq;
    o.tSX = 1 - 0.05 * h + 0.085 * sq;
    o.aL = 26 + 52 * h; o.aR = -(26 + 52 * h);
    o.fL = 14 + 20 * h; o.fR = 14 + 20 * h;
    o.fS = 1 - 0.1 * h;
    o.headRot = -2.4 * h + 1.2 * sn;
    o.headY = 3.2 * sq - 1.6 * h;
    o.lL = -4 - 7 * h; o.lR = 4 + 7 * h;
    o.sL = 5 + 12 * h; o.sR = 5 + 12 * h;
    o.brow = 2.2 * h;
    o.mouth = 0.2 + 0.5 * h;
    o.glow = 0.45 + 0.5 * h;
  } else if (kind === 'wave'){
    /* 좌우로 무게를 옮기며 양팔을 번갈아 크게 흔드는 웨이브 */
    const w = sn;
    o.rootX = 10 * w * amp;
    o.rootY = -2 - 2.5 * Math.abs(w);
    o.rootRot = 2.2 * w;
    o.lean = -3.4 * w;
    o.tSX = 1 + 0.02 * w;
    o.tSY = 1 - 0.015 * Math.abs(w);
    o.headRot = 5.5 * w;
    o.headY = -1 - 0.8 * Math.abs(w);
    o.aL = 112 - 36 * w; o.aR = -(112 + 36 * w);
    o.fL = 15 + 6 * w; o.fR = 15 - 6 * w;
    o.lL = 2 + 3.4 * w; o.lR = -2 + 3.4 * w;
    o.sL = 3.4 * Math.max(0, w); o.sR = 3.4 * Math.max(0, -w);
    o.brow = 1.4;
    o.mouth = 0.2 + 0.18 * Math.max(0, w);
    o.glow = 0.55;
  } else if (kind === 'hurray'){
    /* 만세 — 양팔을 끝까지 올리고 박자마다 가볍게 뜀 */
    const h = Math.max(0, Math.sin(Math.PI * ph));
    o.rootY = -10 * h * amp;
    o.lean = -2.6 - 1.6 * h;
    o.tSY = 1 + 0.05 * h;
    o.tSX = 1 - 0.02 * h;
    o.aL = 118 + 7 * h; o.aR = -(118 + 7 * h);
    o.fL = -22 - 5 * h; o.fR = -22 - 5 * h;
    o.fS = 0.94;
    o.headRot = -3 + 2.2 * h;
    o.headY = -1.6 * h;
    o.lL = -3 - 2 * h; o.lR = 3 + 2 * h;
    o.sL = 4 * h; o.sR = 4 * h;
    o.brow = 2.4;
    o.mouth = 0.7;
    o.glow = 0.7;
  } else if (kind === 'clap'){
    /* 박수 — 박자에 손뼉이 마주치고 몸이 살짝 숙여짐 */
    const k = Math.pow(Math.max(0, cs), 2.5);
    o.rootY = -1.5 - 2.5 * k;
    o.lean = 1 + 3.4 * k;
    o.tSY = 1 - 0.035 * k;
    o.tSX = 1 + 0.02 * k;
    o.aL = 24 - 30 * k; o.aR = -(24 - 30 * k);
    o.fL = 106 + 14 * k; o.fR = 106 + 14 * k;
    o.fS = 0.97 - 0.12 * k;
    o.headRot = 1.2 * sn;
    o.headY = 2.2 * k;
    o.lL = 2 * k; o.lR = -2 * k;
    o.brow = 1.2;
    o.mouth = 0.1 + 0.3 * k;
    o.glow = 0.5;
  } else {
    /* idle — 숨쉬기 + 가만한 무게 이동 (춤을 멈춰도 계속 살아 있게) */
    const br = Math.sin(t * 1.63);
    const sw = Math.sin(t * 0.47);
    const sw2 = Math.sin(t * 0.31 + 1.1);
    o.rootX = 1.7 * sw;
    o.rootY = -1.2 - 1.3 * (0.5 + 0.5 * br);
    o.lean = 1.1 * sw;
    o.tSY = 1 + 0.016 * br;
    o.tSX = 1 - 0.01 * br;
    o.headRot = 2.4 * sw2 + 0.8 * sw;
    o.headY = -0.9 * br;
    o.aL = 7 + 2.6 * Math.sin(t * 0.44);
    o.aR = -9 - 2.6 * Math.sin(t * 0.51 + 0.6);
    o.fL = 7 + 3 * Math.sin(t * 0.39 + 2);
    o.fR = 8 + 3 * Math.sin(t * 0.45 + 1.4);
    o.lL = 0.6 * sw; o.lR = -0.6 * sw;
    o.brow = 0;
    o.mouth = 0.05 + 0.03 * br;
    o.glow = 0.4 + 0.1 * Math.max(0, br);
  }
  return o;
}

function chEls(svg){
  const q = s => svg.querySelector(s);
  return {
    root: q('.ch-root'), hip: q('.ch-hip'), torso: q('.ch-torso'), neck: q('.ch-neck'),
    head: q('.ch-head'), aL: q('.ch-arm-l'), aR: q('.ch-arm-r'),
    fL: q('.ch-fore-l'), fR: q('.ch-fore-r'),
    lL: q('.ch-leg-l'), lR: q('.ch-leg-r'), sL: q('.ch-shin-l'), sR: q('.ch-shin-r'),
    earL: q('.ch-ear-l'), earR: q('.ch-ear-r'), tail: q('.ch-tail'), cape: q('.ch-cape'),
    stick: q('.ch-stick'), eyeL: q('.ch-eye-l'), eyeR: q('.ch-eye-r'),
    brow: q('.ch-brow'), mouthO: q('.ch-mouth-o'), smile: q('.ch-smile'),
    cheeks: Array.from(svg.querySelectorAll('.ch-cheek')),
    glow: q('.ch-glow'), shadow: q('.ch-shadow')
  };
}

/* 목표값을 최고 속도(rate)로만 이동시킨 뒤 스프링이 따라가게 한다.
 * 이렇게 하면 안무를 바꿀 때 100도 넘는 팔 각도 차이가 한 프레임에 튀지 않고(뚝딱거림 방지)
 * 일정한 속도로 미끄러지듯 옮겨 가며, 스프링이 시작·끝을 부드럽게 감싼다. */
function springTo(st, k, target, dt, w, z, rate){
  let tgt = st.tgt[k];
  if (tgt === undefined){
    tgt = target;
    st.tgt[k] = tgt;
  } else {
    const d = target - tgt, mx = rate * dt;
    tgt = Math.abs(d) <= mx ? target : tgt + Math.sign(d) * mx;
    st.tgt[k] = tgt;
  }
  let x = st.x[k], v = st.v[k] || 0;
  if (x === undefined){ st.x[k] = tgt; st.v[k] = 0; return tgt; }
  const n = Math.max(1, Math.ceil(dt / 0.006));
  const h = dt / n;
  for (let i = 0; i < n; i++){
    const a = w * w * (tgt - x) - 2 * z * w * v;
    v += a * h; x += v * h;
  }
  st.x[k] = x; st.v[k] = v;
  return x;
}

function blinkOpen(st, t){
  if (!st.nextBlink) st.nextBlink = t + 1.4 + Math.random() * 1.8;
  if (t >= st.nextBlink){
    st.blinks = [t];
    if (Math.random() < 0.28) st.blinks.push(t + 0.19);
    st.nextBlink = t + 2.2 + Math.random() * 3.2;
  }
  let eye = 1;
  for (const b of (st.blinks || [])){
    const d = t - b;
    if (d >= 0 && d < 0.1) eye = Math.min(eye, Math.max(0.07, 1 - Math.sin(Math.PI * d / 0.1)));
  }
  return eye;
}

/* 캐릭터 부품에 현재 포즈 적용 (phase = 0..1 박자 위상) */
function poseCharacter(svg, motion, phase, amp = 1){
  if (!svg || !svg.querySelector) return;
  let st = CH_STATE.get(svg);
  const now = performance.now();
  if (!st){
    st = { el: chEls(svg), x: {}, v: {}, tgt: {}, last: now, nextBlink: 0, blinks: [] };
    CH_STATE.set(svg, st);
  }
  let dt = (now - st.last) / 1000;
  st.last = now;
  if (!(dt > 0) || dt > 0.25) dt = 1 / 60;
  if (dt > 0.06) dt = 0.06;

  const t = now / 1000;
  const kind = MOTION_KINDS[motion] ? motion : 'idle';
  const ph = ((phase % 1) + 1) % 1;
  const A = poseTargets(kind, ph, t, amp);
  /* 위상 지연(follow-through): 0.07박자 늦은 자세를 귀·꼬리·망토·응원봉이 따라갑니다 */
  const B = poseTargets(kind, (((ph - 0.07) % 1) + 1) % 1, t - 0.07, amp);
  const wag = Math.sin((t - 0.09) * 2.1);
  A.earL = -0.45 * B.headRot + 1.15 * B.lean + 1.1 * wag;
  A.earR = -0.45 * B.headRot + 1.15 * B.lean + 1.1 * Math.sin((t - 0.09) * 2.1 + 0.45);
  A.tail = -1.3 * B.lean + 5.5 * Math.sin((t - 0.12) * 2.4);
  A.cape = -1.2 * B.lean - 3.5 * (B.rootX - A.rootX);
  A.stick = -(B.aR - A.aR) * 0.45 - (B.fR - A.fR) * 0.25;

  const X = {};
  for (const k in A){
    const sp = SPR[k] || SPR2[k] || [22, 0.8, 600];
    X[k] = springTo(st, k, A[k], dt, sp[0], sp[1], sp[2]);
  }
  applyPose(st.el, X, blinkOpen(st, t));
}

function setT(el, v){ if (el) el.setAttribute('transform', v); }
const base = (el, extra) => el ? ((el.dataset && el.dataset.b) || '') + extra : '';

function applyPose(e, X, eye){
  if (!e.root) return;
  const sx = Math.max(.86, Math.min(1.14, X.tSX));
  const sy = Math.max(.86, Math.min(1.16, X.tSY));
  const up = Math.max(0, Math.min(1, -X.rootY / 26));

  setT(e.root, `translate(${(RIG.cx + X.rootX).toFixed(2)},${(RIG.ground + X.rootY).toFixed(2)}) rotate(${X.rootRot.toFixed(2)})`);
  setT(e.hip, `translate(0,${RIG.hip}) rotate(${X.lean.toFixed(2)})`);
  setT(e.torso, `scale(${sx.toFixed(3)},${sy.toFixed(3)})`);
  setT(e.neck, `translate(0,${(RIG.neck * sy + X.headY).toFixed(2)})`);
  setT(e.head, `rotate(${X.headRot.toFixed(2)}) translate(0,${(RIG.headY - RIG.neck).toFixed(2)})`);

  const shY = (RIG.shY * sy).toFixed(2);
  setT(e.aL, `translate(${(RIG.shX * -1 * sx).toFixed(2)},${shY}) rotate(${X.aL.toFixed(2)})`);
  setT(e.aR, `translate(${(RIG.shX * sx).toFixed(2)},${shY}) rotate(${X.aR.toFixed(2)})`);
  const fs = Math.max(.55, Math.min(1, X.fS));
  setT(e.fL, `translate(0,${RIG.elbow}) rotate(${(-X.fL).toFixed(2)}) scale(1,${fs.toFixed(3)})`);
  setT(e.fR, `translate(0,${RIG.elbow}) rotate(${X.fR.toFixed(2)}) scale(1,${fs.toFixed(3)})`);

  setT(e.lL, `translate(${-RIG.legX},${RIG.hip}) rotate(${X.lL.toFixed(2)})`);
  setT(e.lR, `translate(${RIG.legX},${RIG.hip}) rotate(${X.lR.toFixed(2)})`);
  setT(e.sL, `translate(0,${RIG.knee}) rotate(${X.sL.toFixed(2)})`);
  setT(e.sR, `translate(0,${RIG.knee}) rotate(${X.sR.toFixed(2)})`);

  if (e.earL) setT(e.earL, base(e.earL, ` rotate(${X.earL.toFixed(2)})`));
  if (e.earR) setT(e.earR, base(e.earR, ` rotate(${X.earR.toFixed(2)})`));
  if (e.tail) setT(e.tail, base(e.tail, ` rotate(${X.tail.toFixed(2)})`));
  if (e.cape) setT(e.cape, base(e.cape, ` rotate(${X.cape.toFixed(2)})`));

  /* 응원봉: 손목이 봉을 세워 들도록 팔 각도의 일부를 상쇄 */
  if (e.stick){
    const armA = X.aR + X.fR;
    setT(e.stick, base(e.stick, ` rotate(${(9 - X.stick - armA * 0.72).toFixed(2)})`));
  }

  const ey = Math.max(.07, Math.min(1, eye));
  if (e.eyeL) setT(e.eyeL, base(e.eyeL, ` scale(1,${ey.toFixed(3)})`));
  if (e.eyeR) setT(e.eyeR, base(e.eyeR, ` scale(1,${ey.toFixed(3)})`));
  if (e.brow) setT(e.brow, base(e.brow, ` translate(0,${(-X.brow).toFixed(2)})`));

  const m = Math.max(0, Math.min(1, X.mouth));
  if (e.smile) e.smile.setAttribute('opacity', (1 - m).toFixed(2));
  if (e.mouthO){
    e.mouthO.setAttribute('opacity', Math.min(1, m * 1.3).toFixed(2));
    setT(e.mouthO, base(e.mouthO, ` scale(${(0.72 + 0.4 * m).toFixed(2)},${Math.max(0.15, m).toFixed(2)})`));
  }
  const ck = Math.max(0, Math.min(0.9, 0.3 + 0.4 * m));
  e.cheeks.forEach(c => c.setAttribute('opacity', ck.toFixed(2)));
  if (e.glow) e.glow.setAttribute('opacity', Math.max(0, Math.min(1, X.glow)).toFixed(2));
  if (e.shadow){
    setT(e.shadow, `translate(${(RIG.cx + X.rootX * 0.55).toFixed(1)},${RIG.ground + 2}) scale(${(1 - 0.3 * up).toFixed(3)},${(1 - 0.45 * up).toFixed(3)})`);
    e.shadow.setAttribute('opacity', (1 - 0.4 * up).toFixed(2));
  }
}
