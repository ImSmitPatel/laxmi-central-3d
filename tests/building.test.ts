import { FILM, TOUR } from "../src/lib/tour.ts";
import { Vector3 } from "three";
import { BAY, carAt, planeAt, poseAt, RUNWAY, SHOTS, TOUCH, type ShotId } from "../src/three/shots.ts";
import { placeLabels } from "../src/lib/labels.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { levelById, levels, searchUnits, shops, unitById, units, unitsOn } from "../src/lib/building.ts";
import { groupOf, groups } from "../src/lib/groups.ts";
import { boarding, metroRun, pointAt, TRAIN, TRAINS, trainsAt } from "../src/three/metroRun.ts";
import { checkCaptcha, newCaptcha } from "../src/lib/captcha.ts";
import { downloadSchema, enquirySchema } from "../src/lib/enquiry.ts";

const plans = JSON.parse(readFileSync(new URL("../src/data/plans.json", import.meta.url), "utf8"));
test("27 levels at the sectional elevations", () => {
  assert.equal(levels.length, 27);
  const e = Object.fromEntries(levels.map((l) => [l.id, l.elevation]));
  assert.deepEqual([e.G, e["1"], e["2"], e["3"], e["4"], e["5"], e["8"], e["13"], e["18"], e["23"], e["25"], e.T], [0, 4.95, 7.85, 10.75, 13.65, 17.55, 27, 42.75, 58.5, 74.25, 80.55, 83.7]);
});
test("122 homes: 80, 38 and 4", () => {
  assert.equal(units.length, 122); assert.equal(new Set(units.map((u) => u.id)).size, 122);
  assert.deepEqual([2, 3, 4].map((b) => units.filter((u) => u.bhk === b).length), [80, 38, 4]);
  assert.equal(shops.length, 11);
});
test("typical floors have six homes, refuge floors five with no 04", () => {
  for (const l of levels) { const n = unitsOn(l.id).length; assert.equal(n, l.category === "typical" ? 6 : l.category === "refuge" ? 5 : 0); }
  for (const f of ["8", "13", "18", "23"]) assert.equal(unitById.has(f + "04"), false);
});
test("specification mapping examples", () => {
  const m = (id: string) => unitById.get(id)!.model;
  assert.deepEqual([m("1203"), m("1803"), m("1501"), m("2305")], ["UNIT_3BHK_03", "UNIT_4BHK_03", "UNIT_2BHK_A_01", "UNIT_2BHK_B_05"]);
  assert.deepEqual(searchUnits({ bhk: 4 }).map((u) => u.id), ["803", "1303", "1803", "2303"]);
});
test("plan data covers every home, and publishes no apartment area", () => {
  for (const [key, ids] of [["typical", ["01", "02", "03", "04", "05", "06"]], ["refuge", ["01", "02", "03", "05", "06"]]] as const) {
    assert.deepEqual(Object.keys(plans[key].units).sort(), [...ids]);
    for (const u of Object.values<any>(plans[key].units)) for (const r of u.rooms) { // drawn room matches the printed size
      const [w, h] = [r.r[2] - r.r[0], r.r[3] - r.r[1]].sort(), [a, b] = [...r.dim].sort();
      assert.ok(Math.abs(w - a) < 0.02 && Math.abs(h - b) < 0.02, r.name);
      assert.ok(r.fit < 0.5, `${key} ${r.name} overlaps a wall by ${r.fit} sq m`);
    }
  }
  assert.doesNotMatch(readFileSync(new URL("../src/data/plans.json", import.meta.url), "utf8"), /"area"|carpet/i);
});
test("enquiry validation", () => {
  const ok = { intent: "enquiry", name: "Test Person", phone: "+91 98765 43210", email: "", unit: "1203", floor: "12", consent: true };
  assert.equal(enquirySchema.safeParse(ok).success, true);
  for (const bad of [{ name: "A" }, { phone: "123" }, { email: "x" }, { unit: "804" }, { consent: false }, { intent: "site_visit" }, { floor: "99" }]) assert.equal(enquirySchema.safeParse({ ...ok, ...bad }).success, false, JSON.stringify(bad));
});
test("surroundings line up with the plot and keep it clear", () => {
  const read = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8")), d = read("../public/data/surroundings.json"), l = read("../src/data/landmarks.json");
  assert.equal(l.length, 20); assert.ok(d.buildings.length > 1700 && d.buildings.length < 2200, "small buildings not thinned: run tools/osm/thin.py"); assert.ok(d.rail.length > 0);
  for (const b of d.buildings) for (let i = 2; i < b.length; i += 2) assert.ok(!(Math.abs(b[i]) < 25 && Math.abs(b[i + 1]) < 20), "building inside the plot");
  const inside = (x: number, y: number, r: number[]) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
  const golf = l.find((x: any) => x.kind === "Golf");
  assert.ok(inside(golf.at[0], golf.at[1], golf.ring)); assert.ok(d.pines.length > 400 && d.pines.every(([x, y]: number[]) => inside(x, y, golf.ring)));
  assert.ok(!d.buildings.some((b: number[]) => inside(b[2], b[3], golf.ring)), "building on the golf course");
  assert.deepEqual(l.filter((x: any) => x.proposed).map((x: any) => x.id), ["central-park-sector-24", "central-park-sector-25", "residential-and-commercial-zone-sector-24", "residential-and-commercial-zone-sector-25"]);
  assert.equal(new Set(l.map((x: any) => x.id)).size, l.length);
  const p25 = l.find((x: any) => x.id === "central-park-sector-25");
  assert.ok(!d.buildings.some((b: number[]) => inside(b[2], b[3], p25.ring)), "temporary structure left on the proposed park");
  assert.ok(d.concrete.length >= 7 && !d.trees.some((t: number[]) => d.concrete.some((q: number[]) => inside(t[0], t[1], q))), "tree on a concreted C+R plot");
  assert.ok(!d.buildings.some((b: number[]) => Math.hypot(b[2] - d.amph[0], b[3] - d.amph[1]) < 90), "block building left on the amphitheatre");
  assert.ok(!d.buildings.some((b: number[]) => b[2] > -960 && b[2] < -735 && b[3] > 660 && b[3] < 990), "temporary material yard is back");
  assert.ok(!d.buildings.some((b: number[]) => b[2] > 1050 && b[2] < 1900 && b[3] > -1720 && b[3] < -820), "building in the cleared block across the creek");
  assert.ok(!d.roads.some((r: number[]) => r[0] <= 7 && r[1] > 1050 && r[1] < 1900 && r[2] > -1720 && r[2] < -820), "inner lane left in the cleared block");
  assert.ok(!d.trees.some(([x, y]: number[]) => x > 1300 && x < 1900 && y > -1720 && y < -1200) && ![...d.open, ...d.park].some((q: number[]) => q[0] > 1050 && q[0] < 1900 && q[1] > -1720 && q[1] < -820), "tree or ground patch left in the cleared block");
  const turn = (q: number[]) => { let s = 0; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) s += q[j] * q[i + 1] - q[i] * q[j + 1]; return s; };
  assert.deepEqual(d.buildings.filter((b: number[]) => turn(b.slice(2)) <= 0).length, 0, "building drawn inside out");
  const cp = d.centralPark, pond = d.water.at(-1);
  assert.ok(cp.trees.length > 1500 && !cp.trees.some((t: number[]) => inside(t[0], t[1], pond) || Math.hypot(t[0] - d.amph[0], t[1] - d.amph[1]) < 28), "Central Park planting is thin or stands in the pond or on the stage");
  const away = (id: string) => l.find((x: any) => x.id === id).at;
  assert.ok(away("ramsheth-thakur-public-school")[0] < -200 && away("sanjivani-international-school")[1] < -300 && away("pandavkada-waterfalls")[0] < -3000);
});

test("map labels never overlap, leave the screen or cover the controls", () => {
  const W = 390, H = 780, bar: [number, number, number, number] = [12, 12, 378, 56];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let run = 0; run < 300; run++) {
    const items = Array.from({ length: 12 }, (_, i) => ({ id: String(i), x: rnd() * 460 - 35, y: rnd() * 300, w: 60 + rnd() * 130, h: 22, keep: i < 2 }));
    const boxes = [...placeLabels(items, [bar], W, H)].flatMap(([id, s]) => { const q = items[+id]; return s ? [[q.x + s.dx - q.w / 2, q.y + s.dy - 11, q.x + s.dx + q.w / 2, q.y + s.dy + 11]] : []; });
    assert.ok(boxes.length > 2);
    [...boxes, bar].forEach((a, i, all) => { assert.ok(a[0] >= 0 && a[1] >= 0 && a[2] <= W && a[3] <= H); all.slice(i + 1).forEach((b) => assert.ok(!(a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]))); });
  }
});

test("every place on the map belongs to exactly one category", () => {
  const landmarks: { name: string; kind: string; proposed?: boolean }[] = JSON.parse(readFileSync(new URL("../src/data/landmarks.json", import.meta.url), "utf8"));
  for (const l of landmarks.filter((x) => !x.proposed)) assert.equal(groups.filter((g) => g.kinds.includes(l.kind)).length, 1, l.name);
  for (const g of groups) assert.ok(landmarks.some((l) => groupOf(l) === g.id), g.name);
});
test("download form needs all details and a correct, unexpired sum", () => {
  const ok = { name: "Test Person", email: "test@example.com", phone: "98765 43210", captcha: "7", item: "Project brochure" };
  assert.equal(downloadSchema.safeParse(ok).success, true);
  for (const bad of [{ name: "" }, { email: "" }, { email: "x" }, { phone: "" }, { phone: "12" }, { captcha: "" }]) assert.equal(downloadSchema.safeParse({ ...ok, ...bad }).success, false, JSON.stringify(bad));
  for (let i = 0; i < 50; i++) {
    const { question, token } = newCaptcha(), [a, b] = question.split(" + ").map(Number), sum = a + b;
    assert.ok(checkCaptcha(token, String(sum))); assert.ok(!checkCaptcha(token, String(sum + 1))); assert.ok(!checkCaptcha(token, ""));
    assert.ok(!checkCaptcha(token, String(sum), Date.now() + 16 * 60_000)); assert.ok(!checkCaptcha(`9${token}`, String(sum)));
  }
});

test("client-marked bungalow rows stay at two to three floors", () => {
  const d = JSON.parse(readFileSync(new URL("../public/data/surroundings.json", import.meta.url), "utf8")), rows = JSON.parse(readFileSync(new URL("../tools/osm/bungalows.json", import.meta.url), "utf8")).strips;
  const within = (x: number, y: number, r: number[]) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
  for (const r of rows) {
    const l = d.buildings.filter((b: number[]) => { const p = b.slice(2), n = p.length / 2; return within(p.reduce((s, v, i) => s + (i % 2 ? 0 : v), 0) / n, p.reduce((s, v, i) => s + (i % 2 ? v : 0), 0) / n, r); });
    assert.ok(l.length >= 3 && l.every((b: number[]) => b[0] <= 10 && b[1] >= 2), "tall building in a bungalow row");
  }
});

test("school grounds: Vishwajyot is listed, Sector 20 park is not, and nothing stands on the courts", () => {
  const d = JSON.parse(readFileSync(new URL("../public/data/surroundings.json", import.meta.url), "utf8")), l = JSON.parse(readFileSync(new URL("../src/data/landmarks.json", import.meta.url), "utf8"));
  const within = (x: number, y: number, r: number[]) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
  const ids = l.map((x: any) => x.id), at = (id: string) => l.find((x: any) => x.id === id);
  assert.ok(ids.includes("vishwajyot-international-school") && !ids.some((i: string) => i.includes("sector-20")));
  const s = d.schools, V = at("vishwajyot-international-school").ring, R = at("ramsheth-thakur-public-school").ring, mid = (r: number[]) => [0, 1].map((k) => r.reduce((t, v, i) => t + (i % 2 === k ? v : 0), 0) / (r.length / 2));
  assert.ok(within(mid(s.turf)[0], mid(s.turf)[1], V) && within(s.yard[0], s.yard[1], V)); assert.equal(s.courts.length, 3);
  for (const q of [...s.courts, s.sand]) assert.ok(within(mid(q)[0], mid(q)[1], R));
  for (const q of [s.turf, s.sand, ...s.courts]) assert.ok(!d.trees.some((t: number[]) => within(t[0], t[1], q)) && !d.buildings.some((b: number[]) => within(b[2], b[3], q)));
});

test("Tata Hospital campus is listed, built up and kept clear of its courts and the road", () => {
  const d = JSON.parse(readFileSync(new URL("../public/data/surroundings.json", import.meta.url), "utf8")), t = JSON.parse(readFileSync(new URL("../src/data/landmarks.json", import.meta.url), "utf8")).find((x: any) => x.kind === "Hospital");
  const within = (x: number, y: number, r: number[]) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
  assert.ok(within(t.at[0], t.at[1], t.ring) && t.dist > 1800 && t.dist < 2400);
  const own = d.buildings.filter((b: number[]) => b[1] > 3); assert.ok(own.length >= 35);
  for (const b of own) for (let i = 2; i < b.length; i += 2) assert.ok(within(b[i], b[i + 1], t.ring), "hospital building outside its campus");
  const inside = d.trees.filter((q: number[]) => within(q[0], q[1], t.ring)); assert.ok(inside.length > 500);
  for (const q of [...d.hospital.courts, d.hospital.field, ...own.map((b: number[]) => b.slice(2))]) assert.ok(!inside.some((p: number[]) => within(p[0], p[1], q)), "tree on a court or building");
});

test("every room of every home has its own place, matching the drawn fixtures", () => {
  const over = (a: number[], b: number[]) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  for (const key of ["typical", "refuge"] as const) for (const [u, plan] of Object.entries<any>(plans[key].units)) {
    plan.rooms.forEach((a: any, i: number) => plan.rooms.slice(i + 1).forEach((b: any) => assert.ok(over(a.r, b.r) < 0.3, `${key} ${u}: ${a.name} and ${b.name} share a spot`)));
    for (const f of plans[key].furniture as any[]) { const kind = ({ bed: "BED", hob: "KITCHEN", wc: "TOILET", sofa: "LIVING" } as Record<string, string>)[f.k]; if (f.u !== u || !kind) continue;
      const size = (f.r[2] - f.r[0]) * (f.r[3] - f.r[1]); assert.ok(plan.rooms.some((r: any) => r.name === kind && over(r.r, f.r) > size * 0.7), `${key} ${u}: ${f.k} is not in a ${kind}`); }
  }
});

test("podium columns stay clear of the pool, courts and planting", () => {
  const within = (x: number, y: number, r: number[][]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  const a = plans.amenity as any; assert.ok(a.towerColumns.length >= 20);
  for (const c of a.towerColumns) { for (const [x, y] of c) { assert.ok(within(x, y, a.outline)); for (const z of Object.values<any>(a.zones)) assert.ok(!within(x, y, z)); } for (const [x, y] of a.trees) assert.ok(!within(x, y, c)); }
});

test("Shop 11 is walled on its west and north sides", () => {
  const inRing = (x: number, y: number, r: number[][]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  const wall = (x: number, y: number) => plans.ground.walls.some((w: number[][][]) => inRing(x, y, w[0]) && !w.slice(1).some((h) => inRing(x, y, h)));
  for (let y = -17; y < -2; y += 1) assert.ok(wall(-14.57, y), `west wall at ${y}`);
  for (let x = -14; x < 5; x += 1) assert.ok(wall(x, -1.45), `north wall at ${x}`);
});

test("Kharghar railway station sits on its tracks beside the highway", () => {
  const read = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8")), s = read("../public/data/station.json"), l = read("../src/data/landmarks.json"), main = read("../public/data/surroundings.json");
  const m = s.model, c = Math.cos(m.turn), n = Math.sin(m.turn), own = (x: number, y: number) => [(x - m.at[0]) * c + (y - m.at[1]) * n, (y - m.at[1]) * c - (x - m.at[0]) * n], pts = (a: number[], from = 0) => { const o: number[][] = []; for (let i = from; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
  const place = l.find((x: any) => x.id === "kharghar-railway-station"); assert.ok(Math.hypot(place.at[0] - m.at[0], place.at[1] - m.at[1]) < 2); assert.ok(place.dist > 3400 && place.dist < 3700);
  assert.equal(m.platforms.length, 5); assert.ok(m.platforms.every((p: number[]) => pts(p).every(([u, v]) => Math.abs(u) < 137 && Math.abs(v) < 37)), "platform outside the station roof");
  const under = (r: number[], from: number) => pts(r, from).some(([x, y]) => { const [u, v] = own(x, y); return Math.abs(u) < 135 && Math.abs(v) < 35; });
  assert.ok(!s.buildings.some((b: number[]) => under(b, 2)) && !s.roads.some((r: number[]) => under(r, 1)) && !s.trees.some((t: number[]) => under(t, 0)), "building, road or tree inside the station");
  for (const b of s.buildings) { const r = pts(b, 2); assert.ok(r.reduce((k, [x, y], i) => { const [u, v] = r[(i + 1) % r.length]; return k + x * v - u * y; }, 0) > 0, "inside-out building"); }
  const west = (x: number, y: number) => (x < -2540 && y < -2100) || (x < -2175 && y < -2460 && y > -3200);
  assert.ok(![...s.buildings, ...main.buildings].some((b: number[]) => pts(b, 2).every(([x, y]) => west(x, y))) && ![...s.roads, ...main.roads].some((r: number[]) => r[0] < 14 && pts(r, 1).some(([x, y]) => west(x, y))) && ![...s.trees, ...main.trees].some(([x, y]: number[]) => west(x, y)), "only the highway, metro and railway belong west of the station");
  assert.ok(s.roads.some((r: number[]) => r[0] === 14 && pts(r, 1).some(([x]) => x < -4000)) && s.rail.some((r: number[]) => pts(r).some(([x]) => x < -3500)), "highway or metro missing west of the station");
  const seen = new Set(main.buildings.map((b: number[]) => `${b[2]},${b[3]}`)); assert.ok(!s.buildings.some((b: number[]) => seen.has(`${b[2]},${b[3]}`)), "building drawn twice");
});

test("Kopra Flyover lifts the highway over the crossing road and meets the ground at both ends", async () => {
  const { flyoverHeight } = await import("../src/three/flyoverLine.ts");
  assert.ok(flyoverHeight(-400, -1622) > 5, "no clearance over the crossing road");
  assert.ok(flyoverHeight(-1151, -2285) > 7, "Kharghar Flyover changed");
  for (const [x, y] of [[-528, -1736], [-279, -1525], [-136, -1490]]) assert.ok(flyoverHeight(x, y) < 0.1, "flyover ends in the air");
});

test("BD Somani School's marker stands on the school's own building", () => {
  const read = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8")), { at: [x, y] } = read("../src/data/landmarks.json").find((m: any) => m.id === "bd-somani-international-school");
  assert.ok(read("../public/data/surroundings.json").buildings.some((b: number[]) => { const u = b.filter((_, i) => i > 1 && i % 2 === 0), v = b.filter((_, i) => i > 1 && i % 2); return b[1] === 1 && x > Math.min(...u) && x < Math.max(...u) && y > Math.min(...v) && y < Math.max(...v); }));
});

test("the airport keeps its real size and place south of Kharghar", () => {
  const read = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8")), a = read("../public/data/airport.json"), m = read("../src/data/landmarks.json").find((x: any) => x.kind === "Airport");
  const [x0, y0, x1, y1] = a.runway; assert.ok(Math.abs(Math.hypot(x1 - x0, y1 - y0) - 3700) < 30, "runway length");
  assert.ok(m.dist > 7200 && m.dist < 7800); assert.ok(Math.hypot(m.at[0] - a.terminal.at[0], m.at[1] - a.terminal.at[1]) < 2);
  const within = (x: number, y: number, r: number[]) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
  for (const [x, y] of [[x0, y0], [x1, y1], a.terminal.at, ...[...a.cargo, ...a.buildings].map((q: number[]) => [q[0], q[1]])]) assert.ok(within(x, y, a.field), "outside the airport fence");
  for (const q of [...a.water, ...a.wetland, ...a.roads.map((r: number[]) => r.slice(1))]) for (let i = 0; i < q.length; i += 2) assert.ok(q[i + 1] <= -2599, "overlaps the main map");
  assert.equal(a.cargo.length, 2); const plan = readFileSync(new URL("../src/three/airportPlan.ts", import.meta.url), "utf8"); assert.ok(!/three"|extrude|box\(/.test(plan), "planned parts stay flat on the ground");
});

test("the highway east of the airport is two plain carriageways and the one beside it stops short", () => {
  const roads: number[][] = JSON.parse(readFileSync(new URL("../public/data/airport.json", import.meta.url), "utf8")).roads;
  // where roads cross a level line, west to east
  const at = (y: number, x0: number, x1: number) => roads.flatMap((r) => { const o: number[] = []; for (let i = 1; i + 3 < r.length; i += 2) if (r[i + 1] > y !== r[i + 3] > y) o.push(r[i] + ((y - r[i + 1]) / (r[i + 3] - r[i + 1])) * (r[i + 2] - r[i])); return o; }).filter((x) => x > x0 && x < x1).sort((a, b) => a - b);
  for (const y of [-4300, -4700, -5000, -5300, -5700, -6000, -6400, -6700]) { const x = at(y, y < -6500 ? 2180 : 2240, 3250); assert.equal(x.length, 2, `carriageways at ${y}: ${x}`); assert.ok(x[1] - x[0] > 15 && x[1] - x[0] < 30, `gap at ${y}`); }
  assert.equal(at(-4000, 3300, 3600).length, 2); for (const y of [-4200, -4700, -5200, -5440]) assert.equal(at(y, 3250, 3600).length, 0, `highway left at ${y}`);
});

test("Sector 19 Playground has its marked courts inside the park, clear of trees and the joggers' path", () => {
  const read = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8")), d = read("../public/data/surroundings.json"), g = d.playground, ring = read("../src/data/landmarks.json").find((x: any) => x.id === "sector-19-playground").ring;
  const within = (x: number, y: number, r: number[]) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
  const size = (r: number[]) => [Math.hypot(r[2] - r[0], r[3] - r[1]), Math.hypot(r[4] - r[2], r[5] - r[3])].sort((a, b) => a - b);
  for (const [k, w, l] of [["multi", 15, 34], ["pickle", 6.1, 13.4], ["badminton", 6.1, 13.4], ["volley", 8, 14]] as const) { const [a, b] = size(g[k]); assert.ok(a >= w && b >= l, `${k} is too small: ${a} x ${b}`); }
  for (const q of [g.jog, g.skate.line, g.multi, g.pickle, g.badminton, g.volley, g.block]) for (let i = 0; i < q.length; i += 2) assert.ok(within(q[i], q[i + 1], ring), "outside the park");
  for (let i = 0; i < 8; i += 2) { // the volleyball court sits inside the skating ring, off its paving
    assert.ok(within(g.volley[i], g.volley[i + 1], g.skate.line));
    for (let j = 0, q = g.skate.line; j < q.length - 2; j += 2) { const a = q[j + 2] - q[j], b = q[j + 3] - q[j + 1], x = g.volley[i] - q[j], y = g.volley[i + 1] - q[j + 1], t = Math.min(1, Math.max(0, (x * a + y * b) / (a * a + b * b || 1))); assert.ok(Math.hypot(x - a * t, y - b * t) > g.skate.w / 2 + 0.5, "volleyball court on the skating ring"); }
  }
  for (const [x, y] of Object.values(g.games) as number[][]) { assert.ok(within(x, y, g.play), "painted game off the play area"); assert.ok(d.trees.every(([a, b]: number[]) => Math.hypot(a - x, b - y) > 4.5), "tree over a painted game"); }
  assert.ok(!within(g.block[0], g.block[1], g.jog), "the building is not part of the garden");
  for (const [x, y] of d.trees) for (const q of [g.multi, g.pickle, g.badminton, g.volley, g.block]) assert.ok(!within(x, y, q), `tree on a court at ${x}, ${y}`);
});
test("Children's Park, Sector 19 keeps its structures inside the park and trees off them", () => {
  const read = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8")), d = read("../public/data/surroundings.json"), g = d.garden, ring = read("../src/data/landmarks.json").find((x: any) => x.id === "children-s-park-sector-19").ring;
  const within = (x: number, y: number, r: number[]) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
  for (const q of [g.plaza, g.play, g.walk, ...g.lawns, ...g.paths]) for (let i = 0; i < q.length; i += 2) assert.ok(within(q[i], q[i + 1], ring), `outside the park at ${q[i]}, ${q[i + 1]}`);
  for (const q of [g.tower, g.swings, g.climber]) assert.ok(within(q[0], q[1], g.play), "play equipment off the play area");
  const clear: number[][] = [[...g.pond.slice(0, 2), g.pond[2] + 1], [...g.stage, 11], [...g.gazebo.slice(0, 2), g.gazebo[2] + 1], ...g.shelters.map((s: number[]) => [s[0], s[1], Math.max(s[2], s[3]) / 2 + 1])];
  for (const [x, y] of d.trees) { for (const q of [g.plaza, g.play, ...g.lawns]) assert.ok(!within(x, y, q), `tree at ${x}, ${y}`); for (const [u, v, r] of clear) assert.ok(Math.hypot(x - u, y - v) > r, `tree on a structure at ${x}, ${y}`); }
});
test("Internal lanes the client marked or approved stay off the map, and the through roads stay on", () => {
  const roads: number[][] = ["surroundings", "station"].flatMap((n) => JSON.parse(readFileSync(new URL(`../public/data/${n}.json`, import.meta.url), "utf8")).roads);
  const near = (x: number, y: number) => roads.some((r) => { for (let i = 1; i + 3 < r.length; i += 2) { const a = r[i + 2] - r[i], b = r[i + 3] - r[i + 1], t = Math.min(1, Math.max(0, ((x - r[i]) * a + (y - r[i + 1]) * b) / (a * a + b * b || 1))); if (Math.hypot(x - r[i] - a * t, y - r[i + 1] - b * t) < 3) return true; } return false; });
  for (const [x, y] of [[-220, -500], [-238, -485], [-128, -531], [-101, -420], [-124, -231], [-37, -283], [12, -325], [-233, -308], [-262, -300], [-186, -335], [-9, -136], [-288, -545], [-180, -44], [-26.2, -84], [124, 50], [226, -108], [60, -152], [240, -315], [268, -460], [285, -463], [290, -545], [240, -610], [300, -689], [-672, -269], [-801, -230], [-838, -510], [-796, -520], [-629, -140], [-488.5, -112], [-472, -150], [-401, -139], [-1010, -89], [-1060, -200], [-960, -471.6], [-938, -367], [-873, -775], [-650, -1168], [-836, -698], [-762, -700], [-855, -950], [-699, -962], [-700, -922], [61, -611], [-817, -597], [-151, -1064], [123, -1188], [185, -1197], [-177, -1379], [-1449, -1186], [-1018, -1262], [-1318, -1438], [-1002.3, -1439.6], [-604.0, -1529.5], [-242.9, -1572.1], [-483.8, -2057.0], [-319.7, -1774.5], [79.3, -1813.5], [-70.0, -2004.0], [-28.0, -1845.2], [109.1, -1638.7], [460.2, -538.5], [436.3, -762.4], [435.5, -947.0], [614.5, -930.5], [524.8, -786.6], [-1671.2, -492.4], [-1693.5, -777.0], [-1720.0, -874.0], [-1721.3, -1102.0], [23.0, 700.0], [194.6, 1338.4], [130.5, 1202.5], [-1144.4, 1518.1], [-1218.7, 1506.3], [-1264.5, 1465.0], [-1082.5, 1306.5], [-1489.0, -1755.5], [-1264.4, -1954.7], [-1090.1, -2021.4], [-2147.6, -2104.5], [-1179.0, -2095.5], [-1800.5, -2312.0], [-1007.6, -1894.2], [-2111.1, -2723.9], [-1980.3, -2881.4], [-2148.6, -2933.6], [-1807.3, -3379.6], [-886.7, -2209.1], [-1134.8, -2410.4], [-905.0, -2283.0]]) assert.ok(!near(x, y), `lane still at ${x}, ${y}`);
  for (const [x, y] of [[-274, -453], [-189, -427], [-120, -477], [-87, -183], [-166, -396], [-32, -60], [185, 40], [209, -68], [200, -484], [211, -500], [270, -560], [326, -450], [-1100, -178], [-1000, -181], [-560, -126], [-1060, -365], [-1031, -400], [-821, -1064.5], [-905.9, -700], [-761.7, -660], [-600, -920], [68.7, -1288.8], [-1300.1, -1319.7], [-791.1, -1411.3], [-665.7, -1699.8], [-113.9, -1862.2], [-422.8, -1924.4], [626.6, -522.0], [521.5, -950.0], [-1550.2, -700.4], [112.8, 759.9], [70.8, 1294.5], [-1000.3, 1380.3], [-1897.5, -1920.1], [-1704.1, -2594.8], [-1186.0, -2536.4]]) assert.ok(near(x, y), `road missing at ${x}, ${y}`);
});
test("Sector 24 park walks are lined with trees that stay off the walks and water", () => {
  const read = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8")), d = read("../public/data/surroundings.json"), ring = read("../src/data/landmarks.json").find((x: any) => x.id === "central-park-sector-24").ring;
  const within = (x: number, y: number, r: number[]) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
  const t = d.trees.filter((q: number[]) => within(q[0], q[1], ring)); assert.ok(t.length > 150, `only ${t.length} trees`);
  for (const [x, y] of t) assert.ok(![...d.walks, ...d.water].some((q: number[]) => within(x, y, q)), `tree on a walk or in water at ${x}, ${y}`);
});
test("Central Park metro station has two tracks running through it for the trains", () => {
  const read = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8")), d = read("../public/data/surroundings.json"), m = read("../src/data/landmarks.json").find((x: any) => x.kind === "Metro");
  const near = d.stations.filter((q: number[]) => Math.hypot(q[0] - m.at[0], q[1] - m.at[1]) < 160); assert.equal(near.length, 1);
  const xs = [0, 2, 4, 6].map((i) => near[0][i]), through = d.rail.filter((r: number[]) => r.some((_, i) => i % 2 === 0 && i + 3 < r.length && (r[i + 1] - m.at[1]) * (r[i + 3] - m.at[1]) < 0 && r[i] > Math.min(...xs) - 30 && r[i] < Math.max(...xs) + 30));
  assert.equal(through.length, 2);
});
test("six metro trains run between the first and last station, three each way, without touching", () => {
  const two = (a: number[]) => Array.from({ length: a.length / 2 }, (_, i) => [a[2 * i], a[2 * i + 1]] as [number, number]), maps = ["surroundings", "station"].map((n) => JSON.parse(readFileSync(new URL(`../public/data/${n}.json`, import.meta.url), "utf8")));
  const run = metroRun(maps.flatMap((d) => d.rail).map(two), maps.flatMap((d) => d.stations).map(two))!; assert.ok(run);
  for (const k of [run.up, run.down]) { assert.equal(k.stops.length, 8); assert.ok(k.stops[0] > TRAIN && k.far[k.far.length - 1] - k.stops[7] > TRAIN, "room for a whole train at both ends"); }
  const ends = [run.up.stops[0], run.up.stops[7]].map((s) => pointAt(run.up, s)); let old = trainsAt(run, 0);
  for (let t = 0.25; t < run.loop + 1; t += 0.25) {
    const now = trainsAt(run, t); assert.equal(now.length, TRAINS); assert.ok(Math.abs(now.filter((w) => w.track === run.up).length - 3) <= 1, `uneven at ${t}`);
    now.forEach((w, i) => {
      if (w.track === old[i].track) { assert.ok(w.at - old[i].at >= 0 && w.at - old[i].at < 6.2, `jump at ${t}`); }
      else assert.ok(ends.some((e) => { const p = pointAt(w.track, w.at); return Math.hypot(p[0] - e[0], p[1] - e[1]) < 8; }), `turned round outside a station at ${t}`);
      for (const o of now) if (o !== w && o.track === w.track) assert.ok(Math.abs(o.at - w.at) > TRAIN + 50, `too close at ${t}`);
    });
    old = now;
  }
});

test("the guided tour shows real places, floors and homes, and its facts match the building", () => {
  const places: { id: string; kind: string; dist: number }[] = JSON.parse(readFileSync(new URL("../src/data/landmarks.json", import.meta.url), "utf8"));
  const ids = new Set<string>(places.map((l) => l.id)), stop = (id: string) => TOUR.find((s) => s.id === id)!;
  for (const { look, seconds } of TOUR) {
    if (look.place) assert.ok(ids.has(look.place), look.place);
    if (look.floor) assert.ok(levelById.has(look.floor));
    if (look.unit) assert.ok(unitById.has(look.unit));
    assert.ok(seconds >= 8, "time to arrive and read");
  }
  const all = [...unitById.values()], n = (b: number) => all.filter((u) => u.bhk === b).length, schools = places.filter((l) => l.kind === "School");
  assert.match(stop("welcome").text, new RegExp(`^${all.length} homes and ${shops.length} shops on ${levels.length} levels`));
  assert.match(stop("levels").text, new RegExp(`${n(2)} with two bedrooms, ${n(3)} with three and ${n(4)} with four`));
  assert.ok(schools.length === 4 && schools.every((l) => l.dist < 700));
  assert.equal(Math.round(places.find((l) => l.id === stop("metro").look.place)!.dist / 10) * 10, 380);
  assert.deepEqual(["two", "three", "four"].map((k) => unitById.get(stop(k).look.unit!)!.bhk), [2, 3, 4]);
  assert.doesNotMatch(TOUR.map((s) => s.title + s.text + s.note).join(" "), /sq|carpet|monsoon/i); // flat areas are never shown
});

test("every flight of the drone film stays above the ground and out of the buildings", () => {
  const read = (n: string) => JSON.parse(readFileSync(new URL(`../public/data/${n}.json`, import.meta.url), "utf8")), d = read("surroundings"), s = read("station");
  type Grid = { x0: number; y0: number; step: number; rows: number[][] };
  const covers = (g: Grid, x: number, y: number) => x >= g.x0 && y >= g.y0 && x < g.x0 + g.step * (g.rows[0].length - 1) && y < g.y0 + g.step * (g.rows.length - 1);
  const ground = (x: number, y: number) => { const g: Grid = d.patches.find((p: Grid) => covers(p, x, y)) ?? d.hills, i = Math.floor((x - g.x0) / g.step), j = Math.floor((y - g.y0) / g.step); return Math.max(0, ...[[0, 0], [1, 0], [0, 1], [1, 1]].map(([a, b]) => g.rows[j + b]?.[i + a] ?? 0)); }; // as drawn: fine ground replaces the coarse hills
  const blocks: number[][] = [...d.buildings, ...s.buildings], inside = (q: number[], x: number, y: number) => { let c = false; for (let i = 2, j = q.length - 2; i < q.length; j = i, i += 2) if (q[i + 1] > y !== q[j + 1] > y && x < ((q[j] - q[i]) * (y - q[i + 1])) / (q[j + 1] - q[i + 1]) + q[i]) c = !c; return c; };
  const pos = new Vector3(), at = new Vector3();
  for (const { look, seconds } of FILM) {
    const id = look.shot as ShotId; assert.ok(id in SHOTS); if (id === "metro") continue;
    for (let k = 0; k <= 1.0001; k += 0.02) {
      poseAt(id, k * seconds, seconds, pos, at); const x = pos.x, y = -pos.z, h = pos.y;
      assert.ok(h > ground(x, y) + 1.5, `${id} ${k.toFixed(2)} is ${(h - ground(x, y)).toFixed(1)} m above the ground`);
      for (const q of blocks) if (inside(q, x, y)) assert.ok(h > q[0] + ground(x, y) + 2, `${id} ${k.toFixed(2)} flies through a building ${q[0]} m tall`);
      assert.ok(pos.distanceTo(at) > 0.5, id);
    }
  }
});

test("the metro ride ends with its train standing in Central Park station", () => {
  const d = JSON.parse(readFileSync(new URL("../public/data/surroundings.json", import.meta.url), "utf8")), ring = (q: number[]) => Array.from({ length: q.length / 2 }, (_, i): [number, number] => [q[i * 2], q[i * 2 + 1]]);
  const run = metroRun(d.rail.map(ring), d.stations.map(ring), ring(d.stations[2]))!;
  for (const now of [0, 77, 500]) { const b = boarding(run, now, 28)!, w = trainsAt(run, b.start + 28)[b.train]; assert.ok(b.start >= now); assert.ok(w.track === run.down && Math.abs(w.at - run.home!) < 0.1); }
});

test("the plane lands on the runway, and the car ends in a bay that is free", () => {
  const a = JSON.parse(readFileSync(new URL("../public/data/airport.json", import.meta.url), "utf8")), p = new Vector3(), q = new Vector3();
  assert.deepEqual(RUNWAY, a.runway);
  planeAt(0, p); assert.ok(p.y > 10 && p.y < 20); planeAt(TOUCH, p); assert.ok(Math.abs(p.y + 0.3) < 0.01);
  for (let t = 0.1, last = -1e9; t < 11; t += 0.1) { planeAt(t, q); assert.ok(q.x > last, "never rolls back"); last = q.x; }
  carAt(1, p, q); assert.ok(Math.hypot(p.x - BAY[0], -p.z - BAY[1]) < 0.01);
  const bays: number[][] = plans.parking.bays.car, i = bays.findIndex((b) => b[0] === BAY[0] && b[1] === BAY[1]), roll = (n: number) => { const v = Math.sin(n * 12.9898 + 78.233 + 37.719) * 43758.5453; return v - Math.floor(v); }; // the same rule as `parked` in src/lib/plans.ts
  const order = bays.map((_, n) => n).sort((x, y) => roll(x) - roll(y)); assert.ok(i >= 0 && order.indexOf(i) >= Math.round(bays.length * 0.88));
});
