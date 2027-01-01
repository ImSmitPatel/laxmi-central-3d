/** Cutaway floor and apartment models built from the CAD-derived plans. */
import * as THREE from "three";
import { plans, residentialPlan, type Item, type Poly, type Rect, type ResidentialPlan, type Ring, type UnitPlan, groundColumns, lobbyDoor, lobbyItems, parked } from "@/lib/plans";
import { levels, type Level, type Suffix } from "@/lib/building";
import { box, boxOf, cyl, extrude, flat, mergePlain, Parts, ringOf, sample, type G } from "./kit";
import { C, type Materials } from "./materials";
import { kitchen, mediaWall, placeItem, rug } from "./furniture";

export interface Model { geometry: G; material: keyof Materials; cast?: boolean; tag?: "furniture"; order?: number }

function stairs(out: Parts, lines: number[][], h: number) {
  const v = lines.filter((l) => Math.abs(l[0] - l[2]) < 0.05 && Math.abs(l[1] - l[3]) > 0.8);
  const seen = new Set<string>();
  v.forEach((l) => {
    const key = l[0].toFixed(1) + Math.min(l[1], l[3]).toFixed(0);
    if (seen.has(key)) return; seen.add(key);
    const [a, b] = [Math.min(l[1], l[3]), Math.max(l[1], l[3])], side = l[0] < 0 ? v.filter((q) => q[0] < 0) : v.filter((q) => q[0] > 0);
    const xs = side.map((q) => q[0]), k = (l[0] - Math.min(...xs)) / (Math.max(...xs) - Math.min(...xs) || 1);
    const mid = (a + b) / 2, lo = 0.12 + k * h * 0.4, hi = h * 0.92 - k * h * 0.4;
    out.add(boxOf([l[0], a, l[0] + 0.28, mid], 0, lo), "#c9c0b1").add(boxOf([l[0], mid, l[0] + 0.28, b], 0, hi), "#c9c0b1");
  });
}
function walls(out: Parts, list: Poly[], h: number) {
  list.forEach((w) => out.add(extrude(w, 0, h - 0.03), C.wall).add(extrude(w, h - 0.03, h), C.wallTop));
}
function windows(out: Parts, glass: G[], list: Rect[], h: number) {
  const sill = 0.18;
  list.forEach((r) => {
    const horizontal = r[2] - r[0] > r[3] - r[1], L = horizontal ? r[2] - r[0] : r[3] - r[1], n = Math.max(1, Math.round(L / 1));
    const m = horizontal ? (r[1] + r[3]) / 2 : (r[0] + r[2]) / 2, t = 0.035;
    const strip = (a: number, b: number, d = t): Rect => (horizontal ? [r[0] + a, m - d, r[0] + b, m + d] : [m - d, r[1] + a, m + d, r[1] + b]);
    out.add(boxOf(r, 0, sill), C.wall).add(boxOf(strip(0, L), h - 0.07, h), C.frame).add(boxOf(strip(0, L), sill, sill + 0.05), C.frame);
    for (let i = 0; i <= n; i++) { const c = Math.min(Math.max((L * i) / n, 0.03), L - 0.03); out.add(boxOf(strip(c - 0.025, c + 0.025), sill, h - 0.05), C.frame); }
    glass.push(boxOf(strip(0.03, L - 0.03, 0.008), sill + 0.05, h - 0.07));
  });
}
function doors(out: Parts, list: Rect[], h: number, entrances: number[][] = []) {
  list.forEach((r) => {
    const horizontal = r[2] - r[0] > r[3] - r[1], w = horizontal ? r[2] - r[0] : r[3] - r[1], cx = (r[0] + r[2]) / 2, cy = (r[1] + r[3]) / 2;
    const main = entrances.some((e) => Math.hypot(e[0] - cx, e[1] - cy) < 1.1), leaf = w - 0.06;
    const g = box(leaf, Math.min(h - 0.04, 2.1), 0.045, leaf / 2, Math.min(h - 0.04, 2.1) / 2, 0);
    g.rotateY(horizontal ? 1.25 : 1.25 + Math.PI / 2).translate(horizontal ? r[0] + 0.03 : cx, 0, horizontal ? -cy : -(r[1] + 0.03));
    out.add(g, main ? "#5a3724" : "#94714f");
  });
}
function furnish(rooms: UnitPlan["rooms"], items: Item[]) {
  const p = new Parts();
  rooms.forEach((r) => r.name === "KITCHEN" && kitchen(p, r.r, items));
  items.forEach((i) => {
    placeItem(p, i);
    if (i.k !== "sofa") return;
    const living = rooms.find((r) => r.name === "LIVING");
    if (living) { mediaWall(p, living.r, i); rug(p, i); }
  });
  return p;
}
function floors(u: UnitPlan, y: number): { marble: G[]; wood: G[]; tile: G[] } {
  const o = { marble: [flat([u.poly], y)], wood: [] as G[], tile: [] as G[] };
  u.rooms.forEach((r) => {
    const g = flat([ringOf(r.r)], y + 0.012);
    if (r.name === "BED" || r.name === "DRESS") o.wood.push(g);
    else if (r.name === "TOILET") o.tile.push(g);
  });
  return o;
}
const m = (geometry: G, material: keyof Materials, extra: Partial<Model> = {}): Model => ({ geometry, material, cast: true, ...extra });

export function residentialFloor(plan: ResidentialPlan): Model[] {
  const h = 1.5, s = new Parts(), glass: G[] = [], f = new Parts(), marble: G[] = [], wood: G[] = [], tile: G[] = [];
  plan.plate.forEach((p) => s.add(extrude(p, -0.18, 0), "#d8d0c2"));
  plan.chajja.forEach((c) => s.add(extrude([c], -0.18, -0.03), C.chajja));
  walls(s, plan.walls, h); windows(s, glass, plan.windows, h); doors(s, plan.doors, h, plan.entrances);
  stairs(s, plan.stairs, h);
  Object.entries(plan.units).forEach(([id, u]) => {
    const o = floors(u, 0.012);
    marble.push(...o.marble); wood.push(...o.wood); tile.push(...o.tile);
    f.place(furnish(u.rooms, plan.furniture.filter((i) => i.u === id)), new THREE.Matrix4());
  });
  if (plan.refuge) {
    tile.push(flat([plan.refuge], 0.01));
    plan.refuge.forEach((a, i, all) => { // open side: 1.2 m parapet per Elevation A
      const b = all[(i + 1) % all.length];
      if (a[1] < 16.2 || b[1] < 16.2) return;
      s.add(boxOf([Math.min(a[0], b[0]) - 0.07, Math.min(a[1], b[1]) - 0.07, Math.max(a[0], b[0]) + 0.07, Math.max(a[1], b[1]) + 0.07], 0, 1.2), C.stone);
    });
  }
  return [m(s.build(), "opaque"), m(mergePlain(glass), "clear", { cast: false, order: 2 }), m(mergePlain(marble), "marble", { cast: false }), m(mergePlain(wood), "wood", { cast: false }), m(mergePlain(tile), "tile", { cast: false }), m(f.build(), "soft", { tag: "furniture" })];
}

export function apartment(level: Level, suffix: Suffix): Model[] {
  const plan = residentialPlan(level), u = plan.units[suffix], h = 2.45, s = new Parts(), glass: G[] = [];
  s.add(extrude([u.poly], -0.22, 0), "#d8d0c2");
  u.walls.forEach((w) => s.add(extrude(w, -0.22, 0), "#d8d0c2"));
  u.windows.forEach((w) => s.add(boxOf(w, -0.22, 0), "#d8d0c2"));
  u.chajja.forEach((c) => s.add(extrude([c], -0.22, -0.05), C.chajja));
  walls(s, u.walls, h); windows(s, glass, u.windows, h); doors(s, u.doors, h, plan.entrances);
  const o = floors(u, 0.012), f = furnish(u.rooms, plan.furniture.filter((i) => i.u === suffix));
  return [m(s.build(), "opaque"), m(mergePlain(glass), "clear", { cast: false, order: 2 }), m(mergePlain(o.marble), "marble", { cast: false }), m(mergePlain(o.wood), "wood", { cast: false }), m(mergePlain(o.tile), "tile", { cast: false }), m(f.build(), "soft", { tag: "furniture" })];
}

function core(s: Parts, glass: G[], plan: { walls: Poly[]; windows: Rect[]; stairs: number[][] }, h: number) {
  walls(s, plan.walls, h); windows(s, glass, plan.windows, h); stairs(s, plan.stairs, h);
}
const CARS = ["#e8e6e1", "#30363c", "#8c2f2b", "#9aa1a6", "#274a6b", "#c9b48a"];
export function car(p: Parts, x: number, y: number, a: number, k: number, L = 4.1, base = 0, tall = false) {
  const o = new Parts(), c = CARS[k % CARS.length], up = tall ? 0.28 : 0, long = tall ? 0.66 : 0.52;
  o.add(box(L, 0.55, 1.7, 0, 0.55, 0, 0.18), c).add(box(L * long, 0.5 + up, 1.45, -L * 0.03 - up * 0.6, 1.02 + up / 2, 0, 0.2), "#20262b").add(box(L * (long - 0.12), 0.08, 1.35, -L * 0.03 - up * 0.6, 1.27 + up, 0, 0.03), c);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) o.add(cyl(0.32, 0.2, 0, 0, 0, 12).rotateX(Math.PI / 2).translate(sx * L * 0.31, 0.32, sz * 0.78), "#17191b");
  p.place(o, new THREE.Matrix4().makeRotationY(a).setPosition(x, base, -y));
}
/** Solid with a side profile in (x, height), running from y0 to y1 on plan. */
function profile(pts: [number, number][], y0: number, y1: number): G {
  return new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, h]) => new THREE.Vector2(x, h))), { depth: y1 - y0, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -y1);
}
/** `joined` leaves out the floor's own copy of the ramp and its closed foot, for when the real ramp from below is on show too. */
export function parkingFloor(floor: number, joined = false): Model[] {
  const p = plans.parking, s = new Parts(), glass: G[] = [], f = new Parts(), lines = new Parts();
  // One straight 1:8 ramp climbs from the floor below and arrives at the east end; the next floor's ramp, directly above, is left out.
  const [x0, y0, x1, y1] = p.ramp, drop = (x1 - x0) / 8, foot = x0 - 3, mid = (y0 + y1) / 2, at = (x: number) => ((x - x1) / (x1 - x0)) * drop;
  s.add(extrude([p.outline, [[x0, y0], [x0, y1], [x1, y1], [x1, y0]]], -0.25, 0), "#a9a59c");
  core(s, glass, p, 1.6);
  if (!joined) s.add(profile([[foot, -drop - 0.2], [x0, -drop - 0.2], [x1, -0.2], [x1, 0], [x0, -drop], [foot, -drop]], y0, y1), "#8d8a84");
  for (const y of joined ? [y0 - 0.12, y1 - 0.03] : [y0 - 0.15, y1]) s.add(profile([[foot, -drop - 0.2], [x0, -drop - 0.2], [x1, -0.25], [foot, -0.25]], y, y + 0.15), "#b9b4aa");
  if (!joined) s.add(boxOf([foot - 0.15, y0 - 0.15, foot, y1 + 0.15], -drop - 0.2, -0.25), "#7d7a74");
  s.add(boxOf([x0 - 0.15, y0 - 0.15, x1, y0], 0, 0.9), C.stone).add(boxOf([x0 - 0.15, y0, x0, y1], 0, 0.9), C.stone);
  if (!joined) for (let x = x0 + 0.8; x < x1 - 1.5; x += 3) lines.add(profile([[x, at(x) + 0.01], [x + 1.5, at(x + 1.5) + 0.01], [x + 1.5, at(x + 1.5) + 0.03], [x, at(x) + 0.03]], mid - 0.06, mid + 0.06), "#f3efe2");
  sample(p.outline, 0.34, true).forEach((q) => f.add(box(0.07, 1, 0.16, 0, 0.5, 0).rotateY(q.a).translate(q.x, 0, -q.y), C.copper));
  const cars = parked(floor, "car"), bikes = parked(floor, "bike");
  p.bays.car.forEach(([x, y, a, L, w], i) => {
    for (const side of [-1, 1]) lines.add(box(L, 0.015, 0.07, 0, 0.012, (side * w) / 2).rotateY(a).translate(x, 0, -y), "#f3efe2");
    const v = cars[i];
    if (v) car(f, x, y, v.turned ? a + Math.PI : a, v.colour, Math.min(v.tall ? 4.4 : 4, L - 0.4), 0, v.tall);
  });
  p.bays.bike.forEach(([x, y, a, L, w], i) => {
    for (const side of [-1, 1]) lines.add(box(L, 0.015, 0.05, 0, 0.012, (side * w) / 2).rotateY(a).translate(x, 0, -y), "#cfe3c6");
    const v = bikes[i];
    if (v) f.add(box(1.3, 0.4, 0.22, 0, 0.62, 0, 0.1).rotateY(a).translate(x, 0, -y), ["#2f5a48", "#8c2f2b", "#30363c"][v.colour % 3]).add(box(1.5, 0.45, 0.09, 0, 0.27, 0, 0.04).rotateY(a).translate(x, 0, -y), "#1b1d1f");
  });
  return [m(s.build(), "opaque"), m(mergePlain(glass), "clear", { cast: false, order: 2 }), m(lines.build(), "opaque", { cast: false }), m(f.build(), "soft", { tag: "furniture" })];
}
/** Cuts a ring to one side of a line across the plan: axis 0 is x, 1 is y; `keep` is 1 for the greater side, -1 for the lesser. */
const cut = (r: Ring, axis: 0 | 1, at: number, keep: 1 | -1): Ring => r.flatMap((a, i) => {
  const b = r[(i + 1) % r.length], da = (a[axis] - at) * keep, db = (b[axis] - at) * keep, k = da / (da - db), out: Ring = da >= 0 ? [a] : [];
  if (da >= 0 !== db >= 0) out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); return out;
});
/** Ground floor walls for the outside model. The rooms under the ramp stop below it, so the way up is clear. `under` gives the height of its underside. */
export function wallsUnderRamp(under: (x: number) => number, full: number): { poly: Poly; h: number }[] {
  const [x0, y0, x1, y1] = plans.parking.ramp, out: { poly: Poly; h: number }[] = [];
  for (const poly of plans.ground.walls) {
    const ys = poly[0].map((q) => q[1]), xs = poly[0].map((q) => q[0]);
    if (poly.length > 1 || Math.max(...ys) <= y0 + 0.02 || Math.min(...ys) >= y1 - 0.02 || Math.min(...xs) > x1) { out.push({ poly, h: full }); continue; }
    const beyond = cut(poly[0], 1, y1, 1), below = cut(cut(poly[0], 1, y1, -1), 1, y0, 1); if (beyond.length > 2) out.push({ poly: [beyond], h: full });
    for (let x = x0 - 2; x < x1; x += 1.5) { const q = cut(cut(below, 0, x, 1), 0, x + 1.5, -1), h = under(x) - 0.02; if (q.length > 2 && h > 0.1) out.push({ poly: [q], h }); }
  }
  return out;
}
/** The curved 1:8 ramp from the ground up to the 1st floor, arriving at the east end of the opening in the parking slab. */
export function groundRamp(s: Parts, rise: number, raised?: Parts) { // `raised` collects the part above the rooms and turns on the side walls
  const [, y0, x1, y1] = plans.parking.ramp, half = (y1 - y0) / 2, cy = (y0 + y1) / 2, top = 17.68, cx = -12.245, bend = 8, R = bend - cy;
  const L1 = top - bend, L2 = (R * Math.PI) / 2, len = L1 + L2 + x1 - cx, start = len - rise * 8;
  const at = (d: number) => { // point on the centre line, unit vector to its left, and height
    const h = Math.max(0.07, (d - start) / 8), t = Math.min(Math.max((d - L1) / R, 0), Math.PI / 2);
    return { x: d < L1 + L2 ? cx - R * Math.cos(t) : cx + d - L1 - L2, y: d < L1 ? top - d : bend - R * Math.sin(t), nx: Math.cos(t), ny: Math.sin(t), h };
  };
  const strip = (a: number, b: number, o0: number, o1: number, lo: (h: number) => number, hi: (h: number) => number, color: string) => {
    const into = raised && a >= L1 + L2 - 0.01 ? raised : s;
    const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), v = g.attributes.position, A = at(a), B = at(b);
    for (let i = 0; i < v.count; i++) { const q = v.getX(i) < 0 ? A : B, o = v.getZ(i) < 0 ? o1 : o0; v.setXYZ(i, q.x + q.nx * o, v.getY(i) < 0 ? lo(q.h) : hi(q.h), -(q.y + q.ny * o)); }
    g.computeVertexNormals(); into.add(g, color);
  };
  const stops = [0, start, L1, ...Array.from({ length: 16 }, (_, i) => L1 + (L2 * (i + 1)) / 16), len];
  stops.slice(1).forEach((b, i) => {
    const a = stops[i], solid = b <= L1 + L2 + 0.01;
    strip(a, b, -half, half, (h) => (solid ? 0 : h - 0.22), (h) => h, "#8d8a84");
    if (raised && i) for (const o of [-half, half - 0.15]) strip(a, b, o, o + 0.15, (h) => h - 0.02, (h) => h + 0.8, C.stone);
  });
  for (let d = 1; d < len - 1.5; d += 3) strip(d, d + 1.5, -0.06, 0.06, (h) => h, (h) => h + 0.02, "#f3efe2");
  return (x: number) => at(Math.min(len, Math.max(L1 + L2, L1 + L2 + x - cx))).h - 0.22; // underside along the straight part
}
export function groundFloor(): Model[] {
  const p = plans.ground, s = new Parts(), glass: G[] = [], h = 1.7;
  s.add(extrude([p.site], -0.25, 0), "#bdb6a9").add(extrude([plans.parking.outline], 0, 0.04), "#aaa69d");
  core(s, glass, p, h);
  const raised = new Parts(), under = groundRamp(s, levels[1].elevation, raised);
  groundColumns.forEach((c) => { // those beside the straight part of the ramp reach up to carry it
    const x = Math.min(...c.map((q) => q[0])), y = c.reduce((t, q) => t + q[1], 0) / c.length, holds = x > -12 && x < 12 && ((y > -2 && y < -1) || (y > 4.6 && y < 5.2));
    s.add(extrude([c], 0, h), "#8f8a80");
    if (holds && under(x) > h) raised.add(extrude([c], h, under(x)), "#8f8a80");
  });
  const shops = Object.values(p.shops).map((x) => flat([x.poly], 0.06)), lobby = flat([p.lobby], 0.06);
  for (const { poly } of Object.values(p.shops)) shopfront(poly, glass, s, h);
  const f = new Parts();
  lobbyRoom(s, glass, f, h);
  return [m(s.build(), "opaque"), m(mergePlain(glass), "clear", { cast: false, order: 2 }), m(mergePlain([...shops, lobby]), "marble", { cast: false }), m(f.build(), "soft", { tag: "furniture" }), m(raised.build(), "rampGhost", { cast: false, order: 5 })];
}
function lobbyRoom(s: Parts, glass: G[], f: Parts, h: number) {
  const [x0, x1, y] = [-2.94, 5.46, 16.9], [d0, d1] = lobbyDoor;
  for (const [a, b] of [[x0, d0], [d1, x1]]) { // glass front with an opening for the doors
    glass.push(boxOf([a, y - 0.01, b, y + 0.01], 0.1, h - 0.06)); s.add(boxOf([a, y - 0.04, b, y + 0.04], 0, 0.1), C.frame);
    for (const x of [a, (a + b) / 2, b]) s.add(boxOf([x - 0.03, y - 0.04, x + 0.03, y + 0.04], 0, h), C.frame);
  }
  s.add(boxOf([x0, y - 0.05, x1, y + 0.05], h - 0.06, h), C.frame);
  for (const [x, a] of [[d0, 1.2], [d1, Math.PI - 1.2]]) { // double doors standing open, inwards
    const leaf = (d1 - d0) / 2 - 0.04;
    glass.push(box(leaf, h - 0.16, 0.02, leaf / 2, h / 2, 0).rotateY(-a).translate(x, 0, -y));
    s.add(box(0.03, 0.5, 0.08, leaf - 0.12, 0.95, 0).rotateY(-a).translate(x, 0, -y), C.copper);
  }
  lobbyItems.forEach(({ k, r, f: face }) => {
    const [a, b, c, d] = r, cx = (a + c) / 2, cy = (b + d) / 2;
    if (k === "rug") f.add(boxOf(r, 0.06, 0.075), "#b9a582").add(boxOf([a + 0.18, b + 0.18, c - 0.18, d - 0.18], 0.075, 0.082), "#d9ccb2");
    else if (k === "desk") {
      f.add(boxOf([a + 0.06, b + 0.06, c, d - 0.06], 0.06, 1), "#6b4630").add(boxOf([a, b, c + 0.04, d], 1, 1.07), "#efe9dd").add(boxOf([a + 0.02, b + 0.06, a + 0.06, d - 0.06], 0.16, 0.22), C.copper);
      for (let v = b + 0.15; v < d - 0.1; v += 0.16) f.add(boxOf([a + 0.03, v, a + 0.06, v + 0.07], 0.22, 0.98), "#8a5c3e");
      for (const v of [b + 0.95, d - 0.95]) f.add(boxOf([cx + 0.02, v - 0.25, cx + 0.05, v + 0.25], 1.1, 1.42), "#22282c");
    } else if (k === "stool") f.add(cyl(0.22, 0.1, cx, 0.66, -cy, 16), "#2f5a48").add(cyl(0.03, 0.6, cx, 0.34, -cy, 8), "#55595b").add(cyl(0.2, 0.03, cx, 0.08, -cy, 16), "#55595b");
    else if (k === "panel") { f.add(boxOf(r, 0.06, 1.62), "#0b4636"); for (let v = b + 0.1; v < d; v += 0.2) f.add(boxOf([a - 0.04, v, a, v + 0.07], 0.06, 1.62), C.copper); }
    else if (k === "plant") f.add(cyl(0.24, 0.45, cx, 0.28, -cy, 14), "#efe9dd").add(new THREE.IcosahedronGeometry(0.34, 1).translate(cx, 0.82, -cy), "#4f7d3d").add(new THREE.IcosahedronGeometry(0.24, 1).translate(cx + 0.08, 1.15, -cy + 0.05), "#5c8a45");
    else placeItem(f, { k, r, f: face ?? null, u: null });
  });
}
/** Glazing on the shop edges that sit on the podium outline (south and east roads). */
function shopfront(poly: Ring, glass: G[], s: Parts, h: number) {
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const outer = (p: number[]) => p[0] > 21.9 || p[1] < -17.55 || p[1] > 17.5 || (p[0] > 17.6 && (p[1] < -13.2 || p[1] > 13.2));
    if (L < 0.2 || !outer(a) || !outer(b)) return;
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
    glass.push(box(L, h - 0.2, 0.02, 0, h / 2, 0).rotateY(ang).translate(cx, 0, -cy));
    s.add(box(L, 0.08, 0.08, 0, h - 0.05, 0).rotateY(ang).translate(cx, 0, -cy), C.frame).add(box(L, 0.1, 0.1, 0, 0.05, 0).rotateY(ang).translate(cx, 0, -cy), C.frame);
  });
}
export function tree(p: Parts, x: number, y: number, r: number, base = 0, k = 0) {
  const g = ["#3f6b35", "#4f7d3d", "#5c8a45", "#466f3a"][k % 4], h = 0.9 + r * 0.9;
  p.add(cyl(0.07 + r * 0.03, h, x, base + h / 2, -y, 6), "#6a5140");
  for (let i = 0; i < 3; i++) p.add(new THREE.IcosahedronGeometry(r * (0.82 - i * 0.16), 1).translate(x + Math.sin(i * 2.4 + k) * r * 0.28, base + h + i * r * 0.42, -y + Math.cos(i * 2.1 + k) * r * 0.28), g);
}
/** `full` adds the enclosed rooms and planting used by the floor view; the exterior reuses the same deck. */
export function amenityDeck(h = 1.6): Model[] {
  const p = plans.amenity, z = p.zones, s = new Parts(), glass: G[] = [], f = new Parts(), g = new Parts();
  const layer = (k: string, y: number) => flat([z[k]], y);
  s.add(extrude([p.outline], -0.25, 0), "#c2bbae");
  core(s, glass, p, h);
  p.outline.forEach((a, i) => { // planter edge along the south, east and west sides
    const b = p.outline[(i + 1) % p.outline.length]; if ((a[1] + b[1]) / 2 > 6.5) return;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    s.add(box(L + 0.05, 0.75, 0.35, 0, 0.37, 0).rotateY(ang).translate((a[0] + b[0]) / 2, 0, -(a[1] + b[1]) / 2), C.ledge);
    g.add(box(L, 0.45, 0.5, 0, 0.9, 0, 0.18).rotateY(ang).translate((a[0] + b[0]) / 2, 0, -(a[1] + b[1]) / 2), "#48733a");
  });
  p.poolEdge.forEach((e) => s.add(extrude(e, 0, 0.16), "#e7ecec")); // separator between the pools, just above the water
  p.steps.forEach((r) => s.add(boxOf(r, 0.02, 0.07), "#e5ddcf"));
  for (let i = 0; i < 24; i++) s.add(boxOf([-7.35 + i * 0.6, -7.5, -7.1 + i * 0.6, -6.2], 0.04, 0.09), "#e5ddcf");
  p.courtLines.forEach((l) => l.slice(1).forEach((b, i) => { const a = l[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > 0.02) s.add(box(L + 0.03, 0.01, 0.06, 0, 0.075, 0).rotateY(Math.atan2(b[1] - a[1], b[0] - a[0])).translate((a[0] + b[0]) / 2, 0, -(a[1] + b[1]) / 2), "#f7f2e6"); }));
  p.furniture.forEach((i) => placeItem(f, i, 0.03));
  p.trees.forEach(([x, y, r], i) => tree(g, x, y, Math.max(0.35, r * 0.62), 0, i));
  const [gx, gy] = [19.9, 3.3]; // gazebo on the party lawn
  for (const a of [-1.7, 1.7]) for (const b of [-1.7, 1.7]) f.add(box(0.14, 2.5, 0.14, gx + a, 1.25, -(gy + b)), "#5a3724");
  for (let i = 0; i < 11; i++) f.add(box(3.9, 0.12, 0.07, gx, 2.55, -(gy - 1.8 + i * 0.36)), "#6f4830");
  return [
    m(s.build(), "opaque"), m(mergePlain(glass), "clear", { cast: false, order: 2 }), m(g.build(), "crown"), m(f.build(), "soft", { tag: "furniture" }),
    m(layer("track", 0.02), "track", { cast: false }), m(layer("courtGarden", 0.035), "garden", { cast: false }), m(layer("court", 0.055), "court", { cast: false }), m(layer("play", 0.04), "play", { cast: false }),
    m(mergePlain([layer("deck", 0.02)]), "deck", { cast: false }), m(layer("poolSurround", 0.04), "tile", { cast: false }), m(mergePlain([layer("pool", 0.06), layer("kidsPool", 0.075)]), "water", { cast: false }),
    m(mergePlain([layer("lawn", 0.03)]), "grass", { cast: false }), m(layer("reflexology", 0.03), "paver", { cast: false }),
    m(mergePlain([flat([p.office], 0.03), flat([p.driver], 0.03)]), "marble", { cast: false }),
  ];
}
/** Roof levels follow Elevation A: domestic tank top 90.20, fire tank 89.25, lift head 87.50. */
export function terraceFloor(): Model[] {
  const p = plans.terrace, s = new Parts(), cop = new Parts();
  p.plate.forEach((q) => s.add(extrude(q, -0.2, 0), "#c9c4ba"));
  p.parapet.forEach((q) => { cop.add(extrude(q, 0, 1.12), C.stone); cop.add(extrude(q, 1.12, 1.2), C.ledge); });
  for (const [r, h] of [[p.tanks.domestic, 6.5], [p.tanks.fire, 5.55]] as [Rect, number][]) s.add(boxOf(r, 0, h - 0.15), C.stone).add(boxOf(r, h - 0.15, h, 0.08), C.ledge).add(boxOf(r, 2.4, 2.55, 0.05), C.ledge);
  p.lifts.forEach((r) => s.add(boxOf(r, 0, 3.8), C.stone).add(boxOf(r, 3.8, 3.9, 0.06), C.ledge));
  return [m(s.build(), "opaque"), m(cop.build(), "opaque")];
}
export function floorModels(l: Level): Model[] {
  switch (l.category) {
    case "ground": return groundFloor();
    case "parking": return parkingFloor(l.index);
    case "amenity": return amenityDeck();
    case "terrace": return terraceFloor();
    default: return residentialFloor(residentialPlan(l));
  }
}
const cache = new Map<string, Model[]>();
/** Models are shared: 8 floor assets (one for each parking floor) and 7 apartment assets serve every level and home. */
export function cached(key: string, make: () => Model[]) {
  let v = cache.get(key);
  if (!v) cache.set(key, (v = make()));
  return v;
}
