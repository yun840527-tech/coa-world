/* 🐶 코아 블럭 — 영어 문제 은행
 * 나이 4단계(5~7 / 8~9 / 10~11 / 12~13세)별 150~180문제.
 * meta.js의 영어 출제기가 이 데이터로 문제를 만들고, localStorage 큐로 중복을 막는다.
 *  - words    : [영어, 한국어]
 *  - plural   : [단수, 복수]
 *  - opposite : [단어, 반대말]
 *  - blank    : {s: 빈칸 문장, a: 정답, w: 오답 3개}
 *  - prep     : {s: 전치사 빈칸 문장, a: 정답, w: 오답 3개}
 *  - sentence : [한국어, 영어]  (생활 문장)
 *  - tense    : [동사원형, 시제형]
 */
window.CoaEnBank = {
  version: 3,

  words: {
    1: [
      ["apple", "사과"], ["banana", "바나나"], ["orange", "오렌지"], ["milk", "우유"],
      ["water", "물"], ["bread", "빵"], ["cake", "케이크"], ["egg", "달걀"],
      ["cat", "고양이"], ["dog", "개"], ["bird", "새"], ["fish", "물고기"],
      ["bear", "곰"], ["rabbit", "토끼"], ["pig", "돼지"], ["cow", "소"],
      ["red", "빨강"], ["blue", "파랑"], ["yellow", "노랑"], ["green", "초록"],
      ["white", "하양"], ["black", "검정"],
      ["sun", "해"], ["moon", "달"], ["star", "별"], ["sky", "하늘"],
      ["tree", "나무"], ["flower", "꽃"],
      ["car", "자동차"], ["ball", "공"], ["hat", "모자"], ["book", "책"],
      ["house", "집"], ["bed", "침대"],
      ["mom", "엄마"], ["dad", "아빠"], ["baby", "아기"], ["friend", "친구"],
      ["one", "하나"], ["two", "둘"], ["three", "셋"], ["four", "넷"], ["five", "다섯"],
      ["big", "큰"], ["small", "작은"], ["hot", "더운"], ["cold", "추운"],
      ["happy", "행복한"], ["sad", "슬픈"],
      /* 2026-11-30 1주차 테마: 겨울 옷·날씨, 집 안 가구·소품, 쉬운 동작 동사 */
      ["coat", "코트"], ["scarf", "목도리"], ["gloves", "장갑"], ["boots", "장화"],
      ["sweater", "스웨터"], ["socks", "양말"], ["snowman", "눈사람"], ["ice", "얼음"],
      ["sofa", "소파"], ["door", "문"], ["window", "창문"], ["lamp", "램프"],
      ["mirror", "거울"], ["spoon", "숟가락"], ["pillow", "베개"], ["blanket", "담요"],
      ["sit", "앉다"], ["stand", "서다"],
      /* 2026-12-07 2주차 테마: 음식·과일·맛, 신체 부위·건강 기초, 스포츠·놀이 */
      ["grape", "포도"], ["watermelon", "수박"], ["strawberry", "딸기"], ["cheese", "치즈"],
      ["soup", "수프"], ["noodles", "국수"], ["pizza", "피자"], ["candy", "사탕"],
      ["juice", "주스"], ["cookie", "쿠키"],
      ["eye", "눈"], ["nose", "코"], ["mouth", "입"], ["hand", "손"],
      ["tooth", "이"], ["face", "얼굴"],
      ["soccer", "축구"], ["doll", "인형"]
    ],
    2: [
      ["school", "학교"], ["teacher", "선생님"], ["student", "학생"], ["pencil", "연필"],
      ["eraser", "지우개"], ["notebook", "공책"], ["desk", "책상"], ["chair", "의자"],
      ["bag", "가방"], ["classroom", "교실"], ["library", "도서관"], ["playground", "운동장"],
      ["mother", "어머니"], ["father", "아버지"], ["sister", "언니·누나"], ["brother", "형·오빠"],
      ["grandmother", "할머니"], ["grandfather", "할아버지"], ["family", "가족"],
      ["morning", "아침"], ["night", "밤"], ["today", "오늘"], ["yesterday", "어제"],
      ["tomorrow", "내일"], ["week", "주"], ["month", "달"], ["year", "해"],
      ["spring", "봄"], ["summer", "여름"], ["fall", "가을"], ["winter", "겨울"],
      ["weather", "날씨"], ["rain", "비"], ["snow", "눈"], ["wind", "바람"], ["cloud", "구름"],
      ["run", "달리다"], ["walk", "걷다"], ["jump", "뛰다"], ["swim", "수영하다"],
      ["eat", "먹다"], ["drink", "마시다"], ["sleep", "자다"], ["play", "놀다"],
      ["sing", "노래하다"], ["dance", "춤추다"],
      ["tall", "키가 큰"], ["short", "짧은"], ["long", "긴"], ["fast", "빠른"],
      ["slow", "느린"], ["strong", "힘센"], ["cute", "귀여운"], ["funny", "재미있는"],
      /* 2026-11-30 1주차 테마: 학교 교실·용품, 시간·요일·계절 */
      ["ruler", "자"], ["crayon", "크레용"], ["scissors", "가위"], ["glue", "풀"],
      ["blackboard", "칠판"], ["whiteboard", "화이트보드"], ["chalk", "분필"], ["lunchbox", "도시락"],
      ["textbook", "교과서"], ["calendar", "달력"], ["minute", "분(시간)"], ["season", "계절"],
      ["Monday", "월요일"], ["Tuesday", "화요일"], ["Wednesday", "수요일"], ["Thursday", "목요일"],
      ["Friday", "금요일"], ["Saturday", "토요일"], ["Sunday", "일요일"],
      /* 2026-12-07 2주차 테마: 직업과 꿈, 감정과 성격, 취미·악기·운동 */
      ["doctor", "의사"], ["nurse", "간호사"], ["pilot", "조종사"], ["singer", "가수"],
      ["artist", "화가"], ["scientist", "과학자"], ["farmer", "농부"], ["police officer", "경찰관"],
      ["bored", "지루한"], ["scared", "무서운"], ["shy", "부끄러워하는"], ["hungry", "배고픈"],
      ["friendly", "다정한"],
      ["guitar", "기타"], ["violin", "바이올린"], ["drum", "드럼"], ["piano", "피아노"],
      ["camera", "카메라"]
    ],
    3: [
      ["borrow", "빌리다"], ["lend", "빌려주다"], ["arrive", "도착하다"], ["leave", "떠나다"],
      ["choose", "고르다"], ["explain", "설명하다"], ["remember", "기억하다"], ["forget", "잊다"],
      ["promise", "약속하다"], ["decide", "결정하다"], ["invite", "초대하다"], ["practice", "연습하다"],
      ["prepare", "준비하다"], ["believe", "믿다"], ["return", "돌아가다"], ["follow", "따라가다"],
      ["catch", "잡다"], ["throw", "던지다"], ["build", "짓다"], ["break", "부수다"],
      ["excited", "신이 난"], ["nervous", "긴장한"], ["proud", "자랑스러운"], ["worried", "걱정하는"],
      ["angry", "화난"], ["surprised", "놀란"], ["kind", "친절한"], ["brave", "용감한"],
      ["honest", "정직한"], ["patient", "참을성 있는"],
      ["mountain", "산"], ["river", "강"], ["ocean", "바다"], ["forest", "숲"],
      ["island", "섬"], ["field", "들판"], ["village", "마을"], ["city", "도시"],
      ["health", "건강"], ["exercise", "운동"], ["homework", "숙제"], ["subject", "과목"],
      ["science", "과학"], ["history", "역사"], ["music", "음악"], ["art", "미술"],
      ["question", "질문"], ["answer", "대답"], ["dictionary", "사전"], ["umbrella", "우산"],
      /* 2026-11-30 1주차 테마: 여행·교통, 길 묻기·부탁 표현 */
      ["station", "역"], ["subway", "지하철"], ["taxi", "택시"], ["airplane", "비행기"],
      ["map", "지도"], ["corner", "모퉁이"], ["crosswalk", "횡단보도"], ["traffic light", "신호등"],
      ["direction", "방향"], ["entrance", "입구"], ["exit", "출구"], ["platform", "승강장"],
      ["souvenir", "기념품"], ["distance", "거리"], ["schedule", "일정"], ["neighbor", "이웃"],
      ["guide", "안내자"], ["fare", "요금"],
      /* 2026-12-07 2주차 테마: 쇼핑·숫자·돈, 병원·증상, 우주·지구과학 */
      ["price", "가격"], ["discount", "할인"], ["receipt", "영수증"], ["wallet", "지갑"],
      ["coin", "동전"], ["customer", "손님"],
      ["hundred", "100(백)"], ["thousand", "1000(천)"], ["percent", "퍼센트"],
      ["fever", "열(체온)"], ["cough", "기침"], ["headache", "두통"], ["medicine", "약"],
      ["ambulance", "구급차"],
      ["planet", "행성"], ["earth", "지구"], ["rocket", "로켓"], ["astronaut", "우주비행사"]
    ],
    4: [
      ["improve", "향상시키다"], ["avoid", "피하다"], ["refuse", "거절하다"], ["suggest", "제안하다"],
      ["celebrate", "축하하다"], ["compare", "비교하다"], ["describe", "묘사하다"], ["discover", "발견하다"],
      ["imagine", "상상하다"], ["protect", "보호하다"], ["respect", "존중하다"], ["realize", "깨닫다"],
      ["achieve", "성취하다"], ["admit", "인정하다"], ["apologize", "사과하다"], ["concentrate", "집중하다"],
      ["encourage", "격려하다"], ["develop", "개발하다"], ["reduce", "줄이다"], ["increase", "늘리다"],
      ["ancient", "고대의"], ["curious", "호기심 많은"], ["generous", "관대한"], ["serious", "진지한"],
      ["confident", "자신감 있는"], ["convenient", "편리한"], ["dangerous", "위험한"], ["necessary", "필요한"],
      ["popular", "인기 있는"], ["similar", "비슷한"], ["difficult", "어려운"], ["comfortable", "편안한"],
      ["journey", "여행"], ["luggage", "짐"], ["passport", "여권"], ["ticket", "표"],
      ["airport", "공항"], ["hotel", "호텔"], ["museum", "박물관"], ["culture", "문화"],
      ["tradition", "전통"], ["environment", "환경"], ["pollution", "오염"], ["energy", "에너지"],
      ["technology", "기술"], ["internet", "인터넷"], ["society", "사회"], ["opinion", "의견"],
      ["experience", "경험"], ["opportunity", "기회"],
      /* 2026-11-30 1주차 테마: 구동사, 시사·과학/환경 어휘 */
      ["look after", "돌보다"], ["give up", "포기하다"], ["find out", "알아내다"], ["turn off", "끄다"],
      ["put off", "미루다"], ["come up with", "떠올리다"], ["run out of", "다 써 버리다"], ["climate", "기후"],
      ["recycle", "재활용하다"], ["habitat", "서식지"], ["endangered", "멸종 위기의"], ["carbon", "탄소"],
      ["solar", "태양의"], ["drought", "가뭄"], ["species", "종(생물)"], ["sustainable", "지속 가능한"],
      ["oxygen", "산소"], ["glacier", "빙하"], ["smartphone", "스마트폰"], ["website", "웹사이트"], ["password", "비밀번호"], ["email", "이메일"],
      ["upload", "업로드하다"], ["download", "다운로드하다"], ["notification", "알림"],
      ["hashtag", "해시태그"], ["privacy", "개인정보 보호"], ["subscribe", "구독하다"],
      ["trust", "신뢰"], ["greet", "인사하다"], ["introduce", "소개하다"], ["compliment", "칭찬하다"],
      ["manner", "예절"], ["neighbor", "이웃"], ["relationship", "관계"], ["interrupt", "말을 자르다"]
    ]
  },

  plural: {
    1: [
      ["cat", "cats"], ["dog", "dogs"], ["apple", "apples"], ["book", "books"],
      ["car", "cars"], ["bird", "birds"], ["ball", "balls"], ["hat", "hats"],
      ["tree", "trees"], ["star", "stars"], ["egg", "eggs"], ["flower", "flowers"],
      ["grape", "grapes"], ["cookie", "cookies"]
    ],
    2: [
      ["box", "boxes"], ["bus", "buses"], ["baby", "babies"], ["city", "cities"],
      ["story", "stories"], ["friend", "friends"], ["class", "classes"], ["dish", "dishes"],
      ["watch", "watches"], ["child", "children"], ["man", "men"], ["woman", "women"],
      ["mouse", "mice"], ["foot", "feet"],
      ["guitar", "guitars"], ["violin", "violins"]
    ],
    3: [
      ["tooth", "teeth"], ["fish", "fish"], ["sheep", "sheep"], ["leaf", "leaves"],
      ["knife", "knives"], ["wolf", "wolves"], ["family", "families"], ["country", "countries"],
      ["party", "parties"], ["hero", "heroes"], ["potato", "potatoes"], ["person", "people"],
      ["deer", "deer"], ["half", "halves"],
      ["coin", "coins"], ["planet", "planets"]
    ],
    4: [
      ["analysis", "analyses"], ["crisis", "crises"], ["criterion", "criteria"], ["medium", "media"],
      ["bacterium", "bacteria"], ["datum", "data"], ["axis", "axes"], ["thesis", "theses"],
      ["photo", "photos"], ["piano", "pianos"], ["roof", "roofs"], ["belief", "beliefs"],
      ["knife", "knives"], ["phenomenon", "phenomena"],
      ["email", "emails"], ["hashtag", "hashtags"]
    ]
  },

  opposite: {
    1: [
      ["big", "small"], ["hot", "cold"], ["happy", "sad"], ["up", "down"],
      ["in", "out"], ["day", "night"], ["boy", "girl"], ["open", "close"],
      ["long", "short"], ["fast", "slow"],
      ["sweet", "sour"]
    ],
    2: [
      ["tall", "short"], ["old", "young"], ["new", "old"], ["clean", "dirty"],
      ["easy", "hard"], ["early", "late"], ["strong", "weak"], ["full", "empty"],
      ["wet", "dry"], ["loud", "quiet"], ["heavy", "light"], ["rich", "poor"],
      ["wide", "narrow"], ["deep", "shallow"], ["thick", "thin"], ["sharp", "blunt"],
      ["excited", "bored"]
    ],
    3: [
      ["begin", "end"], ["buy", "sell"], ["win", "lose"], ["push", "pull"],
      ["remember", "forget"], ["borrow", "lend"], ["arrive", "leave"], ["safe", "dangerous"],
      ["careful", "careless"], ["brave", "afraid"], ["polite", "rude"], ["healthy", "sick"],
      ["expensive", "cheap"]
    ],
    4: [
      ["increase", "decrease"], ["accept", "refuse"], ["include", "exclude"], ["ancient", "modern"],
      ["generous", "selfish"], ["confident", "shy"], ["possible", "impossible"], ["same", "different"],
      ["public", "private"], ["success", "failure"], ["advantage", "disadvantage"], ["peace", "war"],
      ["online", "offline"]
    ]
  },

  blank: {
    1: [
      { s: "I ___ a student.", a: "am", w: ["is", "are", "be"] },
      { s: "She ___ my sister.", a: "is", w: ["am", "are", "be"] },
      { s: "They ___ happy.", a: "are", w: ["am", "is", "be"] },
      { s: "This ___ an apple.", a: "is", w: ["are", "am", "be"] },
      { s: "I ___ seven years old.", a: "am", w: ["is", "are", "be"] },
      { s: "He ___ my brother.", a: "is", w: ["am", "are", "be"] },
      { s: "We ___ in the classroom.", a: "are", w: ["am", "is", "be"] },
      { s: "It ___ a cat.", a: "is", w: ["am", "are", "be"] },
      { s: "You ___ my friend.", a: "are", w: ["am", "is", "be"] },
      { s: "___ is my pencil.", a: "This", w: ["These", "Those", "They"] },
      { s: "It is ___ egg.", a: "an", w: ["a", "the", "these"] },
      { s: "It is ___ book.", a: "a", w: ["an", "the", "those"] },
      { s: "Put on your ___.", a: "coat", w: ["cup", "spoon", "door"] },
      { s: "My ___ is on the bed.", a: "blanket", w: ["door", "ice", "spoon"] },
      { s: "The ___ is cold.", a: "ice", w: ["door", "lamp", "spoon"] },
      { s: "Wash your ___ before you eat.", a: "hands", w: ["tooth", "soup", "pizza"] },
      { s: "I play ___ with my friends.", a: "soccer", w: ["pizza", "juice", "tooth"] },
      { s: "My ___ hurts. I ate too much candy.", a: "tooth", w: ["hand", "pizza", "doll"] },
      { s: "This soup is ___ and delicious.", a: "hot", w: ["long", "big", "fast"] }
    ],
    2: [
      { s: "He ___ to school every day.", a: "goes", w: ["go", "going", "went"] },
      { s: "They ___ soccer now.", a: "are playing", w: ["play", "plays", "played"] },
      { s: "My sister ___ milk.", a: "drinks", w: ["drink", "drinking", "drank"] },
      { s: "I ___ a book yesterday.", a: "read", w: ["reads", "reading", "readed"] },
      { s: "She ___ a book every night.", a: "reads", w: ["read", "reading", "readed"] },
      { s: "He ___ busy yesterday.", a: "was", w: ["were", "is", "be"] },
      { s: "___ you like apples?", a: "Do", w: ["Does", "Are", "Is"] },
      { s: "We ___ to the zoo last Sunday.", a: "went", w: ["go", "goes", "going"] },
      { s: "There ___ two cats in the room.", a: "are", w: ["is", "was", "am"] },
      { s: "I can ___ very fast.", a: "run", w: ["runs", "running", "ran"] },
      { s: "She is ___ than me.", a: "taller", w: ["tall", "tallest", "more tall"] },
      { s: "Look! It ___ outside.", a: "is raining", w: ["rains", "rained", "rain"] },
      { s: "I ___ my homework every day.", a: "do", w: ["does", "did", "doing"] },
      { s: "They ___ happy last night.", a: "were", w: ["was", "are", "is"] },
      { s: "We have a test ___ Friday.", a: "on", w: ["in", "at", "to"] },
      { s: "___ is the first day of the week.", a: "Sunday", w: ["Monday", "Friday", "Tuesday"] },
      { s: "The teacher writes on the ___.", a: "blackboard", w: ["lunchbox", "ruler", "glue"] },
      { s: "She ___ to be a doctor.", a: "wants", w: ["want", "wanting", "wanted"] },
      { s: "I want to ___ a pilot.", a: "be", w: ["am", "is", "are"] },
      { s: "He can play the ___ very well.", a: "guitar", w: ["doctor", "farmer", "bored"] },
      { s: "My sister is ___ of big dogs.", a: "scared", w: ["bored", "hungry", "shy"] }
    ],
    3: [
      { s: "She ___ a book every night.", a: "reads", w: ["read", "reading", "readed"] },
      { s: "He ___ TV when I called him.", a: "was watching", w: ["watches", "watched", "is watching"] },
      { s: "I have ___ my homework already.", a: "finished", w: ["finish", "finishing", "finishes"] },
      { s: "This book is ___ than that one.", a: "more interesting", w: ["interesting", "most interesting", "interested"] },
      { s: "If it ___ tomorrow, we will stay home.", a: "rains", w: ["rain", "rained", "raining"] },
      { s: "I ___ in Seoul since 2020.", a: "have lived", w: ["live", "lived", "am living"] },
      { s: "There ___ some milk in the fridge.", a: "is", w: ["are", "were", "be"] },
      { s: "She can ___ the piano very well.", a: "play", w: ["plays", "playing", "played"] },
      { s: "My brother ___ his bike yesterday.", a: "rode", w: ["ride", "rides", "ridden"] },
      { s: "They ___ not come to the party last night.", a: "did", w: ["do", "does", "were"] },
      { s: "It is the ___ movie I have ever seen.", a: "best", w: ["better", "good", "well"] },
      { s: "He is interested ___ science.", a: "in", w: ["on", "at", "for"] },
      { s: "I want ___ a doctor.", a: "to be", w: ["be", "being", "been"] },
      { s: "She has been ___ English for three years.", a: "studying", w: ["study", "studied", "studies"] },
      { s: "The cake ___ by my mom.", a: "was made", w: ["made", "makes", "is make"] },
      { s: "How ___ is this shirt?", a: "much", w: ["many", "long", "old"] },
      { s: "I have a bad ___.", a: "headache", w: ["receipt", "wallet", "planet"] },
      { s: "You should take this ___ twice a day.", a: "medicine", w: ["coin", "discount", "rocket"] },
      { s: "The ___ took him to the hospital.", a: "ambulance", w: ["customer", "astronaut", "percent"] }
    ],
    4: [
      { s: "Neither of the answers ___ correct.", a: "is", w: ["are", "were", "be"] },
      { s: "If I had known, I ___ you.", a: "would have told", w: ["would tell", "told", "will tell"] },
      { s: "The report ___ by the team yesterday.", a: "was written", w: ["wrote", "writes", "is writing"] },
      { s: "I look forward to ___ from you.", a: "hearing", w: ["hear", "heard", "hears"] },
      { s: "He is used to ___ up early.", a: "getting", w: ["get", "got", "gets"] },
      { s: "By the time we arrived, the movie ___.", a: "had started", w: ["started", "starts", "has start"] },
      { s: "This is the house ___ I was born.", a: "where", w: ["which", "when", "who"] },
      { s: "The more you practice, the ___ you become.", a: "better", w: ["good", "well", "best"] },
      { s: "She made me ___ the truth.", a: "tell", w: ["to tell", "told", "telling"] },
      { s: "I wish I ___ more time.", a: "had", w: ["have", "has", "having"] },
      { s: "It is important ___ on time.", a: "to be", w: ["be", "being", "been"] },
      { s: "He apologized ___ being late.", a: "for", w: ["to", "of", "with"] },
      { s: "The book, ___ was published in 1990, is famous.", a: "which", w: ["who", "where", "when"] },
      { s: "She suggested that he ___ early.", a: "leave", w: ["leaves", "left", "leaving"] },
      { s: "Not only ___ she sing, but she also dances.", a: "can", w: ["she can", "does", "is"] },
      { s: "Please ___ the lights before you leave.", a: "turn off", w: ["turn on", "turn up", "turn down"] },
      { s: "The team ___ a new idea.", a: "came up with", w: ["came up", "came across", "came over"] },
      { s: "We should ___ plastic bottles.", a: "recycle", w: ["recycles", "recycled", "recycling"] },
      /* 2026-12-07 2주차: 비교·최상급·현재완료 문맥 빈칸 */
      { s: "This is the ___ phone I have ever used.", a: "best", w: ["better", "good", "well"] },
      { s: "She has ___ finished her homework.", a: "already", w: ["yet", "ago", "since"] },
      { s: "My laptop is ___ than yours.", a: "faster", w: ["fast", "fastest", "more fast"] },
      { s: "Have you ever ___ to Jeju Island?", a: "been", w: ["go", "went", "going"] },
      { s: "He has lived here ___ 2019.", a: "since", w: ["for", "in", "at"] }
    ]
  },

  prep: {
    1: [
      { s: "The cat is ___ the box.", a: "in", w: ["on", "under", "at"] },
      { s: "The book is ___ the desk.", a: "on", w: ["in", "under", "at"] },
      { s: "The ball is ___ the bed.", a: "under", w: ["on", "in", "at"] },
      { s: "I go ___ school every morning.", a: "to", w: ["at", "in", "on"] },
      { s: "She lives ___ Seoul.", a: "in", w: ["on", "at", "to"] },
      { s: "The picture is ___ the wall.", a: "on", w: ["in", "at", "under"] },
      { s: "I wake up ___ seven.", a: "at", w: ["in", "on", "to"] },
      { s: "My birthday is ___ May.", a: "in", w: ["on", "at", "to"] },
      { s: "The cup is ___ the table.", a: "on", w: ["in", "under", "to"] },
      { s: "The cat is ___ the sofa.", a: "under", w: ["on", "in", "at"] },
      { s: "My hat is ___ my head.", a: "on", w: ["in", "under", "at"] },
      { s: "The kite is ___ the sky.", a: "in", w: ["on", "under", "at"] }
    ],
    2: [
      { s: "I get up ___ seven o'clock.", a: "at", w: ["in", "on", "to"] },
      { s: "My birthday is ___ July.", a: "in", w: ["on", "at", "by"] },
      { s: "We have a test ___ Monday.", a: "on", w: ["in", "at", "to"] },
      { s: "She goes to school ___ bus.", a: "by", w: ["on", "in", "with"] },
      { s: "The cat is hiding ___ the table.", a: "under", w: ["on", "in", "to"] },
      { s: "I will see you ___ the morning.", a: "in", w: ["on", "at", "by"] },
      { s: "He is good ___ playing the piano.", a: "at", w: ["in", "on", "for"] },
      { s: "Thank you ___ your help.", a: "for", w: ["to", "of", "at"] },
      { s: "The shop is next ___ the bank.", a: "to", w: ["at", "in", "on"] },
      { s: "I am afraid ___ spiders.", a: "of", w: ["from", "to", "with"] },
      { s: "The teacher is ___ the classroom.", a: "in", w: ["on", "at", "to"] },
      { s: "Our class starts ___ nine o'clock.", a: "at", w: ["in", "on", "by"] },
      { s: "He is good ___ drawing pictures.", a: "at", w: ["in", "on", "for"] },
      { s: "The concert starts ___ seven o'clock.", a: "at", w: ["in", "on", "by"] }
    ],
    3: [
      { s: "He is interested ___ history.", a: "in", w: ["on", "at", "for"] },
      { s: "She is famous ___ her songs.", a: "for", w: ["of", "by", "at"] },
      { s: "I am looking forward ___ the trip.", a: "to", w: ["for", "at", "on"] },
      { s: "Please take care ___ your sister.", a: "of", w: ["for", "at", "on"] },
      { s: "They arrived ___ the airport at noon.", a: "at", w: ["in", "to", "on"] },
      { s: "I have been waiting ___ twenty minutes.", a: "for", w: ["since", "during", "at"] },
      { s: "The movie starts ___ 7 p.m.", a: "at", w: ["in", "on", "by"] },
      { s: "He succeeded ___ passing the exam.", a: "in", w: ["at", "on", "for"] },
      { s: "She is different ___ her brother.", a: "from", w: ["than", "to", "with"] },
      { s: "Don't worry ___ the test.", a: "about", w: ["of", "for", "on"] },
      { s: "The bank is ___ the corner.", a: "on", w: ["in", "at", "to"] },
      { s: "Go ___ this street and turn left.", a: "along", w: ["on", "in", "at"] },
      { s: "The bus stops ___ the station.", a: "at", w: ["on", "in", "to"] },
      { s: "I paid 5,000 won ___ this book.", a: "for", w: ["at", "on", "to"] },
      { s: "The price ___ this bag is high.", a: "of", w: ["for", "in", "at"] }
    ],
    4: [
      { s: "The decision depends ___ the weather.", a: "on", w: ["in", "at", "for"] },
      { s: "She insisted ___ paying the bill.", a: "on", w: ["in", "at", "to"] },
      { s: "I am not familiar ___ this software.", a: "with", w: ["to", "of", "for"] },
      { s: "He was accused ___ stealing.", a: "of", w: ["for", "with", "at"] },
      { s: "We should focus ___ our goal.", a: "on", w: ["in", "at", "to"] },
      { s: "The movie is based ___ a true story.", a: "on", w: ["in", "at", "for"] },
      { s: "She is responsible ___ the project.", a: "for", w: ["of", "to", "at"] },
      { s: "I prefer tea ___ coffee.", a: "to", w: ["than", "over", "from"] },
      { s: "He is capable ___ solving the problem.", a: "of", w: ["to", "in", "for"] },
      { s: "In addition ___ the price, the service was bad.", a: "to", w: ["of", "for", "at"] },
      { s: "We must protect the earth ___ pollution.", a: "from", w: ["of", "for", "with"] },
      { s: "Many species are ___ danger of dying out.", a: "in", w: ["on", "at", "for"] },
      { s: "I found the answer ___ the internet.", a: "on", w: ["in", "at", "to"] },
      { s: "Please turn ___ your phone during the class.", a: "off", w: ["on", "up", "down"] }
    ]
  },

  sentence: {
    1: [
      ["안녕, 만나서 반가워.", "Nice to meet you."],
      ["나는 사과를 좋아해.", "I like apples."],
      ["이건 내 가방이야.", "This is my bag."],
      ["오늘 날씨가 좋아.", "The weather is nice today."],
      ["물 좀 주세요.", "Can I have some water?"],
      ["생일 축하해!", "Happy birthday!"],
      ["나는 배가 고파.", "I am hungry."],
      ["그건 뭐야?", "What is that?"],
      ["나는 여섯 살이야.", "I am six years old."],
      ["정말 고마워.", "Thank you so much."],
      ["장갑을 껴.", "Put on your gloves."],
      ["소파에 앉아.", "Sit on the sofa."],
      ["나는 수박을 좋아해.", "I like watermelon."],
      ["손을 씻어.", "Wash your hands."],
      ["우리 같이 축구하자.", "Let's play soccer!"]
    ],
    2: [
      ["나는 아침 일곱 시에 일어나.", "I get up at seven in the morning."],
      ["우리 같이 축구할래?", "Do you want to play soccer with me?"],
      ["오늘은 비가 와.", "It is raining today."],
      ["그 영화는 재미있었어.", "The movie was fun."],
      ["내일은 학교에 안 가.", "I do not go to school tomorrow."],
      ["이거 얼마예요?", "How much is this?"],
      ["나는 형이 한 명 있어.", "I have one brother."],
      ["어디에 사니?", "Where do you live?"],
      ["네 이름은 뭐니?", "What is your name?"],
      ["나는 수영할 수 있어.", "I can swim."],
      ["그는 피아노를 잘 쳐.", "He plays the piano well."],
      ["우리는 가족과 저녁을 먹어.", "We have dinner with our family."],
      ["가위를 빌려줄래?", "Can I borrow your scissors?"],
      ["다음 주 화요일에 시험이 있어.", "We have a test next Tuesday."],
      ["나는 의사가 되고 싶어.", "I want to be a doctor."],
      ["그녀는 기타를 잘 쳐.", "She plays the guitar well."],
      ["나는 그림 그리기를 좋아해.", "I like drawing pictures."]
    ],
    3: [
      ["나는 숙제를 끝냈어.", "I finished my homework."],
      ["우리 다음 주에 여행 갈 거야.", "We will go on a trip next week."],
      ["그는 나보다 키가 커.", "He is taller than me."],
      ["나는 그 영화를 아직 못 봤어.", "I have not seen the movie yet."],
      ["날씨가 좋으면 우리는 소풍을 갈 거야.", "If the weather is good, we will go on a picnic."],
      ["그녀는 피곤해서 일찍 잤어.", "She went to bed early because she was tired."],
      ["한국에는 사계절이 있어.", "Korea has four seasons."],
      ["나는 그에게 그 소식을 알려 줬어.", "I told him the news."],
      ["이 문제를 어떻게 풀어?", "How do you solve this problem?"],
      ["나는 지하철로 학교에 가.", "I go to school by subway."],
      ["그는 나에게 선물을 주었어.", "He gave me a present."],
      ["우리는 같은 반이야.", "We are in the same class."],
      ["실례합니다, 기차역이 어디예요?", "Excuse me, where is the train station?"],
      ["지하철로 가는 게 더 빨라요.", "Taking the subway is faster."],
      ["이 버스가 박물관에 가나요?", "Does this bus go to the museum?"],
      ["이 가방은 얼마예요?", "How much is this bag?"],
      ["그는 열이 나요.", "He has a fever."],
      ["지구는 해 주위를 돌아.", "The earth goes around the sun."]
    ],
    4: [
      ["나는 그가 정직하다고 생각해.", "I think he is honest."],
      ["그 일은 내가 예상했던 것보다 쉬웠어.", "The work was easier than I expected."],
      ["그 소식을 듣고 정말 놀랐어.", "I was really surprised to hear the news."],
      ["그는 늦었지만 사과하지 않았어.", "He was late, but he did not apologize."],
      ["나는 이 도시에 3년째 살고 있어.", "I have lived in this city for three years."],
      ["그는 내일 회의에 참석할 수 없어.", "He cannot attend the meeting tomorrow."],
      ["너는 그 책을 읽어 볼 만해.", "You should read that book."],
      ["그 문제는 해결하기 어렵지 않아.", "The problem is not difficult to solve."],
      ["나에게 더 많은 시간이 있었으면 좋겠어.", "I wish I had more time."],
      ["환경을 보호하는 것은 중요해.", "It is important to protect the environment."],
      ["그는 자신의 실수를 인정했어.", "He admitted his mistake."],
      ["그 영화는 나에게 깊은 인상을 줬어.", "The movie left a deep impression on me."],
      ["환경을 보호하려면 플라스틱 사용을 줄여야 해.", "We should reduce plastic use to protect the environment."],
      ["그는 힘든 상황에서도 포기하지 않았어.", "He did not give up even in a difficult situation."],
      ["기후 변화는 전 세계적인 문제야.", "Climate change is a global problem."],
      /* 2026-12-07 2주차: 디지털·관계·예절 문장 */
      ["나는 그 웹사이트에 가입했어.", "I signed up for the website."],
      ["온라인에서는 조심해야 해.", "You should be careful online."],
      ["그는 나에게 자신을 소개했어.", "He introduced himself to me."]
    ]
  },

  tense: {
    1: [],
    2: [
      ["go", "went"], ["eat", "ate"], ["drink", "drank"], ["run", "ran"],
      ["see", "saw"], ["come", "came"], ["make", "made"], ["take", "took"],
      ["give", "gave"], ["write", "wrote"],
      ["sing", "sang"], ["swim", "swam"]
    ],
    3: [
      ["begin", "began"], ["buy", "bought"], ["catch", "caught"], ["teach", "taught"],
      ["think", "thought"], ["find", "found"], ["break", "broke"], ["choose", "chose"],
      ["drive", "drove"], ["speak", "spoke"], ["leave", "left"], ["meet", "met"],
      ["tell", "told"], ["wear", "wore"],
      ["pay", "paid"], ["spend", "spent"]
    ],
    4: [
      ["write", "written"], ["speak", "spoken"], ["take", "taken"], ["break", "broken"],
      ["choose", "chosen"], ["steal", "stolen"], ["forget", "forgotten"], ["begin", "begun"],
      ["drink", "drunk"], ["swim", "swum"], ["throw", "thrown"], ["give", "given"],
      ["grow", "grown"], ["hide", "hidden"], ["ride", "ridden"],
      ["send", "sent"], ["teach", "taught"]
    ]
  }
};
