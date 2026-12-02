/* 우리 숙소: 홈 카드 · 숙소 화면(더보기 → 우리 숙소) · 일정의 숙소 출발/귀가 안내 · 지도 표시 */
'use strict';
const SH = () => window.STAY || null;
const stayStars = n => '<span class="stars" aria-label="' + n + '성">' + '★'.repeat(n) + '</span>';
const walkMin = km => Math.max(1, Math.round(km * 1.3 * 1000 / 75)); // 길이 꺾이는 걸 감안해 1.3배, 분당 75m
const nearStation = p => distKm(p.lat, p.lon, 43.0687, 141.3508) < 0.45;
const stayPlace = () => { const H = SH(); return H ? { lat: H.lat, lon: H.lon, ja: H.ja } : null; };

/* 지금 숙소 상태: 체크인 전 / 묵는 중 / 체크아웃 날 */
function stayPhase() {
  const H = SH(); if (!H) return null;
  const t = jstDate(), m = jstMin();
  if (t < H.checkin.date) return { k: 'before', d: daysBetween(t, H.checkin.date) };
  if (t === H.checkin.date && m < toMin(H.checkin.time)) return { k: 'today', left: toMin(H.checkin.time) - m };
  if (t < H.checkout.date) return { k: 'in', night: daysBetween(H.checkin.date, t) + 1 };
  if (t === H.checkout.date && m < toMin(H.checkout.time)) return { k: 'out', left: toMin(H.checkout.time) - m };
  return { k: 'after' };
}
function cancelText() {
  const H = SH(), n = daysBetween(jstDate(), H.freeCancel);
  return md(H.freeCancel) + '(' + dayOf(H.freeCancel) + ')까지 무료 취소' + (n > 0 ? ' · D-' + n : n === 0 ? ' · 오늘까지' : ' · 기간 지남');
}

/* ---------- 홈 카드 ---------- */
function stayCardHtml() {
  const H = SH(); if (!H) return '';
  const ph = stayPhase();
  const st = /today|in|out/.test(ph.k) ? stayCardStatus(ph) : '';
  return '<section class="card stay"><div class="card-h"><h2>숙소</h2><span class="muted">예약 완료 · 현장 결제</span></div>' +
    '<button class="stay-h" data-go="more" data-arg="stay"><span class="tdot" style="--c:#55616d">🏨</span><span><b>' + esc(H.name) + '</b><small>' + stayStars(H.stars) + ' 5성 · 오도리 공원 바로 앞</small></span><span class="chev">›</span></button>' + st +
    '<div class="flt-r stay-r"><div><small>체크인</small><b>' + md(H.checkin.date) + '(' + dayOf(H.checkin.date) + ')</b><small>' + H.checkin.time + '부터</small></div><div class="flt-l stay-n">' + H.nights + '박</div><div><small>체크아웃</small><b>' + md(H.checkout.date) + '(' + dayOf(H.checkout.date) + ')</b><small>' + H.checkout.time + '까지</small></div></div>' +
    '<dl class="kv stay-kv"><dt>방</dt><dd>' + esc(H.room) + '</dd><dt>요금</dt><dd><b>' + yen(H.price.jpy) + '</b> · 약 ' + won(H.price.krw) + ' <small class="muted">(' + md(H.price.fxDate) + ' 환율)</small></dd><dt>결제</dt><dd>' + esc(H.pay) + '</dd><dt>취소</dt><dd>' + esc(cancelText()) + '</dd></dl>' +
    '<div class="row three"><button class="btn pri" data-go="more" data-arg="stay">숙소 자세히</button><a class="btn" target="_blank" rel="noopener" href="' + gdir(stayPlace(), geo.pos) + '">🧭 길찾기</a><button class="btn" data-big="' + esc(H.taxiJa) + '" data-ko="이 호텔로 가 주세요">🚕 택시용</button></div></section>';
}

/* ---------- 숙소 화면 ---------- */
function stayNearby() {
  const H = SH(), seen = new Set(), out = [];
  const add = (name, lat, lon, kind) => { if (!lat || !name) return; const key = name.replace(/\s*\(.*?\)\s*/g, '').trim(); if (seen.has(key)) return; const d = distKm(H.lat, H.lon, lat, lon); if (d > 1.6 || d < 0.05) return; seen.add(key); out.push({ name: key, d, kind, lat, lon }); };
  TRIP.days.forEach(day => dayItems(day).forEach(it => { if (it.type !== 'hotel' && !isMove(it.type)) add((it.place && it.type !== 'sight' ? it.place : it.title).replace(/^(점심|저녁|간식|야식|디저트(·쇼핑)?)\s*:\s*/, ''), it.lat, it.lon, typeOf(it.type).i); }));
  allPlaces().forEach(p => { if (p.type !== 'hotel') add(p.title, p.lat, p.lon, typeOf(p.type).i); });
  [['지하철 니시11초메역 (도자이선)', 43.0590, 141.3407, '🚇'], ['지하철 오도리역 (난보쿠·도자이·도호선)', 43.0603, 141.3544, '🚇'], ['노면전차 니시핫초메 정류장', 43.0577, 141.3437, '🚋'], ['JR 삿포로역', 43.0687, 141.3508, '🚆'], ['스스키노 (교차로)', 43.0556, 141.3530, '🌃']].forEach(x => add(x[0], x[1], x[2], x[3]));
  return out.sort((a, b) => a.d - b.d).slice(0, 12);
}
function stayDaysHtml() {
  const H = SH();
  return '<ul class="rows">' + TRIP.days.map((d, i) => {
    const items = dayItems(d), a = stayLegInfo(d, items, 'start'), b = stayLegInfo(d, items, 'end');
    let txt = '';
    if (d.date === H.checkin.date) txt = '체크인 ' + (items.find(x => x.type === 'hotel') || {}).time + ' 예정 (' + H.checkin.time + '부터 가능)';
    else if (d.date === H.checkout.date) txt = '체크아웃 ' + (items.find(x => x.type === 'hotel') || {}).time + ' 예정 (' + H.checkout.time + '까지)';
    else txt = (a ? a.leave + '쯤 나가기' : '') + (a && b ? ' · ' : '') + (b ? b.arrive + '쯤 돌아오기' : '');
    return '<li><button data-go="plan" data-arg="' + (i + 1) + '"><span class="t">' + md(d.date) + '</span><span class="w">' + esc(d.title) + '<small>' + esc(txt) + '</small></span><span class="chev">›</span></button></li>';
  }).join('') + '</ul>';
}
function stayHtml() {
  const H = SH(); if (!H) return backBar('우리 숙소') + '<p class="empty">숙소 정보가 없어요.</p>';
  const ph = stayPhase(), nightAvg = H.price.jpy / H.nights;
  let h = backBar('우리 숙소');
  h += '<div class="photo" data-wiki="' + esc(H.wiki) + '"></div>';
  h += '<section class="stay-top"><p class="kicker">🏨 예약 완료 · ' + md(H.checkin.date) + '~' + md(H.checkout.date) + ' ' + H.nights + '박</p><h2 class="stay-name">' + esc(H.name) + '</h2><p class="sub">' + esc(H.en) + ' · ' + esc(H.ja) + '</p><p class="stay-star">' + stayStars(H.stars) + ' <b>5성 호텔</b> · 오도리 공원 바로 앞</p></section>';
  if (ph.k === 'today' || ph.k === 'in' || ph.k === 'out') h += stayCardStatus(ph);
  h += '<div class="acts acts5"><a class="act" target="_blank" rel="noopener" href="' + gmap(stayPlace()) + '"><i>🗺️</i>지도</a><a class="act" target="_blank" rel="noopener" href="' + gdir(stayPlace(), geo.pos) + '"><i>🧭</i>길찾기</a><button class="act" data-big="' + esc(H.taxiJa) + '" data-ko="이 호텔로 가 주세요"><i>🚕</i>택시에<br>보여 주기</button><a class="act" href="tel:' + esc(H.tel.replace(/[^0-9+]/g, '')) + '"><i>📞</i>전화</a><button class="act" id="stayCopy"><i>📋</i>주소<br>복사</button></div>';

  h += '<section class="card"><div class="card-h"><h2>예약 내용</h2><span class="okc">● 예약 완료</span></div>' +
    '<div class="flt-r stay-r"><div><small>체크인</small><b>' + md(H.checkin.date) + '(' + dayOf(H.checkin.date) + ')</b><small>' + H.checkin.time + '부터</small></div><div class="flt-l stay-n">' + H.nights + '박</div><div><small>체크아웃</small><b>' + md(H.checkout.date) + '(' + dayOf(H.checkout.date) + ')</b><small>' + H.checkout.time + '까지</small></div></div>' +
    '<dl class="kv"><dt>호텔</dt><dd>' + esc(H.name) + '</dd><dt>등급</dt><dd>' + stayStars(H.stars) + ' 5성</dd><dt>방</dt><dd>' + esc(H.room) + '</dd><dt>인원</dt><dd>' + esc(H.guests) + '</dd>' +
    '<dt>요금 (4박 합계)</dt><dd><b class="big-num">' + yen(H.price.jpy) + '</b><br>약 ' + won(H.price.krw) + ' <small class="muted">(' + H.price.fxDate.replace(/-/g, '.') + ' 환율 기준)</small><br><small class="muted">1박 평균 ' + yen(nightAvg) + ' · 1인 ' + yen(H.price.jpy / 2) + ' · 오늘 환율로 약 ' + won(H.price.jpy * rate) + '</small></dd>' +
    '<dt>세금·수수료</dt><dd>총액에 포함 · ' + won(H.price.taxKrw) + '<br><small class="muted">부가가치세 ' + won(H.price.vatKrw) + ' + 숙소 서비스 요금 ' + won(H.price.svcKrw) + '</small></dd>' +
    '<dt>예약한 곳</dt><dd>' + esc(H.via) + '<br><small class="muted">예약번호·PIN은 부킹닷컴 앱의 예약 화면에서 확인해요.</small></dd>' +
    '<dt>결제</dt><dd>' + esc(H.pay) + '<br><small class="muted">지금은 낸 돈이 없어요. 호텔에서 엔화로 결제돼요.</small></dd>' +
    '<dt>무료 취소</dt><dd>' + esc(cancelText()) + '</dd>' +
    '<dt>주소</dt><dd>' + esc(H.addr.ko) + '<br><small class="muted">' + esc(H.addr.en) + '<br>〒' + esc(H.addr.zip) + ' ' + esc(H.addr.ja) + '</small></dd>' +
    '<dt>전화</dt><dd><a href="tel:' + esc(H.tel.replace(/[^0-9+]/g, '')) + '">' + esc(H.tel) + '</a> <small class="muted">(호텔 직통 · 한국 휴대폰 로밍으로도 걸려요)</small></dd></dl></section>';

  h += '<section class="card"><div class="card-h"><h2>이런 점이 좋아요</h2></div><ul class="pros">' + H.pros.map(([i, t, d]) => '<li><span class="pi">' + i + '</span><span><b>' + esc(t) + '</b><small>' + esc(d) + '</small></span></li>').join('') + '</ul></section>';

  h += '<section class="card"><div class="card-h"><h2>위치</h2><span class="muted">걸어서 갈 수 있는 곳</span></div><div id="stayMap" class="stay-map"><p class="hint" style="padding:16px">지도를 불러오는 중…</p></div>' +
    '<ul class="rows near">' + stayNearby().map(x => '<li><div><span class="t">' + x.kind + '</span><span class="w">' + esc(x.name) + '</span><b>' + (x.d < 1 ? Math.round(x.d * 100) * 10 + 'm' : x.d.toFixed(1) + 'km') + ' <small class="muted">· 걸어서 ' + walkMin(x.d) + '분</small></b></div></li>').join('') + '</ul><p class="hint">직선거리로 계산한 어림값이에요. 눈길이면 조금 더 걸려요.</p></section>';

  h += '<section class="card"><div class="card-h"><h2>가는 법</h2></div><ul class="rows acc">' + H.access.map(a => '<li><div><span class="w"><b>' + esc(a.t) + '</b><small>' + esc(a.d) + '</small></span></div></li>').join('') + '</ul><div class="row wide"><a class="btn" target="_blank" rel="noopener" href="' + gdir(stayPlace(), { lat: 42.7926, lon: 141.6812 }) + '">✈️ 공항 → 호텔 경로</a><a class="btn" target="_blank" rel="noopener" href="' + gdir(stayPlace(), { lat: 43.0687, lon: 141.3508 }) + '">🚆 삿포로역 → 호텔</a></div></section>';

  h += '<details class="card fold" open><summary><h2>날짜별 숙소 나가고 들어오는 시각</h2></summary>' + stayDaysHtml() + '<p class="hint">일정 기준 어림값이에요. 일정 탭 맨 위·맨 아래에도 숙소 출발·귀가 안내가 떠요.</p></details>';

  h += '<details class="card fold"><summary><h2>호텔 시설</h2></summary><dl class="kv">' + H.facilities.map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join('') + '</dl></details>';

  h += '<details class="card fold" open><summary><h2>미리 알아 둘 것</h2></summary><ul class="tips">' + H.cautions.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul></details>';

  const CK = ['예약 확인 메일·화면 캡처 (인터넷 안 될 때 보여 주기)', '현장 결제용 카드 (해외 결제 되는지 확인)', '여권 (체크인 때 보여 줘요)', '첫날 공항 → 호텔 가는 법 한 번 보기', '방 건조하면 프런트에서 가습기 빌리기', '여권·현금은 방 금고에', '체크아웃 전 금고·냉장고·충전기·콘센트 확인', '체크아웃 뒤 짐은 무료 로커에 맡기고 다니기'];
  const done = CK.filter((_, i) => S.check['stay' + i]).length;
  h += '<details class="card fold"><summary><h2>숙소 체크리스트</h2><span><small>' + done + '/' + CK.length + '</small></span></summary><div class="cl">' + CK.map((t, i) => '<label class="ck"><input type="checkbox" data-ck="stay' + i + '"' + (S.check['stay' + i] ? ' checked' : '') + '><span>' + esc(t) + '</span></label>').join('') + '</div></details>';

  h += '<details class="card fold"><summary><h2>호텔에서 쓸 일본어</h2><span><small>' + H.phrases.length + '문장</small></span></summary>' + phraseList(H.phrases) + '</details>';

  h += '<details class="card fold"><summary><h2>입국 서류에 적을 숙소 정보</h2></summary><p class="desc">Visit Japan Web의 "일본 내 연락처(체재지)"에 이렇게 넣으면 돼요.</p><dl class="kv"><dt>이름</dt><dd>' + esc(H.en) + '</dd><dt>주소</dt><dd>' + esc(H.addr.en) + '</dd><dt>우편번호</dt><dd>' + esc(H.addr.zip) + '</dd><dt>전화</dt><dd>' + esc(H.tel) + '</dd></dl><div class="row"><button class="btn" id="vjwCopy">📋 한 번에 복사</button></div></details>';

  h += '<details class="card fold"><summary><h2>정보 출처</h2></summary><p class="desc">예약 내용(날짜·방·요금·결제·취소·등급)은 근민이 알려 준 그대로예요. 호텔 특징·시설·거리는 아래 예약 사이트 소개와 후기를 정리했어요 (2026.12.2 확인). 바뀔 수 있으니 중요한 건 호텔에 확인하세요.</p><ul class="tips">' + H.sources.map(([t, u]) => '<li><a target="_blank" rel="noopener" href="' + esc(u) + '">' + esc(t) + '</a></li>').join('') + '</ul></details>';

  h += '<div class="row wide"><button class="btn pri" data-ask="' + esc('우리 숙소(' + H.name + ', ' + H.addr.ko + ') 근처에서 밤에 갈 만한 곳과 편의점·드럭스토어를 알려줘.') + '">✨ AI에게 숙소 근처 물어보기</button></div>';
  return h;
}
function stayCardStatus(ph) {
  const H = SH();
  if (ph.k === 'today') return '<p class="alert soft">🛎️ 오늘 체크인 · ' + H.checkin.time + '부터 (' + dur(ph.left) + ' 뒤)</p>';
  if (ph.k === 'in') return '<p class="alert soft">🌙 ' + ph.night + '박째 · 체크아웃 ' + md(H.checkout.date) + ' ' + H.checkout.time + '</p>';
  return '<p class="alert">🧳 오늘 체크아웃 · ' + H.checkout.time + '까지 (' + dur(ph.left) + ' 남음)</p>';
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
    stayNearby().slice(0, 8).forEach(x => { const p = [x.lat, x.lon]; pts.push(p); L.marker(p, { icon: L.divIcon({ className: '', html: '<span class="pin sm" style="--c:#7d8796">' + x.kind + '</span>', iconSize: [26, 26], iconAnchor: [13, 13] }) }).addTo(m).bindPopup('<b>' + esc(x.name) + '</b><br>걸어서 약 ' + walkMin(x.d) + '분'); });
    L.marker([H.lat, H.lon], { zIndexOffset: 1000, icon: L.divIcon({ className: '', html: '<span class="pin hotelpin">🏨</span>', iconSize: [36, 36], iconAnchor: [18, 18] }) }).addTo(m).bindPopup('<b>' + esc(H.name) + '</b><br>우리 숙소');
    m.fitBounds(pts, { padding: [24, 24], maxZoom: 16 });
  } catch (e) { box.innerHTML = '<p class="hint" style="padding:16px">지도를 불러오지 못했어요. 위 "지도" 버튼으로 구글 지도에서 보세요.</p>'; }
}
/* ---------- 일정: 숙소 출발·귀가 ---------- */
function stayLegInfo(day, items, which) {
  const H = SH(); if (!H || !items.length) return null;
  if (day.date < H.checkin.date || day.date > H.checkout.date) return null;
  if (which === 'start') {
    if (day.date === H.checkin.date) return null;
    const first = items[0]; if (!first || first.type === 'hotel' || !first.lat) return null;
    const p = first.ride && first.ride.from ? first.ride.from : first, d = distKm(H.lat, H.lon, p.lat, p.lon);
    let how, min;
    if (first.type === 'subway' && first.ride && /난보쿠/.test(first.ride.line || '')) { how = '삿포로역까지 갈 필요 없이 오도리역(1번 출구, 도보 5분)에서 바로 난보쿠선 마코마나이 방면을 타요'; min = 7; }
    else if (nearStation(p)) { how = '지하철 난보쿠선 오도리 → 삿포로 1정거장 (오도리역까지 도보 5분, ¥210) · 걸어서 가면 약 17분'; min = 18; }
    else if (d < 1.6) { min = walkMin(d); how = '걸어서 약 ' + min + '분'; }
    else if (d < 15) { min = Math.round(12 + d * 2.5); how = '지하철·버스로 약 ' + min + '분 (택시면 더 빨라요)'; }
    else return null;
    return { to: first, p, how, min, leave: fmt(toMin(first.time) - min - 5) };
  }
  if (day.date === H.checkout.date) return null;
  const last = items[items.length - 1]; if (!last || last.type === 'hotel') return null;
  const p = last.ride && last.ride.to ? last.ride.to : last; if (!p.lat) return null;
  const startAt = toMin(last.time) + (last.ride && last.ride.min ? last.ride.min : last.type === 'food' || last.type === 'dessert' ? 60 : 45);
  const d = distKm(p.lat, p.lon, H.lat, H.lon);
  let how, min;
  if (nearStation(p)) { how = '삿포로역에서 지하철 난보쿠선 1정거장 → 오도리역에서 도보 5분 (¥210) · 택시면 약 5분 ¥800~1,000'; min = 18; }
  else if (d < 1.6) { min = walkMin(d); how = '걸어서 약 ' + min + '분'; }
  else if (d < 15) { min = Math.round(12 + d * 2.5); how = '지하철·택시로 약 ' + min + '분'; }
  else return null;
  return { from: last, p, how, min, arrive: fmt(startAt + min) };
}
function stayLegHtml(day, items, which) {
  const H = SH(), x = stayLegInfo(day, items, which); if (!x) return '';
  if (which === 'start') return '<div class="leg"><span class="tdot sm" style="--c:#55616d">🏨</span><div><small>숙소에서 출발</small><b>' + x.leave + '쯤 나가기 → ' + esc(x.to.time) + ' ' + esc(x.to.title) + '</b><em>' + esc(x.how) + '</em></div><a class="btn sm" target="_blank" rel="noopener" href="' + gdir(x.p, stayPlace()) + '">길찾기</a></div>';
  return '<div class="leg"><span class="tdot sm" style="--c:#55616d">🏨</span><div><small>숙소로 돌아가기</small><b>' + x.arrive + '쯤 도착 · ' + esc(H.name) + '</b><em>' + esc(x.how) + '</em></div><a class="btn sm" target="_blank" rel="noopener" href="' + gdir(stayPlace(), x.p) + '">길찾기</a></div>';
}

/* ---------- 버튼 ---------- */
document.addEventListener('click', async e => {
  const H = SH(); if (!H) return;
  if (e.target.closest('#stayCopy')) { try { await navigator.clipboard.writeText(H.addr.ja + '\n' + H.ja + '\n' + H.addr.en); toast('주소를 복사했어요 (일본어·영어)'); } catch (er) { shareText(H.addr.ja + '\n' + H.ja + '\n' + H.addr.en); } return; }
  if (e.target.closest('#vjwCopy')) { const t = H.en + '\n' + H.addr.en + '\n' + H.addr.zip + '\n' + H.tel; try { await navigator.clipboard.writeText(t); toast('복사했어요. Visit Japan Web에 붙여 넣으세요'); } catch (er) { shareText(t); } }
});
