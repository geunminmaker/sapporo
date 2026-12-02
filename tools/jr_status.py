# JR 홋카이도 공식 운행정보(www3.jrhokkaido.co.jp/webunkou)의 JSON 을 받아 앱용 jr.json 으로 정리해요.
# GitHub Actions(.github/workflows/jr-status.yml)가 10분마다 실행해서 jr-data 브랜치에 올려요.
import json, urllib.request, datetime, sys
BASE = 'https://www3.jrhokkaido.co.jp/webunkou/json/area/'
UA = {'User-Agent': 'Mozilla/5.0 (personal trip app; reads public JR Hokkaido operation info)'}
AREAS = {'spo': '01', 'dohoku': '04'}  # 삿포로 근교, 도호쿠(아사히카와·후라노)

def get(name):
    raw = urllib.request.urlopen(urllib.request.Request(BASE + name, headers=UA), timeout=30).read()
    return json.loads(raw.decode('utf-8-sig'))

def notes(day):
    out = []
    for g in day.get('gaikyo') or []:
        if g.get('title') or any((g.get('eikyo') or {}).values()):
            out.append({'time': g.get('time', ''), 'title': g.get('title', ''), 'text': g.get('honbun', '')})
    for c in day.get('areaComments') or []:
        out.append({'time': '', 'title': '', 'text': c if isinstance(c, str) else json.dumps(c, ensure_ascii=False)})
    return out

out = {'fetchedAt': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'),
       'source': 'https://www3.jrhokkaido.co.jp/webunkou/', 'areas': {}}
ok = 0
for key, code in AREAS.items():
    area = {}
    for lang, suffix in (('ko', '_kr'), ('ja', '')):
        try:
            d = get('area_' + code + suffix + '.json')
        except Exception as e:
            area[lang] = {'error': str(e)}
            continue
        ok += 1
        area[lang] = {'time': d.get('time', ''),
                      **{w: {'date': d[w].get('dateText', ''), 'area': d[w].get('areaStatus', {}).get(key),
                             'lines': d[w].get('senkuStatus', {}), 'notes': notes(d[w])}
                         for w in ('today', 'tomorrow') if w in d}}
    out['areas'][key] = area
if not ok:
    sys.exit('JR 운행정보를 하나도 받지 못했어요')
json.dump(out, open(sys.argv[1] if len(sys.argv) > 1 else 'jr.json', 'w'), ensure_ascii=False, indent=1)
print(json.dumps(out, ensure_ascii=False)[:600])
