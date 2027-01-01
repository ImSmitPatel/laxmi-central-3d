import * as THREE from "three";
import { actor, shade, soft, type Actor } from "./actors";
import { box, cyl, Parts } from "./kit";
import type { Materials } from "./materials";
import type { ShotId } from "./shots";

/** People for the drone film. Each is a jointed figure drawn from stretched capsules, so a whole crowd costs two draw calls. */
interface Who { h: number; skin: string; hair: string; top: string; legs: string; shoes: string; long?: boolean; sleeves?: boolean; locks?: boolean }
/** An arm: swing forward (0 hangs down, π points up), out to the side, bend of the elbow. A leg: swing forward, bend of the knee, out. */
type Limb = [number, number, number];
interface Pose { x: number; y: number; face: number; base?: number; up?: number; hip?: number; lean?: number; pitch?: number; roll?: number; la: Limb; ra: Limb; ll: Limb; rl: Limb }
type V = THREE.Vector3;
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), { PI, sin, cos, max, abs, hypot, atan2, exp } = Math, mix = THREE.MathUtils.lerp, ease = (t: number, a: number, b: number) => THREE.MathUtils.smoothstep(t, a, b);

class Crowd {
  group = new THREE.Group(); private b: THREE.InstancedMesh; private o: THREE.InstancedMesh; private s: THREE.InstancedMesh; private n = [0, 0, 0]; private done = [0, 0, 0]; private m = new THREE.Matrix4(); private c = new THREE.Color();
  constructor(count: number, private extra = 0) {
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.85 }), dark = shade(1, 1, 0.42);
    this.b = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.5, 4, 3, 8), mat, count * 16 + extra); this.o = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), mat, count * 4 + extra); this.s = new THREE.InstancedMesh(dark.geometry, dark.material, count + extra);
    for (const x of [this.b, this.o, this.s]) { x.frustumCulled = false; this.group.add(x); }
  }
  begin() { this.n = [0, 0, 0]; }
  end() { [this.b, this.o, this.s].forEach((x, i) => { x.count = this.n[i]; x.instanceMatrix.needsUpdate = true; if (this.n[i] > this.done[i]) { this.done[i] = this.n[i]; if (x.instanceColor) x.instanceColor.needsUpdate = true; } }); }
  private put(k: 0 | 1 | 2, mesh: THREE.InstancedMesh, color?: string) { const i = this.n[k]++; mesh.setMatrixAt(i, this.m); if (color && i >= this.done[k]) mesh.setColorAt(i, this.c.set(color)); }
  /** A limb from a to b, `r` thick, or `r` wide across `side` and `d` deep. */
  bone(a: V, b: V, r: number, color: string, side = v(1, 0, 0), d = r) {
    const y = b.clone().sub(a), L = y.length(); y.divideScalar(L || 1); const z = side.clone().cross(y); if (z.lengthSq() < 1e-4) z.set(y.y, -y.x, 0); z.normalize(); const x = y.clone().cross(z);
    this.m.makeBasis(x.multiplyScalar(2 * r), y.multiplyScalar((L + 2 * Math.min(r, d)) / 5), z.multiplyScalar(2 * d)).setPosition((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); this.put(0, this.b, color);
  }
  ball(p: V, r: number, color: string, tall = 1) { this.m.makeScale(r, r * tall, r).setPosition(p); this.put(1, this.o, color); }
  shadow(x: number, h: number, z: number, w: number) { this.m.makeScale(w, 1, w).setPosition(x, h, z); this.put(2, this.s); }
  person(w: Who, p: Pose) {
    const k = w.h / 1.75, base = p.base ?? 0, T = 0.43 * k, S = 0.43 * k, drop = (l: Limb) => (T * cos(l[0]) + S * cos(l[0] - l[1])) * cos(l[2]), hip = p.hip ?? max(drop(p.ll), drop(p.rl)) + 0.07 * k + (p.up ?? 0);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.pitch ?? 0, p.face + PI / 2, 0, "YXZ")).multiply(new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), p.roll ?? 0)), bend = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), p.lean ?? 0));
    const c = v(p.x, base + hip, -p.y), at = (x: number, y: number, z: number, r = bend) => v(x * k, y * k, z * k).applyQuaternion(r).add(c), side = v(1, 0, 0).applyQuaternion(bend), low = v(1, 0, 0).applyQuaternion(q);
    this.bone(at(0, 0.02, 0, q), at(0, 0.12, 0), 0.155 * k, w.legs, low, 0.11 * k); this.bone(at(0, 0.2, 0), at(0, 0.42, 0.01), 0.175 * k, w.top, side, 0.11 * k); this.bone(at(0, 0.48, 0), at(0, 0.6, 0.01), 0.052 * k, w.skin);
    const R = (0.112 + 0.022 * max(0, 1.75 - w.h)) * 1.02, head = at(0, 0.6, 0.02).add(v(0, R * 0.95, 0).applyQuaternion(bend)), back = (y: number, z: number) => head.clone().add(v(0, y * R, z * R).applyQuaternion(bend));
    this.ball(head, R, w.skin, 1.08); this.ball(back(0.22, -0.2), R * 1.03, w.hair, 1); if (w.locks) this.bone(back(-0.1, -0.85), back(-1.5, -1.05), R * 0.42, w.hair, side);
    for (const s of [1, -1]) {
      const [sw, out, el] = s > 0 ? p.la : p.ra, dir = (a: number, o: number, r: THREE.Quaternion) => v(s * sin(o), -cos(o) * cos(a), cos(o) * sin(a)).applyQuaternion(r), sh = at(s * 0.2, 0.47, 0), e = sh.clone().addScaledVector(dir(sw, out + 0.1, bend), 0.28 * k), h = e.clone().addScaledVector(dir(sw + el, out * 0.7, bend), 0.27 * k);
      this.bone(sh, e, 0.05 * k, w.sleeves === false ? w.skin : w.top); this.bone(e, h, 0.038 * k, w.skin);
      const [ls, kn, lo] = s > 0 ? p.ll : p.rl, t = at(s * 0.09, 0, 0, q), n = t.clone().addScaledVector(dir(ls, lo, q), T), a = n.clone().addScaledVector(dir(ls - kn, lo, q), S), toe = a.clone().addScaledVector(dir(ls - kn + PI / 2, lo, q), 0.14 * k);
      this.bone(t, n, 0.075 * k, w.legs); this.bone(n, a, 0.052 * k, w.long ? w.legs : w.skin); this.bone(a, toe, 0.045 * k, w.shoes);
    }
    if (p.hip === undefined) this.shadow(p.x, base + 0.02, -p.y, 1.1 * k);
  }
}

// Ways of moving
const STAND: Pick<Pose, "la" | "ra" | "ll" | "rl"> = { la: [0.05, 0.12, 0.2], ra: [0.05, 0.12, 0.2], ll: [0.03, 0.05, 0.06], rl: [-0.02, 0.03, 0.06] };
/** Running (k = 1) down to walking (k = 0.45); `ph` turns once every two steps. */
const gait = (ph: number, k = 1) => { const leg = (a: number): Limb => [sin(a) * 0.72 * k + 0.12 * k, 0.12 + max(0, cos(a)) * 1.25 * k, 0.02], arm = (a: number): Limb => [sin(a) * 0.85 * k, 0.12, 0.25 + 1.1 * (k - 0.35)]; return { ll: leg(ph), rl: leg(ph + PI), la: arm(ph + PI), ra: arm(ph), lean: 0.16 * (k - 0.35), up: abs(cos(ph)) * 0.05 * k }; };
const chat = (t: number, i: number): Omit<Pose, "x" | "y" | "face"> => ({ ...STAND, ra: [0.5 + 0.25 * sin(t * 2.1 + i), 0.15, 1.1 + 0.3 * sin(t * 3 + i * 2)], lean: 0.03 * sin(t + i) });
const SKIN = ["#b98158", "#a46f49", "#8d5b3a", "#c48f66"], HAIR = ["#1d1714", "#2a1f19", "#15110f"], TOPS = ["#e2574c", "#f0b429", "#2f80c2", "#3da35d", "#8e5bb5", "#f4f1ea", "#ef7f3c", "#1fa3a3"], LEGS = ["#2b3a55", "#4a4f57", "#6b4f3a", "#1f2a38"];
const who = (i: number, h: number, more: Partial<Who> = {}): Who => ({ h: h * (1 + 0.05 * sin(i * 7.3)), skin: SKIN[(i * 3) % 4], hair: HAIR[i % 3], top: TOPS[(i * 5) % 8], legs: LEGS[(i * 3) % 4], shoes: i % 2 ? "#f2f2ee" : "#333a41", locks: i % 2 === 1, ...more });
/** A ball thrown from a to b (x east, height, -north) in `T` seconds, `t` seconds after it left. */
const lob = (a: V, b: V, T: number, t: number) => { const k = t / T, p = a.clone().lerp(b, k); p.y += 4.9 * t * (T - t); return p; };
const near = (t: number, at: number, w: number) => exp(-(((t - at) / w) ** 2));

/** Children on the big lawn west of the amphitheatre. */
function park(): Actor {
  const c = new Crowd(17, 20), G = -0.3, kids = Array.from({ length: 13 }, (_, i) => who(i, 1.24 + (i % 4) * 0.05)), grown = [who(21, 1.72, { long: true, top: "#dfe7ee" }), who(23, 1.62, { long: true, top: "#b8435a", legs: "#38324a" }), who(25, 1.6, { long: true, top: "#e0a23c", legs: "#3a4a3e" })];
  const kite = new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([v(0, 0.9, 0), v(-0.62, 0.15, 0), v(0, 0.15, -0.16), v(0, 0.9, 0), v(0, 0.15, -0.16), v(0.62, 0.15, 0), v(-0.62, 0.15, 0), v(0, -0.95, 0), v(0, 0.15, -0.16), v(0, 0.15, -0.16), v(0, -0.95, 0), v(0.62, 0.15, 0)]), new THREE.MeshBasicMaterial({ color: "#e8453c", side: THREE.DoubleSide })); c.group.add(kite); kite.scale.setScalar(1.5);
  c.group.position.set(11, 0, 6); // the whole party, moved to the grass at the foot of the amphitheatre
  const TRI = [[-1369.5, 611], [-1364.3, 613.6], [-1368.6, 616.4]];
  return actor(c.group, (t) => {
    c.begin();
    for (let i = 0; i < 5; i++) { const a = t * 0.85 + (i * 2 * PI) / 5, g = gait(t * 8 + i, 0.5); c.person(kids[i], { ...g, lean: -0.08, x: -1367.5 + cos(a) * 1.15, y: 605.2 + sin(a) * 1.15, face: a + PI, base: G, la: [0.35, 1.05, 0.1], ra: [0.35, 1.05, 0.1] }); } // holding hands in a ring
    for (let i = 0; i < 3; i++) { const s = t * 3.3 - i * 2.3, a = s / 4.2, x = -1358 + cos(a) * 5.6, y = 609 + sin(a) * 3.4, g = gait(s * 4.1 + i); c.person(kids[5 + i], { ...g, x, y, face: atan2(cos(a) * 3.4, -sin(a) * 5.6), base: G, ...(i ? { ra: [1.5, 0.1, 0.2] as Limb } : {}) }); } // tag
    const T = 1.25, turn = Math.floor(t / T), f = (t / T) % 1, from = TRI[turn % 3], to = TRI[(turn + 1) % 3], b = v(mix(from[0], to[0], f), G + 0.13 + 0.55 * sin(PI * f), -mix(from[1], to[1], f)); c.ball(b, 0.13, "#f6f6f2"); c.shadow(b.x, G + 0.02, b.z, 0.4);
    TRI.forEach(([x, y], i) => { const kick = max(near(t % (3 * T), i * T, 0.16), near(t % (3 * T), i * T + 3 * T, 0.16)), back = near((t + 0.3) % (3 * T), i * T, 0.14), g = gait(t * 6 + i, 0.25); c.person(kids[8 + i], { ...g, x, y, face: atan2(-b.z - y, b.x - x), base: G, rl: [kick * 1.1 - back * 0.7, 0.15 + back * 0.9, 0.03], la: [0.3, 0.6 * kick + 0.15, 0.4] }); });
    const kx = -1352 + 1.5 * sin(t * 0.5), ky = 614, tip = v(-1346 + 2.2 * sin(t * 0.7), 8.6 + 0.9 * sin(t * 1.1), -622 + 1.2 * cos(t * 0.9)); kite.position.copy(tip); kite.rotation.set(-0.5, -0.9 + 0.3 * sin(t * 0.9), 0.35 * sin(t * 1.3));
    c.person(kids[11], { ...gait(t * 5, 0.3), x: kx, y: ky, face: 0.9, base: G, lean: -0.15, la: [2.1, 0.1, 0.35], ra: [2.3 + 0.15 * sin(t * 3), 0.1, 0.3] }); c.bone(v(kx + 0.25, 1.2, -ky - 0.3), tip, 0.008, "#f4f4f0");
    for (let i = 1; i < 6; i++) c.ball(tip.clone().add(v(0.2 * sin(t * 4 + i), -1.3 - i * 0.34, 0.15 * cos(t * 4 + i))), 0.1, i % 2 ? "#f6c445" : "#2f80c2");
    c.person(grown[0], { ...chat(t, 0), x: -1361.5, y: 618.5, face: -0.5, base: G }); c.person(grown[1], { ...chat(t, 2), x: -1360.3, y: 618, face: 2.6, base: G });
    const s = t * 0.95, g = gait(s * 4.4, 0.42); c.person(grown[2], { ...g, x: -1374 + s, y: 601.4 + s * 0.1, face: 0.1, base: G, la: [0.15, 0.25, 0.1] }); c.person(kids[12], { ...gait(s * 6, 0.5), x: -1374 + s, y: 602 + s * 0.1, face: 0.1, base: G, ra: [2, 0.35, 0.1] });
    c.end();
  });
}

/** Corners of the volleyball court and a few points of the skating ring and joggers' path, from public/data/surroundings.json. */
export const VOLLEY = [-227.2, -231.6, -210, -225.2, -214.5, -213, -231.7, -219.5];
const loop = (q: number[][]) => new THREE.CatmullRomCurve3(q.map(([x, y]) => v(x, 0, -y)), true, "centripetal");
function volleyball(): Actor {
  const c = new Crowd(16, 12), G = -0.27, q = VOLLEY, at = (a: number, b: number) => { const f = (k: number) => mix(mix(q[k], q[2 + k], a), mix(q[6 + k], q[4 + k], a), b); return [f(0), f(1)]; };
  const spots = [[0.14, 0.3], [0.17, 0.72], [0.37, 0.26], [0.38, 0.72], [0.86, 0.7], [0.83, 0.28], [0.62, 0.74], [0.63, 0.3]].map(([a, b]) => at(a, b)), team = spots.map((_, i) => who(i + 2, 1.5, { top: i < 4 ? "#e2574c" : "#2f80c2", legs: "#26303b", locks: i % 3 === 1 }));
  // The rally: when, who, and how it is played (0 low pass, 1 overhead set, 2 jump and hit)
  const rally = [[0.2, 0, 2], [1.5, 5, 0], [2.6, 6, 1], [3.7, 7, 2], [4.7, 1, 0], [5.8, 3, 1], [6.9, 2, 2], [7.9, 4, 0], [9, 7, 1], [10.1, 6, 2], [11.1, 0, 0], [12.2, 2, 1]], HIGH = [0.8, 1.72, 2.25];
  const hands = (i: number, kind: number) => { const [x, y] = spots[i], f = i < 4 ? 1 : -1, [nx, ny] = [q[2] - q[0], q[3] - q[1]].map((d) => (d / 18.35) * f * 0.42); return v(x + nx, HIGH[kind] + G, -(y + ny)); };
  const ring = loop([[-253.8, -174.9], [-248, -165.8], [-238, -162.4], [-228, -166], [-217.2, -187.2], [-207.7, -210.9], [-204.2, -226.8], [-211, -237], [-221.4, -239.7], [-231.2, -235.1], [-240, -217], [-249, -194.5]]), L = ring.getLength(), path = new THREE.LineCurve3(v(-260.2, 0, 222), v(-256.9, 0, 113));
  const skaters = [0, 1, 2].map((i) => who(i + 11, 1.4)), joggers = [who(31, 1.7, { top: "#f0b429" }), who(32, 1.64, { top: "#d8508a", locks: true })], hop = who(9, 1.2);
  return actor(c.group, (t) => {
    c.begin(); let n = 0; while (n + 1 < rally.length - 1 && rally[n + 1][0] <= t) n++;
    const [t0, a, ka] = rally[n], [t1, b, kb] = rally[n + 1], ball = lob(hands(a, ka), hands(b, kb), t1 - t0, THREE.MathUtils.clamp(t - t0, 0, t1 - t0)); c.ball(ball, 0.125, "#f8e9a8"); c.shadow(ball.x, G + 0.02, ball.z, 0.45);
    spots.forEach(([x, y], i) => {
      const w = [0, 0, 0]; for (const [when, p, kind] of rally) if (p === i) w[kind] = max(w[kind], near(t, when, kind === 2 ? 0.24 : 0.3)); const [dig, set, hit] = w, calm = max(0, 1 - dig - set - hit), bob = 0.06 * sin(t * 5 + i * 1.7);
      const arm = (k: number): Limb => [0.75 * calm + dig * 0.95 + set * 2.75 + hit * (k ? 2.9 : 1.6), 0.14 * calm + 0.02 - dig * 0.1 + set * 0.12, 0.9 * calm + set * 0.45 + hit * 0.15], crouch = 0.28 * calm + 0.55 * dig + 0.12 * set + bob;
      c.person(team[i], { x, y, face: atan2(-ball.z - y, ball.x - x), base: G, up: hit * 0.42, lean: 0.16 * calm + 0.3 * dig, la: arm(0), ra: arm(1), ll: [crouch + 0.08, crouch * 2 + hit * 0.7, 0.14], rl: [crouch - 0.06, crouch * 2 + hit * 0.9, 0.14] });
    });
    skaters.forEach((w, i) => { const s = (L * (0.3 + i * 0.045) + t * (4.6 - i * 0.25)) / L, p = ring.getPointAt(s % 1), d = ring.getTangentAt(s % 1), g = t * 4 + i * 2; c.person(w, { x: p.x, y: -p.z, face: atan2(-d.z, d.x), base: G + 0.06, lean: 0.38, la: [sin(g) * 0.7, 0.35, 0.4], ra: [-sin(g) * 0.7, 0.35, 0.4], ll: [0.45 - max(0, sin(g)) * 0.8, 0.75 - max(0, sin(g)) * 0.4, max(0, sin(g)) * 0.35], rl: [0.45 - max(0, -sin(g)) * 0.8, 0.75 - max(0, -sin(g)) * 0.4, max(0, -sin(g)) * 0.35] }); });
    joggers.forEach((w, i) => { const p = path.getPointAt((0.1 + i * 0.012 + (t * 2.6) / 109) % 1); c.person(w, { ...gait(t * 9 + i, 0.8), x: p.x + i * 0.8, y: -p.z, face: PI / 2, base: G }); });
    const h = (t * 1.3) % 7, step = Math.floor(h), f = h - step; c.person(hop, { x: -251.3, y: -129.5 + step * 1.1 * 0.94 + ease(f, 0.25, 0.75) * 1.03, face: PI / 2, base: G, up: 0.3 * sin(PI * ease(f, 0.2, 0.8)), la: [0.3, 0.9, 0.2], ra: [0.3, 0.9, 0.2], ll: [0.1, 0.25, 0.04], rl: step % 2 ? [0.1, 0.25, 0.04] : [0.3, 1.6, 0.04] });
    c.end();
  });
}

const DECK = 13.65; // fourth floor
function basketball(M: Materials): Actor {
  const c = new Crowd(8, 10), G = DECK + 0.07, hoop = new Parts(), X = 4.95, Y = -11.99, RIM = 3.05, net = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.15, 0.42, 10, 3, true), new THREE.MeshBasicMaterial({ color: "#f6f6f2", wireframe: true }));
  hoop.add(cyl(0.07, 3.4, X + 1.35, 1.7, -Y, 10), "#3b4248").add(box(1, 0.09, 0.09, X + 0.85, 3.3, -Y), "#3b4248").add(box(0.05, 0.95, 1.5, X + 0.36, 3.45, -Y), "#f4f4f0").add(box(0.02, 0.06, 0.6, X + 0.32, 3.55, -Y), "#d8432f").add(box(0.02, 0.06, 0.6, X + 0.32, 3.15, -Y), "#d8432f").add(box(0.02, 0.42, 0.06, X + 0.32, 3.35, -Y - 0.3), "#d8432f").add(box(0.02, 0.42, 0.06, X + 0.32, 3.35, -Y + 0.3), "#d8432f").add(new THREE.TorusGeometry(0.24, 0.022, 6, 20).rotateX(PI / 2).translate(X, RIM, -Y), "#e0562a").add(box(0.12, 0.05, 0.1, X + 0.29, RIM, -Y), "#e0562a");
  const stand = new THREE.Mesh(hoop.build(), M.soft); stand.position.y = G; net.position.set(X, G + RIM - 0.21, -Y); c.group.add(stand, net);
  const kit = (i: number, top: string, more: Partial<Who> = {}) => who(i, 1.76, { top, legs: top === "#f4f1ea" ? "#2f5a48" : "#1f2a38", sleeves: false, locks: false, ...more }), A = kit(1, "#f4f1ea"), B = kit(6, "#f4f1ea", { h: 1.66, locks: true }), D = kit(3, "#2f6fb2"), E = kit(8, "#2f6fb2"), run = [who(33, 1.68, { top: "#f0b429", locks: true }), who(34, 1.76, { top: "#3da35d" })];
  const PASS = 2.7, CATCH = 3.3, SHOT = 4.5, IN = 5.55, a = (t: number) => { const k = ease(t, 0, PASS); return [mix(-4.6, 1.1, k), -13.2 + 0.7 * sin(k * 5) + ease(t, IN - 0.4, IN + 0.9) * 0.9 + 0, ease(t, IN - 0.5, IN + 0.9)]; };
  return actor(c.group, (t) => {
    c.begin(); const [ax0, ay, late] = a(t), ax = ax0 + late * 2.5, bx = mix(0.2, 1.9, ease(t, 0.6, 2.6)), by = mix(-9.9, -10.7, ease(t, 0.6, 2.6)), jump = near(t, SHOT, 0.26) * 0.42, hoopFace = atan2(Y - by, X - bx), hand = v(ax + 0.42, G + 1, -(ay - 0.24)), bh = v(bx + 0.32, G + 1.25, -(by - 0.2)), over = v(bx + 0.3, G + 2.5, -(by - 0.17)), ring = v(X, G + RIM + 0.06, -Y);
    let b: V; const bounce = (s: number) => abs(cos(PI * 1.55 * s));
    if (t < PASS) { b = hand.clone(); b.y = G + 0.13 + 0.85 * bounce(t); } else if (t < CATCH) { b = hand.clone().lerp(bh, (t - PASS) / (CATCH - PASS)); b.y += 0.2 * sin((PI * (t - PASS)) / (CATCH - PASS)); } else if (t < SHOT) b = bh.clone().lerp(over, ease(t, SHOT - 0.5, SHOT)); else if (t < IN) b = lob(over, ring, IN - SHOT, t - SHOT); else { const s = t - IN, drop = 0.76; b = ring.clone(); if (s < drop) b.y = max(G + 0.13, ring.y - 4.9 * s * s); else { const u = s - drop; b.x -= u * 0.9; b.y = G + 0.13 + 1.15 * abs(sin(u * 3.3)) * exp(-u * 0.5); } }
    c.ball(b, 0.122, "#dd6b2a"); c.shadow(b.x, G + 0.015, b.z, 0.42); net.scale.set(1, 1 + 0.35 * near(t, IN + 0.1, 0.12), 1);
    const go = near(t, 1.35, 1.1) + near(t, IN + 0.2, 0.45), ga = gait(ax * 4.4, 0.15 + 0.75 * Math.min(1, go)), joy = ease(t, IN, IN + 0.3); const dribble: Limb = [0.55 + 0.35 * bounce(t), 0.18, 0.75 - 0.4 * (1 - bounce(t))];
    c.person(A, { ...ga, x: ax, y: ay, face: t < PASS - 0.5 ? 0.05 : atan2(-b.z - ay, b.x - ax), base: G, lean: 0.18, ra: t < PASS ? dribble : t < CATCH ? [1.45, 0.05, 0.1] : ga.ra, la: t > PASS - 0.15 && t < CATCH ? [1.45, 0.05, 0.1] : ga.la });
    const hold: Limb = [mix(0.75, 2.75, ease(t, SHOT - 0.5, SHOT)), 0.02, mix(1.1, 0.25, ease(t, SHOT - 0.5, SHOT))], ready: Limb = [0.8, 0.15, 0.9], up: Limb = [2.9, 0.3 + 0.1 * sin(t * 12), 0.1], bend = 0.5 * near(t, SHOT - 0.45, 0.25) + 0.12;
    c.person(B, { ...(t < 2.7 ? gait(bx * 5, 0.5) : STAND), x: bx, y: by, face: t < CATCH ? atan2(-b.z - by, b.x - bx) : hoopFace, base: G, up: jump + joy * 0.16 * abs(sin(t * 7)), ...(t >= 2.7 ? { ll: [bend, bend * 2, 0.08] as Limb, rl: [bend, bend * 2, 0.08] as Limb } : {}), ra: t < CATCH ? ready : t < IN ? hold : up, la: t < CATCH ? ready : t < IN ? hold : up });
    const guard = (i: number): Limb => [1.1 + 0.3 * sin(t * 4 + i), 0.75, 0.3], block = near(t, SHOT + 0.1, 0.3);
    c.person(D, { ...gait(ax * 4.4 + 2, 0.15 + 0.5 * Math.min(1, near(t, 1.35, 1.1))), x: mix(ax + 1.35, 3.2, ease(t, 3.4, 5.4)), y: ay + 0.5, face: PI + 0.2, base: G, lean: 0.22, la: guard(0), ra: guard(1) });
    c.person(E, { ...STAND, x: bx + 1.15, y: by - 0.55, face: hoopFace + PI, base: G, up: block * 0.3, ll: [0.3, 0.6, 0.2], rl: [0.3, 0.6, 0.2], la: [1.1 + block * 1.7, 0.4, 0.2], ra: [1.1 + block * 1.8, 0.3, 0.2] });
    run.forEach((w, i) => { const s = t * 2.3 + i * 1.3, x = -12 + s; c.person(w, { ...gait(t * 8.6 + i * 2, 0.75), x, y: -16.3, face: 0, base: DECK + 0.03 }); });
    c.end();
  });
}

/** One length of the pool in front crawl, with a parent and child in the shallow pool and others at the water's edge. */
function swimming(): Actor {
  const c = new Crowd(7, 4), W = DECK + 0.07, suit = "#16506e", woman: Who = { h: 1.66, skin: "#b98158", hair: "#e9e4da", top: suit, legs: suit, shoes: "#b98158", sleeves: false }, dad = who(41, 1.76, { top: "#2b7a78", legs: "#1f2a38", locks: false }), child = who(42, 1.1, { top: "#f0b429", sleeves: false }), friend = who(43, 1.63, { top: "#f4f1ea", legs: "#c2566b", locks: true }), walker = who(44, 1.74, { top: "#dfe7ee", legs: "#2b3a55", locks: false });
  const foam = Array.from({ length: 26 }, () => { const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ map: soft(), color: "#ffffff", transparent: true, depthWrite: false })); c.group.add(s); return s; }), X = 11.7, from = -4.6, speed = 0.82, rate = 4.1;
  return actor(c.group, (t) => {
    c.begin(); const y = from - t * speed, ph = t * rate, arm = (o: number): Limb => { const a = (ph + o) % (2 * PI), sw = PI - a; return [sw, a > PI ? 0.45 * sin(a - PI) : 0.05, a > PI ? 0.9 * sin(a - PI) : 0.25]; }, kick = (o: number): Limb => [0.2 * sin(t * 13 + o), 0.12 + 0.12 * sin(t * 13 + o + 1), 0.03];
    c.person(woman, { x: X, y, face: -PI / 2, base: W, hip: 0.07, pitch: PI / 2 - 0.05, roll: 0.42 * sin(ph), la: arm(0), ra: arm(PI), ll: kick(0), rl: kick(PI) });
    foam.forEach((s, i) => { // churn behind the feet, then a wake that widens and fades
      const age = ((t * 2.2 + i / 2) % 13) / 2.2, yy = y + 0.85 + age * speed, m = s.material as THREE.MeshBasicMaterial, g = 0.5 + age * 0.42; s.visible = yy < from + 1 && t > 0; s.position.set(X + 0.16 * sin(i * 5.1) * (1 + age), W + 0.02 + i * 0.0006, -yy); s.scale.set(g, 1, g * 1.1); m.opacity = 0.62 * exp(-age * 0.75); });
    c.person(dad, { ...STAND, x: 15.7, y: -4.9, face: 0.75, base: W, hip: 0.1, la: [1.1, 0.3, 0.3], ra: [1.1, 0.3, 0.3], lean: 0.15 }); const sp = t * 9; c.person(child, { ...STAND, x: 16.35, y: -4.3, face: -2.4, base: W, hip: 0.1 + 0.05 * abs(sin(t * 4)), la: [1.1 + 0.6 * sin(sp), 0.5, 0.2], ra: [1.1 - 0.6 * sin(sp), 0.5, 0.2] });
    c.person(friend, { x: 14.3, y: -14.42, face: PI / 2, base: W, hip: 0.14, la: [-0.35, 0.25, 0.05], ra: [2.3 + 0.35 * sin(t * 6), 0.35, 0.4], ll: [PI / 2, 1.35 + 0.15 * sin(t * 3), 0.05], rl: [PI / 2, 1.35 - 0.15 * sin(t * 3), 0.05], lean: -0.1 });
    c.person(walker, { ...gait(t * 5.4, 0.42), x: 18, y: -15.4 + t * 0.95, face: PI / 2, base: DECK + 0.03 }); c.end();
  });
}

const MAKE: Partial<Record<ShotId, (M: Materials) => Actor>> = { centralPark: park, playground: volleyball, court: basketball, pool: swimming }, made = new Map<ShotId, Actor>();
/** The people of a shot, built the first time it is shown. */
export function peopleOf(shot: ShotId | null, M: Materials) { const f = shot && MAKE[shot]; if (!f) return null; let a = made.get(shot); if (!a) made.set(shot, (a = f(M))); return a; }
