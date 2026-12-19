"""Build simplified, projected prefecture geometry for the map.

Usage: python -I build_geo.py <gadm.json> <out.json>
Output: { views: { main|okinawa|ogasawara: {w,h, prefs: {id: [ring,...]}} }, anchors: {id: [x,y]} }
Rings are flat [x0,y0,x1,y1,...] arrays in viewBox units.
"""
import json, sys, math, unicodedata

SRC, OUT = sys.argv[1], sys.argv[2]

# GADM NAME_1 -> canonical id
IDS = {
    'Aichi': 'aichi', 'Akita': 'akita', 'Aomori': 'aomori', 'Chiba': 'chiba', 'Ehime': 'ehime',
    'Fukui': 'fukui', 'Fukuoka': 'fukuoka', 'Fukushima': 'fukushima', 'Gifu': 'gifu', 'Gunma': 'gunma',
    'Hiroshima': 'hiroshima', 'Hokkaido': 'hokkaido', 'Hyogo': 'hyogo', 'Ibaraki': 'ibaraki',
    'Ishikawa': 'ishikawa', 'Iwate': 'iwate', 'Kagawa': 'kagawa', 'Kagoshima': 'kagoshima',
    'Kanagawa': 'kanagawa', 'Kochi': 'kochi', 'Kumamoto': 'kumamoto', 'Kyoto': 'kyoto', 'Mie': 'mie',
    'Miyagi': 'miyagi', 'Miyazaki': 'miyazaki', 'Nagano': 'nagano', 'Nagasaki': 'nagasaki',
    'Nara': 'nara', 'Niigata': 'niigata', 'Oita': 'oita', 'Okayama': 'okayama', 'Okinawa': 'okinawa',
    'Osaka': 'osaka', 'Saga': 'saga', 'Saitama': 'saitama', 'Shiga': 'shiga', 'Shimane': 'shimane',
    'Shizuoka': 'shizuoka', 'Tochigi': 'tochigi', 'Tokushima': 'tokushima', 'Tokyo': 'tokyo',
    'Tottori': 'tottori', 'Toyama': 'toyama', 'Wakayama': 'wakayama', 'Yamagata': 'yamagata',
    'Yamaguchi': 'yamaguchi', 'Yamanashi': 'yamanashi',
}

def merc(lat):
    lat = max(-85.0, min(85.0, lat))
    return math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)) * 180 / math.pi

def _edges(ring):
    n = len(ring)
    for i in range(n):
        yield ring[i], ring[(i + 1) % n]

def ring_area(ring):
    s = 0.0
    for (x1, y1), (x2, y2) in _edges(ring):
        s += x1 * y2 - x2 * y1
    return s / 2

def centroid(ring):
    a = ring_area(ring)
    if abs(a) < 1e-12:
        return ring[0]
    cx = cy = 0.0
    for (x1, y1), (x2, y2) in _edges(ring):
        f = x1 * y2 - x2 * y1
        cx += (x1 + x2) * f
        cy += (y1 + y2) * f
    return (cx / (6 * a), cy / (6 * a))

def dp(points, tol):
    """Iterative Douglas-Peucker on an open list of (x,y)."""
    if len(points) < 3:
        return points[:]
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    t2 = tol * tol
    while stack:
        a, b = stack.pop()
        ax, ay = points[a]
        bx, by = points[b]
        dx, dy = bx - ax, by - ay
        den = dx * dx + dy * dy
        md = -1.0
        mi = -1
        for i in range(a + 1, b):
            px, py = points[i]
            if den == 0:
                d = (px - ax) ** 2 + (py - ay) ** 2
            else:
                t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / den))
                d = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2
            if d > md:
                md, mi = d, i
        if md > t2 and mi > 0:
            keep[mi] = True
            stack.append((a, mi))
            stack.append((mi, b))
    return [p for p, k in zip(points, keep) if k]

def classify(pref, ring):
    """Return view name for a polygon given its lon/lat centroid."""
    if pref == 'okinawa':
        return 'okinawa'
    if pref == 'kagoshima' and centroid(ring)[1] < 30.5:
        return 'okinawa'          # Amami and Yakushima travel with the Okinawa inset
    if pref == 'tokyo' and centroid(ring)[0] > 140.5:
        return 'ogasawara'
    return 'main'

data = json.load(open(SRC, encoding='utf-8'))
# view -> pref -> list of (ring lonlat, area)
buckets = {}
for f in data['features']:
    name = ''.join(c for c in unicodedata.normalize('NFKD', f['properties']['NAME_1']) if ord(c) < 128)
    name = {'Naoasaki': 'Nagasaki'}.get(name, name)
    pref = IDS[name]
    g = f['geometry']
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    for poly in polys:
        outer = poly[0]
        if outer[0] == outer[-1]:
            outer = outer[:-1]
        outer = [(float(p[0]), float(p[1])) for p in outer]
        if len(outer) < 3:
            continue
        area = abs(ring_area(outer))
        # GADM 4.1 attaches Shodoshima to Okayama despite belonging to Kagawa.
        owner = 'kagawa' if pref == 'okayama' and outer[0] == (134.3383, 34.5629) else pref
        view = classify(owner, outer)
        buckets.setdefault(view, {}).setdefault(owner, []).append((outer, area, poly[1:]))

# Per-view bounds & simplification settings
TOL = {'main': 0.012, 'okinawa': 0.012, 'ogasawara': 0.001}
MIN_AREA = {'main': 0.001, 'okinawa': 0.003, 'ogasawara': 0.0}
VIEW_W = 1000.0

views = {}
anchors = {}
report = {}
for view, prefs in buckets.items():
    xs, ys = [], []
    for rings in prefs.values():
        for ring, area, _ in rings:
            if area < MIN_AREA[view]:
                continue
            for p in ring:
                xs.append(p[0]); ys.append(merc(p[1]))
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    pad = 0.004 * max(x1 - x0, y1 - y0)
    x0 -= pad; x1 += pad; y0 -= pad; y1 += pad
    scale = VIEW_W / (x1 - x0)
    h = round((y1 - y0) * scale, 1)
    out_prefs = {}
    for pref, rings in prefs.items():
        kept = [(r, a, holes) for (r, a, holes) in rings if a >= MIN_AREA[view] or view == 'ogasawara']
        if not kept:
            continue
        # sort by area desc; cap number of polygons per prefecture to keep size sane
        kept.sort(key=lambda t: -t[1])
        cap = {'main': 40, 'okinawa': 30, 'ogasawara': 20}[view]
        kept = kept[:cap]
        paths = []
        best = None
        for ring, area, holes in kept:
            pts = [((lon - x0) * scale, (y1 - merc(lat)) * scale) for lon, lat in ring]
            pts.append(pts[0])
            simp = dp(pts, TOL[view] * scale)
            if len(simp) < 4:
                continue
            flat = []
            for x, y in simp[:-1]:
                flat.append(round(x, 1)); flat.append(round(y, 1))
            paths.append(flat)
            if best is None or area > best[0]:
                best = (area, ring)
        if paths:
            out_prefs[pref] = paths
            if view == 'main':
                cx, cy = centroid(best[1])
                anchors[pref] = [round((cx - x0) * scale, 1), round((y1 - merc(cy)) * scale, 1)]
    views[view] = {'w': VIEW_W, 'h': h, 'prefs': out_prefs, 'x0': x0, 'y1': y1, 'scale': scale}
    report[view] = (round(x0, 3), round(x1, 3), round(y0, 3), round(y1, 3), h)

json.dump({'views': views, 'anchors': anchors}, open(OUT, 'w', encoding='utf-8'), separators=(',', ':'))

# stats
for v, info in views.items():
    npts = sum(len(p) // 2 for prefs in info['prefs'].values() for p in prefs)
    print(v, 'prefs', len(info['prefs']), 'pts', npts, 'h', info['h'], 'bounds', report[v])
