/* 실시간 위치 공유: 근민·호원 휴대폰이 앱을 열어 둔 동안 위치를 올리고, 가족 휴대폰과 AI가 읽어요.
   따로 서버를 두지 않고, AI에 쓰는 같은 OpenAI 계정 안에 작은 기록(벡터 스토어의 메모 칸)으로 저장해요.
   그래서 초대 코드로 AI를 연결한 사람만 볼 수 있어요. */
'use strict';
const LOC_NAME = { gm: 'sapporo-loc-gm', hw: 'sapporo-loc-hw' }, WHO = { gm: '근민', hw: '호원' };
const shared = cache.get('loc.shared') || {};   // { gm: {lat, lon, acc, t}, hw: {...} }
let locLastPush = null, locPulledAt = 0, locBusy = false;
async function oa(path, body, method) {
  const r = await fetch(AI_BASE + path, { method: method || (body ? 'POST' : 'GET'), headers: Object.assign({ Authorization: 'Bearer ' + aiKey() }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
const locOn = () => !!(S.ui.me && S.ui.shareLoc && aiKey());
async function locPush(force) {
  if (!locOn() || !geo.pos || locBusy) return;
  const p = geo.pos, L = locLastPush;
  if (!force && L && Date.now() - L.t < 10 * 60e3 && (Date.now() - L.t < 60e3 || distKm(L.lat, L.lon, p.lat, p.lon) < 0.12)) return;
  locBusy = true;
  try {
    const me = S.ui.me, meta = { lat: p.lat.toFixed(5), lon: p.lon.toFixed(5), acc: String(Math.round(p.acc || 0)), t: String(Date.now()) };
    let id = ls.get('loc.id.' + me);
    if (!id) { const j = await oa('/vector_stores?limit=100'); const hit = (j.data || []).find(x => x.name === LOC_NAME[me]); id = hit && hit.id; }
    if (id) { try { await oa('/vector_stores/' + id, { metadata: meta }); } catch (e) { id = null; } }
    if (!id) id = (await oa('/vector_stores', { name: LOC_NAME[me], metadata: meta })).id;
    ls.set('loc.id.' + me, id);
    locLastPush = { lat: p.lat, lon: p.lon, t: Date.now() };
    shared[me] = { lat: p.lat, lon: p.lon, acc: p.acc, t: Date.now() }; cache.set('loc.shared', shared);
  } catch (e) {} finally { locBusy = false; }
}
async function locPull(force) {
  if (!aiKey() || (!force && Date.now() - locPulledAt < 60e3)) return shared;
  locPulledAt = Date.now();
  try {
    const j = await oa('/vector_stores?limit=100');
    (j.data || []).forEach(x => { const k = Object.keys(LOC_NAME).find(k => LOC_NAME[k] === x.name), m = x.metadata || {}; if (k && m.lat && (!shared[k] || Number(m.t) >= shared[k].t)) shared[k] = { lat: Number(m.lat), lon: Number(m.lon), acc: Number(m.acc), t: Number(m.t) }; });
    cache.set('loc.shared', shared);
  } catch (e) {}
  return shared;
}
/* 좌표를 사람이 알아볼 말로: 일정·가볼 곳 중 가장 가까운 장소 기준 */
function nearName(lat, lon) {
  let best = null;
  const see = (name, a, b) => { if (!a) return; const d = distKm(lat, lon, a, b); if (!best || d < best.d) best = { name, d }; };
  TRIP.days.forEach(d => dayItems(d).forEach(it => see(it.place || it.title, it.lat, it.lon)));
  allPlaces().forEach(p => see(p.title, p.lat, p.lon));
  [['삿포로역', 43.0687, 141.3508], ['오도리역', 43.0603, 141.3544], ['스스키노역', 43.0556, 141.353], ['신치토세 공항', 42.7926, 141.6812], ['김해공항', 35.1796, 128.9382], ['아사히카와역', 43.7627, 142.3581], ['비에이역', 43.5912, 142.4655], ['조잔케이 온천', 42.968, 141.166], ['오타루역', 43.1977, 140.9937]].forEach(x => see(x[0], x[1], x[2]));
  if (!best) return '';
  return best.d < 0.15 ? best.name : best.d < 30 ? best.name + ' 근처 (약 ' + (best.d < 1 ? Math.round(best.d * 100) * 10 + 'm' : best.d.toFixed(1) + 'km') + ')' : (lat > 41 ? '홋카이도' : lat > 33 && lon < 130 ? '한국' : '일본') + ' · ' + best.name + '에서 ' + Math.round(best.d) + 'km';
}
const sharedList = () => Object.keys(WHO).filter(k => shared[k]).map(k => Object.assign({ k, who: WHO[k], near: nearName(shared[k].lat, shared[k].lon), url: 'https://www.google.com/maps/search/?api=1&query=' + shared[k].lat + ',' + shared[k].lon }, shared[k]));
function locCardHtml() {
  if (!aiKey()) return '';
  const list = sharedList(), me = S.ui.me;
  let h = '<section class="card"><div class="card-h"><h2>두 사람 위치</h2>' + (list.length ? '<button class="lnk" id="locRefresh">새로 고침</button>' : '') + '</div>';
  if (list.length) h += '<ul class="rows loc">' + list.map(x => { const old = Date.now() - x.t > 30 * 60e3; return '<li><a href="' + x.url + '" target="_blank" rel="noopener"><span class="tdot sm" style="--c:#2456e6">📍</span><span class="w"><b>' + x.who + (x.k === me ? ' (나)' : '') + '</b> · ' + esc(x.near) + '<small class="' + (old ? '' : 'okc') + '">' + agoText(x.t) + ' 위치' + (old ? ' · 앱을 열면 새로 올라와요' : '') + '</small></span><span class="chev">›</span></a></li>'; }).join('') + '</ul>';
  else h += '<p class="desc">' + (me ? '아직 올라온 위치가 없어요.' : '근민·호원이 위치 공유를 켜면 여기에 지금 위치가 보여요. AI에게 "지금 어디야?"라고 물어도 돼요.') + '</p>';
  if (me) h += '<div class="row wide"><button class="btn ' + (S.ui.shareLoc ? '' : 'pri') + '" id="locToggle">' + (S.ui.shareLoc ? '내 위치 공유 끄기' : '📍 내 위치 가족과 공유하기') + '</button></div>' + (S.ui.shareLoc ? '<p class="hint">이 앱을 열어 둔 동안만 위치가 올라가요. 가족이 최신 위치를 보려면 가끔 앱을 열어 주세요.</p>' : '');
  else h += '<p class="hint">여행 가는 사람이라면 더보기 → 설정에서 "이 휴대폰은 누구 건가요"를 골라 주세요.</p>';
  return h + '</section>';
}
document.addEventListener('click', async e => {
  const t = e.target; let b;
  if (t.closest('#locRefresh')) { toast('위치를 확인하는 중…'); await locPull(true); rerender(); return; }
  if (t.closest('#locToggle')) {
    if (S.ui.shareLoc) { delete S.ui.shareLoc; save(); rerender(); toast('위치 공유를 껐어요'); return; }
    toast('위치를 찾는 중…'); const p = geo.pos || await geoStart();
    if (!p) { toast(geo.err); return; }
    S.ui.shareLoc = 1; save(); await locPush(true); rerender(); toast('지금부터 위치를 가족과 공유해요'); return;
  }
  if ((b = t.closest('[data-me]'))) { if (b.dataset.me) S.ui.me = b.dataset.me; else { delete S.ui.me; delete S.ui.shareLoc; } save(); rerender(); }
});
geo.subs.push(() => locPush());
