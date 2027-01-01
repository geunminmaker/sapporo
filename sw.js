/* 오프라인에서도 일정이 보이도록 앱 파일을 저장. 앱 파일은 네트워크 우선, 사진·지도·글꼴은 캐시 우선. */
const V = 'sapporo-v385';
const SHELL = ['./', 'index.html', 'style.css', 'data.js', 'info.js', 'places.js', 'ja.js', 'cost.js', 'prepaid.js', 'stay.js', 'check.js', 'how.js', 'ai-key.js', 'js/core.js', 'js/live.js', 'js/ui.js', 'js/home.js', 'js/stay.js', 'js/plan.js', 'js/map.js', 'js/more.js', 'js/ai.js', 'js/share.js', 'js/xlsx.js', 'js/evidence.js', 'js/talk.js', 'js/app.js', 'manifest.webmanifest', 'icon.svg', 'files/kappa/1.jpg', 'files/kappa/2.jpg', 'files/kappa/3.jpg', 'files/kappa/4.jpg', 'files/kappa/5.jpg', 'files/kappa/6.jpg', 'files/kappa/7.jpg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('sapporo-') && k !== V && k !== 'sapporo-media').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) {
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) { const cp = r.clone(); caches.open(V).then(c => c.put(e.request, cp)); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
    return;
  }
  if (/upload\.wikimedia\.org|tile\.openstreetmap\.org|cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net/.test(u.host)) {
    e.respondWith(caches.open('sapporo-media').then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { c.put(e.request, r.clone()); return r; }))));
  }
});
