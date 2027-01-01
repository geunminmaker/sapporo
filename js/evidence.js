/* ---------- 결제 증빙 사진 ----------
   files/ev/*.bin 은 잠긴 사진이에요(tools/seal-evidence.mjs). 초대 링크로 연결된 휴대폰만 OpenAI 키로 풀 수 있어요.
   잠금 키 = SHA-256("sapporo-evidence-v1:" + 키). 공개 주소라 원본 사진은 저장소에 없어요. */
let evIdx = null, evCache = {};
async function evKey() {
  const k = aiKey(); if (!k) return null;
  const raw = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('sapporo-evidence-v1:' + k));
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
}
async function evList() {
  if (evIdx) return evIdx;
  const r = await fetch('files/ev/index.json', { cache: 'no-cache' }); if (!r.ok) throw new Error('none');
  return (evIdx = (await r.json()).items || []);
}
async function evBytes(it, key) {
  if (evCache[it.f]) return evCache[it.f];
  const ct = await (await fetch('files/ev/' + it.f)).arrayBuffer();
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(it.iv) }, key, ct);
  return (evCache[it.f] = new Uint8Array(pt));
}
const evUrl = b => URL.createObjectURL(new Blob([b], { type: 'image/jpeg' }));
function evCardHtml() {
  return '<section class="card" id="evCard"><div class="card-h"><h2>🧾 결제 증빙 사진</h2></div>' +
    (aiKey() ? '<p class="desc">항공권·좌석·숙소·전세탕·셔틀·카레·카파 라이너·JR 패스·보험 약관까지 근민이 보낸 캡처를 모두 모았어요(카드 정보가 보이는 사진은 빼 두었어요). 이 휴대폰처럼 초대 링크로 연결된 휴대폰에서만 열려요.</p><div class="row wide"><button class="btn pri" id="evOpen">증빙 사진 보기</button></div><div id="evBox"></div>'
      : '<p class="desc">예약번호·여권 이름이 들어 있어서 잠가 두었어요. 근민이 보낸 <b>초대 링크</b>로 연 휴대폰에서만 볼 수 있어요.</p>') + '</section>';
}
async function evOpen(btn) {
  const box = $('#evBox'); if (!box) return;
  btn.disabled = true; btn.textContent = '여는 중…';
  try {
    const key = await evKey(), list = await evList(); let g = '', h = '';
    for (const it of list) {
      const url = evUrl(await evBytes(it, key));
      if (it.g !== g) { if (g) h += '</div>'; g = it.g; h += '<h3 class="dh">' + esc(g) + '</h3><div class="evgrid">'; }
      h += '<button class="evth" data-evbig="' + url + '" data-evt="' + esc(it.t) + '"><img src="' + url + '" alt="" loading="lazy"><span>' + esc(it.t) + '</span></button>';
    }
    box.innerHTML = h + (g ? '</div>' : ''); btn.remove();
  } catch (e) { btn.disabled = false; btn.textContent = '증빙 사진 보기'; toast(e.message === 'none' ? '아직 증빙 사진이 올라가지 않았어요. 근민이 열쇠를 보내면 올라가요' : '증빙을 열지 못했어요. 초대 링크로 다시 연결해 주세요'); }
}
document.addEventListener('click', e => {
  let b;
  if ((b = e.target.closest('#evOpen'))) return evOpen(b);
  if ((b = e.target.closest('[data-evbig]'))) openSheet('<h2>' + esc(b.dataset.evt) + '</h2><img class="evbig" src="' + b.dataset.evbig + '" alt="">' + (b.dataset.evback ? '<div class="row wide"><button class="btn" data-open="' + esc(b.dataset.evback) + '">← 일정으로 돌아가기</button></div>' : ''));
});
/* 엑셀 받기에 '증빙' 시트로 붙이기 (풀 수 있을 때만) */
async function evAddSheet(wb) {
  const key = await evKey(); if (!key) return 0;
  let list; try { list = await evList(); } catch (e) { return 0; }
  const ws = wb.addWorksheet('증빙 사진');
  ws.getColumn(1).width = 60; ws.getCell('A1').value = '결제 증빙 사진 (앱에서 받은 사본)'; ws.getCell('A1').font = { bold: true, size: 14 };
  let row = 3;
  for (const it of list) {
    const bytes = await evBytes(it, key);
    const dim = await new Promise(r => { const im = new Image(); im.onload = () => r([im.naturalWidth, im.naturalHeight]); im.onerror = () => r([1080, 1920]); im.src = evUrl(bytes); });
    const w = 360, hgt = Math.round(dim[1] * w / dim[0]);
    ws.getCell('A' + row).value = it.g + ' · ' + it.t; ws.getCell('A' + row).font = { bold: true };
    const id = wb.addImage({ buffer: bytes, extension: 'jpeg' });
    ws.addImage(id, { tl: { col: 0, row: row }, ext: { width: w, height: hgt } });
    row += Math.ceil(hgt / 20) + 3;
  }
  return list.length;
}
