import * as THREE from "three";
import { car, tree } from "./interiors";
import { box, boxOf, cyl, hash, Parts } from "./kit";

const YELLOW = "#efb32c", BLUE = "#1f63ae", GREEN = "#2f8a4c", WHITE = "#f1efe9", RED = "#b8402f";
const NORTH = Math.PI, EAST = Math.PI / 2, WEST = -Math.PI / 2;
/** The plot between the two lanes, metres. Central Park Road runs along its north side. */
const PLOT = [-27, 35, 27, 78] as const;

function texture(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return map;
}
/** Flat sign with lettering. */
function sign(lines: string[], w: number, h: number, back: string, ink: string) {
  const H = Math.round((1024 * h) / w), family = getComputedStyle(document.body).fontFamily;
  const map = texture(1024, H, (x) => {
    x.fillStyle = back; x.fillRect(0, 0, 1024, H); x.fillStyle = ink; x.textAlign = "center"; x.textBaseline = "middle";
    const row = H / lines.length;
    lines.forEach((t, i) => { let px = row * 0.7; x.font = `600 ${px}px ${family}`; px *= Math.min(1, 900 / x.measureText(t).width); x.font = `600 ${px}px ${family}`; x.fillText(t, 512, row * (i + 0.54)); });
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.22 })); // stays readable in the evening view
  m.raycast = () => {};
  return m;
}
/** Block paving with the red zigzag bands and the white arrow circle seen at the entrances. */
function paving() {
  const [x0, y0, x1, y1] = PLOT, k = 20, W = (x1 - x0) * k, H = (y1 - y0) * k;
  const map = texture(W, H, (x) => {
    x.fillStyle = "#cdc5b9"; x.fillRect(0, 0, W, H);
    for (let i = 0; i < W / k; i++) for (let j = 0; j < H / k; j++) { x.fillStyle = `rgba(80,66,52,${hash(i, j) * 0.09})`; x.fillRect(i * k, j * k, k, k); }
    x.strokeStyle = "rgba(176,104,90,.5)"; x.lineWidth = 9;
    for (let v = -20; v < H + 40; v += 46) { x.beginPath(); for (let u = 0, i = 0; u <= W + 60; u += 60, i++) x.lineTo(u, v + (i % 2 ? 22 : 0)); x.stroke(); }
    const cx = (-21 - x0) * k, cy = (y1 - 66) * k; x.fillStyle = "#e9e5dc"; x.beginPath(); x.ellipse(cx, cy, 56, 56, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = "#6d6a66"; x.beginPath(); x.moveTo(cx, cy - 42); x.lineTo(cx + 26, cy - 6); x.lineTo(cx + 9, cy - 6); x.lineTo(cx + 9, cy + 40); x.lineTo(cx - 9, cy + 40); x.lineTo(cx - 9, cy - 6); x.lineTo(cx - 26, cy - 6); x.fill();
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, y1 - y0).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map }));
  m.position.set((x0 + x1) / 2, 0.08, -(y0 + y1) / 2); m.receiveShadow = true; m.raycast = () => {};
  return m;
}
/** Three-wheeler: dark hood, green body with a yellow band. */
export function rickshaw(p: Parts, x: number, y: number, turn: number) {
  const o = new Parts();
  o.add(box(2.4, 0.6, 1.25, 0, 0.62, 0, 0.12), GREEN).add(box(2.42, 0.16, 1.27, 0, 0.95, 0), "#e6c23a").add(box(1.75, 0.75, 1.2, -0.25, 1.4, 0, 0.2), "#24272a").add(box(0.08, 0.6, 1, 0.75, 1.35, 0), "#8fa7b0");
  for (const [a, b] of [[0.9, 0], [-0.75, 0.5], [-0.75, -0.5]]) o.add(cyl(0.24, 0.16, 0, 0, 0, 10).rotateX(Math.PI / 2).translate(a, 0.24, b), "#17191b");
  p.place(o, new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0.08, -y));
}

/** Bharat Petroleum with CNG across the lane, modelled from the client's two street photos. Position is from the map; sizes are judged by eye. */
export function fuelStation(body: THREE.Material) {
  const g = new THREE.Group(), p = new Parts(), [X0, Y0, X1] = PLOT;
  const put = (lines: string[], w: number, h: number, back: string, ink: string, x: number, y: number, z: number, turn: number) => { const m = sign(lines, w, h, back, ink); m.position.set(x, z, -y); m.rotation.y = turn; g.add(m); };
  g.add(paving());

  // Tall sheet fence behind and beside the station, open towards the road
  for (const [a, b, c, d] of [[X0, Y0, X1, Y0 + 0.15], [X1 - 0.15, Y0, X1, 66]]) p.add(boxOf([a, b, c, d], 0, 3.3), "#46536a");
  for (let x = X0 + 2; x < X1; x += 3) p.add(box(0.14, 3.4, 0.14, x, 1.7, -(Y0 + 0.25)), "#38435a");
  for (let y = Y0 + 3; y < 66; y += 3) p.add(box(0.14, 3.4, 0.14, X1 - 0.25, 1.7, -y), "#38435a");
  p.add(boxOf([X0, 48, X0 + 0.15, 68], 0, 2.2), "#2b74b8");

  // Canopy: white underside, blue fascia over a yellow wave, four columns that flare out at the top
  const [cx0, cy0, cx1, cy1] = [-19, 46.5, 2, 62.5], base = 5.6, top = 7.3, mx = (cx0 + cx1) / 2, my = (cy0 + cy1) / 2;
  p.add(boxOf([cx0, cy0, cx1, cy1], base, top), BLUE).add(boxOf([cx0 + 0.2, cy0 + 0.2, cx1 - 0.2, cy1 - 0.2], base - 0.08, base), WHITE).add(boxOf([cx0 + 0.4, cy0 + 0.4, cx1 - 0.4, cy1 - 0.4], top, top + 0.04), "#d3d1ca");
  for (const [w, x, y, turn] of [[cx1 - cx0, mx, cy1 + 0.05, NORTH], [cx1 - cx0, mx, cy0 - 0.05, 0], [cy1 - cy0, cx1 + 0.05, my, EAST], [cy1 - cy0, cx0 - 0.05, my, WEST]]) {
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0);
    for (let i = 0; i <= 28; i++) s.lineTo(w / 2 - (w * i) / 28, 0.62 + Math.sin((i / 28) * Math.PI * 2.6 + 0.6) * 0.24);
    p.add(new THREE.ShapeGeometry(s).rotateY(turn).translate(x, base, -y), YELLOW);
  }
  put(["Bharat Petroleum"], 7.2, 0.72, BLUE, "#ffffff", mx + 4, cy1 + 0.08, top - 0.42, NORTH); put(["Bharat Petroleum"], 7.2, 0.72, BLUE, "#ffffff", cx0 - 0.08, my, top - 0.42, WEST); put(["Bharat Petroleum"], 7.2, 0.72, BLUE, "#ffffff", cx1 + 0.08, my, top - 0.42, EAST);
  for (const x of [-13.6, -3.4]) {
    p.add(boxOf([x - 0.8, 48.6, x + 0.8, 60.4], 0.08, 0.28), "#dcd8cf");
    for (const y of [51, 58]) {
      p.add(new THREE.LatheGeometry([[0.5, 0], [0.46, 3.4], [0.62, 4.3], [1.05, 5], [1.9, 5.55]].map(([a, b]) => new THREE.Vector2(a, b)), 18).translate(x, 0, -y), WHITE);
      p.add(box(1.04, 0.95, 1.04, x, 2.5, -y), BLUE);
    }
    for (const y of [53, 56]) p.add(box(0.8, 1.85, 1.15, x, 1.2, -y), WHITE).add(box(0.84, 0.5, 1.2, x, 1.95, -y), BLUE).add(box(0.86, 0.4, 0.75, x, 1.45, -y), "#2c3238").add(box(0.86, 0.14, 1.2, x, 0.6, -y), YELLOW);
  }

  // Two-storey office to the right of the canopy, white with a yellow parapet
  const [ox0, oy0, ox1, oy1] = [-26, 37, -15.5, 45.5];
  p.add(boxOf([ox0, oy0, ox1, oy1], 0, 6.2), WHITE).add(boxOf([ox0 - 0.25, oy0 - 0.25, ox1 + 0.25, oy1 + 0.25], 6.2, 7), "#e3b84a").add(boxOf([ox0 + 0.3, oy0 + 0.3, ox1 - 0.3, oy1 - 0.3], 7, 7.04), "#cfcabd");
  for (const x of [-24, -20.75, -17.5]) { p.add(boxOf([x - 1, oy1, x + 1, oy1 + 0.08], 3.9, 5.6), "#e8e5dc").add(boxOf([x - 0.85, oy1 + 0.05, x + 0.85, oy1 + 0.12], 4.05, 5.45), "#2a6bab"); }
  for (const y of [39.5, 43]) p.add(boxOf([ox1, y - 0.95, ox1 + 0.08, y + 0.95], 3.9, 5.6), "#e8e5dc").add(boxOf([ox1 + 0.05, y - 0.8, ox1 + 0.12, y + 0.8], 4.05, 5.45), "#2a6bab");
  p.add(boxOf([-19.4, oy1, -17, oy1 + 0.1], 0.08, 2.7), "#34434d").add(boxOf([-24.8, oy1, -21.4, oy1 + 0.1], 1, 2.6), "#5b7482");

  // CNG unit on the left: red cabin, sheet awning, yellow cylinder rack on the roof, green board and blue railing
  p.add(boxOf([13, 37, 21, 42], 0.08, 3.1), RED).add(boxOf([12, 36.5, 22, 44.2], 3.1, 3.3), "#d9d4c8").add(boxOf([14.2, 42, 16.4, 42.08], 0.1, 2.5), "#3b2a26").add(boxOf([17.6, 42, 20, 42.08], 1.1, 2.4), "#5b7482");
  for (const x of [12.3, 21.7]) p.add(cyl(0.07, 3.1, x, 1.6, -44, 8), "#8a8f94");
  for (const x of [14, 17, 20]) for (const y of [37.6, 41.2]) p.add(box(0.16, 2.6, 0.16, x, 4.6, -y), "#dda41f");
  for (const h of [3.45, 4.6, 5.8]) for (const y of [37.6, 41.2]) p.add(box(6.2, 0.16, 0.16, 17, h, -y), "#dda41f");
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) p.add(new THREE.CylinderGeometry(0.32, 0.32, 5.6, 10).rotateZ(Math.PI / 2).translate(17, 3.8 + i * 0.75, -(38 + j * 0.95)), "#c98f1c");
  for (let x = 10; x <= 24.4; x += 1.2) p.add(cyl(0.05, 1.5, x, 0.8, -47, 6), "#3f7fb8"); for (const h of [0.5, 1.5]) p.add(boxOf([10, 46.97, 24.4, 47.03], h, h + 0.08), "#3f7fb8");
  put(["CNG"], 4.4, 1.7, GREEN, "#ffffff", 19, 47.2, 1.35, NORTH); p.add(boxOf([16.7, 47.02, 21.3, 47.14], 0.4, 2.3), WHITE);
  p.add(boxOf([9.2, 51, 10.8, 56], 0.08, 0.28), "#dcd8cf").add(box(0.8, 1.9, 1.2, 10, 1.2, -53.5), WHITE).add(box(0.84, 0.6, 1.24, 10, 1.9, -53.5), GREEN);

  // Planted island along the road, between the way in and the way out
  p.add(boxOf([-13, 70.5, 8, 76.5], 0, 0.95), "#5d93a8").add(boxOf([-12.7, 70.8, 7.7, 76.2], 0.95, 1), "#6b5a44");
  for (let i = 0; i < 44; i++) { const r = 0.55 + hash(i, 2) * 0.6; p.add(new THREE.IcosahedronGeometry(r, 0).translate(-12 + hash(i, 5) * 19, 1.1 + r * 0.35, -(71.4 + hash(i, 9) * 4.2)), ["#4c7a3b", "#5f8f47", "#3f6b35"][i % 3]); }
  for (const [x, y, r] of [[5.5, 75, 1.7], [-3.5, 75.4, 1.2], [-11, 75, 1.4]]) { p.add(cyl(0.12, 4.2, x, 2.8, -y, 7), "#7a6552"); tree(p, x, y, r, 3.2, 1); }
  p.add(cyl(0.11, 9.5, -7.5, 4.75, -76.9, 8), "#9aa0a3").add(box(0.16, 0.14, 1.9, -7.5, 9.5, 77.8 * -1), "#9aa0a3");

  // Tall sign at the far entrance, and the air and pump point beside it
  p.add(boxOf([-26.2, 71.6, -21.8, 74.4], 0, 0.8), "#5d93a8").add(boxOf([-25.3, 72.6, -22.7, 73.4], 0.8, 9.2), WHITE);
  const head = new THREE.Shape([[-1.3, 0], [1.3, 0], [2, 2.3], [-2, 2.3]].map(([a, b]) => new THREE.Vector2(a, b))); p.add(new THREE.ExtrudeGeometry(head, { depth: 0.8, bevelEnabled: false }).translate(-24, 7.7, -73.4), WHITE);
  for (const [turn, y] of [[NORTH, 73.43], [0, 72.57]]) {
    put(["भारत", "पेट्रोलियम"], 2.4, 1.05, YELLOW, "#1d3f73", -24, y, 7.35, turn); put(["Petrol", "Diesel", "CNG"], 2.4, 3, BLUE, "#ffffff", -24, y, 5.2, turn); p.add(box(2.4, 2.6, 0.02, -24, 2.3, -y), BLUE).add(box(2.4, 0.16, 0.03, -24, 3.62, -y), YELLOW);
    p.add(new THREE.CylinderGeometry(0.85, 0.85, 0.06, 28).rotateX(Math.PI / 2).translate(-24, 8.95, -y), YELLOW).add(new THREE.CylinderGeometry(0.66, 0.66, 0.1, 28).rotateX(Math.PI / 2).translate(-24, 8.95, -y), BLUE);
  }
  p.add(boxOf([-26, 66.2, -23, 68.6], 2.6, 2.8), BLUE).add(cyl(0.08, 2.6, -25.7, 1.3, -67.4, 8), "#8a8f94").add(cyl(0.08, 2.6, -23.3, 1.3, -67.4, 8), "#8a8f94").add(box(0.9, 1.7, 0.7, -24.5, 0.95, -67.4), WHITE).add(box(0.92, 0.5, 0.72, -24.5, 1.5, -67.4), GREEN);

  // Vehicles queueing as in the photos
  for (const [x, y, a, k, L] of [[-11.2, 55.5, Math.PI / 2, 0, 4.1], [-1, 54, Math.PI / 2, 3, 4.3], [-16, 53, Math.PI / 2, 1, 4], [-5.9, 57, Math.PI / 2, 2, 4], [2.6, 65.4, 0.35, 0, 4.1], [13, 70, 0.5, 4, 4.2]]) car(p, x, y, a, k, L, 0.08);
  rickshaw(p, 12.2, 53.6, Math.PI / 2); rickshaw(p, 12.2, 57.4, Math.PI / 2); rickshaw(p, -20.5, 58, Math.PI / 2);
  const m = new THREE.Mesh(p.build(), body); m.castShadow = m.receiveShadow = true; m.raycast = () => {}; g.add(m);
  g.position.y = -0.3;
  return g;
}
