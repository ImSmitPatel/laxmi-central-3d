import * as THREE from "three";
import type { Ring } from "@/lib/plans";
import { box, Parts } from "./kit";
import type { Materials } from "./materials";
import { pointAt, TRAIN, TRAINS, trainsAt, type Run } from "./metroRun";

/** Central Park metro station with open ends, and the three-coach trains that run through it. Colours and shapes follow the client's photo; sizes are approximate. */
const DECK = 11, RAIL = DECK + 0.2, COACH = 21.6, GAP = 0.7, W = 1.45; // metres: viaduct top, rail top, coach length, gangway, half a coach's width
const SILVER = "#868e96", DARK = "#20262c", PINK = "#e0387f", RED = "#e2323c", STEEL = "#7d858c", TRUSS = "#e9e6d8";
/** Wall and roof colours shared by every metro station. */
export const CREAM = "#dccfa9", TEAL = "#55b3a6";
/** Panels either side of each window, nose to tail, as on the train in the photo. */
const PANELS = [
  ["#ee3b45", "#f0484a", "#f58a4b", "#f3d83a", "#f3d83a", "#f3d83a", "#f58a4b", "#f58a4b"],
  ["#e64fb4", "#e64fb4", "#d95fc6", "#d95fc6", "#dfe6a0", "#dfe6a0", "#f3d83a", "#f3d83a"],
  ["#f3d83a", "#f58a4b", "#f58a4b", "#f3d83a", "#f3d83a", "#f58a4b", "#f0484a", "#ee3b45"],
];

/** A side outline [distance from the nose, height] given a width that narrows towards the nose. */
function cab(outline: [number, number][]) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([s, h]) => new THREE.Vector2(s, h))), { depth: 2 * W, bevelEnabled: false }).translate(0, 0, -W), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const s = p.getX(i), k = THREE.MathUtils.clamp(0.74 + s * 0.2, 0, 1); p.setXYZ(i, p.getZ(i) * k, p.getY(i), -s); }
  g.computeVertexNormals(); return g;
}
/** What a model is made of: plain parts, windows that glow in the evening, and surfaces lit from inside in the evening. */
export interface Lit { p: Parts; pane: Parts; lamp: Parts }
const lit = (): Lit => ({ p: new Parts(), pane: new Parts(), lamp: new Parts() });
const placeAll = (to: Lit, from: Lit, m: THREE.Matrix4) => { to.p.place(from.p, m); to.pane.place(from.pane, m); to.lamp.place(from.lamp, m); };

/** One coach: nose end at z = 0, running back along -z. Heights are above the rail. */
function coach(panels: string[], nose: boolean, pantograph: boolean) {
  const o = lit(), { p, pane, lamp } = o, from = nose ? 2.6 : 0, mid = -(from + COACH) / 2, long = COACH - from;
  p.add(box(2 * W, 2.55, long, 0, 2.1, mid), SILVER).add(box(2 * W - 0.5, 0.4, long, 0, 3.55, mid), SILVER).add(box(2.3, 0.6, long - 0.6, 0, 0.55, mid), "#3a4046");
  if (nose) {
    p.add(cab([[0.2, 0.35], [2.6, 0.35], [2.6, 1.75], [0, 1.75], [-0.1, 1]]), "#a9b0b6").add(cab([[0, 1.75], [2.6, 1.75], [2.6, 3.75], [1.9, 3.75], [1.25, 3.45]]), PINK);
    const glass = new THREE.BufferGeometry(), at = (t: number, w: number) => [w, 1.75 + 1.7 * t + 0.04, -1.25 * t + 0.07], [a, b, c, d] = [at(0.08, -0.92), at(0.08, 0.92), at(0.86, 0.96), at(0.86, -0.96)];
    glass.setAttribute("position", new THREE.Float32BufferAttribute([a, b, c, a, c, d].flat(), 3)); glass.computeVertexNormals(); p.add(glass, DARK);
    for (const x of [-0.72, 0.72]) lamp.add(box(0.34, 0.2, 0.1, x, 1.35, 0.08), "#fff4cf");
    p.add(box(0.5, 0.3, 0.7, 0, 0.6, 0.1), "#2b2f33");
  }
  for (const s of [-1, 1]) {
    const on = (w: number, h: number, y: number, z: number, c: string, out = 0.05) => (c === DARK ? pane : p).add(box(out * 2, h, w, s * W, y, -z), c);
    [3.7, 8.6, 13.5, 18.4].forEach((z) => { on(1.5, 2.2, 2.05, z, "#a3aab0"); for (const e of [-0.36, 0.36]) on(0.5, 1.05, 2.42, z + e, DARK, 0.09); });
    for (let i = 0; i < 3; i++) { const z = 6.15 + i * 4.9; on(1.5, 1.1, 2.42, z, DARK); on(0.85, 1.35, 2.3, z - 1.2, panels[i * 2 + 1]); on(0.85, 1.35, 2.3, z + 1.2, panels[i * 2 + 2]); }
    if (nose) { on(0.5, 0.85, 2.45, 2.25, DARK); on(0.35, 1.35, 2.3, 2.75, panels[0]); } else { on(1.1, 1.1, 2.42, 1.2, DARK); on(0.9, 1.35, 2.3, 2.3, panels[0]); }
    on(0.95, 1.35, 2.3, 19.75, panels[7]); on(0.9, 1.1, 2.42, 20.75, DARK);
    on(long - 0.1, 0.17, 1.5, -mid, RED, 0.12);
  }
  for (const z of [7, 15.5]) p.add(box(1.9, 0.35, 4.6, 0, 3.9, -z), "#a7adb3").add(box(1.3, 0.1, 3.8, 0, 4.1, -z), STEEL);
  if (pantograph) { p.add(box(1.5, 0.15, 1.6, 0, 3.85, -2.4), "#b5392f"); for (const x of [-0.45, 0.45]) p.add(new THREE.BoxGeometry(0.1, 0.1, 1.9).rotateX(0.5).translate(x, 4.35, -2.5), "#b5392f"); p.add(box(1.7, 0.1, 0.25, 0, 4.85, -1.7), "#4b5157"); }
  return o;
}

/** Local axes at a point of the line: +z looks towards `to`. */
export const facing = (at: number[], to: number[], h: number) => new THREE.Matrix4().makeRotationY(Math.atan2(to[0] - at[0], -(to[1] - at[1]))).setPosition(at[0], h, -at[1]);

/** The part of each track near the station, north to south. */
function tracks(rail: Ring[], station: Ring) {
  const ys = station.map((p) => p[1]), top = Math.max(...ys) + 70, low = Math.min(...ys) - 190, x = station.reduce((s, p) => s + p[0], 0) / station.length;
  const cut = (a: number[], b: number[], y: number): [number, number] => [a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]), y];
  return rail.flatMap((r) => {
    const q = r[0][1] > r[r.length - 1][1] ? r : [...r].reverse(), i = q.findIndex((p, k) => k + 1 < q.length && p[1] >= top && q[k + 1][1] < top && Math.abs(p[0] - x) < 60), j = i < 0 ? -1 : q.findIndex((p, k) => k > i && p[1] < low);
    return j < 0 ? [] : [[cut(q[i], q[i + 1], top), ...q.slice(i + 1, j), cut(q[j - 1], q[j], low)] as Ring];
  }).sort((a, b) => a[0][0] - b[0][0]);
}

export function metroStation(rail: Ring[], station: Ring) {
  const all = lit(), { p } = all, lines = tracks(rail, station), ends = [...station].sort((a, b) => a[1] - b[1]), half = (a: number[], b: number[]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], south = half(ends[0], ends[1]), north = half(ends[2], ends[3]);
  for (const r of lines) for (let i = 0; i + 1 < r.length; i++) { const L = Math.hypot(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]), q = new Parts(); for (const x of [-0.72, 0.72]) q.add(box(0.16, 0.2, L, x, 0.1, L / 2), "#6b625a"); p.place(q, facing(r[i], r[i + 1], DECK)); }

  // Building: concourse under the tracks, a platform either side, and a curved roof open at both ends. Here z = 0 is the south end and the station runs back along -z.
  const hall = lit(), { p: b, pane, lamp } = hall, L = Math.hypot(north[0] - south[0], north[1] - south[1]), w = 13.5, side = 5.4, spring = 15, rise = 8, N = 18;
  const arc = (k: number, r: number): [number, number] => { const a = (Math.PI * k) / N; return [-Math.cos(a) * (w + 0.6 + r), spring + Math.sin(a) * (rise + r)]; };
  b.add(box(2 * w, 4.2, L, 0, 7, -L / 2), CREAM).add(box(2 * w + 0.3, 0.5, L + 0.3, 0, 5, -L / 2), "#b9ab83");
  for (const s of [-1, 1]) {
    lamp.add(box(w - side - 0.2, 3.1, L, (s * (w - 0.2 + side)) / 2, 10.65, -L / 2), "#cfcabd").add(box(0.35, 0.06, L, s * (side + 0.5), 12.23, -L / 2), "#f0c93a"); // platform and its yellow line
    b.add(box(0.4, 6, L, s * w, 12.1, -L / 2), CREAM); lamp.add(box(0.1, 5.8, L - 0.4, s * (w - 0.26), 12.1, -L / 2), CREAM);
    for (let z = 12; z < L; z += 24) b.add(box(1.8, 5.2, 1.8, s * 9.5, 2.2, -z), "#c9bd97");
    for (let z = 5; z < L; z += 9) pane.add(box(0.1, 1.5, 5, s * (w + 0.02), 7.2, -z), DARK);
  }
  const outer = Array.from({ length: N + 1 }, (_, k) => arc(k, 0)), inner = Array.from({ length: N + 1 }, (_, k) => arc(N - k, -0.35));
  b.add(new THREE.ExtrudeGeometry(new THREE.Shape([...outer, ...inner].map(([x, y]) => new THREE.Vector2(x, y))), { depth: L + 5, bevelEnabled: false }).translate(0, 0, -L - 2.5), TEAL);
  const liner = [...Array.from({ length: N + 1 }, (_, k) => arc(k, -0.37)), ...Array.from({ length: N + 1 }, (_, k) => arc(N - k, -0.45))]; // underside of the roof, lit in the evening
  lamp.add(new THREE.ExtrudeGeometry(new THREE.Shape(liner.map(([x, y]) => new THREE.Vector2(x, y))), { depth: L + 4.6, bevelEnabled: false }).translate(0, 0, -L - 2.3), TEAL);
  for (const x of [-9, 9]) lamp.add(box(0.5, 0.15, L - 2, x, 18.6, -L / 2), "#fff6e0"); // lamps over the platforms
  const bar = (a: [number, number], c: [number, number], z: number, t: number) => { const d = Math.hypot(c[0] - a[0], c[1] - a[1]); b.add(new THREE.BoxGeometry(d + t, t, t).rotateZ(Math.atan2(c[1] - a[1], c[0] - a[0])).translate((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, z), TRUSS); };
  for (const z of [2.7, -L - 2.7]) for (let k = 0; k < N; k++) { bar(arc(k, 0.05), arc(k + 1, 0.05), z, 0.35); bar(arc(k, -1.5), arc(k + 1, -1.5), z, 0.28); bar(arc(k, k % 2 ? 0 : -1.5), arc(k + 1, k % 2 ? -1.5 : 0), z, 0.16); }
  placeAll(all, hall, facing(south, [2 * south[0] - north[0], 2 * south[1] - north[1]], 0));
  return all;
}

/** Six trains on the line. Each kind of coach is drawn once and repeated, so they cost little. `place` moves them to where they are after t seconds. */
export function metroTrains(run: Run, M: Materials) {
  const g = new THREE.Group(), turned = new THREE.Matrix4().makeRotationY(Math.PI);
  const cars = PANELS.map((c, i) => {
    const o = coach(i === 2 ? [...c].reverse() : c, i !== 1, i === 1); if (i === 1) for (const z of [GAP / 2, -COACH - GAP / 2]) o.p.add(box(2.1, 2.5, GAP + 0.1, 0, 2.1, z), "#2e3338"); // gangways either side of the middle coach
    return ([[o.p, M.roof], [o.pane, M.pane], [o.lamp, M.lamplit]] as const).filter(([q]) => !q.empty).map(([q, mat]) => { const m = new THREE.InstancedMesh(q.build(), mat, TRAINS); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.receiveShadow = true; m.raycast = () => {}; g.add(m); return m; });
  });
  const place = (t: number) => {
    trainsAt(run, t).forEach(({ track, at }, n) => cars.forEach((meshes, i) => {
      const nose = at + TRAIN / 2 - i * (COACH + GAP), front = pointAt(track, nose), back = pointAt(track, nose - COACH);
      const m = i === 2 ? facing(back, front, RAIL).multiply(turned) : facing(front, [2 * front[0] - back[0], 2 * front[1] - back[1]], RAIL);
      meshes.forEach((q) => q.setMatrixAt(n, m));
    }));
    cars.flat().forEach((q) => { q.instanceMatrix.needsUpdate = true; });
  };
  place(0); return { group: g, place };
}
