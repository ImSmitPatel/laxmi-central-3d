"""Navi Mumbai International Airport and the creek country between it and Kharghar. Writes public/data/airport.json and adds the airport to landmarks.json.
Run after build.py and station.py:  python tools/osm/airport.py <folder with air.json>
air.json is the answer to query-4.overpassql (map data (c) OpenStreetMap contributors, ODbL). airport.json is traced from the client's satellite close-up."""
import json, math, os, sys
import numpy as np
from shapely.geometry import LineString, Polygon, box
from shapely.ops import linemerge, polygonize, unary_union

RAW, HERE = sys.argv[1], os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..')
els = json.load(open(os.path.join(RAW, 'air.json')))['elements']; tag = lambda e, k: e.get('tags', {}).get(k)
# Same placing as build.py and station.py
LON0, LAT0, KX, KY = 73.07875, 19.05143, 111320 * math.cos(math.radians(19.05143)), 110650
ROT, SX, SY = 0.0995818, -26.875, -34.376
def T(p):
    x, y = (p['lon'] - LON0) * KX, (p['lat'] - LAT0) * KY
    return (x * math.cos(ROT) - y * math.sin(ROT) + SX, x * math.sin(ROT) + y * math.cos(ROT) + SY)
line = lambda e: [T(p) for p in e['geometry'] if p]
def poly(e):
    if e['type'] == 'way': return Polygon(line(e)).buffer(0) if len(e.get('geometry', [])) > 3 else Polygon()
    rings = lambda role: unary_union(list(polygonize(unary_union([LineString(line(m)) for m in e['members'] if m.get('role') == role and len(m.get('geometry') or []) > 1]))))
    return rings('outer').difference(rings('inner'))
# The client's picture -> metres: least-squares fit on both runway ends and three corners of the mapped boundary
A, B, C, D = 3.09415939, 0.314546643, -4189.96248, -4816.08449
G = lambda p: (A * p[0] + B * p[1] + C, B * p[0] - A * p[1] + D)
TR = json.load(open(os.path.join(HERE, 'airport.json'))); TR.pop('about')

# Ground this file covers: south of the station map, and a strip either side of it where the highways run on
AREA = unary_union([box(-5300, -9300, 3600, -3760), box(2400, -3760, 3600, -2640), box(-5300, -3760, -4260, -2600)])
def whole(g):
    """Polygons without holes: each one with a hole is cut through it."""
    out = []
    for p in getattr(g, 'geoms', [g]):
        if p.geom_type != 'Polygon' or p.area < 400: continue
        if p.interiors:
            x = Polygon(p.interiors[0]).centroid.x; a, b, c, d = p.bounds
            for half in (box(a - 1, b - 1, x, d + 1), box(x, b - 1, c + 1, d + 1)): out += whole(p.intersection(half))
        else: out.append(p)
    return out
def ring(p, tol):
    q = Polygon(p.exterior).simplify(tol); c = list(q.exterior.coords)[:-1]
    return [round(v) for xy in (c if q.exterior.is_ccw else c[::-1]) for v in xy]
def area(test, tol, least=900):
    g = unary_union([poly(e).buffer(0) for e in els if test(e)]).intersection(AREA); g = g.buffer(0)
    holes = lambda p: Polygon(p.exterior, [i for i in p.interiors if Polygon(i).area > 6000])
    g = unary_union([holes(p) for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon'])
    return [ring(p, tol) for p in whole(g) if p.area > least]
def lines(g): return [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'LineString' and q.length > 12]
def ways(test, tol):
    l = [LineString(line(e)) for e in els if e['type'] == 'way' and test(e) and len(e.get('geometry') or []) > 1]
    m = unary_union([q.intersection(AREA) for q in l]) if l else LineString(); m = linemerge(m) if m.geom_type == 'MultiLineString' else m
    return [[round(v) for xy in q.simplify(tol).coords for v in xy] for q in lines(m)]
kind = lambda e: tag(e, 'highway') or ''
BELAPUR = box(-5300, -5700, -3000, -2600) # side roads of the next town are left out; the highway through it stays
roads = [[14, *q] for q in ways(lambda e: kind(e) in ('trunk', 'motorway'), 2)] + [[8, *q] for q in ways(lambda e: kind(e) in ('trunk_link', 'motorway_link'), 1.5)]
roads += [[9, *q] for q in ways(lambda e: kind(e) == 'primary' and not LineString(line(e)).intersects(BELAPUR), 2)]
def beside(r, o): return [round(v) for xy in LineString([G(p) for p in r]).simplify(1).offset_curve(o).coords for v in xy]
roads += [[12, *beside(TR['airportRoad'], o)] for o in (8.5, -8.5)] + [[9 if i < 2 else 7, *[round(v) for p in r for v in G(p)]] for i, r in enumerate(TR['roads'])]

aero = lambda k: [e for e in els if tag(e, 'aeroway') == k]
field = poly(aero('aerodrome')[0]); way = [LineString(line(e)) for e in sorted(aero('runway'), key=lambda e: line(e)[0][0])]
W, E = np.array(way[0].coords[0]), np.array(way[-1].coords[-1]); ANG = math.atan2(*(E - W)[::-1])
T1 = poly(aero('terminal')[0])
MID = np.array(T1.centroid.coords[0])
print('runway', round(float(np.hypot(*(E - W)))), 'm')
px = lambda q: [round(v) for xy in (lambda r: r if Polygon(r).exterior.is_ccw else r[::-1])([G(p) for p in q]) for v in xy]
taxi = unary_union([LineString(line(e)) for e in aero('taxiway')]).intersection(field); taxi = linemerge(taxi)
out = dict(source='Map data (c) OpenStreetMap contributors, ODbL. Airport road, cargo terminal and smaller buildings traced from a satellite view; heights estimated.',
    wetland=area(lambda e: tag(e, 'natural') == 'wetland', 9, 6000), water=area(lambda e: tag(e, 'natural') == 'water' or tag(e, 'waterway') == 'riverbank', 5, 2500),
    roads=roads, tracks=ways(lambda e: tag(e, 'railway') == 'rail' and not tag(e, 'service'), 2),
    field=ring(field, 2), aprons=[ring(p, 1.5) for e in aero('apron') for p in whole(poly(e))], tar=[px(q) for q in TR['tar']], concrete=[px(q) for q in TR['concrete']],
    taxiways=[[round(v) for xy in q.simplify(.8).coords for v in xy] for q in lines(taxi)], runway=[round(float(v), 1) for v in (*W, *E)],
    ponds=[px(q) for q in TR['ponds']], drains=[[round(v) for p in q for v in G(p)] for q in TR['drains']], cargo=[px(q) for q in TR['cargo']], buildings=[px(q) for q in TR['buildings']],
    terminal=dict(at=[round(float(v), 1) for v in MID], turn=round(ANG, 4)))
f = os.path.join(ROOT, 'public/data/airport.json'); json.dump(out, open(f, 'w'), separators=(',', ':'), ensure_ascii=False)
f2 = os.path.join(ROOT, 'src/data/landmarks.json'); ID = 'navi-mumbai-international-airport'; marks = [m for m in json.load(open(f2)) if m['id'] != ID]
marks.append({'id': ID, 'name': 'Navi Mumbai International Airport', 'kind': 'Airport', 'at': [round(float(MID[0])), round(float(MID[1])), 0], 'dist': round(float(math.hypot(*MID)))})
json.dump(marks, open(f2, 'w'), separators=(',', ':'), ensure_ascii=False)
print({k: (len(v), len(json.dumps(v)) // 1000) for k, v in out.items() if isinstance(v, list)}, os.path.getsize(f) // 1024, 'KB', marks[-1])
