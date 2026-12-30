"""Extracts web-ready floor geometry from the architect's DXF.

    python tools/cad/extract.py            (needs: ezdxf shapely numpy)

Writes src/data/plans.json. Every plan is moved into one building coordinate
system by aligning the staircase core, which is drawn identically on all levels.
Units are metres; +x = east (15 m road), +y = north (Central Park side).
Apartment areas are deliberately NOT exported.
"""
import json, math, re, sys
from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context
from pathlib import Path
import ezdxf, numpy as np, shapely, shapely.affinity
from ezdxf import path as epath, bbox as ebbox
from shapely.geometry import LineString, Polygon, Point, box
from shapely.ops import unary_union, polygonize

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "Supplied Assets" / "Alt.05-LAXMI CONST SALE AREA PLAN_NEW.dxf"
OUT = ROOT / "src" / "data" / "plans.json"
REGION = {  # drawing-sheet window of each plan
    "ground": (318, 320, 381, 372), "parking": (399, 318, 447, 359), "amenity": (456, 317, 506, 359),
    "typical": (511, 317.5, 558, 341.5), "refuge": (565, 317.5, 613, 341.5), "terrace": (620, 316, 668, 343)}

doc = ezdxf.readfile(SRC)
prims, texts, inserts = [], [], []

def walk(e, layer, block, depth=0):
    l = e.dxf.layer if e.dxf.layer != "0" else layer
    t = e.dxftype()
    if t == "INSERT":
        if depth < 6:
            for v in e.virtual_entities():
                walk(v, l, block or e.dxf.name, depth + 1)
    elif t in ("TEXT", "MTEXT"):
        s = e.plain_text() if t == "MTEXT" else e.dxf.text
        texts.append((l, e.dxf.insert.x, e.dxf.insert.y, s.strip()))
    elif t in ("LINE", "LWPOLYLINE", "POLYLINE", "ARC", "CIRCLE", "ELLIPSE"):
        try: p = [(v.x, v.y) for v in epath.make_path(e).flattening(.03)]
        except Exception: return
        if len(p) > 1: prims.append((l, False, p, block))
    elif t == "HATCH":
        for b in epath.from_hatch(e):
            p = [(v.x, v.y) for v in b.flattening(.03)]
            if len(p) > 2: prims.append((l, True, p, block))

SKIP = {"Bike", "car", "Big Car", "North"}  # dense symbols the website does not use
tree_size = {}
for e in doc.modelspace():
    if e.dxf.layer in SKIP: continue
    if e.dxftype() != "INSERT": walk(e, e.dxf.layer, None); continue
    if e.dxf.layer in ("Trees", "Plants"):  # thousands of strokes each: size every tree symbol once
        k = (e.dxf.name, round(abs(e.dxf.xscale), 3), round(e.dxf.rotation) % 360, e.dxf.xscale < 0)
        if k not in tree_size:
            b = ebbox.extents(e.virtual_entities(), fast=True)
            tree_size[k] = (b.extmin.x - e.dxf.insert.x, b.extmin.y - e.dxf.insert.y, b.extmax.x - e.dxf.insert.x, b.extmax.y - e.dxf.insert.y)
        q = tree_size[k]; x, y = e.dxf.insert.x, e.dxf.insert.y
        inserts.append((e.dxf.name, e.dxf.layer, x + q[0], y + q[1], x + q[2], y + q[3])); continue
    i0 = len(prims); walk(e, e.dxf.layer, None); v = [q for r in prims[i0:] for q in r[2]]
    if v: inserts.append((e.dxf.name, e.dxf.layer, min(q[0] for q in v), min(q[1] for q in v), max(q[0] for q in v), max(q[1] for q in v)))

def inside(n, x, y):
    a, b, c, d = REGION[n]; return a < x < c and b < y < d
def lines(n, layers, blocks=True):
    return [p for l, h, p, k in prims if l in layers and not h and inside(n, *p[0]) and (blocks or k is None)]
def hatches(n, layers):
    return [Polygon(p).buffer(0) for l, h, p, k in prims if l in layers and h and inside(n, *p[0])]
def faces(pl):
    ls = []
    for p in pl:
        q = [(round(x, 3), round(y, 3)) for x, y in p]
        q = [q[0]] + [v for u, v in zip(q, q[1:]) if u != v]
        if len(q) > 1: ls.append(LineString(q))
    return list(polygonize(unary_union(ls))) if ls else []
thick = lambda f: 2 * f.area / f.length if f.length else 0
parts = lambda g: [q for q in getattr(g, "geoms", [g]) if q.geom_type == "Polygon" and q.area > 1e-3]

class Plan:
    def __init__(s, n):
        s.n = n
        st = [v for p in lines(n, ("6Stair",)) for v in p]
        s.ox = max(v[0] for v in st) - 10.645; s.oy = min(v[1] for v in st) - 5.0
        s.stair_w = max(v[0] for v in st) - min(v[0] for v in st)
    def pt(s, x, y): return [round(x - s.ox, 3), round(y - s.oy, 3)]
    def ring(s, r):
        c = [s.pt(x, y) for x, y in list(r.coords)[:-1]]
        return c
    def poly(s, p, tol=.004):
        p = p.simplify(tol)
        p = shapely.geometry.polygon.orient(p)
        return [s.ring(p.exterior)] + [s.ring(h) for h in p.interiors if Polygon(h).area > .005]
    def rect(s, b): x0, y0 = s.pt(b[0], b[1]); x1, y1 = s.pt(b[2], b[3]); return [x0, y0, x1, y1]

def walls_windows(n):
    glazing = unary_union([LineString(p) for p in lines(n, ("5Window",)) if LineString(p).length > 0] or [Point(0, 0)]).buffer(.004)
    F = [f for f in faces(lines(n, ("1Wall", "5Window"))) if thick(f) < .27 and f.area > 1e-4]
    isw = lambda f: f.boundary.intersection(glazing).length / f.length > .6
    # horizontal and vertical runs are merged separately so corner windows stay two rectangles
    horiz = lambda f: f.bounds[2] - f.bounds[0] >= f.bounds[3] - f.bounds[1]
    runs = [q for o in (True, False) for q in parts(unary_union([f for f in F if isw(f) and horiz(f) == o] or [Polygon()]).buffer(.003, join_style=2))]
    split = []
    for r in runs:  # an L-shaped corner window becomes one rectangle per arm
        x0, y0, x1, y1 = r.bounds; t = .15
        if min(x1 - x0, y1 - y0) < .4: split.append(r); continue
        arms = [a for a in (box(x0, y0, x1, y0 + t), box(x0, y1 - t, x1, y1), box(x0, y0, x0 + t, y1), box(x1 - t, y0, x1, y1)) if r.intersection(a).area > .9 * a.area]
        split += [arms[0]] + [parts(a.difference(arms[0]))[0] for a in arms[1:]] if arms else [r]
    runs = split; win = unary_union(runs or [Polygon()])
    H = [h for h in hatches(n, ("1Wall Hatch",)) if thick(h) < .3]
    wall = unary_union([f for f in F if not isw(f) and not (thick(f) < .02)] + H).buffer(.012, join_style=2).buffer(-.01, join_style=2)
    # drop the north-arrow and other specks
    wall = unary_union([w for w in parts(wall) if w.area > .03 and thick(w) > .05 and w.centroid.y > REGION[n][1] + 1]).difference(win)
    return wall, [w.bounds for w in runs if max(w.bounds[2] - w.bounds[0], w.bounds[3] - w.bounds[1]) > .3]

def door_gaps(wall, win, area):
    """Openings between two facing wall ends, .6-1.25 m apart."""
    solid = unary_union([wall] + [box(*w) for w in win]); found = []
    for w in parts(wall):
        w = shapely.geometry.polygon.orient(w.simplify(.01))
        for r in [w.exterior, *w.interiors]:
            c = list(r.coords)
            for (x0, y0), (x1, y1) in zip(c, c[1:]):
                L = math.dist((x0, y0), (x1, y1))
                if not .08 < L < .27: continue
                nx, ny = (y1 - y0) / L, -(x1 - x0) / L  # outward for CCW rings
                mx, my = (x0 + x1) / 2, (y0 + y1) / 2
                ray = LineString([(mx + nx * .02, my + ny * .02), (mx + nx * 1.3, my + ny * 1.3)])
                hit = ray.intersection(solid)
                if hit.is_empty: continue
                d = Point(mx, my).distance(hit)
                if not .6 < d < 1.25: continue
                g = Polygon([(x0, y0), (x1, y1), (x1 + nx * d, y1 + ny * d), (x0 + nx * d, y0 + ny * d)])
                if g.buffer(-.03).intersection(solid).area > .003 or not area.buffer(.3).contains(g): continue
                if any(g.intersection(o).area > .2 * min(g.area, o.area) for o in found): continue
                found.append(g)
    return [g.bounds for g in found]

ROOM = re.compile(r"^([A-Z ]*?)\s*(\d\.\d\d)x(\d\.\d\d)", re.S)
ANCHOR = {"bed": "BED", "wc": "TOILET", "hob": "KITCHEN", "sofa": "LIVING"}  # what each drawn item says about the room around it
OPEN = {"LIVING", "DINING"}  # one open space in the drawing, so these two may share a little floor
def rooms(n, wall, win, zones):
    """Fits every printed room size into its home. Rooms are fitted together, so two can never settle on the same spot."""
    solid = unary_union([wall] + [box(*w) for w in win]); labels = []
    for l, x, y, s in texts:
        m = inside(n, x, y) and ROOM.match(s.replace("\n", " "))
        if not m or "LIFT" in s or "LOBBY" in s: continue
        uid, d = min(((u, z.distance(Point(x, y))) for u, z in zones.items()), key=lambda q: q[1])
        if d <= .8: labels.append((uid, m[1].strip() or "FOYER", float(m[2]), float(m[3]), x, y))
    out = []; items = [(ANCHOR[FURN[i[0]]], i[2:]) for i in inserts if FURN.get(i[0]) in ANCHOR and inside(n, i[2], i[3])]
    for uid, z in zones.items():
        fixed = [q for q in items if z.contains(Point((q[1][0] + q[1][2]) / 2, (q[1][1] + q[1][3]) / 2))]
        free = z.buffer(.06).difference(solid); shapely.prepare(free)
        mine = sorted((q for q in labels if q[0] == uid), key=lambda q: (q[1] in OPEN, -q[2] * q[3])); at = [None] * len(mine)
        def fit(k):
            _, name, a, b, x, y = mine[k]; best = (9e9,)
            others = [(at[i][1], .6 if name in OPEN and mine[i][1] in OPEN else 1.5) for i in range(len(mine)) if i != k and at[i]]
            for w, h in {(a, b), (b, a)}:
                for step, rng in ((.15, 2.7), (.02, .16)):
                    cx, cy = (x, y) if rng > 1 else coarse
                    g = np.arange(-rng, rng + 1e-6, step); X, Y = [v.ravel() + o for v, o in zip(np.meshgrid(g, g), (cx, cy))]
                    B = shapely.box(X - w / 2, Y - h / 2, X + w / 2, Y + h / 2)
                    off = w * h - shapely.area(shapely.intersection(B, free)); sc = off + .04 * np.hypot(X - x, Y - y)
                    cover = lambda o: np.clip(np.minimum(X + w / 2, o[2]) - np.maximum(X - w / 2, o[0]), 0, None) * np.clip(np.minimum(Y + h / 2, o[3]) - np.maximum(Y - h / 2, o[1]), 0, None)
                    for o, k2 in others: sc = sc + k2 * cover(o)  # overlap with rooms already placed
                    share = [(kind == name, cover(o) / ((o[2] - o[0]) * (o[3] - o[1]))) for kind, o in fixed]
                    if any(own for own, _ in share): sc = sc + 3 * (1 - np.max([c for own, c in share if own], axis=0))  # a bedroom has a bed in it
                    for own, c in share: sc = sc + (0 if own else 1.5 * c)  # and no hob
                    i = int(sc.argmin()); coarse = (X[i], Y[i])
                if sc[i] < best[0]: best = (float(sc[i]), B[i].bounds, float(off[i]))
            return best
        for turn in range(3):  # largest first, then let each settle once its neighbours are known
            for k in range(len(mine)): at[k] = fit(k)
        out += [(f, uid, q[1], b, [q[2], q[3]]) for q, (_, b, f) in zip(mine, at)]
    return out

FURN = {"BED": "bed", "zw$2749": "sofa", "Z$W@#47201681": "chair", "Z$W@#16A744FE": "table", "Z$W@#49486F92": "dining6",
        "zw$6FED": "dining4", "zw$CB36": "wardrobe", "zw$372E": "wardrobe", "Z$W@#089A5D2A": "hob", "Z$W@#7F586D4A": "sink",
        "Z$W@#4D1030C4": "fridge", "Z$W@#586F1FEE": "wc", "QWQ": "basin", "Z$W@#6937346C": "washer",
        "zw$B369": "treadmill", "EXRBIKE": "bike", "zw$66FF": "bench-press", "A$C0D0E5E3C": "rack",
        "Z$W@#58B11439": "umbrella", "zw$C322": "bench", "zw$24BF": "lounger", "Z$W@#76162F53": "merry", "13": "playset",
        "zw$8858": "seesaw", "zw$F7C8": "swing"}
BACKED = {"bed", "sofa", "chair", "wardrobe", "hob", "sink", "fridge", "wc", "basin", "washer"}
def furniture(P, wall, win, zones):
    solid = unary_union([wall] + [box(*w) for w in win]); out = []; seen = set()
    for name, layer, x0, y0, x1, y1 in inserts:
        kind = FURN.get(name)
        if not kind or not inside(P.n, x0, y0) or x1 - x0 > 5: continue
        key = (kind, round(x0, 1), round(y0, 1))
        if key in seen: continue
        seen.add(key); w, h = x1 - x0, y1 - y0; face = None
        if kind in BACKED:  # which side stands against a wall -> direction the item faces
            d = .22; strips = {"n": box(x0, y0 - d, x1, y0), "s": box(x0, y1, x1, y1 + d), "e": box(x0 - d, y0, x0, y1), "w": box(x1, y0, x1 + d, y1)}
            sc = {k: solid.intersection(b).area / b.area for k, b in strips.items()}
            longside = {"bed": "ns" if w > h else "ew", "sofa": "ns" if w > h else "ew", "wardrobe": "ns" if w > h else "ew", "wc": "ew" if w > h else "ns"}.get(kind, "nsew")
            face = max(longside, key=lambda k: sc[k])
        u = next((k for k, z in zones.items() if z.buffer(.1).contains(Point((x0 + x1) / 2, (y0 + y1) / 2))), None)
        out.append({"k": kind, "r": P.rect((x0, y0, x1, y1)), "f": face, "u": u})
    return out

def shaft_faces():  # the terrace sheet has the only closed outline of the two ventilation shafts
    F = faces(lines("terrace", ("6Finish", "1Wall"), blocks=False))
    return [f for f in F if thick(f) >= .3 and 1 < f.area < 40 and f.bounds[1] > 330.9]
def outer(solid): return unary_union([Polygon(q.exterior) for q in parts(solid.buffer(.9, join_style=2).buffer(-.9, join_style=2))])
def slab(n):
    wall, win = walls_windows(n)
    U = [Polygon(p).buffer(0) for l, h, p, k in prims if l == "8Rera" and not h and inside(n, *p[0]) and len(p) > 8]
    return outer(unary_union([wall] + [box(*w) for w in win] + U))

def residential(n):
    P = Plan(n); wall, win = walls_windows(n)
    U = {}
    for l, h, p, k in prims:
        if l == "8Rera" and not h and inside(n, *p[0]) and len(p) > 8: 
            f = Polygon(p).buffer(0)
            if f.area < 40: continue
            c = f.centroid; west = c.x < P.ox; south = c.y < P.oy + 4
            wide = f.area > 90
            U["02" if south and west else "01" if south else "03" if wide and west else "06" if wide else "04" if west else "05"] = f
    labels = [(x, y, s) for l, x, y, s in texts if l == "Flat no" and inside(n, x, y)]
    for uid, f in U.items():  # cross-check against the apartment numbers printed in the drawing
        got = {t[-2:] for x, y, s in labels if f.buffer(.2).contains(Point(x, y)) for t in re.findall(r"\d{3,4}", s)}
        assert got == {uid}, (n, uid, got)
    ch = [f for f in faces(lines(n, ("6Chajja",), blocks=False)) if thick(f) > .36]
    chu = unary_union(ch); fins = []
    B = [f.bounds for f in ch]
    for i, a in enumerate(B):  # vertical fins stand in the .08-.2 m joints between neighbouring projections
        for b in B[i + 1:]:
            for ax in (0, 1):
                lo, hi = (a, b) if a[ax] < b[ax] else (b, a); g = hi[ax] - lo[ax + 2]; o = 1 - ax
                if .06 < g < .22 and min(a[o + 2], b[o + 2]) - max(a[o], b[o]) > .2:
                    r = [0] * 4; r[ax], r[ax + 2] = lo[ax + 2], hi[ax]; r[o], r[o + 2] = min(a[o], b[o]), max(a[o + 2], b[o + 2]); fins.append(tuple(r))
    solid = unary_union([wall] + [box(*w) for w in win] + list(U.values()))
    plate = outer(solid)
    refuge = None
    if n == "refuge":
        o = P.ox - 588.825
        refuge = Polygon([(580.58, 338.94), (583.5, 338.94), (583.5, 338.55), (585.75, 338.55), (585.75, 337.64), (588.7, 337.64), (588.7, 331.3), (586.25, 331.3), (586.25, 332.3), (583.4, 332.3), (583.4, 334.44), (580.58, 334.44)])
        T = Plan("typical")  # same slab as the typical floor; the open refuge edge cannot be closed from walls alone
        plate = shapely.affinity.translate(slab("typical"), P.ox - T.ox, P.oy - T.oy)
    T = Plan("terrace"); shaftu = shapely.affinity.translate(unary_union(shaft_faces()), P.ox - T.ox, P.oy - T.oy)
    plate = plate.difference(shaftu)
    gaps = door_gaps(wall, win, plate)
    R = rooms(n, wall, win, U); units = {}
    for uid, f in sorted(U.items()):
        rs = [{"name": r[2], "dim": r[4], "r": P.rect(r[3]), "fit": round(r[0], 2)} for r in R if r[1] == uid]
        zone = f.buffer(.17, join_style=2); near = lambda g, a=.6: g.intersection(zone).area > a * g.area
        units[uid] = {"poly": P.poly(f, .01)[0], "rooms": rs, "walls": [P.poly(w) for w in parts(wall.intersection(zone)) if w.area > .01],
                      "windows": [P.rect(w) for w in win if near(box(*w))], "doors": [P.rect(g) for g in gaps if near(box(*g))],
                      "chajja": [P.poly(c)[0] for c in ch if c.buffer(.2).intersection(f).area > .02 * c.area]}
    exterior = wall.intersection(unary_union([Polygon(q.exterior) for q in parts(plate)]).boundary.buffer(.32).union(shaftu.buffer(.3)))
    return {"walls": [P.poly(w) for w in parts(wall)], "windows": [P.rect(w) for w in win], "doors": [P.rect(g) for g in gaps],
            "chajja": [P.poly(f)[0] for f in ch], "fins": [P.rect(f) for f in fins], "plate": [P.poly(f) for f in parts(plate) if f.area > 5],
            "facade": {"dark": [P.poly(w) for w in parts(exterior.intersection(chu.buffer(.33)))], "light": [P.poly(w) for w in parts(exterior.difference(chu.buffer(.33)))]},
            "stairs": stairs(P), "units": units, "refuge": P.poly(refuge)[0] if refuge else None,
            "entrances": [P.pt((b[0] + b[2]) / 2, (b[1] + b[3]) / 2) for b in [i[2:] for i in inserts if i[0] == "D" and inside(n, i[2], i[3])]],
            "furniture": furniture(P, wall, win, U)}

def stairs(P):
    return [[*P.pt(*p[0]), *P.pt(*p[-1])] for p in lines(P.n, ("6Stair",)) if len(p) == 2]
def biggest(P, n, layers, mn=5):
    F = [Polygon(p).buffer(0) for p in lines(n, layers, blocks=False) if len(p) > 3]
    F += [Polygon(q.exterior) for q in faces(lines(n, layers, blocks=False))]
    return max(F, key=lambda f: f.area)
def base(n):
    P = Plan(n); wall, win = walls_windows(n)
    return P, wall, win, {"walls": [P.poly(w) for w in parts(wall)], "windows": [P.rect(w) for w in win], "stairs": stairs(P)}
def trees(P, n):
    s = {(round((i[2] + i[4]) / 2 - P.ox, 1), round((i[3] + i[5]) / 2 - P.oy, 1), round((i[4] - i[2]) / 2, 1)) for i in inserts if i[1] in ("Trees", "Plants") and inside(n, i[2], i[3]) and i[4] - i[2] < 6}
    return sorted(map(list, s))

def ground():
    P, wall, win, o = base("ground"); H = [h for h in hatches("ground", ("USAGE  HATCH",)) if h.area > 9]
    shops = {}
    for l, x, y, s in texts:
        m = re.match(r"SHOP (\d+)", s)
        if m and inside("ground", x, y):
            f = min((h for h in H), key=lambda h: h.distance(Point(x + .8, y - .3)))
            shops[m[1].zfill(2)] = {"poly": P.poly(f, .02)[0]}
    assert len(shops) == 11 and len({json.dumps(v) for v in shops.values()}) == 11
    rs = []
    for key, nm in (("TRANSFORMER", "Transformer room"), ("FIRE CONTROL", "Fire control room"), ("METER", "Meter room")):
        t = next((t for t in texts if key in t[3] and inside("ground", t[1], t[2])), None)
        if t: rs.append({"name": nm, "p": P.pt(t[1] + 1, t[2] - .5)})
    site = max((Polygon(p) for p in lines("ground", ("TPClient-Bldg-Floor",))), key=lambda f: f.area)
    ramp = [h for h in hatches("ground", ("TPClient-Hatch",)) if 40 < h.area < 90]
    lobby = Polygon([(345.75, 363.75), (354.2, 363.75), (354.2, 356.9), (356.1, 356.9), (356.1, 355.1), (342.95, 355.1), (342.95, 356.6), (345.75, 356.6)])
    cols = unary_union([f for f in faces(lines("ground", ("COLUMN",))) if f.area > .05])
    # Shop 11's west and north walls and its wall to Shop 10 are drawn open-ended or joined to the thicker ramp wall, so faces() misses them
    at = lambda *r: box(r[0] + P.ox, r[1] + P.oy, r[2] + P.ox, r[3] + P.oy)
    wall = unary_union([wall, at(-14.645, -17.83, -14.495, -1.3), at(-14.645, -1.6, 5.93, -1.3), at(10.375, -17.83, 10.475, -10.18),
        # entrance lobby: drawn as double lines on the finish layer
        at(-3.09, 9.73, -2.94, 16.9), at(-5.89, 9.73, -2.94, 9.88), at(-5.89, 8.23, -5.74, 9.88), at(5.46, 9.95, 5.61, 16.9), at(5.46, 9.95, 7.55, 10.1), at(7.4, 8.23, 7.55, 10.1)]).buffer(.005, join_style=2).buffer(-.005, join_style=2)
    o["walls"] = [P.poly(w) for w in parts(wall)]
    o.update(site=P.poly(site, .02)[0], shops=shops, services=rs, lobby=P.poly(lobby)[0], ramp=[P.poly(r, .02) for r in parts(unary_union(ramp))],
             columns=[P.poly(c)[0] for c in parts(cols)], trees=trees(P, "ground"))
    return o
def parking():
    P, wall, win, o = base("parking"); bays = {"car": [], "bike": []}
    for lay, k in (("TPClient-cp-Parking", "car"), ("TPClient-sp-Parking", "bike")):
        for p in lines("parking", (lay,)):
            f = Polygon(p) if len(p) >= 4 else None
            if not f or f.area < 1.5: continue
            r = f.minimum_rotated_rectangle; c = list(r.exterior.coords)
            e = max(zip(c, c[1:]), key=lambda q: math.dist(*q)); L = math.dist(*e); W = r.area / L
            if W / L > .8 or L > 6: continue
            it = [*P.pt(r.centroid.x, r.centroid.y), round(math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0]) % math.pi, 3), round(L, 2), round(W, 2)]
            if it not in bays[k]: bays[k].append(it)
    out = biggest(P, "parking", ("6Finish",))
    o.update(outline=P.poly(out, .01)[0], bays=bays, ramp=P.rect((411.38, 337.0, 434.58, 343.0)))
    return o
def amenity():
    P, wall, win, o = base("amenity"); z = {}
    def pick(layer, a): return min(hatches("amenity", (layer,)), key=lambda h: abs(h.area - a))
    for k, (l, a) in {"pool": ("1Wall Hatch", 86.4), "poolSurround": ("1Wall Hatch", 95.8), "kidsPool": ("0", 9.7), "deck": ("0", 68.9), "track": ("0", 407.5), "courtGarden": ("0", 167.8),
                      "play": ("hatch", 99.3), "lawn": ("0", 36.4), "gazebo": ("0", 16.1), "reflexology": ("hardscape", 17.5)}.items():
        z[k] = P.poly(Polygon(pick(l, a).exterior), .02)[0]
    z["court"] = P.poly(max((Polygon(q.exterior) for q in faces(lines("amenity", ("Sports",)))), key=lambda f: f.area), .02)[0]
    z["court"] = P.poly(max((Polygon(q.exterior) for q in parts(unary_union(faces(lines("amenity", ("Sports",)))))), key=lambda f: f.area), .02)[0]
    # the curved line between the main and children's pools is drawn on the wall layer, but it is a low kerb
    basin = Polygon(z["pool"]).buffer(.05); o["poolEdge"] = [w for w in o["walls"] if basin.contains(Polygon(w[0]))]
    o["walls"] = [w for w in o["walls"] if w not in o["poolEdge"]]; assert len(o["poolEdge"]) == 1
    out = Plan("parking"); outline = biggest(out, "parking", ("6Finish",))
    steps = [P.rect(i[2:]) for i in inserts if i[0] == "zw$259C" and inside("amenity", i[2], i[3])]
    o.update(outline=out.poly(outline, .01)[0], zones=z, steps=steps, furniture=furniture(P, wall, win, {}), trees=trees(P, "amenity"),
             courtLines=[[P.pt(*q) for q in p] for p in lines("amenity", ("Sports",))],
             office=P.poly(pick("USAGE  HATCH", 33), .02)[0], driver=P.poly(pick("USAGE  HATCH", 18.5), .02)[0])
    # Tower columns from the typical floor, which stand on the podium. Left out: parts already drawn as podium walls, anything
    # beyond the podium's rounded corners, and the ones inside the enclosed fitness and driver's rooms.
    T = Plan("typical"); cols = unary_union([f for f in faces(lines("typical", ("COLUMN",))) if f.area > .05]); core = unary_union([Polygon(w[0], w[1:]) for w in o["walls"]]).buffer(.03)
    edge = Polygon(o["outline"]).buffer(-.2); indoors = unary_union([Polygon(o["office"]), Polygon(o["driver"])]).buffer(0)
    clear = [q for c in parts(cols) for q in parts(Polygon(T.poly(c)[0]).difference(core).intersection(edge)) if q.area > .15 and q.intersection(indoors).area < .4 * q.area]
    o["towerColumns"] = [[[round(a, 3), round(b, 3)] for a, b in q.exterior.coords[:-1]] for q in clear]
    return o
def terrace():
    P, wall, win, o = base("terrace")
    F = faces(lines("terrace", ("6Finish", "1Wall"), blocks=False))
    solid = wall.buffer(.02); par = [f for f in F if thick(f) < .3 and f.area > .3 and f.intersection(solid).area < .5 * f.area]
    plate = outer(unary_union(F))
    holes = shaft_faces()
    o.update(parapet=[P.poly(f) for f in parts(unary_union(par))], plate=[P.poly(f) for f in parts(plate.difference(unary_union(holes)))],
             tanks={"domestic": P.rect((632.86, 325.88, 637.93, 330.79)), "fire": P.rect((649.4, 325.88, 654.45, 329.34))},
             lifts=[P.rect(r) for r in ((639.86, 326.1, 642.56, 328.1), (645.08, 326.1, 647.08, 328.55), (647.33, 326.1, 649.33, 328.55))])
    return o

def main():
    widths = {n: round(Plan(n).stair_w, 2) for n in REGION}
    assert max(widths.values()) - min(widths.values()) < .06, widths  # terrace sheet: left stair edge is 5 cm off, right edge agrees
    jobs = {"typical": (residential, "typical"), "refuge": (residential, "refuge"), "ground": (ground,), "parking": (parking,), "amenity": (amenity,), "terrace": (terrace,)}
    with ProcessPoolExecutor(4, mp_context=get_context("fork")) as ex:
        futures = {n: ex.submit(*j) for n, j in jobs.items()}
        data = {n: f.result() for n, f in futures.items()}
    OUT.parent.mkdir(parents=True, exist_ok=True); OUT.write_text(json.dumps(data, separators=(",", ":")))
    print("core width per plan", widths, "| bytes", OUT.stat().st_size)
    for n, d in data.items():
        print(n, {k: len(v) for k, v in d.items() if hasattr(v, "__len__")})
        for u, v in d.get("units", {}).items(): print("  ", u, [(r["name"], r["dim"], r["fit"]) for r in v["rooms"]])
if __name__ == "__main__":
    main()
