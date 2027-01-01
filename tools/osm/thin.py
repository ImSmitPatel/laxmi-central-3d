"""Spaces out the small, low buildings so the map reads lighter and loads faster. Run last, after build.py and station.py: python tools/osm/thin.py
Safe to run again: buildings already spaced out are left alone. Towers, schools, the hospital, the client's bungalow rows and the site's own neighbours always stay."""
import json, math, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
GAP, AREA, HEIGHT, NEAR = 28, 260, 12, 250   # metres between small buildings, largest footprint and height that count as small, radius kept whole
FILES = [os.path.join(ROOT, 'public/data', n) for n in ('surroundings.json', 'station.json')]
data = [json.load(open(f)) for f in FILES]
def look(q):
    r = list(zip(q[2::2], q[3::2])); a = abs(sum(x * v - u * y for (x, y), (u, v) in zip(r, r[1:] + r[:1]))) / 2
    return sum(x for x, _ in r) / len(r), sum(y for _, y in r) / len(r), a
small = []
for f, d in enumerate(data):
    for i, q in enumerate(d['buildings']):
        x, y, a = look(q)
        if q[1] == 0 and q[0] <= HEIGHT and a < AREA and math.hypot(x, y) > NEAR: small.append((-a, x, y, f, i))
kept, drop = [], [set(), set()]
for _, x, y, f, i in sorted(small):   # larger ones first
    if any((x - u) ** 2 + (y - v) ** 2 < GAP ** 2 for u, v in kept): drop[f].add(i)
    else: kept.append((x, y))
for f, d in enumerate(data):
    B = d['buildings']; size = len(B) - len(drop[f]); free = sorted(i for i in drop[f] if i < size); tail = [i for i in range(size, len(B)) if i not in drop[f]]
    for i in sorted(tail, key=lambda i: B[i][1] <= 3):   # colours follow the position in the list, so only the last few move into the gaps; hospital blocks keep their shade
        k = next((k for k in free if B[i][1] <= 3 or k % 3 == i % 3)); free.remove(k); B[k] = B[i]
    print(os.path.basename(FILES[f]), len(B), '->', size, 'buildings'); del B[size:]
    json.dump(d, open(FILES[f], 'w'), separators=(',', ':'), ensure_ascii=False)
print('small buildings', len(small), '->', len(kept))
