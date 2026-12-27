/* 우리 숙소 3곳: 홈 카드 · 숙소 화면(더보기 → 우리 숙소) · 일정의 숙소 출발/귀가 안내 · 지도 표시 */
'use strict';
const STAYS_ = () => window.STAYS || [];
const stayById = id => STAYS_().find(s => s.id === id) || null;
/* 그 날 밤 묵는 숙소 / 그 날 아침 일어나는 숙소 */
const stayTonight = date => STAYS_().find(s => s.checkin.date <= date && date < s.checkout.date) || null;
const stayMorning = date => STAYS_().find(s => s.checkin.date < date && date <= s.checkout.date) || null;
/* 지금 기준 숙소: 여행 전엔 첫 숙소, 여행 중엔 오늘 밤 숙소(체크아웃 전이면 아침 숙소), 끝나면 마지막 숙소 */
function stayNow() {
  const L = STAYS_(); if (!L.length) return null;
  const t = jstDate(), m = jstMin();
  if (t < L[0].checkin.date) return L[0];
  const mo = stayMorning(t);
  if (mo && t === mo.checkout.date && m < toMin(mo.checkout.time)) return mo;
  return stayTonight(t) || mo || L[L.length - 1];
}
let staySel = null;
const SH = () => (staySel && stayById(staySel)) || stayNow();
const stayStars = n => n ? '<span class="stars" aria-label="' + n + '성">' + '★'.repeat(n) + '</span>' : '';
const walkMin = km => Math.max(1, Math.round(km * 1.3 * 1000 / 75)); // 길이 꺾이는 걸 감안해 1.3배, 분당 75m
const nearStation = p => distKm(p.lat, p.lon, 43.0687, 141.3508) < 0.45;
const stayPlace = H => { H = H || SH(); return H ? { lat: H.lat, lon: H.lon, ja: H.ja } : null; };
const stayTotalKrw = () => STAYS_().reduce((a, s) => a + s.price.krw, 0);
const stayPaidKrw = () => STAYS_().filter(s => s.price.paid).reduce((a, s) => a + s.price.krw, 0);
const stayOnsiteJpy = () => STAYS_().filter(s => !s.price.paid).reduce((a, s) => a + s.price.jpy, 0);

/* 지금 숙소 상태: 체크인 전 / 묵는 중 / 체크아웃 날 */
function stayPhase(H) {
  H = H || SH(); if (!H) return null;
  const t = jstDate(), m = jstMin();
  if (t < H.checkin.date) return { k: 'before', d: daysBetween(t, H.checkin.date) };
  if (t === H.checkin.date && m < toMin(H.checkin.time)) return { k: 'today', left: toMin(H.checkin.time) - m };
  if (t < H.checkout.date) return { k: 'in', night: daysBetween(H.checkin.date, t) + 1 };
  if (t === H.checkout.date && m < toMin(H.checkout.time)) return { k: 'out', left: toMin(H.checkout.time) - m };
  return { k: 'after' };
}
function cancelText(H) {
  H = H || SH(); const c = H.cancel, n = daysBetween(jstDate(), c.date);
  return c.date.slice(0, 4) + '.' + md(c.date) + '(' + dayOf(c.date) + ') ' + c.time + '까지 무료 취소' + (n > 0 ? ' · D-' + n : n === 0 ? ' · 오늘까지' : ' · 기간 지남 (이제 취소 불가)');
}
const priceText = H => H.price.paid ? won(H.price.krw) + ' 결제 완료' : yen(H.price.jpy) + ' 현장 결제 · 약 ' + won(H.price.krw);
const stayRange = H => md(H.checkin.date) + '(' + dayOf(H.checkin.date) + ')~' + md(H.checkout.date) + '(' + dayOf(H.checkout.date) + ') ' + H.nights + '박';

/* ---------- 홈 카드 ---------- */
function stayCardHtml() {
  const L = STAYS_(); if (!L.length) return '';
  const H = stayNow(), ph = stayPhase(H);
  const st = /today|in|out/.test(ph.k) ? stayCardStatus(ph, H) : '';
  return '<section class="card stay"><div class="card-h"><h2>숙소 ' + L.length + '곳</h2><span class="muted">모두 예약 완료</span></div>' +
    '<ul class="rows">' + L.map(s => '<li><button data-go="more" data-arg="stay" data-stay="' + s.id + '"' + (s === H ? ' class="today"' : '') + '><span class="t">' + md(s.checkin.date) + '</span><span class="w"><b>' + esc(s.name) + '</b><small>' + s.nights + '박 · ' + esc(s.tagline) + ' · ' + esc(priceText(s)) + '</small></span><span class="chev">›</span></button></li>').join('') + '</ul>' + st +
    '<dl class="kv stay-kv"><dt>지금 숙소</dt><dd>' + esc(H.name) + ' · ' + stayRange(H) + '</dd><dt>방</dt><dd>' + esc(H.room) + '</dd><dt>취소</dt><dd>' + esc(cancelText(H)) + '</dd></dl>' +
    '<div class="row three"><button class="btn pri" data-go="more" data-arg="stay" data-stay="' + H.id + '">숙소 자세히</button><a class="btn" target="_blank" rel="noopener" href="' + gdir(stayPlace(H), geo.pos) + '">🧭 길찾기</a><button class="btn" data-big="' + esc(H.taxiJa) + '" data-ko="이 숙소로 가 주세요">🚕 택시용</button></div></section>';
}

/* ---------- 숙소 화면 ---------- */
function stayNearby(H) {
  H = H || SH(); const seen = new Set(), out = [];
  const add = (name, lat, lon, kind) => { if (!lat || !name) return; const key = name.replace(/\s*\(.*?\)\s*/g, '').trim(); if (seen.has(key)) return; const d = distKm(H.lat, H.lon, lat, lon); if (d > 1.6 || d < 0.05) return; seen.add(key); out.push({ name: key, d, kind, lat, lon }); };
  TRIP.days.forEach(day => dayItems(day).forEach(it => { if (it.type !== 'hotel' && !isMove(it.type)) add((it.place && it.type !== 'sight' ? it.place : it.title).replace(/^(점심|저녁|간식|야식|디저트(·쇼핑)?)\s*:\s*/, ''), it.lat, it.lon, typeOf(it.type).i); }));
  allPlaces().forEach(p => { if (p.type !== 'hotel') add(p.title, p.lat, p.lon, typeOf(p.type).i); });
  [['지하철 니시11초메역 (도자이선)', 43.0590, 141.3407, '🚇'], ['지하철 오도리역 (난보쿠·도자이·도호선)', 43.0603, 141.3544, '🚇'], ['노면전차 니시핫초메 정류장', 43.0577, 141.3437, '🚋'], ['JR 삿포로역', 43.0687, 141.3508, '🚆'], ['스스키노 (교차로)', 43.0556, 141.3530, '🌃'], ['삿포로 시계탑', 43.0625, 141.3536, '🕰️'], ['조잔 원천공원 (족욕)', 42.9677, 141.1660, '♨️']].forEach(x => add(x[0], x[1], x[2], x[3]));
  return out.sort((a, b) => a.d - b.d).slice(0, 12);
}
function stayDaysHtml(H) {
  return '<ul class="rows">' + TRIP.days.map((d, i) => {
    if (d.date < H.checkin.date || d.date > H.checkout.date) return '';
    const items = dayItems(d), hit = items.filter(x => x.type === 'hotel' && (!x.stay || x.stay === H.id));
    let txt = '';
    if (d.date === H.checkin.date) txt = (hit[0] ? hit[0].time + ' ' + hit[0].title + ' · ' : '') + '체크인 ' + H.checkin.time + '부터';
    else if (d.date === H.checkout.date) txt = (hit[0] ? hit[0].time + ' ' + hit[0].title + ' · ' : '') + '체크아웃 ' + H.checkout.time + '까지';
    else { const a = stayLegInfo(d, items, 'start'), b = stayLegInfo(d, items, 'end'); txt = (a ? a.leave + '쯤 나가기' : '') + (a && b ? ' · ' : '') + (b ? b.arrive + '쯤 돌아오기' : ''); }
    return '<li><button data-go="plan" data-arg="' + (i + 1) + '"><span class="t">' + md(d.date) + '</span><span class="w">' + esc(d.title) + '<small>' + esc(txt) + '</small></span><span class="chev">›</span></button></li>';
  }).join('') + '</ul>';
}
function stayTabsHtml(H) {
  return '<div class="filters">' + STAYS_().map(s => '<button class="chip' + (s === H ? ' on' : '') + '" data-stay="' + s.id + '" data-go="more" data-arg="stay">' + md(s.checkin.date) + ' ' + esc(s.short) + '</button>').join('') + '</div>';
}
function stayHtml() {
  const H = SH(); if (!H) return backBar('우리 숙소') + '<p class="empty">숙소 정보가 없어요.</p>';
  const ph = stayPhase(H), tel = H.tel ? H.tel.replace(/[^0-9+]/g, '') : '';
  let h = backBar('우리 숙소') + stayTabsHtml(H);
  h += '<div class="photo" data-wiki="' + esc(H.wiki) + '"></div>';
  h += '<section class="stay-top"><p class="kicker">🏨 예약 완료 · ' + stayRange(H) + '</p><h2 class="stay-name">' + esc(H.name) + '</h2><p class="sub">' + esc(H.en) + ' · ' + esc(H.ja) + '</p><p class="stay-star">' + stayStars(H.stars) + ' <b>' + esc(H.tagline) + '</b></p></section>';
  if (ph.k === 'today' || ph.k === 'in' || ph.k === 'out') h += stayCardStatus(ph, H);
  h += '<div class="acts acts5"><a class="act" target="_blank" rel="noopener" href="' + gmap(stayPlace(H)) + '"><i>🗺️</i>지도</a><a class="act" target="_blank" rel="noopener" href="' + gdir(stayPlace(H), geo.pos) + '"><i>🧭</i>길찾기</a><button class="act" data-big="' + esc(H.taxiJa) + '" data-ko="이 숙소로 가 주세요"><i>🚕</i>택시에<br>보여 주기</button>' + (tel ? '<a class="act" href="tel:' + esc(tel) + '"><i>📞</i>전화</a>' : '') + '<button class="act" id="stayCopy"><i>📋</i>주소<br>복사</button></div>';

  h += '<section class="card"><div class="card-h"><h2>예약 내용</h2><span class="okc">● 예약 완료</span></div>' +
    '<div class="flt-r stay-r"><div><small>체크인</small><b>' + md(H.checkin.date) + '(' + dayOf(H.checkin.date) + ')</b><small>' + H.checkin.time + '부터</small></div><div class="flt-l stay-n">' + H.nights + '박</div><div><small>체크아웃</small><b>' + md(H.checkout.date) + '(' + dayOf(H.checkout.date) + ')</b><small>' + H.checkout.time + '까지</small></div></div>' +
    '<dl class="kv"><dt>숙소</dt><dd>' + esc(H.name) + '</dd>' + (H.stars ? '<dt>등급</dt><dd>' + stayStars(H.stars) + ' ' + H.stars + '성</dd>' : '') + '<dt>방</dt><dd>' + esc(H.room) + '</dd><dt>인원</dt><dd>' + esc(H.guests) + '</dd><dt>식사</dt><dd>' + esc(H.meals) + '</dd>' +
    (H.request ? '<dt>요청 사항</dt><dd>' + esc(H.request) + '</dd>' : '') +
    '<dt>요금</dt><dd><b class="big-num">' + (H.price.paid ? won(H.price.krw) : yen(H.price.jpy)) + '</b><br><small class="muted">' + (H.price.paid ? '약 ' + yen(H.price.jpy) : '약 ' + won(H.price.krw)) + ' · ' + fxTxt() + ' 기준' + (H.nights > 1 ? ' · 1박 평균 ' + yen(H.price.jpy / H.nights) : '') + '</small></dd>' +
    '<dt>요금 내역</dt><dd>' + H.price.detail.map(([k, v]) => esc(k) + ': ' + esc(v)).join('<br>') + '</dd>' +
    '<dt>예약한 곳</dt><dd>' + esc(H.via) + '<br><small class="muted">예약번호·PIN은 예약한 앱의 예약 화면에서 확인해요.</small></dd>' +
    '<dt>결제</dt><dd>' + esc(H.pay) + '<br><small class="muted">' + esc(H.payNote) + '</small></dd>' +
    '<dt>무료 취소</dt><dd>' + esc(cancelText(H)) + '<br><small class="muted">' + esc(H.cancel.after) + '</small></dd>' +
    '<dt>주소</dt><dd>' + esc(H.addr.ko) + '<br><small class="muted">' + esc(H.addr.en) + '<br>〒' + esc(H.addr.zip) + ' ' + esc(H.addr.ja) + '</small></dd>' +
    (tel ? '<dt>전화</dt><dd><a href="tel:' + esc(tel) + '">' + esc(H.tel) + '</a> <small class="muted">(숙소 대표 번호)</small></dd>' : '') + '</dl></section>';

  if (H.id === 'h_hana') h += '<section class="card"><div class="card-h"><h2>🎁 서비스 확인 문장</h2></div><p class="desc">니시키 차액·전세탕은 호텔 서비스예요. 청구되면 보여 줄 일본어 문장이 있어요.</p><button class="btn pri" data-go="more" data-arg="hana">일본어 문장 열기</button></section>';
  if (H.privateBath) { const b = H.privateBath; h += '<section class="card"><div class="card-h"><h2>♨️ 전세탕 예약</h2><span class="okc">● 예약 완료</span></div><dl class="kv"><dt>탕</dt><dd>' + esc(b.name) + '</dd><dt>날짜·시간</dt><dd>' + md(b.date) + '(' + dayOf(b.date) + ') ' + esc(b.time) + '</dd><dt>인원</dt><dd>' + b.people + '명</dd><dt>요금</dt><dd>' + (b.price ? yen(b.price) + ' · 체크아웃 때 결제' : '<b>무료 (호텔 서비스)</b> · 원래 ' + yen(b.was || 0) + ' · ⚠ 체크인 때 확인') + '</dd></dl><p class="hint">' + esc(b.note) + '</p></section>'; }
  { const pay = (PREPAID.onsite || []).filter(o => o.t.indexOf(H.short || '§') === 0 || (H.id === 'h_hana' && /하나모미지/.test(o.t)) || (H.id === 'h_view' && /뷰 호텔/.test(o.t)) || (H.id === 'h_hoke' && /호케/.test(o.t)));
    if (pay.length) { const sum = pay.reduce((a, o) => a + o.jpy, 0) + (H.price.paid ? 0 : H.price.jpy); h += '<section class="card"><div class="card-h"><h2>💴 현장에서 낼 돈</h2><b>' + yen(sum) + '</b></div><ul class="rows sm">' + (H.price.paid ? '' : '<li><div><span class="w">숙박비 (체크인 때)</span><b>' + yen(H.price.jpy) + '</b></div></li>') + pay.map(o => '<li><div><span class="w nokrw">' + esc(o.t) + '</span><b>' + yen(o.jpy) + '</b></div></li>').join('') + '</ul><p class="hint">' + (H.id === 'h_hana' ? '세금은 1/26 체크아웃 때 내요. 전세탕·니시키 차액은 12/26 호텔 메일로 서비스(무료) 약속 · 청구되면 더보기 → 일본어 → "하나모미지 보상" 문장을 보여 주세요. ' : '') + '숙박세는 추정이에요.</p></section>'; } }

  h += '<section class="card"><div class="card-h"><h2>이런 점이 좋아요</h2></div><ul class="pros">' + H.pros.map(([i, t, d]) => '<li><span class="pi">' + i + '</span><span><b>' + esc(t) + '</b><small>' + esc(d) + '</small></span></li>').join('') + '</ul></section>';

  h += '<section class="card"><div class="card-h"><h2>위치</h2><span class="muted">걸어서 갈 수 있는 곳</span></div><div id="stayMap" class="stay-map"><p class="hint" style="padding:16px">지도를 불러오는 중…</p></div>' +
    '<ul class="rows near">' + stayNearby(H).map(x => '<li><div><span class="t">' + x.kind + '</span><span class="w">' + esc(x.name) + '</span><b>' + (x.d < 1 ? Math.round(x.d * 100) * 10 + 'm' : x.d.toFixed(1) + 'km') + ' <small class="muted">· 걸어서 ' + walkMin(x.d) + '분</small></b></div></li>').join('') + '</ul><p class="hint">직선거리로 계산한 어림값이에요. 눈길이면 조금 더 걸려요.' + (H.id === 'h_hana' ? ' 지도 위치는 주소로 잡은 대략적인 위치예요.' : '') + '</p></section>';

  h += '<section class="card"><div class="card-h"><h2>가는 법</h2></div><ul class="rows acc">' + H.access.map(a => '<li><div><span class="w"><b>' + esc(a.t) + '</b><small>' + esc(a.d) + '</small></span></div></li>').join('') + '</ul><div class="row wide"><a class="btn" target="_blank" rel="noopener" href="' + gdir(stayPlace(H), { lat: 43.0687, lon: 141.3508 }) + '">🚆 삿포로역 → 숙소</a></div></section>';

  h += '<details class="card fold" open><summary><h2>이 숙소 날짜별 일정</h2></summary>' + stayDaysHtml(H) + '<p class="hint">일정 기준 어림값이에요. 일정 탭 맨 위·맨 아래에도 숙소 출발·귀가 안내가 떠요.</p></details>';
  h += '<details class="card fold"><summary><h2>시설</h2></summary><dl class="kv">' + H.facilities.map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join('') + '</dl></details>';
  h += '<details class="card fold" open><summary><h2>미리 알아 둘 것</h2></summary><ul class="tips">' + H.cautions.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul></details>';

  const CK = ['예약 확인 화면·바우처 캡처 (인터넷 안 될 때 보여 주기)', '여권 (체크인 때 보여 줘요)', H.price.paid ? '현장 추가 요금(숙박세 등)용 카드·엔화' : '현장 결제용 카드 (해외 결제 되는지 확인)', '방 건조하면 프런트에서 가습기 빌리기', '체크아웃 전 금고·냉장고·충전기·콘센트 확인'];
  const done = CK.filter((_, i) => S.check[H.id + i]).length;
  h += '<details class="card fold"><summary><h2>숙소 체크리스트</h2><span><small>' + done + '/' + CK.length + '</small></span></summary><div class="cl">' + CK.map((t, i) => '<label class="ck"><input type="checkbox" data-ck="' + H.id + i + '"' + (S.check[H.id + i] ? ' checked' : '') + '><span>' + esc(t) + '</span></label>').join('') + '</div></details>';
  h += '<details class="card fold"><summary><h2>숙소에서 쓸 일본어</h2><span><small>' + H.phrases.length + '문장</small></span></summary>' + phraseList(H.phrases) + '</details>';
  if (H.id === STAYS_()[0].id) h += '<details class="card fold"><summary><h2>입국 서류에 적을 숙소 정보</h2></summary><p class="desc">Visit Japan Web의 "일본 내 연락처(체재지)"엔 첫날 숙소를 넣어요.</p><dl class="kv"><dt>이름</dt><dd>' + esc(H.en) + '</dd><dt>주소</dt><dd>' + esc(H.addr.en) + '</dd><dt>우편번호</dt><dd>' + esc(H.addr.zip) + '</dd><dt>전화</dt><dd>' + esc(H.tel || '') + '</dd></dl><div class="row"><button class="btn" id="vjwCopy">📋 한 번에 복사</button></div></details>';
  h += '<details class="card fold"><summary><h2>정보 출처</h2></summary><p class="desc">예약 내용(날짜·방·요금·결제·취소)은 근민이 보내 준 예약 화면·확인서 그대로예요. 바뀔 수 있으니 중요한 건 숙소에 확인하세요.</p><ul class="tips">' + H.sources.map(([t, u]) => '<li>' + (u ? '<a target="_blank" rel="noopener" href="' + esc(u) + '">' + esc(t) + '</a>' : esc(t)) + '</li>').join('') + '</ul></details>';
  h += '<div class="row wide"><button class="btn pri" data-ask="' + esc('숙소(' + H.name + ', ' + H.addr.ko + ') 근처에서 갈 만한 곳과 편의점·드럭스토어를 알려줘.') + '">✨ AI에게 숙소 근처 물어보기</button></div>';
  return h;
}
function stayCardStatus(ph, H) {
  H = H || SH();
  if (ph.k === 'today') return '<p class="alert soft">🛎️ 오늘 체크인 · ' + esc(H.short) + ' ' + H.checkin.time + '부터 (' + dur(ph.left) + ' 뒤)</p>';
  if (ph.k === 'in') return '<p class="alert soft">🌙 ' + esc(H.short) + ' ' + ph.night + '박째 · 체크아웃 ' + md(H.checkout.date) + ' ' + H.checkout.time + '</p>';
  return '<p class="alert">🧳 오늘 체크아웃 · ' + esc(H.short) + ' ' + H.checkout.time + '까지 (' + dur(ph.left) + ' 남음)</p>';
}
async function drawStayMap() {
  const box = $('#stayMap'), H = SH(); if (!box || !H) return;
  try {
    await loadLeaflet();
    if (!$('#stayMap')) return;
    box.innerHTML = '';
    const m = L.map(box, { zoomControl: false, attributionControl: true, scrollWheelZoom: false, dragging: !L.Browser.mobile, tap: false }).setView([H.lat, H.lon], 15);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(m);
    const pts = [[H.lat, H.lon]];
    stayNearby(H).slice(0, 8).forEach(x => { const p = [x.lat, x.lon]; pts.push(p); L.marker(p, { icon: L.divIcon({ className: '', html: '<span class="pin sm" style="--c:#7d8796">' + x.kind + '</span>', iconSize: [26, 26], iconAnchor: [13, 13] }) }).addTo(m).bindPopup('<b>' + esc(x.name) + '</b><br>걸어서 약 ' + walkMin(x.d) + '분'); });
    L.marker([H.lat, H.lon], { zIndexOffset: 1000, icon: L.divIcon({ className: '', html: '<span class="pin hotelpin">🏨</span>', iconSize: [36, 36], iconAnchor: [18, 18] }) }).addTo(m).bindPopup('<b>' + esc(H.name) + '</b><br>우리 숙소');
    m.fitBounds(pts, { padding: [24, 24], maxZoom: 16 });
  } catch (e) { box.innerHTML = '<p class="hint" style="padding:16px">지도를 불러오지 못했어요. 위 "지도" 버튼으로 구글 지도에서 보세요.</p>'; }
}
/* ---------- 일정: 숙소 출발·귀가 ---------- */
function stayLegHow(H, p, d, which) {
  if (H.id === 'h_view' && nearStation(p)) return which === 'start' ? ['지하철 난보쿠선 오도리 → 삿포로 1정거장 (오도리역까지 도보 5분, ¥210) · 걸어서 가면 약 17분', 18] : ['삿포로역에서 지하철 난보쿠선 1정거장 → 오도리역에서 도보 5분 (¥210) · 택시면 약 5분 ¥800~1,000', 18];
  if (H.id === 'h_hoke' && nearStation(p)) return ['삿포로역 남쪽 출구 ↔ 숙소 걸어서 약 8분 (약 570m)', 10];
  if (d < 1.6) { const m = walkMin(d); return ['걸어서 약 ' + m + '분', m]; }
  if (d < 15) { const m = Math.round(12 + d * 2.5); return [(which === 'start' ? '지하철·버스로' : '지하철·택시로') + ' 약 ' + m + '분 (택시면 더 빨라요)', m]; }
  return null;
}
function stayLegInfo(day, items, which) {
  if (!items.length) return null;
  if (which === 'start') {
    const H = stayMorning(day.date); if (!H) return null;
    const first = items[0]; if (!first || first.type === 'hotel' || !first.lat) return null;
    const p = first.ride && first.ride.from ? first.ride.from : first, d = distKm(H.lat, H.lon, p.lat, p.lon);
    if (d < 0.1) return null; // 숙소 안에서 시작하는 일정
    let r;
    if (H.id === 'h_view' && first.type === 'subway' && first.ride && /난보쿠/.test(first.ride.line || '')) r = ['삿포로역까지 갈 필요 없이 오도리역(1번 출구, 도보 5분)에서 바로 난보쿠선을 타요', 7];
    else r = stayLegHow(H, p, d, 'start');
    if (!r) return null;
    return { H, to: first, p, how: r[0], min: r[1], leave: fmt(toMin(first.time) - r[1] - 5) };
  }
  const H = stayTonight(day.date); if (!H) return null;
  const last = items[items.length - 1]; if (!last || last.type === 'hotel') return null;
  const p = last.ride && last.ride.to ? last.ride.to : last; if (!p.lat) return null;
  const startAt = toMin(last.time) + (last.ride && last.ride.min ? last.ride.min : last.type === 'food' || last.type === 'dessert' ? 60 : 45);
  const dd = distKm(p.lat, p.lon, H.lat, H.lon); if (dd < 0.1) return null; // 숙소 안에서 끝나는 일정
  const r = stayLegHow(H, p, dd, 'end'); if (!r) return null;
  return { H, from: last, p, how: r[0], min: r[1], arrive: fmt(startAt + r[1]) };
}
function stayLegHtml(day, items, which) {
  const x = stayLegInfo(day, items, which); if (!x) return '';
  if (which === 'start') return '<div class="leg"><span class="tdot sm" style="--c:#55616d">🏨</span><div><small>숙소(' + esc(x.H.short) + ')에서 출발</small><b>' + x.leave + '쯤 나가기 → ' + esc(x.to.time) + ' ' + esc(x.to.title) + '</b><em>' + esc(x.how) + '</em></div><a class="btn sm" target="_blank" rel="noopener" href="' + gdir(x.p, stayPlace(x.H)) + '">길찾기</a></div>';
  return '<div class="leg"><span class="tdot sm" style="--c:#55616d">🏨</span><div><small>숙소로 돌아가기</small><b>' + x.arrive + '쯤 도착 · ' + esc(x.H.name) + '</b><em>' + esc(x.how) + '</em></div><a class="btn sm" target="_blank" rel="noopener" href="' + gdir(stayPlace(x.H), x.p) + '">길찾기</a></div>';
}

/* ---------- 버튼 ---------- */
document.addEventListener('click', e => { const b = e.target.closest('[data-stay]'); if (b) staySel = b.dataset.stay; }, true);
document.addEventListener('click', async e => {
  const H = SH(); if (!H) return;
  if (e.target.closest('#stayCopy')) { const t = H.addr.ja + '\n' + H.ja + '\n' + H.addr.en; try { await navigator.clipboard.writeText(t); toast('주소를 복사했어요 (일본어·영어)'); } catch (er) { shareText(t); } return; }
  if (e.target.closest('#vjwCopy')) { const F = STAYS_()[0], t = F.en + '\n' + F.addr.en + '\n' + F.addr.zip + '\n' + F.tel; try { await navigator.clipboard.writeText(t); toast('복사했어요. Visit Japan Web에 붙여 넣으세요'); } catch (er) { shareText(t); } }
});
