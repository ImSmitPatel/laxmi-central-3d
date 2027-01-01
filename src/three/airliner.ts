import * as THREE from "three";
import { box, Parts, type G } from "./kit";

/** Fuselage outline from nose to tail: [distance along, radius, height of its centre]. The nose droops a little and the tail sweeps up. */
const HULL: [number, number, number][] = [[-18.6, 0.04, 3.5], [-18.4, 0.42, 3.52], [-17.9, 0.82, 3.58], [-17.1, 1.22, 3.68], [-16, 1.58, 3.8], [-14.6, 1.84, 3.89], [-12.8, 1.97, 3.95], [-11, 2, 3.95], [7.5, 2, 3.95], [10.5, 1.86, 4.08], [13.5, 1.5, 4.38], [16.5, 0.98, 4.78], [19, 0.46, 5.1], [20, 0.16, 5.2]];
function hull(z: number) {
  let i = 1; while (i < HULL.length - 1 && HULL[i][0] < z) i++;
  const [a, b] = [HULL[i - 1], HULL[i]], k = THREE.MathUtils.clamp((z - a[0]) / (b[0] - a[0]), 0, 1); return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}
/** Point on the skin: z along the aircraft, a = angle from its right-hand side upwards, `out` metres proud of it. */
const skin = (z: number, a: number, out = 0) => { const [r, c] = hull(z); return [Math.cos(a) * (r + out), c + Math.sin(a) * (r + out), z] as const; };
function tris(pos: number[]): G { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; }
/** A patch that follows the skin, such as a window. */
function patch(z0: number, z1: number, a0: number, a1: number, out = 0.03, n = 3) {
  const pos: number[] = [];
  for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n, b = a0 + ((a1 - a0) * (i + 1)) / n, p = skin(z0, a, out), q = skin(z1, a, out), r = skin(z1, b, out), s = skin(z0, b, out); pos.push(...p, ...r, ...q, ...p, ...s, ...r); }
  return tris(pos);
}
/** Wing-like surface through sections of [front edge, rear edge, half thickness, position of its plane]. */
function blade(sections: { le: [number, number, number]; te: [number, number, number]; t: number }[], flip: boolean, upright = false) {
  const ring = sections.map(({ le, te, t }) => { const at = (k: number, s: number) => { const q = le.map((v, i) => v + (te[i] - v) * k); q[upright ? 0 : 1] += s * t; return q; }; return [le, at(0.22, 1), at(0.6, 0.75), te, at(0.6, -0.55), at(0.22, -0.7)]; }), pos: number[] = [];
  const face = (a: number[], b: number[], c: number[]) => pos.push(...(flip ? [...a, ...c, ...b] : [...a, ...b, ...c]));
  for (let i = 0; i + 1 < ring.length; i++) for (let k = 0; k < 6; k++) { const a = ring[i][k], b = ring[i][(k + 1) % 6], c = ring[i + 1][(k + 1) % 6], d = ring[i + 1][k]; face(a, c, b); face(a, d, c); }
  const end = ring[ring.length - 1]; for (let k = 1; k < 5; k++) face(end[0], end[k + 1], end[k]);
  return tris(pos);
}

/** Twin-engined airliner, 39 m long, nose towards -z and wheels at height 0. An invented livery: `tail` colours the rear, fin and engines. */
export function airliner(tail: string, fine = false) {
  const p = new Parts(), white = "#f7f6f2", belly = "#c9ced1", gold = "#d9a441", glass = "#1b2630", grey = "#b6bcc0", SEG = fine ? 40 : 20, turn = (Math.PI * 2) / SEG;
  // Rings lean back towards the top along the rear body, so the colours end in clean slanting lines
  const zs = [...HULL.map((h) => h[0]).filter((z) => z < 7), -5, 1, 6.2, 7, 8.5, 10, 11.5, 13, 14.5, 16, 17.5, 19, 20].sort((a, b) => a - b), slant = (z: number, a: number) => Math.min(20, z + THREE.MathUtils.smoothstep(z, -2, 6) * (1 - THREE.MathUtils.smoothstep(z, 9, 19)) * Math.sin(a) * 2.4);
  const pos: number[] = [], index: number[] = []; zs.forEach((z) => { for (let j = 0; j < SEG; j++) pos.push(...skin(slant(z, j * turn), j * turn)); });
  for (let i = 0; i + 1 < zs.length; i++) for (let j = 0; j < SEG; j++) { const a = i * SEG + j, b = i * SEG + ((j + 1) % SEG); index.push(a, b, b + SEG, a, b + SEG, a + SEG); }
  const whole = new THREE.BufferGeometry(); whole.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); whole.setIndex(index); whole.computeVertexNormals();
  const loose = whole.toNonIndexed(), groups = new Map<string, { p: number[]; n: number[] }>(), P = loose.attributes.position.array, N = loose.attributes.normal.array;
  for (let i = 0, q = 0; i + 1 < zs.length; i++) for (let j = 0; j < SEG; j++, q += 18) {
    const z = zs[i], low = Math.sin((j + 0.5) * turn) < -0.5, c = z >= 6.99 ? tail : z >= 6.1 ? gold : low ? belly : white; let g = groups.get(c); if (!g) groups.set(c, (g = { p: [], n: [] }));
    for (let k = q; k < q + 18; k++) { g.p.push(P[k]); g.n.push(N[k]); }
  }
  for (const [c, { p: a, n }] of groups) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(a, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); p.add(g, c); }
  // Cockpit glass, cabin windows, doors and a thin gold line under the windows
  const D = Math.PI / 180; for (const [a, b] of [[28, 54], [57, 88], [92, 123], [126, 152]]) p.add(patch(-16.75, -15.75, a * D, b * D, 0.035), glass);
  const both = (a0: number, a1: number, f: (a: number, b: number) => void) => { f(a0 * D, a1 * D); f((180 - a1) * D, (180 - a0) * D); };
  for (let z = -12.2; z < 5; z += fine ? 0.72 : 1.05) both(11, 23, (a, b) => p.add(patch(z, z + (fine ? 0.36 : 0.5), a, b, 0.03, fine ? 2 : 1), glass));
  for (const z of [-14, 4.9]) both(-14, 38, (a, b) => { p.add(patch(z - 0.06, z + 0.96, a, b, 0.02), "#8d969b").add(patch(z, z + 0.9, a + 0.03, b - 0.03, 0.03), white); });
  both(-3, 0, (a, b) => p.add(patch(-15.5, -11, a, b, 0.025, 1), gold).add(patch(-11, 5.6, a, b, 0.025, 1), gold));
  for (const k of [-1, 1]) {
    const flip = k > 0, at = (x: number, y: number, z: number): [number, number, number] => [k * x, y, z];
    p.add(blade([{ le: at(1.2, 3.05, -5.6), te: at(1.2, 3, 2.6), t: 0.42 }, { le: at(6.2, 3.45, -2.5), te: at(6.2, 3.4, 2.5), t: 0.26 }, { le: at(16.4, 4.35, 4.1), te: at(16.4, 4.32, 5.9), t: 0.1 }], flip), grey);
    p.add(blade([{ le: at(16.4, 4.35, 4.1), te: at(16.4, 4.32, 5.9), t: 0.1 }, { le: at(17.2, 5, 4.9), te: at(17.2, 5, 6.3), t: 0.07 }, { le: at(17.6, 6.7, 6.2), te: at(17.6, 6.7, 7), t: 0.04 }], flip), tail); // upturned tip
    p.add(blade([{ le: at(0.5, 5, 14.6), te: at(0.5, 5, 18.2), t: 0.2 }, { le: at(6.2, 5.5, 18), te: at(6.2, 5.5, 19.5), t: 0.07 }], flip), grey);
    // Engine: pale lip, dark intake with a spinner, coloured cowl, exhaust cone and the pylon that carries it
    const pod = (pts: [number, number][], c: string) => p.add(new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), fine ? 28 : 14).rotateX(Math.PI / 2).translate(k * 5.9, 2.05, 0), c);
    pod([[0.96, -5.9], [1.1, -6.08], [1.22, -5.85]], "#e4e7e8"); pod([[1.22, -5.85], [1.3, -4.6], [1.2, -2.9], [0.92, -1.7]], tail); pod([[0.92, -1.7], [0.7, -1.75], [0.55, -0.9], [0.05, -0.1]], "#6f777c"); pod([[0.02, -5.7], [0.3, -5.45], [0.32, -5.4]].reverse() as [number, number][], "#dfe3e4");
    p.add(new THREE.CircleGeometry(1, 24).rotateY(Math.PI).translate(k * 5.9, 2.05, -5.42), "#20272c").add(box(0.32, 0.9, 3.4, k * 5.9, 3, -2.1), grey);
    // Main wheels, in pairs
    p.add(box(0.28, 1.9, 0.28, k * 2.9, 1.55, 1.3), "#9aa1a5"); for (const o of [-0.36, 0.36]) p.add(new THREE.CylinderGeometry(0.58, 0.58, 0.36, 16).rotateZ(Math.PI / 2).translate(k * 2.9 + o, 0.58, 1.3), "#202224").add(new THREE.CylinderGeometry(0.26, 0.26, 0.38, 10).rotateZ(Math.PI / 2).translate(k * 2.9 + o, 0.58, 1.3), "#c8cdd0");
    p.add(new THREE.CylinderGeometry(0.4, 0.4, 0.24, 14).rotateZ(Math.PI / 2).translate(k * 0.24, 0.4, -12.9), "#202224");
  }
  p.add(box(0.2, 1.9, 0.2, 0, 1.4, -12.9), "#9aa1a5");
  p.add(blade([{ le: [0, 5.3, 11.6], te: [0, 5.3, 18.4], t: 0.22 }, { le: [0, 9.6, 16.1], te: [0, 9.6, 19.3], t: 0.13 }], false, true), tail).add(blade([{ le: [0, 9.6, 16.1], te: [0, 9.6, 19.3], t: 0.13 }, { le: [0, 11.6, 18.2], te: [0, 11.6, 20], t: 0.07 }], false, true), gold);
  return p;
}
