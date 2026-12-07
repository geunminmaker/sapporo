/* 실시간: 날씨(Open-Meteo), 환율(frankfurter), 내 위치, 사진(위키백과) — 모두 키 없이 동작 */
'use strict';
const WX = { 0: '맑음', 1: '대체로 맑음', 2: '구름 조금', 3: '흐림', 45: '안개', 48: '안개', 51: '이슬비', 53: '이슬비', 55: '이슬비', 56: '어는 이슬비', 57: '어는 이슬비', 61: '비', 63: '비', 65: '강한 비', 66: '어는 비', 67: '어는 비', 71: '눈', 73: '눈', 75: '폭설', 77: '싸락눈', 80: '소나기', 81: '소나기', 82: '강한 소나기', 85: '눈보라', 86: '강한 눈보라', 95: '뇌우', 96: '뇌우·우박', 99: '뇌우·우박' };
const WXI = c => c == null ? '🌡️' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? '❄️' : (c >= 51 && c <= 67) || (c >= 80 && c <= 82) ? '🌧️' : c >= 95 ? '⛈️' : c <= 1 ? '☀️' : c === 2 ? '⛅' : c >= 45 && c <= 48 ? '🌫️' : '☁️';
const AREAS = { sapporo: [43.0618, 141.3545], jozankei: [42.968, 141.166], asahikawa: [43.7627, 142.3581], biei: [43.4936, 142.6141], gimhae: [35.1796, 128.9382] };
const wx = { now: null, days: {}, hours: {}, at: null, live: false };

function stormOf(d) {
  const r = [];
  if (d.gust >= 17) r.push('돌풍 ' + d.gust.toFixed(0) + 'm/s');
  if (d.snow >= 20) r.push('적설 ' + d.snow.toFixed(0) + 'cm');
  if (d.code === 75 || d.code === 86) r.push(WX[d.code]);
  return r;
}
function ingestWeather(k, j) {
  if (k === 'sapporo' && j.current) wx.now = j.current;
  const hr = j.hourly;
  if (hr) {
    Object.keys(wx.hours).filter(x => x.startsWith(k + '|')).forEach(x => delete wx.hours[x]);
    hr.time.forEach((t, i) => { const key = k + '|' + t.slice(0, 10); (wx.hours[key] = wx.hours[key] || []).push({ h: Number(t.slice(11, 13)), t: hr.temperature_2m[i], sn: hr.snowfall[i] || 0, pp: hr.precipitation_probability[i], code: hr.weather_code[i] }); });
  }
  const dl = j.daily; if (!dl) return;
  dl.time.forEach((t, i) => {
    const d = { code: dl.weather_code[i], hi: dl.temperature_2m_max[i], lo: dl.temperature_2m_min[i], snow: dl.snowfall_sum[i] || 0, pop: dl.precipitation_probability_max[i], gust: dl.wind_gusts_10m_max[i] || 0, sunrise: (dl.sunrise[i] || '').slice(11), sunset: (dl.sunset[i] || '').slice(11) };
    d.reasons = stormOf(d); d.storm = d.reasons.length > 0;
    // 녹았다 어는 빙판 / 어는 비
    d.ice = !d.storm && d.hi >= 1 && d.lo <= -2;
    wx.days[k + '|' + t] = d;
  });
}
async function loadWeather(force) {
  let got = false;
  await Promise.all(Object.keys(AREAS).map(async k => {
    let j = force ? null : cache.get('wx.' + k, 20 * 60e3);
    if (!j) {
      try {
        const [la, lo] = AREAS[k];
        const u = 'https://api.open-meteo.com/v1/forecast?latitude=' + la + '&longitude=' + lo + '&timezone=Asia%2FTokyo&forecast_days=16&wind_speed_unit=ms&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,snowfall&daily=weather_code,temperature_2m_max,temperature_2m_min,snowfall_sum,precipitation_probability_max,wind_gusts_10m_max,sunrise,sunset&hourly=temperature_2m,snowfall,precipitation_probability,weather_code';
        const res = await fetch(u); if (!res.ok) throw 0; j = await res.json(); cache.set('wx.' + k, j); got = true;
      } catch (e) { j = cache.get('wx.' + k); }
    }
    if (j) ingestWeather(k, j);
  }));
  const age = cache.age('wx.sapporo');
  wx.at = age == null ? null : Date.now() - age;
  wx.live = age != null && age < 60 * 60e3;
  wx.tried = true;
  return got;
}
/* 그날 그 지역 예보. 예보 범위(16일) 밖이면 null → 화면에서 1월 평년값을 보여 줘요 */
wxDay = function (day) { // eslint-disable-line no-global-assign
  const d = wx.days[day.area.key + '|' + day.date];
  if (PREVIEW && !d) return null;
  return d || null;
};
const wxNormal = day => TRIP.normals[day.area.key] || TRIP.normals.sapporo;
const wxHours = (day, areaKey) => wx.hours[(areaKey || day.area.key) + '|' + day.date] || [];
function clothes(lo) {
  if (lo == null) return '';
  return lo <= -12 ? '롱패딩 + 기모 내의 + 넥워머·귀마개. 핫팩 필수' : lo <= -7 ? '롱패딩 + 니트 + 장갑·목도리. 핫팩 챙기기' : '패딩 + 니트, 장갑. 실내는 더워서 벗기 쉬운 옷';
}

/* ---------- 환율 ---------- */
let rateLive = false, rateDate = null;
async function loadRate() {
  const c = cache.get('fx', 3 * 3600e3);
  if (c) { liveRate = c; rateLive = true; rateDate = cache.get('fxd'); return; }
  try {
    const r = await fetch('https://api.frankfurter.app/latest?from=JPY&to=KRW'); const j = await r.json();
    if (j && j.rates && j.rates.KRW) { liveRate = j.rates.KRW; rateDate = j.date; rateLive = true; cache.set('fx', liveRate); cache.set('fxd', j.date); }
  } catch (e) { rateDate = cache.get('fxd'); }
}

/* ---------- 내 위치 (버튼을 눌러 켰을 때만) ---------- */
const geo = { on: false, pos: null, err: null, watch: null, subs: [] };
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const GEO_DENIED = IOS ? '아이폰이 이 앱의 위치를 막고 있어요. 설정 → 개인정보 보호 및 보안 → 위치 서비스 → \'Safari 웹 사이트\'를 \'앱을 사용하는 동안\' + 정확한 위치 켬으로 바꾼 뒤 아래 \'위치 다시 켜기\'를 눌러 주세요 (홈 화면 앱도 이 설정을 따라요)' : '위치 권한이 꺼져 있어요. 휴대폰 설정 → 애플리케이션 → (삼성 인터넷 또는 Chrome) → 권한 → 위치를 \'앱 사용 중에만 허용\'으로 바꾼 뒤 아래 \'위치 다시 켜기\'를 눌러 주세요';
function geoStart(byTap) {
  if (!navigator.geolocation) { geo.err = '이 브라우저는 위치를 지원하지 않아요'; return Promise.resolve(null); }
  return new Promise(res => {
    let first = true;
    const ok = p => { geo.pos = { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, t: Date.now() }; geo.on = true; geo.err = null; geo.errCode = 0; S.ui.geo = 1; save(); geo.subs.forEach(f => { try { f(geo.pos); } catch (e) {} }); if (first) { first = false; res(geo.pos); } };
    let coarse = false;
    const no = e => { if (e.code !== 1 && !coarse) { coarse = true; navigator.geolocation.getCurrentPosition(ok, no, { enableHighAccuracy: false, maximumAge: 5 * 60e3, timeout: 15e3 }); return; } // 이미 위치를 받은 뒤 잠깐 끊긴 건 오류로 보지 않아요. 아이폰 홈 화면 앱은 화면을 누르지 않고 자동으로 위치를 물으면 거부로 답할 때가 있어서, 자동 시도의 거부는 '다시 켜기' 안내만 해요
      if (geo.pos && Date.now() - geo.pos.t < 10 * 60e3 && e.code !== 1) { if (first) { first = false; res(geo.pos); } return; }
      geo.err = e.code === 1 ? (byTap ? GEO_DENIED : '위치를 다시 켜려면 아래 \'위치 다시 켜기\'를 눌러 주세요') : e.code === 3 ? '위치를 찾는 데 시간이 너무 걸렸어요. 실내라면 창가로 가서 \'위치 다시 켜기\'를 눌러 주세요' : '지금 위치를 잡지 못했어요 (GPS 신호 없음). 잠시 뒤 \'위치 다시 켜기\'를 눌러 주세요'; geo.errCode = e.code; if (first) { first = false; res(null); } };
    if (geo.watch != null) navigator.geolocation.clearWatch(geo.watch);
    geo.watch = navigator.geolocation.watchPosition(ok, no, { enableHighAccuracy: true, maximumAge: 30e3, timeout: 15e3 });
  });
}
function geoStop() { if (geo.watch != null) navigator.geolocation.clearWatch(geo.watch); geo.watch = null; geo.on = false; geo.pos = null; delete S.ui.geo; save(); }
/* 지금 위치에서 그 장소까지: 직선거리×1.3, 걷는 속도 분당 75m 로 어림 */
function travelTo(it) {
  if (!geo.pos || !it || !it.lat) return null;
  const km = distKm(geo.pos.lat, geo.pos.lon, it.lat, it.lon) * 1.3;
  return { km, walkMin: Math.round(km * 1000 / 75), far: km > 2.5 };
}

/* ---------- 장소 사진 (일본어 위키백과) ---------- */
const photoMem = {};
async function wikiPhoto(title) {
  if (!title) return null;
  if (photoMem[title] !== undefined) return photoMem[title];
  const c = cache.get('wp.' + title, 30 * 864e5);
  if (c) return (photoMem[title] = c);
  try {
    const res = await fetch('https://ja.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title.replace(/ /g, '_')));
    if (!res.ok) throw 0;
    const j = await res.json();
    const src = (j.thumbnail && j.thumbnail.source) || (j.originalimage && j.originalimage.source);
    const v = src ? { src: src.replace(/\/(\d+)px-/, '/800px-'), title: j.title } : { src: null };
    cache.set('wp.' + title, v);
    return (photoMem[title] = v);
  } catch (e) { return (photoMem[title] = null); }
}
function hydratePhotos(root) {
  $$('[data-wiki]', root).forEach(async box => {
    const p = await wikiPhoto(box.dataset.wiki);
    if (p && p.src) { const img = new Image(); img.alt = ''; img.loading = 'lazy'; img.onload = () => { box.appendChild(img); box.classList.add('has'); const c = document.createElement('span'); c.className = 'cr'; c.textContent = '사진: 위키백과 「' + p.title + '」'; box.appendChild(c); }; img.onerror = () => box.remove(); img.src = p.src; }
    else if (box.classList.contains('photo')) box.remove();
  });
}

/* ---------- JR 홋카이도 공식 운행정보 ----------
   GitHub Actions(.github/workflows/jr-status.yml)가 10분마다 JR 홋카이도 공식 JSON을 받아 jr-data 브랜치에 올려요.
   여기서는 그 파일을 읽기만 해요. 공식 정보의 날짜(12/2 같은)가 일정 날짜와 맞을 때만 그날 상태로 보여 줘요. */
const JR_URL = 'https://raw.githubusercontent.com/geunminmaker/sapporo/jr-data/jr.json';
const JR_PAGE = 'https://www3.jrhokkaido.co.jp/webunkou/';
const JR_LINES = { airport: ['spo', '쾌속 에어포트'], express: ['spo', '특급 (삿포로 근교)'], expressN: ['dohoku', '특급 (도호쿠)'], furano: ['dohoku', '후라노선'] };
const jr = { d: null, at: null, err: false };
async function loadJR(force) {
  let j = force ? null : cache.get('jr', 4 * 60e3);
  if (!j) {
    try { const r = await fetch(JR_URL + '?t=' + Math.floor(Date.now() / 120e3), { cache: 'no-store' }); if (!r.ok) throw 0; j = await r.json(); cache.set('jr', j); jr.err = false; }
    catch (e) { j = cache.get('jr'); jr.err = true; }
  }
  jr.d = j; jr.at = j && j.fetchedAt ? Date.parse(j.fetchedAt) : null;
}
const jrStale = () => !jr.at || Date.now() - jr.at > 45 * 60e3;
/* 공식 정보에서 그 날짜(YYYY-MM-DD)의 데이터. 오늘·내일만 있어요 */
function jrDay(area, date) {
  const a = jr.d && jr.d.areas && jr.d.areas[area]; const k = a && (a.ko && !a.ko.error ? a.ko : a.ja); if (!k) return null;
  const want = Number(date.slice(5, 7)) + '/' + Number(date.slice(8, 10));
  for (const w of ['today', 'tomorrow']) if (k[w] && k[w].date === want) return Object.assign({ which: w, time: k.time }, k[w]);
  return null;
}
function jrLineState(key, date) {
  const [area, label] = JR_LINES[key], d = jrDay(area, date); if (!d) return null;
  const s = d.lines[key === 'expressN' ? 'express' : key];
  return { label, s, time: d.time, which: d.which };
}
const JR_S = { 0: ['ok', '🟢', '운휴·지연 정보 없음'], 1: ['bad', '🔴', '운휴·30분 이상 지연·운전 보류 있음'], 2: ['off', '⚪', '서비스 시간 외'] };
/* 그날 일정이 쓰는 JR 노선 */
function jrKeysOfLine(l) {
  const ks = []; l = l || ''; if (!/JR/.test(l)) return ks;
  if (/에어포트/.test(l)) ks.push('airport'); if (/특급/.test(l)) ks.push('express', 'expressN'); if (/후라노/.test(l)) ks.push('furano');
  return ks;
}
function jrKeysOf(day) {
  const ks = new Set();
  dayItems(day).forEach(it => jrKeysOfLine(it.ride && it.ride.line).forEach(k => ks.add(k)));
  return [...ks];
}
/* 그날 우리 노선 중 운휴·지연이 있는지 */
function jrBad(day) { return jrKeysOf(day).map(k => jrLineState(k, day.date)).filter(r => r && r.s === 1).map(r => r.label); }
function jrNotes(date, areas) {
  const out = [], seen = new Set();
  areas.forEach(a => { const d = jrDay(a, date); (d && d.notes || []).forEach(n => { const k = n.title + n.text; if (!seen.has(k)) { seen.add(k); out.push(n); } }); });
  return out;
}
function jrFoot() {
  const t = jr.d && jr.d.areas && jr.d.areas.spo && jr.d.areas.spo.ko && jr.d.areas.spo.ko.time;
  return '<p class="jr-foot">출처: <a href="' + JR_PAGE + '" target="_blank" rel="noopener">JR 홋카이도 공식 운행정보</a>' + (t ? ' · ' + esc(t) : '') + (jr.at ? ' · 앱이 받은 때 ' + agoText(jr.at) : '') + '</p>' +
    (jrStale() ? '<p class="alert">⚠️ 받은 지 오래된 정보예요' + (jr.err ? ' (지금 연결이 안 돼요)' : '') + '. 타기 전에 공식 운행정보를 직접 확인하세요.</p>' : '');
}
/* 일정 날짜 하나에 대한 JR 상태 블록. 공식 정보에 그 날짜가 없으면(오늘·내일이 아니면) 안내만 */
function jrBlockHtml(day, keys) {
  keys = keys || jrKeysOf(day); if (!keys.length) return '';
  if (!jr.d) return '<div class="jr"><p class="muted">JR 운행정보를 아직 못 받았어요.</p><p class="jr-foot"><a href="' + JR_PAGE + '" target="_blank" rel="noopener">JR 홋카이도 공식 운행정보 열기</a></p></div>';
  const rows = keys.map(k => jrLineState(k, day.date)).filter(Boolean);
  if (!rows.length) return '<div class="jr"><p class="muted">JR 공식 운행정보는 오늘·내일 것만 나와요. ' + md(day.date) + ' 정보는 전날부터 여기에 떠요.</p><p class="jr-foot"><a href="' + JR_PAGE + '" target="_blank" rel="noopener">JR 홋카이도 공식 운행정보 열기</a></p></div>';
  const notes = jrNotes(day.date, [...new Set(keys.map(k => JR_LINES[k][0]))]);
  return '<div class="jr"><ul class="jr-l">' + rows.map(r => { const S2 = JR_S[r.s] || JR_S[2]; return '<li class="' + S2[0] + '"><span>' + S2[1] + '</span><b>' + esc(r.label) + '</b><em>' + S2[2] + '</em></li>'; }).join('') + '</ul>' +
    notes.map(n => '<p class="jr-n">' + (n.title ? '<b>' + esc(n.title) + '</b> ' : '') + esc(n.text) + (n.time ? ' <small>(' + esc(n.time) + ')</small>' : '') + '</p>').join('') + jrFoot() + '</div>';
}
/* 홈 카드: 지금 JR 홋카이도 전체(삿포로 근교·도호쿠) + 여행 날이면 우리 노선 */
function jrCardHtml() {
  if (!jr.d) return '';
  const today = jstDate(), td = TRIP.days.find(d => d.date === today), tm = TRIP.days.find(d => d.date === new Date(Date.parse(today) + 864e5).toISOString().slice(0, 10));
  let h = '<section class="card"><div class="card-h"><h2>🚆 JR 운행정보</h2><span class="muted">실시간 · 공식</span></div>';
  const shown = new Set();
  [td, tm].forEach((d, i) => { if (d && jrKeysOf(d).length) jrNotes(d.date, [...new Set(jrKeysOf(d).map(k => JR_LINES[k][0]))]).forEach(n => shown.add(n.title + n.text)); });
  [td, tm].forEach((d, i) => { if (d && jrKeysOf(d).length) h += '<h3 class="jr-h">' + (i ? '내일' : '오늘') + ' ' + md(d.date) + ' 우리 열차</h3>' + jrBlockHtml(d).replace(/<p class="jr-foot">[\s\S]*$/, '</div>'); });
  const areaRow = (key, label) => { const d = jrDay(key, today); if (!d) return ''; const S2 = JR_S[d.area] || JR_S[2]; return '<li class="' + S2[0] + '"><span>' + S2[1] + '</span><b>' + label + '</b><em>' + S2[2] + '</em></li>'; };
  h += '<h3 class="jr-h">지금 지역 전체</h3><ul class="jr-l">' + areaRow('spo', '삿포로 근교') + areaRow('dohoku', '도호쿠 (아사히카와·비에이)') + '</ul>';
  const ns = jrNotes(today, ['spo', 'dohoku']).filter(n => !shown.has(n.title + n.text));
  h += ns.map(n => '<p class="jr-n">' + (n.title ? '<b>' + esc(n.title) + '</b> ' : '') + esc(n.text) + '</p>').join('');
  return h + jrFoot() + '</section>';
}
