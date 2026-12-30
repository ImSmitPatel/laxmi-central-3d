import * as THREE from "three";
import { box, cyl, hash, Parts } from "./kit";
import { tree } from "./interiors";

const RAD = Math.PI / 180;
/** Seating spans these angles; the stage faces -v (270 degrees). Radii and angles are measured from the satellite image. */
const A0 = 209, A1 = 331, WING = 15, TOP = 74, FOOT = 97;
const TIERS = [{ from: 27.7, rows: 6, sections: 4 }, { from: 44, rows: 5, sections: 4 }, { from: 58, rows: 6, sections: 7 }];
const DEPTH = 2.15, RISE = 0.5, H = TIERS.reduce((s, t) => s + t.rows, 0) * RISE + 0.3;

/** Ring segment between two radii and two angles (degrees), from height h0 to h1. */
function sector(r0: number, r1: number, a0: number, a1: number, h0: number, h1: number, u = 0, v = 0) {
  const n = Math.max(2, Math.ceil((a1 - a0) / 4)), pts: THREE.Vector2[] = [];
  for (let i = 0; i <= n; i++) { const a = (a0 + ((a1 - a0) * i) / n) * RAD; pts.push(new THREE.Vector2(Math.cos(a) * r1, Math.sin(a) * r1)); }
  if (r0 > 0) for (let i = n; i >= 0; i--) { const a = (a0 + ((a1 - a0) * i) / n) * RAD; pts.push(new THREE.Vector2(Math.cos(a) * r0, Math.sin(a) * r0)); }
  if (a1 - a0 >= 360) { // full ring
    const s = new THREE.Shape().absarc(0, 0, r1, 0, Math.PI * 2, false); if (r0 > 0) s.holes.push(new THREE.Path().absarc(0, 0, r0, 0, Math.PI * 2, true));
    return new THREE.ExtrudeGeometry(s, { depth: h1 - h0, bevelEnabled: false, curveSegments: 40 }).rotateX(-Math.PI / 2).translate(u, h0, -v);
  }
  if (r0 <= 0) pts.push(new THREE.Vector2(0, 0));
  return new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: h1 - h0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(u, h0, -v);
}
/** Long shape with rounded ends, centred on u, v. */
function stadium(w: number, d: number, h0: number, h1: number, u: number, v: number) {
  const r = d / 2, q = w / 2 - r, s = new THREE.Shape().absarc(q, 0, r, -Math.PI / 2, Math.PI / 2, false).absarc(-q, 0, r, Math.PI / 2, Math.PI * 1.5, false);
  return new THREE.ExtrudeGeometry(s, { depth: h1 - h0, bevelEnabled: false, curveSegments: 8 }).rotateX(-Math.PI / 2).translate(u, h0, -v);
}
const seatHeight = (r: number) => { let h = 0; for (const t of TIERS) h += Math.min(t.rows, Math.max(0, (r - t.from) / DEPTH)) * RISE; return h; };

/** The earth bank the seating rests on: it falls away behind the top walk and at both ends. */
function bank() {
  const radii = [26, 34, 41, 44, 50, 55, 58, 65, 71, TOP, 80, 87, 93, FOOT], angles: number[] = [];
  for (let a = A0 - WING; a <= A1 + WING; a += 2.5) angles.push(a);
  const at = (r: number, a: number) => {
    const w = Math.max(0, Math.min(1, a < A0 ? (a - A0 + WING) / WING : a > A1 ? (A1 + WING - a) / WING : 1)), k = Math.min(1, Math.max(0, (FOOT - r) / (FOOT - TOP)));
    const h = r <= TOP ? seatHeight(r) - (w === 1 ? 0.9 : 0) : (H - 0.1) * k;
    return [Math.cos(a * RAD) * r, Math.max(-0.05, h * w), -Math.sin(a * RAD) * r];
  };
  const p: number[] = [];
  for (let i = 0; i + 1 < radii.length; i++) for (let j = 0; j + 1 < angles.length; j++) {
    const a = at(radii[i], angles[j]), b = at(radii[i + 1], angles[j]), c = at(radii[i + 1], angles[j + 1]), d = at(radii[i], angles[j + 1]);
    p.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
  return g;
}
/** Arched stage roof on an oval plan, higher towards the audience. */
function stageRoof(u: number, v: number, ru: number, rv: number, h: number) {
  const N = 32, R = 5, p: number[] = [], at = (i: number, j: number, drop: number) => {
    const t = i / R, a = (j / N) * Math.PI * 2, x = Math.cos(a) * ru * t, y = Math.sin(a) * rv * t;
    return [u + x, h - (x / ru) ** 2 * 3.2 - y * 0.09 - drop, -(v + y)];
  };
  for (const drop of [0, 0.45]) for (let i = 0; i < R; i++) for (let j = 0; j < N; j++) {
    const a = at(i, j, drop), b = at(i + 1, j, drop), c = at(i + 1, j + 1, drop), d = at(i, j + 1, drop);
    p.push(...(drop ? [a, c, b, a, d, c] : [a, b, c, a, c, d]).flat());
  }
  for (let j = 0; j < N; j++) { const a = at(R, j, 0.45), b = at(R, j + 1, 0.45), c = at(R, j + 1, 0), d = at(R, j, 0); p.push(...a, ...b, ...c, ...a, ...c, ...d); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
  return g;
}

/** Central Park open-air amphitheatre. Layout from the satellite image; heights and colours judged from the client's photo and video. */
export function amphitheatre() {
  const p = new Parts(), stone = "#cbbfae", tread = "#b3a795", grass = "#6f9a4c", clay = "#b98a6c", white = "#f1ede4", tile = "#b5563f", blue = "#33619f";
  p.add(bank(), "#76a052");

  // Seating: every row is a paved step, with a stone bench and a grass strip between the stair aisles
  let level = 0;
  TIERS.forEach((t, k) => {
    for (let i = 0; i < t.rows; i++) {
      const r = t.from + i * DEPTH, h = (level += RISE), gap = 1.5 / r / RAD / 2, span = (A1 - A0) / t.sections;
      p.add(sector(r, r + DEPTH, A0, A1, h - 1.1, h), tread);
      for (let s = 0; s < t.sections; s++) {
        const a = A0 + s * span + (s ? gap : gap * 1.6), b = A0 + (s + 1) * span - (s < t.sections - 1 ? gap : gap * 1.6);
        p.add(sector(r + 0.05, r + 0.95, a, b, h, h + 0.34), i % 2 ? stone : "#d3c8b8").add(sector(r + 0.95, r + DEPTH, a, b, h, h + 0.1), grass);
      }
    }
    const out = t.from + t.rows * DEPTH, next = TIERS[k + 1]?.from ?? TOP; // cross aisle, or the walk along the top
    p.add(sector(out, next, A0, A1, level - 1, level + 0.02), "#c4b8a6");
  });
  // White railing along the top and down both ends
  const post = (r: number, a: number, h: number) => p.add(box(0.28, 1.2, 0.28, Math.cos(a * RAD) * r, h + 0.6, -Math.sin(a * RAD) * r), white);
  for (let a = A0; a <= A1 + 0.01; a += 2) post(TOP - 0.3, a, level);
  for (const h of [0.55, 1]) p.add(sector(TOP - 0.38, TOP - 0.22, A0, A1, level + h, level + h + 0.12), white);
  for (const a of [A0, A1]) for (let r = 29; r < TOP; r += 2.6) post(r, a, seatHeight(r));
  // Planted beds at both ends
  for (const [a, s] of [[A0, -1], [A1, 1]]) for (let i = 0; i < 46; i++) {
    const r = 30 + hash(i, a) * 42, d = 2 + hash(a, i + 7) * 11, h = seatHeight(r) * (1 - d / WING), q = (a + s * d) * RAD, b = 0.8 + hash(i, 3) * 0.8;
    p.add(new THREE.IcosahedronGeometry(b, 0).scale(1, 0.75, 1).translate(Math.cos(q) * r, h + b * 0.35, -Math.sin(q) * r), ["#4c7a3b", "#5a8a45", "#3f6b35"][i % 3]);
  }

  // Round forecourt: clay walk, lawn behind the stage, stone apron in front
  p.add(sector(22, 26.6, 0, 360, -0.1, 0.12), clay).add(sector(0, 22, 0, 180, -0.1, 0.1), "#7da356").add(sector(0, 22, 180, 360, -0.1, 0.2), "#bfa98f").add(sector(21.7, 22.2, 0, 360, 0, 0.5), "#8f7a66");
  // Stage, curved back wall with coloured panels, green roof, two white wings
  const sv = 3.8;
  p.add(sector(0, 10.6, 0, 360, 0, 1.25, 0, sv), "#a58d74").add(sector(10.3, 10.75, 180, 360, 0.95, 1.4, 0, sv), white);
  p.add(sector(9.4, 10.2, 12, 168, 1.2, 6.6, 0, sv), white);
  ["#d9a0b4", "#e0be5c", "#8d6a94", "#e0be5c", "#d9a0b4"].forEach((c, i) => p.add(sector(9.2, 9.42, 22 + i * 28, 46 + i * 28, 1.3, 5.6, 0, sv), c));
  p.add(stageRoof(0, sv - 0.6, 12, 9.6, 9.4), "#66775a");
  for (const u of [-16, 16]) {
    p.add(box(7.2, 4.6, 6, u, 2.3, -2.4), white).add(box(8, 0.4, 6.8, u, 4.7, -2.4), tile).add(box(3.6, 2.4, 4, u * 1.06, 6, -3), white).add(box(4.2, 0.35, 4.6, u * 1.06, 7.3, -3), tile);
    p.add(box(1.2, 2.2, 0.1, u, 1.2, 0.65), "#6b5a48").add(cyl(0.35, 7.2, Math.sign(u) * 10.6, 3.6, -sv + 3.4, 10), white);
  }
  // Blue-rimmed pools in front of the stage
  for (const [u, v, w, d] of [[0, -12.2, 20, 6.2], [-15, -4.8, 7.4, 3.6], [15, -4.8, 7.4, 3.6]]) p.add(stadium(w, d, 0.1, 0.85, u, v), blue).add(stadium(w - 1, d - 1, 0.85, 0.9, u, v), "#86b4c4");
  // Round play walls either side of the lawn
  for (const [u, v, r] of [[-78, 2.5, 5.8], [-80, -5, 3.2], [-82, -12.5, 5.4], [74.5, 6.4, 5.4], [76.5, -0.6, 3], [78, -7.4, 5.3]]) p.add(sector(r - 0.5, r, 0, 360, 0, 2.6, u, v), "#e2cd8c").add(sector(0, r - 0.5, 0, 360, 0, 0.35, u, v), "#d8cdb8");
  for (const [u, v, r] of [[30, -8, 2.6], [36, -13, 2.8], [-34, -1, 2.2], [-72, -18, 3]]) tree(p, u, v, r, 0, 2);
  return p.build();
}
