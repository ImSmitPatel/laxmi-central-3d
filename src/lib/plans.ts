import raw from "@/data/plans.json";
import type { Level, Suffix } from "./building";

export type Pt = [number, number];
export type Ring = Pt[];
export type Poly = Ring[]; // outer ring followed by holes
export type Rect = [number, number, number, number];
export interface Room { name: string; dim: [number, number]; r: Rect; fit: number }
export interface Item { k: string; r: Rect; f: "n" | "s" | "e" | "w" | null; u: string | null }
export interface UnitPlan { poly: Ring; rooms: Room[]; walls: Poly[]; windows: Rect[]; doors: Rect[]; chajja: Ring[] }
export interface ResidentialPlan {
  walls: Poly[]; windows: Rect[]; doors: Rect[]; chajja: Ring[]; fins: Rect[]; plate: Poly[];
  facade: { dark: Poly[]; light: Poly[] }; stairs: number[][]; units: Record<string, UnitPlan>; refuge: Ring | null; entrances: Pt[]; furniture: Item[];
}
interface Base { walls: Poly[]; windows: Rect[]; stairs: number[][] }
export interface GroundPlan extends Base { site: Ring; shops: Record<string, { poly: Ring }>; services: { name: string; p: Pt }[]; lobby: Ring; ramp: Poly[]; columns: Ring[]; trees: number[][] }
export interface ParkingPlan extends Base { outline: Ring; bays: { car: number[][]; bike: number[][] }; ramp: Rect }
export interface AmenityPlan extends Base { poolEdge: Poly[]; towerColumns: Ring[]; outline: Ring; zones: Record<string, Ring>; steps: Rect[]; furniture: Item[]; trees: number[][]; courtLines: Pt[][]; office: Ring; driver: Ring }
export interface TerracePlan extends Base { parapet: Poly[]; plate: Poly[]; tanks: { domestic: Rect; fire: Rect }; lifts: Rect[] }

export const plans = raw as unknown as {
  typical: ResidentialPlan; refuge: ResidentialPlan; ground: GroundPlan; parking: ParkingPlan; amenity: AmenityPlan; terrace: TerracePlan;
};

const BED: Record<string, string> = { "2.95x4.35": "Bedroom 1", "2.9x3.35": "Bedroom 2", "3.35x4.65": "Bedroom 1", "3.05x3.65": "Bedroom 2", "4x3.35": "Bedroom 3" };
const NICE: Record<string, string> = { LIVING: "Living room", DINING: "Dining", KITCHEN: "Kitchen", TOILET: "Bathroom", DRESS: "Dressing", FOYER: "Entrance foyer" };
const ORDER = ["Living room", "Dining", "Kitchen", "Bedroom 1", "Bedroom 2", "Bedroom 3", "Bedroom 4", "Dressing", "Bathroom", "Entrance foyer"];

export const residentialPlan = (l: Level) => (l.category === "refuge" ? plans.refuge : plans.typical);
export function roomLabel(r: Room, bhk: number) {
  const key = r.dim.join("x");
  if (r.name === "BED") return bhk === 4 && key === "2.95x4.35" ? "Bedroom 4" : BED[key] ?? "Bedroom";
  return NICE[r.name] ?? r.name;
}
export function roomList(plan: ResidentialPlan, suffix: Suffix, bhk: number) {
  return plan.units[suffix].rooms
    .map((r) => ({ label: roomLabel(r, bhk), dim: r.dim, rect: r.r }))
    .sort((a, b) => ORDER.indexOf(a.label) - ORDER.indexOf(b.label));
}
export const metres = (d: [number, number]) => `${d[0].toFixed(2)} × ${d[1].toFixed(2)} m`;

export interface Parked { colour: number; tall: boolean; turned: boolean }
const FULL = [0, 0.88, 0.62, 0.4]; // share of bays taken on the 1st, 2nd and 3rd floors
/** Vehicles standing on a parking floor, one entry per bay (null when empty). Illustrative, and different on every floor so a change of level is easy to see. */
export function parked(floor: number, kind: "car" | "bike"): (Parked | null)[] {
  const roll = (i: number, k: number) => { const v = Math.sin(i * 12.9898 + floor * 78.233 + k * 37.719 + (kind === "bike" ? 5.3 : 0)) * 43758.5453; return v - Math.floor(v); };
  const bays = plans.parking.bays[kind], order = bays.map((_, i) => i).sort((a, b) => roll(a, 1) - roll(b, 1)), taken = new Set(order.slice(0, Math.round(bays.length * FULL[floor])));
  return bays.map((_, i) => (taken.has(i) ? { colour: Math.floor(roll(i, 2) * 6), tall: roll(i, 3) > 0.6, turned: roll(i, 4) > 0.7 } : null));
}
export const rampLabel = (floor: number) => `Ramp from ${["", "ground", "1st", "2nd"][floor]} floor`;

/** Columns drawn in the ground floor views. The free-standing ones around the lobby and driveway are left out so they do not block the view; the exterior keeps them all. */
export const groundColumns = plans.ground.columns.filter((c) => {
  const x = c.reduce((t, q) => t + q[0], 0) / c.length, y = c.reduce((t, q) => t + q[1], 0) / c.length;
  return !((x < 11 && y > 8.2) || (Math.abs(x) > 11 && Math.abs(x) < 11.5 && y > 7 && y < 8.2) || (x < -14.5 && y > -11));
});
/** Entrance lobby furniture (illustrative). Seating on the west side, reception on the east, a clear walk from the doors to the lifts. */
export const lobbyDoor: [number, number] = [0.2, 2.3];
export const lobbyItems: { k: "rug" | "sofa" | "chair" | "table" | "desk" | "stool" | "panel" | "plant"; r: Rect; f?: "e" | "w" }[] = [
  { k: "rug", r: [-2.4, 11.9, 0.6, 15.5] }, { k: "sofa", r: [-2.85, 12.5, -1.95, 14.9], f: "e" }, { k: "table", r: [-1.45, 13.2, -0.85, 14.2] },
  { k: "chair", r: [-0.35, 12.5, 0.45, 13.3], f: "w" }, { k: "chair", r: [-0.35, 14.1, 0.45, 14.9], f: "w" },
  { k: "panel", r: [5.36, 11.9, 5.46, 15.5] }, { k: "desk", r: [3.05, 12.2, 3.75, 15.2] }, { k: "stool", r: [4.15, 12.9, 4.6, 13.35] }, { k: "stool", r: [4.15, 14.05, 4.6, 14.5] },
  ...([[-2.55, 16.4], [5.05, 16.4], [-2.55, 10.35], [5.05, 10.5]] as Pt[]).map(([x, y]) => ({ k: "plant" as const, r: [x - 0.3, y - 0.3, x + 0.3, y + 0.3] as Rect })),
];
