/* ---------- 실시간 통역기: 한국어 마이크 ↔ 일본어 마이크 ----------
   말하기는 브라우저 음성 인식(Web Speech API), 번역은 AI 도우미와 같은 OpenAI 키로 해요.
   번역 결과는 상대 언어로 읽어 주고, 크게 보여 줄 수도 있어요. 대화는 이 휴대폰에만 남아요. */
'use strict';
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let talkLog = (() => { try { return JSON.parse(localStorage.getItem('talk.log')) || []; } catch (e) { return []; } })();
let talkRec = null, talkSide = null, talkInterim = '', talkBusy = 0;
const TALK = {
  ko: { lang: 'ko-KR', flag: '🇰🇷', btn: '한국어로 말하기', hint: '눌러서 한국어로 말하면 일본어로 바꿔 읽어 줘요', to: 'ja' },
  ja: { lang: 'ja-JP', flag: '🇯🇵', btn: '日本語で話す', hint: '相手の方が押して日本語で話すと、韓国語に訳します', to: 'ko' }
};
const saveTalk = () => { try { localStorage.setItem('talk.log', JSON.stringify(talkLog.slice(-60))); } catch (e) {} };
function speak(text, lang) {
  if (!('speechSynthesis' in window) || !text) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = lang; u.rate = lang === 'ja-JP' ? 0.9 : 1;
  speechSynthesis.speak(u);
}
async function talkTranslate(text, from) {
  const toJa = from === 'ko';
  const instructions = toJa
    ? '너는 한국인 여행자(근민·호원)와 일본 현지인 사이의 통역사야. 받은 한국어를 일본 현지인에게 바로 말할 자연스럽고 공손한 일본어(です・ます체)로 옮겨. 상황: 홋카이도 삿포로·조잔케이 여행 중(호텔, 식당, 가게, 택시, 역). 출력 형식은 정확히 두 줄: 1줄 일본어 번역, 2줄 그 일본어의 한글 발음. 설명·따옴표 금지.'
    : 'You are an interpreter between Japanese locals and Korean travelers in Hokkaido. Translate the Japanese you receive into natural, easy Korean for the travelers. Output exactly one line: the Korean translation only. If a price, time or place is mentioned keep the numbers exact. No explanations or quotes.';
  const model = await pickModel();
  const r = await fetch(AI_BASE + '/responses', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + aiKey() }, body: JSON.stringify({ model, instructions, input: text }) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  const out = (j.output_text || (j.output || []).flatMap(o => o.content || []).filter(c => c.type === 'output_text').map(c => c.text).join('\n')).trim();
  const lines = out.split('\n').map(x => x.trim()).filter(Boolean);
  return toJa ? { t: lines[0] || '', p: lines.slice(1).join(' ') } : { t: lines.join(' ') };
}
async function talkHandle(text, from) {
  text = String(text || '').trim(); if (!text) return;
  const e = { id: Date.now().toString(36), from, src: text, t: '', p: '', at: Date.now(), busy: 1 };
  talkLog.push(e); talkBusy++; talkRender();
  try { const r = await talkTranslate(text, from); e.t = r.t; e.p = r.p || ''; speak(e.t, from === 'ko' ? 'ja-JP' : 'ko-KR'); }
  catch (x) { e.err = navigator.onLine === false ? '인터넷 연결이 없어요' : '번역하지 못했어요 (' + x.message + ')'; }
  delete e.busy; talkBusy--; saveTalk(); talkRender();
}
function talkStart(side) {
  if (talkRec) { try { talkRec.stop(); } catch (e) {} if (talkSide === side) return; }
  if (!SR) { toast('이 브라우저는 음성 인식이 안 돼요. 아래 칸에 글로 써 주세요'); return; }
  const rec = new SR(); rec.lang = TALK[side].lang; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
  let finalText = '';
  rec.onresult = ev => { let interim = ''; for (let i = ev.resultIndex; i < ev.results.length; i++) { const r = ev.results[i]; if (r.isFinal) finalText += r[0].transcript; else interim += r[0].transcript; } talkInterim = finalText + interim; talkRender(); };
  rec.onerror = ev => { if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') toast('마이크 권한이 필요해요. 휴대폰 설정에서 브라우저 마이크를 허용해 주세요'); else if (ev.error === 'no-speech') toast('말소리가 안 들렸어요. 다시 눌러 주세요'); };
  rec.onend = () => { const t = finalText || talkInterim; talkRec = null; talkSide = null; talkInterim = ''; talkRender(); if (t) talkHandle(t, side); };
  talkRec = rec; talkSide = side; talkInterim = ''; talkRender();
  try { if ('speechSynthesis' in window) speechSynthesis.cancel(); rec.start(); } catch (e) { talkRec = null; talkSide = null; talkRender(); toast('마이크를 켜지 못했어요'); }
}
function talkSideHtml(side) {
  const T = TALK[side], on = talkSide === side;
  return '<div class="talk-side ' + side + (on ? ' on' : '') + '"><button class="talk-mic" data-talk="' + side + '"><span class="tm-i">' + (on ? '⏹' : '🎙️') + '</span><b>' + T.flag + ' ' + (on ? (side === 'ko' ? '듣는 중… 다 말하면 눌러요' : '聞いています…') : T.btn) + '</b></button>' +
    (on && talkInterim ? '<p class="talk-live">' + esc(talkInterim) + '</p>' : '<p class="hint">' + T.hint + '</p>') +
    '<form class="talk-type inl" data-talktype="' + side + '"><input name="q" placeholder="' + (side === 'ko' ? '또는 한국어로 쓰기' : 'または日本語で入力') + '" autocomplete="off"><button class="btn">' + (side === 'ko' ? '번역' : '翻訳') + '</button></form></div>';
}
function talkLogHtml() {
  if (!talkLog.length) return '<p class="empty">아직 대화가 없어요. 위 버튼을 눌러 말해 보세요.</p>';
  return '<ul class="talk-log">' + talkLog.slice().reverse().map(e => {
    const toJa = e.from === 'ko';
    return '<li class="' + e.from + '"><small>' + (toJa ? '🇰🇷 → 🇯🇵' : '🇯🇵 → 🇰🇷') + ' · ' + new Date(e.at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) + '</small><p class="src">' + esc(e.src) + '</p>' +
      (e.busy ? '<p class="out muted">번역 중…</p>' : e.err ? '<p class="out hot">' + esc(e.err) + ' <button class="lnk" data-talkretry="' + e.id + '">다시</button></p>' :
        '<p class="out">' + esc(e.t) + '</p>' + (e.p ? '<p class="pron">' + esc(e.p) + '</p>' : '') + '<div class="row"><button class="btn sm" data-talksay="' + e.id + '">🔊 다시 듣기</button>' + (toJa ? '<button class="btn sm" data-big="' + esc(e.t) + '" data-ko="' + esc(e.src) + '">🔍 크게 보여 주기</button>' : '') + '</div>') + '</li>';
  }).join('') + '</ul><div class="row wide"><button class="btn" id="talkClear">대화 지우기</button></div>';
}
function talkHtml() {
  let h = backBar('실시간 통역기');
  if (!aiKey()) return h + '<section class="card"><h2>AI 연결이 필요해요</h2><p class="desc">번역은 AI 도우미를 써요. 근민이 보낸 초대 링크로 앱을 열면 바로 쓸 수 있어요.</p></section>';
  h += '<p class="hint">휴대폰을 둘 사이에 놓고, 각자 자기 쪽 버튼을 눌러 말하세요. 말이 끝나면 버튼을 한 번 더 누르거나 잠깐 기다리면 번역해서 소리로 읽어 줘요.' + (SR ? '' : ' <b class="hot">이 브라우저는 음성 인식이 안 돼서 글로만 쓸 수 있어요 (아이폰은 Safari, 안드로이드는 Chrome 권장).</b>') + '</p>';
  h += '<section class="card talk-wrap"><div class="talk-flip">' + talkSideHtml('ja') + '</div>' + talkSideHtml('ko') + '</section>';
  h += '<section class="card"><div class="card-h"><h2>대화</h2>' + (talkBusy ? '<span class="muted">번역 중…</span>' : '') + '</div><div id="talkLogBox">' + talkLogHtml() + '</div></section>';
  return h;
}
function talkRender() { if (route.v === 'more' && route.arg === 'talk') { const el = $('#v-more'); const y = scrollY; el.innerHTML = talkHtml(); scrollTo(0, y); } }
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('[data-talk]'))) { talkStart(b.dataset.talk); return; }
  if ((b = e.target.closest('[data-talksay]'))) { const x = talkLog.find(y => y.id === b.dataset.talksay); if (x) speak(x.t, x.from === 'ko' ? 'ja-JP' : 'ko-KR'); return; }
  if ((b = e.target.closest('[data-talkretry]'))) { const i = talkLog.findIndex(y => y.id === b.dataset.talkretry); if (i >= 0) { const x = talkLog.splice(i, 1)[0]; talkHandle(x.src, x.from); } return; }
  if (e.target.closest('#talkClear')) { talkLog = []; saveTalk(); talkRender(); }
});
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-talktype]'); if (!f) return;
  e.preventDefault(); const q = f.q.value; f.q.value = ''; talkHandle(q, f.dataset.talktype);
});
