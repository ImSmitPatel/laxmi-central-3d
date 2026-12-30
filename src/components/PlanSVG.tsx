import { levelById, unitsOn, type Level } from "@/lib/building";
import { metres, plans, residentialPlan, roomList, type Poly, type Rect, type Ring, groundColumns, lobbyDoor, lobbyItems, parked, rampLabel } from "@/lib/plans";
import { flags } from "@/lib/config";

const d = (p: Poly) => p.map((r) => "M" + r.map(([x, y]) => `${x} ${-y}`).join("L") + "Z").join("");
const R = ({ r, ...p }: { r: Rect } & Omit<React.SVGProps<SVGRectElement>, "r">) => <rect x={r[0]} y={-r[3]} width={r[2] - r[0]} height={r[3] - r[1]} {...(p as object)} />;
const mid = (r: Ring): [number, number] => { let a = 0, x = 0, y = 0; r.forEach(([p, q], i) => { const [s, t] = r[(i + 1) % r.length], c = p * t - s * q; a += c; x += (p + s) * c; y += (q + t) * c; }); return [x / (3 * a), -y / (3 * a)]; };
const col = { wall: "#12372c", window: "#6fa9bd", floor: "#fbf7ee", room: "#f1e8d8", wet: "#dbe7e8", chajja: "#d9ccb2", common: "#e6ded0", line: "#b08d4c", text: "#173c31", select: "#e5c582" };
const T = ({ x, y, s, w = 400, children, fill = col.text }: { x: number; y: number; s: number; w?: number; fill?: string; children: React.ReactNode }) => <text x={x} y={y} fontSize={s} fontWeight={w} fill={fill} textAnchor="middle" style={{ fontFamily: "Montserrat, Arial, sans-serif", pointerEvents: "none" }}>{children}</text>;

interface Props { level: Level; unit?: string | null; only?: string; onSelect?: (id: string) => void; className?: string; plain?: boolean; svgRef?: React.Ref<SVGSVGElement> }

/** Accurate 2D plan drawn from the same CAD data as the 3D models. `only` isolates one apartment. */
export function PlanSVG({ level, unit, only, onSelect, className, plain, svgRef }: Props) {
  if (level.category !== "typical" && level.category !== "refuge") return <PodiumPlan level={level} unit={unit} onSelect={onSelect} className={className} svgRef={svgRef} />;
  const plan = residentialPlan(level), list = unitsOn(level.id), solo = only ? list.find((u) => u.id === only)! : null, U = solo ? plan.units[solo.suffix] : null;
  const pts = U ? [...U.poly, ...U.chajja.flat()] : [...plan.plate.flat(2), ...plan.chajja.flat()] as Ring;
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => -p[1]), pad = 0.5, x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad;
  const box = `${x0} ${y0} ${Math.max(...xs) - x0 + pad} ${Math.max(...ys) - y0 + pad}`;
  const src = U ?? plan;
  return (
    <svg ref={svgRef} viewBox={box} className={className} role={onSelect ? "group" : "img"} aria-label={solo ? `Floor plan of apartment ${solo.id}` : `Floor plan, ${level.name}`} xmlns="http://www.w3.org/2000/svg">
      {!U && <path d={plan.plate.map(d).join("")} fill={col.common} fillRule="evenodd" />}
      {src.chajja.map((c, i) => <path key={i} d={d([c])} fill={col.chajja} opacity={0.6} />)}
      {plan.refuge && !U && <><path d={d([plan.refuge])} fill="#dfe6da" stroke={col.wall} strokeWidth={0.08} strokeDasharray="0.4 0.25" />{!plain && <T x={-4.4} y={-13.6} s={0.75} w={600}>Refuge area</T>}</>}
      {list.filter((u) => !solo || u.id === solo.id).map((u) => {
        const p = plan.units[u.suffix], on = unit === u.id && !solo, c = mid(p.poly);
        const act = onSelect ? { role: "button", tabIndex: 0, "aria-pressed": on, "aria-label": `Apartment ${u.id}, ${u.layout}`, onClick: () => onSelect(u.id), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(u.id); } }, className: "plan-unit" } : {};
        return (
          <g key={u.id} {...act}>
            <path d={d([p.poly])} fill={on ? col.select : col.floor} />
            {p.rooms.map((r, i) => <R key={i} r={r.r} fill={on ? "#ecd29b" : r.name === "TOILET" ? col.wet : r.name === "BED" || r.name === "DRESS" ? col.room : "none"} />)}
            {!solo && !plain && <g><T x={c[0]} y={c[1] - 0.1} s={1.05} w={600}>{on ? "✓ " : ""}{u.id}</T><T x={c[0]} y={c[1] + 0.85} s={0.72}>{u.bhk} BHK</T></g>}
          </g>
        );
      })}
      {src.windows.map((w, i) => <R key={i} r={w} fill={col.window} />)}
      {src.walls.map((w, i) => <path key={i} d={d(w)} fill={col.wall} fillRule="evenodd" style={{ pointerEvents: "none" }} />)}
      {!U && plan.stairs.map((s, i) => <line key={i} x1={s[0]} y1={-s[1]} x2={s[2]} y2={-s[3]} stroke={col.wall} strokeWidth={0.04} />)}
      {src.doors.map((r, i) => { const hz = r[2] - r[0] > r[3] - r[1], w = hz ? r[2] - r[0] : r[3] - r[1]; return <path key={i} fill="none" stroke={col.line} strokeWidth={0.05} d={hz ? `M${r[0]} ${-r[1]}v${w}A${w} ${w} 0 0 0 ${r[2]} ${-r[1]}` : `M${r[2]} ${-r[1]}h${w}A${w} ${w} 0 0 0 ${r[2]} ${-r[3]}`} opacity={0.8} />; })}
      {solo && !plain && roomList(plan, solo.suffix, solo.bhk).map((r, i) => {
        const w = r.rect[2] - r.rect[0], h = r.rect[3] - r.rect[1], small = Math.min(w, h) < 1.9, turn = w < 1.4 && h > w, x = r.rect[0] + w / 2, y = -(r.rect[1] + h / 2), s = small ? 0.22 : 0.32;
        const words = small && !turn ? r.label.split(" ") : [r.label], up = ((words.length - (flags.showRoomDimensions ? 0 : 1)) * s * 1.15) / 2;
        return <g key={i} data-room={r.rect.join()} transform={turn ? `rotate(-90 ${x} ${y})` : undefined}>{words.map((t, k) => <T key={k} x={x} y={y + s * 0.35 - up + k * s * 1.15} s={s} w={600}>{t}</T>)}{flags.showRoomDimensions && <T x={x} y={y + s * 0.35 - up + words.length * s * 1.15} s={s * 0.88}>{metres(r.dim).replace(" m", "")}</T>}</g>;
      })}
    </svg>
  );
}

function PodiumPlan({ level, unit, onSelect, className, svgRef }: { level: Level; unit?: string | null; onSelect?: (id: string) => void; className?: string; svgRef?: React.Ref<SVGSVGElement> }) {
  const t = plans.terrace, c = level.category, outline = plans.parking.outline;
  const base = c === "ground" ? plans.ground : c === "parking" ? plans.parking : c === "amenity" ? plans.amenity : t;
  const Z: Record<string, string> = { track: "#a9adae", courtGarden: "#b9cfa3", court: "#cf8a74", play: "#ecc98d", deck: "#c79f78", poolSurround: "#e7ecec", pool: "#6cb6cc", kidsPool: "#9cd3e0", lawn: "#b9cfa3", gazebo: "#c79f78", reflexology: "#d0c6b3" };
  const N: [string, number, number, number?][] = c === "amenity" ? [["Swimming pool", 13.45, -9.6, 0.7], ["Kids’ pool", 15.95, -5, 0.52], ["Deck", 19.44, -9.4], ["Multipurpose court", -0.6, -12.2], ["Play area", -14.2, -10], ["Jogging track", -5, -16.4], ["Party lawn", 18.6, 3], ["Fitness / society office", -8.2, 0.3, 0.44], ["Driver’s room", -2.45, 1.5, 0.44], ["Reflexology", -18.55, 1.3, 0.38]] : c === "ground" ? [["Entrance lobby", 0.8, 8.9], ["Ramp to", -18.5, 12.6], ["1st floor", -18.5, 11.5], ["Fire control", -5.5, 3.2, 0.42], ["room", -5.5, 2.65, 0.42], ["Meter room", -0.7, 2.95, 0.5], ["Telecom", 4, 2.95, 0.5], ["Telecom 2", 7.5, 2.95, 0.5], ["Transformer", -18.2, -14.6, 0.7], ["room ", -18.2, -15.5, 0.7]] : c === "parking" ? [[rampLabel(level.index), 0, 2.4]] : [["Terrace", 14, 13.4], ["Water tank", -8.2, 7.2], ["Fire tank", 8.2, 6.6]];
  return (
    <svg ref={svgRef} viewBox={c === "terrace" ? "-22.6 -18.6 45.2 21.4" : c === "ground" ? "-26.8 -23 53.6 45.8" : "-22.8 -18.8 45.6 37.6"} className={className} role={onSelect && c === "ground" ? "group" : "img"} aria-label={`Floor plan, ${level.name}`} xmlns="http://www.w3.org/2000/svg">
      {c === "ground" && <path d={d([plans.ground.site])} fill="#e9e3d6" />}
      {c === "terrace" ? <>{t.plate.map((p, i) => <path key={i} d={d(p)} fill={col.floor} fillRule="evenodd" />)}{t.parapet.map((p, i) => <path key={i} d={d(p)} fill={col.wall} fillRule="evenodd" />)}{[t.tanks.domestic, t.tanks.fire, ...t.lifts].map((r, i) => <R key={i} r={r} fill={col.common} stroke={col.wall} strokeWidth={0.1} />)}</> : <path d={d([outline])} fill={col.floor} stroke={col.wall} strokeWidth={0.18} />}
      {c === "amenity" && Object.keys(Z).map((k) => <path key={k} d={d([plans.amenity.zones[k]])} fill={Z[k]} />)}
      {c === "amenity" && plans.amenity.poolEdge.map((e, i) => <path key={i} d={d(e)} fill={Z.poolSurround} />)}
      {c === "amenity" && plans.amenity.courtLines.map((l, i) => <polyline key={i} points={l.map(([x, y]) => `${x},${-y}`).join(" ")} fill="none" stroke="#fff" strokeWidth={0.07} />)}
      {c === "parking" && <><R r={plans.parking.ramp} fill="#cfcabf" /><path d="M-8 0H8.6M7.6 -.6L8.6 0L7.6 .6" fill="none" stroke={col.wall} strokeWidth={0.12} />{(["car", "bike"] as const).flatMap((k) => plans.parking.bays[k].map(([x, y, a, L, w], i) => <rect key={k + i} x={-L / 2} y={-w / 2} width={L} height={w} transform={`translate(${x} ${-y}) rotate(${(-a * 180) / Math.PI})`} fill={k === "car" ? "#e7e0f0" : "#d9e8d4"} stroke="#7c8f86" strokeWidth={0.06} />))}
        {(["car", "bike"] as const).flatMap((k) => { const now = parked(level.index, k); return plans.parking.bays[k].map(([x, y, a, L], i) => { const v = now[i], l = Math.min(4, L - 0.4); return v && <g key={k + i} transform={`translate(${x} ${-y}) rotate(${(-a * 180) / Math.PI + (v.turned ? 180 : 0)})`}>{k === "car" ? <><rect x={-l / 2} y={-0.85} width={l} height={1.7} rx={0.4} fill="#6f8b80" /><rect x={-l * 0.3} y={-0.65} width={l * 0.52} height={1.3} rx={0.25} fill="#dfe8e3" /></> : <rect x={-0.75} y={-0.14} width={1.5} height={0.28} rx={0.14} fill="#6f8b80" />}</g>; }); })}</>}
      {c === "ground" && <><path d={d([plans.ground.lobby])} fill="#ecd9b0" />{plans.ground.ramp.map((r, i) => <path key={i} d={d(r)} fill="#cfcabf" />)}<path d="M-18.545 -9.8V-8A6.3 6.3 0 0 0 -12.245 -1.7H-11.2M-12.2 -2.3L-11.2 -1.7L-12.2 -1.1" fill="none" stroke={col.wall} strokeWidth={0.12} />
        {Object.entries(plans.ground.shops).map(([k, s]) => { const id = `S${k}`, on = unit === id, m = mid(s.poly); return (
          <g key={k} {...(onSelect ? { role: "button", tabIndex: 0, "aria-pressed": on, "aria-label": `Shop ${+k}`, className: "plan-unit", onClick: () => onSelect(id), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(id); } } } : {})}>
            <path d={d([s.poly])} fill={on ? col.select : "#f1e8d8"} /><T x={m[0]} y={m[1] + 0.3} s={k === "10" ? 0.6 : 0.85} w={600}>{on ? "✓ " : ""}Shop {+k}</T></g>); })}
        {lobbyItems.map(({ k, r }, i) => k === "plant" || k === "stool" ? <circle key={"l" + i} cx={(r[0] + r[2]) / 2} cy={-(r[1] + r[3]) / 2} r={(r[2] - r[0]) / 2} fill={k === "plant" ? "#8fb07a" : "#6f8b80"} /> : <rect key={"l" + i} x={r[0]} y={-r[3]} width={r[2] - r[0]} height={r[3] - r[1]} rx={k === "sofa" || k === "chair" ? 0.15 : 0} fill={{ rug: "#f6ead0", sofa: "#6f8b80", chair: "#6f8b80", table: "#a2653f", desk: "#a2653f", panel: "#a2653f" }[k]} />)}
        <path d={`M-2.94 -16.9H${lobbyDoor[0]}M${lobbyDoor[1]} -16.9H5.46`} stroke={col.window} strokeWidth={0.14} />
        {groundColumns.map((p, i) => <path key={i} d={d([p])} fill="#8b978f" />)}</>}
      {base.windows.map((w, i) => <R key={i} r={w} fill={col.window} />)}
      {base.walls.map((w, i) => <path key={i} d={d(w)} fill={col.wall} fillRule="evenodd" style={{ pointerEvents: "none" }} />)}
      {base.stairs.map((s, i) => <line key={i} x1={s[0]} y1={-s[1]} x2={s[2]} y2={-s[3]} stroke={col.wall} strokeWidth={0.04} />)}
      {N.map(([s, x, y, z]) => <T key={s} x={x} y={-y} s={z ?? 0.8} w={600}>{s}</T>)}
    </svg>
  );
}
export const planOf = (unitLevel: string) => levelById.get(unitLevel)!;
