"""Lays out the Children's Park, Sector 19, from garden.json. Run after build.py and station.py: python tools/osm/garden.py
Safe to run again: it replaces its own work. The path along the fence and the trees are illustrative; trees keep off every path, lawn and structure."""
import json, math, os
import numpy as np
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from shapely.prepared import prep
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..')
M = json.load(open(os.path.join(HERE, 'garden.json'))); F = os.path.join(ROOT, 'public/data/surroundings.json'); d = json.load(open(F))
mark = next(m for m in json.load(open(os.path.join(ROOT, 'src/data/landmarks.json'))) if m['id'] == 'children-s-park-sector-19'); park = Polygon(list(zip(mark['ring'][::2], mark['ring'][1::2])))
flat = lambda q: [round(float(v), 1) for p in q for v in p]
def soft(q, r=1): return Polygon(q).buffer(-r).buffer(2 * r).buffer(-r).simplify(.12)
def curve(q):
    for _ in range(3): q = [q[0]] + [[a[k] * (1 - t) + b[k] * t for k in (0, 1)] for a, b in zip(q, q[1:]) for t in (.25, .75)] + [q[-1]]
    return list(LineString(q).simplify(.08).coords)
plaza, play, lawns = soft(M['plaza'], .5), soft(M['play']), [soft(q) for q in M['lawns']]
walk = list(park.buffer(-M['edge'] - 3).buffer(3).exterior.simplify(.08).coords); paths = [curve(q) for q in M['paths']]
ring = lambda q: flat(q.exterior.coords[:-1])
d['garden'] = dict(plaza=ring(plaza), play=ring(play), lawns=[ring(q) for q in lawns], walk=flat(walk + walk[1:2]), paths=[flat(q) for q in paths], **{k: M[k] for k in ('pond', 'stage', 'shelters', 'gazebo', 'tower', 'swings', 'climber')})
spots = [Point(q[:2]).buffer(max(q[2:4]) / 2 + 2.2) for q in M['shelters']] + [Point(M['gazebo'][:2]).buffer(M['gazebo'][2] + 2), Point(M['stage']).buffer(12)]
free = park.buffer(-1.8).difference(unary_union([plaza.buffer(1.4), play.buffer(1), *[q.buffer(1) for q in lawns], LineString(walk).buffer(2.1), *[LineString(q).buffer(2.1) for q in paths], *spots])); ok = prep(free)
new, rng = [], np.random.default_rng(7); x0, y0, x1, y1 = park.bounds
for x, y in zip(rng.uniform(x0, x1, 9000).round(), rng.uniform(y0, y1, 9000).round()):
    if ok.contains(Point(x, y)) and all(math.hypot(x - u, y - v) >= 5.4 for u, v in new): new.append([int(x), int(y)])
d['trees'] = [t for t in d['trees'] if not park.contains(Point(t))] + new
json.dump(d, open(F, 'w'), separators=(',', ':'), ensure_ascii=False); print('trees', len(new), 'walk', round(LineString(walk).length), 'm')
