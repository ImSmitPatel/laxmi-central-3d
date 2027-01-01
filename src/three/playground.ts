import * as THREE from "three";
import { extrude, Parts } from "./kit";
import { court, type P } from "./schoolGrounds";

/** Sector 19 Playground, laid out by tools/osm/playground.py from the client's marked photo (flat [x, y…] site metres). */
export interface Playground { jog: number[]; play: number[]; games: { hopscotch: P; square: P; rings: P }; skate: { w: number; line: number[] }; multi: number[]; pickle: number[]; badminton: number[]; volley: number[]; block: number[]; plot: number[] }
type Mark = [number, number, number, number];
const EDGE: Mark[] = [[0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 0, 0]], WHITE = "#eef0e8";

export function paintPlayground(s: Playground, fill: (r: number[], c: string) => void, line: (r: number[], w: number, c: string) => void) {
  fill(s.plot, "#b9b3a5"); fill(s.play, "#c3c0b6"); fill(s.skate.line.slice(0, -4), "#9aa362");
  line(s.jog, 3, "#e3d8c4"); line(s.jog, 2.4, "#c07f5c"); // joggers' path with a pale kerb
  line(s.skate.line, s.skate.w + 0.8, "#a8a596"); line(s.skate.line, s.skate.w, "#d9d6ca"); // skating ring
  { // concrete play area for children, with a few painted games
    const box = ([x, y]: P, w: number, h: number) => [x - w / 2, y - h / 2, x + w / 2, y - h / 2, x + w / 2, y + h / 2, x - w / 2, y + h / 2], ring = ([x, y]: P, r: number) => Array.from({ length: 33 }, (_, i) => [x + Math.cos((i * Math.PI) / 16) * r, y + Math.sin((i * Math.PI) / 16) * r]).flat();
    const tile = (c: P, w: number, h: number, colour: string) => { const b = box(c, w, h); fill(b, colour); line([...b, ...b.slice(0, 4)], 0.1, WHITE); };
    const [hx, hy] = s.games.hopscotch, paint = ["#d9694f", "#e3b23c", "#4f8fc0", "#5fa46a"];
    [1, 1, 2, 1, 2, 1, 2].forEach((n, i) => { for (let k = 0; k < n; k++) tile([hx + (k - (n - 1) / 2) * 1.1, hy + (i - 3) * 1.1], 1.1, 1.1, paint[(i + k) % 4]); });
    const [qx, qy] = s.games.square; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], i) => tile([qx + a * 1.4, qy + b * 1.4], 2.8, 2.8, paint[i]));
    [3, 2, 1].forEach((r, i) => { const o = ring(s.games.rings, r); fill(o.slice(0, -2), paint[i]); line(o, 0.1, WHITE); });
  }
  const draw = (r: number[], marks: Mark[], c = WHITE, w = 0.16) => { const { at } = court(r); marks.forEach(([a, b, e, f]) => line([...at(a, b), ...at(e, f)], w, c)); };
  /** Shrinks a court to its playing lines: margins as shares of its length and width. */
  const inner = (u: number, v: number, marks: Mark[]): Mark[] => marks.map(([a, b, e, f]) => [u + a * (1 - 2 * u), v + b * (1 - 2 * v), u + e * (1 - 2 * u), v + f * (1 - 2 * v)]);
  { // multipurpose court: basketball keys and circle in blue and white, tennis lines in yellow
    const { at, L, W } = court(s.multi), q = (a: number, b: number, e: number, f: number) => [...at(a, b), ...at(e, b), ...at(e, f), ...at(a, f)], disc = (u: number, r: number, from = 0, to = 2) => Array.from({ length: 25 }, (_, i) => { const t = Math.PI * (from + ((to - from) * i) / 24); return at(u + (Math.cos(t) * r) / L, 0.5 + (Math.sin(t) * r) / W); }).flat();
    fill(s.multi, "#3f6fa8"); fill(q(0.05, 0.07, 0.95, 0.93), "#4c9a6b"); fill(disc(0.5, 1.8).slice(0, -2), "#3f6fa8");
    for (const m of [0, 1]) { const x = (u: number) => (m ? 1 - u : u); fill(m ? q(x(0.21), 0.36, x(0.05), 0.64) : q(0.05, 0.36, 0.21, 0.64), "#3f6fa8"); draw(s.multi, [[x(0.05), 0.36, x(0.21), 0.36], [x(0.21), 0.36, x(0.21), 0.64], [x(0.21), 0.64, x(0.05), 0.64]]); line(disc(x(0.09), 6.3, m ? 0.5 : -0.5, m ? 1.5 : 0.5), 0.16, WHITE); }
    draw(s.multi, inner(0.05, 0.07, [...EDGE, [0.5, 0, 0.5, 1]])); line(disc(0.5, 1.8), 0.16, WHITE);
    const t = (1 - 23.77 / L) / 2, y = (1 - 8.23 / W) / 2, sv = 6.4 / L; draw(s.multi, [...inner(t, y, EDGE), [0.5 - sv, y, 0.5 - sv, 1 - y], [0.5 + sv, y, 0.5 + sv, 1 - y], [0.5 - sv, 0.5, 0.5 + sv, 0.5]], "#f1d94e", 0.14);
  }
  fill(s.pickle, "#2f62b0"); { const k = 2.13 / court(s.pickle).L; draw(s.pickle, [...inner(0.02, 0.04, EDGE), [0.5 - k, 0.04, 0.5 - k, 0.96], [0.5 + k, 0.04, 0.5 + k, 0.96], [0.02, 0.5, 0.5 - k, 0.5], [0.5 + k, 0.5, 0.98, 0.5]]); }
  fill(s.badminton, "#a9a79f"); { const { L, W } = court(s.badminton), u = (1 - 13.4 / L) / 2, v = (1 - 6.1 / W) / 2, k = 1.98 / 13.4; draw(s.badminton, inner(u, v, [...EDGE, [0, 0.075, 1, 0.075], [0, 0.925, 1, 0.925], [0.5 - k, 0, 0.5 - k, 1], [0.5 + k, 0, 0.5 + k, 1], [0, 0.5, 0.5 - k, 0.5], [0.5 + k, 0.5, 1, 0.5]])); }
  fill(s.volley, "#c08c5a"); draw(s.volley, [...inner(0.04, 0.06, EDGE), [0.5, 0.06, 0.5, 0.94]]);
}

/** Nets, hoops, the multipurpose court's fence and the single-storey building that is not part of the park. */
export function playgroundFittings(s: Playground) {
  const p = new Parts(), post = "#d9dcd8";
  const bar = (a: P, b: P, h: number, w: number, t: number, c: string) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); p.add(new THREE.BoxGeometry(L, h, w).rotateY(Math.atan2(b[1] - a[1], b[0] - a[0])).translate((a[0] + b[0]) / 2, t + h / 2 - 0.3, -(a[1] + b[1]) / 2), c); };
  const pole = ([x, y]: P, h: number, r = 0.07) => p.add(new THREE.CylinderGeometry(r, r, h, 6).translate(x, h / 2 - 0.3, -y), post);
  const net = (r: number[], margin: number, bottom: number, top: number) => { const { at } = court(r), a = at(0.5, margin), b = at(0.5, 1 - margin); bar(a, b, top - bottom, 0.05, bottom, "#e9ebe6"); pole(a, top + 0.1); pole(b, top + 0.1); };
  net(s.multi, 0.2, 0.1, 1); net(s.pickle, 0, 0.1, 0.9); net(s.badminton, 0.24, 0.8, 1.55); net(s.volley, 0, 1.4, 2.4);
  const { at, L } = court(s.multi);
  for (const m of [0, 1]) { // a hoop at each end
    const u = (k: number) => (m ? 1 - k / L : k / L), foot = at(u(0.9), 0.5), face = at(u(2.3), 0.5), rim = at(u(2.75), 0.5);
    pole(foot, 3.5, 0.11); bar(foot, face, 0.14, 0.14, 3.3, post); bar(at(u(2.3), 0.5 - 0.055), at(u(2.3), 0.5 + 0.055), 1.05, 0.08, 2.9, "#f4f4f0");
    p.add(new THREE.TorusGeometry(0.28, 0.04, 5, 12).rotateX(Math.PI / 2).translate(rim[0], 2.75, -rim[1]), "#e0662f");
  }
  const c = [at(0, 0), at(1, 0), at(1, 1), at(0, 1)]; c.forEach((a, i) => { const b = c[(i + 1) % 4], n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4.5); bar(a, b, 0.07, 0.07, 3.4, post); bar(a, b, 0.07, 0.07, 1.7, post); for (let k = 0; k < n; k++) pole([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n], 3.5); });
  const ring: P[] = []; for (let i = 0; i < s.block.length; i += 2) ring.push([s.block[i], s.block[i + 1]]);
  p.add(extrude([ring], -0.3, 3.6), "#ddd6c8").add(extrude([ring], 3.6, 3.9), "#a9adad");
  return p.build();
}
