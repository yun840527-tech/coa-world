/* ============================================================
   나이대별 영단어 놀이감 (5~7 / 8~9 / 10~11 / 12~13)
   - 형식: [영어, 한국어, 이모지]  (이모지가 없으면 '' — 그림 문제에는 쓰지 않음)
   - 같은 단계 안에서 영어·한국어가 겹치지 않게 유지할 것
   ============================================================ */
(function () {
  'use strict';

  var BANK = [
    /* ================= 0 : 5~7세 ================= */
    [
      /* 동물 */
      ['cat', '고양이', '🐱'],
      ['dog', '강아지', '🐶'],
      ['fish', '물고기', '🐟'],
      ['bird', '새', '🐦'],
      ['bear', '곰', '🐻'],
      ['duck', '오리', '🦆'],
      ['pig', '돼지', '🐷'],
      ['cow', '소', '🐮'],
      ['rabbit', '토끼', '🐰'],
      ['lion', '사자', '🦁'],
      ['tiger', '호랑이', '🐯'],
      ['monkey', '원숭이', '🐵'],
      ['frog', '개구리', '🐸'],
      ['bee', '꿀벌', '🐝'],
      ['ant', '개미', '🐜'],
      ['fox', '여우', '🦊'],
      ['hen', '암탉', '🐔'],
      ['goat', '염소', '🐐'],
      /* 음식 */
      ['apple', '사과', '🍎'],
      ['banana', '바나나', '🍌'],
      ['milk', '우유', '🥛'],
      ['egg', '달걀', '🥚'],
      ['cake', '케이크', '🍰'],
      ['bread', '빵', '🍞'],
      ['rice', '밥', '🍚'],
      ['water', '물', '💧'],
      ['juice', '주스', '🧃'],
      ['candy', '사탕', '🍬'],
      ['grape', '포도', '🍇'],
      ['peach', '복숭아', '🍑'],
      ['lemon', '레몬', '🍋'],
      ['cheese', '치즈', '🧀'],
      ['carrot', '당근', '🥕'],
      ['potato', '감자', '🥔'],
      ['tomato', '토마토', '🍅'],
      ['soup', '수프', '🍲'],
      /* 색 */
      ['red', '빨간색', '🟥'],
      ['blue', '파란색', '🟦'],
      ['yellow', '노란색', '🟨'],
      ['green', '초록색', '🟩'],
      ['black', '검은색', '⬛'],
      ['white', '흰색', '⬜'],
      ['pink', '분홍색', '💗'],
      ['purple', '보라색', '💜'],
      ['orange', '주황색', '🧡'],
      ['brown', '갈색', '🟫'],
      /* 자연 */
      ['sun', '해', '☀️'],
      ['moon', '달', '🌙'],
      ['star', '별', '⭐'],
      ['rain', '비', '🌧️'],
      ['snow', '눈', '❄️'],
      ['tree', '나무', '🌳'],
      ['flower', '꽃', '🌸'],
      ['sky', '하늘', '🌤️'],
      ['cloud', '구름', '☁️'],
      ['sea', '바다', '🌊'],
      ['mountain', '산', '⛰️'],
      ['grass', '잔디', '🌿'],
      /* 집·물건 */
      ['book', '책', '📚'],
      ['pencil', '연필', '✏️'],
      ['bag', '가방', '🎒'],
      ['hat', '모자', '🧢'],
      ['shoe', '신발', '👟'],
      ['ball', '공', '⚽'],
      ['car', '자동차', '🚗'],
      ['bus', '버스', '🚌'],
      ['house', '집', '🏠'],
      ['bed', '침대', '🛏️'],
      ['door', '문', '🚪'],
      ['chair', '의자', '🪑'],
      ['spoon', '숟가락', '🥄'],
      ['cup', '컵', '🥤'],
      ['clock', '시계', '🕐'],
      ['key', '열쇠', '🔑'],
      /* 움직임 */
      ['run', '달리다', '🏃'],
      ['jump', '점프하다', '🦘'],
      ['eat', '먹다', '🍽️'],
      ['sleep', '자다', '😴'],
      ['swim', '수영하다', '🏊'],
      ['sing', '노래하다', '🎤'],
      ['dance', '춤추다', '💃'],
      ['cry', '울다', '😭'],
      ['laugh', '웃다', '😂'],
      ['read', '읽다', '📖'],
      ['write', '쓰다', '✍️'],
      ['walk', '걷다', '🚶'],
      ['sit', '앉다', '🛋️'],
      ['stand', '서다', '🧍'],
      ['open', '열다', '🔓'],
      ['close', '닫다', '🔒'],
      /* 모양·느낌 */
      ['big', '큰', '🐘'],
      ['small', '작은', '🔹'],
      ['hot', '더운', '🔥'],
      ['cold', '추운', '🧊'],
      ['happy', '행복한', '😄'],
      ['sad', '슬픈', '😢'],
      ['fast', '빠른', '⚡'],
      ['slow', '느린', '🐢'],
      /* 2026-11-30 1주차 테마: 겨울 옷·날씨, 집 안 가구·소품, 쉬운 동작 동사 */
      ['coat', '코트', '🧥'],
      ['scarf', '목도리', '🧣'],
      ['gloves', '장갑', '🧤'],
      ['boots', '장화', '👢'],
      ['sweater', '스웨터', '🧶'],
      ['towel', '수건', '🧻'],
      ['window', '창문', '🪟'],
      ['mirror', '거울', '🪞'],
      ['blanket', '담요', '🛌'],
      ['basket', '바구니', '🧺'],
      ['pan', '프라이팬', '🍳'],
      ['stairs', '계단', '🪜'],
      ['television', '텔레비전', '📺'],
      ['fireplace', '벽난로', '🪵'],
      ['clap', '손뼉 치다', '👏'],
      ['hop', '깡충 뛰다', '']
    ],

    /* ================= 1 : 8~9세 ================= */
    [
      /* 동물 */
      ['elephant', '코끼리', '🐘'],
      ['horse', '말', '🐴'],
      ['sheep', '양', '🐑'],
      ['mouse', '쥐', '🐭'],
      ['snake', '뱀', '🐍'],
      ['turtle', '거북이', '🐢'],
      ['spider', '거미', '🕷️'],
      ['dolphin', '돌고래', '🐬'],
      ['penguin', '펭귄', '🐧'],
      ['squirrel', '다람쥐', '🐿️'],
      ['giraffe', '기린', '🦒'],
      ['kangaroo', '캥거루', '🦘'],
      ['zebra', '얼룩말', '🦓'],
      ['hippo', '하마', '🦛'],
      ['whale', '고래', '🐳'],
      ['crab', '게', '🦀'],
      /* 음식 */
      ['pizza', '피자', '🍕'],
      ['hamburger', '햄버거', '🍔'],
      ['sandwich', '샌드위치', '🥪'],
      ['noodle', '국수', '🍜'],
      ['salad', '샐러드', '🥗'],
      ['cookie', '쿠키', '🍪'],
      ['ice cream', '아이스크림', '🍦'],
      ['watermelon', '수박', '🍉'],
      ['strawberry', '딸기', '🍓'],
      ['pear', '배', '🍐'],
      ['blueberry', '블루베리', '🫐'],
      ['corn', '옥수수', '🌽'],
      ['mushroom', '버섯', '🍄'],
      ['onion', '양파', '🧅'],
      ['pepper', '고추', '🌶️'],
      ['honey', '꿀', '🍯'],
      /* 학교·동네 */
      ['teacher', '선생님', '🧑‍🏫'],
      ['student', '학생', '🧑‍🎓'],
      ['school', '학교', '🏫'],
      ['ruler', '자', '📏'],
      ['crayon', '크레용', '🖍️'],
      ['notebook', '공책', '📓'],
      ['scissors', '가위', '✂️'],
      ['backpack', '책가방', '🎒'],
      ['computer', '컴퓨터', '💻'],
      ['desk', '책상', '🪑'],
      ['eraser', '지우개', '🧽'],
      ['hospital', '병원', '🏥'],
      ['airport', '공항', '🛫'],
      ['station', '기차역', '🚉'],
      ['market', '시장', '🛒'],
      ['park', '공원', '🌳'],
      /* 자연 */
      ['river', '강', '🏞️'],
      ['forest', '숲', '🌲'],
      ['island', '섬', '🏝️'],
      ['beach', '해변', '🏖️'],
      ['rainbow', '무지개', '🌈'],
      ['wind', '바람', '🌬️'],
      ['snowman', '눈사람', '⛄'],
      ['cave', '동굴', '🕳️'],
      ['desert', '사막', '🏜️'],
      ['lake', '호수', '🛶'],
      ['field', '들판', '🌾'],
      ['stone', '돌', '🪨'],
      /* 몸 */
      ['head', '머리', '👤'],
      ['hair', '머리카락', '💇'],
      ['eye', '눈', '👁️'],
      ['ear', '귀', '👂'],
      ['nose', '코', '👃'],
      ['mouth', '입', '👄'],
      ['hand', '손', '✋'],
      ['foot', '발', '🦶'],
      /* 움직임 */
      ['draw', '그리다', '🎨'],
      ['cook', '요리하다', '🍳'],
      ['drive', '운전하다', '🚙'],
      ['fly', '날다', '🕊️'],
      ['watch', '보다', '👀'],
      ['listen', '듣다', '🎧'],
      ['speak', '말하다', '🗣️'],
      ['think', '생각하다', '💭'],
      ['buy', '사다', '🛍️'],
      ['sell', '팔다', '🏷️'],
      ['help', '돕다', '🤝'],
      ['play', '놀다', '🧸'],
      ['wash', '씻다', '🧼'],
      ['climb', '오르다', '🧗'],
      /* 모양·느낌 */
      ['long', '긴', '📐'],
      ['short', '짧은', '🔻'],
      ['tall', '키가 큰', '🏢'],
      ['young', '어린', '🧒'],
      ['old', '나이 든', '👴'],
      ['clean', '깨끗한', '✨'],
      ['dirty', '더러운', '🧹'],
      ['quiet', '조용한', '🤫'],
      ['noisy', '시끄러운', '📢'],
      /* 요일 */
      ['Monday', '월요일', ''],
      ['Tuesday', '화요일', ''],
      ['Wednesday', '수요일', ''],
      ['Thursday', '목요일', ''],
      ['Friday', '금요일', ''],
      ['Saturday', '토요일', ''],
      ['Sunday', '일요일', ''],
      /* 2026-11-30 1주차 테마: 학교 교실·용품, 시간·요일·계절 */
      ['textbook', '교과서', '📘'],
      ['marker', '형광펜', '🖊️'],
      ['glue', '풀(접착제)', '🧴'],
      ['whiteboard', '화이트보드', ''],
      ['blackboard', '칠판', ''],
      ['chalk', '분필', ''],
      ['globe', '지구본', '🌍'],
      ['bookmark', '책갈피', '🔖'],
      ['timetable', '시간표', ''],
      ['classroom', '교실', ''],
      ['playground', '운동장', ''],
      ['stapler', '스테이플러', ''],
      ['calendar', '달력', '📅'],
      ['minute', '분(시간)', ''],
      ['hour', '시간(hour)', ''],
      ['weekend', '주말', '']
    ],

    /* ================= 2 : 10~11세 ================= */
    [
      /* 동물·자연 */
      ['butterfly', '나비', '🦋'],
      ['dinosaur', '공룡', '🦕'],
      ['octopus', '문어', '🐙'],
      ['peacock', '공작새', '🦚'],
      ['flamingo', '홍학', '🦩'],
      ['hedgehog', '고슴도치', '🦔'],
      ['lizard', '도마뱀', '🦎'],
      ['camel', '낙타', '🐪'],
      ['owl', '부엉이', '🦉'],
      ['eagle', '독수리', '🦅'],
      ['volcano', '화산', '🌋'],
      ['planet', '행성', '🪐'],
      ['telescope', '망원경', '🔭'],
      ['microscope', '현미경', '🔬'],
      ['magnet', '자석', '🧲'],
      ['waterfall', '폭포', '💦'],
      ['glacier', '빙하', '🧊'],
      ['galaxy', '은하', '🌌'],
      /* 장소·문화 */
      ['museum', '박물관', '🏛️'],
      ['stadium', '경기장', '🏟️'],
      ['orchestra', '오케스트라', '🎻'],
      ['festival', '축제', '🎉'],
      ['hotel', '호텔', '🏨'],
      ['restaurant', '식당', '🍽️'],
      ['factory', '공장', '🏭'],
      ['theater', '극장', '🎭'],
      ['temple', '사찰', '🛕'],
      ['castle', '성', '🏰'],
      ['tower', '탑', '🗼'],
      ['bridge', '다리', '🌉'],
      ['tunnel', '터널', '🚇'],
      ['gym', '체육관', '🏋️'],
      ['pharmacy', '약국', '💊'],
      ['bakery', '빵집', '🥐'],
      /* 공부 */
      ['dictionary', '사전', '📔'],
      ['subject', '과목', '📘'],
      ['homework', '숙제', '📝'],
      ['exam', '시험', '📄'],
      ['science', '과학', '⚗️'],
      ['history', '역사', '🏺'],
      ['geography', '지리', '🗺️'],
      ['grammar', '문법', '🔤'],
      ['sentence', '문장', '💬'],
      ['question', '질문', '❓'],
      ['answer', '대답', '✅'],
      ['project', '프로젝트', '📋'],
      ['presentation', '발표', '📽️'],
      ['uniform', '교복', '👔'],
      /* 움직임 */
      ['borrow', '빌리다', '🤲'],
      ['collect', '모으다', '📦'],
      ['invite', '초대하다', '💌'],
      ['protect', '보호하다', '🛡️'],
      ['explain', '설명하다', '🗯️'],
      ['invent', '발명하다', '💡'],
      ['explore', '탐험하다', '🧭'],
      ['measure', '재다', '📏'],
      ['compare', '비교하다', '⚖️'],
      ['choose', '고르다', '☑️'],
      ['follow', '따라가다', '👣'],
      ['return', '돌려주다', '↩️'],
      ['share', '나누다', '🎁'],
      ['decide', '결정하다', '🎯'],
      ['describe', '묘사하다', '🖼️'],
      ['guess', '추측하다', '🔮'],
      /* 느낌·성격 */
      ['brave', '용감한', '🦸'],
      ['careful', '조심하는', '🧐'],
      ['difficult', '어려운', '🧩'],
      ['expensive', '비싼', '💰'],
      ['cheap', '싼', '🪙'],
      ['dangerous', '위험한', '⚠️'],
      ['safe', '안전한', '🦺'],
      ['different', '다른', '🔀'],
      ['special', '특별한', '🌟'],
      ['famous', '유명한', '🏅'],
      ['terrible', '끔찍한', '😱'],
      ['wonderful', '멋진', '🥳'],
      /* 요리·식사 */
      ['recipe', '요리법', '📜'],
      ['ingredient', '재료', '🥣'],
      ['oven', '오븐', '🔥'],
      ['fridge', '냉장고', '❄️'],
      ['snack', '간식', '🍿'],
      ['breakfast', '아침 식사', '🥞'],
      ['dinner', '저녁 식사', '🍛'],
      ['dessert', '디저트', '🍮'],
      /* 날씨·계절 */
      ['thunder', '천둥', '⛈️'],
      ['lightning', '번개', '⚡'],
      ['fog', '안개', '🌫️'],
      ['storm', '폭풍', '🌪️'],
      ['temperature', '온도', '🌡️'],
      ['season', '계절', '🍂'],
      ['autumn', '가을', '🍁'],
      ['spring', '봄', '🌷'],
      /* 달 */
      ['January', '1월', ''],
      ['February', '2월', ''],
      ['March', '3월', ''],
      ['April', '4월', ''],
      ['May', '5월', ''],
      ['June', '6월', ''],
      ['July', '7월', ''],
      ['August', '8월', ''],
      ['September', '9월', ''],
      ['October', '10월', ''],
      ['November', '11월', ''],
      ['December', '12월', ''],
      /* 2026-11-30 1주차 테마: 여행·교통, 길 묻기 */
      ['platform', '승강장', ''],
      ['passport', '여권', '🛂'],
      ['luggage', '여행 짐', '🧳'],
      ['traffic light', '신호등', '🚦'],
      ['crosswalk', '횡단보도', '🚸'],
      ['highway', '고속도로', '🛣️'],
      ['route', '노선', ''],
      ['fare', '요금', ''],
      ['destination', '목적지', ''],
      ['direction', '방향', ''],
      ['corner', '모퉁이', ''],
      ['intersection', '교차로', ''],
      ['souvenir', '기념품', '🛍️'],
      ['boarding pass', '탑승권', ''],
      ['roundabout', '회전 교차로', ''],
      ['subway', '지하철', '']
    ],

    /* ================= 3 : 12~13세 ================= */
    [
      /* 생각·사회 */
      ['environment', '환경', '🌍'],
      ['experiment', '실험', '🧪'],
      ['imagination', '상상력', '💭'],
      ['responsibility', '책임', '🤝'],
      ['competition', '경쟁', '🏆'],
      ['vocabulary', '어휘', '📖'],
      ['knowledge', '지식', '🧠'],
      ['courage', '용기', '🛡️'],
      ['freedom', '자유', '🕊️'],
      ['culture', '문화', '🎭'],
      ['technology', '기술', '🔧'],
      ['pollution', '오염', '🏭'],
      ['opportunity', '기회', '🚪'],
      ['decision', '결정', '⚖️'],
      ['experience', '경험', '🧭'],
      ['attitude', '태도', '🧘'],
      ['achievement', '성취', '🏅'],
      ['opinion', '의견', '💬'],
      ['evidence', '증거', '🔎'],
      ['confidence', '자신감', '💪'],
      ['schedule', '일정', '📆'],
      /* 성격·느낌 */
      ['curious', '궁금한', '🤔'],
      ['generous', '너그러운', '🎁'],
      ['patient', '참을성 있는', '⏳'],
      ['mysterious', '신비로운', '🔮'],
      ['hilarious', '아주 웃긴', '😂'],
      ['exhausted', '지친', '🥵'],
      ['serious', '진지한', '🧐'],
      ['polite', '예의 바른', '🙇'],
      ['honest', '정직한', '😇'],
      ['stubborn', '고집스러운', '🐂'],
      ['creative', '창의적인', '🎨'],
      ['nervous', '긴장한', '😰'],
      ['confident', '자신 있는', '😎'],
      ['jealous', '질투하는', '😒'],
      ['ancient', '고대의', '🏺'],
      ['modern', '현대의', '🏙️'],
      /* 움직임 */
      ['celebrate', '축하하다', '🎊'],
      ['discover', '발견하다', '🔍'],
      ['improve', '향상시키다', '📈'],
      ['promise', '약속하다', '📝'],
      ['achieve', '달성하다', '🎯'],
      ['persuade', '설득하다', '🗣️'],
      ['apologize', '사과하다', '🙏'],
      ['argue', '논쟁하다', '⚔️'],
      ['analyze', '분석하다', '🔬'],
      ['predict', '예측하다', '📊'],
      ['contribute', '기여하다', '🤲'],
      ['participate', '참여하다', '🙋'],
      ['overcome', '극복하다', '🧗'],
      ['admire', '존경하다', '🌟'],
      ['complain', '불평하다', '😤'],
      ['hesitate', '망설이다', '🚦'],
      ['concentrate', '집중하다', '🧎'],
      ['observe', '관찰하다', '👁️'],
      /* 과학·사회 */
      ['gravity', '중력', '🍎'],
      ['energy', '에너지', '⚡'],
      ['climate', '기후', '🌡️'],
      ['universe', '우주', '🌌'],
      ['satellite', '위성', '🛰️'],
      ['chemical', '화학 물질', '⚗️'],
      ['theory', '이론', '📚'],
      ['research', '연구', '🗂️'],
      ['society', '사회', '🏘️'],
      ['government', '정부', '🏛️'],
      ['citizen', '시민', '🧑'],
      ['economy', '경제', '💹'],
      ['industry', '산업', '🏗️'],
      ['resource', '자원', '🪙'],
      ['population', '인구', '👥'],
      ['orbit', '궤도', '🪐'],
      /* 자연 현상 */
      ['earthquake', '지진', '🌋'],
      ['hurricane', '허리케인', '🌀'],
      ['drought', '가뭄', '🏜️'],
      ['fossil', '화석', '🦴'],
      ['mineral', '광물', '💎'],
      ['erosion', '침식', '🏞️'],
      ['avalanche', '눈사태', '🏔️'],
      ['tide', '조수', '🌊'],
      /* 일상 */
      ['talent', '재능', '🎸'],
      ['habit', '습관', '🔁'],
      ['memory', '기억', '🗃️'],
      ['dream', '꿈', '💤'],
      ['friendship', '우정', '🫂'],
      ['mistake', '실수', '❌'],
      ['secret', '비밀', '🤫'],
      ['adventure', '모험', '🗺️'],
      ['journey', '여정', '🧳'],
      /* 2026-11-30 1주차 테마: 구동사, 시사·과학/환경 어휘 */
      ['look after', '돌보다', '👀'],
      ['give up', '포기하다', '🏳️'],
      ['find out', '알아내다', ''],
      ['turn off', '끄다', ''],
      ['come up with', '떠올리다', ''],
      ['run out of', '다 써 버리다', ''],
      ['get along with', '사이좋게 지내다', ''],
      ['put up with', '참다', ''],
      ['carry out', '수행하다', ''],
      ['emission', '배출', ''],
      ['biodiversity', '생물 다양성', '🦋'],
      ['deforestation', '산림 파괴', '🪓'],
      ['carbon', '탄소', ''],
      ['greenhouse effect', '온실 효과', ''],
      ['conservation', '보존', ''],
      ['species', '종(생물)', '']
    ]
  ];

  var WORDS = BANK.map(function (rows) {
    return rows.map(function (r) {
      return { en: r[0], ko: r[1], emoji: r[2] || '' };
    });
  });

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function pool(band) {
    return WORDS[Math.max(0, Math.min(WORDS.length - 1, band))] || WORDS[0];
  }

  window.Words = {
    all: WORDS,
    band: pool,
    count: function (band) { return pool(band).length; },
    /** 나이대 단어에서 n쌍 뽑기 (짝 맞추기 — 그림 카드가 있는 단어 우선) */
    pickPairs: function (band, n) {
      var all = pool(band);
      var withPic = all.filter(function (w) { return !!w.emoji; });
      var first = shuffle(withPic.length >= n ? withPic : all);
      if (first.length >= n) return first.slice(0, n);
      // 부족하면 위/아래 단계에서 보충
      var extra = [];
      [band - 1, band + 1, 0, 1, 2, 3].forEach(function (b) {
        if (b >= 0 && b < WORDS.length && b !== band) {
          extra = extra.concat(WORDS[b].filter(function (w) { return !!w.emoji; }));
        }
      });
      return first.concat(shuffle(extra)).slice(0, n);
    },
    /** 보기용 다른 단어들 */
    distractors: function (band, answer, count, key) {
      var all = pool(band);
      var others = [];
      for (var b = 0; b < WORDS.length; b++) {
        if (b !== band) others = others.concat(WORDS[b]);
      }
      var list = shuffle(all).concat(shuffle(others));
      var out = [];
      var seen = {};
      seen[answer[key]] = true;
      list.forEach(function (w) {
        if (out.length >= count) return;
        var samePic = answer.emoji && w.emoji && w.emoji === answer.emoji;
        if (!seen[w[key]] && !samePic && w[key]) {
          seen[w[key]] = true;
          out.push(w);
        }
      });
      return out;
    },
    shuffle: shuffle
  };
})();
