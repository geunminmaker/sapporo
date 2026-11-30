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
  if (c) { rate = c; rateLive = true; rateDate = cache.get('fxd'); return; }
  try {
    const r = await fetch('https://api.frankfurter.app/latest?from=JPY&to=KRW'); const j = await r.json();
    if (j && j.rates && j.rates.KRW) { rate = j.rates.KRW; rateDate = j.date; rateLive = true; cache.set('fx', rate); cache.set('fxd', j.date); }
  } catch (e) { rateDate = cache.get('fxd'); }
}

/* ---------- 내 위치 (버튼을 눌러 켰을 때만) ---------- */
const geo = { on: false, pos: null, err: null, watch: null, subs: [] };
function geoStart() {
  if (!navigator.geolocation) { geo.err = '이 브라우저는 위치를 지원하지 않아요'; return Promise.resolve(null); }
  return new Promise(res => {
    let first = true;
    const ok = p => { geo.pos = { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, t: Date.now() }; geo.on = true; geo.err = null; S.ui.geo = 1; save(); geo.subs.forEach(f => { try { f(geo.pos); } catch (e) {} }); if (first) { first = false; res(geo.pos); } };
    let coarse = false;
    const no = e => { if (e.code !== 1 && !coarse) { coarse = true; navigator.geolocation.getCurrentPosition(ok, no, { enableHighAccuracy: false, maximumAge: 5 * 60e3, timeout: 15e3 }); return; } geo.err = e.code === 1 ? '위치 권한이 꺼져 있어요. 브라우저 설정에서 허용해 주세요' : '위치를 찾지 못했어요'; if (first) { first = false; res(null); } };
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
