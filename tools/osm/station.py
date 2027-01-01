"""Kharghar railway station and the ground around it, south of the main 3D map -> public/data/station.json

  python tools/osm/station.py <raw folder>     needs numpy, shapely. Run after build.py (it adds its place to landmarks.json and drops what lies in the cleared ground from surroundings.json).
The raw folder holds osm.json, osm2.json and south.json (query-3.overpassql). Map data (c) OpenStreetMap contributors, ODbL.
The station itself is traced from the client's satellite view (station.json). Units: metres in the CAD frame, as in build.py.
"""
import json, math, os, sys
import numpy as np
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union, polygonize, linemerge
from shapely.prepared import prep

RAW, HERE = sys.argv[1], os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..')
els = {}
for f in ('osm.json', 'osm2.json', 'south.json'):
    for e in json.load(open(os.path.join(RAW, f)))['elements']: els[(e['type'], e['id'])] = e
els = list(els.values()); tag = lambda e, k: e.get('tags', {}).get(k)
# Same placing as build.py: rotation and shift it fitted between the map and the plot
LON0, LAT0, KX, KY = 73.07875, 19.05143, 111320 * math.cos(math.radians(19.05143)), 110650
ROT, SX, SY = 0.0995818, -26.875, -34.376
def T(lon, lat):
    x, y = (lon - LON0) * KX, (lat - LAT0) * KY
    return (x * math.cos(ROT) - y * math.sin(ROT) + SX, x * math.sin(ROT) + y * math.cos(ROT) + SY)
line = lambda e: [T(p['lon'], p['lat']) for p in e['geometry']]
def poly(e):
    if e['type'] == 'way': return Polygon(line(e)).buffer(0) if len(e.get('geometry', [])) > 3 else None
    if e['type'] != 'relation': return None
    ways = lambda role: [LineString(line(m)) for m in e['members'] if m.get('role') == role and len(m.get('geometry') or []) > 1]
    out = unary_union(list(polygonize(unary_union(ways('outer'))))) if ways('outer') else None
    return out.difference(unary_union(list(polygonize(unary_union(ways('inner')))))) if out is not None and ways('inner') else out
parts = lambda p: [q for q in getattr(p, 'geoms', [p]) if q.geom_type == 'Polygon' and q.area > 1] if p is not None and not p.is_empty else []
def ring(p, tol=1, k=1):
    q = Polygon(p.exterior).simplify(tol); c = list(q.exterior.coords)[:-1]
    if not q.exterior.is_ccw: c = c[::-1]
    return [round(v * k) / k if k > 1 else round(v) for xy in c for v in xy]

# --- The client's picture -> metres. PX: least-squares fit of its yellow outline on the mapped station outline
TR = json.load(open(os.path.join(HERE, 'station.json'))); TR.pop('about')
a, b = complex(0.175280, 0.014553), complex(-1994.74, -2842.10)
def G(p): z = a * complex(p[0], -p[1]) + b; return (z.real, z.imag)
deck = Polygon([G(p) for p in TR['deck']]); W_, S_, E_, N_ = [np.array(G(p)) for p in TR['deck']]
MID = (W_ + S_ + E_ + N_) / 4; ANG = math.atan2(*(E_ - S_)[::-1])
def L(p):   # station axes: u along the tracks (north-east), v towards the highway
    x, y = np.array(p) - MID; return (round(x * math.cos(ANG) + y * math.sin(ANG), 1), round(-x * math.sin(ANG) + y * math.cos(ANG), 1))
loc = lambda q: [v for p in q for v in L(G(p))]
gpoly = lambda q: Polygon([G(p) for p in q]).buffer(0)

SOUTH = box(-4260, -3760, 2400, -2640); HERE_ = Point(*MID); town = Point(0, 0).buffer(2100); around = HERE_.buffer(1450)
fresh = around.difference(town).intersection(box(-4260, -3760, 2400, -1200))   # small streets and buildings the main map leaves out
# West of the station the client wants only the highway, metro and railway. BELPADA is the part north of the highway, up to the metro station there
BELPADA = Polygon([(-2535, -3525), (-2350, -3390), (-2165, -3215), (-2165, -2450), (-2535, -2450)]); CLEAR = box(-4400, -3900, -2530, -2100).union(BELPADA)
lines = lambda g: [l for l in getattr(g, 'geoms', [g]) if l.geom_type == 'LineString' and l.length > 8]
WID = {'motorway': 14, 'trunk': 14, 'primary': 10.5, 'secondary': 9, 'tertiary': 8.5, 'residential': 7, 'unclassified': 7, 'living_street': 5, 'service': 5}
highway = unary_union([LineString(line(e)).buffer(12) for e in els if tag(e, 'highway') == 'motorway' and len(e.get('geometry', [])) > 1])
roads, tarmac = [], []
for e in els:
    w = 7 if e['id'] in (83276640, 83276652) else WID.get(tag(e, 'highway'))   # the two slip roads beside Kharghar Flyover (src/three/flyover.ts)
    if not w or e['type'] != 'way' or len(e['geometry']) < 2: continue
    g = LineString(line(e)); small = w <= 7; slip = tag(e, 'highway') == 'motorway_link'
    if w == 5 and (tag(e, 'bridge') or g.centroid.distance(HERE_) > 420): continue   # the ramp to the roof is a model
    g = g if slip else g.intersection(fresh.difference(deck.buffer(2)) if small else SOUTH)
    if (tag(e, 'layer') or '0').startswith('-') or tag(e, 'tunnel'): g = g.difference(highway)   # passes under the highway
    if w < 14: g = g.difference(CLEAR)
    for l in lines(g):
        s = l.simplify(1 if l.distance(HERE_) < 500 else 2); roads.append([w, *[round(v, 1) if l.distance(HERE_) < 500 else round(v) for q in s.coords for v in q]]); tarmac.append(s.buffer(w / 2 + 1.5))
l = LineString([G(p) for p in TR['link']]); roads.append([7, *[round(v, 1) for q in l.coords for v in q]]); tarmac.append(l.buffer(6))   # from the street to the foot of the ramp
tarmac = unary_union(tarmac)

pick = lambda f, amin: unary_union([p for e in els if f(e) for p in parts(poly(e))]).intersection(SOUTH)
wet_u, water_u = pick(lambda e: tag(e, 'natural') == 'wetland', 0).difference(BELPADA), pick(lambda e: tag(e, 'natural') == 'water', 0).difference(CLEAR)
park_u = pick(lambda e: tag(e, 'leisure') in ('park', 'pitch', 'garden'), 0).difference(CLEAR)
wetland, water, park = [[ring(p, 3) for p in parts(u) if p.area > 300] for u in (wet_u, water_u, park_u)]

metro, tracks, platforms = [], [], []
for e in els:
    if e['type'] != 'way' or len(e.get('geometry', [])) < 2: continue
    if tag(e, 'railway') == 'subway': metro += [[round(v, 1) for q in l.simplify(.5).coords for v in q] for l in lines(LineString(line(e)).intersection(SOUTH)) if l.length > 20]
    if tag(e, 'railway') == 'rail': tracks += [[round(v, 1) for q in l.simplify(.3).coords for v in q] for l in lines(LineString(line(e)).intersection(SOUTH))]
    if tag(e, 'railway') == 'platform' and Polygon(line(e)).distance(HERE_) < 60: platforms.append([v for q in line(e)[:-1] for v in L(q)])
mapped = [p for e in els if tag(e, 'building') == 'transportation' for p in parts(poly(e)) if p.area > 900 and p.within(SOUTH) and p.distance(HERE_) > 150]
stations = [ring(p, 1) for p in mapped]
railbed = unary_union([LineString(list(zip(q[::2], q[1::2]))).buffer(6) for q in tracks])

# --- Buildings: mapped outlines, with heights estimated the way build.py does
yard = unary_union([deck.buffer(6)] + [gpoly(q).buffer(1) for k in ('tar', 'bikes', 'entry', 'landing') for q in TR[k]] + [gpoly(TR['ticket']), LineString([G(p) for p in TR['ramp']]).buffer(6)])
blds, B = [], []
for e in els:
    if not tag(e, 'building') or tag(e, 'building') == 'transportation' or tag(e, 'railway'): continue
    blds += [(e, p) for p in parts(poly(e)) if p.area > 25 and p.within(around) and not p.within(town) and p.centroid.y < -1200 and not CLEAR.contains(p.centroid) and not p.intersects(yard) and not any(p.intersects(q) for q in mapped)]
for q in TR['sheds']:
    p = gpoly(q)
    if not any(p.intersects(o) for _, o in blds): blds.append(({'tags': {'building': 'shed'}}, p))
from shapely.strtree import STRtree
tree = STRtree([p for _, p in blds])
for e, p in blds:
    c = p.representative_point(); a_ = p.area; r = (abs(math.sin(c.x * 12.9898 + c.y * 78.233)) * 43758.5453) % 1; lv = tag(e, 'building:levels'); kind = tag(e, 'building')
    if lv and lv.replace('.', '').isdigit(): h = float(lv) * 3.1 + 1
    elif kind in ('temple', 'church', 'industrial', 'warehouse', 'shed', 'roof'): h = 7
    elif kind == 'school': h = 14
    elif len(tree.query(c.buffer(35))) >= 9: h = 6.5 + r * 6
    else: h = 4 + r * 4 if a_ < 90 else 13 + r * 9 if a_ < 260 else 20 + r * 20 if a_ < 700 else 24 + r * 24 if a_ < 1600 else 13
    B.append([round(h), 1 if kind == 'school' else 0, *ring(p, 1.2)])

# --- Trees: the wooded pockets in the picture, then a light scatter over open ground
rng = np.random.default_rng(11); solid = unary_union([p.buffer(3) for _, p in blds] + [tarmac, railbed, yard, water_u, highway] + [LineString([G(p) for p in TR[k]]).buffer(5) for k in ('skywalk', 'skywalkRoad')]); clear = prep(solid)
def scatter(area, gap, tries):
    out = []; x0, y0, x1, y1 = area.bounds; ok = prep(area)
    for x, y in rng.random((tries, 2)) * [x1 - x0, y1 - y0] + [x0, y0]:
        if ok.contains(Point(x, y)) and not clear.contains(Point(x, y)) and all((x - u) ** 2 + (y - v) ** 2 > gap ** 2 for u, v in out): out.append((x, y))
    return out
trees = [t for q in TR['wood'] for t in scatter(gpoly(q), 5, 900)]; near = len(trees)
trees += scatter(HERE_.buffer(900).difference(HERE_.buffer(180)).difference(town).difference(wet_u).difference(CLEAR), 26, 1600)

P = lambda q: ring(gpoly(q), .2, 10)
out = dict(source='Map data (c) OpenStreetMap contributors, ODbL. Station traced from a satellite view; heights estimated.', roads=roads, buildings=B, water=water, wetland=wetland, park=park, rail=metro, stations=stations, tracks=tracks, trees=[[round(x, 1), round(y, 1)] for x, y in trees],
    tar=[P(q) for q in TR['tar']], bikes=[P(q) for q in TR['bikes']], lawn=P(TR['lawn']),
    model=dict(at=[round(float(v), 1) for v in MID], turn=round(ANG, 4), platforms=platforms, buses=[[*L(G(q)), round(math.radians(-q[2]) + math.atan2(a.imag, a.real) - ANG, 2)] for q in TR['buses']], bikes=[loc(q) for q in TR['bikes']],
        **{k: loc(TR[k]) for k in ('deck', 'ticket', 'ramp', 'skywalk', 'skywalkRoad', 'pylon', 'shelter')}, **{k: [loc(q) for q in TR[k]] for k in ('cores', 'landing', 'entry')}))
f = os.path.join(ROOT, 'public/data/station.json'); json.dump(out, open(f, 'w'), separators=(',', ':'))
# What the main map holds of the cleared ground: two dead-end hill tracks and a small marsh with its pond
f1 = os.path.join(ROOT, 'public/data/surroundings.json'); main = json.load(open(f1)); count = lambda: {k: len(main[k]) for k in ('roads', 'water', 'wetland', 'trees')}; was = count()
main['roads'] = [q for q in main['roads'] if q[0] >= 14 or not CLEAR.contains(LineString(list(zip(q[1::2], q[2::2]))))]; main['trees'] = [t for t in main['trees'] if not BELPADA.contains(Point(t))]
for k in ('water', 'wetland'): main[k] = [q for q in main[k] if not BELPADA.contains(Polygon(list(zip(q[::2], q[1::2]))))]
if was != count(): print('main map', was, '->', count()); json.dump(main, open(f1, 'w'), separators=(',', ':'))
f2 = os.path.join(ROOT, 'src/data/landmarks.json'); marks = [m for m in json.load(open(f2)) if m['id'] != 'kharghar-railway-station']
marks.append({'id': 'kharghar-railway-station', 'name': 'Kharghar Railway Station', 'kind': 'Rail', 'at': [round(MID[0]), round(MID[1]), 0], 'dist': round(math.hypot(*MID))})
json.dump(marks, open(f2, 'w'), separators=(',', ':'), ensure_ascii=False)
print({k: len(v) for k, v in out.items() if isinstance(v, list)}, 'wooded', near, os.path.getsize(f) // 1024, 'KB'); print(json.dumps(out['model'])); print(marks[-1])
