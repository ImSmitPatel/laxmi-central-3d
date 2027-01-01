import type { Ring } from "@/lib/plans";

/** The parts of the airport's overall plan that are not built: a second runway, three more terminals and their taxiways. Traced from the
 * client's plan in Terminal 1's own axes (u east along the runway, v north). Drawn flat on the ground only, never as buildings. */
type Fill = (r: Ring, c: string) => void; type Strip = (r: Ring, w: number, c: string) => void;
const APRON = "#ab9c84", TAXI = "#b8aa91", RUNWAY = "#c3b59c", LINE = "#d9cfba", TERMINAL = "#b9a5bd"; // the same lilac as other proposed plots
const N = 982, PARALLEL = [795, 702, 620]; // runway and taxiway centre lines

export function paintPlan(fill: Fill, strip: Strip) {
  const line = (r: Ring, w = 25) => strip(r, w, TAXI);
  for (const r of [[[-550, 500], [590, 500], [780, 410], [1140, 590], [1190, 520], [1200, 200], [1190, -130], [1140, -215], [790, -60], [730, 30], [790, 200], [700, 370], [560, 440], [-550, 400]], [[1480, -235], [1950, -235], [1950, 640], [1480, 640]], [[2110, -245], [2590, -245], [2590, 60], [2450, 60], [2450, 345], [2690, 345], [2690, 640], [2110, 640]], [[2840, 480], [3460, 480], [3460, 600], [2840, 600]]] as Ring[]) fill(r, APRON);
  for (const v of PARALLEL) line([[-690, v], [v === 620 ? 1000 : 2990, v]]);
  for (const u of [-690, -590, -130, 2430, 2890, 2985]) line([[u, PARALLEL[0]], [u, N]]); for (const u of [-500, -40, 570, 1700, 2420, 2900]) line([[u, PARALLEL[1]], [u, PARALLEL[0]]]); for (const u of [-690, -500, -40, 570]) line([[u, PARALLEL[2]], [u, PARALLEL[1]]]);
  for (const r of [[[590, N], [440, 925], [330, 860], [230, 795]], [[1080, N], [930, 925], [800, 855], [690, 795]], [[1210, N], [1360, 925], [1490, 855], [1600, 795]], [[1720, N], [1870, 925], [2000, 855], [2110, 795]]] as Ring[]) line(r);
  for (const u of [1290, 1365, 2030]) line([[u, -300], [u, PARALLEL[0]]]);
  strip([[-673, N], [3000, N]], 60, RUNWAY); for (const o of [-28.5, 28.5]) strip([[-673, N + o], [3000, N + o]], 1.6, LINE); for (let u = -540; u < 2850; u += 60) strip([[u, N], [u + 34, N]], 1.6, LINE);
  const zone = (r: Ring) => { fill(r, TERMINAL); strip([...r, r[0]], 1.8, LINE); };
  zone([[-420, 434], [-128, 434], [-128, 468], [-420, 468]]); zone([[178, 438], [560, 438], [560, 466], [178, 466]]); zone([[-100, 375], [150, 375], [166, 400], [180, 470], [150, 496], [60, 503], [-20, 503], [-110, 496], [-136, 465], [-116, 395]]); // Terminal 3
  zone([[800, 345], [1146, 482], [1131, 519], [785, 382]]); zone([[785, 28], [1120, -124], [1136, -88], [801, 64]]); zone([[600, 60], [640, 46], [735, 42], [765, 60], [778, 120], [778, 290], [765, 350], [735, 366], [640, 360], [600, 346], [588, 205]]); // Terminal 2
  zone([[2500, 75], [2590, 75], [2606, 100], [2606, 305], [2590, 330], [2500, 330], [2484, 305], [2484, 100]]); // Terminal 4
}
/** Names written on the ground: lines of text, where, and the width in metres. */
export const PLAN_NAMES: [string[], number, number, number][] = [[["SECOND RUNWAY", "PROPOSED"], 1950, 1100, 520], [["TERMINAL 3", "PROPOSED"], 22, 562, 260], [["TERMINAL 2", "PROPOSED"], 960, 205, 300], [["TERMINAL 4", "PROPOSED"], 2300, 200, 300]];
