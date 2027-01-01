/** Complete exterior: one selectable group per level, positioned at the sectional-drawing elevations. */
import * as THREE from "three";
import { FontLoader, type FontData } from "three/examples/jsm/loaders/FontLoader.js";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";
import signFont from "@/data/sign-font.json";
import { levels, type Bhk, units } from "@/lib/building";
import { plans, type Rect, type ResidentialPlan, type Ring } from "@/lib/plans";
import { box, boxOf, ccw, extrude, hash, offset, Parts, ribbon, sample, mergePlain, ringOf, type G } from "./kit";
import { C, type Materials } from "./materials";
import { amenityDeck, car, terraceFloor, tree, groundRamp, wallsUnderRamp } from "./interiors";

export interface Exterior { floors: THREE.Group[]; picks: THREE.Mesh[]; site: THREE.Group; homes: { bhk: Bhk; mesh: THREE.Mesh; level: number }[] }

const SILL = 0.2, HEAD = 2.55, BAND = 0.58; // window zone and projection depth read from Elevation A

function towerShell(plan: ResidentialPlan, h: number): G {
  const p = new Parts();
  plan.plate.forEach((q) => p.add(extrude(q, -0.16, 0), C.ledge));
  if (plan.refuge) plan.walls.forEach((w) => p.add(extrude(w, 0, h - 0.16), C.stone));
  plan.facade.light.forEach((w) => p.add(extrude(w, 0, h - 0.16), C.stone));
  plan.facade.dark.forEach((w) => p.add(extrude(w, 0, h - 0.16), C.slate));
  plan.chajja.forEach((c) => p.add(extrude([c], -BAND, 0), C.chajja));
  // Full-height strip on both side walls, as in the renders: copper louvres framed in cream over the solid pier behind the corner windows
  for (const [wall, out] of [[-21.85, -22.6], [22.1, 22.86]]) {
    const slab = (y0: number, y1: number, d: number): Rect => { const x = wall + (out - wall) * d; return [Math.min(wall, x), y0, Math.max(wall, x), y1]; };
    p.add(boxOf(slab(10.95, 11.17, 1), 0, h), C.ledge).add(boxOf(slab(12.42, 13.05, 1), 0, h), C.ledge).add(boxOf(slab(11.17, 12.42, 0.78), 0, h), C.copperDark);
    for (let z = 0.04; z < h - 0.05; z += 0.21) p.add(boxOf(slab(11.17, 12.42, 0.92), z, z + 0.13), C.copper);
  }
  plan.fins.forEach((r) => p.add(boxOf(r, -BAND, h - BAND), C.chajja));
  plan.windows.forEach((r) => {
    p.add(boxOf(r, 0, SILL), C.slate).add(boxOf(r, HEAD, h - 0.16), C.slate);
    const hz = r[2] - r[0] > r[3] - r[1], L = hz ? r[2] - r[0] : r[3] - r[1], n = Math.max(2, Math.round(L / 0.95)), t = 0.045;
    const mid = hz ? (r[1] + r[3]) / 2 : (r[0] + r[2]) / 2;
    const bar = (a: number, b: number): Rect => (hz ? [r[0] + a, mid - t, r[0] + b, mid + t] : [mid - t, r[1] + a, mid + t, r[1] + b]);
    for (let i = 0; i <= n; i++) { const c = Math.min(Math.max((L * i) / n, t), L - t); p.add(boxOf(bar(c - 0.03, c + 0.03), SILL, HEAD), C.frame); }
    p.add(boxOf(bar(0, L), SILL, SILL + 0.06), C.frame).add(boxOf(bar(0, L), HEAD - 0.06, HEAD), C.frame).add(boxOf(bar(0, L), 1.15, 1.2), C.frame);
  });
  plan.refuge?.forEach((a, i, all) => {
    const b = all[(i + 1) % all.length];
    if (a[1] < 16.2 || b[1] < 16.2) return;
    p.add(boxOf([Math.min(a[0], b[0]) - 0.07, Math.min(a[1], b[1]) - 0.07, Math.max(a[0], b[0]) + 0.07, Math.max(a[1], b[1]) + 0.07], 0, 1.2), C.stone);
  });
  return p.build();
}
function panes(plan: ResidentialPlan, floor: number) {
  const lit: G[] = [], dark: G[] = [];
  plan.windows.forEach((r, i) => {
    const hz = r[2] - r[0] > r[3] - r[1], m = hz ? (r[1] + r[3]) / 2 : (r[0] + r[2]) / 2;
    const g = boxOf(hz ? [r[0], m - 0.015, r[2], m + 0.015] : [m - 0.015, r[1], m + 0.015, r[3]], SILL, HEAD);
    const uv = g.attributes.uv, L = hz ? r[2] - r[0] : r[3] - r[1];
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * L * 1.2 + i, uv.getY(k) * 1.2);
    (hash(floor + 1, i + 3) > 0.42 ? lit : dark).push(g);
  });
  return { lit: mergePlain(lit), dark: mergePlain(dark) };
}

const outline = ccw(plans.parking.outline);
const straight = (a: number) => { const q = Math.abs(a / (Math.PI / 2)); return Math.abs(q - Math.round(q)) < 0.03; };

/** Copper fin cladding on a path, with optional planted panels between the fins. */
function cladding(g: THREE.Group, M: Materials, path: Ring, y0: number, y1: number, closed: boolean, planted: boolean) {
  const mesh = (geo: G, mat: THREE.Material) => { const x = new THREE.Mesh(geo, mat); x.castShadow = x.receiveShadow = true; g.add(x); };
  mesh(ribbon(path, y0, y1, closed), M.copperBack);
  const green: G[] = [], used: [number, number][] = [];
  if (planted) sample(path, 5.1, closed).forEach((q, i) => {
    if (!straight(q.a) || i % 1) return;
    const w = 2.1;
    green.push(box(w, y1 - y0 - 0.35, 0.3, 0, (y0 + y1) / 2, 0).rotateY(q.a).translate(q.x + Math.sin(q.a) * 0.12, 0, -(q.y - Math.cos(q.a) * 0.12)));
    used.push([q.s - w / 2, q.s + w / 2]);
  });
  if (green.length) { const geo = mergePlain(green), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.1, uv.getY(i) * 2.4); mesh(geo, M.leaves); }
  const at = sample(path, 0.32, closed).filter((q) => !used.some(([a, b]) => q.s > a - 0.05 && q.s < b + 0.05));
  const inst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, y1 - y0, 0.26), M.copper, at.length), o = new THREE.Object3D();
  at.forEach((q, i) => { o.position.set(q.x + Math.sin(q.a) * 0.13, (y0 + y1) / 2, -(q.y - Math.cos(q.a) * 0.13)); o.rotation.y = q.a; o.updateMatrix(); inst.setMatrixAt(i, o.matrix); });
  inst.castShadow = true; g.add(inst);
}
function band(p: Parts, path: Ring, y0: number, y1: number, d0: number, d1: number, color: string) {
  path.slice(1).forEach((b, i) => {
    const a = path[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.atan2(b[1] - a[1], b[0] - a[0]), m = (d0 + d1) / 2;
    p.add(box(L + (L < 2 ? 0.25 : 0.05), y1 - y0, d1 - d0, 0, 0, 0).rotateY(t).translate((a[0] + b[0]) / 2 + Math.sin(t) * m, (y0 + y1) / 2, -((a[1] + b[1]) / 2 - Math.cos(t) * m)), color);
  });
}

/** Copper crown round the roof line with a cream cap, carrying the building name. Paths follow the edge of the window projections. */
const CROWN: Ring[] = [[[22.86, 10.95], [22.86, 18.58], [-22.6, 18.58], [-22.6, 10.95]], [[-12.2, -0.4], [-12.2, -2.65], [12.45, -2.65], [12.45, -0.4]]];
function crown(g: THREE.Group, p: Parts, M: Materials) {
  CROWN.forEach((path) => {
    cladding(g, M, path, 0.12, 2, false, false);
    band(p, path, 0, 2, -0.2, -0.03, C.stone); band(p, path, 2, 2.24, -0.24, 0.36, C.ledge); band(p, path, -0.14, 0.12, -1.5, 0.36, C.ledge);
  });
}
function groundLevel(M: Materials, h: number) {
  const g = new THREE.Group(), p = new Parts(), glass: G[] = [], P = plans.ground;
  const ne = outline.filter(([x]) => x > 15), start = ne.reduce((k, q, i) => (q[1] < ne[k][1] || (q[1] === ne[k][1] && q[0] < ne[k][0]) ? i : k), 0);
  const run: Ring = [[-14.45, -17.83], ...ne.slice(start), ...ne.slice(0, start), [11.4, 17.83]];
  band(p, run, 3.75, h - 0.1, -0.1, 0.12, C.slate); band(p, run, 0, 0.3, -0.2, 0.75, "#9b958b"); band(p, run, 0, 0.15, 0.75, 1.15, "#aaa498");
  glass.push(ribbon(run, 0.3, 3.75));
  sample(run, 3).forEach((q) => p.add(box(0.42, 3.5, 0.4, 0, 2, 0).rotateY(q.a).translate(q.x, 0, -q.y), "#8f8a82"));
  sample(run, 1).forEach((q) => p.add(box(0.06, 3.45, 0.1, 0, 2, 0).rotateY(q.a).translate(q.x, 0, -q.y), C.frame));
  const under = groundRamp(p, h), [rx0, ry0, rx1, ry1] = plans.parking.ramp;
  wallsUnderRamp(under, h - 0.3).forEach((w) => p.add(extrude(w.poly, 0, w.h), C.stone));
  P.columns.forEach((c) => { const [x, y] = [0, 1].map((k) => c.reduce((t, q) => t + q[k], 0) / c.length), low = x > rx0 - 1 && x < rx1 && y > ry0 && y < ry1; p.add(extrude([c], 0, low ? Math.max(0.1, under(x) - 0.02) : h - 0.3), "#8f8a80"); });
  // Lobby portal on the Central Park side
  glass.push(boxOf([-2.9, 16.85, 5.3, 16.95], 0.45, 4.2));
  for (const x of [-3.4, 5.2]) p.add(boxOf([x, 17.1, x + 0.9, 18.3], 0, 4.4), "#cfcbc3");
  p.add(boxOf([-4, 16.8, 6.7, 19.6], 4.4, 4.62), C.copper).add(boxOf([-2.6, 17.2, 5.3, 18.6], 0, 0.3), "#cfcbc3");
  for (let x = -14.4; x < -4.4; x += 0.28) p.add(boxOf([x, 17.7, x + 0.08, 17.8], 0, 2.6), "#4a4540");
  const add = (geo: G, mat: THREE.Material) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; g.add(m); };
  add(p.build(), M.opaque); add(mergePlain(glass), M.shop);
  return g;
}

function sign(M: Materials, size: number, depth: number) {
  const font = new FontLoader().parse(signFont as unknown as FontData);
  const t = new TextGeometry("LAXMI CENTRAL", { font, size, depth, curveSegments: 5, bevelEnabled: false });
  t.computeBoundingBox(); const b = t.boundingBox!; t.translate(-(b.max.x + b.min.x) / 2, 0, 0);
  const m = new THREE.Mesh(t, M.sign); m.castShadow = true;
  return m;
}

function siteGroup(M: Materials) {
  const g = new THREE.Group(), p = new Parts();
  const add = (geo: G, mat: THREE.Material, y = 0) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.receiveShadow = true; g.add(m); return m; };
  // flat ground layers skip depth writing and are painted in order, so they never flicker against each other at a distance
  M.ground.depthWrite = false;
  add(new THREE.CircleGeometry(11500, 64).rotateX(-Math.PI / 2), M.ground, -0.32).renderOrder = -20;
  const b = new THREE.Box2(); plans.ground.site.forEach(([x, y]) => b.expandByPoint(new THREE.Vector2(x, y)));
  const S = b.min.y - 8, N = b.max.y + 6, E = b.max.x + 8, W = b.min.x - 6; // road centre lines: 15 m south and east, 11 m north and west
  const roads = new Parts(); // the plot's own four roads; the wider street network arrives with the surroundings
  roads.add(boxOf([W, S - 7.5, E, S + 7.5], -0.3, -0.22), C.asphalt).add(boxOf([W, N - 5.5, E, N + 5.5], -0.3, -0.21), C.asphalt).add(boxOf([E - 7.5, S - 7.5, E + 7.5, N + 5.5], -0.3, -0.2), C.asphalt).add(boxOf([W - 5.5, S - 7.5, W + 5.5, N + 5.5], -0.3, -0.19), C.asphalt);
  for (let a = W + 10; a < E - 12; a += 8) roads.add(boxOf([a, S - 0.08, a + 3, S + 0.08], -0.2, -0.17), "#d9d4c6").add(boxOf([a, N - 0.07, a + 3, N + 0.07], -0.2, -0.17), "#d9d4c6");
  for (let a = S + 11; a < N - 9; a += 8) roads.add(boxOf([E - 0.08, a, E + 0.08, a + 3], -0.2, -0.16), "#d9d4c6").add(boxOf([W - 0.07, a, W + 0.07, a + 3], -0.2, -0.16), "#d9d4c6");
  add(roads.build(), M.opaque);
  add(extrude([offset(plans.ground.site, 0.6)], -0.3, -0.08), M.paver); add(extrude([plans.ground.site], -0.08, 0), M.paver);
  [[-34, S + 3.4, 0], [18, S - 3.5, Math.PI], [E + 3.4, 8, Math.PI / 2], [E - 3.4, -8, -Math.PI / 2], [-20, N + 2.6, Math.PI], [26, N - 2.6, 0], [W - 2.6, 2, -Math.PI / 2]].forEach(([x, y, a], i) => car(p, x, y, a, i, 4.2, -0.2));
  for (let i = 0; i < 5; i++) car(p, -9 + i * 6.3, -20, Math.PI / 2, i + 2, 4, 0);
  const cars = add(p.build(), M.soft); cars.castShadow = true;
  const spots: [number, number, number][] = []; // frontage planting is illustrative
  for (let x = -12; x < 21; x += 6.3) spots.push([x, -21, 0.42]);
  for (let y = -12; y < 16; y += 6) spots.push([25.1, y, 0.42]);
  [0, 1, 2].forEach((k) => {
    const t = new Parts(); tree(t, 0, 0, 2.6 + k * 0.4, 0, k);
    const mine = spots.filter((_, i) => i % 3 === k), inst = new THREE.InstancedMesh(t.build(), M.crown, mine.length), o = new THREE.Object3D();
    mine.forEach(([x, y, s], i) => { o.position.set(x, -0.3, -y); o.rotation.y = i * 1.7; o.scale.setScalar(s * 1.15); o.updateMatrix(); inst.setMatrixAt(i, o.matrix); });
    inst.castShadow = true; g.add(inst);
  });
  return g;
}

export function buildExterior(M: Materials): Exterior {
  const floors: THREE.Group[] = [], picks: THREE.Mesh[] = [], homes: Exterior["homes"] = [];
  const shell = { typical: towerShell(plans.typical, 3.15), refuge: towerShell(plans.refuge, 3.15) };
  const add = (g: THREE.Group, geo: G, mat: THREE.Material, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
  const east = Math.max(...outline.map((q) => q[0])), west = Math.min(...outline.map((q) => q[0])), CUT = 6.3;
  const north = outline.filter((q) => q[1] > CUT), k = north.findIndex((q, i) => q[0] > 15 && north[(i + north.length - 1) % north.length][0] < 0);
  const upper: Ring = [[east, CUT], ...(k > 0 ? [...north.slice(k), ...north.slice(0, k)] : north), [west, CUT]];
  const slabRing = offset(outline, 0.42);

  levels.forEach((l) => {
    let g = new THREE.Group();
    if (l.category === "ground") g = groundLevel(M, l.height);
    else if (l.category === "parking") {
      cladding(g, M, outline, l.index === 1 ? 0.25 : 0, l.height, true, l.index === 1);
      if (l.index <= 2) add(g, new Parts().add(extrude([slabRing], -0.2, 0.25), C.ledge).add(ribbon(offset(outline, 0.435), 0, 0.055, true), C.slate).build(), M.opaque);
      if (l.index === 2) for (const s of [1, -1]) { const t = sign(M, 1.85, 0.22); t.position.set(0, 1.95, s * 18.25); if (s < 0) t.rotation.y = Math.PI; g.add(t); }
    } else if (l.category === "amenity") {
      amenityDeck(3.5).forEach((x) => add(g, x.geometry, M[x.material] as THREE.Material, x.cast));
      cladding(g, M, upper, 0.25, l.height - 0.5, false, true);
      const p = new Parts().add(extrude([slabRing], -0.3, -0.02), C.ledge); band(p, upper, -0.2, 0.25, -0.1, 0.42, C.ledge); band(p, upper, l.height - 0.55, l.height - 0.1, -0.25, 0.42, C.ledge);
      plans.amenity.towerColumns.forEach((c) => p.add(extrude([c], 0, l.height), C.stone)); // carry the tower; left out of the open floor view
      add(g, p.build(), M.opaque);
    } else if (l.category === "terrace") {
      terraceFloor().forEach((x) => add(g, x.geometry, M[x.material] as THREE.Material));
      const p = new Parts();
      plans.typical.chajja.forEach((c) => p.add(extrude([c], -BAND, 0), C.chajja)); // closing projection above the 25th floor
      crown(g, p, M);
      add(g, p.build(), M.opaque);
      for (const [z, r] of [[-18.84, Math.PI], [2.91, 0]]) { const t = sign(M, 1.15, 0.12); t.position.set(0, 0.5, z); t.rotation.y = r; g.add(t); }
    } else {
      const plan = l.category === "refuge" ? plans.refuge : plans.typical, w = panes(plan, l.index);
      add(g, shell[l.category], M.opaque); add(g, w.lit, M.lit, false); add(g, w.dark, M.glass, false);
    }
    g.position.y = l.elevation; g.userData.index = l.index;
    g.traverse((o) => { if (o instanceof THREE.Mesh) { o.userData.mat = o.material; o.raycast = () => {}; } });
    floors.push(g);

    const residential = l.category === "typical" || l.category === "refuge" || l.category === "terrace";
    const pg = residential ? mergePlain([extrude([ringOf([-22.8, 6.2, 22.8, 18.6])], 0, 1), extrude([ringOf([-13.2, -2.7, 13.2, 6.2])], 0, 1)]) : extrude([offset(outline, 0.6)], 0, 1);
    const pick = new THREE.Mesh(pg, M.pick); pick.scale.y = l.index === 26 ? 6 : l.height; pick.userData.level = l.id;
    picks.push(pick);
  });

  const volume = new Map<string, G>();
  units.forEach((u) => {
    let geo = volume.get(u.model);
    if (!geo) volume.set(u.model, (geo = extrude([plans[levels[+u.level].category === "refuge" ? "refuge" : "typical"].units[u.suffix].poly], 0.1, 2.85)));
    const mesh = new THREE.Mesh(geo); mesh.raycast = () => {};
    homes.push({ bhk: u.bhk, mesh, level: +u.level });
  });
  return { floors, picks, site: siteGroup(M), homes };
}
