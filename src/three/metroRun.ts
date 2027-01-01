/** Timetable of the moving metro trains: where each one is at any moment. Plain arithmetic, so it can be tested without a browser. */
type P = [number, number];
export const TRAINS = 6, TRAIN = 66.2; // metres from nose to tail
const SPEED = 24, PUSH = 1.3, STOP = 7, TURN = 12; // top speed (m/s), speeding up and braking (m/s2), seconds at a station, seconds to turn round at either end

/** A track in the direction of travel, with the distance along it at which a train stands in the middle of each station. */
export interface Track { pts: P[]; far: number[]; stops: number[] }
export interface Run { up: Track; down: Track; loop: number; begin: number; home: number | null }

/** Pieces of track that meet end to end, joined into whole lines running south to north. */
function joined(rail: P[][]): P[][] {
  const left = rail.map((r) => [...r]), out: P[][] = [], meets = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1;
  while (left.length) {
    let line = left.shift()!;
    for (let i = 0; i < left.length; i++) {
      const q = left[i], back = [...q].reverse(), end = line[line.length - 1], start = line[0], more = meets(end, q[0]) ? [...line, ...q.slice(1)] : meets(end, back[0]) ? [...line, ...back.slice(1)] : meets(start, back[0]) ? [...q, ...line.slice(1)] : meets(start, q[0]) ? [...back, ...line.slice(1)] : null;
      if (more) { line = more; left.splice(i, 1); i = -1; }
    }
    out.push(line[0][1] < line[line.length - 1][1] ? line : line.reverse());
  }
  return out;
}
const lengths = (pts: P[]) => { const far = [0]; for (let i = 1; i < pts.length; i++) far.push(far[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return far; };
/** A single line of track, for trains outside the timetable. */
export const trackOf = (pts: P[]): Track => ({ pts, far: lengths(pts), stops: [] });
/** How far along the track the middle of a station is: halfway between going in and coming out. Null if the track does not run through it. */
function middle(pts: P[], far: number[], ring: P[]) {
  const hits: number[] = [];
  for (let i = 1; i < pts.length; i++) for (let j = 0; j < ring.length; j++) {
    const [a, b, c, d] = [pts[i - 1], pts[i], ring[j], ring[(j + 1) % ring.length]], r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], k = r[0] * s[1] - r[1] * s[0]; if (!k) continue;
    const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / k, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / k;
    if (t >= 0 && t < 1 && u >= 0 && u < 1) hits.push(far[i - 1] + t * (far[i] - far[i - 1]));
  }
  return hits.length > 1 ? (Math.min(...hits) + Math.max(...hits)) / 2 : null;
}
/** The point this far along a track. */
export function pointAt({ pts, far }: Track, d: number): P {
  let lo = 0, hi = far.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (far[m] <= d) lo = m; else hi = m; }
  const k = (d - far[lo]) / (far[hi] - far[lo]); return [pts[lo][0] + (pts[hi][0] - pts[lo][0]) * k, pts[lo][1] + (pts[hi][1] - pts[lo][1]) * k];
}

/** Seconds between two stops, and the distance covered after a number of seconds. */
const legTime = (D: number) => (D > (SPEED * SPEED) / PUSH ? D / SPEED + SPEED / PUSH : 2 * Math.sqrt(D / PUSH));
function legAt(D: number, t: number) {
  const T = legTime(D), v = Math.min(SPEED, Math.sqrt(D * PUSH)), ramp = v / PUSH;
  return t < ramp ? (PUSH * t * t) / 2 : t > T - ramp ? D - (PUSH * (T - t) ** 2) / 2 : (v * ramp) / 2 + v * (t - ramp);
}
const runTime = ({ stops }: Track) => stops.slice(1).reduce((s, x, i) => s + legTime(x - stops[i]) + (i ? STOP : 0), 0);
function runAt({ stops }: Track, t: number) {
  for (let i = 1; i < stops.length; i++) { const D = stops[i] - stops[i - 1], T = legTime(D); if (t < T) return stops[i - 1] + legAt(D, t); t -= T; if (t < STOP) return stops[i]; t -= STOP; }
  return stops[stops.length - 1];
}

/** Both directions between the first and the last station on the map; null if the map has no such line. Trains keep left. */
export function metroRun(rail: P[][], stations: P[][], home?: P[]): Run | null {
  const lines = joined(rail).map((pts) => { const far = lengths(pts); return { pts, far, stops: stations.map((s) => middle(pts, far, s)).filter((x): x is number => x !== null).sort((a, b) => a - b) }; }).filter((l) => l.stops.length > 1);
  if (lines.length !== 2 || lines[0].stops.length !== lines[1].stops.length) return null;
  const [a, b] = lines, s = a.stops[1], p = pointAt(a, s), q = pointAt(a, s + 5), o = pointAt(b, b.stops[1]), right = (q[0] - p[0]) * (o[1] - p[1]) - (q[1] - p[1]) * (o[0] - p[0]) < 0;
  const [up, other] = right ? [a, b] : [b, a], L = other.far[other.far.length - 1], pts = [...other.pts].reverse(), down: Track = { pts, far: lengths(pts), stops: other.stops.map((x) => L - x).reverse() };
  const run: Run = { up, down, loop: runTime(up) + runTime(down) + 2 * TURN, begin: 0, home: home ? middle(down.pts, down.far, home) : null }, m = run.home;
  if (m) { let t = 0; while (t < run.loop) { const w = placeAt(run, t); if (w.track === down && w.at > m + 90) break; t += 0.25; } run.begin = t % run.loop; } // opens with a train just leaving the home station
  return run;
}
/** Track and position of a train's middle, this many seconds into its round trip. */
function placeAt({ up, down, loop }: Run, t: number): { track: Track; at: number } {
  t = ((t % loop) + loop) % loop; const U = runTime(up), D = runTime(down);
  if (t < U) return { track: up, at: runAt(up, t) }; t -= U;
  if (t < TURN) return t < TURN / 2 ? { track: up, at: up.stops[up.stops.length - 1] } : { track: down, at: down.stops[0] }; t -= TURN; // changes track inside the last station, out of sight
  if (t < D) return { track: down, at: runAt(down, t) }; t -= D;
  return t < TURN / 2 ? { track: down, at: down.stops[down.stops.length - 1] } : { track: up, at: up.stops[0] };
}
/** All trains, evenly spaced round the loop, this many seconds after the map opened. */
export const trainsAt = (run: Run, t: number) => Array.from({ length: TRAINS }, (_, i) => placeAt(run, run.begin + t + (i * run.loop) / TRAINS));
/** A ride into the home station: when to start, and on which train, so that it comes to a stop there after `lead` seconds. */
export function boarding(run: Run, t: number, lead: number) {
  if (run.home !== null) for (let s = 0; s <= run.loop / TRAINS + 1; s += 0.1) { const train = trainsAt(run, t + lead + s).findIndex((w) => w.track === run.down && Math.abs(w.at - run.home!) < 0.05); if (train >= 0) return { start: t + s, train }; }
  return null;
}
/** Seconds until a southbound train stands at the home station, or 0 if one is there or just pulling out. */
export function nextCall(run: Run, t: number) {
  if (run.home !== null) for (let s = 0; s <= run.loop / TRAINS + 1; s += 0.25) if (trainsAt(run, t + s).some((w) => w.track === run.down && w.at > run.home! - 1 && w.at < run.home! + 40)) return s;
  return 0;
}
