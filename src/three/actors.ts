import * as THREE from "three";
import type { Ring } from "@/lib/plans";
import { airliner } from "./airliner";
import { car } from "./interiors";
import { box, Parts } from "./kit";
import type { Materials } from "./materials";
import { facing } from "./metro";
import { pointAt, trackOf } from "./metroRun";
import { carAt, LEAVE, planeAt, RUNWAY, TOUCH } from "./shots";

/** Things that move only while the drone film shows them. `place` puts one where it is t seconds into its shot. */
export interface Actor { group: THREE.Group; place: (t: number, seconds: number) => void }
export const actor = (group: THREE.Group, place: Actor["place"]): Actor => { group.visible = false; group.traverse((o) => { o.raycast = () => {}; }); return { group, place }; };

/** Soft round blot, used for shadows on the ground and for tyre smoke. */
let blot: THREE.CanvasTexture | null = null;
export function soft() {
  if (blot) return blot;
  const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d")!, g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.55, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (blot = new THREE.CanvasTexture(c));
}
export const shade = (w: number, l: number, opacity: number) => new THREE.Mesh(new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: soft(), color: "#10161a", transparent: true, opacity, depthWrite: false }));

/** An airliner touching down on the main runway, with smoke from its tyres. An invented livery, not any airline's. */
export function landingPlane(M: { roof: THREE.Material }): Actor {
  const g = new THREE.Group(), jet = new THREE.Mesh(airliner("#0f6b57", true).build(), M.roof), under = shade(44, 48, 0.5), puffs: THREE.Sprite[] = [], SIZE = 1.15;
  jet.scale.setScalar(SIZE); jet.rotation.order = "YXZ"; g.add(jet, under);
  for (let i = 0; i < 44; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft(), color: "#eef0ef", transparent: true, depthWrite: false })); puffs.push(s); g.add(s); }
  const [x0, y0, x1, y1] = RUNWAY, turn = Math.atan2(-(x1 - x0), y1 - y0), p = new THREE.Vector3(), q = new THREE.Vector3();
  return actor(g, (t) => {
    const pitch = planeAt(t, p); jet.position.copy(p); jet.rotation.set(pitch, turn, 0); under.position.set(p.x, -0.22, p.z); under.rotation.y = turn; under.scale.setScalar(1 + p.y * 0.01); (under.material as THREE.MeshBasicMaterial).opacity = 0.5 / (1 + p.y * 0.12);
    puffs.forEach((s, i) => { // each puff is left behind where the wheels first rub the runway, then spreads and thins out
      const born = TOUCH + (i >> 1) * 0.022, age = t - born; s.visible = age > 0 && age < 3.2; if (!s.visible) return;
      planeAt(born, q); const side = (i % 2 ? 1 : -1) * 3.35; s.position.set(q.x + Math.cos(turn) * side, 0.9 + age * 1.3, q.z - Math.sin(turn) * side); s.scale.setScalar(3 + age * 5.2); s.material.opacity = 0.42 * (1 - age / 3.2) ** 1.4;
    });
  });
}

const LONG = 20.6, GAP = 0.7, COACHES = 12, HALF = 1.48, FLOOR = -0.24; // the rails are painted on the ground
/** One coach of the air-conditioned local: silver, blue and red, with closed doors. Front end at z = 0, running back along -z. */
function localCoach(cab: boolean) {
  const p = new Parts(), pane = new Parts(), body = "#d5dadd", mid = -LONG / 2;
  const side = (z0: number, z1: number, h0: number, h1: number, c: string, out: number, to = p) => { for (const s of [-1, 1]) to.add(box(0.06, h1 - h0, z1 - z0, s * (HALF + out), (h0 + h1) / 2, -(z0 + z1) / 2), c); };
  const nose = cab ? 1.5 : 0; p.add(box(2 * HALF, 2.75, LONG - nose, 0, 2.5, -(LONG + nose) / 2, 0.12), body).add(box(2 * HALF - 0.5, 0.28, LONG - 1 - nose, 0, 3.95, mid - nose / 2), "#9aa2a7").add(box(2.3, 0.75, LONG - 1.2, 0, 0.75, mid), "#34393d");
  if (cab) { // raked front with a wide windscreen
    const wedge = new THREE.ExtrudeGeometry(new THREE.Shape([[0, 1.1], [0, 1.9], [1.15, 3.7], [1.55, 3.87], [1.55, 1.1]].map(([z, y]) => new THREE.Vector2(z, y))), { depth: 2 * HALF, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-HALF, 0, 0); p.add(wedge, "#1f4e8c");
    const lean = Math.atan2(1.15, 1.8); pane.add(new THREE.BoxGeometry(2.5, 1.65, 0.06).rotateX(-lean).translate(0, 2.84, -0.56), "#fff"); p.add(box(2 * HALF, 0.28, 0.1, 0, 1.45, 0), "#d8432f"); for (const x of [-1, 1]) pane.add(box(0.42, 0.22, 0.12, x, 1.78, 0.02), "#fff");
  }
  side(nose, LONG, 1.12, 1.62, "#1f4e8c", 0.01); side(nose, LONG, 1.68, 1.8, "#d8432f", 0.01); side(nose, LONG, 3.52, 3.7, "#1f4e8c", 0.01);
  for (const z of [4.1, 8.3, 12.5, 16.7]) { side(z - 0.72, z + 0.72, 1.18, 3.42, "#b9c0c4", 0.03); for (const k of [-0.36, 0.36]) side(z + k - 0.2, z + k + 0.2, 2.2, 3.1, "#fff", 0.05, pane); side(z - 0.02, z + 0.02, 1.18, 3.42, "#5a6267", 0.06); }
  for (const z of [2.25, 6.2, 10.4, 14.6, 18.65]) side(z - 1.05, z + 1.05, 2.2, 3.1, "#fff", 0.03, pane);
  for (const z of [3.2, LONG - 3.2]) p.add(box(2.2, 0.55, 3, 0, 0.42, -z), "#222629"); for (const z of [6, 14]) p.add(box(2.2, 0.35, 4.2, 0, 4.2, -z), "#8b9398");
  return [p.build(), pane.build()] as const;
}
/** The AC local leaving Kharghar station towards Belapur, on the track nearest the ticket hall. */
export function localTrain(track: Ring, at: number[], turn: number, M: Materials): Actor {
  const g = new THREE.Group(), line = trackOf(track), kinds = [localCoach(true), localCoach(false)], c = Math.cos(turn), n = Math.sin(turn), turned = new THREE.Matrix4().makeRotationY(Math.PI);
  const cars = Array.from({ length: COACHES }, (_, i) => { const o = new THREE.Group(), [body, glass] = kinds[i === 0 || i === COACHES - 1 ? 0 : 1]; o.add(new THREE.Mesh(body, M.roof), new THREE.Mesh(glass, M.pane)); o.matrixAutoUpdate = false; g.add(o); return o; });
  let wait = 0; for (let d = 0; d < line.far[line.far.length - 1]; d += 1) { const [x, y] = pointAt(line, d); if ((x - at[0]) * c + (y - at[1]) * n < -122 && Math.hypot(x - at[0], y - at[1]) < 200) { wait = d; break; } } // nose just inside the roof
  return actor(g, (t) => {
    const go = Math.max(0, t - LEAVE), head = wait + 0.9 * go * go;
    cars.forEach((o, i) => { const nose = head - i * (LONG + GAP), a = pointAt(line, nose), b = pointAt(line, nose - LONG); o.matrix.copy(i === COACHES - 1 ? facing(b, a, FLOOR).multiply(turned) : facing(a, [2 * a[0] - b[0], 2 * a[1] - b[1]], FLOOR)); });
  });
}

/** The car that comes home: in from the road, up the ramp and into a free bay. */
export function homeCar(M: Materials): Actor {
  const g = new THREE.Group(), p = new Parts(); car(p, 0, 0, 0, 0, 4.2); for (const z of [-0.6, 0.6]) p.add(box(0.06, 0.16, 0.36, -2.1, 0.68, z), "#c5281f").add(box(0.06, 0.16, 0.34, 2.1, 0.64, z), "#fff6dc"); p.add(box(0.05, 0.16, 0.6, -2.11, 0.45, 0), "#f4f1e6");
  const body = new THREE.Mesh(p.build(), M.soft), under = shade(5.6, 2.9, 0.55), a = new THREE.Vector3(), b = new THREE.Vector3(); under.position.y = 0.03; g.add(body, under); g.rotation.order = "YZX";
  return actor(g, (t, seconds) => { carAt(t / seconds, a, b); g.position.copy(a); g.rotation.set(0, Math.atan2(-b.z, b.x), Math.atan2(b.y, Math.hypot(b.x, b.z))); });
}
