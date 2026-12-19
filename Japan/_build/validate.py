"""Merge content_*.json, validate, and write content.json.

Usage: python -I validate.py <build_dir> <gadm.json>
"""
import json, sys, os, math, unicodedata

BUILD, GADM = sys.argv[1], sys.argv[2]

REGIONS = {
    'hokkaido': ('北海道', 'Hokkaido', '#5aa9e6'),
    'tohoku': ('東北', 'Tohoku', '#7bc67b'),
    'kanto': ('関東', 'Kanto', '#f6a04d'),
    'chubu': ('中部', 'Chubu', '#9b8ce8'),
    'kinki': ('近畿', 'Kinki', '#f27d9d'),
    'chugoku': ('中国', 'Chugoku', '#4fc3c7'),
    'shikoku': ('四国', 'Shikoku', '#e8c547'),
    'kyushu-okinawa': ('九州・沖縄', 'Kyushu & Okinawa', '#ef7b6b'),
}

ALIAS = {'Naoasaki': 'Nagasaki'}

def norm(s):
    s = ''.join(c for c in unicodedata.normalize('NFKD', s) if ord(c) < 128)
    return ALIAS.get(s, s)

prefs = []
for i in range(1, 10):
    p = os.path.join(BUILD, f'content_{i}.json')
    if os.path.exists(p):
        prefs.extend(json.load(open(p, encoding='utf-8')))

geo = json.load(open(os.path.join(BUILD, 'mapgeo.json'), encoding='utf-8'))
geo_ids = set()
for v in geo['views'].values():
    geo_ids.update(v['prefs'].keys())

# raw lon/lat bounds per prefecture name from GADM
gadm = json.load(open(GADM, encoding='utf-8'))
ID_BY_NAME = {
    'Aichi':'aichi','Akita':'akita','Aomori':'aomori','Chiba':'chiba','Ehime':'ehime','Fukui':'fukui',
    'Fukuoka':'fukuoka','Fukushima':'fukushima','Gifu':'gifu','Gunma':'gunma','Hiroshima':'hiroshima',
    'Hokkaido':'hokkaido','Hyogo':'hyogo','Ibaraki':'ibaraki','Ishikawa':'ishikawa','Iwate':'iwate',
    'Kagawa':'kagawa','Kagoshima':'kagoshima','Kanagawa':'kanagawa','Kochi':'kochi','Kumamoto':'kumamoto',
    'Kyoto':'kyoto','Mie':'mie','Miyagi':'miyagi','Miyazaki':'miyazaki','Nagano':'nagano','Nagasaki':'nagasaki',
    'Nara':'nara','Niigata':'niigata','Oita':'oita','Okayama':'okayama','Okinawa':'okinawa','Osaka':'osaka',
    'Saga':'saga','Saitama':'saitama','Shiga':'shiga','Shimane':'shimane','Shizuoka':'shizuoka',
    'Tochigi':'tochigi','Tokushima':'tokushima','Tokyo':'tokyo','Tottori':'tottori','Toyama':'toyama',
    'Wakayama':'wakayama','Yamagata':'yamagata','Yamaguchi':'yamaguchi','Yamanashi':'yamanashi',
}
BOUNDS = {}
for f in gadm['features']:
    pid = ID_BY_NAME[norm(f['properties']['NAME_1'])]
    polys = f['geometry']['coordinates']
    for poly in polys:
        r = poly[0]
        lons = [p[0] for p in r]; lats = [p[1] for p in r]
        # skip far outlying groups for the "main" bounding box of the prefecture
        if pid == 'tokyo' and max(lons) > 140.5: continue
        if pid == 'kagoshima' and max(lats) < 29.5: continue
        if pid == 'okinawa': continue
        b = BOUNDS.setdefault(pid, [999, -999, 999, -999])
        b[0] = min(b[0], min(lons)); b[1] = max(b[1], max(lons))
        b[2] = min(b[2], min(lats)); b[3] = max(b[3], max(lats))
OGASA = [140.5, 154.5, 24.0, 28.0]   # Ogasawara box
OKI = [122.5, 131.5, 24.0, 30.0]     # Okinawa + Amami box

errors = []
warns = []
seen = set()
def bad(msg):
    errors.append(msg)

for p in prefs:
    pid = p['id']
    if pid in seen: bad(f'duplicate prefecture id {pid}')
    seen.add(pid)
    if pid not in geo_ids and pid != 'tokyo': bad(f'{pid} not in geometry')
    for k in ('kanji', 'kana', 'romaji', 'region', 'tagline', 'spots', 'foods', 'access'):
        if not p.get(k): bad(f'{pid}: missing {k}')
    if p.get('region') not in REGIONS: bad(f'{pid}: bad region {p.get("region")}')
    if not (2 <= len(p.get('spots', [])) <= 3): bad(f'{pid}: spots count {len(p.get("spots", []))}')
    if not (2 <= len(p.get('foods', [])) <= 3): bad(f'{pid}: foods count {len(p.get("foods", []))}')
    cities = p.get('cities', [])
    if not (2 <= len(cities) <= 4): bad(f'{pid}: cities count {len(cities)}')
    caps = [c for c in cities if c.get('capital')]
    if len(caps) != 1: bad(f'{pid}: {len(caps)} capitals')
    cids = set()
    for c in cities:
        cid = c['id']
        if cid in cids: bad(f'{pid}: duplicate city id {cid}')
        cids.add(cid)
        for k in ('kanji', 'kana', 'romaji', 'lat', 'lon', 'spots', 'foods', 'access'):
            if not c.get(k): bad(f'{pid}/{cid}: missing {k}')
        lat, lon = c['lat'], c['lon']
        if not (122 < lon < 155 and 23 < lat < 46): bad(f'{pid}/{cid}: coords out of Japan ({lat},{lon})')
        if pid == 'okinawa':
            box = OKI
        elif pid == 'tokyo' and lon > 140.5:
            box = OGASA
        elif pid == 'kagoshima' and lat < 29.5:
            box = OKI
        else:
            box = BOUNDS.get(pid)
        if box:
            m = 0.35
            if not (box[0]-m <= lon <= box[1]+m and box[2]-m <= lat <= box[3]+m):
                bad(f'{pid}/{cid}: ({lat},{lon}) outside prefecture box {box}')

want = set(ID_BY_NAME.values())
if seen != want:
    bad(f'missing prefectures: {sorted(want - seen)}; extra: {sorted(seen - want)}')

# placeholder scan
def walk(o, path):
    if isinstance(o, str):
        if '?' in o or 'いや' in o or '使わない' in o or o.strip() == '':
            bad(f'placeholder text at {path}: {o!r}')
        if o != o.strip():
            warns.append(f'whitespace at {path}: {o!r}')
    elif isinstance(o, list):
        for i, x in enumerate(o): walk(x, f'{path}[{i}]')
    elif isinstance(o, dict):
        for k, x in o.items(): walk(x, f'{path}.{k}')
walk(prefs, 'content')

# city count stats
total_cities = sum(len(p['cities']) for p in prefs)
print('prefectures:', len(prefs), 'cities:', total_cities)

if errors:
    print('ERRORS:')
    for e in errors: print('  -', e)
    sys.exit(1)
for w in warns: print('warn:', w)
json.dump({'regions': REGIONS, 'prefectures': prefs}, open(os.path.join(BUILD, 'content.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('OK -> content.json')
