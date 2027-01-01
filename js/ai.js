/* AI 도우미: 이 여행의 일정·장소·경비를 모두 알고 있는 ChatGPT (OpenAI Responses API, 웹 검색 포함)
   - API 키는 이 저장소에 그대로 두지 않아요. ai-key.js 에는 초대 코드로만 풀리는 암호문(AES-GCM)이 들어 있어요.
   - 초대 링크(…/#k=코드)로 열면 그 휴대폰에만 키가 풀려 저장돼요. */
'use strict';
const AI_BASE = (() => { try { return localStorage.getItem('ai.base') || 'https://api.openai.com/v1'; } catch (e) { return 'https://api.openai.com/v1'; } })();
const AI_FALLBACK = ['gpt-6.2-sol', 'gpt-6.2-astra', 'gpt-5.5', 'gpt-5.2', 'gpt-4.1'];
const ls = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} } };
const aiKey = () => ls.get('ai.key');
const aiStatus = () => ({ ok: !!aiKey(), model: ls.get('ai.model') || ls.get('ai.auto') });
let chat = (() => { try { return JSON.parse(ls.get('ai.chat')) || []; } catch (e) { return []; } })();
const saveChat = () => ls.set('ai.chat', JSON.stringify(chat.slice(-40).map(m => ({ r: m.r, t: m.t, src: m.src, img: m.img ? 1 : undefined }))));
let aiBusy = false, aiAbort = null, aiImg = null, aiDraft = '', aiNoSearch = false;

/* ---------- 초대 코드로 키 풀기 ---------- */
const normCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function unsealKey(code) {
  const B = window.AI_SEALED; if (!B) throw new Error('nokey');
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(normCode(code)), 'PBKDF2', false, ['deriveKey']);
  const k = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: unb64(B.salt), iterations: B.iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(B.iv) }, k, unb64(B.ct)));
}
async function aiConnect(input, quiet, who) {
  const v = String(input || '').trim();
  if (!v) return false;
  if (/^sk-[A-Za-z0-9_-]{20,}$/.test(v)) { ls.set('ai.key', v); }
  else {
    try { ls.set('ai.key', await unsealKey(v)); ls.set('ai.code', normCode(v)); }
    catch (e) { if (!quiet) toast(e.message === 'nokey' ? '이 앱에는 아직 AI 키가 들어 있지 않아요' : '초대 코드가 맞지 않아요'); return false; }
  }
  ls.set('ai.auto', null);
  aiRefresh(); return true;
}

/* ---------- 가장 좋은 모델 고르기: 계정에서 쓸 수 있는 모델 목록을 받아 가장 높은 버전의 대표 모델을 써요 ---------- */
function rankModels(ids) {
  // 기본은 가장 높은 버전의 sol (빠르고 저렴한 일상용, 예: gpt-6.2-sol). astra 는 더 크지만 느리고 4배 비싸서 설정에서 고를 때만 써요
  const TIER = { sol: 5, astra: 4, '': 3, terra: 2, luna: 1 }, main = [], pro = [];
  ids.forEach(id => { const m = /^gpt-(\d+)(?:\.(\d+))?(?:-(astra|sol|terra|luna|pro))?$/.exec(id); if (!m) return; const o = { id, v: Number(m[1]) * 100 + Number(m[2] || 0), t: TIER[m[3] || ''] || 0 }; (m[3] === 'pro' ? pro : main).push(o); });
  const by = (a, b) => b.v - a.v || b.t - a.t;
  return { main: main.filter(x => x.t >= 3).sort(by).map(x => x.id), pro: pro.sort(by).map(x => x.id) };
}
async function listModels() {
  const r = await fetch(AI_BASE + '/models', { headers: { Authorization: 'Bearer ' + aiKey() } });
  if (!r.ok) throw new Error('models ' + r.status);
  return ((await r.json()).data || []).map(x => x.id);
}
async function pickModel() {
  const fixed = ls.get('ai.model'); if (fixed) return fixed;
  const c = cache.get('ai.auto', 24 * 3600e3); if (c) return c;
  try { const best = rankModels(await listModels()).main[0]; if (best) { cache.set('ai.auto', best); ls.set('ai.auto', best); return best; } } catch (e) {}
  return AI_FALLBACK[0];
}

/* ---------- 여행 맥락: 바뀌지 않는 부분(일정·장소·정보)과 지금 상황(시각·날씨·위치) ---------- */
const strip = h => String(h || '').replace(/<(script|style|svg)[\s\S]*?<\/\1>/g, ' ').replace(/<\/(p|li|h\d|tr|dt|dd|div|summary)>/g, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
function itemLine(it, full) {
  const T = typeOf(it.type);
  let s = '- ' + it.time + ' [' + T.k + '] ' + it.title + (it.place ? ' @ ' + it.place : '') + (it.ja ? ' (' + it.ja + ')' : '') + (it.sub ? ' — ' + it.sub : '');
  if (!full) return s;
  if (it.desc) s += '\n  설명: ' + it.desc;
  if (it.note) s += '\n  가게 메모: ' + it.note;
  if (it.hours) s += '\n  영업: ' + hoursText(it.hours);
  if (it.tel) s += '\n  전화: ' + it.tel;
  if (it.cost > 0) s += '\n  예상 비용: 1인 ¥' + it.cost;
  if (it.ride) { const r = it.ride; s += '\n  이동: ' + [r.line, r.from && r.to ? r.from.name + '→' + r.to.name : '', r.min ? r.min + '분' : '', r.fare, r.platform, r.v ? (r.v.ok ? '확인됨' : '확인 필요') + (r.v.times ? ' · 확인된 출발 ' + r.v.times.join(' ') : '') + (r.v.note ? ' · ' + r.v.note : '') : '확인 필요'].filter(Boolean).join(' · '); }
  const hw = (window.HOW || {})[it.id]; if (hw) s += '\n  가는 길: ' + (hw.p ? '[타는 곳 ' + hw.p + '] ' : '') + (hw.how || []).join(' → ');
  if (it.tips && it.tips.length) s += '\n  팁: ' + it.tips.join(' / ');
  if (it.check) s += '\n  (출발 전 재확인 필요)';
  if (S.memo[it.id]) s += '\n  여행자 메모: ' + S.memo[it.id];
  return s;
}
function tripDoc() {
  const L = [];
  L.push('# 여행 개요', '- 여행자: 근민(남, 20대 중반)·호원(여, 20대 초반) 커플 2명. 부산 출발. 차 렌트 안 함. 스키는 안 타고 썰매만.',
    '- 기간: 2027-01-23(토) ~ 01-27(수) 4박 5일, 홋카이도 삿포로 중심. 일본과 한국은 시차 없음.',
    '- 숙소 3곳 (모두 예약 완료): ' + (window.STAYS ? STAYS.map(s => s.name + ' (' + s.en + ', ' + s.ja + ', ' + s.addr.ko + ') ' + s.checkin.date + ' 체크인 ' + s.checkin.time + '~ ' + s.checkout.date + ' 체크아웃 ' + s.checkout.time + ', ' + s.nights + '박, 방 ' + s.room + ', 식사 ' + s.meals + ', ' + (s.price.paid ? '결제 완료 ' + s.price.krw + '원' : '현장 결제 ¥' + s.price.jpy) + ', 무료 취소 ' + s.cancel.date + ' ' + s.cancel.time + '까지. 주의: ' + s.cautions.join(' ')).join(' / ') : '없음'));
  L.push('', '# 항공편 (발권·좌석 지정 완료)');
  PREPAID.flights.forEach(f => L.push('- ' + f.dir + ' ' + f.date + ' ' + f.air + ' ' + f.no + ' ' + f.from + ' ' + f.dep + ' → ' + f.to + ' ' + f.arr + ' · 좌석 ' + f.seats + ' · ' + f.checkin + ' · ' + f.airport));
  L.push('- 수하물: ' + PREPAID.baggage);
  L.push('', '# 미리 결제한 금액 (원, ' + PREPAID.asOf + ' 기준, 합계 ' + prepaidTotal() + '원)');
  PREPAID.rows.forEach(r => L.push('- ' + r.t + ' (' + r.d + '): ' + r.unit + ' × ' + r.n + '명'));
  L.push('- 여행자보험(실속형) 주요 보장: ' + PREPAID.insurance.map(x => x.join(' ')).join(' / ') + ' / 지연·결항: ' + PREPAID.insuranceDelay.join(' '));
  L.push('', '# 날짜별 일정 (현재 앱에 적용된 버전. 시각은 일본 시간)');
  TRIP.days.forEach((d, i) => {
    const pi = planInfo(d);
    L.push('', '## ' + (i + 1) + '일차 ' + d.date + '(' + dayOf(d.date) + ') ' + d.title + ' — 지역: ' + ((TRIP.normals[d.area.key] || {}).name || '') + (pi ? ' [적용 버전: ' + pi.label + ']' : ' [기본 일정]'));
    if (d.bring) L.push('챙길 것: ' + d.bring.join(', '));
    dayItems(d).forEach(it => L.push(itemLine(it, true)));
    const raw = d.items.filter(x => x.options && x.options.length > 1);
    raw.forEach(x => L.push('  · "' + x.title + '" 후보 가게: ' + x.options.map((o, k) => o.name + (o.hours ? ' [' + hoursText(o.hours) + ']' : '') + (o.note ? ' — ' + o.note : '')).join(' || ')));
    const alts = [];
    if (TRIP.planB[d.id] && planOf(d) !== 'B') alts.push(['악천후 대체 일정(' + (TRIP.planB[d.id].label || 'Plan B') + ')', TRIP.planB[d.id], 'B']);
    Object.entries((TRIP.variants || {})[d.id] || {}).forEach(([k, v]) => { if (planOf(d) !== k) alts.push([v.label + ' 버전', v, k]); });
    if (planOf(d) !== 'A') alts.push(['기본 일정', { items: d.items, why: '' }, 'A']);
    alts.forEach(([name, v, k]) => { L.push('### ' + (i + 1) + '일차 다른 선택지: ' + name + (v.why ? ' — ' + v.why : '')); dayItems(d, k).forEach(it => L.push(itemLine(it, false))); });
  });
  L.push('', '# 일정에 없지만 저장해 둔 후보 장소');
  (window.PLACES || []).forEach(g => { L.push('## ' + g.g); g.items.forEach(p => L.push('- ' + p.title + ((window.JA || {})[p.id] ? ' (' + JA[p.id] + ')' : '') + ' — ' + (p.sub || '') + (p.hours ? ' [' + hoursText(p.hours) + ']' : '') + (p.tel ? ' ☎' + p.tel : '') + ((window.COST || {})[p.id] ? ' 1인 약 ¥' + COST[p.id] : '') + (p.desc ? ' · ' + p.desc : ''))); });
  L.push('', '# 여행 정보 노트 (교통·매너·쇼핑·입국·비상 등)', strip(window.INFO_HTML).slice(0, 60000));
  return L.join('\n');
}
function liveDoc() {
  const L = ['# 지금 상황 (실시간)'], ph = tripPhase(), nn = nowNext();
  L.push('- 현재 일본 시각: ' + jstDate() + '(' + dayOf(jstDate()) + ') ' + fmt(jstMin()) + (PREVIEW ? ' (앱 미리 보기 모드라 가상의 시각임)' : ''));
  L.push('- 여행 단계: ' + (ph === 'before' ? '출발 전 (D-' + daysBetween(jstDate(), TRIP.start) + ')' : ph === 'after' ? '여행 끝남' : (nn.i + 1) + '일차 진행 중'));
  if (nn) { if (nn.cur) L.push('- 일정상 지금: ' + nn.cur.time + ' ' + nn.cur.title + (nn.cur.place ? ' @ ' + nn.cur.place : '')); if (nn.next) L.push('- 다음 일정: ' + nn.next.time + ' ' + nn.next.title + ' (' + (toMin(nn.next.time) - nn.m) + '분 뒤)'); }
  if (wx.now) L.push('- 삿포로 현재 날씨: ' + (WX[wx.now.weather_code] || '') + ' ' + wx.now.temperature_2m + '°C, 체감 ' + wx.now.apparent_temperature + '°C, 바람 ' + wx.now.wind_speed_10m + 'm/s (Open-Meteo, ' + agoText(wx.at) + ' 갱신)');
  const fc = TRIP.days.map((d, i) => { const w = wxDay(d); return w ? (i + 1) + '일차 ' + (WX[w.code] || '') + ' ' + Math.round(w.hi) + '/' + Math.round(w.lo) + '°C 적설 ' + w.snow.toFixed(0) + 'cm 돌풍 ' + w.gust.toFixed(0) + 'm/s' + (w.storm ? ' ⚠악천후' : '') : null; }).filter(Boolean);
  L.push('- 여행 날짜 예보: ' + (fc.length ? fc.join(' | ') : '아직 예보 범위 밖 (16일 전부터 나옴). 1월 평년: 삿포로 -0.4/-6.4°C, 아사히카와 -3.8/-12.6°C'));
  if (geo.pos) { const near = nn && nn.next && nn.next.lat ? ' · 다음 장소까지 직선 약 ' + distKm(geo.pos.lat, geo.pos.lon, nn.next.lat, nn.next.lon).toFixed(1) + 'km' : ''; L.push('- 사용자 현재 위치(GPS): ' + geo.pos.lat.toFixed(5) + ', ' + geo.pos.lon.toFixed(5) + near); }
  const sl = sharedList();
  if (sl.length) sl.forEach(x => L.push('- ' + x.who + '의 실제 위치(휴대폰 GPS 공유, ' + agoText(x.t) + ' = 일본 시각 ' + new Date(x.t + 9 * 3600e3).toISOString().slice(5, 16).replace('T', ' ') + ' 기준): ' + x.near + ' · 좌표 ' + x.lat.toFixed(5) + ',' + x.lon.toFixed(5) + ' · 지도 ' + x.url));
  Object.keys(WHO).filter(k => !shared[k]).forEach(k => { if (sl.length) L.push('- ' + WHO[k] + '의 실제 위치: 아직 공유된 적 없음 (' + WHO[k] + ' 휴대폰에서 위치 공유를 켜야 함)'); });
  if (sl.length === 2) L.push('- 두 사람 사이 직선거리: 약 ' + distKm(sl[0].lat, sl[0].lon, sl[1].lat, sl[1].lon).toFixed(2) + 'km (떨어져 있으면 각자 위치를 따로 알려 줄 것)');
  if (!sl.length) L.push('- 실제 위치 공유: 아직 올라온 위치 없음 (근민·호원이 앱에서 위치 공유를 켜고 앱을 열어야 올라옴)');
  L.push('- 환율: 앱 계산 기준 ' + fxTxt() + ' (사용자 지정)');
  { const c = costSum(); L.push('- 전체 경비(2인): ' + won(c.total) + ' = 미리 결제 ' + won(c.pre) + ' + 숙소 현장 ' + won(c.stay) + ' + 날짜별 현지 예상 ' + won(c.days) + ' + JR 패스·eSIM·쇼핑 ' + won(c.later)); }
  if (S.exp.length) L.push('- 현지 지출 기록: 총 ¥' + expSum() + ' (' + S.exp.length + '건). 최근: ' + S.exp.slice(-8).map(e => e.d.slice(5) + ' ' + (e.t || e.cat) + ' ¥' + e.jpy + ' ' + (e.who || '')).join(', '));
  const due = dueLeft(); if (ph === 'before' && due.length) L.push('- 아직 안 한 출발 전 할 일: ' + due.map(x => x.t + '(~' + x.d.slice(5) + ')').join(' / '));
  const fav = Object.keys(S.fav).map(id => (placeById(id) || {}).title).filter(Boolean); if (fav.length) L.push('- 찜한 곳: ' + fav.join(', '));
  return L.join('\n');
}
const AI_RULES = `너는 "삿포로 여행" 앱 안의 여행 도우미야. 아래 여행 자료를 전부 알고 있는 든든한 동행처럼 답해.

대화 상대: 여행자 본인(근민, 호원)이거나, 두 사람의 여행을 지켜보는 가족(호원의 어머니 등)일 수 있어. 누구에게나 공손한 한국어 존댓말(해요체)로, 휴대폰에서 읽기 쉽게 짧고 분명하게 답해. 핵심을 먼저 말하고, 필요할 때만 짧은 목록을 써. 표는 쓰지 마.

원칙:
1. 일정·시각·요금·영업시간은 아래 자료를 기준으로 답해. 자료에 "재확인 필요"라고 된 것, 2025~26년 자료인 것은 그렇다고 알려 줘.
2. 지금 달라졌을 수 있는 사실(열차·버스 운행 상황, 결항, 오늘 영업 여부, 임시 휴무, 날씨 특보, 최신 요금, 행사)은 웹 검색으로 확인하고, 확인한 출처를 밝혀. 검색해도 확인이 안 되면 모른다고 말하고 공식 확인 방법(전화번호, 공식 사이트 이름)을 알려 줘. 전화번호·가격·시간을 지어내지 마.
3. 길 안내는 "어느 역 몇 번 출구, 무슨 선, 몇 분"처럼 구체적으로. 겨울 홋카이도의 눈·빙판·막차를 항상 고려해.
4. 일본어가 필요하면 [일본어 문장] + (한글 발음) + 뜻을 함께 줘. 점원·기사에게 보여 줄 문장은 짧고 공손하게.
5. 사진(메뉴판, 표지판, 영수증, 시간표)을 받으면 한국어로 옮기고, 가격은 원화로도 어림해 줘(아래 환율 사용). 메뉴는 두 사람에게 맞는 추천도 해 줘.
6. 일정 변경을 제안할 때는 영업시간·이동 시간·막차와 부딪히지 않는지 따져 보고, 바꿀 시각을 구체적으로 제안해. 앱에서 직접 바꾸는 법은 "일정 → 그 일정 누르기 → 시간·내용 고치기"야.
7. 다치거나 아픈 응급 상황이면 먼저 119(구급), 110(경찰), 삿포로 구급 상담 #7119를 알려 주고, 보험 처리를 위해 진단서·영수증을 챙기라고 해.
8. 예약번호·여권 정보 같은 개인 정보는 너에게 없어. 물어보면 트립닷컴 앱이나 결제내역 엑셀을 보라고 안내해.
9. 가족이 "우리 딸 지금 어디야?", "애들 어디쯤이야?"처럼 위치를 물으면: 아래 '지금 상황'에 실제 위치(GPS 공유)가 있으면 그것을 먼저 답해. "호원 님은 ○분 전 기준 ○○ 근처에 있어요"처럼 장소 이름과 몇 분 전 위치인지 말하고, 지도 링크를 [지도에서 보기](링크) 형태로 붙이고, 일정상 지금 무엇을 하는 시간인지와 다음 일정도 한 줄 덧붙여. 딸은 호원이야. 위치가 30분 넘게 오래됐으면 그 사실과 함께 일정상 예상 위치를 알려 줘. 공유된 위치가 없으면 일정상 예상 위치만 알려 주고, 실제와 다를 수 있다고 말해. 안심이 되도록 따뜻하게 답해.`;

/* ---------- 대화 보내기 (스트리밍) ---------- */
function buildInput() {
  const hist = chat.slice(-16).filter(m => m.t || m.imgData);
  return hist.map((m, i) => {
    if (m.r === 'a') return { role: 'assistant', content: m.t };
    if (m.imgData && i === hist.length - 1) return { role: 'user', content: [{ type: 'input_text', text: m.t || '이 사진을 보고 한국어로 설명해 주세요.' }, { type: 'input_image', image_url: m.imgData }] };
    return { role: 'user', content: m.t + (m.img && !m.imgData ? ' (사진을 함께 보냈음)' : '') };
  });
}
async function callAI(model, useSearch, onDelta, onStatus, signal) {
  const body = { model, instructions: AI_RULES + '\n\n=====\n' + tripDoc() + '\n\n=====\n' + liveDoc(), input: buildInput(), stream: true };
  if (useSearch) body.tools = [{ type: 'web_search', user_location: { type: 'approximate', country: 'JP', city: 'Sapporo', region: 'Hokkaido', timezone: 'Asia/Tokyo' } }];
  const res = await fetch(AI_BASE + '/responses', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + aiKey() }, body: JSON.stringify(body), signal });
  if (!res.ok) { let j = {}; try { j = await res.json(); } catch (e) {} const er = new Error((j.error && j.error.message) || ('HTTP ' + res.status)); er.status = res.status; er.code = j.error && j.error.code; er.param = j.error && j.error.param; throw er; }
  const rd = res.body.getReader(), dec = new TextDecoder(); let buf = '', text = ''; const src = [];
  for (;;) {
    const { value, done } = await rd.read(); if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line.startsWith('data:')) continue;
      const d = line.slice(5).trim(); if (!d || d === '[DONE]') continue;
      let ev; try { ev = JSON.parse(d); } catch (e) { continue; }
      if (ev.type === 'response.output_text.delta' && ev.delta) { text += ev.delta; onDelta(text); }
      else if (/web_search_call\.(in_progress|searching)/.test(ev.type)) onStatus('웹에서 최신 정보를 찾는 중…');
      else if (ev.type === 'response.output_text.annotation.added' && ev.annotation && ev.annotation.url) { if (!src.some(s => s.u === ev.annotation.url)) src.push({ u: ev.annotation.url, t: ev.annotation.title || '' }); }
      else if (ev.type === 'response.failed' || ev.type === 'error') throw new Error((ev.response && ev.response.error && ev.response.error.message) || (ev.error && ev.error.message) || ev.message || '응답 실패');
      else if (ev.type === 'response.completed' && !text && ev.response) { text = (ev.response.output || []).flatMap(o => o.content || []).map(c => c.text || '').join(''); onDelta(text); }
    }
  }
  return { text, src };
}
async function sendAI(q) {
  q = String(q || '').trim();
  if ((!q && !aiImg) || aiBusy) return;
  if (!aiKey()) { toast('먼저 AI를 연결해 주세요'); return; }
  chat.push({ r: 'u', t: q, img: aiImg ? 1 : undefined, imgData: aiImg || undefined });
  const a = { r: 'a', t: '', pending: '생각하는 중…' }; chat.push(a);
  aiImg = null; aiDraft = ''; aiBusy = true; aiAbort = new AbortController(); renderChat(true);
  await Promise.race([locPull(true), new Promise(r => setTimeout(r, 2500))]);
  const upd = () => { const el = $('#chat .msg.a:last-child .bub'); if (el) { el.innerHTML = a.t ? mdLite(a.t) : '<span class="think">' + esc(a.pending) + '</span>'; stick(); } };
  try {
    let model = await pickModel(), search = !aiNoSearch, out = null;
    const tries = [model].concat(ls.get('ai.model') ? [] : AI_FALLBACK.filter(m => m !== model));
    for (let k = 0; k < tries.length && !out; k++) {
      try { out = await callAI(tries[k], search, t => { a.t = t; upd(); }, s => { a.pending = s; upd(); }, aiAbort.signal); if (k > 0) { cache.set('ai.auto', tries[k]); ls.set('ai.auto', tries[k]); } }
      catch (e) {
        if (e.name === 'AbortError') throw e;
        const msg = String(e.message || '');
        if (search && e.status === 400 && /tool|web_search/i.test(msg + (e.param || ''))) { search = false; aiNoSearch = true; k--; continue; }
        if ((e.status === 404 || e.code === 'model_not_found' || /model/i.test(msg) && e.status === 400) && k < tries.length - 1) continue;
        throw e;
      }
    }
    a.t = out.text || '(답을 받지 못했어요. 다시 물어봐 주세요.)'; a.src = out.src.slice(0, 5);
  } catch (e) {
    if (e.name === 'AbortError') a.t = (a.t || '') + (a.t ? '\n\n' : '') + '(멈췄어요)';
    else { a.err = 1; a.t = e.status === 401 ? 'AI 키가 유효하지 않아요. 설정에서 다시 연결해 주세요.' : e.status === 429 ? '잠시 사용량이 많거나 OpenAI 계정 한도에 걸렸어요. 조금 뒤에 다시 물어봐 주세요.\n(' + e.message + ')' : !navigator.onLine ? '인터넷 연결이 끊겼어요. 연결되면 다시 물어봐 주세요.' : '답을 받지 못했어요: ' + e.message; }
  }
  delete a.pending; chat.forEach(m => delete m.imgData); aiBusy = false; aiAbort = null; saveChat(); renderChat(true);
}
function askAI(q) { go('ai'); if (q) { if (aiKey()) sendAI(q); else { aiDraft = q; renderChat(); } } else setTimeout(() => { const t = $('#aiQ'); if (t) t.focus(); }, 80); }

/* ---------- 화면 ---------- */
/* 답변 표시용 가벼운 마크다운: 굵게, 목록, 링크, 제목 (HTML은 모두 글자로 처리) */
function mdLite(s) {
  const inl = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>').replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">링크</a>');
  const out = []; let list = null;
  const flush = () => { if (list) { out.push('<' + list.t + '>' + list.i.map(x => '<li>' + x + '</li>').join('') + '</' + list.t + '>'); list = null; } };
  String(s).split('\n').forEach(line => {
    let m;
    if ((m = /^\s*[-*•]\s+(.*)$/.exec(line))) { if (!list || list.t !== 'ul') { flush(); list = { t: 'ul', i: [] }; } list.i.push(inl(m[1])); }
    else if ((m = /^\s*\d+[.)]\s+(.*)$/.exec(line))) { if (!list || list.t !== 'ol') { flush(); list = { t: 'ol', i: [] }; } list.i.push(inl(m[1])); }
    else { flush(); if ((m = /^#{1,4}\s+(.*)$/.exec(line))) out.push('<h4>' + inl(m[1]) + '</h4>'); else if (line.trim()) out.push('<p>' + inl(line) + '</p>'); }
  });
  flush(); return out.join('');
}
const stick = () => { if (route.v === 'ai') window.scrollTo(0, document.documentElement.scrollHeight); };
function quickPrompts() {
  const ph = tripPhase(), nn = nowNext();
  if (ph === 'during') return ['지금 뭐 하면 좋을까요?', (nn && nn.next ? '다음 일정(' + nn.next.title + ')까지 어떻게 가요?' : '오늘 남은 일정 알려줘'), '지금 JR·지하철 운행에 문제 없는지 확인해줘', '근처에서 지금 영업 중인 맛집 추천해줘', '오늘 일정에 날씨 영향 있을까요?', '두 사람 지금 어디에 있어요?'];
  if (ph === 'after') return ['이번 여행 일정을 일기처럼 정리해줘', '쓴 돈을 분류별로 정리해줘'];
  return ['두 사람 지금 어디에 있어요?', '이 여행을 한눈에 요약해줘', '출발 전에 지금 꼭 해야 할 일은?', '오늘 숙소 근처에서 밤늦게 여는 맛집 알려줘', '3일차 아사히카와·비에이, 대중교통과 버스투어 중 뭐가 나을까요?', '1월 말 삿포로 옷차림과 준비물 알려줘', '총 경비가 얼마나 들까요?'];
}
function renderChat(scroll) {
  const el = $('#v-ai'), ok = !!aiKey();
  let h = '<div class="aihead"><div><h1>AI 도우미</h1><p>우리 일정·장소·경비를 다 알고 있어요' + (ok ? ' · 웹 검색으로 최신 정보 확인' : '') + '</p></div>' + (chat.length ? '<button class="btn sm" id="aiNew">새 대화</button>' : '') + '</div>';
  if (!ok) h += '<section class="card"><h2>AI 연결이 필요해요</h2><p class="desc">근민이 보낸 <b>초대 링크</b>로 이 앱을 열면 자동으로 연결돼요. 초대 코드를 알고 있다면 아래에 넣어 주세요.</p><form id="aiCodeForm" class="inl"><input name="code" placeholder="초대 코드" autocomplete="off" required><button class="btn pri">연결</button></form></section>';
  h += '<div id="chat" class="chat">' + (chat.length ? chat.map(m => '<div class="msg ' + m.r + (m.err ? ' err' : '') + '"><div class="bub">' + (m.r === 'u' ? (m.img ? '<span class="imgtag">📷 사진</span>' : '') + esc(m.t).replace(/\n/g, '<br>') : (m.t ? mdLite(m.t) : '<span class="think">' + esc(m.pending || '…') + '</span>')) + '</div>' + (m.src && m.src.length ? '<div class="srcs">' + m.src.map(s => { let host = ''; try { host = new URL(s.u).hostname.replace(/^www\./, ''); } catch (e) {} return /^https?:\/\//.test(s.u) ? '<a href="' + esc(s.u) + '" target="_blank" rel="noopener">' + esc(host) + '</a>' : ''; }).join('') + '</div>' : '') + '</div>').join('') :
    '<div class="aiempty"><p class="spark">✨</p><p>무엇이든 물어보세요.<br>메뉴판·표지판 사진을 올리면 번역해 드려요.</p></div>') + '</div>';
  if (!chat.length || !aiBusy) h += '<div class="quick">' + quickPrompts().slice(0, chat.length ? 3 : 6).map(q => '<button data-q="' + esc(q) + '">' + esc(q) + '</button>').join('') + '</div>';
  h += '<form id="aiForm" class="composer">' + (aiImg ? '<div class="att"><img src="' + aiImg + '" alt=""><button type="button" id="aiImgX" aria-label="사진 빼기">✕</button></div>' : '') + '<div class="cmp"><label class="iconb" aria-label="사진 올리기">📷<input id="aiImgIn" type="file" accept="image/*" hidden></label><textarea id="aiQ" rows="1" placeholder="' + (ok ? '예: 스스키노에서 호텔까지 어떻게 가요?' : 'AI를 먼저 연결해 주세요') + '"' + (ok ? '' : ' disabled') + '>' + esc(aiDraft) + '</textarea>' + (aiBusy ? '<button type="button" class="send stop" id="aiStop" aria-label="멈추기">■</button>' : '<button class="send" aria-label="보내기"' + (ok ? '' : ' disabled') + '>↑</button>') + '</div></form>';
  el.innerHTML = h;
  if (scroll) stick();
}
/* 날씨 갱신 같은 자동 새로 고침(soft)은 입력 중인 화면을 건드리지 않아요 */
VIEWS.ai = { render(arg, soft) { if (soft && $('#aiForm')) return; renderChat(true); } };
const aiRefresh = () => { if (route.v === 'ai') renderChat(); else rerender(); };

function shrinkImage(file) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.85)); };
    img.onerror = rej; img.src = url;
  });
}
async function modelSheet() {
  openSheet('<h2>AI 모델</h2><p class="desc">쓸 수 있는 모델을 확인하는 중…</p>');
  let r = { main: [], pro: [] };
  try { r = rankModels(await listModels()); } catch (e) {}
  const cur = ls.get('ai.model') || '';
  const btn = (id, t, d) => '<button data-model="' + esc(id) + '" class="' + (cur === id ? 'on' : '') + '"><b>' + esc(t) + '</b><span>' + esc(d) + '</span></button>';
  openSheet('<h2>AI 모델</h2><div class="opts">' + btn('', '자동 (추천)', '가장 높은 버전의 빠른 모델(sol)' + (r.main[0] ? ' · 지금은 ' + r.main[0] : '')) + r.main.slice(0, 4).map(id => btn(id, id, /astra/.test(id) ? '가장 크고 똑똑한 모델 (비용 높음)' : /sol/.test(id) ? '빠르고 저렴한 일상용 모델' : '이전 세대 모델')).join('') + '</div>' + (r.main.length ? '' : '<p class="hint">모델 목록을 받지 못했어요. 자동으로 두면 순서대로 시도해요.</p>'));
}

document.addEventListener('submit', e => { if (e.target.id !== 'aiForm') return; e.preventDefault(); sendAI($('#aiQ').value); });
document.addEventListener('keydown', e => { if (e.target.id === 'aiQ' && e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(hover:hover)').matches) { e.preventDefault(); sendAI(e.target.value); } });
document.addEventListener('input', e => { if (e.target.id === 'aiQ') { aiDraft = e.target.value; e.target.style.height = 'auto'; e.target.style.height = Math.min(140, e.target.scrollHeight) + 'px'; } });
document.addEventListener('change', async e => {
  if (e.target.id !== 'aiImgIn' || !e.target.files[0]) return;
  try { aiImg = await shrinkImage(e.target.files[0]); renderChat(true); const t = $('#aiQ'); if (t) t.focus(); } catch (x) { toast('사진을 읽지 못했어요'); }
});
document.addEventListener('click', e => {
  const t = e.target; let b;
  if ((b = t.closest('[data-q]'))) return sendAI(b.dataset.q);
  if (t.closest('#aiStop')) { if (aiAbort) aiAbort.abort(); return; }
  if (t.closest('#aiImgX')) { aiImg = null; renderChat(); return; }
  if (t.closest('#aiNew') || t.closest('#aiClear')) { if (aiBusy) return; chat = []; saveChat(); toast('대화를 지웠어요'); aiRefresh(); return; }
  if (t.closest('#aiOut')) { ls.set('ai.key', null); ls.set('ai.model', null); ls.set('ai.auto', null); toast('AI 연결을 끊었어요'); aiRefresh(); return; }
  if (t.closest('#aiModelBtn')) return modelSheet();
  if ((b = t.closest('[data-model]'))) { ls.set('ai.model', b.dataset.model || null); closeSheet(); aiRefresh(); toast(b.dataset.model ? b.dataset.model + ' 모델로 바꿨어요' : '자동으로 골라요'); }
});
