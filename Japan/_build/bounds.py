import json, sys, math
p = sys.argv[1]
d = json.load(open(p, encoding='utf-8'))
for f in d['features']:
    pr = f['properties']
    g = f['geometry']
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    lons = [pt[0] for poly in polys for ring in poly for pt in ring]
    lats = [pt[1] for poly in polys for ring in poly for pt in ring]
    print(pr['GID_1'].split('_')[0], pr['NAME_1'].encode('ascii', 'replace').decode(), len(polys),
          'lon %.2f..%.2f lat %.2f..%.2f' % (min(lons), max(lons), min(lats), max(lats)))
