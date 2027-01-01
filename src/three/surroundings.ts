import * as THREE from "three";
import { hillRoad } from "./hillRoad";
import { landmarks } from "@/lib/places";
import type { Ring } from "@/lib/plans";
import { box, boxOf, cyl, extrude, flat, hash, Parts } from "./kit";
import { tree } from "./interiors";
import { amphitheatre } from "./amphitheatre";
import { fuelStation } from "./fuelStation";
import { PARK_GROUND, parkPlanting, parkStructures, type ParkData } from "./centralPark";
import { paintGrounds, schoolFittings, type SchoolGrounds } from "./schoolGrounds";
import { flyovers } from "./flyover";
import { paintStation, stationModel, trackMasts, type StationData } from "./station";
import { gardenFittings, paintGarden, type Garden } from "./garden";
import { paintPlayground, playgroundFittings, type Playground } from "./playground";
import { CREAM, metroStation, metroTrains, TEAL } from "./metro";
import { landingPlane, localTrain } from "./actors";
import { boarding, metroRun, nextCall, pointAt, trainsAt } from "./metroRun";
import { airport, paintAirport, paintField, planNames, type AirportData } from "./airport";
import type { Materials } from "./materials";

/** Real context around the plot, prepared by tools/osm/build.py. Coordinates are flat [x, y, x, y…] metres in the CAD frame. */
interface Grid { earth?: number; x0: number; y0: number; step: number; rows: number[][] }
interface Data {
  hills: Grid; patches: Grid[]; falls: number[][]; streams: number[][]; hillway: number[][]; river: number[][]; walks: number[][]; concrete: number[][]; corner: { tiers: number[][]; stage: number[]; round: number[]; gate: number[] }; bush: [number, number][]; buildings: number[][]; roads: number[][]; paths: number[][]; rail: number[][];
  stations: number[][]; water: number[][]; wetland: number[][]; park: number[][]; open: number[][]; golf: number[][]; sand: number[][]; trees: [number, number][]; pines: [number, number][]; temple: [number, number, number]; amph: [number, number, number]; centralPark: ParkData;
  schools: SchoolGrounds; playground: Playground; garden: Garden; hospital: { ring: number[]; drives: number[][]; courts: number[][]; field: number[]; lawn: number[] };
  station?: StationData;
}
const JOIN = ["roads", "buildings", "water", "wetland", "park", "rail", "stations", "trees"] as const;
type South = StationData & Pick<Data, (typeof JOIN)[number]>;
type Airfield = AirportData & Pick<Data, "roads" | "water" | "wetland">;
let pending: Promise<Data> | null = null;
const read = <T,>(name: string) => fetch(`/data/${name}.json`).then((r) => { if (!r.ok) throw new Error(`${name} ${r.status}`); return r.json() as Promise<T>; });
/** The main map, joined by the ground around the railway station to its south. The map still opens if that part cannot load. */
export const loadSurroundings = () => (pending ??= Promise.all([read<Data>("surroundings"), read<South>("station").catch(() => null)]).then(([main, s]): Data => s ? { ...main, ...Object.fromEntries(JOIN.map((k) => [k, [...main[k], ...s[k]]])), station: s } : main).catch((e) => { pending = null; throw e; }));
/** The airport and the creek country on the way to it: a separate file, read only when someone looks that way. */
export const loadAirport = () => read<Airfield>("airport");

const pairs = (a: number[], from = 0): Ring => { const o: Ring = []; for (let i = from; i + 1 < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
/** Collects raw triangles; far cheaper than thousands of small geometries. */
class Tris {
  p: number[] = []; c: number[] = []; uv: number[] = [];
  v(x: number, h: number, y: number, k: THREE.Color, u = 0, v = 0) { this.p.push(x, h, -y); this.c.push(k.r, k.g, k.b); this.uv.push(u, v); }
  fill(r: Ring, h: number, k: THREE.Color) {
    const pts = r.map(([x, y]) => new THREE.Vector2(x, y));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [])) for (const i of THREE.ShapeUtils.area([pts[a], pts[b], pts[c]]) > 0 ? [a, b, c] : [a, c, b]) this.v(r[i][0], h, r[i][1], k);
  }
  /** Constant-width strip with mitred bends and rounded ends. */
  strip(r: Ring, w: number, h: number, k: THREE.Color, caps = true) {
    const q = w / 2, side = r.map(([x, y], i) => {
      const a = r[Math.max(0, i - 1)], b = r[Math.min(r.length - 1, i + 1)], n = (p: number[], s: number[]) => { const l = Math.hypot(s[0] - p[0], s[1] - p[1]) || 1; return [-(s[1] - p[1]) / l, (s[0] - p[0]) / l]; };
      const u = i ? n(a, [x, y]) : n([x, y], b), v = i < r.length - 1 ? n([x, y], b) : u, d = Math.max(0.35, 1 + u[0] * v[0] + u[1] * v[1]);
      return [((u[0] + v[0]) / d) * q, ((u[1] + v[1]) / d) * q];
    });
    for (let i = 0; i + 1 < r.length; i++) {
      const [a, b] = [r[i], r[i + 1]], [s, t] = [side[i], side[i + 1]];
      this.v(a[0] - s[0], h, a[1] - s[1], k); this.v(b[0] - t[0], h, b[1] - t[1], k); this.v(b[0] + t[0], h, b[1] + t[1], k);
      this.v(a[0] - s[0], h, a[1] - s[1], k); this.v(b[0] + t[0], h, b[1] + t[1], k); this.v(a[0] + s[0], h, a[1] + s[1], k);
    }
    if (caps) for (const [x, y] of [r[0], r[r.length - 1]]) for (let j = 0; j < 8; j++) { const a = (j * Math.PI) / 4, b = a + Math.PI / 4; this.v(x, h, y, k); this.v(x + Math.cos(a) * q, h, y + Math.sin(a) * q, k); this.v(x + Math.cos(b) * q, h, y + Math.sin(b) * q, k); }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals(); g.computeBoundingSphere();
    return g;
  }
}
const col = (c: string) => new THREE.Color(c);
const WALLS = ["#e9e1d1", "#dcd5c8", "#e6d3b8", "#d9cfc4", "#efe8dc", "#d3d0c9", "#e2c9b0", "#cfd4d2"].map(col), SCHOOL = col("#d99a5b"), WARD = ["#efe6d6", "#e8dcc8", "#f3ece0"].map(col), ROOF = col("#c4beb2"), TILE = col("#b8674a");

/** Curved temple spire with its gold finial. */
function spire(p: Parts, x: number, y: number, base: number, r: number, h: number, stone: string) {
  const pts = [[1, 0], [1, 0.08], [0.94, 0.1], [0.9, 0.3], [0.76, 0.54], [0.54, 0.76], [0.3, 0.92], [0.34, 0.95], [0.12, 1], [0, 1]].map(([a, b]) => new THREE.Vector2(a * r, b * h));
  p.add(new THREE.LatheGeometry(pts, 12).translate(x, base, -y), stone);
  p.add(new THREE.SphereGeometry(r * 0.15, 8, 6).translate(x, base + h + r * 0.1, -y), "#d9a83f").add(new THREE.ConeGeometry(r * 0.08, r * 0.55, 6).translate(x, base + h + r * 0.42, -y), "#d9a83f");
}
/** ISKCON temple and gardens. Layout follows the satellite image; heights and ornament are an artistic impression. */
function temple() {
  const p = new Parts(), stone = "#f3e9d6", trim = "#e2cfa9", dark = "#6b5a48", lawn = "#5f8f47", hedge = "#3f6b35", pave = "#dccfb8";
  const slab = (u0: number, v0: number, u1: number, v1: number, h0: number, h1: number, c: string) => p.add(boxOf([u0, v0, u1, v1], h0, h1), c);
  slab(-67, -22, 67, 103, -0.28, 0.05, pave);
  // gardens either side of the processional path
  for (const [u0, v0, u1, v1] of [[-58, 72, -13, 95], [-58, 46, -13, 69], [-58, 29, -13, 43], [13.5, 51, 58, 74], [13.5, 32, 58, 48]]) {
    slab(u0, v0, u1, v1, 0, 0.25, lawn);
    for (const [a, b, c, d] of [[u0, v0, u1, v0 + 1], [u0, v1 - 1, u1, v1], [u0, v0, u0 + 1, v1], [u1 - 1, v0, u1, v1]]) slab(a, b, c, d, 0, 1.1, hedge);
    for (let u = u0 + 5; u < u1 - 3; u += 8) tree(p, u, v1 - 0.6, 1.1, 0.2, 1);
  }
  slab(-6.2, 28, 6.4, 101, 0.05, 0.4, "#efe4cf"); for (let v = 31; v < 100; v += 4) slab(-5, v, 5.2, v + 0.6, 0.4, 0.45, "#c9ae7c");
  slab(14, 78, 61, 102, 0.05, 0.6, trim); slab(19, 81, 56, 97, 0.6, 0.9, "#cdb98f"); slab(22, 83.5, 52, 94.5, 0.9, 1.0, "#4aa3bf");
  slab(-10, 99, 10, 102, 0, 1.2, trim); for (const u of [-8, 8]) { slab(u - 1.3, 99, u + 1.3, 102, 0, 9, stone); spire(p, u, 100.5, 9, 1.5, 3.4, stone); } slab(-9.3, 99.5, 9.3, 101.5, 7, 9, trim);
  // main hall, raised sanctum and the two residential wings
  slab(-43.5, -21.5, 43.5, 18.5, 0, 1.6, trim); slab(-42, -20, 42, 17, 1.6, 15, stone); slab(-43, -21, 43, 18, 14.4, 15.4, trim); slab(-43, -21, 43, 18, 8, 8.5, trim);
  slab(-15, -19, 13, 17.4, 15, 21, stone); slab(-15.8, -19.8, 13.8, 18, 20.4, 21.3, trim);
  slab(-9, 17, 8.5, 30, 0, 1.4, trim); slab(-9, 17, 8.5, 29, 9.5, 11, trim); for (const u of [-8, -2.8, 2.4, 7.6]) for (const v of [28, 22]) p.add(cyl(0.6, 8.3, u, 5.5, -v, 10), stone);
  for (const [u0, v0, u1, v1] of [[-64, -20, -47, 13], [46, -14, 66, 20.5]]) { slab(u0, v0, u1, v1, 0, 14, stone); slab(u0 - 0.6, v0 - 0.6, u1 + 0.6, v1 + 0.6, 13.6, 14.5, trim); for (let v = v0 + 3; v < v1 - 2; v += 4.6) for (const h of [2.2, 6, 9.8]) for (const u of [u0, u1]) p.add(box(0.2, 2.2, 1.7, u, h + 1.1, -v), dark); }
  // arched bays around the hall
  const arch = (w: number, h: number) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, Math.PI, 0, true); s.lineTo(w / 2, 0); return new THREE.ShapeGeometry(s, 5); };
  for (const [h, base] of [[5.6, 2], [4.6, 9.2]]) {
    for (let u = -38; u <= 38; u += 5.8) { if (Math.abs(u) > 9) p.add(arch(3, h).rotateY(Math.PI).translate(u, base, -17.06), dark); p.add(arch(3, h).translate(u, base, 20.06), dark); }
    for (let v = -15.5; v <= 13; v += 5.8) { p.add(arch(3, h).rotateY(Math.PI / 2).translate(42.06, base, -v), dark); p.add(arch(3, h).rotateY(-Math.PI / 2).translate(-42.06, base, -v), dark); }
  }
  // spires over the sanctum, small domes around the roof
  spire(p, -1, -10, 21.3, 5.2, 19, stone); spire(p, -9.6, -10, 21.3, 3.7, 13, stone); spire(p, 7.6, -10, 21.3, 3.7, 13, stone); spire(p, -1, 5, 21.3, 3.4, 8.5, stone);
  for (const [u, v] of [[-38, 5], [-38, -3], [-38, -11], [-30, 11.5], [-30, -17], [36, 14], [36, 1], [36, -7], [28, -14.5], [-55, -4], [56, 3]]) { const b = Math.abs(u) > 44 ? 14.5 : 15.4; slab(u - 1.7, v - 1.7, u + 1.7, v + 1.7, b, b + 2.4, trim); spire(p, u, v, b + 2.4, 1.8, 3.4, stone); }
  return p.build();
}
/** Layered conifer used on the golf course. */
function pine(c: string) {
  const p = new Parts().add(cyl(0.35, 3, 0, 1.5, 0, 6), "#6a4e38");
  [[2.9, 5, 4], [2.3, 4.4, 6.8], [1.6, 4, 9.4]].forEach(([r, h, y], i) => p.add(new THREE.ConeGeometry(r, h, 8).rotateY(i).translate(0, y, 0), c));
  return p.build();
}

/** Splits a line into 14 m dashes with 9 m gaps, following its bends. */
function dashes(r: Ring) {
  const out: Ring[] = []; let on = true, left = 14, cur: Ring = [r[0]];
  for (let i = 0; i + 1 < r.length; i++) {
    let [x, y] = r[i]; const [u, v] = r[i + 1]; let L = Math.hypot(u - x, v - y);
    while (L > left) { const t = left / L; x += (u - x) * t; y += (v - y) * t; L -= left; if (on) { cur.push([x, y]); out.push(cur); } on = !on; left = on ? 14 : 9; cur = [[x, y]]; }
    left -= L; if (on) cur.push([u, v]);
  }
  if (on && cur.length > 1) out.push(cur);
  return out;
}

/** Weathered concrete: warm grey slabs with joints, soft stains and slight tone changes. One tile covers 40 m. */
function concreteGround() {
  const N = 512, c = document.createElement("canvas"); c.width = c.height = N;
  const x = c.getContext("2d")!, slab = N / 8; x.fillStyle = "#b9b3a7"; x.fillRect(0, 0, N, N);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const t = hash(i + 1, j + 3); x.fillStyle = t > 0.5 ? `rgba(255,250,238,${(t - 0.5) * 0.3})` : `rgba(70,62,52,${(0.5 - t) * 0.24})`; x.fillRect(i * slab, j * slab, slab, slab); }
  for (let i = 0; i < 26; i++) { // stains, wrapped so the tile repeats cleanly
    const u = hash(i, 11) * N, v = hash(i, 23) * N, r = 18 + hash(i, 5) * 60;
    for (const a of [-N, 0, N]) for (const b of [-N, 0, N]) { const g = x.createRadialGradient(u + a, v + b, 0, u + a, v + b, r); g.addColorStop(0, i % 3 ? "rgba(82,72,58,.13)" : "rgba(255,250,240,.16)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(u + a - r, v + b - r, r * 2, r * 2); }
  }
  x.strokeStyle = "rgba(88,80,68,.5)"; x.lineWidth = 1.5; for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(i * slab + 0.75, 0); x.lineTo(i * slab + 0.75, N); x.moveTo(0, i * slab + 0.75); x.lineTo(N, i * slab + 0.75); x.stroke(); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1 / 40, 1 / 40); map.anisotropy = 8;
  return new THREE.MeshLambertMaterial({ map, depthWrite: false });
}
/** Lettering painted flat on the ground, reading with north up like the sector plan. */
function groundText(text: string, width: number, under?: string) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 400;
  const x = c.getContext("2d")!; x.fillStyle = "#3f2f49"; x.textAlign = "center"; x.textBaseline = "middle"; const write = (s: string, px: number, y: number, most: number) => { const font = (k: number) => `700 ${k}px ${getComputedStyle(document.body).fontFamily}`; x.font = font(px); x.font = font(Math.min(px, (px * most) / x.measureText(s).width)); x.fillText(s, 512, y); };
  if (under) { write(text, 380, 150, 1000); write(under, 84, 290, 1000); } else write(text, 380, 215, 1000);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, width * (400 / 1024)).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false }));
  m.renderOrder = -4; m.raycast = () => {};
  return m;
}

/** The moving metro trains: `place` puts them where they are after this many seconds, `at` only says where that is, `next` is the wait for a train at Central Park station. */
export interface Trains { place: (t: number) => void; at: (t: number) => [number, number][]; next: (t: number) => number; /** See metroRun.ts. */ board: (t: number, lead: number) => { start: number; train: number } | null; /** The point this many metres ahead of the middle of a train. */ ahead: (t: number, train: number, d: number) => [number, number] }
/** Built in small steps; run it with inStages. */
export function* buildSurroundings(d: Data, M: Materials): Generator<void, THREE.Group> {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, order = 0, cast = false) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = order; m.castShadow = cast; m.receiveShadow = true; m.raycast = () => {}; g.add(m); return m; };

  // Ground, painted from the bottom up
  let land = new Tris(); const G = -0.31;
  const paint = (l: number[][], c: string) => l.forEach((q) => land.fill(pairs(q), G, col(c)));
  paint(d.open, "#a5a27a"); paint(d.wetland, "#66784f"); paint(d.golf, "#6f9a4c"); paint(d.park, "#7a9f58");
  add(land.build(), M.flat, -12); land = new Tris(); yield;
  // Proposed parks and zones sit between the ground and today's water and roads
  const plan = new Tris(), concrete = concreteGround();
  landmarks.forEach((l) => { if (l.proposed && l.ring) plan.fill(pairs(l.ring), G, col(l.kind === "Park" ? "#8fb968" : "#b9a5bd")); });
  d.concrete.forEach((q) => add(flat([pairs(q)], G), concrete, -11)); // C+R plots
  d.walks.forEach((q) => plan.fill(pairs(q), G, col("#d8d2bd")));
  PARK_GROUND.forEach(([k, c]) => (d.centralPark[k] as number[][]).forEach((q) => plan.fill(pairs(q), G, col(c))));
  add(plan.build(), M.flat, -11); yield;
  paint(d.sand, "#e0d2a6"); 
  // Kharghar river in monsoon flow: banks first, then water, so it runs cleanly into mapped ponds. Roads are painted later and cross over it.
  d.river.forEach((q) => land.strip(pairs(q, 1), q[0] + 5, G, col("#7d8a58"))); paint(d.water, "#4f8ea6"); d.river.forEach((q) => land.strip(pairs(q, 1), q[0], G, col("#4f8ea6")));
  d.centralPark.trails.forEach((q) => land.strip(pairs(q), 4.6, G, col("#c2a185")));
  d.paths.forEach((q) => land.strip(pairs(q), 3, G, col("#cfc5ad"), false));
  paintGrounds(d.schools, (r, c) => land.fill(pairs(r), G, col(c)), (r, w, c) => land.strip(pairs(r), w, G, col(c), false));
  const fill = (r: number[], c: string) => land.fill(pairs(r), G, col(c)), line = (r: number[], w: number, c: string) => land.strip(pairs(r), w, G, col(c), false);
  paintPlayground(d.playground, fill, line); paintGarden(d.garden, fill, line); yield;
  { // Tata Hospital campus: wooded ground, inner drives, courts and playing field
    const h = d.hospital, white = col("#eef0e8"); land.fill(pairs(h.ring), G, col("#7f9a5c")); land.fill(pairs(h.lawn), G, col("#6fa05a")); land.fill(pairs(h.field), G, col("#b39a78"));
    h.drives.forEach((q) => land.strip(pairs(q), 8, G, col("#c9c1b0"))); h.drives.forEach((q) => land.strip(pairs(q), 5.6, G, col("#66676a")));
    h.courts.forEach((q) => { const r = pairs(q); land.fill(r, G, col("#5d8a72")); land.strip([...r, r[0]], 0.4, G, white, false); });
  }
  yield;
  const edge = col("#b8b1a2"), tar = col("#55575a"), main = col("#4c4e51"), dash = col("#d2cdbf");
  for (const q of d.roads) { land.strip(pairs(q, 1), q[0] + 3.4, G, edge); yield; }
  for (const q of d.roads) { land.strip(pairs(q, 1), q[0], G, q[0] > 8 ? main : tar); yield; }
  d.roads.filter((q) => q[0] > 8 && q[0] < 14).forEach((q) => land.strip(pairs(q, 1), 0.35, G, dash, false));
  if (d.station) paintStation(d.station, (r, c) => land.fill(r, G, col(c)), (r, w, c) => land.strip(r, w, G, col(c), false));
  add(land.build(), M.flat, -10); yield;

  // Hills from open terrain data
  const { x0, y0, step, rows } = d.hills, hill = new Tris(), low = col("#87935f"), high = col("#5f7a45"), dry = col("#9a835c");
  const at = (i: number, j: number) => rows[j]?.[i] ?? 0;
  const inside = (p: Grid, x: number, y: number) => x >= p.x0 && y >= p.y0 && x < p.x0 + p.step * (p.rows[0].length - 1) && y < p.y0 + p.step * (p.rows.length - 1);
  /** Height of the drawn triangle under a point, so whatever is laid on the ground sits on it. */
  const height = (x: number, y: number) => {
    const p = d.patches.find((q) => inside(q, x, y)) ?? d.hills, u = (x - p.x0) / p.step, v = (y - p.y0) / p.step, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, z = (m: number, n: number) => p.rows[n]?.[m] ?? 0;
    const h0 = z(i, j), h1 = z(i + 1, j), h2 = z(i + 1, j + 1), h3 = z(i, j + 1);
    return a >= b ? h0 + (h1 - h0) * a + (h2 - h1) * b : h0 + (h2 - h3) * a + (h3 - h0) * b;
  };
  for (let j = 0; j + 1 < rows.length; j++, yield) for (let i = 0; i + 1 < rows[0].length; i++) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]; if (q.every(([a, b]) => at(a, b) < 3) || d.patches.some((p) => inside(p, x0 + (i + 0.5) * step, y0 + (j + 0.5) * step))) continue;
    for (const k of [0, 1, 2, 0, 2, 3]) { const [a, b] = q[k], h = at(a, b), n = hash(a, b); hill.v(x0 + a * step, h - 0.4, y0 + b * step, (n > 0.72 ? dry : low).clone().lerp(high, Math.min(1, h / 130) * (0.55 + n * 0.45))); }
  }
  // Fine ground at the waterfalls: bare basalt where it is steep, monsoon green elsewhere
  const moss = col("#6f8f4a"), lush = col("#4f7540"), rock = [col("#4b4548"), col("#565053"), col("#413c40")], rust = col("#6a4a42"), earth = ["#8b7a50", "#7d7b4c", "#978259"].map(col);
  for (const p of d.patches) for (let j = 0; j + 1 < p.rows.length; j++, yield) for (let i = 0; i + 1 < p.rows[0].length; i++) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], h = q.map(([a, b]) => p.rows[b][a]), n = hash(i, j); if (h.every((e) => e < 1)) continue;
    const steep = (Math.max(...h) - Math.min(...h)) / p.step, mid = (h[0] + h[2]) / 2, green = moss.clone().lerp(lush, Math.min(1, mid / 150) * 0.8 + n * 0.14);
    const face = p.earth ? earth[Math.floor(n * 3)] : mid > 58 && mid < 74 && n > 0.55 ? rust : rock[Math.floor(mid / 9 + n * 1.4) % 3], c = green.lerp(face, THREE.MathUtils.smoothstep(steep, 1.05, 1.7));
    for (const k of [0, 1, 2, 0, 2, 3]) hill.v(p.x0 + q[k][0] * p.step, h[k] - 0.4, p.y0 + q[k][1] * p.step, c);
  }
  add(hill.build(), M.roof); yield;

  // Falls and streams follow the ground in short steps. The falls are drawn a little wider than life so they read from a distance.
  const wet = new Tris(), white = ["#ffffff", "#e6f1f5", "#f6fbfd", "#d5e7ee"].map(col), brook = ["#b4d3dc", "#c6dfe6", "#a6c9d4"].map(col);
  const raised = (x: number, y: number) => d.patches.some((p) => inside(p, x, y)) || [0, 1, 2, 3].some((k) => at(Math.floor((x - x0) / step) + (k & 1), Math.floor((y - y0) / step) + (k >> 1)) >= 3);
  const lay = (q: number[], strands: number, pal: THREE.Color[], up: number, len: number) => {
    const r = pairs(q, 1), w = q[0], normal = (i: number) => { const a = r[i], b = r[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
    const side = r.map((_, i) => { const u = normal(Math.max(0, i - 1)), v = normal(Math.min(r.length - 2, i)), d = Math.max(0.35, 1 + u[0] * v[0] + u[1] * v[1]); return [(u[0] + v[0]) / d, (u[1] + v[1]) / d]; }); // pieces share their corners at a bend
    for (let i = 0; i + 1 < r.length; i++) {
      const [a, b] = [r[i], r[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = Math.max(1, Math.ceil(L / len)), [s0, s1] = [side[i], side[i + 1]];
      const pt = (t: number, s: number): [number, number, number] => { const o = (s / strands - 0.5) * w, x = a[0] + (b[0] - a[0]) * t + (s0[0] + (s1[0] - s0[0]) * t) * o, y = a[1] + (b[1] - a[1]) * t + (s0[1] + (s1[1] - s0[1]) * t) * o; return [x, height(x, y) + up, y]; };
      for (let m = 0; m < n; m++) for (let s = 0; s < strands; s++) {
        const f = (m + 0.5) / n; if (!raised(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f)) continue; // level ground is painted instead
        const c = pal[Math.floor(hash(s + i, m + i * 7) * pal.length)], A = pt(m / n, s), B = pt((m + 1) / n, s), C = pt((m + 1) / n, s + 1), D = pt(m / n, s + 1);
        for (const v of [A, B, C, A, C, D]) wet.v(v[0], v[1], v[2], c);
      }
    }
  };
  for (const q of d.river) { lay(q, 2, ["#4f8ea6", "#5998af", "#64a1b7"].map(col), 0.7, 6); yield; }
  for (const q of d.streams) { lay(q, 2, brook, 0.7, 6); yield; }
  // roads that climb the foot of the hills
  for (const q of d.roads) { lay([q[0] + 3.4, ...q.slice(1)], 2, [edge], 0.8, 5); lay(q, 2, [q[0] > 8 ? main : tar], 1.1, 5); yield; }
  hillRoad(d.hillway, wet); yield;
  for (const q of d.falls) { // walk down the cliff by height and find the rock face at each step
    const pts: number[][] = []; for (let i = 1; i + 2 < q.length; i += 3) pts.push(q.slice(i, i + 3));
    const face = (y: number, h: number) => { let x = q[0]; while (x < q[0] + 90 && height(x + 0.5, y) > h) x += 0.5; return x + 1.8; };
    const S = 6, row = (y: number, h: number, w: number) => Array.from({ length: S + 1 }, (_, s) => { const Y = y + (s / S - 0.5) * w; return [face(Y, h), h, Y]; });
    let last = row(pts[0][0], pts[0][1], pts[0][2]);
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = [pts[i], pts[i + 1]], n = Math.max(2, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 2));
      for (let m = 1; m <= n; m++) {
        const t = m / n, next = row(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t);
        for (let s = 0; s < S; s++) for (const v of [last[s], next[s], next[s + 1], last[s], next[s + 1], last[s + 1]]) wet.v(v[0], v[1], v[2], white[Math.floor(hash(s, (m >> 3) + i * 5) * 4)]);
        last = next;
      }
    }
  }
  yield; add(wet.build(), M.roof); yield;

  // Buildings: walls share one window texture, 13 m per repeat
  const near = { w: new Tris(), r: new Tris() }, far = { w: new Tris(), r: new Tris() };
  for (const [n, q] of d.buildings.entries()) {
    const h = q[0], r = pairs(q, 2), t = r.some(([x, y]) => Math.hypot(x, y) < 110) ? near : far, low = q[1] === 2 || q[1] === 3, c = q[1] === 1 ? SCHOOL : q[1] > 3 ? WARD[n % 3] : WALLS[(hash(n, 3) * WALLS.length) | 0], base = height(r[0][0], r[0][1]) - 0.3;
    // Bungalows (2, or 3 with a red roof): two floors, and a smaller set-back room when they have a third
    const cx = r.reduce((k, p) => k + p[0], 0) / r.length, cy = r.reduce((k, p) => k + p[1], 0) / r.length, roof = q[1] === 3 || q[1] === 4 ? TILE : ROOF.clone().lerp(c, 0.45);
    const block = (r: [number, number][], base: number, h: number) => { let s = hash(n, 1) * 13; r.forEach(([x, y], i) => {
      const [u, v] = r[(i + 1) % r.length], e = s + Math.hypot(u - x, v - y), T = base + h, a = 0, b = h; // canvas textures repeat by metre through the material
      t.w.v(x, base, y, c, s, a); t.w.v(u, base, v, c, e, a); t.w.v(u, T, v, c, e, b); t.w.v(x, base, y, c, s, a); t.w.v(u, T, v, c, e, b); t.w.v(x, T, y, c, s, b); s = e;
    }); t.r.fill(r, base + h, roof); };
    block(r, base, low ? 7 : h);
    if (low && h > 7) block(r.map(([x, y]): [number, number] => [cx + (x - cx) * 0.62, cy + (y - cy) * 0.62]), base + 7, h - 7);
    yield;
  }
  { // Vishwajyot International School: a square block around a round courtyard
    const r = pairs(d.schools.quad), [cx, cy, R] = d.schools.yard, h = 14, N = 72, wall = (a: number[], b: number[], s: number) => { const e = s + Math.hypot(b[0] - a[0], b[1] - a[1]); for (const [p, H, u, v] of [[a, 0, s, 0], [b, 0, e, 0], [b, h, e, h], [a, 0, s, 0], [b, h, e, h], [a, h, s, h]] as [number[], number, number, number][]) near.w.v(p[0], H - 0.3, p[1], SCHOOL, u, v); return e; };
    let s = 0; r.forEach((p, i) => { s = wall(p, r[(i + 1) % r.length], s); });
    const rim = (i: number) => [cx + Math.cos((i / N) * Math.PI * 2) * R, cy + Math.sin((i / N) * Math.PI * 2) * R]; s = 0;
    for (let i = 0; i < N; i++) s = wall(rim(i + 1), rim(i), s); // faces the courtyard
    const roof = ROOF.clone().lerp(SCHOOL, 0.45), pts = r.map(([x, y]) => new THREE.Vector2(x, y)), hole = Array.from({ length: N }, (_, i) => new THREE.Vector2(...(rim(N - i) as [number, number]))), all = [...pts, ...hole];
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(pts, [hole])) for (const i of THREE.ShapeUtils.area([all[a], all[b], all[c]]) > 0 ? [a, b, c] : [a, c, b]) near.r.v(all[i].x, h - 0.3, all[i].y, roof);
  }
  for (const [t, cast] of [[near, true], [far, false]] as const) { add(t.w.build(), M.city, 0, cast); add(t.r.build(), M.roof, 0, cast); yield; }

  // Elevated metro line and its stations
  const metro = new Parts(), deck = new Tris(), beam = col("#c9c5bb"), under = col("#a7a39a");
  d.rail.forEach((q) => {
    const r = pairs(q); deck.strip(r, 5.2, 11, beam, false);
    let left = 6;
    for (let i = 0; i + 1 < r.length; i++) {
      const [a, b] = [r[i], r[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (-(b[1] - a[1]) / L) * 2.6, ny = ((b[0] - a[0]) / L) * 2.6;
      for (const s of [1, -1]) { const [p, o] = s > 0 ? [b, a] : [a, b], X = nx * s, Y = ny * s; [[p, 9.2], [o, 9.2], [o, 12], [p, 9.2], [o, 12], [p, 12]].forEach(([z, h]) => deck.v((z as number[])[0] + X, h as number, (z as number[])[1] + Y, under)); }
      for (; left < L; left += 28) { const x = a[0] + ((b[0] - a[0]) * left) / L, y = a[1] + ((b[1] - a[1]) * left) / L; if (Math.hypot(x, y) < 2000 || y < -1900) metro.add(new THREE.CylinderGeometry(0.9, 0.9, 9.5, 6).translate(x, 4.5, -y), "#b5b1a7"); }
      left -= L;
    }
  });
  const stop = landmarks.find((l) => l.kind === "Metro"), here = stop && d.stations.find((q) => Math.hypot(q[0] - stop.at[0], q[1] - stop.at[1]) < 160); // Central Park station is modelled in full; the others stay simple blocks in the same colours
  if (here) { const s = metroStation(d.rail.map((q) => pairs(q)), pairs(here)); add(s.p.build(), M.roof); add(s.pane.build(), M.pane); add(s.lamp.build(), M.lamplit); }
  const run = metroRun(d.rail.map((q) => pairs(q)), d.stations.map((q) => pairs(q)), here && pairs(here));
  if (run) { const t = metroTrains(run, M); g.add(t.group); g.userData.trains = { place: t.place, at: (s: number) => trainsAt(run, s).map(({ track, at }) => pointAt(track, at)), next: (s: number) => nextCall(run, s), board: (s: number, lead: number) => boarding(run, s, lead), ahead: (s: number, n: number, d: number) => { const w = trainsAt(run, s)[n]; return pointAt(w.track, w.at + d); } } satisfies Trains; }
  const halls = new Tris(); // openings of the other stations, at the two ends the track runs through: wall-coloured by day, lit in the evening
  const across = (a: number[], b: number[]) => { const o = (p: number[], q: number[], e: number[]) => (q[0] - p[0]) * (e[1] - p[1]) - (q[1] - p[1]) * (e[0] - p[0]); return d.rail.some((l) => { const t = pairs(l); return t.some((p, i) => i > 0 && o(a, b, p) * o(a, b, t[i - 1]) < 0 && o(p, t[i - 1], a) * o(p, t[i - 1], b) < 0); }); };
  d.stations.forEach((q) => { if (q === here) return; const r = pairs(q), wall = col(CREAM), roof = col(TEAL); r.forEach(([x, y], i) => { const [u, v] = r[(i + 1) % r.length], L = Math.hypot(u - x, v - y) || 1, out = [((v - y) / L) * 0.25, ((x - u) / L) * 0.25], at = (d: number) => [x + ((u - x) * d) / L + out[0], y + ((v - y) * d) / L + out[1]], face = (t: Tris, [a, b]: number[], [c, e]: number[], lo: number, hi: number) => [[a, b, lo], [c, e, lo], [c, e, hi], [a, b, lo], [c, e, hi], [a, b, hi]].forEach(([X, Y, h]) => t.v(X, h, Y, wall));
    face(deck, [x, y], [u, v], 6, 19); if (across([x, y], [u, v])) face(halls, at(1.2), at(L - 1.2), 11.2, 17.8); }); deck.fill(r, 19, roof); }); add(halls.build(), M.lamplit);
  add(deck.build(), M.roof); if (!metro.empty) add(metro.build(), M.roof); yield;

  // Trees
  const O = new THREE.Object3D(), full = (x: number, y: number) => Math.hypot(x, y) < 352 || Math.hypot(x - d.garden.pond[0], y - d.garden.pond[1]) < 64, close = d.trees.filter(([x, y]) => full(x, y)), rest = d.trees.filter(([x, y]) => !full(x, y)); // full trees nearby, as far as the Sector 19 parks
  const plant = (geo: THREE.BufferGeometry, l: [number, number][], base: number) => { const m = new THREE.InstancedMesh(geo, M.crown, l.length); l.forEach(([x, y], i) => { O.position.set(x, height(x, y) - 0.3, -y); O.rotation.y = i * 1.7; O.scale.setScalar(base + hash(i, 9) * 0.6); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); m.castShadow = base < 1.2; m.raycast = () => {}; g.add(m); };
  [0, 1, 2].forEach((k) => { const t = new Parts(); tree(t, 0, 0, 2.6 + k * 0.4, 0, k); plant(t.build(), close.filter((_, i) => i % 3 === k), 0.8); });
  ["#47703a", "#5a8443"].forEach((c, k) => plant(new Parts().add(new THREE.IcosahedronGeometry(3.4, 0).translate(0, 4, 0), c).build(), rest.filter((_, i) => i % 2 === k), 1.2));

  ["#3f6b38", "#547f40"].forEach((c, k) => plant(new Parts().add(new THREE.IcosahedronGeometry(3.4, 0).translate(0, 2.6, 0), c).build(), d.bush.filter((_, i) => i % 2 === k), 1.21));
  ["#2f5a37", "#3b6b3f"].forEach((c, k) => plant(pine(c), d.pines.filter((_, i) => i % 2 === k), 1.21));
  yield; g.add(fuelStation(M.roof)); yield; g.add(parkPlanting(d.centralPark, M.crown)); yield; add(parkStructures(d.centralPark), M.roof).position.y = -0.3; yield;
  add(schoolFittings(d.schools), M.roof); add(playgroundFittings(d.playground), M.roof, 0, true); add(gardenFittings(d.garden), M.roof, 0, true); yield;
  g.add(flyovers(M)); yield;
  if (d.station) { const t = localTrain(pairs(d.station.tracks[5]), d.station.model.at, d.station.model.turn, M); g.userData.local = t; g.add(t.group); g.add(stationModel(d.station, M)); yield; add(trackMasts(d.station), M.roof); yield; }
  const amph = add(amphitheatre(), M.roof, 0, true); amph.position.set(d.amph[0], -0.3, -d.amph[1]); amph.rotation.y = d.amph[2];
  yield; const iskcon = add(temple(), M.roof); iskcon.position.set(d.temple[0], -0.3, -d.temple[1]); iskcon.rotation.y = d.temple[2];

  // Proposed park corner beside the metro station: tiered seating, stage and round plaza, laid out from the sector plan
  yield; const park = new Parts(), hedge = "#4c7a3b", stoneP = "#e6dcc6";
  d.corner.tiers.forEach((q, i) => { const r = pairs(q), h = 1.9 - i * 0.6; park.add(extrude([r], -0.3, h - 0.12), i % 2 ? "#d9cdb3" : stoneP).add(extrude([r], h - 0.12, h), "#86a862"); });
  park.add(extrude([pairs(d.corner.stage)], -0.3, 0.55), "#efe6d3");
  const [rx, ry] = d.corner.round, band = (a: number, b: number, h: number, c: string) => { const s = new THREE.Shape().absarc(0, 0, b, 0, Math.PI * 2, false); s.holes.push(new THREE.Path().absarc(0, 0, a, 0, Math.PI * 2, true)); park.add(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 40 }).rotateX(-Math.PI / 2).translate(rx, -0.3, -ry), c); };
  band(8.4, 9.6, 1.1, stoneP); band(16.6, 18.8, 1.1, hedge); park.add(new THREE.CylinderGeometry(8.4, 8.4, 0.9, 40).translate(rx, 0.15, -ry), "#7da356"); tree(park, rx, ry, 5.5, 0.5, 1);
  add(park.build(), M.roof);

  // Outlines that mark the named places
  const mark = new Tris(), gold = col("#e8b84f");
  landmarks.forEach((l) => { for (const q of [l.ring, l.more]) if (q) { const r = pairs(q), loop = [...r, r[0]]; if (l.proposed) dashes(loop).forEach((s) => mark.strip(s, 4, G, gold, false)); else mark.strip(loop, l.dist > 900 ? 9 : 4, G, gold); } });
  landmarks.forEach((l) => { if (l.kind === "Zone") { const t = groundText("DRC", 190); t.position.set(l.at[0], -0.28, -l.at[1]); g.add(t); } });
  add(mark.build(), M.flat, -5);
  return g;
}

const SEAM = -3760; // where the station map ends and the airport map begins
/** The airport with the ground between it and Kharghar. Its ground is painted around the main map's layers, so roads and water meet without a seam. */
export function* buildAirport(a: Airfield, M: Materials): Generator<void, THREE.Group> {
  const g = new THREE.Group(), G = -0.31; let land = new Tris();
  const layer = (order: number) => { const m = new THREE.Mesh(land.build(), M.flat); m.renderOrder = order; m.receiveShadow = true; m.raycast = () => {}; g.add(m); land = new Tris(); };
  const fill = (r: Ring, c: string) => land.fill(r, G, col(c)), strip = (r: Ring, w: number, c: string) => land.strip(r, w, G, col(c), false);
  const tuck = (q: number[]): Ring => pairs(q).map(([x, y]) => [x, y === SEAM ? y + 8 : y]); // runs a little under the station map, so no gap shows where they meet
  a.wetland.forEach((q) => fill(tuck(q), "#66784f")); paintField(a, fill, strip); layer(-12); yield;
  a.water.forEach((q) => fill(tuck(q), "#4f8ea6")); a.roads.forEach((q) => land.strip(pairs(q, 1), q[0] + 3.4, G, col("#b8b1a2"))); layer(-10.5); yield; // under the main map's roads
  a.roads.forEach((q) => land.strip(pairs(q, 1), q[0], G, col(q[0] > 8 ? "#4c4e51" : "#55575a"))); a.roads.filter((q) => q[0] > 8 && q[0] < 14).forEach((q) => strip(pairs(q, 1), 0.35, "#d2cdbf")); yield;
  paintAirport(a, fill, strip); layer(-9.9); yield; // over them
  g.add(yield* airport(a, M)); yield;
  const plane = landingPlane(M); g.userData.plane = plane; g.add(plane.group); yield;
  for (const n of planNames(a)) { const t = groundText(n.lines[0], n.width, n.lines[1]); t.position.set(n.at[0], -0.28, -n.at[1]); t.rotation.y = n.turn; g.add(t); yield; }
  return g;
}
