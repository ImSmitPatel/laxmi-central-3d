"use client";
import Link from "next/link";
import { useState } from "react";
import { categoryLabel, levels, levelSummary } from "@/lib/building";

const fill = { ground: "#d3ad68", parking: "#a2653f", amenity: "#6cb6cc", typical: "#ebdfca", refuge: "#b9cec3", terrace: "#a2653f" } as const;
/** The building drawn to scale from its section levels. Every storey is a link into the 3D explorer. */
export function LevelIndex() {
  const [id, setId] = useState("12"), l = levels.find((x) => x.id === id)!, S = 8, H = 91 * S;
  return (
    <div className="grid grid-cols-[minmax(9rem,20rem)_1fr] items-center gap-6 sm:gap-14">
      <svg viewBox={`-6 0 372 ${H + 6}`} className="max-h-[82dvh] w-full" role="group" aria-label="Choose a level">
        <path d={`M${180 - 88} ${H - 90.2 * S}h42v${6.5 * S}h-42zM${180 + 46} ${H - 89.25 * S}h42v${5.55 * S}h-42z`} fill="#155a47" />
        {levels.map((v) => {
          const tower = v.index > 4, w = tower ? 352 : v.index === 4 ? 360 : 360, h = v.height * S, y = H - (v.elevation + v.height) * S, on = v.id === id;
          return (
            <a key={v.id} href={`/explore?floor=${v.id}`} aria-label={`${v.name}, ${levelSummary(v)}`} onPointerEnter={() => setId(v.id)} onFocus={() => setId(v.id)}>
              <rect x={180 - w / 2} y={y} width={w} height={h - 2} fill={on ? "#d3ad68" : fill[v.category]} opacity={on ? 1 : tower ? 0.82 : 0.95} />
              {tower && v.id !== "T" && Array.from({ length: 14 }, (_, i) => <rect key={i} x={10 + i * 24.6} y={y + h * 0.18} width={18} height={h * 0.62} fill={v.category === "refuge" && (i === 5 || i === 6) ? "#0c4737" : on ? "#8c6728" : "#0c4737"} opacity={0.75} />)}
              {on && <path d={`M362 ${y + h / 2 - 5}l-9 5 9 5z`} fill="#ecd3a0" />}
            </a>
          );
        })}
        <path d={`M-6 ${H}h372`} stroke="#b9cec3" strokeWidth={2} />
      </svg>
      <div aria-live="polite">
        <p className="font-display text-7xl leading-none text-gold-light tabular-nums sm:text-9xl">{l.short}</p>
        <h3 className="mt-3 text-2xl sm:text-4xl">{categoryLabel[l.category]}</h3>
        <p className="mt-2 text-emerald-200">{levelSummary(l) !== categoryLabel[l.category] ? `${levelSummary(l)}. ` : ""}{l.elevation.toFixed(2)} m above ground.</p>
        <Link href={`/explore?floor=${l.id}`} className="btn btn-gold mt-6">Open this level in 3D</Link>
      </div>
    </div>
  );
}
