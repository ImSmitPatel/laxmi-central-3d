"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { distance, landmarks } from "@/lib/places";
import { Img } from "./Img";

/** Ground covered by the map-top image, in metres from the plot. Must match tools/map/capture.mjs. */
const WEST = -1900, EAST = 500, SOUTH = -450, NORTH = 830;
const place = (x: number, y: number) => ({ left: `${((x - WEST) / (EAST - WEST)) * 100}%`, top: `${((NORTH - y) / (NORTH - SOUTH)) * 100}%` });
/** Side of the marker each name sits on, chosen so that no two names meet. */
const SIDE: Record<string, "left" | "right" | "above" | "below"> = {
  "central-park": "above", "kharghar-valley-golf-course": "right", "iskcon-temple": "below", "bd-somani-international-school": "above", "central-park-metro-station": "right",
  "ramsheth-thakur-public-school": "below", "vishwajyot-international-school": "above", "sector-19-playground": "below", "children-s-park-sector-19": "left", "sanjivani-international-school": "above",
};
const OFFSET = { left: "right-full top-1/2 mr-1.5 -translate-y-1/2 text-right", right: "left-full top-1/2 ml-1.5 -translate-y-1/2", above: "bottom-full left-1/2 mb-1.5 -translate-x-1/2 text-center", below: "top-full left-1/2 mt-1.5 -translate-x-1/2 text-center" };
const shown = landmarks.filter((l) => SIDE[l.id]);

export function LocationMap() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { // small screens start on the plot, not on the golf course
    const el = box.current; if (el) el.scrollLeft = el.scrollWidth * (-WEST / (EAST - WEST)) - el.clientWidth * 0.55;
  }, []);
  return (
    <figure>
      <div ref={box} className="overflow-x-auto bg-emerald-950" tabIndex={0} role="region" aria-label="Map of the area around Laxmi Central, scrolls sideways on small screens">
        <div className="relative w-full min-w-[56rem] overflow-hidden">
          <Img name="map-top" alt="Map from above, north at the top. Laxmi Central stands in Sector 19, just south of Central Park Road." sizes="(min-width: 900px) 100vw, 900px" className="block h-auto w-full" />
          <ul>
            {shown.map((l) => (
              <li key={l.id} className="absolute" style={place(l.at[0], l.at[1])}>
                <span className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-emerald-950 bg-gold-light" aria-hidden />
                <span className={`map-name ${OFFSET[SIDE[l.id]]}`}><b>{l.name}</b> <span>{distance(l.dist)}</span></span>
              </li>
            ))}
            <li className="absolute z-10" style={place(0, 0)}>
              <svg viewBox="0 0 24 32" className="absolute bottom-0 h-9 -translate-x-1/2 drop-shadow-lg xl:h-12" aria-hidden><path d="M12 0a12 12 0 0 1 12 12c0 8-12 20-12 20S0 20 0 12A12 12 0 0 1 12 0Z" fill="#d3ad68" stroke="#042a20" strokeWidth="1" /><circle cx="12" cy="12" r="4.5" fill="#042a20" /></svg>
              <span className="map-name is-site left-5 bottom-3 xl:left-7"><b>Laxmi Central</b></span>
            </li>
          </ul>
        </div>
      </div>
      <figcaption className="wrap flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 py-3 text-sm text-mute"><span>North is at the top. Distances are straight lines from the plot. Surroundings are simplified, and the DRC areas are proposed. Map data © OpenStreetMap contributors.</span><Link href="/explore" className="link text-emerald-900">Explore this map in 3D</Link></figcaption>
    </figure>
  );
}
