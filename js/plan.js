/* 일정: 날짜별 타임라인과 상세 창 */
'use strict';
let curDay = (() => { const t = todayIdx(); return t >= 0 ? t : 0; })();
const chip = (txt, cls) => '<span class="chip ' + (cls || '') + '">' + txt + '</span>';

function itemChips(it, day, isToday, m) {
  const c = [];
  if (it.hours) { const os = openState(it.hours, isToday && toMin(it.time) <= m ? m : toMin(it.time), day.date); if (os) c.push(chip(esc(os.soon || os.txt), os.unk ? 'dim' : os.open ? (os.soon ? 'warn' : 'ok') : 'no')); }
  if (it.ride && it.ride.min) c.push(chip(dur(it.ride.min)));
  if (it.cost > 0) c.push(chip('2인 ' + yen(it.cost * 2)));
  if (it.options && it.options.length > 1) c.push(chip('후보 ' + it.options.length + '곳'));
  if (S.memo[it.id]) c.push(chip('📝 메모'));
  if (it.check) c.push(chip('출발 전 확인', 'dim'));
  return c.join('');
}

VIEWS.plan = {
  render(arg) {
    if (arg && /^[1-9]$/.test(arg) && TRIP.days[arg - 1]) curDay = arg - 1;
    const day = TRIP.days[curDay], items = dayItems(day), el = $('#v-plan');
    const isToday = day.date === jstDate(), m = jstMin(), w = wxLine(day), pi = planInfo(day), choices = planChoices(day);
    let h = '<nav class="daytabs" aria-label="날짜">' + TRIP.days.map((d, i) => { const x = wxLine(d); return '<button data-go="plan" data-arg="' + (i + 1) + '" class="' + (i === curDay ? 'on' : '') + '"' + (i === curDay ? ' aria-current="true"' : '') + '><small>' + dayOf(d.date) + (d.date === jstDate() ? ' · 오늘' : '') + '</small><b>' + md(d.date) + '</b><span>' + x.icon + ' ' + esc(d.short.split('·')[0]) + '</span></button>'; }).join('') + '</nav>';

    h += '<section class="dayhead"><p class="kicker">' + (curDay + 1) + '일차 · ' + md(day.date) + '(' + dayOf(day.date) + ')' + (pi ? ' · ' + esc(pi.label) : '') + '</p><h1>' + esc(day.title) + '</h1>';
    h += '<div class="wxrow"><span class="wxi">' + w.icon + '</span><div><b>' + w.hi + '° / ' + w.lo + '°</b><span>' + esc((TRIP.normals[day.area.key] || {}).name || '') + ' · ' + esc(w.txt) + (w.w ? (w.w.snow > 0 ? ' · 눈 ' + w.w.snow.toFixed(0) + 'cm' : '') + (w.w.sunset ? ' · 해 지는 시각 ' + w.w.sunset : '') : ' (예보는 16일 전부터)') + '</span><em>👕 ' + esc(clothes(w.lo)) + '</em></div></div>';
    { const bad = jrBad(day); if (bad.length) h += '<p class="alert">🔴 JR 공식 운행정보: ' + esc(bad.join(' · ')) + '에 운휴·30분 이상 지연·운전 보류가 있어요. 열차 일정을 눌러 내용을 확인하세요.</p>'; }
    if (w.w && w.w.storm) h += '<p class="alert">⚠️ ' + esc(w.w.reasons.join(' · ')) + ' 예보예요.' + (TRIP.planB[day.id] ? '' : ' 이동 전에 운행 정보를 꼭 확인하세요.') + '</p>';
    else if (w.w && w.w.ice) h += '<p class="alert soft">🧊 낮에 녹았다가 밤에 얼어요. 빙판길 조심하세요.</p>';
    if (choices.length) {
      const sel = S.plan[day.id] || 'auto';
      h += '<div class="seg" role="group" aria-label="일정 버전">' + choices.map(c => '<button data-plan="' + c.k + '" class="' + (sel === c.k ? 'on' : '') + '">' + esc(c.label) + '</button>').join('') + '</div>';
      if (pi) h += '<details class="why"><summary>' + esc(pi.label) + ' 일정이에요 · 왜 이 버전인지</summary><p>' + esc(pi.why || '') + '</p></details>';
      else if (sel === 'auto' && TRIP.planB[day.id]) h += '<p class="hint">자동: 폭설·강풍 예보가 뜨면 악천후 대체 일정으로 바뀌어요.</p>';
    }
    h += '</section>';

    const est = dayCostRows(items).reduce((a, r) => a + r.amt, 0), act = expSum(day.date), issues = checkDay(day, items);
    const moves = items.filter(it => it.ride && it.ride.min).reduce((a, it) => a + it.ride.min, 0);
    h += '<div class="sum"><div><small>시작 ~ 끝</small><b>' + (items.length ? items[0].time + ' ~ ' + items[items.length - 1].time : '-') + '</b></div><div><small>이동 시간</small><b>' + (moves ? dur(moves) : '-') + '</b></div><div><small>예상 경비 (2인)</small><b>' + yen(est) + '</b></div></div>';
    if (issues.length) h += '<details class="issues"><summary>⚠️ 확인할 점 ' + issues.length + '개</summary><ul>' + issues.map(x => '<li><button data-open="' + esc(x.id) + '"><b>' + esc(x.time + ' ' + x.title) + '</b>' + esc(x.msg) + '</button></li>').join('') + '</ul></details>';

    let nowDone = false;
    h += stayLegHtml(day, items, 'start') + '<ol class="tl">' + items.map((it, i) => {
      const T = typeOf(it.type), t = toMin(it.time), nx = items[i + 1];
      const past = day.date < jstDate() || (isToday && nx && toMin(nx.time) <= m), cur = isToday && t <= m && (!nx || toMin(nx.time) > m);
      let s = '';
      if (isToday && !nowDone && t > m) { nowDone = true; s += '<li class="tl-now"><span>지금 ' + fmt(m) + '</span></li>'; }
      s += '<li class="tl-i' + (past ? ' past' : '') + (cur ? ' cur' : '') + (isMove(it.type) ? ' mv' : '') + '"><button data-open="' + esc(it.id) + '"><span class="tl-t">' + esc(it.time) + '</span><span class="tdot" style="--c:' + T.c + '">' + T.i + '</span><span class="tl-c"><small style="color:' + T.c + '">' + T.k + (cur ? ' · 지금' : '') + (it.edited || it.mine ? ' · 내가 바꿈' : '') + '</small><b>' + esc(it.title) + '</b>' + (it.place || it.sub ? '<em>' + esc(it.place || it.sub) + '</em>' : '') + '<span class="chips">' + itemChips(it, day, isToday, m) + '</span></span></button></li>';
      return s;
    }).join('') + '</ol>' + stayLegHtml(day, items, 'end');

    const del = dayRawItems(day).filter(it => S.deleted[it.id]).length;
    h += '<div class="row wide"><button class="btn" id="addItem">+ 일정 추가</button>' + (isToday ? '<button class="btn" id="lateBtn">늦어졌어요</button>' : '') + '<button class="btn" data-ask="' + (curDay + 1) + '일차(' + md(day.date) + ') 일정을 한눈에 요약하고, 미리 알아 둘 주의점을 알려줘.">✨ AI 요약</button></div>' + (del ? '<button class="lnk blk" id="undel">지운 일정 ' + del + '개 되돌리기</button>' : '');

    const rows = dayCostRows(items), ex = expOf(day.date);
    if (rows.length || ex.length) {
      const byCat = {}; rows.forEach(r => byCat[r.cat] = (byCat[r.cat] || 0) + r.amt);
      h += '<details class="card fold"><summary><h2>이 날 돈 나가는 곳</h2><span><b>' + yen(est) + '</b> <small>약 ' + won(est * rate) + '</small></span></summary><div class="cats">' + Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => '<span>' + esc(c) + ' <b>' + yen(v) + '</b></span>').join('') + '</div><ul class="rows">' + rows.map(r => '<li><button data-open="' + esc(r.id) + '"><span class="t">' + esc(r.time) + '</span><span class="w">' + esc(r.title) + (r.place && r.title.indexOf(r.place) < 0 ? '<small>' + esc(r.place) + '</small>' : '') + '</span><b>' + yen(r.amt) + '</b></button></li>').join('') + '</ul>' +
        (ex.length ? '<p class="act">실제로 쓴 돈 <b>' + yen(act) + '</b>' + (est ? ' <span class="' + (act > est ? 'hot' : 'muted') + '">(예상보다 ' + (act > est ? yen(act - est) + ' 더' : yen(est - act) + ' 덜') + ')</span>' : '') + '</p>' : '') + '<p class="hint">두 사람 합계 예상이에요. 쇼핑·기념품은 빠져 있어요.</p></details>';
    }
    if (day.bring && day.bring.length) h += '<details class="card fold"><summary><h2>오늘 챙길 것</h2><span><small>' + day.bring.filter((_, i) => S.check['bring.' + day.id + '.' + i]).length + '/' + day.bring.length + '</small></span></summary><div class="cl">' + day.bring.map((b, i) => '<label class="ck"><input type="checkbox" data-ck="bring.' + day.id + '.' + i + '"' + (S.check['bring.' + day.id + '.' + i] ? ' checked' : '') + '><span>' + esc(b) + '</span></label>').join('') + '</div></details>';
    el.innerHTML = h;
    const on = $('.daytabs .on', el); if (on && on.scrollIntoView) on.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
};

/* ---------- 상세 창 ---------- */
function actionRow(it, extra) {
  const ja = it.ja || '';
  return '<div class="acts">' +
    (it.lat ? '<a class="act" target="_blank" rel="noopener" href="' + gmap(it) + '"><i>🗺️</i>지도</a><a class="act" target="_blank" rel="noopener" href="' + gdir(it, geo.pos) + '"><i>🧭</i>길찾기</a>' : '') +
    (ja ? '<button class="act" data-big="' + esc(ja) + '" data-ko="여기로 가 주세요 / 여기가 어디예요?"><i>🚕</i>일본어로<br>보여 주기</button>' : '') +
    (it.tel ? '<a class="act" href="tel:' + esc(it.tel.replace(/[^0-9+]/g, '')) + '"><i>📞</i>전화</a>' : '') + (extra || '') + '</div>';
}
/* 공식 확인 상태 + 출처 */
function verifyHtml(v, what) {
  if (!v) return '<p class="chk no">⚠ ' + what + ': 아직 확인 못 했어요 · 출발 전에 공식 사이트나 현지에서 확인하세요</p>';
  const src = (v.src || []).map(([n, u]) => u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(n) + '</a>' : esc(n)).join(' · ');
  return '<p class="chk ' + (v.ok ? 'ok' : 'no') + '">' + (v.ok ? '✔ ' + what + ': 확인됨 (' + md(v.d) + ')' : '⚠ ' + what + ': 일부만 확인 (' + md(v.d) + ')') + (v.note ? '<br>' + esc(v.note) + '' : '') + (src ? '<br><small>출처: ' + src + '</small>' : '') + '</p>';
}
/* 예약 화면 캡처 (how.js의 TICKETS) */
function ticketHtml(it) {
  const k = (window.TICKETS || {})[it.id]; if (!k) return '';
  return '<section class="box"><h3>🎫 ' + esc(k.t) + '</h3><dl class="kv">' + k.rows.map(([a, b]) => '<dt>' + esc(a) + '</dt><dd>' + esc(b) + '</dd>').join('') + '</dl><div class="row wide"><a class="btn pri" target="_blank" rel="noopener" href="' + esc(k.url) + '">승차권 열기</a></div><p class="hint">' + esc(k.note) + '</p><div class="evgrid">' + k.imgs.map(([t, f]) => '<button class="evth" data-evbig="' + esc(f) + '" data-evt="' + esc(t) + '" data-evback="' + esc(it.id) + '"><img src="' + esc(f) + '" alt="" loading="lazy"><span>' + esc(t) + '</span></button>').join('') + '</div></section>';
}
function rideHtml(it, day) {
  const r = it.ride; if (!r) return '';
  const isToday = day.date === jstDate(), from = isToday ? Math.max(jstMin(), toMin(it.time) - 30) : toMin(it.time), deps = nextDeps(r, from, 4);
  const rows = [];
  if (r.line) rows.push(['노선', r.line]);
  if (r.from && r.to) rows.push(['구간', r.from.name + ' → ' + r.to.name]);
  if (r.min) rows.push(['걸리는 시간', '약 ' + dur(r.min) + ' (도착 ' + fmt(toMin(it.time) + r.min) + '쯤)']);
  if (r.fare) rows.push(['요금 (1인)', r.fare]);
  const hw = (window.HOW || {})[it.id] || {}, pf = hw.p || r.platform;
  if (pf) rows.push(['타는 곳', pf]);
  let h = '<section class="box"><h3>이동 정보</h3><dl class="kv">' + rows.map(([k, v]) => '<dt>' + k + '</dt><dd>' + esc(v) + '</dd>').join('') + '</dl>';
  if (hw.how) h += '<h4 class="how-h">가는 길 · 타는 법</h4><ol class="how">' + hw.how.map(x => '<li>' + esc(x) + '</li>').join('') + '</ol>';
  if (hw.links) h += '<div class="row wide">' + hw.links.map(([n, u], i) => '<a class="btn' + (i ? '' : ' pri') + '" target="_blank" rel="noopener" href="' + esc(u) + '">' + esc(n) + '</a>').join('') + '</div>';
  h += verifyHtml(r.v, '시각·요금');
  const jk = jrKeysOfLine(r.line); if (jk.length) h += '<h4 class="jr-h">JR 공식 운행정보 (실시간)</h4>' + jrBlockHtml(day, jk);
  if (deps.length) h += '<p class="deps"><small>' + (isToday ? '다음 출발' : '예정 시각 근처 출발') + ' (확인된 시각표 기준 · ' + md(r.v.d) + ')</small>' + deps.map((d, i) => '<b class="' + (i ? '' : 'first') + '">' + fmt(d) + (isToday && !i ? ' <em>' + dur(d - jstMin()) + ' 뒤</em>' : '') + '</b>').join('') + '</p>';
  const off = r.official && TRIP.links[r.official];
  h += '<div class="row">' + (r.from && r.to ? '<a class="btn" target="_blank" rel="noopener" href="' + gdir(r.to, r.from, r.mode === 'walk' ? 'walking' : 'transit') + '">실제 경로·시각표 (구글 지도)</a>' : '') + (off ? '<a class="btn" target="_blank" rel="noopener" href="' + esc(off) + '">JR 실시간 운행 정보</a>' : '') + '</div></section>';
  return h;
}
function phrasesHtml(it) {
  const ks = spotKinds(it); if (!ks.length) return '';
  return '<details class="box"><summary><h3>여기서 쓸 일본어</h3><span class="muted">' + ks.map(k => esc(SPOT_JA[k].name)).join(' · ') + '</span></summary>' + ks.map(k => phraseList(SPOT_JA[k].list)).join('') + '</details>';
}
function openItem(id) {
  const f = findItem(id); if (!f) return;
  const { day, it } = f, T = typeOf(it.type), isToday = day.date === jstDate(), raw = dayRawItems(day).find(x => x.id === it.id);
  const os = it.hours ? openState(it.hours, isToday ? jstMin() : toMin(it.time), day.date) : null;
  let h = (it.wiki ? '<div class="photo" data-wiki="' + esc(it.wiki) + '"></div>' : '') +
    '<p class="kicker" style="color:' + T.c + '">' + T.i + ' ' + T.k + ' · ' + md(day.date) + '(' + dayOf(day.date) + ') ' + esc(it.time) + '</p><h2>' + esc(it.title) + '</h2>' +
    (it.place ? '<p class="place">' + esc(it.place) + '</p>' : '') + (it.sub ? '<p class="sub">' + esc(it.sub) + '</p>' : '');
  const cs = [];
  if (os) cs.push(chip((isToday ? '지금 ' : '예정 시각에 ') + esc(os.txt), os.unk ? 'dim' : os.open ? 'ok' : 'no'));
  if (it.hours) cs.push(chip('🕘 ' + esc(hoursText(it.hours))));
  if (it.cost > 0) cs.push(chip('1인 약 ' + yen(it.cost) + ' · ' + won(it.cost * rate)));
  if (it.check) cs.push(chip('출발 전에 다시 확인하세요', 'dim'));
  if (cs.length) h += '<div class="chips">' + cs.join('') + '</div>';
  if (it.desc) h += '<p class="desc">' + esc(it.desc) + '</p>';
  if (it.hours) h += verifyHtml(it.hours.v, '영업시간');
  if (it.note) h += '<p class="desc">' + esc(it.note) + '</p>';
  const flt = it.type === 'flight' && /([A-Z]{2})(\d{3,4})/.exec(it.sub + ' ' + it.title);
  h += actionRow(it, flt ? '<a class="act" target="_blank" rel="noopener" href="https://www.google.com/search?q=' + flt[0] + '+운항"><i>🛫</i>실시간<br>운항</a>' : '');
  if (it.type === 'hotel' && window.STAYS && !it.mine) h += '<div class="row wide"><button class="btn pri" data-go="more" data-arg="stay"' + (it.stay ? ' data-stay="' + it.stay + '"' : '') + '>🏨 우리 숙소 정보 보기</button></div>';
  h += ticketHtml(it) + rideHtml(it, day);
  if (raw && raw.options && raw.options.length > 1) h += '<section class="box"><h3>가게 후보 · 눌러서 바꾸기</h3><div class="opts">' + raw.options.map((o, i) => { const s = o.hours ? openState(o.hours, toMin(it.time), day.date) : null, c = (window.COST || {})[raw.id + '#' + i]; return '<button data-opt="' + i + '" class="' + (i === (it.optIdx || 0) ? 'on' : '') + '"><b>' + esc(o.name) + '</b>' + (o.note && i !== (it.optIdx || 0) ? '<span class="nt">' + esc(o.note) + '</span>' : '') + '<span class="chips">' + (s ? chip(esc(s.txt), s.open ? 'ok' : 'no') : '') + (c ? chip('1인 ' + yen(c)) : '') + '</span></button>'; }).join('') + '</div></section>';
  if (it.tips && it.tips.length) h += '<section class="box"><h3>꿀팁</h3><ul class="tips">' + it.tips.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul></section>';
  h += phrasesHtml(it);
  h += '<section class="box"><h3>메모</h3><textarea class="ta" id="memo" rows="2" placeholder="예약 번호 말고, 기억할 것만 적어 두세요">' + esc(S.memo[it.id] || '') + '</textarea></section>';
  if (!isMove(it.type) || it.cost > 0) h += '<section class="box"><h3>여기서 쓴 돈 기록</h3><div class="inl"><span class="yen">¥</span><input id="qx" type="number" inputmode="numeric" placeholder="' + (it.cost ? it.cost * 2 : '금액') + '"><button class="btn pri" id="qxAdd">기록</button></div></section>';
  h += '<div class="row wide"><button class="btn" data-ask="' + esc((it.place || it.title) + '에 대해 알려줘. 가는 법, 주의할 점, 추천 메뉴나 볼거리 중심으로.') + '">✨ AI에게 물어보기</button><button class="btn" id="editItem">시간·내용 고치기</button></div>';
  const body = openSheet(h);
  body.dataset.id = it.id;
}

function editSheet(id, dayIdx) {
  const f = id ? findItem(id) : null, it = f ? f.it : { time: '12:00', type: 'sight', title: '', sub: '' };
  openSheet('<h2>' + (id ? '일정 고치기' : (dayIdx + 1) + '일차에 일정 추가') + '</h2><form id="ef" class="form"><label>시각<input name="time" type="time" required value="' + esc(it.time) + '"></label>' +
    (id && !it.mine ? '' : '<label>종류<select name="type">' + Object.entries(TYPES).map(([k, v]) => '<option value="' + k + '"' + (k === it.type ? ' selected' : '') + '>' + v.i + ' ' + v.k + '</option>').join('') + '</select></label>') +
    '<label>제목<input name="title" required maxlength="60" value="' + esc(it.title) + '" placeholder="예: 스텔라플레이스 구경"></label><label>설명 (선택)<input name="sub" maxlength="120" value="' + esc(it.sub || '') + '"></label>' +
    '<div class="row wide"><button class="btn pri" type="submit">저장</button>' + (id ? (it.edited && !it.mine ? '<button class="btn" type="button" id="revert">원래대로</button>' : '') + '<button class="btn danger" type="button" id="delItem">이 일정 지우기</button>' : '') + '</div></form>');
  const form = $('#ef'); form.dataset.id = id || ''; form.dataset.day = dayIdx != null ? dayIdx : '';
}

function shiftSheet() {
  const nn = nowNext();
  if (!nn) { toast('여행 당일에 쓸 수 있어요'); return; }
  const rest = nn.items.filter(it => toMin(it.time) > nn.m && it.type !== 'flight');
  if (!rest.length) { toast('남은 일정이 없어요'); return; }
  openSheet('<h2>늦어졌어요</h2><p class="desc">지금(' + fmt(nn.m) + ') 이후의 남은 일정 ' + rest.length + '개를 한꺼번에 뒤로 밀어요. 비행기 시각은 그대로 둬요.</p><div class="row wide">' + [10, 20, 30, 60].map(n => '<button class="btn" data-shift="' + n + '">+' + n + '분</button>').join('') + '</div><p class="hint">막차·영업 마감에 걸리면 일정 화면의 "확인할 점"에 표시돼요.</p>');
}

document.addEventListener('click', e => {
  const body = $('#sheetBody'), id = body && body.dataset.id, t = e.target;
  let b;
  if ((b = t.closest('[data-plan]'))) { const d = TRIP.days[curDay]; if (b.dataset.plan === 'auto') delete S.plan[d.id]; else S.plan[d.id] = b.dataset.plan; save(); rerender(); return; }
  if (t.closest('#addItem')) return editSheet(null, curDay);
  if (t.closest('#undel')) { const d = TRIP.days[curDay]; dayRawItems(d).forEach(it => delete S.deleted[it.id]); save(); rerender(); toast('되돌렸어요'); return; }
  if ((b = t.closest('[data-shift]'))) { const nn = nowNext(), n = Number(b.dataset.shift); nn.items.filter(it => toMin(it.time) > nn.m && it.type !== 'flight').forEach(it => { if (it.mine) { const a = (S.added[nn.day.id] || []).find(x => x.id === it.id); if (a) a.time = fmt(toMin(it.time) + n); } else S.edits[it.id] = Object.assign({}, S.edits[it.id], { time: fmt(toMin(it.time) + n) }); }); save(); closeSheet(); rerender(); toast('남은 일정을 ' + n + '분 밀었어요'); return; }
  if (!id) return;
  if ((b = t.closest('[data-opt]'))) { S.choice[id] = Number(b.dataset.opt); save(); rerender(); openItem(id); toast('가게를 바꿨어요'); return; }
  if (t.closest('#editItem')) return editSheet(id);
  if (t.closest('#qxAdd')) {
    const f = findItem(id), v = Math.round(Number($('#qx').value || $('#qx').placeholder));
    if (!(v > 0)) { toast('금액을 적어 주세요'); return; }
    S.exp.push({ id: Date.now().toString(36), d: tripPhase() === 'during' ? jstDate() : f.day.date, jpy: v, cat: EXCAT(f.it.type), t: (f.it.place || f.it.title).slice(0, 40), who: S.lastWho || '근민', split: true, pay: S.lastPay || '현금', iid: id });
    save(); $('#qx').value = ''; toast(yen(v) + ' 기록했어요'); rerender(); return;
  }
});
document.addEventListener('input', e => {
  if (e.target.id !== 'memo') return;
  const id = $('#sheetBody').dataset.id, v = e.target.value.trim();
  if (v) S.memo[id] = v.slice(0, 500); else delete S.memo[id]; save();
});
document.addEventListener('focusout', e => { if (e.target.id === 'memo') rerender(); });
document.addEventListener('submit', e => {
  if (e.target.id !== 'ef') return;
  e.preventDefault();
  const fd = new FormData(e.target), id = e.target.dataset.id, v = { time: fd.get('time'), title: String(fd.get('title')).trim(), sub: String(fd.get('sub') || '').trim() };
  if (!v.title) return;
  if (id) {
    const f = findItem(id);
    if (f.it.mine) { const a = (S.added[f.day.id] || []).find(x => x.id === id); Object.assign(a, v, fd.get('type') ? { type: fd.get('type') } : {}); }
    else S.edits[id] = Object.assign({}, S.edits[id], v);
  } else {
    const d = TRIP.days[Number(e.target.dataset.day)];
    (S.added[d.id] = S.added[d.id] || []).push(Object.assign({ id: 'm' + Date.now().toString(36), type: fd.get('type') || 'etc', mine: true }, v));
  }
  save(); closeSheet(); rerender(); toast('저장했어요');
});
document.addEventListener('click', e => {
  const form = $('#ef'); if (!form) return;
  const id = form.dataset.id; if (!id) return;
  if (e.target.closest('#revert')) { delete S.edits[id]; save(); closeSheet(); rerender(); toast('원래대로 돌렸어요'); }
  else if (e.target.closest('#delItem')) {
    const f = findItem(id);
    if (f.it.mine) S.added[f.day.id] = (S.added[f.day.id] || []).filter(x => x.id !== id); else S.deleted[id] = 1;
    save(); closeSheet(); rerender(); toast('지웠어요' + (f.it.mine ? '' : ' · 일정 아래에서 되돌릴 수 있어요'));
  }
});
