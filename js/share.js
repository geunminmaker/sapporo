/* 실시간 위치 공유: 근민·호원 휴대폰이 앱을 열어 둔 동안 위치를 올리고, 가족 휴대폰과 AI가 읽어요.
   따로 서버를 두지 않고, AI에 쓰는 같은 OpenAI 계정 안에 작은 기록(벡터 스토어의 메모 칸)으로 저장해요.
   그래서 초대 코드로 AI를 연결한 사람만 볼 수 있어요. */
'use strict';
const LOC_NAME = { gm: 'sapporo-loc-gm', hw: 'sapporo-loc-hw' }, WHO = { gm: '근민', hw: '호원' };
const shared = cache.get('loc.shared') || {};   // { gm: {lat, lon, acc, t}, hw: {...} }
let locLastPush = null, locPulledAt = 0, locBusy = false, locErr = '';
async function oa(path, body, method) {
  const r = await fetch(AI_BASE + path, { method: method || (body ? 'POST' : 'GET'), headers: Object.assign({ Authorization: 'Bearer ' + aiKey() }, body ? { 'Content-Type': 'application/json' } : {}), body: body ? JSON.stringify(body) : undefined });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
const locOn = () => !!(S.ui.me && S.ui.shareLoc && aiKey());
async function locPush(force) {
  if (!locOn() || !geo.pos || locBusy) return false;
  const p = geo.pos, L = locLastPush && locLastPush.me === S.ui.me ? locLastPush : null;
  if (!force && !locErr && L && Date.now() - L.t < 10 * 60e3 && (Date.now() - L.t < 60e3 || distKm(L.lat, L.lon, p.lat, p.lon) < 0.12)) return true;
  locBusy = true;
  try {
    const me = S.ui.me, meta = { lat: p.lat.toFixed(5), lon: p.lon.toFixed(5), acc: String(Math.round(p.acc || 0)), t: String(Date.now()) };
    let id = ls.get('loc.id.' + me);
    if (!id) { const j = await oa('/vector_stores?limit=100'); const hit = (j.data || []).find(x => x.name === LOC_NAME[me]); id = hit && hit.id; }
    if (id) { try { await oa('/vector_stores/' + id, { metadata: meta }); } catch (e) { id = null; } }
    if (!id) id = (await oa('/vector_stores', { name: LOC_NAME[me], metadata: meta })).id;
    ls.set('loc.id.' + me, id);
    locLastPush = { me, lat: p.lat, lon: p.lon, t: Date.now() }; locErr = '';
    shared[me] = { lat: p.lat, lon: p.lon, acc: p.acc, t: Date.now() }; cache.set('loc.shared', shared);
    return true;
  } catch (e) { const m = String(e.message || ''); locErr = navigator.onLine === false ? '인터넷 연결이 없어요. 연결되면 자동으로 다시 올려요' : /HTTP 401|HTTP 403/.test(m) ? 'AI 연결이 끊겨서 위치를 못 올렸어요. 초대 링크로 앱을 다시 열어 주세요 (' + m + ')' : /HTTP 429/.test(m) ? 'OpenAI 사용 한도에 걸려 위치를 못 올렸어요. 잠시 뒤 자동으로 다시 해요' : /^HTTP/.test(m) ? '위치를 올리지 못했어요 (' + m + '). 1분마다 다시 시도해요' : '위치 저장 서버(OpenAI)에 연결하지 못했어요. 와이파이·데이터, VPN·광고 차단 앱을 확인해 주세요. 1분마다 다시 시도해요 (' + m + ')'; return false; } finally { locBusy = false; }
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
  TRIP.days.forEach(d => dayItems(d).forEach(it => { if (it.place && it.type !== 'hotel') see(it.place.replace(/\s*\(.*?\)\s*$/, ''), it.lat, it.lon); else if (/sight|onsen|activity|shop/.test(it.type)) see(it.title.replace(/^.*?:\s*/, ''), it.lat, it.lon); }));
  if (hotel()) see(hotel().title + ' (숙소)', hotel().lat, hotel().lon);
  allPlaces().forEach(p => see(p.title, p.lat, p.lon));
  [['삿포로역', 43.0687, 141.3508], ['오도리역', 43.0603, 141.3544], ['스스키노역', 43.0556, 141.353], ['신치토세 공항', 42.7926, 141.6812], ['김해공항', 35.1796, 128.9382], ['아사히카와역', 43.7627, 142.3581], ['비에이역', 43.5912, 142.4655], ['조잔케이 온천', 42.968, 141.166], ['오타루역', 43.1977, 140.9937]].forEach(x => see(x[0], x[1], x[2]));
  if (!best) return '';
  return best.d < 0.15 ? best.name : best.d < 30 ? best.name + ' 근처 (약 ' + (best.d < 1 ? Math.round(best.d * 100) * 10 + 'm' : best.d.toFixed(1) + 'km') + ')' : (lat > 41 ? '홋카이도' : lat > 33 && lon < 130 ? '한국' : '일본') + ' · ' + best.name + '에서 ' + Math.round(best.d) + 'km';
}
const sharedList = () => Object.keys(WHO).filter(k => shared[k]).map(k => Object.assign({ k, who: WHO[k], near: nearName(shared[k].lat, shared[k].lon), url: 'https://www.google.com/maps/search/?api=1&query=' + shared[k].lat + ',' + shared[k].lon }, shared[k]));
function locCardHtml() {
  const me = S.ui.me;
  if (!aiKey()) return '<section class="card"><div class="card-h"><h2>두 사람 위치</h2></div><p class="desc">위치 공유는 <b>초대 링크</b>로 앱을 열어야 쓸 수 있어요. 근민에게 받은 초대 링크로 다시 열거나, 더보기 → 설정에서 초대 코드를 넣어 주세요.</p></section>';
  let h = '<section class="card"><div class="card-h"><h2>두 사람 위치</h2><button class="lnk" id="locRefresh">새로 고침</button></div><ul class="rows loc">';
  h += Object.keys(WHO).map(k => {
    const mine = k === me, live = mine && geo.pos && (!shared[k] || geo.pos.t > shared[k].t) ? geo.pos : null, x = live || shared[k];
    if (live) return '<li><a href="https://www.google.com/maps/search/?api=1&query=' + x.lat + ',' + x.lon + '" target="_blank" rel="noopener"><span class="tdot sm" style="--c:' + (k === 'gm' ? '#2456e6' : '#cf3f86') + '">📍</span><span class="w"><b>' + WHO[k] + ' (나)</b> · ' + esc(nearName(x.lat, x.lon)) + '<small class="okc">' + agoText(x.t) + ' · 이 휴대폰 GPS' + (S.ui.shareLoc ? (locErr ? '' : ' · 가족에게도 보여요') : '') + '</small>' + (S.ui.shareLoc ? '' : '<small class="hot">가족에게는 아직 안 보여요 · 아래 파란 버튼을 눌러 공유를 켜 주세요</small>') + '</span><span class="chev">›</span></a></li>';
    if (!x) return '<li><div><span class="tdot sm" style="--c:#8a94a3">📍</span><span class="w"><b>' + WHO[k] + (mine ? ' (나)' : '') + '</b><small>' + (mine ? '아직 공유 전이에요. 아래 파란 버튼을 눌러 주세요' : '아직 위치를 올리지 않았어요 · ' + WHO[k] + ' 휴대폰에서 공유를 켜야 해요') + '</small></span></div></li>';
    const old = Date.now() - x.t > 30 * 60e3;
    return '<li><a href="https://www.google.com/maps/search/?api=1&query=' + x.lat + ',' + x.lon + '" target="_blank" rel="noopener"><span class="tdot sm" style="--c:' + (k === 'gm' ? '#2456e6' : '#cf3f86') + '">📍</span><span class="w"><b>' + WHO[k] + (mine ? ' (나)' : '') + '</b> · ' + esc(nearName(x.lat, x.lon)) + '<small class="' + (old ? '' : 'okc') + '">' + agoText(x.t) + ' 위치' + (old ? ' · ' + WHO[k] + (mine && !S.ui.shareLoc ? ' 위치 · 이 휴대폰은 공유가 꺼져 있어요. 아래 파란 버튼을 눌러 주세요' : ' 휴대폰에서 앱을 열고 공유를 켜 두면 새로 올라와요') : '') + '</small></span><span class="chev">›</span></a></li>';
  }).join('') + '</ul>';
  const pick = k => k === me && geo.pos && (!shared[k] || geo.pos.t > shared[k].t) ? geo.pos : shared[k], a = pick('gm'), b = pick('hw');
  if (a && b) { const d = distKm(a.lat, a.lon, b.lat, b.lon); h += '<p class="hint">두 사람 사이 거리: ' + (d < 0.1 ? '같은 곳에 있어요' : d < 1 ? '약 ' + Math.round(d * 100) * 10 + 'm' : '약 ' + d.toFixed(1) + 'km') + '</p>'; }
  if (me || S.ui.meSet) h += '<p class="hint whome">이 휴대폰: <b>' + (me ? WHO[me] : '가족 (보기만)') + '</b> · <button class="lnk" id="mePick">' + (S.ui.mePick ? '닫기' : '잘못 골랐으면 여기서 바꾸기') + '</button> <small>(더보기 → 설정에서도 바꿀 수 있어요)</small></p>' + (S.ui.mePick ? '<div class="seg">' + [['', '가족 (보기만)'], ['gm', '근민'], ['hw', '호원']].map(([k, t]) => '<button data-me="' + k + '" class="' + ((me || '') === k ? 'on' : '') + '">' + t + '</button>').join('') + '</div>' : '');
  if (me) h += '<div class="row wide"><button class="btn ' + (S.ui.shareLoc ? '' : 'pri') + '" id="locToggle">' + (S.ui.shareLoc ? WHO[me] + ' 위치 공유 끄기' : '📍 ' + WHO[me] + ' 위치 가족과 공유하기') + '</button></div>' + (S.ui.shareLoc ? '<p class="hint' + (locErr || geo.err ? ' hot' : '') + '">' + (geo.err && !geo.pos ? esc(geo.err) + ' <button class="btn" id="geoRetry" style="margin-top:8px">📍 위치 다시 켜기</button>' : locErr || ('이 휴대폰은 <b>' + WHO[me] + '</b>(으)로 위치를 올려요. 앱을 열어 둔 동안만 올라가요.' + (locLastPush ? ' 마지막으로 올림: ' + agoText(locLastPush.t) : ''))) + '</p>' : '');
  else if (!S.ui.meSet) h += '<p class="lbl" style="margin-top:12px">이 휴대폰은 누구 건가요? (위치를 올리려면 골라 주세요)</p><div class="seg">' + [['gm', '근민'], ['hw', '호원'], ['', '가족 (보기만)']].map(([k, t]) => '<button data-me="' + k + '" class="' + (k === '' ? 'on' : '') + '">' + t + '</button>').join('') + '</div>';
  return h + '</section>';
}
document.addEventListener('click', async e => {
  const t = e.target; let b;
  if (t.closest('#geoRetry')) { toast('위치를 찾는 중…'); const p = await geoStart(true); if (p) { await locPush(true); await locPull(true); toast('위치를 다시 켰어요'); } else toast(geo.err); rerender(); return; }
  if (t.closest('#mePick')) { S.ui.mePick = S.ui.mePick ? 0 : 1; save(); rerender(); return; }
  if (t.closest('#locRefresh')) { toast('위치를 확인하는 중…'); if (S.ui.me) await geoStart(true); const ok = locOn() ? await locPush(true) : null; await locPull(true); rerender(); toast(locOn() ? (ok ? '내 위치를 올리고 새로 받았어요' : (locErr || '위치를 올리지 못했어요')) : S.ui.me && geo.pos ? '내 위치를 새로 잡았어요 (공유는 꺼져 있어요)' : geo.err || '새로 받았어요'); return; }
  if (t.closest('#locToggle')) {
    if (S.ui.shareLoc) { delete S.ui.shareLoc; save(); rerender(); toast('위치 공유를 껐어요'); return; }
    toast('위치를 찾는 중…'); const p = geo.pos || await geoStart(true);
    if (!p) { toast(geo.err); return; }
    S.ui.shareLoc = 1; save(); const ok = await locPush(true); await locPull(true); rerender(); toast(ok ? WHO[S.ui.me] + ' 위치를 올렸어요' : (locErr || '위치를 올리지 못했어요')); return;
  }
  if ((b = t.closest('[data-me]'))) {
    // 사람을 바꾸면 위치 공유는 다시 켜야 해요 (다른 사람 이름으로 잘못 올라가지 않게)
    const was = S.ui.me; if (b.dataset.me) S.ui.me = b.dataset.me; else delete S.ui.me; S.ui.meSet = 1; delete S.ui.mePick;
    if (was !== S.ui.me) { delete S.ui.shareLoc; locLastPush = null; }
    if (S.ui.me && aiKey()) S.ui.shareLoc = 1; // 근민·호원을 고르면 위치 공유를 바로 켜요
    save(); closeSheet(); rerender();
    if (S.ui.me && aiKey() && was !== S.ui.me) { toast('위치를 찾는 중…'); const p = geo.pos || await geoStart(true); if (p) { const ok = await locPush(true); await locPull(true); rerender(); toast(ok ? WHO[S.ui.me] + ' 위치 공유를 켰어요' : (locErr || '위치를 올리지 못했어요')); } else { toast(geo.err || '위치 허락이 필요해요'); } }
  }
});
geo.subs.push(() => locPush());
