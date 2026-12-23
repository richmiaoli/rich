"""從各縣市村子的夥伴資料產生首頁搜尋用的 partners.json。
新增或修改夥伴後，在 repo 根目錄執行：python3 tools/build-partners.py
只收 ok 為 1（同意公開）且有個人名片頁的夥伴。"""
import json, os, re
BG = {'rose': 'eebdc0', 'peach': 'f8cbb0', 'sun': 'f6d98f', 'mint': 'bfe0cf', 'sky': 'b9dcec', 'lav': 'd3c8ea', 'sand': 'e6d8bf', 'fog': 'cfd6da'}
rgb = lambda h: [int(h[i:i + 2], 16) for i in (0, 2, 4)]

def extra(p, u):
    """修改頁預先填好用的資料"""
    html = open(u + 'index.html', encoding='utf8').read()
    c = re.findall(r'--rose:#([0-9a-f]{6})', html)[-1]
    d = {'b': min(BG, key=lambda k: sum((x - y) ** 2 for x, y in zip(rgb(BG[k]), rgb(c)))), 'h': '；'.join(p.get('hopes', [])), 'w': p.get('words', ''), 'lk': p['look']}
    for l in p.get('links', []):
        if l['k'] == 'Instagram' and 'ig' not in d: d['ig'] = l['v']
        elif l['k'] == 'Facebook' and l.get('u'): d['fb'] = l['u']
        elif l.get('u'): d['web'] = l['u']
        else: d['w'] = '；'.join(filter(None, [d['w'], l['k'] + ' ' + l['v']]))
    m = re.search(r'<img[^>]*src="([^"]+\.jpg)"', html)
    if m: d['ph'] = u + os.path.basename(m[1])
    return d

VILLAGES = {'ml': 'village/miaoli/index.html'}   # 縣市代號要和首頁 index.html 的代號一致
out, ALL = [], []
for code, path in VILLAGES.items():
    for line in open(path, encoding='utf8'):
        line = line.strip()
        if not line.startswith('{"'):
            continue
        p = json.loads(line.rstrip(','))
        if p.get('ok') != 1 or not p.get('page'):
            continue
        ALL.append(p)
        out.append({'c': code, 'n': p['name'], 'j': p['job'], 'a': p.get('area', ''), 'p': p.get('place', ''),
                    't': p.get('tags', []), 'g': p.get('gift', {}).get('name', ''), 's': p.get('skills', ''),
                    'l': p.get('likes', ''), 'k': p['look']['top'], 'u': re.sub(r'^https://imrich\.tw/', '', p['page'])})
for o in out:
    o.update(extra(next(q for q in ALL if q['page'].endswith('/' + o['u'])), o['u']))
json.dump(out, open('partners.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), '位夥伴')
