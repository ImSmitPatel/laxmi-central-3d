"""Draws the highway east of the airport as two plain carriageways and cuts short the one beside it, as the client marked. Run after airport.py: python tools/osm/highways.py
Needs shapely. Safe to run again: pieces already changed are skipped."""
import json, os
from shapely.geometry import LineString, box

F = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public/data/airport.json'); d = json.load(open(F)); before = len(d['roads'])
# Pieces are named by first point, last point and number of points, in site metres
key = lambda r: (*r[1:3], *r[-2:], len(r) // 2)
# Carriageways, slip roads and service roads that ran side by side, and the middle line of the plain pair that replaces them
SIDE_BY_SIDE = {(1696, -7634, 1955, -7153, 4), (1712, -7624, 1955, -7153, 3), (1980, -7164, 1717, -7642, 4), (1980, -7164, 1736, -7632, 3), (1955, -7153, 2229, -6646, 3), (2264, -6628, 1980, -7164, 3), (2229, -6646, 2658, -5498, 8), (2229, -6646, 2658, -5498, 13), (2682, -5501, 2264, -6628, 10), (2682, -5501, 2264, -6628, 10), (2658, -5498, 2669, -5355, 2), (2669, -5355, 3058, -4044, 8), (2669, -5355, 3058, -4044, 10), (2694, -5357, 2682, -5501, 2), (3077, -4051, 2694, -5357, 6), (3077, -4051, 2694, -5357, 9), (1850, -7259, 1897, -7195, 3), (1868, -7181, 1897, -7195, 5), (1897, -7195, 2263, -6564, 5), (2290, -6584, 1968, -7259, 6), (2654, -5316, 2673, -5244, 2), (2999, -4305, 2987, -4301, 2), (2482, -6156, 2710, -4836, 10), (2700, -5503, 2558, -6084, 8), (2710, -4836, 2701, -5472, 6)}
MIDDLE = [(3067.5, -4047.5), (3005, -4200), (2822, -4650), (2742, -4850), (2706, -5015), (2682, -5355), (2670, -5500), (2643, -5806), (2608, -5945), (2544, -6080), (2448, -6250), (2344, -6446), (2247, -6637), (2138, -6830), (1968, -7158), (1706, -7638)]
pair = [[14, *[round(v) for p in LineString(MIDDLE).offset_curve(o, join_style=2).coords for v in p]] for o in (10.5, -10.5)]
# The highway further east and the cross road that led to it keep a short piece, up to a limit (axis, smallest y or largest x)
SLIPS = {(3495, -4860, 3475, -4478, 5), (3491, -4474, 3508, -4858, 5)}
CUT = {(3600, -5461, 3252, -3461, 14): (1, -4155), (3269, -3453, 3600, -5426, 14): (1, -4155), (3567, -5443, 2700, -5503, 4): (0, 3140), (2701, -5472, 3554, -5426, 5): (0, 3140)}
out = []
for r in d['roads']:
    if key(r) in SIDE_BY_SIDE | SLIPS or r in pair: continue
    if key(r) in CUT:
        axis, limit = CUT[key(r)]; area = box(-1e5, limit, 1e5, 1e5) if axis else box(-1e5, -1e5, limit, 1e5)
        r = [r[0], *[round(v) for p in LineString(list(zip(r[1::2], r[2::2]))).intersection(area).coords for v in p]]
    out.append(r)
d['roads'] = out + pair
json.dump(d, open(F, 'w'), separators=(',', ':'), ensure_ascii=False); print('roads', before, '->', len(d['roads']))
