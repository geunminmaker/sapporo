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
const phraseList = list => '<ul class="phr">' + list.map(p => '<li><button type="button" data-say="' + esc(p[1]) + '"><b>' + esc(p[0]) + '</b>' + (p[2] ? '<span class="rd">🔊 ' + esc(p[2]) + '</span>' : '') + '<span class="ja">' + esc(p[1]) + '</span></button><button type="button" class="bigb" data-big="' + esc(p[1]) + '" data-ko="' + esc(p[0]) + '" aria-label="크게 보여 주기">크게</button></li>').join('') + '</ul>';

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

/* ---------- 엔화 옆에 원화(앱 환율, 기본 ¥100 = 825원) 작게 붙이기 ----------
   화면에 나온 '¥숫자'(범위 '¥7,500~8,900' 포함)를 찾아 바로 뒤에 (약 ○원)을 작게 넣어요.
   바로 뒤에 이미 원화가 적혀 있으면 건너뛰어요. */
const KRW_PER_JPY = rate;
const YEN_RE = /¥\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\s*[~〜]\s*¥?\s?(\d{1,3}(?:,\d{3})+|\d+))?/g;
const krwOf = s => Math.round(+s.replace(/,/g, '') * KRW_PER_JPY / 10) * 10;
const krwTxt = n => n.toLocaleString('ko-KR') + '원';
const SKIP_TAGS = /^(SCRIPT|STYLE|TEXTAREA|INPUT|SELECT|OPTION|TITLE)$/;
function followingText(node, from) {
  let t = node.nodeValue.slice(from);
  let n = node;
  while (t.length < 24 && n) {
    let nx = n.nextSibling;
    while (!nx && n.parentNode && n.parentNode !== document.body) { n = n.parentNode; nx = n.nextSibling; }
    if (!nx) break;
    t += nx.textContent || ''; n = nx;
  }
  return t.slice(0, 24);
}
function annotateYen(root) {
  root.querySelectorAll && root.querySelectorAll('.krw + .krw').forEach(k => k.remove());
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => (n.nodeValue.indexOf('¥') < 0 || !n.parentNode || SKIP_TAGS.test(n.parentNode.nodeName) || (n.parentNode.closest && n.parentNode.closest('.krw,[contenteditable],.nokrw'))) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  const list = []; while (w.nextNode()) list.push(w.currentNode);
  list.forEach(node => {
    const s = node.nodeValue; let m, last = 0, frag = null; YEN_RE.lastIndex = 0;
    while ((m = YEN_RE.exec(s))) {
      const end = m.index + m[0].length;
      const after = followingText(node, end);
      const nx = node.nextSibling;
      if (end === s.length && nx && nx.nodeType === 1 && nx.classList.contains('krw')) continue;
      if (/^[^¥\d]{0,14}\d[\d,.]*(\s*[~〜]\s*\d[\d,.]*)?\s*(만\s*)?원/.test(after) || /^\s*=/.test(after) && /원/.test(after)) continue;
      const a = krwOf(m[1]), b = m[2] ? krwOf(m[2]) : 0;
      if (!a && !b) continue;
      frag = frag || document.createDocumentFragment();
      frag.appendChild(document.createTextNode(s.slice(last, end)));
      const sm = document.createElement('small'); sm.className = 'krw';
      sm.textContent = '(약 ' + (b ? krwTxt(a).replace(/원$/, '') + '~' + krwTxt(b) : krwTxt(a)) + ')';
      frag.appendChild(sm); last = end;
    }
    if (!frag) return;
    frag.appendChild(document.createTextNode(s.slice(last)));
    node.parentNode.replaceChild(frag, node);
  });
}
let krwQueued = false;
new MutationObserver(() => { if (krwQueued) return; krwQueued = true; requestAnimationFrame(() => { krwQueued = false; annotateYen(document.body); }); }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
document.addEventListener('DOMContentLoaded', () => annotateYen(document.body));
