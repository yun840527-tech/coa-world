/* ============================================================
   코아 다국어 학습 은행 — 🇺🇸 영어 · 🇯🇵 일본어 · 🇨🇳 중국어 · 🇩🇪 독일어 · 🇰🇷 한국어
   - 나이대 4단계(5~7 / 8~9 / 10~11 / 12~13세)에 맞춘 단어·문제
   - 단어 형식: [표기, 읽기, 한국어 뜻, 이모지]
     · 일본어: 히라가나·가타카나 + 한글 읽기 (りんご → 링고)
     · 중국어: 한자 + 병음 (苹果 → píngguǒ)
     · 독일어: 관사까지 (der Apfel) — 아이들이 성(性)까지 익숙해지게
   - 한국어는 반대말·비슷한말·쉬운 맞춤법·속담·관용어 뜻 맞추기
   - 퀴즈 레인 · 짝 맞추기 · +1회 퀴즈가 모두 이 은행을 함께 쓴다
   ============================================================ */
(function () {
  'use strict';

  var LANGS = [
    { code: 'en', name: '영어', flag: '🇺🇸', speech: 'en-US' },
    { code: 'ja', name: '일본어', flag: '🇯🇵', speech: 'ja-JP' },
    { code: 'zh', name: '중국어', flag: '🇨🇳', speech: 'zh-CN' },
    { code: 'de', name: '독일어', flag: '🇩🇪', speech: 'de-DE' },
    { code: 'ko', name: '한국어', flag: '🇰🇷', speech: 'ko-KR' }
  ];
  var MATH = { code: 'ma', name: '수학', flag: '🔢', speech: '' };

  /* ---------------- 일본어 ---------------- */
  var JA = [
    /* 0 : 5~7세 */
    [
      ['ねこ', '네코', '고양이', '🐱'],
      ['いぬ', '이누', '강아지', '🐶'],
      ['さかな', '사카나', '물고기', '🐟'],
      ['とり', '토리', '새', '🐦'],
      ['くま', '쿠마', '곰', '🐻'],
      ['うさぎ', '우사기', '토끼', '🐰'],
      ['りんご', '링고', '사과', '🍎'],
      ['バナナ', '바나나', '바나나', '🍌'],
      ['みず', '미즈', '물', '💧'],
      ['ぎゅうにゅう', '규뉴우', '우유', '🥛'],
      ['たまご', '타마고', '달걀', '🥚'],
      ['ごはん', '고한', '밥', '🍚'],
      ['あか', '아카', '빨간색', '🟥'],
      ['あお', '아오', '파란색', '🟦'],
      ['きいろ', '키이로', '노란색', '🟨'],
      ['みどり', '미도리', '초록색', '🟩'],
      ['くろ', '쿠로', '검은색', '⬛'],
      ['しろ', '시로', '흰색', '⬜'],
      ['そら', '소라', '하늘', '🌤️'],
      ['つき', '츠키', '달', '🌙'],
      ['ほし', '호시', '별', '⭐'],
      ['あめ', '아메', '비', '🌧️'],
      ['ゆき', '유키', '눈', '❄️'],
      ['はな', '하나', '꽃', '🌸'],
      ['やま', '야마', '산', '⛰️'],
      ['うみ', '우미', '바다', '🌊'],
      ['ほん', '혼', '책', '📚'],
      ['えんぴつ', '엔피츠', '연필', '✏️'],
      ['かばん', '카반', '가방', '🎒'],
      ['くるま', '쿠루마', '자동차', '🚗']
    ],
    /* 1 : 8~9세 */
    [
      ['ぞう', '조우', '코끼리', '🐘'],
      ['うま', '우마', '말', '🐴'],
      ['ひつじ', '히츠지', '양', '🐑'],
      ['ねずみ', '네즈미', '쥐', '🐭'],
      ['へび', '헤비', '뱀', '🐍'],
      ['かめ', '카메', '거북이', '🐢'],
      ['いるか', '이루카', '돌고래', '🐬'],
      ['きりん', '키린', '기린', '🦒'],
      ['あり', '아리', '개미', '🐜'],
      ['ちょう', '초우', '나비', '🦋'],
      ['おかあさん', '오카아상', '엄마', '👩'],
      ['おとうさん', '오토오상', '아빠', '👨'],
      ['おにいさん', '오니이상', '형·오빠', '🧑'],
      ['おねえさん', '오네에상', '누나·언니', '👩‍🦰'],
      ['いもうと', '이모우토', '여동생', '👧'],
      ['おとうと', '오토우토', '남동생', '👦'],
      ['いち', '이치', '하나 (1)', '1️⃣'],
      ['に', '니', '둘 (2)', '2️⃣'],
      ['さん', '산', '셋 (3)', '3️⃣'],
      ['よん', '욘', '넷 (4)', '4️⃣'],
      ['ご', '고', '다섯 (5)', '5️⃣'],
      ['がっこう', '갓코우', '학교', '🏫'],
      ['せんせい', '센세이', '선생님', '🧑‍🏫'],
      ['ともだち', '토모다치', '친구', '🫂'],
      ['でんしゃ', '덴샤', '기차', '🚆'],
      ['えき', '에키', '역', '🚉'],
      ['あたま', '아타마', '머리', '👤'],
      ['て', '테', '손', '✋'],
      ['あし', '아시', '발', '🦶'],
      ['め', '메', '눈 (目)', '👁️'],
      ['みみ', '미미', '귀', '👂'],
      ['くち', '쿠치', '입', '👄']
    ],
    /* 2 : 10~11세 */
    [
      ['たべる', '타베루', '먹다', '🍽️'],
      ['のむ', '노무', '마시다', '🥤'],
      ['はしる', '하시루', '달리다', '🏃'],
      ['あるく', '아루쿠', '걷다', '🚶'],
      ['およぐ', '오요구', '수영하다', '🏊'],
      ['よむ', '요무', '읽다', '📖'],
      ['かく', '카쿠', '쓰다', '✍️'],
      ['きく', '키쿠', '듣다', '🎧'],
      ['はなす', '하나스', '말하다', '🗣️'],
      ['みる', '미루', '보다', '👀'],
      ['あそぶ', '아소부', '놀다', '🧸'],
      ['ねる', '네루', '자다', '😴'],
      ['おきる', '오키루', '일어나다', '🌅'],
      ['たかい', '타카이', '비싸다', '💰'],
      ['やすい', '야스이', '싸다', '🪙'],
      ['おおきい', '오오키이', '크다', '🐘'],
      ['ちいさい', '치이사이', '작다', '🔹'],
      ['あつい', '아츠이', '덥다', '🔥'],
      ['さむい', '사무이', '춥다', '🧊'],
      ['おいしい', '오이시이', '맛있다', '😋'],
      ['たのしい', '타노시이', '즐겁다', '😄'],
      ['むずかしい', '무즈카시이', '어렵다', '🧩'],
      ['やさしい', '야사시이', '쉽다', '🙂'],
      ['でんわ', '덴와', '전화', '📱'],
      ['とけい', '토케이', '시계', '⌚'],
      ['かさ', '카사', '우산', '☂️'],
      ['くつ', '쿠츠', '신발', '👟'],
      ['ぼうし', '보오시', '모자', '🧢'],
      ['まど', '마도', '창문', '🪟'],
      ['いす', '이스', '의자', '🪑'],
      ['つくえ', '츠쿠에', '책상', '🗄️'],
      ['やさい', '야사이', '채소', '🥬'],
      ['くだもの', '쿠다모노', '과일', '🍇']
    ],
    /* 3 : 12~13세 */
    [
      ['かんきょう', '칸쿄우', '환경', '🌱'],
      ['じゆう', '지유우', '자유', '🕊️'],
      ['ゆうき', '유우키', '용기', '🛡️'],
      ['げんき', '겐키', '기운·건강', '💪'],
      ['しんぱい', '신파이', '걱정', '😟'],
      ['よろこび', '요로코비', '기쁨', '🎉'],
      ['かなしみ', '카나시미', '슬픔', '😢'],
      ['けいけん', '케이켄', '경험', '🧭'],
      ['けいかく', '케이카쿠', '계획', '📆'],
      ['しゅくだい', '슈쿠다이', '숙제', '📝'],
      ['しけん', '시켄', '시험', '📄'],
      ['でんき', '덴키', '전기', '⚡'],
      ['ちきゅう', '치큐우', '지구', '🌍'],
      ['うちゅう', '우추우', '우주', '🌌'],
      ['かがく', '카가쿠', '과학', '🧪'],
      ['すうがく', '스우가쿠', '수학', '🔢'],
      ['れきし', '레키시', '역사', '🏺'],
      ['おんがく', '온가쿠', '음악', '🎵'],
      ['びじゅつ', '비주츠', '미술', '🎨'],
      ['たいいく', '타이이쿠', '체육', '🏅'],
      ['せかい', '세카이', '세계', '🗺️'],
      ['なかま', '나카마', '동료', '🤝'],
      ['もんだい', '몬다이', '문제', '❓'],
      ['こたえ', '코타에', '대답', '✅'],
      ['りゆう', '리유우', '이유', '💭'],
      ['きぼう', '키보오', '희망', '🌈'],
      ['へんか', '헨카', '변화', '🔄'],
      ['あんぜん', '안젠', '안전', '🦺'],
      ['きけん', '키켄', '위험', '⚠️'],
      ['どりょく', '도료쿠', '노력', '🔥'],
      ['そうぞう', '소우조우', '상상', '✨'],
      ['ほうそく', '호우소쿠', '법칙', '📏']
    ]
  ];

  /* ---------------- 중국어 ---------------- */
  var ZH = [
    /* 0 */
    [
      ['猫', 'māo', '고양이', '🐱'],
      ['狗', 'gǒu', '강아지', '🐶'],
      ['鱼', 'yú', '물고기', '🐟'],
      ['鸟', 'niǎo', '새', '🐦'],
      ['熊', 'xióng', '곰', '🐻'],
      ['兔子', 'tùzi', '토끼', '🐰'],
      ['苹果', 'píngguǒ', '사과', '🍎'],
      ['香蕉', 'xiāngjiāo', '바나나', '🍌'],
      ['水', 'shuǐ', '물', '💧'],
      ['牛奶', 'niúnǎi', '우유', '🥛'],
      ['鸡蛋', 'jīdàn', '달걀', '🥚'],
      ['米饭', 'mǐfàn', '밥', '🍚'],
      ['红色', 'hóngsè', '빨간색', '🟥'],
      ['蓝色', 'lánsè', '파란색', '🟦'],
      ['黄色', 'huángsè', '노란색', '🟨'],
      ['绿色', 'lǜsè', '초록색', '🟩'],
      ['黑色', 'hēisè', '검은색', '⬛'],
      ['白色', 'báisè', '흰색', '⬜'],
      ['天空', 'tiānkōng', '하늘', '🌤️'],
      ['月亮', 'yuèliang', '달', '🌙'],
      ['星星', 'xīngxing', '별', '⭐'],
      ['雨', 'yǔ', '비', '🌧️'],
      ['雪', 'xuě', '눈', '❄️'],
      ['花', 'huā', '꽃', '🌸'],
      ['山', 'shān', '산', '⛰️'],
      ['海', 'hǎi', '바다', '🌊'],
      ['书', 'shū', '책', '📚'],
      ['铅笔', 'qiānbǐ', '연필', '✏️'],
      ['书包', 'shūbāo', '가방', '🎒'],
      ['车', 'chē', '자동차', '🚗']
    ],
    /* 1 */
    [
      ['大象', 'dàxiàng', '코끼리', '🐘'],
      ['马', 'mǎ', '말', '🐴'],
      ['羊', 'yáng', '양', '🐑'],
      ['老鼠', 'lǎoshǔ', '쥐', '🐭'],
      ['蛇', 'shé', '뱀', '🐍'],
      ['乌龟', 'wūguī', '거북이', '🐢'],
      ['海豚', 'hǎitún', '돌고래', '🐬'],
      ['长颈鹿', 'chángjǐnglù', '기린', '🦒'],
      ['蚂蚁', 'mǎyǐ', '개미', '🐜'],
      ['蝴蝶', 'húdié', '나비', '🦋'],
      ['妈妈', 'māma', '엄마', '👩'],
      ['爸爸', 'bàba', '아빠', '👨'],
      ['哥哥', 'gēge', '형·오빠', '🧑'],
      ['姐姐', 'jiějie', '누나·언니', '👩‍🦰'],
      ['妹妹', 'mèimei', '여동생', '👧'],
      ['弟弟', 'dìdi', '남동생', '👦'],
      ['一', 'yī', '하나 (1)', '1️⃣'],
      ['二', 'èr', '둘 (2)', '2️⃣'],
      ['三', 'sān', '셋 (3)', '3️⃣'],
      ['四', 'sì', '넷 (4)', '4️⃣'],
      ['五', 'wǔ', '다섯 (5)', '5️⃣'],
      ['学校', 'xuéxiào', '학교', '🏫'],
      ['老师', 'lǎoshī', '선생님', '🧑‍🏫'],
      ['朋友', 'péngyou', '친구', '🫂'],
      ['火车', 'huǒchē', '기차', '🚆'],
      ['车站', 'chēzhàn', '역', '🚉'],
      ['头', 'tóu', '머리', '👤'],
      ['手', 'shǒu', '손', '✋'],
      ['脚', 'jiǎo', '발', '🦶'],
      ['眼睛', 'yǎnjing', '눈 (目)', '👁️'],
      ['耳朵', 'ěrduo', '귀', '👂'],
      ['嘴', 'zuǐ', '입', '👄']
    ],
    /* 2 */
    [
      ['吃', 'chī', '먹다', '🍽️'],
      ['喝', 'hē', '마시다', '🥤'],
      ['跑', 'pǎo', '달리다', '🏃'],
      ['走', 'zǒu', '걷다', '🚶'],
      ['游泳', 'yóuyǒng', '수영하다', '🏊'],
      ['读', 'dú', '읽다', '📖'],
      ['写', 'xiě', '쓰다', '✍️'],
      ['听', 'tīng', '듣다', '🎧'],
      ['说', 'shuō', '말하다', '🗣️'],
      ['看', 'kàn', '보다', '👀'],
      ['玩', 'wán', '놀다', '🧸'],
      ['睡觉', 'shuìjiào', '자다', '😴'],
      ['起床', 'qǐchuáng', '일어나다', '🌅'],
      ['贵', 'guì', '비싸다', '💰'],
      ['便宜', 'piányi', '싸다', '🪙'],
      ['大', 'dà', '크다', '🐘'],
      ['小', 'xiǎo', '작다', '🔹'],
      ['热', 'rè', '덥다', '🔥'],
      ['冷', 'lěng', '춥다', '🧊'],
      ['好吃', 'hǎochī', '맛있다', '😋'],
      ['开心', 'kāixīn', '즐겁다', '😄'],
      ['难', 'nán', '어렵다', '🧩'],
      ['容易', 'róngyì', '쉽다', '🙂'],
      ['电话', 'diànhuà', '전화', '📱'],
      ['手表', 'shǒubiǎo', '시계', '⌚'],
      ['雨伞', 'yǔsǎn', '우산', '☂️'],
      ['鞋', 'xié', '신발', '👟'],
      ['帽子', 'màozi', '모자', '🧢'],
      ['窗户', 'chuānghu', '창문', '🪟'],
      ['椅子', 'yǐzi', '의자', '🪑'],
      ['桌子', 'zhuōzi', '책상', '🗄️'],
      ['蔬菜', 'shūcài', '채소', '🥬'],
      ['水果', 'shuǐguǒ', '과일', '🍇']
    ],
    /* 3 */
    [
      ['环境', 'huánjìng', '환경', '🌱'],
      ['自由', 'zìyóu', '자유', '🕊️'],
      ['勇气', 'yǒngqì', '용기', '🛡️'],
      ['健康', 'jiànkāng', '건강', '💪'],
      ['担心', 'dānxīn', '걱정', '😟'],
      ['快乐', 'kuàilè', '기쁨', '🎉'],
      ['悲伤', 'bēishāng', '슬픔', '😢'],
      ['经验', 'jīngyàn', '경험', '🧭'],
      ['计划', 'jìhuà', '계획', '📆'],
      ['作业', 'zuòyè', '숙제', '📝'],
      ['考试', 'kǎoshì', '시험', '📄'],
      ['电', 'diàn', '전기', '⚡'],
      ['地球', 'dìqiú', '지구', '🌍'],
      ['宇宙', 'yǔzhòu', '우주', '🌌'],
      ['科学', 'kēxué', '과학', '🧪'],
      ['数学', 'shùxué', '수학', '🔢'],
      ['历史', 'lìshǐ', '역사', '🏺'],
      ['音乐', 'yīnyuè', '음악', '🎵'],
      ['美术', 'měishù', '미술', '🎨'],
      ['体育', 'tǐyù', '체육', '🏅'],
      ['世界', 'shìjiè', '세계', '🗺️'],
      ['伙伴', 'huǒbàn', '동료', '🤝'],
      ['问题', 'wèntí', '문제', '❓'],
      ['答案', 'dáàn', '대답', '✅'],
      ['理由', 'lǐyóu', '이유', '💭'],
      ['希望', 'xīwàng', '희망', '🌈'],
      ['变化', 'biànhuà', '변화', '🔄'],
      ['安全', 'ānquán', '안전', '🦺'],
      ['危险', 'wēixiǎn', '위험', '⚠️'],
      ['努力', 'nǔlì', '노력', '🔥'],
      ['想象', 'xiǎngxiàng', '상상', '✨'],
      ['规律', 'guīlǜ', '법칙', '📏']
    ]
  ];

  /* ---------------- 독일어 ---------------- */
  var DE = [
    /* 0 */
    [
      ['die Katze', '', '고양이', '🐱'],
      ['der Hund', '', '강아지', '🐶'],
      ['der Fisch', '', '물고기', '🐟'],
      ['der Vogel', '', '새', '🐦'],
      ['der Bär', '', '곰', '🐻'],
      ['das Kaninchen', '', '토끼', '🐰'],
      ['der Apfel', '', '사과', '🍎'],
      ['die Banane', '', '바나나', '🍌'],
      ['das Wasser', '', '물', '💧'],
      ['die Milch', '', '우유', '🥛'],
      ['das Ei', '', '달걀', '🥚'],
      ['der Reis', '', '밥', '🍚'],
      ['rot', '', '빨간색', '🟥'],
      ['blau', '', '파란색', '🟦'],
      ['gelb', '', '노란색', '🟨'],
      ['grün', '', '초록색', '🟩'],
      ['schwarz', '', '검은색', '⬛'],
      ['weiß', '', '흰색', '⬜'],
      ['der Himmel', '', '하늘', '🌤️'],
      ['der Mond', '', '달', '🌙'],
      ['der Stern', '', '별', '⭐'],
      ['der Regen', '', '비', '🌧️'],
      ['der Schnee', '', '눈', '❄️'],
      ['die Blume', '', '꽃', '🌸'],
      ['der Berg', '', '산', '⛰️'],
      ['das Meer', '', '바다', '🌊'],
      ['das Buch', '', '책', '📚'],
      ['der Bleistift', '', '연필', '✏️'],
      ['die Tasche', '', '가방', '🎒'],
      ['das Auto', '', '자동차', '🚗']
    ],
    /* 1 */
    [
      ['der Elefant', '', '코끼리', '🐘'],
      ['das Pferd', '', '말', '🐴'],
      ['das Schaf', '', '양', '🐑'],
      ['die Maus', '', '쥐', '🐭'],
      ['die Schlange', '', '뱀', '🐍'],
      ['die Schildkröte', '', '거북이', '🐢'],
      ['der Delfin', '', '돌고래', '🐬'],
      ['die Giraffe', '', '기린', '🦒'],
      ['die Ameise', '', '개미', '🐜'],
      ['der Schmetterling', '', '나비', '🦋'],
      ['die Mutter', '', '엄마', '👩'],
      ['der Vater', '', '아빠', '👨'],
      ['der Bruder', '', '형·오빠', '🧑'],
      ['die Schwester', '', '누나·언니', '👩‍🦰'],
      ['die Schule', '', '학교', '🏫'],
      ['der Lehrer', '', '선생님', '🧑‍🏫'],
      ['der Freund', '', '친구', '🫂'],
      ['der Zug', '', '기차', '🚆'],
      ['der Bahnhof', '', '역', '🚉'],
      ['der Kopf', '', '머리', '👤'],
      ['die Hand', '', '손', '✋'],
      ['der Fuß', '', '발', '🦶'],
      ['das Auge', '', '눈 (目)', '👁️'],
      ['das Ohr', '', '귀', '👂'],
      ['der Mund', '', '입', '👄'],
      ['eins', '', '하나 (1)', '1️⃣'],
      ['zwei', '', '둘 (2)', '2️⃣'],
      ['drei', '', '셋 (3)', '3️⃣'],
      ['vier', '', '넷 (4)', '4️⃣'],
      ['fünf', '', '다섯 (5)', '5️⃣']
    ],
    /* 2 */
    [
      ['essen', '', '먹다', '🍽️'],
      ['trinken', '', '마시다', '🥤'],
      ['laufen', '', '달리다', '🏃'],
      ['gehen', '', '걷다', '🚶'],
      ['schwimmen', '', '수영하다', '🏊'],
      ['lesen', '', '읽다', '📖'],
      ['schreiben', '', '쓰다', '✍️'],
      ['hören', '', '듣다', '🎧'],
      ['sprechen', '', '말하다', '🗣️'],
      ['sehen', '', '보다', '👀'],
      ['spielen', '', '놀다', '🧸'],
      ['schlafen', '', '자다', '😴'],
      ['aufstehen', '', '일어나다', '🌅'],
      ['teuer', '', '비싸다', '💰'],
      ['billig', '', '싸다', '🪙'],
      ['groß', '', '크다', '🐘'],
      ['klein', '', '작다', '🔹'],
      ['heiß', '', '덥다', '🔥'],
      ['kalt', '', '춥다', '🧊'],
      ['lecker', '', '맛있다', '😋'],
      ['fröhlich', '', '즐겁다', '😄'],
      ['schwierig', '', '어렵다', '🧩'],
      ['einfach', '', '쉽다', '🙂'],
      ['das Telefon', '', '전화', '📱'],
      ['die Uhr', '', '시계', '⌚'],
      ['der Regenschirm', '', '우산', '☂️'],
      ['der Schuh', '', '신발', '👟'],
      ['der Hut', '', '모자', '🧢'],
      ['das Fenster', '', '창문', '🪟'],
      ['der Stuhl', '', '의자', '🪑'],
      ['der Tisch', '', '책상', '🗄️'],
      ['das Gemüse', '', '채소', '🥬'],
      ['das Obst', '', '과일', '🍇']
    ],
    /* 3 */
    [
      ['die Umwelt', '', '환경', '🌱'],
      ['die Freiheit', '', '자유', '🕊️'],
      ['der Mut', '', '용기', '🛡️'],
      ['die Gesundheit', '', '건강', '💪'],
      ['die Sorge', '', '걱정', '😟'],
      ['die Freude', '', '기쁨', '🎉'],
      ['die Trauer', '', '슬픔', '😢'],
      ['die Erfahrung', '', '경험', '🧭'],
      ['der Plan', '', '계획', '📆'],
      ['die Hausaufgabe', '', '숙제', '📝'],
      ['die Prüfung', '', '시험', '📄'],
      ['der Strom', '', '전기', '⚡'],
      ['die Erde', '', '지구', '🌍'],
      ['das Weltall', '', '우주', '🌌'],
      ['die Wissenschaft', '', '과학', '🧪'],
      ['die Mathematik', '', '수학', '🔢'],
      ['die Geschichte', '', '역사', '🏺'],
      ['die Musik', '', '음악', '🎵'],
      ['die Kunst', '', '미술', '🎨'],
      ['der Sport', '', '체육', '🏅'],
      ['die Welt', '', '세계', '🗺️'],
      ['der Partner', '', '동료', '🤝'],
      ['das Problem', '', '문제', '❓'],
      ['die Antwort', '', '대답', '✅'],
      ['der Grund', '', '이유', '💭'],
      ['die Hoffnung', '', '희망', '🌈'],
      ['die Veränderung', '', '변화', '🔄'],
      ['die Sicherheit', '', '안전', '🦺'],
      ['die Gefahr', '', '위험', '⚠️'],
      ['die Anstrengung', '', '노력', '🔥'],
      ['die Fantasie', '', '상상', '✨'],
      ['die Regel', '', '법칙', '📏']
    ]
  ];

  /* ---------------- 한국어: 반대말·비슷한말·맞춤법·속담·관용어 ----------------
     { t: 유형, q: 문제 낱말/문장, a: 정답, w: 오답(없으면 같은 유형에서 뽑음), h: 힌트, x: 해설 } */
  var KO = [
    /* 0 : 5~7세 */
    [
      { t: 'opp', q: '크다', a: '작다' },
      { t: 'opp', q: '길다', a: '짧다' },
      { t: 'opp', q: '높다', a: '낮다' },
      { t: 'opp', q: '많다', a: '적다' },
      { t: 'opp', q: '덥다', a: '춥다' },
      { t: 'opp', q: '밝다', a: '어둡다' },
      { t: 'opp', q: '앞', a: '뒤' },
      { t: 'opp', q: '위', a: '아래' },
      { t: 'opp', q: '안', a: '밖' },
      { t: 'opp', q: '낮', a: '밤' },
      { t: 'opp', q: '무겁다', a: '가볍다' },
      { t: 'opp', q: '열다', a: '닫다' },
      { t: 'sim', q: '기쁘다', a: '즐겁다' },
      { t: 'sim', q: '슬프다', a: '속상하다' },
      { t: 'sim', q: '예쁘다', a: '아름답다' },
      { t: 'sim', q: '재미있다', a: '신나다' },
      { t: 'sim', q: '무섭다', a: '두렵다' },
      { t: 'sim', q: '힘들다', a: '어렵다' },
      { t: 'spell', h: '날짜를 셀 때 쓰는 말', a: '며칠', w: ['몇일', '몇칠', '며치'] },
      { t: 'spell', h: '그릇을 씻어 정리하는 일', a: '설거지', w: ['설겆이', '설겆지', '설걷이'] },
      { t: 'spell', h: '쓰러져도 다시 일어서는 장난감', a: '오뚝이', w: ['오뚜기', '오똑이', '오뚝히'] },
      { t: 'spell', h: '뜻밖의 일이 생겼을 때', a: '웬일', w: ['왠일', '웬닐', '왠닐'] },
      { t: 'spell', h: '서로 함께', a: '같이', w: ['같히', '가티', '가치'] },
      { t: 'idiom', q: '하늘을 나는 새', a: '날개가 있다', w: ['뿔이 있다', '수염이 있다', '지느러미가 있다'], x: '새는 날개로 하늘을 날아요' },
      { t: 'idiom', q: '물고기', a: '지느러미로 헤엄쳐요', w: ['날개로 날아요', '발로 걸어요', '손으로 잡아요'], x: '물고기는 지느러미로 헤엄쳐요' },
      { t: 'proverb', q: '낮말은 새가 듣고', a: '밤말은 쥐가 듣는다', w: ['밤말은 개가 듣는다', '낮말은 구름이 듣는다', '밤말은 별이 듣는다'] },
      { t: 'proverb', q: '티끌 모아', a: '태산', w: ['바다', '구름', '동산'] },
      { t: 'proverb', q: '우물 안 개구리', a: '넓은 세상을 모른다', w: ['헤엄을 잘 친다', '목소리가 크다', '다리가 길다'] }
    ],
    /* 1 : 8~9세 */
    [
      { t: 'opp', q: '넓다', a: '좁다' },
      { t: 'opp', q: '쉽다', a: '어렵다' },
      { t: 'opp', q: '조용하다', a: '시끄럽다' },
      { t: 'opp', q: '깨끗하다', a: '더럽다' },
      { t: 'opp', q: '이기다', a: '지다' },
      { t: 'opp', q: '받다', a: '주다' },
      { t: 'opp', q: '즐겁다', a: '슬프다' },
      { t: 'opp', q: '시작', a: '끝' },
      { t: 'opp', q: '처음', a: '마지막' },
      { t: 'opp', q: '가득', a: '텅 빈' },
      { t: 'sim', q: '정직하다', a: '올바르다' },
      { t: 'sim', q: '부지런하다', a: '열심이다' },
      { t: 'sim', q: '씩씩하다', a: '용감하다' },
      { t: 'sim', q: '조그맣다', a: '작다' },
      { t: 'sim', q: '아주', a: '몹시' },
      { t: 'sim', q: '갑자기', a: '별안간' },
      { t: 'sim', q: '이야기하다', a: '말하다' },
      { t: 'sim', q: '바라보다', a: '쳐다보다' },
      { t: 'spell', h: '머리를 베는 물건', a: '베개', w: ['벼개', '베게', '배게'] },
      { t: 'spell', h: '끊임없이 생각하는 모양', a: '곰곰이', w: ['곰곰히', '곰꼼이', '곰곰의'] },
      { t: 'spell', h: '틀림이 없이', a: '틀림없이', w: ['틀림없히', '틀리없이', '틀림업시'] },
      { t: 'spell', h: '오래 만난 사이', a: '오랜만', w: ['오랫만', '오랜망', '오랫망'] },
      { t: 'spell', h: '일찍부터', a: '일찍이', w: ['일찌기', '일찍히', '일찍기'] },
      { t: 'spell', h: '김치를 넣고 끓인 찌개', a: '김치찌개', w: ['김치찌게', '김치찌계', '김치찌걔'] },
      { t: 'proverb', q: '가는 말이 고와야', a: '오는 말이 곱다', w: ['오는 말이 밉다', '가는 말이 빠르다', '오는 길이 멀다'] },
      { t: 'proverb', q: '소 잃고', a: '외양간 고친다', w: ['마당을 쓴다', '밥을 짓는다', '책을 읽는다'] },
      { t: 'proverb', q: '백지장도', a: '맞들면 낫다', w: ['혼자 들면 무겁다', '바람에 날린다', '두 장이 좋다'] },
      { t: 'idiom', q: '발이 넓다', a: '아는 사람이 많다', w: ['발이 크다', '걸음이 빠르다', '자주 넘어진다'] },
      { t: 'idiom', q: '손이 크다', a: '씀씀이가 넉넉하다', w: ['손이 길다', '일을 많이 한다', '물건을 자주 떨어뜨린다'] },
      { t: 'idiom', q: '눈이 높다', a: '기준이 까다롭다', w: ['키가 크다', '시력이 좋다', '잠을 적게 잔다'] }
    ],
    /* 2 : 10~11세 */
    [
      { t: 'opp', q: '사다', a: '팔다' },
      { t: 'opp', q: '빌리다', a: '갚다' },
      { t: 'opp', q: '늘다', a: '줄다' },
      { t: 'opp', q: '모이다', a: '흩어지다' },
      { t: 'opp', q: '밀다', a: '당기다' },
      { t: 'opp', q: '시작하다', a: '마치다' },
      { t: 'opp', q: '정답', a: '오답' },
      { t: 'opp', q: '앞서다', a: '뒤처지다' },
      { t: 'sim', q: '간직하다', a: '보관하다' },
      { t: 'sim', q: '헤아리다', a: '세다' },
      { t: 'sim', q: '고르다', a: '선택하다' },
      { t: 'sim', q: '가르치다', a: '알려 주다' },
      { t: 'sim', q: '생각하다', a: '고민하다' },
      { t: 'sim', q: '지키다', a: '보호하다' },
      { t: 'sim', q: '다투다', a: '싸우다' },
      { t: 'sim', q: '도와주다', a: '돕다' },
      { t: 'spell', h: '일이 반드시 그렇게 될 때', a: '반드시', w: ['반듯이', '번드시', '반드시히'] },
      { t: 'spell', h: '어떤 일이 있고 난 뒤', a: '그다음', w: ['그담에', '그다음에', '그담'] },
      { t: 'spell', h: '수를 세는 일', a: '셈', w: ['셈이', '세음', '샘'] },
      { t: 'spell', h: '좋은 일을 오래 기억하는 마음', a: '고마움', w: ['고마움씨', '고맘', '고마움질'] },
      { t: 'spell', h: '아무리 생각해도', a: '도무지', w: ['도무지로', '도무지가', '도무즤'] },
      { t: 'spell', h: '얼마 되지 않는 시간', a: '잠깐', w: ['잠간', '잠깐만', '잠깡'] },
      { t: 'proverb', q: '원숭이도', a: '나무에서 떨어진다', w: ['바나나를 좋아한다', '산에서 산다', '꼬리가 길다'] },
      { t: 'proverb', q: '빈 수레가', a: '요란하다', w: ['빠르다', '무겁다', '조용하다'] },
      { t: 'proverb', q: '고생 끝에', a: '낙이 온다', w: ['잠이 온다', '비가 온다', '손님이 온다'] },
      { t: 'proverb', q: '천 리 길도', a: '한 걸음부터', w: ['빨리 가면 된다', '지도가 필요하다', '말을 타고 간다'] },
      { t: 'idiom', q: '발등에 불이 떨어졌다', a: '일이 매우 급하다', w: ['발이 뜨겁다', '춤을 잘 춘다', '불을 끄러 간다'] },
      { t: 'idiom', q: '식은 죽 먹기', a: '아주 쉽다', w: ['아주 맛있다', '천천히 먹는다', '배가 부르다'] },
      { t: 'idiom', q: '바가지를 긁다', a: '잔소리를 하다', w: ['그릇을 씻다', '노래를 부른다', '돈을 모은다'] },
      { t: 'idiom', q: '귀가 얇다', a: '남의 말을 쉽게 믿는다', w: ['귀가 작다', '소리를 잘 듣는다', '말을 잘한다'] }
    ],
    /* 3 : 12~13세 */
    [
      { t: 'opp', q: '포함하다', a: '제외하다' },
      { t: 'opp', q: '긍정적', a: '부정적' },
      { t: 'opp', q: '성공', a: '실패' },
      { t: 'opp', q: '단순하다', a: '복잡하다' },
      { t: 'opp', q: '자발적', a: '강제적' },
      { t: 'opp', q: '과거', a: '미래' },
      { t: 'sim', q: '확실하다', a: '분명하다' },
      { t: 'sim', q: '추측하다', a: '짐작하다' },
      { t: 'sim', q: '관찰하다', a: '살펴보다' },
      { t: 'sim', q: '노력하다', a: '애쓰다' },
      { t: 'sim', q: '감사하다', a: '고맙다' },
      { t: 'sim', q: '준비하다', a: '마련하다' },
      { t: 'sim', q: '소중하다', a: '귀하다' },
      { t: 'sim', q: '이해하다', a: '알아듣다' },
      { t: 'spell', h: '되는 대로', a: '웬만하면', w: ['왠만하면', '웬만하문', '왠만하문'] },
      { t: 'spell', h: '시간이 아주 짧게', a: '금세', w: ['금새', '금쇠', '금쌔'] },
      { t: 'spell', h: '어떻게 해야 할지 몰라 답답할 때', a: '어떡해', w: ['어떻해', '어떠케', '어떻게'] },
      { t: 'spell', h: '여유 있게', a: '느긋이', w: ['느긋히', '느그시', '늘긋이'] },
      { t: 'spell', h: '하나하나 다', a: '일일이', w: ['일일히', '일리리', '일일비'] },
      { t: 'spell', h: '깨끗한 모양', a: '깨끗이', w: ['깨끗히', '깨끄시', '깨끗의'] },
      { t: 'proverb', q: '돌다리도', a: '두들겨 보고 건너라', w: ['빨리 건너라', '한 번만 건너라', '뛰어서 건너라'] },
      { t: 'proverb', q: '호랑이도', a: '제 말 하면 온다', w: ['산으로 간다', '무섭게 운다', '꼬리가 길다'] },
      { t: 'proverb', q: '세 살 버릇', a: '여든까지 간다', w: ['금방 사라진다', '자꾸 생긴다', '어른이 되면 고친다'] },
      { t: 'proverb', q: '등잔 밑이', a: '어둡다', w: ['밝다', '따뜻하다', '넓다'] },
      { t: 'proverb', q: '말 한마디에', a: '천 냥 빚을 갚는다', w: ['백 냥을 번다', '집을 산다', '노래를 부른다'] },
      { t: 'idiom', q: '손을 놓다', a: '하던 일을 그만두다', w: ['손을 씻는다', '악수를 한다', '물건을 집는다'] },
      { t: 'idiom', q: '발을 빼다', a: '관계를 끊다', w: ['달리기를 한다', '신발을 벗는다', '길을 잃는다'] },
      { t: 'idiom', q: '눈에 밟히다', a: '자꾸 생각나다', w: ['눈이 아프다', '잘 보이지 않는다', '발을 밟는다'] },
      { t: 'idiom', q: '입이 무겁다', a: '비밀을 잘 지킨다', w: ['말을 많이 한다', '입이 아프다', '먹는 것이 많다'] },
      { t: 'idiom', q: '간이 크다', a: '겁이 없다', w: ['몸이 건강하다', '간을 좋아한다', '배가 부르다'] }
    ]
  ];

  var WORD_BANK = { ja: JA, zh: ZH, de: DE };

  /* ---------------- 도우미 ---------------- */
  function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function clampBand(b) { return Math.max(0, Math.min(3, Number(b) || 0)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function langMeta(code) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === code) return LANGS[i];
    return LANGS[0];
  }

  /* 영어는 앱에 이미 있는 단어 은행(Words)을 그대로 쓴다 */
  function englishWords(band) {
    var out = [];
    try {
      if (!window.Words || !window.Words.band) return out;
      window.Words.band(clampBand(band)).forEach(function (w) {
        out.push({
          text: w.en,
          reading: '',
          ko: w.ko,
          emoji: w.emoji || ''
        });
      });
    } catch (e) { /* 영어 은행이 없으면 빈 목록 */ }
    return out;
  }

  /** 단어 목록 — [{text, reading, ko, emoji}] */
  function words(code, band) {
    band = clampBand(band);
    if (code === 'en') return englishWords(band);
    var bank = WORD_BANK[code];
    if (!bank) return [];
    var rows = bank[band] || [];
    return rows.map(function (r) {
      return { text: r[0], reading: r[1] || '', ko: r[2], emoji: r[3] || '' };
    });
  }

  function koItems(band) {
    return (KO[clampBand(band)] || []).map(function (it, i) {
      return {
        t: it.t, q: it.q, a: it.a, w: (it.w || []).slice(),
        h: it.h || '', x: it.x || '', idx: i
      };
    });
  }

  function bankCount(code) {
    if (code === 'ko') {
      var n = 0;
      for (var b = 0; b < 4; b++) n += KO[b].length;
      return n;
    }
    if (code === 'en') {
      var en = 0;
      for (var e = 0; e < 4; e++) en += englishWords(e).length;
      return en;
    }
    var bank = WORD_BANK[code];
    if (!bank) return 0;
    return bank.reduce(function (a, rows) { return a + rows.length; }, 0);
  }

  /* ---------------- 보기 만들기 ---------------- */
  function buildChoices(correct, wrongs) {
    var seen = {};
    seen[correct] = true;
    var out = [{ text: correct, correct: true }];
    wrongs.forEach(function (t) {
      if (out.length >= 4) return;
      if (!t || seen[t]) return;
      seen[t] = true;
      out.push({ text: t, correct: false });
    });
    if (out.length < 4) {
      // 오답이 모자라면 숫자·기호로 채우지 않고 안전한 다른 낱말을 찾는다
      var extra = shuffle(['하늘', '바다', '나무', '구름', '별빛', '노래']);
      extra.forEach(function (t) {
        if (out.length >= 4 || seen[t]) return;
        seen[t] = true;
        out.push({ text: t, correct: false });
      });
    }
    return shuffle(out);
  }

  /* ---------------- 문제: 일본어·중국어·독일어 ---------------- */
  function wordQuestion(code, band, w) {
    var meta = langMeta(code);
    var list = words(code, band);
    var othersKo = shuffle(list.filter(function (x) { return x.ko !== w.ko; })).slice(0, 3).map(function (x) { return x.ko; });
    var othersText = shuffle(list.filter(function (x) { return x.text !== w.text; })).slice(0, 3).map(function (x) { return x.text; });
    var types = ['f2ko'];
    if (w.emoji) types.push('pic2ko', 'ko2f');
    else types.push('ko2f');
    if (band >= 1 && w.reading) types.push('read2f');
    var type = pick(types);

    if (type === 'ko2f') {
      return {
        kind: code, lang: code, band: band, type: type,
        promptHTML: (w.emoji ? '<span class="q-emoji">' + w.emoji + '</span>' : '') + esc(w.ko) +
          '<span class="q-small">이것은 ' + meta.name + '로 무엇일까요?</span>',
        speakText: null,
        answerSpeak: w.text, answerLang: meta.speech,
        choices: buildChoices(w.text, othersText),
        answerText: w.text,
        explain: w.ko + ' = ' + w.text + (w.reading ? ' (' + w.reading + ')' : '')
      };
    }

    if (type === 'pic2ko') {
      return {
        kind: code, lang: code, band: band, type: type,
        promptHTML: '<span class="q-emoji">' + w.emoji + '</span>' +
          '<span class="q-en">' + esc(w.text) + '</span>' +
          (w.reading ? '<span class="q-read">' + esc(w.reading) + '</span>' : '') +
          '<span class="q-small">' + meta.name + ' 낱말의 뜻은?</span>',
        speakText: w.text, speakLang: meta.speech,
        choices: buildChoices(w.ko, othersKo),
        answerText: w.ko,
        explain: w.text + ' = ' + w.ko
      };
    }

    if (type === 'read2f') {
      return {
        kind: code, lang: code, band: band, type: type,
        promptHTML: '<span class="q-en">' + esc(w.reading) + '</span>' +
          '<span class="q-small">이렇게 읽는 ' + meta.name + ' 낱말은?</span>',
        speakText: null,
        speakLang: meta.speech,
        answerSpeak: w.text, answerLang: meta.speech,
        choices: buildChoices(w.text, othersText),
        answerText: w.text,
        explain: w.reading + ' → ' + w.text + ' (' + w.ko + ')'
      };
    }

    return {
      kind: code, lang: code, band: band, type: 'f2ko',
      promptHTML: '<span class="q-en">' + esc(w.text) + '</span>' +
        (w.reading ? '<span class="q-read">' + esc(w.reading) + '</span>' : '') +
        '<span class="q-small">' + meta.name + ' 낱말의 뜻은?</span>',
      speakText: w.text, speakLang: meta.speech,
      answerSpeak: w.text, answerLang: meta.speech,
      choices: buildChoices(w.ko, othersKo),
      answerText: w.ko,
      explain: w.text + ' = ' + w.ko
    };
  }

  /* ---------------- 문제: 한국어 ---------------- */
  var KO_LABEL = {
    opp: '반대말은 무엇일까요?',
    sim: '비슷한 말은 무엇일까요?',
    spell: '바르게 쓴 낱말은?',
    proverb: '뒤에 이어지는 말은?',
    idiom: '이 말의 뜻은?'
  };

  function koQuestion(band, item) {
    band = clampBand(band);
    var pool = KO[band] || [];
    var wrongs = (item.w && item.w.length >= 3) ? item.w.slice(0, 3) : [];
    if (wrongs.length < 3) {
      var sameType = shuffle(pool.filter(function (x) { return x.t === item.t && x.a !== item.a; }));
      sameType.forEach(function (x) {
        if (wrongs.length >= 3) return;
        if (wrongs.indexOf(x.a) < 0 && x.a !== item.a) wrongs.push(x.a);
      });
    }

    var q;
    if (item.t === 'spell') {
      q = {
        type: 'spell',
        promptHTML: '<span class="q-small" style="margin-top:0">' + esc(item.h || '바르게 쓴 낱말을 골라요') + '</span>' +
          '<span class="q-ko">' + '바른 표기는?' + '</span>',
        speakText: null
      };
    } else {
      var label = KO_LABEL[item.t] || KO_LABEL.opp;
      q = {
        type: item.t,
        promptHTML: '<span class="q-ko">' + esc(item.t === 'proverb' ? '“' + item.q + '”' : item.q) + '</span>' +
          '<span class="q-small">' + label + '</span>',
        speakText: item.t === 'proverb' ? item.q : item.q
      };
    }

    return {
      kind: 'ko', lang: 'ko', band: band, type: q.type,
      promptHTML: q.promptHTML,
      speakText: q.speakText,
      speakLang: 'ko-KR',
      answerSpeak: item.a,
      answerLang: 'ko-KR',
      choices: buildChoices(item.a, wrongs),
      answerText: item.a,
      explain: item.x || (item.q + ' → ' + item.a)
    };
  }

  /* ---------------- 통합 퀴즈 문제 (+1회 퀴즈용) ---------------- */
  function quiz(code, band, skip) {
    band = clampBand(band);
    skip = skip || {};
    if (code === 'ko') {
      var list = KO[band] || [];
      for (var t = 0; t < 40; t++) {
        var item = pick(list);
        var qk = koQuestion(band, item);
        if (!skip[keyOf(qk)]) return qk;
      }
      return koQuestion(band, pick(list));
    }
    var list2 = words(code, band);
    if (!list2.length) return null;
    for (var i = 0; i < 40; i++) {
      var w = pick(list2);
      var q = wordQuestion(code, band, w);
      if (!skip[keyOf(q)]) return q;
    }
    return wordQuestion(code, band, pick(list2));
  }

  /** 문제 하나의 고유 키 (중복 방지용) */
  function keyOf(q) {
    if (!q) return '';
    return [q.kind, q.type, q.answerText, (q.promptHTML || '').replace(/<[^>]*>/g, '')].join('|');
  }

  /* ---------------- 짝 맞추기용 짝 ---------------- */
  /**
   * [{ a: {text, reading, emoji, sub}, b: {text, reading}, speak, lang, note }]
   *  · 영어·일본어·중국어·독일어: 그림(+뜻) 카드 ↔ 낱말 카드
   *  · 한국어: 낱말 카드 ↔ 반대말 카드
   */
  function pairs(code, band, n) {
    band = clampBand(band);
    n = n || 6;
    if (code === 'ko') {
      var opp = (KO[band] || []).filter(function (x) { return x.t === 'opp'; });
      var pool = opp.length >= n ? opp : opp.concat((KO[band] || []).filter(function (x) { return x.t === 'sim'; }));
      return shuffle(pool).slice(0, n).map(function (x) {
        return {
          a: { text: x.q, reading: '', emoji: '', sub: '', speak: x.q },
          b: { text: x.a, reading: '', emoji: '', sub: '', speak: x.a },
          speak: x.q, lang: 'ko-KR', note: '반대말 짝'
        };
      });
    }
    var all = words(code, band);
    var withPic = all.filter(function (w) { return !!w.emoji; });
    var list = shuffle(withPic.length >= n ? withPic : all).slice(0, n);
    if (list.length < n) {
      // 부족하면 다른 나이대에서 보충
      for (var b = 0; b < 4 && list.length < n; b++) {
        if (b === band) continue;
        var extra = shuffle(words(code, b).filter(function (w) { return !!w.emoji; }));
        for (var i = 0; i < extra.length && list.length < n; i++) {
          var dup = list.some(function (w) { return w.text === extra[i].text; });
          if (!dup) list.push(extra[i]);
        }
      }
    }
    var meta = langMeta(code);
    return list.map(function (w) {
      return {
        a: { text: '', reading: '', emoji: w.emoji || '🔤', sub: w.ko, speak: w.text },
        b: { text: w.text, reading: w.reading, emoji: '', sub: '', speak: w.text },
        speak: w.text, lang: meta.speech, note: meta.name + ' 낱말'
      };
    });
  }

  /* ---------------- 퀴즈 레인용 문제 (떨어지는 것 + 보기 4개) ---------------- */
  var RAIN_SUB = {
    en: '이 단어의 뜻은?',
    ja: '일본어 낱말의 뜻은?',
    zh: '중국어 낱말의 뜻은?',
    de: '독일어 낱말의 뜻은?',
    ko: '알맞은 낱말은?'
  };

  function rainQuestion(code, band, skip) {
    band = clampBand(band);
    skip = skip || {};
    if (code === 'ko') {
      var items = KO[band] || [];
      for (var t = 0; t < 40; t++) {
        var it = pick(items);
        var q0 = koQuestion(band, it);
        if (skip[keyOf(q0)]) continue;
        return {
          code: code, band: band, type: it.t,
          text: it.t === 'spell' ? (it.h || '바른 표기는?') : (it.t === 'proverb' ? '“' + it.q + '”' : it.q),
          reading: '',
          sub: KO_SUB[it.t] || '알맞은 낱말은?',
          speakText: it.t === 'spell' ? null : it.q,
          speakLang: 'ko-KR',
          answerText: q0.answerText, choices: q0.choices
        };
      }
      return null;
    }
    var list = words(code, band);
    if (!list.length) return null;
    var w = pick(list);
    for (var g = 0; g < 30 && skip[code + '|f2ko|' + w.ko + '|' + w.text]; g++) w = pick(list);
    var others = shuffle(list.filter(function (x) { return x.ko !== w.ko; })).slice(0, 3).map(function (x) { return x.ko; });
    return {
      code: code, band: band, type: 'f2ko',
      text: w.text,
      reading: w.reading || '',
      sub: RAIN_SUB[code] || '뜻은?',
      speakText: w.text, speakLang: langMeta(code).speech,
      answerText: w.ko,
      choices: buildChoices(w.ko, others)
    };
  }

  var KO_SUB = {
    opp: '반대말은?', sim: '비슷한 말은?', spell: '바른 표기는?',
    proverb: '뒤에 이어지는 말은?', idiom: '이 말의 뜻은?'
  };

  function stripTags(html) {
    return String(html || '').replace(/<[^>]*>/g, '').replace(/^\s+|\s+$/g, '');
  }

  window.CoaLang = {
    LANGS: LANGS,
    MATH: MATH,
    CATS: LANGS.concat([MATH]),
    langMeta: langMeta,
    words: words,
    koItems: koItems,
    count: bankCount,
    quiz: quiz,
    keyOf: keyOf,
    pairs: pairs,
    rainQuestion: rainQuestion,
    buildChoices: buildChoices,
    shuffle: shuffle,
    /** 나이대별 은행 현황 (리포트·검사용) */
    bank: function (code, band) {
      if (code === 'ko') {
        var it = koItems(band);
        var byType = {};
        it.forEach(function (x) { byType[x.t] = (byType[x.t] || 0) + 1; });
        return { lang: code, words: it.length, byType: byType, total: it.length };
      }
      var list = words(code, band);
      return { lang: code, words: list.length, total: list.length };
    }
  };
})();
