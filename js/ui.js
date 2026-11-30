/* 화면 공통: 탭 이동, 아래에서 올라오는 창, 알림, 일본어 읽어 주기 */
'use strict';
const ICON = {
  home: '<path d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  plan: '<rect x="4" y="5" width="16" height="16" rx="2.5"/><path d="M4 10h16M8.5 3v4M15.5 3v4"/>',
  map: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  ai: '<path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.500l5.1-1.9z"/><path d="M18.5 15.5l.8 2.200 2.200.8-2.200.8-.8 2.200-.8-2.200-2.200-.8 2.200-.8z"/>',
  more: '<circle cx="5.500" cy="12" r="1.600"/><circle cx="12" cy="12" r="1.600"/><circle cx="18.500" cy="12" r="1.600"/>'
};
const svg = (k, cls) => '<svg class="' + (cls || 'ic') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[k] + '</svg>';

/* ---------- 알림 ---------- */
let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.hidden = true, 200); }, 2600);
}

/* ---------- 아래에서 올라오는 창 ---------- */
let sheetOnClose = null;
function openSheet(html, onClose) {
  const sb = $('#sheetBody'); delete sb.dataset.id; delete sb.dataset.pid; sb.innerHTML = html;
  $('#scrim').hidden = false; $('#sheet').hidden = false;
  requestAnimationFrame(() => { $('#scrim').classList.add('on'); $('#sheet').classList.add('on'); });
  $('#sheet').scrollTop = 0; document.body.classList.add('lock');
  sheetOnClose = onClose || null;
  hydratePhotos($('#sheetBody'));
  return $('#sheetBody');
}
function closeSheet() {
  if ($('#sheet').hidden) return;
  $('#scrim').classList.remove('on'); $('#sheet').classList.remove('on');
  document.body.classList.remove('lock');
  setTimeout(() => { $('#scrim').hidden = true; $('#sheet').hidden = true; $('#sheetBody').innerHTML = ''; }, 220);
  if (speechSynthesis) try { speechSynthesis.cancel(); } catch (e) {}
  const f = sheetOnClose; sheetOnClose = null; if (f) f();
}

/* ---------- 일본어 읽어 주기 (휴대폰 내장 음성) ---------- */
let lastSay = { t: '', at: 0 };
function sayJa(text) {
  if (!('speechSynthesis' in window)) { toast('이 브라우저는 음성 읽기를 지원하지 않아요'); return; }
  const slow = lastSay.t === text && Date.now() - lastSay.at < 6000;
  lastSay = { t: text, at: Date.now() };
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = 'ja-JP'; u.rate = slow ? 0.6 : 0.9;
  const v = speechSynthesis.getVoices().find(x => /^ja/i.test(x.lang)); if (v) u.voice = v;
  speechSynthesis.speak(u);
  if (slow) toast('천천히 읽어요');
}
/* 일본어를 화면 가득 크게 (택시 기사님·점원에게 보여 주기) */
function showBig(ja, ko) {
  openSheet('<div class="big"><p class="big-ko">' + esc(ko || '이걸 보여 주세요') + '</p><p class="big-ja">' + esc(ja) + '</p><div class="row"><button class="btn pri" data-say="' + esc(ja) + '">🔊 읽어 주기</button><button class="btn" data-close>닫기</button></div><p class="hint">같은 버튼을 한 번 더 누르면 천천히 읽어요.</p></div>');
}
const phraseList = list => '<ul class="phr">' + list.map(p => '<li><button type="button" data-say="' + esc(p[1]) + '"><b>' + esc(p[0]) + '</b><span class="rd">🔊 ' + esc(p[2]) + '</span><span class="ja">' + esc(p[1]) + '</span></button><button type="button" class="bigb" data-big="' + esc(p[1]) + '" data-ko="' + esc(p[0]) + '" aria-label="크게 보여 주기">크게</button></li>').join('') + '</ul>';

/* ---------- 공유 ---------- */
async function shareText(text, title) {
  try { if (navigator.share) { await navigator.share({ title: title || '삿포로 여행', text }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast('복사했어요. 카카오톡에 붙여 넣으세요'); } catch (e) { openSheet('<h2>복사해서 보내세요</h2><textarea class="ta" rows="10" readonly>' + esc(text) + '</textarea>'); }
}
function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/plain' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

/* ---------- 탭 이동: #home · #plan/2 · #map · #ai · #more/wallet ---------- */
const VIEWS = {};
let route = { v: 'home', arg: '' };
function go(v, arg, replace) {
  const h = '#' + v + (arg != null && arg !== '' ? '/' + arg : '');
  if (location.hash === h) return renderRoute();
  if (replace) history.replaceState(null, '', h), renderRoute(); else location.hash = h;
}
function renderRoute() {
  const m = /^#([a-z]+)(?:\/(.*))?$/.exec(location.hash) || [];
  const v = VIEWS[m[1]] ? m[1] : 'home';
  const changed = route.v !== v || route.arg !== (m[2] || '');
  route = { v, arg: decodeURIComponent(m[2] || '') };
  if (changed) closeSheet();
  $$('.view').forEach(el => el.hidden = el.id !== 'v-' + v);
  $$('.tabs button').forEach(b => { const on = b.dataset.go === v; b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  document.body.dataset.view = v;
  VIEWS[v].render(route.arg);
  if (changed && v !== 'ai') window.scrollTo(0, 0);
}
const rerender = () => { if (VIEWS[route.v]) VIEWS[route.v].render(route.arg, true); };

/* ---------- 글씨 크기·테마 ---------- */
function applyUi() {
  const r = document.documentElement;
  r.dataset.font = S.ui.font || 'm';
  if (S.ui.theme && S.ui.theme !== 'auto') r.dataset.theme = S.ui.theme; else delete r.dataset.theme;
}

/* ---------- 어디서나 쓰는 버튼 ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-say],[data-big],[data-close],[data-go],[data-open],[data-place],[data-ask]');
  if (!t) return;
  if (t.dataset.say != null && !t.dataset.big) { sayJa(t.dataset.say); return; }
  if (t.dataset.big) { showBig(t.dataset.big, t.dataset.ko); return; }
  if (t.dataset.close != null) { closeSheet(); return; }
  if (t.dataset.open) { openItem(t.dataset.open); return; }
  if (t.dataset.place) { openPlace(t.dataset.place); return; }
  if (t.dataset.ask != null) { closeSheet(); askAI(t.dataset.ask); return; }
  if (t.dataset.go) { e.preventDefault(); closeSheet(); go(t.dataset.go, t.dataset.arg); }
});
