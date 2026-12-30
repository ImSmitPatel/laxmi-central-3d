"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { categoryLabel, levelById, levels, levelSummary, unitById } from "@/lib/building";
import { downloadPlan } from "@/lib/download";
import { useDownload } from "@/lib/store";
import { PlanSVG } from "./PlanSVG";
import { EnquireButton } from "./EnquiryDialog";
export function PlanBrowser() {
  const ask = useDownload((s) => s.ask);
  const [id, setId] = useState("12"), [unit, setUnit] = useState<string | null>(null), [solo, setSolo] = useState(false), svg = useRef<SVGSVGElement>(null), l = levelById.get(id)!, u = unit ? unitById.get(unit) : null, home = l.category === "typical" || l.category === "refuge";
  const pick = (v: string) => { setId(v); setUnit(null); setSolo(false); };
  return (
    <div>
      <div className="flex gap-1.5 overflow-x-auto pb-3 lg:flex-wrap" role="group" aria-label="Choose a floor">{levels.map((v) => <button key={v.id} className="chip min-w-11 shrink-0 px-2.5" aria-pressed={v.id === id} aria-label={v.name} onClick={() => pick(v.id)}>{v.short}</button>)}</div>
      <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_19rem]">
        <div className="overflow-x-auto bg-ivory p-4"><PlanSVG svgRef={svg} level={l} unit={unit} only={solo && u ? u.id : undefined} onSelect={solo ? undefined : setUnit} className={solo ? "mx-auto max-h-[46rem] w-full" : "w-full min-w-[44rem]"} /></div>
        <div aria-live="polite"><h2 className="text-4xl text-emerald-900">{u ? u.id : unit ? `Shop ${+unit.slice(1)}` : l.name}</h2><p className="mt-2 text-mute">{u ? `${u.layout}, ${l.name}. Outlook: ${u.outlook.join(", ")}.` : unit ? "Ground floor commercial unit." : levelSummary(l) === categoryLabel[l.category] ? categoryLabel[l.category] : `${categoryLabel[l.category]}. ${levelSummary(l)}.`}</p>
          <div className="mt-6 grid gap-2">{u && <button className="btn btn-dark" onClick={() => setSolo(!solo)}>{solo ? "Show the whole floor" : "Show this home only"}</button>}<Link className="btn btn-line" href={u ? `/explore?unit=${u.id}` : `/explore?floor=${id}`}>Open in 3D</Link><button className="btn btn-line" onClick={() => { const title = solo && u ? `Apartment ${u.id}` : l.name, sub = solo && u ? `${u.layout}, ${l.name}` : categoryLabel[l.category]; ask(`Floor plan: ${title}`, async () => { if (svg.current) await downloadPlan(svg.current, title, sub); }); }}>Download this plan</button>{unit && <EnquireButton intent={u ? "enquiry" : "commercial"} unit={unit} level={id} className="btn btn-gold">Enquire now</EnquireButton>}</div>
          {home && !unit && <p className="mt-5 text-sm text-mute">Select an apartment on the plan.</p>}</div>
      </div>
    </div>
  );
}
