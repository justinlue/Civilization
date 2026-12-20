"""Regenerate data/map.json from GADM 4.1 USA ADM1 (only this step needs network)."""
import io
import json
import math
import re
import sys
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

URL = 'https://geodata.ucdavis.edu/gadm/gadm4.1/json/gadm41_USA_1.json.zip'
REGIONS = {
    'West': 'AK AZ CA CO HI ID MT NV NM OR UT WA WY',
    'Midwest': 'IL IN IA KS MI MN MO NE ND OH SD WI',
    'Northeast': 'CT ME MA NH RI VT NJ NY PA',
    'South': 'DE FL GA MD NC SC VA DC WV AL KY MS TN AR LA OK TX',
}
region = {code: key for key, codes in REGIONS.items() for code in codes.split()}

# Adapted from Japan/_build/build_geo.py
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


def simplify(polygons, code):
    for outer, *_ in polygons:
        # Unwrap the Aleutians so the inset never crosses the whole world.
        ring = [(x - 360 if x > 0 else x, y) for x, y in outer]
        if abs(ring_area(ring)) < .001:
            continue
        points = dp([(x, merc(y)) for x, y in ring], .002 if code in ('DC','HI','RI') else .012)
        if len(points) >= 4:
            yield [(x, round(math.degrees(math.atan(math.sinh(math.radians(y)))), 5)) for x,y in points]


source = sys.argv[1] if len(sys.argv)>1 else io.BytesIO(urlopen(URL, timeout=60).read())
with ZipFile(source) as archive:
    features = json.loads(archive.read('gadm41_USA_1.json'))['features']

states = {}
for feature in features:
    props = feature['properties']
    code = props['ISO_1'][3:]
    name = re.sub(r'(?<!^)([A-Z])', r' \1', props['NAME_1'])
    rings = sorted(simplify(feature['geometry']['coordinates'], code),
                   key=lambda r: abs(ring_area(r)), reverse=True)
    states[code] = dict(name='Washington, D.C.' if code == 'DC' else name,
                        region=region[code], rings=rings[:80])
assert states.keys() == region.keys() and len(features) == 51
Path(__file__).with_name('data').joinpath('map.json').write_text(
    json.dumps(states, separators=(',', ':')), encoding='utf8')
