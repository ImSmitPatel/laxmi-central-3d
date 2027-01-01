"""Lines the walks of Central Park, Sector 24 with trees, spaced like the Sector 25 side. Run after build.py and station.py: python tools/osm/avenue.py
Safe to run again: a spot that already has a tree nearby is skipped. Positions are illustrative."""
import json, os
import numpy as np
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from shapely.prepared import prep
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
STEP, OFF, APART = 15, 4.5, 7   # metres between trees, from the edge of the walk, and the least gap to another tree: as in build.py
F = os.path.join(ROOT, 'public/data/surroundings.json'); d = json.load(open(F)); marks = {m['id']: m for m in json.load(open(os.path.join(ROOT, 'src/data/landmarks.json')))}
pts = lambda q, i=0: list(zip(q[i::2], q[i + 1::2])); area = lambda q: Polygon(pts(q)).buffer(0)
park = area(marks['central-park-sector-24']['ring'])
walks = unary_union([area(q).buffer(.3) for q in d['walks']]).intersection(park.buffer(5))
shut = unary_union([walks.buffer(3)] + [area(q).buffer(3) for q in d['water']] + [LineString(pts(q, 1)).buffer(q[0] / 2 + 4) for q in d['roads']] + [LineString(pts(q)).buffer(7) for q in d['rail']]
    + [area(q).buffer(3) for q in d['stations']] + [area(marks[f'residential-and-commercial-zone-sector-{n}']['ring']).buffer(3) for n in (24, 25)])
free = prep(park.buffer(-3).difference(shut)); trees = d['trees']; was = len(trees)
edge = walks.buffer(OFF).simplify(.5)
for p in getattr(edge, 'geoms', [edge]):
    for ring in (p.exterior, *p.interiors):
        for s in np.arange(STEP / 2, ring.length, STEP):
            q = ring.interpolate(s)
            if free.contains(q) and all((q.x - x) ** 2 + (q.y - y) ** 2 > APART ** 2 for x, y in trees): trees.append([round(q.x), round(q.y)])
json.dump(d, open(F, 'w'), separators=(',', ':'), ensure_ascii=False)
print('trees along the Sector 24 walks', len(trees) - was)
