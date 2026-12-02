# JR 홋카이도 운행정보 페이지 구조 확인용 (임시). 페이지와 그 안에서 부르는 js/json 을 raw/ 에 저장.
import re, urllib.request, os, urllib.parse
os.makedirs('raw', exist_ok=True)
UA = {'User-Agent': 'Mozilla/5.0 (sapporo-trip-app status checker)'}
def get(u):
    try:
        return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read()
    except Exception as e:
        return ('ERR ' + str(e)).encode()
seen = set()
pages = ['https://www3.jrhokkaido.co.jp/webunkou/index.html', 'https://www3.jrhokkaido.co.jp/webunkou/area_spo.html',
         'https://www3.jrhokkaido.co.jp/webunkou/area_dohoku.html', 'https://www3.jrhokkaido.co.jp/webunkou/stationlist.html?a=1']
for p in pages:
    b = get(p); seen.add(p)
    open('raw/' + re.sub(r'[^a-zA-Z0-9.]', '_', p[8:]), 'wb').write(b)
    for m in set(re.findall(rb'''(?:src|href)=["']([^"']+\.(?:js|json)[^"']*)["']''', b)):
        u = urllib.parse.urljoin(p, m.decode('utf8', 'ignore'))
        if 'jrhokkaido' in u and u not in seen:
            seen.add(u); open('raw/' + re.sub(r'[^a-zA-Z0-9.]', '_', u[8:])[:150], 'wb').write(get(u))
B='https://www3.jrhokkaido.co.jp/webunkou/json/'
for j in ['area/area_01.json','area/area_04.json','area/area_01_kr.json','area/area_04_kr.json','master/senku_name_master.json','top/top.json','top/top_kr.json','map/eikyo_map_status.json']:
    open('raw/json_'+j.replace('/','_'),'wb').write(get(B+j))
print('\n'.join(sorted(os.listdir('raw'))))
