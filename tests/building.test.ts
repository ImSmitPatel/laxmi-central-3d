import { placeLabels } from "../src/lib/labels.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { levels, searchUnits, shops, unitById, units, unitsOn } from "../src/lib/building.ts";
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
  assert.equal(l.length, 17); assert.ok(d.buildings.length > 2500); assert.ok(d.rail.length > 0);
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
