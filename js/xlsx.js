/* ---------- 결제내역 엑셀 받기 ----------
   files/payments.xlsx = 원본 결제내역 엑셀에서 예약번호·PIN·여권 이름·캡처를 뺀 공개용 사본(tools/make_public_xlsx.py).
   받을 때 이 기기에서 앱에 기록한 지출을 '앱 지출 기록' 시트로 합쳐서 새 엑셀로 내려줘요. */
const XLSX_SRC = 'files/payments.xlsx';
let exceljsLoading = null;
function loadExcelJs() {
  if (window.ExcelJS) return Promise.resolve();
  return exceljsLoading || (exceljsLoading = new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = 'vendor/exceljs-4.4.0.min.js';
    s.onload = () => ok(); s.onerror = () => { exceljsLoading = null; no(new Error('load')); };
    document.head.appendChild(s);
  }));
}
function saveBlob(name, blob) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
async function buildPaymentsXlsx() {
  await loadExcelJs();
  const buf = await (await fetch(XLSX_SRC, { cache: 'no-cache' })).arrayBuffer();
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf);
  // 앱에서 정한 환율을 결제내역 시트의 환율 칸(N3)에 넣고, 열 때 다시 계산하게 해요
  try { const pw = wb.getWorksheet('결제내역'); if (pw && typeof pw.getCell('N3').value === 'number') pw.getCell('N3').value = Math.round(rate * 1000) / 10; wb.calcProperties = Object.assign(wb.calcProperties || {}, { fullCalcOnLoad: true }); } catch (e) {}
  const old = wb.getWorksheet('앱 지출 기록'); if (old) wb.removeWorksheet(old.id);
  const ws = wb.addWorksheet('앱 지출 기록', { views: [{ state: 'frozen', ySplit: 4 }] });
  const R = KRW_PER_JPY, list = S.exp.slice().sort((a, b) => (a.d + a.id).localeCompare(b.d + b.id));
  const st = settle(), tot = list.reduce((a, e) => a + (e.jpy || 0), 0);
  ws.columns = [{ width: 12 }, { width: 30 }, { width: 13 }, { width: 9 }, { width: 9 }, { width: 8 }, { width: 12 }, { width: 13 }];
  ws.mergeCells('A1:H1'); ws.getCell('A1').value = '앱에서 기록한 현지 지출';
  ws.getCell('A1').font = { bold: true, size: 14 };
  ws.mergeCells('A2:H2');
  ws.getCell('A2').value = '받은 날 ' + new Date().toLocaleString('ko-KR') + ' · 이 휴대폰에 기록된 것만 들어가요 · 원화는 ' + fxTxt() + ' 기준';
  ws.getCell('A2').font = { size: 9, color: { argb: 'FF6B7280' } };
  const head = ['날짜', '어디서', '분류', '낸 사람', '결제', '나누기', '엔화 (¥)', '원화 (약)'];
  const hr = ws.getRow(4); hr.values = head; hr.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  hr.eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF2F5597' } }; c.alignment = { horizontal: 'center' }; });
  let r = 5;
  list.forEach(e => {
    const row = ws.getRow(r++);
    row.values = [e.d, e.t || e.cat, e.cat, e.who || '', e.pay || '', e.split === false ? '각자' : '반반', e.jpy, Math.round(e.jpy * R)];
    row.getCell(7).numFmt = '"¥"#,##0'; row.getCell(8).numFmt = '#,##0"원"';
  });
  if (!list.length) { ws.getRow(r++).values = ['', '아직 기록이 없어요']; }
  r++;
  const sum = (label, jpy, note) => { const row = ws.getRow(r++); row.values = ['', label, '', '', '', '', jpy, Math.round(jpy * R)]; row.font = { bold: true }; row.getCell(7).numFmt = '"¥"#,##0'; row.getCell(8).numFmt = '#,##0"원"'; if (note) row.getCell(3).value = note; };
  sum('합계', tot);
  sum('근민이 낸 돈 (반반 항목)', st.paid.근민);
  sum('호원이 낸 돈 (반반 항목)', st.paid.호원);
  const row = ws.getRow(r++);
  row.values = ['', '정산', Math.abs(st.diff) < 1 ? '정산할 금액 없음' : (st.diff > 0 ? '호원 → 근민' : '근민 → 호원'), '', '', '', Math.round(Math.abs(st.diff)), Math.round(Math.abs(st.diff) * R)];
  row.font = { bold: true, color: { argb: 'FFC00000' } }; row.getCell(7).numFmt = '"¥"#,##0'; row.getCell(8).numFmt = '#,##0"원"';
  try { await evAddSheet(wb); } catch (e) {}
  const out = await wb.xlsx.writeBuffer();
  return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
async function downloadPayments(btn) {
  if (btn) { btn.disabled = true; btn.dataset.t = btn.textContent; btn.textContent = '엑셀 만드는 중…'; }
  const name = 'sapporo-2027-payments-' + new Date().toISOString().slice(0, 10) + '.xlsx';
  try { saveBlob(name, await buildPaymentsXlsx()); toast('엑셀을 저장했어요'); }
  catch (e) {
    try { const b = await (await fetch(XLSX_SRC, { cache: 'no-cache' })).blob(); saveBlob(name, b); toast('앱 기록은 빼고 결제내역만 저장했어요'); }
    catch (e2) { toast('인터넷 연결이 필요해요'); }
  } finally { if (btn) { btn.disabled = false; btn.textContent = btn.dataset.t; } }
}
document.addEventListener('click', e => { const b = e.target.closest('#xlsxDl'); if (b) downloadPayments(b); });
