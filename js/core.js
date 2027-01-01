/* 삿포로 여행 — 공통: 저장, 시간, 일정 데이터 합치기 */
'use strict';
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEY = 'sapporo.v1';
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const TYPES = {
  flight: { k: '항공', c: '#4f5bd5', i: '✈️' }, train: { k: 'JR 열차', c: '#0a8f5b', i: '🚆' }, subway: { k: '지하철', c: '#0a8f5b', i: '🚇' },
  tram: { k: '노면전차', c: '#0a8f5b', i: '🚋' }, bus: { k: '버스', c: '#1b7fc4', i: '🚌' }, walk: { k: '도보', c: '#6b7280', i: '🚶' },
  food: { k: '식사', c: '#d9651f', i: '🍜' }, dessert: { k: '디저트', c: '#cf3f86', i: '🍨' }, sight: { k: '관광', c: '#7447c9', i: '📸' },
  onsen: { k: '온천', c: '#c2410c', i: '♨️' }, activity: { k: '액티비티', c: '#0e8a8a', i: '🛷' }, hotel: { k: '숙소', c: '#55616d', i: '🏨' },
  taxi: { k: '택시', c: '#b7791f', i: '🚕' }, shop: { k: '쇼핑', c: '#9a6b12', i: '🛍️' }, etc: { k: '기타', c: '#6b7280', i: '📌' }
};
const typeOf = t => TYPES[t] || TYPES.etc;
const isMove = t => /flight|train|subway|tram|bus|walk|taxi/.test(t);

/* ---------- 저장 (예전 앱과 같은 키를 써서 기록이 그대로 이어져요) ---------- */
let S = { edits: {}, added: {}, deleted: {}, choice: {}, plan: {}, memo: {}, done: {}, check: {}, exp: [], fav: {}, ui: {} };
try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(S, JSON.parse(raw)); } catch (e) {}
['edits', 'added', 'deleted', 'choice', 'plan', 'memo', 'done', 'check', 'fav', 'ui'].forEach(k => { if (!S[k] || typeof S[k] !== 'object') S[k] = {}; });
if (!Array.isArray(S.exp)) S.exp = [];
if (!S.stayDone) { S.check.before1 = 1; S.stayDone = 1; } // 숙소 예약 완료(2026-12-02) → 체크리스트 자동 체크
if (!S.stay3Done) { S.check.before1 = 1; S.check.before21 = 1; delete S.check.before7; S.stay3Done = 1; } // 숙소 3곳·전세탕 예약 완료(2026-12-03), 7번은 셔틀 예약으로 바뀜
if (!S.curryDone) { S.check.before20 = 1; S.curryDone = 1; } // 비밀 카레 예약 완료(2026-12-26)
if (!S.kappaDone) { S.check.before2 = 1; S.kappaDone = 1; } // 카파 라이너 09:10편 예약 완료(2027-01-02)
if (!S.plan0124) { S.check.before3 = 1; S.check.before8 = 1; S.plan0124 = 1; } // 1/24 방법 결정·펭귄 산책 시작 확인(2027-01-01)
if (!S.fx819) { if (+(S.ui || {}).fx100 === 825) delete S.ui.fx100; S.fx819 = 1; } // 환율 기본값 819원으로 바뀜(2027-01-01)
if (!S.shuttleDone) { S.check.before7 = 1; S.shuttleDone = 1; } // 하나모미지 셔틀 1/26 예약 완료(2026-12-04)
if (!S.fxFix) { delete S.ui.fx100; S.fxFix = 1; } // 앱 전체 환율을 819원으로 맞춤(2027-01-02, 근민 지정)
if (!S.insDone) { S.check.before18 = 1; S.insDone = 1; } // 여행자보험 가입증명서 받음(2027-01-02)
if (!S.fx820) { delete S.ui.fx100; S.fx820 = 1; } // 앱 전체 환율을 820원으로 바꿈(2027-01-02 03:33, 근민 지정)
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { return false; } };
const cache = {
  get(k, maxAgeMs) { try { const v = JSON.parse(localStorage.getItem('c.' + k)); if (v && (!maxAgeMs || Date.now() - v.t < maxAgeMs)) return v.d; } catch (e) {} return null; },
  set(k, d) { try { localStorage.setItem('c.' + k, JSON.stringify({ t: Date.now(), d })); } catch (e) {} },
  age(k) { try { const v = JSON.parse(localStorage.getItem('c.' + k)); return v ? Date.now() - v.t : null; } catch (e) { return null; } }
};

/* ---------- 일본 시간. 주소에 ?now=2027-01-24T13:00 을 붙이거나 설정의 '미리 보기'로 여행 중 화면을 볼 수 있어요 ---------- */
const PREVIEW = (() => {
  let p = null;
  try { p = new URLSearchParams(location.search).get('now') || sessionStorage.getItem('preview'); } catch (e) {}
  if (!p) return null;
  const t = Date.parse(p.length <= 16 ? p + ':00+09:00' : p);
  return isNaN(t) ? null : { base: t, at: Date.now(), raw: p };
})();
const nowMs = () => PREVIEW ? PREVIEW.base + (Date.now() - PREVIEW.at) : Date.now();
const jst = () => new Date(nowMs() + 9 * 3600e3);
const jstDate = () => jst().toISOString().slice(0, 10);
const jstMin = () => { const d = jst(); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
const toMin = t => { const [h, m] = String(t || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
const fmt = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
const dur = m => { m = Math.max(0, Math.round(m)); return m >= 60 ? Math.floor(m / 60) + '시간' + (m % 60 ? ' ' + (m % 60) + '분' : '') : m + '분'; };
const dayOf = iso => DOW[new Date(iso + 'T00:00:00Z').getUTCDay()];
const md = iso => Number(iso.slice(5, 7)) + '/' + Number(iso.slice(8, 10));
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
const yen = v => '¥' + Math.round(v).toLocaleString('ko-KR');
const won = v => Math.round(v).toLocaleString('ko-KR') + '원';
const distKm = (a, b, c, d) => { const R = 6371, r = x => x * Math.PI / 180, x = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };

/* ---------- 장소·숙소 ---------- */
const allPlaces = () => (window.PLACES || []).flatMap(g => g.items);
const placeById = id => allPlaces().find(p => p.id === id) || null;
/* 숙소: 직접 고른 게 있으면 그것, 없으면 예약한 숙소(stay.js) */
const hotel = () => (S.hotel && placeById(S.hotel)) || (typeof stayNow === 'function' && stayNow() && placeById(stayNow().id)) || null;

/* ---------- 일정: 기본 데이터 + 내가 바꾼 것 ---------- */
const getDay = i => TRIP.days[i];
function wxDay() { return null; } // live.js 가 채워요
function planOf(day) {
  const p = S.plan[day.id] || 'auto';
  if (p === 'A') return 'A';
  if (p === 'B' && TRIP.planB && TRIP.planB[day.id]) return 'B';
  if (TRIP.variants && TRIP.variants[day.id] && TRIP.variants[day.id][p]) return p;
  const w = wxDay(day);
  return w && w.storm && TRIP.planB && TRIP.planB[day.id] ? 'B' : 'A';
}
function planChoices(day) {
  const out = [{ k: 'auto', label: '자동' }, { k: 'A', label: day.planLabel || '기본' }];
  const v = TRIP.variants && TRIP.variants[day.id];
  if (v) Object.keys(v).forEach(k => out.push({ k, label: v[k].label }));
  if (TRIP.planB && TRIP.planB[day.id]) out.push({ k: 'B', label: TRIP.planB[day.id].label || '악천후' });
  return out.length > 2 ? out : [];
}
function planInfo(day) {
  const pl = planOf(day);
  if (pl === 'B') return Object.assign({}, TRIP.planB[day.id], { label: TRIP.planB[day.id].label || '악천후 대체 일정' });
  if (pl !== 'A') return TRIP.variants[day.id][pl];
  return null;
}
function dayItems(day, forcePlan) {
  const pl = forcePlan || planOf(day);
  const B = (pl === 'B' && TRIP.planB && TRIP.planB[day.id]) || (TRIP.variants && TRIP.variants[day.id] && TRIP.variants[day.id][pl]);
  const src = B ? B.items : day.items;
  const J = window.JA || {}, C = window.COST || {}, H = hotel();
  const list = src.filter(it => !S.deleted[it.id]).concat(forcePlan ? [] : (S.added[day.id] || [])).map(it => {
    const e = S.edits[it.id];
    const o = Object.assign({}, it, e || {});
    o.edited = !!e; o.dayId = day.id; o.date = day.date;
    const ci = S.choice[it.id];
    const op = it.options ? (it.options[ci] || it.options[0]) : null;
    if (op) {
      o.optIdx = it.options[ci] ? ci : 0;
      o.place = op.name; o.note = op.note; o.hours = op.hours || it.hours; o.tel = op.tel; o.check = op.check || it.check;
      if (op.lat) { o.lat = op.lat; o.lon = op.lon; }
      if (op.wiki) o.wiki = op.wiki;
      o.cost = C[it.id + '#' + o.optIdx];
      o.ja = (e && e.ja) || J[it.id + '#' + o.optIdx] || J[it.id];
    } else {
      o.cost = it.cost ?? C[it.id] ?? C[it.from];
      o.ja = (e && e.ja) || J[it.id] || J[it.from] || it.ja;
    }
    const HS = it.stay ? placeById(it.stay) : H;
    if (it.type === 'hotel' && HS && !it.mine) { o.place = HS.title; o.lat = HS.lat; o.lon = HS.lon; o.ja = J[HS.id] || o.ja; if (!it.stay) o.sub = HS.sub; }
    return o;
  });
  return list.sort((a, b) => toMin(a.time) - toMin(b.time));
}
const dayRawItems = day => day.items.concat(((TRIP.planB || {})[day.id] || {}).items || [], ...Object.values((TRIP.variants || {})[day.id] || {}).map(x => x.items));
function findItem(id) {
  for (const day of TRIP.days) { const it = dayItems(day).find(x => x.id === id); if (it) return { day, it }; }
  return null;
}

/* ---------- 영업 상태 (저장된 영업시간 + 일본 시각으로 계산) ---------- */
function openState0(h, atMin, iso) {
  if (!h || !h.o || !h.c) return null;
  const o = toMin(h.o), c = toMin(h.c);
  const dow = new Date(iso + 'T00:00:00Z').getUTCDay();
  if (h.off && h.off.includes(dow)) return { open: false, txt: DOW[dow] + '요일 휴무' };
  const close = c <= o ? c + 1440 : c;
  const t = atMin < o && close > 1440 ? atMin + 1440 : atMin;
  if (h.o === '00:00' && h.c === '24:00') return { open: true, txt: '24시간' };
  if (h.b && (!h.bd || h.bd.includes(dow)) && t >= toMin(h.b[0]) && t < toMin(h.b[1])) return { open: false, txt: '쉬는 시간 · ' + h.b[1] + ' 다시 열어요' };
  if (t >= o && t < close) { const left = close - t; return { open: true, txt: '영업 중 · ' + h.c + ' 마감', soon: left <= 60 ? dur(left) + ' 뒤 마감' : '' }; }
  if (t < o) return { open: false, txt: h.o + ' 오픈' };
  return { open: false, txt: '영업 종료 (' + h.o + '~' + h.c + ')' };
}
const hoursText = h => !h ? '' : (h.o && h.c ? h.o + '~' + h.c : '') + (h.b ? ' · 쉬는 시간 ' + h.b.join('~') : '') + (h.off && h.off.length ? ' · ' + h.off.map(d => DOW[d]).join('·') + ' 휴무' : '') + (h.note ? ' · ' + h.note : '') + (h.v && h.v.ok ? ' · ✔ 확인됨 ' + md(h.v.d) : ' · ⚠ 확인 필요');
/* ---------- 공식 확인 (check.js) ----------
   영업시간·교통 정보마다 공식 사이트로 확인했는지 붙여요. 확인 안 된 건 '확인 필요'로 보여 주고, 영업 중/종료도 단정하지 않아요. */
function openState(h, atMin, iso) {
  const r = openState0(h, atMin, iso); if (!r) return r;
  if (!(h.v && h.v.ok)) { r.unk = true; r.txt += ' (확인 필요)'; if (r.soon) r.soon += ' (확인 필요)'; }
  return r;
}
function attachChecks() {
  const C = window.CHECK || { rides: {}, hours: {} };
  const items = [];
  const walk = o => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') { if (o.id && (o.hours || o.ride)) items.push(o); if (o.options) o.options.forEach(op => { if (op.hours) op.hours.v = C.hours['opt:' + op.name] || null; }); Object.keys(o).forEach(k => { if (k !== 'options' && typeof o[k] === 'object') walk(o[k]); }); } };
  walk(TRIP.days); walk(TRIP.planB || {}); walk(TRIP.variants || {});
  const A = C.alias || {};
  items.forEach(it => { if (it.hours) it.hours.v = C.hours[it.id] || C.hours[A[it.id]] || null; if (it.ride) it.ride.v = C.rides[it.id] || C.rides[A[it.id]] || null; });
  allPlaces().forEach(p => { if (p.hours) p.hours.v = C.hours[p.id] || null; });
}
attachChecks();

/* ---------- 다음 열차·버스 (check.js 에 확인된 시각표가 있을 때만) ---------- */
function nextDeps(r, fromMin, n) {
  return r && r.v && r.v.times ? r.v.times.map(toMin).filter(t => t >= fromMin).slice(0, n) : [];
}

/* ---------- 일정 점검: 휴무·막차·이동 시간·날씨 ---------- */
function checkDay(day, items) {
  const out = [], w = wxDay(day);
  const add = (it, msg) => out.push({ id: it.id, time: it.time, title: it.title, msg });
  items.forEach((it, i) => {
    const t = toMin(it.time), nx = items[i + 1];
    if (it.hours) { const os = openState(it.hours, t, day.date); if (os && !os.open) add(it, '예정 시각에 ' + os.txt); }
    if (it.ride && nx) { const arr = t + (it.ride.min || 0); if (arr > toMin(nx.time)) add(it, '도착 예상 ' + fmt(arr) + '인데 다음 일정이 ' + nx.time + '예요'); }
    if (w && it.wx) {
      if (it.wx.wind && w.gust >= it.wx.wind) add(it, '돌풍 ' + w.gust.toFixed(0) + 'm/s 예보 · ' + it.wx.msg);
      else if (it.wx.snow && w.snow >= it.wx.snow) add(it, '적설 ' + w.snow.toFixed(0) + 'cm 예보 · ' + it.wx.msg);
      else if (it.wx.warm && w.hi >= it.wx.warm) add(it, '최고 ' + Math.round(w.hi) + '° 예보 · ' + it.wx.msg);
      else if (it.wx.cold != null && w.lo <= it.wx.cold) add(it, '최저 ' + Math.round(w.lo) + '° 예보 · ' + (it.wx.cmsg || it.wx.msg));
    }
  });
  return out;
}

/* ---------- 여행 단계와 '지금' ---------- */
function tripPhase() {
  const t = jstDate();
  return t < TRIP.start ? 'before' : t > TRIP.end ? 'after' : 'during';
}
const todayIdx = () => TRIP.days.findIndex(d => d.date === jstDate());
function nowNext() {
  const i = todayIdx(); if (i < 0) return null;
  const day = TRIP.days[i], items = dayItems(day), m = jstMin();
  let cur = null, next = null;
  items.forEach(it => { if (toMin(it.time) <= m) cur = it; else if (!next) next = it; });
  return { i, day, items, cur, next, m };
}

/* ---------- 비용 ---------- */
// 1엔 = ?원. 앱의 모든 엔→원 환산은 이 값 하나로 해요. 기본 ¥100 = 820원(2027-01-02, 근민 지정), 지갑에서 바꾸면 S.ui.fx100 에 저장
const FX_DEFAULT = 820;
const rate = (+S.ui.fx100 > 0 ? +S.ui.fx100 : FX_DEFAULT) / 100;
const fxTxt = () => '¥100 = ' + Math.round(rate * 100).toLocaleString('ko-KR') + '원';
if (window.STAYS) STAYS.forEach(s => { if (!s.price.paid) s.price.krw = Math.round(s.price.jpy * rate); });
let liveRate = cache.get('fx') || rate; // 환율 계산기만 실시간 값(live.js)
const EXCAT = t => t === 'food' ? '식비' : t === 'dessert' ? '디저트·간식' : (isMove(t) || t === 'hotel') ? '교통' : /sight|activity|onsen/.test(t) ? '입장료·체험' : t === 'shop' ? '쇼핑' : '기타';
const dayCostRows = items => items.filter(it => it.cost > 0).map(it => ({ id: it.id, time: it.time, title: it.title.replace(/^(점심|저녁|간식|야식|디저트(·쇼핑)?)\s*:\s*/, ''), place: it.place, cat: EXCAT(it.type), amt: it.cost * 2 }));
const dayEstimate = day => dayCostRows(dayItems(day)).reduce((a, r) => a + r.amt, 0);
if (window.PREPAID) PREPAID.rows.forEach(r => { if (r.jpy) r.unit = Math.round(r.jpy * rate); }); // 엔화로 낸 것은 앱 환율을 따라요(엑셀과 같음)
const prepaidTotal = () => (window.PREPAID ? PREPAID.rows.reduce((a, r) => a + r.unit * r.n, 0) : 0);
/* 전체 경비(원). 엑셀 결제내역과 같은 방식: 1인 금액을 원으로 반올림한 뒤 × 2 */
const costSum = () => {
  const P = window.PREPAID || {}, w = y => Math.round(y * rate), pre = prepaidTotal();
  const stay = (window.STAYS || []).filter(s => !s.price.paid).reduce((a, s) => a + w(s.price.jpy), 0) + w((P.onsite || []).reduce((a, o) => a + o.jpy, 0));
  const days = TRIP.days.reduce((a, d) => a + dayCostRows(dayItems(d)).reduce((b, r) => b + w(r.amt / 2) * 2, 0), 0);
  const rows = (P.later || []).map(r => ({ t: r.t, d: r.d, jpy: (r.jpy || 0) * r.n, krw: (r.krw != null ? r.krw : w(r.jpy)) * r.n })), later = rows.reduce((a, r) => a + r.krw, 0);
  return { pre, stay, days, later, rows, total: pre + stay + days + later };
};
/* 엑셀 결제내역과 같은 세 묶음: 결제완료 · 결제예정 · 예상. 항목마다 { t, d, krw } */
const PREPAID_LATER_PLAN = r => /패스/.test(r.t); // 아직 안 샀지만 살 것 = 결제예정
const costGroups = () => {
  const P = window.PREPAID || {}, w = y => Math.round(y * rate), mk = (t, items) => ({ t, items, sum: items.reduce((a, x) => a + x.krw, 0) });
  const done = (P.rows || []).map(r => ({ t: r.t, d: r.d + (r.n > 1 ? ' · ' + won(r.unit) + ' × ' + r.n + '명' : ''), krw: r.unit * r.n }));
  const plan = [], est = [];
  (window.STAYS || []).filter(s => !s.price.paid).forEach(s => plan.push({ t: s.name, d: '체크인 때 현장 결제 ' + yen(s.price.jpy), krw: w(s.price.jpy) }));
  TRIP.days.forEach(d => dayCostRows(dayItems(d)).forEach(x => {
    const it = { t: x.title, d: md(d.date) + ' ' + x.time + ' · ' + x.cat + ' · 2명 ' + yen(x.amt), krw: w(x.amt / 2) * 2 };
    (/예약 완료/.test(x.title) || x.id === 'j3c' ? plan : est).push(it);
  }));
  (P.onsite || []).forEach(o => (o.jpy ? est : plan).push({ t: o.t, d: o.jpy ? '숙소 현장 결제 ' + yen(o.jpy) : '호텔 서비스 · 0원', krw: w(o.jpy) }));
  (P.later || []).forEach(r => (PREPAID_LATER_PLAN(r) ? plan : est).push({ t: r.t, d: r.d + ' × ' + r.n + '명', krw: (r.krw != null ? r.krw : w(r.jpy)) * r.n }));
  const g = [mk('결제완료', done), mk('결제예정', plan), mk('예상 (아직 안 정해진 추정)', est)];
  return { g, total: g.reduce((a, x) => a + x.sum, 0) };
};
const expOf = date => S.exp.filter(e => !date || e.d === date);
const expSum = date => expOf(date).reduce((a, e) => a + (e.jpy || 0), 0);

/* ---------- 구글 지도 링크 ---------- */
const gmap = (it) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(it.ja || (it.lat + ',' + it.lon));
const gdir = (to, from, mode) => 'https://www.google.com/maps/dir/?api=1' + (from ? '&origin=' + from.lat + ',' + from.lon : '') + '&destination=' + (to.ja ? encodeURIComponent(to.ja) : to.lat + ',' + to.lon) + '&travelmode=' + (mode || 'transit');

/* ---------- 장소별 일본어 고르기 ---------- */
function spotKinds(it) {
  const t = it.type, s = [it.title, it.sub, it.place, it.wiki].join(' '), k = [];
  if (t === 'flight' || /walk|etc/.test(t) && /공항|空港|터미널|출국|세관/.test(s)) k.push('airport');
  if (/train|subway|tram/.test(t)) k.push('station');
  if (t === 'bus') k.push('bus');
  if (t === 'taxi') k.push('taxi');
  if (!k.length) {
    if (t === 'onsen' || /온천|温泉/.test(it.title + (it.wiki || '')) && t === 'sight') k.push('onsen');
    if (t === 'sight' && /동물원|動物園/.test(s)) k.push('zoo');
    if (/라멘|ラーメン/.test(s)) k.push('ramen');
    if (/시장|市場/.test(s)) k.push('market');
    if (/편의점|세이코마트|コンビニ|セイコーマート/.test(s)) k.push('conveni');
    if (t === 'activity' || /썰매|ソリ|スノー/.test(s)) k.push('snow');
    if (/로프웨이|전망|TV탑|야경|モイワ|藻岩|テレビ塔|JRタワー/.test(s)) k.push('view');
    if (/쇼핑|기념품|드럭/.test(s) && k.length < 2) k.push('shop');
    const base = { food: 'food', dessert: 'dessert', shop: 'shop', hotel: 'hotel', sight: 'sight' }[t];
    if (base && !k.includes(base) && k.length < 2) k.push(base);
  }
  return k.filter(x => (window.SPOT_JA || {})[x]).slice(0, 2);
}

/* ---------- 체크리스트 ---------- */
const CHECKS = {
  before: { t: '출발 전 할 일', items: ['Visit Japan Web 등록 (입국·세관 QR, 체재지는 첫날 숙소 뷰 호텔)', '숙소 예약 (완료 · 뷰 호텔 2박 현장 결제, 하나모미지·호케 클럽 결제 완료)', '카파 라이너 1/25 삿포로역 09:10 → 조잔케이 오하시 10:06 예약 (완료 · 2명 ¥2,920 결제 · 환불은 1/25 07:10까지)', '2일차(1/24 일) 이동 방법 결정 (완료 · 투어 없이 JR·노선버스·택시)', '로밍·eSIM 준비', '엔화 환전 또는 트래블카드', '교통카드 준비 (아이폰 Suica 또는 실물 카드)', '하나모미지 무료 셔틀(1/26 10:00 호텔 → 삿포로역) 예약 (완료 · 12/4 접수, 2명)', '아사히야마 동물원 펭귄 산책 시작 확인 (완료 · 2026.12.20 시작, 매일 11:00·14:30)', '위탁 수하물 추가 여부 결정 (에어부산은 1/24 16:30까지)', '앱을 휴대폰 홈 화면에 추가', '1/24 JR 좌석 지정 2번: 라이라쿠 3호 삿포로 07:13 → 아사히카와 08:40, 카무이 42호 아사히카와 20:00 → 삿포로 21:25 · 패스를 산 뒤 꼭 따로 해야 해요 (전석 지정석, 1/24 좌석은 이미 예약 열림)', '아사히카와 동물원 버스용 동전·1,000엔 지폐 (Suica 같은 교통카드 안 됨)', '1/24 전세 택시 예약 (문의 메일 보냄 · 답장 기다리는 중): 오쿠야마 택시 · 답장이 없으면 전화 090-6442-4244 · 14:30 동물원 정문 → 비에이 → 흰수염 폭포·청의호수 라이트업 → 아사히카와역 (3시간 30분 ¥22,190)', '귀국날 에어부산 모바일 체크인 (신치토세 카운터는 출발 1시간 전 마감)', 'JR 삿포로-후라노 에어리어 패스 사기: 2명 ¥22,000 (1인 ¥11,000, 일본 역에서 사면 ¥12,000) · JR-EAST Train Reservation에서 시작일 1/23으로 · 살 때 여권 번호 필요 · 따로 사는 표(1인 ¥12,110)보다 1인 ¥1,110 싸요 · 1/2에는 사이트 점검 중이었어요', 'VJW QR·항공권·숙소 3곳 예약 화면·하나모미지 바우처를 캡처해 사진첩에 저장', '이스타항공 온라인 체크인 (1/22 14:10부터, 두 사람 각각)', '여행자보험 가입 확인서 받기 (완료 · 2명 모두 1/23~1/27 정상 가입 · 더보기 → 지갑 → 증빙 사진에 있어요)', '숙소 무료 취소 기한 확인 (하나모미지 1/17 23:59 · 뷰 호텔 1/21 23:59 · 호케 클럽은 12/4 02:55 뒤 환불 불가)', '비밀 카레 레스토랑 1/25(월) 11:00 2명 예약 (완료 · 12/26 · 합계 ¥6,270 현장 선결제)', '하나모미지 전세탕 덴노유 1/25 15:00 예약 (완료 · 호텔 서비스로 무료 예정)', '하나모미지 석식 알레르기 있으면 1/24 17시까지 알리기 (없으면 체크)', '하나모미지 보상 메일(12/26, 요리 업그레이드·전세탕 서비스) 화면을 캡처해 사진첩에 저장 (앱 증빙 사진에도 캡처를 넣어 두었어요) · 체크인 때 보여 주며 확인', '1/25 10:55까지 비밀 카레 접수처(야마노 카제마치, 조잔케이 니시 2-3) 도착 · ¥6,270 현금 또는 카드 준비', '통역기·AI 써 보기 (초대 링크로 연결된 휴대폰에서 마이크 허용)', '1/24 저녁 야키니쿠 와지마 예약 (구루나비 온라인 또는 0166-74-3310 · 18:25 · 2명)', '1/26 Plan 정하기 (전날 밤 날씨·썰매장 운영 보고 A 히쓰지가오카 · B 다키노 · C 모에레누마 · D 오타루)', '1/26 오뎅 잇페이 자리 확인 전화 (011-251-1688 · 17:00 오픈 직후)', '1/23 신치토세공항역에서 JR 패스 실물 받기: JR 안내소 옆 여권 인식 발매기 07:00~22:00 · 두 사람 여권 원본 필요 (사본 안 됨) · 좌석 지정표도 같이 받기'] },
  pack: { t: '짐 싸기', items: ['여권', '롱패딩', '방수·미끄럼 방지 신발 또는 신발 아이젠', '장갑·귀마개·목도리', '붙이는 핫팩', '썰매용 방수 바지·여벌 양말', '보조배터리', '충전기 + 11자 돼지코 (일본은 100V·A타입 콘센트)', '상비약 (감기약·소화제)', '립밤·핸드크림 (건조함)', '선글라스 (눈 반사)', '에코백 (편의점 봉투 유료)'] },
  eat: { t: '홋카이도 먹킷리스트', items: ['징기스칸 (양고기 구이)', '수프카레', '삿포로 미소라멘', '아사히카와 쇼유라멘', '시메 파르페 (밤 디저트)', '오뎅 (1/26 잇페이)', '소고기 야키니쿠 (1/24 아사히카와 와지마)', '말차 아이스크림 (1/26 교쿠스이엔)', '카이센동 (해산물 덮밥)', '게 (털게·대게)', '신코야키 (닭 반 마리 구이)', '잔기 (홋카이도식 닭튀김)', '홋카이도 우유 소프트크림', '롯카테이 버터샌드', '르타오 치즈케이크', '시로이 코이비토', '로이스 생초콜릿', '세이코마트 핫셰프 가츠동', '가라나 음료 (홋카이도 탄산)', '삿포로 클래식 맥주 (홋카이도 한정)', '자가포쿠루 (감자 과자)', '온천 만쥬'] },
  buy: { t: '기념품·선물', items: ['부모님: 롯카테이 마르세이 버터샌드', '부모님: 로이스 생초콜릿 (보냉백)', '친구들: 시로이 코이비토', '친구들: 자가포쿠루 (공항 인기, 품절 잦음)', '우리: 유리 공예 커플 컵 (오타루 갈 때)', '우리: 스노우 미쿠·홋카이도 한정 굿즈', '돈키호테: 화장품·약·간식', '면세 환급 서류·영수증 챙기기'] },
  home: { t: '귀국 전날 밤 짐 정리', items: ['면세로 산 물건·영수증은 기내 가방에 (내일 세관 확인)', '잼·소스 같은 액체 기념품은 위탁 가방에', '보조배터리는 기내 가방에', '짐 무게 확인 (위탁 15kg · 기내 10kg)', '호텔 금고·냉장고·콘센트 비었는지', '남은 교통카드 잔액·동전은 편의점에서 쓰기', '에어부산 모바일 체크인', '여권 위치 확인', '내일 알람 7시 전후'] }
};
/* 출발 전 할 일의 마감 (CHECKS.before 번호 → [날짜, 메모]) */
const DUE = { 26: ['2027-01-17', '일주일 전쯤'], 27: ['2027-01-25', '전날 밤'], 28: ['2027-01-26', '당일 오후'], 23: ['2027-01-20', '출발 전에'], 25: ['2027-01-20', '출발 전에 한 번'], 11: ['2027-01-11', '패스 산 바로 뒤에'], 24: ['2027-01-25', '10:55까지'], 29: ['2027-01-23', '공항에 도착하면'], 13: ['2027-01-05', '이날까지 답장 없으면 전화'], 19: ['2027-01-17', '하나모미지 무료 취소 마지막 날'], 4: ['2027-01-20', ''], 5: ['2027-01-20', ''], 6: ['2027-01-20', ''], 15: ['2027-01-10', '사이트가 열리면 바로'], 10: ['2027-01-20', ''], 0: ['2027-01-22', '출발 전날까지'], 16: ['2027-01-22', ''], 17: ['2027-01-22', '14:10부터'], 9: ['2027-01-24', '16:30까지'], 12: ['2027-01-24', ''], 22: ['2027-01-24', '17시까지'], 14: ['2027-01-26', '출발 24시간 전부터'] };
const dueLeft = () => Object.entries(DUE).filter(([i]) => !S.check['before' + i]).map(([i, [d, note]]) => ({ i: Number(i), key: 'before' + i, d, note, t: CHECKS.before.items[i] })).sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
