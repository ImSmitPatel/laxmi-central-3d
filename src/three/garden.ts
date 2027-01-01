import * as THREE from "three";
import { cyl, extrude, Parts } from "./kit";
import type { P } from "./schoolGrounds";

/** Children's Park, Sector 19, laid out by tools/osm/garden.py (flat [x, y…] site metres). */
export interface Garden { plaza: number[]; play: number[]; lawns: number[][]; walk: number[]; paths: number[][]; pond: [number, number, number]; stage: P; shelters: [number, number, number, number, number][]; gazebo: [number, number, number]; tower: P; swings: P; climber: P }
const STONE = "#d2bd97", G = -0.3, RED = "#c8323a", CREAM = "#dcc79c";
const arc = (x: number, y: number, r: number, from = 0, to = 360, n = 32): P[] => Array.from({ length: n + 1 }, (_, i) => { const t = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [x + Math.cos(t) * r, y + Math.sin(t) * r]; });
/** A curved strip between two radii. */
const band = (x: number, y: number, r0: number, r1: number, from: number, to: number, n = 16): P[] => [...arc(x, y, r1, from, to, n), ...arc(x, y, r0, to, from, n)];

export function paintGarden(s: Garden, fill: (r: number[], c: string) => void, line: (r: number[], w: number, c: string) => void) {
  const [px, py, pr] = s.pond;
  s.lawns.forEach((q) => fill(q, "#9cc06d")); fill(s.play, "#b07a5c");
  for (const q of [s.walk, ...s.paths]) { line(q, 2.3, "#b9a47f"); line(q, 1.9, STONE); }
  fill(s.plaza, STONE); fill(arc(px, py, pr).slice(0, -1).flat(), "#3f8791");
}

/** Fountain, amphitheatre, shelters and play equipment. */
export function gardenFittings(s: Garden) {
  const p = new Parts(), stone = "#8d877b", post = "#e6dcc2";
  const slab = (r: P[], y0: number, y1: number, c: string, hole?: P[]) => p.add(extrude(hole ? [r, hole] : [r], G + y0, G + y1), c);
  const pole = (x: number, y: number, h: number, c = post, r = 0.08, y0 = 0) => p.add(cyl(r, h, x, G + y0 + h / 2, -y, 6), c);
  const beam = (a: P, b: P, h: number, c: string, r = 0.05) => p.add(new THREE.CylinderGeometry(r, r, Math.hypot(b[0] - a[0], b[1] - a[1]), 5).rotateZ(Math.PI / 2).rotateY(Math.atan2(b[1] - a[1], b[0] - a[0])).translate((a[0] + b[0]) / 2, G + h, -(a[1] + b[1]) / 2), c);
  const rail = (path: P[], y0: number) => path.forEach((a, i) => { pole(a[0], a[1], 1, "#f0efe9", 0.05, y0); if (i) [0.55, 1].forEach((h) => beam(path[i - 1], a, y0 + h, "#f0efe9", 0.04)); });

  { // round pond: stone rim, pedestal and water jet
    const [x, y, r] = s.pond; slab(arc(x, y, r + 0.45).slice(0, -1), 0, 0.5, "#a08f72", arc(x, y, r).slice(0, -1).reverse());
    p.add(cyl(0.9, 0.7, x, G + 0.35, -y, 12), stone).add(cyl(0.3, 0.9, x, G + 1.1, -y, 8), stone).add(cyl(0.3, 0.2, x, G + 1.6, -y, 12, 1), "#cfc8b8").add(cyl(0.35, 2.2, x, G + 2.8, -y, 8, 0.06), "#e6f3f5");
    for (let i = 0; i < 8; i++) { const t = (i * Math.PI) / 4; p.add(new THREE.TorusGeometry(1.1, 0.05, 4, 8, Math.PI).rotateY(t).translate(x + Math.cos(t) * 2, G + 0.5, -y + -Math.sin(t) * 2), "#e6f3f5"); }
  }
  { // amphitheatre: round stage with a curved back wall, facing stepped seats
    const [x, y] = s.stage; slab(arc(x, y, 2.5, 0, 360, 24).slice(0, -1), 0, 0.5, "#c08a5a"); slab(band(x, y, 2.5, 2.9, 150, 320), 0, 1.5, stone);
    for (let i = 0; i < 4; i++) slab(band(x, y, 5.8 + i * 1.1, 6.9 + i * 1.1, 22, 128), 0, 0.4 * (i + 1), i % 2 ? "#a39c8e" : "#b3ac9d");
    rail(arc(x, y, 10.05, 23, 127, 9), 1.6);
  }
  for (const [x, y, w, h, turn] of s.shelters) { // open shelters with a pale roof and benches
    const c = Math.cos(turn), q = Math.sin(turn), at = (u: number, v: number): P => [x + u * c - v * q, y + u * q + v * c], rect = (a: number, b: number) => [at(-a, -b), at(a, -b), at(a, b), at(-a, b)];
    slab(rect(w / 2, h / 2), 0, 0.3, "#9a8b70"); slab(rect(w / 2 + 0.3, h / 2 + 0.3), 2.7, 2.9, "#c9cdd0"); rect(w / 2 - 0.25, h / 2 - 0.25).forEach(([a, b]) => pole(a, b, 2.5, post, 0.09, 0.2));
    slab([at(-w / 2 + 0.6, -0.25), at(w / 2 - 0.6, -0.25), at(w / 2 - 0.6, 0.25), at(-w / 2 + 0.6, 0.25)], 0.3, 0.75, "#b99a63");
  }
  { // six-sided gazebo
    const [x, y, r] = s.gazebo; slab(arc(x, y, r, 0, 360, 6).slice(0, -1), 0, 0.3, "#9a8b70"); arc(x, y, r - 0.35, 0, 360, 6).slice(0, -1).forEach(([a, b]) => pole(a, b, 2.5, post, 0.09, 0.2));
    p.add(new THREE.ConeGeometry(r + 0.4, 1.2, 6).rotateY(Math.PI / 2).translate(x, G + 3.3, -y), "#b9bdbd");
  }
  { // play tower with a red pitched roof, a spiral tube slide and a double slide
    const [x, y] = s.tower, deck = 2.2;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pole(x + u, y + v, 4, "#2b2d33", 0.1);
    slab([[x - 1.1, y - 1.1], [x + 1.1, y - 1.1], [x + 1.1, y + 1.1], [x - 1.1, y + 1.1]], deck, deck + 0.15, "#2b2d33");
    p.add(new THREE.ConeGeometry(2, 1.3, 4).rotateY(Math.PI / 4).translate(x, G + 4.6, -y), RED);
    const tube = new THREE.CatmullRomCurve3([new THREE.Vector3(x + 0.8, G + deck + 0.75, -(y + 0.9)), ...Array.from({ length: 21 }, (_, i) => { const k = i / 20, t = Math.PI * (0.5 - 2.6 * k); return new THREE.Vector3(x + 2.6 + Math.cos(t) * 1.15, G + deck + 0.65 - k * 2.4, -(y + Math.sin(t) * 1.15)); })]);
    class Part extends THREE.Curve<THREE.Vector3> { constructor(private a: number) { super(); } getPoint(t: number, v = new THREE.Vector3()) { return tube.getPointAt(Math.min(1, this.a + t / 4), v); } }
    [0, 1, 2, 3].forEach((i) => p.add(new THREE.TubeGeometry(new Part(i / 4), 8, 0.42, 8), i % 2 ? CREAM : RED));
    for (const v of [-0.5, 0.5]) p.add(new THREE.BoxGeometry(4, 0.1, 0.75).rotateZ(Math.atan2(deck, 3.4)).translate(x - 2.8, G + deck / 2 + 0.05, -(y + v)), v < 0 ? RED : CREAM);
    p.add(new THREE.BoxGeometry(0.9, 0.12, 2.8).rotateX(-0.9).translate(x, G + deck / 2, -(y - 2)), "#2f7a4a"); // steps
  }
  { // swings
    const [x, y] = s.swings; for (const v of [-3, 0, 3]) for (const u of [-1, 1]) p.add(new THREE.CylinderGeometry(0.06, 0.06, 2.8, 5).rotateZ(u * 0.36).translate(x + u * 0.48, G + 1.3, -(y + v)), "#2f79b5");
    beam([x, y - 3], [x, y + 3], 2.6, "#e0b93a", 0.07); for (const v of [-2.1, -0.9, 0.9, 2.1]) { for (const w of [-0.22, 0.22]) pole(x, y + v + w, 2, "#8a8d90", 0.02, 0.6); slab([[x - 0.15, y + v - 0.28], [x + 0.15, y + v - 0.28], [x + 0.15, y + v + 0.28], [x - 0.15, y + v + 0.28]], 0.55, 0.62, RED); }
  }
  { // climbing frame
    const [x, y] = s.climber; for (const u of [-1.6, 0, 1.6]) for (const v of [-1.1, 1.1]) pole(x + u, y + v, 2.4, "#2b9aa8", 0.07);
    for (const v of [-1.1, 1.1]) for (const h of [0.6, 1.2, 1.8, 2.4]) beam([x - 1.6, y + v], [x + 1.6, y + v], h, "#7f63ad", 0.05); for (const u of [-1.6, -0.8, 0, 0.8, 1.6]) beam([x + u, y - 1.1], [x + u, y + 1.1], 2.4, "#e0b93a", 0.05);
  }
  return p.build();
}
