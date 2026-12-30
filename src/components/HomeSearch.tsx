"use client";
import Link from "next/link";
import { useState } from "react";
import { levels, searchUnits, type Bhk } from "@/lib/building";
export function HomeSearch({ initial = 0 }: { initial?: Bhk | 0 }) {
  const [f, set] = useState({ query: "", bhk: initial as Bhk | 0, from: 5, to: 25, outlook: "" }), found = searchUnits(f), fl = levels.filter((l) => l.index > 4 && l.index < 26);
  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end">
        <label className="text-sm font-semibold">Apartment number<input className="field mt-1.5" inputMode="numeric" value={f.query} onChange={(e) => set({ ...f, query: e.target.value.replace(/\D/g, "").slice(0, 4) })} /></label>
        <label className="text-sm font-semibold">Size<select className="field mt-1.5" value={f.bhk} onChange={(e) => set({ ...f, bhk: +e.target.value as Bhk | 0 })}><option value={0}>Any</option><option value={2}>2 BHK</option><option value={3}>3 BHK</option><option value={4}>4 BHK</option></select></label>
        <label className="text-sm font-semibold">From floor<select className="field mt-1.5" value={f.from} onChange={(e) => set({ ...f, from: +e.target.value, to: Math.max(f.to, +e.target.value) })}>{fl.map((l) => <option key={l.id} value={l.index}>{l.name}</option>)}</select></label>
        <label className="text-sm font-semibold">To floor<select className="field mt-1.5" value={f.to} onChange={(e) => set({ ...f, to: +e.target.value, from: Math.min(f.from, +e.target.value) })}>{fl.map((l) => <option key={l.id} value={l.index}>{l.name}</option>)}</select></label>
        <label className="text-sm font-semibold">Outlook<select className="field mt-1.5" value={f.outlook} onChange={(e) => set({ ...f, outlook: e.target.value })}><option value="">Any</option><option>Central Park</option><option>Hill view</option><option>Podium garden</option><option>15 m road</option></select></label>
      </div>
      <p className="mt-6 font-semibold" role="status">{found.length} {found.length === 1 ? "home" : "homes"}</p>
      {found.length ? <ul className="mt-3 grid max-h-[32rem] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-4 lg:grid-cols-6">{found.map((u) => <li key={u.id}><Link href={`/explore?unit=${u.id}`} className="block border border-[#cfc5b0] bg-white px-3 py-2.5 hover:border-emerald-900 hover:bg-ivory"><b className="font-display text-2xl font-normal text-emerald-900">{u.id}</b><span className="block text-sm">{u.bhk} BHK</span><span className="block text-xs text-mute">{u.outlook.join(", ")}</span></Link></li>)}</ul> : <p className="mt-2 text-mute">No home matches these choices. Widen the floor range or clear the apartment number.</p>}
      <p className="mt-4 text-sm text-mute">Listing a home here does not mean it is available. Ask our sales team for current availability.</p>
    </div>
  );
}
