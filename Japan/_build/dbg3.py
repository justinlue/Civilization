import json, sys, math
d = json.load(open(sys.argv[1], encoding='utf-8'))
def ring_area(ring):
    s = 0.0
    for i in range(len(ring) - 1):
        s += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]
    return s / 2
def centroid(ring):
    a = ring_area(ring)
    cx = cy = 0.0
    for i in range(len(ring) - 1):
        f = ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]
        cx += (ring[i][0] + ring[i + 1][0]) * f
        cy += (ring[i][1] + ring[i + 1][1]) * f
    return (cx / (6 * a), cy / (6 * a))
for f in d['features']:
    if f['properties']['NAME_1'] == 'Tokyo':
        for poly in f['geometry']['coordinates']:
            r = [(float(p[0]), float(p[1])) for p in poly[0]]
            if r[0] == r[-1]: r = r[:-1]
            c = centroid(r)
            if True:
                print('centroid', round(c[0],2), round(c[1],2))
