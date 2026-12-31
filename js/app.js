/* 시작: 초대 링크 처리, 실시간 갱신, 오프라인 저장 */
'use strict';
const APP_VER = 'v3.3.1 · 2027-01-01';

/* 주소 뒤 #k=초대코드 / #s=공유 데이터 처리 (주소창에서는 바로 지워요) */
async function handleHash() {
  const h = location.hash;
  let m;
  if ((m = /^#k(?:ey)?=([^&]+)(?:&me=(gm|hw|fam))?/.exec(h))) {
    const who = m[2];
    history.replaceState(null, '', location.pathname + location.search + '#home');
    const ok = await aiConnect(decodeURIComponent(m[1]), false, who);
    if (ok && !who && !S.ui.me && !S.ui.meSet) {
      // 공통 초대 링크: 연결되면 누구 휴대폰인지 바로 물어봐요
      renderRoute();
      openSheet('<h2>이 휴대폰은 누구 건가요?</h2><p class="desc">근민·호원을 고르면 위치 공유가 바로 켜져요(위치 허락 창은 처음 한 번). 나중에 홈 \'두 사람 위치\'나 설정에서 바꿀 수 있어요.</p><div class="seg">' + [['gm', '근민'], ['hw', '호원'], ['', '가족 (보기만)']].map(([k, t]) => '<button data-me="' + k + '">' + t + '</button>').join('') + '</div>');
    } else if (ok && !who) toast('AI 도우미가 연결됐어요 ✨');
    if (ok && who) {
      // 사람별 초대 링크: 누구 휴대폰인지 정하고, 근민·호원은 위치 공유까지 바로 켜요 (위치 허락 창은 처음 한 번 떠요)
      const was = S.ui.me;
      if (who === 'fam') { delete S.ui.me; delete S.ui.shareLoc; } else { S.ui.me = who; S.ui.shareLoc = 1; }
      if (was !== S.ui.me) locLastPush = null;
      save(); renderRoute();
      if (who !== 'fam') { const p = await geoStart(); if (p) { await locPush(true); await locPull(true); toast(WHO[who] + ' 위치 공유를 켰어요'); } else toast(geo.err || '위치 허락이 필요해요'); rerender(); }
    }
  }
  else if ((m = /^#s=(.+)$/.exec(h))) {
    history.replaceState(null, '', location.pathname + location.search + '#home');
    try {
      const o = JSON.parse(b64d(m[1]));
      const n = Object.keys(o.edits || {}).length + Object.values(o.added || {}).reduce((a, x) => a + x.length, 0), ex = (o.exp || []).length;
      openSheet('<h2>받은 변경 내용을 합칠까요?</h2><p class="desc">일정 수정 ' + n + '개, 지출 ' + ex + '건, 메모·체크·찜이 이 휴대폰에 합쳐져요. 내 기록은 지워지지 않아요.</p><div class="row wide"><button class="btn pri" id="mergeYes">합치기</button><button class="btn" data-close>취소</button></div>');
      $('#mergeYes').onclick = () => { mergeState(o); closeSheet(); rerender(); toast('합쳤어요'); };
    } catch (e) { toast('공유 링크를 읽지 못했어요'); }
  }
}

function tickTop() {
  $('#topClock').textContent = fmt(jstMin());
  $('#topWx').innerHTML = wx.now ? WXI(wx.now.weather_code) + ' <b>' + Math.round(wx.now.temperature_2m) + '°</b>' : '';
}
const idle = () => $('#sheet').hidden && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '');
let lastMin = -1;
function tick() {
  tickTop();
  const m = jstMin(); if (m === lastMin) return; lastMin = m;
  if (tripPhase() === 'during' && idle() && (route.v === 'home' || route.v === 'plan')) rerender();
}
async function refreshLive(force) {
  await Promise.all([loadWeather(force), loadRate(), locPull(), loadJR(force)]);
  tickTop();
  if (idle() && route.v !== 'map') rerender();
}

(async function init() {
  ['home', 'plan', 'map', 'ai', 'more'].forEach(k => { $('#ti-' + k).innerHTML = svg(k); });
  applyUi();
  if (PREVIEW) { const b = $('#pvBar'); b.hidden = false; b.innerHTML = '미리 보기 중 · ' + esc(PREVIEW.raw.replace('T', ' ')) + ' <button id="pvOff">끄기</button>'; }
  // 저장해 둔 날씨를 먼저 보여 주고, 뒤에서 새로 받아요
  Object.keys(AREAS).forEach(k => { const j = cache.get('wx.' + k); if (j) ingestWeather(k, j); });
  { const j = cache.get('jr'); if (j) { jr.d = j; jr.at = j.fetchedAt ? Date.parse(j.fetchedAt) : null; } }
  const age = cache.age('wx.sapporo'); if (age != null) wx.at = Date.now() - age;
  window.addEventListener('hashchange', () => { if (/^#(k|key|s)=/.test(location.hash)) handleHash(); else renderRoute(); });
  if (/^#(k|key|s)=/.test(location.hash)) await handleHash();
  renderRoute(); tickTop();
  refreshLive();
  setInterval(tick, 15e3);
  setInterval(() => refreshLive(), 15 * 60e3);
  setInterval(() => { if (!document.hidden) loadJR().then(() => { if (idle() && (route.v === 'home' || route.v === 'plan')) rerender(); }); }, 5 * 60e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); if (geo.on || S.ui.geo) geoStart().then(() => { locPush(true); if (idle()) rerender(); }); else locPush(true); locPull(true).then(() => { if (idle() && route.v === 'home') rerender(); }); if ((cache.age('wx.sapporo') || 1e12) > 10 * 60e3) refreshLive(); } });
  window.addEventListener('online', () => refreshLive(true));
  geo.subs.push(() => { if (idle() && route.v === 'home') rerender(); });
  setInterval(() => { if (!document.hidden) { locPush(); if (route.v === 'home') locPull().then(() => { if (idle() && route.v === 'home') rerender(); }); } }, 60e3);
  if (S.ui.geo && navigator.permissions) { try { const p = await navigator.permissions.query({ name: 'geolocation' }); if (p.state === 'granted') geoStart(); else if (locOn()) geoStart(); } catch (e) {} }
  if ('serviceWorker' in navigator && location.protocol === 'https:') { navigator.serviceWorker.register('sw.js').then(r => { document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); }); }).catch(() => {}); let hadCtl = !!navigator.serviceWorker.controller, reloaded = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadCtl && !reloaded) { reloaded = true; location.reload(); } hadCtl = true; }); }
})();
