/* ⚾ 자체 창작 야구 캐릭터 (SVG)
 * 구단 공식 마스코트/선수 사진은 쓰지 않고, 동물 모티브 + 팀 컬러 + 야구 모자/유니폼으로 그린 자체 캐릭터입니다.
 */
'use strict';

let __chUid = 0;

const SPECIES = {
  fox:      { fur:'#F5943F', fur2:'#D9762A', face:'#FFF3E4', ear:'pointy',  tail:'fox',     cap:true },
  lion:     { fur:'#E7AC55', fur2:'#C98432', face:'#FFF1D8', ear:'round',   mane:true,      cap:true },
  tiger:    { fur:'#F5A33C', fur2:'#D97E22', face:'#FFFFFF', ear:'round',   stripes:true,   cap:true },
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

/* ── 머리 (중심 0,0 기준) ── */
function headMarkup(t){
  const s = SPECIES[t.animal] || SPECIES.fox;
  const fur = s.whiteHead ? '#FDF7EF' : s.fur;
  let back = '', front = '';

  /* 귀 · 갈기 · 뿔 등 머리 뒤쪽 */
  if (s.mane){
    let dots = '';
    for (let i = 0; i < 12; i++){
      const a = (Math.PI * 2 / 12) * i;
      dots += `<circle cx="${(Math.cos(a) * 50).toFixed(1)}" cy="${(Math.sin(a) * 50).toFixed(1)}" r="15" fill="${s.fur2}"/>`;
    }
    back += `<g opacity="0.98">${dots}</g><circle r="54" fill="${s.fur2}" opacity="0.55"/>`;
  }
  if (s.ear === 'pointy'){
    back += `<path d="M -40 -22 L -58 -74 L -12 -46 Z" fill="${fur}" stroke="${shade(fur,-18)}" stroke-width="2.5" stroke-linejoin="round"/>
             <path d="M -42 -33 L -51 -63 L -22 -47 Z" fill="#FFC3C9"/>
             <path d="M 40 -22 L 58 -74 L 12 -46 Z" fill="${fur}" stroke="${shade(fur,-18)}" stroke-width="2.5" stroke-linejoin="round"/>
             <path d="M 42 -33 L 51 -63 L 22 -47 Z" fill="#FFC3C9"/>`;
  } else if (s.ear === 'round'){
    back += `<circle cx="-36" cy="-36" r="16" fill="${fur}" stroke="${shade(fur,-18)}" stroke-width="2.5"/>
             <circle cx="-36" cy="-36" r="8.5" fill="#F7B6B6"/>
             <circle cx="36" cy="-36" r="16" fill="${fur}" stroke="${shade(fur,-18)}" stroke-width="2.5"/>
             <circle cx="36" cy="-36" r="8.5" fill="#F7B6B6"/>`;
  } else if (s.ear === 'floppy'){
    back += `<ellipse cx="-44" cy="8" rx="13" ry="30" fill="${s.fur2}" transform="rotate(14 -44 8)"/>
             <ellipse cx="44" cy="8" rx="13" ry="30" fill="${s.fur2}" transform="rotate(-14 44 8)"/>`;
  } else if (s.ear === 'tuft'){
    back += `<path d="M -30 -40 L -38 -66 L -12 -50 Z" fill="${fur}"/>
             <path d="M 30 -40 L 38 -66 L 12 -50 Z" fill="${fur}"/>`;
  }
  if (s.spikes){
    back += `<path d="M 0 -48 L 12 -66 L 6 -46 Z" fill="${s.fur2}"/>
             <path d="M -22 -42 L -30 -62 L -10 -48 Z" fill="${s.fur2}"/>
             <path d="M 22 -42 L 30 -62 L 10 -48 Z" fill="${s.fur2}"/>`;
  }
  if (s.tail === 'fox'){
    back += '';
  }

  /* 얼굴 */
  const eyeY = s.owlEyes ? 2 : 0;
  const eyeR = s.owlEyes ? 12 : 6.6;
  const eyeRy = s.owlEyes ? 13 : 8.6;
  front += `<circle r="46" fill="${fur}" stroke="${shade(fur,-16)}" stroke-width="2.5"/>`;
  if (s.face && s.animal !== 'gull' && s.animal !== 'eagle'){
    front += `<ellipse cx="0" cy="16" rx="22" ry="15" fill="${s.face}"/>`;
  }
  if (s.animal === 'eagle'){
    front += `<path d="M -44 2 Q 0 -22 44 2 Q 20 -2 0 4 Q -20 -2 -44 2 Z" fill="#FFFFFF" opacity=".9"/>`;
  }
  if (s.stripes){
    front += `<g stroke="${shade(s.fur,-52)}" stroke-width="5.5" stroke-linecap="round" fill="none" opacity=".9">
      <path d="M -40 -8 q 9 5 5 15"/><path d="M -36 6 q 8 4 5 12"/>
      <path d="M 40 -8 q -9 5 -5 15"/><path d="M 36 6 q -8 4 -5 12"/>
      <path d="M -26 -24 q 6 7 2 12"/><path d="M 26 -24 q -6 7 -2 12"/>
      <path d="M -21 10 q 7 4 5 11"/><path d="M 21 10 q -7 4 -5 11"/></g>`;
  }
  if (s.owlEyes){
    front += `<circle cx="-19" cy="${eyeY}" r="18" fill="#FFF8EC" stroke="${shade(fur,-14)}" stroke-width="2"/>
              <circle cx="19" cy="${eyeY}" r="18" fill="#FFF8EC" stroke="${shade(fur,-14)}" stroke-width="2"/>`;
  }
  /* 눈 */
  front += `<ellipse cx="-17" cy="${eyeY}" rx="${eyeR}" ry="${eyeRy}" fill="#2C2230"/>
            <ellipse cx="17" cy="${eyeY}" rx="${eyeR}" ry="${eyeRy}" fill="#2C2230"/>
            <circle cx="-14.5" cy="${eyeY - 4}" r="${s.owlEyes ? 3.6 : 2.6}" fill="#FFFFFF"/>
            <circle cx="19.5" cy="${eyeY + 4}" r="${s.owlEyes ? 2.2 : 1.6}" fill="#FFFFFF" opacity=".8"/>
            <circle cx="-19" cy="${eyeY + 4}" r="1.6" fill="#FFFFFF" opacity=".6"/>`;
  if (s.brow){
    front += `<path d="M -27 -16 L -9 -12" stroke="#4A2E1C" stroke-width="4" stroke-linecap="round"/>
              <path d="M 27 -16 L 9 -12" stroke="#4A2E1C" stroke-width="4" stroke-linecap="round"/>`;
  }
  /* 코 · 입 · 볼 */
  if (s.beak === undefined){
    front += `<path d="M -5 8 Q 0 4 5 8 Q 0 14 -5 8 Z" fill="#3A2A2A"/>`;
    front += `<path d="M -9 20 Q 0 29 9 20" stroke="#3A2A2A" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
    if (s.snout) front += `<circle cx="-7" cy="0" r="2" fill="${shade(s.fur,-30)}"/><circle cx="7" cy="0" r="2" fill="${shade(s.fur,-30)}"/>`;
  } else {
    front += `<path d="M -12 12 L 12 12 L 0 26 Z" fill="${s.beak}" stroke="${shade(s.beak,-30)}" stroke-width="2" stroke-linejoin="round"/>`;
    if (s.animal === 'eagle'){
      front += `<path d="M -10 12 L 10 12 L 2 24 Q -2 18 -10 12 Z" fill="${shade(s.beak,-40)}" opacity=".85"/>`;
    }
  }
  front += `<ellipse cx="-28" cy="14" rx="7" ry="4.6" fill="#FF8FA3" opacity=".55"/>
            <ellipse cx="28" cy="14" rx="7" ry="4.6" fill="#FF8FA3" opacity=".55"/>`;

  /* 모자 / 마법사 모자 / 우주 헬멧 */
  const capCol = t.c1, capDark = shade(t.c1, -26);
  if (s.wizard){
    front += `<path d="M -42 -18 Q -34 -96 4 -100 Q 30 -96 42 -18 Z" fill="${capCol}" stroke="${capDark}" stroke-width="2.5" stroke-linejoin="round"/>
              <circle cx="8" cy="-72" r="4" fill="${t.c2 === '#E4002B' ? '#FFD34D' : '#FFD34D'}"/>
              <circle cx="-10" cy="-52" r="3" fill="#FFD34D"/>
              <path d="M -48 -18 Q 0 -6 48 -18 Q 0 -30 -48 -18 Z" fill="${capDark}"/>`;
  } else if (s.helmet){
    front += `<circle r="55" fill="#BFE6FF" opacity=".18"/>
              <circle r="55" fill="none" stroke="#8ED0FF" stroke-width="3.5" opacity=".75"/>
              <path d="M -38 -32 Q -18 -50 2 -46" stroke="#FFFFFF" stroke-width="7" fill="none" stroke-linecap="round" opacity=".8"/>
              <rect x="-17" y="-47" width="34" height="10" rx="5" fill="${t.c1}"/>
              <circle cx="0" cy="-42" r="3.4" fill="#FFF"/>`;
  } else {
    front += `<path d="M -44 -12 A 44 44 0 0 1 44 -12 Z" fill="${capCol}"/>
              <ellipse cx="0" cy="-12" rx="50" ry="8.5" fill="${capDark}"/>
              <ellipse cx="0" cy="-13.5" rx="50" ry="7" fill="${capCol}" opacity=".35"/>
              <circle cx="0" cy="-34" r="10" fill="#FFFFFF" opacity=".95"/>
              <path d="M 0 -40 L 2.6 -35 L 8 -34.4 L 4 -30.6 L 5 -25 L 0 -27.6 L -5 -25 L -4 -30.6 L -8 -34.4 L -2.6 -35 Z" fill="${capCol}"/>`;
  }
  return { back, front };
}

/* ── 전신 ── */
function charSVG(team, opts = {}){
  const t = typeof team === 'string' ? teamOf(team) : team;
  const s = SPECIES[t.animal] || SPECIES.fox;
  const mode = opts.mode || 'full';
  const cls = opts.cls || '';
  const uid = 'chg' + (++__chUid);
  const fur = s.whiteHead ? '#FDF7EF' : s.fur;
  const h = headMarkup(t);

  const head = `
    <g class="ch-head-wrap" transform="translate(100,104)">
      <g class="ch-head">
        ${h.back}
        ${h.front}
      </g>
    </g>`;

  if (mode === 'head'){
    return `<svg class="ch ch-headonly ${cls}" viewBox="40 30 120 122" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <g>${head}</g></svg>`;
  }

  const pants = '#EEF2F8';
  const cape = s.cape ? `
    <g class="ch-cape" transform="translate(100,150)">
      <path d="M -27 6 Q -54 40 -48 72 Q 0 62 48 72 Q 54 40 27 6 Z" fill="${t.c1}" opacity=".95"/>
      <path d="M -27 6 Q -46 34 -42 64" stroke="${shade(t.c1,40)}" stroke-width="2" fill="none" opacity=".45"/>
      <path d="M 0 46 L 3.4 53 L 11 54 L 5.5 59.5 L 6.6 67 L 0 63.4 L -6.6 67 L -5.5 59.5 L -11 54 L -3.4 53 Z" fill="#FFD34D" opacity=".92"/>
      <path d="M -48 72 Q 0 62 48 72 Q 0 78 -48 72 Z" fill="${shade(t.c1,-30)}" opacity=".85"/>
    </g>` : '';

  return `<svg class="ch ${cls}" viewBox="0 0 200 250" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>${glowDefs(uid, t.ink)}</defs>
  <ellipse cx="100" cy="233" rx="56" ry="9" fill="#000" opacity=".28"/>
  <g class="ch-root">
    <g class="ch-back">
      ${cape}
      ${s.wings ? `<path d="M 74 164 Q 44 180 48 212 Q 64 198 80 194 Z" fill="${s.fur2}"/><path d="M 126 164 Q 156 180 152 212 Q 136 198 120 194 Z" fill="${s.fur2}"/>` : ''}
      ${s.tail === 'fox' ? `<path d="M 118 208 Q 178 214 174 178 Q 170 156 152 162 Q 168 178 148 188 Q 138 196 116 194 Z" fill="${s.fur}" stroke="${shade(s.fur,-16)}" stroke-width="2"/><circle cx="169" cy="173" r="9" fill="#FFF6EA"/>` : ''}
      ${s.tail === 'squirrel' ? `<path d="M 120 210 Q 188 204 180 144 Q 174 104 142 112 Q 170 128 162 162 Q 154 192 114 194 Z" fill="${s.fur2}" stroke="${shade(s.fur2,-18)}" stroke-width="2"/><path d="M 142 188 Q 168 176 170 146" stroke="#F2C79B" stroke-width="5" fill="none" stroke-linecap="round" opacity=".5"/>` : ''}
      ${s.tail === 'dino' ? `<path d="M 112 184 Q 160 190 156 158 Q 152 142 140 146 Q 148 164 126 168 Z" fill="${s.fur2}"/>` : ''}
      <g class="ch-leg-l" transform="translate(86,196)">
        <rect x="-8" y="0" width="16" height="26" rx="8" fill="${pants}"/>
        <rect x="-8" y="16" width="16" height="4" fill="${t.c1}" opacity=".8"/>
        <ellipse cx="-1" cy="27" rx="11" ry="6" fill="#1B2330"/>
      </g>
      <g class="ch-leg-r" transform="translate(114,196)">
        <rect x="-8" y="0" width="16" height="26" rx="8" fill="${pants}"/>
        <rect x="-8" y="16" width="16" height="4" fill="${t.c1}" opacity=".8"/>
        <ellipse cx="1" cy="27" rx="11" ry="6" fill="#1B2330"/>
      </g>
      <g class="ch-body" transform="translate(100,150)">
        <path d="M -26 6 Q 0 -4 26 6 L 33 46 Q 0 55 -33 46 Z" fill="${t.c1}" stroke="${shade(t.c1,-30)}" stroke-width="2"/>
        <path d="M -13 4 Q 0 12 13 4" stroke="#FFFFFF" stroke-width="3.2" fill="none"/>
        <path d="M -30 12 Q -34 26 -32 40" stroke="#FFFFFF" stroke-width="2.4" fill="none" opacity=".7"/>
        <path d="M 30 12 Q 34 26 32 40" stroke="#FFFFFF" stroke-width="2.4" fill="none" opacity=".7"/>
        <path d="M 0 8 L 0 44" stroke="#FFFFFF" stroke-width="1.6" opacity=".38"/>
        <circle cx="0" cy="14" r="2" fill="#FFF" opacity=".7"/>
        <circle cx="0" cy="25" r="2" fill="#FFF" opacity=".7"/>
        <text x="0" y="40" text-anchor="middle" font-size="19" font-weight="800" fill="#FFFFFF"
              font-family="ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif">${t.short === 'LG' ? '7' : t.short === 'SSG' ? '11' : t.short === 'KIA' ? '9' : t.short === 'HAN' ? '22' : t.short === 'NC' ? '5' : t.short === 'KT' ? '4' : t.short === 'SAM' ? '8' : t.short === 'DOO' ? '25' : t.short === 'LOT' ? '3' : '10'}</text>
        <rect x="-33" y="45" width="66" height="6" rx="3" fill="#1B2330" opacity=".9"/>
      </g>
      <g class="ch-arm-l" transform="translate(66,158)">
        <rect x="-9" y="-2" width="18" height="44" rx="9" fill="${t.c1}" stroke="${shade(t.c1,-30)}" stroke-width="1.6"/>
        <rect x="-9" y="10" width="18" height="5" fill="#FFFFFF" opacity=".75"/>
        <circle cx="0" cy="44" r="8.5" fill="${fur}" stroke="${shade(fur,-18)}" stroke-width="1.6"/>
      </g>
      <g class="ch-arm-r" transform="translate(134,158)">
        <rect x="-9" y="-2" width="18" height="44" rx="9" fill="${t.c1}" stroke="${shade(t.c1,-30)}" stroke-width="1.6"/>
        <rect x="-9" y="10" width="18" height="5" fill="#FFFFFF" opacity=".75"/>
        <circle cx="0" cy="44" r="8.5" fill="${fur}" stroke="${shade(fur,-18)}" stroke-width="1.6"/>
      </g>
      <g class="ch-stick" transform="translate(134,202) rotate(16)">
        <circle class="ch-glow" cx="0" cy="-43" r="27" fill="url(#${uid})" opacity=".6"/>
        <rect x="-2.8" y="-30" width="5.6" height="32" rx="2.8" fill="#E9EFF8"/>
        <rect x="-4" y="-4" width="8" height="7" rx="2.5" fill="#9AA6B8"/>
        <circle cx="0" cy="-43" r="13" fill="${t.ink}" stroke="#FFFFFF" stroke-width="2"/>
        <path d="M 0 -50 L 2.4 -45.6 L 7.2 -44.9 L 3.6 -41.4 L 4.5 -36.6 L 0 -39 L -4.5 -36.6 L -3.6 -41.4 L -7.2 -44.9 L -2.4 -45.6 Z" fill="#FFFFFF" opacity=".95"/>
      </g>
    </g>
    ${head}
  </g>
</svg>`;
}

/* 캐릭터 부품에 현재 포즈 적용 (t = 0..1 박자 위상) */
function poseCharacter(root, motion, phase, amp = 1){
  const q = sel => root.querySelector(sel);
  const rootG = q('.ch-root'), head = q('.ch-head'),
        aL = q('.ch-arm-l'), aR = q('.ch-arm-r'),
        lL = q('.ch-leg-l'), lR = q('.ch-leg-r'),
        glow = q('.ch-glow');
  if (!rootG) return;
  const th = phase * Math.PI * 2;
  const sin = Math.sin(th), cos = Math.cos(th);
  let y = 0, x = 0, rot = 0, hr = 0, al = 8, ar = -16, ll = 0, lr = 0, g = 0.5;

  if (motion === 'jump'){
    y = -22 * Math.pow(Math.max(0, sin), 1.4) * amp;
    al = 26 + 18 * sin * amp; ar = -34 - 20 * sin * amp;
    ll = 10 + 8 * sin * amp; lr = -10 - 8 * sin * amp;
    hr = sin * 4 * amp; g = 0.55 + 0.45 * Math.abs(sin);
  } else if (motion === 'wave'){
    x = 9 * sin * amp; rot = 7 * sin * amp; hr = -6 * sin * amp;
    al = 108 + 26 * sin * amp; ar = -108 - 26 * sin * amp;
    ll = 4 * sin * amp; lr = -4 * sin * amp; g = 0.45 + 0.35 * Math.abs(sin);
  } else if (motion === 'hurray'){
    y = -12 * Math.abs(sin) * amp;
    al = 124 + 9 * sin * amp; ar = -124 - 9 * sin * amp;
    ll = 6; lr = -6; hr = Math.sin(th * 2) * 3; g = 0.7;
  } else if (motion === 'clap'){
    const k = (sin + 1) / 2;
    al = -38 - 18 * k * amp; ar = 38 + 18 * k * amp;
    y = -3 * Math.abs(sin) * amp; hr = 2 * sin; g = 0.55;
  } else { /* idle */
    y = -1.5 - 1.5 * Math.abs(sin);
    al = 6 + 3 * sin; ar = -12 - 4 * sin;
    hr = 1.6 * sin; g = 0.42 + 0.22 * Math.abs(sin);
  }

  rootG.setAttribute('transform', `translate(${x.toFixed(2)},${y.toFixed(2)}) rotate(${rot.toFixed(2)} 100 196)`);
  if (head) head.setAttribute('transform', `rotate(${hr.toFixed(2)})`);
  if (aL) aL.setAttribute('transform', `translate(66,158) rotate(${al.toFixed(2)})`);
  if (aR) aR.setAttribute('transform', `translate(134,158) rotate(${ar.toFixed(2)})`);
  if (lL) lL.setAttribute('transform', `translate(86,196) rotate(${ll.toFixed(2)})`);
  if (lR) lR.setAttribute('transform', `translate(114,196) rotate(${lr.toFixed(2)})`);
  const stick = q('.ch-stick');
  if (stick){
    const rad = ar * Math.PI / 180;
    const hx = 134 - 44 * Math.sin(rad), hy = 158 + 44 * Math.cos(rad);
    stick.setAttribute('transform', `translate(${hx.toFixed(1)},${hy.toFixed(1)}) rotate(${(16 + 12 * sin).toFixed(1)})`);
  }
  if (glow) glow.setAttribute('opacity', g.toFixed(2));
}
