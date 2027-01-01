"use client";
import { useEffect, useRef } from "react";
import { site } from "@/lib/config";
import { useEnquiry, useExplorer } from "@/lib/store";
import { TOUR } from "@/lib/tour";
import { Icon } from "../Icon";

/** Caption and controls of the guided tour. It moves on by itself; touching the model pauses it, so a presenter can take over at any point. */
export function Tour() {
  const { tour, playing, goTour, playTour, endTour, set } = useExplorer(), visit = useEnquiry((x) => x.show), asking = useEnquiry((x) => x.open);
  const bar = useRef<HTMLSpanElement>(null), spent = useRef(0), at = tour ?? 0, stop = TOUR[at], last = at === TOUR.length - 1;
  useEffect(() => { spent.current = 0; if (bar.current) bar.current.style.transform = "scaleX(0)"; }, [at]);
  useEffect(() => {
    if (!playing || asking) return;
    let id = 0, before = performance.now();
    const tick = (now: number) => { // counted only while the page is being drawn, so a covered window does not run ahead
      spent.current += Math.min(now - before, 100) / 1000; before = now;
      const k = Math.min(1, spent.current / stop.seconds); if (bar.current) bar.current.style.transform = `scaleX(${k})`;
      if (k < 1) id = requestAnimationFrame(tick); else if (!last) goTour(at + 1);
    };
    id = requestAnimationFrame(tick); return () => cancelAnimationFrame(id);
  }, [playing, asking, at, stop, last, goTour]);
  const marks = <ol className="flex gap-1">{TOUR.map((x, i) => (
    <li key={x.id} className="flex-1"><button type="button" className="block w-full cursor-pointer py-2" aria-label={`Stop ${i + 1}: ${x.title}`} aria-current={i === at ? "step" : undefined} onClick={() => goTour(i)}>
      <span className="block h-1 overflow-hidden bg-emerald-700"><span ref={i === at ? bar : undefined} key={i === at ? "now" : "other"} className="block h-full origin-left bg-gold" style={{ transform: `scaleX(${i < at ? 1 : 0})` }} /></span>
    </button></li>))}</ol>;
  const buttons = <>
    <button type="button" className="tool" disabled={!at} style={at ? undefined : { opacity: 0.4 }} onClick={() => goTour(at - 1)} aria-label="Previous stop"><Icon name="back" /></button>
    {last ? <button type="button" className="tool" onClick={() => { goTour(0); set({ playing: true }); }}><Icon name="reset" />Play again</button>
      : <button type="button" className="tool" onClick={playTour}><Icon name={playing ? "pause" : "play"} />{playing ? "Pause" : "Resume"}</button>}
    <button type="button" className="tool" disabled={last} style={last ? { opacity: 0.4 } : undefined} onClick={() => goTour(at + 1)} aria-label="Next stop"><Icon name="next" /></button>
    <span className="ml-2 text-xs tabular-nums text-emerald-200">{at + 1} of {TOUR.length}</span>
    <button type="button" className="tool ml-auto" onClick={endTour}><Icon name="close" />End tour</button>
  </>;
  const book = last && <div className="flex flex-wrap items-center gap-3 pt-4"><button type="button" className="btn btn-gold" onClick={() => visit("site_visit")}>Book a site visit</button><a className="btn btn-line" href={site.phoneHref}>{site.phone}</a></div>;
  return (
    <section data-tour aria-label="Guided tour" className={`glass absolute inset-x-3 bottom-3 z-30 md:inset-x-auto md:bottom-6 md:left-28 ${playing ? "md:w-[min(34rem,40vw)]" : "md:w-[clamp(20rem,100vw-36rem,34rem)]"}`}>
      <div className="px-5 pt-4">{marks}</div>
      <div className="px-5 pt-2" aria-live="polite"><h2 className="text-3xl md:text-4xl">{stop.title}</h2><p className="mt-2 text-base md:text-lg">{stop.text}</p>{stop.note && <p className="mt-2 text-xs text-emerald-200">{stop.note}</p>}</div>
      <div className="px-5">{book}</div>
      <div className="mt-3 flex items-center border-t border-emerald-800 px-2 py-1">{buttons}</div>
    </section>
  );
}
