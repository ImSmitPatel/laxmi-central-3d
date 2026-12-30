"""Real surroundings for the 3D explorer: OpenStreetMap footprints + open terrain tiles -> public/data/surroundings.json

  python tools/osm/build.py <raw folder>     needs numpy, shapely, pillow
The raw folder holds osm.json and osm2.json (run the two .overpassql queries on overpass-api.de) and Terrarium
elevation tiles t_<x>_<y>.png at zoom 13. Map data (c) OpenStreetMap contributors, ODbL.
Units: metres in the CAD frame used by plans.json (+x east road, +y Central Park Road side).
"""
import json, math, os, re, sys
import numpy as np
from PIL import Image
from shapely.geometry import Polygon, LineString, Point, box, MultiPolygon
from shapely.ops import unary_union, polygonize
from shapely.strtree import STRtree

RAW = sys.argv[1]; ROOT = os.path.join(os.path.dirname(__file__), '..', '..')
els = {}
for f in ('osm.json', 'osm2.json'):
    for e in json.load(open(os.path.join(RAW, f)))['elements']: els[(e['type'], e['id'])] = e
els = list(els.values())
LON0, LAT0 = 73.07875, 19.05143; KX = 111320 * math.cos(math.radians(LAT0)); KY = 110650
raw = lambda lon, lat: np.array([(lon - LON0) * KX, (lat - LAT0) * KY])

# --- Align: the plot's own block (confirmed by the client's satellite screenshot: south of the Bharat Petroleum pump). Real road junctions <-> road centre lines around the CAD plot.
site = json.load(open(os.path.join(ROOT, 'src/data/plans.json')))['ground']['site']
xs, ys = [p[0] for p in site], [p[1] for p in site]
W, E, SO, N = min(xs) - 6, max(xs) + 8, min(ys) - 8, max(ys) + 6
corners = np.array([[W, N], [E, N], [E, SO], [W, SO]])
approx = np.array([[0, 63], [67, 56], [62, -2], [0, 5]], float)
nodes = np.array([raw(p['lon'], p['lat']) for e in els if e.get('tags', {}).get('highway') == 'residential' for p in e.get('geometry', [])])
real = np.array([nodes[np.argmin(((nodes - a) ** 2).sum(1))] for a in approx])
cr, cm = real.mean(0), corners.mean(0)
u, _, vt = np.linalg.svd((real - cr).T @ (corners - cm)); R = vt.T @ np.diag([1, np.sign(np.linalg.det(vt.T @ u.T))]) @ u.T
fit = (R @ (real - cr).T).T + cm; err = np.hypot(*(fit - corners).T)
ROT = math.degrees(math.atan2(R[1, 0], R[0, 0])); print('rotation deg', round(math.degrees(math.atan2(R[1, 0], R[0, 0])), 2), 'corner misfit m', err.round(1)); assert err.max() < 6
def T(lon, lat):
    p = R @ (raw(lon, lat) - cr) + cm
    for f, c in zip(fit, corners):
        if np.hypot(*(p - f)) < 1.5: return tuple(c)
    return tuple(p)
back = lambda x, y: (lambda q: (LON0 + q[0] / KX, LAT0 + q[1] / KY))(R.T @ (np.array([x, y]) - cm) + cr)

# --- Terrain
tiles = {}
def elev(lon, lat):
    n = 2 ** 13 * 256; x = (lon + 180) / 360 * n; y = (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
    def px(i, j):
        k = (i // 256, j // 256)
        if k not in tiles:
            f = os.path.join(RAW, f't_{k[0]}_{k[1]}.png'); tiles[k] = np.array(Image.open(f).convert('RGB')).astype(float) if os.path.exists(f) else np.zeros((256, 256, 3))
        r, g, b = tiles[k][j % 256, i % 256]; return r * 256 + g + b / 256 - 32768
    i, j = int(x), int(y); a, b = x - i, y - j
    return (px(i, j) * (1 - a) + px(i + 1, j) * a) * (1 - b) + (px(i, j + 1) * (1 - a) + px(i + 1, j + 1) * a) * b
course = Polygon([T(p['lon'], p['lat']) for p in next(e for e in els if e.get('tags', {}).get('leisure') == 'golf_course')['geometry']]).buffer(0)
# ISKCON temple, laid out from the client's satellite close-up (that image has south at the top). Local axes: u east, v north.
TA, TB = T(73.06584 + 5.5 / KX, 19.05346 + 3 / KY), T(73.06584 + 105 / KX, 19.05346 + 12.3 / KY)
TANG = math.atan2(TB[1] - TA[1], TB[0] - TA[0])
def temple_xy(u, v): return (TA[0] + u * math.cos(TANG) - v * math.sin(TANG), TA[1] + u * math.sin(TANG) + v * math.cos(TANG))
temple_built = Polygon([temple_xy(*q) for q in ((-68, -22), (68, -22), (68, 103), (-68, 103))])
temple_land = Polygon([temple_xy(*q) for q in ((-71, -26), (71, -26), (71, 138), (-71, 138))])
# Central Park amphitheatre, drawn as a model from the client's satellite image. AMPH: centre of its round forecourt and the way the stage is turned
AMPH = (-1231.5, 617.5, math.radians(ROT - 13.4))
# Tata Memorial Centre campus (ACTREC), marked by the client and traced from satellite imagery
HO = json.load(open(os.path.join(os.path.dirname(__file__), 'hospital.json'))); HO.pop('about')
flatpoly = lambda r: Polygon(list(zip(r[::2], r[1::2]))).buffer(0)
campus = flatpoly(HO['ring'])
def ground(x, y): # the built-up plain is treated as level; only the hills rise
    e = elev(*back(x, y)) - 26
    if x >= -900: return 0.0
    return max(0.0, e) * min(1.0, max(0.0, course.distance(Point(x, y)) - 70) / 260) * min(1.0, max(0.0, campus.distance(Point(x, y)) - 85) / 180)   # the course and the hospital campus are laid out level
STEP = 60; GX, GY = (-4320, 2400), (-2700, 2700)
hills = [[round(ground(x, y)) for x in range(GX[0], GX[1] + 1, STEP) if x <= -900 + STEP] for y in range(GY[0], GY[1] + 1, STEP)]

# --- Waterfalls. Places come from the client's marked Google Earth view, matched to the mapped streams and the terrain.
# The coarse grid cannot hold a cliff, so each fall gets a 10 m patch; the elevation tiles also soften cliffs, so the drop is steepened between toe and rim.
FINE = 10
def coarse(x, y): # same triangles as the coarse mesh, so patch edges meet it exactly
    u, v = (x - GX[0]) / STEP, (y - GY[0]) / STEP; i, j = int(u), int(v); a, b = u - i, v - j
    q = lambda i, j: hills[j][i] if j < len(hills) and i < len(hills[0]) else 0
    h0, h1, h2, h3 = q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1)
    return h0 + (h1 - h0) * a + (h2 - h1) * b if a >= b else h0 + (h2 - h3) * a + (h3 - h0) * b
def patch(x0, x1, y0, y1, centre, reach, toe, rim, floor):
    def h(x, y):
        e = ground(x, y); near = math.exp(-(((x - centre[0]) / reach[0]) ** 4 + ((y - centre[1]) / reach[1]) ** 4))
        if toe < e < rim:
            t = min(1, max(0, ((e - toe) / (rim - toe) - .5) * 2.6 + .5)); e += (toe + (rim - toe) * t * t * (3 - 2 * t) - e) * .92 * near
        e = max(e, floor * near)
        k = min(1, min(x - x0, x1 - x, y - y0, y1 - y) / 60); c = coarse(x, y); return c + (e - c) * k
    return dict(x0=x0, y0=y0, step=FINE, rows=[[round(h(x, y), 1) for x in range(x0, x1 + 1, FINE)] for y in range(y0, y1 + 1, FINE)])
twin = patch(-3300, -2700, 600, 1140, (-3030, 885), (130, 170), 38, 146, 33)
single = patch(-3240, -2580, -480, 180, (-2985, -155), (120, 110), 48, 122, 0)
def surface(p, x, y):
    u, v = (x - p['x0']) / FINE, (y - p['y0']) / FINE; i, j = int(u), int(v); a, b = u - i, v - j; r = p['rows']
    return (r[j][i] * (1 - a) + r[j][i + 1] * a) * (1 - b) + (r[j + 1][i] * (1 - a) + r[j + 1][i + 1] * a) * b
def drop(p, y, xs, top, foot): # where a fall at this y leaves the rim and lands
    col = [(x, surface(p, x, y)) for x in range(*xs)]
    a = max(x for x, h in col if h >= top); return a, min(x for x, h in col if h <= foot and x > a)
A0, A1 = drop(twin, 848, (-3120, -2900), 138, 44); L0, L1 = drop(twin, 818, (-3120, -2900), 138, 44); R0, R1 = drop(twin, 938, (-3120, -2900), 140, 44); S0, S1 = drop(single, -157, (-3100, -2850), 114, 54)
top = lambda p, x, y: round(surface(p, x, y) - 1, 1)
# each fall: where to start looking from, then (position along the cliff, height, width) from rim to foot
falls = [[A0 - 6, 848, top(twin, A0 - 4, 848), 7, 848, 102, 8, 840, 95, 9, 826, 89, 10, 820, 84, 10, 818, 41, 14], [R0 - 6, 938, top(twin, R0 - 4, 938), 7, 938, 90, 8, 938, 41, 10], [S0 - 6, -157, top(single, S0 - 4, -157), 7, -157, 51, 10]]
trace = {k: [T(*q) for q in v] for k, v in json.load(open(os.path.join(os.path.dirname(__file__), 'river.json'))).items() if k != 'about'}
way = lambda i: [T(p['lon'], p['lat']) for p in next(e for e in els if e['id'] == i)['geometry']]
xy = lambda q: [round(v, 1) for p in q for v in p]
join = (-2952, 846); down = [q for q in way(1152267959) if q[0] > -2945]; valley = way(39963836)
def cut(l, a, b): # part of a line between the points nearest a and b, in that direction
    g = LineString(l); u, v = g.project(Point(a)), g.project(Point(b)); f = [(g.project(Point(q)), tuple(q)) for q in l]
    return [g.interpolate(u).coords[0], *[q for d, q in sorted(f, reverse=u > v) if min(u, v) < d < max(u, v)], g.interpolate(v).coords[0]]
# Kharghar river: both waterfall streams meet beside the golf course, cross Central Park and run east past the plot
west = way(940795179); meet, leave = trace['park'][0], trace['golf_out'][0]
upper = down + cut(west, west[0], meet)[1:]
lower = cut(valley, (S1 + 40, -170), leave)
lower += cut(west, lower[-1], upper[-1])
mid = way(1080178670) + way(1080178775) + way(1080178774); mid = cut(mid, trace['park'][-1], mid[-1])
onto = lambda q: LineString(lower).interpolate(LineString(lower).project(Point(q))).coords[0]
river = [[7, *[v for q in [join] + upper for v in q]], [7, *[v for q in [(S1 - 2, -157), (S1 + 25, -166)] + lower for v in q]], [11, *[v for q in [upper[-1]] + trace['park'][1:-1] + mid for v in q]], [13, *[v for q in [mid[-1]] + trace['east'][1:] for v in q]],
    [4, *[v for q in trace['pond_a'][:-1] + [onto(trace['pond_a'][-1])] for v in q]], [4, *[v for q in trace['pond_b'][:-1] + [onto(trace['pond_b'][-1])] for v in q]], [4, *[v for q in [trace['stub'][0], onto(trace['stub'][1])] for v in q]]]
river = [[q[0], *[round(v, 1) for v in q[1:]]] for q in river]; flow = unary_union([LineString(list(zip(q[1::2], q[2::2]))).buffer(q[0] / 2 + 2) for q in river])
streams = [[5, *xy([q for q in way(1152273613) if q[0] < A0 - 25] + [(A0 - 6, 848)])], [5, *xy([q for q in way(1152273614) if q[0] < R0 - 25 and q[1] > 945] + [(R0 - 6, 938)])],
    [5, *xy([(L1 - 2, 818), (L1 + 14, 826), (join[0] - 14, 838), join])], [5, *xy([(R1 - 2, 938), (R1 + 12, 922), (-2972, 885), (join[0] - 6, 862), join])],
    [4, *xy([q for q in valley if -3300 < q[0] < S0 - 25] + [(S0 - 6, -157)])]]
print('drops m', [round(surface(p, a, y) - surface(p, b, y)) for p, a, b, y in ((twin, A0, L1, 830), (twin, R0, R1, 938), (single, S0, S1, -157))])

# The road along the south edge of the golf course is cut into the hill. Heights of the cut face were read off Street View (March 2026, and
# December 2021 for the track beyond the course): [metres along the road, height of the face]. It is a sheer rock wall where tall, a grassy bank where low.
hillroad = LineString(way(341997482)[::-1] + way(1061212417)[1:] + way(1151639958)[::-1][1:]); PAVED = 485
CUT = [(0, .5), (50, 1.8), (105, 2.5), (160, 2.4), (188, 5.5), (215, 7.5), (245, 7), (270, 6), (300, 4.5), (325, 3.4), (350, 5), (372, 5), (395, 2.6), (435, 1.1), (470, .7), (560, 1.3), (600, 3), (655, 2), (700, 4.5), (725, 4.5), (765, 3.4), (820, 2), (875, 3.5), (930, 2), (1010, .5)]
face_h = lambda d: float(np.interp(d, *zip(*CUT)))
def road_at(d, reach=14): # point on the road and the direction square to it, towards the hill
    p, a, b = (np.array(hillroad.interpolate(min(hillroad.length, max(0, q))).coords[0]) for q in (d, d - reach, d + reach)); t = (b - a) / np.hypot(*(b - a)); n = np.array([-t[1], t[0]])
    return p, n
if road_at(300)[1][1] > 0: _ra = road_at; road_at = lambda d, reach=14: (lambda p, n: (p, -n))(*_ra(d, reach))
in_grid = lambda p, x, y: p['x0'] <= x < p['x0'] + p['step'] * (len(p['rows'][0]) - 1) and p['y0'] <= y < p['y0'] + p['step'] * (len(p['rows']) - 1)
before = lambda x, y: surface(single, x, y) if in_grid(single, x, y) else coarse(x, y)
SD = np.arange(0, hillroad.length, 4.0); lvl = []
for d in SD: p, n = road_at(d); lvl.append(0 if d < 470 else before(*p) + .4 if d < 850 else max(before(*p), before(*(p + n * 8))) + .4)
G9 = np.exp(-(np.arange(-9, 10) / 4.5) ** 2); lvl = np.convolve(np.pad(lvl, 9, mode='edge'), G9 / G9.sum(), 'valid'); lvl[SD < 430] = 0; level = lambda d: float(np.interp(d, SD, lvl))
real = lambda x, y: elev(*back(x, y)) - 26
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (v - a) / (b - a))))
CX, CY, CS = (-2580, -1800), (-780, -120), 6
def slope(x, y, uphill=False): # hillside once the road is cut: a level shelf, the face, then the real slope above it
    q = Point(x, y); d = hillroad.project(q); p, n = road_at(d, 25); off = q.distance(hillroad) * (1 if np.dot((x - p[0], y - p[1]), n) > 0 else -1); c = coarse(x, y); L = level(d)
    if uphill: off = max(off, 14)
    if off < 14: v = (c if off < -18 or L < .3 else min(c, L - 1.2)) if off < 0 else (0 if L < .3 else L - 1.2)
    else: top = L + face_h(d); v = max(top, real(x, y) + (top - real(*(p + n * 14))) * (1 - smooth(14, 150, off)))
    return c + (v - c) * min(1, max(0, min(x - CX[0], CX[1] - x, y - CY[0], CY[1] - y)) / 60)
bench = dict(earth=1, x0=CX[0], y0=CY[0], step=CS, rows=[[round(slope(x, y), 1) for x in range(CX[0], CX[1] + 1, CS)] for y in range(CY[0], CY[1] + 1, CS)])
def drawn(x, y):
    if not in_grid(bench, x, y): return before(x, y)
    u, v = (x - CX[0]) / CS, (y - CY[0]) / CS; i, j = int(u), int(v); a, b = u - i, v - j; r = bench['rows']
    return (r[j][i] * (1 - a) + r[j][i + 1] * a) * (1 - b) + (r[j + 1][i] * (1 - a) + r[j + 1][i + 1] * a) * b
hillway = [] # every 4 m: x, y, direction to the hill, road level, face height, ground 14, 19 and 24 m in, ground 20 m out on the golf side
for d in SD:
    p, n = road_at(d); L, H = level(d), face_h(d); g = [max(L + H, slope(*(p + n * o), True) if in_grid(bench, *(p + n * o)) else before(*(p + n * o))) + .25 for o in (14, 19, 24)]
    hillway.append([round(float(v), 2) for v in (*p, *n, L, H, *g, 0 if L < .3 else drawn(*(p - n * 20)) + .1)])

# --- Geometry
tag = lambda e, k: e.get('tags', {}).get(k)
def poly(e):
    if e['type'] == 'way':
        g = e.get('geometry') or []
        if len(g) < 4 or (g[0]['lon'], g[0]['lat']) != (g[-1]['lon'], g[-1]['lat']): return None
        return Polygon([T(p['lon'], p['lat']) for p in g]).buffer(0)
    if e['type'] == 'relation':
        L = [LineString([T(p['lon'], p['lat']) for p in m['geometry']]) for m in e.get('members', []) if m.get('role') == 'outer' and len(m.get('geometry') or []) > 1]
        ps = list(polygonize(unary_union(L))) if L else []
        return unary_union(ps) if ps else None
line = lambda e: [T(p['lon'], p['lat']) for p in e['geometry']]
parts = lambda g: [] if g is None or g.is_empty else [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon']
frame = box(GX[0] + 60, GY[0] + 60, GX[1], GY[1]); town = Point(0, 0).buffer(2100); plot = box(W, SO, E, N)
def ring(p, tol, k=1):
    c = list(p.simplify(tol).exterior.coords)[:-1]
    if not p.exterior.is_ccw: c.reverse()
    return [round(v * k) / k if k > 1 else round(v) for q in c for v in q]

SC = json.load(open(os.path.join(os.path.dirname(__file__), 'schools.json'))); SC.pop('about')   # school grounds
landmarks = [ # screenshot pins; polygon and building emphasis come from the matching map feature
    ('Central Park', 'Park', T(73.06683, 19.05519), 'Central Park'), *[(f'Central Park, Sector {n}', 'Park', None, f'@park{n}') for n in (24, 25)], *[(f'Residential and commercial zone, Sector {n}', 'Zone', None, f'@drc{n}') for n in (24, 25)], ('Kharghar Valley Golf Course', 'Golf', T(73.06552, 19.05632), 'Kharghar Valley Golf Course'),
    ('ISKCON Temple', 'Temple', temple_xy(0, 0), '@iskcon'),
    ('Pandavkada Waterfalls', 'Waterfall', (-3035, 885), None), ('Driving Range Waterfall', 'Waterfall', (S0, -157), None), ('BD Somani International School', 'School', T(73.07789, 19.05700), None),
    ('Ramsheth Thakur Public School', 'School', T(73.07652, 19.05187), 'Ramsheth Thakur Public School'), ('Vishwajyot International School', 'School', tuple(SC['yard'][:2]), '@vishwajyot'),
    ('Sector 19 Playground', 'Park', T(73.07680, 19.05037), '@playground'), ('Children’s Park, Sector 19', 'Park', T(73.07655, 19.04838), '@children'),
    ('Sanjivani International School', 'School', T(73.08097, 19.04807), 'Sanjivani International School'), ('Tata Hospital (ACTREC)', 'Hospital', None, '@tata'), ('Bharat Petroleum CNG Station', 'Fuel', (-4, 54), None), ('Central Park metro station', 'Metro', T(73.07600, 19.05361), None)]
named = {}
for e in els:
    if tag(e, 'name') and not tag(e, 'highway'):
        p = poly(e)
        if p and not p.is_empty and p.area > named.get(tag(e, 'name'), Polygon()).area: named[tag(e, 'name')] = p
# Two places the client outlined on satellite imagery. The children's park is an unnamed park on the map;
# the playground is not mapped, but its outline is the street block around it, less the road width.
named['@children'] = poly(next(e for e in els if e['id'] == 363690211))
named['@iskcon'] = temple_land; named['@tata'] = campus
# Areas the client's sector plan marks as proposed. They are drawn only up to today's road edges.
SHEET = json.load(open(os.path.join(os.path.dirname(__file__), 'plan.json'))); CORNER = SHEET.pop('corner'); S23 = SHEET.pop('sector23'); SHEET.pop('about')
shape = lambda q: Polygon(list(zip(q[0][::2], q[0][1::2])), [list(zip(h[::2], h[1::2])) for h in q[1:]]).buffer(0)
sheet = {k: [Polygon(list(zip(q[0][::2], q[0][1::2])), [list(zip(h[::2], h[1::2])) for h in q[1:]]).buffer(0) for q in v] for k, v in SHEET.items()}
kerbs = unary_union([LineString(line(e)).buffer(8) for e in els if tag(e, 'highway') in ('primary', 'secondary', 'tertiary') and e['type'] == 'way' and len(e['geometry']) > 1])
for k in ('park24', 'park25', 'drc24', 'drc25'):
    named['@' + k] = max(parts(sheet[k][0].difference(kerbs)), key=lambda q: q.area); print(k, 'proposed,', round(named['@' + k].area / 1e4, 1), 'ha, kept', round(named['@' + k].area / sheet[k][0].area, 2))
streets = unary_union([LineString(line(e)) for e in els if tag(e, 'highway') and e['type'] == 'way' and len(e['geometry']) > 1 and tag(e, 'highway') not in ('footway', 'path')])
c = Point(T(73.07680, 19.05037)); named['@playground'] = next(p for p in polygonize(streets) if p.contains(c)).buffer(-6.5, join_style='mitre')
named['@vishwajyot'] = next(p for p in polygonize(streets) if p.contains(Point(-605, 40))).buffer(-6.5, join_style='mitre'); print('Vishwajyot block', round(named['@vishwajyot'].area))
assert 9000 < named['@playground'].area < 14000, named['@playground'].area
marks = []
for n, k, pos, src in landmarks:
    a = named.get(src) if src else None
    if pos is None: pos = tuple((a.centroid if k == 'Zone' else a.representative_point()).coords[0]) # proposed areas are measured to a point inside them
    if k == 'Golf': pin, pos = pos, tuple(course.representative_point().coords[0]) # label sits on the course; distance is to the entrance pin
    elif n == 'Central Park': pin, pos = pos, AMPH[:2] # label sits on the amphitheatre; distance is to the park pin
    else: pin = pos
    marks.append({'id': re.sub('[^a-z0-9]+', '-', n.lower()).strip('-'), 'name': n, 'kind': k, 'at': [round(pos[0]), round(pos[1]), round({'Pandavkada Waterfalls': 146, 'Driving Range Waterfall': 120}.get(n) or ground(*pos))], 'dist': round(math.hypot(*pin)), **({'proposed': True} if src and re.match('@(park|drc)', src) else {}), **({'ring': ring(max(parts(a), key=lambda q: q.area), 2)} if a else {})})

blds, B, amph, gone = [], [], [], []
for e in els:
    if not tag(e, 'building'): continue
    for p in parts(poly(e)):
        if p.area < 25 or not p.within(town) or p.buffer(-1).intersects(plot): continue
        if p.intersects(named['@park25']): continue   # temporary structures on the proposed park, per the client
        if p.centroid.distance(Point(AMPH[:2])) < 90: amph.append(p); continue   # mapped as solid buildings; replaced by the amphitheatre model
        if p.contains(Point(-373, 149)): gone.append('metro'); continue   # beside the metro station; removed at the client's request
        if p.area > 2000 and p.contains(Point(SC['yard'][0] - 20, SC['yard'][1] - 20)): SC['quad'] = ring(p, .4, 10); gone.append('school')   # drawn with its round courtyard; still listed so trees and roads avoid it
        if tag(e, 'name') == 'Bharat Petroleum' and p.distance(plot) < 80: gone.append('pump'); continue   # drawn as a model, src/three/fuelStation.ts
        if p.intersects(course.buffer(5)) or p.buffer(-2).intersects(temple_built): continue
        blds.append((e, p))
BG = json.load(open(os.path.join(os.path.dirname(__file__), 'bungalows.json')))   # rows of 2 to 3 storey houses marked by the client
poly2 = lambda r: Polygon(list(zip(r[::2], r[1::2])))
strips = [poly2(r) for r in BG['strips']]
for q in BG['houses']:
    p = poly2(q['ring'])
    if not any(p.intersects(o) and p.intersection(o).area > 4 for _, o in blds): blds.append(({'type': 'traced', 'id': 0, 'tags': {}, 'red': q['red']}, p))
    else: print('traced house overlaps a mapped one', q['ring'][:2])
print('buildings touching the river', [(e['id'], round(p.area), round(p.centroid.x), round(p.centroid.y), round(p.intersection(flow).area)) for e, p in blds if p.intersects(flow)], 'nearest to plot', round(flow.distance(plot)), 'm; lengths', [round(LineString(list(zip(q[1::2], q[2::2]))).length) for q in river])
tree = STRtree([p for e, p in blds if e["type"] != "traced"])
for i, (e, p) in enumerate(blds):
    c = p.representative_point(); a = p.area; r = (abs(math.sin(c.x * 12.9898 + c.y * 78.233)) * 43758.5453) % 1
    near = len(tree.query(c.buffer(35)))
    lv = tag(e, 'building:levels'); kind = tag(e, 'building'); school = kind == 'school' or any(m['kind'] == 'School' and 'ring' in m and Polygon(list(zip(m['ring'][::2], m['ring'][1::2]))).buffer(2).contains(c) for m in marks)
    if kind == 'transportation': continue
    if lv and lv.replace('.', '').isdigit(): h = float(lv) * 3.1 + 1
    elif 'Petrol' in (tag(e, 'name') or ''): h = 6   # single-storey fuel station, seen on satellite
    elif school: h = 14
    elif kind in ('temple', 'church', 'industrial', 'warehouse', 'shed', 'roof'): h = 7
    elif near >= 9: h = 6.5 + r * 6          # old village core: tightly packed low houses
    elif a < 90: h = 4 + r * 4
    elif a < 260: h = 13 + r * 9
    elif a < 700: h = 20 + r * 20
    elif a < 1600: h = 24 + r * 24
    else: h = 13
    low = e['type'] == 'traced' or any(p.intersection(s).area > .05 * a for s in strips)
    if low: h = 7 if a < 70 or r < .35 else 10   # two floors, or three with the top one set back
    red = e.get('red') or low and any(math.dist(q, (p.centroid.x, p.centroid.y)) < 4 for q in BG['red'])
    if 'quad' in SC and SC['quad'] == ring(p, .4, 10): continue
    B.append([round(h), (3 if red else 2) if low else 1 if school else 0, *ring(p, 0.4 if c.distance(plot) < 500 else 1.2, 10 if c.distance(plot) < 500 else 1)])
bd = next(m for m in marks if m['name'].startswith('BD Somani')); q = Point(bd['at'][:2])
j = min(range(len(B)), key=lambda i: Polygon(list(zip(B[i][2::2], B[i][3::2]))).distance(q)); print('BD Somani building at', round(Polygon(list(zip(B[j][2::2], B[j][3::2]))).distance(q)), 'm'); B[j][1] = 1

WID = {'motorway': 14, 'trunk': 14, 'primary': 10.5, 'secondary': 9, 'tertiary': 8.5, 'residential': 7, 'unclassified': 7, 'living_street': 5}
roads, rl = [], []
for e in els:
    w = WID.get(tag(e, 'highway'));
    if not w or e['type'] != 'way': continue
    g = LineString(line(e)).intersection(frame)
    for l in ([g] if g.geom_type == 'LineString' else getattr(g, 'geoms', [])):
        if l.length < 8 or ground(*l.interpolate(.5, normalized=True).coords[0]) > 4: continue
        m = l.interpolate(.5, normalized=True)
        if w <= 7 and m.distance(plot) > 2100: continue
        on = [i for i, c in enumerate(corners) if l.distance(Point(c)) < .2]
        ww = {(2, 3): 15, (1, 2): 15, (0, 1): 11, (0, 3): 11}.get(tuple(on), w) if m.distance(plot.exterior) < 1.5 else w
        s = l.simplify(.3 if m.distance(plot) < 600 else 2); k = 10 if m.distance(plot) < 600 else 1
        roads.append([ww, *[round(v * k) / k if k > 1 else round(v) for q in s.coords for v in q]]); rl.append(s.buffer(ww / 2 + 1.5))
rail = []
for e in els:
    if tag(e, 'railway') == 'subway' and e['type'] == 'way':
        g = LineString(line(e)).intersection(frame)
        for l in ([g] if g.geom_type == 'LineString' else getattr(g, 'geoms', [])):
            if l.length > 20: rail.append([round(v, 1) for q in l.simplify(.5).coords for v in q])
stations = [ring(p, 1) for e in els if tag(e, 'building') == 'transportation' for p in parts(poly(e)) if p.area > 900]

def areas(pick, tol, amin=300, extra=[]):
    u = unary_union([p for e in els if pick(e) for p in parts(poly(e))] + extra).intersection(frame)
    return [ring(p, tol) for p in parts(u) if p.area > amin], u
# Central Park, traced from the client's satellite photo: the mapped pond is replaced by the outline seen there
CP = json.load(open(os.path.join(os.path.dirname(__file__), 'park.json'))); CP.pop('about'); pond = shape([CP.pop('pond')])
water, wu = areas(lambda e: tag(e, 'natural') == 'water' or 'water_hazard' in (tag(e, 'golf') or ''), 3)
wu = unary_union([p for p in parts(wu) if not p.intersects(pond)] + [pond]); water = [ring(p, 3) for p in parts(wu) if p.area > 300 and not p.intersects(pond)] + [ring(pond, .5)]
wet, wetu = areas(lambda e: tag(e, 'natural') == 'wetland', 6, 2000)
park, pu = areas(lambda e: tag(e, 'leisure') in ('park', 'pitch', 'garden') or tag(e, 'landuse') == 'recreation_ground', 2, extra=[named['@playground']])
open_, _ = areas(lambda e: tag(e, 'landuse') in ('grass', 'greenfield', 'brownfield', 'construction', 'meadow') or tag(e, 'natural') in ('scrub', 'grassland'), 4, 3000)
golf, gu = areas(lambda e: tag(e, 'leisure') == 'golf_course', 3)
sand, su = areas(lambda e: tag(e, 'golf') == 'bunker', 1, 40)
paths = [[*map(round, (v for q in LineString(line(e)).simplify(1).coords for v in q))] for e in els if tag(e, 'highway') in ('footway', 'path', 'pedestrian') and e['type'] == 'way' and len(e['geometry']) > 1 and LineString(line(e)).length > 25 and LineString(line(e)).intersects(pu)]

def solid(p): # cut a shape with holes into plain pieces
    if not p.interiors: return [p]
    x = p.interiors[0].centroid.x; x0, y0, x1, y1 = p.bounds
    return [r for h in (box(x0 - 1, y0 - 1, x, y1 + 1), box(x, y0 - 1, x1 + 1, y1 + 1)) for q in parts(p.intersection(h)) for r in solid(q)]
# The corner beside the metro station comes from the finer tracing; the rest of both parks from the general one
fine = shape([CORNER['area']]).intersection(named['@park25'])
paving = unary_union([q.intersection(named[f'@park{n}']).difference(fine) for n in (24, 25) for q in sheet[f'park{n}_paths']] + [shape(q).intersection(fine) for q in CORNER['paths']])
walks = [ring(r, .4, 2) for c in parts(paving) for r in solid(c) if r.area > 4]
corner = {k: CORNER[k] for k in ('tiers', 'stage', 'round', 'gate')}; seats = unary_union([shape([q]) for q in CORNER['tiers'] + [CORNER['stage']]])

# --- Trees: positions are illustrative, kept to parks, golf rough, road edges and mangrove, clear of buildings and roads
rng = np.random.default_rng(7); block = STRtree([p.buffer(2.5) for _, p in blds] + [p.buffer(4) for p in amph] + [Point(AMPH[:2]).buffer(29), box(-28, 33, 29, 79)] + rl + parts(wu) + [q.buffer(1) for q in parts(su)] + [temple_land, course.exterior.buffer(4), flow.buffer(3)] + [q.buffer(2) for q in parts(paving)] + [seats.buffer(5), Point(CORNER['round']).buffer(26)] + [box(c.x - 100, c.y - 42, c.x + 100, c.y + 42) for c in (named['@drc24'].centroid, named['@drc25'].centroid)]); trees = []; pines = []
ok = lambda x, y: not plot.buffer(9).contains(Point(x, y)) and not any(g.contains(Point(x, y)) for g in block.geometries.take(block.query(Point(x, y))))
def fill(u, n, to=trees):
    x0, y0, x1, y1 = u.bounds; k = 0
    for _ in range(n * 40):
        if k >= n: break
        x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
        if u.contains(Point(x, y)) and ok(x, y): to.append([round(x), round(y)]); k += 1
near = Point(0, 0).buffer(330); fill(near, 230); fill(pu.intersection(Point(0, 0).buffer(1900)), 520); fill(gu, 620, pines); fill(wetu.intersection(Point(0, 0).buffer(1900)), 260); fill(town.difference(near).difference(course), 420)

for q in CORNER['lines']: # avenue planting along the corner's walks
    l = LineString(list(zip(q[1::2], q[2::2])))
    for d in np.arange(8, l.length, 15):
        a, b = l.interpolate(d), l.interpolate(d + 1); k = math.hypot(b.x - a.x, b.y - a.y) or 1
        for s in (1, -1):
            x, y = a.x - (b.y - a.y) / k * s * (q[0] + 4.5), a.y + (b.x - a.x) / k * s * (q[0] + 4.5)
            if fine.buffer(-4).contains(Point(x, y)) and ok(x, y) and all(math.hypot(x - u, y - v) > 7 for u, v in trees): trees.append([round(x), round(y)])
# Sector 23, from the sector plan: concreted C+R (commercial + residential) plots, and the part of Central Park between them
tarmac = unary_union(rl); plots = unary_union([shape([q]) for q in S23['cr']]).difference(tarmac)
assert len(amph) == 4 and sorted(gone) == ['metro', 'pump', 'school'], (len(amph), gone)
strip = max(parts(shape(S23['part']).buffer(7).difference(tarmac).difference(plots.buffer(1.5)).difference(temple_land)), key=lambda q: q.area)
concrete = [ring(r, .4, 2) for c in parts(plots) for r in solid(c) if r.area > 60]; park.append(ring(strip, .5))
next(m for m in marks if m['id'] == 'central-park')['more'] = ring(strip, .5)
trees = [t for t in trees if not plots.buffer(3).contains(Point(t))]; fill(strip.buffer(-5), 55, trees)
print('C+R plots', round(plots.area / 1e4, 1), 'ha; part Central Park', round(strip.area / 1e4, 1), 'ha')
# Central Park walks and planting: trees come from the photo's canopy, cleared off walks, water, roads and structures
cpark = shape([next(m for m in marks if m['id'] == 'central-park')['ring']]); paved = unary_union([shape([q]) for q in CP['plaza']] + [Point(CP['hall']).buffer(47), Point(CP['fountain']).buffer(22)])
inside = lambda q: LineString(list(zip(q[::2], q[1::2]))).intersection(cpark).length > 10
trails = [[round(v, 1) for q in l.coords for v in q] for w in paths if inside(w) for g in [LineString(list(zip(w[::2], w[1::2]))).difference(paved)] for l in getattr(g, 'geoms', [g]) if l.length > 12]
paths = [w for w in paths if not inside(w)]; trees = [t for t in trees if not cpark.contains(Point(t))]
keep = cpark.buffer(12).difference(unary_union([tarmac, pond.buffer(2), flow.buffer(2), paved.buffer(2), Point(AMPH[:2]).buffer(29), Point(CP['play']).buffer(10), Point(CP['round']).buffer(11)] + [p.buffer(3) for p in amph] + [Point(k).buffer(7) for k in CP['kiosks']] + [LineString(list(zip(q[::2], q[1::2]))).buffer(4.2) for q in trails]))
from shapely.prepared import prep
ready = prep(keep); CP['trees'], CP['scrub'] = [[t for t in CP[k] if ready.contains(Point(t))] for k in ('trees', 'scrub')]; CP['trails'] = trails
print('Central Park: trees', len(CP['trees']), 'scrub', len(CP['scrub']), 'walks', len(trails))
# School grounds: courts and pitches stay clear, trees stand where the photo shows them
poly3 = lambda r: Polygon(list(zip(r[::2], r[1::2]))).buffer(0); SC['courts'] = [ring(poly(next(e for e in els if e['id'] == n)), .1, 10) for n in (342022606, 342022607, 342022612)]
yards = unary_union([poly3(SC[k]) for k in ('turf', 'sand', 'apron')] + [poly3(q).buffer(1) for q in SC['courts']]); solidb = unary_union([p for _, p in blds if p.distance(yards) < 150]).buffer(1.5)
trees = [t for t in trees if not yards.buffer(3).contains(Point(t)) and not named['@vishwajyot'].contains(Point(t))] + [t for t in SC.pop('trees') if not yards.buffer(.5).union(solidb).union(tarmac).contains(Point(t))]
# Hospital campus: the traced buildings take the place of the few mapped ones, so the others keep their colours
land = max(parts(campus.difference(tarmac)), key=lambda q: q.area); HO['ring'] = ring(land, .5)
YARD = box(-960, 660, -735, 990) # north of Central Park Road: temporary sheds for building material, since removed (client)
stale = [i for i, q in enumerate(B) if YARD.contains(flatpoly(q[2:]).centroid)]; assert len(stale) == 8, stale
bare = [r for r in open_ if YARD.buffer(20).contains(flatpoly(r))]; assert len(bare) == 1; open_.remove(bare[0]); park.append(bare[0])
sow = np.random.default_rng(23); lot = flatpoly(bare[0]).buffer(-8); trees += [[round(x), round(y)] for x, y in zip(sow.uniform(-859, -745, 26), sow.uniform(647, 985, 26)) if lot.contains(Point(x, y))]
EAST = box(1050, -1720, 1900, -820) # block across the creek, left without buildings at the client's request
across = [i for i, q in enumerate(B) if EAST.contains(flatpoly(q[2:]).centroid)]; print('across the creek:', len(across), 'buildings left out')
slots = sorted(stale + [i for i, q in enumerate(B) if campus.contains(flatpoly(q[2:]).centroid)]); blocks = [[h, 4 if k == 'r' else 5, *ring(flatpoly(q), .1, 10)] for h, k, *q in HO.pop('buildings')]   # ring() turns outlines anticlockwise, so walls face out
print('hospital:', len(slots), 'mapped buildings and yard sheds make way for', len(blocks)); assert len(slots) <= len(blocks)
for i, q in zip(slots, blocks): B[i] = q
B += blocks[len(slots):]
for i in sorted(across, reverse=True): # the last building moves into the gap, so the rest keep their colours
    q = B.pop()
    if i < len(B): B[i] = q
shut = unary_union([flatpoly(q[2:]).buffer(2) for q in blocks] + [flatpoly(q).buffer(1) for q in HO['courts'] + [HO['field'], HO['lawn']]] + [LineString(list(zip(q[::2], q[1::2]))).buffer(4.5) for q in HO['drives']])
trees = [t for t in trees if not campus.contains(Point(t))] + [t for t in HO.pop('trees') if land.buffer(-4).contains(Point(t)) and not shut.contains(Point(t))]
next(m for m in marks if m['kind'] == 'Hospital')['ring'] = HO['ring']
bush = [] # hillside greenery around the falls, kept off rock and water
wetline = unary_union([LineString(list(zip(q[1::2], q[2::2]))).buffer(14) for q in streams + river] + [box(q[0], min(q[1::3]) - 12, q[0] + 60, max(q[1::3]) + 12) for q in falls])
for p, n in ((twin, 520), (single, 480)):
    x1, y1 = p['x0'] + FINE * (len(p['rows'][0]) - 2), p['y0'] + FINE * (len(p['rows']) - 2)
    for _ in range(n):
        x, y = rng.uniform(p['x0'], x1), rng.uniform(p['y0'], y1); h = surface(p, x, y)
        if h > 4 and max(abs(surface(p, x + 5 if x + 5 < x1 else x, y) - h), abs(surface(p, x, y + 5 if y + 5 < y1 else y) - h)) < 3.6 and not wetline.contains(Point(x, y)) and not course.buffer(10).contains(Point(x, y)): bush.append([round(x), round(y)])
spread = 0
while spread < 900: # thinner cover over the other hills, so the falls do not sit in an isolated patch of green
    x, y = rng.uniform(-4000, -2300), rng.uniform(-2400, 2400)
    if ground(x, y) > 14 and not any(p['x0'] <= x <= p['x0'] + FINE * (len(p['rows'][0]) - 1) and p['y0'] <= y <= p['y0'] + FINE * (len(p['rows']) - 1) for p in (twin, single)) and not course.buffer(20).contains(Point(x, y)): bush.append([round(x), round(y)]); spread += 1
for _ in range(620): # woodland on the slope above the road
    x, y = rng.uniform(-2740, -2000), rng.uniform(-680, -230)
    if drawn(x, y) > 6 and not wetline.contains(Point(x, y)) and hillroad.distance(Point(x, y)) > 14 and not course.buffer(12).contains(Point(x, y)): bush.append([round(x), round(y)])
bush = [q for q in bush if hillroad.distance(Point(q)) > 15]
roads = [q for q in roads if not LineString(list(zip(q[1::2], q[2::2]))).within(hillroad.buffer(5))] # drawn with its cut instead
roads = [q for q in roads if q[0] > 7 or not EAST.contains(LineString(list(zip(q[1::2], q[2::2]))))] # inner lanes of the cleared block
bank = next(p for p in parts(EAST.difference(wu)) if p.contains(Point(1450, -1350))) # the block's own side of the creek: no trees or ground patches either
trees = [t for t in trees if not bank.contains(Point(t))]; open_, park = ([r for r in l if not EAST.contains(flatpoly(r))] for l in (open_, park))
out = dict(source='Map data (c) OpenStreetMap contributors, ODbL. Building heights estimated where the map has none.', hills=dict(x0=GX[0], y0=GY[0], step=STEP, rows=hills), patches=[twin, single, bench], falls=falls, streams=streams, hillway=hillway, hospital=HO, river=river, walks=walks, corner=corner, bush=bush, buildings=B, roads=roads, paths=paths, rail=rail, stations=stations, water=water, wetland=wet, park=park, concrete=concrete, open=open_, golf=golf, sand=sand, trees=trees, pines=pines, schools=SC, centralPark=CP, amph=[AMPH[0], AMPH[1], round(AMPH[2], 4)], temple=[round(TA[0], 1), round(TA[1], 1), round(TANG, 4)])
json.dump(marks, open(os.path.join(ROOT, 'src/data/landmarks.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
f = os.path.join(ROOT, 'public/data/surroundings.json'); json.dump(out, open(f, 'w'), separators=(',', ':'))
print({k: len(v) for k, v in out.items() if isinstance(v, list)}, 'hill max', max(map(max, hills)), os.path.getsize(f) // 1024, 'KB')
for m in marks: print(m['name'], m['at'], m['dist'], 'm', 'ring' in m)
if len(sys.argv) > 2:
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    fig, ax = plt.subplots(1, 2, figsize=(20, 10))
    for a, r in zip(ax, (3500, 420)):
        for rs, c in ((golf, '#9c6'), (park, '#7b5'), (wet, '#796'), (water, '#48b'), (sand, '#fd9')):
            for q in rs: a.fill(q[::2], q[1::2], color=c)
        for q in roads: a.plot(q[1::2], q[2::2], '-', color='.4', lw=q[0] / (12 if r > 1000 else 2))
        for q in rail: a.plot(q[::2], q[1::2], 'm-', lw=1)
        for q in B: a.fill(q[2::2], q[3::2], color='#c40' if q[1] else '#c96')
        a.plot([t[0] for t in trees], [t[1] for t in trees], 'g.', ms=1); a.fill(xs, ys, 'r')
        for m in marks: a.plot(*m['at'][:2], 'b^'); a.text(*m['at'][:2], m['name'], fontsize=8, clip_on=True)
        a.set_xlim(-r, r); a.set_ylim(-r, r); a.set_aspect('equal')
    ax[0].contour(range(GX[0], GX[0] + STEP * len(hills[0]), STEP), range(GY[0], GY[1] + 1, STEP), hills, 8, linewidths=.6)
    plt.tight_layout(); plt.savefig(sys.argv[2], dpi=70)
