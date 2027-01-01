/** Categories of place names people can switch on over the 3D map. The highway name comes with Transport. */
export type Group = "schools" | "parks" | "transport" | "temple";
export const groups: { id: Group; name: string; kinds: string[] }[] = [
  { id: "schools", name: "Schools", kinds: ["School"] },
  { id: "parks", name: "Parks & nature", kinds: ["Park", "Golf", "Waterfall"] },
  { id: "transport", name: "Transport", kinds: ["Metro", "Rail", "Airport", "Fuel"] },
  { id: "temple", name: "Temple & hospital", kinds: ["Temple", "Hospital"] },
];
export const groupOf = (l?: { kind: string }) => groups.find((g) => l && g.kinds.includes(l.kind))?.id;
