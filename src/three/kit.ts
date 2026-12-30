/** Small geometry kit. Plan coordinates (x east, y north) map to three.js (x, up, -y). */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Poly, Rect, Ring } from "@/lib/plans";

export type G = THREE.BufferGeometry;

export function shapeOf(poly: Poly) {
  const v = (r: Ring) => r.map(([x, y]) => new THREE.Vector2(x, y));
  const s = new THREE.Shape(v(poly[0]));
  poly.slice(1).forEach((h) => s.holes.push(new THREE.Path(v(h))));
  return s;
}
export function extrude(poly: Poly, y0: number, y1: number): G {
  const g = new THREE.ExtrudeGeometry(shapeOf(poly), { depth: y1 - y0, bevelEnabled: false, curveSegments: 1 });
  g.rotateX(-Math.PI / 2).translate(0, y0, 0);
  return g;
}
/** Flat face with uv in metres so tiling textures keep real scale. */
export function flat(poly: Poly, y: number): G {
  const g = new THREE.ShapeGeometry(shapeOf(poly), 1);
  g.rotateX(-Math.PI / 2).translate(0, y, 0);
  return g;
}
export const ringOf = (r: Rect): Ring => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
export function boxOf(r: Rect, y0: number, y1: number, pad = 0): G {
  const w = r[2] - r[0] + pad * 2, d = r[3] - r[1] + pad * 2;
  return new THREE.BoxGeometry(w, y1 - y0, d).translate((r[0] + r[2]) / 2, (y0 + y1) / 2, -(r[1] + r[3]) / 2);
}
export function box(w: number, h: number, d: number, x: number, y: number, z: number, round = 0): G {
  const g = round ? new RoundedBoxGeometry(w, h, d, 2, Math.min(round, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d);
  return g.translate(x, y, z);
}
export function cyl(r: number, h: number, x: number, y: number, z: number, seg = 14, r2 = r): G {
  return new THREE.CylinderGeometry(r2, r, h, seg).translate(x, y, z);
}

/** Collects coloured parts and merges them into one draw call. */
export class Parts {
  private list: G[] = [];
  add(g: G, color: THREE.ColorRepresentation) {
    const n = g.index ? g.toNonIndexed() : g;
    n.deleteAttribute("uv"); n.deleteAttribute("uv1");
    n.clearGroups();
    const c = new THREE.Color(color), a = new Float32Array(n.attributes.position.count * 3);
    for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
    n.setAttribute("color", new THREE.BufferAttribute(a, 3));
    this.list.push(n);
    return this;
  }
  /** Adds everything from another collection, transformed. */
  place(p: Parts, m: THREE.Matrix4) { p.list.forEach((g) => this.list.push(g.clone().applyMatrix4(m))); return this; }
  get empty() { return !this.list.length; }
  build(): G {
    if (!this.list.length) return new THREE.BufferGeometry();
    const g = mergeGeometries(this.list)!;
    this.list.forEach((x) => x.dispose());
    this.list = [];
    g.computeBoundingSphere();
    return g;
  }
}
export function mergePlain(list: G[]): G {
  if (!list.length) return new THREE.BufferGeometry();
  const flatList = list.map((g) => { const n = g.index ? g.toNonIndexed() : g; n.clearGroups(); return n; });
  return mergeGeometries(flatList)!;
}
/** Even samples along a closed or open path, with outward normals for a counter-clockwise ring. */
export function sample(path: Ring, step: number, closed = false) {
  const pts = closed ? [...path, path[0]] : path, out: { x: number; y: number; a: number; s: number }[] = [];
  let left = step / 2, s = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], L = Math.hypot(bx - ax, by - ay);
    let d = left;
    for (; d < L; d += step) out.push({ x: ax + ((bx - ax) * d) / L, y: ay + ((by - ay) * d) / L, a: Math.atan2(by - ay, bx - ax), s: s + d });
    left = d - L; s += L;
  }
  return out;
}
export const ccw = (r: Ring): Ring => {
  let a = 0;
  r.forEach(([x, y], i) => { const [u, v] = r[(i + 1) % r.length]; a += x * v - u * y; });
  return a < 0 ? [...r].reverse() : r;
};
/** Offsets a ring outward (mitred). Good enough for the gentle podium outlines. */
export function offset(ring: Ring, d: number): Ring {
  const r = ccw(ring), n = r.length;
  return r.map((p, i) => {
    const a = r[(i + n - 1) % n], b = r[(i + 1) % n];
    const u = norm(p[0] - a[0], p[1] - a[1]), v = norm(b[0] - p[0], b[1] - p[1]);
    const nx = u[1] + v[1], ny = -u[0] - v[0], k = 1 + u[0] * v[0] + u[1] * v[1];
    return [p[0] + (nx * d) / Math.max(k, 0.3), p[1] + (ny * d) / Math.max(k, 0.3)];
  });
}
const norm = (x: number, y: number) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
/** Vertical ribbon that follows a path. */
export function ribbon(path: Ring, y0: number, y1: number, closed = false): G {
  const p = closed ? [...path, path[0]] : path, pos: number[] = [], uv: number[] = [];
  let s = 0;
  for (let i = 0; i + 1 < p.length; i++) {
    const [ax, ay] = p[i], [bx, by] = p[i + 1], L = Math.hypot(bx - ax, by - ay), e = s + L;
    pos.push(ax, y0, -ay, bx, y0, -by, bx, y1, -by, ax, y0, -ay, bx, y1, -by, ax, y1, -ay);
    uv.push(s, y0, e, y0, e, y1, s, y0, e, y1, s, y1);
    s = e;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
/** Repeatable pseudo-random value in 0..1. */
export const hash = (a: number, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
