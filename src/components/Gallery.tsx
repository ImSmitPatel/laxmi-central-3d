"use client";
import { useEffect, useRef, useState } from "react";
import { gallery } from "@/lib/content";
import { Icon } from "./Icon";
import { Img } from "./Img";
const groups = ["All", "Exterior", "Interior", "Amenities", "Surroundings"] as const;
export function Gallery() {
  const [g, setG] = useState<(typeof groups)[number]>("All"), [at, setAt] = useState<number | null>(null), dlg = useRef<HTMLDialogElement>(null), list = gallery.filter((x) => g === "All" || x.group === g);
  useEffect(() => { if (at !== null && !dlg.current?.open) dlg.current?.showModal(); if (at === null && dlg.current?.open) dlg.current.close(); }, [at]);
  const move = (d: number) => setAt((i) => (i === null ? i : (i + d + list.length) % list.length)), cur = at === null ? null : list[at];
  return (
    <>
      <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label="Filter images">{groups.map((x) => <button key={x} className="chip" aria-pressed={g === x} onClick={() => setG(x)}>{x}</button>)}</div>
      <ul className="gap-4 sm:columns-2 lg:columns-3">{list.map((x, i) => <li key={x.img} className="mb-4 break-inside-avoid"><button className="block w-full cursor-zoom-in text-left" onClick={() => setAt(i)}><Img name={x.img} alt={x.caption} sizes="(min-width: 1024px) 26rem, (min-width: 640px) 50vw, 100vw" className="w-full" /><span className="mt-1.5 block text-sm text-mute">{x.caption}</span></button></li>)}</ul>
      <dialog ref={dlg} onClose={() => setAt(null)} onKeyDown={(e) => { if (e.key === "ArrowRight") move(1); if (e.key === "ArrowLeft") move(-1); }} aria-label="Image viewer" className="m-0 h-dvh max-h-none w-screen max-w-none bg-emerald-950 text-ivory">
        {cur && <div className="flex h-full flex-col"><div className="flex items-center justify-between px-4 py-2"><p className="text-sm">{cur.caption}. Artistic impression.</p><button className="tool" aria-label="Close" onClick={() => setAt(null)}><Icon name="close" size={22} /></button></div><div className="min-h-0 flex-1 px-2"><Img key={cur.img} name={cur.img} alt={cur.caption} eager sizes="100vw" className="size-full object-contain" /></div><div className="flex items-center justify-center gap-4 py-2"><button className="tool" onClick={() => move(-1)} aria-label="Previous image"><Icon name="back" size={22} /></button><span className="text-sm tabular-nums">{at! + 1} of {list.length}</span><button className="tool" onClick={() => move(1)} aria-label="Next image"><Icon name="next" size={22} /></button></div></div>}
      </dialog>
    </>
  );
}
