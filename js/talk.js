/* ---------- 실시간 통역기: 한국어 마이크 ↔ 일본어 마이크 ----------
   받아쓰기(gpt-transcribe)·번역(대화 흐름을 기억하는 GPT)·목소리(gpt-tts) 모두 AI 도우미와 같은 OpenAI 키로 해요.
   녹음이 안 되는 브라우저만 휴대폰 음성 인식으로 대신해요.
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
/* ---------- OpenAI 음성 모델 고르기: 계정 모델 목록에서 가장 새 받아쓰기·목소리 모델 ---------- */
const AUDIO_FB = { stt: ['gpt-4o-transcribe', 'gpt-4o-mini-transcribe', 'whisper-1'], tts: ['gpt-4o-mini-tts', 'tts-1-hd', 'tts-1'] };
let audioModels = null;
async function talkModels() {
  if (audioModels) return audioModels;
  let ids = [];
  try { const c = cache.get('ai.models', 24 * 3600e3); ids = c ? JSON.parse(c) : await listModels(); if (!c) cache.set('ai.models', JSON.stringify(ids)); } catch (e) {}
  const pick = (re, bad) => ids.filter(i => re.test(i) && !(bad && bad.test(i))).sort((x, y) => y.localeCompare(x, 'en', { numeric: true }));
  audioModels = {
    stt: [...new Set(pick(/^gpt-[\d.o]+(-mini)?-transcribe$/).concat(AUDIO_FB.stt))],
    tts: [...new Set(pick(/^gpt-[\d.o]+(-mini)?-tts$/).concat(AUDIO_FB.tts))]
  };
  return audioModels;
}
const authH = () => ({ Authorization: 'Bearer ' + aiKey() });
async function tryModels(kind, fn) {
  const list = (await talkModels())[kind]; let last;
  for (const m of list) {
    const r = await fn(m);
    if (r.ok) { if (list[0] !== m) { list.splice(list.indexOf(m), 1); list.unshift(m); } return r; }
    last = r; if (!(r.status === 404 || r.status === 400)) break;
  }
  throw new Error('HTTP ' + (last && last.status));
}

/* ---------- 소리 내기: OpenAI 자연스러운 목소리, 안 되면 휴대폰 기본 목소리 ---------- */
const talkAudio = new Audio(); talkAudio.playsInline = true;
const SILENT = 'data:audio/mp4;base64,AAAAHGZ0eXBNNEEgAAAAAE00QSBtcDQyaXNvbQAAAAhmcmVlAAAAAG1kYXQ=';
function unlockAudio() { try { talkAudio.src = SILENT; talkAudio.play().catch(() => {}); } catch (e) {} }
function speakLocal(text, lang) {
  if (!('speechSynthesis' in window) || !text) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = lang; u.rate = lang === 'ja-JP' ? 0.95 : 1;
  speechSynthesis.speak(u);
}
async function talkVoice(e) {
  const toJa = e.from === 'ko', lang = toJa ? 'ja-JP' : 'ko-KR';
  if (!e.t) return;
  try {
    if (!e.audio) {
      const r = await tryModels('tts', m => fetch(AI_BASE + '/audio/speech', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, authH()), body: JSON.stringify(Object.assign({ model: m, voice: toJa ? 'coral' : 'sage', input: e.t, response_format: 'mp3' }, /tts-1/.test(m) ? {} : { instructions: toJa ? '日本のホテルやお店で、旅行者が丁寧に話す自然な日本語。落ち着いて、少しゆっくり、はっきり。' : '친절한 통역사처럼 자연스럽고 또렷한 한국어. 조금 천천히.' })) }));
      e.audio = URL.createObjectURL(await r.blob());
    }
    talkAudio.src = e.audio; await talkAudio.play();
  } catch (x) { speakLocal(e.t, lang); }
}

/* ---------- 번역: 대화 흐름을 기억하는 AI 통역사 ---------- */
async function talkTranslate(text, from) {
  const toJa = from === 'ko';
  const hist = talkLog.filter(x => x.t && !x.err).slice(-8).map(x => (x.from === 'ko' ? '여행자(한국어): ' + x.src + ' → 일본어: ' + x.t : '현지인(일본어): ' + x.src + ' → 한국어: ' + x.t)).join('\n');
  const instructions = toJa
    ? '너는 홋카이도(삿포로·조잔케이 온천)를 여행 중인 한국인 근민·호원 옆에서 일하는 전문 통역사야. 여행자가 한 한국어 말을 일본인 상대(호텔 프런트, 식당·가게 점원, 택시 기사, 역무원)에게 그대로 들려줄 자연스러운 일본어 구어로 옮겨.\n' +
      '- 일본 사람이 실제로 쓰는 말투로. 직역하지 말고, 뜻과 감정(부탁·사과·항의·감사)을 살려. 기본은 공손한 です・ます체, 호텔·가게에서는 適度な敬語.\n' +
      '- 음성 인식 결과라 오타·띄어쓰기 오류가 있을 수 있어. 앞 대화 흐름으로 뜻을 짐작해서 옮겨.\n' +
      '- 금액·시간·인원·날짜 숫자는 정확히 유지. 고유명사: 하나모미지=花もみじ, 조잔케이=定山渓, 니시키=錦(코스), 전세탕=貸切風呂, 덴노유=天の湯.\n' +
      '- 출력은 정확히 두 줄. 1줄: 일본어 번역만. 2줄: 그 일본어를 한국 사람이 그대로 읽을 수 있는 한글 발음. 다른 설명·따옴표·번호 금지.'
    : '너는 홋카이도를 여행 중인 한국인 근민·호원을 돕는 전문 통역사야. 일본인 상대가 한 일본어 말을 한국인 여행자가 바로 알아듣게 자연스러운 한국어 구어(존댓말)로 옮겨.\n' +
      '- 직역 말고 실제 한국 사람이 하는 말처럼. 일본식 공손 표현(恐れ入りますが 등)은 뜻만 살려 짧게.\n' +
      '- 음성 인식 결과라 오타가 있을 수 있어. 앞 대화 흐름으로 뜻을 짐작해서 옮겨.\n' +
      '- 금액·시간·숫자는 정확히. 여행자가 해야 할 행동(기다리기, 결제, 이동 등)이 있으면 빠뜨리지 마.\n' +
      '- 출력은 한국어 번역 한 줄만. 설명·따옴표 금지.';
  const input = (hist ? '[지금까지 대화]\n' + hist + '\n\n' : '') + '[이번에 옮길 말]\n' + text;
  const model = await pickModel();
  const r = await fetch(AI_BASE + '/responses', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, authH()), body: JSON.stringify({ model, instructions, input }) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  const out = (j.output_text || (j.output || []).flatMap(o => o.content || []).filter(c => c.type === 'output_text').map(c => c.text).join('\n')).trim();
  const lines = out.split('\n').map(x => x.trim()).filter(Boolean);
  return toJa ? { t: lines[0] || '', p: lines.slice(1).join(' ') } : { t: lines.join(' ') };
}

/* ---------- 받아쓰기: 녹음해서 OpenAI 음성 인식 ---------- */
async function talkTranscribe(blob, side) {
  const ext = /mp4|aac|m4a/.test(blob.type) ? 'm4a' : /ogg/.test(blob.type) ? 'ogg' : 'webm';
  const r = await tryModels('stt', m => {
    const f = new FormData(); f.append('file', blob, 'talk.' + ext); f.append('model', m); f.append('language', side);
    f.append('prompt', side === 'ko' ? '삿포로·조잔케이 여행 중 호텔, 식당, 택시에서 하는 한국어 대화. 하나모미지, 니시키, 전세탕, 체크아웃, 영수증.' : '北海道の旅行中、ホテル・お店・タクシーでの会話。花もみじ、定山渓、貸切風呂、チェックアウト、領収書。');
    return fetch(AI_BASE + '/audio/transcriptions', { method: 'POST', headers: authH(), body: f });
  });
  return String((await r.json()).text || '').trim();
}

async function talkHandle(text, from) {
  text = String(text || '').trim(); if (!text) return;
  const e = { id: Date.now().toString(36), from, src: text, t: '', p: '', at: Date.now(), busy: 1 };
  talkLog.push(e); talkBusy++; talkRender();
  try { const r = await talkTranslate(text, from); e.t = r.t; e.p = r.p || ''; delete e.busy; talkRender(); talkVoice(e); }
  catch (x) { e.err = navigator.onLine === false ? '인터넷 연결이 없어요' : '번역하지 못했어요 (' + x.message + ')'; }
  delete e.busy; talkBusy--; saveTalk(); talkRender();
}

/* ---------- 마이크: 누르면 녹음, 말이 끝나면(1.3초 조용) 자동으로 멈춰요 ---------- */
let talkMR = null, talkStream = null, talkT0 = 0, talkTick = null, talkVad = null;
const canRecord = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
function talkStop() { if (talkMR && talkMR.state !== 'inactive') talkMR.stop(); }
async function talkStart(side) {
  unlockAudio();
  if (talkMR || talkRec) { const same = talkSide === side; talkStop(); if (talkRec) try { talkRec.stop(); } catch (e) {} if (same) return; await new Promise(r => setTimeout(r, 250)); }
  if (!canRecord()) return talkStartSR(side);
  try { talkStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch (e) { toast('마이크 권한이 필요해요. 휴대폰 설정에서 이 앱(브라우저)의 마이크를 허용해 주세요'); return; }
  try { talkAudio.pause(); if ('speechSynthesis' in window) speechSynthesis.cancel(); } catch (e) {}
  const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
  const mr = new MediaRecorder(talkStream, type ? { mimeType: type } : undefined), chunks = [];
  mr.ondataavailable = ev => { if (ev.data && ev.data.size) chunks.push(ev.data); };
  let heard = false;
  mr.onstop = async () => {
    clearInterval(talkTick); if (talkVad) { try { talkVad.close(); } catch (e) {} talkVad = null; }
    talkStream.getTracks().forEach(t => t.stop()); talkMR = null; talkSide = null; talkInterim = ''; 
    const blob = new Blob(chunks, { type: mr.mimeType || type || 'audio/webm' });
    if (Date.now() - talkT0 < 500 || blob.size < 2000) { talkRender(); toast('말소리가 너무 짧아요. 다시 눌러 주세요'); return; }
    talkBusy++; talkInterim = ''; talkHear = side; talkRender();
    try { const t = await talkTranscribe(blob, side); talkBusy--; talkHear = null; if (t) talkHandle(t, side); else { talkRender(); toast('말소리를 알아듣지 못했어요. 다시 해 주세요'); } }
    catch (x) { talkBusy--; talkHear = null; talkRender(); toast('음성 인식 실패 (' + x.message + '). 글로 써 주세요'); }
  };
  talkMR = mr; talkSide = side; talkT0 = Date.now(); mr.start(250);
  // 조용해지면 자동으로 멈추기
  try {
    const AC = window.AudioContext || window.webkitAudioContext; talkVad = new AC();
    const an = talkVad.createAnalyser(); an.fftSize = 1024; talkVad.createMediaStreamSource(talkStream).connect(an);
    const buf = new Uint8Array(an.fftSize); let quietSince = Date.now();
    talkTick = setInterval(() => {
      an.getByteTimeDomainData(buf); let sum = 0; for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; sum += v * v; }
      const loud = Math.sqrt(sum / buf.length) > 0.035, now = Date.now();
      if (loud) { heard = true; quietSince = now; }
      if ((heard && now - quietSince > 1300) || now - talkT0 > 45000 || (!heard && now - talkT0 > 8000)) talkStop();
      const el = $('#talkSec'); if (el) el.textContent = Math.floor((now - talkT0) / 1000) + '초' + (heard ? '' : ' · 말해 주세요');
    }, 120);
  } catch (e) { talkTick = setInterval(() => { if (Date.now() - talkT0 > 45000) talkStop(); }, 500); }
  talkRender();
}
let talkHear = null;
/* 녹음이 안 되는 브라우저: 휴대폰 음성 인식으로 */
function talkStartSR(side) {
  if (!SR) { toast('이 브라우저는 마이크 녹음이 안 돼요. 아래 칸에 글로 써 주세요'); return; }
  const rec = new SR(); rec.lang = TALK[side].lang; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
  let finalText = '';
  rec.onresult = ev => { let interim = ''; for (let i = ev.resultIndex; i < ev.results.length; i++) { const r = ev.results[i]; if (r.isFinal) finalText += r[0].transcript; else interim += r[0].transcript; } talkInterim = finalText + interim; talkRender(); };
  rec.onerror = ev => { if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') toast('마이크 권한이 필요해요. 휴대폰 설정에서 브라우저 마이크를 허용해 주세요'); else if (ev.error === 'no-speech') toast('말소리가 안 들렸어요. 다시 눌러 주세요'); };
  rec.onend = () => { const t = finalText || talkInterim; talkRec = null; talkSide = null; talkInterim = ''; talkRender(); if (t) talkHandle(t, side); };
  talkRec = rec; talkSide = side; talkInterim = ''; talkRender();
  try { rec.start(); } catch (e) { talkRec = null; talkSide = null; talkRender(); toast('마이크를 켜지 못했어요'); }
}
function talkLastHtml(side) {
  // 이 쪽 사람이 읽을 말: 상대가 한 말의 번역
  const e = talkLog.slice().reverse().find(x => x.from !== side && x.t);
  if (!e || Date.now() - e.at > 10 * 60e3) return '';
  return '<div class="talk-last"><p class="out">' + esc(e.t) + '</p>' + (e.p && side === 'ko' ? '<p class="pron">' + esc(e.p) + '</p>' : '') + '</div>';
}
function talkSideHtml(side) {
  const T = TALK[side], on = talkSide === side;
  return '<div class="talk-side ' + side + (on ? ' on' : '') + '"><button class="talk-mic" data-talk="' + side + '"><span class="tm-i">' + (on ? '⏹' : '🎙️') + '</span><b>' + T.flag + ' ' + (on ? (side === 'ko' ? '듣는 중… 다 말하면 눌러요' : '聞いています…') : T.btn) + '</b></button>' +
    (on ? '<p class="talk-live">' + (talkInterim ? esc(talkInterim) : (side === 'ko' ? '🔴 녹음 중 <span id="talkSec"></span> · 말이 끝나면 자동으로 번역해요' : '🔴 録音中 <span id="talkSec"></span> · 話し終わると自動で翻訳します')) + '</p>' : talkHear === side ? '<p class="talk-live muted">' + (side === 'ko' ? '알아듣는 중…' : '聞き取り中…') + '</p>' : talkLastHtml(side) || '<p class="hint">' + T.hint + '</p>') +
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
  h += '<p class="hint">휴대폰을 둘 사이에 놓고, 각자 자기 쪽 버튼을 눌러 말하세요. 말을 끝내고 잠깐 조용하면 AI가 알아듣고 자연스럽게 번역해서 사람 목소리로 읽어 줘요. 번역은 앞 대화 흐름도 기억해요.' + (canRecord() || SR ? '' : ' <b class="hot">이 브라우저는 음성 인식이 안 돼서 글로만 쓸 수 있어요 (아이폰은 Safari, 안드로이드는 Chrome 권장).</b>') + '</p>';
  h += '<section class="card talk-wrap"><div class="talk-flip">' + talkSideHtml('ja') + '</div>' + talkSideHtml('ko') + '</section>';
  h += '<section class="card"><div class="card-h"><h2>대화</h2>' + (talkBusy ? '<span class="muted">번역 중…</span>' : '') + '</div><div id="talkLogBox">' + talkLogHtml() + '</div></section>';
  return h;
}
function talkRender() { if (route.v === 'more' && route.arg === 'talk') { const el = $('#v-more'); const y = scrollY; el.innerHTML = talkHtml(); scrollTo(0, y); } }
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('[data-talk]'))) { talkStart(b.dataset.talk); return; }
  if ((b = e.target.closest('[data-talksay]'))) { const x = talkLog.find(y => y.id === b.dataset.talksay); if (x) { unlockAudio(); talkVoice(x); } return; }
  if ((b = e.target.closest('[data-talkretry]'))) { const i = talkLog.findIndex(y => y.id === b.dataset.talkretry); if (i >= 0) { const x = talkLog.splice(i, 1)[0]; talkHandle(x.src, x.from); } return; }
  if (e.target.closest('#talkClear')) { talkLog = []; saveTalk(); talkRender(); }
});
document.addEventListener('submit', e => {
  const f = e.target.closest('[data-talktype]'); if (!f) return;
  e.preventDefault(); const q = f.q.value; f.q.value = ''; talkHandle(q, f.dataset.talktype);
});
