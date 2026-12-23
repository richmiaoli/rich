"""從各縣市村子的夥伴資料產生首頁搜尋用的 partners.json。
新增或修改夥伴後，在 repo 根目錄執行：python3 tools/build-partners.py
只收 ok 為 1（同意公開）且有個人名片頁的夥伴。"""
import json, re
VILLAGES = {'ml': 'village/index.html'}   # 縣市代號要和首頁 index.html 的代號一致
out = []
for code, path in VILLAGES.items():
    for line in open(path, encoding='utf8'):
        line = line.strip()
        if not line.startswith('{"'):
            continue
        p = json.loads(line.rstrip(','))
        if p.get('ok') != 1 or not p.get('page'):
            continue
        out.append({'c': code, 'n': p['name'], 'j': p['job'], 'a': p.get('area', ''), 'p': p.get('place', ''),
                    't': p.get('tags', []), 'g': p.get('gift', {}).get('name', ''), 's': p.get('skills', ''),
                    'l': p.get('likes', ''), 'k': p['look']['top'], 'u': re.sub(r'^https://imrich\.tw/', '', p['page'])})
json.dump(out, open('partners.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), '位夥伴')
