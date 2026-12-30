// GeoNames의 한글 이름을 보완하는 목록
// 영어 이름|나라 -> 표시할 한글 이름
export const KO = Object.fromEntries(`
Seoul|KOR 서울;Tokyo|JPN 도쿄;Shanghai|CHN 상하이;Shenzhen|CHN 선전;Istanbul|TUR 이스탄불;Ho Chi Minh City|VNM 호찌민;Tianjin|CHN 톈진
São Paulo|BRA 상파울루;Mexico City|MEX 멕시코시티;Hangzhou|CHN 항저우;Nanjing|CHN 난징;Dalian|CHN 다롄;Yantai|CHN 옌타이;Taipei|TWN 타이베이
Melbourne|AUS 멜버른;Saint Petersburg|RUS 상트페테르부르크;Los Angeles|USA 로스앤젤레스;Vienna|AUT 빈;San Diego|USA 샌디에이고;Dallas|USA 댈러스
San Francisco|USA 샌프란시스코;Washington|USA 워싱턴 D.C.;Las Vegas|USA 라스베이거스;Atlanta|USA 애틀랜타;Turin|ITA 토리노;Florence|ITA 피렌체;Venice|ITA 베네치아
Nha Trang|VNM 냐짱;Kota Kinabalu|MYS 코타키나발루;Ulan Bator|MNG 울란바토르;Belfast|GBR 벨파스트;Cairns|AUS 케언스;Siem Reap|KHM 시엠레아프;Phuket|THA 푸껫
Kuwait City|KWT 쿠웨이트시티;Nassau|BHS 나소;San Juan|PRI 산후안;Kyiv|UKR 키이우;Milan|ITA 밀라노;Naples|ITA 나폴리;Geneva|CHE 제네바;Zürich|CHE 취리히
Haiphong|VNM 하이퐁;İzmir|TUR 이즈미르;Suzhou|CHN 쑤저우;Giza|EGY 기자;Cần Thơ|VNM 껀터;Quezon City|PHL 케손시티;Hoi An|VNM 호이안;Hội An|VNM 호이안;Huế|VNM 후에
Sa Pa|VNM 사파;Sa Pá|VNM 사파;Đà Lạt|VNM 달랏;Phra Nakhon Si Ayutthaya|THA 아유타야;Haa Long|VNM 하롱;Hạ Long|VNM 하롱;Da Lat|VNM 달랏;Dalat|VNM 달랏;Chiang Rai|THA 치앙라이;Hua Hin|THA 후아힌;Krabi|THA 끄라비;Pattaya|THA 파타야;Ayutthaya|THA 아유타야
Luang Prabang|LAO 루앙프라방;Vang Vieng|LAO 방비엥;Ubud|IDN 우붓;Denpasar|IDN 덴파사르;Yogyakarta|IDN 욕야카르타;Malacca|MYS 믈라카;George Town|MYS 조지타운;Tainan|TWN 타이난;Hualien City|TWN 화롄
Nagano|JPN 나가노;Saitama|JPN 사이타마;Hiroshima|JPN 히로시마;Kobe|JPN 고베;Nara|JPN 나라;Kanazawa|JPN 가나자와;Kamakura|JPN 가마쿠라;Nikkō|JPN 닛코;Atami|JPN 아타미;Beppu|JPN 벳푸;Otaru|JPN 오타루;Hakodate|JPN 하코다테;Naha|JPN 나하;Takayama|JPN 다카야마;Matsumoto|JPN 마쓰모토;Furano|JPN 후라노
Cappadocia|TUR 카파도키아;Göreme|TUR 괴레메;Antalya|TUR 안탈리아;Interlaken|CHE 인터라켄;Lucerne|CHE 루체른;Luzern|CHE 루체른;Zermatt|CHE 체르마트;Lauterbrunnen|CHE 라우터브루넨;Montreux|CHE 몽트뢰
Bruges|BEL 브뤼허;Brugge|BEL 브뤼허;Dubrovnik|HRV 두브로브니크;Split|HRV 스플리트;Zadar|HRV 자다르;Bled|SVN 블레드;Český Krumlov|CZE 체스키크룸로프;Karlovy Vary|CZE 카를로비바리
Nice|FRA 니스;Cannes|FRA 칸;Avignon|FRA 아비뇽;Aix-en-Provence|FRA 엑상프로방스;Annecy|FRA 안시;Colmar|FRA 콜마르;Pisa|ITA 피사;Siena|ITA 시에나;Verona|ITA 베로나;Amalfi|ITA 아말피;Positano|ITA 포시타노;Sorrento|ITA 소렌토;Como|ITA 코모
Granada|ESP 그라나다;Ronda|ESP 론다;Toledo|ESP 톨레도;Sevilla|ESP 세비야;Seville|ESP 세비야;Málaga|ESP 말라가;Córdoba|ESP 코르도바;Palma|ESP 팔마;Sintra|PRT 신트라;Lagos|PRT 라구스;Faro|PRT 파루
Oxford|GBR 옥스퍼드;Cambridge|GBR 케임브리지;Bath|GBR 바스;York|GBR 요크;Inverness|GBR 인버네스;Tromsø|NOR 트롬쇠;Rovaniemi|FIN 로바니에미;Reykjavík|ISL 레이캬비크;Akureyri|ISL 아퀴레이리
Queenstown|NZL 퀸스타운;Rotorua|NZL 로토루아;Gold Coast|AUS 골드코스트;Honolulu|USA 호놀룰루;Kahului|USA 카훌루이;Banff|CAN 밴프;Jasper|CAN 재스퍼;Whistler|CAN 휘슬러;Québec|CAN 퀘벡;Cusco|PER 쿠스코;Cancún|MEX 칸쿤;Tulum|MEX 툴룸
Marrakesh|MAR 마라케시;Chefchaouen|MAR 셰프샤우엔;Luxor|EGY 룩소르;Dahab|EGY 다합;Petra|JOR 페트라;Zhangjiajie|CHN 장자제;Lijiang|CHN 리장;Guilin|CHN 구이린;Agra|IND 아그라;Jaipur|IND 자이푸르;Varanasi|IND 바라나시;Pokhara|NPL 포카라
Baguio|PHL 바기오;Tagbilaran City|PHL 보홀 타그빌라란;Lapu-Lapu City|PHL 라푸라푸;El Nido|PHL 엘니도
`.trim().split(/[\n;]/).map(s => { const m = s.match(/^(.+\|[A-Z]{3}) (.+)$/); return [m[1], m[2]] }))

// 인구가 적어 목록에 없는 여행지: 한글, 영어, 경도, 위도, 나라
export const EXTRA = [
  ['유후인', 'Yufuin', 131.357, 33.266, 'JPN'], ['하코네', 'Hakone', 139.107, 35.232, 'JPN'], ['시라카와고', 'Shirakawa-go', 136.906, 36.258, 'JPN'],
  ['비에이', 'Biei', 142.467, 43.588, 'JPN'], ['미야코지마', 'Miyakojima', 125.281, 24.805, 'JPN'], ['구로카와 온천', 'Kurokawa Onsen', 131.142, 33.078, 'JPN'],
  ['할슈타트', 'Hallstatt', 13.649, 47.562, 'AUT'], ['그린델발트', 'Grindelwald', 8.041, 46.624, 'CHE'], ['라우터브루넨', 'Lauterbrunnen', 7.909, 46.594, 'CHE'],
  ['피라 (산토리니)', 'Fira, Santorini', 25.431, 36.416, 'GRC'], ['이아 (산토리니)', 'Oia, Santorini', 25.375, 36.462, 'GRC'], ['미코노스', 'Mykonos', 25.329, 37.446, 'GRC'],
  ['몽생미셸', 'Mont-Saint-Michel', -1.511, 48.636, 'FRA'], ['친퀘테레', 'Cinque Terre', 9.729, 44.127, 'ITA'], ['포시타노', 'Positano', 14.485, 40.628, 'ITA'],
  ['블레드', 'Bled', 14.114, 46.369, 'SVN'], ['괴레메 (카파도키아)', 'Göreme, Cappadocia', 34.829, 38.643, 'TUR'], ['와디무사 (페트라)', 'Wadi Musa, Petra', 35.480, 30.322, 'JOR'],
  ['보라카이', 'Boracay', 121.925, 11.967, 'PHL'], ['팡라오 (보홀)', 'Panglao, Bohol', 123.773, 9.578, 'PHL'], ['코사무이', 'Ko Samui', 100.014, 9.512, 'THA'], ['빠이', 'Pai', 98.441, 19.359, 'THA'],
  ['우붓', 'Ubud', 115.263, -8.507, 'IDN'], ['길리 트라왕안', 'Gili Trawangan', 116.038, -8.351, 'IDN'], ['마추픽추', 'Machu Picchu', -72.545, -13.163, 'PER'],
  ['우유니', 'Uyuni', -66.825, -20.460, 'BOL'], ['그랜드캐니언', 'Grand Canyon', -112.140, 36.057, 'USA'], ['요세미티', 'Yosemite', -119.573, 37.746, 'USA'],
  ['울룰루', 'Uluru', 131.037, -25.345, 'AUS'], ['밀퍼드 사운드', 'Milford Sound', 167.926, -44.672, 'NZL'], ['비크', 'Vík', -19.006, 63.419, 'ISL'],
  ['울릉도', 'Ulleungdo', 130.905, 37.484, 'KOR'], ['우도', 'Udo', 126.953, 33.504, 'KOR'],
]
