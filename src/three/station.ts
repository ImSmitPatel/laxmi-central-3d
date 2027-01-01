import * as THREE from "three";
import type { Ring } from "@/lib/plans";
import { rickshaw } from "./fuelStation";
import { box, extrude, hash, Parts } from "./kit";

/** Kharghar railway station, prepared by tools/osm/station.py from the client's marked satellite view.
 * `model` is in station axes: u along the tracks (north-east), v towards the highway, metres from the middle of the roof. */
export interface StationData {
  tracks: number[][]; tar: number[][]; bikes: number[][]; lawn: number[];
  model: { at: number[]; turn: number; deck: number[]; platforms: number[][]; cores: number[][]; ticket: number[]; ramp: number[]; skywalk: number[]; skywalkRoad: number[]; pylon: number[]; landing: number[][]; entry: number[][]; shelter: number[]; buses: number[][]; bikes: number[][] };
}
const pairs = (a: number[]): Ring => { const o: Ring = []; for (let i = 0; i + 1 < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
const ROOF = 8.6, UNDER = 7.5, WALK = 7.2; // parking roof, its underside, and the skywalk floor. Heights are judged from the photos.
const CONCRETE = "#aaa69d", PALE = "#c9c5ba", WHITE = "#f1efe8", GREY = "#85898a", RUST = "#a4472f", CREAM = "#e3d8bb", DARK = "#4d4c4a", BLUE = "#3f78ad";

/** Flat ground: railway tracks, bus station and forecourts. Painted with the roads. */
export function paintStation(s: StationData, fill: (r: Ring, c: string) => void, strip: (r: Ring, w: number, c: string) => void) {
  s.tar.forEach((q) => fill(pairs(q), "#5b5c5e")); s.bikes.forEach((q) => fill(pairs(q), "#8a8478")); fill(pairs(s.lawn), "#6fa04c");
  const { at, turn, deck } = s.model, c = Math.cos(turn), n = Math.sin(turn); fill(pairs(deck).map(([u, v]) => [at[0] + u * c - v * n, at[1] + u * n + v * c]), "#7f796e");
  s.tracks.forEach((q) => strip(pairs(q), 4.8, "#91887b"));
  s.tracks.forEach((q) => { const r = pairs(q); for (const o of [-0.85, 0.85]) strip(r.map(([x, y], i) => { const a = r[Math.max(0, i - 1)], b = r[Math.min(r.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x - ((b[1] - a[1]) / l) * o, y + ((b[0] - a[0]) / l) * o]; }), 0.3, "#4a4745"); });
}

const inside = (r: Ring, x: number, y: number) => { let k = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) k = !k; return k; };
/** Straight bar between two points given as [u, height, v]. */
export function bar(p: Parts, a: number[], b: number[], w: number, c: string, h = w) {
  const A = new THREE.Vector3(a[0], a[1], -a[2]), B = new THREE.Vector3(b[0], b[1], -b[2]), m = new THREE.Matrix4().lookAt(A, B, Math.abs(B.y - A.y) > 0.98 * A.distanceTo(B) ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0));
  p.add(new THREE.BoxGeometry(w, h, A.distanceTo(B)).applyMatrix4(m).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), c);
}
/** Covered footbridge: floor, white lattice sides and a rounded white roof. */
function bridge(p: Parts, lamp: Parts, a: number[], b: number[], w: number, posts: number[]) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-t[1], t[0]], at = (d: number, s: number, h: number) => [a[0] + t[0] * d + n[0] * s, h, a[1] + t[1] * d + n[1] * s];
  const o = w / 2; bar(p, at(0, 0, WALK - 0.3), at(L, 0, WALK - 0.3), w, PALE, 0.6);
  const vault = new THREE.CylinderGeometry(o + 0.25, o + 0.25, L, 14, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 0.42, 1); // open half pipe along x
  const turn = Math.atan2(t[1], t[0]), mid = at(L / 2, 0, WALK + 2.7);
  p.add(vault.rotateY(turn).translate(mid[0], mid[1], -mid[2]), WHITE); bar(lamp, at(0, 0, WALK + 2.62), at(L, 0, WALK + 2.62), w + 0.4, "#dcdad2", 0.14); bar(lamp, at(0, 0, WALK + 0.04), at(L, 0, WALK + 0.04), w - 0.3, PALE, 0.08);
  for (const s of [-o, o]) {
    for (const h of [WALK + 0.1, WALK + 1.25]) bar(h > WALK + 1 ? lamp : p, at(0, s, h), at(L, s, h), 0.22, WHITE);
    const k = Math.max(1, Math.round(L / 4)); for (let i = 0; i <= k; i++) { const d = (L * i) / k; bar(p, at(d, s, WALK), at(d, s, WALK + 2.7), 0.18, WHITE); if (i < k) bar(p, at(d, s, i % 2 ? WALK + 1.25 : WALK), at(d + L / k, s, i % 2 ? WALK : WALK + 1.25), 0.14, WHITE); }
  }
  for (const d of posts) if (d < L) { for (const s of [-o + 0.6, o - 0.6]) bar(p, at(d, s, 0), at(d, s, WALK - 0.5), 0.7, PALE); bar(p, at(d, -o, WALK - 0.8), at(d, o, WALK - 0.8), 0.8, PALE); }
}
function letters(text: string, h: number) {
  const c = document.createElement("canvas"), x = c.getContext("2d")!, font = `700 120px ${getComputedStyle(document.body).fontFamily}`; x.font = font; x.letterSpacing = "14px";
  c.width = Math.ceil(x.measureText(text).width) + 30; c.height = 170; x.font = font; x.letterSpacing = "14px"; x.textBaseline = "middle"; x.fillStyle = "#2f3436"; x.fillText(text, 15, 92);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const w = (h * c.width) / c.height, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false })); m.raycast = () => {};
  return { m, w };
}
/** Any flat-sided solid from its bottom and top corner rings, both anticlockwise from above, as [x, y, z]. */
export function solid(p: Parts, low: number[][], top: number[][], c: string) {
  const pos: number[] = [], n = low.length, tri = (...v: number[][]) => v.forEach((q) => pos.push(q[0], q[1], q[2]));
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(low[i], low[j], top[j], low[i], top[j], top[i]); }
  for (let i = 1; i + 1 < n; i++) { tri(top[0], top[i], top[i + 1]); tri(low[0], low[i + 1], low[i]); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); p.add(g, c);
}

/** Triangular ticket and office building: a tall concrete portal with a roof that narrows and drops towards the tracks. */
function ticketHall(s: StationData["model"], g: THREE.Group, lamp: Parts) {
  const p = new Parts(), glow = new Parts(), [F0, F1, B1, B0] = pairs(s.ticket), W = Math.hypot(F0[0] - F1[0], F0[1] - F1[1]);
  const X = [(F0[0] - F1[0]) / W, (F0[1] - F1[1]) / W], Z = [X[1], -X[0]], mid = [(F0[0] + F1[0]) / 2, (F0[1] + F1[1]) / 2]; // X runs left to right for someone facing the front, Z towards them
  const own = (q: number[]) => { const a = q[0] - mid[0], b = q[1] - mid[1]; return [a * X[0] + b * X[1], a * Z[0] + b * Z[1]]; };
  const H = W / 2, [rx, rz] = own(B0), [lx, lz] = own(B1), top = 17.6, back = 13.6, D = Math.abs((rz + lz) / 2), y = (z: number) => top + ((back - top) * -z) / D;
  const edge = (z: number, right: boolean) => { const t = right ? z / rz : z / lz; return right ? H + (rx - H) * t : -H + (lx + H) * t; };
  // roof slab, its ribbed sheeting, and the deep edge beams on both sides
  const slab = (z0: number, z1: number, down: number, up: number, c: string, pad = 0) => { const q = (h: number) => [[edge(z0, false) + pad, y(z0) + h, z0], [edge(z0, true) - pad, y(z0) + h, z0], [edge(z1, true) - pad, y(z1) + h, z1], [edge(z1, false) + pad, y(z1) + h, z1]]; solid(p, q(down), q(up), c); };
  const end = Math.max(rz, lz); slab(0, end, -1.1, -0.5, GREY);
  for (let i = 0; i < 9; i++) { const a = -2.6 + ((end + 2.6) * i) / 9, b = -2.6 + ((end + 2.6) * (i + 0.86)) / 9; slab(a, b, -0.5, 0.12, i % 2 ? "#9c9b90" : "#a7a59a", 1); }
  for (const right of [true, false]) { const k = right ? -1.1 : 1.1, q = (h0: number, h1: number) => { const a = edge(0, right), b = edge(end, right), r = right ? [[a + k, 0], [a, 0], [b, end], [b + k, end]] : [[a, 0], [a + k, 0], [b + k, end], [b, end]]; solid(p, r.map(([x, z]) => [x, y(z) - h0 * (1 + z / end * 0.45), z]), r.map(([x, z]) => [x, y(z) + h1, z]), right ? WHITE : PALE); }; q(4.4, 0.3); }
  // front portal: broad piers that widen towards the ground and a deep lintel
  solid(glow, [[-H, top - 3.1, 0.9], [H, top - 3.1, 0.9], [H, top - 3.1, -2.4], [-H, top - 3.1, -2.4]], [[-H, top + 0.5, 0.9], [H, top + 0.5, 0.9], [H, top + 0.5, -2.4], [-H, top + 0.5, -2.4]], CONCRETE);
  for (const k of [-1, 1]) { const r = (w: number, h: number, d: number) => { const a = k * H, b = k * (H - w); return [[Math.min(a, b), h, 0.9], [Math.max(a, b), h, 0.9], [Math.max(a, b), h, -d], [Math.min(a, b), h, -d]]; }; solid(p, r(3.9, 0, 5.4), r(2.7, top - 3.1, 3.4), CONCRETE); }
  for (const [x, z] of [[rx - 1, rz + 1], [lx + 1, lz + 1]]) p.add(box(1.8, back - 1, 1.8, x, (back - 1) / 2, z), CONCRETE);
  // waffle ceiling, twin columns with rust-red braces, and the curved cream walls of the booking hall
  for (let x = -H + 4; x < H - 3; x += 4.1) for (const [z0, z1] of [[-3, -10], [-10, -17]]) if (Math.abs(x) < Math.abs(edge(z1, x > 0)) - 1) solid(p, [[x - 0.2, y(z0) - 1.9, z0], [x + 0.2, y(z0) - 1.9, z0], [x + 0.2, y(z1) - 1.9, z1], [x - 0.2, y(z1) - 1.9, z1]], [[x - 0.2, y(z0) - 1, z0], [x + 0.2, y(z0) - 1, z0], [x + 0.2, y(z1) - 1, z1], [x - 0.2, y(z1) - 1, z1]], "#77736a");
  for (const x of [-2.6, 2.6]) p.add(new THREE.CylinderGeometry(0.62, 0.62, 15, 14).translate(x, 7.5, -10), GREY);
  for (let i = 0; i < 3; i++) { const h = 3 + i * 3.6, k = i % 2 ? 1 : -1; bar(p, [-2.6 * k, h, 9.6], [2.6 * k, h + 3.4, 9.6], 0.55, RUST); }
  const wall = (x: number, z: number, r: number, a: number, b: number, h: number) => glow.add(new THREE.CylinderGeometry(r, r, h, 20, 1, false, a, b).translate(x, h / 2, z), CREAM);
  wall(-9.5, -15.5, 6.4, 0, Math.PI * 2, 8.4); wall(9, -17, 5.4, 0, Math.PI * 2, 7.2); p.add(box(Math.abs(rx - lx) + 7, 8.4, 6, (rx + lx) / 2, 4.2, end + 9), CREAM); p.add(box(9, 3.6, 0.2, 0, 1.9, end + 12.1), DARK);
  // low slab across the entrance on rust-red posts
  p.add(box(W + 13, 0.9, 3, -2.5, 4.5, 4.6), PALE); for (let x = -H - 7; x <= H + 2; x += 7.4) p.add(box(0.75, 4.1, 0.75, x, 2.05, 4.6), RUST);
  p.add(box(W + 6, 0.35, 11, 0, 0.17, 1.5), "#b7b2a6");
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(X[0], 0, -X[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(Z[0], 0, -Z[1])).setPosition(mid[0], 0, -mid[1]);
  lamp.place(glow, m); const names = new THREE.Group(); names.applyMatrix4(m);
  const hi = letters("खारघर", 2.3), en = letters("KHARGHAR", 2); hi.m.position.set(-H + 3 + hi.w / 2, top - 1.25, 0.96); en.m.position.set(H - 3 - en.w / 2, top - 1.3, 0.96); names.add(hi.m, en.m); g.add(names);
  return { p, m };
}

export function stationModel(data: StationData, M: { roof: THREE.Material; shop: THREE.Material; lamplit: THREE.Material }) {
  const s = data.model, g = new THREE.Group(), p = new Parts(), lamp = new Parts(), r = pairs(s.deck), us = r.map((q) => q[0]), vs = r.map((q) => q[1]);
  const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
  g.position.set(s.at[0], -0.3, -s.at[1]); g.rotation.y = s.turn;
  const block = (a: number, b: number, c: number, d: number, h0: number, h1: number, k: string, to = p) => to.add(box(b - a, h1 - h0, d - c, (a + b) / 2, (h0 + h1) / 2, -(c + d) / 2), k);

  // Station building: platforms and flared columns under one broad concrete roof that carries the car park
  const [[ru, rv], [tu, tv]] = pairs(s.ramp), gate = [tu - 4.4, tu + 4.4];
  block(u0, u1, v0, v1, UNDER, ROOF, CONCRETE); block(u0 + 0.5, u1 - 0.5, v0 + 0.5, v1 - 0.5, ROOF, ROOF + 0.04, "#85837d");
  for (const [a, b, c, d] of [[u0, u1, v0, v0 + 0.35], [u0, gate[0], v1 - 0.35, v1], [gate[1], u1, v1 - 0.35, v1], [u0, u0 + 0.35, v0, v1], [u1 - 0.35, u1, v0, v1]]) block(a, b, c, d, ROOF, ROOF + 1.15, PALE);
  for (let u = u0 + 8.5; u < u1; u += 17) block(u - 0.35, u + 0.35, v0 + 0.4, v1 - 0.4, UNDER - 0.55, UNDER, "#8b877e");
  for (const q of s.platforms) {
    const c = pairs(q), a = Math.min(...c.map((k) => k[1])), b = Math.max(...c.map((k) => k[1])), m = (a + b) / 2;
    block(u0 + 3, u1 - 3, a, b, 0, 1.1, "#8f8b83", lamp); for (const e of [a, b - 0.5]) block(u0 + 3, u1 - 3, e, e + 0.5, 1.1, 1.14, "#c08a5a");
    for (let u = u0 + 8.5; u < u1; u += 17) lamp.add(new THREE.LatheGeometry([[0.95, 1.1], [0.95, 2.6], [0.62, 2.7], [0.62, 4.6], [1.5, UNDER]].map(([x, y]) => new THREE.Vector2(x, y)), 12).translate(u, 0, -m), PALE);
    for (let u = u0 + 17; u < u1 - 10; u += 34) p.add(box(1.4, 0.5, 0.16, u, 5.2, -m), "#2f86c5").add(box(3, 0.45, 0.7, u + 6, 1.5, -m), "#6d5a4b");
  }
  for (const [a, b] of [[u0, -70], [-46, 30], [78, u1]]) block(a, b, v1 - 0.5, v1 - 0.2, 0, 4.4, "#cdc3a6", lamp); block(u0, u1, v0 + 0.2, v0 + 0.5, 0, 4.4, "#cdc3a6", lamp);
  for (let u = u0 + 8.5; u < u1; u += 17) for (const v of [v0 + 0.5, v1 - 0.5]) block(u - 0.4, u + 0.4, v - 0.4, v + 0.4, 0, UNDER, CONCRETE);
  s.cores.forEach((q, i) => p.add(extrude([pairs(q)], ROOF, ROOF + (i % 2 ? 3.4 : 3)), i % 2 ? PALE : "#b9b6ad")); // stair and lift rooms on the roof

  // Two-way ramp from the road up to the roof car park
  const RL = Math.hypot(tu - ru, tv - rv), rt = [(tu - ru) / RL, (tv - rv) / RL], rn = [-rt[1], rt[0]], ramp = (d: number, o: number, h: number) => [ru + rt[0] * d + rn[0] * o, h, rv + rt[1] * d + rn[1] * o], up = (d: number) => (ROOF * Math.min(d, RL)) / RL;
  bar(p, ramp(0, 0, -0.35), ramp(RL + 1.5, 0, ROOF - 0.35), 7.6, "#77766f", 0.7); bar(p, ramp(2, 0, up(2) + 0.03), ramp(RL, 0, ROOF + 0.03), 0.2, "#e9e5da", 0.04);
  for (const o of [-3.7, 3.7]) bar(p, ramp(0, o, 0.5), ramp(RL, o, ROOF + 0.5), 0.3, PALE, 1);
  for (let d = 14; d < RL - 4; d += 12) for (const o of [-2.4, 2.4]) bar(p, ramp(d, o, 0), ramp(d, o, up(d) - 0.6), 0.8, PALE);

  // Skywalk over the highway with its cable-stayed pylon, the long skywalk beside the road, and the landing at the station
  const [a, b] = pairs(s.skywalk), road = pairs(s.skywalkRoad), far = road[2], k = [far[0] + (far[0] - road[1][0]) * 0.9, far[1] + (far[1] - road[1][1]) * 0.9];
  bridge(p, lamp, a, b, 6, [58, 96]); const posts = Array.from({ length: 12 }, (_, i) => 6 + i * 20); bridge(p, lamp, road[0], road[1], 6, posts); bridge(p, lamp, road[1], k, 6, posts);
  p.add(box(9.5, 4.6, 9.5, a[0], WALK + 1.7, -a[1]), WHITE).add(box(10.4, 0.5, 10.4, a[0], WALK + 4.2, -a[1]), GREY); for (const x of [-4, 4]) for (const z of [-4, 4]) p.add(box(0.8, WALK, 0.8, a[0] + x, WALK / 2, -a[1] + z), PALE);
  for (const [q, e] of [[road[0], road[1]], [k, road[1]]]) { const l = Math.hypot(e[0] - q[0], e[1] - q[1]), t = [(q[0] - e[0]) / l, (q[1] - e[1]) / l]; bar(p, [q[0], WALK - 0.3, q[1]], [q[0] + t[0] * 13, 0, q[1] + t[1] * 13], 4, PALE, 0.6); }
  s.landing.forEach((q, i) => { const c = pairs(q); p.add(extrude([c], WALK - 0.6, WALK), PALE).add(extrude([c], WALK + 3 + i * 0.7, WALK + 3.5 + i * 0.7), i ? GREY : WHITE); c.forEach(([x, y]) => p.add(box(0.6, WALK + 3 + i * 0.7, 0.6, x, (WALK + 3 + i * 0.7) / 2, -y), PALE)); });
  const [pu, pv] = s.pylon, len = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], n = [-t[1], t[0]], here = (pu - a[0]) * t[0] + (pv - a[1]) * t[1], on = (d: number, o: number, h: number) => [a[0] + t[0] * d + n[0] * o, h, a[1] + t[1] * d + n[1] * o], TOP = 41; // the pylon is recorded as 41 m tall
  for (const o of [-1, 1]) { bar(p, on(here, o * 8.6, 0), on(here, o * 2.1, TOP), 2, WHITE, 2.4); p.add(box(3.6, 1.6, 3.6, on(here, o * 8.6, 0)[0], 0.8, -on(here, o * 8.6, 0)[2]), PALE); }
  bar(p, on(here, -3.4, TOP - 2), on(here, 3.4, TOP - 2), 2.6, WHITE, 5); bar(p, on(here, -7.2, WALK - 1.2), on(here, 7.2, WALK - 1.2), 1.6, PALE, 1);
  for (let i = 1; i <= 9; i++) for (const k of [-1, 1]) { const d = here + k * i * (k < 0 ? 6.6 : 5.2); if (d > 1 && d < len - 1) for (const o of [-1, 1]) bar(p, on(here, o * 2, TOP - 0.8 - i * 0.9), on(d, o * 3.1, WALK + 0.2), 0.16, WHITE); }

  // West entrance, bus station and forecourts
  p.add(extrude([pairs(s.entry[0])], 0, 4.6), CREAM).add(extrude([pairs(s.entry[0])], 4.6, 5.1), PALE); const porch = pairs(s.entry[1]); p.add(extrude([porch], 4.9, 5.6), PALE); porch.forEach(([x, y]) => p.add(box(0.7, 4.9, 0.7, x, 2.45, -y), RUST)); p.add(extrude([pairs(s.entry[2])], 0, 7), CREAM).add(extrude([pairs(s.entry[2])], 7, 7.6), PALE);
  const shelter = pairs(s.shelter); p.add(extrude([shelter], 4.2, 4.5), "#7fa3c4"); shelter.forEach(([x, y]) => p.add(box(0.3, 4.2, 0.3, x, 2.1, -y), GREY));
  for (const [x, y, turn] of s.buses) { const o = new Parts(); o.add(box(10.6, 2.5, 2.5, 0, 1.75, 0, 0.18), WHITE).add(box(10.64, 0.55, 2.54, 0, 0.85, 0), BLUE).add(box(10.64, 0.85, 2.54, 0, 2.05, 0), "#2b3942").add(box(8, 0.14, 1.9, 0, 3.05, 0), "#dfe6ea"); for (const w of [-3.4, 3.4]) for (const z of [-1.1, 1.1]) o.add(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 10).rotateX(Math.PI / 2).translate(w, 0.5, z), "#1d1f21"); p.place(o, new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, -y)); }
  const hall = ticketHall(s, g, lamp); p.place(hall.p, hall.m);
  for (let i = 0; i < 9; i++) { const o = new Parts(); rickshaw(o, -14 + i * 3.4, -13 - (i % 2) * 0.4, Math.PI / 2); p.place(o, hall.m); }
  // Lights that come on in the evening: over the platforms, along the skywalk, in the ticket hall and on the roof
  const lamps = new Parts();
  for (const q of s.platforms) { const v = pairs(q).reduce((k, e) => k + e[1], 0) / (q.length / 2); for (const o of [-3, 3]) lamps.add(box(u1 - u0 - 12, 0.12, 0.35, 0, UNDER - 0.62, -v + o), WHITE); }
  lamps.place(new Parts().add(box(30, 0.16, 0.5, 0, 3.95, 5.6), WHITE).add(box(28, 0.25, 0.5, 0, 14.1, -2.7), WHITE).add(box(9.2, 0.25, 7, -9.5, 8.5, -15.5), WHITE).add(box(7.6, 0.25, 6, 9, 7.3, -17), WHITE), hall.m);
  for (const [c, d] of [[a, b], [road[0], road[1]], [road[1], k]]) for (const o of [-1, 1]) { const l = Math.hypot(d[0] - c[0], d[1] - c[1]), e = [(-(d[1] - c[1]) / l) * 3.05 * o, ((d[0] - c[0]) / l) * 3.05 * o]; bar(lamps, [c[0] + e[0], WALK + 2.5, c[1] + e[1]], [d[0] + e[0], WALK + 2.5, d[1] + e[1]], 0.16, WHITE, 0.3); }
  for (let u = -110; u < 130; u += 36) for (const v of [-14.5, 19]) { p.add(box(0.22, 7, 0.22, u, ROOF + 3.5, -v), GREY); lamps.add(box(2.4, 0.2, 0.7, u, ROOF + 7, -v), WHITE); }
  const light = new THREE.Mesh(lamps.build(), M.shop); light.raycast = () => {}; g.add(light);
  const m = new THREE.Mesh(p.build(), M.roof), warm = new THREE.Mesh(lamp.build(), M.lamplit); m.raycast = warm.raycast = () => {}; g.add(m, warm); // warm: surfaces lit in the evening

  // Parked cars and two-wheelers, on the roof and in the two yards at ground level
  const cores = s.cores.map((q) => pairs(q)), busy = (u: number, v: number) => cores.some((q) => [[0, 0], [3, 0], [-3, 0], [0, 2.5], [0, -2.5]].some(([x, y]) => inside(q, u + x, v + y))) || (Math.abs(u - tu) < 6 && v > 20);
  const cars: number[][] = [], bikes: number[][] = [], h = ROOF + 0.05;
  for (const v of [-32.5, -25.5, -19.5]) for (let u = u0 + 6; u < u1 - 6; u += 2.75) if (hash(u, v) > 0.68 && !busy(u, v)) cars.push([u, v, h, 1]);
  for (const v of [-9, -1, 6, 14, 22, 31]) for (let u = u0 + 6; u < -70; u += 2.75) if (hash(u, v) > 0.76 && !busy(u, v)) cars.push([u, v, h, 1]);
  for (let v = -12; v < 32; v += 2.75) if (hash(v, 7) > 0.6) cars.push([u1 - 5, v, h, 0]);
  for (let v = -13; v < 34; v += 11.2) for (const o of [0, 2.1]) for (let u = -44; u < u1 - 11; u += 1.3) if (hash(Math.floor(u / 9), v + o) > 0.45 && hash(u, v + o) > 0.25 && Math.abs(u - 8) > 2.5 && !busy(u, v + o)) bikes.push([u, v + o, h]);
  s.bikes.forEach((q) => { const c = pairs(q), xs = c.map((e) => e[0]), ys = c.map((e) => e[1]); for (let u = Math.min(...xs); u < Math.max(...xs); u += 4.4) for (const o of [0, 2.1]) for (let v = Math.min(...ys); v < Math.max(...ys); v += 1.3) if (inside(c, u + o - 1, v) && inside(c, u + o + 1, v) && hash(u + o, v) > 0.6) bikes.push([u + o, v, 0.02, 1]); });
  // parked in small groups, so the roof reads as a car park without looking crowded
  const O = new THREE.Object3D(), paint = new THREE.Color(), set = (geo: THREE.BufferGeometry, l: number[][], c: string[], turn: (q: number[], i: number) => number) => {
    const mesh = new THREE.InstancedMesh(geo, M.roof, l.length); mesh.raycast = () => {};
    l.forEach((q, i) => { O.position.set(q[0], q[2], -q[1]); O.rotation.y = turn(q, i); O.updateMatrix(); mesh.setMatrixAt(i, O.matrix); mesh.setColorAt(i, paint.set(c[Math.floor(hash(i, 4) * c.length)])); }); g.add(mesh);
  };
  set(new Parts().add(box(4.1, 0.75, 1.75, 0, 0.62, 0), "#ffffff").add(box(2.2, 0.6, 1.55, -0.2, 1.27, 0), "#56616a").build(), cars, ["#f4f3ef", "#f4f3ef", "#ecebe6", "#c9ccce", "#8d9296", "#3f4447", "#a92f2a", "#34506e"], (q) => (q[3] ? Math.PI / 2 : 0));
  set(new Parts().add(box(1.75, 0.5, 0.26, 0, 0.42, 0), "#d8d8d8").add(box(0.7, 0.24, 0.34, -0.25, 0.8, 0), "#6b6b6b").build(), bikes, ["#33363a", "#25282b", "#4a4d50", "#6b2c2a", "#2f4560", "#8a8c8e"], (q) => (q[3] ? 0 : Math.PI / 2));
  return g;
}

/** Overhead line masts beside the tracks, in site metres. */
export function trackMasts(s: StationData) {
  const p = new Parts(), { at, turn } = s.model, c = Math.cos(turn), n = Math.sin(turn);
  s.tracks.forEach((q) => { const r = pairs(q); let left = 30; for (let i = 0; i + 1 < r.length; i++) { const [a, b] = [r[i], r[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    for (; left < L; left += 62) { const x = a[0] + t[0] * left - t[1] * 2.7, y = a[1] + t[1] * left + t[0] * 2.7, dx = x - at[0], dy = y - at[1]; if (Math.hypot(dx, dy) > 1300 || (Math.abs(dx * c + dy * n) < 142 && Math.abs(dy * c - dx * n) < 42)) continue;
      p.add(box(0.3, 8, 0.3, x, 4, -y), "#8d9294"); bar(p, [x, 7, y], [x + t[1] * 3.4, 7.4, y - t[0] * 3.4], 0.2, "#8d9294"); }
    left -= L; } });
  return p.build();
}
