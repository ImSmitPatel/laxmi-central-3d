import * as THREE from "three";

/** Drone flights of the immersive tour. Points are [x east, y north, height] in site metres: the camera flies through `fly` at an even speed while it looks along `see`. */
type P = [number, number, number];
export interface Shot { fly: P[]; see: P[]; fov?: number; near?: number; /** Slows down towards the end of the flight when above 1. */ settle?: number }
/** Points given in the railway station's own axes: u along the tracks, v towards the highway. */
const station = (u: number, v: number, h: number): P => { const c = Math.cos(0.6073), s = Math.sin(0.6073); return [-1793 + u * c - v * s, -3064 + u * s + v * c, h]; };
/** The main runway, west end to east end (public/data/airport.json). */
export const RUNWAY = [-2494.9, -7956.5, 1102.1, -7103.4];
/** A point d metres along the runway and o metres to the north of its centre line. */
const runway = (d: number, o: number, h: number): P => { const [x0, y0, x1, y1] = RUNWAY, L = Math.hypot(x1 - x0, y1 - y0), u = (x1 - x0) / L, v = (y1 - y0) / L; return [x0 + u * d - v * o, y0 + v * d + u * o, h]; };
export const SHOTS = {
  open: { fly: [[-430, 430, 150], [-210, 260, 100], [-60, 170, 66], [70, 130, 46]], see: [[0, 0, 50], [0, 0, 46], [0, 0, 42]], fov: 42 },
  pandavkada: { fly: [[-2480, 1010, 70], [-2680, 950, 78], [-2810, 910, 90], [-2870, 895, 108]], see: [[-3050, 890, 75], [-3050, 890, 78], [-3050, 890, 92]], fov: 46 },
  drivingRange: { fly: [[-2560, -330, 90], [-2700, -240, 72], [-2800, -180, 68], [-2850, -140, 78]], see: [[-3025, -157, 62], [-3025, -157, 62], [-3025, -157, 70]], fov: 44 },
  golf: { fly: [[-1700, 300, 62], [-1880, 400, 34], [-2060, 440, 26], [-2250, 460, 40]], see: [[-2150, 430, 8], [-2400, 500, 14], [-2700, 620, 40], [-3040, 840, 80]], fov: 46 },
  temple: { fly: [[-1400, 300, 52], [-1310, 235, 40], [-1255, 130, 44], [-1262, 10, 58]], see: [[-1396, 70, 16], [-1396, 62, 18], [-1396, 56, 20]], fov: 42 },
  centralPark: { fly: [[-1150, 515, 46], [-1215, 492, 42], [-1290, 505, 32], [-1324, 533, 23], [-1337, 560, 13], [-1343, 576, 7], [-1353, 585, 4.4], [-1364, 591, 3.6], [-1369, 596, 3.4]], see: [[-1225, 612, 4], [-1232, 617, 4], [-1250, 617, 3], [-1300, 612, 1], [-1345, 606, 0], [-1350, 604.5, -0.6], [-1349, 605, -0.4]], fov: 48, near: 0.4, settle: 2 }, // over the amphitheatre, then down to the children beside it
  landing: { fly: [runway(470, -128, 9), runway(590, -116, 6), runway(740, -116, 9), runway(900, -150, 30)], see: [], fov: 31 }, // watches the plane
  airport: { fly: [[-2860, -7620, 150], [-2560, -7560, 84], [-2280, -7480, 52], [-2010, -7410, 44]], see: [[-2000, -7260, 10], [-1980, -7240, 12], [-1900, -7220, 12], [-1700, -7190, 10]], fov: 46 },
  railway: { fly: [station(150, 330, 88), station(90, 210, 54), station(-40, 130, 42), station(-130, 82, 31), station(-166, 50, 19), station(-177, 30, 9.5), station(-182, 19, 5.6), station(-191, 17, 6.4)], see: [station(40, 40, 10), station(20, 30, 10), station(-40, 18, 8), station(-90, 12, 6), station(-120, 8, 4), station(-126, 8, 3.2), station(-132, 8, 3), station(-148, 7, 2.6)], fov: 46, near: 0.5, settle: 1.45 }, // one take: round the station, then down beside the track as the train comes out
  playground: { fly: [[-272, -262, 42], [-253, -240, 21], [-240.5, -224, 7], [-236.5, -214.5, 4], [-230.5, -208, 4.4], [-217, -204.5, 7.5]], see: [[-221, -215, 0], [-221, -221, 0.5], [-221, -222, 0.6], [-221, -222.5, 0.6], [-220, -223, 0.4]], fov: 46 },
  arrive: { fly: [], see: [], fov: 52, near: 0.3 }, // follows the car: see chase()
  pool: { fly: [[27, -33, 25], [20, -25, 20], [14.2, -21, 17.4], [11.8, -18.9, 16.4], [11.2, -17.7, 15.8]], see: [[12.5, -8, 13.7], [12.5, -8.5, 13.3], [12.5, -9, 12.9], [12.6, -9.5, 12.8]], fov: 46, near: 0.4 },
  court: { fly: [[10, -24, 17.4], [0, -22.5, 16.6], [-9, -20, 16.8], [-13, -15, 18]], see: [[-1, -12, 14], [-1, -12, 14], [-1, -12, 13.8], [0, -11, 13.7]], fov: 50, near: 0.4 },
  sunset: { fly: [[2, 27, 84.5], [-12, 25, 83.2], [-25, 21.5, 82.4], [-31, 18.5, 82.2]], see: [[-900, 240, 20], [-1100, 420, 30], [-1232, 540, 20], [-1700, 560, 20]], fov: 52, near: 0.4 },
  finale: { fly: [[-70, 84, 70], [-10, 130, 66], [90, 130, 72], [170, 60, 88], [210, -60, 108]], see: [[0, 0, 58], [0, 0, 48], [0, 0, 44], [0, 0, 42]], fov: 40 },
  /** Drawn from the cab of a moving train instead of a flight: see MetroTrains in Scene.tsx. */
  metro: { fly: [], see: [], fov: 56, near: 0.2 },
} satisfies Record<string, Shot>;
export type ShotId = keyof typeof SHOTS;

const curves = new Map<ShotId, { fly: THREE.CatmullRomCurve3; see: THREE.CatmullRomCurve3 | null }>();
const line = (pts: P[]) => new THREE.CatmullRomCurve3(pts.map(([x, y, h]) => new THREE.Vector3(x, h, -y)), false, "centripetal");

/** Seconds into the station shot at which the local train starts to move. */
export const LEAVE = 9.5;
/** Seconds into the landing shot at which the wheels touch the runway. */
export const TOUCH = 4.5;
const FAST = 72; // landing speed, m/s
/** Puts p where the landing plane's wheels are after t seconds, and returns how far its nose is raised. */
export function planeAt(t: number, p: THREE.Vector3) {
  const left = TOUCH - t, run = Math.min(-left, FAST / 5), d = 640 + (left > 0 ? -left * FAST : FAST * run - 2.5 * run * run), h = left > 1 ? 3.77 * (left - 0.5) : left > 0 ? 1.885 * left * left : 0; // a three-degree approach, levelling out over the last second
  const [x, y] = runway(d, 0, 0); p.set(x, h - 0.3, -y); return 0.085 * (left > 0 ? 1 : 1 - THREE.MathUtils.smoothstep(-left, 0.5, 2.6));
}

/** The way home for the car: the north road, the gate, the curved ramp, the aisle of the first parking floor and an empty bay. */
export const BAY: P = [5.573, -15.18, 4.95];
const HOME = line([[56, 28, -0.2], [34, 27.9, -0.2], [8, 27.6, -0.2], [-8, 27, -0.2], [-15, 24.4, -0.12], [-18.2, 20.5, 0], [-18.545, 16, 0.07], [-18.545, 13.3, 0.07], [-18.545, 8, 0.67], [-16.7, 3.545, 1.28], [-12.245, 1.7, 1.9], [0, 1.7, 3.43], [12, 1.7, 4.94], [14.3, 1.2, 4.96], [16, -1.6, 4.96], [16.3, -5.6, 4.96], [14.5, -9, 4.96], [11, -10, 4.96], [7.9, -10.5, 4.96], [6.1, -12, 4.96], [5.573, -14, 4.96], [BAY[0], BAY[1], 4.96]]);
const along = (k: number) => { const L = HOME.getLength(), q = Math.min(1, k / 0.92); return 20 + (L - 20) * (1 - (1 - q) ** 1.5); }; // slows all the way to the bay
/** Puts the car at p, pointing along `way`, k = 0 at the start of the shot and 1 at its end. */
export function carAt(k: number, p: THREE.Vector3, way: THREE.Vector3) { const s = along(k) / HOME.getLength(); HOME.getPointAt(s, p); HOME.getTangentAt(Math.min(s, 0.9995), way); }
/** Behind the car and a little above its roof; closer on the ramp, where the walls would hide it. */
function chase(k: number, pos: THREE.Vector3, at: THREE.Vector3) { const s = along(k), L = HOME.getLength(); HOME.getPointAt(s / L, pos); HOME.getPointAt(Math.max(0, s - 9 + 3.2 * THREE.MathUtils.smoothstep(pos.y, 0.05, 0.9)) / L, pos); pos.y += 2.25; HOME.getPointAt(Math.min(1, (s + 1) / L), at); at.y += 1; }

/** Where the camera is and what it looks at, t seconds into a shot that lasts `seconds`. */
export function poseAt(id: ShotId, t: number, seconds: number, pos: THREE.Vector3, at: THREE.Vector3) {
  const { fly, see, settle = 1 }: Shot = SHOTS[id], even = THREE.MathUtils.clamp(t / seconds, 0, 1), k = 1 - (1 - even) ** settle; if (id === "arrive") return chase(k, pos, at);
  let c = curves.get(id); if (!c) curves.set(id, (c = { fly: line(fly), see: see.length ? line(see) : null }));
  c.fly.getPointAt(k, pos); if (c.see) c.see.getPoint(k, at); else { planeAt(t, at); at.y += 4; }
}
