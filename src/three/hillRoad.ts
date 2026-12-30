import * as THREE from "three";
import { hash, type Parts } from "./kit";

type P = [x: number, h: number, y: number];
interface Sink { v(x: number, h: number, y: number, k: THREE.Color): void }
const cols = (...c: string[]) => c.map((k) => new THREE.Color(k));

const ROCK = cols("#4f484a", "#5d5554", "#443f42"), BANK = cols("#7f8a4f", "#8b8455", "#74864b"), GREEN = cols("#728f4b", "#759250", "#6f8e49");
const [TAR, DIRT, PATH, BLACK, YELLOW, POST] = cols("#5a5a59", "#b39672", "#c9c4b6", "#2f2f2d", "#d9a62e", "#a9aeb0");
const PAVED = 485, GAP = 4, FOOT = 8.4, rocky = (h: number) => THREE.MathUtils.smoothstep(h, 2.6, 4);

/** Draws four-sided faces, each turned to face `n`. */
const quads = (out: Sink) => {
  return (a: P, b: P, c: P, d: P, k: THREE.Color, n: P) => {
    for (const [p, q, r] of [[a, b, c], [a, c, d]]) {
      const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
      // axes are x, up, north: a left-handed set, so the usual cross product is reversed
      const away = (u[2] * v[1] - u[1] * v[2]) * n[0] + (u[0] * v[2] - u[2] * v[0]) * n[1] + (u[1] * v[0] - u[0] * v[1]) * n[2] < 0;
      for (const [x, h, y] of away ? [p, r, q] : [p, q, r]) out.v(x, h, y, k);
    }
  };
};

/**
 * The road to the Driving Range Waterfall, cut into the hill south of the golf course. `way` has a row every 4 m: x, y, direction to the hill,
 * road level, height of the cut face, ground 14, 19 and 24 m into the hill, and ground 20 m out on the other side (0 where the land is level).
 */
export function hillRoad(way: number[][], out: Sink, posts: Parts) {
  const quad = quads(out), up: P = [0, 1, 0], on = (q: number[], off: number, h: number): P => [q[0] + q[2] * off, h, q[1] + q[3] * off];
  const topOff = (h: number) => FOOT + 0.9 * rocky(h) + Math.min(4.4, h * 1.3) * (1 - rocky(h)), ROWS = 4;
  const face = (q: number[], i: number, k: number): P => { const t = k / ROWS, [L, H] = [q[4], q[5]], rough = k ? (hash(i, k) - 0.5) * (0.4 + 1.1 * rocky(H)) : 0; return on(q, FOOT + (topOff(H) - FOOT) * t + rough, L + 0.3 + H * t + (k === ROWS ? (hash(i, 31) - 0.4) * 0.16 * H : 0)); };
  for (let i = 0; i + 1 < way.length; i++) {
    const a = way[i], b = way[i + 1], paved = i * GAP < PAVED, W = paved ? 4 : 3, rock = rocky((a[5] + b[5]) / 2), out2: P = [-a[2], 0.4, -a[3]];
    const flat = (from: number, to: number, h: number, c: THREE.Color, h2 = h) => quad(on(a, from, a[4] + h), on(b, from, b[4] + h), on(b, to, b[4] + h2), on(a, to, a[4] + h2), c, up);
    flat(-W, W, 0.3, paved ? TAR : DIRT);
    if (paved) {
      for (const [near, far] of [[4, 4.4], [-4, -4.4]]) for (let m = 0; m < 4; m++) { // striped kerbs, a metre to each block
        const p = (t: number, off: number, h: number): P => { const u = on(a, off, a[4] + h), v = on(b, off, b[4] + h); return [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t, u[2] + (v[2] - u[2]) * t]; }, c = m % 2 ? YELLOW : BLACK, s = m / 4, e = (m + 1) / 4;
        quad(p(s, near, 0.65), p(e, near, 0.65), p(e, far, 0.65), p(s, far, 0.65), c, up); quad(p(s, near, 0.3), p(e, near, 0.3), p(e, near, 0.65), p(s, near, 0.65), c, near > 0 ? out2 : [a[2], 0, a[3]]);
      }
      flat(4.4, 7.7, 0.62, PATH); flat(7.7, FOOT + 0.8, 0.62, BANK[1], 0.3);
      if (i % 8 === 4) { // street lights stand on the golf course side
        const [x, , y] = on(a, -5.2, 0), r = Math.atan2(a[3], a[2]);
        posts.add(new THREE.CylinderGeometry(0.09, 0.14, 9, 6).translate(x, a[4] + 4.5, -y), POST);
        posts.add(new THREE.BoxGeometry(2.6, 0.12, 0.16).translate(1.2, 0, 0).rotateY(r).translate(x, a[4] + 9, -y), POST);
      }
    } else flat(W, FOOT + 0.8, 0.3, BANK[i % 3]);
    if (a[9] || b[9]) quad(on(a, -W, a[4] + 0.3), on(b, -W, b[4] + 0.3), on(b, -20, b[9]), on(a, -20, a[9]), GREEN[i % 3], up); // made ground on the low side
    for (let k = 0; k < ROWS; k++) quad(face(a, i, k), face(b, i + 1, k), face(b, i + 1, k + 1), face(a, i, k + 1), rock > 0.35 && (k < ROWS - 1 || hash(i, 5) > 0.55) ? ROCK[Math.floor(hash(i + k * 5, 3) * 3)] : BANK[Math.floor(hash(i, k) * 3)], out2);
    const edge = [face(a, i, ROWS), face(b, i + 1, ROWS)], c = GREEN[Math.floor(hash(i, 8) * 3)];
    quad(edge[0], edge[1], on(b, 14, b[6]), on(a, 14, a[6]), c, up); quad(on(a, 14, a[6]), on(b, 14, b[6]), on(b, 19, b[7]), on(a, 19, a[7]), c, up); quad(on(a, 19, a[7]), on(b, 19, b[7]), on(b, 24, b[8]), on(a, 24, a[8]), c, up);
  }
}
