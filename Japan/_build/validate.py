"""Merge content_*.json, validate, and write content.json.

Usage: python -I validate.py [build_dir]
"""
import json, sys, math, re
from pathlib import Path

BUILD = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent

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

# Test the same simplified polygons that players see. Allow for simplification
# (0.012 projected degrees) and rounding of coastal coordinates.
def near_ring(x, y, ring, tolerance):
    inside = False
    ax, ay = ring[-2:]
    for bx, by in zip(ring[::2], ring[1::2]):
        dx, dy = bx - ax, by - ay
        if (ay > y) != (by > y) and x < ax + (y - ay) * dx / dy:
            inside = not inside
        length2 = dx * dx + dy * dy
        if length2:
            t = min(1, max(0, ((x - ax) * dx + (y - ay) * dy) / length2))
            if math.hypot(x - ax - t * dx, y - ay - t * dy) <= tolerance:
                return True
        ax, ay = bx, by
    return inside


def near_prefecture(city, pid, view):
    lat, lon = city.get('lat'), city.get('lon')
    if not all(isinstance(n, (int, float)) for n in (lat, lon)):
        return False
    if not (122 < lon < 155 and 23 < lat < 46):
        return False
    scale = view['scale']
    merc = math.degrees(math.asinh(math.tan(math.radians(lat))))
    x = (lon - view['x0']) * scale
    y = (view['y1'] - merc) * scale
    return (0 <= x <= view['w'] and 0 <= y <= view['h']
            and any(near_ring(x, y, ring, .02 * scale)
                    for ring in view['prefs'].get(pid, [])))


def check(condition, message):
    if not condition:
        raise ValueError(message)


def text(value):
    return (isinstance(value, str) and value.strip()
            and not re.search(r'[?？�]|いや|使わない|未定|仮置き|\b(?:todo|tbd|placeholder|null)\b',
                              value, re.IGNORECASE))


def profile(record, path, minimum):
    for key in ('id', 'kanji', 'kana', 'romaji', 'access'):
        check(text(record.get(key)), f'{path}: invalid {key}')
    for key in ('spots', 'foods'):
        values = record.get(key)
        check(isinstance(values, list) and minimum <= len(values) <= minimum + 1
              and all(map(text, values)), f'{path}: invalid {key}')


ISLANDS = {
    ('tokyo', 'ogasawara'): 'ogasawara',
    ('kagoshima', 'amami'): 'okinawa',
    ('kagoshima', 'yakushima'): 'okinawa',
}

ENTRY_DESCRIPTION_KEYS = ('attractions', 'specialties', 'transport')


# The 3D badge labels live alongside the artwork in JP_LANDMARKS.
def landmark_labels():
    html = (Path(__file__).parent.parent / 'index.html').read_text(encoding='utf-8')
    start = re.search(r"\bconst\s+JP_LANDMARKS\s*=\s*", html).end()
    landmarks, _ = json.JSONDecoder().raw_decode(html, start)
    return {pid: (badge["ja"], badge["en"]) for pid, badge in landmarks.items()}


def lookup_terms(record, path, fields):
    terms = record.get('lookupTerms')
    check(isinstance(terms, list) and terms, f'{path}: invalid lookupTerms')
    fields = [*fields, *record['spots'], *record['foods'], record['access']]
    seen = set()
    for term in terms:
        check(text(term) and term == term.strip() and term not in seen
              and any(term in value for value in fields),
              f'{path}: invalid lookupTerms entry {term!r}')
        seen.add(term)


def validate(prefs, views):
    badges = landmark_labels()
    geo_ids = {pid for view in views.values() for pid in view['prefs']}
    check(len(prefs) == len(geo_ids) == 47 and {p['id'] for p in prefs} == geo_ids,
          'Expected exactly the 47 prefecture ids from mapgeo.json')
    locations = set()
    for p in prefs:
        pid = p['id']
        profile(p, pid, 2)
        check(text(p.get('tagline')), f'{pid}: invalid tagline')
        check(p.get('region') in REGIONS, f'{pid}: invalid region')
        descs = p.get('entryDescriptions')
        check(isinstance(descs, dict), f'{pid}: invalid entryDescriptions')
        for key in ENTRY_DESCRIPTION_KEYS:
            check(text(descs.get(key)), f'{pid}: invalid entryDescriptions.{key}')
        fields = [p['tagline'], *badges[pid], *(descs[k] for k in ENTRY_DESCRIPTION_KEYS)]
        for field in ('landscapes', 'naturalResources', 'universities'):
            entry = p.get(field)
            check(isinstance(entry, dict), f'{pid}: invalid {field}')
            check(text(entry.get('description')), f'{pid}: invalid {field}.description')
            items = entry.get('items')
            check(isinstance(items, list) and 2 <= len(items) <= 3 and all(map(text, items)),
                  f'{pid}: invalid {field}.items')
            fields.extend([entry['description'], *items])
        lookup_terms(p, pid, fields)
        cities = p.get('cities', [])
        check(2 <= len(cities) <= 4, f'{pid}: expected 2–4 cities')
        check(sum(c.get('capital') is True for c in cities) == 1, f'{pid}: expected one capital')
        for c in cities:
            key = pid, c['id']
            path = '/'.join(key)
            check(key not in locations, f'{path}: duplicate city')
            locations.add(key)
            profile(c, path, 1)
            lookup_terms(c, path, [c['kanji'], c['kana'], c['romaji']])
            check(isinstance(c.get('capital', False), bool), f'{path}: invalid capital flag')
            c['view'] = 'okinawa' if pid == 'okinawa' else ISLANDS.get(key, 'main')
            check(near_prefecture(c, pid, views[c['view']]), f'{path}: outside mapped prefecture')
    check(ISLANDS.keys() <= locations, f'Missing islands: {ISLANDS.keys() - locations}')
    return len(locations)


if __name__ == '__main__':
    prefs = []
    for source in sorted(BUILD.glob('content_*.json')):
        prefs.extend(json.loads(source.read_text(encoding='utf-8')))
    views = json.loads((BUILD / 'mapgeo.json').read_text(encoding='utf-8'))['views']
    count = validate(prefs, views)
    data = json.dumps({'regions': REGIONS, 'prefectures': prefs},
                      ensure_ascii=False, separators=(',', ':'))
    (BUILD / 'content.json').write_text(data, encoding='utf-8')
    print('Validated', len(prefs), 'prefectures and', count, 'cities')
