import json, sys
p = sys.argv[1]
d = json.load(open(p, encoding='utf-8'))
print(len(d['features']))
for f in d['features']:
    pr = f['properties']
    g = f['geometry']
    npts = sum(len(r) for poly in (g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]) for r in poly)
    print(pr.get('GID_1'), '|', pr.get('NAME_1'), '|', pr.get('NL_NAME_1'), '|', pr.get('VARNAME_1'), '|', g['type'], npts)
