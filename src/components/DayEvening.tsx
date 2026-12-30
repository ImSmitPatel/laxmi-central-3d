"use client";
import { useState } from "react";
import { Img } from "./Img";
/** CAM_04 and CAM_04-N share one camera, so the two renders line up exactly. */
export function DayEvening() {
  const [v, setV] = useState(55);
  return (
    <figure>
      <div className="relative overflow-hidden focus-within:outline-2 focus-within:outline-offset-4 focus-within:outline-gold">
        <Img name="render-04-n" alt="Laxmi Central in the evening with the shopfronts lit" sizes="(min-width: 900px) 50vw, 100vw" className="w-full" />
        <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - v}% 0 0)` }}><Img name="render-04" alt="The same view of Laxmi Central by day" sizes="(min-width: 900px) 50vw, 100vw" className="w-full" /></div>
        <div className="pointer-events-none absolute inset-y-0 w-0.5 bg-gold-light" style={{ left: `${v}%` }}><span className="absolute top-1/2 grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-gold-light text-emerald-950" aria-hidden="true">↔</span></div>
        <input type="range" min={0} max={100} value={v} onChange={(e) => setV(+e.target.value)} aria-label="Slide between day and evening" className="absolute inset-0 size-full cursor-ew-resize opacity-0 [touch-action:pan-y]" />
      </div>
      <figcaption className="mt-3 text-sm text-mute">Drag across to move from day to evening. Artistic impression. Shop names are illustrative.</figcaption>
    </figure>
  );
}
