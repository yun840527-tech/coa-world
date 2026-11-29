/* ============================================================
   💎 보석 그림 — 인라인 SVG 스프라이트
   6종(빨강 하트 · 파랑 물방울 · 노랑 별 · 초록 클로버 · 보라 포도 · 주황 오렌지)
   + 특수 블록(가로/세로 로켓 · TNT 폭탄 · 무지개 구슬 · 🚁 프로펠러)
   + 보물(🥚 황금알)
   ============================================================ */
(function () {
  'use strict';

  var COLORS = [
    { name: '빨강', hex: '#ff5d73', deep: '#c9314b', light: '#ffb6c2' },
    { name: '파랑', hex: '#4aa8ff', deep: '#2364c4', light: '#b3dcff' },
    { name: '노랑', hex: '#ffd23f', deep: '#d69a00', light: '#ffeaa0' },
    { name: '초록', hex: '#4ecb71', deep: '#238a45', light: '#a8ecc0' },
    { name: '보라', hex: '#a97bf0', deep: '#6d3cbb', light: '#d8c2fb' },
    { name: '주황', hex: '#ff9a3d', deep: '#d25c05', light: '#ffcfa4' }
  ];

  var FACE = [
    { x: 50, y: 43 },  // 하트
    { x: 50, y: 62 },  // 물방울
    { x: 50, y: 54 },  // 별
    { x: 50, y: 50 },  // 클로버
    { x: 50, y: 58 },  // 포도
    { x: 50, y: 55 }   // 오렌지
  ];

  function grad(i) {
    var c = COLORS[i];
    return '<linearGradient id="rg' + i + '" x1="0.15" y1="0" x2="0.75" y2="1">' +
      '<stop offset="0" stop-color="' + c.light + '"/>' +
      '<stop offset="0.45" stop-color="' + c.hex + '"/>' +
      '<stop offset="1" stop-color="' + c.deep + '"/>' +
      '</linearGradient>';
  }

  function face(i) {
    var f = FACE[i];
    var x = f.x, y = f.y;
    return '' +
      '<ellipse cx="' + (x - 19) + '" cy="' + (y + 6) + '" rx="5.4" ry="3.6" fill="#ff8ea0" opacity=".45"/>' +
      '<ellipse cx="' + (x + 19) + '" cy="' + (y + 6) + '" rx="5.4" ry="3.6" fill="#ff8ea0" opacity=".45"/>' +
      '<ellipse cx="' + (x - 10) + '" cy="' + y + '" rx="4" ry="4.8" fill="#432a2f"/>' +
      '<ellipse cx="' + (x + 10) + '" cy="' + y + '" rx="4" ry="4.8" fill="#432a2f"/>' +
      '<circle cx="' + (x - 11.3) + '" cy="' + (y - 1.8) + '" r="1.5" fill="#fff"/>' +
      '<circle cx="' + (x + 8.7) + '" cy="' + (y - 1.8) + '" r="1.5" fill="#fff"/>' +
      '<path d="M' + (x - 7) + ' ' + (y + 8) + ' Q' + x + ' ' + (y + 14) + ' ' + (x + 7) + ' ' + (y + 8) + '" ' +
      'fill="none" stroke="#432a2f" stroke-width="3.2" stroke-linecap="round"/>';
  }

  /* ---- 6종 모양 ---- */
  function symbol(i) {
    var c = COLORS[i];
    var body = '';
    switch (i) {
      case 0: // 하트
        body = '<path d="M50 89 C23 71 13 53 13 38 C13 25 22 16 34 16 C42 16 47 21 50 27 ' +
          'C53 21 58 16 66 16 C78 16 87 25 87 38 C87 53 77 71 50 89 Z" ' +
          'fill="url(#rg0)" stroke="' + c.deep + '" stroke-width="2.5"/>' +
          '<path d="M33 27 C26 30 24 38 25 43" fill="none" stroke="#fff" stroke-width="7" ' +
          'stroke-linecap="round" opacity=".55"/>';
        break;
      case 1: // 물방울
        body = '<path d="M50 9 C50 9 83 47 83 63 C83 81 68 93 50 93 C32 93 17 81 17 63 ' +
          'C17 47 50 9 50 9 Z" fill="url(#rg1)" stroke="' + c.deep + '" stroke-width="2.5"/>' +
          '<path d="M34 58 C30 64 30 72 34 78" fill="none" stroke="#fff" stroke-width="7" ' +
          'stroke-linecap="round" opacity=".55"/>';
        break;
      case 2: // 별
        body = '<polygon points="50,12 61,39 90,41 68,60 75,88 50,73 25,88 32,60 10,41 39,39" ' +
          'fill="url(#rg2)" stroke="' + c.deep + '" stroke-width="9" stroke-linejoin="round"/>' +
          '<polygon points="50,12 61,39 90,41 68,60 75,88 50,73 25,88 32,60 10,41 39,39" ' +
          'fill="url(#rg2)" stroke="' + c.hex + '" stroke-width="4" stroke-linejoin="round"/>' +
          '<path d="M36 36 C41 32 47 31 52 32" fill="none" stroke="#fff" stroke-width="6" ' +
          'stroke-linecap="round" opacity=".5"/>';
        break;
      case 3: // 클로버
        body = '<g fill="url(#rg3)" stroke="' + c.deep + '" stroke-width="2.5">' +
          '<circle cx="34" cy="34" r="21"/><circle cx="66" cy="34" r="21"/>' +
          '<circle cx="34" cy="66" r="21"/><circle cx="66" cy="66" r="21"/></g>' +
          '<path d="M50 78 Q56 88 64 92" fill="none" stroke="' + c.deep + '" stroke-width="5" stroke-linecap="round"/>' +
          '<circle cx="30" cy="27" r="6" fill="#fff" opacity=".45"/>';
        break;
      case 4: // 포도
        body = '<g fill="url(#rg4)" stroke="' + c.deep + '" stroke-width="2.2">' +
          '<circle cx="34" cy="42" r="14"/><circle cx="54" cy="38" r="14"/><circle cx="70" cy="49" r="13"/>' +
          '<circle cx="38" cy="61" r="14"/><circle cx="58" cy="59" r="14"/>' +
          '<circle cx="49" cy="77" r="13"/><circle cx="70" cy="70" r="11"/></g>' +
          '<path d="M52 27 Q56 14 70 12 Q68 26 54 31 Z" fill="#5cc47b" stroke="#2c7d47" stroke-width="2"/>' +
          '<path d="M52 27 Q48 18 40 15" fill="none" stroke="#2c7d47" stroke-width="3" stroke-linecap="round"/>' +
          '<circle cx="30" cy="36" r="5" fill="#fff" opacity=".45"/>';
        break;
      default: // 오렌지
        body = '<circle cx="50" cy="57" r="36" fill="url(#rg5)" stroke="' + c.deep + '" stroke-width="2.5"/>' +
          '<path d="M50 22 Q44 12 36 10 Q36 20 46 25" fill="#5cc47b" stroke="#2c7d47" stroke-width="2"/>' +
          '<path d="M30 36 C24 44 24 54 27 62" fill="none" stroke="#fff" stroke-width="7" ' +
          'stroke-linecap="round" opacity=".5"/>';
        break;
    }
    return body + face(i);
  }

  function sprite() {
    var defs = '';
    for (var i = 0; i < COLORS.length; i++) defs += grad(i);
    var syms = '';
    for (var k = 0; k < COLORS.length; k++) {
      syms += '<symbol id="gem' + k + '" viewBox="0 0 100 100">' + symbol(k) + '</symbol>';
    }

    // 무지개 구슬
    syms += '<symbol id="gemRainbow" viewBox="0 0 100 100">' +
      '<circle cx="50" cy="52" r="38" fill="#fffdf6" stroke="#b8a68f" stroke-width="2.5"/>' +
      '<g fill="none" stroke-linecap="round">' +
        '<path d="M19 62 A31 31 0 0 1 81 62" stroke="#ff6b7d" stroke-width="8"/>' +
        '<path d="M27 62 A23 23 0 0 1 73 62" stroke="#ffb03a" stroke-width="8"/>' +
        '<path d="M35 62 A15 15 0 0 1 65 62" stroke="#ffd94f" stroke-width="8"/>' +
        '<path d="M43 62 A7 7 0 0 1 57 62" stroke="#5cc47b" stroke-width="8"/>' +
      '</g>' +
      '<circle cx="50" cy="52" r="38" fill="url(#rgRainSheen)" opacity=".55"/>' +
      '<path d="M74 26 L77 34 L85 37 L77 40 L74 48 L71 40 L63 37 L71 34 Z" fill="#fff" opacity=".9"/>' +
      '<ellipse cx="39" cy="72" rx="3.6" ry="4.4" fill="#432a2f"/>' +
      '<ellipse cx="61" cy="72" rx="3.6" ry="4.4" fill="#432a2f"/>' +
      '<circle cx="37.8" cy="70.4" r="1.4" fill="#fff"/><circle cx="59.8" cy="70.4" r="1.4" fill="#fff"/>' +
      '<path d="M43 78 Q50 84 57 78" fill="none" stroke="#432a2f" stroke-width="3" stroke-linecap="round"/>' +
      '</symbol>';

    // 로켓 (오른쪽을 향함)
    syms += '<symbol id="ovRocket" viewBox="0 0 100 100">' +
      '<path d="M20 50 Q8 42 6 50 Q8 58 20 50 Z" fill="#ffd166" stroke="#e0a020" stroke-width="2"/>' +
      '<path d="M22 44 L36 34 L62 34 Q82 50 62 66 L36 66 Z" fill="#fffaf0" stroke="#b07b3f" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M62 34 Q84 50 62 66 Z" fill="#ff8a4c" stroke="#c9551a" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<circle cx="45" cy="50" r="6.2" fill="#8ecbff" stroke="#3f7fb8" stroke-width="2"/>' +
      '<path d="M36 34 L26 24 L40 30 Z" fill="#ff8a4c" stroke="#c9551a" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M36 66 L26 76 L40 70 Z" fill="#ff8a4c" stroke="#c9551a" stroke-width="2" stroke-linejoin="round"/>' +
      '</symbol>';

    // TNT 폭탄
    syms += '<symbol id="ovBomb" viewBox="0 0 100 100">' +
      '<path d="M60 30 Q64 16 76 12" fill="none" stroke="#8a6a4a" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M76 12 L79 4 L84 11 L92 8 L86 16 L92 22 L83 21 L79 29 L75 20 Z" fill="#ffd166" stroke="#f28c1a" stroke-width="2"/>' +
      '<circle cx="52" cy="60" r="27" fill="#4c3a3a" stroke="#2c1f1f" stroke-width="3"/>' +
      '<circle cx="52" cy="60" r="27" fill="url(#rgBombSheen)" opacity=".6"/>' +
      '<rect x="42" y="28" width="20" height="10" rx="4" fill="#2c1f1f"/>' +
      '<ellipse cx="34" cy="60" rx="4" ry="5" fill="#ffd166"/>' +
      '<ellipse cx="70" cy="60" rx="4" ry="5" fill="#ffd166"/>' +
      '<ellipse cx="34" cy="60" rx="1.8" ry="2.4" fill="#4c3a3a"/>' +
      '<ellipse cx="70" cy="60" rx="1.8" ry="2.4" fill="#4c3a3a"/>' +
      '<path d="M42 72 Q52 79 62 72" fill="none" stroke="#ffd166" stroke-width="3" stroke-linecap="round"/>' +
      '</symbol>';

    // 🚁 프로펠러 — 보석 위에 얹히는 회전 날개
    syms += '<symbol id="ovPropeller" viewBox="0 0 100 100">' +
      '<ellipse cx="50" cy="26" rx="35" ry="16" fill="#fff6cf" opacity=".26"/>' +
      '<rect x="46.5" y="26" width="7" height="12" rx="3.5" fill="#9a7448"/>' +
      '<g>' +
        '<animateTransform attributeName="transform" type="rotate" from="0 50 25" to="360 50 25" dur="0.55s" repeatCount="indefinite"/>' +
        '<rect x="12" y="20.5" width="76" height="9" rx="4.5" fill="#fffdf2" stroke="#e8b45a" stroke-width="1.6"/>' +
        '<rect x="45.5" y="-13" width="9" height="76" rx="4.5" fill="#fffdf2" stroke="#e8b45a" stroke-width="1.6"/>' +
        '<circle cx="50" cy="25" r="7.5" fill="#ffd166" stroke="#d99a25" stroke-width="1.8"/>' +
        '<circle cx="50" cy="25" r="2.8" fill="#d99a25"/>' +
      '</g>' +
      '<path d="M10 10 Q4 18 6 28" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".65"/>' +
      '<path d="M90 10 Q96 18 94 28" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" opacity=".65"/>' +
      '</symbol>';

    // 🚁 날아가는 프로펠러 (발동 연출용 — 몸통이 큰 헬리콥터)
    syms += '<symbol id="ovPropellerFly" viewBox="0 0 100 100">' +
      '<rect x="47" y="24" width="6" height="18" rx="3" fill="#b98d55"/>' +
      '<g>' +
        '<animateTransform attributeName="transform" type="rotate" from="0 50 22" to="360 50 22" dur="0.26s" repeatCount="indefinite"/>' +
        '<rect x="6" y="18" width="88" height="8" rx="4" fill="#fff6d9" stroke="#e8b45a" stroke-width="1.4"/>' +
        '<rect x="46" y="-22" width="8" height="88" rx="4" fill="#fff6d9" stroke="#e8b45a" stroke-width="1.4"/>' +
        '<circle cx="50" cy="22" r="7" fill="#ffd166" stroke="#d99a25" stroke-width="1.6"/>' +
      '</g>' +
      '<ellipse cx="50" cy="58" rx="21" ry="17" fill="#ffc46b" stroke="#c9781c" stroke-width="3"/>' +
      '<path d="M66 62 L86 70 L86 62 L70 52 Z" fill="#ffb457" stroke="#c9781c" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<g>' +
        '<animateTransform attributeName="transform" type="rotate" from="0 88 66" to="360 88 66" dur="0.2s" repeatCount="indefinite"/>' +
        '<ellipse cx="88" cy="66" rx="2.4" ry="9" fill="#fff6d9"/>' +
      '</g>' +
      '<circle cx="43" cy="55" r="4.2" fill="#432a2f"/>' +
      '<circle cx="57" cy="55" r="4.2" fill="#432a2f"/>' +
      '<circle cx="41.8" cy="53.6" r="1.4" fill="#fff"/><circle cx="55.8" cy="53.6" r="1.4" fill="#fff"/>' +
      '<path d="M44 64 Q50 69 56 64" fill="none" stroke="#432a2f" stroke-width="2.6" stroke-linecap="round"/>' +
      '<path d="M30 50 Q24 56 26 64" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".4"/>' +
      '</symbol>';

    // 🥚 황금알 보물 — 크림빛 알에 보석 왕관
    syms += '<symbol id="gemEgg" viewBox="0 0 100 100">' +
      '<ellipse cx="50" cy="60" rx="28" ry="32" fill="url(#rgEgg)" stroke="#c9a13c" stroke-width="2.6"/>' +
      '<path d="M24 54 Q50 62 76 54" fill="none" stroke="#f0c95f" stroke-width="3" opacity=".7"/>' +
      '<path d="M22 70 Q50 78 78 70" fill="none" stroke="#f0c95f" stroke-width="3" opacity=".55"/>' +
      '<circle cx="32" cy="62" r="2.6" fill="#7fc7f5"/>' +
      '<circle cx="68" cy="62" r="2.6" fill="#f79ec2"/>' +
      '<circle cx="50" cy="57" r="3.2" fill="#fff"/>' +
      '<path d="M27 29 L33 15 L43 25 L50 10 L57 25 L67 15 L73 29 Z" fill="#ffd166" stroke="#c98f1c" stroke-width="2.6" stroke-linejoin="round"/>' +
      '<circle cx="50" cy="20" r="3.4" fill="#ff7d9c"/>' +
      '<circle cx="36" cy="26" r="2.2" fill="#8ecbff"/><circle cx="64" cy="26" r="2.2" fill="#8ecbff"/>' +
      '<ellipse cx="40" cy="59" rx="3.4" ry="4.4" fill="#5a3a12"/>' +
      '<ellipse cx="60" cy="59" rx="3.4" ry="4.4" fill="#5a3a12"/>' +
      '<circle cx="38.9" cy="57.5" r="1.3" fill="#fff"/><circle cx="58.9" cy="57.5" r="1.3" fill="#fff"/>' +
      '<path d="M44 68 Q50 74 56 68" fill="none" stroke="#5a3a12" stroke-width="2.8" stroke-linecap="round"/>' +
      '<ellipse cx="30" cy="66" rx="4.2" ry="2.6" fill="#ff9db0" opacity=".5"/>' +
      '<ellipse cx="70" cy="66" rx="4.2" ry="2.6" fill="#ff9db0" opacity=".5"/>' +
      '<path d="M34 44 Q30 52 32 60" fill="none" stroke="#fff" stroke-width="4.6" stroke-linecap="round" opacity=".75"/>' +
      '<path d="M74 30 L76.5 35 L82 37 L76.5 39 L74 44 L71.5 39 L66 37 L71.5 35 Z" fill="#fff" opacity=".95"/>' +
      '</symbol>';

    // 반짝임
    syms += '<symbol id="spark" viewBox="0 0 100 100">' +
      '<path d="M50 4 L57 40 L92 50 L57 60 L50 96 L43 60 L8 50 L43 40 Z" fill="#fff8c9"/>' +
      '</symbol>';

    return '<svg id="gemSprite" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false">' +
      '<defs>' + defs +
      '<linearGradient id="rgRainSheen" x1="0" y1="0" x2="1" y2="1">' +
        '<stop offset="0" stop-color="#ffffff" stop-opacity=".9"/>' +
        '<stop offset="0.5" stop-color="#ffffff" stop-opacity="0"/>' +
        '<stop offset="1" stop-color="#ffd9ec" stop-opacity=".5"/>' +
      '</linearGradient>' +
      '<radialGradient id="rgBombSheen" cx="0.3" cy="0.25" r="0.7">' +
        '<stop offset="0" stop-color="#ffffff" stop-opacity=".75"/>' +
        '<stop offset="0.6" stop-color="#ffffff" stop-opacity="0"/>' +
      '</radialGradient>' +
      '<linearGradient id="rgEgg" x1="0.2" y1="0" x2="0.8" y2="1">' +
        '<stop offset="0" stop-color="#fffdf2"/>' +
        '<stop offset="0.42" stop-color="#fff3c9"/>' +
        '<stop offset="0.8" stop-color="#ffd977"/>' +
        '<stop offset="1" stop-color="#e2ab3a"/>' +
      '</linearGradient>' +
      '</defs>' + syms + '</svg>';
  }

  /** 보석 하나의 SVG 마크업 */
  function art(type, special) {
    var ref = (type === 'rainbow') ? 'gemRainbow' : (type === 'egg' ? 'gemEgg' : ('gem' + type));
    var svg = '<svg class="gem-svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false">' +
      '<use href="#' + ref + '"></use>';
    if (special === 'rocketH') {
      svg += '<use href="#ovRocket" transform="translate(50 50) scale(1.06) translate(-50 -50)"></use>';
    } else if (special === 'rocketV') {
      svg += '<use href="#ovRocket" transform="translate(50 50) rotate(90) scale(1.06) translate(-50 -50)"></use>';
    } else if (special === 'bomb') {
      svg += '<use href="#ovBomb" transform="translate(50 52) scale(1.14) translate(-50 -52)"></use>';
    } else if (special === 'propeller') {
      svg += '<use href="#ovPropeller" transform="translate(50 50) scale(1.02) translate(-50 -50)"></use>';
    }
    return svg + '</svg>';
  }

  /** 프로펠러가 날아갈 때 쓰는 몸체 (필요하면 로켓·폭탄을 안고 간다) */
  function flyer(carry) {
    var s = '<svg class="fly-svg" viewBox="0 0 100 100" aria-hidden="true"><use href="#ovPropellerFly"></use>';
    if (carry === 'bomb') {
      s += '<use href="#ovBomb" transform="translate(50 78) scale(.52) translate(-50 -78)"></use>';
    } else if (carry === 'rocketH') {
      s += '<use href="#ovRocket" transform="translate(50 78) scale(.52) translate(-50 -78)"></use>';
    } else if (carry === 'rocketV') {
      s += '<use href="#ovRocket" transform="translate(50 78) rotate(90) scale(.52) translate(-50 -78)"></use>';
    }
    return s + '</svg>';
  }

  function install() {
    if (document.getElementById('gemSprite')) return;
    var wrap = document.createElement('div');
    wrap.innerHTML = sprite();
    document.body.insertBefore(wrap.firstChild, document.body.firstChild);
  }

  window.Gems = {
    COLORS: COLORS,
    art: art,
    flyer: flyer,
    install: install,
    /** 목표 칩 등에 쓰는 작은 아이콘 */
    icon: function (type) {
      return '<span class="gem-ico">' + art(type) + '</span>';
    },
    name: function (type) {
      if (type === 'rainbow') return '무지개';
      if (type === 'egg') return '황금알';
      return COLORS[type] ? COLORS[type].name : '보석';
    }
  };
})();
