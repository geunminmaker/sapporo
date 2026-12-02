/* 공식 확인 기록 (2026-12-02 조사).
   ok: true  = 공식 사이트, 또는 2026년 날짜가 적힌 자료가 앱 내용과 일치 (출처는 화면에 그대로 보여 줘요)
   ok: false = 일부만 확인됐거나 자료가 엇갈림 → 앱에 '확인 필요'로 표시
   여기 없는 항목은 아직 확인 못 한 것 → 앱에 '확인 필요'로 표시
   times: 공식(또는 일치하는 2곳) 시각표에서 옮긴 실제 출발 시각. 없으면 '다음 출발'을 보여 주지 않아요. */
window.CHECK = {
  asOf: '2026-12-02',
  rides: {
    d1c: { ok: false, d: '2026-12-02', note: '요금 ¥1,230·최단 37분은 JR 홋카이도 공식 페이지 제목과 일치. 다만 같은 페이지 다른 곳에 ¥1,150이 남아 있어요. 17~19시 실제 출발 시각은 공식 페이지에 없어서 못 넣었어요 (낮 시간대는 1시간 6편).', src: [['JR 홋카이도 쾌속 에어포트', 'https://www.jrhokkaido.co.jp/airport/index.html']] },
    d5c: { ok: false, d: '2026-12-02', note: '요금 ¥1,230·최단 37분은 JR 홋카이도 공식 페이지 제목과 일치(같은 페이지에 ¥1,150 표기도 남아 있음). 9시대 실제 출발 시각은 공식 페이지에 없어서 못 넣었어요.', src: [['JR 홋카이도 쾌속 에어포트', 'https://www.jrhokkaido.co.jp/airport/index.html']] },
    d1d: { ok: true, d: '2026-12-02', note: '지하철 1구간 어른 ¥210 (삿포로시 교통국, 2026.4.1 갱신). 지하철은 몇 분 간격이라 출발 시각은 따로 넣지 않았어요.', src: [['삿포로시 교통국 요금', 'https://www.city.sapporo.jp/st/josyaken/ryokin/ryoukin.html']] },
    d5b: { ok: true, d: '2026-12-02', note: '지하철 1구간 어른 ¥210 (삿포로시 교통국, 2026.4.1 갱신).', src: [['삿포로시 교통국 요금', 'https://www.city.sapporo.jp/st/josyaken/ryokin/ryoukin.html']] },
    d2b: { ok: false, d: '2026-12-02', note: '요금은 조테츠 공식 공지(2025.12.1 시행)와 일치: 카파 라이너 현장 ¥1,700 · 웹 ¥1,460, 일반 노선버스 ¥1,000. 예약제(전날 17시까지), 약 60분, 27번 승차장도 확인. 1월 실제 출발 시각은 공개 자료에서 못 찾았어요 → 예약 화면에서 확인.', src: [['조테츠 요금 개정 공지 (PDF)', 'https://jotetsu.co.jp/bus/news/ash96e0000002993-att/ash96e00000029ci.pdf'], ['GLTJP 카파 라이너 (2026.10.31)', 'https://www.gltjp.com/ja/directory/item/13932/'], ['삿포로 관광협회 승차장 안내', 'https://www.sapporo.travel/?p=115176']] },
    d2h: { ok: false, d: '2026-12-02', note: '요금 ¥1,000은 조테츠 공식 공지와 일치. 하지만 2025년 12월부터 삿포로역~조잔케이 노선이 하루 9편으로 70% 줄었다는 보도가 있고, 일요일 막차 20:40은 공식 시간표로 확인 못 했어요. 조잔케이 도착하면 정류장 시간표를 꼭 사진으로 찍어 두세요.', src: [['조테츠 요금 개정 공지 (PDF)', 'https://jotetsu.co.jp/bus/news/ash96e0000002993-att/ash96e00000029ci.pdf'], ['홋카이도 신문 2025.9.18', 'https://www.hokkaido-np.co.jp/article/1213414/']] },
    d3b: { ok: true, d: '2026-12-02', note: '삿포로 08:00 → 아사히카와 09:25 (라일락 5호). 전석 지정석, 운임 ¥3,080 + 지정석 특급요금 ¥2,360 = ¥5,440. 시각표 2026년 10월 기준.', times: ['06:29', '07:13', '08:00', '09:00', '09:30', '10:00'], src: [['특급 카무이·라일락 시각표 (2026.10)', 'https://jr-group.jp/kamui-timetable/'], ['요금표 (2026.10)', 'https://jr-group.jp/kamui-ryokin/'], ['에키탄 라일락 (2026.9)', 'https://ekitan.com/ko/article/lilac']] },
    d3k: { ok: true, d: '2026-12-02', note: '아사히카와 21:00 → 삿포로 22:25 (라일락 44호). 같은 시간대 다른 열차: 19:00(→20:25), 20:00(→21:25), 22:00(→23:25). 요금 ¥5,440, 전석 지정석. 시각표 2026년 10월 기준.', times: ['18:00', '19:00', '20:00', '21:00', '22:00'], src: [['특급 카무이·라일락 시각표 (2026.10)', 'https://jr-group.jp/kamui-timetable/'], ['요금표 (2026.10)', 'https://jr-group.jp/kamui-ryokin/']] },
    d3c: { ok: false, d: '2026-12-02', note: '자료가 엇갈려요. 아사히카와 전기궤도 공식 시간표(2025년 겨울판, 2026.4.7까지)는 6번 승강장, 어른 ¥500. 앱의 ¥670과 2026~27년 겨울 시간표는 공식 자료로 확인 못 했어요. 2026년 2월엔 운전사 부족으로 감편한 적도 있어요.', src: [['공식 동물원선 시간표 2025 겨울 (PDF)', 'https://www.asahikawa-denkikidou.jp/manage/wp-content/uploads/2024/03/zootime2025w.pdf'], ['홋카이도 신문 2026.2.18 감편', 'https://www.hokkaido-np.co.jp/article/1277198/']] },
    d3f: { ok: false, d: '2026-12-02', note: '도호쿠 버스 공식 시간표를 못 읽었어요. 버스 예약 사이트에는 아사히카와역 09:40 → 시로가네 아오이이케 10:56 편만 보여요. 14:40 출발은 확인 못 했어요.', src: [['버스히카쿠 TB01편', 'https://www.bushikaku.net/bus/2662699/']] },
    d3i: { ok: false, d: '2026-12-02', note: '비에이 → 아사히카와 JR 후라노선 보통열차는 약 34분(에키탄). 저녁 출발 시각과 요금 ¥680은 공식 자료로 확인 못 했어요. 택시 요금은 추정이에요.', src: [['에키탄 비에이 운임 검색', 'https://ekitan.com/transit/fare/sf-441/st-200']] },
    d4b: { ok: false, d: '2026-12-02', note: '마코마나이역 → 다키노 공원 중앙버스(真106) 겨울 시각표를 공개 자료에서 못 찾았어요. 지하철 요금은 확인했지만 버스 요금·시각은 확인 필요.', src: [['다키노 스노월드 (이코요)', 'https://iko-yo.net/facilities/2626']] },
    d4f: { ok: true, d: '2026-12-02', note: '노면전차 어른 ¥230 (삿포로시 교통국). 로프웨이 왕복 ¥1,400 + 미니 케이블카 왕복 ¥700 = ¥2,100. 겨울 11:00~22:00, 올라가는 마지막 21:30.', src: [['삿포로시 교통국 요금', 'https://www.city.sapporo.jp/st/josyaken/ryokin/ryoukin.html'], ['GLTJP 모이와야마 (2026.11.4)', 'https://www.gltjp.com/ja/directory/item/13883/'], ['이코요 모이와야마', 'https://iko-yo.net/facilities/29719']] }
  },
  hours: {
    d1g: { ok: true, d: '2026-12-02', note: 'TV탑 전망대 9:00~22:00, 마지막 입장 21:50, 어른 ¥1,200. 설비 점검일은 쉬어요.', src: [['삿포로 관광협회 TV탑', 'https://www.sapporo.travel/find/facility/sapporo_tv_tower/'], ['워커플러스 (2026.4)', 'https://www.walkerplus.com/spot/ar0101s03872/price.html']] },
    p_tvtower: { ok: true, d: '2026-12-02', note: '9:00~22:00, 마지막 입장 21:50, 어른 ¥1,200. 설비 점검일은 쉬어요.', src: [['삿포로 관광협회 TV탑', 'https://www.sapporo.travel/find/facility/sapporo_tv_tower/'], ['워커플러스 (2026.4)', 'https://www.walkerplus.com/spot/ar0101s03872/price.html']] },
    d2d: { ok: true, d: '2026-12-02', note: '호헤이쿄 온천 인도 요리 식당 11:00~21:00 (온천은 10:00~22:30).', src: [['워커플러스 (2026.7)', 'https://www.walkerplus.com/spot/ar0101s83269/data.html']] },
    d2e: { ok: true, d: '2026-12-02', note: '10:00~22:30, 마지막 접수 21:45, 연중무휴. 어른 ¥1,300 (2026년 7월 기준).', src: [['홋카이도 관광 공식', 'https://www.visit-hokkaido.jp/spot/detail_11226.html'], ['워커플러스 (2026.7)', 'https://www.walkerplus.com/spot/ar0101s83269/price.html']] },
    'opt:호헤이쿄 온천 노천탕 (남녀 별탕)': { ok: true, d: '2026-12-02', note: '10:00~22:30, 마지막 접수 21:45. 어른 ¥1,300 (2026년 7월 기준).', src: [['홋카이도 관광 공식', 'https://www.visit-hokkaido.jp/spot/detail_11226.html'], ['워커플러스 (2026.7)', 'https://www.walkerplus.com/spot/ar0101s83269/price.html']] },
    d2g: { ok: true, d: '2026-12-02', note: '2027.1.20(수)~2.28(일), 18:00~21:30 (마지막 입장 21:15), 무료. 조잔케이 신사 구역은 숙박객만.', src: [['삿포로 관광협회 유키토로 2027 (2026.10.28)', 'https://www.sapporo.travel/news/yukitouro2027/']] },
    d3d: { ok: true, d: '2026-12-02', note: '겨울 개원 2026.11.11~2027.4.7, 10:30~15:30 (마지막 입장 15:00). 12/30~1/1 휴원. 어른 ¥1,000. 펭귄 산책 시각은 2026~27년 발표를 못 찾았어요 (지난겨울은 11:00·14:30).', src: [['워커플러스 아사히야마 동물원', 'https://www.walkerplus.com/spot/ar0101s03784/data.html'], ['아사히카와시 소식지 (2026.1)', 'https://www.city.asahikawa.hokkaido.jp/700/723/724/d083378_d/fil/14.pdf']] },
    d3h: { ok: true, d: '2026-12-02', note: '라이트업 2026.10.22~2027.4.21, 1월은 17:00~21:00, 무료. 날씨가 나쁘면 중지될 수 있어요.', src: [['일본여행 트리파 (2026.11.8)', 'https://www.nta.co.jp/media/tripa/articles/hNC8D'], ['WaTabi (2026.11.27)', 'https://watabi.org/articles/biei-blue-pond-illumination-guide']] },
    d4f: { ok: true, d: '2026-12-02', note: '겨울 11:00~22:00, 로프웨이 올라가는 마지막 21:30. 날씨가 나쁘거나 점검이면 운휴.', src: [['GLTJP 모이와야마 (2026.11.4)', 'https://www.gltjp.com/ja/directory/item/13883/'], ['홋카이도 관광 공식', 'https://www.visit-hokkaido.jp/spot/detail_10008.html']] },
    d4c: { ok: false, d: '2026-12-02', note: '2026~27 시즌 2026.12.23~2027.3.31 예정(눈 상황에 따라), 연중무휴. 하루 영업시간은 공개 자료에 없어서 9:00~16:00은 확인 필요.', src: [['이코요 다키노 스노월드', 'https://iko-yo.net/facilities/2626'], ['삿포로 관광협회', 'https://www.sapporo.travel/?p=18466']] },
    'opt:다키노 스즈란 구릉공원 스노월드': { ok: false, d: '2026-12-02', note: '시즌 2026.12.23~2027.3.31 예정. 하루 영업시간은 확인 필요.', src: [['이코요 다키노 스노월드', 'https://iko-yo.net/facilities/2626']] },
    d4d: { ok: false, d: '2026-12-02', note: '루루부: 11~21시, 무휴(바뀔 수 있음). 날짜가 적힌 최신 자료는 못 찾았어요.', src: [['루루부 미요시노 다누키코지점', 'https://rurubu.jp/andmore/spot/80000155']] },
    'opt:미요시노 다누키코지점 (교자 카레)': { ok: false, d: '2026-12-02', note: '루루부: 11~21시, 무휴(바뀔 수 있음). 날짜가 적힌 최신 자료는 못 찾았어요.', src: [['루루부 미요시노 다누키코지점', 'https://rurubu.jp/andmore/spot/80000155']] }
  }
};
