import json, sys
d = json.load(open(sys.argv[1], encoding='utf-8'))
for f in d['features']:
    n = f['properties']['NAME_1']
    if n == 'Tokyo':
        for poly in f['geometry']['coordinates']:
            r = poly[0]
            xs = [p[0] for p in r]; ys = [p[1] for p in r]
            if max(xs) > 136:
                print('outer first/last', r[0], r[-1], 'maxlon', max(xs), 'closed', r[0] == r[-1])
