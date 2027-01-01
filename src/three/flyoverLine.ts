import { MathUtils } from "three";

/** Flyovers on the Mumbai Pune highway. Each line is the middle of the two mapped carriageways, west to east, in site metres; the road
 * stands on piers from `open[0]` to `open[1]` metres along it and on solid ramps either side, with the crossing road under `mid`.
 * Kharghar's width and cable towers follow the client's satellite view; heights are judged by eye. */
interface Spec { line: [number, number][]; half: number; top: number; rise: number; open: [number, number]; mid: number; pier: number; towers?: boolean }
const measure = (q: Spec) => { const legs = q.line.slice(1).map((b, i) => ({ a: q.line[i], b, l: Math.hypot(b[0] - q.line[i][0], b[1] - q.line[i][1]) })); return { ...q, legs, long: legs.reduce((s, k) => s + k.l, 0) }; };
export const ALL = ([
  { line: [[-1464, -2562.5], [-1389.6, -2495.9], [-1288, -2406.1], [-1015.6, -2165.3], [-867, -2034.1], [-814.5, -1990]], half: 14.2, top: 7.8, rise: 205, open: [235.4, 599], mid: 417.2, pier: 29, towers: true }, // Kharghar Flyover
  { line: [[-530.8, -1738.2], [-501, -1711.5], [-310.5, -1543.5], [-275.8, -1523.5]], half: 13.4, top: 5.8, rise: 125, open: [124, 224], mid: 174, pier: 25 }, // Kopra Flyover, a short one over a single road
] as Spec[]).map(measure);
export type Flyover = (typeof ALL)[number];
export const level = (f: Flyover, s: number) => f.top * MathUtils.smootherstep(Math.min(s, f.long - s), 14, 14 + f.rise);

/** Height of the road above the ground at a site position, or 0 away from the flyovers. */
export function flyoverHeight(x: number, y: number) {
  for (const f of ALL) { let s = 0; for (const { a, b, l } of f.legs) { const u = ((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / l, v = Math.abs((x - a[0]) * (b[1] - a[1]) - (y - a[1]) * (b[0] - a[0])) / l; if (u >= 0 && u <= l && v < 60) return level(f, s + u); s += l; } }
  return 0;
}
