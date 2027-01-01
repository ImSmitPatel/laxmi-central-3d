import * as THREE from "three";
import { box, Parts } from "./kit";
import { bar, solid } from "./station";
import { ALL, level, type Flyover } from "./flyoverLine";

export function flyovers(M: { roof: THREE.Material }) { const g = new THREE.Group(); ALL.forEach((f) => g.add(build(f, M))); return g; }

function build(f: Flyover, M: { roof: THREE.Material }) {
  const { legs, long: LONG, half: HALF, top: TOP, mid: MID, open: [A0, A1] } = f, THICK = 1.5, deck = (s: number) => level(f, s);
  const wall = (h: number) => (s: number) => deck(s) + 0.05 + (h - 0.05) * Math.min(1, deck(s) / 1.4); // walls grow out of the road as the ramp climbs
  const g = new THREE.Group(), p = new Parts();
  /** Point [x, height, y] at distance s along the road and o to its left. */
  const at = (s: number, o: number, h: number) => { let d = s, i = 0; while (i < legs.length - 1 && d > legs[i].l) d -= legs[i++].l; const { a, b, l } = legs[i], t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return [a[0] + t[0] * d - t[1] * o, h, a[1] + t[1] * d + t[0] * o]; };
  const xyz = (q: number[]) => [q[0], q[1], -q[2]];
  /** Solid length of road section between two side offsets; `lo` and `hi` give its heights along the way. */
  const run = (s0: number, s1: number, o0: number, o1: number, lo: (s: number) => number, hi: (s: number) => number, c: string) => { const r = (f: (s: number) => number) => [[s0, o0], [s1, o0], [s1, o1], [s0, o1]].map(([s, o]) => xyz(at(s, o, f(s)))); solid(p, r(lo), r(hi), c); };
  const n = Math.round((LONG - 28) / 6), cut = (i: number) => 14 + ((LONG - 28) * i) / n;
  for (let i = 0; i < n; i++) {
    const a = cut(i), b = cut(i + 1), m = (a + b) / 2, high = m > A0 && m < A1, under = (s: number) => deck(s) - THICK;
    run(a, b, -HALF, HALF, high ? (s) => deck(s) - 0.5 : () => 0, deck, high ? "#b3afa5" : "#a8a398");
    if (high) run(a, b, 4.7 - HALF, HALF - 4.7, under, (s) => deck(s) - 0.5, "#98948a");
    for (const k of [-1, 1]) run(a, b, Math.min(k * 0.9, k * (HALF - 0.6)), Math.max(k * 0.9, k * (HALF - 0.6)), deck, (s) => deck(s) + 0.05, "#4c4e51");
    run(a, b, -0.7, 0.7, deck, wall(0.75), "#c4bfb3");
    for (const k of [-1, 1]) run(a, b, Math.min(k * HALF, k * (HALF - 0.4)), Math.max(k * HALF, k * (HALF - 0.4)), deck, wall(1.05), "#c4bfb3"); // plain, like the highway's edge
  }
  // piers, left clear over the junction where the towers carry the deck
  for (const k of [-1, 1]) for (let d = f.towers ? f.pier : f.pier / 2; MID + d < A1 - 8; d += f.pier) {
    const s = MID + k * d, h = deck(s) - THICK; bar(p, at(s, -9, h - 0.6), at(s, 9, h - 0.6), 1.8, "#a5a197", 1.2); for (const o of [-5.5, 5.5]) { const [x, , y] = at(s, o, 0); p.add(new THREE.CylinderGeometry(0.95, 0.95, h - 1, 14).translate(x, (h - 1) / 2, -y), "#bab6ab"); }
  }
  // cable towers: a pair of steel legs on each side meeting above the road, a beam across, and stays down to the deck edge
  if (f.towers) {
    const HIGH = TOP + 15, side = HALF + 0.9, steel = "#e8e8e4";
    for (const k of [-1, 1]) {
      for (const e of [-1, 1]) { bar(p, at(MID + e * 4.2, k * side, 0), at(MID + e * 0.5, k * side, HIGH), 1, steel); const [x, , y] = at(MID + e * 4.2, k * side, 0); p.add(box(2.4, 1.4, 2.4, x, 0.7, -y), "#b9b5aa"); }
      bar(p, at(MID - 2.6, k * side, TOP - 0.9), at(MID + 2.6, k * side, TOP - 0.9), 0.8, steel);
      for (const e of [-1, 1]) for (let i = 0; i < 6; i++) bar(p, at(MID, k * side, HIGH - 0.6 - i * 0.7), at(MID + e * (38 - i * 5.4), k * (HALF + 0.1), TOP + 0.3), 0.2, steel);
    }
    bar(p, at(MID, -side, HIGH - 0.4), at(MID, side, HIGH - 0.4), 0.8, steel); bar(p, at(MID, -side, TOP - 1.1), at(MID, side, TOP - 1.1), 1.4, "#a5a197", 1);
  }
  const mesh = new THREE.Mesh(p.build(), M.roof); mesh.raycast = () => {}; g.add(mesh);
  g.position.y = -0.3;
  return g;
}
