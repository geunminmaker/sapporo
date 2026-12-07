/* 지도: 하루 동선 / 전체, 내 위치 (Leaflet + OpenStreetMap) */
'use strict';
let leafletP = null, mapObj = null, mapLayer = null, meMarker = null, mapMode = 'day';
function loadLeaflet() {
  if (window.L) return Promise.resolve();
  return leafletP || (leafletP = new Promise((res, rej) => {
    const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; document.head.appendChild(c);
    const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'; s.onload = res; s.onerror = () => { leafletP = null; rej(); }; document.head.appendChild(s);
  }));
}
const DAYC = ['#2f6bff', '#d9651f', '#0a8f5b', '#7447c9', '#cf3f86'];
function drawMap() {
  if (!mapObj) return;
  if (mapLayer) mapLayer.remove();
  mapLayer = L.layerGroup().addTo(mapObj);
  const pts = [], days = mapMode === 'all' ? TRIP.days.map((d, i) => [d, i]) : [[TRIP.days[curDay], curDay]];
  days.forEach(([day, di]) => {
    const items = dayItems(day).filter(it => it.lat && it.lon), line = [];
    let n = 0, prev = null;
    items.forEach(it => {
      if (prev && distKm(prev.lat, prev.lon, it.lat, it.lon) < 0.05) return;
      prev = it; n++; line.push([it.lat, it.lon]); pts.push([it.lat, it.lon]);
      const T = typeOf(it.type);
      const m = L.marker([it.lat, it.lon], { icon: L.divIcon({ className: '', html: '<span class="pin" style="--c:' + (mapMode === 'all' ? DAYC[di] : T.c) + '">' + (mapMode === 'all' ? di + 1 : n) + '</span>', iconSize: [30, 30], iconAnchor: [15, 15] }) }).addTo(mapLayer);
      m.bindPopup('<b>' + esc(it.time + ' ' + it.title) + '</b>' + (it.place ? '<br>' + esc(it.place) : '') + '<br><button class="lnk" data-open="' + esc(it.id) + '">자세히 보기 →</button>');
    });
    if (line.length > 1) L.polyline(line, { color: DAYC[di], weight: 3, opacity: .7, dashArray: '6 7' }).addTo(mapLayer);
  });
  { const H = hotel(); if (H && H.lat) { L.marker([H.lat, H.lon], { zIndexOffset: 500, icon: L.divIcon({ className: '', html: '<span class="pin hotelpin">🏨</span>', iconSize: [36, 36], iconAnchor: [18, 18] }) }).addTo(mapLayer).bindPopup('<b>' + esc(H.title) + '</b><br>우리 숙소<br><button class="lnk" data-go="more" data-arg="stay">숙소 정보 →</button>'); } }
  if (geo.pos) { meMarker = L.circleMarker([geo.pos.lat, geo.pos.lon], { radius: 8, color: '#fff', weight: 3, fillColor: '#2f6bff', fillOpacity: 1 }).addTo(mapLayer).bindPopup('내 위치'); }
  if (pts.length) mapObj.fitBounds(pts, { padding: [36, 36], maxZoom: 15 });
}
VIEWS.map = {
  async render() {
    const el = $('#v-map');
    if (!$('#mapBox', el)) el.innerHTML = '<div class="maphead"><div class="seg" id="mapSeg"></div><button class="btn sm" id="mapMe">📍 내 위치</button></div><div id="mapBox" class="mapbox"><p class="hint" style="padding:16px">지도를 불러오는 중…</p></div><p class="hint">번호는 일정 순서예요. 점선은 실제 길이 아니라 순서를 이은 선이에요. 실제 경로는 핀을 눌러 "자세히 보기 → 길찾기"로 보세요.</p>';
    $('#mapSeg').innerHTML = TRIP.days.map((d, i) => '<button data-mapday="' + i + '" class="' + (mapMode === 'day' && i === curDay ? 'on' : '') + '">' + (i + 1) + '일차</button>').join('') + '<button data-mapday="all" class="' + (mapMode === 'all' ? 'on' : '') + '">전체</button>';
    try {
      await loadLeaflet();
      if (!mapObj) {
        $('#mapBox').innerHTML = '';
        mapObj = L.map('mapBox', { zoomControl: true, attributionControl: true }).setView([43.0618, 141.3545], 12);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© OpenStreetMap' }).addTo(mapObj);
      }
      setTimeout(() => { mapObj.invalidateSize(); drawMap(); }, 60);
    } catch (e) { $('#mapBox').innerHTML = '<p class="hint" style="padding:16px">지도를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.</p>'; }
  }
};
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-mapday]');
  if (b) { if (b.dataset.mapday === 'all') mapMode = 'all'; else { mapMode = 'day'; curDay = Number(b.dataset.mapday); } VIEWS.map.render(); return; }
  if (e.target.closest('#mapMe')) { toast('위치를 찾는 중…'); const p = geo.pos || await geoStart(true); if (!p) { toast(geo.err); return; } drawMap(); mapObj && mapObj.setView([p.lat, p.lon], 15); }
});
