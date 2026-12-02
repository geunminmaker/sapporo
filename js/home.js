/* 홈: 지금 상황 한눈에 */
'use strict';
const agoText = t => { if (!t) return ''; const m = Math.round((Date.now() - t) / 60e3); return m < 1 ? '방금' : m < 60 ? m + '분 전' : m < 1440 ? Math.round(m / 60) + '시간 전' : Math.round(m / 1440) + '일 전'; };
const dayHighlights = day => dayItems(day).filter(it => !isMove(it.type) && it.type !== 'hotel' && it.type !== 'etc').map(it => (it.place && it.type !== 'sight' ? it.place : it.title).replace(/^(점심|저녁|간식|야식|디저트(·쇼핑)?)\s*:\s*/, '').replace(/\s*\(.*?\)\s*/g, '').trim());
function wxLine(day) {
  const w = wxDay(day);
  if (w) return { icon: WXI(w.code), hi: Math.round(w.hi), lo: Math.round(w.lo), txt: WX[w.code] || '', live: true, w };
  const n = wxNormal(day); return { icon: '🌨️', hi: Math.round(n.hi), lo: Math.round(n.lo), txt: '1월 평년', live: false };
}

function statusText() {
  const ph = tripPhase(), nn = nowNext();
  const head = '[삿포로 여행] ' + md(jstDate()) + '(' + dayOf(jstDate()) + ') ' + fmt(jstMin()) + ' 일본 시각';
  if (ph === 'before') return head + '\n출발까지 ' + daysBetween(jstDate(), TRIP.start) + '일 남았어요. 1/23(토) 14:10 김해 출발 → 16:40 삿포로 도착 예정이에요.\n' + (window.STAY ? '숙소: ' + STAY.name + ' (1/23~1/27 4박)\n' : '') + '일정 보기: ' + location.origin + location.pathname;
  if (ph === 'after') return head + '\n삿포로 여행 잘 다녀왔어요!';
  const L = [head + ' · ' + (nn.i + 1) + '일차'];
  if (nn.cur) L.push('지금: ' + nn.cur.title + (nn.cur.place ? ' (' + nn.cur.place + ')' : ''));
  if (nn.next) L.push('다음: ' + nn.next.time + ' ' + nn.next.title);
  if (wx.now) L.push('날씨: ' + (WX[wx.now.weather_code] || '') + ' ' + Math.round(wx.now.temperature_2m) + '°');
  if (window.STAY) L.push('숙소: ' + STAY.name + ' (' + STAY.ja + ', 오도리 공원 앞)');
  L.push('둘 다 잘 다니고 있어요 :)', '일정 보기: ' + location.origin + location.pathname);
  return L.join('\n');
}

function nowCardHtml() {
  const nn = nowNext(); if (!nn) return '';
  const { cur, next, m, items } = nn;
  let h = '<section class="card nowc"><div class="nowc-h"><span class="livedot"></span><b>지금</b><span class="muted">' + fmt(m) + ' · 일정 기준</span></div>';
  if (!cur && next) h += '<p class="now-t">오늘 첫 일정 전이에요</p>';
  if (cur) {
    const T = typeOf(cur.type);
    h += '<button class="now-main" data-open="' + esc(cur.id) + '"><span class="tdot" style="--c:' + T.c + '">' + T.i + '</span><span><small>' + esc(cur.time) + '부터 · ' + T.k + '</small><b>' + esc(cur.title) + '</b>' + (cur.place ? '<em>' + esc(cur.place) + '</em>' : '') + '</span></button>';
  }
  if (next) {
    const left = toMin(next.time) - m, T = typeOf(next.type), tr = travelTo(next);
    const span = cur ? Math.max(1, toMin(next.time) - toMin(cur.time)) : 0, pct = cur ? Math.min(100, Math.max(0, Math.round((m - toMin(cur.time)) / span * 100))) : 0;
    h += (cur ? '<div class="bar"><i style="width:' + pct + '%"></i></div>' : '') +
      '<button class="now-next" data-open="' + esc(next.id) + '"><span class="tdot sm" style="--c:' + T.c + '">' + T.i + '</span><span><small>다음 · ' + esc(next.time) + '</small><b>' + esc(next.title) + '</b></span><span class="left' + (left <= 15 ? ' hot' : '') + '">' + dur(left) + ' 뒤</span></button>';
    if (tr) { const late = !tr.far && tr.walkMin > left; h += '<p class="trv' + (late ? ' warn' : '') + '">📍 내 위치에서 약 ' + (tr.km < 1 ? Math.round(tr.km * 1000) + 'm' : tr.km.toFixed(1) + 'km') + (tr.far ? ' · 대중교통으로 이동하세요' : ' · 걸어서 ' + tr.walkMin + '분' + (late ? ' → 지금 출발해도 ' + (tr.walkMin - left) + '분 늦어요' : left - tr.walkMin <= 10 ? ' → 지금 출발하세요' : '')) + '</p>'; }
    if (next.ride && next.ride.freq) { const d = nextDeps(next.ride, m, 3); if (d.length) h += '<p class="trv">' + T.i + ' 다음 출발(시간표 추정) ' + d.map(fmt).join(' · ') + '</p>'; }
  } else if (cur) h += '<p class="muted" style="margin:10px 0 0">오늘 일정의 마지막이에요. 수고했어요!</p>';
  const last = items.filter(it => it.ride && it.ride.last && toMin(it.time) >= m && toMin(it.ride.last) - m <= 120 && toMin(it.ride.last) > m)[0];
  if (last) h += '<p class="trv warn">⏰ ' + esc(last.title) + ' 막차 ' + last.ride.last + ' (' + dur(toMin(last.ride.last) - m) + ' 남음)</p>';
  h += '<div class="row">' + (next && next.lat ? '<a class="btn pri" target="_blank" rel="noopener" href="' + gdir(next, geo.pos) + '">다음 장소 길찾기</a>' : '') +
    (window.STAY ? '<a class="btn" target="_blank" rel="noopener" href="' + gdir(stayPlace(), geo.pos) + '">🏨 숙소로</a>' : '') + (geo.on ? '' : '<button class="btn" id="geoOn">📍 내 위치 켜기</button>') + '<button class="btn" id="lateBtn">늦어졌어요</button></div></section>';
  return h;
}

function weatherCardHtml() {
  const n = wx.now, ph = tripPhase(), ti = todayIdx();
  let h = '<section class="card"><div class="card-h"><h2>날씨</h2><span class="muted">' + (wx.at ? (wx.live ? '<span class="livedot"></span>' : '') + agoText(wx.at) + ' 갱신' : wx.tried ? '인터넷 연결 확인' : '불러오는 중…') + '</span></div>';
  if (n) h += '<div class="wxnow"><span class="wxi">' + WXI(n.weather_code) + '</span><div><b>' + Math.round(n.temperature_2m) + '°</b><span>삿포로 지금 · ' + (WX[n.weather_code] || '') + ' · 체감 ' + Math.round(n.apparent_temperature) + '° · 바람 ' + Math.round(n.wind_speed_10m) + 'm/s</span></div></div>';
  if (ph === 'during') {
    const hrs = wxHours(TRIP.days[ti]).filter(x => x.h >= jst().getUTCHours()).slice(0, 8);
    if (hrs.length) h += '<div class="hours">' + hrs.map(x => '<span><small>' + x.h + '시</small>' + WXI(x.code) + '<b>' + Math.round(x.t) + '°</b>' + (x.sn > 0 ? '<i>눈 ' + x.sn.toFixed(1) + '</i>' : '') + '</span>').join('') + '</div>';
  }
  h += '<div class="wxdays">' + TRIP.days.map((d, i) => { const w = wxLine(d); return '<button data-go="plan" data-arg="' + (i + 1) + '" class="' + (i === ti ? 'on' : '') + (w.w && w.w.storm ? ' storm' : '') + '"><small>' + md(d.date) + ' ' + dayOf(d.date) + '</small><span>' + w.icon + '</span><b>' + w.hi + '°</b><em>' + w.lo + '°</em></button>'; }).join('') + '</div>';
  const anyLive = TRIP.days.some(d => wxDay(d));
  if (!anyLive) h += '<p class="hint">여행 날짜의 실제 예보는 16일 전(1월 7일쯤)부터 자동으로 떠요. 지금은 1월 평년 기온이에요.</p>';
  const storm = TRIP.days.map((d, i) => ({ d, i, w: wxDay(d) })).filter(x => x.w && x.w.storm);
  storm.forEach(x => { h += '<button class="alert" data-go="plan" data-arg="' + (x.i + 1) + '">⚠️ ' + (x.i + 1) + '일차 ' + esc(x.w.reasons.join(' · ')) + ' 예보' + (TRIP.planB[x.d.id] && planOf(x.d) === 'B' ? ' → 악천후 대체 일정으로 바꿨어요' : '') + '</button>'; });
  return h + '</section>';
}

VIEWS.home = {
  render() {
    const ph = tripPhase(), el = $('#v-home'), today = jstDate();
    let h = '';
    if (ph === 'before') {
      const dd = daysBetween(today, TRIP.start), f = PREPAID.flights[0];
      h += '<section class="hero"><p class="hero-k">출발까지</p><p class="hero-d">D-' + dd + '</p><p class="hero-s">' + md(f.date) + '(' + dayOf(f.date) + ') ' + f.dep + ' ' + esc(f.from) + ' 출발 · ' + esc(f.air) + ' ' + f.no + '</p></section>';
    } else if (ph === 'during') {
      const i = todayIdx(), d = TRIP.days[i];
      h += '<section class="hero"><p class="hero-k">' + (i + 1) + '일차 · ' + md(d.date) + '(' + dayOf(d.date) + ')</p><p class="hero-t">' + esc(d.title) + '</p><button class="hero-b" data-go="plan" data-arg="' + (i + 1) + '">오늘 일정 전체 보기 →</button></section>' + nowCardHtml();
    } else h += '<section class="hero"><p class="hero-k">2027.1.23 ~ 1.27</p><p class="hero-t">잘 다녀왔어요 ❄️</p><p class="hero-s">일정과 지출 기록은 그대로 남아 있어요.</p></section>';

    h += locCardHtml();
    h += weatherCardHtml();
    if (ph !== 'after') h += jrCardHtml();

    if (ph !== 'after') {
      const due = dueLeft();
      if (ph === 'before' && due.length) {
        h += '<section class="card"><div class="card-h"><h2>먼저 할 일</h2><button class="lnk" data-go="more" data-arg="check">전체 ' + due.length + '개 →</button></div><div class="cl">' + due.slice(0, 3).map(x => { const n = daysBetween(today, x.d); return '<label class="ck"><input type="checkbox" data-ck="' + x.key + '"><span>' + esc(x.t) + '<small class="' + (n <= 7 ? 'hot' : '') + '">' + md(x.d) + '까지 · ' + (n < 0 ? (-n) + '일 지남' : n === 0 ? '오늘' : 'D-' + n) + (x.note ? ' · ' + esc(x.note) : '') + '</small></span></label>'; }).join('') + '</div></section>';
      }
    }

    h += '<section class="card"><div class="card-h"><h2>5일 일정</h2><span class="muted">' + esc(TRIP.people) + '</span></div><ol class="days">' + TRIP.days.map((d, i) => {
      const hl = dayHighlights(d).slice(0, 4), pi = planInfo(d);
      return '<li><button data-go="plan" data-arg="' + (i + 1) + '" class="' + (d.date === today ? 'today' : d.date < today ? 'past' : '') + '"><span class="dn"><b>' + (i + 1) + '</b>일차</span><span class="dm"><small>' + md(d.date) + ' ' + dayOf(d.date) + (d.date === today ? ' · 오늘' : '') + (pi ? ' · ' + esc(pi.label) : '') + '</small><b>' + esc(d.title) + '</b><em>' + hl.map(esc).join(' → ') + '</em></span><span class="chev">›</span></button></li>';
    }).join('') + '</ol></section>';

    h += '<section class="card"><div class="card-h"><h2>항공편</h2><span class="muted">발권·좌석 지정 완료</span></div>' + PREPAID.flights.map(f => '<div class="flt"><div class="flt-h"><span class="tag">' + f.dir + '</span><b>' + md(f.date) + '(' + dayOf(f.date) + ')</b><span>' + esc(f.air) + ' ' + f.no + '</span></div><div class="flt-r"><div><b>' + f.dep + '</b><small>' + esc(f.from) + '</small></div><div class="flt-l">✈</div><div><b>' + f.arr + '</b><small>' + esc(f.to) + '</small></div></div><p>좌석 ' + f.seats + ' · ' + esc(f.checkin) + '</p><p class="muted">' + esc(f.airport) + '</p></div>').join('') + '<p class="hint">' + esc(PREPAID.baggage) + '</p></section>';

    h += stayCardHtml();

    const est = TRIP.days.reduce((a, d) => a + dayEstimate(d), 0), spent = expSum();
    h += '<section class="card"><div class="card-h"><h2>경비</h2><button class="lnk" data-go="more" data-arg="wallet">자세히 →</button></div><div class="stat3"><div><small>미리 결제</small><b>' + won(prepaidTotal()) + '</b><em>항공·보험</em></div><div><small>숙소 (현장 결제)</small><b>' + yen(STAY.price.jpy) + '</b><em>약 ' + won(STAY.price.krw) + ' · 4박</em></div><div><small>현지 예상 (2인)</small><b>' + yen(est) + '</b><em>약 ' + won(est * rate) + '</em></div><div><small>현지에서 쓴 돈</small><b>' + yen(spent) + '</b><em>' + (spent ? '약 ' + won(spent * rate) : '아직 없음') + '</em></div></div><p class="hint">숙소 ' + yen(STAY.price.jpy) + '(약 ' + won(STAY.price.krw) + ')는 체크인 때 현장 결제라 따로예요. 환율 ¥100 = ' + won(rate * 100) + (rateLive ? ' (실시간)' : ' (기본값)') + '</p></section>';

    h += '<div class="row wide"><button class="btn pri" data-go="ai">✨ AI에게 물어보기</button><button class="btn" id="helloBtn">💌 가족에게 안부 보내기</button></div>';
    el.innerHTML = h;
  }
};

document.addEventListener('click', async e => {
  if (e.target.closest('#helloBtn')) return shareText(statusText());
  if (e.target.closest('#geoOn')) { toast('위치를 찾는 중…'); const p = await geoStart(); toast(p ? '내 위치를 켰어요' : geo.err); rerender(); return; }
  if (e.target.closest('#lateBtn')) return shiftSheet();
});
document.addEventListener('change', e => {
  const c = e.target.closest('input[data-ck]'); if (!c) return;
  if (c.checked) S.check[c.dataset.ck] = 1; else delete S.check[c.dataset.ck];
  save(); if (route.v === 'home') setTimeout(rerender, 350);
});
