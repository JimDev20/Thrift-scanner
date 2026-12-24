"""Builds src/data/directory.json, the wider brand list, from Wikidata records (CC0).

Usage: python scripts/directory.py <folder with ids.json, ents.json, names.json>
Row: [name, country, founding year or 0, Wikidata id, 1 when it mainly makes shoes, other names]
"""
import json, re, sys, unicodedata
from pathlib import Path

src, root = Path(sys.argv[1]), Path(__file__).resolve().parent.parent
ids, ents, names = (json.loads((src / f).read_text('utf8')) for f in ('ids.json', 'ents.json', 'names.json'))
norm = lambda s: re.sub(r'[^A-Z0-9]+', ' ', re.sub(r"[’'`.]", '', ''.join(c for c in unicodedata.normalize('NFD', s) if not unicodedata.combining(c)).upper())).strip()

NOT_TYPE = re.compile(r'\b(human|magazine|museum|fashion week|school|university|film|television|trade union|labor union|event|occupation|software|video game|association|website|building|modeling agency|model agency|fair|newspaper|mine|street|exhibition|award|factory building|shopping mall|shopping cent|building complex|profession|book|garment|clothing style|textile|fictional|supermarket|human settlement|ministry|art|cooperative bank|railway|ship|foundation|family|scandal|disaster|collection)\b', re.I)
IS_CLOTHES = re.compile(r'cloth|fashion|shoe|footwear|apparel|jeans|denim|sportswear|sports? (brand|equipment)|lingerie|underwear|hosiery|sneaker|boot|garment|knitwear|streetwear|outerwear|outdoor|leather|handbag|luggage|\bbags?\b|\bhats?\b|glove|swimwear|couture|tailor|wear\b|shirt|luxury|sock|textile|uniform', re.I)
NOT_DESC = re.compile(r'model agency|modeling agency|magazine|fashion week|museum|trade union|perfume|cosmetic|watchmak|watch (brand|manufacturer)|eyewear|furniture|mattress|retail chain of supermarkets|magazine|laundry|machinery|fashion designer$|jewell?er', re.I)
IS_BRAND = re.compile(r'brand|business|company|enterprise|label|house|manufactur|retail|chain|trademark|corporation|store|firm|organi[sz]ation|cooperative|subsidiary|division|line|conglomerate|startup', re.I)
NOT_BRAND = re.compile(r'polish|recycl|toy |toys|cosmetic|skin ?care|investment|private equity|technique|occupation|dry clean|carpet|bedding|home textile', re.I)
LEGAL = re.compile(r',?\s+(Inc\.?|Incorporated|Ltd\.?|Limited|LLC|L\.L\.C\.|GmbH|AG|S\.?A\.?|S\.?p\.?A\.?|S\.?r\.?l\.?|B\.?V\.?|Co\.,? Ltd\.?|Corp\.?|Corporation|Holdings|Enterprises|PLC|plc|AB|A/S|Oy)$')
# Records checked by hand that name another company or an earlier parent firm.
WRONG_YEAR = {'GU', 'Bench', 'Wrangler', 'Dr. Martens'}
COUNTRY = {'United States': 'USA', 'United States of America': 'USA', 'United Kingdom': 'UK', "People's Republic of China": 'China', 'Kingdom of the Netherlands': 'Netherlands', 'Czech Republic': 'Czechia'}

code = (root / 'src/data/brands.ts').read_text('utf8')
known, land_of = {}, {}
for m in re.finditer(r"  b\((?:'((?:[^'\\]|\\.)*)'|\"(.*?)\"), '(.*?)', '.*?', '.*?', '(.*?)',", code):
    main = (m[1] or m[2]).replace("\\'", "'")
    land_of[main] = m[3]
    for n in [main, *m[4].split(',')]:
        if norm(n): known.setdefault(norm(n), main)

years, rows, seen, dropped = {}, [], {}, 0
for q, e in sorted(ents.items(), key=lambda kv: -kv[1]['n']):
    name, desc = (e['name'] or '').strip(), e['desc']
    for _ in range(3): name = LEGAL.sub('', name).strip()
    types = [names.get(t, '') for t in e['t']]
    strong = {'cloth', 'shoe', 'sport', 'label', 'house', 'w_cloth', 'w_shoe'} & set(ids.get(q, []))
    text = ' '.join([desc, *types])
    if (not name or len(name) > 40 or not re.search(r'[A-Za-z]', norm(name)) or len(norm(name)) < 2 or any(NOT_TYPE.search(t) for t in types)
            or not any(IS_BRAND.search(t) for t in types) or NOT_BRAND.search(name + ' ' + desc) or (name.islower() and not e['wiki']) or NOT_DESC.search(desc) or 'Q5' in e['t'] or not (IS_CLOTHES.search(text) or strong)):
        dropped += 1; continue
    # Keep the founding year only when the record gives one clear year.
    y = {int(t[1:5]) for t, p in e['inc'] if p >= 9 and t[0] == '+'}
    year = y.pop() if len(y) == 1 else 0
    if not 1500 < year < 2027: year = 0
    key = norm(name); hit = known.get(key)
    if hit:
        land = COUNTRY.get(names.get(e['co'][0], ''), names.get(e['co'][0], '')) if e['co'] else ''
        if hit not in years and year and hit not in WRONG_YEAR and land == land_of[hit]: years[hit] = [year, q]
        elif hit not in years and year: print('skipped year', hit, year, land or '?', 'vs', land_of[hit])
        continue
    if key in seen or (key.endswith(' BRAND') and key[:-6] in known): continue
    seen[key] = 1
    land = names.get(e['co'][0], '') if e['co'] else ''
    alias = [a for a in e['al'] if 3 < len(norm(a)) < 30 and norm(a) != key and norm(a) not in known][:3]
    shoe = 1 if re.search(r'shoe|footwear|sneaker|boot', desc, re.I) and not re.search(r'cloth|apparel|fashion', desc, re.I) else 0
    rows.append([name, COUNTRY.get(land, land), year, q, shoe, *([alias] if alias else [])])
rows.sort(key=lambda r: norm(r[0]))
out = root / 'src/data/directory.json'
out.write_text('{"years":' + json.dumps(years, ensure_ascii=False, separators=(',', ':')) + ',\n"brands":[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in rows) + '\n]}\n', 'utf8')
print(len(rows), 'more brands,', sum(1 for r in rows if r[2]), 'with a year,', len(years), 'years for curated brands,', dropped, 'dropped,', out.stat().st_size // 1024, 'KB')
