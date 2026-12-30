/** Illustrative furniture, placed at the positions drawn in the CAD file. Local space: +z is the front, y up. */
import * as THREE from "three";
import { box, cyl, Parts } from "./kit";
import type { Item, Rect } from "@/lib/plans";

const WOOD = "#6f4830", WALNUT = "#4b3022", CREAM = "#e6dccb", TAUPE = "#a8977f", OLIVE = "#6d7350", WHITE = "#f7f5f0", GOLD = "#b8924e", DARK = "#2b2d2f", STONE = "#d9d2c5";
type Build = (w: number, d: number) => Parts; // w along x, d along z (depth)

const kit: Record<string, Build> = {
  bed: (w, d) => {
    const p = new Parts(), bw = Math.min(1.65, w - 0.7), t = (w - bw) / 2;
    p.add(box(w * 0.98, 1.15, 0.07, 0, 0.575, -d / 2 + 0.04), WALNUT).add(box(bw + 0.08, 0.26, d - 0.1, 0, 0.15, 0.03), WOOD).add(box(bw, 0.24, d - 0.16, 0, 0.4, 0.04, 0.07), WHITE);
    p.add(box(bw + 0.04, 0.09, d * 0.55, 0, 0.51, d * 0.2, 0.04), CREAM).add(box(bw + 0.07, 0.1, d * 0.2, 0, 0.525, d * 0.32, 0.04), TAUPE);
    for (const s of [-1, 1]) {
      p.add(box(bw * 0.42, 0.15, 0.4, s * bw * 0.24, 0.6, -d / 2 + 0.33, 0.07), WHITE).add(box(bw * 0.3, 0.14, 0.24, s * bw * 0.2, 0.62, -d / 2 + 0.56, 0.06), OLIVE);
      p.add(box(t - 0.06, 0.42, 0.38, s * (bw / 2 + t / 2), 0.21, -d / 2 + 0.26), WOOD).add(cyl(0.025, 0.2, s * (bw / 2 + t / 2), 0.52, -d / 2 + 0.25), GOLD).add(cyl(0.12, 0.17, s * (bw / 2 + t / 2), 0.69, -d / 2 + 0.25, 14, 0.09), "#fff1d6");
    }
    return p;
  },
  sofa: (w, d) => {
    const p = new Parts();
    p.add(box(w, 0.24, d, 0, 0.2, 0, 0.05), TAUPE).add(box(w, 0.5, 0.22, 0, 0.55, -d / 2 + 0.11, 0.08), TAUPE);
    for (const s of [-1, 1]) p.add(box(0.2, 0.34, d, s * (w / 2 - 0.1), 0.45, 0, 0.07), TAUPE);
    const n = 3, c = (w - 0.42) / n;
    for (let i = 0; i < n; i++) p.add(box(c - 0.02, 0.17, d - 0.28, -w / 2 + 0.21 + c * (i + 0.5), 0.4, 0.1, 0.06), CREAM).add(box(c - 0.06, 0.34, 0.15, -w / 2 + 0.21 + c * (i + 0.5), 0.63, -d / 2 + 0.28, 0.07), i === 1 ? OLIVE : CREAM);
    return p;
  },
  chair: (w, d) => new Parts().add(box(w * 0.86, 0.2, d * 0.86, 0, 0.26, 0, 0.08), OLIVE).add(box(w * 0.86, 0.5, 0.18, 0, 0.52, -d * 0.34, 0.08), OLIVE).add(box(0.15, 0.32, d * 0.8, -w * 0.36, 0.42, 0, 0.06), OLIVE).add(box(0.15, 0.32, d * 0.8, w * 0.36, 0.42, 0, 0.06), OLIVE).add(box(w * 0.55, 0.12, d * 0.6, 0, 0.4, 0.05, 0.05), CREAM),
  table: (w, d) => new Parts().add(box(w * 0.98, 0.05, d * 0.98, 0, 0.36, 0, 0.02), STONE).add(box(w * 0.7, 0.32, d * 0.55, 0, 0.17, 0), GOLD).add(cyl(0.06, 0.16, w * 0.15, 0.46, 0), OLIVE),
  dining: (w, d) => {
    const p = new Parts(), long = w > d, L = Math.max(w, d), S = Math.min(w, d), tw = S > 1.25 ? 0.85 : 0.7, tl = L > 2 ? 1.65 : 1.05, n = L > 2 ? 3 : 2;
    const at = (a: number, b: number) => (long ? [a, b] : [b, a]) as [number, number];
    p.add(box(long ? tl : tw, 0.05, long ? tw : tl, 0, 0.75, 0, 0.02), WOOD).add(box(long ? tl * 0.5 : 0.14, 0.72, long ? 0.14 : tl * 0.5, 0, 0.37, 0), WALNUT).add(cyl(0.08, 0.12, 0, 0.84, 0), GOLD);
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
      const [x, z] = at(((i + 0.5) / n - 0.5) * tl, s * (tw / 2 + 0.17)), [bx, bz] = at(((i + 0.5) / n - 0.5) * tl, s * (tw / 2 + 0.37));
      p.add(box(0.42, 0.08, 0.42, x, 0.45, z, 0.03), CREAM).add(box(long ? 0.42 : 0.05, 0.48, long ? 0.05 : 0.42, bx, 0.7, bz, 0.02), CREAM).add(box(0.34, 0.41, 0.34, x, 0.205, z), WALNUT);
    }
    return p;
  },
  wardrobe: (w, d) => { const p = new Parts().add(box(w, 2.15, d, 0, 1.075, 0), WOOD); const n = Math.round(w / 0.55); for (let i = 0; i < n; i++) p.add(box(w / n - 0.02, 2.05, 0.02, -w / 2 + (w / n) * (i + 0.5), 1.08, d / 2 + 0.01), i % 2 ? "#7d5439" : "#75503a").add(box(0.015, 0.5, 0.02, -w / 2 + (w / n) * (i + (i % 2 ? 0.12 : 0.88)), 1.1, d / 2 + 0.03), GOLD); return p; },
  fridge: (w, d) => new Parts().add(box(w, 1.8, d, 0, 0.9, 0, 0.03), "#8e9396").add(box(w * 0.98, 0.015, 0.01, 0, 1.15, d / 2 + 0.005), DARK),
  hob: (w, d) => { const p = new Parts().add(box(w, 0.02, d, 0, 0.9, 0), DARK); for (const s of [-1, 1]) p.add(cyl(0.08, 0.02, w > d ? s * w * 0.25 : 0, 0.92, w > d ? 0 : s * d * 0.25), "#777"); return p; },
  sink: (w, d) => new Parts().add(box(w, 0.02, d, 0, 0.895, 0), "#a9adaf").add(box(w * 0.8, 0.02, d * 0.75, 0, 0.9, 0), "#6e7477"),
  wc: (w, d) => new Parts().add(box(w * 0.85, 0.38, d * 0.62, 0, 0.2, d * 0.14, 0.12), WHITE).add(box(w * 0.95, 0.42, d * 0.28, 0, 0.55, -d * 0.35, 0.04), WHITE).add(box(w * 0.88, 0.04, d * 0.62, 0, 0.41, d * 0.14, 0.02), "#fff"),
  basin: (w, d) => new Parts().add(box(w, 0.4, d, 0, 0.62, 0), WOOD).add(box(w, 0.12, d, 0, 0.87, 0, 0.04), WHITE),
  washer: (w, d) => new Parts().add(box(w, 0.85, d, 0, 0.425, 0, 0.02), WHITE).add(cyl(0.15, 0.02, 0, 0.45, 0, 18).rotateX(0), "#888"),
  treadmill: (w, d) => new Parts().add(box(w, 0.16, d, 0, 0.1, 0), DARK).add(box(w, 0.9, 0.06, 0, 0.65, -d / 2 + 0.15), "#555"),
  bike: (w, d) => new Parts().add(box(0.12, 0.6, d * 0.7, 0, 0.35, 0), DARK).add(box(0.25, 0.08, 0.28, 0, 0.8, d * 0.2), "#8a5a3a"),
  "bench-press": (w, d) => new Parts().add(box(w * 0.7, 0.1, 0.3, 0, 0.45, 0), "#8a5a3a").add(box(w * 0.5, 0.4, 0.12, 0, 0.2, 0), DARK),
  rack: (w, d) => new Parts().add(box(w, 0.08, 0.08, 0, 1.6, 0), DARK).add(box(0.08, 1.6, 0.08, -w / 2.2, 0.8, 0), DARK).add(box(0.08, 1.6, 0.08, w / 2.2, 0.8, 0), DARK),
  umbrella: () => new Parts().add(cyl(0.04, 2.4, 0, 1.2, 0), WALNUT).add(cyl(1.5, 0.5, 0, 2.5, 0, 6, 0.05), "#f3eadb").add(cyl(0.45, 0.05, 0, 0.7, 0), WOOD),
  bench: (w, d) => new Parts().add(box(w, 0.08, d * 0.7, 0, 0.45, 0), WOOD).add(box(w * 0.9, 0.42, 0.1, 0, 0.21, 0), DARK),
  lounger: (w, d) => new Parts().add(box(w * 0.75, 0.12, 0.62, 0.15, 0.32, 0.25, 0.05), CREAM).add(box(0.6, 0.12, 0.62, -w * 0.32, 0.48, 0.25, 0.05).rotateZ(0), CREAM),
  merry: () => new Parts().add(cyl(0.86, 0.1, 0, 0.3, 0, 20), "#d8473d").add(cyl(0.05, 0.9, 0, 0.6, 0), "#e8b53c").add(cyl(0.5, 0.05, 0, 0.75, 0, 20), "#3c86c4"),
  playset: (w) => { const p = new Parts(); for (const a of [-1, 1]) for (const b of [-1, 1]) p.add(box(0.1, 2.3, 0.1, a * 0.55 - 0.3, 1.15, b * 0.55), WOOD); return p.add(box(1.3, 0.1, 1.3, -0.3, 1.2, 0), "#e8b53c").add(cyl(1.05, 0.7, -0.3, 2.6, 0, 4, 0.02), "#d8473d").add(box(1.6, 0.08, 0.5, 0, 0, 0).rotateZ(-0.72).translate(0.85, 0.68, 0), "#3c86c4"); },
  seesaw: (w) => new Parts().add(box(w, 0.08, 0.25, 0, 0, 0).rotateZ(0.16).translate(0, 0.5, 0), "#3c86c4").add(cyl(0.2, 0.5, 0, 0.25, 0, 4, 0.05), "#d8473d"),
  swing: (w) => { const p = new Parts().add(box(w * 0.85, 0.09, 0.09, 0, 2, 0), WOOD); for (const s of [-1, 1]) p.add(box(0.09, 2, 0.09, s * w * 0.4, 1, 0.35), WOOD).add(box(0.09, 2, 0.09, s * w * 0.4, 1, -0.35), WOOD).add(box(0.45, 0.05, 0.2, s * 0.5, 0.5, 0), "#d8473d").add(box(0.02, 1.5, 0.02, s * 0.5, 1.25, 0), DARK); return p; },
};
const alias: Record<string, string> = { dining4: "dining", dining6: "dining" };
const TURN = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 } as const;

export function placeItem(out: Parts, it: Item, y = 0) {
  const make = kit[alias[it.k] ?? it.k];
  if (!make) return;
  const [x0, y0, x1, y1] = it.r, w = x1 - x0, h = y1 - y0, f = it.f ?? "s", side = f === "e" || f === "w";
  const m = new THREE.Matrix4().makeRotationY(TURN[f]).setPosition((x0 + x1) / 2, y, -(y0 + y1) / 2);
  out.place(make(side ? h : w, side ? w : h), m);
}
/** Worktops on both long walls of a kitchen, leaving a walkway, with the fridge bay left clear. */
export function kitchen(out: Parts, r: Rect, items: Item[], y = 0) {
  const [x0, y0, x1, y1] = r, d = 0.56;
  for (const s of [0, 1]) {
    const a: Rect = s ? [x1 - d, y0 + 0.05, x1, y1 - 0.05] : [x0, y0 + 0.05, x0 + d, y1 - 0.05];
    const fr = items.find((i) => i.k === "fridge" && i.r[0] < a[2] && i.r[2] > a[0]);
    if (fr) { if ((fr.r[1] + fr.r[3]) / 2 > (y0 + y1) / 2) a[3] = Math.min(a[3], fr.r[1] - 0.03); else a[1] = Math.max(a[1], fr.r[3] + 0.03); }
    const L = a[3] - a[1], cx = (a[0] + a[2]) / 2, cz = -(a[1] + a[3]) / 2;
    out.add(box(d - 0.04, 0.85, L, cx, y + 0.43, cz), "#7a5941").add(box(d, 0.04, L, cx, y + 0.87, cz), "#efe9df");
  }
}
/** Media unit facing the sofa. */
export function mediaWall(out: Parts, living: Rect, sofa: Item, y = 0) {
  if (sofa.f !== "e" && sofa.f !== "w") {
    const cx = (sofa.r[0] + sofa.r[2]) / 2, z = sofa.f === "s" ? -living[1] - 0.18 : -living[3] + 0.18;
    out.add(box(1.5, 0.4, 0.34, cx, y + 0.22, z), WALNUT).add(box(1.25, 0.72, 0.05, cx, y + 0.95, z), "#141617");
    return;
  }
  const cz = -(sofa.r[1] + sofa.r[3]) / 2, x = sofa.f === "e" ? living[2] - 0.18 : living[0] + 0.18;
  out.add(box(0.34, 0.4, 1.8, x, y + 0.22, cz), WALNUT).add(box(0.05, 0.72, 1.25, x + (sofa.f === "e" ? 0.12 : -0.12), y + 0.95, cz), "#141617");
}
export function rug(out: Parts, sofa: Item, y = 0) {
  const cx = (sofa.r[0] + sofa.r[2]) / 2, cy = (sofa.r[1] + sofa.r[3]) / 2, k = { n: [0, 1], s: [0, -1], e: [1, 0], w: [-1, 0] }[sofa.f ?? "s"];
  out.add(box(k[0] ? 1.7 : 2.3, 0.02, k[0] ? 2.3 : 1.7, cx + k[0] * 1.0, y + 0.02, -(cy + k[1] * 1.0)), "#cbbfa8");
}
