/** Keeps map labels clear of each other, the screen edges and the controls. All values are screen pixels. */
export interface LabelBox { id: string; x: number; y: number; w: number; h: number; keep?: boolean }
export type Rect = [left: number, top: number, right: number, bottom: number];
export interface Shift { dx: number; dy: number }
const GAP = 4;
const hits = (a: Rect, b: Rect) => a[0] < b[2] + GAP && a[2] > b[0] - GAP && a[1] < b[3] + GAP && a[3] > b[1] - GAP;

/** `blocked` are controls; `clear` is lettering on the ground that labels should not cover. `items` come most important first. A label with no free spot near its marker gets null and is hidden. */
export function placeLabels(items: LabelBox[], blocked: Rect[], width: number, height: number, last: Map<string, Shift | null> = new Map(), clear: Rect[] = []) {
  const taken = [...blocked, ...clear], out = new Map<string, Shift | null>();
  for (const { id, x, y, w, h, keep } of items) {
    out.set(id, null);
    if (x < 0 || y < 0 || x > width || y > height || w + GAP * 2 > width) continue;
    if (!keep && blocked.some((r) => x > r[0] && x < r[2] && y > r[1] && y < r[3])) continue; // its marker is behind a panel
    const side = Math.max(0, w / 2 - 8), row = h + GAP + 1, options: Shift[] = [];
    for (const r of [0, -1, 1, -2, 2, -3, 3, -4, 4]) for (const s of [0, side, -side]) options.push({ dx: s, dy: r * row });
    options.sort((a, b) => Math.abs(a.dy) + Math.abs(a.dx) * 0.6 - Math.abs(b.dy) - Math.abs(b.dx) * 0.6);
    const before = last.get(id);
    if (before) options.splice(1, 0, before); // stay put while the camera moves, unless the natural spot is free
    for (const o of options) {
      const dx = Math.min(width - GAP - w / 2, Math.max(GAP + w / 2, x + o.dx)) - x, cy = y + o.dy;
      const box: Rect = [x + dx - w / 2, cy - h / 2, x + dx + w / 2, cy + h / 2];
      if (box[1] < GAP || box[3] > height - GAP || taken.some((t) => hits(box, t))) continue;
      taken.push(box); out.set(id, { dx, dy: o.dy }); break;
    }
  }
  return out;
}
