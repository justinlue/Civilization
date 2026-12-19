import json, sys
d = json.load(open(sys.argv[1], encoding='utf-8'))
def area(r):
    return sum(r[i][0]*r[i+1][1]-r[i+1][0]*r[i][1] for i in range(len(r)-1))/2
for f in d['features']:
    n = f['properties']['NAME_1']
    if n not in ('Tokyo', 'Kagoshima'):
        continue
    polys = f['geometry']['coordinates']
    print(n, len(polys))
    for poly in polys:
        r = poly[0]
        lons = [p[0] for p in r]; lats = [p[1] for p in r]
        print('  n=%d area=%.5f lon %.2f..%.2f lat %.2f..%.2f' % (len(r), abs(area(r)), min(lons), max(lons), min(lats), max(lats)))
