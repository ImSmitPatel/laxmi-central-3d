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
export interface AmenityPlan extends Base { outline: Ring; zones: Record<string, Ring>; steps: Rect[]; furniture: Item[]; trees: number[][]; courtLines: Pt[][]; office: Ring; driver: Ring }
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
