/* ============================================================
   문제 출제 — 나이대(4단계)에 맞춘 영어·수학
   · 영어 문제 은행: 낱말(그림/뜻/철자) + 반대말 + 생활 표현 + 불규칙형
   · localStorage 중복 방지 큐: 한 바퀴 다 돌기 전에는 같은 문제가 나오지 않음
   ============================================================ */
(function () {
  'use strict';

  function rnd(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function clampBand(band) { return Math.max(0, Math.min(3, Number(band) || 0)); }

  function numChoices(answer, spread) {
    var set = new Set([answer]);
    var guard = 0;
    var deltas = [1, -1, 2, -2, 3, -3, 10, -10, 5, -5];
    while (set.size < 4 && guard++ < 80) {
      var d = pick(deltas) * (Math.random() < 0.5 ? 1 : 1);
      var v = answer + d;
      if (v >= 0 && v !== answer) set.add(v);
      if (guard > 40) set.add(answer + set.size * 2);
    }
    var arr = [];
    set.forEach(function (v) { arr.push(v); });
    arr = shuffle(arr).slice(0, 4);
    if (arr.indexOf(answer) < 0) arr[0] = answer;
    return shuffle(arr).map(function (v) {
      return { text: String(v), correct: v === answer };
    });
  }

  /* ============================================================
     영어 문제 은행 — 반대말 / 생활 표현 / 불규칙형
     ============================================================ */

  /* 반대말: [앞 낱말, 앞 뜻, 뒤 낱말, 뒤 뜻] — 양방향으로 문제가 나온다 */
  var OPPOSITES = [
    /* 0 : 5~7세 */
    [
      ['big', '큰', 'small', '작은'],
      ['hot', '더운', 'cold', '추운'],
      ['up', '위', 'down', '아래'],
      ['open', '열다', 'close', '닫다'],
      ['day', '낮', 'night', '밤'],
      ['happy', '행복한', 'sad', '슬픈'],
      ['fast', '빠른', 'slow', '느린'],
      ['wet', '젖은', 'dry', '마른'],
      ['in', '안', 'out', '밖'],
      ['many', '많은', 'few', '적은'],
      /* 2026-11-30 1주차: 겨울 날씨·집 안 사물 형용사 */
      ['warm', '따뜻한', 'cool', '서늘한'],
      ['awake', '깨어 있는', 'sleepy', '졸린'],
      ['dark', '어두운', 'bright', '밝은'],
      ['thick', '두꺼운', 'thin', '얇은'],
      ['soft', '부드러운', 'rough', '거친'],
      /* 2026-12-07 2주차: 맛·건강 표현 반대말 */
      ['yummy', '맛있는', 'yucky', '맛없는'],
      ['sick', '아픈', 'healthy', '건강한']
    ],
    /* 1 : 8~9세 */
    [
      ['long', '긴', 'short', '짧은'],
      ['high', '높은', 'low', '낮은'],
      ['young', '어린', 'old', '나이 든'],
      ['clean', '깨끗한', 'dirty', '더러운'],
      ['easy', '쉬운', 'hard', '어려운'],
      ['early', '이른', 'late', '늦은'],
      ['strong', '힘센', 'weak', '약한'],
      ['light', '가벼운', 'heavy', '무거운'],
      ['full', '가득한', 'empty', '빈'],
      ['quiet', '조용한', 'noisy', '시끄러운'],
      ['near', '가까운', 'far', '먼'],
      ['first', '첫 번째', 'last', '마지막'],
      /* 2026-11-30 1주차: 학교·시간 기초 형용사 반대말 */
      ['deep', '깊은', 'shallow', '얕은'],
      ['sharp', '날카로운', 'blunt', '무딘'],
      ['wide', '넓은', 'narrow', '좁은'],
      ['sweet', '단', 'sour', '신'],
      ['kind', '친절한', 'mean', '못된'],
      /* 2026-12-07 2주차: 감정·성격 반대말 */
      ['excited', '신이 난', 'bored', '지루한']
    ],
    /* 2 : 10~11세 */
    [
      ['brave', '용감한', 'afraid', '무서워하는'],
      ['careful', '조심하는', 'careless', '부주의한'],
      ['difficult', '어려운', 'simple', '간단한'],
      ['expensive', '비싼', 'cheap', '싼'],
      ['dangerous', '위험한', 'safe', '안전한'],
      ['different', '다른', 'same', '같은'],
      ['borrow', '빌리다', 'lend', '빌려주다'],
      ['push', '밀다', 'pull', '당기다'],
      ['win', '이기다', 'lose', '지다'],
      ['arrive', '도착하다', 'leave', '떠나다'],
      ['remember', '기억하다', 'forget', '잊다'],
      ['inside', '안쪽', 'outside', '바깥쪽'],
      /* 2026-11-30 1주차: 여행·길 묻기 형용사 반대말 */
      ['polite', '예의 바른', 'rude', '무례한'],
      ['possible', '가능한', 'impossible', '불가능한'],
      ['urban', '도시의', 'rural', '시골의'],
      ['patient', '참는', 'impatient', '조급한'],
      ['honest', '정직한', 'dishonest', '부정직한']
    ],
    /* 3 : 12~13세 */
    [
      ['increase', '늘다', 'decrease', '줄다'],
      ['accept', '받아들이다', 'refuse', '거절하다'],
      ['ancient', '고대의', 'modern', '현대의'],
      ['include', '포함하다', 'exclude', '제외하다'],
      ['public', '공공의', 'private', '개인의'],
      ['success', '성공', 'failure', '실패'],
      ['positive', '긍정적인', 'negative', '부정적인'],
      ['generous', '너그러운', 'selfish', '이기적인'],
      ['temporary', '임시의', 'permanent', '영구의'],
      ['expand', '확장하다', 'contract', '수축하다'],
      ['praise', '칭찬하다', 'blame', '비난하다'],
      ['voluntary', '자발적인', 'forced', '강제적인'],
      ['complex', '복잡한', 'simple', '단순한'],
      /* 2026-11-30 1주차: 시사·환경 어휘 반대말 */
      ['optimistic', '낙관적인', 'pessimistic', '비관적인'],
      ['flexible', '유연한', 'rigid', '경직된'],
      ['major', '주요한', 'minor', '사소한'],
      ['artificial', '인공의', 'natural', '자연의'],
      ['reward', '보상', 'punishment', '처벌']
    ]
  ];

  /* 생활 표현: [영어, 한국어, 이모지] — 뜻 고르기 / 영어로 말하기 양방향 */
  var PHRASES = [
    /* 0 */
    [
      ['Hello!', '안녕하세요', '👋'],
      ['Thank you.', '고마워요', '🙏'],
      ['I\'m sorry.', '미안해요', '🙇'],
      ['Good night.', '잘 자요', '🌜'],
      ['Good morning.', '좋은 아침이에요', '🌅'],
      ['Goodbye!', '안녕히 가세요', '✋'],
      ['Yes, please.', '네, 좋아요', '👍'],
      ['No, thank you.', '괜찮아요', '🙅'],
      ['I love you.', '사랑해요', '❤️'],
      ['How are you?', '어떻게 지내요?', '🙂'],
      ['What\'s your name?', '이름이 뭐예요?', '❓'],
      ['Let\'s go!', '가자!', '🚀'],
      /* 2026-11-30 1주차: 겨울 옷·집 안 회화 */
      ['Put on your coat.', '코트를 입어요', '🧥'],
      ['It is cold today.', '오늘은 추워요', '🥶'],
      ['Close the door, please.', '문을 닫아 주세요', '🚪'],
      ['Sit down, please.', '앉아 주세요', '🪑'],
      /* 2026-12-07 2주차: 음식·건강·놀이 회화 */
      ['Wash your hands.', '손을 씻어요', '🧼'],
      ['It smells good.', '냄새가 좋아요', '👃']
    ],
    /* 1 */
    [
      ['Nice to meet you.', '반가워요', '🤝'],
      ['Excuse me.', '실례합니다', '🖐️'],
      ['Can I help you?', '도와드릴까요?', '🙋'],
      ['I\'m hungry.', '배고파요', '🥢'],
      ['It\'s delicious.', '맛있어요', '😋'],
      ['Be careful.', '조심해요', '⚠️'],
      ['Hurry up.', '서둘러요', '⏰'],
      ['I don\'t know.', '몰라요', '🤷'],
      ['What time is it?', '몇 시예요?', '⌚'],
      ['Let\'s play together.', '같이 놀자', '🎈'],
      ['Have a nice day.', '좋은 하루 보내세요', '🌞'],
      ['I\'m fine.', '난 괜찮아', '🙂'],
      ['Where are you?', '어디에 있어요?', '📍'],
      ['Wait a minute.', '잠깐만 기다려요', '✋'],
      /* 2026-11-30 1주차: 학교 교실·시간 회화 */
      ['May I borrow your ruler?', '자 좀 빌려도 될까요?', '📏'],
      ['What day is it today?', '오늘 무슨 요일이에요?', '📅'],
      ['Raise your hand.', '손을 들어요', '🙋'],
      ['Line up, please.', '줄을 서 주세요', '🧍'],
      /* 2026-12-07 2주차: 직업·감정·취미 회화 */
      ['What do you want to be?', '장래 희망이 뭐예요?', '🌟'],
      ['I want to be a scientist.', '나는 과학자가 되고 싶어요', '🔬'],
      ['Don\'t be sad.', '슬퍼하지 마요', '🤗'],
      ['I\'m good at drawing.', '나는 그림을 잘 그려요', '🎨'],
      /* 2026-12-21 4주차 테마: 동네·공공장소·음악·미술 생활 회화 */
      ['Where is the post office?', '우체국이 어디에 있어요?', '🏤'],
      ['The library is next to the park.', '도서관은 공원 옆에 있어요', '📚'],
      ['Let\'s go to the museum.', '박물관에 가자', '🏛️'],
      ['I play the piano every day.', '나는 매일 피아노를 쳐요', '🎹'],
      ['Draw a flower with crayons.', '크레용으로 꽃을 그려요', '🖍️'],
      ['The rose smells sweet.', '장미 향기가 좋아요', '🌹'],
      /* 2026-12-28 5주차 테마: 세계 나라·재질·소풍 생활 회화 */
      ['Let\'s go on a picnic this weekend.', '이번 주말에 소풍 가자', '🧺'],
      ['Where are you from?', '어느 나라에서 왔어요?', '🌍'],
      ['I speak a little English.', '나는 영어를 조금 말해요', '🗣️'],
      ['The tent is made of cloth.', '그 텐트는 천으로 만들어졌어', '⛺'],
      ['It is cold and snowy in winter.', '겨울에는 춥고 눈이 와요', '❄️'],
      ['This bottle is made of glass.', '이 병은 유리로 만들어졌어요', '🍶']
    ],
    /* 2 */
    [
      ['How\'s it going?', '어떻게 지내?', '😃'],
      ['I\'m looking forward to it.', '기대돼요', '🤩'],
      ['Never mind.', '신경 쓰지 마세요', '🙌'],
      ['I agree.', '동의해요', '👌'],
      ['That sounds great.', '좋은 생각이에요', '💡'],
      ['I\'m on my way.', '가는 중이에요', '🚶'],
      ['Take your time.', '천천히 하세요', '⏳'],
      ['Congratulations!', '축하해요', '🎊'],
      ['It\'s up to you.', '네가 정해', '🤔'],
      ['Long time no see.', '오랜만이야', '🫂'],
      ['What do you think?', '어떻게 생각해?', '👀'],
      ['I\'ll try my best.', '최선을 다할게', '💪'],
      ['Don\'t worry.', '걱정하지 마', '😌'],
      ['See you later.', '나중에 봐', '👋'],
      /* 2026-11-30 1주차: 여행·길 묻기·부탁 회화 */
      ['Could you help me, please?', '저 좀 도와주시겠어요?', '🙏'],
      ['How do I get to the station?', '역에 어떻게 가요?', '🧭'],
      ['Would you like some tea?', '차 드실래요?', '🍵'],
      ['Turn left at the corner.', '모퉁이에서 왼쪽으로 도세요', '⬅️'],
      /* 2026-12-07 2주차: 쇼핑·병원 회화 */
      ['How much is it?', '이거 얼마예요?', '💰'],
      ['It\'s too expensive.', '너무 비싸요', '💸'],
      ['I have a headache.', '머리가 아파요', '🤕'],
      ['You should see a doctor.', '병원에 가 보세요', '🩺'],
      ['Can I try this on?', '이거 입어 봐도 될까요?', '👕'],
      /* 2026-12-21 4주차 테마: 전화·약속·초대 생활 회화 */
      ['Can I take a message?', '메시지를 남겨 드릴까요?', '📝'],
      ['Hold on, please.', '잠깐만 기다려 주세요', '✋'],
      ['Who\'s calling, please?', '실례지만 누구세요?', '📞'],
      ['Are you free this Saturday?', '이번 토요일 시간 있어?', '📅'],
      ['Would you like to come to my party?', '우리 파티에 올래?', '🎉'],
      ['Let\'s meet at the park at three.', '세 시에 공원에서 만나자', '🌳'],
      /* 2026-12-28 5주차 테마: 새해 계획·안전 규칙·조언·추측 생활 회화 */
      ['I\'m going to read ten books this year.', '올해 책을 열 권 읽을 거야', '📚'],
      ['You should wear a helmet when you ride a bike.', '자전거를 탈 때는 헬멧을 써야 해', '⛑️'],
      ['We shouldn\'t run in the hallway.', '복도에서는 뛰면 안 돼', '🏃'],
      ['This book might be more interesting than that one.', '이 책이 저 책보다 더 재미있을지도 몰라', '🤔'],
      ['I prefer tea to coffee.', '나는 커피보다 차를 더 좋아해', '🍵'],
      ['In case of fire, use the stairs.', '불이 나면 계단을 이용하세요', '🔥']
    ],
    /* 3 */
    [
      ['In my opinion,', '내 생각에는', '💬'],
      ['I can\'t wait to try it.', '빨리 해 보고 싶어', '😆'],
      ['It doesn\'t matter.', '상관없어', '😌'],
      ['I\'m used to it.', '익숙해요', '🧘'],
      ['Make up your mind.', '마음을 정해', '🎯'],
      ['That makes sense.', '말이 되네요', '💯'],
      ['I\'d rather not.', '안 하는 게 좋겠어', '🚫'],
      ['Let me think about it.', '생각해 볼게요', '💭'],
      ['As far as I know,', '내가 알기로는', '📖'],
      ['It turned out well.', '결과가 좋았어', '🌟'],
      ['Are you kidding?', '농담이지?', '😲'],
      ['I\'m proud of you.', '자랑스러워', '🥰'],
      ['Let\'s keep in touch.', '연락하고 지내자', '📱'],
      ['No worries.', '걱정 마', '🙆'],
      /* 2026-11-30 1주차: 실전 문맥 회화 */
      ['I couldn\'t agree more.', '전적으로 동의해요', '🙌'],
      ['Let me get back to you.', '나중에 다시 알려 드릴게요', '📩'],
      ['That\'s a fair point.', '타당한 지적이에요', '⚖️'],
      ['It\'s worth a try.', '해 볼 만한 가치가 있어', '👍'],
      /* 2026-12-07 2주차: 관계·예절 상황별 표현 */
      ['Would you mind if I opened the window?', '창문을 열어도 될까요?', '🪟'],
      ['I\'m sorry for being late.', '늦어서 죄송해요', '🙇'],
      ['Thank you for your help.', '도와주셔서 감사합니다', '🙏'],
      ['That\'s very kind of you.', '정말 친절하시네요', '🫶'],
      /* 2026-12-14 3주차 테마: 식당 주문·생활 회화 표현 */
      ['Break the ice.', '어색한 분위기를 풀다', '🧊'],
      ['It\'s a piece of cake.', '식은 죽 먹기예요', '🍰'],
      ['I\'m feeling under the weather.', '몸이 좀 안 좋아요', '🤒'],
      ['Let\'s hit the books.', '공부하러 가자', '📚'],
      ['It costs an arm and a leg.', '값이 어마어마해요', '💸'],
      ['We are on the same page.', '우리 생각이 같아요', '📄'],
      /* 2026-12-21 4주차 테마: 가정법·접속사·분사 문맥 표현 */
      ['If I were you, I would apply for the job.', '내가 너라면 그 일에 지원할 거야', '💼'],
      ['Although it was difficult, she never gave up.', '힘들었지만 그녀는 결코 포기하지 않았어', '💪'],
      ['The book which I borrowed was very moving.', '내가 빌린 책은 매우 감동적이었어', '📚'],
      ['The girl sitting by the window is my cousin.', '창가에 앉아 있는 소녀는 내 사촌이야', '🪟'],
      ['He said that he would publish his first novel.', '그는 첫 소설을 출판하겠다고 말했어', '📖'],
      ['I wish I had more time to read.', '책 읽을 시간이 더 있었으면 좋겠어', '⏳'],
      /* 2026-12-28 5주차 테마: 간접의문문·to부정사·동명사·강조 구문 표현 */
      ['Could you tell me where the station is?', '역이 어디 있는지 알려 주시겠어요?', '🚉'],
      ['I don\'t know what I should do.', '무엇을 해야 할지 모르겠어', '🤷'],
      ['It is important to listen to others.', '다른 사람의 말을 듣는 것은 중요해', '👂'],
      ['I enjoy listening to music.', '나는 음악 듣는 것을 즐겨', '🎧'],
      ['What I need most is your advice.', '내게 가장 필요한 것은 네 조언이야', '💬'],
      ['It was honesty that saved him.', '그를 구한 것은 정직함이었어', '⚖️']
    ]
  ];

  /* 불규칙형: [기본형, 뜻, 정답, 오답 3개, 물음] — 12~13세 */
  var FORMS = [
    [],
    [],
    /* 2 : 10~11세 — 기초 불규칙 과거형 */
    [
      ['run', '달리다', 'ran', ['runned', 'runs', 'running'], '과거형은?'],
      ['come', '오다', 'came', ['comed', 'comes', 'coming'], '과거형은?'],
      ['drink', '마시다', 'drank', ['drinked', 'drinks', 'drinking'], '과거형은?'],
      ['sing', '노래하다', 'sang', ['singed', 'sings', 'singing'], '과거형은?']
    ],
    [
      ['go', '가다', 'went', ['goed', 'goes', 'going'], '과거형은?'],
      ['eat', '먹다', 'ate', ['eated', 'eats', 'eating'], '과거형은?'],
      ['see', '보다', 'saw', ['seed', 'sees', 'seeing'], '과거형은?'],
      ['come', '오다', 'came', ['comed', 'comes', 'coming'], '과거형은?'],
      ['buy', '사다', 'bought', ['buyed', 'buys', 'buying'], '과거형은?'],
      ['make', '만들다', 'made', ['maked', 'makes', 'making'], '과거형은?'],
      ['take', '가져가다', 'took', ['taked', 'takes', 'taking'], '과거형은?'],
      ['write', '쓰다', 'wrote', ['writed', 'writes', 'writing'], '과거형은?'],
      ['run', '달리다', 'ran', ['runned', 'runs', 'running'], '과거형은?'],
      ['swim', '수영하다', 'swam', ['swimmed', 'swims', 'swimming'], '과거형은?'],
      ['child', '아이', 'children', ['childs', 'childes', 'childrens'], '복수형은?'],
      ['mouse', '쥐', 'mice', ['mouses', 'mices', 'mouse'], '복수형은?'],
      /* 2026-11-30 1주차: 기초 불규칙 과거분사 */
      ['throw', '던지다', 'thrown', ['throwed', 'throws', 'throwing'], '과거분사형은?'],
      ['grow', '자라다', 'grown', ['growed', 'grows', 'growing'], '과거분사형은?'],
      ['hide', '숨다', 'hidden', ['hided', 'hides', 'hiding'], '과거분사형은?'],
      ['ride', '타다', 'ridden', ['rided', 'rides', 'riding'], '과거분사형은?'],
      /* 2026-12-07 2주차: 비교급·최상급·현재완료 */
      ['good', '좋은', 'better', ['gooder', 'best', 'well'], '비교급은?'],
      ['bad', '나쁜', 'worst', ['worse', 'baddest', 'most bad'], '최상급은?'],
      ['easy', '쉬운', 'easier', ['easyer', 'easiest', 'more easy'], '비교급은?'],
      ['happy', '행복한', 'happiest', ['happier', 'happyer', 'most happy'], '최상급은?'],
      ['large', '큰', 'largest', ['larger', 'largestest', 'most large'], '최상급은?'],
      ['speak', '말하다', 'spoken', ['spoke', 'speaked', 'speaking'], '과거분사형은?'],
      ['begin', '시작하다', 'begun', ['began', 'beginned', 'beginning'], '과거분사형은?'],
      ['forget', '잊다', 'forgotten', ['forgot', 'forgetted', 'forgetting'], '과거분사형은?']
    ]
  ];

  /* ============================================================
     중복 방지 큐 (localStorage)
     ============================================================ */
  var QUEUE_KEY = 'coa-arcade-quiz-queue-v4';
  var qmem = null;

  function qstore() {
    if (qmem) return qmem;
    var data = null;
    try {
      var raw = window.localStorage.getItem(QUEUE_KEY);
      if (raw) data = JSON.parse(raw);
    } catch (e) { data = null; }
    if (!data || typeof data !== 'object' || !data.bands || typeof data.bands !== 'object') {
      data = { v: 1, bands: {} };
    }
    qmem = data;
    return qmem;
  }

  function qsave() {
    try { window.localStorage.setItem(QUEUE_KEY, JSON.stringify(qstore())); } catch (e) { /* 저장 실패는 조용히 무시 */ }
  }

  function bandRec(band) {
    var d = qstore();
    var rec = d.bands[band];
    if (!rec || typeof rec !== 'object') {
      rec = { used: [], cycle: 0 };
      d.bands[band] = rec;
    }
    if (!Array.isArray(rec.used)) rec.used = [];
    if (!Number.isFinite(+rec.cycle)) rec.cycle = 0;
    rec.used = rec.used.filter(function (k) { return typeof k === 'string'; });
    return rec;
  }

  /* ============================================================
     문제 목록 만들기 (낱말 + 반대말 + 표현 + 불규칙형)
     ============================================================ */
  var itemCache = {};

  function items(band) {
    band = clampBand(band);
    if (itemCache[band]) return itemCache[band];
    var list = [];

    window.Words.band(band).forEach(function (w) {
      list.push({ k: 'w:' + w.en, t: 'w', w: w });
    });
    (OPPOSITES[band] || []).forEach(function (p) {
      list.push({ k: 'o:' + p[0], t: 'o', p: p, side: 0 });
      list.push({ k: 'o:' + p[2], t: 'o', p: p, side: 1 });
    });
    (PHRASES[band] || []).forEach(function (p) {
      list.push({ k: 'p:' + p[0] + '|ko2en', t: 'p', p: p, dir: 'ko2en' });
      list.push({ k: 'p:' + p[0] + '|en2ko', t: 'p', p: p, dir: 'en2ko' });
    });
    (FORMS[band] || []).forEach(function (f) {
      list.push({ k: 'f:' + f[0], t: 'f', f: f });
    });

    itemCache[band] = list;
    return list;
  }

  /** 아직 안 물어본 문제 중 하나 고르기 (다 돌면 큐를 비우고 새 바퀴) */
  function pickItem(band, skip) {
    var all = items(band);
    var rec = bandRec(band);
    skip = skip || {};
    var usedSet = {};
    rec.used.forEach(function (k) { usedSet[k] = true; });

    function unseenList() {
      return all.filter(function (it) { return !usedSet[it.k] && !skip[it.k]; });
    }

    var unseen = unseenList();
    if (!unseen.length) {
      rec.used = [];
      rec.cycle += 1;
      usedSet = {};
      unseen = unseenList();
      if (!unseen.length) unseen = all; // 문제 수보다 세트가 큰 경우(안전장치)
    }

    var item = unseen[rnd(0, unseen.length - 1)];
    rec.used.push(item.k);
    qsave();
    return item;
  }

  /* ---------- 보기 만들기 ---------- */
  function choiceSet(correct, wrongs) {
    var seen = {};
    seen[correct] = true;
    var out = [{ text: correct, correct: true }];
    wrongs.forEach(function (t) {
      if (out.length >= 4) return;
      if (!t || seen[t]) return;
      seen[t] = true;
      out.push({ text: t, correct: false });
    });
    return shuffle(out);
  }

  /* ---------- 영어: 낱말 ---------- */
  var VOWELS = ['a', 'e', 'i', 'o', 'u'];

  function misspell(word) {
    var out = new Set();
    var tries = 0;
    while (out.size < 3 && tries++ < 80) {
      var w = word.split('');
      var kind = rnd(0, 3);
      if (kind === 0 && w.length > 2) {
        var i = rnd(1, w.length - 2);
        var t = w[i]; w[i] = w[i + 1]; w[i + 1] = t;
      } else if (kind === 1 && w.length > 3) {
        w.splice(rnd(1, w.length - 2), 1);
      } else if (kind === 2 && w.length < 14) {
        var j = rnd(1, w.length - 2);
        w.splice(j, 0, w[j]);
      } else {
        var vi = -1;
        for (var k = 1; k < w.length; k++) {
          if (VOWELS.indexOf(w[k]) >= 0) { vi = k; break; }
        }
        if (vi < 0) continue;
        var nv = pick(VOWELS.filter(function (v) { return v !== w[vi]; }));
        w[vi] = nv;
      }
      var s = w.join('');
      if (s !== word) out.add(s);
    }
    return Array.from(out).slice(0, 3);
  }

  function wordQuestion(band, w) {
    var types = ['en2ko'];
    if (w.emoji) types.push('pic2en');
    if (band >= 1 && /^[A-Za-z]{3,12}$/.test(w.en)) types.push('spell');
    var type = pick(types);

    if (type === 'pic2en') {
      var othersEn = window.Words.distractors(band, w, 3, 'en');
      return {
        kind: 'en',
        band: band,
        type: type,
        promptHTML: '<span class="q-emoji">' + w.emoji + '</span>' + w.ko +
          '<span class="q-small">이것은 영어로 무엇일까요?</span>',
        speakText: w.en,
        speakLabel: '영어로 듣기',
        answerSpeak: w.en,
        choices: choiceSet(w.en, othersEn.map(function (x) { return x.en; })),
        answerText: w.en,
        explain: w.ko + ' = ' + w.en
      };
    }

    if (type === 'spell') {
      var wrong = misspell(w.en);
      if (wrong.length < 3) return wordQuestion(band, w);
      return {
        kind: 'en',
        band: band,
        type: 'spell',
        promptHTML: '<span class="q-emoji">' + (w.emoji || '🔤') + '</span>' + w.ko +
          '<span class="q-small">영어 철자로 알맞은 것은?</span>',
        speakText: w.en,
        speakLabel: '발음 듣기',
        answerSpeak: w.en,
        choices: choiceSet(w.en, wrong),
        answerText: w.en,
        explain: w.ko + ' = ' + w.en
      };
    }

    var othersKo = window.Words.distractors(band, w, 3, 'ko');
    return {
      kind: 'en',
      band: band,
      type: 'en2ko',
      promptHTML: '<span class="q-en">' + w.en + '</span>' +
        '<span class="q-small">이 단어의 뜻은 무엇일까요?</span>',
      speakText: w.en,
      speakLabel: '발음 듣기',
      choices: choiceSet(w.ko, othersKo.map(function (x) { return x.ko; })),
      answerText: w.ko,
      explain: w.en + ' = ' + w.ko
    };
  }

  /* ---------- 영어: 반대말 ---------- */
  function oppQuestion(band, pair, side) {
    var prompt = side === 0 ? { en: pair[0], ko: pair[1] } : { en: pair[2], ko: pair[3] };
    var ans = side === 0 ? { en: pair[2], ko: pair[3] } : { en: pair[0], ko: pair[1] };

    var poolWords = [];
    (OPPOSITES[band] || []).forEach(function (p) {
      poolWords.push(p[0], p[2]);
    });
    var others = [];
    var seen = {};
    seen[prompt.en] = true;
    seen[ans.en] = true;
    shuffle(poolWords).forEach(function (en) {
      if (others.length >= 3) return;
      if (seen[en]) return;
      seen[en] = true;
      others.push(en);
    });

    return {
      kind: 'en',
      band: band,
      type: 'opposite',
      promptHTML: '<span class="q-en">' + prompt.en + '</span>' +
        '<span class="q-small">' + prompt.ko + ' · 반대말은 무엇일까요?</span>',
      speakText: prompt.en,
      speakLabel: '발음 듣기',
      answerSpeak: ans.en,
      choices: choiceSet(ans.en, others),
      answerText: ans.en,
      explain: prompt.en + ' ↔ ' + ans.en + ' (' + ans.ko + ')'
    };
  }

  /* ---------- 영어: 생활 표현 ---------- */
  function phraseQuestion(band, ph, dir) {
    var others = (PHRASES[band] || []).filter(function (x) { return x[0] !== ph[0]; });
    var picked = shuffle(others).slice(0, 3);

    if (dir === 'ko2en') {
      return {
        kind: 'en',
        band: band,
        type: 'phrase',
        promptHTML: '<span class="q-emoji">' + ph[2] + '</span>' + ph[1] +
          '<span class="q-small">이 말은 영어로 어떻게 할까요?</span>',
        speakText: null,
        answerSpeak: ph[0],
        choices: choiceSet(ph[0], picked.map(function (x) { return x[0]; })),
        answerText: ph[0],
        explain: ph[1] + ' = ' + ph[0]
      };
    }

    return {
      kind: 'en',
      band: band,
      type: 'phrase',
      promptHTML: '<span class="q-en">' + ph[0] + '</span>' +
        '<span class="q-small">이 말의 뜻은 무엇일까요?</span>',
      speakText: ph[0],
      speakLabel: '발음 듣기',
      choices: choiceSet(ph[1], picked.map(function (x) { return x[1]; })),
      answerText: ph[1],
      explain: ph[0] + ' = ' + ph[1]
    };
  }

  /* ---------- 영어: 불규칙형 ---------- */
  function formQuestion(band, f) {
    return {
      kind: 'en',
      band: band,
      type: 'form',
      promptHTML: '<span class="q-en">' + f[0] + '</span>' +
        '<span class="q-small">' + f[1] + ' · ' + f[4] + '</span>',
      speakText: f[0],
      speakLabel: '발음 듣기',
      answerSpeak: f[2],
      choices: choiceSet(f[2], f[3]),
      answerText: f[2],
      explain: f[0] + ' → ' + f[2]
    };
  }

  function buildQuestion(band, item) {
    var q;
    if (item.t === 'o') q = oppQuestion(band, item.p, item.side);
    else if (item.t === 'p') q = phraseQuestion(band, item.p, item.dir);
    else if (item.t === 'f') q = formQuestion(band, item.f);
    else q = wordQuestion(band, item.w);
    q.key = item.k;
    return q;
  }

  /** 영어 문제 하나 (중복 방지 큐 적용) */
  function englishQuestion(band, skip) {
    band = clampBand(band);
    return buildQuestion(band, pickItem(band, skip));
  }

  /* ============================================================
     수학
     ============================================================ */
  function mathQuestion(band) {
    band = clampBand(band);
    var q;

    if (band === 0) {
      var kind = pick(['add', 'sub', 'story']);
      if (kind === 'add') {
        var a = rnd(1, 5), b = rnd(1, 5);
        q = { text: a + ' + ' + b + ' = ?', answer: a + b };
      } else if (kind === 'sub') {
        var c = rnd(3, 9), d = rnd(1, c - 1);
        q = { text: c + ' − ' + d + ' = ?', answer: c - d };
      } else {
        var e = rnd(2, 5), f = rnd(1, 4);
        q = { text: '🍎 ' + e + '개가 있어요.<br />' + f + '개를 더 받으면 모두 몇 개?', answer: e + f };
      }
      return { kind: 'ma', band: band, type: 'math', promptHTML: q.text, choices: numChoices(q.answer, 4), answerText: String(q.answer), speakText: null, explain: '정답은 ' + q.answer + '이에요' };
    }

    if (band === 1) {
      var k2 = pick(['add', 'sub', 'mul']);
      if (k2 === 'add') {
        var g = rnd(11, 39), h = rnd(5, 19);
        q = { text: g + ' + ' + h + ' = ?', answer: g + h };
      } else if (k2 === 'sub') {
        var i2 = rnd(25, 60), j2 = rnd(6, 19);
        q = { text: i2 + ' − ' + j2 + ' = ?', answer: i2 - j2 };
      } else {
        var m = rnd(2, 9), n = rnd(2, 5);
        q = { text: m + ' × ' + n + ' = ?', answer: m * n };
      }
      return { kind: 'ma', band: band, type: 'math', promptHTML: q.text, choices: numChoices(q.answer, 6), answerText: String(q.answer), speakText: null, explain: '정답은 ' + q.answer + '이에요' };
    }

    if (band === 2) {
      var k3 = pick(['mul', 'div', 'mix', 'blank']);
      if (k3 === 'mul') {
        var p1 = rnd(6, 9), p2 = rnd(4, 9);
        q = { text: p1 + ' × ' + p2 + ' = ?', answer: p1 * p2 };
      } else if (k3 === 'div') {
        var dv = rnd(3, 9), qt = rnd(4, 9);
        q = { text: (dv * qt) + ' ÷ ' + dv + ' = ?', answer: qt };
      } else if (k3 === 'mix') {
        var r1 = rnd(20, 40), r2 = rnd(5, 20), r3 = rnd(3, 15);
        q = { text: r1 + ' + ' + r2 + ' − ' + r3 + ' = ?', answer: r1 + r2 - r3 };
      } else {
        var s1 = rnd(3, 9), s2 = rnd(3, 9);
        q = { text: s1 + ' × ? = ' + (s1 * s2) + '<br />? 에 들어갈 수는?', answer: s2 };
      }
      return { kind: 'ma', band: band, type: 'math', promptHTML: q.text, choices: numChoices(q.answer, 8), answerText: String(q.answer), speakText: null, explain: '정답은 ' + q.answer + '이에요' };
    }

    // band 3
    var k4 = pick(['bigmul', 'div', 'percent', 'paren']);
    if (k4 === 'bigmul') {
      var b1 = rnd(12, 29), b2 = rnd(3, 9);
      q = { text: b1 + ' × ' + b2 + ' = ?', answer: b1 * b2 };
    } else if (k4 === 'div') {
      var dv2 = rnd(4, 9), qt2 = rnd(12, 25);
      q = { text: (dv2 * qt2) + ' ÷ ' + dv2 + ' = ?', answer: qt2 };
    } else if (k4 === 'percent') {
      var base = pick([20, 40, 50, 60, 80, 100, 120]);
      var pct = pick([10, 20, 25, 50]);
      q = { text: base + '의 ' + pct + '%는?', answer: (base * pct) / 100 };
    } else {
      var q1 = rnd(3, 9), q2 = rnd(2, 9), q3 = rnd(2, 6);
      q = { text: '(' + q1 + ' + ' + q2 + ') × ' + q3 + ' = ?', answer: (q1 + q2) * q3 };
    }
    return { kind: 'ma', band: band, type: 'math', promptHTML: q.text, choices: numChoices(q.answer, Math.max(5, Math.round(q.answer * 0.15))), answerText: String(q.answer), speakText: null, explain: '정답은 ' + q.answer + '이에요' };
  }

  /* ============================================================
     내보내기
     ============================================================ */
  window.QuizData = {
    /** kind 를 번갈아 섞어 count문제 만들기 (영어 2~3 + 수학 2~3)
     *  lang 을 주면 그 언어 문제만 만든다 (en·ja·zh·de·ko / ma=수학만) */
    makeSet: function (band, count, lang) {
      band = clampBand(band);
      count = count || 5;

      if (lang === 'ma') {
        var only = [];
        for (var m = 0; m < count; m++) only.push(mathQuestion(band));
        return only;
      }

      if (lang === 'en') {
        var ens = [];
        var skipEn = {};
        for (var e = 0; e < count; e++) {
          var eq = englishQuestion(band, skipEn);
          skipEn[eq.key] = true;
          ens.push(eq);
        }
        return ens;
      }

      if (lang && lang !== 'en') {
        var out = [];
        var skipLang = {};
        for (var i2 = 0; i2 < count; i2++) {
          var lq = window.CoaLang ? CoaLang.quiz(lang, band, skipLang) : null;
          if (!lq) break;
          skipLang[CoaLang.keyOf(lq)] = true;
          out.push(lq);
        }
        if (out.length) return out;
        // 언어 은행이 없으면 수학으로 대신
        var fb = [];
        for (var f = 0; f < count; f++) fb.push(mathQuestion(band));
        return fb;
      }

      // lang 없음 = 영어·수학 섞어서 (기본)
      var enCount = Math.random() < 0.5 ? Math.ceil(count / 2) : Math.floor(count / 2);
      enCount = Math.max(1, Math.min(count - 1, enCount));
      if (count >= 4) enCount = Math.max(2, Math.min(count - 2, enCount));

      var kinds = [];
      for (var i = 0; i < count; i++) kinds.push(i < enCount ? 'en' : 'ma');
      kinds = shuffle(kinds);

      var skip = {};
      return kinds.map(function (kind) {
        if (kind === 'ma') return mathQuestion(band);
        var q = englishQuestion(band, skip);
        skip[q.key] = true;
        return q;
      });
    },
    english: englishQuestion,
    math: mathQuestion,

    /** 언어별 문제 하나 (중복 방지) */
    lang: function (code, band, skip) {
      if (code === 'en') return englishQuestion(band, skip);
      if (code === 'ma') return mathQuestion(band);
      return window.CoaLang ? CoaLang.quiz(code, clampBand(band), skip) : null;
    },

    /** 문제 은행 현황 — {words, opposites, phrases, forms, total} */
    bank: function (band) {
      band = clampBand(band);
      return {
        words: window.Words.count(band),
        opposites: (OPPOSITES[band] || []).length * 2,
        phrases: (PHRASES[band] || []).length * 2,
        forms: (FORMS[band] || []).length,
        total: items(band).length
      };
    },
    total: function () {
      var sum = 0;
      for (var b = 0; b < 4; b++) sum += items(b).length;
      return sum;
    },

    /** 언어별 전체 문제 수 (영어·수학은 기존 은행, 나머지는 다국어 은행) */
    totalOf: function (code) {
      if (!code || code === 'en') return window.QuizData.total();
      if (code === 'ma') return 0;
      return window.CoaLang ? CoaLang.count(code) : 0;
    },

    /** 이번 바퀴 진행 상황 — {total, used, left, cycle} */
    queue: function (band) {
      band = clampBand(band);
      var all = items(band);
      var rec = bandRec(band);
      var keys = {};
      all.forEach(function (it) { keys[it.k] = true; });
      var used = rec.used.filter(function (k) { return keys[k]; }).length;
      return { total: all.length, used: used, left: Math.max(0, all.length - used), cycle: +rec.cycle || 0 };
    },

    /** 전체 문제 키 목록 (검사·디버그용, 큐는 건드리지 않음) */
    keys: function (band) {
      return items(clampBand(band)).map(function (it) { return it.k; });
    },

    /** 큐 비우기 (검사·디버그용) */
    resetQueue: function (band) {
      if (band === undefined || band === null) {
        qstore().bands = {};
      } else {
        var rec = bandRec(clampBand(band));
        rec.used = [];
        rec.cycle = 0;
      }
      qsave();
    },

    QUEUE_KEY: QUEUE_KEY
  };
})();
