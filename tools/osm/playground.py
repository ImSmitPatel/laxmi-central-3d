"""Lays out the Sector 19 Playground from the client's marked photo. Run after build.py and station.py: python tools/osm/playground.py
Safe to run again: it replaces its own work. Trees are illustrative, kept off the paths, courts and building."""
import json, math, os
import numpy as np
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from shapely.prepared import prep
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..')
M = json.load(open(os.path.join(HERE, 'playground.json'))); F = os.path.join(ROOT, 'public/data/surroundings.json'); d = json.load(open(F))
mark = next(m for m in json.load(open(os.path.join(ROOT, 'src/data/landmarks.json'))) if m['id'] == 'sector-19-playground'); park = Polygon(list(zip(mark['ring'][::2], mark['ring'][1::2])))
A, B = [], []
for (u, v), (x, y) in M['fit']: A += [[u, v, 1, 0], [-v, u, 0, 1]]; B += [x, y]
a, b, c, e = np.linalg.lstsq(np.array(A, float), np.array(B, float), rcond=None)[0]
site = lambda q: [(a * u + b * v + c, b * u - a * v + e) for u, v in q]; flat = lambda q: [round(float(v), 1) for p in q for v in p]
inside = park.buffer(-3.8)
def smooth(p, r=3): return p.buffer(r).buffer(-2 * r).buffer(r).simplify(.25)
jog = smooth(Polygon(site(M['jog'])).buffer(0).intersection(inside)); loop = list(jog.exterior.coords)
block = Polygon(site(M['block'])).intersection(park.buffer(-2.5)); plot = park.buffer(-2).difference(jog.buffer(1.5)).intersection(block.buffer(9))
plot = max(getattr(plot, 'geoms', [plot]), key=lambda q: q.area).simplify(.3)
S = M['skate']; oval = S['line']
for _ in range(3): oval = [[p[k] * (1 - t) + q[k] * t for k in (0, 1)] for p, q in zip(oval, oval[1:] + oval[:1]) for t in (.25, .75)]   # rounds the corners
oval = site(oval); oval = list(Polygon(oval).simplify(.05).exterior.coords)
courts = {k: site(M[k]) for k in ('multi', 'pickle', 'badminton', 'volley')}; play = smooth(Polygon(site(M['play'])).buffer(0).intersection(jog.buffer(-2.2)), 1.5)
ring = Polygon(oval)
# loops run one point past their start, so the strip closes without a notch
d['playground'] = dict(jog=flat(loop + loop[1:2]), play=flat(play.exterior.coords[:-1]), skate=dict(w=S['width'], line=flat(oval + oval[1:2])), games={k: flat([q]) for k, q in zip(M['games'], site(M['games'].values()))}, block=flat(block.exterior.coords[:-1]), plot=flat(plot.exterior.coords[:-1]), **{k: flat(q) for k, q in courts.items()})
hard = unary_union([LineString(loop).buffer(2.6), LineString(oval).buffer(S['width'] / 2 + 1.6), block.buffer(3.4)] + [Polygon(q).buffer(3.2) for q in courts.values()])
free = prep(park.buffer(-3).difference(hard)); wood = prep(park.buffer(-3).difference(hard).difference(ring).difference(play).difference(block.buffer(9)))
new = [p for p in site(M['trees']) if free.contains(Point(p))]; rng = np.random.default_rng(19); x0, y0, x1, y1 = park.bounds
for x, y in zip(rng.uniform(x0, x1, 9000), rng.uniform(y0, y1, 9000)):
    if wood.contains(Point(x, y)) and all(math.hypot(x - u, y - v) > 7.6 for u, v in new): new.append((x, y))
new = [t for t in ([round(float(x)), round(float(y))] for x, y in new) if free.contains(Point(t))]
d['trees'] = [t for t in d['trees'] if not park.contains(Point(t))] + new
json.dump(d, open(F, 'w'), separators=(',', ':'), ensure_ascii=False)
size = lambda q: [round(math.dist(q[i], q[i + 1]), 1) for i in (0, 1)]
print({k: size(q) for k, q in courts.items()}, 'joggers path', round(jog.length), 'm; trees', len(new))
