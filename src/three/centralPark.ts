import * as THREE from "three";
import { box, cyl, hash, Parts } from "./kit";

/** Central Park (Sector 23), traced from the client's satellite photo by tools/osm. Points are flat [x, y, ...] site metres. */
export interface ParkData { scrub_area: number[][]; parking: number[][]; soil: number[][]; lawn: number[][]; plaza: number[][]; kiosks: number[][]; hall: number[]; fountain: number[]; round: number[]; play: number[]; turn: number; trees: [number, number][]; scrub: [number, number][]; trails: number[][] }

export const PARK_GROUND: [keyof ParkData, string][] = [["scrub_area", "#5f8745"], ["lawn", "#86ad5c"], ["soil", "#b7a37c"], ["parking", "#99918a"], ["plaza", "#e3d8c0"]];

const RAD = Math.PI / 180;
/** Curved block around the origin, angles in degrees. */
function arc(r0: number, r1: number, a0: number, a1: number, h0: number, h1: number) {
  const s = new THREE.Shape(), full = a1 - a0 >= 360;
  if (full) { s.absarc(0, 0, r1, 0, Math.PI * 2, false); if (r0) s.holes.push(new THREE.Path().absarc(0, 0, r0, 0, Math.PI * 2, true)); }
  else { s.absarc(0, 0, r1, a0 * RAD, a1 * RAD, false); s.absarc(0, 0, r0, a1 * RAD, a0 * RAD, true); }
  return new THREE.ExtrudeGeometry(s, { depth: h1 - h0, bevelEnabled: false, curveSegments: full ? 28 : 22 }).rotateX(-Math.PI / 2).translate(0, h0, 0);
}

/** Entrance hall, plaza, fountain and the small pavilions. Outlines follow the photo; heights are judged by eye. */
export function parkStructures(d: ParkData) {
  const p = new Parts(), white = "#eef0ee", stone = "#d9ccb3", water = "#7fb2c4";
  const place = (o: Parts, [x, y]: number[], turn = 0) => p.place(o, new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, -y));

  // Crescent entrance hall around its own garden court
  const hall = new Parts();
  hall.add(arc(0, 24, 0, 360, -0.05, 0.05), "#7da356").add(arc(24, 33, -72, 72, -0.05, 0.3), "#8a6a58");
  hall.add(arc(33.5, 44.5, -60, 60, 0, 5.4), "#e6dfd1").add(arc(32, 46.5, -63, 63, 5.4, 6.2), "#cfe0e6").add(arc(37, 41, -50, 50, 6.2, 6.9), white);
  for (let a = -56; a <= 56; a += 8) hall.add(box(0.12, 3.2, 3.6, 44.6, 2, 0).rotateY(a * RAD), "#56717d").add(cyl(0.28, 5.4, 45.8, 2.7, 0, 8).rotateY((a + 4) * RAD), white);
  place(hall, d.hall, d.turn * RAD);

  // Fountain with its two rings of planters
  const f = new Parts();
  f.add(arc(4.6, 5.4, 0, 360, 0, 0.8), stone).add(arc(0, 4.6, 0, 360, 0, 0.5), water).add(cyl(0.9, 1.7, 0, 0.85, 0, 14, 0.5), stone).add(cyl(1.8, 0.2, 0, 1.75, 0, 16), stone);
  for (const [r, n] of [[13.5, 14], [18.5, 18]]) for (let i = 0; i < n; i++) f.add(arc(r, r + 2.2, (i * 360) / n, ((i + 0.62) * 360) / n, 0, 0.5), stone).add(arc(r + 0.25, r + 1.95, ((i + 0.05) * 360) / n, ((i + 0.57) * 360) / n, 0.5, 1.2), "#4c7a3b");
  place(f, d.fountain);

  // Round feature where the plaza meets the park walks, and the play area
  place(new Parts().add(arc(0, 9, 0, 360, -0.05, 0.12), "#8fa06a").add(arc(5.2, 5.9, 0, 360, 0, 0.7), white).add(arc(0, 5.2, 0, 360, 0, 0.35), "#b9c7cc").add(cyl(1.6, 1.4, 0, 0.7, 0, 16), white), d.round);
  place(new Parts().add(arc(0, 8.5, 0, 360, -0.05, 0.1), "#cf7a5c").add(box(2.4, 2.2, 2.4, -2.5, 1.2, 1), "#e0b340").add(box(3.4, 0.2, 1, 1.2, 1.2, 1).rotateZ(-0.25), "#c8503e").add(box(0.14, 2.4, 3.4, 3, 1.2, -2.5), "#3f7fb8"), d.play);

  // Pavilions: open sides, white posts, conical roof
  d.kiosks.forEach((at, i) => {
    const k = new Parts(), r = 3.6 + (i % 3) * 0.5; k.add(cyl(r + 0.6, 0.35, 0, 0.17, 0, 20), stone).add(cyl(r + 0.8, 1.7, 0, 4.1, 0, 16, 0.25), white).add(cyl(r + 0.85, 0.2, 0, 3.2, 0, 16), "#c9bfae");
    for (let j = 0; j < 8; j++) k.add(cyl(0.13, 3, Math.cos((j * Math.PI) / 4) * r, 1.6, Math.sin((j * Math.PI) / 4) * r, 6), white);
    place(k, at);
  });
  return p.build();
}

/** Trees and rough scrub, planted where the photo shows them. Instanced, so thousands stay cheap. */
export function parkPlanting(d: ParkData, crown: THREE.Material) {
  const g = new THREE.Group(), O = new THREE.Object3D(), blob = (r: number, x: number, y: number, z: number) => new THREE.IcosahedronGeometry(r, 0).translate(x, y, z);
  const plant = (geo: THREE.BufferGeometry, l: [number, number][], min: number, vary: number, squash = 1) => {
    const m = new THREE.InstancedMesh(geo, crown, l.length);
    l.forEach(([x, y], i) => { const s = min + hash(x, y) * vary; O.position.set(x, -0.3, -y); O.rotation.y = hash(y, x) * 6.3; O.scale.set(s, s * squash * (0.88 + hash(i, 4) * 0.3), s); O.updateMatrix(); m.setMatrixAt(i, O.matrix); });
    m.raycast = () => {}; g.add(m);
  };
  const pick = <T,>(l: T[], n: number, k: number) => l.filter((_, i) => i % n === k);
  [["#3a6433", "#4a773b"], ["#446f38", "#558443"], ["#335a32", "#41703a"], ["#52793a", "#648f48"]].forEach(([a, b], k) => plant(new Parts().add(cyl(0.22, 2.6, 0, 1.3, 0, 5), "#6a5140").add(blob(2.9, 0, 4.2, 0), a).add(blob(2.1, 1.3, 5.6, 0.7), b).build(), pick(d.trees, 4, k), 0.95, 0.5));
  ["#567f3e", "#648d47"].forEach((c, k) => plant(new Parts().add(blob(2.3, 0, 0.5, 0), c).add(blob(1.6, 2.3, 0.4, 1.2), c).build(), pick(d.scrub, 2, k), 0.9, 0.6, 0.7));
  return g;
}
