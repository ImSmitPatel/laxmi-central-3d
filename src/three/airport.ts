import * as THREE from "three";
import type { Ring } from "@/lib/plans";
import { box, extrude, hash, Parts } from "./kit";
import { bar } from "./station";
import { paintPlan, PLAN_NAMES } from "./airportPlan";
import { forecourt, paintTerminal, terminal } from "./terminal";

/** Navi Mumbai International Airport, prepared by tools/osm/airport.py: site metres. Terminal 1 itself is in terminal.ts. */
export interface AirportData {
  tracks: number[][]; field: number[]; aprons: number[][]; tar: number[][]; concrete: number[][]; taxiways: number[][]; runway: number[]; ponds: number[][]; drains: number[][]; cargo: number[][]; buildings: number[][];
  terminal: { at: number[]; turn: number };
}
type Fill = (r: Ring, c: string) => void; type Strip = (r: Ring, w: number, c: string) => void;
const pairs = (a: number[]): Ring => { const o: Ring = []; for (let i = 0; i + 1 < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
const SOIL = "#a3927a", GRASS = "#8f9c60", CONCRETE = "#bdb6a7", TAR = "#6a6a69", RUNWAY = "#4b4c4e", WHITE = "#ece9e0", YELLOW = "#d9b24a", WATER = "#4f8ea6";

/** Runway frame: a point d metres from the west end and o metres to the north of the centre line. */
function alongRunway([x0, y0, x1, y1]: number[]) { const L = Math.hypot(x1 - x0, y1 - y0), t = [(x1 - x0) / L, (y1 - y0) / L]; return { L, at: (d: number, o: number): [number, number] => [x0 + t[0] * d - t[1] * o, y0 + t[1] * d + t[0] * o] }; }

/** From Terminal 1's own axes to site metres. */
function ownAxes({ terminal: { at: [x, y], turn } }: AirportData, r: Ring): Ring { const c = Math.cos(turn), s = Math.sin(turn); return r.map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]); }
/** Names of the planned parts, lying on the ground. */
export const planNames = (a: AirportData) => PLAN_NAMES.map(([lines, u, v, width]) => ({ lines, width, turn: a.terminal.turn, at: ownAxes(a, [[u, v]])[0] }));

/** Open ground inside the fence, painted below water and roads. */
export function paintField(a: AirportData, fill: Fill, strip: Strip) { const { L, at } = alongRunway(a.runway); fill(pairs(a.field), SOIL); strip([at(-420, 70), at(L + 330, 70)], 500, GRASS); paintPlan((r, c) => fill(ownAxes(a, r), c), (r, w, c) => strip(ownAxes(a, r), w, c)); } // grass either side of the runway and taxiways
/** Aprons, taxiways, the runway with its markings, ponds, and the railway lines around the airport. */
export function paintAirport(a: AirportData, fill: Fill, strip: Strip) {
  a.tracks.forEach((q) => strip(pairs(q), 4.8, "#91887b"));
  a.ponds.forEach((q) => fill(pairs(q), WATER)); a.drains.forEach((q) => strip(pairs(q), 12, WATER));
  a.taxiways.forEach((q) => strip(pairs(q), 25, TAR)); a.tar.forEach((q) => fill(pairs(q), TAR));
  [...a.aprons, ...a.concrete].forEach((q) => fill(pairs(q), CONCRETE));
  const { L, at } = alongRunway(a.runway), mark = (d: number, e: number, o: number, w: number) => strip([at(d, o), at(e, o)], w, WHITE);
  strip([at(-60, 0), at(L + 60, 0)], 75, TAR); strip([at(0, 0), at(L, 0)], 60, RUNWAY);
  a.taxiways.forEach((q) => strip(pairs(q), 0.9, YELLOW));
  for (const o of [-28.5, 28.5]) mark(0, L, o, 1.2);
  for (let d = 130; d < L - 150; d += 60) mark(d, d + 34, 0, 1.2);
  for (const end of [0, 1]) { const s = (d: number) => (end ? L - d : d); for (let i = 0; i < 6; i++) for (const k of [-1, 1]) mark(s(8), s(48), k * (4.2 + i * 4), 2.1); for (const k of [-1, 1]) { mark(s(400), s(460), k * 11, 9); for (const d of [150, 300, 600]) mark(s(d), s(d + 22), k * 11, 6); } }
  paintTerminal((r, c) => fill(ownAxes(a, r), c), (r, w, c) => strip(ownAxes(a, r), w, c));
}

/** Airliner about 38 m long, nose towards +v. Plain white with a coloured tail, not any airline's livery. */
function airliner(tail: string) {
  const p = new Parts(), body = "#f4f3ef", grey = "#c3c7c9";
  p.add(new THREE.CapsuleGeometry(2, 30, 4, 12).rotateX(Math.PI / 2).translate(0, 3.9, 0), body);
  p.add(new THREE.ConeGeometry(1.9, 8, 12).rotateX(Math.PI / 2).translate(0, 4.4, 20), body);
  const blade = (pts: Ring, h: number, t: number, c: string) => p.add(extrude([pts], h, h + t), c);
  for (const k of [-1, 1]) {
    const w: Ring = [[k * 1.5, 5], [k * 17, -6], [k * 17, -8], [k * 1.5, -2.5]], e: Ring = [[k * 0.8, -15.5], [k * 6.3, -19], [k * 6.3, -20.5], [k * 0.8, -19]];
    blade(k > 0 ? [...w].reverse() : w, 3.1, 0.5, grey); blade(k > 0 ? [...e].reverse() : e, 5, 0.35, grey);
    p.add(new THREE.CylinderGeometry(1.15, 1, 4.2, 12).rotateX(Math.PI / 2).translate(k * 5.9, 2.1, -1.6), "#8d979d");
    p.add(box(0.5, 1.8, 1.2, k * 3, 0.9, 2), "#3a3c3e");
  }
  p.add(box(0.4, 1.8, 0.9, 0, 0.9, -13), "#3a3c3e");
  p.add(new THREE.ExtrudeGeometry(new THREE.Shape([[14.5, 5.3], [19.6, 5.3], [21, 12], [18.6, 12]].map(([z, y]) => new THREE.Vector2(z, y))), { depth: 0.4, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.2, 0, 0), tail);
  return p;
}

/** Control tower north of the runway: a slim shaft that flares out to a dark glass cab. */
function tower(p: Parts, glass: Parts, x: number, y: number) {
  const ring = (r0: number, r1: number, h0: number, h1: number) => new THREE.CylinderGeometry(r1, r0, h1 - h0, 12).translate(x, (h0 + h1) / 2, -y);
  p.add(ring(4.2, 3.8, 0, 33), "#c9c2b2"); p.add(ring(3.8, 7.6, 33, 38), "#8f8a80"); glass.add(ring(7, 8.2, 38, 42), "#fff"); p.add(ring(8.8, 8.4, 42, 43.2), "#8f8a80"); p.add(ring(0.25, 0.1, 43, 50), "#8d9092");
  p.add(box(34, 9, 20, x + 4, 4.5, -(y + 22)), "#d6d0c2"); p.add(box(35, 0.8, 21, x + 4, 9.4, -(y + 22)), "#c4beb2");
}

export function* airport(a: AirportData, M: { roof: THREE.Material; shop: THREE.Material }): Generator<void, THREE.Group> {
  const g = new THREE.Group(), p = new Parts(), glass = new Parts(), own = new Parts(), ownGlass = new Parts(), ownShell = new Parts(), shell = new Parts(), t = a.terminal;
  const frame = new THREE.Matrix4().makeRotationY(t.turn).setPosition(t.at[0], 0, -t.at[1]), gates = terminal(own, ownGlass, ownShell); yield;
  forecourt(own); yield;
  const TAILS = ["#3d5f9e", "#b3423a", "#2f7f86", "#d08a2e"], spot = (u: number, v: number, turn: number, size = 1) => new THREE.Matrix4().makeRotationY(turn).scale(new THREE.Vector3(size, size, size)).setPosition(u, 0, -v);
  gates.forEach((q, i) => { if (q.busy) own.place(airliner(TAILS[i % 4]), spot(q.u, q.v, q.s > 0 ? Math.PI : 0)); });
  p.place(own, frame); glass.place(ownGlass, frame); shell.place(ownShell, frame); tower(p, glass, -432, -7038); yield;
  // aircraft elsewhere: two on the cargo apron, one on the runway about to leave
  const { L, at } = alongRunway(a.runway), face = t.turn;
  const park = (x: number, y: number, turn: number, c: string, size = 1) => p.place(airliner(c), spot(x, y, turn, size));
  const [rx, ry] = at(210, 0); park(rx, ry, face - Math.PI / 2, TAILS[0], 1.15);
  const shed = (q: number[], h: number, wall: string, top: string) => { const r = pairs(q); p.add(extrude([r], 0, h), wall); const c = r.reduce((s, [x, y]) => [s[0] + x / r.length, s[1] + y / r.length], [0, 0]); p.add(extrude([r.map(([x, y]): [number, number] => [x + (x - c[0]) * 0.015, y + (y - c[1]) * 0.015])], h, h + 0.8), top); return c; };
  a.cargo.forEach((q, i) => { const [x, y] = shed(q, i ? 12 : 18, "#c9c6bd", "#dedcd4"), r = pairs(q); if (i) return; for (let k = 1; k < 8; k++) { const f = k / 8, m = (b: number[], e: number[]) => [b[0] + (e[0] - b[0]) * f, 19.1, b[1] + (e[1] - b[1]) * f]; bar(p, m(r[0], r[1]), m(r[3], r[2]), 1.6, "#c2c0b8", 0.8); } for (const o of [-60, 45]) park(x + o * Math.cos(face) + 145 * Math.sin(face), y + o * Math.sin(face) - 145 * Math.cos(face), face, TAILS[(o > 0 ? 1 : 2)], 1.2); });
  a.buildings.forEach((q, i) => shed(q, 8 + Math.round(hash(i, 4) * 6), "#d6d0c2", "#c4beb2"));
  for (let d = 0; d <= L; d += 60) for (const o of [-31, 31]) { const [x, y] = at(d, o); glass.add(box(1.5, 0.7, 1.5, x, 0.35, -y), "#fff"); } // runway edge lights
  const gold = (M.roof as THREE.MeshStandardMaterial).clone(); gold.roughness = 0.5; gold.metalness = 0.18; // brushed metal
  for (const [q, m] of [[p, M.roof], [glass, M.shop], [shell, gold]] as const) { const e = new THREE.Mesh(q.build(), m); e.raycast = () => {}; g.add(e); yield; }
  g.position.y = -0.3;
  return g;
}
