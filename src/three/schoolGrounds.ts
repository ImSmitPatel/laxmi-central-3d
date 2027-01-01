import * as THREE from "three";
import { Parts } from "./kit";

/** Grounds of the two nearby schools, traced from the client's satellite photo by tools/osm (flat [x, y…] site metres). */
export interface SchoolGrounds { turf: number[]; lines: number[][]; sand: number[]; apron: number[]; courts: number[][]; quad: number[]; yard: [number, number, number] }

export type P = [number, number];
const corners = (r: number[]): P[] => [[r[0], r[1]], [r[2], r[3]], [r[4], r[5]], [r[6], r[7]]];
/** Point inside a four-cornered court: u runs along its long side, v across it, both 0 to 1. */
export function court(r: number[]) {
  let c = corners(r); const len = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  if (len(c[0], c[1]) < len(c[1], c[2])) c = [c[1], c[2], c[3], c[0]];
  const [a, b, e, f] = c, L = len(a, b), W = len(b, e);
  return { L, W, at: (u: number, v: number): P => [0, 1].map((k) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (f[k] * (1 - u) + e[k] * u) * v) as P };
}

export function paintGrounds(s: SchoolGrounds, fill: (r: number[], c: string) => void, line: (r: number[], w: number, c: string) => void) {
  const white = "#eef0e8", [cx, cy, R] = s.yard;
  fill(Array.from({ length: 40 }, (_, i) => [cx + Math.cos((i / 20) * Math.PI) * R, cy + Math.sin((i / 20) * Math.PI) * R]).flat(), "#5f8a4a"); // courtyard lawn
  fill(s.turf, "#6fa05a"); s.lines.forEach((l) => line(l, 0.5, white));
  fill(s.sand, "#b89a78"); fill(s.apron, "#7f978c");
  const draw = (r: number[], marks: [number, number, number, number][]) => { const { at } = court(r); for (const [a, b, c, d] of marks) line([...at(a, b), ...at(c, d)], 0.28, white); };
  const box: [number, number, number, number][] = [[0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 0, 0]];
  s.courts.forEach((r, i) => {
    fill(r, i < 2 ? "#3f7f78" : "#4d8a7a");
    // tennis: singles sidelines, service lines and the centre line; the small court has a halfway line only
    draw(r, i < 2 ? [...box, [0, 0.125, 1, 0.125], [0, 0.875, 1, 0.875], [0.231, 0.125, 0.231, 0.875], [0.769, 0.125, 0.769, 0.875], [0.231, 0.5, 0.769, 0.5]] : [...box, [0.5, 0, 0.5, 1]]);
  });
}

/** Nets, court fence posts and goals. */
export function schoolFittings(s: SchoolGrounds) {
  const p = new Parts(), post = "#d9dcd8";
  const bar = (a: P, b: P, h: number, w: number, t: number, c: string) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); p.add(new THREE.BoxGeometry(L, h, w).rotateY(Math.atan2(b[1] - a[1], b[0] - a[0])).translate((a[0] + b[0]) / 2, t + h / 2 - 0.3, -(a[1] + b[1]) / 2), c); };
  const pole = ([x, y]: P, h: number) => p.add(new THREE.CylinderGeometry(0.09, 0.09, h, 6).translate(x, h / 2 - 0.3, -y), post);
  s.courts.slice(0, 2).forEach((r) => { const { at } = court(r), a = at(0.5, -0.05), b = at(0.5, 1.05); bar(a, b, 0.85, 0.08, 0.15, "#f1f2ee"); pole(a, 1.2); pole(b, 1.2); });
  // a light fence round the tennis courts
  const f = s.apron; for (let i = 0; i < f.length; i += 2) {
    const a: P = [f[i], f[i + 1]], b: P = [f[(i + 2) % f.length], f[(i + 3) % f.length]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4));
    bar(a, b, 0.09, 0.09, 3, post); bar(a, b, 0.09, 0.09, 1.5, post);
    for (let k = 0; k < n; k++) pole([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n], 3.1);
  }
  const goal = (l: number[]) => { const m: P = [(l[0] + l[2]) / 2, (l[1] + l[3]) / 2], L = Math.hypot(l[2] - l[0], l[3] - l[1]), u: P = [(l[2] - l[0]) / L, (l[3] - l[1]) / L], a: P = [m[0] - u[0] * 2.5, m[1] - u[1] * 2.5], b: P = [m[0] + u[0] * 2.5, m[1] + u[1] * 2.5]; pole(a, 2.3); pole(b, 2.3); bar(a, b, 0.14, 0.14, 2.2, post); };
  goal(s.lines[0]); goal(s.lines[2]);
  return p.build();
}
