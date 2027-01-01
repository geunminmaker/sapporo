"""결제내역 엑셀(원본)에서 개인정보를 빼고 공개용 사본을 만들어요.

사용: python3 tools/make_public_xlsx.py <원본.xlsx> files/payments.xlsx
- 탑승객·증빙 시트(여권 이름, 캡처)는 통째로 빼요.
- 예약번호·확인번호·PIN·인증번호·항공사 PNR·전자항공권 번호·전화·이메일은 '(비공개)'로 바꿔요.
- 성까지 붙은 이름은 '근민'·'호원'으로 줄여요.
- 끝나면 LibreOffice로 다시 계산해 수식 결과를 저장해요(휴대폰 미리보기에서도 숫자가 보이게).
"""
import re, sys, os, shutil, subprocess, tempfile
import openpyxl

DROP = ['탑승객', '증빙']
HIDE = '(비공개)'
SUBS = [
    (re.compile(r'(PIN|인증번호|확인번호|예약번호)\s*[:：]?\s*[0-9A-Za-z-]{3,}'), r'\1 ' + HIDE),
    (re.compile(r'\b\d{3}-\d{7,}\b'), HIDE),                       # 전자항공권 번호
    (re.compile(r'\b[0-9A-Z]*\d{8,}[0-9A-Z]*\b'), HIDE),           # 긴 예약번호
    (re.compile(r'\b(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{6}\b'), HIDE),  # 항공사 PNR
    (re.compile(r'\b[A-Z]{2}\d{4,}\b'), HIDE),                   # 접수 ID·증권번호
    (re.compile(r'[•·*]{2,}\s*\d{4}(?!\d)'), ''),                     # 카드 끝 4자리
    (re.compile(r'야마우치(\s*켄지)?'), '(호텔 직원)'),
    (re.compile(r'[\w.+-]+@[\w-]+\.[\w.]+'), HIDE),
    (re.compile(r'\b0\d{1,2}-\d{3,4}-\d{4}\b'), HIDE),
    (re.compile(r'\b[A-Za-z]{2,4}\s*/\s*(GEUNMIN|HOWON)\b', re.I), lambda m: '근민' if m.group(1).upper() == 'GEUNMIN' else '호원'),
    (re.compile(r'\b[A-Za-z]{2,4}\s+(GEUNMIN|HOWON)\b', re.I), lambda m: '근민' if m.group(1).upper() == 'GEUNMIN' else '호원'),
    (re.compile(r'\b(GEUNMIN|HOWON)\b', re.I), lambda m: '근민' if m.group(1).upper() == 'GEUNMIN' else '호원'),
    (re.compile(r'(?<![가-힣])[가-힣](?=근민|호원)'), ''),           # 성 빼기
    (re.compile(r'\(\s*(근민|호원)\s*\)'), ''),
]

def clean(s):
    for rx, rep in SUBS:
        s = rx.sub(rep, s)
    s = re.sub(r'山内[ \u3000]*健児', '호텔 담당자', s)  # 호텔 직원 성명은 공개 사본에 안 남김
    s = re.sub(r'[ \t]+([,)])', r'\1', s)
    return re.sub(r'[ \t]{2,}', ' ', s)

def main(src, dst):
    wb = openpyxl.load_workbook(src)
    for n in DROP:
        if n in wb.sheetnames:
            del wb[n]
    for ws in wb.worksheets:
        ws._images = []
        for row in ws.iter_rows():
            for c in row:
                v = c.value
                if isinstance(v, str):
                    if v.startswith('=') and any(n in v for n in DROP):
                        c.value = '-'
                        continue
                    if not v.startswith('='):
                        c.value = clean(v)
                    elif '"' in v:
                        c.value = clean(v)
                if c.hyperlink is not None:
                    t = (c.hyperlink.location or '') + (c.hyperlink.target or '')
                    if any(n in t for n in DROP):
                        c.hyperlink = None
                        if isinstance(c.value, str) and not c.value.startswith('='):
                            c.value = '-'
    wb.properties.creator = '삿포로 여행'
    wb.properties.lastModifiedBy = '삿포로 여행'
    tmp = tempfile.mkdtemp()
    mid = os.path.join(tmp, 'payments.xlsx')
    wb.save(mid)
    out = os.path.join(tmp, 'out')
    subprocess.run(['soffice', '--headless', '--calc', '--convert-to', 'xlsx:Calc MS Excel 2007 XML', '--outdir', out, mid],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=180)
    shutil.copy(os.path.join(out, 'payments.xlsx'), dst)
    shutil.rmtree(tmp, ignore_errors=True)

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
