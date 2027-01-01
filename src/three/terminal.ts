import * as THREE from "three";
import type { Ring } from "@/lib/plans";
import { box, extrude, Parts } from "./kit";
import { bar } from "./station";

/** Terminal 1 of the airport and the ground around it, traced from the client's top view and shaped after the client's photo from the west.
 * Everything is in the terminal's own axes: u along the runway to the east, v to the north, in metres. Heights are judged by eye. */
type Fill = (r: Ring, c: string) => void; type Strip = (r: Ring, w: number, c: string) => void;
const CREAM = "#e9dfc0", GOLD = "#c39d52", TOP = "#e6d8ae", SEAM = "#a89a72", STEEL = "#8b8a82", STONE = "#cfc7b6", DARK = "#3d4244", HEDGE = "#5f7f45", LAWN = "#86a35a", PAVING = "#c6beac", ROAD = "#55575a", TAR = "#6a6a69", CONCRETE = "#bdb6a7", WHITE = "#ece9e0", YELLOW = "#d9b24a";

// Edge of the roof, and the gutter line inside it where the flat top ends
const EDGE: Ring = [[-35, -108], [60, -106], [110, -103], [140, -98], [165, -90], [182, -80], [196, -66], [202, -54], [203, -38], [200, -15], [196, 10], [194, 40], [192.5, 62], [192, 80], [189, 91], [183, 97], [178, 101], [174, 112], [165, 126], [155, 136], [145, 143], [133, 146], [122, 145], [114, 143], [110, 150], [102, 156], [93, 157.5], [80, 156], [62, 153], [40, 149.5], [20, 145], [0, 142], [-18, 143.5], [-32, 143.5], [-46, 140], [-58, 133], [-68, 122], [-74, 109], [-78, 97], [-86, 93], [-90.5, 82], [-91.5, 66], [-91, 50], [-94, 30], [-99, 5], [-104, -20], [-108, -45], [-110, -62], [-106, -78], [-96, -90], [-80, -100], [-60, -106]];
const GUTTER: Ring = [[-30, -106], [60, -104.5], [120, -100.5], [162, -89], [188, -72], [198, -55], [198, -30], [189, 20], [182, 62], [177, 82], [170, 92], [158, 99], [122, 119.5], [114, 120.5], [-17, 119.5], [-28, 115], [-55, 97], [-70, 87], [-77, 76], [-82, 57], [-93, 5], [-102, -38], [-106, -58], [-103, -75], [-90, -91], [-65, -103]];
// Lines on top of the roof, and its rooflights
const SEAMS: Ring[] = [[[-55, 96], [51, 76], [160, 98]], [[-93, 3], [51, 40], [190, 12]], [[-101, -36], [51, 5.5], [197, -24]], [[-104, -71], [51, -27], [198, -55]], [[-63, -102], [51, -69.5], [163, -90]]];
const ARC: Ring = [[-15, -9], [-9, -9], [-4, -2.5], [4, -2.5], [9, -9], [15, -9], [15, -1], [8, 6.5], [0, 8.5], [-8, 6.5], [-15, -1]], DOWN: Ring = [[-9, 4], [-9, 0.5], [0, -5.5], [9, 0.5], [9, 4]], UP: Ring = [[9, -4], [9, 0], [0, 4.5], [-9, 0], [-9, -4]], HEX: Ring = [[0, -7], [9, -3.5], [9, 3.5], [0, 7], [-9, 3.5], [-9, -3.5]], SLOT: Ring = [[-9, -3.5], [9, -3.5], [9, 3.5], [-9, 3.5]], DIAMOND: Ring = [[0, -6.5], [6.3, 0], [0, 6.5], [-6.3, 0]];
const LIGHTS: [Ring, number, number[][]][] = [[SLOT, 1, [[-58, 73], [15, 75], [87, 76.5], [159, 77]]], [ARC, 1, [[15, 50], [87, 52], [-21, 10], [51, 13], [123, 15]]], [HEX, 1, [[51, 30]]], [DOWN, 1, [[-21, 31], [123, 34], [-59, -10], [159, -4]]], [UP, 1, [[-59, -28], [159, -21]]], [DOWN, 0.7, [[15, -9], [87, -6]]], [UP, 0.7, [[15, -19], [87, -16], [-21, -59], [51, -54], [123, -52]]]];
const HATCHES = [[-58, 22], [15, 22], [87, 24.5], [159, 28], [-21, -23], [51, -13], [123, -18], [-59, -64], [15, -52], [86, -49], [159, -55], [51, -88], [123, -92], [-21, -98], [8, -69, 1.35], [136, -65, 1.35]];
// Gate wings: [u, lower edge, upper edge]. The west one bends gently.
const WEST = [[-515, -69, -32], [-400, -76, -34.5], [-300, -85, -42], [-200, -91, -50], [-140, -93.5, -52], [-94, -94, -51]], EAST = [[196, -70, -45.5], [427, -69, -45]];
const between = (w: number[][], u: number, k: number) => { let i = 0; while (i < w.length - 2 && w[i + 1][0] < u) i++; const t = (u - w[i][0]) / (w[i + 1][0] - w[i][0]); return w[i][k] + (w[i + 1][k] - w[i][k]) * t; };
/** The raised road to the entrance: it climbs from the west, passes under the roof and comes down into the loop to the east. */
const RAISED: Ring = [[-440, 168], [-290, 164], [-250, 150], [-200, 134], [-150, 121], [-105, 113], [184, 113], [250, 121], [300, 130], [350, 138], [378, 146], [396, 160]], KERB = 8.6;
const SPAN: Ring = [[95, 152], [101, 181], [122, 181], [140, 194], [188, 194]]; // covered footbridge from the terminal to the plaza

/** Everything flat around the terminal, painted over the mapped roads. */
export function paintTerminal(fill: Fill, strip: Strip) {
  const bed = (r: Ring, c = LAWN) => { fill(r, c); };
  // airside: aircraft stands either side of the west wing, and the service road between the wings and the apron
  fill([[-620, -110], [-530, -110], [-161, -60], [-161, 84], [-176, 92], [-290, 126], [-620, 138]], TAR); fill([[-521, -60], [-161, -72], [-161, 37], [-280, 42], [-360, 47], [-521, 49]], CONCRETE);
  fill([[-530, -88], [-400, -94], [-250, -104], [-130, -113], [-70, -125], [115, -125], [172, -109], [225, -90], [552, -88], [552, -31], [190, -31], [100, 20], [-60, 20], [-100, -45], [-530, -55]], TAR);
  for (const b of WG) strip([[b - 14, 72], [b - 14, 4]], 0.7, YELLOW); strip([[-598, 73], [-300, 68], [-190, 60]], 0.7, YELLOW);
  strip([[-700, 144], [-300, 144], [-278, 137], [-172, 99], [-158, 90], [-152, 74], [-149, 8], [-138, -14]], 11, ROAD);
  // landside: carriageways either side of the planted middle, the loop round the garden, and the kerb under the roof
  fill([[-98, 20], [190, 20], [184, 92], [172, 122], [150, 140], [-50, 138], [-76, 100]], PAVING);
  for (const [r, w] of [[[[-700, 240], [-205, 238], [-110, 262], [0, 268], [152, 269], [230, 277], [352, 277], [382, 264], [400, 242], [406, 215], [399, 186], [380, 169], [350, 160], [230, 155], [70, 152], [-84, 150], [-150, 160], [-240, 182], [-700, 183]], 19], [[[-700, 161], [-440, 166], [-290, 164], [-240, 148], [-160, 131], [-90, 128]], 13]] as [Ring, number][]) { strip(r, w + 3, "#b8b1a2"); strip(r, w, ROAD); strip(r, 0.4, "#d2cdbf"); }
  fill([[-235, 190], [-120, 168], [-100, 168], [-100, 252], [-125, 252], [-210, 229]], ROAD); fill([[-118, 171], [-98, 164], [-80, 164], [-80, 250], [-98, 250], [-118, 243], [-126, 207]], LAWN);
  bed([[-560, 195], [-552, 202], [-549, 212], [-552, 222], [-560, 230], [-700, 230], [-700, 194]], "#a3927a"); bed([[-500, 199], [-250, 199], [-128, 206], [-128, 211], [-400, 222], [-500, 225], [-508, 219], [-511, 212], [-508, 204]], "#a3927a");
  // plaza, lawn, and the paving round the tent
  fill([[-80, 165], [-20, 166], [198, 170], [204, 190], [206, 215], [204, 236], [196, 249], [-70, 249], [-80, 240]], PAVING); fill([[207, 196], [218, 196], [220, 226], [207, 228]], LAWN);
  for (const [x, w, h] of [[22, 58, 42], [74, 44, 50], [138, 40, 36]]) for (const k of [-1, 1]) strip(Array.from({ length: 13 }, (_, i): [number, number] => { const a = (i / 12) * Math.PI; return [x - w / 2 + (w * i) / 12, 210 + (k * Math.sin(a) * h) / 2]; }), 1.3, "#9fae7a"); // leaf-shaped paths
  fill([[208, 262], [222, 245], [232, 238], [255, 172], [350, 171], [368, 178], [379, 195], [381, 225], [374, 250], [354, 266], [240, 267]], LAWN); fill([[222, 168], [300, 172], [318, 182], [328, 200], [328, 222], [318, 236], [303, 243], [225, 242], [218, 205]], TAR); fill([[240, 184], [308, 184], [308, 223], [240, 223]], PAVING);
  // car park to the north, and the utility yard to the east
  fill([[-118, 290], [160, 287], [168, 350], [-20, 368], [-118, 350]], TAR); for (const v of [297, 311, 325, 339]) strip([[-108, v], [155, v]], 0.35, WHITE);
  strip([[228, 108], [300, 32], [322, 10], [336, 0], [342, -12], [330, -23], [304, -20], [255, -24], [212, 14], [206, 70], [228, 100]], 8, TAR); fill([[204, -28], [250, -28], [212, 14], [200, 14]], TAR);
}
const WG = [-485, -441, -399, -356, -313, -269, -223, -174]; // gates on the north side of the west wing

/** The building: a golden shell that curls down to the ground in petals, glass under it, two gate wings and their bridges.
 * Returns where aircraft stand, `s` being the side of the wing they face from. */
export function terminal(p: Parts, glass: Parts, shell: Parts) {
  const C = [51, 15], N = 360, angle = (i: number) => (i / N) * Math.PI * 2, bearing = (u: number, v: number) => { const a = Math.atan2(v - C[1], u - C[0]); return a < 0 ? a + Math.PI * 2 : a; };
  // distance from the middle of the hall to a line in every direction, slightly smoothed
  const reach = (line: Ring, soft: number) => {
    const raw = Array.from({ length: N }, (_, n) => { const c = Math.cos(angle(n)), s = Math.sin(angle(n)); let best = 0; line.forEach(([x, y], i) => { const [u, v] = line[(i + 1) % line.length], ex = u - x, ey = v - y, d = c * ey - s * ex; if (Math.abs(d) < 1e-6) return; const px = x - C[0], py = y - C[1], r = (px * ey - py * ex) / d, k = (px * s - py * c) / d; if (r > 0 && k >= -1e-6 && k <= 1 + 1e-6) best = Math.max(best, r); }); return best; });
    return raw.map((_, i) => { let t = 0; for (let k = -soft; k <= soft; k++) t += raw[(i + k + N) % N]; return t / (soft * 2 + 1); });
  };
  const edge = reach(EDGE, 1), flat = reach(GUTTER, 4).map((r, i) => Math.min(r, edge[i] - 4.5));
  const crown = (v: number) => 31 + Math.min(0, (v + 10) * 0.075) + Math.max(0, v - 60) * 0.03, drop = (i: number) => THREE.MathUtils.clamp((edge[i] - flat[i]) * 0.75, 9, 17);
  // the shell's lower edge: 0 to h across each opening, highest at `top`; it comes to the ground where two petals meet
  const arch = (x: number, a: number, b: number, top: number, h: number) => { if (x <= a || x >= b) return 0; const k = x < top ? (top - x) / (top - a) : (x - top) / (b - top); return h * Math.pow(1 - Math.pow(k, 1.9), 0.62); };
  const ne = bearing(183, 97), n1 = bearing(114, 143), n0 = bearing(0, 142), nw = bearing(-78, 97), g = 0.022;
  const low = (u: number, v: number) => {
    const T = crown(v), a = bearing(u, v), petal = (from: number, to: number) => arch(a, from + g, to - g, (from + to) / 2, T - 6);
    if (a > ne && a < nw) return Math.max(0.4, petal(ne, n1), petal(n1, n0), petal(n0, nw));
    if (v < -76) return T - 6.5; // airside: a deep eave over glass
    const join = u < C[0] ? -24 : -18;
    return Math.max(v < 40 ? 3.6 : 0.4, arch(v, 42, 94, 80, T - 5), v < join ? arch(Math.max(v, -54), -80, join, -54, 20) : 0);
  };
  const spot = (i: number, q: number): number[] => { // q runs 0 to 1 over the roof, to 2 round the curve and to 3 down the wall
    const n = i % N, a = angle(i), r = edge[n], R = flat[n], T = crown(C[1] + Math.sin(a) * R), D = drop(n), f = (r0: number, h: number) => [C[0] + Math.cos(a) * r0, h, C[1] + Math.sin(a) * r0];
    if (q <= 1) return f(R * q, crown(C[1] + Math.sin(a) * R * q) + 1.2 * (1 - q * q));
    if (q <= 2) { const w = ((q - 1) * Math.PI) / 2; return f(R + (r - R) * Math.sin(w), T - D * (1 - Math.cos(w))); }
    return f(r - 6 * (q - 2) ** 2, (T - D) * (3 - q));
  };
  const end = Array.from({ length: N }, (_, i) => { const e = spot(i, 2), h = low(e[0], e[2]); let a = 1, b = 3; for (let k = 0; k < 18; k++) { const m = (a + b) / 2; if (spot(i, m)[1] > h) a = m; else b = m; } return a; });
  const IN = 4, OUT = 14, J = IN + OUT, grid = (i: number, j: number) => spot(i, j <= IN ? j / IN : 1 + ((end[i % N] - 1) * (j - IN)) / OUT);
  for (const under of [false, true]) {
    const at: number[] = [], ix: number[] = [];
    for (let i = 0; i <= N; i++) for (let j = 0; j <= J; j++) { const [x, h, y] = grid(i, j), a = angle(i), d = under ? 1.5 : 0; at.push(x - Math.cos(a) * d, h - (under ? 1.3 : 0), -(y - Math.sin(a) * d)); }
    for (let i = 0; i < N; i++) for (let j = 0; j < J; j++) { const a = i * (J + 1) + j, b = a + 1, c = a + J + 2, d = a + J + 1; if (under) ix.push(a, c, b, ...(j ? [a, d, c] : [])); else ix.push(a, b, c, ...(j ? [a, c, d] : [])); }
    const s = new THREE.BufferGeometry(); s.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); s.setIndex(ix); s.computeVertexNormals();
    const n = s.toNonIndexed(); shell.add(n, "#fff"); const col = n.attributes.color, nor = n.attributes.normal, top = new THREE.Color(TOP), gold = new THREE.Color(under ? "#9c8a64" : GOLD), c = new THREE.Color();
    for (let i = 0; i < col.count; i++) { c.lerpColors(gold, top, under ? 0 : THREE.MathUtils.smoothstep(nor.getY(i), 0.45, 0.97)); col.setXYZ(i, c.r, c.g, c.b); }
  }
  const rim: number[] = []; for (let i = 0; i < N; i++) { const a = grid(i, J), b = grid(i + 1, J), q = (w: number[], k: number) => [w[0] - Math.cos(angle(k)) * 1.5, w[1] - 1.3, -(w[2] - Math.sin(angle(k)) * 1.5)], A = [a[0], a[1], -a[2]], B = [b[0], b[1], -b[2]], A2 = q(a, i), B2 = q(b, i + 1); rim.push(...A, ...A2, ...B, ...B, ...A2, ...B2); }
  const lip = new THREE.BufferGeometry(); lip.setAttribute("position", new THREE.Float32BufferAttribute(rim, 3)); lip.computeVertexNormals(); shell.add(lip, CREAM);

  // on the roof: gutter, seams, rooflights and hatches
  const over = (u: number, v: number) => { const i = Math.round((bearing(u, v) / Math.PI / 2) * N) % N; return spot(i, Math.min(1, Math.hypot(u - C[0], v - C[1]) / flat[i]))[1]; };
  const seam = (line: Ring, w: number) => line.slice(1).forEach(([x, y], i) => { const [u, v] = line[i], n = Math.max(1, Math.round(Math.hypot(x - u, y - v) / 14)), at = (k: number) => [u + ((x - u) * k) / n, 0, v + ((y - v) * k) / n]; for (let k = 0; k < n; k++) { const a = at(k), b = at(k + 1); a[1] = over(a[0], a[2]) + 0.15; b[1] = over(b[0], b[2]) + 0.15; bar(p, a, b, w, SEAM, 0.5); } });
  seam(Array.from({ length: 121 }, (_, i): [number, number] => { const q = spot((i % 120) * 3, 1); return [q[0], q[2]]; }), 0.9); SEAMS.forEach((s) => seam(s, 0.9));
  const stamp = (shape: Ring, k: number, u: number, v: number): Ring => shape.map(([x, y]) => [u + x * k, v + y * k]);
  for (const [shape, k, l] of LIGHTS) for (const [u, v] of l) { const h = over(u, v); p.add(extrude([stamp(shape, k * 1.13, u, v)], h - 1.2, h + 0.5), SEAM); glass.add(extrude([stamp(shape, k, u, v)], h - 1, h + 0.75), "#fff"); }
  for (const [u, v, k = 1] of HATCHES) { const h = over(u, v); p.add(extrude([stamp(DIAMOND, k, u, v)], h - 1, h + 0.7), SEAM); p.add(extrude([stamp(DIAMOND, k * 0.84, u, v)], h - 1, h + 1), CREAM); }

  // the glass hall stands back under the shell; upstairs it reaches out to the kerb of the raised road
  const inner = (k: number, to: number): Ring => edge.map((r, i): [number, number] => [C[0] + Math.cos(angle(i)) * r * k, Math.min(C[1] + Math.sin(angle(i)) * r * k, to)]);
  glass.add(extrude([inner(0.91, 66)], 0, 8), "#fff"); glass.add(extrude([inner(0.91, 97)], 8, 20), "#fff");
  for (const [a, b, to] of [[0, 1.2, 67], [3.8, 4.5, 67], [7.9, 9, 103], [14, 14.8, 98]]) p.add(extrude([inner(0.925, to)], a, b), STONE); for (let u = -60; u <= 168; u += 19) p.add(new THREE.CylinderGeometry(0.8, 0.8, 8, 8).translate(u, 4, -94), STONE);

  // gate wings: glass between a stone base and a flat roof
  for (const w of [WEST, EAST]) {
    const a = w[0][0], b = w[w.length - 1][0], body = (d: number): Ring => [...w.map(([u, lo], i): [number, number] => [u + (i ? (i === w.length - 1 && w === EAST ? -d : 0) : w === WEST ? d : 0), lo + d]), ...[...w].reverse().map(([u, , hi], i): [number, number] => [u + (i === w.length - 1 && w === WEST ? d : i === 0 && w === EAST ? -d : 0), hi - d])];
    p.add(extrude([body(4)], 0, 4.6), STONE); p.add(extrude([body(2.4)], 4.5, 5.1), CREAM); glass.add(extrude([body(2.8)], 5, 12.2), "#fff"); p.add(extrude([body(2.5)], 8.4, 8.8), STEEL); p.add(extrude([body(0)], 12, 13.3), CREAM);
    for (let u = a + 6; u < b - 2; u += 9) { const lo = between(w, u, 1), hi = between(w, u, 2); p.add(box(0.5, 7.2, hi - lo - 5, u, 8.5, -(lo + hi) / 2), STEEL); }
    for (const [u, L] of w === WEST ? [[-469, 38], [-383, 38], [-297, 39], [-205, 43]] : [[230, 38], [310, 40], [395, 33]]) { const v = (between(w, u, 1) + between(w, u, 2)) / 2 + (w === WEST ? 0 : 4), tilt = Math.atan2(between(w, u + 9, 2) - between(w, u - 9, 2), 18); p.add(new THREE.BoxGeometry(L, 1, 9).rotateY(tilt).translate(u, 13.7, -v), "#dfd4b2"); }
  }
  for (const [u, k] of [[-502, 1], [-438, -1], [-414, 1], [-351, -1], [-329, 1], [-264, -1], [-240, 1], [-169, -1], [-143, 1]]) { const v = (between(WEST, u, 1) + between(WEST, u, 2)) / 2, t: Ring = [[-3.2, -4.5], [3.6, 0], [-3.2, 4.5]], r = (s: number): Ring => { const q = t.map(([x, y]): [number, number] => [u + x * k * s, v + y * s]); return k > 0 ? q : q.reverse(); }; p.add(extrude([r(1.3)], 13.2, 13.5), SEAM); glass.add(extrude([r(1)], 13.2, 13.7), "#fff"); }

  // gates: a fixed bridge on columns, a cabin at its corner, and a dark bridge sloping down to the aircraft
  const stands: { u: number; v: number; s: number; busy: boolean }[] = [], COAT = "#dcd2b6";
  const gate = (path: Ring, tip: [number, number], s: number, busy: boolean) => {
    path.slice(1).forEach(([x, y], i) => { const [u, v] = path[i]; bar(p, [u, 6.6, v], [x, 6.6, y], 3.8, COAT, 3.6); p.add(box(4.6, 4.4, 4.6, x, 6.8, -y), COAT); glass.add(box(4.8, 1.3, 4.8, x, 7.2, -y), "#fff"); p.add(box(1.4, 5, 1.4, x, 2.5, -y), "#a9a498"); });
    const [u, v] = path[path.length - 1], m = Math.hypot(tip[0] - u, tip[1] - v), e = [(tip[0] - u) / m, (tip[1] - v) / m]; bar(p, [u, 6.4, v], [tip[0], 4.9, tip[1]], 3, DARK, 2.8); bar(p, [u, 7.95, v], [tip[0], 6.45, tip[1]], 3.1, COAT, 0.3); p.add(box(3.8, 3.8, 3.8, tip[0], 4.8, -tip[1]), COAT); p.add(box(1, 3.4, 1, tip[0] - e[0] * 5, 1.7, -(tip[1] - e[1] * 5)), "#8d9092");
    stands.push({ u: tip[0] - s * 3.6, v: tip[1] + s * 14.5, s, busy });
  };
  WG.forEach((u, i) => { const v = between(WEST, u, 2); gate([[u - 1, v - 1], [u + 8, v + 18], [u - 5, v + 18]], [u - 10.4, v + 30], 1, [1, 2, 4, 5, 7].includes(i)); });
  [-503, -422, -345, -257, -162].forEach((u, i) => { const v = between(WEST, u, 1); gate([[u, v + 1], [u - (i ? 0 : 6), v - 36]], [u + 15, v - 43], -1, [1, 3].includes(i)); });
  [[-65, -106, 5], [-17, -107, 7], [29, -106, 7], [74, -105, 6], [121, -101, 5]].forEach(([u, v, d], i) => gate([[u, v], [u + d, v - 23], [u + d + 11, v - 23]], [u + d + 17, v - 34], -1, i === 0 || i === 3));
  gate([[199, -72], [200, -98], [186, -106]], [180, -116], -1, false); [270, 358].forEach((u, i) => gate([[u, -68], [u, -104]], [u + 15, -111], -1, !!i));
  return stands;
}

/** Above ground in front of the terminal: the raised road, hedges, the white tent, the footbridge, a few parked cars and the utility buildings. */
export function forecourt(p: Parts) {
  const d = [0]; RAISED.slice(1).forEach(([x, y], i) => d.push(d[i] + Math.hypot(x - RAISED[i][0], y - RAISED[i][1])));
  const L = d[d.length - 1], a = d[5] - 20, b = d[6] + 10, high = (s: number) => KERB * (s < a ? THREE.MathUtils.smoothstep(s / a, 0.15, 1) : s > b ? THREE.MathUtils.smoothstep((L - s) / (L - b), 0, 1) : 1);
  const at = (s: number) => { let i = 0; while (i < d.length - 2 && d[i + 1] < s) i++; const k = (s - d[i]) / (d[i + 1] - d[i]), [x, y] = RAISED[i], [u, v] = RAISED[i + 1]; return [x + (u - x) * k, y + (v - y) * k]; };
  const M = 130, c = Array.from({ length: M + 1 }, (_, i) => { const s = (i / M) * L, q = at(s), e = at(Math.max(0, s - 9)), f = at(Math.min(L, s + 9)), l = Math.hypot(f[0] - e[0], f[1] - e[1]); return { x: q[0], y: q[1], h: high(s), n: [-(f[1] - e[1]) / l, (f[0] - e[0]) / l] }; });
  const strip = (o0: number, o1: number, up: number, dn: number, col: string) => { const pos: number[] = [], V = (i: number, o: number, h: number) => [c[i].x + c[i].n[0] * o, Math.max(0.02, c[i].h + h), -(c[i].y + c[i].n[1] * o)]; for (let i = 0; i < M; i++) for (const [A, H, B, K] of [[o1, up, o0, up], [o0, up, o0, dn], [o1, dn, o1, up], [o0, dn, o1, dn]]) { const e = V(i, A, H), f = V(i, B, K), g = V(i + 1, A, H), h = V(i + 1, B, K); pos.push(...e, ...f, ...g, ...g, ...f, ...h); } const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); p.add(g, col); };
  strip(-8.6, 8.6, 0.1, -1.3, "#b9b4a8"); strip(-7.2, 7.2, 0.25, 0, "#5f6061"); for (const o of [-7.9, 7.9]) { strip(o - 0.7, o + 0.7, 0.9, -1.4, "#d2cbb9"); strip(o - 0.5, o + 0.5, 1.5, 0.9, "#6f8f4d"); }
  for (let i = 4; i < M; i += 4) if (c[i].h > 2.4) { const q = c[i]; for (const o of [-4.4, 4.4]) p.add(new THREE.CylinderGeometry(0.75, 0.75, q.h - 1, 8).translate(q.x + q.n[0] * o, (q.h - 1) / 2, -(q.y + q.n[1] * o)), "#bdb7a9"); }
  // hedges
  const hedge = (r: Ring, w = 3.2, h = 2) => r.slice(1).forEach(([x, y], i) => bar(p, [r[i][0], h / 2, r[i][1]], [x, h / 2, y], w, HEDGE, h));
  hedge([[-700, 259], [-205, 259], [-130, 279]]); hedge([[-95, 281], [150, 284]]); hedge([[232, 289], [352, 289], [388, 275], [411, 249], [419, 216], [414, 190]]); hedge([[222, 262], [240, 265], [352, 264], [371, 250], [378, 225], [376, 196], [366, 181], [349, 173], [258, 171]]);
  hedge([[-700, 196], [-562, 196], [-553, 204], [-551, 213], [-554, 222], [-562, 229], [-700, 229]]); hedge([[-130, 207], [-250, 201], [-498, 201], [-508, 212], [-498, 223], [-400, 220], [-130, 211]]); hedge([[-222, 186], [-170, 176], [-118, 166]]); hedge([[-84, 168], [-104, 174], [-114, 190], [-117, 207], [-113, 225], [-102, 240], [-84, 247]]); hedge([[-210, 233], [-120, 255]]); hedge([[212, 199], [214, 225]], 7);
  // tent: eight peaks of white fabric on posts
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const u = 253.5 + i * 14.3, v = 197.5 + j * 12.6; p.add(new THREE.ConeGeometry(10, 4.5, 4, 1).rotateY(Math.PI / 4).scale(1.01, 1, 0.89).translate(u, 7, -v), "#f1efe8"); for (const k of [-1, 1]) p.add(box(0.35, 4.8, 0.35, u + k * 6.6, 2.4, -(v + (j ? 5.9 : -5.9))), "#c9c9c4"); }
  // covered footbridge to the plaza
  SPAN.slice(1).forEach(([x, y], i) => { const [u, v] = SPAN[i], h = (k: number) => [9.5, 7, 5.5, 3.2, 2][k]; bar(p, [u, h(i), v], [x, h(i + 1), y], 5, "#e8e4d8", 3.2); p.add(box(1, h(i + 1), 1, x, h(i + 1) / 2, -y), STONE); });
  // a few parked cars
  const PAINT = ["#eef0f0", "#d5d8da", "#7d8488", "#e6e3da", "#9c3f38", "#3d5570"]; for (const [v, from, to] of [[304, -60, 145], [318, -95, 120], [332, 10, 150]]) for (let u = from; u < to; u += 3) { const n = Math.abs(Math.sin(u * 12.9 + v * 78.2) * 43758.5) % 1; if (n > 0.36) continue; const col = PAINT[Math.floor(n * 1000) % 6]; p.add(box(1.8, 0.9, 4.2, u, 0.75, -v), col); p.add(box(1.6, 0.6, 2.2, u, 1.5, -v), DARK); }
  // utility block set at an angle, with its cooling towers, and a long shed beyond it
  const q = new Parts(); q.add(box(40, 6, 38, 0, 3, 0), "#d0c8b6"); q.add(box(41, 0.8, 39, 0, 6.3, 0), "#b9b19f"); q.add(box(11, 2.5, 11, -6, 7.6, -5), "#c9c1ae"); for (const x of [-10, 2, 14]) q.add(new THREE.CylinderGeometry(3.6, 4, 3, 14).translate(x, 8, 12), "#8d9092"); p.place(q, new THREE.Matrix4().makeRotationY(0.84).setPosition(252, 0, -17));
  p.add(box(24, 8, 52, 472.5, 4, -62.5), "#c5c6c3"); p.add(box(25, 0.8, 53, 472.5, 8.3, -62.5), "#a9afb3");
}
