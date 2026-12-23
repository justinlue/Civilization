"""Validate WesternEurope/data/map.json independently of rendering."""
import json
import sys
from collections import Counter
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from build import unique_keys  # noqa: E402
from geometry import contains, signed_area  # noqa: E402

MAP_FILE = ROOT / 'data' / 'map.json'

EXPECTED_COUNTRIES = {
    'France': 13,
    'Netherlands': 12,
    'Belgium': 11,
    'Luxembourg': 1,
    'United Kingdom': 12,
    'Ireland': 4,
    'Monaco': 1,
}

EXPECTED_DESTINATIONS = {
    # France (13)
    'FR-ARA': ('Auvergne-Rhône-Alpes', 'France', 'Lyon', 'capital'),
    'FR-BFC': ('Bourgogne-Franche-Comté', 'France', 'Dijon', 'capital'),
    'FR-BRE': ('Brittany', 'France', 'Rennes', 'capital'),
    'FR-CVL': ('Centre-Val de Loire', 'France', 'Orléans', 'capital'),
    'FR-COR': ('Corsica', 'France', 'Ajaccio', 'capital'),
    'FR-GES': ('Grand Est', 'France', 'Strasbourg', 'capital'),
    'FR-HDF': ('Hauts-de-France', 'France', 'Lille', 'capital'),
    'FR-IDF': ('Île-de-France', 'France', 'Paris', 'capital'),
    'FR-NOR': ('Normandy', 'France', 'Rouen', 'capital'),
    'FR-NAQ': ('Nouvelle-Aquitaine', 'France', 'Bordeaux', 'capital'),
    'FR-OCC': ('Occitanie', 'France', 'Toulouse', 'capital'),
    'FR-PDL': ('Pays de la Loire', 'France', 'Nantes', 'capital'),
    'FR-PAC': ("Provence-Alpes-Côte d'Azur", 'France', 'Marseille', 'capital'),
    # Netherlands (12)
    'NL-DR': ('Drenthe', 'Netherlands', 'Assen', 'capital'),
    'NL-FL': ('Flevoland', 'Netherlands', 'Lelystad', 'capital'),
    'NL-FR': ('Friesland', 'Netherlands', 'Leeuwarden', 'capital'),
    'NL-GE': ('Gelderland', 'Netherlands', 'Arnhem', 'capital'),
    'NL-GR': ('Groningen', 'Netherlands', 'Groningen', 'capital'),
    'NL-LI': ('Limburg (Netherlands)', 'Netherlands', 'Maastricht', 'capital'),
    'NL-NB': ('North Brabant', 'Netherlands', "'s-Hertogenbosch", 'capital'),
    'NL-NH': ('North Holland', 'Netherlands', 'Haarlem', 'capital'),
    'NL-OV': ('Overijssel', 'Netherlands', 'Zwolle', 'capital'),
    'NL-ZH': ('South Holland', 'Netherlands', 'The Hague', 'capital'),
    'NL-UT': ('Utrecht', 'Netherlands', 'Utrecht', 'capital'),
    'NL-ZE': ('Zeeland', 'Netherlands', 'Middelburg', 'capital'),
    # Belgium (11)
    'BE-VAN': ('Antwerp', 'Belgium', 'Antwerp', 'capital'),
    'BE-BRU': ('Brussels', 'Belgium', 'Brussels', 'capital'),
    'BE-VOV': ('East Flanders', 'Belgium', 'Ghent', 'capital'),
    'BE-VBR': ('Flemish Brabant', 'Belgium', 'Leuven', 'capital'),
    'BE-WHT': ('Hainaut', 'Belgium', 'Mons', 'capital'),
    'BE-WLG': ('Liège', 'Belgium', 'Liège', 'capital'),
    'BE-VLI': ('Limburg (Belgium)', 'Belgium', 'Hasselt', 'capital'),
    'BE-WLX': ('Luxembourg (Belgium)', 'Belgium', 'Arlon', 'capital'),
    'BE-WNA': ('Namur', 'Belgium', 'Namur', 'capital'),
    'BE-WBR': ('Walloon Brabant', 'Belgium', 'Wavre', 'capital'),
    'BE-VWV': ('West Flanders', 'Belgium', 'Bruges', 'capital'),
    # Luxembourg (1)
    'LU': ('Luxembourg', 'Luxembourg', 'Luxembourg', 'capital'),
    # United Kingdom (12)
    'GB-EMD': ('East Midlands', 'United Kingdom', 'Nottingham', 'main'),
    'GB-EE': ('East of England', 'United Kingdom', 'Norwich', 'main'),
    'GB-LND': ('London', 'United Kingdom', 'London', 'capital'),
    'GB-NEE': ('North East England', 'United Kingdom', 'Newcastle upon Tyne', 'main'),
    'GB-NWE': ('North West England', 'United Kingdom', 'Manchester', 'main'),
    'GB-SEE': ('South East England', 'United Kingdom', 'Brighton', 'main'),
    'GB-SWE': ('South West England', 'United Kingdom', 'Bristol', 'main'),
    'GB-WMD': ('West Midlands', 'United Kingdom', 'Birmingham', 'main'),
    'GB-YTH': ('Yorkshire and the Humber', 'United Kingdom', 'Leeds', 'main'),
    'GB-SCT': ('Scotland', 'United Kingdom', 'Edinburgh', 'capital'),
    'GB-WLS': ('Wales', 'United Kingdom', 'Cardiff', 'capital'),
    'GB-NIR': ('Northern Ireland', 'United Kingdom', 'Belfast', 'capital'),
    # Ireland (4)
    'IE-C': ('Connacht', 'Ireland', 'Galway', 'main'),
    'IE-L': ('Leinster', 'Ireland', 'Dublin', 'main'),
    'IE-M': ('Munster', 'Ireland', 'Cork', 'main'),
    'IE-U': ('Ulster', 'Ireland', 'Letterkenny', 'main'),
    # Monaco (1)
    'MC': ('Monaco', 'Monaco', 'Monaco', 'capital'),
}

# Independent source areas in square degrees (measured from GADM 4.1 before merging/simplifying)
MERGED_SOURCE_AREAS = {
    'LU': 0.3210,
    'IE-C': 2.4046,
    'IE-L': 2.6606,
    'IE-M': 3.2414,
    'IE-U': 1.1190,
    'GB-NEE': 1.2194,
    'GB-NWE': 1.9429,
    'GB-YTH': 2.0925,
    'GB-EMD': 2.1068,
    'GB-WMD': 1.7106,
    'GB-EE': 2.5348,
    'GB-LND': 0.2065,
    'GB-SEE': 2.4709,
    'GB-SWE': 3.0768,
    'GB-SCT': 11.6755,
}

# Pairs of neighbouring Destinations that must share exact simplified border edges
REQUIRED_SHARED_BORDERS = [
    ('BE-BRU', 'BE-VBR'),
    ('BE-VBR', 'BE-WBR'),
    ('BE-VAN', 'NL-NB'),
    ('BE-VLI', 'NL-LI'),
    ('BE-VWV', 'FR-HDF'),
    ('BE-WLX', 'LU'),
    ('FR-GES', 'LU'),
    ('FR-IDF', 'FR-HDF'),
    ('FR-IDF', 'FR-NOR'),
    ('FR-BRE', 'FR-PDL'),
    ('FR-ARA', 'FR-PAC'),
    ('FR-NAQ', 'FR-OCC'),
    ('NL-NH', 'NL-ZH'),
    ('NL-ZH', 'NL-UT'),
    ('NL-FR', 'NL-GR'),
    ('GB-LND', 'GB-SEE'),
    ('GB-LND', 'GB-EE'),
    ('GB-NEE', 'GB-YTH'),
    ('GB-NWE', 'GB-YTH'),
    ('GB-YTH', 'GB-EMD'),
    ('GB-EMD', 'GB-WMD'),
    ('GB-EMD', 'GB-EE'),
    ('GB-SEE', 'GB-SWE'),
    ('GB-NEE', 'GB-SCT'),
    ('GB-NWE', 'GB-SCT'),
    ('GB-WMD', 'GB-WLS'),
    ('IE-C', 'IE-L'),
    ('IE-L', 'IE-M'),
    ('IE-C', 'IE-M'),
    ('IE-U', 'IE-C'),
    ('IE-U', 'IE-L'),
    ('IE-U', 'GB-NIR'),
]

# Known geographic points that must lie inside their Destination (verifies boundary repairs)
REPAIR_PROBES = [
    ('GB-SCT', -1.15, 60.30, 'Shetland Islands'),
    ('GB-NWE', -3.04, 53.81, 'Blackpool'),
    ('GB-NWE', -2.70, 53.85, 'Lancashire'),
    ('NL-ZH', 4.30, 52.08, 'The Hague / South Holland'),
    ('IE-M', -8.48, 51.90, 'Cork'),
    ('IE-U', -7.73, 54.95, 'Letterkenny / Donegal'),
    ('FR-COR', 9.00, 42.15, 'Corsica true position'),
    ('BE-BRU', 4.35, 50.85, 'Brussels'),
    ('LU', 6.13, 49.61, 'Luxembourg City'),
    ('MC', 7.4246, 43.7384, 'Monaco'),
]


def directed_edges(rings):
    edges = set()
    for r in rings:
        for a, b in zip(r, r[1:]):
            edges.add((tuple(a), tuple(b)))
    return edges


def run():
    assert MAP_FILE.exists(), f'Missing {MAP_FILE}'
    data = json.loads(MAP_FILE.read_text(encoding='utf8'), object_pairs_hook=unique_keys)

    # 1. Exact 54 Destinations and Country counts
    assert len(data) == 54, f'Expected 54 destinations, got {len(data)}'
    assert set(data.keys()) == set(EXPECTED_DESTINATIONS.keys()), (
        f'ID mismatch: missing={set(EXPECTED_DESTINATIONS) - set(data)}, '
        f'extra={set(data) - set(EXPECTED_DESTINATIONS)}'
    )
    country_counts = Counter(d['country'] for d in data.values())
    assert dict(country_counts) == EXPECTED_COUNTRIES, f'Country counts: {dict(country_counts)}'

    # 2. Metadata, ring closure, bounds, winding, detail
    capital_count = 0
    main_count = 0
    edge_map = {}
    for code, dest in data.items():
        exp_name, exp_country, exp_city, exp_kind = EXPECTED_DESTINATIONS[code]
        assert dest['name'] == exp_name, f'{code}: name {dest["name"]!r} != {exp_name!r}'
        assert dest['country'] == exp_country, f'{code}: country {dest["country"]!r} != {exp_country!r}'
        assert dest['city'] == exp_city, f'{code}: city {dest["city"]!r} != {exp_city!r}'
        assert dest['cityKind'] == exp_kind, f'{code}: cityKind {dest["cityKind"]!r} != {exp_kind!r}'
        assert isinstance(dest.get('short'), str) and dest['short'].strip(), f'{code}: missing short label'
        assert isinstance(dest.get('minZoom'), (int, float)) and dest['minZoom'] >= 1.0, f'{code}: bad minZoom'
        anchor = dest.get('labelAnchor')
        assert isinstance(anchor, list) and len(anchor) == 2, f'{code}: missing labelAnchor'
        capital_count += exp_kind == 'capital'
        main_count += exp_kind == 'main'

        rings = dest.get('rings')
        assert isinstance(rings, list) and rings, f'{code}: missing rings'
        net = 0.0
        for ri, ring in enumerate(rings):
            assert len(ring) >= 4, f'{code} ring {ri}: fewer than 4 points'
            assert ring[0] == ring[-1], f'{code} ring {ri}: ring is not closed'
            for lon, lat in ring:
                assert -11.0 < lon < 10.5 and 41.0 < lat < 61.5, f'{code}: out of bounds {(lon, lat)}'
            a = signed_area(ring)
            assert abs(a) > 0, f'{code} ring {ri}: zero area'
            net += a
        assert net > 0, f'{code}: non-positive net area {net}'
        assert contains(rings, anchor[0], anchor[1]), f'{code}: labelAnchor {anchor} outside rings'
        edge_map[code] = directed_edges(rings)

    assert capital_count == 42 and main_count == 12, f'Expected 42/12, got {capital_count}/{main_count}'

    # 2b. Country-qualified short map labels for the two Limburgs and Belgian Luxembourg (and all 54 unique)
    assert data['NL-LI']['short'] == 'Limburg (NL)', f"NL-LI short label: {data['NL-LI']['short']!r}"
    assert data['BE-VLI']['short'] == 'Limburg (BE)', f"BE-VLI short label: {data['BE-VLI']['short']!r}"
    assert data['BE-WLX']['short'] == 'Lux. (BE)', f"BE-WLX short label: {data['BE-WLX']['short']!r}"
    short_counts = Counter(d['short'] for d in data.values())
    dups = {k: v for k, v in short_counts.items() if v > 1}
    assert not dups, f'Duplicate short map labels: {dups}'

    # 3. Finer detail preserved for small Destinations
    for small in ('MC', 'BE-BRU', 'LU', 'GB-LND'):
        pts = len(data[small]['rings'][0])
        assert pts >= 16, f'{small}: outer ring too coarse ({pts} points)'

    # 4. Repair probes (Shetland, Blackpool, Lancashire, South Holland, Cork, Corsica, Brussels, etc.)
    for code, lon, lat, label in REPAIR_PROBES:
        assert contains(data[code]['rings'], lon, lat), f'{code}: missing {label} ({lon}, {lat})'
    # Brussels must NOT be contained in Flemish Brabant (enclave hole preserved)
    assert not contains(data['BE-VBR']['rings'], 4.35, 50.85), 'BE-VBR should have a hole for Brussels'
    # Dutch water bodies must NOT be present
    assert not any('IJsselmeer' in d['name'] or 'Zeeuwse' in d['name'] for d in data.values())

    # 5. Area conservation for merged outlines
    for code, src_area in MERGED_SOURCE_AREAS.items():
        actual = sum(signed_area(r) for r in data[code]['rings'])
        rel_err = abs(actual - src_area) / src_area
        assert rel_err < 0.015, f'{code}: merged area {actual:.4f} differs from source {src_area:.4f} ({rel_err:.2%})'

    # 6. Shared-border topology: neighbours must share exact reversed edges (zero gaps)
    for a, b in REQUIRED_SHARED_BORDERS:
        rev_b = {(v, u) for (u, v) in edge_map[b]}
        shared = edge_map[a] & rev_b
        assert len(shared) >= 2, f'No exact shared border edges between {a} and {b} (found {len(shared)})'

    # Brussels must share 100% of its perimeter with Flemish Brabant's hole
    bru_edges = edge_map['BE-BRU']
    vbr_rev = {(v, u) for (u, v) in edge_map['BE-VBR']}
    assert bru_edges <= vbr_rev, f'BE-BRU perimeter not 100% shared with BE-VBR ({len(bru_edges - vbr_rev)} unmatched)'

    # 7. Optional live GADM source check when directory passed on CLI
    if len(sys.argv) > 1:
        gadm_dir = Path(sys.argv[1])
        def gadm_area(archive, predicate):
            with ZipFile(gadm_dir / f'gadm41_{archive}.json.zip') as z:
                feats = json.loads(z.read(z.namelist()[0]))['features']
            total = 0.0
            for f in feats:
                if not predicate(f):
                    continue
                g = f['geometry']
                ps = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
                for p in ps:
                    total += abs(signed_area(p[0])) - sum(abs(signed_area(h)) for h in p[1:])
            return total

        live_lux = gadm_area('LUX_1', lambda f: True)
        actual_lux = sum(signed_area(r) for r in data['LU']['rings'])
        assert abs(actual_lux - live_lux) / live_lux < 0.015
        live_irl = gadm_area('IRL_1', lambda f: True)
        actual_irl = sum(signed_area(r) for c in ('IE-C', 'IE-L', 'IE-M', 'IE-U') for r in data[c]['rings'])
        assert abs(actual_irl - live_irl) / live_irl < 0.015
        live_eng = gadm_area('GBR_2', lambda f: f['properties']['GID_2'].startswith('GBR.1.'))
        eng_codes = ('GB-NEE', 'GB-NWE', 'GB-YTH', 'GB-EMD', 'GB-WMD', 'GB-EE', 'GB-LND', 'GB-SEE', 'GB-SWE')
        actual_eng = sum(signed_area(r) for c in eng_codes for r in data[c]['rings'])
        assert abs(actual_eng - live_eng) / live_eng < 0.015

    print(f'Geometry OK: 54 destinations, {sum(len(d["rings"]) for d in data.values())} rings, '
          f'{MAP_FILE.stat().st_size:,} bytes')


if __name__ == '__main__':
    run()
