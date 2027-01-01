/* 더보기: 가볼 곳 · 지갑 · 체크리스트 · 일본어 · 여행 정보 · 비상 · 설정 */
'use strict';
const MORE = [
  ['stay', '🏨', '우리 숙소', '뷰 호텔 2박 · 하나모미지 · 호케 클럽 · 예약 내용 · 가는 법'],
  ['places', '🧭', '가볼 곳', '일정에 없지만 넣을 만한 곳 60여 곳'],
  ['wallet', '💴', '지갑', '환율 · 미리 결제 · 지출 기록 · 정산'],
  ['check', '✅', '체크리스트', '출발 전 할 일 · 짐 · 먹킷리스트'],
  ['hana', '♨️', '하나모미지 서비스 확인 문장', '전세탕·니시키 차액이 청구되면 보여 줄 일본어'],
  ['talk', '🎙️', '실시간 통역기', '한국어 ↔ 일본어 · 마이크 따로 · 소리로 읽어 줌'],
  ['ja', '🗣️', '일본어', '장소별 문장 · 하나모미지 보상 · 비밀 카레 · 읽어 주기'],
  ['info', '📖', '여행 정보', '교통 · 온천 매너 · 쇼핑 · 입국 등'],
  ['sos', '🆘', '비상 연락처', '경찰 · 구급 · 영사관 · 보험'],
  ['set', '⚙️', '설정', 'AI 연결 · 글씨 크기 · 백업']
];
const hanaCompHtml = () => '<section class="card"><p class="desc">12/26 호텔 메일: <b>요리 업그레이드와 전세탕을 서비스</b>로 해 준다고 했어요. 기본 저녁(시오리)은 이미 낸 숙박비에 들어 있고, 서비스는 <b>니시키로 올린 차액(원래 2인 ¥7,000)</b>과 <b>전세탕 덴노유(원래 ¥2,200)</b>예요. 입탕세·숙박세(약 ¥1,100)만 내면 돼요. 체크인 때 먼저 확인하고, 체크아웃 때 청구되면 상황에 맞는 문장을 누르세요. 메일 화면도 같이 보여 주면 좋아요.</p></section><section class="card">' + phraseList(SPOT_JA.hanacomp.list) + '</section>';
const backBar = t => '<div class="back"><button data-go="more" aria-label="뒤로">‹ 더보기</button><h1>' + t + '</h1></div>';
let placeFilter = 'all', jaQ = '', infoQ = '';

/* ---------- 가볼 곳 ---------- */
function placeOpen(p) { return p.hours ? openState(p.hours, jstMin(), tripPhase() === 'during' ? jstDate() : TRIP.start) : null; }
function placesHtml() {
  const groups = window.PLACES || [], f = placeFilter;
  let h = backBar('가볼 곳') + '<div class="filters">' + [['all', '전체'], ['fav', '★ 찜'], ['open', '지금 영업 중'], ['food', '먹거리'], ['sight', '구경'], ['hotel', '숙소']].map(([k, t]) => '<button data-pf="' + k + '" class="' + (f === k ? 'on' : '') + '">' + t + '</button>').join('') + '</div>';
  let n = 0;
  groups.forEach(g => {
    const items = g.items.filter(p => f === 'all' || (f === 'fav' && S.fav[p.id]) || (f === 'open' && (placeOpen(p) || {}).open) || (f === 'food' && /food|dessert/.test(p.type)) || (f === 'sight' && /sight|activity|onsen|shop/.test(p.type)) || (f === 'hotel' && p.type === 'hotel'));
    if (!items.length) return;
    n += items.length;
    h += '<h2 class="gh">' + esc(g.g) + '</h2><ul class="plist">' + items.map(p => { const T = typeOf(p.type), os = placeOpen(p); return '<li><button data-place="' + esc(p.id) + '"><span class="tdot" style="--c:' + T.c + '">' + T.i + '</span><span class="pc"><b>' + esc(p.title) + (S.fav[p.id] ? ' <i class="star">★</i>' : '') + (S.hotel === p.id ? ' <i class="tag">우리 숙소</i>' : '') + '</b><em>' + esc(p.sub || '') + '</em>' + (os ? '<span class="chips">' + chip(esc(os.txt), os.unk ? 'dim' : os.open ? 'ok' : 'no') + '</span>' : '') + '</span><span class="chev">›</span></button></li>'; }).join('') + '</ul>';
  });
  if (!n) h += '<p class="empty">' + (f === 'fav' ? '아직 찜한 곳이 없어요. 장소를 열고 ★ 찜을 눌러 보세요.' : '해당하는 곳이 없어요.') + '</p>';
  return h;
}
function openPlace(id) {
  if (window.STAYS && stayById(id)) { staySel = id; closeSheet(); go('more', 'stay'); return; }
  const p0 = placeById(id); if (!p0) return;
  const p = Object.assign({}, p0, { ja: (window.JA || {})[id], cost: (window.COST || {})[id] }), T = typeOf(p.type), os = placeOpen(p);
  const cs = [];
  if (os) cs.push(chip('지금 ' + esc(os.txt), os.unk ? 'dim' : os.open ? 'ok' : 'no'));
  if (p.hours) cs.push(chip('🕘 ' + esc(hoursText(p.hours))));
  if (p.cost > 0) cs.push(chip('1인 약 ' + yen(p.cost)));
  if (p.check) cs.push(chip('가기 전에 다시 확인하세요', 'dim'));
  const body = openSheet((p.wiki ? '<div class="photo" data-wiki="' + esc(p.wiki) + '"></div>' : '') + '<p class="kicker" style="color:' + T.c + '">' + T.i + ' ' + T.k + '</p><h2>' + esc(p.title) + '</h2>' + (p.sub ? '<p class="sub">' + esc(p.sub) + '</p>' : '') + (cs.length ? '<div class="chips">' + cs.join('') + '</div>' : '') + (p.desc ? '<p class="desc">' + esc(p.desc) + '</p>' : '') + (p.hours ? verifyHtml(p.hours.v, '영업시간') : '') + actionRow(p) +
    '<div class="row wide"><button class="btn" id="favBtn">' + (S.fav[id] ? '★ 찜 해제' : '☆ 찜하기') + '</button>' + (p.type === 'hotel' ? '<button class="btn pri" id="hotelBtn">' + (S.hotel === id ? '우리 숙소 해제' : '우리 숙소로 정하기') + '</button>' : '') + '<button class="btn" data-ask="' + esc(p.title + '에 대해 알려줘. 우리 일정 중 언제 가면 좋을지도 추천해줘.') + '">✨ AI에게 물어보기</button></div>' +
    (p.type === 'hotel' ? '' : '<section class="box"><h3>일정에 추가</h3><form id="addPlace" class="inl"><select name="day">' + TRIP.days.map((d, i) => '<option value="' + i + '"' + (i === curDay ? ' selected' : '') + '>' + (i + 1) + '일차 ' + md(d.date) + '</option>').join('') + '</select><input name="time" type="time" value="15:00" required><button class="btn pri">추가</button></form></section>') + phrasesHtml(p));
  body.dataset.pid = id;
}

/* ---------- 지갑 ---------- */
function setFx(v) { if (v == null || v === FX_DEFAULT) delete S.ui.fx100; else S.ui.fx100 = v; save(); toast('¥100 = ' + (v || FX_DEFAULT) + '원으로 모든 금액을 다시 계산해요'); setTimeout(() => location.reload(), 600); }
const EX_CATS = ['식비', '디저트·간식', '교통', '입장료·체험', '쇼핑', '숙소', '기타'];
function settle() {
  const sp = S.exp.filter(e => e.split !== false), paid = { 근민: 0, 호원: 0 };
  sp.forEach(e => { paid[e.who === '호원' ? '호원' : '근민'] += e.jpy; });
  const diff = (paid.근민 - paid.호원) / 2;
  return { paid, diff, n: sp.length };
}
function walletHtml() {
  const pre = prepaidTotal(), est = TRIP.days.reduce((a, d) => a + dayEstimate(d), 0), spent = expSum(), st = settle();
  let h = backBar('지갑');
  h += '<section class="card"><div class="card-h"><h2>환율 계산기</h2><span class="muted">' + fxTxt() + '</span></div><div class="fx"><label><span>엔 ¥</span><input id="fxY" type="number" inputmode="numeric" placeholder="1000"></label><span class="eq">=</span><label><span>원 ₩</span><input id="fxW" type="number" inputmode="numeric" placeholder="' + Math.round(rate * 1000) + '"></label></div><p class="hint">' + fxTxt() + '으로 계산해요.</p>' +
    '<div class="fxset"><b>앱 전체 환율</b><p class="desc">앱의 모든 원화 금액은 이 값으로 계산해요. 바꾸면 전부 한 번에 바뀌어요.</p><form id="fxForm" class="inl"><span>¥100 =</span><input name="fx" type="number" inputmode="decimal" step="0.1" min="100" max="3000" value="' + Math.round(rate * 1000) / 10 + '" required><span>원</span><button class="btn pri">적용</button></form><div class="row wide">' + (S.ui.fx100 ? '<button class="btn" id="fxReset">기본값 820원으로</button>' : '') + '</div></div>' +
    '</section>';

  const ons = stayOnsiteJpy() + ONSITE_EXTRA_JPY, cs = costSum();
  h += '<section class="card"><div class="card-h"><h2>전체 경비 한눈에</h2></div><div class="stat3"><div><small>합계 (2인)</small><b>' + won(cs.total) + '</b><em>1인 약 ' + won(cs.total / 2) + ' · 결제내역 엑셀과 같은 계산</em></div><div><small>① 미리 결제</small><b>' + won(pre) + '</b><em>항공·보험·숙소 2곳·버스</em></div><div><small>② 숙소 현장 결제</small><b>' + yen(ons) + '</b><em>약 ' + won(cs.stay) + '</em></div><div><small>③ 현지 예상 (날짜별)</small><b>' + yen(est) + '</b><em>약 ' + won(cs.days) + '</em></div><div><small>④ 패스·eSIM·쇼핑</small><b>' + won(cs.later) + '</b><em>JR 패스 ¥22,000 포함</em></div></div><p class="hint">①+②+③+④ = 합계. 원화는 전부 ' + fxTxt() + '으로 계산해요.</p>' +
    (() => { const G = costGroups(); return '<h3 class="dh">엑셀 결제내역과 같은 나눔 <span>' + won(G.total) + '</span></h3>' + G.g.map((x, i) => '<details class="fold in cg"><summary><h3>' + ['✅', '🗓️', '🧮'][i] + ' ' + esc(x.t) + ' <small>' + x.items.length + '개</small></h3><span><b>' + won(x.sum) + '</b></span></summary><ul class="rows sm">' + x.items.map(it => '<li><div><span class="w">' + esc(it.t) + '<small class="nokrw">' + esc(it.d) + '</small></span><b>' + won(it.krw) + '</b></div></li>').join('') + '</ul><p class="hint">합계 ' + won(x.sum) + ' · 1인 약 ' + won(x.sum / 2) + '</p></details>').join(''); })() +
    '<details class="fold in"><summary><h3>숙소 3곳 (모두 예약 완료)</h3><span><b>' + won(stayTotalKrw()) + '</b></span></summary><ul class="rows">' + STAYS.map(s => '<li><button data-go="more" data-arg="stay" data-stay="' + s.id + '"><span class="w">' + esc(s.name) + '<small>' + stayRange(s) + ' · ' + esc(s.via) + ' · ' + (s.price.paid ? '결제 완료' : '체크인 때 현장 결제 ' + yen(s.price.jpy)) + '</small></span><b>' + won(s.price.krw) + '</b></button></li>').join('') + '</ul><p class="hint">숙박비 합계 ' + won(stayTotalKrw()) + ' (뷰 호텔은 ¥32,448을 ' + fxTxt() + '으로 환산). 현장 추가: ' + esc(PREPAID.onsite.map(o => o.t + ' ' + yen(o.jpy)).join(', ')) + '</p></details>' +
    (PREPAID.share ? (() => { const sh = PREPAID.share, all = sh.rows.reduce((a, r) => a + r.total, 0); return '<details class="fold in share"><summary><h3>각자 부담한 돈 <small class="muted">(대략)</small></h3><span><b>' + won(all) + '</b></span></summary><ul class="rows sm">' + sh.rows.map(r => '<li><div><span class="w">' + esc(r.who) + ' <small>' + Math.round(r.total / all * 100) + '%</small><small>' + r.parts.map(p => esc(p[0]) + ' ' + won(p[1])).join(' · ') + '</small></span><b>' + won(r.total) + '</b></div></li>').join('') + '</ul><p class="hint">' + sh.notes.map(esc).join(' ') + ' 러프한 참고용 수치예요.</p></details>'; })() : '') +
    '<div class="xlsx-dl"><button class="btn pri" id="xlsxDl">📥 결제내역 엑셀 받기</button><small>최신 결제내역 + 이 휴대폰에 기록한 지출이 합쳐져요. 초대 링크로 연결된 휴대폰이면 결제 증빙 사진도 \'증빙 사진\' 시트로 들어가요.</small></div>' +
    '<details class="fold in"><summary><h3>미리 결제한 내역</h3><span><b>' + won(pre) + '</b></span></summary><ul class="rows">' + PREPAID.rows.map(r => '<li><div><span class="w">' + esc(r.t) + '<small>' + esc(r.d) + (r.cat === '숙소' ? '' : ' · ' + won(r.unit) + ' × ' + r.n + '명') + '</small></span><b>' + won(r.unit * r.n) + '</b></div></li>').join('') + '</ul><p class="hint">' + md(PREPAID.asOf) + ' 기준 · 전부 결제 완료. 아직 결제 전: ' + esc(PREPAID.todo.join(', ')) + '</p></details>' +
    '<details class="fold in" open><summary><h3>날짜별 현지 예상</h3><span><b>' + yen(est) + '</b><small class="krw"> (약 ' + won(cs.days) + ')</small></span></summary><ul class="rows">' + TRIP.days.map((d, i) => { const e = dayEstimate(d), a = expSum(d.date); return '<li><button data-go="plan" data-arg="' + (i + 1) + '"><span class="t">' + md(d.date) + '</span><span class="w">' + esc(d.title) + (a ? '<small>실제 ' + yen(a) + '</small>' : '') + '</span><b>' + yen(e) + '</b></button></li>'; }).join('') + '</ul><p class="hint">두 사람 합계, JR 패스·쇼핑·숙박비 제외(위에 따로). 어림값이에요.</p></details></section>';
  h += evCardHtml();

  h += '<section class="card"><div class="card-h"><h2>지출 기록</h2><span class="muted">합계 ' + yen(spent) + '</span></div><form id="exForm" class="form"><div class="inl"><span class="yen">¥</span><input name="jpy" type="number" inputmode="numeric" placeholder="금액" required><select name="cat">' + EX_CATS.map(c => '<option>' + c + '</option>').join('') + '</select></div><input name="t" maxlength="40" placeholder="어디서 (예: 다루마 징기스칸)"><div class="inl"><select name="who" aria-label="누가 냈나요">' + ['근민', '호원'].map(w => '<option' + (S.lastWho === w ? ' selected' : '') + '>' + w + '</option>').join('') + '</select><select name="pay" aria-label="결제 수단">' + ['현금', '카드'].map(w => '<option' + (S.lastPay === w ? ' selected' : '') + '>' + w + '</option>').join('') + '</select><label class="ck sm"><input type="checkbox" name="split" checked><span>반반</span></label><button class="btn pri">기록</button></div></form>';
  if (S.exp.length) {
    const byDate = {}; S.exp.forEach(e => (byDate[e.d] = byDate[e.d] || []).push(e));
    h += Object.keys(byDate).sort().reverse().map(d => '<h3 class="dh">' + md(d) + '(' + dayOf(d) + ') <span>' + yen(byDate[d].reduce((a, e) => a + e.jpy, 0)) + '</span></h3><ul class="rows">' + byDate[d].map(e => '<li><div><span class="w">' + esc(e.t || e.cat) + '<small>' + esc(e.cat) + ' · ' + esc(e.who || '') + ' · ' + esc(e.pay || '') + (e.split === false ? ' · 각자' : '') + '</small></span><b>' + yen(e.jpy) + '</b><button class="x" data-exdel="' + esc(e.id) + '" aria-label="지우기">✕</button></div></li>').join('') + '</ul>').join('');
    h += '<div class="settle"><b>정산</b><span>근민 ' + yen(st.paid.근민) + ' · 호원 ' + yen(st.paid.호원) + ' 냈어요 (반반 ' + st.n + '건)</span><strong>' + (Math.abs(st.diff) < 1 ? '딱 맞아요' : (st.diff > 0 ? '호원 → 근민 ' : '근민 → 호원 ') + yen(Math.abs(st.diff)) + ' (약 ' + won(Math.abs(st.diff) * rate) + ')') + '</strong></div><div class="row wide"><button class="btn" id="exCsv">엑셀용 파일(CSV) 저장</button><button class="btn" id="exShare">정산 내역 보내기</button></div>';
  } else h += '<p class="empty">아직 기록이 없어요. 일정을 눌러 상세 화면에서도 바로 적을 수 있어요.</p>';
  h += '</section>';
  return h;
}

/* ---------- 체크리스트 ---------- */
function checkHtml() {
  const today = jstDate(), due = dueLeft();
  let h = backBar('체크리스트');
  if (today <= TRIP.end && due.length) h += '<section class="card"><div class="card-h"><h2>날짜순 할 일</h2><span class="muted">남은 ' + due.length + '개</span></div><div class="cl">' + due.map(x => { const n = daysBetween(today, x.d); return '<label class="ck"><input type="checkbox" data-ck="' + x.key + '"><span>' + esc(x.t) + '<small class="' + (n <= 7 ? 'hot' : '') + '">' + md(x.d) + '까지 · ' + (n < 0 ? (-n) + '일 지남' : n === 0 ? '오늘' : 'D-' + n) + (x.note ? ' · ' + esc(x.note) : '') + '</small></span></label>'; }).join('') + '</div></section>';
  h += Object.entries(CHECKS).map(([k, c]) => { const done = c.items.filter((_, i) => S.check[k + i]).length; return '<details class="card fold"' + (k === 'pack' ? ' open' : '') + '><summary><h2>' + c.t + '</h2><span><small>' + done + '/' + c.items.length + '</small></span></summary><div class="cl">' + c.items.map((t, i) => '<label class="ck"><input type="checkbox" data-ck="' + k + i + '"' + (S.check[k + i] ? ' checked' : '') + '><span>' + esc(t) + '</span></label>').join('') + '</div></details>'; }).join('');
  return h;
}

/* ---------- 일본어 ---------- */
function jaHtml() {
  const G = window.SPOT_JA || {}, q = jaQ.trim();
  let h = backBar('일본어') + '<input class="search" id="jaQ" type="search" placeholder="문장 찾기 (예: 화장실, 얼마, 추천)" value="' + esc(jaQ) + '"><p class="hint">문장을 누르면 일본어로 읽어 줘요. 한 번 더 누르면 천천히. "크게"는 상대에게 화면을 보여 줄 때 쓰세요.</p><div id="jaList">';
  if (q) {
    const hit = Object.values(G).flatMap(g => g.list).filter(p => p.join(' ').includes(q));
    h += hit.length ? phraseList(hit) : '<p class="empty">찾는 문장이 없어요. AI 탭에서 "○○ 일본어로 뭐라고 해?"라고 물어보세요.</p>';
  } else h += Object.keys(G).map(k => '<details class="card fold"><summary><h2>' + esc(G[k].name) + '</h2><span><small>' + G[k].list.length + '문장</small></span></summary>' + phraseList(G[k].list) + '</details>').join('');
  return h + '</div><div class="row wide"><button class="btn" data-go="more" data-arg="info">더 많은 표현 (여행 정보)</button><button class="btn pri" data-ask="">✨ AI에게 번역 부탁하기</button></div>';
}

/* ---------- 여행 정보 (info.js 를 접이식으로) ---------- */
let infoSecs = null;
function infoSections() {
  if (infoSecs) return infoSecs;
  const d = document.createElement('div'); d.innerHTML = window.INFO_HTML || '';
  infoSecs = []; let cur = null;
  Array.from(d.childNodes).forEach(n => {
    if (n.nodeType === 1 && n.tagName === 'H3') { cur = { t: n.textContent.trim(), html: '' }; infoSecs.push(cur); }
    else if (cur && n.nodeType === 1 && n.tagName !== 'H2') { if (n.querySelector && n.querySelector('#sayq')) return; cur.html += n.outerHTML; }
  });
  infoSecs.forEach(s => { s.text = (s.t + ' ' + s.html.replace(/<[^>]+>/g, ' ')).toLowerCase(); });
  return infoSecs;
}
function infoHtml(only) {
  const q = infoQ.trim().toLowerCase();
  const secs = infoSections().filter(s => only ? only.test(s.t) : !q || s.text.includes(q));
  return secs.length ? secs.map(s => '<details class="card fold info"' + (only || (q && secs.length <= 3) ? ' open' : '') + '><summary><h2>' + esc(s.t) + '</h2></summary><div class="infob">' + s.html + '</div></details>').join('') : '<p class="empty">찾는 내용이 없어요.</p>';
}

/* ---------- 설정 ---------- */
function setHtml() {
  const ai = aiStatus();
  return backBar('설정') +
    '<section class="card"><div class="card-h"><h2>AI 도우미</h2><span class="' + (ai.ok ? 'okc' : 'muted') + '">' + (ai.ok ? '● 연결됨' : '연결 안 됨') + '</span></div>' +
    (ai.ok ? '<p class="desc">모델: <b>' + esc(ai.model || '자동 선택 (gpt-6.2-sol 계열)') + '</b></p><div class="row wide"><button class="btn" id="aiModelBtn">모델 바꾸기</button><button class="btn" id="aiClear">대화 지우기</button><button class="btn danger" id="aiOut">연결 끊기</button></div>' :
      '<p class="desc">근민이 보낸 초대 링크로 열면 자동으로 연결돼요. 초대 코드를 직접 넣어도 돼요.</p><form id="aiCodeForm" class="inl"><input name="code" placeholder="초대 코드 또는 OpenAI API 키" autocomplete="off" required><button class="btn pri">연결</button></form>') + '</section>' +
    (ls.get('ai.code') ? '<section class="card"><div class="card-h"><h2>초대 링크</h2></div><p class="desc">이 링크 하나를 모두에게 보내 주세요. 열면 코드 입력 없이 연결되고, 누구 휴대폰인지 고르면 끝이에요. 근민·호원을 고르면 위치 공유가 바로 켜져요(위치 허락은 처음 한 번).</p><div class="row wide"><button class="btn" data-invite="">초대 링크 복사</button></div><p class="hint">⚠ 주소창의 #ai 주소에는 코드가 없어서 보내도 연결이 안 돼요.</p></section>' : '') +
    '<section class="card"><div class="card-h"><h2>이 휴대폰은 누구 건가요</h2></div><div class="seg">' + [['', '가족 (보기만)'], ['gm', '근민'], ['hw', '호원']].map(([k, t]) => '<button data-me="' + k + '" class="' + ((S.ui.me || '') === k ? 'on' : '') + '">' + t + '</button>').join('') + '</div><p class="hint">근민·호원으로 고르면 홈 화면에서 "내 위치 가족과 공유하기"를 켤 수 있어요. 가족은 홈 화면이나 AI에게 물어서 두 사람 위치를 볼 수 있어요.</p></section>' +
    '<section class="card"><div class="card-h"><h2>화면</h2></div><p class="lbl">글씨 크기</p><div class="seg">' + [['m', '보통'], ['l', '크게'], ['xl', '아주 크게']].map(([k, t]) => '<button data-setfont="' + k + '" class="' + ((S.ui.font || 'm') === k ? 'on' : '') + '">' + t + '</button>').join('') + '</div><p class="lbl">밝기</p><div class="seg">' + [['auto', '자동'], ['light', '밝게'], ['dark', '어둡게']].map(([k, t]) => '<button data-settheme="' + k + '" class="' + ((S.ui.theme || 'auto') === k ? 'on' : '') + '">' + t + '</button>').join('') + '</div></section>' +
    '<section class="card"><div class="card-h"><h2>여행 중 화면 미리 보기</h2></div><p class="desc">여행 날짜가 되면 홈 화면에 "지금·다음 일정"이 자동으로 떠요. 어떻게 보이는지 미리 볼 수 있어요.</p>' + (PREVIEW ? '<button class="btn pri" id="pvOff">미리 보기 끄기</button>' : '<form id="pvForm" class="inl"><select name="d">' + TRIP.days.map((d, i) => '<option value="' + d.date + '">' + (i + 1) + '일차 ' + md(d.date) + '</option>').join('') + '</select><input name="t" type="time" value="13:00"><button class="btn">미리 보기</button></form>') + '</section>' +
    '<section class="card"><div class="card-h"><h2>두 사람 일정 맞추기 · 백업</h2></div><p class="desc">일정 수정·메모·지출·체크는 이 휴대폰에만 저장돼요. 링크를 보내면 상대 휴대폰에 그대로 합쳐져요.</p><div class="row wide"><button class="btn pri" id="syncLink">내 변경 내용 링크로 보내기</button><button class="btn" id="bkSave">백업 파일 저장</button><label class="btn">백업 불러오기<input id="bkLoad" type="file" accept="application/json,.json" hidden></label><button class="btn danger" id="resetAll">전부 처음으로</button></div></section>' +
    '<section class="card"><div class="card-h"><h2>앱</h2><span class="muted">' + APP_VER + '</span></div><p class="desc">홈 화면에 추가하면 앱처럼 열려요. 아이폰은 Safari 공유 버튼 → "홈 화면에 추가", 안드로이드는 Chrome 메뉴(⋮) → "홈 화면에 추가".</p><div class="row wide"><button class="btn" id="swUpdate">최신 버전 확인</button><button class="btn" id="shareApp">앱 링크 보내기</button></div><p class="hint">날씨 Open-Meteo · 환율 frankfurter · 지도 OpenStreetMap · 사진 위키백과. 영업시간·요금은 2025~26년 자료 기준이라 "확인" 표시가 있는 곳은 가기 전에 다시 보세요.</p></section>';
}

VIEWS.more = {
  render(arg) {
    const el = $('#v-more');
    if (arg === 'stay') { el.innerHTML = stayHtml(); hydratePhotos(el); drawStayMap(); }
    else if (arg === 'places') el.innerHTML = placesHtml();
    else if (arg === 'wallet') el.innerHTML = walletHtml();
    else if (arg === 'check') el.innerHTML = checkHtml();
    else if (arg === 'ja') el.innerHTML = jaHtml();
    else if (arg === 'info') el.innerHTML = backBar('여행 정보') + '<input class="search" id="infoQ" type="search" placeholder="찾기 (예: 면세, 온천, 버스)" value="' + esc(infoQ) + '"><div id="infoList">' + infoHtml() + '</div>';
    else if (arg === 'sos') el.innerHTML = backBar('비상 연락처') + infoHtml(/비상 연락처/) + '<details class="card fold"><summary><h2>여행자보험 보장 요약</h2></summary><dl class="kv">' + PREPAID.insurance.map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>').join('') + '</dl><h3 class="dh">비행기가 늦거나 결항되면</h3><ul class="bul">' + PREPAID.insuranceDelay.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul><p class="hint">가입증명서는 더보기 → 지갑 → 증빙 사진에 있어요. 병원에 가면 진단서와 영수증을 꼭 받아 두세요. 도난은 경찰 신고 확인서가 필요해요.</p></details>' + infoHtml(/아플 때|지진|잃어버렸|결항|스스키노 밤/);
    else if (arg === 'set') el.innerHTML = setHtml();
    else if (arg === 'talk') el.innerHTML = talkHtml();
    else if (arg === 'hana') el.innerHTML = backBar('하나모미지 서비스 확인') + hanaCompHtml();
    else el.innerHTML = '<h1 class="pt">더보기</h1><ul class="menu">' + MORE.map(([k, i, t, d]) => '<li><button data-go="more" data-arg="' + k + '"><span class="mi">' + i + '</span><span><b>' + t + '</b><em>' + d + '</em></span><span class="chev">›</span></button></li>').join('') + '</ul>';
  }
};

/* ---------- 변경 내용 공유 (링크 하나에 담아 보내기) ---------- */
const SYNC_KEYS = ['edits', 'added', 'deleted', 'choice', 'plan', 'memo', 'check', 'exp', 'fav', 'hotel'];
const b64e = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
function mergeState(o) {
  SYNC_KEYS.forEach(k => {
    if (o[k] == null) return;
    if (k === 'exp') { const ids = new Set(S.exp.map(e => e.id)); (o.exp || []).forEach(e => { if (e && e.id && !ids.has(e.id)) S.exp.push(e); }); }
    else if (k === 'hotel') S.hotel = o.hotel;
    else if (k === 'added') Object.keys(o.added).forEach(d => { const ids = new Set((S.added[d] || []).map(x => x.id)); S.added[d] = (S.added[d] || []).concat(o.added[d].filter(x => !ids.has(x.id))); });
    else Object.assign(S[k], o[k]);
  });
  save();
}

document.addEventListener('click', async e => {
  const t = e.target; let b;
  if ((b = t.closest('[data-pf]'))) { placeFilter = b.dataset.pf; rerender(); return; }
  if ((b = t.closest('[data-setfont]'))) { S.ui.font = b.dataset.setfont; save(); applyUi(); rerender(); return; }
  if ((b = t.closest('[data-settheme]'))) { S.ui.theme = b.dataset.settheme; save(); applyUi(); rerender(); return; }
  if ((b = t.closest('[data-exdel]'))) { S.exp = S.exp.filter(x => x.id !== b.dataset.exdel); save(); rerender(); toast('지웠어요'); return; }
  const pid = $('#sheetBody').dataset.pid;
  if (t.closest('#favBtn') && pid) { if (S.fav[pid]) delete S.fav[pid]; else S.fav[pid] = 1; save(); rerender(); openPlace(pid); return; }
  if (t.closest('#hotelBtn') && pid) { if (S.hotel === pid) delete S.hotel; else S.hotel = pid; save(); rerender(); openPlace(pid); toast(S.hotel ? '우리 숙소로 정했어요. 일정의 숙소가 바뀌어요' : '숙소를 해제했어요'); return; }
  if (t.closest('#exCsv')) { download('sapporo-expenses.csv', '﻿날짜,분류,내용,엔,원(어림),낸 사람,결제,반반\n' + S.exp.map(x => [x.d, x.cat, '"' + String(x.t || '').replace(/"/g, '""') + '"', x.jpy, Math.round(x.jpy * rate), x.who || '', x.pay || '', x.split === false ? '각자' : '반반'].join(',')).join('\n'), 'text/csv'); return; }
  if (t.closest('#exShare')) { const st = settle(); return shareText('[삿포로 여행 정산]\n총 지출 ' + yen(expSum()) + ' (약 ' + won(expSum() * rate) + ')\n근민 ' + yen(st.paid.근민) + ' · 호원 ' + yen(st.paid.호원) + '\n' + (Math.abs(st.diff) < 1 ? '정산할 금액 없음' : (st.diff > 0 ? '호원 → 근민 ' : '근민 → 호원 ') + yen(Math.abs(st.diff)) + ' (약 ' + won(Math.abs(st.diff) * rate) + ')')); }
  if (t.closest('#pvOff')) { try { sessionStorage.removeItem('preview'); } catch (x) {} location.href = location.pathname + '#more/set'; location.reload(); return; }
  if (t.closest('#syncLink')) { const o = {}; SYNC_KEYS.forEach(k => { if (S[k] != null) o[k] = S[k]; }); return shareText(location.origin + location.pathname + '#s=' + b64e(JSON.stringify(o)), '삿포로 여행 일정 맞추기'); }
  if (t.closest('#bkSave')) { download('sapporo-backup-' + jstDate() + '.json', JSON.stringify(S), 'application/json'); return; }
  if (t.closest('#resetAll')) { openSheet('<h2>전부 처음으로 돌릴까요?</h2><p class="desc">일정 수정, 메모, 지출 기록, 체크 표시, 찜이 모두 지워져요. AI 연결은 그대로 둬요.</p><div class="row wide"><button class="btn danger" id="resetYes">네, 지울게요</button><button class="btn" data-close>취소</button></div>'); return; }
  if (t.closest('#resetYes')) { localStorage.removeItem(KEY); location.reload(); return; }
  if (t.closest('#shareApp')) return shareText(location.origin + location.pathname, '삿포로 여행');
  if ((b = t.closest('[data-invite]'))) { const u = location.origin + location.pathname + '#k=' + ls.get('ai.code') + (b.dataset.invite ? '&me=' + b.dataset.invite : ''); try { await navigator.clipboard.writeText(u); toast('링크를 복사했어요. 카카오톡에 붙여 넣으세요'); } catch (x) { openSheet('<h2>이 링크를 복사해서 보내세요</h2><textarea class="ta" rows="4" readonly>' + esc(u) + '</textarea>'); } return; }
  if (t.closest('#evKeyCopy')) { const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('sapporo-evidence-v1:' + aiKey()))); const hx = 'EVKEY-' + Array.from(d, x => x.toString(16).padStart(2, '0')).join(''); try { await navigator.clipboard.writeText(hx); toast('복사했어요. Claude에게 붙여 넣어 주세요'); } catch (x) { openSheet('<h2>이 글자를 복사해서 보내 주세요</h2><textarea class="ta" rows="3" readonly>' + hx + '</textarea>'); } return; }
  if (t.closest('#fxReset')) { setFx(null); return; }
  if (t.closest('#swUpdate')) { try { const r = await navigator.serviceWorker.getRegistration(); if (r) await r.update(); const ks = await caches.keys(); await Promise.all(ks.filter(k => k.startsWith('sapporo-v')).map(k => caches.delete(k))); } catch (x) {} toast('최신 버전으로 다시 열어요'); setTimeout(() => location.reload(), 700); return; }
});
document.addEventListener('submit', e => {
  const f = e.target, fd = new FormData(f);
  if (f.id === 'addPlace') {
    e.preventDefault();
    const p = placeById($('#sheetBody').dataset.pid), d = TRIP.days[Number(fd.get('day'))];
    (S.added[d.id] = S.added[d.id] || []).push({ id: 'm' + Date.now().toString(36), from: p.id, mine: true, time: fd.get('time'), type: p.type, title: p.title, sub: p.sub, desc: p.desc, lat: p.lat, lon: p.lon, wiki: p.wiki, hours: p.hours, tel: p.tel, check: p.check });
    save(); closeSheet(); toast(md(d.date) + ' ' + fd.get('time') + '에 넣었어요'); go('plan', Number(fd.get('day')) + 1);
  } else if (f.id === 'exForm') {
    e.preventDefault();
    const v = Math.round(Number(fd.get('jpy'))); if (!(v > 0)) return;
    S.lastWho = fd.get('who'); S.lastPay = fd.get('pay');
    S.exp.push({ id: Date.now().toString(36), d: tripPhase() === 'during' ? jstDate() : (jstDate() < TRIP.start ? TRIP.start : TRIP.end), jpy: v, cat: fd.get('cat'), t: String(fd.get('t') || '').trim(), who: S.lastWho, pay: S.lastPay, split: !!fd.get('split') });
    save(); rerender(); toast(yen(v) + ' 기록했어요');
  } else if (f.id === 'pvForm') {
    e.preventDefault(); try { sessionStorage.setItem('preview', fd.get('d') + 'T' + fd.get('t')); } catch (x) {} location.hash = '#home'; location.reload();
  } else if (f.id === 'fxForm') {
    e.preventDefault(); const v = Math.round(+fd.get('fx') * 10) / 10; if (!(v >= 100 && v <= 3000)) { toast('100~3000 사이로 넣어 주세요'); return; } setFx(v);
  } else if (f.id === 'aiCodeForm') {
    e.preventDefault(); aiConnect(String(fd.get('code')));
  }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'fxY') $('#fxW').value = t.value ? Math.round(t.value * rate) : '';
  else if (t.id === 'fxW') $('#fxY').value = t.value ? Math.round(t.value / rate) : '';
  else if (t.id === 'jaQ') { jaQ = t.value; const d = document.createElement('div'); d.innerHTML = jaHtml(); $('#jaList').innerHTML = $('#jaList', d).innerHTML; }
  else if (t.id === 'infoQ') { infoQ = t.value; $('#infoList').innerHTML = infoHtml(); }
});
document.addEventListener('change', e => {
  if (e.target.id !== 'bkLoad' || !e.target.files[0]) return;
  const r = new FileReader();
  r.onload = () => { try { const o = JSON.parse(r.result); if (!o || typeof o !== 'object') throw 0; mergeState(o); toast('백업을 합쳤어요'); rerender(); } catch (x) { toast('백업 파일을 읽지 못했어요'); } };
  r.readAsText(e.target.files[0]);
});
