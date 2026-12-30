/** Logical building records: 27 levels, 122 homes, 11 shops. Independent of any 3D asset. */
export type LevelCategory = "ground" | "parking" | "amenity" | "typical" | "refuge" | "terrace";
export type PlanKey = LevelCategory;
export type Bhk = 2 | 3 | 4;
export type Suffix = "01" | "02" | "03" | "04" | "05" | "06";

export interface Level {
  id: string; // "G", "1".."25", "T"
  index: number;
  name: string;
  short: string;
  category: LevelCategory;
  elevation: number;
  height: number;
  model: string;
}
export interface Unit {
  id: string; // "1203"
  level: string;
  suffix: Suffix;
  bhk: Bhk;
  layout: string;
  model: string;
  outlook: string[];
}

const REFUGE = [8, 13, 18, 23];
const MODEL: Record<LevelCategory, string> = {
  ground: "FLOOR_GROUND", parking: "FLOOR_PARKING", amenity: "FLOOR_AMENITIES", typical: "FLOOR_TYPICAL", refuge: "FLOOR_REFUGE", terrace: "FLOOR_TERRACE",
};
const elevationOf = (n: number) =>
  n === 0 ? 0 : n <= 4 ? 4.95 + (n - 1) * 2.9 : 17.55 + (n - 5) * 3.15;
const round = (n: number) => Math.round(n * 100) / 100;

export const ordinal = (n: number) => {
  const t = n % 100;
  return n + (t > 10 && t < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th");
};

export const levels: Level[] = Array.from({ length: 27 }, (_, i) => {
  const category: LevelCategory =
    i === 0 ? "ground" : i <= 3 ? "parking" : i === 4 ? "amenity" : i === 26 ? "terrace" : REFUGE.includes(i) ? "refuge" : "typical";
  const elevation = round(elevationOf(i));
  return {
    id: i === 0 ? "G" : i === 26 ? "T" : String(i),
    index: i,
    name: i === 0 ? "Ground floor" : i === 26 ? "Terrace" : `${ordinal(i)} floor`,
    short: i === 0 ? "G" : i === 26 ? "T" : String(i),
    category,
    elevation,
    height: i === 26 ? 1.2 : round(elevationOf(i + 1) - elevation),
    model: MODEL[category],
  };
});
export const levelById = new Map(levels.map((l) => [l.id, l]));

export const categoryLabel: Record<LevelCategory, string> = {
  ground: "Shops and entrance lobby",
  parking: "Podium parking",
  amenity: "Amenity podium",
  typical: "Residences",
  refuge: "Residences and refuge area",
  terrace: "Rooftop and services",
};

const LAYOUT: Record<string, { bhk: Bhk; layout: string; model: string }> = {
  "01": { bhk: 2, layout: "2 BHK – Type A", model: "UNIT_2BHK_A_01" },
  "02": { bhk: 2, layout: "2 BHK – Type A", model: "UNIT_2BHK_A_02" },
  "03": { bhk: 3, layout: "3 BHK", model: "UNIT_3BHK_03" },
  "04": { bhk: 2, layout: "2 BHK – Type B", model: "UNIT_2BHK_B_04" },
  "05": { bhk: 2, layout: "2 BHK – Type B", model: "UNIT_2BHK_B_05" },
  "06": { bhk: 3, layout: "3 BHK", model: "UNIT_3BHK_06" },
  "03R": { bhk: 4, layout: "4 BHK", model: "UNIT_4BHK_03" },
};
/** Outlook as labelled on the architect's terrace and floor sheets. */
const OUTLOOK: Record<Suffix, string[]> = {
  "01": ["Podium garden", "15 m road"],
  "02": ["Podium garden", "Hill view"],
  "03": ["Central Park", "Hill view"],
  "04": ["Central Park"],
  "05": ["Central Park"],
  "06": ["Central Park", "15 m road"],
};

export const units: Unit[] = levels.flatMap((l) => {
  if (l.category !== "typical" && l.category !== "refuge") return [];
  const refuge = l.category === "refuge";
  return (["01", "02", "03", "04", "05", "06"] as Suffix[])
    .filter((s) => !(refuge && s === "04")) // refuge area, never a home
    .map((s) => ({ id: l.id + s, level: l.id, suffix: s, outlook: OUTLOOK[s], ...LAYOUT[refuge && s === "03" ? "03R" : s] }));
});
export const unitById = new Map(units.map((u) => [u.id, u]));
export const unitsOn = (level: string) => units.filter((u) => u.level === level);

export const shops = Array.from({ length: 11 }, (_, i) => ({ id: `S${String(i + 1).padStart(2, "0")}`, number: i + 1, key: String(i + 1).padStart(2, "0") }));

export const planKey = (l: Level): PlanKey => l.category;

export function levelSummary(l: Level) {
  const n = unitsOn(l.id).length;
  if (n) return `${n} homes${l.category === "refuge" ? " and refuge area" : ""}`;
  return l.id === "G" ? "11 shops and entrance lobby" : categoryLabel[l.category];
}

export interface UnitFilter { query?: string; bhk?: Bhk | 0; from?: number; to?: number; outlook?: string }
export function searchUnits({ query = "", bhk = 0, from = 5, to = 25, outlook = "" }: UnitFilter) {
  const q = query.trim();
  return units.filter(
    (u) => (!q || u.id.startsWith(q)) && (!bhk || u.bhk === bhk) && +u.level >= from && +u.level <= to && (!outlook || u.outlook.includes(outlook)),
  );
}
