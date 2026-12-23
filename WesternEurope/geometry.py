"""Regenerate WesternEurope/data/map.json from GADM 4.1 archives.

Usage:
    python geometry.py [path/to/local/gadm_dir]

When a local directory containing gadm41_*.json.zip archives is supplied, runs
entirely offline. Otherwise downloads the eight GADM 4.1 archives directly.
"""
import io
import json
import math
import sys
from collections import Counter, defaultdict
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

BASE_URL = 'https://geodata.ucdavis.edu/gadm/gadm4.1/json/gadm41_{name}.json.zip'
ARCHIVES = ('FRA_1', 'NLD_1', 'BEL_2', 'LUX_1', 'GBR_1', 'GBR_2', 'IRL_1', 'MCO_0')

# Metadata: id -> (name, country, short_label, min_zoom, city, city_kind)
# min_zoom is a multiplier over the initial fit-to-screen scale (1.0 = visible at launch).
METADATA = {
    # France (13)
    'FR-ARA': ('Auvergne-Rhône-Alpes', 'France', 'Auvergne', 1.0, 'Lyon', 'capital'),
    'FR-BFC': ('Bourgogne-Franche-Comté', 'France', 'Bourgogne', 1.0, 'Dijon', 'capital'),
    'FR-BRE': ('Brittany', 'France', 'Brittany', 1.0, 'Rennes', 'capital'),
    'FR-CVL': ('Centre-Val de Loire', 'France', 'Centre', 1.0, 'Orléans', 'capital'),
    'FR-COR': ('Corsica', 'France', 'Corsica', 1.0, 'Ajaccio', 'capital'),
    'FR-GES': ('Grand Est', 'France', 'Grand Est', 1.0, 'Strasbourg', 'capital'),
    'FR-HDF': ('Hauts-de-France', 'France', 'Hauts-de-Fr.', 1.0, 'Lille', 'capital'),
    'FR-IDF': ('Île-de-France', 'France', 'Île-de-Fr.', 1.7, 'Paris', 'capital'),
    'FR-NOR': ('Normandy', 'France', 'Normandy', 1.0, 'Rouen', 'capital'),
    'FR-NAQ': ('Nouvelle-Aquitaine', 'France', 'N.-Aquitaine', 1.0, 'Bordeaux', 'capital'),
    'FR-OCC': ('Occitanie', 'France', 'Occitanie', 1.0, 'Toulouse', 'capital'),
    'FR-PDL': ('Pays de la Loire', 'France', 'Pays Loire', 1.0, 'Nantes', 'capital'),
    'FR-PAC': ("Provence-Alpes-Côte d'Azur", 'France', 'Provence', 1.0, 'Marseille', 'capital'),
    # Netherlands (12)
    'NL-DR': ('Drenthe', 'Netherlands', 'Drenthe', 2.8, 'Assen', 'capital'),
    'NL-FL': ('Flevoland', 'Netherlands', 'Flevoland', 3.4, 'Lelystad', 'capital'),
    'NL-FR': ('Friesland', 'Netherlands', 'Friesland', 1.8, 'Leeuwarden', 'capital'),
    'NL-GE': ('Gelderland', 'Netherlands', 'Gelderland', 2.2, 'Arnhem', 'capital'),
    'NL-GR': ('Groningen', 'Netherlands', 'Groningen', 2.8, 'Groningen', 'capital'),
    'NL-LI': ('Limburg (Netherlands)', 'Netherlands', 'Limburg', 3.2, 'Maastricht', 'capital'),
    'NL-NB': ('North Brabant', 'Netherlands', 'N. Brabant', 2.2, "'s-Hertogenbosch", 'capital'),
    'NL-NH': ('North Holland', 'Netherlands', 'N. Holland', 2.4, 'Haarlem', 'capital'),
    'NL-OV': ('Overijssel', 'Netherlands', 'Overijssel', 2.8, 'Zwolle', 'capital'),
    'NL-ZH': ('South Holland', 'Netherlands', 'S. Holland', 2.8, 'The Hague', 'capital'),
    'NL-UT': ('Utrecht', 'Netherlands', 'Utrecht', 3.8, 'Utrecht', 'capital'),
    'NL-ZE': ('Zeeland', 'Netherlands', 'Zeeland', 2.6, 'Middelburg', 'capital'),
    # Belgium (11)
    'BE-VAN': ('Antwerp', 'Belgium', 'Antwerp', 2.8, 'Antwerp', 'capital'),
    'BE-BRU': ('Brussels', 'Belgium', 'Brussels', 1.0, 'Brussels', 'capital'),
    'BE-VOV': ('East Flanders', 'Belgium', 'E. Flanders', 3.2, 'Ghent', 'capital'),
    'BE-VBR': ('Flemish Brabant', 'Belgium', 'Fl. Brabant', 3.8, 'Leuven', 'capital'),
    'BE-WHT': ('Hainaut', 'Belgium', 'Hainaut', 2.4, 'Mons', 'capital'),
    'BE-WLG': ('Liège', 'Belgium', 'Liège', 2.6, 'Liège', 'capital'),
    'BE-VLI': ('Limburg (Belgium)', 'Belgium', 'Limburg', 3.4, 'Hasselt', 'capital'),
    'BE-WLX': ('Luxembourg (Belgium)', 'Belgium', 'Lux. (BE)', 2.4, 'Arlon', 'capital'),
    'BE-WNA': ('Namur', 'Belgium', 'Namur', 3.0, 'Namur', 'capital'),
    'BE-WBR': ('Walloon Brabant', 'Belgium', 'W. Brabant', 4.2, 'Wavre', 'capital'),
    'BE-VWV': ('West Flanders', 'Belgium', 'W. Flanders', 2.6, 'Bruges', 'capital'),
    # Luxembourg (1)
    'LU': ('Luxembourg', 'Luxembourg', 'Luxembourg', 1.8, 'Luxembourg', 'capital'),
    # United Kingdom (12)
    'GB-EMD': ('East Midlands', 'United Kingdom', 'E. Midlands', 1.9, 'Nottingham', 'main'),
    'GB-EE': ('East of England', 'United Kingdom', 'East Eng.', 1.4, 'Norwich', 'main'),
    'GB-LND': ('London', 'United Kingdom', 'London', 2.6, 'London', 'capital'),
    'GB-NEE': ('North East England', 'United Kingdom', 'North East', 1.6, 'Newcastle upon Tyne', 'main'),
    'GB-NWE': ('North West England', 'United Kingdom', 'North West', 1.9, 'Manchester', 'main'),
    'GB-SEE': ('South East England', 'United Kingdom', 'South East', 1.6, 'Brighton', 'main'),
    'GB-SWE': ('South West England', 'United Kingdom', 'South West', 1.2, 'Bristol', 'main'),
    'GB-WMD': ('West Midlands', 'United Kingdom', 'W. Midlands', 2.2, 'Birmingham', 'main'),
    'GB-YTH': ('Yorkshire and the Humber', 'United Kingdom', 'Yorkshire', 1.6, 'Leeds', 'main'),
    'GB-SCT': ('Scotland', 'United Kingdom', 'Scotland', 1.0, 'Edinburgh', 'capital'),
    'GB-WLS': ('Wales', 'United Kingdom', 'Wales', 1.0, 'Cardiff', 'capital'),
    'GB-NIR': ('Northern Ireland', 'United Kingdom', 'N. Ireland', 1.3, 'Belfast', 'capital'),
    # Ireland (4)
    'IE-C': ('Connacht', 'Ireland', 'Connacht', 1.3, 'Galway', 'main'),
    'IE-L': ('Leinster', 'Ireland', 'Leinster', 1.3, 'Dublin', 'main'),
    'IE-M': ('Munster', 'Ireland', 'Munster', 1.0, 'Cork', 'main'),
    'IE-U': ('Ulster', 'Ireland', 'Ulster', 1.9, 'Letterkenny', 'main'),
    # Monaco (1)
    'MC': ('Monaco', 'Monaco', 'Monaco', 1.0, 'Monaco', 'capital'),
}

FRA_GID_MAP = {
    'FRA.1_1': 'FR-ARA',
    'FRA.2_1': 'FR-BFC',
    'FRA.3_1': 'FR-BRE',
    'FRA.4_1': 'FR-CVL',
    'FRA.5_1': 'FR-COR',
    'FRA.6_1': 'FR-GES',
    'FRA.7_1': 'FR-HDF',
    'FRA.8_1': 'FR-IDF',
    'FRA.9_1': 'FR-NOR',
    'FRA.10_1': 'FR-NAQ',
    'FRA.11_1': 'FR-OCC',
    'FRA.12_1': 'FR-PDL',
    'FRA.13_1': 'FR-PAC',
}

# Drop NLD.6_1 (IJsselmeer) and NLD.13_1 (Zeeuwse meren); match NLD.14_1 by code (NAME_1 is NA).
NLD_GID_MAP = {
    'NLD.1_1': 'NL-DR',
    'NLD.2_1': 'NL-FL',
    'NLD.3_1': 'NL-FR',
    'NLD.4_1': 'NL-GE',
    'NLD.5_1': 'NL-GR',
    'NLD.7_1': 'NL-LI',
    'NLD.8_1': 'NL-NB',
    'NLD.9_1': 'NL-NH',
    'NLD.10_1': 'NL-OV',
    'NLD.11_1': 'NL-UT',
    'NLD.12_1': 'NL-ZE',
    'NLD.14_1': 'NL-ZH',
}
NLD_WATER_GIDS = {'NLD.6_1', 'NLD.13_1'}

BEL_GID_MAP = {
    'BEL.1.1_1': 'BE-BRU',
    'BEL.2.1_1': 'BE-VAN',
    'BEL.2.2_1': 'BE-VLI',
    'BEL.2.3_1': 'BE-VOV',
    'BEL.2.4_1': 'BE-VBR',
    'BEL.2.5_1': 'BE-VWV',
    'BEL.3.1_1': 'BE-WBR',
    'BEL.3.2_1': 'BE-WHT',
    'BEL.3.3_1': 'BE-WLG',
    'BEL.3.4_1': 'BE-WLX',
    'BEL.3.5_1': 'BE-WNA',
}

# Ireland 26 counties -> 4 traditional provinces (Ulster covers Cavan, Donegal, Monaghan).
# Note IRL.4_1 is Cork (NAME_1 == 'NA' in GADM 4.1).
IRL_PROVINCE_GIDS = {
    'IE-C': ('IRL.7_1', 'IRL.12_1', 'IRL.16_1', 'IRL.20_1', 'IRL.21_1'),
    'IE-L': (
        'IRL.1_1', 'IRL.6_1', 'IRL.9_1', 'IRL.10_1', 'IRL.11_1', 'IRL.14_1',
        'IRL.15_1', 'IRL.17_1', 'IRL.19_1', 'IRL.24_1', 'IRL.25_1', 'IRL.26_1',
    ),
    'IE-M': ('IRL.3_1', 'IRL.4_1', 'IRL.8_1', 'IRL.13_1', 'IRL.22_1', 'IRL.23_1'),
    'IE-U': ('IRL.2_1', 'IRL.5_1', 'IRL.18_1'),
}

# England's 118 GADM 4.1 ADM2 districts (GBR.1.1_1 .. GBR.1.118_1, including
# GBR.1.6_1 Blackpool whose GID_1 == 'NA' and GBR.1.48_1 Lancashire whose HASC_2 == 'NA')
# grouped into the 9 official English regions.
ENGLAND_REGION_GIDS = {
    'GB-NEE': (
        'GBR.1.23_1', 'GBR.1.30_1', 'GBR.1.34_1', 'GBR.1.39_1', 'GBR.1.56_1',
        'GBR.1.58_1', 'GBR.1.62_1', 'GBR.1.65_1', 'GBR.1.75_1', 'GBR.1.89_1',
        'GBR.1.94_1', 'GBR.1.97_1',
    ),
    'GB-NWE': (
        'GBR.1.5_1', 'GBR.1.6_1', 'GBR.1.7_1', 'GBR.1.14_1', 'GBR.1.18_1',
        'GBR.1.19_1', 'GBR.1.22_1', 'GBR.1.37_1', 'GBR.1.47_1', 'GBR.1.48_1',
        'GBR.1.54_1', 'GBR.1.68_1', 'GBR.1.76_1', 'GBR.1.79_1', 'GBR.1.80_1',
        'GBR.1.82_1', 'GBR.1.93_1', 'GBR.1.100_1', 'GBR.1.104_1', 'GBR.1.107_1',
        'GBR.1.111_1', 'GBR.1.114_1',
    ),
    'GB-YTH': (
        'GBR.1.1_1', 'GBR.1.10_1', 'GBR.1.15_1', 'GBR.1.27_1', 'GBR.1.31_1',
        'GBR.1.45_1', 'GBR.1.46_1', 'GBR.1.49_1', 'GBR.1.60_1', 'GBR.1.63_1',
        'GBR.1.77_1', 'GBR.1.83_1', 'GBR.1.105_1', 'GBR.1.118_1',
    ),
    'GB-EMD': (
        'GBR.1.24_1', 'GBR.1.25_1', 'GBR.1.50_1', 'GBR.1.51_1', 'GBR.1.52_1',
        'GBR.1.64_1', 'GBR.1.66_1', 'GBR.1.67_1', 'GBR.1.78_1',
    ),
    'GB-WMD': (
        'GBR.1.4_1', 'GBR.1.21_1', 'GBR.1.29_1', 'GBR.1.40_1', 'GBR.1.81_1',
        'GBR.1.84_1', 'GBR.1.86_1', 'GBR.1.92_1', 'GBR.1.95_1', 'GBR.1.101_1',
        'GBR.1.106_1', 'GBR.1.108_1', 'GBR.1.116_1', 'GBR.1.117_1',
    ),
    'GB-EE': (
        'GBR.1.3_1', 'GBR.1.16_1', 'GBR.1.17_1', 'GBR.1.33_1', 'GBR.1.41_1',
        'GBR.1.53_1', 'GBR.1.59_1', 'GBR.1.70_1', 'GBR.1.91_1', 'GBR.1.96_1',
        'GBR.1.102_1',
    ),
    'GB-LND': ('GBR.1.36_1',),
    'GB-SEE': (
        'GBR.1.9_1', 'GBR.1.11_1', 'GBR.1.13_1', 'GBR.1.32_1', 'GBR.1.38_1',
        'GBR.1.42_1', 'GBR.1.44_1', 'GBR.1.55_1', 'GBR.1.57_1', 'GBR.1.69_1',
        'GBR.1.73_1', 'GBR.1.74_1', 'GBR.1.85_1', 'GBR.1.90_1', 'GBR.1.98_1',
        'GBR.1.109_1', 'GBR.1.110_1', 'GBR.1.113_1', 'GBR.1.115_1',
    ),
    'GB-SWE': (
        'GBR.1.2_1', 'GBR.1.8_1', 'GBR.1.12_1', 'GBR.1.20_1', 'GBR.1.26_1',
        'GBR.1.28_1', 'GBR.1.35_1', 'GBR.1.43_1', 'GBR.1.61_1', 'GBR.1.71_1',
        'GBR.1.72_1', 'GBR.1.87_1', 'GBR.1.88_1', 'GBR.1.99_1', 'GBR.1.103_1',
        'GBR.1.112_1',
    ),
}

# Finer simplification tolerances (in Mercator degrees) for small Destinations.
TOLERANCE = {
    'MC': 0.0003,
    'BE-BRU': 0.0018,
    'LU': 0.0022,
    'GB-LND': 0.0022,
}
DEFAULT_TOL = 0.0055


def load_archive(name, gadm_dir):
    if gadm_dir is not None:
        source = gadm_dir / f'gadm41_{name}.json.zip'
    else:
        url = BASE_URL.format(name=name)
        source = io.BytesIO(urlopen(url, timeout=60).read())
    with ZipFile(source) as archive:
        return json.loads(archive.read(archive.namelist()[0]))['features']


def feature_polygons(feature):
    geom = feature['geometry']
    if geom['type'] == 'MultiPolygon':
        return geom['coordinates']
    if geom['type'] == 'Polygon':
        return [geom['coordinates']]
    raise ValueError(f'Unsupported geometry type: {geom["type"]}')


def merc(lat):
    lat = max(-85.0, min(85.0, lat))
    return math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)) * 180.0 / math.pi


def inv_merc(my):
    return math.degrees(math.atan(math.sinh(math.radians(my))))


def signed_area(ring):
    s = 0.0
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        s += x1 * y2 - x2 * y1
    return s / 2.0


def clean_ring(raw_ring, want_ccw):
    pts = [(round(p[0], 4), round(p[1], 4)) for p in raw_ring]
    dedup = []
    for p in pts:
        if not dedup or dedup[-1] != p:
            dedup.append(p)
    if len(dedup) >= 2 and dedup[0] == dedup[-1]:
        dedup.pop()
    if len(dedup) < 3:
        return None
    ring = dedup + [dedup[0]]
    area = signed_area(ring)
    if abs(area) == 0.0:
        return None
    if (area > 0) != want_ccw:
        ring.reverse()
    return ring


def dissolve_polygons(polygons, min_outer_area=0.0004, min_hole_area=0.0005):
    """Merge polygons by cancelling opposite directed edges and tracing simple cycles."""
    directed = Counter()
    for poly in polygons:
        outer = clean_ring(poly[0], want_ccw=True)
        if outer:
            for a, b in zip(outer, outer[1:]):
                if directed[(b, a)] > 0:
                    directed[(b, a)] -= 1
                else:
                    directed[(a, b)] += 1
        for hole_raw in poly[1:]:
            hole = clean_ring(hole_raw, want_ccw=False)
            if hole:
                for a, b in zip(hole, hole[1:]):
                    if directed[(b, a)] > 0:
                        directed[(b, a)] -= 1
                    else:
                        directed[(a, b)] += 1

    adj = defaultdict(list)
    for (a, b), count in directed.items():
        for _ in range(count):
            adj[a].append(b)

    def pick_next(prev, cur, candidates):
        if len(candidates) == 1:
            return candidates[0]
        in_ang = math.atan2(prev[1] - cur[1], prev[0] - cur[0])
        # Pick sharpest right turn (minimum positive clockwise turn from incoming ray)
        # so figure-8 touch points split cleanly into simple rings.
        best = None
        best_turn = 10.0
        for nxt in candidates:
            out_ang = math.atan2(nxt[1] - cur[1], nxt[0] - cur[0])
            turn = (in_ang - out_ang) % (2 * math.pi)
            if turn == 0:
                turn = 2 * math.pi
            if turn < best_turn:
                best_turn = turn
                best = nxt
        return best

    rings = []
    while adj:
        start = next(iter(adj))
        nxt = adj[start].pop()
        if not adj[start]:
            del adj[start]
        ring = [start, nxt]
        prev, cur = start, nxt
        while cur != start:
            candidates = adj.get(cur)
            if not candidates:
                break
            chosen = pick_next(prev, cur, candidates)
            candidates.remove(chosen)
            if not candidates:
                del adj[cur]
            ring.append(chosen)
            prev, cur = cur, chosen
        if len(ring) >= 4 and ring[0] == ring[-1]:
            rings.append(ring)

    outers = [r for r in rings if signed_area(r) > 0]
    holes = [r for r in rings if signed_area(r) < 0]

    kept_outers = [r for r in outers if signed_area(r) >= min_outer_area]
    if not kept_outers and outers:
        kept_outers = [max(outers, key=signed_area)]
    kept_holes = [r for r in holes if abs(signed_area(r)) >= min_hole_area]
    return kept_outers + kept_holes


def dp_merc(points, tol):
    """Iterative Douglas-Peucker on an open polyline of (lon, lat) in Mercator space."""
    if len(points) < 3:
        return list(points)
    mpts = [(x, merc(y)) for x, y in points]
    keep = [False] * len(mpts)
    keep[0] = keep[-1] = True
    stack = [(0, len(mpts) - 1)]
    t2 = tol * tol
    while stack:
        a, b = stack.pop()
        ax, ay = mpts[a]
        bx, by = mpts[b]
        dx, dy = bx - ax, by - ay
        den = dx * dx + dy * dy
        md = -1.0
        mi = -1
        for i in range(a + 1, b):
            px, py = mpts[i]
            if den == 0.0:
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
    return [points[i] for i, k in enumerate(keep) if k]


def simplify_topology(dest_rings):
    """Topology-preserving shared-arc simplification across all 54 Destinations."""
    edge_owners = defaultdict(set)
    incident_verts = defaultdict(set)
    vertex_owner_sets = defaultdict(set)

    for code, rings in dest_rings.items():
        for ring in rings:
            for a, b in zip(ring, ring[1:]):
                if a == b:
                    continue
                edge_owners[frozenset((a, b))].add(code)
                incident_verts[a].add(b)
                incident_verts[b].add(a)

    frozen_owners = {e: tuple(sorted(owners)) for e, owners in edge_owners.items()}
    for e, owners in frozen_owners.items():
        a, b = tuple(e)
        vertex_owner_sets[a].add(owners)
        vertex_owner_sets[b].add(owners)

    junctions = {
        v for v in incident_verts
        if len(incident_verts[v]) != 2 or len(vertex_owner_sets[v]) > 1
    }

    # Decompose every ring into canonical arcs between junctions.
    ring_arcs = {}
    arc_owners = defaultdict(set)
    for code, rings in dest_rings.items():
        ring_arcs[code] = []
        for ring in rings:
            pts = ring[:-1]  # open sequence of unique loop vertices
            n = len(pts)
            j_idx = [i for i, p in enumerate(pts) if p in junctions]
            if not j_idx:
                # Closed loop with no junctions (e.g. island or Brussels enclave):
                # split deterministically at lexicographic min and max vertices so
                # matching outer/hole rings produce identical canonical arcs.
                lo = min(range(n), key=lambda i: pts[i])
                hi = max(range(n), key=lambda i: pts[i])
                j_idx = sorted({lo, hi})
                if len(j_idx) < 2:
                    j_idx = [0, n // 2]
            elif len(j_idx) == 1:
                only = j_idx[0]
                far = max(
                    (i for i in range(n) if i != only),
                    key=lambda i: (pts[i][0] - pts[only][0]) ** 2 + (pts[i][1] - pts[only][1]) ** 2,
                )
                j_idx = sorted([only, far])

            arcs = []
            m = len(j_idx)
            for k in range(m):
                i0 = j_idx[k]
                i1 = j_idx[(k + 1) % m]
                if i0 < i1:
                    seq = tuple(pts[i0:i1 + 1])
                else:
                    seq = tuple(pts[i0:] + pts[:i1 + 1])
                rev = seq[::-1]
                if seq <= rev:
                    canon, reversed_flag = seq, False
                else:
                    canon, reversed_flag = rev, True
                arcs.append((canon, reversed_flag))
                arc_owners[canon].add(code)
            ring_arcs[code].append((arcs, signed_area(ring) > 0))

    # Simplify each unique canonical arc once using the finest tolerance of its owners.
    simplified_arc = {}
    for canon, owners in arc_owners.items():
        tol = min(TOLERANCE.get(c, DEFAULT_TOL) for c in owners)
        simp = dp_merc(canon, tol)
        # Ensure 2-arc closed loops never collapse to a degenerate 2-point line
        if len(simp) < 3 and len(canon) >= 3:
            # Keep farthest interior point if the loop could collapse
            ax, ay = canon[0]
            bx, by = canon[-1]
            dx, dy = bx - ax, by - ay
            den = dx * dx + dy * dy
            best_i = 1
            best_d = -1.0
            for i in range(1, len(canon) - 1):
                px, py = canon[i]
                t = 0.0 if den == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / den))
                d = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2
                if d > best_d:
                    best_d, best_i = d, i
            if best_d > 0:
                simp = [canon[0], canon[best_i], canon[-1]]
        simplified_arc[canon] = [[round(x, 4), round(y, 4)] for x, y in simp]

    # Reconstruct rings from simplified arcs.
    out = {}
    for code, arc_rings in ring_arcs.items():
        rebuilt = []
        for arcs, was_outer in arc_rings:
            pts = []
            for canon, rev_flag in arcs:
                seg = simplified_arc[canon]
                if rev_flag:
                    seg = seg[::-1]
                if pts:
                    pts.extend(seg[1:])
                else:
                    pts.extend(seg)
            if len(pts) >= 4 and pts[0] == pts[-1]:
                a = signed_area(pts)
                if abs(a) > 0 and ((a > 0) == was_outer):
                    rebuilt.append(pts)
        # Sort descending by absolute area, preserving largest islands and enclave holes
        rebuilt.sort(key=lambda r: abs(signed_area(r)), reverse=True)
        out[code] = rebuilt[:60]
    return out


def point_in_ring(ring, lon, lat):
    inside = False
    x, y = ring[-1]
    for u, v in ring:
        if (y > lat) != (v > lat) and lon < x + (lat - y) * (u - x) / (v - y):
            inside = not inside
        x, y = u, v
    return inside


def contains(rings, lon, lat):
    return sum(point_in_ring(r, lon, lat) for r in rings) % 2 == 1


def dist_to_rings(rings, lon, lat):
    best = float('inf')
    for ring in rings:
        for (ax, ay), (bx, by) in zip(ring, ring[1:]):
            dx, dy = bx - ax, by - ay
            den = dx * dx + dy * dy
            t = 0.0 if den == 0 else max(0.0, min(1.0, ((lon - ax) * dx + (lat - ay) * dy) / den))
            d = (lon - ax - t * dx) ** 2 + (lat - ay - t * dy) ** 2
            if d < best:
                best = d
    return best


def compute_label_anchor(rings):
    """Find a visual interior point (coarse-to-fine pole of inaccessibility) in the main ring."""
    main = rings[0]
    xs = [p[0] for p in main]
    ys = [p[1] for p in main]
    min_x, max_x = min(xs), max(xs)
    min_y, max_y = min(ys), max(ys)

    best_pt = None
    best_d = -1.0
    steps = 18
    for i in range(1, steps):
        x = min_x + (max_x - min_x) * i / steps
        for j in range(1, steps):
            y = min_y + (max_y - min_y) * j / steps
            if contains(rings, x, y):
                d = dist_to_rings(rings, x, y)
                if d > best_d:
                    best_d = d
                    best_pt = (x, y)

    if best_pt is None:
        # Fallback: midpoint of main ring bbox
        best_pt = ((min_x + max_x) / 2, (min_y + max_y) / 2)
    else:
        # Local refinement around best_pt
        cx, cy = best_pt
        rx = (max_x - min_x) / steps
        ry = (max_y - min_y) / steps
        for i in range(-4, 5):
            for j in range(-4, 5):
                x = cx + rx * i / 4
                y = cy + ry * j / 4
                if contains(rings, x, y):
                    d = dist_to_rings(rings, x, y)
                    if d > best_d:
                        best_d = d
                        best_pt = (x, y)

    return [round(best_pt[0], 4), round(best_pt[1], 4)]


def build_map(gadm_dir=None):
    raw = {name: load_archive(name, gadm_dir) for name in ARCHIVES}
    dest_polygons = defaultdict(list)

    # France (13)
    for feat in raw['FRA_1']:
        gid = feat['properties']['GID_1']
        if gid in FRA_GID_MAP:
            dest_polygons[FRA_GID_MAP[gid]].extend(feature_polygons(feat))

    # Netherlands (12 provinces; drop IJsselmeer & Zeeuwse meren water bodies)
    for feat in raw['NLD_1']:
        gid = feat['properties']['GID_1']
        if gid in NLD_WATER_GIDS or feat['properties'].get('TYPE_1') == 'Waterbody':
            continue
        dest_polygons[NLD_GID_MAP[gid]].extend(feature_polygons(feat))

    # Belgium (11)
    for feat in raw['BEL_2']:
        gid = feat['properties']['GID_2']
        dest_polygons[BEL_GID_MAP[gid]].extend(feature_polygons(feat))

    # Luxembourg (merge 3 districts into 1)
    for feat in raw['LUX_1']:
        dest_polygons['LU'].extend(feature_polygons(feat))

    # Ireland (merge 26 counties into 4 provinces)
    irl_by_gid = {f['properties']['GID_1']: f for f in raw['IRL_1']}
    for prov_id, gids in IRL_PROVINCE_GIDS.items():
        for gid in gids:
            dest_polygons[prov_id].extend(feature_polygons(irl_by_gid[gid]))

    # United Kingdom: England (merge 118 ADM2 districts into 9 regions)
    gbr2_by_gid = {f['properties']['GID_2']: f for f in raw['GBR_2']}
    for reg_id, gids in ENGLAND_REGION_GIDS.items():
        for gid in gids:
            dest_polygons[reg_id].extend(feature_polygons(gbr2_by_gid[gid]))

    # United Kingdom: Scotland (+ unnamed Shetland feature), Wales, Northern Ireland from GBR_1
    for feat in raw['GBR_1']:
        gid = feat['properties'].get('GID_1')
        if gid == 'GBR.3_1':
            dest_polygons['GB-SCT'].extend(feature_polygons(feat))
        elif gid == 'GBR.4_1':
            dest_polygons['GB-WLS'].extend(feature_polygons(feat))
        elif gid == 'GBR.2_1':
            dest_polygons['GB-NIR'].extend(feature_polygons(feat))
        elif gid in (None, 'NA'):
            # Property-less GBR_1 feature contains Shetland Islands (>58N) plus a
            # duplicate Blackpool polygon (~53.8N, already in GB-NWE via GBR.1.6_1).
            for poly in feature_polygons(feat):
                if min(pt[1] for pt in poly[0]) > 58.0:
                    dest_polygons['GB-SCT'].append(poly)

    # Monaco (1)
    for feat in raw['MCO_0']:
        dest_polygons['MC'].extend(feature_polygons(feat))

    assert set(dest_polygons.keys()) == set(METADATA.keys()), (
        f'Missing destinations: {set(METADATA) - set(dest_polygons)}'
    )

    # Dissolve merged polygons and clean rings
    dest_rings = {}
    for code, polys in dest_polygons.items():
        min_outer = 0.0 if code == 'MC' else 0.0004
        dest_rings[code] = dissolve_polygons(polys, min_outer_area=min_outer, min_hole_area=0.0005)

    # Sync Flemish Brabant's Brussels enclave hole to match Brussels's exact outer ring
    # so the two share 100% of their border edges before shared-arc simplification.
    bru_outer = dest_rings['BE-BRU'][0]
    bru_hole = list(reversed(bru_outer))
    dest_rings['BE-VBR'] = [
        bru_hole if (signed_area(r) < 0 and point_in_ring(r, 4.35, 50.85)) else r
        for r in dest_rings['BE-VBR']
    ]

    # Topology-preserving shared-arc simplification across all 54 Destinations
    simplified = simplify_topology(dest_rings)

    result = {}
    for code, (name, country, short, min_zoom, city, city_kind) in METADATA.items():
        rings = simplified[code]
        result[code] = {
            'name': name,
            'country': country,
            'short': short,
            'minZoom': min_zoom,
            'city': city,
            'cityKind': city_kind,
            'labelAnchor': compute_label_anchor(rings),
            'rings': rings,
        }
    return result


def main():
    gadm_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else None
    data = build_map(gadm_dir)
    out_path = Path(__file__).resolve().parent / 'data' / 'map.json'
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')), encoding='utf8', newline='\n')
    print(f'Wrote {out_path} ({len(data)} destinations, {out_path.stat().st_size:,} bytes)')


if __name__ == '__main__':
    main()
